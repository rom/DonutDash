#!/usr/bin/env bash
# Installs Donut Dash as a hardened systemd service.
#
# Usage: sudo scripts/install.sh [-b BINARY] [-p PORT] [-a ADDRESS] [-l]
#        sudo scripts/install.sh --uninstall
#   -b BINARY   program to install      (default bin/donutdash, from "make build")
#   -p PORT     port of a new configuration     (default 8080)
#   -a ADDRESS  address of a new configuration  (default 127.0.0.1)
#   -l          allow ports below 1024 (CAP_NET_BIND_SERVICE, dropped after start)
#
# It creates the system user donutdash, /etc/donutdash/config.json (kept if it
# exists), /var/lib/donutdash and the service, and loads the SELinux module or
# the AppArmor profile where the system uses one. Uninstalling keeps the
# configuration and the top list.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
usage() { sed -n '2,15p' "$0"; exit 1; }
unit=/etc/systemd/system/donutdash.service aa=/etc/apparmor.d/usr.local.bin.donutdash
bin=$root/bin/donutdash port=8080 addr=127.0.0.1 low=0 uninstall=0
if [ "${1:-}" = "--uninstall" ]; then uninstall=1; shift; fi
while getopts "b:p:a:lh" o; do
  case "$o" in b) bin=$OPTARG ;; p) port=$OPTARG ;; a) addr=$OPTARG ;; l) low=1 ;; *) usage ;; esac
done
[[ "$port" =~ ^[0-9]{1,5}$ ]] || { echo "-p must be a port number" >&2; exit 1; }
[[ "$addr" =~ ^[0-9A-Fa-f:.]+$ ]] || { echo "-a must be an IP address" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }

if [ "$uninstall" -eq 1 ]; then
  systemctl disable --now donutdash.service 2>/dev/null || true
  rm -f "$unit" "$unit.d/low-ports.conf" "$unit.d/port.conf" /usr/local/bin/donutdash
  rmdir "$unit.d" 2>/dev/null || true
  rm -rf /usr/local/share/doc/donutdash
  systemctl daemon-reload
  if command -v semodule >/dev/null; then semodule -r donutdash 2>/dev/null || true; fi
  if [ -f "$aa" ]; then apparmor_parser -R "$aa" 2>/dev/null || true; rm -f "$aa"; fi
  echo "Uninstalled. /etc/donutdash and /var/lib/donutdash were kept."
  exit 0
fi

[ -x "$bin" ] || { echo "$bin not found; run 'make build' first" >&2; exit 1; }
if ! id donutdash >/dev/null 2>&1; then
  useradd --system --user-group --no-create-home --home-dir /var/lib/donutdash \
    --shell "$(command -v nologin || echo /bin/false)" --comment "Donut Dash" donutdash
fi
install -o root -g root -m 0755 "$bin" /usr/local/bin/donutdash.new
mv -f /usr/local/bin/donutdash.new /usr/local/bin/donutdash
install -d -m 0755 /usr/local/share/doc/donutdash
install -m 0644 "$root"/docs/*.md /usr/local/share/doc/donutdash/

install -d -o root -g donutdash -m 0750 /etc/donutdash /etc/donutdash/tls
install -d -o donutdash -g donutdash -m 0700 /var/lib/donutdash
if [ ! -f /etc/donutdash/config.json ]; then
  sed -e 's#"dataDir": .*#"dataDir": "/var/lib/donutdash",#' -e "s#\"port\": .*#\"port\": $port,#" \
      -e "s#\"listen\": .*#\"listen\": \"$addr\",#" "$root/deploy/config.sample.json" > /etc/donutdash/config.json
  echo "created /etc/donutdash/config.json"
fi
chown root:donutdash /etc/donutdash/config.json
chmod 0640 /etc/donutdash/config.json
/usr/local/bin/donutdash -config /etc/donutdash/config.json -check-config
port=$(sed -n 's/^ *"port": *\([0-9]*\).*/\1/p' /etc/donutdash/config.json | head -1)

install -m 0644 "$root/deploy/systemd/donutdash.service" "$unit"
if [ "$low" -eq 1 ]; then install -D -m 0644 "$root/deploy/systemd/low-ports.conf" "$unit.d/low-ports.conf"; fi
extra=""
case "$port" in 80|443|8080|8443) rm -f "$unit.d/port.conf" ;; *)
  extra=$port
  install -d "$unit.d"
  printf '[Service]\nSocketBindAllow=tcp:%s\n' "$port" > "$unit.d/port.conf" ;;
esac

if command -v selinuxenabled >/dev/null && selinuxenabled; then
  if [ -f /usr/share/selinux/devel/Makefile ]; then "$root/deploy/selinux/build.sh" "$extra"
  else echo "note: SELinux is on, but selinux-policy-devel is missing, so its module was not installed" >&2; fi
elif [ -d /sys/kernel/security/apparmor ] && command -v apparmor_parser >/dev/null; then
  install -m 0644 "$root/deploy/apparmor/usr.local.bin.donutdash" "$aa"
  apparmor_parser -r "$aa"
fi

systemctl daemon-reload
systemctl enable donutdash.service
systemctl restart donutdash.service
systemctl --no-pager status donutdash.service | head -5 || true
echo
echo "Installed. Settings: /etc/donutdash/config.json   Log: journalctl -u donutdash -f"

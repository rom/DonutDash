#!/usr/bin/env bash
# Builds and installs the SELinux module, and labels the port and the files.
# Needs selinux-policy-devel (Fedora/RHEL) or selinux-policy-dev (Debian).
#
# Usage: sudo deploy/selinux/build.sh [PORT]
#   PORT  only when it is not 80, 443, 8080 or 8443, which the module allows
set -euo pipefail
cd "$(dirname "$0")"
[ -f /usr/share/selinux/devel/Makefile ] || { echo "error: install selinux-policy-devel first" >&2; exit 1; }

make -f /usr/share/selinux/devel/Makefile donutdash.pp
semodule -i donutdash.pp
if [ -n "${1:-}" ]; then
  semanage port -a -t donutdash_port_t -p tcp "$1" 2>/dev/null || semanage port -m -t donutdash_port_t -p tcp "$1"
fi
for path in /usr/local/bin/donutdash /etc/donutdash /var/lib/donutdash /etc/systemd/system/donutdash.service; do
  if [ -e "$path" ]; then restorecon -RF "$path"; fi
done
echo "SELinux module installed. Check with: ps -eZ | grep donutdash_t"

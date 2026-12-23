# Installation

## Build

Go 1.24 or newer is enough; the client needs no build step.

```bash
make build
```

The program `bin/donutdash` is static and contains the whole client. Copy it anywhere.

## As a service

On Linux with systemd:

```bash
sudo scripts/install.sh
```

This creates the user `donutdash`, the configuration `/etc/donutdash/config.json`, the data
directory `/var/lib/donutdash` and a hardened service. It also loads the SELinux module or the
AppArmor profile if your system uses one. Options: `-p PORT`, `-a ADDRESS`, `-b BINARY`, and `-l`
to allow ports below 1024. Run it again to upgrade; the configuration is kept.

```bash
sudo scripts/install.sh --uninstall
```

After changing the port in the configuration, run the script again so that the service and
SELinux allow the new port.

## HTTPS

### Your own certificate authority

For a home or company network:

```bash
scripts/gen-selfsigned.sh -o ./tls -n localhost -n donuts.lan -i 192.168.1.20
```

```bash
./bin/donutdash -listen 0.0.0.0 -port 8443 -tls -tls-cert tls/fullchain.pem -tls-key tls/privkey.pem
```

Import `tls/ca.pem` into the browsers to avoid the warning, and keep `tls/ca.key` to yourself.
Running the script again renews the certificate with the same authority.

### Let's Encrypt

The host name must point to the server, port 80 must be reachable from the internet, and
`certbot` or `acme.sh` must be installed.

```bash
sudo scripts/install.sh -l
```

```bash
sudo scripts/letsencrypt.sh -d donuts.example.com -m you@example.com
```

Then set in `/etc/donutdash/config.json`:

```json
"listen": "0.0.0.0", "port": 443, "tls": true,
"tlsCert": "/etc/donutdash/tls/fullchain.pem",
"tlsKey": "/etc/donutdash/tls/privkey.pem",
"redirectHttpPort": 80, "acmeWebroot": "/var/lib/donutdash-acme"
```

Restart with `sudo systemctl restart donutdash`. The first request uses certbot's own small server
on port 80. Now that Donut Dash uses that port, run the script once more with the webroot, so that
renewals go through the running game:

```bash
sudo scripts/letsencrypt.sh -d donuts.example.com -m you@example.com -w /var/lib/donutdash-acme
```

New certificates are picked up while people play. Add `-s` to try it against Let's Encrypt's test
service first.

## Behind a reverse proxy

The proxy must pass WebSockets on `/ws`. An example for nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

Start Donut Dash with `-trusted-proxies 127.0.0.1/32,::1/128`, so that limits count the real visitors.
The game must have a host name of its own; it does not run under a sub-path.

## In the arcade launcher

Donut Dash works in [arcadelauncher](https://github.com/rom/arcadelauncher) like its other games.

1. Add the contents of [deploy/arcade/donutdash.json](../deploy/arcade/donutdash.json) to the `games`
   list in the launcher's `configs/arcade.json`.
2. Copy [deploy/arcade/donutdash.jpg](../deploy/arcade/donutdash.jpg) to `web/img/covers/`.
3. Run `make build` and `make games` in the launcher.

To update the game later, add `-u`; without it the launcher builds the copy it already has:

```bash
scripts/build-games.sh -u donutdash
```

What works together: starting and stopping, the launcher's language, its hall of fame, gamepads,
and leaving. A tap on Esc pauses the game and holding it leaves. The title screen and the pause menu
also get a button that goes back to the arcade.

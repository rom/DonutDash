# Security

The server is a small program that answers strangers, so it gives up everything it does not need.
Each layer works without the others.

## Inside the program (Linux)

After opening its port, the process confines itself:

1. it changes to an unprivileged user, if started as root with `-user`
2. core dumps and debugging are turned off
3. `no_new_privs`: no program can give it more rights
4. **Landlock**: only the data directory can be written, only the certificate can be read, only its own
   ports can be opened, and outgoing TCP connections are refused
5. all **capabilities** are dropped, in every thread
6. a **seccomp** filter refuses system calls that a web server never needs, such as starting
   programs, mounting, loading modules or tracing

The log line at the start says what was applied. Older kernels lack some of it; then a warning is
logged, or the start is refused with `-sandbox-strict`.

## Around the program

- `deploy/systemd/donutdash.service`: own user, read-only system, no devices, no capabilities, only
  the listed ports, a system call allow list, nothing executable but the game, and memory and CPU
  limits. `systemd-analyze security` rates it 1.3 (0 is best, 10 worst).
- `deploy/selinux/`: the domain `donutdash_t`, which may not execute anything or connect out.
- `deploy/apparmor/`: the same idea for Debian, Ubuntu and SUSE.

The service refuses ports outside 80, 443, 8080 and 8443; `scripts/install.sh` adds the one in
your configuration.

## Towards the browser

- A strict content security policy: only the server's own scripts and styles, no inline code.
- Other sites cannot frame the game unless `-frame-ancestors` lists them.
- Nothing is loaded from other servers, and there are no cookies or accounts.
- Names are cleaned on the server and always shown as text.

## Limits and cheating

Requests, scores, connections, rooms and message sizes are limited per address. WebSockets are
accepted only from the server's own pages.

A game that runs in the browser can always be cheated. The server asks for a ticket from the
start of the run and refuses scores that are impossible for the time played, which stops simple
attempts, not determined ones. Online, the server decides who ate a snack and who won, but trusts
the positions the players send.

## Data

Stored on the server: the top 10 with name, score, difficulty, level and date, in
`scores.json`. Addresses are kept in memory for the limits only. Progress and settings stay in
the browser.

## Reporting a problem

Use GitHub's private vulnerability reporting for the repository rather than a public issue.

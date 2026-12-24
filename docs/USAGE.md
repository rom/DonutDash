# Playing and configuration

The game has the same help built in: choose **Help** on the title screen or in the pause menu.

## Controls

| | Player 1 | Player 2 | Gamepad |
|---|---|---|---|
| Move, steer | W A S D | arrow keys | left stick |
| Jump (again in the air) | Space | Enter | A |
| Use the tool | J or F | . | X |
| Dash and bite, turbo | Left Shift or K | Right Shift | B |
| Laugh | L or R | , | Y |
| Next, previous tool | E, Q | /, - | RB, LB |
| Pause | P or Esc | Backspace | Start |

With a mouse, the left button uses the tool, the wheel switches tools and dragging with the
right button turns the camera. On a touch screen, drag on the left half to move, use the
buttons on the right, and drag between them to turn the camera. Every key can be changed in
the settings.

## Rules in short

- **Alone** you play Meg and Bob together; you can also choose Meg, Bob, Mini Bob or
  the Blue Pufferfish. **Two players** share the level or, in races, the split screen.
- The **Blue Pufferfish** has no tools: it spins with its spikes out, hitting everything around
  it. Monsters that hurt it are pricked, and holding jump makes it float down.
- Winning a level opens the next one and gives XP, strength (you hit harder), stamina (you dash
  more often) and health. Each difficulty has its own progress; the hero's strength is shared.
- Eating quickly builds a **combo** of up to five times the points. A hit ends it.
- Eating and fighting fill the **laugh** meter. A laugh stuns monsters, hurts bosses, removes
  shots and pulls in every snack nearby.
- Four **parts** build a robot on the round workshop. Robots collect, shoot, heal or throw toast.
- **Bosses**: leave the red circles, jump over the shock waves, hit shots back with a tool, and
  attack when the boss is tired. That does double damage.
- A run lasts until you lose or quit. Its points are added up and can reach the **top 10** of
  its difficulty.

| Difficulty | Lives | Time limit | Monster health | Damage to you | Points |
|---|---|---|---|---|---|
| Super easy | 9 | 6:00–8:15 | ×0.45 | ×0.3 | ×0.5 |
| Easy | 5 | 5:00–6:53 | ×0.7 | ×0.6 | ×0.75 |
| Normal | 3 | 4:00–5:30 | ×1 | ×1 | ×1 |
| Hard | 3 | 1:50–3:20 | ×1.3 | ×1.4 | ×1.5 |
| Super hard | 2 | 1:39–3:00 | ×1.6 | ×1.8 | ×2 |
| Insane | 1 | 1:28–2:40 | ×1.85 | ×2.2 | ×3 |

The time limit depends on the level; races and bosses have none. A quick win gives a star.

## Online

One player opens a room and tells the others its four-letter code. The one who opened it picks a
race track or a feast (eat the most in the time given; hitting someone with a tool steals a
snack). Rooms hold 2–8 players.

## Settings in the browser

Language, name, text size, theme and colours, graphics quality, sound, touch controls and keys
are stored in the browser, as is your progress. If the game is slow, choose a lower graphics
quality; by default it adjusts by itself.

Useful addresses: `/?demo=1` starts the demo, `/?lang=sv` starts in Swedish.

## Configuring the server

Every setting is a flag, a field in a JSON file and an environment variable. Flags win over the
environment, which wins over the file, which wins over the defaults.

```bash
./bin/donutdash -config deploy/config.sample.json -port 9000
```

```bash
DONUTDASH_PORT=9000 ./bin/donutdash
```

| Flag | Field | Default | Meaning |
|---|---|---|---|
| `-listen` | `listen` | `127.0.0.1` | address; `0.0.0.0` or `::` for every interface |
| `-port` | `port` | `8080` | TCP port |
| `-data-dir` | `dataDir` | `./data` | where the top 10 is kept |
| `-trusted-proxies` | `trustedProxies` | none | networks whose `X-Forwarded-*` headers are believed |
| `-frame-ancestors` | `frameAncestors` | `'self'` | sites that may show the game in a frame |
| `-tls`, `-tls-cert`, `-tls-key` | `tls`, `tlsCert`, `tlsKey` | off | HTTPS |
| `-redirect-http-port` | `redirectHttpPort` | `0` | port that sends http visitors to https |
| `-acme-webroot` | `acmeWebroot` | none | Let's Encrypt challenges, served on that port |
| `-language` | `language` | | language for browsers that prefer neither English nor Swedish: `en` or `sv` |
| `-difficulty` | `difficulty` | `normal` | difficulty for new players |
| `-demo-after` | `demoAfter` | `1m` | start the demo after this long on the title screen; `0s` = never |
| `-unlock-all` | `unlockAll` | `false` | let players start on any level |
| `-online` | `online` | `true` | allow online rooms |
| `-max-rooms` | `maxRooms` | `200` | rooms at the same time |
| `-max-players` | `maxPlayersPerRoom` | `8` | players in a room (2–8) |
| `-max-connections-per-ip` | `maxConnectionsPerIP` | `40` | online connections per address |
| `-scores-per-minute` | `scoresPerMinute` | `12` | scores accepted per address |
| `-user`, `-group` | `user`, `group` | none | switch to these when started as root |
| `-sandbox` | `sandbox` | `true` | confine the process (see [Security](SECURITY.md)) |
| `-sandbox-strict` | `sandboxStrict` | `false` | refuse to start if part of the sandbox is missing |
| `-landlock`, `-seccomp`, `-drop-capabilities` | `landlock`, `seccomp`, `dropCapabilities` | `true` | parts of the sandbox |
| `-log-level`, `-log-format` | `logLevel`, `logFormat` | `info`, `text` | log; the format can be `json` |
| `-shutdown-grace` | `shutdownGrace` | `5s` | time open requests get when stopping |
| `-web-dir` | `webDir` | built in | serve the client from a directory, for development |

`-print-config` shows the result, `-check-config` only checks it, `-healthcheck` asks a running
server whether it is well, and `-h` lists everything. Unknown fields in the file are errors, so
typing mistakes are noticed.

# Design and architecture

## Overview

```
 browser                                          server (Go, one static file)
 ┌────────────────────────────────────────┐       ┌─────────────────────────────┐
 │ main.js     states, loop, progress     │ http  │ static files (embedded)     │
 │  ├ sim/     rules, no graphics         │◄─────►│ /api/config  /api/scores    │
 │  ├ view/    three.js: models, worlds   │       │ /api/runs    /healthz       │
 │  ├ audio/   synthesised sound, music   │  ws   │                             │
 │  ├ ui/      menus, HUD, help           │◄─────►│ /ws  rooms for 2–8 players  │
 │  └ input.js, net.js, i18n.js …         │       │ sandbox, TLS, limits        │
 └────────────────────────────────────────┘       └─────────────────────────────┘
```

Principles:

- **No build step for the client.** It is plain ES modules plus a vendored three.js, embedded in the
  program. What you read is what runs.
- **The rules know nothing about graphics.** `web/js/sim` runs just as well in Node, which is how a bot
  can test every level in a minute.
- **Everything is made by code.** There are no model, picture or sound files to licence or load,
  apart from the font and the icons.

## The server

| Package | Task |
|---|---|
| `cmd/donutdash` | start, signals, listeners, stop |
| `internal/config` | defaults < file < environment < flags, and checking them |
| `internal/server` | files, scores, rooms, TLS with reload, http redirect |
| `internal/sandbox` | Landlock, seccomp, capabilities (from arcadelauncher) |
| `web` | the client, embedded |

Files are compressed once at the start and sent with an ETag. The top list is a JSON file that is
replaced atomically. A score needs a ticket from `POST /api/runs`, so its time is known.

## The simulation (`web/js/sim`)

`Game` advances in fixed steps with a seeded random generator: the same seed and input give the
same game. `step(inputs)` takes one input per player and appends to `events`, for example `eat`, `hit`
or `laugh`, which the view and the sound turn into effects. `data.js` holds all numbers: worlds,
levels, monsters, tools, difficulties. `world.js` builds terrain, race tracks and obstacles from the
seed, `bosses.js` contains the attacks and `ai.js` the bot that also plays the demo.

To add a level, change `LEVELS` in `data.js`, add its name and text to both files in `web/i18n`, and run
`make test-js`. The tests require 40 levels, so replace one or adjust the test.

## The view (`web/js/view`)

- `sculpt.js` and `materials.js`: tools for smooth bodies, fur, wet surfaces and painted textures
- `rig.js`: joints and movement: walking, swinging, blinking, breathing
- `heroes.js`, `monsters.js`, `bosses.js`, `props.js`: the models
- `terrain.js`: ground, sky, water, plants and light for each world
- `stage.js`: cameras, split screen, quality levels; it follows a `Game` and never changes it
- `cinema.js`: the films: opening, level and boss introductions, ending
- `fx.js`: particles, rings, warnings on the ground

Quality is chosen from the graphics card and lowered when frames take too long. Things between the
camera and the hero become a fine pattern of dots instead of blocking the view.

## Sound (`web/js/audio`)

Web Audio only. `sound.js` synthesises the effects and the laugh. `music.js` composes a tune per level
from a seed, the scale and instruments of the world, and the kind of level; bosses get their own.

## Languages

`web/i18n/en.json` and `sv.json` have the same keys, which a test checks. To add a language, add a file,
list it in `web/js/i18n.js` and in the server's check of `-language`, and draw a flag in `web/img`.

## Online

Each browser runs its own hero and sends its state; the server passes the states on, 20
times a second, and decides everything that is shared: who ate a snack, hits, places and the
end. All browsers build the same world from the seed. Messages are JSON with a type `t`.

| From the client | Meaning |
|---|---|
| `host`, `join` | open a room, or join one by `code`, with `name` and `char` |
| `setup`, `start` | the host picks `mode` and `level`, and starts |
| `char`, `leave` | change hero, leave |
| `loaded` | the world is ready |
| `s` | state: ten numbers with position, direction and animation |
| `eat`, `bonk`, `laugh`, `finish` | requests that the server checks |

| From the server | Meaning |
|---|---|
| `room` | the room and its players |
| `load`, `go` | build the world from `seed`; start the countdown |
| `s` | all states, counts and the time left |
| `eat`, `bonk`, `laugh`, `finish` | what happened, to everyone |
| `left`, `end` | a player left; the result |
| `err` | `full`, `noroom` or `busy` |

## Tests

| Command | Checks |
|---|---|
| `make test-go` | configuration, scores, limits, rooms, sandbox in a child process |
| `make test-js` | the bot wins each level on normal; music; translations |
| `ALL_DIFFS=1 make test-js` | the same on all six difficulties (slow) |
| `make test-e2e` | the real client: play, bosses, races, online, menus, phone, tablet, 4K |

`tools/screenshots.cjs` takes the pictures in the README.

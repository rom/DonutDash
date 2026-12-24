# Donut Dash

A quirky 3D game for the web browser. Lava um Supreme, a dragon and the worst chef in
the world, has stolen every lunch there is. **Meg the Megalodon** and **Bob the Mole**, who
rides on her back, are going to eat their way through forty levels to get them back.

![Title screen](docs/images/title.jpg)

## Start it

You need Go 1.24 or newer. The result is one file with everything inside.

```bash
make build
```

```bash
./bin/donutdash
```

Then open <http://localhost:8080>. For another port, add `-port 9000`. To let other
computers, phones and TVs on your network reach it, add `-listen 0.0.0.0`.

## What is in it

- **40 levels in 8 worlds**: woods, jungle, dessert desert, parmesan peaks, caramel coast,
  a galaxy diner, the donut planet and the lava kitchen. A boss on every fifth level, some
  extra dragons in between, and the megaboss Lava um Supreme on level 40.
- **Seven kinds of levels**: eat donuts, pizza, burgers, fries, fried chicken, lava cookies and
  pasta; fight monsters; smash things; build robots; rescue Mini Bobs; race; beat a boss.
- **Five heroes to choose from**: Meg and Bob together, Meg, Bob, Mini Bob, and the Blue
  Pufferfish, who puffs up, spins with its spikes out and floats down from jumps.
- **Twelve bosses**: The Stone Boss, Donut Cloud, Mr Pepperoni, Glacé the Frosting Dragon,
  Parmesan Pastarotta, Kapten Karamellstorm, Infinity Pepperoni Dragon, Infinity Galaxy
  Shark, Omega Drill Dragon Bob, SprinkleZilla Supreme, Salmiak the Liquorice Dragon and
  Lava um Supreme.
- **Tools** (hammer, spade, pickaxe, saw, sledgehammer, golden spatula), **four robots** that help
  you, and the **SUPERSONIC DONUT LAUGH**.
- **XP, strength and stamina** grow with every level you win.
- **One player, two on the same screen, or 2–8 online**, plus quick races and a boss rush.
- **Six difficulties**, from super easy to insane, each with its own top 10.
- **English and Swedish**, chosen with a flag in the top right corner or in the settings.
- Films, music for each level, demo mode, built-in help, seven colour themes, keys you can
  change, gamepads, touch controls, and a layout for everything from phones to 4K TVs.

## Pictures

| | |
|---|---|
| ![Whispering Woods](docs/images/woods.jpg) Whispering Woods | ![Jelly Jungle](docs/images/jungle.jpg) Jelly Jungle |
| ![Dessert Desert](docs/images/desert.jpg) Dessert Desert | ![Parmesan Peaks](docs/images/peaks.jpg) Parmesan Peaks |
| ![Caramel Coast](docs/images/coast.jpg) Caramel Coast | ![Galaxy Diner](docs/images/galaxy.jpg) Galaxy Diner |
| ![The Donut Planet](docs/images/planet.jpg) The Donut Planet | ![Lava Kitchen](docs/images/lava.jpg) Lava Kitchen |
| ![Racing](docs/images/race.jpg) Racing | ![Two players](docs/images/coop.jpg) Two players |
| ![The laugh](docs/images/laugh.jpg) The supersonic donut laugh | ![Robots](docs/images/robots.jpg) Robots |

### Bosses

| | |
|---|---|
| ![The Stone Boss](docs/images/stoneboss.jpg) The Stone Boss | ![Donut Cloud](docs/images/donutcloud.jpg) Donut Cloud |
| ![Mr Pepperoni](docs/images/pepperoni.jpg) Mr Pepperoni | ![Glacé the Frosting Dragon](docs/images/frostdragon.jpg) Glacé the Frosting Dragon |
| ![Parmesan Pastarotta](docs/images/pastarotta.jpg) Parmesan Pastarotta | ![Kapten Karamellstorm](docs/images/karamellstorm.jpg) Kapten Karamellstorm |
| ![Infinity Pepperoni Dragon](docs/images/pepdragon.jpg) Infinity Pepperoni Dragon | ![Infinity Galaxy Shark](docs/images/galaxyshark.jpg) Infinity Galaxy Shark |
| ![Omega Drill Dragon Bob](docs/images/drilldragon.jpg) Omega Drill Dragon Bob | ![SprinkleZilla Supreme](docs/images/sprinklezilla.jpg) SprinkleZilla Supreme |
| ![Salmiak the Liquorice Dragon](docs/images/lakrits.jpg) Salmiak the Liquorice Dragon | ![Lava um Supreme](docs/images/lavaum.jpg) Lava um Supreme |

### Films, menus and Swedish

| | |
|---|---|
| ![Opening film](docs/images/film.jpg) Opening film | ![Character gallery](docs/images/gallery.jpg) Character gallery |
| ![Level map](docs/images/map.jpg) Level map | ![Settings](docs/images/settings.jpg) Settings |
| ![Help](docs/images/help.jpg) Built-in help | ![Swedish](docs/images/title-sv.jpg) In Swedish |
| ![Blue Pufferfish](docs/images/pufferfish.jpg) The Blue Pufferfish, puffed up | |

<img src="docs/images/phone.jpg" alt="On a phone" width="280">

## Documentation

- [Playing and configuration](docs/USAGE.md)
- [Installation](docs/INSTALL.md): service, HTTPS, reverse proxy, arcade launcher
- [Security](docs/SECURITY.md)
- [Design and architecture](docs/DESIGN.md)

## Tests

`make test` needs Go and Node 20 or newer. It checks the server and lets a bot win all forty
levels. `make test-e2e` also needs Playwright with Chromium and plays the real client.

## Credits

- Game idea: Bo Thorell
- Game design: Farfar Robert
- Game implementation: Claude

The game shows them after the last boss, in the adventure and in Boss rush, and under *About* on
the main menu.

## Licences

Donut Dash is under the licence in [LICENSE](LICENSE). It includes three.js (MIT,
[licence](web/vendor/three/LICENSE)) and the font Baloo 2 (OFL,
[licence](web/fonts/OFL-Baloo2.txt)). All models, music and sounds are made by the program itself.

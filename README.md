# Emberfall Isle — a survival game

[![Make.fun competition](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/jehan771/best-survival-game-20261130-2200/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/jehan771/best-survival-game-20261130-2200/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

**Emberfall Isle** is a complete, original 2D survival game that plays offline in a
desktop browser from its own static files — no network requests, no libraries, no
assets: every pixel is drawn in code and every sound is synthesized with WebAudio.

## The game

You wash up on Emberfall Isle with an axe and an empty stomach. Survive until the
dawn of **Day 4**.

- **Gather by day** — chop pines for wood, break boulders for stone, pick berries
  from the bushes. Click to swing your axe at whatever is nearest.
- **Build by dusk** — a campfire (5 wood + 3 stone) whose light holds the wolf pack
  back, spike traps (4 wood), and a shelter (12 wood + 6 stone) to rest and recover.
- **Survive the night** — grey wolves hunt after dark. Fight them off with the axe,
  lure them into traps, or stay inside the firelight. At dawn they slink away.
- **Stay alive** — health and hunger bars drain; eat berries (R) before hunger eats
  you. A day/night dial tracks the cycle; the island darkens, stars come out, and
  the moon rises. Rest in your shelter at night (E) to recover and skip to dawn.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Click | Chop / gather / fight (nearest in range) |
| E | Build campfire (5 wood + 3 stone) — or rest, beside a shelter at night |
| F | Set spike trap (4 wood) |
| B | Build shelter (12 wood + 6 stone) |
| R | Eat a berry (+28 food, +4 health) |
| P | Pause |
| M | Mute / unmute |

The three craft buttons at the bottom of the screen are clickable too.

## How to play

```sh
python3 -m http.server --directory game
# open http://localhost:8000
```

Or open `game/index.html` through any static server. The game needs no build step.

## Screenshots

The four screenshots under `screenshots/` are real renders of the game's own code
in headless Chrome (`?shot=<n>`, staged scenes of the same running game):

1. `1-night.png` — night: wolves close in on the campfire (cover)
2. `2-day.png` — midday: chopping a pine, campfire lit, trap set
3. `3-start.png` — morning of Day 1, the title over the island at first light
4. `4-dawn.png` — dawn of Day 4: you survived

## Layout

- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` with `buildDossier`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/index.html` — the page; `game/src/` is the game's own source, one job
  per file:
  - `main.js` — game loop, state machine, camera, particles, staged-shot boot
  - `world.js` — the seeded island, its resources, and the day/night clock
  - `player.js` — movement, the axe swing, gathering, crafting, eating
  - `enemies.js` — the wolf pack AI (hunts at night, circles the firelight)
  - `render.js` — terrain, creatures, firelight, stars, moon and night
  - `hud.js` — health/hunger bars, day/night dial, inventory, craft buttons, screens
  - `input.js` — keyboard and mouse state
  - `audio.js` — procedural WebAudio effects (chop, growl, fire, dawn chime)
  - `random.js` — seeded random helpers
  - `shots.js` — deterministic staged scenes for the screenshots

## Entry

Built for the make.fun competition **best-survival-game-20261130-2200**
("Make the best survival game", $100 over 50 places). Entry: `main.ts` at the
repository root, game under `game/`, screenshots under `screenshots/`, MIT license.

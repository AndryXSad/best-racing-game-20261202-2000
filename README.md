# Ember Coast Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/AndryXSad/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/AndryXSad/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete top-down circuit racing game that runs in a desktop browser from
static files, with no network request. Built for the make.fun bounty
**"Make the best racing game"**.

## The game

Race 3 laps around the **Ember Coast Circuit** — a fictional coastal track
with a lighthouse hairpin, the Cliff Esses and a long harbour straight —
against three AI rivals (Marin, Sable and Brine). Brake early for the
corners, use the boost meter on the straights, stay on the asphalt: sand and
grass slow you down.

- **Track you can recognise from one screenshot**: a closed coastal circuit
  with a checkered start/finish line, red/white curbs, a grandstand, a
  lighthouse and a live minimap.
- **Lap counter, speed readout and race position** on the HUD, plus lap
  times, best lap and a boost meter.
- **Countdown start** (3-2-1-GO), drift smoke, off-track dust, collision
  bumps, and a results table when the race finishes.
- **Controls**: steer with ← → or A / D, accelerate with ↑ or W, brake with
  ↓ or S, boost with Shift. Mouse: click START. R restarts, P pauses,
  M mutes.
- **Sound**: synthesised engine hum, countdown beeps, lap chime and finish
  fanfare — all generated with WebAudio, no audio files.

## Play it

Serve `game/` with any static server and open `index.html` in desktop
Chrome, for example:

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080. No build step, no dependencies, no network.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun
  library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/index.html` — the page; `game/src/` holds one file per job:
  `config.js` (circuit, cars, tuning), `track.js` (circuit geometry),
  `input.js` (keyboard and mouse), `physics.js` (car physics, AI drivers,
  lap counting), `audio.js` (synthesised sound), `render.js` (world, cars,
  HUD), `shots.js` (staged screenshot scenes), `main.js` (loop and race
  state machine).
- `screenshots/` — three real renders of the game's own code: the starting
  grid, a mid-race chase on lap 2, and the finish results.

## License

MIT — see `LICENSE`.

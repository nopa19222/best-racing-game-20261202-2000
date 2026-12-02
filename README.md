# best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/nopa19222/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/nopa19222/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Ember Coast Grand Prix — a complete, original top-down racing game for the
make.fun best racing game bounty. No network requests, no libraries — plain
canvas, keyboard + mouse.

Entered in the [make.fun bounty](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000).

## Run it

```sh
cd game && python3 -m http.server 8000
```

Then open http://localhost:8000 in desktop Chrome.

## How to play

Pick one of three cars (keys 1–3), press Enter, and race 3 laps against
5 rivals around the Ember Coast Loop.

- **Drive:** WASD / arrow keys, or hold the mouse button and drag to steer.
- **Brake early:** the lighthouse hairpin and the stadium section punish
  late braking. Drifting (hard steering at speed) leaves skid marks and
  smoke but scrubs speed.
- **Cars play differently:** the Ember Comet is balanced, the Dune Fox is
  nimble with huge cornering grip, the Iron Manta is fastest on the straight
  but slides everywhere. Rivals have their own cars, skill, and racing lines,
  with light rubber-banding to keep the field close.
- **HUD:** lap counter, live position, speed in km/h, race time, gap to the
  car ahead, and a minimap — all off the road.
- **R / P / M:** restart, pause, mute. Engine and skid sounds are
  synthesised with WebAudio; there are no audio files.

## Structure

- `game/src/config.js` — track shape, car definitions, race rules
- `game/src/track.js` — spline geometry, lap progress, corner look-ahead
- `game/src/physics.js` — car physics: grip, drift, walls, off-track drag
- `game/src/driver.js` — AI rivals and the autopilot
- `game/src/input.js` — keyboard + mouse input
- `game/src/audio.js` — synthesised engine/skid/countdown sounds
- `game/src/render.js` — canvas drawing, HUD, minimap, screens
- `game/src/race.js` — race state, laps, positions, results
- `game/src/shots.js` — deterministic screenshot modes (`?shot=start|play|duel|end`)
- `game/src/main.js` — game loop and phase flow

## Screenshot modes

`game/index.html?shot=start` (grid under the lights), `?shot=play`
(mid-race), `?shot=duel` (nose-to-tail battle), `?shot=end` (results table).
Each fast-forwards the real physics with the autopilot, so the screenshots
are honest renders of the game's own code.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=wkvx07fx&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

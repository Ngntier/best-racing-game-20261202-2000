# best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Ngntier/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Ngntier/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Ember Circuit — a top-down circuit racer: 3 laps of the Ember Loop against five rivals, at sunset. Brake early for the hairpin, drift the carousel, and mind the pack — the field rubber-bands to stay close all race.

## Run it

```sh
node main.ts
```

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.

- **Track:** the Ember Loop — a long start straight, a fast kink, a sweeping carousel, S-curves across the top and a tight hairpin down the left side. Red/white curbs mark the corners; the checkered line is the start/finish.
- **Cars:** six distinct silhouettes and colours. You drive the ember-orange car (gold ring, star on the nose).
- **Race:** standing start under red lights, 3 laps, live positions, best lap, final time and a full results table at the end.
- **Feel:** drift with the handbrake (smoke and skid marks), scrape the edge (sparks), run wide onto the grass and it costs you speed.
- **Controls:** ↑/W accelerate, ↓/S brake, ←/→ or A/D steer, Space handbrake, R instant restart, P pause. Mouse: click START RACE, click to race again.
- **HUD:** lap counter, position, speed in km/h, race time, best lap, minimap.

Plays offline from `game/index.html` — no network requests, no build step.
Screenshots in `screenshots/` are real renders of this game's own code.

[![make.fun](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/xuldqi/neon-tide-pinball/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/xuldqi/neon-tide-pinball/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

# Neon Tide Pinball

An original pinball game for [make.fun's "Make the best pinball game" bounty](https://make.fun/bounty/best-pinball-game-20261208-1600). A neon tide table with three pop bumpers, a ramp, an orbit, TIDE rollover lanes, drop targets, slingshots and a plunger lane — three balls per game, a multiplier to chase, and an extra ball at 25,000. All art is drawn in code and all sound is synthesised with the Web Audio API; the game runs offline in a desktop browser from its own files, with no network requests.

## How to play

- **Hold Space** to charge the plunger, **release** to launch.
- **Z** or **←** flips the left flipper, **/** or **→** flips the right one. Clicking the left or right half of the table flips too.
- **P** pauses, **M** mutes.

Score: bumper 100, sling 50, rollover lane 100, inlane 75, drop target 150 (all three down banks +1000), ramp 250, orbit 200. Light all four TIDE lanes for a multiplier up to x5 (20 s) and a +500 bonus. Reach 25,000 for an extra ball. Drain between the flippers and the ball is lost; after the third ball the game is over.

## How to run

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser. No build step, no dependencies.

## Layout

- `game/` — the playable game as static files (`index.html` plus ES modules under `src/`: config, physics, table, world, render, input, audio, shots, self-test)
- `screenshots/` — four real renders of the game (title, play, scoring, game over)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `shots.json` — the four screenshot scenes

## Self-test

Open `game/index.html?selftest=1` in a browser: 12 checks run in-page (serve, launch, arch, bumpers, flippers, slings, lanes, targets, ramp, drain, game over, full autopilot game) and the report is written into `#selftest-report`.

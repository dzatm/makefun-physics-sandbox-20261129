# Tumble Lab — Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/dzatm/makefun-physics-sandbox-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/dzatm/makefun-physics-sandbox-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A complete 2D physics sandbox that runs offline in desktop Chrome from static
files. Build towers, bridges, catapults and rocket buggies out of balls,
crates, planks and wheels — link them with springs and ropes, pin them in
mid-air, bolt on rockets, then wreck it all with bombs.

## Play

- **Tools (keys 1–0, E):** Grab & fling, Ball, Crate, Plank (click-drag to
  aim), Wheel, Spring, Rope, Pin, Bomb, Rocket, Erase.
- **Materials:** Wood, Metal, Rubber, Ice, Stone — different weight, bounce
  and grip.
- **Presets:** Tower, Bridge, Catapult, Buggy, Domino Run, Empty Lab.
- **Challenges:** Topple! (knock the star down), Bucket Ball, Bridge Gap.
- **Keys:** Space detonate, B ball rain, G cycle gravity (Moon/Earth/Heavy/
  Zero-G), T slow-motion, P pause, R reset, Q/W rotate plank, M material.

## Run locally

```sh
node serve.ts        # then open http://localhost:8080
```

Hand in (writes `out/` with `game/`, `screenshots/` and `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `game/src/physics.js` — impulse rigid-body engine (circles + boxes, SAT,
  friction, springs, ropes)
- `game/src/bodies.js` — part factories
- `game/src/world.js` — world state, presets, explosions, challenges
- `game/src/render.js` — canvas drawing + HUD/toolbar
- `game/src/input.js` — pointer/keyboard, drag & throw
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=…`)
- `game/src/main.js` — boot + fixed-step loop
- `main.ts` / `serve.ts` — make.fun hand-in + local server

No network requests, no build step, no external assets. Sounds are synthesized
with WebAudio. MIT licensed.

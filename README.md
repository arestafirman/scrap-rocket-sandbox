[![Make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/arestafirman/scrap-rocket-sandbox/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/arestafirman/scrap-rocket-sandbox/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

# Scrap Rocket — Build It, Launch It, Beat 1,000 m

A physics sandbox game for the [Make.fun best physics sandbox game bounty](https://make.fun/c/best-physics-sandbox-game-20261129-0300). Build a rocket out of scrap parts at a sunset launch yard, light it, and chase 1,000 m of apogee — or watch it snap apart mid-flight and rebuild it stronger.

## How to play

- **Build mode:** click a part in the left toolbar, then click a grid slot on the rocket to install it. Click an installed part to remove it. Engines only fit the bottom row; nose cone and parachute belong up top.
- **Live numbers:** the right panel shows total mass, thrust, thrust-to-weight and an honest predicted apogee — the same simulation that flies the rocket, run with calm air.
- **Launch:** press the LAUNCH button or Enter. Countdown, ignition, smoke and flame, staging (empty tanks drop away), and a live HUD: altitude, velocity, apogee, fuel, next target.
- **Break it:** side wind gusts push the rocket sideways and fins fight the tilt. If the lateral load beats a joint's strength, the strut snaps and parts tumble away as debris. Heavy payloads without struts next to them are asking for it.
- **Mission result:** apogee in metres, targets passed (500 / 1,000 / 2,000 m), landed intact or smashed to pieces — then press R to rebuild and fly again.
- **Keys:** Enter/Space launch · R rebuild · P pause · M mute.

## Physics (our own, no engine)

Gravity, thrust, quadratic air drag (thinning with altitude), side wind with seeded gusts, fin stabilisation torque, and per-joint structural failure. Every part's mass, thrust, fuel and joint strength comes from `game/src/parts.js`; the integrator lives in `game/src/physics.js`.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no external assets — every pixel is procedural canvas art and every sound is procedural WebAudio.

## Deterministic screenshots

The four screenshots in `screenshots/` are real renders of the game, staged by `game/src/shots.js` from seed 7:

1. `1-build.jpg` — build mode, sturdy 8-part rocket on the pad with toolbar and live stats
2. `2-launch.jpg` — mid-flight with smoke, flame and full HUD
3. `3-break.jpg` — fragile build, strut snapped, parts tumbling
4. `4-result.jpg` — the MISSION screen with the real apogee from that flight

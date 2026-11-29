// Scrap Rocket — deterministic screenshot scenes. One job: for ?shot=<name>
// put the game into an exact, reproducible state by playing the real rules
// forward from a fresh world (preset build + real physics), never by faking
// numbers. Paint twice, then set window.__shotReady.
import { sturdyPreset, fragilePreset, liveStats } from './builder.js';
import { startFlight, stepFlight } from './flight.js';
import { makeRng } from './random.js';

const DT = 1 / 60;

function fillSmokeTrail(state, seed) {
  const rng = makeRng(seed * 31 + 5);
  state.particles = [];
  for (let i = 0; i < 60; i++) {
    const depth = i / 60; // 0 = at the nozzle, 1 = far below
    state.particles.push({
      x: 640 + rng.range(-46, 46) * (0.5 + depth),
      y: 600 + depth * 260,
      vx: rng.range(-8, 8),
      vy: rng.range(-14, -4),
      size: 14 + depth * 30,
      gray: 200 + Math.floor(rng.range(0, 40)),
      life: 0.9 - depth * 0.55,
    });
  }
}

function fillExplosionPuffs(state, seed, cx, cy) {
  const rng = makeRng(seed * 17 + 3);
  state.particles = [];
  // Wide smoke cloud from the breakup.
  for (let i = 0; i < 56; i++) {
    state.particles.push({
      x: cx + rng.range(-170, 170),
      y: cy + rng.range(-130, 130),
      vx: rng.range(-10, 10),
      vy: rng.range(-10, 10),
      size: 10 + rng.range(0, 24),
      gray: 120 + Math.floor(rng.range(0, 100)),
      life: 0.7 - rng.range(0, 0.3),
    });
  }
  // Small dark shards flung out of the explosion.
  for (let i = 0; i < 26; i++) {
    state.particles.push({
      shard: true,
      x: cx + rng.range(-220, 220),
      y: cy + rng.range(-160, 160),
      vx: rng.range(-10, 10),
      vy: rng.range(-10, 10),
      size: 6 + rng.range(0, 10),
      gray: 60 + Math.floor(rng.range(0, 50)),
      rot: rng.range(0, Math.PI),
      life: 0.9 - rng.range(0, 0.25),
    });
  }
}

function refreshBuildStats(state) {
  state.stats = liveStats(state.builder, state.seed);
  state.logLines = [
    'Selamat datang di Scrap Rocket!',
    'Pasang part dari toolbar ke grid.',
    `Target: capai ${Math.round(state.stats.apogee).toLocaleString('en-US')} m apogee — kejar 1.000 m!`,
    ...state.stats.warnings.map((w) => `⚠ ${w}`),
  ];
}

// Stage one named scene. Returns real numbers from the sim for the report.
export function stageShot(name, seed, state) {
  state.seed = seed;
  state.particles = [];
  if (name === 'build') {
    state.builder = sturdyPreset();
    state.mode = 'build';
    state.flight = null;
    refreshBuildStats(state);
    return { shot: name, apogee: Math.round(state.stats.apogee) };
  }

  if (name === 'launch') {
    state.builder = sturdyPreset();
    state.flight = startFlight(state.builder, seed);
    state.mode = 'flight';
    let steps = 0;
    // Early moment (ALT ~110 m, T+~2 s): the whole 8-part stack is still
    // bolted together — staging only drops the big tank at ~267 m — and the
    // pad is still in frame, so altitude and picture agree.
    while (steps < 60 * 12) {
      const r = stepFlight(state.flight, DT);
      const rocket = state.flight.rocket;
      if (rocket.alt > 110 || r === 'done') break;
      steps++;
    }
    fillSmokeTrail(state, seed);
    return { shot: name, apogee: Math.round(state.flight.rocket.apogee) };
  }

  if (name === 'break') {
    state.builder = fragilePreset();
    state.flight = startFlight(state.builder, seed);
    state.mode = 'flight';
    let steps = 0;
    let brokeAt = -1;
    while (steps < 60 * 25) {
      stepFlight(state.flight, DT);
      const rocket = state.flight.rocket;
      if (rocket.breakCount > 0 && brokeAt < 0) brokeAt = rocket.time;
      // Wait 5.5 s after the first break: parts need time to scatter and
      // tumble apart, the fuel-less stub stops burning and starts falling,
      // otherwise the wreck still reads as a vertical column.
      if (brokeAt > 0 && rocket.time > brokeAt + 5.5) break;
      if (rocket.landed) break;
      steps++;
    }
    fillExplosionPuffs(state, seed, 640, 430);
    return {
      shot: name,
      apogee: Math.round(state.flight.rocket.apogee),
      breaks: state.flight.rocket.breakCount,
      brokeAt,
    };
  }

  if (name === 'result') {
    state.builder = sturdyPreset();
    state.flight = startFlight(state.builder, seed);
    let steps = 0;
    while (state.flight.phase !== 'done' && steps < 60 * 150) {
      stepFlight(state.flight, DT);
      steps++;
    }
    state.mode = 'result';
    const res = state.flight.result;
    return {
      shot: name,
      apogee: res ? res.apogee : 0,
      outcome: res ? res.outcome : 'unknown',
    };
  }

  return { shot: name };
}

// Scrap Rocket — our own 2D rocket physics. One job: integrate thrust,
// gravity, drag, wind, tilt and structural failure, with nothing borrowed.
// Units are arcade metres / kilograms / seconds; the same step function runs
// the live game, the builder's predicted apogee, and the screenshot sims.
import {
  GRAVITY, AIR_DENSITY_SEA, SCALE_HEIGHT, CHUTE_DEPLOY_ALT,
  SAFE_LAND_SPEED, SAFE_LAND_TILT,
} from './config.js';
import { PARTS, buildTotals, slotKey } from './parts.js';
import { makeRng, gustNoise } from './random.js';

export function airDensity(alt) {
  return AIR_DENSITY_SEA * Math.exp(-Math.max(0, alt) / SCALE_HEIGHT);
}

// Build a flight-ready rocket from the builder's slot map.
export function createRocket(slots, seed) {
  const totals = buildTotals(slots);
  const rng = makeRng(seed * 7919 + 13);
  const parts = totals.parts.map((s) => ({
    col: s.col, row: s.row, partId: s.partId, def: s.def,
    attached: true, fuel: s.def.fuel,
  }));
  return {
    seed,
    parts,
    alt: 0, vel: 0, x: 0, vx: 0, tilt: 0, angVel: 0,
    time: 0, apogee: 0, maxVel: 0,
    windBase: rng.range(-7, 7),
    debris: [],
    events: [],
    chuteDeployed: false,
    landed: false, outcome: null, outcomeText: '',
    stagedCount: 0, breakCount: 0,
  };
}

function attachedParts(rocket) {
  return rocket.parts.filter((p) => p.attached);
}

function rocketTotals(rocket) {
  let dryMass = 0;
  let fuel = 0;
  let thrust = 0;
  let burn = 0;
  let drag = 0.35;
  let fins = 0;
  for (const p of attachedParts(rocket)) {
    dryMass += p.def.mass;
    fuel += p.fuel;
    thrust += p.def.thrust;
    burn += p.def.burn;
    drag += p.def.drag;
    if (p.partId === 'fin') fins++;
  }
  return { dryMass, fuel, thrust, burn, drag, fins, mass: dryMass + fuel * 0.4 };
}

function hasStrutNeighbour(rocket, part) {
  return attachedParts(rocket).some(
    (p) =>
      p.partId === 'strut' &&
      Math.abs(p.col - part.col) + Math.abs(p.row - part.row) === 1,
  );
}

function massAbove(rocket, part) {
  let m = 0;
  for (const p of attachedParts(rocket)) {
    if (p.row > part.row) m += p.def.mass;
  }
  return m;
}

// Deterministic scatter in [0,1) from (seed, salt) — debris must tumble apart
// without Math.random, so screenshot sims stay reproducible.
function scatterRand(seed, salt) {
  const s = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function detachPart(rocket, part, cause) {
  part.attached = false;
  // A detached part gets kicked sideways and set spinning: without this,
  // every part in the single centre column would fall straight down in a
  // neat stack and a breakup would still look like a rocket.
  const salt = Math.floor(rocket.time * 60) * 7 + part.row * 13 + part.col;
  const r1 = scatterRand(rocket.seed, salt + 1);
  const r2 = scatterRand(rocket.seed, salt + 2);
  const r3 = scatterRand(rocket.seed, salt + 3);
  rocket.debris.push({
    partId: part.partId, def: part.def,
    x: rocket.x + (part.col - 1) * 1.2,
    alt: Math.max(0, rocket.alt + part.row * 1.1),
    vx: rocket.vx + (part.col - 1) * 1.5 + (r1 - 0.5) * 10,
    vy: rocket.vel * 0.4 + (r2 - 0.5) * 8,
    angle: rocket.tilt + (part.col - 1) * 0.4 + (r3 - 0.5) * 1.8,
    angVel: (part.col - 1) * 1.2 + (r2 - 0.5) * 6,
    cause,
  });
}

function logEvent(rocket, kind, text) {
  rocket.events.push({ t: rocket.time, kind, text });
}

// One fixed step. opts.calm disables wind/gusts (used by the apogee predictor).
export function stepRocket(rocket, dt, opts = {}) {
  if (rocket.landed) return;
  const calm = !!opts.calm;
  rocket.time += dt;
  const t = rocket.time;

  const totals = rocketTotals(rocket);
  const hasEngine = totals.thrust > 0;
  const thrusting = hasEngine && totals.fuel > 0;

  // Burn fuel from the lowest tank first (staging order).
  if (thrusting) {
    let burnLeft = totals.burn * dt;
    const tanks = attachedParts(rocket)
      .filter((p) => p.def.fuel > 0)
      .sort((a, b) => a.row - b.row);
    for (const tank of tanks) {
      if (burnLeft <= 0) break;
      const take = Math.min(tank.fuel, burnLeft);
      tank.fuel -= take;
      burnLeft -= take;
    }
  }

  // Recompute after burn (mass dropped).
  const m = rocketTotals(rocket);
  const mass = Math.max(1, m.mass);

  // Vertical: thrust up, gravity down, quadratic drag.
  const rho = airDensity(rocket.alt);
  let dragCoef = m.drag;
  if (rocket.chuteDeployed) {
    // Chute sized to the rocket: terminal velocity ~10 m/s at sea level.
    dragCoef = (mass * GRAVITY) / (0.5 * rho * 100);
  }
  const dragForce = 0.5 * rho * dragCoef * Math.abs(rocket.vel) * rocket.vel;
  const thrust = thrusting ? m.thrust : 0;
  const aVert = (thrust - mass * GRAVITY - dragForce) / mass;

  // Wind + tilt: gusts push sideways, thrust along a tilted axis pushes too.
  const wind = calm ? 0 : rocket.windBase + gustNoise(rocket.seed, t) * 4;
  const aLat = (wind - rocket.vx) * 0.04 + (thrusting ? (thrust * Math.sin(rocket.tilt)) / mass : 0);

  // Tilt: fins stabilise, gusts excite. No fins = the rocket wanders.
  // A rocket that already lost parts is damaged: it loses most of its
  // stability and gets knocked around, so a breakup visibly tumbles
  // instead of coasting on upright like nothing happened.
  const damaged = rocket.breakCount > 0;
  const stab = (0.5 + m.fins * 1.6) * (damaged ? 0.25 : 1);
  const gustTorque = calm ? 0 : gustNoise(rocket.seed + 99, t) * 0.25 * (1 - m.fins * 0.18) * (damaged ? 3 : 1);
  const angAcc = -stab * rocket.tilt - 1.4 * rocket.angVel + gustTorque;

  rocket.vel += aVert * dt;
  rocket.alt += rocket.vel * dt;
  rocket.vx += aLat * dt;
  rocket.x += rocket.vx * dt;
  rocket.angVel += angAcc * dt;
  rocket.tilt += rocket.angVel * dt;
  rocket.tilt = Math.max(-1.2, Math.min(1.2, rocket.tilt));

  if (rocket.alt > rocket.apogee) rocket.apogee = rocket.alt;
  if (Math.abs(rocket.vel) > rocket.maxVel) rocket.maxVel = Math.abs(rocket.vel);

  // Structural failure: lateral + angular load vs each joint's strength.
  for (const part of attachedParts(rocket)) {
    if (part.partId === 'engineThunder' || part.partId === 'engineBoom' || part.partId === 'enginePuff') continue;
    const load =
      (massAbove(rocket, part) * 0.5 + part.def.mass) * Math.abs(aLat) * 0.8 +
      Math.abs(angAcc) * (part.row + 1) * 6;
    const strength = part.def.attach + (hasStrutNeighbour(rocket, part) ? 200 : 0);
    if (load > strength) {
      detachPart(rocket, part, 'break');
      rocket.breakCount++;
      logEvent(rocket, 'break', `STRUT PATAH! ${part.def.name} lepas di ${Math.round(rocket.alt)} m`);
    }
  }

  // Staging: an empty tank drops away.
  for (const part of attachedParts(rocket)) {
    if (part.def.fuel > 0 && part.fuel <= 0) {
      detachPart(rocket, part, 'stage');
      rocket.stagedCount++;
      logEvent(rocket, 'stage', `STAGE: ${part.def.name} kosong, dilepas di ${Math.round(rocket.alt)} m`);
    }
  }

  // Parachute: opens below 350 m on the way down.
  if (!rocket.chuteDeployed && rocket.vel < 0 && rocket.alt < CHUTE_DEPLOY_ALT) {
    if (attachedParts(rocket).some((p) => p.partId === 'chute')) {
      rocket.chuteDeployed = true;
      logEvent(rocket, 'chute', `PARASUT TERBUKA di ${Math.round(rocket.alt)} m — turun pelan`);
    }
  }

  // Touchdown.
  if (rocket.alt <= 0 && rocket.vel < 0) {
    rocket.alt = 0;
    const speed = Math.abs(rocket.vel);
    const intact = speed <= SAFE_LAND_SPEED && Math.abs(rocket.tilt) <= SAFE_LAND_TILT;
    rocket.landed = true;
    if (intact) {
      rocket.outcome = 'landed';
      rocket.outcomeText = 'MENDARAT UTUH';
      logEvent(rocket, 'land', `MENDARAT UTUH — ${Math.round(rocket.apogee)} m, kecepatan ${speed.toFixed(1)} m/s`);
    } else {
      rocket.outcome = 'crash';
      rocket.outcomeText = 'HANCUR BERKEPING';
      for (const part of attachedParts(rocket)) detachPart(rocket, part, 'crash');
      logEvent(rocket, 'crash', `HANCUR di ${speed.toFixed(0)} m/s — bangun lagi, perkuat strutnya!`);
    }
    rocket.vel = 0;
  }

  // Debris falls and tumbles on its own.
  for (const d of rocket.debris) {
    if (d.alt <= 0 && d.vy <= 0) {
      d.alt = 0;
      d.vy = 0;
      d.vx *= 0.6;
      d.angVel *= 0.6;
      continue;
    }
    d.vy -= GRAVITY * dt;
    d.vy *= 1 - 0.02 * dt;
    d.x += d.vx * dt;
    d.alt += d.vy * dt;
    d.angle += d.angVel * dt;
    if (d.alt < 0) d.alt = 0;
  }
}

// Honest predicted apogee: run the real sim with calm air, no wind.
// Returns { apogee, time, landed } — the number the builder panel shows.
export function predictApogee(slots, seed) {
  const rocket = createRocket(slots, seed);
  if (rocketTotals(rocket).thrust <= 0) return { apogee: 0, time: 0, landed: false };
  const dt = 0.05;
  let steps = 0;
  while (!rocket.landed && steps < 2400) {
    stepRocket(rocket, dt, { calm: true });
    steps++;
  }
  return { apogee: rocket.apogee, time: rocket.time, landed: rocket.landed };
}

// Run a whole flight deterministically (used by the screenshot stager).
export function simulateFlight(slots, seed, maxTime = 120) {
  const rocket = createRocket(slots, seed);
  const dt = 1 / 60;
  let steps = 0;
  while (!rocket.landed && steps < maxTime * 60) {
    stepRocket(rocket, dt);
    steps++;
  }
  return rocket;
}

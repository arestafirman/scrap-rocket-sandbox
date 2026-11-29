// Scrap Rocket — flight mode. One job: countdown, launch, staging log and
// the mission result. The physics itself lives in physics.js; this file is
// the state machine around it.
import { TARGETS, GOAL_APOGEE } from './config.js';
import { createRocket, stepRocket } from './physics.js';

export function startFlight(builder, seed) {
  const rocket = createRocket(builder.slots, seed);
  return {
    rocket,
    countdown: 3.0, // seconds of T-minus before ignition
    phase: 'countdown',
    log: [`T-3.0s — semua sistem siap, angin ${rocket.windBase.toFixed(1)} m/s`],
    smoke: [], // screen-space exhaust particles, spawned by the renderer
    flameFlicker: 0,
    result: null,
  };
}

// Advance one fixed step. Returns 'flying' | 'done'.
export function stepFlight(flight, dt) {
  const rocket = flight.rocket;
  if (flight.phase === 'countdown') {
    flight.countdown -= dt;
    const shown = Math.ceil(flight.countdown);
    const last = flight.log[flight.log.length - 1];
    if (flight.countdown > 0 && !last.startsWith(`T-${shown}`)) {
      flight.log.push(`T-${shown}.0s — hitung mundur...`);
    }
    if (flight.countdown <= 0) {
      flight.phase = 'flying';
      flight.log.push('IGNITION! Roket lepas landas!');
      rocket.events.push({ t: 0, kind: 'launch', text: 'IGNITION! Roket lepas landas!' });
    }
    return 'flying';
  }

  const before = rocket.events.length;
  stepRocket(rocket, dt);
  for (let i = before; i < rocket.events.length; i++) {
    flight.log.push(`${rocket.events[i].t.toFixed(1)}s — ${rocket.events[i].text}`);
  }
  if (flight.log.length > 9) flight.log.splice(0, flight.log.length - 9);

  if (rocket.landed) {
    flight.phase = 'done';
    flight.result = buildResult(rocket);
    return 'done';
  }
  return 'flying';
}

// The MISSION screen data: real apogee from this flight, next target, verdict.
export function buildResult(rocket) {
  const apogee = Math.round(rocket.apogee);
  const nextTarget = TARGETS.find((t) => apogee < t) ?? null;
  const passed = TARGETS.filter((t) => apogee >= t);
  return {
    apogee,
    maxVel: Math.round(rocket.maxVel),
    flightTime: rocket.time,
    outcome: rocket.outcome, // 'landed' | 'crash'
    outcomeText: rocket.outcomeText,
    stages: rocket.stagedCount,
    breaks: rocket.breakCount,
    passedTargets: passed,
    nextTarget,
    goalMet: apogee >= GOAL_APOGEE,
    headline:
      rocket.outcome === 'landed'
        ? apogee >= GOAL_APOGEE
          ? 'TARGET 1.000 m TERCAPAI!'
          : 'MENDARAT UTUH — NAIKKAN LAGI!'
        : 'ROKET HANCUR — PERBAIKI & COBA LAGI',
  };
}

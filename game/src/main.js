// Scrap Rocket — entry point. One job: own the game state, run the fixed
// 1/60 loop, wire input actions, play procedural WebAudio, and stage the
// deterministic ?shot= scenes for screenshots.
import { CANVAS_W, CANVAS_H } from './config.js';
import { sturdyPreset, liveStats, placePart, removePart, clearBuild } from './builder.js';
import { startFlight, stepFlight } from './flight.js';
import { drawGame } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7') || 7;
const shotName = params.get('shot');

const state = {
  mode: 'build',
  paused: false,
  muted: false,
  seed,
  builder: sturdyPreset(),
  stats: null,
  logLines: [],
  flight: null,
  particles: [],
  time: 0,
};

function refreshBuild() {
  state.stats = liveStats(state.builder, state.seed);
  state.logLines = [
    'Selamat datang di Scrap Rocket!',
    'Pasang part dari toolbar ke grid roket.',
    `Prediksi apogee: ${Math.round(state.stats.apogee).toLocaleString('en-US')} m — kejar 1.000 m!`,
    ...state.stats.warnings.map((w) => `⚠ ${w}`),
  ];
  setStatus(
    `Build mode. Massa ${Math.round(state.stats.mass)} kg, thrust-to-weight ${state.stats.twr.toFixed(2)}, predicted apogee ${Math.round(state.stats.apogee)} meter.`,
  );
}

function setStatus(msg) {
  if (statusEl) statusEl.textContent = msg;
}

// ---- procedural audio (WebAudio, no assets) -------------------------------
let audioCtx = null;
let rumble = null;

function ensureAudio() {
  if (audioCtx || state.muted) return null;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    audioCtx = null;
  }
  return audioCtx;
}

function blip(freq = 660) {
  if (state.muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.08, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.09);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + 0.1);
  } catch { /* audio is decoration, never fatal */ }
}

function startRumble() {
  if (state.muted) return;
  const ac = ensureAudio();
  if (!ac || rumble) return;
  try {
    const len = ac.sampleRate * 1;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    const g = ac.createGain();
    g.gain.value = 0.12;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
    rumble = { src, g };
  } catch { rumble = null; }
}

function stopRumble() {
  if (!rumble) return;
  try {
    rumble.g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    rumble.src.stop(audioCtx.currentTime + 0.2);
  } catch { /* ignore */ }
  rumble = null;
}

function boom() {
  if (state.muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const len = ac.sampleRate * 0.6;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const g = ac.createGain();
    g.gain.value = 0.25;
    src.connect(g).connect(ac.destination);
    src.start();
  } catch { /* ignore */ }
}

// ---- actions ---------------------------------------------------------------
const actions = {
  selectPart(id) {
    state.builder.selected = id;
    blip(660);
  },
  clickSlot(col, row) {
    const key = `${col},${row}`;
    if (state.builder.slots[key]) {
      removePart(state.builder, col, row);
      blip(330);
    } else if (placePart(state.builder, state.builder.selected, col, row)) {
      blip(880);
    }
    refreshBuild();
  },
  launch() {
    if (state.mode !== 'build') return;
    if (!(state.stats.thrust > 0 && state.stats.fuel > 0 && state.stats.twr >= 1)) {
      setStatus('Roket belum bisa terbang — cek peringatan di panel kanan.');
      return;
    }
    state.flight = startFlight(state.builder, state.seed);
    state.mode = 'flight';
    state.particles = [];
    startRumble();
    setStatus('Hitung mundur — roket meluncur!');
  },
  clearBuild() {
    clearBuild(state.builder);
    refreshBuild();
    blip(440);
  },
  rebuild() {
    stopRumble();
    state.flight = null;
    state.particles = [];
    state.mode = 'build';
    refreshBuild();
  },
  flyAgain() {
    actions.rebuild();
    actions.launch();
  },
  togglePause() {
    state.paused = !state.paused;
  },
  toggleMute() {
    state.muted = !state.muted;
    if (state.muted) stopRumble();
  },
};

// Exposed for automated play-testing (read-only handle; the game never reads it).
window.__game = state;

attachInput(canvas, state, actions);

// ---- deterministic shot mode ----------------------------------------------
let shotInfo = null;
if (shotName) {
  shotInfo = stageShot(shotName, seed, state);
  if (state.mode === 'build') refreshBuild();
  window.__shotInfo = shotInfo;
} else {
  refreshBuild();
}

// ---- fixed-step loop -------------------------------------------------------
let last = performance.now();
let acc = 0;
const DT = 1 / 60;
let framesPainted = 0;

function spawnSmoke() {
  const flight = state.flight;
  if (!flight || flight.phase !== 'flying') return;
  const r = flight.rocket;
  const thrusting = r.parts.some((p) => p.attached && p.def.thrust > 0) && r.parts.some((p) => p.attached && p.fuel > 0);
  if (!thrusting) return;
  for (let i = 0; i < 3; i++) {
    state.particles.push({
      x: 640 + (Math.random() - 0.5) * 36,
      y: 604 + Math.random() * 10,
      vx: (Math.random() - 0.5) * 50,
      vy: 30 + Math.random() * 60,
      size: 12 + Math.random() * 16,
      gray: 190 + Math.floor(Math.random() * 50),
      life: 1,
    });
  }
  if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy *= 1 - 0.4 * dt;
    p.life -= dt * 0.45;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!state.paused) {
    acc += elapsed;
    let guard = 0;
    while (acc >= DT && guard < 8) {
      acc -= DT;
      guard++;
      state.time += DT;
      if (state.mode === 'flight' && state.flight) {
        const beforeBreaks = state.flight.rocket.breakCount;
        const res = stepFlight(state.flight, DT);
        if (state.flight.rocket.breakCount > beforeBreaks) boom();
        if (res === 'done') {
          stopRumble();
          if (state.flight.rocket.outcome === 'crash') boom();
          state.mode = 'result';
          setStatus(
            `Mission selesai: apogee ${state.flight.result.apogee} meter, ${state.flight.result.outcomeText}.`,
          );
        }
        spawnSmoke();
      }
      updateParticles(DT);
    }
  }
  drawGame(ctx, state);
  if (shotName) {
    framesPainted++;
    if (framesPainted >= 2) window.__shotReady = true;
  }
}

canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
requestAnimationFrame(frame);

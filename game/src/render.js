// Scrap Rocket — all procedural drawing. One job: turn game state into a
// readable sunset scene. No images, no fonts loaded, no network — every
// pixel is canvas code.
import {
  CANVAS_W, CANVAS_H, COLORS, GROUND_Y, ROCKET_CX, ROCKET_SCREEN_Y,
  PX_PER_M, GRID_COLS, GRID_ROWS, CELL, GRID_X0, GRID_Y0,
  TOOLBAR, STATS_PANEL, LOG_PANEL, TOPBAR, TARGETS, GOAL_APOGEE,
} from './config.js';
import { PARTS, PART_ORDER, buildTotals } from './parts.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, edge = COLORS.panelEdge) {
  ctx.fillStyle = COLORS.panel;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, s, x, y, size, color, weight = 'bold', align = 'left') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// ---- sky, ground, pad -----------------------------------------------------

export function drawSky(ctx, alt, seed) {
  const high = Math.min(1, Math.max(0, alt / 1200));
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, high > 0.5 ? '#0b1030' : COLORS.skyTop);
  g.addColorStop(0.55, COLORS.skyMid);
  g.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Sun, low on the horizon.
  const sunY = 300 - alt * 0.02;
  if (sunY > -80) {
    ctx.fillStyle = COLORS.sun;
    ctx.beginPath();
    ctx.arc(1050, sunY, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,209,102,0.25)';
    ctx.beginPath();
    ctx.arc(1050, sunY, 78, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stars fade in as the rocket climbs.
  if (high > 0.2) {
    ctx.fillStyle = `rgba(255,255,255,${(high - 0.2) * 0.9})`;
    for (let i = 0; i < 70; i++) {
      const sx = ((i * 173 + seed * 31) % 1280);
      const sy = ((i * 97 + seed * 17) % 420);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }

  // Clouds drift past at fixed altitude bands.
  for (let i = 0; i < 8; i++) {
    const band = 60 + i * 170;
    const cy = 640 - (band - alt) * PX_PER_M * 0.6 - 120;
    if (cy < -60 || cy > CANVAS_H + 60) continue;
    const cx = ((i * 317 + seed * 53) % 1400) - 60;
    ctx.fillStyle = 'rgba(255,220,190,0.5)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 60, cy + 8, 60, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawGround(ctx, groundY) {
  if (groundY > CANVAS_H + 40) return;
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(0, groundY, CANVAS_W, CANVAS_H - groundY);
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, groundY, CANVAS_W, 10);
  // Scrub bushes and scrap piles.
  ctx.fillStyle = '#5a4023';
  for (let i = 0; i < 12; i++) {
    const bx = (i * 211) % 1280;
    ctx.beginPath();
    ctx.arc(bx, groundY + 26, 14 + (i % 3) * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distance marker flags every 250 m of altitude, drawn on the ground only.
  ctx.fillStyle = COLORS.cream;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
}

export function drawLaunchpad(ctx, groundY) {
  // Concrete pad.
  ctx.fillStyle = COLORS.concrete;
  rr(ctx, ROCKET_CX - 150, groundY - 14, 300, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#6f675c';
  ctx.fillRect(ROCKET_CX - 150, groundY + 8, 300, 4);
  // Hold-down clamps.
  ctx.fillStyle = COLORS.steel;
  ctx.fillRect(ROCKET_CX - 96, groundY - 34, 14, 20);
  ctx.fillRect(ROCKET_CX + 82, groundY - 34, 14, 20);
  // Service tower with a blinking beacon.
  ctx.fillStyle = '#4a4038';
  ctx.fillRect(ROCKET_CX + 130, groundY - 300, 26, 300);
  ctx.fillStyle = '#6b5f52';
  for (let i = 0; i < 5; i++) ctx.fillRect(ROCKET_CX + 130, groundY - 280 + i * 58, 26, 8);
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath();
  ctx.arc(ROCKET_CX + 143, groundY - 312, 7, 0, Math.PI * 2);
  ctx.fill();
  // Scrap crates and a fuel drum.
  ctx.fillStyle = '#8a6d3b';
  ctx.fillRect(ROCKET_CX - 260, groundY - 44, 52, 44);
  ctx.fillRect(ROCKET_CX - 200, groundY - 30, 40, 30);
  ctx.fillStyle = '#a33';
  ctx.beginPath();
  ctx.arc(ROCKET_CX + 230, groundY - 22, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c33';
  ctx.fillRect(ROCKET_CX + 212, groundY - 44, 36, 22);
  // Wind sock.
  ctx.strokeStyle = COLORS.steel;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(ROCKET_CX - 320, groundY);
  ctx.lineTo(ROCKET_CX - 320, groundY - 120);
  ctx.stroke();
  ctx.fillStyle = COLORS.amber;
  ctx.beginPath();
  ctx.moveTo(ROCKET_CX - 320, groundY - 120);
  ctx.lineTo(ROCKET_CX - 282, groundY - 112);
  ctx.lineTo(ROCKET_CX - 320, groundY - 104);
  ctx.closePath();
  ctx.fill();
}

// ---- rocket parts ---------------------------------------------------------

function drawPartBody(ctx, part, x, y, w, h, t) {
  const def = part.def;
  const c = def.color;
  ctx.fillStyle = c;
  rr(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = shade(c, 0.55);
  ctx.lineWidth = 2;
  ctx.stroke();
  // Rivets.
  ctx.fillStyle = shade(c, 0.7);
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(x + 5, y + 8 + i * ((h - 16) / 2), 3, 3);
    ctx.fillRect(x + w - 8, y + 8 + i * ((h - 16) / 2), 3, 3);
  }
  if (part.partId === 'tankS' || part.partId === 'tankL') {
    // Fuel gauge: remaining fuel as a bright bar.
    const frac = def.fuel > 0 ? part.fuel / def.fuel : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x + 8, y + 8, w - 16, 8);
    ctx.fillStyle = frac > 0.25 ? '#7ee081' : '#ff4d4d';
    ctx.fillRect(x + 8, y + 8, (w - 16) * frac, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL', x + w / 2, y + h - 8);
  } else if (part.partId === 'nose') {
    ctx.fillStyle = shade(c, 1.25);
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.55);
    ctx.lineTo(x + w / 2, y + 2);
    ctx.lineTo(x + w, y + h * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (part.partId === 'fin') {
    ctx.fillStyle = shade(c, 0.8);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 4);
    ctx.lineTo(x + w - 4, y + h - 4);
    ctx.lineTo(x + 4, y + h - 4);
    ctx.closePath();
    ctx.fill();
  } else if (part.partId === 'strut') {
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 6);
    ctx.lineTo(x + w - 6, y + h - 6);
    ctx.moveTo(x + w - 6, y + 6);
    ctx.lineTo(x + 6, y + h - 6);
    ctx.stroke();
  } else if (part.partId === 'payload') {
    ctx.fillStyle = '#2b4a5a';
    ctx.fillRect(x + 6, y + 8, w - 12, 12);
    const blink = Math.sin(t * 5) > 0;
    ctx.fillStyle = blink ? '#ff4d4d' : '#7a1f1f';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 14, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b4a5a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 8);
    ctx.lineTo(x + w / 2, y - 6);
    ctx.stroke();
  } else if (part.partId === 'chute') {
    ctx.fillStyle = '#e35d6a';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h * 0.6, w * 0.36, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHUTE', x + w / 2, y + h - 6);
  } else if (part.partId.startsWith('engine')) {
    // Nozzle + hazard stripes.
    ctx.fillStyle = '#22252a';
    ctx.beginPath();
    ctx.moveTo(x + 6, y + h - 16);
    ctx.lineTo(x + w - 6, y + h - 16);
    ctx.lineTo(x + w - 12, y + h - 2);
    ctx.lineTo(x + 12, y + h - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb703';
    for (let i = 0; i < 3; i++) ctx.fillRect(x + 6 + i * 12, y + h - 26, 6, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.short, x + w / 2, y + 16);
  }
  // Part short label.
  if (!part.partId.startsWith('engine') && part.partId !== 'chute') {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.short, x + w / 2, y + h / 2 + 4);
  }
}

// Draw the stacked rocket. parts: [{col,row,partId,def,fuel}], cx = centre x,
// baseY = screen y of the bottom of row 0. tilt in radians (flight only).
// opts.flush (flight): parts butt up edge-to-edge with a dark spine behind
// the centre column, so the stack reads as ONE solid rocket, not loose tiles.
export function drawRocket(ctx, parts, cx, baseY, tilt, t, opts = {}) {
  const flush = !!opts.flush;
  ctx.save();
  ctx.translate(cx, baseY - (GRID_ROWS * CELL) / 2);
  ctx.rotate(tilt);
  ctx.translate(-cx, -(baseY - (GRID_ROWS * CELL) / 2));
  if (flush && parts.length > 0) {
    // Dark spine behind the centre column: seams read as panel joints.
    const topRow = Math.max(...parts.map((p) => p.row));
    const botRow = Math.min(...parts.map((p) => p.row));
    ctx.fillStyle = '#26221e';
    ctx.fillRect(GRID_X0 + CELL + 6, baseY - (topRow + 1) * CELL, CELL - 12, (topRow - botRow + 1) * CELL);
  }
  for (const part of parts) {
    const x = flush ? GRID_X0 + part.col * CELL : GRID_X0 + part.col * CELL + 3;
    const y = flush ? baseY - (part.row + 1) * CELL : baseY - (part.row + 1) * CELL + 3;
    const w = flush ? CELL : CELL - 6;
    const h = flush ? CELL : CELL - 6;
    drawPartBody(ctx, part, x, y, w, h, t);
  }
  ctx.restore();

  // Engine flame under the lowest engine, while thrusting. Drawn bright and
  // long so it reads through the smoke (particles are painted behind it).
  if (opts.thrusting) {
    const ex = cx;
    const ey = baseY + 2;
    const flick = 0.85 + 0.3 * Math.sin(t * 47) * Math.sin(t * 31);
    const len = 125 * flick;
    const grad = ctx.createLinearGradient(0, ey, 0, ey + len);
    grad.addColorStop(0, '#fff3b0');
    grad.addColorStop(0.35, '#ffb703');
    grad.addColorStop(0.7, '#ff4d00');
    grad.addColorStop(1, 'rgba(255,77,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ex - 22, ey);
    ctx.lineTo(ex + 22, ey);
    ctx.lineTo(ex + 5, ey + len);
    ctx.lineTo(ex - 5, ey + len);
    ctx.closePath();
    ctx.fill();
    // Hot white-yellow core.
    ctx.fillStyle = 'rgba(255,243,176,0.95)';
    ctx.beginPath();
    ctx.moveTo(ex - 10, ey);
    ctx.lineTo(ex + 10, ey);
    ctx.lineTo(ex + 3, ey + len * 0.55);
    ctx.lineTo(ex - 3, ey + len * 0.55);
    ctx.closePath();
    ctx.fill();
  }

  // Open parachute canopy above the rocket.
  if (opts.chuteOpen) {
    const cy = baseY - GRID_ROWS * CELL - 40;
    ctx.fillStyle = '#e35d6a';
    ctx.beginPath();
    ctx.arc(cx, cy, 74, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a2f38';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 70, cy);
    ctx.lineTo(cx - 14, baseY - GRID_ROWS * CELL + 20);
    ctx.moveTo(cx + 70, cy);
    ctx.lineTo(cx + 14, baseY - GRID_ROWS * CELL + 20);
    ctx.moveTo(cx, cy - 0);
    ctx.lineTo(cx, baseY - GRID_ROWS * CELL + 20);
    ctx.stroke();
  }
}

// Tumbling debris pieces. The rocket itself is pinned to screen centre, so
// debris offsets use a wider visual scale than world metres: sideways drift
// reads at ~12 px/m, vertical drift at the world scale (0.55 px/m) so pieces
// that fell away stay on screen instead of dropping out of frame.
export function drawDebris(ctx, rocket, t) {
  for (const d of rocket.debris) {
    const sx = ROCKET_CX + (d.x - rocket.x) * 12;
    const sy = 600 - (d.alt - rocket.alt) * PX_PER_M;
    if (sx < -60 || sx > CANVAS_W + 60 || sy < -60 || sy > CANVAS_H + 60) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(d.angle);
    ctx.fillStyle = d.def.color;
    ctx.fillRect(-22, -15, 44, 30);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-22, -15, 44, 30);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-22, -3, 44, 4);
    ctx.restore();
  }
}

// Smoke puffs (screen space, spawned while thrusting) + explosion shards
// (small dark tumbling rectangles, flagged shard:true by the shot stager).
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    if (p.shard) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillStyle = `rgba(40,28,20,${p.life * 0.85})`;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
      continue;
    }
    ctx.fillStyle = `rgba(${p.gray},${p.gray},${p.gray},${p.life * 0.35})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - p.life * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- build-mode panels ----------------------------------------------------

export function drawToolbar(ctx, builder, stats) {
  panel(ctx, TOOLBAR.x, TOOLBAR.y, TOOLBAR.w, TOOLBAR.h);
  text(ctx, 'PARTS — TOOLBAR', TOOLBAR.x + 14, TOOLBAR.y + 26, 16, COLORS.amber);
  text(ctx, 'Klik part, lalu klik slot grid', TOOLBAR.x + 14, TOOLBAR.y + 46, 12, COLORS.cream, 'normal');
  let y = TOOLBAR.y + 58;
  for (const id of PART_ORDER) {
    const def = PARTS[id];
    const afford = stats.spent + def.cost <= 100;
    const sel = builder.selected === id;
    const by = y;
    const bh = 40;
    ctx.fillStyle = sel ? '#ffb703' : afford ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    rr(ctx, TOOLBAR.x + 10, by, TOOLBAR.w - 20, bh, 7);
    ctx.fill();
    if (sel) {
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = def.color;
    rr(ctx, TOOLBAR.x + 18, by + 7, 26, 26, 5);
    ctx.fill();
    text(ctx, def.name, TOOLBAR.x + 52, by + 18, 13, sel ? COLORS.ink : COLORS.cream);
    text(ctx, `${def.cost} scrap · ${def.mass} kg`, TOOLBAR.x + 52, by + 34, 11, sel ? '#3a2a10' : '#c9b8a0', 'normal');
    y += bh + 4;
  }
  const sel = PARTS[builder.selected];
  const descLines = wrapLines(ctx, sel.desc, TOOLBAR.w - 24, 11);
  let dy = TOOLBAR.y + TOOLBAR.h - 12 - (descLines.length - 1) * 14;
  for (const dl of descLines.slice(0, 3)) {
    text(ctx, dl, TOOLBAR.x + 12, dy, 11, COLORS.cream, 'normal');
    dy += 14;
  }
}

export function drawStatsPanel(ctx, stats) {
  panel(ctx, STATS_PANEL.x, STATS_PANEL.y, STATS_PANEL.w, STATS_PANEL.h);
  text(ctx, 'ROKETMU — LIVE', STATS_PANEL.x + 14, STATS_PANEL.y + 26, 16, COLORS.amber);
  const rows = [
    ['Massa total', `${Math.round(stats.mass)} kg`],
    ['Thrust', `${stats.thrust.toLocaleString('en-US')} N`],
    ['Thrust/Weight', stats.thrust > 0 ? stats.twr.toFixed(2) : '—'],
    ['Bahan bakar', `${stats.fuel} unit`],
  ];
  let y = STATS_PANEL.y + 54;
  for (const [k, v] of rows) {
    text(ctx, k, STATS_PANEL.x + 14, y, 14, COLORS.cream, 'normal');
    text(ctx, v, STATS_PANEL.x + STATS_PANEL.w - 14, y, 14, COLORS.cream, 'bold', 'right');
    y += 24;
  }
  text(ctx, 'PREDICTED APOGEE', STATS_PANEL.x + 14, y + 6, 13, COLORS.amber);
  text(ctx, `${Math.round(stats.apogee).toLocaleString('en-US')} m`, STATS_PANEL.x + 14, y + 40, 32, stats.apogee >= GOAL_APOGEE ? COLORS.ok : COLORS.cream);
  y += 56;
  // Budget bar.
  text(ctx, `Budget: ${stats.spent}/100 scrap`, STATS_PANEL.x + 14, y + 6, 12, COLORS.cream, 'normal');
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  rr(ctx, STATS_PANEL.x + 14, y + 14, STATS_PANEL.w - 28, 12, 6);
  ctx.fill();
  ctx.fillStyle = stats.budgetLeft >= 0 ? COLORS.amber : COLORS.danger;
  rr(ctx, STATS_PANEL.x + 14, y + 14, (STATS_PANEL.w - 28) * Math.min(1, stats.spent / 100), 12, 6);
  ctx.fill();
  y += 40;
  // Target ladder — PREDICTION only in build mode: nothing has flown yet,
  // so no green check and no "TERCAPAI" claim before launch.
  text(ctx, 'TARGET', STATS_PANEL.x + 14, y + 6, 13, COLORS.amber);
  y += 28;
  for (const t of TARGETS) {
    const pred = stats.apogee >= t;
    ctx.fillStyle = pred ? COLORS.amber : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(STATS_PANEL.x + 22, y - 4, 7, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${t.toLocaleString('en-US')} m ${pred ? '— diprediksi' : ''}`, STATS_PANEL.x + 38, y, 13, pred ? COLORS.amber : COLORS.cream, pred ? 'bold' : 'normal');
    y += 22;
  }
}

// Wrap one log line to fit maxWidth at the given font size; returns lines.
function wrapLines(ctx, line, maxWidth, size) {
  ctx.font = `normal ${size}px system-ui, sans-serif`;
  const words = String(line).split(' ');
  const out = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      out.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) out.push(cur);
  return out;
}

export function drawLogPanel(ctx, lines) {
  panel(ctx, LOG_PANEL.x, LOG_PANEL.y, LOG_PANEL.w, LOG_PANEL.h);
  text(ctx, 'FLIGHT LOG', LOG_PANEL.x + 14, LOG_PANEL.y + 26, 16, COLORS.amber);
  const wrapped = [];
  for (const line of lines.slice(-7)) wrapped.push(...wrapLines(ctx, line, LOG_PANEL.w - 28, 12));
  let y = LOG_PANEL.y + 52;
  for (const line of wrapped.slice(-7)) {
    text(ctx, line, LOG_PANEL.x + 14, y, 12, COLORS.cream, 'normal');
    y += 18;
  }
}

export function drawLaunchButtons(ctx, canLaunch) {
  const bx = STATS_PANEL.x;
  const by = 672;
  ctx.fillStyle = canLaunch ? '#ffb703' : 'rgba(255,183,3,0.35)';
  rr(ctx, bx, by, 140, 56, 10);
  ctx.fill();
  text(ctx, 'LAUNCH', bx + 70, by + 37, 22, COLORS.ink, 'bold', 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, bx + 150, by, 74, 56, 10);
  ctx.fill();
  text(ctx, 'CLEAR', bx + 187, by + 37, 16, COLORS.cream, 'bold', 'center');
  text(ctx, 'Enter: launch · R: rebuild · P: pause · M: mute', 640, 788, 13, '#c9b8a0', 'normal', 'center');
}

// ---- flight HUD -----------------------------------------------------------

export function drawHud(ctx, flight) {
  const r = flight.rocket;
  panel(ctx, 280, 84, 720, 64);
  const fuelFrac = (() => {
    let total = 0;
    let left = 0;
    for (const p of r.parts) {
      if (p.def.fuel > 0) { total += p.def.fuel; left += p.fuel; }
    }
    return total > 0 ? left / total : 0;
  })();
  text(ctx, `ALT ${Math.max(0, Math.round(r.alt)).toLocaleString('en-US')} m`, 300, 112, 22, COLORS.cream);
  text(ctx, `VEL ${Math.round(r.vel)} m/s`, 470, 112, 22, COLORS.cream);
  text(ctx, `APOGEE ${Math.round(r.apogee).toLocaleString('en-US')} m`, 640, 112, 22, COLORS.amber);
  text(ctx, `FUEL ${Math.round(fuelFrac * 100)}%`, 850, 112, 22, fuelFrac > 0.2 ? COLORS.cream : COLORS.danger);
  const next = TARGETS.find((t) => r.apogee < t);
  text(ctx, next ? `NEXT: ${next.toLocaleString('en-US')} m` : 'ALL TARGETS!', 300, 140, 14, COLORS.amber, 'normal');
  // Wind readout.
  text(ctx, `Angin ${r.windBase >= 0 ? '→' : '←'} ${Math.abs(r.windBase).toFixed(1)} m/s`, 850, 140, 14, COLORS.cream, 'normal');
  // Altitude ruler on the left edge (toolbar is hidden in flight).
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(10, 160, 8, 480);
  const frac = Math.min(1, r.alt / 2000);
  ctx.fillStyle = COLORS.amber;
  ctx.fillRect(6, 160 + (1 - frac) * 480 - 4, 16, 8);
  for (const t of TARGETS) {
    const ty = 160 + (1 - t / 2000) * 480;
    ctx.fillStyle = COLORS.cream;
    ctx.fillRect(6, ty, 28, 2);
    text(ctx, `${t} m`, 40, ty + 4, 11, COLORS.cream, 'normal', 'left');
  }
}

// ---- result screen --------------------------------------------------------

export function drawResult(ctx, result, t) {
  ctx.fillStyle = 'rgba(10,6,16,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 340, 150, 600, 500);
  text(ctx, 'MISSION', 640, 210, 44, COLORS.amber, 'bold', 'center');
  text(ctx, result.headline, 640, 252, 20, result.outcome === 'landed' ? COLORS.ok : COLORS.danger, 'bold', 'center');
  text(ctx, 'APOGEE', 640, 310, 16, COLORS.cream, 'normal', 'center');
  text(ctx, `${result.apogee.toLocaleString('en-US')} m`, 640, 372, 64, COLORS.cream, 'bold', 'center');
  text(ctx, `Kecepatan maks ${result.maxVel} m/s · Waktu ${result.flightTime.toFixed(1)} s`, 640, 404, 14, COLORS.cream, 'normal', 'center');
  text(ctx, `Hasil: ${result.outcomeText} · Stage dilepas: ${result.stages} · Part patah: ${result.breaks}`, 640, 430, 14, COLORS.cream, 'normal', 'center');
  let y = 470;
  for (const tg of TARGETS) {
    const hit = result.apogee >= tg;
    text(ctx, `${hit ? '✓' : '○'} Target ${tg.toLocaleString('en-US')} m ${hit ? 'TERCAPAI' : ''}`, 640, y, 16, hit ? COLORS.ok : COLORS.cream, hit ? 'bold' : 'normal', 'center');
    y += 26;
  }
  text(ctx, result.nextTarget ? `Target berikutnya: ${result.nextTarget.toLocaleString('en-US')} m — tambah thrust atau kurangi massa!` : 'SEMUA TARGET TERCAPAI — KAMU LEGENDA SCRAP!', 640, y + 14, 14, COLORS.amber, 'normal', 'center');
  text(ctx, 'R — REBUILD (perbaiki roketmu) · Enter — TERBANG LAGI', 640, 616, 15, COLORS.cream, 'bold', 'center');
}

// ---- top bar, countdown, pause --------------------------------------------

export function drawTopbar(ctx, state) {
  ctx.fillStyle = 'rgba(20,12,24,0.9)';
  ctx.fillRect(0, 0, CANVAS_W, 72);
  ctx.fillStyle = COLORS.amber;
  ctx.fillRect(0, 72, CANVAS_W, 3);
  text(ctx, 'SCRAP ROCKET', 24, 46, 30, COLORS.amber);
  text(ctx, 'Build it. Launch it. Beat 1,000 m.', 250, 46, 16, COLORS.cream, 'normal');
  const modeLabel = state.mode === 'build' ? 'BUILD MODE' : state.mode === 'flight' ? 'FLIGHT' : 'MISSION';
  text(ctx, modeLabel, 1000, 46, 18, COLORS.cream, 'bold', 'right');
  text(ctx, `seed ${state.seed} · ${state.muted ? 'MUTED' : 'SOUND ON'}`, 1260, 46, 13, '#c9b8a0', 'normal', 'right');
}

export function drawCountdown(ctx, flight) {
  const n = Math.ceil(flight.countdown);
  text(ctx, `T-${n}`, 640, 360, 110, COLORS.amber, 'bold', 'center');
  text(ctx, 'Siap-siap... roket meluncur!', 640, 420, 20, COLORS.cream, 'normal', 'center');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,6,16,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'PAUSED', 640, 400, 60, COLORS.cream, 'bold', 'center');
  text(ctx, 'Tekan P untuk lanjut', 640, 450, 20, COLORS.cream, 'normal', 'center');
}

// ---- master draw ----------------------------------------------------------

export function drawGame(ctx, state) {
  const t = state.time;
  const flight = state.flight;
  const alt = flight ? flight.rocket.alt : 0;
  drawSky(ctx, alt, state.seed);
  const groundY = state.mode === 'build' ? GROUND_Y : 600 + alt * PX_PER_M;
  drawGround(ctx, groundY);
  if (groundY < CANVAS_H + 40) drawLaunchpad(ctx, groundY);
  drawTopbar(ctx, state);

  if (state.mode === 'build') {
    // Grid slots.
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const x = GRID_X0 + col * CELL;
        const y = GRID_Y0 + row * CELL;
        const hover = state.builder.hover && state.builder.hover.col === col && state.builder.hover.row === row;
        ctx.strokeStyle = hover ? COLORS.ok : 'rgba(255,255,255,0.25)';
        ctx.lineWidth = hover ? 3 : 1;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
        ctx.setLineDash([]);
      }
    }
    const parts = Object.entries(state.builder.slots).map(([k, partId]) => {
      const [col, row] = k.split(',').map(Number);
      return { col, row, partId, def: PARTS[partId], fuel: PARTS[partId].fuel };
    });
    drawRocket(ctx, parts, ROCKET_CX, GROUND_Y, 0, t);
    // Ghost of the selected part on the hovered slot.
    if (state.builder.hover) {
      const { col, row } = state.builder.hover;
      if (!state.builder.slots[`${col},${row}`]) {
        ctx.globalAlpha = 0.45;
        drawPartBody(ctx, { partId: state.builder.selected, def: PARTS[state.builder.selected], fuel: PARTS[state.builder.selected].fuel },
          GRID_X0 + col * CELL + 3, GROUND_Y - (row + 1) * CELL + 3, CELL - 6, CELL - 6, t);
        ctx.globalAlpha = 1;
      }
    }
    drawToolbar(ctx, state.builder, state.stats);
    drawStatsPanel(ctx, state.stats);
    drawLogPanel(ctx, state.logLines);
    const canLaunch = state.stats.thrust > 0 && state.stats.fuel > 0 && state.stats.twr >= 1;
    drawLaunchButtons(ctx, canLaunch);
    // GOAL strip on a dark backing so it reads over the brown ground.
    const goalText = 'GOAL: beat 1,000 m — build bisa rusak, perbaiki & terbang lagi!';
    ctx.font = 'normal 14px system-ui, sans-serif';
    const gw = ctx.measureText(goalText).width;
    ctx.fillStyle = 'rgba(10,6,16,0.72)';
    rr(ctx, 640 - gw / 2 - 14, 650, gw + 28, 30, 8);
    ctx.fill();
    text(ctx, goalText, 640, 670, 14, COLORS.amber, 'normal', 'center');
  } else if (state.mode === 'flight') {
    const r = flight.rocket;
    // Flame only while an ATTACHED engine still has fuel left (remaining
    // fuel, not tank capacity — a wreck that lost its tanks burns no flame,
    // even if a detached tank tumbling away still holds fuel).
    const thrusting = flight.phase === 'flying' && r.parts.some((p) => p.attached && p.def.thrust > 0) && r.parts.some((p) => p.attached && p.fuel > 0);
    // Attached parts stay bolted together: compact them so a staged tank
    // leaves no empty gap in the stack, and draw them flush (one silhouette).
    const attached = r.parts
      .filter((p) => p.attached)
      .sort((a, b) => a.row - b.row)
      .map((p, i) => ({ ...p, row: i }));
    // Smoke behind the rocket so the flame stays visible on top of it.
    drawParticles(ctx, state.particles);
    drawRocket(ctx, attached, ROCKET_CX, 600, r.tilt, t, {
      thrusting,
      chuteOpen: r.chuteDeployed,
      flush: true,
    });
    drawDebris(ctx, r, t);
    drawHud(ctx, flight);
    drawLogPanel(ctx, flight.log);
    if (flight.phase === 'countdown') drawCountdown(ctx, flight);
  } else if (state.mode === 'result' && flight.result) {
    drawResult(ctx, flight.result, t);
  }

  if (state.paused) drawPaused(ctx);
}

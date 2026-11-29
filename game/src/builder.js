// Scrap Rocket — build mode. One job: the slot grid, the toolbar selection,
// the live numbers, and the two deterministic presets (sturdy / fragile).
import { GRID_COLS, GRID_ROWS, SCRAP_BUDGET, GRAVITY, TARGETS } from './config.js';
import { PARTS, buildTotals, slotKey, slotList, isEngine } from './parts.js';
import { predictApogee } from './physics.js';

export function createBuilder() {
  return {
    slots: {},
    selected: 'tankL',
    hover: null, // {col,row} under the mouse, or null
  };
}

export function canPlace(builder, partId, col, row) {
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return false;
  if (builder.slots[slotKey(col, row)]) return false; // occupied
  if (isEngine(partId) && row !== 0) return false; // engines only on the bottom row
  if (partId === 'nose' && row < 3) return false; // nose cone belongs up top
  if (partId === 'chute' && row < 3) return false; // parachute belongs up top
  const totals = buildTotals(builder.slots);
  return totals.cost + PARTS[partId].cost <= SCRAP_BUDGET;
}

export function placePart(builder, partId, col, row) {
  if (!canPlace(builder, partId, col, row)) return false;
  builder.slots[slotKey(col, row)] = partId;
  return true;
}

export function removePart(builder, col, row) {
  const key = slotKey(col, row);
  if (!builder.slots[key]) return false;
  delete builder.slots[key];
  return true;
}

export function clearBuild(builder) {
  builder.slots = {};
}

// Live panel numbers — mass, thrust-to-weight and the honest predicted apogee
// from the real sim (same code as the flight). Warnings teach the player.
export function liveStats(builder, seed) {
  const totals = buildTotals(builder.slots);
  const twr = totals.mass > 0 && totals.thrust > 0
    ? totals.thrust / (totals.mass * GRAVITY)
    : 0;
  const pred = totals.thrust > 0 && totals.fuel > 0
    ? predictApogee(builder.slots, seed)
    : { apogee: 0, time: 0, landed: false };
  const warnings = [];
  if (totals.parts.length === 0) warnings.push('Roket kosong — pasang part dulu.');
  if (totals.thrust === 0) warnings.push('Belum ada mesin — roket tidak bisa lepas landas.');
  else if (twr < 1) warnings.push(`TWR ${twr.toFixed(2)} < 1 — mesin terlalu lemah, roket tidak terangkat.`);
  if (totals.fuel === 0 && totals.thrust > 0) warnings.push('Tidak ada tangki — mesin tidak punya bahan bakar.');
  if (totals.fins === 0 && totals.thrust > 0) warnings.push('Tanpa sirip roket gampang oleng kena angin.');
  if (!totals.parts.some((s) => s.partId === 'chute') && totals.thrust > 0) {
    warnings.push('Tanpa parasut roket jatuh bebas — hampir pasti hancur.');
  }
  const nextTarget = TARGETS.find((t) => pred.apogee < t) ?? null;
  return {
    ...totals,
    twr,
    apogee: pred.apogee,
    flightTime: pred.time,
    warnings,
    nextTarget,
    spent: totals.cost,
    budgetLeft: SCRAP_BUDGET - totals.cost,
  };
}

// The sturdy preset: 8 parts, 88 scrap — the cover build and the launch shot.
export function sturdyPreset() {
  const b = createBuilder();
  const put = (partId, col, row) => { b.slots[slotKey(col, row)] = partId; };
  put('engineThunder', 1, 0);
  put('tankL', 1, 1);
  put('tankS', 1, 2);
  put('fin', 0, 3);
  put('payload', 1, 3);
  put('fin', 2, 3);
  put('chute', 1, 4);
  put('nose', 1, 5);
  return b;
}

// The fragile preset: heavy payload, no fins, no struts — it breaks mid-flight.
export function fragilePreset() {
  const b = createBuilder();
  const put = (partId, col, row) => { b.slots[slotKey(col, row)] = partId; };
  put('engineThunder', 1, 0);
  put('tankL', 1, 1);
  put('tankS', 1, 2);
  put('payload', 1, 3);
  put('nose', 1, 4);
  return b;
}

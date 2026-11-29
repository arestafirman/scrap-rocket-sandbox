// Scrap Rocket — the scrap-part catalogue. One job: what every part weighs,
// costs, burns and how hard its joint holds. Numbers are the physics' inputs.
export const PARTS = {
  tankS: {
    id: 'tankS', name: 'TANGKI KECIL', short: 'TANK-S', cost: 10, mass: 40,
    fuel: 60, thrust: 0, burn: 0, drag: 0.06,
    attach: 320, color: '#c97b2d',
    desc: 'Bahan bakar 60 — tangki bawah habis duluan, lalu dilepas (staging).',
  },
  tankL: {
    id: 'tankL', name: 'TANGKI BESAR', short: 'TANK-L', cost: 18, mass: 70,
    fuel: 140, thrust: 0, burn: 0, drag: 0.08,
    attach: 340, color: '#b85c28',
    desc: 'Bahan bakar 140 — berat, tapi jarak tempuh jauh.',
  },
  enginePuff: {
    id: 'enginePuff', name: 'MESIN PUFF', short: 'PUFF', cost: 12, mass: 30,
    fuel: 0, thrust: 3000, burn: 10, drag: 0.04,
    attach: 200, color: '#5a6b7a',
    desc: 'Thrust 3.000 N — hemat, pelan. Pasang di baris bawah.',
  },
  engineBoom: {
    id: 'engineBoom', name: 'MESIN BOOM', short: 'BOOM', cost: 20, mass: 45,
    fuel: 0, thrust: 5500, burn: 16, drag: 0.05,
    attach: 220, color: '#4a5a6a',
    desc: 'Thrust 5.500 N — seimbang untuk roket sedang.',
  },
  engineThunder: {
    id: 'engineThunder', name: 'MESIN THUNDER', short: 'THUNDER', cost: 30, mass: 70,
    fuel: 0, thrust: 9000, burn: 26, drag: 0.06,
    attach: 240, color: '#39434e',
    desc: 'Thrust 9.000 N — boros, tapi sanggup angkat roket berat.',
  },
  fin: {
    id: 'fin', name: 'SIRIP', short: 'FIN', cost: 4, mass: 8,
    fuel: 0, thrust: 0, burn: 0, drag: 0.03,
    attach: 160, color: '#e07a2e',
    desc: 'Stabilitas +1 — lawan goyangan angin. Tanpa sirip roket oleng.',
  },
  strut: {
    id: 'strut', name: 'STRUT BAJA', short: 'STRUT', cost: 3, mass: 5,
    fuel: 0, thrust: 0, burn: 0, drag: 0.01,
    attach: 300, color: '#9aa5b1',
    desc: 'Perkuat sambungan part di sebelahnya (+200 kekuatan joint).',
  },
  nose: {
    id: 'nose', name: 'NOSE CONE', short: 'NOSE', cost: 6, mass: 12,
    fuel: 0, thrust: 0, burn: 0, drag: -0.22,
    attach: 180, color: '#e8b64c',
    desc: 'Potong drag 22% — roket melesat lebih tinggi.',
  },
  payload: {
    id: 'payload', name: 'MUATAN ILMIAH', short: 'PAYLOAD', cost: 8, mass: 25,
    fuel: 0, thrust: 0, burn: 0, drag: 0.05,
    attach: 120, color: '#7ec8e3',
    desc: 'Kotak sains rapuh (joint lemah) — pasang strut di sampingnya!',
  },
  chute: {
    id: 'chute', name: 'PARASUT', short: 'CHUTE', cost: 8, mass: 10,
    fuel: 0, thrust: 0, burn: 0, drag: 0.02,
    attach: 180, color: '#e35d6a',
    desc: 'Terbuka di bawah 350 m saat turun — mendarat pelan, roket utuh.',
  },
};

export const PART_ORDER = [
  'tankS', 'tankL', 'enginePuff', 'engineBoom', 'engineThunder',
  'fin', 'strut', 'nose', 'payload', 'chute',
];

export const ENGINE_IDS = ['enginePuff', 'engineBoom', 'engineThunder'];

export function isEngine(partId) {
  return ENGINE_IDS.includes(partId);
}

// Slot key "col,row" -> part id. Slots is a plain object.
export function slotKey(col, row) {
  return `${col},${row}`;
}

export function slotList(slots) {
  const out = [];
  for (const key of Object.keys(slots)) {
    const [col, row] = key.split(',').map(Number);
    out.push({ col, row, partId: slots[key], def: PARTS[slots[key]] });
  }
  return out;
}

export function countParts(slots, partId) {
  return slotList(slots).filter((s) => s.partId === partId).length;
}

export function hasPart(slots, partId) {
  return slotList(slots).some((s) => s.partId === partId);
}

// Neighbours (up/down/left/right) of a slot, for strut reinforcement.
export function neighboursOf(slots, col, row) {
  const out = [];
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const k = slotKey(col + dc, row + dr);
    if (slots[k]) out.push({ col: col + dc, row: row + dr, partId: slots[k] });
  }
  return out;
}

export function strutReinforced(slots, col, row) {
  return neighboursOf(slots, col, row).some((n) => n.partId === 'strut');
}

// Live build totals — the same sums the flight sim uses, so the panel never lies.
export function buildTotals(slots) {
  const list = slotList(slots);
  let mass = 0;
  let fuel = 0;
  let thrust = 0;
  let burn = 0;
  let drag = 0.35; // base body drag coefficient
  let cost = 0;
  let fins = 0;
  for (const s of list) {
    mass += s.def.mass;
    fuel += s.def.fuel;
    thrust += s.def.thrust;
    burn += s.def.burn;
    drag += s.def.drag;
    cost += s.def.cost;
    if (s.partId === 'fin') fins++;
  }
  const dryMass = mass;
  const fuelMass = fuel * 0.4; // 1 unit fuel = 0.4 kg
  const totalMass = dryMass + fuelMass;
  return { parts: list, mass: totalMass, dryMass, fuel, thrust, burn, drag, cost, fins };
}

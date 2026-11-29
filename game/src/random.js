// Scrap Rocket — small seeded RNG (mulberry32) so every launch and every
// screenshot is reproducible from one seed number. No Math.random in the sim.
export function makeRng(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}

// Deterministic 1-D noise for gusts: smooth, seeded, same every run.
export function gustNoise(rngSeed, t) {
  const r1 = makeRng(rngSeed);
  const p1 = r1.range(0, 100);
  const p2 = r1.range(0, 100);
  const p3 = r1.range(0, 100);
  return (
    Math.sin(t * 0.9 + p1) * 0.55 +
    Math.sin(t * 0.37 + p2) * 0.3 +
    Math.sin(t * 2.1 + p3) * 0.15
  );
}

// Deterministic seeding: the same seed always grows the same two islands, so screenshots, replays
// and the world a player restarts into stay put.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeNoise(rand, size = 256) {
  const table = new Float64Array(size);
  for (let i = 0; i < size; i += 1) table[i] = rand();
  return function noise(x) {
    const i = Math.floor(x);
    const f = x - i;
    const a = table[((i % size) + size) % size];
    const b = table[(((i + 1) % size) + size) % size];
    const t = f * f * (3 - 2 * f);
    return a + (b - a) * t;
  };
}

export function pick(rand, list) {
  return list[Math.floor(rand() * list.length) % list.length];
}

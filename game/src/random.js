// A tiny seeded random generator (mulberry32), so the same seed always builds
// the same star system: screenshots are reproducible and a playthrough can be replayed.
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max) from a seeded generator. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry of `list` from a seeded generator. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

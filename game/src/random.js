// Seeded RNG (mulberry32): the same seed replays the same game, which is what
// the screenshot staging and the self-test rely on.
export function createRandom(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
  };
}

export function pick(rng, items) {
  return items[Math.floor(rng.next() * items.length)];
}

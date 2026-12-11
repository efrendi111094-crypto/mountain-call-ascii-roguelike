// random.js — the seeded dice. One seed decides the whole mountain:
// the quest, the regions' contents, every enemy and every piece of gear.
// Same seed in, same pass out — every run is reproducible from its seed.

export function createRandom(seed) {
  let a = seed >>> 0;
  if (a === 0) a = 0x9e3779b9;
  return {
    seed,
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(n) {
      return Math.floor(this.next() * n);
    },
    pick(arr) {
      return arr[this.int(arr.length)];
    },
    chance(p) {
      return this.next() < p;
    },
  };
}

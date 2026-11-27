// A small seeded random source (mulberry32) so a ?seed=N run is the same
// run every time: the same knives, the same oven waves, the same crumbs.
// Screenshots and playtests both rely on that determinism.

export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** A float in [min, max). */
    range(min, max) {
      return min + (max - min) * next();
    },
    /** An integer in [min, max] inclusive. */
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    /** True with probability `p`. */
    chance(p) {
      return next() < p;
    },
    /** One element of `items`. */
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
  };
}

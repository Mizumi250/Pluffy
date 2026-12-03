// Generated support code: a seeded random number generator, so a game can be replayed.

/** Returns a function that gives numbers in [0, 1). The same seed always gives the same numbers. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    // mulberry32
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A seed from the loop block: a number is used as it is, "random" picks one from the clock. */
export function pickSeed(seed: number | 'random', now: number = Date.now()): number {
  return seed === 'random' ? (now ^ (Math.random() * 0xffffffff)) >>> 0 : Math.trunc(seed) >>> 0
}

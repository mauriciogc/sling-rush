// Luck that repeats: the same seed gives the same numbers on every machine. In the simulation, never Math.random.

export function seeded(seed: number): () => number {
  let a = seed * 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed out of another one for a part of it: what one part draws never moves what another does. */
export function seedOf(seed: number, ...part: (string | number)[]): number {
  let h = 2166136261 ^ seed;
  for (const c of part.join('/')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}

/** Luck for each part of a section, all of it out of the section's seed: `rnd` 0..1, `side` −1 or 1, `between` two numbers, `shuffled` a list in another order. */
export const parts = (seed: number) => (what: string) => {
  const rnd = seeded(seedOf(seed, what));
  return {
    rnd,
    side: () => (rnd() < 0.5 ? -1 : 1),
    between: (a: number, b: number) => a + (b - a) * rnd(),
    shuffled: <T>(all: T[]): T[] => all.map((x) => [rnd(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x),
  };
};

// Doble hélice: the floor splits in two tracks that wind round each other (`Stretch.helix`), with 13 rows of boosts chained one to the next. By its seed only which side the boost of each row is on, and whether
// the other side has mud (lodo) or nothing (limpia): the winding never changes, and there are no more kinds than these (user).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course } from './track.ts';

export const HELIX = 'Doble hélice';
/** m from the axis to each of its tracks. */
export const HELIX_R = 9;
export const BRAIDS = ['original', 'lodo', 'limpia'] as const;
/** Which of them a seed gives. */
export const braidKind = (seed: number): (typeof BRAIDS)[number] => BRAIDS[Math.floor(seeded(seedOf(seed, 'kind'))() * BRAIDS.length)];

/** Its rows: m to the first and from one to the next, how long and wide each side of them is, and how far from the middle of its track. */
const ROWS = { n: 13, first: 100, every: 44, len: 17, width: 5, aside: 2.65 };
/** At most so many boosts in a row on the same side: more, and there is nothing to weave. */
const SAME = 3;

/** On both tracks alike, each row a boost by one side and, with `mud`, its opposite by the other: weave from boost to boost. L or R = where the boost is. */
export const boostRows = (sides: string, mud = true): Course['strips'] => {
  const { first, every, len, width, aside } = ROWS;
  return [-1, 1].flatMap((track) => [...sides].flatMap((side, i) => [-1, 1].flatMap((x) => {
    const boost = (x < 0) === (side === 'L');
    return boost || mud ? [{ in: HELIX, at: first + i * every, len, width, lat: (track * Math.PI * HELIX_R) / 2 + x * aside, ...(boost ? { kind: 'boost' as const, chain: true } : { kind: 'mud' as const }) }] : [];
  })));
};

/** The side of each row's boost, by the seed. */
export function boostSides(seed: number): string {
  const { rnd } = parts(seed)('sides');
  let sides = '';
  while (sides.length < ROWS.n) {
    const next = rnd() < 0.5 ? 'L' : 'R';
    sides += sides.endsWith(next.repeat(SAME)) ? (next === 'L' ? 'R' : 'L') : next;
  }
  return sides;
}

/** Doble hélice by its seed. */
export function braids(original: Piece, seed: number): Piece {
  const kind = braidKind(seed);
  return kind === 'original' ? original : { ...original, strips: boostRows(boostSides(seed), kind === 'lodo') };
}

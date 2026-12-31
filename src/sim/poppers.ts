// Botadores: plates in the floor that tremble and throw you up, row after row. By a seed, with a couple of rows more.
import type { Piece } from './pieces.ts';
import { seeded, seedOf } from './seed.ts';
import type { Placed, TrapIn } from './track.ts';

export const POPPERS = 'Botadores';
export const BEATS = ['original', 'larga'] as const;
/** Which of them a seed gives. */
export const beatKind = (seed: number): (typeof BEATS)[number] => (seeded(seedOf(seed, 'kind'))() < 0.5 ? 'larga' : 'original');

const APART = 15, MORE = 2; // m between rows; and how many more the long one has

/** So many rows of three plates, each a little after the one before. */
export const popping = (rows: number): Placed<TrapIn>[] =>
  Array.from({ length: rows }, (_, row) => [-1, 0, 1].map((k): Placed<TrapIn> => ({ in: POPPERS, at: 28 + row * APART, lat: k * 4.9, kind: 'popper', half: 1.9, period: 1.7, phase: row * 0.3 + k * 0.33 }))).flat();

/** Botadores by its seed. */
export function beats(original: Piece, seed: number): Piece {
  if (beatKind(seed) === 'original') return original;
  const [road] = original.stretches;
  return { ...original, stretches: [{ ...road, len: road.len + MORE * APART }], traps: popping(original.traps.length / 3 + MORE) };
}

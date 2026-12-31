// Balanza: a floor that tips to where most balls are (tilt.ts). By its seed: the original, a longer one, or two floors in a row.
import type { Piece } from './pieces.ts';
import { seeded, seedOf } from './seed.ts';
import type { Course } from './track.ts';

type Laid = Course['strips'][number];

export const BALANCE = 'Balanza';
export const PLANKS = ['original', 'larga', 'dos seguidas'] as const;
/** Which of them a seed gives. */
export const plankKind = (seed: number): (typeof PLANKS)[number] => PLANKS[Math.floor(seeded(seedOf(seed, 'kind'))() * PLANKS.length)];

const LONG = 300, TWO = 150; // m of floor: the long one, and each of the two
const BOOSTS = 44; // m between boosts
const MUD = 34, DRY = 24; // m of mud at a time, and between: all along, whoever slid into it could not climb out again

/** What lies on a floor `len` m long that begins at `from`: mud at both edges, in patches, boosts down the middle. */
const laid = (from: number, len: number): Laid[] => [
  ...Array.from({ length: Math.floor((len - 66 + DRY) / (MUD + DRY)) }, (_, k) => [-1, 1].map((side): Laid => ({ in: BALANCE, at: from + 34 + k * (MUD + DRY), len: MUD, width: 4, lat: side * 7.4, kind: 'mud' }))).flat(),
  ...Array.from({ length: Math.floor((len - 62) / BOOSTS) }, (_, k): Laid => ({ in: BALANCE, at: from + 48 + k * BOOSTS, len: 14, width: 4, kind: 'boost' })),
];

/** Balanza by its seed. */
export function planks(original: Piece, seed: number): Piece {
  const kind = plankKind(seed), [lead, floor] = original.stretches;
  if (kind === 'original') return original;
  const floors = (kind === 'larga' ? [LONG] : [TWO, TWO]).map((len, i, all) => ({ len, from: lead.len + all.slice(0, i).reduce((a, x) => a + x, 0) }));
  return { ...original, stretches: [lead, ...floors.map(({ len }) => ({ ...floor, len }))], strips: floors.flatMap(({ from, len }) => laid(from, len)) };
}

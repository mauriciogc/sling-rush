// Pinball by its seed: the original, or el camino, a wood of posts in bends with a clean path winding through it.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Placed, Stretch, TrapIn } from './track.ts';

export const PINBALL = 'Pinball';
export const TABLES = ['original', 'camino'] as const;
/** Which of them a seed gives. */
export const tableKind = (seed: number): (typeof TABLES)[number] => (seeded(seedOf(seed, 'kind'))() < 0.5 ? 'camino' : 'original');
const wild = (seed: number): boolean => parts(seed)('mood').rnd() < 0.5;

type Traps = Placed<TrapIn>[];
type Strips = Piece['strips'];
const SLOPE = -9, WALL = 2, FIRST = 22; // (the road's; m to the first row)

/** How a seed's path winds: where its middle is, `at` m in; and how much room it leaves, m to each side. */
export function winding(seed: number): { on: (at: number) => number; clear: number; long: number; from: number } {
  const { side, between } = parts(seed)('path'), w = wild(seed), long = w ? 92 : 108, off = side() * (w ? 6 : 5), from = between(-0.2, 0.2);
  return { on: (at) => off * Math.sin(2 * Math.PI * ((at - FIRST) / long + from)), clear: w ? 3.3 : 3.8, long, from };
}

/** Posts everywhere but on a path that winds from one side to the other, its boosts where it comes back to the middle. */
function path(original: Piece, seed: number): Piece {
  const { on, clear, long, from } = winding(seed), w = wild(seed), bend = parts(seed)('road'), way = bend.side(), turn = Math.round(bend.between(38, 50)), WIDTH = 24, ROWS = w ? 17 : 14;
  const traps: Traps = [], strips: Strips = [], end = FIRST + ROWS * 11;
  for (let row = 0; row < ROWS; row++) for (let k = -2; k <= 2; k++) {
    const at = FIRST + row * 11, lat = k * 4.8 + (row % 2 ? 2.4 : 0);
    if (Math.abs(lat) < 10 && Math.abs(lat - on(at)) > clear) traps.push({ in: PINBALL, at, lat, kind: 'pin', r: 0.7 });
  }
  for (let k = 1; ; k++) {
    const at = FIRST + (k / 2 - from) * long - 7;
    if (at + 14 > end) break;
    strips.push({ in: PINBALL, at: Math.round(at), lat: 0, len: 14, width: 5, kind: 'boost' });
  }
  const third = Math.round((end - 30) / 3), road = (len: number, deg: number): Stretch => ({ len, turn: deg, slope: SLOPE, width: WIDTH, wall: WALL });
  return { ...original, stretches: [{ ...original.stretches[0], len: 30, width: WIDTH }, road(third, way * turn), road(third, -way * turn * 1.4), road(third, way * turn * 0.7), road(26, 0)], traps, strips };
}

/** Pinball by its seed. */
export function tables(original: Piece, seed: number): Piece {
  return tableKind(seed) === 'original' ? original : path(original, seed);
}

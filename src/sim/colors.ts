// Arches that paint you, two side by side, and then rows of boosts from wall to wall: yours push, the others hold you back. One letter a boost: B the first
// colour, Y the second. By a seed, the same thing shorter, longer or in bends, its colours in other places.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Placed, Stretch, TrapIn } from './track.ts';

export const COLORS = 'Colores';
export const DYES = ['original', 'corta', 'larga', 'con curvas'] as const;
/** Which of them a seed gives. */
export const dyeKind = (seed: number): (typeof DYES)[number] => DYES[Math.floor(seeded(seedOf(seed, 'kind'))() * DYES.length)];

/** `side` = where the arch of B is (−1 left), and the rows after it. */
export type Round = readonly [side: number, rows: readonly string[]];
const START = 60, EVERY = 116; // m: the first arches, and from arch to arch
/** Its arches and boosts, round after round. */
export function rounds(all: readonly Round[]): { traps: Placed<TrapIn>[]; strips: Course['strips'] } {
  const traps: Placed<TrapIn>[] = [], strips: Course['strips'] = [];
  all.forEach(([side, rows], n) => {
    const at = START + n * EVERY;
    for (const color of [0, 1] as const) traps.push({ in: COLORS, at, lat: (color ? -side : side) * 5.6, kind: 'paint', color, half: 5.6, high: 6 });
    rows.forEach((row, i) => [...row].forEach((c, k) => strips.push({ in: COLORS, at: at + 26 + i * 29, len: 15, width: 5.2, lat: (k - 1.5) * 5.5, kind: 'boost', color: c === 'B' ? 0 : 1 })));
  });
  return { traps, strips };
}

/** Colores by its seed, as the original (as many of one as of the other, then hardly any of one, then hardly any of the other): two rounds, only the uneven ones; four or five;
 * or three or four, each with its rows round a bend. */
export function dyes(original: Piece, seed: number): Piece {
  const kind = dyeKind(seed);
  if (kind === 'original') return original;
  const { rnd, side, shuffled } = parts(seed)('rows'), short = kind === 'corta', bends = kind === 'con curvas', n = (short ? 2 : bends ? 3 : 4) + (short ? 0 : Math.floor(rnd() * 2)), all: Round[] = [];
  let few = rnd() < 0.5 ? 'B' : 'Y';
  for (let i = 0; i < n; i++) {
    const even = !short && i === 0, rows: string[] = [], many = few === 'B' ? 'Y' : 'B';
    while (rows.length < 3) {
      const row = shuffled([few, many, many, even ? few : many]).join('');
      if (row !== rows.at(-1)) rows.push(row);
    }
    all.push([side(), rows]);
    if (!even) few = many;
  }
  const [road] = original.stretches, len = road.len + (n - 3) * EVERY, stretches: Stretch[] = [{ ...road, len }];
  if (bends) { // (from just after the arch to the last row; the arch itself, and choosing it, on a straight)
    const luck = parts(seed)('bends'), BEND = 90;
    let way = luck.side(), left = len - START - 10;
    stretches[0].len = START + 10;
    for (let i = 0; i < n; i++) {
      stretches.push({ ...road, name: undefined, len: BEND, turn: way * Math.round(luck.between(38, 62)) }, { ...road, name: undefined, len: i < n - 1 ? EVERY - BEND : left - BEND });
      left -= EVERY;
      if (i % 2 || luck.rnd() < 0.7) way = -way; // (now and then two the same way, never three)
    }
  }
  return { ...original, ...rounds(all), stretches };
}

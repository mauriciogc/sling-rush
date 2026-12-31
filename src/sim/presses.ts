// Prensas: blocks that slam down from above. By its seed: the original; a little longer, with one or two rows more; or el mosaico, big and small ones side by side all along, each at its own time.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Placed, TrapIn } from './track.ts';

export const PRESSES = 'Prensas';
export const STAMPS = ['original', 'larga', 'mosaico'] as const;
/** Which of them a seed gives. */
export const stampKind = (seed: number): (typeof STAMPS)[number] => STAMPS[Math.floor(seeded(seedOf(seed, 'kind'))() * STAMPS.length)];

/** A row: s from one slam to the next, and how far behind the one before each block comes down, in periods, left to right; 0 = one block as wide as the course, that you can only time. */
type Row = readonly [period: number, beat: number];
const FIRST = 56, APART = 38, AFTER = 37; // m to the first row, from one to the next, and after the last
/** Rows of presses, three abreast or one across, one after another. */
export const pressRows = (rows: readonly Row[]): Placed<TrapIn>[] => rows.flatMap(([period, beat], row): Placed<TrapIn>[] => {
  const at = FIRST + row * APART;
  if (!beat) return [{ in: PRESSES, at, kind: 'press', half: 9.6, hz: 4.5, period, phase: row * 0.37 }];
  return [-1, 0, 1].map((k) => ({ in: PRESSES, at, lat: k * 6.45, kind: 'press', half: 3.15, hz: 4.5, period, phase: k * beat + row * 0.37 }));
});

/** El mosaico: m to the first strip, and after the last; how wide its blocks are, across a strip, left to right; how long a strip may be; s from one slam to the next; and s its shadow takes to grow. */
const TILED = { lead: 44, after: 40, wide: [[12.8, 6.4], [6.4, 12.8], [9.6, 9.6], [6.4, 12.8], [12.8, 6.4]], tell: 1.3 };
const CALM = { n: 8, least: 19, most: 25, quick: 2.5, slow: 2.9 }, WILD = { n: 11, least: 15, most: 22, quick: 2.2, slow: 2.6 };
/** No gap between them, from side to side and one strip after another: a thick one and a thin one, one up while the other is down, so there is always one to go under; and no strip keeps another's time. */
function mosaic(original: Piece, seed: number): Piece {
  const luck = parts(seed), { n, least, most, quick, slow } = luck('mood').rnd() < 0.5 ? CALM : WILD, cuts = luck('cuts'), beat = luck('beat'), traps: Placed<TrapIn>[] = [];
  let at = TILED.lead, last = -1;
  for (let i = 0; i < n; i++) {
    let cut = Math.floor(cuts.rnd() * TILED.wide.length);
    if (cut === last) cut = (cut + 1) % TILED.wide.length;
    last = cut;
    const hz = Math.round(cuts.between(least, most)) / 2, period = beat.between(quick, slow), phase = beat.rnd();
    let from = -9.6;
    TILED.wide[cut].forEach((w, k) => {
      traps.push({ in: PRESSES, at: Math.round(at + hz), lat: from + w / 2, kind: 'press', half: w / 2, hz, period, phase: phase + k / 2, tell: TILED.tell });
      from += w;
    });
    at += hz * 2;
  }
  return { ...original, stretches: [{ ...original.stretches[0], len: Math.round(at + TILED.after) }], traps };
}

/** Prensas by its seed: el mosaico, calm or wild; or longer: six rows, calm, or seven; two of them wide ones, never together, the last one always. */
export function stamps(original: Piece, seed: number): Piece {
  const kind = stampKind(seed);
  if (kind === 'original') return original;
  if (kind === 'mosaico') return mosaic(original, seed);
  const luck = parts(seed), n = luck('mood').rnd() < 0.5 ? 6 : 7, order = luck('rows'), wide = 2 + Math.floor(order.rnd() * (n - 4));
  const rows = Array.from({ length: n }, (_, i): Row => {
    const beat = order.side() * 0.33;
    return i === wide || i === n - 1 ? [order.between(1.9, 2.1), 0] : [order.between(1.7, 1.95), beat];
  });
  return { ...original, stretches: [{ ...original.stretches[0], len: FIRST + (n - 1) * APART + AFTER }], traps: pressRows(rows) };
}

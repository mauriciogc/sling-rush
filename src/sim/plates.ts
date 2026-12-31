// Plataformas by its seed. El pozo: some rows of plates, and all at once the floor ends, above and below: down a well of the fortress, and thrown out of it again, by one thing or another (well.ts), to come down on the road to whatever is next. La montaña: every row higher than the last, over a road that hardly goes down, and off the top of it one great leap.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Placed, StripKind, TrapIn } from './track.ts';
import { well, WELL_KIND, wellOut } from './well.ts';

export const PLATES = 'Plataformas';
export const PLATE_KINDS = ['original', WELL_KIND, 'montaña'] as const;
/** Which of them a seed gives: half of them, a well; of the rest, one in three a mountain, chosen apart, so those with a well stay as they were. */
export const plateKind = (seed: number): (typeof PLATE_KINDS)[number] => (seeded(seedOf(seed, 'kind'))() >= 0.5 ? WELL_KIND : Math.floor(parts(seed)('dry').rnd() * 3) === 1 ? 'montaña' : 'original');

const HZ = 14, SLOPE = -10; // (half as long as a plate; the road's)
const FIRST = 79, IN = 60; // m to the first row, and to the drop that leaves you up on the plates: the original's
const APART = 34; // m from a row to the next
type Row = { hx: number; travel: number; speed: number; lats: number[]; up: number };
const wild = (seed: number): boolean => parts(seed)('mood').rnd() < 0.5;
/** One plate in the middle, or two apart. */
const one = (up: number, quick: number): Row => ({ hx: 5, travel: 4 * quick, speed: 1.6 * quick, lats: [0], up }), two = (up: number, quick: number): Row => ({ hx: 3.7, travel: 1.8 * quick, speed: 1.8 * quick, lats: [-5.4, 5.4], up });

/** Rows of plates from `at` on, and what waits below them: mud and bars, as in the original. */
function floors(at: number, rows: Row[], phase: number, below: number): { traps: Placed<TrapIn>[]; strips: Placed<{ kind: StripKind; len: number; width: number }>[]; end: number } {
  const traps: Placed<TrapIn>[] = [], end = at + (rows.length - 1) * APART + HZ;
  rows.forEach(({ hx, travel, speed, lats, up }, i) => {
    for (const lat of lats) traps.push({ in: PLATES, at: at + i * APART, lat, kind: 'plate', hx, hz: HZ, up, travel, speed, phase: phase + i * 1.9 + (lat > 0 ? Math.PI : 0) });
  });
  const strips: ReturnType<typeof floors>['strips'] = [];
  for (let s = below, row = 0; s + 20 < end; s += 29, row++) {
    strips.push({ in: PLATES, at: s, len: 13, width: 20.6, kind: 'mud' });
    for (let k = -2; k <= 2; k++) {
      const lat = k * 4.4 + (row % 2 ? 2.2 : 0);
      if (Math.abs(lat) < 10) traps.push({ in: PLATES, at: s + 18, lat, kind: 'pin', r: 0.45, tall: 4.5 });
    }
  }
  return { traps, strips, end };
}

function pit(original: Piece, seed: number): Piece {
  const { rnd } = parts(seed)('plates'), w = wild(seed), quick = w ? 1.2 : 0.9;
  // (down, level, and up again to the last, as the original's: where you see a plate's front, jump)
  const rows = w ? [one(9.6, quick), two(8.4, quick), one(7.2, quick), two(8.4, quick), one(7.2, quick), two(7.2, quick), one(8.6, quick)] : [one(9.6, quick), two(8.4, quick), one(7.2, quick), one(7.2, quick), two(8.4, quick)];
  const { traps, strips, end } = floors(FIRST, rows, rnd() * 6, 74), edge = end + 4, down = well(w ? 90 : 60, wellOut(seed), SLOPE);
  return {
    ...original,
    stretches: [original.stretches[0], { ...original.stretches[1], len: edge - IN }, ...down.stretches],
    traps: [...original.traps.filter((x) => x.kind === 'capsule'), ...traps, ...down.traps(PLATES, edge)],
    strips: [...strips, ...down.strips(PLATES, edge)],
  };
}

/** The mountain: m up the first row is, and the drop onto its road; how steep that road is, degrees; and off the top, m down, how steep it lands, and how long the road you come down on. */
const PEAK = { up: 5, drop: 6.7, slope: -2, down: 26, lands: -24, far: 230 };
function mountain(original: Piece, seed: number): Piece {
  const { rnd } = parts(seed)('plates'), w = wild(seed), quick = w ? 1.15 : 1.08, step = w ? 1.5 : 1.35;
  const rows = Array.from({ length: w ? 9 : 7 }, (_, i) => (i % 3 === 1 ? two : one)(PEAK.up + i * step, quick));
  const { traps, strips, end } = floors(FIRST, rows, rnd() * 6, 74), edge = end + 2;
  return {
    ...original,
    stretches: [original.stretches[0], { ...original.stretches[1], len: edge - IN, drop: PEAK.drop, slope: PEAK.slope }, { len: PEAK.far, drop: PEAK.down, slope: PEAK.lands, bend: SLOPE, width: 28, to: 22, wall: 2.2, leap: true }],
    traps: [...original.traps.filter((x) => x.kind === 'capsule'), ...traps],
    strips,
  };
}

/** Plataformas by its seed. */
export function plates(original: Piece, seed: number): Piece {
  const kind = plateKind(seed);
  return kind === 'original' ? original : { [WELL_KIND]: pit, montaña: mountain }[kind](original, seed);
}

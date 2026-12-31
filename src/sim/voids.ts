// Hueco: the road stops, and goes on further down. By its seed: the original, one gap with a ring over it; one vast gap with no floor at all, from ring to ring, now at one side, now at the other (lianas);
// or the road shrinks to a thin beam, broken three or four times, each piece a little to one side of the last, and a ring over each gap (vigas). Both wild: no calm ones (user).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Stretch } from './track.ts';

export const VOID = 'Hueco';
export const VOIDS = ['original', 'lianas', 'vigas'] as const;
/** Which of them a seed gives. */
export const voidKind = (seed: number): (typeof VOIDS)[number] => VOIDS[Math.floor(seeded(seedOf(seed, 'kind'))() * VOIDS.length)];
/** Vigas: how many jumps. */
export const beamJumps = (seed: number): number => (parts(seed)('mood').rnd() < 0.5 ? 4 : 3);

/** Lianas: m down to the edge, of the gap and of the road after it; how steep and wide; and its rings: m from the edge to the first and from one to the next, how far aside (further out, the next one is off the screen as you let go of the last, and there is no time to get it) and up, and where holding on helps. */
const VINES = { down: 85, gap: 154, last: 80, slope: -10, width: 15, open: 19, drop: 5.4, rings: 3, first: 20, every: 52, ring: { lat: 8, up: 14, from: 28, out: 6 } };
function vines(original: Piece, seed: number): Piece {
  const { down, gap, last, slope, width, open, drop, rings, first, every, ring } = VINES, side = parts(seed)('rings').side();
  return {
    ...original,
    stretches: [
      { name: VOID, len: down, slope: -9, width: 13 },
      { len: gap, slope, width, gap: true, vast: true },
      { len: last, drop, slope: -12, width: open, wall: 2 },
    ],
    hooks: Array.from({ length: rings }, (_, i) => ({ in: VOID, at: down + first + i * every, lat: side * (i % 2 ? -1 : 1) * ring.lat, up: ring.up, from: ring.from, out: ring.out, floats: true })),
  };
}

/** Vigas: m of broad road, of it shrinking, and of the beam before the first jump; of each gap and each beam after it, and of the broad landing; how wide the beams are; how much lower each piece starts, and how far to one side of the last, m; the boost of each: m into it, how long and wide;
 * and its ring: how far over the gap (share of it), how far aside, to the side of the next piece (every other one is right in the middle), how high, and where holding on helps. */
const BEAMS = { down: 40, shrinks: 26, first: 34, gap: 40, beam: 60, last: 80, slope: -11, width: 5, open: 19, drop: 2.5, aside: 3, boost: { at: 12, len: 14, width: 3 }, ring: { at: 0.45, lat: 6, up: 13, from: 28, out: 1 } };
function beams(original: Piece, seed: number): Piece {
  const { down, shrinks, first, gap, beam, last, slope, width, open, drop, aside, boost, ring } = BEAMS, n = beamJumps(seed), way = parts(seed)('beams').side(), strips: Course['strips'] = [], hooks: Course['hooks'] = [];
  const stretches: Stretch[] = [{ name: VOID, len: down, slope, width: 13 }, { len: shrinks, slope, width: 13, to: width }, { len: first, slope, width, wall: 0 }];
  let at = down + shrinks + first;
  for (let i = 0; i < n; i++) {
    const ends = i === n - 1, side = way * (i % 2 ? -1 : 1);
    stretches.push({ len: gap, slope, width, gap: true, aside: side * aside }, ends ? { len: last, drop, slope: -12, width: open, wall: 2 } : { len: beam, drop, slope, width, wall: 0 });
    hooks.push({ in: VOID, at: at + Math.round(gap * ring.at), lat: i % 2 ? 0 : side * ring.lat, up: ring.up, from: ring.from, out: ring.out, floats: true });
    at += gap;
    if (!ends) strips.push({ in: VOID, at: at + boost.at, len: boost.len, width: boost.width, kind: 'boost' }), (at += beam);
  }
  return { ...original, stretches, strips: [{ in: VOID, at: 14, len: 16, width: 6, kind: 'boost' }, ...strips], hooks };
}

/** Hueco by its seed. */
export function voids(original: Piece, seed: number): Piece {
  const make = { original: (p: Piece) => p, lianas: vines, vigas: beams }[voidKind(seed)];
  return make(original, seed);
}

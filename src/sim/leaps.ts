// Rampa: down, up a lip and over a gap. By its seed: the original, one gap; two or three in a row, each landing off to one side of the last, to be aimed at in the air (zancadas);
// or the ramp goes on up and right over in a giant loop with its top missing: you fly across it upside down (rizo).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Stretch } from './track.ts';

export const RAMP = 'Rampa';
export const LEAPS = ['original', 'zancadas', 'rizo'] as const;
/** Which of them a seed gives. */
export const leapKind = (seed: number): (typeof LEAPS)[number] => LEAPS[Math.floor(seeded(seedOf(seed, 'kind'))() * LEAPS.length)];
/** Whether it is the wild one of its kind (zancadas only: there is just one loop). */
export const wildLeap = (seed: number): boolean => parts(seed)('mood').rnd() < 0.5;

/** Zancadas: m down to the first lip, of each lip, of each landing before the next one, and of the last; how wide they are, how much lower each starts, m; and the boost of each landing: m into it, how long and wide, and how far aside, away from where the next one is. */
const STRIDE = { down: 50, lip: 12, land: 46, last: 85, wide: 16, drop: 2, up: 5, steep: -17, boost: { at: 16, len: 15, width: 5, lat: 4 } };
/** How many gaps, m each (the first and the last), and m aside from one landing to the next. */
const CALM = { n: 2, gap: [28, 32], aside: 5 }, WILD = { n: 3, gap: [28, 34], aside: 7.5 };
function strides(original: Piece, seed: number): Piece {
  const { n, gap, aside } = wildLeap(seed) ? WILD : CALM, { down, lip, land, last, wide, drop, up, steep, boost } = STRIDE, luck = parts(seed)('sides'), strips: Course['strips'] = [];
  // (never all to the same side: that would be a straight line again)
  const first = luck.side(), ways = Array.from({ length: n }, (_, i) => (i === 1 ? -first : i ? luck.side() : first));
  const stretches: Stretch[] = [{ name: RAMP, len: down, slope: -16, width: 13 }];
  let at = down;
  ways.forEach((way, i) => {
    const over = Math.round(gap[0] + ((gap[1] - gap[0]) * i) / (n - 1)), ends = i === n - 1;
    stretches.push({ len: lip, slope: up, width: i ? wide : 13 }, { len: over, slope: steep, width: wide, gap: true, aside: way * aside }, { len: ends ? last : land, drop, slope: steep, width: ends ? 19 : wide, wall: ends ? 2.2 : 1.2 });
    at += lip + over;
    if (!ends) strips.push({ in: RAMP, at: at + boost.at, len: boost.len, width: boost.width, lat: -ways[i + 1] * boost.lat, kind: 'boost' }), (at += land);
  });
  return { ...original, stretches, strips: [...original.strips, ...strips], traps: original.traps.map((x) => ({ ...x, at: at + 26 })) };
}

/** Rizo: m down to it, of flat road that holds you before and after, of each half, and of the gap at the top (straight: you fly on as you left; the far side is so much lower, as you hang there: you just fall onto it);
 * how wide; how far aside it goes in each half, m, so that it comes down clear of the way in and goes on clear of the way up; m of road after it, past the way up, opening out, and to its capsules and on;
 * and its boosts, chained: m into the loop, how long and wide, and how far aside: on the side its turning doesn't take you to. */
const LOOP = { down: 52, flat: 24, half: 66, gap: 20, lower: 3, slope: -10, width: 11, aside: [12, 7], past: 34, opens: 26, open: 19, last: 40, boosts: [8, 40, 98, 128], len: 14, wide: 4, lat: 3 };
function looped(original: Piece, seed: number): Piece {
  const { down, flat, half, gap, lower, slope, width, aside, past, opens, open, last, boosts, len, wide, lat } = LOOP, luck = parts(seed)('loop'), way = luck.side(), high = luck.side(), road = { slope, width, holds: true }, from = down + flat;
  return {
    ...original,
    stretches: [
      { name: RAMP, len: down, slope: -16, width: 13, to: width },
      { ...road, len: flat },
      { ...road, len: half, loop: 180, aside: way * aside[0] },
      { ...road, len: gap, gap: true, lower },
      { ...road, len: half, loop: 180, aside: way * aside[1] },
      { ...road, len: flat },
      { len: past, slope, width },
      { len: opens, slope, width, to: open, wall: 2 },
      { len: last, slope, width: open, wall: 2 },
    ],
    strips: [...original.strips, ...boosts.map((m, i) => ({ in: RAMP, at: from + m, len, width: wide, lat: [high, way, -way, -way][i] * lat, kind: 'boost' as const, chain: true }))],
    traps: original.traps.map((x) => ({ ...x, at: from + 2 * half + gap + flat + past + opens + 6 })),
  };
}

/** Rampa by its seed. */
export function leaps(original: Piece, seed: number): Piece {
  const make = { original: (p: Piece) => p, zancadas: strides, rizo: looped }[leapKind(seed)];
  return make(original, seed);
}

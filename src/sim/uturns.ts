// Vuelta en U: the road turns right back. By its seed: the original, one broad bend; up a wall, round on it and down again (paredon);
// or hairpins one after another, a ring in the middle of each to swing round it (horquillas). All wild: no calm ones (user).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Stretch } from './track.ts';

export const UTURN = 'Vuelta en U';
export const TURNS = ['original', 'paredon', 'horquillas'] as const;
/** Which of them a seed gives. */
export const uturnKind = (seed: number): (typeof TURNS)[number] => TURNS[Math.floor(seeded(seedOf(seed, 'kind'))() * TURNS.length)];
/** Horquillas: whether it has five, or three. */
export const manyTurns = (seed: number): boolean => parts(seed)('mood').rnd() < 0.5;

/** Paredón: m of flat road before and after, of the curve up onto the wall, of the U on it, and of the curve down off it; how wide;
 * its boosts, chained: m into it (never where the floor starts to lean or stops: it would cut through them), and how far across, + = to the outside of the U (the top of the wall): in by the inside and out wide, for you have to hold that line; and the posts
 * on both edges, where you end up if you don't, or if you only hold one key: on the wall itself, how thick, r, and m into it. */
const WALL = { flat: 24, up: 36, round: 70, down: 30, last: 40, slope: -10, width: 15, len: 14, wide: 4, boosts: [[26, -3], [74, -3], [102, 1], [146, -3]], post: 0.8, posts: { out: [82, 102, 122], in: [46, 78, 110, 162] } };
function wall(original: Piece, seed: number): Piece {
  const { flat, up, round, down, last, slope, width, len, wide, boosts, post, posts } = WALL, way = parts(seed)('wall').side(), road = { slope, width, holds: true };
  return {
    ...original,
    stretches: [
      { ...road, name: UTURN, len: flat },
      { ...road, len: up, loop: 90 - slope },
      { ...road, len: round, swerve: way * 180 },
      { ...road, len: down, loop: 90 + slope },
      { ...road, len: flat },
      { len: last, slope, width, wall: 1.4 },
    ],
    strips: boosts.map(([at, out]) => ({ in: UTURN, at, len, width: wide, lat: -way * out, kind: 'boost', chain: true })),
    traps: [...posts.out.map((at) => [at, -way]), ...posts.in.map((at) => [at, way])].map(([at, side]) => ({ in: UTURN, at, lat: (side * width) / 2, kind: 'pin', r: post })),
    hooks: [],
  };
}

/** Horquillas: m down to the first, of each bend, of the road between two, and after the last; how steep and wide; the boost of each road between two: m into it (once the floor
 * lies level again), and how far across, to the side the bend before threw you away from; and the ring in the middle of each bend: how far from the road, m up, and where holding on helps. */
const PINS = { down: 40, bend: 56, leg: 40, last: 50, slope: -13, width: 14, boost: { at: 14, len: 12, width: 5, lat: 3 }, ring: { off: 18, up: 14, from: 28, out: 20 } };
function hairpins(original: Piece, seed: number): Piece {
  const { down, bend, leg, last, slope, width, boost, ring } = PINS, n = manyTurns(seed) ? 5 : 3, first = parts(seed)('pins').side(), road = { slope, width, wall: 1.6 };
  const bends = Array.from({ length: n }, (_, i) => ({ way: first * (i % 2 ? -1 : 1), at: down + i * (bend + leg) }));
  return {
    ...original,
    stretches: [{ ...road, name: UTURN, len: down }, ...bends.flatMap(({ way }, i): Stretch[] => [{ ...road, len: bend, turn: way * 180 }, { ...road, len: i < n - 1 ? leg : last }])],
    strips: bends.map(({ way, at }) => ({ in: UTURN, at: at + bend + boost.at, len: boost.len, width: boost.width, lat: way * boost.lat, kind: 'boost', chain: true })),
    hooks: bends.map(({ way, at }) => ({ in: UTURN, at: at + bend / 2, lat: way * ring.off, up: ring.up, from: ring.from, out: ring.out })),
  };
}

/** Vuelta en U by its seed. */
export function turns(original: Piece, seed: number): Piece {
  const make = { original: (p: Piece) => p, paredon: wall, horquillas: hairpins }[uturnKind(seed)];
  return make(original, seed);
}

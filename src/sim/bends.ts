// Eses: the road from side to side. By its seed: the original, three broad bends; de mano en mano, short ones with a ring in each, near enough to let go of one and reach for the next (manos);
// or the road lies down on its side in each bend, one way and then the other, and you go round on it as on a wall, a ring over each (canto).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Stretch } from './track.ts';

export const BENDS = 'Eses';
export const WEAVES = ['original', 'manos', 'canto'] as const;
/** Which of them a seed gives. */
export const weaveKind = (seed: number): (typeof WEAVES)[number] => WEAVES[Math.floor(seeded(seedOf(seed, 'kind'))() * WEAVES.length)];
/** Whether it is the wild one of its kind. */
export const wildWeave = (seed: number): boolean => parts(seed)('mood').rnd() < 0.5;

/** De mano en mano: how many bends, m each, ° the first and the last turn, and the rest (at least and at most), and how steep. */
const CALM = { n: 4, len: 66, ends: 38, turn: [62, 70], slope: -11 }, WILD = { n: 6, len: 62, ends: 42, turn: [72, 82], slope: -14 };
/** Its rings, as the original's: m into the bend, m aside from the middle of the road, up, and where holding on helps. */
const RING = { at: 0.54, lat: 9, up: 3, from: 27, out: 4 };
function hands(original: Piece, seed: number): Piece {
  const luck = parts(seed)('bends'), { n, len, ends, turn, slope } = wildWeave(seed) ? WILD : CALM, first = luck.side();
  const way = (i: number) => first * (i % 2 ? -1 : 1);
  return {
    ...original,
    stretches: Array.from({ length: n }, (_, i): Stretch => ({ ...(i ? {} : { name: BENDS }), len, turn: Math.round(way(i) * (i && i < n - 1 ? luck.between(turn[0], turn[1]) : ends)), slope, width: 13, wall: 2 })),
    strips: [],
    hooks: Array.from({ length: n }, (_, i) => ({ in: BENDS, at: Math.round((i + RING.at) * len), lat: way(i) * RING.lat, up: RING.up, from: RING.from, out: RING.out })),
  };
}

/** De canto: m of flat road before and after; m it takes to lie down, and to go over from one side to the other; how far it lies, ° (the bank of the bend itself adds the rest, up to upright); how many bends, m and ° each (at least and at most);
 * the boosts of a bend: m from one to the next, how long, how far up and down the wall; and its ring, on an arm from the upper edge, out over the inside of the bend: m into it, up the wall, up and off the floor, and where holding on helps. */
const WALL = { flat: 24, lies: 44, over: 66, lean: 66, slope: -11, width: 15, boost: { every: 38, len: 15, width: 5, lat: 3.6 }, ring: { at: 40, lat: 8.6, up: 1, off: 6, from: 27, out: 4 } };
const EASY = { n: 2, len: 74, turn: [108, 120] }, HARD = { n: 3, len: 74, turn: [124, 138] };
function walls(original: Piece, seed: number): Piece {
  const luck = parts(seed)('walls'), { n, len, turn } = wildWeave(seed) ? HARD : EASY, { flat, lies, over, lean, slope, width, boost, ring } = WALL, first = luck.side();
  const road = { slope, width, wall: 1.2, holds: true }, strips: Course['strips'] = [], hooks: Course['hooks'] = [];
  const stretches: Stretch[] = [{ ...road, name: BENDS, len: flat }, { ...road, len: lies, twist: first * lean }];
  let at = flat + lies, high = luck.side();
  for (let i = 0; i < n; i++) {
    const way = first * (i % 2 ? -1 : 1), last = i === n - 1;
    for (let m = 6; m + boost.len < len; m += boost.every, high = -high) strips.push({ in: BENDS, at: at + m, len: boost.len, width: boost.width, lat: high * boost.lat, kind: 'boost', chain: true });
    hooks.push({ in: BENDS, at: at + ring.at, lat: -way * ring.lat, up: ring.up, off: ring.off, from: ring.from, out: ring.out, floats: true });
    stretches.push({ ...road, len, turn: Math.round(way * luck.between(turn[0], turn[1])) }, { ...road, len: last ? lies : over, twist: -way * lean * (last ? 1 : 2) });
    at += len + (last ? lies : over);
  }
  return { ...original, stretches: [...stretches, { ...road, len: flat }], strips, hooks };
}

/** Eses by its seed. */
export function weaves(original: Piece, seed: number): Piece {
  const make = { original: (p: Piece) => p, manos: hands, canto: walls }[weaveKind(seed)];
  return make(original, seed);
}

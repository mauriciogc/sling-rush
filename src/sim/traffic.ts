// Lanes of huge things crossing nonstop, each always the same way; ever faster, and the last two together and against each other. By a seed, the same thing
// shorter, longer or with bends between its lanes, other things crossing in each,
// and in the bends a ring, boosts or both, to go into the next lanes fast.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, HookIn, Placed, Stretch, TrapIn } from './track.ts';

export const TRAFFIC = 'Cruce';
export const CROSSINGS = ['original', 'corta', 'larga', 'con curvas'] as const;
/** Which of them a seed gives. */
export const crossingKind = (seed: number): (typeof CROSSINGS)[number] => CROSSINGS[Math.floor(seeded(seedOf(seed, 'kind'))() * CROSSINGS.length)];

type Shape = 'ball' | 'log' | 'cube';
/** `gap` = m from one thing to the next, `speed` > 0 = to the right. */
export type Lane = readonly [at: number, shape: Shape, r: number, hz: number, gap: number, speed: number];
export const lanes = (all: readonly Lane[], phase = (i: number) => i * 0.37): Placed<TrapIn>[] =>
  all.map(([at, shape, r, hz, gap, speed], i) => ({ in: TRAFFIC, at, kind: 'traffic', shape, r, hz, gap, speed, phase: phase(i) }));

const START = 64, PAIR = 11, END = 43; // m: the first lane, between the last two, and from the last one on
const BEND = { len: 70, before: 13, after: 36, least: 35, most: 52 }; // m of it, from the lane before it and to the next one (seen well ahead), and °
const RING = { up: 4.2, lat: 8.5, from: 27, out: 5, floats: true }, GREEN = { len: 15, width: 5, kind: 'boost' } as const;
const SIZES: Record<Shape, readonly [number, number]> = { ball: [3.2, 4.2], log: [2.8, 3], cube: [2.8, 3.2] };
const tenth = (x: number): number => Math.round(x * 10) / 10;

/** Cruce by its seed: three or four lanes and the pair; eight to ten; or in groups of two or three, a bend between one and the next. */
export function crossings(original: Piece, seed: number): Piece {
  const kind = crossingKind(seed);
  if (kind === 'original') return original;
  const luck = parts(seed), how = luck('groups'), some = (a: number, b: number) => a + Math.floor(how.rnd() * (b - a + 1));
  // (how many lanes in each group, the pair apart)
  const groups = kind === 'corta' ? [some(3, 4)] : kind === 'larga' ? [some(8, 10)] : how.rnd() < 0.5 ? [some(2, 3), some(2, 3), 1] : [2, 2, 2, 1];
  const n = groups.reduce((a, x) => a + x, 0), what = luck('things'), where = luck('places'), turns = luck('bends'), beat = luck('beats');
  const sweets = luck('sweets').shuffled(['ring', 'boosts', 'both'] as const), hooks: Placed<HookIn>[] = [], strips: Course['strips'] = []; // (never two bends alike)
  const [road] = original.stretches, stretches: Stretch[] = [{ ...road }], all: Lane[] = [], shapes: Shape[] = [];
  while (shapes.length < n) { // (each of the three before any comes back, and never two the same in a row)
    const next = what.shuffled<Shape>(['ball', 'log', 'cube']);
    if (next[0] !== shapes.at(-1)) shapes.push(...next);
  }
  let at = START, from = 0, way = what.side(), bend = turns.side();
  groups.forEach((many, g) => {
    for (let k = 0; k < many; k++) {
      const i = all.length, shape = shapes[i], r = tenth(what.between(...SIZES[shape])), pace = 10 + (8 * i) / n + (i ? what.between(-1.5, 2) : 0);
      if (k) at += Math.round(where.between(44, 50));
      all.push([at, shape, r, shape === 'log' ? 6 : r, Math.max(21, Math.round(2 * r + 15.5)), way * Math.round(Math.max(10, Math.min(18, pace)))]);
      way = -way;
    }
    if (g === groups.length - 1) return;
    stretches.at(-1)!.len = at + BEND.before - from;
    stretches.push({ ...road, name: undefined, len: BEND.len, turn: bend * Math.round(turns.between(BEND.least, BEND.most)) }, { ...road, name: undefined });
    // the ring always inside the bend; two boosts, the second further inside; or the ring and, for whoever goes wide, a boost
    const on = at + BEND.before, sweet = sweets[g], green = (m: number, lat: number) => strips.push({ in: TRAFFIC, at: on + m, lat: lat * bend, ...GREEN });
    if (sweet !== 'boosts') hooks.push({ in: TRAFFIC, at: on + 40, ...RING, lat: RING.lat * bend });
    if (sweet === 'boosts') green(6, 3), green(42, 7);
    if (sweet === 'both') green(32, -7);
    from = on + BEND.len;
    at = from + BEND.after;
    bend = -bend;
  });
  at += 48;
  for (const k of [0, 1]) all.push([at + k * PAIR, 'ball', 3.2, 3.2, 23, (k ? -way : way) * 18]);
  stretches.at(-1)!.len = at + PAIR + END - from;
  return { ...original, stretches, hooks, strips, traps: lanes(all, () => beat.rnd()) };
}

// Half a pipe with huge balls swinging from wall to wall, and boosts up its walls. By a seed, the same thing shorter, longer or with bends,
// or with other balls: many small ones, pairs that cross in the middle, or a group of each, in bends too.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, HookIn, Placed, Stretch, TrapIn } from './track.ts';

export const HALFPIPE = 'Media luna';
export const SWINGS = ['original', 'corta', 'larga', 'con curvas', 'muchas chicas', 'pares', 'chicas con curvas', 'pares con curvas', 'mezcladas'] as const;
/** Which of them a seed gives. */
export const swingKind = (seed: number): (typeof SWINGS)[number] => SWINGS[Math.floor(seeded(seedOf(seed, 'kind'))() * SWINGS.length)];

/** `travel` = m along the floor from the middle to as high as it gets, `speed` = rad/s of its swing. */
export type Swing = readonly [at: number, r: number, travel: number, speed: number, phase: number];
export const swinging = (all: readonly Swing[]): Placed<TrapIn>[] => all.map(([at, r, travel, speed, phase]) => ({ in: HALFPIPE, at, kind: 'boulder', r, travel, speed, phase }));

type Ball = 'normal' | 'small' | 'pair';
const START = 62, END = 76, R = 3.8, TRAVEL = 9.5; // m: the first ball, from the last one on, and the original's balls
const GAP: Record<Ball, readonly [number, number]> = { normal: [35, 41], small: [24, 27], pair: [42, 48] }; // m from one to the next of its own
const GREEN = { len: 16, width: 4, up: 9, after: 12 }; // up the wall, m past a ball
const BEND = { len: 70, before: 14, after: 40, least: 35, most: 52 }; // m of it, from the ball before it and to the next one (seen well ahead), and °
const RING = { up: 5, lat: 5, from: 27, out: 5, floats: true };
const tenth = (x: number): number => Math.round(x * 10) / 10, hundredth = (x: number): number => Math.round(x * 100) / 100;

/** Media luna by its seed: groups of balls, a bend between one and the next. */
export function swings(original: Piece, seed: number): Piece {
  const kind = swingKind(seed);
  if (kind === 'original') return original;
  const luck = parts(seed), how = luck('groups'), size = luck('sizes'), where = luck('places'), beat = luck('beats'), turns = luck('bends');
  const some = (a: number, b: number) => a + Math.floor(how.rnd() * (b - a + 1)), of = (ball: Ball, ...many: number[]) => many.map((n) => [ball, n] as const);
  const groups = {
    corta: () => of('normal', some(3, 4)),
    larga: () => of('normal', some(8, 10)),
    'con curvas': () => (how.rnd() < 0.5 ? of('normal', some(2, 3), 3, 2) : of('normal', 2, 2, 2, 2)),
    'muchas chicas': () => of('small', some(9, 11)),
    pares: () => of('pair', some(4, 5)),
    'chicas con curvas': () => (how.rnd() < 0.5 ? of('small', some(4, 5), some(4, 5)) : of('small', some(3, 4), some(3, 4), 3)),
    'pares con curvas': () => (how.rnd() < 0.5 ? of('pair', some(2, 3), 2) : of('pair', 2, some(1, 2), 1)),
    mezcladas: () => how.shuffled([...of('normal', some(2, 3)), ...of('small', some(3, 4)), ...of('pair', 2)]), // (a group of each)
  }[kind]();
  const n = groups.reduce((a, [, many]) => a + many, 0), sweets = luck('sweets').shuffled(['ring', 'boosts', 'both'] as const); // (never two bends alike)
  const [road] = original.stretches, stretches: Stretch[] = [{ ...road }], all: Swing[] = [], strips: Course['strips'] = [], hooks: Placed<HookIn>[] = [];
  let at = START, from = 0, i = 0, wall = luck('walls').side(), bend = turns.side();
  const green = (s: number, lat: number, len = GREEN.len) => strips.push({ in: HALFPIPE, at: s, len, width: GREEN.width, lat, kind: 'boost' });
  /** A boost up one wall, the next one up the other. */
  const climb = (s: number, len?: number) => (green(s, wall * GREEN.up, len), (wall = -wall));
  groups.forEach(([ball, many], g) => {
    for (let k = 0; k < many; k++, i++) {
      if (k) at += Math.round(where.between(...GAP[ball]));
      const speed = hundredth(1.5 + (0.4 * i) / (n - 1)), phase = hundredth(beat.rnd() * 2 * Math.PI), last = k === many - 1;
      if (ball === 'normal') all.push([at, R, TRAVEL, speed, phase]);
      if (ball === 'small') all.push([at, tenth(size.between(2.4, 2.9)), TRAVEL + 1, speed, phase]);
      if (ball === 'pair') { // (one behind the other, just clear of it: they pass each other in the middle, never through)
        const r = tenth(size.between(3, 3.3));
        all.push([at, r, TRAVEL, speed, phase], [(at += Math.ceil(2 * r + 0.6)), r, TRAVEL, speed, hundredth(phase + Math.PI)]);
      }
      if (last || (ball !== 'pair' && i >= n - 2)) continue;
      if (ball !== 'small') climb(at + GREEN.after);
      else if (k % 2 === 0) climb(at + 6, 12);
    }
    if (g === groups.length - 1) return;
    const on = at + BEND.before, sweet = sweets[g];
    stretches.at(-1)!.len = on - from;
    stretches.push({ ...road, name: undefined, len: BEND.len, turn: bend * Math.round(turns.between(BEND.least, BEND.most)) }, { ...road, name: undefined });
    // the ring always inside the bend; two boosts, the second further up inside; or the ring and, for whoever goes wide, a boost
    if (sweet !== 'boosts') hooks.push({ in: HALFPIPE, at: on + 40, ...RING, lat: RING.lat * bend });
    if (sweet === 'boosts') green(on + 6, 4 * bend), green(on + 42, GREEN.up * bend);
    if (sweet === 'both') green(on + 32, -GREEN.up * bend);
    from = on + BEND.len;
    at = from + BEND.after;
    bend = -bend;
  });
  stretches.at(-1)!.len = at + END - from;
  return { ...original, stretches, hooks, strips, traps: swinging(all) };
}

// La Madeja, what joins the Pradera to another biome: a giant ball of yarn rolls ahead making the road as it unrolls; whoever is first unrolls it, and never catches it. The yarn runs out and you fly off it. The way it goes is a seed inside the seed: ever higher humps (lomas), or once right round and through its own loop (nudo). Drawn in src/game/yarn.ts.
import { biomeOf } from './biomes.ts';
import { LAND } from './hole.ts';
import type { Piece } from './pieces.ts';
import { parts } from './seed.ts';
import type { Sample, Stretch } from './track.ts';

/** m: road to where the ball waits (it is seen coming), and how wide the yarn is and how high its edges. */
const RUN = { len: 64, wide: 14, wall: 1.5 };
/** Lomas: each piece, m long, and its slope from and to, degrees: the ball hops, each hop longer and steeper, and the last one goes off its end. */
const HOPS: [number, number, number][] = [[26, -7, -10], [18, -10, 10], [46, 10, -14], [18, -14, 14], [58, 14, -17], [20, -17, 17], [72, 17, -20], [26, -20, 21], [16, 21, 23]];
/** Nudo, m: flat road that holds you before and after the loop, its radius, how far aside it comes down, straight road to the bend, the bend's radius and degrees round, how steep it climbs meanwhile, over the way in, and the straight through the loop, with its end curling up. */
const KNOT = { flat: 24, r: 27, aside: 19, on: 8, bend: 31, turn: 270, slope: -3, climb: 8.5, through: 34, end: 50, up: 15 };
/** How far ahead of the first the ball goes, m, by how far along the yarn the first is, 0..1: nearly caught twice, never. */
const AHEAD: [number, number][] = [[0, 78], [0.34, 36], [0.56, 62], [0.8, 30], [1, 30]];
/** m the road you land on is below its end. */
const DROP = 16;
/** × top speed on it. */
export const QUICK = 1.25;
/** m its radius is, whole and at the very end. */
export const SKEIN = { r: 7.5, least: 0.9 };

export const YARNS = ['lomas', 'nudo'] as const;
export type Yarn = (typeof YARNS)[number];
/** Which way it goes: a seed inside the seed, whatever the section. */
export const yarnOut = (seed: number): Yarn => YARNS[Math.floor(parts(seed)('yarn').rnd() * YARNS.length)];
/** Whether one may stand between those two sections: only out of the Pradera, and always into another biome. */
export const unrolls = (from: string, to: string): boolean => biomeOf(from) === 'Pradera' && biomeOf(to) !== biomeOf(from);

function knot(way: number): Stretch[] {
  const { flat, r, aside, on, bend, turn, slope, climb, through, end, up } = KNOT, holds = { slope, holds: true };
  return [
    { ...holds, len: flat, width: RUN.wide }, { ...holds, len: Math.round(2 * Math.PI * r), width: RUN.wide, loop: 360, aside: way * aside }, { ...holds, len: flat, width: RUN.wide },
    { len: on, slope, bend: climb, width: RUN.wide },
    { len: Math.round((bend * turn * Math.PI) / 180), slope: climb, width: RUN.wide, turn: way * turn },
    { len: through, slope: climb, bend: -2, width: RUN.wide }, { len: end, slope: -2, bend: up, width: RUN.wide },
  ];
}

/** A section with one after it. `seed` = which side the knot goes to. */
export function spun(p: Piece, by: Yarn, seed = 0): Piece {
  const last = p.stretches[p.stretches.length - 1], slope = Math.max(-10, Math.min(-4, last.bend ?? last.slope)), way = parts(seed)('yarn side').side();
  const road = by === 'nudo' ? knot(way) : HOPS.map(([len, from, bend]) => ({ len, slope: from, bend, width: RUN.wide }));
  const more: Stretch[] = [
    { len: RUN.len, slope, bend: road[0].slope, width: last.to ?? last.width, to: RUN.wide, wall: RUN.wall },
    ...road.map((x) => ({ ...x, wall: RUN.wall, yarn: true })),
    { len: LAND.len, drop: DROP, slope: -10, width: LAND.wide, to: LAND.to, wall: 2.2, leap: true },
  ];
  const out = [...p.stretches, ...more.slice(0, -1)].reduce((n, x) => n + x.len, 0);
  return { ...p, stretches: [...p.stretches, ...more], strips: [...p.strips, { in: p.name, kind: 'boost', ...LAND.boost, at: out + LAND.boost.at }] };
}

/** Where a course has its yarn: its first metre, and the first one past it, in the other world; and of its loop, if it has one, the first metre, the first past it, and the one that goes through it. null = it has none. */
export function yarnOf(S: Sample[]): { from: number; out: number; loop: { s0: number; s1: number; through: number } | null } | null {
  const from = S.findIndex((f) => f.yarn);
  if (from < 0) return null;
  const out = S.findIndex((f, s) => s > from && !f.yarn), s0 = S.findIndex((f, s) => s >= from && s < out && f.loops);
  if (s0 < 0) return { from, out, loop: null };
  let s1 = s0;
  while (S[s1].loops) s1++;
  const mid = loopMid(S, s0, s1);
  let through = s1 + KNOT.flat;
  for (let s = through; s < out; s++) if (Math.hypot(S[s].p.x - mid.x, S[s].p.z - mid.z) < Math.hypot(S[through].p.x - mid.x, S[through].p.z - mid.z)) through = s;
  return { from, out, loop: { s0, s1, through } };
}
/** The middle of a loop. */
export function loopMid(S: Sample[], s0: number, s1: number): { x: number; y: number; z: number } {
  const mid = { x: 0, y: 0, z: 0 };
  for (let s = s0; s < s1; s++) for (const k of ['x', 'y', 'z'] as const) mid[k] += S[s].p[k] / (s1 - s0);
  return mid;
}

/** How far the yarn is unrolled, in metres of course, with the first of the race at metre `s`. */
export function unrolled({ from, out }: { from: number; out: number }, s: number): number {
  const k = (s - from + AHEAD[0][1]) / (out - from + AHEAD[0][1]);
  if (k <= 0) return from;
  const i = Math.max(1, AHEAD.findIndex(([at]) => at >= k)), [a, x] = AHEAD[k < 1 ? i - 1 : AHEAD.length - 1], [b, y] = AHEAD[k < 1 ? i : AHEAD.length - 1], on = b > a ? (k - a) / (b - a) : 1;
  return Math.min(out, s + x + (y - x) * on * on * (3 - 2 * on));
}
/** The radius of its ball, unrolled up to metre `s`. */
export const skein = ({ from, out }: { from: number; out: number }, s: number): number => SKEIN.least + (SKEIN.r - SKEIN.least) * Math.sqrt(Math.max(0, 1 - (s - from) / (out - from)));

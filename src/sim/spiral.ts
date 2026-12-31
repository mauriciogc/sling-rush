// Espiral: broad and banked, down and round under itself, and off a ramp. By its seed: the original; more turns of it (larga); half as wide and steeper (delgada);
// broad at first and ever tighter, as a coin down a funnel (embudo); or out of a tight bend that opens and opens, and a longer flight (abierta). All wild: no calm ones (user).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Placed, Stretch, TrapIn } from './track.ts';

export const SPIRAL = 'Espiral';
export const WHIRLS = ['original', 'larga', 'delgada', 'embudo', 'abierta'] as const;
/** Which of them a seed gives. */
export const whirlKind = (seed: number): (typeof WHIRLS)[number] => WHIRLS[Math.floor(seeded(seedOf(seed, 'kind'))() * WHIRLS.length)];

const IN = 50, POST = 0.8; // m of straight before it; and how thick its posts are, r
/** One of them: its bends (° each, m of radius, ° down, m wide at its end), how wide it starts; its posts, by the inside: a row every so many m, where in it the two of a row (or the one) stand, m from the inner edge, row about; its boosts, by the outside, chained: how far apart, how wide, m from the outer edge; how many rings; and the flight at the end: m of ramp and ° up, m of gap, m down. */
interface Whirl { bends: { turn: number; r: number; slope: number; width: number }[]; width: number; posts: { every: number; from: number; rows: number[][] }; boosts: { every: number; wide: number; edge: number }; rings: number[]; off: { ramp: number; up: number; gap: number; drop: number; width: number } }

const same = (n: number, turn: number, r: number, slope: number, width: number) => Array.from({ length: n }, () => ({ turn, r, slope, width }));
const OFF = { ramp: 20, up: 7, gap: 40, drop: 2, width: 16 }, BROAD = { every: 28, from: 40, rows: [[4, 10.4], [0, 7.2]] };
const larga = (turns: number): Whirl => ({ bends: same(turns * 2, 180, 35, -10, 34), width: 34, posts: { ...BROAD, every: 24 }, boosts: { every: 34, wide: 6, edge: 7 }, rings: Array.from({ length: Math.round(turns * 1.5) }, (_, i) => (i + 0.5) / Math.round(turns * 1.5)), off: OFF });
const DELGADA: Whirl = { bends: same(2, 180, 33, -13, 17), width: 17, posts: { every: 30, from: 40, rows: [[3.6], [0, 7]] }, boosts: { every: 34, wide: 5, edge: 4.6 }, rings: [0.5], off: OFF };
const EMBUDO: Whirl = {
  bends: [{ turn: 90, r: 74, slope: -8, width: 40 }, { turn: 90, r: 62, slope: -9, width: 36 }, { turn: 90, r: 51, slope: -10, width: 31 }, { turn: 90, r: 42, slope: -12, width: 26 }, { turn: 90, r: 35, slope: -14, width: 21 }, { turn: 120, r: 30, slope: -16, width: 17 }],
  width: 40, posts: { ...BROAD, every: 32 }, boosts: { every: 40, wide: 6, edge: 6 }, rings: [0.3, 0.8], off: OFF,
};
const ABIERTA: Whirl = {
  bends: [{ turn: 110, r: 30, slope: -9, width: 19 }, { turn: 90, r: 36, slope: -10, width: 23 }, { turn: 90, r: 45, slope: -11, width: 28 }, { turn: 90, r: 56, slope: -12, width: 34 }, { turn: 90, r: 70, slope: -13, width: 40 }],
  width: 16, posts: { ...BROAD, from: 170 }, boosts: { every: 38, wide: 6, edge: 5 }, rings: [0.14, 0.6], off: { ramp: 24, up: 10, gap: 56, drop: 5, width: 26 },
};

function whirl(original: Piece, seed: number, w: Whirl): Piece {
  const luck = parts(seed)('whirl'), way = luck.side(), first = luck.rnd() < 0.5 ? 0 : 1, WALL = 3;
  const bends = w.bends.map((b, i) => ({ ...b, len: Math.round((b.turn * Math.PI * b.r) / 180), from: i ? w.bends[i - 1].width : w.width })), round = bends.reduce((n, b) => n + b.len, 0);
  /** Half as wide as it is there, m into its bends. */
  const half = (m: number): number => {
    for (const b of bends) {
      if (m < b.len) return (b.from + ((b.width - b.from) * m) / b.len) / 2;
      m -= b.len;
    }
    return bends.at(-1)!.width / 2;
  };
  const every = (from: number, to: number, step: number) => Array.from({ length: Math.max(0, Math.floor((to - from) / step) + 1) }, (_, i) => from + i * step), last = bends.at(-1)!, tight = Math.min(w.off.width, last.width);
  const out: Stretch[] = [{ len: 50, slope: -8, width: last.width, to: tight, wall: 2.4 }, { len: w.off.ramp, slope: w.off.up, width: tight }, { len: w.off.gap, slope: -15, width: tight + 2, gap: true }, { len: 90, drop: w.off.drop, slope: -14, width: w.off.width + 4, wall: 2.2 }];
  const traps: Placed<TrapIn>[] = every(w.posts.from, round - 20, w.posts.every).flatMap((m, i) => w.posts.rows[(i + first) % 2].map((edge) => ({ in: SPIRAL, at: IN + m, lat: way * (half(m) - edge), kind: 'pin' as const, r: POST })));
  const strips: Course['strips'] = [
    ...every(16, round - 24, w.boosts.every).map((m) => ({ in: SPIRAL, at: IN + m, len: 24, width: w.boosts.wide, lat: -way * (half(m + 12) - w.boosts.edge), kind: 'boost' as const, chain: true })),
    { in: SPIRAL, at: IN + round + 20, len: 24, width: 8, kind: 'boost' },
  ];
  return {
    ...original,
    stretches: [{ name: SPIRAL, len: IN, slope: -8, width: Math.min(18, w.width), to: w.width, wall: 2.4 }, ...bends.map((b): Stretch => ({ len: b.len, turn: way * b.turn, slope: b.slope, width: b.from, to: b.width, wall: WALL })), ...out],
    strips,
    traps,
    hooks: w.rings.map((k) => Math.round(k * round)).map((m) => ({ in: SPIRAL, at: IN + m, lat: way * (half(m) + 3), up: 6, from: 27, out: 6, floats: true })),
  };
}

/** Espiral by its seed. */
export function whirls(original: Piece, seed: number): Piece {
  const kind = whirlKind(seed);
  if (kind === 'original') return original;
  return whirl(original, seed, { larga: larga(parts(seed)('turns').rnd() < 0.5 ? 1.5 : 2), delgada: DELGADA, embudo: EMBUDO, abierta: ABIERTA }[kind]);
}

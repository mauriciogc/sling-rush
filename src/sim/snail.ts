// Caracol: round and down under itself. By its seed: the original; steeper, ramp after ramp, faster at every turn, rings on the inside (rampas);
// or a spiral stair, taken from step to step, its boosts now by the inside, now by the outside (escalones).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Stretch } from './track.ts';

export const SNAIL = 'Caracol';
export const SHELLS = ['original', 'rampas', 'escalones'] as const;
/** Which of them a seed gives. */
export const shellKind = (seed: number): (typeof SHELLS)[number] => SHELLS[Math.floor(seeded(seedOf(seed, 'kind'))() * SHELLS.length)];
/** Whether it is the wild one of its kind. */
export const wildShell = (seed: number): boolean => parts(seed)('mood').rnd() < 0.5;

/** Rampas: m in, and round and out of it, and ° that is; how wide, the walls; each turn of it: m down and how steep, m up its ramp and how steep, how far down you fly off it, m, and ° in all; its boosts, chained: m into the turn (where you come down, and just before the ramp), how long and wide, and how far aside; and the ring, on the inside of every other turn. */
const RAMPS = { into: 30, out: 50, away: 50, width: 15, wall: 4.2, down: 74, slope: -15, lip: 12, up: 7, drop: 3, boosts: [34, 58], boost: { len: 13, width: 5, lat: 3.4 }, ring: { at: 40, lat: 11, up: 5, from: 28, out: 7 } };
/** How many of them, and ° each. */
const TWICE = { n: 5, turn: 126 }, THRICE = { n: 7, turn: 140 };
function ramped(original: Piece, seed: number): Piece {
  const { into, out, away, width, wall, down, slope, lip, up, drop, boosts, boost, ring } = RAMPS, { n, turn } = wildShell(seed) ? THRICE : TWICE, luck = parts(seed)('ramps'), way = luck.side(), road = { width, wall }, each = down + lip, bend = (m: number) => (way * turn * m) / each;
  const turns = Array.from({ length: n }, (_, i) => i);
  return {
    ...original,
    stretches: [{ ...road, name: SNAIL, len: into, slope }, ...turns.flatMap((i): Stretch[] => [{ ...road, len: down, slope, turn: bend(down), ...(i ? { drop } : {}) }, { ...road, len: lip, slope: up, turn: bend(lip) }]), { ...road, len: out, slope, turn: way * away, drop }],
    // (the first of each now by one side, now by the other; the one before the ramp, always outside: that is where the speed takes you)
    strips: turns.flatMap((i) => boosts.map((m, k) => ({ in: SNAIL, at: into + i * each + m, len: boost.len, width: boost.width, lat: way * (k ? -1 : luck.side()) * boost.lat, kind: 'boost' as const, chain: true }))),
    hooks: turns.filter((i) => i % 2 === 0).map((i) => ({ in: SNAIL, at: into + i * each + ring.at, lat: way * ring.lat, up: ring.up, from: ring.from, out: ring.out, floats: true })),
  };
}

/** Escalones: m in and out; how steep each step is, and how wide; its boost, where you come down on it: how long and wide, how far aside; and the rings, from the inside of a step, one every so many. */
const STAIR = { into: 34, out: 40, slope: -4, width: 15, wall: 4.2, boost: { len: 11, width: 5, lat: 3.6 }, ring: { every: 3, at: 8, lat: 11, up: 5, from: 28, out: 7 } };
/** How many steps, m each, ° each, and how far down from one to the next, m. */
const LOW = { n: 8, len: 36, turn: 42, drop: 2.4 }, HIGH = { n: 12, len: 36, turn: 42, drop: 3.3 };
function stairs(original: Piece, seed: number): Piece {
  const { into, out, slope, width, wall, boost, ring } = STAIR, { n, len, turn, drop } = wildShell(seed) ? HIGH : LOW, luck = parts(seed)('stairs'), way = luck.side(), first = luck.side(), road = { slope, width, wall }, steps = Array.from({ length: n }, (_, i) => i);
  return {
    ...original,
    stretches: [{ ...road, name: SNAIL, len: into }, ...steps.map((): Stretch => ({ ...road, len, turn: way * turn, drop })), { ...road, len: out, drop }],
    strips: steps.map((i) => ({ in: SNAIL, at: into + (i + 1) * len - boost.len - 1, len: boost.len, width: boost.width, lat: way * first * (i % 2 ? -1 : 1) * boost.lat, kind: 'boost' as const, chain: true })),
    hooks: steps.filter((i) => i % ring.every === 1).map((i) => ({ in: SNAIL, at: into + i * len + ring.at, lat: way * ring.lat, up: ring.up, from: ring.from, out: ring.out, floats: true })),
  };
}

/** Caracol by its seed. */
export function shells(original: Piece, seed: number): Piece {
  const make = { original: (p: Piece) => p, rampas: ramped, escalones: stairs }[shellKind(seed)];
  return make(original, seed);
}

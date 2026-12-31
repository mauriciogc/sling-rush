// Ventiladores: wind that takes you. By its seed: the original; the same closer together and faster (pegados); or zigzag, a deep U with its walls straight up:
// the wind holds you on one, and the next turbine shoots you across to the other.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Placed, TrapIn } from './track.ts';

export const FANS = 'Ventiladores';
export const WINDS = ['original', 'pegados', 'zigzag'] as const;
/** Which of them a seed gives. */
export const windKind = (seed: number): (typeof WINDS)[number] => WINDS[Math.floor(seeded(seedOf(seed, 'kind'))() * WINDS.length)];

type Trap = Placed<TrapIn>;
type Strip = Course['strips'][number];
const strip = (kind: Strip['kind'], at: number, len: number, lat: number, width: number): Strip => ({ in: FANS, at, len, lat, width, kind });
const kept = (p: Piece): Trap[] => p.traps.filter((x) => x.kind === 'capsule');

/** Pegados: the original's, closer and faster. The road's slope, and how much faster than usual it takes you (as a mountainside); m to the first fan, and from one to the next; how hard they blow (the original's: 48); how many;
 * and m past each: its posts, with the mud at the wall behind them. */
const CLOSE = { slope: -14, rush: 1.25, first: 40, apart: 29, force: 54, n: [6, 7], posts: 14, mud: { on: -8, len: 22 } };
/** And the two in the floor at the end that lift you over the bars: their size and force (so fast you are hardly over them); m from the last fan, to the mud, to the bars, and to the end (you come off at ~90 m/s: room to land). */
const LIFT = { r: 3.6, force: 45, on: 42, mud: 12, bars: 18, end: 106 };
function close(original: Piece, seed: number): Piece {
  const luck = parts(seed), n = CLOSE.n[Math.floor(luck('groups').rnd() * CLOSE.n.length)], way = luck('sides'), [road] = original.stretches, traps = kept(original), strips: Strip[] = [];
  // (from side to side; once, twice from the same one, never the first two)
  let side = way.side();
  const twice = 2 + Math.floor(way.rnd() * (n - 2));
  for (let i = 0; i < n; i++) {
    const at = CLOSE.first + i * CLOSE.apart;
    if (i && i !== twice) side = -side;
    traps.push({ in: FANS, at, lat: side * 13, kind: 'fan', r: 4.6, len: 22, force: CLOSE.force });
    for (const lat of [3.6, 7]) traps.push({ in: FANS, at: at + CLOSE.posts, lat: -side * lat, kind: 'pin', r: 0.7 });
    strips.push(strip('mud', at + CLOSE.mud.on, CLOSE.mud.len, -side * 7.6, 3));
  }
  const lift = CLOSE.first + (n - 1) * CLOSE.apart + LIFT.on;
  for (const lat of [-4.6, 4.6]) traps.push({ in: FANS, at: lift, lat, kind: 'fan', r: LIFT.r, len: 6, force: LIFT.force, up: true });
  for (const row of [0, 1]) for (let k = -2; k <= 2; k++) if (!row || k < 2) traps.push({ in: FANS, at: lift + LIFT.bars + row * 11, lat: k * 3.9 + row * 1.95, kind: 'pin', r: 0.45, tall: 3 });
  strips.push(strip('mud', lift + LIFT.mud, 24, 0, 17));
  return { ...original, stretches: [{ ...road, len: lift + LIFT.end, slope: CLOSE.slope, rush: CLOSE.rush }], traps, strips };
}

/** Zigzag. The U's radius and ° its walls go round (past 90, so that where they stand straight up isn't their edge); m to the first wall and from one to the next, how many of them; where on a wall the wind holds you, ° (straight up); the
 * turbines: how big, m of wall each of its two blows on; the shot across: m on, s, how far it sags (m), and how fast you land (× top speed); the boost you land on; the mud and the posts below; and m of U after the last wall. */
const ZIGZAG = { r: 11, round: 112, first: 56, apart: 80, n: [5, 6], held: 88, fan: { r: 6.5, out: 4, half: 40 }, shot: { range: 46, time: 0.75, sags: 2.5, speed: 1.4 }, boost: { on: 2, len: 20, width: 5 }, mud: 11, post: 0.7, after: 60 };
function zigzag(original: Piece, seed: number): Piece {
  const { r, round, first, apart, held, fan, shot, boost, mud, post, after } = ZIGZAG, luck = parts(seed), n = ZIGZAG.n[luck('walls').rnd() < 0.5 ? 0 : 1], [road] = original.stretches, { name: _, ...on } = road;
  const traps = kept(original), strips: Strip[] = [], up = (r * held * Math.PI) / 180, end = first + n * apart;
  let side = luck('side').side();
  for (let i = 0; i < n; i++, side = -side) {
    const at = first + i * apart;
    // (over the wall across from it: the one you were on)
    const blows = (s: number, len: number, shoots: boolean): Trap => ({ in: FANS, at: s, lat: -side * (r * Math.PI / 2 + fan.out), kind: 'fan', r: fan.r, len, force: 0, wall: { lat: side * up, ...(shoots ? { shot } : {}) } });
    traps.push(blows(at, 2 * fan.half, i > 0), blows(at + fan.half * 1.5, fan.half, false));
    strips.push(strip('boost', at + (i ? shot.range : 14) + boost.on, boost.len, side * up, boost.width));
    for (const [m, x] of [[26, 0], [52, -3.4], [52, 3.4]]) traps.push({ in: FANS, at: at + m, lat: x, kind: 'pin', r: post });
  }
  strips.push(strip('mud', first + 14, end - first - 14, 0, mud));
  return { ...original, stretches: [{ ...road, len: 14 }, { ...on, len: end + after - 14, bowl: r, round, wall: 0.4 }, { ...on, len: 24 }], traps, strips };
}

/** Ventiladores by its seed. */
export function winds(original: Piece, seed: number): Piece {
  const kind = windKind(seed);
  return kind === 'original' ? original : kind === 'zigzag' ? zigzag(original, seed) : close(original, seed);
}

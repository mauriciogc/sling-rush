// Final: a steep drop, a jump, and the straight to the finish with red boards across it. By its seed: the original, its two sliding boards; or a longer straight, each with one thing of its own all along and nothing else (user, 2026-12-30): boards to weave through, from one wall and from the other (zigzag);
// now the middle shut, now both sides (embudo); or rows of piano keys, up and down in turn (piano). The last metres always clear, to overtake.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Placed, TrapIn } from './track.ts';

export const FINAL = 'Final';
export const FINALS = ['original', 'zigzag', 'embudo', 'piano'] as const;
/** Which of them a seed gives. */
export const finalKind = (seed: number): (typeof FINALS)[number] => (seed ? FINALS[Math.floor(seeded(seedOf(seed, 'kind'))() * FINALS.length)] : 'original');

/** M to the first row; of each kind, how many rows, and m from one to the next; and m clear after the last, up to the finish. */
const FIRST = 208, ROWS = { zigzag: [6, 33], embudo: [5, 36], piano: [4, 42] }, SPRINT = 68;
/** The straight before its last stretch: how steep and how wide; where it starts; and m from the finish to the end of the course and back to the start of that last stretch. */
const STRAIGHT = { slope: -7, width: 18, from: 262, last: 47 };
/** Half as long as each board is, m: from a wall to past the middle; across the middle; from each wall, beside the way through. */
const LONG = { side: 5.3, middle: 3.6, edge: 3.2 };
const KEYS = 5, KEY = { hz: 1.3, high: 1.6, period: 3.4, up: 0.5 };

export function finals(original: Piece, seed: number): Piece {
  const kind = finalKind(seed);
  if (kind === 'original') return original;
  const [n, every] = ROWS[kind], more = FIRST + (n - 1) * every + SPRINT - STRAIGHT.last - STRAIGHT.from, way = parts(seed)('way').side(), start = parts(seed)('beat').rnd(), traps: Placed<TrapIn>[] = [], last = original.stretches.at(-1)!;
  for (let i = 0; i < n; i++) {
    const at = FIRST + i * every, side = i % 2 ? -way : way, half = (at < STRAIGHT.from ? original.stretches.at(-2)!.width : at < STRAIGHT.from + more ? STRAIGHT.width : last.width) / 2;
    const board = (lat: number, long: number) => traps.push({ in: FINAL, at, lat, kind: 'slider', travel: 0, speed: 0, half: long });
    if (kind === 'zigzag') board(side * (half - LONG.side), LONG.side);
    else if (kind === 'embudo' && i % 2) for (const k of [-1, 1]) board(k * (half - LONG.edge), LONG.edge);
    else if (kind === 'embudo') board(0, LONG.middle);
    else for (let k = 0; k < KEYS; k++) traps.push({ in: FINAL, at, lat: ((2 * k - KEYS + 1) * half) / KEYS, kind: 'key', half: half / KEYS - 0.12, ...KEY, phase: start + i * 0.5 + (side * k) / KEYS });
  }
  return { ...original, stretches: [...original.stretches.slice(0, -1), { len: more, slope: STRAIGHT.slope, width: STRAIGHT.width, wall: last.wall }, last], traps };
}

// Aspas altas: leaves too tall to jump, going round. By its seed: the original; the very same with three leaves on every post; or its rows in short bends, one after another, three leaves on every post.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { HookIn, Placed, Stretch, TrapIn } from './track.ts';

export const TALL = 'Aspas altas';
export const LEAVES = ['original', 'tres brazos', 'bosque'] as const;
/** Which of them a seed gives. */
export const leavesKind = (seed: number): (typeof LEAVES)[number] => LEAVES[Math.floor(seeded(seedOf(seed, 'kind'))() * LEAVES.length)];

/** m to the first bend, of each and between two; into it, where its two by the edges are, and from them to the one in the middle (as in the original); its turn, °; and from the last one to the end. */
const WOOD = { lead: 40, bend: 46, gap: 14, pair: 12, next: 19, least: 32, most: 46, after: 38 };
/** The one ring, at the way out of the last bend: m past its last post. */
const RING = { past: 26, up: 4.2, lat: 8.5, from: 20, out: 6, floats: true };

/** Aspas altas by its seed; the wood: two or three bends (any more is too long: user), calm or faster. */
export function leaves(original: Piece, seed: number): Piece {
  const kind = leavesKind(seed);
  if (kind === 'original') return original;
  if (kind === 'tres brazos') return { ...original, traps: original.traps.map((x) => (x.kind === 'sweeper' ? { ...x, n: 3 } : x)) };
  const luck = parts(seed), mood = luck('mood'), wild = mood.rnd() < 0.5, side = mood.side(), n = 2 + Math.floor(mood.rnd() * 2), [road] = original.stretches;
  const { lead, bend, gap, pair, next, least, most, after } = WOOD, turns = luck('bends'), pace = luck('speeds');
  const stretches: Stretch[] = [{ ...road, len: lead }], traps: Placed<TrapIn>[] = [], hooks: Placed<HookIn>[] = [];
  for (let i = 0, way = side; i < n; i++, way = -way) {
    const at = lead + i * (bend + gap) + pair, last = i === n - 1, spin = pace.side(), speed = (wild ? 1.7 : 1.3) + (0.6 * i) / (n - 1) + pace.between(-0.1, 0.1);
    stretches.push({ ...road, name: undefined, len: bend, turn: way * Math.round(turns.between(least, most)) }, { ...road, name: undefined, len: last ? after : gap });
    for (const k of [-1, 1]) traps.push({ in: TALL, at, lat: k * 5.4, kind: 'sweeper', arm: 5.2, n: 3, speed: k * spin * speed, phase: pace.rnd() * 6 });
    traps.push({ in: TALL, at: at + next, kind: 'sweeper', arm: 8, n: 3, speed: -spin * speed * 0.8, phase: pace.rnd() * 6 });
    const { past, ...ring } = RING;
    if (last) hooks.push({ in: TALL, at: at + next + past, ...ring, lat: ring.lat * way });
  }
  return { ...original, stretches, hooks, traps };
}

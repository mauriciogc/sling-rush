// The big humps: jump at the foot of one to come down on the back of the next. By a seed, only its first two or three.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';

export const HUMPS = 'Lomas';
export const ROLLS = ['original', 'corta'] as const;
/** Which of them a seed gives. */
export const rollKind = (seed: number): (typeof ROLLS)[number] => ROLLS[Math.floor(seeded(seedOf(seed, 'kind'))() * ROLLS.length)];

/** Lomas by its seed: the original cut after its second or third hump, each as long and as steep as it was there. */
export function rolls(original: Piece, seed: number): Piece {
  if (rollKind(seed) === 'original') return original;
  const [before, road, after] = original.stretches, { n: all, lean, last = 1 } = road.humps!, n = parts(seed)('humps').rnd() < 0.5 ? 2 : 3;
  const grown = last ** (n / all), len = Math.round((road.len * (grown - 1)) / (last - 1)), less = road.len - len; // (how much longer they have got by then, and the metres that takes)
  return { ...original, stretches: [before, { ...road, len, humps: { n, lean, last: grown } }, after], traps: original.traps.map((x) => ({ ...x, at: x.at - less })) }; // (its capsules, all of them past the humps)
}

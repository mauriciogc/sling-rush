// Round the outside of a pipe: boosts two by two, each pair further round than the last. By a seed: always the same way round, right under and back in a shorter one, or one side and the other.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';

export const PIPE = 'Tubo por fuera';
export const PIPE_R = 10;
const ABOUT = 2 * Math.PI * PIPE_R, FIRST = 84, EVERY = 58; // m round it, to the first pair, and from one to the next
/** How far round from a pair to the next, m (from 13 on, the one opposite is as near, and they go back to it instead of on round), and how sharp the zigzag's bends are, degrees. */
const STEP = [11.5, 12.5], BENDS = [54, 60];
export const COILS = ['original', 'espiral', 'corta', 'zigzag'] as const;
/** Which of them a seed gives. */
export const coilKind = (seed: number): (typeof COILS)[number] => COILS[Math.floor(seeded(seedOf(seed, 'kind'))() * COILS.length)];

/** Its boosts, two and two opposite each other, `rounds` m round the pipe each pair. Posts straight on after each and on the side you don't want, and one past the way: roll round between them, on to the next. */
export function coil(rounds: number[]): Pick<Piece, 'strips' | 'traps'> {
  const strips: Piece['strips'] = [], traps: Piece['traps'] = [];
  rounds.forEach((round, i) => {
    for (const side of [0, ABOUT / 2]) {
      const lat = round + side, at = FIRST + i * EVERY, on = (rounds[i + 1] ?? round) - round, way = Math.sign(on);
      strips.push({ in: PIPE, at, lat, len: 17, width: 6, kind: 'boost', chain: true });
      if (way) for (const off of [-4.6, 0, Math.abs(on) + 1]) traps.push({ in: PIPE, at: at + 43, lat: lat + off * way, kind: 'pin', r: 0.8, tall: 3.4 });
    }
  });
  return { strips, traps };
}

/** Tubo por fuera by its seed: round and round one way, more than once about; five pairs, right under and back; or one side and the other, in sharper bends. */
export function coils(original: Piece, seed: number): Piece {
  const kind = coilKind(seed);
  if (kind === 'original') return original;
  const [into, bend, back, out] = original.stretches, { side, between } = parts(seed)('line'), way = side(), step = way * between(STEP[0], STEP[1]), turn = parts(seed)('bends'), first = turn.side();
  const bends = (len: number, deg: number) => [into, { ...bend, len, turn: first * deg }, { ...back, len, turn: -first * deg }, out];
  if (kind === 'espiral') return { ...original, stretches: bends(200, 45), ...coil([0, 1, 2, 3, 4, 5, 6].map((k) => k * step)) };
  if (kind === 'corta') return { ...original, stretches: bends(200 - EVERY, 32), ...coil([0, 1, 2, 1, 0].map((k) => k * step)) }; // (as gentle a bend as the original's)
  return { ...original, stretches: bends(200, Math.round(turn.between(BENDS[0], BENDS[1]))), ...coil([0, 1, 0, 1, 0, 1, 0].map((k) => k * step)) };
}

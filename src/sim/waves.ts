// A floor of tiles that heaves in waves, coming up the course at you: jump each crest, in time. By a seed, the same floor to another beat.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Placed, TrapIn } from './track.ts';

export const WAVES = 'Ola';
export const SWELLS = ['original', 'pocas y grandes', 'rápidas', 'dos juegos'] as const;
/** Which of them a seed gives. */
export const swellKind = (seed: number): (typeof SWELLS)[number] => SWELLS[Math.floor(seeded(seedOf(seed, 'kind'))() * SWELLS.length)];

/** `from` and `len` = where its tiles are, m; the rest, as in a trap: `gap` from crest to crest, `last` at the far end (never under 45: there you come down on the next one). */
type Swell = { from: number; len: number; high: number; gap: number; last: number; speed: number };
const lay = ({ from, len, ...x }: Swell): Placed<TrapIn> => ({ in: WAVES, at: from + len / 2, kind: 'wave', hz: len / 2, ...x });
/** The floor as it always was. */
export const swell = lay({ from: 25, len: 330, high: 1.8, gap: 60, last: 47, speed: 14 });

/** Ola by its seed, on the same road: few and great, far apart; low and quick ones; or two floors with a rest between them, a slow beat and a quick one, either first. */
export function swells(original: Piece, seed: number): Piece {
  const kind = swellKind(seed);
  if (kind === 'original') return original;
  const { rnd, between } = parts(seed)('waves');
  const great = () => { const gap = between(74, 80); return { high: between(1.95, 2), gap, last: gap - between(4, 10), speed: between(10, 12) }; }; // (any higher, or quicker, and no jump always clears them)
  const quick = () => ({ high: between(1.5, 1.6), gap: between(56, 60), last: between(50, 52), speed: between(19, 22) }); // (any closer or quicker and you come down on the next one)
  const floors = kind === 'pocas y grandes' ? [great()] : kind === 'rápidas' ? [quick()] : rnd() < 0.5 ? [great(), quick()] : [quick(), great()];
  return { ...original, traps: floors.map((x, i) => lay({ from: 25 + i * 180, len: floors.length > 1 ? 150 : 330, ...x })) };
}

// The arches in the air: each one throws you to the next, and you only line up sideways. By a seed: five closer together, or five that sweep out to one side and back.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';

export const ARCHES = 'Vuelo de arcos';
/** The short one: how much of the original's way there is from arch to arch, and how much of its zigzag. */
const CLOSE = { near: [0.55, 0.65], aside: 0.75 };
export const FLIGHTS = ['original', 'corta', 'barrida'] as const;
/** Which of them a seed gives. */
export const flightKind = (seed: number): (typeof FLIGHTS)[number] => FLIGHTS[Math.floor(seeded(seedOf(seed, 'kind'))() * FLIGHTS.length)];

/** Vuelo de arcos by its seed, always five arches: the original's zigzag closer together, or one long bend out and back. The ramp, the first arch and the last throw are always the same. */
export function flights(original: Piece, seed: number): Piece {
  const kind = flightKind(seed);
  if (kind === 'original') return original;
  const [ramp, lip, floor] = original.stretches, old = original.traps, first = old[0].at, { side, between } = parts(seed)('line'), way = side();
  if (kind === 'corta') {
    const near = between(CLOSE.near[0], CLOSE.near[1]), traps = old.map((x) => ({ ...x, at: Math.round(first + (x.at - first) * near), lat: way * CLOSE.aside * (x.lat ?? 0) || 0 }));
    return { ...original, stretches: [ramp, lip, { ...floor, len: floor.len - (old.at(-1)!.at - traps.at(-1)!.at) }], traps };
  }
  const wide = between(0.93, 1.06); // (from each to the next more than half an arch, or it takes no steering)
  return { ...original, stretches: [ramp, lip, { ...floor, width: 38 }], traps: old.map((x, i) => ({ ...x, lat: way * wide * [0, 7.5, 13.5, 7, -2][i] })) };
}

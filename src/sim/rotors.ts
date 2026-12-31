// Aspas: low arms going round, to jump. By its seed: the original; almost a whole turn round one huge hub, whose arms sweep the road as a clock's hands; or rows of them turning together as gears, by the sides and in the middle.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import { BANK_K } from './track.ts';

export const ROTORS = 'Aspas';
export const SPINS = ['original', 'reloj', 'engranes'] as const;
/** Which of them a seed gives. */
export const spinKind = (seed: number): (typeof SPINS)[number] => SPINS[Math.floor(seeded(seedOf(seed, 'kind'))() * SPINS.length)];

const RAD = Math.PI / 180;
/** The clock: m to its turn, how far round it goes, degrees, its radius, and m out of it, steep enough to pass under where it came in; how far short of the ends of the turn its hands begin to rise, degrees; how many (any closer together, there is no time to land between two) how fast they go, rad/s, and how far each gets ahead or behind, rad: from half as fast to twice. */
const CLOCK = { lead: 55, turn: 264, r: 70, out: 130, rises: 22, width: 15, n: 8, speed: [0.17, 0.21], sway: 0.08 };
/** The gears: rows, m to the first and from one to the next, and across the road; and rad/s of each row, in any order. */
const GEARS = { n: 5, first: 48, every: 50, width: 22, speeds: [1.2, 1.5, 1.8, 2.1, 2.4] };
/** The two kinds of row, one after the other: two side by side, open now and then between them; and a big one in the middle with a small one, quicker, by each wall. `way` = how fast each goes round, × the row's: no two alike. */
const PAIR = [{ lat: -5.6, arm: 5.2, way: 1 }, { lat: 5.6, arm: 5.2, way: -0.7 }];
const TRIO = [{ lat: 0, arm: 6, way: 0.8 }, { lat: -8.6, arm: 2.2, way: -1.3 }, { lat: 8.6, arm: 2.2, way: -2 }];

/** Aspas by its seed. */
export function spins(original: Piece, seed: number): Piece {
  const kind = spinKind(seed), luck = parts(seed)('mood'), way = luck.side(), [road] = original.stretches;
  if (kind === 'original') return original;
  if (kind === 'reloj') {
    const { lead, turn, r, out, rises, width, n, speed, sway } = CLOCK, long = Math.round(turn * RAD * r), goes = luck.between(speed[0], speed[1]);
    return {
      ...original,
      stretches: [{ ...road, len: lead }, { len: long, turn: way * turn, slope: 0, width, wall: road.wall }, { len: out, slope: -16, width, wall: road.wall }],
      strips: [0.06, 0.52].map((k) => ({ in: ROTORS, at: Math.round(lead + long * k), len: 14, width: 5, kind: 'boost' as const })),
      traps: Array.from({ length: n }, (_, k) => ({ in: ROTORS, at: lead + Math.round(long / 2), lat: (way * r) / Math.cos((turn / long) * BANK_K * RAD) /* (down along the bank of the road) */, kind: 'hand' as const, half: width / 2 - 0.9, sweep: (turn / 2 - rises) * RAD, rises: rises * RAD, along: long / 2, speed: goes, sway, phase: (2 * Math.PI * k) / n, hub: !k })),
    };
  }
  const { n, first, every, width } = GEARS, speeds = luck.shuffled(GEARS.speeds);
  return {
    ...original,
    stretches: [{ ...road, len: first + every * n, width }],
    // (well after each row: any closer, a knock would seem to speed you up; and each on the way into the next row's arms)
    strips: Array.from({ length: n }, (_, i) => ({ in: ROTORS, at: first + i * every + 24, len: 14, width: 4.5, lat: i % 2 ? way * 5.6 * (i % 4 === 1 ? 1 : -1) : 0, kind: 'boost' as const })),
    // each row of a kind goes the other way round from the last of its kind
    traps: Array.from({ length: n }, (_, i) => (i % 2 ? TRIO : PAIR).map((x, k) => ({ in: ROTORS, at: first + i * every, lat: x.lat, kind: 'spinner' as const, arm: x.arm, speed: x.way * speeds[i] * way * (i % 4 < 2 ? 1 : -1), phase: i + (k * Math.PI) / 2 }))).flat(),
  };
}

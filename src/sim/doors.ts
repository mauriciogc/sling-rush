// Puertas: doors that slide open and shut by themselves; a shut one throws you back. By its seed: the original; or la que corre, five abreast, and the gap running across them.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Placed, TrapIn } from './track.ts';

export const DOORS = 'Puertas';
export const GATES = ['original', 'corre'] as const;
/** Which of them a seed gives. */
export const gateKind = (seed: number): (typeof GATES)[number] => GATES[Math.floor(seeded(seedOf(seed, 'kind'))() * GATES.length)];

/** A row of `n` doors, 2 `half` wide each, `apart` m from one middle to the next, opening one after another, `beat` periods from each to the next (> 0: running to the right). Their leaves go into the fat posts between them, `half` wide; too tall to jump, and they hide what comes next. */
const row = (n: number, half: number, apart: number, at: number, period: number, open: number, beat: number, phase: number): Placed<TrapIn>[] => {
  const mid = (n - 1) / 2;
  return [
    ...Array.from({ length: n }, (_, i): Placed<TrapIn> => ({ in: DOORS, at, lat: (i - mid) * apart, kind: 'door', half, tall: 6, period, open, phase: -(i - mid) * beat + phase })),
    ...Array.from({ length: n - 1 }, (_, i): Placed<TrapIn> => ({ in: DOORS, at, lat: (i - mid + 0.5) * apart, kind: 'pin', r: half / 2, tall: 6.2 })),
  ];
};
/** The original: three abreast, ever fewer open at once. */
export const doorRows = (): Placed<TrapIn>[] => ([[0.6, 2.6, 1], [0.5, 2.4, 1], [0.5, 2.4, -1], [0.4, 2.1, 1]] as const).flatMap(([open, period, way], i) => row(3, 2.45, 7.35, 48 + i * 50, period, open, way / 3, i * 0.3));

/** La que corre: the floor opens out to `wide`, five doors across it, the gap two of them make, one opening as the other shuts, running over to one side and in again by the other; each row the other way from the one before. (With only one of the five open it was a wall: even who chased it well hit more than one a row.) */
const RUN = { opens: 44, wide: 30.8, lead: 68, after: 16, closes: 44 };
const SLOW = { n: 3, apart: 60, period: 4.2, open: 0.4 }, QUICK = { n: 4, apart: 56, period: 3.6, open: 0.37 };
function runner(original: Piece, seed: number): Piece {
  const luck = parts(seed), { n, apart, period, open } = luck('mood').rnd() < 0.5 ? SLOW : QUICK, beat = luck('beat'), way = beat.side(), [floor] = original.stretches, long = RUN.lead + (n - 1) * apart + RUN.after - RUN.opens;
  const { name: _, ...on } = floor;
  return {
    ...original,
    stretches: [{ ...floor, len: RUN.opens, to: RUN.wide }, { ...on, len: long, width: RUN.wide }, { ...on, len: RUN.closes, width: RUN.wide, to: floor.width }],
    traps: Array.from({ length: n }, (_, i) => row(5, 2.2, 6.6, RUN.lead + i * apart, period, open, (way * (i % 2 ? -1 : 1)) / 5, beat.rnd())).flat(),
  };
}

/** Puertas by its seed. */
export function gates(original: Piece, seed: number): Piece {
  const kind = gateKind(seed);
  return kind === 'original' ? original : runner(original, seed);
}

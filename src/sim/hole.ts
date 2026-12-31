// The black hole, what joins Velocidad to another biome: the road breaks off, you fly straight into it, drawn in ever faster, and out of its far end into a world that wasn't there. Drawn in src/game/hole.ts.
import { biomeOf } from './biomes.ts';
import type { Piece } from './pieces.ts';
import type { Sample, Stretch } from './track.ts';

/** m: clear road to its edge; the flight to it, and through it; half as wide, and up and down, as you can fly; how much lower than the road its sky starts (the road comes in about its middle). Degrees: how steep the flight ends, and how it fires you. */
const HOLE = { run: 40, flight: 190, through: 84, half: 10, drop: 9, down: -17, up: 5 };
/** m: how wide its mouth is, from its middle, and its far end; and the whole of the black, from its middle. */
export const MOUTH = { r: 26, end: 19, black: 60 };
/** × top speed it draws you at, besides your own, at its mouth; hardly any at first, and then all at once. */
export const PULL = 0.85;
/** The road you come down on, of the world it leads to: a cliff below the way out, as after a well. (And after an upfall.) */
export const LAND = { drop: 14, len: 270, wide: 28, to: 22, boost: { at: 240, len: 20, width: 12 } };

/** Whether one may stand between those two sections: only out of Velocidad, and always into another biome. */
export const holed = (from: string, to: string): boolean => biomeOf(from) === 'Velocidad' && biomeOf(to) !== biomeOf(from);

/** A section with one after it. */
export function swallowed(p: Piece): Piece {
  const { run, flight, through, half, drop, down, up } = HOLE, last = p.stretches[p.stretches.length - 1], slope = Math.max(-12, Math.min(-4, last.bend ?? last.slope)), wide = { width: half * 2, sky: half };
  const more: Stretch[] = [
    { len: run, slope, width: last.to ?? last.width, to: 22, wall: 1.2 },
    { len: flight, drop, slope, bend: down, ...wide, suck: [0, 1] },
    { len: through, slope: down, bend: up, ...wide, suck: [1, 1], shaft: MOUTH.r, shaftTo: MOUTH.end },
    { len: LAND.len, drop: LAND.drop, slope: -10, width: LAND.wide, to: LAND.to, wall: 2.2, leap: true },
  ];
  const out = [...p.stretches, ...more.slice(0, 3)].reduce((n, x) => n + x.len, 0);
  return { ...p, stretches: [...p.stretches, ...more], strips: [...p.strips, { in: p.name, kind: 'boost', ...LAND.boost, at: out + LAND.boost.at }] };
}

/** Where a course has its hole: the metre of its mouth, and the first one out of it; null = it has none. */
export function holeOf(S: Sample[]): { mouth: number; out: number } | null {
  const mouth = S.findIndex((f) => f.suck && f.shaft);
  return mouth < 0 ? null : { mouth, out: S.findIndex((f, s) => s > mouth && !f.shaft) };
}

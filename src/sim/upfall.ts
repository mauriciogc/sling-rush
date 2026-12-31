// The upside-down waterfall, what joins Los Rápidos to another biome: the river comes to a wall of rock and its water goes up it, and you with it, ever faster. The way out is a seed inside the seed: shot off over the top (cresta), in through the curtain of water and out behind the mountain (cueva), or off the top and into a giant fish, which spits you out further on (pez). Drawn in src/game/upfall.ts, and the fish in src/game/fish.ts.
import { biomeOf } from './biomes.ts';
import { LAND } from './hole.ts';
import type { Piece } from './pieces.ts';
import { parts } from './seed.ts';
import type { Sample, Stretch } from './track.ts';

/** m: the river to its foot (deep from so far in), how wide and how deep; the bend up, how high it goes, and degrees, how steep. */
const RISE = { shoal: 26, run: 44, wide: 22, deep: 1.8, foot: 58, high: 125, steep: 82 };
/** Over the top: the bend you are thrown off by, down to `flat` degrees, and the flight over the mountain, ending at `down`. */
const CREST = { bend: 62, flat: 20, flight: 165, down: -30 };
/** Through the curtain: the bend in, and the way through the rock; half as wide, and up and down, as you can fly in it, how far from its middle its rock is, and how it slopes, degrees; and how hard the water still takes you, 0..1. */
const CAVE = { bend: 46, through: 105, half: 7, sky: 5, rock: 12, down: -8, still: 0.65 };
/** × top speed the water takes you at, besides your own, where it goes straight up. */
export const LIFT = 0.95;
/** m from its middle the mountain takes, and from the line down: nothing else of the course goes through it. */
export const MOUNTAIN = { half: 76, low: 110 };

/** m under the flight the fish comes from, and falls to. */
export const FISH_LOW = 95;

export const FALLS = ['cresta', 'cueva', 'pez'] as const;
export type Over = (typeof FALLS)[number];
/** Which way out: a seed inside the seed, whatever the section. */
export const fallOut = (seed: number): Over => FALLS[Math.floor(parts(seed)('upfall').rnd() * FALLS.length)];
/** Whether one may stand between those two sections: only out of Los Rápidos, and always into another biome. */
export const rises = (from: string, to: string): boolean => biomeOf(from) === 'Los Rápidos' && biomeOf(to) !== biomeOf(from);

/** A section with one after it. */
export function lifted(p: Piece, by: Over): Piece {
  const { shoal, run, wide, deep, foot, high, steep } = RISE, last = p.stretches[p.stretches.length - 1], slope = Math.max(-10, Math.min(-5, last.bend ?? last.slope)), wall = 3.2;
  const face = { width: wide, sky: 1, water: deep }, inside = { width: CAVE.half * 2, sky: CAVE.sky, shaft: CAVE.rock, rise: [CAVE.still, CAVE.still] as [number, number] };
  const more: Stretch[] = [
    { len: shoal, slope, width: last.to ?? last.width, to: wide, wall, water: 0, waterTo: deep },
    { len: run, slope, width: wide, wall, water: deep },
    { ...face, len: foot, slope, bend: steep, rise: [0.3, 1] },
    { ...face, len: high, slope: steep, rise: [1, 1] },
    ...(by !== 'cueva'
      ? [{ len: CREST.bend, slope: steep, bend: CREST.flat, width: 20, sky: 10 }, { len: CREST.flight, slope: CREST.flat, bend: CREST.down, width: 20, sky: 10, ...(by === 'pez' ? { fish: true } : {}) }]
      : [{ ...inside, len: CAVE.bend, slope: steep, bend: 0 }, { ...inside, len: CAVE.through, slope: 0, bend: CAVE.down }]),
    { len: LAND.len, drop: LAND.drop, slope: -10, width: LAND.wide, to: LAND.to, wall: 2.2, leap: true },
  ];
  const sum = (a: Stretch[]) => a.reduce((n, x) => n + x.len, 0), from = sum(p.stretches), out = from + sum(more.slice(0, -1)), top = from + shoal + run + foot + high;
  return {
    ...p, stretches: [...p.stretches, ...more],
    strips: [...p.strips, { in: p.name, kind: 'boost', ...LAND.boost, at: out + LAND.boost.at }],
    streaks: [...(p.streaks ?? []), { in: p.name, at: 0, half: 8.5, path: [[from + shoal - 8, 0], [top + 20, 0]] }], // (dark, quick water, from the river up)
  };
}

/** Where a course has it: the metre its water starts to bend up, the first past the top of it, and the first one out, in the other world; `cave` = it goes in behind the water; `fish` = one swallows you on the way. null = it has none. */
export function upfallOf(S: Sample[]): { foot: number; top: number; out: number; cave: boolean; fish: boolean } | null {
  const foot = S.findIndex((f) => f.rise);
  if (foot < 0) return null;
  const top = S.findIndex((f, s) => s > foot && !f.deep);
  return { foot, top, out: S.findIndex((f, s) => s > top && f.leap), cave: !!S[top].shaft, fish: S.some((f) => f.fish) };
}

// A well of the fortress, to join two parts: the road ends all at once and you fall down a round tower. What throws you out of it again is a seed inside the seed: its tube turns up, lined with turbo rings (air); or there is water at its foot, and a tube of it (water); or you come down on a road in there, of green arrows, and off its ramp (arrows)
import type { Piece } from './pieces.ts';
import { parts } from './seed.ts';
import type { Course, Placed, Stretch, TrapIn } from './track.ts';

/** m: how much lower than the road the sky in it starts (so the road comes in about its middle); half as wide, and up and down, as you can fly in it, and its stone, a little further out; its tip over the edge, and what is left of it below the straight part. */
const WELL = { drop: 9, half: 10, sky: 10, stone: 14.5, tip: 45, foot: 35, steep: -82 };
/** Dry: the tube it narrows into (what you can fly in fits in its rings: nobody misses one), its turn up, the last of it, straight, and how steep it fires you, degrees; and its rings, as big as that, from so many m into the turn on, one every so many. */
const DRY = { half: 7, sky: 5, stone: 10.5, turn: 130, last: 30, up: 16, ring: 7.2, from: 50, every: 26 };
/** Wet: the tube's radius, its way down, its turn up, the last of it, straight, and how steep it throws you, degrees. */
const WET = { r: 8, down: 25, turn: 95, last: 28, up: 14 };
/** Arrows: m the fall takes at least (its sky has to come down to the floor), the bend that turns it into speed, the ramp up, and its lip; how steep, degrees, at the foot of the bend and off the ramp; and its boosts: from so many m into the bend on, one every so many. */
const GREEN = { fall: 112, bend: 125, ramp: 60, lip: 14, low: -6, up: 7, from: 72, every: 32, n: 4, len: 18, width: 10, wall: 2.2 };
/** The road you come down on, m. It lies so much lower than the way out (a cliff to the course, 14 or more), or you would go on counting as inside, and be sped up, a while after you are out; by water you fly less, and there is no boost at its end. */
const LAND = { drop: 14, far: 230, wet: 170, wide: 28, to: 22, boost: { at: 200, len: 20, width: 12 } };
const RUN = 24; // m of clear road between the end of a section and the edge

/** What a seed's section calls the variant that ends down one. */
export const WELL_KIND = 'pozo';
export const WELLS = ['aire', 'agua', 'flechas'] as const;
export type Out = (typeof WELLS)[number];
/** What throws you out: a seed inside the seed, whatever the section. */
export const wellOut = (seed: number): Out => WELLS[Math.floor(parts(seed)('out').rnd() * WELLS.length)];

export interface Well { stretches: Stretch[]; traps: (section: string, at: number) => Placed<TrapIn>[]; strips: (section: string, at: number) => Course['strips'] }

/** From the edge of the road to the end of the one you land on (`slope`, its degrees). `down` = m straight down. */
export function well(down: number, by: Out, slope = -10): Well {
  const { drop, half, sky, stone, tip, foot, steep } = WELL, wide = { width: half * 2, sky, shaft: stone };
  const stretches: Stretch[] = [{ len: tip, drop, slope: -15, bend: steep, ...wide }];
  if (by === 'flechas') {
    const road = { width: half * 2, wall: GREEN.wall, shaft: stone };
    stretches.push({ len: Math.max(GREEN.fall, down + foot), slope: steep, ...wide }, { len: GREEN.bend, slope: steep, bend: GREEN.low, ...road }, { len: GREEN.ramp, slope: GREEN.low, bend: GREEN.up, ...road }, { len: GREEN.lip, slope: GREEN.up, ...road });
  } else stretches.push({ len: down, slope: steep, ...wide });
  if (by === 'agua') {
    const { r } = WET, tube = { width: r * 2, flume: r };
    stretches.push({ len: foot, slope: steep, ...wide, to: r * 1.3 }, { len: WET.down, slope: steep, sky: r, ...tube }, { len: WET.turn, slope: steep, bend: WET.up, sky: r, ...tube }, { len: WET.last, slope: WET.up, ...tube });
  } else if (by === 'aire') {
    const tube = { width: DRY.half * 2, sky: DRY.sky, shaft: DRY.stone };
    stretches.push({ len: foot, slope: steep, ...wide, to: DRY.half * 2, shaftTo: DRY.stone }, { len: DRY.turn, slope: steep, bend: DRY.up, ...tube }, { len: DRY.last, slope: DRY.up, ...tube });
  }
  const turn = tip + (by === 'flechas' ? stretches[1].len : down + foot), out = stretches.reduce((n, x) => n + x.len, 0);
  stretches.push({ len: by === 'agua' ? LAND.wet : LAND.far, drop: LAND.drop, slope, width: LAND.wide, to: LAND.to, wall: 2.2, leap: true });
  return {
    stretches,
    traps: (section, at) => (by !== 'aire' ? [] : Array.from({ length: Math.ceil((out - turn - DRY.from) / DRY.every) }, (_, k) => ({ in: section, at: at + turn + DRY.from + k * DRY.every, kind: 'ring', r: DRY.ring, up: 0 }))),
    strips: (section, at) => [
      ...(by === 'flechas' ? Array.from({ length: GREEN.n }, (_, k) => ({ in: section, at: at + turn + GREEN.from + k * GREEN.every, len: GREEN.len, width: GREEN.width, kind: 'boost' as const })) : []),
      ...(by === 'agua' ? [] : [{ in: section, kind: 'boost' as const, ...LAND.boost, at: at + out + LAND.boost.at }]),
    ],
  };
}

/** The sections of the fortress: any of them may end down one, to join it to whatever is next. */
export const FORTRESS = ['Pinball', 'Plataformas', 'Colores', 'Ola', 'Prensas', 'Puertas', 'Cañones', 'Cornisa', 'El Asedio'];
/** A section with a well after it. */
export function bridged(p: Piece, by: Out, down = 70): Piece {
  const last = p.stretches[p.stretches.length - 1], edge = p.stretches.reduce((n, x) => n + x.len, 0) + RUN, pit = well(down, by);
  return { ...p, stretches: [...p.stretches, { len: RUN, slope: last.slope, width: last.to ?? last.width, wall: last.wall }, ...pit.stretches], traps: [...p.traps, ...pit.traps(p.name, edge)], strips: [...p.strips, ...pit.strips(p.name, edge)] };
}

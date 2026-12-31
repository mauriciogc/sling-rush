// Salida: where the eight set off. Always the same trick, a road that dips out of sight just ahead of the grid: you never see all that is coming. By its seed: the original;
// a giant slingshot (resortera): all eight squeezed in its pouch, pulled back tug by tug, and off they fly; a gumball machine that blows them out of its globe (maquina, globe.ts); or a grid at the very edge of a cliff (clavado).
import { GLOBE } from './globe.ts';
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { TrapIn } from './track.ts';

export const START = 'Salida';
export const STARTS = ['original', 'resortera', 'maquina', 'clavado'] as const;
/** Which of them a seed gives. */
export const startKind = (seed: number): (typeof STARTS)[number] => STARTS[Math.floor(seeded(seedOf(seed, 'kind'))() * STARTS.length)];

type Sling = Extract<TrapIn, { kind: 'sling' }>;

/** The slingshot. m its pouch hangs behind the fork before anybody pulls; the three tugs, one with each number of the countdown: s before the start, and the share of the way back it is by then; s each takes, and how far past it goes (share);
 * m it trembles, held back; how much higher the pouch is as it lets go, m; how steeply they fly off, rad; × top speed they land with; and m aside a second they can choose in the air. */
export const SLING = { slack: 5, tugs: [[2.75, 0.36], [1.8, 0.7], [0.85, 1]], takes: 0.5, past: 0.1, trembles: 0.05, lift: 1.5, pitch: 0.34, speed: 1.3, aims: 8 };
/** After it lets go: m the empty pouch goes on, how fast that dies away, 1/s, and how quick it swings, rad/s. */
const SWING = { by: 6.5, dies: 2.6, quick: 13 };
/** Where each sits in the pouch, squeezed together: m to the right, ahead of the last ones, and up, by slot: heaped, out to both sides, one on top; the player at the very tip, where the camera is, and the pouch narrowing to them. And how thin they are squeezed (share). */
export const SEATS: [number, number, number][] = [[0, 0, 0], [-0.95, 0.5, 0], [0.95, 0.5, 0], [-1.45, 1.4, 0], [1.45, 1.4, 0], [-0.74, 2, 0.1], [0, 1.12, 0.42], [0.74, 2, 0.1]];
export const SQUEEZE = 0.8;
/** m further on each lands, so that nobody comes down on anybody: those ahead, ahead. */
export const LANDS = [0, 2.6, 1.3, 5.2, 3.9, 6.5, 9.1, 7.8];

/** s it takes to throw them, from as far back as it goes to its fork: as a spring, so quick at the end as they fly on. */
export const throws = (d: Sling): number => (Math.PI / 2) * (d.back / (d.range / d.time));
/** m the pouch is behind the fork at that moment of the race clock; how far through the throw it is, 0..1; and how taut it is, 0..1. */
export function stretched(d: Sling, time: number): { back: number; gone: number; taut: number } {
  if (time < 0) {
    let way = 0;
    SLING.tugs.forEach(([from, to], i) => {
      const k = Math.max(0, Math.min(1, (time + from) / SLING.takes)), was = i ? SLING.tugs[i - 1][1] : 0;
      // (a tug: a little too far, and it gives)
      way += (to - was) * (1 - (1 - k) ** 3 + SLING.past * Math.sin(k * Math.PI) * k * 2);
    });
    return { back: SLING.slack + (d.back - SLING.slack) * way + SLING.trembles * way ** 3 * Math.sin(time * 71), gone: 0, taut: way };
  }
  const k = time / throws(d);
  if (k < 1) return { back: d.back * Math.cos((k * Math.PI) / 2), gone: k, taut: Math.cos((k * Math.PI) / 2) };
  const since = time - throws(d), dies = Math.exp(-SWING.dies * since);
  return { back: -SWING.by * dies * Math.sin(SWING.quick * since), gone: 1, taut: 0 };
}

/** Resortera: where its fork stands and how far back its pouch goes, m; how far and how long they fly; and the road, m: a little up to the edge, so that it hides the rest from wherever the pouch is, over it, down, and on. */
const SHOT = { at: 22, back: 17.5, range: [98, 108], time: 1.85, flat: 14, edge: 34, down: 96, after: 34, level: 4, steep: -26, calm: -13 };
function slung(original: Piece, seed: number): Piece {
  const { between, side } = parts(seed)('band'), range = Math.round(between(SHOT.range[0], SHOT.range[1]));
  return {
    ...original,
    stretches: [
      { name: START, len: SHOT.flat, slope: SHOT.level, width: 13 },
      { len: SHOT.edge, slope: SHOT.level, bend: SHOT.steep, width: 13 },
      { len: SHOT.down, slope: SHOT.steep, width: 13, to: 15 },
      { len: SHOT.after, slope: SHOT.calm, width: 15, to: 13 },
    ],
    traps: [{ in: START, at: SHOT.at, kind: 'sling', back: SHOT.back, range, time: SHOT.time }],
    // (where they come down, to one side: worth choosing in the air)
    strips: [{ in: START, at: SHOT.at + range - 3, len: 26, width: 5, lat: 3.6 * side(), kind: 'boost' }],
  };
}

/** Máquina: where the middle of its globe is, how far and how long they fly from it, m and s; and the road, m: none under the globe nor for a while after, going down meanwhile, so that its floor hides where the road begins. */
const GUM = { at: 14, range: [98, 108], time: 1.85, under: 27, gap: 38, down: 78, after: 34, steep: -25, calm: -13 };
function blown(original: Piece, seed: number): Piece {
  const { between, side } = parts(seed)('globe'), range = Math.round(between(GUM.range[0], GUM.range[1]));
  return {
    ...original,
    stretches: [
      { name: START, len: GUM.under, slope: 0, width: 13, gap: true },
      { len: GUM.gap, slope: 0, bend: GUM.steep, width: 13, to: 15, gap: true },
      { len: GUM.down, slope: GUM.steep, width: 15 },
      { len: GUM.after, slope: GUM.calm, width: 15, to: 13 },
    ],
    traps: [{ in: START, at: GUM.at, kind: 'globe', range, time: GUM.time }],
    strips: [{ in: START, at: Math.round(GUM.at + GLOBE.door) + range - 3, len: 26, width: 5, lat: 3.6 * side(), kind: 'boost' }],
  };
}

/** Clavado: m of grid, of the brink, of the cliff (at least and at most), of its round bottom, and of road after it, with a boost from wall to wall; how steep, °, the grid too: it rolls off by itself; and × top speed the fall takes you to. */
const PLUNGE = { level: -5, grid: 12, edge: 24, drop: [62, 84], bottom: 62, after: 24, steep: [52, 58], calm: 9, boost: 16, rush: 1.7 };
function plunge(original: Piece, seed: number): Piece {
  const { between } = parts(seed)('drop'), steep = -between(PLUNGE.steep[0], PLUNGE.steep[1]), drop = Math.round(between(PLUNGE.drop[0], PLUNGE.drop[1]));
  return {
    ...original,
    stretches: [
      { name: START, len: PLUNGE.grid, slope: PLUNGE.level, width: 13 },
      { len: PLUNGE.edge, slope: PLUNGE.level, bend: steep, width: 13 },
      { len: drop, slope: steep, width: 13, rush: PLUNGE.rush },
      { len: PLUNGE.bottom, slope: steep, bend: -PLUNGE.calm, width: 13, rush: PLUNGE.rush },
      { len: PLUNGE.after, slope: -PLUNGE.calm, width: 13 },
    ],
    strips: [{ in: START, at: PLUNGE.grid + PLUNGE.edge + drop + PLUNGE.bottom, len: PLUNGE.boost, width: 13, kind: 'boost' }],
  };
}

/** Salida by its seed. */
export function starts(original: Piece, seed: number): Piece {
  const make = { original: (p: Piece) => p, resortera: slung, maquina: blown, clavado: plunge }[startKind(seed)];
  return make(original, seed);
}

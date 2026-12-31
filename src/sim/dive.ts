// Salto al vacío by its seed: the way in off the ramp and the curve that turns the fall into speed are always the original's; what changes is the fall. Short, with its sails one on top of another; or round and round, as down a spiral stair; or wall to wall, with one slit to go through; or two falls, and a tube of water from one to the other.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Stretch } from './track.ts';

export const DIVE = 'Salto al vacío';
export const DIVES = ['original', 'clavado', 'remolino', 'rendijas', 'doble caída'] as const;
/** Which of them a seed gives. */
export const diveKind = (seed: number): (typeof DIVES)[number] => DIVES[Math.floor(seeded(seedOf(seed, 'kind'))() * DIVES.length)];

const HALF = 17, SKY = 13; // m of sky to each side, and up and down, as the original's
const RAMP = 80, TIP = 100, CURVE = 130, FIRST = 20; // m: the way in; the sky tipping over; the curve at the foot; and from where it falls straight down to the first sail
/** Between two falls, a short clean tube of water straight down (user): the sky narrows into it, in you go with a splash, and out into the next fall; m to its first sail from there. */
const TUBE = { r: 8, len: 60, mouth: 90, first: 70 };
type Sail = { lat: number; up: number; hx: number; hy: number };
/** A fall: what there is every so many metres (never under 45: there would be no time to go across), and m clear after the last (before the curve, or the mouth of the tube). */
interface Fall { every: number; rows: Sail[][]; clear: number }

/** From one side to another, or up to another: never more than 17.5 m of sail to slide off, or it holds you up over a second. */
const across = (from: number, to: number): Sail => ({ lat: (from + to) / 2, up: 0, hx: (to - from) / 2, hy: SKY }), tall = (from: number, to: number): Sail => ({ lat: 0, up: (from + to) / 2, hx: HALF, hy: (to - from) / 2 });
const wild = (seed: number): boolean => parts(seed)('mood').rnd() < 0.5;
/** Its sails further apart, and always round the same way. */
export const diveCalm = (seed: number): boolean => !wild(seed);

/** Half the sky shut, and the next one a quarter of a turn on: always round the same way; wild, half way down it turns back. */
function whirl(seed: number, n: number, every: number, clear: number): Fall {
  const { side, rnd } = parts(seed)('whirl'), way = side(), start = Math.floor(rnd() * 4), back = wild(seed) ? Math.ceil(n / 2) : n, past = 1.5; // (m past the middle: staying there isn't enough)
  const shut = [() => across(-HALF, past), () => tall(-SKY, past), () => across(-past, HALF), () => tall(-past, SKY)];
  return { every, clear, rows: Array.from({ length: n }, (_, k) => [shut[(((start + way * (k < back ? k : 2 * back - 2 - k)) % 4) + 4) % 4]()]) };
}

/** Wall to wall but for a slit, now upright, now level, and never where the last one was. */
function slits(seed: number, n: number, every: number, clear: number): Fall {
  const { side, between } = parts(seed)('slits'), first = side(), a = side(), b = side(), wide = wild(seed) ? 4.6 : 5.2; // (half of it)
  return {
    every, clear,
    rows: Array.from({ length: n }, (_, k) => {
      const upright = k % 2 === (first > 0 ? 0 : 1), on = (upright ? a : b) * (Math.floor(k / 2) % 2 ? -1 : 1) * between(3.6, 5), gap = [on - wide, on + wide];
      return upright ? [across(-HALF, gap[0]), across(gap[1], HALF)] : [tall(-SKY, gap[0]), tall(gap[1], SKY)];
    }),
  };
}

/** Short, one after another: one side, the other, above, below, the middle; never the same twice running. */
function plunge(seed: number): Fall {
  const { rnd, shuffled } = parts(seed)('plunge'), n = wild(seed) ? 5 : 4;
  const all = shuffled<Sail[]>([[across(-HALF, 1)], [across(-1, HALF)], [tall(-SKY, 1)], [tall(-1, SKY)], rnd() < 0.5 ? [{ lat: 0, up: 0, hx: 7, hy: 7 }] : [across(-HALF, -5), across(5, HALF)]]);
  return { every: 46, clear: 80, rows: all.slice(0, n) };
}

function falls(seed: number): Fall[] {
  const w = wild(seed);
  switch (diveKind(seed)) {
    case 'clavado': return [plunge(seed)];
    case 'remolino': return [w ? whirl(seed, 9, 52, 130) : whirl(seed, 8, 60, 130)];
    case 'rendijas': return [w ? slits(seed, 8, 54, 130) : slits(seed, 6, 66, 130)];
    default: return w ? [whirl(seed, 8, 52, 4), slits(seed, 7, 54, 120)] : [whirl(seed, 6, 60, 4), slits(seed, 5, 66, 120)];
  }
}

/** Salto al vacío by its seed. */
export function dives(original: Piece, seed: number): Piece {
  if (diveKind(seed) === 'original') return original;
  const [into, ramp, tip, straight, curve, out] = original.stretches, stretches: Stretch[] = [into, ramp], traps: Piece['traps'] = [], strips = original.strips.slice(0, 1);
  let at = RAMP;
  stretches.push(tip);
  at += TIP;
  for (const [i, { every, rows, clear }] of falls(seed).entries()) {
    if (i) {
      stretches.push({ ...straight, len: TUBE.mouth, to: TUBE.r * 1.3 }, { ...straight, len: TUBE.len, width: TUBE.r * 2, sky: TUBE.r, flume: TUBE.r });
      at += TUBE.mouth + TUBE.len;
    }
    const first = i ? TUBE.first : FIRST, len = first + (rows.length - 1) * every + clear;
    stretches.push({ ...straight, len });
    for (const [k, row] of rows.entries()) for (const sail of row) traps.push({ in: DIVE, at: at + first + k * every, kind: 'slab', ...sail });
    at += len;
  }
  stretches.push(curve);
  at += CURVE;
  // (what comes after the curve, as the original's)
  const later = at - original.stretches.slice(0, -1).reduce((n, x) => n + x.len, 0);
  return {
    ...original,
    stretches: [...stretches, out],
    strips: [...strips, ...original.strips.slice(1).map((x) => ({ ...x, at: x.at + later }))],
    traps: [...traps, ...original.traps.filter((x) => x.kind !== 'slab').map((x) => ({ ...x, at: x.at + later }))],
  };
}

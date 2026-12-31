// Río bravo by its seed: the way in, the waterfall and its pool are always the original's; what changes is the river before it. Its dark water zigzags, or it closes and opens again, or goes right round, with rings to swing by, or all of that in one.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Stretch } from './track.ts';

export const RIVER = 'Río bravo';
export const RAPIDS = ['original', 'zigzag', 'vueltas y rápidos', 'rápidos', 'vueltas'] as const;
/** Which of them a seed gives. */
export const rapidKind = (seed: number): (typeof RAPIDS)[number] => RAPIDS[Math.floor(seeded(seedOf(seed, 'kind'))() * RAPIDS.length)];

const WATER = 60, GORGE = 390; // m to where the water begins, and to the gorge before the waterfall, in the original
/** Never two rocks, nor a rock and the bank, closer than a ball and some more, or it gets wedged between them: 2.2 m clear at least. */
const WIDE = 26, NARROW = 13; // m, as the original's
type Spot = [at: number, lat: number];
/** The river between the way in and the gorge; metres from where the water begins. */
interface Reach { stretches: Stretch[]; good: Spot[] /* the dark water all the way down */; half?: number; short: Spot[][] /* those that die out before a rock */; rocks: [at: number, lat: number, r: number][]; rings?: Spot[] }

/** The river goes nearly straight, and it is the dark water that zigzags from bank to bank: one path; or two that cross over and over, a rock in every eye between them. */
function zigzag(seed: number): Reach {
  const two = parts(seed)('mood').rnd() < 0.5, { side, between } = parts(seed)('bends'), { between: size } = parts(seed)('rocks'), n = 6, every = 54, first = side(), lead = 24, sway = side() * between(10, 16);
  const water = { slope: -9, width: 22, wall: 4, water: 2.4 }, turns = Array.from({ length: n }, (_, k) => ({ way: first * (k % 2 ? -1 : 1), mid: lead + (k + 0.5) * every })), path = (as: number): Spot[] => [[0, 0], ...turns.map(({ way, mid }): Spot => [mid, as * way * 5.8]), [lead + n * every + 30, 0]];
  return {
    stretches: [{ ...water, len: lead, width: WIDE, to: 22 }, { ...water, len: (n * every) / 2, turn: sway }, { ...water, len: (n * every) / 2, turn: -sway }, { ...water, len: 40, to: NARROW }],
    good: path(1),
    half: 3.2,
    short: two ? [path(-1)] : [],
    rocks: turns.flatMap(({ way, mid }, k): Reach['rocks'] => (two ? [[mid, size(-0.5, 0.5), size(1.5, 1.8)], ...(k % 2 ? [[mid + every / 2, way * 6.6, size(1.3, 1.5)] as [number, number, number]] : [])] : [[mid, -way * size(0.2, 1), size(1.4, 1.7)], [mid + 5, -way * size(5.8, 6.4), size(1.5, 1.8)]])),
  };
}

/** Out of the narrow into the broad and back: a group of rocks across it and one clear way between them, where the dark water goes, `gap` m to the right. */
const BASIN = { broad: 29, open: 36, close: 40 };
function basin(out: Reach, at: number, { way, turn, gap, hold, first }: { way: number; turn: number; gap: number; hold: number; first: number /* m from where it is broad to the rocks */ }, size: (a: number, b: number) => number): number {
  const { broad, open, close } = BASIN, water = { slope: -8, wall: 4, water: 2.4 }, all = open + hold + close, mid = at + open + first, part = (len: number) => (turn * len) / all;
  out.stretches.push({ ...water, len: open, turn: part(open), width: NARROW, to: broad }, { ...water, len: hold, turn: part(hold), width: broad }, { ...water, len: close, turn: part(close), slope: -9, width: broad, to: NARROW });
  out.good.push([mid - 6, gap], [mid + 10, gap], [at + all, 0]);
  out.rocks.push([mid, gap - way * 5.4, size(1.6, 1.9)], [mid + 5, gap + way * 5.4, size(1.4, 1.7)], [mid + 8, gap - way * 10.8, size(1.5, 1.8)]);
  return at + all;
}

/** Narrow and all dark, then broad, with a group of rocks: two or three times. */
function gorges(seed: number): Reach {
  const wild = parts(seed)('mood').rnd() < 0.5, { side, between } = parts(seed)('bends'), { between: size } = parts(seed)('rocks'), n = wild ? 3 : 2, side0 = side(), hold = wild ? 30 : 52, neck = 22, lead = 74;
  const water = { slope: -8, wall: 4, water: 2.4 }, out: Reach = { stretches: [{ ...water, len: 52, width: WIDE, to: NARROW }, { ...water, len: 22, slope: -12, width: NARROW }], good: [[0, 0], [lead - 8, 0]], half: 3.6, short: [], rocks: [] };
  for (let k = 0, at = lead; k < n; k++) {
    const way = side0 * (k % 2 ? -1 : 1), first = wild ? hold / 2 : 10, last = at + BASIN.open + first + 36;
    at = basin(out, at, { way, turn: way * Math.round(wild ? between(34, 46) : between(20, 30)), gap: way * between(3.6, 5.4), hold, first }, size);
    if (!wild) out.rocks.push([last, -way * 5.5, size(1.4, 1.7)]);
    if (k < n - 1) out.stretches.push({ ...water, len: neck, slope: -12, width: NARROW }), out.good.push([at + neck, 0]), (at += neck);
  }
  return out;
}

/** A whole turn, tight: m of river, and its rings by the inside bank, m from where it begins: hold on to one after another and swing round. */
const LOOP = { len: 208, wide: 22, rings: [46, 108, 170], ring: { lat: 14.5, up: 5, from: 27, out: 6, floats: true } };
/** Straight on, then right round, tight and quick, and straight on again; or two of those, the second the other way; or (`long`) those two, a gorge with its rocks, and a last one. The dark water hugs the inside; by the outer bank, where it throws whoever doesn't steer, there is some too, in pieces: longer, but not a halt. */
function loops(seed: number, long = false): Reach {
  const two = long || parts(seed)('mood').rnd() < 0.5, { side } = parts(seed)('bends'), { between } = parts(seed)('rocks'), first = side();
  const water = { slope: -9, width: LOOP.wide, wall: 4, water: 2.4 }, out: Reach & { rings: Spot[] } = { stretches: [], good: [[0, 0]], half: long ? 3.5 : 3.2, short: [], rocks: [], rings: [] };
  let at = 0;
  // (one side, the other and in to the turn, a rock where the dark water isn't)
  const straight = (len: number, way: number) => {
    out.stretches.push({ ...water, len, ...(at ? {} : { width: WIDE, to: LOOP.wide }) });
    for (const [k, on] of (len > 100 ? [0.3, 0.68] : [0.5]).entries()) {
      const lat = way * (k ? 1 : -1) * between(4.4, 5.6);
      out.good.push([at + len * on, lat]);
      out.rocks.push([at + len * on, lat - Math.sign(lat) * between(5.6, 6.4), between(1.4, 1.8)], [at + len * on + 14, -Math.sign(lat) * between(6, 6.6), between(1.3, 1.6)]);
    }
    at += len;
  };
  const turn = (way: number) => {
    out.stretches.push({ ...water, len: LOOP.len, turn: way * 360, slope: -10 });
    for (const m of [24, 104, LOOP.len - 20]) out.good.push([at + m, way * 6]);
    for (const m of LOOP.rings) out.rings.push([at + m, way * LOOP.ring.lat]);
    out.short.push([[at + 14, -way * 9.6], [at + 98, -way * 9.6]], [[at + 122, -way * 9.6], [at + LOOP.len + 6, -way * 9.6]]);
    out.rocks.push([at + 76, -way * between(1.5, 3), between(1.5, 1.8)], [at + 140, -way * between(1.5, 3), between(1.5, 1.8)]);
    at += LOOP.len;
  };
  straight(two ? 70 : 130, first), turn(first), straight(two ? 100 : 120, -first);
  if (two) turn(-first);
  if (long) {
    const way = parts(seed)('gorge').side(), neck = (len: number, to = NARROW) => (out.stretches.push({ ...water, len, slope: -12, width: NARROW, to }), (at += len));
    out.stretches.push({ ...water, len: 44, to: NARROW }), (at += 44);
    out.good.push([at, 0], [neck(24), 0]);
    at = basin(out, at, { way, turn: 0, gap: way * between(3.6, 5), hold: 30, first: 15 }, between);
    neck(18), neck(36, LOOP.wide);
    out.good.push([at - 30, 0]);
    turn(first);
  }
  out.stretches.push({ ...water, len: 50, to: NARROW });
  out.good.push([at + 40, 0]);
  return out;
}

/** Río bravo by its seed. */
export function rapids(original: Piece, seed: number): Piece {
  const kind = rapidKind(seed);
  if (kind === 'original') return original;
  const { stretches, good, half = 3, short, rocks, rings = [] } = kind === 'zigzag' ? zigzag(seed) : kind === 'rápidos' ? gorges(seed) : loops(seed, kind !== 'vueltas');
  const [into, dive, first, , , ...falls] = original.stretches, long = stretches.reduce((n, x) => n + x.len, 0), later = WATER + long - GORGE, pool = original.streaks!.at(-1)!;
  return {
    ...original,
    stretches: [into, dive, { ...stretches[0], drop: first.drop }, ...stretches.slice(1), ...falls],
    strips: original.strips.map((x) => ({ ...x, at: x.at + later })),
    traps: rocks.map(([at, lat, r]) => ({ in: RIVER, at: WATER + Math.round(at), lat, kind: 'rock', r, tall: 4 })),
    hooks: rings.map(([at, lat]) => ({ in: RIVER, at: WATER + at, ...LOOP.ring, lat })),
    streaks: [
      { in: RIVER, at: WATER, half, path: [...good, [long + 96, 0]] }, // (on over the waterfall, as the original's)
      ...short.map((path) => ({ in: RIVER, at: WATER, half: kind === 'zigzag' ? half : 2.4, path })),
      { ...pool, at: pool.at + later },
    ],
  };
}

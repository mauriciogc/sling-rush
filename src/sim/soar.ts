// Vuelo libre by its seed: the ramp in, the first ring, the last two and the landing are always the original's; what changes is the sky between them. Each ring in a hole of the rock; or a long dive from ring to ring, ever faster; or a canyon that winds and closes in.
// The rings' path is drawn first and every stone comes out of it: from ring to ring there is always room.
import { beside, bridge, stack, type Spine } from './crags.ts';
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Placed, Stretch, TrapIn } from './track.ts';

export const SOAR = 'Vuelo libre';
export const SOARS = ['original', 'ojo de aguja', 'picada', 'cañón'] as const;
/** Which of them a seed gives. */
export const soarKind = (seed: number): (typeof SOARS)[number] => SOARS[Math.floor(seeded(seedOf(seed, 'kind'))() * SOARS.length)];

/** How wild a seed is, whichever its kind: `n` rings between the first and the last two, m from one to the next, m aside or up from one to the next (never over 11: a person has to make it), m of air from their path to the rock, how many of its stones have another across from them, a gate; and degrees of its bends. */
interface Mood { n: number; every: number; step: readonly [least: number, most: number]; air: number; gates?: number; turn: readonly [least: number, most: number]; dive?: number }
const MOODS: Record<Exclude<(typeof SOARS)[number], 'original'>, Record<string, Mood>> = {
  'ojo de aguja': {
    desatada: { n: 12, every: 62, step: [8, 10.5], air: 6, turn: [38, 55] },
  },
  picada: {
    movida: { n: 11, every: 62, step: [6.5, 8.5], air: 4.6, gates: 3, turn: [14, 26], dive: -31 },
    desatada: { n: 13, every: 62, step: [8, 10], air: 4.2, gates: 6, turn: [20, 34], dive: -36 },
  },
  cañón: {
    tranquila: { n: 9, every: 54, step: [5, 7], air: 5.2, gates: 0, turn: [30, 45] },
    movida: { n: 11, every: 54, step: [6, 8.5], air: 4.6, gates: 3, turn: [45, 62] },
    desatada: { n: 13, every: 54, step: [7, 9.5], air: 4.2, gates: 6, turn: [60, 80] },
  },
};
/** Which mood a seed gives (the user kept these: only the wild one of the eyes, no calm dive). */
export function soarMood(seed: number): string {
  const kind = soarKind(seed), all = kind === 'original' ? [''] : Object.keys(MOODS[kind]);
  return all[Math.floor(seeded(seedOf(seed, 'mood'))() * all.length)];
}

const RAMP = 82, FIRST = { at: 112, lat: 0, up: 1, r: 4.6 }, LAST = [{ back: 98, up: 2 }, { back: 54, up: 0 }]; // m: where the floor ends; the original's first ring; its last two, m before the sky ends
const RING = 3.6, SKY = 10, ENDS = 170; // how big a ring; the sky up and down; m of its last stretch, that brings you down
const WALL = { r: 11, every: 19, off: 4, narrow: 25, wide: 44 }; // the canyon's pillars: how thick, m from one to the next, m past the edge of the sky (thrown wide in a bend, you go ~3 over it: there they turn you back, without a knock); and how wide the sky is where it is tightest, and out of it

type Luck = ReturnType<ReturnType<typeof parts>>;
type Ring = { at: number; lat: number; up: number };
type Trap = Placed<TrapIn>;
const crag = (at: number, spine: Spine, wall?: true): Trap => ({ in: SOAR, at: Math.round(at), kind: 'crag', spine, ...(wall && { wall }) });

/** From ring to ring, each `step` m from the last and never straight on: `half` = m to each side they may be at each metre. */
function path(luck: Luck, { n, every, step }: { n: number; every: number; step: readonly [least: number, most: number] }, half: (at: number) => number): Ring[] {
  const out: Ring[] = [];
  let last: Ring = FIRST, way = luck.rnd() * 2 * Math.PI;
  for (let i = 0; i < n; i++) {
    const at = FIRST.at + (i + 1) * every, wide = half(at);
    let best = { ...last, at }, cost = Infinity, went = way;
    for (let go = 0; go < 24; go++) {
      const a = luck.rnd() * 2 * Math.PI, far = luck.between(step[0], step[1]), lat = last.lat + Math.cos(a) * far, up = last.up + Math.sin(a) * far * 0.8;
      const over = Math.max(0, Math.abs(lat) - wide) + Math.max(0, up - 5) + Math.max(0, -5 - up) + Math.max(0, Math.cos(a - way) - 0.2) * 3 + Math.abs(Math.sin(a)) * 0.8; // (more aside than up: it is what you see best)
      if (over < cost) (cost = over), (best = { at, lat: Math.max(-wide, Math.min(wide, lat)), up: Math.max(-5, Math.min(5, up)) }), (went = a);
    }
    out.push((last = best)), (way = went);
  }
  return out;
}

/** The first of ever further places for a stone that leaves `air` m to a spot. */
function clear(make: (off: number) => Spine[], { lat, up }: { lat: number; up: number }, air: number): Spine[] {
  for (let off = 0; ; off += 0.25) {
    const spines = make(off);
    if (spines.every((x) => { const by = beside(x, lat, up); return Math.hypot(by.side, by.up) - by.r >= air; })) return spines;
  }
}

/** A rock with a hole in it, and the ring in the hole. Past its sides there is room to go round it, without the push. */
function eye(kind: (typeof EYES)[number], ring: Ring, air: number, luck: Luck): Spine[] {
  const { lat, up } = ring, r = luck.between(2.7, 3.2), post = (k: number, top: number, lean = 0) => clear((off) => [stack(lat + k * (air + off), r, top, k * lean)], ring, air), beam = (k: number) => clear((off) => [[[lat - air - r, up + k * (air + off), r], [lat + air + r, up + k * (air + off), r]]], ring, air);
  const tall = up + air + r;
  if (kind === 'arch') return clear((off) => bridge(lat, air + r + off / 2, up + air + r + off, r), ring, air);
  if (kind === 'slit') return [...post(-1, 17), ...post(1, 14)];
  if (kind === 'window') return [...post(-1, tall), ...post(1, tall), ...beam(1), ...beam(-1)];
  return clear((off) => [-1, 1].map((k): Spine => [[lat + k * (30 + off), -70, r * 1.6], [lat + k * (13 + off), up - 12, r * 1.2], [lat, up + air * 1.5 + off, r]]), ring, air); // two stones leaning on each other
}
const EYES = ['arch', 'slit', 'window', 'tent'] as const;

/** A stone halfway to a ring, where whoever goes straight on instead of over to it would go. */
function between(kind: (typeof STONES)[number], a: Ring, b: Ring, share: number, air: number, luck: Luck, twin: boolean): Trap[] {
  const on = { lat: a.lat + (b.lat - a.lat) * share, up: a.up + (b.up - a.up) * share }, k = b.lat > a.lat ? -1 : 1, r = luck.between(3, 3.7);
  const spines = kind === 'bridge' ? clear((off) => bridge(0, 33, on.up + (b.up > a.up ? -1 : 1) * (air + r + off), r), on, air) : clear((off) => [stack(on.lat + k * (air + r + off), r, 15, kind === 'lean' ? k * 40 : 0)], on, air);
  if (twin) spines.push(...clear((off) => [stack(on.lat - k * (air + r + off), r, 13)], on, air));
  return spines.map((x) => crag(a.at + (b.at - a.at) * share, x));
}
const STONES = ['stack', 'bridge', 'lean'] as const, CANYON_STONES: readonly (typeof STONES)[number][] = ['stack', 'lean']; // (no bridges between walls)

/** Vuelo libre by its seed. */
export function soars(original: Piece, seed: number): Piece {
  const kind = soarKind(seed);
  if (kind === 'original') return original;
  const mood = MOODS[kind][soarMood(seed)], part = parts(seed), stones = part('stones'), road = part('road'), old = original.stretches, landing = old[old.length - 1], canyon = kind === 'cañón';
  const last = FIRST.at + mood.n * mood.every, end = last + mood.every + LAST[0].back, width = kind === 'ojo de aguja' ? 44 : canyon ? WALL.wide : 38;
  // the sky, from the end of the ramp: level, then its bends, one to each side in turn, then down to the floor
  const flat = 110, count = canyon ? 4 : 3, room = end - RAMP - flat - ENDS, side = road.side(), stretches: Stretch[] = [old[0], old[1], { len: flat, drop: 14, slope: -3, width, sky: SKY, ...(canyon && { to: 36 }) }];
  const dive = mood.dive ?? 0, widths = canyon ? [36, 33, 30, 27, WALL.narrow] : Array<number>(count + 1).fill(width);
  let left = room, slope = -3;
  for (let i = 0; i < count; i++) {
    const len = i === count - 1 ? left : Math.round(room / count), turn = Math.round(road.between(mood.turn[0], mood.turn[1])) * side * (i % 2 ? -1 : 1), bend = dive ? (i === count - 1 ? dive * 0.8 : dive) : [-8, -4, -9, -6][i];
    stretches.push({ len, turn, slope, bend, width: widths[i], to: widths[i + 1], sky: SKY });
    left -= len, slope = bend;
  }
  stretches.push({ len: ENDS, turn: 12 * side, slope, bend: -10, width: canyon ? WALL.narrow : width, to: canyon ? 34 : 24, sky: SKY }, landing);

  const half = (at: number): number => { // (of the sky, m)
    let s = 0;
    for (const x of stretches) {
      if (at < s + x.len) return (x.width + ((x.to ?? x.width) - x.width) * ((at - s) / x.len)) / 2;
      s += x.len;
    }
    return landing.width / 2;
  };
  const rings = path(part('path'), mood, (at) => Math.min(8, half(at) - 6.5)), traps: Trap[] = [];
  const all = [FIRST, ...rings, ...LAST.map(({ back, up }) => ({ at: end - back, lat: 0, up }))];
  for (const [i, x] of all.entries()) traps.push({ in: SOAR, at: x.at, lat: x.lat, kind: 'ring', r: i ? RING : FIRST.r, up: x.up });
  // never the same stone twice running
  const kinds = <T>(some: readonly T[], n: number): T[] => { const bag = Array.from({ length: Math.ceil(n / some.length) }, () => stones.shuffled([...some])); bag.forEach((b, i) => { if (i && b[0] === bag[i - 1].at(-1)) b.push(b.shift()!); }); return bag.flat().slice(0, n); };
  const gates = new Set(stones.shuffled(rings.slice(2).map((_, i) => i + 1)).slice(0, mood.gates ?? 0)); // (never the first)
  if (kind === 'ojo de aguja') kinds(EYES, rings.length).forEach((x, i) => traps.push(...eye(x, rings[i], mood.air, stones).map((s) => crag(rings[i].at, s))));
  else kinds(canyon ? CANYON_STONES : STONES, rings.length - 1).forEach((x, i) => traps.push(...between(x, rings[i], rings[i + 1], 0.62, mood.air, stones, gates.has(i))));
  if (canyon) for (let at = RAMP + 60, n = 0; at < end - ENDS + 20; at += WALL.every, n++) for (const k of [-1, 1]) {
    const lat = k * (half(at) + WALL.off + WALL.r), top = stones.between(13, 27);
    traps.push(crag(at, [[lat + k * 8, -80, WALL.r * 1.7], [lat, -16, WALL.r], [lat, top, WALL.r]], true));
  }
  const later = end + landing.len - old.reduce((a, x) => a + x.len, 0);
  return { ...original, stretches, traps: [...traps, ...original.traps.filter((x) => x.kind === 'capsule').map((x) => ({ ...x, at: x.at + later }))] };
}

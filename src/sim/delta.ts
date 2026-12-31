// A river that opens into arms between islands, and what is in each. Written as a recipe, so a seed only has to write another one.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Placed, Stretch, TrapIn } from './track.ts';

/** An arm: how wide it is, and its rows of rocks, one letter each, first row first:
 * L, R = a rock by that side, and the quick water goes by the other; l, r = the same, but the rock stands in the quick water itself; X = one by each side, the quick water between them; - = none.
 * Only into a `quick` one does the dark water lead, from up the river; in a `mixed` one it begins inside; a `calm` one has just a short streak, well inside. */
export interface Arm { kind: 'quick' | 'mixed' | 'calm'; wide: number; rows: string }
/** From metre `at` to `at + len` the river goes in these arms, left to right, with islands `isle` m wide between them. */
export interface Fork { at: number; len: number; isle: number; arms: Arm[]; from: [number, number] /* where the dark water into its quick arm begins, the river still one: metre and lat */ }

const NOSE = { r: 2.2, back: 1.5, bow: 62, stern: 70 }; // the great rock an island begins with; how far behind it the island itself does; m it takes to widen, and to narrow
const BY = 2.6; // m left between a rock and its bank: enough to go by, never a groove to get stuck in
export const DAZE = 0.8; // s: with it a rock costs ~0.7 s, a little over 1 at most
const STREAM = { half: 2.7, swing: 0.23 }; // the quick water in an arm, and how far off its middle it goes (share of its width)

/** How wide the river has to be there. */
export const breadth = ({ arms, isle }: Fork): number => arms.reduce((a, x) => a + x.wide, isle * (arms.length - 1));

export function delta(name: string, forks: Fork[]): Required<Pick<Course, 'isles' | 'streaks'>> & { rocks: Placed<TrapIn>[] } {
  const isles: Required<Course>['isles'] = [], streaks: Required<Course>['streaks'] = [], rocks: Placed<TrapIn>[] = [];
  for (const fork of forks) {
    const { at, len, isle, arms } = fork;
    let left = -breadth(fork) / 2;
    arms.forEach(({ kind, wide, rows }, i) => {
      const mid = left + wide / 2;
      left += wide + isle;
      if (i < arms.length - 1) {
        const lat = left - isle / 2;
        rocks.push({ in: name, at, lat, kind: 'rock', r: NOSE.r, tall: 7 });
        isles.push({ in: name, at: at + NOSE.back, path: [[0, lat, 1.6], [NOSE.bow, lat, isle / 2], [len - NOSE.stern, lat, isle / 2], [len, lat, 0.7]] });
      }
      const every = (len - 58) / Math.max(1, rows.length - 1), swing = wide * STREAM.swing, way: [number, number][] = [];
      [...rows].forEach((c, k) => {
        const on = at + 38 + k * every, side = c.toUpperCase() === 'L' ? -1 : c.toUpperCase() === 'R' ? 1 : 0, r = c === 'X' ? 1.5 : 1.8 + 0.25 * (k % 3);
        way.push([on, mid - side * swing]);
        const by = c === 'X' ? [-1, 1].map((x) => x * (wide / 2 - r - BY)) : !side ? [] : c < 'a' ? [side * (wide / 2 - r - BY)] : [-side * swing];
        for (const off of by) rocks.push({ in: name, at: Math.round(on), lat: mid + off, kind: 'rock', r, tall: 4, daze: DAZE });
      });
      // (it begins well before the fork: from up the river, the dark tells which arm is the quick one)
      const path: [number, number][] = kind === 'calm' ? [[at + len * 0.28, mid - swing], [at + len * 0.45, mid + swing], [at + len * 0.62, mid - swing], [at + len * 0.8, mid]] : [...(kind === 'quick' ? [fork.from, [at - 8, mid] as [number, number]] : []), ...way, [at + len + 34, mid * 0.6]];
      streaks.push({ in: name, at: path[0][0], half: STREAM.half, path: path.map(([s, lat]) => [s - path[0][0], lat]) });
    });
  }
  return { isles, streaks, rocks };
}

export const DELTAS = ['original', 'trenza', 'abanico', 'cañadas'] as const;
/** Which of them a seed gives. */
export const deltaKind = (seed: number): (typeof DELTAS)[number] => DELTAS[Math.floor(seeded(seedOf(seed, 'kind'))() * DELTAS.length)];
/** How wild a seed is, whichever its kind: how many sharp bends (where the river is one, narrow and clear of rocks), and degrees of them; degrees of the bends its arms go round, and of each half of an S;
 * how steep; and of a quick arm: how wide it is, m from one row of rocks to the next, and how often a row is none, stands in the quick water, or has one by each side. */
const MOODS = {
  tranquila: { sharp: 0, close: [0, 0], wide: [24, 38], ess: [28, 36], slope: -8, quick: 19, every: 28, none: 0.25, inside: 0.2, both: 0 },
  movida: { sharp: 1, close: [68, 78], wide: [36, 48], ess: [40, 48], slope: -9, quick: 17.5, every: 25, none: 0.1, inside: 0.45, both: 0.12 },
  desatada: { sharp: 2, close: [82, 94], wide: [46, 58], ess: [50, 60], slope: -10, quick: 16, every: 22, none: 0, inside: 0.6, both: 0.2 },
} as const;
export const deltaMood = (seed: number) => (Object.keys(MOODS) as (keyof typeof MOODS)[])[Math.floor(seeded(seedOf(seed, 'mood'))() * 3)];

const AROUND = { before: 6, after: 14 }; // m the river is already, and still, as broad as a fork
const NECK = { wide: 32, in: 60, out: 86, quick: { in: 40, out: 64 }, radius: 74 }; // m: where the river is one between two forks; it takes to narrow into it, and to open again (`quick`: a braid, less broad; opening, only after a sharp bend, or its dark water is seen late); and the radius of a sharp bend, there
const FALL = { in: 90, lead: 119 }; // m from the last fork to the waterfall (narrowing); and before it the great dark water into it begins

type Luck = ReturnType<ReturnType<typeof parts>>;
type Mood = (typeof MOODS)[keyof typeof MOODS];
/** The rows of a quick arm: rocks mostly on one side and then the other; never two rows with one by each side together, nor the first;
 * and in the quick water only where it has just crossed over, or it would carry you straight onto the rock. */
function rapids(luck: Luck, long: number, { every, none, inside, both }: Mood): string {
  let side = luck.side(), was = 'X';
  return Array.from({ length: Math.round((long - 58) / every) + 1 }, () => {
    const roll = luck.rnd(), at = luck.rnd(), before = side;
    if (luck.rnd() < 0.7) side = -side;
    const c = roll < none && was !== '-' ? '-' : at < both && was !== 'X' ? 'X' : side < 0 ? 'L' : 'R';
    return (was = c !== 'X' && c !== '-' && was !== 'X' && side !== before && luck.rnd() < inside ? c.toLowerCase() : c);
  }).join('');
}
/** Of any other arm: `n` rocks by its sides, far apart. */
function gentle(luck: Luck, long: number, n: number): string {
  const rows = Math.max(3, Math.round((long - 58) / 48) + 1), on = new Set(luck.shuffled(Array.from({ length: rows }, (_, i) => i)).slice(0, n));
  return Array.from({ length: rows }, (_, i) => (on.has(i) ? (luck.side() < 0 ? 'L' : 'R') : '-')).join('');
}

interface Parting { len: number; isle: number; arms: Arm[]; ess: boolean }
/** `side` = where its quick arm is: at that end of them all, on the inside of the bend. */
function parting(luck: Luck, mood: Mood, side: number, len: number, isle: number, others: Arm['kind'][], ess = false): Parting {
  const arms: Arm[] = [...luck.shuffled(others).map((kind): Arm => ({ kind, wide: kind === 'mixed' ? 16 : others.length > 2 ? 16 : 19, rows: gentle(luck, len, kind === 'mixed' ? 3 : 2) })), { kind: 'quick', wide: others.length > 2 ? 16 : mood.quick, rows: rapids(luck, len, mood) }];
  return { len, isle, ess, arms: side < 0 ? arms.reverse() : arms };
}

/** El Delta by its seed: the same way in, the same waterfall and pool; and between them the river parts in another way. */
export function deltas(original: Piece, seed: number): Piece {
  const kind = deltaKind(seed);
  if (kind === 'original') return original;
  const { name, stretches: old } = original, mood = MOODS[deltaMood(seed)], part = parts(seed), water = part('water'), road = part('road'), first = road.side();
  const partings = kind === 'trenza' ? [0, 1, 2].map((i) => parting(water, mood, i % 2 ? -first : first, 150, 12, ['calm']))
    : kind === 'abanico' ? [parting(water, mood, first, 290, 7, ['mixed', 'calm', 'calm']), parting(water, mood, -first, 190, 16, ['calm'])]
    : [0, 1].map((i) => parting(water, mood, i ? -first : first, 260, 28, ['calm'], true));
  const sharp = new Set(road.shuffled(partings.map((_, i) => i)).slice(0, mood.sharp)), { wall, water: deep } = old[3], open = { wall, water: deep };
  const stretches: Stretch[] = [old[0], old[1]], forks: Fork[] = [];
  let end = old[0].len + old[1].len, from: Fork['from'] = [70, 0];
  const go = (x: Stretch) => (stretches.push(x), (end += x.len));
  partings.forEach(({ len, isle, arms, ess }, i) => {
    const fork: Fork = { at: 0, len, isle, arms, from }, wide = breadth(fork), side = i % 2 ? -first : first, long = AROUND.before + len + AROUND.after, next = partings[i + 1];
    if (!i) go({ ...old[2], to: wide });
    fork.at = end + AROUND.before;
    forks.push(fork);
    if (ess) for (const way of [side, -side]) go({ len: long / 2, turn: way * Math.round(road.between(mood.ess[0], mood.ess[1])), slope: mood.slope, width: wide, ...open });
    else go({ len: long, turn: side * Math.round(road.between(mood.wide[0], mood.wide[1])), slope: mood.slope, width: wide, ...open });
    // (a sharp bend the other way from the one before it, or it would close on itself; the dark water goes round its inside)
    const bend = ess ? side : -side;
    if (next || sharp.has(i)) go({ len: (kind === 'trenza' ? NECK.quick : NECK).in, slope: mood.slope, width: wide, to: NECK.wide, ...open });
    from = [end - 10, bend * 4];
    if (sharp.has(i)) {
      const angle = Math.round(road.between(mood.close[0], mood.close[1]));
      go({ len: Math.round((angle * Math.PI * NECK.radius) / 180), turn: bend * angle, slope: mood.slope, width: NECK.wide, ...open });
    }
    if (next) go({ len: (kind === 'trenza' && sharp.has(i) ? NECK.quick : NECK).out, slope: mood.slope - 2, width: NECK.wide, to: breadth({ ...fork, ...next }), ...open });
    else go({ ...old[7], len: sharp.has(i) ? FALL.lead : FALL.in, width: sharp.has(i) ? NECK.wide : wide });
  });
  stretches.push(...old.slice(8));
  const { isles, streaks, rocks } = delta(name, forks), fell = old.slice(0, 8).reduce((a, x) => a + x.len, 0), moved = <T extends { at: number }>(x: T): T => ({ ...x, at: x.at - fell + end });
  return {
    ...original, stretches, isles,
    streaks: [...streaks, ...(sharp.has(partings.length - 1) ? [{ in: name, at: from[0], half: STREAM.half, path: [[0, from[1]], [end - FALL.lead + 20 - from[0], from[1]], [end - from[0], 0]] as [number, number][] }] : []), ...original.streaks!.filter((x) => x.at >= fell - FALL.lead).map(moved)],
    strips: original.strips.map(moved),
    traps: [...rocks, ...original.traps.filter((x) => x.kind !== 'rock').map(moved)],
  };
}

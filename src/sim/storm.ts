// A storm: currents of air that go winding between the rocks. Written as a recipe, so a seed only has to write another one.
import { bridge, stack, type Spine } from './crags.ts';
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Placed, Stretch, TrapIn } from './track.ts';

/** One letter for each group of rocks, first one first: the side the current goes by them, Left, Right, Up or Down. The rocks are across from it:
 * whoever goes by the green is always clear. A space after a letter ends that current past its rocks: the next one begins over where it goes by.
 * A small letter is the same, but tight: a gate of rock just as wide as the current. */
export interface Storm { at: number /* m, the first group */; every: number | number[] /* m from one to the next, or from each to its next */; way: string; twin?: boolean /* bridges come two by two */ }

const GO = { L: [-9.5, 0], R: [9.5, 0], U: [0, 8], D: [0, -8] } as const; // [lat, up] of the current
const CURRENT = { r: 5, lead: 104, tail: 34, gap: 46, short: 100 }; // how thick; m the first begins before its rocks; m they last past the last of theirs, and begin before the first; nearer than `short` to the next ones, a group goes without its last rock: the current is already coming over
const HOLD = [-22, 6] as const; // m: from where to where, round its rocks, a current goes straight

/** A tight one: the rock comes right up to the current on every side it can, a gate it goes through. */
function gate(way: keyof typeof GO): [number, Spine][] {
  const k = way === 'L' ? 1 : -1, all = (at: number, spines: Spine[]) => spines.map((spine): [number, Spine] => [at, spine]);
  if (way === 'L' || way === 'R') return [...all(0, [stack(k * 1.6, 3, 17), stack(k * -20.5, 3, 17)]), ...all(15, [stack(k * -20.5, 3, 12), stack(k * 13, 3.6, 15, -k * 22)]), ...all(28, [stack(k * 5, 3, 10)])];
  if (way === 'U') return all(0, [...bridge(0, 33, -4.4, 3), ...bridge(0, 11.5, 17.6, 3)]); // over one bridge and under another
  return all(0, [...bridge(0, 33, 2.8, 3), stack(-11.5, 3, 3), stack(11.5, 3, 3)]); // under it, between two pillars
}

/** The rocks of a group, [m on, its spine]; `n` only makes one a little unlike the next. */
function rocks(way: keyof typeof GO, n: number, twin = false): [number, Spine][] {
  const more = 0.3 * (n % 3), k = way === 'L' ? 1 : -1;
  if (way === 'L' || way === 'R') return [[0, stack(k * 6, 3.3 + more)], [15, stack(k * 15, 3.6, 15, -k * 22)], [28, stack(k * 5, 3, 9 + 2 * (n % 2))]];
  return (twin ? [0, 16] : [0]).flatMap((on) => bridge(0, 33, way === 'U' ? -6 : 4.4, 3 + more).map((spine): [number, Spine] => [on, spine]));
}

export function storm(name: string, { at, every, way, twin }: Storm): Required<Pick<Course, 'currents'>> & { rocks: Placed<TrapIn>[] } {
  const out: ReturnType<typeof storm> = { currents: [], rocks: [] };
  let n = 0, s = at;
  for (const run of way.split(' ')) {
    const path: [number, number, number][] = [];
    for (const letter of run) {
      const c = letter.toUpperCase() as keyof typeof GO, tight = letter !== c, next = typeof every === 'number' ? every : every[n] ?? Infinity, [lat, up] = GO[c];
      if (!path.length) path.push(n ? [s - CURRENT.gap, lat, up] : [s - CURRENT.lead, 0, 0]);
      if (path[path.length - 1][0] < s + HOLD[0]) path.push([s + HOLD[0], lat, up]);
      path.push([s + HOLD[1], lat, up]);
      for (const [on, spine] of tight ? gate(c) : rocks(c, n, twin)) if (on < 20 || next >= CURRENT.short) out.rocks.push({ in: name, at: s + on, kind: 'crag', spine });
      n++;
      s += next;
    }
    const [last, lat, up] = path[path.length - 1];
    path.push([last + CURRENT.tail, lat, up]);
    out.currents.push({ in: name, at: path[0][0], r: CURRENT.r, path: path.map(([m, x, y]) => [m - path[0][0], x, y]) });
  }
  return out;
}

export const STORMS = ['original', 'lado a lado', 'arriba y abajo', 'remolino'] as const;
/** Which of them a seed gives. */
export const stormKind = (seed: number): (typeof STORMS)[number] => STORMS[Math.floor(seeded(seedOf(seed, 'kind'))() * STORMS.length)];

const FIRST = 236, AFTER = 110, ENDS = 230; // m: where the first rocks are; of sky past the last; and how long the sky's first and last stretches are
const SKY = { width: 48, sky: 14 };
/** How wild a seed is, whichever its kind: groups of rocks, m from one to the next, how many of them are gates; degrees of its wide bends and of its sharp ones (as many as `sharp`), and how steeply it climbs and dives. */
const MOODS = {
  tranquila: { groups: 8, every: [112, 124], gates: 1, sharp: 0, wide: [22, 36], close: [0, 0], climb: 0, dive: -13 },
  movida: { groups: 9, every: [94, 116], gates: 3, sharp: 1, wide: [30, 45], close: [70, 85], climb: 6, dive: -19 },
  desatada: { groups: 11, every: [84, 104], gates: 5, sharp: 2, wide: [35, 50], close: [85, 105], climb: 11, dive: -25 },
} as const;
const CUT = 104; // m at least from one group to the next where the current is cut
const SHARP = 0.6; // how long a sharp bend is, × a wide one
export const stormMood = (seed: number) => (Object.keys(MOODS) as (keyof typeof MOODS)[])[Math.floor(seeded(seedOf(seed, 'mood'))() * 3)];

/** La Tormenta by its seed: the same ramp and landing (its capsules too), and another sky between them. */
export function storms(original: Piece, seed: number): Piece {
  const kind = stormKind(seed);
  if (kind === 'original') return original;
  const { name, stretches: old } = original, mood = MOODS[stormMood(seed)], part = parts(seed), wind = part('wind'), road = part('road'), gates = part('gates'), n = mood.groups, round = kind === 'remolino';
  // where the current goes: round and round like water down a drain, never cut; or from one side over to the other, always, cut twice
  const turns = round ? (wind.side() > 0 ? 'RULD' : 'LURD') : kind === 'lado a lado' ? 'LR' : 'UD', from = Math.floor(wind.rnd() * turns.length), third = Math.floor(n / 3);
  const cuts = round ? [] : [third, n - third + (wind.rnd() < 0.5 ? 0 : -1)];
  // (never the first a gate, to get the hang of it, nor the last, where the sky closes in)
  const tight = new Set(gates.shuffled(Array.from({ length: n - 2 }, (_, i) => i + 1)).slice(0, mood.gates));
  const way = Array.from({ length: n }, (_, i) => { const c = turns[(from + i) % turns.length]; return (cuts.includes(i) ? ' ' : '') + (tight.has(i) ? c.toLowerCase() : c); }).join('');
  const every = Array.from({ length: n - 1 }, (_, i) => Math.round(Math.max(cuts.includes(i + 1) ? CUT : 0, wind.between(mood.every[0], mood.every[1]))));
  const start = old[0].len + old[1].len, end = FIRST + every.reduce((a, b) => a + b, 0) + AFTER;
  // the sky: wide bends and sharp ones, an S after another, or all to one side in the whirl; up and down, it climbs and dives too
  const count = 4, side = road.side(), sharp = new Set(road.shuffled(round ? [1, 2] : [0, 1, 2, 3]).slice(0, round ? Math.min(1, mood.sharp) : mood.sharp)), waves = kind === 'arriba y abajo';
  const bends = Array.from({ length: count }, (_, i) => {
    const close = sharp.has(i), [least, most] = close ? mood.close : mood.wide, turn = road.between(least, most) * (round && !close ? 0.7 : 1);
    return { share: close ? SHARP : 1, turn: Math.round(turn) * side * (round || i % 2 === 0 ? 1 : -1) };
  });
  const all = bends.reduce((a, x) => a + x.share, 0), room = end - start - ENDS * 2, stretches: Stretch[] = [old[0], old[1], { len: ENDS, drop: 14, slope: -5, ...SKY }];
  let left = room, slope = -5;
  bends.forEach(({ share, turn }, i) => {
    const len = i === count - 1 ? left : Math.round((room * share) / all), to = !waves ? -7 : i === count - 1 ? -9 : i % 2 ? mood.climb : mood.dive;
    stretches.push({ len, turn, slope, bend: to, ...SKY });
    left -= len, slope = to;
  });
  const landing = old[old.length - 1], later = end + landing.len - old.reduce((a, x) => a + x.len, 0);
  stretches.push({ len: ENDS, slope, bend: -9, ...SKY, to: 26 }, landing);
  const { currents, rocks: crags } = storm(name, { at: FIRST, every, way, twin: waves });
  return { ...original, stretches, currents, traps: [...crags, ...original.traps.filter((x) => x.kind === 'capsule').map((x) => ({ ...x, at: x.at + later }))] };
}

// Cañones: roll in and it spits you out by itself. By its seed: the original; el relevo, each cannon spitting you into the next, up on towers; el gigante, one from wall to wall at the end of the road, that throws you onto boosts and on, or right down a well of the fortress (pozo); or tres bocas, the bigger the further.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Placed, Sample, TrapIn } from './track.ts';
import { add, scale, type V3 } from './vec.ts';
import { well, WELL_KIND, wellOut } from './well.ts';

export const CANNONS = 'Cañones';
export const SHOTS = ['original', 'relevo', 'gigante', 'bocas', WELL_KIND] as const;
/** Which of them a seed gives. */
export const shotKind = (seed: number): (typeof SHOTS)[number] => {
  const kind = SHOTS[Math.floor(seeded(seedOf(seed, 'kind'))() * 4)];
  return kind === 'gigante' && parts(seed)('ends').rnd() < 0.5 ? WELL_KIND : kind;
};
/** Whether a seed gives the wild one of its kind. */
export const wildShots = (seed: number): boolean => parts(seed)('mood').rnd() >= 0.5;

type Trap = Placed<TrapIn>;
type Strip = Course['strips'][number];
const boost = (at: number, lat: number, width = 3.8, len = 20): Strip => ({ in: CANNONS, at, len, width, lat, kind: 'boost' });
const mud = (at: number, len: number, width: number): Strip => ({ in: CANNONS, at, len, width, kind: 'mud' });
/** Posts for whoever rolls past the cannons: `rows` of them, 14 m apart, `n` abreast and one less in turn. */
const posts = (at: number, rows: number, n: number): Trap[] => Array.from({ length: rows }, (_, row) => Array.from({ length: n - (row % 2) }, (_, k): Trap => ({ in: CANNONS, at: at + row * 14, lat: (k - (n - 1 - (row % 2)) / 2) * 4.4, kind: 'pin', r: 0.7 }))).flat();
const kept = (p: Piece): Trap[] => p.traps.filter((x) => x.kind === 'capsule');

/** El relevo: m to the first two, how far aside of the middle the towers stand and how high; m from one to the next, s each flight takes, from the first to the last, and s in each; how many shots in all; and the last one's flight. Two chains, one the mirror of the other, that cross at each shot. */
const RELAY = { at: 62, lat: 5.2, aside: 16, up: 7, last: 112, after: 74 };
const TAME = { shots: 3, apart: 74, slow: 1, quick: 0.9, wait: 0.26 }, HASTY = { shots: 5, apart: 74, slow: 0.95, quick: 0.65, wait: 0.17 };
function relay(original: Piece, seed: number): Piece {
  const { at, lat, aside, up, last, after } = RELAY, { shots, apart, slow, quick, wait } = wildShots(seed) ? HASTY : TAME, traps = kept(original), ends = at + (shots - 1) * apart + last;
  for (let i = 0; i < shots; i++) for (const k of [-1, 1]) {
    const side = i % 2 ? -k : k, final = i === shots - 1;
    traps.push({ in: CANNONS, at: at + i * apart, lat: side * (i ? aside : lat), kind: 'cannon', r: 2.7, range: final ? last : apart, to: final ? side * 6.4 : -side * aside, time: final ? 1.25 : slow + ((quick - slow) * i) / (shots - 1), high: final ? 14 : 8, ...(i ? { up, wait } : {}) });
  }
  // for whoever missed them: another one further on, that throws where the last ones do, or into the towers
  const again = at + 2 * apart, side = parts(seed)('again').side();
  traps.push({ in: CANNONS, at: again, kind: 'cannon', r: 2.7, ...(shots === 3 ? { range: last, to: 0 } : { range: apart, to: side * aside, high: 8, time: 1 }) }, ...posts(at + 22, 4, 5));
  return { ...original, stretches: [{ ...original.stretches[0], len: ends + after }], traps, strips: [...[-6.4, 0, 6.4].map((x) => boost(ends - 2, x)), mud(ends - 2, 20, 20.6), mud(at + 16, 58, 20.6)] };
}

/** How far up the great one points from the floor, rad; where in it you are fired from: m past where it takes you, and over the floor. */
export const GREAT = { pitch: 0.62, on: 11, up: 7 };
/** How high its shot curves, m, to come out straight along the barrel; `f` = the course where it stands. */
export const lob = (f: Sample, from: V3, to: V3, pitch = GREAT.pitch): number => {
  const go = add(scale(f.fwd, Math.cos(pitch)), f.up, Math.sin(pitch));
  return ((go.y / Math.hypot(go.x, go.z)) * Math.hypot(to.x - from.x, to.z - from.z) - (to.y - from.y)) / 4;
};
/** El gigante: m of road to its door, how narrow it is there, m of floor inside, m of road before you come down, and after; and by mood its range, m, its flight, s, how far a second you go aside in the air, m, how wide the road is where you land, and its boosts, m wide, and how far out: in the middle there is only mud. */
const GIANT = { at: 104, door: 18, floor: 14, before: 34, after: 64, closes: 50 };
const NEAR = { range: 270, time: 2.8, aims: 11, wide: 36, boosts: [[-9.5, 9], [9.5, 9]] }, FAR = { range: 370, time: 3.4, aims: 11, wide: 42, boosts: [[-14.5, 6], [6.5, 5]] };
/** Into the well: degrees the empty stretch before it goes down (so you come down steep, into its mouth), m to its edge, m past it where you go in, about the middle of its mouth; how deep it is; s of flight; and how far a second you go aside. */
const HOLE = { slope: -25, into: 23, aims: 6 }, SHALLOW = { edge: 250, down: 60, time: 3 }, DEEP = { edge: 330, down: 90, time: 3.5 };
function hole(original: Piece, seed: number): Piece {
  const { at, door, floor } = GIANT, { edge, down, time } = wildShots(seed) ? DEEP : SHALLOW, [road] = original.stretches, { name: _, ...on } = road, pit = well(down, wellOut(seed), road.slope), from = at + edge;
  return {
    ...original,
    stretches: [{ ...road, len: at - 44 }, { ...on, len: 30, to: door }, { ...on, len: 14 + floor, width: door }, { ...on, len: edge - floor, slope: HOLE.slope, width: door, wall: 0, gap: true }, ...pit.stretches],
    traps: [...kept(original), { in: CANNONS, at, kind: 'cannon', r: 4, range: edge + HOLE.into, to: 0, time, wait: 0.75, aims: HOLE.aims, great: true }, ...pit.traps(CANNONS, from)],
    strips: pit.strips(CANNONS, from),
  };
}
function giant(original: Piece, seed: number): Piece {
  const { at, door, floor, before, after, closes } = GIANT, { range, time, aims, wide, boosts } = wildShots(seed) ? FAR : NEAR, side = parts(seed)('side').side(), [road] = original.stretches, { name: _, ...on } = road, lands = at + range, edge = at + floor;
  return {
    ...original,
    stretches: [{ ...road, len: at - 44 }, { ...on, len: 30, to: door }, { ...on, len: 14 + floor, width: door }, { ...on, len: lands - before - edge, width: door, wall: 0, gap: true }, { ...on, len: before + after, width: wide }, { ...on, len: closes, width: wide, to: on.width }],
    traps: [...kept(original), { in: CANNONS, at, kind: 'cannon', r: 4, range, to: 0, time, wait: 0.75, aims, great: true }],
    strips: [...boosts.map(([lat, width]) => boost(lands - 3, lat * side, width, 26)), mud(lands - 3, 26, wide - 1.4)],
  };
}

/** Tres bocas: the bigger its mouth the further it throws, over more mud and posts; but only the great one has posts before it, to go between. [r, range, s of flight, how high]; and for each volley, m from where the great one lands to the next. */
const MOUTHS = [[2, 72, 1.05, 10], [2.8, 128, 1.45, 17], [4.2, 184, 1.8, 25]] as const;
const BATTERY = { at: 64, wide: 28, opens: 30, next: 50, after: 40, closes: 40, guard: 14, guard2: 36, between: 4 };
function mouths(original: Piece, seed: number): Piece {
  const { at: first, wide, opens, next, after, closes, guard, guard2, between } = BATTERY, wild = wildShots(seed), luck = parts(seed)('order'), n = wild ? 3 : 2, step = MOUTHS[2][1] + next, traps = kept(original), strips: Strip[] = [], [road] = original.stretches, { name: _, ...on } = road;
  let last = -1;
  for (let i = 0; i < n; i++) {
    const at = first + i * step, room = (wide - 2 - MOUTHS.reduce((w, [r]) => w + r * 2, 0)) / 4;
    // (never the great one where it was)
    let order = luck.shuffled([0, 1, 2]);
    while (order.indexOf(2) === last) order = luck.shuffled([0, 1, 2]);
    last = order.indexOf(2);
    let x = 1 - wide / 2;
    for (const k of order) {
      const [r, range, time, high] = MOUTHS[k], lat = x + room + r;
      x += room + r * 2;
      traps.push({ in: CANNONS, at, lat, kind: 'cannon', r, range, to: lat * 0.6, time, high });
      strips.push(boost(at + range - 2, lat * 0.6, 3 + r));
      if (k < 2) continue;
      for (const j of [-1, 0, 1]) traps.push({ in: CANNONS, at: at - guard, lat: lat + j * between, kind: 'pin', r: 0.7 });
      if (wild) for (const j of [-0.5, 0.5]) traps.push({ in: CANNONS, at: at - guard2, lat: lat + j * between, kind: 'pin', r: 0.7 });
    }
    // what each one flies over
    for (const [from, len] of [[14, 48], [98, 16], [154, 16]] as const) strips.push(mud(at + from, len, wide - 1.4));
    traps.push(...posts(at + 22, 3, 5), ...posts(at + 106, 1, 5), ...posts(at + 162, 1, 5));
  }
  const long = first + (n - 1) * step + MOUTHS[2][1] + after;
  return { ...original, stretches: [{ ...road, len: opens, to: wide }, { ...on, len: long - opens, width: wide }, { ...on, len: closes, width: wide, to: on.width }], traps, strips };
}

/** Cañones by its seed. */
export function volleys(original: Piece, seed: number): Piece {
  const kind = shotKind(seed);
  return kind === 'relevo' ? relay(original, seed) : kind === 'gigante' ? giant(original, seed) : kind === 'bocas' ? mouths(original, seed) : kind === WELL_KIND ? hole(original, seed) : original;
}

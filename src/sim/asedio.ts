// Down along the ramparts while their cannons fire ahead of you. Written as rows of columns, so a seed only has to write others.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import { well, WELL_KIND, wellOut } from './well.ts';
import type { Course, HookIn, Placed, Stretch, TrapIn } from './track.ts';

/** Rows across the course from metre `at` on, `every` m apart. `side` = the rampart that fires, -1 left, 1 right, 0 both. Each row, its shots in turn, over and over, left to right: X = a ball falls there, and stays until the next shot of its row lands (so any two in a row must leave the same column free: a way through also while they change); and after a |, where there are boosts
 * lying: `'X.... ..X..|>....'`. With `march` (s) each row falls that much after the one before, a barrage going on ahead of you; without it, whenever its luck says. With `past`, its boosts lie that many m past their row, not in it. */
export interface Battery { at: number; every: number; side: -1 | 0 | 1; wide: number /* m between the outermost columns */; march?: number; past?: number; rows: string[] }

const PERIOD = 5.2, BIG = 2.5, BOOST = { len: 11, width: 5 }; // s from one shot of a row to its next; m, a ball's radius

export function asedio(name: string, batteries: Battery[], seed = 1): Pick<Course, 'strips'> & { guns: Placed<TrapIn>[] } {
  const out: ReturnType<typeof asedio> = { strips: [], guns: [] };
  batteries.forEach(({ at, every, side, wide, march, past = 0, rows }, n) => {
    const rnd = seeded(seedOf(seed, 'battery', n)), first = rnd();
    rows.forEach((row, i) => {
      const [shots, green = ''] = row.split('|'), on = at + i * every, lats = (s: string, what: string) => [...s].flatMap((c, k) => (c === what ? [(k / (s.length - 1) - 0.5) * wide] : [])), luck = rnd();
      out.guns.push({ in: name, at: on, kind: 'salvo', r: BIG, side, period: PERIOD, phase: march === undefined ? luck : first - (i * march) / PERIOD, shots: shots.split(' ').map((s) => lats(s, 'X')) });
      for (const lat of lats(green, '>')) out.strips.push({ in: name, at: on + past - BOOST.len / 2 + 0.5, lat, kind: 'boost', ...BOOST });
    });
  });
  return out;
}

export const SIEGES = ['original', 'corredor', 'ligera', 'descargas', WELL_KIND] as const;
/** Which of them a seed gives. */
export const siegeKind = (seed: number): (typeof SIEGES)[number] => {
  const fire = fires(seed);
  return fire !== 'original' && parts(seed)('deep').rnd() < WELLS ? WELL_KIND : fire;
};
/** Its fire; one in so many, whichever it is, ends down a well (chosen apart, so the rest stay as they were). */
const fires = (seed: number): 'original' | Fire => (['original', 'corredor', 'ligera', 'descargas'] as const)[Math.floor(seeded(seedOf(seed, 'kind'))() * 4)], WELLS = 0.25;
type Fire = 'corredor' | 'ligera' | 'descargas';
/** Through the breach, m of road to its edge, and straight down. */
const DOWN = { edge: 34, deep: 80 };
/** How wild a seed is, whichever its kind: how steep its first and last batteries are; degrees of its wide bends and of its sharp ones (as many as `sharp`, between batteries, clear of balls);
 * and of each kind: rows in a battery, m from one to the next, and boosts in each battery; `winds` = how often the corridor turns at a row; `balls` = how many fall at once in a loose row, at least and at most. */
const MOODS = {
  tranquila: { steep: [-17, -21], sharp: 0, wide: [20, 34], close: [0, 0], alley: { n: 5, every: 36, boosts: 1, winds: 0.6 }, loose: { n: 6, every: 34, boosts: 2, balls: [1, 1] }, gates: { n: 4, every: 60, boosts: 1 } },
  movida: { steep: [-20, -26], sharp: 1, wide: [32, 46], close: [70, 80], alley: { n: 6, every: 32, boosts: 1, winds: 0.8 }, loose: { n: 7, every: 30, boosts: 2, balls: [1, 2] }, gates: { n: 4, every: 56, boosts: 2 } },
  desatada: { steep: [-23, -31], sharp: 2, wide: [40, 56], close: [84, 96], alley: { n: 7, every: 28, boosts: 2, winds: 1 }, loose: { n: 7, every: 26, boosts: 3, balls: [2, 2] }, gates: { n: 4, every: 52, boosts: 2 } },
} as const;
export const siegeMood = (seed: number) => (Object.keys(MOODS) as (keyof typeof MOODS)[])[Math.floor(seeded(seedOf(seed, 'mood'))() * 3)];

const COLS = 5, WIDE = 21, PAST = 13; // m past its row a boost lies
const LEAD = { first: 64, shelf: 24, sharp: 56 }, AFTER = 24, LAST = 48; // m clear of balls: before the first row (the way in; past a shelf; out of a sharp bend, to see what comes), past the last one, and past the very last (its ramparts end before the great cannon)
const SHELF = { slope: -14, len: 36 }, EASE = 24; // m a change of slope takes
const TIGHT = 82; // m, the radius of a sharp bend
const RING = { up: 4.2, lat: 9, from: 27, out: 5, floats: true };

type Luck = ReturnType<ReturnType<typeof parts>>;
type Rows = Pick<Battery, 'every' | 'march' | 'past' | 'rows'>;
const columns = Array.from({ length: COLS }, (_, k) => k), cells = (full: (k: number) => boolean) => columns.map((k) => (full(k) ? 'X' : '.')).join('');
const boost = (k: number) => `|${columns.map((x) => (x === k ? '>' : '.')).join('')}`;
/** Which rows have a boost past them. */
const greens = (luck: Luck, n: number, boosts: number) => new Set(luck.shuffled(Array.from({ length: n }, (_, i) => i)).slice(0, boosts));
/** A door two columns wide (`p` = the left one), and the next shot's a column over: the one they share is never shut. */
const doors = (luck: Luck, p: number) => { const q = p === 0 ? 1 : p === COLS - 2 ? p - 1 : p + luck.side(); return { q, always: Math.max(p, q), row: [p, q].map((x) => cells((k) => k !== x && k !== x + 1)).join(' ') }; };

/** A corridor between the balls, winding a column at a time; the shots run on ahead of you and move it whole to one side, then to the other. The column both share (`way`) never shuts, and is never more than one over from the last. */
function alley(luck: Luck, { n, every, boosts, winds }: { n: number; every: number; boosts: number; winds: number }): Rows {
  const green = greens(luck, n, boosts), first = luck.side();
  let way = 1 + Math.floor(luck.between(0, 3)), goes = luck.side();
  return { every, march: every / 100, past: PAST, rows: Array.from({ length: n }, (_, i) => {
    const mine = way;
    if (way + goes < 1 || way + goes > COLS - 2) goes = -goes;
    if (luck.rnd() < winds) way += goes;
    return [first, -first].map((d) => cells((k) => k !== mine && k !== mine + d)).join(' ') + (green.has(i) ? boost(mine) : '');
  }) };
}

/** Loose balls, each row whenever it likes, and ways everywhere; one, winding, where none ever falls. */
function loose(luck: Luck, { n, every, boosts, balls }: { n: number; every: number; boosts: number; balls: readonly [number, number] }): Rows {
  const green = greens(luck, n, boosts);
  let way = Math.floor(luck.between(0, COLS));
  return { every, past: PAST, rows: Array.from({ length: n }, (_, i) => {
    const mine = way, free = luck.shuffled(columns.filter((k) => k !== mine)), one = Math.round(luck.between(...balls)), other = Math.round(luck.between(...balls));
    way = luck.shuffled([way - 1, way + 1].filter((k) => k >= 0 && k < COLS))[0];
    const shots = [free.slice(0, one), free.slice(one, one + other)];
    return shots.map((s) => cells((k) => s.includes(k))).join(' ') + (green.has(i) ? boost(mine) : '');
  }) };
}

/** Whole volleys from wall to wall with one door, and the next one's on the other side; its boosts past the door, a column over to the next. */
function gates(luck: Luck, { n, every, boosts }: { n: number; every: number; boosts: number }): Rows {
  const green = greens(luck, n - 1, boosts);
  let left = luck.rnd() < 0.5;
  const all = Array.from({ length: n }, () => {
    const door = doors(luck, left ? Math.floor(luck.between(0, 2)) : COLS - 2 - Math.floor(luck.between(0, 2)));
    left = !left;
    return door;
  });
  return { every, march: every / 65, past: PAST + 9, rows: all.map(({ row, always }, i) => row + (green.has(i) ? boost(always + Math.sign(all[i + 1].always - always)) : '')) };
}

/** El Asedio by its seed: the same way in, and the same ramp out through the breach; between them other ramparts, and other fire. One of them, past the breach, falls down a well of the fortress, and is thrown out of it (well.ts). */
export function sieges(original: Piece, seed: number): Piece {
  const kind = fires(seed), ends = siegeKind(seed) === WELL_KIND, BATTERIES = ends ? 2 : 3; // (down a well, one less: as long as the others)
  if (kind === 'original') return original;
  const { name, stretches: old } = original, mood = MOODS[siegeMood(seed)], part = parts(seed), fire = part('fire'), road = part('road');
  const { width, wall, rush } = old[1], open = { width, wall, rush }, out = old.slice(-3), side = road.side(), sharp = new Set(road.shuffled(Array.from({ length: BATTERIES - 1 }, (_, i) => i)).slice(0, mood.sharp));
  const stretches: Stretch[] = [old[0]], batteries: Battery[] = [], bends: { at: number; side: number }[] = [];
  let end = old[0].len, slope = old[0].slope, lead = LEAD.first;
  const go = (x: Stretch) => (stretches.push(x), (end += x.len), (slope = x.bend ?? x.slope));
  for (let i = 0; i < BATTERIES; i++) {
    const rows = kind === 'corredor' ? alley(fire, mood.alley) : kind === 'ligera' ? loose(fire, mood.loose) : gates(fire, mood.gates);
    const to = i % 2 ? -side : side, steep = Math.round(mood.steep[0] + ((mood.steep[1] - mood.steep[0]) * i) / (BATTERIES - 1)), long = lead + (rows.rows.length - 1) * rows.every + (i === BATTERIES - 1 ? LAST : AFTER);
    // (from the outer side of its bend: on the inner one the rampart would hide what comes)
    batteries.push({ at: end + lead, side: i === BATTERIES - 1 ? 0 : to > 0 ? -1 : 1, wide: WIDE, ...rows });
    const turn = to * Math.round(road.between(mood.wide[0], mood.wide[1])), eased = Math.round((turn * EASE) / long);
    go({ len: EASE, turn: eased, slope, bend: steep, ...open });
    go({ len: long - EASE, turn: turn - eased, slope: steep, ...open });
    if (i === BATTERIES - 1) break;
    if (sharp.has(i)) {
      // the other way from the battery it leaves, or on round the next one it would close on itself
      const angle = Math.round(road.between(mood.close[0], mood.close[1])), len = Math.round((angle * Math.PI * TIGHT) / 180);
      bends.push({ at: end + Math.round(len * 0.4), side: -to });
      go({ len, turn: -to * angle, slope: steep, bend: SHELF.slope, ...open });
      lead = LEAD.sharp;
    } else {
      go({ len: SHELF.len, slope: steep, bend: SHELF.slope, ...open });
      lead = LEAD.shelf + EASE;
    }
  }
  const last = end, ring = bends.length ? [part('rings').shuffled(bends)[0]] : [];
  const pit = ends && well(DOWN.deep, wellOut(seed), out[out.length - 1].slope), landing = out[out.length - 1];
  if (pit) stretches.push(...out.slice(0, -1), { ...landing, len: DOWN.edge, to: undefined }, ...pit.stretches);
  else stretches.push(...out);
  // (what the original has from its last bend on stays as far into it: the boost before the ramp, and the breach)
  const from = old.slice(0, -3).reduce((a, x) => a + x.len, 0), moved = <T extends { at: number }>(x: T): T => (x.at < from ? x : { ...x, at: x.at - from + last });
  const edge = last + out.slice(0, -1).reduce((n, x) => n + x.len, 0) + DOWN.edge;
  const { strips, guns } = asedio(name, batteries, seedOf(seed, 'fire'));
  return {
    ...original, stretches,
    strips: [...original.strips.filter((x) => x.at < old[0].len || x.at >= from).map(moved), ...strips, ...(pit ? pit.strips(name, edge) : [])],
    traps: [...guns, ...original.traps.filter((x) => x.kind !== 'salvo').map(moved), ...(pit ? pit.traps(name, edge) : [])],
    hooks: ring.map(({ at, side: inner }): Placed<HookIn> => ({ ...RING, in: name, at, lat: RING.lat * inner })), // in a sharp bend, on its inside: into the next battery fast
  };
}

// An open mountainside, no ways marked on it: trees and stumps here and there, and you go by where you like. Written as a map, so a seed only has to draw another one.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Placed, Stretch, TrapIn } from './track.ts';

/** A wood from metre `at` on: rows across the mountain, first one first, left to right: T = a tree, S = a stump, > = a boost, . = nothing. No stumps in the first nor the last column: by the wall there must be room.
 * `every` = m from one row to the next; `off` = m each thing may be off its place, along and across. A row of eight between two of nine stands half a column over: no straight way down. */
export interface Wood { at: number; rows: string[]; every?: number; off?: [number, number]; wide?: number /* m from one column to the next */ }

const TREE = { r: 0.8, tall: 8 }, STUMP = { r: 2, tall: 3.2 }, BOOST = { len: 11, width: 5.4 };
const CELL = { wide: 6.7, long: 27, off: 0.7 }; // m: from one column to the next (nothing is ever so close to another that you don't fit), from one row to the next, and how far off its place each thing may be

export function ladera(name: string, woods: Wood[], seed = 1): Pick<Course, 'strips'> & { posts: Placed<TrapIn>[] } {
  const out: ReturnType<typeof ladera> = { strips: [], posts: [] };
  woods.forEach(({ at, rows, every = CELL.long, off: [along, across] = [5, CELL.off], wide = CELL.wide }, n) => {
    const rnd = seeded(seedOf(seed, 'wood', n)), off = (most: number) => (rnd() * 2 - 1) * most;
    rows.forEach((row, i) => [...row].forEach((c, k) => {
      if (c === '.') return;
      const on = at + i * every, lat = (k - (row.length - 1) / 2) * wide;
      if (c === '>') out.strips.push({ in: name, at: on, lat, kind: 'boost', ...BOOST });
      else out.posts.push({ in: name, at: Math.round(on + off(along)), lat: lat + off(across), kind: 'pin', ...(c === 'T' ? { ...TREE, look: 'tree' } : { ...STUMP, look: 'stump' }) });
    }));
  });
  return out;
}

export const SLOPES = ['original', 'tupido', 'claros', 'en hileras'] as const;
/** Which of them a seed gives. */
export const slopeKind = (seed: number): (typeof SLOPES)[number] => SLOPES[Math.floor(seeded(seedOf(seed, 'kind'))() * SLOPES.length)];
/** How wild a seed is, whichever its kind: how steep its first and last woods are; degrees of its wide bends and of its sharp ones (as many as `sharp`);
 * a thick wood: how many, rows in each, things in a row, boosts; clearings: walls of trees in each, how deep, m from one to the next, doors (a boost for each); in rows: how many in each, m from one to the next, and boosts in each wood. */
const MOODS = {
  tranquila: { steep: [-31, -37], sharp: 0, wide: [14, 26], close: [0, 0], thick: { woods: 3, rows: 5, full: 4, boosts: 2 }, clear: { walls: 2, deep: 1, room: 92, doors: 2 }, lines: { n: 3, every: 56, boosts: 2 } },
  movida: { steep: [-34, -42], sharp: 1, wide: [24, 36], close: [58, 70], thick: { woods: 3, rows: 6, full: 5, boosts: 2 }, clear: { walls: 2, deep: 2, room: 88, doors: 2 }, lines: { n: 3, every: 48, boosts: 2 } },
  desatada: { steep: [-37, -46], sharp: 2, wide: [28, 42], close: [74, 90], thick: { woods: 4, rows: 6, full: 6, boosts: 2 }, clear: { walls: 3, deep: 2, room: 84, doors: 1 }, lines: { n: 4, every: 42, boosts: 3 } },
} as const;
export const slopeMood = (seed: number) => (Object.keys(MOODS) as (keyof typeof MOODS)[])[Math.floor(seeded(seedOf(seed, 'mood'))() * 3)];

const ROOM = { first: 46, thrown: 66, after: 18 }; // m clear of trees: over the brow, past a shelf (you come flying), and before the next one
const SHELF = { slope: -11, in: 30, len: 14 };
const SHARP = { share: 0.6, before: 14 }; // a wood with a sharp bend: how much of it that is, and degrees the other way before it
const LAST = 26; // degrees at most in the last wood: whoever goes off the edge aside flies aside

type Luck = ReturnType<ReturnType<typeof parts>>;
type Rows = Pick<Wood, 'rows' | 'every' | 'off' | 'wide'> & { at: number /* m from where the wood starts */ };
/** Where a column is, in columns from the middle: the odd rows have eight, half a column over. */
const wide = (row: number) => (row % 2 ? 8 : 9), place = (k: number, n: number) => k - (n - 1) / 2;
const row = (n: number, what: (x: number, k: number) => string) => Array.from({ length: n }, (_, k) => what(place(k, n), k)).join('');

/** Trees everywhere, and one way through them that winds and is never closed; the boosts, off it. */
function thick(luck: Luck, { rows, full, boosts }: { rows: number; full: number; boosts: number }): Rows[] {
  const green = new Set(luck.shuffled(Array.from({ length: rows - 2 }, (_, i) => i + 1)).slice(0, boosts)), out: string[] = [];
  let way = Math.round(luck.between(-2, 2)), goes = luck.side();
  const past: { x: number; to: number }[] = []; // whoever takes a boost has two rows to come off it
  for (let i = 0; i < rows; i++) {
    const n = wide(i), all = Array.from({ length: n }, (_, k) => k), free = all.filter((k) => place(k, n) !== way && !past.some((b) => i <= b.to && Math.abs(place(k, n) - b.x) < 0.6)), cells = Array<string>(n).fill('.');
    if (green.has(i)) {
      const k = luck.shuffled(free.filter((k) => k > 0 && k < n - 1 && Math.abs(place(k, n) - way) < 3.1))[0];
      cells[k] = '>', past.push({ x: place(k, n), to: i + 2 });
    }
    for (const k of luck.shuffled(free.filter((k) => cells[k] === '.')).slice(0, full - (n === 8 ? 1 : 0))) cells[k] = k > 0 && k < n - 1 && cells[k - 1] !== 'S' && cells[k + 1] !== 'S' && luck.rnd() < 0.22 ? 'S' : 'T';
    out.push(cells.join(''));
    if (luck.rnd() < 0.3) goes = -goes;
    if (Math.abs(way + goes / 2) > 3) goes = -goes;
    way += goes / 2;
  }
  return [{ at: 0, rows: out, every: 25 }];
}

/** Walls of trees, with a door or two, and a wide clearing after each. */
function clearings(luck: Luck, { walls, deep, room, doors }: { walls: number; deep: number; room: number; doors: number }): Rows[] {
  const out: Rows[] = [];
  const both = (d: number) => (doors > 1 ? [d, d > 0 ? d - 4 : d + 4] : [d]);
  let at = 0, door = Math.round(luck.between(-2, 2));
  for (let w = 0; w < walls; w++) {
    const open = both(door), shut = (x: number) => open.every((d) => Math.abs(x - d) > 1.1);
    out.push({ at, every: 16, off: [2, CELL.off], rows: Array.from({ length: deep }, (_, i) => row(wide(i), (x) => (shut(x) ? 'T' : '.'))) });
    at += (deep - 1) * 16;
    if (w === walls - 1) { // out of the wood, straight on from its last door and off the shelf
      out.push({ at: at + 32, rows: [row(9, (x) => (x === door ? '>' : '.'))] });
      break;
    }
    // the boosts, past each door and a little over to the next one, so they show the way (right behind the trees they were only bait)
    const next = luck.shuffled([-3, -2, -1, 0, 1, 2, 3].filter((x) => Math.abs(x - door) >= 2 && Math.abs(x - door) <= 3))[0], green = both(door).map((d, i) => d + Math.sign(both(next)[i] - d)), stumps = luck.shuffled([-3, -1, 1, 3].filter((x) => green.every((g) => Math.abs(x - g) > 1))).slice(0, 2);
    out.push({ at: at + 32, every: 16, rows: [row(9, (x) => (green.includes(x) ? '>' : '.')), row(9, (x) => (stumps.includes(x) ? 'S' : '.'))] });
    at += room;
    door = next;
  }
  return out;
}

/** Planted in long rows slanting down across the mountain, one after another: each is crossed between two trees, never straight on from the one before. The boosts, right behind a tree. */
function lines(luck: Luck, { n, every, boosts }: { n: number; every: number; boosts: number }, side: number): Rows[] {
  const green = new Set(luck.shuffled(Array.from({ length: n - 1 }, (_, i) => i)).slice(0, boosts));
  let past = Math.round(luck.between(-2, 2)) + 0.5; // the first row, and the next one after a boost, lack a tree
  return Array.from({ length: n }, (_, h): Rows => {
    const cols = 7 - (h % 2), open = !h || green.has(h - 1), door = open ? Math.max(1, Math.min(cols - 2, past + luck.side() / 2 + (cols - 1) / 2)) : -1, inner = Array.from({ length: cols - 2 }, (_, i) => i + 1);
    const boost = green.has(h) ? luck.shuffled(inner.filter((i) => i > 1 && Math.abs(i - door) > 1))[0] : -1, stump = luck.shuffled(inner.filter((i) => i !== door && i !== boost && i !== boost - 1))[0];
    past = place(boost - 1, cols);
    const rows = Array.from({ length: cols }, (_, i) => row(cols, (_x, k) => (k === i ? (i === stump ? 'S' : i === door ? '.' : 'T') : i === boost && k === i - 1 ? '>' : '.')));
    return { at: h * every + (h % 2) * 6, every: 12, off: [0.5, 0.25], wide: 8.8, rows: side > 0 ? rows : rows.map((x) => [...x].reverse().join('')) }; // (half a column over is six metres on: all of them parallel)
  });
}

/** La Ladera by its seed: the same way in (its capsules too), edge and jump; and another mountain between them. */
export function slopes(original: Piece, seed: number): Piece {
  const kind = slopeKind(seed);
  if (kind === 'original') return original;
  const { name, stretches: old } = original, mood = MOODS[slopeMood(seed)], part = parts(seed), trees = part('trees'), road = part('road');
  const count = kind === 'tupido' ? mood.thick.woods : 3, side = road.side(), slant = trees.side(), sharp = new Set(road.shuffled(Array.from({ length: count - 1 }, (_, i) => i)).slice(0, mood.sharp));
  const [brow, ...rest] = old.slice(2), edge = rest.slice(-4), { width, wall, rush } = brow, stretches: Stretch[] = [old[0], old[1]], woods: Wood[] = [];
  const steep = (i: number) => Math.round(mood.steep[0] + ((mood.steep[1] - mood.steep[0]) * i) / (count - 1));
  let end = old[0].len + old[1].len;
  const go = (x: Stretch) => (stretches.push(x), (end += x.len)), open = { width, wall, rush };
  go({ ...brow, bend: steep(0) });
  for (let i = 0; i < count; i++) {
    const some = kind === 'tupido' ? thick(trees, mood.thick) : kind === 'claros' ? clearings(trees, mood.clear) : lines(trees, mood.lines, i % 2 ? -slant : slant);
    const from = end + (i ? ROOM.thrown : ROOM.first), long = Math.max(...some.map((x) => x.at + (x.rows.length - 1) * (x.every ?? CELL.long))), len = from + long + ROOM.after - end, slope = steep(i), to = i % 2 ? -side : side;
    woods.push(...some.map((x) => ({ ...x, at: from + x.at })));
    if (sharp.has(i)) {
      const tight = Math.round(len * SHARP.share);
      go({ len: len - tight, turn: -to * SHARP.before, slope, ...open });
      go({ len: tight, turn: to * Math.round(road.between(mood.close[0], mood.close[1])), slope, ...open });
    } else go({ len, turn: to * Math.round(Math.min(i === count - 1 ? LAST : 90, road.between(mood.wide[0], mood.wide[1]))), slope, ...open });
    if (i === count - 1) break;
    go({ len: SHELF.in, slope, bend: SHELF.slope, ...open });
    go({ len: SHELF.len, slope: SHELF.slope, ...open });
  }
  stretches.push({ ...edge[0], slope: steep(count - 1) }, ...edge.slice(1));
  const { strips, posts } = ladera(name, woods, seedOf(seed, 'woods'));
  return { ...original, stretches, strips, traps: [...posts, ...original.traps.filter((x) => x.kind === 'capsule')] };
}

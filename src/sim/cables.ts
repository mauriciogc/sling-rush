// Los Cables: the floor ends and you go on hanging by your hands from rails of copper, swinging out in the bends, jumping from one to the next; some of them end. By its seed: the original;
// two rails and nothing but bends, now to one side, now to the other (columpio); three that cross over and under each other and take you along (trenza); or short ones, one after another, each to be left for the next in time (relevos).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import { onTrack, type Course, type Stretch, type Track } from './track.ts';
import { add, scale, sub, type V3 } from './vec.ts';

export const CABLES = 'Los Cables';
export const LINES = ['original', 'columpio', 'trenza', 'relevos'] as const;
/** Which of them a seed gives. */
export const lineKind = (seed: number): (typeof LINES)[number] => LINES[Math.floor(seeded(seedOf(seed, 'kind'))() * LINES.length)];

const EVERY = 10; // m from one point of a rail to the next, and what a letter of a way is long
const ROAD = 50, OVER = 14, LAND = 100; // m: the road up to the edge; how far over it the rails come (and over the landing, a little); and the landing
const UP = 5, LOW = 3.2; // m over the course's line a rail goes; and at both ends, where you go from the floor to it and back
type Cables = NonNullable<Course['cables']>;
/** A rail from metre `from` to `to` of the part with no floor: where it goes, [lat, up] at each; its greens, [from, to]. If it doesn't get to the end it stops, at a buffer. */
interface Line { from: number; to: number; goes: (m: number) => [number, number]; greens?: [number, number][] }

/** The whole section: how it bends, and its rails. `long` = m with no floor. */
function section(original: Pick<Piece, 'name'>, bends: Stretch[], lines: Line[], wide: number): Piece {
  const long = bends.reduce((n, x) => n + x.len, 0), cables: Cables = lines.map(({ from, to, goes, greens = [] }) => {
    const first = from <= 0 ? -OVER : from, last = to >= long ? long + 6 : to, n = Math.round((last - first) / EVERY), every = (last - first) / n;
    return {
      in: CABLES, at: ROAD + first, every, stops: to < long, greens: greens.map(([a, b]) => [a - first, b - first]),
      path: Array.from({ length: n + 1 }, (_, i) => {
        const m = first + i * every, ends = Math.min(1, Math.max(0, m) / 50, Math.max(0, long - m) / 60), k = ends * ends * (3 - 2 * ends), [lat, up] = goes(Math.max(0, Math.min(long, m)));
        return [lat, LOW + (UP + up - LOW) * k];
      }),
    };
  });
  return {
    name: original.name,
    stretches: [
      { name: CABLES, len: ROAD, slope: -10, width: 18, wall: 2 },
      ...bends.map((x) => ({ ...x, width: wide, hung: true })),
      { len: LAND, slope: -11, width: Math.min(24, wide), to: 18, wall: 2.2 },
    ],
    strips: [], traps: [], hooks: [], cables,
  };
}

/** Lanes written out, a letter each EVERY m: `=` a rail, `+` a green one, `.` none. */
const lanes = (ways: string[], apart: number): Line[] => ways.flatMap((way, i) => [...way.matchAll(/[=+]+/g)].map((x) => ({
  from: x.index * EVERY, to: (x.index + x[0].length) * EVERY,
  // (none quite level with the next)
  goes: (m: number): [number, number] => [(i - (ways.length - 1) / 2) * apart, 0.5 * Math.sin(m / 34 + i * 2.1)],
  greens: [...x[0].matchAll(/\++/g)].map((g): [number, number] => [(x.index + g.index) * EVERY, (x.index + g.index + g[0].length) * EVERY]),
})));

/** The one of always: three rails, wide bends; each of them ends once, and further on there is another in its place. */
export const cablesOriginal: Piece = section({ name: CABLES }, [
  { len: 70, slope: -11, width: 0 },
  { len: 150, turn: 52, slope: -13, width: 0 },
  { len: 170, turn: -74, slope: -13, width: 0 },
  { len: 120, turn: 34, slope: -12, width: 0 },
  { len: 70, slope: -11, width: 0 },
], lanes([
  '=========+++==============......=======+++================',
  '================.........=======+++=======================',
  '====================+++===============......=======+++====',
], 6.5), 26);

/** Columpio, calm: m each bend is long, and degrees; how far apart its two rails go. */
const SWING = { long: 135, turn: [72, 84], apart: 8, green: 40 } as const;
function columpio(seed: number): Piece {
  const luck = parts(seed)('swing'), n = luck.rnd() < 0.5 ? 3 : 4;
  let side = luck.side();
  const bends: Stretch[] = [{ len: 60, slope: -11, width: 0 }], greens: [[number, number][], [number, number][]] = [[], []];
  for (let i = 0, m = 60; i < n; i++, m += SWING.long) {
    // (the first one gentler)
    bends.push({ len: SWING.long, turn: (side = -side) * Math.round(luck.between(...SWING.turn) * (i ? 1 : 0.75)), slope: -13, width: 0 });
    greens[luck.rnd() < 0.5 ? 0 : 1].push([m + 50, m + 50 + SWING.green]);
  }
  bends.push({ len: 70, slope: -11, width: 0 });
  const long = bends.reduce((k, x) => k + x.len, 0);
  return section({ name: CABLES }, bends, [-1, 1].map((k, i) => ({ from: 0, to: long, goes: (m) => [(k * SWING.apart) / 2, 0.4 * Math.sin(m / 40 + i * 2)], greens: greens[i] })), 24);
}

/** La trenza: m from one crossing to the next, and long; how high over the other one goes, clear of whoever hangs from it; between lanes. */
const BRAID = { first: 80, every: 90, long: 64, over: 4, apart: 6.5, green: 30 };
function trenza(seed: number): Piece {
  const luck = parts(seed)('braid'), n = luck.rnd() < 0.5 ? 5 : 6, at = [0, 1, 2], long = BRAID.first + n * BRAID.every + 70; // (at[rail] = its lane)
  const swaps = Array.from({ length: n }, (_, i) => ({ m: BRAID.first + i * BRAID.every, pair: i % 2 }));
  if (luck.rnd() < 0.5) for (const x of swaps) x.pair = 1 - x.pair;
  // each crossing: which two change places, and which of them goes over
  const moves = swaps.map(({ m, pair }) => {
    const a = at.indexOf(pair), b = at.indexOf(pair + 1), over = luck.rnd() < 0.5 ? a : b;
    (at[a] = pair + 1), (at[b] = pair);
    return { m, a, b, pair, over };
  });
  // one of them ends, right after its crossing; the greens, on what is left of each, between two crossings
  const dies = moves[n - 2], gone = luck.rnd() < 0.5 ? dies.a : dies.b, end = dies.m + BRAID.long + 40;
  const greens: [number, number][][] = [[], [], []];
  moves.slice(0, -1).forEach(({ m }, i) => {
    const r = Math.floor(luck.rnd() * 3), a = m + BRAID.long;
    if (r !== gone || i < n - 3) greens[r].push([a, a + BRAID.green]);
  });
  const goes = (r: number) => (m: number): [number, number] => {
    let lane = r, up = 0.4 * Math.sin(m / 40 + r * 2);
    for (const x of moves) {
      if (r !== x.a && r !== x.b) continue;
      const k = Math.max(0, Math.min(1, (m - x.m) / BRAID.long));
      lane += (r === x.a ? 1 : -1) * k * k * (3 - 2 * k);
      if (r === x.over) up += BRAID.over * Math.sin(Math.PI * k) ** 2;
    }
    return [(lane - 1) * BRAID.apart, up];
  };
  const side = luck.side(), some = Math.floor(long / 3), bends: Stretch[] = [{ len: some, turn: side * 22, slope: -13, width: 0 }, { len: long - some - 60, turn: -side * 26, slope: -14, width: 0 }, { len: 60, slope: -11, width: 0 }];
  return section({ name: CABLES }, bends, [0, 1, 2].map((r) => ({ from: 0, to: r === gone ? end : long, goes: goes(r), greens: greens[r] })), 26);
}

/** Relevos, wild: m from one rail to the next; how long they go side by side, time enough to change; between lanes, and how many. */
const RELAY = { every: 82, both: 72, apart: 6, lanes: 4, green: 26 };
function relevos(seed: number): Piece {
  const luck = parts(seed)('relay'), n = luck.rnd() < 0.5 ? 7 : 8, long = (n - 1) * RELAY.every + RELAY.both + 110, lines: Line[] = [];
  let lane = luck.rnd() < 0.5 ? 1 : 2, way = luck.side();
  for (let i = 0; i < n; i++) {
    const from = i * RELAY.every, last = i === n - 1, lat = (lane - (RELAY.lanes - 1) / 2) * RELAY.apart;
    // (the last one comes in to the middle, where the road is)
    lines.push({ from, to: last ? long : from + RELAY.every + RELAY.both, goes: (m) => { const k = last ? Math.max(0, Math.min(1, (m - long + 130) / 100)) : 0; return [lat * (1 - 0.6 * k * k * (3 - 2 * k)), 0.5 * Math.sin(i * 2.4)]; }, greens: i && i % 2 ? [[from + 16, from + 16 + RELAY.green]] : [] });
    if (luck.rnd() < 0.45) way = -way;
    if (lane + way < 0 || lane + way >= RELAY.lanes) way = -way;
    lane += way;
  }
  const side = luck.side(), a = Math.floor((long - 60) / 2);
  return section({ name: CABLES }, [{ len: a, turn: side * 24, slope: -17, width: 0 }, { len: long - 60 - a, turn: -side * 24, slope: -18, width: 0 }, { len: 60, slope: -12, width: 0 }], lines, 30);
}

/** Los Cables by its seed. */
export function cabled(original: Piece, seed: number): Piece {
  const kind = lineKind(seed);
  return kind === 'columpio' ? columpio(seed) : kind === 'trenza' ? trenza(seed) : kind === 'relevos' ? relevos(seed) : original;
}

type Cable = Track['cables'][number];
/** A rail at metre `s`: how far aside, and over the course's line (as at its nearest end, past it). */
export function cableAt({ s0, every, path }: Cable, s: number): { lat: number; up: number } {
  const last = path.length - 1, x = Math.max(0, Math.min(last, (s - s0) / every)), i = Math.min(last - 1, Math.floor(x)), k = x - i, at = (n: number) => path[Math.max(0, Math.min(last, n))];
  const through = (j: 0 | 1) => { // (smooth through all of its points)
    const a = at(i)[j], b = at(i + 1)[j], da = (b - at(i - 1)[j]) / 2, db = (at(i + 2)[j] - a) / 2, k2 = k * k, k3 = k2 * k;
    return a * (2 * k3 - 3 * k2 + 1) + da * (k3 - 2 * k2 + k) + b * (3 * k2 - 2 * k3) + db * (k3 - k2);
  };
  return { lat: through(0), up: through(1) };
}
/** Somewhere on the course between two of its samples. */
export function between(track: Track, s: number, lat: number, up: number): V3 {
  const i = Math.max(0, Math.min(track.length - 2, Math.floor(s))), a = onTrack(track.samples[i], lat, up);
  return add(a, sub(onTrack(track.samples[i + 1], lat, up), a), s - i);
}
/** Where a rail is, in the world. */
export const railAt = (track: Track, k: Cable, s: number): V3 => { const { lat, up } = cableAt(k, s); return between(track, s, lat, up); };
/** How hard it bends there, and which way: 1/m, toward the middle of the bend. */
export function bendAt(track: Track, k: Cable, s: number): V3 {
  const D = 5, a = railAt(track, k, s - D), b = railAt(track, k, s), c = railAt(track, k, s + D);
  return scale(add(sub(c, b), sub(a, b)), 1 / (D * D));
}
/** The rails that go on at least `least` m past metre `s`, the nearest to `lat` first; `side` = only those on that side of it. */
export const railsBy = (track: Track, s: number, lat: number, least = 0, side = 0): number[] => track.cables
  .flatMap((k, n) => { const off = cableAt(k, s).lat - lat; return s >= k.s0 && (k.stops ? k.s1 - s >= least : s <= k.s1) && (!side || off * side > 1) ? [{ n, far: Math.abs(off) }] : []; })
  .sort((a, b) => a.far - b.far).map((x) => x.n);

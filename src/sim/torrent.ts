// A tube full of water: the current takes you, faster than anything, and all you do is dodge the rocks in it. Each letter is a row of them, made of
// rocks grown out of its wall, broad there and thinner toward the middle; all in the row's own measures, so a seed can write any.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Placed, Stretch, TrapIn } from './track.ts';

export const TORRENT = 'Torrente', FLUME_R = 10;
type Rock = { spine: [number, number, number][]; way?: [number, number] };
/** Always the same "luck", -1..1, for the same number. */
const chance = (n: number): number => (Math.abs(Math.sin(n * 91.7 + 3.1) * 43758.5453) % 1) * 2 - 1;
/** `x` m across and `y` m along something that leans `deg` (0 = upright, 90 = lying, its far end to the right). */
const lean = (deg: number, x: number, y: number, r: number): [number, number, number] => {
  const a = (deg * Math.PI) / 180;
  return [Math.cos(a) * x + Math.sin(a) * y, -Math.sin(a) * x + Math.cos(a) * y, r];
};
/** A great spike out of the wall, `off` m off the middle, bent a little, its point well past it (`from` = 1 or -1, the side it grows from; 0 = by luck). It never
 * reaches the other wall: with something thick at both ends it looked like a post, or a bone. */
const spike = (deg: number, off: number, from = 0) => (n: number): Rock => {
  const side = from || (chance(n) > 0 ? 1 : -1), half = Math.sqrt(FLUME_R ** 2 - off ** 2) + 0.6, k = off ? 0.8 : 1, bend = 0.6 * chance(n + 0.5), at = (x: number, y: number, r: number) => lean(deg, off + x, -y * half * side, r);
  return { spine: [at(-bend, 1, 4.6 * k), at(0, 0.62, 3.3 * k), at(bend, 0.2, 2.3 * k), at(0, -0.22, 1.5 * k), at(-bend, -0.56, 0.6)] };
};
/** Four spikes at the corners of a cross, two that meet in the middle and two shorter. */
const cross = (deg: number) => [0, 1, 2, 3].map((i) => (n: number): Rock => {
  const a = deg + i * 90, x = 0.5 * chance(n + i), tip = (i % 2 ? -3.4 : -0.6) + 0.5 * chance(n + i * 3);
  return { spine: [lean(a, x, -FLUME_R - 0.6, 3.5), lean(a, -x, (tip - FLUME_R) / 2, 2.2), lean(a, 0, tip, 0.9)] };
});
/** A whole side shut, up to a little past the middle, by three great teeth: `deg` = where they point, the way out. */
const teeth = (deg: number) => [-6, 0, 6].map((x) => (n: number): Rock => {
  const root = -Math.sqrt(FLUME_R ** 2 - x ** 2) - 0.5, tip = (x ? -2.6 : -1.6) + chance(n + x) * 0.5, [side, up] = lean(deg, 0, 1, 0);
  return { spine: [lean(deg, x, root, 4.3), lean(deg, x * 0.97, root * 0.5 + tip * 0.5, 3.6), lean(deg, x * 0.9, tip, 1.9)], way: [side, up] };
});
/** The mouth of a cave: teeth all round, the way through by the middle. */
const mouth = Array.from({ length: 8 }, (_, i) => (n: number): Rock => {
  const deg = i * 45 + 22, [side, up] = lean(deg, 0, 1, 0);
  return { spine: [lean(deg, 0, -FLUME_R - 0.5, 4), lean(deg, 0, -8, 3.1), lean(deg, chance(n + i) * 0.4, -6.5 + chance(n + i * 3) * 0.5, 1.7)], way: [side, up] };
});
const ROWS: Record<string, ((n: number) => Rock)[]> = {
  I: [spike(0, 0)], '-': [spike(90, 0)], '/': [spike(45, 0)], '\\': [spike(-45, 0)],
  H: [spike(0, -5, 1), spike(0, 5, -1)], '=': [spike(90, -5, -1), spike(90, 5, 1)], N: [spike(45, -5, 1), spike(45, 5, -1)], Z: [spike(-45, -5, 1), spike(-45, 5, -1)], // (one, or a pair with a way between)
  '+': cross(0), X: cross(45),
  l: teeth(90), r: teeth(-90), d: teeth(0), u: teeth(180), // only by the right, by the left, over them, under them
  '#': mouth,
};
/** The rocks of rows `c`, each at its metre `at`. `n` = the luck of its rocks: another number, other rocks of the same kind. */
const hewn = (rows: { c: string; at: number; n: number }[]): Placed<TrapIn>[] => rows.flatMap(({ c, at, n }) => ROWS[c].map((rock, k) => ({ in: TORRENT, at, kind: 'crag', ...rock(n + k) })));
export const torrent = (rows: string, from: number, every: number): Placed<TrapIn>[] => hewn([...rows].map((c, i) => ({ c, at: from + i * every, n: i * 7 })));

export const TORRENTS = ['original', 'a los lados', 'barras', 'mixta'] as const;
/** Which of them a seed gives. */
export const torrentKind = (seed: number): (typeof TORRENTS)[number] => TORRENTS[Math.floor(seeded(seedOf(seed, 'kind'))() * TORRENTS.length)];
/** How wild a seed is, whichever its kind: the rows in each of its three acts, and m between them (never under 56: closer was too tight); how many sharp bends between acts, clear of rocks, their degrees and
 * radius; degrees an act bends, and how steep it is; how often a row sends you right across instead of a little further round; and how often a bar is a pair, or a cross. */
const MOODS = {
  tranquila: { rows: [4, 4, 4], every: 68, sharp: 0, close: [0, 0], radius: 1, wide: [22, 36], slope: [-10, -14], over: 0.15, pair: 0.5, cross: 0.12 },
  movida: { rows: [5, 4, 4], every: 62, sharp: 1, close: [72, 84], radius: 108, wide: [38, 52], slope: [-12, -20], over: 0.45, pair: 0.5, cross: 0.2 },
  desatada: { rows: [4, 5, 4], every: 56, sharp: 2, close: [88, 102], radius: 88, wide: [54, 68], slope: [-16, -27], over: 0.75, pair: 0.4, cross: 0.35 },
} as const;
export const torrentMood = (seed: number) => (Object.keys(MOODS) as (keyof typeof MOODS)[])[Math.floor(seeded(seedOf(seed, 'mood'))() * 3)];

const FIRST = 95, LAST = 12, REST = 32; // m from the mouth of the tube to its first row; of an act after its last row; and straight before and after a sharp bend (from one bend right into the other way, whoever hugs the wall comes out through it)
type Luck = ReturnType<ReturnType<typeof parts>>;
type Mood = (typeof MOODS)[keyof typeof MOODS];
type Way = 'lados' | 'barras' | 'cuevas';

/** What writes the rows, one letter each time, never the same twice in a row.
 * lados: a whole side shut, the way out going round (over, by one side, under...) or right across. barras: a screw, each bar an eighth of a turn on from the last, or lying across it. cuevas: in by the middle, out by the sides. */
function writer(luck: Luck, mood: Mood): (way: Way) => string {
  const turn = luck.side(), step = (now: number, n: number, far: number) => (((now + (luck.rnd() < mood.over ? far : turn)) % n) + n) % n;
  let side = Math.floor(luck.rnd() * 4), bar = Math.floor(luck.rnd() * 4), inside = false, crossed = false;
  return (way) => {
    if (way === 'lados') return 'ldru'[(side = step(side, 4, 2))];
    if (way === 'cuevas' && (inside = !inside)) return '#';
    const roll = luck.rnd(), was = bar;
    bar = step(bar, 4, 2);
    if ((crossed = !crossed && roll < (way === 'cuevas' && mood.sharp ? 0.6 : mood.cross))) return was % 2 ? '+' : 'X';
    return (roll > 1 - mood.pair ? 'HN=Z' : 'I/-\\')[bar];
  };
}

/** Torrente by its seed: the same way in and out; between them the tube winds in another way, with other rows. */
export function torrents(original: Piece, seed: number): Piece {
  const kind = torrentKind(seed);
  if (kind === 'original') return original;
  const old = original.stretches, mood = MOODS[torrentMood(seed)], part = parts(seed), road = part('road'), rock = part('rocks'), first = road.side(), write = writer(rock, mood);
  const acts: Way[] = kind === 'a los lados' ? ['lados', 'lados', 'lados'] : kind === 'barras' ? ['barras', 'barras', 'barras'] : rock.shuffled(['lados', 'barras', 'cuevas']);
  const sharp = new Set(road.shuffled([0, 1]).slice(0, mood.sharp)), tube = { width: old[2].width, flume: FLUME_R };
  const stretches: Stretch[] = [old[0], old[1]], rows: Parameters<typeof hewn>[0] = [];
  let end = old[0].len + old[1].len, slope = 0;
  const go = (x: Stretch) => (stretches.push(x), (end += x.len));
  go({ ...tube, len: FIRST, slope: old[2].slope });
  acts.forEach((way, i) => {
    // (the bars screw on, and so does the tube, always round the same way; the others wind)
    const side = kind === 'barras' || i % 2 === 0 ? first : -first, n = mood.rows[i], next = sharp.has(i), long = next || i === 2 ? (n - 1) * mood.every + LAST : n * mood.every;
    for (let k = 0; k < n; k++) rows.push({ c: write(way), at: end + k * mood.every, n: Math.floor(rock.rnd() * 1000) * 11 });
    slope = Math.round(road.between(mood.slope[0], mood.slope[1]));
    go({ ...tube, len: long, turn: side * Math.round((road.between(mood.wide[0], mood.wide[1]) * long) / (mood.rows[0] * mood.every)), slope });
    if (!next) return;
    go({ ...tube, len: REST, slope });
    const angle = Math.round(road.between(mood.close[0], mood.close[1]));
    go({ ...tube, len: Math.round((angle * Math.PI * mood.radius) / 180), turn: (kind === 'barras' ? side : -side) * angle, slope });
    go({ ...tube, len: REST, slope });
  });
  go(old[6]);
  stretches.push(...old.slice(7));
  const out = old.slice(0, 7).reduce((a, x) => a + x.len, 0);
  return { ...original, stretches, traps: [...hewn(rows), ...original.traps.filter((x) => x.kind !== 'crag').map((x) => ({ ...x, at: x.at - out + end }))] };
}

// Floors of arrows by a seed: big tiles that take you where they point. A map is grown backwards from its way out, each new tile pointing at one already
// there: wherever you are, however you got there, you end up out of it, and no loop can come out.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Placed, Stretch, TrapIn } from './track.ts';

export const MAZE = 'Flechas', COLS = 7, SIZE = 7;
export const MAZES = ['original', 'de lado a lado', 'de regreso', 'por pisos'] as const;
/** Which of them a seed gives. */
export const mazeKind = (seed: number): (typeof MAZES)[number] => MAZES[Math.floor(seeded(seedOf(seed, 'kind'))() * MAZES.length)];
/** How wild a seed is, whichever its kind: the rows of the one great floor, the most tiles anyone goes over in it, and how many sweeps across, or how many red ones in a row, every slow way has;
 * and with several floors, how many, their rows and most tiles, m of plain floor between them, and how many columns aside the next quick way in is (least, most). */
const MOODS = {
  tranquila: { rows: 10, most: 28, sweeps: 2, back: 3, floors: 2, short: 5, few: 14, rest: 50, aside: [0, 2] },
  movida: { rows: 12, most: 37, sweeps: 3, back: 5, floors: 3, short: 5, few: 14, rest: 46, aside: [1, 3] },
  desatada: { rows: 14, most: 45, sweeps: 4, back: 7, floors: 3, short: 7, few: 15, rest: 42, aside: [2, 4] },
} as const;
export const mazeMood = (seed: number) => (Object.keys(MOODS) as (keyof typeof MOODS)[])[Math.floor(seeded(seedOf(seed, 'mood'))() * 3)];

/** How a map grows: how likely each arrow is (on, aside, back), how much likelier to go on as the one it points at, and how often it goes on from the last tile. */
interface Style { on: number; aside: number; back: number; keep: number; long: number }
const SWEEP: Style = { on: 1, aside: 3, back: 0.15, keep: 4, long: 0.95 }, RETURN: Style = { on: 2, aside: 0.6, back: 2, keep: 5, long: 0.9 }, MIXED: Style = { on: 1, aside: 1, back: 0.7, keep: 1, long: 0.7 };
type Luck = ReturnType<ReturnType<typeof parts>>;
/** A map; its two quick columns are `quick` and the next; everything comes out by column `out`. */
interface Floor { rows: string[]; quick: number; out: number }

/** One try: the quick lane first, two columns wide, from column `lane` on, with `jogs` steps aside; then the rest, out of its lower end. Null if some tile was left without a way. */
function grow(luck: Luck, n: number, style: Style, most: number, lane: number, jogs: number): (Floor & { steps: number[] }) | null {
  const { rnd } = luck, way: string[] = Array(n * COLS).fill(''), far: number[] = Array(n * COLS).fill(0), tips: number[] = [];
  const put = (at: number, w: string, to: number) => ((way[at] = w), (far[at] = to + 1));
  const turns = new Set(luck.shuffled(Array.from({ length: n - 1 }, (_, i) => i + 1)).slice(0, jogs)), out = lane === 0 ? 1 : lane === COLS - 2 ? lane : lane + Math.floor(rnd() * 2); // (never along a wall)
  let c = out, d = 0;
  for (let r = n - 1; r >= 0; r--) {
    put(r * COLS + c, 'F', d++);
    if (r > n - 4) tips.push(r * COLS + c);
    if (!turns.has(r) && r > 0) continue;
    c = 2 * lane + 1 - c;
    put(r * COLS + c, c === lane ? 'R' : 'L', d++);
  }
  if (rnd() < 0.5) tips.reverse();
  while (tips.length) {
    const i = rnd() < style.long ? tips.length - 1 : Math.floor(rnd() * tips.length), at = tips[i], col = at % COLS;
    const near = ([['F', at - COLS, at >= COLS, style.on], ['B', at + COLS, at + COLS < way.length, style.back], ['R', at - 1, col > 0, style.aside], ['L', at + 1, col < COLS - 1, style.aside]] as const)
      .filter(([, to, there]) => there && !way[to]).map(([w, to, , p]) => ({ w, to, p: p * (w === way[at] ? style.keep : 1) }));
    if (!near.length || far[at] >= most) {
      tips.splice(i, 1);
      continue;
    }
    let k = rnd() * near.reduce((a, x) => a + x.p, 0);
    const next = near.find((x) => (k -= x.p) < 0) ?? near[near.length - 1];
    put(next.to, next.w, far[at]);
    tips.push(next.to);
  }
  // whatever was left shut in goes out by the shortest way beside it
  for (let more = true; more; ) {
    more = false;
    for (let at = 0; at < way.length; at++) {
      if (way[at]) continue;
      const col = at % COLS, next = ([['R', at + 1, col < COLS - 1], ['L', at - 1, col > 0], ['F', at + COLS, at + COLS < way.length], ['B', at - COLS, at >= COLS]] as const)
        .filter(([, to, there]) => there && way[to] && far[to] < most).sort((a, b) => far[a[1]] - far[b[1]])[0];
      if (next) put(at, next[0], far[next[1]]), (more = true);
    }
  }
  return way.includes('') ? null : { rows: Array.from({ length: n }, (_, r) => way.slice(r * COLS, (r + 1) * COLS).join('')), quick: lane, out, steps: far.slice(0, COLS) };
}

/** The tiles you go over, one letter each, coming in by column `c`. */
export function wayOut(rows: readonly string[], c: number): string {
  let way = '';
  for (let r = 0; r < rows.length && way.length < 99; ) {
    const w = rows[r][c];
    way += w;
    if (w === 'F') r++;
    else if (w === 'B') r--;
    else c += w === 'R' ? 1 : -1;
  }
  return way;
}

/** A map as asked for: only its two quick columns are quick, the rest at least `later` tiles longer, and each of those as `odd` wants it. */
function map(luck: Luck, n: number, style: Style, most: number, jogs: number, later: number, odd: (way: string) => boolean, lane: () => number): Floor {
  for (;;) {
    const x = grow(luck, n, style, most, lane(), jogs);
    if (!x) continue;
    const slow = x.steps.flatMap((s, c) => (c === x.quick || c === x.quick + 1 ? [] : [{ s, c }])), quick = Math.max(x.steps[x.quick], x.steps[x.quick + 1]);
    if (slow.every(({ s, c }) => s >= quick + later && odd(wayOut(x.rows, c)))) return x;
  }
}
const longest = (way: string, runs: RegExp) => Math.max(0, ...(way.match(runs) ?? []).map((x) => x.length));

/** Flechas by its seed: the road opens and closes as it did; between, one great floor with another map, or several short ones with plain floor between them, to choose again. */
export function mazes(original: Piece, seed: number): Piece {
  const kind = mazeKind(seed);
  if (kind === 'original') return original;
  const mood = MOODS[mazeMood(seed)], luck = parts(seed)('map'), [opens, wide, closes] = original.stretches, old = original.traps.find((x) => x.kind === 'arrows')!;
  const floors: Floor[] = [];
  if (kind === 'por pisos') {
    for (let i = 0; i < mood.floors; i++) {
      const from = floors.at(-1)?.out, aside = (c: number) => (from === undefined ? mood.aside[0] : Math.min(Math.abs(c - from), Math.abs(c + 1 - from)));
      const lanes = Array.from({ length: COLS - 1 }, (_, c) => c).filter((c) => aside(c) >= mood.aside[0] && aside(c) <= mood.aside[1]);
      floors.push(map(luck, mood.short, MIXED, mood.few, 1, 3, () => true, () => lanes[Math.floor(luck.rnd() * lanes.length)]));
    }
  } else {
    const lane = luck.side() < 0 ? 0 : COLS - 2, sweeps = kind === 'de lado a lado';
    floors.push(map(luck, mood.rows, sweeps ? SWEEP : RETURN, mood.most, 3, 8, sweeps ? (w) => (w.match(/R{3,}|L{3,}/g) ?? []).length >= mood.sweeps : (w) => longest(w, /B+/g) >= mood.back, () => lane));
  }
  const traps: Placed<TrapIn>[] = [];
  let end: number = old.at;
  floors.forEach(({ rows }, i) => {
    if (i) end += mood.rest;
    traps.push({ in: MAZE, at: end, kind: 'arrows', rows, size: SIZE });
    end += rows.length * SIZE;
  });
  const out = old.kind === 'arrows' ? old.at + old.rows.length * old.size : 0, more = end - out, stretches: Stretch[] = [opens, { ...wide, len: wide.len + more }, closes];
  // (a map lets everyone out by the same column: one capsule right in front of it, the rest beside it, as close together as anywhere else)
  const exit = (floors.at(-1)!.out + 0.5 - COLS / 2) * SIZE, side = exit < 0 ? -1 : 1, last = Math.abs(exit) + (Math.abs(exit) < 10 ? 4.8 : 0);
  const row = original.traps.filter((x) => x.kind === 'capsule').map((x, k) => ({ ...x, at: x.at + more, lat: side * (last - k * 4.8) }));
  return { ...original, stretches, traps: [...row, ...original.traps.filter((x) => x !== old && x.kind !== 'capsule').map((x) => ({ ...x, at: x.at + more })), ...traps] };
}

// A stampede: flocks of round sheep running down the course, slower than you, so it is always you who catches up with them. Where each one is comes only out of the race clock.
// They come out of a cave beside the course, jump in over the wall, run down it and leave the same way.
// By its seed: the original; the same on a shorter road, of 500 or 350 m (corta); or five of its flocks run as one, the sheep as far apart as ever (juntos). One thing each, and no more kinds (user, 2026-12-30).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Placed, TrapIn } from './track.ts';

export type Herd = Extract<TrapIn, { kind: 'herd' }>;
/** One of them: which flock (they never end), its place in it, and its number; m on from the start of their way; aside; m up in a jump, and whether it is going up (1) or down (-1) in it; m/s aside; which way it looks, -1..1 (0 = straight on). */
export interface Sheep { n: number; i: number; row: number; col: number; on: number; lat: number; up: number; rises: number; side: number; looks: number }

/** A flock. Sheep abreast, each row half a place aside from the next; m from a row to the next; how thick one is, and how high its middle, m; the room they leave by the wall, m; and how far from its place each may be, aside and on, m: a crowd, no files. */
export const FLOCK = { abreast: 6, row: 3.8, r: 1.1, high: 1.25, wall: 1.5, loose: 0.5, off: 0.8 };
/** Coming and going: m they run beside the course, m the jump takes, how high it is, how far from the wall the nearest runs, and from one to the next there. */
export const PEN = { run: 14, jump: 20, high: 5.5, out: 8.4, apart: 2.6 };

const MIDDLE = (FLOCK.abreast - 1) / 2;
const mod = (a: number, b: number): number => ((a % b) + b) % b;
const ease = (k: number): number => k * k * (3 - 2 * k);
/** Always the same luck for the same sheep, -1..1. */
const loose = (n: number, row: number, col: number, what: number): number => {
  const x = Math.sin((mod(n, 97) * 31 + row * 7 + col) * 12.9898 + what * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

/** One of them at that time; null = there is none in that place, it hasn't come yet, or has gone. On the course they only run on, straight: what you see from afar is what you get to. */
export function sheep(d: Herd, n: number, row: number, col: number, time: number): Sheep | null {
  if (d.flocks[mod(n, d.flocks.length)][row]?.[col] !== '#') return null;
  const on = time * d.speed - n * d.every - row * FLOCK.row + loose(n, row, col, 1) * FLOCK.off, long = d.hz * 2;
  if (on < 0 || on > long) return null;
  let lat = (col - MIDDLE + (row % 2 ? 0.25 : -0.25)) * ((d.half - FLOCK.wall - FLOCK.loose) / (MIDDLE + 0.25)) + loose(n, row, col, 2) * FLOCK.loose, side = 0, up = 0, rises = 0, looks = 0;
  const far = Math.min(on, long - on); // (coming and going are the same thing, backwards)
  if (far < PEN.run + PEN.jump) {
    const way = Math.sign(col - MIDDLE), out = way * (d.half + PEN.out + Math.abs(col - MIDDLE) * PEN.apart), k = Math.max(0, (far - PEN.run) / PEN.jump), sign = on < long / 2 ? 1 : -1;
    side = ((lat - out) * 6 * k * (1 - k) * d.speed * sign) / PEN.jump;
    lat = out + (lat - out) * ease(k);
    up = 4 * k * (1 - k) * PEN.high;
    rises = k > 0 && k < 1 ? (1 - 2 * k) * sign : 0;
    looks = k ? -way * sign * (1 - k) : 0;
  }
  return { n, i: row * FLOCK.abreast + col, row, col, on, lat, up, rises, side, looks };
}

/** How many rows the longest flock has. */
export const rowsOf = (d: Herd): number => Math.max(...d.flocks.map((x) => x.length));
/** The flocks on their way now, the furthest on first. */
export function flocks(d: Herd, time: number): number[] {
  const first = Math.ceil((time * d.speed - 2 * d.hz - rowsOf(d) * FLOCK.row) / d.every), last = Math.floor((time * d.speed) / d.every);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
}
/** Those less than about `reach` m along the course from a place, `on` m into their way. */
export function around(d: Herd, on: number, reach: number, time: number): Sheep[] {
  const out: Sheep[] = [];
  for (const n of flocks(d, time)) {
    const row = (time * d.speed - n * d.every - on) / FLOCK.row, far = (reach + FLOCK.off) / FLOCK.row;
    for (let r = Math.max(0, Math.ceil(row - far)); r <= Math.min(rowsOf(d) - 1, Math.floor(row + far)); r++) for (let c = 0; c < FLOCK.abreast; c++) {
      const x = sheep(d, n, r, c, time);
      if (x) out.push(x);
    }
  }
  return out;
}

const ROWS = [7, 8, 9, 10], SPACE = 13; // rows of each flock; and m of bare floor after the longest: room to come down and jump again
const HOLE = { every: 3, wide: 2, long: 2 }; // one in so many rows a hole starts: sheep across, and rows

/** A stampede `long` m long from metre `at` of a course `width` m wide: flock after flock from wall to wall, to go over, with holes here and there to fall into. `sizes` = the rows a flock may have. */
export function stampede(name: string, { at, long, width, sizes = ROWS }: { at: number; long: number; width: number; sizes?: number[] }, seed = 1): Placed<TrapIn>[] {
  const flocks = Array.from({ length: 6 }, (_, n) => {
    const rnd = seeded(seedOf(seed, 'flock', n)), rows = sizes[Math.floor(rnd() * sizes.length)], map = Array.from({ length: rows }, () => Array(FLOCK.abreast).fill('#'));
    for (let row = 1 + Math.floor(rnd() * 2), last = -9; row < rows - 1; row += HOLE.every) {
      let col = Math.floor(rnd() * (FLOCK.abreast - HOLE.wide + 1));
      while (Math.abs(col - last) < HOLE.wide) col = (col + HOLE.wide + 1) % (FLOCK.abreast - HOLE.wide + 1); // (never one behind another: it would be a way through)
      for (let r = row; r < Math.min(rows, row + HOLE.long); r++) for (let c = col; c < col + HOLE.wide; c++) map[r][c] = '.';
      last = col;
    }
    return map.map((x) => x.join(''));
  });
  return [{ in: name, at: at + long / 2, kind: 'herd', hz: long / 2, half: width / 2, speed: 20, every: Math.max(...sizes) * FLOCK.row + SPACE, flocks }];
}

export const HERD = 'La estampida';
export const HERDS = ['original', 'corta', 'juntos'] as const;
/** Which of them a seed gives. */
export const herdKind = (seed: number): (typeof HERDS)[number] => (seed ? HERDS[Math.floor(seeded(seedOf(seed, 'kind'))() * HERDS.length)] : 'original');

const JOINED = 43; // rows: five flocks in one; all the same, so that between two there is only the floor to come down and jump again
/** M of road before the caves they come out of, and after those they leave by; and the bends of the short ones, 500 and 350 m. */
const ENDS = { before: 40, after: 20 }, SHORTS = [[{ len: 80 }, { len: 130, turn: 30 }, { len: 190, turn: -60 }, { len: 100, turn: 30 }], [{ len: 60 }, { len: 90, turn: 25 }, { len: 130, turn: -50 }, { len: 70, turn: 25 }]];

export function herds(original: Piece, seed: number): Piece {
  const kind = herdKind(seed);
  if (kind === 'original') return original;
  const { slope, width, wall } = original.stretches[0], stretches = kind === 'corta' ? SHORTS[Math.floor(parts(seed)('length').rnd() * SHORTS.length)].map((x, i) => ({ ...(i ? {} : { name: HERD }), ...x, slope, width, wall })) : original.stretches;
  const long = stretches.reduce((n, x) => n + x.len, 0) - ENDS.before - ENDS.after;
  return { ...original, stretches, traps: stampede(HERD, { at: ENDS.before, long, width, ...(kind === 'juntos' && { sizes: [JOINED] }) }, seed) };
}

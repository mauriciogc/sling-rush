// Rodillo by its seed: logs rolling from wall to wall, in clearly different ways, with bends and rings to go in or out of them faster.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { HookIn, Placed, Stretch, TrapIn } from './track.ts';

const SLOPE = -10, WIDE = 22, OPEN = 32, WALL = 2.4; // OPEN = the road for the huge ones
const BEND = 90; // m, always clear of logs
const RING = { up: 4.2, floats: true, lat: 5.5 };
export const LOGS = ['original', 'seguidos', 'enormes', 'mezclados', 'dos aros'] as const;
/** Which of them a seed gives. */
export const logsKind = (seed: number): (typeof LOGS)[number] => LOGS[Math.floor(seeded(seedOf(seed, 'kind'))() * LOGS.length)];

interface Log { r: number; hh: number; travel: number; speed: number; phase: number }

export function logs(original: Piece, seed: number): Piece {
  const { name } = original, kind = logsKind(seed);
  if (kind === 'original') return original;
  const part = parts(seed);
  const row = part('logs'), road = part('road'), rings = part('rings'), turn = () => 2 * Math.PI * row.rnd();
  const stretches: Stretch[] = [], traps: Placed<TrapIn>[] = [], hooks: Placed<HookIn>[] = [];
  let end = 0;
  const go = (len: number, more: Partial<Stretch> = {}) => { stretches.push({ len, slope: SLOPE, width: WIDE, wall: WALL, ...more }); end += len; };
  const good = (at: number, lat: number) => hooks.push({ ...RING, in: name, at: Math.round(at), lat, from: 27, out: 5 });
  /** A bend, and the side its inside is on. */
  const bend = (): number => { const side = road.side(); go(BEND, { turn: Math.round(road.between(48, 65)) * side }); return side; };

  if (kind === 'dos aros') { // a bend with a good ring and a fake, one a little further on: the good one is always inside the bend
    go(45);
    const side = bend(), first = 80, second = first + Math.round(rings.between(14, 22)), [real, fake] = rings.rnd() < 0.5 ? [first, second] : [second, first];
    const at = [178, 236, 294], long = 330;
    go(long - end);
    traps.push(...at.map((m): Placed<TrapIn> => ({ in: name, at: m, kind: 'roller', r: 3.6, hh: 8, travel: 6.5, speed: row.between(1.6, 2.3), phase: turn() })));
    good(real, RING.lat * side);
    // anywhere at all: the section before, right by a log, or past them all
    const spots = [-Math.round(rings.between(25, 45)), Math.round(rings.between(20, 60)), at[0], 207, at[1], 265, at[2], long - 14];
    hooks.push({ ...RING, in: name, at: fake, lat: -RING.lat * side, from: 20, out: 0, reach: 24, trick: spots.map((m) => m - fake) });
  } else {
    const short = (speed: number, phase = turn()): Log => ({ r: 3.2, hh: 2.8, travel: 7, speed, phase }), long = (speed: number): Log => ({ r: 3.6, hh: 8, travel: 6.5, speed, phase: turn() });
    let all: Log[];
    if (kind === 'seguidos') { // short ones, one right after another, each a beat behind the one before: a weave
      const speed = row.between(1.7, 2.1), first = turn(), beat = row.between(1.2, 2.4) * row.side();
      all = Array.from({ length: 8 + Math.floor(row.rnd() * 3) }, (_, i) => short(speed, first + i * beat));
    } else if (kind === 'enormes') { // huge ones, each at a pace of its own
      all = row.shuffled([0.8, 1.15, 1.5, 1.85]).map((speed) => ({ r: 5.6, hh: 11, travel: 9.4, speed: speed * row.between(0.94, 1.06), phase: turn() }));
    } else { // short and long, normal and fast
      all = row.shuffled([short(row.between(1.6, 2)), short(row.between(2.6, 3)), short(row.between(2.6, 3)), long(row.between(1.5, 1.9)), long(row.between(1.5, 1.9)), long(row.between(2.3, 2.6))]);
    }
    const huge = kind === 'enormes', width = huge ? OPEN : WIDE, clear = huge ? 46 : 28; // m free between one log and the next
    const where = (['antes', 'en medio', 'después'] as const)[Math.floor(rings.rnd() * 3)], middle = Math.floor(all.length / 2);
    go(30);
    if (where === 'antes') good(end + BEND / 2, RING.lat * bend()); // to go in fast
    if (huge) go(30, { to: OPEN });
    const from = end;
    let at = end + (huge ? 0 : 10);
    all.forEach((log, i) => {
      const half = log.hh + log.r;
      at += clear;
      if (i === middle && where === 'en medio') good(at - clear / 2, (RING.lat + (width - WIDE) / 2) * rings.side()); // between two logs: with luck they line up
      traps.push({ in: name, at: Math.round(at + half), kind: 'roller', ...log });
      at += half * 2;
    });
    go(Math.round(at + 16 - from), { width });
    if (huge) go(30, { width: OPEN, to: WIDE });
    if (where === 'después') good(end + BEND / 2, RING.lat * bend()); // to come out fast
    go(24);
  }
  return { name, stretches: stretches.map((x, i) => (i ? x : { ...x, name })), strips: [], traps, hooks };
}

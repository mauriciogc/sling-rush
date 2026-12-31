// The river: how fast its water goes at each spot, and how high it stands. Pure functions of the place and the race clock.
import type { Sample, Track } from './track.ts';
import type { Trap } from './traps.ts';

/** m/s of the plain water, of the smooth dark streaks and of the foam by the banks, where the river is `wide`; narrower, faster (`squeeze`), and never slower than `least` ×. */
const FLOW = { plain: 26, fast: 43, foam: 15, wide: 26, squeeze: 0.4, least: 0.9 };
const FOAM = 3.6; // m of foam by each bank
const FADE = 14; // m a streak takes to begin, and to die out
const CARRY = 0.75; // how much a streak takes you along sideways with it
/** A rock parts the water: from `from` m before it, up to this fast aside, m/s, on whoever would hit it (and `room` m more). */
const PART = { from: 24, side: 26, room: 1.4 };
/** The chop: it runs with the water, m/s, or at speed it would be a shudder. */
const CHOP = { high: 0.24, speed: 34 };
/** With islands in it, from this far before the first to this far past the last, the water follows the banks as they open and close, m. */
const DELTA = 170;
/** Shallower than this it is only a wet floor, m. */
export const SHALLOW = 0.7;

const smooth = (k: number): number => {
  const x = Math.max(0, Math.min(1, k));
  return x * x * (3 - 2 * x);
};

export interface Flow { on: number; side: number /* right + */; fast: number /* 0..1, how much of a streak it is */; foam: number /* 0..1 */ }

/** Where a streak's middle is at metre `s`, how much it goes aside per metre, and how strong it is there. */
export function streakAt(k: Track['streaks'][number], s: number): { lat: number; goes: number; strong: number } | null {
  const { path } = k, last = path.length - 1;
  if (s < path[0].s || s > path[last].s) return null;
  const i = Math.min(last - 1, path.findIndex((_, n) => s <= path[n + 1].s)), a = path[i], b = path[i + 1], x = (s - a.s) / (b.s - a.s);
  return { lat: a.lat + (b.lat - a.lat) * smooth(x), goes: ((b.lat - a.lat) * 6 * x * (1 - x)) / (b.s - a.s), strong: smooth(Math.min(s - path[0].s, path[last].s - s) / FADE) };
}

/** An island at metre `s`: its middle, half as wide as it is, and how much each of its sides goes aside per metre. */
export function isleAt(k: Track['isles'][number], s: number): { lat: number; half: number; left: number; right: number } | null {
  if (s < k.s0 || s > k.s1) return null;
  const { path } = k, i = Math.min(path.length - 2, path.findIndex((_, n) => s <= path[n + 1].s)), a = path[i], b = path[i + 1], x = (s - a.s) / (b.s - a.s), on = smooth(x), rate = (6 * x * (1 - x)) / (b.s - a.s);
  const aside = (b.lat - a.lat) * rate, wider = (b.half - a.half) * rate;
  return { lat: a.lat + (b.lat - a.lat) * on, half: a.half + (b.half - a.half) * on, left: aside - wider, right: aside + wider };
}
/** The arm of the river `lat` is in at metre `s`: its two banks, and how much each goes aside per metre. On an island, the nearest one. */
export interface Arm { a: number; b: number; goesA: number; goesB: number }
export function armAt(track: Track, s: number, lat: number): Arm {
  const S = track.samples, i = Math.max(0, Math.min(track.length - 2, Math.floor(s))), grows = S[i + 1].half - S[i].half, half = S[i].half + grows * Math.max(0, Math.min(1, s - i));
  const arm = { a: -half, b: half, goesA: -grows, goesB: grows };
  for (const k of track.isles) {
    const isle = isleAt(k, s);
    if (!isle) continue;
    if (lat < isle.lat) isle.lat - isle.half < arm.b && ((arm.b = isle.lat - isle.half), (arm.goesB = isle.left));
    else if (isle.lat + isle.half > arm.a) (arm.a = isle.lat + isle.half), (arm.goesA = isle.right);
  }
  return arm;
}
/** All its arms there, left to right. */
export const armsAt = (track: Track, s: number): Arm[] => [...track.isles.flatMap((k) => isleAt(k, s)?.lat ?? []).sort((x, y) => x - y).map((lat) => lat - 1e-6), Infinity].map((lat) => armAt(track, s, lat));

/** The water at `lat` of metre `s`, without what the rocks do to it. */
export function flowAt(track: Track, s: number, lat: number): Flow {
  const delta = track.isles.some((k) => s > k.s0 - DELTA && s < k.s1 + DELTA), { half } = track.samples[Math.max(0, Math.min(track.length - 1, Math.round(s)))];
  const { a, b, goesA, goesB } = delta ? armAt(track, s, lat) : { a: -half, b: half, goesA: 0, goesB: 0 }, squeeze = Math.max(FLOW.least, (FLOW.wide / (b - a)) ** FLOW.squeeze);
  let fast = 0, goes = 0;
  for (const k of track.streaks) {
    const c = streakAt(k, s), strong = c ? c.strong * smooth((k.half - Math.abs(lat - c.lat)) / (k.half * 0.5)) : 0;
    if (c && strong > fast) (fast = strong), (goes = c.goes);
  }
  const foam = smooth(1 - Math.min(lat - a, b - lat) / FOAM) * (1 - fast);
  const on = (FLOW.plain + (FLOW.fast - FLOW.plain) * fast + (FLOW.foam - FLOW.plain) * foam) * squeeze;
  const banks = goesA + (goesB - goesA) * Math.max(0, Math.min(1, (lat - a) / (b - a)));
  return { on, side: goes * on * CARRY * fast + on * banks * (1 - CARRY * fast), fast, foam };
}
/** And with it: it parts round each rock and takes you past. */
export function flow(track: Track, near: Trap[], s: number, lat: number): Flow {
  const f = flowAt(track, s, lat);
  for (const { def, s: at, lat: mid } of near) {
    const ahead = at - s, off = lat - mid;
    if (def.kind !== 'rock' || ahead < 0 || ahead > PART.from) continue;
    f.side += (off < 0 ? -1 : 1) * PART.side * (1 - ahead / PART.from) * smooth((def.r + 0.6 + PART.room - Math.abs(off)) / PART.room);
  }
  return f;
}
/** How high the water stands over the floor. */
export function level(f: Sample, s: number, lat: number, time: number): number {
  const x = s - CHOP.speed * time;
  return f.deep + CHOP.high * Math.min(1, f.deep / 2) * (Math.sin(x * 0.42 + lat * 0.25) + 0.6 * Math.sin(x * 0.27 - lat * 0.5));
}

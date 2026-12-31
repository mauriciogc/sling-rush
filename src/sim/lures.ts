// The rings a seed adds to what a section already has: good ones inside a bend or over a gap that had none; fakes hung over the floor once most of the traps are behind you,
// that mostly throw you back among them, and now and then on (before the traps, they nearly always gained you time). Never in the original (seed 0), nor every time: whoever knows the section can't know where they are.
import { BENDS } from './bends.ts';
import { COLORS } from './colors.ts';
import { DOORS } from './doors.ts';
import { FINAL } from './finals.ts';
import { HERD } from './herd.ts';
import { RAMP } from './leaps.ts';
import { TALL } from './leaves.ts';
import { LEDGE } from './ledges.ts';
import type { Piece } from './pieces.ts';
import { PINBALL } from './pinball.ts';
import { PRESSES } from './presses.ts';
import { ROTORS } from './rotors.ts';
import { parts } from './seed.ts';
import type { HookIn, Placed } from './track.ts';
import { TRAFFIC } from './traffic.ts';

type Ring = Omit<Placed<HookIn>, 'in'>;
type Luck = ReturnType<ReturnType<typeof parts>>;

const GOOD = { up: 4.2, from: 27, out: 5, floats: true }, OVER = { up: 11, from: 24, out: 1, floats: true };
const FAKE = { up: 4.2, lat: 4.5, from: 20, out: 0, floats: true, reach: 24 };
const OUT = 1.6; // m beyond the edge, on an arm from the wall

/** Inside the bend that goes over metre `m`, on an arm from its wall. */
function inside(p: Piece, m: number): Ring {
  let at = 0;
  const x = p.stretches.find((s) => (at += s.len) > m)!;
  if (!x.turn) throw new Error(`${p.name}: no bend at ${m}`);
  return { ...GOOD, at: m, lat: Math.sign(x.turn) * (x.width / 2 + OUT) };
}
/** Hanging over the middle of its last gap. */
function over(p: Piece): Ring {
  let end = 0, at = -1;
  for (const x of p.stretches) (end += x.len), x.gap && (at = Math.round(end - x.len / 2));
  return { ...OVER, at };
}
/** The middle of each bend at least this sharp, degrees a metre. */
function bends(p: Piece, sharp: number): number[] {
  let end = 0;
  return p.stretches.flatMap((x) => ((end += x.len), Math.abs(x.turn ?? 0) / x.len >= sharp ? [Math.round(end - x.len * 0.45)] : []));
}
/** A fake at metre `at`, to either side; `spots` are metres of the section. */
const fake = (luck: Luck, at: number, spots: number[]): Ring => ({ ...FAKE, at, lat: FAKE.lat * luck.side(), trick: spots.map((x) => x - at) });
const long = (p: Piece): number => p.stretches.reduce((n, x) => n + x.len, 0);
/** Metres of the section counted from its end. */
const back = (p: Piece, ...m: number[]): number[] => m.map((x) => long(p) - x);
/** A fake halfway between two rows of traps, `k` from the last one: it throws you between those before it, or past them all. */
function amid(luck: Luck, p: Piece, k: number): Ring {
  const rows = [...new Set(p.traps.map((x) => x.at))].sort((a, b) => a - b), mid = (i: number) => Math.round((rows[i - 1] + rows[i]) / 2), i = rows.length - k;
  return fake(luck, mid(i), [mid(i - 2), mid(i - 1), long(p) - 8]);
}
const some = <T>(luck: Luck, all: T[], n: number): T[] => luck.shuffled(all).slice(0, n);

/** By section: how often its seed changes its rings (0..1), and all it has then. */
const LURES: Record<string, { often: number; put: (p: Piece, kind: string, luck: Luck) => Ring[] }> = {
  // three good ones in a row, and one of them isn't: on its post, as the others
  [BENDS]: { often: 0.5, put: (p, kind, luck) => {
    const liar = Math.floor(luck.rnd() * p.hooks.length);
    return kind === 'original' ? p.hooks.map((h, i) => (i === liar ? { ...h, from: FAKE.from, out: FAKE.out, reach: FAKE.reach, trick: [20, 120, 235, 322].map((x) => x - h.at) } : h)) : p.hooks;
  } },
  // over its last jump (over each, the strides went by without a stride)
  [RAMP]: { often: 0.6, put: (p, kind) => (kind === 'rizo' ? [] : [over(p)]) },
  // out of the pins at last... and back among them
  [PINBALL]: { often: 0.6, put: (p, kind, luck) => (kind === 'camino' ? [inside(p, 150), fake(luck, 188, [96, 138, 160, 198])] : [fake(luck, 84, [16, 38, 60, 91])]) },
  [ROTORS]: { often: 0.6, put: (_, kind, luck) => (kind === 'reloj' ? [] : [kind === 'engranes' ? fake(luck, 173, [73, 123, 146, 285]) : fake(luck, 112, [8, 60, 74, 128])]) },
  Rodillo: { often: 0.6, put: (p, kind, luck) => { const side = luck.side(); return p.hooks.map((h) => (kind === 'original' ? { ...h, lat: h.lat! * side } : h)); } },
  Hongos: { often: 0.6, put: (_, __, luck) => [fake(luck, 284, [193, 221, 249, 294])] },
  // over their backs, holding on; or back down onto them
  [HERD]: { often: 0.75, put: (p, _, luck) => [...some(luck, bends(p, 0.29), 1).map((m) => inside(p, m)), ...(luck.rnd() < 0.6 ? [fake(luck, long(p) - 20, back(p, 130, 90, 60, 5))] : [])] },
  'El Asedio': { often: 0.6, put: (p, kind) => [...p.hooks, ...(kind === 'original' ? [inside(p, 796)] : [])] },
  // (not with three arms: it is slow enough)
  [TALL]: { often: 0.6, put: (p, kind, luck) => (kind !== 'original' ? p.hooks : [fake(luck, 157, [94, 125, 226])]) },
  // good in two of its bends, and the third...
  [COLORS]: { often: 0.7, put: (p, kind, luck) => {
    if (kind !== 'con curvas') return [fake(luck, 146, [24, 100, 205, long(p) - 18])];
    const [liar, ...good] = luck.shuffled(bends(p, 0.3));
    return [...good.map((m) => inside(p, m)), fake(luck, liar, [-90, -45, 35].map((m) => liar + m))];
  } },
  [PRESSES]: { often: 0.6, put: (p, kind, luck) => [kind === 'mosaico' ? fake(luck, long(p) - 24, back(p, 125, 80, 55, 6)) : amid(luck, p, 1)] },
  [DOORS]: { often: 0.6, put: (p, kind, luck) => [kind === 'corre' ? fake(luck, 158, [98, 128, long(p) - 14]) : fake(luck, 173, [123, 148, 226])] },
  [LEDGE]: { often: 0.7, put: (p, kind) => (kind === 'cierra' ? [inside(p, 344)] : p.hooks) },
  [TRAFFIC]: { often: 0.6, put: (p, kind, luck) => (kind === 'con curvas' ? p.hooks : [amid(luck, p, 2)]) },
  // as the turns of Río bravo
  'El Delta': { often: 0.8, put: (p) => bends(p, 0.7).map((m) => inside(p, m)) },
  // over the jump a good one, and then the last temptation, on either side
  [FINAL]: { often: 0.7, put: (p, _, luck) => { const side = luck.side(); return [...(luck.rnd() < 0.7 ? [over(p)] : []), ...(luck.rnd() < 0.75 ? p.hooks.map((h) => ({ ...h, lat: h.lat! * side })) : [])]; } },
};

/** A section with the rings its seed gives it. */
export function lured(p: Piece, kind: string, seed: number): Piece {
  const own = LURES[p.name], luck = parts(seed)('lures');
  return own && luck.rnd() < own.often ? { ...p, hooks: own.put(p, kind, luck).map((x) => ({ ...x, in: p.name })) } : p;
}

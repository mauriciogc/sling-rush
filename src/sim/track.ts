// A course is a list of stretches laid one after the other (length, turn, slope, width, walls) sampled every metre.
// The same triangles are the collider and what is drawn. +Y up; a stretch's lateral coordinate grows to the right.
import { rugAt } from './carpet.ts';
import { add, cross, dot, norm, scale, sub, v3, type V3 } from './vec.ts';

export interface Stretch {
  name?: string; // starts a named section, with a checkpoint
  id?: string; // what `in` calls it, where there are several of a name (pieces.ts); otherwise its name
  len: number;
  turn?: number; // degrees, + = right
  slope: number; // degrees, + = up
  bend?: number; // its slope at the end, if it changes along the way. Steeper than STEEP it is a fall: the sky there drops you ever faster
  width: number;
  to?: number; // its width at the end, if it widens or narrows along the way
  wall?: number; // wall height; 0 = open sides
  gap?: boolean; // no floor
  vast?: boolean; // (a gap) so long that whoever falls in is thrown on over it more slowly, or falling would be quicker than crossing it
  tube?: number; // the floor curls up into a closed tube of this radius, and opens again at the end: gravity pulls to its wall
  pipe?: number; // the tube inside out: the floor curls down round a cylinder of this radius, and you race on the outside, stuck to it, all the way round; stretches in a row are one pipe
  twist?: number; // degrees the flat floor rolls over along it, + = the right side goes down first: a corkscrew, and you stay stuck to it
  holds?: boolean; // a corkscrew in several stretches: each goes on turning from where the last left it, evenly, and holds you to it even where it doesn't turn, or upside down (corkscrew.ts). Its ends are rounded off: it starts and ends with some that doesn't turn; whole turns in all
  swerve?: number; // (with `holds`) degrees it turns as seen from its own floor, + = right: up a wall and round on it (uturns.ts). A run with one goes round by its floor all along: no `turn` in it
  loop?: number; // (with `holds`) degrees its floor comes up at you along it, over your head and round: a loop. Whole ones in all
  aside?: number; // m the road has gone over to the right by its end: turning there and back, with `holds`; over a gap it only slides across under you, and whoever flies wide of the landing falls beside it
  lower?: number; // (with `holds`) m its floor goes down along it, as you stand on it, whichever way that is
  helix?: { r: number; wide: number }; // the floor splits down the middle into two tracks, `wide` m each, r m from the axis between them and both facing it: one goes under, level, and the other over it, upside down; further on they change places, and they join again (HELIX_LEN long)
  round?: number; // with a `bowl`: degrees its walls go round (90 unless told): past 90 they stand straight up below their edge
  bowl?: number; // the floor curls up into half a pipe of this radius, open above, and flattens again at the end: gravity stays down
  humps?: { n: number; lean: number; last?: number }; // the floor goes in n waves, `lean` degrees up and down at the steepest; `last` = how much longer the last one is than the first (×)
  tilts?: boolean; // tips toward the side where most balls are (tilt.ts)
  water?: number; // a river runs over the floor, this deep: you float (river.ts); `waterTo` = how deep at its end
  waterTo?: number;
  hung?: boolean; // no floor either: you hang by your hands from the course's `cables` (Ball.hang)
  sky?: number; // no floor at all: you fly (Ball.fly), this far up and down of a line SKY_MID m over the course's; it comes down to the floor at the end
  flume?: number; // (with a `sky` too: it comes in the middle of a fall, round its middle, and the sky before it narrows into its mouth) a closed tube of this radius full of water, its bottom where the floor would be: the current takes you, very fast, and you swim in it as you fly (FLUME in race.ts)
  shaft?: number; // (with a `sky`) stone all round it, this far from its middle: a well of the fortress (well.ts); only drawn, and where it opens its sky doesn't come down
  shaftTo?: number; // the same at its end, if it narrows
  suck?: [number, number]; // (with a `sky`) a black hole ahead draws you in, from so hard at its start to so hard at its end, 0..1; with a `shaft` too, you are inside it (hole.ts)
  rise?: [number, number]; // (with a `sky`) the water goes up and takes you with it, from so hard at its start to so hard at its end, 0..1: on it, where there is `water` too; behind it, in the rock, with a `shaft` (upfall.ts)
  fish?: boolean; // (in the air) a giant fish swallows whoever flies there, and spits them out (upfall.ts): only drawn
  yarn?: boolean; // the road is yarn, made by the ball that unrolls ahead of the first (yarn.ts)
  leap?: boolean; // the floor under a huge jump: whoever flies in off its edge falls at plain gravity, with no gas nor drag, and what the fall gives is kept as speed
  rush?: number; // a mountainside: it takes you ever faster, up to this many times the usual top speed
  court?: number; // the last stretch: past the finish the road opens into a round court of this radius, walled all round (Court)
  drop?: number; // starts this much lower (a landing: coming in short doesn't hit its edge)
}
/** Something an arm can grab: `up` m over the floor; on a pole unless it floats. Holding on helps from `from` metres
 * before it; from `out` metres past it is the moment to let go. With `to` it is a hidden one: nothing announces it, only
 * a close arm (`reach`) finds it, and it throws you to that other part of the course in an arc of `time` s curved `high` m.
 * A short cut throws by itself; a big one has a `window`: let go in those metres from `out`, or lose time.
 * With `trick` it is a fake: grab it and it has you, spins you and throws you to one of those spots (metres from it). */
export interface HookIn { up: number; off?: number /* m off the floor too, whichever way that lies */; from: number; out: number; floats?: boolean; reach?: number; window?: number; to?: { in: string; at: number; time: number; high: number }; trick?: number[] }
export type StripKind = 'boost' | 'mud';
export type TrapIn =
  | { kind: 'pin'; r: number; tall?: number; look?: 'tree' | 'stump'} // a post; or a tree or a stump on a mountainside, solid all the same
  | { kind: 'rock'; r: number; tall: number; daze?: number } // stands in a river: the water parts round it; hit it and you leave spinning, and for `daze` s the water hardly takes you on
  | { kind: 'spinner'; arm: number; speed: number; phase?: number }
  | { kind: 'hand'; half: number; sweep: number; rises: number; along: number; speed: number; sway: number; phase: number; hub: boolean } // one hand of a huge clock the course goes round (its `lat` = the middle of the turn, `at` = halfway round): `half` m of low bar to each side of the road's middle, coming at you; it is down `sweep` rad to each side of halfway, and up and out of the way `rises` rad further; `along` = m of course it sweeps, to each side; it gains and loses `sway` rad round and round, so each hand goes at its own speed, now one, now another, and never meets the next; `hub` = this one draws the middle
  | { kind: 'hammer'; swing: number; speed: number; phase?: number; big?: number /* × as big as usual */ }
  | { kind: 'slider'; travel: number; speed: number; phase?: number; half?: number } // a board across the floor, sliding or (`travel` 0) still; `half` as long, 2.2 if it doesn't say
  | { kind: 'key'; half: number; hz: number; high: number; period: number; up: number; phase: number } // a block of the floor, as a piano's key, that comes up `high` m and sinks back; `up` = share of the period it is up; phase in periods
  | { kind: 'roller'; r: number; hh: number; travel: number; speed: number; phase?: number } // a log rolling from side to side; hh = half its straight part
  | { kind: 'boulder'; r: number; travel: number; speed: number; phase?: number } // a huge ball rolling from side to side, up the walls of a bowl
  | { kind: 'fan'; r: number; len: number; force: number; up?: boolean; wall?: { lat: number; shot?: { range: number; time: number; sags: number; speed: number } } /* over one wall of a deep U: its wind holds you up the other one, at `lat`; with a `shot`, whoever comes up on its own wall is shot across to it */; onto?: number /* m over the road: it throws you up onto the carpet that goes by there */ } // stands outside the wall and blows across `len` m of course; or lies in the floor and blows `up`
  | { kind: 'plate'; hx: number; hz: number; up: number; travel: number; speed: number; phase?: number } // a floor of its own, `up` m over the course's, sliding from side to side; from below you go through it
  | { kind: 'door'; half: number; tall: number; period: number; open: number; phase?: number } // two leaves that slide aside by themselves, `open` = share of the period; phase in periods
  | { kind: 'blades'; r: number; n: number; wide: number; at0: number; slips?: boolean } // petals across a tube of radius r, standing still: n of them, `wide` degrees each, the first at `at0` (0 = left, 90 = ceiling, -90 = floor); only the gaps let you by (`slips`: and a petal that throws you back throws you over to its gap too)
  | { kind: 'mushroom'; r: number } // springy: touch it and it throws you up and on, away from its middle
  | { kind: 'wave'; hz: number; high: number; gap: number; last: number; speed: number } // a floor of tiles, 2 hz long, that rise in waves, `gap` m apart (`last` at the far end), coming up the course at you
  | { kind: 'arrows'; rows: string[]; size: number } // big tiles that take you where their arrow points: F on, L, R, B back; first row first, left to right
  | { kind: 'press'; half: number; hz: number; period: number; phase?: number; tell?: number } // a huge block that slams down from above; phase in periods; `tell` = one of many side by side: s its shadow grows on the floor before it comes down
  | { kind: 'sweeper'; arm: number; n: number; speed: number; phase?: number } // a spinner too tall to jump: n leaves round a post
  | { kind: 'traffic'; shape: 'ball' | 'log' | 'cube'; r: number; hz: number; gap: number; speed: number; phase?: number } // huge things crossing nonstop, all the same way (speed + = to the right), `gap` m apart, 2 r tall and 2 hz long; phase in gaps
  | { kind: 'paint'; color: 0 | 1; half: number; high: number } // an arch that paints whoever goes under it: from then on the boosts of that colour push, the others hold back
  | { kind: 'cannon'; r: number; range: number; to: number; time?: number; high?: number; wait?: number; up?: number; aims?: number; great?: boolean } // roll in and it fires you, by itself, `range` m on and `to` m right of the middle, in `time` s, curved `high` m, `wait` s after; if there is another one right there, into it. `up` = on a tower, so many m over the floor: only another one gets you in it. `aims` = m/s you can go aside in the air. `great` = from wall to wall, at the end of the road
  | { kind: 'gate'; half: number; high: number; up: number; land?: number } // a turbo arch in the air, its middle `up` m off the floor, 2 half wide and 2 high tall: through it you go faster and it throws you to the next one; the last one, to the floor `land` m on
  | { kind: 'ring'; r: number; up: number } // a turbo ring to fly through, `up` m over the middle of the sky
  | { kind: 'slab'; hx: number; hy: number; up: number } // a platform across a fall, its middle `up` m over the sky's, 2 hx wide and 2 hy deep: hit it and you slide off its nearest edge and go on falling, slower
  | { kind: 'crag'; spine: [number, number, number][]; way?: [number, number]; wall?: true /* part of a canyon's side, past the edge of the sky */ } // a long stone across the sky (or a tube of water) along its spine: [lat, up (over the middle), r = how thick there]; hit it and you go round it, spinning; or off it always by `way`, where one side of it is no way out
  | { kind: 'salvo'; r: number; shots: number[][]; side: -1 | 0 | 1; period: number; phase: number } // cannons on the ramparts firing at a row across the course: the lats their balls fall at, shot after shot, over and over; `side` = the rampart they stand on (0 = both); phase in periods
  | { kind: 'breach' } // a wall across the course that a great cannon blows open just before the first to come: only drawn, there is nothing to hit
  | { kind: 'cloud'; side: number; up: number; len: number; period: number; phase: number } // `up` m over the floor, beside a carpet: swells, and blows across `len` m of it, to the right (side 1) or the left; phase in periods
  | { kind: 'sling'; back: number; range: number; time: number } // a giant slingshot across the grid: everyone starts in its pouch, pulled `back` m behind its fork by the end of the countdown, and flies `range` m on from it in `time` s (start.ts)
  | { kind: 'globe'; range: number; time: number } // the globe of a gumball machine, its middle: everyone starts in it, tossed about by its fan, and it blows them out of its door: they fly `range` m on from there in `time` s (globe.ts)
  | { kind: 'capsule' } // roll into it and you hold a power (Ball.power)
  | { kind: 'herd'; hz: number; half: number; speed: number; every: number; flocks: string[][] } // flocks of sheep running down the course, over 2 hz m of it, 2 half wide: one `every` m, each its rows, the first one ahead, left to right, # = a sheep (herd.ts)
  | { kind: 'popper'; half: number; period: number; phase?: number }; // a plate in the floor; phase in periods
/** `at` = metres from the start of the section `in` (its id, or its name); `lat` = metres right of the middle. */
export type Placed<T> = T & { in: string; at: number; lat?: number };
export interface Course {
  name: string;
  stretches: Stretch[];
  /** Boosts with a `color` push whoever is painted with it, hold back whoever has the other, and do nothing to the rest.
   * With `chain`, all of a section's are one chain: each taken without missing one pushes more than the last (side by side, any of them will do). */
  strips: Placed<{ kind: StripKind; len: number; width: number; chain?: boolean; color?: 0 | 1 }>[];
  traps: Placed<TrapIn>[];
  hooks: Placed<HookIn>[];
  /** The fast, smooth streaks of a river, 2 half wide: they go from point to point, [metre from `at`, lat]. */
  streaks?: { in: string; at: number; half: number; path: [number, number][] }[];
  /** Islands in a river: from point to point, [metre from `at`, lat of its middle, half as wide as it is there]. */
  isles?: { in: string; at: number; path: [number, number, number][] }[];
  /** Currents of air where you fly, `r` thick: they take you along with them, faster (AIR in race.ts), from point to point, [metre from `at`, lat, up over the middle of the sky]. */
  currents?: { in: string; at: number; r: number; path: [number, number, number][] }[];
  /** Flying carpets over the road: they hold up whoever is on them and take them along, faster (RUG in race.ts); from point to point, [metre from `at`, lat of its middle, m over the floor, half as wide as it is there]. */
  rugs?: { in: string; at: number; path: [number, number, number, number][] }[];
  /** Rails to hang from, where the course is `hung` (cables.ts): a point each `every` m, [lat, m over the course's line]; whether they stop there, at a buffer that knocks you over to the nearest; and their greens, that speed you up, [from, to] in m from `at`. */
  cables?: { in: string; at: number; every: number; path: [number, number][]; stops: boolean; greens: [number, number][] }[];
}

export interface Sample { yarn?: true /* the road is yarn, unrolled as you go */; fish?: true /* a giant fish swallows you there */; suck?: number /* how hard a black hole draws you in, 0..1 */; rise?: number /* and how hard water going up takes you with it */; hung?: true /* no floor: you hang from the cables */; clings?: true /* part of a corkscrew that `holds` */; rounds?: true /* and of one with bends or a loop in it: its floor comes round at you */; loops?: true /* a loop */; slides?: true /* a gap whose far side is off to one side */; vast?: true /* a very long gap */; p: V3; fwd: V3; right: V3; up: V3; half: number; wall: number; gap: boolean; leap: boolean /* the floor under a huge jump */; rush: number /* × top speed a mountainside takes you to; 1 = none */; curl: number /* of the floor across, 1/m; negative = downward, a pipe */; twist: number /* of the floor along, rad/m */; pull: number /* 0..1, how much gravity goes to the floor instead of down */; closed: boolean; hump: number /* -1..1, how much a hump goes down (+) or up (-) there; 0 = none */; deep: number /* m of water over the floor */; sky: number /* m you can fly up and down of `mid`; 0 = there is a floor */; mid: number /* m over the course's line */; flume: number /* radius of a tube full of water, its middle at `mid`; 0 = none */; shaft?: number /* m from its middle to the stone all round it; 0 = none */; rug: number /* m over it a flying carpet goes; 0 = none */; helix: number /* radius of a double helix, 0 = none */; inner: number /* m from the middle where the floor of each track begins; 0 = no split */; core: V3 /* the middle it turns round; the course's line where it doesn't */ }
/** Where something is on the course, and which way is up there (in a tube it depends on where in it). */
export interface Frame { fwd: V3; right: V3; up: V3; half: number; gap: boolean; pull: number; closed: boolean; lat: number; height: number }
export interface Section { name: string; id: string; s: number }
export interface Strip { kind: StripKind; s0: number; s1: number; lat: number; half: number; link: number /* index in track.links, -1 = in no chain */; color: number /* -1 = for everyone */ }
/** A link of a chain of boosts: the n-th (from 0) of `of`. */
export interface Link { s0: number; s1: number; n: number; of: number }
export interface Track {
  samples: Sample[];
  sections: Section[];
  strips: Strip[];
  links: Link[];
  traps: { def: TrapIn; s: number; lat: number }[];
  hooks: { p: V3; foot: V3; s: number; side: number /* -1 left, 1 right, 0 middle */; from: number; out: number; floats: boolean; reach: number; window: number /* 0 = by itself */; to: { s: number; time: number; high: number } | null; trick: number[] | null }[];
  tilts: { s0: number; s1: number }[];
  streaks: { half: number; path: { s: number; lat: number }[] }[];
  isles: { s0: number; s1: number; path: { s: number; lat: number; half: number }[] }[];
  currents: { r: number; path: { s: number; lat: number; up: number }[] }[];
  rugs: { path: { s: number; lat: number; up: number; half: number }[] }[];
  cables: { s0: number; s1: number; every: number; path: [number, number][]; stops: boolean; greens: [number, number][] /* metres of the course */ }[];
  cliffs: number[]; // the first sample below each big drop
  length: number;
  finish: number;
  court: Court | null;
}

const RAD = Math.PI / 180;
const CURL = 42; // m a tube takes to close, and to open
const PIPE_CURL = 70; // and a pipe: its edges have further to go
/** A double helix: m its two tracks take to part (and to join), to go one over the other, how long they stay so, and to change places. One whole turn in all. */
const HELIX = { part: 64, turn: 100, hold: 90, swap: 180 };
export const HELIX_LEN = 2 * (HELIX.part + HELIX.turn + HELIX.hold) + HELIX.swap;
/** How far round they have gone `i` m into it, degrees. */
function wound(i: number): number {
  const { part, turn, hold, swap } = HELIX, ease = (a: number, l: number) => { const k = Math.max(0, Math.min(1, (i - a) / l)); return k * k * (3 - 2 * k); };
  return 90 * ease(part, turn) + 180 * ease(part + turn + hold, swap) + 90 * ease(part + turn + 2 * hold + swap, turn);
}
const GRIPS = 24; // m a corkscrew takes to have gravity all to its floor, hardly tipped yet
const MOUTH = 0.45; // of the radius of a tube in a fall: how far up and down of its middle you get to it
const SKY_MID = 14, SKY_LOW = 2.8, SKY_ENDS = 110; // m; the last of it brings you down, to just over the floor (never into its edge)
/** On water going up a wall: m its middle goes over the course's line, and how far up and down of it you get; and m past its top it takes to be the sky it usually is. */
const CLIMB = { mid: 2.4, sky: 1, off: 40 };
const STEEP = 0.5; // how far down it has to point (1 = straight down) for its floor, and not what is below, to start being down
const CLIFF = 14; // m a drop has to be to count as one
const MAX_BANK = 26;
export const BANK_K = 13; // degrees of bank per degree/m of turn
/** Run-out left after the finish line. */
const RUN_OUT = 28;
/** The round court a course ends in: its middle, on the plane of the road there; its radius; the metre its wall leaves the road's; and how far round from straight on that is, each way, rad. */
export interface Court { f: Sample; mid: V3; r: number; open: number; ends: number }
const OPENS = 4; // m past the finish
/** Opens the end of the road into it (the road there runs straight). */
function courtOf(S: Sample[], r: number): Court {
  const open = S.length - RUN_OUT + OPENS, f = S[open], far = Math.sqrt(r * r - f.half * f.half), mid = add(f.p, f.fwd, far);
  for (let i = open + 1; i < S.length; i++) S[i].half = Math.sqrt(Math.max(1, r * r - (i - open - far) ** 2));
  return { f, mid, r, open, ends: Math.PI - Math.atan2(f.half, far) };
}
/** Somewhere in a court: `a` rad to the right of straight on, `out` m from its middle, `up` m over its floor. */
export const inCourt = ({ f, mid }: Court, a: number, out: number, up = 0): V3 => add(add(add(mid, f.fwd, Math.cos(a) * out), f.right, Math.sin(a) * out), f.up, up);

function blur(a: number[], r: number): number[] {
  return a.map((_, i) => {
    let t = 0, n = 0;
    for (let j = Math.max(0, i - r); j <= Math.min(a.length - 1, i + r); j++) (t += a[j]), n++;
    return t / n;
  });
}

export function buildTrack(c: Course): Track {
  const all = laying(c);
  for (;;) {
    const { done, value } = all.next();
    if (done) return value;
  }
}
/** The same, bit by bit: it takes longer than a frame. */
export function* laying(c: Course): Generator<void, Track> {
  const suck: number[] = [], rise: number[] = [], hung: boolean[] = [], vast: boolean[] = [], fish: boolean[] = [], yarn: boolean[] = [], slope: number[] = [], turn: number[] = [], half: number[] = [], wall: number[] = [], tube: number[] = [], pipe: number[] = [], roll: number[] = [], clings: boolean[] = [], lowers: number[] = [], grips: number[] = [], bowl: number[] = [], shut: number[] = [], rounds: number[] = [], hump: number[] = [], deep: number[] = [], sky: number[] = [], flume: number[] = [], helix: (Stretch['helix'] | undefined)[] = [], split: number[] = [], mid: number[] = [], gap: boolean[] = [], shaft: number[] = [], leap: boolean[] = [], rush: number[] = [], drops = new Map<number, number>(), loop: number[] = [], yaw: number[] = [], slide: number[] = [];
  const sections: Section[] = [], tilts: Track['tilts'] = [], swerve: number[] = [];
  for (const [n, st] of c.stretches.entries()) {
    yield;
    if (st.name) sections.push({ name: st.name, id: st.id ?? st.name, s: slope.length });
    if (st.tilts) tilts.push({ s0: slope.length, s1: slope.length + st.len - 1 });
    if (st.drop) drops.set(slope.length, st.drop);
    for (let i = 0; i < st.len; i++) {
      // (each wave a little longer than the one before: faster, you fly further)
      const w = st.humps, grow = (w?.last ?? 1) - 1, on = i / st.len, wave = w ? Math.sin(2 * Math.PI * w.n * (grow ? Math.log(1 + grow * on) / Math.log(1 + grow) : on)) : 0;
      hump.push(-wave);
      deep.push((st.water ?? 0) + ((st.waterTo ?? st.water ?? 0) - (st.water ?? 0)) * on);
      const down = st.sky && !(st.shaft && !c.stretches[n + 1]?.shaft) && !c.stretches[n + 1]?.sky ? Math.min(1, (st.len - i) / SKY_ENDS) : 1, high = down * down * (3 - 2 * down);
      flume.push(st.flume ?? 0);
      const next = c.stretches[n + 1], mouth = st.sky && !st.flume && next?.sky && next.flume ? next.flume * MOUTH : 0, narrows = mouth ? Math.min(1, on * 1.3) : on; // (narrow already a little before it: whoever comes by its edge has time to get in)
      const climbs = !!st.rise && !!st.water, off = st.sky && c.stretches[n - 1]?.rise && c.stretches[n - 1].water ? Math.min(1, i / CLIMB.off) : 1, opens = off * off * (3 - 2 * off);
      sky.push(st.flume ?? (mouth ? st.sky! + (mouth - st.sky!) * narrows : st.sky ? 0.5 + (st.sky - 0.5) * high : 0));
      mid.push(st.flume ? st.flume + (st.sky ? (SKY_MID - st.flume) * high : 0) /* (out of a fall, down to lie on the course) */ : (st.sky ? SKY_LOW + (SKY_MID - SKY_LOW) * high : 0));
      if (climbs || opens < 1) (sky[sky.length - 1] = climbs ? CLIMB.sky : CLIMB.sky + (sky[sky.length - 1] - CLIMB.sky) * opens), (mid[mid.length - 1] = climbs ? CLIMB.mid : CLIMB.mid + (mid[mid.length - 1] - CLIMB.mid) * opens);
      slope.push(st.slope + ((st.bend ?? st.slope) - st.slope) * on + (w?.lean ?? 0) * wave);
      turn.push((st.turn ?? 0) / st.len);
      half.push((st.width + ((st.to ?? st.width) - st.width) * narrows) / 2);
      wall.push(st.wall ?? 1.2);
      gap.push(!!st.gap || !!st.sky || !!st.flume || !!st.hung);
      hung.push(!!st.hung);
      shaft.push((st.shaft ?? 0) + ((st.shaftTo ?? st.shaft ?? 0) - (st.shaft ?? 0)) * on);
      suck.push(st.suck ? st.suck[0] + (st.suck[1] - st.suck[0]) * on : 0);
      rise.push(st.rise ? st.rise[0] + (st.rise[1] - st.rise[0]) * on : 0);
      vast.push(!!st.vast);
      fish.push(!!st.fish);
      yarn.push(!!st.yarn);
      leap.push(!!st.leap);
      rush.push(st.rush ?? 1);
      // (a pipe, or half of one, goes on through its neighbours: it only opens where they aren't one)
      const joined = (k: number) => (!!st.pipe && !!c.stretches[k]?.pipe) || (!!st.bowl && !!c.stretches[k]?.bowl);
      const e = Math.min(1, Math.min(joined(n - 1) ? Infinity : i, joined(n + 1) ? Infinity : st.len - 1 - i) / (st.pipe ? PIPE_CURL : CURL));
      tube.push(st.tube ?? 0);
      pipe.push(st.pipe ?? 0);
      const w2 = st.helix, k = i / st.len, parts = w2 ? Math.min(1, Math.min(i, st.len - 1 - i) / HELIX.part) : 0;
      helix.push(w2);
      split.push(parts * parts * (3 - 2 * parts));
      roll.push(w2 ? wound(i) : (st.twist ?? 0) * k * k * (3 - 2 * k));
      const before = !!st.holds && !!c.stretches[n - 1]?.holds, lets = !(st.holds && next?.holds);
      if (st.holds) roll[roll.length - 1] = (i || before ? roll[roll.length - 2] : 0) + (st.twist ?? 0) / st.len;
      grips.push(st.holds || st.twist ? Math.min(1, Math.min(before ? Infinity : i, lets ? st.len - 1 - i : Infinity) / GRIPS) : 0);
      clings.push(!!st.holds);
      loop.push((st.holds && loop.length && clings[clings.length - 2] ? loop[loop.length - 1] : 0) + (st.loop ?? 0) / st.len);
      const over = ((st.aside ?? 0) * (1 - Math.cos((2 * Math.PI * (i + 0.5)) / st.len))) / st.len; // (gently at both ends)
      swerve.push((st.swerve ?? 0) / st.len);
      yaw.push(st.holds ? over : 0);
      slide.push(st.holds ? 0 : over);
      lowers.push((st.lower ?? 0) / st.len);
      bowl.push(st.bowl ?? 0);
      rounds.push(((st.round ?? 90) * Math.PI) / 180);
      shut.push(st.tube || st.pipe || st.bowl ? e * e * (3 - 2 * e) : 0);
    }
  }
  const winds: boolean[] = clings.map(() => false), swerves: boolean[] = clings.map(() => false);
  for (let a = clings.indexOf(true); a >= 0; a = clings.indexOf(true, a)) {
    let b = a;
    while (clings[b]) b++;
    if (turn.slice(a, b).some((x) => x)) winds.fill(true, a, b);
    if (swerve.slice(a, b).some((x) => x)) swerves.fill(true, a, b), blur(blur(swerve.slice(a, b), 8), 6).forEach((x, i) => (swerve[a + i] = x));
    if (loop[b - 1]) winds.fill(true, a, b), blur(blur(loop.slice(a, b), 4), 4).forEach((x, i) => (loop[a + i] = x));
    blur(blur(roll.slice(a, b), 10), 10).forEach((x, i) => (roll[a + i] = x));
    a = b;
  }
  const sl = blur(slope, 4), tu = blur(blur(turn, 8), 6), ha = blur(half, 5), wa = blur(wall, 4);
  const samples: Sample[] = [];
  let p = v3(0, 0, 0), h = 0, own: { fwd: V3; up: V3 } | null = null; // (its floor so far, where it `swerve`s)
  for (let i = 0; i < sl.length; i++) {
    if (i % 400 === 0) yield;
    h -= tu[i] * RAD;
    p = add(p, v3(0, -(drops.get(i) ?? 0), 0));
    if (slide[i]) p = add(p, v3(-Math.cos(h), 0, Math.sin(h)), slide[i]);
    const pitch = (sl[i] + loop[i]) * RAD, bank = Math.max(-MAX_BANK, Math.min(MAX_BANK, (tu[i] + (swerves[i] ? swerve[i] : 0)) * BANK_K)) * RAD + roll[i] * RAD;
    let fwd = v3(Math.sin(h) * Math.cos(pitch), Math.sin(pitch), Math.cos(h) * Math.cos(pitch));
    let flat = loop[i] ? v3(-Math.cos(h), 0, Math.sin(h)) : norm(cross(fwd, v3(0, 1, 0))); // (up a loop, past straight up, it is still the same side)
    let up0 = cross(flat, fwd);
    if (swerves[i]) {
      if (own) {
        const rise = (sl[i] + loop[i] - sl[i - 1] - loop[i - 1]) * RAD, round = swerve[i] * RAD, side = cross(own.fwd, own.up), on = add(scale(own.fwd, Math.cos(rise)), own.up, Math.sin(rise));
        up0 = norm(cross(side, on));
        fwd = norm(add(scale(on, Math.cos(round)), side, Math.sin(round)));
        flat = cross(fwd, up0);
      }
      own = { fwd, up: up0 };
      h -= swerve[i] * RAD;
    } else own = null;
    if (yaw[i]) (fwd = norm(add(fwd, flat, yaw[i]))), (flat = cross(fwd, up0));
    // a right turn drops the right side
    const right = add(scale(flat, Math.cos(bank)), up0, -Math.sin(bank));
    const up = add(scale(up0, Math.cos(bank)), flat, Math.sin(bank));
    if (lowers[i]) p = add(p, up, -lowers[i]);
    const hx = helix[i];
    if (hx) {
      // (it rolls round the axis between the two, not round its own floor)
      const e = split[i], up1 = add(scale(up0, Math.cos(bank - roll[i] * RAD)), flat, Math.sin(bank - roll[i] * RAD)), on = add(add(p, up1, hx.r), up, -hx.r), inner = ((Math.PI / 2) * hx.r - hx.wide / 2) * e;
      samples.push({ p: on, fwd, right, up, half: ha[i] + ((Math.PI / 2) * hx.r + hx.wide / 2 - ha[i]) * e, wall: Math.max(0.03, wa[i]), gap: false, leap: false, rush: 1, curl: e > 0.001 ? e / hx.r : 0, twist: ((roll[i + 1] || Math.round(roll[i] / 360) * 360) - roll[i]) * RAD, pull: Math.min(1, e * 1.6), closed: false, hump: 0, deep: 0, sky: 0, mid: 0, flume: 0, rug: 0, helix: hx.r, inner, core: add(on, up, hx.r * e) });
      p = add(p, fwd);
      continue;
    }
    const e = shut[i], R = tube[i] || pipe[i] || bowl[i], shuts = !!(tube[i] || pipe[i]), round = shuts ? Math.PI : rounds[i];
    samples.push({ ...(suck[i] ? { suck: suck[i] } : {}), ...(rise[i] ? { rise: rise[i] } : {}), ...(hung[i] ? { hung: true as const } : {}), ...(clings[i] ? { clings: true as const } : {}), ...(winds[i] ? { rounds: true as const } : {}), ...(loop[i] ? { loops: true as const } : {}), ...(slide[i] ? { slides: true as const } : {}), ...(vast[i] ? { vast: true as const } : {}), ...(fish[i] ? { fish: true as const } : {}), ...(yarn[i] ? { yarn: true as const } : {}), p, fwd, right, up, half: ha[i] + (round * R - ha[i]) * e, wall: Math.max(0.03, wa[i]), gap: gap[i], leap: leap[i], rush: rush[i], curl: e > 0.001 ? (pipe[i] ? -e : e) / R : 0, twist: clings[i] ? (clings[i + 1] ? roll[i + 1] - roll[i] : 0) * RAD : grips[i] ? ((roll[i + 1] || Math.round(roll[i] / 360) * 360) - roll[i]) * RAD : 0, pull: shuts ? Math.min(1, e * 1.6) : Math.max(grips[i], Math.min(1, Math.max(0, ((sky[i] ? Math.abs(fwd.y) : -fwd.y) - STEEP) / 0.35))), closed: shuts && e === 1, hump: hump[i], deep: deep[i], sky: sky[i], mid: mid[i], flume: flume[i], shaft: shaft[i], rug: 0, helix: 0, inner: 0, core: p });
    p = add(p, fwd);
  }
  const at = (e: { in: string; at: number }): number => {
    const sec = sections.find((x) => x.id === e.in);
    if (!sec) throw new Error(`no section ${e.in}`);
    return sec.s + e.at;
  };
  const links = [...new Set(c.strips.filter((e) => e.chain).map((e) => e.in))].flatMap((name) => {
    const mine = c.strips.filter((e) => e.chain && e.in === name), starts = [...new Set(mine.map(at))].sort((a, b) => a - b);
    return starts.map((s0, n) => ({ s0, s1: Math.max(...mine.filter((e) => at(e) === s0).map((e) => s0 + e.len)), n, of: starts.length }));
  });
  const round = c.stretches.at(-1)?.court, court = round ? courtOf(samples, round) : null;
  const rugs = (c.rugs ?? []).map((e) => ({ path: e.path.map(([m, lat, up, half]) => ({ s: at(e) + m, lat, up, half })) }));
  for (const k of rugs) for (let s = k.path[0].s; s <= k.path[k.path.length - 1].s; s++) samples[s].rug = rugAt(k, s)!.up;
  return {
    samples,
    sections,
    links,
    strips: c.strips.map((e) => ({ kind: e.kind, s0: at(e), s1: at(e) + e.len, lat: e.lat ?? 0, half: e.width / 2, link: e.chain ? links.findIndex((x) => x.s0 === at(e)) : -1, color: e.color ?? -1 })),
    traps: c.traps.map((e) => ({ def: e, s: at(e), lat: e.lat ?? 0 })),
    hooks: c.hooks.map((e) => {
      const s = at(e), f = samples[s], foot = onTrack(f, e.lat ?? 0, e.off);
      return { p: add(foot, v3(0, 1, 0), e.up), foot, s, side: Math.sign(e.lat ?? 0), from: e.from, out: e.out, floats: !!e.floats, reach: e.reach ?? Infinity, window: e.window ?? 0, to: e.to ? { s: at(e.to), time: e.to.time, high: e.to.high } : null, trick: e.trick ?? null };
    }),
    tilts,
    streaks: (c.streaks ?? []).map((e) => ({ half: e.half, path: e.path.map(([m, lat]) => ({ s: at(e) + m, lat })) })),
    isles: (c.isles ?? []).map((e) => ({ s0: at(e) + e.path[0][0], s1: at(e) + e.path[e.path.length - 1][0], path: e.path.map(([m, lat, half]) => ({ s: at(e) + m, lat, half })) })),
    currents: (c.currents ?? []).map((e) => ({ r: e.r, path: e.path.map(([m, lat, up]) => ({ s: at(e) + m, lat, up })) })),
    rugs,
    cables: (c.cables ?? []).map((e) => ({ s0: at(e), s1: at(e) + (e.path.length - 1) * e.every, every: e.every, path: e.path, stops: e.stops, greens: e.greens.map(([a, b]) => [at(e) + a, at(e) + b]) })),
    cliffs: [...drops].filter(([, d]) => d >= CLIFF).map(([s]) => s),
    length: samples.length,
    finish: samples.length - RUN_OUT,
    court,
  };
}

/** `lat` runs along the floor, round the tube (or the pipe) if it is one. */
export function onTrack(s: Sample, lat: number, up = 0): V3 {
  if (!s.curl) return add(add(s.p, s.right, lat), s.up, up);
  const r = 1 / s.curl, a = lat * s.curl;
  return add(add(s.p, s.right, Math.sin(a) * (r - up)), s.up, r - Math.cos(a) * (r - up));
}
/** The floor's own right and up at `lat`. */
export function floorAt(s: Sample, lat: number): { right: V3; up: V3 } {
  const c = Math.cos(lat * s.curl), n = Math.sin(lat * s.curl);
  return { right: add(scale(s.right, c), s.up, n), up: add(scale(s.up, c), s.right, -n) };
}
export function locate(s: Sample, p: V3): Frame {
  const rel = sub(p, s.p), x = dot(rel, s.right), y = dot(rel, s.up), r = 1 / s.curl, k = Math.sign(s.curl); // (a pipe's middle is below: r < 0)
  const lat = s.curl ? Math.atan2(k * x, k * (r - y)) * r : x, height = s.curl ? r - k * Math.hypot(x, r - y) : y;
  return { fwd: s.fwd, ...floorAt(s, lat), half: s.half, gap: s.gap, pull: s.pull, closed: s.closed, lat, height };
}
/** Whether the floor holds you to it, however it turns: a pipe, a corkscrew or a double helix. */
export const sticks = (s: Sample): boolean => s.curl < 0 || !!s.twist || !!s.helix || !!s.clings;
/** A distance across the floor, the short way round in a closed tube or pipe. */
export const across = (s: { half: number; closed: boolean }, d: number): number => (s.closed ? d - Math.round(d / (2 * s.half)) * 2 * s.half : d);

const WALL_T = 0.4, FLOOR_T = 0.7;
/** The cross-section, a closed loop with chamfered inner corners; edge 3→4 is the floor. */
function ring(s: Sample): V3[] {
  const w = s.half, h = s.wall, c = Math.min(0.6, h * 0.4), o = w + WALL_T;
  const pts = [[-o, h], [-w, h], [-w, c], [-w + c, 0], [w - c, 0], [w, c], [w, h], [o, h], [o, -FLOOR_T], [-o, -FLOOR_T]];
  return pts.map(([r, u]) => onTrack(s, r, u));
}
const ACROSS = 16; // pieces a floor that twists or tips is cut into across: whole, its triangles would be bumps, and come up through what lies on it
/** A sharp bend down a mountainside (or along the ramparts), so broad and steep that the floor winds: whole, its middle would be this much off, m (up to 0.25; what lies on it is 0.05 over it). */
const strays = (a: Sample, b: Sample): boolean => b.rush > 1 && (Math.abs(dot(sub(b.right, a.right), b.up)) * b.half) / 2 > 0.055;
const ARC = 40;
/** A tube's (or a curling floor's): its inside from left to right, then its outside back. */
function arc(s: Sample): V3[] {
  const at = (i: number) => (i / ARC - 0.5) * 2 * s.half;
  return [...Array.from({ length: ARC + 1 }, (_, i) => onTrack(s, at(i))), ...Array.from({ length: ARC + 1 }, (_, i) => onTrack(s, at(ARC - i), -FLOOR_T))];
}
const BAND = 14;
/** One of a double helix's two tracks: its kerb and floor from left to right, then its underside back. */
function band(s: Sample, side: number): V3[] {
  const a = side < 0 ? -s.half : s.inner, b = side < 0 ? -s.inner : s.half, low = Math.min(1, s.inner / 0.8) * 0.5, l = side < 0 ? s.wall : low, r = side < 0 ? low : s.wall, at = (k: number) => a + (b - a) * (k / BAND);
  const floor = Array.from({ length: BAND + 1 }, (_, k) => onTrack(s, at(k))), under = Array.from({ length: BAND + 1 }, (_, k) => onTrack(s, at(BAND - k), -FLOOR_T));
  return [onTrack(s, a - WALL_T, l), onTrack(s, a, l), ...floor, onTrack(s, b, r), onTrack(s, b + WALL_T, r), onTrack(s, b + WALL_T, -FLOOR_T), ...under, onTrack(s, a - WALL_T, -FLOOR_T)];
}
const CAP = [[0, 1, 2], [0, 2, 9], [2, 3, 9], [3, 4, 8], [3, 8, 9], [4, 5, 8], [5, 6, 7], [5, 7, 8]];

export interface TrackMesh {
  positions: Float32Array;
  indices: Uint32Array;
  /** per vertex: the sample whose cross-section it is part of */
  ringOf: Uint32Array;
  /** per triangle: its sample, and whether it is floor */
  sampleOf: Uint32Array;
  floor: Uint8Array;
  /** or part of a tube (it lets the sun in) */
  tube: Uint8Array;
}
export function trackMesh(t: Track): TrackMesh {
  const pos: number[] = [], ringOf: number[] = [], idx: number[] = [], of: number[] = [], fl: number[] = [], tu: number[] = [];
  const put = (p: V3, i: number) => (pos.push(p.x, p.y, p.z), ringOf.push(i));
  let prev = -1; // first vertex of the previous ring, -1 = none
  const cap = (base: number, i: number, flip: boolean) => {
    for (const [a, b, c] of CAP) idx.push(base + a, base + (flip ? c : b), base + (flip ? b : c)), of.push(i), fl.push(0);
  };
  let tube = -1; // the same, of a curled one
  let bands = -1; // and of a split one
  t.samples.forEach((s, i) => {
    if (t.court && i > t.court.open) return;
    if (s.helix || t.samples[i + 1]?.helix || t.samples[i - 1]?.helix) {
      const base = pos.length / 3, rings = [band(s, -1), band(s, 1)], N = rings[0].length;
      for (const q of rings.flat()) put(q, i);
      if (bands >= 0)
        for (let k = 0; k < 2 * N; k++) {
          const on = k % N, next = k - on + ((on + 1) % N), a = bands + k, b = bands + next, c = base + next, d = base + k, floor = on >= 2 && on < 2 + BAND ? 1 : 0;
          idx.push(a, b, c, a, c, d);
          of.push(i, i);
          fl.push(floor, floor);
          tu[of.length - 1] = tu[of.length - 2] = 1;
        }
      bands = base;
      if (s.helix) return void (prev = tube = -1); // (its first and last ring are the ordinary course's)
    }
    if (!s.helix && !t.samples[i + 1]?.helix) bands = -1;
    const curls = !!(s.curl || t.samples[i + 1]?.curl || t.samples[i - 1]?.curl);
    if (curls) {
      const base = pos.length / 3, N = 2 * ARC + 2;
      for (const q of arc(s)) put(q, i);
      if (tube >= 0)
        for (let k = 0; k < N; k++) {
          if ((k === ARC || k === N - 1) && s.closed && t.samples[i - 1].closed) continue; // (no edges where it is shut)
          const a = tube + k, b = tube + ((k + 1) % N), c = base + ((k + 1) % N), d = base + k;
          idx.push(a, b, c, a, c, d);
          of.push(i, i);
          fl.push(k < ARC ? 1 : 0, k < ARC ? 1 : 0);
          tu[of.length - 1] = tu[of.length - 2] = 1;
        }
      tube = base;
      if (s.curl) return void (prev = -1); // its first and last ring are flat: the ordinary course ends and starts there
    } else tube = -1;
    if (s.gap) {
      if (prev >= 0) cap(prev, i - 1, false);
      prev = -1;
      return;
    }
    const base = pos.length / 3, N = 10;
    for (const q of ring(s)) put(q, i);
    if (prev < 0) cap(base, i, true);
    else
      for (let k = 0; k < N; k++) {
        if (k === 3 && (s.twist || t.samples[i - 1].twist || strays(t.samples[i - 1], s) || t.tilts.some((x) => i > x.s0 && i <= x.s1))) {
          const from = pos.length / 3;
          for (const n of [i - 1, i]) for (let j = 0; j <= ACROSS; j++) {
            const q = t.samples[n], w = q.half - Math.min(0.6, q.wall * 0.4);
            put(onTrack(q, ((2 * j) / ACROSS - 1) * w), n);
          }
          for (let j = 0; j < ACROSS; j++) {
            const a = from + j, d = a + ACROSS + 1;
            idx.push(a, a + 1, d + 1, a, d + 1, d);
            of.push(i, i);
            fl.push(1, 1);
          }
          continue;
        }
        const a = prev + k, b = prev + ((k + 1) % N), c = base + ((k + 1) % N), d = base + k;
        idx.push(a, b, c, a, c, d);
        of.push(i, i);
        fl.push(k === 3 ? 1 : 0, k === 3 ? 1 : 0);
      }
    prev = base;
  });
  if (t.court) {
    // its wall all round, as the road's; its floor and its underside, fanned out from the middle
    const { f, r, open, ends } = t.court, N = 48, h = f.wall, c = Math.min(0.6, h * 0.4), last = t.length - 1, base = pos.length / 3, K = 6;
    const shape = [[r + WALL_T, -FLOOR_T], [r + WALL_T, h], [r, h], [r, c], [r - c, 0], [0, 0]], near = (a: number, out: number) => Math.min(last, Math.round(open + Math.cos(Math.PI - ends) * r + Math.cos(a) * out));
    for (let j = 0; j <= N; j++) for (const [out, up] of shape) { const a = ((2 * j) / N - 1) * ends; put(inCourt(t.court, a, out, up), near(a, out)); }
    const tri = (a: number, b: number, d: number, floor: number) => (idx.push(a, b, d), of.push(last), fl.push(floor));
    for (let j = 0; j < N; j++) for (let k = 0; k < K - 1; k++) {
      const a = base + j * K + k, b = a + K;
      if (k < K - 2) tri(a, a + 1, b + 1, 0), tri(a, b + 1, b, 0);
      else tri(a, a + 1, b, 1);
    }
    // (and the piece between its middle and the road, whose corners stand a little further in)
    const left = base + 4, right = base + N * K + 4, mid = base + 5, road = pos.length / 3;
    for (const side of [-1, 1]) put(onTrack(f, side * (f.half - c)), open);
    tri(mid, left, road, 1), tri(mid, road, road + 1, 1), tri(mid, road + 1, right, 1);
    tri(left - 1, road, left, 0), tri(right - 1, right, road + 1, 0);
    const low = pos.length / 3;
    put(inCourt(t.court, 0, 0, -FLOOR_T), near(0, 0));
    for (let j = 0; j <= N; j++) tri(low, base + j * K, base + ((j + 1) % (N + 1)) * K, 0);
  } else if (prev >= 0) cap(prev, t.length - 1, false);
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx), ringOf: new Uint32Array(ringOf), sampleOf: new Uint32Array(of), floor: new Uint8Array(fl), tube: Uint8Array.from(of, (_, i) => tu[i] ?? 0) };
}

// Courses out of pieces: a section on its own, several put one after the other, in any order and as many times as you like, and what is wrong with the result.
import { lob } from './cannons.ts';
import { holed, MOUTH, swallowed } from './hole.ts';
import { FISH_LOW, fallOut, lifted, MOUNTAIN, rises, upfallOf } from './upfall.ts';
import { spun, unrolls, yarnOut } from './yarn.ts';
import { parts, seeded, seedOf } from './seed.ts';
import { bridged, FORTRESS, WELL_KIND, wellOut } from './well.ts';
import { buildTrack, type Course, type Sample, type Track } from './track.ts';

/** A section by itself: `in` is always its own name (`to.in`, another's), and its metres count from its start. */
export type Piece = Omit<Course, 'name'> & { name: string };

/** A section as a function of its seed: the same seed always gives the same one, and 0 the original. `kind` = which of its variants a seed gives. */
export interface Maker { name: string; kinds: readonly string[]; kind: (seed: number) => string; make: (seed: number) => Piece }

/** A section out of a course that is already laid. */
export function cut(c: Course, name: string): Piece {
  const from = c.stretches.findIndex((x) => x.name === name), next = c.stretches.findIndex((x, i) => i > from && x.name), mine = (e: { in: string }) => e.in === name;
  if (from < 0) throw new Error(`no section ${name}`);
  return { name, stretches: c.stretches.slice(from, next < 0 ? undefined : next), strips: c.strips.filter(mine), traps: c.traps.filter(mine), hooks: c.hooks.filter(mine), streaks: c.streaks?.filter(mine), isles: c.isles?.filter(mine), currents: c.currents?.filter(mine), rugs: c.rugs?.filter(mine), cables: c.cables?.filter(mine) };
}

/** One after the other. A short cut goes to the next section of the name it asks for; if there is none ahead, it isn't there. */
export function join(name: string, pieces: Piece[]): Course {
  const ids = pieces.map((p, i) => `${p.name}#${i}`), own = <T extends { in: string }>(of: (p: Piece) => T[] | undefined): T[] => pieces.flatMap((p, i) => (of(p) ?? []).map((e) => ({ ...e, in: ids[i] })));
  return {
    name,
    stretches: pieces.flatMap((p, i) => p.stretches.map((x, k) => (k ? x : { ...x, name: p.name, id: ids[i] }))),
    strips: own((p) => p.strips),
    traps: own((p) => p.traps),
    streaks: own((p) => p.streaks),
    isles: own((p) => p.isles),
    currents: own((p) => p.currents),
    rugs: own((p) => p.rugs),
    cables: own((p) => p.cables),
    hooks: own((p) => p.hooks).flatMap((h) => {
      if (!h.to) return [h];
      const to = pieces.findIndex((p, i) => i > ids.indexOf(h.in) && p.name === h.to!.in);
      return to < 0 ? [] : [{ ...h, to: { ...h.to, in: ids[to] } }];
    }),
  };
}

const PLATED = { over: 10, leap: 110 }; // m up a plate may be with `ROOM.over` as it is, and m of the road below a cliff that whoever leaps off one flies over
/** How much more room it takes over its line at each metre: plates high over the road, and the leap off the last of them; and what a cannon throws high. */
function plated(t: Track): Map<number, number> {
  const S = t.samples, more = new Map<number, number>();
  for (const { def, s } of t.traps) {
    if (def.kind === 'cannon' && (def.high || def.great)) for (let k = 0, from = S[s].p.y + 5 + (def.up ?? 0), high = def.high ?? lob(S[s], S[s].p, S[s + def.range].p); k <= def.range; k++) {
      const on = k / def.range, over = from + (S[s + def.range].p.y - from) * on + 4 * on * (1 - on) * high - S[s + k].p.y - ROOM.over + 3;
      if (over > 0) more.set(s + k, Math.max(more.get(s + k) ?? 0, over));
    }
    if (def.kind !== 'plate' || def.up <= PLATED.over) continue;
    const top = S[s].p.y + def.up - PLATED.over, end = s + def.hz + 5, far = S[Math.min(S.length - 1, end)].leap ? end + PLATED.leap : end;
    for (let k = s - def.hz; k < Math.min(S.length, far); k++) more.set(k, Math.max(more.get(k) ?? 0, k < end ? def.up - PLATED.over : top - S[k].p.y));
  }
  return more;
}

const APART = 60; // m of course: closer than this, it isn't two parts of it crossing
const ROOM = { over: 14, under: 1.5, beside: 2 }; // m a ball needs over the floor (thrown up by a plate, with the camera), what the floor takes below, and between walls
const HUNG = { top: 20, low: 5 }; // m over the line of a part with no floor its rails and what holds them take, and under it whoever hangs from them
const FRONT = 110; // m of the river that comes to an upfall's mountain
const LOOPS = 3; // m over and under any part of a loop, at least
/** How high it reaches over its line, and how deep under it. */
function reach(s: Sample): { top: number; low: number } {
  if (s.suck && s.shaft === MOUTH.r) return { top: MOUTH.black + s.mid, low: MOUTH.black - s.mid }; // (the black of a hole, from its mouth on)
  if (s.rise) return { top: s.mid + 12, low: MOUNTAIN.low }; // (the mountain it goes up, or through)
  if (s.fish) return { top: s.mid + 26, low: FISH_LOW };
  if (s.sky) return { top: s.mid + s.sky + 3, low: s.sky - s.mid + 3 };
  if (s.hung) return { top: HUNG.top, low: HUNG.low };
  if (s.helix) return { top: s.helix * 2 + ROOM.over / 2, low: s.helix + ROOM.under };
  if (s.loops) return { top: Math.max(LOOPS, s.up.y * ROOM.over), low: Math.max(LOOPS, -s.up.y * ROOM.over) }; // (going straight up, you are beside it, not over nor under)
  if (s.clings) return { top: ROOM.over, low: ROOM.over }; // (upside down, you are under it)
  if (s.curl > 0) return { top: Math.max(ROOM.over, 2 / s.curl), low: ROOM.under };
  return { top: ROOM.over + s.rug, low: s.curl < 0 ? Math.min(40, -2 / s.curl) + ROOM.over / 2 : ROOM.under };
}

/** Half as wide as it is seen from above (`half` goes round, where the floor curls). */
const aside = (s: Sample): number => (s.suck && s.shaft === MOUTH.r ? MOUTH.black : s.rise ? MOUNTAIN.half : s.fish ? s.half + 6 : s.curl ? Math.min(s.half, 1 / Math.abs(s.curl)) : s.half);

/** What makes a course no good, in words; empty = it can be raced. The same course always gets the same answer. */
export function faults(t: Track): string[] {
  const S = t.samples, more = plated(t), out: string[] = [], STEP = 4, seen = new Set<string>(), name = (s: number) => t.sections.filter((x) => x.s <= s).pop()?.name ?? '?', up = upfallOf(S), whole = (s: number) => !!up && s > up.foot - FRONT && s < up.out + APART; // (water going up: the river before its mountain, and the road past it, belong with it)
  for (let i = 0; i < S.length; i += STEP) for (let j = i + APART; j < S.length; j += STEP) {
    if (whole(i) && whole(j)) continue;
    const a = S[i], b = S[j], wide = aside(a) + aside(b) + ROOM.beside, dx = a.p.x - b.p.x, dz = a.p.z - b.p.z;
    if (Math.abs(dx) > wide) { j += Math.floor((Math.abs(dx) - wide) / STEP) * STEP; continue; } // (it can't get here any sooner: a metre of course is at most a metre aside)
    if (dx * dx + dz * dz > wide * wide || j - i < wide * 1.3) continue; // (very broad, it is only the same stretch going on)
    const [high, low, under] = a.p.y > b.p.y ? [a, b, j] : [b, a, i];
    if (high.p.y - low.p.y >= reach(high).low + reach(low).top + (more.get(under) ?? 0)) continue;
    const what = `${name(i)} (${i}) y ${name(j)} (${j}) se enciman`, key = `${name(i)}/${name(j)}`;
    if (!seen.has(key)) seen.add(key), out.push(what);
  }
  const floor = (s: number) => s > 0 && s < t.finish && !S[s].gap && !S[s].deep;
  // (a fake may throw onto anything, a trap, mud: that is the joke; only not where there is no floor)
  for (const h of t.hooks) for (const d of [...(h.trick ?? []).map((x) => h.s + x), ...(h.to ? [h.to.s] : [])]) if (!floor(d)) out.push(`el aro de ${name(h.s)} (${h.s}) avienta a donde no hay piso (${d})`);
  return out;
}

const CONNECTED = 0.5; // of the courses with no well of a section's own, how many have a connector
/** A course by its seed: `n` sections out of `pool`, each by a seed of its own, never two of the same name in a row, between the first and the last one. If they don't fit together it draws again, always the same way.
 * One connector at most, or it would surprise nobody: a section's own well (well.ts), or else, most times, one that joins a section to the next: a well after one of the fortress, or a black hole (hole.ts) an upside-down waterfall (upfall.ts) or a ball of yarn (yarn.ts) from one biome to another. */
export function draw(seed: number, pool: Maker[], n: number, first: Maker, last: Maker): Course {
  for (let go = 0; go < 50; go++) {
    const rnd = seeded(seedOf(seed, 'order', go)), some: Maker[] = [];
    while (some.length < n) {
      const p = pool[Math.floor(rnd() * pool.length)];
      if (p.name !== some.at(-1)?.name) some.push(p);
    }
    let wells = 0;
    const pieces = [first, ...some, last].map((x, i) => {
      let own = seedOf(seed, 'section', go, i);
      for (let again = 1; wells && x.kind(own) === WELL_KIND; again++) own = seedOf(seed, 'section', go, i, again);
      if (x.kind(own) === WELL_KIND) wells++;
      return x.make(own);
    });
    const luck = parts(seedOf(seed, 'well', go))('bridge'), after = (can: (p: Piece, i: number) => boolean) => luck.shuffled(pieces.flatMap((p, i) => (i <= n && can(p, i) ? [i] : [])));
    const ways: [number[], (p: Piece) => Piece][] = [[after((p) => FORTRESS.includes(p.name)), (p) => bridged(p, wellOut(seedOf(seed, 'well', go)))], [after((p, i) => i > 0 && i < n && holed(p.name, pieces[i + 1].name)), swallowed], [after((p, i) => i > 0 && i < n && rises(p.name, pieces[i + 1].name)), (p) => lifted(p, fallOut(seedOf(seed, 'well', go)))], [after((p, i) => i > 0 && i < n && unrolls(p.name, pieces[i + 1].name)), (p) => spun(p, yarnOut(seedOf(seed, 'well', go)), seed)]];
    const open = ways.filter(([ends]) => ends.length);
    if (!wells && open.length && luck.rnd() < CONNECTED) {
      const [[at], joined] = open[Math.floor(luck.rnd() * open.length)];
      pieces[at] = joined(pieces[at]);
    }
    const course = join(`Semilla ${seed}`, pieces);
    if (!faults(buildTrack(course)).length) return course;
  }
  throw new Error(`no course for seed ${seed}`);
}

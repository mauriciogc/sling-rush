// A flying carpet over a road, and the clouds that blow whoever rides it off its sides. Written as a recipe, so a seed only has to write another one.
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Placed, Stretch, Track, TrapIn } from './track.ts';

/** One word for each bend, first one first: where the carpet goes by there (Left, Centre, Right; l, r: only a little) and what blows across it: `<` a cloud on its right that blows left, `>` one on its left that blows right,
 * `x` both by turns, or nothing. With `/`, a row of fans in the road below it throws whoever fell back up onto it, on the side the carpet leaves free: not where a cloud is on that side, or up you go through it.
 * A `|` between two of them: there it is cut (`leap`), and you fly from one piece to the next. */
export interface Act { half: number /* m, half as wide */; period: number /* s from one blow of a cloud to the next */; way: string }
export interface Carpet { at: number /* m, where it begins */; first: number /* m, its first bend */; every: number /* m from one to the next */; up: number /* m over the road */; acts: Act[]; leap?: Leap }
/** m from one piece to the next, and how much lower that one begins; each climbs to `high` over the road by its second bend. */
export interface Leap { gap: number; drop: number; high: number }

const GO = { L: -7.5, l: -4.2, C: 0, r: 4.2, R: 7.5 } as const; // lat of the carpet's middle
const HOLD = 6; // m it goes straight, before and after the middle of each bend
const ENTRY = { half: 9.5, long: 58 }; // broad where you fly onto it, for that many m
const ENDS = { from: 20, long: 32, wider: 1.5 }; // m past its last bend it turns for the middle, and takes to get there: there it is cut off, as where it begins, and off you fly
const CUT = { past: 20, half: 8.6, flat: 16, lead: 64 }; // m past a bend it is cut; half as wide at both edges; m the next piece goes straight on, and to its first bend
const FANS = { r: 2.6, n: 3, apart: 5.6, before: 20, clear: 0.6, reach: 17.4, lands: 60 }; // m: a row of them, that far before the bend, on the side the carpet leaves free, clear of its edge; none further from the middle of the road; and how far on they set you down at most
/** It holds you up that far over the cloth, m: you fly, you don't roll on it. */
export const HOVER = 1.7;
const CLOUD = { len: 40, before: 8, off: 9.5, up: 3 }; // m of carpet it blows across, and how far before the middle of the bend; from the carpet's edge to its middle; and over the carpet

type Path = [number, number, number, number][];
/** `spans` = the metre of the first bend of each act, and of its last. */
export function carpet(name: string, { at, first, every, up, acts, leap }: Carpet): { rugs: NonNullable<Course['rugs']>; traps: Placed<TrapIn>[]; spans: [number, number][] } {
  const paths: Path[] = [[[at, 0, up, ENTRY.half], [at + ENTRY.long, 0, up, ENTRY.half]]], traps: Placed<TrapIn>[] = [], fans: { s: number; side: number; k: number }[] = [], spans: [number, number][] = [];
  let n = 0, next = first, high = up;
  for (const { half, period, way } of acts) {
    const span: [number, number] = [next, next];
    for (const word of way.split(' ')) {
      const path = paths[paths.length - 1];
      if (word === '|') {
        const { gap, drop, high: top } = leap!, [last, lat, over] = path[path.length - 1], end = last - HOLD + CUT.past, on = end + gap;
        path.push([end, lat, over, CUT.half]);
        paths.push([[on, lat, top - drop, CUT.half], [on + CUT.flat, lat, top - drop, CUT.half]]);
        next = on + CUT.lead, high = top - drop;
        continue;
      }
      const s = next, lat = GO[word[0] as keyof typeof GO];
      if (leap && path.length > 2) high = leap.high;
      path.push([s - HOLD, lat, high, half], [s + HOLD, lat, high, half]);
      // (no two in time with each other: whoever goes by must look at each)
      const blows = (side: number, turn: number) => traps.push({ in: name, at: s - CLOUD.before, lat: lat - side * (half + CLOUD.off), kind: 'cloud', side, up: high + CLOUD.up, len: CLOUD.len, period, phase: (n * 0.382 + turn) % 1 });
      if (/[>x]/.test(word)) blows(1, 0);
      if (/[<x]/.test(word)) blows(-1, word.includes('x') ? 0.5 : 0);
      if (word.includes('/')) fans.push({ s, side: lat > 0 || (!lat && word.includes('<')) ? -1 : 1, k: paths.length - 1 });
      span[1] = s;
      next += every, n++;
    }
    spans.push(span);
  }
  const path = paths[paths.length - 1], [last, lat, over, half] = path[path.length - 1], s = last - HOLD;
  path.push([s + ENDS.from + HOLD, lat, over, half], [s + ENDS.from + HOLD + ENDS.long, 0, over, half + ENDS.wider]);
  for (const { s, side, k } of fans) {
    const along = { path: paths[k].map(([s, lat, up, half]) => ({ s, lat, up, half })) }, m = s - FANS.before, there = rugAt(along, m)!, edge = there.lat + side * (there.half + FANS.clear + FANS.r);
    const onto = Math.max(there.up, ...along.path.filter((x) => x.s > m && x.s < m + FANS.lands).map((x) => x.up));
    for (let i = 0; i < FANS.n; i++) {
      const lat = edge + side * i * FANS.apart;
      if (Math.abs(lat) <= FANS.reach) traps.push({ in: name, at: m, lat, kind: 'fan', r: FANS.r, len: 6, force: 40, up: true, onto });
    }
  }
  return { rugs: paths.map((p) => ({ in: name, at: p[0][0], path: p.map(([m, ...x]) => [m - p[0][0], ...x]) })), traps, spans };
}

type Rug = Track['rugs'][number];
/** A carpet at metre `s`: its middle, how high over the road, half as wide, and how much it goes aside and up per metre. */
export function rugAt({ path }: Rug, s: number): { lat: number; up: number; half: number; goesLat: number; goesUp: number } | null {
  const last = path.length - 1;
  if (s < path[0].s || s > path[last].s) return null;
  const i = Math.min(last - 1, path.findIndex((_, n) => s <= path[n + 1].s)), a = path[i], b = path[i + 1], long = b.s - a.s, x = (s - a.s) / long, e = x * x * (3 - 2 * x), rate = (6 * x * (1 - x)) / long;
  return { lat: a.lat + (b.lat - a.lat) * e, up: a.up + (b.up - a.up) * e, half: a.half + (b.half - a.half) * e, goesLat: (b.lat - a.lat) * rate, goesUp: (b.up - a.up) * rate };
}
const STEP_UP = 0.9; // m: a ball no lower than that under it is lifted onto it; lower, it goes by beneath
/** The carpet that holds up a ball at (`s`, `lat`), its middle `high` m over the road: the highest under it. */
export function rugUnder(track: Track, s: number, lat: number, high: number): (NonNullable<ReturnType<typeof rugAt>> & { n: number; left: number /* m of it still ahead */ }) | null {
  let best: ReturnType<typeof rugUnder> = null;
  track.rugs.forEach((k, n) => {
    const r = rugAt(k, s);
    if (r && Math.abs(lat - r.lat) < r.half + 0.25 && high - r.up > -STEP_UP && (!best || r.up > best.up)) best = { ...r, n, left: k.path[k.path.length - 1].s - s };
  });
  return best;
}

export const CARPETS = ['original', 'eses', 'ventarrón', 'a brincos'] as const;
/** Which of them a seed gives. */
export const carpetKind = (seed: number): (typeof CARPETS)[number] => CARPETS[Math.floor(seeded(seedOf(seed, 'kind'))() * CARPETS.length)];
/** How wild a seed is, whichever its kind: sharp bends of the road (as many as `n`, between acts, `words` bends of the carpet long: broad there, and nothing blows), and degrees of its wide ones;
 * m from one bend of the carpet to the next; half as wide as it is in each act; s between blows; and of each kind: `gusts` = how often a cloud blows at a bend; `thin` = m less of half its width; `both` = bends of an act with one on each side; `cuts` = the bends of each act, and where it is cut. */
const MOODS = {
  tranquila: { sharp: { n: 0, words: 0 }, wide: [20, 34], every: 61, half: [8, 7.4, 6.8], period: 3, eses: { gusts: 0.3, thin: 0 }, wind: { both: 0 }, hops: { gusts: 0.5, gap: 18, drop: 4.5, cuts: ['..|..', '..|..', '..|..'] } },
  movida: { sharp: { n: 1, words: 2 }, wide: [30, 44], every: 56, half: [7.4, 6.6, 6], period: 2.6, eses: { gusts: 0.6, thin: 0.4 }, wind: { both: 1 }, hops: { gusts: 0.7, gap: 22, drop: 5, cuts: ['..|..', '.|..|..', '.|..'] } },
  desatada: { sharp: { n: 2, words: 3 }, wide: [36, 52], every: 52, half: [7, 6, 5.4], period: 2.4, eses: { gusts: 0.8, thin: 0.7 }, wind: { both: 2 }, hops: { gusts: 0.9, gap: 25, drop: 5.5, cuts: ['..|.', '.|..|.', '.|..'] } },
} as const;
export const carpetMood = (seed: number) => (Object.keys(MOODS) as (keyof typeof MOODS)[])[Math.floor(seeded(seedOf(seed, 'mood'))() * 3)];

const BENDS = 4, TOP = 13.5; // bends of the carpet in an act; m over the road, the highest of a cut one
const TIGHT = [86, 96] as const, BROAD = 8.8; // m, the radius of a sharp bend, and half as wide as the carpet is in it
const TAIL = { before: 22, after: 76 }; // m before the end of the carpet the road starts to narrow, and it goes on past it

type Luck = ReturnType<ReturnType<typeof parts>>;
/** A cloud on the outer side of a bend, so that the other one stays free for the fans. */
const outer = (luck: Luck, go: string) => (/l/i.test(go) ? '>' : /r/i.test(go) ? '<' : luck.rnd() < 0.5 ? '>' : '<');

/** From one side of the road to the other, over and over; now and then it stays on one for two bends. */
function eses(luck: Luck, { gusts }: { gusts: number }): string[] {
  let side = luck.side();
  return [0, 1, 2].map(() => {
    const stays = Math.floor(luck.between(1, BENDS + 2)); // (past the last one: none)
    return Array.from({ length: BENDS }, (_, i) => {
      if (i !== stays) side = -side;
      const go = side < 0 ? 'L' : 'R';
      return go + (luck.rnd() < gusts ? outer(luck, go) : '') + (i % 2 ? '' : '/');
    }).join(' ');
  });
}

/** Nearly straight on, and a cloud at every bend. */
function wind(luck: Luck, { both }: { both: number }): string[] {
  let was = 'C';
  return [0, 1, 2].map(() => {
    const two = new Set(luck.shuffled([1, 3]).slice(0, both));
    return Array.from({ length: BENDS }, (_, i) => {
      const go = (was = luck.shuffled(['l', 'C', 'r'].filter((x) => x !== was))[0]);
      return go + (two.has(i) ? 'x' : outer(luck, go)) + (i % 2 ? '' : '/');
    }).join(' ');
  });
}

/** Cut in pieces: a climb, and off its edge onto the next one, lower. Nothing blows right before an edge; and there are fans at the first bend of each. */
function hops(luck: Luck, { gusts, cuts }: { gusts: number; cuts: readonly string[] }): string[] {
  let side = luck.side(), fresh = true;
  return cuts.map((act) => [...act].map((c, i) => {
    if (c === '|') return (fresh = true), c;
    side = -side;
    const go = side < 0 ? 'l' : 'r', word = go + (act[i + 1] !== '|' && luck.rnd() < gusts ? outer(luck, go) : '') + (fresh ? '/' : '');
    fresh = false;
    return word;
  }).join(' '));
}

/** La Alfombra by its seed: the same ramp onto it, and the same way out; and another carpet over another road. */
export function carpets(original: Piece, seed: number): Piece {
  const kind = carpetKind(seed);
  if (kind === 'original') return original;
  const { name, stretches: old } = original, mood = MOODS[carpetMood(seed)], part = parts(seed), cloth = part('cloth'), road = part('road');
  const ways = kind === 'eses' ? eses(cloth, mood.eses) : kind === 'ventarrón' ? wind(cloth, mood.wind) : hops(cloth, mood.hops), sharp = new Set(road.shuffled([0, 1]).slice(0, mood.sharp.n));
  const acts: (Act & { sharp: boolean })[] = ways.flatMap((way, i) => [
    { way, half: mood.half[i] - (kind === 'eses' ? mood.eses.thin : 0), period: mood.period, sharp: false },
    ...(sharp.has(i) ? [{ way: Array.from({ length: mood.sharp.words }, () => 'C').join(' '), half: BROAD, period: mood.period, sharp: true }] : []),
  ]);
  const [{ at, path: [[, , up]] }] = original.rugs!, { rugs, traps, spans } = carpet(name, { at, first: at + 88, every: mood.every, up, acts, leap: kind === 'a brincos' ? { ...mood.hops, high: TOP } : undefined });
  const over = rugs[rugs.length - 1], last = over.at + over.path[over.path.length - 1][0], under = old[2], { width, wall } = under, stretches: Stretch[] = old.slice(0, 3);
  let end = stretches.reduce((a, x) => a + x.len, 0), side = road.side();
  acts.forEach((act, i) => {
    // (each goes halfway to the next one; a sharp bend the other way from the act it leaves, or on round the next one it would close on itself)
    const to = i === acts.length - 1 ? last - TAIL.before : Math.round((spans[i][1] + spans[i + 1][0]) / 2), len = to - end;
    if (act.sharp) stretches.push({ len, turn: Math.round(((-side * len) / road.between(TIGHT[0], TIGHT[1])) * (180 / Math.PI)), slope: -10, width, wall });
    else stretches.push({ len, turn: (side = -side) * Math.round(road.between(mood.wide[0], mood.wide[1])), slope: -10, width, wall });
    end = to;
  });
  stretches.push({ ...old[old.length - 1], len: TAIL.before + TAIL.after });
  return { ...original, stretches, rugs, traps: [...traps, ...original.traps.filter((x) => x.kind !== 'cloud' && x.kind !== 'fan')] };
}

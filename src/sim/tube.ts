// Tubo: the floor curls into a closed tube and you roll all round its inside. By its seed: the original; petals from end to end, their gap always
// a short turn round from the last (petalos); the original's traps and petals by turns, one and one, all round it (mezcla);
// or only its traps and boosts, no petals (trampas).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Placed, TrapIn } from './track.ts';

export const TUBE = 'Tubo';
export const BORES = ['original', 'petalos', 'mezcla', 'trampas'] as const;
/** Which of them a seed gives. */
export const boreKind = (seed: number): (typeof BORES)[number] => BORES[Math.floor(seeded(seedOf(seed, 'kind'))() * BORES.length)];

type Trap = Placed<TrapIn>;
type Strip = Course['strips'][number];
type Luck = ReturnType<ReturnType<typeof parts>>;
const R = 5.5, AROUND = 2 * Math.PI * R;
/** Where something is round the tube, from its angle: ° from the bottom, to the right (180 = the ceiling). */
const lat = (turn: number): number => { const m = (turn * Math.PI * R) / 180; return m - Math.round(m / AROUND) * AROUND; };
const boost = (at: number, len: number, turn: number): Strip => ({ in: TUBE, at, len, lat: lat(turn), width: 6, kind: 'boost' });

/** The original's sets of petals: how many, how wide each is (°). With one alone, how far round its gap is from where you come, ° at least and at most; with more, how far off a petal's middle may be from there. */
const SETS = { two: { n: 2, wide: 80 }, three: { n: 3, wide: 62 }, tight: { n: 2, wide: 118 }, one: { n: 1, wide: 240 } };
type Petals = keyof typeof SETS;
const ROUND = { one: [75, 105], off: 14 };
/** A set of them for whoever comes at `turn`: always one in the way; and the gap that is nearest. */
function petals(at: number, which: Petals, turn: number, { between, side }: Luck): { trap: Trap; gap: number } {
  const { n, wide } = SETS[which], way = side(), gap = n === 1 ? turn + way * between(ROUND.one[0], ROUND.one[1]) : turn + way * (180 / n - between(0, ROUND.off));
  // (at0 goes the other way round, from the left: the bottom is −90)
  return { trap: { in: TUBE, at, kind: 'blades', r: R, n, wide, at0: Math.round(-90 - gap - 180 / n), slips: true }, gap };
}

/** Pétalos: m to the first set, from one to the next and after the last; how many; and the boosts before some of the gaps, that show the way: m before it, and how long. */
const ONLY = { first: 70, apart: 58, after: 76, n: [6, 7], boost: { before: 26, len: 16 } };
function only(original: Piece, seed: number): Piece {
  const luck = parts(seed), turns = luck('petals'), n = ONLY.n[luck('sets').rnd() < 0.5 ? 0 : 1], [road] = original.stretches, traps: Trap[] = [], strips: Strip[] = [];
  const order: Petals[] = ['two', ...luck('order').shuffled<Petals>(['three', 'tight', 'one', 'two', 'one', 'three']).slice(0, n - 1)], odd = luck('boosts').rnd() < 0.5 ? 0 : 1;
  let turn = 0;
  order.forEach((which, i) => {
    const at = ONLY.first + i * ONLY.apart, { trap, gap } = petals(at, which, turn, turns);
    traps.push(trap);
    if (i % 2 === odd) strips.push(boost(at - ONLY.boost.before, ONLY.boost.len, gap));
    turn = gap;
  });
  return { ...original, stretches: [{ ...road, len: ONLY.first + (n - 1) * ONLY.apart + ONLY.after }], traps, strips };
}

/** Mezcla: m to the first trap, from it to its petals and from those to the next trap; how many of each; what the traps are, each right where you come, a boost across from it: posts in a row, in two, or the plates that throw you across. */
const MIX = { first: 60, petals: 62, next: 42, after: 76, n: 4, across: 16 };
const TRAPS = { row: [[0, [-6, -2, 2, 6]]], rows: [[0, [-6, -2, 2, 6]], [12, [-4, 0, 4]]], plates: [[0, [-4.6, 0, 4.6]]] } as const;
/** One of them, its middle at `turn`. */
const trapAt = (at: number, kind: keyof typeof TRAPS, turn: number): Trap[] => TRAPS[kind].flatMap(([on, lats]) => lats.map((x): Trap => {
  const place = { in: TUBE, at: at + on, lat: lat(turn + (x * 180) / (Math.PI * R)) };
  return kind === 'plates' ? { ...place, kind: 'popper', half: 1.9, period: 1.5, phase: x * 0.07 } : { ...place, kind: 'pin', r: 0.7 };
}));
function mixed(original: Piece, seed: number): Piece {
  const luck = parts(seed), turns = luck('petals'), [road] = original.stretches, traps: Trap[] = [], strips: Strip[] = [];
  const { shuffled } = luck('order'), kinds = shuffled<keyof typeof TRAPS>(['plates', 'rows', 'plates', 'row']), sets = shuffled<Petals>(['two', 'three', 'tight', 'one']);
  // (the plates throw you across: after them, petals with a gap as near from either side)
  kinds.forEach((kind, i) => {
    const j = sets.findIndex((x, k) => k >= i && (kind === 'plates' ? SETS[x].n === 2 : SETS[x].n !== 2));
    [sets[i], sets[j]] = [sets[j], sets[i]];
  });
  let turn = 0, at = MIX.first;
  kinds.forEach((kind, i) => {
    traps.push(...trapAt(at, kind, turn));
    strips.push(boost(at - 6, MIX.across, turn + 180));
    const { trap, gap } = petals(at + MIX.petals, sets[i], turn, turns);
    traps.push(trap);
    turn = gap;
    at += MIX.petals + MIX.next;
  });
  return { ...original, stretches: [{ ...road, len: at - MIX.next + MIX.after }], traps, strips };
}

/** Trampas: m to the first, from one to the next and after the last; how many; and how far round from each its boost is, ° (the plates throw you right across, onto theirs). The next trap waits where that boost left you. */
const BARE = { first: 60, apart: 56, after: 72, n: [7, 8], round: [100, 180] };
function trapped(original: Piece, seed: number): Piece {
  const luck = parts(seed), n = BARE.n[luck('traps').rnd() < 0.5 ? 0 : 1], { between, side } = luck('boosts'), [road] = original.stretches, traps: Trap[] = [], strips: Strip[] = [];
  let turn = 0;
  luck('order').shuffled<keyof typeof TRAPS>(['plates', 'rows', 'plates', 'row', 'plates', 'rows', 'plates', 'row']).slice(0, n).forEach((kind, i) => {
    const at = BARE.first + i * BARE.apart;
    traps.push(...trapAt(at, kind, turn));
    turn += kind === 'plates' ? 180 : side() * between(BARE.round[0], BARE.round[1]);
    strips.push(boost(at - 6, MIX.across, turn));
  });
  return { ...original, stretches: [{ ...road, len: BARE.first + (n - 1) * BARE.apart + BARE.after }], traps, strips };
}

/** Tubo by its seed. */
export function bores(original: Piece, seed: number): Piece {
  const make = { original: (p: Piece) => p, petalos: only, mezcla: mixed, trampas: trapped }[boreKind(seed)];
  return make(original, seed);
}

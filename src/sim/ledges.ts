// Cornisa: a ledge along the great wall of the fortress, under swinging hammers. By its seed: the original; twice as long, bending tighter and steeper, its last hammers in a wave (cierra); in pieces, a gap to jump
// before each hammer (rota); or few hammers, but giant ones, that sweep the road from side to side (gigantes). Half of all these end down a well of the fortress (pozo). No calm ones: longer and wilder (user).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Placed, Stretch, TrapIn } from './track.ts';
import { bridged, WELL_KIND, wellOut } from './well.ts';

export const LEDGE = 'Cornisa';
const MAKES = ['original', 'cierra', 'rota', 'gigantes'] as const;
export const LEDGES = [...MAKES, WELL_KIND] as const;
/** What a seed makes of the ledge itself, whether it ends down a well or not. */
export const ledgeMake = (seed: number): (typeof MAKES)[number] => MAKES[Math.floor(seeded(seedOf(seed, 'kind'))() * MAKES.length)];
/** Which of them a seed gives. */
export const ledgeKind = (seed: number): (typeof LEDGES)[number] => {
  const kind = ledgeMake(seed);
  return kind !== 'original' && parts(seed)('ends').rnd() < 0.5 ? WELL_KIND : kind;
};

const SWING = { kind: 'hammer', swing: 1.05, speed: 2 } as const;
const boost = (at: number, len = 16, width = 5): Course['strips'][number] => ({ in: LEDGE, at, len, width, kind: 'boost' });
/** Each of these hammers as you find the one before it, coming at `pace` m/s: get into the rhythm at the first and you go through them all. */
const wave = (ats: number[], from: number, speed: number, pace: number): number[] => ats.map((at) => from - ((at - ats[0]) / pace) * speed);

/** Cierra: its bends, one after the other, [m, degrees, slope]; m to the first hammer and from one to the next; how many swing each on its own, and how many in the wave; and how fast you come to it, m/s. */
const TIGHT = { bends: [[90, 14, -9], [90, 26, -11], [90, 42, -13], [90, 58, -15]], first: 48, every: 34, alone: 4, wave: 5, pace: 43 };
function tightens(original: Piece, seed: number): Piece {
  const { bends, first, every, alone, wave: n, pace } = TIGHT, way = parts(seed)('way').side(), luck = parts(seed)('swing'), [road] = original.stretches, ats = Array.from({ length: alone + n }, (_, i) => first + i * every);
  const phases = [...ats.slice(0, alone).map(() => luck.between(0, 2 * Math.PI)), ...wave(ats.slice(alone), luck.between(0, 2 * Math.PI), SWING.speed, pace)];
  return {
    ...original,
    stretches: bends.map(([len, turn, slope], i) => ({ ...(i ? {} : { name: LEDGE }), len, turn: way * turn, slope, width: road.width, wall: i === 3 ? 2.2 : road.wall })),
    traps: ats.map((at, i) => ({ in: LEDGE, at, ...SWING, phase: phases[i] })),
    strips: [...original.strips, boost(first + (alone - 1) * every + 8)],
  };
}

/** Rota: m down to the first gap, of each gap, and of each piece after it; how much lower it starts, how steep, and degrees it bends; and its hammers, m into each piece, the first of them far enough to be seen from before the jump. */
const BROKEN = { down: 80, gap: 34, piece: 92, last: 100, drop: 7, slope: -11, turn: 17, width: 11, first: 40, hammer: 50 };
/** How many gaps. */
export const ledgeGaps = (seed: number): number => (parts(seed)('mood').rnd() < 0.5 ? 2 : 3);
function broken(original: Piece, seed: number): Piece {
  const { down, gap, piece, last, drop, slope, turn, width, first, hammer } = BROKEN, n = ledgeGaps(seed), way = parts(seed)('way').side(), luck = parts(seed)('swing'), on = { slope, width, wall: 1.4 };
  const stretches: Stretch[] = [{ name: LEDGE, len: down, turn: way * turn, ...on }], traps: Placed<TrapIn>[] = [], strips = [...original.strips], swings = (at: number) => traps.push({ in: LEDGE, at, ...SWING, phase: luck.between(0, 2 * Math.PI) });
  swings(first);
  let at = down;
  for (let i = 0; i < n; i++) {
    const len = i === n - 1 ? last : piece;
    stretches.push({ len: gap, slope, width, gap: true }, { len, drop, turn: way * turn, ...on });
    at += gap;
    strips.push(boost(at + 14, 14));
    swings(at + hammer);
    at += len;
  }
  return { ...original, stretches, traps, strips };
}

/** Gigantes: m to the first and from one to the next, how many; how big, × a usual one, and how far and fast they swing; and the road under them: broader, steep, m before and after, and degrees it bends. */
const GREAT = { first: 80, every: 72, n: 5, big: 5, swing: 0.3, speed: 1.25, slope: -13, width: 22, opens: 44, after: 44, turn: 70 };
function great(original: Piece, seed: number): Piece {
  const { first, every, n, big, swing, speed, slope, width, opens, after, turn } = GREAT, way = parts(seed)('way').side(), luck = parts(seed)('swing'), [road] = original.stretches, long = first + (n - 1) * every + after - opens;
  return {
    ...original,
    stretches: [{ name: LEDGE, len: opens, slope: road.slope, width: road.width, to: width, wall: road.wall }, { len: long, turn: way * turn, slope, width, wall: 1.8 }],
    traps: Array.from({ length: n }, (_, i) => ({ in: LEDGE, at: first + i * every, kind: 'hammer', swing, speed, big, phase: luck.between(0, 2 * Math.PI) })),
    strips: [...original.strips, ...Array.from({ length: n - 1 }, (_, i) => boost(first + i * every + 14, 14))],
  };
}

/** Cornisa by its seed. */
export function ledges(original: Piece, seed: number): Piece {
  const make = { original: (p: Piece) => p, cierra: tightens, rota: broken, gigantes: great }[ledgeMake(seed)], made = make(original, seed);
  return ledgeKind(seed) === WELL_KIND ? bridged(made, wellOut(seed)) : made;
}

// Sacacorchos: the floor turns right over and you with it, stuck to it. By its seed: the original; the same with its boosts strewn anywhere (turbos);
// or cut in pieces, each a little lower: you roll off one and come down on the next, already further round (partido).
import type { Piece } from './pieces.ts';
import { parts, seeded, seedOf } from './seed.ts';
import type { Course, Stretch } from './track.ts';

export const CORKSCREW = 'Sacacorchos';
export const TWISTS = ['original', 'turbos', 'partido'] as const;
/** Which of them a seed gives. */
export const twistKind = (seed: number): (typeof TWISTS)[number] => TWISTS[Math.floor(seeded(seedOf(seed, 'kind'))() * TWISTS.length)];

type Strip = Course['strips'][number];
const boost = (at: number, len: number, lat: number, width: number): Strip => ({ in: CORKSCREW, at, len, lat, width, kind: 'boost', chain: true });

/** Turbos: the original's, each anywhere across: m of a row it may move on or back, how far aside at most, and m aside from one to the next, at least and at most (or going straight takes them all, or nobody gets there). */
const STREWN = { moves: 4, aside: 5.6, step: [3.5, 9.5] };
function strewn(original: Piece, seed: number): Piece {
  const { between, rnd } = parts(seed)('boosts');
  let last = between(-STREWN.aside, STREWN.aside);
  const strips = original.strips.map((x, i) => {
    let lat = last;
    while (i && (Math.abs(lat - last) < STREWN.step[0] || Math.abs(lat - last) > STREWN.step[1])) lat = between(-STREWN.aside, STREWN.aside);
    last = lat;
    return { ...x, at: x.at + Math.round((rnd() * 2 - 1) * STREWN.moves), lat };
  });
  return { ...original, strips };
}

/** Partido: m of floor before it turns and after, how long each piece is and each gap; how much lower the next one is (as you stand there: you roll off and come down on it, however slow; no jump); how many gaps, and ° the floor turns in each of them (the rest, up to `turns`, in the pieces); and each piece's boost: m to it, how long, how far aside. */
const PIECES = { flat: 26, len: 66, gap: 14, lower: 2.4, gaps: 4, skips: 25, turns: 720, boost: 18, long: 17, aside: [2.5, 5] };
function pieces(original: Piece, seed: number): Piece {
  const luck = parts(seed)('pieces'), { flat, len, gap, lower, gaps, skips, turns } = PIECES, [road, , out] = original.stretches, { name: _, ...on } = road, way = luck.side(), each = (turns - gaps * skips) / (gaps + 1);
  const stretches: Stretch[] = [{ ...road, len: flat, holds: true }], strips: Strip[] = [];
  let side = luck.side();
  for (let i = 0; i <= gaps; i++, side = -side) {
    strips.push(boost(flat + i * (len + gap) + PIECES.boost, PIECES.long, side * luck.between(PIECES.aside[0], PIECES.aside[1]), 5));
    stretches.push({ ...on, len, twist: way * each, holds: true });
    if (i < gaps) stretches.push({ ...on, len: gap, twist: way * skips, gap: true, holds: true, lower });
  }
  return { ...original, stretches: [...stretches, { ...on, len: flat, holds: true }, out], strips };
}

/** Sacacorchos by its seed. */
export function twists(original: Piece, seed: number): Piece {
  const make = { original: (p: Piece) => p, turbos: strewn, partido: pieces }[twistKind(seed)];
  return make(original, seed);
}

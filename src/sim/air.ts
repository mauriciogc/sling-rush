// The air of a storm: its currents, that take you along with them. Pure functions of the place.
import type { Track } from './track.ts';

const FADE = 16; // m a current takes to begin, and to die out

const smooth = (k: number): number => {
  const x = Math.max(0, Math.min(1, k));
  return x * x * (3 - 2 * x);
};

/** Where a current's middle is at metre `s`, how much it goes aside and up per metre, and how strong it is there. */
export function currentAt({ path }: Track['currents'][number], s: number): { lat: number; up: number; goesLat: number; goesUp: number; strong: number } | null {
  const last = path.length - 1;
  if (s < path[0].s || s > path[last].s) return null;
  const i = Math.min(last - 1, path.findIndex((_, n) => s <= path[n + 1].s)), a = path[i], b = path[i + 1], x = (s - a.s) / (b.s - a.s), rate = (6 * x * (1 - x)) / (b.s - a.s);
  return { lat: a.lat + (b.lat - a.lat) * smooth(x), up: a.up + (b.up - a.up) * smooth(x), goesLat: (b.lat - a.lat) * rate, goesUp: (b.up - a.up) * rate, strong: smooth(Math.min(s - path[0].s, path[last].s - s) / FADE) };
}

/** The air at a spot, `up` m over the middle of the sky: how much of a current it is, 0..1, where that one's middle is and how it goes per metre. */
export interface Air { fast: number; lat: number; up: number; goesLat: number; goesUp: number }
export function airAt(track: Track, s: number, lat: number, up: number): Air {
  const air: Air = { fast: 0, lat, up, goesLat: 0, goesUp: 0 };
  for (const k of track.currents) {
    const c = currentAt(k, s), fast = c ? c.strong * smooth((k.r - Math.hypot(lat - c.lat, up - c.up)) / (k.r * 0.4)) : 0;
    if (c && fast > air.fast) Object.assign(air, c, { fast });
  }
  return air;
}

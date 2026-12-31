// The great rocks of the sky, as spines (see `crag` in track.ts).
export type Spine = [number, number, number][];

/** A stack of rock standing out of the clouds, broad below, its top `r` thick, `up` over the middle of the sky; `lean` = m its foot is off to one side. */
export const stack = (lat: number, r: number, up = 15, lean = 0): Spine => [[lat + lean, -120, r * 3.4], [lat + lean * 0.42 + 1.5, -42, r * 2.1], [lat + lean * 0.2 - 0.6, -16, r * 1.35], [lat + 0.5, 0, r * 1.05], [lat, up, r]];

/** A bridge the wind has cut out of the rock: a leg at each side, `half` m off its middle, and its back, `up` high there and a little more in the middle. */
export const bridge = (lat: number, half: number, up: number, r: number): Spine[] => [
  ...[-1, 1].map((k): Spine => [[lat + k * (half + 14), -120, r * 3.2], [lat + k * (half + 5), -36, r * 2], [lat + k * (half + 1), up - 12, r * 1.3], [lat + k * half, up, r * 1.15]]),
  [[lat - half, up, r * 1.15], [lat - half * 0.45, up + 1.6, r], [lat + half * 0.45, up + 1.6, r * 0.95], [lat + half, up, r * 1.15]],
];

/** How far aside and up a spot `lat`, `up` of its plane is from the nearest of a spine, and how thick it is there. */
export function beside(spine: Spine, lat: number, up: number): { side: number; up: number; r: number } {
  let best = { side: Infinity, up: Infinity, r: 0 }, least = Infinity;
  for (let i = 1; i < spine.length; i++) {
    const [x0, y0, r0] = spine[i - 1], [x1, y1, r1] = spine[i], x = x1 - x0, y = y1 - y0, a = lat - x0, b = up - y0, k = Math.max(0, Math.min(1, (a * x + b * y) / (x * x + y * y)));
    const at = { side: a - k * x, up: b - k * y, r: r0 + (r1 - r0) * k }, gap = Math.hypot(at.side, at.up) - at.r;
    if (gap < least) (least = gap), (best = at);
  }
  return best;
}

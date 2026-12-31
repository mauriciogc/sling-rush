// La máquina de chicles, one of the starts (start.ts): the eight in its globe, its fan tossing them about, higher with each number of the countdown; then its door snaps open and it blows them all out, across the air, to where the road begins.
// All of it a function of the race clock.

/** m from the middle of the globe: how wide it is inside, and where its door is. */
export const GLOBE = { r: 12, door: 11.4 };
/** Where each floats: m to the right and ahead of the middle, by slot, each in a place of its own (the player behind the rest, calmer: the camera goes with it); and where and when it goes through the door, m to the right and up, and s after the start: those that land further on, first (LANDS in start.ts). */
const HOMES: [number, number][] = [[0, -3.2], [-2.8, -2.1], [2.8, -2.1], [-1.75, 0.7], [1.75, 0.7], [-4.8, 0.5], [0, 3], [4.8, 0.5]];
const OUT: [number, number, number][] = [[0, 1.9, 0.5], [-1.6, 1.5, 0.468], [1.6, 1.5, 0.484], [-1.8, 2.9, 0.438], [1.8, 2.9, 0.453], [-0.9, 4.1, 0.422], [0, 2.9, 0.39], [0.9, 4.1, 0.406]];
/** The gusts, one with each number: s before the start, and how hard it blows from then on, 0..1; s it takes to get there. */
export const GUSTS = [[2.9, 0.22], [1.95, 0.55], [0.95, 1]];
const TOSS = { rises: 0.45, high: 3.4, aside: 0.6, calm: 0.3, speed: 56 }; // m each hop is at most, and it drifts to every side; the player's share of all that; and m/s they come out at
/** s the door takes to snap open. */
const OPENS = 0.14;
/** How steeply they leave it, rad. */
export const RISES = 0.2;

/** How hard the fan blows, 0..1 (more than 1 as it blows them out). */
export function blows(time: number): number {
  let much = 0;
  for (const [from, to] of GUSTS) {
    const k = Math.max(0, Math.min(1, (time + from) / TOSS.rises));
    much += (to - much) * k * k * (3 - 2 * k);
  }
  return time < 0 ? much : 1 + 1.2 * Math.min(1, time / 0.15) * Math.max(0, Math.min(1, (1.6 - time) / 0.8));
}
/** How open its door is, 0..1. */
export const opened = (time: number): number => Math.max(0, Math.min(1, (time + 0.02) / OPENS)) ** 2;
/** s after the start each is out of it. */
export const leaves = (slot: number): number => OUT[slot][2];

/** Where one is, m to the right and ahead of the middle, and over the floor. */
export function tossed(slot: number, time: number): { lat: number; on: number; up: number } {
  const [x, z] = HOMES[slot], share = slot ? 1 : TOSS.calm;
  const floats = (t: number) => {
    // (each at its own beat; a hop is quick off the floor and hangs up there. The clock runs on, and only how high changes, so nobody jumps from one place to another)
    const much = Math.min(1, blows(Math.min(t, -1e-4))), beat = 2.6 + ((slot * 5) % 8) * 0.17, drift = TOSS.aside * share * much;
    return { lat: x + drift * Math.sin(t * beat * 0.9 + slot * 2.1), on: z + drift * Math.sin(t * beat * 1.13 + slot * 1.3), up: TOSS.high * share * much * (0.55 + 0.45 * Math.sin(slot * 1.9)) * Math.abs(Math.sin(t * beat + slot * 1.7)) };
  };
  // (off, ever faster, each when it has to so as to be out in its turn)
  const [lat, high, at] = OUT[slot], far = GLOBE.door - z, takes = Math.min(at, (2 * far) / TOSS.speed), from = at - takes, now = floats(time), k = Math.max(0, Math.min(1, (time - from) / takes));
  if (!k) return now;
  const way = k * k, turn = k * k * (3 - 2 * k);
  return { lat: now.lat + (lat - now.lat) * turn, on: now.on + (GLOBE.door - now.on) * way, up: now.up + (high - now.up) * turn };
}

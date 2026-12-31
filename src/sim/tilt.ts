// A stretch of floor that tips toward the side where most balls are. It moves the course's own samples, so everything
// that asks them (frames, walls, camera, strips) tips along; its floor has no collider, the balls ask `floor` instead.
import { locate, type Sample } from './track.ts';
import { add, scale, type V3 } from './vec.ts';

const MAX = (60 * Math.PI) / 180;
const RAMP = 46; // m it takes to go from level to fully tipped, at each end
const EAGER = 5; // how few balls it takes to tip it right over
const TIPSY = 1.5; // the level is no place to rest: once it leans it goes on by itself; right over, whoever crosses the middle brings it back
const SPRING = 30, DAMP = 7; // how fast it goes

export class Tilt {
  angle = 0; // + = the right side down
  readonly s0: number;
  readonly s1: number;
  private speed = 0;
  private samples: Sample[];
  private before?: Tilt;
  private level: { right: V3; up: V3; share: number }[];

  constructor(samples: Sample[], { s0, s1 }: { s0: number; s1: number }, before?: Tilt) {
    this.samples = samples;
    this.before = before;
    this.s0 = s0;
    this.s1 = s1;
    this.level = samples.slice(s0, s1 + 1).map(({ right, up }, i) => {
      const e = Math.max(0, Math.min(1, (Math.min(i, s1 - s0 - i) - 2) / RAMP));
      return { right, up, share: e * e * (3 - 2 * e) };
    });
  }
  has(s: number): boolean {
    return s >= this.s0 && s <= this.s1;
  }
  /** -1..1, how far over it is at `s`. */
  lean(s: number): number {
    return (this.angle / MAX) * (this.level[s - this.s0]?.share ?? 0);
  }
  /** The most it can tip at `s`, radians. */
  steepest(s: number): number {
    return MAX * (this.level[s - this.s0]?.share ?? 0);
  }
  /** `sides` = where each ball on it is, -1 left edge .. 1 right edge. */
  step(sides: number[], dt: number): void {
    // (right after another one, it goes the other way from it until somebody is on it)
    if (!sides.length && this.before) return this.go(-this.before.angle, dt);
    if (!sides.length && Math.abs(this.angle) + Math.abs(this.speed) < 1e-4) return;
    const over = this.angle / MAX, fall = sides.length ? over * (1 + TIPSY * Math.max(0, 1 - Math.abs(over))) : 0;
    const pull = (sides.reduce((a, x) => a + x, 0) / (sides.length + 1)) * EAGER + fall;
    this.go(MAX * Math.max(-1, Math.min(1, pull)), dt);
  }
  private go(to: number, dt: number): void {
    this.speed += ((to - this.angle) * SPRING - this.speed * DAMP) * dt;
    this.turn(this.angle + this.speed * dt);
  }
  reset(): void {
    this.speed = 0;
    this.turn(0);
  }
  private turn(angle: number): void {
    this.angle = angle;
    this.level.forEach(({ right, up, share }, i) => {
      const c = Math.cos(angle * share), n = Math.sin(angle * share), s = this.samples[this.s0 + i];
      s.right = add(scale(right, c), up, -n);
      s.up = add(scale(up, c), right, n);
    });
  }
  /** Under `p`, close to sample `s`: how high over the floor it is, how much the floor climbs per metre on, and how fast it rises. */
  floor(s: number, p: V3): { height: number; grade: number; rise: number } {
    const S = this.samples, a = S[s], f = locate(a, p), on = (p.x - a.p.x) * a.fwd.x + (p.y - a.p.y) * a.fwd.y + (p.z - a.p.z) * a.fwd.z;
    const back = locate(S[s - 1], p).height, next = locate(S[s + 1], p).height, k = Math.min(1, Math.abs(on));
    return { height: f.height + ((on > 0 ? next : back) - f.height) * k, grade: (back - next) / 2, rise: -this.speed * this.level[s - this.s0].share * f.lat };
  }
}

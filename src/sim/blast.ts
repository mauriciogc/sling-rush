// The impact bomb's shock wave: a ring that grows along the floor round whoever used it. It is no body in the physics: it goes by `s` and `lat`, on down the course as fast as they went, so
// it gets those behind the same as those ahead, whatever the course does. In the air there is no floor to run along: it grows every way.
import { BOMB } from './tuning.ts';
import { DT, type Ball, type Race } from './race.ts';
import { across } from './track.ts';
import { dot } from './vec.ts';

export class Blast {
  readonly owner: number;
  s: number;
  lat: number;
  readonly high: number; // m over the course's floor it runs at
  readonly air: boolean;
  r = 0;
  age = 0;
  private on: number; // m/s down the course
  private met = new Set<number>(); // those it has gone past, whatever it did to them

  constructor(by: Ball) {
    this.owner = by.slot;
    this.s = by.s;
    this.lat = by.lat;
    this.air = !!(by.flight || by.wire || by.soar);
    this.high = this.air || by.grounded || by.rug >= 0 ? Math.max(0, by.height) : 0; // (in a jump, down on the floor all the same)
    this.on = Math.max(0, dot(by.body.linvel(), by.frame.fwd));
    this.met.add(by.slot);
  }
  /** Whether it is over, its last wisps too. */
  gone(race: Race): boolean {
    return this.age > race.tuning.bombGrow + BOMB.fades;
  }

  /** Those near enough to somebody for their bomb to do something to. */
  static about(race: Race, by: Ball, share = 1): Ball[] {
    return race.balls.filter((b) => b !== by && b.flattens && b.unblasted <= 0 && Math.hypot(b.s - by.s, across(by.frame, b.lat - by.lat)) < race.tuning.bombReach * share);
  }
  /** It has lit it: those near get a fright. */
  static fizzes(race: Race, by: Ball): void {
    for (const b of Blast.about(race, by, 1.3)) if (!b.led) b.events.push({ kind: 'fizz', force: by.slot });
  }
  /** Whether it only gives them a shake: over a gap or about to jump one, or on something you can be thrown off. Nobody falls because of it. (Flying there is nowhere to fall.) */
  static shakes(race: Race, b: Ball): boolean {
    if (b.flight || b.wire) return false;
    if (b.soar || b.leaping || b.plate || b.lofted) return true;
    return race.drops(b.s, BOMB.runUp);
  }

  step(race: Race): void {
    const t = race.tuning;
    this.age += DT;
    this.s = Math.min(race.track.length - 2, this.s + this.on * DT);
    if (this.age > t.bombGrow + DT) return;
    // (fast at first, easing out)
    const k = Math.min(1, this.age / t.bombGrow);
    this.r = t.bombReach * k * (2 - k);
    // (it blows any soap away)
    if (!this.air) for (const x of race.foams) if (x.lies && x.path.some((k, i) => Math.hypot(x.s + i - this.s, across(race.track.samples[x.s + i], k.lat - this.lat)) < this.r)) x.wiped = 0;
    for (const b of race.balls) {
      if (b.led || this.met.has(b.slot) || !b.body.isEnabled()) continue;
      const aside = across(b.frame, b.lat - this.lat), up = b.height - this.high, far = Math.hypot(b.s - this.s, aside), flies = this.air || b.floats;
      if (Math.hypot(far, flies ? up : 0) > this.r) continue;
      this.met.add(b.slot);
      if (!flies && (Math.abs(up) > BOMB.tall || (b.hopped && up > BOMB.clears))) continue; // (jumped: it goes by under them; thrown up by something, no such luck)
      if (!b.flattens || b.unblasted > 0) continue;
      b.unblasted = t.bombSafe;
      if (Blast.shakes(race, b)) {
        b.events.push({ kind: 'rocked', force: 1 });
        continue;
      }
      // out from the middle: the more beside it, the harder; never on, nor off a carpet
      const { fwd, right } = b.frame, way = Math.sign(aside) || (b.berth % 2 ? 1 : -1), push = b.rug >= 0 ? 0 : t.bombPush * b.rate * (BOMB.least + (1 - BOMB.least) * Math.min(1, Math.abs(aside) / Math.max(1, far)));
      // (down a mountainside speed takes longer to come back: it loses less)
      const keep = race.track.samples[b.s].rush > 1 ? BOMB.steep : BOMB.keep;
      if (b.flatten(race, fwd, right, way, push, keep)) race.did(race.balls[this.owner], b, 'blasted');
    }
  }
}

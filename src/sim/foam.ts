// A path of soap foam, poured out behind whoever uses it as they roll. It is no body in the physics: it lies on the floor by `s` and `lat`, a point each metre, and whoever rolls over it skids.
import { solid } from './bouncer.ts';
import { DT, type Ball, type Race } from './race.ts';
import { across } from './track.ts';
import { SOAP } from './tuning.ts';

export class Foam {
  readonly owner: number;
  /** Where it begins, and from there on, metre by metre: its middle, and how old the foam was when it got there. */
  readonly s: number;
  readonly path: { lat: number; at: number }[] = [];
  age = 0;
  wiped = -1; // s since a giant or a bomb took it away, -1 = it is still there
  private pours = true;
  private told = 0; // the points of it the other machines know of (among friends)
  private clear = false; // whoever leaves it is off it: from then on it gets them too

  constructor(race: Race, by: Ball, s = Math.max(0, by.s - SOAP.first)) {
    this.owner = by.slot;
    this.s = s;
    if (!by.led) this.lay(race, by.s - SOAP.back, by.lat);
  }
  /** On to metre `s`, all of it on the floor. */
  lay(race: Race, s: number, lat: number): void {
    const { samples } = race.track, wide = race.tuning.soapWidth;
    for (let n = this.s + this.path.length; n <= s && this.path.length < SOAP.most; n++) {
      const f = samples[n], most = Math.max(0, f.half - wide), x = f.inner ? Math.sign(lat) * Math.max(f.inner + wide, Math.abs(lat)) : lat;
      this.path.push({ lat: f.closed ? x : Math.max(-most, Math.min(most, x)), at: this.age });
    }
  }
  /** What it has laid since the last time it was asked. */
  news(): number[] {
    const more = this.path.slice(this.told).map((x) => x.lat);
    this.told = this.path.length;
    return more;
  }
  /** One poured on another machine, `s` where it begins: exactly there. */
  static heard(race: Race, by: Ball, s: number, lats: number[]): void {
    let x = race.foams.find((f) => f.owner === by.slot && f.s === s);
    if (!x) race.foams.push((x = new Foam(race, by, s)));
    for (const lat of lats) x.path.push({ lat, at: x.age });
    x.told = x.path.length;
  }
  get end(): number {
    return this.s + this.path.length - 1;
  }
  /** Whether there is a floor for it right behind them: a solid one (user: as the great bouncing ball, no water, tubes nor flights), at rest, with nowhere to fall for as long as somebody could skid, nor just past a gap, where you come down. */
  static fits(race: Race, by: Ball): boolean {
    const s = Math.max(0, by.s - SOAP.back), { samples, strips } = race.track;
    if (by.rug >= 0 || by.lofted || by.soar || by.flight || by.wire || by.leaping || race.tiltAt(s)) return false;
    for (let i = Math.max(0, s - SOAP.past); i <= by.s; i++) if (!samples[i].gap && !solid(samples[i])) return false;
    // (nor on mud: one thing would hide the other)
    if (strips.some((k) => k.kind === 'mud' && k.s0 < by.s && k.s1 > s - SOAP.first && Math.abs(across(samples[s], by.lat - k.lat)) < k.half + race.tuning.soapWidth)) return false;
    return !race.drops(s, SOAP.runUp, SOAP.past);
  }

  /** Still there to skid on. */
  get lies(): boolean {
    return this.wiped < 0;
  }
  gone(race: Race): boolean {
    return this.wiped > SOAP.fades || this.age > race.tuning.soapTime + SOAP.fades;
  }
  /** Whether that is on it. */
  under(race: Race, b: Ball, spare = 0): boolean {
    if (b.s < this.s - spare || b.s > this.end + spare) return false;
    const x = this.path[Math.max(0, Math.min(this.path.length - 1, b.s - this.s))];
    return Math.abs(across(b.frame, b.lat - x.lat)) < race.tuning.soapWidth + spare;
  }

  step(race: Race): void {
    const by = race.balls[this.owner];
    this.age += DT;
    if (this.wiped >= 0) this.wiped += DT;
    else if (this.age > race.tuning.soapTime) this.wiped = 0;
    if (!this.lies) return;
    if (this.pours) {
      this.pours = this.age < race.tuning.soapPour && by.body.isEnabled() && by.skid <= 0 && by.finished < 0 && !by.bouncing && by.s >= this.s && Foam.fits(race, by);
      if (this.pours && !by.led) this.lay(race, by.s - SOAP.back, by.lat);
    }
    if (!this.pours) this.clear ||= !this.under(race, by, 1);
    for (const b of race.balls) {
      if ((b === by && !this.clear) || !b.body.isEnabled() || !b.grounded || b.rug >= 0 || b.plate || b.afloat || b.height > SOAP.tall) continue;
      // (a giant takes it all away stuck to it, and never notices)
      if (b.big) {
        if (this.under(race, b, b.size * 0.4)) this.wiped = 0;
      } else if (!b.led && this.under(race, b) && b.slips(race)) race.did(by, b, 'slid');
    }
  }
}

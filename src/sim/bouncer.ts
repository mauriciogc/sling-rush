// The great bouncing ball: thrown ahead with the power's button, it goes down the course by itself in big slow bounces, round its bends, flattening whoever it lands on, and bursts.
// Where it comes down is settled as it leaves the floor: its shadow is there all the while, growing, and between bounces you pass under it. Nothing on the course stops it.
import { DT, RADIUS, type Ball, type Race } from './race.ts';
import { onTrack, type Sample, type Track } from './track.ts';
import { BOUNCER } from './tuning.ts';
import { add, dot, len, sub, type V3 } from './vec.ts';

/** A solid floor to bounce on (user, 2026-12-28): not the water, nor a tube, inside or out, nor the air; nor under a flying carpet, that it would go through; nor yarn, that may not be there yet. */
export const solid = (s: Sample): boolean => !s.gap && !s.deep && !s.rug && !s.yarn && !(s.curl && s.pull && !s.helix);

/** The steps down in the course between two metres (a waterfall, the far side of a ramp): the first metre below, and how deep, m. */
function steps({ samples }: Track, a: number, b: number): { at: number; by: number }[] {
  const found: { at: number; by: number }[] = [];
  for (let i = Math.floor(a); i < Math.min(b, samples.length - 1); i++) {
    const by = samples[i].p.y + samples[i].fwd.y - samples[i + 1].p.y;
    if (by > 0.5) found.push({ at: i + 1, by });
  }
  return found;
}
/** Where it can come down, leaving metre `from` for metre `s`: there; or, where there is no solid floor ahead, before the run-up (whoever it flattened there would fall in, with no speed left to clear it), or past it; and
 * well past a step down. -1 = nowhere near (a flight, a river, a tube, the end): it bursts instead. */
function landing(track: Track, from: number, s: number, r: number): number {
  const { samples, length } = track, to = Math.min(length - 1, Math.floor(s) + BOUNCER.runUp);
  let at = s, gap = Math.floor(from);
  while (gap <= to && solid(samples[gap])) gap++;
  if (gap <= to) {
    const before = gap - BOUNCER.runUp;
    if (before - from >= BOUNCER.least) return before;
    while (gap < length && !solid(samples[gap])) gap++;
    at = Math.max(s, gap + Math.ceil(r));
  }
  for (const c of steps(track, from, at)) at = Math.max(at, c.at + Math.ceil(c.by * BOUNCER.clears));
  return at < length - 10 && at - from < BOUNCER.over ? at : -1;
}

/** One bounce: from where (and how high) to where, how long and how high. */
interface Leap { from: { s: number; lat: number; up: number }; to: { s: number; lat: number }; time: number; high: number }
/** What the machine of whoever threw one says of it: which (when it was thrown), when that bounce begins, and it; null = there it bursts. */
export interface Hop { born: number; t: number; leap: Leap | null }
/** Among friends: s before it comes down its next bounce is settled, so that all know it in time; how much faster it goes, where it was heard of late, until it is where it should be; and s on the floor with no news, it bursts. */
const SHARED = { early: 0.35, hurries: 0.35, waits: 0.6 };

export class Bouncer {
  readonly owner: number; // its thrower, who it does nothing to
  readonly r: number;
  s: number;
  lat: number;
  up: number; // m its underside is over the floor (not counting a step down it has just gone over)
  private lift = 0; // and how much of a step down it still has below it, straight up, m
  k = 0; // 0..1, how far into this bounce
  hops = 0; // bounces so far
  age = 0;
  landed = 9; // s since it last touched the floor
  burst = -1; // s since it burst; -1 = not yet
  /** Where it will come down: there it draws its shadow. */
  to = { s: 0, lat: 0 };
  time = 1; // s this bounce lasts
  /** Which one it is, on every machine: when it was thrown. */
  readonly born: number;
  /** What the others have yet to be told of it. */
  news: Hop[] = [];
  private next: Leap | null | undefined; // the bounce after this one, if it is known already
  private late = 0; // s it is behind where it should be
  private from = { s: 0, lat: 0, up: 0 };
  private high = 0;
  private drops: { at: number; k: number; by: number }[] = []; // the steps down in the course it flies over (a waterfall), and where in the bounce

  /** `heard` = thrown on another machine, and this is its first bounce there. */
  constructor(race: Race, by: Ball, heard?: Hop) {
    this.owner = by.slot;
    this.born = heard?.born ?? race.time;
    this.r = race.tuning.bouncerSize;
    this.s = by.s + 1;
    this.lat = by.lat;
    this.up = Math.max(0, by.height) + 2 * RADIUS;
    if (heard) (this.late = Math.max(0, race.time - heard.t)), this.leaps(race, heard.leap);
    else {
      const leap = this.plans(race);
      if (race.shared) this.news.push({ born: this.born, t: race.time, leap });
      this.leaps(race, leap);
    }
  }
  /** Of one thrown on another machine, its next bounce; or the first. */
  static heard(race: Race, by: Ball, hop: Hop): void {
    const x = race.bouncers.find((b) => b.owner === by.slot && b.born === hop.born);
    if (x) x.next = hop.leap;
    else if (hop.t === hop.born) race.bouncers.push(new Bouncer(race, by, hop));
  }
  /** Whether there is a solid floor under a ball, and ahead of it, for this one to bounce on. */
  static fits(race: Race, by: Ball): boolean {
    const { track, tuning: t } = race;
    return solid(track.samples[by.s]) && landing(track, by.s, by.s + t.bouncerSpeed * t.bouncerTime, t.bouncerSize) >= 0;
  }
  /** How much of its size it has: it grows out of the hand that throws it. */
  get size(): number {
    return Math.min(1, 0.2 + (0.8 * this.age) / BOUNCER.grow);
  }
  /** On its last bounce. */
  isLast(race: Race): boolean {
    return this.hops >= race.tuning.bouncerHops - 1;
  }

  /** Off the floor there, in `early` s: to where the nearest ahead will be, if it can get there; aside, only a little each time. null = nowhere: it bursts. */
  private plans(race: Race, { s, lat, up }: Leap['from'] = this, first = !this.hops, early = 0): Leap | null {
    const { track, tuning: t } = race, time = t.bouncerTime;
    const ahead = race.balls.filter((b) => b.slot !== this.owner && b.flattens && b.s + (early && Math.max(15, dot(b.body.linvel(), b.frame.fwd)) * early) > s).map((b) => {
      const v = b.body.linvel();
      return { b, on: b.s + Math.max(15, dot(v, b.frame.fwd)) * (time + early), lat: b.lat + dot(v, b.frame.right) * BOUNCER.leads };
    }).filter((x) => x.on > s + BOUNCER.slow * time && x.on < s + BOUNCER.fast * time);
    const prey = ahead.length ? ahead.reduce((a, x) => (x.b.s < a.b.s ? x : a)) : null;
    const wants = prey?.on ?? s + t.bouncerSpeed * time, at = landing(track, s, wants, this.r);
    if (at < 0) return null;
    const aside = prey ? Math.max(-BOUNCER.aside, Math.min(BOUNCER.aside, prey.lat - lat)) : 0;
    // (over a gap, longer and higher; short of one, shorter)
    const long = at - s, more = Math.max(Math.min(1, long / (BOUNCER.slow * time)), long / (BOUNCER.fast * time));
    let high = t.bouncerHigh * more * (first ? BOUNCER.first : 1); // (the first, lower: whoever throws it sees it go)
    for (let i = Math.floor(s); i <= at; i++) {
      const a = track.samples[i];
      // (in a double helix, up to the other side of it and no more)
      if (a.curl > 0) high = Math.min(high, Math.max(1, 2 / a.curl - 2 * this.r - 0.4));
    }
    return { from: { s, lat, up }, to: { s: at, lat: this.within(track, at, lat + aside, true) }, time: time * more, high };
  }
  private leaps(race: Race, leap: Leap | null): void {
    this.next = undefined;
    if (!leap) return void (this.burst = 0);
    const { from, to } = leap;
    ({ from: this.from, to: this.to, time: this.time, high: this.high } = leap);
    this.drops = steps(race.track, from.s, to.s).map((c) => ({ ...c, k: (c.at - from.s) / (to.s - from.s) }));
    this.k = 0;
  }
  /** Inside the walls, all of it if there is room: of the course, or, to come down (`lands`), of its track of a double helix. */
  private within(track: Track, s: number, lat: number, lands = false): number {
    const f = track.samples[Math.floor(s)];
    const split = lands && f.inner, a = split && lat > 0 ? f.inner : -f.half, b = split && lat <= 0 ? -f.inner : f.half, r = Math.min(this.r * (lands ? 1 : this.size), (b - a) / 2);
    return Math.max(a + r, Math.min(b - r, lat));
  }
  /** A point `up` m over the floor under it. */
  over(track: Track, up: number): V3 {
    const i = Math.min(track.length - 2, Math.floor(this.s)), x = this.s - i, [a, b] = [track.samples[i], track.samples[i + 1]], p = add(onTrack(a, this.lat, up), { x: 0, y: 1, z: 0 }, this.lift);
    return a.p.y + a.fwd.y - b.p.y > 0.5 ? add(p, a.fwd, x) : add(p, sub(add(onTrack(b, this.lat, up), { x: 0, y: 1, z: 0 }, this.lift), p), x);
  }

  step(race: Race): void {
    if (this.burst >= 0) return void (this.burst += DT);
    this.age += DT;
    this.landed += DT;
    const led = !!race.balls[this.owner].led, more = led ? Math.min(this.late, DT * SHARED.hurries) : 0;
    this.late -= more;
    // (down, and what it does next not heard yet)
    if (led && this.k >= 1) {
      this.late += DT;
      if (this.next !== undefined) this.leaps(race, this.next);
      else if (this.landed > SHARED.waits) this.burst = 0;
      return;
    }
    this.k += (DT + more) / this.time;
    const left = (1 - this.k) * this.time;
    if (!led && this.next === undefined && left < SHARED.early && left > 0 && !this.isLast(race) && race.shared) {
      this.next = this.plans(race, { ...this.to, up: 0 }, false, left);
      this.news.push({ born: this.born, t: race.time + left, leap: this.next });
    }
    if (this.k >= 1) {
      this.s = this.to.s;
      this.lat = this.to.lat;
      this.up = this.lift = 0;
      this.landed = 0;
      this.hits(race);
      if (++this.hops >= race.tuning.bouncerHops) this.burst = 0;
      else if (this.next !== undefined) this.leaps(race, this.next);
      else if (!led) this.leaps(race, this.plans(race));
      return;
    }
    const { k, from, to } = this, e = k * k * (3 - 2 * k);
    this.s = from.s + (to.s - from.s) * k;
    this.lat = this.within(race.track, this.s, from.lat + (to.lat - from.lat) * e);
    this.up = 4 * this.high * k * (1 - k) + from.up * (1 - k);
    // (past the edge of a waterfall the floor is far below at once: it only gets there as it lands)
    this.lift = 0;
    for (const d of this.drops) if (this.s >= d.at) this.lift += d.by * (1 - (Math.max(0, k - d.k) / (1 - d.k)) ** 2);
    // (only down at its shadow: never those who fly over a gap with it)
    if (to.s - this.s < this.r || (this.hops && this.landed < BOUNCER.stays)) this.hits(race);
  }
  /** Flattens whoever is where its shadow was. */
  private hits(race: Race): void {
    const floor = this.over(race.track, 0);
    for (const b of race.balls) {
      if (b.led || b.slot === this.owner || !b.flattens) continue;
      const { up, right, fwd } = b.frame, to = sub(b.body.translation(), floor), h = dot(to, up), aside = dot(to, right);
      if (h + RADIUS < this.up || h > this.up + 2 * this.r || len(add(to, up, -h)) > this.r) continue;
      if (b.flatten(race, fwd, right, Math.sign(aside) || (b.berth % 2 ? 1 : -1))) race.did(race.balls[this.owner], b, 'bonk');
    }
  }
}

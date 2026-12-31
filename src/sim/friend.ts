// The balls of a race with friends: each machine moves some (its player's; and one of them, the rivals too) and says how they go, 20 times a second (`Post`); the rest are taken on from what was last said of them to now, softly (`Led`), and are other balls to bump into and hold on to. What is done to each ball is decided where it is moved. A ball can change machines halfway, if whoever moved it leaves.
import { Blast } from './blast.ts';
import { Bouncer, type Hop } from './bouncer.ts';
import { Foam } from './foam.ts';
import { DT, RADIUS, WHOSE, type Ball, type Race, type RaceEvent } from './race.ts';
import { across, locate, onTrack } from './track.ts';
import { add, cross, dot, len, scale, sub, type V3 } from './vec.ts';

const PULLS = 12; // 1/s, how firmly it is drawn to where it should be
const FAR = 45; // m off that, it is just put there
const LONGEST = 0.6; // s it goes on with no news
const PUSH = { last: 0.25, on: 30, side: 70, over: 8 }; // how its speed is changing: s it goes on so, the most, m/s², and the steps it is measured over
const BUMP = { least: 1.5, again: 0.3, same: 0.5, sees: 4, parts: 4 }; // m/s they close in at for it to count; s until the next; s apart, it is the same one on both screens; and m between them for somebody else's to count here: what you didn't see doesn't hit you; and one inside the other, how fast they part, 1/s
/** What it is doing, as it is. */
const DOES = ['grounded', 'puffed', 'windy', 'afloat', 'flat', 'spun', 'hook', 'rug', 'chain', 'link', 'color', 'charge', 'falls', 'checkpoint', 'finished', 'wire', 'whirl', 'lofted', 'leaping',
  'power', 'dealt', 'giant', 'ghost', 'mown', 'turbo', 'waits', 'bubble', 'spared', 'due', 'slow', 'unslowed', 'gumDue', 'gum', 'gumLeft', 'gumAir', 'gumHolds', 'ungummed', 'fuse', 'unblasted', 'skid', 'unsoaped', 'rate'] as const;
/** Of those, the ones that run out: s left. What happens then, whoever moves it says. */
const RUNS = ['giant', 'turbo', 'bubble', 'due', 'slow', 'gumDue', 'fuse', 'skid'] as const;
const SQUEEZES = 0.2; // how much of the way it goes each step to the shape it said
type Does = Pick<Ball, (typeof DOES)[number]>;
type Arc = Omit<NonNullable<Ball['bouncing']>, 'into' | 'aims'> & { into: number /* (the cannon, by its index) */ };
/** One ran into another: what that gives the other, m/s, and when. */
interface Bump { to: number; t: number; on: number; side: number; up: number }
/** Power on somebody moved elsewhere, who decides whether it gets them; or, back to whoever used one, that it did. */
type Deed = { to: number; kind: 'clock' | 'gum' | 'squash' | 'bonk' | 'blasted' | 'slid' };

export const PLACES = 8;
/** The place at the start (`Ball.berth`) of whoever has that seat in the room: the one behind all the rest goes last. */
export const berthOf = (seat: number): number => (seat + 1) % PLACES;
const TOOK = { on: 14, aside: 2.4 }; // m from where it is seen here, the capsule it says it took
const EVERY = 1 / 20; // s between what is said of a ball, unless there is news

/** What a machine says of a ball it moves. */
export interface Said {
  berth: number; // whose
  t: number; // when, by the race's clock
  s: number; // where: samples along, and part of the next
  lat: number;
  high: number; // its middle, over the floor
  on: number; side: number; up: number; // m/s
  pushOn: number; pushSide: number; // m/s²
  rolls: boolean; // on something: its height stays
  falls: number; // in the air, and nothing holds it up: × gravity, once it comes down; 0 = something does
  arc: Arc | null; // thrown, or out of a gap: all of it is known
  held: boolean; // something has it
  p: V3; v: V3; // for when it goes its own way, not along the course: held, or falling
  does: Does;
  flight: Ball['flight'];
  loaded: { trap: number; t: number } | null; // (traps, by their index)
  soar: { from: number; next: number; n: number; t: number } | null;
  prey: number; // whose ball it holds, by its berth
  grab: number; // and the how-manieth time it grabs somebody
  freed: [number, number][]; // whose grab it got loose from, or would not have: the last one, by its number
  safe: number; // s nobody can grab it
  tight: Ball['tight'];
  gummer: number; // whose gum it has on, or coming, by its berth
  events: RaceEvent[]; // (those that are about somebody, by their berth)
  bumps: Bump[];
  deeds: Deed[];
  hops: Hop[]; // of its great bouncing balls
  foam: { s: number; lats: number[] }[]; // its soap: where it begins, and what is new of it
}

const at = ({ track: { samples: S } }: Race, i: number, k: number, lat: number, high: number): V3 => {
  const a = onTrack(S[i], lat, high), b = onTrack(S[i + 1], lat, high);
  return add(a, sub(b, a), k);
};
const last = (race: Race): number => race.track.samples.length - 2;

function said(race: Race, b: Ball): Said {
  const p = b.body.translation(), v = b.body.linvel(), f = b.frame, S = race.track.samples, { traps } = race;
  const own = locate(S[b.s], p), i = Math.max(0, Math.min(last(race), dot(sub(p, S[b.s].p), f.fwd) < 0 ? b.s - 1 : b.s));
  const from = onTrack(S[i], own.lat, own.height), way = sub(onTrack(S[i + 1], own.lat, own.height), from);
  const { bouncing: arc, loaded, soar } = b;
  return {
    berth: b.berth, t: race.time, s: Math.max(0, i + Math.max(0, Math.min(1, dot(sub(p, from), way) / Math.max(1e-6, dot(way, way))))), lat: own.lat, high: own.height,
    on: dot(v, f.fwd), side: dot(v, f.right), up: dot(v, f.up), pushOn: 0, pushSide: 0,
    rolls: b.grounded, falls: b.grounded || b.flight || b.wire || b.rug >= 0 ? 0 : f.gap || b.leaping || soar ? 1 : race.tuning.fallGravity,
    arc: arc && { from: arc.from, to: arc.to, s: arc.s, t: arc.t, time: arc.time, high: arc.high, speed: arc.speed, thrown: arc.thrown, back: arc.back, into: arc.into ? traps.indexOf(arc.into) : -1 },
    held: !!loaded || !!b.whirl, p, v,
    does: Object.fromEntries(DOES.map((k) => [k, b[k]])) as unknown as Does,
    flight: b.flight && { ...b.flight, ring: null },
    loaded: loaded && { trap: traps.indexOf(loaded.trap), t: loaded.t },
    soar: soar && { from: traps.indexOf(soar.from), next: soar.next ? traps.indexOf(soar.next) : -1, n: soar.n, t: soar.t },
    prey: b.prey >= 0 ? race.balls[b.prey].berth : -1, grab: 0, freed: [], safe: Math.max(0, b.safe),
    tight: b.tight, gummer: race.balls[b.gummer]?.berth ?? -1, events: [], bumps: [], deeds: [], hops: [], foam: [],
  };
}

/** Where it is at that time, going on as it said; and by which sample. */
function goes(race: Race, x: Said, time: number): { p: V3; s: number } {
  const S = race.track.samples, { rate } = x.does; // (what it does by its own time, slowed, goes that much slower)
  let age = Math.max(-DT, Math.min(LONGEST, time - x.t)); // (and a step before it said so, for how fast it goes)
  if (x.arc) {
    const { from, to, high, speed, s } = x.arc, t = x.arc.t + (age + DT) * rate, k = t / x.arc.time;
    // (as Ball.bounce, and then the world's step takes it one more on)
    if (k < 1) return { p: add(add(from, sub(to, from), k), S[s].clings ? S[s].up : { x: 0, y: 1, z: 0 }, 4 * k * (1 - k) * high), s };
    const f = locate(S[s], to);
    age = (t - x.arc.time) / rate;
    x = { ...x, s, lat: f.lat, high: f.height, rolls: true, falls: 0, on: race.tuning.topSpeed * speed * rate, side: 0, up: 0, pushOn: 0, pushSide: 0 };
  }
  if (x.held) return { p: add(x.p, x.v, age), s: Math.round(x.s) };
  const more = PUSH.last * (age - PUSH.last * (1 - Math.exp(-age / PUSH.last))); // (each push dies out)
  let i = Math.min(last(race), Math.floor(x.s)), k = x.s - i;
  const here = S[i];
  if (x.falls) {
    // first up to the top, then down, harder; and not through the floor
    const g = race.tuning.gravity * rate * rate, rises = Math.min(age, Math.max(0, x.v.y) / g), drops = age - rises;
    const p = add(add(x.p, x.v, age), { x: 0, y: -1, z: 0 }, g * (rises * (age - rises / 2) + (x.falls * drops * drops) / 2));
    let s = Math.min(last(race), Math.round(x.s));
    while (s < last(race) && dot(sub(p, S[s].p), S[s].fwd) > 0.5) s++;
    const f = locate(S[s], p), low = S[s].gap || here.gap ? 0 : Math.min(x.high, RADIUS) - f.height;
    return { p: low > 0 ? add(p, f.up, low) : p, s };
  }
  let rest = x.on * age + x.pushOn * more;
  const most = Math.max(Math.abs(x.lat), here.half - RADIUS);
  let lat = x.lat + x.side * age + x.pushSide * more;
  if (!here.closed) lat = Math.max(-most, Math.min(most, lat));
  const high = x.rolls ? x.high : x.high + x.up * age;
  // (each metre of the course is longer or shorter for whoever goes round the outside of a bend, or inside)
  for (;;) {
    const long = Math.max(0.05, len(sub(onTrack(S[i + 1], lat, high), onTrack(S[i], lat, high))));
    if (rest < 0) { k += rest / long; if (k < 0) i ? (i--, (k += 1)) : (k = 0); k = Math.max(0, k); break; }
    if (rest < (1 - k) * long || i >= last(race)) { k = Math.min(1, k + rest / long); break; }
    rest -= (1 - k) * long;
    k = 0;
    i++;
  }
  return { p: at(race, i, k, lat, high), s: i + Math.round(k) };
}

/** A ball moved here, as told to the other machines. */
class Mine {
  private speeds: { on: number; side: number }[] = [];
  private held = -1;
  private events: RaceEvent[] = [];
  private bumps: Bump[] = [];
  private deeds: Deed[] = [];
  private grabs: number;

  /** `grabs` = how many times it has grabbed somebody, moved by another machine. */
  constructor(grabs = 0) {
    this.grabs = grabs;
  }
  /** After each step; whether there is something the others should know at once. */
  notes(race: Race, b: Ball, told: Told[]): boolean {
    const v = b.body.linvel(), f = b.frame;
    if (b.prey >= 0 && this.held < 0) this.grabs++;
    // (it wouldn't be held, over there, or got loose)
    if (b.prey >= 0 && race.balls[b.prey].led?.freed.get(b.berth) === this.grabs) (b.prey = -1), (b.charge = 0), (b.sweet = false);
    const lets = this.held >= 0 && b.prey < 0;
    this.held = b.prey;
    const news = b.events.filter((e) => e.kind !== 'grabbed')
      .map((e) => (WHOSE.includes(e.kind) ? { ...e, force: race.balls[e.force].berth } : { ...e })), bumps = told.flatMap((x) => x.bump ?? []);
    this.events.push(...news);
    this.bumps.push(...bumps);
    this.deeds.push(...told.flatMap((x) => x.deed ?? []));
    if (news.length || bumps.length) this.speeds = []; // (a knock isn't a push that goes on)
    this.speeds.push({ on: dot(v, f.fwd), side: dot(v, f.right) });
    if (this.speeds.length > PUSH.over + 1) this.speeds.shift();
    return news.length > 0 || lets || told.length > 0;
  }
  tells(race: Race, b: Ball): Said {
    const x = said(race, b), [a] = this.speeds, n = this.speeds.length - 1, c = (v: number, most: number) => Math.max(-most, Math.min(most, v));
    if (n > 3) (x.pushOn = c((x.on - a.on) / (n * DT), PUSH.on)), (x.pushSide = c((x.side - a.side) / (n * DT), PUSH.side));
    x.grab = this.grabs;
    x.freed = race.balls.flatMap((o) => (o.led?.loosed ? [[o.berth, o.led.loosed]] : []));
    x.events = this.events;
    x.bumps = this.bumps;
    x.deeds = this.deeds;
    x.hops = race.bouncers.flatMap((o) => (o.owner === b.slot ? o.news.splice(0) : []));
    x.foam = race.foams.flatMap((o) => { const { s } = o, lats = o.owner === b.slot ? o.news() : []; return lats.length ? [{ s, lats }] : []; });
    this.events = [];
    this.bumps = [];
    this.deeds = [];
    return x;
  }
}

/** This machine's part in the race: which balls it moves, what it says of them and what it hears of the rest. */
export class Post {
  private race: Race;
  private mines: (Mine | null)[]; // by slot; none = moved elsewhere
  private since = 0;

  constructor(race: Race) {
    this.race = race;
    this.mines = race.balls.map(() => new Mine());
  }
  /** Who is moved here from now on, by its place; the rest, elsewhere. In the middle of the race they go on from how they were. */
  moves(here: (berth: number) => boolean): void {
    const { race } = this;
    race.balls.forEach((b, i) => {
      if (here(b.berth) === !b.led) return;
      if (b.led) (this.mines[i] = new Mine(b.led.hands(race, b))), (b.led = null);
      else (this.mines[i] = null), (b.led = new Led()).begins(race, b);
    });
  }
  /** Just after the race has. */
  begins(): void {
    this.mines = this.race.balls.map((b) => (b.led ? null : new Mine()));
    this.since = 0;
  }
  hears(all: Said[]): void {
    for (const x of all) this.race.balls.find((b) => b.berth === x.berth)?.led?.hears(x);
  }
  /** After each step, what there is to say; mostly nothing. */
  tells(): Said[] {
    const { race } = this, told = race.balls.flatMap((b) => b.led?.told.splice(0) ?? []), all = (this.since += DT) >= EVERY - 1e-9;
    if (all) this.since = 0;
    return race.balls.flatMap((b, i) => {
      const mine = this.mines[i], news = mine?.notes(race, b, told.filter((x) => x.by === i));
      return mine && (all || news) ? [mine.tells(race, b)] : [];
    });
  }
}

/** Something a ball moved here (`by`, its slot) has to say to the machine of another: it ran into it, got loose, or a power. */
type Told = { by: number; bump?: Bump; deed?: Deed };

/** Whether that waits meanwhile: a turbo with no floor to push on, a giant in a cannon, a bomb in either. */
const stays = (b: Ball, k: (typeof RUNS)[number]): boolean => (k === 'turbo' && b.waits) || (k === 'giant' && !!b.loaded) || (k === 'fuse' && !!(b.loaded || b.bouncing || b.whirl));

/** Takes along a ball moved elsewhere. */
export class Led {
  private x!: Said;
  private heard: Said[] = [];
  private s = 0;
  private held = 0; // its grab that has one of ours, 0 = none; and which
  private holds: Ball | null = null;
  private touched: number[] = []; // when it last touched each of ours, here, by slot
  private hit: number[] = []; // and ran into it
  private fresh = false; // it has just said how it goes
  /** The last grab of each of ours that it got loose from, by the place of whose it was; and of its, that ours did. */
  freed = new Map<number, number>();
  loosed = 0;
  told: Told[] = [];

  begins(race: Race, b: Ball): void {
    this.heard = [];
    this.held = this.loosed = 0;
    this.holds = null;
    this.freed.clear();
    this.touched = race.balls.map(() => -9);
    this.hit = race.balls.map(() => -9);
    this.told = [];
    this.s = b.s;
    b.collider.setSensor(true); // (nothing here stops it: it goes where it says; and the two of them, `touches`)
    b.body.setGravityScale(0, true);
    this.x = said(race, b);
  }
  hears(x: Said): void {
    this.heard.push(x);
  }
  /** Whoever moved it is gone: it goes on here, from what was last said of it. How many times it had grabbed somebody. */
  hands(race: Race, b: Ball): number {
    for (const x of this.heard.splice(0)) this.takes(race, b, x);
    if (b.bouncing && this.x.arc && this.x.arc.into >= 0) b.bouncing.into = race.traps[this.x.arc.into];
    // (in an arc, from where it is seen here on to where it lands, or it would leap onto it)
    if (b.bouncing) {
      const left = 1 - b.bouncing.t / b.bouncing.time;
      if (left > 0.2) b.bouncing.from = add(b.bouncing.from, sub(b.body.translation(), goes(race, this.x, race.time).p), 1 / left);
    }
    this.holds?.loose();
    b.prey = -1;
    b.charge = 0;
    b.sweet = false;
    b.collider.setSensor(!!(b.seated || b.bouncing || b.whirl || b.loaded));
    b.body.setGravityScale(b.rate * b.rate, true);
    return this.x.grab;
  }

  /** What `by`, moved here, has to say to the machine that moves `b`. */
  does(by: Ball, b: Ball, kind: Deed['kind']): void {
    this.told.push({ by: by.slot, deed: { to: b.berth, kind } });
  }
  /** Before the world's step, instead of its own `live`. */
  leads(race: Race, b: Ball): void {
    const ours = race.balls.filter((x) => !x.led && x.body.isEnabled()), p = (b.prev = b.body.translation());
    b.safe -= DT;
    b.flat = Math.max(0, b.flat - DT);
    b.spun -= DT;
    for (const k of RUNS) if (b[k] > 0 && !stays(b, k)) b[k] = Math.max(DT, b[k] - DT);
    // (ours jumped, or something else has it: loose)
    if (this.held && b.prey < 0) this.frees();
    for (const x of this.heard.splice(0)) this.takes(race, b, x);
    if (b.seated) {
      // (the slingshot, or the machine, goes by the clock: the same here as there)
      b.slung(race);
      if (!b.seated) this.x = said(race, b);
      return;
    }
    b.grows(race.tuning);
    b.tight = { side: b.tight.side + (this.x.tight.side - b.tight.side) * SQUEEZES, up: b.tight.up + (this.x.tight.up - b.tight.up) * SQUEEZES };
    const { x } = this, goal = goes(race, x, race.time), was = goes(race, x, race.time - DT).p, v = scale(sub(goal.p, was), 1 / DT);
    this.s = goal.s;
    const age = race.time - x.t, flies = !!x.arc && x.arc.t + age * b.rate < x.arc.time;
    b.bouncing = flies ? { ...x.arc!, t: x.arc!.t + Math.max(0, age) * b.rate, into: undefined } : null;
    if (flies && x.arc!.thrown) b.s = x.arc!.s;
    // drawn to it as by a spring that doesn't swing: how fast it goes, at once, and where it is, softly; and a knock or a pull of ours moves it here right away, until what really happened there gets here
    let off = sub(p, was), slip = this.fresh && race.time - Math.max(...this.touched) > BUMP.same && ours.every((x) => x.prey !== b.slot) ? { x: 0, y: 0, z: 0 } : sub(b.body.linvel(), v);
    this.fresh = false;
    if (len(off) > FAR) b.body.setTranslation(was, true), (b.prev = was), (off = slip = { x: 0, y: 0, z: 0 });
    const j = add(slip, off, PULLS), to = add(goal.p, scale(add(off, j, DT), Math.exp(-PULLS * DT)));
    b.body.setLinvel(scale(sub(to, b.prev), 1 / DT), true);
    if (b.grounded && !b.afloat) b.body.setAngvel(scale(cross(b.frame.up, b.body.linvel()), 1 / RADIUS), true);
    if (this.holds && !b.tows(race.tuning, this.holds)) (b.prey = -1), this.frees();
    for (const x of ours) this.touches(race, b, x);
  }
  /** After it. */
  lands(race: Race, b: Ball): void {
    if (b.seated || b.bouncing?.thrown || b.whirl || b.loaded) return;
    const p = b.body.translation();
    b.s = Math.max(0, Math.min(race.track.samples.length - 1, this.s));
    b.frame = locate(race.track.samples[b.s], p);
    b.lat = b.frame.lat;
    b.height = (race.tiltAt(b.s)?.floor(b.s, p).height ?? b.frame.height) - RADIUS;
  }

  private frees(): void {
    this.loosed = this.held;
    this.told.push({ by: this.holds!.slot });
    this.held = 0;
    this.holds = null;
  }
  private takes(race: Race, b: Ball, x: Said): void {
    const whose = (berth: number) => race.balls.find((o) => o.berth === berth);
    const events = x.events.map((e) => (WHOSE.includes(e.kind) ? { ...e, force: whose(e.force)?.slot ?? 0 } : e));
    b.events.push(...events);
    for (const { kind } of events) {
      if (kind === 'lit') Blast.fizzes(race, b);
      if (kind === 'boom') race.blasts.push(new Blast(b));
      if (kind === 'capsule') for (const trap of race.near(b.s)) if (trap.def.kind === 'capsule' && Math.abs(trap.s - b.s) < TOOK.on && Math.abs(across(b.frame, trap.lat - b.lat)) < TOOK.aside) trap.struck = race.time;
    }
    for (const { to, kind } of x.deeds) {
      const me = whose(to);
      if (!me || me.led) continue;
      if (kind === 'clock') me.slows(race.tuning) && race.warns(me, b);
      else if (kind === 'gum') me.sticky(race.tuning) && race.aims(me, b);
      else race.did(me, b, kind);
    }
    for (const hop of x.hops) Bouncer.heard(race, b, hop);
    for (const { s, lats } of x.foam) Foam.heard(race, b, s, lats);
    for (const [who, n] of x.freed) this.freed.set(who, n);
    b.safe = Math.max(b.safe, x.safe - Math.max(0, race.time - x.t));
    for (const bump of x.bumps) {
      const me = whose(bump.to);
      if (me && !me.led) this.bumped(race, b, me, bump);
    }
    if (b.seated || x.t < this.x.t) return; // (from before it left the slingshot)
    this.x = x;
    this.fresh = true;
    Object.assign(b, x.does);
    for (const k of RUNS) if (b[k] > 0 && !stays(b, k)) b[k] = Math.max(DT, b[k] - Math.max(0, race.time - x.t));
    b.gummer = whose(x.gummer)?.slot ?? -1;
    b.flight = x.flight;
    b.loaded = x.loaded && { trap: race.traps[x.loaded.trap], t: x.loaded.t };
    b.soar = x.soar && { from: race.traps[x.soar.from], next: race.traps[x.soar.next] ?? null, n: x.soar.n, t: x.soar.t };
    // whether it has one of ours is up to us; of the others', to them
    const prey = x.prey >= 0 ? whose(x.prey) : undefined, me = prey && !prey.led ? prey : null;
    if (this.holds && (this.holds !== me || x.grab !== this.held)) this.holds.loose(), (this.holds = null), (this.held = 0);
    if (!me) b.prey = prey?.slot ?? -1;
    else if (!this.holds && x.grab === this.loosed) b.prey = -1;
    else if (!this.holds) {
      this.held = x.grab;
      this.holds = me;
      if (me.safe > 0 || me.finished >= 0 || me.bouncing || me.whirl || me.loaded) (b.prey = -1), this.frees();
      else (b.prey = me.slot), me.events.push({ kind: 'grabbed', force: 1 });
    }
  }
  /** The two run into each other, as two balls in the physics do: ours goes off, and so does theirs here, but what it really does is up to them, and they are told. */
  private touches(race: Race, b: Ball, me: Ball): void {
    if (me.collider.isSensor() || me.ghost || b.ghost || me.seated || b.bouncing || b.whirl || b.loaded) return;
    const to = sub(b.body.translation(), me.body.translation()), v = me.body.linvel(), w = b.body.linvel(), next = add(to, sub(w, v), DT);
    if (Math.min(len(to), len(next)) > 2 * RADIUS) return;
    // (no harder than it last said it was going: a turn it was taking may be over by now)
    const { x } = this, f = b.frame, n = scale(to, 1 / Math.max(0.01, len(to))), told = add(add(scale(f.fwd, x.on), f.right, x.side), f.up, x.rolls ? 0 : x.up);
    const closes = dot(sub(v, w), n), hits = race.time - this.hit[me.slot] < BUMP.again ? 0 : Math.max(0, Math.min(closes, dot(sub(v, told), n))), // (once: late, it goes on coming for a moment)
      push = (hits * (1 + (hits > BUMP.least ? race.tuning.bounce : 0))) / 2;
    const parts = Math.max(0, 2 * RADIUS - len(to)) * BUMP.parts, off = parts ? Math.max(push, closes - push + parts) : push;
    // (one inside the other is only its place here being a guess: it is the one to give way)
    me.body.setLinvel(add(v, n, -push), true);
    b.body.setLinvel(add(w, n, off), true);
    if (hits > BUMP.least) (this.hit[me.slot] = race.time), this.told.push({ by: me.slot, bump: { to: b.berth, t: race.time, on: push * dot(n, f.fwd), side: push * dot(n, f.right), up: push * dot(n, f.up) } });
    this.touched[me.slot] = race.time;
  }
  /** It ran into ours, on its screen: so it did, unless it has here too already, or here it was nowhere near. */
  private bumped(race: Race, b: Ball, me: Ball, x: Bump): void {
    if (Math.abs(this.touched[me.slot] - x.t) < BUMP.same || me.ghost || me.collider.isSensor() || me.seated) return;
    const f = me.frame, push = add(add(scale(f.fwd, x.on), f.right, x.side), f.up, x.up), from = sub(me.body.translation(), b.body.translation());
    if (len(from) > BUMP.sees || dot(from, push) < 0) return;
    me.body.setLinvel(add(me.body.linvel(), push), true);
    this.touched[me.slot] = this.hit[me.slot] = race.time;
  }
}

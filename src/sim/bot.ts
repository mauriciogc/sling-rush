// A simple driver: keeps a line that drifts lazily, picks one side of each obstacle and sticks to it, hops the
// spinners' bars. Skill 0..1 = how well it reacts and how straight it goes. Drives the rivals, the lab and dev's autopilot.
import { currentAt } from './air.ts';
import { cableAt, railsBy } from './cables.ts';
import { Blast } from './blast.ts';
import { Bouncer } from './bouncer.ts';
import { rugAt, rugUnder } from './carpet.ts';
import { Foam } from './foam.ts';
import { dives, DT, NO_INPUT, SLAM, type Input, type Ball, type Race } from './race.ts';
import { armAt, armsAt, streakAt, type Arm } from './river.ts';
import type { Trap } from './traps.ts';
import { across, onTrack, sticks } from './track.ts';
import { add, dot } from './vec.ts';

const CLEAR = 0.85; // m from a pin's side it wants to pass at
const ROWS = 22; // m on it looks, over rows of pins
/** The bouncing ball: how far ahead somebody has to be to be worth it, m; and how readily it throws it then, 1/s. */
const THROW = { near: 14, far: 48, often: 0.6 };
/** The turbo: m of clear road ahead it wants for it; how much that road may turn (1 = straight); and how readily it uses it then, 1/s. */
const CLEAR_ROAD = { long: 120, bend: 0.8, often: 0.9 };
/** The bubble: with something that hits this far ahead, m, and how readily it uses it then, 1/s; or with a giant that close behind, a bouncing ball about to fall on it, a bomb lit beside it, or a clock or gum about to get it. */
const WRAP = { near: 12, far: 75, often: 0.5, behind: 18, now: 2.5 };
/** The clock: how readily it uses it, 1/s, for each one ahead it would slow down, up to `most`. */
const CHIME = { often: 0.3, most: 3 };
/** The gum: how readily it throws it with somebody in reach, 1/s; and with some on, how readily it jumps, 1/s, if there are this many m of plain floor ahead to come down on. */
const CHEW = { often: 0.7, jump: 5, clear: 48 };
/** The bomb: how readily it uses it, 1/s, for each one well within its wave (that share of its reach), up to `most`. And somebody else's: how readily it jumps the wave, 1/s, when it would be up in the air as it comes, s from now. */
const BOOM = { often: 0.45, most: 3, share: 0.75, jump: 1.6, from: 0.2, to: 0.45 };
/** The soap: how readily it leaves it, 1/s, for each one coming behind between so many m, no more than `aside` m off its line, up to `most`; with nobody there, `gives` s on it leaves it all the same. And somebody's: from how far it can see it, m, and how often
 * it does in time (× its skill). */
const LATHER = { often: 0.5, near: 3, far: 60, aside: 4, most: 3, gives: 9, sight: 40, sees: 0.6 };
const HARMLESS = ['capsule', 'gate', 'paint', 'cannon', 'fan', 'cloud', 'arrows', 'plate', 'ring', 'breach', 'sling', 'globe'];
const SHELF = { sees: 48, clear: 1.1, ease: 12, near: 0.15 }; // m ahead it looks for boards, m it leaves beside them, how quickly it makes for the way past, 1/s, and s sooner or later it may get there
const EASE = 7; // 1/s, how fast it settles on a new line
/** Two boulders passing each other: m between them at most, how far aside they must be to go through the middle, and else how far up the wall. */
const PAIR = { near: 10, open: 5, wall: 11 };

export class Bot {
  private line = 0; // where it is heading, eased
  private foam: { x: Foam | null; sees: boolean } = { x: null, sees: false }; // the last soap it came to
  private dodge = { s: -1, end: -1, lat: 0 }; // the obstacle it is going round, until when, and where
  private phase: number;
  private wait = 0;
  private jumpFor = 0;
  private grabbing = -1; // hook it decided on
  private decided = -1;
  private flee = 0; // a tilting floor: the side it is running to
  arms = true;
  secrets = 0.1; // how often it goes for a hidden hook
  fooled = 0.12; // and for a fake one
  whips = 2.5; // 1/s, how readily it hangs on to someone already holding on
  branch = -1; // the arm of a river it goes by, from the left; -1 = its own choice
  lane = 0; // its usual line, -1..1 of the half width
  private row = -1; // of moving plates, the next one, and whether it misjudges it
  private late = false;
  private gate = { s: -1, lat: 0 }; // the blades ahead, and the gap it chose
  private crest = { n: -1, sees: true }; // the wave coming, and whether it jumps it
  private maze = { s: -1, lat: 0 }; // the floor of arrows ahead, and the column it chose
  private doorway = { s: -1, lat: 0 }; // the row of doors ahead, and the one it chose
  private duped = false; // goes for the door as it was when it looked, though it runs
  private stamp = { s: -1, sees: true }; // the row of presses ahead, and whether it watches them
  private turn = { s: -1, lat: 0, wait: false, sees: true }; // the sweepers ahead, and the way through it chose
  private road = { s: -1, lat: 0, wait: false, sees: true, look: 0 }; // the traffic ahead, and where it means to cross it
  private flock = { look: 0, lat: 0 }; // the sheep ahead: s until it looks again, and the way through
  private hump = { rising: false, jumps: false }; // the hump it is on, and whether it means to jump it
  private paint = { s: -1, lat: 0 }; // the arches or the strips of colours ahead, and the one it chose
  private push = { s: -1, lat: 0, goes: false }; // the boosts ahead on a pipe or a corkscrew, and whether it goes round for one
  private draft = { s: -1, reads: true, lat: 0, up: 0 }; // the current it is in or making for, whether it saw it, and how far off its middle it rides
  private flight = { s: -1, off: 0 }; // the arch in the air ahead, and how far off its middle it aims
  private wing = { s: -1, lat: 0, up: 0 }; // flying: the ring ahead, and how far off its middle it aims
  private bars = { s: -1, lat: 0, up: 0, sees: true }; // the next stones in a tube of water, and the way by them
  private rail = { n: -1, sees: true, green: -1 }; // hanging: the rail it is on, whether it sees it end in time, and the last green on another it thought about
  private slab = { s: -1, sees: true }; // falling: the one ahead, and whether it sees it in time
  private rug = { cloud: -1, sees: true, fans: -1, goes: false }; // a flying carpet: the cloud ahead, and whether it sees it swell; and, down on the road, the fans ahead, and whether it goes for them
  private fork = { s: -1, lat: 0 }; // where the river parts, and an arm's middle there: the one it chose
  private stream = { rock: -1, off: 0, look: 0, lat: 0, sees: true }; // the river: the rock it is going round and by which side, and the streak it follows
  private piste = { look: 0, lat: 0 }; // a mountainside: the line it goes down, and s until it looks again
  private shelf = { s: -1, lat: 0, sees: true, late: false }; // the row of boards or keys ahead, the way past it, and whether it saw it, and where it will be
  private box = { s: -1, lat: 0, goes: false }; // the capsules ahead, and the one it goes for
  private keeps = 0; // s it will hold its power yet
  private mouth = { s: -1, n: 0, side: 1 }; // cannons of several sizes: the one it goes for, 0 = the smallest, and by which side of its posts
  private shot: Ball['bouncing'] = null; // out of the great cannon: that flight, and where it wants to come down
  private down = 0;
  private under = { ball: null as Bouncer | null, hop: -1, lat: 0, goes: false }; // the shadow it is heading into, and whether it gets out of it
  private look = 0;
  private skill: number;
  private rnd: () => number;
  constructor(skill: number, rnd: () => number) {
    this.skill = skill;
    this.rnd = rnd;
    this.phase = rnd() * 6.28;
  }

  /** Its own line: the lane, weaving slowly (the less able, the wider). */
  private drift(time: number, half: number): number {
    const w = Math.sin(time * 0.9 + this.phase) + 0.5 * Math.sin(time * 1.7 + this.phase * 2);
    return (this.lane + w * (1 - this.skill) * 0.25) * half;
  }
  /** The nearest way past a row of pins from where it is: clear of the rows behind it too if there is one (the less able don't always look). */
  private gap(race: Race, s: number, lat: number, half: number): number {
    const f = race.track.samples[s], room = f.closed ? Infinity : half - 1, off = (x: number) => Math.abs(across(f, x));
    const nearest = (deep: number) => {
      const pins = race.track.traps.flatMap((t) => (t.s >= s && t.s <= s + deep && t.def.kind === 'pin' ? [{ lat: t.lat, clear: t.def.r + (f.curl < 0 ? 1.3 : CLEAR) }] : []));
      const free = [lat, ...pins.flatMap((t) => [t.lat - t.clear, t.lat + t.clear])].filter((x) => Math.abs(x) <= room && pins.every((t) => off(x - t.lat) > t.clear - 0.01));
      return free.length ? free.reduce((a, x) => (off(x - lat) < off(a - lat) ? x : a)) : null;
    };
    return (this.rnd() < 0.5 + this.skill * 0.5 ? nearest(ROWS) : null) ?? nearest(0) ?? lat;
  }

  /** The moving plate to make for: the one it is on until near its end, then the next one it can best reach; none if it is
   * down below. Says where it will be by then. */
  private plates(race: Race, m: Ball, speed: number): number | null {
    const all = race.near(m.s).flatMap((x) => (x.def.kind === 'plate' && x.s + x.def.hz > m.s && x.s - x.def.hz < m.s + 45 ? [{ x, a: x.s - x.def.hz, b: x.s + x.def.hz, up: x.def.up }] : []));
    if (!all.length || all[0].x.above(m.body.translation()) < -1.5) return null;
    const under = all.find((e) => e.x === m.plate), next = all.filter((e) => e.a > (under ? under.b : m.s)), first = Math.min(...next.map((e) => e.a));
    const left = (under ? under.b : first) - m.s;
    if (!next.length) return under ? m.lat : null;
    if (this.row !== first) (this.row = first), (this.late = this.rnd() < 0.25 * (1.3 - this.skill));
    const by = this.late ? 0 : Math.max(0, first - m.s) / Math.max(15, speed), ways = next.filter((e) => e.a === first).map((e) => e.x.rolled(race.time + by).lat);
    const lat = ways.reduce((a, x) => (Math.abs(x - m.lat) < Math.abs(a - m.lat) ? x : a));
    // a step up: jumps at the edge
    if (under && left < speed * 0.08 + 0.5 && next.some((e) => e.a === first && e.up > under.up + 0.5)) this.jumpFor = 0.05;
    // (never off the side of the one it is on)
    const room = under && under.x.def.kind === 'plate' ? under.x.def.hx - 0.7 : Infinity, mid = under?.x.rolled(race.time).lat ?? 0, near = left < speed * 0.15;
    return near ? lat : Math.max(mid - room, Math.min(mid + room, lat));
  }

  /** The way past the next row of boards or keys, by where they will be then (the less able sometimes go by where they are now, or don't see it). (Not the original's two, short ones: it never minded them.) */
  private boards(race: Race, m: Ball, speed: number): { lat: number } | null {
    const next = race.near(m.s).filter((x) => ((x.def.kind === 'slider' && x.def.half) || x.def.kind === 'key') && x.s >= m.s && x.s - m.s < SHELF.sees), s = Math.min(...next.map((x) => x.s));
    if (!next.length) return null;
    if (this.shelf.s !== s) this.shelf = { s, lat: m.lat, sees: this.rnd() < 0.4 + this.skill * 0.6, late: this.rnd() > 0.3 + this.skill * 0.7 };
    if (!this.shelf.sees) return null;
    const by = race.time + (this.shelf.late ? 0 : (s - m.s) / Math.max(20, speed)), room = race.track.samples[s].half - 0.9;
    const shut = next.flatMap((x) => (x.s === s ? [-SHELF.near, 0, SHELF.near].map((d) => x.bars(by + d)) : [])).flatMap((x) => (x ? [[x[0] - SHELF.clear, x[1] + SHELF.clear]] : []));
    const free = [this.shelf.lat, ...shut.flat()].filter((x) => Math.abs(x) <= room && shut.every(([a, b]) => x < a + 0.01 || x > b - 0.01));
    if (free.length) this.shelf.lat = free.reduce((a, x) => (Math.abs(x - this.shelf.lat) < Math.abs(a - this.shelf.lat) ? x : a));
    return this.shelf;
  }
  /** The door to make for in the next row: the nearest that will be open by then (the less able sometimes go by how it is
   * now); thrown back by one, it looks again. And whether to wait, close to one still shut. */
  private door(race: Race, m: Ball, speed: number): { lat: number; wait: boolean } | null {
    const next = race.near(m.s).filter((x) => x.def.kind === 'door' && x.s >= m.s && x.s - m.s < 46), s = Math.min(...next.map((x) => x.s));
    if (!next.length) return null;
    // (slow, it still has to pick up speed; just thrown back, it is about to fly away from it first)
    const hit = m.events.some((e) => e.kind === 'hit'), left = s - m.s;
    const by = race.time + (hit && speed < 0 ? SLAM.t0 - speed * SLAM.t1 : speed > 25 ? left / speed : (Math.sqrt(speed * speed + 70 * left) - speed) / 35), row = next.filter((x) => x.s === s);
    if (row.length > 3) return this.chases(race, m, row, speed, hit);
    if (this.doorway.s !== s || hit) {
      const at = !hit && this.rnd() < 1.3 - this.skill ? race.time : by, open = row.filter((x) => x.opened(at) > 0.6);
      this.doorway = { s, lat: (open.length ? open : row).reduce((a, x) => (Math.abs(x.lat - m.lat) < Math.abs(a.lat - m.lat) ? x : a)).lat };
    }
    const { lat } = this.doorway, wait = left < 14 && speed < 28 && row.some((x) => x.lat === lat && x.opened(by) < 0.6);
    return { lat, wait };
  }

  /** A row where the gap runs across from door to door: the one it can go through first at the speed it has, and it holds back only if it would get there before it opens (the less able sometimes go by where it is now, and only see it as they hit). */
  private chases(race: Race, m: Ball, row: Race['traps'], speed: number, hit: boolean): { lat: number; wait: boolean } {
    const { s } = row[0], fresh = this.doorway.s !== s || hit, by = race.time + (s - m.s) / Math.max(speed, 14);
    const chosen = fresh ? undefined : row.find((x) => x.lat === this.doorway.lat);
    // when each can be gone through: from when it gets there on, over there too, the first moment it is open and stays so a little
    const through = (x: Race['traps'][number]) => {
      let at = Math.max(by, race.time + Math.sqrt(Math.abs(x.lat - m.lat) * 0.16) + 0.1);
      for (let k = 0; k < 60 && Math.min(x.opened(at), x === chosen ? 1 : x.opened(at + 0.25)) < 0.8; k++) at += 0.1;
      return at;
    };
    if (this.doorway.s !== s) this.duped = this.rnd() < 0.6 - this.skill * 0.6;
    else if (hit) this.duped = false;
    let to = chosen ?? row[0];
    if (!this.duped) for (const x of row) to = through(x) < through(to) - (to === chosen ? 0.6 : 0) ? x : to;
    else if (!chosen) to = row.reduce((a, x) => (x.opened(race.time) > a.opened(race.time) ? x : a));
    this.doorway = { s, lat: to.lat };
    return { lat: to.lat, wait: !this.duped && speed > 9 && through(to) > by + 0.12 };
  }

  /** Blades across a tube: the nearest way round to a gap (the less able, sometimes only once they've hit one). */
  private blades(race: Race, m: Ball): number | null {
    const next = race.near(m.s).find((x) => x.def.kind === 'blades' && x.s >= m.s && x.s - m.s < 55), hit = m.events.some((e) => e.kind === 'hit');
    if (!next) return null;
    if (this.gate.s !== next.s || hit) {
      const f = race.track.samples[next.s], free = Array.from({ length: 36 }, (_, k) => (k / 36 - 0.5) * 2 * f.half).filter((x) => !next.blocks(onTrack(f, x, 0.6), 1.3));
      this.gate = { s: next.s, lat: hit || this.rnd() < 0.55 + this.skill * 0.42 ? free.reduce((a, x) => (Math.abs(across(f, x - m.lat)) < Math.abs(across(f, a - m.lat)) ? x : a), free[0]) : m.lat };
    }
    return this.gate.lat;
  }
  /** On a pipe or a corkscrew: over to the nearest boost of the next ones, and well into it, on to the one after, sooner the faster its chain has it going (the less able often don't bother; with a chain going, less often). */
  private boosts(race: Race, m: Ball): number | null {
    const { samples, strips } = race.track, f = samples[m.s];
    if (!sticks(f)) return null;
    const next = strips.filter((k) => k.kind === 'boost' && k.s0 + 8 - Math.min(5, m.chain) > m.s && k.s0 - m.s < 62 && sticks(samples[k.s0])), s = Math.min(...next.map((k) => k.s0));
    if (!next.length) return null;
    if (this.push.s !== s) this.push = { s, goes: this.rnd() < 0.2 + this.skill * 0.6 + Math.min(0.12, m.chain * 0.03), lat: next.filter((k) => k.s0 === s).reduce((a, k) => (Math.abs(across(f, k.lat - m.lat)) < Math.abs(across(f, a.lat - m.lat)) ? k : a)).lat };
    return this.push.goes ? this.push.lat : null;
  }
  /** A double helix: along the middle of its own track, or over to the boost on it that it is going for. */
  private helix(race: Race, m: Ball, boost: number | null): number | null {
    const here = race.track.samples[m.s], mine = Math.sign(m.lat) || (this.lane < 0 ? -1 : 1);
    if (!here.helix) return null;
    return boost !== null && boost * mine > 0 ? boost : (mine * (here.inner + here.half)) / 2 + this.lane * 1.5;
  }
  /** Turbines beside the road: into their wind, clear of the posts. A deep U: up the wall they hold you on. */
  private wind(race: Race, m: Ball): number | null {
    const near = race.near(m.s).filter((x) => x.def.kind === 'fan'), blows = near.find((x) => x.def.kind === 'fan' && x.def.wall && x.s + x.def.len / 2 > m.s);
    if (blows?.def.kind === 'fan' && blows.def.wall) return blows.s - m.s < 45 ? blows.def.wall.lat * (0.7 + 0.3 * this.skill) : m.lat;
    // (down a quick road there is no time to go round the posts: well over to the side of the fan, before it blows)
    const fan = race.track.samples[m.s].rush > 1 ? near.find((x) => x.def.kind === 'fan' && !x.def.up && !x.def.wall && x.s + 15 > m.s && x.s - m.s < 34) : undefined;
    return fan ? Math.sign(fan.lat) * 4 * this.skill : null;
  }
  /** A floor of arrows: the column to come in by, the quickest out (the less able, sometimes the nearest); on it, wherever it takes them. */
  private arrows(race: Race, m: Ball): number | null {
    const next = race.near(m.s).find((x) => x.def.kind === 'arrows' && x.s + x.def.rows.length * x.def.size > m.s && x.s - m.s < 60);
    if (next?.def.kind !== 'arrows') return null;
    if (m.s > next.s) return m.lat;
    if (this.maze.s !== next.s) {
      const { rows, size } = next.def, n = rows[0].length, best = this.rnd() < 0.45 * this.skill;
      const cost = (c: number) => (best ? next.steps(c) * 100 : 0) + Math.abs((c + 0.5 - n / 2) * size - m.lat - this.lane * size * n * 0.35);
      const col = Array.from({ length: n }, (_, c) => c).reduce((a, c) => (cost(c) < cost(a) ? c : a));
      this.maze = { s: next.s, lat: (col + 0.5 - n / 2) * size };
    }
    return this.maze.lat;
  }
  /** A wave coming: jumps it in time (the less able miss some). */
  private surf(race: Race, m: Ball, speed: number): void {
    const wave = race.near(m.s).find((x) => x.def.kind === 'wave' && Math.abs(x.s - m.s) < x.def.hz), next = wave?.crest(wave.past(m.body.translation()), race.time);
    if (!next) return;
    if (next.n !== this.crest.n) this.crest = { n: next.n, sees: this.rnd() < 0.45 + this.skill * 0.5 };
    const eta = next.ahead / (Math.max(5, speed) + next.speed);
    if (this.crest.sees && m.grounded && eta < 0.42 && eta > 0.2) this.jumpFor = 0.05;
  }

  /** Humps: jumps as each one climbs, to come down behind the next (the less able let some go by). */
  private swoop(race: Race, m: Ball): void {
    const { samples } = race.track, { hump } = samples[m.s], rising = hump < -0.5 && samples[Math.min(samples.length - 1, m.s + 2)].hump < hump;
    if (rising && !this.hump.rising) this.hump.jumps = this.rnd() < 0.1 + this.skill * 0.75;
    this.hump.rising = rising;
    if (rising && this.hump.jumps && m.grounded) this.jumpFor = 0.05;
  }

  /** Colours: under the arch whose colour has the more boosts up to the next arches, then over the nearest of its own (the less able, whichever is nearest). */
  private colors(race: Race, m: Ball): number | null {
    if (m.color < 0 && !race.near(m.s).some((x) => x.def.kind === 'paint')) return null;
    const { strips, traps } = race.track, arches = traps.filter((x) => x.def.kind === 'paint' && x.s >= m.s), arch = Math.min(...arches.map((x) => x.s)), own = strips.filter((k) => k.color >= 0 && k.s1 - 5 > m.s), strip = Math.min(...own.map((k) => k.s0));
    const s = Math.min(arch, strip);
    if (s - m.s > 48 || (arch > strip && m.color < 0)) return null;
    if (this.paint.s === s) return this.paint.lat;
    const sees = this.rnd() < 0.3 + this.skill * 0.6, near = (a: { lat: number }[]) => a.reduce((x, y) => (Math.abs(y.lat - m.lat) < Math.abs(x.lat - m.lat) ? y : x)).lat;
    if (arch < strip) {
      const next = Math.min(Infinity, ...arches.filter((x) => x.s > arch).map((x) => x.s)), worth = (x: (typeof arches)[number]) => own.filter((k) => k.s0 < next && x.def.kind === 'paint' && k.color === x.def.color).length;
      const row = arches.filter((x) => x.s === arch), most = Math.max(...row.map(worth));
      this.paint = { s, lat: near(sees ? row.filter((x) => worth(x) === most) : row) };
    } else {
      const row = own.filter((k) => k.s0 === strip), mine = row.filter((k) => k.color === m.color);
      this.paint = { s, lat: near(sees && mine.length ? mine : row) };
    }
    return this.paint.lat;
  }

  /** The press to go under in the next row: the nearest that will be up all the while it passes; if none, it waits. */
  private press(race: Race, m: Ball, speed: number): { lat: number; wait: boolean } | null {
    const next = race.near(m.s).flatMap((x) => (x.def.kind === 'press' && x.s + (x.def.tell ? 0 : x.def.hz) > m.s && x.s - m.s < 45 ? [{ x, hz: x.def.hz }] : [])), s = Math.min(...next.map((e) => e.x.s));
    if (!next.length) return null;
    if (this.stamp.s !== s) this.stamp = { s, sees: this.rnd() < 0.5 + this.skill * 0.48 };
    if (!this.stamp.sees) return { lat: m.lat, wait: false };
    const v = Math.max(12, speed), up = ({ x, hz }: (typeof next)[number]) => [-1, -0.5, 0, 0.5, 1].every((k) => x.pressed(race.time + Math.max(0, x.s - m.s + k * (hz + 1.5)) / v).gap > 2);
    const row = next.filter((e) => e.x.s === s), free = row.filter(up), near = (a: typeof row) => a.reduce((p, e) => (Math.abs(e.x.lat - m.lat) < Math.abs(p.x.lat - m.lat) ? e : p)).x.lat;
    return { lat: near(free.length ? free : row), wait: !free.length && s - m.s < 30 && s - m.s > 4 };
  }
  /** Sweepers: the nearest straight way through as they will have turned by then; if none, it waits (the less able, sometimes, just go). */
  private sweeper(race: Race, m: Ball, speed: number): { lat: number; wait: boolean } | null {
    const next = race.near(m.s).flatMap((x) => (x.def.kind === 'sweeper' && x.s + x.def.arm > m.s && x.s - m.s < 50 ? [{ x, arm: x.def.arm }] : [])), s = Math.min(...next.map((e) => e.x.s));
    if (!next.length) return null;
    if ((this.look -= DT) > 0 && this.turn.s === s) return this.turn;
    this.look = 0.1;
    if (this.turn.s !== s) this.turn = { s, lat: m.lat, wait: false, sees: this.rnd() < 0.45 + this.skill * 0.5 };
    if (!this.turn.sees) return this.turn;
    const row = next.filter((e) => e.x.s === s), arm = row[0].arm, half = race.track.samples[s].half - 0.8, v = Math.max(14, speed);
    // (comes over to it on the way, then goes straight)
    const free = (lat: number) => {
      for (let on = Math.max(m.s - s, -arm - 1); on < arm + 1; on += 1) {
        const t = (on - (m.s - s)) / v, at = lat + (m.lat - lat) * Math.exp(-3.5 * t);
        if (row.some(({ x }) => x.leaf(at, on, race.time + t, 0.35) || Math.hypot(at - x.lat, on) < 1.6)) return false;
      }
      return true;
    };
    const ways = Array.from({ length: 15 }, (_, k) => (k / 7 - 1) * half).filter(free);
    this.turn.wait = !ways.length && s - m.s > arm + 2 && s - m.s < arm + 24;
    if (ways.length) this.turn.lat = ways.reduce((a, x) => (Math.abs(x - m.lat) < Math.abs(a - m.lat) ? x : a));
    return this.turn;
  }
  /** Traffic: the nearest place to go straight through the next lane by the time it gets there; if none, it slows a little (the less able, sometimes, just go). */
  private traffic(race: Race, m: Ball, speed: number): { lat: number; wait: boolean } | null {
    const x = race.near(m.s).filter((x) => x.def.kind === 'traffic' && x.s + x.def.hz + 0.6 > m.s && x.s - m.s < 55).sort((a, b) => a.s - b.s)[0];
    if (x?.def.kind !== 'traffic') return null;
    const { hz } = x.def, road = this.road;
    if ((road.look -= DT) > 0 && road.s === x.s) return road;
    if (road.s !== x.s) this.road = { s: x.s, lat: m.lat, wait: false, sees: this.rnd() < 0.4 + this.skill * 0.55, look: 0.08 };
    else road.look = 0.08;
    if (!this.road.sees) return this.road;
    const half = race.track.samples[x.s].half - 1, v = Math.max(16, speed), from = m.s - x.s;
    const free = (lat: number) => {
      for (let on = Math.max(from, -hz - 0.6); on <= hz + 0.6; on += 1) {
        const t = (on - from) / v;
        if (x.runsOver(lat + (m.lat - lat) * Math.exp(-3 * t), 0.6, on, race.time + t, 0.7)) return false;
      }
      return true;
    };
    const ways = Array.from({ length: 21 }, (_, k) => (k / 10 - 1) * half).filter(free);
    this.road.wait = !ways.length && -from < 32 && -from > hz + 3;
    if (ways.length) this.road.lat = ways.reduce((a, y) => (Math.abs(y - m.lat) < Math.abs(a - m.lat) ? y : a));
    return this.road;
  }
  /** Sheep: the way it can go on the longest without touching one, the nearer the better (the less able don't always look). With one right ahead of it all the same, it jumps, and goes on over their backs. */
  private sheep(race: Race, m: Ball, speed: number): { lat: number; wait: boolean } | null {
    const x = race.near(m.s).find((x) => x.def.kind === 'herd' && Math.abs(x.s - m.s) < x.def.hz + 10), k = this.flock;
    if (x?.def.kind !== 'herd') return null;
    if ((k.look -= DT) > 0) return { lat: k.lat, wait: false };
    k.look = 0.1 + (1 - this.skill) * 0.15;
    const { samples } = race.track, d = x.def, half = m.frame.half - 1, v = Math.max(d.speed + 8, speed), far = 2;
    const clear = (lat: number, until = far) => {
      for (let t = 0; t < until; t += 0.08) {
        const on = m.s + v * t, s = Math.floor(on), at = lat + (m.lat - lat) * Math.exp(-1.8 * t);
        if (s >= samples.length || (t > 0.05 && x.woolly(add(onTrack(samples[s], at, 0.6), samples[s].fwd, on - s), s, 0.8, race.time + t).length)) return t;
      }
      return until;
    };
    if (this.rnd() < 0.1 + this.skill * 0.5) k.lat = Array.from({ length: 13 }, (_, i) => (i / 6 - 1) * half).map((lat) => ({ lat, cost: Math.abs(lat - m.lat) * 0.06 - clear(lat) })).reduce((a, w) => (w.cost < a.cost ? w : a)).lat;
    if (m.grounded && this.jumpFor < -0.12 && this.rnd() < 0.05 + this.skill * 0.3 && clear(k.lat, 0.4) < 0.4) this.jumpFor = 0.1;
    return { lat: k.lat, wait: false };
  }
  /** Arches in the air: the next one, while it flies from one to another, or the first, off the ramp (the less able aim worse). */
  private gates(race: Race, m: Ball): number | null {
    const next = m.soar ? m.soar.next : race.near(m.s).find((x) => x.def.kind === 'gate' && x.s >= m.s && x.s - m.s < 60 && x.def.up < 6);
    if (next?.def.kind !== 'gate') return null;
    if (this.flight.s !== next.s) this.flight = { s: next.s, off: (this.rnd() + this.rnd() - 1) * 4.4 * (1.2 + (1 - this.skill) * 1.6) };
    return next.lat + this.flight.off;
  }
  /** The arm of the river it goes by, where there are islands: chosen well before them, the quick one (where the dark water leads) or another, by its nature (its usual line) and its luck. */
  private arm(race: Race, m: Ball, at: number): Arm | null {
    const { track } = race, next = track.isles.find((k) => k.s1 > m.s && k.s0 - m.s < 130);
    if (!next) return null;
    if (m.s >= next.s0) return armAt(track, at, m.lat);
    const mouth = next.s0 + 40;
    if (this.fork.s !== next.s0) {
      const ways = armsAt(track, mouth), leads = track.streaks.flatMap((k) => streakAt(k, next.s0)?.lat ?? []), quick = ways.filter((w) => leads.some((x) => x > w.a && x < w.b)), rest = ways.filter((w) => !quick.includes(w));
      const some = ways[this.branch] ? [ways[this.branch]] : quick.length && (this.lane + 0.5 + this.rnd()) / 2 < 0.2 + this.skill * 0.35 ? quick : rest, { a, b } = some[Math.floor(this.rnd() * some.length)];
      this.fork = { s: next.s0, lat: (a + b) / 2 };
    }
    return armAt(track, mouth, this.fork.lat);
  }
  /** The river: along the streak that goes on furthest among the near ones, and round the rocks (the less able don't always look for one, nor see them). */
  private river(race: Race, m: Ball, speed: number): number | null {
    const { samples, streaks } = race.track, r = this.stream;
    if (!samples[Math.min(samples.length - 1, m.s + 12)].deep) return null;
    if ((r.look -= DT) < 0) {
      r.look = 0.7;
      r.sees = this.rnd() < 0.3 + this.skill * 0.65;
    }
    const at = m.s + 6 + speed * 0.22, arm = this.arm(race, m, at), mine = (lat: number) => !arm || (lat > arm.a && lat < arm.b), ways = streaks.flatMap((k) => {
      const c = streakAt(k, at);
      return c && mine(c.lat) ? [{ lat: c.lat, cost: Math.abs(c.lat - m.lat) - Math.min(60, k.path[k.path.length - 1].s - m.s) * 0.4 }] : [];
    });
    r.lat = r.sees && ways.length ? ways.reduce((a, x) => (x.cost < a.cost ? x : a)).lat : arm ? (arm.a + arm.b) / 2 + this.lane * (arm.b - arm.a) * 0.35 : this.lane * samples[m.s].half * 0.7;
    const rock = race.near(m.s).filter((x) => x.def.kind === 'rock' && x.s > m.s && x.s - m.s < 8 + speed && mine(x.lat)).sort((a, b) => a.s - b.s)[0];
    if (rock?.def.kind !== 'rock') return r.lat;
    const clear = rock.def.r + 2;
    if (r.rock !== rock.s) (r.rock = rock.s), (r.off = this.rnd() < 0.35 + this.skill * 0.62 ? (m.lat * 0.6 + r.lat * 0.4 < rock.lat ? -1 : 1) : 0);
    return r.off && (r.lat - rock.lat) * r.off < clear ? rock.lat + r.off * clear : r.lat;
  }
  /** A mountainside, or under the fire of the ramparts (where a ball will be lying by then): wherever it can go on straight the longest, the nearer the better; and over a boost, if there is a way on after it (the less able look less far, and don't always see what comes). */
  private slope(race: Race, m: Ball, speed: number): number | null {
    const { samples, strips } = race.track, here = samples[m.s], p = this.piste;
    if (here.rush <= 1 || here.leap) return null;
    if ((p.look -= DT) > 0) return p.lat;
    p.look = 0.1 + (1 - this.skill) * 0.25;
    if (this.rnd() > 0.35 + this.skill * 0.64) return p.lat;
    const v = Math.max(20, speed), far = 25 + v * (0.4 + this.skill * 0.9), room = here.half - 1.5, on = race.near(m.s).filter((x) => (x.def.kind === 'pin' || x.def.kind === 'salvo') && x.s > m.s && x.s - m.s < far), green = strips.filter((k) => k.kind === 'boost' && k.s0 > m.s + 6 && k.s0 - m.s < far * 0.7), siege = on.some((x) => x.def.kind === 'salvo'), own = siege ? 1 : 0.4; // (under fire the next rows are enough, or they would all go down the one longest way in single file)
    // (it comes over to a line, then goes straight)
    const at = (lat: number, d: number) => lat + (m.lat - lat) * Math.exp((-2.6 * d) / v), worth = (lat: number) => {
      const hits = on.filter((x) => (x.def.kind === 'pin' ? Math.abs(at(lat, x.s - m.s) - x.lat) < x.def.r + 1.2 : x.falls(at(lat, x.s - m.s), race.time + (x.s - m.s) / v, 1.2))).map((x) => x.s - m.s), clear = Math.min(far, ...hits);
      return (siege ? Math.min(clear, 62) * 2 : clear * 1.2) + (green.some((k) => k.s0 - m.s < clear && Math.abs(at(lat, k.s0 + 4 - m.s) - k.lat) < k.half - 0.6) ? 14 + this.lane * 16 : 0) - Math.abs(lat - m.lat) * 0.8 - Math.abs(lat - this.lane * 1.5 * room) * own - Math.abs(lat - p.lat) * 0.4;
    };
    const ways = [m.lat, ...Array.from({ length: 25 }, (_, k) => (k / 12 - 1) * room)].map((lat) => ({ lat, worth: worth(lat) }));
    return (p.lat = Math.max(-room, Math.min(room, ways.reduce((a, x) => (x.worth > a.worth ? x : a)).lat + (this.rnd() + this.rnd() - 1) * (1 - this.skill) * 4)));
  }
  /** Flying: through the next ring (the less able aim worse), and clear of the stones on the way to it. */
  private fly(race: Race, m: Ball): Input {
    if (race.track.samples[m.s].flume) return this.swim(race, m);
    const { samples } = race.track, { on, side, up: rise } = m.flight ?? { on: 40, side: 0, up: 0 }, near = race.near(m.s).filter((x) => x.s > m.s).sort((a, b) => a.s - b.s);
    const ring = near.find((x) => x.def.kind === 'ring'), high = m.frame.height - samples[m.s].mid, at = ring?.s ?? m.s + 60;
    if (ring && this.wing.s !== ring.s) {
      const off = () => (this.rnd() + this.rnd() - 1) * 3 * (1 + (1 - this.skill) * 3);
      this.wing = { s: ring.s, lat: ring.lat + off(), up: (ring.def.kind === 'ring' ? ring.def.up : 0) + off() };
    }
    let { lat, up } = ring ? this.wing : { lat: m.lat * 0.6, up: 0 };
    // a storm: along the current it is in, or over to the next one (the less able miss some, and ride them worse)
    const stream = race.track.currents.find((x) => x.path[x.path.length - 1].s > m.s + on * 0.3 && x.path[0].s - m.s < on * (1.1 + this.skill * 0.8));
    if (stream) {
      const from = stream.path[0].s, to = stream.path[stream.path.length - 1].s, off = () => (this.rnd() + this.rnd() - 1) * (1.6 + (1 - this.skill) * 5);
      if (this.draft.s !== from) this.draft = { s: from, reads: this.rnd() < 0.45 + this.skill * 0.53, lat: off(), up: off() };
      const c = currentAt(stream, Math.max(from, Math.min(to, m.s + on * 0.3)));
      if (c && this.draft.reads) (lat = c.lat + this.draft.lat), (up = c.up + this.draft.up);
    }
    for (const x of near) {
      if (x.def.kind !== 'crag' || x.def.wall || x.s > at || x.s - m.s > on * (0.45 + this.skill * 0.5)) continue;
      // where it will be by then, coming over to its line
      const k = 1 - Math.exp((-2.2 * (x.s - m.s)) / Math.max(20, on)), by = x.beside(m.lat + (lat - m.lat) * k, high + (up - high) * k), far = Math.hypot(by.side, by.up), short = by.r + 1.9 - far;
      if (short > 0 && far > 0.01) (lat += (by.side / far) * short * 2), (up += (by.up / far) * short * 2);
      break;
    }
    // falling: off by the nearest edge of the next slab that leaves room (the less able see it late), and clear of the one after if that can be
    const slabs = near.filter((x) => x.def.kind === 'slab' && x.s - m.s < on * (0.5 + this.skill * 0.7)), first = slabs.filter((x) => x.s === slabs[0].s), falls = m.frame.fwd.y < -0.6;
    if (first.length && first[0].s !== this.slab.s) this.slab = { s: first[0].s, sees: this.rnd() < 0.5 + this.skill * 0.47 };
    if (first.length && this.slab.sees) {
      const { half, sky } = samples[m.s], free = Array.from({ length: 11 * 9 }, (_, i) => ({ lat: ((i % 11) / 5 - 1) * (half - 2), up: (Math.floor(i / 11) / 4 - 1) * (sky - 1) })).filter((p) => first.every((x) => !x.covers(p.lat, p.up, 1.6)));
      const far = (p: { lat: number; up: number }) => Math.hypot(p.lat - m.lat, p.up - high);
      if (free.length && !first.every((x) => !x.covers(m.lat, high, 1.6))) ({ lat, up } = free.reduce((a, p) => (far(p) < far(a) ? p : a)));
      else (lat = m.lat), (up = high);
    } else if (falls) (lat = m.lat * 0.8), (up = high * 0.8);
    const c = (v: number) => Math.max(-1, Math.min(1, v));
    this.line = m.lat;
    const grab = m.prey >= 0 ? !m.sweet : this.arms && m.aimBall >= 0 && this.rnd() < 0.35 * DT;
    return { throttle: 1, steer: c((lat - m.lat) * (falls ? 0.3 : 0.13) - side * 0.01), lift: (dives(race.track, m.s) ? -1 : 1) * c((up - high) * (falls ? 0.3 : 0.16) - rise * 0.012), jump: false, grab, use: false };
  }
  /** Hanging from a rail: over to another before its own stops (the less able see it late, or not at all), or, now and then, for a green. */
  private hang(race: Race, m: Ball): Input {
    const { track } = race, w = m.wire, still: Input = { ...NO_INPUT, throttle: 1, use: this.uses(race, m) };
    if (!w || w.hop || w.t < 0.15) return still;
    const rail = track.cables[w.n], { lat } = cableAt(rail, m.s), left = rail.stops ? rail.s1 - m.s : Infinity, others = railsBy(track, m.s, lat, 70).filter((n) => n !== w.n && Math.abs(cableAt(track.cables[n], m.s).lat - lat) < 9);
    if (this.rail.n !== w.n) this.rail = { ...this.rail, n: w.n, sees: this.rnd() < 0.45 + this.skill * 0.52 };
    const over = (n: number): Input => ({ ...still, jump: true, steer: Math.sign(cableAt(track.cables[n], m.s).lat - lat) });
    if (others.length && this.rail.sees && left < w.on * (0.45 + this.skill * 0.75) && this.rnd() < 12 * DT) return over(others[0]);
    const green = left > 60 ? others.find((n) => track.cables[n].greens.some(([a]) => a - m.s > w.on * 0.5 && a - m.s < w.on * 1.1)) : undefined;
    if (green !== undefined && !rail.greens.some(([a, b]) => b > m.s && a - m.s < w.on * 1.3)) {
      const at = track.cables[green].greens.find(([a]) => a > m.s)![0];
      if (this.rail.green !== at) {
        this.rail.green = at;
        if (this.rnd() < this.skill * 0.7) return over(green);
      }
    }
    if (m.gum && left > 60 && this.rnd() < this.skill * CHEW.jump * DT) return { ...still, jump: true };
    return still;
  }
  /** In a tube of water: by the nearest way past the next stones (the less able see it late, or not at all). */
  private swim(race: Race, m: Ball): Input {
    const { flume, mid } = race.track.samples[m.s], { on, side, up: rise } = m.flight ?? { on: 60, side: 0, up: 0 }, high = m.frame.height - mid, room = flume - 1.8;
    const near = race.near(m.s).filter((x) => x.def.kind === 'crag' && x.s > m.s - 1 && x.s - m.s < on * (0.45 + this.skill * 0.65)), s = Math.min(...near.map((x) => x.s)), row = near.filter((x) => x.s === s);
    if (row.length && s !== this.bars.s) {
      const sees = this.rnd() < 0.5 + this.skill * 0.47, clear = (lat: number, up: number) => Math.min(...row.map((x) => { const by = x.beside(lat, up); return Math.hypot(by.side, by.up) - by.r; }));
      const ways = [{ lat: m.lat, up: high }, ...Array.from({ length: 49 }, (_, i) => { const a = ((i % 16) / 16) * 2 * Math.PI, r = i === 48 ? 0 : (room * (1 + Math.floor(i / 16))) / 3; return { lat: Math.cos(a) * r, up: Math.sin(a) * r }; })].filter((p) => clear(p.lat, p.up) > 1.3), far = (p: { lat: number; up: number }) => Math.hypot(p.lat - m.lat, p.up - high);
      this.bars = { s, sees, ...(ways.length ? ways.reduce((a, p) => (far(p) < far(a) ? p : a)) : { lat: 0, up: 0 }) };
    }
    const { lat, up } = !row.length ? { lat: m.lat * 0.8, up: high * 0.8 } : this.bars.sees ? this.bars : { lat: m.lat, up: high }, c = (v: number) => Math.max(-1, Math.min(1, v));
    this.line = m.lat;
    const grab = m.prey >= 0 ? !m.sweet : this.arms && m.aimBall >= 0 && this.rnd() < 0.35 * DT;
    return { throttle: 1, steer: c((lat - m.lat) * 0.35 - side * 0.01), lift: (dives(race.track, m.s) ? -1 : 1) * c((up - high) * 0.35 - rise * 0.01), jump: false, grab, use: false };
  }
  /** A flying carpet: along its middle, more or less, and leaning into whatever is about to blow (the less able don't always see it); down on the road, over the next fans, if it feels like it. `lean` = how hard it steers against it, -1..1. */
  private carpet(race: Race, m: Ball, speed: number): { lat: number; lean: number } | null {
    const { track } = race;
    if (!track.samples[Math.min(track.length - 1, m.s + 60)].rug && !track.samples[m.s].rug) return null;
    const on = m.rug >= 0 ? m.rug : rugUnder(track, m.s, m.lat, m.frame.height)?.n ?? -1, own = this.lane * 0.7 + Math.sin(race.time * 0.9 + this.phase) * (1 - this.skill) * 0.35;
    // (where a carpet is cut, over to its next piece)
    const next = track.rugs.find((k, n) => n && n !== on && k.path[0].s - track.rugs[n - 1].path.at(-1)!.s < 40 && k.path[0].s - m.s < 70 && m.s < k.path[0].s + 30), over = next && { lat: next.path[0].lat + own * 0.6 * (next.path[0].half - 1), lean: 0 };
    if (on < 0) {
      if (m.lofted && m.rug < 0) return { lat: m.lat, lean: 0 }; // (the wind takes it)
      const fans = race.near(m.s).filter((x) => x.def.kind === 'fan' && x.def.onto && x.s > m.s - 2 && x.s - m.s < 100), first = Math.min(...fans.map((x) => x.s));
      if (m.height > 6 && over) return over;
      if (!fans.length || m.height > 6) return m.height > 3 ? { lat: m.lat, lean: 0 } : null;
      if (this.rug.fans !== first) (this.rug.fans = first), (this.rug.goes = this.rnd() < 0.35 + this.skill * 0.55);
      return this.rug.goes ? { lat: fans.filter((x) => x.s === first).reduce((a, x) => (Math.abs(x.lat - m.lat) < Math.abs(a.lat - m.lat) ? x : a)).lat, lean: 0 } : null;
    }
    const s = m.s + Math.max(4, speed * 0.28), r = rugAt(track.rugs[on], s);
    if (!r) return over ?? null;
    const clouds = race.near(m.s).filter((x) => x.def.kind === 'cloud' && x.s + x.span / 2 > m.s && x.s - m.s < speed * 0.9), first = clouds.reduce((a, x) => Math.min(a, x.s), Infinity);
    if (clouds.length && first !== this.rug.cloud) (this.rug.cloud = first), (this.rug.sees = this.rnd() < 0.2 + this.skill * 0.55);
    let wind = 0; // which way it blows, or will by the time it is there
    if (this.rug.sees && !m.big) for (const x of clouds) {
      const by = Math.max(0, x.s - x.span / 2 - m.s) / Math.max(20, speed);
      if ([0, 0.15, 0.3].some((t) => x.breath(race.time + by + t).blows) && x.def.kind === 'cloud') wind = x.def.side;
    }
    const now = clouds.reduce((n, x) => n + (Math.abs(x.s - m.s) < x.span / 2 && x.def.kind === 'cloud' ? x.breath(race.time).blows * x.def.side : 0), 0);
    return { lat: r.lat + (own - wind * 0.55) * (r.half - 1), lean: this.rug.sees && !m.big ? -now * (0.5 + this.skill * 0.5) : 0 };
  }
  /** Capsules: over to the one nearest its own line (the less able often don't bother); none with a power already. */
  private capsule(race: Race, m: Ball): number | null {
    if (m.armed) return null;
    const next = race.near(m.s).filter((x) => x.def.kind === 'capsule' && x.s > m.s && x.s - m.s < 70), s = Math.min(...next.map((x) => x.s));
    if (!next.length) return null;
    if (this.box.s !== s) {
      const at = m.lat * 0.5 + this.lane * race.track.samples[s].half;
      this.box = { s, goes: this.rnd() < 0.3 + this.skill * 0.4, lat: next.filter((x) => x.s === s).reduce((a, x) => (Math.abs(x.lat - at) < Math.abs(a.lat - at) ? x : a)).lat };
    }
    return this.box.goes ? this.box.lat : null;
  }
  /** Whether to use its power now: a while after getting it, each time another; sooner with a rival just ahead to roll over (the less able don't see it). */
  private uses(race: Race, m: Ball): boolean {
    if (m.events.some((e) => e.kind === 'capsule')) this.keeps = 0.5 + this.rnd() * 5;
    if (!m.power) return false;
    this.keeps -= DT;
    // (the ball: with somebody a good way ahead, and not at once)
    if (m.power === 'bouncer') return this.keeps < 3 && race.balls.some((b) => b !== m && b.flattens && b.s - m.s > THROW.near && b.s - m.s < THROW.far) && this.rnd() < this.skill * THROW.often * DT && Bouncer.fits(race, m);
    if (m.power === 'turbo') return this.keeps < 3 && m.grounded && !m.waits && this.rnd() < this.skill * CLEAR_ROAD.often * DT && this.clear(race, m);
    if (m.power === 'bubble') return (this.keeps < 3 || m.due > 0 || m.gumDue > 0) && this.rnd() < this.skill * this.danger(race, m) * DT;
    if (m.power === 'clock') return this.keeps < 3 && this.rnd() < this.skill * CHIME.often * Math.min(CHIME.most, race.slowed(m).length) * DT;
    if (m.power === 'bomb') return this.keeps < 3 && this.rnd() < this.skill * BOOM.often * Math.min(BOOM.most, Blast.about(race, m, BOOM.share).filter((b) => !Blast.shakes(race, b)).length) * DT;
    if (m.power === 'soap') return this.keeps < 3 && (this.keeps < -LATHER.gives || this.rnd() < this.skill * LATHER.often * Math.min(LATHER.most, race.balls.filter((b) => b !== m && b.body.isEnabled() && !b.big && m.s - b.s > LATHER.near && m.s - b.s < LATHER.far && Math.abs(across(m.frame, b.lat - m.lat)) < LATHER.aside).length) * DT) && Foam.fits(race, m);
    if (m.power === 'gum') return this.keeps < 3 && !!race.within(m) && this.rnd() < this.skill * CHEW.often * DT;
    if ((m.due > 0 || m.gumDue > 0) && this.rnd() < this.skill * WRAP.now * DT) return true; // (a giant isn't slowed down)
    return this.keeps < 0 || (race.balls.some((b) => b !== m && b.body.isEnabled() && !b.big && b.s - m.s > 3 && b.s - m.s < 22) && this.rnd() < this.skill * DT);
  }
  /** Soap ahead on its way: seen in time or not; and then round it, by the nearest side with room (user: it is to be dodged, not jumped). */
  private suds(race: Race, m: Ball): number | null {
    if (m.big || m.bubble) return null;
    const wide = race.tuning.soapWidth, x = race.foams.find((x) => x.lies && x.end > m.s && x.s - m.s < LATHER.sight && Math.abs(across(m.frame, x.path[0].lat - m.lat)) < wide + 1.5);
    if (!x) return null;
    if (x !== this.foam.x) this.foam = { x, sees: this.rnd() < this.skill * LATHER.sees };
    if (!this.foam.sees) return null;
    const { lat } = x.path[Math.max(0, Math.min(x.path.length - 1, m.s - x.s + 6))], half = m.frame.half - 1, side = m.lat < lat ? -1 : 1, out = wide + 1.2;
    return Math.abs(lat + side * out) < half ? lat + side * out : lat - side * out;
  }
  /** How readily it would get into its bubble now, 1/s. */
  private danger(race: Race, m: Ball): number {
    if (m.due > 0 || m.gumDue > 0 || race.balls.some((b) => b.big && b !== m && m.s > b.s && m.s - b.s < WRAP.behind) || race.bouncers.some((x) => x.owner !== m.slot && x.burst < 0 && Math.abs(x.to.s - m.s) < 40) || this.blast(race, m) >= 0) return WRAP.now;
    return race.near(m.s).some((x) => !HARMLESS.includes(x.def.kind) && x.s - x.span - m.s > WRAP.near && x.s - x.span - m.s < WRAP.far) ? WRAP.often : 0;
  }
  /** S until the wave of a bomb lit beside it gets to it, -1 = none does. */
  private blast(race: Race, m: Ball): number {
    const t = race.tuning, etas = race.balls.filter((b) => b !== m && b.fuse > 0).map((b) => ({ b, far: Math.hypot(b.s - m.s, across(m.frame, b.lat - m.lat)) })).filter((x) => x.far < t.bombReach);
    return etas.length ? Math.min(...etas.map(({ b, far }) => b.fuse + t.bombGrow * (1 - Math.sqrt(1 - far / t.bombReach)))) : -1;
  }
  /** Whether a jump comes down on the floor, and not in a gap, off a carpet or beside a cannon. */
  private lands(race: Race, m: Ball): boolean {
    if (!m.grounded || m.rug >= 0 || m.plate || race.tiltAt(m.s)) return false;
    const { samples, length } = race.track;
    for (let s = m.s; s <= Math.min(length - 1, m.s + CHEW.clear); s += 2) {
      const x = samples[s];
      if (x.gap || x.sky || x.leap || x.helix || x.hump) return false;
    }
    return !race.near(m.s).some((x) => (x.def.kind === 'cannon' || x.def.kind === 'gate' || x.def.kind === 'plate') && x.s > m.s && x.s - m.s < CHEW.clear);
  }
  /** Nothing in the way for a good while: a floor to roll on, no tight bend and no traps. */
  private clear(race: Race, m: Ball): boolean {
    const { track } = race, end = Math.min(track.length - 1, m.s + CLEAR_ROAD.long), here = track.samples[m.s];
    for (let s = m.s; s <= end; s += 5) {
      const x = track.samples[s];
      if (x.gap || x.sky || x.deep || x.leap || dot(x.fwd, here.fwd) < CLEAR_ROAD.bend) return false;
    }
    return !race.near(m.s).some((x) => x.def.kind !== 'capsule' && x.def.kind !== 'paint' && x.s + x.span > m.s && x.s - x.span < end);
  }
  /** The shadow of a bouncing ball, if it is about to be under it: out of it by the nearest side with room (often they don't see it). */
  private shadow(race: Race, m: Ball, speed: number): number | null {
    const falls = race.bouncers.find((x) => x.owner !== m.slot && x.burst < 0 && Math.abs(m.s + speed * (1 - x.k) * x.time - x.to.s) < x.r + 3 && Math.abs(across(m.frame, x.to.lat - m.lat)) < x.r + 1.5);
    if (!falls || m.big) return null;
    if (this.under.ball !== falls || this.under.hop !== falls.hops) {
      const { lat } = falls.to, out = falls.r + 1.6, half = m.frame.half - 1, side = m.lat < lat ? -1 : 1;
      this.under = { ball: falls, hop: falls.hops, lat: Math.abs(lat + side * out) < half ? lat + side * out : lat - side * out, goes: this.rnd() < this.skill * 0.45 };
    }
    return this.under.goes ? this.under.lat : null;
  }
  /** A giant: after the nearest rival ahead, as far as its line goes. */
  private hunts(race: Race, m: Ball): number {
    const ahead = race.balls.filter((b) => b !== m && b.body.isEnabled() && !b.big && b.finished < 0 && b.s > m.s && b.s - m.s < 40);
    return ahead.length ? ahead.reduce((a, b) => (b.s < a.s ? b : a)).lat : this.lane * 0.5 * m.frame.half;
  }
  /** A cannon: into the nearest; where one is bigger than the rest, the abler the more often into that one, between its posts. */
  private cannon(race: Race, m: Ball): number | null {
    const next = race.near(m.s).filter((x) => x.def.kind === 'cannon' && !x.def.up && x.s > m.s && x.s - m.s < 60), size = (x: Trap) => (x.def.kind === 'cannon' ? x.def.r : 0), great = next.reduce<Trap | null>((a, x) => (!a || size(x) > size(a) ? x : a), null);
    if (great && next.some((x) => size(x) < size(great))) {
      if (this.mouth.s !== great.s) this.mouth = { s: great.s, n: this.rnd() < this.skill * 0.75 ? 2 : this.rnd() < 0.3 + this.skill * 0.5 ? 1 : 0, side: this.rnd() < 0.5 ? -1 : 1 };
      const to = next.sort((a, b) => size(a) - size(b))[Math.min(this.mouth.n, next.length - 1)], post = race.near(m.s).filter((x) => x.def.kind === 'pin' && x.s > m.s && x.s < to.s && Math.abs(x.lat - to.lat) < size(to)).sort((a, b) => a.s - b.s);
      if (!post.length) return to.lat;
      // (through the gap of the row ahead that is nearest to where it goes)
      const row = post.filter((x) => x.s === post[0].s).map((x) => x.lat).sort((a, b) => a - b), gaps = row.slice(1).map((x, i) => (x + row[i]) / 2);
      return gaps[gaps.length > 1 && this.mouth.side > 0 ? 1 : 0] ?? to.lat;
    }
    const near = next.filter((x) => x.s - m.s < 48);
    return near.length ? near.reduce((a, x) => (Math.abs(x.lat - m.lat) < Math.abs(a.lat - m.lat) ? x : a)).lat : null;
  }
  /** Fired out of the great cannon: it makes for a boost, the nearer to its side the better (the less able, not always). */
  private aims(race: Race, m: Ball): number {
    const b = m.bouncing!, to = b.aims!;
    if (this.shot !== b) {
      const green = race.track.strips.filter((x) => x.kind === 'boost' && x.s0 <= b.s + 8 && x.s1 > b.s + 4).sort((x, y) => Math.abs(x.lat - this.lane * 12) - Math.abs(y.lat - this.lane * 12));
      this.shot = b;
      this.down = green.length && this.rnd() < 0.3 + this.skill * 0.65 ? green[0].lat + this.lane * green[0].half * 0.5 : this.lane * 8;
    }
    return Math.max(-1, Math.min(1, this.down - to.lat));
  }

  think(race: Race, m: Ball): Input {
    const { samples } = race.track, v = m.body.linvel(), f = m.frame;
    if (m.bouncing?.aims) return { ...NO_INPUT, steer: this.aims(race, m) };
    if (samples[m.s].sky) return this.fly(race, m);
    if (samples[m.s].hung) return this.hang(race, m);
    const speed = dot(v, f.fwd);
    this.jumpFor -= DT;
    const stuck = sticks(samples[m.s]), boost = this.boosts(race, m);
    if ((this.wait -= DT) < 0) {
      this.wait = 0.12 + (1 - this.skill) * 0.4;
      const next = race.near(m.s).filter((x) => (x.def.kind === 'pin' || x.def.kind === 'spinner' || x.def.kind === 'roller' || x.def.kind === 'boulder' || x.def.kind === 'hammer') && x.s > m.s && x.s - m.s < (stuck ? Math.min(34, 5 + speed * 0.6) : 5 + speed * (x.def.kind === 'roller' || x.def.kind === 'boulder' || x.def.kind === 'hammer' ? (x.def.kind === 'hammer' && x.def.big ? 1.3 : 0.9) : 0.5))).sort((x, y) => x.s - y.s)[0];
      // one decision per obstacle, kept until it's behind
      if (next && next.s !== this.dodge.s && !(next.def.kind === 'boulder' && next.s === this.dodge.end)) {
        const k = next.def.kind, half = samples[next.s].half, mate = next.def.kind === 'boulder' ? race.near(m.s).find((x) => x.def.kind === 'boulder' && x.s > next.s && x.s - next.s < PAIR.near) : undefined;
        // a roller or a boulder: the side it won't be on by then (the less able, sometimes the wrong one)
        const log = k === 'roller' || k === 'boulder' ? next.rolled(race.time + (next.s - m.s) / Math.max(15, speed)).lat * (this.rnd() < 0.35 + this.skill * 0.45 ? 1 : -1) : 0;
        this.dodge = { s: next.s, end: mate?.s ?? next.s + (next.def.kind === 'roller' ? next.def.hh : 0), lat: k === 'pin' ? this.gap(race, next.s, boost === null ? m.lat : m.lat + across(f, boost - m.lat) * 0.6, half) : k === 'roller' ? -Math.sign(log || 1) * (half - 1.4) : k === 'hammer' ? (this.rnd() < 0.2 + this.skill * 0.65 ? -Math.sign(next.hangs(race.time + (next.s - m.s) / Math.max(25, speed))) * (half - 1.5) : m.lat) /* (away from where its head will be; or they don't see it) */ : k === 'boulder' ? (mate && Math.abs(log) > PAIR.open ? 0 : -Math.sign(log || 1) * (mate ? PAIR.wall : 6)) : k === 'spinner' && next.lat && !race.near(m.s).some((x) => x.s === next.s && x.def.kind === 'spinner' && !x.lat) ? 0 /* (between two of them) */ : m.lat >= 0 ? 4 : -4 };
      }
      if (next?.def.kind === 'spinner' && next.s - m.s < 2.5 + speed * 0.22 && this.rnd() < this.skill) this.jumpFor = 0.1;
      // (a hand of the clock comes at it: it closes in faster)
      if (race.near(m.s).some((x) => x.def.kind === 'hand' && (x.comes(m.s, race.time) ?? Infinity) < 2.5 + (speed + x.def.speed * x.reach) * 0.22) && this.rnd() < this.skill) this.jumpFor = 0.1;
    }
    const wave = this.jumpFor < -0.12 && !m.big && !m.bubble ? this.blast(race, m) : -1;
    if (wave > BOOM.from && wave < BOOM.to && this.lands(race, m) && this.rnd() < this.skill * BOOM.jump * DT) this.jumpFor = 0.1;
    if (this.jumpFor < -0.12 && m.gum && this.lands(race, m) && this.rnd() < this.skill * CHEW.jump * DT) this.jumpFor = 0.1;
    const dodging = this.dodge.end >= m.s && this.dodge.s - m.s < 60;
    const secret = this.grabbing >= 0 && race.track.hooks[this.grabbing].to ? race.track.hooks[this.grabbing] : null; // goes to its side
    const tilt = race.tiltAt(m.s), lean = tilt?.lean(m.s) ?? 0;
    // a tilting floor: slides along with it, until it's too much and runs for the high side; as everyone does, over it goes
    if (!tilt) this.flee = 0;
    else if (Math.abs(lean) > 0.75) this.flee = -Math.sign(lean);
    // (it has gone over to that side already, and there is a lot of it left: back to the middle)
    else if (lean * this.flee > 0.1 && race.tiltAt(m.s + 90)) this.flee = 0;
    // (a giant has nothing to go round, nor to wait for)
    const giant = m.big > 0, plate = this.plates(race, m, speed), door = giant ? null : this.door(race, m, speed), maze = giant ? null : this.arrows(race, m), blades = giant ? null : this.blades(race, m);
    if (!giant) this.surf(race, m, speed);
    this.swoop(race, m);
    // a fan in the floor: over it, and the wind takes it on
    const lifts = race.near(m.s).filter((x) => x.def.kind === 'fan' && x.def.up && !x.def.onto && x.s > m.s && x.s - m.s < 45), lift = this.skill > 0.5 && lifts.length ? lifts.reduce((a, x) => (Math.abs(x.lat - m.lat) < Math.abs(a.lat - m.lat) ? x : a)).lat : null;
    const wind = this.wind(race, m);
    const press = giant ? null : this.press(race, m, speed) ?? this.sweeper(race, m, speed) ?? this.traffic(race, m, speed) ?? this.sheep(race, m, speed), boards = giant ? null : this.boards(race, m, speed), cannon = this.cannon(race, m), gate = this.gates(race, m), color = this.colors(race, m), river = this.river(race, m, speed) ?? this.slope(race, m, speed);
    const helix = this.helix(race, m, boost), capsule = this.capsule(race, m), shadow = this.shadow(race, m, speed) ?? this.suds(race, m), carpet = this.carpet(race, m, speed);
    const want = helix !== null ? helix : carpet ? carpet.lat : river !== null ? river : gate !== null ? gate : press ? press.lat : boards ? boards.lat : cannon !== null ? cannon : shadow !== null && !door ? shadow : capsule !== null ? capsule : blades !== null ? blades : maze !== null ? maze : plate !== null ? plate : door ? door.lat : lift !== null ? lift : wind !== null ? wind : color !== null ? color : tilt ? (this.lane * 0.4 + (this.flee || lean) * 0.6) * f.half : secret ? secret.side * f.half * 0.6 : giant && boost === null ? this.hunts(race, m) : dodging && !giant ? this.dodge.lat : boost !== null ? boost : this.drift(race.time, samples[Math.min(samples.length - 1, m.s + 12)].half);
    this.line = helix !== null && this.line * helix <= 0 ? helix : across(f, this.line); // (never across the gap)
    this.line += across(f, want - this.line) * (1 - Math.exp(-(boards ? SHELF.ease : EASE) * DT));
    // arms: decides once per hook, holds until it's time to let go (the less able, a bit late)
    const { hooks } = race.track, near = hooks.flatMap((h, i) => (m.s > h.s - h.from - (h.to ? 25 : 0) && m.s < h.s + h.out + 12 ? [i] : [])), hook = near[0] ?? -1;
    if (hook !== this.decided) {
      this.decided = hook;
      const fake = near.length > 1 ? near.find((i) => hooks[i].trick) : undefined; // (beside a good one, some take the wrong one)
      this.grabbing = this.arms && fake !== undefined && this.rnd() < this.fooled ? fake : this.arms && hook >= 0 && this.rnd() < (hooks[hook].trick ? this.fooled : hooks[hook].to ? this.secrets : 0.6 + this.skill * 0.4) ? hook : -1;
    }
    let grab = this.grabbing >= 0 && (m.hook === this.grabbing || m.aim === this.grabbing);
    if (grab && m.sweet && this.rnd() < 0.02 + this.skill * 0.3) (grab = false), (this.grabbing = -1);
    // and now and then a rival ahead; at the tail of a whip, it holds on a little more
    if (m.prey >= 0) grab = !m.sweet || (m.charge > 0 && m.charge < 0.4 + this.skill * 0.5);
    else if (this.arms && m.aimBall >= 0) grab = this.rnd() < (race.links(m.aimBall) ? this.whips : this.grabbing < 0 ? (m.afloat ? 0.6 : 0.25) : 0) * DT;
    // without one: brakes for a tight open bend, jumps over a gap
    const n = samples.length - 1, a = samples[Math.min(n, m.s + 8)], b = samples[Math.min(n, m.s + 24)];
    const tight = dot(a.fwd, b.fwd) < 0.9 && b.rush <= 1 && !b.yarn; // (nor for a mountain's edges)
    const lip = samples[Math.min(n, m.s + 3)];
    const leap = !grab && !f.gap && lip.gap && !lip.hung && !lip.clings && f.fwd.y < 0; // (off a piece of a corkscrew you just fall onto the next)
    const side = dot(v, f.right);
    const steer = Math.max(-1, Math.min(1, across(f, this.line - m.lat) * (stuck || m.soar || m.afloat || m.rug >= 0 ? 0.6 + Math.min(5, m.chain) * 0.08 : boards ? 0.9 : 0.35) - side * (m.rug >= 0 ? 0.08 : 0.14) + (carpet?.lean ?? 0)));
    return { throttle: door?.wait && speed < 3 ? 0 : press?.wait && speed < 12 ? 0 : press?.wait || door?.wait || (tight && !grab && speed > 38) ? -1 : 1, steer, lift: 0, jump: this.jumpFor > 0 || leap, grab, use: this.uses(race, m) };
  }
}

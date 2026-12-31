// Traps are pure functions of the race clock: the same time gives the same pose on every machine.
import { GREAT } from './cannons.ts';
import RAPIER from '@dimforge/rapier3d-compat';
import { beside } from './crags.ts';
import { around, FLOCK, type Sheep } from './herd.ts';
import { floorAt, onTrack, type Sample, type Track, type TrapIn } from './track.ts';
import { add, cross, dot, len, norm, qAxis, qBasis, qMul, scale, sub, type Quat, type V3 } from './vec.ts';

export interface Pose { p: V3; q: Quat }
export type Box = { shape: 'box'; hx: number; hy: number; hz: number; y: number };
export type Cyl = { shape: 'cyl'; hh: number; r: number; y: number };
export type Log = { shape: 'log'; hh: number; r: number; y: number }; // a capsule lying along the course
export type Part = Box | Cyl | Log;

/** Rapier groups (membership << 16 | filter): a ball just hit goes through the traps for a moment. */
export const TRAP_GROUPS = (2 << 16) | 0xffff;
/** But never through a post: it goes round it. */
const POST_GROUPS = (4 << 16) | 0xffff;
export const HAMMER_ARM = 6;
/** m over the road a hammer hangs from: its head just clears the floor. */
export const hung = (big = 1): number => HAMMER_ARM + 1.1 + (HAMMER_ARM + 0.9) * (big - 1);
/** The solid parts of a trap in its own frame (x = left, y = up, z = forward). */
export function trapParts(d: TrapIn): Part[] {
  switch (d.kind) {
    case 'pin':
      return [{ shape: 'cyl', hh: (d.tall ?? 2.2) / 2 + (d.look === 'tree' ? 1 : 0), r: d.r, y: (d.tall ?? 2.2) / 2 - (d.look === 'tree' ? 1 : 0) }]; // (a tree, plumb on a slope: its foot goes further down)
    case 'rock':
      return [{ shape: 'cyl', hh: d.tall / 2, r: d.r, y: d.tall / 2 }];
    case 'spinner':
      return [{ shape: 'cyl', hh: 0.9, r: 0.8, y: 0.9 }, { shape: 'box', hx: d.arm, hy: 0.3, hz: 0.3, y: 0.65 }];
    case 'hand':
      return []; // (as far out as its turn is wide: Trap.build)
    case 'sweeper':
      return [{ shape: 'cyl', hh: LEAF.tall / 2, r: 0.7, y: LEAF.tall / 2 }]; // (its leaves: Trap.leaf, in Ball.carried)
    case 'hammer':
      return [{ shape: 'box' as const, hx: 0.12, hy: HAMMER_ARM / 2, hz: 0.12, y: -HAMMER_ARM / 2 }, { shape: 'box' as const, hx: 1.3, hy: 0.9, hz: 0.9, y: -HAMMER_ARM }].map((x) => { const k = d.big ?? 1; return { ...x, hx: x.hx * k, hy: x.hy * k, hz: x.hz * k, y: x.y * k }; });
    case 'slider':
      return [{ shape: 'box', hx: d.half ?? 2.2, hy: 1, hz: 0.7, y: 1 }];
    case 'key':
      return [{ shape: 'box', hx: d.half, hy: d.high / 2, hz: d.hz, y: -d.high / 2 }]; // (its top, level with the floor while it is down)
    case 'roller':
      return [{ shape: 'log', hh: d.hh, r: d.r, y: 0 }];
    case 'fan':
    case 'door':
    case 'mushroom':
    case 'blades':
    case 'wave':
    case 'arrows':
    case 'cloud':
    case 'capsule':
      return []; // (only wind, or a floor that does something: Ball.carried, Ball.drive)
    case 'cannon':
    case 'gate':
    case 'traffic':
    case 'paint':
    case 'ring':
    case 'slab':
    case 'crag':
    case 'salvo':
    case 'herd':
    case 'breach':
    case 'sling':
    case 'globe':
      return []; // (Ball.carried too; a salvo, Ball.shelled)
    case 'press':
      return [{ shape: 'box', hx: d.half, hy: PRESS.tall / 2, hz: d.hz, y: PRESS.tall / 2 }, { shape: 'cyl', hh: 5, r: 0.55, y: PRESS.tall + 5 }];
    case 'boulder':
      return [{ shape: 'log', hh: 0, r: d.r, y: 0 }];
    case 'plate':
      return [{ shape: 'box', hx: d.hx, hy: 0.25, hz: d.hz, y: -0.25 }];
    case 'popper':
      return [{ shape: 'box', hx: d.half, hy: 0.12, hz: d.half, y: -0.06 }, { shape: 'cyl', hh: 0.9, r: 0.7, y: -1.08 }];
  }
}

/** A popper's beat: it trembles, shoots up, waits and sinks back. */
const POP = { up: 0.08, hold: 0.27, down: 0.5, warn: 0.45, high: 1.4 };

/** A door: s its leaves take to open and, a little slower so it can be seen, to shut; `room` = m from its middle to a ball's side that have to fit. */
const DOOR = { open: 0.25, shut: 0.5, room: 0.45, warn: 0.35, rebound: 0.22 }; // (warn: s it trembles before it moves; rebound: s it bounces a little on slamming shut)

/** A hand of the clock: how high its bar is over the road and how thick, as a spinner's, m; how far it rises, rad; and how quickly it gains and loses, rad/s (× its sway, always less than its speed: it never turns back). */
export const HAND = { over: 0.65, thick: 0.3, up: 0.3, sways: 1 };
/** A sweeper's leaves, m: how tall, and half as thick. */
export const LEAF = { tall: 3.4, thick: 0.25 };
/** A key: s it takes to come up and to sink, s it trembles before, showing that much, m; and how far under the floor it rests. */
const KEYS = { rise: 0.22, sink: 0.35, warn: 0.5, peeps: 0.12, rests: 0.05 };
/** A press: s it takes to come down, stays, and goes back up; s it draws back trembling before; how high it waits, and how tall it is, m. */
export const PRESS = { fall: 0.23, hold: 0.2, rise: 0.65, warn: 0.5, high: 10, tall: 2.6 };
/** A cannon's barrel: how long, m, and how far up it points, for one of radius `r` (another's grows with it). */
export const BARREL = { long: 4.2, pitch: 0.62, r: 2.7 };
/** A cloud: s it swells before it blows, and s it blows; and of those, how long it takes to set off and to die down. */
export const PUFF = { warn: 1.1, blow: 0.6, sets: 0.06, dies: 0.15 };
export const MUSHROOM = 2.2; // m, how high one is
/** Traffic: how far from the middle of the course it comes from and goes to, m; and the last of it, where it drops off its road. */
export const ROAD = { far: 62, drop: 9 };
/** A salvo: s one of its balls takes to sink into the floor under a giant; s they fly (all that time their shadow grows on the floor); how high the middle of one stands, half buried, × its radius; the arc, m; and the cannons: m on past where they aim the first one stands, from it to
 * the next on the same rampart, out from the edge of the course and up from its floor. */
export const SALVO = { sinks: 0.3, fly: 2.4, sunk: 0.5, high: 13, ahead: 26, next: 8.5, out: 7.4, up: 14.2 };
/** A ball of a salvo: how far through its flight, 0..1; s since it fell (< 0 = still flying); and which shot it is, and which ball of it. */
export interface Shell { lat: number; k: number; since: number; n: number; i: number }
/** A wave's tiles, m along the course; and half the length of a crest. */
export const TILE = 3;
const CREST = 7.5;

export class Trap {
  readonly def: TrapIn;
  readonly s: number;
  readonly moving: boolean;
  readonly post: boolean; // a pin, a rock, or a popper's
  readonly lat: number;
  colliders: RAPIER.Collider[] = [];
  struck = -99; // a door, some blades, a mushroom or a capsule: when a ball last hit it (only drawn)
  private body: RAPIER.RigidBody | null = null;
  private base: Pose;
  private left: V3;
  readonly up: V3;
  private f: Sample;
  private road: Sample[];
  private knocked = new Map<string, number>(); // of a salvo's balls (shot/ball): when somebody last ran into each, and when a giant pressed it into the floor
  private buried = new Map<string, number>();

  constructor(t: Track, e: Track['traps'][number]) {
    const f = t.samples[e.s];
    this.def = e.def;
    this.s = e.s;
    this.lat = e.lat;
    this.moving = e.def.kind !== 'sling' && e.def.kind !== 'globe' && e.def.kind !== 'pin' && e.def.kind !== 'rock' && e.def.kind !== 'fan' && e.def.kind !== 'door' && e.def.kind !== 'mushroom' && e.def.kind !== 'blades' && e.def.kind !== 'wave' && e.def.kind !== 'arrows' && e.def.kind !== 'cannon' && e.def.kind !== 'gate' && e.def.kind !== 'traffic' && e.def.kind !== 'paint' && e.def.kind !== 'ring' && e.def.kind !== 'slab' && e.def.kind !== 'crag' && e.def.kind !== 'capsule' && e.def.kind !== 'salvo' && e.def.kind !== 'breach' && e.def.kind !== 'cloud' && e.def.kind !== 'herd';
    this.post = e.def.kind === 'pin' || e.def.kind === 'rock' || e.def.kind === 'popper' || e.def.kind === 'sweeper';
    const { right, up } = floorAt(f, e.lat);
    this.left = scale(right, -1);
    this.up = up;
    this.f = f;
    this.road = t.samples;
    this.base = { p: onTrack(f, e.lat, e.def.kind === 'hammer' ? hung(e.def.big) : e.def.kind === 'plate' || e.def.kind === 'gate' || e.def.kind === 'cloud' ? e.def.up : e.def.kind === 'ring' || e.def.kind === 'slab' ? f.mid + e.def.up : e.def.kind === 'crag' ? f.mid : e.def.kind === 'blades' ? e.def.r : e.def.kind === 'cannon' ? (e.def.up ?? 0) : 0), q: qBasis(this.left, up, f.fwd) };
    if (e.def.kind === 'pin' && e.def.look === 'tree') { // (it grows straight up, however steep the floor)
      const y = { x: 0, y: 1, z: 0 }, on = norm({ x: f.fwd.x, y: 0, z: f.fwd.z });
      this.base.q = qBasis(cross(y, on), y, on);
    }
  }

  pose(time: number): Pose {
    const d = this.def, b = this.base;
    switch (d.kind) {
      case 'pin':
      case 'rock':
      case 'fan':
      case 'door':
      case 'mushroom':
      case 'wave':
      case 'arrows':
      case 'cannon':
      case 'gate':
      case 'traffic':
      case 'paint':
      case 'ring':
      case 'slab':
      case 'crag':
      case 'salvo':
      case 'breach':
      case 'sling':
      case 'globe':
      case 'cloud':
      case 'herd':
      case 'capsule':
        return b;
      case 'press':
        return { p: add(b.p, this.up, this.pressed(time).gap), q: b.q };
      case 'spinner':
      case 'sweeper':
        return { p: b.p, q: qMul(b.q, qAxis({ x: 0, y: 1, z: 0 }, time * d.speed + (d.phase ?? 0))) };
      case 'hand':
        return { p: b.p, q: this.points(time) };
      case 'hammer':
        return { p: b.p, q: qMul(b.q, qAxis({ x: 0, y: 0, z: 1 }, d.swing * Math.sin(time * d.speed + (d.phase ?? 0)))) };
      case 'blades':
        return { p: b.p, q: qMul(b.q, qAxis({ x: 0, y: 0, z: 1 }, (d.at0 * Math.PI) / 180)) };
      case 'slider':
        return { p: add(b.p, this.left, d.travel * Math.sin(time * d.speed + (d.phase ?? 0))), q: b.q };
      case 'key':
        return { p: add(b.p, this.up, this.pushed(time).high), q: b.q };
      case 'boulder': {
        const { lat } = this.rolled(time), { right, up } = floorAt(this.f, lat);
        return { p: onTrack(this.f, lat, d.r), q: qMul(qBasis(scale(right, -1), up, this.f.fwd), qAxis({ x: 0, y: 0, z: 1 }, lat / d.r)) };
      }
      case 'plate':
        return { p: add(b.p, this.left, this.lat - this.rolled(time).lat), q: b.q };
      case 'roller': {
        const x = -this.rolled(time).lat; // left
        return { p: add(add(b.p, this.left, x), this.up, d.r), q: qMul(b.q, qAxis({ x: 0, y: 0, z: 1 }, -x / d.r)) };
      }
      case 'popper':
        return { p: add(b.p, this.up, this.popped(time).high), q: b.q };
    }
  }

  /** A roller, a boulder or a plate: where its middle is across the course (right +), and how fast it goes. */
  rolled(time: number): { lat: number; v: number } {
    const d = this.def;
    if (d.kind !== 'roller' && d.kind !== 'boulder' && d.kind !== 'plate') return { lat: this.lat, v: 0 };
    const a = time * d.speed + (d.phase ?? 0);
    return { lat: this.lat + d.travel * Math.sin(a), v: d.travel * d.speed * Math.cos(a) };
  }
  /** A popper: how high its plate is, and whether it throws whoever is on it. */
  popped(time: number): { high: number; throws: boolean } {
    const d = this.def;
    if (d.kind !== 'popper') return { high: 0, throws: false };
    const n = time / d.period + (d.phase ?? 0), t = (n - Math.floor(n)) * d.period, sink = t - POP.up - POP.hold;
    if (t < POP.up) return { high: (POP.high * t) / POP.up, throws: true };
    if (sink < 0) return { high: POP.high, throws: true };
    if (sink < POP.down) return { high: POP.high * (1 - sink / POP.down), throws: false };
    return { high: t > d.period - POP.warn ? 0.05 + 0.05 * Math.sin(t * 90) : 0, throws: false };
  }

  /** A sweeper: the leaf a ball at `lat`, `on` m past its post, is touching (`room` = m to spare): which way it pushes it (right, on), and how fast it goes there, m/s. */
  leaf(lat: number, on: number, time: number, room = 0): { side: number; on: number; v: number } | null {
    const d = this.def, x = this.lat - lat; // left
    if (d.kind !== 'sweeper' || Math.hypot(x, on) > d.arm + 0.6 + room) return null;
    for (let i = 0; i < d.n; i++) {
      const a = time * d.speed + (d.phase ?? 0) + (i / d.n) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), l = x * c - on * s, h = -x * s - on * c;
      // from the nearest point of the leaf, its tip too: met end on, it stops you
      const past = l - Math.max(0, Math.min(d.arm, l)), far = Math.hypot(past, h);
      if (l < 0 || far > LEAF.thick + 0.6 + room) continue;
      const nl = far ? past / far : 0, nh = far ? h / far : 1;
      return { side: s * nh - c * nl, on: -c * nh - s * nl, v: d.speed * l * nh };
    }
    return null;
  }
  /** A cloud: how swollen it is, 0..1, and how hard it blows, 0..1. */
  breath(time: number): { swells: number; blows: number } {
    const d = this.def;
    if (d.kind !== 'cloud') return { swells: 0, blows: 0 };
    const n = time / d.period + d.phase, t = (n - Math.floor(n)) * d.period, left = d.period - t;
    return { swells: t < PUFF.blow ? 1 - t / PUFF.blow : Math.max(0, 1 - left / PUFF.warn), blows: t < PUFF.blow ? Math.min(1, t / PUFF.sets, (PUFF.blow - t) / PUFF.dies) : 0 };
  }
  /** A key: how high its top is, and how near to coming up, 0..1. */
  pushed(time: number): { high: number; warns: number } {
    const d = this.def;
    if (d.kind !== 'key') return { high: 0, warns: 0 };
    const n = time / d.period + d.phase, t = (n - Math.floor(n)) * d.period, by = d.up * d.period, ease = (k: number) => k * k * (3 - 2 * k), from = KEYS.peeps;
    if (t < KEYS.rise) return { high: from + (d.high - from) * ease(t / KEYS.rise), warns: 1 };
    if (t < by) return { high: d.high, warns: 1 };
    if (t < by + KEYS.sink) return { high: d.high - (d.high + KEYS.rests) * ease((t - by) / KEYS.sink), warns: 0 };
    const k = Math.max(0, 1 - (d.period - t) / KEYS.warn);
    return { high: k ? -KEYS.rests + (from + KEYS.rests) * Math.min(1, k * 2) * (0.75 + 0.25 * Math.sin(t * 70)) : -KEYS.rests, warns: k };
  }
  /** A board or a key: which part of the road is shut by then, [from, to] of its lat; null = none. */
  bars(time: number): [number, number] | null {
    const d = this.def;
    if (d.kind === 'key') return this.pushed(time).high > 0.3 ? [this.lat - d.half, this.lat + d.half] : null;
    return d.kind === 'slider' && d.half ? [this.lat - d.half, this.lat + d.half] : null;
  }
  /** A press: how far off the floor it is, and how near to coming down, 0..1. */
  pressed(time: number): { gap: number; warns: number } {
    const d = this.def;
    if (d.kind !== 'press') return { gap: PRESS.high, warns: 0 };
    const n = time / d.period + (d.phase ?? 0), t = (n - Math.floor(n)) * d.period, up = (t - PRESS.fall - PRESS.hold) / PRESS.rise;
    if (t < PRESS.fall) return { gap: PRESS.high * (1 - (t / PRESS.fall) ** 2), warns: 1 };
    if (up < 0) return { gap: 0, warns: 1 };
    if (up < 1) return { gap: PRESS.high * up * up * (3 - 2 * up), warns: 0 };
    const k = Math.max(0, 1 - (d.period - t) / PRESS.warn);
    return { gap: PRESS.high + 0.09 * k * Math.sin(t * 80), warns: k };
  }
  /** A press: s since it last landed (only drawn). */
  stamped(time: number): number {
    const d = this.def;
    if (d.kind !== 'press') return Infinity;
    const n = time / d.period + (d.phase ?? 0), t = (n - Math.floor(n)) * d.period - PRESS.fall;
    return t < 0 ? t + d.period : t;
  }
  /** Traffic: what is crossing now: how far right its middle is, how high, and how much it has rolled (rad, clockwise as you see it). Cubes tumble from face to face. */
  crossing(time: number): { lat: number; up: number; roll: number }[] {
    const d = this.def;
    if (d.kind !== 'traffic') return [];
    const n = Math.floor((2 * ROAD.far) / d.gap), long = n * d.gap, way = Math.sign(d.speed), gone = (d.phase ?? 0) * d.gap + time * Math.abs(d.speed);
    return Array.from({ length: n }, (_, i) => {
      const at = (((gone + i * d.gap) % long) + long) % long, x = at - long / 2; // (its own way)
      if (d.shape !== 'cube') return { lat: x * way, up: d.r, roll: (way * at) / d.r };
      const side = 2 * d.r, k = Math.floor(at / side), a = (at / side - k) * (Math.PI / 2), reach = d.r * Math.SQRT2;
      return { lat: ((k + 1) * side - long / 2 - reach * Math.cos(a + Math.PI / 4)) * way, up: reach * Math.sin(a + Math.PI / 4), roll: way * (k * (Math.PI / 2) + a) };
    });
  }
  /** Traffic: whether a ball at `lat`, its middle `up` m off the floor and `on` m past the lane's middle, touches something (`room` = m to spare). */
  runsOver(lat: number, up: number, on: number, time: number, room = 0): boolean {
    const d = this.def, near = 0.6 + room;
    if (d.kind !== 'traffic' || Math.abs(on) > d.hz + near) return false;
    const end = d.shape === 'cube' ? 0 : Math.max(0, Math.abs(on) - (d.hz - d.r)); // (balls and logs are round at the ends)
    return this.crossing(time).some((x) => {
      const dx = lat - x.lat, dy = up - x.up;
      if (Math.abs(dx) > d.r * 1.5 + near) return false;
      if (d.shape !== 'cube') return Math.hypot(dx, dy, end) < d.r + near;
      const c = Math.cos(x.roll), s = Math.sin(x.roll); // (into the cube's own frame)
      return Math.hypot(Math.max(0, Math.abs(dx * c - dy * s) - d.r), Math.max(0, Math.abs(dx * s + dy * c) - d.r), Math.max(0, Math.abs(on) - d.hz)) < near;
    });
  }
  /** A cannon: the end of its barrel, where whoever is in it peeps out. */
  get muzzle(): V3 {
    const d = this.def, k = d.kind === 'cannon' ? d.r / BARREL.r : 1, out = Math.cos(BARREL.pitch) * BARREL.long * k;
    if (d.kind === 'cannon' && d.great) return add(add(this.base.p, this.f.fwd, GREAT.on), this.up, GREAT.up); // (it goes all along the barrel)
    return add(add(add(this.base.p, this.f.fwd, Math.cos(this.yaw) * out), this.left, -Math.sin(this.yaw) * out), this.up, (0.9 + Math.sin(BARREL.pitch) * BARREL.long) * k);
  }
  /** How far a cannon is turned, rad, + = right: hardly aside, it isn't. */
  get yaw(): number {
    const d = this.def, a = d.kind === 'cannon' ? Math.atan2(d.to - this.lat, d.range) : 0;
    return Math.abs(a) > 0.1 ? a : 0;
  }

  /** A door: how open it is, 0..1. */
  opened(time: number): number {
    const d = this.def;
    if (d.kind !== 'door') return 1;
    const n = time / d.period + (d.phase ?? 0), t = (n - Math.floor(n)) * d.period, by = d.open * d.period;
    if (t < by) {
      const k = Math.min(1, t / DOOR.open);
      return k * k * (3 - 2 * k);
    }
    // heavy: ever faster until it slams, and a little bounce
    const k = (t - by) / DOOR.shut, r = (t - by - DOOR.shut) / DOOR.rebound;
    return k < 1 ? 1 - k * k : r < 1 ? 0.07 * Math.sin(r * Math.PI) : 0;
  }
  /** A door: how far its leaves tremble, about to move, m (only drawn). */
  trembles(time: number): number {
    const d = this.def;
    if (d.kind !== 'door') return 0;
    const n = time / d.period + (d.phase ?? 0), t = (n - Math.floor(n)) * d.period, by = d.open * d.period, left = (t < by ? by : d.period) - t;
    return left < DOOR.warn ? 0.06 * (1 - left / DOOR.warn) * Math.sin(time * 95) : 0;
  }
  /** A door: s until it is next wide open. */
  opensIn(time: number): number {
    const d = this.def;
    if (d.kind !== 'door') return 0;
    const n = time / d.period + (d.phase ?? 0), t = (n - Math.floor(n)) * d.period;
    return (t < DOOR.open ? 0 : d.period) + DOOR.open - t;
  }
  /** Whether its leaves are in the way of a ball `off` m from its middle (rubbing round a post, it counts as beside it: wide open, never). */
  shut(time: number, off: number): boolean {
    const d = this.def;
    return d.kind === 'door' && Math.min(Math.abs(off), d.half - DOOR.room - 0.4) + DOOR.room > this.opened(time) * d.half;
  }
  /** How far along the course it goes from its own metre, m. */
  get span(): number {
    const d = this.def;
    return d.kind === 'wave' || d.kind === 'plate' || d.kind === 'press' || d.kind === 'traffic' || d.kind === 'herd' || d.kind === 'key' ? d.hz : d.kind === 'arrows' ? d.rows.length * d.size : d.kind === 'sweeper' ? d.arm : d.kind === 'hand' ? d.along : d.kind === 'fan' || d.kind === 'cloud' ? d.len : 0;
  }
  /** A hand: m from the hub to the middle of the road, along the hand. */
  get reach(): number {
    return Math.abs(this.lat);
  }
  /** A hand: how far round it is, rad on from halfway round the course's turn (−π..π; it only ever goes back, toward you). */
  private turned(time: number): number {
    const d = this.def, a = d.kind === 'hand' ? -time * d.speed - d.phase - d.sway * Math.sin(time * HAND.sways + d.phase * 2) : 0;
    return a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
  }
  /** Where it points: along the road's own bank, or up over it where the course comes in and goes out. */
  private points(time: number): Quat {
    const d = this.def, a = this.turned(time), k = d.kind === 'hand' ? Math.max(0, Math.min(1, (Math.abs(a) - d.sweep) / d.rises)) : 0, way = Math.sign(this.lat);
    const out = scale(this.f.right, -way), flat = norm({ x: out.x, y: 0, z: out.z }), tip = Math.asin(out.y) + HAND.up * k * k * (3 - 2 * k);
    const on = add(scale(flat, Math.cos(a)), this.f.fwd, Math.sin(a)), y = { x: 0, y: 1, z: 0 };
    const x = add(scale(on, Math.cos(tip)), y, Math.sin(tip)), up = add(scale(y, Math.cos(tip)), on, -Math.sin(tip));
    return qBasis(x, up, cross(x, up));
  }
  /** A hand: how far ahead of metre `s` it is, m of course; null if it is up, or behind. */
  comes(s: number, time: number): number | null {
    const d = this.def, a = this.turned(time);
    if (d.kind !== 'hand' || Math.abs(a) > d.sweep + d.rises * 0.4) return null;
    const on = this.s + a * this.reach * Math.hypot(this.f.right.x, this.f.right.z) - s;
    return on > 0 ? on : null;
  }

  /** How far on past its line `p` is, m. */
  past(p: V3): number {
    return dot(sub(p, this.base.p), this.f.fwd);
  }

  /** Blades: whether one is in the way of a ball at `p`, going by its angle round the tube (`room` = m to spare beside it). */
  blocks(p: V3, room = DOOR.room): boolean {
    const d = this.def;
    if (d.kind !== 'blades') return false;
    const to = sub(p, this.base.p), a = Math.atan2(dot(to, this.up), dot(to, this.left)) - (d.at0 * Math.PI) / 180, each = (2 * Math.PI) / d.n;
    return Math.abs(a - Math.round(a / each) * each) < (d.wide * Math.PI) / 360 + room / (d.r - 0.6);
  }
  /** Blades: m round the tube (to the right) from `p` to well into the nearest gap. */
  gapFrom(p: V3, room = 1.6): number {
    const d = this.def;
    if (d.kind !== 'blades') return 0;
    const to = sub(p, this.base.p), a = Math.atan2(dot(to, this.up), dot(to, this.left)) - (d.at0 * Math.PI) / 180, each = (2 * Math.PI) / d.n, off = a - Math.round(a / each) * each;
    return -(off < 0 ? -1 : 1) * Math.max(0, ((d.wide * Math.PI) / 360 - Math.abs(off)) * d.r + room);
  }
  /** An arch in the air: whether a ball at `p`, just gone past it, went through. */
  through(p: V3): boolean {
    const d = this.def, to = sub(p, this.base.p);
    return d.kind === 'gate' && Math.abs(dot(to, this.left)) < d.half && Math.abs(dot(to, this.up)) < d.high;
  }
  /** A ring: how far from its middle a ball at `p` is, m, in its plane. */
  off(p: V3): number {
    const to = sub(p, this.base.p);
    return Math.hypot(dot(to, this.left), dot(to, this.up));
  }
  /** A crag: how far aside and up a spot `lat`, `up` (over the middle of the sky) of its plane is from the nearest of its spine, and how thick it is there. */
  beside(lat: number, up: number): { side: number; up: number; r: number } {
    return this.def.kind === 'crag' ? beside(this.def.spine, lat, up) : { side: Infinity, up: Infinity, r: 0 };
  }
  /** A slab: whether a spot `lat`, `up` (over the middle of the sky) is on it (`room` = m to spare). */
  covers(lat: number, up: number, room = 0): boolean {
    const d = this.def;
    return d.kind === 'slab' && Math.abs(lat - this.lat) < d.hx + room && Math.abs(up - d.up) < d.hy + room;
  }
  /** And the way off it (right, up) by the nearest edge that has sky past it: `half` m to each side, `sky` up and down. */
  wayOff(lat: number, up: number, half: number, sky: number): { side: number; up: number } {
    const d = this.def;
    if (d.kind !== 'slab') return { side: 0, up: 0 };
    const ways = [-1, 1].flatMap((k) => [
      { side: k, up: 0, far: k * (this.lat - lat) + d.hx, fits: k * this.lat + d.hx < half - 3 },
      { side: 0, up: k, far: k * (d.up - up) + d.hy, fits: k * d.up + d.hy < sky - 2 },
    ]);
    return ways.filter((x) => x.fits).reduce((a, x) => (x.far < a.far ? x : a));
  }
  /** A salvo: the balls of the shot of now (or of `later` shots on). Once down they stay until the next ones land. */
  shells(time: number, later = 0): Shell[] {
    const d = this.def;
    if (d.kind !== 'salvo') return [];
    const at = time / d.period + d.phase, n = Math.floor(at), t = (at - n - later) * d.period, m = n + later;
    return this.shot(m).map((lat, i) => ({ lat, k: Math.max(0, Math.min(1, t / SALVO.fly)), since: t - SALVO.fly, n: m, i }));
  }
  private shot(n: number): number[] {
    const d = this.def;
    return d.kind === 'salvo' ? d.shots[((n % d.shots.length) + d.shots.length) % d.shots.length] : [];
  }
  /** Those that may still be there: the last shot down and the one of now. */
  about(time: number): Shell[] {
    return [...this.shells(time, -1), ...this.shells(time)];
  }
  /** Which cannon fires it: its rampart, and which one of those on it. */
  gunner({ lat, i, n }: Shell): { side: number; j: number } {
    const d = this.def;
    if (d.kind !== 'salvo') return { side: 0, j: 0 };
    const row = this.shot(n), of = (x: number) => d.side || (x < 0 ? -1 : 1), side = of(lat), mine = row.filter((x) => of(x) === side).sort((a, b) => (b - a) * side); // (the nearest one, to the nearest column)
    return { side, j: mine.indexOf(row[i]) };
  }
  /** Where that cannon turns. */
  gun(side: number, j: number): V3 {
    const f = this.road[Math.min(this.road.length - 1, Math.round(this.s + SALVO.ahead + j * SALVO.next))];
    return add(add(f.p, f.right, side * (f.half + SALVO.out)), { x: 0, y: 1, z: 0 }, SALVO.up);
  }
  /** Where the middle of a ball is. */
  shell(x: Shell): V3 {
    const d = this.def, to = onTrack(this.f, x.lat, d.kind === 'salvo' ? d.r * SALVO.sunk : 0);
    if (x.k >= 1) return to;
    const { side, j } = this.gunner(x), from = this.gun(side, j);
    return add(add(from, sub(to, from), x.k), { x: 0, y: 1, z: 0 }, 4 * x.k * (1 - x.k) * SALVO.high);
  }
  /** S since one blew up, as the next ones landed; < 0 = s it has left. */
  blown(x: Shell): number {
    return this.def.kind === 'salvo' ? x.since - this.def.period : -1;
  }
  /** How far a giant has pressed one into the floor, 0..1. */
  sunk(x: Shell, time: number): number {
    return Math.max(0, Math.min(1, (time - (this.buried.get(`${x.n}/${x.i}`) ?? Infinity)) / SALVO.sinks));
  }
  /** Whether there is nothing left of one to run into. */
  over(x: Shell, time: number): boolean {
    return this.blown(x) >= 0 || this.sunk(x, time) > 0;
  }
  press(x: Shell, time: number): void {
    this.note(this.buried, x, time);
  }
  /** Somebody ran into it (or into a sheep); and s since the last who did. */
  knock(x: { n: number; i: number }, time: number): void {
    this.note(this.knocked, x, time);
  }
  hit(x: { n: number; i: number }, time: number): number {
    return time - (this.knocked.get(`${x.n}/${x.i}`) ?? -99);
  }
  private note(of: Map<string, number>, x: { n: number; i: number }, time: number): void {
    for (const k of of.keys()) if (parseInt(k) < x.n - (this.def.kind === 'herd' ? 12 : 2)) of.delete(k);
    of.set(`${x.n}/${x.i}`, time);
  }
  /** The nearest lat with a way through a salvo's row, also through the balls on their way down; `half` = half the floor. */
  open(lat: number, half: number, time: number): number {
    const d = this.def;
    if (d.kind !== 'salvo') return lat;
    const clear = d.r + 1.4, taken = this.about(time).filter((x) => !this.over(x, time)).map((x) => x.lat), ways = [lat, ...taken.flatMap((x) => [x - clear, x + clear])].filter((w) => Math.abs(w) < half - 0.8 && taken.every((x) => Math.abs(x - w) > clear - 0.01));
    return ways.length ? ways.reduce((a, w) => (Math.abs(w - lat) < Math.abs(a - lat) ? w : a)) : lat;
  }
  /** Whether a ball of a salvo will be in the way at `lat` by then: about to fall, or lying there (`room` = m to spare). */
  falls(lat: number, time: number, room: number): boolean {
    const d = this.def;
    return d.kind === 'salvo' && this.about(time).some((x) => x.since > -0.15 && !this.over(x, time) && Math.abs(x.lat - lat) < d.r + room);
  }
  /** A herd: the sheep a ball at metre `s`, its middle at `p` and `r` thick, touches. */
  woolly(p: V3, s: number, r: number, time: number): Sheep[] {
    const d = this.def;
    return d.kind === 'herd' ? around(d, s - this.s + d.hz, r + FLOCK.r + 1, time).filter((x) => len(sub(p, this.wool(x))) < r + FLOCK.r) : [];
  }
  /** Where the middle of a sheep is. */
  wool(x: Sheep): V3 {
    const d = this.def, at = this.s + x.on - (d.kind === 'herd' ? d.hz : 0), s = Math.floor(at);
    return add(onTrack(this.road[s], x.lat, FLOCK.high + x.up), this.road[s].fwd, at - s);
  }
  /** The middle of an arch. */
  get middle(): V3 {
    return this.base.p;
  }
  /** A hammer: how far to the right of the middle its head is, m. */
  hangs(time: number): number {
    const d = this.def;
    return d.kind === 'hammer' ? this.lat - HAMMER_ARM * (d.big ?? 1) * Math.sin(d.swing * Math.sin(time * d.speed + (d.phase ?? 0))) : 0;
  }
  /** A hammer: which way it is swinging, right 1, left -1. */
  swings(time: number): number {
    const d = this.def;
    return d.kind === 'hammer' && Math.cos(time * d.speed + (d.phase ?? 0)) > 0 ? -1 : 1;
  }
  /** A mushroom: which way it throws a ball at `p`, right +, -1..1; null if it isn't touching it. */
  springs(p: V3): number | null {
    const d = this.def;
    if (d.kind !== 'mushroom' || this.above(p) > MUSHROOM + 0.7) return null;
    const right = -dot(sub(p, this.base.p), this.left), off = Math.hypot(right, this.past(p));
    return off < d.r + 0.4 ? right / (off || 1) : null;
  }

  /** A wave at `x`: how many crests have gone by, and how far apart they are there. */
  private waves(x: number, time: number): { u: number; gap: number } {
    const d = this.def;
    if (d.kind !== 'wave') return { u: 0, gap: 1 };
    const k = (d.last - d.gap) / (2 * d.hz), gap = d.gap + k * (x + d.hz);
    return { u: (k ? Math.log(gap / d.gap) / k : (x + d.hz) / d.gap) + (time * d.speed) / d.gap, gap };
  }
  /** A wave: how high its tiles stand `x` m on from its middle. */
  swell(x: number, time: number): number {
    const d = this.def;
    if (d.kind !== 'wave' || Math.abs(x) > d.hz) return 0;
    const row = (Math.floor(x / TILE) + 0.5) * TILE, { u, gap } = this.waves(row, time), off = Math.abs(u - Math.round(u)) * gap;
    return off < CREST ? d.high * Math.cos((off / CREST) * (Math.PI / 2)) ** 2 * Math.max(0, Math.min(1, (d.hz - Math.abs(row)) / 12)) : 0;
  }
  /** A wave: how far ahead of `x` the next crest is, how fast it comes, and which one. */
  crest(x: number, time: number): { ahead: number; speed: number; n: number } | null {
    const d = this.def;
    if (d.kind !== 'wave') return null;
    const { u, gap } = this.waves(x, time), n = Math.ceil(u);
    return { ahead: (n - u) * gap, speed: (d.speed * gap) / d.gap, n };
  }

  /** Arrows: the one under `p`, which way it takes you (on, right) and how far `p` is from the middle of its tile. */
  arrow(p: V3): { on: number; side: number; offOn: number; offSide: number } | null {
    const d = this.def;
    if (d.kind !== 'arrows') return null;
    const cols = d.rows[0].length, x = this.past(p) / d.size, y = -dot(sub(p, this.base.p), this.left) / d.size + cols / 2, r = Math.floor(x), c = Math.floor(y), way = d.rows[r]?.[c];
    if (!way) return null;
    return { on: way === 'F' ? 1 : way === 'B' ? -1 : 0, side: way === 'R' ? 1 : way === 'L' ? -1 : 0, offOn: (x - r - 0.5) * d.size, offSide: (y - c - 0.5) * d.size };
  }
  /** Arrows: how many tiles it takes to get out, coming in by column `c`. */
  steps(c: number): number {
    const d = this.def;
    if (d.kind !== 'arrows') return 0;
    let r = 0, n = 0;
    for (; r < d.rows.length && n < 99; n++) {
      const way = d.rows[r][c];
      if (way === 'F') r++;
      else if (way === 'B') r--;
      else c += way === 'R' ? 1 : -1;
    }
    return n;
  }

  /** How high `p` is over the plane of a plate, anywhere. */
  above(p: V3): number {
    return dot(sub(p, this.base.p), this.up);
  }
  /** A plate: how high over it `p` is, if it is over it (or a little below its top, about to step on). */
  under(p: V3, time: number): number | null {
    const d = this.def;
    if (d.kind !== 'plate') return null;
    const to = sub(p, this.pose(time).p), y = this.above(p);
    return y > -0.3 && Math.abs(dot(to, this.left)) < d.hx + 0.2 && Math.abs(dot(to, this.f.fwd)) < d.hz + 0.2 ? y : null;
  }

  build(world: RAPIER.World, time: number): void {
    const { p, q } = this.pose(time);
    const desc = this.moving ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.fixed();
    this.body = world.createRigidBody(desc.setTranslation(p.x, p.y, p.z).setRotation(q));
    const shape = (k: Part) => k.shape === 'box' ? RAPIER.ColliderDesc.cuboid(k.hx, k.hy, k.hz) : k.shape === 'cyl' ? RAPIER.ColliderDesc.cylinder(k.hh, k.r) : RAPIER.ColliderDesc.capsule(k.hh, k.r).setRotation(qAxis({ x: 1, y: 0, z: 0 }, Math.PI / 2));
    // (a popper: only its post is solid, a ball never trips on the plate: Ball.carried does the throwing; a plate or a press, nothing: Ball.drive and Ball.carried see to it)
    this.colliders = trapParts(this.def).filter((k) => this.def.kind !== 'plate' && this.def.kind !== 'press' && (this.def.kind !== 'popper' || k.shape === 'cyl')).map((k) =>
      world.createCollider(shape(k).setTranslation(0, k.y, 0).setFriction(0.1).setCollisionGroups(this.post ? POST_GROUPS : TRAP_GROUPS), this.body!),
    );
    if (this.def.kind === 'hand') this.colliders = [world.createCollider(RAPIER.ColliderDesc.cuboid(this.def.half, HAND.thick, HAND.thick).setTranslation(this.reach, HAND.over, 0).setFriction(0.1).setCollisionGroups(TRAP_GROUPS), this.body)];
  }
  /** Moves toward the pose at `time` during the next step (so it pushes what it meets). */
  advance(time: number): void {
    if (!this.moving) return;
    const { p, q } = this.pose(time);
    this.body!.setNextKinematicTranslation(p);
    this.body!.setNextKinematicRotation(q);
  }
  /** Straight there, without sweeping (a restart). */
  place(time: number): void {
    this.struck = -99;
    this.knocked.clear();
    this.buried.clear();
    const { p, q } = this.pose(time);
    this.body!.setTranslation(p, true);
    this.body!.setRotation(q, true);
  }
}

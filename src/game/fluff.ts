// The character: a smooth, soft rubber ball with a face that always looks where it goes, and little hands that only pop out when it needs them; and feet, only in the water.
// Seen mostly from behind, so what it feels is told by its body first: it squashes, stretches, gets pulled out of shape and wobbles back.
import type { V3 } from '../sim/vec.ts';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RADIUS } from '../sim/race.ts';
import { Balloons } from './balloons.ts';
import { Gum, type Stuck } from './gum.ts';
import { dyed, Paint, type Mood, type Skin } from './skin.ts';
import { Soap } from './soap.ts';
import { Streaks } from './streaks.ts';
import { Watch } from './watch.ts';

const UP = new THREE.Vector3(0, 1, 0), OUT = new THREE.Vector3(1, 0, 0);
/** In diameters: a hand; and at the far end of the arm, bigger, or it couldn't be seen. The arm, at rest and stretched. */
const HAND = 0.24, FAR_HAND = 0.44, ARM = { rest: 0.15, stretched: 0.075, by: 14 /* m */, bare: 1.8 /* × */ };
const WOBBLE = { most: 0.045, turn: 8 }; // how far from round it is as it rolls, and how fast that goes round at most, rad/s: faster would shudder
/** Giant it is all jelly, and its hands stay little: × the wobble, × how long it goes on shaking, and × the size its hands would have; always out, flapping to keep its balance. */
/** How fast its pattern goes round, rad/s, by how fast it truly rolls: the same while slow; from there on, so much of it, or it would flicker. Rad a frame at most; and from what to what it is drawn out into streaks, and how far each way, rad. */
const ROLLS = { from: 4, share: 0.235, most: 0.6, streaks: [14, 35], long: 0.17 };
const GIANT = { wobble: 2.2, soft: 0.5, hand: 0.55 };
const HEAVY = 0.17; // how flat a clock on its head keeps it
const TUGS = 0.4; // s between one try to get off the floor and the next, with gum on
/** It is the bomb itself: how much it swells as its fuse burns, and as it goes off, a push; s its colours take to come back; and what it turns into, dark, and red with each beat. */
const BOMB = { swells: 0.8, bursts: 48, fades: 0.35 }, IRON = dyed(0x2c3673), HOT = dyed(0xd8402b);
/** In the water, by how strongly it swims, 0..1 (all of it at `full` m/s): rad/s its arms go round, on the surface, `kicks` for each turn of them; and under it, stroke and kick together. */
const SWIM = { full: 45, crawl: [5.5, 9], kicks: 3, dive: [4.2, 7.5], snap: 5.5 /* rad of the stroke where its feet clap together */, foot: 0.36 /* diameters */, lasts: 0.2 /* s out of the water before it stops: skipping over the last of a river it is in and out of it */ };
const SNAPS = 0.45; // let go of by a black hole, how much shorter it is, at most, as it snaps back (its thread: skin.ts)
const FAST = { on: 40, off: 35 }; // m/s
/** Super fast, on its own (not in the water nor flying): from just over its top speed to all of it, m/s; how much longer it gets, and thinner; how far its tail is drawn out, in radii, and how far that trembles, and how fast, rad/s; and the share of it that fits inside a bubble, and that a giant takes, so near the camera. */
const RUSH = { from: 44, full: 78, long: 0.85, thin: 0.2, tail: 0.6, shakes: 0.09, quick: 83, snug: 0.2, huge: 0.45 };
/** Falling, by its speed, from hitting a slab to all of it, m/s: how much longer its body gets, and thinner; how far its tail sways and its cheeks are blown out, in radii; the ripple, rad/s; and the share of it that fits inside a bubble, and that a giant takes. */
const GALE = { from: 24, full: 80, long: 0.7, thin: 0.14, sways: 0.3, cheeks: 0.62, ripple: [9, 19], snug: 0.3, huge: 0.6 };
/** Flying: aside, m/s, from which a turn sends one hand up and the other down, and all of it; and how fast it goes for them to start closing in, and to be right against its body. */
const FLIES = { turns: [2, 12], tucks: [48, 64] };
/** Keeping its balance on the carpet: aside, m/s, that is all of a turn (where `game.ts` has it lean the most); how far it leans past that, or short of it, as it catches itself, rad; how far its small corrections tip it, rad, and move its hands; and how far its body is drawn up, and to the side it hangs out of, in radii. */
const SURF = { turn: 17, over: 0.55, tips: 0.13, fixes: 0.42, up: 0.3, hangs: 0.42 };
/** Hanging from the turbo's balloons, in radii: how far its shoulders are pulled out to its hands, and tremble with them; how far the rest trails behind; how far that swings out of a turn, all of it at `turn` m/s aside; the share of the pull there still is as they run out; and the share of it all that fits inside a bubble, and that a giant takes. */
const HAUL = { arms: 0.62, shakes: 0.06, trails: 0.6, swings: 0.5, turn: 12, least: 0.6, snug: 0.3, huge: 0.5 };
/** A jump of its own: the crouch, drawn as it is already leaving, s, and how flat; the push out of it; going up, how much rounder its top is than its bottom, and coming down, the other way round, and how much longer it hangs from its hands; from how little it still climbs, m/s, to how fast it goes down for all of it; and landing, the least of the knock, more for each m/s, the most, and how flat that may leave it. */
const HOP = { crouch: 0.085, deep: 0.36, push: 6.5, head: 0.05, seat: 0.24, long: 0.16, down: [3, 5], land: [1.5, 0.68, 17], flat: 0.52 };
/** Hanging from a rail, in radii: how far apart its hands are, how thick its arms, and how far its body trails behind, all of it at `full` m/s; how much longer it gets, hanging. */
const HANGS = { apart: 0.42, arm: 0.3, trails: 0.5, from: 25, full: 75, long: 0.1 };
const BALL = new THREE.SphereGeometry(RADIUS, 56, 40);
/** A mitten, one across: the fingers toward +x, the thumb up. */
const MITTEN = mergeGeometries([
  new THREE.SphereGeometry(0.5, 20, 14).scale(1.08, 0.8, 0.72).translate(0.08, -0.06, 0),
  new THREE.SphereGeometry(0.5, 14, 10).scale(0.34, 0.6, 0.4).rotateZ(0.28).translate(-0.2, 0.3, 0),
])!;
/** A foot, one long, its toes toward −z and its sole up, as it swims: narrow at the heel, broad and round in front. */
const FOOT = mergeGeometries([
  new THREE.SphereGeometry(0.5, 20, 14).scale(0.86, 0.5, 0.8).translate(0, 0, -0.2),
  new THREE.SphereGeometry(0.5, 16, 12).scale(0.6, 0.52, 0.8).translate(0, 0.03, 0.16),
])!;
/** The arm, 1 long and 1 thick: broad where it leaves the body, then ever thinner. */
const ROPE = new THREE.LatheGeometry([[2.1, 0], [1.5, 0.03], [1.2, 0.08], [1, 0.2], [0.85, 0.5], [0.75, 0.8], [0.9, 1]].map(([r, y]) => new THREE.Vector2(r / 2, y)), 10);

/** What it is up to with its hands: nothing, hanging on to the turbo's balloons, patting its bubble from inside, flapping, keeping its balance (on the carpet), flying, streaming behind it as it falls, swimming on the water, under it, and coming down from a jump (that one it finds out by itself). */
export type Act = 'roll' | 'jet' | 'soap' | 'flap' | 'surf' | 'fly' | 'fall' | 'swim' | 'dive' | 'drop' | 'hang';
export interface State {
  at: THREE.Vector3;
  heading: THREE.Quaternion;
  roll: number; // rad/s
  speed: number;
  rise: number; // m/s up
  aside: number; // m/s to the right, flying, on the carpet or with the turbo
  grounded: boolean;
  crushed: boolean;
  loose: boolean; // in the air, nothing has hold of it: no arch, cannon nor whirl
  act: Act;
  by: THREE.Vector3 | null; // whoever holds it
  rail: number; // hanging from a rail: m from its middle to it, straight up
  won: boolean;
  time: number;
  size: number; // × its usual, the giant ball
  turbo: { left: number; waits: boolean }; // the share of it still to go, and whether it does nothing now
  bubble: number; // s its bubble still has
  clock: { due: number; left: number; rate: number }; // the share of its warning still to go; s it still has it slowed; and how fast it lives meanwhile
  gum: Stuck;
  fuse: number; // the share of its bomb's fuse still to burn, 0 = none
  room: number; // 0..1, how much there is behind it to draw itself out: less, the closer it is to the camera
  thread?: { long: number; curl: number; out: number; turn: number; f: { fwd: V3; right: V3; up: V3 } } | null; // drawn out by a black hole: how much, 0..1; rad it coils per m, m off the middle of the spiral, rad round it, and the way there
  tight: { side: number; up: number }; // the share of it that fits where it is squeezing through
}

/** Something that goes to its place and past it, and back. */
class Spring {
  x = 0;
  private v = 0;
  private hard: number;
  private soft: number;
  constructor(hard: number, soft: number) {
    this.hard = hard;
    this.soft = soft;
  }
  to(x: number, dt: number, soft = this.soft): number {
    this.v += (this.hard * (x - this.x) - soft * this.v) * dt;
    return (this.x += this.v * dt);
  }
  kick(v: number): void {
    this.v += v;
  }
}

export class Fluff {
  readonly root = new THREE.Group(); // at the ball, y = the floor's up, z = heading
  readonly balloons = new Balloons();
  readonly soap = new Soap();
  readonly watch = new Watch();
  readonly gum = new Gum();
  readonly streaks = new Streaks();
  readonly stretched = new THREE.Group(); // the arm, in world space
  skin: Skin; // its own
  private paint = new Paint();
  private body: THREE.Mesh;
  private hands: THREE.Mesh[] = [];
  private feet: THREE.Mesh[] = [];
  private rope: THREE.Mesh;
  private arms: THREE.Mesh[] = []; // both, hanging from a rail
  private paw: THREE.Mesh;
  private worn: number | null = null;
  // its shape
  private squash = new Spring(240, 13);
  private out = new Spring(420, 20); // 0..1, the hands popping out
  private legs = new Spring(420, 24); // 0..1, its feet out
  private soaked = 0; // s until it stops swimming, out of the water
  private swam: Act = 'swim'; // on it or under it, the last time
  private stroke = 0; // rad, how far on its swimming is
  private strong = 0; // 0..1, how strongly it swims
  private snug = 1; // × how far its hands and feet reach, inside a bubble
  private beats = [0, 0]; // how many times each foot has
  private kicked = [false, false]; // which foot has just hit the water
  private pull = [new Spring(260, 13), new Spring(260, 13), new Spring(260, 13)];
  private blow = new Spring(420, 24); // how much bigger, a bomb about to go off, or going off
  private burst = 9; // s since it did
  private flat = 0; // 0..1, like a tortilla
  private low = 0; // 0..1, a little flattened, gliding
  private bank = 0; // −1..1, how hard it turns, flying: + to the right
  private sway = new Spring(62, 5); // −1..1, how far it leans on the carpet: it goes past, and comes back
  private fix = 0; // −1..1, the small correction it is at
  private tuck = 0; // 0..1, how close its hands are to its body, flying fast
  private gummy = new Spring(150, 9); // 0..1, drawn out by a black hole; and let go of, back past itself, and wobbling
  private tall = 0; // stretched, going up
  private turned = 0; // rad, the wobble
  private rush = 0; // 0..1, super fast
  private gale = 0; // 0..1, how hard the air hits it, falling
  private haul = new Spring(170, 13); // 0..1, how hard the balloons pull it: it gives, and comes back
  private swing = new Spring(80, 7); // −1..1, how far it swings, hanging from them: + to the left
  private ripple = 0; // rad, how far on it is
  private stands = 1; // 0..1, on the floor
  private crouch = 9; // s since it jumped
  private thud = new Spring(240, 13); // how flat its own jumps leave it
  private drop = 0; // 0..1, coming down from one
  private plain = true; // on its own, or with a turbo or a bubble: in the rest it has its own way of moving
  private climbs = 0; // how steeply it goes up, over the floor
  private jelly = 0; // s left wobbling, just back in shape
  private girth = [new Spring(420, 24), new Spring(420, 24)]; // how much less of it there is, aside and up, squeezing through
  // its arm
  private reach = 0; // 0..1, shooting out
  private hold = new THREE.Vector3();
  private grabHand = 0;
  // its face
  private felt: Mood = 'calm';
  private feltFor = 0;
  private blink = 2;
  private tugs = 0; // s until it next tries to get off the floor, stuck to it
  private aloft = 0; // s in the air
  private size = 1;
  private fast = false;
  private poses: Record<Act, number> = { roll: 1, jet: 0, soap: 0, flap: 0, surf: 0, fly: 0, fall: 0, swim: 0, dive: 0, drop: 0, hang: 0 };
  private from = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private spot = new THREE.Vector3();
  private inv = new THREE.Quaternion();
  private tip = new THREE.Euler();

  constructor(skin: Skin) {
    this.skin = skin;
    this.paint.wear(skin);
    const body = (this.body = new THREE.Mesh(BALL, this.paint.body));
    this.rope = new THREE.Mesh(ROPE, this.paint.rope);
    this.paw = new THREE.Mesh(MITTEN, this.paint.rope);
    this.hands = [0, 1].map(() => new THREE.Mesh(MITTEN, this.paint.limb));
    this.feet = [0, 1].map(() => new THREE.Mesh(FOOT, this.paint.foot));
    this.arms = [0, 1].map(() => new THREE.Mesh(ROPE, this.paint.limb));
    for (const m of [body, this.rope, this.paw, ...this.arms, ...this.hands, ...this.feet]) m.castShadow = true;
    this.rope.frustumCulled = false;
    this.stretched.add(this.rope, this.paw);
    this.root.add(body, ...this.arms, ...this.hands, ...this.feet, this.balloons.group, this.soap.group, this.watch.group, this.gum.group, this.streaks.group);
  }

  /** A knock: positive flattens it, negative stretches it. */
  kick(v: number): void {
    this.squash.kick(v);
  }
  /** It jumps: a quick crouch as it leaves, and out of it. */
  leap(): void {
    if (this.plain) this.crouch = 0;
    else this.kick(-5);
  }
  /** It lands, at so many m/s: the flatter, the harder. */
  land(force: number): void {
    if (this.plain) this.thud.kick(Math.min(HOP.land[2], HOP.land[0] + HOP.land[1] * force));
    else this.kick(Math.min(11, force * 0.7));
  }
  /** Another one, from now on. */
  dress(skin: Skin): void {
    this.skin = skin;
    this.paint.wear(this.worn === null ? skin : dyed(this.worn));
  }
  /** What its hands are made of. */
  get rubber(): THREE.Material {
    return this.paint.limb;
  }
  /** Painted all over; null = its own colour again. */
  dye(color: number | null): void {
    if (color === this.worn) return;
    this.worn = color;
    this.paint.wear(color === null ? this.skin : dyed(color));
  }
  /** It goes off: out it bursts, all of it, and back. */
  blast(): void {
    this.burst = 0;
    this.blow.kick(BOMB.bursts);
  }
  /** A face for a moment. */
  feel(mood: Mood, time = 0.6): void {
    this.felt = mood;
    this.feltFor = time;
  }

  /** Each foot that has just hit the water, where, and how strongly, 0..1; call after update(). */
  splashes(each: (at: THREE.Vector3, strong: number) => void): void {
    if (!this.kicked[0] && !this.kicked[1]) return;
    this.root.updateMatrixWorld();
    this.feet.forEach((f, i) => this.kicked[i] && each(f.getWorldPosition(this.spot), this.strong));
  }

  /** The arm reaching for (or coming back from) `to`, with the hand nearest to it, or with `hand` (0 = the one at −x), `bare` = only the arm, thicker (so many times): someone else draws its hand; call after update(). */
  arm(dt: number, to: THREE.Vector3 | null, hand?: number, bare = false, thicker = bare ? ARM.bare : 1): void {
    if (to) {
      if (hand !== undefined) this.grabHand = hand;
      else if (this.reach < 0.05) this.grabHand = this.root.worldToLocal(this.dir.copy(to)).x < 0 ? 0 : 1;
      this.hold.copy(to);
    }
    const was = this.reach > 0.03;
    this.reach += ((to ? 1 : 0) - this.reach) * (1 - Math.exp(-(to ? 32 : 16) * dt));
    const out = (this.stretched.visible = this.reach > 0.03);
    if (was && !out) this.kick(4), this.out.kick(9); // (snaps back into it)
    if (!out) return;
    this.root.updateMatrixWorld();
    // from the tip its body is pulled out into
    this.root.localToWorld(this.from.copy(this.shoulder(this.dir)).multiplyScalar(RADIUS * (0.7 + this.paint.pull.value.length())));
    this.paw.visible = !bare;
    this.paw.position.lerpVectors(this.from, this.hold, this.reach);
    this.dir.subVectors(this.paw.position, this.from);
    const l = Math.max(0.01, this.dir.length()), k = Math.min(1, l / ARM.by), big = Math.sqrt(this.size), thick = 2 * RADIUS * thicker * big * THREE.MathUtils.lerp(ARM.rest, ARM.stretched, k);
    this.dir.divideScalar(l);
    this.rope.position.copy(this.from);
    this.rope.quaternion.setFromUnitVectors(UP, this.dir);
    this.rope.scale.set(thick, l, thick);
    this.paw.quaternion.setFromUnitVectors(OUT, this.dir);
    this.paw.scale.setScalar(2 * RADIUS * big * THREE.MathUtils.lerp(HAND, FAR_HAND, k));
  }
  /** Which way out of the body the arm goes: toward what it holds, but from the side, or the body would hide it. */
  private shoulder(into: THREE.Vector3): THREE.Vector3 {
    this.inv.copy(this.root.quaternion).invert();
    into.copy(this.hold).sub(this.root.position).applyQuaternion(this.inv).normalize();
    into.x += this.grabHand ? 0.9 : -0.9;
    into.y += 0.25;
    return into.normalize();
  }

  /** `dt` in its own time: slowed by a clock, or by gum, all of it goes slower. */
  update(dt: number, s: State): void {
    const { root, dir } = this, ease = (k: number) => 1 - Math.exp(-k * dt);
    this.soaked -= dt;
    if (s.act === 'swim' || s.act === 'dive') (this.soaked = SWIM.lasts), (this.swam = s.act);
    else if (s.act === 'roll' && this.soaked > 0) s.act = this.swam;
    root.position.copy(s.at);
    root.quaternion.copy(s.heading);
    this.size = s.size;
    this.aloft = s.grounded ? 0 : this.aloft + dt;
    this.fast = s.speed > (this.fast ? FAST.off : FAST.on);
    this.feltFor -= dt;
    this.jelly -= dt;
    if (!s.crushed && this.flat > 0.9) this.kick(-11), (this.jelly = 1.1);
    this.flat += ((s.crushed ? 1 : 0) - this.flat) * ease(s.crushed ? 40 : 14);
    const span = (x: number, [from, full]: number[]) => Math.max(0, Math.min(1, (x - from) / (full - from))), turns = s.act === 'fly' ? Math.sign(s.aside) * span(Math.abs(s.aside), FLIES.turns) : 0;
    this.bank += (turns - this.bank) * ease(9);
    this.tuck += ((s.act === 'fly' ? span(s.speed, FLIES.tucks) : 0) - this.tuck) * ease(6);
    this.low += ((s.act === 'flap' ? 1 : s.act === 'fly' ? 1 - this.tuck : 0) - this.low) * ease(8);
    this.plain = s.act === 'roll' || s.act === 'jet' || s.act === 'soap';
    const rise = s.rise / s.clock.rate, up = s.grounded || !this.plain ? 0 : Math.max(0, Math.min(0.2, rise * 0.016));
    this.tall += (up - this.tall) * ease(12);

    const huge = Math.min(1, (s.size - 1) / 2);
    // it won: little hops, flat at the bottom of each
    let hop = 0;
    if (s.won && s.speed < 12) {
      const k = Math.abs(Math.sin(s.time * 6.5));
      hop = k * 0.55;
      this.squash.to(0.2 - 0.32 * k, dt);
    } else this.squash.to(s.clock.left > 0 && !s.crushed ? HEAVY + 0.05 * Math.sin(s.time * 9) : 0, dt, this.jelly > 0 ? 5 : 13 * (1 + (GIANT.soft - 1) * huge));
    this.squash.x = Math.max(-0.35, Math.min(0.42, this.squash.x));
    // its own jump: it crouches while it is already on its way, and shoots out of it
    const was = this.crouch;
    this.crouch += dt;
    if (was < HOP.crouch && this.crouch >= HOP.crouch) this.thud.kick(-HOP.push);
    this.thud.x = Math.max(-0.3, Math.min(HOP.flat, this.thud.to(0, dt)));
    const bent = this.crouch < HOP.crouch ? HOP.deep * Math.sin((Math.PI * this.crouch) / HOP.crouch) : 0;
    const sq = Math.max(-0.35, Math.min(HOP.flat, this.squash.x + this.thud.x + bent * (1 - Math.max(0, this.thud.x) / HOP.flat)));

    // swimming: it rolls from side to side with its arms; and under water it draws itself out with each kick, and gathers itself for the next
    const wet = s.act === 'swim' || s.act === 'dive', { swim, dive } = this.poses, hard = this.strong;
    this.strong += (Math.min(1, s.speed / SWIM.full) - hard) * ease(5);
    if (wet) this.stroke += THREE.MathUtils.lerp(...((s.act === 'dive' ? SWIM.dive : SWIM.crawl) as [number, number]), hard) * dt;
    // on the carpet: it leans too far, catches itself, and never quite stops correcting: quick, uneven, and still for a moment in between
    const { surf } = this.poses, bend = Math.max(-1, Math.min(1, s.aside / SURF.turn)), t = s.time;
    this.sway.to(bend, dt);
    this.fix = Math.tanh(1.8 * (Math.sin(t * 4.3) + 0.8 * Math.sin(t * 7.1 + 1.3) + 0.5 * Math.sin(t * 2.3 + 4)));
    const tips = surf * (SURF.over * (this.sway.x - bend) + SURF.tips * this.fix);
    const glide = Math.cos(this.stroke - 0.2), lean = (0.1 + 0.1 * hard) * swim * Math.sin(this.stroke);
    root.quaternion.multiply(this.inv.setFromEuler(this.tip.set(dive * (0.06 + 0.08 * hard) * Math.sin(this.stroke), 0, lean + tips)));
    const long = dive * (0.13 + (0.07 + 0.06 * hard) * glide) + Math.min(0.13, s.speed * 0.003) * (1 - this.low * 0.4) * (1 - this.flat), side = 1 + 0.6 * this.flat + 0.07 * this.low - 0.4 * this.tall;
    const high = (1 - 0.7 * this.flat) * (1 - 0.12 * this.low) * (1 + this.tall) * (1 - sq);
    // a bomb: it swells, dark, and beats red, ever faster; then all of it bursts out, red, and comes back to itself
    const k = s.fuse > 0 ? 1 - s.fuse : 0, beat = 0.5 - 0.5 * Math.cos(k * k * k * 48), big = 1 + Math.max(-0.25, this.blow.to(k && BOMB.swells * k * k + 0.16 * beat * k, dt));
    this.burst += dt;
    if (k) this.paint.tint(beat * k > 0.35 ? HOT : IRON, Math.min(1, k * 7));
    else this.paint.tint(HOT, Math.max(0, 1 - this.burst / BOMB.fades));
    // squeezing through somewhere: what doesn't fit one way goes the others
    const thin = Math.max(-0.2, this.girth[0].to(1 - s.tight.side, dt)), low = Math.max(-0.2, Math.min(0.97, this.girth[1].to(1 - s.tight.up, dt)));
    const wide = (1 - thin) * (1 + 0.45 * Math.max(0, low)), tall = (1 - low) * (1 + 0.35 * Math.max(0, thin)), deep = 1 + 0.3 * Math.max(0, thin) + 0.45 * Math.max(0, low);
    root.scale.set(side * (1 + sq * 0.5 - long * 0.4) * wide, high * tall, side * (1 + sq * 0.5 + long) * deep).multiplyScalar(s.size * big);
    const gum = this.gummy.to(s.thread?.long ?? 0, dt) * s.room, short = Math.max(-SNAPS, gum * 3), { uThread, uCoil, uFwd, uRight, uUp } = this.paint.thread;
    if (gum < -0.001) root.scale.multiply(dir.set(1 - 0.8 * short, 1 - 0.8 * short, 1 + short));
    uThread.value.x = Math.max(0, gum), uThread.value.w = RADIUS * s.size * big;
    if (s.thread) (uThread.value.y = s.thread.curl), (uThread.value.z = s.thread.out), uCoil.value.set(s.thread.turn, s.time * 13), uFwd.value.copy(s.thread.f.fwd), uRight.value.copy(s.thread.f.right), uUp.value.copy(s.thread.f.up);
    for (const m of [this.body, ...this.hands, ...this.feet]) m.frustumCulled = gum < 0.01;
    // (what it loses in height, it loses from the top)
    root.position.addScaledVector(dir.copy(UP).applyQuaternion(s.heading), hop + (s.grounded || this.flat > 0.05 ? 1 : this.stands) * (Math.min(0, high - 1) + high * (tall - 1)) * RADIUS * s.size + (big - 1) * RADIUS * s.size);

    this.paint.thread.uBall.value.copy(root.position);

    // super fast: drawn out, the more the faster, with a tail that trembles; only its body, so what it carries keeps its shape
    const rushes = s.won || s.crushed || !this.plain ? 0 : Math.max(0, Math.min(1, (s.speed - RUSH.from) / (RUSH.full - RUSH.from))) ** 0.6;
    this.rush += (rushes - this.rush) * ease(rushes > this.rush ? 7 : 5);
    this.climbs += ((s.grounded || s.speed < 1 ? 0 : Math.max(-0.7, Math.min(0.7, s.rise / s.speed))) - this.climbs) * ease(8);
    this.stands += ((s.grounded ? 1 : 0) - this.stands) * ease(12);
    const inside = (1 - this.snug) * 5, drawn = this.rush * s.room * (1 - (1 - RUSH.snug) * inside) * (1 - (1 - RUSH.huge) * huge), shiver = Math.sin(s.time * RUSH.quick), thinner = 1 - RUSH.thin * drawn;
    // falling: longer too, rippling, its cheeks blown out to the sides
    const blown = s.act !== 'fall' || s.crushed ? 0 : 0.15 + 0.85 * Math.max(0, Math.min(1, (s.speed - GALE.from) / (GALE.full - GALE.from)));
    this.gale += (blown - this.gale) * ease(6);
    this.ripple += THREE.MathUtils.lerp(GALE.ripple[0], GALE.ripple[1], this.gale) * dt;
    const falls = this.gale * s.room * (1 - (1 - GALE.snug) * inside) * (1 - (1 - GALE.huge) * huge), slim = thinner * (1 - GALE.thin * falls);
    this.paint.gale.value.set(GALE.sways * falls, GALE.cheeks * falls, this.ripple);
    // with the turbo: it hangs from its hands, the arm it grabs with left alone
    const { haul } = this.paint, pulls = Math.max(0, this.haul.to(s.act === 'jet' && !s.crushed && !s.won ? HAUL.least + (1 - HAUL.least) * s.turbo.left : 0, dt)) * (1 - (1 - HAUL.snug) * inside) * (1 - (1 - HAUL.huge) * huge) * (1 - this.flat);
    const shoulder = (i: number) => pulls * (HAUL.arms + HAUL.shakes * Math.sin(s.time * 37 + i * 2)) * (i === this.grabHand ? 1 - this.reach : 1);
    haul.value.set(shoulder(0), shoulder(1), HAUL.trails * pulls * s.room, HAUL.swings * pulls * this.swing.to(s.act === 'jet' ? Math.max(-1, Math.min(1, s.aside / HAUL.turn)) : 0, dt));
    // its own jump: all head going up; and coming down, all seat, hanging from its hands
    const falling = s.grounded || !s.loose || s.crushed || s.won || s.by || s.act !== 'roll' || this.aloft < 0.12 ? 0 : Math.max(0, Math.min(1, (HOP.down[0] - rise) / (HOP.down[0] + HOP.down[1])));
    this.drop += (falling - this.drop) * ease(falling > this.drop ? 14 : 30);
    const seat = this.drop * (1 - this.rush) * (1 - this.reach) * (1 - 0.5 * huge), hangs = 1 + (s.clock.left > 0 ? 0 : HOP.long * seat);
    this.paint.seat.value = HOP.seat * seat - HOP.head * Math.min(1, this.tall / 0.15) * (1 - pulls) * (1 - this.rush);
    this.body.scale.set(slim * (1 + 0.025 * drawn * shiver), slim * hangs * (1 - 0.025 * drawn * shiver), 1 + RUSH.long * drawn + GALE.long * falls);
    this.body.position.y = (this.stands * (thinner - 1) + hangs - 1) * RADIUS;
    this.streaks.update(this.rush * s.room, 1.05 + 0.65 * inside, this.climbs, s.time);

    // pulled out of shape: toward its arm, or back by whoever holds it
    const held = this.reach > 0.2;
    if (held) this.shoulder(dir).multiplyScalar(0.42 * this.reach);
    else if (s.by) dir.copy(s.by).sub(root.position).applyQuaternion(this.inv.copy(s.heading).invert()).normalize().multiplyScalar(0.55);
    else if (s.gum.left > 0 && s.grounded) dir.set(0, -0.12, -0.34).multiplyScalar(0.5 + 0.5 * s.gum.left); // (it holds it back by the seat)
    else if (s.act === 'hang') dir.set(0, -HANGS.long, -HANGS.trails * Math.max(0, Math.min(1, (s.speed - HANGS.from) / (HANGS.full - HANGS.from))) * s.room);
    else dir.set(0, 0.3 * this.stands - this.climbs, -1).multiplyScalar(RUSH.tail * drawn).add(this.spot.set(-SURF.hangs * this.sway.x, SURF.up, 0).multiplyScalar(surf * (1 - 0.6 * inside) * (1 - 0.5 * huge)));
    // (and it tugs to get off the floor: that is what shakes it off)
    this.tugs = s.gum.left > 0 && s.grounded ? this.tugs - dt : TUGS;
    if (this.tugs < 0) this.kick(-7), (this.tugs = TUGS);
    this.paint.pull.value.set(this.pull[0].to(dir.x, dt), this.pull[1].to(dir.y, dt), this.pull[2].to(dir.z, dt));
    if (!held && !s.by) this.paint.pull.value.addScaledVector(dir.set(shiver, Math.sin(s.time * RUSH.quick * 0.73), 0), RUSH.shakes * drawn);
    // soft all through: rolling, it is never quite round
    this.turned += WOBBLE.turn * Math.tanh(s.roll / s.size / WOBBLE.turn) * dt;
    // (its pattern goes round with it, never so fast that it would flicker or seem to go back; still, it comes to rest the right way up)
    const r = this.paint.rolled.value, rolls = s.roll > 1, { from, share, most, streaks } = ROLLS;
    // (by its speed: the physics stops counting at 94 rad/s, 56 m/s)
    const truly = Math.max(s.roll, s.act === 'roll' || s.act === 'jet' ? s.speed / RADIUS : 0) / s.size, goes = rolls ? Math.min(truly, from + share * truly) : 0;
    r.z = ROLLS.long * Math.max(0, Math.min(1, (goes - streaks[0]) / (streaks[1] - streaks[0])));
    r.y += (+rolls - r.y) * (1 - Math.exp(-5 * dt));
    if (rolls) r.x = (r.x + Math.min(most, goes * dt)) % (Math.PI * 2);
    else r.x += (Math.round(r.x / Math.PI / 2) * Math.PI * 2 - r.x) * (1 - Math.exp(-7 * dt));
    this.paint.wobble.value.set(0, Math.cos(this.turned), Math.sin(this.turned), WOBBLE.most * (1 + (GIANT.wobble - 1) * huge) * Math.min(1, s.roll / 20) * (s.grounded ? 1 : 0.4));

    this.blink -= dt;
    if (this.blink < -0.1) this.blink = this.jelly > 0 ? 0.13 : 1.5 + Math.random() * 3; // (coming round, it blinks and blinks)
    this.paint.look(this.mood(s, held), this.blink < 0 ? 0.1 : 1, s.time);
    this.balloons.update(dt, s.turbo.left, s.turbo.waits, s.time);
    this.soap.update(dt, s.bubble, s.grounded, wet, s.time);
    this.watch.update(dt / s.clock.rate, s.clock.due, s.clock.left, s.grounded ? 0 : s.rise);
    if (this.gum.group.visible || s.gum.due || s.gum.left) root.updateMatrixWorld();
    this.gum.update(dt / s.clock.rate, s.gum);
    this.snug += ((s.bubble > 0 ? 0.8 : 1) - this.snug) * ease(10);
    this.pose(dt, s);
    this.paddle(dt, wet, huge);
  }

  private mood(s: State, held: boolean): Mood {
    if (s.crushed) return 'dazed';
    if (this.feltFor > 0) return this.felt;
    if (s.won) return 'win';
    if (s.clock.left > 0) return 'drowsy';
    if (held || s.gum.left > 0) return 'effort';
    if (s.by) return 'fright';
    if (s.act === 'jet') return s.turbo.left > 0.75 ? 'fright' : 'win'; // (it wasn't expecting that)
    if (s.act === 'swim' || s.act === 'dive' || s.act === 'hang') return 'fast';
    if (s.act === 'surf' || s.act === 'fly') return 'glide';
    if ((s.act !== 'roll' && s.act !== 'soap') || this.aloft > 0.12) return 'jump';
    return this.jelly <= 0 && this.fast ? 'fast' : 'calm';
  }

  /** The little hands: tucked away, or each act's own way of holding them. */
  private pose(dt: number, s: State): void {
    const spent = s.clock.left > 0 && !s.won, huge = Math.min(1, (s.size - 1) / 2), act: Act = s.act === 'roll' && huge > 0.5 && !s.won ? 'flap' : this.drop > 0.15 && !s.grounded && !spent && this.rush < 0.5 && this.reach < 0.03 ? 'drop' : s.act, busy = act !== 'roll' || this.feltFor > 0 || spent || this.reach > 0.03 || s.by || s.won, out = Math.max(0, this.out.to(busy ? 1 : 0, dt)), poses = this.poses, k = 1 - Math.exp(-(act === 'drop' ? 18 : 10) * dt), veer = Math.abs(this.bank), close = this.tuck * (1 - veer);
    for (const a of Object.keys(poses) as Act[]) poses[a] += ((a === act ? 1 : 0) - poses[a]) * k;
    this.hands.forEach((h, i) => {
      h.visible = out > 0.06 && !(this.reach > 0.03 && i === this.grabHand);
      if (!h.visible) return void (this.arms[i].visible = false);
      const x = i ? 1 : -1, t = s.time, at = this.spot.set(0, 0, 0);
      let tilt = 0, turn = 0, long = 1; // how far its fingers point up, and on; and how long it is
      const add = (w: number, px: number, py: number, pz: number, up: number, on: number, l: number) => {
        at.x += w * px, at.y += w * py, at.z += w * pz, (tilt += w * up), (turn += w * on), (long += w * (l - 1));
      };
      const beat = Math.sin(t * 24), stroke = i * Math.PI - this.stroke, sweep = this.stroke - 0.5 * Math.sin(this.stroke), aside = Math.sin(sweep), shake = Math.sin(t * 37 + i * 2), off = Math.max(-1, Math.min(1, -x * (this.sway.x + SURF.fixes * this.fix))) + 0.16 * Math.sin(t * 5.7 + i * 2.6);
      // (worn out, a clock on its head: they hang, and paddle one after the other)
      if (spent) add(poses.roll, 1.4, -0.5 + 0.16 * Math.sin(t * 8 + i * Math.PI), 0.3 * Math.cos(t * 8 + i * Math.PI), -0.7, 0, 1.2);
      else add(poses.roll, 1.34, (s.won ? 0.55 : -0.05) + 0.05 * Math.sin(t * 9 + i), 0.1, s.won ? 0.9 : 0.15, 0, 1);
      add(poses.jet, 1.42 + 0.04 * shake, 0.03 + 0.05 * shake, -0.16, 0.1 * shake, 0.5, 1.15);
      // (one up, one down, along the inside of its rim)
      add(poses.soap, 1.1, 0.62 + 0.3 * Math.sin(t * 11 + i * Math.PI), 0.12, 0.7 + 0.4 * Math.sin(t * 11 + i * Math.PI), 0.2, 1);
      add(poses.flap, 1.3, 0.02 + beat * 0.42, 0.05, beat * 0.75, 0, 1.25);
      // (the hand it leans over goes up and the other one down, against its body; and each corrects a little on its own)
      add(poses.surf, 1.43 - 0.15 * Math.max(0, off), 0.25 + (off > 0 ? 1.3 : 0.85) * off, 0.12 * x, 0.15 + (off > 0 ? 1.05 : 0.6) * off, 0, 1.75);
      // (out as wings; in a turn the outer one up and the inner one down; and straight and fast, both back against its sides)
      add(poses.fly * (1 - close), 1.4 - 0.15 * veer, 0.12 * (1 - veer) + 0.04 * Math.sin(t * 11 + i) + 0.95 * x * this.bank, 0, 0.08 + 0.05 * shake + 0.85 * x * this.bank, -0.18, 1.75);
      add(poses.fly * close, 0.98, -0.12 + 0.02 * shake, -0.45, -0.1, -1.35, 1.6);
      add(poses.fall, 1.2 + 0.06 * shake, 0.75, -1.05 + 0.08 * shake, 0.45, -1.1, 1.7);
      // (thrown up over its head, clear of it, or they would be ears; and never held out, or it would look like gliding)
      add(poses.drop, 1.2 + 0.04 * shake, 1.08 + 0.05 * shake, -0.1, 0.95 + 0.1 * shake, 0, 1.45);
      // (a crawl: over the top forward, and back underneath)
      add(poses.swim, 1.12 - 0.12 * Math.sin(stroke), 0.12 + 0.75 * Math.sin(stroke), 0.25 + 1.0 * Math.cos(stroke), 0.6 * Math.sin(stroke), 0.75 + 0.45 * Math.cos(stroke), 1.35);
      // (a wide stroke: out in front, all the way round to its hips, and forward again under its chest)
      add(poses.dive, 1.02 + 0.6 * aside, 0.1 - 0.8 * Math.max(0, -aside), 0.3 + 0.95 * Math.cos(sweep), 0.25 * Math.max(0, aside), 1.15 * Math.cos(sweep), 1.5);
      h.position.set(x * (0.6 + (at.x - 0.6) * out), at.y * out, at.z * out).multiplyScalar(RADIUS * (1 + (this.snug - 1) * (poses.swim + poses.dive + poses.fly + poses.fall + poses.surf)));
      h.rotation.set(0, i ? -turn : Math.PI + turn, tilt, 'YXZ');
      const big = 2 * RADIUS * HAND * (0.4 + 0.6 * out) * (1 + (GIANT.hand - 1) * huge);
      h.scale.set(big * long, big, big);
      // (round the rail, wherever its body swings, and the arm down to its shoulder)
      const arm = this.arms[i], hold = Math.min(1, poses.hang * 1.15), body = this.root.scale;
      if (!(arm.visible = hold > 0.15)) return;
      h.position.lerp(at.set((x * HANGS.apart * RADIUS) / body.x, s.rail / body.y, 0), hold);
      h.rotation.z += (Math.PI / 2 - h.rotation.z) * hold;
      const thick = 2 * RADIUS * HANGS.arm, from = this.dir.set(x * 0.5 * RADIUS, 0.72 * RADIUS, 0);
      arm.position.copy(from);
      at.copy(h.position).sub(from);
      arm.scale.set(thick * 0.5, at.length(), thick * 0.5);
      arm.quaternion.setFromUnitVectors(UP, at.normalize());
    });
  }

  /** Its feet, only in the water: behind it, going up and down in turn; or, under it, drawn up, out to the sides, and together at once, like a frog. */
  private paddle(dt: number, wet: boolean, huge: number): void {
    const out = Math.max(0, this.legs.to(wet ? 1 : 0, dt)), { swim, dive } = this.poses, all = Math.max(0.01, swim + dive), a = swim / all, b = dive / all, hard = this.strong;
    const turns = (x: number) => Math.floor(x / (2 * Math.PI)), near = (x: number) => Math.max(0, Math.cos(this.stroke - x)) ** 2;
    const drawn = near(4), open = near(4.9), reach = 0.3 + 0.2 * hard;
    this.feet.forEach((f, i) => {
      f.visible = out > 0.06;
      const beat = this.stroke * SWIM.kicks + i * Math.PI, at = b > 0.5 ? this.stroke - SWIM.snap : beat, was = this.beats[i];
      this.beats[i] = turns(at);
      this.kicked[i] = wet && f.visible && this.beats[i] === was + 1;
      if (!f.visible) return;
      const x = i ? 1 : -1, up = Math.cos(beat), lift = Math.sin(beat);
      f.position.set(x * (a * 0.6 + b * (0.42 + 0.8 * open)), a * (0.28 + reach * lift) + b * (0.02 - 0.25 * drawn), -(a * 1.5 + b * (1.55 - 0.42 * drawn))).multiplyScalar(RADIUS * (0.55 + 0.45 * out) * this.snug * (1 - 0.2 * huge)); // (a giant's, so little, closer to it)
      f.rotation.set(a * (0.4 * up - 0.55) - b * (0.45 + 0.5 * drawn), // (toes down: its sole to whoever looks from behind)
        x * -(a * 0.15 + b * (0.1 + 1.0 * open)), 0, 'YXZ');
      f.scale.setScalar(2 * RADIUS * SWIM.foot * (0.4 + 0.6 * out) * (1 + (GIANT.hand - 1) * huge));
    });
  }
}

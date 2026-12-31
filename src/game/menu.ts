// The menu: your ball hangs by a hand from a ring, up in a sky of its own; choosing yours, the eight hang from a bar; and to play it lets go, falls on the logo's trail (ramp.ts) and all eight roll down it into the clouds, while luck's course gets ready (loader.ts): they fall out of them onto its start.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RADIUS, type Ball, type Race } from '../sim/race.ts';
import { qBasis, scale } from '../sim/vec.ts';
import type { Fluff, State } from './fluff.ts';
import { tower } from './fort.ts';
import { grip, WRIST } from './grip.ts';
import { Picks } from './input.ts';
import { BALL, GO, Panel, SLIDERS, type Choice, type Sheet } from './panel.ts';
import { adjust, BLOW, shaken, SHOWN } from './settings.ts';
import { floating } from './place.ts';
import { lamps, SUN } from './scene.ts';
import { Ramp } from './ramp.ts';
import { NAMES, SKINS } from './skin.ts';
import { inked, island, painted } from './speed.ts';
import { FORT, Sky, SPEED } from './toon.ts';

const SKIN_KEY = 'racer.ball'; // which of the eight you are, saved in this browser
/** m from the menu's middle: to the right, up, and ahead. */
const HOOP = [5.1, 7.6, -7.6], SMALL = 0.62, EYE = [-0.9, 5.2, -16.8], LOOK = [0, 5.2, -6.6], BAR = [0, 42, -34];
const GIVES = 0.02; // rad the ring gives toward whoever swings from it
const HANGS = { long: 2.25, more: 0.75, rest: -1 }; // m from its hand to its middle, and more for each choice down; and rad to the right it hangs: to the left, from the hand at the right of the screen (user)
const WINDS = 0.42; // s it swings before it lets go
/** Down the ramp: the metre it falls on, s and m of that fall, how fast it is then, m/s, and how much faster every second, up to so much; the last to come lands so many s later. m the trail's head goes ahead, and s it takes to get there. */
const RIDE = { from: 13, falls: 0.62, high: 1.3, pace: 17, gains: 17, most: 58, rest: 0.45, ahead: 46, shoots: 0.5 };
/** The rivals on it: m ahead of the player, and to the right. */
const AMONG = [[6, -2.3], [4.6, 2.4], [9.5, 0.4], [2.6, -3.4], [12.5, -1.9], [8.4, 3.3], [14, 1.7]];
const ASLEEP = 0x8b93b5; // whoever another friend is already, while choosing
const CLOUDED = 0.42; // s in the clouds at least
/** Out of them, onto the start: s, m; and s from one to the next. */
const LANDS = { time: 0.95, high: 34, each: 0.045 };
const BEHIND = [0, 3.5, -7]; // m from the player to the camera of the race, about to start
const GAP = 2.6, ROW = 4.6; // m between those that hang from the bar, and between its two rows, where one doesn't fit
const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const clamp = (x: number) => Math.max(0, Math.min(1, x)), smooth = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x)), ease = (k: number, dt: number) => 1 - Math.exp(-k * dt);
const facing = (d: THREE.Vector3) => { const z = d.clone().normalize(), x = UP.clone().cross(z).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)); };

type Phase = 'off' | 'list' | 'pick' | 'winds' | 'rides' | 'clouds' | 'lands';

export class Menu {
  readonly scene = new THREE.Scene();
  private phase: Phase = 'off';
  private since = 0;
  private time = 0;
  private panel: Panel;
  private skin = 0; // the one the player is
  private wants = 0; // and the one it is looking at
  private worn = SKINS.map((_, i) => i); // by character
  private home = new THREE.Vector3(); // where the player starts, once there is a race
  private rest = new THREE.Quaternion(); // and how it stands there
  private right = new THREE.Vector3(-1, 0, 0); // the menu's own; then, the start's
  private ahead = new THREE.Vector3(0, 0, 1);
  private sky = new Sky();
  private sun = lamps(this.scene).sun;
  private ramp = new Ramp();
  private mills: { blades: THREE.Object3D; pace: number }[] = [];
  private ring: THREE.Group;
  private fist: THREE.Mesh;
  private held: { value: number };
  private level = new THREE.Quaternion(); // the ring's, with nobody pulling
  private bars: THREE.Mesh[];
  private stage = new THREE.Group();
  private swing = { at: 0, v: 0 };
  private long = { at: HANGS.long, v: 0 };
  private dips = SKINS.map(() => 0);
  private spots = SKINS.map(() => new THREE.Vector3());
  private from = new THREE.Vector3(); // where it let go
  private glass = false;
  private high = SKINS.map(() => 0);
  private turn = new THREE.Quaternion();
  private hold = new THREE.Vector3();
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private cam = { at: new THREE.Vector3(), to: new THREE.Vector3(), fov: 50, left: new THREE.Vector3(), was: new THREE.Vector3(), cut: true };
  private aspect = 1.6;
  private camera: THREE.PerspectiveCamera | null = null;
  private shake = 0; // of the camera, to see what the setting does
  private shows = 0; // s left of that
  private who: HTMLElement;
  private picks = new Picks(() => this.on, (a) => this.act(a));
  private root: HTMLElement;
  private fluffs: Fluff[];
  private plays: (seed?: number) => void;
  /** With friends: one more choice, before Ajustes; in a room, what comes up instead of the first choices, and who is taken already and what is done with the one chosen. */
  more: (() => Choice) | null = null;
  room: { opens: (at: number) => void; taken: () => number[]; takes: (skin: number) => void } | null = null;

  constructor(root: HTMLElement, fluffs: Fluff[], plays: (seed?: number) => void) {
    this.root = root;
    this.fluffs = fluffs;
    this.plays = plays;
    ({ ring: this.ring, fist: this.fist, held: this.held } = grip(fluffs[0].rubber));
    this.put(HOOP, this.ring.position);
    this.ring.quaternion.copy(facing(this.ahead.clone().negate().addScaledVector(this.right, -0.25)));
    this.level.copy(this.ring.quaternion);
    this.ring.scale.setScalar(SMALL); // (than those of the course: user)
    // (so long that its ends are never seen)
    const bar = mergeGeometries([inked(new THREE.CylinderGeometry(0.17, 0.17, 125, 10).rotateZ(Math.PI / 2), 'ivory'), ...Array.from({ length: 23 }, (_, i) => (i - 11) * 2 * GAP).map((x) => inked(new THREE.CylinderGeometry(0.24, 0.24, 0.5, 10).rotateZ(Math.PI / 2).translate(x, 0, 0), 'copper'))]);
    this.bars = [0, 1].map(() => new THREE.Mesh(bar, painted(SPEED.shade)));
    for (const x of this.bars) x.quaternion.copy(facing(this.ahead));
    this.stage.add(this.ring, ...this.bars);
    this.scene.add(this.stage, this.ramp.group, this.sky.mesh, ...this.isles());

    root.innerHTML = `<div class="who"></div><div class="mist">${'<i></i>'.repeat(9)}</div>`;
    this.panel = new Panel(root);
    this.who = root.querySelector('.who')!;
    root.onpointermove = (e) => {
      const x = this.phase === 'pick' ? this.nearest(e) : null;
      if (x !== null && this.free(x)) this.wants = x;
    };
    root.onclick = (e) => {
      const x = this.phase === 'pick' ? this.nearest(e) : null;
      if (x !== null && this.free(x)) (this.wants = x), this.act('yes');
    };
    this.wear(this.own);
  }
  /** The one you were last, by yourself. */
  get own(): number {
    const saved = Number(localStorage.getItem(SKIN_KEY));
    return SKINS[saved] ? saved : 0;
  }

  get on(): boolean {
    return this.phase !== 'off';
  }
  /** In its own scene: the race's isn't seen yet. */
  get apart(): boolean {
    return this.on && this.phase !== 'lands';
  }
  /** Going, and there is nothing to be seen but cloud: the course may change, and take its time. */
  get clouded(): boolean {
    return this.phase === 'clouds' && this.since > 0.2;
  }
  /** It has been in there long enough. */
  get waits(): boolean {
    return this.phase === 'clouds' && this.since > CLOUDED;
  }
  open(): void {
    this.picks.pad(false);
    this.show('list');
    this.right.set(-1, 0, 0);
    this.ahead.set(0, 0, 1);
    this.home.set(0, 0, 0);
    this.ramp.reset();
    this.stage.visible = this.cam.cut = true;
    for (const x of this.fluffs) x.dye(null), this.scene.add(x.root, x.stretched);
    // (it has just got there: a good swing)
    this.swing = { at: -1.2, v: 0 };
  }
  /** Out of the clouds, onto the start of that race. */
  arrive(race: Race): void {
    const me = race.balls[0], f = me.frame;
    this.home.copy(me.body.translation() as THREE.Vector3);
    this.right.copy(f.right as THREE.Vector3).setY(0).normalize();
    this.ahead.copy(f.fwd as THREE.Vector3).setY(0).normalize();
    this.rest.copy(qBasis(scale(f.right, -1), f.up, f.fwd) as THREE.Quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.PI * 0.86)); // (as game.ts has them before the start: looking at you)
    this.from.copy(this.home).addScaledVector(UP, LANDS.high);
    this.pos.copy(this.from);
    // (into the gumball machine the camera goes through the glass, not the roof)
    this.glass = me.seated?.def.kind === 'globe';
    this.cam.left.copy(this.glass ? this.home : this.from).addScaledVector(this.ahead, this.glass ? -34 : -11).addScaledVector(UP, this.glass ? 7 : 5);
    this.cam.cut = true;
    this.high.fill(LANDS.high);
    this.show('lands');
  }
  /** m over its place a rival still is. */
  over(i: number): number {
    const k = clamp((this.since - i * LANDS.each) / LANDS.time), was = this.high[i];
    this.high[i] = this.phase === 'lands' ? LANDS.high * (1 - k * k) : 0;
    if (was && !this.high[i]) this.fluffs[i].land(16);
    return this.high[i];
  }

  /** Lets go, and off: also straight from the end of a race. */
  play(seed?: number): void {
    // (from the balls on the bar, the camera doesn't wait to come down)
    if (this.phase === 'pick') this.cam.cut = true;
    for (const x of this.fluffs) x.dye(null);
    this.swing.v = -3.4;
    this.fluffs[0].feel('effort', WINDS + 0.1);
    this.show('winds');
    this.plays(seed);
  }
  private show(p: Phase, at = 0): void {
    if (this.phase === 'pick') for (const x of this.fluffs) x.dye(null);
    this.phase = p;
    if (p === 'list') this.room ? this.room.opens(at) : this.list(at);
    else this.panel.close();
    this.since = 0;
    if (p !== 'list') this.root.classList.remove('list');
    for (const x of ['pick', 'winds'] as const) this.root.classList.toggle(x, p === x);
    this.root.classList.toggle('clouds', p === 'clouds');
    this.fluffs.forEach((x, i) => (x.root.visible = x.stretched.visible = !i || (p !== 'list' && p !== 'winds')));
    this.bars.forEach((b) => (b.visible = p === 'pick'));
  }
  /** The first choices, under the logo; `at` = the one it opens on. */
  list(at = 0): void {
    const more = this.more ? [this.more()] : [];
    this.root.classList.add('list');
    this.panel.open({ at, choices: [{ text: 'Jugar', icon: GO, does: () => this.play() }, { text: 'Elegir bola', icon: BALL, does: () => this.picking() }, ...more, { text: 'Ajustes', icon: SLIDERS, does: () => (this.root.classList.remove('list'), adjust(this.panel, () => this.list(2 + more.length), () => (this.shows = SHOWN))) }] });
  }
  /** What the friends' screens put in its place, without the logo; `again` = the one there is, changed. */
  sheet(x: Sheet, again = false): void {
    if (this.phase !== 'list') return;
    this.root.classList.remove('list');
    again ? this.panel.renew(x) : this.panel.open(x);
  }
  /** The first choices again, if that is what there is: one of them is no longer the same. */
  renew(): void {
    if (this.phase === 'list' && this.root.classList.contains('list')) this.list(this.panel.sel);
  }
  picking(): void {
    this.wants = this.skin;
    this.show('pick');
  }
  private free(skin: number): boolean {
    return !this.room?.taken().includes(skin);
  }
  /** Who is which, the player first. */
  dress(skins: number[]): void {
    skins.forEach((x, i) => this.fluffs[i].dress(SKINS[(this.worn[i] = x)]));
    this.skin = skins[0];
  }
  /** Up, down, left, right, yes, no: from the keys, the pad or the pointer. */
  private act(a: string): void {
    if (a === 'start') a = 'yes';
    if (this.phase === 'list') this.panel.act(a);
    else if (this.phase === 'pick') {
      const n = SKINS.length, step = a === 'left' ? -1 : a === 'right' ? 1 : this.rows > 1 && (a === 'up' || a === 'down') ? n / 2 : 0;
      // (past those somebody else is; in two rows, the one above or below, or the next)
      for (let i = 0, next = this.wants; step && i < n; i++) if (this.free((next = (next + (i && Math.abs(step) > 1 ? 1 : step) + n) % n))) { this.wants = next; break; }
      if (a === 'yes') this.wear(this.wants), localStorage.setItem(SKIN_KEY, String(this.skin)), this.room?.takes(this.skin);
      if (a === 'yes' || a === 'no') this.show('list', a === 'no' ? 1 : 0);
    }
  }
  /** The player is that one from now on; whoever was, gets the player's. */
  wear(skin: number): void {
    const other = this.worn.indexOf(skin);
    [this.worn[0], this.worn[other]] = [skin, this.worn[0]];
    for (const i of [0, other]) this.fluffs[i].dress(SKINS[this.worn[i]]);
    this.skin = skin;
  }
  /** The one on the bar under the pointer. */
  private nearest(e: MouseEvent): number | null {
    if (!this.camera) return null;
    const far = this.spots.map((p) => { const q = p.clone().project(this.camera!); return Math.hypot(((q.x + 1) / 2) * innerWidth - e.clientX, ((1 - q.y) / 2) * innerHeight - e.clientY); }), best = far.indexOf(Math.min(...far));
    const next = this.spots[0].clone().project(this.camera).x - this.spots[1].clone().project(this.camera).x;
    return far[best] < Math.abs(next) * innerWidth * 0.3 ? best : null;
  }

  private put([right, up, ahead]: number[], into = new THREE.Vector3()): THREE.Vector3 {
    return into.copy(this.home).addScaledVector(this.right, right).addScaledVector(this.ahead, ahead).setY(this.home.y + up);
  }
  /** A windmill's island near, another far, and a castle. */
  private isles(): THREE.Object3D[] {
    const mills = ([[1.5, -15, 38, 9, 3, 'great'], [58, -20, 120, 14, 8, 'stones']] as const).map(([right, up, ahead, r, seed, kind]) => {
      const { group, blades, pace } = island(this.put([right, up, ahead]), r, seed, Math.PI + right * 0.012, kind);
      this.mills.push({ blades, pace });
      return group;
    });
    const r = 24, castle = floating(r, 5, FORT.shade), all = [[0.3, 0.95, 0.12, -0.25], [0.19, 0.62, -0.55, 0], [0.17, 0.5, 0.6, 0.1]].flatMap(([w, h, x, z]) => tower(r * w, r * h).map((q) => q.translate(x * r, r * 0.07, z * r)));
    castle.add(new THREE.Mesh(mergeGeometries(all), painted(FORT.shade)));
    this.put([34, 14, 190], castle.position);
    castle.quaternion.copy(facing(this.ahead.clone().negate()));
    return [...mills, castle];
  }
  private get rows(): number {
    return this.aspect < 1.5 ? 2 : 1;
  }
  private pose(i: number, dt: number, at: THREE.Vector3, heading: THREE.Quaternion, more: Partial<State>): void {
    this.fluffs[i].update(dt, {
      at, heading, roll: 0, speed: 0, rise: 0, aside: 0, grounded: false, crushed: false, loose: true, act: 'roll', by: null, rail: 0, won: false, time: this.time + i * 1.7, size: 1, turbo: { left: 0, waits: false }, bubble: 0,
      clock: { due: 0, left: 0, rate: 1 }, gum: { due: 0, from: null, left: 0, high: 0 }, fuse: 0, room: 1, tight: { side: 1, up: 1 }, ...more });
  }

  /** `ready` = the course is all but there: until then, the ramp goes on and on. */
  update(dt: number, ready = true): void {
    this.time += dt;
    this.since += dt;
    this.picks.pad(true);
    if (this.phase === 'pick') this.hang(dt);
    else if (this.phase === 'lands') this.land(dt);
    else if (this.phase === 'rides' || this.phase === 'clouds') this.ride(dt, ready);
    else this.dangle(dt);
    this.fist.visible = this.phase === 'list' || this.phase === 'winds';
    this.held.value = +this.fist.visible;
    if (!this.apart) return;
    this.sky.update(this.time, SPEED, 0);
    for (const { blades, pace } of this.mills) blades.rotation.z = this.time * pace;
    this.sun.target.position.copy(this.phase === 'pick' ? this.spots[3] : this.pos);
    this.sun.position.copy(this.sun.target.position).add(SUN);
  }

  /** From the ring. */
  private dangle(dt: number): void {
    const { swing, long, pos, hold, look, fluffs: [x] } = this, playing = this.phase === 'winds';
    swing.v += (-9 * (swing.at - HANGS.rest) - (playing ? 0 : 1.1) * swing.v) * dt;
    swing.at += swing.v * dt;
    if (!playing) swing.v += 0.5 * Math.cos(this.time * 3) * dt; // (never quite still)
    long.v += (38 * (HANGS.long + HANGS.more * this.panel.sel * +!playing - long.at) - 7 * long.v) * dt;
    long.at += long.v * dt;
    this.ring.quaternion.copy(this.level).multiply(this.turn.setFromAxisAngle(Z, GIVES * swing.v));
    this.fist.updateWorldMatrix(true, false);
    this.fist.localToWorld(hold.copy(WRIST));
    pos.copy(hold).addScaledVector(this.right, Math.sin(swing.at) * long.at).addScaledVector(UP, -Math.cos(swing.at) * long.at).addScaledVector(this.ahead, -0.5);
    // it looks at what you choose, and now and then at you
    const you = playing || this.time % 7 > 5.2, want = you ? this.cam.at.clone() : this.cam.at.clone().lerp(pos, 0.35).addScaledVector(this.right, -3.4).setY(pos.y + 0.8 - this.panel.sel * 1.6);
    look.lerp(want.sub(pos).normalize(), ease(8, dt));
    this.pose(0, dt, pos, facing(look).multiply(new THREE.Quaternion().setFromAxisAngle(Z, swing.at * 0.5)), {});
    if (!playing) x.feel(you ? 'win' : 'jump', 0.1);
    x.arm(dt, hold, 1, true);
    // (the trail sets off a little before it lets go)
    if (playing) this.ramp.update(this.time, -20, this.head(this.since - WINDS));
    if (playing && this.since > WINDS) this.from.copy(pos), this.cam.left.copy(this.cam.at), this.cam.was.copy(this.cam.to), this.fell.fill(false), this.show('rides'), x.kick(-12), x.feel('win', RIDE.falls);
  }

  /** From the bar, or two, the eight of them. */
  private hang(dt: number): void {
    const { rows } = this, each = SKINS.length / rows;
    this.bars.forEach((b, row) => ((b.visible = row < rows), this.put([BAR[0], BAR[1] - row * ROW, BAR[2]], b.position)));
    // (somebody took it meanwhile)
    if (!this.free(this.wants)) this.wants = SKINS.map((_, i) => (this.wants + i) % SKINS.length).find((x) => this.free(x))!;
    this.fluffs.forEach((x, i) => {
      const skin = this.worn[i], free = this.free(skin), on = skin === this.wants, row = Math.floor(skin / each), t = this.time;
      this.dips[skin] += ((on ? 1 : 0) - this.dips[skin]) * ease(9, dt);
      const s = Math.sin(t * 1.7 + skin * 0.9) * 0.1, hook = this.put([(skin % each) * GAP - ((each - 1) / 2) * GAP, BAR[1] - row * ROW, BAR[2]]);
      const at = this.spots[skin].copy(hook).addScaledVector(this.right, Math.sin(s) * 2).addScaledVector(UP, -1.9 - this.dips[skin] * 0.75).addScaledVector(this.ahead, -this.dips[skin] * 1.6);
      this.pose(i, dt, at, facing(this.ahead.clone().negate().addScaledVector(this.right, -s).addScaledVector(UP, on ? 0.05 : -0.1)), {});
      x.dye(free ? null : ASLEEP);
      x.feel(on ? 'win' : free ? 'calm' : 'drowsy', 0.1);
      x.arm(dt, hook, 1);
    });
    this.who.textContent = NAMES[this.wants];
  }

  /** How far the trail has got, `t` s after it lets go: out of the logo, first; then, ahead of whoever comes. */
  private head(t: number): number {
    return smooth((t + WINDS * 0.75) / RIDE.shoots) * (RIDE.from + RIDE.ahead) + Math.max(0, this.metre(t) - RIDE.from);
  }
  /** The metre of the ramp it is at, `t` s after it lets go. */
  private metre(t: number): number {
    const on = t - RIDE.falls;
    const { from, pace, gains, most } = RIDE, full = (most - pace) / gains, k = clamp(on / full) * full;
    return from + pace * on + (gains * k * k) / 2 + Math.max(0, on - full) * (most - pace);
  }
  /** Onto the trail, and down it, the eight of them: the rivals come down from above. */
  private ride(dt: number, ready: boolean): void {
    if (this.phase === 'rides') this.ran = this.since;
    else this.ran += dt;
    const t = this.ran, s = this.metre(t), speed = Math.min(RIDE.most, RIDE.pace + RIDE.gains * Math.max(0, t - RIDE.falls)), { ramp, fluffs, pos } = this;
    this.ring.quaternion.slerp(this.level, ease(12, dt));
    ramp.update(this.time, s - 60, this.head(t));
    fluffs.forEach((x, i) => {
      const [more, lat] = i ? AMONG[i - 1] : [0, 0], lands = RIDE.falls + (i ? 0.08 + (i * RIDE.rest) / 7 : 0), k = clamp(t / lands), on = k === 1, spot = ramp.at(s + more, lat + (i && on ? 0.3 * Math.sin(t * 2.6 + i * 1.9) : 0), RADIUS), at = spot.p;
      if (i) at.addScaledVector(UP, 24 * (1 - k * k));
      else if (!on) at.copy(this.from).lerp(ramp.at(RIDE.from, 0, RADIUS).p, k).addScaledVector(UP, RIDE.high * 4 * k * (1 - k));
      if (!i) pos.copy(at);
      const basis = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(spot.right.clone().negate(), spot.up, spot.fwd));
      if (!on) basis.multiply(this.turn.setFromAxisAngle(X, k * Math.PI * 2));
      const was = this.fell[i];
      this.fell[i] = on;
      if (on && !was && t < 2) x.land(17);
      this.pose(i, dt, at, basis, { grounded: on, loose: !on, speed: on ? speed : 24, roll: on ? speed / RADIUS : 0 });
      x.arm(dt, null);
    });
    this.stage.visible = t < 1.2; // (nor its post's shade across the ramp)
    ramp.await(pos.y, ready);
    if (this.phase === 'rides' && pos.y < ramp.sea + 9) this.show('clouds');
  }
  private ran = 0; // s since it let go
  private fell = SKINS.map(() => false);

  /** Out of the clouds, to its place; there the race takes over. */
  private land(dt: number): void {
    const k = clamp(this.since / LANDS.time), { pos, fluffs: [x] } = this;
    pos.lerpVectors(this.from, this.home, k * k);
    this.pose(0, dt, pos, this.rest.clone().multiply(this.turn.setFromAxisAngle(X, -(1 - k) * Math.PI * 2)), { grounded: k === 1, speed: k < 1 ? 30 : 0 });
    x.arm(dt, null);
    if (this.since > LANDS.time + SKINS.length * LANDS.each) this.show('off');
  }

  /** Puts the camera, where the race has already put it: in the end that is its place. */
  film(c: THREE.PerspectiveCamera, dt: number): void {
    const { cam } = this, race = { at: c.position.clone(), q: c.quaternion.clone(), fov: c.fov };
    this.aspect = c.aspect;
    this.camera = c;
    let fov = 50, soft = 4;
    const at = new THREE.Vector3(), to = new THREE.Vector3();
    if (this.phase === 'pick') {
      // (as far back as they need)
      const { rows } = this, wide = (SKINS.length / rows) * GAP + 1.2, tall = 6.4 + (rows - 1) * ROW, tan = Math.tan(THREE.MathUtils.degToRad(20)), far = Math.max(tall / 2 / tan, wide / 2 / tan / c.aspect), mid = BAR[1] - 1.9 - ((rows - 1) * ROW) / 2;
      this.put([0, mid + 0.4, BAR[2] - far], at), this.put([0, mid - 0.4, BAR[2]], to);
      (fov = 40), (soft = 6);
    } else if (this.phase === 'rides' || this.phase === 'clouds') {
      // (from where it was, round to behind the ball)
      const k = smooth(this.ran / 0.85), s = this.metre(this.ran), on = this.ramp.at(s - 8.5, 0, 4.4), to1 = this.ramp.at(s + 7, 0, 1).p;
      at.lerpVectors(cam.left, on.p, k), to.lerpVectors(cam.was, to1, smooth(this.ran / 0.55));
      cam.cut = true;
      fov = 50 + 26 * smooth(this.ran / 2.4);
    } else if (this.phase === 'lands' || this.phase === 'off') {
      const k = this.phase === 'off' ? 1 : clamp(this.since / LANDS.time);
      const behind = (this.glass ? this.home : this.pos).clone().addScaledVector(this.ahead, BEHIND[2]).addScaledVector(UP, BEHIND[1]);
      at.copy(cam.left).lerp(behind, smooth(k * 1.5));
      to.copy(this.pos);
      (fov = race.fov), (soft = 14);
      // (the last bit is the race's own camera)
      const end = smooth((k - 0.55) / 0.45);
      this.move(c, at, to, fov, soft, dt);
      c.position.lerp(race.at, end), c.quaternion.slerp(race.q, end), (c.fov += (race.fov - c.fov) * end);
      return c.updateProjectionMatrix();
    } else {
      // (a narrow window: further back, or the ring would be out of it)
      this.put(EYE, at), this.put(LOOK, to);
      at.addScaledVector(at.clone().sub(to), Math.max(0, 1.62 / c.aspect - 1));
    }
    this.move(c, at, to, fov, soft, dt);
    // (as the race's does: still looking at the same place)
    this.shake *= Math.exp(-7 * dt);
    if (this.shows > 0) (this.shows -= dt), (this.shake = BLOW);
    const j = () => (Math.random() - 0.5) * this.shake * shaken();
    c.position.x += j(), c.position.y += j(), c.position.z += j();
    c.lookAt(cam.to);
    c.updateProjectionMatrix();
  }
  private move(c: THREE.PerspectiveCamera, at: THREE.Vector3, to: THREE.Vector3, fov: number, soft: number, dt: number): void {
    const { cam } = this, k = cam.cut ? 1 : ease(soft, dt);
    cam.cut = false;
    cam.at.lerp(at, k), cam.to.lerp(to, k), (cam.fov += (fov - cam.fov) * k);
    c.position.copy(cam.at);
    c.up.copy(UP);
    c.lookAt(cam.to);
    c.fov = cam.fov;
  }
}

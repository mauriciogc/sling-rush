// The menu: your ball hangs by a hand from a ring, up in a sky of its own; choosing yours, the eight hang from a bar; and to play it lets go, falls on the logo's trail (ramp.ts) and all eight roll down it into the clouds, while luck's course gets ready (loader.ts): they fall out of them onto its start.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Recipe } from '../sim/pieces.ts';
import { RADIUS, type Ball, type Race } from '../sim/race.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { Fluff, type State } from './fluff.ts';
import { tower } from './fort.ts';
import { grip, gripOn, WRIST } from './grip.ts';
import { Picks } from './input.ts';
import type { Tried } from './ground.ts';
import { BALL, cap, GO, Panel, ROAD, SLIDERS, type Choice, type Sheet } from './panel.ts';
import { adjust, BLOW, LEVEL, shaken, SHOWN } from './settings.ts';
import { floating } from './place.ts';
import { lamps, SUN } from './scene.ts';
import { Ramp } from './ramp.ts';
import { NAMES, SKINS, type Skin } from './skin.ts';
import { dressed, keeps, mine, type Mine, paints } from './mine.ts';
import type { Look } from '../net/look.ts';
import { inked, island, painted } from './speed.ts';
import { FORT, Sky, SPEED } from './toon.ts';
import { type Use, Yours } from './yours.ts';

const SKIN_KEY = 'racer.ball'; // which of the eight you are, saved in this browser
const MINE = SKINS.length, ALL = [...SKINS.keys(), MINE]; // the ninth on the bar: the one you paint (mine.ts)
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
const THICK = 0.17; // m, the bar's radius
const PULLED = 0.25; // m its arm draws it out to the right
/** Painting it: m it hangs under the bar and to the left of its hand, m of height the camera sees; how fast it turns round, at most, rad/s; m its hand goes along the bar, off the copper; m the rest get out of the way; and how much thinner the bar gets, or from so close it would be a beam; and how much thicker its arm, to go with that hand as on the ring; s it holds on by none as it changes hands, turning its back (user), and m it drops. */
const PAINT = { under: 1.28, aside: 0.5, tall: 3.15, turns: 5, along: GAP / 2, clear: 5, thin: 0.2, arm: 1.05, swaps: 0.13, drops: 0.16 };
const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const clamp = (x: number) => Math.max(0, Math.min(1, x)), smooth = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x)), ease = (k: number, dt: number) => 1 - Math.exp(-k * dt);
const facing = (d: THREE.Vector3) => { const z = d.clone().normalize(), x = UP.clone().cross(z).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)); };

type Phase = 'off' | 'list' | 'pick' | 'paint' | 'winds' | 'rides' | 'clouds' | 'lands';

export class Menu {
  readonly scene = new THREE.Scene();
  private phase: Phase = 'off';
  private since = 0;
  private time = 0;
  private panel: Panel;
  private skin = 0; // the one the player is
  private wants = 0; // and the one it is looking at
  private worn = [...ALL]; // by character, the last being the spare
  private spare = new Fluff(SKINS[0]); // whoever is left out of the race: only seen on the bar
  private paint: Mine = mine(); // yours, as it is being painted
  private spin = { at: 0, to: 0 }; // rad it has turned round, meanwhile
  private near = 0; // 0..1, how close to being painted it hangs
  private close: THREE.Mesh; // its hand, from close by: the same as on the ring (user)
  private grips: THREE.BufferGeometry[]; // that hand from the front, and the other from behind
  private swap = { behind: false, left: 0, dip: 0 }; // which of them holds it; s left of changing hands, and m it drops meanwhile
  private wrist: THREE.Vector3; // where its arm ends, from the middle of the bar
  private round: HTMLElement; // what it is turned round with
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
  private dips = ALL.map(() => 0);
  private spots = ALL.map(() => new THREE.Vector3());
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
  private plays: (which?: number | Recipe) => void;
  private yours: Yours;
  /** With friends: one more choice, before Ajustes; in a room, what comes up instead of the first choices, which of the eight are taken already, and what is done with the one chosen (`worn`). */
  more: (() => Choice) | null = null;
  room: { opens: (at: number) => void; taken: () => number[]; takes: () => void } | null = null;

  constructor(root: HTMLElement, fluffs: Fluff[], plays: (which?: number | Recipe) => void, tried: (r: Recipe) => Promise<Tried>) {
    this.root = root;
    this.fluffs = fluffs;
    this.plays = plays;
    ({ ring: this.ring, fist: this.fist, held: this.held } = grip(fluffs[0].rubber));
    this.put(HOOP, this.ring.position);
    this.ring.quaternion.copy(facing(this.ahead.clone().negate().addScaledVector(this.right, -0.25)));
    this.level.copy(this.ring.quaternion);
    this.ring.scale.setScalar(SMALL); // (than those of the course: user)
    // (so long that its ends are never seen)
    const bar = mergeGeometries([inked(new THREE.CylinderGeometry(THICK, THICK, 125, 10).rotateZ(Math.PI / 2), 'ivory'), ...Array.from({ length: 23 }, (_, i) => (i - 11) * 2 * GAP).map((x) => inked(new THREE.CylinderGeometry(0.24, 0.24, 0.5, 10).rotateZ(Math.PI / 2).translate(x, 0, 0), 'copper'))]);
    this.bars = [0, 1].map(() => new THREE.Mesh(bar, painted(SPEED.shade)));
    for (const x of this.bars) x.quaternion.copy(facing(this.ahead));
    const { hand, back, wrist } = gripOn(THICK * (1 - PAINT.thin));
    this.wrist = wrist;
    this.grips = [hand, back];
    this.close = new THREE.Mesh(hand, this.spare.rubber);
    this.close.quaternion.copy(facing(this.ahead.clone().negate()));
    this.stage.add(this.ring, this.close, ...this.bars);
    this.scene.add(this.stage, this.ramp.group, this.sky.mesh, ...this.isles());

    root.innerHTML = `<div class="who"></div><div class="mist">${'<i></i>'.repeat(9)}</div><div class="round"><svg viewBox="0 0 240 44"><path d="M4 4L34 1 29 10Q120 42 211 10L206 1 236 4 221 31 216 20Q120 56 24 20L19 31z"/></svg><button tabindex="-1">${cap('G', 'X')}Girar</button></div>`;
    this.panel = new Panel(root);
    this.yours = new Yours(this.panel, tried);
    this.who = root.querySelector('.who')!;
    this.round = root.querySelector('.round')!;
    this.round.querySelector('button')!.onclick = () => this.act('turn');
    // (dragged, it turns round with the finger)
    root.onpointermove = (e) => {
      if (this.phase === 'paint' && e.buttons && !(e.target as Element).closest('button')) this.spin.at = this.spin.to += e.movementX * 0.012;
      const x = this.phase === 'pick' ? this.nearest(e) : null;
      if (x !== null && this.free(x)) this.wants = x;
    };
    root.onclick = (e) => {
      const x = this.phase === 'pick' ? this.nearest(e) : null;
      if (x !== null && this.free(x)) (this.wants = x), this.act('yes');
    };
    this.wear(this.alone);
  }
  /** The one you were last, by yourself: also yours. */
  get alone(): number {
    return mine().on ? MINE : this.own;
  }
  /** Of the eight, the last you were. */
  private get own(): number {
    const saved = Number(localStorage.getItem(SKIN_KEY));
    return SKINS[saved] ? saved : 0;
  }
  /** What the player is, for the room: one of the eight; or how it is painted, and the one most like it. */
  get chosen(): { skin: number; look: Look | null } {
    return this.skin === MINE ? { skin: this.twin, look: this.paint } : { skin: this.skin, look: null };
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
    for (const x of this.hung) x.dye(null), this.scene.add(x.root, x.stretched);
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
  play(which?: number | Recipe): void {
    // (from the balls on the bar, the camera doesn't wait to come down)
    if (this.phase === 'pick' || this.phase === 'paint') this.cam.cut = true;
    for (const x of this.fluffs) x.dye(null);
    this.swing.v = -3.4;
    this.fluffs[0].feel('effort', WINDS + 0.1);
    this.show('winds');
    this.plays(which);
  }
  private show(p: Phase, at = 0): void {
    if (this.phase === 'pick') for (const x of this.hung) x.dye(null);
    // (what wasn't saved is dropped, also if a race of the room takes it out of there)
    if (this.phase === 'paint' && p !== 'paint') (this.paint = mine()), this.repaint();
    this.phase = p;
    this.yours.shuts();
    if (p === 'list') this.room ? this.room.opens(at) : this.list(at);
    else this.panel.close();
    this.since = 0;
    if (p !== 'list') this.root.classList.remove('list');
    for (const x of ['pick', 'paint', 'winds'] as const) this.root.classList.toggle(x, p === x);
    this.root.classList.toggle('clouds', p === 'clouds');
    this.fluffs.forEach((x, i) => (x.root.visible = x.stretched.visible = !i || (p !== 'list' && p !== 'winds')));
    this.spare.root.visible = this.spare.stretched.visible = p === 'pick' || p === 'paint';
    this.bars.forEach((b) => (b.visible = p === 'pick' || p === 'paint'));
    if (p !== 'pick' && p !== 'paint') (this.close.visible = false), (this.near = 0);
  }
  /** The first choices, under the logo; `at` = the one it opens on. */
  list(at = 0): void {
    const more = this.more ? [this.more()] : [];
    this.root.classList.add('list');
    this.panel.open({ at, choices: [{ text: 'Jugar', icon: GO, ...LEVEL, does: () => this.play() }, { text: 'Tu carrera', icon: ROAD, does: () => this.making({ text: 'Jugar', icon: GO, level: LEVEL, takes: (r) => this.play(r), leaves: () => this.list(1) }) }, { text: 'Elegir bola', icon: BALL, does: () => this.picking() }, ...more, { text: 'Ajustes', icon: SLIDERS, does: () => (this.root.classList.remove('list'), adjust(this.panel, () => this.list(3 + more.length), () => (this.shows = SHOWN))) }] });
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
  /** The screen to make a course of your own, and what is done with it. */
  making(use: Use): void {
    this.root.classList.remove('list');
    this.yours.opens(use);
  }
  picking(): void {
    this.wants = this.skin;
    this.show('pick');
  }
  /** The camera goes up to yours, and the panel comes in with what it is painted with. */
  private painting(): void {
    this.paint = mine();
    this.spin = { at: 0, to: 0 };
    this.swap.left = -1;
    this.show('paint');
    this.repaint();
    paints(this.panel, this.paint, {
      changes: () => this.repaint(), // (it stays as they left it, from the front or from behind, and never rolls in here: from so close it made the user dizzy)
      back: () => this.show('pick'),
      keep: () => (keeps({ ...this.paint, on: true }), this.wear(MINE), this.room?.takes(), this.show('list')),
    });
  }
  private repaint(): void {
    const s = this.of(MINE);
    this.hung[this.worn.indexOf(MINE)].dress(s);
    for (const [name, c] of [['body', s.base], ['cheek', s.cheek], ['second', s.second ?? s.base]] as const) this.root.style.setProperty(`--${name}`, `#${c.toString(16).padStart(6, '0')}`);
  }
  private of(skin: number): Skin {
    return SKINS[skin] ?? dressed(this.paint);
  }
  /** All that hang from the bar, by character. */
  private get hung(): Fluff[] {
    return [...this.fluffs, this.spare];
  }
  private free(skin: number): boolean {
    return !this.room?.taken().includes(skin);
  }
  /** Who is which in a race of the room, the player first, and how the painted ones look. */
  dress(skins: number[], looks: (Look | null)[]): void {
    skins.forEach((x, i) => this.fluffs[i].dress(looks[i] ? dressed(looks[i]) : SKINS[x]));
    this.worn = looks[0] ? [MINE, ...skins.slice(1), skins[0]] : [...skins, MINE];
    this.skin = this.worn[0];
  }
  /** Up, down, left, right, yes, no: from the keys, the pad or the pointer. */
  private act(a: string): void {
    if (a === 'start') a = 'yes';
    if (this.phase === 'list') this.panel.act(a);
    else if (this.phase === 'pick') {
      const n = ALL.length, step = a === 'left' ? -1 : a === 'right' ? 1 : this.rows > 1 && (a === 'up' || a === 'down') ? Math.ceil(n / 2) : 0;
      // (past those somebody else is; in two rows, the one above or below, or the next)
      for (let i = 0, next = this.wants; step && i < n; i++) if (this.free((next = (next + (i && Math.abs(step) > 1 ? 1 : step) + n) % n))) { this.wants = next; break; }
      if (a === 'yes' && this.wants === MINE) return this.painting();
      if (a === 'yes') keeps({ ...mine(), on: false });
      if (a === 'yes') this.wear(this.wants), localStorage.setItem(SKIN_KEY, String(this.skin)), this.room?.takes();
      if (a === 'yes' || a === 'no') this.show('list', a === 'no' ? (this.room ? 1 : 2) : 0); // (back on "Elegir bola")
    } else if (this.phase === 'paint') {
      if (a === 'turn') this.spin.to += Math.PI;
      else this.panel.act(a);
    }
  }
  /** The player is that one from now on, null = theirs; whoever was, gets the player's. */
  wear(wants: number | null): void {
    const skin = wants ?? MINE;
    const { worn } = this, swap = (i: number, j: number) => ([worn[i], worn[j]] = [worn[j], worn[i]]);
    swap(0, worn.indexOf(skin));
    // (yours never races against you; and while you are it, the one most like it stays out)
    swap(MINE, worn.indexOf(skin === MINE ? this.twin : MINE));
    this.hung.forEach((x, i) => x.dress(this.of(worn[i])));
    this.skin = skin;
  }
  /** Of the eight, the closest in colour to yours. */
  private get twin(): number {
    const c = new THREE.Color(this.of(MINE).base), x = new THREE.Color(), far = SKINS.map((s) => (x.setHex(s.base), Math.hypot(x.r - c.r, x.g - c.g, x.b - c.b)));
    return far.indexOf(Math.min(...far));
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
    this.hung[i].update(dt, {
      at, heading, roll: 0, speed: 0, rise: 0, aside: 0, grounded: false, crushed: false, loose: true, act: 'roll', by: null, rail: 0, won: false, time: this.time + i * 1.7, size: 1, turbo: { left: 0, waits: false }, bubble: 0,
      clock: { due: 0, left: 0, rate: 1 }, gum: { due: 0, from: null, left: 0, high: 0 }, fuse: 0, room: 1, tight: { side: 1, up: 1 }, ...more });
  }

  /** `ready` = the course is all but there: until then, the ramp goes on and on. */
  update(dt: number, ready = true): void {
    this.time += dt;
    this.since += dt;
    this.picks.pad(true);
    if (this.phase === 'pick' || this.phase === 'paint') this.hang(dt);
    else if (this.phase === 'lands') this.land(dt);
    else if (this.phase === 'rides' || this.phase === 'clouds') this.ride(dt, ready);
    else this.dangle(dt);
    this.fist.visible = this.phase === 'list' || this.phase === 'winds';
    this.held.value = +this.fist.visible;
    if (!this.apart) return;
    this.sky.update(this.time, SPEED, 0);
    for (const { blades, pace } of this.mills) blades.rotation.z = this.time * pace;
    this.sun.target.position.copy(this.phase === 'pick' ? this.spots[3] : this.phase === 'paint' ? this.spots[MINE] : this.pos);
    this.sun.position.copy(this.sun.target.position).add(SUN);
  }

  /** From the ring. */
  private dangle(dt: number): void {
    const { swing, long, pos, hold, look, fluffs: [x] } = this, playing = this.phase === 'winds';
    swing.v += (-9 * (swing.at - HANGS.rest) - (playing ? 0 : 1.1) * swing.v) * dt;
    swing.at += swing.v * dt;
    if (!playing) swing.v += 0.5 * Math.cos(this.time * 3) * dt; // (never quite still)
    long.v += (38 * (HANGS.long + HANGS.more * this.panel.down * +!playing - long.at) - 7 * long.v) * dt;
    long.at += long.v * dt;
    this.ring.quaternion.copy(this.level).multiply(this.turn.setFromAxisAngle(Z, GIVES * swing.v));
    this.fist.updateWorldMatrix(true, false);
    this.fist.localToWorld(hold.copy(WRIST));
    pos.copy(hold).addScaledVector(this.right, Math.sin(swing.at) * long.at).addScaledVector(UP, -Math.cos(swing.at) * long.at).addScaledVector(this.ahead, -0.5);
    // it looks at what you choose, and now and then at you
    const you = playing || this.time % 7 > 5.2, want = you ? this.cam.at.clone() : this.cam.at.clone().lerp(pos, 0.35).addScaledVector(this.right, -3.4).setY(pos.y + 0.8 - this.panel.down * 1.6);
    look.lerp(want.sub(pos).normalize(), ease(8, dt));
    this.pose(0, dt, pos, facing(look).multiply(new THREE.Quaternion().setFromAxisAngle(Z, swing.at * 0.5)), {});
    if (!playing) x.feel(you ? 'win' : 'jump', 0.1);
    x.arm(dt, hold, 1, true);
    // (the trail sets off a little before it lets go)
    if (playing) this.ramp.update(this.time, -20, this.head(this.since - WINDS));
    if (playing && this.since > WINDS) this.from.copy(pos), this.cam.left.copy(this.cam.at), this.cam.was.copy(this.cam.to), this.fell.fill(false), this.show('rides'), x.kick(-12), x.feel('win', RIDE.falls);
  }

  /** m to the right, on its bar, that one hangs. */
  private place(skin: number): number {
    const each = Math.ceil(ALL.length / this.rows), on = skin < each ? each : ALL.length - each;
    return ((skin % each) - (on - 1) / 2) * GAP;
  }
  /** Which way yours goes along it to be painted, and how far: away from the copper. */
  private get along(): number {
    return this.rows > 1 ? -PAINT.along : PAINT.along;
  }
  /** From the bar, or two, the eight of them, and yours. */
  private hang(dt: number): void {
    const { rows, spin } = this, each = Math.ceil(ALL.length / rows), paints = this.phase === 'paint';
    this.near += (+paints - this.near) * ease(7, dt);
    spin.at += Math.max(-PAINT.turns, Math.min(PAINT.turns, ((paints ? spin.to : Math.round(spin.at / Math.PI / 2) * Math.PI * 2) - spin.at) * 7)) * dt;
    this.bars.forEach((b, row) => ((b.visible = row < rows), this.put([BAR[0], BAR[1] - row * ROW, BAR[2]], b.position), b.scale.set(1, 1 - PAINT.thin * this.near, 1 - PAINT.thin * this.near)));
    const { swap } = this, c = Math.cos(spin.at);
    if (swap.behind ? c > 0.15 : c < -0.15) (swap.behind = !swap.behind), (swap.left = PAINT.swaps), (this.close.geometry = this.grips[+swap.behind]);
    swap.left -= dt;
    swap.dip += ((swap.left > 0 ? PAINT.drops : 0) - swap.dip) * ease(16, dt);
    this.close.visible = this.near > 0.5 && swap.left < -0.05; // (once the arm has got there)
    // (somebody took it meanwhile)
    if (!this.free(this.wants)) this.wants = SKINS.map((_, i) => (this.wants + i) % SKINS.length).find((x) => this.free(x))!;
    this.hung.forEach((x, i) => {
      const skin = this.worn[i], near = skin === MINE ? this.near : 0, free = this.free(skin), on = skin === this.wants, row = Math.floor(skin / each), t = this.time;
      this.dips[skin] += ((on ? 1 : 0) - this.dips[skin]) * ease(9, dt);
      const s = Math.sin(t * 1.7 + skin * 0.9) * 0.1, hook = this.put([this.place(skin) + (skin === MINE ? near * this.along : -this.near * PAINT.clear), BAR[1] - row * ROW, BAR[2]]);
      const at = this.spots[skin].copy(hook).addScaledVector(this.right, Math.sin(s) * 2 * (1 - near * 0.6) - PAINT.aside * near).addScaledVector(UP, THREE.MathUtils.lerp(-1.9 - this.dips[skin] * 0.75, -PAINT.under, near) - near * swap.dip).addScaledVector(this.ahead, -this.dips[skin] * THREE.MathUtils.lerp(1.6, 0.45, near));
      this.pose(i, dt, at, facing(this.ahead.clone().negate().addScaledVector(this.right, -s).addScaledVector(UP, on ? 0.05 : -0.1)).multiply(this.turn.setFromAxisAngle(UP, skin === MINE ? spin.at : 0)), {});
      if (skin === MINE) (this.close.material = x.rubber), this.close.position.copy(hook);
      x.dye(free ? null : ASLEEP);
      x.feel(near > 0.5 ? 'jump' : on ? 'win' : free ? 'calm' : 'drowsy', 0.1);
      if (skin === MINE && this.close.visible) hook.add(this.hold.copy(this.wrist).applyQuaternion(this.close.quaternion));
      x.arm(dt, skin === MINE && swap.left > 0 ? null : hook, skin === MINE && swap.behind ? 0 : 1, skin === MINE && this.close.visible, skin === MINE && this.close.visible ? PAINT.arm : 1); // (the one at the right of the screen)
    });
    this.who.textContent = NAMES[this.wants] ?? 'La tuya';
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
      const { rows } = this, wide = Math.ceil(ALL.length / rows) * GAP + 2, tall = 6.4 + (rows - 1) * ROW, tan = Math.tan(THREE.MathUtils.degToRad(20)), far = Math.max(tall / 2 / tan, wide / 2 / tan / c.aspect), mid = BAR[1] - 1.9 - ((rows - 1) * ROW) / 2;
      this.put([0, mid + 0.4, BAR[2] - far], at), this.put([0, mid - 0.4, BAR[2]], to);
      (fov = 40), (soft = 6);
    } else if (this.phase === 'paint') {
      // (in the middle of what the panel leaves, all of it, also in a narrow window)
      const u = Math.min(innerHeight / 100, innerWidth * 0.006), tall = Math.max(PAINT.tall, (2.3 * innerHeight) / (innerWidth - 80 * u)), far = tall / 2 / Math.tan(THREE.MathUtils.degToRad(15)), x = this.place(MINE) + this.along - PAINT.aside + PULLED - ((80 * u) / innerWidth) * (tall / 2) * c.aspect, y = BAR[1] - (this.rows - 1) * ROW - PAINT.under + 0.14;
      this.put([x, y, BAR[2] - far], at), this.put([x, y, BAR[2]], to);
      (fov = 30), (soft = 7);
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
    if (this.phase !== 'paint') return;
    c.updateMatrixWorld();
    to.copy(this.spots[MINE]).addScaledVector(UP, -RADIUS * 1.06).addScaledVector(this.right, PULLED / 2).project(c);
    this.round.style.transform = `translate(${((to.x + 1) / 2) * innerWidth}px, ${((1 - to.y) / 2) * innerHeight}px)`;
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

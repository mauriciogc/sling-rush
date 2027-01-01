// The main loop: fixed physics steps, drawn in between; camera, HUD and the character's reactions.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { Bot } from '../sim/bot.ts';
import { GREAT } from '../sim/cannons.ts';
import { TEST_COURSE } from '../sim/courses.ts';
import { Rivals, RIVALS } from '../sim/rivals.ts';
import { COUNTDOWN, dives, HANG, NO_INPUT, DT, RADIUS, Race, type Ball, type Power, type Input } from '../sim/race.ts';
import { seeded } from '../sim/seed.ts';
import { locate, onTrack, sticks, type Course } from '../sim/track.ts';
import type { Tuning } from '../sim/tuning.ts';
import { railAt } from '../sim/cables.ts';
import { cross, norm, qBasis, scale } from '../sim/vec.ts';
import { Beaches } from './beach.ts';
import { Blasts } from './bomb.ts';
import { Friends } from './friends.ts';
import { Foams } from './foam.ts';
import { Fluff, type Act } from './fluff.ts';
import { Hud } from './hud.ts';
import { AGAIN, GO, OUT, PODIUM, SLIDERS, type Choice } from './panel.ts';
import { Controls, Picks } from './input.ts';
import { Touch } from './touch.ts';
import { adjust, BLOW, LEVEL, points, settings, shaken, SHOWN } from './settings.ts';
import { Loader, placeOf, type Place } from './loader.ts';
import { Menu } from './menu.ts';
import { Scenery } from './scene.ts';
import { portrait } from './portrait.ts';
import { NAMES, SKINS } from './skin.ts';
import { PAINTS } from './toon.ts';
import { Flume } from './flume.ts';
import { armAt } from '../sim/river.ts';
import { stretched } from '../sim/start.ts';
import { pulled } from './upfall.ts';
import { Water } from './water.ts';

const SPINS = 3; // turns whoever is on soap goes round
export const DEFAULT_CAM = { dist: 7, height: 3.2, ahead: 7, turn: 5, fov: 62, fovSpeed: 0.6, shake: 1 };
export const CAM_KEY = 'racer.cam.v5'; // the dev page's, saved in this browser
const BEST_KEY = 'racer.best.v35';
/** The camera down a mountainside: the share of the slope it tips over with, and how much higher it goes (× 2.5 m). */
const WALL_PULL = 0.5; // how far over the camera goes on a wall straight up, 0..1
const WALL_CAM = 0.68; // rad the camera tips toward a wall of water going up
const STEEP_CAM = { tip: 0.62, up: 2 };
/** The camera with a giant: m further back, higher up, and further on it looks. */
const GIANT_CAM = { back: 6, up: 3, ahead: 5 };
const ASIDE = 0.16; // of the window's width, everything to the right with the panel in
const WON_CAM = { back: 5, up: 1.5 }; // in the court past the finish: further off, to see the eight
/** And with a turbo: it leaves it behind for a moment, m, and sees wider, °. */
const TURBO_CAM = { back: 2, wide: 12 };
const SLOW_CAM = { near: 0.8, tight: 4 }; // a clock on you: m closer, and degrees less
/** In the slingshot of the start: the tauter, the closer it looks, °; and as it lets go it is left behind, m, seeing wider, °. */
const SLING_CAM = { tight: 9, back: 3, wide: 4 };
/** Hanging from a rail: the camera goes over it, to see where the rails end and where you land, and to the side you swing out to, or the rail would hide you: m above it and aside; how quickly it goes over
 * to another, and to its other side, 1/s; how far you must swing the other way first, rad; and m before the edge it sets off. */
const HANG_CAM = { over: 2.4, aside: 1.6, turn: 7, cross: 3, swings: 0.25, before: 45 };
const LOADS = 5; // ms of each frame of the menu that go into loading the course
const SUNK = 0.27; // m everyone is drawn deeper in the river than it floats
const AFLOAT = -0.34; // and a giant, besides, this share of how much bigger it is: 1 = standing on the water, 0 = in it up to its middle

const LATE = 0.5; // s it catches up with in one frame, with a friend
const HIDDEN = 100; // ms with no frame, nobody sees the window

export class Game {
  /** None yet in the menu, the first time: it is chosen on the way (loader.ts). */
  race!: Race;
  readonly cam = { ...DEFAULT_CAM };
  autopilot = false;
  /** Dev: marks on the floor for when to grab and let go, and the hidden hooks in sight. */
  hints = false;
  /** Dev: the player is a giant all the time. */
  giant = false;
  /** Dev: the power the player always holds, used or not. */
  always: Power | null = null;
  /** Dev: the power a rival behind the player always holds. */
  against: Power | null = null;
  rivals = RIVALS.length;
  timeScale = 1;
  /** Dev: everyone stands still until the player touches something. */
  held = false;
  /** Dev: where R goes back to, instead of the start. */
  home: (() => void) | null = null;
  /** The rooms' screens and races, if there are any. */
  friends: Friends | null = null;
  menu: Menu | null = null; // none in dev's pages
  private idle = 0; // s spent in the menu: the race's clock stands still, and the sky and the mills don't
  private bot = new Bot(0.8, Math.random);
  private renderer: THREE.WebGLRenderer;
  private camera = new THREE.PerspectiveCamera(62, 1, 0.1, 500);
  private world!: Scenery;
  private water!: Water;
  private flume!: Flume;
  private loader: Loader | null = null; // only with a menu
  private tuning: Tuning;
  private beaches = new Beaches();
  private blasts = new Blasts(1 + RIVALS.length);
  private foams = new Foams(1 + RIVALS.length);
  private hud: Hud;
  readonly controls = new Controls();
  private fluffs = SKINS.slice(0, 1 + RIVALS.length).map((x) => new Fluff(x));
  private roots = this.fluffs.map((x) => x.root);
  private fluff = this.fluffs[0];
  private floats = this.fluffs.map(() => ({ y: 0, v: 0, on: 0 })); // over a flying carpet: m it bobs up and down on the air, m/s, and how much, 0..1
  private lifts = this.fluffs.map(() => 1); // how much each one stands on the floor, flying = 0
  private sinks = this.fluffs.map(() => 0); // 0..1, how far into the river it has settled
  private froms = this.fluffs.map(() => new THREE.Vector3()); // whoever threw gum at each one
  private late = this.fluffs.map(() => 0); // s each one's own time is behind the race's, slowed by clocks and gum
  private minds!: Rivals;
  private seed = 0; // this race's luck
  private acc = 0;
  private last = 0;
  private blind = false; // its frames come from `unseen`
  private paused = false;
  private over = false;
  private result: (() => void) | null = null; // shown a moment after getting there, `ends` s from now
  private ends = 0;
  private picks = new Picks(() => this.hud.panel.on, (a) => a !== 'no' && this.hud.panel.act(a)); // (no: with its other keys, in frame)
  private aside = 0; // how far to the right of the window's middle it all is, to be seen beside the panel: its share of the width
  private taut = 0; // how taut the slingshot has the player, 0..1; and how far behind it left the camera
  private left = 0;
  private partial = false; // started halfway: no record
  private stray = new THREE.Vector3(); // how far off its line the ball is drawn, going into a black hole
  private whirls = new THREE.Vector3();
  private leant = 0; // rad the camera leans over, by a black hole
  private shake = 0;
  private shows = 0; // s left of showing what the setting does
  private boomed = 0; // how many its last bomb has got
  private bestKey = '';
  private best = 0;
  private look = new THREE.Vector3(0, 0, 1);
  private floorUp = new THREE.Vector3(0, 1, 0);
  private at = new THREE.Vector3();
  private pos = new THREE.Vector3();
  private by = new THREE.Vector3();
  private heading = new THREE.Quaternion();
  private hold = new THREE.Vector3();
  private tmp = new THREE.Vector3();
  private quarter = new THREE.Vector3();
  private eye = new THREE.Vector3(); // what the camera follows: the ball; from cannon to cannon, a little behind it, or each stop would jolt it
  private relayed = 0;
  private aim = new THREE.Vector3();
  private hub = new THREE.Vector3(); // the fake hook that has it, and how much the camera looks at that instead
  private hubbed = 0;
  private above = new THREE.Vector3(); // hanging, how far the camera goes from its place to be over the rail; which side of it, -1..1, and which it is going to
  private beside = 1;
  private sways = 1;
  private grown = 0; // how much of a giant the camera has made room for
  private rushed = 0; // how much of a turbo's
  private won = 0; // and of the court past the finish
  private slowed = 0; // and of a clock's
  private wet = 0; // how much the camera is under water
  private raised = 0; // how much higher the camera goes, to see where the plates ahead are off to
  private pull = 0; // how much the camera's up is the floor's (a tube)
  private quat = new THREE.Quaternion();

  static async create(canvas: HTMLCanvasElement, hud: HTMLElement, tuning: Tuning, course: Course | null = TEST_COURSE): Promise<Game> {
    await RAPIER.init();
    return new Game(canvas, hud, tuning, course);
  }
  private hudRoot: HTMLElement;
  private constructor(canvas: HTMLCanvasElement, hud: HTMLElement, tuning: Tuning, course: Course | null) {
    this.tuning = tuning;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.setPixelRatio(points());
    this.hud = new Hud((this.hudRoot = hud));
    this.controls.touch = new Touch(hud, () => !this.over && !this.paused && !this.menu?.on && this.pause(true));
    const size = () => {
      this.renderer.setSize(innerWidth, innerHeight, false);
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
    };
    addEventListener('resize', size);
    addEventListener('blur', () => !this.over && !this.autopilot && !this.menu?.on && !this.paused && !this.together && this.pause(true));
    size();
    if (course) this.enter(placeOf(new Race(course, tuning, 1 + RIVALS.length))), this.warm(this.world.scene);
  }

  /** The shaders of what may come up at any moment. */
  private warm(scene: THREE.Scene): void {
    for (const { group } of [this.beaches, this.blasts, this.foams, this.fluff.balloons, this.fluff.soap, this.fluff.watch, this.fluff.gum, this.fluff.streaks]) this.renderer.compile(group, this.camera, scene);
  }
  /** Races there from now on, on that course; the one it had is let go of. */
  private enter(place: Place): void {
    if (this.race) this.loader?.leave({ race: this.race, world: this.world, water: this.water, flume: this.flume });
    ({ race: this.race, world: this.world, water: this.water, flume: this.flume } = place);
    const { scene } = this.world, { course } = this.race;
    this.world.bodies = this.fluffs.map((x) => x.root);
    scene.add(this.water.group, this.flume.group, this.beaches.group, this.blasts.group, this.foams.group, ...this.fluffs.flatMap((x) => [x.root, x.stretched]));
    for (const { group } of [this.water, this.flume, this.world.rain]) this.renderer.compile(group, this.camera, scene);
    this.fluffs.forEach((x, i) => (x.root.visible = i <= this.rivals));
    this.bestKey = course === TEST_COURSE ? BEST_KEY : `${BEST_KEY}.${course.name}`;
    this.best = Number(localStorage.getItem(this.bestKey)) || 0;
    this.friends?.takes(this.race);
    this.restart();
    this.friends?.begins();
  }

  /** What that ball is called in the notices: the rival, or among friends the ball itself. */
  private named(i: number): string {
    const { skin } = this.fluffs[i];
    return this.together ? skin.name ?? NAMES[SKINS.indexOf(skin)] : RIVALS[i - 1].name;
  }
  /** With a menu, open now. `pick` = the course each time you play: itself, or its seed. */
  withMenu(root: HTMLElement, worker: Worker, pick: () => Course | number): void {
    this.loader = new Loader(worker, this.tuning, 1 + RIVALS.length, this.renderer, this.camera);
    this.menu = new Menu(root, this.fluffs, (which) => this.loader!.ask(which ?? pick()), (recipe) => this.loader!.tried(recipe));
    this.menu.open();
    this.warm(this.menu.scene);
  }
  /** With friends too, in its menu. */
  withFriends(): Friends {
    const menu = this.menu!, toMenu = () => this.toMenu();
    return (this.friends = new Friends({
      menu, toMenu, unseen: () => this.unseen(),
      pictures: (skin) => portrait(this.renderer, skin),
      goes: (which, skins, looks) => { if (!menu.on) toMenu(); menu.dress(skins, looks), menu.play(which); },
      renews: () => { if (this.over && !this.result && this.hud.panel.on) this.ended(true); },
      note: (x) => this.hud.note(x),
      sure: (what, yes, back) => this.hud.sure(what, yes, back),
    }));
  }
  /** In a race of a room: nothing stops it, and it goes by everybody's clock. */
  private get together(): Friends | null {
    return this.friends?.racing ? this.friends : null;
  }
  /** `plays` = and straight on to another course. */
  private toMenu(plays = false): void {
    if (this.race) this.restart(); // (none yet, if it only goes from the friends' room to the menu)
    this.aside = 0;
    this.camera.clearViewOffset();
    this.menu!.open();
    if (plays) this.menu!.play();
  }
  private again(): void {
    this.home ? this.home() : this.restart();
  }
  /** One frame, now: all that can be seen gets built. */
  first(): void {
    this.frame(1 / 60);
  }
  start(): void {
    this.renderer.setAnimationLoop((t) => {
      const dt = Math.min(0.05, (t - this.last) / 1000 || 0);
      this.last = t;
      this.blind = false;
      this.frame(dt);
    });
  }

  /** The rivals' luck, another every race; with the same number they would do the same. */
  private luck(): void {
    this.seed = Math.floor(Math.random() * 2 ** 32);
    this.minds = new Rivals(seeded(this.seed), () => settings.rivals);
  }
  restart(): void {
    this.luck();
    this.race.seed = this.seed;
    this.held = this.partial = false;
    this.race.restart();
    this.over = false;
    this.result = null;
    this.hud.racers(this.fluffs.slice(0, 1 + this.rivals).map((x) => x.skin));
    this.pause(false);
    this.snap();
  }
  setRivals(n: number): void {
    this.rivals = n;
    this.race.setPlayers(1 + n);
    this.fluffs.forEach((x, i) => (x.root.visible = i <= n));
    this.restart();
  }
  /** Who wears what, the player first. */
  dress(skins: number[]): void {
    skins.forEach((x, i) => this.fluffs[i].dress(SKINS[x]));
    this.hud.racers(this.fluffs.slice(0, 1 + this.rivals).map((x) => x.skin));
  }
  /** Dev: start again from a section, or from a metre in it. */
  goTo(section: number, s = this.race.track.sections[section].s): void {
    this.restart();
    this.partial = true;
    this.race.time = 0;
    const b = this.race.balls[0];
    b.checkpoint = section;
    b.place(this.race.track, s + 1, true);
    // the rivals a little ahead, to chase (or behind, if they are to use something on the player)
    this.race.balls.slice(1).forEach((x) => ((x.checkpoint = section), x.place(this.race.track, this.against ? Math.max(4, s - 8) : s + 14)));
    this.snap();
  }
  /** `racing` = only to ask something in the middle of the race: no goes back to it. */
  private pause(on: boolean, at = 0, racing = false): void {
    this.paused = on;
    if (!on) return this.hud.closePanel(), this.controls.hush();
    if (this.together) {
      // (it goes on meanwhile, with nobody at its keys)
      this.paused = false;
      return this.hud.pause([
        { text: 'Continuar', icon: GO, keys: 'Esc', pad: 'B', does: () => this.pause(false) },
        { text: 'Ajustes', icon: SLIDERS, does: () => adjust(this.hud.panel, () => this.pause(true, 1), () => (this.shows = SHOWN)) },
        this.together.out(() => this.pause(true, 2)),
      ], at, 'SIN PAUSA');
    }
    // (what loses the race asks first)
    const asks = (what: string, yes: string, c: Choice, i: number): Choice => ({ ...c, does: () => this.hud.sure(what, { ...c, text: yes }, () => this.pause(!racing, i)) });
    this.hud.pause([
      { text: 'Continuar', icon: GO, keys: 'Esc', pad: 'B', does: () => this.pause(false) },
      asks('Vas a empezar de nuevo.', 'Sí, reiniciar', { text: 'Reiniciar', icon: AGAIN, keys: 'R', pad: 'Y', does: () => this.again() }, 1),
      { text: 'Ajustes', icon: SLIDERS, does: () => adjust(this.hud.panel, () => this.pause(true, 2), () => (this.shows = SHOWN)) },
      ...(this.menu ? [asks('Vas a dejar esta carrera.', 'Sí, ir al menú', { text: 'Ir al menú', icon: OUT, keys: 'M', does: () => this.toMenu() }, 3)] : []),
    ], at);
  }
  /** Camera straight behind, no glide. */
  private snap(): void {
    const f = this.race.track.samples[this.race.balls[0].s];
    this.look.copy(f.fwd);
    this.floorUp.copy(f.up);
    this.hubbed = 0;
  }

  private frame(dt: number): void {
    let input = this.controls.read();
    const { menu, loader } = this;
    this.hudRoot.hidden = !!menu?.on;
    if (this.renderer.getPixelRatio() !== points()) this.renderer.setPixelRatio(points());
    if (menu?.on) {
      this.controls.forget();
      this.idle += dt;
      if (menu.apart) {
        menu.update(dt, this.friends ? this.friends.near(loader!.near) : loader!.near);
        // (among the clouds nobody sees a frame come late)
        loader!.go(menu.clouded ? 24 : LOADS, menu.clouded);
        if (!menu.waits || !loader!.place) return menu.film(this.camera, dt), this.renderer.render(menu.scene, this.camera);
        this.enter(loader!.place);
        loader!.place = null;
        menu.arrive(this.race);
      }
      this.draw(dt, 1);
      if (!menu.on) (this.acc = 0), this.friends?.landed();
      return;
    }
    loader?.go(1);
    const race = this.race, ball = race.balls[0];
    const { panel } = this.hud, held = panel.on;
    this.picks.pad(held);
    if (this.result && (this.ends -= dt) < 0) this.result(), (this.result = null);
    if (panel.on) {
      const no = this.controls.took('no'), out = this.controls.took('pause');
      if (this.controls.took('restart')) panel.press('R');
      else if (this.controls.took('menu')) panel.press('M');
      else if ((no || out) && !panel.act('no')) !this.over ? this.pause(false) : no && panel.press('M');
    } else if (this.together) this.controls.took('restart'), this.controls.took('pause') && !this.over && this.pause(true);
    else if (this.controls.took('restart')) this.over ? this.again() : (this.pause(true, 0, true), panel.press('R'));
    else if (this.controls.took('pause') && !this.over) this.pause(true);
    if (menu?.on) return;
    if (this.controls.took('back') && !this.paused && !this.over && race.time > 0) ball.respawn(race.track), this.snap();

    if (this.together && panel.on && !this.over) input = NO_INPUT;
    if (settings.flight === 'up' && !dives(race.track, ball.s)) input.lift *= -1; // (falling, up is up already)
    if (input.throttle || input.steer || input.jump || input.grab || input.use || this.autopilot) this.held = false;
    if (!this.paused && !this.held && (!held || this.over || this.together)) { // (not yet, the frame it is let go on)
      // (with a friend it goes by the clock, not by the frames: late ones are caught up with)
      this.acc = this.together ? Math.max(0, Math.min(LATE, this.together.time(-COUNTDOWN) - race.time)) : this.acc + dt * this.timeScale;
      this.steps(input);
    }
    this.draw(dt, this.acc / DT);
  }
  /** With friends, a window nobody sees gets no frames, and its ball has to go on: the race only, undrawn; and on the way there, all of it, or the rest would wait for it. */
  unseen(): void {
    const now = performance.now(), late = now - this.last;
    if (late < HIDDEN && (late < 16 || !this.blind)) return;
    if (this.friends!.going) return (this.blind = true), (this.last = now), this.frame(Math.min(0.05, late / 1000));
    if (late < HIDDEN || !this.together || this.menu?.on) return;
    this.acc = Math.max(0, Math.min(LATE, this.together.time(-COUNTDOWN) - this.race.time));
    this.steps(this.controls.read());
  }
  /** All the race has to go on by now. */
  private steps(input: Input): void {
    const race = this.race, ball = race.balls[0];
    while (this.acc >= DT) {
      this.acc -= DT;
      if (this.giant && !ball.bouncing && !ball.whirl && !ball.loaded) ball.giant ? (ball.giant = race.tuning.giantTime) : ball.grow(race);
      if (this.always && !ball.giant && !ball.turbo && !ball.bubble && !ball.fuse && ball.finished < 0) ball.power = this.always;
      const foe = this.against ? race.balls.find((b) => b !== ball && b.body.isEnabled() && b.s < ball.s) : null;
      if (foe && !foe.armed) foe.power = this.against;
      const mine = this.autopilot ? this.bot.think(race, ball) : input;
      race.step(this.together ? this.together.moves(mine) : this.minds.inputs(race, mine));
      this.react();
      this.water.update(race, race.time, DT);
      this.flume.update(race, race.time, DT);
      this.world.step(race, DT);
      this.together?.stepped();
    }
  }

  private react(): void {
    this.race.balls.forEach((b, i) => {
      const x = this.fluffs[i];
      for (const e of b.events) {
        if (e.kind === 'jump') x.leap();
        if (e.kind === 'land') x.land(e.force);
        if (e.kind === 'splash') x.kick(Math.min(9, e.force * 0.4)), e.force > 14 && x.feel('fright');
        if (e.kind === 'hit') x.kick(4 + e.force * 6), x.feel('hurt');
        if (e.kind === 'grab') x.kick(-4);
        if (e.kind === 'rail') x.kick(-6);
        if (e.kind === 'fling') x.kick(-13 * e.force);
        if (e.kind === 'whip') x.feel('fright');
        if (e.kind === 'gate') x.kick(-10);
        if (e.kind === 'ring' || e.kind === 'current') x.kick(-9);
        if (e.kind === 'rug') x.kick(7), (this.floats[i].v -= Math.min(9, 4 + e.force));
        if (e.kind === 'loft') x.kick(-12);
        if (e.kind === 'gust') x.kick(8);
        if (e.kind === 'link') x.kick(-3 - Math.min(7, b.chain) * 1.2);
        if (e.kind === 'paint') x.kick(6);
        if (e.kind === 'swoop') x.kick(-8 - e.force);
        if (e.kind === 'tug') x.kick(3 + 2 * e.force), b.seated?.def.kind === 'globe' ? x.feel(e.force > 2 ? 'fright' : 'win', 1.1) : x.feel('effort', 1.1);
        if (e.kind === 'thrown') x.kick(-14), x.feel('fright');
        if (e.kind === 'grabbed') x.kick(-5);
        if (e.kind === 'fall') x.kick(12), x.feel('fright');
        if (e.kind === 'capsule') x.kick(-9);
        if (e.kind === 'grow') x.kick(-13), x.feel('win', 1.2);
        if (e.kind === 'shrink') x.kick(9);
        if (e.kind === 'plough') x.kick(1.6);
        if (e.kind === 'throw') x.kick(-8), x.feel('win', 0.8);
        if (e.kind === 'bonk') x.feel('win', 1);
        if (e.kind === 'turbo') x.kick(-15);
        if (e.kind === 'bubble') x.kick(-7), x.feel('win', 1);
        if (e.kind === 'burst') x.kick(-6), x.feel('fright', 0.7), x.soap.burst();
        if (e.kind === 'spent') x.kick(5);
        if (e.kind === 'clock') x.kick(-8), x.feel('win', 1);
        if (e.kind === 'warned') x.kick(-6), x.feel('fright', this.race.tuning.clockWarn);
        if (e.kind === 'slowed') x.kick(14);
        if (e.kind === 'released') x.kick(-13), x.feel('win', 0.7);
        if (e.kind === 'gum') x.kick(-8), x.feel('win', 0.8);
        if (e.kind === 'aimed') x.kick(-6), x.feel('fright', this.race.tuning.gumWarn);
        if (e.kind === 'gummed') x.kick(10);
        if (e.kind === 'peel') x.kick(-8), e.force === 0 && x.feel('win', 0.7);
        if (e.kind === 'lit') x.kick(9), x.feel('fright', this.race.tuning.bombWarn);
        if (e.kind === 'fizz') x.kick(-5), x.feel('fright', this.race.tuning.bombWarn);
        if (e.kind === 'boom') x.blast(), x.kick(12), x.feel('win', 1);
        if (e.kind === 'rocked') x.kick(9), x.feel('fright');
        if (e.kind === 'soap') x.kick(-14), x.feel('win', 1), this.foams.leaves(i, this.race.time);
        if (e.kind === 'skid') x.kick(-12);
        if (e.kind === 'grip') x.kick(13), x.feel('dazed', 0.7);
        if (e.kind === 'squash') x.kick(4), x.feel('win', 0.8);
      }
    });
    const ball = this.race.balls[0];
    // (the floor shakes where a great bouncing ball comes down, the nearer the more)
    for (const x of this.race.bouncers) if (x.landed === 0) this.shake = Math.max(this.shake, 0.3 * (1 - Math.abs(x.s - ball.s) / 60));
    // (and with a bomb that goes off)
    for (const x of this.race.blasts) if (x.age <= DT * 1.5) this.shake = Math.max(this.shake, 0.5 * (1 - Math.abs(x.s - ball.s) / 60));
    // (and where a ball of the ramparts does)
    for (const x of this.race.near(ball.s)) if (x.def.kind === 'salvo' && x.s > ball.s - 5) for (const { since } of x.shells(this.race.time)) if (since >= 0 && since < DT) this.shake = Math.max(this.shake, 0.22 * (1 - Math.abs(x.s - ball.s) / 70));
    if (ball.charge) this.shake = Math.max(this.shake, Math.min(0.2, 0.04 + ball.charge * 0.1)); // it tightens
    for (const e of ball.events) {
      if (e.kind === 'whip') this.hud.note('¡Latigazo!'), (this.shake = 0.25 * e.force);
      if (e.kind === 'gate') (this.shake = Math.max(this.shake, 0.2 * e.force)), e.force === 1 && this.hud.note('¡Todos los arcos!');
      if (e.kind === 'ring' || e.kind === 'current') this.shake = Math.max(this.shake, 0.12 * e.force);
      if (e.kind === 'gust') this.shake = Math.max(this.shake, 0.28);
      if (e.kind === 'link' && ball.chain > 1) (this.shake = Math.max(this.shake, Math.min(0.22, ball.chain * 0.03))), this.hud.note(e.force === 1 ? '¡Cadena completa!' : `Turbo ×${ball.chain}`);
      if (e.kind === 'swoop') this.hud.note(e.force > 1 ? `¡Buena caída! ×${e.force}` : '¡Buena caída!');
      if (e.kind === 'land') this.shake = Math.max(this.shake, Math.min(0.35, e.force * 0.015));
      if (e.kind === 'splash') this.shake = Math.max(this.shake, Math.min(0.4, e.force * 0.011));
      if (e.kind === 'hit') this.shake = Math.max(this.shake, 0.15 + e.force * 0.4);
      if (e.kind === 'tug') this.shake = Math.max(this.shake, 0.07 * e.force);
      if (e.kind === 'stopped') this.hud.note('¡Se acabó el riel!');
      if (e.kind === 'thrown') this.shake = 0.5;
      if (e.kind === 'grow') this.hud.note('¡Gigante!'), (this.shake = 0.35);
      if (e.kind === 'plough') this.shake = Math.max(this.shake, 0.16);
      if (e.kind === 'squash') this.hud.note('¡Aplastado!'), (this.shake = Math.max(this.shake, 0.3));
      if (e.kind === 'capsule') this.hud.deal(ball.power!);
      if (e.kind === 'throw') this.hud.note('¡Ahí va!');
      if (e.kind === 'turbo') this.hud.note('¡A todo globo!'), (this.shake = 0.4);
      if (e.kind === 'bubble') this.hud.note('¡Burbuja!');
      if (e.kind === 'burst') this.hud.note('¡Te salvó la burbuja!'), (this.shake = Math.max(this.shake, 0.28));
      if (e.kind === 'clock') this.hud.note(e.force > 1 ? `¡Reloj para ${e.force}!` : '¡Reloj para uno!');
      if (e.kind === 'warned') this.hud.note(`¡${this.named(e.force)} te echó el reloj!`);
      if (e.kind === 'slowed') this.hud.note('¡Más despaaacio!'), (this.shake = Math.max(this.shake, 0.4));
      if (e.kind === 'gum') this.hud.note(`¡Chicle para ${this.named(e.force)}!`);
      if (e.kind === 'aimed') this.hud.note(`¡${this.named(e.force)} te lanzó un chicle!`);
      if (e.kind === 'gummed') this.hud.note('¡Pegado!'), (this.shake = Math.max(this.shake, 0.25));
      if (e.kind === 'peel') this.shake = Math.max(this.shake, 0.12);
      if (e.kind === 'fizz') this.hud.note(`¡${this.named(e.force)} va a estallar!`);
      if (e.kind === 'boom') this.hud.note('¡Bum!'), (this.boomed = 0);
      if (e.kind === 'blasted') this.hud.note(++this.boomed > 1 ? `¡Bum! ×${this.boomed}` : `¡Bum a ${this.named(e.force)}!`);
      if (e.kind === 'soap') this.hud.note('¡Jabón al piso!'), (this.shake = Math.max(this.shake, 0.2));
      if (e.kind === 'skid') this.hud.note('¡Te patinas!'), (this.shake = Math.max(this.shake, 0.2));
      if (e.kind === 'slid' && e.force) this.hud.note(`¡Se patinó ${this.named(e.force)}!`);
      if (e.kind === 'nope') this.hud.nope();
      if (e.kind === 'bonk') this.hud.note(`¡Le cayó a ${this.named(e.force)}!`);
      if (e.kind === 'tricked') this.hud.note('¡Era de mentiras!'), (this.shake = 0.3);
      if (e.kind === 'grabbed') this.hud.note('¡Te agarraron! Brinca');
      if (e.kind === 'free') this.hud.note('¡Zafado!');
      if (e.kind === 'fall') this.hud.note('¡De rebote!'), (this.shake = 0.5);
      if (e.kind === 'finish') this.finish(ball.finished, ball.falls);
    }
  }
  private finish(time: number, falls: number): void {
    this.hud.note('');
    this.over = true;
    const was = this.best, record = !this.autopilot && !this.partial && !this.together && (!this.best || time < this.best);
    if (record) localStorage.setItem(this.bestKey, String((this.best = time)));
    this.ends = 0.7;
    // (the place, only then: a friend's time takes a moment to get here)
    this.was = was;
    this.result = () => this.ended();
  }
  private was = 0; // the record there was, before this race
  /** The result's panel; `again` = the one there is, changed. */
  private ended(again = false): void {
    const { finished: time, falls } = this.race.balls[0], place = this.rivals ? this.race.placeOf(0) : 0;
    if (this.together) {
      const { say, choices } = this.together.end(() => this.ended());
      return this.hud.result(place, time, 0, falls, choices, say, again);
    }
    this.hud.result(place, time, this.was, falls, [
      ...(this.menu ? [{ text: 'Otra pista', icon: GO, does: () => this.toMenu(true) }] : []),
      { text: 'Repetir esta', icon: AGAIN, keys: 'R', pad: 'Y', does: () => this.again() },
      { text: 'Rivales', icon: PODIUM, ...LEVEL, does: () => this.hud.panel.act('right') },
      ...(this.menu ? [{ text: 'Ir al menú', icon: OUT, keys: 'M', pad: 'B', does: () => this.toMenu() }] : []),
    ]);
  }

  /** About to end, a giant throbs, ever faster. */
  private fades(b: Ball): number {
    const left = b.giant;
    return left > 0 && left < 1.2 ? 1 - 0.07 * (0.5 - 0.5 * Math.cos((1.2 - left) ** 1.5 * 22)) : 1;
  }
  /** Places a character between two physics steps; returns its speed. */
  private pose(b: Ball, i: number, dt: number, k: number): number {
    const { race, tmp, quat, heading } = this, x = this.fluffs[i], f = b.frame, v = b.body.linvel();
    if (!x.root.visible) return 0;
    const speed = Math.hypot(v.x, v.y, v.z), step = this.paused ? 0 : dt * this.timeScale;
    this.at.copy(b.prev).lerp(tmp.copy(b.body.translation()), k);
    heading.copy(qBasis(scale(f.right, -1), f.up, f.fwd));
    const side = v.x * f.right.x + v.y * f.right.y + v.z * f.right.z;
    if (b.wire) { // (hanging, its head toward the rail)
      const { up } = b.wire, left = norm(cross(up, f.fwd));
      heading.copy(qBasis(left, up, cross(left, up)));
    } else if (speed > 2) heading.multiply(quat.setFromAxisAngle(tmp.set(0, 1, 0), -Math.max(-0.7, Math.min(0.7, (side / speed) * 1.2))));
    // afloat they rock with the water, and off a rock they go round and round
    if (b.spun > 0) heading.multiply(quat.setFromAxisAngle(tmp.set(0, 1, 0), (1 - Math.min(1, b.spun / 0.8)) ** 0.7 * Math.PI * 4));
    // (on soap, round and round, fast at first, teetering)
    if (b.skid > 0) {
      const k = Math.min(1, 1 - b.skid / race.tuning.soapSpin);
      heading.multiply(quat.setFromAxisAngle(tmp.set(0, 1, 0), (b.slot % 2 ? 1 : -1) * SPINS * 2 * Math.PI * (1 - (1 - k) ** 1.6))).multiply(quat.setFromAxisAngle(tmp.set(0, 0, 1), 0.4 * Math.sin(k * 26) * (1 - 0.5 * k)));
    }
    if (b.afloat) heading.multiply(quat.setFromAxisAngle(tmp.set(1, 0, 0.6).normalize(), Math.sin(race.time * 5 + i * 1.7) * 0.16));
    // flying it leans into the turn, and points where it climbs or dives
    if (b.flight) heading.multiply(quat.setFromAxisAngle(tmp.set(1, 0, 0), -b.flight.up * 0.022)).multiply(quat.setFromAxisAngle(tmp.set(0, 0, 1), b.flight.side * 0.03));
    if (b.rug >= 0) heading.multiply(quat.setFromAxisAngle(tmp.set(0, 0, 1), Math.max(-0.6, Math.min(0.6, side * 0.035))));
    // before the start they look at you, then turn round; and once they get there
    if (b.finished >= 0) heading.multiply(quat.setFromAxisAngle(tmp.set(0, 1, 0), Math.PI * Math.min(1, (race.time - b.finished) / 0.5)));
    if (race.time < -0.9) heading.multiply(quat.setFromAxisAngle(tmp.set(0, 1, 0), Math.PI * 0.86 * Math.min(1, (-0.9 - race.time) / 0.35)));
    // (what rolls is always the small ball: a giant is drawn round it, standing on the same floor)
    // (and in the water, sunk a little)
    this.lifts[i] += ((b.floats ? 0 : b.afloat ? AFLOAT : 1) - this.lifts[i]) * (1 - Math.exp(-8 * step));
    this.sinks[i] += ((b.afloat ? 1 : 0) - this.sinks[i]) * (1 - Math.exp(-8 * step));
    this.at.addScaledVector(tmp.copy(f.up), (b.size - 1) * RADIUS * this.lifts[i] - SUNK * this.sinks[i]);
    const air = this.floats[i];
    air.on += ((b.rug >= 0 ? 1 : 0) - air.on) * (1 - Math.exp(-6 * step));
    for (let n = Math.ceil(step / 0.01), h = step / n, j = 0; j < n; j++) (air.v += (-90 * air.y - 9 * air.v) * h), (air.y += air.v * h);
    this.at.addScaledVector(f.up as THREE.Vector3, air.y + air.on * 0.22 * Math.sin(race.time * 3.4 + i * 1.9));
    if (this.menu?.on) this.at.y += this.menu.over(i);
    // (into a black hole: round and round, its head pulled ahead; up a wall of water, drawn out like a drop)
    const { hole } = this.world.sides, here = race.track.samples[b.s], along = b.s + tmp.copy(this.at).sub(here.p as THREE.Vector3).dot(here.fwd as THREE.Vector3), climbs = !!b.flight?.climbs, spins = hole && here.suck ? this.world.sides.swirl(along) : here.rise ? pulled(race.track.samples, along) : null;
    if (!i) this.stray.set(0, 0, 0);
    if (spins) {
      const a = spins.turn, stray = this.whirls.set(0, 0, 0);
      stray.addScaledVector(f.right as THREE.Vector3, Math.sin(a) * spins.out).addScaledVector(f.up as THREE.Vector3, Math.cos(a) * spins.out).addScaledVector(f.fwd as THREE.Vector3, spins.ahead);
      heading.multiply(quat.setFromAxisAngle(tmp.set(0, 0, 1), a));
      this.at.add(stray);
      if (!i) this.stray.copy(stray);
    }
    x.dye(b.color < 0 ? null : PAINTS[b.color]);
    if (b.whirl || b.windy || b.loaded || b.skid > 0) x.feel('fright', 0.3);
    const act: Act = b.afloat ? 'swim' : b.flight?.wet ? 'dive' : b.flight ? (f.fwd.y < -0.6 ? 'fall' : 'fly') : b.wire && !b.wire.hop ? 'hang' : b.puffed ? 'flap' : b.turbo && !b.waits ? 'jet' : b.lofted && b.rug < 0 ? 'flap' : b.rug >= 0 ? (b.windy ? 'flap' : 'surf') : b.bubble ? 'soap' : b.skid > 0 ? 'flap' : 'roll', by = race.balls.find((o) => race.balls[o.prey] === b), w = b.body.angvel();
    this.late[i] += step * (1 - b.rate);
    x.update(step * b.rate, {
      at: this.at, heading, speed, act, roll: b.rug >= 0 ? 0 : Math.hypot(w.x, w.y, w.z), rise: v.x * f.up.x + v.y * f.up.y + v.z * f.up.z, aside: b.flight?.side ?? (b.rug >= 0 || b.turbo ? side : 0), grounded: b.grounded, crushed: b.flat > 0, loose: !b.soar && !b.whirl && !b.loaded && !b.bouncing,
      by: by ? this.by.copy(by.body.translation()) : null, rail: b.wire ? Math.min(b.wire.far, HANG.arm + (b.size - 1) * RADIUS + 0.1) : 0, won: b.finished >= 0, time: race.time + this.idle + i - this.late[i], size: b.size * this.fades(b), tight: b.tight, thread: spins && { ...spins, f }, turbo: { left: b.turbo / race.tuning.turboTime, waits: b.waits }, bubble: b.bubble, clock: { due: b.due / race.tuning.clockWarn, left: b.slow, rate: b.rate },
      gum: { due: b.gumDue / race.tuning.gumWarn, from: b.gumDue > 0 && race.balls[b.gummer] ? this.froms[i].copy(race.balls[b.gummer].body.translation()) : null, left: b.gum / race.tuning.gumJumps, high: b.afloat || b.floats || b.bouncing || b.whirl || b.loaded || b.soar || (!b.grounded && b.height < 0) ? 9 : b.grounded ? 0 : b.height },
      fuse: b.fuse / race.tuning.bombWarn,
      room: i ? Math.max(0, Math.min(1, (this.at.distanceTo(this.camera.position) - 5) / 7)) : 1,
    });
    x.splashes((at, strong) => {
      if (b.afloat || climbs) this.water.kick(at, v, f.up, strong);
      else if (b.flight?.wet) this.flume.puff(at, v, 3 + Math.round(5 * strong), 2 + 2 * strong);
    });
    x.arm(step, b.hook >= 0 ? this.hold.copy(this.world.hold(b.hook) ?? race.track.hooks[b.hook].p) : b.prey >= 0 ? this.hold.copy(spins ? this.fluffs[b.prey].root.position : race.balls[b.prey].body.translation()) : null);
    return speed;
  }

  private draw(dt: number, k: number): void {
    const { race, cam, pos, look, tmp, quarter } = this, ball = race.balls[0], f = ball.frame;
    const menu = this.menu?.on ? this.menu : null;
    race.balls.forEach((b, i) => {
      if (i) this.pose(b, i, dt, k);
    });
    const speed = menu ? 0 : this.pose(ball, 0, dt, k);
    if (menu) menu.update(dt), pos.copy(ball.body.translation());
    else pos.copy(this.fluff.root.position).sub(this.stray);
    // (going round a fake hook it stays on the hook, a little further back, or you'd get dizzy)
    if (ball.whirl) this.hub.copy(race.track.hooks[ball.hook].p);
    this.hubbed += ((ball.whirl ? 1 : 0) - this.hubbed) * (1 - Math.exp(-9 * (this.paused ? 0 : dt * this.timeScale)));
    pos.lerp(this.hub, this.hubbed);

    // looks down the course a little ahead of the ball
    const ahead = race.track.samples[Math.min(race.track.length - 1, ball.s + 8)];
    const soft = 1 - Math.exp(-cam.turn * (this.paused ? 0 : dt * this.timeScale));
    // (thrown, first where it flies: the course there may run the other way; thrown back, it keeps looking on, at what it leaves behind)
    // (from cannon to cannon it looks steadily down the course: turning to each shot and back was dizzying)
    const held = ball.loaded?.trap.def, relay = !!ball.bouncing?.into || (held?.kind === 'cannon' && !!held.up);
    const fly = !relay && ball.bouncing?.thrown && !ball.bouncing.back && ball.bouncing.t < ball.bouncing.time * 0.55 ? ball.bouncing : null;
    // (in the great cannon, along its barrel; and out of it, where it goes and, more and more, where it comes down)
    const gun = ball.loaded?.trap.def.kind === 'cannon' && ball.loaded.trap.def.great, far = ball.bouncing?.aims && ball.bouncing;
    const step = this.paused ? 0 : dt * this.timeScale;
    this.relayed += ((relay ? 1 : 0) - this.relayed) * (1 - Math.exp(-4 * step));
    this.eye.lerp(pos, this.relayed < 0.01 ? 1 : 1 - Math.exp(-12 * step));
    if (this.eye.distanceTo(pos) > 25) this.eye.copy(pos);
    const aim = this.aim.copy(pos).lerp(this.eye, this.relayed);
    if (gun) tmp.copy(ahead.fwd).multiplyScalar(Math.cos(GREAT.pitch)).addScaledVector(ahead.up as THREE.Vector3, Math.sin(GREAT.pitch));
    else if (far) {
      const k = far.t / far.time;
      quarter.copy(far.to as THREE.Vector3).sub(pos).normalize();
      tmp.copy(ball.body.linvel() as THREE.Vector3).normalize().lerp(quarter, Math.min(0.75, k * 2)), tmp.normalize();
      if (k > 0.9) tmp.copy(ahead.fwd);
    } else if (fly) tmp.set(fly.to.x - fly.from.x, (fly.to.y - fly.from.y) * 0.5, fly.to.z - fly.from.z).normalize();
    else tmp.copy(ahead.fwd);
    // (down a mountainside it doesn't tip over all the way with the floor, or it wouldn't look steep)
    if (ahead.rush > 1 && !fly) (tmp.y *= STEEP_CAM.tip), tmp.normalize();
    // (up a wall of water it looks at the wall, not along it, or it would seem a flat road: from below, seeing how high it goes)
    if (ahead.rise && ahead.deep && !fly) tmp.multiplyScalar(Math.cos(WALL_CAM * ahead.rise)).addScaledVector(ahead.up as THREE.Vector3, -Math.sin(WALL_CAM * ahead.rise));
    look.lerp(tmp, soft).normalize();
    // (a deep U: half over with you, or on a wall straight up the camera would be behind it; and shot across, turning on the way)
    const deep = race.near(ball.s).some((x) => x.def.kind === 'fan' && !!x.def.wall), wall = deep ? locate(race.track.samples[ball.s], pos) : null;
    // (thrown across a tube up turns over: a push so it doesn't pass through nothing)
    if (this.floorUp.dot(tmp.copy((wall ?? f).up)) < -0.8) this.floorUp.addScaledVector(quarter.copy(f.right), 0.3).normalize();
    this.floorUp.lerp(tmp, soft).normalize();
    this.pull += (Math.max(f.pull, wall ? WALL_PULL * Math.min(1, Math.abs(wall.lat * race.track.samples[ball.s].curl)) : 0) - this.pull) * soft;
    // (and over a flying carpet, to see it wind; over a sweeper's leaves, and on a pipe or a corkscrew, to see where the floor goes; flying, a little lower)
    const over = ball.rug >= 0 || f.pull === 1 && sticks(race.track.samples[ball.s]) || race.near(ball.s).some((x) => (x.def.kind === 'sweeper' && ball.s - x.s < x.def.arm + 8 && x.s - ball.s < x.def.arm + 12) || x.def.kind === 'plate' && x.s > ball.s && x.s - ball.s < 60 && x.above(ball.body.translation()) > -1);
    this.raised += ((far ? 2.4 : (over || ball.loaded) && !gun && !relay ? 1 : ahead.rush > 1 ? STEEP_CAM.up : ball.flight ? -0.4 : 0) - this.raised) * soft * 0.6;
    const camUp = quarter.set(0, 1, 0).lerp(this.floorUp, this.pull).normalize();

    this.shake *= Math.exp(-7 * dt);
    if (this.shows > 0) (this.shows -= dt), (this.shake = BLOW);
    this.grown += ((ball.size - 1) / 4 - this.grown) * (1 - Math.exp(-6 * (this.paused ? 0 : dt * this.timeScale)));
    this.rushed += ((ball.turbo && !ball.waits ? 1 : 0) - this.rushed) * (1 - Math.exp(-(ball.turbo ? 9 : 2.5) * (this.paused ? 0 : dt * this.timeScale)));
    const sling = ball.seated?.def.kind === 'sling' ? stretched(ball.seated.def, race.time) : null, goes = !!sling?.gone || (ball.seated?.def.kind === 'globe' && race.time > 0.15);
    this.taut += ((sling && !sling.gone ? sling.taut : 0) - this.taut) * (1 - Math.exp(-(sling?.gone ? 30 : 9) * step));
    this.left += ((goes ? 1 : 0) - this.left) * (1 - Math.exp(-(goes ? 9 : 1.8) * step));
    this.slowed += ((ball.slow > 0 ? 1 : 0) - this.slowed) * (1 - Math.exp(-(ball.slow > 0 ? 7 : 3) * (this.paused ? 0 : dt * this.timeScale)));
    this.won += ((ball.finished >= 0 && race.track.court ? 1 : 0) - this.won) * (1 - Math.exp(-(ball.finished >= 0 ? 2 : 12) * step));
    this.world.further = GIANT_CAM.back * this.grown;
    const c = this.camera, j = () => (Math.random() - 0.5) * this.shake * cam.shake * shaken();
    c.position.copy(aim).addScaledVector(look, -cam.dist - 4 * this.hubbed - TURBO_CAM.back * this.rushed - SLING_CAM.back * this.left + SLOW_CAM.near * this.slowed - GIANT_CAM.back * this.grown - WON_CAM.back * this.won).addScaledVector(camUp, cam.height + WON_CAM.up * this.won + 2.5 * this.raised + GIANT_CAM.up * this.grown).add(tmp.set(j(), j(), j()));
    // (hanging, over its rail, wherever that goes)
    const { wire } = ball, own = wire && race.track.cables[wire.n], behind = own && railAt(race.track, own, Math.max(own.s0, ball.s - cam.dist));
    if (wire && Math.abs(wire.swing) > HANG_CAM.swings) this.sways = Math.sign(wire.swing);
    this.beside += (this.sways - this.beside) * (1 - Math.exp(-HANG_CAM.cross * step));
    tmp.set(0, 0, 0);
    if (behind) tmp.copy(behind as THREE.Vector3).addScaledVector(camUp, HANG_CAM.over + GIANT_CAM.up * 0.5 * this.grown).addScaledVector(f.right as THREE.Vector3, HANG_CAM.aside * (1 + this.grown) * this.beside).sub(c.position), tmp.addScaledVector(look, -tmp.dot(look));
    // (and on its way there from the edge of the road, or the rail it is about to take would come between)
    else if (!f.gap && race.track.samples[Math.min(race.track.length - 1, ball.s + HANG_CAM.before)].hung) tmp.copy(camUp).multiplyScalar(HANG_CAM.over).addScaledVector(f.right as THREE.Vector3, HANG_CAM.aside * this.beside);
    this.above.lerp(tmp, 1 - Math.exp(-HANG_CAM.turn * step));
    c.position.add(this.above);
    // never under the floor behind the ball
    const at = Math.max(0, ball.s - Math.round(cam.dist)), back = race.track.samples[at];
    this.clear(ball, at);
    // nor behind a wall (or an island's), with the ball close to it
    if (!ball.bouncing && !ball.loaded && !back.sky && !back.hung && ball.height < 5 && !back.curl) {
      const lat = tmp.copy(c.position).sub(back.p as THREE.Vector3).dot(back.right as THREE.Vector3), { a, b } = armAt(race.track, at, ball.lat);
      // (over a floor that tips it lets go little by little as the ball goes up, or the camera would jump)
      const hold = race.tiltAt(at) ? Math.max(0, Math.min(1, (5 - ball.height) / 3)) : 1;
      c.position.addScaledVector(back.right as THREE.Vector3, (Math.max(a + 0.4, Math.min(b - 0.4, lat)) - lat) * hold);
    }
    // in a deep U, inside its walls
    if (deep && back.curl) {
      const at = locate(back, c.position);
      c.position.addScaledVector(tmp.copy(at.up as THREE.Vector3), Math.max(0, 1.8 - at.height));
    }
    // in a tube of water, inside it too
    if (back.flume) {
      const mid = onTrack(back, 0, back.mid), off = tmp.copy(c.position).sub(mid as THREE.Vector3), along = off.dot(back.fwd as THREE.Vector3), out = off.addScaledVector(back.fwd as THREE.Vector3, -along).length(), most = back.flume - 1;
      if (out > most) c.position.addScaledVector(off, most / out - 1);
    }
    c.up.set(0, 1, 0).lerp(this.floorUp, 0.35 + 0.65 * this.pull).normalize();
    c.lookAt(tmp.copy(aim).addScaledVector(look, cam.ahead + GIANT_CAM.ahead * this.grown));
    if (this.controls.behind) this.lookBack(ball, camUp);
    // (into a black hole it leans over, trembling, and comes straight again as another world opens)
    const { sides } = this.world, leans = sides.leans(ball.s);
    this.leant += (leans - this.leant) * (1 - Math.exp(-6 * step));
    if (this.leant > 0.001) c.rotateZ(this.leant), (this.shake = Math.max(this.shake, 0.12 * leans));
    const fov = cam.fov + Math.min(40, speed * cam.fovSpeed) + TURBO_CAM.wide * this.rushed - SLOW_CAM.tight * this.slowed - SLING_CAM.tight * this.taut + SLING_CAM.wide * this.left;
    if (Math.abs(c.fov - fov) > 0.05 && !(relay && ball.loaded)) (c.fov += (fov - c.fov) * soft), c.updateProjectionMatrix();

    menu?.film(c, dt);
    this.aside += ((this.hud.panel.on ? ASIDE : 0) - this.aside) * (1 - Math.exp(-14 * dt));
    if (this.aside > 0.001) c.setViewOffset(innerWidth, innerHeight, -this.aside * innerWidth, 0, innerWidth, innerHeight);
    else if (c.view?.enabled) c.clearViewOffset();
    if (sides.hole) this.water.show((s) => sides.of(s) === sides.of(ball.s)), (this.flume.group.visible = sides.flumes[sides.of(ball.s)]);
    this.world.build(ball.s, (o) => this.renderer.compile(o, c, this.world.scene)); // (its shaders too, or the race would stop a moment the first time you see it)
    this.world.chain(ball, race.track.links);
    this.world.follow(menu ? this.fluff.root.position : pos);
    this.wet += ((back.flume ? 1 : 0) - this.wet) * (1 - Math.exp(-14 * dt));
    this.world.air(ball.s, race.time + this.idle, this.wet);
    this.world.update(race.time - (1 - k) * DT, ball.hook >= 0 ? ball.hook : ball.aim, this.hints && ball.sweet, this.hints, race.balls, c.position);
    this.world.feeds(race.balls, this.roots);
    this.beaches.update(race, c.position);
    this.blasts.update(race, c.position);
    this.foams.update(race, c.position);
    this.hud.power(ball.power ?? (ball.giant ? 'giant' : ball.turbo ? 'turbo' : ball.bubble ? 'bubble' : ball.fuse ? 'bomb' : null), !!ball.power, ball.giant ? ball.giant / race.tuning.giantTime : ball.turbo ? ball.turbo / race.tuning.turboTime : ball.bubble ? ball.bubble / race.tuning.bubbleTime : ball.fuse / race.tuning.bombWarn);
    this.hud.place(race.placeOf(0), 1 + this.rivals);
    this.hud.update(dt, ball.finished >= 0 ? ball.finished : race.time, this.best, speed, race.balls.slice(0, 1 + this.rivals).map((b) => b.s), race.track.finish);
    this.renderer.render(this.world.scene, c);
  }
  /** The camera, at metre `s`, kept over the floor. */
  private clear(ball: Ball, s: number): void {
    const { track } = this.race, on = track.samples[s], p = this.camera.position;
    // (one that tips, over what is right under it: its middle is metres higher than its low side, and the camera would jump up there and back as the ball touches it)
    if (this.race.tiltAt(s)) p.addScaledVector(on.up as THREE.Vector3, Math.max(0, 1.6 - locate(on, p).height));
    else if (ball.grounded && !on.pull && !on.curl) p.y = Math.max(p.y, onTrack(on, 0, 1.6).y);
  }
  /** While its key is held: from in front of the ball, back at those who come behind. */
  private lookBack(ball: Ball, camUp: THREE.Vector3): void {
    const { cam, pos, look, tmp, race } = this, c = this.camera, n = Math.min(race.track.length - 1, ball.s + Math.round(cam.dist)), on = race.track.samples[n], far = cam.dist + GIANT_CAM.back * this.grown;
    c.position.copy(pos).addScaledVector(look, far).addScaledVector(camUp, cam.height + GIANT_CAM.up * this.grown);
    // (nor under the floor, nor behind a wall)
    this.clear(ball, n);
    if ((ball.grounded || race.tiltAt(n)) && !on.pull && !on.curl) {
      const lat = tmp.copy(c.position).sub(on.p as THREE.Vector3).dot(on.right as THREE.Vector3), { a, b } = armAt(race.track, n, ball.lat);
      c.position.addScaledVector(on.right as THREE.Vector3, Math.max(a + 0.4, Math.min(b - 0.4, lat)) - lat);
    }
    c.lookAt(tmp.copy(pos).addScaledVector(look, -cam.ahead - GIANT_CAM.ahead * this.grown));
  }

  get stats(): { calls: number; tris: number } {
    return { calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles };
  }
}

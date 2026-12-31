// The grey world: the course's mesh with stripes every 5 m (to feel the speed), strips, traps, arches and columns. The sections
// already in the look of the game are drawn by land.ts instead.
import * as THREE from 'three';
import type { Ball, Race } from '../sim/race.ts';
import { floorAt, locate, onTrack, sticks, type Link, type Sample } from '../sim/track.ts';
import type { Tilt } from '../sim/tilt.ts';
import { Flock } from './flock.ts';
import { HAMMER_ARM, ROAD, trapParts, type Trap } from '../sim/traps.ts';
import { GIANT } from '../sim/tuning.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { breeze, Hoop, Sail, spires } from './aloft.ts';
import { Capsule } from './capsule.ts';
import { GreatGun, Landing } from './greatgun.ts';
import { Hole, Sides } from './hole.ts';
import { hew, Land, type Job } from './land.ts';
import { Nearby, passes } from './place.ts';
import { Rain } from './rain.ts';
import { closing, stormy, tempest } from './tempest.ts';
import { DEPTHS } from './flume.ts';
import { Cannon, column, gallows, gateway, hammer, paintArch, slab, Stamp, Tiles } from './siege.ts';
import { arrows, boulder, bumper, fan, hand, hub, key, spinner } from './machines.ts';
import { Ring, ringAt } from './rings.ts';
import { blades } from './round.ts';
import { gantry, type Signal } from './signal.ts';
import { Gumball } from './gumball.ts';
import { Sling } from './sling.ts';
import { pillars, post, under } from './speed.ts';
import { FORT, INK, MEADOW, SPEED, Sky, STORM_AIR, toon } from './toon.ts';
import { Tipping } from './tipping.ts';
import { turbo } from './turbo.ts';
import { Crossing, Log, Mushroom, popper, sail, stump } from './wood.ts';

const WATER = new THREE.Color(DEPTHS), WHITE = new THREE.Color(0xffffff), SEA_LIGHT = new THREE.Color(0x9fdcff);
const LIGHTS = 17; // the metre the lights of the start hang over
const GREY = { light: 0xc9cdd1, dark: 0xb9bec3, tiltLight: 0xc2d3e2, tiltDark: 0xabc0d4, wall: 0x969ca3, trap: 0xd8694f, pin: 0x7d8a99, boost: 0x4fae8b, land: 0x8fcdb2, zone: 0x8f8a86, arch: 0xf0c04a, column: 0xc4c9ce, grab: 0xf28a30, letGo: 0x3fb4f0 };

/** × the color of a floor you also race on upside down, where there is no sun. */
const relit = (s: Sample, lat: number): number => (sticks(s) ? 1 + 1.3 * Math.max(0, -floorAt(s, lat).up.y) : 1);

const BUILD = { back: 60, ahead: 500, ms: 8 }; // m of course that must be there before you see it (as far as the camera sees), and ms a frame for the rest

const STORM_CLOUD = 0x525c74, STORM_SEA = 0x8a96ac; // in a storm: beside the way, darker than its sky; and the sea of them below

/** The sun, the sky's light and the air: the same in the menu, so what is drawn there and here needs no other shaders. */
export function lamps(scene: THREE.Scene): { sun: THREE.DirectionalLight; light: THREE.HemisphereLight; fog: THREE.Fog } {
  const sun = new THREE.DirectionalLight(0xffffff, 2.4), light = new THREE.HemisphereLight(0xffffff, 0x9aa0a8, 1.7), fog = new THREE.Fog(SPEED.haze, 90, 460);
  scene.background = fog.color;
  scene.fog = fog;
  scene.add(light, sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 130 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.015;
  return { sun, light, fog };
}
/** m from what it follows to the sun. */
export const SUN = new THREE.Vector3(18, 60, -14);

export class Scenery {
  readonly scene = new THREE.Scene();
  private lamps = lamps(this.scene);
  private sun = this.lamps.sun;
  private fog = this.lamps.fog;
  private light = this.lamps.light;
  private hooked = new Map<number, Ring>(); // by hook
  private last = 0; // the time of the last frame
  private by = new THREE.Vector3();
  private hookAt: number[]; // the metre of each hook
  private spun = -1; // that of the fake that has the player, or has just let go
  private entrances: { s: number; g: THREE.Object3D }[] = []; // the arch of each section
  private marks = new THREE.Group(); // on the floor, dev's hints
  private fans: THREE.Object3D[] = []; // their blades
  private doors: { trap: Trap; leaves: THREE.Object3D[]; half: number }[] = [];
  private propellers: { trap: Trap; g: THREE.Object3D }[] = [];
  private mushrooms: { trap: Trap; mushroom: Mushroom }[] = [];
  private presses: { trap: Trap; stamp: Stamp; hz: number }[] = [];
  private cannons: { trap: Trap; cannon: Cannon | GreatGun }[] = [];
  private landing: Landing;
  private gates: { trap: Trap; g: THREE.Object3D }[] = [];
  private slings: Sling[] = [];
  private signal: Signal | null = null; // over the grid, where no slingshot nor machine has its own
  private machine: Gumball | null = null;
  bodies: THREE.Object3D[] = []; // everyone, as they are drawn
  private rings: { trap: Trap; hoop: Hoop }[] = [];
  private sails: { trap: Trap; sail: Sail }[] = [];
  private spires: ReturnType<typeof spires>;
  private crags: { trap: Trap; g: THREE.Object3D; r: number }[] = [];
  private capsules: { trap: Trap; capsule: Capsule }[] = [];
  /** m further back than usual the camera is (behind a giant): what is hidden so as not to cover the ball stays hidden that much longer. */
  further = 0;
  private waves: Tiles[] = [];
  private logs: Log[] = [];
  private flocks: Flock[] = [];
  private crossers: { trap: Trap; things: THREE.Object3D[] }[] = [];
  private land: Land;
  private jobs: Job[];
  private halfway = new Map<Job, Generator<void, void>>();
  private near = new Nearby();
  readonly sides: Sides;
  private hole: Hole | null = null;
  readonly rain = new Rain();
  private sky = new Sky();
  private storm: (s: number) => number; // how far into a storm metre `s` is, 0..1
  private grey = new THREE.Color(STORM_AIR.haze);
  private moving: { trap: Trap; obj: THREE.Object3D }[] = [];

  constructor(race: Race) {
    const { scene, sun } = this;
    this.land = new Land(race);
    this.sides = new Sides(race.track.samples);
    this.storm = closing(race);
    this.landing = new Landing(race.track.samples);
    this.hookAt = race.track.hooks.map((h) => h.s);
    scene.add(this.land.group, this.sky.mesh, this.rain.group, this.landing.group);
    const before = new Set(scene.children);
    if (race.track.samples.some((_, s) => !this.land.has(s))) scene.add(this.course(race, 'open'), this.course(race, 'tube'), ...race.tilts.map((t) => this.course(race, t)));
    this.strips(race);
    this.arches(race);
    if (!race.traps.some((x) => x.def.kind === 'sling' || x.def.kind === 'globe')) {
      const { group, signal } = gantry(race.track.samples[LIGHTS]);
      this.scene.add(group), (this.signal = signal);
    }
    this.columns(race);
    this.spires = spires(race);
    scene.add(this.spires.mesh, ...breeze(race, this.land.clock));
    this.heavens(race);
    this.gallows(race);
    this.near.take(scene, before, (p) => this.sides.at(p));
    if (this.sides.hole) (this.hole = new Hole(race, this.sides)), scene.add(this.hole.group);
    this.hookMarks(race);
    const { sections, length } = race.track;
    this.jobs = [...this.land.jobs(race), ...sections.map(({ s: s0 }, i) => {
      const s1 = sections[i + 1]?.s ?? length;
      return { s0, s1, run: () => this.stock(race, s0, s1) };
    })];
  }

  /** What a section has on it: its winds, traps and rings. */
  private *stock(race: Race, s0: number, s1: number): Generator<void, void> {
    if (race.track.currents.some(({ path: [{ s }] }) => s >= s0 && s < s1)) this.scene.add(...tempest(race, s0, s1, this.land.clock));
    yield* this.trapMeshes(race, race.traps.filter((t) => t.s >= s0 && t.s < s1));
    yield;
    this.hookMeshes(race, s0, s1);
  }
  /** Builds what is still missing: at once all that can be seen from metre `s`, and of the rest a little each frame, the next ahead first. `made` = told of each thing, as it is built. */
  build(s: number, made: (o: THREE.Object3D) => void): void {
    const until = performance.now() + BUILD.ms;
    while (this.jobs.length && (this.bit(s, made) < BUILD.ahead || performance.now() < until));
  }
  /** One bit of what is missing, the nearest ahead of metre `s`; returns how far that is, m (Infinity = nothing is missing). */
  bit(s: number, made: (o: THREE.Object3D) => void): number {
    const { jobs, scene, land } = this, away = (j: Job) => (j.s1 <= s - BUILD.back ? j.s0 + 1e6 : Math.max(0, j.s0 - s));
    if (!jobs.length) return Infinity;
    jobs.sort((a, b) => away(a) - away(b));
    const [job] = jobs, before = new Set([...scene.children, ...land.group.children]), going = this.halfway.get(job) ?? job.run();
    if (!going.next().done) this.halfway.set(job, going);
    else jobs.shift();
    for (const into of [scene, land.group]) {
      for (const o of into.children) if (!before.has(o)) made(o);
      this.near.take(into, before, () => this.sides.of(job.s0));
    }
    return jobs.length ? away(jobs[0]) : Infinity;
  }
  /** All of it, wherever it is now, to be let go of. */
  get all(): THREE.Object3D[] {
    return [this.scene, ...this.near.things];
  }

  /** The sun's shadow box rides along with the ball. */
  follow(p: THREE.Vector3): void {
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).add(SUN);
  }
  /** The air at metre `s`: the sky; or, as `wet` as the camera is, water. */
  air(s: number, time: number, wet: number): void {
    const world = this.land.world(s) ?? SPEED;
    const storm = this.storm(s);
    this.fog.color.setHex(world.haze).lerp(this.grey, storm).lerp(WATER, wet);
    this.fog.near = 90 - 65 * wet;
    this.fog.far = 460 - 250 * wet;
    this.light.color.lerpColors(WHITE, SEA_LIGHT, wet);
    this.sky.update(time, world, storm);
    this.rain.update(time, storm);
    this.land.update(time, s);
  }
  /** With a chain going, its boosts ahead light up, the more of them in a row the brighter, and the next one beats; missed, they all go out. */
  chain({ chain, link, color }: Ball, links: Link[]): void {
    // (painted, those of its own colour light up too)
    for (const x of this.land.tints) x.lit.value = x.color === color ? 1 : 0;
    const first = link - (links[link]?.n ?? 0), last = first + (links[link]?.of ?? 0), on = Math.min(1, 0.6 + chain * 0.1), beat = 0.5 + 0.5 * Math.sin(performance.now() / 45);
    for (const x of this.land.links) x.lit(!chain || x.link < link || x.link >= last ? 0 : x.link === link + 1 ? 0.75 + 0.45 * beat : on * 0.6);
  }
  /** The fish that swallow whoever flies over the water going up; `roots` = where each ball is drawn. */
  feeds(balls: Ball[], roots: THREE.Object3D[]): void {
    this.land.shoal?.update(balls, roots);
  }
  /** Where the hand holds hook `i`: they lean toward whoever pulls. */
  hold(i: number): THREE.Vector3 | undefined {
    return (this.hooked.get(i) ?? this.land.hidden.get(i))?.hold;
  }
  /** `aim` = the hook the player's arm can grab now, or has: it grows and lights up; `letGo` (dev's hints) turns it sky blue. The hidden
   * ones say nothing, unless `reveal` (dev's hints). */
  update(time: number, aim: number, letGo: boolean, reveal: boolean, balls: Ball[], eye: THREE.Vector3): void {
    this.near.update(eye, this.sides.of(balls[0].s));
    this.hole?.update(time, balls[0].s);
    this.marks.visible = reveal;
    const dt = Math.max(0, Math.min(0.05, time - this.last));
    this.last = time;
    for (const [i, ring] of this.hooked) {
      const who = balls.find((b) => b.hook === i), by = who?.body.translation();
      ring.update(dt, i === aim, by ? this.by.set(by.x, by.y, by.z) : null, letGo, !!who?.whirl);
    }
    for (const [i, ring] of this.land.hidden) {
      const by = balls.find((b) => b.hook === i)?.body.translation();
      ring.update(dt, by ? this.by.set(by.x, by.y, by.z) : null, reveal);
    }
    // (the camera waits further back while a fake has you: an arch just behind would cover it all)
    const [me] = balls;
    if (me.whirl) this.spun = this.hookAt[me.hook];
    else if (!me.bouncing?.thrown || me.bouncing.t > 0.5) this.spun = -1;
    for (const { s, g } of this.entrances) g.visible = this.spun < 0 || s > this.spun || this.spun - s > 30;
    this.rain.hits(dt, this.storm(me.s), balls, this.sun.target.position, this.crags.map((x) => x.g), eye);
    for (const x of this.land.tipping) x.update();
    for (const x of this.land.carpets) x.update(time, this.sun.target.position, me.s, me.height);
    for (const x of this.land.groves) x.update(me.s, me.lat, this.further);
    for (const { battery, s0, s1 } of this.land.batteries) if (me.s > s0 - 450 && me.s < s1 + 200) battery.update(time, balls, this.further);
    for (const x of this.fans) x.rotation.y = time * 11;
    for (const { trap, leaves, half } of this.doors) {
      const past = trap.past(this.sun.target.position), pushed = balls.some((b) => (b.tight.side < 1 || b.spared > 0) && Math.abs(b.s - trap.s) < 4 && Math.abs(b.lat - trap.lat) < half), open = Math.max(trap.opened(time), pushed ? GIANT.gap / half : 0), tremble = trap.trembles(time);
      const since = Math.max(0, time - trap.struck), jolt = Math.exp(-since * 7) * Math.sin(since * 38); // hit: it gives onward and rattles
      leaves.forEach((o, i) => {
        o.position.x = (i ? -1 : 1) * open * half + tremble;
        o.position.z = (i ? -1 : 1) * 0.13 + jolt * 0.55;
        o.rotation.x = jolt * 0.07;
        o.visible = open === 1 || past < 0 || past > 14 + this.further; // (shutting right behind the ball, it would hide it from the camera)
      });
    }
    for (const { trap, g } of this.propellers) {
      const past = trap.past(this.sun.target.position);
      g.visible = past < 0 || past > 14 + this.further; // (just behind the ball, it would hide it from the camera)
    }
    for (const { trap, mushroom } of this.mushrooms) mushroom.update(Math.max(0, time - trap.struck));
    for (const { trap, stamp, hz } of this.presses) {
      const past = trap.past(this.sun.target.position);
      stamp.update(time);
      stamp.block.visible = past < hz + 1 || past > 18 + this.further; // (once it is behind the ball it would hide it from the camera)
    }
    for (const { trap, capsule } of this.capsules) capsule.update(dt, time, time - trap.struck, -trap.past(this.sun.target.position), me.armed);
    this.landing.update(balls[0]);
    for (const { trap, cannon } of this.cannons) cannon.update(Math.max(0, time - trap.struck));
    for (const { trap, g } of this.gates) {
      const past = trap.past(this.sun.target.position), since = Math.max(0, time - trap.struck), pop = Math.exp(-since * 5);
      g.visible = past < 5 || past > 25 + this.further; // (you see it go by; further behind the ball it would come between it and the camera)
      g.scale.setScalar(1 + 0.12 * pop);
    }
    for (const x of this.slings) x.update(time, balls, eye, this.bodies);
    this.signal?.update(time);
    this.machine?.update(time, balls, eye);
    for (const { trap, hoop } of this.rings) hoop.update(time, trap.past(this.sun.target.position), balls[0].flight?.ring === trap, this.further);
    for (const { trap, sail } of this.sails) sail.update(time, trap.past(this.sun.target.position));
    for (const { trap, g, r } of this.crags) {
      const past = trap.past(this.sun.target.position);
      g.visible = past < r || past > 11.5 + r + this.further; // (just behind the ball it would hide it from the camera)
    }
    for (const { trap, things } of this.crossers) {
      const d = trap.def, past = trap.past(this.sun.target.position), me = this.sun.target.position;
      if (d.kind !== 'traffic') continue;
      trap.crossing(time).forEach(({ lat, up, roll }, i) => {
        const o = things[i], out = Math.max(0, Math.abs(lat) - (ROAD.far - d.gap / 2 - ROAD.drop)) / ROAD.drop;
        o.position.set(-lat, up - 14 * out * out, 0); // (off the end of its road, and up from under it)
        o.rotation.z = roll;
        o.visible = past < d.hz || past > 16 + this.further || o.getWorldPosition(new THREE.Vector3()).distanceTo(me) > d.r + 14 + this.further; // (just behind the ball it would hide it from the camera)
      });
    }
    for (const x of this.waves) if (x.group.parent!.parent) x.update(time); // (far off, it is out of the scene)
    for (const x of this.logs) x.update(time);
    for (const x of this.flocks) x.update(time, this.sun.target.position, me.s, eye);
    for (const { trap, obj } of this.moving) {
      if (!obj.parent) continue;
      const { p, q } = trap.pose(time);
      obj.position.copy(p);
      obj.quaternion.copy(q);
    }
  }

  /** Whatever the balls stir up. `dt` = s since the last step of the race. */
  step(race: Race, dt: number): void {
    this.land.mud.update(race, dt);
  }

  private course(race: Race, part: 'open' | 'tube' | Tilt): THREE.Mesh {
    const tube = part === 'tube', tilt = typeof part === 'string' ? undefined : part;
    const m = race.mesh, tris = [...m.tube.keys()].filter((i) => !!m.tube[i] === tube && race.tiltAt(m.sampleOf[i]) === tilt && !this.land.has(m.sampleOf[i])), n = tris.length * 3;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const light = new THREE.Color(tilt ? GREY.tiltLight : GREY.light), dark = new THREE.Color(tilt ? GREY.tiltDark : GREY.dark), wall = new THREE.Color(GREY.wall), land = new THREE.Color(GREY.land);
    tris.forEach((tri, k) => {
      const S = race.track.samples[m.sampleOf[tri]];
      const plain = Math.floor(m.sampleOf[tri] / 5) % 2 ? light : dark, c = !m.floor[tri] ? wall : S.hump > 0.15 ? plain.clone().lerp(land, 0.75) : plain; // (the back of a hump: where to come down)
      for (let j = 0; j < 3; j++) {
        const v = m.indices[tri * 3 + j] * 3, i = (k * 3 + j) * 3, p = m.positions.subarray(v, v + 3);
        const lit = S.twist || m.floor[tri] ? relit(S, locate(S, { x: p[0], y: p[1], z: p[2] }).lat) : 1;
        pos.set(p, i);
        col.set([c.r * lit, c.g * lit, c.b * lit], i);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    if (tilt) this.land.tipping.push(new Tipping(race, tilt, g));
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    mesh.castShadow = !tube; // (the sun comes in: its floor is the bright side, the ceiling the dark one)
    mesh.receiveShadow = true;
    return mesh;
  }

  /** A flat ribbon laid just over the floor. */
  private ribbon(race: Race, a: number, b: number, lat: number, half: number, color: number, into: THREE.Object3D = this.scene): THREE.MeshStandardMaterial {
    const { track: { samples }, tilts } = race, pos: number[] = [], idx: number[] = [], N = samples[a].curl || samples[b].curl || samples[a].twist || samples[b].twist || tilts.some((t) => t.has(a)) ? Math.ceil(half / 0.3) : 1; // pieces across, to follow a tube or a twist
    for (let i = a; i <= b; i++) for (let k = 0; k <= N; k++) {
      const p = onTrack(samples[i], lat + ((2 * k) / N - 1) * half, into === this.scene ? 0.05 : 0.08);
      pos.push(p.x, p.y, p.z);
    }
    for (let i = 0; i < b - a; i++) for (let k = 0; k < N; k++) {
      const v = i * (N + 1) + k, w = v + N + 1;
      idx.push(v, v + 1, w + 1, v, w + 1, w);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const tilt = tilts.find((t) => t.has(a));
    if (tilt) this.land.tipping.push(new Tipping(race, tilt, g));
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(relit(samples[a], lat)), roughness: 0.9 }), mesh = new THREE.Mesh(g, mat);
    if (into === this.marks) Object.assign(mat, { transparent: true, opacity: 0.45, depthWrite: false }); // discreet
    mesh.receiveShadow = true;
    into.add(mesh);
    return mat;
  }
  private strips(race: Race): void {
    const S = race.track.samples;
    for (const k of race.track.strips) {
      if (k.kind === 'mud' || this.land.has(k.s0)) continue; // (mud.ts, land.ts)
      // bars across, closer than the floor's stripes
      for (let s = k.s0; s < k.s1; s += 3) {
        const mat = this.ribbon(race, s, s + 2, k.lat, k.half, GREY.boost);
        if (k.link >= 0) mat.emissive.setHex(0x3fe0a0), this.land.links.push({ link: k.link, lit: (x) => (mat.emissiveIntensity = x) });
      }
    }
    const f = race.track.finish;
    if (!this.land.has(f)) this.ribbon(race, f, f + 2, 0, S[f].half - 0.6, 0xffffff);
  }

  private arches(race: Race): void {
    const mat = new THREE.MeshStandardMaterial({ color: GREY.arch, roughness: 0.8 });
    const at = [...race.track.sections.slice(1).map((x) => x.s), ...(this.land.has(race.track.finish) ? [] : [race.track.finish])]; // (else land.ts draws it)
    for (const s of at) {
      if (this.land.has(s)) {
        const g = this.land.arch(race.track.samples[s]);
        this.scene.add(g), this.entrances.push({ s, g });
        continue;
      }
      const f = race.track.samples[s], g = new THREE.Group(), w = f.half + 0.7, H = 7;
      for (const x of [-w, w]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, H, 0.5).translate(x, H / 2, 0), mat));
      g.add(new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 0.5, s === race.track.finish ? 1.6 : 0.5, 0.5).translate(0, H, 0), mat));
      g.position.copy(f.p);
      g.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd));
      g.traverse((o) => (o.castShadow = true));
      this.scene.add(g), this.entrances.push({ s, g });
    }
  }

  /** Columns down into the clouds: they give the height away. Left out where they would cross the course below, and under a pipe or a corkscrew: you roll there too. */
  private columns(race: Race): void {
    const S = race.track.samples, spots: Sample[] = [];
    for (let i = 10; i < S.length; i += 24) {
      const a = S[i];
      if (!a.gap && a.fwd.y > -0.45 && !sticks(a) && !this.land.has(i) && !passes(S, a.p, 2, (b, j) => Math.abs(j - i) > 30 && b.p.y < a.p.y)) spots.push(a);
    }
    this.scene.add(pillars(spots.map((a) => new THREE.Matrix4().makeTranslation(a.p.x, under(race, S.indexOf(a)), a.p.z))));
  }

  private hookMeshes(race: Race, s0: number, s1: number): void {
    race.track.hooks.forEach((h, i) => {
      if (h.to || h.s < s0 || h.s >= s1) return; // (the hidden ones are in land.ts, on its posts)
      const ring = ringAt(race, i, this.land.stand(h.s));
      this.hooked.set(i, ring);
      this.scene.add(ring.group);
    });
  }

  /** Bands across the floor for each hook: where to grab, where to let go (as long as its window; none if it throws by
   * itself, or over a gap). The hidden ones only by their wall; the fakes, nothing. */
  private hookMarks(race: Race): void {
    const S = race.track.samples;
    for (const h of race.track.hooks) {
      if (h.trick) continue;
      const band = (a: number, len: number, color: number) => {
        if (S[a].gap) return;
        const w = Math.min(S[a].half, S[a + len].half) - 0.6;
        if (h.to) this.ribbon(race, a, a + len, h.side * w * 0.75, w / 4, color, this.marks);
        else this.ribbon(race, a, a + len, 0, w, color, this.marks);
      };
      band(h.s - h.from, 1, GREY.grab);
      if (!h.to || h.window) band(h.s + h.out, h.window || 1, GREY.letGo);
    }
    this.scene.add(this.marks);
  }

  /** What each hammer hangs from. */
  private gallows(race: Race): void {
    for (const trap of race.traps) {
      if (trap.def.kind !== 'hammer') continue;
      const { big = 1, swing } = trap.def, f = race.track.samples[trap.s], reach = big > 1 ? HAMMER_ARM * big * Math.sin(swing) + 1.3 * big + 0.6 : HAMMER_ARM + 1.4, g = gallows(Math.max(f.half + 0.9, reach), big);
      g.position.copy(f.p);
      g.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd));
      this.scene.add(g);
    }
  }
  /** A long stone across the sky, or a rock in a tube of water. */
  private crag(g: THREE.Group, trap: Trap, mat: THREE.Material): void {
    const d = trap.def;
    if (d.kind !== 'crag') return;
    const m = new THREE.Mesh(hew(trap), mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    if (!d.wall) this.crags.push({ trap, g, r: Math.max(...d.spine.filter(([, up]) => Math.abs(up) < 20).map(([, , r]) => r)) });
  }
  /** Where there is no floor: clouds around and a sea of them below, and pale streaks along the way, standing still, so you feel how fast you go. */
  private heavens(race: Race): void {
    const S = race.track.samples, storm = stormy(race), dark: THREE.Matrix4[] = [], sea: THREE.Matrix4[] = [], luck = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1, m = new THREE.Matrix4(), clouds: THREE.Matrix4[] = [], streaks: THREE.Matrix4[] = [], size = new THREE.Vector3(), at = new THREE.Vector3(), q = new THREE.Quaternion();
    const walls = race.traps.flatMap((x) => (x.def.kind === 'crag' && x.def.wall ? [x.s] : []));
    S.forEach((s, i) => {
      if (!s.sky || s.flume || s.shaft || s.rise) return;
      q.copy(qBasis(scale(s.right, -1), s.up, s.fwd));
      const put = (into: THREE.Matrix4[], lat: number, up: number, x: number, y: number, z: number) => into.push(m.compose(at.copy(onTrack(s, lat, s.mid + up)), q, size.set(x, y, z)).clone());
      if (i % 3 === 0) {
        const a = luck(i) * 2 * Math.PI, far = 7 + luck(i + 0.5) * 16;
        put(streaks, Math.cos(a) * far, Math.sin(a) * far * 0.8, 0.07, 0.07, 5 + luck(i + 0.7) * 6);
      }
      if (s.suck) return; // (no clouds there: pieces of the road, hole.ts)
      if (s.fwd.y < -0.6) {
        // falling: clouds all round, lying flat as clouds do, so you pass them from above
        if (i % 7 === 0) {
          const a = luck(i) * 2 * Math.PI, far = 30 + luck(i + 0.3) * 30, big = 3.5 + luck(i * 2.3) * 5;
          at.copy(onTrack(s, Math.cos(a) * far, s.mid + Math.sin(a) * far));
          for (const [x, z, k] of [[0, 0, 1], [1.1, 0.3, 0.7], [-0.9, -0.5, 0.65]]) clouds.push(m.compose(size.set(at.x + x * big, at.y - (1 - k) * big * 0.3, at.z + z * big).clone(), new THREE.Quaternion(), new THREE.Vector3(big * k, big * k * 0.55, big * k)).clone());
        }
        return;
      }
      if (s.fwd.y > 0.3) return; // (off the top of the water: the mountain is there)
      if (i % 9 === 0 && !walls.some((w) => Math.abs(w - i) < 24)) for (const side of [-1, 1]) { // (none through a canyon's walls)
        const lat = side * (s.half + 9 + luck(i + side) * 26), up = -12 + luck(i * 1.7 + side) * 26, big = 3 + luck(i * 2.3 + side) * 4;
        for (const [x, y, k] of [[0, 0, 1], [1.1, -0.25, 0.7], [-1, -0.3, 0.6]]) put(storm(i) ? dark : clouds, lat + x * big, up + y * big, big * k, big * k * 0.7, big * k);
      }
      if (i % 12 === 0) for (let k = -2; k <= 2; k++) {
        const big = 13 + luck(i + k * 3.1) * 9;
        put(storm(i) ? sea : clouds, (k + luck(i * 1.3 + k) - 0.5) * 26, -46 - luck(i + k) * 6, big, big * 0.45, big);
      }
    });
    const lay = (geo: THREE.BufferGeometry, mat: THREE.Material, all: THREE.Matrix4[]) => {
      for (let k = 0; k < all.length; k += 100) { // (a stretch of sky each)
        const some = all.slice(k, k + 100), mesh = new THREE.InstancedMesh(geo, mat, some.length);
        some.forEach((x, i) => mesh.setMatrixAt(i, x));
        this.scene.add(mesh);
      }
    };
    lay(new THREE.IcosahedronGeometry(1, 2), toon(SPEED.cloud, { shade: [0.76, 0.93, 0.99] }), clouds);
    lay(new THREE.IcosahedronGeometry(1, 2), toon(STORM_CLOUD, { shade: [0.78, 0.78, 0.82] }), dark);
    lay(new THREE.IcosahedronGeometry(1, 2), toon(STORM_SEA, { shade: [0.8, 0.81, 0.86] }), sea);
    lay(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }), streaks);
  }

  private *trapMeshes(race: Race, traps: Trap[]): Generator<void, void> {
    const vivid = toon(INK.trap, { shade: SPEED.shade }), petrol = toon(SPEED.wall, { shade: SPEED.shade });
    const red = new THREE.MeshStandardMaterial({ color: GREY.trap, roughness: 0.7 }), blue = new THREE.MeshStandardMaterial({ color: GREY.pin, roughness: 0.7 });
    for (const trap of traps) {
      yield;
      if ((trap.def.kind === 'pin' && trap.def.look) || trap.def.kind === 'salvo' || trap.def.kind === 'breach' || trap.def.kind === 'cloud') continue; // (grove.ts, battery.ts, carpet.ts)
      const g = new THREE.Group(), world = this.land.world(trap.s), speedy = world === SPEED, slides = bumper(trap) ?? key(trap), stone = this.land.stoneOf(trap) ?? (speedy ? post(trap) : world === FORT ? column(trap) : world === MEADOW ? (stump(trap) ?? popper(trap)) : null) ?? slab(trap) ?? sail(trap) ?? hammer(trap) ?? spinner(trap) ?? hand(trap) ?? arrows(trap) ?? boulder(trap) ?? slides?.body;
      if (stone) g.add(stone);
      else if (trap.def.kind !== 'press' && trap.def.kind !== 'roller') for (const k of trapParts(trap.def)) {
        const geo = k.shape === 'box' ? new THREE.BoxGeometry(k.hx * 2, k.hy * 2, k.hz * 2) : k.shape === 'cyl' ? new THREE.CylinderGeometry(k.r, k.r, k.hh * 2, 18) : new THREE.CapsuleGeometry(k.r, k.hh * 2, 10, 32).rotateX(Math.PI / 2);
        const mesh = new THREE.Mesh(geo.translate(0, k.y, 0), trap.moving && !(trap.def.kind === 'popper' && k.shape === 'cyl') ? (speedy ? vivid : red) : speedy ? petrol : blue);
        mesh.castShadow = mesh.receiveShadow = true;
        g.add(mesh);
      }
      if (slides) {
        const f = race.track.samples[trap.s];
        slides.rail.position.copy(onTrack(f, trap.lat));
        slides.rail.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd));
        this.scene.add(slides.rail);
      }
      const middle = hub(trap);
      if (middle) middle.position.copy(trap.pose(0).p), this.scene.add(middle);
      const wind = fan(trap, race, this.land.clock);
      if (wind) g.add(wind.body), this.fans.push(wind.blades);
      const side = race.track.samples[trap.s].half + 1.6, doors = gateway(trap, side);
      if (doors && trap.def.kind === 'door') g.add(doors.body), this.doors.push({ trap, leaves: doors.leaves, half: trap.def.half });
      const petals = blades(trap);
      if (petals) g.add(petals), this.propellers.push({ trap, g });
      if (trap.def.kind === 'mushroom') {
        const mushroom = new Mushroom(trap.def.r, trap.s + trap.lat);
        g.add(mushroom.group), this.mushrooms.push({ trap, mushroom });
      }
      if (trap.def.kind === 'wave') {
        const tiles = new Tiles(trap, race, trap.def.hz, trap.def.high);
        g.add(tiles.group), this.waves.push(tiles);
      }
      if (trap.def.kind === 'press') {
        const f = race.track.samples[trap.s], row = race.near(trap.s).filter((x) => x.def.kind === 'press' && x.s === trap.s), stamp = new Stamp(trap, trap.def.half, trap.def.hz, f.half + 1.6, trap === (row.find((x) => !x.lat) ?? row[0]) ? trap.lat : null);
        stamp.frame.position.copy(onTrack(f, trap.lat));
        stamp.frame.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd));
        g.add(stamp.block), this.scene.add(stamp.frame), this.presses.push({ trap, stamp, hz: trap.def.hz });
      }
      if (trap.def.kind === 'capsule') {
        const capsule = new Capsule(trap.s + trap.lat, this.land.stand(trap.s));
        g.add(capsule.group), this.capsules.push({ trap, capsule });
      }
      if (trap.def.kind === 'cannon') {
        const { up, great, r } = trap.def, q = trap.pose(0).q, S = race.track.samples, y = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w).invert()).applyAxisAngle(new THREE.Vector3(0, 1, 0), trap.yaw);
        // (its tower goes down into the clouds, unless the course goes by below)
        const cannon = great ? new GreatGun() : new Cannon(r, trap.yaw, up ? { up: y, deep: passes(S, trap.pose(0).p, 4, (_, j) => Math.abs(j - trap.s) > 40) ? 14 : 60 } : undefined);
        g.add(cannon.body), this.cannons.push({ trap, cannon });
      }
      if (trap.def.kind === 'traffic') {
        const { road, things } = new Crossing(trap, race.track.samples[trap.s].half);
        g.add(road, ...things), this.crossers.push({ trap, things });
      }
      if (trap.def.kind === 'globe') {
        this.machine = new Gumball(trap, race);
        this.scene.add(this.machine.group);
        continue;
      }
      if (trap.def.kind === 'sling') {
        const sling = new Sling(trap, race);
        this.scene.add(sling.group), this.slings.push(sling);
        continue;
      }
      if (trap.def.kind === 'herd') {
        const flock = new Flock(race, trap, trap.def);
        this.scene.add(flock.group), this.flocks.push(flock);
        continue;
      }
      if (trap.def.kind === 'roller') {
        const log = new Log(trap);
        log.dust.position.copy(onTrack(race.track.samples[trap.s], trap.lat));
        log.dust.quaternion.copy(trap.pose(0).q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -trap.rolled(0).lat / trap.def.r)); // (still: it doesn't roll)
        g.add(log.trunk), this.scene.add(log.dust), this.logs.push(log);
      }
      const arch = paintArch(trap, side);
      if (arch) g.add(arch);
      if (trap.def.kind === 'gate') g.add(turbo(trap, this.land.clock)), this.gates.push({ trap, g });
      if (trap.def.kind === 'ring') {
        const hoop = new Hoop(trap.def.r, this.land.clock);
        g.add(hoop.group), this.rings.push({ trap, hoop });
      }
      this.crag(g, trap, race.track.samples[trap.s].flume ? this.land.reef : this.storm(trap.s) ? this.land.gloomy : trap.def.kind === 'crag' && trap.def.wall ? this.land.canyon : this.land.cliff);
      if (trap.def.kind === 'slab') {
        const sail = new Sail(trap, trap.def.hx, trap.def.hy, this.spires.holds, this.land.clock);
        g.add(sail.group), this.sails.push({ trap, sail });
      }
      const { p, q } = trap.pose(0);
      g.position.copy(p);
      g.quaternion.copy(q);
      this.scene.add(g);
      if (trap.moving) this.moving.push({ trap, obj: g });
    }
  }
}

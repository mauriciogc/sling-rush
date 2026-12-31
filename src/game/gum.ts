// The gum, drawn: a hot pink wad that flies over whoever it is thrown at, hangs a moment over their head, stretching, and falls on them. There it stays in as many lumps as jumps it takes to
// shake it off, with threads that stick to the floor and give, over and over; each jump, a lump goes flying.
import * as THREE from 'three';
import { RADIUS } from '../sim/race.ts';
import { glsl, toon } from './toon.ts';

const TONES = { gum: 0xff2f92, glint: 0xffd9ec, line: 0xa80f5c };
const SHADE = [0.78, 0.5, 0.72];
const FLIES = 0.55, DROPS = 0.8, HIGH = 1.75; // shares of the warning: until it is over their head, and until it falls; and m over them it hangs
const LEAVES = 0.55; // s a lump takes to be gone
const TAIL = [0, 0.07, 0.13]; // how far behind the wad its drops go, share of the way
/** Where on the ball each lump sticks: up and toward the camera, clear of one another and of the face. */
const SPOTS = [[-0.72, 0.62, -0.42], [0.8, 0.45, -0.42], [0.05, 0.42, -0.9]].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
/** And each thread: from where low on it, to how far out on the floor, and when it gives. */
const THREADS = [{ x: -0.42, z: -0.2, at: 0 }, { x: 0.45, z: -0.3, at: 0.37 }, { x: 0.02, z: -0.42, at: 0.71 }];
const THREAD = { every: 0.42, long: 1.7, snaps: 1.5 }; // s each takes to stretch and give; m it gets to behind; and m off the floor that breaks them all

/** A lump on the ball, facing +z: a splat with round arms, thick in the middle, following its curve. */
function lump(): THREE.BufferGeometry {
  const AROUND = 40, ROWS = 9, at: number[] = [], on: number[] = [], idx: number[] = [];
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * 2 * Math.PI, r = Math.sin((j / ROWS) * Math.PI * 0.5), wide = 0.45 + 0.1 * Math.sin(a * 5 + 0.6) + 0.07 * Math.sin(a * 3 - 1.2), turn = r * wide * (1 + 0.32 * Math.max(0, -Math.sin(a)) ** 6); // (one arm drips)
    const R = RADIUS * (0.97 + 0.27 * Math.sqrt(Math.max(0, 1 - r * r)));
    at.push(Math.sin(turn) * Math.cos(a) * R, Math.sin(turn) * Math.sin(a) * R, Math.cos(turn) * R - RADIUS);
    on.push(r * Math.cos(a), r * Math.sin(a));
  }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < AROUND; i++) {
    const n = (i + 1) % AROUND, [p, q, s, u] = [j * AROUND + i, j * AROUND + n, (j + 1) * AROUND + i, (j + 1) * AROUND + n];
    idx.push(p, s, q, q, s, u);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(on, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** The wad: chewed, all bulges, so that nobody takes it for a ball. */
function wad(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.34, 32, 24), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const far = 1 + 0.2 * Math.sin(v.x * 5 + 1) * Math.sin(v.y * 4.4 + 0.5) + 0.16 * Math.sin(v.z * 5.6 + v.x * 3 + 2) + (v.y < 0 ? 0.5 * Math.exp(-12 * ((v.x - 0.25) ** 2 + v.z ** 2)) : 0); // (and a drop hanging from it)
    p.setXYZ(i, v.x * 0.34 * far, v.y * 0.34 * far, v.z * 0.34 * far);
  }
  g.computeVertexNormals();
  return g;
}
const LUMP = lump(), WAD = wad(), FOOT = new THREE.SphereGeometry(1, 16, 10);
/** A thread, 1 long: broad at both ends, thin where it gives. */
const STRAND = new THREE.LatheGeometry([[1, 0], [0.62, 0.08], [0.36, 0.25], [0.26, 0.5], [0.36, 0.75], [0.62, 0.92], [1, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
const STUCK = toon(TONES.gum, { shade: SHADE, vary: 'vec2 vOnGum;', vertex: 'vOnGum = uv;', paint: `
  float r0 = length(vOnGum); tone = mix(tone, ${glsl(TONES.line)}, cut(0.965, r0));
  float shine = length((vOnGum - vec2(-0.24, 0.3)) * vec2(1.0, 1.7)); tone = mix(tone, ${glsl(TONES.glint)}, 1.0 - cut(0.17, shine)); unshaded = 1.0 - cut(0.17, shine);` });
const PLAIN = toon(TONES.gum, { shade: SHADE });
const ROUND = toon(TONES.gum, { shade: SHADE, vary: 'vec3 vOnWad;', vertex: 'vOnWad = normalize(position);', paint: `
  float shine = length((vOnWad - normalize(vec3(0.4, 0.62, -0.7))) * vec3(1.0, 1.9, 1.0)); tone = mix(tone, ${glsl(TONES.glint)}, 1.0 - cut(0.3, shine)); unshaded = 1.0 - cut(0.3, shine);` });

const OUT = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
export interface Stuck {
  due: number; // the share of its flight still to go, 0 = none
  from: THREE.Vector3 | null; // whoever threw it
  left: number; // the share of it still on
  high: number; // m the ball is over the floor; 9 = nothing for it to stick to
}

export class Gum {
  readonly group = new THREE.Group(); // on the ball, z = where it goes
  private wad = TAIL.map((_, i) => new THREE.Mesh(WAD, i ? PLAIN : ROUND));
  private lumps = SPOTS.map(() => new THREE.Mesh(LUMP, STUCK));
  private strands = THREADS.map(() => new THREE.Mesh(STRAND, PLAIN));
  private feet = THREADS.map(() => new THREE.Mesh(FOOT, PLAIN));
  private off = SPOTS.map(() => 9); // s since each lump came off
  private was = 0; // lumps on
  private on = 0; // s since it fell on it
  private time = 0;
  private home = new THREE.Vector3();
  private at = new THREE.Vector3();
  private to = new THREE.Vector3();

  constructor() {
    for (const m of [...this.wad, ...this.lumps]) m.castShadow = true;
    this.group.add(...this.wad, ...this.lumps, ...this.strands, ...this.feet);
    this.group.visible = false;
  }

  /** In the race's time; the group's parent already in its place. */
  update(dt: number, { due, from, left, high }: Stuck): void {
    const on = Math.ceil(left * SPOTS.length - 1e-6);
    this.time += dt;
    this.on = on ? (this.was ? this.on + dt : 0) : 0;
    for (let i = 0; i < SPOTS.length; i++) this.off[i] = i < on ? 9 : i < this.was ? 0 : this.off[i] + dt;
    this.was = on;
    this.group.visible = due > 0 || on > 0 || this.off.some((t) => t < LEAVES);
    if (!this.group.visible) return;
    this.fly(due, from);
    this.lumps.forEach((m, i) => this.sit(m, i, on));
    THREADS.forEach((_, i) => this.stretch(i, on > 0 && high < THREAD.snaps, high));
  }

  /** Over to its head, and down on it. */
  private fly(due: number, from: THREE.Vector3 | null): void {
    const k = 1 - due;
    if (due > 0 && from && this.group.parent) this.group.parent.worldToLocal(this.home.copy(from));
    this.wad.forEach((m, i) => {
      const q = Math.max(0, Math.min(1, k / FLIES - TAIL[i])), hangs = Math.max(0, Math.min(1, (k - FLIES) / (DROPS - FLIES))), falls = Math.max(0, (k - DROPS) / (1 - DROPS));
      m.visible = due > 0 && q > 0 && (!i || k < FLIES);
      if (!m.visible) return;
      m.position.copy(this.home).lerp(this.at.set(0, HIGH, 0), q);
      m.position.y += Math.sin(q * Math.PI) * 2.6 - (HIGH - RADIUS) * falls * falls;
      // (hanging there it shivers and draws itself out, ever longer)
      const tall = k < FLIES ? 0.85 + 0.12 * Math.sin(this.time * 30) : 1 + 0.3 * hangs + 0.09 * Math.sin(this.time * 34) * (1 - falls) - 0.55 * falls * falls, wide = 1 / Math.sqrt(tall);
      m.scale.set(wide, tall, wide).multiplyScalar(1 - 0.3 * i);
    });
  }
  /** A lump: on its spot, all jelly; or gone flying, aside and up. */
  private sit(m: THREE.Mesh, i: number, on: number): void {
    const t = this.off[i], spot = SPOTS[i];
    m.visible = i < on || t < LEAVES;
    if (!m.visible) return;
    m.quaternion.setFromUnitVectors(OUT, spot);
    if (i < on) {
      const lands = Math.exp(-this.on * 7) * Math.cos(this.on * 24), sways = 0.05 * Math.sin(this.time * 11 + i * 2);
      m.position.copy(spot).multiplyScalar(RADIUS);
      m.scale.set(1 + 0.45 * lands + sways, 1 + 0.45 * lands - sways, Math.max(0.3, 1 - 0.6 * lands));
    } else {
      const k = t / LEAVES;
      m.position.copy(spot).multiplyScalar(RADIUS + 3.2 * k).add(this.at.set(spot.x * 1.6 * k, 2.4 * k - 3.4 * k * k, -1.2 * k));
      m.rotation.set(i + t * 13, t * 9, i);
      m.scale.setScalar((1 + 0.5 * k) * (1 - k * k));
    }
  }
  /** A thread, from low on the ball to the floor behind it: it stretches till it gives, and there is the next; off the floor, all of them straight down. */
  private stretch(i: number, there: boolean, high: number): void {
    const { x, z, at } = THREADS[i], strand = this.strands[i], foot = this.feet[i];
    strand.visible = foot.visible = there;
    if (!there) return;
    const k = (this.time / THREAD.every + at) % 1, floor = -RADIUS - high + 0.03;
    this.at.set(x, -0.3, z);
    this.to.set(x * (1.3 + 0.5 * k), floor, z - 0.25 - THREAD.long * k * k);
    foot.position.copy(this.to);
    const long = this.to.sub(this.at).length(), thin = 0.15 * (1 - 0.72 * k) * (1 - 0.5 * Math.min(1, high / THREAD.snaps));
    strand.position.copy(this.at);
    strand.quaternion.setFromUnitVectors(UP, this.to.divideScalar(long));
    strand.scale.set(thin, long, thin);
    foot.scale.set(0.2 * (1 - 0.35 * k), 0.035, 0.26 * (1 - 0.35 * k));
  }
}

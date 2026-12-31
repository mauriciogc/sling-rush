// The black hole (sim/hole.ts): a black disc as tall as a castle, seen from afar with its rings turning round it, the road broken in pieces that go spiralling into it; inside, all black, and at the far end another world opens. And which side of it everything is on: from one side, nothing of the other is there.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { holeOf, MOUTH } from '../sim/hole.ts';
import type { Race } from '../sim/race.ts';
import { onTrack, type Sample } from '../sim/track.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { luck } from './place.ts';
import { inked, painted } from './speed.ts';
import { glsl, SPEED, TOOLS } from './toon.ts';

const BLACK = 0x0a0612, GLOW = [0xfff0cd, 0xff9d3a, 0xd9582e, 0x7d2f5c]; // its rings, from the inside out
/** m: the rings that face you, from the black on; the flat ones, as far as they go, and how they lie, rad (low in front: you fly over them). */
const RINGS = { face: 88, flat: [68, 158], lies: 0.25 };
/** Pieces of the road: how many, how far from the middle they start and end, m, and s each takes from the edge to the mouth. */
const PIECES = { n: 70, far: 46, near: 17, time: 5.5 };
/** The world at its far end: from what share of the way through it opens, and by which it is all open. */
const OPENS = { from: 0.3, by: 0.95 };
/** How everyone goes in, as down a drain: round and round its middle, `turns` by the mouth and as many more inside, `out` m from their line; how much tighter than their way the thread they are drawn into coils, ×, so it shows; and m their head is pulled ahead. Only drawn: the camera stays on their line. */
const SWIRL = { before: 1.2, inside: 1.8, out: 3.4, coils: 1.45, ahead: 2.6 };
const LEAN = { most: 0.75, by: 0.7 }; // rad the camera leans over by its mouth, and by what share of the way through it is straight again

/** Which side of its hole things are on: 0 = before, 1 = after. */
export class Sides {
  readonly hole: { mouth: number; out: number } | null;
  /** Whether there are tubes of water, on each. */
  readonly flumes: boolean[];
  private from: number; // where it starts to draw you in
  private S: Sample[];
  constructor(S: Sample[]) {
    this.S = S;
    this.hole = holeOf(S);
    this.from = S.findIndex((f) => f.suck);
    this.flumes = [0, 1].map((side) => S.some((f, s) => !!f.flume && this.of(s) === side));
  }
  of(s: number): number {
    return this.hole && s >= this.hole.mouth ? 1 : 0;
  }
  /** That of something standing there, by the nearest metre of course. */
  at(p: THREE.Vector3): number {
    if (!this.hole) return 0;
    let best = Infinity, s = 0;
    for (let i = 0; i < this.S.length; i += 3) {
      const { x, y, z } = this.S[i].p, d = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2;
      if (d < best) (best = d), (s = i);
    }
    return this.of(s);
  }
  /** How far through it metre `s` is, 0..1. */
  through(s: number): number {
    return this.hole ? Math.max(0, Math.min(1, (s - this.hole.mouth) / (this.hole.out - this.hole.mouth))) : 0;
  }
  /** How whoever is `s` m along (and a bit) goes round: rad so far, m off their line, rad per m their thread coils, m their head is ahead, and how drawn out they are, 0..1. */
  swirl(s: number): { turn: number; out: number; curl: number; ahead: number; long: number } | null {
    if (!this.hole || s < this.from || s >= this.hole.out + 1) return null;
    const { mouth, out } = this.hole, near = Math.max(0, Math.min(1, (s - this.from) / (mouth - this.from))), k = Math.max(0, Math.min(1, (s - mouth) / (out - mouth))), ease = (x: number) => x * x * (3 - 2 * x);
    const goes = ease(Math.max(0, near * 1.4 - 0.4)) * (1 - ease(Math.max(0, k * 2.5 - 1.5)));
    const rate = s < mouth ? (3 * SWIRL.before * near ** 2) / (mouth - this.from) : SWIRL.inside / (out - mouth);
    return { turn: (SWIRL.before * near ** 3 + SWIRL.inside * k) * 2 * Math.PI, out: SWIRL.out * goes, curl: rate * 2 * Math.PI * SWIRL.coils, ahead: SWIRL.ahead * goes, long: near ** 1.5 };
  }
  /** rad the camera leans over there. */
  leans(s: number): number {
    const pull = this.S[Math.min(this.S.length - 1, s)].suck ?? 0, k = Math.max(0, 1 - this.through(s) / LEAN.by);
    return LEAN.most * pull * pull * k * k * (3 - 2 * k);
  }
}

const VERTEX = 'varying vec2 vOn; varying float vFar; void main() { vOn = uv; vec4 at = modelViewMatrix * vec4(position, 1.0); vFar = length(at.xyz); gl_Position = projectionMatrix * at; }';
/** Flat colours of its own, that nothing lights. `paint` sets `tone`; vOn = the uv. Far off it goes into the haze, as all else, only further away. */
const flat = (paint: string, side: THREE.Side, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
  side, uniforms, vertexShader: VERTEX, fragmentShader: `uniform float uTime, uOpen; varying vec2 vOn; varying float vFar; ${TOOLS}
  const float TURN = 6.28319;
  vec3 glow(float k) { return k < 0.25 ? ${glsl(GLOW[0])} : k < 0.5 ? ${glsl(GLOW[1])} : k < 0.78 ? ${glsl(GLOW[2])} : ${glsl(GLOW[3])}; }
  void main() { vec3 tone = ${glsl(BLACK)}; ${paint}
    gl_FragColor = vec4(mix(tone, ${glsl(SPEED.haze)}, smoothstep(330.0, 490.0, vFar)), 1.0);
    #include <colorspace_fragment>
  }`,
});
/** Strokes going round, band by band, pointed at both ends, the further out the fewer and the slower. vOn = place from the middle, -1..1 (1 = the outer edge); `IN` = where they begin. */
const strokes = (from: number, bands: number) => `
  float q = (length(vOn) - ${from.toFixed(3)}) / ${(1 - from).toFixed(3)}, band = floor(q * ${bands}.0), id = hash(vec2(band, 3.0)), n = floor(3.0 + 5.0 * id);
  if (q < 0.0 || q > 1.0) discard;
  float x = (atan(vOn.y, vOn.x) / TURN + 0.5) * n + uTime * n * (0.34 - 0.2 * q) * (0.8 + 0.4 * id), cell = mod(floor(x), n), f = fract(x), luck = hash(vec2(cell, band + 11.0));
  bool on = luck > 0.05 + 0.75 * q && abs(fract(q * ${bands}.0) - 0.5) < 0.52 * pow(sin(3.14159 * f), 0.45);
  if (!on && q > 0.3) discard;
  tone = on ? glow(q + 0.16 * (luck - 0.5)) : glow(0.25 + q);`;

/** A ring whose uv is the place from its middle, 1 = its outer edge. */
const ring = (from: number, to: number) => new THREE.RingGeometry(from, to, 96, 1).setAttribute('uv', new THREE.Float32BufferAttribute(Array.from(new THREE.RingGeometry(from, to, 96, 1).attributes.position.array).flatMap((x, i) => (i % 3 < 2 ? [x / to] : [])), 2));

export class Hole {
  readonly group = new THREE.Group();
  private outside = new THREE.Group(); // what you see until you are in
  private clock = { value: 0 };
  private open = { value: 0 };
  private pieces: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private at = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private size = new THREE.Vector3();
  private axis = new THREE.Vector3();

  private race: Race;
  private sides: Sides;

  constructor(race: Race, sides: Sides) {
    this.race = race;
    this.sides = sides;
    const { mouth, out } = sides.hole!, S = race.track.samples, own = { uTime: this.clock, uOpen: this.open }, { outside } = this;
    const stand = (o: THREE.Object3D, s: number) => (o.position.copy(onTrack(S[s], 0, S[s].mid)), o.quaternion.copy(qBasis(scale(S[s].right, -1), S[s].up, S[s].fwd)));
    // the black, a hole in its middle where you go in, no telling where; its rings, facing you; and those that lie flat
    const facing = (g: THREE.BufferGeometry, m: THREE.Material, z = 0) => outside.add(new THREE.Mesh(g.rotateY(Math.PI).translate(0, 0, z), m));
    facing(new THREE.RingGeometry(MOUTH.r - 0.5, MOUTH.black + 1, 96), flat('', THREE.DoubleSide, own));
    facing(ring(MOUTH.black, RINGS.face), flat(strokes(MOUTH.black / RINGS.face, 5), THREE.DoubleSide, own), 0.5);
    // (none right behind the black: it would cross the way through)
    const lying = new THREE.Mesh(ring(RINGS.flat[0], RINGS.flat[1]).rotateX(Math.PI / 2 - RINGS.lies), flat(`if (vOn.y > 0.0 && abs(vOn.x) < 0.25) discard; ${strokes(RINGS.flat[0] / RINGS.flat[1], 9)}`, THREE.DoubleSide, own));
    outside.add(lying);
    stand(outside, mouth);
    // inside: black all round, threads of light rushing by, and at its end the iris
    const N = 40, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let s = mouth; s <= out; s++) for (let k = 0; k <= N; k++) {
      const f = S[Math.min(s, out - 1)], a = (k / N) * 2 * Math.PI, r = f.shaft! + (s === mouth ? 0.5 : 0), p = onTrack(f, Math.sin(a) * r, f.mid - Math.cos(a) * r);
      pos.push(p.x, p.y, p.z), uv.push(k / N, s - mouth);
      if (k && s > mouth) { const v = pos.length / 3 - 1; idx.push(v, v - 1, v - N - 1, v - 1, v - N - 2, v - N - 1); }
    }
    const tube = new THREE.BufferGeometry();
    tube.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), tube.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)), tube.setIndex(idx);
    this.group.add(new THREE.Mesh(tube, flat(`
      float x = vOn.x * 34.0 + vOn.y * 0.2, lane = mod(floor(x), 34.0), y = (vOn.y - uTime * 70.0) / 46.0 + hash(vec2(lane, 1.0)) * 9.0, luck = hash(vec2(lane, floor(y))), f = fract(y);
      if (luck > 0.72 && vOn.y > 5.0 && abs(fract(x) - 0.5) < 0.2 * sin(3.14159 * f)) tone = glow(fract(luck * 17.0));`, THREE.DoubleSide, own)));
    const iris = new THREE.Mesh(ring(0.01, MOUTH.end + 1), flat(`
      float r = length(vOn), rim = uOpen * 1.12;
      if (r < rim - 0.1) discard;
      if (uOpen > 0.0 && r < rim) tone = glow((rim - r) * 5.0);`, THREE.DoubleSide, own));
    stand(iris, out - 1);
    this.group.add(iris, outside);
    // the road, in pieces
    this.pieces = new THREE.InstancedMesh(slab(), painted(SPEED.shade), PIECES.n);
    this.pieces.frustumCulled = false;
    outside.add(this.pieces);
  }

  update(time: number, s: number): void {
    const { mouth, out } = this.sides.hole!, far = mouth - s;
    this.group.visible = far < 700 && s < out + 30;
    if (!this.group.visible) return;
    this.clock.value = time;
    this.outside.visible = s < mouth + 14; // (until the camera is in too)
    this.open.value = Math.max(0, Math.min(1, (this.sides.through(s) - OPENS.from) / (OPENS.by - OPENS.from))) ** 1.6;
    if (!this.outside.visible) return;
    const { m, at, q, size, axis } = this, long = this.race.track.samples.findIndex((f) => f.suck) - mouth;
    for (let i = 0; i < PIECES.n; i++) {
      // (each its own time: round, and in, ever faster)
      const k = (time / PIECES.time + luck(i)) % 1, on = k * k, r = THREE.MathUtils.lerp(PIECES.far, PIECES.near, on) * (0.85 + 0.6 * luck(i + 40) * (1 - on)), a = luck(i + 80) * 2 * Math.PI + 7.5 * on;
      at.set(Math.cos(a) * r, Math.sin(a) * r, THREE.MathUtils.lerp(long, 4, on));
      q.setFromAxisAngle(axis.set(luck(i + 1) - 0.5, luck(i + 2) - 0.5, luck(i + 3) - 0.5).normalize(), time * (0.7 + 1.6 * luck(i + 4)));
      const big = (0.5 + 0.9 * luck(i + 120)) * Math.min(1, k * 8) * (1 - 0.5 * on);
      this.pieces.setMatrixAt(i, m.compose(at, q, size.set(big, big, big * (1 + 2 * on))));
    }
    this.pieces.instanceMatrix.needsUpdate = true;
  }
}

/** A piece of road, broken off: its floor, the ivory of its rail along one side. */
function slab(): THREE.BufferGeometry {
  const all = [inked(new THREE.BoxGeometry(6, 0.8, 7), 'dim'), inked(new THREE.BoxGeometry(5.6, 0.1, 0.5).translate(0, 0.45, 1.2), 'mark'), inked(new THREE.BoxGeometry(5.6, 0.1, 0.5).translate(0, 0.45, -1.8), 'mark'), inked(new THREE.BoxGeometry(0.9, 1.9, 7).translate(3.1, 0.3, 0), 'petrol'), inked(new THREE.BoxGeometry(1.1, 0.35, 7).translate(3.1, 1.4, 0), 'ivory')];
  return mergeGeometries(all);
}

// The menu's ramp, and what the loading is seen as: the trail of the logo made into a course. It shoots out of the logo, goes by under the ring and winds down for as long as the course takes, being drawn just ahead of whoever rolls on it; then a sea of clouds comes up to it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { luck } from './place.ts';
import { glsl, SPEED, toon } from './toon.ts';

/** m to the right, up and ahead of the menu's middle. */
const WAY = [[-1.65, 6.45, -12.6], [0.3, 4, -10.2], [2.3, 1, -6], [3.2, -0.9, 0], [3.4, -4.8, 9], [-1.5, -12, 20], [-9.5, -21, 32], [-11.5, -31, 45]];
/** From there on, the same bends again and again: where they start, m down and ahead each time, and to each side. */
const ROUND = { from: [-4, -41, 58], down: 60, ahead: 78, aside: 10.4 };
const HALF = 4.5, THICK = 0.9, OPENS = 17; // m; and how long it takes to be that wide, from the tip at the logo
const TONES = { core: 0xffd21f, edge: 0xff8a1f, dash: 0xfff6dc, under: 0xd95f16 }; // (the logo's)
/** The clouds it goes into: how high their tops are, if the course is ready in time; if not, they stay so many m below whoever rolls. */
const CLOUDS = -56, KEEPS = 42;

export interface Spot { p: THREE.Vector3; fwd: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3 }

export class Ramp {
  readonly group = new THREE.Group();
  /** How high the tops of the clouds are now. */
  sea = CLOUDS;
  private first: Spot[] = []; // every metre or so: the way in, with its first round,
  private round: Spot[] = []; // and one more, which is every other
  private from = 0; // the metre they start at, and how long each is
  private long = 0;
  private trail: THREE.Mesh;
  private rounds: { mesh: THREE.Mesh; from: { value: number } }[];
  private clouds: THREE.Mesh;
  private uniforms = { uHead: { value: 0 }, uTail: { value: 0 }, uTime: { value: 0 } };

  constructor() {
    const { from, down, ahead, aside } = ROUND, bends = Array.from({ length: 19 }, (_, i) => [from[0] + aside * Math.sin((i * Math.PI) / 3), from[1] - (down * i) / 6, from[2] + (ahead * i) / 6]);
    const way = new THREE.CatmullRomCurve3([...WAY, ...bends].map(([x, y, z]) => new THREE.Vector3(-x, y, z)), false, 'centripetal');
    way.arcLengthDivisions = 3000;
    const all = way.getLength(), Y = new THREE.Vector3(0, 1, 0), on = (s: number) => way.getPointAt(Math.max(0, Math.min(1, s / all))), dir = (s: number) => on(s + 0.7).sub(on(s - 0.7)).normalize();
    const reaches = (z: number) => { let a = 0, b = all; for (let i = 0; i < 40; i++) on((a + b) / 2).z < z ? (a = (a + b) / 2) : (b = (a + b) / 2); return a; };
    this.from = reaches(from[2] + ahead);
    this.long = reaches(from[2] + 2 * ahead) - this.from;
    const spot = (s: number): Spot => {
      // (it leans into its bends)
      const a = dir(s - 9), b = dir(s + 9), turns = Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z), fwd = dir(s);
      const right = fwd.clone().cross(Y).normalize().applyAxisAngle(fwd, THREE.MathUtils.clamp(turns * 0.8, -0.45, 0.45));
      return { p: on(s), fwd, right, up: right.clone().cross(fwd) };
    };
    const cut = (s0: number, long: number) => { const n = Math.round(long); return Array.from({ length: n + 1 }, (_, i) => spot(s0 + (long * i) / n)); };
    this.first = cut(0, this.from);
    this.round = cut(this.from, this.long);
    this.trail = this.draw(this.first, this.from, true, { value: 0 });
    this.rounds = [0, 1, 2].map(() => { const at = { value: 0 }; return { mesh: this.draw(this.round, this.long, false, at), from: at }; });
    this.clouds = this.heap(this.first.find((x) => x.p.y < CLOUDS)!.p);
    this.group.add(this.trail, ...this.rounds.map((x) => x.mesh), this.clouds);
  }

  /** At metre `s`, however far, and `lat` to the right. */
  at(s: number, lat = 0, up = 0): Spot {
    const n = Math.floor((s - this.from) / this.long), again = n >= 0, all = again ? this.round : this.first, last = all.length - 1;
    const x = Math.max(0, Math.min(last - 1e-4, again ? ((s - this.from - n * this.long) / this.long) * last : (s / this.from) * last)), i = Math.floor(x), k = x - i, [a, b] = [all[i], all[i + 1]], mix = (n: 'p' | 'fwd' | 'right' | 'up') => a[n].clone().lerp(b[n], k);
    const spot = { p: mix('p'), fwd: mix('fwd').normalize(), right: mix('right').normalize(), up: mix('up').normalize() };
    if (again) spot.p.add(this.step(n));
    spot.p.addScaledVector(spot.right, lat).addScaledVector(spot.up, up);
    return spot;
  }
  private step(n: number): THREE.Vector3 {
    return new THREE.Vector3(0, -ROUND.down * n, ROUND.ahead * n);
  }
  /** The clouds, for whoever is that high: until the course is `ready` they get no nearer. */
  await(y: number, ready: boolean): void {
    if (!ready) this.lay(Math.min(this.sea, y - KEEPS));
  }
  /** As at first. */
  reset(): void {
    this.lay(CLOUDS);
    this.update(0, 0, 0);
  }
  private lay(sea: number): void {
    this.sea = sea;
    this.clouds.position.set(0, sea - CLOUDS, ((CLOUDS - sea) * ROUND.ahead) / ROUND.down);
  }
  /** There is ramp from metre `tail` to metre `head`. */
  update(time: number, tail: number, head: number): void {
    this.uniforms.uTime.value = time;
    this.uniforms.uTail.value = tail;
    this.uniforms.uHead.value = head;
    this.trail.visible = head > 0 && tail < this.from;
    const n = Math.max(0, Math.floor((tail - this.from) / this.long));
    this.rounds.forEach(({ mesh, from }, i) => {
      from.value = this.from + (n + i) * this.long;
      mesh.visible = head > from.value;
      mesh.position.copy(this.step(n + i));
    });
  }

  /** `long` m of it, from metre `uFrom` on; `opens` = out of the logo. */
  private draw(spots: Spot[], long: number, opens: boolean, uFrom: { value: number }): THREE.Mesh {
    const pos: number[] = [], on: number[] = [], face: number[] = [], p = new THREE.Vector3();
    const ring = spots.map(({ p: mid, right, up }, i) => {
      const s = (i * long) / (spots.length - 1), k = opens ? Math.min(1, s / OPENS) : 1, half = 0.1 + (HALF - 0.1) * (k * k * (3 - 2 * k)) ** 1.3, thick = THICK * (0.1 + 0.9 * k);
      return [[-half, 0], [half, 0], [half * 0.9, -thick], [-half * 0.9, -thick]].map(([x, y]) => ({ at: p.copy(mid).addScaledVector(right, x).addScaledVector(up, y).toArray(), lat: x, s, half }));
    });
    for (let s = 0; s + 1 < ring.length; s++) for (let k = 0; k < 4; k++) {
      const [a, b, c, d] = [ring[s][k], ring[s][(k + 1) % 4], ring[s + 1][(k + 1) % 4], ring[s + 1][k]];
      for (const x of [a, b, c, a, c, d]) pos.push(...x.at), on.push(x.lat, x.s, x.half, k === 2 ? 1 : 0), face.push(k % 2) /* (painted under it too: out of the logo it is seen from below) */;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
    g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
    g.computeVertexNormals();
    const paint = `
      float s1 = vOn.y + uFrom, across1 = abs(vOn.x) / vOn.z, lane = floor(vOn.x * 0.8), id = hash(vec2(lane, 3.0));
      // (both its ends in long tips, as the logo's)
      float tip = 6.0 * hash(vec2(floor(vOn.x * 0.9), 5.0)) + 5.0 * abs(fract(vOn.x * 0.9) - 0.5) + 2.2 * abs(vOn.x);
      if (s1 > uHead - tip || s1 < uTail + tip) discard;
      tone = mix(${glsl(TONES.core)}, ${glsl(TONES.edge)}, cut(0.66, across1));
      float dash = step(fract(s1 / (16.0 + 9.0 * id) - uTime * 0.5 + id * 7.0), 0.4) * (1.0 - cut(0.09, abs(fract(vOn.x * 0.8) - 0.5)));
      tone = mix(tone, ${glsl(TONES.dash)}, dash * step(0.35, id) * step(across1, 0.62) * (1.0 - far));
      tone = mix(tone, ${glsl(TONES.under)}, step(0.5, vFace));
      unshaded = step(1.5, vFace + 2.0 * vOn.w);`;
    const mat = toon(TONES.core, { uniforms: { ...this.uniforms, uFrom }, vary: 'vec4 vOn; float vFace;', vertex: 'vOn = aOn; vFace = aFace;', paint, shade: [0.86, 0.68, 0.62] }), mesh = new THREE.Mesh(g, mat);
    mat.side = THREE.DoubleSide;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Heaps of round puffs all about where it goes in. */
  private heap(into: THREE.Vector3): THREE.Mesh {
    const puff = new THREE.IcosahedronGeometry(1, 3), all: THREE.BufferGeometry[] = [];
    puff.computeVertexNormals();
    const tall = puff.attributes.position; // (white on top, and pale below, as those of the sky)
    puff.setAttribute('aFace', new THREE.Float32BufferAttribute(Array.from({ length: tall.count }, (_, i) => tall.getY(i)), 1));
    for (let i = 0; i < 130; i++) {
      const a = i * 2.39996, far = 9 * Math.sqrt(i), r = 7 + 9 * luck(i * 3 + 1) + far * 0.05;
      all.push(puff.clone().scale(r, r * 0.62, r).translate(into.x + Math.cos(a) * far, CLOUDS - r * 0.62 + 9 * (luck(i * 5 + 2) - 0.5), into.z + Math.sin(a) * far));
    }
    return new THREE.Mesh(mergeGeometries(all), toon(0xffffff, { vary: 'float vFace;', vertex: 'vFace = aFace;', paint: `tone = mix(${glsl(SPEED.cloudShade)}, tone, cut(0.5, vFace)); unshaded = 1.0;` }));
  }
}

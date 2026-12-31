// What the worlds share to set things beside the course.
import * as THREE from 'three';
import type { Race } from '../sim/race.ts';
import { onTrack, type Sample } from '../sim/track.ts';
import { add, scale, type V3 } from '../sim/vec.ts';
import { glsl, INK, toon, type World } from './toon.ts';

/** What stands on a wall every so often (a clamp, a post): its metre, its side, m out from the wall's inside, and m from the floor to its top. */
export interface Post { s: number; side: number; out: number; top: number }

export const DEPTH = 150; // m what stands beside the course goes down

/** GLSL with the names of the colours turned into those of a world. */
export const inks = (w: World, s: string): string => Object.entries({ FLOORDARK: w.floorDark, FLOORLINE: w.floorLine, FLOOR: w.floor, WALLDARK: w.wallDark, WALLLINE: w.wallLine, WALL: w.wall, LIP: INK.lip, LINE: INK.boostLine, HAZE: w.haze }).reduce((t, [k, c]) => t.replace(new RegExp(`\\b${k}\\b`, 'g'), glsl(c)), s);

/** Down into the clouds, step by step. vOn.x = m below the camera, vOn.y = its place along something. */
export const MIST = `
  float mist = vOn.x + 5.0 * noise(vec2(vOn.y * 0.12, 1.0));
  tone = mix(tone, HAZE, 0.3 * cut(26.0, mist) + 0.3 * cut(40.0, mist) + 0.4 * cut(58.0, mist));`;

/** Always the same "luck" for the same thing. */
export const luck = (n: number): number => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** Whether two places are less than `d` m apart, seen from above. (Most are far: told at once.) */
export const close = (a: { x: number; z: number }, b: { x: number; z: number }, d: number): boolean => Math.abs(a.x - b.x) < d && Math.abs(a.z - b.z) < d && Math.hypot(a.x - b.x, a.z - b.z) < d;

const CELL = 40; // m
const maps = new WeakMap<Sample[], { cells: Map<number, number[]>; widest: number }>();
const cell = (x: number, z: number): number => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
/** Whether the course goes by less than `d` m from a place, its edges counted, seen from above; only the parts of it `which` says. (By a map of it: going over every metre each time, building took half a second more.) */
export function passes(S: Sample[], p: { x: number; z: number }, d: number, which: (f: Sample, s: number) => boolean = () => true): boolean {
  let map = maps.get(S);
  if (!map) {
    map = { cells: new Map(), widest: Math.max(...S.map((f) => f.half)) };
    for (const [s, f] of S.entries()) {
      const c = cell(f.p.x, f.p.z), some = map.cells.get(c);
      some ? some.push(s) : map.cells.set(c, [s]);
    }
    maps.set(S, map);
  }
  const far = map.widest + d;
  for (let x = p.x - far; x < p.x + far + CELL; x += CELL) for (let z = p.z - far; z < p.z + far + CELL; z += CELL) {
    if (map.cells.get(cell(x, z))?.some((s) => close(S[s].p, p, S[s].half + d) && which(S[s], s))) return true;
  }
  return false;
}

/** Finds room for things `r` wide, `off` m from the edge at metre `s`: null where the course, any of it, or another thing is in the way. */
export function room(race: Race): (s: number, side: number, r: number, off: number) => V3 | null {
  const S = race.track.samples, hands = race.traps.filter((x) => x.def.kind === 'hand'); // (nothing where a clock's hands go round)
  const taken = hands.map((x) => ({ x: x.pose(0).p.x, z: x.pose(0).p.z, r: x.reach + 10 }));
  return (s, side, r, off) => {
    const f = S[s], p = onTrack({ ...f, curl: 0 }, side * (f.half + r + off));
    if (passes(S, p, r + 1.5) || taken.some((b) => close(b, p, b.r + r))) return null;
    taken.push({ x: p.x, z: p.z, r });
    return p;
  };
}

/** A floating island, bare: faceted rock, and a cap of grass hanging ragged over it. */
export function floating(r: number, seed: number, shade: number[]): THREE.Group {
  const g = new THREE.Group(), N = 13;
  const lathe = (outline: [number, number][], bend: (face: number, row: number) => [number, number]) => {
    const q = new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), N), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [k, up] = bend(Math.floor(i / outline.length) % N, i % outline.length);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) + up, p.getZ(i) * k);
    }
    const flat = q.toNonIndexed();
    flat.computeVertexNormals();
    return flat;
  };
  const rim = (face: number) => 1 - 0.2 * luck(seed + face * 7);
  const rock = lathe([[0, -r * 1.25], [r * 0.42, -r * 0.98], [r * 0.76, -r * 0.5], [r * 0.93, -r * 0.12], [r * 0.93, 0]], (face, row) => [rim(face) * (row > 2 ? 1 : 1 - 0.3 * luck(seed + face * 3 + row)), row && row < 3 ? r * 0.18 * (luck(seed + face * 5 + row) - 0.5) : 0]);
  const grass = lathe([[r * 0.9, -r * 0.13], [r * 1.02, -r * 0.1], [r * 1.02, 0], [r * 0.9, r * 0.07], [0, r * 0.12]], (face, row) => [rim(face), row < 2 ? -r * 0.13 * luck(seed + face * 11) : 0]);
  // (a few of its faces lighter)
  rock.setAttribute('aFace', new THREE.Float32BufferAttribute(Array.from({ length: rock.attributes.position.count }, (_, i) => (luck(seed + Math.floor(i / 6) * 1.7) > 0.62 ? 1 : 0)), 1));
  g.add(new THREE.Mesh(rock, toon(0x4f80ba, { shade: [0.86, 0.86, 0.92], vary: 'float vFace;', vertex: 'vFace = aFace;', paint: `tone = mix(tone, ${glsl(0x7ba7d8)}, step(0.5, vFace));` })), new THREE.Mesh(grass, toon(0xb4d432, { shade })));
  return g;
}

/** Takes out of the scene what is too far to be seen, and puts it back as you come near: what a frame costs must not grow with the length of the course. */
export class Nearby {
  private all: { o: THREE.Object3D; into: THREE.Object3D; at: THREE.Vector3; r: number; side: number }[] = [];

  /** From now on, whatever is in `into` and not in `before`. `side` = which side of a black hole it is on, by where it stands: it is only there from that one. */
  take(into: THREE.Object3D, before: Set<THREE.Object3D>, side: (p: THREE.Vector3) => number): void {
    for (const o of into.children) {
      if (before.has(o)) continue;
      const all = new THREE.Sphere().makeEmpty(), one = new THREE.Sphere();
      o.updateWorldMatrix(true, true);
      o.traverse((m) => {
        if (!(m instanceof THREE.Mesh)) return;
        if (m instanceof THREE.InstancedMesh) m.computeBoundingSphere();
        else if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        all.union(one.copy((m instanceof THREE.InstancedMesh ? m.boundingSphere : m.geometry.boundingSphere)!).applyMatrix4(m.matrixWorld));
      });
      if (!all.isEmpty()) this.all.push({ o, into, at: all.center, r: all.radius + SEEN.moves, side: side(all.center) });
    }
  }
  /** Whatever it looks after, in the scene or out of it. */
  get things(): THREE.Object3D[] {
    return this.all.map((x) => x.o);
  }
  update(eye: THREE.Vector3, here: number): void {
    for (const { o, into, at, r, side } of this.all) {
      const near = side === here && eye.distanceToSquared(at) < (SEEN.far + r) ** 2;
      if (near !== !!o.parent) near ? into.add(o) : into.remove(o);
    }
  }
}
const SEEN = { far: 800, moves: 40 }; // m: the camera sees 500 ahead, and further into its corners; and how far a thing may go from where it was built

/** Drops thrown up by whatever goes through water or mud, `most` of them at once. */
export class Drops {
  readonly mesh: THREE.InstancedMesh;
  private flying: { p: THREE.Vector3; v: THREE.Vector3; left: number; size: number }[];
  private next = 0;
  private m = new THREE.Matrix4();

  /** `glows` = how much of its colour it keeps in the shade. */
  constructor(color: number, most: number, glows = 0) {
    this.flying = Array.from({ length: most }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), left: 0, size: 0 }));
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color, roughness: 0.4, emissive: color, emissiveIntensity: glows }), most);
    this.mesh.frustumCulled = this.mesh.visible = false;
  }
  /** `n` of them at `p`, by something going at `v`, m/s; `size` = the radius of the smallest. */
  splash(p: V3, v: V3, up: V3, n: number, force: number, size = 0.04): void {
    const r = () => Math.random() - 0.5;
    for (let i = 0; i < n; i++) {
      const d = this.flying[(this.next = (this.next + 1) % this.flying.length)];
      const go = add(scale(v, 0.35 + Math.random() * 0.5), up, force * (0.35 + Math.random() * 0.65));
      d.p.set(p.x + r(), p.y, p.z + r());
      d.v.set(go.x + r() * force, go.y, go.z + r() * force);
      d.left = 0.35 + Math.random() * 0.3;
      d.size = size + Math.random() * 0.08;
    }
  }
  update(dt: number): void {
    if (!(this.mesh.visible = this.flying.some((d) => d.left > 0))) return;
    this.flying.forEach((d, i) => {
      if (d.left > 0) (d.left -= dt), (d.v.y -= 22 * dt), d.p.addScaledVector(d.v, dt);
      const k = d.left > 0 ? d.size * Math.min(1, d.left * 5) : 0;
      this.mesh.setMatrixAt(i, this.m.makeScale(k, k, k).setPosition(d.p));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

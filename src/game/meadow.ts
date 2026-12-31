// The meadow: a road of golden earth between low banks. Its edge has the shape of every other section's, in its own stuff: a rail of grass hanging ragged over bare earth, and wooden posts bound in iron. Beside it, islets with broad trees and flowers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { onTrack, type Sample } from '../sim/track.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { floating, luck, room, type Post } from './place.ts';
import { Tipping } from './tipping.ts';
import { inked, island, NAMES, painted, piers, pillars, type Ink } from './speed.ts';
import { glsl, MEADOW, toon } from './toon.ts';

const GRASS = { back: 0x9dc22c, backPatch: 0x8db428 }; // (the grass you roll on: a little deeper than the rest)
/** As the canyon's in land.ts: floor (0), walls (1), the rest (2). vOn = lat, metre, height, the wall's height there; on the floor, the last two are half its width and how much of a hump's back it is. */
export const MEADOW_COURSE = `
  if (vFace < 0.5) {
    tone = mix(FLOOR, FLOORDARK, cut(0.5, abs(fract(vOn.y / 14.0) - 0.5) * 2.0));
    if (vOn.w > 0.01) { // (the back of a hump, where to come down: grass, its edge ragged)
      vec3 grass = mix(${glsl(GRASS.back)}, ${glsl(GRASS.backPatch)}, cut(0.56, noise(vOn.xy * vec2(0.22, 0.13))));
      float blade = abs(fract(vOn.x * 0.42 + 0.6 * noise(vec2(vOn.x * 0.7, 2.0))) - 0.5) * 2.0;
      tone = mix(tone, grass, cut(0.12 + 0.13 * blade * noise(vec2(vOn.x * 0.9, 7.0)), vOn.w));
    }
  } else if (vFace < 1.5) { // bare earth, in uneven slabs; here and there a notch
    float x = vOn.y * 0.3 + 37.4 * step(0.0, vOn.x) + 1.5 * noise(vec2(vOn.y * 0.17, 5.0)), id = floor(x), f = fract(x), luck1 = hash(vec2(id, 1.0)), up = vOn.z / max(0.5, vOn.w);
    float slab = step(mix(0.2, 0.8, luck1) + (up - 0.5) * (luck1 - 0.5) * 1.1, f);
    tone = mix(WALL, WALLDARK, 0.55 * step(0.5, hash(vec2(id + slab * 0.5, 4.0))) * (1.0 - 0.6 * far));
    float high = 0.25 + 0.35 * hash(vec2(id, 8.0)), notch = abs(f - 0.3 - 0.4 * luck1);
    tone = mix(tone, WALLLINE, step(0.62, hash(vec2(id, 6.0))) * (1.0 - cut(0.13 * (1.0 - up / high), notch)) * (1.0 - far));
    tone = mix(tone, WALLLINE, 1.0 - cut(0.1, vOn.z));
  } else tone = WALLDARK;`;
/** The same, of a wooden bridge: planks across, no two joints in line; its walls of long boards. */
export const BRIDGE = `
  if (vFace < 0.5) {
    float row = floor(vOn.y / 1.6), x = vOn.x / 9.0 + hash(vec2(row, 2.0)), id = hash(vec2(floor(x), row));
    tone = mix(${glsl(0xe9a349)}, ${glsl(0xdc933d)}, step(0.55, id));
    tone = mix(tone, ${glsl(0xb06e2e)}, max(cut(0.93, abs(fract(vOn.y / 1.6) - 0.5) * 2.0), cut(0.988, abs(fract(x) - 0.5) * 2.0)) * (1.0 - far));
    tone = mix(tone, ${glsl(0xc98238)}, cut(0.8, noise(vec2(vOn.x * 0.35 + id * 30.0, vOn.y * 3.2))) * (1.0 - far));
  } else if (vFace < 1.5) {
    tone = mix(${glsl(0xb96d30)}, ${glsl(0xa55d29)}, step(0.5, hash(vec2(floor(vOn.y / 6.0), floor(vOn.z / 0.7)))));
    tone = mix(tone, ${glsl(0x6f3c1e)}, max(1.0 - cut(0.14, vOn.z), cut(0.9, abs(fract(vOn.z / 0.7) - 0.5) * 2.0) * (1.0 - far)));
  } else tone = ${glsl(0x985127)};`;

const POST = 18; // m from one post to the next, as everywhere
const Y = new THREE.Vector3(0, 1, 0);
const v3 = (p: unknown) => new THREE.Vector3().copy(p as THREE.Vector3);
/** Its section: [m out from the wall's inside, m over the wall's top], and what each piece from there on is painted. */
const RAIL: [number, number, Ink][] = [[-0.26, -0.12, 'grass'], [0.04, 0.2, 'grass'], [0.78, 0.2, 'grass'], [1.06, -0.12, 'fringe'], [1.06, -0.55, 'fringe'], [0.4, -0.7, 'fringe']];
const BEAM: Ink[] = ['plank', 'woodPale', 'plank', 'plankDark', 'plankDark', 'plankDark']; // (a wooden bridge's)

/** Where the floor goes on well below, in a huge jump: the first metre down there. */
const edges = (race: Race, s0: number, s1: number): number[] => race.track.cliffs.filter((s) => s > s0 && s < s1);

/** The rail along both walls, the grass hanging from it, and the posts; over a floor that tips, a wooden beam. Open where things cross. */
function rails(race: Race, s0: number, s1: number, tipping: Tipping[], posts: Post[]): THREE.Mesh {
  const lanes = race.traps.flatMap(({ def, s }) => (def.kind === 'traffic' ? [{ s, half: def.hz + 1.2 }] : []));
  const S = race.track.samples, tips = (s: number) => !!race.tiltAt(Math.floor(s)), falls = edges(race, s0, s1), over = (a: number, b = a) => falls.some((d) => a < d && b > d - 1), crossed = (s: number) => over(s) || lanes.some((x) => Math.abs(x.s - s) < x.half), pos: number[] = [], face: number[] = [], all: THREE.BufferGeometry[] = [];
  const at = (s: number, side: number, out: number, up: number) => { // (between two samples too)
    const i = Math.min(S.length - 2, Math.floor(s)), p = (f: Sample) => v3(onTrack(f, side * (f.half + out), f.wall + up));
    return p(S[i]).lerp(p(S[i + 1]), Math.min(1, s - i));
  };
  const quad = (q: THREE.Vector3[], side: number, ink: Ink) => {
    for (const k of side < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pos.push(q[k].x, q[k].y, q[k].z), face.push(NAMES.indexOf(ink));
  };
  for (const side of [-1, 1]) {
    const ring = (s: number) => RAIL.map(([out, up]) => at(s, side, out, up));
    for (let s = s0, a = ring(s0); s < s1; s++) {
      const b = ring(s + 1), open = crossed(s + 0.5);
      if (!open) for (let k = 1; k < RAIL.length; k++) quad([a[k - 1], b[k - 1], b[k], a[k]], side, tips(s) ? BEAM[k - 1] : RAIL[k - 1][2]);
      for (const [q, ends] of [[a, !open && crossed(s - 0.5)], [b, !open && crossed(s + 1.5)]] as const) if (ends) for (const way of [side, -side]) quad([q[0], q[1], q[2], q[5]], way, 'fringe'), quad([q[2], q[3], q[4], q[5]], way, 'fringe');
      a = b;
    }
    // the grass hanging over the bank: long and short, close and far apart, at times hardly any; and its shade on the earth
    const blades: [number, number][] = [];
    for (let s = s0, i = 0; s < s1; i++) {
      const l = (k: number) => luck(s0 + i * 1.37 + side * 0.5 + k), calm = luck(Math.floor(s / 9) + side * 31);
      blades.push([s, i % 2 ? 0.36 + 0.7 * l(1) * (0.4 + calm) : 0.18 + 0.2 * l(2)]);
      s += 0.4 + (0.5 + 1.8 * calm) * l(3);
    }
    blades.push([s1, 0.3]);
    const hang = (inward: number, more: number, along: number, ink: Ink) => blades.slice(1).forEach(([b, deepB], i) => {
      const [a, deepA] = blades[i], low = Math.min(1, S[Math.floor(a)].wall / 1.6), p = (s: number, up: number) => at(Math.min(s1, s + along), side, -inward, up);
      if (tips(a) || tips(b) || crossed(a) || crossed(b) || over(a, b)) return;
      quad([p(a, -(deepA + more) * low), p(b, -(deepB + more) * low), p(b, -0.1), p(a, -0.1)], side, ink); // (shorter on a low wall)
    });
    hang(0.27, 0, 0, 'fringe'), hang(0.07, 0.3, 0.25, 'earthShade');
    const n = Math.max(1, Math.round((s1 - s0 - 4) / POST));
    for (let i = 0; i <= n; i++) {
      const s = Math.round(s0 + 2 + ((s1 - s0 - 4) * i) / n), f = S[s];
      if (crossed(s)) continue;
      if (!tips(s)) posts.push({ s, side, out: 0.4, top: f.wall + 0.9 });
      const H = f.wall + 0.7, m = new THREE.Matrix4().compose(v3(onTrack(f, side * (f.half + 0.4), 0)), new THREE.Quaternion().copy(qBasis(scale(f.right, -1), f.up, f.fwd)), new THREE.Vector3(1, 1, 1));
      const box = (x: number, y: number, z: number, up: number, ink: Ink) => inked(new THREE.BoxGeometry(x, y, z).translate(0, up, 0), ink);
      all.push(...[
        box(1.6, H, 1.3, H / 2, 'plank'), box(1.8, 0.3, 1.5, 0.12, 'plankDark'), box(1.76, 0.62, 1.46, H - 0.62, 'teal'), box(1.86, 0.26, 1.56, H + 0.1, 'plank'),
        ...[-0.4, 0.4].map((z) => inked(new THREE.SphereGeometry(0.14, 10, 6).translate(side * 0.9, H - 0.62, z), 'rivet')),
      ].map((g) => g.applyMatrix4(m)));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  g.computeVertexNormals();
  const whole = mergeGeometries([g, ...all]), mesh = new THREE.Mesh(whole, painted([0.72, 0.62, 0.62]));
  for (const t of race.tilts) if (t.s0 >= s0 && t.s0 < s1) tipping.push(new Tipping(race, t, whole)), (mesh.frustumCulled = false);
  mesh.receiveShadow = true;
  return mesh;
}

/** Leaves in two tones: light on the faces that look up, deep on the rest. */
function leafy(g: THREE.BufferGeometry, light: Ink, deep: Ink, from = 0.2): THREE.BufferGeometry {
  const f = g.index ? g.toNonIndexed() : g;
  f.computeVertexNormals();
  inked(f, deep);
  const n = f.attributes.normal, face = f.attributes.aFace;
  for (let i = 0; i < n.count; i++) if (n.getY(i) > from) face.setX(i, NAMES.indexOf(light));
  return f;
}
/** A broad tree, about 1 across its crown and 1 tall: a stout trunk that spreads at its foot, boughs, and a few flat cushions of leaves. */
function tree(seed: number): THREE.BufferGeometry {
  const all: THREE.BufferGeometry[] = [];
  const bough = (from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number) => {
    const d = to.clone().sub(from), g = new THREE.CylinderGeometry(r1, r0, d.length(), 6).translate(0, d.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())).translate(from.x, from.y, from.z).toNonIndexed();
    g.computeVertexNormals();
    all.push(inked(g, 'bark'));
  };
  const lean = 0.1 * (luck(seed) - 0.5), fork = new THREE.Vector3(lean, 0.42, 0), knee = new THREE.Vector3(lean * 0.3, 0.12, 0);
  bough(new THREE.Vector3(0, -0.08, 0), knee, 0.15, 0.085), bough(knee, fork, 0.085, 0.065);
  // (its cushions: one in the middle, the rest round it, lower)
  const n = 4, crowns = [{ x: lean, y: 0.86, z: 0, r: 0.34 }, ...Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.6 * luck(seed + i)) / n) * 2 * Math.PI;
    return { x: lean + Math.cos(a) * 0.27, y: 0.68 + 0.09 * luck(seed + i + 5), z: Math.sin(a) * 0.27, r: 0.25 + 0.07 * luck(seed + i + 9) };
  })];
  crowns.forEach(({ x, y, z, r }, i) => {
    if (i) bough(fork, new THREE.Vector3(x * 0.8, y - 0.02, z * 0.8), 0.05, 0.03);
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { // (the same corner always moves the same way)
      const k = 1 + 0.2 * (luck(Math.round(p.getX(j) * 50) + Math.round(p.getY(j) * 50) * 1.7 + Math.round(p.getZ(j) * 50) * 2.3 + seed + i) - 0.5), up = p.getY(j);
      p.setXYZ(j, p.getX(j) * k * r, up * k * r * (up > 0 ? 0.5 : 0.3), p.getZ(j) * k * r);
    }
    all.push(leafy(g.translate(x, y, z), 'leafLight', 'leafDeep'));
  });
  return mergeGeometries(all);
}
/** A clump of long pointed leaves, 1 tall. */
function spikes(): THREE.BufferGeometry {
  const pos: number[] = [], face: number[] = [], N = 11;
  for (let i = 0; i < N; i++) {
    const a = i * 2.4, tilt = 0.12 + 0.85 * (i / N), long = 1.02 - 0.35 * (i / N) * luck(i + 0.3), out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-out.z, 0, out.x), at = (k: number, w: number, low = 0) => out.clone().multiplyScalar(Math.sin(tilt) * long * k).addScaledVector(Y, Math.cos(tilt) * long * k - low).addScaledVector(side, w);
    const [root, tip, mid] = [at(0, 0), at(1, 0), at(0.42, 0, 0.05)];
    for (const [k, ink] of [[-1, 'leafDeep'], [1, 'leaf']] as const) {
      const rim = at(0.4, 0.1 * k);
      for (const t of [[root, rim, mid], [mid, rim, tip]]) for (const q of [...t, t[0], t[2], t[1]]) pos.push(q.x, q.y, q.z), face.push(NAMES.indexOf(ink));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  g.computeVertexNormals();
  return g;
}
/** A few white flowers together, on a tuft of leaves, facing up and +z. */
function flowers(): THREE.BufferGeometry {
  const all: THREE.BufferGeometry[] = [], petal = new THREE.Shape([[0, 0.05], [0.17, 0.28], [0.13, 0.48], [0, 0.54], [-0.13, 0.48], [-0.17, 0.28]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [x, z, k, high] of [[0, 0, 1, 0.5], [0.95, 0.25, 0.8, 0.36], [-0.8, 0.45, 0.72, 0.3], [0.35, 0.95, 0.62, 0.26]]) {
    const parts = [...Array.from({ length: 6 }, (_, i) => inked(new THREE.ShapeGeometry(petal).rotateZ((i / 6) * 2 * Math.PI), 'white')), inked(new THREE.SphereGeometry(0.15, 8, 5).scale(1, 1, 0.5), 'gold')];
    all.push(...parts.map((g) => g.scale(k, k, k).rotateX(-0.75).translate(x, high, z)));
    for (let i = 0; i < 3; i++) all.push(leafy(new THREE.ConeGeometry(0.13 * k, 0.75 * k, 3).translate(0, 0.3 * k, 0).rotateZ(0.95).rotateY(i * 2.1 + x).translate(x, 0, z), 'leaf', 'leafDeep'));
  }
  return mergeGeometries(all);
}
export const TREES = [1, 2, 3].map(tree), SPIKES = spikes(), FLOWERS = flowers();

/** Pale scratches on the earth near the walls: long, lopsided, two or three together, standing still. */
function scratches(race: Race, s0: number, s1: number): THREE.Mesh {
  const S = race.track.samples, pos: number[] = [], p = (s: number, lat: number) => v3(onTrack(S[Math.floor(s)], lat, 0.035)).lerp(v3(onTrack(S[Math.floor(s) + 1], lat, 0.035)), s % 1);
  for (const side of [-1, 1]) for (let s = s0 + (side < 0 ? 5 : 20), i = 0; s < s1 - 16; s += 26 + 18 * luck(i + side * 3), i++) {
    if (race.tiltAt(Math.floor(s)) || race.tiltAt(Math.floor(s) + 16) || race.traps.some((t) => t.def.kind === 'traffic' && t.s > s - 6 && t.s < s + 22) || edges(race, s, s + 24).length) continue;
    if (S.slice(Math.floor(s), Math.floor(s) + 14).some((f) => Math.abs(f.hump) > 0.02 && f.hump > -0.3)) continue; // (none on the grass, nor where it bends most)
    for (let k = 0; k < 2 + (i % 2); k++) {
      const l = (n: number) => luck(i * 3.7 + k + n + side), from = s + k * 2.6, long = 5 + 5 * l(1), lat = (j: number) => side * (S[Math.floor(s)].half - 1.3 - k * 0.55 - 0.09 * j), wide = 0.2 + 0.2 * l(2), N = 4;
      const w = (j: number) => wide * (j < 0.35 ? j / 0.35 : (1 - j) / 0.65);
      for (let j = 0; j < N; j++) {
        const [a, b] = [j / N, (j + 1) / N], q = [p(from + a * long, lat(a * long)), p(from + b * long, lat(b * long)), p(from + b * long, lat(b * long) - side * w(b)), p(from + a * long, lat(a * long) - side * w(a))];
        for (const n of side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pos.push(q[n].x, q[n].y, q[n].z);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, toon(MEADOW.floorLine, { shade: MEADOW.shade }));
  mesh.receiveShadow = true;
  return mesh;
}

type Kind = 'grove' | 'tall' | 'rocks';
/** What stands on an islet of radius `r`, facing +z: broad trees; tall slim ones; or great stones with grass on top and a tree at their foot. Flowers and clumps of leaves in front. */
function growth(kind: Kind, r: number, seed: number): THREE.BufferGeometry {
  const l = (n: number) => luck(seed * 0.7 + n), flip = l(0) > 0.5 ? 1 : -1, all: THREE.BufferGeometry[] = [];
  const put = (g: THREE.BufferGeometry, x: number, z: number, size: number, turn: number, high = size) => all.push(g.clone().scale(size, high, size).rotateY(turn).translate(x * r, r * (0.12 - 0.05 * Math.hypot(x, z)) - 0.05 * size, z * r));
  const some = (n: number) => TREES[Math.floor(l(n) * 3)];
  if (kind === 'tall') [[-0.3, -0.15, 1], [0.34, -0.3, 0.84], [0.05, 0.3, 0.66]].forEach(([x, z, k], i) => put(some(i), x * flip, z, (5.4 + r * 0.1) * k, l(i + 3) * 6, (14 + 3 * l(i + 6)) * k));
  else if (kind === 'rocks') {
    [[-0.28, -0.25, 1], [0.3, -0.05, 0.66], [-0.02, 0.32, 0.38]].forEach(([x, z, k], i) => {
      const w = r * 0.42 * (0.7 + 0.3 * k), g = new THREE.CylinderGeometry(w * 0.86, w, r * 1.25 * k, 7, 2), p = g.attributes.position;
      for (let j = 0; j < p.count; j++) { // (the same corner always moves the same way)
        const by = 0.84 + 0.3 * luck(Math.round(Math.atan2(p.getZ(j), p.getX(j)) * 5) + Math.round(p.getY(j)) * 0.37 + seed + i);
        p.setX(j, p.getX(j) * by), p.setZ(j, p.getZ(j) * by);
      }
      const f = leafy(g, 'grass', 'cliff', 0.9), n = f.attributes.position.count;
      for (let j = 0; j < n; j += 3) if (f.attributes.normal.getY(j) < 0.9 && luck(seed + j * 0.7 + i) > 0.62) for (let q = 0; q < 3; q++) f.attributes.aFace.setX(j + q, NAMES.indexOf('cliffPale'));
      all.push(f.translate(x * r * flip, (r * 1.25 * k) / 2 + r * 0.04, z * r));
    });
    put(some(1), 0.62 * flip, 0.36, 4.6, l(2) * 6);
  } else {
    put(some(1), -0.12 * flip, -0.2, 8.5 + r * 0.45, l(2) * 6);
    put(some(3), 0.56 * flip, 0.1, 4.5 + r * 0.2, l(4) * 6);
    if (l(5) > 0.5) put(some(6), -0.62 * flip, 0.25, 3.6 + r * 0.15, l(7) * 6);
  }
  put(FLOWERS, 0.18 * flip, 0.66, 1.15, 0), put(SPIKES, 0.4 * flip, 0.58, 2.3, l(8) * 6), put(FLOWERS, -0.36 * flip, 0.58, 0.9, 0.3);
  return mergeGeometries(all);
}

const AXLE = 1.7; // m from a floor that tips down to its axle: any higher, or its drum (0.6) any wider, and it comes up through the floor right over
/** What a floor that tips rocks on: a long axle under its middle, on wooden trestles bound in iron, each on its pillar. */
function pivots(race: Race, { s0, s1 }: { s0: number; s1: number }, on: THREE.Matrix4[]): THREE.Mesh {
  const S = race.track.samples, all: THREE.BufferGeometry[] = [];
  const down = (f: Sample, y: number) => v3(f.p).addScaledVector(v3(f.up), y);
  const a = down(S[s0 + 2], -AXLE), b = down(S[s1 - 2], -AXLE), d = b.clone().sub(a);
  all.push(inked(new THREE.CylinderGeometry(0.5, 0.5, d.length(), 12).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize())).translate(...a.clone().add(b).multiplyScalar(0.5).toArray()), 'trunk'));
  for (const pillar of on) {
    const p = new THREE.Vector3().setFromMatrixPosition(pillar), s = S.findIndex((f, i) => i >= s0 && i <= s1 && Math.hypot(f.p.x - p.x, f.p.z - p.z) < 0.5);
    if (s < 0) continue;
    const f = S[s], RISE = f.p.y - AXLE - p.y, m = new THREE.Matrix4().compose(down(f, -AXLE), new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(f.fwd.x, f.fwd.z)), new THREE.Vector3(1, 1, 1)), stand = new THREE.Shape([[-0.55, 0], [0.55, 0], [1.7, -RISE], [-1.7, -RISE]].map(([x, y]) => new THREE.Vector2(x, y)));
    all.push(...[inked(new THREE.ExtrudeGeometry(stand, { depth: 1.5, bevelEnabled: false }).translate(0, 0, -0.75), 'plank'), inked(new THREE.CylinderGeometry(0.6, 0.6, 1.9, 16).rotateX(Math.PI / 2), 'teal'), inked(new THREE.SphereGeometry(0.4, 12, 8).translate(0, 0, -0.95), 'rivet'), inked(new THREE.BoxGeometry(4, 0.7, 2.1).translate(0, -RISE, 0), 'plankDark')].map((g) => g.applyMatrix4(m)));
  }
  return new THREE.Mesh(mergeGeometries(all), painted(MEADOW.shade));
}

/** The edge of a huge jump: a stout beam across, pale on top, its ends in iron. */
function beam(race: Race, s: number): THREE.Mesh {
  const f = race.track.samples[s - 1], w = f.half + 0.9, box = (x: number, y: number, z: number, at: number, up: number, ink: Ink) => inked(new THREE.BoxGeometry(x, y, z).translate(at, up, -0.4), ink);
  const all = [box(w * 2, 1.3, 1.2, 0, -0.72, 'plank'), box(w * 2, 0.12, 1.3, 0, -0.01, 'ivory'), ...[-1, 1].map((k) => box(1.5, 1.7, 1.6, k * w, -0.5, 'teal'))];
  const mesh = new THREE.Mesh(mergeGeometries(all), painted(MEADOW.shade));
  mesh.position.copy(f.p as THREE.Vector3), mesh.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd));
  mesh.receiveShadow = true;
  return mesh;
}

/** Dresses a section: its edge, what holds it up, and the islets beside it. */
export class Meadow {
  private mills: ReturnType<typeof island>[] = [];

  *build(race: Race, s0: number, s1: number, into: THREE.Object3D, tipping: Tipping[], posts: Post[]): Generator<void, void> {
    const S = race.track.samples, free = room(race), cloth = painted(MEADOW.shade), rolling = S.slice(s0, s1).some((f) => f.hump), mine = race.traps.filter((t) => t.s >= s0 && t.s < s1), lanes = mine.filter((t) => t.def.kind === 'traffic'), pens = mine.flatMap((t) => (t.def.kind === 'herd' ? [t.s - t.def.hz, t.s + t.def.hz] : [])), held = piers(race, s0, s1);
    into.add(rails(race, s0, s1, tipping, posts));
    yield;
    into.add(scratches(race, s0, s1), pillars(held, ['plankDark', 'teal']), ...edges(race, s0, s1).map((s) => beam(race, s)));
    for (const t of race.tilts) if (t.s0 >= s0 && t.s0 < s1) into.add(pivots(race, t, held));
    const kind: Kind = lanes.length ? 'rocks' : mine.some((t) => t.def.kind === 'popper') ? 'tall' : 'grove';
    const spot = (s: number, side: number, r: number, off: number, up: number): { p: THREE.Vector3; turned: number } | null => {
      const f = S[s], p = f && !lanes.some((t) => Math.abs(t.s - s) < t.span + r + 2) && !pens.some((x) => Math.abs(x - s) < r + 18) && free(s, side, r, off); // (none on the roads that come across)
      return p ? { p: new THREE.Vector3(p.x, f.p.y + up, p.z), turned: Math.atan2(-f.fwd.x, -f.fwd.z) - side * 0.45 } : null;
    };
    const woody = mine.filter((t) => t.def.kind === 'sweeper' && t.def.n === 3).length > 2; // (the wood of Aspas altas: more trees)
    // now at one side, now at the other: one close by, one further off; and now and then, far, one with a windmill
    for (let s = s0 + 22, i = 0; s < s1 + 10; s += rolling ? 44 : lanes.length ? 23 : woody ? 20 : 34, i++) {
      yield;
      const side = i % 2 ? 1 : -1, l = (n: number) => luck(i * 3.3 + s0 + n), far = i % 4 > 1, r = far ? 9 + 4 * l(1) : 7.5 + 3 * l(1);
      if (i % 6 === 5) {
        const at = spot(s, side, 15, 24, -4);
        if (at) {
          const isle = island(at.p, 15, s, at.turned, 'mill');
          into.add(isle.group), this.mills.push(isle);
        }
        continue;
      }
      const at = spot(s, side, r, far ? 12 + 14 * l(2) : 2.5 + 3 * l(2), far ? -4 + 8 * l(3) : -1.6 + 1.6 * l(3));
      if (!at) continue;
      const g = floating(r, s, MEADOW.shade), grown = new THREE.Mesh(growth(kind, r, s), cloth);
      grown.castShadow = true;
      g.children[1].receiveShadow = true; // (its grass)
      g.add(grown);
      g.position.copy(at.p), (g.rotation.y = at.turned);
      into.add(g);
    }
  }
  update(time: number): void {
    for (const { blades, pace } of this.mills) blades.rotation.z = time * pace;
  }
}

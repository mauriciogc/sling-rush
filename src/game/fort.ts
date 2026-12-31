// The fortress: the sections of obstacles. Sand-coloured flagstones, a parapet of cream blocks with capped posts, lavender shade; far off, castles with purple roofs, gardens and aqueducts.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { SALVO } from '../sim/traps.ts';
import { onTrack, type Sample } from '../sim/track.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { floating, inks, luck, MIST, passes, room, type Post } from './place.ts';
import { inked, NAMES, painted, piers, pillars, type Ink } from './speed.ts';
import { FORT, glsl, INK, toon } from './toon.ts';

/** As the canyon's in land.ts: floor (0), walls (1), the rest (2). vOn = lat, metre, height, the wall's height there; on the floor, the third is half its width. */
export const FORT_COURSE = `
  if (vFace < 0.5) { // great flagstones, their joints only toward the walls: the middle stays clean
    tone = mix(FLOOR, FLOORDARK, cut(0.5, abs(fract(vOn.y / 14.0) - 0.5) * 2.0));
    float side = vOn.z - abs(vOn.x);
    if (side < 6.5 && far < 0.99) {
      vec2 p = vOn.xy / vec2(4.2, 5.4), cell = floor(p), f = fract(p), near = vec2(0.0); float least = 9.0, gap = 9.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y)), r = o + 0.18 + 0.64 * vec2(hash(cell + o), hash(cell + o + 31.7)) - f;
        if (dot(r, r) < least) least = dot(r, r), near = r;
      }
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y)), r = o + 0.18 + 0.64 * vec2(hash(cell + o), hash(cell + o + 31.7)) - f, d = r - near;
        if (dot(d, d) > 0.0001) gap = min(gap, dot(0.5 * (near + r), normalize(d)));
      }
      tone = mix(tone, FLOORLINE, (1.0 - cut(0.028 - 0.0045 * side, gap)) * (1.0 - step(5.0, side)) * (1.0 - far)); // (each thins out to nothing)
    }
  }
  else if (vFace < 1.5) { // one row of great blocks
    float block = vOn.y / 3.0, id = floor(block);
    tone = mix(WALL, WALLDARK, 0.35 * step(0.6, hash(vec2(id, 3.0))));
    tone = mix(tone, WALLLINE, cut(0.965, abs(fract(block) - 0.5) * 2.0) * (1.0 - far));
    tone = mix(tone, WALLLINE, 1.0 - cut(0.16, vOn.z));
    tone = mix(tone, WALLDARK, 1.0 - cut(0.72, vOn.w - vOn.z)); // (in the shade of the coping)
  } else tone = WALLDARK;`;

const POST = 18; // m from one post of the parapet to the next
const v3 = (p: unknown) => new THREE.Vector3().copy(p as THREE.Vector3);
const box = (x: number, y: number, z: number, at: [number, number, number], ink: Ink) => inked(new THREE.BoxGeometry(x, y, z).translate(...at), ink);
export const turn = (outline: [number, number][], ink: Ink, faces = 20) => inked(toCreasedNormals(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), faces), 0.5), ink);
/** Four slopes to a point: how posts and towers are capped. */
export const pyramid = (x: number, z: number, h: number, y: number, ink: Ink) => inked(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(x, h, z).translate(0, y + h / 2, 0), ink);

/** The coping along both walls, block by block, and the posts. */
function parapet(race: Race, s0: number, s1: number, stands: Post[]): THREE.Mesh {
  const S = race.track.samples, all: THREE.BufferGeometry[] = [], pos: number[] = [], face: number[] = [];
  const drops = (s: number) => !!S[s] && !!S[s - 1] && v3(S[s].p).distanceTo(v3(S[s - 1].p)) > 3;
  const at = (s: number, side: number, out: number, up: number) => {
    const i = Math.min(S.length - 2, Math.floor(s)), p = (f: Sample) => v3(onTrack(f, side * (f.half + out), f.wall + up));
    return p(S[i]).lerp(p(S[i + 1]), s - i);
  };
  const flat = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, inside: THREE.Vector3, ink: Ink) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a)), out = n.dot(a.clone().sub(inside)) > 0;
    for (const p of out ? [a, b, c] : [a, c, b]) pos.push(p.x, p.y, p.z), face.push(NAMES.indexOf(ink));
  };
  const COPING: [number, number, Ink][] = [[-0.2, -0.52, 'stoneDark'], [-0.2, 0, 'stone'], [-0.02, 0.2, 'stone'], [0.86, 0.2, 'stone'], [1.04, 0, 'stoneDark'], [1.04, -0.52, 'stoneDark']];
  const block = (from: number, to: number, side: number) => {
    const n = Math.max(1, Math.round((to - from) / 2)), rings = Array.from({ length: n + 1 }, (_, i) => COPING.map(([out, up]) => at(from + ((to - from) * i) / n, side, out, up)));
    const mid = (...r: THREE.Vector3[][]) => r.flat().reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(r.flat().length);
    for (let i = 1; i <= n; i++) COPING.forEach(([, , ink], k) => {
      const [a, b] = [rings[i - 1], rings[i]], l = (k + 1) % COPING.length, inside = mid(a, b);
      flat(a[k], a[l], b[l], inside, ink), flat(a[k], b[l], b[k], inside, ink);
    });
    for (const r of [rings[0], rings[n]]) for (let k = 2; k < r.length; k++) flat(r[0], r[k - 1], r[k], mid(rings[0], rings[n]), 'stoneDark');
  };
  const post = (s: number, side: number) => {
    const f = S[s], H = f.wall + 0.75;
    stands.push({ s, side, out: 0.42, top: H + 0.6 });
    const m = new THREE.Matrix4().compose(v3(onTrack(f, side * (f.half + 0.42), 0)), new THREE.Quaternion().copy(qBasis(scale(f.right, -1), f.up, f.fwd)), new THREE.Vector3(1, 1, 1));
    all.push(...[
      box(1.72, 0.6, 2.1, [0, 0.1, 0], 'stoneDark'), box(1.5, H, 1.8, [0, H / 2, 0], 'stone'), box(1.96, 0.42, 2.3, [0, H + 0.2, 0], 'ivory'), pyramid(1.96, 2.3, 0.5, H + 0.41, 'ivory'),
    ].map((g) => g.applyMatrix4(m)));
  };
  for (const side of [-1, 1]) for (let s = s0; s < s1; ) {
    if (S[s].gap) { s++; continue; }
    let to = s;
    while (to < s1 && to < S.length - 1 && !drops(to + 1) && !S[to + 1].gap) to++;
    const n = Math.max(1, Math.round((to - s) / 6)), long = (to - s) / n;
    for (let i = 0; i < n; i++) block(s + i * long + 0.05, s + (i + 1) * long - 0.05, side);
    const posts = Math.max(1, Math.round((to - s - 4) / POST));
    for (let i = 0; i <= posts; i++) post(Math.round(s + 2 + ((to - s - 4) * i) / posts), side);
    s = to + 1;
  }
  // the edge of a floor that goes on well below
  for (let s = s0 + 3; s < s1; s++) if (drops(s)) {
    const [a, b, c, d] = [[2.4, -1], [2.4, 1], [0.6, 1], [0.6, -1]].map(([back, side]) => v3(onTrack(S[s - 1], side * S[s - 1].half, 0.045)).addScaledVector(v3(S[s - 1].fwd), 0.6 - back));
    const under = v3(S[s].p);
    flat(a, b, c, under, 'ivory'), flat(a, c, d, under, 'ivory');
  }
  const bars = new THREE.BufferGeometry();
  bars.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bars.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  bars.computeVertexNormals();
  const mesh = new THREE.Mesh(mergeGeometries([bars, ...all]), painted(FORT.shade));
  mesh.receiveShadow = true;
  return mesh;
}

/** A little flag streaming aside, on its pole, from `y` up. */
function flag(y: number, h: number): THREE.BufferGeometry[] {
  const cloth = new THREE.Shape([[0, 0], [0.62, -0.09], [0.45, -0.2], [0.62, -0.33], [0, -0.42]].map(([a, b]) => new THREE.Vector2(a * h, b * h)));
  return [inked(new THREE.CylinderGeometry(h * 0.03, h * 0.03, h, 6).translate(0, y + h / 2, 0), 'stoneDark'), inked(new THREE.ExtrudeGeometry(cloth, { depth: h * 0.03, bevelEnabled: false }).translate(0, y + h, 0), 'gold')];
}
/** A window with its shutters open, on a wall facing +z at `z`. */
const shutters = (x: number, y: number, z: number, h: number) => [
  box(h * 0.5, h, 0.24, [x, y, z], 'navy'), box(h * 0.72, h * 0.13, 0.5, [x, y - h * 0.56, z], 'ivory'), box(h * 0.72, h * 0.13, 0.4, [x, y + h * 0.56, z], 'ivory'),
  ...[-1, 1].map((k) => box(h * 0.3, h, 0.34, [x + k * h * 0.42, y, z], 'petrol')),
];
export const banner = (x: number, y: number, z: number, w: number, h: number) => {
  const cloth = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, -h], [0, -h * 0.78], [-w / 2, -h]].map(([a, b]) => new THREE.Vector2(a, b)));
  return [inked(new THREE.ExtrudeGeometry(cloth, { depth: 0.16, bevelEnabled: false }).translate(x, y, z), 'roof'), box(w * 1.25, w * 0.12, 0.4, [x, y, z + 0.08], 'gold')];
};
/** A round tower: a foot that spreads, a crown of corbels and battlements, a purple cone and a flag. */
export function tower(w: number, H: number, plain = false): THREE.BufferGeometry[] {
  const N = 9, all = [
    turn([[w * 1.22, 0], [w * 1.02, H * 0.22], [w * 0.96, H]], 'stone'), turn([[w * 0.99, H * 0.5], [w * 1.03, H * 0.5], [w * 1.03, H * 0.53], [w * 0.99, H * 0.53]], 'stoneDark'),
    turn([[w * 0.96, H * 0.93], [w * 1.26, H], [w * 1.26, H + w * 0.42], [w * 1.04, H + w * 0.42], [w * 1.04, H]], 'ivory'),
    turn([[w * 1.32, H + w * 0.62], [w * 1.3, H + w * 0.72], [w * 0.62, H + w * 1.75], [0, H + w * 2.9]], 'roof', 12), turn([[0, H + w * 0.62], [w * 1.32, H + w * 0.62]].reverse() as [number, number][], 'roofDark', 12), turn([[w * 0.98, H], [w * 0.98, H + w * 0.7]], 'lavender'),
  ];
  for (let i = 0; i < N; i++) all.push(box(w * 0.42, w * 0.3, w * 0.24, [0, H + w * 0.5, w * 1.15], 'ivory').rotateY((i / N) * 2 * Math.PI));
  if (!plain) for (const a of [-0.5, 0.45]) all.push(...shutters(0, H * 0.74, w * 0.98, w * 0.62).map((g) => g.rotateY(a)));
  return all.concat(flag(H + w * 2.8, w * 1.5));
}
const cypress = (x: number, z: number, h: number) => [inked(new THREE.CylinderGeometry(h * 0.03, h * 0.04, h * 0.2, 6).translate(x, h * 0.08, z), 'woodDark'), turn([[0, h * 0.1], [h * 0.12, h * 0.2], [h * 0.135, h * 0.36], [h * 0.08, h * 0.72], [0, h]], 'leaf', 7).translate(x, 0, z)];
/** A wall with battlements, facing +z. */
const wall = (from: number, to: number, H: number, z: number, thick: number) => {
  const long = to - from, n = Math.max(2, Math.round(long / 2.6)), x = (from + to) / 2;
  return [box(long, H, thick, [x, H / 2, z], 'stone'), box(long, 0.6, thick + 0.5, [x, H - 0.5, z], 'ivory'), ...Array.from({ length: n }, (_, i) => box((long / n) * 0.58, 1.1, thick + 0.1, [from + ((i + 0.5) * long) / n, H + 0.3, z], 'ivory'))];
};

type Isle = 'castle' | 'garden' | 'watch' | 'court';
/** What stands on an island of radius `r`, facing +z. */
function build(kind: Isle, r: number, seed: number): THREE.BufferGeometry[] {
  const put = (g: THREE.BufferGeometry[], x: number, z: number) => g.map((q) => q.translate(x * r, 0, z * r)), flip = seed % 2 ? 1 : -1;
  if (kind === 'castle') return [ // a keep, two towers of different height, the wall between them with its gate
    ...put(tower(r * 0.27, r * 0.95), 0.12 * flip, -0.3), ...put(tower(r * 0.17, r * 0.62), -0.55 * flip, 0.02), ...put(tower(r * 0.15, r * 0.48, true), 0.62 * flip, 0.12),
    ...wall(-r * 0.55, r * 0.6, r * 0.34, r * 0.1, r * 0.12), ...banner(-0.02 * r, r * 0.32, r * 0.17, r * 0.13, r * 0.26), ...shutters(r * 0.3 * flip, r * 0.18, r * 0.165, r * 0.12),
    ...cypress(-r * 0.8 * flip, r * 0.1, r * 0.55), ...cypress(-r * 0.25 * flip, r * 0.6, r * 0.42), ...cypress(r * 0.42 * flip, r * 0.62, r * 0.5),
  ];
  if (kind === 'watch') return [...put(tower(r * 0.3, r * 1.15), 0, -0.1), ...cypress(-r * 0.6, r * 0.2, r * 0.7), ...cypress(r * 0.62, 0, r * 0.55)];
  if (kind === 'court') return [ // a yard between low walls, a small tower at each corner
    ...wall(-r * 0.55, r * 0.55, r * 0.26, r * 0.35, r * 0.1), ...wall(-r * 0.55, r * 0.55, r * 0.34, -r * 0.45, r * 0.1), ...put(tower(r * 0.14, r * 0.42, true), -0.58, 0.35), ...put(tower(r * 0.14, r * 0.42, true), 0.58, 0.35), ...put(tower(r * 0.2, r * 0.7), 0.3 * flip, -0.45),
    ...banner(0, r * 0.25, r * 0.41, r * 0.13, r * 0.2), ...cypress(-r * 0.25, -r * 0.05, r * 0.62), ...cypress(-r * 0.03, -r * 0.1, r * 0.7), ...cypress(r * 0.2, -r * 0.02, r * 0.58),
  ];
  // a round temple among cypresses
  return [
    turn([[r * 0.42, 0], [r * 0.42, r * 0.05], [r * 0.36, r * 0.05], [r * 0.36, r * 0.1], [0, r * 0.1]], 'ivory'), ...Array.from({ length: 7 }, (_, i) => inked(new THREE.CylinderGeometry(r * 0.035, r * 0.042, r * 0.42, 10).translate(r * 0.29, r * 0.3, 0).rotateY((i / 7) * 2 * Math.PI), 'stone')),
    turn([[r * 0.24, r * 0.5], [r * 0.36, r * 0.5], [r * 0.36, r * 0.57], [r * 0.32, r * 0.57]], 'ivory'), turn([[r * 0.33, r * 0.57], [r * 0.25, r * 0.74], [r * 0.12, r * 0.84], [0, r * 0.87]], 'roof'), ...flag(r * 0.85, r * 0.26),
    ...[0.3, 1.5, 2.5, 3.6, 5.2].flatMap((a, i) => cypress(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, r * (0.5 + 0.25 * luck(seed + i)))),
  ];
}

/** An aqueduct, level, from one island to another: `long` m along +x, its road at 0. */
function aqueduct(long: number, high: number): THREE.BufferGeometry[] {
  const n = Math.max(1, Math.round(long / 15)), one = long / n, r = one * 0.36, wide = 3.2, shape = new THREE.Shape([[0, 0], [long, 0], [long, -high], [0, -high]].map(([x, y]) => new THREE.Vector2(x, y))), holes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * one, hole = new THREE.Path();
    hole.moveTo(x - r, -high + 0.01), hole.lineTo(x + r, -high + 0.01), hole.lineTo(x + r, -r - 2.2), hole.absarc(x, -r - 2.2, r, 0, Math.PI, false), hole.lineTo(x - r, -high + 0.01);
    shape.holes.push(hole);
    if (i) holes.push(turn([[one * 0.17, 0], [one * 0.14, -1.2], [0, -7]].reverse() as [number, number][], 'lavender', 6).translate(i * one, -high, 0));
  }
  return [inked(new THREE.ExtrudeGeometry(shape, { depth: wide, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -wide / 2), 'stone'), box(long, 0.9, wide + 0.9, [long / 2, 0.3, 0], 'ivory'), ...holes];
}

/** Where a ledge is broken: m before each edge its wall starts coming down, how long each step of it is, and how much lower. */
const RUIN = { from: 10, step: 3, falls: 4.2 };
/** What is left of the road at a gap of a ledge: slabs sticking out of both its edges, no two alike, and pieces of road and of wall hanging in the air, well under the way over it. Only drawn. */
function rubble(race: Race, lip: number, end: number): THREE.Object3D {
  const S = race.track.samples, all: THREE.BufferGeometry[] = [], put = (parts: THREE.BufferGeometry[], s: number, lat: number, up: number, tip = 0) => {
    const f = S[s], m = new THREE.Matrix4().makeBasis(v3(f.right).negate(), v3(f.up), v3(f.fwd)).setPosition(v3(f.p).addScaledVector(v3(f.right), lat).addScaledVector(v3(f.up), up)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tip * 0.7, tip * 2, tip)));
    all.push(...parts.map((q) => q.applyMatrix4(m)));
  };
  const slab = (w: number, l: number): THREE.BufferGeometry[] => [box(w, 0.5, l, [0, -0.27, 0], 'tan'), box(w * 0.92, 0.9, l * 0.86, [0, -0.95, 0], 'lavender')];
  for (const [s, way] of [[lip - 1, 1], [end, -1]] as const) {
    const wide = S[s].half * 2, n = 6, w = wide / n;
    for (let k = 0; k < n; k++) {
      const l = 1 + 3.2 * luck(s + k * 7);
      put(slab(w - 0.12, l).map((q) => q.translate(0, 0, (way * l) / 2)), s, -wide / 2 + (k + 0.5) * w, -0.02);
    }
  }
  for (let k = 0; k < 9; k++) {
    const l = (n: number) => luck(lip + k * 13 + n), s = Math.round(lip + 5 + ((end - lip - 10) * k) / 8), size = 1.4 + 2 * l(1);
    put(k % 3 ? slab(size * 1.3, size) : [box(size, size * 0.8, size * 0.9, [0, 0, 0], 'ivory')], s, (k % 2 ? 1 : -1) * (1 + 7 * l(2)), -7 - 7 * l(3), (l(4) - 0.5) * 1.4);
  }
  return new THREE.Mesh(mergeGeometries(all), painted(FORT.shade));
}

const STEP = 18; // m each step of a rampart that goes down with the course is long
const RAMPART = { off: 4.6, over: 12, down: 46, thick: 5, room: 9 }; // m: from the edge of the course to its face, how far over the floor it rises and below it goes on; and how clear of the rest of the course
/** The great wall a ledge runs along (Cornisa), or the cannons stand on (El Asedio): blocks, windows, banners, battlements, and towers, none within reach of `keep` (metres of the course). On the outer side of the bend unless told (`which`); told, its courses are level and it goes down in steps with a buttress at each, so you see how steep the way is. Null where there is no room for it. */
function rampart(race: Race, s0: number, s1: number, which = 0, keep: number[] = []): THREE.Object3D | null {
  const S = race.track.samples, { off, over, down, thick, room: clear } = RAMPART, side = which || (Math.sign(S[s0].right.x * S[s1 - 1].fwd.x + S[s0].right.z * S[s1 - 1].fwd.z) > 0 ? -1 : 1);
  const free = (s: number) => {
    const f = S[s], x = f.p.x + f.right.x * side * (f.half + off + thick / 2), z = f.p.z + f.right.z * side * (f.half + off + thick / 2);
    return !passes(S, { x, z }, clear, (_, j) => Math.abs(j - s) > 30);
  };
  let from = s0 + 14, to = from;
  while (from < s1 && !free(from)) from++;
  for (to = from; to < s1 - 10 && free(to + 1); ) to++;
  if (to - from < 40) return null;
  const base = (s: number) => (which ? S[Math.min(to, from + Math.floor((s - from) / STEP) * STEP + STEP / 2)].p.y : S[s].p.y);
  const out = new THREE.Group(), pos: number[] = [], on: number[] = [], face: number[] = [], P = (s: number, d: number, up: number, high?: number) => {
    const f = S[s];
    return new THREE.Vector3(f.p.x + f.right.x * side * (f.half + off + d), (high ?? base(s)) + up, f.p.z + f.right.z * side * (f.half + off + d));
  };
  // (where the road is broken, so is it: its blocks come down in steps toward the middle of the gap, and there it is gone)
  const lips: number[] = [];
  if (!which) for (let s = from; s < to; s++) if (S[s].gap !== S[s - 1].gap) lips.push(s);
  const top = (s: number) => {
    if (!lips.length) return over;
    const near = Math.min(...lips.map((x) => Math.abs(x - s))), inside = S[s].gap ? near : -near, step = Math.floor((inside + RUIN.from) / RUIN.step);
    return step < 0 ? over : Math.max(-down, over - RUIN.falls * (step + 0.4 + 0.9 * luck(Math.floor(s / RUIN.step))));
  };
  const quad = (q: [number, number, number][], kind: number) => {
    const level = which ? base(q[0][0]) : undefined, p = q.map(([s, d, up]) => P(s, d, up, level));
    for (const i of side < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) pos.push(p[i].x, p[i].y, p[i].z), on.push(0, q[i][0], q[i][2] + (level ?? 0), 0), face.push(kind);
  };
  for (let s = from; s < to; s++) {
    const high = top(s), was = s > from ? top(s - 1) : high;
    if (high > -down) quad([[s, 0, -down], [s, 0, high], [s + 1, 0, high], [s + 1, 0, -down]], 0), quad([[s, 0, high], [s, thick, high], [s + 1, thick, high], [s + 1, 0, high]], 1);
    if (high !== was) quad([[s, 0, was], [s, thick, was], [s, thick, high], [s, 0, high]], 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  g.computeVertexNormals();
  // blocks 5 m long, 2.6 m high, few of them darker; it faces away from the sun at times: always as if lit, or it would be one great lavender sheet
  const whole = (s: number, long = 0) => top(s) === over && top(Math.min(to, s + long)) === over, stones = toon(INK.lip, { shade: FORT.shade, vary: 'vec4 vOn; float vFace; float vDeep;', vertex: 'vOn = aOn; vFace = aFace; vDeep = cameraPosition.y - at.y;', paint: inks(FORT, `
    unshaded = 1.0;
    if (vFace > 0.5) tone = LIP; else {
      float row = floor(vOn.z / 2.6), x = vOn.y / 5.2 + 0.5 * mod(row, 2.0), luck = hash(vec2(floor(x), row));
      tone = mix(${glsl(0xf3dcc0)}, ${glsl(0xe2c6b4)}, step(0.66, luck));
      float joint = max(cut(0.975, abs(fract(x) - 0.5) * 2.0), cut(0.955, abs(fract(vOn.z / 2.6) - 0.5) * 2.0));
      tone = mix(tone, ${glsl(0xb7a0b6)}, joint * (1.0 - far));
    }
    ${MIST.replace("vOn.x", "vDeep")}`) });
  if (lips.length) stones.side = THREE.DoubleSide; // (its broken ends are seen from both sides)
  out.add(new THREE.Mesh(g, stones));
  const all: THREE.BufferGeometry[] = [];
  /** Built facing the course. */
  const stand = (parts: THREE.BufferGeometry[], s: number, d: number, up: number) => {
    const f = S[s], m = new THREE.Matrix4().makeRotationY(Math.atan2(-f.right.x * side, -f.right.z * side)).setPosition(P(s, d, up));
    all.push(...parts.map((q) => q.applyMatrix4(m)));
  };
  for (let s = from + 1; s < to; s += 3) if (whole(s, 1)) stand([box(1.8, 1.5, 1.1, [0, 0.6, 0], 'ivory')], s, 0.5, over);
  for (let s = from; s < to - 5; s += 6) if (whole(s, 6)) stand([box(6.4, 0.7, 0.8, [0, 0, 0], 'ivory')], s + 3, 0, over - 1.6);
  for (let s = from + 16, i = 0; s < to - 10; s += 15, i++) if (whole(s - 3, 6)) stand(i % 2 ? banner(0, 9.4, 0.12, 2.6, 5.4) : shutters(0, 7, 0.1, 2.6), s, 0, 0);
  if (which) for (let s = from + STEP; s < to; s += STEP) stand([box(1.8, over + 3 + down, 1.5, [0, (over + 3 - down) / 2, 0.2], 'stone'), box(2.4, 0.6, 2.2, [0, over + 3.2, 0.2], 'ivory')], s, 0, 0);
  for (const s of [from, Math.round((from + to) / 2), to]) if (whole(s - 4, 8) && !keep.some((x) => Math.abs(x - s) < 8)) stand(tower(4.2, 58), s, 3.4, over + 5 - 58);
  out.add(new THREE.Mesh(mergeGeometries(all), painted(FORT.shade)));
  return out;
}

/** The walls the cannons of a siege stand on: along each side, wherever there are any. */
function battlements(race: Race, s0: number, s1: number): THREE.Object3D[] {
  const rows = race.traps.flatMap(({ s, def }) => (def.kind === 'salvo' && s >= s0 && s < s1 ? [{ s: s + SALVO.ahead, side: def.side }] : []));
  return [-1, 1].flatMap((side) => {
    const mine = rows.filter((x) => !x.side || x.side === side).map((x) => x.s), spans: number[][] = [];
    for (const s of mine) spans.length && s - spans[spans.length - 1].at(-1)! < 70 ? spans[spans.length - 1].push(s) : spans.push([s]);
    return spans.flatMap((x) => rampart(race, x[0] - 45, x[x.length - 1] + 40, side, x.flatMap((s) => [s, s + SALVO.next])) ?? []);
  });
}

const ISLES: Isle[] = ['castle', 'garden', 'watch', 'court'];
/** Dresses a section: its parapet, what holds it up, and what floats beside it. */
export function* fort(race: Race, s0: number, s1: number, into: THREE.Object3D, posts: Post[]): Generator<void, void> {
  const S = race.track.samples, free = room(race), first = race.track.sections.findIndex((x) => x.s === s0), ledge = race.traps.some((t) => t.def.kind === 'hammer' && t.s >= s0 && t.s < s1);
  into.add(parapet(race, s0, s1, posts));
  yield;
  into.add(pillars(piers(race, s0, s1), ['lavender', 'stone']));
  yield;
  const pit = S.findIndex((f, s) => s > s0 && s < s1 && !!f.shaft), great = ledge && rampart(race, s0, pit < 0 ? s1 : pit); // (over the gaps it goes on; down a well, it ends)
  if (great) into.add(great);
  yield;
  if (ledge) for (let s = s0 + 1, lip = 0; s < (pit < 0 ? s1 : pit); s++) {
    if (S[s].gap && !S[s - 1].gap) lip = s;
    if (!S[s].gap && S[s - 1].gap) into.add(rubble(race, lip, s));
  }
  const walls = battlements(race, s0, s1);
  if (walls.length) into.add(...walls);
  yield;
  // (cannons up on towers beside the way: they stand clear of them)
  const out = race.traps.some((t) => t.def.kind === 'cannon' && t.def.up && t.s >= s0 && t.s < s1) ? 11 : 0, flown = race.traps.some((t) => t.def.kind === 'cannon' && t.def.great && t.s >= s0 && t.s < s1);
  const cloth = painted(FORT.shade);
  const isle = (s: number, side: number, r: number, off: number, up: number, kind: Isle, turned = 0.45): THREE.Vector3 | null => {
    const f = S[s], p = f && free(s, side, r, off + out);
    if (!p) return null;
    const g = floating(r, s, FORT.shade), at = new THREE.Vector3(p.x, f.p.y + up, p.z), on = new THREE.Mesh(mergeGeometries(build(kind, r, s)), cloth);
    on.position.y = r * 0.07;
    g.add(on);
    g.position.copy(at);
    g.rotation.y = Math.atan2(-f.fwd.x, -f.fwd.z) - side * turned;
    into.add(g);
    return at;
  };
  // now at one side, now at the other, never the same twice in a row: a castle close by, something small further off, two joined by an aqueduct
  for (let s = s0 + 40, i = 0; s < s1 + 25; s += 72, i++) {
    yield;
    if (flown && S[s]?.gap && !S[s + 60]?.shaft) isle(s, 1, 17, 1, -20, 'castle'), isle(s + 30, -1, 17, 3, -26, ISLES[i % 4]); // (what the great cannon throws you over)
    if (S[s]?.gap || S[s]?.shaft) continue; // (nor beside a shaft, nor its tube)
    const side = (i + first) % 2 ? 1 : -1, l = (n: number) => luck(i + s0 + n), what = (i + first) % 3, small = ISLES[1 + ((i + first) % 3)];
    if ((great || walls.length) && s < s1) { // (the great wall takes one side: the view is all on the other)
      isle(s, 1, 15 + 5 * l(1), 14 + 20 * l(2), -9 + 6 * l(3), ISLES[i % 4]) ?? isle(s, -1, 14, 30, -9, small);
      continue;
    }
    if (what === 0) isle(s, side, 19, 5 + 4 * l(1), -5, 'castle') ?? isle(s, -side, 19, 6, -5, 'castle') ?? isle(s, side, 13, 24, -4, small);
    else if (what === 1) isle(s, side, 11 + 4 * l(2), 12 + 16 * l(3), -4 + 6 * l(4), small);
    else {
      const a = isle(s, side, 13, 20 + 8 * l(5), -3, 'watch'), b = a && S[s + 66] && isle(s + 66, side, 14, 24 + 8 * l(6), a.y - S[s + 66].p.y, 'court');
      if (!a || !b) continue;
      const way = new THREE.Vector3(b.x - a.x, 0, b.z - a.z), long = way.length() - 18;
      way.normalize();
      if (![0.2, 0.4, 0.6, 0.8].every((k) => S.every((f) => Math.hypot(f.p.x - a.x - (b.x - a.x) * k, f.p.z - a.z - (b.z - a.z) * k) > f.half + 5))) continue;
      const m = new THREE.Mesh(mergeGeometries(aqueduct(long, 13)), cloth);
      m.position.set(a.x + way.x * 9, a.y + 3.2, a.z + way.z * 9);
      m.rotation.y = Math.atan2(-way.z, way.x);
      into.add(m);
    }
  }
}

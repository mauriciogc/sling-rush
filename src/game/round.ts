// The round sections, the tube you race in and the pipe you race on: their joints, far apart (closer, they flicker), what stands on them, and on the pipe long marks, a darker violet than the floor (ivory lights and lavender marks distracted).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { across, onTrack } from '../sim/track.ts';
import type { Trap } from '../sim/traps.ts';
import { luck } from './place.ts';
import { inked, NAMES, painted, type Ink } from './speed.ts';
import { SPEED } from './toon.ts';

const EVERY = { tube: 34, pipe: 58 }; // m from one joint to the next, more or less
const STEPS = 72; // pieces a joint is made of, all the way round
/** A section of something that goes round: [m along, m over the floor], with what the side from there to the next is painted. */
type Outline = [number, number, Ink][];
const JOINT: Outline = [[-0.85, 0, 'navy'], [-0.65, 0.09, 'petrol'], [0.65, 0.09, 'navy'], [0.85, 0, 'petrol'], [0.85, -1.15, 'petrol'], [-0.85, -1.15, 'petrol']];
const PLATE: Outline = [[-1.1, 0, 'copperDark'], [-1, 0.15, 'copper'], [1, 0.15, 'copperDark'], [1.1, 0, 'copper'], [1.1, -1.3, 'copper'], [-1.1, -1.3, 'copper']];

/** All that goes on the round part of a section; null if it has none. */
export function round(race: Race, s0: number, s1: number): THREE.Mesh | null {
  const { samples: S, strips } = race.track, a = S.findIndex((f, i) => i >= s0 && i < s1 && f.closed);
  if (a < 0) return null;
  let b = a;
  while (S[b + 1].closed) b++;
  const pipe = S[a].curl < 0, R = 1 / Math.abs(S[a].curl), traps = race.traps.filter((t) => t.s >= a && t.s <= b), pos: number[] = [], face: number[] = [];
  const at = (s: number, lat: number, up: number) => { // (between two samples too)
    const i = Math.min(S.length - 2, Math.floor(s)), p = (k: number) => new THREE.Vector3().copy(onTrack(S[k], lat, up) as THREE.Vector3);
    return p(i).lerp(p(i + 1), s - i);
  };
  const quad = (p: THREE.Vector3[], inside: THREE.Vector3, ink: Ink) => { // (facing away from what is inside)
    const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])), [q, r, s, t] = n.dot(p[0].clone().sub(inside)) > 0 ? p : [...p].reverse();
    for (const v of [q, r, s, q, s, t]) pos.push(v.x, v.y, v.z), face.push(NAMES.indexOf(ink));
  };
  const hoop = (s: number, outline: Outline, from: number, to: number, wide = 1) => {
    const n = Math.max(2, Math.round(((to - from) / (2 * Math.PI * R)) * STEPS)), rows = Array.from({ length: n + 1 }, (_, i) => outline.map(([on, up]) => at(s + on * wide, from + ((to - from) * i) / n, up)));
    const mid = (...x: THREE.Vector3[]) => x.reduce((m, p) => m.add(p), new THREE.Vector3()).divideScalar(x.length);
    for (let i = 1; i <= n; i++) outline.forEach(([, , ink], k) => {
      const l = (k + 1) % outline.length;
      quad([rows[i - 1][k], rows[i - 1][l], rows[i][l], rows[i][k]], mid(...rows[i - 1], ...rows[i]), ink);
    });
    if (to - from < 2 * Math.PI * R - 0.01) for (const [r, next] of [[rows[0], rows[1]], [rows[n], rows[n - 1]]]) quad([r[0], r[1], r[2], r[3]], mid(...next), 'copperDark'); // (its ends, over the floor)
  };
  /** Whether nothing lies or stands on the floor there. */
  const free = (from: number, to: number, lat: number, half: number) => {
    const by = (l: number, h: number) => Math.abs(across(S[a], l - lat)) < h + half;
    return !strips.some((k) => k.s0 < to + 0.5 && k.s1 > from - 0.5 && by(k.lat, k.half)) && !traps.some(({ def: d, s, lat: l }) => {
      const r = d.kind === 'pin' ? d.r : d.kind === 'popper' ? d.half : 0;
      return r && s + r > from - 0.5 && s - r < to + 0.5 && by(l, r);
    });
  };

  // a joint at each end and at each set of blades, which it holds; the rest spread evenly between them, a little aside where something is in the way
  const held = [a, ...traps.filter((t) => t.def.kind === 'blades').map((t) => t.s), b].sort((x, y) => x - y), joints = [a];
  held.slice(1).forEach((to, i) => {
    const from = held[i], n = Math.max(1, Math.round((to - from) / EVERY[pipe ? 'pipe' : 'tube']));
    for (let k = 1; k < n; k++) {
      const s = Math.round(from + ((to - from) * k) / n), off = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6, -7, 7, -8, 8].find((d) => free(s + d - 1.4, s + d + 1.4, 0, Math.PI * R));
      if (off !== undefined) joints.push(s + off);
    }
    joints.push(to);
  });
  for (const s of joints) {
    hoop(s, JOINT, -Math.PI * R, Math.PI * R, s === a || s === b ? 1.7 : 1);
    // on the pipe, copper plates with two rivets (in the tube they looked like something to dodge)
    if (pipe) for (const turn of [-135, -45, 45, 135]) {
      const lat = (turn * Math.PI * R) / 180;
      hoop(s, PLATE, lat - 1.05, lat + 1.05, s === a || s === b ? 1.6 : 1);
      for (const off of [-0.48, 0.48]) {
        const p = at(s, lat + off, 0.15), up = at(s, lat + off, 1.15).sub(p), g = new THREE.CylinderGeometry(0.22, 0.28, 0.12, 14).toNonIndexed().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up)).translate(p.x, p.y, p.z);
        pos.push(...g.attributes.position.array);
        for (let i = 0; i < g.attributes.position.count; i++) face.push(NAMES.indexOf('rivet'));
      }
    }
  }
  /** Something flat on the floor, along it: `half(k)` = how wide at k (0..1) of its way. */
  const along = (s: number, long: number, lat: number, up: number, half: (k: number) => number, ink: Ink) => {
    for (let j = 0; j < long; j++) {
      const [w, x] = [half(j / long), half((j + 1) / long)];
      quad([at(s + j, lat - w, up), at(s + j, lat + w, up), at(s + j + 1, lat + x, up), at(s + j + 1, lat - x, up)], at(s + j + 0.5, lat, up - 1), ink);
    }
  };
  // marks of speed, as everywhere (long, lopsided, standing still), all round the pipe, one here, one there; none in the tube: its bands are enough
  if (pipe) for (let s = a + 6, i = 0; s < b - 26; s += 17, i++) {
    const long = 22 + Math.round(6 * luck(i + 20)), lat = across(S[a], (i * 137.5 * Math.PI * R) / 180);
    if (free(s, s + long, lat, 0.4)) along(s, long, lat, 0.035, (k) => 0.33 * (k < 0.3 ? k / 0.3 : (1 - k) / 0.7), 'dim');
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, painted(SPEED.shade));
  mesh.receiveShadow = true;
  return mesh;
}

/** Blades across a tube, as wide as what you hit: red (the same in the sun and out of it) with an ivory rim, on a copper hub. */
export function blades({ def }: Trap): THREE.Mesh | null {
  if (def.kind !== 'blades') return null;
  const r = def.r - 0.05, half = (def.wide * Math.PI) / 360, rim = 0.32, all: THREE.BufferGeometry[] = [];
  const cake = (r0: number, r1: number, from: number, to: number, depth: number, ink: Ink) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r1, from, to, false);
    if (r0) s.absarc(0, 0, r0, to, from, true);
    else s.lineTo(0, 0);
    all.push(inked(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -depth / 2), ink));
  };
  for (let i = 0; i < def.n; i++) {
    const a = (i / def.n) * 2 * Math.PI;
    cake(0, r - rim, a - half, a + half, 0.34, 'red');
    cake(r - rim, r, a - half, a + half, 0.5, 'ivory');
    for (const side of [-1, 1]) all.push(inked(new THREE.BoxGeometry(r, rim, 0.5).translate(r / 2, (-side * rim) / 2, 0).rotateZ(a + side * half), 'ivory'));
  }
  const drum = (radius: number, long: number, ink: Ink) => all.push(inked(new THREE.CylinderGeometry(radius, radius, long, 28).rotateX(Math.PI / 2), ink));
  drum(1, 0.9, 'copperDark'), drum(0.82, 1.2, 'copper'), drum(0.34, 1.45, 'rivet');
  return new THREE.Mesh(mergeGeometries(all), painted(SPEED.shade));
}

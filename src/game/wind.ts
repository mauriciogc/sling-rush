// Gusts of wind: white strokes with a curl in them, the arches' and the fans'.
import * as THREE from 'three';
import type { Race } from '../sim/race.ts';
import { onTrack } from '../sim/track.ts';
import { luck } from './place.ts';
import { glsl } from './toon.ts';

/** Each stroke runs along its own line, thin at both ends. aRun = m from its start, how long it is, when it sets off; aWay = where it heads, and which edge this is. */
const GUST = `
  uniform float uTime; attribute vec3 aRun; attribute vec4 aWay;
  void main() {
    float behind = mod(uTime * PACE + aRun.z, CYCLE) - aRun.x, k = clamp(behind / TAIL, 0.0, 1.0);
    vec4 eye = modelViewMatrix * vec4(position, 1.0);
    vec3 side = normalize(cross((modelViewMatrix * vec4(aWay.xyz, 0.0)).xyz, eye.xyz));
    float thick = pow(max(0.0, sin(k * 3.14159)), 0.7) * smoothstep(5.0, 18.0, -eye.z) * (1.0 - smoothstep(SEEN * 0.8, SEEN, -eye.z)) * clamp(min(aRun.x, aRun.y - aRun.x) / ENDS, 0.0, 1.0);
    eye.xyz += side * aWay.w * WIDE * max(1.0, -eye.z / 45.0) * thick * step(0.2, thick); // (thinner than that it breaks into dots)
    gl_Position = projectionMatrix * eye;
  }`;
const PIECES = 110; // each stroke's

/** `pace` m/s, each stroke `tail` m long and half as `wide`, `rest` m (at least its tail) before it sets off again. `seen` = m off at which it is no longer drawn; `ends` = m its line takes to thin out at both ends, or a stroke that gets there looks cut. `every` = they all set off together, each time it has run that many m (instead of `rest`). */
export interface Blow { pace: number; tail: number; rest: number; wide: number; seen?: number; ends?: number; every?: number }
/** With `every`, its `seed` is m of head start. */
export interface Stroke { line: THREE.Vector3[]; seed: number }

export function gusts(strokes: Stroke[], clock: { value: number }, { pace, tail, rest, wide, seen = 9999, ends = 0.001, every = 0 }: Blow, color = 0xfffaed): THREE.Mesh {
  const pos: number[] = [], run: number[] = [], way: number[] = [], idx: number[] = [];
  for (const { line, seed } of strokes) {
    const path = new THREE.CatmullRomCurve3(line), long = path.getLength(), from = pos.length / 3;
    for (let i = 0; i <= PIECES; i++) {
      const p = path.getPointAt(i / PIECES), d = path.getTangentAt(i / PIECES);
      for (const k of [-1, 1]) pos.push(p.x, p.y, p.z), run.push((i / PIECES) * long, long, every ? seed : luck(seed) * 400), way.push(d.x, d.y, d.z, k);
      if (i < PIECES) idx.push(from + i * 2, from + i * 2 + 1, from + i * 2 + 3, from + i * 2, from + i * 2 + 3, from + i * 2 + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 3));
  g.setAttribute('aWay', new THREE.Float32BufferAttribute(way, 4));
  g.setIndex(idx);
  const defines = Object.fromEntries(Object.entries({ PACE: pace, TAIL: tail, REST: rest, WIDE: wide, SEEN: seen, ENDS: ends }).map(([k, v]) => [k, v.toFixed(3)]));
  defines.CYCLE = every ? every.toFixed(3) : '(aRun.y + REST)';
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: clock }, defines, side: THREE.DoubleSide, vertexShader: GUST, fragmentShader: `void main() { gl_FragColor = vec4(${glsl(color)}, 1.0);\n#include <colorspace_fragment>\n}` }));
}

/** A curl in a stroke, at `b`: once round in the plane of `side` and `up`, `r` wide, moving `drift` m along `on` meanwhile. */
export const curl = (b: THREE.Vector3, side: THREE.Vector3, r: number, on: THREE.Vector3, drift: number, up = new THREE.Vector3(0, 1, 0)): THREE.Vector3[] => Array.from({ length: 8 }, (_, j) => {
  const turn = ((j + 1) / 8) * 2 * Math.PI;
  return b.clone().addScaledVector(side, r * Math.sin(turn)).addScaledVector(on, ((j + 1) / 8) * drift).addScaledVector(up, r * (1 - Math.cos(turn)));
});

/** Gusts going your way: over the course, each with a curl in it, and two into every arch in the air. */
export function overArches(race: Race, s0: number, s1: number, clock: { value: number }): THREE.Mesh {
  const S = race.track.samples, strokes: Stroke[] = [];
  const spot = (s: number, lat: number, up: number) => new THREE.Vector3().copy(onTrack(S[Math.min(s1 - 1, Math.round(s))], lat, up) as THREE.Vector3);
  for (let s = s0 + 112, i = 0; s < s1 - 75; s += 13, i++) {
    const lat = (i % 2 ? 1 : -1) * (3 + 13 * luck(i + 3)), up = 2 + 13 * luck(i + 8), r = 2.2 + 1.6 * luck(i + 14), out = Math.sign(lat), a = spot(s, lat, up), b = spot(s + 38, lat, up + 1.5), c = spot(s + 70, lat * 0.8, up + 0.5), on = b.clone().sub(a).normalize(), side = new THREE.Vector3().copy(S[Math.round(s)].right as THREE.Vector3).multiplyScalar(out);
    // (the curl facing whoever comes: seen from its side it is a line)
    strokes.push({ line: [a, a.clone().lerp(b, 0.5).setY((a.y + b.y) / 2 + 0.9), b, ...curl(b, side, r, on, 5.6), c], seed: i });
  }
  for (const x of race.traps) if (x.def.kind === 'gate' && x.def.up > 6 && x.s >= s0 && x.s < s1) for (const side of [-1, 1]) {
    const { p, q } = x.pose(0), off = (l: number, u: number, z: number) => new THREE.Vector3(l, u, z).applyQuaternion(q as THREE.Quaternion).add(p as THREE.Vector3);
    strokes.push({ line: [off(side * 13, 5, -46), off(side * 9, 3.5, -26), off(side * 3.4, side * 1.6, -7), off(side * 1.8, side * 0.8, 1), off(side * 1.4, 0.4, 12), off(side * 3, 1, 24)], seed: x.s + side });
  }
  const mesh = gusts(strokes, clock, { pace: 85, tail: 30, rest: 60, wide: 0.24 });
  mesh.frustumCulled = false;
  return mesh;
}

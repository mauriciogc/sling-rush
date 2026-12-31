// The rails you hang from (sim/cables.ts): a copper bar to hold on to under a petrol beam, hung from gates that stand in the clouds. Its greens speed you up; one that ends turns red and ivory, in ever
// shorter bands, to the red buffer that knocks you off it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { cableAt, railAt } from '../sim/cables.ts';
import { onTrack } from '../sim/track.ts';
import { qBasis } from '../sim/vec.ts';
import { passes } from './place.ts';
import { inked, painted, pillars, type Ink } from './speed.ts';
import { glsl, INK, SPEED, toon } from './toon.ts';

/** m: how thick the bar is, the beam over it (half as wide: thin, or yours would cover the screen; from, to), and from one point drawn to the next. */
const BAR = 0.13, BEAM = { half: 0.1, from: 0.22, to: 0.62 }, STEP = 2.5;
/** The end of one that stops: m of it in bands, at most and as a share of it, and how long they are, first and last. */
const WARNS = { long: 115, share: 0.8, bands: [7, 2.4] } as const;
const BUFFER = { r: 1.55, low: 1.15 }; // m, and how far under the bar its middle is: right where you hang
/** The gates: m from one to the next, how high over the course's line, how far out its posts, and how thick its beam. */
const GATE = { every: 68, high: 15, out: 4.5, thick: 1.5 };
const GLOW = `
  float way = fract((vOn.y - uTime * 14.0) / 6.0);
  tone = mix(tone, ${glsl(INK.boostLine)}, cut(0.55, way));`;

export function cables(race: Race, s0: number, s1: number, clock: { value: number }): THREE.Object3D[] {
  const { track } = race, S = track.samples, mine = track.cables.filter((k) => k.s0 >= s0 && k.s0 < s1), all: THREE.BufferGeometry[] = [], green: THREE.BufferGeometry[] = [], v = (p: unknown) => new THREE.Vector3().copy(p as THREE.Vector3);
  /** Across and up at metre `s` of a rail, and where it is. */
  const frame = (k: (typeof mine)[number], s: number) => {
    const p = v(railAt(track, k, s)), fwd = v(railAt(track, k, Math.min(k.s1, s + 0.5))).sub(v(railAt(track, k, Math.min(k.s1, s + 0.5) - 1))).normalize(), right = fwd.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
    return { p, fwd, right, up: right.clone().cross(fwd) };
  };
  /** A bar along a rail, `shape` its section, [right, up], going round. */
  const along = (k: (typeof mine)[number], from: number, to: number, shape: [number, number][], smooth: boolean): THREE.BufferGeometry => {
    const n = Math.max(1, Math.round((to - from) / STEP)), pos: number[] = [], nor: number[] = [], on: number[] = [], N = shape.length;
    const rings = Array.from({ length: n + 1 }, (_, i) => {
      const s = from + ((to - from) * i) / n, f = frame(k, s);
      return { s, f, at: shape.map(([x, y]) => f.p.clone().addScaledVector(f.right, x).addScaledVector(f.up, y)) };
    });
    const middle = shape.reduce((a, [x, y]) => [a[0] + x / N, a[1] + y / N], [0, 0]);
    const put = (r: (typeof rings)[number], j: number, face: number) => {
      const [x, y] = smooth ? [shape[j][0] - middle[0], shape[j][1] - middle[1]] : (([a, b]) => [a[1] - b[1], b[0] - a[0]])([shape[face], shape[(face + 1) % N]]), out = r.f.right.clone().multiplyScalar(x).addScaledVector(r.f.up, y).normalize();
      pos.push(...r.at[j].toArray()), nor.push(...out.toArray()), on.push(0, r.s, 0, 0);
    };
    for (let i = 1; i <= n; i++) for (let j = 0; j < N; j++) {
      const [a, b] = [rings[i - 1], rings[i]], l = (j + 1) % N;
      for (const [r, c] of [[a, j], [a, l], [b, l], [a, j], [b, l], [b, j]] as const) put(r, c, j);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
    return g;
  };
  // (clockwise, seen from behind: so its faces look out)
  const round = (r: number) => Array.from({ length: 8 }, (_, i): [number, number] => [Math.cos((-i / 8) * 2 * Math.PI) * r, Math.sin((-i / 8) * 2 * Math.PI) * r]);
  const { half, from, to } = BEAM, bar = round(BAR), beam: [number, number][] = [[-half, from], [-half, to], [half, to], [half, from]], web: [number, number][] = [[-0.05, 0], [-0.05, from], [0.05, from], [0.05, 0]];
  const plain = (g: THREE.BufferGeometry, ink: Ink) => (g.deleteAttribute('aOn'), all.push(inked(g, ink)));
  const put = (k: (typeof mine)[number], s: number, g: THREE.BufferGeometry, ink: Ink) => {
    const f = frame(k, s);
    plain(g.applyMatrix4(new THREE.Matrix4().makeBasis(f.right.clone().negate(), f.up, f.fwd).setPosition(f.p)), ink);
  };
  for (const k of mine) {
    const long = k.s1 - k.s0, warns = k.stops ? k.s1 - Math.min(WARNS.long, long * WARNS.share) : k.s1;
    plain(along(k, k.s0, warns, bar, true), 'copper'), plain(along(k, k.s0, warns, beam, false), 'petrol'), plain(along(k, k.s0, k.s1, web, false), 'navy');
    for (let s = warns, i = 0; s < k.s1 - 0.01; i++) {
      const x = (s - warns) / (k.s1 - warns), end = Math.min(k.s1, s + WARNS.bands[0] + (WARNS.bands[1] - WARNS.bands[0]) * x), ink = i % 2 ? 'ivory' : 'red';
      plain(along(k, s, end, bar, true), ink), plain(along(k, s, end, beam, false), ink);
      s = end;
    }
    for (const [a, b] of k.greens) {
      green.push(along(k, a, b, round(BAR * 2.1), true), along(k, a, b, beam.map(([x, y]): [number, number] => [x * 1.25, y + (y > 0.5 ? 0.06 : -0.06)]), false));
    }
    // where it begins, and where it goes on past the landing's edge: copper round a gold rivet
    for (const s of k.stops ? [k.s0] : [k.s0, k.s1]) put(k, s, new THREE.BoxGeometry(0.9, 1.15, 0.7).translate(0, 0.42, 0), 'copper'), put(k, s, new THREE.SphereGeometry(0.24, 12, 8).translate(0, 0.45, -0.36), 'rivet');
    if (k.stops) {
      const disc = (r: number, thick: number, z: number) => new THREE.CylinderGeometry(r, r, thick, 28).rotateX(Math.PI / 2).translate(0, -BUFFER.low, z);
      put(k, k.s1, disc(BUFFER.r, 0.5, 0.25), 'red'), put(k, k.s1, disc(BUFFER.r * 0.62, 0.1, -0.02), 'ivory'), put(k, k.s1, disc(BUFFER.r * 0.34, 0.1, -0.06), 'red');
      put(k, k.s1, disc(BUFFER.r * 0.7, 0.7, 0.7), 'copperDark'), put(k, k.s1, new THREE.BoxGeometry(0.7, 1.5, 0.6).translate(0, 0.2, 0.55), 'copper');
    }
  }
  // the gates they hang from
  const first = S.findIndex((f, s) => s >= s0 && f.hung), last = S.findIndex((f, s) => s > first && !f.hung) - 1, posts: THREE.Matrix4[] = [], n = Math.max(1, Math.round((last - first - 16) / GATE.every));
  for (let i = 0; i <= n; i++) {
    const s = Math.round(first + 8 + ((last - first - 16) * i) / n), f = S[s], w = f.half + GATE.out, flat = v(f.fwd).setY(0).normalize(), right = flat.clone().cross(new THREE.Vector3(0, 1, 0)), mid = v(f.p).setY(f.p.y + GATE.high);
    const feet = [-1, 1].map((x) => mid.clone().addScaledVector(right, x * w));
    // (none where the course goes by below, or over it)
    if (feet.some((p) => passes(S, p, 3, (_, j) => Math.abs(j - s) > 40))) continue;
    posts.push(...feet.map((p) => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)));
    const stand = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().copy(qBasis(right.clone().negate(), { x: 0, y: 1, z: 0 }, flat))).setPosition(mid), box = (x: number, y: number, z: number, at: [number, number, number], ink: Ink) => plain(new THREE.BoxGeometry(x, y, z).translate(...at).applyMatrix4(stand), ink);
    box(w * 2, GATE.thick, 1.2, [0, 0, 0], 'petrol'), box(w * 2 + 0.6, 0.4, 1.7, [0, GATE.thick / 2 + 0.2, 0], 'ivory');
    for (const x of [-0.5, 0.5]) box(1.3, GATE.thick + 0.3, 1.5, [x * w, 0, 0], 'copper');
    for (const k of mine) {
      if (s < k.s0 + 1 || s > k.s1 - 1) continue;
      const { lat, up } = cableAt(k, s), foot = v(onTrack(f, lat, up)), high = mid.y - GATE.thick / 2 - foot.y - to;
      plain(new THREE.CylinderGeometry(0.13, 0.13, high, 8).translate(foot.x, foot.y + to + high / 2, foot.z), 'copper');
      put(k, s, new THREE.BoxGeometry(0.8, 0.8, 1.1).translate(0, 0.5, 0), 'copper');
    }
  }
  const out: THREE.Object3D[] = [new THREE.Mesh(mergeGeometries(all), painted(SPEED.shade))];
  if (green.length) out.push(new THREE.Mesh(mergeGeometries(green), toon(INK.boost, { vary: 'vec4 vOn;', vertex: 'vOn = aOn;', paint: GLOW, uniforms: { uTime: clock } })));
  if (posts.length) out.push(pillars(posts));
  return out;
}

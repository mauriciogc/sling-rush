// The river as it is drawn: its surface, the sheet that goes over the waterfall, and the drops.
import * as THREE from 'three';
import type { Race } from '../sim/race.ts';
import { BEYOND } from './upfall.ts';
import { flowAt } from '../sim/river.ts';
import { onTrack } from '../sim/track.ts';
import { norm, scale, add, type V3 } from '../sim/vec.ts';
import { Drops } from './place.ts';

const ACROSS = 40, BROAD = 1; // pieces across, and m each may be: more of them in a broad river, and a row only every other metre
const SHEET = { rows: 14, out: 9 }; // rows of the falling sheet, and how fast it leaves the edge, m/s

/** Its look, as a cartoon: flat colours with hard edges. The plain water is a web of pale cells, drawn out along the current; the streaks, dark and
 * smooth, with a pale edge and a few long quick lines; the foam, white. All of it runs with the water. */
const VARY = 'varying vec2 vOn; varying vec3 vKind; flat varying float vRock;';
export const LOOK = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  // how far from the edge between two cells, 0 = on it
  float cells(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), o = vec2(hash(i + g), hash(i + g + 57.0));
      float d = length(g + 0.5 + 0.38 * sin(uTime * 1.6 + 6.283 * o) - f);
      if (d < a) { b = a; a = d; } else b = min(b, d);
    }
    return b - a; }
  // a hard edge, as sharp as the pixels allow
  float edge(float at, float x, float w) { return smoothstep(at - w, at + w, x); }
  float cut(float at, float x) { float w = max(fwidth(x), 0.004); return edge(at, x, w); }`;
const COLOR = `
  float far = smoothstep(60.0, 150.0, length(vViewPosition)); // (over there the lines would only flicker)
  vec2 run = vec2(vOn.x * 0.36, (vOn.y - uTime * 26.0) * 0.12);
  // (the cells are the dearest of it: not worked out where they don't show)
  float web = (1.0 - cut(0.075, far < 1.0 ? cells(run + 0.12 * noise(run * 3.0)) : 1.0)) * (1.0 - far);
  vec3 water = mix(PLAIN, PALE, web);
  float quick = vKind.x + (noise(vec2(vOn.x * 0.5, (vOn.y - uTime * 40.0) * 0.2)) - 0.5) * 0.16;
  float lines = cut(0.77, noise(vec2(vOn.x * 2.2, (vOn.y - uTime * 58.0) * 0.045))) * (1.0 - far);
  water = mix(water, PALE, cut(0.3, quick));
  water = mix(water, mix(QUICK, LINE, lines), cut(0.46, quick));
  float froth = noise(vec2(vOn.x * 0.9, (vOn.y - uTime * 15.0) * 0.3));
  float white = max(cut(0.62, vKind.y + (froth - 0.5) * 0.6), cut(0.75, vKind.z * 1.1 + (froth - 0.5) * 0.9));
  // round each rock a ring that beats, and a tail down the river (how sharp, worked out before the loop: inside it, it would leave specks)
  float wx = max(fwidth(vOn.x), 0.004), wide = max(wx, fwidth(vOn.y));
  for (int k = 0; k < NEAR; k++) {
    int i = int(vRock + 0.5) + k;
    if (i >= ROCKS) break;
    vec2 d = vOn - uRocks[i].xy; float r = uRocks[i].z;
    if (abs(d.x) > r + 3.0 || d.y < -r - 3.0 || d.y > 16.0) continue;
    float off = length(d) - r, beat = 0.5 + 0.5 * sin(uTime * 5.0 + float(i) * 2.0), wob = (froth - 0.5) * 0.5;
    white = max(white, 1.0 - edge(0.5 + 0.2 * beat, off + wob, wide));
    white = max(white, 1.0 - edge(0.14 * smoothstep(r * 0.8, -r * 0.4, d.y), abs(off + wob - 1.1 - 0.35 * beat) + 0.001, wide));
    float down = d.y / 15.0, side = abs(abs(d.x) - r * (1.0 + 0.35 * down)); // (the tail: a line off each side, thinner and thinner)
    if (d.y > 0.0) white = max(white, 1.0 - edge(0.42 * (1.0 - down), side + wob * 0.5, wx));
  }
  water = mix(water, vec3(0.96), white);
  diffuseColor.rgb = water;
  diffuseColor.a = mix(0.92, 1.0, white);`;

const WET = 0.02; // m deep, for there to be water
const TAIL = { back: 20, on: 8 }; // m: a rock is looked at by the water this far down the river from it, and this far up (its tail, 16, its ring, 3, and a row of the mesh)

export class Water {
  readonly group = new THREE.Group();
  private rivers: { s: number; mesh: THREE.Mesh }[] = [];
  private clock = { value: 0 };
  private drops = new Drops(0xeaf6fb, 260, 0.45);

  constructor(race: Race) {
    // (each river its own, with its own rocks)
    race.track.samples.forEach((f, s, S) => {
      if (f.deep <= WET || S[s - 1]?.deep > WET) return;
      let s1 = s + 1;
      while (S[s1]?.deep > WET) s1++;
      const mesh = this.river(race, s, s1);
      this.group.add(mesh), this.rivers.push({ s, mesh });
    });
    this.group.add(this.drops.mesh);
  }
  /** Only the rivers that are there: none past a black hole you haven't gone through, nor before it once you have. */
  show(there: (s: number) => boolean): void {
    for (const { s, mesh } of this.rivers) mesh.visible = there(s);
  }
  private river(race: Race, s0: number, s1: number): THREE.Mesh {
    const { samples, cliffs } = race.track, across = Math.max(ACROSS, Math.ceil((2 * Math.max(...samples.slice(s0, s1).map((x) => x.half))) / BROAD)), broad = across > ACROSS;
    const pos: number[] = [], on: number[] = [], kind: number[] = [], chop: number[] = [], idx: number[] = [], first: number[] = [];
    const rocks = race.track.traps.flatMap(({ def, s, lat }) => (def.kind === 'rock' && s >= s0 && s < s1 ? [new THREE.Vector3(lat, s, def.r)] : [])).sort((a, b) => a.y - b.y);
    let near = 1; // the most rocks any of its water is close to: only those are looked at, from the first of them on (`rock`), at each pixel
    const row = (s: number, at: (lat: number) => V3, up: V3, falls: number, white: number) => {
      const base = pos.length / 3, S = samples[s], w = S.half, y = s + falls, from = rocks.findIndex((x) => x.y > y - TAIL.back), by = from < 0 ? rocks.length : from;
      near = Math.max(near, rocks.reduce((n, x, i) => (x.y - x.z < y + TAIL.on ? i + 1 : n), 0) - by);
      for (let k = 0; k <= across; k++) {
        const lat = ((2 * k) / across - 1) * w, f = flowAt(race.track, s, lat), p = at(lat);
        pos.push(p.x, p.y, p.z);
        on.push(lat, s + falls);
        kind.push(f.fast, f.foam, white);
        first.push(by);
        chop.push(up.x, up.y, up.z, falls ? 0 : Math.min(1, S.deep / 2));
      }
      return base;
    };
    const join = (a: number, b: number) => {
      for (let k = 0; k < across; k++) idx.push(a + k, a + k + 1, b + k + 1, a + k, b + k + 1, b + k);
    };
    let prev = -1;
    for (let s = s0; s < s1; s++) {
      if (broad && s % 2 && s > s0 && s < s1 - 1 && !cliffs.some((c) => c - s >= 0 && c - s < 2)) continue;
      const S = samples[s], cliff = cliffs.includes(s), pool = cliffs.find((c) => s >= c && s - c < 26);
      if (cliff && prev >= 0) {
        // over the edge: a sheet that arcs down to the pool
        const L = samples[s - 1], foot = onTrack(S, 0, S.deep), edge = onTrack(L, 0, L.deep), high = edge.y - foot.y, T = Math.sqrt((2 * high) / 22);
        for (let i = 1; i <= SHEET.rows; i++) {
          const t = (i / SHEET.rows) * T, base = row(s - 1, (lat) => add(add(onTrack(L, lat, L.deep), L.fwd, SHEET.out * t), { x: 0, y: -11 * t * t, z: 0 }), L.up, i * 2.2, (i / SHEET.rows) * 0.9);
          join(prev, base);
          prev = base;
        }
        prev = -1;
      }
      const base = row(s, (lat) => onTrack(S, lat, S.deep), S.up, 0, pool === undefined ? 0 : Math.max(0, 1 - Math.abs(s - pool - SHEET.out * 1.5) / 13));
      if (prev >= 0) join(prev, base);
      prev = base;
    }
    // up a wall it goes on past where you leave it: over the mouth of the cave; or off its top, opening out into foam
    const top = samples[s1 - 1], cave = !!samples[s1]?.shaft, long = cave ? BEYOND.cave : BEYOND.crest;
    if (top.rise) for (let m = 2.5; m <= long; m += 2.5) {
      const k = m / long, base = row(s1 - 1, (lat) => add(add(onTrack(top, lat * (cave ? 1 : 1 + 0.35 * k * k), top.deep), top.fwd, m), top.up, cave ? 0 : -5 * k * k * (lat / top.half) ** 2), top.up, m, Math.max(0, m - long + 14) / 12);
      join(prev, base);
      prev = base;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('on', new THREE.Float32BufferAttribute(on, 2));
    g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3));
    g.setAttribute('rock', new THREE.Float32BufferAttribute(first, 1));
    g.setAttribute('chop', new THREE.Float32BufferAttribute(chop, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    if (top.rise) for (let i = 0; i < on.length / 2; i++) { // (up a wall, lit nearly as the river is, or it would go grey)
      const f = samples[Math.min(s1 - 1, Math.floor(on[i * 2 + 1]))], n = norm(add(scale(f.up, 0.6), { x: 0, y: 1, z: 0 }));
      if (f.rise) g.attributes.normal.setXYZ(i, n.x, n.y, n.z);
    }
    if (!rocks.length) rocks.push(new THREE.Vector3(0, -1e4, 1)); // (its list can't be empty)
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, side: THREE.DoubleSide, forceSinglePass: true });
    mat.defines = { ...mat.defines, ROCKS: rocks.length, NEAR: near, PLAIN: 'vec3(0.05, 0.4, 0.68)', PALE: 'vec3(0.3, 0.72, 0.9)', QUICK: 'vec3(0.01, 0.12, 0.38)', LINE: 'vec3(0.12, 0.5, 0.85)' };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.clock;
      sh.uniforms.uRocks = { value: rocks };
      sh.vertexShader = `attribute vec2 on; attribute vec3 kind; attribute vec4 chop; attribute float rock; uniform float uTime; ${VARY}\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vOn = on; vKind = kind; vRock = rock;
        float x = on.y - 34.0 * uTime; // (as level(), in river.ts)
        transformed += chop.xyz * chop.w * 0.24 * (sin(x * 0.42 + on.x * 0.25) + 0.6 * sin(x * 0.27 - on.x * 0.5));`);
      sh.fragmentShader = `uniform float uTime; uniform vec3 uRocks[ROCKS]; ${VARY} ${LOOK}\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${COLOR}`);
    };
    const surface = new THREE.Mesh(g, mat);
    surface.receiveShadow = true;
    return surface;
  }

  /** A foot has hit the water at `p`, of someone going at `v`: `strong` 0..1. */
  kick(p: V3, v: V3, up: V3, strong: number): void {
    this.drops.splash(p, v, up, 2 + Math.round(2 * strong), 3 + 3 * strong);
  }
  /** `time` = the race clock; `dt` = s since the last frame, as the game runs. */
  update(race: Race, time: number, dt: number): void {
    this.clock.value = time;
    for (const b of race.balls) {
      if (!b.body.isEnabled()) continue;
      const v = b.body.linvel(), { up } = b.frame, p = add(b.body.translation(), up, -0.1);
      for (const e of b.events) if (e.kind === 'splash') this.drops.splash(p, v, up, 10 + Math.min(34, e.force), 4 + Math.min(12, e.force * 0.3));
    }
    this.drops.update(dt);
  }
}

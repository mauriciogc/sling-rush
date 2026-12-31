// What there is where you fly or fall: the blue rock with grass wherever it looks up, the spires you fall between and the sails held across them, the rings that push you, and the wind.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { onTrack } from '../sim/track.ts';
import type { Trap } from '../sim/traps.ts';
import { inks, luck, MIST, passes } from './place.ts';
import { stormy } from './tempest.ts';
import { glsl, INK, SPEED, toon } from './toon.ts';
import { curl, gusts, type Stroke } from './wind.ts';

/** The rock of the floating islands. `aFace` = 1 grass, -1 a paler face. `foot` = lost in the clouds below; not where you look straight down at it. `far` = a canyon's sides, paler, so the stones between them stand out. */
export const cliff = (foot: boolean, haze = SPEED.haze, far = false) => toon(far ? 0x86a8d4 : 0x4a73ad, { shade: [0.8, 0.8, 0.9], vary: 'vec4 vOn; float vFace;', vertex: 'vOn = vec4(cameraPosition.y - at.y, at.x + at.z, 0.0, 0.0); vFace = aFace;', paint: inks({ ...SPEED, haze }, `
  tone = mix(tone, ${glsl(far ? 0x9fc0e6 : 0x7ba7d8)}, step(0.5, -vFace));
  tone = mix(tone, ${glsl(0xb4d432)}, step(0.5, vFace));
  ${foot ? MIST : ''}`) });

/** Flat faces, each painted whole, and always facing away from what is `inside`. */
class Faces {
  private pos: number[] = [];
  private face: number[] = [];
  add(p: THREE.Vector3[], inside: THREE.Vector3, paint: number): void {
    for (let i = 2; i < p.length; i++) {
      const [a, b, c] = [p[0], p[i - 1], p[i]], n = b.clone().sub(a).cross(c.clone().sub(a));
      if (n.lengthSq() < 1e-8) continue;
      for (const q of n.dot(a.clone().sub(inside)) > 0 ? [a, b, c] : [a, c, b]) this.pos.push(q.x, q.y, q.z), this.face.push(paint);
    }
  }
  done(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aFace', new THREE.Float32BufferAttribute(this.face, 1));
    g.computeVertexNormals();
    return g;
  }
}

type Hold = { p: THREE.Vector3; r: number };
const SPIRES = { round: 6, off: 9, long: 34, tier: 9 }; // how many abreast; m from the edge of the sky; m each is long, at least, and from one of its ledges to the next
/** All round a fall, spires of rock one after another, in ledges: their tops rushing up past you tell how fast you go. `holds` = where a rope can be tied to them, and how thick they are there. */
export function spires(race: Race): { mesh: THREE.Mesh; holds: Hold[] } {
  const S = race.track.samples, holds: Hold[] = [], faces = new Faces(), C = 7;
  for (let k = 0; k < SPIRES.round; k++) {
    const a = (k / SPIRES.round) * 2 * Math.PI; // (none right over or under the ball: it would hide the way out)
    for (let i = 0, n = 0; i < S.length; i++) {
      if (!S[i].sky || S[i].shaft || S[i].flume || S[i].fwd.y > -0.9) continue;
      const seed = i * 0.13 + k * 31, r = 2.2 + 2.4 * luck(seed), out = SPIRES.off + r + 7 * luck(seed + 5), lat = Math.cos(a) * (S[i].half + out), up = Math.sin(a) * (S[i].sky + out);
      const start = i + Math.floor(n++ ? 0 : 40 * luck(k + 0.5)), tiers = Math.round((SPIRES.long * (1 + luck(seed + 9))) / SPIRES.tier), end = start + tiers * SPIRES.tier;
      i = end + 4 + Math.floor(12 * luck(seed + 2));
      if (!S[end]?.sky || S[end].fwd.y > -0.9) continue;
      const at = (s: number) => new THREE.Vector3().copy(onTrack(S[s], lat, S[s].mid + up) as THREE.Vector3), top = at(start), foot = at(end);
      if ([top, foot].some((p) => passes(S, p, r + 5, (b) => !b.sky && Math.hypot(b.p.x - p.x, b.p.y - p.y, b.p.z - p.z) < b.half + r + 5))) continue; // (the course goes by there)
      const x = new THREE.Vector3().copy(S[start].right as THREE.Vector3), y = new THREE.Vector3().copy(S[start].up as THREE.Vector3);
      const ring = (s: number, wide: number, salt: number) => {
        const p = at(s);
        return Array.from({ length: C }, (_, c) => {
          const turn = ((c + 0.5 * luck(seed + salt)) / C) * 2 * Math.PI, w = wide * (1 - 0.22 * luck(seed + c * 7 + salt));
          return p.clone().addScaledVector(x, Math.cos(turn) * w).addScaledVector(y, Math.sin(turn) * w);
        });
      };
      // each tier stands out over the end of the one above, and draws in on its way down; the first is a top of grass
      let above = [top.clone()];
      for (let t = 0; t < tiers; t++) {
        const s = start + t * SPIRES.tier, big = r * (0.75 + 0.45 * luck(seed + t * 3)), last = t === tiers - 1, head = ring(s, big, t), tail = last ? [at(end)] : ring(s + SPIRES.tier, big * 0.68, t), mid = at(s + 4), low = at(s + 1);
        holds.push({ p: low, r: big * 0.85 });
        for (let c = 0; c < C; c++) {
          const d = (c + 1) % C, shelf = above.length > 1 ? [above[c], above[d], head[d], head[c]] : [above[0], head[d], head[c]];
          faces.add(shelf, low, t % 3 ? -1 : 1);
          faces.add(tail.length > 1 ? [head[c], head[d], tail[d], tail[c]] : [head[c], head[d], tail[0]], mid, luck(seed + t * 11 + c) > 0.66 ? -1 : 0);
        }
        above = tail;
      }
    }
  }
  return { mesh: new THREE.Mesh(faces.done(), cliff(false)), holds };
}

/** A sail stretched across a fall, as wide as what you hit: red cloth with an ivory hem, tied by its corners to the spires with golden ropes. It sways, and gives under whoever lands on it. In its trap's frame. */
export class Sail {
  readonly group = new THREE.Group();
  private hit = { value: 0 };
  private trap: Trap;

  constructor(trap: Trap, hx: number, hy: number, holds: Hold[], clock: { value: number }) {
    this.trap = trap;
    const N = 16, pos: number[] = [], on: number[] = [], idx: number[] = [], bow = Math.min(hx, hy) * 0.07; // (its edges, drawn in a little between the corners, as tight cloth is)
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = (2 * i) / N - 1, v = (2 * j) / N - 1, at = j * (N + 1) + i;
      pos.push(u * (hx - bow * (1 - v * v)), v * (hy - bow * (1 - u * u)), 0), on.push(u, v, hx, hy);
      if (i < N && j < N) idx.push(at, at + N + 1, at + 1, at + 1, at + N + 1, at + N + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
    g.setAttribute('aFace', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    const cloth = toon(INK.trap, {
      vary: 'vec4 vOn;', vertex: 'vOn = aOn;', uniforms: { uTime: clock, uHit: this.hit },
      move: `float belly = (1.0 - aOn.x * aOn.x) * (1.0 - aOn.y * aOn.y);
        transformed.z += belly * (0.5 + 0.3 * sin(uTime * 4.0 + position.x * 0.5 + position.y * 0.35) + 2.6 * uHit);`,
      // strips sewn together, a hem all round, folds where the corners pull, and a golden patch on each
      paint: `
        vec2 in2 = (1.0 - abs(vOn.xy)) * vOn.zw; float edge1 = min(in2.x, in2.y), off = length(in2), turn = atan(in2.y, in2.x), least = min(vOn.z, vOn.w);
        float across = vOn.z > vOn.w ? vOn.x * vOn.z : vOn.y * vOn.w;
        tone = mix(tone, ${glsl(0xc94a35)}, step(0.5, fract(across / 6.0 + 0.25)));
        float thin = 0.1 * (1.0 - off / (least * 0.95));
        tone = mix(tone, ${glsl(0x8a2c22)}, step(0.0, thin) * max(1.0 - cut(thin, abs(turn - 0.52)), 1.0 - cut(thin, abs(turn - 1.05))));
        tone = mix(tone, ${glsl(0xfff0cd)}, 1.0 - cut(0.6, edge1));
        tone = mix(tone, ${glsl(0xf7b02c)}, 1.0 - cut(1.7, in2.x + in2.y));
        unshaded = 1.0;`,
    });
    cloth.side = THREE.DoubleSide;
    this.group.add(new THREE.Mesh(g, cloth));
    // from each corner, to the nearest spire further out; from one by the middle, to its own side: across it, the ropes looked like a barrier (the middle of the sky is at x = lat)
    const { p, q } = trap.pose(0), home = new THREE.Matrix4().compose(new THREE.Vector3().copy(p as THREE.Vector3), new THREE.Quaternion().copy(q as THREE.Quaternion), new THREE.Vector3(1, 1, 1)).invert(), here = holds.map(({ p, r }) => ({ p: p.clone().applyMatrix4(home), r })).filter(({ p }) => p.z < 2 && p.z > -45);
    const gold = toon(0xf7b02c, { shade: [0.78, 0.7, 0.66] }), parts: THREE.BufferGeometry[] = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      const corner = new THREE.Vector3(x * hx, y * hy, 0), inner = Math.abs(trap.lat) > 1 && (trap.lat - corner.x) * x > -1, out = here.filter(({ p }) => (p.y - corner.y) * y > 0 && (inner ? (p.x - trap.lat) * x < 0 : (p.x - corner.x) * x > -4));
      if (!out.length) continue;
      const to = out.reduce((a, b) => (b.p.distanceTo(corner) < a.p.distanceTo(corner) ? b : a)), way = to.p.clone().sub(corner), long = way.length() - to.r * 0.8, end = corner.clone().addScaledVector(way.normalize(), long);
      parts.push(new THREE.CylinderGeometry(0.17, 0.17, long, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way)).translate((corner.x + end.x) / 2, (corner.y + end.y) / 2, (corner.z + end.z) / 2));
      for (const [k, at] of [[0.5, corner], [0.75, end]] as const) parts.push(new THREE.SphereGeometry(k, 10, 8).translate(at.x, at.y, at.z));
    }
    if (parts.length) this.group.add(new THREE.Mesh(mergeGeometries(parts), gold));
  }
  /** `past` = m the ball the camera follows is past it. */
  update(time: number, past: number): void {
    const since = Math.max(0, time - this.trap.struck);
    this.group.visible = past < 0.7 || past > 20; // (once past it, it would come between the ball and the camera)
    this.hit.value = Math.exp(-since * 5) * Math.cos(since * 22);
  }
}

/** The wind where you fly or fall (a storm has its own, tempest.ts): white gusts going your way, now and then with a curl in them, and two into every ring. Falling, they are blue: white was lost against the clouds below. */
export function breeze(race: Race, clock: { value: number }): THREE.Mesh[] {
  const S = race.track.samples, flying: Stroke[] = [], falling: Stroke[] = [], v = (p: unknown) => new THREE.Vector3().copy(p as THREE.Vector3), storm = stormy(race), open = (s: number) => !!S[s]?.sky && !S[s].flume && !S[s].shaft && !S[s].rise && !storm(s);
  for (let s = 0, i = 0; s < S.length; s += 13, i++) {
    if (!open(s) || !open(s + 70)) continue;
    const falls = S[s].fwd.y < -0.6, turn = i * 2.4 + luck(i), far = 8 + 9 * luck(i + 3), x = falls ? Math.cos(turn) * far : (i % 2 ? 1 : -1) * (4 + 12 * luck(i + 3)), y = falls ? Math.sin(turn) * far : -6 + 14 * luck(i + 8); // (never right in the way)
    const at = (m: number, k: number, high: number) => v(onTrack(S[s + m], x * k, S[s + m].mid + y + high)), up = v(S[s + 38].up), side = v(S[s + 38].right).multiplyScalar(Math.sign(x)), b = at(38, 1, 1.5), r = 1.8 + 1.4 * luck(i + 14);
    (falls ? falling : flying).push({ line: [at(0, 1, 0), at(19, 1, 1.6), b, ...(i % 3 ? curl(b, side, r, v(S[s + 38].fwd), 5.6, up) : []), at(70, 0.85, 0.5)], seed: i });
  }
  for (const x of race.traps) if (x.def.kind === 'ring') for (const side of [-1, 1]) {
    const { p, q } = x.pose(0), off = (l: number, u: number, z: number) => new THREE.Vector3(l, u, z).applyQuaternion(q as THREE.Quaternion).add(p as THREE.Vector3);
    flying.push({ line: [off(side * 9, 4, -34), off(side * 6.5, 3, -20), off(side * 2.7, side * 1.4, -6), off(side * 2, side, 1), off(side * 2.4, 0.4, 11), off(side * 4, 1, 22)], seed: x.s + side });
  }
  return [gusts(flying, clock, { pace: 85, tail: 30, rest: 60, wide: 0.22 }), gusts(falling, clock, { pace: 125, tail: 34, rest: 60, wide: 0.26 }, 0x5cc4f2)];
}

const WHIRL = { n: 3, turns: 1.1, from: -0.8, to: 9, wide: 0.32, pace: 0.75, tail: 0.6, last: 0.55, off: 75 }; // the gusts inside: how many, times round, m along from and to, m half as wide, runs a second, how much of the way each fills; as you go through, s they last and m/s they leave at
const WHIRLING = `
  uniform float uTime, uSince; attribute vec3 aWay, aRun; // aRun = how far along its way, 0..1; which edge; when it sets off
  void main() {
    float go = clamp(uSince / LAST, 0.0, 1.0), leaves = step(uSince, LAST);
    float k = (fract(uTime * PACE + aRun.z) * (1.0 + TAIL) - aRun.x) / TAIL;
    k = mix(k, 1.0 - aRun.x, leaves); // (as it leaves, all of it shows)
    float thick = k > 0.0 && k < 1.0 ? pow(sin(k * 3.14159), 0.7) : 0.0;
    thick *= mix(smoothstep(0.0, 0.18, aRun.x) * smoothstep(LAST, LAST + 0.5, uSince), 1.0 - go, leaves);
    vec3 p = position; p.z = (p.z + leaves * uSince * OFF) * (1.0 + leaves * go); p.xy *= 1.0 + 0.35 * leaves * go;
    vec4 eye = modelViewMatrix * vec4(p, 1.0);
    vec3 side = normalize(cross((modelViewMatrix * vec4(aWay, 0.0)).xyz, eye.xyz));
    eye.xyz += side * aRun.y * WIDE * max(1.0, -eye.z / 45.0) * thick * smoothstep(3.0, 13.0, -eye.z);
    gl_Position = projectionMatrix * eye;
  }`;
/** White gusts that whirl in through a ring `r` wide, one after another; and leave with whoever goes through. */
function whirl(r: number, clock: { value: number }, since: { value: number }): THREE.Mesh {
  const N = 48, pos: number[] = [], way: number[] = [], run: number[] = [], idx: number[] = [];
  const at = (lane: number, u: number) => {
    const a = (lane / WHIRL.n + WHIRL.turns * u) * 2 * Math.PI, far = r * (0.9 - 0.42 * u);
    return new THREE.Vector3(Math.sin(a) * far, Math.cos(a) * far, WHIRL.from + (WHIRL.to - WHIRL.from) * u);
  };
  for (let lane = 0; lane < WHIRL.n; lane++) for (let i = 0; i <= N; i++) {
    const u = i / N, p = at(lane, u), d = at(lane, u + 0.01).sub(at(lane, u - 0.01)).normalize(), k = pos.length / 3;
    for (const side of [-1, 1]) pos.push(p.x, p.y, p.z), way.push(d.x, d.y, d.z), run.push(u, side, lane / WHIRL.n);
    if (i < N) idx.push(k, k + 1, k + 3, k, k + 3, k + 2);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [['position', pos], ['aWay', way], ['aRun', run]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  g.setIndex(idx);
  const defines = Object.fromEntries((['pace', 'tail', 'wide', 'last', 'off'] as const).map((k) => [k.toUpperCase(), WHIRL[k].toFixed(3)]));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: clock, uSince: since }, defines, side: THREE.DoubleSide, vertexShader: WHIRLING, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' }));
  mesh.frustumCulled = false;
  return mesh;
}
/** A ring that pushes: fat, smooth and green, gusts whirling in through it. It stays still, and the gusts leave only with the player (with seven rivals in a row it seemed to shudder). In its trap's frame. */
export class Hoop {
  readonly group = new THREE.Group();
  private ring: THREE.Mesh;
  private wind: THREE.Mesh;
  private since = { value: 99 };
  private went = -99; // when the player last went through
  private in = false;

  constructor(r: number, clock: { value: number }) {
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.95, 0.95, 20, 72), toon(INK.boost, {
      // (two flat tones, lit always from the same corner of the screen, so it looks round from anywhere)
      paint: `tone = mix(${glsl(0x0b8f52)}, tone, cut(-0.12, dot(normalize(vNormal), vec3(-0.35, 0.8, 0.35)))); unshaded = 1.0;`,
    }));
    this.wind = whirl(r, clock, this.since);
    this.group.add(this.ring, this.wind);
  }
  /** `past` = m the ball the camera follows is past it; `mine` = it is the last ring that ball went through; `further` = m further back than usual the camera is. */
  update(time: number, past: number, mine: boolean, further: number): void {
    if (mine && !this.in) this.went = time;
    else if (time < this.went) this.went = -99; // (another race)
    this.in = mine;
    const since = (this.since.value = time - this.went), clear = past < 3 || past > 25 + further; // (behind the ball it would come between it and the camera)
    this.ring.visible = clear;
    this.wind.visible = clear || since < WHIRL.last;
  }
}

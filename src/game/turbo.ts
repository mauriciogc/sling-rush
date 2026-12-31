// The turbo arches of the speed sections: three round turquoise hoops, light running through them the way you go, on copper feet where there is a floor to stand on.
import * as THREE from 'three';
import type { Trap } from '../sim/traps.ts';
import { glsl, toon } from './toon.ts';

const HOOPS = { n: 3, apart: 2.1, open: 0.05 }; // each opens a little more toward whoever comes
const TONES = { front: 0x0a94b8, inside: 0x4fd3e2, outside: 0x0a7a9c, edge: 0xc9f6f8, copper: 0xd0651f, copperDark: 0x9a4115, rivet: 0xffae22 };
type Tone = keyof typeof TONES;
const NAMES = Object.keys(TONES) as Tone[];
/** What is swept along a hoop: [m out from what you go through, m along the course], with what the side from there to the next is painted. */
type Outline = [number, number, Tone][];
const BAND: Outline = [[0, -0.36, 'edge'], [0.14, -0.5, 'front'], [0.86, -0.5, 'outside'], [1, -0.36, 'outside'], [1, 0.5, 'outside'], [0, 0.5, 'inside']];
const FOOT: Outline = [[-0.16, -0.5, 'copper'], [0, -0.68, 'copper'], [1, -0.68, 'copper'], [1.16, -0.5, 'copperDark'], [1.16, 0.68, 'copperDark'], [-0.16, 0.68, 'copperDark']];
const BASE = FOOT.map(([out, on, tone]) => [out < 0.5 ? out - 0.22 : out + 0.22, on * 1.3, tone]) as Outline;

/** Flat white shards sliding on through the arch, over the faintest film. vAt = round it, 0..1, and metres along. */
const SHARDS = `
  uniform float uTime; varying vec2 vAt;
  void main() {
    float lane = vAt.x * 6.0 + vAt.y * 0.07, id = mod(floor(lane), 6.0), luck = fract(sin(id * 12.99 + 3.0) * 43758.5);
    float along = fract(vAt.y / 13.0 - uTime * (1.7 + 0.5 * luck) + luck * 5.0) / 0.5, thick = along < 1.0 ? 0.13 * along : 0.0, w = fwidth(vAt.x) * 6.0 + 0.005;
    float shard = (1.0 - smoothstep(thick - w, thick + w, abs(fract(lane) - 0.5))) * step(0.01, thick);
    gl_FragColor = vec4(mix(${glsl(TONES.inside)}, vec3(1.0), shard), mix(0.14, 1.0, shard));
    #include <colorspace_fragment>
  }`;

/** A turbo arch, in its trap's frame. */
export function turbo({ def }: Trap, clock: { value: number }): THREE.Group {
  const out = new THREE.Group();
  if (def.kind !== 'gate') return out;
  const { half, high, up } = def, stands = up < 6, pos: number[] = [], on: number[] = [], face: number[] = [], v = new THREE.Vector3();
  /** The way round hoop `i`, evenly: a whole ring in the air; or from the floor, up and over. */
  const way = (i: number): THREE.CatmullRomCurve3 => {
    const k = 1 + i * HOOPS.open * (stands ? 0.4 : 1), at = (a: number) => new THREE.Vector3(half * k * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.93, high * k * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.93, -i * HOOPS.apart);
    if (!stands) return new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, j) => at((j / 48) * 2 * Math.PI)), true);
    const leg = (x: number) => [0.7, 0.35].map((d) => new THREE.Vector3(x * half * k, -up * d, -i * HOOPS.apart)), foot = (x: number) => new THREE.Vector3(x * half * k, -up - 0.5, -i * HOOPS.apart);
    return new THREE.CatmullRomCurve3([foot(1), ...leg(1), ...Array.from({ length: 25 }, (_, j) => at((j / 24) * Math.PI)), ...leg(-1).reverse(), foot(-1)]);
  };
  /** Sweeps an outline along part of a hoop, from `a` to `b` of its length (0..1). */
  const sweep = (hoop: number, path: THREE.CatmullRomCurve3, long: number, outline: Outline, a: number, b: number, n: number, last = outline) => {
    const rows = Array.from({ length: n + 1 }, (_, j) => {
      const u = a + ((b - a) * j) / n, p = path.getPointAt(((u % 1) + 1) % 1 || (u > 0.5 && !path.closed ? 1 : 0)), t = path.getTangentAt(((u % 1) + 1) % 1 || (u > 0.5 && !path.closed ? 1 : 0)), k = j / n;
      return outline.map(([x, z], c) => new THREE.Vector3(p.x + t.y * (x + (last[c][0] - x) * k), p.y - t.x * (x + (last[c][0] - x) * k), p.z + z + (last[c][1] - z) * k));
    });
    const tri = (p: [THREE.Vector3, number, number][], tone: Tone) => { for (const [q, m, x] of p) pos.push(q.x, q.y, q.z), on.push(m, x, hoop, long), face.push(NAMES.indexOf(tone)); };
    for (let j = 1; j <= n; j++) outline.forEach(([x, , tone], c) => {
      const d = (c + 1) % outline.length, [m0, m1] = [a + ((b - a) * (j - 1)) / n, a + ((b - a) * j) / n].map((u) => u * long), y = outline[d][0];
      const [p, q, r, s] = [[rows[j - 1][c], m0, x], [rows[j - 1][d], m0, y], [rows[j][d], m1, y], [rows[j][c], m1, x]] as [THREE.Vector3, number, number][];
      tri([p, r, q], tone), tri([p, s, r], tone);
    });
    if (outline !== BAND) for (const [row, flip] of [[rows[0], 1], [rows[n], 0]] as const) for (let c = 2; c < row.length; c++) {
      const [p, q, r] = [row[0], row[c - 1], row[c]].map((x) => [x, 0, 0] as [THREE.Vector3, number, number]);
      tri(flip ? [p, q, r] : [p, r, q], 'copperDark');
    }
  };
  const rivet = (path: THREE.CatmullRomCurve3, u: number) => {
    const p = path.getPointAt(u), t = path.getTangentAt(u), g = new THREE.SphereGeometry(0.17, 12, 8).scale(1, 1, 0.6).toNonIndexed().translate(p.x + t.y * 0.5, p.y - t.x * 0.5, p.z - 0.7);
    pos.push(...g.attributes.position.array);
    for (let i = 0; i < g.attributes.position.count; i++) on.push(0, 0, 0, 0), face.push(NAMES.indexOf('rivet'));
  };
  for (let i = 0; i < HOOPS.n; i++) {
    const path = way(i), long = path.getLength();
    path.arcLengthDivisions = 400;
    path.updateArcLengths();
    sweep(i, path, long, BAND, 0, 1, 96);
    // copper: two feet on the floor; in the air, a hold at each side, down where the feet would be
    if (stands) for (const [a, b] of [[0, 1.7 / long], [1, 1 - 1.7 / long]]) {
      if (a < b) sweep(i, path, long, BASE, a, b, 4, FOOT);
      else sweep(i, path, long, FOOT, b, a, 4, BASE);
      rivet(path, a < b ? 1.25 / long : 1 - 1.25 / long);
    } else for (const mid of [0.625, 0.875]) sweep(i, path, long, FOOT, mid - 0.6 / long, mid + 0.6 / long, 5), rivet(path, mid);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  g.computeVertexNormals();
  // the light runs from hoop to hoop, the way you go; and on each, flat white glints: a broad one and a thin one, aslant
  const hoops = new THREE.Mesh(g, toon(0xffffff, {
    shade: [0.86, 0.9, 0.95], vary: 'float vFace; vec4 vOn;', vertex: 'vFace = aFace; vOn = aOn;', uniforms: { uTime: clock },
    paint: `${NAMES.map((n, i) => `if (vFace > ${i}.0 - 0.5) tone = ${glsl(TONES[n])};`).join(' ')}
      if (vFace < 3.5) {
        if (fract(uTime * 2.4 + floor(vOn.z + 0.5) / ${HOOPS.n}.0) < 0.3) tone = mix(tone, vec3(0.75, 0.97, 1.0), 0.5);
        float m = mod(vOn.x + vOn.y * 0.8 - vOn.w * 0.14 + vOn.z * 1.3, vOn.w * 0.5);
        if (vFace < 0.5) tone = mix(tone, vec3(1.0), cut(0.0, m) * (1.0 - cut(1.5, m)) + cut(2.0, m) * (1.0 - cut(2.4, m)));
      }`,
  }));
  hoops.castShadow = true;
  // the film between them
  const N = 72, film: number[] = [], at: number[] = [], idx: number[] = [], [near, far] = [way(HOOPS.n - 1), way(0)];
  for (let i = 0; i <= N; i++) {
    for (const path of [near, far]) v.copy(path.getPointAt(i / N)), film.push(v.x * 1.02, v.y * 1.02, v.z), at.push(i / N, v.z);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  }
  const wall = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(film, 3)).setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2)).setIndex(idx);
  out.add(hoops, new THREE.Mesh(wall, new THREE.ShaderMaterial({
    uniforms: { uTime: clock }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec2 aAt; varying vec2 vAt; void main() { vAt = aAt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: SHARDS,
  })));
  return out;
}

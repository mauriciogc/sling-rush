// The islands a river goes between: great slabs of the canyon's rock, as wide as what you run into, with stones standing on them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isleAt } from '../sim/river.ts';
import { onTrack, type Track } from '../sim/track.ts';
import { luck } from './place.ts';

const RIM = { low: 5, high: 6.4 }; // m over the river's floor: more than anybody jumps
const LEDGE = 4; // m along each of its flat faces

/** aOn = m in from its edge, metre of the course, height over the floor, m below its rim; aFace = 0 on top, 1 on its sides. */
export function isle(track: Track, k: Track['isles'][number], carve: (outline: [number, number][], faces: number, seed: number, rough: number) => THREE.BufferGeometry): THREE.BufferGeometry {
  const pos: number[] = [], on: number[] = [], face: number[] = [], rows: { s: number; lat: number; half: number; top: number; f: Track['samples'][number]; bite: number[] }[] = [];
  for (let s = Math.ceil(k.s0), i = 0; s <= k.s1; s = s === Math.floor(k.s1) ? Infinity : Math.min(Math.floor(k.s1), s + LEDGE), i++) {
    const { lat, half } = isleAt(k, s)!;
    rows.push({ s, lat, half, f: track.samples[s], top: RIM.low + (RIM.high - RIM.low) * luck(k.s0 + Math.floor(i / 3) * 1.3), bite: [-1, 1].map((x) => Math.min(0.5, half * 0.2) * luck(k.s0 + i * 2.7 + x + k.path[0].lat)) });
  }
  type Row = (typeof rows)[number];
  // (from the left bank over the top to the right one; its foot a little wider, under the water)
  const line = (r: Row) => [-1, -1, 0, 1, 1].map((side, j) => {
    const edge = r.half - (side < 0 ? r.bite[0] : r.bite[1]), low = j === 0 || j === 4, up = low ? -0.3 : side ? r.top : r.top + Math.min(0.9, r.half * 0.1);
    return { p: onTrack(r.f, r.lat + side * (edge + (low ? 0.35 : 0)), up), on: [side ? 0 : edge, r.s, up, r.top - up] };
  });
  const put = (c: ReturnType<typeof line>[number][], kind: number) => c.forEach((x) => (pos.push(x.p.x, x.p.y, x.p.z), on.push(...x.on), face.push(kind)));
  rows.slice(1).forEach((r, i) => {
    const a = line(rows[i]), b = line(r);
    for (let j = 0; j < 4; j++) put([a[j], a[j + 1], b[j + 1], a[j], b[j + 1], b[j]], j === 0 || j === 3 ? 1 : 0);
  });
  for (const [r, back] of [[rows[0], true], [rows[rows.length - 1], false]] as const) {
    const [a, b, , c, d] = line(r);
    put(back ? [a, c, b, a, d, c] : [a, b, c, a, c, d], 1);
  }
  const g = new THREE.BufferGeometry(), dressed = (q: THREE.BufferGeometry, o: number[], f: number[]) => {
    q.setAttribute('aOn', new THREE.Float32BufferAttribute(o, 4));
    q.setAttribute('aFace', new THREE.Float32BufferAttribute(f, 1));
    return q;
  };
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const all = [dressed(g, on, face)];
  // stones standing on it, wherever it is broad enough, none like the next
  for (let s = Math.ceil(k.s0) + 26, i = 0; s < k.s1 - 30; s += 19 + 16 * luck(i + k.s0), i++) {
    const at = Math.floor(s), { lat, half } = isleAt(k, at)!, r = half * (0.42 + 0.3 * luck(i * 3 + k.s0)), high = 3 + r * (0.8 + 1.5 * luck(i * 5 + k.s0));
    if (half < 3.5) continue;
    const q = carve([[r * 1.05, -1], [r * 0.86, high * 0.3], [r * 0.78, high * 0.55], [r, high * 0.78], [r * 0.98, high], [r * 0.7, high + 0.5], [0, high + 0.7]], 9, i + k.s0, 0.16), p = onTrack(track.samples[at], lat + (half - r - 0.8) * (luck(i * 7 + k.s0) - 0.5) * 1.6, RIM.low);
    const y = q.attributes.position, o = Array.from({ length: y.count }, (_, v) => [9, at, y.getY(v) + 5, high - y.getY(v)]).flat();
    q.deleteAttribute('uv');
    all.push(dressed(q.translate(p.x, p.y, p.z), o, new Array(y.count).fill(1)));
  }
  return mergeGeometries(all);
}

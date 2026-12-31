// The wells of the fortress (well.ts): the road ends and you fall down a round tower, its courses rushing up past you, darker the deeper; to a basin of water at its foot, or round and up again through its own tube (or along a road in it), lighter toward the way out.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { onTrack } from '../sim/track.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { banner } from './fort.ts';
import { inks } from './place.ts';
import { inked, painted } from './speed.ts';
import { FORT, glsl, INK, toon } from './toon.ts';

const SHAFT = { thick: 2.4, round: 40, ledge: 14, over: 6, lip: 1.1, kerb: 1.3 }; // m: its wall, how many pieces round it, from one ledge to the next, how high its middle is over a road, how far they stand out; how thick the stone round the mouths of the tube is

/** Blocks 5 m long and 2.6 high; lit by the open sky above, and violet by steps going down. vOn = m round it, m along, m under its rim, m to where it opens again. */
const PAINT = `
  unshaded = 1.0;
  float sunk = min(vOn.z, vOn.w * 1.6);
  float row = floor(vOn.y / 2.6), x = vOn.x / 5.06 + 0.5 * mod(row, 2.0), luck = hash(vec2(mod(floor(x), 18.0), row));
  vec3 day = mix(${glsl(0xf3dcc0)}, ${glsl(0xe2c6b4)}, step(0.66, luck)), deep = mix(${glsl(0x8d80a8)}, ${glsl(0x7a6c9a)}, step(0.66, luck)), night = mix(${glsl(0x574a80)}, ${glsl(0x4b3f72)}, step(0.66, luck));
  tone = mix(mix(day, mix(day, deep, 0.55), step(26.0, sunk)), deep, step(50.0, sunk));
  tone = mix(mix(tone, mix(deep, night, 0.5), step(74.0, sunk)), night, step(98.0, sunk));
  float joint = max(cut(0.975, abs(fract(x) - 0.5) * 2.0), cut(0.955, abs(fract(vOn.y / 2.6) - 0.5) * 2.0));
  tone = mix(tone, tone * 0.76, joint * (1.0 - far));`;

/** The shafts between metres `s0` and `s1`. */
export function shafts(race: Race, s0: number, s1: number): THREE.Object3D[] {
  const S = race.track.samples, out: THREE.Object3D[] = [], v = (p: unknown) => new THREE.Vector3().copy(p as THREE.Vector3);
  for (let from = s0; from < s1; from++) {
    if (!S[from].shaft || S[from].suck || S[from - 1]?.shaft) continue;
    let to = from;
    while (S[to + 1]?.shaft) to++;
    const rim = S[from - 1].p.y - 0.6, N = SHAFT.round, pos: number[] = [], on: number[] = [], idx: number[] = [], crown: THREE.Vector3[] = [], rows = to - from + 2, wet = !!S[to + 1]?.flume, R = (s: number) => S[s].shaft!, wide = R(from), mid = (s: number) => (S[s].flume ? S[s].mid : Math.max(S[s].mid, SHAFT.over));
    const at = (s: number, a: number, more = 0) => v(onTrack(S[s], Math.sin(a) * (R(s) + more), mid(s) - Math.cos(a) * (R(s) + more)));
    for (const [r, outside] of [[0, false], [SHAFT.thick, true]] as const) {
      const base = pos.length / 3;
      for (let k = 0; k <= N; k++) {
        const a = (k / N) * 2 * Math.PI;
        // from its rim, level with the road, down: what the bend has above it isn't there
        let s = from;
        while (s < to && at(s, a, r).y > rim) s++;
        const first = at(s, a, r), above = s > from ? at(s - 1, a, r) : first.clone().setY(rim + 0.01), top = above.lerp(first, (above.y - rim) / Math.max(0.01, above.y - first.y));
        if (!outside) crown.push(top);
        for (let i = 0; i < rows; i++) {
          const m = Math.max(s, from + i - 1), p = i ? at(m, a, r) : top;
          if (i && from + i - 1 < s) p.copy(top);
          pos.push(p.x, p.y, p.z), on.push((k / N) * 2 * Math.PI * wide, i ? m : s - 1, rim - p.y, wet ? 1e4 : to - m);
          if (k && i) {
            const [q, b, c, d] = [base + (k - 1) * rows + i - 1, base + (k - 1) * rows + i, base + k * rows + i - 1, base + k * rows + i];
            idx.push(...(outside ? [q, b, c, c, b, d] : [q, c, b, c, d, b]));
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    out.push(new THREE.Mesh(g, toon(INK.lip, { shade: FORT.shade, vary: 'vec4 vOn;', vertex: 'vOn = aOn;', paint: inks(FORT, PAINT) })));

    const all: THREE.BufferGeometry[] = [], frame = (s: number, p: THREE.Vector3) => new THREE.Matrix4().compose(p, new THREE.Quaternion().copy(qBasis(scale(S[s].right, -1), S[s].up, S[s].fwd)), new THREE.Vector3(1, 1, 1));
    // its battlements, one block every other piece of the rim (none where the road comes in)
    for (let k = 0; k < N; k += 2) {
      const p = crown[k], q = crown[k + 1], long = p.distanceTo(q);
      if (!S[from - 1].gap && p.distanceTo(v(S[from - 1].p)) < wide + 3) continue;
      const half = p.clone().add(q).multiplyScalar(0.5), way = q.clone().sub(p).normalize();
      all.push(inked(new THREE.BoxGeometry(long, 2.6, SHAFT.thick), 'ivory').applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(-way.z, way.x)).setPosition(half.x, rim + 0.6, half.z)));
    }
    // ledges, and between them the banners of the castle
    for (let s = from, n = 0; s < to - 4; s++) {
      if ((s - from) % SHAFT.ledge || at(s, Math.PI).y > rim - 6) continue;
      const hub = v(onTrack(S[s], 0, mid(s)));
      all.push(inked(new THREE.TorusGeometry(R(s) + 0.2, SHAFT.lip, 4, N), n % 2 ? 'lavender' : 'ivory').applyMatrix4(frame(s, hub)));
      for (let k = 0; k < 3 && s + 12 < to && S[s].fwd.y < -0.97; k++) {
        const a = ((k + (n % 2) / 2) / 3) * 2 * Math.PI + 0.5, in2 = hub.clone().sub(at(s, a)).normalize(), down = v(S[s].fwd), side = new THREE.Vector3().crossVectors(in2, down).normalize();
        all.push(...banner(0, 0, 0, 3.2, 8).map((b) => b.applyMatrix4(new THREE.Matrix4().makeBasis(side, down.clone().negate(), new THREE.Vector3().crossVectors(side, down.clone().negate())).setPosition(at(s + 2, a, -0.5)))));
      }
      n++;
    }
    // the basin round the water, and the stone round the tube's other end
    let end = to + 1;
    while (S[end + 1]?.flume) end++;
    const foot = S[to + 1];
    if (foot?.flume) {
      all.push(inked(new THREE.CylinderGeometry(foot.flume, R(to) + 0.5, 3, N, 1, true).scale(-1, 1, 1).rotateX(Math.PI / 2), 'ivory').applyMatrix4(frame(to, v(onTrack(S[to], 0, mid(to))))));
      for (const s of [to, end]) all.push(inked(new THREE.TorusGeometry(foot.flume + SHAFT.kerb * 0.7, SHAFT.kerb, 6, N), 'stone').applyMatrix4(frame(s, v(onTrack(S[s], 0, mid(s))))));
    }
    else all.push(inked(new THREE.TorusGeometry(R(to) + SHAFT.thick / 2, SHAFT.kerb, 6, N), 'ivory').applyMatrix4(frame(to, v(onTrack(S[to], 0, mid(to))))));
    out.push(new THREE.Mesh(mergeGeometries(all.map((x) => (x.index ? x.toNonIndexed() : x))), painted(FORT.shade)));
    from = to;
  }
  return out;
}

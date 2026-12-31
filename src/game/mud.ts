// Mud, everywhere: an uneven patch, darker round its rim, with slow bubbles that swell and burst, and what the balls throw up. Nothing flows in it: only water does.
import * as THREE from 'three';
import type { Race } from '../sim/race.ts';
import { across, floorAt, onTrack, type Strip } from '../sim/track.ts';
import { add, qBasis, scale } from '../sim/vec.ts';
import { Drops, luck } from './place.ts';
import { glsl, SPEED, toon } from './toon.ts';

const MUD = { plain: 0x7a4a2c, pale: 0x935d38, rim: 0x4d2c20, bubble: 0xa36a42 };
// vOn = lat and metre from its middle, half as wide and half as long; vFace = its seed
const PATCH = `
  vec2 out2 = abs(vOn.xy) - vOn.zw + 1.6, on = vOn.xy + vFace * 7.3;
  float off = length(max(out2, 0.0)) + min(max(out2.x, out2.y), 0.0) - 1.6 + 0.75 * noise(on * vec2(0.9, 0.6)); // m past its edge
  tone = mix(tone, ${glsl(MUD.pale)}, cut(0.56, noise(on * vec2(0.75, 0.4) + 30.0)));
  tone = mix(tone, ${glsl(MUD.rim)}, cut(-0.32, off));
  diffuseColor.a = 1.0 - cut(0.0, off);`;
const EVERY = 13; // m² of mud to each bubble

export class Mud {
  readonly group = new THREE.Group();
  private strips: Strip[] = [];
  private clock = { value: 0 };
  private drops = new Drops(MUD.plain, 220);
  private tips: (() => void)[] = [];

  constructor() {
    this.group.add(this.drops.mesh);
  }

  /** The patches of a section. */
  lay(race: Race, strips: Strip[]): THREE.Group {
    this.strips.push(...strips);
    const S = race.track.samples, pos: number[] = [], on: number[] = [], face: number[] = [], normal: number[] = [], idx: number[] = [], bubbles: { s: number; lat: number; r: number; phase: number }[] = [], spots: { s: number; lat: number }[] = [];
    for (const k of strips) {
      const seed = luck(k.s0 + k.lat), long = k.s1 - k.s0, N = Math.ceil(k.half * 2);
      for (let s = k.s0; s <= k.s1; s++) for (let i = 0; i <= N; i++) {
        const x = ((2 * i) / N - 1) * k.half, p = onTrack(S[s], k.lat + x, 0.04), { up } = floorAt(S[s], k.lat + x), v = pos.length / 3;
        spots.push({ s, lat: k.lat + x }), pos.push(p.x, p.y, p.z), normal.push(up.x, up.y, up.z), on.push(x, s - k.s0 - long / 2, k.half, long / 2), face.push(seed);
        if (i < N && s < k.s1) idx.push(v, v + 1, v + N + 2, v, v + N + 2, v + N + 1);
      }
      for (let i = 0; i < (long * k.half * 2) / EVERY; i++) {
        const l = (n: number) => luck(seed * 997 + i * 3.7 + n), s = k.s0 + 2 + Math.floor(l(0) * (long - 4)), lat = k.lat + (l(1) * 2 - 1) * (k.half - 1.1);
        bubbles.push({ s, lat, r: 0.24 + 0.34 * l(2), phase: l(3) });
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
    g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
    g.setIndex(idx);
    const mat = toon(MUD.plain, { shade: SPEED.shade, crisp: true, vary: 'vec4 vOn; float vFace;', vertex: 'vOn = aOn; vFace = aFace;', paint: PATCH });
    mat.transparent = true;
    const patch = new THREE.Mesh(g, mat);
    patch.receiveShadow = true;
    // (each swells, stands a moment and is gone)
    const dome = new THREE.SphereGeometry(1, 14, 6, 0, 2 * Math.PI, 0, Math.PI / 2);
    dome.setAttribute('aFace', new THREE.InstancedBufferAttribute(new Float32Array(bubbles.map((b) => b.phase)), 1));
    const swell = new THREE.InstancedMesh(dome, toon(MUD.bubble, { shade: [0.76, 0.7, 0.72], uniforms: { uTime: this.clock }, move: 'float life = fract(uTime * (0.45 + 0.3 * aFace) + aFace * 9.0); transformed *= smoothstep(0.0, 0.75, life) * (1.0 - smoothstep(0.93, 0.97, life));' }), bubbles.length);
    const place = (b: (typeof bubbles)[number], i: number) => {
      const s = S[b.s], { right, up } = floorAt(s, b.lat);
      swell.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3().copy(onTrack(s, b.lat, 0.03)), new THREE.Quaternion().copy(qBasis(scale(right, -1), up, s.fwd)), new THREE.Vector3(b.r, b.r * 0.75, b.r)));
    };
    bubbles.forEach(place);
    // what lies on a floor that tips goes with it
    const tips = (s: number) => !!race.tiltAt(s), wet = spots.flatMap((x, i) => (tips(x.s) ? [{ ...x, i }] : [])), high = bubbles.flatMap((b, i) => (tips(b.s) ? [{ b, i }] : []));
    let drawn = '';
    if (wet.length) this.tips.push(() => {
      const angle = race.tilts.map((t) => t.angle).join();
      if (angle === drawn) return;
      drawn = angle;
      for (const { s, lat, i } of wet) {
        const p = onTrack(S[s], lat, 0.04), { up } = floorAt(S[s], lat);
        g.attributes.position.setXYZ(i, p.x, p.y, p.z), g.attributes.normal.setXYZ(i, up.x, up.y, up.z);
      }
      for (const { b, i } of high) place(b, i);
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = swell.instanceMatrix.needsUpdate = true;
    });
    return new THREE.Group().add(patch, swell);
  }

  /** `dt` = s since the last step of the race. */
  update(race: Race, dt: number): void {
    this.clock.value = race.time;
    for (const tip of this.tips) tip();
    for (const b of race.balls) {
      if (!b.grounded || !b.body.isEnabled() || Math.random() > dt * 38) continue;
      if (this.strips.some((k) => b.s >= k.s0 && b.s < k.s1 && Math.abs(across(b.frame, b.lat - k.lat)) < k.half)) this.drops.splash(add(b.body.translation(), b.frame.up, -0.35), b.body.linvel(), b.frame.up, 2, 6, 0.09);
    }
    this.drops.update(dt);
  }
}

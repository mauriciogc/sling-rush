// Under water, in the tube of the Torrente: the surface overhead, the deep below, light coming down, and bubbles.
import * as THREE from 'three';
import type { Race } from '../sim/race.ts';
import { onTrack, type Sample } from '../sim/track.ts';
import { add, qBasis, scale, type V3 } from '../sim/vec.ts';
import { glsl } from './toon.ts';
import { LOOK } from './water.ts';

/** The middle tone of the water, and what everything far off in it goes into. */
export const DEPTHS = 0x1a7bc4;
const ROUND = 48; // pieces round it
const MOUTH = 5; // m of foam at each end

/** It mustn't look like a tube but like being under water: no marks on its wall, only the depth. The bright surface overhead, with its web of
 * light, and darker and darker tones below; what is far goes into the blue (the fog, in scene.ts, is of the middle tone). */
const COLOR = `
  float far = smoothstep(60.0, 150.0, vFar);
  float high = vOn.z + 0.16 * (noise(vec2(vOn.y * 0.05, vOn.x * 0.12)) - 0.5) + 0.03 * sin(vOn.y * 0.21 + uTime * 1.5);
  vec3 water = mix(DEEP, LOW, cut(-0.62, high));
  water = mix(water, MID, cut(-0.15, high));
  water = mix(water, HIGH, cut(0.42, high));
  // (the cells are the dearest of it: only worked out overhead, where they show)
  float web = 1.0 - cut(0.1, far >= 1.0 || high < 0.8 - 2.0 * max(fwidth(high), 0.004) ? 1.0 : cells(vec2(vOn.x * 0.34, vOn.y * 0.11) + 0.25 * noise(vec2(vOn.y * 0.2, uTime * 0.7))));
  water = mix(water, mix(TOP, vec3(0.93, 1.0, 1.0), web * (1.0 - far)), cut(0.8, high));
  water = mix(water, vec3(0.96), cut(0.5, 1.0 - vOn.w / MOUTH + (noise(vec2(vOn.x * 0.7, vOn.y * 0.6 - uTime * 6.0)) - 0.5) * 0.9));
  diffuseColor.rgb = water;`;
const FOAM = 420; // bubbles the balls leave

/** Bubbles: the nearer the camera the smaller, or they would hide the stones. */
function bubbly(color: number): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({ color });
  mat.onBeforeCompile = (sh) => (sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    transformed *= smoothstep(3.0, 13.0, length((modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz));`));
  return mat;
}

export class Flume {
  readonly group = new THREE.Group();
  private clock = { value: 0 };
  private trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), bubbly(0xeafaff), FOAM);
  private loose = Array.from({ length: FOAM }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), left: 0, size: 0 }));
  private next = 0;
  private tops: { s: number; disc: THREE.Mesh }[] = []; // the water you plunge into, from a fall
  private m = new THREE.Matrix4();

  constructor(race: Race) {
    const S = race.track.samples, pos: number[] = [], on: number[] = [], idx: number[] = [], bubbles: THREE.Matrix4[] = [], rays: THREE.Matrix4[] = [], drift: THREE.Matrix4[] = [];
    const luck = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1, round = (s: Sample, a: number, r: number): V3 => add(add(onTrack(s, 0, s.mid), s.right, Math.sin(a) * r), s.up, -Math.cos(a) * r);
    let from = -1;
    S.forEach((s, i) => {
      if (!s.flume) return void (from = -1);
      if (from < 0) from = i;
      let to = i;
      while (S[to + 1]?.flume) to++;
      const base = pos.length / 3;
      for (let k = 0; k <= ROUND; k++) {
        const a = (k / ROUND - 0.5) * 2 * Math.PI, p = round(s, a, s.flume);
        pos.push(p.x, p.y, p.z);
        on.push(Math.abs(a) * s.flume, i, -Math.cos(a), Math.min(i - from, to - i)); // (the same on both sides, or it would show a seam)
        if (i > from && k < ROUND) idx.push(base + k, base + k + 1, base + k - ROUND, base + k, base + k - ROUND, base + k - ROUND - 1);
      }
      // bubbles in little swarms, and threads drawn out along the current: all of it in the water itself, not on its wall
      const turn = new THREE.Quaternion().copy(qBasis(scale(s.right, -1), s.up, s.fwd));
      if (i % 5 === 0) for (let k = 0, n = 2 + Math.floor(luck(i) * 6); k < n; k++) {
        const a = luck(i + 0.1) * 2 * Math.PI + (luck(i + k * 1.7) - 0.5) * 0.7, p = round(S[Math.min(to, i + Math.floor(luck(i + k * 2.3) * 5))], a, s.flume * (0.4 + 0.5 * luck(i + k * 0.37))), big = 0.05 + 0.17 * luck(i + k * 0.8) ** 2;
        bubbles.push(new THREE.Matrix4().makeScale(big, big, big).setPosition(p.x, p.y, p.z));
      }
      if (i % 2 === 0) drift.push(new THREE.Matrix4().compose(new THREE.Vector3().copy(round(s, luck(i + 0.6) * 2 * Math.PI, s.flume * (0.3 + 0.6 * luck(i + 0.2)))), turn, new THREE.Vector3(0.035, 0.035, 3 + 6 * luck(i + 0.9))));
      // light coming down from the surface, slanting, always the same way
      if (i % 11 === 0 && i > from + 6 && i < to - 6) {
        const x = (luck(i + 0.5) - 0.5) * 1.5 * s.flume, p = add(add(onTrack(s, 0, s.mid), s.right, x), s.up, -s.flume * 0.2);
        rays.push(new THREE.Matrix4().compose(new THREE.Vector3().copy(p), turn.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.42)), new THREE.Vector3(0.8 + 1.8 * luck(i + 0.3), s.flume * 2.8, 1)));
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
    g.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    mat.defines = { MOUTH: MOUTH.toFixed(1), DEEP: glsl(0x0a3f86), LOW: glsl(0x0f5aa8), MID: glsl(DEPTHS), HIGH: glsl(0x2f9bd8), TOP: glsl(0x7fdcf2) };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.clock;
      sh.vertexShader = `attribute vec4 aOn; varying vec4 vOn; varying float vFar;\n` + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvOn = aOn; vFar = length(mvPosition.xyz);');
      sh.fragmentShader = `uniform float uTime; varying vec4 vOn; varying float vFar; ${LOOK}\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${COLOR}`);
    };
    const air = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), bubbly(0xe6f8ff), bubbles.length);
    bubbles.forEach((m, i) => air.setMatrixAt(i, m));
    const lay = (geo: THREE.BufferGeometry, opacity: number, all: THREE.Matrix4[]) => {
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xc9f4ff, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), all.length);
      all.forEach((x, i) => mesh.setMatrixAt(i, x));
      return mesh;
    };
    // (a ray: wider the deeper it goes)
    const ray = new THREE.PlaneGeometry(1, 1), at = ray.attributes.position;
    for (let i = 0; i < at.count; i++) if (at.getY(i) < 0) at.setX(i, at.getX(i) * 2.2);
    this.trail.frustumCulled = this.trail.visible = false;
    this.tops = this.surfaces(S);
    this.group.add(...this.tops.map((x) => x.disc), new THREE.Mesh(g, mat), air, lay(new THREE.BoxGeometry(1, 1, 1), 0.5, drift), lay(ray, 0.13, rays), this.trail);
  }

  /** Where one opens in the middle of a fall, the water you plunge into: flat, light, with rings of foam going out. Only from above: from under it there would be a lid on the way back. */
  private surfaces(S: Sample[]): { s: number; disc: THREE.Mesh }[] {
    return S.flatMap((s, i) => {
      if (!s.flume || !i || !S[i - 1].sky || S[i - 1].flume) return [];
      const mat = new THREE.MeshBasicMaterial();
      mat.defines = { MID: glsl(0x2f9bd8), TOP: glsl(0x7fdcf2) };
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = this.clock;
        sh.vertexShader = `varying vec2 vAt;\n` + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position.xy;');
        sh.fragmentShader = `uniform float uTime; varying vec2 vAt; ${LOOK}\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          float off = length(vAt) + 0.5 * (noise(vAt * 0.9 + uTime) - 0.5);
          diffuseColor.rgb = mix(MID, TOP, cut(0.72, fract(off * 2.0 - uTime * 0.9)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96), cut(0.86, off));`);
      };
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1, ROUND), mat), at = onTrack(s, 0, s.mid);
      disc.scale.setScalar(s.flume);
      disc.position.set(at.x, at.y, at.z);
      disc.quaternion.copy(qBasis(s.right, s.up, scale(s.fwd, -1)) as THREE.Quaternion);
      return [{ s: i, disc }];
    });
  }

  /** Bubbles let go at `p` by something going at `v`. */
  puff(p: V3, v: V3, n: number, wild: number): void {
    const r = () => Math.random() - 0.5;
    for (let i = 0; i < n; i++) {
      const b = this.loose[(this.next = (this.next + 1) % FOAM)], keep = 0.72 + Math.random() * 0.2;
      b.p.set(p.x + r(), p.y + r(), p.z + r());
      b.v.set(v.x * keep + r() * wild, v.y * keep + r() * wild, v.z * keep + r() * wild);
      b.left = 0.3 + Math.random() * 0.5;
      b.size = 0.05 + Math.random() ** 2 * 0.16;
    }
  }
  /** `dt` = s since the last step of the race. */
  update(race: Race, time: number, dt: number): void {
    this.clock.value = time;
    for (const { s, disc } of this.tops) disc.visible = race.balls[0].s < s - 1; // (once through, it would come between the ball and the camera)
    for (const b of race.balls) {
      if (!b.flight?.wet) continue;
      const p = b.body.translation(), v = b.body.linvel();
      if (Math.random() < dt * 26) this.puff(p, v, 1, 2.5);
      for (const e of b.events) if (e.kind === 'hit' || e.kind === 'splash') this.puff(p, v, e.kind === 'hit' ? 26 : 40, 14);
    }
    if (!(this.trail.visible = this.loose.some((b) => b.left > 0))) return;
    this.loose.forEach((b, i) => {
      if (b.left > 0) (b.left -= dt), (b.v.y += 14 * dt), b.p.addScaledVector(b.v, dt); // (up they go)
      const k = b.left > 0 ? b.size * Math.min(1, b.left * 6) : 0;
      this.trail.setMatrixAt(i, this.m.makeScale(k, k, k).setPosition(b.p));
    });
    this.trail.instanceMatrix.needsUpdate = true;
  }
}

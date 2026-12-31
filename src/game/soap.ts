// The bubble, drawn: round the ball, which rolls at the bottom of it; only its rim and two glints, so the way ahead is seen through it. Small ones come off it, and hit, it goes in bits.
import * as THREE from 'three';
import { RADIUS } from '../sim/race.ts';
import { luck } from './place.ts';
import { glsl, toon } from './toon.ts';

const R = 1.62; // × the ball
const BORN = 0.45, BURST = 0.34, WARNS = 2; // s it takes to swell up, to go in bits, and it trembles before it ends by itself
const INK = 0x2f6fe0, WHITE = 0xffffff, FILM = [0xff8fd3, 0x8fe3ff, 0xffe27a]; // its outline, its rim, and what slides along it
const DEEP = 0x1b2350, WARM = [0xff5fc0, 0xffd21a]; // in the water, where foam and lines are white and pale blue: a dark outline, and only these two, broader
const DROPS = 14, SMALL = 5, FLOAT = { every: 1.1, back: 1.5, up: 1.1 }; // s each small one lasts, m it is left behind, and it rises

/** A rim and two glints, however you look at it. `uBurst` 0..1: torn all round. */
export function film(small: boolean): { mat: THREE.MeshLambertMaterial; uniforms: Record<string, THREE.IUniform<number>> } {
  const uniforms = { uAt: { value: 0 }, uThin: { value: 0 }, uBurst: { value: 0 }, uWet: { value: 0 } };
  const mat = toon(WHITE, {
    uniforms,
    paint: `vec3 vn = normalize(vNormal); float out1 = length(cross(vn, normalize(vViewPosition))), round1 = atan(vn.y, vn.x);
      float slide = fract(round1 / 6.28318 * 2.0 + uAt * 0.16 + 0.05 * sin(uAt * 1.7));
      float rim = mix(0.885, 0.9, uWet) + 0.05 * uThin, inner = rim - (${small ? '0.0' : '0.075 + 0.045 * sin(round1 * 2.0 + uAt * 2.3) + 0.06 * uWet'}) * (1.0 - uThin);
      vec3 soap = slide < 0.4 ? ${glsl(FILM[0])} : slide < 0.72 ? ${glsl(FILM[1])} : ${glsl(FILM[2])};
      soap = mix(soap, slide < 0.55 ? ${glsl(WARM[0])} : ${glsl(WARM[1])}, step(0.5, uWet));
      tone = mix(soap, ${glsl(WHITE)}, cut(rim, out1)); tone = mix(tone, mix(${glsl(INK)}, ${glsl(DEEP)}, uWet), cut(${small ? 'mix(0.93, 0.86, uWet)' : 'mix(0.968, 0.945, uWet)'}, out1));
      vec2 g = mat2(0.79, 0.61, -0.61, 0.79) * (vn.xy - vec2(-0.47, 0.5));
      float glint = max(1.0 - cut(1.0, length(g / vec2(0.21, 0.095))), 1.0 - cut(1.0, length((vn.xy - vec2(0.52, -0.47)) / 0.055)));
      tone = mix(tone, ${glsl(WHITE)}, (1.0 - cut(inner, out1))); unshaded = 1.0;
      float torn = uBurst > 0.0 ? cut(uBurst, 0.5 + 0.5 * sin(round1 * 9.0 + 2.0 * sin(round1 * 2.0))) : 1.0;
      diffuseColor.a = max(cut(inner, out1), uBurst > 0.0 ? 0.0 : max(glint, 0.2 * uWet)) * torn;`,
  });
  mat.transparent = true;
  mat.depthWrite = false;
  return { mat, uniforms };
}
const SKIN = new THREE.SphereGeometry(R * RADIUS, 48, 32), DROP = new THREE.SphereGeometry(1, 10, 8), LITTLE = new THREE.SphereGeometry(1, 20, 14);
const WET = [INK, ...FILM].map((c) => toon(c, { paint: 'unshaded = 1.0;' }));

export class Soap {
  readonly group = new THREE.Group(); // on the ball, z = where it goes
  private film = film(false);
  private little = film(true);
  private wet = 0; // 0..1, in the water
  private skin = new THREE.Mesh(SKIN, this.film.mat);
  private small = new THREE.InstancedMesh(LITTLE, this.little.mat, SMALL);
  private drops = Array.from({ length: DROPS }, (_, i) => new THREE.Mesh(DROP, WET[i % WET.length]));
  private since = 0; // s since it was blown
  private gone = 9; // s since it burst
  private high = 0; // m its middle is over the ball's
  private m = new THREE.Matrix4();

  constructor() {
    this.small.frustumCulled = false;
    this.group.add(this.skin, this.small, ...this.drops);
    this.group.visible = false;
  }
  burst(): void {
    this.gone = 0;
  }

  /** `left` = s it still has, 0 = none. */
  update(dt: number, left: number, grounded: boolean, wet: boolean, time: number): void {
    this.since = left > 0 ? this.since + dt : 0;
    this.gone = left > 0 ? 9 : this.gone + dt;
    const bursts = this.gone < BURST;
    this.group.visible = left > 0 || bursts;
    if (!this.group.visible) return;
    const { uAt, uThin, uBurst } = this.film.uniforms, k = Math.min(1, this.gone / BURST), t = this.since, warn = left > 0 ? Math.max(0, 1 - left / WARNS) : 0;
    uAt.value = time;
    this.wet += ((wet ? 1 : 0) - this.wet) * (1 - Math.exp(-12 * dt));
    this.film.uniforms.uWet.value = this.little.uniforms.uWet.value = this.wet;
    uThin.value = warn * (0.5 + 0.5 * Math.sin(time * (14 + 14 * warn)));
    uBurst.value = bursts ? 0.05 + 0.95 * k : 0;
    // it rolls along the bottom of it; in the air it floats to the middle
    this.high += (((R - 1) * RADIUS + 0.02) * (grounded ? 1 : 0.35) - this.high) * (1 - Math.exp(-9 * dt));
    const born = 1 - Math.exp(-t * 9) * Math.cos(t * 19), jelly = 0.035 * Math.sin(time * 9) + 0.03 * warn * Math.sin(time * 41);
    if (left > 0) this.skin.scale.set(1 + jelly, 1 - jelly, 1 + jelly).multiplyScalar(t < BORN * 3 ? Math.max(0.05, born) : 1);
    else this.skin.scale.setScalar(1 + 0.75 * (1 - (1 - k) ** 2));
    this.skin.position.y = this.high * Math.min(1, born);
    this.small.visible = left > 0;
    if (left > 0) {
      // the small ones: out to the sides and low, never between the camera and the ball
      for (let i = 0; i < SMALL; i++) {
        const q = (time / FLOAT.every + i / SMALL) % 1, side = i % 2 ? 1 : -1, r = q > 0.92 ? 0 : (0.09 + 0.09 * luck(i + 2)) * Math.min(1, q * 5) * Math.min(1, t * 2);
        this.small.setMatrixAt(i, this.m.makeScale(r, r, r).setPosition(side * (0.95 + 0.5 * q + 0.12 * Math.sin(time * 6 + i)), -0.1 + FLOAT.up * q * (0.5 + luck(i)), -0.2 - FLOAT.back * q));
      }
      this.small.instanceMatrix.needsUpdate = true;
    }
    this.drops.forEach((d, i) => {
      d.visible = bursts;
      if (!bursts) return;
      const a = (i / DROPS) * 2 * Math.PI + luck(i) * 0.4, far = R * RADIUS * (0.95 + (1 + 0.8 * luck(i + 7)) * (1 - (1 - k) ** 2));
      d.position.set(Math.cos(a) * far, this.high + Math.sin(a) * far - 0.7 * k * k, 0.6 * k);
      d.scale.setScalar(0.15 * (0.7 + 0.8 * luck(i + 3)) * (1 - k * k));
    });
  }
}

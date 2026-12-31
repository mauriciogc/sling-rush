// The turbo, drawn: a green balloon in each hand, let go of its mouth: they blow it along and get smaller and smaller, so their size tells how much is left. Empty, they whizz off.
import * as THREE from 'three';
import { RADIUS } from '../sim/race.ts';
import { luck } from './place.ts';
import { glsl, INK, toon } from './toon.ts';

const FULL = 1.15, LEAST = 0.42; // m, how thick one is, full and about to end
const HOLD = { x: 1.5 * RADIUS, y: 0.1, z: -0.1 }; // its mouth, where the hand has it
const PUFFS = 7, PUFF = { every: 0.32, back: 2.7, out: 1 }; // of air out of each; s each lasts, m it is left behind and aside
const BLAST = 10, BLASTS = 0.4; // the dust it leaves to both sides as it sets off (never over the ball), and s it lasts
const GONE = 0.8; // s they whizz about, empty

/** One, 1 thick: its mouth at the origin, the rest of it ahead (+z). */
const BALLOON = new THREE.LatheGeometry([[0.001, -0.02], [0.17, -0.06], [0.2, 0], [0.09, 0.07], [0.1, 0.14], [0.3, 0.32], [0.45, 0.58], [0.5, 0.86], [0.44, 1.12], [0.26, 1.3], [0.001, 1.36]].map(([r, y]) => new THREE.Vector2(r, y)), 28).rotateX(Math.PI / 2);
// (a glint, and its mouth darker)
const RUBBER = toon(INK.boost, {
  shade: [0.45, 0.66, 0.62], vary: 'vec3 vAt;', vertex: 'vAt = position;',
  paint: `tone = mix(tone, ${glsl(0x0a7f52)}, 1.0 - cut(0.1, vAt.z));
    float glint = 1.0 - cut(1.0, length(vec2((atan(vAt.x, vAt.y)) / 0.42, (vAt.z - 0.62) / 0.2)));
    tone = mix(tone, ${glsl(INK.boostLine)}, glint); unshaded = max(0.25, glint);`,
});
const AIR = toon(0xffffff, { shade: [0.72, 0.87, 0.93] });
const BALL = new THREE.SphereGeometry(1, 14, 10);

export class Balloons {
  readonly group = new THREE.Group(); // on the ball, z = where it goes
  private two = [0, 1].map(() => new THREE.Mesh(BALLOON, RUBBER));
  private air = new THREE.InstancedMesh(BALL, AIR, 2 * PUFFS + BLAST);
  private out = 0; // 0..1, there to be seen: put away where it can't roll
  private left = 0;
  private gone = 9; // s since they ran out
  private since = 9; // s since it set off
  private m = new THREE.Matrix4();

  constructor() {
    this.air.frustumCulled = false;
    for (const x of this.two) x.castShadow = true;
    this.group.add(...this.two, this.air);
    this.group.visible = false;
  }

  /** `left` = the share still to go, 0 = no turbo; `waits` = nothing to push against now. */
  update(dt: number, left: number, waits: boolean, time: number): void {
    if (left > this.left + 0.3) (this.since = 0), (this.gone = 9);
    if (!left && this.left) this.gone = this.left < 0.1 ? 0 : 9; // (taken from it halfway, they are simply gone)
    this.left = left;
    this.since += dt;
    this.gone += dt;
    this.out = left ? this.out + ((waits ? 0 : 1) - this.out) * (1 - Math.exp(-16 * dt)) : 0;
    const flies = this.gone < GONE;
    this.group.visible = this.out > 0.03 || flies || this.since < BLASTS;
    if (!this.group.visible) return;
    const pop = 1 + 0.5 * Math.exp(-this.since * 7) * Math.cos(this.since * 22), thick = (LEAST + (FULL - LEAST) * Math.sqrt(left)) * this.out * pop, blows = left > 0 && !waits;
    this.two.forEach((x, i) => {
      const side = i ? 1 : -1, shake = Math.sin(time * 47 + i * 2);
      x.visible = left ? this.out > 0.03 : flies;
      if (left) {
        // (the emptier, the wilder it shakes)
        x.position.set(side * HOLD.x, HOLD.y, HOLD.z);
        x.rotation.set(-0.5 + 0.05 * Math.sin(time * 39 + i), side * 0.5 + shake * (0.05 + 0.13 * (1 - left)), 0);
        x.scale.set(thick * (1 + 0.05 * shake), thick * (1 - 0.05 * shake), thick * 1.05);
      } else {
        // out to its side and up, round and round
        const k = this.gone / GONE, turn = this.gone * 17 + i;
        x.position.set(side * (HOLD.x + 5.5 * k + 0.7 * Math.sin(turn)), 0.4 + 3.6 * k + 0.7 * Math.cos(turn), 4.5 * k);
        x.rotation.set(turn, side * (0.8 + turn * 0.6), 0);
        x.scale.setScalar(LEAST * (1 - k * k));
      }
    });
    // the air: small and close, down and aside, never between the camera and the way ahead
    const put = (n: number, x: number, y: number, z: number, r: number) => this.air.setMatrixAt(n, this.m.makeScale(r, r, r).setPosition(x, y, z));
    for (let i = 0; i < 2 * PUFFS; i++) {
      const side = i % 2 ? 1 : -1, n = i >> 1, k = (time / PUFF.every + n / PUFFS + (i % 2) * 0.05) % 1, a = luck(i + 3) * 6.28, wide = 0.05 + 0.26 * k;
      const r = blows ? (0.05 + 0.15 * Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.1)) * (0.7 + 0.5 * luck(i * 3))) * this.out * (k < 0.9 ? 1 : (1 - k) * 10) : 0;
      put(i, side * (HOLD.x + PUFF.out * k * k) + Math.cos(a) * wide, HOLD.y - 0.4 * Math.sqrt(k) + Math.sin(a) * wide * 0.7, HOLD.z - 0.12 - PUFF.back * k, Math.max(0, r));
    }
    for (let i = 0; i < BLAST; i++) {
      const k = this.since / BLASTS, side = i % 2 ? 1 : -1, far = 0.9 + (0.5 + 0.55 * (i >> 1)) * (1 - (1 - Math.min(1, k)) ** 2);
      put(2 * PUFFS + i, side * far, -0.3 + 0.5 * luck(i + 5) * k, -0.5 - 1.6 * k - 0.35 * luck(i + 9), k < 1 ? 0.36 * (0.8 + 0.5 * luck(i)) * (1 - k * k) : 0);
    }
    this.air.instanceMatrix.needsUpdate = true;
  }
}

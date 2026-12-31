// The great bouncing ball, drawn: a beach ball in blue and ivory staves, no face (it is nobody) and nothing red (it is no trap). It gives as it lands, stretches as it flies, swells on its last
// bounce and bursts into scraps. On the floor, where it will come down, an ivory ring as wide as it hits, and in it its shadow, growing.
import * as THREE from 'three';
import type { Bouncer } from '../sim/bouncer.ts';
import type { Race } from '../sim/race.ts';
import { onTrack } from '../sim/track.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { luck } from './place.ts';
import { glsl, SPEED, toon } from './toon.ts';

const TONES = { blue: 0x2f5cf0, ivory: 0xfff1ce, navy: 0x1b2350 };
const STAVES = 8, SCRAPS = 16, FLY = 0.75; // s the scraps last
const RINGS = 4, ROUND = 32; // what the shadow is cut into, to lie on a floor that curls
const LIFT = 0.12; // m it is drawn over the floor

const BALL = new THREE.SphereGeometry(1, 48, 32);
const SCRAP = new THREE.SphereGeometry(1, 6, 5, 0, 0.75, 1.2, 0.8).translate(-0.85, 0, -0.3);
// (its ends at its sides, so you see the staves go round)
const RUBBER = toon(TONES.blue, {
  shade: SPEED.shade, vary: 'vec3 vAt;', vertex: 'vAt = position;',
  paint: `float turn = fract(atan(vAt.z, vAt.y) / 6.28319 * ${(STAVES / 2).toFixed(1)}), w = max(fwidth(vAt.y) + fwidth(vAt.z), 0.004) / max(0.1, length(vAt.yz));
    tone = mix(tone, ${glsl(TONES.ivory)}, smoothstep(0.25 - w, 0.25 + w, abs(turn - 0.5)));
    tone = mix(tone, ${glsl(TONES.navy)}, cut(0.965, abs(vAt.x)));
    unshaded = 0.35;`,
});
const CLOTH = [TONES.blue, TONES.ivory].map((c) => Object.assign(toon(c, { shade: SPEED.shade }), { side: THREE.DoubleSide }));
const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
const DARK = flat(0x17123a, 0.62), RIM = flat(TONES.ivory, 0.9);

/** A disc (or from `inside`, a ring) laid on the floor. */
class Patch {
  readonly mesh: THREE.Mesh;
  private at: THREE.BufferAttribute;
  private rows: number[];
  constructor(rows: number[], mat: THREE.Material) {
    const g = new THREE.BufferGeometry(), idx: number[] = [], N = ROUND + 1;
    this.rows = rows;
    this.at = new THREE.BufferAttribute(new Float32Array(rows.length * N * 3), 3);
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < ROUND; i++) idx.push(j * N + i, j * N + i + 1, (j + 1) * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i);
    g.setAttribute('position', this.at);
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
  }
  lay(race: Race, s: number, lat: number, r: number): void {
    const S = race.track.samples;
    this.rows.forEach((row, j) => {
      for (let i = 0; i <= ROUND; i++) {
        const a = (i / ROUND) * 2 * Math.PI, on = s + Math.cos(a) * r * row, x = lat + Math.sin(a) * r * row, n = Math.max(0, Math.min(S.length - 1, Math.floor(on))), f = S[n];
        const p = onTrack(f, x, LIFT), k = on - n;
        this.at.setXYZ(j * (ROUND + 1) + i, p.x + f.fwd.x * k, p.y + f.fwd.y * k, p.z + f.fwd.z * k);
      }
    });
    this.at.needsUpdate = true;
  }
}

class Beach {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private ball = new THREE.Mesh(BALL, RUBBER);
  private scraps = Array.from({ length: SCRAPS }, (_, i) => new THREE.Mesh(SCRAP, CLOTH[i % 2]));
  private shade = new Patch(Array.from({ length: RINGS + 1 }, (_, i) => i / RINGS), DARK);
  private rim = new Patch([0.92, 1], RIM);

  constructor() {
    this.body.add(this.ball);
    this.group.add(this.body, ...this.scraps, this.shade.mesh, this.rim.mesh);
  }
  /** `eye` = the camera; `mine` = the metre the player is at. */
  update(race: Race, b: Bouncer, eye: THREE.Vector3, mine: number): void {
    const { samples, length } = race.track, f = samples[Math.min(length - 1, Math.floor(b.s))], gone = b.burst >= 0;
    const turned = qBasis(scale(f.right, -1), f.up, f.fwd);
    this.shade.mesh.visible = this.rim.mesh.visible = !gone;
    this.scraps.forEach((x) => (x.visible = gone && b.burst < FLY));
    this.body.visible = !gone;
    if (gone) {
      const p = b.over(race.track, b.r);
      this.scraps.forEach((x, i) => {
        const a = luck(i + 1) * 2 * Math.PI, h = luck(i * 3 + 2) * 1.6 - 0.4, t = b.burst, out = b.r * 0.7 + (9 + 9 * luck(i * 5 + 3)) * t;
        // (out to the sides, and on with whoever comes: never before their eyes)
        x.position.set(p.x, p.y, p.z).addScaledVector(f.right as THREE.Vector3, Math.cos(a) * out).addScaledVector(f.up as THREE.Vector3, h * out * 0.8 + 6 * t - 14 * t * t).addScaledVector(f.fwd as THREE.Vector3, Math.sin(a) * out * 0.5 + 30 * t);
        x.rotation.set(i + t * 9, i * 2 + t * 7, i * 3);
        x.scale.setScalar(b.r * (0.8 + 0.4 * luck(i * 7)) * (1 - (t / FLY) ** 2));
      });
      return;
    }
    // it gives as it lands and trembles after; stretched the faster it goes up or down; on its last bounce it swells, about to burst
    const jelly = b.hops ? 0.42 * Math.exp(-b.landed * 6.5) * Math.cos(b.landed * 20) : 0, tall = Math.max(0.5, 1 - jelly + 0.16 * Math.abs(1 - 2 * b.k) * Math.min(1, b.up / 3)), wide = 1 / Math.sqrt(tall);
    const swells = b.isLast(race) ? 1 + 0.16 * b.k + 0.05 * b.k * Math.sin(b.age * 38) : 1, r = b.r * b.size * swells;
    this.body.position.copy(b.over(race.track, b.up + r * tall) as THREE.Vector3);
    this.body.quaternion.copy(turned);
    this.body.scale.set(r * wide, r * tall, r * wide);
    this.ball.rotation.set(b.age * 5, 0, 0.35);
    // (coming from behind it isn't drawn low before the camera, nor right on it)
    this.body.visible = eye.distanceTo(this.body.position) > r + 2.5 && !(b.s < mine - 1 && b.s > mine - 24 && b.up < 5);
    this.shade.lay(race, b.to.s, b.to.lat, b.r * (0.2 + 0.8 * b.k));
    this.rim.lay(race, b.to.s, b.to.lat, b.r);
  }
}

/** All those about. */
export class Beaches {
  readonly group = new THREE.Group();
  private spare: Beach[] = [];
  private flying = new Map<Bouncer, Beach>();

  constructor() {
    this.spare.push(new Beach());
    this.group.add(this.spare[0].group); // (there from the start, for its shaders)
  }
  update(race: Race, eye: THREE.Vector3): void {
    for (const [b, x] of this.flying) if (!race.bouncers.includes(b)) (x.group.visible = false), this.spare.push(x), this.flying.delete(b);
    for (const b of race.bouncers) {
      let x = this.flying.get(b);
      if (!x) (x = this.spare.pop() ?? new Beach()), this.group.add(x.group), (x.group.visible = true), this.flying.set(b, x);
      x.update(race, b, eye, race.balls[0].s);
    }
    for (const x of this.spare) x.group.visible = false;
  }
}

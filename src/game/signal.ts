// The lights of the start: red, yellow, green, with the countdown. Always hanging from a beam over the road, just ahead of the grid: on two posts of its own, or from tip to tip of the slingshot (sling.ts).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Sample } from '../sim/track.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { inked, painted, type Ink } from './speed.ts';
import { SPEED } from './toon.ts';

const LAMPS = { on: [0xff4336, 0xffcb1f, 0x35e04a], off: [0x5e2a33, 0x5f4d2b, 0x23513f], r: 0.33, apart: 0.8, pops: 0.45 }; // m; and how much one swells as it lights (share)
const BEAM = { out: 1.2, high: 8.4, r: 0.36, deep: 5, drop: 1.9 }; // m clear of the road, up, thick, and down past its edge; and how far under it the lights hang

/** Three lamps in a box, facing whoever waits on the grid (−z). */
export class Signal {
  readonly group = new THREE.Group();
  private lamps: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];

  constructor() {
    const { r, apart } = LAMPS, box = (w: number, h: number, d: number, ink: Ink) => inked(new THREE.ExtrudeGeometry(round(w, h, w * 0.45), { depth: d, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -d / 2), ink), all = [box(1.24, 2.84, 0.4, 'copper'), box(1.04, 2.64, 0.5, 'navy')];
    // (a little visor over each)
    for (let i = 0; i < 3; i++) all.push(inked(new THREE.CylinderGeometry(r * 1.22, r * 1.22, 0.3, 18, 1, true, Math.PI * 0.55, Math.PI * 0.9).rotateX(Math.PI / 2).translate(0, (1 - i) * apart, -0.36), 'navy'));
    const cloth = painted(SPEED.shade);
    cloth.side = THREE.DoubleSide;
    const body = new THREE.Mesh(mergeGeometries(all), cloth);
    body.castShadow = true;
    this.lamps = LAMPS.off.map((color, i) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12).scale(1, 1, 0.45), new THREE.MeshBasicMaterial({ color, fog: false }));
      lamp.position.set(0, (1 - i) * apart, -0.26);
      return lamp;
    });
    this.group.add(body, ...this.lamps);
  }
  /** By the race clock: red with the 3 and the 2, yellow with the 1, green at the start; before it all, none. */
  update(time: number): void {
    const now = time <= -3 ? -1 : time < -1 ? 0 : time < 0 ? 1 : 2, since = time - [-3, -1, 0][Math.max(0, now)];
    this.lamps.forEach((lamp, i) => {
      lamp.material.color.setHex((i === now ? LAMPS.on : LAMPS.off)[i]);
      lamp.scale.setScalar(i === now ? 1 + LAMPS.pops * Math.exp(-7 * since) : 1);
    });
  }
}

const round = (w: number, h: number, r: number): THREE.Shape => {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
};

/** Its beam, over the road at `f`; or, `on` something else, in its place: m to each side and up where its posts stand there, and up to its beam. */
export function gantry(f: Sample, on?: { wide: number; up: number; high: number }): { group: THREE.Group; signal: Signal } {
  const group = new THREE.Group(), signal = new Signal(), w = on?.wide ?? f.half + BEAM.out, { r, deep, drop } = BEAM, high = on?.high ?? BEAM.high, all: THREE.BufferGeometry[] = [];
  const tube = (k: number, x: number, from: number, to: number, ink: Ink) => all.push(inked(new THREE.CylinderGeometry(r * k, r * k, to - from, 18).translate(x, (from + to) / 2, 0), ink));
  for (const x of [-w, w]) {
    tube(1, x, on?.up ?? -deep, high, 'ivory');
    if (!on) tube(1.5, x, -0.3, 0.7, 'copper'), all.push(inked(new THREE.SphereGeometry(0.13, 10, 8).translate(x, 0.2, -r * 1.5), 'rivet'));
    tube(1.4, x, high - 0.4, high + 0.4, 'copper');
    all.push(inked(new THREE.SphereGeometry(r * 1.2, 16, 12).translate(x, high + 0.5, 0), 'rivet'));
  }
  all.push(inked(new THREE.CylinderGeometry(r * 0.8, r * 0.8, w * 2, 18).rotateZ(Math.PI / 2).translate(0, high, 0), 'petrol'));
  for (const x of [-0.35, 0.35]) tube(0.25, x, high - drop + 1.2, high, 'copper');
  const body = new THREE.Mesh(mergeGeometries(all), painted(SPEED.shade));
  body.castShadow = body.receiveShadow = true;
  signal.group.position.y = high - drop;
  group.add(body, signal.group);
  if (on) return { group, signal };
  group.position.copy(f.p);
  group.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd));
  return { group, signal };
}

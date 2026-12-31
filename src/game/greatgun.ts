// The great cannon at the end of the road (Cañones, el gigante): a gate as wide as the way, the dark behind it, and out along its barrel to the sky; and where whoever flies out of it is coming down.
import * as THREE from 'three';
import type { Ball } from '../sim/race.ts';
import { GREAT } from '../sim/cannons.ts';
import { locate, onTrack, type Sample } from '../sim/track.ts';
import { banner, tower, turn } from './fort.ts';
import { box, mesh, rivet, Smoke } from './siege.ts';
import { inked } from './speed.ts';

/** m, along its barrel from where you wait in it: its mouth; how wide inside, and its stone round belly; and the gate: half its hole, half of it all, how high, and how thick. */
const GUN = { long: 27, bore: 5.6, belly: 9.6, gate: 9.1, half: 14.5, high: 18, thick: 2.4 };

export class GreatGun {
  readonly body = new THREE.Group();
  private barrel = new THREE.Group();
  private smoke: Smoke;

  constructor() {
    const { long, bore, belly, gate, half, high, thick } = GUN, tilt = new THREE.Group();
    // (its belly open behind, where the gate is; inside, bands that rush by)
    const all = [
      turn([[belly, -12], [belly + 0.4, -3], [belly - 0.4, 3], [bore + 2.2, 8], [bore + 1.5, long - 3]], 'petrol', 40),
      turn([[bore + 1.5, long - 3.2], [bore + 2.6, long - 2.6], [bore + 3, long - 0.8], [bore + 2.4, long + 0.3], [bore, long + 0.3], [bore, long - 1.5]], 'ivory', 40),
      turn([[bore, long - 1.4], [bore, 7], [belly - 1, 2], [belly - 0.6, -12]], 'navy', 40),
      ...[[belly + 0.2, -1.5, 2.2], [bore + 2.3, 9, 1.6], [bore + 1.9, 16, 1.2]].map(([r, y, h]) => turn([[r, y], [r + 0.7, y + 0.15], [r + 0.7, y + h - 0.15], [r, y + h]], 'gold', 40)),
      ...[9, 14, 19].map((y) => turn([[bore + 0.02, y + 0.7], [bore - 0.25, y + 0.6], [bore - 0.25, y + 0.1], [bore + 0.02, y]], 'petrol', 40)),
    ];
    for (let i = 0; i < 14; i++) all.push(rivet(0.4, Math.cos((i / 14) * 2 * Math.PI) * (belly + 0.9), -0.4, Math.sin((i / 14) * 2 * Math.PI) * (belly + 0.9)));
    this.barrel.add(mesh(all.map((g) => g.rotateX(Math.PI / 2))));
    tilt.add(this.barrel);
    tilt.position.set(0, GREAT.up, GREAT.on);
    tilt.rotation.x = -GREAT.pitch;
    // the gate you roll in by, its two towers, and the rock it all stands on
    const wall = new THREE.Shape(), rise = 3.4, arch = (r: number) => {
      const hole = new THREE.Path();
      hole.moveTo(-r, -1), hole.lineTo(-r, rise), hole.absarc(0, rise, r, Math.PI, 0, true), hole.lineTo(r, -1), hole.closePath();
      return hole;
    };
    wall.moveTo(-half, -2), wall.lineTo(half, -2), wall.lineTo(half, high), wall.lineTo(-half, high), wall.closePath();
    wall.holes.push(arch(gate + 1));
    const lip = new THREE.Shape(arch(gate + 1.6).getPoints(24).reverse());
    lip.holes.push(arch(gate));
    // (from the gate into its belly, dark: no sky between them)
    const tunnel = (from: number, to: number, ink: 'navy' | 'stone') => {
      const ring = new THREE.Shape(arch(to).getPoints(24).reverse());
      ring.holes.push(arch(from));
      return inked(new THREE.ExtrudeGeometry(ring, { depth: 8.4, bevelEnabled: false }).translate(0, 0, -0.7), ink);
    };
    const stone = [
      tunnel(gate + 0.3, gate + 0.9, 'navy'), tunnel(gate + 0.9, gate + 1.8, 'stone'),
      inked(new THREE.ExtrudeGeometry(wall, { depth: thick, bevelEnabled: false }).translate(0, 0, -3), 'stone'), inked(new THREE.ExtrudeGeometry(lip, { depth: thick + 0.8, bevelEnabled: false }).translate(0, 0, -3.4), 'ivory'),
      box(half * 2 + 0.6, 0.8, thick + 0.8, [0, high, -3 + thick / 2], 'ivory'), ...Array.from({ length: 7 }, (_, i) => box(2.2, 1.6, thick, [(i - 3) * 4.4, high + 1.1, -3 + thick / 2], 'ivory')),
      turn([[2, -34], [7, -20], [half - 1, -4], [half, -1.6], [0, -1.6]], 'lavender', 14).translate(0, 0, 6),
      ...[-1, 1].flatMap((k) => [...tower(3.6, 27).map((g) => g.rotateY(Math.PI).translate(k * (half + 2.2), -6, -1.5)), ...banner(k * (gate + 3), high - 2, -3.3, 2.4, 6)]),
    ];
    const mouth = new THREE.Vector3(0, GREAT.up + Math.sin(GREAT.pitch) * long, GREAT.on + Math.cos(GREAT.pitch) * long), go = new THREE.Vector3(0, Math.sin(GREAT.pitch), Math.cos(GREAT.pitch)), up = new THREE.Vector3(0, go.z, -go.y);
    const round = (a: number, r: number) => new THREE.Vector3(Math.cos(a) * r, 0, 0).addScaledVector(up, Math.sin(a) * r);
    this.smoke = new Smoke(Array.from({ length: 26 }, (_, i) => {
      const a = (i / 13) * 2 * Math.PI, far = i % 2;
      return { p: mouth.clone().add(round(a, bore + 1)), go: round(a, 9 + 4 * far).addScaledVector(go, 3 + 9 * far), r: 2 + (i % 3) * 0.7, after: 0.2 + 0.05 * far };
    }), 1.3);
    this.body.add(tilt, mesh(stone), this.smoke.mesh);
  }
  /** `since` = s since it fired: it kicks back and settles. */
  update(since: number): void {
    const k = Math.exp(-since * 3.5) * Math.cos(since * 13);
    this.barrel.scale.set(1 + 0.1 * k, 1 + 0.1 * k, 1 - 0.14 * k);
    this.smoke.update(since);
  }
}

/** Where the player will come down out of it: a dark round on the floor, in a ring of ivory, that goes aside with them and closes in as they fall. */
export class Landing {
  readonly group = new THREE.Group();
  private ring: THREE.Mesh;
  private S: Sample[];
  constructor(S: Sample[]) {
    this.S = S;
    const flat = (g: THREE.BufferGeometry, color: number) => new THREE.Mesh(g.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.ring = flat(new THREE.RingGeometry(1.5, 1.85, 40), 0xfff6e0);
    const spot = flat(new THREE.CircleGeometry(1.4, 32), 0x2b3357);
    this.group.add(spot, this.ring);
    this.group.visible = false;
  }
  update(ball: Ball): void {
    const { S } = this, b = ball.bouncing, aims = b?.aims;
    this.group.visible = !!b && !!aims && !S[b.s].sky; // (nor into a well: it is its mouth that shows)
    if (!b || !this.group.visible) return;
    const on = locate(S[b.s], b.to), k = b.t / b.time;
    this.group.position.copy(onTrack(S[b.s], on.lat, 0.14) as THREE.Vector3);
    this.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().copy(S[b.s].up as THREE.Vector3));
    this.group.scale.setScalar(2.8 - 1.9 * k);
    this.ring.scale.setScalar(1 + 1.6 * (1 - k));
  }
}

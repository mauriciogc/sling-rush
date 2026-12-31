// The white lines everyone leaves behind as a start throws them (sling.ts, gumball.ts).
import * as THREE from 'three';
import type { Ball } from '../sim/race.ts';

const TRAIL = { lasts: [0.09, 0.2], bits: 12, half: 0.13, pair: 0.24 }; // s behind it, the player's (the camera is there) and the rest's; how many bits; half as wide; m of its two lines to each side

/** Two behind each, to a point, as long as they fly. */
export class Trails {
  readonly mesh: THREE.Mesh;
  private went: { time: number; p: THREE.Vector3 }[][] = []; // where each ball has been
  private last = -99;

  constructor(balls: number) {
    const lines = balls * 2, t = new THREE.BufferGeometry(), idx: number[] = [];
    t.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(lines * (TRAIL.bits + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage));
    for (let l = 0; l < lines; l++) for (let j = 0; j < TRAIL.bits; j++) {
      const a = (l * (TRAIL.bits + 1) + j) * 2;
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    t.setIndex(idx);
    this.mesh = new THREE.Mesh(t, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false }));
    this.mesh.visible = this.mesh.frustumCulled = false;
  }

  /** `home` = where what it hangs from is. */
  update(now: number, on: boolean, balls: Ball[], eye: THREE.Vector3, home: THREE.Vector3): void {
    if (now < this.last) this.went = [];
    this.last = now;
    this.mesh.visible = on && balls.some((b) => b.seated || b.bouncing || (this.went[b.slot]?.length ?? 0) > 1);
    if (!this.mesh.visible) return;
    const at = this.mesh.geometry.attributes.position as THREE.BufferAttribute, { bits, lasts, half, pair } = TRAIL, way = new THREE.Vector3(), side = new THREE.Vector3(), p = new THREE.Vector3();
    balls.forEach((b, i) => {
      const past = (this.went[i] ??= []), lasting = lasts[i ? 1 : 0];
      // (once it is down it leaves no more, and what there is runs out)
      if (b.body.isEnabled() && (b.seated || b.bouncing)) past.push({ time: now, p: new THREE.Vector3().copy(b.body.translation() as THREE.Vector3) });
      while (past.length && now - past[0].time > lasting + 0.05) past.shift();
      for (let l = 0; l < 2; l++) for (let j = 0; j <= bits; j++) {
        const k = j / bits, when = now - lasting * k * (l ? 0.7 : 1), n = past.findIndex((x) => x.time >= when), v = (i * 2 + l) * (bits + 1) + j;
        if (past.length < 2 || n < 0) { // (nothing there: all of it at one point)
          p.copy(past.at(-1)?.p ?? home).sub(home);
          at.setXYZ(v * 2, p.x, p.y, p.z), at.setXYZ(v * 2 + 1, p.x, p.y, p.z);
          continue;
        }
        const b1 = past[Math.max(1, n)], a1 = past[Math.max(1, n) - 1], along = Math.max(0, Math.min(1, (when - a1.time) / Math.max(1e-6, b1.time - a1.time)));
        p.copy(a1.p).lerp(b1.p, along);
        way.copy(b1.p).sub(a1.p);
        side.copy(eye).sub(p).cross(way).normalize();
        p.addScaledVector(side, (l ? 1 : -1) * pair * (1 - 0.3 * k)).sub(home);
        const thick = n > 0 ? half * (1 - k) : 0;
        at.setXYZ(v * 2, p.x + side.x * thick, p.y + side.y * thick, p.z + side.z * thick), at.setXYZ(v * 2 + 1, p.x - side.x * thick, p.y - side.y * thick, p.z - side.z * thick);
      }
    });
    at.needsUpdate = true;
  }
}

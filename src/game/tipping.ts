// Whatever lies on a floor that tips (sim/tilt.ts) goes over with it.
import * as THREE from 'three';
import type { Race } from '../sim/race.ts';
import type { Tilt } from '../sim/tilt.ts';
import { locate, type Sample } from '../sim/track.ts';

export class Tipping {
  private tilt: Tilt;
  private g: THREE.BufferGeometry;
  private S: Sample[];
  /** Of each vertex on it: which one, the sample before it, how far on to the next, its place across and its height. */
  private on: { v: number; s: number; k: number; lat: number; up: number }[] = [];
  private drawn = 0;

  /** `g` as it is with the floor level, in the world; what is off the tipping floor stays. */
  constructor(race: Race, tilt: Tilt, g: THREE.BufferGeometry) {
    [this.tilt, this.g, this.S] = [tilt, g, race.track.samples];
    const { S, on } = this, p = new THREE.Vector3(), pos = g.attributes.position, past = (s: number) => p.clone().sub(S[s].p as THREE.Vector3).dot(S[s].fwd as THREE.Vector3);
    let s = tilt.s0;
    for (let v = 0; v < pos.count; v++) {
      p.fromBufferAttribute(pos, v);
      s = Math.max(tilt.s0, Math.min(tilt.s1, s + Math.floor(past(s) + 1e-4))); // (a metre from one to the next)
      while (s > tilt.s0 && past(s) < -1e-4) s--;
      const k = past(s);
      if (k < -0.01 || (s === tilt.s1 && k > 0.01)) continue;
      const { lat, height } = locate({ ...S[s], curl: 0 }, p);
      on.push({ v, s, k, lat, up: height });
    }
  }
  update(): void {
    const { tilt, g, S } = this;
    if (this.drawn === tilt.angle) return;
    this.drawn = tilt.angle;
    const to = g.attributes.position.array;
    for (const { v, s, k, lat, up } of this.on) {
      const a = S[s], b = S[s + 1], j = 1 - k;
      to[v * 3] = j * (a.p.x + a.right.x * lat + a.up.x * up) + k * (b.p.x + b.right.x * lat + b.up.x * up);
      to[v * 3 + 1] = j * (a.p.y + a.right.y * lat + a.up.y * up) + k * (b.p.y + b.right.y * lat + b.up.y * up);
      to[v * 3 + 2] = j * (a.p.z + a.right.z * lat + a.up.z * up) + k * (b.p.z + b.right.z * lat + b.up.z * up);
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  }
}

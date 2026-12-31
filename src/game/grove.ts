// What stands on a mountainside: its trees, their trunks whitewashed (a pale foot = hard), and the stumps of those cut down, pale on top. One mesh for each kind, however many there are.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import type { Trap } from '../sim/traps.ts';
import { TREES } from './meadow.ts';
import { luck } from './place.ts';
import { inked, painted } from './speed.ts';
import { MEADOW } from './toon.ts';
import { cutDown } from './wood.ts';

const TREE = { wide: 6.4, high: 17 }; // m: its crown well over the camera
const BACK = 9; // m behind the ball the camera is, and a little more

/** A tree as big as those beside the course are small, its foot as thick as what you hit. */
const timber = TREES.map((g) => mergeGeometries([g.clone().scale(TREE.wide, TREE.high, TREE.wide), inked(new THREE.LatheGeometry([[0.98, -1.2], [0.9, 0.6], [0.8, 1.6], [0.74, 3], [0.5, 3.05]].map(([r, y]) => new THREE.Vector2(r, y)), 9).toNonIndexed(), 'ivory')].map((x) => (x.index ? x.toNonIndexed() : x))));
/** A stump, 1 thick and 1 tall: those cut down. */
const cut = cutDown(2, 3.2).scale(1 / 2, 1 / 3.2, 1 / 2);

export class Grove {
  readonly meshes: THREE.InstancedMesh[] = [];
  private trees: { trap: Trap; mesh: THREE.InstancedMesh; i: number; at: THREE.Matrix4; hidden: boolean }[] = [];

  constructor(race: Race, s0: number, s1: number) {
    const kinds = [...timber, cut].map((): { trap: Trap; at: THREE.Matrix4 }[] => []), cloth = painted(MEADOW.shade), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const trap of race.traps) {
      const { def, s, lat } = trap, l = luck(s + lat * 1.3);
      if (def.kind !== 'pin' || !def.look || s < s0 || s >= s1) continue;
      const { p, q } = trap.pose(0), tree = def.look === 'tree', high = tree ? 0.92 + 0.2 * l : def.tall ?? 1, wide = tree ? high : def.r;
      kinds[tree ? Math.floor(l * timber.length) : timber.length].push({ trap, at: new THREE.Matrix4().compose(new THREE.Vector3().copy(p), new THREE.Quaternion().copy(q).multiply(turn.setFromAxisAngle(up, l * 40)), new THREE.Vector3(wide, high, wide)) });
    }
    kinds.forEach((some, k) => {
      if (!some.length) return;
      const mesh = new THREE.InstancedMesh(timber[k] ?? cut, cloth, some.length);
      some.forEach(({ trap, at }, i) => {
        mesh.setMatrixAt(i, at);
        if (k < timber.length) this.trees.push({ trap, mesh, i, at, hidden: false });
      });
      mesh.castShadow = mesh.receiveShadow = true;
      this.meshes.push(mesh);
    });
  }
  /** Behind a giant the camera is as high as the crowns, `further` back than usual: those it would go through aren't drawn. */
  update(s: number, lat: number, further: number): void {
    for (const x of this.trees) {
      const past = s - x.trap.s, hidden = further > 1 && past > 1 && past < BACK + further + 6 && Math.abs(lat - x.trap.lat) < 8;
      if (hidden === x.hidden) continue;
      x.hidden = hidden;
      x.mesh.setMatrixAt(x.i, hidden ? NOWHERE : x.at);
      x.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);

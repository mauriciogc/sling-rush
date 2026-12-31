// What stands in the way in the meadow: springy mushrooms, tall sails of red cloth, plates that throw you up, rolling logs, and the crates, rocks and logs that cross on wooden bridges. As big as what you hit.
// Petrol iron with gold rivets = what holds it together, red = it hits you, an ivory top = hard.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEAF, MUSHROOM, ROAD, type Trap } from '../sim/traps.ts';
import { floating, luck } from './place.ts';
import { inked, painted, type Ink } from './speed.ts';
import { MEADOW, toon } from './toon.ts';

const cut = painted([0.74, 0.62, 0.64], true);
const box = (x: number, y: number, z: number, at: [number, number, number], ink: Ink) => inked(new THREE.BoxGeometry(x, y, z).translate(...at), ink);
const turn = (outline: [number, number][], ink: Ink, faces = 28) => inked(toCreasedNormals(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), faces), 0.6), ink);
function mesh(parts: THREE.BufferGeometry[]): THREE.Mesh {
  const m = new THREE.Mesh(mergeGeometries(parts), cut);
  m.castShadow = m.receiveShadow = true;
  return m;
}

const NECK = 1; // m, where the cap sits on its stem
/** A mushroom. When a ball bounces on it the stem gives, the cap spreads and dips, and both spring back. */
export class Mushroom {
  readonly group = new THREE.Group();
  private stem: THREE.Mesh;
  private cap: THREE.Mesh;

  constructor(r: number, seed: number) {
    const high = MUSHROOM - NECK, dome = (a: number): [number, number] => [r * Math.sin(a), high * Math.cos(a)], l = (n: number) => luck(seed + n);
    const cap = [turn([[r * 0.3, 0.02], [r * 0.9, -0.12], [r * 0.99, -0.06], ...Array.from({ length: 9 }, (_, i) => dome((Math.PI / 2) * (1 - i / 8)))], 'cap', 36), turn([[0, 0.05], [r * 0.32, 0.03], [r * 0.91, -0.13]].reverse() as [number, number][], 'tan', 36)];
    // spots of every size, lying on the cap
    [[0.12, 0, 0.17], [0.62, 0.2, 0.15], [0.7, 1.35, 0.2], [0.58, 2.5, 0.13], [0.74, 3.5, 0.19], [0.56, 4.5, 0.16], [0.78, 5.4, 0.13], [1.18, 0.8, 0.13], [1.2, 2.1, 0.11], [1.16, 4, 0.13], [1.2, 5, 0.1]].forEach(([tip, a, k], i) => {
      const [out, up] = dome(tip), at = a + 0.5 * (l(i) - 0.5), n = new THREE.Vector3(Math.sin(tip) / r, Math.cos(tip) / high, 0).normalize();
      cap.push(inked(new THREE.SphereGeometry(r * k * (0.85 + 0.35 * l(i + 20)), 14, 6, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.22, 1.12).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)).translate(out, up - 0.03, 0).rotateY(at + seed), 'ivory'));
    });
    this.cap = mesh(cap);
    this.stem = mesh([turn([[r * 0.44, 0], [r * 0.4, 0.2], [r * 0.32, 0.6], [r * 0.34, NECK + 0.08]], 'ivory')]);
    // leaves at its foot, each folded down the middle
    const pos: Record<'leaf' | 'leafLight', number[]> = { leaf: [], leafLight: [] }, N = 9;
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5 * l(i + 40)) / N) * 2 * Math.PI, long = r * (0.72 + 0.22 * l(i + 50)), wide = 0.24 + 0.1 * r, P = (out: number, up: number, side: number) => [Math.cos(a) * out - Math.sin(a) * side, up, Math.sin(a) * out + Math.cos(a) * side];
      const root = P(r * 0.3, 0.12, 0), mid = P(long * 0.68, 0.42, 0), tip = P(long, 0.1, 0);
      for (const [k, ink] of [[-1, 'leaf'], [1, 'leafLight']] as const) {
        const rim = P(long * 0.64, 0.2, wide * k);
        for (const t of [[root, rim, mid], [mid, rim, tip]]) pos[ink].push(...(k > 0 ? t : [t[0], t[2], t[1]]).flat());
      }
    }
    const leaves = Object.entries(pos).map(([ink, p]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.computeVertexNormals();
      return inked(g, ink as Ink);
    });
    this.cap.position.y = NECK;
    this.group.add(this.cap, this.stem, mesh(leaves));
  }
  /** `since` = s since a ball last hit it. */
  update(since: number): void {
    const k = since > 2 ? 0 : Math.exp(-since * 4.5) * Math.cos(since * 24), late = since > 2 ? 0 : Math.exp(-since * 4) * Math.cos(since * 24 - 0.9); // (the cap a little behind its stem)
    const low = 1 - 0.5 * k;
    this.stem.scale.set(1 + 0.3 * k, low, 1 + 0.3 * k);
    this.cap.position.y = NECK * low;
    this.cap.scale.set(1 + 0.16 * late, 1 - 0.42 * late, 1 + 0.16 * late);
  }
}

/** A tall spinner: red cloth stretched on a wooden frame, sewn down with big stitches, round a post bound in iron. */
export function sail({ def }: Trap): THREE.Mesh | null {
  if (def.kind !== 'sweeper') return null;
  const { arm, n } = def, { tall, thick } = LEAF, from = 0.14, rail = 0.34, deep = thick * 2, all: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const inside = 0.6, long = arm - inside, mid = inside + long / 2, low = from + rail, top = tall - rail, end = arm - rail - 0.42;
    const leaf = [
      ...[from + rail / 2, tall - rail / 2].map((y) => box(long, rail, deep, [mid, y, 0], 'plank')), box(rail, top - low, deep, [arm - rail / 2, tall / 2 + from / 2, 0], 'plank'),
      box(long, 0.07, deep - 0.08, [mid, low + 0.02, 0], 'plankDark'), box(long, 0.07, deep - 0.08, [mid, top - 0.02, 0], 'plankDark'),
      box(long - 0.1, top - low, deep * 0.5, [mid, (top + low) / 2, 0], 'red'),
      // an iron shoe on each corner
      ...[from + rail / 2, tall - rail / 2].flatMap((y) => [box(0.62, rail + 0.08, deep + 0.08, [arm - 0.3, y, 0], 'teal'), ...[-1, 1].map((z) => inked(new THREE.SphereGeometry(0.1, 10, 6).translate(arm - 0.3, y, z * (deep / 2 + 0.05)), 'rivet'))]),
    ];
    const z = deep * 0.25 + 0.012;
    for (const side of [-1, 1]) {
      // stitches down its outer end, and the shade of the frame on the cloth
      leaf.push(box(long - 0.1, 0.2, 0.02, [mid, top - 0.1, side * z], 'redDark'), box(0.16, top - low, 0.02, [arm - rail - 0.08, (top + low) / 2, side * z], 'redDark'));
      for (let y = low + 0.3; y < top - 0.2; y += 0.42) leaf.push(box(0.09, 0.25, 0.03, [end, y + 0.02, side * z], 'ivory'));
    }
    all.push(...leaf.map((g) => g.rotateY((i / n) * 2 * Math.PI)));
  }
  const R = 0.7;
  all.push(
    turn([[R, 0.3], [R, tall]], 'plank', 10), turn([[R + 0.2, 0], [R + 0.2, 0.36], [R, 0.46]], 'teal'), turn([[R, tall - 0.36], [R + 0.18, tall - 0.3], [R + 0.18, tall + 0.1], [0, tall + 0.1]], 'teal'), turn([[R - 0.02, tall + 0.1], [R - 0.1, tall + 0.24], [0, tall + 0.24]], 'ivory'),
    turn([[R, 1.15], [R + 0.09, 1.15], [R + 0.09, 2.35], [R, 2.35]], 'teal'), ...Array.from({ length: 12 }, (_, i) => inked(new THREE.SphereGeometry(0.12, 10, 6).translate(0, i % 2 ? 1.45 : 2.05, R + 0.09).rotateY((Math.floor(i / 2) / 6) * 2 * Math.PI + 0.5), 'rivet')),
  );
  return mesh(all);
}

const rivet = (x: number, y: number, z: number, r = 0.1) => inked(new THREE.SphereGeometry(r, 10, 6).translate(x, y, z), 'rivet');
/** A post to go round, a stump as thick as what you hit: bark, roots, and its rings on top, pale (= hard). */
export const stump = ({ def }: Trap): THREE.Mesh | null => (def.kind === 'pin' ? mesh([cutDown(def.r, def.tall)]) : null);
export function cutDown(r: number, tall = 2.2): THREE.BufferGeometry {
  const all = [turn([[r * 1.2, 0], [r * 1.04, 0.35], [r, 0.9], [r, tall - 0.12], [r * 0.93, tall]], 'trunk', 11)];
  for (let i = 0; i < 6; i++) all.push(inked(new THREE.ConeGeometry(r * 0.22, r * 0.7, 5).rotateZ(-1.15).translate(r * 1.08, 0.14, 0).rotateY((i + 0.4 * luck(i)) * 1.05), 'trunkDark'));
  return mergeGeometries(all.concat(grain(r * 0.93).map((g) => g.rotateX(-Math.PI / 2).translate(0, tall, 0))));
}
/** The rings of a trunk cut across, facing +z, none quite round nor in the middle. */
function grain(r: number): THREE.BufferGeometry[] {
  return [1, 0.86, 0.79, 0.62, 0.55, 0.38, 0.31, 0.14].map((k, i) => {
    const round = new THREE.Shape(Array.from({ length: 22 }, (_, j) => {
      const a = (j / 22) * 2 * Math.PI, far = r * k * (i ? 1 - 0.07 * luck(j * 0.5 + (i >> 1)) : 1), off = i ? 0.05 * r * (1 - k) : 0;
      return new THREE.Vector2(Math.cos(a) * far + off, Math.sin(a) * far + off);
    }));
    return inked(new THREE.ShapeGeometry(round).translate(0, 0, 0.02 * i), i % 2 ? 'gold' : i ? 'plank' : 'woodPale');
  });
}

/** A plate that throws you up: red cloth stretched on a wooden frame with iron corners, on a wooden piston sunk in the ground. */
export function popper({ def }: Trap): THREE.Mesh | null {
  if (def.kind !== 'popper') return null;
  const { half } = def, wide = 0.42, top = 0.16, all = [box(half * 2 - wide, 0.12, half * 2 - wide, [0, top - 0.1, 0], 'red'), turn([[0.7, -2], [0.7, -0.35], [1.05, -0.2]], 'trunk', 14), ...[-0.7, -1.3].map((y) => turn([[0.71, y - 0.1], [0.78, y - 0.1], [0.78, y + 0.1], [0.71, y + 0.1]], 'plankDark', 14))];
  for (const k of [-1, 1]) {
    all.push(box(half * 2, 0.34, wide, [0, top - 0.17, k * (half - wide / 2)], 'plank'), box(wide, 0.34, half * 2, [k * (half - wide / 2), top - 0.17, 0], 'plank'));
    all.push(box(half * 2 - wide * 2, 0.03, 0.12, [0, top - 0.035, k * (half - wide - 0.06)], 'redDark'), box(0.12, 0.03, half * 2 - wide * 2, [k * (half - wide - 0.06), top - 0.035, 0], 'redDark'));
    for (const j of [-1, 1]) all.push(box(0.74, 0.42, 0.74, [k * (half - 0.35), top - 0.17, j * (half - 0.35)], 'teal'), rivet(k * (half - 0.35), top + 0.04, j * (half - 0.35), 0.13));
  }
  return mesh(all);
}

/** A trunk lying along z, its bark in slabs, two bands of red round it, its rings at both ends. `hh` = half its straight part. */
function trunk(r: number, hh: number): THREE.BufferGeometry[] {
  const N = 16, end = hh + r * 0.55, all: THREE.BufferGeometry[] = [];
  const rows: [number, number][] = [[r * 0.9, -end], [r, -hh], [r, -hh * 0.3], [r, hh * 0.35], [r, hh], [r * 0.9, end]];
  for (let j = 1; j < rows.length; j++) for (let i = 0; i < N; i++) { // (slabs of two browns, none in line with the next)
    const slab = new THREE.LatheGeometry([new THREE.Vector2(...rows[j - 1]), new THREE.Vector2(...rows[j])], 1, (i / N) * 2 * Math.PI, (2 * Math.PI) / N).toNonIndexed();
    slab.computeVertexNormals();
    all.push(inked(slab, luck(i * 1.3 + j * 5.7) > 0.55 ? 'trunkDark' : 'trunk'));
  }
  for (const k of [-1, 1]) all.push(turn([[r * 0.99, k * hh * 0.72 - r * 0.17], [r * 1.02, k * hh * 0.72 - r * 0.17], [r * 1.02, k * hh * 0.72 + r * 0.17], [r * 0.99, k * hh * 0.72 + r * 0.17]], 'red', N));
  return [...all.map((g) => g.rotateX(Math.PI / 2)), ...grain(r * 0.9).map((g) => g.translate(0, 0, end)), ...grain(r * 0.9).map((g) => g.translate(0, 0, end).rotateY(Math.PI))];
}
const SHED = { leaves: 22, puffs: 18, fall: 1.6, puff: 0.7 }; // how many of each at once, and s each lasts
/** A log rolling from wall to wall, with the dust it raises and the leaves it sheds on its way. */
export class Log {
  readonly trunk: THREE.Mesh;
  /** Stands still, where the log's middle is over the course: +x = left. */
  readonly dust = new THREE.Group();
  private leaves: THREE.InstancedMesh;
  private puffs: THREE.InstancedMesh;
  private trap: Trap;
  private r: number;
  private hh: number;

  constructor(trap: Trap) {
    const { def } = trap;
    if (def.kind !== 'roller') throw new Error('not a roller');
    [this.trap, this.r, this.hh] = [trap, def.r, def.hh];
    this.trunk = mesh(trunk(def.r, def.hh));
    const leaf = new THREE.ShapeGeometry(new THREE.Shape([[0, -0.3], [0.17, -0.05], [0.12, 0.17], [0, 0.34], [-0.12, 0.17], [-0.17, -0.05]].map(([x, y]) => new THREE.Vector2(x, y))));
    const green = toon(0x9dcb25, { shade: [0.5, 0.75, 0.6] });
    green.side = THREE.DoubleSide;
    this.leaves = new THREE.InstancedMesh(leaf, green, SHED.leaves);
    this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), toon(0xffdfa8, { shade: [0.86, 0.74, 0.66] }), SHED.puffs);
    this.leaves.frustumCulled = this.puffs.frustumCulled = false;
    this.dust.add(this.leaves, this.puffs);
  }
  update(time: number): void {
    const { trap, r, hh } = this, m = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), turn = new THREE.Euler(), size = new THREE.Vector3();
    /** Each of `n` sets off once every `life` s, from wherever the log was then. */
    const each = (list: THREE.InstancedMesh, life: number, put: (l: (k: number) => number, x: number, v: number, k: number) => number) => {
      for (let i = 0; i < list.count; i++) {
        const turns = time / life + i / list.count, k = turns % 1, { lat, v } = trap.rolled(time - k * life), luckOf = (n: number) => luck(i * 3.7 + Math.floor(turns) * 1.9 + n);
        const big = put(luckOf, trap.lat - lat, -v, k);
        list.setMatrixAt(i, m.compose(at, q.setFromEuler(turn), size.setScalar(big)));
      }
      list.instanceMatrix.needsUpdate = true;
    };
    each(this.leaves, SHED.fall, (l, x, v, k) => {
      const t = k * SHED.fall;
      at.set(x + v * 0.35 * t + (l(1) - 0.5) * 2 + Math.sin(t * 5 + l(2) * 6) * 0.4, Math.max(0.1, r * (1.5 + 0.5 * l(3)) + 3.4 * t - 4.6 * t * t), (l(4) * 2 - 1) * hh);
      turn.set(t * 5 + l(5) * 6, t * 3, l(6) * 6);
      return Math.min(1, k * 8, (1 - k) * 6) * (1 + 0.6 * l(7));
    });
    each(this.puffs, SHED.puff, (l, x, v, k) => {
      at.set(x - Math.sign(v) * (0.5 + 1.1 * k), 0.15 + 0.7 * k * l(1), (l(2) * 2 - 1) * (hh + r * 0.4));
      turn.set(l(3) * 6, 0, 0);
      return Math.min(1, Math.abs(v) / 7) * (0.35 + 0.45 * l(4)) * Math.min(1, k * 7) * (1 - k ** 3); // (none as it stops to turn back)
    });
  }
}

/** A crate, `r` to each side: planks, a pale brace across each face, red irons on its corners. */
function crate(r: number): THREE.BufferGeometry[] {
  const all = [box(r * 1.92, r * 1.92, r * 1.92, [0, 0, 0], 'wood')], w = r * 0.2, iron = r * 0.36, front = new THREE.Vector3(0, 0, 1);
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const q = new THREE.Quaternion().setFromUnitVectors(front, new THREE.Vector3(x, y, z)), side = [
      ...[-0.5, 0, 0.5].map((k) => box(r * 1.9, 0.06, 0.04, [0, k * r, r * 0.965], 'woodDark')),
      inked(new THREE.BoxGeometry(r * 2.35, w * 1.25, w * 0.3).rotateZ(Math.PI / 4).translate(0, 0, r * 0.965), 'ivory'),
      ...[-1, 1].flatMap((k) => [box(r * 2, w, w * 0.4, [0, k * (r - w / 2), r - w * 0.2], 'plank'), box(w, r * 2, w * 0.4, [k * (r - w / 2), 0, r - w * 0.2], 'plank')]),
    ];
    all.push(...side.map((g) => g.applyQuaternion(q)));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) all.push(box(iron, iron, iron, [x * (r - iron * 0.46), y * (r - iron * 0.46), z * (r - iron * 0.46)], 'red'), rivet(x * (r - iron / 2), y * (r - iron / 2), z * r * 1.015, r * 0.06), rivet(x * (r - iron / 2), y * r * 1.015, z * (r - iron / 2), r * 0.06));
  return all;
}
/** A rock, about round, `r` thick, with pale cuts across it. */
function rock(r: number, seed: number): THREE.BufferGeometry[] {
  const g = new THREE.IcosahedronGeometry(r * 1.03, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { // (the same corner always moves the same way)
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = 0.93 + 0.1 * luck(Math.round((x / r) * 40) * 1.3 + Math.round((y / r) * 40) * 2.1 + Math.round((z / r) * 40) * 0.7 + seed);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  inked(g, 'boulder');
  for (let i = 0; i < p.count; i += 3) if (luck(seed + i * 0.31) > 0.7) for (let j = 0; j < 3; j++) g.attributes.aFace.setX(i + j, inked(new THREE.BoxGeometry(), 'boulderDark').attributes.aFace.getX(0));
  const belt = (tilt: number, turned: number, off: number, long: number) => inked(new THREE.CylinderGeometry(r * Math.sqrt(1 - (off + 0.07) ** 2), r * Math.sqrt(1 - (off - 0.07) ** 2), r * 0.14, 18, 1, true, turned, long).translate(0, off * r, 0).scale(1.012, 1, 1.012).rotateX(tilt).rotateY(turned), 'ivory');
  return [g, belt(1.2, 0.4, 0.1, 5), belt(0.35, 2, -0.35, 3.6), belt(1.9, 3.6, 0.42, 3.4)];
}

const DEEP = 2; // m into the dark from its mouth
/** Where rocks come out of and go into: a hill with a cave, its mouth `w` to each side and `h` high, facing -x at 0. */
export function cave(w: number, h: number, seed: number): THREE.BufferGeometry[] {
  const N = 9, l = (n: number) => luck(seed + n), all: THREE.BufferGeometry[] = [], mouth = Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * Math.PI; return [Math.cos(a) * w * (1 + 0.05 * l(i)), Math.max(0, Math.sin(a)) ** 0.7 * h * (1 + 0.05 * l(i + 20))]; });
  const ring = (x: number, k: number, up: number) => mouth.map(([z, y], i) => new THREE.Vector3(x + (i % 2) * 0.5, i && i < N ? y * k + up * l(i + x) : -2.5, z * k + Math.sign(z) * 0.4 * l(i + x + 9)));
  const inside = new THREE.Vector3(6, h * 0.4, 0), rows = [mouth.map(([z, y]) => new THREE.Vector3(0, i0(y), z)), ring(-0.5, 1.22, 0.6), ring(2.4, 1.5, 1.6), ring(8, 1.42, 1.5), ring(12, 0.85, 0.6)];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ink?: Ink) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), out = ink ? n.x < 0 : n.dot(a.clone().sub(inside)) > 0, up = out ? n.y : -n.y, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute((out ? [a, b, c] : [a, c, b]).flatMap((p) => p.toArray()), 3));
    g.computeVertexNormals();
    all.push(inked(g, ink ?? (up > 0.62 ? 'grass' : luck(seed + all.length * 0.37) > 0.62 ? 'cliffPale' : 'cliff')));
  };
  for (let r = 1; r < rows.length; r++) for (let i = 0; i < N; i++) tri(rows[r - 1][i], rows[r - 1][i + 1], rows[r][i + 1]), tri(rows[r - 1][i], rows[r][i + 1], rows[r][i]);
  for (let i = 1; i < N; i++) tri(rows[4][0], rows[4][i], rows[4][i + 1]);
  // the dark in it: whatever goes through is gone
  const back = mouth.map(([z, y]) => new THREE.Vector3(DEEP * 0.5, i0(y), z * 1.08));
  for (let i = 1; i < N; i++) tri(back[0], back[i], back[i + 1], 'dark');
  return all;
}
const i0 = (y: number) => (y < 0.01 ? -0.6 : y);
/** The same for crates and logs: a sawmill, planks under a petrol roof, its door as wide and as high. */
function sawmill(w: number, h: number): THREE.BufferGeometry[] {
  const W = w + 1.3, H = h + 1.1, long = 11, mid = long / 2, all = [box(0.3, h + 1, w * 2 + 0.4, [DEEP, h / 2 - 0.3, 0], 'dark'), box(long - 1, H, 0.6, [mid, H / 2, W], 'wood'), box(long - 1, H, 0.6, [mid, H / 2, -W], 'wood'), box(0.6, H, W * 2, [long - 0.8, H / 2, 0], 'wood')];
  const gable = new THREE.Shape([[-W - 0.3, 0], [W + 0.3, 0], [0, W * 0.62]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const x of [0.2, long - 1.1]) all.push(inked(new THREE.ExtrudeGeometry(gable, { depth: 0.5, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x + 0.5, H, 0), 'wood'));
  for (const k of [-1, 1]) {
    const slope = Math.atan(0.62), span = Math.hypot(W, W * 0.62) + 1.6;
    all.push(inked(new THREE.BoxGeometry(long + 1.6, 0.5, span).rotateX(k * slope).translate(mid - 0.3, H + W * 0.31 + 0.15, k * (W / 2 + 0.35)), 'teal'));
    all.push(box(1, H, 1.3, [0.3, H / 2, k * (W - 0.05)], 'plank'), box(1.2, 0.5, 1.5, [0.3, 0.3, k * (W - 0.05)], 'plankDark'));
  }
  // a saw's blade over the door
  all.push(box(1, 1.1, W * 2 + 1.2, [0.3, H - 0.4, 0], 'plank'), inked(new THREE.CylinderGeometry(1.5, 1.5, 0.2, 12).rotateZ(Math.PI / 2).translate(-0.05, H + W * 0.24, 0), 'ivory'), inked(new THREE.CylinderGeometry(0.45, 0.45, 0.5, 12).rotateZ(Math.PI / 2).translate(-0.05, H + W * 0.24, 0), 'gold'));
  return all;
}

/** Things crossing nonstop on a wooden bridge, from one floating hill to another. */
export class Crossing {
  readonly road = new THREE.Group();
  readonly things: THREE.Object3D[];

  constructor(trap: Trap, half: number) {
    const d = trap.def;
    if (d.kind !== 'traffic') throw new Error('not traffic');
    const wide = d.hz * 2 + 1.5, far = ROAD.far - d.gap / 2 - ROAD.drop - d.r - DEEP, all: THREE.BufferGeometry[] = []; // (gone in the dark before they drop)
    const deck = (from: number, to: number, y: number, thick: number) => {
      const n = Math.round((to - from) / 1.9), one = (to - from) / n;
      for (let i = 0; i < n; i++) all.push(box(one - 0.09, thick, wide, [from + (i + 0.5) * one, y - thick / 2, 0], luck(i * 1.7 + from + trap.s) > 0.6 ? 'plankDark' : 'wood'));
    };
    deck(-half + 0.5, half - 0.5, 0.05, 0.04);
    for (const z of [-1, 1]) all.push(box(half * 2 - 1, 0.05, 0.4, [0, 0.045, z * (wide / 2 - 0.2)], 'ivory'));
    for (const side of [-1, 1]) {
      const [a, b] = side < 0 ? [-far - 1, -half - 0.2] : [half + 0.2, far + 1];
      deck(a, b, 0, 0.5);
      for (const z of [-1, 1]) all.push(box(b - a, 0.9, 0.5, [(a + b) / 2, -0.75, z * (wide / 2 - 0.5)], 'plank'));
      for (let x = half + 4; x < far - 1; x += 8) all.push(box(0.8, 0.5, wide + 0.6, [side * x, -1.2, 0], 'teal'));
      const hill = d.shape === 'ball' ? cave(d.hz + 1, d.r * 2 + 1.2, trap.s + side) : sawmill(d.hz + 0.9, d.r * 2 + 1.4);
      all.push(...hill.map((g) => (side < 0 ? g.rotateY(Math.PI) : g).translate(side * far, 0, 0)));
      const isle = floating(d.hz + 7, trap.s + side, MEADOW.shade);
      isle.position.set(side * (far + 6), -1.3 - (d.hz + 7) * 0.1, 0);
      this.road.add(isle);
    }
    this.road.add(mesh(all));
    const parts = mergeGeometries(d.shape === 'cube' ? crate(d.r) : d.shape === 'log' ? trunk(d.r, d.hz - d.r) : rock(d.r, trap.s));
    this.things = trap.crossing(0).map(() => {
      const o = new THREE.Mesh(parts, cut);
      o.castShadow = o.receiveShadow = true;
      return o;
    });
  }
}

// What stands in the way in the fortress: columns, sliding slabs, gates, hammers, giant stamps, cannons, the waves of tiles and the arches that paint. As big as what you hit.
// Turquoise tile = a floor that moves, red = it hits you, an ivory top = hard, gold = what holds it together.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { BARREL, HAMMER_ARM, hung, PRESS, TILE, type Trap } from '../sim/traps.ts';
import { pyramid, turn } from './fort.ts';
import { luck } from './place.ts';
import { inked, painted, type Ink } from './speed.ts';
import { FORT, glsl, INK, PAINTS, toon, TOOLS } from './toon.ts';

const cut = painted([0.8, 0.7, 0.84], true); // (paler in the shade than the walls: you mostly see them from there)
export const box = (x: number, y: number, z: number, at: [number, number, number], ink: Ink) => inked(new THREE.BoxGeometry(x, y, z).translate(...at), ink);
const tube = (r: number, from: number, to: number, ink: Ink, r1 = r) => inked(new THREE.CylinderGeometry(r1, r, to - from, 24).translate(0, (from + to) / 2, 0), ink);
export const rivet = (r: number, x: number, y: number, z: number) => inked(new THREE.SphereGeometry(r, 12, 8).translate(x, y, z), 'rivet');
export function mesh(parts: THREE.BufferGeometry[]): THREE.Mesh {
  const m = new THREE.Mesh(mergeGeometries(parts), cut);
  m.castShadow = m.receiveShadow = true;
  return m;
}

interface Puff { p: THREE.Vector3; go: THREE.Vector3; r: number; after?: number /* s */ }
/** Little clouds puffed out from their spots, and gone, each `life` s later. */
export class Smoke {
  readonly mesh: THREE.InstancedMesh;
  private spots: Puff[];
  private life: number;
  private last: number;
  private m = new THREE.Matrix4();
  constructor(spots: Puff[], life = 0.5) {
    this.spots = spots;
    this.life = life;
    this.last = life + Math.max(...spots.map((x) => x.after ?? 0));
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), toon(0xffffff, { shade: [0.84, 0.82, 0.93] }), spots.length);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  /** `since` = s since the puff. */
  update(since: number): void {
    this.mesh.visible = since >= 0 && since < this.last;
    if (!this.mesh.visible) return;
    this.spots.forEach(({ p, go, r, after = 0 }, i) => {
      const k = Math.max(0, Math.min(1, (since - after) / this.life)), out = 1 - (1 - k) ** 3, big = since < after ? 0 : Math.min(1, 0.4 + k * 6) * (1 - k ** 4);
      this.mesh.setMatrixAt(i, this.m.makeScale(r * big, r * big, r * big).setPosition(p.x + go.x * out, p.y + go.y * out, p.z + go.z * out));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A post to go round: a low one, sandstone with an ivory cap; a tall one, a column with its capital; a fat one (between the gates), all cream. */
export function column({ def }: Trap): THREE.Mesh | null {
  if (def.kind !== 'pin') return null;
  const { r, tall = 2.2 } = def, fat = r > 1;
  if (tall < 3) return mesh([tube(r * 1.1, 0, 0.3, 'sandDark'), tube(r, 0.3, tall, 'sand'), tube(r * 1.04, tall * 0.44, tall * 0.5, 'sandDark'), tube(r * 1.14, tall - 0.42, tall + 0.04, 'ivory')]);
  // between two gates: a stout pier in two courses of stone, gold hoops, a capital under the beam
  if (fat) return mesh([
    tube(r * 1.3, 0, 0.42, 'stoneDark'), tube(r * 1.2, 0.42, 0.95, 'ivory'), turn([[r * 1.2, 0.95], [r, 1.2]], 'stoneDark', 24), tube(r, 0.95, tall - 1, 'stone'),
    tube(r * 1.025, 2.35, 2.43, 'stoneDark'), tube(r * 1.025, 3.55, 3.63, 'stoneDark'), tube(r * 1.09, tall - 1.62, tall - 1.24, 'gold'),
    turn([[r, tall - 1.12], [r * 1.1, tall - 0.8], [r * 1.32, tall - 0.5]], 'stone', 24), tube(r * 1.36, tall - 0.5, tall - 0.06, 'ivory'),
    ...Array.from({ length: 8 }, (_, i) => rivet(0.1, Math.cos((i / 8) * 2 * Math.PI) * r * 1.09, tall - 1.43, Math.sin((i / 8) * 2 * Math.PI) * r * 1.09)),
  ]);
  return mesh([
    tube(r * 1.22, 0, 0.28, 'sandDark'), tube(r * 1.12, 0.28, 0.5, 'sand'), tube(r, 0.5, tall - r * 1.1, 'sand'), tube(r * 1.07, tall - r * 1.7, tall - r * 1.45, 'sandDark'),
    turn([[r, tall - r * 1.15], [r * 1.12, tall - r * 0.8], [r * 1.6, tall - 0.3]], 'sand', 24), tube(r * 1.7, tall - 0.3, tall + 0.04, 'ivory'),
  ]);
}

/** A gate pier, square, as those the stamps run between: from `low` to `top`, a purple roof over it. */
const pier = (x: number, low: number, top: number, wide: number, deep: number): THREE.BufferGeometry[] => [
  box(wide + 0.5, 1.7 - low, deep + 0.5, [x, (1.7 + low) / 2, 0], 'stoneDark'), box(wide + 0.8, 0.42, deep + 0.8, [x, 1.9, 0], 'ivory'), box(wide, top - 1.9, deep, [x, (top + 1.9) / 2, 0], 'stone'),
  box(wide + 0.3, 0.42, deep + 0.3, [x, top - 1.9, 0], 'ivory'), box(wide + 0.7, 0.5, deep + 0.7, [x, top, 0], 'ivory'), pyramid(wide + 0.6, deep + 0.6, 1.5, top + 0.25, 'roof').translate(x, 0, 0), rivet(0.2, x, top + 1.8, 0),
];
/** Its edges cut at 45° where they are seen: a block `x` by `z`, `y` high from `from`. */
const bevelled = (x: number, y: number, z: number, from: number, ink: Ink, c = 0.14) => {
  const at = (k: number, up: number) => [[-x / 2 + k, -z / 2 + k], [x / 2 - k, -z / 2 + k], [x / 2 - k, z / 2 - k], [-x / 2 + k, z / 2 - k]].map(([a, b]) => new THREE.Vector3(a, from + up, b)), rings = [at(0, 0), at(0, y - c), at(c, y)], pos: number[] = [];
  for (let r = 1; r < 3; r++) for (let i = 0; i < 4; i++) {
    const [a, b, d, e] = [rings[r - 1][i], rings[r - 1][(i + 1) % 4], rings[r][(i + 1) % 4], rings[r][i]];
    for (const p of [a, d, b, a, e, d]) pos.push(p.x, p.y, p.z);
  }
  const t = rings[2];
  for (const p of [t[0], t[2], t[1], t[0], t[3], t[2]]) pos.push(p.x, p.y, p.z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return inked(g, ink);
};

/** A sliding floor: great turquoise flags in a stout cream kerb, all of it on one long corbel of stone that ends in the air. */
export function slab({ def }: Trap): THREE.Mesh | null {
  if (def.kind !== 'plate') return null;
  const { hx, hz } = def, kerb = 0.85, w = (hx - kerb) * 2, rows = [0, 0.15, 0.27, 0.44, 0.56, 0.72, 0.85, 1], splits = [[0.34], [], [0.7], [0.42], [], [0.62], [0.28]], all = [box(w, 0.4, (hz - kerb) * 2, [0, -0.3, 0], 'tileJoint')];
  // the kerb, higher than the flags by a step, in long blocks
  const N = 4, long = (hz * 2 - kerb * 2) / N;
  for (const x of [-1, 1]) for (let i = 0; i < N; i++) all.push(bevelled(kerb, 0.86, long - 0.05, -0.8, 'ivory').translate(x * (hx - kerb / 2), 0, -hz + kerb + (i + 0.5) * long));
  for (const z of [-1, 1]) for (const x of [-1, 1]) all.push(bevelled(hx - 0.03, 0.86, kerb, -0.8, 'ivory').translate((x * hx) / 2, 0, z * (hz - kerb / 2)));
  all.push(box(hx * 2 - 0.3, 0.7, hz * 2 - 0.3, [0, -0.5, 0], 'stoneDark')); // (behind the joints of the kerb)
  // flags of every length, the odd row a single one; each with its edge in the shade
  const deep = (hz - kerb) * 2;
  rows.slice(1).forEach((to, r) => {
    const from = rows[r], cuts = [0, ...splits[r], 1], z = -hz + kerb + ((from + to) / 2) * deep, l = (to - from) * deep - 0.13;
    for (let i = 1; i < cuts.length; i++) {
      const wide = w * (cuts[i] - cuts[i - 1]) - 0.13, x = -w / 2 + (w * (cuts[i] + cuts[i - 1])) / 2;
      all.push(box(wide, 0.1, l, [x, -0.075, z], 'tileDark'), box(wide - 0.2, 0.05, l - 0.2, [x, -0.022, z + 0.05], 'tile'));
    }
  });
  // the corbel: out from a narrow foot to the kerb, in one sweep; and across it, ribs
  const sweep = (k: number) => new THREE.Shape([[-0.96, 0], [0.96, 0], [0.93, -0.3], [0.8, -0.62], [0.6, -0.98], [0.48, -1.4], [0.45, -1.75], [-0.45, -1.75], [-0.48, -1.4], [-0.6, -0.98], [-0.8, -0.62], [-0.93, -0.3]].map(([x, y]) => new THREE.Vector2(x * hx * k, y * k)));
  all.push(inked(new THREE.ExtrudeGeometry(sweep(0.97), { depth: hz * 1.9, bevelEnabled: false }).translate(0, -0.78, -hz * 0.95), 'stoneDark'));
  for (const z of [-hz * 0.96, -hz * 0.35, hz * 0.35, hz * 0.96]) all.push(inked(new THREE.ExtrudeGeometry(sweep(1), { depth: 1.3, bevelEnabled: false }).translate(0, -0.78, z - 0.65), 'stone'), box(hx, 0.34, 1.6, [0, -2.62, z], 'ivory'));
  return mesh(all);
}

/** A row of gates, once a row (by the one in the middle): its beam from pier to pier, each at a side of the course, `side` m off its middle; and in each gate two leaves of planks. How open they are has to read from afar: ivory where they meet. */
export function gateway({ def, lat }: Trap, side: number): { body: THREE.Group; leaves: THREE.Object3D[] } | null {
  if (def.kind !== 'door') return null;
  const { half, tall } = def, body = new THREE.Group(), w = half - 0.06, H = tall - 0.12;
  if (!lat) {
    const all = [box(side * 2, 0.8, 1.15, [0, tall + 0.5, 0], 'wood'), box(side * 2, 0.2, 1.4, [0, tall + 0.98, 0], 'woodDark'), box(side * 2, 0.12, 1.19, [0, tall + 0.42, 0], 'woodDark')];
    for (const x of [-1, 1]) {
      all.push(...pier(x * side, -2.4, tall + 1.9, 2.7, 2.5));
      for (let post = half * 1.5; post < side - 2; post += half * 3) { // (over each post, the beam in a clasp of gold)
        all.push(box(1.5, 1.05, 1.36, [x * post, tall + 0.5, 0], 'gold'), ...[-0.45, 0.45].flatMap((k) => [-1, 1].map((z) => rivet(0.14, x * post + k, tall + 0.5, z * 0.7))));
        all.push(...banner(x * post, tall + 2.2, 0.5));
      }
    }
    body.add(mesh(all));
  }
  const leaves = [1, -1].map((k) => {
    const n = 4, stile = 0.36, plank = (w - stile * 1.5) / n, at = (x: number) => k * x, all: THREE.BufferGeometry[] = [box(w, H, 0.14, [at(w / 2 + 0.01), tall / 2, 0], 'redDark')];
    for (let i = 0; i < n; i++) all.push(box(plank - 0.08, H - 0.5, 0.26, [at(stile + (i + 0.5) * plank), tall / 2, 0], 'red'));
    // its frame of stone-white wood, stoutest where the leaves meet
    all.push(box(stile, H, 0.42, [at(stile / 2 + 0.01), tall / 2, 0], 'ivory'), box(stile / 2, H, 0.34, [at(w - stile / 4), tall / 2, 0], 'ivory'));
    for (const y of [0.24, tall - 0.24]) all.push(box(w, 0.36, 0.36, [at(w / 2), y, 0], 'ivory'));
    // two long hinges ending in a point, and a ring to pull it by
    for (const y of [tall * 0.22, tall * 0.78]) for (const z of [-1, 1]) {
      const strap = new THREE.Shape([[w - 0.1, -0.2], [0.95, -0.15], [0.72, -0.3], [0.45, 0], [0.72, 0.3], [0.95, 0.15], [w - 0.1, 0.2]].map(([a, b]) => new THREE.Vector2(k * a, b)));
      all.push(inked(new THREE.ExtrudeGeometry(strap, { depth: 0.09, bevelEnabled: false }).translate(0, y, z > 0 ? 0.13 : -0.22), 'gold'), ...[1.15, 1.6, 2.05].map((x) => rivet(0.09, at(x), y, z * 0.22)));
    }
    for (const z of [-1, 1]) all.push(inked(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 18).rotateX(Math.PI / 2).translate(at(0.78), tall * 0.5, z * 0.19), 'gold'), inked(new THREE.TorusGeometry(0.34, 0.075, 8, 24).translate(at(0.78), tall * 0.5 - 0.3, z * 0.3), 'gold'));
    const leaf = mesh(all);
    body.add(leaf);
    return leaf;
  });
  return { body, leaves };
}
/** A shield over a post. */
const banner = (x: number, y: number, z: number): THREE.BufferGeometry[] => {
  const cloth = (k: number) => new THREE.Shape([[-0.75, 0], [0.75, 0], [0.75, -0.9], [0, -1.6], [-0.75, -0.9]].map(([a, b]) => new THREE.Vector2(a * k, (b + 0.8) * k)));
  return [-1, 1].flatMap((s) => [inked(new THREE.ExtrudeGeometry(cloth(1), { depth: 0.2, bevelEnabled: false }).translate(x, y - 0.8, s * z - 0.1), 'gold'), inked(new THREE.ExtrudeGeometry(cloth(0.78), { depth: 0.26, bevelEnabled: false }).translate(x, y - 0.8, s * z - 0.13), 'roof')]);
};

/** A hammer: a red head, ivory on the faces that hit, on a wooden arm. */
export function hammer({ def }: Trap): THREE.Mesh | null {
  if (def.kind !== 'hammer') return null;
  const y = -HAMMER_ARM;
  const m = mesh([
    box(0.26, HAMMER_ARM, 0.26, [0, y / 2, 0], 'wood'), box(0.42, 0.5, 0.42, [0, y + 1.6, 0], 'gold'), box(0.62, 0.7, 0.62, [0, y + 1.05, 0], 'gold'),
    box(1.8, 1.7, 1.7, [0, y, 0], 'red'), ...[-1, 1].map((k) => box(0.42, 1.8, 1.8, [k * 1.09, y, 0], 'ivory')), ...[-1, 1].map((k) => box(0.2, 1.76, 1.76, [k * 0.6, y, 0], 'gold')),
  ]);
  m.geometry.scale(def.big ?? 1, def.big ?? 1, def.big ?? 1);
  return m;
}
/** What a hammer hangs from: a wooden frame round the course, closed under its floor, wide enough for the whole swing (`w` m to each side); `big` = × as big as usual, what hangs from it: its beams, nearly as much thicker. */
export function gallows(w: number, big = 1): THREE.Mesh {
  const k0 = 1 + (big - 1) * 0.6, top = hung(big), low = -1.2, at = (x: number, y: number, z: number, p: [number, number, number], ink: Ink) => box(x, y * k0, z * k0, p, ink);
  const all = [at(w * 2 + 1.8 * k0, 0.85, 0.95, [0, top + 0.1, 0], 'wood'), at(w * 2 + 2 * k0, 0.16, 1.15, [0, top + 0.1 + 0.48 * k0, 0], 'woodDark'), box(w * 2 + 0.8, 0.6, 0.8 * k0, [0, low, 0], 'woodDark')];
  for (const k of [-1, 1]) {
    all.push(box(0.85 * k0, top - low, 0.85 * k0, [k * w, (top + low) / 2, 0], 'wood'), at(1.5 * k0, 1.5, 1.5, [k * w, low + 0.45 * k0, 0], 'stoneDark'), at(1.7 * k0, 0.3, 1.7, [k * w, low + 1.3 * k0, 0], 'ivory'), at(1.02 * k0, 0.5, 1.02, [k * w, top - 0.75 * k0, 0], 'gold'), rivet(0.16 * k0, k * w, top + 0.1, -0.5 * k0));
    all.push(inked(new THREE.BoxGeometry(0.5 * k0, 2.6 * k0, 0.5 * k0).rotateZ(k * 0.785).translate(k * (w - 1.1 * k0), top - 1.15 * k0, 0), 'woodDark')); // (a brace in each corner)
  }
  all.push(inked(new THREE.CylinderGeometry(0.75 * k0, 0.75 * k0, 1.3 * k0, 20).rotateX(Math.PI / 2).translate(0, top, 0), 'ivory'), inked(new THREE.CylinderGeometry(0.32 * k0, 0.32 * k0, 1.5 * k0, 16).rotateX(Math.PI / 2).translate(0, top, 0), 'gold'));
  return mesh(all);
}

const FLOOR = { idle: new THREE.Color(0xd6a673), warn: new THREE.Color(0xe2472f), print: new THREE.Color(0xa8776c) };
/** A press, a giant stamp: a red pad of rubber under a wooden block, gold clamps and a turned handle. On the floor, where it falls: it reddens before, and keeps its print a moment. `side` = m from the middle of the course to its posts. */
export class Stamp {
  readonly block = new THREE.Group();
  readonly frame = new THREE.Group();
  private pad: THREE.Mesh;
  private body: THREE.Mesh;
  private zone: THREE.MeshLambertMaterial;
  private shadow: THREE.Mesh | null = null;
  private half: number;
  private hz: number;
  private smoke: Smoke;
  private trap: Trap;

  constructor(trap: Trap, half: number, hz: number, side: number, middle: number | null) {
    this.trap = trap;
    this.half = half;
    this.hz = hz;
    const { tall, high } = PRESS, pad = 0.95, wide = half > 5, k = wide ? 1.35 : 1, top = high + tall + 1;
    // the pad, its corners cut; it gives when it hits
    const c = 0.5, outline = (x: number, z: number) => new THREE.Shape([[c - x, -z], [x - c, -z], [x, c - z], [x, z - c], [x - c, z], [c - x, z], [-x, z - c], [-x, c - z]].map(([a, b]) => new THREE.Vector2(a, b)));
    const plate = (x: number, z: number, from: number, to: number, ink: Ink) => inked(new THREE.ExtrudeGeometry(outline(x, z), { depth: to - from, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, from, 0), ink);
    this.pad = mesh([plate(half, hz, 0, pad * 0.72, 'red'), plate(half - 0.25, hz - 0.25, pad * 0.72, pad, 'redDark')]);
    const handle = turn(([[1.5, 0], [1.5, 0.3], [0.8, 0.55], [0.68, 1], [1.15, 2.1], [1.25, 2.8], [0.95, 3.6], [0.6, 4.1], [0.52, 4.6], [0.52, 11]] as [number, number][]).map(([r, y]) => [r * k, tall + y]), 'sand', 28);
    const parts = [plate(half, hz, pad, tall - 0.35, 'wood'), plate(half - 0.3, hz - 0.3, tall - 0.35, tall, 'woodDark'), handle, turn(([[1.62, 0], [1.62, 0.42], [1.3, 0.62]] as [number, number][]).map(([r, y]) => [r * k, tall + y]), 'gold', 28), turn(([[0.62, 4.1], [0.86, 4.1], [0.86, 4.6], [0.62, 4.6]] as [number, number][]).map(([r, y]) => [r * k, tall + y]), 'gold', 28)];
    for (let i = 0; i < 8; i++) parts.push(rivet(0.15 * k, Math.cos((i / 8) * 2 * Math.PI) * 1.62 * k, tall + 0.22, Math.sin((i / 8) * 2 * Math.PI) * 1.62 * k));
    for (const x of wide ? [-0.62, 0.62] : [-0.72, 0.72]) for (const z of [-1, 1]) parts.push(box(0.6, tall - pad - 0.1, 0.2, [x * half, (tall + pad) / 2 - 0.1, z * hz], 'gold'), rivet(0.15, x * half, tall - 0.75, z * (hz + 0.1)), rivet(0.15, x * half, pad + 0.4, z * (hz + 0.1)));
    this.body = mesh(parts);
    this.block.add(this.pad, this.body);

    this.zone = toon(0xffffff, { shade: FORT.shade });
    const zone = new THREE.Mesh(new THREE.ShapeGeometry(outline(half, hz)).rotateX(-Math.PI / 2).translate(0, 0.045, 0), this.zone);
    zone.receiveShadow = true;
    this.frame.add(zone);
    if (trap.def.kind === 'press' && trap.def.tell) { // (its edge, so each can be told from the next; and its shadow, that fills it by the time it comes down)
      zone.scale.set(1 - 0.18 / half, 1, 1 - 0.18 / hz);
      this.shadow = new THREE.Mesh(zone.geometry, toon(FLOOR.warn.getHex(), { shade: FORT.shade }));
      this.shadow.position.y = 0.03;
      this.frame.add(this.shadow);
    }
    // the collar its handle runs through; and, once a row (`middle` = m to its left the course's middle is), stone piers and two beams, so it passes between
    const all = [-1, 1].flatMap((z) => [box(3, 1.3, 0.3, [0, top, z * 1.75], 'gold'), rivet(0.2, -1, top, z * 1.95), rivet(0.2, 1, top, z * 1.95)]);
    if (middle !== null) {
      for (const z of [-1, 1]) all.push(box(side * 2 + 2, 0.95, 0.8, [middle, top, z * 1.2], 'wood'), box(side * 2 + 2.2, 0.18, 1, [middle, top + 0.55, z * 1.2], 'woodDark'));
      for (const x of [middle - side, middle + side]) all.push(
        box(2.1, 5.5, 4.6, [x, 0.25, 0], 'stoneDark'), box(2.5, 0.5, 5, [x, 3.2, 0], 'ivory'), box(1.6, top - 4.2, 3.6, [x, (top + 2.6) / 2, 0], 'stone'), box(2.1, 0.55, 4.2, [x, top - 1.1, 0], 'ivory'),
        box(1.8, 2, 3.9, [x, top + 0.1, 0], 'stone'), box(2.4, 0.5, 4.5, [x, top + 1.3, 0], 'ivory'), pyramid(2.4, 4.5, 1.3, top + 1.55, 'roof').clone().translate(x, 0, 0),
      );
    }
    this.frame.add(mesh(all));
    const n = wide ? 26 : 14;
    this.smoke = new Smoke(Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) / n) * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a), m = Math.max(Math.abs(x), Math.abs(z));
      return { p: new THREE.Vector3((x / m) * half * 0.95, 0.25, (z / m) * hz * 0.95), go: new THREE.Vector3(x * 1.5, 0.5, z * 1.5), r: 0.38 + 0.16 * (i % 3) };
    }));
    this.frame.add(this.smoke.mesh);
  }
  update(time: number): void {
    const { warns } = this.trap.pressed(time), since = this.trap.stamped(time), give = 0.5 * Math.exp(-since * 9) * Math.cos(since * 22);
    this.pad.scale.set(1 + 0.05 * give, 1 - give, 1 + 0.05 * give);
    this.body.position.y = -0.95 * give;
    const d = this.trap.def, tell = d.kind === 'press' ? d.tell : 0;
    this.zone.color.copy(FLOOR.idle).lerp(FLOOR.print, Math.min(1, Math.max(0, 1.5 - since * 1.2))).lerp(FLOOR.warn, tell || since < PRESS.hold ? 0 : warns);
    if (this.shadow && tell && d.kind === 'press') {
      const k = Math.min(1, 1 - (d.period - PRESS.fall - since) / tell); // (since it last landed; full as it lets go)
      this.shadow.visible = k > 0;
      this.shadow.scale.set(Math.max(0.01, k) * (1 - 0.18 / this.half), 1, Math.max(0.01, k) * (1 - 0.18 / this.hz));
    }
    this.smoke.update(since);
  }
}

/** A cannon: a stout petrol barrel, ivory mouth and gold hoops, sunk in a round of stone; behind, the door you roll in by. */
export class Cannon {
  readonly body = new THREE.Group();
  private barrel = new THREE.Group();
  private smoke: Smoke;
  private flash = new THREE.Group();
  private hoop: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  /** One of radius `r` is this same one, bigger or smaller; turned `yaw`; on a tower, `up` = which way is up there, seen from it, and `deep` = m the tower goes down. */
  constructor(size: number, yaw = 0, tall?: { up: THREE.Vector3; deep: number }) {
    const { long, pitch, r } = BARREL, tilt = new THREE.Group(), all = [
      turn([[0, -1.62], [0.34, -1.55], [0.42, -1.3], [0.9, -1.12], [1.38, -0.62], [1.56, 0], [1.5, 0.6], [1.22, long - 0.7]], 'petrol', 32),
      turn([[1.2, long - 0.75], [1.5, long - 0.6], [1.62, long - 0.25], [1.5, long + 0.05], [1.05, long + 0.05], [1, long - 0.4]], 'ivory', 32), turn([[1.02, long - 0.45], [0.95, 0.8], [0, 0.8]], 'navy', 32),
      turn([[1.5, 0.35], [1.72, 0.4], [1.7, 0.95], [1.44, 1]], 'gold', 32), turn([[1.33, 2.15], [1.46, 2.2], [1.44, 2.5], [1.28, 2.55]], 'gold', 32),
    ];
    for (let i = 0; i < 10; i++) all.push(rivet(0.14, Math.cos((i / 10) * 2 * Math.PI) * 1.71, 0.68, Math.sin((i / 10) * 2 * Math.PI) * 1.71));
    this.barrel.add(mesh(all.map((g) => g.rotateX(Math.PI / 2))));
    tilt.add(this.barrel);
    tilt.position.y = 0.9;
    tilt.rotation.x = -pitch;
    // the round it is sunk in, no higher than you roll over: from anywhere on it, it takes you in
    const door = new THREE.Shape(), hole = new THREE.Path();
    door.moveTo(-1.35, 0), door.lineTo(-1.35, 1.05), door.absarc(0, 1.05, 1.35, Math.PI, 0, true), door.lineTo(1.35, 0);
    hole.moveTo(-0.92, 0.01), hole.lineTo(-0.92, 1.05), hole.absarc(0, 1.05, 0.92, Math.PI, 0, true), hole.lineTo(0.92, 0.01);
    const dark = new THREE.Shape(hole.getPoints(12));
    door.holes.push(hole);
    const base = [
      turn([[r + 0.2, 0], [r + 0.1, 0.16], [r - 0.4, 0.16], [r - 0.45, 0.05]], 'ivory', 40), turn([[r - 0.4, 0.06], [0, 0.06]], 'lavender', 40), turn([[1.95, 0.05], [1.85, 0.55], [1.5, 0.7], [0, 0.7]], 'stone', 32),
      inked(new THREE.ExtrudeGeometry(door, { depth: 0.7, bevelEnabled: false }).translate(0, 0.05, -2.05), 'ivory'), inked(new THREE.ExtrudeGeometry(dark, { depth: 0.3, bevelEnabled: false }).translate(0, 0.05, -1.8), 'navy'),
      ...[-1, 1].flatMap((k) => [box(0.5, 1.5, 1.5, [k * 1.75, 0.75, 0], 'stone'), box(0.66, 0.26, 1.7, [k * 1.75, 1.55, 0], 'ivory'), inked(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 18).rotateZ(Math.PI / 2).translate(k * 2.05, 1, 0), 'gold')]),
    ];
    if (tall) {
      // up there you don't roll in: you fall in, down a great funnel
      base.splice(3, 2, ...[turn([[1.1, 0], [1.3, 0.9], [2.5, 2.1], [2.75, 2.1], [2.75, 2.5], [2.45, 2.5]], 'ivory', 32), turn([[2.4, 2.45], [1.15, 1.1], [0, 0.7]], 'navy', 32), turn([[1.36, 0.7], [1.62, 0.75], [1.62, 1.1], [1.4, 1.15]], 'gold', 32)].map((g) => g.rotateX(-0.75).translate(0, 0.9, -1)));
      const { deep } = tall, on = mesh([turn([[2.6, -deep], [2.5, -4], [3.3, -1.6]], 'stone', 24), turn([[2.62, -5], [2.8, -4.9], [2.8, -4.3], [2.6, -4.2]], 'ivory', 24), turn([[3.25, -1.7], [3.6, -1.2], [3.6, 0.1], [0, 0.1]], 'ivory', 24)]);
      on.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tall.up);
      this.body.add(on);
    }
    const mouth = new THREE.Vector3(0, 0.9 + Math.sin(pitch) * long, Math.cos(pitch) * long);
    const go = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)), up = new THREE.Vector3(0, go.z, -go.y), round = (a: number, r: number) => new THREE.Vector3(Math.cos(a) * r, 0, 0).addScaledVector(up, Math.sin(a) * r);
    // a great ring of smoke bursting out of the mouth, dust thrown up all round its foot, and a trail left behind whoever flies out, round them and never in front
    this.smoke = new Smoke([
      ...Array.from({ length: 12 }, (_, i) => ({ p: mouth.clone().add(round((i / 12) * 2 * Math.PI, 1)), go: round((i / 12) * 2 * Math.PI, 2.4 + (i % 3) * 0.5).addScaledVector(go, 0.6 + (i % 2)), r: 0.42 + 0.2 * (i % 3) })),
      ...Array.from({ length: 14 }, (_, i) => ({ p: new THREE.Vector3(Math.cos((i / 14) * 2 * Math.PI) * 2.1, 0.4, Math.sin((i / 14) * 2 * Math.PI) * 2.1), go: new THREE.Vector3(Math.cos((i / 14) * 2 * Math.PI) * 2, 0.7, Math.sin((i / 14) * 2 * Math.PI) * 2), r: 0.3 + 0.14 * (i % 3), after: 0.04 })),
      ...Array.from({ length: 12 }, (_, i) => ({ p: mouth.clone().addScaledVector(go, 1.5 + i * 1.5).add(round(i * 2.4, 0.5)), go: round(i * 2.4, 0.9), r: 0.5 - i * 0.025, after: 0.05 + i * 0.045 })),
    ], 0.8);
    // the flash: a star with two rows of points, and a hoop of light that opens out
    const star = (r: number, n: number) => new THREE.Shape(Array.from({ length: n * 2 }, (_, i) => new THREE.Vector2(Math.cos((i / n) * Math.PI) * r * (i % 2 ? 0.5 : 1), Math.sin((i / n) * Math.PI) * r * (i % 2 ? 0.5 : 1)))), light = (g: THREE.BufferGeometry, color: number) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true }));
    this.flash.add(light(new THREE.ShapeGeometry(star(3, 9)), 0xf7a928), light(new THREE.ShapeGeometry(star(2, 9)).translate(0, 0, 0.06), 0xfff3c8), light(new THREE.ShapeGeometry(star(2, 9)).translate(0, 0, -0.06), 0xfff3c8));
    this.hoop = light(new THREE.RingGeometry(0.93, 1, 40), 0xffffff);
    for (const x of [this.flash, this.hoop]) x.position.copy(mouth), (x.rotation.x = -pitch), (x.visible = false), this.body.add(x);
    this.body.add(tilt, mesh(base), this.smoke.mesh);
    this.body.scale.setScalar(size / r);
    this.body.rotation.y = -yaw;
  }
  /** `since` = s since it fired: it kicks back, squat, and settles. */
  update(since: number): void {
    const k = Math.exp(-since * 5.5) * Math.cos(since * 20);
    this.barrel.scale.set(1 + 0.24 * k, 1 + 0.24 * k, 1 - 0.36 * k);
    this.barrel.position.z = -0.7 * k;
    this.smoke.update(since);
    const f = since / 0.16, h = since / 0.4;
    this.flash.visible = f < 1;
    this.flash.scale.setScalar(Math.max(0.01, Math.min(1, 0.5 + f * 2) * (1 - f ** 3)));
    this.hoop.visible = h < 1;
    this.hoop.scale.setScalar(1.4 + 5 * (1 - (1 - h) ** 3));
    this.hoop.material.opacity = Math.max(0, 1 - h);
  }
}

const LOOSE = { each: 46, ahead: 3.4, behind: 2.2 }; // stones rolling along with each crest, m before and after it
/** A floor that heaves: the same sandstone as the rest of the fortress, in great blocks fitted close. A wave lifts them row by row, their sides lavender as the walls, their tops the creamier the higher they stand; loose stones hop along before it. */
export class Tiles {
  readonly group = new THREE.Group();
  private blocks: THREE.InstancedMesh;
  private loose: THREE.InstancedMesh;
  private spots: { x: number; z: number; w: number; tone: THREE.Color }[] = [];
  private trap: Trap;
  private high: number;
  private half: number;
  private hz: number;
  private cream = new THREE.Color(INK.lip);

  constructor(trap: Trap, race: Race, hz: number, high: number) {
    this.half = race.track.samples[trap.s].half - 0.6;
    this.trap = trap;
    this.high = high;
    this.hz = hz;
    const { half } = this, sand = [FORT.floor, FORT.floorDark, 0xf5d2a0].map((x) => new THREE.Color(x));
    for (let r = 0; r < (hz * 2) / TILE; r++) {
      // four or five of them, no joint in line with the row before
      const n = r % 2 ? 4 : 5, cuts = Array.from({ length: n + 1 }, (_, i) => (i && i < n ? (i + 0.5 * (luck(r * 7.3 + i) - 0.5)) / n : i / n) * half * 2 - half);
      for (let i = 0; i < n; i++) this.spots.push({ x: (cuts[i] + cuts[i + 1]) / 2, z: (r + 0.5) * TILE - hz, w: cuts[i + 1] - cuts[i], tone: sand[Math.floor(luck(r * 3.1 + i * 1.7) * 3)] });
    }
    const box = new THREE.BoxGeometry(1, 2, TILE - 0.02).translate(0, -0.96, 0);
    box.setAttribute('aOn', new THREE.InstancedBufferAttribute(new Float32Array(this.spots.flatMap(({ w }, i) => [w, luck(i * 5.7), 0, 0])), 4));
    this.blocks = new THREE.InstancedMesh(box, toon(0xffffff, { shade: FORT.shade, vary: 'vec4 vOn; float vTall;', vertex: 'vOn = vec4(position.x * aOn.x, position.y, position.z, aOn.y); vTall = aOn.x;', paint: `
      if (vOn.y < 0.035) { tone = mix(${glsl(FORT.wall)}, ${glsl(FORT.wallDark)}, cut(0.5, -vOn.y)); unshaded = 1.0; } // (its side, as the walls: how high it stands reads from afar)
      else {
        float side = min(vTall * 0.5 - abs(vOn.x), ${(TILE / 2 - 0.01).toFixed(2)} - abs(vOn.z)), worn = 0.05 + 0.07 * noise(vOn.xz * 1.3 + vOn.w * 40.0);
        tone = mix(tone, tone * vec3(1.05, 1.04, 1.02), (1.0 - cut(worn + 0.16, side)) * (1.0 - far)); // (a worn edge that catches the light)
        tone = mix(tone, ${glsl(FORT.floorLine)}, (1.0 - cut(worn, side)) * (1.0 - far * 0.6));
      }` }), this.spots.length);
    this.blocks.castShadow = this.blocks.receiveShadow = true;
    this.spots.forEach(({ tone }, i) => this.blocks.setColorAt(i, tone));
    const crests = Math.ceil((hz * 2) / 40) + 2, grey = [0xf6dcb4, 0xd9ad7c, 0xb3a5c4].map((x) => new THREE.Color(x));
    this.loose = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), toon(0xffffff, { shade: FORT.shade }), crests * LOOSE.each);
    for (let i = 0; i < this.loose.count; i++) this.loose.setColorAt(i, grey[Math.floor(luck(i * 2.3) * 3)]);
    this.loose.castShadow = true;
    this.blocks.frustumCulled = this.loose.frustumCulled = false;
    this.group.add(this.blocks, this.loose);
  }
  update(time: number): void {
    const { trap, hz, half } = this, m = new THREE.Matrix4(), c = new THREE.Color(), at = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3(), axis = new THREE.Vector3(1, 0.3, 0.2).normalize();
    this.spots.forEach(({ x, z, w, tone }, i) => {
      const up = trap.swell(z, time);
      this.blocks.setMatrixAt(i, m.makeScale(w, 1, 1).setPosition(x, up, z));
      this.blocks.setColorAt(i, c.copy(tone).lerp(this.cream, Math.min(1, (up / this.high) * 1.4)));
    });
    // each crest, with its own stones: they keep to it as it comes
    let k = 0;
    for (let x = -hz; k < this.loose.count / LOOSE.each; k++) {
      const crest = trap.crest(x + 0.01, time)!, z = x + 0.01 + crest.ahead;
      for (let i = 0; i < LOOSE.each; i++) {
        const l = (n: number) => luck(crest.n * 13.7 + i * 1.9 + n), off = l(1) ** 1.6 * (LOOSE.ahead + LOOSE.behind) - LOOSE.ahead, on = z + off, r = 0.12 + 0.3 * l(2) ** 2, up = trap.swell(on, time), hop = Math.abs(Math.sin(time * (7 + 4 * l(3)) + l(4) * 9)) * (0.25 + 0.8 * l(5)) * (up / this.high + 0.25);
        const gone = z > hz - 6 || Math.abs(on) > hz - 2 || up < 0.05 ? 0 : 1;
        this.loose.setMatrixAt(k * LOOSE.each + i, m.compose(at.set((l(0) * 2 - 1) * (half - 0.4), up + r * 0.6 + hop, on), q.setFromAxisAngle(axis, -time * (6 + 5 * l(6)) - i), size.setScalar(r * gone)));
      }
      x = z;
    }
    this.blocks.instanceMatrix.needsUpdate = this.loose.instanceMatrix.needsUpdate = this.blocks.instanceColor!.needsUpdate = true;
  }
}

/** An arch that paints, one half of a double gate: its colour, on feet of stone under a stout cream lintel, with a curtain of light to go through; and on the outside, `side` m off the middle of the course, a pier as the gates'. */
export function paintArch({ def, lat }: Trap, side: number): THREE.Group | null {
  if (def.kind !== 'paint') return null;
  const g = new THREE.Group(), color = PAINTS[def.color], { half, high } = def, w = half - 0.55, out = -Math.sign(lat), tone = new THREE.Color(color), pale = tone.clone().lerp(new THREE.Color(0xffffff), 0.28).getHex(), deep = tone.clone().multiplyScalar(0.62).getHex();
  const block = (x: number, y: number, z: number, at: [number, number, number]) => new THREE.BoxGeometry(x, y, z).translate(...at);
  const key = (k: number, z: number) => new THREE.ExtrudeGeometry(new THREE.Shape([[-0.75, -1.5], [0.75, -1.5], [1.25, 1.15], [-1.25, 1.15]].map(([x, y]) => new THREE.Vector2(x * k, y * k))), { depth: z, bevelEnabled: false }).translate(0, high + 1.35, -z / 2);
  // (three tones of it: its body, a paler panel let into each post, a dark line under the lintel)
  const paint = (parts: THREE.BufferGeometry[], c: number) => {
    const m = new THREE.Mesh(mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q))), toon(c, { shade: [0.88, 0.84, 0.9], crisp: true }));
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  };
  paint([...[-w, w].map((x) => block(1.05, high, 1.7, [x, high / 2, 0])), block(half * 2 - 0.05, 0.95, 1.7, [0, high + 0.02, 0]), key(1, 2.6)], color);
  paint([...[-w, w].map((x) => block(0.55, high - 2.6, 1.82, [x, high / 2 + 0.35, 0])), key(0.68, 2.76)], pale);
  paint([...[-w, w].map((x) => block(0.12, high - 0.45, 1.5, [x - Math.sign(x) * 0.56, high / 2, 0])), block(w * 2 - 1, 0.14, 1.5, [0, high - 0.5, 0])], deep);
  const mid = out * (side / 2 - half), all = [ // (its lintel goes on to the pier)
    box(side, 1.15, 2.1, [mid, high + 1.05, 0], 'ivory'), box(side + 0.1, 0.3, 2.5, [mid, high + 1.76, 0], 'stone'), box(side, 0.16, 2.2, [mid, high + 0.52, 0], 'stoneDark'),
    ...[-w, w].flatMap((x) => [box(1.5, 0.5, 2.2, [x, 0.24, 0], 'stoneDark'), box(1.3, 0.42, 2, [x, 0.68, 0], 'ivory')]), ...pier(out * (side - Math.abs(lat)), -2.4, high + 2.9, 2.5, 2.8),
  ];
  g.add(mesh(all));
  // light, brightest at its rim, with two glints across it
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 - 1.05, high - 0.45), new THREE.ShaderMaterial({
    uniforms: { uColor: { value: tone } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; varying vec2 vAt; ${TOOLS}
      void main() {
        vec2 off = vec2(${(w - 0.525).toFixed(3)}, ${((high - 0.45) / 2).toFixed(3)}) - abs(vAt); float x = vAt.x + vAt.y * 0.6;
        float glint = cut(-2.4, x) - cut(-1.3, x) + cut(-0.8, x) - cut(-0.45, x);
        gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.5 * glint), 0.26 + 0.12 * glint + 0.3 * (1.0 - cut(0.22, min(off.x, off.y))));
        #include <colorspace_fragment>
      }`,
  }));
  veil.position.y = (high - 0.45) / 2;
  g.add(veil);
  return g;
}

/** The boosts of a colour: plain panels let into the floor. Yours shine; the rest stay dull. vOn = lat and metre from its start, half its width, how long. */
export const MOSAIC = `
  float grey = dot(tone, vec3(0.3, 0.5, 0.2));
  tone = mix(mix(tone, vec3(grey), 0.3) * 0.85, min(vec3(1.0), tone * 1.12 + 0.03), uLit);
  unshaded = uLit;`;

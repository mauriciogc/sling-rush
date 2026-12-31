// The siege (El Asedio): cannons on bastions along the ramparts, the balls they fire ahead of you, and the wall at the end, blown open by the greatest of them.
// Not to be taken for the cannons you roll into (petrol, ivory mouth, sunk in the floor): these are dark iron with a red mouth, always up on the walls.
// On the floor, where a ball will fall: a red ring as wide as it hits, and in it its shadow, growing. Small = you still get by under it; full = go round. Down, it stays, half buried, the ground heaved up round it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Ball, Race } from '../sim/race.ts';
import { onTrack } from '../sim/track.ts';
import { SALVO, type Shell, type Trap } from '../sim/traps.ts';
import { qBasis, scale, type V3 } from '../sim/vec.ts';
import { tower, turn } from './fort.ts';
import { shot } from './machines.ts';
import { luck } from './place.ts';
import { box, mesh } from './siege.ts';
import { inked, painted } from './speed.ts';
import { FORT, INK, toon } from './toon.ts';

const SEEN = { back: 40, ahead: 330 }; // m: rows further than this aren't moved
const TRAIL = 6, SMOKE = 7, CLOUD = 9;
const BLOW = { warns: 1.3, cloud: 0.7, scorch: 1.8 }; // s a ball throbs before it blows up, its cloud lasts, and the mark on the floor
const v3 = (p: V3) => new THREE.Vector3(p.x, p.y, p.z);
const UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(0, 0, 1);

/** Many of the same thing, as many as there happen to be this frame. */
class Lot {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private m = new THREE.Matrix4();
  private size = new THREE.Vector3();
  private none = new THREE.Quaternion();
  constructor(g: THREE.BufferGeometry, mat: THREE.Material, most: number, casts = false) {
    this.mesh = new THREE.InstancedMesh(g, mat, most);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = casts;
    this.mesh.count = 0;
  }
  put(p: THREE.Vector3, r: number, q = this.none, x = r, y = r, z = r): void {
    if (r <= 0.001 || this.n >= this.mesh.instanceMatrix.count) return;
    this.mesh.setMatrixAt(this.n++, this.m.compose(p, q, this.size.set(x, y, z)));
  }
  done(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.n = 0;
  }
}

/** A cannon, its mouth toward +z, turning about 0: short, fat, dark iron, its mouth red. */
const barrel = (): THREE.BufferGeometry => mergeGeometries([
  turn([[0, -1.75], [0.4, -1.68], [0.46, -1.4], [1.05, -1.2], [1.42, -0.6], [1.5, 0.1], [1.3, 1.9]], 'iron', 24), turn([[1.28, 1.8], [1.6, 1.95], [1.78, 2.4], [1.7, 2.8], [1.15, 2.8], [1.08, 2.3]], 'red', 24), turn([[1.1, 2.35], [1, 1.2], [0, 1.2]], 'navy', 24),
  turn([[1.46, -0.35], [1.66, -0.3], [1.64, 0.2], [1.44, 0.25]], 'gold', 24), turn([[1.36, 1.05], [1.52, 1.1], [1.48, 1.4], [1.32, 1.45]], 'gold', 24),
].map((g) => g.rotateX(Math.PI / 2)));
/** What it stands on: a round bastion that goes down past the wall, battlements, and two cheeks of wood to hold it. */
const bastion = (): THREE.BufferGeometry[] => [
  turn([[2.2, -52], [3, -40], [3, -4.6]], 'stone', 20), turn([[3, -5], [3.7, -3.6], [3.7, -2.5], [0, -2.5]], 'ivory', 20), turn([[3.03, -9.6], [3.2, -9.5], [3.2, -8.9], [3.03, -8.8]], 'stoneDark', 20),
  ...Array.from({ length: 9 }, (_, i) => box(1.3, 0.9, 0.7, [0, -2.1, 3.25], 'ivory').rotateY((i / 9) * 2 * Math.PI)),
  ...[-1, 1].flatMap((k) => [box(0.5, 2.7, 2.6, [k * 1.8, -1.2, 0], 'wood'), inked(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 16).rotateZ(Math.PI / 2).translate(k * 2.15, 0, 0), 'gold')]),
];
/** Dust running out along the floor, one ring in lumps. Radius 1. */
const wave = (): THREE.BufferGeometry => {
  const g = new THREE.TorusGeometry(1, 0.14, 8, 44).rotateX(-Math.PI / 2), at = g.attributes.position;
  for (let i = 0; i < at.count; i++) { const a = Math.atan2(at.getZ(i), at.getX(i)), fat = 0.55 + 0.6 * Math.abs(Math.sin(a * 5.5)), r = Math.hypot(at.getX(i), at.getZ(i)), to = 1 + (r - 1) * fat; at.setXYZ(i, Math.cos(a) * to, at.getY(i) * fat, Math.sin(a) * to); }
  g.computeVertexNormals();
  return g;
};
/** The ground heaved up round a ball: one ragged ring. For a ball of radius 1. */
const mound = (): THREE.BufferGeometry => {
  const N = 18, at: number[] = [], ring = (i: number, r: number, y: number) => [Math.cos((i / N) * 2 * Math.PI) * r, y, Math.sin((i / N) * 2 * Math.PI) * r];
  const rows = (i: number) => { const l = luck((i % N) * 3.7); return [ring(i, 1.3 + 0.22 * l, 0), ring(i, 1.06, 0.2 + 0.2 * luck((i % N) * 5.3 + 1)), ring(i, 0.86, 0)]; };
  for (let i = 0; i < N; i++) {
    const a = rows(i), b = rows(i + 1);
    for (const k of [0, 1]) at.push(...a[k], ...a[k + 1], ...b[k], ...b[k], ...a[k + 1], ...b[k + 1]);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
};
/** The hole, and cracks running out from it along the floor. */
const cracks = (): THREE.BufferGeometry => {
  const N = 9, hole = new THREE.Shape(), p = (a: number, r: number) => [Math.cos(a) * r, Math.sin(a) * r] as const;
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.6 * luck(i * 2.3)) / N) * 2 * Math.PI, far = 1.6 + 0.65 * luck(i * 4.1);
    if (i) hole.lineTo(...p(a - 0.09, 1.02));
    else hole.moveTo(...p(a - 0.09, 1.02));
    hole.lineTo(...p(a + 0.05, far)), hole.lineTo(...p(a + 0.09, 1.02));
  }
  return new THREE.ShapeGeometry(hole).rotateX(-Math.PI / 2);
};

interface Gun { row: Trap; side: number; j: number; at: THREE.Vector3; aim: THREE.Quaternion }

/** A section's cannons and all that comes out of them. */
export class Battery {
  readonly group = new THREE.Group();
  private race: Race;
  private rows: Trap[];
  private guns: Gun[] = [];
  private barrels: Lot;
  private balls: Lot;
  private shades: Lot;
  private rings: Lot;
  private puffs: Lot;
  private dust: Lot;
  private mounds: Lot;
  private cracks: Lot;
  private flashes: Lot;
  private hot: Lot;
  private fire: Lot;
  private breach: Breach | null = null;
  private laid = new Map<Trap, THREE.Quaternion>(); // how the floor lies at each row

  constructor(race: Race, s0: number, s1: number) {
    const mine = race.traps.filter((t) => t.s >= s0 && t.s < s1), cloth = painted(FORT.shade, true), wall = mine.find((t) => t.def.kind === 'breach');
    this.race = race;
    this.rows = mine.filter((t) => t.def.kind === 'salvo');
    for (const row of this.rows) {
      const f = race.track.samples[row.s];
      this.laid.set(row, new THREE.Quaternion().copy(qBasis(scale(f.right, -1), f.up, f.fwd)));
      const seen = new Set<string>();
      if (row.def.kind === 'salvo') for (let n = 0; n < row.def.shots.length; n++) for (const x of row.shells(0, n)) {
        const { side, j } = row.gunner(x);
        if (seen.has(`${side}/${j}`)) continue;
        seen.add(`${side}/${j}`);
        this.guns.push({ row, side, j, at: v3(row.gun(side, j)), aim: this.aims(row, x) });
      }
    }
    if (this.guns.length) this.group.add(mesh(this.guns.flatMap(({ at, aim }) => {
      const to = AHEAD.clone().applyQuaternion(aim), m = new THREE.Matrix4().makeRotationY(Math.atan2(to.x, to.z)).setPosition(at);
      return bastion().map((g) => g.applyMatrix4(m));
    })));
    const many = this.rows.length * 5 * 2, flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    const disc = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
    this.barrels = new Lot(barrel(), cloth, this.guns.length, true);
    this.balls = new Lot(shot('red', 'iron'), cloth, many, true);
    this.shades = new Lot(disc(new THREE.CircleGeometry(1, 32)), flat(0x2a1838, 0.66), many * 2);
    this.rings = new Lot(disc(new THREE.RingGeometry(0.88, 1, 40)), flat(INK.trap, 0.95), many);
    this.puffs = new Lot(new THREE.IcosahedronGeometry(1, 2), toon(0xffffff, { shade: [0.84, 0.82, 0.93] }), many * (TRAIL + CLOUD));
    this.dust = new Lot(wave(), toon(0xfbe8c8, { shade: FORT.shade }), many);
    this.mounds = new Lot(mound(), toon(0xd9a873, { shade: FORT.shade }), many);
    this.cracks = new Lot(cracks(), flat(0x5a3550, 0.75), many);
    this.hot = new Lot(shot('ivory', 'iron'), cloth, many, true);
    this.fire = new Lot(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: 0xffb03b }), many * CLOUD);
    this.flashes = new Lot(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshBasicMaterial({ color: 0xffe08a }), many * 2);
    this.group.add(...this.lots().map((x) => x.mesh));
    if (wall) this.group.add((this.breach = new Breach(race, wall.s)).group);
  }
  private lots(): Lot[] {
    return [this.barrels, this.balls, this.shades, this.rings, this.puffs, this.dust, this.mounds, this.cracks, this.flashes, this.hot, this.fire];
  }
  /** Which way a cannon points to send that ball where it goes. */
  private aims(row: Trap, x: Shell): THREE.Quaternion {
    const a = v3(row.shell({ ...x, k: 0 })), b = v3(row.shell({ ...x, k: 0.02 }));
    const z = b.sub(a).normalize(), side = UP.clone().cross(z).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, z.clone().cross(side), z));
  }

  /** One blows up, `t` s ago: a flash, fire, and round clouds that swell at once, hide it whole and shrink away; a ring of dust, and a burnt mark. No pieces. */
  private blast(on: THREE.Vector3, lies: THREE.Quaternion, r: number, t: number, id: number): void {
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), right = new THREE.Vector3(1, 0, 0).applyQuaternion(lies), up = UP.clone().applyQuaternion(lies), fwd = AHEAD.clone().applyQuaternion(lies);
    if (t < BLOW.scorch) this.cracks.put(on, r * (1.1 - 0.1 * Math.min(1, t / 0.2)) * Math.min(1, (BLOW.scorch - t) / 0.7), q.setFromAxisAngle(UP, id).premultiply(lies));
    if (t < 0.07) this.flashes.put(p.copy(on).addScaledVector(up, r * 0.7), r * 1.5);
    if (t < 0.4) {
      const k = t / 0.4, out = r * (1.2 + 1.4 * (1 - (1 - k) ** 3));
      this.dust.put(on, out, q.setFromAxisAngle(UP, id).premultiply(lies), out, r * 1.3 * (1 - k * k), out);
    }
    if (t >= BLOW.cloud) return;
    const grown = 1 - (1 - Math.min(1, t / 0.18)) ** 3;
    for (let i = 0; i < CLOUD; i++) {
      // one great lump in the middle, and others stuck to it all round, uneven, drawn back into it as it goes
      const l = luck(id + i * 3.1), a = id + i * 2.4, k = Math.max(0, (t - 0.22) / (BLOW.cloud - 0.22)), left = 1 - k * k * k, mid = i === 0;
      const out = mid ? 0 : r * (0.75 + 0.45 * l) * grown * (1 - 0.95 * k * k), high = r * (0.75 + (mid ? 0 : (1.1 * luck(id + i * 5.7) - 0.5) * (1 - 0.95 * k * k))) * grown + 1.8 * t, big = r * (mid ? 1.15 : 0.55 + 0.35 * luck(id + i * 1.7)) * grown * left;
      p.copy(on).addScaledVector(right, Math.cos(a) * out).addScaledVector(fwd, Math.sin(a) * out).addScaledVector(up, high);
      // (fire first; it turns to smoke lump by lump)
      if (t < 0.12 + 0.14 * l) this.fire.put(p, big);
      else this.puffs.put(p, big);
    }
  }
  /** `me` = the player. */
  update(time: number, balls: Ball[], further: number): void {
    const { race } = this, [me] = balls, p = new THREE.Vector3(), q = new THREE.Quaternion(), S = race.track.samples;
    for (const g of this.guns) {
      if (g.row.s < me.s - SEEN.back * 2 || g.row.s > me.s + SEEN.ahead) continue;
      // it fires, kicks back, and once its ball is down it turns, slowly, to where the next one goes
      const mine = (later: number) => g.row.shells(time, later).find((x) => { const w = g.row.gunner(x); return w.side === g.side && w.j === g.j; });
      const now = mine(0), next = mine(1), since = now ? now.since + SALVO.fly : 9, turned = Math.max(0, Math.min(1, ((g.row.shells(time)[0]?.since ?? 0) - 0.3) / 0.8));
      const to = turned > 0 && next ? this.aims(g.row, next) : now ? this.aims(g.row, now) : null;
      if (to) g.aim.slerp(to, now && since < 0.05 ? 1 : 0.12);
      const back = 1.3 * Math.exp(-since * 5) * Math.cos(Math.min(since * 9, Math.PI / 2)), on = AHEAD.clone().applyQuaternion(g.aim), fat = 1 + 0.12 * back;
      this.barrels.put(p.copy(g.at).addScaledVector(on, -back), 1, g.aim, fat, fat, 1 - 0.16 * back);
      if (since > 0.8) continue;
      const mouth = g.at.clone().addScaledVector(on, 3);
      if (since < 0.13) this.flashes.put(mouth, 3 * (1 - since / 0.16), q.setFromAxisAngle(on, g.row.s));
      for (let i = 0; i < SMOKE; i++) {
        const k = since / 0.8, a = i * 2.4 + g.row.s, out = 1 - (1 - k) ** 3, side = new THREE.Vector3(Math.cos(a), Math.sin(a), 0).applyQuaternion(g.aim);
        this.puffs.put(p.copy(mouth).addScaledVector(side, out * 2.2).addScaledVector(on, out * (1 + (i % 3) * 1.3)), (0.7 + 0.35 * (i % 3)) * Math.min(1, 0.4 + k * 6) * (1 - k ** 3));
      }
    }
    for (const row of this.rows) {
      const d = row.def, gone = me.s - row.s;
      if (d.kind !== 'salvo' || gone > SEEN.back || -gone > SEEN.ahead) continue;
      const f = S[row.s], lies = this.laid.get(row)!, up = v3(f.up), right = v3(f.right);
      for (const x of row.about(time)) {
        const id = row.s * 1.7 + x.i * 5.3 + x.n * 0.77, on = v3(onTrack(f, x.lat, 0.13)), sunk = row.sunk(x, time), hides = gone > d.r && gone < 15 + further && Math.abs(me.lat - x.lat) < d.r + 1.5; // (just behind the player it would come between them and the camera)
        const hole = Math.max(0, Math.min(1, x.since / 0.09)) * (1 - sunk), blown = row.blown(x);
        if (sunk >= 1) continue;
        if (blown >= 0) {
          if (!hides) this.blast(on, lies, d.r, blown, id);
          continue;
        }
        if (!hides) {
          // it digs in, too deep at first, and settles; run into, it shakes; under a giant, it goes down into the floor, whole; and before it blows up it throbs, faster and faster
          const at = v3(row.shell(x)), deep = x.since >= 0 ? 0.45 * Math.exp(-x.since * 7) * Math.cos(x.since * 21) : 0, hit = row.hit(x, time), hurt = hit < 0.5 ? 0.3 * Math.exp(-hit * 8) * Math.sin(hit * 55) : 0;
          const k = Math.max(0, 1 + blown / BLOW.warns), beat = Math.sin(2 * Math.PI * (1.5 * k + 3.5 * k * k)), fat = d.r * (1 + 0.14 * k * k + 0.05 * k * beat);
          (k > 0 && beat > 0.25 ? this.hot : this.balls).put(at.addScaledVector(up, -d.r * (deep + 1.6 * sunk ** 2)).addScaledVector(right, hurt), fat, q.setFromAxisAngle(p.set(1, 0.4, luck(id) - 0.5).normalize(), id + Math.min(x.since, 0) * 7));
          if (x.k < 1) {
            for (let i = 1; i <= TRAIL; i++) if (x.k > i * 0.035) this.puffs.put(v3(row.shell({ ...x, k: x.k - i * 0.035 })), d.r * 0.42 * (1 - i / (TRAIL + 1.5)));
            this.shades.put(on, d.r * (0.16 + 0.84 * x.k ** 1.3), lies);
            this.rings.put(p.copy(on).addScaledVector(up, 0.03), d.r + 0.45, lies);
          }
        }
        // the hole it makes: the ground heaved up round it, and cracks
        if (hole && !hides) {
          this.cracks.put(on, d.r * hole, q.setFromAxisAngle(UP, id).premultiply(lies));
          this.mounds.put(p.copy(on).addScaledVector(up, -0.13), d.r, q, d.r * hole, d.r * hole * (x.since < 0.25 ? 1 + 0.9 * Math.sin((x.since / 0.25) * Math.PI) : 1), d.r * hole);
        }
        // dust as it lands, low, along the floor
        if (x.since >= 0 && x.since < 0.45) {
          const k = x.since / 0.45, out = d.r * (1.15 + 0.75 * (1 - (1 - k) ** 3)), high = d.r * 1.5 * (1 - k ** 2);
          this.dust.put(on, out, q.setFromAxisAngle(UP, id).premultiply(lies), out, high, out);
        }
      }
    }
    for (const x of this.lots()) x.done();
    this.breach?.update(time, balls);
  }
}

const WALL = { high: 13.6, rows: 6, cols: 9, thick: 2.6, sees: 112, flies: 0.5, gun: 52 }; // m; the first to come so near sets it off; s its ball flies; m before the wall the great cannon stands
const FALLS = 1.5; // s its blocks take to be gone, off to the sides and down
/** The wall that shuts the way, two towers, and the great cannon that blows it open ahead of whoever comes first. */
class Breach {
  readonly group = new THREE.Group();
  private blocks: THREE.InstancedMesh;
  private spots: { p: THREE.Vector3; size: THREE.Vector3; go: THREE.Vector3; axis: THREE.Vector3; spin: number }[] = [];
  private q: THREE.Quaternion;
  private s: number;
  private fired = -1; // when; -1 = not yet
  private gun = new THREE.Group();
  private ball: THREE.Mesh;
  private from: THREE.Vector3;
  private to: THREE.Vector3;
  private clouds: Lot;
  private drawn = NaN;

  constructor(race: Race, s: number) {
    const S = race.track.samples, f = S[s], w = f.half + 0.6, tall = WALL.high / WALL.rows, long = (w * 2) / WALL.cols, left = v3(scale(f.right, -1)), flat = new THREE.Vector3().crossVectors(left, UP).normalize(), at = (x: number, y: number, z = 0) => v3(f.p).addScaledVector(left, x).addScaledVector(UP, y).addScaledVector(flat, z);
    this.s = s;
    this.q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(left, UP, flat));
    const tones = [0xf3dcc0, 0xe2c6b4, 0xf9e3c4].map((x) => new THREE.Color(x)), color: THREE.Color[] = [];
    const add = (x: number, y: number, size: THREE.Vector3, tone: THREE.Color) => {
      const id = this.spots.length * 1.31 + 3, away = new THREE.Vector2(x / w, (y - 5) / 7);
      this.spots.push({ p: at(x, y), size, axis: new THREE.Vector3(luck(id) - 0.5, luck(id + 1) - 0.5, luck(id + 2) - 0.5).normalize(), spin: 3 + 7 * luck(id + 3), go: new THREE.Vector3().addScaledVector(left, Math.sign(away.x || 1) * (12 + 12 * luck(id + 4)) + away.x * 14).addScaledVector(UP, 2 + away.y * 4 + 4 * luck(id + 5)).addScaledVector(flat, 8 + 12 * luck(id + 6)) });
      color.push(tone);
    };
    for (let r = 0; r < WALL.rows; r++) {
      const n = WALL.cols + (r % 2), one = (w * 2) / n;
      for (let c = 0; c < n; c++) add((c + 0.5) * one - w, (r + 0.5) * tall, new THREE.Vector3(one - 0.1, tall - 0.1, WALL.thick), tones[Math.floor(luck(r * 7.1 + c * 3.3) * 3)]);
    }
    const lip = new THREE.Color(INK.lip);
    for (let c = 0; c < WALL.cols; c++) add((c + 0.5) * long - w, WALL.high + 0.35, new THREE.Vector3(long - 0.05, 0.7, WALL.thick + 0.7), lip), add((c + 0.5) * long - w, WALL.high + 1.35, new THREE.Vector3(long * 0.55, 1.4, WALL.thick), lip);
    this.blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), toon(0xffffff, { shade: FORT.shade, crisp: true }), this.spots.length);
    color.forEach((c, i) => this.blocks.setColorAt(i, c));
    this.blocks.castShadow = this.blocks.receiveShadow = true;
    this.blocks.frustumCulled = false;
    // what is left standing: a ragged stump at each side, and the towers
    const still: THREE.BufferGeometry[] = [], stand = (g: THREE.BufferGeometry[], p: THREE.Vector3) => still.push(...g.map((x) => x.applyQuaternion(this.q).translate(p.x, p.y, p.z)));
    for (const k of [-1, 1]) {
      [9.6, 6.8].forEach((h, i) => stand([box(1.3, h + 6, WALL.thick + 0.3, [0, h / 2 - 3, 0], i ? 'stoneDark' : 'stone')], at(k * (w + 2.4 - i * 1.2), 0)));
      stand(tower(4.4, 50), at(k * (w + 6.6), -31));
    }
    // the great cannon, on the outer side of the bend before it
    const g = S[s - WALL.gun], side = -1;
    this.from = v3(g.p).addScaledVector(v3(g.right), side * (g.half + 15)).addScaledVector(UP, 9);
    this.to = at(0, 5.5);
    const to = this.to.clone().sub(this.from), low = new THREE.Matrix4().makeRotationY(Math.atan2(to.x, to.z)).scale(new THREE.Vector3(2.5, 2.5, 2.5)).setPosition(this.from);
    still.push(...bastion().map((x) => x.applyMatrix4(low)));
    const cloth = painted(FORT.shade, true), tube = new THREE.Mesh(barrel(), cloth);
    tube.castShadow = true;
    this.gun.add(tube);
    this.gun.position.copy(this.from);
    this.gun.scale.setScalar(2.5);
    this.gun.lookAt(this.to);
    this.ball = new THREE.Mesh(shot('red', 'iron'), cloth);
    this.ball.scale.setScalar(3);
    this.clouds = new Lot(new THREE.IcosahedronGeometry(1, 2), toon(0xffffff, { shade: [0.84, 0.82, 0.93] }), 40);
    this.group.add(this.blocks, mesh(still), this.gun, this.ball, this.clouds.mesh);
    this.update(0, []); // (the ball hidden and the blocks in place from the first: until somebody comes near they would lie at the world's origin, on the start)
  }
  update(time: number, balls: Ball[]): void {
    const near = balls.some((b) => b.body.isEnabled() && b.s > this.s - WALL.sees);
    if (!near || time < this.fired) this.fired = -1;
    if (near && this.fired < 0) this.fired = balls[0].s > this.s ? time - 9 : time;
    const t = this.fired < 0 ? -1 : time - this.fired, since = t - WALL.flies, p = new THREE.Vector3(), out = this.to.clone().sub(this.from).normalize();
    this.ball.visible = t >= 0 && since < 0;
    if (this.ball.visible) this.ball.position.lerpVectors(this.from, this.to, t / WALL.flies).addScaledVector(UP, 4 * (t / WALL.flies) * (1 - t / WALL.flies) * 3);
    this.gun.position.copy(this.from).addScaledVector(out, t < 0 ? 0 : -3.4 * Math.exp(-t * 4) * Math.cos(Math.min(t * 7, Math.PI / 2)));
    if (t >= 0 && t < 1.1) for (let i = 0; i < 14; i++) {
      const k = t / 1.1, a = i * 2.4, ease = 1 - (1 - k) ** 3;
      this.clouds.put(p.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(this.gun.quaternion).multiplyScalar(1.5 + 5 * ease).add(this.from).addScaledVector(out, 8 + ease * (i % 4) * 2.5), (1.6 + 0.8 * (i % 3)) * Math.min(1, 0.4 + k * 6) * (1 - k ** 3));
    }
    // (off to the sides: the way through has to be seen)
    if (since >= 0 && since < 1.2) for (let i = 0; i < 24; i++) {
      const k = since / 1.2, side = i % 2 ? 1 : -1, ease = 1 - (1 - k) ** 3;
      this.clouds.put(p.set(side * (3 + 9 * luck(i) + 9 * ease), 1 + 11 * luck(i + 9) + 2 * ease, 3 * ease).applyQuaternion(this.q).add(this.to).addScaledVector(UP, -5.5), (1.5 + 1.4 * luck(i + 3)) * (1 - k ** 2));
    }
    this.clouds.done();
    const state = since < 0 ? 0 : Math.min(since, FALLS);
    if (state === this.drawn) return;
    this.drawn = state;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), size = new THREE.Vector3();
    this.blocks.visible = state < FALLS;
    this.spots.forEach((x, i) => {
      p.copy(x.p).addScaledVector(x.go, state).addScaledVector(UP, -20 * state * state);
      this.blocks.setMatrixAt(i, m.compose(p, q.setFromAxisAngle(x.axis, x.spin * state).multiply(this.q), size.copy(x.size).multiplyScalar(state < 1 ? 1 : Math.max(0, (FALLS - state) / (FALLS - 1)))));
    });
    this.blocks.instanceMatrix.needsUpdate = true;
  }
}

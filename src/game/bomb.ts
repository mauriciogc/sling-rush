// The impact bomb, drawn: whoever uses it is the bomb (its swelling and its colours are in fluff.ts). On the floor, a red ring as far as it will get, filling up as the fuse runs out. Then its wave:
// a low crest, brick with an ivory lip, that runs out along the floor, and puffs thrown out beside it. In the air, two hoops of it.
import * as THREE from 'three';
import type { Blast } from '../sim/blast.ts';
import type { Race } from '../sim/race.ts';
import { onTrack } from '../sim/track.ts';
import { BOMB } from '../sim/tuning.ts';
import { luck } from './place.ts';
import { INK, toon } from './toon.ts';

const TONES = { ivory: 0xfff1ce };
const SHADE = [0.62, 0.58, 0.8];
const ROUND = 112, PUFFS = 14;
const CLEAR = { from: 7, to: 15 }; // m from the camera: nearer it lies flat, and no puffs, so nothing hides the way
const LIFT = 0.1; // m it is drawn over the floor

/** 0 = right by the camera, 1 = clear of it. */
const near = (eye: THREE.Vector3, p: { x: number; y: number; z: number }): number => THREE.MathUtils.smoothstep(Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z), CLEAR.from, CLEAR.to);

/** A band round a middle, laid on the floor (or, `upright`, standing across it): each row so many m out from its radius (or a share of it), and so many m up. Cut off where the floor ends. */
class Hoop {
  readonly mesh: THREE.Mesh;
  private at: THREE.BufferAttribute;
  private rows: number;
  constructor(rows: number, mat: THREE.Material) {
    const g = new THREE.BufferGeometry(), idx: number[] = [], N = ROUND + 1;
    this.rows = rows;
    this.at = new THREE.BufferAttribute(new Float32Array(rows * N * 3), 3);
    for (let j = 0; j + 1 < rows; j++) for (let i = 0; i < ROUND; i++) idx.push(j * N + i, j * N + i + 1, (j + 1) * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i);
    g.setAttribute('position', this.at);
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  lay(race: Race, m: { s: number; lat: number; high: number }, shape: [out: number, up: number][], upright = false, cuts = true, eye?: THREE.Vector3): void {
    const S = race.track.samples;
    for (let j = 0; j < this.rows; j++) {
      const [out, up] = shape[j];
      for (let i = 0; i <= ROUND; i++) {
        const a = (i / ROUND) * 2 * Math.PI, c = Math.cos(a) * out, on = Math.max(0, Math.min(S.length - 1.01, m.s + (upright ? up : c))), n = Math.floor(on), f = S[n], x = m.lat + Math.sin(a) * out;
        const past = cuts && !f.closed && Math.abs(x) > f.half, at = past ? Math.sign(x) * f.half : x, k = on - n;
        const rises = eye && !upright && up && !past ? up * near(eye, onTrack(f, at, m.high)) : past ? 0 : up, p = onTrack(f, at, m.high + LIFT + (upright ? c : rises));
        this.at.setXYZ(j * (ROUND + 1) + i, p.x + f.fwd.x * k, p.y + f.fwd.y * k, p.z + f.fwd.z * k);
      }
    }
    this.at.needsUpdate = true;
    this.mesh.visible = true;
  }
}

/** Flat colour; `over` = drawn before what lies on the same floor. */
const plain = (color: number, opacity = 1, over = 0) => new THREE.MeshBasicMaterial({ color, polygonOffset: over > 0, polygonOffsetFactor: -over, polygonOffsetUnits: -4 * over, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });
const RED = plain(INK.trap, 1, 2), IVORY = plain(TONES.ivory, 1, 5), MARK = plain(INK.trap, 0.95, 2), FILL = plain(INK.trap, 0.36, 1);

const RIM = 0.9, FILLED = 9; // m wide; and rows of the fill, to lie on a floor that winds
/** The ring that warns. */
class Mark {
  readonly rim = new Hoop(2, MARK);
  readonly fill = new Hoop(FILLED, FILL);
  lay(race: Race, i: number): void {
    const b = race.balls[i], t = race.tuning, k = 1 - b.fuse / t.bombWarn, air = !!(b.flight || b.soar), m = { s: b.s, lat: b.lat, high: air || b.grounded || b.rug >= 0 ? Math.max(0, b.height) : 0 };
    // (it opens at once, and beats, ever faster)
    const r = t.bombReach * Math.min(1, k * 7) * (1 + 0.02 * Math.sin(k * k * 45));
    this.rim.lay(race, m, [[r - RIM, 0], [r, 0]], false, !air);
    this.fill.lay(race, m, Array.from({ length: FILLED }, (_, j) => [Math.max(0, r - RIM) * k * (j / (FILLED - 1)), 0]), false, !air);
  }
  hide(): void {
    this.rim.mesh.visible = this.fill.mesh.visible = false;
  }
}

const PUFF = new THREE.SphereGeometry(1, 14, 10), PUFFY = [toon(TONES.ivory, { shade: SHADE }), toon(INK.trap, { shade: SHADE })];
class Wave {
  readonly group = new THREE.Group();
  private crest = new Hoop(4, RED);
  private lip = new Hoop(3, IVORY);
  private up = new Hoop(2, RED);
  private upLip = new Hoop(2, IVORY);
  private puffs = Array.from({ length: PUFFS }, (_, i) => new THREE.Mesh(PUFF, PUFFY[i % 3 ? 0 : 1]));

  constructor() {
    this.group.add(this.crest.mesh, this.lip.mesh, this.up.mesh, this.upLip.mesh, ...this.puffs);
  }
  /** `eye` = the camera. */
  lay(race: Race, b: Blast, eye: THREE.Vector3): void {
    const { bombGrow } = race.tuning, past = Math.max(0, (b.age - bombGrow) / BOMB.fades), left = Math.max(0, 1 - past) ** 2, h = 1.35 * left * Math.min(1, b.age / 0.06), w = 0.3 + 0.7 * left, r = b.r;
    const row = (x: number) => Math.max(0.1, r + x * w);
    this.crest.lay(race, b, [[row(-2.6), 0], [row(-1.1), h * 0.62], [row(-0.35), h], [row(0.25), 0]], false, !b.air, eye);
    this.lip.lay(race, b, [[row(-0.8), h * 0.84], [row(-0.3), h * 1.12], [row(0.02), h * 0.62]], false, !b.air, eye);
    this.up.mesh.visible = this.upLip.mesh.visible = false;
    if (b.air) this.up.lay(race, b, [[row(-1.3 * left), 0], [row(0), 0]], true, false), this.upLip.lay(race, b, [[row(0), 0], [row(0.4 * left), 0]], true, false);
    // (out along the floor, more to the sides: never before their eyes)
    const n = Math.min(race.track.length - 1, Math.floor(b.s)), f = race.track.samples[n], t = b.age / (bombGrow + BOMB.fades);
    this.puffs.forEach((x, i) => {
      const a = ((i + 0.7 * luck(i + 1)) / PUFFS) * 2 * Math.PI, out = r * (0.45 + 0.35 * luck(i * 3 + 2)), lat = b.lat + Math.sin(a) * out, size = (0.55 + 0.6 * luck(i * 5 + 3)) * Math.min(1, t * 9) * (1 - t * t);
      x.visible = size > 0.02 && (b.air || f.closed || Math.abs(lat) < f.half);
      if (!x.visible) return;
      const p = onTrack(f, lat, b.high + size * 0.6 + 1.1 * Math.sin(Math.min(1, t * 1.3) * Math.PI));
      x.position.set(p.x, p.y, p.z).addScaledVector(f.fwd as THREE.Vector3, Math.cos(a) * out);
      x.scale.setScalar(size * near(eye, x.position));
      x.visible = x.scale.x > 0.02;
    });
  }
}

/** All the rings and waves about. */
export class Blasts {
  readonly group = new THREE.Group();
  private marks: Mark[];
  private spare: Wave[] = [];
  private going = new Map<Blast, Wave>();

  constructor(players: number) {
    this.marks = Array.from({ length: players }, () => new Mark());
    this.spare.push(new Wave());
    for (const m of this.marks) this.group.add(m.rim.mesh, m.fill.mesh);
    this.group.add(this.spare[0].group); // (there from the start, for its shaders)
  }
  update(race: Race, eye: THREE.Vector3): void {
    this.marks.forEach((m, i) => (race.balls[i].fuse > 0 && race.balls[i].body.isEnabled() ? m.lay(race, i) : m.hide()));
    for (const [b, x] of this.going) if (!race.blasts.includes(b)) this.spare.push(x), this.going.delete(b);
    for (const b of race.blasts) {
      let x = this.going.get(b);
      if (!x) (x = this.spare.pop() ?? new Wave()), this.group.add(x.group), this.going.set(b, x);
      x.group.visible = true;
      x.lay(race, b, eye);
    }
    for (const x of this.spare) x.group.visible = false;
  }
}

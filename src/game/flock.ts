// A stampede of sheep: white wool, a black face and black legs, so that none is taken for a rival. They gallop straight on, give under whoever hits them, and come and go by a cave on an islet at each side.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { FLOCK, flocks, PEN, rowsOf, sheep, type Herd } from '../sim/herd.ts';
import { onTrack, type Sample } from '../sim/track.ts';
import type { Trap } from '../sim/traps.ts';
import { qBasis, scale, type V3 } from '../sim/vec.ts';
import { floating } from './place.ts';
import { inked, painted, type Ink } from './speed.ts';
import { MEADOW } from './toon.ts';
import { cave } from './wood.ts';

const SEEN = { back: 45, ahead: 340, whole: 75, past: 30 }; // m of course: the rest aren't drawn; and from how far they are drawn in few pieces, ahead and left behind (out of the picture, but for whoever looks back)
const HIDES = 2.2; // m from the line between the camera and the ball: nearer than this none is drawn, but by the ball itself
const HIPS = 0.62, NECK = { up: 1.62, on: 0.72 }; // m: where the legs and the head turn

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const ball = (r: number, at: [number, number, number], ink: Ink, size: [number, number, number] = [1, 1, 1], w = 12, h = 8) => inked(new THREE.SphereGeometry(r, w, h).scale(...size).translate(...at), ink);

/** All of its wool, about its own middle: round puffs one beside another, each a cap that sticks out; and a tail. */
function wool(): THREE.BufferGeometry {
  const n = 17, all = [ball(0.93, [0, 0, 0], 'white', [1, 0.94, 1.12], 12, 8), ball(0.27, [0, 0.25, -1.16], 'white', [0.9, 0.9, 1.2], 8, 6)], out = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * i + 1) / n, a = i * 2.39996, d = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
    const g = inked(new THREE.SphereGeometry(0.52, 9, 4, 0, 2 * Math.PI, 0, Math.PI * 0.52).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d)).translate(d.x * 0.64, d.y * 0.56, d.z * 0.74), 'white'), p = g.attributes.position, normal = g.attributes.normal;
    // (lit half as a puff and half as the whole of it: each its own edge of shade, but not a checkerboard)
    for (let k = 0; k < p.count; k++) out.fromBufferAttribute(p, k).normalize().add(new THREE.Vector3().fromBufferAttribute(normal, k)).normalize(), normal.setXYZ(k, out.x, out.y, out.z);
    all.push(g);
  }
  return mergeGeometries(all);
}
/** Its head, about its neck: black, two ears that stick out, a tuft of wool on top, and eyes a little startled. */
function head(): THREE.BufferGeometry {
  const all = [ball(0.46, [0, 0.12, 0.3], 'navy', [0.86, 0.95, 1.25], 16, 12), ball(0.33, [0, 0.52, 0.12], 'white', [1.15, 0.72, 1], 10, 7)];
  for (const k of [-1, 1]) all.push(
    inked(new THREE.SphereGeometry(0.3, 10, 7).scale(1.25, 0.42, 0.62).rotateZ(-k * 0.32).translate(k * 0.62, 0.22, 0.12), 'navy'),
    ball(0.15, [k * 0.25, 0.27, 0.72], 'white', [0.9, 1.15, 0.6], 10, 7), ball(0.075, [k * 0.24, 0.27, 0.81], 'navy', [1, 1.1, 0.6], 8, 6),
  );
  return mergeGeometries(all);
}
/** All of one, from far. */
const far = (): THREE.BufferGeometry => mergeGeometries([ball(1.12, [0, FLOCK.high + 0.05, 0], 'white', [1, 0.94, 1.12], 9, 6), ball(0.48, [0, NECK.up + 0.14, NECK.on + 0.3], 'navy', [0.95, 1, 1.2], 7, 5), ...[-1, 1].map((k) => inked(new THREE.BoxGeometry(0.75, HIPS, 0.24).translate(0, HIPS / 2, k * 0.5), 'navy'))]);
/** What casts the shadow of one that is near, but for its legs: its wool puff by puff would be as many triangles again. */
const shade = (): THREE.BufferGeometry => mergeGeometries([ball(1.1, [0, FLOCK.high + 0.05, 0], 'white', [1, 0.94, 1.12], 14, 9), ball(0.46, [0, NECK.up + 0.12, NECK.on + 0.3], 'navy', [1.05, 0.95, 1.25], 9, 6)]);
/** Two legs, about the hips. */
const legs = (): THREE.BufferGeometry => mergeGeometries([-1, 1].flatMap((k) => [inked(new THREE.CylinderGeometry(0.17, 0.13, HIPS, 7).translate(k * 0.46, -HIPS / 2, 0), 'navy'), inked(new THREE.CylinderGeometry(0.15, 0.17, 0.14, 7).translate(k * 0.46, 0.07 - HIPS, 0.03), 'dim')]));

const v3 = (p: V3) => new THREE.Vector3(p.x, p.y, p.z);

export class Flock {
  readonly group = new THREE.Group();
  private far: THREE.InstancedMesh;
  private shade: THREE.InstancedMesh;
  private wool: THREE.InstancedMesh;
  private heads: THREE.InstancedMesh;
  private legs: THREE.InstancedMesh; // (the front pair and the back one of each)
  private q = new THREE.Quaternion();
  private turn = new THREE.Quaternion();
  private m = new THREE.Matrix4();
  private part = new THREE.Matrix4();
  private one = new THREE.Vector3(1, 1, 1);

  private race: Race;
  private trap: Trap;
  private d: Herd;

  constructor(race: Race, trap: Trap, d: Herd) {
    (this.race = race), (this.trap = trap), (this.d = d);
    const most = (Math.ceil((2 * d.hz + rowsOf(d) * FLOCK.row) / d.every) + 1) * rowsOf(d) * FLOCK.abreast, white = painted([0.74, 0.76, 0.93], true);
    const many = (g: THREE.BufferGeometry, n: number) => {
      const x = new THREE.InstancedMesh(g, white, n);
      x.castShadow = x.receiveShadow = true;
      x.frustumCulled = false; // (they are never where they were)
      this.group.add(x);
      return x;
    };
    this.far = many(far(), most);
    this.shade = many(shade(), most);
    this.shade.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    (this.wool = many(wool(), most)), (this.heads = many(head(), most)), (this.legs = many(legs(), most * 2));
    this.wool.castShadow = this.heads.castShadow = this.shade.receiveShadow = false;
    for (const end of [0, 1]) for (const side of [-1, 1]) this.group.add(this.pen(end, side));
  }

  /** Where they come from, or go to: an islet with a cave, a fence round its far side. */
  private pen(end: number, side: number): THREE.Group {
    const g = new THREE.Group(), s = Math.round(this.trap.s - this.d.hz) + (end ? 2 * this.d.hz : 0), f = this.race.track.samples[s], way = end ? -1 : 1, all = cave(4.9, 3.9, s + side).map((x) => x.rotateY((way * Math.PI) / 2).translate(0, 0, way * 2.6));
    const box = (x: number, y: number, z: number, at: [number, number, number], ink: Ink) => inked(new THREE.BoxGeometry(x, y, z).translate(...at), ink), far = -side * 6.2; // (x = left)
    for (let i = 0; i < 4; i++) all.push(box(0.36, 1.7, 0.36, [far, 0.75, way * (3.6 + i * 2.2)], 'plankDark'));
    for (const y of [0.65, 1.25]) all.push(box(0.16, 0.24, 7.6, [far + side * 0.2, y, way * 6.9], 'plank'));
    const isle = floating(13, s + side, MEADOW.shade), made = new THREE.Mesh(mergeGeometries(all), painted(MEADOW.shade, true));
    isle.position.set(0, -1.35, way * 2);
    isle.children[1].receiveShadow = made.castShadow = made.receiveShadow = true;
    g.add(isle, made);
    g.position.copy(v3(onTrack(f, side * (f.half + PEN.out + 1.5 * PEN.apart))));
    g.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd));
    return g;
  }

  /** `at` = where the ball the camera follows is, and `s` its metre. */
  update(time: number, at: V3, s: number, eye: THREE.Vector3): void {
    if (!this.group.parent) return;
    const { d, trap, m, part, q, turn } = this, S = this.race.track.samples, start = trap.s - d.hz, me = v3(at), sight = new THREE.Line3(eye, me), near = new THREE.Vector3(), size = new THREE.Vector3(), basis = new THREE.Quaternion();
    let i = 0, distant = 0;
    for (const n of flocks(d, time)) {
      const lead = start + time * d.speed - n * d.every;
      if (lead < s - SEEN.back || lead - rowsOf(d) * FLOCK.row > s + SEEN.ahead) continue;
      for (let row = 0; row < rowsOf(d); row++) for (let col = 0; col < FLOCK.abreast; col++) {
        const x = sheep(d, n, row, col, time);
        if (!x) continue;
        const on = start + x.on, f: Sample = S[Math.floor(on)], p = v3(onTrack(f, x.lat, x.up)).addScaledVector(v3(f.fwd), on % 1), up = v3(f.up), middle = near.copy(p).addScaledVector(up, FLOCK.high);
        if (middle.distanceToSquared(me) > 9 && sight.closestPointToPoint(middle, true, size).distanceTo(middle) < HIDES) continue; // (it would come between the camera and the ball)
        // a bound every 3 m, none in step with the next
        const beat = (x.on / 3.1 + ((n * 5 + x.i * 7) % 11) / 11) * 2 * Math.PI, airy = x.up > 0.05, hop = airy ? 0 : 0.32 * Math.abs(Math.sin(beat / 2));
        const since = trap.hit(x, time), give = since >= 0 && since < 1.2 ? Math.exp(-since * 4.5) * Math.cos(since * 19) : 0;
        q.copy(basis.copy(qBasis(scale(f.right, -1), f.up, f.fwd) as THREE.Quaternion));
        q.multiply(turn.setFromAxisAngle(Y, -Math.atan2(x.side, d.speed) - x.looks * 0.3)).multiply(turn.setFromAxisAngle(X, airy ? -0.6 * x.rises : 0.13 * Math.cos(beat))).multiply(turn.setFromAxisAngle(Z, x.looks * 0.2));
        m.compose(p.addScaledVector(up, hop), q, size.set(1 + 0.28 * give, 1 - 0.42 * give, 1 + 0.28 * give));
        if (on > s + SEEN.whole || on < s - SEEN.past) {
          this.far.setMatrixAt(distant++, m);
          continue;
        }
        this.shade.setMatrixAt(i, m);
        this.wool.setMatrixAt(i, part.makeTranslation(0, FLOCK.high + 0.05, 0).premultiply(m));
        this.heads.setMatrixAt(i, part.compose(near.set(0, NECK.up, NECK.on), turn.setFromAxisAngle(Y, -x.looks * 0.75), this.one).premultiply(m));
        for (const k of [0, 1]) this.legs.setMatrixAt(i * 2 + k, part.compose(near.set(0, HIPS, k ? 0.5 : -0.5), turn.setFromAxisAngle(X, airy ? (k ? -1.1 : 1.1) : 0.85 * Math.sin(beat + k * 2.4)), this.one).premultiply(m));
        i++;
      }
    }
    this.far.count = distant;
    this.shade.count = this.wool.count = this.heads.count = i, this.legs.count = i * 2;
    for (const x of [this.far, this.shade, this.wool, this.heads, this.legs]) x.instanceMatrix.needsUpdate = true;
  }
}

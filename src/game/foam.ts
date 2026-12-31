// The soap, drawn (the bubble power is soap.ts): a path of white foam on the floor, round lumps with a lilac hem all round and small bubbles coming off it: nothing like water, flat and blue, nor mud, brown. Whoever skids on it
// goes with foam round its foot.
import * as THREE from 'three';
import type { Foam } from '../sim/foam.ts';
import { type Ball, type Race } from '../sim/race.ts';
import { onTrack } from '../sim/track.ts';
import { SOAP } from '../sim/tuning.ts';
import { luck } from './place.ts';
import { film } from './soap.ts';
import { glsl, toon } from './toon.ts';

// (each lump a round of its own, however you look at it: a lilac crescent below, a glint, and some of them pink or blue inside, as soap is)
const WHITE = toon(0xffffff, {
  shade: [0.8, 0.7, 0.96], vary: 'float vKind;', vertex: `
      #ifdef USE_INSTANCING
        vKind = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453); // (by its number, not its size: it would flash as it grows or shrinks)
      #endif`,
  paint: `vec3 vn = normalize(vNormal); float low1 = length(vn.xy - vec2(-0.16, 0.3));
      vec3 film1 = vKind < 0.34 ? ${glsl(0xffc4ea)} : vKind < 0.62 ? ${glsl(0xbfe9ff)} : ${glsl(0xffffff)};
      tone = mix(${glsl(0xffffff)}, film1, cut(0.62, low1)); tone = mix(tone, ${glsl(0xb794ee)}, cut(0.98, low1)); unshaded = 1.0;`,
}), HEM = toon(0xa583e0, { shade: [0.85, 0.8, 0.95] });
const LUMP = new THREE.SphereGeometry(1, 12, 8), UNDER = new THREE.SphereGeometry(1, 10, 5), DROP = new THREE.SphereGeometry(1, 16, 12);
const EACH = 5, LUMPS = SOAP.most * EACH /* so many to each metre of path */, DROPS = 9, FLOAT = { every: 1.9, up: 2.4 }; // s each bubble lasts, and m it rises
/** The foam and the bubbles on whoever leaves it or skids on it: s they last, and how many. */
const COATED = 1.1, COAT = 9, RISES = 8;
const SIGHT = 260; // m, further away it isn't drawn

const place = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), up = new THREE.Vector3();
const lumps = (mat: THREE.Material, n: number, shape = LUMP): THREE.InstancedMesh => {
  const m = new THREE.InstancedMesh(shape, mat, n);
  m.frustumCulled = false;
  m.receiveShadow = true;
  return m;
};
/** One lump, flattened on whatever floor that is. */
const set = (m: THREE.InstancedMesh, i: number, p: { x: number; y: number; z: number }, way: { x: number; y: number; z: number }, r: number, tall: number): void => {
  turn.setFromUnitVectors(UP, up.set(way.x, way.y, way.z));
  m.setMatrixAt(i, place.compose(at.set(p.x, p.y, p.z), turn, size.set(r, tall, r)));
};

const { mat: FILM, uniforms: SLIDES } = film(true);

/** One path. */
class Heap {
  readonly group = new THREE.Group();
  private white = lumps(WHITE, LUMPS);
  private hem = lumps(HEM, LUMPS, UNDER);
  private drops = Array.from({ length: DROPS }, () => new THREE.Mesh(DROP, FILM));
  constructor() {
    this.group.add(this.hem, this.white, ...this.drops);
  }
  lay(race: Race, x: Foam, time: number, eye: THREE.Vector3): void {
    const S = race.track.samples, { soapWidth } = race.tuning, gone = x.wiped < 0 ? 0 : Math.min(1, x.wiped / SOAP.fades), n = x.path.length;
    const spot = (on: number, side: number, high: number) => {
      const s = Math.max(0, Math.min(n - 1.01, on)), k = Math.floor(s), f = S[x.s + k], a = x.path[k].lat, p = onTrack(f, a + side, high), more = on - k;
      return { x: p.x + f.fwd.x * more, y: p.y + f.fwd.y * more, z: p.z + f.fwd.z * more };
    };
    for (let i = 0; i < n * EACH; i++) {
      const m = Math.floor(i / EACH), j = i % EACH, born = Math.max(0, x.age - x.path[m].at) / SOAP.grow;
      // (it swells up a little too much, and settles; it goes in on itself)
      const full = (born < 1 ? born * (2.2 - 1.2 * born) : 1) * (1 - gone), a = (j + 0.8 * (luck(i * 7 + 3) - 0.5)) / (EACH - 1) * 2 - 1, side = a * (soapWidth - 0.55) * (1 - 0.2 * gone), on = m + 0.9 * (luck(i * 5 + 1) - 0.5);
      const r = (0.56 + 0.36 * luck(i * 3 + 1)) * full, tall = r * (1.2 - 0.55 * Math.abs(a)) * (1 + 0.07 * Math.sin(time * 2.6 + i * 1.9)), p = spot(on, side, 0), q = spot(on, side, 0.6), way = at.set(q.x - p.x, q.y - p.y, q.z - p.z).normalize().clone();
      set(this.white, i, p, way, r, tall);
      set(this.hem, i, p, way, r + 0.2 * full, tall * 0.42);
    }
    this.white.count = this.hem.count = n * EACH;
    this.white.instanceMatrix.needsUpdate = this.hem.instanceMatrix.needsUpdate = true;
    this.drops.forEach((d, i) => {
      const t = time / FLOAT.every + luck(i * 7 + 2), turn = Math.floor(t), rise = t - turn;
      const p = spot(luck(turn * 5 + i * 3) * (n - 1), (luck(turn * 13 + i) - 0.5) * 1.6 * soapWidth + 0.25 * Math.sin(rise * 7 + i), 0.5 + rise * FLOAT.up);
      d.position.set(p.x, p.y, p.z);
      d.scale.setScalar((0.2 + 0.26 * luck(i * 11 + 4)) * Math.min(1, rise * 6) * (rise > 0.92 ? 1.25 : 1) * (1 - gone));
      d.visible = d.scale.x > 0.01 && rise < 0.97 && eye.distanceTo(d.position) > 9; // (never right before the camera)
    });
  }
}

/** All the paths about, and the foam on those who leave them or skid. */
export class Foams {
  readonly group = new THREE.Group();
  private spare: Heap[] = [new Heap()];
  private going = new Map<Foam, Heap>();
  private coats: { lumps: THREE.InstancedMesh; drops: THREE.Mesh[]; from: number }[]; // on whoever has just left some

  constructor(players: number) {
    this.coats = Array.from({ length: players }, () => ({ lumps: lumps(WHITE, COAT), drops: Array.from({ length: RISES }, () => new THREE.Mesh(DROP, FILM)), from: -9 }));
    for (const c of this.coats) this.group.add(c.lumps, ...c.drops);
    this.group.add(this.spare[0].group); // (there from the start, for its shaders)
  }
  /** Somebody has just left some. */
  leaves(i: number, time: number): void {
    this.coats[i].from = time;
  }
  /** Foam round their foot and bubbles off them, a moment. */
  private coat(b: Ball, i: number, time: number): void {
    const c = this.coats[i];
    if (time < c.from) c.from = -9; // (started again: nothing left of the race before)
    const t = time - c.from, k = t / COATED, on = k >= 0 && k < 1 && b.body.isEnabled(), { up, right, fwd } = b.frame, p = b.body.translation();
    c.lumps.visible = on;
    for (const d of c.drops) d.visible = on;
    if (!on) return;
    const spot = (r: number, o: number, u: number) => ({ x: p.x + right.x * r + fwd.x * o + up.x * u, y: p.y + right.y * r + fwd.y * o + up.y * u, z: p.z + right.z * r + fwd.z * o + up.z * u });
    for (let j = 0; j < COAT; j++) {
      const a = (j / COAT) * 6.283 + time * 2, r = (0.3 + 0.16 * luck(j + 5)) * Math.min(1, t * 14) * (1 - k * k);
      set(c.lumps, j, spot(Math.cos(a) * 0.62, Math.sin(a) * 0.62, -0.4), up, r, r);
    }
    c.lumps.instanceMatrix.needsUpdate = true;
    // (out to the sides and up, never before their eyes)
    c.drops.forEach((d, j) => {
      const side = j % 2 ? 1 : -1, far = 0.8 + 1.7 * k * (0.5 + luck(j + 3)), q = spot(side * far, -0.5 - 1.8 * k * luck(j * 3), -0.1 + 2 * k * (0.4 + luck(j * 5 + 1)));
      d.position.set(q.x, q.y, q.z);
      d.scale.setScalar(Math.max(0.001, (0.17 + 0.2 * luck(j * 7 + 2)) * Math.min(1, t * 10) * (k > 0.8 ? (1 - k) * 5 : 1)));
    });
  }
  /** `eye` = the camera. */
  update(race: Race, eye: THREE.Vector3): void {
    const { time } = race;
    SLIDES.uAt.value = time;
    for (const [f, x] of this.going) if (!race.foams.includes(f)) this.spare.push(x), this.going.delete(f);
    for (const f of race.foams) {
      let x = this.going.get(f);
      if (!x) (x = this.spare.pop() ?? new Heap()), this.group.add(x.group), this.going.set(f, x);
      x.group.visible = eye.distanceTo(race.track.samples[f.end].p as THREE.Vector3) < SIGHT;
      if (x.group.visible) x.lay(race, f, time, eye);
    }
    for (const x of this.spare) x.group.visible = false;
    race.balls.forEach((b, i) => {
      // (whoever skids has it on too, but leaves none: all the foam there is on the floor makes others skid)
      if (b.skid > 0) this.coats[i].from = time - 0.2;
      this.coat(b, i, time);
    });
  }
}

// The giant slingshot of the start (start.ts), after the user's picture (2026-12-30): two ivory horns with a petrol inlay, copper joints and gold rivets, holding the road from below; two bands of orange rubber
// to a belt of leather with big stitches, and everyone in it. It bends as they are pulled back, the bands grow thin and tremble; as it lets go, puffs of dust at its feet, a white trail behind each, and the empty belt whips on, swings and hangs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RADIUS, type Ball, type Race } from '../sim/race.ts';
import { SLING, stretched, throws } from '../sim/start.ts';
import { onTrack } from '../sim/track.ts';
import type { Trap } from '../sim/traps.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { gantry } from './signal.ts';
import { inked, painted, type Ink } from './speed.ts';
import { glsl, SPEED, toon } from './toon.ts';
import { Trails } from './trails.ts';

/** m clear of the road, thick; where the bands go over, up and in from its middle, and the drum they go over; where its arms part below, how far down it goes; rad it bends when it is most taut. */
const FORK = { out: 1.75, deep: 1.3, hold: 4.5, in: 0.62, drum: 0.42, r: 0.62, joint: -10, foot: -46, leans: 0.06 };
/** One horn, from its middle: [m outward, up]; and the inlay on both its faces. */
const HORN: [number, number][] = [[-0.72, 0], [-1.12, 1.5], [-1.08, 2.35], [-0.2, 3.7], [0.02, 4.5], [0.05, 5.4], [1.45, 5.4], [1.22, 4.5], [0.82, 3.4], [0.62, 2.3], [0.62, 1.2], [0.75, 0]];
const INLAY: [number, number][] = [[-0.5, 0.35], [-0.88, 1.55], [-0.84, 2.2], [-0.02, 3.5], [0.2, 3.3], [-0.16, 2.1], [-0.14, 1.2], [-0.02, 0.35]];
const BAND = { half: [0.27, 0.17], thick: 0.055, cuts: 12, hums: 0.07 }; // half as wide as it is, loose and taut; half as thick; and m it trembles
/** The belt goes tight round those in it, but never into them, however they wobble: m to each side, ahead of the last ones to its ends, and behind them; and from where on it curves back, drawn out to a round tip, never flat (user); how much wider it opens at its ends, along the V of the bands, and from where on (user); half as tall, so that their faces show over it; half as thick, and what is left between; m over the floor behind the grid, and hanging empty; s to get there. */
const BELT = { half: 1.8, ends: 2.2, back: 0.86, bends: 1.3, opens: 0.8, from: 0.3, tall: 0.23, thick: 0.085, spare: 0.05, low: 0.27, hangs: 1.3, falls: 1.1 };
const HUG = 7; // cuts of the belt to each side that give with one
const RUBBER = { face: 0xff6b3d, edge: 0xd94a24 }, LEATHER = { face: 0xb25a2c, edge: 0x7a3517, end: 0x8f4420, thread: 0xffe9bd, rivet: 0xffc02e };
const DUST = { n: 6, time: 0.85, r: 0.75, goes: 2.6 };

/** Round the belt, from its left end to its right one: [lat, m ahead of the last ones]. */
const ROUND: [number, number][] = (() => {
  const { half, ends, back, bends, opens, from } = BELT, out: [number, number][] = [], side = [0, 1, 2].map((i) => ends + ((bends - ends) * i) / 3);
  for (const y of side) out.push([-half, y]);
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28 - 0.5) * Math.PI;
    out.push([Math.sin(a) * half, bends - Math.cos(a) * (bends + back)]);
  }
  for (const y of side.reverse()) out.push([half, y]);
  return out.map(([x, y]) => [x + Math.sign(x) * opens * Math.max(0, (y - from) / (ends - from)) ** 1.3, y]);
})();

export class Sling {
  readonly group = new THREE.Group();
  private fork = new THREE.Group();
  private horns = new THREE.Group();
  private lights: ReturnType<typeof gantry>;
  private band: THREE.Mesh;
  private trails: Trails;
  private dust: THREE.Mesh[] = [];
  private wide: number;
  private race: Race;
  private trap: Trap;
  private last = NaN; // the race clock it was last drawn at

  constructor(trap: Trap, race: Race) {
    this.race = race;
    this.trap = trap;
    const f = race.track.samples[trap.s], w = (this.wide = f.half + FORK.out), all: THREE.BufferGeometry[] = [], { r, joint, foot, deep, hold, drum } = FORK;
    const cut = (points: [number, number][], side: number, thick: number, bevel: number, ink: Ink) => all.push(inked(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(side * (x + w), y))), { depth: thick - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, bevelEnabled: bevel > 0 }).translate(0, 0, bevel - thick / 2), ink));
    const rivet = (x: number, y: number, z: number, k = 0.13) => all.push(inked(new THREE.SphereGeometry(k, 12, 8).translate(x, y, z), 'rivet'));
    const ring = (k: number, x: number, from: number, to: number, ink: Ink) => all.push(inked(new THREE.CylinderGeometry(r * k, r * k, to - from, 22).translate(x, (from + to) / 2, 0), ink));
    for (const side of [-1, 1]) {
      const arm = new THREE.CatmullRomCurve3([[0, joint - 1], [0.12, joint + 0.2], [0.62, joint + 2.6], [0.95, joint + 6], [1, -1.4], [1, 0]].map(([x, y]) => new THREE.Vector3(side * x * w, y, 0)));
      all.push(inked(new THREE.TubeGeometry(arm, 44, r, 16), 'petrol'));
      cut(HORN, side, deep, 0.14, 'ivory');
      cut(INLAY, side, deep + 0.07, 0, 'petrol');
      // its foot, a copper collar; its tip, a gold one
      all.push(inked(new THREE.CylinderGeometry(1.02, 1.16, 0.95, 8).rotateY(Math.PI / 8).translate(side * w, -0.05, 0), 'copper'), inked(new THREE.CylinderGeometry(1.1, 1.1, 0.16, 8).rotateY(Math.PI / 8).translate(side * w, 0.46, 0), 'copperDark'));
      for (const x of [-0.42, 0.42]) rivet(side * w + x, -0.02, -1.0);
      all.push(inked(new THREE.CylinderGeometry(0.98, 0.9, 0.34, 22).translate(side * (w + 0.75), 5.45, 0), 'rivet'), inked(new THREE.CylinderGeometry(0.9, 0.98, 0.12, 22).translate(side * (w + 0.75), 5.68, 0), 'brass'));
      // the drum its band goes over
      const across = (k: number, from: number, to: number, ink: Ink) => all.push(inked(new THREE.CylinderGeometry(drum * k, drum * k, to - from, 20).rotateZ(Math.PI / 2).translate(side * (w - (from + to) / 2), hold, 0), ink));
      across(1, -0.3, FORK.in + 0.34, 'copper');
      across(1.25, FORK.in - 0.42, FORK.in - 0.3, 'copperDark');
      across(1.25, FORK.in + 0.3, FORK.in + 0.5, 'rivet');
    }
    this.lights = gantry(f, { wide: w + 0.75, up: 5.6, high: 7.3 });
    this.horns.add(this.lights.group);
    ring(1.45, 0, foot, joint - 0.4, 'petrol');
    ring(1.75, 0, joint - 1.5, joint - 0.2, 'copper');
    this.group.position.copy(f.p);
    this.fork.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd));
    this.horns.add(new THREE.Mesh(mergeGeometries(all), painted(SPEED.shade)));
    this.fork.add(this.horns);

    // each face by itself, two points at every cut of it: behind, over, ahead, under. Where a band is sewn to the belt there are two cuts in one place, one of each. aOn = m along the belt from its middle, how high on it (−1..1), whether it is the belt, and half its length
    const on: number[] = [], index: number[] = [], ends = BAND.cuts + 1, n = 2 * ends + ROUND.length, g = new THREE.BufferGeometry(), along = [0];
    ROUND.slice(1).forEach(([x, y], i) => along.push(along[i] + Math.hypot(x - ROUND[i][0], y - ROUND[i][1])));
    const long = along.at(-1)! / 2;
    for (let i = 0; i < n; i++) for (const h of [-1, 1, 1, 1, 1, -1, -1, -1]) on.push(i >= ends && i < n - ends ? along[i - ends] - long : 0, h, +(i >= ends && i < n - ends), long);
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 4; k++) {
      const a = i * 8 + k * 2, b = a + 8;
      if (i !== ends - 1 && i !== n - ends - 1) index.push(a, b, a + 1, a + 1, b, b + 1);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 8 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
    g.setIndex(index);
    const skin = toon(RUBBER.face, { crisp: true, shade: SPEED.shade, vary: 'vec4 vOn;', vertex: 'vOn = aOn;', paint: `
      float up = abs(vOn.y), left = vOn.w - abs(vOn.x);
      if (vOn.z < 0.5) tone = mix(tone, ${glsl(RUBBER.edge)}, cut(0.74, up));
      else {
        tone = mix(${glsl(LEATHER.face)}, ${glsl(LEATHER.edge)}, cut(0.9, up));
        float dash = cut(0.3, mod(vOn.x, 0.4) / 0.4) * cut(0.13, 0.26 - abs(up - 0.66));
        tone = mix(tone, ${glsl(LEATHER.thread)}, dash * cut(0.62, left));
        tone = mix(tone, ${glsl(LEATHER.end)}, 1.0 - cut(0.52, left));
        tone = mix(tone, ${glsl(LEATHER.rivet)}, 1.0 - cut(0.075, length(vec2(left - 0.26, (up - 0.48) * ${BELT.tall.toFixed(2)}))));
      }` });
    skin.side = THREE.DoubleSide;
    this.band = new THREE.Mesh(g, skin);
    this.group.add(this.fork, this.band);
    this.group.traverse((o) => (o.castShadow = o.receiveShadow = true));
    this.band.receiveShadow = false; // (so thin, its own shadow fell on it in teeth)

    const puff = new THREE.IcosahedronGeometry(1, 3), white = toon(0xffffff, { shade: [0.84, 0.88, 0.97] });
    for (let i = 0; i < DUST.n * 2; i++) this.dust.push(new THREE.Mesh(puff, white));
    this.trails = new Trails(race.balls.length);
    this.group.add(this.trails.mesh, ...this.dust);
    this.band.frustumCulled = false;
    this.update(race.time, race.balls, new THREE.Vector3());
  }

  /** Lat, m on from the fork, m over the floor: in the world, from the fork's foot. */
  private spot(lat: number, on: number, up: number): THREE.Vector3 {
    const S = this.race.track.samples, at = Math.max(0, Math.min(S.length - 2, this.trap.s + on)), i = Math.floor(at);
    return new THREE.Vector3().copy(onTrack(S[i], lat, up) as THREE.Vector3).lerp(onTrack(S[i + 1], lat, up) as THREE.Vector3, at - i).sub(this.group.position);
  }

  update(time: number, balls: Ball[], eye: THREE.Vector3, bodies: THREE.Object3D[] = []): void {
    const { def } = this.trap;
    this.lights.signal.update(time);
    this.lights.group.visible = !balls[0].bouncing; // (off they go under it, and the camera after them, higher)
    if (def.kind !== 'sling' || time === this.last || (this.last > 6 && time > 6)) return; // (at rest by then)
    this.last = time;
    const { back, gone, taut } = stretched(def, time), since = time - throws(def), rests = Math.max(0, Math.min(1, since / BELT.falls)), wags = back / 6;
    this.horns.rotation.x = gone < 1 ? -FORK.leans * taut : -FORK.leans * 0.8 * wags;
    this.blows(time);
    this.trails.update(time, since > -0.25 && since < 4, balls, eye, this.group.position);
    const loose = BELT.low + SLING.lift, high = gone < 1 ? BELT.low + SLING.lift * gone ** 3 : loose + (BELT.hangs - loose) * rests * rests * (3 - 2 * rests) + 0.35 * Math.abs(wags), way = 1 + (Math.max(-1, Math.min(1, back / 2.5)) - 1) * Math.max(0, Math.min(1, since / 0.12));
    const horn = (side: number, y: number, z: number) => new THREE.Vector3(-side * (this.wide - FORK.in), y, z).applyEuler(this.horns.rotation).applyQuaternion(this.fork.quaternion);
    const round = ROUND.map(([lat, on]) => this.spot(lat, -back + BELT.ends + (on - BELT.ends) * way, high));
    if (gone < 1) this.hugs(round, bodies);
    const { up, right } = this.race.track.samples[this.trap.s], over = new THREE.Vector3().copy(up as THREE.Vector3), flat = new THREE.Vector3().copy(right as THREE.Vector3);
    // (over its drum, down behind it, and straight to the belt)
    const strap = (side: number, to: THREE.Vector3) => {
      const { hold, drum } = FORK, from = horn(side, hold + 0.12, -drum - 0.05);
      return [horn(side, hold + drum + 0.05, 0.05), horn(side, hold + drum * 0.75, -drum * 0.75), ...Array.from({ length: BAND.cuts - 1 }, (_, i) => {
        const k = i / (BAND.cuts - 2), p = from.clone().lerp(to, k), hum = Math.sin(k * Math.PI);
        p.y += BAND.hums * taut ** 3 * hum * Math.sin(time * 97) - 0.6 * (1 - taut) * hum * (gone < 1 ? 1 - gone : rests); // (loose, it hangs)
        return p;
      })];
    };
    const ends = BAND.cuts + 1, line = [...strap(-1, round[0]), ...round, ...strap(1, round[round.length - 1]).reverse()], n = line.length, at = this.band.geometry.attributes.position as THREE.BufferAttribute;
    const along = new THREE.Vector3(), out = new THREE.Vector3(), p = new THREE.Vector3(), wide = new THREE.Vector3(), half = BAND.half[0] + (BAND.half[1] - BAND.half[0]) * taut;
    line.forEach((q, i) => {
      const leather = i >= ends && i < n - ends, tall = leather ? BELT.tall : half, thick = leather ? BELT.thick : BAND.thick;
      // (each part by its own cuts: sewn on, they turn a corner. And a band lies flat over its drum and stands up at the belt)
      const [a, b] = leather ? [Math.max(ends, i - 1), Math.min(n - ends - 1, i + 1)] : i < ends ? [Math.max(0, i - 1), Math.min(ends - 1, i + 1)] : [Math.max(n - ends, i - 1), Math.min(n - 1, i + 1)];
      const stands = leather ? 1 : Math.max(0, ((i < ends ? i : n - 1 - i) - 2) / (BAND.cuts - 2));
      along.copy(line[b]).sub(line[a]).normalize();
      wide.copy(flat).multiplyScalar(1 - stands).addScaledVector(over, stands);
      wide.addScaledVector(along, -wide.dot(along)).normalize();
      out.crossVectors(wide, along);
      [[-1, -1], [-1, 1], [-1, 1], [1, 1], [1, 1], [1, -1], [1, -1], [-1, -1]].forEach(([o, h], j) => (p.copy(q).addScaledVector(out, o * thick).addScaledVector(wide, h * tall), at.setXYZ(i * 8 + j, p.x, p.y, p.z)));
    });
    at.needsUpdate = true;
    this.band.geometry.computeVertexNormals();
  }

  /** The leather gives round whoever bulges into it, as each is drawn now: it is tight on them all, and never cuts into one. */
  private hugs(round: THREE.Vector3[], bodies: THREE.Object3D[]): void {
    const gives = round.map(() => new THREE.Vector3()), off = new THREE.Vector3(), seen = new THREE.Vector3(), turned = new THREE.Quaternion(), up = this.race.track.samples[this.trap.s].up as THREE.Vector3;
    for (const x of bodies) if (x.visible) {
      turned.copy(x.quaternion).invert();
      round.forEach((p, i) => {
        off.copy(p).add(this.group.position).sub(x.position);
        off.addScaledVector(up, -off.dot(up));
        const far = off.length();
        if (far > 1.5 || far < 0.01) return;
        seen.copy(off).divideScalar(far).applyQuaternion(turned);
        const needs = RADIUS / Math.hypot(seen.x / x.scale.x, seen.z / x.scale.z) + BELT.thick + BELT.spare - far;
        if (needs > gives[i].length()) gives[i].copy(off).multiplyScalar(needs / far);
      });
    }
    // (with what is beside it, the less the further: it gives in a curve, not in a corner)
    round.forEach((p, i) => {
      let most = off.set(0, 0, 0), long = 0;
      for (let j = Math.max(0, i - HUG); j <= Math.min(round.length - 1, i + HUG); j++) {
        const much = gives[j].length() * (0.5 + 0.5 * Math.cos((Math.PI * (j - i)) / (HUG + 1)));
        if (much > long) (long = much), (most = gives[j]);
      }
      if (long) p.addScaledVector(most, long / most.length());
    });
  }

  /** Puffs at the foot of each horn as it lets go: they swell at once, roll away and shrink. */
  private blows(time: number): void {
    this.dust.forEach((x, i) => {
      const n = i % DUST.n, side = i < DUST.n ? -1 : 1, luck = Math.abs(Math.sin(i * 91.7) * 437) % 1, k = (time - n * 0.02) / (DUST.time * (0.75 + 0.25 * luck));
      x.visible = k > 0 && k < 1;
      if (!x.visible) return;
      const a = ((n + 0.5) / DUST.n) * 2 * Math.PI, goes = DUST.goes * (1 - (1 - k) ** 3) * (0.6 + 0.4 * luck);
      x.position.set(side * this.wide + Math.cos(a) * (0.7 + goes), 0.35 + (0.4 + luck) * k, Math.sin(a) * (0.7 + goes)).applyQuaternion(this.fork.quaternion);
      x.scale.setScalar(DUST.r * (0.6 + 0.5 * luck) * Math.sin(Math.PI * k ** 0.45));
    });
  }
}

// The giant fish over the upside-down waterfall (sim/upfall.ts, `pez`): it leaps from behind the mountain, its mouth open at whoever comes flying, swallows them, and they go straight on through it and out of its tail, which swells open on the other world. One for each ball, and where it is hangs only on where its ball is.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FISH_LOW, upfallOf } from '../sim/upfall.ts';
import { onTrack, type Sample } from '../sim/track.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { luck } from './place.ts';
import { glsl, toon } from './toon.ts';

/** Its shape, m from the middle of its body, +z ahead: how far its snout and its tail are, half as high and as wide, and where its jaws part from; and how wide its tail swells to let you out, of the whole. */
const BODY = { snout: 17, tail: 32, high: 11, wide: 9.4, thin: 1.7, jaws: -3, swells: 0.74 };
/** Its leap, m its ball has flown past the top of the water: it meets it at `meets`; m further (of a fish of full size) it shuts its mouth, its tail opens, the ball comes out of it, the tail shuts and it drops. It lunges at you meanwhile, m. */
const LEAP = { meets: 108, shuts: [13, 24], opens: [10, 27], out: 35, closes: [48, 60], drops: 48, gone: 112, lunge: 14 };
/** m: how deep under the flight it comes from, and from how much further on; and how far it has dropped at the end. */
const FROM = { under: 62, on: 32, falls: FISH_LOW - 15 };
/** rad its jaws open, up and down. */
const GAPE = { up: 0.64, down: 0.6 };
/** The rivals' are smaller, and leap so many m further on, not where the player's does. There is none for whoever flies less than `with` m ahead of the player (it would still hang in front of the player, coming out), nor less than `near` m from that one (one would be inside the other), whole `by` m further; and whoever comes behind has theirs only once the player is past it. */
const OTHERS = { size: 0.55, later: 50, with: 52, near: 18, by: 14 };
const DROPS = 18; // of water, that each one throws

const clamped = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

/** What each part is, as its paint wants it. */
const PART = { skin: 0, fin: 1, eye: 2, pupil: 3, lip: 4, tail: 5 };
/** aOn = [jaw: 1 up, -1 down, 0 none; part; how much of the jaw's turn it takes; 1 = what shuts its tail]. The two halves of its tail are 1 and -1 too. */
function part(g: THREE.BufferGeometry, kind: number, jaw: number, turns: (z: number) => number = () => 0, shuts = false): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g, p = flat.attributes.position, on = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) on.set([jaw, kind, turns(p.getZ(i)), shuts && Math.hypot(p.getX(i), p.getY(i)) < 0.1 ? 1 : 0], i * 4);
  flat.deleteAttribute('uv');
  flat.setAttribute('aOn', new THREE.BufferAttribute(on, 4)), flat.setAttribute('aFace', new THREE.BufferAttribute(new Float32Array(p.count), 1));
  return flat;
}

/** How thick it is there, 0..1. */
const girth = (z: number): number => (z > 0 ? (1 - Math.min(1, z / BODY.snout) ** 2.7) ** (1 / 2.3) : BODY.thin / BODY.high + (1 - BODY.thin / BODY.high) * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, -z / BODY.tail) ** 1.15)));
const SHUT = 0.002;
const jaws = (z: number): number => smooth(BODY.jaws, 9, z);

function fish(): THREE.BufferGeometry {
  const { snout, tail, high, wide } = BODY, all: THREE.BufferGeometry[] = [], N = 30, M = 14;
  // its skin: the upper half and the lower, apart, so that they can open
  for (const jaw of [1, -1]) {
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N + 1; i++) for (let k = 0; k <= M; k++) { // (the last one shuts it, at its tail)
      const on = Math.min(1, i / N), z = snout - (snout + tail) * (1 - Math.cos((on * Math.PI) / 2)) ** 0.9, r = i > N ? SHUT : girth(z), a = (k / M) * Math.PI;
      pos.push(Math.cos(a) * r * wide, jaw * Math.sin(a) * r * high, z);
      if (i && k) { const v = pos.length / 3 - 1, q = [v, v - 1, v - M - 1, v - 1, v - M - 2, v - M - 1]; idx.push(...(jaw > 0 ? q.reverse() : q)); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), g.setIndex(idx), g.computeVertexNormals();
    all.push(part(g, PART.skin, jaw, jaws, true));
    // its lips, round the edge of each
    const edge = Array.from({ length: 41 }, (_, i) => {
      const b = -1 + i / 20, z = snout - (snout - BODY.jaws - 2) * Math.abs(b) ** 2;
      return new THREE.Vector3(Math.sign(b) * girth(z) * wide * 1.01, jaw * 0.55, z);
    });
    // (thinner and thinner toward the corners of its mouth)
    const curve = new THREE.CatmullRomCurve3(edge), lip = new THREE.TubeGeometry(curve, 48, 0.85, 7), at = lip.attributes.position, mid = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i <= 48; i++) for (let k = 0; k <= 7; k++) curve.getPointAt(i / 48, mid), p.fromBufferAttribute(at, i * 8 + k).sub(mid).multiplyScalar(Math.min(1, 0.05 + Math.min(i, 48 - i) / 9)).add(mid), at.setXYZ(i * 8 + k, p.x, p.y, p.z);
    all.push(part(lip, PART.lip, jaw, jaws));
  }
  // and round the way out
  all.push(part(new THREE.TorusGeometry(1, 0.11, 7, 28).scale(girth(-tail) * wide, girth(-tail) * high, 1.8).translate(0, 0, -tail), PART.lip, 0));
  // its eyes, bulging out over its mouth, a little cross-eyed
  for (const side of [-1, 1]) {
    const at = new THREE.Vector3(side * 5.6, 8.9, 6), ball = new THREE.SphereGeometry(3.5, 20, 14), look = new THREE.Vector3(-side * 0.22, 0.12, 1).normalize();
    all.push(part(ball.translate(at.x, at.y, at.z), PART.eye, 1, jaws));
    all.push(part(new THREE.SphereGeometry(3.5, 18, 8, 0, 2 * Math.PI, 0, 0.56).rotateX(Math.PI / 2).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), look)).scale(1.03, 1.03, 1.03).translate(at.x, at.y, at.z), PART.pupil, 1, jaws));
  }
  // its fins, thick as cardboard: the tail, one along its back, two aside
  const fin = (points: [number, number][]) => new THREE.ExtrudeGeometry(new THREE.Shape(new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(36)), { depth: 0.7, bevelEnabled: false }).translate(0, 0, -0.35).rotateY(-Math.PI / 2); // (x of the drawing = ahead)
  for (const up of [1, -1]) all.push(part(fin([[-31, 0], [-34, up * 4], [-45, up * 13], [-42, up * 5], [-39, 0], [-31, 0]]), PART.tail, up));
  all.push(part(fin([[-2, 9.5], [-9, 17], [-17, 16], [-15, 11], [-17, 6], [-8, 8], [-2, 9.5]]), PART.fin, 0));
  for (const side of [-1, 1]) all.push(part(fin([[0, 0], [-4, 4], [-14, 5], [-13, 0], [-9, -4], [-3, -3], [0, 0]]).rotateY(-side * 0.75).rotateZ(-side * 0.35).translate(side * 8.2, -3.5, -5), PART.fin, 0));
  return mergeGeometries(all);
}

/** The same as `girth`, in GLSL. */
const thick = (z: string): string => `(${z} > 0.0 ? pow(1.0 - pow(min(1.0, ${z} / ${BODY.snout.toFixed(1)}), 2.7), 1.0 / 2.3) : mix(${(BODY.thin / BODY.high).toFixed(3)}, 1.0, 0.5 + 0.5 * cos(3.14159 * pow(min(1.0, max(0.0, -${z}) / ${BODY.tail.toFixed(1)}), 1.15))))`;
const PAINT = `
  unshaded = 0.55; float kind = floor(vOn.x + 0.5), spots = noise(vIn.zy * 0.42 + 7.0);
  vec3 back = mix(${glsl(0x3f4f9e)}, ${glsl(0x2c3678)}, cut(0.68, spots));
  tone = mix(${glsl(0xfff1d6)}, ${glsl(0xf59bb0)}, cut(-3.2 + 0.6 * sin(vIn.z * 0.5), vIn.y));
  tone = mix(tone, back, cut(2.6 + 0.8 * sin(vIn.z * 0.4 + 1.0), vIn.y));
  // (the edge of its gills)
  float gill = vIn.z + 6.0 + 0.055 * vIn.y * vIn.y;
  tone = mix(tone, ${glsl(0x2c3678)}, (1.0 - cut(0.45, abs(gill))) * step(abs(vIn.y), 7.0));
  if (kind == 1.0 || kind == 5.0) tone = mix(${glsl(0xf79a4b)}, ${glsl(0xdd7a35)}, cut(0.62, fract(length(vIn.yz + vec2(0.0, 24.0)) * 0.3)));
  if (kind == 2.0) tone = vec3(0.98), unshaded = 0.6;
  if (kind == 3.0) tone = ${glsl(0x24223d)}, unshaded = 1.0;
  if (kind == 4.0) tone = ${glsl(0xf9b7a6)};
  // (what of its eyes and fins goes on under its skin, you would see from inside)
  if (kind > 0.5 && kind < 3.5 && length(vIn.xy / vec2(${BODY.wide.toFixed(1)}, ${BODY.high.toFixed(1)})) < ${thick('vIn.z')} * 1.01) discard;
  // inside it: dark, its ribs one after another
  if (kind == 0.0 && !gl_FrontFacing) {
    tone = mix(${glsl(0x4a2944)}, ${glsl(0x6b3a5c)}, cut(0.6, fract(vIn.z * 0.12 + 0.03 * vIn.y)));
    unshaded = 1.0;
  }`;
const MOVE = `
  { float swells = uVent * ${BODY.swells.toFixed(2)}, own = aOn.w > 0.5 ? ${SHUT.toFixed(4)} : max(0.05, ${thick('position.z')});
    if (aOn.y > 4.5) transformed.y += aOn.x * swells * ${BODY.high.toFixed(1)};
    else if (position.z < 0.0) transformed.xy *= max(1.0, swells / own);
    float turn = aOn.x * aOn.z * uGape * (aOn.x > 0.0 ? ${GAPE.up.toFixed(2)} : ${GAPE.down.toFixed(2)}), c = cos(turn), s = sin(turn), z = transformed.z - ${BODY.jaws.toFixed(1)};
    transformed.yz = vec2(transformed.y * c + z * s, z * c - transformed.y * s + ${BODY.jaws.toFixed(1)});
    float back = max(0.0, -transformed.z - 4.0);
    transformed.x += sin(uWag - back * 0.09) * back * back * 0.0065 * (1.0 - uVent); }`;

interface One { mesh: THREE.Mesh; gape: { value: number }; vent: { value: number }; wag: { value: number } }

export class Shoal {
  readonly group = new THREE.Group();
  private ones: One[] = [];
  private drops: THREE.InstancedMesh;
  private S: Sample[];
  private top: number;
  private at = new THREE.Vector3();
  private tmp = new THREE.Vector3();
  private quat = new THREE.Quaternion();
  private size = new THREE.Vector3();
  private m = new THREE.Matrix4();

  constructor(S: Sample[], balls: number) {
    this.S = S;
    this.top = upfallOf(S)!.top;
    const g = fish(), meets = S[this.top + LEAP.meets].p; // (there from the start: what is far from where it was built is out of the scene)
    for (let i = 0; i < balls; i++) {
      const gape = { value: 0 }, vent = { value: 0 }, wag = { value: 0 }, mat = toon(0xffffff, { uniforms: { uGape: gape, uVent: vent, uWag: wag }, vary: 'vec4 vOn; vec3 vIn;', vertex: 'vOn = vec4(aOn.y); vIn = position;', move: MOVE, paint: PAINT, shade: [0.62, 0.6, 0.8] });
      mat.side = THREE.DoubleSide;
      const mesh = new THREE.Mesh(g, mat);
      mesh.frustumCulled = mesh.visible = false;
      mesh.position.copy(meets as THREE.Vector3);
      this.ones.push({ mesh, gape, vent, wag });
      this.group.add(mesh);
    }
    this.drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), toon(0xffffff, { shade: [0.72, 0.88, 0.97] }), DROPS * balls);
    this.drops.frustumCulled = false;
    for (let i = 0; i < DROPS * balls; i++) this.drops.setMatrixAt(i, this.m.makeTranslation(meets.x, meets.y, meets.z));
    this.group.add(this.drops);
  }
  /** m past the top of the water. */
  private past(s: number, at: THREE.Vector3): number {
    const f = this.S[s];
    return s - this.top + this.tmp.copy(at).sub(f.p as THREE.Vector3).dot(f.fwd as THREE.Vector3);
  }
  /** On the flight's line, `u` m past the top, so far aside and up. */
  private line(u: number, lat: number, high: number, into: THREE.Vector3): Sample {
    const s = Math.max(0, Math.min(this.S.length - 2, this.top + u)), i = Math.floor(s), f = this.S[i];
    into.copy(onTrack(f, lat, high) as THREE.Vector3).addScaledVector(f.fwd as THREE.Vector3, s - i);
    return f;
  }

  /** `roots` = where each ball is drawn, the player's first. */
  update(balls: { s: number }[], roots: THREE.Object3D[]): void {
    const { ones, drops, S, top, at, tmp, quat, size, m } = this, end = LEAP.meets + LEAP.gone + OTHERS.later, me = this.past(balls[0].s, roots[0].position);
    let any = false;
    ones.forEach(({ mesh, gape, vent, wag }, i) => {
      const u = roots[i].visible && balls[i].s >= top && balls[i].s < top + end + 40 ? this.past(balls[i].s, roots[i].position) : -1, big = i ? OTHERS.size : 1;
      const meets = LEAP.meets + (i ? OTHERS.later : 0), d = (u - meets) / big;
      mesh.visible = u >= 0 && d < LEAP.gone;
      for (let k = 0; k < DROPS; k++) drops.setMatrixAt(i * DROPS + k, m.makeScale(0, 0, 0));
      if (!mesh.visible) return;
      any = true;
      const here = S[balls[i].s], off = tmp.copy(roots[i].position).sub(here.p as THREE.Vector3), lat = off.dot(here.right as THREE.Vector3), mid = S[top + meets].mid;
      const q = Math.max(0, 1 - u / meets), low = clamped((d - LEAP.drops) / (LEAP.gone - LEAP.drops)), high = THREE.MathUtils.lerp(off.dot(here.up as THREE.Vector3), mid, smooth(LEAP.out, LEAP.drops, d));
      // it all but hangs there while its ball goes through it
      const where = meets + big * (BODY.snout - LEAP.lunge * smooth(0, 45, d)) + FROM.on * q, f = this.line(where, lat, high, at);
      at.y -= FROM.under * q * q + FROM.falls * low * low;
      const far = (m: number, near: number) => smooth(near, near + OTHERS.by, m), whole = !i ? 1 : (u > me ? far(u - me, OTHERS.with) : far(me - where, 0)) * (ones[0].mesh.visible ? far(at.distanceTo(ones[0].mesh.position), OTHERS.near) : 1);
      if (!(mesh.visible = whole > 0.01)) return;
      // its nose: up, then down at you; and then down it goes
      const pitch = 1.35 * smooth(0.04, 0.75, q) - 1.5 * smooth(0, 0.6, low);
      mesh.position.copy(at);
      mesh.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd)).multiply(quat.setFromAxisAngle(tmp.set(0, 1, 0), Math.PI)).multiply(quat.setFromAxisAngle(tmp.set(1, 0, 0), -pitch));
      mesh.scale.setScalar(big * whole * smooth(0, 0.06, 1 - q));
      gape.value = 1 - (d < 0 ? smooth(0.07, 0.25, q) : smooth(LEAP.shuts[0], LEAP.shuts[1], d));
      vent.value = smooth(LEAP.opens[0], LEAP.opens[1], d) * (1 - smooth(LEAP.closes[0], LEAP.closes[1], d));
      wag.value = u * 0.13 + i;
      // water: off its tail as it comes up; and out of it, with you
      for (let k = 0; k < DROPS; k++) {
        const n = i * DROPS + k, a = luck(n * 1.37 + 3) * 2 * Math.PI, r = Math.sqrt(luck(n * 2.71 + 7)), late = 0.06 + 0.3 * luck(n * 3.19 + 60);
        let scaled = (0.5 + 0.9 * luck(n * 4.3 + 90)) * big ** 0.5 * whole;
        if (q > 0) {
          const was = q + late;
          this.line(meets + BODY.snout * big + FROM.on * was, lat + Math.cos(a) * 12 * r * big, high + Math.sin(a) * 8 * r * big, size);
          size.y -= FROM.under * was * was + 14 + 40 * late * late;
          scaled *= smooth(0, 0.2, 1 - was) * smooth(0, 0.15, q);
        } else if (d > LEAP.out) {
          const out = (d - LEAP.out) * big;
          const on = out * (1.05 + 0.5 * luck(n * 5.7 + 120)), wide = (2.5 + on * 0.16) * big;
          this.line(meets + LEAP.out * big + on, lat + Math.cos(a) * wide * (0.6 + r), high + Math.sin(a) * wide * (0.6 + r), size);
          size.y -= 0.004 * on * on;
          scaled *= 0.45 * smooth(0, 4, out) * (1 - smooth(25, 45, out));
        } else scaled = 0;
        drops.setMatrixAt(n, m.makeScale(scaled, scaled, scaled).setPosition(size));
      }
    });
    if ((drops.visible = any)) drops.instanceMatrix.needsUpdate = true;
  }
}

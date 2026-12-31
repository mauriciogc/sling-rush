// The rings you grab: always the same purple with a cream band, whatever the place; only what holds them up is each biome's own. A fake has two bands, and that is all that tells it from a good one, until it has somebody.
// The hidden ones pass for ironwork: small, plain, still. (None on the course for now: each has to earn its place first.)
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { HOOK_POLE, type Race } from '../sim/race.ts';
import { onTrack } from '../sim/track.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { type Post } from './place.ts';
import { inked, painted, RING, type Ink } from './speed.ts';
import { CANYON, FORT, glsl, INK, MEADOW, SPEED, toon } from './toon.ts';

/** `cup` holds the ring, `pole` what is under it, `band` what ties it, `stud` its rivets; `sides` = few for what is hewn;
 * `iron` = its hidden rings, of so many `turns`, as rope. */
interface Look { shade: number[]; cup: Ink; pole: Ink; band: Ink; stud: Ink; sides: number; thick: number; wraps: number; iron: Ink; turns: number }
const LOOKS = {
  speed: { shade: SPEED.shade, cup: 'copper', pole: 'petrol', band: 'copper', stud: 'rivet', sides: 14, thick: 1.15, wraps: 1, iron: 'copperDark', turns: 1 },
  fort: { shade: FORT.shade, cup: 'stone', pole: 'lavender', band: 'stone', stud: 'gold', sides: 4, thick: 2, wraps: 1, iron: 'iron', turns: 1 },
  meadow: { shade: MEADOW.shade, cup: 'plankDark', pole: 'wood', band: 'petrol', stud: 'rivet', sides: 4, thick: 1.6, wraps: 1, iron: 'woodPale', turns: 3 },
  river: { shade: CANYON.shade, cup: 'woodDark', pole: 'trunk', band: 'woodPale', stud: 'woodPale', sides: 9, thick: 1.4, wraps: 4, iron: 'iron', turns: 1 }, // (a stake, with turns of rope)
  aloft: { shade: [0.8, 0.8, 0.9], cup: 'cliffPale', pole: 'cliff', band: 'gold', stud: 'gold', sides: 6, thick: 1.5, wraps: 3, iron: 'gold', turns: 3 }, // (its blue rock, the sails' golden rope; no grass: up there it reads as a boost)
} satisfies Record<string, Look>;
export type Stand = keyof typeof LOOKS;
export const STANDS = Object.keys(LOOKS) as Stand[];

/** What it stands on: a post `deep` m down; an arm from a place on the wall (where the course may pass underneath); or cables someone else draws, over a gap.
 * Over the floor it hangs from a crane on the wall, high and behind it: clear of whoever jumps, and of whoever a fake is spinning round. */
export type Mount = { kind: 'post'; deep: number } | { kind: 'arm'; from: THREE.Vector3 } | { kind: 'hung'; from: THREE.Vector3 } | { kind: 'cables' };

const [R, r] = RING, FOOT = R + r; // m from its middle down to where it stands
const CUP = 0.45; // m of the cup below that
const COLOR = { ring: 0x7436e0, dark: 0x5524ad, lit: 0xa566ff, waves: 0x9b6cf2, letGo: 0x3fb4f0, fake: 0xf5347f };
const POP = { on: 1.3, held: 1.12, stiff: 620, damp: 17, waves: 0.42 }; // grown while it can be grabbed; s its two lines last
const LEAN = { least: 0.24, most: 0.55, far: 24, stiff: 330, damp: 8.5 }; // radians toward whoever pulls, the more the longer the arm; let go, it swings back past straight
const CRANE = { over: 3.3, back: 2.6 }; // m from the ring's middle up to its boom, and back
const FAKE = { shake: 0.13, pace: 62, after: 0.7 }; // unmasked: radians it shakes, how fast; s until it looks like a good one again
const UP = new THREE.Vector3(0, 1, 0);

/** Flat outside and in, its edges cut; `aFace` 1 = its inside, darker. */
const HOOP = (() => {
  const w = 0.36, c = 0.13, g = new THREE.LatheGeometry([[R - r, -w + c], [R - r + c, -w], [R + r - c, -w], [R + r, -w + c], [R + r, w - c], [R + r - c, w], [R - r + c, w], [R - r, w - c], [R - r, -w + c]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
  const q = toCreasedNormals(g.rotateX(Math.PI / 2), 0.35), p = q.attributes.position, inside: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    const far = Math.max(...[0, 1, 2].map((k) => Math.hypot(p.getX(i + k), p.getY(i + k))));
    inside.push(...[0, 1, 2].map(() => (far < R - r + 0.02 ? 1 : 0)));
  }
  return q.setAttribute('aFace', new THREE.Float32BufferAttribute(inside, 1));
})();
const WAVE = new THREE.RingGeometry(R + r + 0.42, R + r + 0.56, 20, 1, -0.42, 0.84);

const flat = (g: THREE.BufferGeometry) => {
  const q = g.index ? g.toNonIndexed() : g;
  q.computeVertexNormals();
  return q;
};
/** A round or square bar, `h` high, its foot at `y`. */
const bar = (look: Look, k: number, y: number, h: number, ink: Ink, foot = k) => {
  const g = new THREE.CylinderGeometry(k, foot, h, look.sides).rotateY(Math.PI / look.sides).translate(0, y + h / 2, 0);
  return inked(look.sides < 8 ? flat(g) : g, ink);
};

/** A round or hewn beam from one place to another. */
const beam = (look: Look, a: THREE.Vector3, b: THREE.Vector3, k: number, ink: Ink) => {
  const on = b.clone().sub(a), l = on.length();
  return bar(look, k, 0, l, ink).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, on.divideScalar(l))).translate(a.x, a.y, a.z);
};

/** Leaning toward whoever pulls, and past straight when let go. */
class Sway {
  readonly lean = new THREE.Vector2(); // radians, toward its own x and z
  private v = new THREE.Vector2();
  private to = new THREE.Vector3();
  private inv = new THREE.Matrix4();
  private group: THREE.Object3D;
  private rest: THREE.Vector2;
  constructor(group: THREE.Object3D, rest = new THREE.Vector2()) {
    this.group = group, this.rest = rest;
    this.lean.copy(rest);
  }
  update(dt: number, by: THREE.Vector3 | null): void {
    let { x, y: z } = this.rest;
    if (by) {
      this.group.updateMatrixWorld();
      this.to.copy(by).applyMatrix4(this.inv.copy(this.group.matrixWorld).invert());
      const l = Math.hypot(this.to.x, this.to.z) || 1, much = LEAN.least + (LEAN.most - LEAN.least) * Math.min(1, l / LEAN.far);
      (x = (this.to.x / l) * much), (z = (this.to.z / l) * much);
    }
    for (let i = 0, h = dt / 3; i < 3; i++) {
      this.v.x += ((x - this.lean.x) * LEAN.stiff - this.v.x * LEAN.damp) * h;
      this.v.y += ((z - this.lean.y) * LEAN.stiff - this.v.y * LEAN.damp) * h;
      this.lean.addScaledVector(this.v, h);
    }
  }
  /** Turns what stands (or, `hangs`, hangs) by its foot. */
  turn(o: THREE.Object3D, hangs = false): void {
    const much = this.lean.length();
    o.quaternion.setFromAxisAngle(this.to.set(this.lean.y, 0, -this.lean.x).divideScalar(much || 1), hangs ? -much : much);
  }
}

export class Ring {
  readonly group = new THREE.Group();
  /** Where it is held now, leaning and all. */
  readonly hold = new THREE.Vector3();
  private hinge = new THREE.Group(); // turns where it stands
  private hoop: THREE.Mesh;
  private waves = [0, 1].map((i) => new THREE.Mesh(WAVE, new THREE.MeshBasicMaterial({ color: COLOR.waves, side: THREE.DoubleSide })).rotateZ(i * Math.PI));
  private lit = { value: 0 };
  private hint = { value: 0 };
  private mask = { value: 0 }; // 1 = a fake showing what it is
  private free = 9; // s since it let go of the last one
  private time = 0;
  private size = { at: 1, v: 0 };
  private sway = new Sway(this.group);
  private since = 9; // s since it came into reach
  private was = false;
  private readonly swings: boolean; // from cables: about its middle
  private readonly hangs: number; // 1 = from above

  constructor(at: THREE.Vector3, turned: THREE.Quaternion, stand: Stand, mount: Mount, fake = false) {
    const look: Look = LOOKS[stand], { group, hinge } = this, down = mount.kind === 'cables' ? 0 : mount.kind === 'hung' ? -FOOT : FOOT;
    this.swings = mount.kind === 'cables';
    this.hangs = mount.kind === 'hung' ? 1 : 0;
    this.hoop = new THREE.Mesh(HOOP, toon(COLOR.ring, { shade: [0.78, 0.74, 0.86], uniforms: { uLit: this.lit, uHint: this.hint, uMask: this.mask }, vary: 'vec3 vAt; float vFace;', vertex: 'vAt = position; vFace = aFace;',
      move: 'transformed.xy *= mix(1.0, 1.1 * 0.92388 / cos(mod(atan(position.y, position.x) + 6.28319, 0.785398) - 0.392699), uMask);', // (eight sides)
      paint: `
      tone = mix(tone, ${glsl(COLOR.lit)}, uLit);
      tone = mix(tone, ${glsl(COLOR.letGo)}, uHint);
      tone = mix(tone, ${glsl(COLOR.fake)}, uMask);
      tone = mix(tone, mix(${glsl(INK.lip)}, vec3(1.0), uLit), 1.0 - cut(${fake ? '0.19, abs(abs(atan(vAt.x, vAt.y)) - 0.42)' : '0.25, abs(atan(vAt.x, vAt.y))'}));
      tone *= 1.0 - 0.3 * vFace;
      unshaded = uLit;` }));
    this.hoop.castShadow = true;
    group.position.copy(at);
    group.quaternion.copy(turned);
    hinge.position.y = -down;
    this.hoop.position.y = down;
    this.hoop.rotation.z = this.hangs * Math.PI; // (its bands always away from what holds it)
    hinge.add(this.hoop);
    group.add(hinge, ...this.waves);
    this.hold.copy(at);
    if (mount.kind === 'cables') return;
    // the cup: broad below, a stud on each face
    const cup = flat(new THREE.CylinderGeometry(0.78, 1.02, CUP + 0.42, 4).rotateY(Math.PI / 4).scale(1, 1, 0.8)), all = [inked(cup.translate(0, -FOOT - CUP + (CUP + 0.42) / 2, 0), look.cup)];
    for (const z of [-1, 1]) all.push(inked(new THREE.CylinderGeometry(0.17, 0.21, 0.12, 12).rotateX((z * Math.PI) / 2).translate(0, -FOOT - 0.06, z * 0.55), look.stud));
    if (mount.kind === 'hung') for (const g of all) g.rotateX(Math.PI);
    const top = -FOOT - CUP, thick = HOOK_POLE * look.thick;
    const clamp = (p: THREE.Vector3) => all.push(inked(flat(new THREE.BoxGeometry(1.5, 1.2, 1.5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-p.x, 0, -p.z).normalize())).translate(p.x, p.y, p.z)), look.cup));
    group.updateMatrixWorld();
    if (mount.kind === 'hung') {
      const { over, back } = CRANE, from = group.worldToLocal(mount.from.clone()), side = Math.sign(from.x), corner = new THREE.Vector3(from.x, over, from.z), end = new THREE.Vector3(-side * 0.5, over, -back), low = corner.clone().setY(over - 1.7);
      all.push(beam(look, from, corner.clone().setY(over + 0.45), thick, look.pole), beam(look, corner, end, thick, look.pole), beam(look, low, corner.clone().lerp(end, 1.7 / corner.distanceTo(end)), thick * 0.6, look.pole)); // (mast, boom, and a brace between them)
      all.push(beam(look, corner.clone().setY(over - 0.5), corner.clone().setY(over + 0.5), thick * 1.3, look.band), beam(look, end.clone().setX(side * 0.35), end.clone().setX(-side * 0.35), thick * 1.3, look.band));
      all.push(beam(look, new THREE.Vector3(0, FOOT + 0.2, 0), new THREE.Vector3(0, over, -back), 0.17, look.band));
      clamp(from);
    } else if (mount.kind === 'post') {
      all.push(bar(look, thick, top - mount.deep, mount.deep, look.pole));
      const tie = (y: number) => {
        for (let i = 0; i < look.wraps; i++) all.push(bar(look, thick * (look.wraps > 1 ? 1.16 : 1.25), y - i * 0.2, look.wraps > 1 ? 0.15 : 0.5, look.band));
      };
      for (let y = 1.1; y < mount.deep; y += 9) tie(top - y);
    } else {
      // out of the wall, then up to it
      const from = group.worldToLocal(mount.from.clone()), to = new THREE.Vector3(0, top + 0.1, 0), curve = new THREE.QuadraticBezierCurve3(from, new THREE.Vector3(0, from.y, 0), to);
      const hewn = new THREE.Shape(Array.from({ length: look.sides }, (_, i) => ((i + 0.5) / look.sides) * 2 * Math.PI).map((a) => new THREE.Vector2(Math.cos(a) * thick, Math.sin(a) * thick)));
      all.push(inked(look.sides < 8 ? new THREE.ExtrudeGeometry(hewn, { steps: 12, extrudePath: curve }) : new THREE.TubeGeometry(curve, 12, thick, look.sides), look.pole));
      all.push(bar(look, thick * 1.25, top - 0.45, 0.45, look.band));
      clamp(from);
    }
    const held = new THREE.Mesh(mergeGeometries(all), painted(look.shade));
    held.castShadow = held.receiveShadow = true;
    group.add(held);
  }

  /** `on` = the player can grab it, or has it; `by` = whoever is hanging from it; `letGo` (dev's hints) turns it sky blue;
   * `caught` = a fake that has somebody: off with the mask. */
  update(dt: number, on: boolean, by: THREE.Vector3 | null, letGo: boolean, caught = false): void {
    this.time += dt;
    this.free = caught ? 0 : this.free + dt;
    this.mask.value = this.free < FAKE.after ? 1 : 0;
    if (on && !this.was) this.since = 0;
    this.was = on;
    this.since += dt;
    this.lit.value = on || this.mask.value ? 1 : 0;
    this.hint.value = on && letGo ? 1 : 0;
    const { size, sway } = this, big = by ? POP.held : on ? POP.on : 1, h = dt / 3;
    for (let i = 0; i < 3; i++) size.at += (size.v += ((big - size.at) * POP.stiff - size.v * POP.damp) * h) * h;
    sway.update(dt, by);
    this.hinge.scale.setScalar(size.at);
    if (this.swings) this.hinge.rotation.x = -sway.lean.y; // (held by its sides, its foot goes toward them)
    else sway.turn(this.hinge, !!this.hangs);
    this.hoop.rotation.z = this.hangs * Math.PI + this.mask.value * FAKE.shake * Math.sin(this.time * FAKE.pace) * (1 - this.free / FAKE.after);
    this.hoop.getWorldPosition(this.hold);
    const k = this.since / POP.waves;
    for (const w of this.waves) {
      w.visible = k < 1;
      if (k < 1) w.scale.set(1.3 + 0.35 * k, (1.3 + 0.35 * k) * (1 - k * k), 1); // (out past it, as it grows)
    }
  }
}

/** The ring of hook `i`, on what suits the place: facing those who come for it, and never behind the wall it stands beyond. */
export function ringAt(race: Race, i: number, stand: Stand): Ring {
  const { hooks, samples: S } = race.track, h = hooks[i], f = S[h.s], from = S[Math.max(0, h.s - Math.round(h.from * 0.6))].p, lat = (h.p.x - f.p.x) * f.right.x + (h.p.y - f.p.y) * f.right.y + (h.p.z - f.p.z) * f.right.z;
  const at = new THREE.Vector3().copy(h.p as THREE.Vector3), beyond = Math.abs(lat) > f.half;
  if (beyond && !h.floats) at.addScaledVector(UP, Math.max(0, f.wall + FOOT + 0.3 - (h.p.y - h.foot.y))); // (only drawn higher: what you grab stays where it was)
  const over = h.floats && !f.gap && !beyond, g = over ? S[Math.min(S.length - 1, h.s + Math.round(CRANE.back))] : f, side = Math.sign(lat) || 1, wall = onTrack(g, side * (g.half + 0.45), g.wall - 0.4);
  const mount: Mount = !h.floats ? { kind: 'post', deep: 40 } : f.gap ? { kind: 'cables' } : { kind: over ? 'hung' : 'arm', from: new THREE.Vector3(wall.x, wall.y, wall.z) };
  // (between cables, square to them; from a crane, square to the floor, as a fake's turns are)
  const turned = new THREE.Quaternion();
  if (over) turned.copy(qBasis(f.right, f.up, scale(f.fwd, -1)));
  else turned.setFromAxisAngle(UP, mount.kind === 'cables' ? Math.atan2(-f.fwd.x, -f.fwd.z) : Math.atan2(from.x - at.x, from.z - at.z));
  return new Ring(at, turned, stand, mount, !!h.trick);
}

const SMALL = 0.65, IRON = { up: FOOT * SMALL + 0.3, lean: 0.4 }; // × the size of the others; m from its foot to its middle; radians it leans, to the side it throws you to (only aside: forward or back it can't be seen)

/** What it stands on, and the ring itself; from its foot up. */
function ironwork(look: Look): { base: THREE.BufferGeometry[]; ring: THREE.BufferGeometry[] } {
  const base = [inked(flat(new THREE.CylinderGeometry(0.5, 0.72, 0.62, 4).rotateY(Math.PI / 4).scale(1, 1, 0.8).translate(0, 0.21, 0)), look.cup)], n = look.turns, thick = r * SMALL * (n > 1 ? 0.6 : 0.68); // (thinner than the others: thick, and dark, it was a tyre)
  for (const z of [-1, 1]) base.push(inked(new THREE.CylinderGeometry(0.11, 0.14, 0.1, 10).rotateX((z * Math.PI) / 2).translate(0, 0.24, z * 0.37), look.stud));
  const ring = Array.from({ length: n }, (_, i) => inked(new THREE.TorusGeometry(R * SMALL - (i % 2 ? 0 : 0.05 * (n - 1)), thick, 8, 28).translate(0, IRON.up, (i - (n - 1) / 2) * thick * 1.35), look.iron));
  if (n > 1) for (const a of [0.9, Math.PI - 0.9]) ring.push(inked(new THREE.BoxGeometry(thick * 2.5, 0.2, thick * 5).rotateZ(a).translate(Math.cos(a) * R * SMALL, IRON.up + Math.sin(a) * R * SMALL, 0), look.pole)); // (tied, so it keeps its shape)
  return { base, ring };
}

/** A hidden ring. It never says a word: only once it is held does it give, as the others. */
export class Shackle {
  readonly group = new THREE.Group();
  readonly hold = new THREE.Vector3();
  private ring = new THREE.Group();
  private sway: Sway;
  private plain: THREE.Material;
  private told = new THREE.MeshBasicMaterial({ color: COLOR.lit }); // dev's hints
  private body: THREE.Mesh;

  /** `lean` = radians toward its own x and z, at rest. */
  constructor(at: THREE.Vector3, turned: THREE.Quaternion, stand: Stand, lean: THREE.Vector2) {
    const look: Look = LOOKS[stand], { base, ring } = ironwork(look);
    this.plain = painted(look.shade);
    this.body = new THREE.Mesh(mergeGeometries(ring), this.plain);
    this.ring.add(this.body);
    this.group.position.copy(at), this.group.quaternion.copy(turned);
    this.group.add(new THREE.Mesh(mergeGeometries(base), this.plain), this.ring);
    this.group.traverse((o) => (o.castShadow = true));
    this.sway = new Sway(this.group, lean);
    this.update(0, null, false);
  }
  update(dt: number, by: THREE.Vector3 | null, reveal: boolean): void {
    this.sway.update(dt, by);
    this.sway.turn(this.ring);
    this.body.material = reveal ? this.told : this.plain;
    this.ring.localToWorld(this.hold.set(0, IRON.up, 0));
  }
}

/** The hidden rings of a section, each on the nearest of its posts (into `hidden`, by hook). */
export function hiddenRings(race: Race, s0: number, s1: number, stand: Stand, posts: Post[], hidden: Map<number, Shackle>): THREE.Group {
  const { samples: S, hooks } = race.track, look: Look = LOOKS[stand], out = new THREE.Group();
  hooks.forEach((h, i) => {
    if (!h.to || h.s < s0 || h.s >= s1) return;
    const f = S[h.s], side = h.side || 1, river = stand === 'river';
    const near = posts.filter((x) => x.side === side && Math.abs(x.s - h.s) < 9).sort((a, b) => Math.abs(a.s - h.s) - Math.abs(b.s - h.s))[0] ?? { s: h.s, side, out: river ? 0.9 : 0.4, top: f.wall + (river ? 1.1 : 0.2) };
    const g = S[Math.floor(near.s)], p = new THREE.Vector3().copy(onTrack(g, side * (g.half + near.out), near.top) as THREE.Vector3).addScaledVector(g.fwd as THREE.Vector3, near.s % 1);
    const q = new THREE.Quaternion().copy(qBasis(g.right, g.up, scale(g.fwd, -1)) as THREE.Quaternion), to = new THREE.Vector3().copy(S[h.to.s].p as THREE.Vector3).sub(p).applyQuaternion(q.clone().invert()); // (facing whoever comes)
    const x = new Shackle(p, q, stand, new THREE.Vector2((Math.sign(to.x) || -side) * IRON.lean, 0));
    if (river) x.group.add(new THREE.Mesh(mergeGeometries([bar(look, 0.42, -2.6, 2.65, look.pole), ...[0, 1, 2].map((k) => bar(look, 0.48, -0.5 - k * 0.18, 0.13, look.band))]), painted(look.shade))); // (rock has no posts: a stake in it)
    hidden.set(i, x);
    out.add(x.group);
  });
  return out;
}

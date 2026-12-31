// The sections made for speed: graphite floor, petrol walls under a stout ivory rail, copper clamps with gold rivets; far off, a few floating islands with a windmill.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { floorAt, inCourt, onTrack, sticks, type Court, type Sample } from '../sim/track.ts';
import type { Trap } from '../sim/traps.ts';
import { norm, qBasis, scale, sub, type V3 } from '../sim/vec.ts';
import { DEPTH, floating, inks, luck, MIST, passes, room, type Post } from './place.ts';
import { glsl, INK, SPEED, toon } from './toon.ts';

/** What each piece is painted; the index is its `aFace`. */
const PAINT = { ivory: 0xfff0cd, tan: 0xe6bd90, copper: 0xd0651f, copperDark: 0x9a4115, rivet: 0xffae22, mark: 0x9d90c2, dim: 0x423d5f, petrol: SPEED.wall, navy: SPEED.wallLine, turquoise: 0x18aac6,
  stone: 0xf9e3c4, stoneDark: 0xd9bfae, lavender: 0xa99bbd, sand: 0xe8923f, sandDark: 0xb9632b, wood: 0xa35f32, woodDark: 0x6b3f28, gold: 0xf7b02c, roof: 0x8463b8, roofDark: 0x5b4390, leaf: 0x2f8f57, tile: 0x4fbfda, tileDark: 0x38a5c4, tileJoint: 0x1f7598, redDark: 0x8a2c22, // (the fortress's)
  plank: 0xeba342, plankDark: 0x985127, teal: 0x168b87, bark: 0xa8562b, leafLight: 0x9dcb25, leafDeep: 0x1f7a4c, cap: 0xcf4a2f, white: 0xffffff, grass: 0xb9d52f, fringe: 0x7f9f1a, earthShade: 0x7c3a22, woodPale: 0xf7c069, trunk: 0x7d4a2a, trunkDark: 0x643821, dark: 0x3a2018, boulder: 0xd27431, boulderDark: 0xb9602a, cliff: 0x4f80ba, cliffPale: 0x7ba7d8, // (the meadow's)
  iron: 0x56628a, brass: 0xe9a019,
  red: INK.trap };
export type Ink = keyof typeof PAINT;
export const NAMES = Object.keys(PAINT) as Ink[];
const TONES = NAMES.map((n, i) => `if (vFace > ${i}.0 - 0.5) tone = ${glsl(PAINT[n])};`).join(' ') + ` unshaded = step(${NAMES.indexOf('red')}.0 - 0.5, vFace);`; // (red: as bright out of the sun)
export const painted = (shade: number[], crisp = false) => toon(0xffffff, { shade, crisp, vary: 'float vFace;', vertex: 'vFace = aFace;', paint: TONES });
export const inked = (g: THREE.BufferGeometry, ink: Ink): THREE.BufferGeometry => {
  const f = g.index ? g.toNonIndexed() : g;
  f.deleteAttribute('uv');
  return f.setAttribute('aFace', new THREE.Float32BufferAttribute(new Float32Array(f.attributes.position.count).fill(NAMES.indexOf(ink)), 1));
};

/** As the canyon's in land.ts: floor (0), walls (1), the rest (2). vOn = lat, metre, height, the wall's height there; on the floor, the last two are how closed a tube (+) or a pipe (-) is, 0..1, and how far round, radians. */
export const SPEED_COURSE = `
  if (vFace < 0.5) {
    tone = mix(FLOOR, FLOORDARK, cut(0.5, abs(fract(vOn.y / 14.0) - 0.5) * 2.0) * (1.0 - step(0.01, abs(vOn.z))));
    if (vOn.z > 0.0) { // (a tube, in bands all round it, as the first grey one; far off, where they would flicker, one tone)
      float band = cut(0.5, abs(fract(vOn.y / 14.0) - 0.5) * 2.0);
      tone = mix(FLOOR, ${glsl(0x443e61)}, mix(band, 0.5, far));
    } else tone *= 1.0 - 0.17 * cut(0.5, abs(fract(vOn.w / 1.5708) - 0.5) * 2.0) * step(0.01, -vOn.z); // (a pipe, in staves: wherever you are on it, you see it round)
  }
  else if (vFace < 1.5) {
    tone = mix(WALL, WALLDARK, 1.0 - cut(0.95, vOn.w - vOn.z)); // (in the rail's shade, just under it)
    tone = mix(tone, WALLLINE, 1.0 - cut(0.24, vOn.z));
  } else tone = WALLDARK;`;
/** Half a pipe: one plain violet, and a paler band across it only where each boulder rolls, as wide as it. */
export const bowl = (boulders: { s: number; r: number }[]): string => `
  if (vFace < 0.5) { tone = FLOOR; ${boulders.map(({ s, r }) => `tone = mix(tone, ${glsl(0x756c9c)}, 1.0 - cut(${r.toFixed(2)}, abs(vOn.y - ${s.toFixed(1)})));`).join(' ')} }`;
/** Green, with pairs of white arrows moving slowly on. */
export const SPEED_BOOST = `
  float x = abs(vOn.x), way = fract((vOn.y + x * 0.62 - uTime * 7.0) / 7.0) * 7.0;
  tone = mix(tone, ${glsl(0x3dffa0)}, min(1.0, uLit * 1.5)); // (its chain is alive: lit, in the shade too, brighter still each time it beats)
  tone = mix(tone, ${glsl(0xe4ffd0)}, smoothstep(0.6, 1.2, uLit) * 0.75);
  unshaded = min(1.0, uLit * 1.6);
  float arrows = (cut(0.0, way) - cut(0.95, way)) + (cut(1.9, way) - cut(2.85, way));
  tone = mix(tone, vec3(1.0), arrows * (1.0 - cut(vOn.z * 0.62, x)));
  tone = mix(tone, ${glsl(0x0b8f52)}, cut(vOn.z - 0.22, x));`;

const CLAMP = 18; // m from one clamp to the next
const PIER = 36; // m from one support to the next
const BESIDE = { every: 50, off: 46, over: 36, thick: 1.6 }; // m: the pillars beside a floor that winds
/** The ring over a gap: its radius, and how thick. */
export const RING = [1.25, 0.42] as const;
const SHARP = 0.6; // degrees a metre a bend has to turn to have arrows on its outer wall

/** The rail along both walls, its clamps, the arrows of the sharp bends and the marks on the floor. */
function rails(race: Race, s0: number, s1: number, posts: Post[]): THREE.Mesh {
  const S = race.track.samples, pos: number[] = [], face: number[] = [], v = (p: unknown) => new THREE.Vector3().copy(p as THREE.Vector3);
  const at = (s: number, lat: (f: Sample) => number, up: (f: Sample) => number) => { // (between two samples too)
    const i = Math.min(S.length - 2, Math.floor(s)), p = (f: Sample) => v(onTrack(f, lat(f), up(f)));
    return p(S[i]).lerp(p(S[i + 1]), s - i);
  };
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ink: Ink) => {
    for (const p of [a, b, c]) pos.push(p.x, p.y, p.z), face.push(NAMES.indexOf(ink));
  };
  /** An edge of the floor: where, which way is out, and how high its wall. A split floor has four. */
  interface Edge { lat: (f: Sample) => number; out: number; top: (f: Sample) => number; round?: Court } // (`round`: the wall of a court, its metres those along it, from its left end)
  const outer = (side: number): Edge => ({ lat: (f) => side * f.half, out: side, top: (f) => (bare(f) ? 0.5 : f.wall) }), inner = (side: number): Edge => ({ lat: (f) => side * f.inner, out: -side, top: () => 0.5 });
  const bare = (f: Sample) => !!f.curl && !f.helix, shut = (f: Sample) => f.gap || (bare(f) && (2 * Math.sin(f.half * Math.abs(f.curl))) / Math.abs(f.curl) < 1.7); // (a floor that curls has no wall under its rail; and where its two edges meet, no rail)
  const drops = (s: number) => !!S[s] && !!S[s - 1] && Math.hypot(S[s].p.x - S[s - 1].p.x, S[s].p.y - S[s - 1].p.y, S[s].p.z - S[s - 1].p.z) > 3; // (a floor that goes on well below)
  const ends = (s: number) => !!S[s] && shut(S[s]);
  const size = (top: number) => Math.min(1, top / 1.7); // (a low wall's rail and clamps are thinner)
  const thin = (top: number) => Math.max(0.6, Math.min(1, 0.6 + (top - 0.5) * 0.8)); // (and narrower)
  const clear = (f: Sample) => f.wall - 0.68 * size(f.wall) - 0.24; // m of wall to be seen, from its navy foot to the rail
  /** A bar along a wall. `shape` = its section, [m out from the wall's inside, m over the wall's top], with what each edge is painted. */
  const bar = (from: number, to: number, e: Edge, shape: [number, number, Ink][], end: Ink) => {
    const ring = (s: number) => shape.map(([out, up]) => e.round ? v(inCourt(e.round, s / e.round.r - e.round.ends, e.round.r + out, e.round.f.wall + up)) : at(s, (f) => e.lat(f) + e.out * out * thin(e.top(f)), (f) => e.top(f) + (up < 0 && !bare(f) ? up * size(e.top(f)) : up))), mid = (r: THREE.Vector3[]) => r.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(r.length);
    const flat = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, inside: THREE.Vector3, ink: Ink) => { // (facing away from what is inside)
      const n = b.clone().sub(a).cross(c.clone().sub(a));
      n.dot(a.clone().sub(inside)) > 0 ? tri(a, b, c, ink) : tri(a, c, b, ink);
    };
    const steps = Math.max(1, Math.round(to - from)), rings = Array.from({ length: steps + 1 }, (_, i) => ring(from + ((to - from) * i) / steps));
    // (where the course begins, seen from behind in the menu: a little out, or its end would flicker with the wall's)
    if (!from && !e.round) rings[0].forEach((p, k) => p.addScaledVector(p.clone().sub(rings[1][k]).normalize(), 0.08));
    for (let i = 1; i <= steps; i++) {
      const [a, b] = [rings[i - 1], rings[i]], inside = mid([...a, ...b]);
      shape.forEach(([, , ink], k) => {
        const l = (k + 1) % shape.length;
        flat(a[k], a[l], b[l], inside, ink), flat(a[k], b[l], b[k], inside, ink);
      });
    }
    const inside = mid([...rings[0], ...rings[steps]]);
    for (const r of [rings[0], rings[steps]]) for (let k = 2; k < r.length; k++) flat(r[0], r[k - 1], r[k], inside, end);
  };
  const RAIL: [number, number, Ink][] = [[-0.16, -0.68, 'tan'], [-0.16, -0.14, 'ivory'], [0.1, 0.16, 'ivory'], [0.66, 0.16, 'ivory'], [0.92, -0.14, 'tan'], [0.92, -0.68, 'tan']];
  const HOLD: [number, number, Ink][] = [[-0.34, -1.5, 'copper'], [-0.34, -0.08, 'copper'], [0.02, 0.34, 'copper'], [0.74, 0.34, 'copper'], [1.1, -0.08, 'copper'], [1.1, -1.5, 'copperDark']];
  const bend = (s: number) => { // degrees a metre, + to the right
    if (S[s] && sticks(S[s])) return 0; // (it winds, it doesn't bend)
    const at = Math.min(S.length - 6, Math.max(5, s)), a = S[at - 5], b = S[at + 5];
    return (Math.asin(Math.max(-1, Math.min(1, b.fwd.x * a.right.x + b.fwd.z * a.right.z))) * 180) / Math.PI / 10;
  };
  const clamp = (s: number, e: Edge) => {
    bar(s, s + 1.9, e, HOLD, 'copperDark');
    const { round } = e, f = round ? round.f : S[s + 1], k = size(e.top(f)), turned = round ? (s + 0.95) / round.r - round.ends : 0, out = round ? scale(sub(inCourt(round, turned, 1), round.mid), e.out) : floorAt(f, e.lat(f)).right;
    if (k > 0.4) for (const up of [-0.42, -1.08]) { // two rivets
      const g = new THREE.CylinderGeometry(0.2, 0.25, 0.14, 14).translate(0, 0.06, 0).toNonIndexed(), p = round ? v(inCourt(round, turned, round.r - 0.33, f.wall + up * k)) : at(s + 0.95, (x) => e.lat(x) - e.out * 0.33, (x) => e.top(x) + up * k);
      g.scale(k, 1, k).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v(out).multiplyScalar(-e.out)));
      for (let i = 0; i < g.attributes.position.count; i++) pos.push(g.attributes.position.getX(i) + p.x, g.attributes.position.getY(i) + p.y, g.attributes.position.getZ(i) + p.z), face.push(NAMES.indexOf('rivet'));
    }
  };
  // the inner edges of a floor split in two, from where there is room between them for both rails
  const split = S.findIndex((f, i) => i >= s0 && i < s1 && f.inner > 1.15);
  if (split > 0) {
    let to = split;
    while (S[to + 1].inner > 1.15) to++;
    for (const e of [inner(-1), inner(1)]) {
      bar(split + 0.2, to - 0.2, e, RAIL, 'tan');
      bar(split, split + 2.4, e, HOLD, 'copperDark'), bar(to - 2.4, to, e, HOLD, 'copperDark');
      for (let s = s0 + 9; s < to - 4; s += CLAMP) if (s > split + 4) clamp(s, e);
    }
  }
  const round = race.track.court && race.track.court.open < s1 ? race.track.court : null;
  if (round) { // the wall of the court: one rail all round, a clamp at each end, where the road opens
    const e: Edge = { ...outer(1), round }, long = 2 * round.ends * round.r, n = Math.round(long / CLAMP) * 2;
    bar(0, long, e, RAIL, 'tan');
    for (let i = 0; i <= n; i++) clamp((i / n) * (long - 1.9), e);
    s1 = round.open;
  }
  for (const side of [-1, 1]) {
    const edge = outer(side);
    for (let s = s0; s < s1; ) { // (cut at the gaps)
      if (shut(S[s])) { s++; continue; }
      let to = s;
      while (to < s1 && to < S.length - 1 && !shut(S[to + 1]) && !drops(to + 1)) to++;
      const [first, last] = [ends(s - 1) || drops(s), ends(to + 1) || drops(to + 1)];
      bar(first ? s + 0.2 : s, last ? to - 0.2 : to, edge, RAIL, 'tan');
      // copper where it breaks off, and where it goes on past a gap
      if (first) bar(s, s + 1.4, edge, HOLD, 'copperDark');
      if (last) bar(to - 1.4, to, edge, HOLD, 'copperDark');
      s = to + 1;
    }
    for (let s = s0 + 9; s < s1 - 3; s += CLAMP) {
      if (shut(S[s]) || shut(S[s + 2]) || drops(s + 1) || drops(s + 2)) continue;
      clamp(s, edge);
      if (!bare(S[s]) && !S[s].twist && !S[s].clings) posts.push({ s: s + 0.95, side, out: 0.38, top: S[s + 1].wall + 0.3 });
      // which way it bends, on its outer wall: standing still
      if (Math.abs(bend(s + 9)) > SHARP && Math.sign(bend(s + 9)) !== side) for (const on of [6.5, 13]) {
        const q = (along: number, up: number) => at(s + on + along, (x) => side * (x.half - 0.06), (x) => 0.24 + clear(x) / 2 + up), H = clear(S[s]) * 0.44;
        for (const k of [-1, 1]) {
          const a = q(0, k * H), b = q(2.5 * H, 0), c = q(1.06 * H, 0), d = q(-1.44 * H, k * H);
          for (const [x, y, z] of [[a, b, c], [a, c, d]]) tri(x, y, z, 'ivory'), tri(x, z, y, 'ivory');
        }
      }
    }
    // marks of speed: long, lopsided, near the walls, standing still, never two abreast
    for (let s = s0 + (side < 0 ? 6 : 24), i = 0; s < s1 - 24; s += 34 + Math.round(16 * luck(i + side * 3)), i++) {
      const long = Math.min(s1 - s - 2, (Math.abs(bend(s + 10)) > 1 || S[s].twist ? 24 : 13) + Math.round(7 * luck(i + side * 7 + 20))), // (longer round a tight bend, and where it winds)
        off = 1.5 + 0.8 * luck(i + side * 5 + 40);
      if (S.slice(s, s + long + 1).some((f, i) => f.gap || bare(f) || (i > 0 && drops(s + i))) || race.track.strips.some((k) => k.s0 < s + long && k.s1 > s && side * k.lat + k.half > S[s].half - off - 1) || race.traps.some((t) => t.def.kind === 'arrows' && t.s < s + long && t.s + t.def.rows.length * t.def.size > s)) continue;
      const rim = (j: number, w: number) => at(s + j, (f) => side * (f.half - off - w - 0.05 * j), () => 0.035), wide = (j: number) => 0.62 * (j / long < 0.3 ? j / long / 0.3 : (1 - j / long) / 0.7);
      for (let j = 0; j < long; j++) {
        const [a, b, c, d] = [rim(j, 0), rim(j + 1, 0), rim(j + 1, wide(j + 1)), rim(j, wide(j))];
        if (side > 0) tri(a, b, c, 'mark'), tri(a, c, d, 'mark');
        else tri(a, c, b, 'mark'), tri(a, d, c, 'mark');
      }
    }
  }
  // the lip of a ramp: a band from wall to wall
  for (let s = s0 + 3; s < s1; s++) if (!S[s - 1].gap && (S[s].gap || drops(s))) {
    const q = (back: number, side: number) => at(s - back - 0.01, (f) => side * f.half, () => 0.045);
    const [a, b, c, d] = [q(3, -1), q(3, 1), q(1, 1), q(1, -1)];
    tri(a, b, c, 'ivory'), tri(a, c, d, 'ivory');
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, painted([0.84, 0.8, 0.88]));
  mesh.receiveShadow = true;
  return mesh;
}

/** The great gate the race starts under (not in the globe of the gumball machine: it would stand inside it). */
function start(f: Sample): THREE.Group {
  const out = new THREE.Group(), w = f.half + 1.9, H = 11, all: THREE.BufferGeometry[] = [], box = (x: number, y: number, z: number, at: [number, number, number], ink: Ink) => all.push(inked(new THREE.BoxGeometry(x, y, z).translate(...at), ink));
  for (const x of [-w, w]) {
    box(1.9, H + 8, 1.9, [x, H / 2 - 4, 0], 'ivory');
    for (const y of [1.6, H - 2.6]) box(2.4, 1.3, 2.4, [x, y, 0], 'copper');
    for (const y of [1.6, H - 2.6]) all.push(inked(new THREE.SphereGeometry(0.34, 12, 8).translate(x, y, -1.2), 'rivet'));
  }
  box(w * 2 + 4.4, 1, 2.6, [0, H + 0.4, 0], 'ivory');
  for (const x of [-w * 0.5, w * 0.5]) box(1.5, 3.1, 2.9, [x, H - 0.8, 0], 'copper');
  for (const x of [-w * 0.5, w * 0.5]) for (const y of [H - 0.1, H - 1.5]) all.push(inked(new THREE.SphereGeometry(0.3, 12, 8).translate(x, y, -1.45), 'rivet'));
  out.add(new THREE.Mesh(mergeGeometries(all), painted(SPEED.shade)), new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 3, 2.2, 1.8).translate(0, H - 1, 0), toon(SPEED.wall, { shade: SPEED.shade })));
  out.traverse((o) => (o.castShadow = true));
  out.position.copy(f.p);
  out.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd));
  return out;
}

/** Pillars standing in the clouds, each with its top where its matrix says: petrol, with copper joints, or in other paints. */
export function pillars(spots: THREE.Matrix4[], [shaft, joint]: [Ink, Ink] = ['petrol', 'copper']): THREE.InstancedMesh {
  const parts = [inked(new THREE.CylinderGeometry(1, 1, DEPTH, 12).translate(0, -DEPTH / 2, 0), shaft), inked(new THREE.CylinderGeometry(2.4, 1.2, 1.6, 12).translate(0, -0.8, 0), joint)];
  for (let y = 14; y < 70; y += 14) parts.push(inked(new THREE.CylinderGeometry(1.3, 1.3, 1.2, 12).translate(0, -y, 0), joint));
  const mesh = new THREE.InstancedMesh(mergeGeometries(parts), toon(0xffffff, { shade: SPEED.shade, vary: 'float vFace; vec4 vOn;', vertex: 'vFace = aFace; vOn = vec4(cameraPosition.y - at.y, at.x + at.z, 0.0, 0.0);', paint: `${TONES} ${inks(SPEED, MIST)} tone = mix(tone, ${glsl(SPEED.below)}, 0.5 * cut(70.0, mist) + 0.5 * cut(84.0, mist)); unshaded = cut(58.0, mist);` }), spots.length);
  spots.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.frustumCulled = false;
  return mesh;
}
/** How high a pillar under metre `s` may come without its top, 2.4 m wide, showing through the floor: over a hump, or right over on a floor that tips. */
export function under(race: Race, s: number): number {
  const S = race.track.samples, WIDE = 2.6, tips = race.tiltAt(s);
  if (tips) return S[s].p.y - 0.9 - WIDE * Math.tan(tips.steepest(s)) - 1;
  return Math.min(...S.slice(Math.max(0, s - 3), s + 4).map((f) => f.p.y - (WIDE * Math.abs(f.right.y)) / f.up.y)) - 0.9;
}
/** What holds the course up. None where it would cross the course below, nor under a floor that winds: you roll there too. */
export function piers(race: Race, s0: number, s1: number): THREE.Matrix4[] {
  const S = race.track.samples, spots: THREE.Matrix4[] = [], { court } = race.track;
  if (court && court.open < s1) spots.push(new THREE.Matrix4().makeTranslation(court.mid.x, court.mid.y - 1.1, court.mid.z));
  for (let s = s0 + 14; s < s1; s += PIER) {
    const a = S[s];
    if (!a.gap && !a.shaft && a.fwd.y > -0.45 && !sticks(a) && !passes(S, a.p, 2.5, (b, j) => Math.abs(j - s) > 30 && b.p.y < a.p.y)) spots.push(new THREE.Matrix4().makeTranslation(a.p.x, under(race, s), a.p.z));
  }
  return spots;
}

const BRIDGE = { over: 11, out: 1.7, back: 3, run: 74, sag: 5, every: 9 }; // m: how much higher than its rings its pylons are, how far outside the wall and from the gap; how far on the cables come down; how much they hang; from one hanger to the next
/** A bridge hung over a gap, its middle missing: two pairs of pylons, the cables from one to the other, and from them its rings. */
function bridge(race: Race, rings: Race['track']['hooks'], a: number, b: number): THREE.Object3D[] {
  const S = race.track.samples, all: THREE.BufferGeometry[] = [], v = (p: V3) => new THREE.Vector3().copy(p), { over: clear, out, back, sag, every } = BRIDGE, high = clear + Math.max(...rings.map((h) => h.p.y - h.foot.y));
  const rope = (points: THREE.Vector3[], r: number, ink: Ink) => all.push(inked(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 3, r, 8), ink));
  const near = S[a - back], far = S[b + back], top = (f: Sample, side: number) => v(onTrack(f, side * (f.half + out), 0)).add(new THREE.Vector3(0, high, 0));
  const pylons = [near, far].flatMap((f) => [-1, 1].map((side) => top(f, side)));
  for (const side of [-1, 1]) {
    const [p, q] = [top(near, side), top(far, side)];
    // from the floor up to a pylon, ever steeper, with its hangers
    for (const [f0, on] of [[a - back, -1], [b + back, 1]]) {
      // (halfway along a short piece at most: from there on they are the next bridge's)
      let run = 0;
      while (run < BRIDGE.run && S[f0 + on * run] && !S[f0 + on * run].gap) run++;
      if (run < BRIDGE.run) run = Math.floor(run / 2);
      const at = (d: number) => { // d = m from the pylon
        const f = S[f0 + on * d], k = 1 - d / run;
        return v(onTrack(f, side * (f.half + 0.45 + (out - 0.45) * k ** 2), f.wall)).add(new THREE.Vector3(0, (high - f.wall) * k ** 2, 0));
      };
      rope(Array.from({ length: 13 }, (_, i) => at(Math.round((i * run) / 12))), 0.26, 'copper');
      for (let d = every; d < run - 12; d += every) {
        const f = S[f0 + on * d];
        rope([at(d), v(onTrack(f, side * (f.half + 0.45), f.wall))], 0.1, 'navy');
      }
    }
    // over the gap, and from it to each ring
    const over = (k: number) => p.clone().lerp(q, k).add(new THREE.Vector3(0, -sag * 4 * k * (1 - k), 0)), flat = (x: THREE.Vector3) => Math.hypot(x.x - p.x, x.z - p.z);
    rope(Array.from({ length: 13 }, (_, i) => over(i / 12)), 0.26, 'copper');
    for (const { p: ring } of rings) {
      const k = near.fwd.x * (ring.x - near.p.x) + near.fwd.z * (ring.z - near.p.z), hold = over(Math.min(1, k / Math.hypot(near.fwd.x, near.fwd.z) / flat(q))), grip = v(ring).add(hold.clone().sub(ring).normalize().multiplyScalar(RING[0] + RING[1]));
      rope([hold, grip], 0.17, 'copper');
      for (const [p, r] of [[hold, 0.6], [grip, 0.42]] as const) all.push(inked(new THREE.SphereGeometry(r, 14, 10).translate(p.x, p.y, p.z), 'copper'));
    }
  }
  // the first pair, joined high up: a gate with the ring in it (over the others, it would only be in the way of seeing it)
  const f = near, w = f.half + out, turn = new THREE.Quaternion().copy(qBasis(scale(f.right, -1), { x: 0, y: 1, z: 0 }, norm({ x: f.fwd.x, y: 0, z: f.fwd.z }))), put = (g: THREE.BufferGeometry, ink: Ink) => all.push(inked(g.translate(0, high - 3.4, 0).applyQuaternion(turn).translate(f.p.x, f.p.y, f.p.z), ink));
  put(new THREE.BoxGeometry(w * 2, 1.5, 1.2), 'petrol');
  for (const x of [-w * 0.45, w * 0.45]) put(new THREE.BoxGeometry(1.3, 1.9, 1.6).translate(x, 0, 0), 'copper');
  return [new THREE.Mesh(mergeGeometries(all), painted(SPEED.shade)), pillars(pylons.map((p) => new THREE.Matrix4().makeTranslation(p.x, p.y + 0.4, p.z)))];
}

/** A post to go round, as wide as what you hit: petrol, a copper ring and an ivory top (ivory = hard). */
export function post({ def }: Trap): THREE.Mesh | null {
  if (def.kind !== 'pin') return null;
  const { r, tall = 2.2 } = def, tube = (k: number, from: number, to: number, ink: Ink) => inked(new THREE.CylinderGeometry(r * k, r * k, to - from, 20).translate(0, (from + to) / 2, 0), ink);
  const mesh = new THREE.Mesh(mergeGeometries([tube(1, 0, tall, 'petrol'), tube(1.04, 0, 0.2, 'navy'), tube(1.08, tall - 0.75, tall - 0.42, 'copper'), tube(1.12, tall - 0.42, tall + 0.04, 'ivory')]), painted(SPEED.shade));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

const CHEQUERS = (x: string, y: string) => `tone = mix(${glsl(0xfff0cd)}, ${glsl(0x232b48)}, mod(floor(${x}) + floor(${y}), 2.0));`;
/** The finish: a chequered line, a chequered board on ivory posts, and a few flags on the way to it. */
function finish(race: Race): THREE.Group {
  const S = race.track.samples, at = race.track.finish, out = new THREE.Group(), f = S[at], w = f.half + 1.6, H = 9, all: THREE.BufferGeometry[] = [];
  const stand = (o: THREE.Object3D, s: Sample) => (o.position.copy(s.p), o.quaternion.copy(qBasis(scale(s.right, -1), s.up, s.fwd)), out.add(o));
  for (const x of [-w, w]) {
    all.push(inked(new THREE.BoxGeometry(1.5, H + 8, 1.5).translate(x, H / 2 - 4, 0), 'ivory'));
    for (const y of [1.4, H - 2.9]) all.push(inked(new THREE.BoxGeometry(1.9, 1, 1.9).translate(x, y, 0), 'copper'), inked(new THREE.SphereGeometry(0.28, 12, 8).translate(x, y, -0.96), 'rivet'));
  }
  all.push(inked(new THREE.BoxGeometry(w * 2 + 3, 0.6, 2).translate(0, H + 0.3, 0), 'ivory'));
  const gate = new THREE.Group(), cell = (w * 2) / 18;
  gate.add(new THREE.Mesh(mergeGeometries(all), painted(SPEED.shade)));
  gate.add(new THREE.Mesh(new THREE.BoxGeometry(w * 2, cell * 2, 1).translate(0, H - cell, 0), toon(0xffffff, { shade: [0.9, 0.88, 0.94], vary: 'vec4 vOn;', vertex: 'vOn = vec4(position, 0.0);', paint: CHEQUERS(`vOn.x / ${cell.toFixed(4)} + 0.001`, `(vOn.y - ${H.toFixed(1)}) / ${cell.toFixed(4)} + 0.001`) })));
  gate.traverse((o) => (o.castShadow = true));
  stand(gate, f);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(f.half * 2, 3).rotateX(-Math.PI / 2).translate(0, 0.05, 1.5), toon(0xffffff, { shade: SPEED.shade, vary: 'vec4 vOn;', vertex: 'vOn = vec4(position, 0.0);', paint: CHEQUERS('vOn.x + 50.0', 'vOn.z + 0.001') }));
  line.receiveShadow = true;
  stand(line, f);
  const cloth = new THREE.Shape([[0, 0], [3.4, 0.25], [2.6, 0.95], [3.4, 1.65], [0, 1.9]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const back of [70, 30]) for (const side of [-1, 1]) {
    const s = S[at - back], x = -side * (s.half + 1.3), g = new THREE.Group(), flag = new THREE.ExtrudeGeometry(cloth, { depth: 0.12, bevelEnabled: false });
    if (side > 0) flag.rotateY(Math.PI); // (each streaming outward)
    g.add(new THREE.Mesh(mergeGeometries([inked(new THREE.CylinderGeometry(0.2, 0.2, 9, 10).translate(x, 3, 0), 'petrol'), inked(new THREE.SphereGeometry(0.36, 12, 8).translate(x, 7.6, 0), 'rivet'), inked(flag.translate(x, 5.3, 0), 'ivory')]), painted([0.84, 0.8, 0.88])));
    stand(g, s);
  }
  const { court } = race.track;
  if (court) for (const side of [-1, 1]) {
    const g = salute();
    g.position.copy(inCourt(court, side * court.ends, court.r + 0.4, f.wall));
    g.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side * 0.9)); // (toward the court)
    out.add(g);
  }
  return out;
}
/** A copper cannon on the wall, where the court opens: only drawn. */
function salute(): THREE.Mesh {
  const barrel = [[0, -1.5], [0.7, -1.5], [0.95, -1.1], [0.95, -0.5], [0.72, 1.7], [0.72, 1.9], [0.98, 1.9], [0.98, 2.5], [0.66, 2.5]].map(([x, y]) => new THREE.Vector2(x, y)), tip = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2 - 0.75).translate(0, 1.7, 0);
  const all = [tip(inked(new THREE.LatheGeometry(barrel, 20), 'copper')), tip(inked(new THREE.CylinderGeometry(1, 1, 0.34, 20).translate(0, -0.2, 0), 'copperDark')), tip(inked(new THREE.CircleGeometry(0.68, 20).rotateX(-Math.PI / 2).translate(0, 2.44, 0), 'navy'))];
  all.push(inked(new THREE.BoxGeometry(1.9, 0.5, 2).translate(0, 0.4, 0), 'copperDark'));
  for (const x of [-1, 1]) all.push(inked(new THREE.BoxGeometry(0.3, 1.5, 1.1).translate(x * 1.08, 1.2, 0), 'copper'), inked(new THREE.SphereGeometry(0.34, 14, 10).translate(x * 1.24, 1.7, 0), 'rivet'));
  const mesh = new THREE.Mesh(mergeGeometries(all), painted(SPEED.shade));
  mesh.castShadow = true;
  return mesh;
}

type Isle = 'mill' | 'great' | 'stones' | 'grove'; // (every one of them with its windmill)
const NEAR = 1.5; // m from the rail to the island of a great windmill

/** A bridge from one island to another, railed as the course: petrol under stout ivory, copper clamps. */
function link(a: THREE.Vector3, b: THREE.Vector3): { mesh: THREE.Mesh; under: THREE.Vector3 } {
  const on = new THREE.Vector3(b.x - a.x, 0, b.z - a.z), out = new THREE.Vector3(on.z, 0, -on.x).normalize(), all: THREE.BufferGeometry[] = [], long = on.length();
  // level where it leaves each mill, climbing between them
  const at = (k: number, x: number, y: number) => a.clone().addScaledVector(on, k).addScaledVector(out, x + 5 * Math.sin(k * Math.PI)).add(new THREE.Vector3(0, 2.6 + (b.y - a.y) * k * k * (3 - 2 * k) + y, 0));
  const box = (from: number, to: number, n: number, w: number, low: number, high: number, ink: Ink) => {
    const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, n), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(from + (to - from) * (p.getZ(i) + 0.5), p.getX(i) * w, p.getY(i) > 0 ? high : low).toArray());
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    all.push(inked(flat, ink));
  };
  box(0, 1, 24, 3, -1.7, 0, 'petrol'), box(0, 1, 24, 3.5, 0, 1.2, 'ivory');
  for (let m = 13; m < long - 12; m += 11) box((m - 0.7) / long, (m + 0.7) / long, 1, 3.9, -0.7, 1.4, 'copper');
  return { mesh: new THREE.Mesh(mergeGeometries(all), painted(SPEED.shade)), under: at(0.5, 0, -1.6) };
}

export class Speed {
  private mills: ReturnType<typeof island>[] = [];

  *build(race: Race, s0: number, s1: number, into: THREE.Object3D, posts: Post[]): Generator<void, void> {
    const { samples: S, hooks } = race.track, over = hooks.filter((h) => h.s >= s0 && h.s < s1 && h.floats && S[h.s].gap), isles: THREE.Vector4[] = [], beside: THREE.Matrix4[] = [];
    const flies = race.track.rugs.some(({ path: [{ s }] }) => s >= s0 && s < s1);
    into.add(rails(race, s0, s1, posts));
    yield;
    for (let h = 0; h < over.length; ) {
      const b = S.findIndex((f, i) => i > over[h].s && !f.gap), mine = over.slice(h).filter((x) => x.s < b);
      let a = over[h].s;
      while (S[a].gap) a--;
      into.add(...bridge(race, mine, a, b)), (h += mine.length);
    }
    if (race.track.finish >= s0 && race.track.finish < s1) into.add(finish(race));
    if (!s0 && !race.traps.some((t) => t.def.kind === 'globe')) into.add(start(race.track.samples[22]));
    // few and big, now at one side, now at the other: a great windmill right behind the rail, an island further off, two with a bridge from mill to mill, another island
    const free = room(race), links: THREE.Matrix4[] = [];
    const isle = (s: number, side: number, r: number, off: number, up: number, kind: Isle): THREE.Vector3 | null => {
      const f = S[s], p = f && !f.sky && !flies && free(s, side, r, off); // (none where you fly; by a flying carpet, its own: carpet.ts)
      if (!p) return null;
      isles.push(new THREE.Vector4(p.x, 0, p.z, r));
      const at = new THREE.Vector3(p.x, f.p.y + up, p.z);
      const o = island(at, r, s, Math.atan2(-f.fwd.x, -f.fwd.z) - side * 0.45, kind); // (its blades to whoever comes)
      into.add(o.group), this.mills.push(o);
      return at;
    };
    for (let s = s0 + 45, i = 0; s < s1 + 30; s += 85, i++) {
      yield;
      const side = i % 2 ? 1 : -1, l = (n: number) => luck(i + s0 + n), what = (i + Math.floor(s0 / 100)) % 4, far = () => isle(s + 25, side, 13 + 7 * l(3), 16 + 22 * l(9), -5 + 8 * l(5), (['grove', 'stones'] as const)[Math.floor(i / 2) % 2]);
      if (what === 0) {
        // (none where balls come flying, nor by a floor that winds)
        const calm = S[s] && !sticks(S[s]) && !S[s].gap && !race.traps.some((t) => t.def.kind === 'gate' && Math.abs(t.s - s) < 100);
        if (!calm || !(isle(s, side, 14, NEAR, -3, 'great') ?? isle(s, -side, 14, NEAR, -3, 'great'))) far();
      } else if (what === 2) {
        const off = 13 + 8 * l(9), a = isle(s, side, 11 + 2 * l(3), off, -4, 'mill'), b = a && isle(s + 62, side, 13 + 2 * l(4), off + 6, 7, 'mill');
        if (!a) far();
        if (a && b) {
          const clear = [0.25, 0.5, 0.75].every((k) => S.every((f) => Math.hypot(f.p.x - a.x - (b.x - a.x) * k, f.p.z - a.z - (b.z - a.z) * k) > f.half + 5));
          if (clear) {
            const { mesh, under } = link(a, b);
            into.add(mesh), links.push(new THREE.Matrix4().setPosition(under));
          }
        }
      } else far();
    }
    // beside a floor that winds, pillars standing still: against them you see it turn
    for (let s = s0; s < s1; s += BESIDE.every) for (const side of [-1, 1]) {
      const f = S[s], { every: _, off, over: up, thick } = BESIDE, p = new THREE.Vector3(-f.fwd.z, 0, f.fwd.x).normalize().multiplyScalar(side * off).add(f.core as THREE.Vector3);
      if ((f.twist || f.helix || f.clings) && !f.loops && !isles.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.w + 4) && !passes(S, p, 6, (_, j) => Math.abs(j - s) > 12)) beside.push(new THREE.Matrix4().makeScale(thick, 1, thick).setPosition(p.x, p.y + up, p.z));
    }
    yield;
    const spots = beside.concat(links, over.length ? [] : piers(race, s0, s1));
    if (spots.length) into.add(pillars(spots));
  }
  update(time: number): void {
    for (const { blades, pace } of this.mills) blades.rotation.z = time * pace;
  }
}

/** A floating island with trees and a windmill; a great one, or a smaller one among tall stones or more trees. */
export function island(at: THREE.Vector3, r: number, seed: number, turned: number, kind: Isle): { group: THREE.Group; blades: THREE.Object3D; pace: number } {
  const shade = SPEED.shade, g = floating(r, seed, shade), add = (q: THREE.BufferGeometry, color: number, into: THREE.Object3D = g) => into.add(new THREE.Mesh(q, toon(color, { shade })));
  const blades = new THREE.Group();
  {
    const mill = new THREE.Group(), big = { great: 1.3, mill: 1.15, stones: 0.9, grove: 1.2 }[kind], H = r * 0.95 * big, w = r * 0.27 * big, turn = (o: [number, number][], n = 10) => toCreasedNormals(new THREE.LatheGeometry(o.map(([x, y]) => new THREE.Vector2(x, y)), n), 0.3);
    const parts = [inked(turn([[w * 1.35, 0], [w * 0.92, H * 0.68], [w * 0.92, H * 0.8]]), 'ivory'), ...Array.from({ length: 10 }, (_, i) => inked(new THREE.SphereGeometry(w * 0.09, 8, 6).translate(w * 1.03, H * 0.73, 0).rotateY((i / 10) * 2 * Math.PI), 'rivet')), inked(turn([[w * 0.95, H * 0.78], [w * 1.18, H * 0.78], [w * 1.18, H * 0.82], [w, H * 0.82]]), 'ivory'), inked(turn([[w * 1.12, H * 0.8], [w * 1.12, H * 0.87], [w * 0.9, H], [w * 0.4, H * 1.12], [0, H * 1.15]]), 'copper'), inked(new THREE.CylinderGeometry(w * 0.36, w * 0.36, w * 0.8, 12).rotateX(Math.PI / 2).translate(0, H * 0.98, w * 1.1), 'copperDark')];
    mill.add(new THREE.Mesh(mergeGeometries(parts), painted(shade)));
    add(turn([[w * 1.03, H * 0.68], [w * 1.03, H * 0.78]]), SPEED.wall, mill);
    const L = r * 0.72 * big, leaf = new THREE.Shape([new THREE.Vector2(-L * 0.07, L * 0.12), new THREE.Vector2(-L * 0.2, L * 0.9), new THREE.Vector2(-L * 0.13, L), new THREE.Vector2(L * 0.13, L), new THREE.Vector2(L * 0.2, L * 0.9), new THREE.Vector2(L * 0.07, L * 0.12)]);
    blades.add(new THREE.Mesh(mergeGeometries([0, 1, 2, 3].map((k) => inked(new THREE.ExtrudeGeometry(leaf, { depth: L * 0.035, bevelEnabled: false }).rotateZ((k * Math.PI) / 2 + 0.5), 'ivory')).concat(inked(new THREE.SphereGeometry(w * 0.34, 12, 8), 'copper'))), painted(shade)));
    blades.position.set(0, H * 0.98, w * 1.55);
    mill.add(blades);
    mill.position.set(kind === 'stones' ? -r * 0.34 : kind === 'grove' ? r * 0.1 : 0, r * 0.08, kind === 'stones' ? r * 0.2 : kind === 'grove' ? r * 0.12 : 0);
    g.add(mill);
  }
  if (kind === 'stones') for (const [x, z, k] of [[0.2, -0.4, 1], [0.52, -0.12, 0.62], [0.36, 0.3, 0.4]]) {
    const stone = new THREE.CylinderGeometry(r * 0.11 * k, r * 0.25 * k, r * 1.15 * k, 6).rotateZ(0.1 - x * 0.4).toNonIndexed();
    stone.computeVertexNormals();
    add(stone.translate(x * r, r * (0.5 * k + 0.05), z * r), 0x7ba7d8);
  }
  for (let k = 0; k < (kind === 'grove' ? 5 : 2 + (seed % 2)); k++) {
    const a = (k + 0.3 * luck(seed + k)) * (kind === 'grove' ? 1.3 : 2.1) + 0.7, far = r * (kind === 'grove' ? 0.2 + 0.45 * luck(seed + k * 5) : 0.68), big = r * ((kind === 'grove' ? 0.3 : 0.2) + 0.09 * luck(seed + k * 3)), tree = new THREE.Group();
    add(new THREE.CylinderGeometry(big * 0.13, big * 0.26, big * 1.1, 6).translate(0, big * 0.5, 0), 0x8a4a26, tree);
    const top = (y: number, k1: number) => new THREE.IcosahedronGeometry(big * k1, 1).scale(1, 0.42, 1).translate(0, y, 0);
    add(mergeGeometries([top(big * 1.05, 0.95), top(big * 1.38, 0.62)]), 0x2f9a55, tree);
    tree.position.set(Math.cos(a) * far, r * 0.05, Math.sin(a) * far);
    g.add(tree);
  }
  g.position.copy(at);
  g.rotation.y = turned;
  return { group: g, blades, pace: 0.5 + 0.3 * luck(seed + 2) };
}

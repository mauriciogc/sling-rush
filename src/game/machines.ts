// The machines on the speed sections: the low spinners, the sliding bumpers, the tiles with arrows, the fans and the boulders.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { HAND, trapParts, type Trap } from '../sim/traps.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { luck } from './place.ts';
import { inked, painted, pillars, type Ink } from './speed.ts';
import { glsl, INK, SPEED, toon } from './toon.ts';
import { curl, gusts, type Stroke } from './wind.ts';

const steel = painted(SPEED.shade, true), red = toon(INK.trap, { shade: SPEED.shade, crisp: true });
const lathe = (outline: [number, number][], ink: Ink, faces = 28) => inked(toCreasedNormals(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), faces), 0.5), ink);

/** A low spinner, as big as what you hit: two red arms, stouter toward their round ends, in a copper hub. */
export function spinner({ def }: Trap): THREE.Group | null {
  if (def.kind !== 'spinner') return null;
  const g = new THREE.Group(), R = 0.44, long = def.arm - R, round = Array.from({ length: 9 }, (_, i): THREE.Vector2 => new THREE.Vector2(R * Math.cos((i / 8) * (Math.PI / 2)), long + R * Math.sin((i / 8) * (Math.PI / 2))));
  const arm = new THREE.LatheGeometry([new THREE.Vector2(0.28, 0.6), ...round], 20).rotateZ(-Math.PI / 2);
  g.add(new THREE.Mesh(mergeGeometries([arm, arm.clone().rotateY(Math.PI)]).translate(0, 0.65, 0), red));
  const collar = (side: number) => inked(new THREE.CylinderGeometry(0.46, 0.46, 0.5, 20).rotateZ(Math.PI / 2).translate(side * 0.95, 0.65, 0), 'copperDark');
  g.add(new THREE.Mesh(mergeGeometries([
    lathe([[0.98, 0], [0.98, 0.16], [0.84, 0.16]], 'navy'), lathe([[0.82, 0.16], [0.82, 1.4], [0.94, 1.4], [0.94, 1.62], [0.7, 1.84], [0, 1.94]], 'copper'), lathe([[0.3, 1.86], [0.26, 2.04], [0, 2.08]], 'rivet', 16), collar(-1), collar(1),
  ]), steel));
  return shaded(g);
}

/** A hand of the clock, as big as what you hit: a copper beam from the hub, over the wall, and an elbow down to a red bar with round ends, low across the road. */
export function hand(trap: Trap): THREE.Group | null {
  const { def, reach } = trap;
  if (def.kind !== 'hand') return null;
  const g = new THREE.Group(), R = 0.44, HIGH = 3.4, from = reach - def.half, elbow = from + 0.5, round = (end: number): THREE.Vector2[] => Array.from({ length: 9 }, (_, i) => new THREE.Vector2(R * Math.cos((i / 8 - (end < 0 ? 1 : 0)) * (Math.PI / 2)), end * (def.half - R) + R * Math.sin((i / 8 - (end < 0 ? 1 : 0)) * (Math.PI / 2))));
  g.add(new THREE.Mesh(new THREE.LatheGeometry([...round(-1), ...round(1)], 20).rotateZ(-Math.PI / 2).translate(reach, HAND.over, 0), red));
  g.add(new THREE.Mesh(mergeGeometries([
    inked(new THREE.CylinderGeometry(0.55, 1.5, elbow - 4, 16).rotateZ(-Math.PI / 2).translate((elbow + 4) / 2, HIGH, 0), 'copper'),
    inked(new THREE.SphereGeometry(0.72, 16, 12).translate(elbow, HIGH, 0), 'rivet'), inked(new THREE.CylinderGeometry(0.4, 0.4, HIGH - HAND.over, 14).translate(elbow, (HIGH + HAND.over) / 2, 0), 'copper'),
    ...[0.3, 0.6, 0.9].map((k) => inked(new THREE.CylinderGeometry(1.75 - 0.95 * k, 1.75 - 0.95 * k, 0.7, 16).rotateZ(Math.PI / 2).translate(4 + (elbow - 4) * k, HIGH, 0), 'copperDark')),
  ]), steel));
  return shaded(g);
}

/** The middle of the clock, still: a great copper drum, a mast up over the road to be seen from anywhere in the turn, on a petrol column that goes down out of sight. */
export function hub(trap: Trap): THREE.Group | null {
  if (trap.def.kind !== 'hand' || !trap.def.hub) return null;
  const g = new THREE.Group();
  g.add(new THREE.Mesh(mergeGeometries([
    inked(new THREE.CylinderGeometry(3.6, 4.4, 90, 28).translate(0, -46, 0), 'petrol'), lathe([[6.4, -2.4], [6.4, -0.6], [5.6, 0]], 'copperDark'), lathe([[5.4, -0.6], [5.4, 5.6], [5.9, 5.6], [5.9, 6.8], [4.4, 8], [2.6, 9], [2.2, 23], [3.4, 23.4], [3.4, 24.4], [0, 25]], 'copper'), inked(new THREE.SphereGeometry(2.3, 20, 14).translate(0, 26.4, 0), 'rivet'),
  ]), steel));
  return shaded(g);
}

/** A bumper sliding from side to side, as big as what you hit: a red pad held between two copper ends, an ivory cap (hard), on a carriage. `rail` = the groove in the floor it runs along, which stays still. */
export function bumper({ def }: Trap): { body: THREE.Group; rail: THREE.Mesh } | null {
  if (def.kind !== 'slider') return null;
  const [{ hx, hy, hz }] = trapParts(def) as { hx: number; hy: number; hz: number }[], END = 0.62, H = hy * 2;
  /** A bar along x, from `a` to `b`; `side` = half its section, bottom up: [m from its middle, m up]. */
  const bar = (a: number, b: number, side: [number, number][], ink: Ink) => inked(new THREE.ExtrudeGeometry(new THREE.Shape([...side, ...side.map(([z, y]): [number, number] => [-z, y]).reverse()].map(([z, y]) => new THREE.Vector2(z, y))), { depth: b - a, bevelEnabled: false }).rotateY(Math.PI / 2).translate(a, 0, 0), ink);
  const parts = [bar(-hx + 0.1, hx - 0.1, [[hz - 0.2, 0.04], [hz - 0.2, 0.3]], 'navy')], x = hx - END;
  // the pad, in two rolls with a seam between
  for (const y of [0.28, 0.95]) parts.push(bar(-x, x, [[hz - 0.2, y], [hz - 0.06, y + 0.16]], 'redDark'), bar(-x, x, [[hz - 0.06, y + 0.16], [hz - 0.06, y + 0.5], [hz - 0.2, y + 0.64]], 'red'));
  parts.push(bar(-x, x, [[hz - 0.26, 0.9], [hz - 0.26, 0.97]], 'redDark'), bar(-x, x, [[hz - 0.1, 1.59], [hz - 0.1, H - 0.14], [hz - 0.26, H - 0.02]], 'ivory'));
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-hx, -x] : [x, hx];
    parts.push(bar(a, b, [[hz - 0.04, 0.12], [hz, 0.3], [hz, H - 0.3], [hz - 0.3, H]], 'copper'));
    for (const face of [-1, 1]) for (const y of [0.55, 1.42]) parts.push(inked(new THREE.CylinderGeometry(0.13, 0.17, 0.1, 14).rotateX((face * Math.PI) / 2).translate((a + b) / 2, y, face * (hz + 0.04)), 'rivet'));
  }
  const body = new THREE.Group();
  body.add(new THREE.Mesh(mergeGeometries(parts), steel));
  const far = def.travel + hx - 0.5, flat = (half: number, wide: number, up: number, ink: Ink, at = 0) => inked(new THREE.BoxGeometry(half * 2, up, wide * 2).translate(at, up / 2, 0), ink);
  const rail = new THREE.Mesh(mergeGeometries([flat(far, 0.46, 0.05, 'tan'), flat(far, 0.3, 0.07, 'navy'), flat(0.24, 0.62, 0.1, 'copper', -far), flat(0.24, 0.62, 0.1, 'copper', far)]), steel);
  rail.receiveShadow = true;
  return { body: shaded(body), rail };
}

/** A piano key: a red block held between two copper ends under an ivory cap, as the boards; and `rail`, what stays in the floor: its frame, with the red of the cap showing in it. */
export function key({ def }: Trap): { body: THREE.Group; rail: THREE.Mesh } | null {
  if (def.kind !== 'key') return null;
  const { half, hz, high } = def, END = 0.5, x = half - END, box = (w: number, h: number, d: number, at: number, y: number, ink: Ink, z = 0) => inked(new THREE.BoxGeometry(w * 2, h, d * 2).translate(at, y - h / 2, z), ink), parts = [box(x, high - 0.36, hz - 0.1, 0, -0.36, 'red'), box(x, 0.12, hz - 0.08, 0, -high + 0.3, 'redDark'), box(x, 0.36, hz - 0.04, 0, 0, 'ivory')];
  for (const side of [-1, 1]) {
    parts.push(box(END / 2, high, hz, side * (half - END / 2), 0.03, 'copper'));
    for (const face of [-1, 1]) for (const y of [-0.42, -1.08]) parts.push(inked(new THREE.CylinderGeometry(0.13, 0.17, 0.1, 14).rotateX((face * Math.PI) / 2).translate(side * (half - END / 2), y, face * (hz + 0.04)), 'rivet'));
  }
  const body = new THREE.Group(), out = 0.1, rail = new THREE.Mesh(mergeGeometries([box(half + out, 0.03, hz + 0.34, 0, 0.03, 'copper'), box(half + out - 0.06, 0.03, hz + 0.24, 0, 0.045, 'navy'), box(half - 0.2, 0.03, hz - 0.12, 0, 0.06, 'red')]), steel);
  body.add(new THREE.Mesh(mergeGeometries(parts), steel));
  rail.receiveShadow = true;
  return { body: shaded(body), rail };
}

const WAYS = { F: { turn: 0, tile: 'on' }, L: { turn: Math.PI / 2, tile: 'aside' }, B: { turn: Math.PI, tile: 'back' }, R: { turn: -Math.PI / 2, tile: 'aside' } } as const;
/** What each piece is painted; the index is its `aFace`. Of each plate: its face, and its lower edge, in the shade. */
const PLATE = { seat: SPEED.wallLine, frame: 0x7a72a0, on: INK.boost, onLow: 0x0b8f52, aside: 0xe9a92c, asideLow: 0xb9772a, back: INK.trap, backLow: 0x7d2920, arrow: 0xfff0cd };
const PLATES = Object.keys(PLATE);
/** Plates let into the floor, each with where it takes you: green on, yellow aside, red back. A machine as the rest: the plate standing in a plain violet frame, an ivory arrow standing on it. All one mesh. */
export function arrows({ def }: Trap): THREE.Mesh | null {
  if (def.kind !== 'arrows') return null;
  const { rows, size } = def, k = size * 0.34, h = size / 2, all: THREE.BufferGeometry[] = [];
  const arrow = new THREE.Shape([[-0.3, -0.92], [0, -0.72], [0.3, -0.92], [0.3, 0.02], [0.84, 0.02], [0, 0.98], [-0.84, 0.02], [-0.3, 0.02]].map(([x, y]) => new THREE.Vector2(x * k, y * k)));
  const plate = (r: number, c: number) => new THREE.Shape([[c - r, -r], [r - c, -r], [r, c - r], [r, r - c], [r - c, r], [c - r, r], [-r, r - c], [-r, c - r]].map(([x, y]) => new THREE.Vector2(x, y)));
  rows.forEach((row, r) => [...row].forEach((way, col) => {
    const w = WAYS[way as keyof typeof WAYS], x = (row.length / 2 - col - 0.5) * size, z = (r + 0.5) * size;
    /** Flat, `up` over the floor; `low` = nearer to whoever comes, as the front of something that stands. */
    const lay = (shape: THREE.Shape, ink: string, up: number, turn: number, low = 0) => {
      const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).rotateY(Math.PI + turn).translate(x, up, z - low);
      all.push(g.setAttribute('aFace', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(PLATES.indexOf(ink)), 1)));
    };
    lay(plate(h, 0.01), 'frame', 0.05, 0), lay(plate(h - 0.3, 0.7), 'seat', 0.07, 0);
    lay(plate(h - 0.46, 0.7), `${w.tile}Low`, 0.09, 0, 0.08), lay(plate(h - 0.46, 0.7), w.tile, 0.11, 0, -0.08);
    lay(arrow, `${w.tile}Low`, 0.13, w.turn, 0.24), lay(arrow, 'arrow', 0.15, w.turn);
  }));
  const mesh = new THREE.Mesh(mergeGeometries(all), toon(0xffffff, { shade: SPEED.shade, vary: 'float vFace;', vertex: 'vFace = aFace;', paint: Object.values(PLATE).map((x, i) => `if (vFace > ${i}.0 - 0.5) tone = ${glsl(x)};`).join(' ') }));
  mesh.receiveShadow = true;
  return mesh;
}

/** Blades round a hub, facing +y: broad and well pitched, so they are seen from the side too. */
function rotor(r: number, n: number, pitch: number, hub: THREE.BufferGeometry[]): THREE.Group {
  const g = new THREE.Group(), leaf = new THREE.Shape([[-0.1, 0.12], [-0.3, 0.8], [-0.22, 0.95], [0.22, 0.95], [0.3, 0.8], [0.1, 0.12]].map(([x, y]) => new THREE.Vector2(x * r, y * r)));
  const one = new THREE.ExtrudeGeometry(leaf, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06).rotateY(pitch).rotateX(Math.PI / 2);
  g.add(new THREE.Mesh(mergeGeometries([...Array.from({ length: n }, (_, i) => inked(one.clone().rotateY((i / n) * 2 * Math.PI), 'turquoise')), ...hub]), steel));
  return g;
}
const ACROSS = { deep: 4.4, up: 0.9, strokes: 9, blow: { pace: 44, tail: 15, rest: 17, wide: 0.13 } }; // m: the drum of a fan beside the course, how high it stands
const RIM = { held: 1.45, out: 2, over: 1.5, strokes: 14 }; // one that blows into a deep U: rad up the wall across where it holds you, m out of the rim and over it
const UP = { strokes: 6, blow: { pace: 30, tail: 9, rest: 10, wide: 0.1 } };

/** A fan and its wind. Beside the course, a turbine facing straight across it: a deep ivory drum, the blades just inside its mouth. In the floor, flat in an ivory rim. */
export function fan(trap: Trap, race: Race, clock: { value: number }): { body: THREE.Group; blades: THREE.Object3D } | null {
  const { def, lat, s } = trap;
  if (def.kind !== 'fan') return null;
  const { r, len } = def, body = new THREE.Group(), strokes: Stroke[] = [], v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), l = (i: number, n: number) => luck(s + i * 3.1 + n);
  if (def.up) {
    const blades = rotor(r * 0.96, 5, 0, [lathe([[r * 0.24, 0], [r * 0.24, 0.1], [r * 0.12, 0.2], [0, 0.22]], 'copper')]);
    blades.position.y = 0.09;
    body.add(blades, new THREE.Mesh(mergeGeometries([lathe([[r, 0.04], [0, 0.04]], 'navy', 48), lathe([[r + 0.42, 0], [r + 0.34, 0.16], [r + 0.04, 0.2], [r - 0.04, 0.04]], 'ivory', 48)]), steel));
    // up, and then on, as it takes you
    for (let i = 0; i < UP.strokes; i++) {
      const a = (i / UP.strokes) * 2 * Math.PI, x = Math.cos(a) * r * 0.65, z = Math.sin(a) * r * 0.65, high = 6 + 3 * l(i, 0), top = v(x, high, z + 6);
      strokes.push({ line: [v(x, 0.2, z), v(x, high * 0.5, z + 0.4), v(x, high * 0.9, z + 2.6), top, ...(i % 2 ? [] : curl(top, v(0, 0, 1), 1.3, v(Math.sign(x) || 1, 0, 0), 1.2)), v(x, high * 0.9, z + 15), v(x, high * 0.6, z + 25)], seed: s + i + lat });
    }
    body.add(gusts(strokes, clock, UP.blow));
    return { body, blades };
  }
  const side = Math.sign(lat), { deep, up, strokes: n, blow } = ACROSS, high = r + up, R = r + 0.15, far = race.track.samples[s].half + Math.abs(lat), turbine = new THREE.Group();
  // (built facing +y, its mouth at 0)
  const drum = [
    lathe([[R + 0.35, -deep], [R + 0.35, -0.7], [R + 0.75, -0.35], [R + 0.75, 0], [R + 0.4, 0.22], [R, 0]], 'ivory', 48), lathe([[R, 0], [R, -deep + 0.2]], 'tan', 48), lathe([[R, -2.1], [0, -2.1]], 'navy', 48),
    ...[-1.5, -deep + 0.45].map((y) => lathe([[R + 0.36, y - 0.35], [R + 0.56, y - 0.35], [R + 0.56, y + 0.35], [R + 0.36, y + 0.35]], 'copper', 48)), lathe([[0, -deep - 1.5], [R * 0.5, -deep - 1.1], [R + 0.35, -deep]], 'petrol', 48),
  ];
  const blades = rotor(r, 5, 0.6, [lathe([[r * 0.24, -1.6], [r * 0.24, 0], [r * 0.18, 0.5], [r * 0.08, 0.85], [0, 0.95]], 'copper')]);
  blades.position.y = -0.75;
  turbine.add(new THREE.Mesh(mergeGeometries(drum), steel), blades);
  const f = race.track.samples[s];
  if (def.wall) {
    // over the rim of a deep U, looking down at the wall across from it; all of it from the middle of the floor, level
    const deg = RIM.held, wide = 1 / f.curl, x = -side * (wide + RIM.out + r * 0.4), y = wide + r + RIM.over, to = v(side * wide * Math.sin(deg), wide * (1 - Math.cos(deg)), 0), from = v(x, y, 0), aim = to.clone().sub(from).normalize();
    const here = trap.pose(0), q = new THREE.Quaternion().copy(here.q as THREE.Quaternion).invert();
    body.position.copy(f.p as THREE.Vector3).sub(here.p as THREE.Vector3).applyQuaternion(q);
    body.quaternion.copy(q).multiply(new THREE.Quaternion().copy(qBasis(scale(f.right, -1), f.up, f.fwd) as THREE.Quaternion));
    turbine.quaternion.setFromUnitVectors(v(0, 1, 0), aim);
    turbine.position.copy(from);
    body.add(turbine, pillars([new THREE.Matrix4().makeTranslation(x - aim.x * deep * 0.6, y - R, 0)]));
    // across, and then along the wall, up it, where it holds you
    for (let i = 0; i < RIM.strokes; i++) {
      const z = (((i + 0.5) / RIM.strokes) * (def.wall.shot ? 1 : 2) - (def.wall.shot ? 0 : 1)) * (len / 2), off = (l(i, 0) - 0.5) * r * 1.3, wall = (a: number, out: number, on: number) => v(side * (wide - out) * Math.sin(a), wide - (wide - out) * Math.cos(a), z + on);
      const start = from.clone().add(v(0, off * 0.9, Math.max(-r, Math.min(r, z)) * 0.8)), a = deg - 0.45 + 0.3 * l(i, 1);
      strokes.push({ line: [start.clone().addScaledVector(aim, 1.5), start.clone().lerp(wall(a, 1.6, 0), 0.5), wall(a, 1.6, 0), wall(a + 0.3, 0.9, 2), wall(a + 0.6, 0.8, 5)], seed: s + i });
    }
    body.add(gusts(strokes, clock, blow));
    turbine.traverse((o) => (o.castShadow = o.receiveShadow = true));
    return { body, blades };
  }
  turbine.rotation.z = (-side * Math.PI) / 2;
  turbine.position.set(side * (Math.abs(lat) - f.half - 1.4), high, 0);
  body.add(turbine, pillars([new THREE.Matrix4().makeTranslation(-side * 0.7, 0.75, 0)]));
  for (let i = 0; i < n; i++) {
    const z = (((i + 0.5) / n) * 2 - 1) * (len / 2), y = 1 + 5 * l(i, 0), at = v(side * (7 + 9 * l(i, 1)), y + 0.3, z), on = v(side, 0, 0), from = Math.max(-r, Math.min(r, z)) * 0.8; // (out of the drum, spreading to all it blows on)
    strokes.push({ line: [v(side * 1.8, high + (y - high) * 0.6, from), v(side * 4.5, y + 0.4, (from + z) / 2), at, ...(i % 2 ? [] : curl(at, on, 1 + 0.6 * l(i, 2), v(0, 0, 1), 0.8)), v(side * (far * 0.8), y, z), v(side * (far + 5), y + 1.2, z)], seed: s + i });
  }
  body.add(gusts(strokes, clock, blow));
  turbine.traverse((o) => (o.castShadow = o.receiveShadow = true));
  return { body, blades };
}

/** An iron ball: two bands crossed round it, with rivets. Radius 1. Media luna's boulders and El Asedio's cannonballs, each in its own colours. */
export const shot = (ball: Ink, band: Ink, faces = 28): THREE.BufferGeometry => mergeGeometries([
  inked(new THREE.SphereGeometry(1, faces, Math.round(faces * 0.7)), ball), ...[0, Math.PI / 2].map((a) => lathe([[0.99, -0.13], [1.05, -0.11], [1.05, 0.11], [0.99, 0.13]], band, faces).rotateX(a)),
  ...[0, 1].flatMap((k) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * 2 * Math.PI; return inked(new THREE.SphereGeometry(0.055, 12, 8).translate(Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05), 'rivet').rotateX((k * Math.PI) / 2); })),
]);
/** A boulder, as big as what you hit: gold (deep, so it is never taken for the vanilla ball), its bands petrol. It rolls across the course: turned so that where they cross goes round in front of the player. */
export function boulder({ def }: Trap): THREE.Mesh | null {
  if (def.kind !== 'boulder') return null;
  const mesh = new THREE.Mesh(shot('brass', 'petrol', 48).rotateY(-Math.PI * 0.32).scale(def.r, def.r, def.r), steel);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function shaded(g: THREE.Group): THREE.Group {
  g.traverse((o) => (o.castShadow = o.receiveShadow = true));
  return g;
}

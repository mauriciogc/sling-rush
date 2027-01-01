// The menu's ring and the hand closed round it, traced from the user's picture (dev/docs/estilo-portada.png): a round purple ring with a glint, held from a post at its right; and the hand as it is drawn there, its lit parts and its shades each a flat shape, some behind the ring and some in front: it is only ever seen from there.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inked, painted } from './speed.ts';
import { glsl, SPEED, toon } from './toon.ts';

const R = 1.215, r = 0.375; // m, thinner than those of the course
const COLOR = { lit: 0x9a55c9, shade: 0x4f2b80, glint: 0xf0d3fa };
/** The picture's: where its ring has its middle, and m to each of its dots. */
const MIDDLE = [199, 195], DOT = (R + r) / 136;
const on = (x: number, y: number) => new THREE.Vector2((x - MIDDLE[0]) * DOT, (MIDDLE[1] - y) * DOT);
/** The menu's camera sees it from below and to its left: what is nearer than the ring would look off it, and there would be sky between the fingers and the ring. × how near it is, m it is moved back over its place. */
const SEEN = [-0.23, -0.35];
/** Each shape: how near it is (0 = the middle of the ring), whether it is lit, and its outline in the picture's dots, in soft strokes with a corner between them. */
const HAND: { z: number; lit: boolean; fingers?: boolean; strokes: number[][] }[] = [
  // the palm, behind the ring
  { z: -0.05, lit: false, strokes: [[76, 333, 86, 339, 102, 343, 120, 340.5, 134, 333, 146, 320], [146, 320, 130, 292, 100, 275, 72, 290], [72, 290, 76, 333]] },
  // the fingers, over it: in the shade, and in the sun, with their one notch
  { z: 0.38, lit: false, fingers: true, strokes: [[115, 270, 119, 282, 128, 291, 139, 298, 152, 301, 165, 298.5, 178, 291, 188, 280, 195, 271], [195, 271, 203, 270], [203, 270, 203.5, 264, 202, 256], [202, 256, 170, 255, 115, 250], [115, 250, 115, 270]] },
  { z: 0.4, lit: true, fingers: true, strokes: [[104, 219, 110, 211, 119, 204, 130, 199, 141, 197, 152, 199, 163, 204, 173, 213, 180, 223, 182, 231], [182, 231, 190, 236, 197, 246, 202, 258, 203, 264], [203, 264, 198, 262, 192, 266, 182, 277, 170, 283, 155, 286, 142, 283, 133, 276, 126, 267], [126, 267, 112, 250, 104, 219]] },
  // the thumb, curled over them: its shade, down into the palm's, and itself, with the back of the hand
  { z: 0.42, lit: false, strokes: [[103, 218, 115, 220, 126, 229, 132, 240, 133, 251, 130, 260, 126, 267], [126, 267, 115, 272, 108, 273.5, 101, 273], [101, 273, 106, 291], [106, 291, 102, 303, 94, 312, 84, 316], [84, 316, 72, 290, 80, 240, 103, 218]] },
  { z: 0.44, lit: true, strokes: [[55, 299, 50, 284, 49, 268, 52, 250, 59, 237, 70, 226, 81, 219.5, 93, 217, 104, 218.5, 114, 224, 122, 232, 127, 243, 125, 252, 119, 259, 111, 262, 102, 263, 92, 260.5, 83, 256.5], [83, 256.5, 82, 261, 85, 268, 89, 277, 91, 288, 89, 299, 82, 308, 72, 312], [72, 312, 62, 308, 55, 299]] },
];
/** A flat shape out of its outline: soft strokes, a corner between them. */
const flat = (strokes: THREE.Vector2[][], lit: boolean): THREE.BufferGeometry => {
  const shape = new THREE.Shape().moveTo(strokes[0][0].x, strokes[0][0].y);
  for (const d of strokes) shape.splineThru(d.slice(1));
  const g = new THREE.ShapeGeometry(shape, 8), n = g.attributes.normal;
  // (its rubber is lit by where it faces: so, each faces the sun, or away from it)
  for (let i = 0; i < n.count; i++) n.setXYZ(i, ...((lit ? [-0.3, 0.4, 0.87] : [0.5, -0.8, 0.33]) as [number, number, number]));
  return g;
};
const pairs = (s: number[], at = (x: number, y: number) => new THREE.Vector2(x, y)): THREE.Vector2[] => Array.from({ length: s.length / 2 }, (_, i) => at(s[2 * i], s[2 * i + 1]));
const drawn = ({ z, lit, strokes }: (typeof HAND)[number], seen = SEEN): THREE.BufferGeometry => flat(strokes.map((s) => pairs(s, on)), lit).translate(seen[0] * z, seen[1] * z, z);
/** The back of a hand closed round a bar, the fingers gone over it: all of it in the shade, and the part in the sun; one round piece, no fingers (user). In radii of the bar, from over its wrist. */
const BACK: { z: number; lit: boolean; strokes: number[][] }[] = [
  { z: 1.05, lit: false, strokes: [[-0.5, -2.2, -1.25, -1.75, -1.66, -0.9, -1.72, 0, -1.5, 0.8, -0.9, 1.3, 0, 1.44, 0.9, 1.3, 1.5, 0.8, 1.7, 0, 1.64, -0.9, 1.22, -1.75, 0.5, -2.2], [0.5, -2.2, -0.5, -2.2]] },
  { z: 1.1, lit: true, strokes: [[-0.5, -2.2, -1.25, -1.75, -1.66, -0.9, -1.72, 0, -1.5, 0.8, -0.9, 1.3, 0, 1.44, 0.8, 1.27, 1.3, 0.8, 1.45, 0.1, 1.3, -0.7, 0.9, -1.45, 0.3, -2.2], [0.3, -2.2, -0.5, -2.2]] },
];

/** Where the arm ends, inside the hand. */
export const WRIST = new THREE.Vector3(on(76, 306).x, on(76, 306).y, 0.14);

/** The same hand round a level bar that thick, m, seen from straight ahead, the arm coming from below: and where that ends. `back` = its other hand, seen from behind it: its back over the bar, and no thumb. */
export function gripOn(thick: number): { hand: THREE.BufferGeometry; back: THREE.BufferGeometry; wrist: THREE.Vector3 } {
  // (it holds the ring at its lower left: that bit of it, brought to the middle and turned level)
  const at = on(125, 262).setLength(R), m = new THREE.Matrix4().makeScale(thick / r, thick / r, thick / r).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2 - at.angle())).multiply(new THREE.Matrix4().makeTranslation(-at.x, -at.y, 0));
  // (turned, its fingers would stand up over the bar: smaller and lower, the notch between them at the bar's upper edge, they go round it; user)
  const [left, foot] = [-0.9 * thick, -0.23 * thick], closed = new THREE.Matrix4().makeTranslation(left, foot - 0.5 * thick, 0).multiply(new THREE.Matrix4().makeScale(0.88, 0.78, 1)).multiply(new THREE.Matrix4().makeTranslation(-left, -foot, 0));
  const shapes = HAND.map((x) => { const g = drawn(x, [0, 0]).applyMatrix4(m), n = g.attributes.normal.clone(); if (x.fingers) g.applyMatrix4(closed), g.setAttribute('normal', n); return g; });
  const wrist = WRIST.clone().applyMatrix4(m), back = BACK.map(({ z, lit, strokes }) => flat(strokes.map((s) => pairs(s, (x, y) => new THREE.Vector2(x * thick + wrist.x, y * thick))), lit).translate(0, 0, z * thick));
  return { hand: mergeGeometries(shapes), back: mergeGeometries(back), wrist };
}

/** `held` = 1 while the hand is there: its shade on the ring. */
export function grip(rubber: THREE.Material): { ring: THREE.Group; fist: THREE.Mesh; held: { value: number } } {
  const shaded = { value: 1 }, ring = new THREE.Group(), fist = new THREE.Mesh(mergeGeometries(HAND.map((x) => drawn(x))), rubber);
  // (lit from above to the left, as the characters are, wherever the sun is)
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(R, r, 28, 72), toon(COLOR.lit, { uniforms: { uHeld: shaded }, vary: 'vec3 vAt; vec3 vOut;', vertex: 'vAt = position; vOut = normal;', paint: `
      vec3 out1 = normalize(vOut); float far1 = length(vAt.xy), turn1 = abs(atan(dot(vAt.xy, vec2(-0.6, -0.8)), dot(vAt.xy, vec2(-0.8, 0.6))));
      tone = mix(${glsl(COLOR.shade)}, tone, cut(0.0, dot(out1.xy, vec2(-0.45, 0.89)) + 0.07 - 0.08 * vAt.x));
      tone = mix(tone, ${glsl(COLOR.shade)}, uHeld * step(vAt.y, -0.5) * cut(0.0, 0.452 * (vAt.y + 0.88) - 0.03 - vAt.x)); // (under the hand, all in its shade)
      tone = mix(${glsl(COLOR.glint)}, tone, max(cut(0.075, length(vec2(far1 - ${(R + r * 0.5).toFixed(2)}, 1.4 * max(0.0, turn1 - 0.2)))), step(vAt.z, 0.0)));
      unshaded = 1.0;` }));
  // the post, and the block it is held by, over the ring's shoulder
  const post = 2.45, all: THREE.BufferGeometry[] = [], tube = (k: number, y: number, h: number) => new THREE.CylinderGeometry(k, k, h, 14).translate(post, y + h / 2, -0.1);
  all.push(inked(tube(0.45, -90, 92.1), 'petrol'), inked(tube(0.6, 2.1, 0.5), 'copper'));
  for (const y of [-2.2, -11, -20]) all.push(inked(tube(0.57, y, 0.55), 'copper'));
  const tilted = (g: THREE.BufferGeometry) => g.rotateZ(0.34).translate(1.55, 1.16, 0);
  all.push(inked(tilted(new THREE.BoxGeometry(1.5, 1.15, 1.05)), 'copper'), inked(tilted(new THREE.CylinderGeometry(0.2, 0.25, 0.14, 14).rotateX(Math.PI / 2).translate(-0.12, 0, 0.58)), 'rivet'));
  const held = new THREE.Mesh(mergeGeometries(all), painted(SPEED.shade));
  for (const m of [hoop, held]) m.castShadow = true;
  ring.add(hoop, held, fist);
  return { ring, fist, held: shaded };
}

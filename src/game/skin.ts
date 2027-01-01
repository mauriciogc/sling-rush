// How the characters are painted: rubber in two flat tones and a glint, always lit from the same corner of the screen, and the face drawn right on the ball, so it gives with it.
import * as THREE from 'three';
import { RADIUS } from '../sim/race.ts';
import { glsl, TOOLS } from './toon.ts';

export interface Skin { base: number; shade: number; glint: number; cheek: number; /** One of ours over it, in a second colour, with a shade of its own. */ pattern?: Pattern; second?: number; under?: number }
/** By their number in the shader: none, and those of an ice cream: only that, no animals nor balls (user). They roll with it, under a face that stays put; still, they are as drawn here. Each goes on whole under the face or stops short of it by its own shape: never cut out round it (user: "se ve rara"). */
export const PATTERNS = ['plain', 'drip', 'swirl', 'sprinkles', 'halves', 'waffle', 'ripple', 'cookie', 'dipped', 'lolly', 'cane', 'splashed'] as const;
export type Pattern = (typeof PATTERNS)[number];
/** Ice creams (user, 2026-12-27), the player's first: vanilla, strawberry, mango, lemon, mint, blueberry, grape, bubble gum. */
export const NAMES = ['Vainilla', 'Fresa', 'Mango', 'Limón', 'Menta', 'Mora azul', 'Uva', 'Chicle'];
export const SKINS: Skin[] = [
  { base: 0xfff1ce, shade: 0xd9b982, glint: 0xfffced, cheek: 0xffa57c },
  { base: 0xff8da8, shade: 0xdc537c, glint: 0xffd4df, cheek: 0xff5c7c },
  { base: 0xffae52, shade: 0xdf712f, glint: 0xffe0a4, cheek: 0xff7a3d },
  { base: 0xffe263, shade: 0xd9a72d, glint: 0xfff5ac, cheek: 0xffab4a },
  { base: 0x69dfad, shade: 0x31aa83, glint: 0xb7f7d6, cheek: 0xf5b48e },
  { base: 0x72bfff, shade: 0x407ddd, glint: 0xc1e5ff, cheek: 0xc7a2f2 },
  { base: 0xb695f7, shade: 0x8057cb, glint: 0xe0cbff, cheek: 0xec86d6 },
  { base: 0xf58ade, shade: 0xc44baf, glint: 0xffd1f5, cheek: 0xff5fa8 },
];
/** Painted all over with one colour: the other tones out of it. */
export function dyed(color: number): Skin {
  const c = new THREE.Color(color), white = new THREE.Color(0xffffff);
  return { base: color, shade: c.clone().multiply(new THREE.Color(0.42, 0.36, 0.6)).getHex(), glint: c.clone().lerp(white, 0.55).getHex(), cheek: c.clone().lerp(new THREE.Color(0xff6f8a), 0.55).getHex() };
}

const EYE = { oval: 0, squeezed: 1, happy: 2, dizzy: 3 }, MOUTH = { smile: 0, open: 1, round: 2, teeth: 3, wavy: 4 };
/** Sizes in diameters of the ball. `lid`: brows, how far they slant in toward the middle (negative = raised in worry). */
interface Look { eye: keyof typeof EYE; wide?: number; tall?: number; lid?: number; mouth: keyof typeof MOUTH; w: number; h: number }
const LOOKS = {
  calm: { eye: 'oval', mouth: 'smile', w: 0.06, h: 0.036 },
  fast: { eye: 'oval', lid: 0.55, mouth: 'smile', w: 0.06, h: 0.03 },
  jump: { eye: 'oval', tall: 1.08, mouth: 'open', w: 0.08, h: 0.13 },
  glide: { eye: 'happy', mouth: 'open', w: 0.075, h: 0.1 },
  effort: { eye: 'oval', tall: 0.9, lid: 0.7, mouth: 'teeth', w: 0.075, h: 0.034 },
  fright: { eye: 'oval', wide: 1.3, tall: 1.25, lid: -0.35, mouth: 'round', w: 0.042, h: 0.06 },
  hurt: { eye: 'squeezed', mouth: 'wavy', w: 0.07, h: 0.014 },
  dazed: { eye: 'dizzy', mouth: 'wavy', w: 0.08, h: 0.018 },
  drowsy: { eye: 'oval', wide: 1.15, tall: 0.42, mouth: 'round', w: 0.05, h: 0.045 },
  win: { eye: 'happy', mouth: 'open', w: 0.115, h: 0.17 },
} satisfies Record<string, Look>;
export type Mood = keyof typeof LOOKS;

const SEGMENT = 'float stick(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }';
const FACE = `
  uniform vec4 uEye, uMouth; uniform float uTime; uniform vec3 CHEEK;
  varying vec3 vOn;
  const vec3 INKY = ${glsl(0x24223d)}, INSIDE = ${glsl(0x4a2944)}, TONGUE = ${glsl(0xff7d62)}, TEETH = ${glsl(0xfffaf0)};
  ${SEGMENT}
  float egg(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
  vec3 face(vec3 c) {
    vec2 q = vOn.xy * 0.5; float w = clamp(0.55 * length(fwidth(q)), 0.0015, 0.03); // (before leaving, or the pixels along the edge get rubbish)
    if (vOn.z < 0.05) return c;
    #define INK(d) (1.0 - edge(0.0, d, w))
    vec2 m = vec2(abs(q.x), q.y); // (both sides at once: x grows outward)
    c = mix(c, CHEEK, INK(egg(m - vec2(0.235, -0.075), vec2(0.05, 0.024))));
    vec2 e = m - vec2(0.145, 0.055); float d;
    if (uEye.x < 0.5) {
      vec2 r = vec2(0.043, 0.088) * uEye.yz; d = egg(e, r);
      if (uEye.w != 0.0) {
        float top = uEye.w > 0.0 ? 0.042 : 0.125, y = e.y - top - uEye.w * e.x;
        if (uEye.w > 0.0) d = max(d, y);
        d = min(d, stick(e, vec2(-0.055, top - 0.055 * uEye.w), vec2(0.06, top + 0.06 * uEye.w)) - 0.012);
      }
    } else if (uEye.x < 1.5) d = min(stick(e, vec2(-0.045, 0.0), vec2(0.045, 0.048)), stick(e, vec2(-0.045, 0.0), vec2(0.045, -0.048))) - 0.014;
    else if (uEye.x < 2.5) { vec2 a = vec2(abs(e.x), e.y + 0.02); d = (a.y > 0.0 ? abs(length(a) - 0.05) : length(a - vec2(0.05, 0.0))) - 0.015; }
    else { vec2 a = vec2(e.x * sign(q.x), e.y); float r = length(a); d = max((abs(fract(r / 0.034 - atan(a.y, a.x) / 6.28319 + uTime * 1.6) - 0.5) - 0.24) * 0.034, r - 0.075); }
    c = mix(c, INKY, INK(d));
    vec2 p = q - vec2(0.0, -0.085), s = uMouth.yz;
    if (uMouth.x < 0.5) {
      float x = min(abs(p.x), s.x), k = s.y / (s.x * s.x);
      d = abs(p.x) > s.x ? length(vec2(abs(p.x) - s.x, p.y)) : abs(p.y - k * x * x + s.y) / sqrt(1.0 + 4.0 * k * k * x * x);
      c = mix(c, INKY, INK(d - 0.012));
    } else if (uMouth.x < 1.5) {
      p.y -= 0.02; d = max(egg(p, s), p.y);
      c = mix(c, INSIDE, INK(d - 0.008));
      c = mix(c, TONGUE, INK(max(d + 0.004, egg(p + vec2(0.0, s.y), s * vec2(0.75, 0.5)))));
    } else if (uMouth.x < 2.5) c = mix(c, INSIDE, INK(egg(p + vec2(0.0, 0.03), s)));
    else if (uMouth.x < 3.5) {
      vec2 a = abs(p + vec2(0.0, 0.02)) - s + 0.016; d = length(max(a, 0.0)) + min(max(a.x, a.y), 0.0) - 0.016;
      c = mix(c, INKY, INK(d - 0.011));
      c = mix(c, TEETH, INK(d));
      c = mix(c, INKY, INK(max(d, min(abs(p.y + 0.02), abs(abs(p.x) - s.x * 0.42)) - 0.004)));
    } else {
      float x = clamp(p.x, -s.x, s.x); d = length(vec2(p.x - x, (p.y + 0.02 - s.y * sin(x * 75.0)) * 0.75)) - 0.011;
      c = mix(c, INKY, INK(d));
    }
    return c;
  }`;

/** The topping's drips: where round it (0 = the face, π = the back), how low the tip is, and half its width; in radii. None over the eyes. */
const DRIPS = [[0.06, 0.44, 0.12], [0.98, 0.02, 0.14], [1.58, 0.33, 0.11], [2.12, -0.3, 0.14], [2.68, 0.1, 0.12], [3.24, -0.5, 0.17], [3.86, -0.02, 0.12], [4.5, -0.3, 0.14], [5.4, 0.0, 0.13]];
/** Sprinkles: spread evenly, each turned its own way, and none on the face. */
const SPRINKLES = Array.from({ length: 40 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 40, a = i * 2.39996, r = Math.sqrt(1 - y * y), at = new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a)), side = new THREE.Vector3(0, 1, 0).cross(at).normalize();
  return { at, along: side.applyAxisAngle(at, i * 1.9) };
}), onFace = ({ at }: { at: THREE.Vector3 }): boolean => at.z >= 0.3 && Math.abs(at.y) <= 0.62;
// (those on the face last: only there as it rolls)
SPRINKLES.sort((a, b) => +onFace(a) - +onFace(b));
const CLEAR = SPRINKLES.filter((x) => !onFace(x)).length;
const vec = (x: number[] | THREE.Vector3): string => `vec3(${[...x].map((n) => n.toFixed(3)).join(', ')})`, list = (all: (number[] | THREE.Vector3)[]): string => `vec3[${all.length}](${all.map(vec).join(', ')})`;
/** Pieces of biscuit: where, and how wide, in radii. */
const SPOTS = [[-0.35, 0.3, -0.88, 0.42], [0.5, -0.32, -0.8, 0.36], [0.72, 0.58, -0.38, 0.3], [-0.82, -0.3, -0.48, 0.32], [0, -0.95, -0.3, 0.34], [0.05, 0.98, 0.15, 0.32], [0.88, -0.25, 0.4, 0.27], [-0.7, 0.55, 0.46, 0.3], [-0.55, -0.76, 0.34, 0.26]];
/** Drops splashed on it: where, and how big. */
const DROPS = [[0, 0.3, -1, 1.5], [-0.55, 0.1, -0.83, 0.9], [0.55, 0.05, -0.83, 1.2], [0.25, -0.3, -0.95, 0.75], [-0.28, -0.32, -0.94, 1.45], [-0.36, 0.66, -0.68, 1.1], [0.38, 0.62, -0.68, 0.8], [-0.92, -0.18, -0.35, 1.3], [0.92, -0.24, -0.33, 0.9], [-0.8, 0.48, -0.32, 0.75], [0.82, 0.48, -0.3, 1.4], [0, 0.95, -0.3, 1.3], [-0.52, 0.83, 0.2, 0.9], [0.5, 0.84, 0.25, 1.1], [0.95, 0.1, 0.3, 0.8],
  [-0.93, 0.16, 0.3, 1.1], [0.05, -0.68, -0.73, 1.2], [-0.58, -0.66, -0.48, 0.8], [0.6, -0.64, -0.48, 1.4], [0.05, -1, -0.12, 0.9], [-0.55, -0.77, 0.33, 1.2], [0.5, -0.8, 0.36, 0.85], [0.84, -0.44, 0.33, 1.1],
  // (on the face, last: only there as it rolls)
  [0.05, 0.25, 1, 1.4], [-0.5, 0.35, 0.8, 0.9], [0.52, 0.4, 0.78, 1.1], [-0.4, -0.2, 0.9, 1.2], [0.42, -0.2, 0.9, 0.8], [0, -0.55, 0.85, 1.3]].map(([x, y, z, big]) => { const at = new THREE.Vector3(x, y, z).normalize(); return [at.x, at.y, at.z, big]; });
const list4 = (all: number[][]): string => `vec4[${all.length}](${all.map((x) => `vec4(${x.map((n) => n.toFixed(3)).join(', ')})`).join(', ')})`;
const PATTERN = `
  uniform float uPattern; uniform vec3 uRolled; uniform vec3 SECOND, UNDER;
  const vec3 DRIPS[${DRIPS.length}] = ${list(DRIPS)}, SPRINKLE[${SPRINKLES.length}] = ${list(SPRINKLES.map((x) => x.at))}, ALONG[${SPRINKLES.length}] = ${list(SPRINKLES.map((x) => x.along))};
  const vec4 SPOTS[${SPOTS.length}] = ${list4(SPOTS)}, DROPS[${DROPS.length}] = ${list4(DROPS)};
  // from what is small on it, drawn out along the way it rolls
  vec3 from(vec3 p, vec3 o) {
    float t = clamp(atan(o.y * p.z - o.z * p.y, dot(o.yz, p.yz)), -uRolled.z, uRolled.z), c = cos(t), s = sin(t);
    return vec3(p.x, p.y * c + p.z * s, p.z * c - p.y * s) - o;
  }
  // how much of the second colour there is
  float pattern(vec3 p) {
    float c = cos(uRolled.x), s1 = sin(uRolled.x); p.yz = vec2(p.y * c + p.z * s1, p.z * c - p.y * s1);
    float w = clamp(0.55 * length(fwidth(p)), 0.003, 0.06), d;
    // round the axis it rolls on, along it, and how far from it
    float a = atan(p.z, p.y), b = asin(clamp(p.x, -1.0, 1.0)), r = max(0.05, length(p.yz));
    if (uPattern < 1.5) {
      float a = atan(p.x, p.z), r = max(0.3, length(p.xz)); // (upright)
      d = 0.54 + 0.1 * p.z - p.y;
      for (int i = 0; i < ${DRIPS.length}; i++) {
        vec3 o = DRIPS[i]; float u = a - o.x; u -= 6.28319 * floor(u / 6.28319 + 0.5);
        float one = length(vec2(u * r, max(0.0, o.y + o.z - p.y))) - o.z, h = max(0.14 - abs(d - one), 0.0) / 0.14;
        d = min(d, one) - h * h * 0.035;
      }
    } else if (uPattern < 2.5) {
      // three arms out of the middle of its back, each ending in a point before the face; rolling, they close on the other side too
      float r = acos(clamp(-p.z, -1.0, 1.0)), s = sin(3.0 * atan(p.y, p.x) + 4.2 * r);
      d = (mix(0.0, 1.15, smoothstep(1.1, 2.15, r) * (1.0 - uRolled.y)) - s) * max(0.06, sin(r)) / 5.0;
      if (r > 2.3 && uRolled.y < 0.05) d = 1.0;
    } else if (uPattern < 3.5) {
      d = 1.0;
      for (int i = 0; i < ${SPRINKLES.length}; i++) {
        vec3 q = from(p, SPRINKLE[i]); d = min(d, length(q - ALONG[i] * clamp(dot(q, ALONG[i]), -0.085, 0.085)) + (i < ${CLEAR} ? 0.0 : 0.08 * (1.0 - uRolled.y))); }
      d -= 0.05;
    } else if (uPattern < 4.5) d = 0.1 * sin(5.0 * atan(dot(p.xy, vec2(-0.77, 0.64)), p.z)) - dot(p.xy, vec2(0.64, 0.77)); // (slanted: straight, it wouldn't be seen to roll)
    else if (uPattern < 5.5) {
      // a cone's waffle: two lots of lines slanted round it, crossing
      vec2 u = vec2(5.0 * a + 5.0 * b, 5.0 * a - 5.0 * b) / 6.28319;
      u = abs(fract(u) - 0.5) * 6.28319 / 5.0 / length(vec2(1.0 / r, 1.0));
      d = min(u.x, u.y) - 0.05;
    } else if (uPattern < 6.5) {
      // syrup stirred in
      float v = 7.6 * p.y + 1.7 * sin(3.4 * p.x + 0.6) + 1.1 * sin(4.3 * p.z + 2.6 * p.x);
      d = (0.3 - sin(v)) / 8.0;
    } else if (uPattern < 7.5) {
      // pieces of biscuit
      vec3 q = p + 0.09 * sin(5.0 * p.yzx + vec3(0.0, 1.7, 3.1)); d = 1.0;
      for (int i = 0; i < ${SPOTS.length}; i++) d = min(d, length(q - SPOTS[i].xyz) - SPOTS[i].w);
    } else if (uPattern < 8.5) {
      // dipped in it, up to an uneven edge: lower at the face
      float t = atan(p.x, p.z);
      d = p.y + 0.24 + 0.2 * p.z + 0.09 * sin(3.0 * t + 0.8) + 0.05 * sin(7.0 * t);
    } else if (uPattern < 9.5) {
      // a lollipop's one arm, round and round from the middle of its back; still, it ends before the face
      float r = acos(clamp(-p.z, -1.0, 1.0)), s = sin(atan(p.y, p.x) + 5.0 * r);
      d = (mix(0.0, 1.15, smoothstep(1.3, 2.2, r) * (1.0 - uRolled.y)) - s) / length(vec2(5.0, 1.0 / max(0.1, sin(r))));
      if (r > 2.3 && uRolled.y < 0.05) d = 1.0;
    } else if (uPattern < 10.5) {
      // a candy cane's: a broad stripe and a thin one, slanted round it
      float u = fract((4.0 * a + 4.0 * b) / 6.28319), k = 6.28319 / 4.0 / length(vec2(1.0 / r, 1.0));
      d = min(abs(u - 0.3) - 0.2, abs(u - 0.75) - 0.055) * k;
    } else {
      // splashed: drops of it all over, big and small
      d = 1.0;
      for (int i = 0; i < ${DROPS.length}; i++) {
        vec3 o = DROPS[i].xyz, up = normalize(vec3(0.0, 1.0, 0.0) - o * o.y), q = from(p, o) / DROPS[i].w; float y = dot(q, up), x = length(q - up * y);
        d = min(d, (length(vec2(x / (1.0 - 3.5 * clamp(y, -0.1, 0.13)), y * 0.6)) - 0.07) * DROPS[i].w + (i < ${DROPS.length - 6} ? 0.0 : 0.15 * (1.0 - uRolled.y)));
      }
    }
    return 1.0 - edge(0.0, d, w);
  }`;

/** Drawn out by a black hole into a thread, as gum: its head still plump, its tail long, thin and waving, all of it bent along the spiral it goes round by. In the world, point by point. */
const THREAD = `
  uniform vec4 uThread; uniform vec3 uBall, uFwd, uRight, uUp; uniform vec2 uCoil;
  vec3 round_(vec3 c, float a) { float x = dot(c, uRight), y = dot(c, uUp); return uRight * (x * cos(a) + y * sin(a)) + uUp * (y * cos(a) - x * sin(a)); }
  void thread(inout vec3 w, inout vec3 n) {
    float g = uThread.x, r = uThread.w, curl = uThread.y, out_ = uThread.z, z = dot(w - uBall, uFwd), t = clamp(z / r, -1.0, 1.0), back = smoothstep(0.5, -1.0, t);
    float longer = 1.0 + g * mix(2.4, 8.5, smoothstep(0.9, -0.7, t)) * ${RADIUS.toFixed(2)} / r, d = z * longer, thin = mix(1.0, 0.8 * (1.0 - 0.72 * back), g), a = curl * d;
    vec3 c = w - uBall - uFwd * z, nc = n - uFwd * dot(n, uFwd), arm = round_(uUp, uCoil.x + a);
    w = uBall + uFwd * d + arm * out_ - round_(uUp, uCoil.x) * out_ + round_(c, a) * thin + 0.32 * g * back * back * (uRight * sin(uCoil.y + d * 0.55) + uUp * cos(uCoil.y * 0.8 + d * 0.55));
    nc = round_(nc, a) / thin;
    n = normalize(nc + uFwd * (dot(n, uFwd) / longer - dot(nc, round_(uRight, uCoil.x + a)) * out_ * curl));
  }`;

/** What one character is painted with: its ball, and its hands and arm. */
export class Paint {
  private tones = { BASE: { value: new THREE.Color() }, SHADE: { value: new THREE.Color() }, GLINT: { value: new THREE.Color() }, CHEEK: { value: new THREE.Color() }, SECOND: { value: new THREE.Color() }, UNDER: { value: new THREE.Color() } };
  private uPattern = { value: 0 };
  /** How far its pattern has rolled, rad, and how much it is rolling, 0..1; and how far each way what is small on it is drawn out by its speed, rad. */
  readonly rolled = { value: new THREE.Vector3() };
  private uEye = { value: new THREE.Vector4() };
  private uMouth = { value: new THREE.Vector4() };
  private uTime = { value: 0 };
  /** Which way it is pulled out of shape, in radii; and the soft wobble as it rolls: which way, how much. */
  readonly pull = { value: new THREE.Vector3() };
  readonly wobble = { value: new THREE.Vector4() };
  /** Falling: how far its tail sways, and its cheeks are blown out, in radii; and how far on the ripple is, rad. */
  readonly gale = { value: new THREE.Vector3() };
  /** Hanging from the turbo's balloons: how far each shoulder is pulled out to its hand (x = the one at −x), how far the rest trails behind, and swings aside, in radii. */
  readonly haul = { value: new THREE.Vector4() };
  /** Jumping: how much rounder it is at the bottom than at the top; less than 0, the other way round. */
  readonly seat = { value: 0 };
  /** A thread: how drawn out, 0..1; rad it coils per m; m off the middle of its spiral; its own radius. How far round it is, rad, and how far on its waves are. Its middle, and the way it goes. */
  readonly thread = { uThread: { value: new THREE.Vector4() }, uCoil: { value: new THREE.Vector2() }, uBall: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3(0, 0, 1) }, uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) } };
  private worn = SKINS[0];
  private tinted = false;
  private other = new THREE.Color();
  readonly body: THREE.ShaderMaterial;
  readonly limb: THREE.ShaderMaterial;
  readonly foot: THREE.ShaderMaterial;
  /** The arm that reaches out: never a thread. */
  readonly rope: THREE.ShaderMaterial;

  constructor() {
    this.body = this.rubber('face');
    this.limb = this.rubber();
    this.foot = this.rubber('sole');
    this.rope = this.rubber('rope');
  }
  private rubber(part?: 'face' | 'sole' | 'rope'): THREE.ShaderMaterial {
    const face = part === 'face', sole = part === 'sole', threads = part !== 'rope'; // (the sole, up as it swims, in its darker tone: or from behind it would be lost against the body)
    const fog = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
    return new THREE.ShaderMaterial({
      fog: true,
      uniforms: { ...fog, ...this.tones, ...(threads ? this.thread : {}), ...(face ? { uPattern: this.uPattern, uRolled: this.rolled, uEye: this.uEye, uMouth: this.uMouth, uTime: this.uTime, uPull: this.pull, uWobble: this.wobble, uGale: this.gale, uHaul: this.haul, uSeat: this.seat } : {}) },
      vertexShader: `
        varying vec3 vN, vAt; ${threads ? THREAD : ''} ${face ? 'varying vec3 vOn; uniform vec3 uPull, uGale; uniform vec4 uWobble, uHaul; uniform float uSeat;' : sole ? 'varying vec3 vOn;' : ''}
        #include <fog_pars_vertex>
        void main() {
          vec3 p = position;
          ${face ? `vOn = normalize(position);
          float much = length(uPull);
          if (much > 0.001) { float k = max(0.0, dot(vOn, uPull / much)); p += uPull * ${RADIUS.toFixed(2)} * k * k * k; }
          float w = dot(vOn, uWobble.xyz); p *= 1.0 + uWobble.w * (w * w - 0.33); p.xz *= 1.0 - uSeat * vOn.y;
          // (from behind only its outline tells: the ripple runs back, wider toward its tail, and the cheeks show at both sides, each flapping on its own)
          float tail = 0.5 - 0.5 * vOn.z, s = vOn.x < 0.0 ? -1.0 : 1.0, puff = pow(max(0.0, dot(vec3(abs(vOn.x), vOn.yz), vec3(0.88, -0.05, 0.472))), 9.0);
          p.xy += ${RADIUS.toFixed(2)} * uGale.x * tail * vec2(sin(uGale.z + 3.2 * vOn.z), 0.6 * cos(uGale.z * 0.8 + 3.2 * vOn.z));
          p += ${RADIUS.toFixed(2)} * uGale.y * puff * (1.0 + 0.3 * sin(uGale.z * 2.3 + 1.7 * s)) * vec3(s, 0.15, -0.6);
          // (its shoulders drawn out into two short arms, its head sunk between them, and the rest a round belly hanging back)
          float arm = pow(max(0.0, dot(vec3(abs(vOn.x), vOn.yz), vec3(0.96, 0.22, 0.17))), 14.0), hang = smoothstep(-0.1, 0.8, dot(vOn, vec3(0.0, -0.6, -0.8))), head = max(0.0, vOn.y);
          p += ${RADIUS.toFixed(2)} * (arm * (s < 0.0 ? uHaul.x : uHaul.y) * vec3(s, 0.1, 0.0) + hang * vec3(uHaul.w, 0.0, -uHaul.z) - vec3(0.0, 0.4 * uHaul.z * head * head, 0.0));` : sole ? 'vOn = position;' : ''}
          vN = normalMatrix * normal;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          ${threads ? 'if (uThread.x > 0.002) { vec3 w = (modelMatrix * vec4(p, 1.0)).xyz, n = normalize(mat3(modelMatrix) * normal); thread(w, n); mvPosition = viewMatrix * vec4(w, 1.0); vN = mat3(viewMatrix) * n; }' : ''}
          vAt = mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        varying vec3 vN, vAt; uniform vec3 BASE, SHADE, GLINT;
        ${TOOLS}
        ${face ? FACE + PATTERN : sole ? 'varying vec3 vOn;' : ''}
        #include <fog_pars_fragment>
        void main() {
          // (as seen from the camera, wherever on the screen it is: the shade below to the right, the glint above to the left)
          vec3 z = normalize(-vAt), x = normalize(cross(vec3(0.0, 1.0, 0.0), z)), n0 = normalize(vN), n = vec3(dot(n0, x), dot(n0, cross(z, x)), dot(n0, z));
          vec3 c = BASE, dim = SHADE / BASE, shine = GLINT;
          ${face ? 'if (uPattern > 0.5) { float over = pattern(normalize(vOn)); c = mix(c, SECOND, over); dim = mix(dim, UNDER / SECOND, over); shine = mix(shine, mix(SECOND, vec3(1.0), 0.55), over); } c = face(c);' : ''}
          ${sole ? 'c = mix(c, SHADE, cut(0.07, vOn.y));' : ''}
          float lit = cut(-0.02, dot(n, vec3(-0.45, 0.6, 0.66)));
          c = mix(c * dim, c, ${sole ? 'max(lit, cut(0.07, vOn.y))' : 'lit'});
          ${face ? `vec2 g = n.xy - vec2(-0.43, 0.67); c = mix(c, shine, 1.0 - cut(1.0, length(vec2(dot(g, vec2(0.84, 0.54)) / 0.24, dot(g, vec2(-0.54, 0.84)) / 0.11))));` : ''}
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
  }

  wear(s: Skin): void {
    this.worn = s;
    this.tones.BASE.value.setHex(s.base);
    this.tones.SHADE.value.setHex(s.shade);
    this.tones.GLINT.value.setHex(s.glint);
    this.tones.CHEEK.value.setHex(s.cheek);
    this.tones.SECOND.value.setHex(s.second ?? s.base);
    this.tones.UNDER.value.setHex(s.under ?? s.shade);
    this.uPattern.value = PATTERNS.indexOf(s.pattern ?? 'plain');
  }
  /** Its own colours, so much of the way to another's: for a while, every frame. */
  tint(to: Skin, much: number): void {
    if (much <= 0 && !this.tinted) return;
    this.wear(this.worn);
    this.tinted = much > 0;
    if (!this.tinted) return;
    for (const [tone, key] of [['BASE', 'base'], ['SHADE', 'shade'], ['GLINT', 'glint'], ['CHEEK', 'cheek'], ['SECOND', 'base'], ['UNDER', 'shade']] as const) this.tones[tone].value.lerp(this.other.setHex(to[key]), much);
  }
  /** `open` = its eyes, 1 = as that look has them. */
  look(mood: Mood, open: number, time: number): void {
    const l: Look = LOOKS[mood];
    this.uEye.value.set(EYE[l.eye], l.wide ?? 1, (l.tall ?? 1) * open, open < 0.5 ? 0 : l.lid ?? 0);
    this.uMouth.value.set(MOUTH[l.mouth], l.w, l.h, 0);
    this.uTime.value = time;
  }
}

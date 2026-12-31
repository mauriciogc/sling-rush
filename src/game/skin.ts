// How the characters are painted: rubber in two flat tones and a glint, always lit from the same corner of the screen, and the face drawn right on the ball, so it gives with it.
import * as THREE from 'three';
import { RADIUS } from '../sim/race.ts';
import { glsl, TOOLS } from './toon.ts';

export interface Skin { base: number; shade: number; glint: number; cheek: number }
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
  private tones = { BASE: { value: new THREE.Color() }, SHADE: { value: new THREE.Color() }, GLINT: { value: new THREE.Color() }, CHEEK: { value: new THREE.Color() } };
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
      uniforms: { ...fog, ...this.tones, ...(threads ? this.thread : {}), ...(face ? { uEye: this.uEye, uMouth: this.uMouth, uTime: this.uTime, uPull: this.pull, uWobble: this.wobble, uGale: this.gale, uHaul: this.haul, uSeat: this.seat } : {}) },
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
        ${face ? FACE : sole ? 'varying vec3 vOn;' : ''}
        #include <fog_pars_fragment>
        void main() {
          // (as seen from the camera, wherever on the screen it is: the shade below to the right, the glint above to the left)
          vec3 z = normalize(-vAt), x = normalize(cross(vec3(0.0, 1.0, 0.0), z)), n0 = normalize(vN), n = vec3(dot(n0, x), dot(n0, cross(z, x)), dot(n0, z));
          vec3 c = ${face ? 'face(BASE)' : 'BASE'};
          ${sole ? 'c = mix(c, SHADE, cut(0.07, vOn.y));' : ''}
          float lit = cut(-0.02, dot(n, vec3(-0.45, 0.6, 0.66)));
          c = mix(c * SHADE / BASE, c, ${sole ? 'max(lit, cut(0.07, vOn.y))' : 'lit'});
          ${face ? `vec2 g = n.xy - vec2(-0.43, 0.67); c = mix(c, GLINT, 1.0 - cut(1.0, length(vec2(dot(g, vec2(0.84, 0.54)) / 0.24, dot(g, vec2(-0.54, 0.84)) / 0.11))));` : ''}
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
  }
  /** Its own colours, so much of the way to another's: for a while, every frame. */
  tint(to: Skin, much: number): void {
    if (much <= 0 && !this.tinted) return;
    this.wear(this.worn);
    this.tinted = much > 0;
    if (!this.tinted) return;
    for (const [tone, key] of [['BASE', 'base'], ['SHADE', 'shade'], ['GLINT', 'glint'], ['CHEEK', 'cheek']] as const) this.tones[tone].value.lerp(this.other.setHex(to[key]), much);
  }
  /** `open` = its eyes, 1 = as that look has them. */
  look(mood: Mood, open: number, time: number): void {
    const l: Look = LOOKS[mood];
    this.uEye.value.set(EYE[l.eye], l.wide ?? 1, (l.tall ?? 1) * open, open < 0.5 ? 0 : l.lid ?? 0);
    this.uMouth.value.set(MOUTH[l.mouth], l.w, l.h, 0);
    this.uTime.value = time;
  }
}

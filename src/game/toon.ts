// The look of the game: flat vivid colours, hard edges, one tone in the sun and one in the shade. Its palettes, its material and its sky.
import * as THREE from 'three';

/** What tells you how to play, the same in every world: green speeds you up, a cream top is hard, yellow starts a section, red hits you (brick: a brighter one shouted over everything). */
export const INK = { lip: 0xffedc4, boost: 0x12b866, boostLine: 0xa6ffc9, arch: 0xf7b92b, trap: 0xb83c2b };
/** The sky, the same over the whole course (user, 2026-12-27). */
const AIR = {
  haze: 0x86ddf8, skyLow: 0x35cffb, sky: 0x14c6fb, skyHigh: 0x00bbf8, cloud: 0xffffff, cloudShade: 0xc9f1fc, below: 0xf2fcff,
};
/** And over a storm (user, 2026-12-28): the same sky gone grey. */
export const STORM_AIR: typeof AIR = {
  haze: 0x95a1b5, skyLow: 0x8794aa, sky: 0x74819a, skyHigh: 0x5f6b86, cloud: 0xc3ccda, cloudShade: 0x98a4b8, below: 0xa9b4c5,
};
/** The rest is each world's own. The floor always darker than any ball, and never red: red is for the traps. */
export const CANYON = {
  floor: 0xb4713f, floorDark: 0x9f5f36, floorLine: 0xe0a066, wall: 0xeda254, wallDark: 0xd2833f, wallLine: 0xb0632f,
  ...AIR,
  shade: [0.62, 0.47, 0.45], // × what is not in the sun
};
export type World = typeof CANYON;
/** The sections made for speed (dev/docs/estilo-salida.png): graphite, petrol; its ivory and copper in speed.ts. */
export const SPEED: World = {
  floor: 0x5c567c, floorDark: 0x554f74, floorLine: 0x9d90c2, wall: 0x0a6a72, wallDark: 0x07474f, wallLine: 0x232b48,
  ...AIR,
  shade: [0.7, 0.66, 0.8],
};
/** The sections of obstacles, a fortress (dev/docs/estilos-base.png, bottom left): sand and cream stone, lavender in the shade; its cloth, wood and gold in speed.ts, with the rest of the paints. */
export const FORT: World = {
  floor: 0xf0c68d, floorDark: 0xe9bc82, floorLine: 0xbd8f72, wall: 0xb3a5c4, wallDark: 0x8d80a8, wallLine: 0x6f6391,
  ...AIR,
  shade: [0.6, 0.52, 0.8],
};
/** The meadow (bounces, jumps, things of wood): golden earth, a little deeper than the user's own #FFB849 so the yellow ball stands out on it; the grass you roll on in meadow.ts, the rest of its paints in speed.ts. */
export const MEADOW: World = {
  floor: 0xf4a742, floorDark: 0xec9d3c, floorLine: 0xffcf80, wall: 0xe8722d, wallDark: 0xc95a26, wallLine: 0x7c3a22,
  ...AIR,
  shade: [0.68, 0.48, 0.5],
};
/** What the arches of Colores paint you with. */
export const PAINTS = [0x7a4fc4, 0x12a9b5]; // (both stand out from the sand even when dull: gold did not)
/** A colour as the shaders want it. */
export const glsl = (hex: number): string => `vec3(${new THREE.Color(hex).toArray().map((x) => x.toFixed(4)).join(', ')})`;

/** Hard edges, as sharp as the pixels allow; and noise to break the lines with. */
export const TOOLS = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float edge(float at, float x, float w) { return smoothstep(at - w, at + w, x); }
  float cut(float at, float x) { float w = max(fwidth(x), 0.004); return edge(at, x, w); }`;

/** Two tones, no gradients. `paint` (GLSL) sets `tone` (and `unshaded`, 1 = the same in the sun and out of it); `far` is 1 where lines would only flicker. `vary` = what it needs from
 * the vertex, set in `vertex`, where `at` is its place in the world; `move` shifts the vertex itself, `transformed`.
 * `crisp` = a hard edge to the shade on a floor that winds so slowly it would be a gradient. */
export function toon(color: number, { vary = '', vertex = '', move = '', paint = '', shade = CANYON.shade, crisp = false, uniforms = {} }: { vary?: string; vertex?: string; move?: string; paint?: string; shade?: number[]; crisp?: boolean; uniforms?: Record<string, THREE.IUniform> } = {}): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ color });
  const names = Object.keys(uniforms).map((k) => `uniform float ${k};`).join(' ');
  const varying = vary.replace(/\b(float|vec[234]) /g, 'varying $1 '), attributes = [...(vertex + move).matchAll(/\ba([A-Z]\w*)/g)].length ? 'attribute vec4 aOn; attribute float aFace;' : '';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = `${names} ${attributes} ${varying}\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${move}`).replace('#include <fog_vertex>', `#include <fog_vertex>
      vec4 at = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        at = instanceMatrix * at;
      #endif
      at = modelMatrix * at;
      ${vertex}`);
    sh.fragmentShader = `${names} ${varying} ${TOOLS}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float far = smoothstep(70.0, 170.0, length(vViewPosition));
        vec3 tone = diffuseColor.rgb; float unshaded = 0.0;
        ${paint}
        diffuseColor.rgb = tone;`)
      .replace('#include <opaque_fragment>', `
        float lit = dot(reflectedLight.directDiffuse, vec3(1.0)) / max(0.001, dot(diffuseColor.rgb, vec3(1.0)));
        float sun = ${crisp ? 'cut(0.13, lit)' : 'smoothstep(0.1, 0.16, lit)'};
        outgoingLight = diffuseColor.rgb * mix(vec3(${shade.map((x) => x.toFixed(2)).join(', ')}), vec3(1.0), max(sun, unshaded));
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => color + vary + vertex + move + paint + shade + crisp;
  return mat;
}

const SKY = `
  uniform float uTime; uniform vec3 HAZE, LOW, MID, HIGH, CLOUD, SHADE, BELOW; varying vec3 vDir;
  ${TOOLS}
  const float TURN = 6.28319;
  const vec4 BANKS[5] = vec4[5](vec4(-0.653, 0.177, 8.0, 1.0), vec4(-0.345, 0.118, 13.0, 0.75), vec4(-0.169, 0.079, 20.0, 0.5), vec4(-0.085, 0.053, 30.0, 0.25), vec4(-0.02, 0.035, 46.0, 0.0));
  float puff(vec2 p, vec2 c, float r) { return length(p - c) - r; }
  // a heap of round puffs, flat below; < 0 = in it
  float heap(vec2 p) { return max(min(min(min(puff(p, vec2(-1.15, 0.0), 0.42), puff(p, vec2(-0.5, 0.32), 0.6)), min(puff(p, vec2(0.3, 0.5), 0.75), puff(p, vec2(1.05, 0.12), 0.5))), puff(p, vec2(1.6, -0.02), 0.28)), -p.y - 0.12); }
  // n places round the sky for a cloud: how much of it is here, and how much of that is in the sun
  vec2 clouds(vec2 at, float n, float base, float spread, float size, float drift, float seed, float w) {
    float x = at.x * n + uTime * drift; vec2 most = vec2(0.0);
    for (float i = -1.0; i <= 1.0; i++) {
      float cell = floor(x) + i, id = mod(cell, n); vec3 r = vec3(hash(vec2(id, seed)), hash(vec2(id, seed + 3.0)), hash(vec2(id, seed + 7.0)));
      if (r.x < 0.22) continue;
      float big = size * (0.6 + 0.7 * r.y);
      vec2 p = vec2((x - cell - 0.5 - 0.5 * (r.z - 0.5)) * TURN / n, at.y - base - spread * r.z) / big;
      if (r.y > 0.5) p.x = -p.x;
      float in1 = 1.0 - edge(0.0, heap(p), w / big), in2 = 1.0 - edge(0.0, heap((p - vec2(-0.08, 0.2)) * 1.06), w / big);
      if (in1 > most.x) most = vec2(in1, in2);
    }
    return most; }
  // the tops of a bank of clouds, all round
  float bank(float x, float n, float seed) { float c = x * n, id = mod(floor(c), n), f = 2.0 * fract(c) - 1.0; return sqrt(max(0.0, 1.0 - f * f)) * (0.55 + 0.45 * hash(vec2(id, seed))); }
  void main() {
    vec3 d = normalize(vDir);
    vec2 at = vec2(atan(d.z, d.x) / TURN + 0.5, atan(d.y, length(d.xz)));
    float w = max(fwidth(at.y), 0.0006);
    vec3 c = HAZE;
    // below, a sea of clouds: bank before bank, tone behind tone. From the nearest back, and no further than you see
    vec3 near = vec3(0.0); float open = 1.0;
    if (at.y < 0.03) for (int i = 0; i < 5; i++) {
      vec4 b = BANKS[i]; float high = b.y, top = b.x + high; // (its place, how high its puffs, how many, its tone)
      if (at.y > top + w) continue;
      float x = at.x + uTime * 0.0004 * (5.0 - float(i));
      if (at.y > b.x - w) top = b.x + high * max(bank(x, b.z, b.w), bank(x + 0.37 / b.z, floor(b.z * 0.6), b.w + 9.0)); else top = 9.0;
      float in1 = 1.0 - edge(top, at.y, w);
      near += open * in1 * mix(HAZE, BELOW, b.w);
      open *= 1.0 - in1;
      if (open < 0.01) break;
    }
    if (open > 0.01) {
      c = mix(c, LOW, edge(0.05 + 0.008 * sin(at.x * TURN * 5.0), at.y, w));
      c = mix(c, MID, edge(0.17 + 0.014 * sin(at.x * TURN * 3.0 + 1.0), at.y, w));
      c = mix(c, HIGH, edge(0.4 + 0.02 * sin(at.x * TURN * 4.0 + 2.0), at.y, w));
      if (at.y > 0.2 && at.y < 0.76) { vec2 k = clouds(at, 11.0, 0.24, 0.26, 0.12, 0.02, 2.0, w); c = mix(c, mix(SHADE, CLOUD, k.y), k.x); }
      if (at.y > 0.03 && at.y < 0.23) { vec2 k = clouds(at, 23.0, 0.05, 0.07, 0.06, 0.012, 5.0, w); c = mix(c, mix(SHADE, CLOUD, k.y), k.x); }
    }
    c = near + open * c;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

const TONES = { HAZE: 'haze', LOW: 'skyLow', MID: 'sky', HIGH: 'skyHigh', CLOUD: 'cloud', SHADE: 'cloudShade', BELOW: 'below' } as const;

/** Bands of colour, round clouds and a sea of clouds below. Always as far as can be: it goes with the camera. */
export class Sky {
  readonly mesh: THREE.Mesh;
  private uniforms = { uTime: { value: 0 } };
  private tones = Object.fromEntries(Object.keys(TONES).map((k) => [k, { value: new THREE.Color() }])) as Record<keyof typeof TONES, { value: THREE.Color }>;

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, ...this.tones }, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }',
      fragmentShader: SKY,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1; // (after what hides it)
  }
  private other = new THREE.Color();
  /** `storm` = how far into one, 0..1. */
  update(time: number, world: World, storm: number): void {
    this.uniforms.uTime.value = time;
    for (const [k, tone] of Object.entries(TONES)) this.tones[k as keyof typeof TONES].value.setHex(world[tone]).lerp(this.other.setHex(STORM_AIR[tone]), storm);
  }
}

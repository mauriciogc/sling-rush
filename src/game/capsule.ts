// The capsules that give you a power: a squarish yellow box with a fat, leaning "!", hopping as you come near; touched, it bursts and grows back. Holding a power already, they all go dull.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CAPSULE } from '../sim/tuning.ts';
import { luck } from './place.ts';
import type { Stand } from './rings.ts';
import { glsl, MEADOW, toon } from './toon.ts';

const TONES = { yellow: 0xffd21a, band: 0xfff1ce, petrol: 0x075563, navy: 0x102342, wood: 0xeba342, bark: 0x985127, copper: 0xd0651f, gold: 0xf7b02c, stone: 0xf9e3c4, lavender: 0xa99bbd, trunk: 0x7d4a2a, rope: 0xf7c069, cliff: 0x4f80ba, cliffPale: 0x7ba7d8 };
type Tone = keyof typeof TONES;
const NAMES = Object.keys(TONES) as Tone[];
const HALF = CAPSULE.size / 2, FLOATS = 0.55; // m its underside is off the floor
const BITS = 12, BURST = 0.75; // how many it bursts into, and s they fly

const toned = (g: THREE.BufferGeometry, tone: Tone): THREE.BufferGeometry => {
  const f = g.index ? g.toNonIndexed() : g;
  f.deleteAttribute('uv');
  return f.setAttribute('aFace', new THREE.Float32BufferAttribute(new Float32Array(f.attributes.position.count).fill(NAMES.indexOf(tone)), 1));
};
/** `dull` = nobody gets anything out of it now. */
const material = (dull: THREE.IUniform<number>) => toon(0xffffff, {
  shade: MEADOW.shade, uniforms: { uDull: dull }, vary: 'float vFace; float vHigh;', vertex: 'vFace = aFace; vHigh = position.y;',
  paint: `${NAMES.map((n, i) => `if (vFace > ${i}.0 - 0.5) tone = ${glsl(TONES[n])};`).join(' ')}
    if (vFace < 0.5) { tone = mix(tone, ${glsl(TONES.band)}, 1.0 - cut(${(-0.3 * HALF).toFixed(2)}, vHigh)); tone = mix(tone, ${glsl(TONES.petrol)}, 1.0 - cut(${(-0.48 * HALF).toFixed(2)}, vHigh)); }
    tone = mix(tone, vec3(dot(tone, vec3(0.3, 0.5, 0.2))) * vec3(0.62, 0.66, 0.74) + 0.1, uDull * 0.8);
    unshaded = 0.6;`,
});

/** The "!": broad at the top, round all over, leaning. */
function bang(): THREE.BufferGeometry {
  const s = HALF, top = new THREE.Shape(), a = 0.23 * s, b = 0.13 * s, y1 = 0.66 * s, y0 = 0.04 * s;
  top.absarc(0, y1 - a, a, 0, Math.PI, false);
  top.absarc(0, y0, b, Math.PI, 2 * Math.PI, false);
  const dot = new THREE.Shape().absarc(0, -0.42 * s, 0.17 * s, 0, 2 * Math.PI, false) as THREE.Shape;
  const solid = new THREE.ExtrudeGeometry([top, dot], { depth: 0.06, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3, curveSegments: 16 });
  return toned(solid.translate(0, 0.14 * s, 0).rotateZ(-0.24), 'navy');
}
const BOX = mergeGeometries([
  toned(new RoundedBoxGeometry(CAPSULE.size, CAPSULE.size, CAPSULE.size, 6, 0.3 * CAPSULE.size), 'yellow'),
  bang().translate(0, 0, HALF - 0.03), bang().rotateY(Math.PI).translate(0, 0, 0.03 - HALF),
])!;
/** A flat disc or slab `h` high from `y` up, `r` × half the capsule wide; `sides` = few for what is hewn, a flat one toward whoever comes. */
const slab = (r: number, y: number, h: number, tone: Tone, sides = 40): THREE.BufferGeometry => toned(new THREE.CylinderGeometry(HALF * r, HALF * (r + 0.04), h, sides).rotateY(Math.PI / sides).translate(0, y + h / 2, 0), tone);
/** `n` low studs round it, `r` × half the capsule from its middle. */
const studs = (n: number, r: number, y: number, tone: Tone, turn = 0): THREE.BufferGeometry[] => Array.from({ length: n }, (_, i) => toned(new THREE.CylinderGeometry(0.07, 0.09, 0.05, 10).translate(HALF * r * Math.cos((i / n) * 2 * Math.PI + turn), y, HALF * r * Math.sin((i / n) * 2 * Math.PI + turn)), tone));
/** A line drawn round its top. */
const line = (r: number, y: number, tone: Tone, wide = 0.06, sides = 36): THREE.BufferGeometry => toned(new THREE.RingGeometry(HALF * r, HALF * (r + wide), sides).rotateX(-Math.PI / 2).rotateY(Math.PI / sides).translate(0, y, 0), tone);
/** A rope laid round, half sunk in what it lies on. */
const rope = (r: number, y: number, tone: Tone, thick = 0.075): THREE.BufferGeometry => toned(new THREE.TorusGeometry(HALF * r, thick, 6, 40).rotateX(Math.PI / 2).scale(1, 0.7, 1).translate(0, y, 0), tone);
/** What it stands on, thin and flat on the floor, of whatever each biome is made of. */
const BASES: Record<Stand, THREE.BufferGeometry> = {
  speed: mergeGeometries([slab(1.16, 0, 0.08, 'copper'), slab(0.94, 0.08, 0.02, 'petrol'), line(0.56, 0.105, 'copper', 0.08), ...studs(8, 1.05, 0.09, 'gold')])!, // (a copper hatch, riveted)
  fort: mergeGeometries([slab(1.24, 0, 0.08, 'lavender', 8), slab(1, 0.08, 0.02, 'stone', 8), line(0.6, 0.105, 'lavender', 0.08, 8), ...studs(8, 1.09, 0.09, 'gold', Math.PI / 8)])!, // (a paving stone, eight-sided)
  meadow: mergeGeometries([slab(1.16, 0, 0.08, 'petrol'), slab(0.94, 0.08, 0.02, 'wood'), line(0.62, 0.105, 'bark'), line(0.3, 0.105, 'bark')])!, // (a slice of wood in a petrol ring)
  river: mergeGeometries([slab(1.14, 0, 0.05, 'trunk'), ...[1.08, 0.9, 0.72, 0.54, 0.36].map((r) => rope(r, 0.05, 'rope'))])!, // (a mat of coiled rope)
  aloft: mergeGeometries([slab(1.2, 0, 0.08, 'cliff', 6), slab(0.98, 0.08, 0.02, 'cliffPale', 6), rope(0.78, 0.1, 'gold', 0.06)])!, // (a slab of its blue rock, a golden rope round it)
};
const BIT = new RoundedBoxGeometry(0.5, 0.5, 0.5, 2, 0.14);

export class Capsule {
  readonly group = new THREE.Group();
  private box: THREE.Mesh;
  private bits: THREE.Mesh[];
  private dull = { value: 0 };
  private seed: number;

  constructor(seed: number, stand: Stand) {
    const mat = material(this.dull), base = new THREE.Mesh(BASES[stand], mat);
    this.seed = seed;
    this.box = new THREE.Mesh(BOX, mat);
    this.box.castShadow = base.receiveShadow = true;
    const paints = [TONES.yellow, TONES.yellow, TONES.band, TONES.petrol].map((c) => toon(c, { shade: MEADOW.shade }));
    this.bits = Array.from({ length: BITS }, (_, i) => new THREE.Mesh(BIT, paints[i % paints.length]));
    this.group.add(base, this.box, ...this.bits);
  }

  /** `since` = s since it was last broken; `ahead` = m the player still has to go to it; `full` = the player holds a power already. */
  update(dt: number, time: number, since: number, ahead: number, full: boolean): void {
    this.dull.value += ((full ? 1 : 0) - this.dull.value) * (1 - Math.exp(-12 * dt));
    const { box } = this, back = (since - CAPSULE.back) / 0.35, live = 1 - this.dull.value;
    // squashed as it is touched, gone; and back with a little too much spring
    const size = since < 0.06 ? 1 : back <= 0 ? 0 : back < 1 ? 1 + 2.2 * (back - 1) ** 3 + 1.2 * (back - 1) ** 2 : 1, flat = since < 0.06 ? since / 0.06 : 0;
    box.visible = size > 0.01;
    // (it hops as you come, each capsule a little after the last)
    const near = live * Math.max(0, Math.min(1, (70 - ahead) / 30)) * (ahead > -2 ? 1 : 0), beat = Math.abs(Math.sin(time * 6 + this.seed)), hop = near * beat, land = near * Math.max(0, 0.25 - beat) * 0.9;
    box.scale.set(size * (1 + land * 0.5 + flat * 0.5), size * (1 - land - flat * 0.6), size * (1 + land * 0.5 + flat * 0.5));
    box.position.y = FLOATS + HALF * box.scale.y + 0.08 * Math.sin(time * 2.4 + this.seed) * live + 0.55 * hop;
    box.rotation.set(0, 0.16 * Math.sin(time * 1.7 + this.seed) * live, 0.07 * near * Math.sin(time * 6 + this.seed));
    const t = since / BURST;
    this.bits.forEach((bit, i) => {
      bit.visible = t < 1;
      if (!bit.visible) return;
      const a = (i / BITS) * 2 * Math.PI + luck(this.seed + i), out = 3 + 5 * luck(this.seed + i * 3), up = 5 + 7 * luck(this.seed + i * 7);
      // (on with whoever broke it, or they would be left behind at once)
      bit.position.set(Math.cos(a) * (0.7 + out * since), Math.max(0.2, FLOATS + HALF + Math.sin(a) * 0.6 + up * since - 13 * since * since), 26 * since * (0.6 + 0.6 * luck(this.seed + i * 5)));
      bit.rotation.set(since * 9 + i, since * 7 + i * 2, 0);
      bit.scale.setScalar((0.7 + 0.8 * luck(this.seed + i * 11)) * (1 - t * t));
    });
  }
}

// The air coming off a character that goes super fast: a few white lines that leave its sides one after another and are left behind. All of it in the shader.
import * as THREE from 'three';
import { RADIUS } from '../sim/race.ts';

/** How many; in how many bits each, so its ends come to a point; how often each comes off, 1/s; how far back it goes and how long it gets, in radii; and half as thick, in radii. */
const AIR = { lines: 6, bits: 6, often: 2.6, goes: 6.5, long: 3.2, thick: 0.055 };

const LINES = (() => {
  const g = new THREE.BufferGeometry(), at: number[] = [], idx: number[] = [];
  for (let i = 0; i < AIR.lines; i++)
    for (let j = 0; j <= AIR.bits; j++) {
      const n = at.length / 3;
      at.push(j / AIR.bits, -1, i, j / AIR.bits, 1, i); // how far along it, which side, which line
      if (j < AIR.bits) idx.push(n, n + 1, n + 3, n, n + 3, n + 2);
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(idx);
  return g;
})();

const f = (x: number) => x.toFixed(3);
const VERTEX = `
  uniform float uTime, uMuch, uWide; uniform vec3 uBack;
  #include <fog_pars_vertex>
  float luck(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  void main() {
    // (never two at once: each has its turn, and each time it comes off somewhere else)
    float i = position.z, turn = uTime * ${f(AIR.often)} + i / ${f(AIR.lines)}, k = fract(turn), n = floor(turn) * 7.0 + i;
    // (off its sides, left and right by turns: over its back they would cover it)
    float a = mix(-0.5, 0.75, luck(n)), side = mod(i, 2.0) * 2.0 - 1.0, on = step(luck(n + 0.5), 0.35 + uMuch);
    vec3 from = vec3(side * cos(a), sin(a), 0.35) * uWide;
    float head = k * ${f(AIR.goes)}, along = max(0.0, head - position.x * ${f(AIR.long)} * (0.4 + 0.6 * uMuch));
    vec4 mvPosition = modelViewMatrix * vec4((from + uBack * along) * ${f(RADIUS)}, 1.0);
    vec3 way = mat3(modelViewMatrix) * uBack, aside = normalize(cross(way, mvPosition.xyz));
    float point = sin(3.14159 * position.x), fades = 1.0 - k * k * k;
    mvPosition.xyz += aside * position.y * point * fades * on * min(1.0, uMuch * 4.0) * ${f(AIR.thick * RADIUS)} * length(way);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

export class Streaks {
  readonly group = new THREE.Group(); // on the ball, z = where it goes
  private uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uMuch: { value: 0 }, uWide: { value: 1 }, uBack: { value: new THREE.Vector3(0, 0, -1) } };

  constructor() {
    const mesh = new THREE.Mesh(LINES, new THREE.ShaderMaterial({
      fog: true, uniforms: this.uniforms, side: THREE.DoubleSide, vertexShader: VERTEX,
      fragmentShader: `#include <fog_pars_fragment>
        void main() { gl_FragColor = vec4(1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    }));
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.group.visible = false;
  }

  /** `much` 0..1; `wide` = how far from its middle they come off, in radii; `climbs` = how steeply it goes up, over the floor. */
  update(much: number, wide: number, climbs: number, time: number): void {
    this.group.visible = much > 0.02;
    this.uniforms.uTime.value = time;
    this.uniforms.uMuch.value = much;
    this.uniforms.uWide.value = wide;
    this.uniforms.uBack.value.set(0, -climbs, -1);
  }
}

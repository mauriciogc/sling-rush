// The gumball machine of a start (globe.ts), after the user's picture (2026-12-30), in the colours of this biome: seen from inside, a teal floor with the wind going round on it, a copper rim with gold rivets, milky glass with its shine
// (user: "para que no se vea tan transparente"), that goes as the door opens, or the camera would run into it, a door in a gold arch with the lights over it, that shakes harder and harder and snaps open. Behind, the fan and its key; over, its lid; below, its stand.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { blows, GLOBE, opened } from '../sim/globe.ts';
import type { Ball, Race } from '../sim/race.ts';
import type { Trap } from '../sim/traps.ts';
import { Signal } from './signal.ts';
import { inked, painted, type Ink } from './speed.ts';
import { glsl, SPEED } from './toon.ts';
import { Trails } from './trails.ts';

const { r: R, door: FRONT } = GLOBE;
const DOOR = { half: 4.2, sides: 1.6, thick: 0.35, frame: 0.6 }; // half as wide; m straight up before it goes round; and thick, and its frame
const MID = 7; // m over the floor, the middle of the globe
const GUSTS = { n: 26, long: 3.2, thick: 0.07, speed: 34 }; // strokes of wind from the fan to the door: how many, how long, half as thick, m/s with all it has
/** The glass: how much it hides, up high, in its broad slanting bands and low down (hard edges, no gradients), 0..1; and its two whites. */
const GLASS = { high: 0.5, band: 0.66, low: 0.78, color: 0xd9f0fb, bright: 0xf6fcff };
const SWIRL = { n: 5, turns: 1.5 }; // on the floor: how many, rad/s

export class Gumball {
  readonly group = new THREE.Group();
  private front = new THREE.Group(); // what the camera would go through behind the player
  private leaves: THREE.Group[] = [];
  private fan = new THREE.Group();
  private key = new THREE.Group();
  private swirl = new THREE.Group();
  private strokes: THREE.Mesh[] = [];
  private signal = new Signal();
  private trails: Trails;
  private glass: THREE.ShaderMaterial;
  private home: THREE.Vector3;
  private last = NaN;
  private went = 0; // m the wind has gone

  constructor(trap: Trap, race: Race) {
    const { p, q } = trap.pose(0), cloth = painted(SPEED.shade), solid = (all: THREE.BufferGeometry[], into: THREE.Object3D) => {
      const m = new THREE.Mesh(mergeGeometries(all), cloth);
      m.castShadow = m.receiveShadow = true;
      into.add(m);
      return m;
    };
    this.home = new THREE.Vector3().copy(p as THREE.Vector3);
    this.group.position.copy(this.home);
    this.group.quaternion.copy(q as THREE.Quaternion);
    const drum = (r0: number, r1: number, from: number, to: number, ink: Ink, n = 48) => inked(new THREE.CylinderGeometry(r1, r0, to - from, n).translate(0, (from + to) / 2, 0), ink), rivets = (n: number, r: number, y: number, k: number, skip = (_: number) => false) => Array.from({ length: n }, (_, i) => (i / n) * 2 * Math.PI).filter((a) => !skip(a)).map((a) => inked(new THREE.SphereGeometry(k, 10, 8).translate(Math.sin(a) * r, y, Math.cos(a) * r), 'rivet'));
    // (the rim is cut where the door is)
    const gap = Math.asin((DOOR.half + 0.2) / R), rim = (r0: number, r1: number, high: number, ink: Ink) => {
      const s = new THREE.Shape().absarc(0, 0, r1, Math.PI / 2 + gap, Math.PI * 2.5 - gap, false);
      s.absarc(0, 0, r0, Math.PI * 2.5 - gap, Math.PI / 2 + gap, true);
      return inked(new THREE.ExtrudeGeometry(s, { depth: high, bevelEnabled: false, curveSegments: 72 }).rotateX(Math.PI / 2).translate(0, high, 0), ink);
    };
    solid([drum(R + 0.3, R + 0.3, -1.2, 0, 'teal', 64), rim(R - 0.35, R + 0.35, 0.95, 'copper'), rim(R - 0.45, R + 0.45, 0.2, 'copperDark'), ...rivets(30, R - 0.37, 0.58, 0.16, (a) => Math.min(a, 2 * Math.PI - a) < gap + 0.08),
      // its stand
      drum(7.5, R + 0.3, -4.2, -1.2, 'copper'), drum(7.9, 7.9, -5, -4.2, 'rivet'), drum(11, 7.4, -13, -5, 'petrol'), drum(11.5, 11.5, -14, -13, 'rivet'), ...rivets(18, 7.95, -4.6, 0.2),
      // its lid
      inked(new THREE.SphereGeometry(9.6, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1).translate(0, MID + 8.4, 0), 'copper'), drum(9.9, 9.9, MID + 7.7, MID + 8.5, 'rivet'), inked(new THREE.SphereGeometry(1.5, 20, 14).translate(0, MID + 13, 0), 'rivet')], this.group);
    // the shine on the glass: strokes along it, high up to both sides
    const shine: THREE.BufferGeometry[] = [];
    for (const [a, low, high, wide] of [[0.62, 0.05, 0.62, 0.42], [0.8, 0.1, 0.4, 0.2], [-0.72, 0.2, 0.75, 0.42], [-0.9, 0.02, 0.35, 0.2], [1.5, 0, 0.6, 0.3], [-1.5, 0.1, 0.6, 0.3]]) {
      const at: number[] = [], idx: number[] = [], n = 14;
      for (let i = 0; i <= n; i++) {
        const up = low + ((high - low) * i) / n, half = (wide * Math.sin((Math.PI * i) / n) ** 0.6) / R;
        for (const s of [-1, 1]) at.push(Math.sin(a + s * half) * Math.cos(up) * (R + 0.2), MID - 4 + Math.sin(up) * (R - 1), Math.cos(a + s * half) * Math.cos(up) * (R + 0.2));
        if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
      }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      g.setIndex(idx);
      shine.push(g);
    }
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false });
    this.group.add(new THREE.Mesh(mergeGeometries(shine), white));

    // (cut where the door is; slightly out from its shine)
    const f = (x: number) => x.toFixed(3);
    this.glass = new THREE.ShaderMaterial({
      uniforms: { uThere: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uThere; varying vec3 vAt;
        void main() {
          float up = max(0.0, vAt.y - ${f(DOOR.sides)});
          if (vAt.z > 0.0 && length(vec2(vAt.x, up)) < ${f(DOOR.half + DOOR.frame / 2)}) discard;
          float lean = atan(vAt.x, vAt.z) * 6.0 - vAt.y * 0.32, w = fwidth(lean), wave = abs(fract(lean / 4.2) - 0.5) * 4.2;
          float band = smoothstep(1.35 - w, 1.35 + w, wave), low = 1.0 - smoothstep(-0.04, 0.04, vAt.y - 2.6 - 0.35 * sin(atan(vAt.x, vAt.z) * 5.0));
          gl_FragColor = vec4(mix(${glsl(GLASS.color)}, ${glsl(GLASS.bright)}, band), mix(mix(${f(GLASS.high)}, ${f(GLASS.band)}, band), ${f(GLASS.low)}, low) * uThere);
          #include <colorspace_fragment>
        }`,
    });
    this.group.add(new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32).scale(R + 0.3, R - 0.9, R + 0.3).translate(0, MID - 4, 0), this.glass));

    // the door: an arch, two leaves that slide into its sides
    const { half, sides, thick, frame } = DOOR, arch = (r: number) => new THREE.Shape().moveTo(-r, 0).lineTo(r, 0).lineTo(r, sides).absarc(0, sides, r, 0, Math.PI, false).lineTo(-r, 0);
    const hoop = arch(half + frame);
    hoop.holes.push(new THREE.Path().moveTo(-half, 0).lineTo(-half, sides).absarc(0, sides, half, Math.PI, 0, true).lineTo(half, 0).lineTo(-half, 0));
    const studs = Array.from({ length: 9 }, (_, i) => (i / 8) * Math.PI).map((a) => inked(new THREE.SphereGeometry(0.17, 10, 8).translate(Math.cos(a) * (half + frame / 2), sides + Math.sin(a) * (half + frame / 2), -0.52), 'copper'));
    solid([inked(new THREE.ExtrudeGeometry(hoop, { depth: 1, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -0.5), 'rivet'), ...studs], this.front);
    for (const side of [-1, 1]) {
      // (each from its outer edge: it closes up into it)
      const leaf = new THREE.Group(), s = new THREE.Shape().moveTo(0, 0).lineTo(-side * half, 0).lineTo(-side * half, sides + half);
      for (let i = 1; i <= 16; i++) s.lineTo(-side * half + side * half * Math.sin((i / 16) * (Math.PI / 2)), sides + half * Math.cos((i / 16) * (Math.PI / 2)));
      s.lineTo(0, 0);
      const bar = (y: number) => inked(new THREE.BoxGeometry(half * 0.8, 0.28, 0.1).translate(-side * half * 0.5, y, -thick / 2 - 0.05), 'copperDark');
      solid([inked(new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2), 'copper'), bar(0.7), bar(2.5), inked(new THREE.BoxGeometry(0.08, sides + half, 0.06).translate(-side * (half - 0.04), (sides + half) / 2, -thick / 2 - 0.02), 'navy')], leaf);
      leaf.position.x = side * half;
      this.leaves.push(leaf);
    }
    // (lying down: red to the left)
    this.signal.group.rotation.z = -Math.PI / 2;
    this.signal.group.position.set(0, sides + half + frame + 0.85, -0.3);
    this.signal.group.scale.setScalar(1.35);
    this.front.position.z = FRONT + 0.3;
    this.front.add(...this.leaves, this.signal.group);

    // the fan, right behind, and the key that winds it
    const blade = (i: number) => inked(new THREE.SphereGeometry(1, 16, 10).scale(0.8, 1.75, 0.14).rotateY(0.5).translate(0, 1.9, 0).rotateZ((i / 4) * 2 * Math.PI), 'turquoise');
    solid([...[0, 1, 2, 3].map(blade), inked(new THREE.SphereGeometry(0.75, 18, 12), 'rivet')], this.fan);
    this.fan.position.set(0, 4.6, -R + 0.7);
    solid([inked(new THREE.TorusGeometry(4, 0.5, 12, 40).translate(0, 4.6, -R + 0.5), 'copper'), inked(new THREE.CircleGeometry(4, 40).translate(0, 4.6, -R + 0.1), 'navy')], this.group);
    const loop = (x: number) => inked(new THREE.TorusGeometry(1.5, 0.45, 10, 28).rotateY(Math.PI / 2).translate(0, x, -4), 'rivet');
    solid([loop(1.7), loop(-1.7), inked(new THREE.CylinderGeometry(0.5, 0.5, 4, 14).rotateX(Math.PI / 2).translate(0, 0, -1.5), 'rivet')], this.key);
    this.key.position.set(0, -8, -9.2);

    for (let i = 0; i < SWIRL.n; i++) {
      const a = (i / SWIRL.n) * 2 * Math.PI, r = 3.4 + 6.4 * ((i * 0.37) % 1), s = new THREE.Shape(), n = 20, long = 1.1, edge = (k: number, out: number): [number, number] => [Math.cos(a + k * long) * (r + out * 0.2 * Math.sin(Math.PI * k)), Math.sin(a + k * long) * (r + out * 0.2 * Math.sin(Math.PI * k))];
      s.moveTo(...edge(0, 0));
      for (let j = 1; j <= n; j++) s.lineTo(...edge(j / n, 1));
      for (let j = n; j >= 0; j--) s.lineTo(...edge(j / n, -1));
      this.swirl.add(new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), white));
    }
    this.swirl.position.y = 0.05;
    const stroke = new THREE.SphereGeometry(1, 6, 10).rotateX(Math.PI / 2).scale(GUSTS.thick, GUSTS.thick, GUSTS.long / 2);
    for (let i = 0; i < GUSTS.n; i++) this.strokes.push(new THREE.Mesh(stroke, white));
    // (the trails are in the world's directions, the rest in the machine's)
    this.trails = new Trails(race.balls.length);
    this.trails.mesh.quaternion.copy(this.group.quaternion).invert();
    this.group.add(this.front, this.fan, this.key, this.swirl, ...this.strokes, this.trails.mesh);
    this.update(race.time, race.balls, new THREE.Vector3());
  }

  update(time: number, balls: Ball[], eye: THREE.Vector3): void {
    this.signal.update(time);
    if (time === this.last || (this.last > 6 && time > 6)) return;
    const dt = time > this.last ? Math.min(0.05, time - this.last) : 0, much = blows(time), open = opened(time);
    this.last = time;
    this.front.visible = !balls[0].bouncing;
    this.glass.uniforms.uThere.value = 1 - Math.max(0, Math.min(1, (time - 0.12) / 0.3));
    this.leaves.forEach((leaf, i) => {
      leaf.scale.x = Math.max(0.03, 1 - open);
      // (pushed from inside, it rattles)
      leaf.position.z = open ? 0 : 0.09 * much * much * Math.sin(time * 83 + i * 2);
    });
    this.fan.rotation.z -= dt * (1.5 + 26 * much);
    this.key.rotation.z += dt * (0.6 + 5 * much);
    this.swirl.rotation.y -= dt * SWIRL.turns * (0.3 + 2.2 * much);
    this.went += dt * GUSTS.speed * much;
    this.strokes.forEach((x, i) => {
      const luck = (k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1, long = 2 * R - 2, on = (this.went * (0.8 + 0.4 * luck(1)) + luck(2) * long) % long, k = on / long, all = time > 0 ? 1 - 0.75 * k : 1;
      x.position.set((luck(3) - 0.5) * 13 * all, 0.6 + (time > 0 ? 2 : 0) * k + 6.5 * luck(4) * all, -R + 1.2 + on);
      x.scale.set(1, 1, 1).multiplyScalar(Math.max(1e-3, Math.sin(Math.PI * k) * Math.min(1, much * 1.6)));
      x.visible = much > 0.02 && i < GUSTS.n * Math.min(1, 0.25 + much);
    });
    this.trails.update(time, time > 0.12 && time < 4, balls, eye, this.home);
  }
}

// The rain of a storm: streaks that come at you as you fly into them, all of it in the shader; and where they hit, on the balls and the rocks, they burst.
import * as THREE from 'three';
import { RADIUS, type Ball } from '../sim/race.ts';
import { luck } from './place.ts';
import { glsl } from './toon.ts';

const FALL = { drops: 420, wide: 60, tall: 40, deep: 90, speed: 46, slant: 9, last: 0.036, thick: 0.035 }; // how many; the box of rain round the camera, m; m/s down and aside; s of its way each streak is long; half as thick
/** Where it hits: bursts a second on each ball, and on the rocks, all together; how far off they are still made, m; drops in each, how big (on a ball, on a rock), m, how fast they jump off, m/s, and s they last. */
const BURST = { ball: 22, rocks: 90, near: 45, far: 90, drops: 5, size: [0.036, 0.13], jump: [4.4, 8], last: 0.2, most: 420 };
const PALE = 0xdcebf7;

// each keeps its place in the world; the box goes with the camera, and what leaves by one side comes in by the other
const STREAK = `
  uniform float uTime, uStorm; uniform vec3 uGoes; attribute vec3 aSeed; attribute vec3 aEdge; // aEdge = which end, which side, luck
  void main() {
    vec3 box = vec3(WIDE, TALL, WIDE_Z), falls = vec3(SLANT, -SPEED, 0.0);
    vec3 off = mod(aSeed * box + falls * uTime - cameraPosition, box) - box * 0.5;
    vec4 eye = viewMatrix * vec4(cameraPosition + off, 1.0), along = viewMatrix * vec4((falls - uGoes) * LAST, 0.0);
    eye.xyz += along.xyz * aEdge.x;
    vec3 side = normalize(cross(along.xyz, eye.xyz));
    eye.xyz += side * aEdge.y * THICK * max(1.0, -eye.z / 24.0) * step(aEdge.z, uStorm) * step(3.0, -eye.z) * (1.0 - aEdge.x * 0.8);
    gl_Position = projectionMatrix * eye;
  }`;
export class Rain {
  readonly group = new THREE.Group();
  private uniforms = { uTime: { value: 0 }, uStorm: { value: 0 }, uGoes: { value: new THREE.Vector3() } };
  private was = { at: new THREE.Vector3(), time: 0 };
  private bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: PALE }), BURST.most);
  private flying = Array.from({ length: BURST.most }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), left: 0, size: 0 }));
  private next = 0;
  private due = { balls: 0, rocks: 0 };

  constructor() {
    const pos: number[] = [], seed: number[] = [], edge: number[] = [], idx: number[] = [];
    for (let i = 0; i < FALL.drops; i++) {
      for (const [end, side] of [[0, -1], [1, -1], [1, 1], [0, 1]]) pos.push(0, 0, 0), seed.push(luck(i + 0.1), luck(i + 0.4), luck(i + 0.7)), edge.push(end, side, luck(i + 0.9));
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    }
    const g = new THREE.BufferGeometry();
    for (const [name, list] of [['position', pos], ['aSeed', seed], ['aEdge', edge]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    g.setIndex(idx);
    const defines = Object.fromEntries(Object.entries({ WIDE: FALL.wide, TALL: FALL.tall, WIDE_Z: FALL.deep, SPEED: FALL.speed, SLANT: FALL.slant, LAST: FALL.last, THICK: FALL.thick }).map(([k, v]) => [k, v.toFixed(4)]));
    const streaks = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, defines, side: THREE.DoubleSide, vertexShader: STREAK, fragmentShader: `void main() { gl_FragColor = vec4(${glsl(PALE)}, 1.0);\n#include <colorspace_fragment>\n}` }));
    streaks.onBeforeRender = (_, __, camera) => {
      // how fast the camera goes: the streaks lean and grow with it (put somewhere else, it isn't speed)
      const dt = this.uniforms.uTime.value - this.was.time, goes = this.uniforms.uGoes.value;
      if (dt > 0 && dt < 0.2) {
        const v = camera.position.clone().sub(this.was.at).divideScalar(dt);
        if (v.length() < 130) goes.lerp(v, Math.min(1, dt * 10));
      }
      if (dt) this.was.at.copy(camera.position), (this.was.time = this.uniforms.uTime.value);
    };
    streaks.frustumCulled = this.bits.frustumCulled = false;
    this.group.add(streaks, this.bits);
  }

  /** Bursts on whatever it falls on. `me` = where the player's ball is drawn; `rocks` = what they are, in the scene or not. */
  hits(dt: number, storm: number, balls: Ball[], me: THREE.Vector3, rocks: THREE.Object3D[], eye: THREE.Vector3): void {
    const { due, m } = this, rnd = () => Math.random() - 0.5, out = new THREE.Vector3(), at = new THREE.Vector3(), goes = new THREE.Vector3();
    if (storm > 0) {
      const wet = balls.map((b, i) => ({ b, p: i ? new THREE.Vector3().copy(b.body.translation() as THREE.Vector3) : me })).filter(({ b, p }) => b.body.isEnabled() && p.distanceTo(eye) < BURST.near && p.distanceTo(eye) > 5.5);
      for (due.balls += dt * BURST.ball * storm * wet.length; due.balls > 1; due.balls--) {
        // on its front and its top, where it flies into the rain; the drops go on with it
        const { b, p } = wet[Math.floor(Math.random() * wet.length)];
        goes.copy(b.body.linvel() as THREE.Vector3);
        out.set(rnd() * 2, 0.35 + Math.random(), rnd() * 2).addScaledVector(goes, 0.006).normalize();
        this.burst(at.copy(p).addScaledVector(out, RADIUS * b.size), out, goes, 0);
      }
      const by = rocks.filter((g) => g.parent && g.visible && g.position.distanceTo(eye) < BURST.far);
      let tries = 60; // (not every spot will do: turned away, or far below)
      if (!by.length) due.rocks = 0;
      else for (due.rocks = Math.min(6, due.rocks + dt * BURST.rocks * storm); due.rocks > 1 && tries-- > 0; ) {
        const g = by[Math.floor(Math.random() * by.length)], { position, normal } = (g.children[0] as THREE.Mesh).geometry.attributes, k = Math.floor((Math.random() * position.count) / 3) * 3, a = Math.random(), c = Math.random() * (1 - a);
        at.set(0, 0, 0);
        [a, c, 1 - a - c].forEach((w, j) => at.addScaledVector(out.fromBufferAttribute(position, k + j), w));
        at.applyMatrix4(g.matrixWorld);
        out.fromBufferAttribute(normal, k).transformDirection(g.matrixWorld);
        if (at.y > eye.y - 18 && at.distanceTo(eye) > 12 && out.dot(goes.copy(eye).sub(at)) > 0) this.burst(at, out, goes.set(0, 0, 0), 1), due.rocks--;
      }
    }
    this.flying.forEach((d, i) => {
      if (d.left > 0) (d.left -= dt), (d.v.y -= 22 * dt), d.p.addScaledVector(d.v, dt);
      const k = d.left > 0 ? d.size * Math.min(1, (d.left / BURST.last) * 1.6) : 0;
      this.bits.setMatrixAt(i, m.makeScale(k, k, k).setPosition(d.p));
    });
    this.bits.instanceMatrix.needsUpdate = true;
  }
  private m = new THREE.Matrix4();
  private burst(at: THREE.Vector3, out: THREE.Vector3, goes: THREE.Vector3, on: 0 | 1): void {
    const jump = BURST.jump[on], r = () => (Math.random() - 0.5) * 1.8 * jump;
    for (let i = 0; i < BURST.drops; i++) {
      const d = this.flying[(this.next = (this.next + 1) % BURST.most)];
      d.p.copy(at);
      d.v.copy(goes).addScaledVector(out, jump * (0.6 + 0.6 * Math.random())).add(new THREE.Vector3(r(), r(), r()));
      d.left = BURST.last * (0.6 + 0.4 * Math.random());
      d.size = BURST.size[on] * (0.6 + 0.7 * Math.random());
    }
  }
  /** `storm` = how hard it rains, 0..1. */
  update(time: number, storm: number): void {
    this.uniforms.uTime.value = time;
    this.uniforms.uStorm.value = storm;
    this.group.visible = storm > 0;
  }
}

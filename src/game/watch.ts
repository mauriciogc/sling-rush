// The clock, drawn: a soft watch, as limp as cheese in the sun. It comes down turning over whoever it is about to strike, flops onto their head, and there it stays, its hands hardly moving, the thin one trying to go on and slipping back, melting further all round; let go, it springs back into shape and off it flies.
import * as THREE from 'three';
import { RADIUS } from '../sim/race.ts';
import { glsl, toon } from './toon.ts';

const TONES = { face: 0xfff1ce, navy: 0x1b2350, rim: 0x3a55d9, glint: 0x9db4ff, under: 0x263a9e, hand: 0x3a55d9 };
const BEND = 0.72, ARM = 0.76, THICK = 0.12, LEAN = 0.36; // m, how round it lies; how far its edge is from its middle; how thick; and rad it is tipped back, so that you see its face from behind
const ROUND = 72, ROWS = 13;
const RIM = [[0.83, 1.5], [0.87, 1.95], [0.92, 2.1], [0.97, 1.85], [1.02, 1.2], [1.035, 0.5], [1, 0], [0.85, 0]]; // its fat round rim, from the face out and back under: how far out, and how high in its own thickness
const CROWN = { a: Math.PI / 2, wide: 0.125, long: 0.17 }; // the knob it is wound with, at three: aside, where it shows from the front and from behind
const HIGH = 2.3, LEAVES = 0.55; // m over the ball it shows up at, and s it takes to fly off

/** Its face: `d` = where on it, 1 at its edge; hands at `uLong` and `uShort`, turns, and the thin one at `uThin`, rad. */
const DIAL = `
  float r0 = length(d), a0 = atan(d.x, d.y) / 6.28318;
  tone = mix(${glsl(TONES.face)}, ${glsl(TONES.navy)}, (1.0 - cut(0.13 / 6.28318, abs(fract(a0 * 4.0 + 0.5) - 0.5) / 4.0 * max(r0, 0.3) * 1.5)) * cut(0.55, r0));
  float dots = length(vec2((fract(a0 * 12.0 + 0.5) - 0.5) / 12.0 * 6.28318 * r0, r0 - 0.67)); tone = mix(tone, ${glsl(TONES.navy)}, 1.0 - cut(0.045, dots));
  for (int i = 0; i < 2; i++) { float t = (i == 0 ? uShort : uLong) * 6.28318, l = i == 0 ? 0.36 : 0.6; vec2 h = vec2(dot(d, vec2(cos(t), -sin(t))), dot(d, vec2(sin(t), cos(t))));
    float w = i == 0 ? 0.085 : 0.062, far1 = length(vec2(h.x, h.y - clamp(h.y, -0.1, l))); tone = mix(tone, ${glsl(TONES.navy)}, 1.0 - cut(w, far1)); }
  tone = mix(tone, ${glsl(TONES.hand)}, 1.0 - cut(0.03, length(vec2(dot(d, vec2(cos(uThin), -sin(uThin))), max(0.0, abs(dot(d, vec2(sin(uThin), cos(uThin))) - 0.24) - 0.42)))));
  tone = mix(tone, ${glsl(TONES.hand)}, 1.0 - cut(0.075, r0));
  tone = mix(tone, ${glsl(TONES.navy)}, cut(0.75, r0)); tone = mix(tone, ${glsl(TONES.rim)}, cut(0.8, r0));`;

/** Lying over a ball: past the top of it, it hangs, further down here than there. */
function limp(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), at: number[] = [], on: number[] = [], idx: number[] = [];
  const rows = [...Array.from({ length: ROWS }, (_, i) => [(i / ROWS) * 0.84, 1]), ...RIM];
  for (const [r, up] of rows) for (let i = 0; i < ROUND; i++) {
    const a = (i / ROUND) * 2 * Math.PI, front = Math.max(0, Math.cos(a)) ** 2, hangs = 1 + r ** 3 * (1 - 0.75 * front) * (0.16 * Math.sin(a * 3 + 0.7) + 0.13 * Math.sin(a * 2 - 1.1)) - r ** 3 * (0.1 * front + 0.17 * Math.max(0, -Math.cos(a)) ** 2), long = r * ARM * hangs, turn = Math.min(1.45, long / BEND), left = Math.max(0, long - 1.45 * BEND), R = BEND + THICK * up;
    const out = Math.sin(turn) * R + left * 0.12, high = Math.cos(turn) * R - left;
    at.push(-Math.sin(a) * out, high, Math.cos(a) * out);
    on.push(Math.sin(a) * Math.min(1.05, r + Math.max(0, 1 - up) * 0.05), Math.cos(a) * Math.min(1.05, r + Math.max(0, 1 - up) * 0.05));
  }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < ROUND; i++) {
    const n = (i + 1) % ROUND, [p, q, s, u] = [j * ROUND + i, j * ROUND + n, (j + 1) * ROUND + i, (j + 1) * ROUND + n];
    idx.push(p, q, s, q, u, s);
  }
  // its crown, out of the rim: a neck and a fat knob, all of it moving as the rim does there (one `uv`, past 1.1)
  const at0 = at.length / 3, edge = Math.round((CROWN.a / (2 * Math.PI)) * ROUND) + (ROWS + 3) * ROUND, [cx, cy] = [at[edge * 3], at[edge * 3 + 1]], N = 14;
  const lathe = [[0.5, -0.4], [0.5, 0.25], [1, 0.3], [1.12, 0.65], [0.9, 1], [0, 1.08]], [ox, oy] = [-0.86, -0.5]; // (out, and down with the rim)
  for (const [w, l] of lathe) for (let i = 0; i < N; i++) {
    const a = (i / N) * 2 * Math.PI, p = Math.cos(a) * w * CROWN.wide, q = Math.sin(a) * w * CROWN.wide;
    at.push(cx + ox * l * CROWN.long - oy * p, cy + oy * l * CROWN.long + ox * p, q);
    on.push(l > 0.27 ? 1.3 : 1.15, 0);
  }
  for (let j = 0; j + 1 < lathe.length; j++) for (let i = 0; i < N; i++) {
    const n = (i + 1) % N, [p, q, s, u] = [at0 + j * N + i, at0 + j * N + n, at0 + (j + 1) * N + i, at0 + (j + 1) * N + n];
    idx.push(p, q, s, q, u, s);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(on, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.translate(0, RADIUS * 1.12 - BEND, 0);
}
const LIMP = limp();

export class Watch {
  readonly group = new THREE.Group(); // on the ball, z = where it goes
  private uniforms = { uLong: { value: 0 }, uShort: { value: 0 }, uThin: { value: 0 }, uSag: { value: 0 }, uFlap: { value: 0 }, uAt: { value: 0 } };
  private watch: THREE.Mesh;
  private on = 0; // s since it flopped onto its head
  private off = 9; // s since it let go
  private hands = 0; // turns
  private flap = 0; // m its edge is up, left behind as the ball drops, or down as it rises
  private flapV = 0;
  private there = false;
  private time = 0;

  constructor() {
    this.watch = new THREE.Mesh(LIMP, toon(TONES.face, {
      uniforms: this.uniforms, vary: 'vec2 vDial;', vertex: 'vDial = uv;', shade: [0.66, 0.66, 0.86],
      // (its edge sags and sways; less over its face; stiff as it comes and goes, flat as a plate: uSag 0)
      move: `float r1 = min(length(uv), 1.05), a1 = atan(uv.x, uv.y + 0.0001), over = 1.0 - 0.8 * smoothstep(0.3, 0.9, cos(a1)); transformed.y += (uFlap - uSag * over * (0.1 + 0.07 * sin(a1 * 3.0 + uAt * 2.1) + 0.05 * sin(uAt * 3.3 + a1))) * r1 * r1 * r1;
        transformed.y = mix(transformed.y + r1 * r1 * 0.75, transformed.y, clamp(uSag, 0.0, 1.0));`,
      paint: `vec2 d = vDial; ${DIAL} tone = mix(tone, ${glsl(TONES.glint)}, cut(0.87, r0) * (1.0 - cut(0.925, r0)) * (1.0 - cut(0.1, abs(a0 + 0.14)) + 1.0 - cut(0.018, abs(a0 - 0.02)) + 1.0 - cut(0.07, abs(abs(a0) - 0.42))));
        tone = mix(tone, ${glsl(TONES.navy)}, step(1.1, r0)); tone = mix(tone, ${glsl(TONES.rim)}, step(1.22, r0)); unshaded = 0.35;
        if (!gl_FrontFacing) tone = ${glsl(TONES.under)};`, // (from below, as it flies off)
    }));
    (this.watch.material as THREE.Material).side = THREE.DoubleSide;
    this.watch.castShadow = true;
    this.group.add(this.watch);
    this.group.visible = false;
  }

  /** `due` = the share of the warning still to go, 0 = none; `left` = s it still has it slowed, 0 = not; `rise` = m/s the ball goes up. In the race's time. */
  update(dt: number, due: number, left: number, rise: number): void {
    const here = due > 0 || left > 0, time = (this.time += dt);
    if (this.there && !here) this.off = 0; // (off it goes too if a bubble turned it away)
    this.off += dt;
    this.on = left > 0 ? this.on + dt : 0;
    this.there = here;
    this.group.visible = here || this.off < LEAVES;
    if (!this.group.visible) return;
    const { watch, uniforms: u } = this;
    // racing as it comes, hardly moving once there, and off again the other way
    this.hands += dt * (due > 0 ? 2.6 : left > 0 ? 0.12 + 0.05 * Math.sin(time * 6) : 3.5);
    u.uLong.value = this.hands % 1;
    u.uShort.value = (this.hands / 12 + 0.8) % 1;
    u.uAt.value = time;
    // (the thin one: pushes on, can't, and slips most of the way back)
    const beat = (this.on * 1.6) % 1;
    u.uThin.value = left > 0 ? Math.floor(this.on * 1.6) * 0.12 + 0.5 * (beat < 0.55 ? (beat / 0.55) ** 0.6 : 1 - 0.76 * (1 - (1 - (beat - 0.55) / 0.45) ** 3)) : this.hands * 9;
    for (let n = Math.ceil(dt / 0.01), h = dt / n, i = 0; i < n; i++) (this.flapV += (130 * ((left > 0 ? Math.max(-0.12, Math.min(0.3, -rise * 0.03)) : 0) - this.flap) - 9 * this.flapV) * h), (this.flap += this.flapV * h);
    u.uFlap.value = this.flap;
    if (left > 0) {
      const flop = 1 + 0.5 * Math.exp(-this.on * 6) * Math.cos(this.on * 17), wakes = left < 0.5 ? 0.06 * Math.sin(time * 40) : 0;
      u.uSag.value = Math.min(1.9, 1 - Math.exp(-this.on * 16) + 0.9 * Math.exp(-this.on * 4) * Math.sin(this.on * 13)) + 0.45 * Math.min(1, this.on / 2.5);
      watch.position.set(0, 0, 0);
      watch.rotation.set(-LEAN + 0.05 * Math.sin(time * 1.9) + wakes, 0, 0.06 * Math.sin(time * 1.4) + wakes);
      watch.scale.set(1 + (1 - flop) * -0.35, Math.max(0.3, flop), 1 + (1 - flop) * -0.35);
    } else if (due > 0) {
      const k = 1 - due, born = Math.min(1, k * 5), falls = Math.max(0, (k - 0.72) / 0.28);
      u.uSag.value = 0;
      watch.position.set(0, HIGH * (1 - falls * falls) + 0.12 * Math.sin(time * 20) * (1 - falls), 0);
      watch.rotation.set(-LEAN - 0.55 * (1 - falls), 0, 0.12 * Math.sin(time * 26));
      watch.scale.setScalar(born * (0.75 + 0.25 * k));
    } else {
      const k = this.off / LEAVES;
      u.uSag.value = Math.max(0, 1 - k * 5);
      watch.position.set(-2.6 * k, 4.6 * k - 1.2 * k * k, 4 * k); // (on ahead and aside: never across the camera)
      watch.rotation.set(-LEAN - 9 * k, 0, -4 * k);
      watch.scale.setScalar(1 - k * k);
    }
  }
}

// La Madeja (sim/yarn.ts): a giant ball of yarn rolling ahead, smaller and smaller, and the road of thick strands it leaves behind, only as far as it has got. Once everyone is through its knot, it pulls tight.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { onTrack, type Sample } from '../sim/track.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { skein, yarnOf } from '../sim/yarn.ts';
import { glsl, toon } from './toon.ts';

/** Pink: no other thing on a course is, and it tells you nothing but "yarn". */
const WOOL = { base: 0xec6ca4, light: 0xf890be, line: 0xcf4a86, deep: 0xa2316a }, SHADE = [0.78, 0.62, 0.84];
/** The road: how many strands side by side, how deep the grooves between them, m; the one along each edge, its radius; how thick it all is; m its loose ends go on past its end, and how far they hang; and how far past it all counts as unrolled, so that its end is as wide as the rest. */
const ROAD = { strands: 6, groove: 0.5, edge: 0.95, thick: 1.5, ends: 9, hangs: 0.075, past: 20 };
/** The knot, pulled tight: how much of its size it loses, m at each end of the loop it takes, and how quickly, 1/s. */
const TIGHT = { by: 0.66, ends: 46, quick: 2.6 };
const CATCHES = 14; // 1/s the ball as drawn follows where it is (the first of the race may change, or go by jerks)

const v = (p: unknown) => new THREE.Vector3().copy(p as THREE.Vector3);

/** Round as a strand, seen across it: 0 at its middle, -1 at its edges. */
const bulge = (u: number): number => Math.sqrt(Math.max(0, 1 - u * u)) - 1;

export class Skein {
  readonly group = new THREE.Group();
  private made = { value: 0 };
  private round = { value: 0 };
  private tight = { value: 0 };
  private race: Race;
  private S: Sample[];
  private at: NonNullable<ReturnType<typeof yarnOf>>;
  private ball = new THREE.Group();
  private spin: THREE.Mesh; // (what turns of it)
  private here: number; // the metre it is drawn at
  private loose = 0; // 0..1, how far its loose ends are out, the ball all unrolled
  private turned: number[] = [0]; // rad it has turned by each metre
  private last = 0;
  private q = new THREE.Quaternion();

  constructor(race: Race) {
    (this.race = race), (this.S = race.track.samples), (this.at = yarnOf(this.S)!);
    const { from, out } = this.at;
    for (let s = from; s < out; s++) this.turned.push(this.turned[s - from] + 1 / skein(this.at, s));
    this.here = this.made.value = from;
    this.ball.add((this.spin = this.wound()));
    this.group.add(this.road(), this.ball);
    this.place();
  }

  /** Strands side by side, a thicker one along each edge, and their loose ends hanging past the last metre. */
  private road(): THREE.Mesh {
    const { S, at: { from, out, loop } } = this, pos: number[] = [], on: number[] = [], face: number[] = [], idx: number[] = [], { strands, groove, edge, thick, ends, hangs } = ROAD, half = S[from + 20].half, wide = half / strands;
    // its outline, from left to right over the top and back underneath: [m across, m up, how near the edge of its strand, which strand]
    const top: [number, number, number, number][] = [], N = 6;
    for (let k = 0; k < strands; k++) for (let i = 0; i <= N; i++) { const u = (2 * i) / N - 1; top.push([-half + (2 * k + 1 + u) * wide, 0.06 + groove * bulge(u), Math.abs(u), k + 1]); }
    const rope = (side: number, n: number): typeof top => Array.from({ length: 13 }, (_, i) => { const a = -side * ((i / 12) * 1.5 - 0.75) * Math.PI; return [side * (half + edge * 0.72) + Math.sin(-a) * edge, 0.5 + Math.cos(a) * edge, 0, n]; });
    const under: typeof top = [];
    for (let k = strands - 1; k >= 0; k--) for (let i = N / 2; i >= -N / 2; i--) { const u = (2 * i) / N; under.push([-half + (2 * k + 1 + u) * wide, -thick + 0.6 - 0.6 * (1 + bulge(u)), Math.abs(u), k + 1]); }
    const line = [...rope(-1, 0), ...top, ...rope(1, strands + 1), ...under], M = line.length, rows = out - from + ends;
    for (let r = 0; r <= rows; r++) {
      const s = Math.min(out - 1, from + r), past = Math.max(0, from + r - out + 1), f = S[s], k = loop ? Math.max(0, Math.min(1, (s - loop.s0 - 4) / TIGHT.ends, (loop.s1 - 4 - s) / TIGHT.ends)) : 0;
      line.forEach(([x, y, u, n], i) => {
        const p = v(onTrack(f, x * (f.half / half), y)).addScaledVector(v(f.fwd), past);
        p.y -= hangs * past * past;
        pos.push(p.x, p.y, p.z), on.push(x, from + r, u, n), face.push(k * k * (3 - 2 * k));
        const a = r * M + i, b = r * M + ((i + 1) % M);
        if (r < rows) idx.push(a, a + M, b, b, a + M, b + M);
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4)), g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
    g.setIndex(idx), g.computeVertexNormals();
    const c = loop ? S[loop.through].p : { x: 0, y: 0, z: 0 };
    const mat = toon(WOOL.base, {
      shade: SHADE, uniforms: { uMade: this.made, uRound: this.round, uTight: this.tight }, vary: 'vec4 vOn;', vertex: 'vOn = aOn;',
      move: `vec3 knot = vec3(${[c.x, c.y, c.z].map((n) => n.toFixed(3)).join(', ')}); transformed = knot + (transformed - knot) * (1.0 - ${TIGHT.by} * uTight * aFace);`,
      paint: `
        // (just behind the ball no wider than it; and each strand ends a little before or after the next)
        float back = uMade - vOn.y, strand = floor(vOn.w + 0.5);
        if (back < 0.0 || abs(vOn.x) > uRound + 0.5 + back * 0.55) discard;
        if (vOn.y > ${(out - 1).toFixed(1)} + 2.0 + ${(ends - 3).toFixed(1)} * hash(vec2(strand, 3.0))) discard;
        float ply = fract(vOn.y * 0.42 + (mod(strand, 2.0) < 0.5 ? 1.0 : -1.0) * vOn.x * 0.34);
        tone = mix(tone, ${glsl(WOOL.line)}, (1.0 - cut(0.16, ply)) * (1.0 - far));
        tone = mix(tone, ${glsl(WOOL.light)}, cut(0.72, ply) * (1.0 - far) * 0.8);
        tone = mix(tone, ${glsl(WOOL.deep)}, cut(0.86, vOn.z));
        // the shadow of the ball
        tone = mix(tone, tone * vec3(0.72, 0.55, 0.78), 1.0 - cut(1.0, length(vec2(vOn.x / (uRound * 0.95 + 0.01), back / (uRound * 1.15 + 0.01)))));`,
    });
    mat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** The ball, 1 m of radius: bands of thread wound every way, some standing out of it. */
  private wound(): THREE.Mesh {
    const all: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.97, 48, 32)], bands: THREE.Vector3[] = [];
    for (let i = 0; i < 9; i++) {
      const y = 1 - (2 * i + 1) / 9, a = i * 2.39996 + 0.6, d = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
      if (i < 6) bands.push(d);
      for (const k of [-0.17, 0, 0.17]) all.push(new THREE.TorusGeometry(Math.sqrt(1 - k * k) * 0.985, 0.05, 6, 56).translate(0, 0, k).applyQuaternion(q));
    }
    const g = mergeGeometries(all.map((x, i) => (x.deleteAttribute('uv'), x.setAttribute('aFace', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count).fill(i ? 1 : 0), 1)))));
    const mesh = new THREE.Mesh(g, toon(WOOL.base, { shade: SHADE, vary: 'vec4 vAt;', vertex: 'vAt = vec4(position, aFace);', paint: `
      vec3 n = normalize(vAt.xyz); float d;
      ${bands.map((b) => `d = dot(n, vec3(${b.toArray().map((x) => x.toFixed(4)).join(', ')})); if (abs(d) < 0.4) tone = mix(mix(${glsl(WOOL.base)}, ${glsl(WOOL.line)}, cut(0.62, abs(fract(d * 11.0) * 2.0 - 1.0))), ${glsl(WOOL.deep)}, cut(0.385, abs(d)));`).join('\n')}
      tone = mix(tone, ${glsl(WOOL.light)}, step(0.5, vAt.w));` }));
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Everything where it is with the yarn out as far as it is drawn. */
  private place(): void {
    const { S, at, ball, q, here: made } = this, { from, out } = at, i = Math.min(out - 1, Math.floor(made)), f = S[i], left = Math.min(1, (out - 1 - made) / 6), r = skein(at, made) * Math.max(0, left);
    this.round.value = r;
    if ((ball.visible = r > 0.05)) {
      // (squashed at the foot of a hump, longer at its top)
      const bends = Math.max(-0.4, Math.min(0.4, S[Math.min(out - 1, i + 7)].fwd.y - S[Math.max(0, i - 7)].fwd.y)), flat = S[i].loops ? 0 : bends * 0.42;
      ball.scale.set(r * (1 + flat * 0.5), r * (1 - flat), r * (1 + flat * 0.5));
      ball.position.copy(v(onTrack(f, 0, r * (1 - flat)))).addScaledVector(v(f.fwd), made - i);
      ball.quaternion.copy(q.copy(qBasis(scale(f.right, -1), f.up, f.fwd) as THREE.Quaternion));
      this.spin.rotation.x = this.turned[i - from] + (made - i) / skein(at, made);
    }
  }

  update(time: number): void {
    if (!this.group.parent) return;
    const { race, at, tight } = this, to = race.yarn!.made, dt = Math.max(0, Math.min(0.1, time - this.last));
    this.last = time;
    this.here = Math.abs(to - this.here) > 60 ? to : this.here + (to - this.here) * (1 - Math.exp(-CATCHES * dt));
    this.loose = this.here > at.out - 0.6 ? Math.min(1, this.loose + dt * 3) : 0;
    this.made.value = this.here + ROAD.past * this.loose;
    this.place();
    if (at.loop) {
      const { through } = at.loop, all = race.balls.every((b) => !b.body.isEnabled() || b.s > through + 12);
      tight.value = all ? tight.value + (1 - tight.value) * (1 - Math.exp(-TIGHT.quick * dt)) : 0;
    }
  }
}

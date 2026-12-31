// The flying carpet: green cloth winding through the air, quilted, its hem in waves; the clouds that swell and blow across it; and slim towers of the islands' blue rock on both sides, their feet lost in the clouds.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HOVER, rugAt } from '../sim/carpet.ts';
import type { Race } from '../sim/race.ts';
import { onTrack } from '../sim/track.ts';
import type { Trap } from '../sim/traps.ts';
import { cliff } from './aloft.ts';
import { luck, room } from './place.ts';
import { island } from './speed.ts';
import { glsl, INK, toon } from './toon.ts';
import { curl, gusts, type Stroke } from './wind.ts';

const v = (p: unknown) => new THREE.Vector3().copy(p as THREE.Vector3);

const CLOTH = { across: 14, thick: 0.4, hem: 0.75, quilt: 8 }; // pieces across; m thick, m its hem is wide; m from one seam to the next
const GOLD = 0xf7b02c, DEEP = 0x0b8f52;
/** Only the outside of it waves: in the middle it is where it holds you up. `aFace` = how much. aOn = m aside, metre, half as wide as it is there, m under its top. */
const WAVES = `
  float out1 = smoothstep(0.55, 1.0, abs(aOn.x) / aOn.z);
  transformed.y += aFace * out1 * (0.34 * sin(aOn.y * 0.55 - uTime * 7.0 + sign(aOn.x) * 0.9) + 0.12 * sin(aOn.y * 1.3 - uTime * 11.0));`;
/** Green as every boost, its white arrows running on; darker along its seams, and a pale hem. */
const WEAVE = `
  float x = abs(vOn.x), way = fract((vOn.y + x * 0.7 - uTime * 26.0) / 22.0) * 22.0, seam = abs(fract(vOn.y / ${CLOTH.quilt.toFixed(1)}) - 0.5) * ${CLOTH.quilt.toFixed(1)};
  tone = mix(tone, ${glsl(0x10a75c)}, step(0.5, fract(vOn.y / ${(CLOTH.quilt * 2).toFixed(1)})));
  float arrows = (cut(0.0, way) - cut(2.4, way)) + (cut(4.6, way) - cut(7.0, way));
  tone = mix(tone, vec3(1.0), arrows * (1.0 - cut(vOn.z * 0.5, x)));
  tone = mix(tone, ${glsl(DEEP)}, (cut(vOn.z - ${(CLOTH.hem + 0.22).toFixed(2)}, x)));
  tone = mix(tone, ${glsl(INK.boostLine)}, cut(vOn.z - ${CLOTH.hem.toFixed(2)}, x));
  if (vOn.w > 0.05) tone = mix(${glsl(0x0d9a57)}, ${glsl(0x0a7f49)}, step(0.5, fract(vOn.y / ${(CLOTH.quilt * 2).toFixed(1)}))); // (from below)
  if (vOn.w < 0.0) tone = ${glsl(GOLD)};
  unshaded = step(0.05, abs(vOn.w));`; // (its top takes the shade of whoever flies over it: so you see how high)

function cloth(race: Race, k: Race['track']['rugs'][number]): THREE.BufferGeometry {
  const S = race.track.samples, from = k.path[0].s, to = k.path[k.path.length - 1].s, N = CLOTH.across, pos: number[] = [], on: number[] = [], idx: number[] = [], loose: number[] = [];
  // round it: its top from left to right, and its underside back
  const row = 2 * (N + 1);
  for (let s = from; s <= to; s++) {
    const r = rugAt(k, s)!, f = S[s], ends = s === from || s === to;
    for (let i = 0; i < row; i++) {
      const low = i > N, x = ((low ? 2 * N + 1 - i : i) / N) * 2 - 1, puff = 0.07 * Math.sin((s / CLOTH.quilt) * 2 * Math.PI) * (1 - x * x), p = onTrack(f, r.lat + x * r.half, r.up - HOVER + (low ? -(ends ? 0.05 : CLOTH.thick) : puff));
      pos.push(p.x, p.y, p.z), loose.push(1), on.push(x * r.half, s, r.half, low ? CLOTH.thick : 0);
      if (s < to) { const a = (s - from) * row + i, b = (s - from) * row + ((i + 1) % row); idx.push(a, b, b + row, a, b + row, a + row); }
    }
  }
  // a golden fringe at both ends
  for (const s of [from, to]) {
    const r = rugAt(k, s)!, f = S[s], way = s === from ? -1 : 1;
    for (let i = 0; i < Math.floor(r.half * 2); i++) {
      const x = -r.half + i + 0.5, a = pos.length / 3, base = v(onTrack(f, r.lat + x, r.up - HOVER + 0.06)), go = v(f.fwd).multiplyScalar(way * 1.5);
      for (const [side, far] of [[-0.42, 0], [0.42, 0], [0.18, 1], [-0.18, 1]]) { const p = base.clone().addScaledVector(v(f.right), side).addScaledVector(go, far); pos.push(p.x, p.y - far * 0.35, p.z), on.push(x, s, r.half, -1), loose.push(1); }
      idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(loose, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const CLOUD = 0xb7a8ea, FACE = 0x3b3168;
const HEAP: [number, number, number, number][] = [[0, 0, 0, 1], [-0.95, -0.2, -0.15, 0.68], [0.95, -0.22, -0.1, 0.66], [-0.45, 0.55, -0.2, 0.7], [0.5, 0.5, -0.25, 0.62], [0, -0.1, -0.8, 0.8]]; // its puffs: [x, y, z, how big]
/** A cloud with a face, turned to the carpet: it draws breath, its cheeks swelling, and blows. */
class Blower {
  readonly group = new THREE.Group();
  private body: THREE.Mesh;
  private eyes = new THREE.Group();
  private mouth: THREE.Mesh;
  private cheeks: THREE.Mesh[];
  private home = new THREE.Vector3();
  private to: THREE.Vector3; // where it blows
  private trap: Trap;

  constructor(trap: Trap, race: Race) {
    this.trap = trap;
    const f = race.track.samples[trap.s], d = trap.def, side = d.kind === 'cloud' ? d.side : 1, dark = toon(FACE), body = toon(CLOUD, { shade: [0.74, 0.72, 0.88] });
    this.to = v(f.right).multiplyScalar(side);
    this.body = new THREE.Mesh(mergeGeometries(HEAP.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 3).scale(1, 0.92, 1).translate(x, y, z))), body);
    for (const x of [-0.36, 0.36]) this.eyes.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10).scale(0.8, 1.25, 0.5).translate(x, 0.24, 0.94), dark));
    this.mouth = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12).scale(1, 1, 0.5), dark);
    this.mouth.position.set(0, -0.2, 0.98);
    this.cheeks = [-1, 1].map((x) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), toon(0xf09ac0, { shade: [0.85, 0.78, 0.9] }));
      m.position.set(x * 0.6, -0.14, 0.68);
      return m;
    });
    this.group.add(this.body, this.eyes, this.mouth, ...this.cheeks);
    this.home.copy(trap.pose(0).p as THREE.Vector3);
    // (its face to the carpet, and a little to whoever comes)
    const look = this.to.clone().addScaledVector(v(f.fwd), -0.95).setY(0).normalize();
    this.group.rotation.y = Math.atan2(look.x, look.z);
  }
  update(time: number, past: number): void {
    const { swells, blows } = this.trap.breath(time), breath = swells * swells * (3 - 2 * swells), shake = swells > 0.6 && !blows ? 0.09 * Math.sin(time * 70) : 0, big = 3.3 + 1.9 * breath;
    this.group.visible = past < 6 || past > 40;
    this.group.position.copy(this.home).addScaledVector(this.to, -1.6 * breath + 2.6 * blows + shake);
    this.group.scale.set(big * (1 + 0.1 * breath), big * (1 - 0.1 * blows), big * (1 + 0.18 * blows));
    this.eyes.scale.y = 1 - 0.75 * Math.max(blows, breath > 0.75 ? 1 : 0); // (shut tight as it is about to)
    this.eyes.position.y = 0.24 * (1 - this.eyes.scale.y);
    this.mouth.scale.setScalar(blows ? 1.5 : 0.8 - 0.35 * breath);
    for (const m of this.cheeks) m.scale.setScalar(0.75 + 0.75 * breath);
  }
}

const GUST = { pace: 58, tail: 17, wide: 0.5, rows: 6, high: [0.5, 1.5, 2.7] }; // m/s; m long and half as wide; how many along the carpet, and how high over it, m
/** What the clouds blow: great white gusts right across the carpet, setting off as each one does. */
function blows(race: Race, clouds: Trap[], clock: { value: number }): THREE.Mesh[] {
  const S = race.track.samples, by = new Map<number, Stroke[]>();
  for (const { def: d, s, lat } of clouds) {
    if (d.kind !== 'cloud') continue;
    const all = by.get(d.period) ?? by.set(d.period, []).get(d.period)!, every = GUST.pace * d.period;
    for (let i = 0; i < GUST.rows; i++) {
      const at = Math.round(s + (d.len - 8) * (i / (GUST.rows - 1) - 0.5)), f = S[at], up = d.up - 3 + GUST.high[i % 3], r = race.track.rugs.map((k) => rugAt(k, at)).find((x) => x), end = (r?.lat ?? 0) + d.side * ((r?.half ?? 5) + 3);
      const spot = (x: number, y: number) => v(onTrack(f, x, y)), from = spot(lat + d.side * 3, d.up), over = spot(lat + (end - lat) * 0.55, up), last = spot(end, up + 0.4);
      all.push({ line: [from, over, last, ...curl(last, v(f.right).multiplyScalar(d.side), 1.7, v(f.right).multiplyScalar(d.side), 2.4)], seed: d.phase * every - 3.2 * ((i * 2) % 5) });
    }
  }
  return [...by].map(([period, all]) => gusts(all, clock, { pace: GUST.pace, tail: GUST.tail, rest: 0, wide: GUST.wide, seen: 260, ends: 4, every: GUST.pace * period }));
}

/** The wind up there: white gusts going your way along the carpet, beside it and over it, now and then with a curl. */
function breeze(race: Race, clock: { value: number }, { path }: Race['track']['rugs'][number]): THREE.Mesh {
  const S = race.track.samples, k = { path }, strokes: Stroke[] = [], last = path[path.length - 1].s;
  for (let s = path[0].s - 30, i = 0; s < last - 20; s += 7, i++) {
    const out = i % 2 ? 1 : -1, wide = 1.5 + 9 * luck(i + 3), up = 0.6 + 6.5 * luck(i + 8) + (wide < 4 ? 2.5 : 0), r = 1.3 + 1.2 * luck(i + 14); // (never right in the way)
    const at = (m: number, x: number, y: number) => { const n = Math.round(Math.min(S.length - 1, s + m)), c = rugAt(k, Math.max(path[0].s, Math.min(last, n)))!; return v(onTrack(S[n], c.lat + out * (c.half * 0.4 + x), c.up + y)); };
    const b = at(34, wide, up + 0.9), f = S[Math.min(S.length - 1, s + 34)];
    strokes.push({ line: [at(0, wide, up), at(17, wide, up + 0.8), b, ...(i % 3 ? [] : curl(b, v(f.right).multiplyScalar(out), r, v(f.fwd), 5)), at(48, wide, up + 0.6), at(64, wide + 1, up)], seed: i });
  }
  return gusts(strokes, clock, { pace: 95, tail: 26, rest: 34, wide: 0.22, seen: 240, ends: 5 });
}

const TOWERS = { every: 17, faces: 7, long: 150, tier: 13 }; // m from one to the next, along the way
/** One slim tower, 1 m thick, its top at 0: tier upon tier, bare. */
function tower(seed: number): THREE.BufferGeometry {
  const { faces: C, long, tier } = TOWERS, pos: number[] = [], face: number[] = [], rows: THREE.Vector3[][] = [];
  const row = (y: number, wide: number, salt: number) => Array.from({ length: C }, (_, c) => { const a = ((c + 0.4 * luck(seed + salt)) / C) * 2 * Math.PI, w = wide * (1 - 0.2 * luck(seed + c * 7 + salt)); return new THREE.Vector3(Math.cos(a) * w, y - 1.2 * luck(seed + c * 3 + salt), Math.sin(a) * w); });
  for (let y = 0, n = 0; y > -long; y -= tier, n++) rows.push(row(y, 0.86 + 0.02 * n + 0.2 * luck(seed + n), n), row(y - tier * 0.8, 1 + 0.03 * n, n + 0.5));
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ink: number) => { for (const p of [a, b, c]) pos.push(p.x, p.y, p.z), face.push(ink); };
  for (let i = 1; i < rows.length; i++) for (let c = 0; c < C; c++) {
    const d = (c + 1) % C, [a, b] = [rows[i - 1], rows[i]], ink = luck(seed + i * 11 + c) > 0.68 ? -1 : 0;
    tri(a[c], b[d], b[c], ink), tri(a[c], a[d], b[d], ink);
  }
  const top = new THREE.Vector3(0, 1.4, 0);
  for (let c = 0; c < C; c++) tri(top, rows[0][(c + 1) % C], rows[0][c], -1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  g.computeVertexNormals();
  return g;
}

export class Carpet {
  readonly group = new THREE.Group();
  private blowers: { trap: Trap; blower: Blower }[] = [];
  private mills: ReturnType<typeof island>[] = [];
  private winds: { wind: THREE.Mesh; from: number; to: number; up: number }[] = [];

  constructor(race: Race, s0: number, s1: number, clock: { value: number }) {
    const S = race.track.samples, here = (s: number) => s >= s0 && s < s1, clouds = race.traps.filter((x) => x.def.kind === 'cloud' && here(x.s));
    const green = toon(INK.boost, { vary: 'vec4 vOn;', vertex: 'vOn = aOn;', move: WAVES, paint: WEAVE, uniforms: { uTime: clock } });
    green.side = THREE.DoubleSide;
    for (const k of race.track.rugs) if (here(k.path[0].s)) {
      const m = new THREE.Mesh(cloth(race, k), green);
      m.receiveShadow = true;
      // (its shade on the road is cast by an unseen one just below: its own waves would fall in its own shade)
      const shade = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      shade.position.y = -1.5;
      shade.castShadow = true;
      const wind = breeze(race, clock, k);
      this.group.add(m, shade, wind), this.winds.push({ wind, from: k.path[0].s, to: k.path[k.path.length - 1].s, up: k.path[0].up });
    }
    for (const trap of clouds) {
      const blower = new Blower(trap, race);
      this.group.add(blower.group), this.blowers.push({ trap, blower });
    }
    this.group.add(...blows(race, clouds, clock));
    // towers by both sides, alone or two together, some near and tall, the rest further and further off; and an island now and then
    const free = room(race), spots: THREE.Matrix4[][] = [[], [], []], q = new THREE.Quaternion();
    for (let s = s0 + 150; s < s1; s += 260) for (const side of [1, -1]) {
      const f = S[s], p = free(s, side, 13, 26);
      if (!p) continue;
      const o = island(new THREE.Vector3(p.x, f.p.y - 2, p.z), 13, s, Math.atan2(-f.fwd.x, -f.fwd.z) - side * 0.45, 'mill');
      this.group.add(o.group), this.mills.push(o);
      break;
    }
    for (let s = s0 + 50, i = 0; s < s1; s += TOWERS.every, i++) for (const side of [-1, 1]) {
      const l = (n: number) => luck(i * 2.7 + side + n), r = 2.1 + 1.9 * l(1), off = l(2) < 0.45 ? 4 + 5 * l(3) : 14 + 60 * l(3), p = free(s + Math.floor(6 * l(4)), side, r, off);
      if (p) spots[i % 3].push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, S[s].p.y + 7 + 24 * l(5) + off * 0.15, p.z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.7).clone(), new THREE.Vector3(r, 1, r)));
    }
    spots.forEach((some, n) => {
      const mesh = new THREE.InstancedMesh(tower(n * 17 + 3), cliff(true), some.length);
      some.forEach((m, i) => mesh.setMatrixAt(i, m));
      this.group.add(mesh);
    });
  }
  /** `eye` = where the ball the camera follows is; `s`, `high` = its metre, and how far over the road. */
  update(time: number, eye: THREE.Vector3, s: number, high: number): void {
    if (!this.group.parent) return;
    for (const { wind, from, to, up } of this.winds) wind.visible = s > from - 12 && s < to + 25 && high > up - HOVER; // (only for whoever is up there)
    for (const { trap, blower } of this.blowers) blower.update(time, trap.past(eye));
    for (const { blades, pace } of this.mills) blades.rotation.z = time * pace;
  }
}

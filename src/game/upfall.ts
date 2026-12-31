// The upside-down waterfall (sim/upfall.ts): a mountain across the river, the water going up its face in a chute of rock, foam climbing by both its edges and bursting off its top; and, where it goes in behind the curtain, the cave through to the other side. The water itself is the river's (water.ts).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Race } from '../sim/race.ts';
import { onTrack, type Sample } from '../sim/track.ts';
import { qBasis, scale } from '../sim/vec.ts';
import { upfallOf } from '../sim/upfall.ts';
import { DEPTH, inks, luck, MIST } from './place.ts';
import { CANYON, glsl, toon } from './toon.ts';

/** m the water goes on past where you leave it: up over the cave's mouth, or, off the top, into the air. */
export const BEYOND = { cave: 66, crest: 15 };
/** The mountain, m: half as wide, how thick over the top, how far its face stands behind the water, how much higher its shoulders are. */
const MASS = { half: 76, thick: 58, behind: 1.6, shoulders: 24, flat: 19 };
/** The rock at both sides of the water: [m out from its edge, m over the bed]. */
const BANK = [[-0.3, -1.4], [-0.2, 3.4], [1.2, 4.3], [3.4, 3.9], [4.8, 1.2], [5.6, -5]];
/** Foam: how many climb by the edges, and burst off the top; m/s they climb at; s they fly. */
const FOAM = { climb: 90, burst: 130, speed: 62, fly: 1.7, falls: 22 };
/** How the water draws you out: how long, 0..1, by how hard it takes you; rad it coils per m; m your head is ahead. */
const DRAWN = { long: 0.62, curl: 0.06, ahead: 1.6, settles: 45 };

const v = (p: unknown) => new THREE.Vector3().copy(p as THREE.Vector3);

/** What the water does to whoever is `s` m along (and a bit): pulled out like a drop, its head ahead and its tail waving behind. As a black hole's swirl (hole.ts), with no turning. */
export function pulled(S: Sample[], s: number): { turn: number; out: number; curl: number; ahead: number; long: number } | null {
  const i = Math.max(0, Math.min(S.length - 1, Math.floor(s))), hard = S[i].rise ?? 0;
  if (!hard) return null;
  let on = 0; // (little by little: it only just begins to take you)
  while (on < DRAWN.settles && S[i - on]?.rise) on++;
  const k = hard * Math.min(1, on / DRAWN.settles);
  return { turn: 0, out: 0, curl: DRAWN.curl * k, ahead: DRAWN.ahead * k, long: DRAWN.long * k };
}

const PAINT = `
  float bed = noise(vec2(vOn.y * 0.045, vOn.z * 0.55)), line = noise(vec2(vOn.y * 0.05 + 40.0, vOn.z * 2.6));
  tone = mix(WALL, WALLDARK, cut(0.56, bed));
  tone = mix(tone, WALLLINE, cut(0.8, line) * (1.0 - far));`;

/** Triangles, each with its own face, from quads and fans of points; `on` = what `vOn` needs of each. */
class Facets {
  private pos: number[] = [];
  private on: number[] = [];
  tri(...at: [THREE.Vector3, number[]][]): void {
    for (const [p, on] of at) this.pos.push(p.x, p.y, p.z), this.on.push(...on);
  }
  quad(a: [THREE.Vector3, number[]], b: [THREE.Vector3, number[]], c: [THREE.Vector3, number[]], d: [THREE.Vector3, number[]]): void {
    this.tri(a, b, c), this.tri(a, c, d);
  }
  get geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(this.on, 4));
    g.setAttribute('aFace', new THREE.Float32BufferAttribute(new Float32Array(this.pos.length / 3), 1));
    g.computeVertexNormals();
    return g;
  }
}

export class Upfall {
  readonly group = new THREE.Group();
  private clock = { value: 0 };
  private S: Sample[];
  private at: NonNullable<ReturnType<typeof upfallOf>>;
  private foam: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private p = new THREE.Vector3();
  private size = new THREE.Vector3();
  private none = new THREE.Quaternion();

  constructor(race: Race) {
    this.S = race.track.samples;
    this.at = upfallOf(this.S)!;
    this.group.add(this.mountain(), this.chute());
    if (this.at.cave) this.group.add(this.cave());
    this.foam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), toon(0xffffff, { shade: [0.72, 0.88, 0.97] }), FOAM.climb + FOAM.burst);
    this.foam.frustumCulled = false;
    this.group.add(this.foam);
  }
  /** The frame of its face: from the last metre of water, x to the left, y up, z on, level; and how far back it leans, m for each one up. */
  private get face(): { to: THREE.Matrix4; back: THREE.Matrix4; lean: number } {
    const f = this.S[this.at.top - 1], on = new THREE.Vector3(f.fwd.x, 0, f.fwd.z).normalize(), to = new THREE.Matrix4().compose(v(f.p), new THREE.Quaternion().copy(qBasis(scale(f.right, -1), { x: 0, y: 1, z: 0 }, on)), new THREE.Vector3(1, 1, 1));
    return { to, back: to.clone().invert(), lean: Math.hypot(f.fwd.x, f.fwd.z) / f.fwd.y };
  }
  /** Where its way through the rock comes in and out of it, seen from its face: the middle of each mouth, and how wide and high. */
  private mouths(): { x: number; y: number; z: number; w: number; h: number }[] {
    const { S, at: { top, out, cave } } = this, { back, lean } = this.face;
    if (!cave) return [];
    const r = S[top].shaft! - 0.6, ys: number[] = [];
    for (let s = top; s < out; s++) for (const k of [-1, 1]) {
      const p = v(onTrack(S[s], 0, S[s].mid + k * r)).applyMatrix4(back);
      if (Math.abs(p.z - p.y * lean - MASS.behind) < 1.2) ys.push(p.y);
    }
    const end = S[out - 1], far = v(onTrack(end, 0, end.mid)).applyMatrix4(back), lo = Math.min(...ys), hi = Math.max(...ys);
    return [{ x: 0, y: (lo + hi) / 2, z: 0, w: r, h: (hi - lo) / 2 }, { x: 0, y: far.y, z: far.z, w: r, h: r }];
  }

  private mountain(): THREE.Mesh {
    const { S, at: { cave, foot, top } } = this, { to, back, lean } = this.face, mouths = this.mouths(), far = mouths[1]?.z, thick = far ? far - 3 : MASS.thick, over = cave ? BEYOND.cave + 1 : 0.4, floor = v(S[foot].p).applyMatrix4(back).y - DEPTH, F = new Facets();
    // its outline from above, all round: a broad flat face, the rest hewn; `flat` = part of the face the water goes up
    const { half } = MASS, round: { x: number; z: number; flat: boolean; high: number }[] = [], N = 16;
    for (let i = 0; i <= N; i++) {
      const x = half - (2 * half * i) / N, flat = Math.abs(x) < MASS.flat;
      round.push({ x, z: flat ? 0 : 20 * (Math.abs(x) / half) ** 3 + 5 * luck(i + 0.3) - 1, flat, high: flat ? 0 : 5 + MASS.shoulders * luck(i * 1.7 + 4) * (1 - 0.35 * (Math.abs(x) / half)) });
    }
    for (let i = 1; i < 5; i++) round.push({ x: -half - 5 * Math.sin((i / 5) * Math.PI) + 4 * luck(i + 20), z: 20 + ((thick - 28) * i) / 5, flat: false, high: 12 * luck(i + 30) });
    for (let i = 0; i <= N; i++) { const x = -half + (2 * half * i) / N; round.push({ x, z: thick - 14 * (Math.abs(x) / half) ** 3 - (far && Math.abs(x) < 16 ? 0 : 5 * luck(i + 50)), flat: false, high: 4 + 12 * luck(i + 60) }); }
    for (let i = 1; i < 5; i++) round.push({ x: half + 5 * Math.sin((i / 5) * Math.PI) - 4 * luck(i + 70), z: 20 + ((thick - 28) * (5 - i)) / 5, flat: false, high: 12 * luck(i + 80) });
    // up it goes, ledge upon ledge
    const LEVELS = 13, M = round.length;
    const spot = (i: number, k: number): [THREE.Vector3, number[]] => {
      const c = round[i % M], y1 = over + c.high, y = floor + ((y1 - floor) * k) / LEVELS + (k && k < LEVELS && !c.flat ? 5 * (luck(i % M + k * 3.1) - 0.5) : 0), out = c.flat ? 1 : 1 + (k % 2 ? 0.05 : -0.02) + 0.04 * luck((i % M) * 1.3 + k);
      const mid = thick / 2, z = c.flat ? y * lean + MASS.behind : mid + (c.z - mid) * out + (c.z < mid ? y * lean * (y < 0 ? 1 : 0.6) + MASS.behind : 0);
      return [new THREE.Vector3(c.x * out, y, z), [c.x + c.z, y, y - y1, 0]];
    };
    for (let k = 0; k < LEVELS; k++) for (let i = 0; i < M; i++) F.quad(spot(i, k), spot(i, k + 1), spot(i + 1, k + 1), spot(i + 1, k));
    const hub: [THREE.Vector3, number[]] = [new THREE.Vector3(0, over + 1, thick / 2), [0, over, 0.5, 0]];
    for (let i = 0; i < M; i++) F.tri(spot(i, LEVELS), hub, spot(i + 1, LEVELS));
    const bore = mouths.map(({ y, w, h }, i) => `if (vAt.z ${i ? '>' : '<'} ${(thick / 2).toFixed(1)} && length(vec2(vAt.x / ${w.toFixed(2)}, (vAt.y - ${y.toFixed(2)}) / ${h.toFixed(2)})) < 1.0) discard;`).join('\n');
    const mat = toon(CANYON.wall, { vary: 'vec4 vOn; vec3 vAt;', vertex: 'vOn = vec4(cameraPosition.y - at.y, aOn.x, at.y * 0.35, aOn.z); vAt = transformed;', paint: `${bore} ${inks(CANYON, `${PAINT}
      tone = mix(tone, LIP, cut(-2.2 + 1.8 * noise(vOn.yy * 0.2), vOn.w));
      ${MIST}`)}` });
    mat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(F.geometry, mat);
    mesh.applyMatrix4(to);
    return mesh;
  }

  /** The bed of the water and the rock at both its sides, from the river up. */
  private chute(): THREE.Mesh {
    const { S, at: { foot, top, cave } } = this, F = new Facets(), steps: number[] = [], [mouth] = this.mouths(), { back } = this.face, more = cave ? BEYOND.cave : 0;
    for (let s = foot - 2; s < top + more; s += 5) steps.push(s);
    steps.push(top - 1 + more);
    const profile = [...BANK.map(([out, up]) => [-1, out, up]).reverse(), ...BANK.map(([out, up]) => [1, out, up])];
    const spot = (n: number, k: number): [THREE.Vector3, number[]] => {
      const s = steps[n], f = S[Math.min(top - 1, s)], [side, out, up] = profile[k], big = 1 + (up > 2 && n ? 0.35 * (luck(n * 1.7 + side) - 0.4) : 0), p = v(onTrack(f, side * (f.half + out + (out > 2 ? 1.6 * luck(n + side * 9) : 0)), up * big));
      if (s > top - 1) p.addScaledVector(f.fwd as THREE.Vector3, s - top + 1);
      return [p, [side * (s + 200 * k), up, 0, 0]];
    };
    for (let n = 1; n < steps.length; n++) for (let k = 1; k < profile.length; k++) F.quad(spot(n - 1, k - 1), spot(n - 1, k), spot(n, k), spot(n, k - 1));
    const g = F.geometry, local = g.attributes.position.clone().applyMatrix4(back), on = g.attributes.aOn;
    for (let i = 0; i < on.count; i++) on.setZ(i, local.getX(i)), on.setW(i, local.getY(i));
    const mat = toon(CANYON.wall, { vary: 'vec4 vOn; vec2 vAt; float vUp;', vertex: 'vOn = vec4(0.0, (at.x + at.z) * 1.6, at.y, 0.0); vAt = aOn.zw; vUp = aOn.y;', paint: `${mouth ? `if (length(vec2(vAt.x / ${mouth.w.toFixed(2)}, (vAt.y - ${mouth.y.toFixed(2)}) / ${mouth.h.toFixed(2)})) < 1.0) discard;` : ''}
      ${inks(CANYON, `${PAINT} tone = mix(tone, LIP, cut(3.3 + 0.5 * noise(vOn.yz * 0.3), vUp));`)}` });
    mat.side = THREE.DoubleSide;
    return new THREE.Mesh(g, mat);
  }

  /** Through the rock: ribs of it rushing by, darker toward the middle, the stream running along its foot, and the light of the other side at its end. */
  private cave(): THREE.Mesh {
    const { S, at: { top, out } } = this, { back, lean } = this.face, F = new Facets(), N = 15, rows: number[] = [];
    for (let s = top; s < out - 1; s += 4) rows.push(s);
    rows.push(out - 1);
    const spot = (n: number, k: number): [THREE.Vector3, number[]] => {
      const s = rows[n], f = S[s], a = ((k % N) / N) * 2 * Math.PI, rib = n % 3 === 1 ? 0.88 : 1.04, low = -Math.cos(a), r = f.shaft! * (low < -0.8 ? 0.98 : rib * (0.95 + 0.1 * luck(n * 3.3 + (k % N)))), p = v(onTrack(f, Math.sin(a) * r, f.mid + low * r)), at = p.clone().applyMatrix4(back);
      return [p, [Math.sin(a) * r, s, low, at.z - at.y * lean - MASS.behind]];
    };
    for (let n = 1; n < rows.length; n++) for (let k = 0; k < N; k++) F.quad(spot(n - 1, k), spot(n, k), spot(n, k + 1), spot(n - 1, k + 1));
    // (its far mouth: a collar of rock)
    const end = S[out - 1], collar = new THREE.TorusGeometry(end.shaft! + 0.6, 2.4, 5, 15).toNonIndexed(), n = collar.attributes.position.count;
    collar.applyMatrix4(new THREE.Matrix4().compose(v(onTrack(end, 0, end.mid)), new THREE.Quaternion().copy(qBasis(scale(end.right, -1), end.up, end.fwd)), new THREE.Vector3(1, 1, 1)));
    collar.deleteAttribute('uv'), collar.computeVertexNormals();
    collar.setAttribute('aOn', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [30, out, 1, 9]).flat(), 4)), collar.setAttribute('aFace', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    const long = (out - top).toFixed(1);
    const mat = toon(CANYON.wall, { uniforms: { uTime: this.clock }, vary: 'vec4 vOn; vec4 vAt;', vertex: 'vOn = vec4(0.0, (at.x + at.z) * 1.6, at.y, 0.0); vAt = aOn;', paint: `if (vAt.w < 0.0) discard;
      ${inks(CANYON, PAINT)}
      float k = (vAt.y - ${top.toFixed(1)}) / ${long}, deep = min(k * 2.2, (1.0 - k) * 2.6), inside = 1.0 - step(25.0, vAt.x);
      vec3 dusk = ${glsl(0x8a4a3c)}, night = ${glsl(0x4d2a45)};
      tone = mix(tone, mix(dusk, dusk * 0.8, cut(0.56, bed)), inside * step(0.12, deep));
      tone = mix(tone, mix(night, night * 0.8, cut(0.56, bed)), inside * step(0.42, deep));
      // the stream, quick and dark, foam by its edges
      float wide = 1.0 - cut(5.4 + 0.7 * noise(vec2(vAt.y * 0.3 - uTime * 12.0, 1.0)), abs(vAt.x)), wet = inside * wide * step(vAt.z, -0.6);
      vec3 water = mix(${glsl(0x0b5fae)}, ${glsl(0x4cc0ee)}, cut(0.72, noise(vec2(vAt.x * 1.6, (vAt.y - uTime * 80.0) * 0.05))));
      water = mix(water, vec3(0.96), cut(4.5 + 0.7 * noise(vec2(vAt.y * 0.4 - uTime * 16.0, 5.0)), abs(vAt.x)));
      tone = mix(tone, water, wet);
      unshaded = inside;` });
    mat.side = THREE.DoubleSide;
    return new THREE.Mesh(mergeGeometries([F.geometry, collar]), mat);
  }

  update(time: number, s: number): void {
    const { S, at: { foot, top, out, cave }, m, p, size, none, foam } = this;
    if (!(foam.visible = s > foot - 420 && s < out + 60)) return;
    this.clock.value = time;
    const last = S[top - 1], more = cave ? BEYOND.cave : 0, long = top - foot + more;
    for (let i = 0; i < FOAM.climb; i++) {
      // by both edges, hopping, up with the water
      const on = (time * FOAM.speed * (0.85 + 0.3 * luck(i + 5)) + luck(i) * long) % long, side = i % 2 ? 1 : -1, at = Math.min(top - 1, foot + Math.floor(on)), f = S[at], big = (0.45 + 0.85 * luck(i + 9)) * Math.min(1, on / 12);
      p.copy(onTrack(f, side * (f.half - 0.4 - 1.6 * luck(i + 3)), f.deep + 0.9 * Math.abs(Math.sin(on * 0.16 + i))) as THREE.Vector3).addScaledVector(f.fwd as THREE.Vector3, foot + on - at);
      foam.setMatrixAt(i, m.compose(p, none, size.setScalar(big)));
    }
    for (let i = 0; i < FOAM.burst; i++) {
      // off its top: up, out and down again, never in the way of whoever comes up its middle
      const t = (time / FOAM.fly + luck(i + 200)) % 1, sec = t * FOAM.fly, side = i % 2 ? 1 : -1, x = side * (2 + 9 * luck(i + 210)), away = side * (3 + 15 * luck(i + 220)), up = (cave ? 9 : 17) + (cave ? 7 : 15) * luck(i + 230), big = (0.6 + 1.5 * luck(i + 240)) * Math.min(1, t * 7) * (1 - t * t);
      p.copy(onTrack(last, x + away * sec, last.deep + (luck(i + 250) - 0.3) * 6 * sec) as THREE.Vector3).addScaledVector(last.fwd as THREE.Vector3, more + 2);
      p.y += up * sec - (FOAM.falls / 2) * sec * sec;
      foam.setMatrixAt(FOAM.climb + i, m.compose(p, none, size.setScalar(big)));
    }
    foam.instanceMatrix.needsUpdate = true;
  }
}

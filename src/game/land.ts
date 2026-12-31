// The sections already in the look of the game (toon.ts): their floor and walls, boosts, stones, and the great rocks they run among.
import * as THREE from 'three';
import type { Race } from '../sim/race.ts';
import { floorAt, locate, onTrack, type Sample } from '../sim/track.ts';
import type { Tilt } from '../sim/tilt.ts';
import type { Trap } from '../sim/traps.ts';
import { dot, len, qBasis, scale, sub, type V3 } from '../sim/vec.ts';
import { cliff } from './aloft.ts';
import { fort, FORT_COURSE } from './fort.ts';
import { BIOME } from '../sim/biomes.ts';
import { holeOf } from '../sim/hole.ts';
import { upfallOf } from '../sim/upfall.ts';
import { Upfall } from './upfall.ts';
import { yarnOf } from '../sim/yarn.ts';
import { Skein } from './yarn.ts';
import { Shoal } from './fish.ts';
import { shafts } from './shaft.ts';
import { Battery } from './battery.ts';
import { cables } from './cables.ts';
import { Carpet } from './carpet.ts';
import { Grove } from './grove.ts';
import { isle } from './isles.ts';
import { BRIDGE, Meadow, MEADOW_COURSE } from './meadow.ts';
import { Mud } from './mud.ts';
import { DEPTH, inks, luck, MIST, room } from './place.ts';
import type { Post } from './place.ts';
import { hiddenRings, type Shackle, type Stand } from './rings.ts';
import { round } from './round.ts';
import { MOSAIC } from './siege.ts';
import { bowl, Speed, SPEED_BOOST, SPEED_COURSE } from './speed.ts';
import { Tipping } from './tipping.ts';
import { CANYON, FORT, INK, MEADOW, PAINTS, SPEED, STORM_AIR, toon, type World } from './toon.ts';
import { overArches } from './wind.ts';

/** The biomes: the name each goes by, how it is drawn, and its sections. */
const BIOMES: { name: string; world: World; stand: Stand; sections: string[] }[] = [
  { name: 'Velocidad', world: SPEED, stand: 'speed', sections: BIOME.Velocidad },
  { name: 'Fortaleza', world: FORT, stand: 'fort', sections: BIOME.Fortaleza },
  { name: 'Pradera', world: MEADOW, stand: 'meadow', sections: BIOME.Pradera },
  { name: 'Los Rápidos', world: CANYON, stand: 'river', sections: BIOME['Los Rápidos'] },
  { name: 'Las Alturas', world: SPEED, stand: 'aloft', sections: BIOME['Las Alturas'] }, // (its rock, sails and clouds in aloft.ts; its ramps and landings are the speed sections')
];
const DRAWN: Record<string, World> = Object.fromEntries(BIOMES.flatMap(({ world, sections }) => sections.map((x) => [x, world])));

const ROCK = `
  float bed = noise(vec2(vOn.y * 0.045, vOn.z * 0.55)), line = noise(vec2(vOn.y * 0.05 + 40.0, vOn.z * 2.6));
  tone = mix(WALL, WALLDARK, cut(0.56, bed));
  tone = mix(tone, WALLLINE, cut(0.8, line) * (1.0 - far));`;
/** Floor (0), walls (1), and the rest of the slab (2). vOn = lat, metre, height, the wall's height there. */
const COURSE = `
  if (vFace < 0.5) {
    float off = abs(vOn.x), run = vOn.y - 0.02 * vOn.x * vOn.x + 1.6 * noise(vec2(vOn.x * 0.5, vOn.y * 0.1)); // (bands bent back, as arrows on)
    tone = mix(FLOOR, FLOORDARK, cut(0.5, abs(fract(run / 10.0) - 0.5) * 2.0));
    tone = mix(tone, FLOORLINE, cut(0.79, noise(vec2(vOn.x * 1.5, vOn.y * 0.06))) * (1.0 - far));
  } else {
    ${ROCK}
    float down = vOn.w - vOn.z;
    tone = mix(tone, LIP, 1.0 - cut(0.3 + 0.16 * noise(vec2(vOn.y * 0.35, 3.0)), down));
  }`;
const BOOST = `
  float arrow = abs(fract((vOn.y + abs(vOn.x) * 0.75 - uTime * 16.0) / 4.0) - 0.5) * 2.0;
  tone = mix(tone, LINE, max(cut(0.62, arrow) * (1.0 - far), cut(vOn.z - 0.35, abs(vOn.x))));`;

/** A rock turned from its outline [radius, height], bottom to top, in a few flat faces, none quite like the next. */
function carve(outline: [number, number][], faces: number, seed: number, rough: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), faces), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const face = Math.floor(i / outline.length) % faces, k = 1 - rough * luck(seed + face * 7 + (i % outline.length) * 0.31);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** A crag, hewn along its spine as thick as what you hit: big flat faces, ledge upon ledge. `aFace` = 1 on those that look up, -1 on a few of the rest, paler. */
export function hew(trap: Trap): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), FACES = 7;
  if (trap.def.kind !== 'crag') return g;
  const { spine } = trap.def, seed = trap.s * 0.37 + spine[0][0] * 1.7 + spine[0][1], rings: THREE.Vector3[][] = [], pos: number[] = [], face: number[] = [];
  const tip = (k: 0 | 1) => { // (its ends: rounded off, as far as you hit them)
    const [q, p] = k ? spine.slice(-2) : [spine[1], spine[0]], l = Math.hypot(p[0] - q[0], p[1] - q[1]);
    return new THREE.Vector3(-(p[0] + ((p[0] - q[0]) / l) * p[2]), p[1] + ((p[1] - q[1]) / l) * p[2], 0);
  };
  rings.push(Array.from({ length: FACES }, () => tip(0)));
  spine.slice(1).forEach(([x1, y1, r1], i) => {
    const [x0, y0, r0] = spine[i], long = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(long / Math.max(1.7, r0 + r1 - 1))), ax = (x1 - x0) / long, ay = (y1 - y0) / long;
    for (let j = i ? 1 : 0; j <= n; j++) {
      const k = j / n, at = rings.length, r = (r0 + (r1 - r0) * k) * (at % 2 ? 1.14 : 0.92), turn = (luck(seed + at) - 0.5) * 0.5;
      rings.push(Array.from({ length: FACES }, (_, c) => {
        const a = ((c + turn) / FACES) * 2 * Math.PI, out = r * (1 - 0.16 * luck(seed + c * 7 + at * 0.31)), slip = (luck(seed + c * 3 + at * 5.3) - 0.5) * 0.5 * r;
        return new THREE.Vector3(-(x0 + ax * (long * k + slip) + ay * Math.cos(a) * out), y0 + ay * (long * k + slip) - ax * Math.cos(a) * out, Math.sin(a) * out);
      }));
    }
  });
  rings.push(Array.from({ length: FACES }, () => tip(1)));
  const u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion().copy(trap.pose(0).q);
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const n = u.subVectors(b, a).cross(v.subVectors(c, a));
    if (n.lengthSq() < 1e-8) return;
    const up = n.normalize().applyQuaternion(q).y > 0.6 ? 1 : luck(seed + pos.length * 0.13) > 0.68 ? -1 : 0;
    for (const p of [a, b, c]) pos.push(p.x, p.y, p.z), face.push(up);
  };
  for (let i = 1; i < rings.length; i++) for (let c = 0; c < FACES; c++) {
    const d = (c + 1) % FACES, [a, b] = [rings[i - 1], rings[i]];
    tri(a[c], b[d], b[c]), tri(a[c], a[d], b[d]);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  g.computeVertexNormals();
  return g;
}

/** A piece of the scenery still to be built, and the metres of course it goes with. Done bit by bit: whole, some take longer than a frame. */
export interface Job { s0: number; s1: number; run: () => Generator<void, void> }

export class Land {
  readonly group = new THREE.Group();
  readonly clock = { value: 0 };
  private names: { name: string; s: number }[];
  private spans: { s0: number; s1: number; world: World; yarn?: boolean }[];
  /** The boosts of a chain, and what lights each, 0..1. */
  readonly links: { link: number; lit: (k: number) => void }[] = [];
  /** The boosts of a colour, the same: lit for whoever is painted with it. */
  readonly tints: { color: number; lit: { value: number } }[] = [];
  readonly mud = new Mud();
  /** The hidden rings, by hook. */
  readonly hidden = new Map<number, Shackle>();
  /** What goes over with a floor that tips. */
  readonly tipping: Tipping[] = [];
  readonly groves: Grove[] = [];
  readonly batteries: { battery: Battery; s0: number; s1: number }[] = [];
  readonly carpets: Carpet[] = [];
  private lively: (Speed | Meadow)[] = []; // what moves in them
  private upfall: Upfall | null = null;
  private skein: Skein | null = null;
  /** The fish over it, if it has them. */
  shoal: Shoal | null = null;
  // (vOn as the course's, for the same beds of rock)
  private stone = toon(CANYON.wall, { vary: 'vec4 vOn;', vertex: 'vOn = vec4(0.0, (at.x + at.z) * 1.6, at.y, position.y);', paint: inks(CANYON, `${ROCK} tone = mix(tone, LIP, cut(4.55 + 0.5 * noise(vOn.yy * 0.4), vOn.w));`) });
  /** A rock in a tube of water: cream wherever it looks up. */
  readonly reef = toon(CANYON.wall, { vary: 'vec4 vOn; float vFace;', vertex: 'vOn = vec4(0.0, (at.x + at.z) * 1.6, at.y, 0.0); vFace = aFace;', paint: inks(CANYON, `${ROCK} tone = mix(tone, LIP, step(0.5, vFace));`) });
  /** A rock in the sky, its foot lost in the clouds. */
  readonly cliff = cliff(true);
  readonly canyon = cliff(true, undefined, true);
  /** The same, over a storm's. */
  readonly gloomy = cliff(true, STORM_AIR.haze);
  private yellow = toon(INK.arch);
  private cream = toon(INK.lip);

  constructor(race: Race) {
    const { sections, length } = race.track, S = race.track.samples, yarn = yarnOf(S), out = holeOf(S)?.out ?? upfallOf(S)?.out ?? yarn?.out;
    this.names = sections;
    this.spans = sections.flatMap((x, i) => {
      const world = DRAWN[x.name], s1 = sections[i + 1]?.s ?? length, next = DRAWN[sections[i + 1]?.name];
      // (past a black hole, the water going up or the yarn, already the world it leads to; the yarn is a road of its own)
      if (yarn && yarn.from > x.s && yarn.out < s1 && world && next) return [{ s0: x.s, s1: yarn.from, world }, { s0: yarn.from, s1: yarn.out, world, yarn: true }, { s0: yarn.out, s1, world: next }];
      if (out && out > x.s && out < s1 && world && next) return [{ s0: x.s, s1: out, world }, { s0: out, s1, world: next }];
      return world ? [{ s0: x.s, s1, world }] : [];
    });
    this.group.add(this.mud.group);
  }

  /** The sections, two pieces each: the course itself, and what dresses it. */
  jobs(race: Race): Job[] {
    return this.spans.flatMap(({ s0, s1, world, yarn }) => yarn ? [{ s0, s1, run: () => this.spool(race) }] : [
      { s0, s1, run: () => this.bare(race, s0, s1, world) },
      { s0, s1, run: () => this.dress(race, s0, s1, world) },
    ]);
  }

  world(s: number): World | undefined {
    return this.spans.find((x) => s >= x.s0 && s < x.s1)?.world;
  }
  /** What holds up the rings there. */
  stand(s: number): Stand {
    const name = this.names.filter((x) => x.s <= s).pop()?.name ?? '';
    return BIOMES.find((b) => b.sections.includes(name))?.stand ?? 'speed';
  }
  has(s: number): boolean {
    return this.spans.some((x) => s >= x.s0 && s < x.s1);
  }
  /** `s` = the metre the player is at. */
  update(time: number, s: number): void {
    this.clock.value = time;
    this.upfall?.update(time, s);
    this.skein?.update(time);
    for (const x of this.lively) x.update(time);
  }

  private *spool(race: Race): Generator<void, void> {
    this.group.add((this.skein = new Skein(race)).group);
  }
  /** The course itself, with what lies on it. */
  private *bare(race: Race, s0: number, s1: number, world: World): Generator<void, void> {
    this.group.add(yield* this.course(race, s0, s1, world));
    for (const t of race.tilts) if (t.s0 >= s0 && t.s0 < s1) this.group.add(yield* this.course(race, s0, s1, world, t));
    for (const k of race.track.strips) if (k.s0 >= s0 && k.s0 < s1 && k.kind === 'boost') this.group.add(this.boost(race, k));
    const mud = race.track.strips.filter((k) => k.kind === 'mud' && k.s0 >= s0 && k.s0 < s1);
    if (mud.length) this.group.add(this.mud.lay(race, mud));
  }
  /** And what stands about it. */
  private *dress(race: Race, s0: number, s1: number, world: World): Generator<void, void> {
    const posts: Post[] = [], rings = world === SPEED && round(race, s0, s1);
    if (rings) this.group.add(rings);
    yield;
    if (world === CANYON) {
      this.group.add(this.rocks(race, s0, s1));
      yield;
      const up = upfallOf(race.track.samples);
      if (up && up.foot >= s0 && up.foot < s1) {
        (this.upfall = new Upfall(race)), this.group.add(this.upfall.group);
        if (up.fish) (this.shoal = new Shoal(race.track.samples, race.balls.length)), this.group.add(this.shoal.group);
      }
      yield;
      for (const k of race.track.isles) if (k.s0 >= s0 && k.s0 < s1) this.group.add(this.isle(race, k));
    }
    else if (world === FORT) {
      yield* fort(race, s0, s1, this.group, posts);
      yield;
      for (const o of shafts(race, s0, s1)) this.group.add(o);
      yield;
      if (race.traps.some((t) => t.def.kind === 'salvo' && t.s >= s0 && t.s < s1)) {
        const battery = new Battery(race, s0, s1);
        this.group.add(battery.group), this.batteries.push({ battery, s0, s1 });
      }
    }
    else if (world === MEADOW) {
      const grove = new Grove(race, s0, s1);
      yield;
      const meadow = new Meadow();
      yield* meadow.build(race, s0, s1, this.group, this.tipping, posts);
      this.lively.push(meadow);
      if (grove.meshes.length) this.group.add(...grove.meshes), this.groves.push(grove);
    }
    else {
      const speed = new Speed();
      yield* speed.build(race, s0, s1, this.group, posts);
      this.lively.push(speed);
      yield;
      if (race.track.rugs.some(({ path: [{ s }] }) => s >= s0 && s < s1)) {
        const carpet = new Carpet(race, s0, s1, this.clock);
        this.group.add(carpet.group), this.carpets.push(carpet);
      }
      if (race.track.cables.some((k) => k.s0 >= s0 && k.s0 < s1)) this.group.add(...cables(race, s0, s1, this.clock));
    }
    yield;
    if (world === SPEED && race.traps.some((t) => t.def.kind === 'gate' && t.s >= s0 && t.s < s1)) this.group.add(overArches(race, s0, s1, this.clock));
    this.group.add(hiddenRings(race, s0, s1, this.stand(s0), posts, this.hidden));
  }
  private *course(race: Race, s0: number, s1: number, world: World, tilt?: Tilt): Generator<void, THREE.Mesh> {
    const m = race.mesh, S = race.track.samples, pos: number[] = [], on: number[] = [], face: number[] = [], ups: { at: number; up: V3 }[] = [];
    type Corner = { p: V3; f: Sample; i: number; lat: number; height: number };
    const corners = new Map<number, Corner>(); // (each is shared by some six triangles)
    const corner = (v: number): Corner => {
      let c = corners.get(v);
      if (!c) {
        const p = { x: m.positions[v * 3], y: m.positions[v * 3 + 1], z: m.positions[v * 3 + 2] }, i = m.ringOf[v], f = S[i], { lat, height } = locate(f, p);
        corners.set(v, (c = { p, f, i, lat, height }));
      }
      return c;
    };
    const round = race.track.court ? m.sampleOf.indexOf(S.length - 1) : Infinity;
    // (they come in the course's order)
    for (let tri = m.sampleOf.findIndex((s) => s >= s0); tri >= 0 && m.sampleOf[tri] < s1; tri++) {
      if (tri % 1500 === 0) yield;
      if (race.tiltAt(m.sampleOf[tri]) !== tilt) continue;
      if ([0, 1, 2].some((j) => S[m.ringOf[m.indices[tri * 3 + j]]].yarn)) continue; // (the drop off the end of the yarn: nothing holds it up)
      const at = [0, 1, 2].map((j) => corner(m.indices[tri * 3 + j]));
      const every = (is: (x: (typeof at)[number]) => boolean) => at.every(is), ys = at.map((x) => (m.floor[tri] ? x.f.p.y : x.p.y)), falls = (world === CANYON || world === MEADOW) && Math.max(...ys) - Math.min(...ys) > 5; // (a floor, by its middle: a broad one that banks isn't a drop)
      const court = tri >= round && race.track.court; // (past the finish)
      const kind = falls || !every((x) => (court ? len(sub(x.p, court.mid)) < court.r + 0.3 : Math.abs(x.lat) < x.f.half + 0.05) && x.height > -0.05) ? 2 : m.floor[tri] ? 0 : 1;
      // (a floor that winds, by its own up: by its triangles, the edge of the shade would be a saw)
      if (!kind && world === SPEED) at.forEach(({ f, lat }, j) => ups.push({ at: pos.length / 3 + j, up: floorAt(f, lat).up }));
      for (const { p, f, i, lat, height } of at) {
        const curl = f.helix ? 0 : f.curl, along = i + (court ? dot(sub(p, f.p), f.fwd) : 0), last = !kind && world === MEADOW ? [f.half, Math.max(0, f.hump)] : !kind && world === FORT ? [f.half, 0] : kind || world !== SPEED ? [height, f.wall] : [(f.half * curl) / Math.PI, Math.abs(lat * curl)]; // (see SPEED_COURSE)
        pos.push(p.x, p.y, p.z), on.push(lat, along, ...last), face.push(kind);
      }
    }
    const rocks = race.traps.flatMap(({ def, s }) => (def.kind === 'boulder' && s >= s0 && s < s1 ? [{ s, r: def.r }] : []));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
    g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
    g.computeVertexNormals();
    for (const { at, up } of ups) g.attributes.normal.setXYZ(at, up.x, up.y, up.z);
    const mesh = new THREE.Mesh(g, toon(world.floor, { vary: 'vec4 vOn; float vFace;', vertex: 'vOn = aOn; vFace = aFace;', paint: inks(world, world === FORT ? FORT_COURSE : world === MEADOW ? (tilt ? BRIDGE : MEADOW_COURSE) : world === SPEED ? SPEED_COURSE + (rocks.length ? bowl(rocks) : '') : COURSE), shade: world.shade, crisp: world === SPEED }));
    if (tilt) this.tipping.push(new Tipping(race, tilt, g));
    mesh.receiveShadow = true; // (it casts none: the walls' own, a jagged sliver at their foot, only dirtied the foam)
    return mesh;
  }

  /** Green, with pale arrows running on; those of a colour, mosaic. */
  private boost(race: Race, k: Race['track']['strips'][number]): THREE.Mesh {
    const { samples } = race.track, tilt = race.tiltAt(k.s0), pos: number[] = [], on: number[] = [], idx: number[] = [], lit = { value: 0 }, plain = [SPEED, FORT, MEADOW].includes(this.world(k.s0)!), tinted = k.color >= 0, N = samples[k.s0].curl || samples[k.s0].twist || tilt ? 8 : 1; // (pieces across, to follow a floor that winds)
    for (let s = k.s0; s <= k.s1; s++) for (let i = 0; i <= N; i++) {
      const x = (2 * i) / N - 1, p = onTrack(samples[s], k.lat + x * k.half, 0.05), v = pos.length / 3;
      pos.push(p.x, p.y, p.z);
      on.push(x * k.half, tinted ? s - k.s0 : s, k.half, k.s1 - k.s0);
      if (i < N && s < k.s1) idx.push(v, v + 1, v + N + 2, v, v + N + 2, v + N + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, toon(tinted ? PAINTS[k.color] : INK.boost, { vary: 'vec4 vOn;', vertex: 'vOn = aOn;', paint: tinted ? MOSAIC : plain ? SPEED_BOOST : inks(CANYON, BOOST), shade: tinted ? FORT.shade : undefined, crisp: plain, uniforms: { uTime: this.clock, uLit: lit } }));
    if (tilt) this.tipping.push(new Tipping(race, tilt, g));
    if (tinted) this.tints.push({ color: k.color, lit });
    if (k.link >= 0) this.links.push({ link: k.link, lit: (x) => (lit.value = x) });
    mesh.receiveShadow = true;
    return mesh;
  }

  /** Great rocks standing out of the clouds: beside the course, to go rushing by, and the two the river falls between. */
  private rocks(race: Race, s0: number, s1: number): THREE.InstancedMesh {
    const S = race.track.samples, spots: THREE.Matrix4[] = [], free = room(race);
    const place = (s: number, side: number, r: number, off: number, high: number) => {
      const f = S[s], p = free(s, side, r, off);
      if (p) spots.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, f.p.y + high, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s), new THREE.Vector3(r, 1, r)));
    };
    for (const c of race.track.cliffs) if (c > s0 && c < s1) for (const side of [-1, 1]) place(c - 12, side, 9, 2.5, 17);
    for (let s = s0 + 8, i = 0; s < s1; s += 13, i++) if (!S[s].sky) place(s, i % 2 ? 1 : -1, 3 + 5 * luck(i), 5 + 26 * luck(i + 50), -5 + 24 * luck(i + 90));
    // (radius 1, its top at 0)
    const g = carve([[0.75, -DEPTH], [0.7, -40], [0.62, -22], [0.78, -13], [0.7, -7], [0.98, -3.2], [1, -1.2], [0.86, 0], [0, 0.4]], 9, 3, 0.16);
    const mesh = new THREE.InstancedMesh(g, toon(CANYON.wall, { vary: 'vec4 vOn;', vertex: 'vOn = vec4(cameraPosition.y - at.y, (at.x + at.z) * 1.2, at.y * 0.35, position.y);', paint: inks(CANYON, `${ROCK}
      tone = mix(tone, LIP, cut(-1.3 + 0.9 * noise(vOn.yy * 0.3), vOn.w));
      ${MIST}`) }), spots.length);
    spots.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.frustumCulled = false;
    return mesh;
  }

  /** An island in the river: cream along its rim, bare rock behind. */
  private isle(race: Race, k: Race['track']['isles'][number]): THREE.Mesh {
    const mesh = new THREE.Mesh(isle(race.track, k, carve), toon(CANYON.wall, { vary: 'vec4 vOn; float vFace;', vertex: 'vOn = aOn; vFace = aFace;', paint: inks(CANYON, `
      if (vFace < 0.5) {
        tone = mix(WALL, FLOORLINE, cut(0.58, noise(vec2(vOn.x * 0.3, vOn.y * 0.11))));
        tone = mix(LIP, tone, cut(1.1 + 0.9 * noise(vec2(vOn.y * 0.3, 7.0)), vOn.x));
      } else {
        ${ROCK}
        tone = mix(tone, LIP, 1.0 - cut(0.4 + 0.3 * noise(vec2(vOn.y * 0.35, 3.0)), vOn.w));
      }`) }));
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  /** A stone in the river, as wide as what you hit. */
  stoneOf({ def, s }: Trap): THREE.Mesh | null {
    if (def.kind !== 'rock') return null;
    const { r, tall } = def, m = new THREE.Mesh(carve([[r * 1.06, 0], [r * 1.04, tall * 0.7], [r, tall], [r * 0.8, tall + r * 0.3], [r * 0.42, tall + r * 0.52], [0, tall + r * 0.56]], 9, s, 0.07), this.stone);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  /** The arch a section starts with. */
  arch(f: Sample): THREE.Group {
    const g = new THREE.Group(), w = f.half + 0.9, H = 7.4;
    for (const x of [-w, w]) {
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, H + 6, 8).translate(x, H / 2 - 3, 0), this.yellow));
      for (const y of [2.6, H]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.5, 8).translate(x, y, 0), this.cream));
    }
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w * 2, 1.1, 0.8).translate(0, H - 0.9, 0), this.yellow));
    g.position.copy(f.p);
    g.quaternion.copy(qBasis(scale(f.right, -1), f.up, f.fwd));
    g.traverse((o) => (o.castShadow = true));
    return g;
  }
}

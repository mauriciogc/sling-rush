// The air of a storm, drawn: its currents are round tunnels of wind, green as every boost, winding between the rocks.
import * as THREE from 'three';
import type { Race } from '../sim/race.ts';
import { currentAt } from '../sim/air.ts';
import { onTrack } from '../sim/track.ts';
import { luck } from './place.ts';
import { glsl, INK, toon } from './toon.ts';
import { gusts, type Stroke } from './wind.ts';

const storms = ({ track }: Race) => track.sections.map((x, i) => [x.s, track.sections[i + 1]?.s ?? track.length]).filter(([a, b]) => track.currents.some(({ path: [{ s }] }) => s >= a && s < b));
/** Whether metre `s` is in a section with a storm. */
export function stormy(race: Race): (s: number) => boolean {
  const spans = storms(race);
  return (s) => spans.some(([a, b]) => s >= a && s < b);
}
const CLOSES = 90; // m the sky takes to go grey, up the ramp, and to clear, on the landing
/** How grey the sky is at metre `s`, 0..1. */
export function closing(race: Race): (s: number) => number {
  const spans = storms(race);
  return (s) => Math.max(0, ...spans.map(([a, b]) => Math.min(1, (s - a) / CLOSES, (b - s) / CLOSES)));
}

const CURRENT = { r: 6.6, around: 28, lanes: 3, long: 150, step: 75 }; // the tunnel: its radius (the camera fits in it), pieces round it; and the strokes inside: how many abreast, m each is long, and from one to the next
/** A tunnel of wind you fly inside: green bands whirling round you and on, thinning out and starting again, open between them. vOn = how far round, turns; metre; how strong it is there. */
const WHIRLWIND = `
  float run = vOn.y - uTime * 38.0, coil = run / 22.0 + vOn.x, band = abs(fract(coil) - 0.5) * 2.0;
  float gust = 0.5 + 0.5 * sin(run * 0.17 + 1.3 * sin(run * 0.05)), off = length(vViewPosition);
  float wide = (0.12 + 0.18 * gust) * vOn.z * smoothstep(3.0, 28.0, off), w = max(fwidth(coil) * 2.0, 0.004); // (thinner as it goes by the camera, never to cover the way)
  if (band > wide || off < 5.0) discard;
  tone = mix(tone, ${glsl(INK.boostLine)}, step(wide * 0.62, band) * step(0.5, fract(coil)) * step(w * 1.5, wide));
  unshaded = 1.0;`;

export function tempest(race: Race, s0: number, s1: number, clock: { value: number }): THREE.Mesh[] {
  const { samples: S, currents } = race.track, green: Stroke[] = [], pos: number[] = [], on: number[] = [], idx: number[] = [], here = (s: number) => s >= s0 && s < s1;
  const at = (s: number, lat: number, up: number) => new THREE.Vector3().copy(onTrack(S[Math.round(s)], lat, S[Math.round(s)].mid + up) as THREE.Vector3);
  for (const k of currents) {
    const from = k.path[0].s, to = k.path[k.path.length - 1].s;
    if (!here(from)) continue;
    for (let s = from; s <= to; s += 2) {
      const c = currentAt(k, s)!, first = pos.length / 3, N = CURRENT.around, r = CURRENT.r * (1.35 - 0.35 * c.strong); // (a little wider at both ends, as a mouth)
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * 2 * Math.PI, p = at(s, c.lat + Math.cos(a) * r, c.up + Math.sin(a) * r);
        pos.push(p.x, p.y, p.z), on.push(i / N, s, 0.35 + 0.65 * c.strong, 0);
        if (i < N && s + 2 <= to) idx.push(first + i, first + i + 1, first + i + N + 2, first + i, first + i + N + 2, first + i + N + 1);
      }
    }
    for (let lane = 0; lane < CURRENT.lanes; lane++) for (let a = from - CURRENT.step * luck(lane + from); a < to - 20; a += CURRENT.step) {
      const line: THREE.Vector3[] = [], round = ((lane + 0.25) / CURRENT.lanes) * 2 * Math.PI;
      for (let s = Math.max(from, a); s <= Math.min(to, a + CURRENT.long); s += 8) {
        const c = currentAt(k, s)!;
        line.push(at(s, c.lat + Math.cos(round) * CURRENT.r * 0.8, c.up + Math.sin(round) * CURRENT.r * 0.8));
      }
      if (line.length > 3) green.push({ line, seed: a + lane * 17 });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  const wind = toon(INK.boost, { vary: 'vec4 vOn;', vertex: 'vOn = aOn;', paint: WHIRLWIND, uniforms: { uTime: clock } });
  wind.side = THREE.DoubleSide;
  return [new THREE.Mesh(g, wind), gusts(green, clock, { pace: 110, tail: 60, rest: 90, wide: 0.13, seen: 200, ends: 12 }, INK.boostLine)];
}

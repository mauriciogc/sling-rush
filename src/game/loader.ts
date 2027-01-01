// Another course while the game goes on: its ground from another thread (ground.ts), and the rest a little each frame.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { Recipe } from '../sim/pieces.ts';
import { Race } from '../sim/race.ts';
import { laying } from '../sim/track.ts';
import type { Tuning } from '../sim/tuning.ts';
import { Flume } from './flume.ts';
import type { Asked, Laid, Tried } from './ground.ts';
import { Scenery } from './scene.ts';
import { Water } from './water.ts';

/** A race and all that is drawn of its course. */
export interface Place { race: Race; world: Scenery; water: Water; flume: Flume }
export function placeOf(race: Race): Place {
  return { race, world: new Scenery(race), water: new Water(race), flume: new Flume(race) };
}

/** The thread that lays the ground, once it is there with its physics: awaited behind the logo, or the first "Jugar" would wait for it. */
export const thread = () => new Promise<Worker>((there) => {
  const worker = new Worker(new URL('./ground.ts', import.meta.url), { type: 'module' });
  worker.onmessage = () => there(worker);
});

export class Loader {
  /** The course, once all of it can be raced on. */
  place: Place | null = null;
  /** All of it but its rivers, which are made whole, once nobody sees. */
  near = false;
  private worker: Worker;
  private work: Generator<'waits' | void, void> | null = null;
  private unseen = false;
  private waste: { dispose: () => void }[] = [];
  private tries: ((x: Tried) => void)[] = []; // whoever waits for how a recipe comes out, in order
  private tuning: Tuning;
  private players: number;
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.Camera;

  constructor(worker: Worker, tuning: Tuning, players: number, renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
    this.worker = worker;
    this.tuning = tuning;
    this.players = players;
    this.renderer = renderer;
    this.camera = camera;
    this.worker.onmessage = ({ data }: MessageEvent<Laid | Tried>) => ('recipe' in data ? this.tries.shift()!(data) : (this.work = this.build(data)));
    // (the first time the physics does anything it takes much longer: now, behind the logo, and not on the ramp)
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]), new Uint32Array([0, 2, 1]), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES));
    RAPIER.World.restoreSnapshot(world.takeSnapshot()).free();
    world.free();
  }
  /** That course, or the one of that seed or recipe. */
  ask(which: Asked): void {
    this.place = null;
    this.near = false;
    this.worker.postMessage(which);
  }
  /** How a recipe comes out, without loading it. */
  tried(recipe: Recipe): Promise<Tried> {
    this.worker.postMessage({ tries: recipe } satisfies Asked);
    return new Promise((done) => this.tries.push(done));
  }
  /** Its share of a frame, ms, `unseen` = nobody would see the frame come late; once there is nothing to load, what is left of the last course is taken apart. */
  go(ms: number, unseen = false): void {
    const until = performance.now() + ms;
    this.unseen = unseen;
    do {
      if (this.work) {
        const { done, value } = this.work.next();
        if (done) this.work = null;
        else if (value) return;
      }
      else if (this.waste.length) this.waste.pop()!.dispose();
      else return;
    } while (performance.now() < until);
  }
  /** That one is no longer raced on. */
  leave({ race, world, water, flume }: Place): void {
    this.waste.push({ dispose: () => race.world.free() });
    // (not its materials: with the last one that uses it a shader goes too, and the next course would have to make it again)
    for (const all of [...world.all, water.group, flume.group]) all.traverse((o) => {
      if (o instanceof THREE.Mesh) this.waste.push(o.geometry);
      if (o instanceof THREE.InstancedMesh) this.waste.push(o);
      if (o instanceof THREE.DirectionalLight) this.waste.push(o);
    });
  }

  private *build({ course, mesh, floor }: Laid): Generator<'waits' | void, void> {
    const track = yield* laying(course);
    yield;
    const race = new Race(course, this.tuning, this.players, { track, mesh, floor });
    yield;
    const world = new Scenery(race);
    yield;
    const { renderer, camera } = this;
    while (world.bit(race.balls[0].s, (o) => renderer.compile(o, camera, world.scene)) < Infinity) yield;
    // (its shaders are made meanwhile by the graphics card: drawn before they are done, the picture would wait for them)
    let done = false;
    renderer.compileAsync(world.scene, camera).then(() => (done = true));
    while (!done) yield 'waits';
    // (each river is made whole: up to three frames of work)
    this.near = true;
    while (!this.unseen) yield 'waits';
    const water = new Water(race);
    yield;
    const flume = new Flume(race);
    this.place = { race, world, water, flume };
  }
}

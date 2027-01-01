// A thread of its own (loader.ts has it): chooses a course by its seed and lays its ground, the one thing that takes longer than a frame and cannot be done in bits.
import RAPIER from '@dimforge/rapier3d-compat';
import { cooked, drawn } from '../sim/courses.ts';
import type { Recipe } from '../sim/pieces.ts';
import { floorOf, type Ground } from '../sim/race.ts';
import { buildTrack, trackMesh, type Course } from '../sim/track.ts';

/** What to lay: that course, or the one of that seed, or of that recipe; or only how a recipe comes out, without laying it. */
export type Asked = Course | number | Recipe | { tries: Recipe };
/** How it comes out (`cook`), and how long, m. */
export type Tried = { recipe: Recipe; long: number };
/** (The track goes without: copying it from thread to thread takes as long as laying it again.) */
export type Laid = { course: Course } & Omit<Ground, 'track'>;

const ready = RAPIER.init();
ready.then(() => postMessage('ready')); // (loader.ts's `thread`)
onmessage = async ({ data }: MessageEvent<Asked>) => {
  await ready;
  if (typeof data === 'object' && 'tries' in data) {
    const { recipe, long } = cooked(data.tries), tried: Tried = { recipe, long };
    return postMessage(tried);
  }
  const course = typeof data === 'number' ? drawn(data) : 'parts' in data ? cooked(data).course : data, track = buildTrack(course), mesh = trackMesh(track), world = floorOf(track, mesh), floor = world.takeSnapshot();
  world.free();
  const laid: Laid = { course, mesh, floor };
  postMessage(laid, { transfer: [floor, ...Object.values(mesh)].map((x: Uint8Array) => x.buffer as ArrayBuffer) });
};

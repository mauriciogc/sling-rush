// A thread of its own (loader.ts has it): chooses a course by its seed and lays its ground, the one thing that takes longer than a frame and cannot be done in bits.
import RAPIER from '@dimforge/rapier3d-compat';
import { drawn } from '../sim/courses.ts';
import { floorOf, type Ground } from '../sim/race.ts';
import { buildTrack, trackMesh, type Course } from '../sim/track.ts';

/** (The track goes without: copying it from thread to thread takes as long as laying it again.) */
export type Laid = { course: Course } & Omit<Ground, 'track'>;

const ready = RAPIER.init();
ready.then(() => postMessage('ready')); // (loader.ts's `thread`)
onmessage = async ({ data }: MessageEvent<Course | number>) => {
  await ready;
  const course = typeof data === 'number' ? drawn(data) : data, track = buildTrack(course), mesh = trackMesh(track), world = floorOf(track, mesh), floor = world.takeSnapshot();
  world.free();
  const laid: Laid = { course, mesh, floor };
  postMessage(laid, { transfer: [floor, ...Object.values(mesh)].map((x: Uint8Array) => x.buffer as ArrayBuffer) });
};

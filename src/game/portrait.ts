// A painted ball, small: what the room's list puts under the face it draws for all (panel.ts, `face`). Its back, where its own face isn't: there every pattern tells, and it is what the rest see of it in a race.
import * as THREE from 'three';
import { RADIUS } from '../sim/race.ts';
import { Paint, type Skin } from './skin.ts';

const SIZE = 128; // pixels
let stand: { scene: THREE.Scene; camera: THREE.OrthographicCamera; paint: Paint } | null = null;
const done = new Map<string, string>();

/** As a picture's address. It is drawn in a corner of the game's own canvas and taken from there at once: the next frame goes over it. */
export function portrait(renderer: THREE.WebGLRenderer, skin: Skin): string {
  const key = JSON.stringify(skin), was = done.get(key);
  if (was) return was;
  if (!stand) {
    const paint = new Paint(), scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-RADIUS, RADIUS, RADIUS, -RADIUS, 1, 40);
    camera.position.z = 20;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 48, 32), paint.body);
    ball.rotation.y = Math.PI;
    scene.add(ball);
    paint.wobble.value.w = paint.haul.value.w = 0; // (1 as they are made: out of shape)
    paint.look('calm', 1, 0); // (with none set, all of it comes out as ink)
    stand = { scene, camera, paint };
  }
  stand.paint.wear(skin);
  const ratio = renderer.getPixelRatio(), all = renderer.getViewport(new THREE.Vector4()), to = document.createElement('canvas'), c = to.getContext('2d')!;
  renderer.setViewport(0, 0, SIZE / ratio, SIZE / ratio);
  renderer.render(stand.scene, stand.camera);
  renderer.setViewport(all);
  to.width = to.height = SIZE;
  c.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 1, 0, Math.PI * 2);
  c.clip();
  c.drawImage(renderer.domElement, 0, renderer.domElement.height - SIZE, SIZE, SIZE, 0, 0, SIZE, SIZE);
  const made = to.toDataURL();
  done.set(key, made);
  return made;
}

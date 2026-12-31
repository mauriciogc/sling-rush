import './style.css';
import { Game } from './game/game.ts';
import RAPIER from '@dimforge/rapier3d-compat';
import { thread } from './game/loader.ts';
import { door } from './net/link.ts';
import { DEFAULT_TUNING } from './sim/tuning.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
declare const loading: { starts: () => Promise<void> }; // (index.html)
const [worker] = await Promise.all([thread(), RAPIER.init()]);
await loading.starts();
const game = await Game.create(at<HTMLCanvasElement>('game'), at('hud'), { ...DEFAULT_TUNING }, null);
// (luck chooses the course, each time you play: user)
game.withMenu(at('menu'), worker, () => Math.floor(Math.random() * 2 ** 32));
game.first();
// the trail gets to its end, and the logo goes up to its place
const boot = at('boot'), logo = at('logo');
for (const x of logo.querySelectorAll<HTMLElement>('.trail, .ball')) x.animate([{ transform: getComputedStyle(x).transform }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.5,.5,1)' });
logo.classList.remove('loading', 'starting');
boot.classList.add('done');
setTimeout(() => boot.remove(), 600);
game.start();
// (now that nothing else is coming down: a copy for when there is no internet, sw.js; not of the one scripts/amigos.ts opens: it is another each time)
if (import.meta.env.PROD && !location.hash) navigator.serviceWorker?.register('sw.js').catch(() => {});
// "Con amigos", only where there is a server with rooms; with nobody to ask (no internet), if there was one last time. A link to a room goes straight in
const KNOWN = 'racer.rooms', code = new URLSearchParams(location.search).get('codigo'), knows = localStorage.getItem(KNOWN);
if (knows) game.withFriends();
async function asks(): Promise<void> {
  const there = await door().catch(() => undefined);
  if (there === undefined) return void addEventListener('online', () => void asks(), { once: true });
  there ? localStorage.setItem(KNOWN, '1') : localStorage.removeItem(KNOWN);
  if (there && !game.friends) game.withFriends();
  if (there && code) game.friends!.goes(code.toUpperCase());
}
void asks();
if (import.meta.env.DEV) Object.assign(window, { game });

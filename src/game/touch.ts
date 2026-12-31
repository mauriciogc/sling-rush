// The fingers into the ball's Input, for phones: the left thumb rests anywhere and slides (to the sides it steers, back it brakes), the right one taps to jump; the hand, the power's badge and the pause are buttons. It speeds up by itself.
import type { Input } from '../sim/race.ts';

/** px the thumb slides for all of it; what does nothing, to the sides and up or down (more, or steering would brake); how much finer it is near the middle; and ms a tap lasts at least, or between two frames it would be lost. */
const THUMB = { side: 58, up: 70, dead: 0.06, deadUp: 0.4, fine: 1.25, tap: 60 };
const HAND = '<svg viewBox="0 0 64 64"><path d="M17 37V20a4.5 4.5 0 0 1 9 0v9-17a4.5 4.5 0 0 1 9 0v17-13a4.5 4.5 0 0 1 9 0v15l3.5-5a4.7 4.7 0 0 1 8 5L46 48q-5 9-15 9-14 0-14-20z"/></svg>';
const STOP = '<svg viewBox="0 0 64 64"><path d="M22 14v36M42 14v36" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round"/></svg>';
type Part = 'steer' | 'jump' | 'grab' | 'use';

const past = (v: number, dead: number) => Math.sign(v) * Math.max(0, (Math.abs(v) - dead) / (1 - dead));

export class Touch {
  private fingers = new Map<number, Part>();
  private since: Record<Part, number> = { steer: -1e9, jump: -1e9, grab: -1e9, use: -1e9 };
  private from = { x: 0, y: 0 }; // where the left thumb has its middle: it goes after it, so turning back answers at once
  private at = { x: 0, y: 0 }; // -1..1
  private stick: HTMLElement;

  constructor(root: HTMLElement, pause: () => void) {
    const el = document.createElement('div');
    el.className = 'touch';
    el.innerHTML = `<div class="stick" hidden><i></i></div><div class="key hand">${HAND}</div><div class="key stop">${STOP}</div>`;
    root.prepend(el);
    this.stick = el.querySelector('.stick')!;
    // (the first tap anywhere, the menu's too, says it is a phone)
    addEventListener('pointerdown', (e) => e.pointerType === 'touch' && (document.documentElement.dataset.by = 'touch'), true);
    addEventListener('click', () => this.on && this.fills(), { once: true });
    // (what isn't a button is the game's own canvas, there since before the first finger)
    const what = '.stop, .hand, .power, #game';
    addEventListener('pointerdown', (e) => {
      const on = (e.target as Element).closest(what);
      if (e.pointerType !== 'touch' || !on) return;
      if (on.matches('.stop')) return pause();
      const part: Part = on.matches('.hand') ? 'grab' : on.matches('.power') ? 'use' : e.clientX < innerWidth / 2 ? 'steer' : 'jump';
      if (part === 'steer') {
        for (const [id, x] of this.fingers) if (x === 'steer') this.fingers.delete(id);
        this.from = { x: e.clientX, y: e.clientY };
        this.slides(e);
      }
      this.fingers.set(e.pointerId, part);
      this.since[part] = performance.now();
      this.stick.hidden = !this.has('steer');
    });
    addEventListener('pointermove', (e) => this.fingers.get(e.pointerId) === 'steer' && this.slides(e));
    for (const x of ['pointerup', 'pointercancel'] as const) addEventListener(x, (e) => this.fingers.delete(e.pointerId) && this.rests());
    // (nor the magnifier, nor the zoom, nor the long press's menu)
    document.addEventListener('touchstart', (e) => (e.target as Element).closest(what) && e.preventDefault(), { passive: false });
    document.addEventListener('contextmenu', (e) => this.on && e.preventDefault());
  }
  /** What was used last is a finger. */
  get on(): boolean {
    return document.documentElement.dataset.by === 'touch';
  }
  forget(): void {
    if (!this.fingers.size) return;
    this.fingers.clear();
    this.rests();
  }
  read(): Input {
    const now = performance.now(), held = (p: Part) => this.has(p) || now - this.since[p] < THUMB.tap, side = past(this.at.x, THUMB.dead), up = past(this.at.y, THUMB.deadUp);
    return { throttle: 1 - 2 * Math.max(0, up), steer: Math.sign(side) * Math.abs(side) ** THUMB.fine, lift: up, jump: held('jump'), grab: held('grab'), use: held('use') };
  }

  private has(p: Part): boolean {
    return [...this.fingers.values()].includes(p);
  }
  private rests(): void {
    if (this.has('steer')) return;
    this.at = { x: 0, y: 0 };
    this.stick.hidden = true;
  }
  private slides(e: PointerEvent): void {
    const { from } = this, near = (v: number, to: number, most: number) => Math.max(to - most, Math.min(to + most, v));
    from.x = near(from.x, e.clientX, THUMB.side);
    from.y = near(from.y, e.clientY, THUMB.up);
    this.at = { x: (e.clientX - from.x) / THUMB.side, y: (e.clientY - from.y) / THUMB.up };
    this.stick.style.translate = `${from.x}px ${from.y}px`;
    (this.stick.firstElementChild as HTMLElement).style.translate = `${e.clientX - from.x}px ${e.clientY - from.y}px`;
  }
  /** The whole screen and lying down, where the browser lets it (an iPhone's doesn't). */
  private async fills(): Promise<void> {
    try {
      await document.documentElement.requestFullscreen();
      await (screen.orientation as unknown as { lock(to: string): Promise<void> }).lock('landscape');
    } catch { /* as it was, then */ }
  }
}

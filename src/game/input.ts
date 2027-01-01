// Keyboard, pad and fingers (touch.ts) into the ball's Input. Presses of the menu keys are latched until read.
import type { Input } from '../sim/race.ts';
import type { Touch } from './touch.ts';

export type Action = 'restart' | 'back' | 'pause' | 'menu' | 'no';
const KEYS: Record<string, Action> = { KeyR: 'restart', KeyT: 'back', Escape: 'pause', KeyP: 'pause', KeyM: 'menu' };
const PAD: Record<number, Action> = { 3: 'restart', 8: 'back', 9: 'pause', 1: 'no' }; // (B: only with the panel in; racing it is the power)

/** (a page with neither https nor localhost, as a phone's over the wifi, has no pads to ask for) */
const padOn = () => navigator.getGamepads?.().find((p) => p?.connected);

export class Controls {
  touch: Touch | null = null;
  /** Dev: only what comes from there, for two at the same machine, a window each. */
  only: 'keys' | 'pad' | null = null;
  private down = new Set<string>();
  private pressed = new Set<Action>();
  private padDown = new Set<number>();
  private hushed = new Set<number>(); // on the pad, held since before: nothing until let go of

  constructor() {
    addEventListener('keydown', (e) => {
      if (/^(INPUT|SELECT)$/.test((e.target as HTMLElement).tagName) || e.metaKey || e.ctrlKey) return;
      if (/^(Space|Arrow)/.test(e.code)) e.preventDefault();
      if (!e.repeat && KEYS[e.code]) this.pressed.add(KEYS[e.code]);
      if (!e.repeat) this.down.add(e.code);
      document.documentElement.dataset.by = 'keys';
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
  }

  /** Held: a look back (C; the right stick pressed in). */
  get behind(): boolean {
    return this.down.has('KeyC') || (padOn()?.buttons[11]?.value ?? 0) > 0.5;
  }
  took(a: Action): boolean {
    return this.pressed.delete(a);
  }

  /** Forgets what was pressed. */
  forget(): void {
    this.pressed.clear();
    this.touch?.forget();
  }

  /** What chose in the panel doesn't jump nor use the power as the race goes on. */
  hush(): void {
    for (const c of ['Space', 'Enter']) this.down.delete(c);
    this.hushed = new Set([0, 1]);
    this.forget();
  }

  read(): Input {
    if (this.touch?.on && !this.only) return this.touch.read();
    const k = (...c: string[]) => (this.only !== 'pad' && c.some((x) => this.down.has(x)) ? 1 : 0);
    let throttle = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), steer = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), jump = !!k('Space'), grab = !!k('ShiftLeft', 'ShiftRight', 'KeyE'), use = !!k('KeyQ', 'KeyF', 'Enter'), lift = -throttle; // (as a plane's: W down, S up)
    const pad = this.only === 'keys' ? null : padOn();
    if (pad) {
      const dead = (v: number) => (Math.abs(v) < 0.15 ? 0 : v), raw = (i: number) => pad.buttons[i]?.value ?? 0, b = (i: number) => (this.hushed.has(i) ? 0 : raw(i));
      for (const i of this.hushed) if (raw(i) <= 0.5) this.hushed.delete(i);
      if (pad.buttons.some((x) => x.value > 0.5) || pad.axes.some((x) => Math.abs(x) > 0.5)) document.documentElement.dataset.by = 'pad';
      steer += dead(pad.axes[0] ?? 0) + b(15) - b(14);
      throttle += Math.max(b(7), b(12), -dead(pad.axes[1] ?? 0)) - Math.max(b(6), b(13), dead(pad.axes[1] ?? 0));
      lift += b(13) - b(12) + dead(pad.axes[1] ?? 0); // (not the triggers: whoever holds the gas doesn't mean up)
      jump ||= b(0) > 0.5;
      grab ||= b(2) > 0.5 || b(5) > 0.5;
      use ||= b(1) > 0.5 || b(4) > 0.5;
      for (const i of [1, 3, 8, 9]) {
        if (raw(i) > 0.5 && !this.padDown.has(i)) this.padDown.add(i), this.pressed.add(PAD[i]);
        else if (raw(i) <= 0.5) this.padDown.delete(i);
      }
    }
    const c = (v: number) => Math.max(-1, Math.min(1, v));
    return { throttle: c(throttle), steer: c(steer), lift: c(lift), jump, grab, use };
  }
}

const PICKS: Record<string, string> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'yes', NumpadEnter: 'yes', Space: 'yes', Escape: 'no', Backspace: 'no', KeyG: 'turn' };
/** To choose with, in the menu and the panel: up, down, left, right, yes, no, turn (your ball round, painting it), and the pad's start. */
export class Picks {
  private pressed = new Set<string>(); // on the pad
  private act: (a: string) => void;

  constructor(on: () => boolean, act: (a: string) => void) {
    this.act = act;
    addEventListener('keydown', (e) => {
      if (!on() || e.repeat || e.metaKey || e.ctrlKey || !PICKS[e.code] || /^(INPUT|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      e.preventDefault();
      e.stopImmediatePropagation(); // (what takes you to the menu doesn't choose there too)
      act(PICKS[e.code]);
    });
  }
  /** Every frame, also with nothing to choose: what was held from before doesn't choose (`on`). */
  pad(on: boolean): void {
    const p = padOn(), b = (i: number) => (p?.buttons[i]?.value ?? 0) > 0.5, [x = 0, y = 0] = p?.axes ?? [];
    for (const [a, held] of [['up', b(12) || y < -0.5], ['down', b(13) || y > 0.5], ['left', b(14) || x < -0.5], ['right', b(15) || x > 0.5], ['yes', b(0)], ['start', b(9)], ['no', b(1)], ['turn', b(2)]] as [string, boolean][]) {
      if (!held) this.pressed.delete(a);
      else if (!this.pressed.has(a)) this.pressed.add(a), on && this.act(a);
    }
  }
}

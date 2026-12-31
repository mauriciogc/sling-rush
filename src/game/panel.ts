// The slanted panel that comes in from the left, with its choices: the menu's, the pause's and the result's. Two bars at its end mark the one it is on.
import type { Skin } from './skin.ts';

const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
/** A ball seen from the front, as the logo's. */
export const face = (s: Skin): string => `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="31" fill="#111935"/><circle cx="32" cy="32" r="27" fill="${hex(s.base)}"/><path d="M8 44a27 27 0 0 0 50.5-18 34 34 0 0 1-50.5 18z" fill="${hex(s.shade)}"/><g fill="${hex(s.cheek)}"><ellipse cx="15.5" cy="37" rx="4.5" ry="3"/><ellipse cx="48.5" cy="37" rx="4.5" ry="3"/></g><g fill="#111935"><ellipse cx="24" cy="26" rx="4" ry="7"/><ellipse cx="40" cy="26" rx="4" ry="7"/><path d="M22 38q10 4 20 0q-1 14-10 14t-10-14z"/></g><path d="M27 48q5-4 10 0q-2 4-5 4t-5-4z" fill="#ff6f8a"/></svg>`;
/** What to press: on the keyboard, and on the pad; panel.css shows the ones of whichever was used last. */
export const cap = (keys: string, pad: string): string => [[keys, 'k'], [pad, 'p']].map(([all, by]) => all.split(' ').filter(Boolean).map((x) => `<kbd class="${by}">${ARROWS[x] === undefined ? x : `<svg viewBox="0 0 10 10"><path d="M5 1L9 6H6.2V9H3.8V6H1z" transform="rotate(${ARROWS[x]} 5 5)"/></svg>`}</kbd>`).join('')).join('');
const BARS = '<svg class="bars" viewBox="0 0 44 32"><path d="M4 1h11l9 15-13 15H0l13-15zM23 1h11l9 15-13 15H19l13-15z"/></svg>';
const [LESS, MORE] = ['less', 'more'].map((x, i) => `<svg class="${x}" viewBox="0 0 20 24"><path d="${i ? 'M3 4q0-4 3.5-2L17 10q3 2 0 4L6.5 22Q3 24 3 20z' : 'M17 4q0-4-3.5-2L3 10q-3 2 0 4l10.5 8q3.5 2 3.5-2z'}"/></svg>`);
/** The choices' drawings, all in the one colour of the letters (user): a ball, its face cut out of it; "play"; again; and out, to the menu. */
export const BALL = '<svg viewBox="0 0 64 64"><path fill-rule="evenodd" d="M32 4a28 28 0 1 0 0 56a28 28 0 1 0 0-56zM23 17a4.5 8 0 1 1 0 16a4.5 8 0 1 1 0-16zM41 17a4.5 8 0 1 1 0 16a4.5 8 0 1 1 0-16zM20 38q12 4 24 0q-1 15-12 15t-12-15z"/></svg>';
export const GO = '<svg viewBox="0 0 64 64"><path d="M17 11q0-6 5.5-3.5L54 28q6 4 0 8L22.5 56.5Q17 59 17 53z"/></svg>';
export const AGAIN = '<svg viewBox="0 0 64 64"><path d="M17 20A21 21 0 1 1 11 36" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"/><path d="M8 7q0-4 3.5-2L29 19q3 3-1 4L10 28q-4 1-4-3z"/></svg>';
export const OUT = '<svg viewBox="0 0 64 64"><path d="M32 10H13q-4 0-4 4v36q0 4 4 4h19" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 27h16V18q0-5 4-2l16 13q3 3 0 6L44 48q-4 3-4-2v-9H24q-3 0-3-3v-4q0-3 3-3z"/></svg>';
export const BACK = '<svg viewBox="0 0 64 64"><path d="M30 10v11h23q4 0 4 4v14q0 4-4 4H30v11q0 5-4 2L7 35q-3-3 0-6L26 8q4-3 4 2z"/></svg>';
export const PAD = '<svg viewBox="0 0 64 64"><path fill-rule="evenodd" d="M19 15h26q11 0 13.5 13l3 16q1.5 9-6 9-4 0-7-4l-6-7H21.5l-6 7q-3 4-7 4-7.5 0-6-9l3-16Q8 15 19 15zM18 21v5h-5v5h5v5h5v-5h5v-5h-5v-5zM45.5 20.5a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM40 29a4 4 0 1 0 0 8a4 4 0 1 0 0-8z"/></svg>';
/** Sliders; a ball trembling; a paper plane; and a screen. */
export const SLIDERS = '<svg viewBox="0 0 64 64"><path d="M8 17h48M8 32h48M8 47h48" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><circle cx="42" cy="17" r="8"/><circle cx="20" cy="32" r="8"/><circle cx="46" cy="47" r="8"/></svg>';
export const SHAKE = '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="14"/><path d="M12 17l-6 7.5 6 7.5-6 7.5 6 7.5M52 17l6 7.5-6 7.5 6 7.5-6 7.5" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const FLY = '<svg viewBox="0 0 64 64"><path d="M57 6q4-1 3 3L46 54q-1.5 4-5 1.5L29 45l-7.5 9q-2.5 2.5-3-1L17 37 5 31q-4-2.5 0-4zM49 15L22 36l3 9 4-6z" fill-rule="evenodd"/></svg>';
export const SCREEN = '<svg viewBox="0 0 64 64"><path fill-rule="evenodd" d="M10 9h44q5 0 5 5v29q0 5-5 5H10q-5 0-5-5V14q0-5 5-5zM12 16v25h40V16z"/><path d="M15 38l11-14 8 9 5-5 10 10zM20 52h24q3 0 3 3t-3 3H20q-3 0-3-3t3-3z"/><circle cx="43" cy="22" r="3"/></svg>';
/** With friends: two balls side by side; a cross to make one more; a door to go in by; a chain; and a tick. */
export const FRIENDS = '<svg viewBox="0 0 64 64"><path fill-rule="evenodd" d="M23 20a20 20 0 1 0 0 40a20 20 0 1 0 0-40zM16.5 30a3.2 5.5 0 1 1 0 11a3.2 5.5 0 1 1 0-11zM29.5 30a3.2 5.5 0 1 1 0 11a3.2 5.5 0 1 1 0-11zM14.5 45q8.5 3 17 0q-1 9-8.5 9t-8.5-9z"/><path fill-rule="evenodd" d="M26 15A18 18 0 1 1 48 40Q48 21 26 15zM39.5 12a2.8 5 0 1 1 0 10a2.8 5 0 1 1 0-10zM51 12a2.8 5 0 1 1 0 10a2.8 5 0 1 1 0-10z"/></svg>';
export const NEW = '<svg viewBox="0 0 64 64"><path d="M32 12v40M12 32h40" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round"/></svg>';
export const INTO = '<svg viewBox="0 0 64 64"><path d="M32 10h19q4 0 4 4v36q0 4-4 4H32" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 27h14V18q0-5 4-2l16 13q3 3 0 6L23 48q-4 3-4-2v-9H5z"/></svg>';
export const CHAIN = '<svg viewBox="0 0 64 64"><g fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" transform="rotate(-45 32 32)"><path d="M27 42H16a10 10 0 0 1 0-20h11M37 22h11a10 10 0 0 1 0 20H37M23 32h18"/></g></svg>';
export const TICK = '<svg viewBox="0 0 64 64"><path d="M11 34l14 14 28-32" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** Over a title: the chequered flag, faint, and three bars that hang from the top beside the edge, as slanted as it is. */
const MARKS = `<svg class="marks" viewBox="0 0 92 12"><path fill="#fffaf0" opacity=".06" d="${Array.from({ length: 9 }, (_, i) => `M${i * 3.6} ${i % 2 ? 5.6 : 2}h3.6v3.6h-3.6z`).join('')}"/><path fill="#ffc21f" d="M75.8 0h3.6l-1.65 5.5h-3.6zM80.8 0h1.9l-1.65 5.5h-1.9z"/><path fill="#fffaf0" d="M84.1 0h.8l-1.65 5.5h-.8z"/></svg>`;
const ARROWS: Record<string, number> = { up: 0, right: 90, down: 180, left: 270 };

export interface Choice {
  text: string;
  /** Its drawing, an svg. */
  icon: string;
  /** Its own key, and its button on the pad. */
  keys?: string;
  pad?: string;
  /** What it is at, of several: left and right go through them (`by`), and so does choosing it. */
  value?: { all: string[]; at: () => number };
  /** Why it can't be chosen now, if it can't. */
  off?: string;
  does: (by?: number) => void;
}
export interface Sheet {
  title?: string;
  more?: string;
  choices: Choice[];
  /** Said under them. */
  foot?: string;
  /** The choice it opens on. */
  at?: number;
  /** Where "no" goes back to; with nothing to choose, "yes" too. */
  back?: () => void;
  /** A look of its own, by class. */
  kind?: string;
  /** Asked first, whatever is pressed: true = it was for it. */
  hears?: (a: string) => boolean;
}

export class Panel {
  /** The choice it is on. */
  sel = 0;
  on = false;
  private since = 0;
  private wait = 0;
  private choices: Choice[] = [];
  private back?: () => void;
  private hears?: (a: string) => boolean;
  private el = document.createElement('div');
  private buttons: HTMLButtonElement[] = [];

  constructor(root: HTMLElement) {
    this.el.className = 'slab';
    root.append(this.el);
    this.el.addEventListener('click', (e) => { const a = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act; if (a) this.act(a); });
  }

  /** `wait` = ms it takes no answer for: whoever gets to the finish is still pressing keys. */
  open({ title, more = '', choices, at = 0, back, kind = '', foot = '', hears }: Sheet, wait = 0): void {
    this.choices = choices;
    this.back = back;
    this.hears = hears;
    this.since = performance.now();
    this.wait = wait;
    this.el.className = `slab ${kind}${this.on ? ' on' : ''}`;
    // (as big as fits)
    const size = title ? Math.min(19, 104 / title.length) : 0;
    this.el.innerHTML = `<div class="back"><i></i><i></i><i></i><i></i></div>${title ? MARKS : ''}
      <div class="all">${title ? `<h1 style="--size: ${size}" data-text="${title}"><u></u><u></u><u></u><span>${title}</span></h1>` : '<div class="logo"></div>'}${more}<div class="choices"></div>${foot ? `<p class="say foot">${foot}</p>` : ''}</div>
      <div class="help${choices.some((c) => c.value) ? ' full' : ''}">${choices.length ? `<span>${cap('up down', 'up down')} Elegir</span>` : ''}${choices.some((c) => c.value) ? `<span>${cap('left right', 'left right')} Cambiar</span>` : ''}${back ? `<span class="back-to">${cap('Esc', 'B')} Volver</span>` : `<span>${cap('Enter', 'A')} Aceptar</span>`}</div>`;
    this.el.querySelector<HTMLElement>('.back-to')?.addEventListener('click', () => this.act('no'));
    this.buttons = choices.map(({ text, icon, keys = '', pad = '', value, off }, i) => {
      const b = document.createElement('button');
      b.tabIndex = -1;
      b.classList.toggle('off', !!off);
      b.innerHTML = `<em>${icon}</em><b>${text}${off ? `<small>${off}</small>` : ''}</b>${value ? `<span class="value">${LESS}<i>${value.all.map((x, j) => `<span${j === value.at() ? ' class="on"' : ''}>${x}</span>`).join('')}</i>${MORE}</span>` : cap(keys, pad) + BARS}`;
      b.onpointerdown = (e) => e.preventDefault(); // (nor does it keep the keys once it is gone)
      b.onpointermove = () => this.sel !== i && this.to(i);
      b.onclick = (e) => (e.stopPropagation(), this.to(i), this.act((e.target as Element).closest('.less') ? 'left' : 'yes'));
      return b;
    });
    this.el.querySelector('.choices')!.append(...this.buttons);
    this.on = true;
    this.to(at);
    this.el.classList.add('on');
  }
  /** The same sheet, with something in it changed: nothing comes in again, and it stays on the same choice. */
  renew(sheet: Sheet): void {
    const { since, wait } = this;
    this.open({ ...sheet, at: Math.min(this.sel, Math.max(0, sheet.choices.length - 1)) }, wait);
    this.since = since;
    this.el.classList.add('still');
  }
  close(): void {
    this.on = false;
    this.el.classList.remove('on');
  }
  /** Up, down, yes, no. False = there was nothing to say no to. */
  act(a: string): boolean {
    const n = this.choices.length;
    if (!this.on) return false;
    if (this.hears?.(a)) return true;
    if (this.back && (a === 'no' || (a === 'yes' && !n))) return this.back(), true;
    if (!n) return true;
    if (a === 'up' || a === 'down') this.to((this.sel + (a === 'up' ? n - 1 : 1)) % n);
    if ((a === 'left' || a === 'right') && this.choices[this.sel].value) this.turn(a === 'left' ? -1 : 1);
    if (a === 'yes' && performance.now() - this.since > this.wait) this.choices[this.sel].value ? this.turn(1) : this.choices[this.sel].off || this.choices[this.sel].does();
    return false;
  }
  /** Straight to the one with that key. */
  press(key: string): void {
    const i = this.choices.findIndex((c) => c.keys === key);
    if (i >= 0) this.to(i), this.act('yes');
  }
  private turn(by: number): void {
    const { value, does } = this.choices[this.sel], all = [...this.buttons[this.sel].querySelectorAll('.value i span')];
    does(by);
    all.forEach((x, i) => x.classList.toggle('on', i === value!.at()));
    all[value!.at()].animate([{ transform: `translateX(${by * 35}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 140, easing: 'cubic-bezier(.3,1.5,.5,1)' });
  }
  private to(i: number): void {
    this.sel = i;
    this.buttons.forEach((b, j) => b.classList.toggle('on', j === i));
  }
}

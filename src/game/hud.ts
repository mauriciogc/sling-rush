// What is seen over the race: time and place, the way there along the logo's trail with everybody on it, speed, the power you hold, the countdown; and the panel of the pause and the result (panel.ts).
import { POWERS, type Power } from '../sim/race.ts';
import { BACK, face, Panel, type Choice } from './panel.ts';
import type { Skin } from './skin.ts';

export const clock = (t: number): string => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

/** What it draws for each power: a giant with a little one beside it; the great ball at the top of its bounce, over its shadow; a balloon let go of, blowing; a little one safe inside its bubble; a watch gone limp; a little one with gum dripping all over it; a little one gone dark, bursting, in the middle of its wave; and one off its feet on a heap of foam. */
const ICONS: Record<Power, string> = {
  giant: '<circle cx="35" cy="31" r="25" fill="#fff1ce"/><path d="M13 43a25 25 0 0 0 46-19 28 28 0 0 1-46 19z" fill="#d9b982"/><ellipse cx="26" cy="18" rx="7" ry="3.6" transform="rotate(-33 26 18)" fill="#fffced"/><circle cx="8" cy="55" r="4.5" fill="#ff8da8"/>',
  turbo: '<g transform="rotate(-38 32 32)"><circle cx="5" cy="32" r="6" fill="#fff"/><circle cx="12" cy="25" r="4" fill="#fff"/><circle cx="12" cy="39" r="4.5" fill="#fff"/><path d="M16 25l8 5v4l-8 5z" fill="#0a7f52"/><path d="M22 32c5-3 8-17 21-17a17 17 0 0 1 0 34c-13 0-16-14-21-17z" fill="#12b866"/><path d="M24 34c6 5 9 9 19 9a17 17 0 0 0 16-15 17 17 0 0 1-16 21c-12 0-15-11-19-15z" fill="#0a7f52"/><ellipse cx="42" cy="22" rx="7" ry="3.2" transform="rotate(-12 42 22)" fill="#a6ffc9"/></g>',
  bouncer: '<ellipse cx="33" cy="57" rx="19" ry="4.5" fill="#1b2350" opacity=".45"/><g transform="rotate(24 33 26)"><circle cx="33" cy="26" r="23" fill="#fff1ce"/><ellipse cx="33" cy="26" rx="19.5" ry="23" fill="#2f5cf0"/><ellipse cx="33" cy="26" rx="6.5" ry="23" fill="#fff1ce"/><circle cx="33" cy="4.5" r="3.4" fill="#1b2350"/></g>',
  bubble: '<circle cx="32" cy="32" r="28" fill="none" stroke="#2f6fe0" stroke-width="3"/><circle cx="32" cy="32" r="24.5" fill="#fff" fill-opacity=".25" stroke="#fff" stroke-width="4"/><path d="M12 27a20.5 20.5 0 0 1 11-13.5" fill="none" stroke="#ff8fd3" stroke-width="4" stroke-linecap="round"/><path d="M52 37a20.5 20.5 0 0 1-11 13.5" fill="none" stroke="#8fe3ff" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="39" r="12" fill="#fff1ce"/><path d="M21 43a12 12 0 0 0 22.5-8 13.5 13.5 0 0 1-22.5 8z" fill="#d9b982"/><ellipse cx="42" cy="19" rx="5.5" ry="3" transform="rotate(38 42 19)" fill="#fff"/><circle cx="8" cy="56" r="4" fill="none" stroke="#fff" stroke-width="2.5"/>',
  clock: '<path d="M5 29C5 14 17 5 32 5s27 9 27 24c0 8 1 13 0 20-1 6-8 6-9 0-1-5-5-5-7 0-2 8-3 13-8 13-6 0-5-8-8-13-2-4-6-3-8 1-3 5-9 4-11-2-2-7-3-12-3-19z" fill="#3a55d9"/><path d="M59 29c0 8 1 13 0 20-1 6-8 6-9 0-1-5-5-5-7 0-2 8-3 13-8 13 6-3 3-17 9-22 5-3 13-1 15-11z" fill="#263a9e"/><ellipse cx="32" cy="27" rx="21" ry="17" fill="#fff1ce"/><path d="M12 32c6 11 32 12 40-1-4 9-12 13-20 13s-17-4-20-12z" fill="#d9b982"/><path d="M32 27V15.5M32 27l11 6" fill="none" stroke="#1b2350" stroke-width="4.5" stroke-linecap="round"/><path d="M14.5 27h3M46.5 27h3" stroke="#1b2350" stroke-width="3.5" stroke-linecap="round"/>',
  bomb: '<ellipse cx="32" cy="45" rx="31" ry="15" fill="#b83c2b"/><ellipse cx="32" cy="44" rx="25.5" ry="10.5" fill="#fff1ce"/><g stroke="#b83c2b" stroke-width="4.5" stroke-linecap="round"><path d="M32 7V2M14 13l-4-4M50 13l4-4M7 29H2M57 29h5"/></g><circle cx="32" cy="31" r="19" fill="#2c3673"/><path d="M14 38a19 19 0 0 0 36.5-13 23 23 0 0 1-36.5 13z" fill="#171d47"/><ellipse cx="24.5" cy="22.5" rx="5.5" ry="3" transform="rotate(-35 24.5 22.5)" fill="#a9b4ee"/>',
  soap: '<g fill="#b79be8"><circle cx="11" cy="51" r="10"/><circle cx="27" cy="53" r="11"/><circle cx="44" cy="53" r="11"/><circle cx="55" cy="51" r="8.5"/></g><g transform="rotate(-28 34 26)"><circle cx="34" cy="25" r="17" fill="#fff1ce"/><path d="M18 31a17 17 0 0 0 33-10 20 20 0 0 1-33 10z" fill="#d9b982"/><ellipse cx="29" cy="22" rx="2.6" ry="4" fill="#1b2350"/><ellipse cx="39" cy="22" rx="2.6" ry="4" fill="#1b2350"/><ellipse cx="34" cy="31" rx="2.8" ry="3.4" fill="#1b2350"/></g><g fill="#fff"><circle cx="10" cy="48" r="8.5"/><circle cx="23" cy="47" r="7.5"/><circle cx="35" cy="50" r="9.5"/><circle cx="48" cy="47" r="8.5"/><circle cx="57" cy="50" r="6"/></g><circle cx="54" cy="12" r="5.5" fill="none" stroke="#fff" stroke-width="3"/><circle cx="10" cy="22" r="4" fill="none" stroke="#fff" stroke-width="2.6"/>',
  gum: '<path d="M13 41c-1 8-4 11-9 15h13c0-5 1-9 3-13zM51 41c1 8 4 11 9 15H47c0-5-1-9-3-13z" fill="#c4146c"/><circle cx="32" cy="36" r="22" fill="#fff1ce"/><path d="M12 45a22 22 0 0 0 42-13c-6 16-24 22-42 13z" fill="#d9b982"/><path d="M8 30C5 15 17 4 32 4s27 11 24 26c-1 6-8 6-9 1-1-4-6-4-6 1v9c0 7-10 7-10 0v-6c0-5-6-5-7 0-1 6-8 6-8 0-1-4-7-1-8-5z" fill="#ff2f92"/><path d="M56 30c-1 6-8 6-9 1-1-4-6-4-6 1v9c0 7-10 7-10 0 8 1 4-9 7-13 5-5 13-1 18-7 1 3 1 6 0 9z" fill="#c4146c"/><ellipse cx="22" cy="14" rx="7.5" ry="3.8" transform="rotate(-32 22 14)" fill="#ffd9ec"/>',
};
const icon = (p: Power): string => `<svg viewBox="0 0 64 64">${ICONS[p]}</svg>`;
const REEL = { time: 600, turns: 9, high: 62 }; // ms it turns, icons that go by, and px each is tall

const APART = { most: 0.16, over: 130 }; // of the trail's width, at most, and m

export class Hud {
  readonly panel: Panel;
  private root: HTMLElement;
  private el: Record<string, HTMLElement> = {};
  private last: Record<string, string> = {};
  private dots: HTMLElement[] = [];
  private noteFor = 0;
  private shown: Power | null = null; // the power on the badge
  private turning: Animation | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    root.innerHTML = `
      <div class="plates">
        <div class="plate place" data-id="place"><b data-id="nth"></b><small data-id="of"></small></div>
        <div class="plate"><span data-id="time"></span><p data-id="best"></p></div>
      </div>
      <div class="way" data-id="way"><i data-id="gone"></i></div>
      <div class="plate speed"><span data-id="speed"></span> <small>km/h</small></div>
      <div class="note" data-id="note"></div>
      <div class="power" data-id="power" hidden>
        <div class="reel"><div data-id="reel"></div></div>
        <i data-id="left"></i><span data-id="use">Q</span>
      </div>
      <div class="big" data-id="big"></div>`;
    root.querySelectorAll<HTMLElement>('[data-id]').forEach((e) => (this.el[e.dataset.id!] = e));
    this.panel = new Panel(root);
  }
  private set(id: string, v: string): boolean {
    if (this.last[id] === v) return false;
    this.el[id].textContent = this.last[id] = v;
    return true;
  }
  /** Each figure in a place of its own. */
  private figures(id: string, v: string): void {
    if (this.last[id] === v) return;
    const at = this.el[id];
    if (this.last[id]?.length !== v.length) at.replaceChildren(...[...v].map((c) => document.createElement(/\d/.test(c) ? 's' : 'span')));
    this.last[id] = v;
    [...v].forEach((c, i) => at.children[i].textContent !== c && (at.children[i].textContent = c));
  }

  /** Who races, the player first. */
  racers(skins: Skin[]): void {
    this.dots.forEach((x) => x.remove());
    this.dots = skins.map((s, i) => {
      const x = document.createElement('div');
      x.style.setProperty('--of', `#${s.base.toString(16).padStart(6, '0')}`);
      if (!i) (x.className = 'me'), (x.innerHTML = face(s));
      return x;
    });
    this.el.way.append(...this.dots.slice().reverse());
  }
  /** `at` = the metre each one is at, of `long`. */
  update(dt: number, time: number, best: number, speed: number, at: number[], long: number): void {
    this.figures('time', clock(Math.max(0, time)));
    this.set('best', best > 0 ? `Récord ${clock(best)}` : '');
    this.figures('speed', String(Math.round(speed * 3.6)));
    if (this.set('big', time < 0 ? String(Math.ceil(-time)) : time < 0.7 ? '¡Ya!' : '') && this.last.big) this.el.big.animate([{ scale: 1.5, opacity: 0 }, { scale: 0.94, opacity: 1, offset: 0.6 }, { scale: 1 }], 260);
    // (the rivals further from you than they are, in their order: a few metres, true to scale, would be under your ball)
    const share = (s: number) => { const d = s - at[0]; return Math.max(0, Math.min(1, s / long + Math.sign(d) * APART.most * (1 - Math.exp(-Math.abs(d) / APART.over)))); };
    this.el.gone.style.transform = `scaleX(${share(at[0]).toFixed(3)})`;
    this.dots.forEach((x, i) => (x.style.transform = `translateX(${(100 * share(at[i])).toFixed(1)}%)`));
    if ((this.noteFor -= dt) < 0) this.set('note', '');
  }
  /** `of` = how many race; alone, nothing. */
  place(n: number, of: number): void {
    this.el.place.hidden = of < 2;
    this.set('nth', `${n}.º`);
    this.set('of', `/${of}`);
  }
  /** Out of a capsule: the icons turn, and the one it got jumps out. (It can be used before they stop.) */
  deal(got: Power): void {
    const { power, reel } = this.el, all = POWERS.length, at = POWERS.indexOf(got);
    power.hidden = false;
    this.shown = got;
    reel.innerHTML = Array.from({ length: REEL.turns }, (_, i) => icon(POWERS[(((at - i) % all) + all) % all])).join('');
    this.turning = reel.animate([{ translate: `0 ${-(REEL.turns - 1) * REEL.high}px` }, { translate: '0 0' }], { duration: REEL.time, easing: 'cubic-bezier(.3, .5, .5, 1)' });
    this.turning.onfinish = () => power.animate([{ scale: 1 }, { scale: '1.3 1.15', offset: 0.3 }, { scale: '0.92 1.06', offset: 0.6 }, { scale: 1 }], 340);
  }
  /** It can't be used here. */
  nope(): void {
    this.el.power.animate([0, -7, 7, -4, 0].map((x) => ({ translate: `${x}px 0` })), 260);
  }
  /** The power it holds, or is using; `held` = ready to be used; or `left`, the share still to go of the one it is using. */
  power(kind: Power | null, held: boolean, left: number): void {
    const { power, reel, left: bar, use } = this.el;
    if (this.turning && !held) this.turning.cancel(), (this.turning = null);
    if (kind && kind !== this.shown) reel.innerHTML = icon((this.shown = kind));
    power.hidden = !kind;
    use.hidden = !held;
    bar.style.transform = `scaleX(${held ? 1 : left.toFixed(3)})`;
  }
  note(text: string): void {
    this.set('note', text);
    this.noteFor = 1.6;
  }
  /** `at` = the choice it opens on. */
  pause(choices: Choice[], at = 0, title = 'PAUSA'): void {
    this.root.classList.add('paused');
    this.panel.open({ title, choices, at });
  }
  /** Before losing a race half way, `what` being what is about to happen: it opens on no, which is `back` too. */
  sure(what: string, does: Choice, back: () => void): void {
    this.panel.open({ title: '¿SEGURO?', more: `<p class="ask">${what}</p>`, choices: [{ text: 'No, regresar', icon: BACK, does: back }, does], back });
  }
  /** `best` = the record there was, or 0; alone, `place` is 0; `say`, of the room; `again` = what is there, changed. */
  result(place: number, time: number, best: number, falls: number, choices: Choice[], say = '', again = false): void {
    this.root.classList.add('ended');
    const record = best > 0 && (time < best ? '<p class="new">¡Nuevo récord!</p>' : `<p>Récord ${clock(best)}</p>`), more = `<div class="time">${clock(time)}${record || ''}${falls ? `<p>${falls === 1 ? '1 rebote' : `${falls} rebotes`}</p>` : ''}${say && `<p class="new">${say}</p>`}</div>`;
    const sheet = { title: !place ? '¡LLEGASTE!' : place === 1 ? '¡GANASTE!' : `${place}.º LUGAR`, more, choices };
    again ? this.panel.renew(sheet) : this.panel.open(sheet, 450);
  }
  closePanel(): void {
    this.root.classList.remove('paused', 'ended');
    this.panel.close();
  }
}

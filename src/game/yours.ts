// "Tu carrera": a race of your own, in the menu's panel, over the whole screen, with pictures (user); on a phone the same without them, and bigger to the finger: which sections, by biome, in what order, and what joins two of them; the variants, by luck. Kept in this browser as its recipe (sim/pieces.ts).
import { BIOME, type Biome } from '../sim/biomes.ts';
import { OFFERED, recipeOf, SECTIONS } from '../sim/courses.ts';
import { joints, MOST, type Recipe, type Way, WAYS } from '../sim/pieces.ts';
import { WELL_KIND } from '../sim/well.ts';
import type { Tried } from './ground.ts';
import { AGAIN, CROSS, HOLE, NEW, type Panel, TICK, UPFALL, WELL, YARN, type Choice, type Sheet } from './panel.ts';
import { picture } from './pics.ts';

/** What its big button says and does with it, and where "no" goes back to. */
export interface Use { text: string; icon: string; level?: Pick<Choice, 'value' | 'sets'>; takes: (r: Recipe) => void; leaves: () => void }
const KEY = 'racer.yours';
const BIOMES = Object.keys(BIOME) as Biome[], of = (b: Biome): string[] => BIOME[b].filter((x) => OFFERED.some((m) => m.name === x));
/** What there is to choose: the sections by biome, and the connectors. */
const TABS = [...BIOMES, 'Conector'] as const;
type Tab = (typeof TABS)[number];
const END = { joint: -1, start: -2, end: -3 }; // those of the road that are no section, by number
/** The connectors: their drawing, what they come after, and what it takes for one to fit. */
const JOINT: Record<Way, { text: string; icon: string; after: string; needs: string }> = {
  pozo: { text: 'Pozo', icon: WELL, after: 'Fortaleza', needs: 'El pozo va después de una de Fortaleza' },
  hoyo: { text: 'Hoyo negro', icon: HOLE, after: 'Velocidad', needs: 'El hoyo negro va entre una de Velocidad y una de otro bioma' },
  cascada: { text: 'Cascada', icon: UPFALL, after: 'Los Rápidos', needs: 'La cascada va entre una de Los Rápidos y una de otro bioma' },
  madeja: { text: 'Madeja', icon: YARN, after: 'Pradera', needs: 'La madeja va entre una de Pradera y una de otro bioma' },
};
const JOINTS = (Object.keys(WAYS) as Way[]).flatMap((way) => WAYS[way].map((by) => ({ way, by: by as string })));
const called = (way: Way, by: string): string => (way === 'hoyo' ? JOINT.hoyo.text : way === 'pozo' ? `Pozo de ${by}` : `${JOINT[way].text}: ${by}`), shown = (way: Way, by: string): string => (way === 'hoyo' ? way : `${way} ${by}`);
/** What a variant is called on the screen, where the code's name isn't good Spanish. */
const SAID: Record<string, string> = { maquina: 'máquina de chicles', paredon: 'paredón', petalos: 'pétalos' };
const maker = (name: string) => SECTIONS.find((m) => m.name === name)!, kind = (name: string, seed: number): string => { const k = maker(name).kind(seed); return SAID[k] ?? k; };
/** By luck, a seed that gives that variant. */
const seedFor = (name: string, k: string): number => { for (;;) { const seed = luck(); if (maker(name).kind(seed) === k) return seed; } };
/** The whole screen, in hundredths of its height (166 of them wide): the tabs; the cards, which scroll; and the road at the right, in so many columns. */
interface Layout { tab: number; card: { w: number; h: number; gap: number }; road: { x: number; w: number; most: number; columns: number } }
const WIDE: Layout = { tab: 34.67, card: { w: 31.6, h: 24.6, gap: 1.2 }, road: { x: 112, w: 50, most: 6.8, columns: 1 } };
/** With no pictures, and the road in two columns, or its rows would be too thin for a finger. */
const PLAIN: Layout = { tab: 28.27, card: { w: 26.4, h: 8.9, gap: 0.9 }, road: { x: 94, w: 68, most: 8.9, columns: 2 } };
const LEFT = 4, SIDE = 1.2, TABLE = { y: 16.2, h: 7, across: 3 }, VIEW = 31, ACROSS = 3, ROAD = { y: 21.5, h: 62.5 }, DRAG = 5; // (where the cards begin: they go down to the keys' line; how far they lean out, and how many side by side); px before a press is a drag
const spot = (x: number, y: number, w: number, h?: number): string => Object.entries({ left: x, top: y, width: w, ...(h && { height: h }) }).map(([k, v]) => `${k}:calc(${v.toFixed(2)}*var(--u))`).join(';');
const GRIP = `<svg class="grip" viewBox="0 0 30 30">${[5, 15, 25].flatMap((y) => [5, 15, 25].map((x) => `<circle cx="${x}" cy="${y}" r="3"/>`)).join('')}</svg>`;
/** A phone, or as small a window. */
const small = (): boolean => matchMedia('(pointer: coarse)').matches || innerHeight < 560;
const luck = (): number => 1 + Math.floor(Math.random() * (2 ** 32 - 1));

function saved(): Recipe {
  let was: unknown = null;
  try {
    was = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch { /* as if there were none */ }
  return recipeOf(was) ?? { start: 0, parts: [], end: 0 };
}

export class Yours {
  private recipe = saved();
  private long = 0; // m, once known
  private told = ''; // said once, instead of what is usually there
  private tab: Tab = BIOMES[0];
  private seen: Tab | null = null; // whose cards there are, scrolled to somewhere
  private plain = false;
  private base: Recipe | null = null; // as it was before moving one
  private from = -1;
  private drag: { x: number; y: number; on: boolean } | null = null;
  private carries = false; // the connector is
  private held = -1; // the one being moved
  private screen: 'none' | 'full' = 'none';
  private tries = 0;
  private panel: Panel;
  private tried: (r: Recipe) => Promise<Tried>;
  private use!: Use;

  constructor(panel: Panel, tried: (r: Recipe) => Promise<Tried>) {
    this.panel = panel;
    this.tried = tried;
    addEventListener('pointerdown', (e) => this.screen === 'full' && this.presses(e), true);
    // (on the click and not before, or the same touch would go on to the one that takes its place)
    addEventListener('click', (e) => {
      const out = this.screen === 'full' && (e.target as Element).closest('.out');
      const other = this.screen === 'full' && (e.target as Element).closest<HTMLElement>('.again');
      if (other) return e.stopImmediatePropagation(), this.changesOne(Number(other.dataset.of));
      if (out) e.stopImmediatePropagation(), this.takes(this.ways.indexOf(out.closest('button.way')!));
    }, true);
    addEventListener('pointermove', (e) => this.drag && this.drags(e));
    for (const x of ['pointerup', 'pointercancel'] as const) addEventListener(x, () => {
      if (this.drag?.on) this.lets();
      this.drag = null;
    });
  }
  /** As it was left. */
  opens(use: Use): void {
    this.use = use;
    this.rests();
    this.plain = small();
    (this.tab = BIOMES[0]), (this.seen = null);
    if (this.recipe.parts.length) this.settles();
    this.full('first');
  }

  /** Something else takes its place. */
  shuts(): void {
    this.screen = 'none';
    this.tries++;
  }
  private out(then: () => void): void {
    this.shuts();
    then();
  }
  private show(sheet: Sheet, at?: number): void {
    const again = this.screen === 'full'; // (it doesn't come in again)
    this.screen = 'full';
    this.told = '';
    if (again && at !== undefined) this.panel.sel = at;
    const all: Sheet = { ...sheet, kind: this.plain ? 'full plain' : 'full', grid: true, at };
    const cards = () => document.querySelector('.slab.full .cards'), top = this.seen === this.tab ? cards()?.scrollTop ?? 0 : 0;
    again ? this.panel.renew(all) : this.panel.open(all);
    this.seen = this.tab;
    if (top) cards()!.scrollTop = top;
  }
  private line(usual: string): string {
    return `<p class="say${this.told ? ' told' : ''}">${this.told || usual}</p>`;
  }

  /** All of it: what there is at the left, by tabs, and the road at the right. `at` = the choice it goes to: by its place, the first time's, or "Jugar"; none = it stays. */
  private full(at?: number | 'first'): void {
    const { recipe, held } = this, { parts, joint } = recipe, n = parts.length, full = n === MOST, { card, road, tab } = this.layout, pic = (name: string) => (this.plain ? '' : `<img src="${picture(name)}" alt="">`);
    const tabs = TABS.map((b, i): Choice => ({ text: b, icon: '', kind: `tab${b === this.tab ? ' open' : ''}${b === 'Conector' ? ' teal' : ''}`, style: spot(LEFT + (i % TABLE.across) * tab, TABLE.y + Math.floor(i / TABLE.across) * TABLE.h, tab - 0.7, TABLE.h - 0.8), does: () => this.opensTab(b, i) }));
    const cards = this.cards().map((c, i): Choice => ({ ...c, into: '.cards', style: spot(SIDE + (i % ACROSS) * (card.w + card.gap), Math.floor(i / ACROSS) * (card.h + card.gap), card.w, card.h) }));
    const clear: Choice = { text: 'Limpiar', icon: CROSS, kind: 'chip', style: spot(road.x, 13.2, road.w, 6.2), does: () => n && this.clears() };
    // (the start, each one, the connector, the next to come and the end)
    const long = Math.ceil((n + 2 + +!!joint + +!full) / road.columns), each = Math.min(road.most, ROAD.h / long), wide = road.w / road.columns, line = (k: number) => spot(road.x + Math.floor(k / long) * wide, ROAD.y + (k % long) * each, wide - (road.columns > 1 ? 0.8 : 0), each - 0.7), past = (i: number) => +(!!joint && i > joint.at);
    const other = (i: number) => (this.next(i) ? `<u class="again" data-of="${i}">${AGAIN}</u>` : ''), moved = (i: number) => `${other(i)}${GRIP}`, mark = (x: number | string) => `<i><s>${x}</s><u class="out">${CROSS}</u></i>`, end = (name: 'Salida' | 'Final', seed: number, k: number): Choice => ({ text: name + other(name === 'Salida' ? END.start : END.end), small: kind(name, seed), icon: `<i></i>${pic(`${name} ${maker(name).kind(seed)}`)}`, kind: 'way end', style: line(k), does: () => this.changesOne(name === 'Salida' ? END.start : END.end) });
    const rows = [end('Salida', recipe.start, 0), ...parts.flatMap(([name, seed], i): Choice[] => [
      { text: name + moved(i), small: kind(name, seed), icon: `${mark(i + 1)}${pic(name)}`, kind: `way step${i === held ? ' held' : ''}`, style: line(1 + i + past(i)), does: () => this.lifts(i) },
      ...(joint?.at === i ? [{ text: JOINT[joint.way].text + moved(END.joint), small: joint.way === 'hoyo' ? '' : joint.by, icon: `${mark(JOINT[joint.way].icon)}${pic(shown(joint.way, joint.by))}`, kind: `way teal${this.carries ? ' held' : ''}`, style: line(2 + i), does: () => this.carry() }] : []),
    ]), end('Final', recipe.end, n + 1 + +!!joint + +!full)];
    const play: Choice = { text: this.use.text, icon: this.use.icon, ...this.use.level, kind: 'go', off: n ? undefined : 'Elige al menos una sección', style: spot(road.x - 1.5, 86, road.w + 1.5, 10.4), does: () => this.out(() => this.use.takes(this.recipe)) };
    const choices = [...tabs, ...cards, clear, ...rows, play], row = (i: number) => tabs.length + cards.length + 2 + i + past(i);
    this.show({
      title: 'CREA TU PISTA', choices, hears: (a) => this.hears(a), back: () => this.out(this.use.leaves),
      more: `<h2>TU PISTA</h2><p class="km">${this.km}</p><b class="count">${n}/${MOST}</b>${full ? '' : `<p class="next" style="${line(n + 1 + +!!joint)}">${NEW}</p>`}<div class="cards" style="${spot(LEFT - SIDE, VIEW, SIDE + ACROSS * (card.w + card.gap) + 1.8)}"></div>${this.line(this.hint)}`,
    }, this.carries ? row(joint!.at) + 1 : held >= 0 ? row(held) : at === 'first' ? (n ? choices.length - 1 : tabs.length) : at);
  }
  /** By its own button it stays there; from the road, to its first card. */
  private opensTab(tab: Tab, at = TABS.length): void {
    this.tab = tab;
    this.full(at);
  }
  /** A card for each section of that biome; for each connector, those that don't fit dull; or for each way to start or end. */
  private cards(): Choice[] {
    const { tab } = this, { parts, joint } = this.recipe, card = (name: string, pic: string, on: boolean, mark: string, does: () => void, dull = false, small?: string): Choice => ({ text: `${name}<u>${mark}</u>`, small, icon: this.plain ? '' : `<img src="${picture(pic)}" alt="">`, kind: `card${small || name.length > 14 ? ' long' : ''}${on ? ' set' : dull ? ' full' : ''}`, does: () => (does(), this.full()) });
    if (tab === 'Conector') return JOINTS.map(({ way, by }) => {
      const on = joint?.way === way && joint.by === by, at = this.places(way);
      return card(called(way, by), shown(way, by), on, on ? TICK : NEW, () => {
        if (!at.length) this.told = JOINT[way].needs;
        // (another of the same, where that one was)
        else this.joins(on ? undefined : { way, by, at: joint?.way === way ? joint.at : at[0] });
      }, !at.length, `tras ${JOINT[way].after}`);
    });
    return of(tab).map((name) => {
      const i = parts.findIndex((p) => p[0] === name), full = i < 0 && parts.length === MOST;
      return card(name, name, i >= 0, i < 0 ? NEW : String(i + 1), () => {
        if (full) this.told = `Ya van ${MOST}: quita una para meter otra`;
        else this.changes(i < 0 ? [...parts, [name, luck()]] : parts.filter((_, k) => k !== i));
      }, full);
    });
  }
  private get layout(): Layout {
    return this.plain ? PLAIN : WIDE;
  }
  private get hint(): string {
    const n = this.recipe.parts.length, touch = document.documentElement.dataset.by === 'touch';
    if (this.held >= 0) return touch ? 'Arrástrala, o toca a dónde va' : 'Arriba y abajo la mueven, derecha la cambia, izquierda la quita';
    if (this.carries) return touch ? 'Arrástralo, o toca tras cuál va' : 'Arriba y abajo lo mueven, derecha lo cambia, izquierda lo quita';
    if (this.tab === 'Conector') return this.recipe.joint ? 'Uno por pista: muévelo en tu pista' : 'Une dos secciones: uno por pista';
    return !n ? `Elige de 1 a ${MOST} secciones` : '';
  }
  private get km(): string {
    return this.long ? `${(this.long / 1000).toFixed(1)} km de pista` : '';
  }
  /** What the keys do besides going about: moving the one held. */
  private hears(a: string): boolean {
    if (this.held < 0 && !this.carries) return false;
    const by = a === 'up' ? -1 : a === 'down' ? 1 : 0;
    if (by) this.carries ? this.slides(by) : this.moves(this.held + by);
    else if (a === 'left') this.takes(this.held);
    else if (a === 'right') this.changesOne(this.carries ? END.joint : this.held);
    else if (a === 'yes') {
      // (a finger, or the mouse, on another of the road: there)
      const to = this.ways.findIndex((b) => b.classList.contains('on'));
      if (to >= 0) this.carries ? this.puts(to) : this.moves(to);
      this.lets();
    }
    else if (a === 'no') (this.recipe = this.base!), this.settles(), this.lets();
    return true;
  }
  /** After which of them that connector fits. */
  private places(way: Way): number[] {
    return joints(this.recipe.parts.map(([name]) => name)).flatMap((x) => (x.way === way ? [x.at] : []));
  }
  private joins(joint: Recipe['joint']): void {
    this.recipe = { ...this.recipe, joint };
    this.changes(this.recipe.parts);
  }
  /** Moving the connector: only from one place where it fits to another. */
  private carry(): void {
    (this.carries = true), (this.base = this.recipe);
    if (this.places(this.recipe.joint!.way).length < 2) this.told = 'En este orden solo cabe ahí';
    this.full();
  }
  private slides(by: number): void {
    const { way, at } = this.recipe.joint!, all = this.places(way), to = all[all.indexOf(at) + by];
    if (to !== undefined) this.puts(to);
  }
  private puts(at: number): void {
    const joint = this.recipe.joint!;
    if (at === joint.at) return;
    if (this.places(joint.way).includes(at)) this.joins({ ...joint, at });
    else this.told = JOINT[joint.way].needs;
    this.full();
  }
  /** Moving one: picked up, to another place, and left there; the connector is as it was before, if the place it ends in lets it. */
  private lifts(i: number): void {
    (this.held = this.from = i), (this.base = this.recipe);
    this.full();
  }
  private moves(to: number): void {
    const { parts } = this.base!, all = [...parts];
    if (to < 0 || to >= parts.length || to === this.held) return;
    all.splice(to, 0, ...all.splice(this.from, 1));
    this.recipe = this.base!;
    this.held = to;
    this.changes(all);
    this.full();
  }
  private rests(): void {
    (this.held = -1), (this.carries = false);
  }
  private lets(): void {
    this.rests();
    this.full();
  }
  /** That one out; the connector, −1. */
  private takes(i: number): void {
    this.rests();
    i < 0 ? this.joins(undefined) : this.changes(this.recipe.parts.filter((_, k) => k !== i));
    this.full('first');
  }
  /** The sections' buttons in the road. */
  private get ways(): Element[] {
    return [...document.querySelectorAll('.slab.full button.step')];
  }
  /** With the mouse or a finger: one of the road, or its connector, to be dragged. */
  private presses(e: PointerEvent): void {
    const to = (e.target as Element).closest('button.step, button.way.teal');
    if (!to || e.button || this.held >= 0 || this.carries || (e.target as Element).closest('.out, .again')) return;
    this.from = this.ways.indexOf(to);
    this.drag = { x: e.clientX, y: e.clientY, on: false };
  }
  private drags(e: PointerEvent): void {
    const drag = this.drag!;
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG) return;
    if (!drag.on) (drag.on = true), this.from < 0 ? this.carry() : this.lifts(this.from);
    const far = this.ways.map((b) => { const r = b.getBoundingClientRect(); return Math.hypot(Math.max(0, r.left - e.clientX, e.clientX - r.right), r.top + r.height / 2 - e.clientY); });
    if (!this.carries) return this.moves(far.indexOf(Math.min(...far)));
    const all = this.places(this.recipe.joint!.way);
    this.puts(all.reduce((p, q) => (far[q] < far[p] ? q : p)));
  }

  /** The next variant of only that one of the road (`END`: of the connector, the start or the end). None left out but a well, where there is one already. */
  private next(i: number): Recipe | null {
    const { parts, joint, start, end } = this.recipe, after = <T>(all: readonly T[], now: T): T | null => (all.length > 1 ? all[(all.indexOf(now) + 1) % all.length] : null);
    if (i === END.joint) {
      const by = after(WAYS[joint!.way] as readonly string[], joint!.by);
      return by === null ? null : { ...this.recipe, joint: { ...joint!, by } };
    }
    const [name, seed] = i === END.start ? ['Salida', start] as const : i === END.end ? ['Final', end] as const : parts[i], m = maker(name), now = m.kind(seed), well = !!joint || parts.some((p, k) => k !== i && maker(p[0]).kind(p[1]) === WELL_KIND);
    const k = after(m.kinds.filter((x) => x === now || x !== WELL_KIND || !well), now), to = k === null ? null : seedFor(name, k);
    return to === null ? null : i === END.start ? { ...this.recipe, start: to } : i === END.end ? { ...this.recipe, end: to } : { ...this.recipe, parts: parts.map((p, n) => (n === i ? [name, to] : p)) };
  }
  private changesOne(i: number): void {
    const to = this.next(i);
    if (!to) return;
    this.recipe = to;
    // (the one held goes on from here)
    if (this.held >= 0 || this.carries) (this.base = to), (this.from = this.held);
    this.settles();
    this.full();
  }
  /** None, nor connector; the start and the end, the original ones. */
  private clears(): void {
    this.recipe = { start: 0, parts: [], end: 0 };
    this.settles();
    this.full();
  }
  /** Those, in that order: the connector goes with its section, as long as it still fits. */
  private changes(parts: Recipe['parts']): void {
    const { joint, parts: was } = this.recipe, at = joint ? parts.findIndex((p) => p[0] === was[joint.at][0]) : -1, fits = joints(parts.map(([name]) => name)).some((x) => x.at === at && x.way === joint?.way);
    if (joint && !fits) this.told = `${JOINT[joint.way].text}: ahí ya no cabe, se quitó`;
    this.recipe = { start: this.recipe.start, parts, end: this.recipe.end, ...(joint && fits ? { joint: { ...joint, at } } : {}) };
    this.settles();
  }
  /** Kept; and how it comes out, from the other thread: some variant may have to be another for them to fit. */
  private settles(): void {
    const mine = ++this.tries, keeps = () => localStorage.setItem(KEY, JSON.stringify(this.recipe));
    if (!this.recipe.parts.length) this.long = 0; // (or what it was, till the new one is known)
    keeps();
    // (not one by one while something is being dragged about)
    if (this.recipe.parts.length) setTimeout(() => mine === this.tries && void this.tried(this.recipe).then(({ recipe, long }) => {
      if (mine !== this.tries) return;
      const same = JSON.stringify(recipe) === JSON.stringify(this.recipe);
      (this.recipe = recipe), (this.long = long);
      keeps();
      if (this.screen === 'none') return;
      if (!same && this.held < 0 && !this.carries) this.full(); // (with one held, once it is left there)
      else this.panel.says('.km', this.km);
    }), 120);
  }
}

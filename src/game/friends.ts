// With friends: the screens (Con amigos, the code, the room), said and heard with the server (net/link.ts), and this machine's part in each race of the room (sim/friend.ts). Playing alone, none of it is there.
import { Link, makes } from '../net/link.ts';
import { spelt, type Look } from '../net/look.ts';
import { LEAST, LETTERS, LONG, SEATS, START, type Tells, type Who } from '../net/talk.ts';
import type { Recipe } from '../sim/pieces.ts';
import { berthOf, Post, type Said } from '../sim/friend.ts';
import type { Input, Race, Ball } from '../sim/race.ts';
import { Rivals } from '../sim/rivals.ts';
import type { Menu } from './menu.ts';
import { dressed } from './mine.ts';
import { AGAIN, BACK, BALL, CHAIN, face, FRIENDS, GO, INTO, NEW, OUT, PODIUM, ROAD, TICK, type Choice, type Sheet } from './panel.ts';
import { LEVEL, settings } from './settings.ts';
import { SKINS, type Skin } from './skin.ts';

const ME_KEY = 'racer.me'; // what the server knows this window by, if it comes back
export const SHARED = 'racer.shared'; // where the rooms are for the others, if this page comes from the machine they run on
const KEY = 'racer.key', LONGEST = 64; // the password to make rooms, asked once; and its letters, at most
const DOTS = 16; // of it, seen
const WHICH = 2; // the room's choice of a course, for the host
const COPIED = 1600; // ms it says so
const NOBODY: Who = { people: [], set: [], racing: [], host: -1, skins: [], looks: [], own: 0 };
const [LESS, MORE] = ['M10 3l8 10H2z', 'M10 13L2 3h16z'].map((d) => (i: number, a: string) => `<svg data-act="${a}${i}" viewBox="0 0 20 16"><path d="${d}"/></svg>`);
const STAR = '<svg class="host" viewBox="0 0 24 24"><path d="M12 2l3 6.6 7 .8-5.2 4.9 1.400 7.200L12 18l-6.2 3.5 1.400-7.200L2 9.400l7-.8z"/></svg>';
const seatAt = (berth: number) => (berth + SEATS - 1) % SEATS;

/** What it asks of the game. */
export interface Stage {
  menu: Menu;
  /** Down the ramp to that course, from wherever it is; who is which, the player first, and how the painted ones look. */
  goes(which: number | Recipe, skins: number[], looks: (Look | null)[]): void;
  /** A painted ball, small: a picture's address (portrait.ts). */
  pictures(skin: Skin): string;
  /** To the menu: the room, while in one. */
  toMenu(): void;
  /** What there is to choose at the end is no longer the same. */
  renews(): void;
  note(text: string): void;
  sure(what: string, yes: Choice, back: () => void): void;
  /** Once more, with nobody looking (a hidden window gets no frames). */
  unseen(): void;
}

export class Friends {
  /** Dev: who moves this window's ball, once it has seen what it would do by itself; and what the room is made with. */
  pilot: ((race: Race, input: Input, other: Ball) => Input) | null = null;
  seed = 0;
  link: Link | null = null;
  who = NOBODY;
  seat = -1;
  code = '';
  /** Off to a course, and not there yet. */
  going = false;
  private game: Stage;
  private screen: 'none' | 'first' | 'key' | 'enter' | 'room' | 'making' = 'none';
  private letters: string[] = Array(LONG).fill('');
  private at = 0; // the letter it is on
  private word = ''; // the password, as it is typed
  private making = false;
  private spent = 0; // no more races until then (a date, ms)
  private shown = ''; // the room as it is seen
  private copied = 0; // until when it says so
  private failed = 0;
  private left = ''; // the room it was cut off from
  private cut = false; // on its own, till it goes to the menu
  private tuned: Promise<void> | null = null;
  private ticks: Worker | null = null;
  private loaded = false; // the course, here
  private near_ = false; // and everybody
  private landed_ = false;
  private round = 0;
  private made = false; // its course is one that somebody made
  private starts = Infinity;
  private places: number[] = []; // whose seat each of our balls is
  private race: Race | null = null;
  private post: Post | null = null;
  private minds = new Rivals(Math.random, () => settings.rivals);

  constructor(game: Stage) {
    this.game = game;
    if (!sessionStorage.getItem(ME_KEY)) sessionStorage.setItem(ME_KEY, Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(36)).join('-'));
    // (opened by scripts/amigos.ts with the password in the address, and the one the others come in by: kept, and out of sight)
    const [, given, shared] = /^#clave=(\w+)&en=(https:\/\/[a-z0-9-]+\.trycloudflare\.com)$/.exec(location.hash) ?? [];
    if (given && location.hostname === '127.0.0.1') localStorage.setItem(KEY, given), sessionStorage.setItem(SHARED, shared), history.replaceState(null, '', location.pathname + location.search);
    game.menu.more = () => ({ text: 'Con amigos', icon: FRIENDS, off: navigator.onLine ? undefined : 'Sin conexión', does: () => this.first() });
    for (const x of ['online', 'offline']) addEventListener(x, () => (game.menu.renew(), !navigator.onLine && this.screen === 'first' && !this.link && this.home()));
    addEventListener('keydown', (e) => this.types(e), true);
    addEventListener('paste', (e) => {
      if (this.screen === 'key') return (this.word = (e.clipboardData?.getData('text') ?? '').trim().slice(0, LONGEST)), this.password('', true);
      const text = e.clipboardData?.getData('text') ?? '', code = this.coded(new RegExp('codigo=(\\w+)', 'i').exec(text)?.[1] ?? text);
      if (this.screen === 'enter' && code.length === LONG) (this.letters = [...code]), (this.at = LONG - 1), this.entry('', true);
    });
    game.menu.renew();
  }

  // --- the screens

  /** The menu's own choices. */
  private home(): void {
    this.screen = 'none';
    this.game.menu.list(3);
  }
  private first(say = '', at = 0): void {
    if (this.link && this.seat < 0) this.link.leave(), (this.link = null); // (still looking for it)
    this.screen = 'first';
    this.game.menu.sheet({ title: 'CON AMIGOS', kind: 'friends', at, more: line(say), back: () => this.home(), choices: [
      ...(this.left ? [{ text: `Sala ${this.left}`, icon: GO, does: () => this.goes(this.left) }] : []),
      { text: 'Crear sala', icon: NEW, does: () => (localStorage.getItem(KEY) ? void this.makes(localStorage.getItem(KEY)!) : ((this.word = ''), this.password())) },
      { text: 'Entrar', icon: INTO, does: () => ((this.letters = Array(LONG).fill('')), (this.at = 0), this.entry()) },
    ] });
  }
  /** To make a room on this server; whoever hasn't got it can put up their own. */
  private password(say = '', again = false): void {
    this.screen = 'key';
    this.game.menu.sheet({
      title: 'CREAR SALA', kind: 'friends', back: () => this.first(),
      more: `<p class="say">Escribe la contraseña para crear salas</p><div class="word"><b>${'<i></i>'.repeat(Math.min(DOTS, this.word.length))}</b></div>${line(say)}`,
      foot: '¿No la tienes? Puedes montar el juego en tu propio servidor, con tu contraseña y tu llave.',
      choices: [{ text: 'Crear', icon: NEW, does: () => (this.word ? void this.makes(this.word) : this.password('Falta la contraseña', true)) }],
    }, again);
  }
  /** A new room, and into it. */
  private async makes(key: string): Promise<void> {
    if (this.making || this.link) return;
    this.making = true;
    const { screen } = this, made = await makes(key, this.seed).catch(() => null);
    this.making = false;
    if (this.screen !== screen || this.link) return; // (went elsewhere meanwhile: an empty room closes by itself)
    const says = (x: string) => (screen === 'key' ? this.password(x, true) : this.first(x));
    if (!made) return says('No hay conexión');
    if ('code' in made) return localStorage.setItem(KEY, key), this.goes(made.code);
    if (made.no === 'version') return this.old();
    if (made.no === 'wait') return says('Muchos intentos: espera un minuto');
    if (made.no === 'rooms') return says(`Ya hay ${made.most} salas abiertas: intenta al rato`);
    if (made.no === 'spent') return says(noMore());
    localStorage.removeItem(KEY);
    this.word = '';
    this.password('Esa contraseña no es', screen === 'key');
  }
  /** This page is of another version than the server: the new one, whole, and again. */
  private old(): void {
    this.screen = 'none';
    this.game.menu.sheet({ title: 'CON AMIGOS', kind: 'friends', more: '<p class="say told">Hay una versión nueva del juego</p>', back: () => this.home(), choices: [{ text: 'Actualizar', icon: GO, does: () => void renewed() }] });
  }
  /** The code, a letter in each plate. */
  private entry(say = '', again = false): void {
    this.screen = 'enter';
    const tiles = this.letters.map((x, i) => `<div class="tile${i === this.at ? ' on' : ''}">${LESS(i, 'up')}<b data-act="tile${i}">${x}</b>${MORE(i, 'down')}</div>`).join('');
    this.game.menu.sheet({
      title: 'ENTRAR', kind: 'friends', back: () => this.first('', this.left ? 2 : 1), hears: (a) => this.turns(a),
      more: `<p class="say">Escribe el código o pega el enlace</p><div class="tiles">${tiles}</div>${line(say)}`,
      choices: [{ text: 'Entrar', icon: INTO, does: () => this.goes(this.letters.join('')) }],
    }, again);
  }
  /** Up and down change the letter, left and right go to the next; and it doesn't go in till all are there. */
  private turns(a: string): boolean {
    const [, does, i] = /^(up|down|left|right|tile|yes)(\d?)$/.exec(a) ?? [], n = LETTERS.length, blank = this.letters.indexOf('');
    if (!does || (does === 'yes' && blank < 0)) return false;
    if (i) this.at = Number(i);
    if (does === 'yes') this.at = blank;
    if (does === 'left' || does === 'right') this.at = Math.max(0, Math.min(LONG - 1, this.at + (does === 'left' ? -1 : 1)));
    if (does === 'up' || does === 'down') {
      const was = LETTERS.indexOf(this.letters[this.at] || ' ');
      this.letters[this.at] = LETTERS[was < 0 ? (does === 'up' ? 0 : n - 1) : (was + (does === 'up' ? 1 : n - 1)) % n];
    }
    return this.entry('', true), true;
  }
  /** Before the keys that choose: some of the letters are among them. */
  private types(e: KeyboardEvent): void {
    if (this.screen === 'key' && !e.metaKey && !e.ctrlKey && (e.key.length === 1 || e.key === 'Backspace')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      document.documentElement.dataset.by = 'keys';
      this.word = e.key === 'Backspace' ? this.word.slice(0, -1) : (this.word + e.key).slice(0, LONGEST);
      return this.password('', true);
    }
    if (this.screen !== 'enter' || e.metaKey || e.ctrlKey || e.altKey || !(/^[a-zñ]$/i.test(e.key) || e.key === 'Backspace')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    document.documentElement.dataset.by = 'keys';
    if (e.key === 'Backspace') {
      if (!this.letters[this.at]) this.at = Math.max(0, this.at - 1);
      this.letters[this.at] = '';
    } else {
      const x = this.coded(e.key);
      if (!x) return this.entry('Los códigos no llevan esa letra', true);
      this.letters[this.at] = x;
      this.at = Math.min(LONG - 1, this.at + 1);
    }
    this.entry('', true);
  }
  private coded(text: string): string {
    return [...text.trim().toUpperCase()].filter((x) => LETTERS.includes(x)).join('');
  }

  /** The room: its eight places, and what is missing. `at` = the choice it opens on; none = what is there, changed. */
  private lobby(at?: number): void {
    const { who, seat } = this, mine = who.host === seat, set = who.set.includes(seat), waits = who.people.length - who.set.length, all = who.people.length >= LEAST && !waits, late = who.racing.length > 0;
    const say = Date.now() < this.spent ? noMore() : late ? 'Hay una carrera: entras en la siguiente' : who.people.length < LEAST ? 'Falta alguien más: pásale el código' : !set ? 'Elige tu bola y dale a Listo' : waits ? (waits > 1 ? `Faltan ${waits} por estar listos` : 'Falta 1 por estar listo') : mine ? 'Todos están listos' : 'Listos: falta que empiece quien hizo la sala';
    const looks = who.looks.map((x) => x && dressed(x)), place = (skin: number, i: number) => {
      const here = who.people.includes(i), ready = who.set.includes(i) && !late, is = !here ? 'Rival' : i === seat ? (ready ? 'Tú, listo' : 'Tú') : who.racing.includes(i) ? 'En carrera' : late ? 'Espera' : ready ? 'Listo' : 'Eligiendo';
      return `<p class="${here ? '' : 'empty'}${ready ? ' set' : ''}${i === seat ? ' me' : ''}">${looks[i] ? face(looks[i], this.game.pictures(looks[i])) : face(SKINS[skin])}<span>${is}</span>${i === who.host ? STAR : ''}</p>`;
    };
    const go: Choice = all && mine ? { text: 'Empezar', icon: GO, does: () => this.link!.say({ kind: 'begin' }) } : { text: set ? 'Todavía no' : 'Listo', icon: set ? BACK : TICK, does: () => this.link!.say({ kind: 'set', on: !set }) };
    const which: Choice = { text: 'Pista', icon: ROAD, value: { all: ['Al azar', 'Tu carrera'], at: () => +(this.who.own > 0) }, does: () => (this.who.own ? this.races(null) : this.makesOwn()) };
    const level: Choice = { text: 'Rivales', icon: PODIUM, value: LEVEL.value, does: (by = 1) => LEVEL.sets(by) };
    const sheet: Sheet = {
      title: `SALA ${this.code}`, kind: 'friends room', at: at ?? 0, more: `<div class="places">${who.skins.map(place).join('')}</div>${line(say)}${who.own && !mine && !late ? `<p class="say own">Pista hecha por quien manda: ${who.own} ${who.own > 1 ? 'secciones' : 'sección'}</p>` : ''}`,
      choices: [...(late ? [] : [go]), { text: 'Elegir bola', icon: BALL, does: () => this.game.menu.picking() }, ...(mine && !late ? [which, level] : []),
        { text: performance.now() < this.copied ? 'Enlace copiado' : performance.now() < this.failed ? 'No se pudo copiar' : 'Copiar enlace', icon: CHAIN, does: () => void this.copies() }, { text: 'Salir', icon: OUT, does: () => this.leaves() }],
    };
    const now = JSON.stringify(sheet);
    if (at === undefined && now === this.shown) return;
    this.shown = now;
    this.screen = 'room';
    this.game.menu.sheet(sheet, at === undefined);
  }
  /** The host's: the same screen as alone, and back to the room with it. */
  private makesOwn(): void {
    this.screen = 'making';
    this.game.menu.making({ text: 'Usarla', icon: TICK, takes: (r) => (this.races(r), this.lobby(WHICH)), leaves: () => this.lobby(WHICH) });
  }
  /** What the room races on from now on: that, or luck's (the server has the last word: `who`). */
  private races(recipe: Recipe | null): void {
    this.link!.say({ kind: 'own', recipe });
    this.who = { ...this.who, own: recipe?.parts.length ?? 0 };
  }
  private async copies(): Promise<void> {
    try {
      await navigator.clipboard.writeText(`${sessionStorage.getItem(SHARED) ?? location.origin}${location.pathname}?codigo=${this.code}`);
      this.copied = performance.now() + COPIED;
    } catch { // (with the pad some browsers don't let it)
      this.failed = performance.now() + COPIED;
    }
    this.renews();
    setTimeout(() => this.renews(), COPIED + 50);
  }
  /** Whatever is seen of the room, as it is now. */
  private renews(): void {
    if (this.screen === 'room' && this.link) this.lobby();
    if (this.post) this.game.renews();
  }

  // --- the room

  /** Into that room. */
  goes(code: string): void {
    if (this.link) return;
    const { chosen: { skin, look } } = this.game.menu, wants = new URLSearchParams({ yo: sessionStorage.getItem(ME_KEY)!, bola: String(skin), ...(look && { pinta: spelt(look) }) });
    wants.set('codigo', code);
    if (this.screen !== 'key') (this.letters = Array.from({ length: LONG }, (_, i) => this.coded(code)[i] ?? '')), (this.at = LONG - 1), this.entry('Buscando la sala', this.screen === 'enter');
    const link: Link = (this.link = new Link(wants, (x) => this.link === link && this.hears(x), () => this.link === link && this.loses()));
  }
  private hears(x: Tells): void {
    const { menu } = this.game;
    if (x.kind === 'no') return this.link!.leave(), (this.link = null), (this.left = ''), x.why === 'version' ? this.old() : this.entry(x.why === 'full' ? 'La sala está llena' : 'Esa sala no existe', this.screen === 'enter');
    if (x.kind === 'hello') {
      ({ seat: this.seat, code: this.code } = x);
      this.left = '';
      this.cut = false;
      this.address(x.code);
      this.tuned = this.link!.tuned();
      this.ticks = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 8)'], { type: 'text/javascript' })));
      this.ticks.onmessage = () => (this.link?.ticks(), this.game.unseen()); // (a hidden window's timers are held back; a thread's are not)
      menu.room = { opens: (at) => this.lobby(at), taken: () => this.who.people.filter((i) => i !== this.seat && !this.who.looks[i]).map((i) => this.who.skins[i]), takes: () => { const { skin, look } = menu.chosen; this.link?.say({ kind: 'skin', skin, ...(look && { look: spelt(look) }) }); } };
    }
    if (x.kind === 'who') {
      const first = !this.who.people.length;
      this.who = x;
      if (!this.going && !this.post) this.wears();
      this.post?.moves(this.here);
      first ? this.lobby(0) : this.renews();
    }
    if (x.kind === 'course') {
      ({ round: this.round } = x);
      this.made = typeof x.which === 'object';
      this.starts = Infinity;
      this.race = this.post = null;
      this.going = true;
      this.loaded = this.near_ = this.landed_ = false;
      this.screen = 'none';
      this.places = [this.seat, ...this.who.skins.map((_, i) => i).filter((i) => i !== this.seat)];
      this.game.goes(x.which, this.places.map((i) => this.who.skins[i]), this.places.map((i) => this.who.looks[i]));
    }
    if (x.kind === 'near') this.near_ = true;
    if (x.kind === 'go' && x.round === this.round) this.starts = x.at;
    if (x.kind === 'balls' && x.round === this.round) this.post?.hears(x.said as Said[]);
    if (x.kind === 'spent') (this.spent = midnight()), this.renews();
    if (x.kind === 'closed') {
      this.link!.leave();
      this.clears();
      this.game.toMenu();
      return this.first('La sala se cerró: nadie la estaba usando');
    }
    if (x.kind === 'back' && this.post) this.ends(), this.wears(), this.game.toMenu();
  }
  /** Ours is the one the server says. */
  private wears(): void {
    this.game.menu.wear(this.who.looks[this.seat] ? null : this.who.skins[this.seat]);
  }
  /** Cut off: the race goes on, the rest as rivals; with none, out of the room. */
  private loses(): void {
    const { seat, code } = this, racing = this.going || this.post;
    if (seat >= 0) this.left = code;
    if (!racing) {
      const say = seat < 0 ? 'No hay conexión' : 'Se cortó la conexión', choosing = seat >= 0 && this.screen !== 'room';
      this.clears();
      if (choosing) this.game.toMenu();
      return this.first(say);
    }
    this.cut = true;
    this.who = { ...this.who, people: [seat], racing: [seat], host: seat };
    this.post?.moves(this.here);
    if (this.landed_ && this.starts === Infinity) this.starts = this.link!.now() + START;
    if (this.post) this.game.note('Se cortó la conexión');
    this.renews();
  }
  /** Out, because one wants to. */
  leaves(): void {
    this.link?.leave();
    this.clears();
    this.game.toMenu();
  }
  private clears(): void {
    this.ends();
    this.link = null;
    this.who = NOBODY;
    this.seat = -1;
    this.code = this.shown = '';
    this.cut = false;
    this.screen = 'none';
    this.ticks?.terminate();
    this.ticks = null;
    this.game.menu.room = null;
    this.game.menu.wear(this.game.menu.alone);
    this.address('');
  }
  private ends(): void {
    this.race = this.post = null;
    this.going = false;
    this.starts = Infinity;
  }
  /** Reloading comes back to the room. */
  private address(code: string): void {
    const url = new URL(location.href);
    code ? url.searchParams.set('codigo', code) : url.searchParams.delete('codigo');
    history.replaceState(null, '', url);
  }

  // --- the race

  /** Ours is moved here; and, if it falls to us, those of whoever isn't in the race. */
  private here = (berth: number) => seatAt(berth) === this.seat || (this.who.host === this.seat && !this.who.racing.includes(seatAt(berth)));
  /** Whether the ramp may end: with the course loaded, `mine`, here and everywhere. */
  near(mine: boolean): boolean {
    if (!this.going) return mine;
    if (mine && !this.loaded) (this.loaded = true), this.link!.say({ kind: 'near' });
    return mine && (this.near_ || this.cut);
  }
  /** That race is the room's: whose is each ball (ours is always the first here); before it is put at its start, and after. */
  takes(race: Race): void {
    if (!this.going) return;
    this.race = race;
    this.minds = new Rivals(Math.random, () => settings.rivals);
    race.balls.forEach((b, i) => (b.berth = berthOf(this.places[i])));
    this.post = new Post(race);
    this.post.moves(this.here);
  }
  begins(): void {
    this.post?.begins();
  }
  /** On its place at the start: the lights wait for everybody. */
  landed(): void {
    if (!this.going) return;
    this.going = false;
    this.landed_ = true;
    if (this.cut) this.starts = this.link!.now() + START;
    else this.tuned!.then(() => this.link?.say({ kind: 'ready' }));
  }
  /** It goes by everybody's clock, and nothing stops it. */
  get racing(): boolean {
    return !!this.post;
  }
  /** The race's time, s: before the start, no more than `least`. */
  time(least: number): number {
    return Math.max(least, (this.link!.now() - this.starts) / 1000);
  }
  /** What all do, ours first. */
  moves(input: Input): Input[] {
    const race = this.race!, { balls } = race, people = balls.filter((b) => this.who.racing.includes(seatAt(b.berth))), other = people.filter((b) => b !== balls[0]).sort((a, b) => seatAt(a.berth) - seatAt(b.berth))[0];
    return this.minds.inputs(race, this.pilot && other ? this.pilot(race, input, other) : input, people);
  }
  stepped(): void {
    const said = this.post!.tells();
    if (said.length) this.link!.say({ kind: 'balls', round: this.round, said });
  }
  /** To leave, asked first; `back` = to what there was. */
  out(back: () => void): Choice {
    const out: Choice = { text: 'Salir', icon: OUT, does: () => this.leaves() };
    if (this.cut) return { ...out, text: 'Ir al menú' };
    return { ...out, does: () => this.game.sure('Vas a salir de la sala.', { ...out, text: 'Sí, salir' }, back) };
  }
  /** What there is at the end, and to choose: whoever made the room chooses for all. */
  end(back: () => void): { say: string; choices: Choice[] } {
    const { who, seat } = this, out = this.out(back);
    if (this.cut) return { say: 'Se cortó la conexión', choices: [out] };
    if (who.host !== seat) return { say: 'Esperando la siguiente', choices: [out] };
    const asks = (c: Choice, does: () => void): Choice => ({ ...c, does: () => {
      // (it would leave whoever is still racing halfway)
      const n = this.race!.balls.filter((b) => b !== this.race!.balls[0] && b.finished < 0 && this.who.racing.includes(seatAt(b.berth))).length;
      n ? this.game.sure(n > 1 ? `Todavía faltan ${n} por llegar.` : 'Todavía falta 1 por llegar.', { ...c, text: 'Sí, ya vámonos', does }, back) : does();
    } });
    const room = asks({ text: 'Ir a la sala', icon: FRIENDS, does: () => {} }, () => this.link?.say({ kind: 'back' }));
    return who.people.length < LEAST ? { say: 'Se fueron los demás', choices: [room, out] } : { say: Date.now() < this.spent ? noMore() : '', choices: [asks({ ...(!who.own ? { text: 'Otra pista', icon: GO } : this.made ? { text: 'Repetir esta', icon: AGAIN } : { text: 'Tu carrera', icon: ROAD }), does: () => {} }, () => this.link?.say({ kind: 'begin' })), room, out] };
  }
}

/** When the day's races start again: as the server counts them, at midnight UTC; and that, said by the clock here. */
const midnight = () => (Math.floor(Date.now() / 86400000) + 1) * 86400000;
function noMore(): string {
  const at = new Date(midnight()), h = at.getHours() % 12 || 12, m = at.getMinutes();
  return `Se acabaron las carreras de hoy: vuelven a la${h > 1 ? 's' : ''} ${h}${m ? `:${m}` : ''} ${at.getHours() < 12 ? 'am' : 'pm'}`;
}
/** Once the browser's copy (sw.js) is the new version's, or the old one would open again. */
async function renewed(): Promise<void> {
  try {
    const kept = await navigator.serviceWorker?.getRegistration();
    await kept?.update();
    const comes = kept?.installing;
    if (comes) await Promise.race([new Promise<void>((r) => comes.addEventListener('statechange', () => r())), new Promise((r) => setTimeout(r, 15000))]);
  } catch { /* as it is, then */ }
  location.reload();
}
const line = (say: string): string => `<p class="say told">${say}</p>`;

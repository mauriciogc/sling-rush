// A room: up to eight seats, who is which ball, its course, who moves the rivals and when it starts; and what each one says handed to the rest. It knows nothing of the game, nor of where it runs (src/cloud/).
import type { Recipe } from '../sim/pieces.ts';
import { lookOf, type Look } from './look.ts';
import { LEAST, SEATS, START, type Asks, type Tells } from './talk.ts';

const BEAT = { every: 1000, dead: 10000, race: 4000 }; // ms between looks at who is still there; with nothing heard, or in a race nothing said of its ball, gone
const LOADS = 30000; // ms to have the course loaded, or it goes without them
const BIGGEST = 64 * 1024, MOST = 200; // letters of a message, and messages of one page in a second (it says some 22)

const SKINS = Array.from({ length: SEATS }, (_, i) => i);
const now = () => performance.now();
const luck = () => 1 + Math.floor(Math.random() * 999999);

/** The way to a page. */
export interface Line { send(text: string): void; close(): void }
/** What it asks of where it runs: `idle` = ms with nobody doing anything before it closes, `tries` = whether a delay can be made up, `may` = whether there is a race left today, `sound` = that, if it is a good recipe, `shuts` = it has closed. */
export interface Rules { idle: number; tries: boolean; may: () => Promise<boolean>; sound: (x: unknown) => Recipe | null; shuts: () => void }
/** What a page does to its room, once in it. */
export interface Seat { hears: (raw: unknown) => void; leaves: () => void }

/** Somebody in it. `who` = what tells them from the rest, if they come back; `look` = how their ball is painted, and then `skin` is only the one most like it; `racing` = in the race since its course was chosen, `at` = how far on its way to the start; `said` = when it last said how its ball goes, `heard` = anything, `many` = how much in this second. */
interface Person { line: Line; heard: number; many: number; who: string; skin: number; look: Look | null; set: boolean; racing: boolean; at: 'loading' | 'near' | 'ready'; said: number; out: (does: () => void) => void }

export class Room {
  readonly code: string;
  private seats: (Person | null)[] = Array(SEATS).fill(null);
  private had: string[] = Array(SEATS).fill(''); // who was the last in each: it is kept for them while there is another
  private maker = '';
  private seed: number; // the same course every time, for the checks; 0 = luck's
  private own: { by: string; recipe: Recipe } | null = null; // the course somebody made: raced while they are the host, and still theirs if they come back
  private delay = 0;
  private round = 0;
  private stage: 'room' | 'loading' | 'landing' | 'race' = 'room';
  private late: ReturnType<typeof setTimeout> | null = null;
  private rules: Rules;
  private beat: ReturnType<typeof setInterval> | null = null;
  private used = now(); // when somebody last did something
  private asking = false; // whether there is a race left
  shut = false;

  constructor(code: string, seed: number, rules: Rules) {
    this.code = code;
    this.seed = seed;
    this.rules = rules;
  }
  get people(): number {
    return this.seats.filter(Boolean).length;
  }
  /** null = there is no seat left. */
  enters(line: Line, who: string, wants: number, painted?: unknown): Seat | null {
    const free = this.seats.flatMap((x, i) => (x ? [] : [i])), i = free.find((k) => who && this.had[k] === who) ?? free.find((k) => !this.had[k]) ?? free[0];
    if (i === undefined) return null;
    this.maker ||= who;
    this.used = now();
    this.beat ??= setInterval(() => this.beats(), BEAT.every);
    const look = lookOf(painted), me: Person = { line, heard: now(), many: 0, who, skin: look || this.free(wants) ? wants : SKINS.find((x) => this.free(x))!, look, set: false, racing: false, at: 'loading', said: Infinity, out: this.later() }, inward = this.later();
    this.seats[i] = me;
    this.had[i] = who;
    this.tell(me, { kind: 'hello', code: this.code, seat: i, delay: this.delay });
    this.who();
    return {
      hears: (raw) => {
        if (this.seats[i] !== me) return;
        let x: Asks | null = null;
        try { if (typeof raw === 'string' && raw.length <= BIGGEST && ++me.many <= MOST) x = JSON.parse(raw); } catch { /* not understood */ }
        if (typeof x?.kind !== 'string') return this.cuts(me);
        me.heard = now();
        inward(() => this.seats[i] === me && this.hears(me, x));
      },
      leaves: () => this.leaves(me),
    };
  }
  private leaves(me: Person): void {
    const i = this.seats.indexOf(me);
    if (i < 0) return;
    this.seats[i] = null;
    if (this.stage !== 'room' && !this.seats.some((x) => x?.racing)) this.stage = 'room'; // (whoever came in halfway doesn't wait for nobody)
    this.who();
    this.gets();
    if (this.seats.some(Boolean)) return;
    if (this.beat) clearInterval(this.beat);
    this.beat = null;
  }
  /** Out with it: a line may be dead and never say it closed. */
  private cuts(p: Person): void {
    p.line.close();
    this.leaves(p);
  }
  /** Out with whoever says nothing (a cable pulled out closes nothing), or is in the race and says nothing of its ball: its page is asleep, and the ball would stand there. And with all of them, if nobody is using it. */
  private beats(): void {
    const t = now();
    for (const p of this.seats) if (p) (p.many = 0), (t - p.heard > BEAT.dead || (p.racing && t - p.said > BEAT.race)) && this.cuts(p);
    if (t - this.used > this.rules.idle) this.shuts();
  }
  private shuts(): void {
    this.shut = true;
    this.delay = 0;
    this.all({ kind: 'closed' });
    for (const p of this.seats) if (p) this.cuts(p);
    this.rules.shuts();
  }
  /** Whoever made the room, or else the first in it; in the middle of a race, of those who are in it. */
  private host(): Person | undefined {
    const all = this.seats.filter((x) => x !== null), racing = all.filter((x) => x.racing), from = racing.length ? racing : all;
    return from.find((x) => x.who === this.maker) ?? from[0];
  }
  private hears(me: Person, x: Asks): void {
    const all = this.seats.filter((p) => p !== null), hosts = me === this.host();
    if (x.kind !== 'ping' && x.kind !== 'balls') this.used = now();
    if (x.kind === 'ping') { const t = now(); this.tell(me, { kind: 'pong', sent: x.sent, now: t }); }
    if (x.kind === 'balls' && this.stage === 'race') me.said = now(); // (one from the race before may still come)
    if (x.kind === 'balls') for (const p of all) if (p !== me && p.racing && me.racing) this.tell(p, x);
    if (x.kind === 'skin' && !me.racing) {
      const look = lookOf(x.look);
      if (look || this.free(x.skin)) (me.skin = x.skin), (me.look = look), this.who();
    }
    if (x.kind === 'set') (me.set = !!x.on), this.who();
    if (x.kind === 'own' && hosts && this.stage === 'room') {
      const recipe = this.rules.sound(x.recipe);
      this.own = recipe && { by: me.who, recipe };
      this.who();
    }
    if (x.kind === 'begin' && this.can(me) && !this.asking) {
      this.asking = true;
      this.rules.may().then((yes) => (yes ? this.can(me) && this.begins(me) : this.all({ kind: 'spent' })), (e) => console.error(e)).finally(() => (this.asking = false));
    }
    if (x.kind === 'back' && hosts && this.stage === 'race') {
      for (const p of all) (p.racing = false), (p.set = false), (p.said = Infinity);
      this.stage = 'room';
      this.who();
      this.all({ kind: 'back' });
    }
    if ((x.kind === 'near' || x.kind === 'ready') && me.racing) (me.at = x.kind), this.gets();
    if (x.kind === 'delay' && this.rules.tries) (this.delay = Math.max(0, Math.min(1000, Number(x.ms) || 0))), this.all({ kind: 'delay', ms: this.delay });
  }
  /** From the room, once all are set; from the end of a race, straight to another. */
  private can(me: Person): boolean {
    const all = this.seats.filter((p) => p !== null);
    return me === this.host() && all.length >= LEAST && (this.stage === 'race' || (this.stage === 'room' && all.every((p) => p.set)));
  }
  /** The course `p` made, if any. */
  private made(p: Person | undefined): Recipe | null {
    return p && this.own?.by === p.who ? this.own.recipe : null;
  }
  private begins(host: Person): void {
    for (const p of this.seats) if (p) (p.racing = true), (p.at = 'loading'), (p.said = Infinity);
    this.stage = 'loading';
    this.who();
    this.all({ kind: 'course', round: ++this.round, which: this.made(host) ?? (this.seed || luck()) });
    const { round } = this;
    if (this.late) clearTimeout(this.late);
    this.late = setTimeout(() => { if (this.round === round) for (const p of this.seats) if (p?.racing && p.at !== 'ready') this.cuts(p); }, LOADS);
  }
  /** All of them got as far as that: on. */
  private gets(): void {
    const racing = this.seats.filter((x) => x?.racing) as Person[];
    if (this.stage === 'loading' && racing.every((p) => p.at !== 'loading')) {
      this.stage = 'landing';
      for (const p of racing) this.tell(p, { kind: 'near' });
    }
    if (this.stage === 'landing' && racing.every((p) => p.at === 'ready')) {
      this.stage = 'race';
      if (this.late) clearTimeout(this.late);
      const at = now() + START;
      for (const p of racing) (p.said = at), this.tell(p, { kind: 'go', round: this.round, at });
    }
  }
  /** Whether nobody is that one of the eight. */
  private free(skin: number): boolean {
    return SKINS.includes(skin) && !this.seats.some((x) => x && !x.look && x.skin === skin);
  }
  /** Which of the eight each seat is. A painted one takes the one most like it out of the race, so no rival looks like it; but that one is still there for whoever wants it. */
  private skins(): number[] {
    const rest = SKINS.filter((x) => this.free(x)), takes = (x: number) => rest.splice(Math.max(0, rest.indexOf(x)), 1)[0];
    const painted = this.seats.map((x) => (x?.look ? takes(x.skin) : -1));
    return this.seats.map((x, i) => (x?.look ? painted[i] : x?.skin ?? rest.shift()!));
  }
  private who(): void {
    const which = (is: (x: Person) => boolean) => this.seats.flatMap((x, i) => (x && is(x) ? [i] : [])), host = this.host();
    this.all({ kind: 'who', people: which(() => true), set: which((x) => x.set), racing: which((x) => x.racing), host: host ? this.seats.indexOf(host) : -1, skins: this.skins(), looks: this.seats.map((x) => x?.look ?? null), own: this.made(host)?.parts.length ?? 0 });
  }
  private all(x: Tells): void {
    for (const p of this.seats) if (p) this.tell(p, x);
  }
  private tell({ line, out }: Person, x: Tells): void {
    out(() => line.send(JSON.stringify(x)));
  }
  /** Half the delay on the way in and half on the way out, so the clocks agree on it too; never one before another that left sooner. */
  private later(): Person['out'] {
    let last = 0;
    return (does) => {
      const at = (last = Math.max(last, now() + this.delay / 2));
      at <= now() ? does() : setTimeout(does, at - now());
    };
  }
}

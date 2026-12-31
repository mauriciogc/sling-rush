// The rooms, on the server: each with a code, up to eight seats, its course, who moves the rivals and when it starts; and what each one says handed to the rest, as late as asked. It knows nothing of the game. For now started only by `npm run dev` (vite.config.ts).
import type { Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';

export const PATH = '/sala', SEATS = 8, LEAST = 2; // (fewer than that is not with friends)
const START = 3600; // ms from the host's word to the start: the lights' three seconds and a bit
const LETTERS = 'BCDFGHKLMNPRSTX', LONG = 4; // of a code: with no vowels it never spells a word, and none sounds like another one
const LINGERS = 60000; // ms an empty room waits for somebody to come back (all of them reload at once for another course)
const BEAT = { every: 1000, dead: 4000 }; // ms between asking each one whether it is there, and with no answer, or in a race with nothing said of its ball, gone
const BIGGEST = 64 * 1024; // bytes of a message

/** Who is in the room, by seat: all of them, those with the course ready, those in this race; and who gives the start and moves the balls of whoever isn't in it. */
export interface Who { people: number[]; ready: number[]; racing: number[]; host: number }
/** What the server says; and each page. `said` goes through as it is. */
export type Tells =
  | { kind: 'hello'; code: string; seat: number; seed: number; delay: number }
  | { kind: 'no'; why: 'full' | 'none' }
  | { kind: 'pong'; sent: number; now: number }
  | ({ kind: 'who' } & Who)
  | { kind: 'delay'; ms: number }
  | { kind: 'course' }
  | { kind: 'go'; round: number; at: number }
  | { kind: 'balls'; round: number; said: unknown[] };
export type Asks =
  | { kind: 'ping'; sent: number }
  | { kind: 'ready' }
  | { kind: 'begin' } // (these two, only the host)
  | { kind: 'another' }
  | { kind: 'delay'; ms: number }
  | { kind: 'balls'; round: number; said: unknown[] };

const now = () => performance.now();
const luck = () => 1 + Math.floor(Math.random() * 999999);

/** Somebody in it. `who` = what tells them from the rest, if they come back; `racing` = in the race since its start; `said` = when it last said how its ball goes. */
interface Person { ws: WebSocket; who: string; ready: boolean; racing: boolean; said: number; out: (does: () => void) => void }

class Room {
  readonly code: string;
  private seats: (Person | null)[] = Array(SEATS).fill(null);
  private had: string[] = Array(SEATS).fill(''); // who was the last in each: it is kept for them while there is another
  private maker = '';
  private seed: number;
  private delay = 0;
  private round = 0;
  private empties: () => void;
  private closing: ReturnType<typeof setTimeout> | undefined;

  constructor(code: string, seed: number, empties: () => void) {
    this.code = code;
    this.seed = seed;
    this.empties = empties;
  }
  /** false = there is no seat left. */
  enters(ws: WebSocket, who: string): boolean {
    const free = this.seats.flatMap((x, i) => (x ? [] : [i])), i = free.find((k) => who && this.had[k] === who) ?? free.find((k) => !this.had[k]) ?? free[0];
    if (i === undefined) return false;
    clearTimeout(this.closing);
    this.maker ||= who;
    const me: Person = { ws, who, ready: false, racing: false, said: 0, out: this.later() }, inward = this.later();
    this.seats[i] = me;
    this.had[i] = who;
    this.tell(me, { kind: 'hello', code: this.code, seat: i, seed: this.seed, delay: this.delay });
    this.who();
    ws.on('message', (raw) => {
      let x: Asks;
      try { x = JSON.parse(String(raw)); } catch { return ws.terminate(); }
      inward(() => this.seats[i] === me && this.hears(me, x));
    });
    ws.on('close', () => {
      this.seats[i] = null;
      this.who();
      if (!this.seats.some(Boolean)) this.closing = setTimeout(this.empties, LINGERS), this.closing.unref();
    });
    return true;
  }

  /** Out with whoever is in the race and says nothing: its page is asleep, and its ball would stand there. */
  beats(): void {
    for (const p of this.seats) if (p?.racing && now() - p.said > BEAT.dead) p.ws.terminate();
  }
  /** Whoever made the room, or else the first in it; in the middle of a race, of those who are in it. */
  private host(): Person | undefined {
    const all = this.seats.filter((x) => x !== null), racing = all.filter((x) => x.racing), from = racing.length ? racing : all;
    return from.find((x) => x.who === this.maker) ?? from[0];
  }
  private hears(me: Person, x: Asks): void {
    const all = this.seats.filter((p) => p !== null), hosts = me === this.host();
    if (x.kind === 'ping') { const t = now(); this.tell(me, { kind: 'pong', sent: x.sent, now: t }); }
    if (x.kind === 'balls') me.said = now();
    if (x.kind === 'balls') for (const p of all) if (p !== me && p.racing && me.racing) this.tell(p, x);
    if (x.kind === 'ready') (me.ready = true), this.who();
    if (x.kind === 'begin' && hosts && all.length >= LEAST && all.every((p) => p.ready)) {
      for (const p of all) (p.racing = true), (p.said = now() + START);
      this.round++;
      this.who();
      this.all({ kind: 'go', round: this.round, at: now() + START });
    }
    if (x.kind === 'another' && hosts) (this.seed = luck()), this.all({ kind: 'course' });
    if (x.kind === 'delay') (this.delay = Math.max(0, Math.min(1000, Number(x.ms) || 0))), this.all({ kind: 'delay', ms: this.delay });
  }
  private who(): void {
    const which = (is: (x: Person) => boolean) => this.seats.flatMap((x, i) => (x && is(x) ? [i] : [])), host = this.host();
    this.all({ kind: 'who', people: which(() => true), ready: which((x) => x.ready), racing: which((x) => x.racing), host: host ? this.seats.indexOf(host) : -1 });
  }
  private all(x: Tells): void {
    for (const p of this.seats) if (p) this.tell(p, x);
  }
  private tell({ ws, out }: Person, x: Tells): void {
    out(() => ws.readyState === ws.OPEN && ws.send(JSON.stringify(x)));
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

/** At `/sala?codigo=BCDF`, that room; with no code, a new one (`semilla`, its course). `yo` = whatever the page is known by. */
export function rooms(server: Server): void {
  const door = new WebSocketServer({ noServer: true, maxPayload: BIGGEST }), open = new Map<string, Room>(), heard = new Map<WebSocket, number>();
  const make = (seed: number): Room => {
    let code = '';
    do code = Array.from({ length: LONG }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); while (open.has(code));
    const room = new Room(code, seed, () => open.delete(code));
    open.set(code, room);
    return room;
  };
  // (a cable pulled out closes nothing; the browser answers by itself, however busy or hidden the page)
  const beats = setInterval(() => {
    for (const [ws, at] of heard) now() - at > BEAT.dead ? ws.terminate() : ws.ping();
    for (const room of open.values()) room.beats();
  }, BEAT.every);
  beats.unref();
  server.on('close', () => clearInterval(beats));

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '', 'http://x');
    // (only pages of this same address: any other open in the browser could talk to it)
    if (url.pathname !== PATH) return;
    if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return void socket.destroy();
    door.handleUpgrade(req, socket, head, (ws) => {
      heard.set(ws, now());
      ws.on('pong', () => heard.set(ws, now()));
      ws.on('close', () => heard.delete(ws));
      ws.on('error', () => ws.terminate());
      const code = url.searchParams.get('codigo')?.toUpperCase(), room = code ? open.get(code) : make(Number(url.searchParams.get('semilla')) || luck());
      const why = !room ? 'none' : room.enters(ws, url.searchParams.get('yo') ?? '') ? null : 'full';
      if (why) ws.send(JSON.stringify({ kind: 'no', why } satisfies Tells)), ws.close();
    });
  });
}

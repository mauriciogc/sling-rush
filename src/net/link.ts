// The page's end of the rooms: whether there is a server, making a room, and in one what is said and heard, and the server's clock, which is everybody's.
import { PATH, type Asks, type Door, type Made, type Tells, type Wants } from './talk.ts';

declare const __VERSION__: string; // (vite.config.ts)
/** Of the game: whoever isn't on the same one as the server can't play with the rest. */
export const VERSION = __VERSION__;
/** Where the rooms are: the same place the page came from. */
const SERVER = location.origin;
const SLOW = 8000; // ms it waits for an answer

/** What there is at the door: null = no rooms there. It throws if nobody can be asked. */
export async function door(): Promise<Door | null> {
  const said = await fetch(SERVER + PATH, { signal: AbortSignal.timeout(SLOW) });
  if (said.status >= 500) throw new Error(`${said.status}`);
  const x = (await said.json().catch(() => null)) as Door | null; // (elsewhere, some page or other)
  return x?.rooms ? x : null;
}
/** A new room. It throws if nobody answers. */
export async function makes(key: string, seed: number): Promise<Made> {
  const said = await fetch(SERVER + PATH, { method: 'POST', body: JSON.stringify({ key, seed, version: VERSION } satisfies Wants), signal: AbortSignal.timeout(SLOW) });
  if (said.status === 429) return { no: 'wait' };
  if (!said.ok) throw new Error(`${said.status}`);
  return said.json();
}

const PATIENCE = 6000; // ms with no answer, it is cut off: a cable pulled out closes nothing
const PINGS = { fast: 80, first: 8, every: 700, keeps: 12 }; // ms between the first ones, how many, ms between the rest, and out of how many the quickest is believed

/** Tenths of a millimetre are plenty: half the size. */
const short = (_: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);

export class Link {
  /** ms a message takes to go and come back. */
  trip = 0;
  private ws: WebSocket;
  private heard: { trip: number; ahead: number }[] = [];
  private pinged = Infinity; // when it last asked, once tuned
  private asked = 0; // since when it waits for an answer
  private lost: () => void;
  private ahead = 0; // ms the server's clock is ahead of ours

  /** Into the room those `wants` say. */
  constructor(wants: URLSearchParams, hears: (x: Tells) => void, lost: () => void) {
    this.ws = new WebSocket(`${SERVER.replace(/^http/, 'ws')}${PATH}?${wants}&version=${VERSION}`);
    this.ws.addEventListener('message', (e) => {
      const x = JSON.parse(e.data) as Tells;
      if (x.kind === 'pong') this.clock(x.sent, x.now);
      else hears(x);
    });
    this.lost = lost;
    this.ws.addEventListener('close', () => this.ends());
    // (left behind, the browser may keep the page asleep and its line open)
    addEventListener('pagehide', () => this.leave());
    addEventListener('pageshow', (e) => e.persisted && location.reload());
  }
  private left = false;
  get open(): boolean {
    return !this.left && this.ws.readyState <= WebSocket.OPEN;
  }
  /** Out of the room: nothing was lost. */
  leave(): void {
    this.left = true;
    this.ends();
  }
  private ends(): void {
    this.pinged = Infinity;
    this.ws.close();
    if (!this.left) (this.left = true), this.lost();
  }
  /** Once it knows the server's clock well enough to start on it. */
  async tuned(): Promise<void> {
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < PINGS.first; i++) this.ping(), await wait(PINGS.fast);
    while (this.heard.length < PINGS.first / 2 && this.open) await wait(PINGS.fast);
    if (this.open) this.pinged = performance.now();
  }
  /** Often, from a thread: the server takes whoever says nothing for gone, and a hidden page's own timers are held back. */
  ticks(): void {
    if (performance.now() - this.pinged > PINGS.every) (this.pinged = performance.now()), this.ping();
  }
  /** The server's clock, ms. */
  now(): number {
    return performance.now() + this.ahead;
  }
  say(x: Asks): void {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(x, short));
  }
  private ping(): void {
    const now = performance.now();
    if (this.asked && now - this.asked > PATIENCE) return this.ends();
    this.asked ||= now;
    this.say({ kind: 'ping', sent: performance.now() });
  }
  private clock(sent: number, now: number): void {
    const back = performance.now();
    this.asked = 0;
    this.trip = back - sent;
    this.heard.push({ trip: this.trip, ahead: now - (sent + back) / 2 });
    if (this.heard.length > PINGS.keeps) this.heard.shift();
    this.ahead = this.heard.reduce((a, b) => (b.trip < a.trip ? b : a)).ahead;
  }
}

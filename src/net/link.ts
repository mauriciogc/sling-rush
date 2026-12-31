// The page's end of a room: what is said and heard, and the server's clock, which is everybody's.
import type { Asks, Tells } from './room.ts';

const PINGS = { fast: 80, first: 8, every: 700, keeps: 12 }; // ms between the first ones, how many, ms between the rest, and out of how many the quickest is believed

/** Tenths of a millimetre are plenty: half the size. */
const short = (_: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);

export class Link {
  /** ms a message takes to go and come back. */
  trip = 0;
  private ws: WebSocket;
  private heard: { trip: number; ahead: number }[] = [];
  private ahead = 0; // ms the server's clock is ahead of ours

  constructor(path: string, hears: (x: Tells) => void, lost: () => void) {
    this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`);
    this.ws.addEventListener('message', (e) => {
      const x = JSON.parse(e.data) as Tells;
      if (x.kind === 'pong') this.clock(x.sent, x.now);
      else hears(x);
    });
    this.ws.addEventListener('close', lost);
    // (left behind, the browser may keep the page asleep and its line open)
    addEventListener('pagehide', () => this.ws.close());
    addEventListener('pageshow', (e) => e.persisted && location.reload());
  }
  /** Once it knows the server's clock well enough to start on it. */
  async tuned(): Promise<void> {
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < PINGS.first; i++) this.ping(), await wait(PINGS.fast);
    while (this.heard.length < PINGS.first / 2) await wait(PINGS.fast);
    setInterval(() => this.ping(), PINGS.every);
  }
  /** The server's clock, ms. */
  now(): number {
    return performance.now() + this.ahead;
  }
  say(x: Asks): void {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(x, short));
  }
  private ping(): void {
    this.say({ kind: 'ping', sent: performance.now() });
  }
  private clock(sent: number, now: number): void {
    const back = performance.now();
    this.trip = back - sent;
    this.heard.push({ trip: this.trip, ahead: now - (sent + back) / 2 });
    if (this.heard.length > PINGS.keeps) this.heard.shift();
    this.ahead = this.heard.reduce((a, b) => (b.trip < a.trip ? b : a)).ahead;
  }
}

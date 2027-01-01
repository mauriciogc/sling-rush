// The rooms out there, on Cloudflare: the door (this file's `fetch`; everything else is the built game, dist/), the desk (which rooms are open, the password, the races of the day) and, one object each, the rooms (net/room.ts). Its numbers and how it is put up: wrangler.jsonc. The password is a secret of the server (ROOMS_KEY), never in the page nor the repo.
import { DurableObject } from 'cloudflare:workers';
import { Room } from '../net/room.ts';
import { recipeOf } from '../sim/courses.ts';
import { LETTERS, LONG, PATH, type Door, type Made, type Tells, type Wants } from '../net/talk.ts';

interface Env {
  ASSETS: Fetcher;
  ROOM: DurableObjectNamespace<RoomObject>;
  DESK: DurableObjectNamespace<Desk>;
  KNOCKS: RateLimit;
  ROOMS_KEY?: string; // with none, no rooms: the game doesn't even show the button
  ROOMS_TRY?: string; // only while working: courses asked for, delays made up, pages from `npm run dev`
  ROOMS_OPEN: string;
  RACES_A_DAY: string;
  IDLE_MINUTES: string;
  LINGER_SECONDS: string; // a room with nobody waits for somebody to come back
}

const TRIES = 5, WAITS = 60000; // wrong passwords from one address, and ms till it can try again
const LONGEST = 1000; // letters of what is sent to make a room

let version = ''; // of the game it was put up with

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url), { headers, method } = request;
    if (url.pathname !== PATH) return env.ASSETS.fetch(request);
    version ||= await env.ASSETS.fetch(new URL('/version.txt', url)).then((x) => (x.ok ? x.text() : ''));
    const same = (its: string | null) => its === version || (its === 'dev' && !!env.ROOMS_TRY), upgrades = headers.get('upgrade') === 'websocket';
    if (method === 'GET' && !upgrades) return Response.json({ rooms: !!env.ROOMS_KEY, version } satisfies Door, { headers: { 'cache-control': 'no-store' } });
    // (only pages of this same address: any other open in the browser could talk to it)
    const origin = headers.get('origin');
    if (origin && URL.parse(origin)?.host !== headers.get('host')) return new Response(null, { status: 403 });
    const from = home(headers.get('cf-connecting-ip') ?? '');
    if (!env.ROOMS_KEY || !(await env.KNOCKS.limit({ key: from })).success) return new Response(null, { status: env.ROOMS_KEY ? 429 : 404 });
    if (upgrades) {
      const code = url.searchParams.get('codigo')?.toUpperCase() ?? '';
      if (!same(url.searchParams.get('version'))) return refuses('version');
      return code.length === LONG && [...code].every((x) => LETTERS.includes(x)) ? env.ROOM.getByName(code).fetch(request) : refuses('none');
    }
    if (method !== 'POST') return new Response(null, { status: 405 });
    let wants: Partial<Wants> | null = null;
    const text = Number(headers.get('content-length') ?? Infinity) <= LONGEST ? await request.text() : '';
    try { wants = JSON.parse(text); } catch { /* not understood */ }
    if (typeof wants?.key !== 'string' || typeof wants.version !== 'string') return new Response(null, { status: 400 });
    if (!same(wants.version)) return Response.json({ no: 'version' } satisfies Made);
    return Response.json(await env.DESK.getByName('desk').makes(wants.key, from, (env.ROOMS_TRY && Number(wants.seed)) || 0));
  },
} satisfies ExportedHandler<Env>;

/** Whose address it is: of the long ones, a house has all those with the same first half. */
const home = (ip: string) => (ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip);

/** Why it can't come in, on the line itself: a page isn't told why one didn't open. */
function refuses(why: Extract<Tells, { kind: 'no' }>['why']): Response {
  const [theirs, ours] = Object.values(new WebSocketPair());
  ours.accept();
  ours.send(JSON.stringify({ kind: 'no', why } satisfies Tells));
  ours.close(1000);
  return new Response(null, { status: 101, webSocket: theirs });
}

/** One for all. What it knows is written down: it sleeps between one and the next. */
export class Desk extends DurableObject<Env> {
  private get kept() {
    return this.ctx.storage.kv;
  }
  async makes(key: string, from: string, seed: number): Promise<Made> {
    const t = Date.now(), wrong = Object.fromEntries(Object.entries(this.kept.get<Record<string, { n: number; till: number }>>('wrong') ?? {}).filter(([, x]) => x.till > t));
    if (wrong[from]?.n >= TRIES) return { no: 'wait' };
    if (!same(key, this.env.ROOMS_KEY!)) {
      wrong[from] = { n: (wrong[from]?.n ?? 0) + 1, till: t + WAITS };
      this.kept.put('wrong', Object.fromEntries(Object.entries(wrong).slice(-1000)));
      return { no: 'key' };
    }
    const open = this.open, most = Number(this.env.ROOMS_OPEN);
    if (open.length >= most) return { no: 'rooms', most };
    if (this.today >= Number(this.env.RACES_A_DAY)) return { no: 'spent' };
    let code = '';
    do code = Array.from(crypto.getRandomValues(new Uint32Array(LONG)), (x) => LETTERS[x % LETTERS.length]).join(''); while (open.includes(code));
    this.kept.put('open', [...open, code]);
    try {
      await this.env.ROOM.getByName(code).opens(code, seed);
    } catch (e) {
      this.closes(code);
      throw e;
    }
    return { code };
  }
  closes(code: string): void {
    this.kept.put('open', this.open.filter((x) => x !== code));
  }
  /** One more race, if there is one left today. */
  races(): boolean {
    const n = this.today;
    if (n >= Number(this.env.RACES_A_DAY)) return false;
    this.kept.put('races', { day: day(), n: n + 1 });
    return true;
  }
  private get open(): string[] {
    return this.kept.get<string[]>('open') ?? [];
  }
  private get today(): number {
    const x = this.kept.get<{ day: number; n: number }>('races');
    return x?.day === day() ? x.n : 0;
  }
}
/** As Cloudflare counts what is free: from midnight to midnight, UTC. */
const day = () => Math.floor(Date.now() / 86400000);

/** It takes as long whatever is wrong in it. */
function same(a: string, b: string): boolean {
  const [x, y] = [a, b].map((s) => new TextEncoder().encode(s));
  return x.length === y.length ? crypto.subtle.timingSafeEqual(x, y) : !crypto.subtle.timingSafeEqual(y, y);
}

/** A room, there from when the desk opens it till nobody uses it. */
export class RoomObject extends DurableObject<Env> {
  private room: Room | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // (moved to another machine, or a new version put up: whoever was in it was cut off, and may come back)
    const kept = ctx.storage.kv.get<{ code: string; seed: number }>('room');
    if (kept) this.room = this.made(kept.code, kept.seed);
  }
  private made(code: string, seed: number): Room {
    return new Room(code, seed, {
      idle: Number(this.env.IDLE_MINUTES) * 60000,
      tries: !!this.env.ROOMS_TRY,
      may: () => this.env.DESK.getByName('desk').races(),
      sound: recipeOf,
      shuts: () => this.ctx.waitUntil(this.closes()),
    });
  }
  async opens(code: string, seed: number): Promise<void> {
    this.ctx.storage.kv.put('room', { code, seed });
    this.room = this.made(code, seed);
    this.ctx.storage.kv.put('empty', Date.now());
    await this.looks();
  }
  private get lingers(): number {
    return Number(this.env.LINGER_SECONDS) * 1000;
  }
  private looks(): Promise<void> {
    return this.ctx.storage.setAlarm(Date.now() + this.lingers / 2);
  }
  /** (An alarm, not a timer, and since when it is empty written down: with nobody in, the object is soon put to sleep and forgets.) */
  async alarm(): Promise<void> {
    if (!this.room) return;
    const { kv } = this.ctx.storage, since = this.room.people ? 0 : kv.get<number>('empty') || Date.now();
    if (this.room.shut || (since && Date.now() - since >= this.lingers)) return this.closes();
    kv.put('empty', since);
    await this.looks();
  }
  private async closes(): Promise<void> {
    const { code } = this.room!;
    this.room!.shut = true;
    await this.env.DESK.getByName('desk').closes(code);
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.room = null;
  }
  async fetch(request: Request): Promise<Response> {
    const { searchParams } = new URL(request.url), { room } = this;
    if (!room || room.shut) return refuses('none');
    const [theirs, ours] = Object.values(new WebSocketPair());
    ours.accept();
    const seat = room.enters({
      send: (text) => { if (ours.readyState === WebSocket.OPEN) ours.send(text); },
      close: () => { try { ours.close(1000); } catch { /* already */ } },
    }, (searchParams.get('yo') ?? '').slice(0, 64), Number(searchParams.get('bola') ?? 0), searchParams.get('pinta'));
    if (!seat) return refuses('full');
    this.ctx.storage.kv.put('empty', 0);
    ours.addEventListener('message', (e) => seat.hears(e.data));
    for (const x of ['close', 'error'] as const) ours.addEventListener(x, () => seat.leaves());
    return new Response(null, { status: 101, webSocket: theirs });
  }
}

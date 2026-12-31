// Play with friends from this machine, with no account and nothing put up: the built game and its rooms run here, and a Cloudflare quick tunnel gives them an address on the internet, both it and the password new each time; Ctrl+C and nothing is left.   npm run amigos [-- --sin-abrir]   (needs cloudflared; what it says is for whoever plays: in Spanish)
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { resolve4, resolveNs, Resolver } from 'node:dns/promises';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { get } from 'node:https';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PATH, type Door } from '../src/net/talk.ts';

const HOME = resolve(import.meta.dirname, '..'), LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789', LONG = 6; // (none that looks like another)
const GET: Partial<Record<NodeJS.Platform, string>> = { darwin: 'brew install cloudflared', win32: 'winget install Cloudflare.cloudflared' };
const OPENS: Partial<Record<NodeJS.Platform, string[]>> = { darwin: ['open'], win32: ['rundll32', 'url.dll,FileProtocolHandler'], linux: ['xdg-open'] };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

if (spawnSync('cloudflared', ['--version'], { stdio: 'ignore' }).error) {
  console.log(`\n  Falta cloudflared, el programa que le da al juego su dirección de internet.\n  Instálalo con:  ${GET[process.platform] ?? 'https://developers.cloudflare.com/tunnel/downloads/'}\n  y vuelve a correr:  npm run amigos\n`);
  process.exit(1);
}

// (a copy of its own: whatever is edited or built meanwhile would cut the rooms off)
const place = mkdtempSync(join(tmpdir(), 'sling-rush-')), running: ChildProcess[] = [];
let over = false;
function ends(say: string, code = 0): never {
  if (!over) {
    over = true;
    for (const x of running) x.kill();
    console.log(`\n  ${say}\n`);
  }
  process.exit(code);
}
process.on('exit', () => rmSync(place, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(s, () => ends('Apagado: la dirección y la contraseña ya no sirven.'));
/** One that has to go on till the end; what it says, to `hears`. */
function runs(name: string, args: string[], hears: (text: string) => void, env = {}): void {
  let last = '';
  const child = spawn(name, args, { cwd: place, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  running.push(child);
  for (const out of [child.stdout, child.stderr]) out.on('data', (x) => ((last = (last + x).slice(-2000)), hears(last)));
  child.on('error', (e) => ends(`No se pudo prender: ${e.message}`, 1));
  child.on('exit', () => over || ends(`Se apagó solo. Lo último que dijo:\n${last}`, 1));
}
async function until<T>(what: () => Promise<T | null | undefined | false> | T | null | undefined | false, secs: number): Promise<T | null> {
  for (const to = Date.now() + secs * 1000; Date.now() < to; await sleep(250)) {
    const x = await Promise.resolve(what()).catch(() => null);
    if (x) return x;
  }
  return null;
}
/** That port, or any other if it is taken. */
const free = (port = 0) => new Promise<number>((r) => {
  const s = createServer().on('error', () => r(free())).listen(port, '127.0.0.1', () => { const { port } = s.address() as AddressInfo; s.close(() => r(port)); });
});

console.log('\n  Preparando el juego...');
const built = spawnSync(process.execPath, [join(HOME, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', join(place, 'dist'), '--emptyOutDir', '--logLevel', 'error'], { cwd: HOME, encoding: 'utf8' });
if (built.status) ends(`No se pudo armar el juego:\n${built.stderr}`, 1);
for (const x of ['src/cloud', 'src/net', 'tsconfig.json', 'wrangler.jsonc']) cpSync(join(HOME, x), join(place, x), { recursive: true });
const key = Array.from({ length: LONG }, () => LETTERS[randomInt(LETTERS.length)]).join('');
writeFileSync(join(place, '.dev.vars'), `ROOMS_KEY=${key}\n`, { mode: 0o600 });

const port = await free(5186), // (the same each time: the browser remembers your ball by it)
  here = `http://127.0.0.1:${port}`;
// (wrangler's own tools, off: they would be seen from outside)
runs(process.execPath, [join(HOME, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', String(await free()), '--show-interactive-dev-session=false'], () => {}, { X_LOCAL_EXPLORER: 'false', X_LOCAL_OBSERVABILITY: 'false', WRANGLER_SEND_METRICS: 'false' });
const door = (at: string) => async () => ((await (await fetch(at + PATH, { signal: AbortSignal.timeout(5000) })).json()) as Door).rooms;
if (!(await until(door(here), 40))) ends('El servidor de las salas no prendió.', 1);
if ((await fetch(`${here}/cdn-cgi/local/explorer/api`)).status !== 404) ends('Las herramientas de trabajo del servidor quedaron a la vista: no se abre a internet.', 1);

console.log('  Pidiendo su dirección de internet (tarda hasta un minuto)...');
let address = '', joined = false;
writeFileSync(join(place, 'tunnel.yml'), '{}\n'); // (instead of whatever tunnel this machine already has set up)
runs('cloudflared', ['tunnel', '--config', join(place, 'tunnel.yml'), '--no-autoupdate', '--url', here], (x) => {
  address ||= /https:\/\/[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com/.exec(x)?.[0] ?? '';
  joined ||= x.includes('Registered tunnel');
});
if (!(await until(() => address && joined, 40))) ends('Cloudflare no dio una dirección. Revisa tu internet y vuelve a intentar.', 1);
// (Cloudflare takes from 25 to 50 s to know the name it has just given. Asked of whoever gives the names, and of nobody else: any other, asked too soon, goes on for minutes saying there is no such address, to the friends too)
const names = new Resolver({ timeout: 2000, tries: 1 });
const givers = await resolveNs('trycloudflare.com').then((all) => Promise.all(all.map((x) => resolve4(x)))).catch(() => []);
if (givers.length) names.setServers(givers.flat());
const far = () => new Promise<boolean>((yes, no) => {
  const asks = get(address + PATH, { timeout: 5000, lookup: (host, { all }, done) => void names.resolve4(host).then((ips) => (all ? done(null, ips.map((address) => ({ address, family: 4 }))) : done(null, ips[0], 4)), (e) => done(e, '', 4)) }, (x) => (x.resume(), yes(x.statusCode === 200)));
  asks.on('error', no).on('timeout', () => asks.destroy(new Error('late')));
});
if (!givers.length || !(await until(far, 90))) console.log('  (La dirección tarda en despertar: si a tus amigos no les abre, que esperen un minuto.)');
// (whoever runs it plays straight from here; the page is told the address its rooms' links must have)
const mine = `${here}/#clave=${key}&en=${address}`;

console.log(`
  Tu juego ya está en internet:
  ${address}

  Contraseña para crear salas:  ${key}

  Tú ábrelo aquí:  ${mine}

  Crea la sala, dale a «Copiar enlace» y pásaselo a tus amigos: no instalan nada.
  No cierres esta ventana ni la tapa de la compu. Ctrl+C para apagarlo.
`);
if (process.platform === 'darwin') spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' }).unref();
const [opens, ...args] = OPENS[process.platform] ?? [];
if (opens && !process.argv.includes('--sin-abrir')) spawn(opens, [...args, mine], { stdio: 'ignore' }).on('error', () => {}).unref();

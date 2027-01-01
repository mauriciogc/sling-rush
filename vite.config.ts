import { defineConfig, type Plugin, type ViteDevServer } from 'vite';
import { relative, resolve } from 'node:path';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { PATH } from './src/net/talk.ts';

const dir = import.meta.dirname, GROUND = resolve(dir, 'src/game/ground.ts');

/** The first loading's bar (the script in index.html) is told what there is to download, and what each file weighs. Built, that script downloads the game itself; and ground.ts, instead of a bundle of its own with the physics all over again (1.6 MB more), shares its pieces with the game. */
function loading(): Plugin {
  let server: ViteDevServer | undefined, ground = '', fresh = false;
  /** What a page or a thread downloads, by address, in dev. */
  const walk = async (url: string, all = new Map<string, number>()) => {
    if (all.has(url)) return all;
    all.set(url, 0);
    const made = await server!.transformRequest(url).catch(() => null);
    // (with its source map, which goes along inside it)
    const map = made?.map && 'mappings' in made.map && made.map.mappings ? JSON.stringify(made.map).length * 4 / 3 : 0;
    all.set(url, Math.round((made?.code.length ?? 0) + map));
    const { importedModules } = (await server!.moduleGraph.getModuleByUrl(url)) ?? {};
    await Promise.all([...(importedModules ?? [])].map((m) => walk(m.url, all)));
    return all;
  };
  return {
    name: 'loading',
    enforce: 'pre',
    configureServer(s) {
      server = s;
      // (without the browser's cache the thread downloads again what the page already has)
      s.middlewares.use((req, _, next) => {
        if (req.headers['sec-fetch-dest'] === 'document') fresh = req.headers['cache-control'] === 'no-cache';
        next();
      });
    },
    buildStart() {
      if (!server) ground = this.emitFile({ type: 'chunk', id: GROUND, name: 'ground' });
    },
    transform(code, id) {
      if (!server && id.endsWith('/game/loader.ts')) return code.replace(`new URL('./ground.ts', import.meta.url)`, `import.meta.ROLLUP_FILE_URL_${ground}`);
    },
    transformIndexHtml: {
      order: 'post',
      async handler(html, { path, bundle }) {
        if (!html.includes('/*files*/')) return;
        let files: [string, number, number?][] = [];
        if (bundle) {
          // (each after those it asks for)
          const add = (name: string) => {
            const it = bundle[name];
            if (it?.type !== 'chunk' || files.some(([x]) => x === name)) return;
            it.imports.forEach(add);
            files.push([name, gzipSync(it.code).length, Buffer.byteLength(it.code)]);
          };
          add(this.getFileName(ground));
          add(Object.values(bundle).find((x) => x.type === 'chunk' && x.isEntry && x.facadeModuleId === resolve(dir, `.${path}`))!.fileName);
          html = html.replace(/\s*<script type="module"[^>]*><\/script>|\s*<link rel="modulepreload"[^>]*>/g, '');
        } else {
          const page = await walk('/src/main.ts'), thread = await walk('/src/game/ground.ts', new Map());
          files = [...[...page].map(([url, size]): [string, number] => [url.split('?')[0], size]), ['ground', [...thread].reduce((sum, [url, size]) => sum + (fresh || !page.has(url) ? size : 0), 0)]];
        }
        return html.replace('/*files*/', () => JSON.stringify(files).slice(1, -1));
      },
    },
  };
}

/** With no internet: src/sw.js, which keeps the built game, is told the page and all its files. */
const offline: Plugin = {
  name: 'offline',
  apply: 'build',
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const page = bundle['index.html'];
      if (page?.type !== 'asset') return this.error('no index.html to keep');
      const files = Object.keys(bundle).filter((name) => name !== 'index.html'), seen = files.filter((name) => name.endsWith('.webp')), code = readFileSync(resolve(dir, 'src/sw.js'), 'utf8');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: code.replace(`'/*page*/'`, () => JSON.stringify(String(page.source))).replace(`['/*files*/']`, () => JSON.stringify(files.filter((name) => !seen.includes(name)))).replace(`['/*seen*/']`, () => JSON.stringify(seen)) });
      this.emitFile({ type: 'asset', fileName: 'version.txt', source: version }); // (for the rooms' server)
    },
  },
};

/** The version of the game, by all that it is made of: the page (link.ts) and the server (cloud/worker.ts, from version.txt) must be on the same one. */
const sum = createHash('sha256');
for (const file of ['package-lock.json', 'index.html', ...readdirSync(resolve(dir, 'src'), { recursive: true, withFileTypes: true }).filter((x) => x.isFile() && !x.name.startsWith('.')).map((x) => relative(dir, resolve(x.parentPath, x.name))).sort()]) sum.update(file).update(readFileSync(resolve(dir, file)));
const version = sum.digest('hex').slice(0, 12);

/** The rooms to play with friends, in dev: the same server as out there (wrangler.jsonc), on this machine, started by the first page that asks for it. */
const ROOMS = 5182;
const friends: Plugin = {
  name: 'friends',
  apply: 'serve',
  configureServer({ middlewares, config }) {
    const up = () => fetch(`http://127.0.0.1:${ROOMS}${PATH}`).then(() => true, () => false);
    let starts: Promise<void> | undefined;
    const start = async () => {
      if (await up()) return; // (since before dev was started again)
      mkdirSync(resolve(dir, 'dist'), { recursive: true });
      const child = spawn(process.execPath, [resolve(dir, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--ip', '127.0.0.1', '--port', String(ROOMS), '--show-interactive-dev-session=false'], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
      child.on('exit', () => (starts = undefined));
      process.on('exit', () => child.kill());
      for (let i = 0; i < 100 && child.exitCode === null && !(await up()); i++) await new Promise((r) => setTimeout(r, 200));
      config.logger.info(`  rooms: http://localhost:${ROOMS}`);
    };
    middlewares.use((req, _, next) => (req.url?.startsWith(PATH) ? void (starts ??= start()).then(() => next()) : next()));
  },
};

export default defineConfig(({ command }) => ({
  define: { __VERSION__: JSON.stringify(command === 'build' ? version : 'dev') },
  base: './',
  // (the first loading runs the game from a blob: an address relative to the script's own would be none, and it wouldn't start)
  experimental: { renderBuiltUrl: (file, { hostType }) => (hostType === 'js' ? { runtime: `new URL(${JSON.stringify(file)}, document.baseURI).href` } : { relative: true }) },
  plugins: [loading(), offline, friends],
  server: { port: 5180, strictPort: true, proxy: { [PATH]: { target: `http://127.0.0.1:${ROOMS}`, ws: true } } }, // (5173 is ¡Sí Cabe!'s)
  preview: { port: 5181, strictPort: true, proxy: {} }, // (the files only, no rooms; never dev's: the copy kept there would open instead)
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
    // (the game only: the pages for working are for dev)
    rollupOptions: { input: { main: resolve(dir, 'index.html') } },
  },
}));

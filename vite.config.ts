import { defineConfig, type Plugin, type ViteDevServer } from 'vite';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Server } from 'node:http';
import { rooms } from './src/net/room.ts';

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

/** The rooms to play with friends (for now, only from amigos.html), in dev only. */
const friends: Plugin = { name: 'friends', apply: 'serve', configureServer: ({ httpServer }) => { if (httpServer) rooms(httpServer as Server); } };

export default defineConfig({
  base: './',
  plugins: [loading(), friends],
  server: { port: 5180, strictPort: true }, // (5173 is ¡Sí Cabe!'s)
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
    // (the game only: the pages for working are for dev)
    rollupOptions: { input: { main: resolve(dir, 'index.html') } },
  },
});

// The browser's copy of the built game, so that it opens with no internet. vite.config.ts writes in the page itself and the files it uses, whose names change with what is in them: so one of these is always one whole version. Nothing of it runs in dev.
const page = '/*page*/', files = ['/*files*/'], seen = ['/*seen*/']; // (seen: the pictures of "Tu carrera", kept only once somebody sees them: a phone never does)
const copy = caches.open('sling-rush');

// The page goes in last: until every file of a new version is here, the old one opens; from then on, the new one. Whoever is playing already has theirs in memory.
addEventListener('install', (e) => e.waitUntil(copy.then(async (all) => {
  await Promise.all(files.map(async (name) => (await all.match(name)) || all.add(name)));
  await all.put('./', new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
})));

// No page of the last version is open any more: its files go (unless a newer one is coming in, which clears up itself).
addEventListener('activate', (e) => e.waitUntil(copy.then(async (all) => {
  if (registration.installing) return;
  const mine = new Set(['./', ...files, ...seen].map((name) => new URL(name, registration.scope).href));
  await Promise.all((await all.keys()).map((x) => mine.has(x.url) || all.delete(x)));
})));

addEventListener('fetch', (e) => {
  const { request } = e, { origin, pathname } = new URL(request.url), home = new URL(registration.scope);
  if (request.method !== 'GET' || origin !== home.origin) return;
  const name = request.mode !== 'navigate' ? request.url : [home.pathname, `${home.pathname}index.html`].includes(pathname) ? './' : null;
  if (name) e.respondWith(copy.then(async (all) => {
    const kept = await all.match(name, { ignoreVary: true });
    if (kept) return kept;
    const answer = await fetch(request);
    if (answer.ok && seen.some((x) => new URL(x, registration.scope).href === request.url)) e.waitUntil(all.put(request, answer.clone()));
    return answer;
  }));
});

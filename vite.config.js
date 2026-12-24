import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Emits sw.js: an offline cache of the app shell and every instrument sample,
// so the web build installs as an app and works without a connection.
function offlineServiceWorker() {
  return {
    name: 'offline-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const walk = (dir) => readdirSync(dir).flatMap((f) => {
        const p = join(dir, f);
        return statSync(p).isDirectory() ? walk(p) : [relative('public', p).split('\\').join('/')];
      });
      const files = ['./', ...Object.keys(bundle), ...walk('public')].filter((f) => !f.endsWith('.map'));
      const cache = `guitar-learner-${pkg.version}-${Date.now().toString(36)}`;
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `// Generated at build time.
const PREFIX = 'robin-guitar:' + self.registration.scope + ':';
const CACHE = PREFIX + ${JSON.stringify(cache)};
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});
self.addEventListener('activate', (e) => {
  // Only retire this installation's files. Other apps may share the origin.
  e.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key === CACHE) continue;
      if (key.startsWith(PREFIX)) await caches.delete(key);
      else if (key.startsWith('guitar-learner-')) {
        const legacy = await caches.open(key);
        if (await legacy.match(self.registration.scope, { ignoreVary: true })) await caches.delete(key);
      }
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const request = e.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
    if (hit) return hit;
    try { return await fetch(request); }
    catch (error) {
      // A script or sample must never receive the HTML shell.
      if (request.mode === 'navigate') return (await cache.match('./', { ignoreVary: true })) || Response.error();
      throw error;
    }
  })());
});
`,
      });
    },
  };
}

// base './' so the build works from file:// (Electron), Capacitor and any sub-path (GitHub Pages)
export default defineConfig({
  base: './',
  plugins: [react(), offlineServiceWorker()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: { output: { manualChunks(id) {
          // toneParts.js joins Tone.js, so the sound engine stays out of the start-up files.
          if (id.includes('/node_modules/tone/') || id.endsWith('/src/toneParts.js')) return 'tone';
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          return undefined;
        } } },
  },
});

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
const CACHE = ${JSON.stringify(cache)};
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(e.request).catch(() => caches.match('./'))));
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

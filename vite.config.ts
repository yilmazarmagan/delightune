import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Derlenen bütün dosyaları önbelleğe alan küçük servis çalışanı; oyun böylece çevrimdışı açılır. */
function cevrimdisi(): Plugin {
  let kok = '';
  return {
    name: 'cevrimdisi', apply: 'build',
    configResolved(c) { kok = join(c.root, c.build.outDir); },
    closeBundle() {
      const gez = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? gez(join(d, e.name)) : [join(d, e.name)]));
      // Gizli dosyaları (.nojekyll) sunucu vermeyebilir; tek eksik dosya bütün çevrimdışı kurulumu bozar.
      const dosyalar = gez(kok).filter((f) => !/(^|[\\/])(sw\.js|\.[^\\/]+)$/.test(f)).sort();
      const surum = createHash('sha256');
      for (const f of dosyalar) surum.update(f).update(readFileSync(f));
      const liste = ['./', ...dosyalar.map((f) => './' + relative(kok, f).split(sep).join('/'))];
      writeFileSync(join(kok, 'sw.js'), `const AD = 'delightune-${surum.digest('hex').slice(0, 12)}';
const DOSYALAR = ${JSON.stringify(liste)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(AD).then((c) => c.addAll(DOSYALAR.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((a) => a.startsWith('delightune-') && a !== AD).map((a) => caches.delete(a)))).then(() => self.clients.claim()));
});
// Önce önbellek: anında açılır. Yeni sürüm arkada iner, bir sonraki açılışta görünür.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(AD).then((c) => c.match(e.request, { ignoreSearch: true })
    .then((r) => r || (e.request.mode === 'navigate' ? c.match('./') : undefined)).then((r) => r || fetch(e.request))));
});
`);
    },
  };
}
export default defineConfig({ base: './', build: { target: 'es2022', assetsInlineLimit: 0 }, plugins: [cevrimdisi()] });

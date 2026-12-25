// node scripts/shot.ts <url> <çıktı.png> [en] [boy] [dpr]
import { chromium } from 'playwright-core';
const [url, out, w = '1240', h = '900', d = '1'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +d });
p.on('console', (m) => console.log(m.text())); p.on('pageerror', (e) => console.log('HATA', e.message));
await p.goto(url); await p.waitForFunction(() => document.title.startsWith('hazır'), null, { timeout: 30000 });
console.log(await p.title()); await p.screenshot({ path: out, fullPage: true }); await b.close();

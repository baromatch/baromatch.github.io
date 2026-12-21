// First-load weight of pages as GitHub Pages serves them (gzip on text). Usage: node poids.mjs base name=path ...
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
const require = createRequire('/home/user/baromatch.github.io/package.json');
const { chromium } = require('@playwright/test');
const [base, ...pages] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const ko = (n) => (n / 1024).toFixed(1).padStart(6);
await Promise.all(pages.map(async (a) => {
  const i = a.indexOf('='); const nom = a.slice(0, i); const chemin = a.slice(i + 1);
  const ctx = await b.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const t = { html: 0, css: 0, js: 0, font: 0, image: 0, autre: 0 }; const brut = { ...t }; let n = 0;
  const attente = [];
  page.on('response', (r) => { attente.push((async () => {
    if (!r.url().startsWith(base)) return; n++;
    const corps = await r.body().catch(() => Buffer.alloc(0)); const type = r.headers()['content-type'] ?? '';
    const g = /html/.test(type) ? 'html' : /css/.test(type) ? 'css' : /javascript/.test(type) ? 'js' : /font|woff/.test(type) || /woff2/.test(r.url()) ? 'font' : /image/.test(type) ? 'image' : 'autre';
    const texte = /html|css|javascript|svg|json|xml/.test(type);
    brut[g] += corps.length; t[g] += texte ? gzipSync(corps, { level: 6 }).length : corps.length;
  })()); });
  await page.goto(base + chemin, { waitUntil: 'networkidle' }); await Promise.all(attente);
  const total = Object.values(t).reduce((x, y) => x + y, 0);
  console.log(`${nom.padEnd(12)} total ${ko(total)} KiB | html ${ko(t.html)} (${ko(brut.html)}) css ${ko(t.css)} (${ko(brut.css)}) js ${ko(t.js)} (${ko(brut.js)}) font ${ko(t.font)} img ${ko(t.image)} | ${n} req`);
  await ctx.close();
}));
await b.close();

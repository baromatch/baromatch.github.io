// Captures of a list of pages, phone and laptop, one PNG per screenful, plus a contact sheet per page.
// Usage: node vues.cjs <base url> <out dir> <phone|laptop|both> [--slow] name=path name=path ...
const { chromium, devices } = require('playwright');
const fs = require('fs'); const path = require('path');
const args = process.argv.slice(2);
const [base, out, mode] = args;
const opts = args.slice(3).filter((a) => a.startsWith('--'));
const pages = args.slice(3).filter((a) => !a.startsWith('--')).map((a) => { const i = a.indexOf('='); return [a.slice(0, i), a.slice(i + 1)]; });
const max = Number((opts.find((o) => o.startsWith('--max=')) || '--max=14').slice(6));
const text = Number((opts.find((o) => o.startsWith('--text=')) || '--text=100').slice(7));
const reduce = opts.includes('--reduce');
const at = (opts.find((o) => o.startsWith('--at=')) || '').slice(5);
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const formats = [];
  if (mode !== 'laptop') formats.push(['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent }]);
  if (mode !== 'phone') formats.push(['laptop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }]);
  for (const [nom, ctxOpts] of formats) {
    const ctx = await b.newContext({ ...ctxOpts, locale: 'fr-FR', timezoneId: 'Europe/Paris', reducedMotion: reduce ? 'reduce' : 'no-preference' });
    await ctx.route(/formspree|goatcounter/, (r) => r.abort());
    for (const [name, p] of pages) {
      const page = await ctx.newPage();
      if (at) await page.clock.setFixedTime(new Date(at));
      await page.goto(base + p, { waitUntil: 'load' });
      if (text !== 100) await page.evaluate((t) => { document.documentElement.style.fontSize = t + '%'; }, text);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1200);
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      const vh = ctxOpts.viewport.height;
      const pas = Math.round(vh * 0.86);
      let i = 0;
      for (let y = 0; y < h && i < max; y += pas, i++) {
        await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
        await page.waitForTimeout(i ? 650 : 300);
        await page.screenshot({ path: path.join(out, `${nom}-${name}-${String(i).padStart(2, '0')}.png`) });
        if (y + vh >= h) { i++; break; }
      }
      console.log(nom, name, 'height', h, 'shots', i);
      await page.close();
    }
    await ctx.close();
  }
  await b.close();
})();

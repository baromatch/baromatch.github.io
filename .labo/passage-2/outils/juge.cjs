// Same views of the same pages on several sites, one after the other, gently. node juge.cjs out site=url [site=url…] -- page=path[:screens] …
const { chromium, devices } = require('playwright'); const fs = require('fs'); const path = require('path');
const a = process.argv.slice(2); const out = a[0]; const c = a.indexOf('--');
const sites = a.slice(1, c).map((x) => x.split(/=(.*)/s)); const pages = a.slice(c + 1).map((x) => { const [n, r] = x.split(/=(.*)/s); const [p, k] = r.split('@'); return [n, p, Number(k || 3)]; });
(async () => {
  const b = await chromium.launch();
  for (const [f, o] of [['tel', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent }], ['ordi', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }]]) {
    for (const [s, base] of sites) {
      fs.mkdirSync(path.join(out, s), { recursive: true });
      const ctx = await b.newContext({ ...o, locale: 'fr-FR', timezoneId: 'Europe/Paris' }); await ctx.route(/formspree|goatcounter/, (r) => r.abort());
      for (const [n, p, k] of pages) {
        if (fs.existsSync(path.join(out, s, `${n}-${f}-1.jpg`)) && !process.env.ENCORE) continue;
        const pg = await ctx.newPage();
        try {
          await pg.goto(base + p, { waitUntil: 'load', timeout: 45000 }); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(2600);
          const h = await pg.evaluate(() => document.documentElement.scrollHeight); const vh = o.viewport.height; const nb = f === 'tel' ? k : Math.max(1, k - 1);
          for (let i = 0; i < nb; i += 1) {
            const y = Math.round(i * vh * 0.86); if (i && y > h - vh * 0.4) break;
            await pg.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y); await pg.waitForTimeout(i ? 900 : 200);
            await pg.screenshot({ path: path.join(out, s, `${n}-${f}-${i + 1}.jpg`), type: 'jpeg', quality: 84 });
          }
          console.log(s, f, n, h);
        } catch (e) { console.log(s, f, n, 'ERREUR', e.message.split('\n')[0]); }
        await pg.close();
      }
      await ctx.close();
    }
  }
  await b.close();
})();

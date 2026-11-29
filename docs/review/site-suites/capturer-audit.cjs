// Audit captures: every page sliced viewport by viewport, phone 390x844 and desktop 1440x900 (DPR 1, for reviewers),
// plus 200 % text (first 3 slices) and Reduce Motion (first 2 slices) at 390, and the first phone screen blurred 12 px.
// Usage, from the repository root: node <this file> <site address> <output folder outside the repository>
const { chromium } = require('playwright');
const fs = require('fs');
const [,, BASE, OUT] = process.argv;
fs.mkdirSync(OUT, { recursive: true });
const PAGES = {
  accueil: '/',
  bars: '/pour-les-bars.html',
  'a-propos': '/a-propos.html',
  presse: '/presse.html',
  boutique: '/boutique.html',
  testeurs: '/testeurs-android.html',
  supprimer: '/supprimer-mon-compte.html',
  mentions: '/mentions-legales.html',
  cgu: '/cgu.html',
  confidentialite: '/confidentialite.html',
  'comment-on-choisit': '/comment-on-choisit-les-bars.html',
  guide: '/trouver-un-bar-qui-diffuse-le-match.html',
  introuvable: '/cette-page-n-existe-pas',
  'ce-soir': '/ce-soir/',
  semaine: '/matchs/',
  match: '/matchs/arsenal-man-city-2026-11-29/',
  club: '/matchs/club/psg/',
  competition: '/matchs/competition/ligue-1/',
  ville: '/regarder-le-match/paris/',
  villes: '/regarder-le-match/',
  agenda: '/agenda/',
  affiche: '/matchs/affiche/',
  en: '/en/',
  'en-for-bars': '/en/for-bars/',
  'en-match': '/en/matches/arsenal-man-city-2026-11-29/',
};
const IMAGE = { type: 'jpeg', quality: 80 };
const bloquer = (ctx) => ctx.route(/formspree|goatcounter|api\.baromatch|baromatch\.fr\/api/, (r) => r.abort());
const charger = async (page, url, texte200 = false) => {
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate((t) => { if (t) document.documentElement.style.fontSize = '200%'; return document.fonts.ready; }, texte200);
  await page.waitForTimeout(600);
};
const tranches = async (page, prefixe, max) => {
  const hauteur = await page.evaluate(() => document.documentElement.scrollHeight);
  const ecran = page.viewportSize().height;
  const n = Math.min(max, Math.ceil(hauteur / ecran));
  for (let i = 0; i < n; i += 1) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), i * ecran);
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${prefixe}-${String(i + 1).padStart(2, '0')}.jpg`, ...IMAGE });
  }
  return { hauteur, tranches: n };
};
const flou = async (ctx, image, chemin) => {
  const f = await ctx.newPage();
  await f.setContent(`<body style="margin:0;overflow:hidden"><img src="data:image/jpeg;base64,${image.toString('base64')}" style="display:block;width:100vw;filter:blur(12px)"></body>`);
  await f.waitForTimeout(300); await f.screenshot({ path: chemin, ...IMAGE }); await f.close();
};
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const index = {};
  const telephone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' };
  const ordinateur = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'fr-FR', timezoneId: 'Europe/Paris' };
  for (const [nom, opts, max] of [['390', telephone, 16], ['1440', ordinateur, 8]]) {
    const ctx = await b.newContext(opts); await bloquer(ctx);
    const page = await ctx.newPage();
    for (const [p, chemin] of Object.entries(PAGES)) {
      await charger(page, BASE + chemin);
      const r = await tranches(page, `${OUT}/${p}-${nom}`, max);
      index[`${p}-${nom}`] = r;
      if (nom === '390') {
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(300);
        const haut = await page.screenshot(IMAGE);
        await flou(ctx, haut, `${OUT}/${p}-390-flou.jpg`);
      }
    }
    await ctx.close();
  }
  const ctx = await b.newContext(telephone); await bloquer(ctx);
  const page = await ctx.newPage();
  const rctx = await b.newContext({ ...telephone, reducedMotion: 'reduce' }); await bloquer(rctx);
  const rp = await rctx.newPage();
  for (const [p, chemin] of Object.entries(PAGES)) {
    await charger(page, BASE + chemin, true);
    await tranches(page, `${OUT}/${p}-390-texte200`, 3);
    if (['accueil', 'bars', 'presse', 'a-propos', 'match', 'en-for-bars'].includes(p)) {
      await charger(rp, BASE + chemin);
      await tranches(rp, `${OUT}/${p}-390-reduit`, 3);
    }
  }
  fs.writeFileSync(`${OUT}/index.json`, JSON.stringify({ base: BASE, pages: PAGES, tranches: index }, null, 2));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

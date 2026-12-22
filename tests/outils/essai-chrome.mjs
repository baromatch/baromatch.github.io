// Temporaire (22 décembre 2026) : ce que voit le Chromium de GitHub là où un contrôle rouge ne se reproduit pas ailleurs.
// Ce fichier s'en va avec .github/workflows/mesures-du-passage.yml, avant la fusion.
import { chromium } from '@playwright/test';
import { CHROMIUM } from './environnement.mjs';
import { demarrerServeur } from './serveur.mjs';

const serveur = await demarrerServeur(4987);
const navigateur = await chromium.launch({ executablePath: CHROMIUM });
console.log('NAVIGATEUR', navigateur.version());

// 1. Ce qui se demande avant « load », page par page.
for (const chemin of ['/', '/pour-les-bars.html', '/en/for-bars/', '/boutique.html', '/a-propos.html', '/presse.html']) {
  const contexte = await navigateur.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
  const onglet = await contexte.newPage();
  const lignes = [];
  onglet.on('requestfinished', (r) => lignes.push((async () => ({ a: new URL(r.url()).pathname, o: (await (await r.response())?.body().catch(() => null))?.length ?? 0, t: r.timing().startTime }))()));
  await onglet.goto(serveur.adresse + chemin, { waitUntil: 'load' });
  await onglet.waitForLoadState('networkidle');
  const fin = await onglet.evaluate(() => performance.timeOrigin + performance.getEntriesByType('navigation')[0].loadEventStart);
  console.log('DEMANDES', chemin, (await Promise.all(lignes)).map((l) => `${l.a.split('/').pop() || '/'} ${Math.round(l.o / 1024)}${l.t >= fin ? ' (après)' : ''}`).join(' | '));
  await contexte.close();
}

// 2. La pièce de Paris touchée du doigt, image après image.
{
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  const onglet = await contexte.newPage();
  onglet.on('console', (m) => console.log('PAGE', m.text()));
  await onglet.goto(`${serveur.adresse}/regarder-le-match/paris/`);
  await onglet.evaluate(() => document.fonts.ready);
  await onglet.route('**/regarder-le-match/paris/13e/', async (route) => { await new Promise((s) => { setTimeout(s, 900); }); await route.continue(); });
  const b = await onglet.locator('.ville__pieces a[href$="/13e/"] .leve text').boundingBox();
  await onglet.evaluate(async () => {
    const vague = document.getAnimations().filter((a) => a.timeline === document.timeline);
    for (const a of vague) { a.pause(); a.currentTime = 300; }
    await Promise.all(vague.map((a) => a.ready));
    const lien = document.querySelector('.ville__pieces a[href$="/13e/"]');
    const t0 = performance.now(); let avant = ''; let images = 0;
    const noter = (quoi) => {
      images += 1;
      const s = getComputedStyle(lien.querySelector('.leve')); const c = getComputedStyle(lien.querySelector('.corps'));
      const etat = [lien.matches(':hover') && 'hover', lien.matches(':active') && 'active', lien.matches(':focus') && 'focus', lien.matches(':focus-visible') && 'focus-visible', document.activeElement?.tagName, `anim ${s.animationName}/${c.animationName}`, `transform ${s.transform.slice(0, 40)}`, `corps ${c.opacity}`].filter(Boolean).join(', ');
      if (etat !== avant || quoi !== 'image') { console.log(`${Math.round(performance.now() - t0)} ms, image ${images}, ${quoi} : ${etat}`); avant = etat; }
      if (quoi === 'image') requestAnimationFrame(() => noter('image'));
    };
    for (const e of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'mouseover', 'mousedown', 'focusin', 'click', 'pagehide', 'visibilitychange']) addEventListener(e, () => noter(e), { capture: true, passive: true });
    noter('image');
  });
  await onglet.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await onglet.waitForURL('**/13e/').catch((e) => console.log('PAS OUVERTE', e.message));
  console.log('ARRIVÉE', onglet.url());
  await contexte.close();
}
await navigateur.close();
await serveur.arreter();

// A 20-second visit on a phone, for the owner. BASE: the integrated site.
const BASE = process.env.BASE || 'http://127.0.0.1:4460';
export default async (f) => {
  const { images, defiler, aller, filmer, appuyer, boite, evaluer, ecrire, attendreLaPage } = f;
  // 1. The home: « Ici. », the match's coaster lands on the brand's.
  filmer(false); await aller(`${BASE}/`, { avant: 0.05 }); filmer(true); await images(2.1);
  // 2. The gesture: hold the button, your bar rises in amber (the tool's own touches only reach the page when they end: the same events, sent from inside).
  filmer(false); await defiler(1200, 0.4); await images(1.2);
  await defiler(await evaluer(`(() => { const r = document.querySelector('[data-tenir]').getBoundingClientRect(); return r.top + scrollY - innerHeight * 0.55; })()`), 0.8); await images(0.8); filmer(true); await images(0.3);
  await evaluer(`document.querySelector('[data-tenir]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))`); await images(1.55);
  await evaluer(`document.querySelector('[data-tenir]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }))`); await images(0.8);
  // 3. 21:00: the lit city becomes the bar.
  filmer(false); const fin = await evaluer(`(() => { const r = document.querySelector('.chapitre--envoi').getBoundingClientRect(); return r.bottom + scrollY - innerHeight * 1.02; })()`); await defiler(fin - 900, 0.8); await images(0.3); filmer(true); await defiler(fin, 1.7); await images(0.7);
  // 4. A match is a poster.
  filmer(false); await aller(`${BASE}/matchs/lens-psg-2027-01-03/`, { avant: 0.05 }); filmer(true); await images(1.6);
  // 5. A matchday is a wall of posters.
  filmer(false); await aller(`${BASE}/matchs/competition/ligue-1/`, { avant: 0.5 }); filmer(true); await images(0.5); await defiler(1080, 1.4); await images(0.4);
  // 6. Paris, touched.
  filmer(false); await aller(`${BASE}/regarder-le-match/paris/`, { avant: 0.05 }); filmer(true); await images(1.5);
  const p = await boite('.ville__pieces a[href$="/11e/"] .leve text'); if (p) await appuyer(p.x, p.y, 0.25); await attendreLaPage(2); await images(1.1);
  // 7. About: the door opens with the scroll.
  filmer(false); await aller(`${BASE}/a-propos.html`, { avant: 0.7 }); filmer(true); await images(0.3); await defiler(1150, 2.4); await images(0.4);
  // 8. The bar owner types a name: it is written on the sign.
  filmer(false); await aller(`${BASE}/pour-les-bars.html`, { avant: 0.6 }); await evaluer(`document.getElementById('demande-bar').scrollIntoView({ block: 'center', behavior: 'instant' })`); await images(1.2);
  await evaluer(`document.getElementById('demande-bar').focus({ preventScroll: true })`); await images(0.3); filmer(true); await images(0.3); await ecrire('La Lucarne', 0.12); await images(1.3);
};

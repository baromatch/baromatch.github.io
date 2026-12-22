// Le premier écran de l’accueil au téléphone (réécrit le 22 décembre 2026 : une ligne vraie à la place du tableau, les affiches de la
// semaine montées dans l’écran). À 390 × 844, texte à 100 % : la question du jour du match, l’unique bouton ambre « Me
// prévenir », jamais un second, la ligne du match (son lien, ce qu’il en est des bars, la porte du bar), et les affiches de la
// semaine, leurs heures entières ; rien n’est fixe à l’arrivée. À toutes les hauteurs, une heure n’est jamais coupée après sa
// première ligne (« 13 » pour « 13 h 30 »). À 200 %, aucun mot coupé.
// Chaque promesse est vérifiée sur des accueils fixes (tests/outils/accueils-fixes.mjs), jamais sur la dernière semaine du robot,
// qui change à chaque passage.
import { test, expect } from '@playwright/test';
import { jourDeLAccueil } from './outils/horloge.mjs';
import { CAS, servirLAccueil } from './outils/accueils-fixes.mjs';
import { readFileSync } from 'node:fs';
import { couperLAPI } from './outils/invitation.mjs';
import { attendreLaPageFinie } from './outils/attente.mjs';

const ouvrir = async (onglet, cas, largeur, hauteur, texte = 100) => {
  await couperLAPI(onglet);
  await onglet.emulateMedia({ reducedMotion: 'reduce' });
  await onglet.setViewportSize({ width: largeur, height: hauteur });
  await servirLAccueil(onglet, cas.page);
  await onglet.clock.setFixedTime(new Date(cas.maintenant));
  await onglet.goto('/');
  await attendreLaPageFinie(onglet);
  if (texte !== 100) await onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, texte);
  await onglet.evaluate(() => document.fonts.ready);
};

for (const cas of CAS) {
  test.describe(cas.nom, () => {
    test.beforeAll(async () => { cas.page = await cas.html(); });

  test('à 390 × 844, texte à 100 % : la question suit le match, le bouton ambre « Me prévenir » est seul, la ligne du match et les heures des affiches sont entières dans l’écran, rien n’est fixe', async ({ page: onglet }) => {
    await ouvrir(onglet, cas, 390, 844);
    const lu = await onglet.evaluate(() => {
      const boite = (e) => { const r = e.getBoundingClientRect(); return { haut: r.top, bas: r.bottom }; };
      const dit = (s) => document.querySelector(s).textContent.replace(/\s+/g, ' ').trim();
      const bouton = document.querySelector('.ici__action .bouton');
      const ambres = [...document.querySelectorAll('a, button')].filter((e) => getComputedStyle(e).backgroundColor === 'rgb(255, 177, 61)' && e.getClientRects().length > 0 && e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0).map((e) => e.textContent.trim());
      const fixes = [...document.querySelectorAll('body *')].filter((e) => getComputedStyle(e).position === 'fixed' && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0 && e.getBoundingClientRect().height > 0 && Number(getComputedStyle(e).opacity) > 0 && e.getBoundingClientRect().top < innerHeight).map((e) => e.className);
      return {
        ecran: innerHeight, bouton: boite(bouton), ambres, fixes, titre: boite(document.querySelector('.ici__titre')), question: dit('.ici__question'), quand: dit('[data-quand]'),
        match: boite(document.querySelector('.ligne__match')), bars: boite(document.querySelector('.ligne__bars')), barsTexte: dit('.ligne__bars'),
        porte: boite(document.querySelector('.ici__action a[href="/pour-les-bars.html#proposer"]')), semaine: boite(document.querySelector('[data-tableau] .sept')),
        affiches: [...document.querySelectorAll('[data-tableau] .affiche .tirage')].filter((a) => a.getClientRects().length > 0).map(boite), heures: [...document.querySelectorAll('[data-tableau] .affiche .heure')].filter((a) => a.getClientRects().length > 0).map(boite),
        pageDefile: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    });
    expect(lu.bouton.bas, `le bas du bouton (${Math.round(lu.bouton.bas)} px) dans l’écran de ${lu.ecran} px`).toBeLessThanOrEqual(lu.ecran);
    expect(lu.bouton.haut, 'le haut du bouton dans l’écran').toBeLessThan(lu.ecran);
    expect(lu.ambres, 'un seul bouton ambre dans l’écran').toEqual(['Me prévenir']);
    expect(lu.fixes, 'rien de fixe à l’arrivée').toEqual([]);
    expect(lu.titre.haut).toBeLessThan(lu.ecran);
    expect([lu.question, lu.quand, lu.barsTexte]).toEqual([cas.question, cas.quand, cas.bars]);
    // La porte du bar, à côté du bouton : 44 px sous le doigt, dans l’écran, 17 px.
    expect(lu.porte.bas - lu.porte.haut).toBeGreaterThanOrEqual(44);
    expect(lu.porte.haut, 'la porte du bar, dans l’écran').toBeLessThan(lu.ecran);
    for (const b of [lu.match, lu.bars]) expect(b.bas, 'la ligne vraie du match et des bars est dans le premier écran').toBeLessThan(lu.ecran);
    // Les deux premières affiches : leur heure entière, ses deux lignes, dans le premier écran ; la ligne vers tous les matchs
    // les suit, à moins d’un écran et demi. (Une semaine sans autre match : cette ligne est elle-même dans le premier écran.)
    if (lu.affiches.length) {
      for (const h of lu.heures.slice(0, 2)) expect(h.bas, 'l’heure des premières affiches').toBeLessThanOrEqual(lu.ecran);
      expect(lu.semaine.haut, 'la ligne de la semaine, sous les affiches').toBeGreaterThanOrEqual(Math.max(...lu.affiches.map((a) => a.bas)));
      expect(lu.semaine.bas, 'et à moins d’un écran et demi du haut').toBeLessThanOrEqual(1.5 * lu.ecran);
    } else expect(lu.semaine.bas, 'la ligne de la semaine, vers tous les matchs, dans le premier écran').toBeLessThanOrEqual(lu.ecran);
    expect(lu.pageDefile).toBe(false);
  });

  test('sans script : le match, son jour en toutes lettres et sa page, dans le même premier écran', async ({ browser }) => {
    const contexte = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 }, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
    await servirLAccueil(contexte, cas.page);
    const onglet = await contexte.newPage();
    await onglet.goto('/');
    const lu = await onglet.evaluate(() => {
      const a = document.querySelector('[data-tableau] a.match');
      return { ligne: a.textContent.replace(/\s+/g, ' ').trim(), lien: a.getAttribute('href'), bas: document.querySelector('.ligne').getBoundingClientRect().bottom, bouton: document.querySelector('.ici__action .bouton').getBoundingClientRect().bottom, ecran: innerHeight };
    });
    expect(lu.ligne).toMatch(/^\S.* – \S.* · \d\d:\d\d, (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d{1,2}(er)? [a-zéû]+$/);
    expect(lu.lien).toMatch(/^\/matchs\/[a-z0-9-]+-\d{4}-\d\d-\d\d\/$/);
    expect(lu.bouton, 'le bouton dans le premier écran, sans script').toBeLessThanOrEqual(lu.ecran);
    expect(lu.bas, 'la ligne aussi').toBeLessThanOrEqual(lu.ecran);
    await contexte.close();
  });

  test('à 1440 × 900 : la ligne du match à côté de « Ici. », six affiches, leurs heures entières, dans le premier écran', async ({ page: onglet }) => {
    await ouvrir(onglet, cas, 1440, 900);
    const lu = await onglet.evaluate(() => ({
      ligne: document.querySelector('.ligne').getBoundingClientRect().bottom, gauche: document.querySelector('.ligne').getBoundingClientRect().left, ici: document.querySelector('.ici__reponse').getBoundingClientRect().right,
      heures: [...document.querySelectorAll('.affiche .heure')].filter((h) => h.getClientRects().length > 0).map((h) => h.getBoundingClientRect().bottom),
      semaine: document.querySelector('[data-tableau] .sept').getClientRects().length > 0,
    }));
    expect(lu.ligne).toBeLessThanOrEqual(900);
    expect(lu.gauche).toBeGreaterThan(lu.ici);
    expect(lu.heures).toHaveLength(6);
    for (const h of lu.heures) expect(h).toBeLessThanOrEqual(900);
    expect(lu.semaine, 'la ligne de la semaine, à l’ordinateur').toBe(true);
  });

  test('à 390 × 844, texte à 200 % : aucun mot coupé dans le tableau et la liste d’attente', async ({ page: onglet }) => {
    await ouvrir(onglet, cas, 390, 844, 200);
    const coupes = await onglet.evaluate(() => {
      const coupes = [];
      for (const racine of document.querySelectorAll('[data-tableau], #attente, .ici')) {
        const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
        for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
          if (!n.parentElement || n.parentElement.closest('.visuellement-cache, [aria-hidden="true"]') || n.parentElement.getClientRects().length === 0) continue;
          for (const mot of n.data.matchAll(/\S+/g)) {
            const plage = document.createRange();
            plage.setStart(n, mot.index);
            plage.setEnd(n, mot.index + mot[0].length);
            if (new Set([...plage.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size > 1) coupes.push(mot[0]);
          }
        }
      }
      return coupes;
    });
    expect(coupes).toEqual([]);
  });
  });
}

// Une heure coupée se lit de travers : « 13 » entier, « 30 » sous le bord de l’écran. À chaque hauteur de téléphone, les affiches
// montrent leur heure entière, ou s’arrêtent avant sa première ligne ; et le bouton ambre est toujours entier.
test('de 600 à 960 px de haut : l’heure d’une affiche est entière dans le premier écran, ou n’y paraît pas ; le bouton ambre y est entier', async ({ page: onglet }) => {
  test.slow(); // trois largeurs, trente et une hauteurs chacune
  CAS[0].page = await CAS[0].html();
  const fautes = [];
  for (const largeur of [360, 390, 430]) {
    await ouvrir(onglet, CAS[0], largeur, 844);
    for (let hauteur = 600; hauteur <= 960; hauteur += 12) {
      await onglet.setViewportSize({ width: largeur, height: hauteur });
      const { haut, bas, bouton } = await onglet.evaluate(() => { const r = document.querySelector('.affiche .heure').getBoundingClientRect(); return { haut: r.top, bas: r.bottom, bouton: document.querySelector('.ici__action .bouton').getBoundingClientRect().bottom }; });
      if (haut + (bas - haut) * 0.12 < hauteur && bas > hauteur) fautes.push(`${largeur} × ${hauteur} : ${Math.round(((hauteur - haut) / (bas - haut)) * 100)} % de l’heure`);
      if (bouton > hauteur) fautes.push(`${largeur} × ${hauteur} : le bouton`);
    }
  }
  expect(fautes).toEqual([]);
});

test('l’horloge des tests trouve le jour de l’accueil du dépôt, et s’arrête sans lui', () => {
  const accueil = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  expect(jourDeLAccueil(accueil)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(() => jourDeLAccueil('<main><p>Aucune semaine</p></main>')).toThrow(/aucun jour/);
  // Le repère de l’ancien accueil (data-aujourdhui) ne suffit plus : un test ne doit pas redevenir muet sans le dire.
  expect(() => jourDeLAccueil('<div data-aujourdhui="2020-01-01"></div>')).toThrow(/aucun jour/);
});

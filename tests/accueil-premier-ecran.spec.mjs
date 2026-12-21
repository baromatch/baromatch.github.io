// Le premier écran de l’accueil au téléphone : à 390 ×
// 844, texte à 100 %, le premier écran montre le match (le titre et le premier match du tableau), la ligne vraie des bars,
// ce soir (l’heure) et l’unique bouton ambre « Me prévenir », jamais un second ; rien n’est fixe à l’arrivée. Le tableau
// garde ses autres matchs dans la page (sans script comme avec) et les rend par un lien (« Tous les matchs de ce soir ») ;
// à l’ordinateur, il montre tout. À 200 %, le bouton et le tableau tiennent sans mot coupé.
// Chaque promesse est vérifiée sur des accueils fixes (tests/outils/accueils-fixes.mjs : trois matchs ce soir, un seul match un
// autre jour, la semaine du 16 décembre), jamais sur la dernière semaine du robot, qui change à chaque passage.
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

  test('à 390 × 844, texte à 100 % : le bouton ambre « Me prévenir » est dans le premier écran, seul, et rien n’est fixe', async ({ page: onglet }) => {
    await ouvrir(onglet, cas, 390, 844);
    const lu = await onglet.evaluate(() => {
      const boite = (e) => { const r = e.getBoundingClientRect(); return { haut: r.top, bas: r.bottom }; };
      const bouton = document.querySelector('.ici__action .bouton');
      const ambres = [...document.querySelectorAll('a, button')].filter((e) => getComputedStyle(e).backgroundColor === 'rgb(255, 177, 61)' && e.getClientRects().length > 0 && e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0).map((e) => e.textContent.trim());
      const fixes = [...document.querySelectorAll('body *')].filter((e) => getComputedStyle(e).position === 'fixed' && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0 && e.getBoundingClientRect().height > 0 && Number(getComputedStyle(e).opacity) > 0 && e.getBoundingClientRect().top < innerHeight).map((e) => e.className);
      const rangees = [...document.querySelectorAll('[data-tableau] .rangees > li')].map((li) => li.getClientRects().length > 0);
      const bars = document.querySelector('.tableau__note');
      return {
        ecran: innerHeight, bouton: boite(bouton), ambres, fixes, rangees,
        titre: boite(document.querySelector('.ici__titre')), semaine: boite(document.querySelector('[data-tableau] .sept')), affiches: [...document.querySelectorAll('[data-tableau] .affiche .belle')].filter((a) => a.getClientRects().length > 0).map(boite), heure: boite(document.querySelector('.tableau__heure')),
        bars: boite(bars), barsTexte: bars.textContent.trim(),
        lien: (() => { const a = document.querySelector('.soir__suite--telephone a'); return a ? { texte: a.textContent.trim(), href: a.getAttribute('href'), affiche: a.getClientRects().length > 0 } : null; })(),
        pageDefile: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    });
    expect(lu.bouton.bas, `le bas du bouton (${Math.round(lu.bouton.bas)} px) dans l’écran de ${lu.ecran} px`).toBeLessThanOrEqual(lu.ecran);
    expect(lu.bouton.haut, 'le haut du bouton dans l’écran').toBeLessThan(lu.ecran);
    expect(lu.ambres, 'un seul bouton ambre dans l’écran').toEqual(['Me prévenir']);
    expect(lu.fixes, 'rien de fixe à l’arrivée').toEqual([]);
    expect(lu.titre.haut).toBeLessThan(lu.ecran);
    expect(lu.heure.bas, 'l’heure du match est dans le premier écran').toBeLessThan(lu.ecran);
    expect(lu.bars.bas, 'la ligne vraie des bars est dans le premier écran').toBeLessThan(lu.ecran);
    expect(lu.barsTexte).toMatch(/bar/);
    expect(lu.rangees, 'au téléphone, les deux premiers matchs se voient, les autres sont dans la page').toEqual(cas.rangeesAuTelephone);
    // Le lien vers tous les matchs de ce soir reste dans la page (sans script, à l’ordinateur) ; au téléphone, l’accueil de
    // nuit le laisse à la ligne de la semaine, qui mène à tous les matchs. Depuis le 22 décembre 2026, la semaine se montre en
    // affiches : le haut des deux premières (leurs couleurs, 24 px au moins) se voit dans le premier écran, c’est ce qui fait
    // descendre, et la ligne vers tous les matchs les suit, à moins d’un écran et demi. Une semaine sans autre match (ou un
    // bloc écrit avant les affiches) : la ligne elle-même est dans le premier écran, comme avant.
    expect(lu.lien, 'le lien vers tous les matchs de ce soir (aucun quand le tableau n’a qu’un match)').toEqual(cas.lien && { ...cas.lien, affiche: false });
    if (lu.affiches.length) {
      for (const a of lu.affiches.slice(0, 2)) expect(lu.ecran - a.haut, 'le haut des premières affiches dans le premier écran').toBeGreaterThanOrEqual(24);
      expect(lu.semaine.haut, 'la ligne de la semaine, sous les affiches').toBeGreaterThanOrEqual(Math.max(...lu.affiches.map((a) => a.bas)));
      expect(lu.semaine.bas, 'et à moins d’un écran et demi du haut').toBeLessThanOrEqual(1.5 * lu.ecran);
    } else expect(lu.semaine.bas, 'la ligne de la semaine, vers tous les matchs, dans le premier écran').toBeLessThanOrEqual(lu.ecran);
    expect(lu.pageDefile).toBe(false);
  });

  test(`sans script, le tableau garde ${cas.matchs === 1 ? 'son match' : `ses ${cas.matchs} matchs`} dans la page et le même premier écran`, async ({ browser }) => {
    const contexte = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 }, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
    await servirLAccueil(contexte, cas.page);
    const onglet = await contexte.newPage();
    await onglet.goto('/');
    const lu = await onglet.evaluate(() => ({
      lignes: document.querySelectorAll('[data-tableau] .rangees > li').length,
      bouton: document.querySelector('.ici__action .bouton').getBoundingClientRect().bottom,
      ecran: innerHeight,
    }));
    expect(lu.lignes, 'les rangées sont dans la page').toBeGreaterThanOrEqual(cas.lignesSansScript);
    expect(lu.bouton, 'le bouton dans le premier écran, sans script').toBeLessThanOrEqual(lu.ecran);
    await contexte.close();
  });

  test(`à 1440 × 900, tout le tableau se voit : ${cas.matchs === 1 ? 'le match' : `les ${cas.matchs} matchs`}, et pas le lien du téléphone`, async ({ page: onglet }) => {
    await ouvrir(onglet, cas, 1440, 900);
    const lu = await onglet.evaluate(() => ({
      rangees: [...document.querySelectorAll('[data-tableau] .rangees > li')].map((li) => li.getClientRects().length > 0),
      lienTelephone: [...document.querySelectorAll('.soir__suite--telephone')].some((p) => p.getClientRects().length > 0),
      semaine: document.querySelector('[data-tableau] .sept').getClientRects().length > 0,
    }));
    expect(lu.rangees, `les ${cas.matchs} matchs du tableau`).toHaveLength(Math.min(cas.matchs, 3));
    expect(lu.rangees.every(Boolean)).toBe(true);
    expect(lu.lienTelephone).toBe(false);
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

test('l’horloge des tests trouve le jour de l’accueil du dépôt, et s’arrête sans lui', () => {
  const accueil = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  expect(jourDeLAccueil(accueil)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(() => jourDeLAccueil('<main><p>Aucune semaine</p></main>')).toThrow(/aucun jour/);
  // Le repère de l’ancien accueil (data-aujourdhui) ne suffit plus : un test ne doit pas redevenir muet sans le dire.
  expect(() => jourDeLAccueil('<div data-aujourdhui="2020-01-01"></div>')).toThrow(/aucun jour/);
});

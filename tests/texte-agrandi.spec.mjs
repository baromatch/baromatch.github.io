// Le texte agrandi (WCAG 2.2, 1.4.4 et 1.4.10) : avec le texte à 200 % sur un écran de 320 ou 360 px, rien ne sort de
// l’écran sur aucune page et la page ne défile pas de côté (une adresse e-mail passe à la ligne au lieu de pousser le
// bord). Le lien « Aller au contenu » reste entièrement caché tant qu’il n’a pas le focus, à toutes les tailles de
// texte, et se voit en entier quand il l’a.
import { test, expect } from '@playwright/test';
import { PAGES } from './outils/pages.mjs';
import { attendreLaPageFinie } from './outils/attente.mjs';
import { auJourDeLAccueil } from './outils/horloge.mjs';
import { couperLAPI, simulerLInvitation } from './outils/invitation.mjs';
import { lireLesDebordements } from './outils/debordements.mjs';

// Le réglage du navigateur « taille du texte » : par le style de l’élément racine, comme dans tests/entete.spec.mjs.
const agrandir = (onglet, pourcent) => onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);

for (const page of PAGES) {
  for (const largeur of [320, 360]) {
    test(`${page.nom} à ${largeur} px, texte à 200 % : rien ne sort de l’écran, la page ne défile pas de côté`, async ({ page: onglet }) => {
      await couperLAPI(onglet);
      await onglet.emulateMedia({ reducedMotion: 'reduce' });
      await onglet.setViewportSize({ width: largeur, height: 700 });
      await onglet.goto(page.chemin);
      // Sur « Pour les bars », le formulaire et sa feuille arrivent après le premier écran : on mesure la page finie.
      await attendreLaPageFinie(onglet);
      await agrandir(onglet, 200);
      const lu = await lireLesDebordements(onglet);
      expect(lu.dehors).toEqual([]);
      expect(lu.defile, 'la page défile de côté').toBe(false);
    });
  }

  test(`${page.nom} : « Aller au contenu » reste caché sans le focus à 100, 150 et 200 %, et se voit en entier avec`, async ({ page: onglet }) => {
    await couperLAPI(onglet);
    await onglet.setViewportSize({ width: 360, height: 700 });
    await onglet.goto(page.chemin);
    const lien = onglet.locator('.lien-evitement');
    await expect(lien).toHaveCount(1);
    for (const pourcent of [100, 150, 200]) {
      await agrandir(onglet, pourcent);
      await onglet.evaluate(() => document.activeElement?.blur());
      const cache = await lien.evaluate((a) => a.getBoundingClientRect().bottom);
      expect(cache, `à ${pourcent} % sans le focus : bas du lien`).toBeLessThanOrEqual(0);
      await lien.focus();
      const vu = await lien.evaluate((a) => {
        const r = a.getBoundingClientRect();
        return { haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right };
      });
      expect(vu.haut, `à ${pourcent} % avec le focus : haut du lien`).toBeGreaterThanOrEqual(0);
      expect(vu.gauche).toBeGreaterThanOrEqual(0);
      expect(vu.droite).toBeLessThanOrEqual(360);
      expect(vu.bas).toBeLessThanOrEqual(700);
    }
  });
}

// La page d’une tablée avec l’invitation affichée (carte, « Tu n’as pas l’appli ? », l’appli) : la plus chargée.
for (const largeur of [320, 360]) {
  test(`tablée ouverte à ${largeur} px, texte à 200 % : rien ne sort de l’écran, la page ne défile pas de côté`, async ({ page: onglet }) => {
    await simulerLInvitation(onglet);
    await onglet.emulateMedia({ reducedMotion: 'reduce' });
    await onglet.setViewportSize({ width: largeur, height: 700 });
    await onglet.goto('/t/abcdefghjkmn');
    await expect(onglet.locator('#tablee-carte')).toBeVisible();
    await agrandir(onglet, 200);
    const lu = await lireLesDebordements(onglet);
    expect(lu.dehors).toEqual([]);
    expect(lu.defile, 'la page défile de côté').toBe(false);
  });
}

// L’étiquette « Démo » (la salle de « Pour les bars ») : à 200 %, son texte reste dans sa pastille (sinon une ligne claire
// sortirait sur le crème de la page : 1:1). L’accueil n’a plus de pastille : ses mentions « Exemple » et « Démo » sont du texte
// courant, que tests/accueil-semaine.spec.mjs garde dans l’écran à 200 %.
for (const chemin of ['/pour-les-bars.html']) {
  for (const largeur of [320, 1280]) {
    test(`${chemin} à ${largeur} px, texte à 200 % : le texte de chaque étiquette « Démo » reste dans sa pastille`, async ({ page: onglet }) => {
      await couperLAPI(onglet);
      await onglet.emulateMedia({ reducedMotion: 'reduce' });
      await onglet.setViewportSize({ width: largeur, height: 800 });
      await onglet.goto(chemin);
      await attendreLaPageFinie(onglet);
      await agrandir(onglet, 200);
      const lu = await onglet.evaluate(() => [...document.querySelectorAll('.etiquette-demo, .salle-soir__exemple')].filter((e) => e.checkVisibility()).map((e) => {
        const boite = e.getBoundingClientRect();
        const plage = document.createRange();
        plage.selectNodeContents(e);
        const lignes = [...plage.getClientRects()];
        const dehors = lignes.filter((l) => l.top < boite.top - 0.5 || l.bottom > boite.bottom + 0.5 || l.left < boite.left - 0.5 || l.right > boite.right + 0.5);
        return { lignes: lignes.length, dehors: dehors.map((l) => `${Math.round(l.top)}–${Math.round(l.bottom)} px pour ${Math.round(boite.top)}–${Math.round(boite.bottom)} px`) };
      }));
      expect(lu.length).toBeGreaterThan(0);
      expect(lu.flatMap((e) => e.dehors)).toEqual([]);
    });
  }
}

// Un titre très grand, texte à 200 % sur un petit écran : il passe à la ligne entre deux mots, jamais au milieu d’un
// mot (« Baromatc / h », qu’un titre de 72 px coupait à 320 px). Chaque mot de chaque titre h1 et h2 visible de
// l’accueil et de « Pour les bars » reste sur une seule ligne, du petit téléphone à l’ordinateur (« peut-être » se coupait
// au trait d’union à 390 et 1280 px).
for (const [nom, chemin] of [['l’accueil', '/'], ['« Pour les bars »', '/pour-les-bars.html']]) for (const largeur of [320, 360, 390, 768, 1280]) {
  test(`${nom} à ${largeur} px, texte à 200 % : aucun mot d’un titre h1 ou h2, ni des trois engagements en gras (« Sans engagement. »), n’est coupé sur deux lignes`, async ({ page: onglet }) => {
    await auJourDeLAccueil(onglet);
    await couperLAPI(onglet);
    await onglet.emulateMedia({ reducedMotion: 'reduce' });
    await onglet.setViewportSize({ width: largeur, height: 700 });
    await onglet.goto(chemin);
    // Sur « Pour les bars », le formulaire et sa feuille arrivent après le premier écran : on mesure la page finie.
    if (chemin !== '/') await attendreLaPageFinie(onglet);
    await onglet.evaluate(() => document.fonts.ready);
    await agrandir(onglet, 200);
    const lu = await onglet.evaluate(() => {
      const titres = [...document.querySelectorAll('h1, h2, .conditions__liste li.fort strong')].filter((t) => t.checkVisibility() && !t.closest('.visuellement-cache'));
      const coupes = [];
      for (const titre of titres) {
        const marcheur = document.createTreeWalker(titre, NodeFilter.SHOW_TEXT);
        for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
          // Les mots imprimés en arc sur un sous-bock (un dessin aria-hidden) suivent le bord du carton : ils ne passent
          // pas à la ligne. Tous les autres mots du titre se lisent.
          if (n.parentElement.closest('svg[aria-hidden="true"]')) continue;
          for (const mot of n.data.matchAll(/\S+/g)) {
            const plage = document.createRange();
            plage.setStart(n, mot.index);
            plage.setEnd(n, mot.index + mot[0].length);
            if (new Set([...plage.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size > 1) coupes.push(`${titre.id ? `#${titre.id}` : titre.tagName.toLowerCase()} : « ${mot[0]} »`);
          }
        }
      }
      return { titres: titres.length, coupes };
    });
    expect(lu.titres).toBeGreaterThan(5);
    expect(lu.coupes).toEqual([]);
  });
}

// Les huit conditions de « Pour les bars » (et de sa jumelle anglaise), à 768 px, texte à 200 % : la section est étroite en
// rem, les trois engagements en gras passent l’un sous l’autre, et les huit lignes commencent leur texte au même endroit
// (les cinq autres gardaient le retrait du tableau large, 6 px plus à droite).
for (const [nom, chemin] of [['« Pour les bars »', '/pour-les-bars.html'], ['« For bars »', '/en/for-bars/']]) {
  test(`${nom} à 768 px, texte à 200 % : les huit conditions commencent leur texte au même endroit`, async ({ page: onglet }) => {
    await onglet.emulateMedia({ reducedMotion: 'reduce' });
    await onglet.setViewportSize({ width: 768, height: 900 });
    await onglet.goto(chemin);
    // La feuille de la page (pour-les-bars.css) arrive après le premier écran, sur la page française comme sur l’anglaise.
    await onglet.waitForFunction(() => [...document.styleSheets].some((s) => (s.href ?? '').endsWith('/pour-les-bars.css') && s.cssRules.length > 0));
    await onglet.evaluate(() => document.fonts.ready);
    await agrandir(onglet, 200);
    const departs = await onglet.evaluate(() => [...document.querySelector('.conditions__liste').children].map((li) => {
      const zone = document.createRange();
      zone.selectNodeContents(li);
      return zone.getBoundingClientRect().left;
    }));
    expect(departs).toHaveLength(8);
    for (const depart of departs) expect(Math.abs(depart - departs[0]), `départs : ${departs.join(', ')}`).toBeLessThanOrEqual(0.5);
  });
}

// Le réglage des places de la salle, texte à 200 % sur un iPhone (393 px) : il passe sur deux lignes, et son fond arrondi
// reste un rectangle aux coins arrondis. Avec un rayon de 999px, il devenait un ovale dont le bord traversait le
// bouton « − » et le début de « places sur Baromatch ». Chaque bouton (un disque) est tout entier dans le fond, et chaque
// ligne de son texte commence dedans.
test('« Pour les bars » à 393 px, texte à 200 % : le réglage des places, sur deux lignes, garde ses boutons et son texte dans son fond', async ({ page: onglet }) => {
  await couperLAPI(onglet);
  await onglet.emulateMedia({ reducedMotion: 'reduce' });
  await onglet.setViewportSize({ width: 393, height: 659 });
  await onglet.goto('/pour-les-bars.html');
  await attendreLaPageFinie(onglet);
  await onglet.evaluate(() => document.fonts.ready);
  await agrandir(onglet, 200);
  const lu = await onglet.evaluate(() => {
    const pas = document.querySelector('.pas');
    const p = pas.getBoundingClientRect();
    const r = Math.min(parseFloat(getComputedStyle(pas).borderTopLeftRadius), p.width / 2, p.height / 2);
    // La distance d’un point au bord du fond arrondi, vers l’intérieur (négative dehors).
    const marge = (x, y) => {
      const cx = Math.min(Math.max(x, p.left + r), p.right - r);
      const cy = Math.min(Math.max(y, p.top + r), p.bottom - r);
      return r - Math.hypot(x - cx, y - cy);
    };
    const dehors = [];
    for (const bouton of pas.querySelectorAll('.pas__bouton')) {
      const b = bouton.getBoundingClientRect();
      if (marge(b.left + b.width / 2, b.top + b.height / 2) < b.width / 2 - 0.5) dehors.push(`le bouton « ${bouton.textContent} »`);
    }
    const plage = document.createRange();
    plage.selectNodeContents(pas.querySelector('.pas__nom'));
    for (const ligne of [...plage.getClientRects()].filter((l) => l.width > 0)) {
      if (marge(ligne.left, ligne.top + ligne.height / 2) < 0) dehors.push(`la ligne de texte à ${Math.round(ligne.top - p.top)} px`);
    }
    return { deuxLignes: p.height > 100, dehors };
  });
  expect(lu.deuxLignes, 'le réglage passe sur deux lignes').toBe(true);
  expect(lu.dehors).toEqual([]);
});

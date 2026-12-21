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

// Les pastilles de « Pour les bars » (« Exemple », « Écran de démonstration ») : à 200 %, leur texte y reste (sinon une ligne claire
// sortirait sur l’image). L’accueil n’a plus de pastille : ses mentions « Exemple » et « Démo » sont du texte
// courant, que tests/accueil-semaine.spec.mjs garde dans l’écran à 200 %.
for (const chemin of ['/pour-les-bars.html']) {
  for (const largeur of [320, 1280]) {
    test(`${chemin} à ${largeur} px, texte à 200 % : le texte de chaque étiquette « Exemple » ou « Écran de démonstration » reste dans sa pastille`, async ({ page: onglet }) => {
      await couperLAPI(onglet);
      await onglet.emulateMedia({ reducedMotion: 'reduce' });
      await onglet.setViewportSize({ width: largeur, height: 800 });
      await onglet.goto(chemin);
      await attendreLaPageFinie(onglet);
      await agrandir(onglet, 200);
      const lu = await onglet.evaluate(() => [...document.querySelectorAll('.veillee__exemple, .outil__demo')].filter((e) => e.checkVisibility()).map((e) => {
        const boite = e.getBoundingClientRect();
        const plage = document.createRange();
        plage.selectNodeContents(e);
        const lignes = [...plage.getClientRects()];
        const dehors = lignes.filter((l) => l.top < boite.top - 0.5 || l.bottom > boite.bottom + 0.5 || l.left < boite.left - 0.5 || l.right > boite.right + 0.5);
        return { lignes: lignes.length, dehors: dehors.map((l) => `${Math.round(l.top)}–${Math.round(l.bottom)} px pour ${Math.round(boite.top)}–${Math.round(boite.bottom)} px`) };
      }));
      expect(lu).toHaveLength(3);
      expect(lu.flatMap((e) => e.dehors)).toEqual([]);
    });
  }
}

// Un titre très grand, texte à 200 % sur un petit écran : il passe à la ligne entre deux mots, jamais au milieu d’un
// mot (« Baromatc / h », qu’un titre de 72 px coupait à 320 px). Chaque mot de chaque titre h1 et h2 visible de
// l’accueil et de « Pour les bars » reste sur une seule ligne, du petit téléphone à l’ordinateur (« peut-être » se coupait
// au trait d’union à 390 et 1280 px).
for (const [nom, chemin] of [['l’accueil', '/'], ['« Pour les bars »', '/pour-les-bars.html']]) for (const largeur of [320, 360, 390, 768, 1280]) {
  test(`${nom} à ${largeur} px, texte à 200 % : aucun mot d’un titre h1 ou h2, ni des conditions en grand (« Sans engagement. »), n’est coupé sur deux lignes`, async ({ page: onglet }) => {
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
      const titres = [...document.querySelectorAll('h1, h2, .conditions__liste h3')].filter((t) => t.checkVisibility() && !t.closest('.visuellement-cache'));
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

// Les conditions de « Pour les bars » (cinq grandes phrases réglées, six dans sa jumelle anglaise : 22 décembre 2026), à 768 px, texte
// à 200 % : la section est étroite en rem, elles passent l’une sous l’autre, et toutes commencent leur texte au même endroit.
for (const [nom, chemin, combien] of [['« Pour les bars »', '/pour-les-bars.html', 5], ['« For bars »', '/en/for-bars/', 6]]) {
  test(`${nom} à 768 px, texte à 200 % : les ${combien} conditions commencent leur texte au même endroit`, async ({ page: onglet }) => {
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
    expect(departs).toHaveLength(combien);
    for (const depart of departs) expect(Math.abs(depart - departs[0]), `départs : ${departs.join(', ')}`).toBeLessThanOrEqual(0.5);
  });
}

// Le réglage des places de la salle et sa lecture, texte à 200 % sur un petit téléphone et un iPhone (320, 393 px) : le réglage (deux disques
// et leur chiffre, sans fond depuis le 22 décembre 2026) et « Rejouer la soirée » passent l’un sous l’autre, entiers dans l’écran ; aucun ne
// touche l’autre, le nom reste sous son réglage, et chaque bouton garde 44 px.
for (const largeur of [320, 393]) test(`« Pour les bars » à ${largeur} px, texte à 200 % : le réglage des places et la lecture, l’un sous l’autre, entiers, sans se toucher`, async ({ page: onglet }) => {
  await couperLAPI(onglet);
  await onglet.emulateMedia({ reducedMotion: 'reduce' });
  await onglet.setViewportSize({ width: largeur, height: 659 });
  await onglet.goto('/pour-les-bars.html');
  await attendreLaPageFinie(onglet);
  await onglet.evaluate(() => document.fonts.ready);
  await agrandir(onglet, 200);
  const lu = await onglet.evaluate(() => {
    const boite = (e) => { const r = e.getBoundingClientRect(); return { gauche: r.left, haut: r.top, droite: r.right, bas: r.bottom, l: r.width, h: r.height }; };
    const plage = document.createRange();
    plage.selectNodeContents(document.querySelector('.pas__nom'));
    const [moins, plus] = [...document.querySelectorAll('.pas__bouton')].map(boite);
    return { moins, plus, valeur: boite(document.querySelector('.pas__valeur')), nom: boite(plage), jouer: boite(document.querySelector('.lecture__bouton')), texte: document.querySelector('.lecture__bouton').scrollWidth <= document.querySelector('.lecture__bouton').clientWidth };
  });
  for (const [quoi, b] of Object.entries(lu)) if (b.l) expect(b.gauche >= 0 && b.droite <= largeur, `${quoi} : entier dans l’écran (${b.gauche} à ${b.droite} px)`).toBe(true);
  for (const quoi of ['moins', 'plus', 'jouer']) expect(Math.min(lu[quoi].l, lu[quoi].h), `${quoi} : 44 px au moins`).toBeGreaterThanOrEqual(44);
  expect(lu.moins.droite, 'le chiffre entre ses deux boutons').toBeLessThanOrEqual(lu.valeur.gauche);
  expect(lu.valeur.droite).toBeLessThanOrEqual(lu.plus.gauche);
  expect(lu.nom.haut, 'le nom sous son réglage').toBeGreaterThanOrEqual(lu.plus.bas - 1);
  expect(lu.jouer.haut, 'la lecture dessous').toBeGreaterThanOrEqual(lu.nom.bas - 1);
  expect(lu.texte, 'le texte du bouton tient dedans').toBe(true);
});

// La page Presse, mesurée dans le navigateur, telle qu’elle est peinte (le reste de ce qu’elle dit : tests/presse.spec.mjs).
// Avant le 21 décembre 2026, ces mesures étaient dans tests/pages-du-jour.spec.mjs, avec À propos ; la page est passée sur la
// table, sous la lampe (carton.css) : son fond est une photo de bois, son texte se mesure donc au pixel.
// - Un seul bouton ambre, « Écrire pour la presse », et l’ambre nulle part ailleurs (le carton de couleur excepté).
// - Chaque mot à 4,5:1 au moins sur ce qui est peint derrière lui, le bois compris ; chaque bord et chaque contour à 3:1.
// - Le kit est la table des matières : chaque objet de la photo mène à sa partie, son lien est posé sur lui et fait 44 px.
// - Le premier écran d’un téléphone : le titre, le kit, le bouton ambre entier, l’adresse.
// - Texte agrandi, de 320 à 2 560 px : rien ne sort de l’écran, aucun mot coupé.
// - Rien ne bouge seul, rien ne saute, même quand la police arrive tard.
import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chargerLesImages } from './outils/attente.mjs';
import { racine } from './outils/environnement.mjs';
import { agrandir, decalageQuandLaPoliceArrive, deuxPolices, lireLaMiseEnPage, ouvrir, toucherLesLiens } from './outils/mesures-du-jour.mjs';
import { decrireLesPlusFaibles, lignesTropFaibles, mesurerAuPixel } from './outils/pixels-peints.mjs';

const PAGE = '/presse.html';
const AMBRE = 'rgb(255, 177, 61)';
const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();

// Où est chaque objet dans les deux photos du kit, en part de la photo (x, y, largeur, hauteur), relevé par le rendu.
const OBJETS = {
  'kit': { fiche: [4.95, 35.8, 38.89, 53.13], logos: [4.66, 8.28, 46.98, 26.7], ecrans: [53.89, 9.61, 19.12, 39.41], film: [75.45, 10.29, 19.53, 31.53], couleurs: [45.9, 36.35, 5.83, 28.39], texte: [55.62, 56.1, 32.92, 33.22] },
  'kit-large': { fiche: [6.96, 13.56, 30.29, 68.28], logos: [39.21, 11.7, 36.67, 34.22], ecrans: [77.92, 13.37, 14.95, 50.59], film: [62.19, 48.36, 13.1, 34.67], couleurs: [77.82, 71.38, 15.0, 11.26], texte: [39.59, 47.4, 21.04, 35.27] },
};
const PARTIES = ['#fiche', '#logos', '#ecrans', '#film', '#couleurs', '#texte'];

for (const largeur of [390, 1280]) {
  test(`à ${largeur} px : un seul bouton ambre, « Écrire pour la presse », et l’ambre nulle part ailleurs que sur son carton`, async ({ page }) => {
    await ouvrir(page, PAGE, largeur);
    const peint = await page.evaluate((ambre) => {
      const lu = { boutons: [], cartons: [], textes: [], bords: [] };
      for (const e of document.querySelectorAll('main, main *')) {
        if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('.visuellement-cache')) continue;
        const s = getComputedStyle(e);
        if (s.backgroundColor === ambre) (e.matches('.presse__disque') ? lu.cartons : lu.boutons).push([e.tagName, e.textContent.trim(), e.getAttribute('href')]);
        if (s.color === ambre && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) lu.textes.push(e.className);
        for (const cote of ['Top', 'Right', 'Bottom', 'Left']) if (parseFloat(s[`border${cote}Width`]) > 0 && s[`border${cote}Style`] !== 'none' && s[`border${cote}Color`] === ambre) lu.bords.push(e.className);
      }
      return lu;
    }, AMBRE);
    expect(peint).toEqual({ boutons: [['A', 'Écrire pour la presse', 'mailto:contact@baromatch.fr?subject=Presse%20%E2%80%93%20Baromatch']], cartons: [['SPAN', '', null]], textes: [], bords: [] });
  });

  test(`à ${largeur} px : chaque mot se lit à 4,5:1 au moins sur ce qui est peint derrière lui, le bois éclairé compris`, async ({ page }, infos) => {
    test.setTimeout(120_000);
    await ouvrir(page, PAGE, largeur);
    // Le temps de la mesure : le texte du film ouvert, le tour du sous-bock (un dessin, sous la phrase) retiré, et la tête de
    // feuille posée en haut de sa feuille (à l’ordinateur elle suit la page, et son filet noir passerait devant une ligne).
    await page.evaluate(() => {
      document.querySelector('#film-texte').open = true;
      document.querySelector('.presse__bock .encre').style.visibility = 'hidden';
      for (const tete of document.querySelectorAll('.feuille__tete')) tete.style.position = 'static';
    });
    await chargerLesImages(page);
    // Le titre passe exprès derrière les objets du kit : il a son test, plus bas. « Bricolage Grotesque », en très grand : la boîte
    // de ses lettres dépasse sa ligne et touche le filet du dessus, pas ses lettres.
    const mesures = await mesurerAuPixel(page, '.titre__h, .presse__specimen');
    expect(mesures.length).toBeGreaterThan(120);
    infos.annotations.push({ type: 'contraste peint', description: decrireLesPlusFaibles(mesures, 6) });
    expect(lignesTropFaibles(mesures)).toEqual([]);
  });
}

// Le titre est peint sur la table, et le kit posé par-dessus : ses objets ne cachent que le pied des lettres. Chaque ligne garde
// les trois quarts de ses lettres (de la tête des capitales à la ligne d’écriture), sur la nuit ou le bois sombre, à 4,5:1.
for (const [largeur, hauteur] of [[320, 568], [390, 844], [393, 659], [768, 1024], [1440, 900]]) {
  test(`à ${largeur} × ${hauteur} : le titre se lit en entier, le kit ne cache que le pied de sa dernière ligne`, async ({ page }) => {
    await ouvrir(page, PAGE, largeur, hauteur);
    const lu = await page.evaluate(() => {
      const kit = document.querySelector('.kit').getBoundingClientRect();
      // Le haut du premier objet, dans la photo montrée (8,28 % pour celle du téléphone, 11,7 % pour la large).
      const large = /kit-large/.test(document.querySelector('.kit__photo').currentSrc);
      const objets = kit.top + kit.height * (large ? 0.117 : 0.0828);
      return [...document.querySelectorAll('.titre__h > span')].map((mot) => {
        // Une capitale fait 0,7 em, posée sur la ligne d’écriture : le bas de la boîte de 0,8 em moins l’espace du dessous.
        const r = mot.getBoundingClientRect();
        const corps = parseFloat(getComputedStyle(mot).fontSize);
        const plage = document.createRange();
        plage.selectNodeContents(mot);
        const boite = plage.getBoundingClientRect();
        const ligne = (boite.top + boite.bottom) / 2 + corps * 0.34;
        return { mot: mot.textContent.trim(), cache: Math.round((Math.max(0, ligne - objets) / (corps * 0.7)) * 100) / 100, droite: r.right, largeur: innerWidth };
      });
    });
    expect(lu.map((m) => m.mot).join(' ')).toBe('Tout pour parler de Baromatch');
    for (const m of lu) {
      expect(m.cache, `« ${m.mot} » : la part cachée par le kit`).toBeLessThanOrEqual(0.25);
      expect(m.droite, m.mot).toBeLessThanOrEqual(m.largeur);
    }
  });
}

// Le kit est la table des matières de la page : chaque lien est posé sur son objet dans la photo montrée, couvre son objet, se
// touche sur 44 px au moins, et mène à sa partie. Le nom de l’objet se voit sous la souris et au clavier.
for (const [largeur, hauteur] of [[320, 568], [375, 548], [390, 844], [768, 1024], [844, 390], [1440, 900]]) {
  test(`à ${largeur} × ${hauteur} : chaque objet du kit mène à sa partie de la page, son lien est posé sur lui`, async ({ page }) => {
    await ouvrir(page, PAGE, largeur, hauteur);
    const lu = await page.evaluate((objets) => {
      const kit = document.querySelector('.kit');
      kit.scrollIntoView({ block: 'center' });
      const photo = kit.querySelector('.kit__photo');
      const cadre = photo.getBoundingClientRect();
      const nom = photo.currentSrc.match(/\/(kit(?:-large)?)\.\w+$/)[1];
      return { nom, forme: cadre.width / cadre.height, fichier: photo.naturalWidth / photo.naturalHeight, liens: [...kit.querySelectorAll('nav a')].map((a) => {
        const r = a.getBoundingClientRect();
        const ancre = a.getAttribute('href');
        const [x, y, l, h] = objets[nom][ancre.slice(1)];
        const objet = { gauche: cadre.left + (x / 100) * cadre.width, haut: cadre.top + (y / 100) * cadre.height, droite: cadre.left + ((x + l) / 100) * cadre.width, bas: cadre.top + ((y + h) / 100) * cadre.height };
        const commun = Math.max(0, Math.min(r.right, objet.droite) - Math.max(r.left, objet.gauche)) * Math.max(0, Math.min(r.bottom, objet.bas) - Math.max(r.top, objet.haut));
        const milieu = document.elementFromPoint((objet.gauche + objet.droite) / 2, (objet.haut + objet.bas) / 2);
        return { ancre, couvre: commun / ((objet.droite - objet.gauche) * (objet.bas - objet.haut)), touche: milieu?.closest('a') === a, largeur: r.width, hauteur: r.height };
      }) };
    }, OBJETS);
    // La photo n’est ni étirée, ni coupée.
    expect(Math.abs(lu.forme / lu.fichier - 1)).toBeLessThan(0.01);
    expect(lu.liens.map((l) => l.ancre)).toEqual(PARTIES);
    for (const lien of lu.liens) {
      expect(lien.couvre, `${lien.ancre} : la part de l’objet que son lien couvre`).toBeGreaterThan(0.9);
      expect(lien.touche, `${lien.ancre} : le milieu de l’objet`).toBe(true);
      expect(Math.min(lien.largeur, lien.hauteur), `${lien.ancre} : ${Math.round(lien.largeur)} × ${Math.round(lien.hauteur)} px`).toBeGreaterThanOrEqual(43.9);
    }
  });
}

test('au clavier, dans l’ordre de la page : chaque objet du kit dit son nom, puis « Écrire pour la presse », le partenariat, l’adresse', async ({ page }) => {
  await ouvrir(page, PAGE, 1440);
  const noms = [];
  for (let i = 0; i < 24 && noms.length < 9; i += 1) {
    await page.keyboard.press('Tab');
    const foyer = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e.closest('main')) return null;
      const nom = e.querySelector('span');
      return { texte: e.textContent.replace(/\s+/g, ' ').trim(), etiquette: nom ? getComputedStyle(nom).opacity : null };
    });
    if (foyer) noms.push(foyer);
  }
  expect(noms).toEqual([...['La fiche', 'Le logo', 'Les écrans', 'Le film', 'Les couleurs', 'Le texte'].map((texte) => ({ texte, etiquette: '1' })),
    ...['Écrire pour la presse', 'Écrire pour un partenariat', 'contact@baromatch.fr'].map((texte) => ({ texte, etiquette: null }))]);
  // L’ordre des liens est celui des parties, de haut en bas (« Partenariats » n’a pas d’objet sur la table).
  const hauts = await page.evaluate((ancres) => ancres.map((a) => document.querySelector(a).getBoundingClientRect().top), PARTIES);
  await page.setViewportSize({ width: 390, height: 844 });
  const auTelephone = await page.evaluate((ancres) => ancres.map((a) => document.querySelector(a).getBoundingClientRect().top), PARTIES);
  expect(auTelephone).toEqual([...auTelephone].sort((x, y) => x - y));
  expect(hauts).toHaveLength(6);
});

// Le contour du focus, à 3:1 sur le fond de l’élément qui le porte, et 44 px pour chaque action hors d’une phrase.
for (const largeur of [390, 1280]) {
  test(`à ${largeur} px : au clavier, chaque contour du focus fait 2 px et se voit à 3:1 ; chaque action se touche sur 44 px`, async ({ page }) => {
    await ouvrir(page, PAGE, largeur);
    const lireLArret = () => {
      const actif = document.activeElement;
      if (!actif || actif === document.body) return null;
      const lire = (css) => { const [r, v, b, a = 1] = css.match(/[\d.]+/g).map(Number); return { r, v, b, a }; };
      const lum = ({ r, v, b }) => [r, v, b].map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
      let fond = { r: 255, v: 255, b: 255 };
      for (let e = actif.parentElement; e; e = e.parentElement) { const f = lire(getComputedStyle(e).backgroundColor); if (f.a === 1) { fond = f; break; } }
      const s = getComputedStyle(actif);
      const [clair, sombre] = [lum(lire(s.outlineColor)), lum(fond)].sort((x, y) => y - x);
      return { quoi: `${actif.tagName} « ${actif.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)} »`, contour: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2, rapport: (clair + 0.05) / (sombre + 0.05) };
    };
    const arrets = [];
    for (let i = 0; i < 90; i += 1) {
      await page.keyboard.press('Tab');
      const arret = await page.evaluate(lireLArret);
      if (!arret) break;
      arrets.push(arret);
    }
    expect(arrets.length).toBeGreaterThan(35);
    expect(arrets.filter((a) => !a.contour).map((a) => a.quoi), 'un arrêt sans contour').toEqual([]);
    expect(arrets.filter((a) => a.rapport < 3).map((a) => `${a.quoi} : ${a.rapport.toFixed(2)}:1`)).toEqual([]);
    const petites = await page.evaluate(() => {
      const mots = (e) => e.textContent.replace(/[\s  ]+/g, ' ').trim();
      return [...document.querySelectorAll('main a[href], main button, main summary')].filter((e) => e.checkVisibility({ visibilityProperty: true })).filter((e) => {
        const r = e.getBoundingClientRect();
        const dansUnePhrase = getComputedStyle(e).display === 'inline' && mots(e.parentElement) !== mots(e);
        return !dansUnePhrase && Math.min(r.height, r.width) < 43.5;
      }).map((e) => `${mots(e).slice(0, 40)} : ${Math.round(e.getBoundingClientRect().width)} × ${Math.round(e.getBoundingClientRect().height)} px`);
    });
    expect(petites).toEqual([]);
  });
}

// Le premier écran d’un téléphone, mesuré : le kit, « Écrire pour la presse » entier ; et, dès 360 px de large, l’adresse. Au
// téléphone comme à l’ordinateur, un journaliste a de quoi écrire sans défiler.
for (const [largeur, hauteur, adresse] of [[320, 568, false], [360, 640, true], [375, 667, true], [390, 844, true], [393, 659, true], [430, 739, true], [768, 1024, true], [1280, 720, true], [1440, 900, true]]) {
  test(`à ${largeur} × ${hauteur} : le premier écran montre le kit et « Écrire pour la presse »${adresse ? ', et l’adresse à qui écrire' : ''}`, async ({ page }) => {
    await ouvrir(page, PAGE, largeur, hauteur);
    const bas = async (selecteur) => { const r = await page.locator(selecteur).first().boundingBox(); return r.y + r.height; };
    expect(await bas('.scene__bouton')).toBeLessThanOrEqual(hauteur);
    expect(await bas('.scene__autre')).toBeLessThanOrEqual(hauteur);
    if (adresse) expect(await bas('.feuille__tete a')).toBeLessThanOrEqual(hauteur);
    // Le kit garde une vraie place : au moins 70 % de la largeur du téléphone, ou la moitié d’un écran couché.
    const kit = await page.locator('.kit').boundingBox();
    expect(kit.width).toBeGreaterThanOrEqual(largeur < 600 ? largeur * 0.7 : largeur * 0.5);
  });
}

// Les deux gestes de l’ouverture ne se touchent jamais : le bouton d’abord, le partenariat à côté ou dessous, 12 px d’air ou plus
// côte à côte, chacun entier dans l’écran. De 320 à 1 440 px, texte à 100 et 200 %.
test('de 320 à 1 440 px, texte à 100 et 200 % : « Écrire pour la presse » puis le partenariat, à côté ou dessous, jamais l’un sur l’autre', async ({ page }) => {
  test.setTimeout(120_000);
  await ouvrir(page, PAGE, 320);
  const fautes = [];
  for (const pourcent of [100, 200]) {
    await agrandir(page, pourcent);
    for (let largeur = 320; largeur <= 1440; largeur += 8) {
      await page.setViewportSize({ width: largeur, height: 900 });
      const [a, b] = await page.evaluate(() => ['.scene__bouton', '.scene__autre'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { g: r.left, h: r.top, d: r.right, b: r.bottom }; }));
      const aCote = b.g >= a.d + 11.5 && b.h < a.b;
      const dessous = b.h >= a.b;
      if (!(aCote || dessous) || b.d > largeur || a.d > largeur) fautes.push(`${largeur} px, ${pourcent} % : ${JSON.stringify([a, b])}`);
    }
  }
  expect(fautes).toEqual([]);
});

const TEXTE_AGRANDI = [[[320, 336, 344, 360], [200]], [[375, 390, 412], [150, 200]], [[600, 768], [150, 200]], [[900, 960, 1024], [125, 200]], [[1280, 1440], [125, 150, 200]], [[1728, 1920, 2560], [150, 200]]];
for (const [largeurs, pourcents] of [[[320, 360, 390, 600, 768, 900, 1024, 1280, 1440, 1920], [100]], ...TEXTE_AGRANDI]) {
  test(`à ${largeurs.join(', ')} px, texte à ${pourcents.join(', ')} % : rien ne sort de l’écran, aucun mot coupé, chaque étiquette garde son texte`, async ({ page }) => {
    test.setTimeout(120_000);
    await ouvrir(page, PAGE, largeurs[0], 700);
    await page.evaluate(() => { document.querySelector('#film-texte').open = true; });
    for (const largeur of largeurs) for (const pourcent of pourcents) {
      const ici = `${largeur} px, ${pourcent} %`;
      await page.setViewportSize({ width: largeur, height: 700 });
      await agrandir(page, pourcent);
      const lu = await page.evaluate(lireLaMiseEnPage);
      expect(lu.dehors, ici).toEqual([]);
      expect(lu.defile, `${ici} : la page défile de côté`).toBe(false);
      expect(lu.signes, ici).toBeGreaterThan(3000);
      expect(lu.coupes, `${ici} : des mots coupés`).toEqual([]);
      expect(lu.etiquettes, ici).toEqual([0, 0, 0, 0, 0]);
    }
  });
}

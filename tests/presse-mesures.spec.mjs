// La page Presse, mesurée dans le navigateur, telle qu’elle est peinte (le reste de ce qu’elle dit : tests/presse.spec.mjs).
// Avant le 21 décembre 2026, ces mesures étaient dans tests/pages-du-jour.spec.mjs, avec À propos ; la page est passée sur la
// table, sous la lampe (carton.css) : son fond est une photo de bois, son texte se mesure donc au pixel.
// - Un seul bouton ambre, « Écrire pour la presse », et l’ambre nulle part ailleurs (le carton de couleur excepté).
// - Chaque mot à 4,5:1 au moins sur ce qui est peint derrière lui, le bois compris ; chaque bord et chaque contour à 3:1.
// - Le kit est la table des matières : chaque objet de la photo mène à sa partie, son lien est posé sur lui et fait 44 px.
// - Le premier écran d’un téléphone : le titre, le kit, le bouton ambre entier, l’adresse.
// - Texte agrandi, de 320 à 2 560 px : rien ne sort de l’écran, aucun mot coupé.
// - Rien ne bouge seul, rien ne saute, même quand la police arrive tard ; aucune image plus grande que son fichier.
// - Imprimée, en couleurs forcées, au clavier : la page reste entière.
import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chargerLesImages } from './outils/attente.mjs';
import { racine } from './outils/environnement.mjs';
import { agrandir, decalageQuandLaPoliceArrive, decalageQuandLaSuiteTarde, deuxPolices, lireLaMiseEnPage, ouvrir, toucherLesLiens } from './outils/mesures-du-jour.mjs';
import { decrireLesPlusFaibles, lignesTropFaibles, mesurerAuPixel } from './outils/pixels-peints.mjs';

const PAGE = '/presse.html';
const AMBRE = 'rgb(255, 177, 61)';
const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();

// Où est chaque objet dans les deux photos du kit, en part de la photo (x, y, largeur, hauteur), relevé par le rendu. Le téléphone
// avec « Écran de démonstration », posée au bord de son cadre : seule, sous lui, elle se lisait comme le titre des couleurs.
const OBJETS = {
  'kit': { fiche: [4.95, 35.8, 38.89, 53.13], logos: [4.66, 8.28, 46.98, 26.7], ecrans: [53.88, 9.61, 19.22, 40.12], film: [75.45, 10.29, 19.53, 31.53], couleurs: [45.9, 36.35, 5.83, 28.39], texte: [55.62, 56.1, 32.92, 33.22] },
  'kit-large': { fiche: [6.96, 13.56, 30.29, 68.28], logos: [39.21, 11.7, 36.67, 34.22], ecrans: [77.92, 13.37, 15.08, 51.57], film: [62.19, 48.36, 13.1, 34.67], couleurs: [77.82, 71.38, 15.0, 11.26], texte: [39.59, 47.4, 21.04, 35.27] },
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
    expect(kit.width).toBeGreaterThanOrEqual((largeur < 600 ? largeur * 0.7 : largeur * 0.5) - 0.5);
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

// Rien ne bouge seul. Avec « réduire les animations », rien du tout ; sinon, trois choses que le visiteur fait lui-même : la scène
// qui reste sous la feuille quand il défile (carton.css, une animation du défilement), le titre et la phrase qui s’effacent avant
// que la feuille les touche, et le nom d’un objet du kit sous sa main.
for (const mouvement of ['reduce', 'no-preference']) {
  test(`rien ne bouge seul (« ${mouvement} ») ; et rien ne saute au chargement (CLS 0)`, async ({ page }) => {
    await page.route('**/fonts/bricolage-grotesque.woff2', (route) => route.abort());
    await page.addInitScript(() => {
      window.decalages = 0;
      new PerformanceObserver((liste) => { for (const e of liste.getEntries()) if (!e.hadRecentInput) window.decalages += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    for (const largeur of [390, 1280]) {
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.emulateMedia({ reducedMotion: mouvement });
      await page.goto(PAGE);
      await chargerLesImages(page);
      const bouge = await page.evaluate(() => ({
        seules: document.getAnimations().filter((a) => a.timeline === document.timeline).length,
        animes: [...document.querySelectorAll('main, main *')].filter((e) => getComputedStyle(e).animationName !== 'none').map((e) => `${e.className} : ${getComputedStyle(e).animationName}`),
        glissent: [...document.querySelectorAll('main, main *')].filter((e) => getComputedStyle(e).transitionDuration.split(',').some((d) => parseFloat(d) > 0)).map((e) => `${e.parentElement.className} : ${getComputedStyle(e).transitionDuration}`),
      }));
      const libre = mouvement === 'no-preference';
      expect(bouge, `${largeur} px`).toEqual({
        seules: 0,
        animes: libre ? ['scene__fixe : tenir', 'titre page : partir', 'presse__fait page : partir'] : [],
        glissent: libre ? ['kit__fiche', 'kit__logo', 'kit__ecrans', 'kit__film', 'kit__couleurs', 'kit__texte'].map((c) => `${c} : 0.16s, 0.16s`) : [],
      });
      expect(await page.evaluate(() => window.decalages), `${largeur} px`).toBe(0);
    }
  });
}

// La feuille monte sur la scène : où que le visiteur s’arrête, son bord ne coupe ni le titre ni la phrase (effacés avant qu’elle les
// touche). Avec « réduire les animations », la scène part avec la page : la feuille ne les recouvre jamais.
for (const [largeur, hauteur] of [[360, 640], [375, 667], [390, 844], [430, 739], [768, 1024], [1280, 720], [1440, 900], [1920, 1080]]) {
  test(`à ${largeur} × ${hauteur} : pendant que la feuille monte, son bord ne coupe jamais le titre ni la phrase`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur });
    for (const mouvement of ['no-preference', 'reduce']) {
      await page.emulateMedia({ reducedMotion: mouvement });
      await page.goto(PAGE);
      await page.evaluate(() => document.fonts.ready);
      const lu = await page.evaluate(async () => {
        const image = () => new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); });
        const coupes = [];
        let recouverts = 0;
        for (let y = 0; y <= innerHeight; y += 12) {
          scrollTo(0, y);
          await image();
          const bord = document.querySelector('.feuille').getBoundingClientRect().top;
          for (const mots of ['.titre__h', '.presse__fait span']) {
            const e = document.querySelector(mots);
            const { top, bottom } = e.getBoundingClientRect();
            const visible = parseFloat(getComputedStyle(e.closest('.titre, .presse__fait')).opacity);
            if (bord < bottom) recouverts += 1;
            if (bord < bottom && bord > top && visible > 0.06) coupes.push(`${mots} à ${y} px : ${visible}`);
          }
        }
        return { coupes, recouverts };
      });
      expect(lu.coupes, mouvement).toEqual([]);
      if (mouvement === 'reduce') expect(lu.recouverts).toBe(0);
    }
  });
}

// La page en deux fois, coupée après le logo : il est peint seul, et reste là quand « Me prévenir » et le menu arrivent (il descendait de 7 à 10 px).
for (const [largeur, hauteur] of [[320, 568], [390, 844], [768, 1024], [1280, 800]]) {
  test(`à ${largeur} × ${hauteur} : quand la suite de la page tarde, le logo reste à sa place (CLS 0)`, async ({ browser, baseURL }) => {
    const lu = await decalageQuandLaSuiteTarde(browser, baseURL, PAGE, largeur, hauteur);
    expect(Math.abs(lu.logo)).toBeLessThan(0.1);
    expect(lu.decalage).toBe(0);
  });
}

// La police retenue jusqu’au premier affichage : quand elle arrive, le titre, la phrase, le kit et les boutons ne bougent pas.
for (const [largeur, hauteur] of [[320, 568], [390, 844], [576, 900], [912, 900], [1440, 900]]) {
  test(`à ${largeur} × ${hauteur} : quand la police arrive tard, le premier écran ne saute pas (CLS sous 0,0005)`, async ({ browser, baseURL }) => {
    expect(await decalageQuandLaPoliceArrive(browser, baseURL, PAGE, largeur, hauteur)).toBeLessThanOrEqual(0.0005);
  });
}
// À 200 %, les boutons sont au bas du premier écran ou dessous : le titre et la phrase seulement.
test('de 320 à 1 440 px, texte à 100 et 200 % : dans les deux polices, le titre a la même hauteur, et la phrase et les boutons les mêmes lignes', async ({ browser, baseURL }) => {
  test.setTimeout(240_000);
  const { onglets, fermer } = await deuxPolices(browser, baseURL, PAGE, 320);
  const lire = (onglet, blocs) => onglet.evaluate((s) => s.map((x) => document.querySelector(x).getBoundingClientRect().height), blocs);
  const ecarts = [];
  try {
    for (const pourcent of [100, 200]) {
      const blocs = ['.titre__h', '.presse__fait', '.presse .scene__mots'].slice(0, pourcent === 100 ? 3 : 2);
      for (const onglet of onglets) await agrandir(onglet, pourcent);
      for (let largeur = 320; largeur <= 1440; largeur += pourcent === 100 ? 5 : 16) {
        for (const onglet of onglets) await onglet.setViewportSize({ width: largeur, height: 900 });
        const [secours, bricolage] = [await lire(onglets[0], blocs), await lire(onglets[1], blocs)];
        blocs.forEach((nom, i) => { if (Math.abs(secours[i] - bricolage[i]) > 1) ecarts.push(`${largeur} px, ${pourcent} %, ${nom} : ${Math.round(secours[i])} puis ${Math.round(bricolage[i])} px`); });
      }
    }
  } finally { await fermer(); }
  expect(ecarts).toEqual([]);
});

// Les six liens pris dans une phrase : « Baromatch pour les bars », « mentions légales », « Écris-nous », « Lire la licence »,
// « comment on choisit les bars », « pourquoi Baromatch existe ».
for (const [debut, fin, pas] of [[320, 480, 16], [496, 960, 32], [976, 1440, 32]]) {
  test(`de ${debut} à ${fin} px, texte à 100, 150 et 200 % : toucher un lien pris dans une phrase ouvre ce lien, sur toute la hauteur de sa ligne`, async ({ page }) => {
    test.setTimeout(120_000);
    await ouvrir(page, PAGE, debut);
    const fautes = [];
    for (let largeur = debut; largeur <= fin; largeur += pas) {
      await page.setViewportSize({ width: largeur, height: 900 });
      for (const pourcent of [100, 150, 200]) {
        await agrandir(page, pourcent);
        const lu = await page.evaluate(toucherLesLiens);
        expect(lu.liens, `${largeur} px, ${pourcent} %`).toBe(6);
        fautes.push(...lu.fautes.map((f) => `${largeur} px, ${pourcent} % : ${f}`));
      }
    }
    expect(fautes).toEqual([]);
  });
}

// Aucune image plus grande que son fichier : les écrans et l’affiche des films, sur un iPhone SE (×2) et un iPhone 15 (×3), à 100
// et 200 % ; puis toutes les images, ×1 et ×2, de 320 à 1 920 px. La photo du kit, elle, emplit l’écran : ×2, elle est montrée au
// plus 1,35 fois plus grande que son fichier, dans une fenêtre haute de 900 px (une photo sombre, dont chaque ko compte au premier
// affichage).
for (const [appareil, largeur, hauteur, ratio] of [['iPhone SE', 320, 568, 2], ['iPhone 15', 393, 659, 3]]) for (const pourcent of [100, 200]) {
  test(`${appareil} (×${ratio}), texte à ${pourcent} % : les écrans et l’affiche des films, chargés assez grands pour leur place`, async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, viewport: { width: largeur, height: hauteur }, deviceScaleFactor: ratio, reducedMotion: 'reduce' });
    try {
      const onglet = await contexte.newPage();
      await onglet.goto(PAGE);
      await agrandir(onglet, pourcent);
      await chargerLesImages(onglet);
      const images = await onglet.$$eval('main img[src^="/img/appli/"], .film-carte img', (l) => l.map((img) => ({
        src: img.currentSrc.replace(/^.*\//, ''), fichier: Number(img.currentSrc.match(/-(\d+)\.webp$/)?.[1] ?? (img.srcset ? 540 : img.getAttribute('width'))), place: Math.round(img.offsetWidth * devicePixelRatio),
      })));
      expect(images).toHaveLength(7);
      expect(images.filter((i) => i.fichier + 1 < i.place).map((i) => `${i.src} : ${i.fichier} px pour ${i.place}`)).toEqual([]);
    } finally { await contexte.close(); }
  });
}
for (const ratio of [1, 2]) {
  test(`×${ratio}, de 320 à 1 920 px, texte à 100 et 200 % : aucune image plus grande que son fichier, la photo du kit au plus 1,35 fois`, async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    const contexte = await browser.newContext({ baseURL, viewport: { width: 320, height: 900 }, deviceScaleFactor: ratio, reducedMotion: 'reduce' });
    const agrandies = [];
    let mesurees = 0;
    try {
      const onglet = await contexte.newPage();
      for (const largeur of [320, 375, 390, 430, 540, 600, 700, 768, 820, 899, 900, 1024, 1180, 1280, 1440, 1680, 1920]) {
        await onglet.setViewportSize({ width: largeur, height: 900 });
        await onglet.goto(PAGE);
        await onglet.evaluate(() => { for (const image of document.querySelectorAll('main img')) image.loading = 'eager'; });
        await onglet.waitForFunction(() => [...document.querySelectorAll('main img')].every((i) => i.complete && i.naturalWidth > 0));
        for (const pourcent of [100, 200]) {
          await agrandir(onglet, pourcent);
          const images = await onglet.evaluate(() => Promise.all([...document.querySelectorAll('main img')].filter((i) => !/\.svg$/.test(i.currentSrc)).map(async (image) => {
            const fichier = new Image();
            fichier.src = image.currentSrc;
            await fichier.decode();
            return { src: image.currentSrc.replace(/^.*\//, ''), kit: image.matches('.kit__photo'), fichier: fichier.naturalWidth, place: image.offsetWidth * devicePixelRatio };
          })));
          mesurees += images.length;
          for (const i of images) if (i.place > i.fichier * (i.kit && ratio === 2 ? 1.35 : 1) + 1) agrandies.push(`${largeur} px, ${pourcent} % : ${i.src} (${i.fichier} px) sur ${Math.round(i.place)} px`);
        }
      }
    } finally { await contexte.close(); }
    expect(mesurees).toBeGreaterThan(200);
    expect(agrandies).toEqual([]);
  });
}

// « Écran de démonstration » : une bande de carton sous chaque téléphone, jamais sur l’écran, à toute taille.
test('de 320 à 1 440 px, texte à 100 et 200 % : chaque « Écran de démonstration » est sous son téléphone, jamais sur l’écran', async ({ page }) => {
  test.setTimeout(120_000);
  await ouvrir(page, PAGE, 320);
  const fautes = [];
  for (let largeur = 320; largeur <= 1440; largeur += 16) {
    await page.setViewportSize({ width: largeur, height: 900 });
    for (const pourcent of [100, 200]) {
      await agrandir(page, pourcent);
      const lu = await page.$$eval('.ecran', (ecrans) => ecrans.map((e) => {
        const [etiquette, telephone, ligne] = ['.exemple', '.telephone', '.prise'].map((s) => e.querySelector(s).getBoundingClientRect());
        return { visible: e.querySelector('.exemple').checkVisibility(), mot: e.querySelector('.exemple').textContent, dessous: etiquette.top - telephone.bottom, aligne: Math.abs(etiquette.left - telephone.left), avantLaLigne: ligne.top - etiquette.bottom };
      }));
      expect(lu).toHaveLength(5);
      for (const [i, e] of lu.entries()) if (!e.visible || e.mot !== 'Écran de démonstration' || e.dessous < 0 || e.dessous > 24 || e.aligne > 1 || e.avantLaLigne < 0) fautes.push(`${largeur} px, ${pourcent} %, écran ${i + 1} : ${JSON.stringify(e)}`);
    }
  }
  expect(fautes).toEqual([]);
});

test('à 320 px, texte à 200 % : chaque carton de couleur est au-dessus de son nom ; l’adresse de secours d’un seul tenant dès 360 px', async ({ page }) => {
  await ouvrir(page, PAGE, 320, 700);
  await agrandir(page, 200);
  expect(await page.$$eval('.presse__teintes li', (li) => li.map((l) => l.querySelector('.presse__disque').getBoundingClientRect().bottom <= l.querySelector('.presse__teinte-nom').getBoundingClientRect().top + 0.5))).toEqual([true, true, true]);
  for (const largeur of [320, 360, 390, 820, 1280]) {
    await ouvrir(page, PAGE, largeur);
    const lignes = await page.locator('.presse__adresse').evaluate((e) => { const p = document.createRange(); p.selectNodeContents(e); return new Set([...p.getClientRects()].map((r) => Math.round(r.top))).size; });
    if (largeur >= 360) expect(lignes, `${largeur} px`).toBe(1);
  }
});

// Couleurs forcées (contraste élevé de Windows) : le bouton ambre garde un bord, ce qui est imprimé garde son encre.
test('couleurs forcées : « Écrire pour la presse » a un bord ; les cartons de couleur et la carte de nuit gardent leurs couleurs', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto(PAGE);
  expect(await page.locator('.scene__bouton').evaluate((e) => parseFloat(getComputedStyle(e).borderTopWidth))).toBeGreaterThanOrEqual(1);
  expect(await page.locator('.copier').first().evaluate((e) => parseFloat(getComputedStyle(e).borderTopWidth))).toBeGreaterThanOrEqual(1);
  expect(await page.evaluate(() => [['.presse__disque--ambre'], ['.presse__disque--nuit'], ['.presse__disque--creme']].map(([s]) => getComputedStyle(document.querySelector(s)).backgroundColor))).toEqual([AMBRE, 'rgb(10, 11, 16)', 'rgb(243, 235, 217)']);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.carte--nuit'), '::before').backgroundColor)).toBe('rgba(10, 11, 16, 0.957)');
});

// Imprimée (un dossier de presse s’imprime) : les mots en noir sur le papier, la table disparaît, les cartons gardent leurs couleurs.
test('imprimée : le film et les écrans écrits en noir, sans la table ni les boutons', async ({ page }) => {
  await page.emulateMedia({ media: 'print' });
  await page.goto(PAGE);
  const lu = await page.evaluate(() => ({
    nappe: getComputedStyle(document.querySelector('.nappe')).backgroundColor, mots: getComputedStyle(document.querySelector('.presse__film-droits')).color,
    ligne: getComputedStyle(document.querySelector('.prise--ecran')).color, boutons: [...document.querySelectorAll('.copier, .scene__mots')].filter((e) => e.checkVisibility()).length,
    bois: getComputedStyle(document.querySelector('.planche'), '::before').display,
  }));
  expect(lu).toEqual({ nappe: 'rgba(0, 0, 0, 0)', mots: 'rgb(10, 11, 16)', ligne: 'rgb(10, 11, 16)', boutons: 0, bois: 'none' });
});

test('rien que des fichiers du site, et sa propre feuille, qu’aucune autre page ne charge', async ({ page, baseURL }) => {
  const demandes = [];
  page.on('request', (r) => demandes.push(r.url()));
  await ouvrir(page, PAGE, 390);
  await chargerLesImages(page);
  expect(demandes.filter((u) => new URL(u).origin !== new URL(baseURL).origin)).toEqual([]);
  expect(await page.$$eval('link[rel="stylesheet"]', (l) => l.map((x) => x.getAttribute('href')))).toEqual(['/styles.css', '/carton.css', '/presse.css']);
  for (const f of readdirSync(racine).filter((x) => x.endsWith('.html') && x !== 'presse.html')) {
    expect(readFileSync(path.join(racine, f), 'utf8'), f).not.toMatch(/\/presse\.(?:css|js)"/);
  }
  await expect(page.locator('html')).toHaveClass('jour');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0A0B10');
});

test('rien de ce qu’on ne dit jamais, et le tutoiement', async ({ page }) => {
  await ouvrir(page, PAGE, 390);
  const texte = normaliser(await page.locator('main').textContent());
  const alt = normaliser((await page.$$eval('main img', (i) => i.map((x) => x.alt))).join(' '));
  for (const lu of [texte, alt]) {
    expect(lu).not.toMatch(/!|%/);
    expect(lu).not.toMatch(/\bvous\b|\bvotre\b|\bvos\b/i);
    expect(lu).not.toMatch(/Soir de Match/);
    expect(lu).not.toMatch(/ne paies rien|ne payez rien/i);
    expect(lu).not.toMatch(/disponible sur Google Play|télécharge(?:r|z)? (?:l’appli )?sur Google Play/i);
    expect(lu).not.toMatch(/avis vérifiés?|affiche (?:QR|imprimée)|QR imprimé|notifications?/i);
    expect(lu).not.toMatch(/happy[\s-]*hour|tournée|verre offert|\b(?:bières?|pintes?|cocktails?|whisky|vodka|rhum|pastis|apéro|apéritif)\b/i);
    expect(lu).not.toMatch(/\b(?:en|dès|d’ici|avant) (?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|20\d\d)\b/i);
  }
});

// Au téléphone, une seule bande fixe, le menu du site ; à l’ordinateur, la tête de la feuille suit la page avec l’adresse, et un
// lien du kit amène le titre de sa partie sous elle, jamais derrière.
test('l’adresse suit la page à l’ordinateur ; au téléphone, une seule bande fixe, le menu ; un lien du kit montre le titre de sa partie', async ({ page }) => {
  for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
    await ouvrir(page, PAGE, largeur, hauteur);
    for (const ancre of PARTIES) {
      await page.goto(PAGE);
      await page.locator(`.kit a[href="${ancre}"]`).click();
      await expect(page).toHaveURL(new RegExp(`${ancre}$`));
      const lu = await page.evaluate((a) => {
        const cible = document.querySelector(a);
        const titre = (cible.matches('h2') ? cible : cible.querySelector('h2')).getBoundingClientRect();
        const tetes = [...document.querySelectorAll('.feuille__tete')].filter((t) => getComputedStyle(t).position === 'sticky').map((t) => t.getBoundingClientRect()).filter((r) => r.top <= 0.5 && r.bottom > 0);
        return { haut: titre.top, bas: titre.bottom, sousLaTete: Math.max(0, ...tetes.map((r) => r.bottom)), ecran: innerHeight };
      }, ancre);
      expect(lu.haut, `${largeur} px, ${ancre}`).toBeGreaterThanOrEqual(lu.sousLaTete);
      expect(lu.bas, `${largeur} px, ${ancre}`).toBeLessThan(lu.ecran * 0.6);
    }
    await page.locator('#couleurs').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 400));
    const fixes = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => getComputedStyle(e).position === 'fixed' && e.checkVisibility() && e.getBoundingClientRect().height > 30).map((e) => e.className.split(' ')[0]));
    expect(fixes.filter((c) => !/^menu/.test(c)), `${largeur} px`).toEqual([]);
    if (largeur === 1440) await expect(page.locator('.feuille__tete a').last()).toBeInViewport({ ratio: 1 });
    else {
      expect(await page.locator('.feuille__tete').last().evaluate((t) => getComputedStyle(t).position)).not.toBe('sticky');
      // Au bas de la page, le menu reste devant le pied, et se touche (l’en-tête, sur la nuit, passait dessous).
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight - innerHeight - 300));
      await expect.poll(() => page.evaluate(() => document.elementFromPoint(60, innerHeight - 20)?.className)).toBe('menu__lien');
    }
  }
});

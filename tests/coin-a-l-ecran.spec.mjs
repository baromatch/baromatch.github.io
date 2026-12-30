// Le coin de la rue, au navigateur, en français et en anglais, sans bar et avec trois (outils/coin.mjs).
// - « Hear it » : la phrase à dire au bar, dite par le téléphone (coin.js). Le bouton n’existe qu’avec une voix française installée sur l’appareil :
//   une voix du réseau enverrait la phrase à un tiers. Il dit la phrase de la page, et elle seule.
// - Le premier écran d’un vrai téléphone (390 × 664, Safari et ses barres) : le match, où aller, quoi dire ou chez qui.
// - Toucher une affiche ouvre l’écran de son match, en haut de la page ; « Retour » rend la liste. Aucun script pour cela.
// - Rien ne sort de l’écran, texte agrandi compris ; chaque cible fait 44 px ; axe ; à l’ordinateur, la plaque n’est jamais sur l’affiche.
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { violationsAxe } from './outils/axe.mjs';
import { EN, FR, LANGUES, page as pageDe, sansBar, siteDu, troisBars } from './outils/coin.mjs';
import { racine } from './outils/environnement.mjs';

const VOIX = {
  francaise: { name: 'Thomas', lang: 'fr-FR', localService: true },
  dAndroid: { name: 'fr-fr-x-frb-local', lang: 'fr_FR', localService: true },
  duQuebec: { name: 'Amélie', lang: 'fr-CA', localService: true },
  duReseau: { name: 'Google français', lang: 'fr-FR', localService: false },
  anglaise: { name: 'Daniel', lang: 'en-GB', localService: true },
};
const PHRASE = 'Bonjour, vous passez Fulham–Arsenal ce soir ?';
const SONNETTE = `<button type="button" hidden data-dire="${PHRASE}">Hear it</button>`;

// Un appareil et ses voix. tardives : celles qui n’arrivent qu’après un moment (Android).
const appareil = async (page, { voix = [], tardives = [], sansSynthese = false } = {}) => {
  await page.goto('about:blank');
  await page.setContent(SONNETTE);
  await page.evaluate(({ voix: la, tardives: apres, sansSynthese: rien }) => {
    window.dit = [];
    const synthese = new EventTarget();
    let voixLa = la;
    Object.assign(synthese, { getVoices: () => voixLa, cancel: () => window.dit.push('silence'), speak: (u) => window.dit.push({ texte: u.text, voix: u.voice?.name, langue: u.lang }) });
    window.arrivent = () => { voixLa = [...la, ...apres]; synthese.dispatchEvent(new Event('voiceschanged')); };
    Object.defineProperty(window, 'speechSynthesis', { value: rien ? undefined : synthese, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(texte) { this.text = texte; } };
  }, { voix, tardives, sansSynthese });
  await page.addScriptTag({ path: path.join(racine, 'coin.js') });
  return page.getByRole('button', { name: 'Hear it' });
};

test('une voix française sur l’appareil : le bouton paraît, et dit la phrase de la page', async ({ page }) => {
  const bouton = await appareil(page, { voix: [VOIX.anglaise, VOIX.duQuebec, VOIX.duReseau, VOIX.francaise] });
  await expect(bouton).toBeVisible();
  await bouton.click();
  expect(await page.evaluate(() => window.dit)).toEqual(['silence', { texte: PHRASE, voix: 'Thomas', langue: 'fr-FR' }]);
});

test('seulement une voix du réseau, une voix anglaise, ou aucune synthèse : pas de bouton', async ({ page }) => {
  for (const cas of [{ voix: [VOIX.duReseau, VOIX.anglaise] }, { voix: [] }, { sansSynthese: true }]) await expect(await appareil(page, cas), JSON.stringify(cas)).toBeHidden();
});

test('les voix qui arrivent après la page (Android) : le bouton paraît alors ; une voix du Québec vaut mieux que rien', async ({ page }) => {
  for (const [voix, nom] of [[VOIX.dAndroid, 'fr-fr-x-frb-local'], [VOIX.duQuebec, 'Amélie']]) {
    const bouton = await appareil(page, { tardives: [voix] });
    await expect(bouton).toBeHidden();
    await page.evaluate(() => window.arrivent());
    await expect(bouton).toBeVisible();
    await bouton.click();
    expect((await page.evaluate(() => window.dit)).at(-1).voix).toBe(nom);
  }
});

// ---------- La page entière ----------

const TELEPHONE = { width: 390, height: 664 };
const SITES = { 'sans bar': sansBar, 'trois bars': troisBars };
const UN_AUTRE = '#arsenal-ipswich-town-2027-01-02';
// La page telle qu’elle s’écrit, servie à son adresse ; tout le reste (styles, photo, police) vient du site.
const ouvrir = async (browser, baseURL, adresse, { quoi = 'sans bar', viewport = TELEPHONE, agrandi = false } = {}) => {
  const site = await (quoi === 'l’été' ? siteDu(quoi, [], { quand: '2027-06-20 10:00' }) : SITES[quoi]());
  const contexte = await browser.newContext({ viewport, baseURL, locale: 'en-GB', timezoneId: 'Europe/Paris', reducedMotion: 'reduce' });
  const onglet = await contexte.newPage();
  for (const chemin of [FR, EN]) await onglet.route((url) => url.pathname === chemin, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: pageDe(site, chemin).contenu }));
  await onglet.goto(adresse);
  if (agrandi) await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await onglet.evaluate(() => document.fonts.ready);
  // L’écran ouvert : un seul des articles est là.
  const vue = onglet.locator('.coin__vue').filter({ visible: true });
  await expect(vue).toHaveCount(1);
  return { contexte, onglet, vue };
};
const basDe = async (lieu) => { const { y, height } = await lieu.boundingBox(); return y + height; };

test('« Hear it » montré, le jour ne se coupe pas : « suh swahr » passe entier à la ligne', async ({ browser, baseURL }) => {
  for (const [ancre, jour] of [['', 'suh swahr'], [UN_AUTRE, 'sam-dee']]) {
    const { contexte, onglet, vue } = await ouvrir(browser, baseURL, `${EN}${ancre}`);
    await onglet.evaluate(() => document.querySelectorAll('.coin__ecouter').forEach((bouton) => { bouton.hidden = false; }));
    const sonJour = vue.locator('.coin__lu').getByText(jour, { exact: true });
    expect((await sonJour.boundingBox()).height, jour).toBeLessThan(24);
    await contexte.close();
  }
});

for (const [langue, chemin] of LANGUES) {
  test(`${langue} : un vrai téléphone (390 × 664) montre le match, la plaque, le bouton, et la phrase entière ou le premier bar et son métro`, async ({ browser, baseURL }) => {
    for (const quoi of Object.keys(SITES)) {
      const { contexte, vue } = await ouvrir(browser, baseURL, chemin, { quoi });
      for (const quel of ['.titre', '.coin__jours', '.coin__fait', '.coin__affiche', '.coin__plaque', '.scene__bouton', ...(quoi === 'sans bar' ? ['.coin__dire'] : ['.chez__nom', '.chez__bar .metros'])]) {
        expect(await basDe(vue.locator(quel).first()), `${quoi} : ${quel}`).toBeLessThanOrEqual(TELEPHONE.height);
      }
      await contexte.close();
    }
  });

  test(`${langue} : un petit téléphone garde la plaque, le bouton et la phrase à dire entiers au premier écran, ce soir comme samedi`, async ({ browser, baseURL }) => {
    for (const viewport of [{ width: 360, height: 640 }, { width: 320, height: 640 }]) {
      for (const ancre of ['', UN_AUTRE]) {
        const { contexte, vue } = await ouvrir(browser, baseURL, `${chemin}${ancre}`, { viewport });
        for (const quel of ['.coin__plaque', '.scene__bouton', '.coin__dire']) expect(await basDe(vue.locator(quel)), `${viewport.width} px ${ancre} : ${quel}`).toBeLessThanOrEqual(viewport.height);
        await contexte.close();
      }
    }
  });

  test(`${langue} : chaque cible du premier écran fait 44 px de haut sous le doigt`, async ({ browser, baseURL }) => {
    for (const quoi of Object.keys(SITES)) {
      const { contexte, onglet } = await ouvrir(browser, baseURL, chemin, { quoi, viewport: { width: 390, height: 900 } });
      const courtes = await onglet.evaluate(() => {
        document.querySelectorAll('.coin__ecouter').forEach((bouton) => { bouton.hidden = false; });
        const cibles = [...document.querySelectorAll('.coin__vue a, .coin__vue button')].filter((e) => e.getClientRects().length);
        // La hauteur où le doigt la touche, au milieu de son texte : son dessin, et ce qu’elle ajoute autour (::after).
        const hauteur = (cible) => {
          const { left, top, width, height } = cible.getBoundingClientRect();
          const touche = (y) => document.elementFromPoint(left + width / 2, y)?.closest('a, button') === cible;
          let [haut, bas] = [top + height / 2, top + height / 2];
          while (touche(haut - 1)) haut -= 1;
          while (touche(bas + 1)) bas += 1;
          return bas - haut + 1;
        };
        return cibles.filter((cible) => hauteur(cible) < 44).map((cible) => `${cible.textContent.trim().replace(/\s+/g, ' ')} : ${Math.round(hauteur(cible))} px`);
      });
      expect(courtes, quoi).toEqual([]);
      await contexte.close();
    }
  });

  test(`${langue} : axe, sur le premier écran et sur celui d’un autre jour, sans bar et avec trois`, async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    for (const quoi of Object.keys(SITES)) {
      for (const ancre of ['', UN_AUTRE]) {
        const { contexte, onglet } = await ouvrir(browser, baseURL, `${chemin}${ancre}`, { quoi });
        expect(await violationsAxe(onglet), `${quoi} ${ancre}`).toEqual([]);
        await contexte.close();
      }
    }
  });

  test(`${langue} : l’été, aucun match annoncé : la colonne attend ses affiches et tient la place, le bouton au premier écran`, async ({ browser, baseURL }) => {
    for (const viewport of [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      const { contexte, onglet, vue } = await ouvrir(browser, baseURL, chemin, { quoi: 'l’été', viewport });
      expect(await basDe(vue.locator('.scene__bouton')), `${viewport.width} px : le bouton`).toBeLessThanOrEqual(viewport.height);
      const vide = (await onglet.locator('.feuille').first().boundingBox()).y - await basDe(vue.locator('.coin__colonne'));
      expect(vide, `${viewport.width} px : du noir entre la rue et la feuille`).toBeLessThan(130);
      expect(await onglet.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${viewport.width} px`).toBe(0);
      if (viewport.width === 390) expect(await violationsAxe(onglet)).toEqual([]);
      await contexte.close();
    }
  });

  test(`${langue} : à l’ordinateur, aucune des deux pages du carnet ne reste à moitié vide`, async ({ browser, baseURL }) => {
    for (const viewport of [{ width: 1024, height: 768 }, { width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      for (const quoi of Object.keys(SITES)) {
        const { contexte, onglet } = await ouvrir(browser, baseURL, chemin, { quoi, viewport });
        const hauteurs = await onglet.locator('.feuille__page').evaluateAll((pages) => pages.map((p) => Math.round(p.lastElementChild.getBoundingClientRect().bottom - p.getBoundingClientRect().top)));
        expect(hauteurs).toHaveLength(2);
        expect(Math.min(...hauteurs) / Math.max(...hauteurs), `${quoi}, ${viewport.width} px : ${hauteurs.join(' et ')} px`).toBeGreaterThan(2 / 3);
        await contexte.close();
      }
    }
  });

  for (const [nom, options] of [['320 px', { viewport: { width: 320, height: 640 } }], ['768 px', { viewport: { width: 768, height: 1024 } }], ['1440 px', { viewport: { width: 1440, height: 900 } }], ['390 px, texte à 200 %', { agrandi: true }]]) {
    test(`${langue} : rien ne sort de l’écran : ${nom}`, async ({ browser, baseURL }) => {
      for (const quoi of Object.keys(SITES)) {
        const { contexte, onglet } = await ouvrir(browser, baseURL, chemin, { ...options, quoi });
        // La photo de la rue, elle, dépasse exprès : son cadre la coupe.
        const dehors = await onglet.evaluate(() => {
          const largeur = document.documentElement.clientWidth;
          const sortent = [...document.querySelectorAll('main :is(h1, h2, h3, p, a, button, li, dt, dd)')].filter((e) => !e.closest('.coin__colonne, .visuellement-cache, .attente__piege')).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.left < -1 || r.right > largeur + 1));
          return [document.documentElement.scrollWidth - largeur, ...sortent.map(([e]) => `${e.className} ${e.textContent.trim().slice(0, 40)}`)];
        });
        expect(dehors, quoi).toEqual([0]);
        // Aucun mot coupé en deux : chacun tient sur une seule ligne (« bon-zhoor » peut passer à la ligne après son trait).
        const coupes = await onglet.evaluate(() => {
          const textes = document.createTreeWalker(document.querySelector('.scene--coin'), NodeFilter.SHOW_TEXT);
          const trouves = [];
          while (textes.nextNode()) {
            const noeud = textes.currentNode;
            if (!noeud.parentElement.getClientRects().length || noeud.parentElement.closest('svg, .coin__colonne')) continue;
            for (const mot of noeud.data.matchAll(/[^\s\u002D–—…·]+/g)) {
              const etendue = document.createRange();
              etendue.setStart(noeud, mot.index); etendue.setEnd(noeud, mot.index + mot[0].length);
              if (new Set([...etendue.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 8))).size > 1) trouves.push(mot[0]);
            }
          }
          return trouves;
        });
        expect(coupes, `${quoi} : mots coupés`).toEqual([]);
        await contexte.close();
      }
    });
  }
}

test('toucher une affiche ouvre l’écran de ce match, en haut de la page ; « Retour » rend la liste où on l’a laissée', async ({ browser, baseURL }) => {
  const { contexte, onglet, vue } = await ouvrir(browser, baseURL, EN);
  const titre = onglet.getByRole('heading', { level: 1 });
  await expect(titre).toHaveAccessibleName('Premier League tonight in Paris');
  await vue.getByRole('link', { name: 'Sat 2' }).click();
  await expect(onglet).toHaveURL(/#day-2-january$/);
  const affiche = onglet.locator(`main a[href="${UN_AUTRE}"]`);
  await expect(affiche).toBeInViewport();
  const laisse = await onglet.evaluate(() => scrollY);

  await affiche.click();
  await expect(titre).toHaveAccessibleName('Premier League Saturday in Paris');
  expect(await onglet.evaluate(() => scrollY), 'on revoit la page depuis le haut').toBe(0);
  await expect(vue.locator('.coin__dire')).toHaveText(/Arsenal–Ipswich samedi/);

  await onglet.goBack();
  await expect(titre).toHaveAccessibleName('Premier League tonight in Paris');
  await expect.poll(() => onglet.evaluate(() => scrollY)).toBe(laisse);
  await contexte.close();
});

test('à l’ordinateur, la plaque et le bouton sont sur le mur : ni sur l’affiche, ni hors de l’écran, de 900 à 1920 px', async ({ browser, baseURL }) => {
  for (const [width, height] of [[900, 700], [1024, 768], [1280, 720], [1440, 900], [1920, 1080]]) {
    const { contexte, vue } = await ouvrir(browser, baseURL, EN, { viewport: { width, height } });
    const affiche = await vue.locator('.coin__affiche').boundingBox();
    for (const quel of ['.coin__plaque', '.scene__bouton']) {
      const { x, width: large } = await vue.locator(quel).boundingBox();
      expect(x, `${width} px : ${quel}`).toBeGreaterThanOrEqual(affiche.x + affiche.width);
      expect(x + large, `${width} px : ${quel}`).toBeLessThanOrEqual(width);
    }
    expect(await basDe(vue.locator('.coin__suite')), `${width} px : la dernière ligne`).toBeLessThanOrEqual(height);
    await contexte.close();
  }
});

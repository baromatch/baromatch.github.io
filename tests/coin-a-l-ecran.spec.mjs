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
// voix : l’appareil a une voix française ; 'tard' : elle n’arrive qu’avec window.arrive(). sansPolice : la page reste dans sa police de repli.
const ouvrir = async (browser, baseURL, adresse, { quoi = 'sans bar', viewport = TELEPHONE, agrandi = false, voix = false, sansPolice = false } = {}) => {
  const site = await (quoi === 'l’été' ? siteDu(quoi, [], { quand: '2027-06-20 10:00' }) : SITES[quoi]());
  const contexte = await browser.newContext({ viewport, baseURL, locale: 'en-GB', timezoneId: 'Europe/Paris', reducedMotion: 'reduce' });
  const onglet = await contexte.newPage();
  if (voix) {
    await onglet.addInitScript(({ la, tard }) => {
      const synthese = new EventTarget();
      let voixLa = tard ? [] : [la];
      Object.assign(synthese, { getVoices: () => voixLa, cancel: () => {}, speak: () => {} });
      window.arrive = () => { voixLa = [la]; synthese.dispatchEvent(new Event('voiceschanged')); };
      Object.defineProperty(window, 'speechSynthesis', { value: synthese, configurable: true });
    }, { la: VOIX.francaise, tard: voix === 'tard' });
  }
  if (sansPolice) await onglet.route('**/fonts/*.woff2', (route) => route.abort());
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

// La plupart des téléphones ont une voix française : c’est ce premier écran-là que l’on voit. Sans la traduction, une phrase en français
// qu’on ne comprend pas n’inspire pas confiance. Le bas de l’écran la touche presque toujours : elle garde un peu d’air (RESPIRE).
const RESPIRE = 4;
test('avec « Hear it », un vrai téléphone garde tout le papier au premier écran : la phrase, son bruit sur une ligne, sa traduction', async ({ browser, baseURL }) => {
  for (const [viewport, dernier] of [[TELEPHONE, '.coin__sens'], [{ width: 393, height: 659 }, '.coin__sens'], [{ width: 375, height: 667 }, '.coin__sens'], [{ width: 360, height: 640 }, '.coin__sens'], [{ width: 320, height: 640 }, '.coin__dire']]) {
    for (const ancre of ['', UN_AUTRE]) {
      const { contexte, vue } = await ouvrir(browser, baseURL, `${EN}${ancre}`, { viewport, voix: true });
      await expect(vue.getByRole('button', { name: 'Hear it' })).toBeVisible();
      expect(await basDe(vue.locator(dernier)), `${viewport.width} px ${ancre} : ${dernier}`).toBeLessThanOrEqual(viewport.height - RESPIRE);
      if (viewport.width >= 360) expect((await vue.locator('.coin__lu').boundingBox()).height, `${viewport.width} px ${ancre} : le bruit sur une ligne`).toBeLessThan(30);
      await contexte.close();
    }
  }
});

test('la voix arrive après la page : « Hear it » paraît, et rien ne bouge autour', async ({ browser, baseURL }) => {
  for (const viewport of [{ width: 320, height: 640 }, { width: 360, height: 640 }, TELEPHONE, { width: 1366, height: 768 }]) {
    const { contexte, onglet, vue } = await ouvrir(browser, baseURL, EN, { viewport, voix: 'tard' });
    const places = () => vue.locator('.coin__puis, .coin__dire, .coin__lu, .coin__sens, .coin__suite').evaluateAll((lignes) => lignes.map((l) => `${l.className} ${Math.round(l.getBoundingClientRect().top)} ${Math.round(l.getBoundingClientRect().height)}`));
    const avant = await places();
    await expect(vue.getByRole('button', { name: 'Hear it' })).toBeHidden();
    await onglet.evaluate(() => window.arrive());
    await expect(vue.getByRole('button', { name: 'Hear it' })).toBeVisible();
    expect(await places(), `${viewport.width} px`).toEqual(avant);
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
        if (viewport.width >= 360) expect((await vue.locator('.coin__suite a > span').boundingBox()).height, `${viewport.width} px ${ancre} : les autres matchs, sur une ligne`).toBeLessThan(25);
        await contexte.close();
      }
    }
  });

  test(`${langue} : la police arrive après la page : la plaque, le bouton et le papier ne bougent pas`, async ({ browser, baseURL }) => {
    for (const viewport of [{ width: 360, height: 640 }, TELEPHONE, { width: 1366, height: 768 }]) {
      for (const quoi of Object.keys(SITES)) {
        const places = [];
        for (const sansPolice of [true, false]) {
          const { contexte, vue } = await ouvrir(browser, baseURL, chemin, { quoi, viewport, sansPolice });
          places.push(await vue.locator('.coin__plaque, .scene__bouton, .coin__bulle, .chez, .coin__suite a > span').evaluateAll((la) => la.map((l) => `${l.className || l.tagName} ${Math.round(l.getBoundingClientRect().top)}`)));
          await contexte.close();
        }
        expect(places[0], `${quoi}, ${viewport.width} px`).toEqual(places[1]);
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
        const { contexte, onglet } = await ouvrir(browser, baseURL, `${chemin}${ancre}`, { quoi, voix: true });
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

  test(`${langue} : texte à 200 %, la plaque et le bouton restent entiers : dans l’écran, jamais sous le papier`, async ({ browser, baseURL }) => {
    for (const width of [360, 390]) {
      for (const quoi of Object.keys(SITES)) {
        const { contexte, vue } = await ouvrir(browser, baseURL, chemin, { quoi, viewport: { width, height: 664 }, agrandi: true });
        const papier = await vue.locator('.coin__mots > :is(.coin__bulle, .chez)').boundingBox();
        for (const lieu of ['.coin__plaque', '.scene__bouton']) {
          const { x, y, width: large, height } = await vue.locator(`.coin__mur ${lieu}`).boundingBox();
          expect(x + large, `${quoi}, ${width} px, ${lieu}`).toBeLessThanOrEqual(width - 8);
          expect(y + height, `${quoi}, ${width} px, ${lieu}`).toBeLessThanOrEqual(papier.y);
        }
        await contexte.close();
      }
    }
  });

  for (const [nom, options] of [['320 px', { viewport: { width: 320, height: 640 } }], ['768 px', { viewport: { width: 768, height: 1024 } }], ['1440 px', { viewport: { width: 1440, height: 900 } }], ['390 px, texte à 200 %', { agrandi: true }]]) {
    test(`${langue} : rien ne sort de l’écran : ${nom}`, async ({ browser, baseURL }) => {
      for (const quoi of Object.keys(SITES)) {
        const { contexte, onglet } = await ouvrir(browser, baseURL, chemin, { ...options, quoi, voix: true });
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

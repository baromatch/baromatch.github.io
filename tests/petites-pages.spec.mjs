// Les quatre petites pages publiques du deuxième passage (« Carton, sous la lampe », 21 décembre 2026) : « Deviens testeur
// Android », le guide « Comment trouver un bar qui diffuse le match », « Comment on choisit les bars et les matchs » et
// « Capitaine Baromatch ». Elles étaient des documents ; chacune a maintenant son objet de carton sur la table, sa
// lumière, une seule action, puis sa feuille de programme. Vérifié ici, tel que la page est peinte :
// - un seul bouton ambre par page, le bon, entier dans le premier écran au téléphone (même quand les barres du navigateur
//   en prennent un cinquième : 390 × 664) comme à l’ordinateur (même petit : 1366 × 768) ;
// - l’objet : une image faite pour le site, avec ses mots, sa taille, en AVIF avec un WebP pour les autres ;
// - chaque texte à 4,5:1 sur ce qui est peint derrière lui (le bois, le carton, le papier) ; chaque focus à 3:1 ;
// - les titres de chapitre ont la largeur de lettre de ceux de l’accueil ; les lettres étroites restent à la scène, aux
//   grands chiffres et aux affiches ;
// - texte à 200 % : aucun mot coupé, rien ne sort de l’écran, du petit téléphone au grand écran ;
// - avec « réduire les animations », rien ne bouge et tout est là ; sinon, tout est posé en moins de deux secondes ;
// - aucun script, rien d’un autre site, une feuille commune (documents.css) que personne d’autre ne charge ;
// - ce que chacune met en grand : les 14 jours, les trois questions à poser au bar, « Aucun bar ne paie pour passer
//   devant un autre. », « Pas d’objectif, pas d’obligation, pas d’argent. ».
// Leurs textes sont tenus par testeurs-android, capitaines, confiance, verite et mention-sous-l-offre.
import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { insigne } from '../generateur/insigne.mjs';
import { chargerLesImages } from './outils/attente.mjs';
import { racine } from './outils/environnement.mjs';
import { lignesTropFaibles, mesurerAuPixel } from './outils/pixels-peints.mjs';

const TESTEURS = '/testeurs-android.html';
const GUIDE = '/trouver-un-bar-qui-diffuse-le-match.html';
const CHOISIR = '/comment-on-choisit-les-bars.html';
const CAPITAINES = '/capitaines.html';
const PAGES = [
  { chemin: TESTEURS, h1: 'Deviens testeur Android', action: ['M’inscrire au test', '#inscription'], date: '2026-12-22' },
  { chemin: GUIDE, h1: 'Comment trouver un bar qui diffuse le match ce soir', action: ['Voir les matchs de ce soir', '/ce-soir/'], date: '2026-12-23' },
  { chemin: CHOISIR, h1: 'Comment on choisit les bars et les matchs', action: ['Proposer mon bar', '/pour-les-bars.html#proposer'], date: '2026-12-24' },
  { chemin: CAPITAINES, h1: 'Capitaine Baromatch : organise les soirs de match de ton club à Paris', action: ['Devenir capitaine', 'mailto:contact@baromatch.fr?subject=Capitaine%20%E2%80%93%20ton%20club'], date: '2026-12-21' },
];
const FEUILLE = '/documents.css';
const AMBRE = 'rgb(255, 177, 61)';
const FORMATS = [['téléphone', 390, 844], ['ordinateur', 1440, 900]];
const PREMIERS_ECRANS = [...FORMATS, ['téléphone, barres du navigateur comprises', 390, 664], ['petit ordinateur', 1366, 768]];
const lire = (fichier) => readFileSync(path.join(racine, fichier), 'utf8');
const normaliser = (texte) => texte.replace(/[\s\u00a0\u202f]+/g, ' ').trim();
const ouvrir = async (page, chemin, largeur, hauteur, { mouvement = 'reduce', texte = 100 } = {}) => {
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.emulateMedia({ reducedMotion: mouvement });
  await page.goto(chemin);
  if (texte !== 100) await page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, texte);
  await page.evaluate(() => document.fonts.ready);
};

// Les mots coupés sur deux lignes : un mot tient sur une ligne, ou se coupe après un trait d’union ou une arobase.
const motsCoupes = (page, selecteur) => page.evaluate((s) => {
  const coupes = [];
  for (const bloc of document.querySelectorAll(s)) {
    if (!bloc.checkVisibility() || bloc.closest('.visuellement-cache, .attente__piege')) continue;
    const parcours = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
    for (let n = parcours.nextNode(); n; n = parcours.nextNode()) {
      if (n.parentElement.closest('.visuellement-cache')) continue;
      for (const mot of n.data.matchAll(/[^\s-]+-?/g)) {
        const plage = document.createRange();
        plage.setStart(n, mot.index);
        plage.setEnd(n, mot.index + mot[0].length);
        if (new Set([...plage.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size > 1) coupes.push(`« ${mot[0]} » dans « ${bloc.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)} »`);
      }
    }
  }
  return [...new Set(coupes)];
}, selecteur);

for (const { chemin, h1, action, date } of PAGES) {
  test.describe(chemin, () => {
    for (const [nom, largeur, hauteur] of PREMIERS_ECRANS) {
      test(`${nom} : un seul bouton ambre, « ${action[0]} », entier dans le premier écran, et l’ambre nulle part ailleurs`, async ({ page }) => {
        await ouvrir(page, chemin, largeur, hauteur);
        const lu = await page.evaluate((ambre) => {
          const vus = [...document.querySelectorAll('main, main *')].filter((e) => e.checkVisibility({ visibilityProperty: true }));
          const texteSeul = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
          return {
            surfaces: vus.filter((e) => getComputedStyle(e).backgroundColor === ambre).map((e) => {
              const r = e.getBoundingClientRect();
              return { quoi: [e.textContent.replace(/\s+/g, ' ').trim(), e.getAttribute('href')], haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right };
            }),
            textes: vus.filter((e) => texteSeul(e) && getComputedStyle(e).color === ambre).map((e) => e.textContent.trim().slice(0, 40)),
            bords: vus.filter((e) => { const s = getComputedStyle(e); return ['Top', 'Right', 'Bottom', 'Left'].some((c) => parseFloat(s[`border${c}Width`]) > 0 && s[`border${c}Style`] !== 'none' && s[`border${c}Color`] === ambre); }).map((e) => e.className),
          };
        }, AMBRE);
        expect(lu.surfaces.map((s) => s.quoi)).toEqual([action]);
        const [bouton] = lu.surfaces;
        expect(bouton.haut, 'le bouton dans le premier écran').toBeGreaterThan(0);
        expect(bouton.bas, 'le bouton dans le premier écran').toBeLessThanOrEqual(hauteur);
        expect(bouton.gauche).toBeGreaterThanOrEqual(0);
        expect(bouton.droite).toBeLessThanOrEqual(largeur);
        expect(bouton.bas - bouton.haut).toBeGreaterThanOrEqual(48);
        expect(lu.textes, 'du texte ambre').toEqual([]);
        expect(lu.bords, 'un bord ambre').toEqual([]);
      });
    }

    for (const [nom, largeur, hauteur] of FORMATS) {
      test(`${nom} : chaque texte à 4,5:1 sur ce qui est peint derrière lui`, async ({ page }) => {
        await ouvrir(page, chemin, largeur, hauteur);
        await chargerLesImages(page);
        // Deux boîtes de texte débordent sur le filet voisin, où aucune lettre ne passe : les lignes de la carte, qui penche (elle se
        // mesure droite), et le titre de la maquette, plus haut que sa ligne (son filet n’est pas peint, le temps de la mesure).
        await page.evaluate(() => {
          const mesure = new CSSStyleSheet();
          mesure.replaceSync('.carte-poche { transform: none !important; } .maquette__version { border-color: transparent !important; }');
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, mesure];
        });
        // Le grand chiffre d’un titre : la boîte du texte (plus haute que sa ligne) passe sur le filet du chapitre ; il a l’encre et le fond de son titre, mesuré, lui.
        const mesures = await mesurerAuPixel(page, '.entete, .pied, .numero b');
        expect(mesures.length).toBeGreaterThan(20);
        expect(lignesTropFaibles(mesures)).toEqual([]);
      });
    }

    test('le grand titre, puis la feuille : sa date, et un titre à la fois en descendant', async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      await expect(page.locator('h1')).toHaveCount(1);
      expect(normaliser(await page.locator('h1').innerText())).toBe(h1);
      // Le titre est sur la table, la date sur la feuille, la première de la page.
      await expect(page.locator('.scene h1')).toHaveCount(1);
      await expect(page.locator('.feuille').first().locator('.document__date')).toHaveCount(1);
      const fiche = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph'].find((n) => n.url === `https://baromatch.fr${chemin}`);
      expect(fiche.dateModified).toBe(date);
      const niveaux = await page.locator('main :is(h1, h2, h3, h4)').evaluateAll((l) => l.map((t) => Number(t.tagName[1])));
      expect(niveaux[0]).toBe(1);
      for (const [i, n] of niveaux.entries()) if (i) expect(n, `titre ${i + 1}`).toBeLessThanOrEqual(niveaux[i - 1] + 1);
    });

    test('un titre de chapitre a la lettre de ceux de l’accueil (largeur 100 %, graisse 800) ; la scène garde ses lettres étroites', async ({ page }) => {
      const lettre = (s) => page.locator(s).evaluateAll((l) => [...new Set(l.filter((e) => e.checkVisibility()).map((e) => { const c = getComputedStyle(e); return `${c.fontWeight} ${c.fontStretch}`; }))]);
      for (const [, largeur, hauteur] of FORMATS) {
        await ouvrir(page, '/', largeur, hauteur);
        expect(await lettre('main h2')).toContain('800 100%');
        await ouvrir(page, chemin, largeur, hauteur);
        expect(await lettre('main h2')).toEqual(['800 100%']);
        expect(await lettre('.scene h1 > span')).toEqual(['800 78%']);
      }
    });

    test('l’objet : une image faite pour le site, avec ses mots et sa taille, chargée d’emblée, en AVIF et en WebP, légère', async ({ page }) => {
      const images = [];
      page.on('response', (r) => { if (r.request().resourceType() === 'image') images.push(new URL(r.url()).pathname); });
      await ouvrir(page, chemin, 390, 844);
      const objet = page.locator('.scene picture > img');
      await expect(objet).toHaveCount(1);
      const lu = await objet.evaluate((img) => ({
        alt: img.alt, src: img.getAttribute('src'), pare: img.getAttribute('loading'), l: Number(img.getAttribute('width')), h: Number(img.getAttribute('height')),
        nl: img.naturalWidth, nh: img.naturalHeight, prise: new URL(img.currentSrc).pathname,
        sources: [...img.parentElement.querySelectorAll('source')].map((s) => [s.type, s.getAttribute('srcset').split(' ')[0]]),
      }));
      expect(lu.alt.length, 'ses mots').toBeGreaterThan(20);
      expect(lu.src).toMatch(/^\/img\/carton\/[a-z-]+\.webp$/);
      expect(lu.pare).not.toBe('lazy');
      expect(lu.prise).toMatch(/\.avif$/);
      expect(Math.abs(lu.nl / lu.nh - lu.l / lu.h), 'sa taille réservée a ses proportions').toBeLessThan(0.02);
      for (const [type, adresse] of lu.sources) {
        expect(adresse).toMatch(type === 'image/avif' ? /\.avif$/ : /\.webp$/);
        expect(existsSync(path.join(racine, adresse)), adresse).toBe(true);
        if (type === 'image/avif') expect(statSync(path.join(racine, adresse)).size, adresse).toBeLessThan(26 * 1024);
      }
      expect(images.every((c) => c.startsWith('/img/carton/'))).toBe(true);
    });

    for (const [largeur, hauteur, texte] of [[320, 568, 200], [360, 640, 200], [390, 844, 200], [768, 1024, 200], [1280, 800, 200], [320, 568, 100], [768, 1024, 100], [1024, 768, 100], [1920, 1080, 100]]) {
      test(`à ${largeur} px, texte à ${texte} % : aucun mot coupé, rien ne sort de l’écran, la page ne défile pas de côté`, async ({ page }) => {
        await ouvrir(page, chemin, largeur, hauteur, { texte });
        expect(await motsCoupes(page, 'main :is(h1, h2, h3, strong, b, a, label, button, .feuille__tete p, .scene__phrase)')).toEqual([]);
        const lu = await page.evaluate(() => {
          const ecran = document.documentElement.clientWidth;
          return {
            defile: document.documentElement.scrollWidth > ecran,
            dehors: [...document.querySelectorAll('main *')].filter((e) => e.getClientRects().length && !e.closest('svg, .visuellement-cache, .attente__piege, .scene__fond'))
              .filter((e) => { const r = e.getBoundingClientRect(); return r.left < -0.5 || r.right > ecran + 0.5; }).map((e) => `${e.tagName}.${e.className} « ${e.textContent.trim().slice(0, 30)} »`),
          };
        });
        expect(lu).toEqual({ defile: false, dehors: [] });
      });
    }

    test('au clavier : chaque arrêt se voit, son contour à 3:1 ; chaque lien seul se touche sur 44 px', async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      const arrets = await page.evaluate(() => {
        const nombres = (c) => c.match(/[\d.]+/g).map(Number);
        const lum = (c) => nombres(c).slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        // Le fond derrière un contour : celui de la feuille, du carton ou de la nuit (chaque partie de la page a une couleur sous son image).
        const fond = (e) => { for (let n = e.parentElement; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (/^rgb\(/.test(c)) return c; } return 'rgb(255, 255, 255)'; };
        return [...document.querySelectorAll('main :is(a[href], button, summary, input:not([type="hidden"]))')].filter((e) => e.checkVisibility() && !e.closest('.attente__piege')).map((e) => {
          e.focus({ focusVisible: true });
          const s = getComputedStyle(e);
          const [c, f] = [lum(s.outlineColor), lum(fond(e))].sort((x, y) => y - x);
          const r = e.getBoundingClientRect();
          const seul = e.tagName !== 'A' || e.parentElement.textContent.replace(/\s+/g, ' ').trim() === e.textContent.replace(/\s+/g, ' ').trim();
          return { quoi: `${e.tagName.toLowerCase()} « ${(e.textContent || e.name).replace(/\s+/g, ' ').trim().slice(0, 36)} »`, contour: s.outlineStyle !== 'none' ? parseFloat(s.outlineWidth) : 0, rapport: (c + 0.05) / (f + 0.05), seul, l: r.width, h: r.height };
        });
      });
      expect(arrets.length).toBeGreaterThan(2);
      expect(arrets.filter((a) => a.contour < 2).map((a) => a.quoi), 'sans contour').toEqual([]);
      expect(arrets.filter((a) => a.rapport < 3).map((a) => `${a.quoi} : ${a.rapport.toFixed(2)}:1`)).toEqual([]);
      expect(arrets.filter((a) => a.seul && !/checkbox/.test(a.quoi) && !/^input « majeur/.test(a.quoi) && (a.h < 43.5 || a.l < 43.5)).map((a) => `${a.quoi} : ${Math.round(a.l)} × ${Math.round(a.h)} px`)).toEqual([]);
    });

    test('« réduire les animations » : rien ne bouge et tout est là ; sinon tout est posé en moins de deux secondes ; rien ne saute (CLS 0)', async ({ page }) => {
      await page.route('**/fonts/bricolage-grotesque.woff2', (route) => route.abort());
      await page.addInitScript(() => {
        window.decalages = 0;
        new PerformanceObserver((liste) => { for (const e of liste.getEntries()) if (!e.hadRecentInput) window.decalages += e.value; }).observe({ type: 'layout-shift', buffered: true });
      });
      const animations = () => page.evaluate(() => document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.effect.getComputedTiming().endTime));
      for (const [, largeur, hauteur] of FORMATS) {
        await ouvrir(page, chemin, largeur, hauteur);
        expect(await animations(), 'une animation avec « réduire »').toEqual([]);
        expect(await page.locator('.scene :is(h1, img, .scene__bouton)').evaluateAll((l) => l.map((e) => { let o = 1; for (let n = e; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; }))).toEqual([1, 1, 1]);
        await ouvrir(page, chemin, largeur, hauteur, { mouvement: 'no-preference' });
        for (const fin of await animations()) expect(fin).toBeLessThanOrEqual(2000);
        await chargerLesImages(page);
        expect(await page.evaluate(() => window.decalages), `${largeur} px`).toBeLessThan(0.001);
      }
    });

    test('aucun script, rien d’un autre site, et la feuille commune des quatre pages, qu’aucune autre page ne charge', async ({ page, baseURL }) => {
      const demandes = [];
      page.on('request', (r) => demandes.push(r.url()));
      await ouvrir(page, chemin, 390, 844);
      await chargerLesImages(page);
      expect(demandes.filter((u) => new URL(u).origin !== new URL(baseURL).origin)).toEqual([]);
      await expect(page.locator('script:not([type="application/ld+json"])')).toHaveCount(0);
      await expect(page.locator('html')).toHaveClass('jour');
      await expect(page.locator('body')).toHaveClass(/^carton /);
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0A0B10');
      expect(await page.$$eval('link[rel="stylesheet"]', (l) => l.map((x) => x.getAttribute('href')))).toEqual(['/styles.css', '/carton.css', FEUILLE]);
      const siennes = PAGES.map((p) => p.chemin.slice(1));
      for (const f of readdirSync(racine).filter((x) => x.endsWith('.html') && !siennes.includes(x))) expect(lire(f), f).not.toContain(FEUILLE);
    });

    test('sur papier et en contraste élevé : aucun mot blanc sur du papier blanc, aucune encre fondue dans la photo', async ({ page }) => {
      await ouvrir(page, chemin, 794, 1123);
      await page.emulateMedia({ media: 'print' });
      // Une imprimante ne peint pas les fonds : chaque texte est à l’encre (le bouton garde la sienne).
      const pales = await page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.checkVisibility() && !e.closest('.visuellement-cache') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
        .filter((e) => { const [r, v, b] = getComputedStyle(e).color.match(/[\d.]+/g).map(Number); return r + v + b > 330; }).map((e) => `${e.className || e.tagName} « ${e.textContent.trim().slice(0, 30)} »`));
      expect(pales).toEqual([]);
      await page.emulateMedia({ media: 'screen', forcedColors: 'active' });
      expect(await page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.checkVisibility() && e.textContent.trim() && getComputedStyle(e).mixBlendMode !== 'normal').map((e) => e.className))).toEqual([]);
    });

    test('rien de ce qu’on ne dit jamais, et le tutoiement, dans la page comme dans les mots de ses images', async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      const texte = normaliser(await page.locator('main').textContent());
      const mots = (await page.$$eval('main img', (i) => i.map((x) => x.alt))).join(' ');
      for (const lu of [texte, mots]) {
        expect(lu).not.toMatch(/!|%/);
        expect(lu.replace('Vous passez bien ce match ?', '')).not.toMatch(/\bvous\b|\bvotre\b|\bvos\b/i);
        expect(lu).not.toMatch(/Soir de Match/);
        expect(lu).not.toMatch(/happy[\s-]*hour|tournée|verre offert|\b(?:bières?|pintes?|cocktails?|comptoir)\b/i);
      }
    });
  });
}

// ---------- Ce que chaque page met en grand ----------

// La taille, en pixels, du plus grand texte peint dans un élément : celle de l’élément qui porte les mots, pas d’une boîte autour.
const taille = (page, selecteur) => page.locator(selecteur).first().evaluate((e) => Math.max(...[e, ...e.querySelectorAll('*')]
  .filter((x) => x.checkVisibility() && [...x.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((x) => parseFloat(getComputedStyle(x).fontSize))));

test('testeurs : « 14 jours » est le plus grand texte de la feuille, dans sa phrase, sur une bande de nuit', async ({ page }) => {
  for (const [, largeur, hauteur] of FORMATS) {
    await ouvrir(page, TESTEURS, largeur, hauteur);
    const lu = await page.evaluate(() => {
      const jours = document.querySelector('#comment + ol b');
      const autres = [...document.querySelectorAll('.feuille *')].filter((e) => e !== jours && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
      return { texte: jours.textContent, taille: parseFloat(getComputedStyle(jours).fontSize), autres: Math.max(...autres.map((e) => parseFloat(getComputedStyle(e).fontSize))), phrase: jours.closest('li').textContent, fond: getComputedStyle(jours.closest('li')).backgroundColor };
    });
    expect(normaliser(lu.texte)).toBe('14 jours');
    expect(lu.taille, `${largeur} px`).toBeGreaterThanOrEqual(104);
    expect(lu.taille).toBeGreaterThan(lu.autres * 1.5);
    expect(normaliser(lu.phrase)).toContain('Tu gardes l’appli et tu t’en sers pendant au moins 14 jours d’affilée : Google demande');
    expect(lu.fond).toBe('rgb(10, 11, 16)');
  }
});

test('testeurs : au téléphone, le titre, la phrase et le bouton sont imprimés sur l’écran de la maquette', async ({ page }) => {
  for (const [largeur, hauteur] of [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932]]) {
    await ouvrir(page, TESTEURS, largeur, hauteur);
    const lu = await page.evaluate(() => {
      const boite = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { g: r.left, h: r.top, d: r.right, b: r.bottom, l: r.width }; };
      const img = boite('.scene img');
      const hauteurImage = document.querySelector('.scene img').getBoundingClientRect().height;
      // La fenêtre de la maquette dans l’image (img/carton/telephone.avif), en parts de l’image.
      const ecran = { g: img.g + img.l * 0.182, d: img.g + img.l * 0.825, h: img.h + hauteurImage * 0.079, b: img.h + hauteurImage * 0.822 };
      return { ecran, dedans: ['.scene h1', '.scene .scene__phrase', '.scene .scene__bouton'].map((s) => ({ s, ...boite(s) })) };
    });
    for (const d of lu.dedans) {
      expect(d.g, `${largeur} px, ${d.s} : à gauche`).toBeGreaterThanOrEqual(lu.ecran.g - 1);
      expect(d.d, `${largeur} px, ${d.s} : à droite`).toBeLessThanOrEqual(lu.ecran.d + 1);
      expect(d.h, `${largeur} px, ${d.s} : en haut`).toBeGreaterThanOrEqual(lu.ecran.h - 1);
      expect(d.b, `${largeur} px, ${d.s} : en bas`).toBeLessThanOrEqual(lu.ecran.b + 1);
    }
  }
});

// Qui tape « bar qui diffuse le match ce soir » lit d’abord quoi faire, tout de suite, puis pourquoi. Aucun bar n’est publié : le guide ne
// promet aucune liste, dit où en est Baromatch, et commence par ce qui marche ce soir, la carte du téléphone et un coup de fil.
test('guide : il répond d’abord, dans les mots qu’on tape, et ne promet aucun bar', async ({ page }) => {
  await ouvrir(page, GUIDE, 390, 844);
  const description = await page.locator('meta[name="description"]').getAttribute('content');
  for (const [ou, texte] of [['le titre', await page.title()], ['la description', description], ['le h1', await page.locator('h1').textContent()]]) {
    expect(normaliser(texte), ou).toMatch(/un bar qui diffuse le match ce soir/i);
    expect(normaliser(texte), ou).not.toMatch(/(?<!\p{L})(?:liste|carte|tous les bars|les meilleurs|nos bars|à Paris)(?!\p{L})/iu);
  }
  expect(normaliser(await page.locator('.scene__phrase').textContent())).toBe('Cherche « bar sportif » autour de toi, et appelle. Un écran ne suffit pas.');
  expect(normaliser(await page.locator('.document__chapeau').textContent())).toContain('Baromatch cherche ses premiers bars à Paris. En attendant, voici comment trouver un bar qui le diffuse ce soir');
  expect((await page.locator('section[aria-labelledby="chercher"] .lignes strong').allTextContents()).map(normaliser))
    .toEqual(['Sur la carte de ton téléphone,', 'Sur Baromatch,', 'Auprès des bars eux-mêmes :', 'Autour de toi :']);
});

test('guide : quatre étapes numérotées, que « En bref » ouvre d’un toucher', async ({ page }) => {
  await ouvrir(page, GUIDE, 390, 844);
  const bref = await page.locator('#en-bref + ol a').evaluateAll((l) => l.map((a) => [a.getAttribute('href'), a.querySelector('strong').textContent.replace(/[\s\u00a0]+/g, ' ').trim()]));
  expect(bref).toEqual([['#quand', 'Sache quand se joue le match,'], ['#chercher', 'Cherche les bars qui l’annoncent,'], ['#verifier', 'Vérifie avant de partir :'], ['#le-soir', 'Arrive avant le coup d’envoi,']]);
  const titres = await page.locator('main h2').evaluateAll((l) => l.map((h) => [h.id, h.textContent]));
  expect(titres.map(([id, t]) => [id, normaliser(t)])).toEqual([
    ['en-bref', 'En bref'], ['quand', '1. Savoir quand se joue le match'], ['chercher', '2. Chercher les bars qui diffusent ce match'],
    ['verifier', '3. Vérifier avant de partir'], ['le-soir', '4. Le soir du match'], ['baromatch', 'Ce que Baromatch fera pour toi'], ['bars', 'Tu tiens un bar qui diffuse les matchs ?'],
  ]);
  for (const id of ['quand', 'chercher', 'verifier', 'le-soir']) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator(`#en-bref + ol a[href="#${id}"]`).click();
    await expect(page.locator(`#${id}`), id).toBeInViewport();
  }
});

test('guide : les trois questions sur une carte qui tient sur un écran de téléphone, d’où elles viennent écrit en bas', async ({ page }) => {
  for (const [largeur, hauteur] of [[360, 740], [390, 844], [430, 932]]) {
    await ouvrir(page, GUIDE, largeur, hauteur);
    const carte = page.locator('.carte-poche');
    await expect(carte).toHaveCount(1);
    expect((await carte.locator('li strong').allTextContents()).map(normaliser)).toEqual(['Vous passez bien ce match ?', 'Sur quel écran, et avec le son ?', 'Il y aura de la place ?']);
    expect(normaliser(await carte.textContent())).toContain('Un coup de fil évite une soirée ratée. Trois questions suffisent :');
    expect(normaliser(await carte.textContent())).toMatch(/baromatch\.fr$/);
    // Le bandeau du bas prend 49 px, son fondu 20 : la carte entière se voit au-dessus.
    expect((await carte.boundingBox()).height, `${largeur} px`).toBeLessThanOrEqual(hauteur - 76);
  }
});

test('guide : les huit clubs en disques (les insignes de l’appli, écrits par « npm run cadre »), les compétitions en lignes, celles du pied et la Coupe de France', async ({ page }) => {
  await ouvrir(page, GUIDE, 390, 844);
  const liens = (s) => page.locator(s).evaluateAll((l) => l.map((a) => [a.getAttribute('href'), a.textContent.trim()]));
  const clubs = await liens('main a[href^="/matchs/club/"]');
  expect(clubs).toEqual(await liens('.pied a[href^="/matchs/club/"]'));
  expect(clubs).toHaveLength(8);
  // La Coupe de France ne joue que quelques semaines par an : elle est ici et dans « La semaine », pas au pied de chaque page.
  const competitions = await liens('main a[href^="/matchs/competition/"]');
  const coupe = '/matchs/competition/coupe-de-france/';
  expect(competitions.filter(([href]) => href !== coupe)).toEqual(await liens('.pied a[href^="/matchs/competition/"]'));
  expect(competitions.filter(([href]) => href === coupe)).toEqual([[coupe, 'Coupe de France']]);
  expect(competitions).toHaveLength(9);
  // Chaque disque est celui du générateur : un insigne refait dans l’appli se refait ici.
  const html = lire(GUIDE.slice(1));
  for (const [href, nom] of clubs) expect(html, nom).toContain(insigne({ cle: href.split('/')[3], nom }, { taille: 48, fond: 'light' }));
  const tailles = await page.locator('main a[href^="/matchs/club/"], main a[href^="/matchs/competition/"]').evaluateAll((l) => l.map((a) => { const r = a.getBoundingClientRect(); return Math.min(r.width, r.height); }));
  expect(Math.min(...tailles)).toBeGreaterThanOrEqual(44);
});

test('choisir : « Aucun bar ne paie pour passer devant un autre. » en affiche, sur la table ; les refus en grandes phrases', async ({ page }) => {
  for (const [, largeur, hauteur] of FORMATS) {
    await ouvrir(page, CHOISIR, largeur, hauteur);
    const affiche = page.locator('.nappe h2#ordre + p > strong');
    expect(normaliser(await affiche.innerText())).toBe('Aucun bar ne paie pour passer devant un autre.');
    const boite = await affiche.boundingBox();
    // L’affiche prend la largeur, et tient sur un écran.
    expect(boite.width, `${largeur} px`).toBeGreaterThan(largeur === 390 ? 330 : 1000);
    expect(boite.height).toBeLessThan(hauteur * 0.62);
    expect(await taille(page, '.nappe h2#ordre + p > strong')).toBeGreaterThan(largeur === 390 ? 80 : 130);
    expect(await taille(page, '#refus + ul > li > strong')).toBeGreaterThanOrEqual(largeur === 390 ? 30 : 44);
  }
});

// Du petit téléphone à la tablette debout, l’objet a sa place à lui. haut et bas : où commence et finit le carton dans sa photo (le reste est de la nuit).
for (const [nom, chemin, haut, bas] of [['choisir', CHOISIR, 0.046, 0.961], ['capitaines', CAPITAINES, 0.076, 0.894]]) {
  test(`${nom} : l’objet ne passe ni sous le titre ni sous la phrase, du petit téléphone à la tablette`, async ({ page }) => {
    for (const [largeur, hauteur] of [[320, 640], [390, 664], [390, 844], [600, 960], [768, 1024], [899, 1200]]) {
      await ouvrir(page, chemin, largeur, hauteur);
      const [titre, phrase, photo] = await Promise.all(['h1', '.scene__phrase', '.objet-carton img'].map((s) => page.locator(`.scene ${s}`).boundingBox()));
      expect(photo.y + haut * photo.height - (titre.y + titre.height), `${largeur} px, sous le titre`).toBeGreaterThanOrEqual(8);
      expect(phrase.y - (photo.y + bas * photo.height), `${largeur} px, au-dessus de la phrase`).toBeGreaterThanOrEqual(8);
      expect(photo.width, `${largeur} px, l’objet se voit`).toBeGreaterThan(largeur * 0.33);
    }
  });
}

test('capitaines : « Pas d’objectif, pas d’obligation, pas d’argent. » en grand, et le mail part avec l’objet que la page donne', async ({ page }) => {
  for (const [, largeur, hauteur] of FORMATS) {
    await ouvrir(page, CAPITAINES, largeur, hauteur);
    const lignes = page.locator('#jamais + p span');
    expect((await lignes.allTextContents()).map(normaliser)).toEqual(['Pas d’objectif,', 'pas d’obligation,', 'pas d’argent.']);
    expect(await taille(page, '#jamais + p')).toBeGreaterThan(64);
  }
  const { searchParams, pathname, protocol } = new URL(await page.locator('.scene__bouton').getAttribute('href'));
  expect([protocol, pathname, [...searchParams]]).toEqual(['mailto:', 'contact@baromatch.fr', [['subject', 'Capitaine – ton club']]]);
  // L’objet est écrit aussi, pour qui écrit d’ailleurs ; et l’adresse se lit.
  expect(normaliser(await page.locator('#te-proposer + p').innerText())).toBe('Écris à contact@baromatch.fr, avec l’objet « Capitaine – ton club ». Dis-nous seulement :');
});

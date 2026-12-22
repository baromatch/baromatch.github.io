// Les pages en anglais, dans un navigateur : ce qu’on touche et ce qu’on voit d’abord. Paris en carton : la pièce touchée (au doigt ou
// au clavier) mène à ce qu’on trouve autour d’elle, dans la page, ou à ses bars, et la ligne s’allume ; le bouton est entier sur le
// premier écran d’un petit téléphone ; le sous-bock d’un match compte en anglais ; rien ne sort de l’écran, texte agrandi compris.
import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple, MAINTENANT_DU_SCENARIO } from './outils/site-genere.mjs';

const MATCH = '/en/matches/psg-barca-2026-10-24/';
const PAGES = ['/en/', MATCH, '/en/champions-league/', '/en/premier-league/'];
let dossier;
let serveur;
const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => { const { port } = sonde.address(); sonde.close(() => resoudre(port)); });
});
test.beforeAll(async () => {
  test.setTimeout(90_000);
  dossier = mkdtempSync(path.join(tmpdir(), 'anglais-scenes-'));
  await construireLeSiteDExemple(dossier, { rendu: null });
  serveur = await demarrerServeur(await portLibre(), -1, { dossier });
});
test.afterAll(async () => {
  await serveur?.arreter();
  rmSync(dossier, { recursive: true, force: true });
});
const ouvrir = async (browser, chemin, options = {}) => {
  const contexte = await browser.newContext({ viewport: { width: 390, height: 664 }, locale: 'en-GB', timezoneId: 'Europe/Paris', reducedMotion: 'reduce', ...options });
  const onglet = await contexte.newPage();
  await onglet.clock.setFixedTime(MAINTENANT_DU_SCENARIO);
  await onglet.goto(`${serveur.adresse}${chemin}`);
  await onglet.evaluate(() => document.fonts.ready);
  return { contexte, onglet };
};

test('Paris en carton : la pièce touchée mène à ce qu’on trouve autour, et la ligne s’allume ; une pièce allumée mène à ses bars', async ({ browser }) => {
  const { contexte, onglet } = await ouvrir(browser, '/en/');
  const piece = (nom) => onglet.locator('.ville a').and(onglet.getByRole('link', { name: nom }));
  // Le 18e : aucun bar.
  await piece(/^18th: Montmartre, Barbès$/).focus();
  await onglet.keyboard.press('Enter');
  await expect(onglet).toHaveURL(/\/en\/#paris-18$/);
  const ligne = onglet.locator('#paris-18');
  await expect(ligne).toBeInViewport();
  await expect(ligne).toContainText('Montmartre');
  expect(await ligne.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color])).toEqual(['rgb(10, 11, 16)', 'rgb(247, 247, 249)']);
  // Le 11e en a un : sa pièce est allumée, et mène au bar.
  await piece(/^11th: Oberkampf, Bastille · 1 bar$/).focus();
  await onglet.keyboard.press('Enter');
  await expect(onglet.locator('#paris-11')).toBeInViewport();
  await expect(onglet.locator('.lieu', { has: onglet.locator('#paris-11') })).toContainText('Le Zinc des Amis');
  // Vingt pièces, vingt noms différents.
  const noms = await onglet.locator('.ville a').evaluateAll((l) => l.map((a) => a.getAttribute('aria-label')));
  expect(new Set(noms).size).toBe(20);
  await contexte.close();
});

test('un petit téléphone (390 × 664, Safari et ses barres) : le titre, l’objet et « Notify me » entiers sur le premier écran', async ({ browser }) => {
  for (const chemin of PAGES) {
    const { contexte, onglet } = await ouvrir(browser, chemin);
    const bouton = await onglet.locator('.scene__bouton').boundingBox();
    expect(bouton.y + bouton.height, chemin).toBeLessThanOrEqual(664);
    expect(bouton.height, chemin).toBeGreaterThanOrEqual(44);
    await expect(onglet.getByRole('heading', { level: 1 }), chemin).toBeInViewport({ ratio: 1 });
    await onglet.locator('.scene__bouton').click();
    await expect(onglet.getByLabel('Your email'), chemin).toBeInViewport();
    await contexte.close();
  }
});

test('le sous-bock d’un match compte en anglais, l’affiche dit « 9:00 pm », et un lecteur d’écran entend une phrase', async ({ browser }) => {
  const { contexte, onglet } = await ouvrir(browser, MATCH);
  // Vendredi 23 octobre, 10 h à Paris ; samedi 24, 21 h : un jour et onze heures.
  await expect(onglet.locator('.decompte > span').first()).toHaveText('Kick-off in 1\u00a0d\u00a011\u00a0h');
  await expect(onglet.locator('.reste__mots')).toHaveText('in1d11h');
  expect(await onglet.locator('.scene .belle .heure g:last-of-type text').allTextContents()).toEqual(['9:00', 'pm']);
  await expect(onglet.getByRole('heading', { level: 1 })).toHaveAccessibleName(/^PSG v Barcelona ?: where to watch it in Paris$/);
  await contexte.close();
});

for (const [nom, options] of [['320 px', { viewport: { width: 320, height: 640 } }], ['768 px', { viewport: { width: 768, height: 1024 } }], ['1440 px', { viewport: { width: 1440, height: 900 } }], ['390 px, texte à 200 %', { viewport: { width: 390, height: 844 }, agrandi: true }]]) {
  test(`rien ne sort de l’écran : ${nom}`, async ({ browser }) => {
    for (const chemin of PAGES) {
      const { agrandi, ...reste } = options;
      const { contexte, onglet } = await ouvrir(browser, chemin, reste);
      if (agrandi) await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      const large = await onglet.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll('main h1, main h2, main h3, main .rang, main .soir li, main .par-numero li, main .scene__mots > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && (r.left < -1 || r.right > document.documentElement.clientWidth + 1)).map((r) => `${Math.round(r.left)} → ${Math.round(r.right)}`)]);
      expect(large, chemin).toEqual([0]);
      await contexte.close();
    }
  });
}

// Le titre, l’anglais y est plus long, et chaque mot posé à côté de la ville : 24 px d’air au moins autour de chaque ligne, sans une pièce
// dessous. (La ville de la page en français a sa vérification : ville-en-carton.spec.mjs.)
test('à l’ordinateur, aucun texte ne touche la ville : 24 px d’air autour de chaque ligne, de 1024 à 1920 px', async ({ browser }) => {
  test.setTimeout(90_000);
  for (const [largeur, hauteur] of [[1024, 768], [1280, 720], [1366, 768], [1440, 900], [1680, 1050], [1920, 1080]]) {
    const { contexte, onglet } = await ouvrir(browser, '/en/', { viewport: { width: largeur, height: hauteur } });
    const { lignes, touchees } = await onglet.evaluate(() => {
      const AIR = 24;
      const lignes = [];
      const textes = document.createTreeWalker(document.querySelector('.scene'), NodeFilter.SHOW_TEXT);
      while (textes.nextNode()) {
        const noeud = textes.currentNode;
        if (!noeud.data.trim() || noeud.parentElement.closest('.ville, .visuellement-cache')) continue;
        const rang = document.createRange();
        rang.selectNodeContents(noeud);
        for (const r of rang.getClientRects()) if (r.width > 2 && r.bottom > 0 && r.top < innerHeight) lignes.push({ dit: noeud.data.trim().slice(0, 30), r });
      }
      const surUnePiece = (x, y) => document.elementsFromPoint(x, y).some((e) => e.closest('.ville__pieces') && /^(?:path|polygon)$/i.test(e.tagName));
      const touchees = lignes.filter(({ r }) => {
        // Tous les 12 px, et sur chaque bord (la plus petite pièce en fait 80).
        const tousLes12 = (de, a) => [...Array(Math.ceil((a - de) / 12)).keys()].map((n) => de + n * 12).concat(a);
        return tousLes12(r.top - AIR, r.bottom + AIR).some((y) => tousLes12(r.left - AIR, r.right + AIR).some((x) => surUnePiece(x, y)));
      }).map((l) => l.dit);
      return { lignes: lignes.length, touchees };
    });
    expect(lignes, `${largeur} × ${hauteur} : les lignes lues`).toBeGreaterThanOrEqual(6);
    expect(touchees, `${largeur} × ${hauteur}`).toEqual([]);
    // Le contrôle voit bien les pièces : le milieu de la ville en est une.
    expect(await onglet.locator('.ville__pieces').evaluate((v) => { const r = v.getBoundingClientRect(); return document.elementsFromPoint(r.left + r.width * 0.3, r.top + r.height * 0.6).some((e) => e.closest('.ville__pieces')); }), `${largeur} × ${hauteur}`).toBe(true);
    await contexte.close();
  }
});

// « Champions League » est le plus long mot du menu : au téléphone, à chaque taille de texte, il tient entier, sans toucher « For bars »,
// et le titre de la page commence sous le menu, sur un rang comme sur deux.
test('le menu au téléphone, texte de 100 à 200 % : aucun mot coupé ni couvert, le titre dessous', async ({ browser }) => {
  test.setTimeout(90_000);
  for (const largeur of [320, 360, 375, 390, 412, 640]) {
    for (const chemin of ['/en/', MATCH]) {
      const { contexte, onglet } = await ouvrir(browser, chemin, { viewport: { width: largeur, height: 800 } });
      for (const texte of [100, 106, 112, 125, 143, 150, 200]) {
        await onglet.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; return new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); }); }, texte);
        const lu = await onglet.evaluate(() => {
          const mots = [...document.querySelectorAll('.entete .menu__lien')].map((a) => {
            const rang = document.createRange();
            rang.selectNodeContents(a);
            const r = [...rang.getClientRects()];
            const cible = a.getBoundingClientRect();
            return { g: Math.min(...r.map((x) => x.left)), d: Math.max(...r.map((x) => x.right)), h: Math.min(...r.map((x) => x.top)), b: Math.max(...r.map((x) => x.bottom)), large: cible.width, haut: cible.height };
          });
          const proches = [];
          mots.forEach((a, i) => mots.slice(i + 1).forEach((z, j) => { if (a.h < z.b - 1 && z.h < a.b - 1 && Math.max(z.g - a.d, a.g - z.d) < 4) proches.push([i, i + 1 + j]); }));
          return {
            combien: mots.length, proches, dehors: mots.filter((m) => m.g < 0 || m.d > innerWidth).length, etroits: mots.filter((m) => m.large < 44 || m.haut < 43.5).length,
            titreDessous: document.querySelector('h1').getBoundingClientRect().top >= Math.max(...mots.map((m) => m.b)),
          };
        });
        expect(lu, `${chemin} à ${largeur} px, texte à ${texte} %`).toEqual({ combien: 4, proches: [], dehors: 0, etroits: 0, titreDessous: true });
      }
      await contexte.close();
    }
  }
});

// Une feuille ouverte sur deux pages : aucune des deux ne reste à moitié vide à côté de l’autre. Une vraie semaine, sans bar (celle du
// budget de vitesse) : les pages les plus longues.
test('à l’ordinateur, deux pages côte à côte se finissent presque ensemble', async ({ browser }) => {
  test.setTimeout(120_000);
  const reel = mkdtempSync(path.join(tmpdir(), 'anglais-scenes-'));
  let sonServeur;
  try {
    await construireLeSiteDExemple(reel, { source: `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`, maintenant: Date.parse('2026-12-21T15:30:00Z'), rendu: null });
    sonServeur = await demarrerServeur(await portLibre(), -1, { dossier: reel });
    for (const chemin of ['/en/', '/en/premier-league/', '/en/champions-league/']) {
      const contexte = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const onglet = await contexte.newPage();
      await onglet.goto(`${sonServeur.adresse}${chemin}`);
      await onglet.evaluate(() => document.fonts.ready);
      const pages = await onglet.locator('.feuille__page').evaluateAll((liste) => liste.map((page) => {
        const r = [...page.children].map((e) => e.getBoundingClientRect()).filter((b) => b.height);
        return Math.round(Math.max(...r.map((b) => b.bottom)) - Math.min(...r.map((b) => b.top)));
      }));
      expect(pages.length % 2, chemin).toBe(0);
      expect(pages.length, chemin).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < pages.length; i += 2) {
        const [gauche, droite] = pages.slice(i, i + 2);
        expect(Math.min(gauche, droite) / Math.max(gauche, droite), `${chemin}, rangée ${i / 2 + 1} : ${gauche} px à gauche, ${droite} px à droite`).toBeGreaterThan(0.75);
      }
      await contexte.close();
    }
  } finally {
    await sonServeur?.arreter();
    rmSync(reel, { recursive: true, force: true });
  }
});

// Les pages en anglais, dans un navigateur : ce qu’on touche et ce qu’on voit d’abord. Paris en carton : la pièce touchée (au doigt ou
// au clavier) mène à ce qu’on trouve autour d’elle, dans la page, ou à ses bars, et la ligne s’allume ; le bouton est entier sur le
// premier écran d’un petit téléphone ; le sous-bock d’un match compte en anglais ; rien ne sort de l’écran, texte agrandi compris.
import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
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
  await expect(onglet.locator('.decompte > span').first()).toHaveText('Kick-off in 1\u00a0d 11\u00a0h'.replace(' 11', '\u00a011'));
  await expect(onglet.locator('.reste__mots')).toHaveText('in1d11h');
  expect(await onglet.locator('.scene .belle .heure g:last-of-type text').allTextContents()).toEqual(['9:00', 'pm']);
  await expect(onglet.getByRole('heading', { level: 1 })).toHaveAccessibleName('PSG v Barcelona : where to watch it in Paris'.replace(' :', ':'));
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

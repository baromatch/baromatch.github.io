// L’affiche de la semaine, d’un toucher : s’imprimer, et partir chez un bar (generateur/affiche.mjs, partage.mjs).
// - Le bloc « Partager » du site est au-dessus de la feuille, à côté du bouton « Imprimer l’affiche » : le bouton du téléphone quand il existe,
//   sinon WhatsApp ; puis le lien à copier. Il n’est pas sur les deux autres affiches (celle d’un bar, la feuille du patron).
// - Les deux scripts de la page (imprimer.js, partage.js) écoutent le même bouton : la fenêtre d’impression ne s’ouvre qu’une fois.
// - Sa raison d’être liée, écrite sur la page : l’adresse ne change pas, l’affiche s’y refait.
import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple } from './outils/site-genere.mjs';

const AFFICHE = '/matchs/affiche/';
const AUTRES = ['/bar/le-zinc-des-amis-paris-11/affiche/', '/matchs/affiche/pour-le-patron/'];
const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => { const { port } = sonde.address(); sonde.close(() => resoudre(port)); });
});
let dossier;
let serveur;
test.beforeAll(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'affiche-qui-circule-'));
  await construireLeSiteDExemple(dossier, { rendu: null });
  serveur = await demarrerServeur(await portLibre(), -1, { dossier });
});
test.afterAll(async () => {
  await serveur?.arreter();
  rmSync(dossier, { recursive: true, force: true });
});
const ouvrir = async (onglet, chemin = AFFICHE) => {
  await onglet.goto(`${serveur.adresse}${chemin}`);
  await onglet.evaluate(() => document.fonts.ready);
};

test('un toucher sur « Imprimer l’affiche » ouvre la fenêtre d’impression, une seule fois', async ({ page: onglet }) => {
  await onglet.addInitScript(() => { window.impressions = 0; window.print = () => { window.impressions += 1; }; });
  for (const chemin of [AFFICHE, ...AUTRES]) {
    await ouvrir(onglet, chemin);
    await onglet.locator('.scene__bouton[data-imprimer]').click();
    expect(await onglet.evaluate(() => window.impressions), chemin).toBe(1);
  }
});

test('au téléphone, un toucher sur « Partager » envoie l’adresse de l’affiche et ce qu’elle est', async ({ browser }) => {
  const contexte = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const onglet = await contexte.newPage();
  await onglet.addInitScript(() => { window.envois = []; navigator.share = async (envoi) => { window.envois.push(envoi); }; });
  await ouvrir(onglet);
  const partager = onglet.getByRole('button', { name: 'Partager', exact: true });
  // Sans défiler : il est au-dessus de la feuille, à côté du bouton d’impression.
  await expect(partager).toBeInViewport({ ratio: 1 });
  await partager.click();
  const envois = await onglet.evaluate(() => window.envois);
  expect(envois).toHaveLength(1);
  expect(envois[0].url).toBe(`https://baromatch.fr${AFFICHE}`);
  expect(envois[0].text.replace(/\u00a0/g, ' ')).toBe('L’affiche des matchs de la semaine, prête à imprimer pour ton bar. Gratuite, sans compte.');
  await contexte.close();
});

test('sans script, l’affiche part quand même : WhatsApp et son adresse restent, aucun bouton mort', async ({ browser }) => {
  const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const onglet = await contexte.newPage();
  await onglet.goto(`${serveur.adresse}${AFFICHE}`);
  await expect(onglet.getByRole('link', { name: 'Envoyer sur WhatsApp' })).toBeVisible();
  await expect(onglet.locator('.partage__lien')).toBeVisible();
  await expect(onglet.locator('main button:visible')).toHaveCount(0);
  await contexte.close();
});

test('elle dit pourquoi garder son adresse, et mène à la page de ceux qui tiennent un site', async ({ page: onglet }) => {
  await ouvrir(onglet);
  await expect(onglet.getByText('L’adresse de cette page ne change pas : l’affiche s’y refait toute seule avec les matchs des sept jours suivants.')).toHaveCount(1);
  await expect(onglet.locator('main a[href="/matchs/pour-ton-site/"]')).toHaveCount(1);
});

test('les deux autres affiches n’ont pas le bloc « Partager » ; imprimée, la feuille reste seule', async ({ page: onglet }) => {
  for (const chemin of AUTRES) {
    await ouvrir(onglet, chemin);
    await expect(onglet.locator('.partage')).toHaveCount(0);
  }
  await ouvrir(onglet);
  await expect(onglet.locator('.partage')).toHaveCount(1);
  await onglet.emulateMedia({ media: 'print' });
  await expect(onglet.locator('.partage')).toBeHidden();
  await expect(onglet.locator('.affiche')).toBeVisible();
});

test('sur le bois, chaque mot du bloc se lit, même ce qu’il répond, et chaque geste a 44 px', async ({ page: onglet }) => {
  await onglet.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { if (window.refuser) throw new Error('non'); } } });
  });
  // Le bois est sombre : une encre claire (au moins 170 sur 255 par couleur, et presque pleine).
  const claire = async (mot, quoi) => {
    const [r, v, b, force = 1] = await mot.evaluate((el) => getComputedStyle(el).color.match(/\d+(\.\d+)?/g).map(Number));
    expect(Math.min(r, v, b) * force, quoi).toBeGreaterThanOrEqual(170);
  };
  const gestes = onglet.locator('.partage :is(a, button):visible');
  const statut = onglet.locator('.partage__statut');
  const tenir = async (quoi, combien) => {
    expect(await gestes.count(), quoi).toBe(combien);
    for (const geste of await gestes.all()) {
      expect((await geste.boundingBox()).height, quoi).toBeGreaterThanOrEqual(44);
      await claire(geste, quoi);
    }
    expect(await onglet.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), quoi).toBeLessThanOrEqual(0);
  };
  for (const largeur of [320, 390, 1280]) {
    await onglet.setViewportSize({ width: largeur, height: 844 });
    await ouvrir(onglet);
    await tenir(`${largeur} px`, 2);
    const copier = onglet.locator('.partage__copier');
    await copier.click();
    await expect(statut).toHaveText('Lien copié.');
    await claire(statut, `${largeur} px, copié`);
    // Le navigateur refuse : l’adresse se montre, à prendre à la main, et la phrase le dit.
    await onglet.evaluate(() => { window.refuser = true; });
    await copier.click();
    await expect(onglet.locator('.partage__lien')).toBeVisible();
    await expect(statut).not.toHaveText('Lien copié.');
    await claire(statut, `${largeur} px, refusé`);
    await tenir(`${largeur} px, refusé`, 3);
  }
});

// Le coin de la rue, au navigateur : « Hear it », la phrase à dire au bar dite par le téléphone (coin.js). Le bouton n’existe qu’avec une voix
// française installée sur l’appareil : une voix du réseau enverrait la phrase à un tiers. Il dit la phrase de la page, et elle seule.
import { test, expect } from '@playwright/test';
import path from 'node:path';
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

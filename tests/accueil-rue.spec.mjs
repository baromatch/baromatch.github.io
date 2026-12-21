// La rue derrière le premier écran de l’accueil (21 décembre 2026, index.html .ici__rue) : un coin de Paris imaginé, une seule
// vitrine allumée, posé sous les mots et le sous-bock. Elle se dit « Exemple », ne prend aucun toucher, reste légère, et
// laisse lire chaque mot : 4,5:1 sur le pire pixel peint derrière lui (3:1 pour les très grands, « Ici. »).
import { test, expect } from '@playwright/test';
import { statSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { mesurerAuPixel } from './outils/pixels-peints.mjs';

const TAILLES = [[390, 844, '100%'], [360, 740, '200%'], [320, 568, '100%'], [430, 932, '100%'], [600, 900, '100%'], [768, 1024, '100%'], [900, 700, '100%'], [1024, 768, '100%'], [1440, 900, '100%'], [1920, 1080, '100%'], [1440, 900, '200%']];

for (const [largeur, hauteur, taille] of TAILLES) {
  test(`à ${largeur} × ${hauteur}, texte à ${taille} : chaque mot posé sur la rue se lit`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto('/');
    await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, taille);
    await page.locator('.ici__rue img').evaluate((img) => img.decode());
    // Seul le premier écran est mesuré ici : le reste de la page a ses propres vérifications.
    await page.evaluate(() => { for (const e of document.querySelectorAll('main > :not(.ici), body > footer, body > .pied')) e.remove(); });
    const mesures = await mesurerAuPixel(page, '.tableau');
    expect(mesures.length).toBeGreaterThan(6);
    const faibles = mesures.filter((m) => m.rapport < (/ici__reponse/.test(m.quoi) ? 3 : 4.5));
    expect(faibles).toEqual([]);
  });
}

test('la rue se dit « Exemple », à l’œil et au lecteur d’écran, ne prend aucun toucher ; le sous-bock reste devant', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.ici__exemple')).toBeVisible();
  await expect(page.locator('.ici__exemple')).toHaveText('Exemple · rue imaginée');
  const rue = page.locator('.ici__rue img');
  await expect(rue).toHaveAttribute('alt', /imaginé/);
  expect(await page.locator('.ici__rue').evaluate((e) => [getComputedStyle(e).pointerEvents, getComputedStyle(e).zIndex])).toEqual(['none', '-1']);
  // À 200 %, l’étiquette garde son mot, « Exemple ».
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await expect(page.locator('.ici__exemple')).toBeVisible();
  expect(await page.locator('.ici__exemple').innerText()).toBe('Exemple');
});

test('en mouvement réduit, la rue est là d’un coup ; sinon elle s’allume une fois, en deux secondes au plus', async ({ page }) => {
  await page.goto('/');
  const [nom, duree, attente, tours] = await page.locator('.ici__rue').evaluate((e) => { const s = getComputedStyle(e); return [s.animationName, parseFloat(s.animationDuration), parseFloat(s.animationDelay), s.animationIterationCount]; });
  expect(nom).toBe('rue');
  expect(duree + attente).toBeLessThanOrEqual(2);
  expect(tours).toBe('1');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await page.locator('.ici__rue').evaluate((e) => [getComputedStyle(e).animationName, getComputedStyle(e).opacity])).toEqual(['none', '1']);
});

test('deux images légères : 25 Ko au plus au téléphone, 45 Ko à l’ordinateur', () => {
  expect(statSync(path.join(racine, 'img', 'accueil', 'rue-780x1250.webp')).size).toBeLessThanOrEqual(25 * 1024);
  expect(statSync(path.join(racine, 'img', 'accueil', 'rue-1600x1000.webp')).size).toBeLessThanOrEqual(45 * 1024);
});

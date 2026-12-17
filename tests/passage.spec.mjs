// D’une page à l’autre (le cadre commun, styles.css) : un lien du site ouvre la page suivante par un passage (une
// transition de vue entre documents) : la nouvelle page se pose d’un fondu qui monte de quelques pixels, le logo reste
// où il est. Avec « réduire les animations », aucun passage : la page change d’un coup. Le passage n’anime que l’opacité
// et le transform des images des deux pages, et ne dure pas plus d’une demi-seconde.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { couperLAPI } from './outils/invitation.mjs';
import { racine } from './outils/environnement.mjs';

const STYLES = readFileSync(path.join(racine, 'styles.css'), 'utf8');

// Ce que la page dit de son arrivée : l’événement pagereveal porte le passage s’il y en a un.
const noterLePassage = (contexte) => contexte.addInitScript(() => {
  window.addEventListener('pagereveal', (evenement) => { window.__passage = Boolean(evenement.viewTransition); });
});

for (const [mouvement, attendu] of [['no-preference', true], ['reduce', false]]) {
  test(`un lien de l’en-tête, « réduire les animations » ${mouvement === 'reduce' ? 'demandé' : 'pas demandé'} : ${attendu ? 'la page suivante arrive par un passage' : 'aucun passage'}`, async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, reducedMotion: mouvement });
    await noterLePassage(contexte);
    const onglet = await contexte.newPage();
    await couperLAPI(onglet);
    await onglet.goto('/');
    // L’accueil commence sa scène juste après « load » : le clic attend deux images, comme une main.
    await onglet.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await onglet.locator('.menu a[href="/pour-les-bars.html"]').click();
    await onglet.waitForURL('**/pour-les-bars.html');
    await expect.poll(() => onglet.evaluate(() => window.__passage), { timeout: 5000 }).toBe(attendu);
    await contexte.close();
  });
}

test('le passage : seul le logo a un nom, et les images des deux pages ne bougent que par l’opacité et le transform, en moins d’une demi-seconde', () => {
  const bloc = STYLES.slice(STYLES.indexOf('@view-transition'));
  expect(STYLES.match(/@view-transition\s*\{\s*navigation:\s*auto;\s*\}/g)).toHaveLength(1);
  // la règle n’existe qu’à l’intérieur de « pas de réduction des animations »
  expect(STYLES).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*@view-transition \{ navigation: auto; \}/);
  expect([...STYLES.matchAll(/view-transition-name:\s*([\w-]+)/g)].map((m) => m[1])).toEqual(['logo']);
  for (const nom of ['passage-sortie', 'passage-entree']) {
    const images = bloc.match(new RegExp(`@keyframes ${nom} \\{([^@]*?)\\}\\s*\\}`))?.[1] ?? '';
    const proprietes = [...images.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
    expect(proprietes.length).toBeGreaterThan(0);
    expect(proprietes.every((p) => p === 'opacity' || p === 'transform'), `${nom} : ${proprietes}`).toBe(true);
  }
  // la durée et le retard de chaque image, ensemble, sous une demi-seconde
  const animations = [...bloc.matchAll(/::view-transition-(?:old|new)\(root\)\{ animation: (\d+)ms [^;]*?(?: (\d+)ms)? both/g)];
  expect(animations).toHaveLength(2);
  for (const [, duree, retard] of animations) expect(Number(duree) + Number(retard ?? 0)).toBeLessThanOrEqual(500);
});

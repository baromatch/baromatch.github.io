// D’une page à l’autre (le cadre commun, styles.css) : un lien du site ouvre la page suivante par un passage (une
// transition de vue entre documents) : la nouvelle page se pose d’un fondu qui monte de quelques pixels, le logo reste
// où il est, et l’objet de la page voyage : le sous-bock de l’accueil rejoint sa place sur la page de son match (22 décembre
// 2026), Paris en carton rejoint celle de la ville. Trois noms, pas un de plus, chacun à un seul élément par page (deux
// éléments du même nom, et le navigateur renonce au passage). Avec « réduire les animations », aucun passage ni aucun nom : la
// page change d’un coup. Le passage n’anime que l’opacité et le transform des images des deux pages, et ne dure pas plus d’une
// demi-seconde.
import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { couperLAPI } from './outils/invitation.mjs';
import { racine } from './outils/environnement.mjs';
import { auJourDeLAccueil } from './outils/horloge.mjs';

const STYLES = readFileSync(path.join(racine, 'styles.css'), 'utf8');

// Ce que la page qu’on quitte dit de son départ, et la suivante de son arrivée : pageswap et pagereveal portent le passage s’il y en a un.
const noterLePassage = (contexte) => contexte.addInitScript(() => {
  window.addEventListener('pageswap', (evenement) => { sessionStorage.setItem('depart', String(Boolean(evenement.viewTransition))); });
  window.addEventListener('pagereveal', (evenement) => { window.__passage = Boolean(evenement.viewTransition); });
});
const suivreUnLien = async (browser, options) => {
  const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options });
  await noterLePassage(contexte);
  const onglet = await contexte.newPage();
  await couperLAPI(onglet);
  await onglet.goto('/');
  // L’accueil commence sa scène juste après « load » : le clic attend deux images, comme une main.
  await onglet.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  await onglet.locator('.menu a[href="/pour-les-bars.html"]').click();
  await onglet.waitForURL('**/pour-les-bars.html');
  await onglet.waitForFunction(() => window.__passage !== undefined);
  const lu = await onglet.evaluate(() => ({ depart: sessionStorage.getItem('depart') === 'true', arrivee: window.__passage }));
  await contexte.close();
  return lu;
};

test('un lien de l’en-tête : la page suivante arrive par un passage ; aucun avec « réduire les animations »', async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  expect(await suivreUnLien(browser, { baseURL, reducedMotion: 'reduce' })).toEqual({ depart: false, arrivee: false });
  // Le départ demande le passage, à chaque visite. Entre les deux pages, Chrome y renonce parfois de lui-même quand la machine est très
  // chargée (le 22 décembre 2026, jusqu’à 11 clics sur 167 sous une charge de 18, avec les mêmes noms aux mêmes éléments ; aucun sur 346
  // depuis une page sans sous-bock) : le visiteur change de page sans fondu. La visite est alors rejouée, trois fois au plus.
  const arrivees = [];
  do {
    const { depart, arrivee } = await suivreUnLien(browser, { baseURL, reducedMotion: 'no-preference' });
    expect(depart, 'au départ, le passage est demandé').toBe(true);
    arrivees.push(arrivee);
  } while (!arrivees.at(-1) && arrivees.length < 3);
  expect(arrivees, 'à l’arrivée, le passage').toContain(true);
});

// Les noms, dans toutes les feuilles du site : la liste est fermée, et chacun est à l’intérieur de « pas de réduction des
// animations ».
const NOMS = ['logo', 'paris', 'sous-bock'];
test('trois noms voyagent d’une page à l’autre, dans toutes les feuilles du site, jamais avec « réduire les animations »', () => {
  const vus = new Set();
  for (const fichier of readdirSync(racine).filter((f) => f.endsWith('.css'))) {
    const feuille = readFileSync(path.join(racine, fichier), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    // La feuille sans ses blocs « pas de réduction des animations », accolades comptées.
    let dehors = feuille;
    for (let i = dehors.indexOf('@media (prefers-reduced-motion: no-preference)'); i >= 0; i = dehors.indexOf('@media (prefers-reduced-motion: no-preference)')) {
      let k = dehors.indexOf('{', i); let niveau = 0;
      do { if (dehors[k] === '{') niveau += 1; if (dehors[k] === '}') niveau -= 1; k += 1; } while (niveau && k < dehors.length);
      dehors = dehors.slice(0, i) + dehors.slice(k);
    }
    expect(dehors, `${fichier} : un nom de passage hors de « pas de réduction des animations »`).not.toMatch(/view-transition-name/);
    for (const [, nom] of feuille.matchAll(/view-transition-name:\s*([\w-]+)/g)) vus.add(nom);
  }
  expect([...vus].sort()).toEqual(NOMS);
});

// Sur les pages elles-mêmes : un nom, un élément. L’accueil a le logo et son sous-bock (celui du match, ou celui de la marque quand
// il est seul) ; la page d’un match, le logo et le sien.
// (la racine à part : « root » est le nom que le navigateur donne lui-même à toute la page.)
const nommes = (page) => page.evaluate(() => [...document.querySelectorAll('*:not(:root)')].filter((e) => getComputedStyle(e).viewTransitionName !== 'none' && e.checkVisibility()).map((e) => getComputedStyle(e).viewTransitionName).sort());
for (const largeur of [390, 1440]) {
  test(`à ${largeur} px : l’accueil et la page de son match ont chacun un logo et un sous-bock, et rien d’autre qui voyage ; aucun avec « réduire les animations »`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await auJourDeLAccueil(page);
    await page.goto('/');
    await expect(page.locator('[data-sb-soir]')).toBeVisible();
    expect(await nommes(page)).toEqual(['logo', 'sous-bock']);
    // Le sous-bock de la marque, seul (aucun match à venir, ou sans script) : le nom est à lui.
    await page.locator('[data-sb-soir]').evaluate((s) => { s.hidden = true; });
    expect(await nommes(page)).toEqual(['logo', 'sous-bock']);
    const match = await page.locator('a.match').getAttribute('href');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await nommes(page)).toEqual([]);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // La page d’un match à venir de ce dépôt (celui de l’accueil change à chaque passage du robot).
    expect(match).toMatch(/^\/matchs\/[a-z0-9-]+\/$/);
    const dossiers = readdirSync(path.join(racine, 'matchs'), { withFileTypes: true }).filter((d) => d.isDirectory());
    const avecSousBock = dossiers.find((d) => existsSync(path.join(racine, 'matchs', d.name, 'index.html')) && /class="[^"]*\bvoyage\b/.test(readFileSync(path.join(racine, 'matchs', d.name, 'index.html'), 'utf8')));
    await page.goto(`/matchs/${avecSousBock.name}/`);
    expect(await nommes(page)).toEqual(['logo', 'sous-bock']);
  });
}

test('le passage : les images des deux pages ne bougent que par l’opacité et le transform, en moins d’une demi-seconde, l’objet qui voyage aussi', () => {
  const bloc = STYLES.slice(STYLES.indexOf('@view-transition'));
  expect(STYLES.match(/@view-transition\s*\{\s*navigation:\s*auto;\s*\}/g)).toHaveLength(1);
  // la règle n’existe qu’à l’intérieur de « pas de réduction des animations »
  expect(STYLES).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*@view-transition \{ navigation: auto; \}/);
  expect([...STYLES.matchAll(/view-transition-name:\s*([\w-]+)/g)].map((m) => m[1])).toEqual(['logo']);
  // L’objet qui voyage : sa durée, et rien d’autre (son vol, d’une place à l’autre, est celui du navigateur).
  const vol = STYLES.match(/::view-transition-group\(sous-bock\)\{ ([^}]*)\}/)[1];
  expect(vol.trim()).toMatch(/^animation-duration: (\d+)ms; animation-timing-function: [^;]+;$/);
  expect(Number(vol.match(/(\d+)ms/)[1])).toBeLessThanOrEqual(500);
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

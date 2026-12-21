// « Pour les bars » et sa jumelle anglaise, la direction « L'objet » (21 décembre 2026) : ce qui a changé et qui n'a pas
// d'autre test. Chaque règle a son essai, qui échouait avant et passe après.
//   C6  les écrans de la porte et de la Console ne sont pas demandés au premier chargement (la page tient son budget), et
//       arrivent à l'approche, à leur place, à deux fois leur largeur ;
//   C8  le titre grandit avec le texte et reste le plus grand à 200 % ; une heure du tableau reste écrite au repos ; les
//       contours des champs et des commandes tiennent 3:1 ;
//   C3  un seul bouton plein ambre (« Proposer mon bar » du premier écran) ; l'envoi et le bandeau sont de nuit, le texte
//       blanc, du rayon de la capsule, d'au moins 44 px ;
//   B-9 le comptoir de la salle n'est pas ambre (l'ambre n'est qu'aux places) ;
//   D4  « Pour démarrer » est une liste numérotée, pas trois cartes.
// Le serveur est simulé (page.route) : aucun essai n'écrit à l'API de production.
import { test, expect } from '@playwright/test';
import { laPoliceEstLa } from './outils/attente.mjs';
import { lireCouleur, poser, rapport } from './outils/contraste.mjs';

const FR = '/pour-les-bars.html';
const EN = '/en/for-bars/';
const API = 'https://api-production-8ce4.up.railway.app/**';
const AMBRE = 'rgb(255, 177, 61)';
const NUIT = 'rgb(10, 11, 16)';
const BLANC = 'rgb(247, 247, 249)';

// La page finie : la police, la feuille de la suite (pour-les-bars.css) et le formulaire affiché.
const ouvrir = async (page, chemin, largeur = 390, hauteur = 844) => {
  await page.route(API, (route) => route.abort());
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.goto(chemin);
  await page.waitForFunction(laPoliceEstLa);
  await page.waitForFunction(() => [...document.styleSheets].some((s) => (s.href ?? '').endsWith('/pour-les-bars.css') && s.cssRules.length > 0)
    && getComputedStyle(document.getElementById('demande')).visibility !== 'hidden');
};

test.describe('C6 : les écrans de la porte et de la Console', () => {
  test('ne sont pas demandés au premier chargement : le HTML les garde dans un <noscript>, avec leur largeur et leur hauteur', async ({ page }) => {
    const demandees = [];
    page.on('request', (r) => { if (r.url().includes('/img/bars/')) demandees.push(r.url()); });
    await ouvrir(page, FR);
    await page.waitForLoadState('networkidle');
    expect(demandees, 'aucun écran de la porte ni de la Console avant l’approche du bloc').toEqual([]);
    await expect(page.locator('.outil__ecran img')).toHaveCount(0);
    const notes = await page.locator('noscript[data-ecrans]').evaluateAll((l) => l.map((n) => n.textContent));
    expect(notes).toHaveLength(2);
    // La porte : l’écran du scanner et « C’est bon » ; la Console : « Ce soir ». Chacun avec width et height (la place est gardée).
    expect(notes[0].match(/<img /g)).toHaveLength(2);
    expect(notes[1].match(/<img /g)).toHaveLength(1);
    for (const img of notes.join('').match(/<img [^>]*>/g)) {
      expect(img, img).toMatch(/ width="\d+" height="\d+"/);
      expect(img, img).toMatch(/ srcset="[^"]+ \d+w, [^"]+ \d+w"/);
      expect(img, img).toMatch(/ alt="[^"]{20,}"/);
    }
  });

  test('arrivent à l’approche du bloc, à leur place (rien ne bouge), à deux fois leur largeur d’affichage', async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await contexte.newPage();
    await ouvrir(page, FR);
    const cadres = () => page.locator('.outil__cadre').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)]; }));
    const avant = await cadres();
    await page.locator('#outils').scrollIntoViewIfNeeded();
    await expect(page.locator('.outil__ecran img')).toHaveCount(3);
    await page.waitForFunction(() => [...document.querySelectorAll('.outil__ecran img')].every((i) => i.complete && i.naturalWidth > 0));
    expect(await cadres(), 'les cadres ne bougent pas quand les images arrivent').toEqual(avant);
    // Le fichier choisi (sa largeur est dans son nom : -600, -1280) fait deux fois la largeur d’affichage au moins (écran à deux pixels par point).
    const lus = await page.locator('.outil__ecran img').evaluateAll((l) => l.map((i) => ({ src: i.currentSrc.split('/').pop(), fichier: Number(i.currentSrc.match(/-(\d+)\.webp$/)[1]), affichee: i.offsetWidth })));
    for (const lu of lus) expect(lu.fichier, JSON.stringify(lu)).toBeGreaterThanOrEqual(2 * lu.affichee);
    expect(lus.map((l) => l.src)).toEqual(['porte-scanner-600.webp', 'porte-c-est-bon-600.webp', 'console-ce-soir-1280.webp']);
    await contexte.close();
  });

  test('sans JavaScript, les trois écrans sont dans la page, avec leur taille', async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await contexte.newPage();
    await page.goto(FR);
    const images = await page.locator('.outil__ecran img').evaluateAll((l) => l.map((i) => [i.getAttribute('width'), i.getAttribute('height'), i.getAttribute('loading')]));
    expect(images).toEqual([['300', '649', 'lazy'], ['300', '649', 'lazy'], ['640', '326', 'lazy']]);
    await contexte.close();
  });
});

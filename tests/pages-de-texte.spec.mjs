// Gratuit, combien de temps, comment supprimer son compte : un fan trouve les trois réponses en moins d’une minute.
// Le pied de page commun (tests/outils/pied.mjs) mène à « Supprimer mon compte » et dit que les règles de l’appli sont
// les CGU ; « L’essentiel » des règles dit combien de temps la place est gardée et comment supprimer son compte ;
// la page Confidentialité s’ouvre sur « En bref », avec des liens vers la durée de conservation, la suppression du
// compte et l’adresse à qui écrire. La page « Pour les bars » a le même pied de page que les autres.
// Les quatre textes sont sur la même feuille de papier que le reste (textes.css) : leur cadre est vérifié ici, jamais leurs mots.
import { test, expect } from '@playwright/test';
import { couperLAPI } from './outils/invitation.mjs';
import { PAGES } from './outils/pages.mjs';
import { PIED, PIED_EN } from './outils/pied.mjs';

const normaliser = (texte) => texte.replace(/\s+/g, ' ').trim();

for (const page of PAGES) {
  test(`${page.nom} : le pied de page mène à « Supprimer mon compte » et nomme les CGU`, async ({ page: onglet }) => {
    await couperLAPI(onglet);
    await onglet.goto(page.chemin);
    const liens = await onglet.$$eval('.pied a', (a) => a.map((l) => [l.getAttribute('href'), l.textContent.replace(/\s+/g, ' ').trim()]));
    expect(liens).toEqual(page.chemin.startsWith('/en/') ? PIED_EN : PIED);
  });
}

test('les règles : « L’essentiel » dit combien de temps la place est gardée et comment supprimer son compte', async ({ page }) => {
  await page.goto('/cgu.html');
  const essentiel = page.locator('#essentiel + ul');
  const texte = normaliser(await essentiel.innerText());
  expect(texte).toContain('Baromatch est gratuit');
  expect(texte).toContain('Ta place est gardée jusqu’à l’heure que le bar a choisie, entre 30 minutes avant et 30 minutes après le coup d’envoi : l’appli te dit laquelle avant que tu gardes ta place.');
  expect(texte).toContain('Tu peux supprimer ton compte quand tu veux, avec ou sans l’appli.');
  await expect(essentiel.locator('a[href="/supprimer-mon-compte.html"]')).toHaveText('avec ou sans l’appli');
});

// La correction d’une adresse dit seulement laquelle elle remplace : le propriétaire n’a pas dit qu’il effacerait
// l’ancienne (question encore ouverte), la page ne le promet donc pas. Le champ « remplace » ne fait que l’informer, et
// seul le script de l’accueil l’envoie : depuis une autre page (sans script), la nouvelle inscription s’ajoute à la
// première, et l’ancienne part sur demande, comme toute inscription (« Sortir de la liste »).
test('confidentialité : une adresse corrigée dit laquelle elle remplace, sans promettre d’effacer l’ancienne', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const texte = normaliser(await page.locator('main').innerText());
  expect(texte).toContain('Si tu corriges ton adresse ou ta ville juste après l’inscription, depuis l’accueil, la nouvelle inscription dit quelle adresse elle remplace. Depuis une autre page, elle s’ajoute à la première : pour retirer l’ancienne, écris-nous.');
  expect(texte).toContain('Si tu corriges ton adresse juste après l’envoi, le nouvel envoi dit quelle adresse il remplace.');
  expect(texte).not.toMatch(/efface(r)? l’ancienne/);
});

test('confidentialité : « En bref » en tête, avec la durée de conservation, la suppression du compte et à qui écrire', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/confidentialite.html');
  const titres = await page.$$eval('main h2', (h) => h.map((e) => e.id || e.textContent.trim()));
  expect(titres[0]).toBe('en-bref');
  await expect(page.locator('#en-bref')).toHaveText('En bref');
  const bref = page.locator('#en-bref + ul');
  const liens = await bref.locator('a').evaluateAll((a) => a.map((l) => [l.getAttribute('href'), l.textContent.trim()]));
  expect(liens).toEqual([
    ['#combien-de-temps', 'Combien de temps on garde tes données'],
    ['#liste-attente', 'ton adresse de la liste d’attente'],
    ['#testeurs-android', 'ton inscription au test Android'],
    ['/supprimer-mon-compte.html', 'Supprimer ton compte'],
    ['#sans-compte', 'Si tu gardes ta place sans compte'],
    ['mailto:contact@baromatch.fr', 'contact@baromatch.fr'],
  ]);
  await expect(page.locator('#combien-de-temps')).toHaveText('Combien de temps');
  // « En bref » se lit sans faire défiler longtemps : son haut est dans les deux premiers écrans.
  expect((await page.locator('#en-bref').boundingBox()).y).toBeLessThan(740 * 2);
  await bref.locator('a[href="#combien-de-temps"]').click();
  await expect(page.locator('#combien-de-temps')).toBeInViewport();
});

for (const chemin of ['/confidentialite.html', '/cgu.html', '/mentions-legales.html', '/supprimer-mon-compte.html']) {
  test(`${chemin} : une feuille de papier ; à l’ordinateur, chaque titre à gauche de son texte ; imprimée, noir sur blanc ; à 320 px, texte à 200 %, rien ne dépasse`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(chemin);
    const lire = () => page.evaluate(() => {
      const [m, r] = [document.querySelector('main'), (e) => e.getBoundingClientRect()];
      return {
        papier: getComputedStyle(m).backgroundColor, encre: getComputedStyle(m.querySelector('h1')).color,
        colonnes: [...m.querySelectorAll(':scope > h2')].map((t) => ({ aGauche: r(t).right <= r(t.nextElementSibling).left, enTete: Math.abs(r(t).top - r(t.nextElementSibling).top) <= 1 })),
        pales: [...m.querySelectorAll('*')].filter((e) => e.checkVisibility() && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && getComputedStyle(e).color.match(/[\d.]+/g).slice(0, 3).reduce((n, v) => n + Number(v), 0) > 330).map((e) => e.textContent.trim().slice(0, 30)),
      };
    });
    const ecran = await lire();
    expect([ecran.papier, ecran.encre]).toEqual(['rgb(250, 247, 241)', 'rgb(10, 11, 16)']);
    expect(ecran.colonnes.length).toBeGreaterThan(1);
    // Les titres restent en vue : on les lit avant de défiler, chacun à la hauteur du texte qu’il ouvre.
    for (const c of ecran.colonnes) expect(c).toEqual({ aGauche: true, enTete: true });
    expect(ecran.pales, 'sur la feuille, tout est à l’encre').toEqual([]);
    await page.emulateMedia({ media: 'print' });
    const papier = await lire();
    expect(papier.papier).toBe('rgba(0, 0, 0, 0)');
    expect(papier.pales, 'imprimée, tout est à l’encre').toEqual([]);
    await page.emulateMedia({ media: 'screen' });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    expect(await page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5); }).map((e) => `${e.tagName} « ${e.textContent.trim().slice(0, 30)} »`))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

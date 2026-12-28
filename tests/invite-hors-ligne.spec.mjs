// Ouvrir sa place sans réseau (invite-hors-ligne.js) : devant la porte d’un bar, dans une cave, quelqu’un rouvre le lien. La page doit
// s’ouvrir d’un coup, avec son QR. Ce gardien ne vit que sous /t/, n’arrive qu’une fois une place gardée, part avec « Effacer », et
// ne garde jamais une donnée de la soirée : seulement des fichiers du site.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { aParis, CHEZ_UN_AMI } from './outils/reponses-invite.mjs';
import { ouvrirUnReseau } from './outils/reseau.mjs';
import { CLE_DES_ESSAIS, jouerLeServeur, LIEN, retenir } from './outils/serveur-invite.mjs';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'allow' });
const titre = (page) => page.locator('#invite .invite__titre');
const LISTE = [...readFileSync(path.join(racine, 'invite-hors-ligne.js'), 'utf8').matchAll(/"(\/[^"]+)"/g)].map(([, fichier]) => fichier);
const gardien = (page) => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((un) => un.scope.replace(location.origin, '')));

let reseau;
test.beforeEach(async ({ baseURL }) => { reseau = await ouvrirUnReseau(baseURL); });
test.afterEach(() => reseau.fermer());

async function placeGardee(page) {
  const s = await jouerLeServeur(page, { page: CHEZ_UN_AMI() });
  s.page.now = new Date(aParis('20:20')).toISOString();
  await page.clock.install({ time: new Date(aParis('20:20')) });
  await retenir(page, { cle: CLE_DES_ESSAIS, pseudo: 'lou', page: CHEZ_UN_AMI(), lueA: 0 });
  await page.goto(reseau.adresse + LIEN);
  await expect(titre(page)).toHaveText('Montre ce QR à la porte');
  await page.evaluate(async () => { const garde = await navigator.serviceWorker.ready; if (garde.active.state !== 'activated') await new Promise((suite) => { garde.active.addEventListener('statechange', suite, { once: true }); }); });
  return s;
}

test('chaque fichier que la page charge est dans la copie, et chaque fichier de la copie existe', async ({ page }) => {
  const charges = new Set();
  page.on('response', (reponse) => { const { origin, pathname } = new URL(reponse.url()); if (origin === new URL(page.url()).origin && !pathname.startsWith('/t/')) charges.add(pathname); });
  await jouerLeServeur(page, { page: CHEZ_UN_AMI() });
  await retenir(page, { cle: CLE_DES_ESSAIS, pseudo: 'lou', page: CHEZ_UN_AMI(), lueA: 0 });
  await page.route('**/invite-hors-ligne.js', (route) => route.abort());
  await page.goto(LIEN);
  await expect(titre(page)).toBeVisible();
  await page.waitForLoadState('networkidle');
  // Sans eux, la page s’ouvre quand même : l’icône de l’onglet, ce qui dit si l’appli est sur les stores, et le papier de la page d’avant,
  // qu’une place gardée ne montre pas.
  const sansEux = ['/favicon.ico', '/apple-touch-icon.png', '/marque.json', '/invite-hors-ligne.js', '/img/carton/grain.svg', '/img/carton/fibres.avif', '/img/carton/fibres.webp'];
  expect([...charges].filter((fichier) => !LISTE.includes(fichier) && !sansEux.includes(fichier))).toEqual([]);
  for (const fichier of LISTE) expect(() => readFileSync(path.join(racine, fichier)), fichier).not.toThrow();
});

test('sans place gardée : aucun gardien ; il vient avec la place, sous /t/ seulement', async ({ page }) => {
  await jouerLeServeur(page);
  await page.goto(LIEN);
  await expect(titre(page)).toHaveText('On t’a gardé une place');
  expect(await gardien(page)).toEqual([]);
});

for (const [comment, ferme] of [['coupé', 'couper'], ['muet : rien ne répond, rien ne refuse', 'taire']]) {
  test(`une fois la place gardée, la page se rouvre, réseau ${comment} ; son QR et son code dessus, d’un coup`, async ({ page }) => {
    await placeGardee(page);
    expect(await gardien(page)).toEqual(['/t/']);
    reseau[ferme]();
    const debut = Date.now();
    await page.reload({ waitUntil: 'commit' });
    await expect(titre(page)).toHaveText('Montre ce QR à la porte');
    await expect(page.locator('canvas.rond__qr')).toBeVisible();
    await expect(page.locator('.languette b')).toHaveText('495\u2009260');
    expect(Date.now() - debut, 'la page se fait attendre').toBeLessThan(5000);
    // La police, le bois, le carton sont là aussi : la page est la même.
    expect(await page.evaluate((liste) => Promise.all(liste.map((fichier) => fetch(fichier).then((reponse) => reponse.ok, () => false))), LISTE.slice(1))).toEqual(LISTE.slice(1).map(() => true));
    expect(await page.evaluate(() => document.fonts.check('800 20px "Bricolage Grotesque"'))).toBe(true);
  });
}

test('la copie ne contient que des fichiers du site : ni la clé, ni le code, ni le prénom, ni une adresse /t/', async ({ page }) => {
  await placeGardee(page);
  const copie = await page.evaluate(async () => {
    const [nom, ...autres] = await caches.keys();
    const boite = await caches.open(nom);
    const tout = await Promise.all((await boite.keys()).map(async (demande) => [new URL(demande.url).pathname, /\.(?:html|js|mjs|css|svg)$/.test(demande.url) ? await (await boite.match(demande)).text() : '']));
    return { autres, tout };
  });
  expect(copie.autres).toEqual([]);
  expect(copie.tout.map(([adresse]) => adresse).sort()).toEqual([...LISTE].sort());
  for (const secret of [CLE_DES_ESSAIS, '495260', 'api-production-8ce4.up.railway.app/api/guests']) expect(copie.tout.filter(([, texte]) => texte.includes(secret))).toEqual([]);
});

test('« Effacer mes données » enlève aussi le gardien et sa copie', async ({ page }) => {
  await placeGardee(page);
  await page.locator('#invite-effacer').click();
  await page.locator('#invite-oui').click();
  await expect(titre(page)).toHaveText('C’est effacé.');
  await expect.poll(() => gardien(page)).toEqual([]);
  await expect.poll(() => page.evaluate(() => caches.keys())).toEqual([]);
});

test('une page corrigée en ligne arrive tout de suite : le réseau d’abord, la vieille copie seulement quand il se tait', async ({ page }) => {
  await placeGardee(page);
  const vieillir = () => page.evaluate(async () => {
    const boite = await caches.open('baromatch-invite');
    const mots = await (await boite.match('/invite-mots.mjs')).text();
    await boite.put('/invite-mots.mjs', new Response(mots.replace('Montre ce QR à la porte', 'La vieille copie'), { headers: { 'Content-Type': 'text/javascript' } }));
  });
  await vieillir();
  await page.reload();
  await expect(titre(page)).toHaveText('Montre ce QR à la porte');
  await vieillir();
  reseau.couper();
  await page.reload();
  await expect(titre(page)).toHaveText('La vieille copie');
});

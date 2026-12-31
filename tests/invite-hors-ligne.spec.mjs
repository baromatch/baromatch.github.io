// Ouvrir sa place sans réseau (invite-hors-ligne.js) : devant la porte d’un bar, dans une cave, quelqu’un rouvre le lien. La page doit
// s’ouvrir d’un coup, avec son QR. Ce gardien ne vit que sous /t/, n’arrive qu’une fois une place gardée, part avec « Effacer », et
// ne garde jamais une donnée de la soirée : seulement des fichiers du site.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { aParis, CHEZ_UN_AMI } from './outils/reponses-invite.mjs';
import { API_PRODUCTION } from './outils/invitation.mjs';
import { ouvrirUnReseau } from './outils/reseau.mjs';
import { suivi, titre } from './outils/gestes-invite.mjs';
import { CLE_DES_ESSAIS, jouerLeServeur, LIEN, retenir } from './outils/serveur-invite.mjs';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'allow' });
const LISTE = [...readFileSync(path.join(racine, 'invite-hors-ligne.js'), 'utf8').matchAll(/"(\/[^"]+)"/g)].map(([, fichier]) => fichier);
const gardien = (page) => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((un) => un.scope.replace(location.origin, '')));

let reseau;
test.beforeEach(async ({ baseURL }) => { reseau = await ouvrirUnReseau(baseURL); });
test.afterEach(() => reseau.fermer());

async function placeGardee(page) {
  const s = await jouerLeServeur(page, { page: CHEZ_UN_AMI() });
  s.page.now = new Date(aParis('20:20')).toISOString();
  await page.clock.install({ time: new Date(aParis('20:20')) });
  await retenir(page, suivi(CHEZ_UN_AMI()));
  await page.goto(reseau.adresse + LIEN);
  await expect(titre(page)).toHaveText('Montre ce QR à la porte');
  await page.evaluate(async () => { const garde = await navigator.serviceWorker.ready; if (garde.active.state !== 'activated') await new Promise((suite) => { garde.active.addEventListener('statechange', suite, { once: true }); }); });
  return s;
}

test('chaque fichier que la page charge est dans la copie, et chaque fichier de la copie existe', async ({ page }) => {
  const charges = new Set();
  page.on('response', (reponse) => { const { origin, pathname } = new URL(reponse.url()); if (origin === new URL(page.url()).origin && !pathname.startsWith('/t/')) charges.add(pathname); });
  await jouerLeServeur(page, { page: CHEZ_UN_AMI() });
  await retenir(page, suivi(CHEZ_UN_AMI()));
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

test('un lien jamais ouvert ici : tous les scripts d’une place se demandent à la fois, pas un de trop, pas un oublié', async ({ page }) => {
  const scripts = [];
  page.on('request', (requete) => { const { pathname } = new URL(requete.url()); if (/^\/(?:invite|generateur).*js$/.test(pathname)) scripts.push(pathname); });
  await jouerLeServeur(page);
  await page.goto(LIEN);
  await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
  const davance = await page.evaluate(() => [...document.querySelectorAll('link[rel="modulepreload"]')].map((lien) => new URL(lien.href).pathname));
  expect(scripts.sort()).toEqual(davance.sort());
});

test('sans place gardée : aucun gardien ; il vient avec la place, sous /t/ seulement', async ({ page }) => {
  await jouerLeServeur(page);
  await page.goto(LIEN);
  await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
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
  // Et la marque d’une copie finie, vide.
  expect(copie.tout.map(([adresse]) => adresse).sort()).toEqual([...LISTE, '/finie'].sort());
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

/** La copie telle qu’une version d’avant l’aurait laissée, `heures` plus tôt : un fichier d’elle dit autre chose. */
const vieillir = (page, heures = 0) => page.evaluate(async (avant) => {
  const [nom] = await caches.keys();
  const [neuve, vieille] = [await caches.open(nom), await caches.open(nom.replace(/\d+$/, (quand) => quand - avant - 1))];
  for (const demande of await neuve.keys()) {
    const reponse = await neuve.match(demande);
    await vieille.put(demande, demande.url.endsWith('/invite-mots.mjs') ? new Response((await reponse.text()).replace('Montre ce QR à la porte', 'La vieille copie'), { headers: { 'Content-Type': 'text/javascript' } }) : reponse);
  }
  await caches.delete(nom);
}, heures * 3600e3);
/** Le navigateur arrête un gardien qui ne sert pas : au réveil, il ne sait que ce qui est dans sa boîte. */
const endormir = async (page) => { const cdp = await page.context().newCDPSession(page); await cdp.send('ServiceWorker.enable'); await cdp.send('ServiceWorker.stopAllWorkers'); };
/**
 * Ce que contient chaque copie, sans jamais l’ouvrir par son nom : `caches.open` referait, vide et pour toujours, celle que le gardien vient d’enlever
 * entre la liste et la lecture. `/img/carton/bar.webp` est le fichier que la page gagne, dans un essai plus bas.
 */
const copies = (page) => page.evaluate(async (fichiers) => Promise.all((await caches.keys()).map(async (cacheName) => {
  const lus = await Promise.all(fichiers.map((fichier) => caches.match(fichier, { cacheName })));
  return { fichiers: lus.filter(Boolean).length, vieille: (await lus[fichiers.indexOf('/invite-mots.mjs')]?.text() ?? '').includes('La vieille copie') };
})), [...LISTE, '/img/carton/bar.webp', '/finie']);

test('une page corrigée en ligne arrive tout de suite : le réseau d’abord, la vieille copie seulement quand il se tait', async ({ page }) => {
  await placeGardee(page);
  await vieillir(page);
  await endormir(page);
  await page.reload();
  await expect(titre(page)).toHaveText('Montre ce QR à la porte');
  reseau.couper();
  await page.reload();
  await expect(titre(page)).toHaveText('La vieille copie');
});

test('la copie se refait d’un seul tenant : le réseau coupé au milieu laisse l’ancienne entière ; ensuite, la neuve la remplace', async ({ page }) => {
  await placeGardee(page);
  const entiere = { fichiers: LISTE.length + 1, vieille: true };
  await vieillir(page, 2);
  await endormir(page);
  await page.reload();
  await expect(titre(page)).toHaveText('Montre ce QR à la porte');
  const refuse = reseau.sans('/invite-vue.mjs');
  await refuse;
  await expect.poll(() => copies(page)).toEqual([entiere]);
  reseau.couper();
  await page.reload();
  await expect(titre(page)).toHaveText('La vieille copie');
  await expect(page.locator('.languette b')).toHaveText('495\u2009260');
  reseau.rendre();
  await endormir(page);
  await page.reload();
  await expect(titre(page)).toHaveText('Montre ce QR à la porte');
  await expect.poll(() => copies(page), { timeout: 12_000 }).toEqual([{ ...entiere, vieille: false }]);
});

test('la page s’ouvre deux fois au même moment, copie à refaire : il en reste toujours une, entière', async ({ page, context }) => {
  await placeGardee(page);
  await vieillir(page, 2);
  await endormir(page);
  const autre = await context.newPage();
  await Promise.all([page.reload({ waitUntil: 'commit' }), autre.goto(reseau.adresse + LIEN, { waitUntil: 'commit' })]);
  await expect(titre(page)).toHaveText('Montre ce QR à la porte');
  await page.waitForTimeout(6500);
  expect(await copies(page)).toEqual([{ fichiers: LISTE.length + 1, vieille: false }]);
  reseau.couper();
  await page.reload();
  await expect(page.locator('canvas.rond__qr')).toBeVisible();
});

test('la page gagne un fichier : l’ancien gardien, qui refaisait sa copie, ne défait pas celle du nouveau', async ({ page }) => {
  await placeGardee(page);
  await vieillir(page, 2);
  await endormir(page);
  // Le même gardien, avec un fichier de plus dans sa liste, et une autre adresse pour que le navigateur le prenne pour un neuf.
  const gardienDApres = readFileSync(path.join(racine, 'invite-hors-ligne.js'), 'utf8').replace('"/favicon.svg",', '"/favicon.svg", "/img/carton/bar.webp",');
  expect(gardienDApres).toContain('bar.webp');
  reseau.donner('/invite-hors-ligne.js?neuf', gardienDApres);
  // Le site est à jour : la page aussi pose le neuf, plus tard, une fois la réponse du serveur lue. Sans quoi elle remettait l’ancien par-dessus quand
  // cette réponse tardait (elle tarde ici, exprès), ce qui n’arrive pas en vrai : le gardien n’a qu’une adresse.
  await page.addInitScript(() => { const garde = navigator.serviceWorker; const poser = garde.register.bind(garde); garde.register = (_, reglages) => poser('/invite-hors-ligne.js?neuf', reglages); });
  await page.route(API_PRODUCTION, async (route) => { await new Promise((suite) => { setTimeout(suite, 1500); }); await route.fallback(); });
  await page.reload();
  await expect(titre(page)).toHaveText('Montre ce QR à la porte');
  await page.evaluate(async () => {
    const garde = await navigator.serviceWorker.register('/invite-hors-ligne.js?neuf', { scope: '/t/' });
    const neuf = garde.installing ?? garde.waiting ?? garde.active;
    // Sa copie est finie dès qu’il est installé. Prendre la main, c’est le navigateur qui décide quand : pas tant que l’ancien travaille encore.
    const installe = () => ['installed', 'activating', 'activated'].includes(neuf.state);
    if (!installe()) await new Promise((suite, refus) => { neuf.addEventListener('statechange', () => { if (installe()) suite(); else refus(new Error(`le nouveau gardien ne s’installe pas : ${neuf.state}`)); }); });
  });
  await page.waitForTimeout(6000);
  reseau.couper();
  await page.reload();
  await expect(page.locator('canvas.rond__qr')).toBeVisible();
  expect(await copies(page)).toContainEqual({ fichiers: LISTE.length + 2, vieille: false });
});

test('« Effacer mes données » pendant que la copie se refait : rien ne revient dans ce navigateur', async ({ page }) => {
  await placeGardee(page);
  await vieillir(page, 2);
  await endormir(page);
  await page.reload();
  await expect(titre(page)).toHaveText('Montre ce QR à la porte');
  await page.locator('#invite-effacer').click();
  await page.locator('#invite-oui').click();
  await expect(titre(page)).toHaveText('C’est effacé.');
  await page.waitForTimeout(6500);
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
});

// Le temps qui reste avant le coup d’envoi (decompte.js), sous l’heure du tableau de nuit : « Coup d’envoi dans 4 j 23 h »
// sur la page d’un match, « Ce soir », un club et un arrondissement. Écrit à l’ouverture de la page, une fois par minute au plus ;
// sans script, ou un coup d’envoi passé ou illisible, la ligne reste vide : jamais une ligne fausse. Un seul petit fichier du site
// (la politique de sécurité n’admet que ceux-là), aucune minuterie sans fin, rien qui bouge quand la ligne se remplit.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { controlerLaPage } from '../generateur/controle.mjs';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple } from './outils/site-genere.mjs';

const MATCH = '/matchs/psg-ol-2026-10-25/';
const PAGES = [MATCH, '/ce-soir/', '/matchs/club/psg/', '/regarder-le-match/paris/11e/'];
const SANS_LIGNE = ['/matchs/', '/matchs/competition/ligue-1/', '/en/matches/psg-barca-2026-10-24/', '/regarder-le-match/paris/', '/agenda/'];
const MINUTE = 60_000;
const NB = '\u00a0';

let dossier;
let serveur;
const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => { const { port } = sonde.address(); sonde.close(() => resoudre(port)); });
});
const lire = (chemin) => readFileSync(path.join(dossier, chemin, 'index.html'), 'utf8');
const envoiDe = (html) => /<p class="decompte" data-decompte="([^"]+)"><\/p>/.exec(html)?.[1];

test.beforeAll(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'decompte-'));
  await construireLeSiteDExemple(dossier, { rendu: null });
  serveur = await demarrerServeur(await portLibre(), -1, { dossier });
});
test.afterAll(async () => {
  await serveur?.arreter();
  rmSync(dossier, { recursive: true, force: true });
});

// Ouvre la page à l’instant donné (avant le coup d’envoi de la page, de tant de millisecondes) et rend la ligne.
const ouvrir = async (browser, chemin, { avant, options = {}, reecrire } = {}) => {
  const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', ...options });
  const onglet = await contexte.newPage();
  const erreurs = [];
  onglet.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  onglet.on('pageerror', (e) => erreurs.push(String(e)));
  if (reecrire) await onglet.route(`**${chemin}`, async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: reecrire(await r.text()) }); });
  if (avant !== undefined) await onglet.clock.install({ time: Date.parse(envoiDe(lire(chemin))) - avant });
  await onglet.goto(`${serveur.adresse}${chemin}`);
  return { contexte, onglet, erreurs, ligne: onglet.locator('.decompte') };
};

test('le fichier : un seul petit fichier du site, aucune minuterie sans fin, aucun appel hors du site', () => {
  const script = readFileSync(path.join(racine, 'decompte.js'), 'utf8');
  expect(statSync(path.join(racine, 'decompte.js')).size, 'octets').toBeLessThanOrEqual(1155);
  expect(script).not.toMatch(/setInterval|requestAnimationFrame|fetch\(|XMLHttpRequest|https?:|eval\(|innerHTML/);
});

test('les pages : la ligne vide et son script sur un match, « Ce soir », un club et un arrondissement, et nulle part ailleurs', () => {
  for (const chemin of PAGES) {
    const html = lire(chemin);
    expect(html.match(/data-decompte="/g), chemin).toHaveLength(1);
    expect(html, chemin).toContain('<p class="decompte" data-decompte="');
    expect(html.match(/<script src="\/decompte\.js" defer><\/script>/g), chemin).toHaveLength(1);
    // La ligne s’écrit sans mot : le temps qui reste ne se fige jamais dans le HTML.
    expect(html, chemin).not.toMatch(/Coup d’envoi dans/);
    // Sous l’heure du tableau, et sur le coup d’envoi de ce tableau.
    expect(html, chemin).toMatch(/<p class="tableau__lieu">[^<]*<\/p><p class="decompte"/);
    // Quand la phrase porte son <time>, c’est celui du tableau (le panneau d’un arrondissement l’écrit en toutes lettres, sans balise).
    if (!chemin.startsWith('/regarder-le-match/')) expect(html, chemin).toContain(`<time datetime="${envoiDe(html)}">`);
  }
  for (const chemin of SANS_LIGNE) {
    const html = lire(chemin);
    expect(html, chemin).not.toContain('data-decompte');
    expect(html, chemin).not.toContain('decompte.js');
  }
  // La ligne et son script vont ensemble (le contrôle de chaque page).
  const p = { chemin: MATCH, contenu: lire(MATCH), type: 'match', indexable: false };
  expect(controlerLaPage({ ...p, contenu: p.contenu.replace('<script src="/decompte.js" defer></script>\n', '') }).join(' ')).toContain('vont ensemble');
  expect(controlerLaPage({ ...p, contenu: p.contenu.replace('<p class="decompte" data-decompte="', '<p class="x" data-y="') }).join(' ')).toContain('vont ensemble');
});

test('plus d’un jour : jours et heures', async ({ browser }) => {
  const { contexte, ligne, erreurs } = await ouvrir(browser, MATCH, { avant: 4 * 1440 * MINUTE + 23 * 60 * MINUTE });
  await expect(ligne).toHaveText(`Coup d’envoi dans 4${NB}j 23${NB}h`);
  expect(erreurs).toEqual([]);
  await contexte.close();
});

test('un jour pile : les jours seuls, jamais « 0 h »', async ({ browser }) => {
  const { contexte, ligne } = await ouvrir(browser, MATCH, { avant: 1440 * MINUTE });
  await expect(ligne).toHaveText(`Coup d’envoi dans 1${NB}j`);
  await contexte.close();
});

test('moins d’un jour : heures et minutes, comme l’accueil', async ({ browser }) => {
  const { contexte, ligne } = await ouvrir(browser, MATCH, { avant: 2 * 60 * MINUTE + 18 * MINUTE });
  await expect(ligne).toHaveText(`Coup d’envoi dans 2${NB}h${NB}18`);
  await contexte.close();
  const bis = await ouvrir(browser, MATCH, { avant: 3 * 60 * MINUTE + 5 * MINUTE });
  await expect(bis.ligne).toHaveText(`Coup d’envoi dans 3${NB}h${NB}05`);
  await bis.contexte.close();
  const pile = await ouvrir(browser, MATCH, { avant: 2 * 60 * MINUTE });
  await expect(pile.ligne).toHaveText(`Coup d’envoi dans 2${NB}h`);
  await pile.contexte.close();
});

test('moins d’une heure : les minutes', async ({ browser }) => {
  const { contexte, ligne } = await ouvrir(browser, MATCH, { avant: 31 * MINUTE });
  await expect(ligne).toHaveText(`Coup d’envoi dans 31${NB}min`);
  await contexte.close();
  const derniere = await ouvrir(browser, MATCH, { avant: 20_000 });
  await expect(derniere.ligne).toHaveText(`Coup d’envoi dans 1${NB}min`);
  await derniere.contexte.close();
});

test('une fois par minute : la ligne suit l’horloge, et s’efface au coup d’envoi', async ({ browser }) => {
  const { contexte, onglet, ligne } = await ouvrir(browser, MATCH, { avant: 31 * MINUTE });
  await expect(ligne).toHaveText(`Coup d’envoi dans 31${NB}min`);
  await onglet.clock.runFor(61 * 1000);
  await expect(ligne).toHaveText(`Coup d’envoi dans 30${NB}min`);
  // Le coup d’envoi passe : la ligne s’efface, plus rien n’est programmé.
  await onglet.clock.runFor(31 * MINUTE);
  await expect(ligne).toHaveText('');
  await contexte.close();
});

test('un coup d’envoi passé ou une date illisible : aucune ligne', async ({ browser }) => {
  const passe = await ouvrir(browser, MATCH, { avant: -5 * MINUTE });
  await expect(passe.ligne).toHaveText('');
  await passe.contexte.close();
  const pile = await ouvrir(browser, MATCH, { avant: 0 });
  await expect(pile.ligne).toHaveText('');
  await pile.contexte.close();
  const illisible = await ouvrir(browser, MATCH, { reecrire: (html) => html.replace(/data-decompte="[^"]*"/, 'data-decompte="bientôt"') });
  await expect(illisible.ligne).toHaveText('');
  await illisible.contexte.close();
  const vide = await ouvrir(browser, MATCH, { reecrire: (html) => html.replace(/data-decompte="[^"]*"/, 'data-decompte=""') });
  await expect(vide.ligne).toHaveText('');
  await vide.contexte.close();
});

test('sans script : rien, la ligne n’est même pas là', async ({ browser }) => {
  for (const chemin of PAGES) {
    const { contexte, ligne } = await ouvrir(browser, chemin, { options: { javaScriptEnabled: false } });
    await expect(ligne, chemin).toHaveText('');
    await expect(ligne, chemin).toBeHidden();
    await contexte.close();
  }
});

test('chaque page porteuse dit un temps vrai, de la même façon', async ({ browser }) => {
  for (const chemin of PAGES) {
    const { contexte, ligne, erreurs } = await ouvrir(browser, chemin, { avant: 2 * 60 * MINUTE + 18 * MINUTE });
    await expect(ligne, chemin).toHaveText(`Coup d’envoi dans 2${NB}h${NB}18`);
    expect(erreurs, chemin).toEqual([]);
    await contexte.close();
  }
});

test('« Réduire les animations » : la même ligne, posée sans mouvement', async ({ browser }) => {
  const { contexte, ligne, onglet } = await ouvrir(browser, MATCH, { avant: 90 * MINUTE, options: { reducedMotion: 'reduce' } });
  await expect(ligne).toHaveText(`Coup d’envoi dans 1${NB}h${NB}30`);
  expect(await ligne.evaluate((el) => getComputedStyle(el).animationName + getComputedStyle(el).transitionDuration)).toBe('none0s');
  expect(await onglet.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.classList?.contains('decompte')).length)).toBe(0);
  await contexte.close();
});

test('la politique de sécurité : le script est un fichier du site, rien d’en ligne, rien d’un autre site', async ({ browser }) => {
  const html = lire(MATCH);
  expect(html).toContain('script-src \'self\'');
  expect([...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]).filter((a) => a.includes('decompte'))).toEqual([' src="/decompte.js" defer']);
  const { contexte, onglet, ligne, erreurs } = await ouvrir(browser, MATCH, { avant: 45 * MINUTE });
  const requetes = [];
  onglet.on('request', (r) => requetes.push(r.url()));
  await onglet.reload();
  await expect(ligne).toHaveText(`Coup d’envoi dans 45${NB}min`);
  expect(requetes.filter((u) => !u.startsWith(serveur.adresse) && !u.startsWith('data:'))).toEqual([]);
  expect(erreurs.filter((e) => /Content Security Policy|CSP/i.test(e))).toEqual([]);
  await contexte.close();
});

test('rien ne bouge quand la ligne se remplit : la page a la même hauteur avec et sans le script', async ({ browser }) => {
  for (const largeur of [360, 412, 1280]) {
    const mesures = [];
    for (const avecLeScript of [false, true]) {
      const contexte = await browser.newContext({ viewport: { width: largeur, height: 800 }, timezoneId: 'Europe/Paris' });
      const onglet = await contexte.newPage();
      const debut = Date.parse(envoiDe(lire(MATCH)));
      await onglet.clock.install({ time: debut - (4 * 1440 + 23 * 60) * MINUTE });
      if (!avecLeScript) await onglet.route('**/decompte.js', (route) => route.abort());
      await onglet.goto(`${serveur.adresse}${MATCH}`);
      await onglet.waitForLoadState('networkidle');
      if (avecLeScript) await expect(onglet.locator('.decompte')).toContainText('Coup d’envoi dans');
      mesures.push(await onglet.evaluate(() => ({ page: document.documentElement.scrollHeight, suite: Math.round(document.querySelector('.tableau').nextElementSibling.getBoundingClientRect().top + scrollY) })));
      await contexte.close();
    }
    expect(mesures[1], `${largeur} px`).toEqual(mesures[0]);
  }
});

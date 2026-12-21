// Le temps qui reste avant le coup d’envoi (decompte.js) : sur un sous-bock (un match, « Ce soir », un club), ou en une ligne (une
// compétition) : « Coup d’envoi dans 4 j 23 h ». Écrit à l’ouverture de la page, une fois par minute au plus ; sans script, avec une
// horloge fausse, ou un coup d’envoi passé ou illisible : ce que la page disait déjà (un jour, une heure), jamais une ligne fausse.
// Pendant le match, le sous-bock d’un match dit « Commencé à 20:45 ». Un seul petit fichier du site (la politique de sécurité n’admet
// que ceux-là), aucune minuterie sans fin, rien qui bouge quand le temps s’écrit.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { controlerLaPage } from '../generateur/controle.mjs';
import { compte, resteSurCarton, VOYAGE } from '../generateur/scene.mjs';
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
  // 22 décembre 2026, les pages mises en scène : les chiffres dans leurs volets ou sur leur sous-bock, le vrai jour de l’affiche
  // et l’éclipse du coup d’envoi : de 909 à 1 703 octets (935 compressé).
  expect(statSync(path.join(racine, 'decompte.js')).size, 'octets').toBeLessThanOrEqual(1710);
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

// ---------- Les volets d’une page mise en scène (scene.mjs, compte) : l’heure dans le HTML, puis le temps qui reste ----------

const ENVOI = '2026-10-25T20:45:00+01:00';
// La même page, sa ligne vide remplacée par les volets de la scène (ou les siens, quand la page est déjà en scène).
const enVolets = (html) => html.replace(/<p class="decompte[^"]*" data-decompte="[^"]*">(?:<\/p>|[\s\S]*?<\/p>)/, compte({ debut: Date.parse(ENVOI), heureConfirmee: true }));
const volets = (options) => async (browser) => {
  const r = await ouvrir(browser, MATCH, { reecrire: enVolets, ...options });
  return { ...r, lire: () => r.onglet.locator('.decompte').evaluate((e) => ({ dit: [...e.querySelectorAll('b, i')].map((x) => x.textContent).join('|'), phrase: e.querySelector('span').textContent.replace(/\u00a0/g, ' '), reste: e.classList.contains('compte--reste') })) };
};
const L_HEURE = { dit: '20||45|', phrase: '', reste: false };

test('les volets : l’heure d’abord, puis « 4 j 23 h » ; la phrase entière pour un lecteur d’écran, une fois ; les chiffres se taisent', async ({ browser }) => {
  const { contexte, onglet, lire, erreurs } = await volets({ avant: 4 * 1440 * MINUTE + 23 * 60 * MINUTE })(browser);
  expect(await lire()).toEqual(L_HEURE);
  await expect.poll(lire).toEqual({ dit: '4|j|23|h', phrase: 'Coup d’envoi dans 4 j 23 h', reste: true });
  await expect(onglet.locator('.decompte .compte__volets')).toHaveAttribute('aria-hidden', 'true');
  // La minute passe : les chiffres changent à leur place, la phrase déjà dite ne change pas (rien n’est relu toutes les minutes).
  await onglet.clock.runFor(61 * 1000);
  await expect.poll(lire).toEqual({ dit: '4|j|22|h', phrase: 'Coup d’envoi dans 4 j 23 h', reste: true });
  await expect(onglet.locator('.decompte[aria-live], .decompte [aria-live]')).toHaveCount(0);
  expect(erreurs).toEqual([]);
  await contexte.close();
});

test('les volets, le jour même : heures et minutes ; sous l’heure, un seul volet ; un jour pile, jamais « 0 h »', async ({ browser }) => {
  for (const [avant, dit, phrase] of [
    [2 * 60 + 18, '2|h|18|', 'Coup d’envoi dans 2 h 18'], [3 * 60 + 5, '3|h|05|', 'Coup d’envoi dans 3 h 05'], [2 * 60, '2|h||', 'Coup d’envoi dans 2 h'],
    [45, '45|min||', 'Coup d’envoi dans 45 min'], [1440, '1|j||', 'Coup d’envoi dans 1 j'],
  ]) {
    const { contexte, lire } = await volets({ avant: avant * MINUTE })(browser);
    await expect.poll(lire).toEqual({ dit, phrase, reste: true });
    await contexte.close();
  }
});

test('les volets au coup d’envoi : le compte s’arrête, et l’heure revient, toujours vraie', async ({ browser }) => {
  const { contexte, onglet, lire } = await volets({ avant: 2 * MINUTE })(browser);
  await expect.poll(lire).toEqual({ dit: '2|min||', phrase: 'Coup d’envoi dans 2 min', reste: true });
  await onglet.clock.runFor(3 * MINUTE);
  await expect.poll(lire).toEqual(L_HEURE);
  await contexte.close();
});

test('une horloge fausse, un match commencé, une date illisible : les volets gardent l’heure', async ({ browser }) => {
  for (const avant of [400 * 1440 * MINUTE, -5 * MINUTE, -400 * 1440 * MINUTE]) {
    const { contexte, onglet, lire } = await volets({ avant })(browser);
    await onglet.clock.runFor(5000);
    expect(await lire(), `${avant / MINUTE} min`).toEqual(L_HEURE);
    await contexte.close();
  }
  const illisible = await volets({ reecrire: (html) => enVolets(html).replace(/data-decompte="[^"]*"/, 'data-decompte="bientôt"') })(browser);
  await illisible.onglet.waitForTimeout(1500);
  expect(await illisible.lire()).toEqual(L_HEURE);
  await illisible.contexte.close();
  // La ligne en phrase suit la même règle : à plus de cent jours, elle reste vide.
  const loin = await ouvrir(browser, PAGES[1], { avant: 400 * 1440 * MINUTE });
  await expect(loin.ligne).toHaveText('');
  await loin.contexte.close();
});

test('« Réduire les animations » : le temps qui reste, tout de suite, sans rien qui tourne ; sans script, l’heure', async ({ browser }) => {
  const { contexte, onglet, lire } = await volets({ avant: 4 * 1440 * MINUTE, options: { reducedMotion: 'reduce' } })(browser);
  expect(await lire()).toEqual({ dit: '4|j||', phrase: 'Coup d’envoi dans 4 j', reste: true });
  expect(await onglet.locator('.decompte b').evaluateAll((l) => l.flatMap((b) => b.getAnimations()).length)).toBe(0);
  await contexte.close();
  const sans = await browser.newContext({ javaScriptEnabled: false });
  const page = await sans.newPage();
  await page.route(`**${MATCH}`, async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: enVolets(await r.text()) }); });
  await page.goto(`${serveur.adresse}${MATCH}`);
  await expect(page.locator('.decompte b')).toHaveText(['20', '45']);
  await sans.close();
});

// ---------- La scène d’un match : le sous-bock qui compte (scene.mjs, resteSurCarton), et l’affiche qui prend le vrai jour ----------

const SOUS_BOCK = `<div class="scene j7">${resteSurCarton({ debut: Date.parse(ENVOI), heureConfirmee: true })}</div>`;
const enScene = async (browser, options) => {
  const r = await ouvrir(browser, MATCH, { reecrire: (html) => html.replace(/<main[\s\S]*?<\/main>/, `<main>${SOUS_BOCK}</main>`), ...options });
  return { ...r, lire: () => r.onglet.locator('.scene').evaluate((s) => ({ scene: s.className, dit: [...s.querySelectorAll('b, i')].map((x) => x.textContent).join('|'), phrase: s.querySelector('.decompte > span').textContent.replace(/\u00a0/g, ' ') })) };
};
const LE_JOUR = { dit: 'dim. 25||oct.|', phrase: '' };

test('le sous-bock d’un match dit son jour sans script, jamais l’heure que l’affiche dit déjà ; il se tait pour un lecteur d’écran', () => {
  const html = resteSurCarton({ debut: Date.parse(ENVOI), heureConfirmee: true });
  expect(html).toMatch(/^<div class="decompte reste objet" data-decompte="2026-10-25T20:45:00\+01:00"><span class="visuellement-cache"><\/span><span class="galet voyage" aria-hidden="true">/);
  expect(html).toContain('<small>dans</small><span><b>dim. 25</b><i></i></span><span><b>oct.</b><i></i></span>');
  expect(html).toContain('>Coup d’envoi</textPath>');
  expect(html).not.toMatch(/20:45<|>20<|>45</);
  expect(VOYAGE).toBe('voyage');
});

test('la scène prend le vrai jour (j0 à j14) et le sous-bock le temps qui reste, dès l’ouverture, à la minute ensuite', async ({ browser }) => {
  for (const [jours, heures, classe, dit] of [[12, 22, 'j12', '12|j|22|h'], [30, 0, 'j14', '30|j||'], [0, 6, 'j0', '6|h||']]) {
    const { contexte, lire, erreurs } = await enScene(browser, { avant: (jours * 1440 + heures * 60) * MINUTE });
    expect(await lire(), `${jours} j`).toEqual({ scene: `scene ${classe}`, dit, phrase: expect.stringContaining('Coup d’envoi dans') });
    expect(erreurs).toEqual([]);
    await contexte.close();
  }
});

test('au coup d’envoi, l’éclipse, pour les deux heures du match ; puis l’affiche revient, et le sous-bock dit le jour', async ({ browser }) => {
  const { contexte, onglet, lire } = await enScene(browser, { avant: 2 * MINUTE });
  expect(await lire()).toEqual({ scene: 'scene j0', dit: '2|min||', phrase: 'Coup d’envoi dans 2 min' });
  await onglet.clock.runFor(2.1 * MINUTE);
  await expect.poll(lire).toEqual({ scene: 'scene j0 eclipse', ...LE_JOUR });
  await onglet.clock.runFor(110 * MINUTE);
  expect((await lire()).scene).toBe('scene j0 eclipse');
  await onglet.clock.runFor(12 * MINUTE);
  expect(await lire()).toEqual({ scene: 'scene j0', ...LE_JOUR });
  await contexte.close();
});

test('une horloge fausse, une page rouverte après le match : la scène garde ce que la page disait, sans éclipse', async ({ browser }) => {
  for (const avant of [400 * 1440 * MINUTE, -3 * 60 * MINUTE, -400 * 1440 * MINUTE]) {
    const { contexte, lire } = await enScene(browser, { avant });
    expect(await lire(), `${avant / MINUTE} min`).toEqual({ scene: 'scene j7', ...LE_JOUR });
    await contexte.close();
  }
});

test('une scène qui n’est pas celle d’un match (sans jour écrit) : ni jour, ni éclipse', async ({ browser }) => {
  const { contexte, lire } = await enScene(browser, { avant: -5 * MINUTE, reecrire: (html) => html.replace(/<main[\s\S]*?<\/main>/, `<main>${SOUS_BOCK.replace('scene j7', 'scene scene--soir')}</main>`) });
  expect((await lire()).scene).toBe('scene scene--soir');
  await contexte.close();
});

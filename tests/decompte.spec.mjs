// Le temps qui reste avant le coup d’envoi (decompte.js) : sur un sous-bock (un match, un club, une compétition, en français et
// en anglais) : « Coup d’envoi dans 4 j 23 h », « Kick-off in 4 d 23 h ». Écrit à l’ouverture de la page, une fois par minute au plus ; sans script, avec une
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

const NB = '\u00a0';
const MATCH = '/matchs/psg-ol-2026-10-25/';
// Chaque page écrit le temps qui reste en chiffres (un sous-bock, des volets) et une phrase. Les règles d’une ligne seule se lisent sur la
// page d’une compétition où elle remplace le sous-bock (enLigne).
const COMPETITION = '/matchs/competition/ligue-1/';
const COMPETITION_EN_ANGLAIS = '/en/champions-league/';
const PAGES = [MATCH, '/matchs/club/psg/', '/regarder-le-match/paris/11e/', COMPETITION, COMPETITION_EN_ANGLAIS];
// Ce que le sous-bock dit dans la langue de la page : son jour sans script, le mot devant lui, la phrase et les chiffres à 2 h 18.
const MOTS = (chemin) => (chemin === COMPETITION_EN_ANGLAIS
  ? { jour: /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+ [A-Z][a-z]{2}$/, dans: /^in$/, debut: 'Kick-off in', phrase: `Kick-off in 2${NB}h${NB}18${NB}min`, chiffres: '2|h|18|min' }
  : { jour: /^(?:\d\d \d\d|(?:lun|mar|mer|jeu|ven|sam|dim)\. \d+ \p{L}+\.?)$/u, dans: /^dans$/, debut: 'Coup d’envoi dans', phrase: `Coup d’envoi dans 2${NB}h${NB}18`, chiffres: '2|h|18|' });
const enLigne = (html) => {
  const ligne = html.replace(/<div class="decompte reste [^"]*" data-decompte="([^"]+)">[\s\S]*?<\/div>/, '<p class="decompte" data-decompte="$1"></p>');
  expect(ligne).not.toBe(html);
  return ligne;
};
// « Ce soir » n’en a plus depuis le 30 décembre 2026 : l’affiche y change au doigt, avec son heure (tests/ce-soir-a-toucher.spec.mjs).
const SANS_LIGNE = ['/ce-soir/', '/matchs/', '/regarder-le-match/paris/', '/agenda/'];
const MINUTE = 60_000;

let dossier;
let serveur;
const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => { const { port } = sonde.address(); sonde.close(() => resoudre(port)); });
});
const lire = (chemin) => readFileSync(path.join(dossier, chemin, 'index.html'), 'utf8');
const envoiDe = (html) => /data-decompte="([^"]+)"/.exec(html)?.[1];
// Ce que dit la page à un lecteur d’écran : la ligne, ou la phrase cachée à côté des chiffres.
const phraseDe = (onglet) => onglet.locator('.decompte').evaluate((e) => (e.querySelector('b') ? e.querySelector('span') : e).textContent);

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
  // et l’éclipse du coup d’envoi (de 909 à 1 703 octets) ; puis « Commencé à 20:45 » pendant le match, la même chose en anglais, et
  // aujourd’hui cerclé dans le mois d’un club : 2 415 octets, 1 290 compressés.
  expect(statSync(path.join(racine, 'decompte.js')).size, 'octets').toBeLessThanOrEqual(2430);
  expect(script).not.toMatch(/setInterval|requestAnimationFrame|fetch\(|XMLHttpRequest|https?:|eval\(|innerHTML/);
});

test('les pages : un seul temps qui reste, sur le bon coup d’envoi, et son script, sur un match, un club, un arrondissement et une compétition ; nulle part ailleurs', () => {
  for (const chemin of PAGES) {
    const html = lire(chemin);
    expect(html.match(/data-decompte="/g), chemin).toHaveLength(1);
    expect(html.match(/<script src="\/decompte\.js" defer><\/script>/g), chemin).toHaveLength(1);
    // Le temps qui reste ne se fige jamais dans le HTML : la ligne est vide, la phrase cachée aussi.
    expect(html, chemin).not.toMatch(/Coup d’envoi dans|Kick-off in/);
    expect(html, chemin).toMatch(/class="decompte [^"]*" data-decompte="[^"]+"><span class="visuellement-cache"><\/span>/);
    // Le coup d’envoi que la page écrit aussi (un arrondissement le dit en toutes lettres, sans balise).
    if (!chemin.startsWith('/regarder-le-match/')) expect(html, chemin).toContain(`<time datetime="${envoiDe(html)}">`);
  }
  expect(envoiDe(lire(MATCH))).toBe('2026-10-25T20:45:00+01:00');
  for (const chemin of SANS_LIGNE) {
    const html = lire(chemin);
    expect(html, chemin).not.toContain('data-decompte');
    expect(html, chemin).not.toContain('decompte.js');
  }
  // Le temps et son script vont ensemble (le contrôle de chaque page).
  const p = { chemin: MATCH, contenu: lire(MATCH), type: 'match', indexable: false };
  expect(controlerLaPage({ ...p, contenu: p.contenu.replace('<script src="/decompte.js" defer></script>\n', '') }).join(' ')).toContain('vont ensemble');
  expect(controlerLaPage({ ...p, contenu: p.contenu.replace('data-decompte="', 'data-y="') }).join(' ')).toContain('vont ensemble');
});

test('une ligne : jours et heures ; un jour pile, les jours seuls ; moins d’un jour, heures et minutes ; moins d’une heure, les minutes ; la durée ne se coupe jamais', async ({ browser }) => {
  for (const [avant, duree] of [
    [4 * 1440 + 23 * 60, '4 j 23 h'], [1440, '1 j'], [2 * 60 + 18, '2 h 18'], [3 * 60 + 5, '3 h 05'], [2 * 60, '2 h'], [31, '31 min'], [1 / 3, '1 min'],
  ]) {
    const { contexte, onglet, ligne, erreurs } = await ouvrir(browser, COMPETITION, { avant: avant * MINUTE, reecrire: enLigne });
    await expect(ligne).toHaveText(`Coup d’envoi dans ${duree}`);
    // Le navigateur coupe la phrase avant la durée, jamais dedans (« 12 j / 22 h »).
    expect(await phraseDe(onglet)).toBe(`Coup d’envoi dans ${duree.replaceAll(' ', NB)}`);
    expect(erreurs).toEqual([]);
    await contexte.close();
  }
});

test('une fois par minute : la ligne suit l’horloge, et s’efface au coup d’envoi', async ({ browser }) => {
  const { contexte, onglet, ligne } = await ouvrir(browser, COMPETITION, { avant: 31 * MINUTE, reecrire: enLigne });
  await expect(ligne).toHaveText(`Coup d’envoi dans 31${NB}min`);
  await onglet.clock.runFor(61 * 1000);
  await expect(ligne).toHaveText(`Coup d’envoi dans 30${NB}min`);
  // Le coup d’envoi passe : la ligne s’efface, plus rien n’est programmé.
  await onglet.clock.runFor(31 * MINUTE);
  await expect(ligne).toHaveText('');
  await contexte.close();
});

test('un coup d’envoi passé ou une date illisible : aucune ligne', async ({ browser }) => {
  for (const options of [{ avant: -5 * MINUTE, reecrire: enLigne }, { avant: 0, reecrire: enLigne }, { reecrire: (html) => enLigne(html).replace(/data-decompte="[^"]*"/, 'data-decompte="bientôt"') }, { reecrire: (html) => enLigne(html).replace(/data-decompte="[^"]*"/, 'data-decompte=""') }]) {
    const { contexte, ligne, erreurs } = await ouvrir(browser, COMPETITION, options);
    await expect(ligne).toHaveText('');
    expect(erreurs).toEqual([]);
    await contexte.close();
  }
});

test('sans script : la ligne n’est pas là ; un sous-bock et des volets disent leur jour ou leur heure', async ({ browser }) => {
  for (const chemin of PAGES) {
    const { contexte, onglet, ligne } = await ouvrir(browser, chemin, { options: { javaScriptEnabled: false } });
    const { jour, dans } = MOTS(chemin);
    await expect(ligne, chemin).toBeVisible();
    expect((await onglet.locator('.decompte b').allTextContents()).join(' '), chemin).toMatch(jour);
    await expect(onglet.locator('.decompte small', { hasText: dans }), `${chemin} : pas de « dans » sans compte`).toBeHidden();
    await contexte.close();
  }
});

test('chaque page porteuse dit un temps vrai, de la même façon', async ({ browser }) => {
  for (const chemin of PAGES) {
    const { contexte, onglet, erreurs } = await ouvrir(browser, chemin, { avant: 2 * 60 * MINUTE + 18 * MINUTE });
    await onglet.clock.runFor(1500); // les volets et les sous-bocks hors d’un match disent d’abord ce que le HTML dit
    await expect.poll(() => phraseDe(onglet), chemin).toBe(MOTS(chemin).phrase);
    expect((await onglet.locator('.decompte :is(b, i)').allTextContents()).join('|'), chemin).toBe(MOTS(chemin).chiffres);
    expect(erreurs, chemin).toEqual([]);
    await contexte.close();
  }
});

test('« Réduire les animations » : le même temps, posé sans mouvement', async ({ browser }) => {
  for (const chemin of [COMPETITION, MATCH]) {
    const { contexte, onglet } = await ouvrir(browser, chemin, { avant: 90 * MINUTE, options: { reducedMotion: 'reduce' } });
    await expect.poll(() => phraseDe(onglet), chemin).toBe(`Coup d’envoi dans 1${NB}h${NB}30`);
    expect(await onglet.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.closest?.('.decompte')).length), chemin).toBe(0);
    await contexte.close();
  }
});

test('la politique de sécurité : le script est un fichier du site, rien d’en ligne, rien d’un autre site', async ({ browser }) => {
  const html = lire(MATCH);
  expect(html).toContain('script-src \'self\'');
  expect([...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]).filter((a) => a.includes('decompte'))).toEqual([' src="/decompte.js" defer']);
  const { contexte, onglet, erreurs } = await ouvrir(browser, MATCH, { avant: 45 * MINUTE });
  const requetes = [];
  onglet.on('request', (r) => requetes.push(r.url()));
  await onglet.reload();
  await expect.poll(() => phraseDe(onglet)).toBe(`Coup d’envoi dans 45${NB}min`);
  expect(requetes.filter((u) => !u.startsWith(serveur.adresse) && !u.startsWith('data:'))).toEqual([]);
  expect(erreurs.filter((e) => /Content Security Policy|CSP/i.test(e))).toEqual([]);
  await contexte.close();
});

for (const chemin of [MATCH, COMPETITION, COMPETITION_EN_ANGLAIS]) for (const largeur of [360, 412, 1280]) {
  test(`rien ne bouge quand le temps s’écrit, ${chemin} à ${largeur} px : la même hauteur avec et sans le script`, async ({ browser }) => {
    const mesures = [];
    for (const avecLeScript of [false, true]) {
      const contexte = await browser.newContext({ viewport: { width: largeur, height: 800 }, timezoneId: 'Europe/Paris' });
      const onglet = await contexte.newPage();
      await onglet.clock.install({ time: Date.parse(envoiDe(lire(chemin))) - (4 * 1440 + 23 * 60) * MINUTE });
      if (!avecLeScript) await onglet.route('**/decompte.js', (route) => route.abort());
      await onglet.goto(`${serveur.adresse}${chemin}`);
      if (avecLeScript) await expect.poll(() => phraseDe(onglet)).toContain(MOTS(chemin).debut);
      await onglet.evaluate(() => document.fonts.ready.then(() => {}));
      mesures.push(await onglet.evaluate(() => ({ page: Number(document.body.getBoundingClientRect().height.toFixed(2)), feuille: Math.round(document.querySelector('.feuille').getBoundingClientRect().top + scrollY) })));
      await contexte.close();
    }
    // Au demi-pixel : personne ne voit bouger moins.
    for (const cle of ['page', 'feuille']) expect(Math.abs(mesures[1][cle] - mesures[0][cle]), `${cle} : ${mesures[0][cle]} sans le script, ${mesures[1][cle]} avec`).toBeLessThanOrEqual(0.5);
  });
}

test('sur une page en anglais, le temps qui reste est en anglais ; pendant le match aussi', async ({ browser }) => {
  const enAnglais = (html) => html.replace('<html lang="fr"', '<html lang="en"');
  for (const [avant, phrase, chiffres] of [
    [4 * 1440 + 23 * 60, 'Kick-off in 4 d 23 h', '4|d|23|h'], [2 * 60 + 5, 'Kick-off in 2 h 5 min', '2|h|5|min'], [2 * 60, 'Kick-off in 2 h', '2|h||'], [12, 'Kick-off in 12 min', '12|min||'],
    [-20, 'Kicked off at 8:45 pm', 'Kicked off||at 8:45 pm|'],
  ]) {
    const { contexte, onglet, erreurs } = await ouvrir(browser, MATCH, { avant: avant * MINUTE, reecrire: enAnglais });
    expect((await phraseDe(onglet)).replaceAll(NB, ' ')).toBe(phrase);
    expect((await onglet.locator('.decompte :is(b, i)').allTextContents()).join('|')).toBe(chiffres);
    expect(erreurs).toEqual([]);
    await contexte.close();
  }
  for (const [ecrite, dite] of [['12:30', '12:30 pm'], ['11:00', '11:00 am'], ['00:15', '12:15 am']]) {
    const { contexte, onglet } = await ouvrir(browser, MATCH, { avant: -10 * MINUTE + (Date.parse('2026-10-25T20:45:00+01:00') - Date.parse(`2026-10-25T${ecrite}:00+01:00`)), reecrire: (html) => enAnglais(html).replace(/data-decompte="[^"]*"/, `data-decompte="2026-10-25T${ecrite}:00+01:00"`) });
    expect(await phraseDe(onglet)).toBe(`Kicked off at ${dite}`);
    await contexte.close();
  }
});

test('le mois d’un club : aujourd’hui, à Paris, est cerclé ; un autre mois, rien', async ({ browser }) => {
  const mois = (cle) => (html) => html.replace('</main>', `<ol data-mois="${cle}"><li data-j="24">24</li><li data-j="25">25</li><li data-j="26">26</li></ol></main>`);
  // 23:30 à New York le 24 : à Paris, on est déjà le 25.
  for (const [cle, attendu] of [['2026-10', ['25']], ['2026-11', []]]) {
    const contexte = await browser.newContext({ timezoneId: 'America/New_York' });
    const onglet = await contexte.newPage();
    await onglet.route(`**${MATCH}`, async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: mois(cle)(await r.text()) }); });
    await onglet.clock.install({ time: Date.parse('2026-10-25T04:30:00Z') });
    await onglet.goto(`${serveur.adresse}${MATCH}`);
    expect(await onglet.locator('.est-auj').allTextContents(), cle).toEqual(attendu);
    await contexte.close();
  }
});

// ---------- Les volets d’une page mise en scène (scene.mjs, compte) : l’heure dans le HTML, puis le temps qui reste ----------

const ENVOI = '2026-10-25T20:45:00+01:00';
// Une page du site, son contenu remplacé par les volets de la scène.
const enVolets = (html) => html.replace(/<main[\s\S]*?<\/main>/, `<main>${compte({ debut: Date.parse(ENVOI), heureConfirmee: true })}</main>`);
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
  const loin = await ouvrir(browser, COMPETITION, { avant: 400 * 1440 * MINUTE, reecrire: enLigne });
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

test('au coup d’envoi, l’éclipse et « Commencé à 20:45 », pour les deux heures du match ; puis l’affiche revient, et le sous-bock dit le jour', async ({ browser }) => {
  const { contexte, onglet, lire } = await enScene(browser, { avant: 2 * MINUTE });
  expect(await lire()).toEqual({ scene: 'scene j0', dit: '2|min||', phrase: 'Coup d’envoi dans 2 min' });
  await onglet.clock.runFor(2.1 * MINUTE);
  const pendant = { scene: 'scene j0 eclipse', dit: 'Commencé||à 20:45|', phrase: 'Commencé à 20:45' };
  await expect.poll(lire).toEqual(pendant);
  await onglet.clock.runFor(110 * MINUTE);
  expect(await lire()).toEqual(pendant);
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

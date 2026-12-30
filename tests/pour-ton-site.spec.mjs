// « Les matchs du week-end, sur ton site » (/matchs/pour-ton-site/, generateur/pour-ton-site.mjs) : ce que quelqu’un qui tient un site prend
// chez nous. Deux façons : un texte à copier, un lien.
// - Le texte est à lui : du texte seul, sans balise ni lien tout fait (Google tient pour artificiels les liens qu’on fait poser par les autres),
//   avec la date où il a été préparé ; notre adresse y est écrite en lettres, il la garde ou non.
// - Rien n’y charge quoi que ce soit chez l’autre, et la page ne promet pas ce qui n’existe pas.
// - Les deux façons sont au premier écran, et la première phrase dit ce qui les sépare : le texte ne bouge plus, le lien reste à jour.
// - Huit matchs au plus : quand il y en a d’autres, la page le dit, et le texte collé aussi, à celui qui le lira sans avoir vu la page.
// - Collé dans un article, le texte garde ses jours en gras et ses paragraphes, sans aucun style à nous ; ailleurs, c’est du texte seul.
// - Sans script, ou si le navigateur refuse la copie, le texte et l’adresse se prennent à la main ; aucun bouton mort.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { CAPTURE, construireLeSiteDExemple, contenuDuScenario, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { controlerLaPage, texteVisible } from '../generateur/controle.mjs';
import { estPermis, fichierDuChemin } from '../generateur/etat.mjs';
import { chargerLeVocabulaire, validerLaPage } from '../generateur/validateur.mjs';

const CHEMIN = '/matchs/pour-ton-site/';
const SEMAINE = 'https://baromatch.fr/matchs/';
const contenu = contenuDuScenario();
const vocabulaire = chargerLeVocabulaire();
const scenario = () => JSON.parse(readFileSync(SCENARIO, 'utf8'));
const listes = (matches) => ({ ...scenario(), matchNights: [], matches });
const batir = (options) => construireEnMemoire({ maintenant: MAINTENANT_DU_SCENARIO, racine, contenu, ...options });
const laPage = (resultat) => resultat.pages.find((p) => p.chemin === CHEMIN);
// Le texte tel que le bouton le copie : sans ses balises, blancs des bords retirés, espaces insécables comprises.
const leTexte = (p) => p.contenu.match(/<p [^>]*id="a-copier"[^>]*>([\s\S]*?)<\/p>/)[1].replace(/<[^>]+>/g, '').trim();
const simple = (texte) => texte.replace(/[\u00a0\u202f]/g, ' ');

test.describe('la page, telle que le générateur l’écrit', () => {
  test('elle existe, dans l’index, passe tous les contrôles et s’écrit à sa place', async () => {
    const p = laPage(await batir({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE }));
    expect(p).toBeTruthy();
    expect(p.indexable).toBe(true);
    expect(controlerLaPage(p)).toEqual([]);
    expect(validerLaPage(vocabulaire, p.contenu)).toEqual([]);
    expect(estPermis(fichierDuChemin(CHEMIN))).toBe(true);
    expect(p.barsNommes).toEqual([]);
  });

  test('le texte : les matchs du week-end, jour par jour, à l’heure de Paris, et le jour où il a été préparé', async () => {
    const matches = [
      ['a', '2026-10-24T19:00:00Z', 'Ligue 1', 'Paris Saint-Germain', 'Olympique Lyonnais'],
      ['b', '2026-10-25T14:00:00Z', 'Premier League', 'Arsenal FC', 'Chelsea FC'],
      ['c', '2026-10-25T19:45:00Z', 'Ligue 1', 'Olympique de Marseille', 'AS Monaco', { heureProvisoire: true }],
      ['d', '2026-10-25T16:00:00Z', 'Ligue 1', 'RC Lens', 'LOSC Lille', { status: 'POSTPONED' }],
      ['e', '2026-10-27T20:00:00Z', 'Ligue 1', 'OGC Nice', 'Toulouse FC'],
      ['f', '2026-10-23T18:45:00Z', 'Ligue 1', 'Stade Rennais FC', 'RC Strasbourg Alsace'],
      ['g', '2026-10-24T14:00:00Z', 'Premier League', 'Liverpool FC', 'Everton FC'],
      ['h', '2026-10-24T16:30:00Z', 'Premier League', 'Manchester City', 'Fulham FC'],
      ['i', '2026-10-24T12:00:00Z', 'LaLiga', 'Real Madrid', 'Getafe CF'],
      ['j', '2026-10-25T15:00:00Z', 'LaLiga', 'FC Barcelona', 'Villarreal CF'],
      ['k', '2026-10-25T12:00:00Z', 'Ligue 1', 'Stade Brestois', 'Toulouse FC'],
    ].map(([id, startAt, league, homeTeam, awayTeam, plus = {}]) => ({ id, startAt, league, homeTeam, awayTeam, ...plus }));
    const p = laPage(await batir({ brut: listes(matches) }));
    // Le dimanche 25 octobre, Paris a changé d’heure dans la nuit : 14 h UTC, c’est 15 h. Neuf matchs se jouent, huit y sont.
    expect(simple(leTexte(p))).toBe([
      'Les matchs du week-end, à l’heure de Paris',
      '',
      'Vendredi 23 octobre',
      '20:45 · Rennes – Strasbourg (Ligue 1)',
      '',
      'Samedi 24 octobre',
      '14:00 · Real Madrid – Getafe (LaLiga)',
      '16:00 · Liverpool – Everton (Premier League)',
      '18:30 · Man City – Fulham (Premier League)',
      '21:00 · PSG – OL (Ligue 1)',
      '',
      'Dimanche 25 octobre',
      '15:00 · Arsenal – Chelsea (Premier League)',
      '16:00 · Barça – Villarreal (LaLiga)',
      'Heure à confirmer · OM – Monaco (Ligue 1)',
      '',
      'Un choix parmi les 9 matchs du week-end sur Baromatch, préparé le vendredi 23 octobre. Tous les matchs de la semaine : baromatch.fr/matchs',
    ].join('\n'));
  });

  test('quand il n’y a que huit matchs sur tous ceux du week-end, le texte collé le dit lui-même, du même nombre que la page', async () => {
    const p = laPage(await batir({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE }));
    const [, total] = simple(texteVisible(p.contenu)).match(/Baromatch suit (\d+) matchs du week-end\. On en a choisi 8/);
    expect(Number(total)).toBeGreaterThan(8);
    const lignes = simple(leTexte(p)).split('\n');
    expect(lignes.filter((l) => l.includes(' · '))).toHaveLength(8);
    expect(lignes.at(-1)).toMatch(new RegExp(`^Un choix parmi les ${total} matchs du week-end sur Baromatch, préparé le \\S+ \\d+ \\S+\\. Tous les matchs de la semaine : baromatch\\.fr/matchs$`));
  });

  test('une ligne étroite ne coupe ni « à l’heure », ni le nom d’une compétition, et ne commence pas par un tiret', async () => {
    const p = laPage(await batir({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE }));
    const lignes = leTexte(p).split('\n');
    expect(lignes[0]).toMatch(/à\u00a0l’heure de\u00a0Paris$/);
    const matchs = lignes.filter((l) => l.includes(' · '));
    expect(matchs.length).toBeGreaterThan(2);
    for (const ligne of matchs) {
      expect(ligne).toMatch(/\u00a0– \S/);
      expect(ligne.match(/\([^()]*\)$/)[0]).not.toContain(' ');
    }
    // Ni la date du jour où il a été préparé : « 30 / décembre ».
    expect(lignes.at(-1)).toMatch(/ le \S+ \d+(?:er)?\u00a0\S+\. /);
  });

  test('la première phrase dit ce qui sépare les deux façons, et le lien reste offert quand aucun match n’est annoncé', async () => {
    const p = laPage(await batir({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE }));
    const mot = simple(p.contenu.match(/<p class="atelier__mot">([^<]*)<\/p>/)[1]);
    expect(mot).toMatch(/texte .*ne bouge plus/);
    expect(mot).toMatch(/lien.* reste à jour/);
    const gestes = (q) => [...q.contenu.match(/<div class="atelier__gestes">([\s\S]*?)<\/div>/)[1].matchAll(/data-copie="([^"]+)"/g)].map((m) => m[1]);
    expect(gestes(p)).toEqual(['a-copier', 'adresse']);
    expect(gestes(laPage(await batir({ brut: listes([]) })))).toEqual(['adresse']);
  });

  test('le texte ne porte ni lien, ni balise, ni adresse complète : rien n’est posé à la place de celui qui colle', async () => {
    const p = laPage(await batir({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE }));
    const bloc = p.contenu.match(/<p [^>]*id="a-copier"[^>]*>[\s\S]*?<\/p>/)[0];
    expect(bloc).not.toMatch(/<a\b|href=/);
    expect(leTexte(p)).not.toMatch(/https?:|www\.|[<>]/);
    expect(leTexte(p).match(/baromatch\.fr/g)).toHaveLength(1);
  });

  test('elle ne promet que ce qui existe : ni cadre, ni module, ni mise à jour chez l’autre ; aucun chiffre sur nous', async () => {
    const p = laPage(await batir({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE }));
    expect(p.contenu).not.toMatch(/<iframe|<textarea|<form|<input/);
    expect(texteVisible(p.contenu)).not.toMatch(/cadre|widget|iframe|module|se met à jour/i);
    // L’appli n’est pas ouverte : la page le dit.
    expect(contenu.marque.appli.ouverte).toBe(false);
    expect(simple(texteVisible(p.contenu))).toContain('pas encore ouverte');
  });

  test('trop peu de matchs connus, ou aucun : pas de texte, la page le dit, sort de l’index, et le lien reste', async () => {
    const connus = [
      ['a', '2026-10-24T19:00:00Z', 'Ligue 1', 'Paris Saint-Germain', 'Olympique Lyonnais'], ['b', '2026-10-25T14:00:00Z', 'Premier League', 'Arsenal FC', 'Chelsea FC'],
      ['c', '2026-10-25T19:45:00Z', 'Ligue 1', 'Olympique de Marseille', 'AS Monaco'], ['d', '2026-10-31T20:00:00Z', 'Ligue 1', 'OGC Nice', 'Toulouse FC'],
    ].map(([id, startAt, league, homeTeam, awayTeam]) => ({ id, startAt, league, homeTeam, awayTeam }));
    for (const [n, matches] of [[3, connus], [1, connus.slice(0, 1)], [0, connus.slice(3)]]) {
      const p = laPage(await batir({ brut: listes(matches) }));
      expect(p.indexable, `${n} matchs`).toBe(false);
      expect(p.contenu).not.toContain('id="a-copier"');
      expect(p.contenu).not.toContain('data-copie="a-copier"');
      expect(simple(texteVisible(p.contenu))).toContain('Pas assez de matchs annoncés ce week-end pour en faire un texte. Prends le lien : il reste à jour.');
      // Le reste de la page ne parle pas d’un texte qui n’y est pas, et le lien est la première chose à prendre, pas un « ou ».
      const visible = simple(texteVisible(p.contenu.replace(/<h2 [^>]*visuellement-cache[\s\S]*?<\/h2>/, '')));
      expect(visible).toContain('Pas assez de matchs');
      expect(visible).not.toMatch(/Comment faire|On en a choisi|Le texte|Ou juste/);
      expect(p.contenu.match(/<section class="([^"]*)" aria-labelledby="titre-lien"/)[1]).toContain('chap--ouvre');
      expect(p.contenu).toContain('class="scene__bouton" data-copie="adresse"');
      expect(controlerLaPage(p)).toEqual([]);
    }
  });

  test('la page de la semaine y mène, d’un lien', async () => {
    const { pages } = await batir({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE });
    expect(pages.find((p) => p.chemin === '/matchs/').contenu.split(`href="${CHEMIN}"`)).toHaveLength(2);
  });
});

const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => { const { port } = sonde.address(); sonde.close(() => resoudre(port)); });
});
test.describe('dans un navigateur', () => {
  let dossier;
  let serveur;
  test.beforeAll(async () => {
    dossier = mkdtempSync(path.join(tmpdir(), 'pour-ton-site-'));
    await construireLeSiteDExemple(dossier, { rendu: null, source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE });
    serveur = await demarrerServeur(await portLibre(), -1, { dossier });
  });
  test.afterAll(async () => {
    await serveur?.arreter();
    rmSync(dossier, { recursive: true, force: true });
  });
  const ouvrir = async (onglet) => {
    await onglet.goto(`${serveur.adresse}${CHEMIN}`);
    await onglet.evaluate(() => document.fonts.ready);
  };

  test('un toucher copie le texte entier, un autre l’adresse ; chaque bouton reprend son mot', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const onglet = await contexte.newPage();
    await ouvrir(onglet);
    const texte = onglet.getByRole('button', { name: 'Copier le texte' });
    await texte.click();
    await expect(onglet.getByRole('button', { name: 'Copié' })).toBeVisible();
    await expect(onglet.getByRole('status')).toHaveText('C’est copié.');
    const pris = simple(await onglet.evaluate(() => navigator.clipboard.readText()));
    expect(pris).toMatch(/^Les matchs du week-end, à l’heure de Paris\n\n/);
    expect(pris).toMatch(/\n\nUn choix parmi les \d+ matchs du week-end sur Baromatch, préparé le jeudi 15 octobre\. Tous les matchs de la semaine : baromatch\.fr\/matchs$/);
    await expect(texte).toBeVisible();
    // Le même geste en haut de la page et à côté de l’adresse.
    const liens = onglet.getByRole('button', { name: 'Copier le lien' });
    await expect(liens).toHaveCount(2);
    for (const i of [0, 1]) {
      await onglet.evaluate(() => navigator.clipboard.writeText('vide'));
      await liens.nth(i).click();
      await expect.poll(() => onglet.evaluate(() => navigator.clipboard.readText())).toBe(SEMAINE);
      await expect(liens).toHaveCount(2);
    }
    await contexte.close();
  });

  test('les deux façons sont au premier écran d’un téléphone, une seule en ambre', async ({ page: onglet }) => {
    await onglet.setViewportSize({ width: 390, height: 664 });
    await ouvrir(onglet);
    for (const nom of ['Copier le texte', 'Copier le lien']) {
      const { y, height } = await onglet.getByRole('button', { name: nom }).first().boundingBox();
      expect(y + height).toBeLessThan(664);
    }
    await expect(onglet.locator('.scene__bouton')).toHaveCount(1);
  });

  test('les boutons arrivent sans que rien ne bouge : leur place est gardée pendant que le script se charge', async ({ page: onglet }) => {
    let partir;
    await onglet.route('**/presse.js', async (route) => { await new Promise((suite) => { partir = suite; }); await route.continue(); });
    const hauts = () => onglet.evaluate(() => ['#a-copier', '#adresse', '#titre-qui'].map((quoi) => Math.round(document.querySelector(quoi).getBoundingClientRect().top + window.scrollY)));
    const copier = onglet.getByRole('button', { name: 'Copier le texte' });
    for (const largeur of [320, 390, 1366]) {
      partir = null;
      await onglet.setViewportSize({ width: largeur, height: 844 });
      await onglet.goto(`${serveur.adresse}${CHEMIN}`, { waitUntil: 'commit' });
      await expect(onglet.locator('footer')).toBeVisible();
      await onglet.evaluate(() => document.fonts.ready);
      await expect.poll(() => Boolean(partir)).toBe(true);
      await expect(copier).toHaveCount(0);
      const avant = await hauts();
      partir();
      await expect(copier).toBeVisible();
      expect(await hauts(), `à ${largeur} px`).toEqual(avant);
    }
  });

  test('« week-end » ne se coupe jamais à son tiret, de 320 px au grand écran', async ({ page: onglet }) => {
    for (const largeur of [320, 360, 390, 412, 768, 1366]) {
      await onglet.setViewportSize({ width: largeur, height: 844 });
      await ouvrir(onglet);
      const coupes = await onglet.evaluate(() => {
        const vus = [];
        const marche = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
        for (let n = marche.nextNode(); n; n = marche.nextNode()) {
          for (const { index } of n.data.matchAll(/week-end/g)) {
            const mot = document.createRange();
            mot.setStart(n, index);
            mot.setEnd(n, index + 'week-end'.length);
            vus.push({ phrase: n.data.trim().slice(0, 60), lignes: new Set([...mot.getClientRects()].map((r) => Math.round(r.top))).size });
          }
        }
        return { vus: vus.length, coupes: vus.filter((v) => v.lignes > 1).map((v) => v.phrase) };
      });
      expect(coupes.vus).toBeGreaterThan(2);
      expect(coupes.coupes, `à ${largeur} px`).toEqual([]);
    }
    // Une étape est une grille (son numéro, sa phrase) : la phrase y est d’un seul morceau, sinon le mot part seul sur sa ligne.
    const morceaux = await onglet.locator('.regarder-etapes li').evaluateAll((etapes) => etapes.map((li) => [...li.childNodes].filter((n) => n.nodeType === 1 || n.data.trim()).length));
    expect(morceaux).toEqual([1, 1, 1]);
  });

  // Ce que la page d’un autre reçoit : ses paragraphes, ses jours en gras, rien de notre style, aucun lien.
  const riche = (onglet) => onglet.evaluate(async () => {
    const [prise] = await navigator.clipboard.read();
    return { types: [...prise.types].sort(), html: await (await prise.getType('text/html')).text() };
  });
  test('collé dans un article, le texte garde ses jours en gras et ses paragraphes, sans style ni lien', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const onglet = await contexte.newPage();
    await ouvrir(onglet);
    await onglet.getByRole('button', { name: 'Copier le texte' }).click();
    await expect(onglet.getByRole('button', { name: 'Copié' })).toBeVisible();
    const { types, html } = await riche(onglet);
    expect(types).toEqual(['text/html', 'text/plain']);
    expect(html).toMatch(/<p><b>Les matchs du week-end,/);
    expect(html).toMatch(/<p><b>Samedi 17 octobre<\/b><br>\d\d:\d\d · /);
    expect(html).not.toMatch(/<a\b|href|style=|class=|<span|<div/);
    // Les mêmes mots des deux côtés.
    const mots = (texte) => simple(texte).replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    expect(mots(html)).toBe(mots(await onglet.evaluate(() => navigator.clipboard.readText())));
    await contexte.close();
  });

  test('pris à la main, le texte part comme avec le bouton : ni notre police, ni nos couleurs, ni notre fond blanc', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const onglet = await contexte.newPage();
    await ouvrir(onglet);
    const bouton = onglet.getByRole('button', { name: 'Copier le texte' });
    await bouton.click();
    await expect(onglet.getByRole('button', { name: 'Copié' })).toBeVisible();
    const duBouton = await riche(onglet);
    await onglet.evaluate(() => navigator.clipboard.writeText('vide'));
    await onglet.locator('#a-copier').click();
    await onglet.keyboard.press('ControlOrMeta+C');
    await expect.poll(() => onglet.evaluate(() => navigator.clipboard.readText())).not.toBe('vide');
    expect(await riche(onglet)).toEqual(duBouton);
    // Le reste de la page se copie comme partout.
    await onglet.locator('h1').selectText();
    await onglet.keyboard.press('ControlOrMeta+C');
    await expect.poll(async () => simple(await onglet.evaluate(() => navigator.clipboard.readText())).trim()).toBe('Les matchs du week-end, sur ton site');
    await contexte.close();
  });

  test('un navigateur qui ne sait prendre que du texte prend le texte', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const onglet = await contexte.newPage();
    await onglet.addInitScript(() => { delete window.ClipboardItem; });
    await ouvrir(onglet);
    await onglet.getByRole('button', { name: 'Copier le texte' }).click();
    await expect(onglet.getByRole('button', { name: 'Copié' })).toBeVisible();
    expect(simple(await onglet.evaluate(() => navigator.clipboard.readText()))).toMatch(/^Les matchs du week-end, à l’heure de Paris\n\n[A-Z][a-z]+ \d+ octobre\n\d\d:\d\d · /);
    await contexte.close();
  });

  test('sans script : aucun bouton, le texte et l’adresse sont là et se prennent d’un toucher', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const onglet = await contexte.newPage();
    await onglet.goto(`${serveur.adresse}${CHEMIN}`);
    await expect(onglet.locator('main button:visible')).toHaveCount(0);
    for (const id of ['a-copier', 'adresse']) {
      await expect(onglet.locator(`#${id}`)).toBeVisible();
      await expect(onglet.locator(`#${id}`)).toHaveCSS('user-select', 'all');
    }
    await contexte.close();
  });

  test('un navigateur qui refuse la copie le dit', async ({ page: onglet }) => {
    await onglet.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('non')) } }); });
    await ouvrir(onglet);
    await onglet.getByRole('button', { name: 'Copier le texte' }).click();
    await expect(onglet.getByRole('status')).toHaveText(/prends le texte à la main/);
  });

  for (const [largeur, taille] of [[320, 100], [390, 100], [390, 200], [768, 100], [1280, 100]]) {
    test(`rien ne déborde à ${largeur} px, texte à ${taille} %, et chaque geste a sa place pour le doigt`, async ({ page: onglet }) => {
      await onglet.setViewportSize({ width: largeur, height: 844 });
      await ouvrir(onglet);
      await onglet.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; }, taille);
      expect(await onglet.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      for (const bouton of await onglet.locator('main button:visible').all()) expect((await bouton.boundingBox()).height).toBeGreaterThanOrEqual(44);
    });
  }
});

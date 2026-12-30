// Un bar sur les pages de son match, de sa ville et de son arrondissement : la même main que sa page (generateur/gabarits.mjs, leChemin,
// leursSupporters). Où il est (la station qu’il a confirmée, ses lignes, la marche ; sinon son quartier et sa rue), et qui il reçoit,
// seulement s’il l’a dit. La source du métro s’écrit une fois sur chaque page qui en montre. Le scénario inventé, le 23 octobre 2026.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple, contenuDuScenario, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { controlerLaPage } from '../generateur/controle.mjs';

const MATCH = '/matchs/psg-ol-2026-10-25/';
const SOURCE = 'Stations de métro : Île-de-France Mobilités, Licence Ouverte v2.0.';
const METRO = { station: 'Bastille', lines: ['1', '5', '8'], walkMinutes: 4, attribution: SOURCE };
const contenu = contenuDuScenario();
const lireLeScenario = () => JSON.parse(readFileSync(SCENARIO, 'utf8'));
// Le Zinc : sa station, et les supporters qu’il reçoit pour PSG – OL. enPlus : d’autres bars, à Paris, qui annoncent ce match aussi.
const scenario = ({ transit = METRO, coin = null, enPlus = [] } = {}) => {
  const brut = lireLeScenario();
  const duMatch = (n) => brut.matches.find((m) => m.id === (n.match?.id ?? n.matchId));
  for (const n of brut.matchNights.filter((x) => x.bar.id === 'b-zinc')) Object.assign(n, { bar: { ...n.bar, transit }, supportersCorner: coin });
  const nuit = brut.matchNights.find((n) => n.bar.id === 'b-zinc' && duMatch(n)?.awayTeam === 'Olympique Lyonnais');
  for (const [id, name, address] of enPlus) {
    brut.bars.push({ ...brut.bars.find((b) => b.id === 'b-zinc'), id, name, address });
    brut.matchNights.push({ ...nuit, id: `n-${id}`, bar: { ...nuit.bar, id, name, address, transit: null }, offer: null, supportersCorner: null });
  }
  return brut;
};
const AUTRES = [['b-v1', 'La Lucarne', '31 Rue Monge, 75005 Paris'], ['b-v2', 'Le Vestiaire', '4 Rue des Halles, 75001 Paris']];
const avecEux = { ...contenu, publies: [...contenu.publies, ...AUTRES.map(([id]) => id)] };
const construit = (brut, avec = contenu) => construireEnMemoire({ brut, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: avec });
const pageDe = (site, chemin) => { const p = site.pages.find((x) => x.chemin === chemin); expect(p, chemin).toBeTruthy(); return p; };
const sceneDe = (html) => html.match(/<section class="scene [\s\S]*?<\/section>/)[0];
const lire = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/[\u00A0\u202F]/g, ' ').replace(/\s+/g, ' ').trim();

test('la page d’un match : au premier écran, les bars qui l’annoncent, par leur nom, et où ils sont ; plus la phrase générale', async () => {
  const p = pageDe(await construit(scenario({ coin: 'HOME' })), MATCH);
  const dit = lire(sceneDe(p.contenu));
  expect(dit).toContain('Coup d’envoi dimanche 25 octobre à 20:45 Où le regarder La Cave des Gones Lyon 2e, ');
  expect(dit).toContain('Le Zinc des Amis Métro 1 5 8 Bastille, 4 min à pied Avec les supporters du PSG Me prévenir');
  // Un bar de Lyon parmi eux : l’appli n’y a pas de date. À Paris seulement : où se gardera la place.
  expect(dit).toMatch(/On t’écrit quand l’appli ouvre dans ta ville\. Gratuite, en test sur iPhone et Android\.$/);
  expect(lire(sceneDe(pageDe(await construit(scenario()), '/matchs/psg-barca-2026-10-24/').contenu))).toMatch(/Bientôt, tu garderas ta place dans l’appli\. On t’écrit quand elle ouvre\. C’est gratuit\.$/);
  expect(sceneDe(p.contenu)).toContain('<a href="/bar/le-zinc-des-amis-paris-11/">Le Zinc des Amis</a>');
  expect(dit).not.toMatch(/te trouve un bar|l’annoncent, à/);
  expect(p.contenu.match(/<a class="scene__bouton"/g)).toHaveLength(1);
  expect(controlerLaPage(p)).toEqual([]);
});

test('la page d’un match : deux bars au plus au premier écran, puis un lien vers tous ; sans bar, la page ne bouge pas', async () => {
  const site = await construit(scenario({ enPlus: AUTRES }), avecEux);
  const scene = sceneDe(pageDe(site, MATCH).contenu);
  expect(scene.match(/<li class="chez__bar">/g)).toHaveLength(2);
  expect(scene.replace(/\u00A0/g, ' ')).toContain('<a href="#titre-bars">Les 4 bars qui l’annoncent</a>');
  const seul = sceneDe(pageDe(site, '/matchs/om-nice-2026-10-28/').contenu);
  expect(seul).not.toContain('class="chez"');
  expect(lire(seul)).toContain('À Paris, l’appli Baromatch te trouve un bar qui passe ton match et t’y garde une place.');
});

test('« Ta soirée, heure par heure » : seulement tant qu’aucun bar n’annonce le match', async () => {
  const site = await construit(scenario());
  expect(pageDe(site, MATCH).contenu).not.toContain('id="titre-fil"');
  expect(pageDe(site, '/matchs/om-nice-2026-10-28/').contenu).toContain('id="titre-fil"');
});

test('l’entrée d’un bar, sur les pages du match, de la ville et de l’arrondissement : le métro avant la rue, et la source une seule fois', async () => {
  const site = await construit(scenario({ coin: 'AWAY' }));
  for (const chemin of [MATCH, '/regarder-le-match/paris/', '/regarder-le-match/paris/11e/']) {
    const { contenu: html } = pageDe(site, chemin);
    const carte = lire(html.match(/<li class="regarder-carte">\s*<h\d class="regarder-carte__nom"><a href="\/bar\/le-zinc[\s\S]*?<\/li>\n/)[0]);
    expect(carte, chemin).toMatch(/^Le Zinc des Amis Métro 1 5 8 Bastille, 4 min à pied 12 Rue Oberkampf, 75011 Paris/);
    expect(carte.includes('Avec les supporters de l’OL'), chemin).toBe(chemin === MATCH);
    expect(lire(html).split(SOURCE).length - 1, chemin).toBe(1);
    expect(html, chemin).not.toContain('data-source');
    expect(html, chemin).toContain('<link rel="stylesheet" href="/metro.css">');
  }
  // La page du bar garde la sienne, sous son adresse.
  expect(lire(pageDe(site, '/bar/le-zinc-des-amis-paris-11/').contenu).split(SOURCE)).toHaveLength(2);
});

test('sans station confirmée, sans supporters : rien n’en est dit, nulle part, et aucune source', async () => {
  const site = await construit(scenario({ transit: null }));
  for (const chemin of [MATCH, '/regarder-le-match/paris/', '/regarder-le-match/paris/11e/']) {
    expect(lire(pageDe(site, chemin).contenu.replace(/<head>[\s\S]*?<\/head>/, '')), chemin).not.toMatch(/à pied|Île-de-France Mobilités|avec les supporters/i);
    expect(pageDe(site, chemin).contenu, chemin).not.toContain('metro.css');
  }
  expect(lire(sceneDe(pageDe(site, MATCH).contenu))).toContain('Le Zinc des Amis Paris 11e, 12 Rue Oberkampf Me prévenir');
});

test.describe('au navigateur', () => {
  let dossier; let serveur;
  // Le pire des cas : sur PSG – Barça, deux bars qui reçoivent des supporters, l’un à une station longue ; sur PSG – OL, quatre bars.
  const LONGUE = { ...METRO, station: 'Barbès - Rochechouart', lines: ['2', '4'], walkMinutes: 12 };
  const lePire = () => {
    const brut = scenario({ coin: 'HOME', enPlus: AUTRES });
    const barca = brut.matchNights.find((n) => n.id === 'n-zinc-barca');
    brut.matchNights.push({ ...barca, id: 'n-pire', bar: { ...barca.bar, id: 'b-v1', name: AUTRES[0][1], address: AUTRES[0][2], transit: LONGUE }, offer: null, supportersCorner: 'AWAY' });
    for (const n of brut.matchNights) if (n.bar.id === 'b-v1') n.bar.transit = LONGUE;
    return brut;
  };
  test.beforeAll(async () => {
    dossier = mkdtempSync(path.join(tmpdir(), 'voisines-'));
    const fichier = path.join(dossier, 'scenario.json');
    writeFileSync(fichier, JSON.stringify(lePire()));
    await construireLeSiteDExemple(path.join(dossier, 'site'), { source: `scenario:${fichier}`, contenu: avecEux, rendu: null });
    const port = await new Promise((oui) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port: p } = s.address(); s.close(() => oui(p)); }); });
    serveur = await demarrerServeur(port, -1, { dossier: path.join(dossier, 'site') });
  });
  test.afterAll(async () => { await serveur?.arreter?.(); rmSync(dossier, { recursive: true, force: true }); });

  test('le bouton entier dans l’écran, les barres du navigateur ouvertes ; rien ne dépasse, le texte à 200 % non plus', async ({ page }) => {
    for (const chemin of [MATCH, '/matchs/psg-barca-2026-10-24/']) for (const [width, height, texte = 100] of [[390, 844], [390, 664], [360, 640], [430, 740], [1366, 768], [320, 640], [320, 640, 200], [390, 844, 200]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`${serveur.adresse}${chemin}`);
      if (texte !== 100) await page.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; }, texte);
      const vu = await page.evaluate(() => ({ bas: document.querySelector('.scene__bouton').getBoundingClientRect().bottom, large: document.documentElement.scrollWidth, liens: [...document.querySelectorAll('.chez li a')].map((a) => a.closest('li').getBoundingClientRect().height) }));
      if (texte === 100 && width > 320) expect(vu.bas, `${chemin}, ${width} × ${height}`).toBeLessThanOrEqual(height);
      expect(vu.large, `${width} × ${height}, ${texte} %`).toBeLessThanOrEqual(width);
      for (const h of vu.liens) expect(h).toBeGreaterThanOrEqual(44);
    }
  });
});

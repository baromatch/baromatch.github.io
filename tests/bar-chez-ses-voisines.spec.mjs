// Un bar sur les pages de son match, de sa ville, de son arrondissement et des clubs qu’il passe : la même main que sa page
// (generateur/gabarits.mjs, leMetro, leursSupporters, chezEux). Où il est (la station qu’il a confirmée, ses lignes, la marche ; sinon son quartier et sa rue), et qui il reçoit,
// seulement s’il l’a dit. La source du métro s’écrit une fois sur chaque page qui en montre. Le scénario inventé, le 23 octobre 2026.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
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
  expect(dit).toContain('Coup d’envoi dimanche 25 octobre à 20:45 Ces bars le diffusent La Cave des Gones Lyon 2e, ');
  expect(dit).toContain('Le Zinc des Amis Métro 1 5 8 Bastille, 4 min à pied Avec les supporters du PSG Me prévenir');
  // Un bar de Lyon parmi eux : l’appli n’y a pas de date. À Paris seulement : où se gardera la place.
  expect(dit).toMatch(/On t’écrit quand l’appli ouvre dans ta ville\. Gratuite, en test sur iPhone et Android\.$/);
  expect(lire(sceneDe(pageDe(await construit(scenario()), '/matchs/psg-barca-2026-10-24/').contenu))).toMatch(/Bientôt, tu garderas ta place dans l’appli\. On t’écrit quand l’appli ouvre\. C’est gratuit\.$/);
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

test('un seul bar passe le match : sa rue aussi, pour que l’ami à qui on envoie la page sache où aller ; sans station, une seule fois', async () => {
  const dit = async (options) => {
    const brut = scenario(options);
    brut.matchNights = brut.matchNights.filter((n) => n.id !== 'n-comptoir-barca');
    return lire(sceneDe(pageDe(await construit(brut), '/matchs/psg-barca-2026-10-24/').contenu));
  };
  expect(await dit({ coin: 'HOME' })).toContain('à 21:00 Ce bar le diffuse Le Zinc des Amis Métro 1 5 8 Bastille, 4 min à pied 12 Rue Oberkampf Avec les supporters du PSG Me prévenir');
  expect(await dit({ transit: null })).toContain('à 21:00 Ce bar le diffuse Le Zinc des Amis Paris 11e, 12 Rue Oberkampf Me prévenir');
});

const ONZIEME = '/regarder-le-match/paris/11e/';
const DU_ONZIEME = [['b-v1', 'La Lucarne', '31 Rue de Montreuil, 75011 Paris'], ['b-v2', 'Le Vestiaire', '4 Rue de la Roquette, 75011 Paris']];
test('la page d’un arrondissement : au premier écran, ses bars par leur nom et où ils sont, celui du prochain match d’abord ; deux au plus, puis un lien vers tous', async () => {
  const scenes = await Promise.all([0, 1, 2].map(async (n) => sceneDe(pageDe(await construit(scenario({ enPlus: DU_ONZIEME.slice(0, n) }), avecEux), ONZIEME).contenu)));
  const ZINC = 'Le Zinc des Amis Métro 1 5 8 Bastille, 4 min à pied';
  const LUCARNE = 'La Lucarne Paris 11e, 31 Rue de Montreuil';
  const SUITE = 'Me prévenir Bientôt, tu garderas ta place dans l’appli. On t’écrit quand l’appli ouvre. C’est gratuit.';
  // Le prochain match qu’ils passent, son jour, puis ses bars à la place de la phrase et du compte seul.
  expect(lire(scenes[0])).toContain(`1 bar du 11e diffuse ce match. ${ZINC} 12 Rue Oberkampf ${SUITE}`);
  expect(lire(scenes[0])).toMatch(/PSG – Barça Samedi 24 octobre, 21:00, [^.]+ 1 bar du 11e/);
  expect(lire(scenes[1])).toContain(`2 bars du 11e sont sur Baromatch. ${ZINC} ${LUCARNE} ${SUITE}`);
  expect(lire(scenes[2])).toContain(`3 bars du 11e sont sur Baromatch. ${ZINC} ${LUCARNE} Les 3 bars du 11e ${SUITE}`);
  expect(scenes[2]).toContain('<a href="#titre-bars">');
  for (const scene of scenes) {
    expect(scene).toContain('<a href="/bar/le-zinc-des-amis-paris-11/">Le Zinc des Amis</a>');
    expect(scene).not.toMatch(/class="scene__(phrase|verite)"/);
    expect(scene.match(/<a class="scene__bouton"/g)).toHaveLength(1);
  }
});

test('la page d’un arrondissement : « diffusent ce match » seulement quand c’est vrai de tous ses bars', async () => {
  const brut = scenario({ enPlus: DU_ONZIEME.slice(0, 1) });
  const tete = async () => lire(sceneDe(pageDe(await construit(brut, avecEux), ONZIEME).contenu)).match(/(PSG – \S+) .* (\d bars? du 11e [^.]+\.)/).slice(1);
  // PSG – Barça : le Zinc seul. Sans cette soirée, le prochain match du 11e est PSG – OL, que les deux passent.
  expect(await tete()).toEqual(['PSG – Barça', '2 bars du 11e sont sur Baromatch.']);
  brut.matchNights = brut.matchNights.filter((n) => !n.id.startsWith('n-zinc-barca'));
  expect(await tete()).toEqual(['PSG – OL', '2 bars du 11e diffusent ce match.']);
});

test('la page d’un arrondissement : un bar sans soirée cette semaine est nommé quand même ; sans bar, à la même place, ce qu’on demande au téléphone, la vérité, et ce que Baromatch fera', async () => {
  const brut = scenario();
  brut.matchNights = brut.matchNights.filter((n) => n.bar.id !== 'b-zinc');
  const site = await construit(brut);
  const scene = lire(sceneDe(pageDe(site, ONZIEME).contenu));
  expect(scene).toContain('1 bar du 11e est sur Baromatch. Le Zinc des Amis Paris 11e, 12 Rue Oberkampf Me prévenir');
  expect(scene).not.toMatch(/ – /);
  const sans = pageDe(site, '/regarder-le-match/paris/12e/').contenu;
  expect(lire(sceneDe(sans))).toContain('Appelle un bar, et demande : « Vous passez Brest – Nice à 20:45, avec le son ? » Quel bar ? Cherche « bar sportif » sur la carte de ton téléphone. Aucun bar du 12e n’est encore sur Baromatch. Bientôt, plus besoin d’appeler : Baromatch te trouve le bar et garde ta place. Me prévenir');
  expect(lire(sceneDe(pageDe(site, ONZIEME).contenu))).not.toMatch(/Appelle un bar|bar sportif|plus besoin d’appeler/);
  expect(sans).not.toContain('chez.css');
});

test('la page d’un club : l’entrée d’un bar dit son métro et qui il reçoit, comme sur la page du match', async () => {
  const carteDuZinc = async (options) => {
    const { contenu: html } = pageDe(await construit(scenario(options)), '/matchs/club/psg/');
    return [lire(html.match(/<li class="regarder-carte">\s*<h3 class="regarder-carte__nom"><a href="\/bar\/le-zinc[\s\S]*?\n<\/li>/)[0]), html];
  };
  const [dit, html] = await carteDuZinc({ coin: 'HOME' });
  expect(dit).toMatch(/^Le Zinc des Amis Métro 1 5 8 Bastille, 4 min à pied Paris 11e · 12 Rue Oberkampf, 75011 Paris Avec les supporters du PSG Son prochain match du PSG : PSG – Barça ?, samedi 24 octobre /);
  expect(lire(html).split(SOURCE).length - 1).toBe(1);
  const [sans, page] = await carteDuZinc({ transit: null });
  expect(sans).toMatch(/^Le Zinc des Amis Paris 11e · 12 Rue Oberkampf, 75011 Paris Son prochain match du PSG : /);
  expect(page).not.toMatch(/metro\.css|Île-de-France Mobilités/);
});

test('le métro et le papier des bars ne pèsent que là où ils se montrent, et aucune page ne passe le budget de ses feuilles', async () => {
  const site = await construit(scenario({ coin: 'HOME' }));
  // En Ko, les seuils de budget-vitesse.spec.mjs, dont les bars n’ont pas de station ; un club : 1 Ko de plus, les couleurs des lignes.
  const PAGES = [[MATCH, 111, true], [ONZIEME, 106, true], ['/regarder-le-match/paris/', 106, false], ['/matchs/club/psg/', 105, false], ['/bar/le-zinc-des-amis-paris-11/', 110, false]];
  for (const [chemin, max, papier] of PAGES) {
    const feuilles = [...pageDe(site, chemin).contenu.matchAll(/<link rel="stylesheet" href="\/([^"]+)"/g)].map(([, f]) => f);
    expect(feuilles, chemin).toContain('metro.css');
    expect(feuilles.includes('chez.css'), chemin).toBe(papier);
    expect(feuilles.reduce((t, f) => t + statSync(path.join(racine, f)).size, 0) / 1024, chemin).toBeLessThanOrEqual(max);
  }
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
  // Le pire des cas : sur PSG – Barça, deux bars qui reçoivent des supporters, l’un à la station au nom le plus long, qui prend deux lignes ;
  // sur Le Havre – PSG, un seul, avec tout cela et sa rue ; sur PSG – OL, sept bars. Trois bars dans le 11e, deux dans le 10e, un dans le 5e.
  const LONGUE = { ...METRO, station: 'La Motte Picquet - Grenelle', lines: ['6', '8', '10'], walkMinutes: 12 };
  const VOISINS = [['b-v3', 'Le Grand Comptoir des Tribunes', '4 Rue de la Roquette, 75011 Paris'], ['b-v4', 'La Tribune', '31 Rue de Montreuil, 75011 Paris'], ['b-v5', 'L’Avant-Centre', '9 Rue du Faubourg Saint-Denis, 75010 Paris']];
  const avecTous = { ...avecEux, publies: [...avecEux.publies, ...VOISINS.map(([id]) => id)] };
  const lePire = () => {
    const brut = scenario({ coin: 'HOME', enPlus: [...AUTRES, ...VOISINS] });
    const barca = brut.matchNights.find((n) => n.id === 'n-zinc-barca');
    brut.matchNights.push({ ...barca, id: 'n-pire', bar: { ...barca.bar, id: 'b-v1', name: AUTRES[0][1], address: AUTRES[0][2], transit: LONGUE }, offer: null, supportersCorner: 'AWAY' });
    brut.matchNights = brut.matchNights.filter((n) => n.id !== 'n-comptoir-barca');
    Object.assign(brut.matchNights.find((n) => n.id === 'n-comptoir-havre'), { supportersCorner: 'AWAY' });
    for (const n of brut.matchNights) if (['b-v1', 'b-v3', 'b-v5', 'b-comptoir'].includes(n.bar.id)) n.bar = { ...n.bar, transit: LONGUE };
    return brut;
  };
  test.beforeAll(async () => {
    dossier = mkdtempSync(path.join(tmpdir(), 'voisines-'));
    const fichier = path.join(dossier, 'scenario.json');
    writeFileSync(fichier, JSON.stringify(lePire()));
    await construireLeSiteDExemple(path.join(dossier, 'site'), { source: `scenario:${fichier}`, contenu: avecTous, rendu: null });
    const port = await new Promise((oui) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port: p } = s.address(); s.close(() => oui(p)); }); });
    serveur = await demarrerServeur(port, -1, { dossier: path.join(dossier, 'site') });
  });
  test.afterAll(async () => { await serveur?.arreter?.(); rmSync(dossier, { recursive: true, force: true }); });

  test('le bouton entier dans l’écran, les barres du navigateur ouvertes ; rien ne dépasse, le texte à 200 % non plus', async ({ page }) => {
    const PAGES = { [MATCH]: [2, 0], '/matchs/psg-barca-2026-10-24/': [2, 2], '/matchs/le-havre-psg-2026-10-30/': [1, 1], [ONZIEME]: [2, 0], '/regarder-le-match/paris/10e/': [2, 0], '/regarder-le-match/paris/5e/': [1, 0] };
    for (const [chemin, [bars, supporters]] of Object.entries(PAGES)) for (const [width, height, texte = 100] of [[390, 844], [390, 664], [375, 635], [360, 640], [430, 740], [1366, 768], [320, 640], [320, 640, 200], [390, 844, 200]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`${serveur.adresse}${chemin}`);
      if (texte !== 100) await page.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; }, texte);
      const vu = await page.evaluate(() => ({ bas: document.querySelector('.scene__bouton').getBoundingClientRect().bottom, large: document.documentElement.scrollWidth, liens: [...document.querySelectorAll('.chez li a')].map((a) => a.closest('li').getBoundingClientRect().height), chez: [document.querySelectorAll('.chez__bar').length, document.querySelectorAll('.chez__qui').length] }));
      expect(vu.chez, chemin).toEqual([bars, supporters]);
      if (texte === 100 && width > 320) expect(vu.bas, `${chemin}, ${width} × ${height}`).toBeLessThanOrEqual(height);
      expect(vu.large, `${width} × ${height}, ${texte} %`).toBeLessThanOrEqual(width);
      for (const h of vu.liens) expect(h).toBeGreaterThanOrEqual(44);
    }
  });

  // Une règle « :has(…) » qui finit par « > * » oblige le navigateur à revoir toute la page chaque fois qu’un seul élément se cache ou arrive :
  // 850 au lieu d’une quarantaine, et tout traîne sur un petit téléphone. On compte ce qu’il revoit, au milieu de dix essais.
  test('cacher un bouton ne fait pas recalculer toute la page', async ({ page, browser }) => {
    await page.route('**/partage.js', (r) => r.abort());
    for (const [width, height] of [[390, 844], [1366, 768]]) for (const chemin of [MATCH, '/en/matches/psg-ol-2026-10-25/', ONZIEME, '/matchs/club/psg/']) {
      await page.setViewportSize({ width, height });
      await page.goto(`${serveur.adresse}${chemin}`);
      await page.evaluate(() => document.fonts.ready);
      await browser.startTracing(page, { categories: ['devtools.timeline', 'blink'] });
      const total = await page.evaluate(() => {
        const bouton = document.querySelector('.partage button, .partage a') ?? document.querySelector('.pied a');
        for (let i = 0; i < 10; i += 1) { bouton.hidden = !bouton.hidden; bouton.getBoundingClientRect(); }
        return document.querySelectorAll('*').length;
      });
      const revus = JSON.parse((await browser.stopTracing()).toString()).traceEvents.filter((x) => x.name === 'UpdateLayoutTree').map((x) => x.args.elementCount).filter(Boolean).sort((a, b) => a - b);
      expect(revus.length, `${chemin}, ${width} px`).toBeGreaterThanOrEqual(10);
      expect(revus[Math.floor(revus.length / 2)], `${chemin}, ${width} px, ${total} éléments`).toBeLessThan(total / 4);
    }
  });
});

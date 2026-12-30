// Un seul vrai bar suffit (le propriétaire, le 30 décembre 2026 : « Oui un seul bar suffit ») : il ouvre à Google la page, en français,
// de chaque match qu’il diffuse, et celle du club dont il reçoit les supporters. Rien d’autre : son arrondissement et la page en anglais
// de ses matchs en attendent deux, et les clubs d’en face restent hors de l’index. Prouvé dans les deux sens, passage après passage dans le
// même dossier, comme le fait le robot : le jour où le bar arrive, le jour où il s’en va, le jour où il retire son match. Et deux matchs du
// même bar ne se ressemblent pas trop : moins de 60 % de leurs suites de cinq mots, la limite de tout le site (generateur/jumelles.mjs).
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { contenuDuScenario, SCENARIO } from './outils/site-genere.mjs';
import { construire } from '../generateur/construire.mjs';
import { controlerLaPage, texteVisible } from '../generateur/controle.mjs';
import { BARS_POUR_L_INDEX } from '../generateur/quartiers.mjs';
import { SEUILS } from '../generateur/pages.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';

// Le Comptoir du Canal, seul bar publié, à Paris 10e : il passe PSG – Barça le 24 octobre, et Le Havre – PSG le 30, où il reçoit les
// supporters du Havre. Le Havre n’est pas un club de la liste : sa page n’a jamais été ouverte à Google.
const COMPTOIR = 'b-comptoir';
const SES_MATCHS = ['/matchs/psg-barca-2026-10-24/', '/matchs/le-havre-psg-2026-10-30/'];
const SON_CLUB = '/matchs/club/le-havre/';
const FERMEES = ['/regarder-le-match/paris/10e/', '/matchs/club/barca/', '/en/matches/psg-barca-2026-10-24/'];
const lireLeScenario = () => JSON.parse(readFileSync(SCENARIO, 'utf8'));
// coin : les supporters qu’il reçoit pour Le Havre – PSG ; annule : les soirées qu’il a retirées.
const scenario = ({ coin = 'HOME', annule = [] } = {}) => {
  const brut = lireLeScenario();
  for (const n of brut.matchNights) {
    if (n.id === 'n-comptoir-havre') n.supportersCorner = coin;
    if (annule.includes(n.id)) n.status = 'CANCELLED';
  }
  return brut;
};
const contenu = (publies) => ({ ...contenuDuScenario(), publies });

// Un site où l’on passe plusieurs fois : ce que le plan du site annonce, et ce que chaque page dit au robot de Google.
const unSiteDans = (dossier) => async (maintenant, publies, brut = scenario()) => {
  const fichier = path.join(dossier, 'liste.json');
  writeFileSync(fichier, JSON.stringify(brut));
  await construire({ source: `scenario:${fichier}`, sortie: dossier, maintenant: Date.parse(maintenant), racine, contenu: contenu(publies), rendu: null });
  const plan = readFileSync(path.join(dossier, 'sitemap.xml'), 'utf8');
  const lire = (chemin) => readFileSync(path.join(dossier, chemin, 'index.html'), 'utf8');
  const estOuverte = (chemin) => {
    const robots = lire(chemin).match(/<meta name="robots" content="([^"]*)">/)[1];
    const [dansLePlan, ouverte] = [plan.includes(`<loc>https://baromatch.fr${chemin}</loc>`), !robots.includes('noindex')];
    // Le plan du site et la page disent toujours la même chose.
    expect(dansLePlan, `${chemin} : ${robots}`).toBe(ouverte);
    return ouverte;
  };
  return Object.assign(estOuverte, { lire });
};

test.describe('un seul bar, passage après passage', () => {
  const dossiers = [];
  test.afterAll(() => { for (const dossier of dossiers) rmSync(dossier, { recursive: true, force: true }); });
  const unSite = () => {
    const dossier = mkdtempSync(path.join(tmpdir(), 'un-seul-bar-'));
    dossiers.push(dossier);
    return unSiteDans(dossier);
  };
  const toutes = (ouverte, chemins) => Object.fromEntries(chemins.map((c) => [c, ouverte(c)]));
  const a = (reponse, chemins) => Object.fromEntries(chemins.map((c) => [c, reponse]));

  test('le jour où il arrive, ses matchs et son club s’ouvrent, et rien de plus ; le jour où il s’en va, ils se referment', async () => {
    const passer = unSite();
    const avant = await passer('2026-10-23T08:00:00Z', []);
    expect(toutes(avant, [...SES_MATCHS, SON_CLUB, ...FERMEES])).toEqual(a(false, [...SES_MATCHS, SON_CLUB, ...FERMEES]));
    const arrive = await passer('2026-10-23T12:00:00Z', [COMPTOIR]);
    expect(toutes(arrive, [...SES_MATCHS, SON_CLUB])).toEqual(a(true, [...SES_MATCHS, SON_CLUB]));
    expect(toutes(arrive, FERMEES)).toEqual(a(false, FERMEES));
    // Le même jour, un autre passage ne change rien ; puis il s’en va.
    expect(toutes(await passer('2026-10-23T16:00:00Z', [COMPTOIR]), [...SES_MATCHS, SON_CLUB])).toEqual(a(true, [...SES_MATCHS, SON_CLUB]));
    const parti = await passer('2026-10-24T08:00:00Z', []);
    expect(toutes(parti, [...SES_MATCHS, SON_CLUB, ...FERMEES])).toEqual(a(false, [...SES_MATCHS, SON_CLUB, ...FERMEES]));
  });

  test('le jour où il retire un match, la page de ce match se referme, et celle du club s’il n’en reçoit plus les supporters ; l’autre reste ouverte', async () => {
    const passer = unSite();
    const [barca, havre] = SES_MATCHS;
    const avec = await passer('2026-10-23T08:00:00Z', [COMPTOIR]);
    expect(toutes(avec, [barca, havre, SON_CLUB])).toEqual(a(true, [barca, havre, SON_CLUB]));
    const retire = await passer('2026-10-23T12:00:00Z', [COMPTOIR], scenario({ annule: ['n-comptoir-havre'] }));
    expect(toutes(retire, [barca, havre, SON_CLUB])).toEqual({ [barca]: true, [havre]: false, [SON_CLUB]: false });
    // Il le remet, sans dire qui il reçoit : la page du match se rouvre, pas celle du club.
    const remis = await passer('2026-10-23T16:00:00Z', [COMPTOIR], scenario({ coin: null }));
    expect(toutes(remis, [barca, havre, SON_CLUB])).toEqual({ [barca]: true, [havre]: true, [SON_CLUB]: false });
  });

  // La liste de l’appli ne garde que les soirées à venir : quand le seul bar retire la seule qu’il a, elle revient vide.
  const seulement = (soirees) => { const brut = scenario(); return { ...brut, matchNights: brut.matchNights.filter((n) => soirees.includes(n.id)) }; };

  test('il retire sa seule soirée : la liste des soirées revient vide, le passage se fait, ses pages se referment et ne le nomment plus', async () => {
    const passer = unSite();
    const [, havre] = SES_MATCHS;
    const avec = await passer('2026-10-23T08:00:00Z', [COMPTOIR], seulement(['n-comptoir-havre']));
    expect(toutes(avec, [havre, SON_CLUB])).toEqual(a(true, [havre, SON_CLUB]));
    for (const chemin of [havre, SON_CLUB]) expect(avec.lire(chemin), chemin).toContain('Le Comptoir du Canal');
    const sans = await passer('2026-10-23T12:00:00Z', [COMPTOIR], seulement([]));
    expect(toutes(sans, [havre, SON_CLUB])).toEqual(a(false, [havre, SON_CLUB]));
    for (const chemin of [havre, SON_CLUB]) expect(sans.lire(chemin), chemin).not.toContain('Comptoir du Canal');
  });

  test('deux bars annoncent le même match, et la liste des soirées revient vide : c’est une panne, rien n’est écrit', async () => {
    const passer = unSite();
    const deux = [COMPTOIR, 'b-zinc'];
    await passer('2026-10-23T08:00:00Z', deux, seulement(['n-comptoir-barca', 'n-zinc-barca']));
    await expect(passer('2026-10-23T12:00:00Z', deux, seulement([]))).rejects.toThrow(/la liste des soirées est vide.*rien n’est écrit|rien n’est écrit.*la liste des soirées est vide/s);
  });
});

const enMemoire = (brut, publies, maintenant = '2026-10-23T08:00:00Z') => construireEnMemoire({ brut, maintenant: Date.parse(maintenant), racine, contenu: contenu(publies) });
const pageDe = (site, chemin) => { const p = site.pages.find((x) => x.chemin === chemin); expect(p, chemin).toBeTruthy(); return p; };

test('le club ouvert est celui qu’il reçoit, à l’extérieur aussi ; un match reporté ou annulé n’ouvre rien', async () => {
  // Les supporters du PSG chez lui : Le Havre redevient le club d’en face.
  const ailleurs = await enMemoire(scenario({ coin: 'AWAY' }), [COMPTOIR]);
  expect(pageDe(ailleurs, SON_CLUB).indexable).toBe(false);
  expect(pageDe(ailleurs, '/matchs/club/psg/').indexable).toBe(true);
  for (const status of ['POSTPONED', 'CANCELLED']) {
    const brut = scenario();
    brut.matches.find((m) => m.id === 'm-lehavre-psg').status = status;
    expect(pageDe(await enMemoire(brut, [COMPTOIR]), SON_CLUB).indexable, status).toBe(false);
  }
});

test('deux nombres, le français et l’anglais ; un arrondissement en attend toujours deux', async () => {
  expect([SEUILS.barsParMatch, SEUILS.barsParMatchEnAnglais, BARS_POUR_L_INDEX]).toEqual([1, 2, 2]);
  const [un, deux] = [await enMemoire(scenario(), [COMPTOIR]), await enMemoire(scenario(), [COMPTOIR, 'b-zinc'])];
  expect([un, deux].map((site) => pageDe(site, '/en/matches/psg-barca-2026-10-24/').indexable)).toEqual([false, true]);
  // hreflang relie deux pages ouvertes, jamais une ouverte à une fermée.
  const alternatives = (site) => pageDe(site, SES_MATCHS[0]).contenu.match(/<link rel="alternate" hreflang="/g)?.length ?? 0;
  expect([un, deux].map(alternatives)).toEqual([0, 3]);
});

test('ce que Google et un ami lisent d’un match à un seul bar : son nom, son quartier, « l’adresse » ; à deux, leur nombre et « les adresses »', async () => {
  const [un, deux] = [await enMemoire(scenario(), [COMPTOIR]), await enMemoire(scenario(), [COMPTOIR, 'b-zinc'])].map((site) => pageDe(site, SES_MATCHS[0]));
  expect(un.description).toBe('PSG – Barça (Ligue des champions), samedi 24 octobre à 21:00. Le Comptoir du Canal le diffuse, à Paris 10e : l’adresse et l’heure.');
  expect(deux.description).toBe('PSG – Barça (Ligue des champions), samedi 24 octobre à 21:00. 2 bars le diffusent sur Baromatch, à Paris : les adresses et l’heure.');
  expect(un.contenu).not.toContain('les adresses');
  expect(texteVisible(un.contenu)).toContain('Allumé : celui où un bar annonce ce match.');
  expect(texteVisible(deux.contenu)).toContain('Allumés : ceux où un bar annonce ce match.');
  // Un nom trop long pour la description : le compte des bars, jamais un nom coupé.
  const long = scenario();
  for (const b of [...long.bars, ...long.matchNights.map((n) => n.bar)].filter((x) => x?.id === COMPTOIR)) b.name = 'Le Très Grand Comptoir du Canal et de ses Amis de Toujours, Maison Ouverte';
  expect(pageDe(await enMemoire(long, [COMPTOIR]), SES_MATCHS[0]).description).toMatch(/1 bar le diffuse sur Baromatch, à Paris 10e : l’adresse et l’heure\.$/);
  for (const p of [un, deux]) expect(controlerLaPage(p), p.chemin).toEqual([]);
});

test('un match reporté ou annulé que des bars annonçaient : sa description dit ce qui lui arrive, plus que des bars le diffusent', async () => {
  for (const [status, dit] of [['POSTPONED', 'match reporté'], ['CANCELLED', 'match annulé']]) {
    const brut = scenario();
    brut.matches.find((m) => m.id === 'm-lehavre-psg').status = status;
    const { description, horsPlan } = pageDe(await enMemoire(brut, [COMPTOIR]), SES_MATCHS[1]);
    expect(description, status).toContain(` : ${dit}. Les prochains matchs des deux clubs`);
    expect(description, status).not.toMatch(/diffuse|l’adresse/);
    expect(horsPlan, status).toBe(true);
  }
});

// La ressemblance de deux pages : la part de leurs suites de cinq mots qu’elles ont en commun (comme tests/referencement.spec.mjs).
const suites = (p) => {
  const mots = texteVisible(`<body>${p.contenu.split('<main')[1].split('</main>')[0]}`).toLowerCase().split(/\s+/);
  return new Set(mots.slice(0, -4).map((_, i) => mots.slice(i, i + 5).join(' ')));
};
const enCommun = (a, b) => {
  const [A, B] = [a, b].map(suites);
  const communes = [...A].filter((s) => B.has(s)).length;
  return communes / (A.size + B.size - communes);
};

// Le pire des cas : un seul bar, bavard (son métro, ses atouts, la même offre chaque soir), qui reçoit à chaque match les supporters du même
// club. Les vrais matchs de janvier (tests/donnees/decembre.json), jusqu’au 31. club : null, il passe tout.
const JANVIER = JSON.parse(readFileSync(path.join(racine, 'tests', 'donnees', 'decembre.json'), 'utf8')).matches;
const barDeSupporters = (club) => {
  const base = lireLeScenario();
  const bar = {
    ...base.bars.find((b) => b.id === 'b-zinc'),
    features: { screens: 3, sound: true, standing: true, bothCamps: true, outdoor: true, food: true },
    transit: { station: 'Bastille', lines: ['1', '5', '8'], walkMinutes: 4, attribution: 'Île-de-France Mobilités' },
  };
  return {
    ...base, matches: JANVIER, bars: [bar],
    matchNights: JANVIER.filter((m) => !club || [m.homeTeam, m.awayTeam].includes(club)).map((m) => ({
      id: `n-${m.id}`, status: 'OPEN', bar, match: { id: m.id }, supportersCorner: !club ? null : m.homeTeam === club ? 'HOME' : 'AWAY',
      offer: { title: 'Planche à partager', priceCents: 1200, until: null, hasAlcohol: false },
    })),
  };
};
const annonces = (site) => site.pages.filter((p) => p.type === 'match' && p.barsNommes?.length);
const tropPareilles = (pages) => pages.flatMap((p, i) => pages.slice(i + 1).map((autre) => [`${p.chemin} et ${autre.chemin}`, enCommun(p, autre)])).filter(([, part]) => part >= 0.6);

test('un bar de supporters : tous ses matchs s’ouvrent, et deux de leurs pages partagent moins de 60 % de leurs suites de cinq mots', async () => {
  for (const club of ['Paris Saint-Germain', 'Olympique de Marseille', 'RC Lens']) {
    const site = await enMemoire(barDeSupporters(club), ['b-zinc'], '2027-01-10T20:00:00Z');
    expect(annonces(site), club).toHaveLength(3);
    expect(annonces(site).filter((p) => !p.indexable).map((p) => p.chemin), club).toEqual([]);
    expect(tropPareilles(annonces(site)), club).toEqual([]);
    expect(site.avertissements.filter((a) => a.includes('presque la même chose')), club).toEqual([]);
  }
});

test('un bar qui passe tout : de deux pages jumelles, seule celle du match le plus proche s’ouvre', async () => {
  const site = await enMemoire(barDeSupporters(null), ['b-zinc'], '2027-01-10T20:00:00Z');
  const [ouvertes, fermees] = [true, false].map((ouverte) => annonces(site).filter((p) => p.indexable === ouverte));
  expect(ouvertes.length).toBeGreaterThan(8);
  expect(fermees.length).toBeGreaterThan(0);
  expect(tropPareilles(ouvertes)).toEqual([]);
  for (const p of fermees) {
    // Fermée pour une seule raison : une page ouverte, d’un match qui se joue avant elle ou en même temps, dit presque la même chose.
    expect(ouvertes.some((autre) => autre.date <= p.date && enCommun(p, autre) >= 0.6), p.chemin).toBe(true);
    expect(p.contenu.match(/<meta name="robots" content="[^"]*">/g), p.chemin).toEqual(['<meta name="robots" content="noindex">']);
    expect(site.avertissements.some((a) => a.startsWith(`Page gardée hors de Google : ${p.chemin} dit presque la même chose que `)), p.chemin).toBe(true);
    expect(controlerLaPage(p), p.chemin).toEqual([]);
  }
});

test('une page gardée hors de Google s’ouvre quand le match qui lui ressemblait est joué', async () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'jumelles-'));
  try {
    const passer = unSiteDans(dossier);
    const brut = barDeSupporters('Paris Saint-Germain');
    const [come, auxerre, galatasaray, monaco] = ['como-1907-psg-2027-01-20', 'psg-auxerre-2027-01-23', 'psg-galatasaray-2027-01-27', 'monaco-psg-2027-01-30'].map((slug) => `/matchs/${slug}/`);
    // Le 17 janvier, la liste des matchs s’arrête au 31 : les prochains matchs de ces pages sont presque les mêmes.
    const avant = await passer('2027-01-17T08:00:00Z', ['b-zinc'], brut);
    expect([come, auxerre, galatasaray, monaco].map(avant)).toEqual([true, true, false, false]);
    const apres = await passer('2027-01-24T08:00:00Z', ['b-zinc'], brut);
    expect([galatasaray, monaco].map(apres)).toEqual([true, true]);
  } finally { rmSync(dossier, { recursive: true, force: true }); }
});

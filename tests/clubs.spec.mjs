// Les pages des clubs (generateur/clubs.mjs et suivre.mjs) : chaque club des compétitions que le site suit a la sienne,
// /matchs/club/<club>/, et pas seulement les huit clubs de la liste. Sur la copie enregistrée des listes publiques
// (aucun bar publié : la réalité d’aujourd’hui) et sur le scénario inventé (de vrais bars) :
// - une page pour chaque club d’un match à venir d’une compétition suivie, jamais pour une sélection nationale ;
// - un club de la liste entre dans l’index avec 2 matchs à venir, un autre seulement quand un vrai bar diffuse un de ses
//   matchs ; sans bar, la page dit « quand », avec un bar de Paris « où regarder … à Paris » ;
// - son nom (« d’Arsenal », « du Havre », « de l’Inter »), son insigne à ses couleurs (jamais une image d’écusson) ;
// - la page d’un club reste quand il n’a plus de match (l’état la garde), en noindex, et le dit ;
// - les pages des matchs et des compétitions mènent à chaque club qui a sa page.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { racine } from './outils/environnement.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, SCENARIO, contenuDuScenario } from './outils/site-genere.mjs';
import { clubsDesPages, deDuNom } from '../generateur/clubs.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { anciensDe } from '../generateur/etat.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { lireLaSource } from '../generateur/sources.mjs';
import { TEXTES_SUIVRE, cheminDuClub } from '../generateur/suivre.mjs';
import { preparer } from '../generateur/donnees.mjs';

const robotsDe = (p) => p.contenu.match(/<meta name="robots" content="([^"]*)">/)[1];
const h1De = (p) => p.contenu.match(/<h1[^>]*>([^<]*)/)[1];
const SUIVIS = Object.keys(TEXTES_SUIVRE.clubs).filter((cle) => !cle.startsWith('_'));
const COMPETITIONS = new Set(Object.keys(TEXTES_SUIVRE.competitions).filter((nom) => !nom.startsWith('_')));
// La typographie des pages : une espace insécable avant « : » (gabarits.mjs).
const fine = (texte) => texte.replace(/ ([?!:;»])/g, ' $1');

let capture;
let scenario;
test.beforeAll(async () => {
  capture = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, racine, contenu: chargerLeContenu(racine) });
  scenario = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
});
const pageDe = (site, chemin) => {
  const trouvee = site.pages.find((p) => p.chemin === chemin);
  expect(trouvee, chemin).toBeTruthy();
  return trouvee;
};

test('« de » suit la règle du français : l’article, la voyelle, jamais devant un h ni dans un nom qui commence par « Le »', () => {
  expect(deDuNom('Le Havre')).toBe('du Havre');
  expect(deDuNom('Le Mans')).toBe('du Mans');
  expect(deDuNom('La Gantoise')).toBe('de la Gantoise');
  expect(deDuNom('Les Herbiers')).toBe('des Herbiers');
  expect(deDuNom('Arsenal')).toBe('d’Arsenal');
  expect(deDuNom('Everton')).toBe('d’Everton');
  expect(deDuNom('Hoffenheim')).toBe('de Hoffenheim');
  expect(deDuNom('Leipzig')).toBe('de Leipzig');
  expect(deDuNom('Levante UD')).toBe('de Levante UD');
  expect(deDuNom('Lens')).toBe('de Lens');
});

test('une page pour chaque club d’un match à venir d’une compétition suivie, et pour les huit de la liste, aucune autre', async () => {
  const contenu = chargerLeContenu(racine);
  const donnees = preparer(await lireLaSource(`capture:${CAPTURE}`), { maintenant: MAINTENANT_DE_LA_CAPTURE, ...contenu });
  const attendus = new Set(SUIVIS);
  for (const m of donnees.matchs.filter((x) => x.debut + 3 * 3_600_000 > MAINTENANT_DE_LA_CAPTURE && COMPETITIONS.has(x.competition))) {
    for (const c of [m.domicile, m.exterieur]) attendus.add(c.cle);
  }
  const chemins = capture.pages.filter((p) => p.type === 'club').map((p) => p.chemin).sort();
  expect(chemins).toEqual([...attendus].map(cheminDuClub).sort());
  expect(chemins.length).toBeGreaterThan(40);
  for (const site of [capture, scenario]) expect(site.refusees.filter((p) => p.type === 'club'), 'aucune page de club refusée').toEqual([]);
  // Les matchs de la liste publique qui ne sont pas d’une compétition suivie (la Ligue des champions sous son nom
  // anglais, dans la copie) ne donnent aucune page à leurs clubs quand ils n’en ont pas d’autre.
  const horsSuivies = donnees.matchs.filter((m) => !COMPETITIONS.has(m.competition)).flatMap((m) => [m.domicile.cle, m.exterieur.cle])
    .filter((cle) => !attendus.has(cle));
  for (const cle of horsSuivies) expect(chemins, cle).not.toContain(cheminDuClub(cle));
});

test('jamais une sélection nationale, ni un club sans adresse', () => {
  const match = (domicile, exterieur) => ({ debut: Date.parse('2026-11-14T20:00:00Z'), slug: `${domicile.cle}-${exterieur.cle}`, competition: 'Ligue 1', domicile, exterieur });
  const pages = clubsDesPages({
    matchs: [
      match({ cle: 'france', nom: 'France', slug: 'nt-fr' }, { cle: 'portugal', nom: 'Portugal', slug: 'nt-pt' }),
      match({ cle: 'club-1a2b3c4d', nom: 'Шахтар', sansAdresse: true }, { cle: 'brentford', nom: 'Brentford FC', slug: 'brentford-fc' }),
    ],
    maintenant: Date.parse('2026-11-10T12:00:00Z'),
    suivre: { clubs: {}, competitions: { 'Ligue 1': {} } },
  });
  expect([...pages.keys()]).toEqual(['brentford']);
  expect(pages.get('brentford')).toMatchObject({ nom: 'Brentford FC', de: 'de Brentford FC', suivi: false, ville: 'paris', slug: 'brentford-fc' });
});

test('aujourd’hui, sans aucun bar publié : les huit clubs de la liste dans l’index, les autres hors de l’index, et tous disent « quand »', () => {
  const clubs = capture.pages.filter((p) => p.type === 'club');
  for (const p of clubs) {
    const suivi = SUIVIS.includes(p.cle);
    expect(p.indexable, p.chemin).toBe(suivi);
    expect(robotsDe(p), p.chemin).toBe(suivi ? 'max-image-preview:large' : 'noindex');
    expect(p.titre, p.chemin).toMatch(/: quand (?:les regarder|regarder ses matchs)/);
    expect(p.contenu, p.chemin).toContain('Pas encore de bar sur Baromatch');
    // Préviens-moi et « Tu tiens un bar ? » : la liste d’attente de l’accueil et le formulaire des bars.
    expect(p.contenu, p.chemin).toContain('href="/#attente"');
    expect(p.contenu, p.chemin).toContain('href="/pour-les-bars.html#proposer"');
  }
  const arsenal = pageDe(capture, '/matchs/club/arsenal/');
  expect(arsenal.titre).toBe('Matchs d’Arsenal : quand les regarder — Baromatch');
  expect(h1De(arsenal)).toBe(fine('Matchs d’Arsenal : quand les regarder'));
  expect(h1De(pageDe(capture, '/matchs/club/le-havre/'))).toBe(fine('Matchs du Havre : quand les regarder'));
  expect(h1De(pageDe(capture, '/matchs/club/inter/'))).toBe(fine('Matchs de l’Inter : quand les regarder'));
  expect(h1De(pageDe(capture, '/matchs/club/leipzig/'))).toBe(fine('Matchs de Leipzig : quand les regarder'));
  // Un club que clubs.json ne connaît pas garde le nom complet que lui donne l’appli.
  expect(h1De(pageDe(capture, '/matchs/club/sturm-graz/'))).toBe(fine('Matchs de SK Sturm Graz : quand les regarder'));
});

test('un club hors de la liste entre dans l’index quand un vrai bar diffuse ses matchs, et son titre dit alors où', () => {
  // Le Havre : deux matchs à venir, diffusés par un bar de Paris (le 10e) et un bar de Rennes.
  const havre = pageDe(scenario, '/matchs/club/le-havre/');
  expect(havre.indexable).toBe(true);
  expect(havre.titre).toBe('Où regarder les matchs du Havre à Paris — Baromatch');
  expect(havre.contenu).toContain('<a href="/bar/le-comptoir-du-canal-paris-10/">Le Comptoir du Canal</a>');
  // Son arrondissement mène à la page de l’arrondissement.
  expect(havre.contenu).toContain('<a href="/regarder-le-match/paris/10e/">Paris 10e</a> · 5 Quai de Valmy, 75010 Paris');
  // Des bars d’ailleurs seulement : « dans un bar », jamais « à Paris ».
  expect(pageDe(scenario, '/matchs/club/nice/').titre).toBe('Où regarder les matchs de Nice dans un bar — Baromatch');
  // Un seul match à venir, même avec un bar : hors de l’index.
  const brest = pageDe(scenario, '/matchs/club/brest/');
  expect(brest.indexable).toBe(false);
  // Sans bar : hors de l’index, et « quand ».
  const angers = pageDe(scenario, '/matchs/club/angers/');
  expect(angers.indexable).toBe(false);
  expect(angers.titre).toBe('Matchs d’Angers : quand les regarder — Baromatch');
});

test('un club, c’est son insigne à ses deux couleurs : aucune image, aucun écusson', () => {
  for (const p of capture.pages.filter((x) => x.type === 'club')) {
    const tete = p.contenu.split('<header class="regarder-tete">')[1].split('</header>')[0];
    expect(tete, p.chemin).toMatch(/<svg class="insigne"/);
    expect(p.contenu, p.chemin).not.toMatch(/<img\b/);
  }
});

test('la page d’un club reste quand il n’a plus de match au programme : en noindex, et elle le dit', async () => {
  const precedent = { pages: { '/matchs/club/exemple-fc/': { type: 'club', cle: 'exemple-fc', memoire: { nom: 'Exemple FC', nomComplet: 'Exemple FC' } } } };
  const anciens = anciensDe(precedent);
  expect(anciens.clubs).toEqual([{ cle: 'exemple-fc', nom: 'Exemple FC', nomComplet: 'Exemple FC' }]);
  const site = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, racine, contenu: chargerLeContenu(racine), anciens: { matchs: [], bars: [], ...anciens } });
  const p = pageDe(site, '/matchs/club/exemple-fc/');
  expect(p.indexable).toBe(false);
  expect(p.contenu).toContain(TEXTES_SUIVRE.chapeauSansMatch);
  expect(p.memoire).toEqual({ nom: 'Exemple FC', nomComplet: 'Exemple FC' });
  // Les pages des clubs gardent leur mémoire dans l’état, pour le passage suivant.
  expect(pageDe(capture, '/matchs/club/arsenal/').memoire).toMatchObject({ nom: 'Arsenal' });
});

test('chaque page de match mène aux pages de ses deux clubs, et chaque compétition à tous ses clubs', () => {
  const clubs = new Set(capture.pages.filter((p) => p.type === 'club').map((p) => p.chemin));
  const matchs = capture.pages.filter((p) => p.type === 'match' && p.memoire?.debut && Date.parse(p.memoire.debut) > MAINTENANT_DE_LA_CAPTURE);
  expect(matchs.length).toBeGreaterThan(10);
  for (const p of matchs) {
    for (const lien of [...p.contenu.matchAll(/href="(\/matchs\/club\/[^"]+)"/g)].map((m) => m[1])) expect(clubs.has(lien), `${p.chemin} → ${lien}`).toBe(true);
  }
  expect(pageDe(capture, '/matchs/arsenal-everton-2026-10-24/').contenu).toContain('<a href="/matchs/club/arsenal/">Les matchs d’Arsenal</a>');
  expect(pageDe(capture, '/matchs/arsenal-everton-2026-10-24/').contenu).toContain('<a href="/matchs/club/everton/">Les matchs d’Everton</a>');
  const premier = pageDe(capture, '/matchs/competition/premier-league/');
  expect(premier.contenu).toContain('<h2 id="titre-clubs">Les clubs de la Premier League</h2>');
  for (const cle of ['arsenal', 'chelsea', 'man-city']) expect(premier.contenu).toContain(`href="/matchs/club/${cle}/"`);
});

test('le lisez-moi de clubs.json dit à quoi sert « de »', () => {
  const clubs = JSON.parse(readFileSync(`${racine}/generateur/contenu/clubs.json`, 'utf8'));
  expect(clubs._lisezMoi).toContain('« de » (facultatif)');
  expect(clubs.inter.de).toBe('de l’Inter');
});

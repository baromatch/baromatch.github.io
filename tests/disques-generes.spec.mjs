// Les disques des pages générées : chaque club y est son disque à ses deux couleurs (celles du registre de l’appli,
// copié dans generateur/insignes/), une sélection les bandes de son drapeau, une équipe féminine le disque de son club ;
// un club ou une sélection que la copie ne dessine pas n’a pas de disque : son nom seul. Jamais de carton gris à
// initiales (« OLL », « BKH »), jamais « PAR » pour deux clubs différents sur une page.
// Les données : le scénario inventé (tests/donnees/scenario.json), complété de matchs choisis pour ces cas.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { dessinDe, clubDuDisque, insigne, paireDInsignes } from '../generateur/insigne.mjs';
import { badgeSpecFor, CLUB_BADGE_SLUGS } from '../generateur/insignes/specs.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { racine } from './outils/environnement.mjs';

const MAINTENANT = Date.parse('2026-10-23T08:00:00Z');
// Des clubs que l’appli connaît (le registre de la copie à ce jour, ou celui de l’export suivant) et que la copie peut ne
// pas dessiner : leur disque paraît dès que la copie les contient, leur nom seul tant qu’elle ne les contient pas.
const CLUBS_DE_L_EXPORT_A_VENIR = ['nottingham-forest-fc', 'fulham-fc', 'leeds-united-fc', 'torino-fc'];

const unMatch = (id, jour, domicile, exterieur, league = 'Premier League') => ({
  id, startAt: `2026-10-${jour}T19:00:00.000Z`, league,
  homeTeam: domicile.nom, awayTeam: exterieur.nom,
  homeClub: { slug: domicile.slug, canonicalName: domicile.nom }, awayClub: { slug: exterieur.slug, canonicalName: exterieur.nom },
});
const club = (slug, nom) => ({ slug, nom });
const PSG = club('paris-saint-germain', 'Paris Saint-Germain');
const OL = club('olympique-lyonnais', 'Olympique Lyonnais');
const INCONNU = club('union-sportive-d-essai', 'Union Sportive d’Essai');
const AUTRE_INCONNU = club('athletic-d-essai', 'Athletic d’Essai');
const PAFOS = club('pafos-fc', 'Pafos FC');
const PSG_F = club('paris-saint-germain-feminines', 'Paris Saint-Germain féminines');
const LYONNES = club('olympique-lyonnais-feminines', 'OL Lyonnes');
const PARIS_FC_F = club('paris-fc-feminines', 'Paris FC féminines');
const PAFOS_F = club('pafos-fc-feminines', 'Pafos FC féminines');
const FRANCE = club('nt-fr', 'France');
const ITALIE = club('nt-it', 'Italie');
const SELECTION_INCONNUE = club('nt-zz', 'Zédonie');
const A_VENIR = CLUBS_DE_L_EXPORT_A_VENIR.map((slug) => club(slug, slug.split('-').map((m) => m[0].toUpperCase() + m.slice(1)).join(' ')));

const MATCHS_DE_CAS = [
  unMatch('x-pafos-psg', '27', PAFOS, PSG, 'Ligue des champions'),
  unMatch('x-inconnu-ol', '28', INCONNU, OL, 'Ligue 1'),
  unMatch('x-deux-inconnus', '29', INCONNU, AUTRE_INCONNU, 'Ligue 1'),
  unMatch('x-psg-f', '24', PSG_F, LYONNES, 'Ligue des champions'),
  unMatch('x-parisfc-f', '25', PARIS_FC_F, PAFOS_F, 'Ligue des champions'),
  unMatch('x-france-italie', '26', FRANCE, ITALIE, 'Amical'),
  unMatch('x-france-inconnue', '30', FRANCE, SELECTION_INCONNUE, 'Amical'),
  unMatch('x-export-1', '24', A_VENIR[0], A_VENIR[1]),
  unMatch('x-export-2', '25', A_VENIR[2], A_VENIR[3]),
];

let site;
test.beforeAll(async () => {
  const brut = JSON.parse(readFileSync(path.join(racine, 'tests', 'donnees', 'scenario.json'), 'utf8'));
  brut.matches = [...brut.matches, ...MATCHS_DE_CAS];
  site = await construireEnMemoire({ brut, maintenant: MAINTENANT, racine });
});

const pageDuMatch = (id) => {
  const donnees = site.donnees.matchs.find((m) => m.id === id);
  expect(donnees, `le match ${id} existe dans les données`).toBeTruthy();
  const page = site.pages.find((p) => p.chemin === `/matchs/${donnees.slug}/`);
  expect(page, `la page du match ${id}`).toBeTruthy();
  return { page, match: donnees };
};
// Les disques de clubs d’une page : le nom de la fiche de chacun, lu dans les identifiants du dessin de l’appli
// (ib-f-<fiche>-<taille>-s<fond>0-…).
const fichesDessinees = (html) => {
  const fiches = new Set();
  for (const [, id] of html.matchAll(/ id="(ib-f-[^"]+)"/g)) {
    const fiche = [...CLUB_BADGE_SLUGS, 'neutral'].filter((slug) => id.startsWith(`ib-f-${slug}-`)).sort((a, b) => b.length - a.length)[0];
    fiches.add(fiche ?? `INCONNUE:${id}`);
  }
  return [...fiches];
};
// L’en-tête de la page d’un match : ses disques, s’il en a (le pied de page garde les siens, ceux des huit clubs).
const entete = (html) => html.match(/<div class="regarder-insignes">[\s\S]*?<\/div>/)?.[0] ?? '';
// Les lignes de listes (les <li>) d’une page qui nomment les deux clubs : chacune avec ou sans disques.
const lignesDe = (html, ...noms) => (html.match(/<li>[\s\S]*?<\/li>/g) ?? []).filter((li) => noms.every((nom) => li.includes(nom)));
const disquesDe = (html) => (html.match(/<svg class="insignes?"/g) ?? []).length;
const semaine = () => site.pages.find((p) => p.type === 'semaine');

test.describe('aucun carton gris à initiales, aucun code partagé', () => {
  test('aucune page n’a l’insigne neutre (le carton d’encre à initiales) ni une fiche inconnue de la copie', () => {
    expect(site.pages.length).toBeGreaterThan(40);
    for (const page of site.pages) {
      const fiches = fichesDessinees(page.contenu);
      expect(fiches.filter((f) => f === 'neutral' || f.startsWith('INCONNUE:')), page.chemin).toEqual([]);
    }
  });

  test('sur une page, deux clubs différents n’ont jamais le même code de trois lettres', () => {
    let pagesAvecDesDisques = 0;
    for (const page of site.pages) {
      const fiches = fichesDessinees(page.contenu);
      if (fiches.length) pagesAvecDesDisques += 1;
      const codes = fiches.map((f) => badgeSpecFor(f).code);
      expect(new Set(codes).size, `${page.chemin} : ${codes.join(' ')}`).toBe(codes.length);
    }
    expect(pagesAvecDesDisques).toBeGreaterThan(20);
  });

  test('un club que la copie ne dessine pas (Pafos, face au PSG) : son nom seul ; jamais « PAR » deux fois', () => {
    const { page } = pageDuMatch('x-pafos-psg');
    expect(page.contenu).toContain('Pafos FC');
    expect(entete(page.contenu), 'aucun disque dans l’en-tête d’un match dont un club est inconnu : un seul ne dirait pas de quel club il est').toBe('');
    const lignes = lignesDe(semaine().contenu, 'Pafos', 'PSG');
    expect(lignes.length, 'sa ligne dans la semaine').toBe(1);
    expect(disquesDe(lignes[0])).toBe(0);
    expect(page.contenu).not.toContain('ib-f-neutral');
  });

  test('deux clubs inconnus : les deux noms, aucun disque', () => {
    const { page } = pageDuMatch('x-deux-inconnus');
    expect(entete(page.contenu)).toBe('');
    expect(page.contenu).toContain('Union Sportive d’Essai');
    const lignes = lignesDe(semaine().contenu, 'Union Sportive d’Essai', 'Athletic d’Essai');
    expect(lignes.length).toBe(1);
    expect(disquesDe(lignes[0])).toBe(0);
  });
});

test.describe('les clubs que l’appli connaît', () => {
  test('un match de deux clubs connus : la paire dans sa liste, les deux disques dans son en-tête', () => {
    const { page } = pageDuMatch('x-inconnu-ol');
    expect(entete(page.contenu)).toBe('');
    const { page: connus } = pageDuMatch('m-psg-ol');
    expect(fichesDessinees(connus.contenu).sort()).toEqual(['olympique-lyonnais', 'paris-saint-germain']);
    expect(connus.contenu).toContain('<div class="regarder-insignes">');
    const ligne = lignesDe(semaine().contenu, 'PSG', 'OL').find((li) => disquesDe(li));
    expect(ligne, 'la ligne du PSG et de l’OL dans la semaine porte sa paire').toMatch(/<svg class="insignes" /);
  });

  test('Paris Saint-Germain et le Paris FC : deux disques, deux codes', () => {
    const psg = badgeSpecFor('paris-saint-germain');
    const parisFc = badgeSpecFor('paris-fc');
    expect(psg.code).toBe('PAR');
    expect(parisFc.code).not.toBe(psg.code);
  });

  test('les clubs de l’export à venir (Nottingham Forest, Fulham, Leeds, Torino) : leur disque dès que la copie les dessine, leur nom seul sinon', () => {
    for (const [id, paire] of [['x-export-1', A_VENIR.slice(0, 2)], ['x-export-2', A_VENIR.slice(2)]]) {
      const { page } = pageDuMatch(id);
      const toutesConnues = paire.every((c) => badgeSpecFor(c.slug));
      if (toutesConnues) expect(fichesDessinees(entete(page.contenu)).sort(), id).toEqual(paire.map((c) => c.slug).sort());
      else expect(entete(page.contenu), id).toBe('');
    }
  });

  test('l’insigne et la paire sont vides pour un club inconnu, dessinés pour un club connu', () => {
    expect(insigne(INCONNU, { taille: 58, fond: 'light' })).toBe('');
    expect(paireDInsignes(INCONNU, OL, { fond: 'light' })).toBe('');
    expect(insigne(OL, { taille: 58, fond: 'light' })).toMatch(/^<svg class="insigne" /);
    expect(paireDInsignes(PSG, OL, { fond: 'light' })).toMatch(/^<svg class="insignes" /);
  });
});

test.describe('les sélections nationales', () => {
  test('une sélection connue : les bandes de son drapeau (deux disques de drapeau côte à côte)', () => {
    const { page } = pageDuMatch('x-france-italie');
    expect(page.contenu).toContain('class="insigne"');
    expect(page.contenu).toMatch(/id="drapeau-fr-58"/);
    expect(page.contenu).toMatch(/id="drapeau-it-58"/);
    expect(page.contenu).not.toContain('ib-f-neutral');
    expect(dessinDe(FRANCE).bandes).toBeTruthy();
  });

  test('une sélection inconnue (« nt-zz ») : son nom seul, aucun disque ; la sélection connue ne reste pas seule', () => {
    expect(dessinDe(SELECTION_INCONNUE)).toEqual({});
    const { page } = pageDuMatch('x-france-inconnue');
    expect(page.contenu).toContain('Zédonie');
    expect(entete(page.contenu)).toBe('');
    expect(entete(page.contenu)).not.toContain('drapeau-fr');
  });
});

test.describe('les équipes féminines', () => {
  test('« Paris Saint-Germain féminines » et « OL Lyonnes » : le disque de leur club, leur nom entier', () => {
    // L’appli lit elle-même le club d’une équipe féminine (badgeSpecFor) : le disque est celui du club.
    expect(badgeSpecFor(clubDuDisque(PSG_F).slug).slug).toBe('paris-saint-germain');
    expect(badgeSpecFor(clubDuDisque(LYONNES).slug).slug).toBe('olympique-lyonnais');
    const { page } = pageDuMatch('x-psg-f');
    expect(fichesDessinees(entete(page.contenu)).sort()).toEqual(['olympique-lyonnais', 'paris-saint-germain']);
    expect(page.contenu).toContain('Paris Saint-Germain féminines');
    expect(page.contenu).toContain('OL Lyonnes');
  });

  test('l’équipe féminine d’un club que la copie ne dessine pas (Pafos FC) : son nom seul', () => {
    expect(clubDuDisque(PAFOS_F)).toBeNull();
    const { page } = pageDuMatch('x-parisfc-f');
    expect(page.contenu).toContain('Pafos FC féminines');
    expect(entete(page.contenu)).toBe('');
  });

  test('le PSG féminin et le PSG sur une même page ne se lisent pas « PAR » pour deux clubs : un seul club, un seul code', () => {
    const { page } = pageDuMatch('x-psg-f');
    const codes = fichesDessinees(page.contenu).map((f) => badgeSpecFor(f).code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

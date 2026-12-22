// Les disques des pages générées : chaque club y est son disque à ses deux couleurs (celles du registre de l’appli,
// copié dans generateur/insignes/), une sélection les bandes de son drapeau, une équipe féminine le disque de son club ;
// un club ou une sélection que la copie ne dessine pas n’a pas de disque : son nom seul. Jamais de carton gris à
// initiales (« OLL », « BKH »), jamais « PAR » pour deux clubs différents sur une page.
// Les données : le scénario inventé (tests/donnees/scenario.json), complété de matchs choisis pour ces cas.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { dessinDe, clubDuDisque, deplierLesDessins, insigne, insigneDeFiche, paireDInsignes, TAILLES } from '../generateur/insigne.mjs';
import { badgeSpecFor, NEUTRAL_BADGE } from '../generateur/insignes/specs.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { racine } from './outils/environnement.mjs';
import { formeDesDessins } from './outils/insignes.mjs';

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
// Les clubs dont une page montre le disque : ceux des matchs qu’elle nomme (leur page est au bout d’un lien, ou c’est la sienne), et leur
// fiche dans la copie. (22 décembre 2026 : un dessin écrit une fois par page n’a plus d’identifiant à son nom ; on part des matchs.)
const fichesDe = (page) => {
  const clubs = site.donnees.matchs.filter((m) => page.contenu.includes(`/matchs/${m.slug}/`)).flatMap((m) => [m.domicile, m.exterieur]);
  return [...new Set(clubs.map((c) => dessinDe(clubDuDisque(c)).fiche?.slug).filter(Boolean))];
};
// Le carton d’encre à initiales de l’appli, pour un club qu’elle ne connaît pas : sa couleur, qu’aucune page ne montre.
const CARTON_D_ENCRE = /fill="#1B1D27"/;
// Les lignes de matchs d’une page (le programme, pas les piles de sous-bocks de sa scène) qui nomment les deux clubs : chacune avec ou
// sans disques.
const lignesDe = (html, ...noms) => (html.match(/<li\b[^>]*><(?:a|span) class="rang\b[\s\S]*?<\/li>/g) ?? []).filter((li) => noms.every((nom) => li.includes(nom)));
const disquesDe = (html) => (html.match(/<svg class="insignes?"/g) ?? []).length;
const semaine = () => site.pages.find((p) => p.type === 'semaine');
// 22 décembre 2026 : la page d’un match s’ouvre sur son affiche à deux encres (deux-encres.mjs), sans insigne ; les deux disques du
// match sont imprimés sur son sous-bock, au bout de « Ta soirée, heure par heure » (.phase--carton), domicile puis extérieur. Chacun
// est reconnu à son dessin entier, celui de l’appli pour l’un des deux clubs, la planche des dessins partagés dépliée.
const DESSIN_D_INSIGNE = /<svg class="insigne" width="\d+" height="\d+" viewBox="0 0 [^"]+" aria-hidden="true" focusable="false">([\s\S]*?)<\/svg>/g;
const sceneDe = (html) => deplierLesDessins(html).match(/<section class="scene scene--match[\s\S]*?<\/section>/)?.[0] ?? '';
const disquesDuSousBock = (html) => [...(deplierLesDessins(html).match(/<span class="galet phase phase--carton">[\s\S]*?<\/p><\/li>/)?.[0] ?? '').matchAll(DESSIN_D_INSIGNE)].map(([, dedans]) => dedans);
const dedansDe = (club, taille) => insigne(club, { taille, fond: 'light' }).replace(/^<svg[^>]*>|<\/svg>$/g, '');
// Le club de chaque disque du sous-bock, parmi les deux du match tels que la page les a reçus (la fiche de son disque :
// le club d’une équipe féminine).
const clubsDuSousBock = (html, clubs) => disquesDuSousBock(html).map((dedans) => {
  const qui = clubs.find((c) => [TAILLES.entete, TAILLES.liste].some((taille) => formeDesDessins(dedansDe(c, taille)) === formeDesDessins(dedans)));
  return qui ? (badgeSpecFor((clubDuDisque(qui) ?? qui).slug)?.slug ?? qui.slug) : 'INCONNU';
});

test.describe('aucun carton gris à initiales, aucun code partagé', () => {
  test('aucune page n’a l’insigne neutre, le carton d’encre à initiales', () => {
    expect(site.pages.length).toBeGreaterThan(40);
    // Il se reconnaît à sa couleur : l’appli le dessinerait ainsi, et le générateur ne le fait jamais.
    expect(insigneDeFiche(NEUTRAL_BADGE, { taille: TAILLES.liste, fond: 'light' })).toMatch(CARTON_D_ENCRE);
    for (const page of site.pages) expect(CARTON_D_ENCRE.test(page.contenu), page.chemin).toBe(false);
  });

  test('sur une page, deux clubs différents n’ont jamais le même code de trois lettres', () => {
    let pagesAvecDesDisques = 0;
    for (const page of site.pages) {
      const fiches = fichesDe(page);
      if (/<svg class="insignes?"/.test(page.contenu) && fiches.length > 1) pagesAvecDesDisques += 1;
      const codes = fiches.map((f) => badgeSpecFor(f).code);
      expect(new Set(codes).size, `${page.chemin} : ${codes.join(' ')}`).toBe(codes.length);
    }
    expect(pagesAvecDesDisques).toBeGreaterThan(20);
  });

  test('un club que la copie ne dessine pas (Pafos, face au PSG) : son nom seul ; jamais « PAR » deux fois', () => {
    const { page } = pageDuMatch('x-pafos-psg');
    expect(page.contenu).toContain('Pafos FC');
    expect(disquesDuSousBock(page.contenu), 'aucun disque sur le sous-bock d’un match dont un club est inconnu : un seul ne dirait pas de quel club il est').toEqual([]);
    // Sur l’affiche, son encre est la nuit ou un gris, jamais une couleur devinée ; son nom entier s’y lit.
    expect(sceneDe(page.contenu)).toMatch(/<svg class="plaque plaque--a"[^>]*><circle r="100" fill="#(?:14151F|5B5E6A)"\/>/);
    const lignes = lignesDe(semaine().contenu, 'Pafos', 'PSG');
    expect(lignes.length, 'sa ligne dans la semaine').toBe(1);
    expect(disquesDe(lignes[0])).toBe(0);
    expect(page.contenu).not.toMatch(CARTON_D_ENCRE);
  });

  test('deux clubs inconnus : les deux noms, aucun disque', () => {
    const { page } = pageDuMatch('x-deux-inconnus');
    expect(disquesDuSousBock(page.contenu)).toEqual([]);
    expect(page.contenu).toContain('Union Sportive d’Essai');
    const lignes = lignesDe(semaine().contenu, 'Union Sportive d’Essai', 'Athletic d’Essai');
    expect(lignes.length).toBe(1);
    expect(disquesDe(lignes[0])).toBe(0);
  });
});

test.describe('les clubs que l’appli connaît', () => {
  test('un match de deux clubs connus : la paire dans sa liste, les deux disques sur son sous-bock, domicile puis extérieur ; l’affiche a leurs couleurs', () => {
    const { page } = pageDuMatch('x-inconnu-ol');
    expect(disquesDuSousBock(page.contenu)).toEqual([]);
    const { page: connus, match } = pageDuMatch('m-psg-ol');
    expect(clubsDuSousBock(connus.contenu, [match.domicile, match.exterieur])).toEqual(['paris-saint-germain', 'olympique-lyonnais']);
    // L’affiche porte les couleurs des deux clubs, jamais leur insigne : la scène n’en dessine aucun.
    expect(sceneDe(connus.contenu)).toMatch(/<svg class="plaque plaque--a"[^>]*><circle r="100" fill="#004170"\/>/);
    expect(sceneDe(connus.contenu)).not.toContain('class="insigne');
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
      const { page, match } = pageDuMatch(id);
      const toutesConnues = paire.every((c) => badgeSpecFor(c.slug));
      if (toutesConnues) expect(clubsDuSousBock(page.contenu, [match.domicile, match.exterieur]), id).toEqual(paire.map((c) => c.slug));
      else expect(disquesDuSousBock(page.contenu), id).toEqual([]);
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
    const { page, match } = pageDuMatch('x-france-italie');
    expect(page.contenu).toContain('class="insigne"');
    // Les deux drapeaux, sur le sous-bock (les dessins de la liste, posés plus grands).
    const dessins = disquesDuSousBock(page.contenu);
    expect(dessins.map((d) => formeDesDessins(d).replace(/drapeau-(\w+)-\d+/g, 'drapeau-$1')), 'les drapeaux de la France et de l’Italie, sur le sous-bock')
      .toEqual([match.domicile, match.exterieur].map((c) => formeDesDessins(dedansDe(c, TAILLES.liste)).replace(/drapeau-(\w+)-\d+/g, 'drapeau-$1')));
    expect(dessins.join('')).toMatch(/id="drapeau-fr-\d+"/);
    expect(dessins.join('')).toMatch(/id="drapeau-it-\d+"/);
    expect(page.contenu).not.toMatch(CARTON_D_ENCRE);
    expect(dessinDe(FRANCE).bandes).toBeTruthy();
  });

  test('une sélection inconnue (« nt-zz ») : son nom seul, aucun disque ; la sélection connue ne reste pas seule', () => {
    expect(dessinDe(SELECTION_INCONNUE)).toEqual({});
    const { page } = pageDuMatch('x-france-inconnue');
    expect(page.contenu).toContain('Zédonie');
    expect(disquesDuSousBock(page.contenu)).toEqual([]);
    expect(sceneDe(page.contenu)).not.toContain('drapeau-fr');
  });
});

test.describe('les équipes féminines', () => {
  test('« Paris Saint-Germain féminines » et « OL Lyonnes » : le disque de leur club, leur nom entier', () => {
    // L’appli lit elle-même le club d’une équipe féminine (badgeSpecFor) : le disque est celui du club.
    expect(badgeSpecFor(clubDuDisque(PSG_F).slug).slug).toBe('paris-saint-germain');
    expect(badgeSpecFor(clubDuDisque(LYONNES).slug).slug).toBe('olympique-lyonnais');
    const { page, match } = pageDuMatch('x-psg-f');
    expect(clubsDuSousBock(page.contenu, [match.domicile, match.exterieur])).toEqual(['paris-saint-germain', 'olympique-lyonnais']);
    expect(page.contenu).toContain('Paris Saint-Germain féminines');
    expect(page.contenu).toContain('OL Lyonnes');
  });

  test('l’équipe féminine d’un club que la copie ne dessine pas (Pafos FC) : son nom seul', () => {
    expect(clubDuDisque(PAFOS_F)).toBeNull();
    const { page } = pageDuMatch('x-parisfc-f');
    expect(page.contenu).toContain('Pafos FC féminines');
    expect(disquesDuSousBock(page.contenu)).toEqual([]);
  });

  test('le PSG féminin et le PSG sur une même page ne se lisent pas « PAR » pour deux clubs : un seul club, un seul code', () => {
    const { page } = pageDuMatch('x-psg-f');
    const codes = fichesDe(page).map((f) => badgeSpecFor(f).code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

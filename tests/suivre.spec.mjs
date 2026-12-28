// Les pages « Où regarder les matchs de … » (generateur/suivre.mjs) : une par club et par compétition de
// contenu/suivre.json (les autres clubs ont aussi la leur : tests/clubs.spec.mjs), faites des vraies données. Sur le scénario inventé (de vrais bars) et sur la copie enregistrée
// des listes publiques (aucun bar publié : la réalité d’aujourd’hui) :
// - indexable avec au moins 2 matchs à venir, noindex en dessous, et la page le dit ;
// - un titre qui ne promet un bar que si la page en montre un ;
// - seulement les vrais bars publiés, jamais une offre, jamais une chaîne ;
// - des titres, des descriptions et des h1 tous différents, et pas de pages presque identiques ;
// - la semaine, chaque page de match et le guide mènent à elles ; elles mènent aux matchs et à agenda/.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { sansInsignes } from './outils/insignes.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, SCENARIO, contenuDuScenario } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { etalDeLaCompetition, rangerLesClubs } from '../generateur/disque.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { lAnnonce } from '../generateur/journee.mjs';
import { CHEMIN_DU_GUIDE, TEXTES_SUIVRE, cheminDeLaCompetition, cheminDuClub } from '../generateur/suivre.mjs';

const CLUBS = Object.keys(TEXTES_SUIVRE.clubs);
const COMPETITIONS = Object.values(TEXTES_SUIVRE.competitions).map((c) => c.cle);
const CHEMINS = [...CLUBS.map(cheminDuClub), ...COMPETITIONS.map(cheminDeLaCompetition)];
// Un morceau de page, tel qu’il se lit : sans ses balises.
const lu = (html) => texteVisible(`<body>${html}`).replace(/\u00A0/g, ' ');
// Le titre de la page, tel qu’il se lit : ses lignes (generateur/titre.mjs) font une phrase.
const h1De = (p) => lu(p.contenu.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]);
// Un chapitre de la feuille, par l’identifiant de son titre.
const chapitre = (p, id) => p.contenu.match(new RegExp(`<section class="chap[^"]*" aria-labelledby="${id}">[\\s\\S]*?</section>`))?.[0];
// Le nom d’un match, tel qu’il se lit : dans sa ligne, ou sur son affiche (un nom de chaque côté, sur une ou deux lignes).
const nomDuMatch = (html) => {
  const ligne = html.match(/<span class="regarder-matchs__nom">([\s\S]*?)<\/span>/);
  if (ligne) return lu(ligne[1]);
  const [, domicile, exterieur] = html.match(/<span class="nom nom--a [^"]*">([\s\S]*?)<\/span><span class="visuellement-cache"> – <\/span><span class="nom nom--b [^"]*">([\s\S]*?)<\/span><\/span><\/span>/);
  return `${lu(domicile)} – ${lu(exterieur)}`;
};
// Les matchs que la page montre, dans son ordre : une ligne du programme (un club, ce qu’une compétition joue d’ici sa journée, et son
// calendrier) ou une affiche (la journée qui vient d’une compétition) ; leur nom, l’adresse de leur page, et leur HTML.
const LISTES = ['titre-matchs', 'titre-avant', 'titre-jours'];
const lignesDe = (p, listes = LISTES) => listes.toSorted((a, b) => p.contenu.indexOf(`id="${a}"`) - p.contenu.indexOf(`id="${b}"`)).flatMap((id) => [...(chapitre(p, id) ?? '').matchAll(/<li[^>]*>(<(?:a|span) class="(?:rang|affiches__match)[^"]* regarder-matchs__match"(?: href="([^"]+)")?>[\s\S]*?)<\/li>/g)])
  .map((m) => ({ nom: nomDuMatch(m[1]), url: m[2] ?? null, html: m[0], affiche: m[1].includes('class="affiches__match') }));
const robotsDe = (p) => p.contenu.match(/<meta name="robots" content="([^"]*)">/)[1];
const corps = (p) => texteVisible(`<body>${p.contenu.split('<main')[1].split('</main>')[0]}`);
const blocs = (p) => [...p.contenu.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].flatMap((m) => JSON.parse(m[1])['@graph']);
// Ce que les données ne donnent pas : aucune page n’écrit de chaîne.
const CHAINES = /canal\s*\+|bein|dazn|prime video|amazon|ligue 1\+|tf1|m6|france ?2|france ?3|rmc|eurosport|la chaîne l’équipe|sky|w9/i;

let scenario;
let capture;
test.beforeAll(async () => {
  scenario = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
  capture = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, racine, contenu: chargerLeContenu(racine) });
});
const pageDe = (site, chemin) => {
  const trouvee = site.pages.find((p) => p.chemin === chemin);
  expect(trouvee, chemin).toBeTruthy();
  return trouvee;
};

test('une page par compétition de la liste, et aucune autre ; une page pour chaque club de la liste (les autres : tests/clubs.spec.mjs)', () => {
  for (const site of [scenario, capture]) {
    expect(site.pages.filter((p) => p.type === 'competition').map((p) => p.chemin).sort()).toEqual(COMPETITIONS.map(cheminDeLaCompetition).sort());
    const clubs = site.pages.filter((p) => p.type === 'club').map((p) => p.chemin);
    for (const chemin of CLUBS.map(cheminDuClub)) expect(clubs, chemin).toContain(chemin);
    expect(site.refusees.filter((p) => ['club', 'competition'].includes(p.type))).toEqual([]);
  }
});

test('un club avec des matchs à venir et de vrais bars : indexable, ses matchs vers leurs pages, ses bars vers les leurs', () => {
  const psg = pageDe(scenario, '/matchs/club/psg/');
  expect(psg.indexable).toBe(true);
  expect(robotsDe(psg)).toBe('max-image-preview:large');
  // Un vrai bar de Paris diffuse ses matchs : « à Paris ».
  expect(psg.titre).toBe('Où regarder les matchs du PSG dans un bar à Paris');
  expect(h1De(psg)).toBe('Où regarder les matchs du PSG à Paris');
  expect(psg.description).toBe('4 matchs du PSG au programme, à l’heure de Paris, et 3 bars qui en diffusent sur Baromatch. Le prochain : PSG – Barça, samedi 24 octobre à 21:00.');
  expect(lignesDe(psg)).toContainEqual(expect.objectContaining({ nom: 'PSG – OL', url: '/matchs/psg-ol-2026-10-25/' }));
  // La scène dit le prochain match en trois lignes : qui, quand, où ; puis combien de bars l’annoncent, vers eux.
  const scene = lu(psg.contenu.match(/<section class="scene scene--club">[\s\S]*?<\/section>/)[0]);
  expect(scene).toContain('Le prochain : PSG – Barça Samedi 24 octobre à 21:00 À domicile, en Ligue des champions');
  expect(psg.contenu).toMatch(/<p class="scene__fait"><a href="#titre-bars">\d+ bars? annonc(?:e|ent) ce match<\/a><\/p>/);
  expect(psg.contenu).toContain('id="titre-bars"');
  // Les vrais bars publiés seulement, et jamais leur offre (loi Evin) : leur nom, leur adresse, leur prochain match.
  expect(psg.contenu).toContain('<a href="/bar/le-zinc-des-amis-paris-11/">Le Zinc des Amis</a>');
  expect(psg.barsNommes.sort()).toEqual(['b-comptoir', 'b-gones', 'b-zinc']);
  expect(psg.contenu).not.toMatch(/regarder-offre|démo|Rivoli/i);
  expect(psg.contenu).toContain('href="webcal://baromatch.fr/agenda/psg.ics"');
  expect(psg.contenu).toMatch(/<a href="\/regarder-le-match\/paris\/"><small>[^<]+<\/small> Où regarder le match à Paris<\/a>/);
  expect(psg.contenu).toContain(`<a href="${CHEMIN_DU_GUIDE}">`);
  const types = blocs(psg).map((n) => n['@type']);
  expect(types).toEqual(['CollectionPage', 'BreadcrumbList', 'ItemList', 'ItemList']);
  expect(blocs(psg)[0].about).toEqual({ '@type': 'SportsTeam', name: 'Paris Saint-Germain', sport: 'Football' });
  // Aucun Event sur ces pages : les soirées sont décrites sur les pages des matchs et des bars.
  expect(psg.contenu).not.toContain('"Event"');
});

// Les données structurées listent, dans l’ordre de la page et avec l’adresse de chaque page qui existe, chaque match qu’un club montre (21
// décembre 2026 : seulement ceux qui avaient leur page) ; d’une compétition, ceux que la page montre en grand : la journée qui vient, et ce qui se
// joue d’ici elle (29 décembre 2026 ; les suivants sont dans le calendrier, fermés).
test('les données structurées listent chaque match d’un club, et la journée d’une compétition, dans l’ordre de la page', () => {
  let vus = 0;
  for (const site of [scenario, capture]) {
    for (const p of site.pages.filter((q) => /^\/matchs\/(?:club|competition)\/[^/]+\/$/.test(q.chemin))) {
      const sections = p.type === 'competition' ? ['titre-avant', 'titre-matchs'] : LISTES;
      const lignes = lignesDe(p, sections);
      expect(lignes.length, p.chemin).toBe((sections.map((id) => chapitre(p, id) ?? '').join('').match(/<li\b/g) ?? []).length);
      const listes = blocs(p).filter((n) => n['@type'] === 'ItemList' && n.name !== TEXTES_SUIVRE.titreBars && /^Les (?:prochains matchs|clubs français en) /.test(n.name));
      if (!lignes.length) { expect(listes, p.chemin).toEqual([]); continue; }
      expect(listes, p.chemin).toHaveLength(1);
      const [liste] = listes;
      expect(liste.numberOfItems, p.chemin).toBe(lignes.length);
      expect(liste.itemListElement.map((i) => i.position), p.chemin).toEqual(lignes.map((_, i) => i + 1));
      expect(liste.itemListElement.map((i) => i.name), p.chemin).toEqual(lignes.map((l) => l.nom));
      expect(liste.itemListElement.map((i) => i.url ?? null), p.chemin).toEqual(lignes.map((l) => (l.url ? `https://baromatch.fr${l.url}` : null)));
      vus += lignes.length;
    }
  }
  expect(vus).toBeGreaterThan(40);
  // Le PSG de la copie enregistrée : six matchs montrés, six dans la liste (un seul avait sa page).
  const psg = blocs(pageDe(capture, '/matchs/club/psg/')).find((n) => n['@type'] === 'ItemList' && n.name.startsWith('Les prochains matchs'));
  expect(psg.numberOfItems).toBeGreaterThan(1);
  expect(psg.itemListElement.filter((i) => !i.url).length).toBeGreaterThan(0);
});

test('sans match à venir : la page reste, en noindex, et le dit', () => {
  const monaco = pageDe(scenario, '/matchs/club/monaco/');
  expect(monaco.indexable).toBe(false);
  expect(robotsDe(monaco)).toBe('noindex');
  expect(corps(monaco)).toContain('Pas de match au programme pour l’instant.');
  expect(corps(monaco)).toContain('Aucun bar ne diffuse encore un de ces matchs sur Baromatch.');
  const europa = pageDe(scenario, '/matchs/competition/ligue-europa/');
  expect(europa.indexable).toBe(false);
  // Un seul match à venir (Lille – Lens) : une page mince, en noindex.
  const lille = pageDe(scenario, '/matchs/club/lille/');
  expect(lille.indexable).toBe(false);
  expect(robotsDe(lille)).toBe('noindex');
  expect(lille.titre).toBe('Prochain match de Lille : date, heure et calendrier');
});

test('aujourd’hui, sans aucun bar publié : indexable avec des matchs à venir, sans rien promettre, titre compris', () => {
  for (const chemin of CHEMINS) {
    const p = pageDe(capture, chemin);
    // La Coupe de France n’a aucun match à venir dans ces listes : sa page l’attend, le dit, et reste hors de l’index.
    if (chemin === cheminDeLaCompetition('coupe-de-france')) {
      expect([p.indexable, robotsDe(p), lignesDe(p).length], chemin).toEqual([false, 'noindex', 0]);
      expect(lu(corps(p)), chemin).toContain('Pas de match au programme');
      continue;
    }
    expect(p.indexable, chemin).toBe(true);
    // Ni bar, ni « où » : « Prochain match du PSG : date, heure et calendrier », « Ligue 1 ce week-end : programme et
    // horaires » ; en grand sur la page, « Le prochain match du PSG », « Les matchs de la Ligue 1 ».
    expect(`${p.titre} · ${h1De(p)}`, chemin).not.toMatch(/(?<!\p{L})bars?(?!\p{L})|diffus|(?<!\p{L})où(?!\p{L})/iu);
    const club = chemin.startsWith('/matchs/club/');
    // Le premier écran dit la vérité à côté du bouton : aucun bar n’annonce encore ce match ; le bouton prend l’adresse sur
    // la page même (22 décembre 2026 : le lien menait à l’accueil, et le fan perdait son club).
    const scene = p.contenu.match(/<section class="scene [\s\S]*?<\/section>/)[0];
    const [joue] = lignesDe(p);
    // Un club dit son prochain match ; une compétition, toute sa journée, et comment trouver un bar : l’aide est sur la page (29 décembre 2026 :
    // « Pas encore de bar pour ces matchs » se lisait « aucun bar ne les passe »).
    expect(scene.includes(club ? 'Pas encore de bar pour ce match.' : '<a href="#titre-ou">Comment trouver un bar pour ces matchs</a>'), chemin).toBe(Boolean(joue));
    expect(scene, chemin).toContain('<a class="scene__bouton" href="#attente">Me prévenir</a>');
    expect(p.contenu.match(/class="scene__bouton"/g), chemin).toHaveLength(1);
    // Puis la page le dit une fois, après ses matchs, et prend l’adresse du fan : « Pas encore de bar sur Baromatch », ce que la
    // page attend, le formulaire et une ligne pour les bars. Aucune ligne de match ne le répète, et la section des bars n’est
    // pas là.
    expect(corps(p).match(/Pas encore de bar/g), chemin).toHaveLength(club && joue ? 2 : 1);
    const premiers = chapitre(p, 'titre-premiers');
    const de = club ? TEXTES_SUIVRE.clubs[chemin.split('/')[3]].de : `de ${Object.values(TEXTES_SUIVRE.competitions).find((c) => cheminDeLaCompetition(c.cle) === chemin).nom}`;
    expect(lu(premiers), chemin).toContain(`Pas encore de bar sur Baromatch Baromatch cherche ses premiers bars à Paris. Dès qu’un bar annonce un match ${de}, il s’affiche ici.`);
    expect(p.contenu.match(/\bid="attente"/g), chemin).toHaveLength(1);
    expect(p.contenu.match(/<form\b/g), chemin).toHaveLength(1);
    expect(p.contenu, chemin).toMatch(/<section class="chap[^"]*regarder-premiers" aria-labelledby="titre-premiers">/);
    expect(p.contenu.indexOf('id="titre-matchs"'), chemin).toBeLessThan(p.contenu.indexOf('id="titre-premiers"'));
    expect(p.contenu, chemin).toMatch(/<a href="\/pour-les-bars\.html#proposer"><small>Tu tiens un bar[^<]*<\/small> Proposer mon bar<\/a>/);
    expect(p.contenu, chemin).not.toContain('id="titre-bars"');
    // La description ne compte aucun bar, la ligne sous le titre des matchs ne promet pas de bars.
    expect(p.description, chemin).not.toMatch(/\d+ bars? qui/);
    expect(chapitre(p, 'titre-matchs').match(/<p class="chap__intro">([^<]*)/)[1], chemin).not.toMatch(/bars/);
    // Les liens vers les pages des compétitions ne disent pas « et où les voir » non plus.
    expect(p.contenu, chemin).not.toContain('où les voir');
    expect(p.barsNommes, chemin).toEqual([]);
    expect(p.contenu, chemin).not.toContain('regarder-carte__nom');
  }
});

test('ni chaîne, ni score, ni offre : la page dit que Baromatch ne donne pas la chaîne', () => {
  for (const site of [scenario, capture]) {
    for (const chemin of CHEMINS) {
      const p = pageDe(site, chemin);
      expect(corps(p), chemin).not.toMatch(CHAINES);
      expect(corps(p), chemin).toContain(chemin.includes('/club/') ? 'Baromatch ne dit pas sur quelle chaîne passe un match' : 'Baromatch ne donne pas la chaîne : demande au bar, il la connaît.');
      expect(corps(p), chemin).not.toMatch(/\bscores?\b|L’offre du bar/i);
    }
  }
});

test('des titres, des descriptions et des h1 tous différents, aux bonnes longueurs, et pas de pages presque identiques', () => {
  for (const site of [scenario, capture]) {
    const pages = CHEMINS.map((c) => pageDe(site, c));
    for (const cle of ['titre', 'description']) expect(new Set(pages.map((p) => p[cle])).size, cle).toBe(pages.length);
    expect(new Set(pages.map(h1De)).size).toBe(pages.length);
    for (const p of pages) {
      expect(p.titre.length, p.chemin).toBeLessThanOrEqual(60);
      expect(p.description.length, p.chemin).toBeGreaterThanOrEqual(70);
      expect(p.description.length, p.chemin).toBeLessThanOrEqual(155);
    }
    // Deux pages indexables de la liste ne partagent pas plus de 60 % de leurs suites de cinq mots (le corps, sans
    // l’en-tête ni le pied du site) : le gabarit ne prend pas le pas sur les données.
    const suites = (p) => {
      const mots = corps(p).toLowerCase().split(/\s+/);
      return new Set(mots.slice(0, -4).map((_, i) => mots.slice(i, i + 5).join(' ')));
    };
    // Les pages indexables seulement : une page sans match à venir est en noindex, et presque vide exprès.
    const toutes = pages.filter((p) => p.indexable).map((p) => [p.chemin, suites(p)]);
    for (let i = 0; i < toutes.length; i += 1) {
      for (let j = i + 1; j < toutes.length; j += 1) {
        const [a, A] = toutes[i];
        const [b, B] = toutes[j];
        const communes = [...A].filter((s) => B.has(s)).length;
        expect(communes / (A.size + B.size - communes), `${a} et ${b}`).toBeLessThan(0.6);
      }
    }
  }
});

test('le titre d’une compétition dit « ce week-end » seulement quand c’est vrai, « cette semaine » un mardi d’Europe', () => {
  // Des clubs tous différents : la règle ne lit que les jours, à Paris.
  const moment = (jours, maintenant) => lAnnonce(jours.map((iso, i) => ({ debut: Date.parse(iso), domicile: { cle: `a${i}` }, exterieur: { cle: `b${i}` }, competition: 'Premier League' })), maintenant).moment;
  // Le lundi 21 décembre 2026, 16:30 à Paris.
  const lundi = Date.parse('2026-12-21T15:30:00Z');
  // Le samedi 26 et le dimanche 27 : ce week-end. Le vendredi soir l’ouvre.
  expect(moment(['2026-12-26T12:30:00Z', '2026-12-27T19:00:00Z'], lundi)).toBe('weekEnd');
  expect(moment(['2026-12-25T19:45:00Z', '2026-12-26T19:45:00Z'], lundi)).toBe('weekEnd');
  // Un mardi et un mercredi : cette semaine, pas « ce week-end ». Un mardi et un seul match le dimanche ne font pas une journée.
  expect(moment(['2026-12-22T20:00:00Z', '2026-12-23T20:00:00Z', '2027-01-02T16:00:00Z'], lundi)).toBe('semaine');
  expect(moment(['2026-12-22T20:00:00Z', '2026-12-27T19:00:00Z'], lundi)).toBe('prochains');
  // La trêve : le prochain week-end de match est en janvier.
  expect(moment(['2027-01-02T16:00:00Z', '2027-01-03T19:45:00Z'], lundi)).toBe('prochains');
  expect(moment([], lundi)).toBe('prochains');
  // Le jour se lit à Paris : le lundi 21 à 00:30 à Paris (dimanche 23:30 en UTC), la semaine est celle du lundi.
  expect(moment(['2026-12-26T12:30:00Z', '2026-12-27T19:00:00Z'], Date.parse('2026-12-20T23:30:00Z'))).toBe('weekEnd');
  // Le dimanche 27 à 23:30 à Paris : le dernier match du week-end se joue encore ; le titre ne change pas pour une nuit.
  expect(moment(['2026-12-26T12:30:00Z', '2026-12-27T21:45:00Z', '2027-01-02T16:00:00Z', '2027-01-03T16:00:00Z'], Date.parse('2026-12-27T22:30:00Z'))).toBe('weekEnd');
});

test('aujourd’hui, sans aucun bar publié : les titres des clubs et des compétitions, et les liens des pages des matchs', () => {
  expect(pageDe(capture, '/matchs/club/psg/').titre).toBe('Prochain match du PSG : date, heure et calendrier');
  // La description commence par la réponse, et ne promet l’agenda qu’à un club qui a le sien (la Ligue 1).
  expect(pageDe(capture, '/matchs/club/psg/').description).toBe('Le prochain match du PSG : Strasbourg – PSG, samedi 17 octobre à 17:15. Puis ses 5 matchs suivants, à l’heure de Paris, et son agenda pour ton téléphone.');
  expect(pageDe(capture, '/matchs/club/arsenal/').description).not.toContain('agenda');
  // En grand sur la page, le même fait en quatre mots ; l’heure de Paris est dite au-dessus de la liste.
  expect(h1De(pageDe(capture, '/matchs/club/om/'))).toBe('Le prochain match de l’OM');
  // Son nom entier, une fois, au-dessus de la liste, son nombre de matchs, et jusqu’où vont les données : leur dernier jour, calculé.
  const dernier = Math.max(...capture.donnees.matchs.map((m) => m.debut));
  expect(new Date(dernier).toISOString()).toMatch(/^2026-11-08T/);
  expect(lu(chapitre(pageDe(capture, '/matchs/club/om/'), 'titre-matchs'))).toContain('Olympique de Marseille : 6 matchs d’ici le 8 novembre, à l’heure de Paris.');
  // Une compétition nomme son chapitre comme on le cherche, et dit de quel jour sont ses horaires, avec l’année.
  const deLaLigue1 = lu(chapitre(pageDe(capture, '/matchs/competition/ligue-1/'), 'titre-matchs'));
  expect(deLaLigue1).toMatch(/^Le week-end de Ligue 1, jour par jour Chaque club a aussi son agenda .* Horaires relevés le jeudi 15 octobre 2026\./);
  expect(deLaLigue1).not.toContain('championnat de France');
  // Hors de la liste, un club avec un match à venir dit la même chose.
  expect(pageDe(capture, '/matchs/club/arsenal/').titre).toBe('Prochain match d’Arsenal : date, heure et calendrier');
  // Le jeudi 15 octobre au soir, la Ligue 1 joue ce week-end ; la Ligue des champions, la semaine d’après seulement. Le titre a les mots qu’on
  // tape (« matchs ligue 1 ce week-end »), le h1 les redit, et la description donne les dates, le compte et le premier coup d’envoi.
  const ligue1 = pageDe(capture, '/matchs/competition/ligue-1/');
  expect(ligue1.titre).toBe('Matchs de Ligue 1 ce week-end : programme et horaires');
  expect(h1De(ligue1)).toBe('Ligue 1 ce week-end');
  expect(ligue1.description).toBe('Du vendredi 16 au dimanche 18 octobre : les 9 matchs de Ligue 1, jour par jour. Premier coup d’envoi : Le Mans – Toulouse, vendredi à 20:45.');
  // De la Ligue des champions, la copie n’a que les matchs des clubs français : la page le dit dès son titre.
  expect(h1De(pageDe(capture, '/matchs/competition/ligue-des-champions/'))).toBe('Ligue des champions, les clubs français');
  const match = pageDe(capture, '/matchs/psg-barca-2026-10-20/');
  expect(match.contenu).toContain('<a href="/matchs/club/psg/">Les matchs du PSG</a>');
  expect(match.contenu).toContain('<a href="/matchs/competition/ligue-des-champions/">Les matchs de la Ligue des champions</a>');
  for (const p of capture.pages.filter((x) => x.type === 'match')) expect(p.contenu, p.chemin).not.toContain('où les voir');
});

test('le maillage : la semaine et chaque page de match y mènent, le guide aussi', () => {
  const semaine = pageDe(scenario, '/matchs/');
  for (const chemin of CHEMINS) expect(semaine.contenu, chemin).toContain(`href="${chemin}"`);
  const match = pageDe(scenario, '/matchs/psg-ol-2026-10-25/');
  expect(match.contenu).toContain('<a href="/matchs/club/psg/">Les matchs du PSG et où les voir</a>');
  expect(match.contenu).toContain('<a href="/matchs/club/ol/">Les matchs de l’OL et où les voir</a>');
  expect(match.contenu).toContain('<a href="/matchs/competition/ligue-1/">Les matchs de la Ligue 1 et où les voir</a>');
  const guide = readFileSync(path.join(racine, CHEMIN_DU_GUIDE.slice(1)), 'utf8');
  for (const chemin of CHEMINS) expect(guide, chemin).toContain(`href="${chemin}"`);
  const competition = pageDe(scenario, '/matchs/competition/ligue-1/');
  // Ses clubs, en disques, chacun vers sa page : sur la table, et rangés sur la feuille avec le jour et l’heure de leur prochain match dans la
  // compétition.
  const clubs = chapitre(competition, 'titre-clubs');
  expect(sansInsignes(clubs).replace(/\u00A0/g, ' ')).toContain('<li><a href="/matchs/club/psg/"><b>PSG</b> <small>reçoit l’OL</small> <small><time datetime="2026-10-25T20:45:00+01:00">dim. 25 oct. 20:45</time></small></a></li>');
  expect(clubs, 'un nombre de matchs se lisait contre celui de la page du club, toutes compétitions comprises').not.toMatch(/\d+ matchs?</);
  expect(clubs).toMatch(/<a href="\/matchs\/club\/psg\/"><svg class="insigne" /);
  expect(competition.contenu.match(/<ul class="etal__clubs"[\s\S]*?<\/ul>/)[0]).toMatch(/<a class="jeton" href="\/matchs\/club\/psg\/"><svg class="insigne" /);
  // Les matchs sont groupés par jour : un titre par jour, son chiffre en grand, sans « Ligue 1 » sur chacun ; aucune phrase ne redit
  // les heures.
  const jours = [...LISTES.map((id) => chapitre(competition, id) ?? '').join('').matchAll(/<h3 class="regarder-jour date">([\s\S]*?)<\/h3>/g)].map((m) => lu(m[1]));
  expect(jours.length).toBeGreaterThan(1);
  for (const jour of jours) expect(jour).toMatch(/^[A-Z][a-z]+ \d+(?: er)? \p{L}+$/u);
  for (const { html } of lignesDe(competition)) expect(lu(html)).not.toContain('Ligue 1');
  for (const p of [competition, pageDe(scenario, '/matchs/club/psg/')]) expect(p.contenu, p.chemin).not.toContain('Les coups d’envoi de ces matchs');
});

test('la journée qui vient d’une compétition est un mur d’affiches, une par match, chacune vers la page du sien ; les jours suivants, des plis', () => {
  const page = pageDe(capture, '/matchs/competition/ligue-1/');
  const lignes = lignesDe(page);
  const affiches = lignes.filter((l) => l.affiche);
  // Toute la première journée (neuf matchs, du vendredi au dimanche), dans l’ordre des coups d’envoi, avant la première ligne ; puis
  // les plis.
  expect(affiches.length).toBe(9);
  expect(lignes.findIndex((l) => !l.affiche)).toBe(affiches.length);
  expect(chapitre(page, 'titre-jours')).toMatch(/<h2 id="titre-jours">Le calendrier jusqu’au 8 novembre 2026<\/h2>\n<p class="chap__intro">\d+\u00A0matchs\.<\/p>\n<div class="plis">\n<div>\n<details class="pli">/);
  expect(chapitre(page, 'titre-matchs')).not.toContain('<details');
  // Fermé, un pli montre qui joue : les deux disques de chacun de ses matchs, muets pour un lecteur d’écran (leurs noms sont dedans).
  const plis = chapitre(page, 'titre-jours').split('<details class="pli">').slice(1);
  expect(plis.length).toBeGreaterThan(1);
  for (const pli of plis) {
    const [, resume, lignesDuPli] = pli.match(/^<summary>([\s\S]*?)<\/summary>([\s\S]*)$/);
    const nombre = Number(lu(resume).match(/ (\d+) matchs?$/)[1]);
    expect(resume.match(/<span class="pli__qui" aria-hidden="true">([\s\S]*)<\/span>$/)[1].match(/<svg class="insignes"/g), lu(resume)).toHaveLength(nombre);
    expect(lignesDuPli.match(/regarder-matchs__match/g), lu(resume)).toHaveLength(nombre);
  }
  for (const { html, nom, url } of affiches) {
    // L’heure se lit pour un lecteur d’écran, avant les deux noms, une fois ; l’affiche elle-même la dessine.
    expect(lu(html), nom).toMatch(new RegExp(`^(?:\\d\\d:\\d\\d|heure à confirmer) ${nom}(?: \\d+ bars?)?$`));
    expect(html, nom).toMatch(/<span class="tirage" aria-hidden="true">/);
    if (url) expect(capture.pages.some((p) => p.chemin === url), url).toBe(true);
  }
  expect(affiches.some((l) => l.url)).toBe(true);
  // La feuille des affiches et leurs trames : une fois.
  expect(page.contenu.match(/<link rel="stylesheet" href="\/deux-encres\.css">/g)).toHaveLength(1);
  // Avec de vrais bars : leur nombre sous l’affiche ; un match sans bar ne le répète pas (la page le dit une fois).
  const avecBars = lignesDe(pageDe(scenario, '/matchs/competition/ligue-1/')).filter((l) => l.affiche);
  expect(avecBars.map((l) => lu(l.html)).some((t) => /\d+ bars?$/.test(t))).toBe(true);
  for (const l of avecBars) expect(lu(l.html)).not.toContain('Pas encore de bar');
});

// Le samedi 17 octobre à 19:00, la journée est entamée : un match joué la veille, un commencé à 17:15, sept à venir. Le mur garde ce qu’il
// en reste, et ne va pas chercher un match de la semaine d’après.
test('au milieu d’une journée, le mur s’arrête au week-end ; ce qui se joue est au-dessus, ce qui est joué n’y est plus', async () => {
  const samedi = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: Date.parse('2026-10-17T17:00:00Z'), racine, contenu: chargerLeContenu(racine) });
  const page = pageDe(samedi, '/matchs/competition/ligue-1/');
  const lAvantVeille = lignesDe(pageDe(capture, '/matchs/competition/ligue-1/')).filter((l) => l.affiche).map((l) => l.nom);
  expect(lAvantVeille.slice(0, 2)).toEqual(['Le Mans – Toulouse', 'Strasbourg – PSG']);
  const jours = [...chapitre(page, 'titre-matchs').matchAll(/<h3 class="regarder-jour date">([\s\S]*?)<\/h3>/g)].map((m) => lu(m[1]));
  expect(jours).toEqual(['Samedi 17 octobre', 'Dimanche 18 octobre']);
  expect(lignesDe(page).filter((l) => l.affiche).map((l) => l.nom)).toEqual(lAvantVeille.slice(2));
  const commences = chapitre(page, 'titre-commence');
  expect(lu(commences)).toBe('Déjà commencé Samedi 17 octobre 17:15 Strasbourg – PSG Commencé à 17:15');
  expect(commences.match(/belle--eclipse/g)).toHaveLength(1);
  expect(lu(chapitre(page, 'titre-matchs'))).not.toContain('Commencé');
  expect(corps(page)).not.toContain('Le Mans – Toulouse');
});

// La grille de la table (club.css, .etal), remplie comme le navigateur la remplit : l’affiche, le temps qui reste, puis chaque disque. Rien
// ne se recouvre, rien ne sort. Rend le nombre de places prises.
const remplirLaTable = (n, reste) => {
  const ou = `${n} clubs${reste ? ', avec le temps qui reste' : ''}`;
  const { c, l, h, k, disques, rangs, premier, depart } = rangerLesClubs(n, { reste });
  const prises = new Set();
  const libre = (x, y) => !prises.has(`${x},${y}`) && !prises.has(`${x + 1},${y}`);
  const poser = (x, y, large, quoi) => {
    expect(x >= 1 && x + large - 1 <= 2 * c && y >= 1 && y <= rangs, `${ou} : ${quoi} hors de la table (${x}, ${y})`).toBe(true);
    for (let i = x; i < x + large; i += 1) { expect(prises.has(`${i},${y}`), `${ou} : ${quoi} sur un autre (${i}, ${y})`).toBe(false); prises.add(`${i},${y}`); }
  };
  for (let y = rangs - h + 1; y <= rangs; y += 1) poser(c - l + 1, y, 2 * l, 'l’affiche');
  if (k) for (const y of rangs > h ? [rangs - h, rangs - h + 1] : [1]) poser(c + l + 1, y, 2 * k, 'le temps qui reste');
  const aCote = reste && n > 4 ? 0 : 2;
  if (aCote) { poser(c - l - 1, rangs - 1, 2, 'le premier club du match'); poser(c + l + 1, rangs - 1, 2, 'le second club du match'); }
  let [x, y] = [1, 1];
  for (let i = 0; i < disques - aCote; i += 1) {
    const colonne = i === 0 && depart > 1 ? depart : i === premier && premier > 0 ? 1 : null;
    if (colonne) { if (colonne < x) y += 1; x = colonne; while (!libre(x, y)) y += 1; }
    else while (x + 1 > 2 * c || !libre(x, y)) { x += 1; if (x + 1 > 2 * c) [x, y] = [1, y + 1]; }
    poser(x, y, 2, `le disque ${i + 1}`);
  }
  return { c, rangs, premier, pleine: prises.size === 2 * c * rangs };
};
test('la table d’une compétition : l’affiche au milieu, le temps qui reste sur son coin, aucun disque caché, de deux à quarante clubs', () => {
  for (let n = 2; n <= 40; n += 1) for (const reste of [false, true]) remplirLaTable(n, reste);
  // Les dix-huit clubs de la Ligue 1 font une couronne pleine, avec ou sans le temps qui reste : quatre rangs, aucune place vide.
  expect(remplirLaTable(18, true)).toEqual({ c: 6, rangs: 4, premier: 5, pleine: true });
  expect(remplirLaTable(18, false)).toEqual({ c: 6, rangs: 4, premier: 6, pleine: true });

  const page = pageDe(capture, '/matchs/competition/ligue-1/');
  const table = page.contenu.match(/<ul class="etal__clubs"[\s\S]*?<\/ul>/)[0];
  const jetons = [...table.matchAll(/<li(?: class="([^"]*)")?><a class="jeton" href="\/matchs\/club\/([a-z0-9-]+)\/">([\s\S]*?)<\/a><\/li>/g)].map((m) => m[2]);
  expect(jetons).toHaveLength(table.match(/<li\b/g).length);
  expect(new Set(jetons).size).toBe(jetons.length);
  // Le prochain match est sur l’affiche, le temps qui reste sur son coin (le même sous-bock que sur la page d’un club), et plus de ligne grise.
  const [premierMatch] = lignesDe(page);
  expect(nomDuMatch(page.contenu.match(/<div class="etal__envoi[\s\S]*?<\/div>/)[0])).toBe(premierMatch.nom);
  expect(page.contenu).toMatch(/<\/ul>\n<div class="etal__envoi[\s\S]*?<\/div>\n<div class="decompte reste objet etal__reste" data-decompte="2026-10-16T20:45:00\+02:00"><span class="visuellement-cache"><\/span><span class="galet voyage" aria-hidden="true">/);
  expect(page.contenu).not.toContain('<p class="decompte"');
  // Chaque autre club a son disque ; les deux du match sont sur l’affiche, et avec tous les autres au bas de la page.
  const tous = [...chapitre(page, 'titre-clubs').matchAll(/href="\/matchs\/club\/([a-z0-9-]+)\/"/g)].map((m) => m[1]);
  expect(tous).toHaveLength(18);
  expect([...jetons].sort()).toEqual(tous.filter((cle) => !['le-mans', 'toulouse'].includes(cle)).sort());
  // Sans rien à compter (une heure pas encore confirmée), pas de sous-bock : les deux clubs du match sont contre l’affiche.
  const matchs = capture.donnees.matchs.filter((m) => m.competition === 'Ligue 1' && m.debut > MAINTENANT_DE_LA_CAPTURE).sort((a, b) => a.debut - b.debut);
  const sans = etalDeLaCompetition(matchs, matchs[0], { titre: 'Les clubs', adresse: () => null });
  expect([...sans.matchAll(/<li(?: class="([^"]*)")?>/g)].map((m) => m[1] ?? '').slice(0, 2)).toEqual(['etal__a', 'etal__b']);
  expect(sans.match(/<li\b/g)).toHaveLength(18);
  expect(sans).not.toMatch(/etal--reste|data-decompte/);
});

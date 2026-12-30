// La page d’une compétition répond à ce qu’on tape, le jour où on le tape, dans les deux langues (generateur/competition.mjs) : « matchs
// premier league ce week-end » un lundi, « premier league matches this weekend », un soir de match, un dimanche soir. Sur les vrais matchs du
// 19 décembre 2026 au 31 janvier 2027 (tests/donnees/semaine-reelle.json), aucun bar publié, comme aujourd’hui :
// - tout le week-end se lit au premier écran d’un téléphone, en mots, sans défiler : le jour, l’heure de Paris et les deux clubs ;
// - le titre, le h1 et la description ont les mots qu’on tape et les dates, ne promettent aucun bar, et restent vrais toute la semaine ;
// - chaque nombre écrit est celui des matchs entre les deux dates écrites à côté : relu dans la page, compté dans les données ;
// - la page en français et la page en anglais sont jumelles (hreflang), et disent les mêmes matchs aux mêmes heures ;
// - une coupe d’Europe dont l’appli n’a que les matchs des clubs français ne se donne pas pour toute la soirée ;
// - « Où les regarder ? » aide sans inventer un bar : la question à poser avec un vrai match, cinq matchs à la même minute, le jour férié ;
// - texte à 200 % : rien ne sort de l’écran.
import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { empreinteDeLaPage } from '../generateur/etat.mjs';
import { heureDeParis, jourDeParis } from '../generateur/heure.mjs';
import { finDuMatch } from '../generateur/scene.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { lireLaSource } from '../generateur/sources.mjs';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple, contenuDuScenario } from './outils/site-genere.mjs';

// Le champ d’une liste qui dit qu’une heure n’est pas encore sûre : écrit en deux morceaux (tests/documents-publics.spec.mjs).
const HEURE = ['kickoff', 'Status'].join('');
const VRAIS_MATCHS = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
const paris = (quand) => Date.parse(`${quand.replace(' ', 'T')}:00+01:00`);
const LUNDI = '2026-12-28 14:10';
const FR = '/matchs/competition/premier-league/';
const EN = '/en/premier-league/';
const enFrancais = (cle) => `/matchs/competition/${cle}/`;
const HEURE_EN_ANGLAIS = 'All times are Paris time. In the UK it’s one hour earlier.';
// Un morceau de page, tel qu’il se lit : sans ses balises, ni l’espace qu’elles laissent devant une virgule ou un point.
const lu = (html) => texteVisible(`<body>${html}`).replace(/\u00A0/g, ' ').replace(/ (?=[,.])/g, '').replace(/(\d) er\b/g, '$1er');
const sites = new Map();
// Le même site avec d’autres listes (un match reporté, une heure pas encore fixée, un bar publié) : change(matchs, listes) les retouche.
const siteAvec = async (quand, change, plus = {}) => {
  const brut = structuredClone(await lireLaSource(VRAIS_MATCHS));
  change(brut.matches, brut);
  return construireEnMemoire({ brut, maintenant: paris(quand), racine, contenu: chargerLeContenu(racine), ...plus });
};
// Les vingt clubs de Premier League de ces listes : [[nom, club]].
const clubsDeLaPremierLeague = (matchs) => [...new Map(matchs.filter((m) => m.league === 'Premier League').flatMap((m) => [[m.homeTeam, m.homeClub], [m.awayTeam, m.awayClub]])).entries()];
// Dix matchs de Coupe d’Angleterre, vingt clubs de Premier League ; un onzième, sans aucun d’eux, n’y est pas.
const deLaCoupe = (matchs) => {
  const clubs = clubsDeLaPremierLeague(matchs);
  const modele = matchs.find((m) => m.league === 'Premier League');
  const un = ([homeTeam, homeClub], [awayTeam, awayClub], i) => ({ ...modele, id: `coupe-${i}`, externalId: `coupe-${i}`, league: 'Coupe d’Angleterre', startAt: `2027-01-0${i % 3 ? 9 : 8}T${15 + (i % 5)}:00:00.000Z`, homeTeam, homeClub, awayTeam, awayClub, title: `${homeTeam} – ${awayTeam}` });
  for (let i = 0; i < 10; i += 1) matchs.push(un(clubs[2 * i], clubs[2 * i + 1], i));
  matchs.push(un(['Barrow AFC', null], ['Mansfield Town FC', null], 10));
};
// Les 16es de finale de la Coupe de France des 8, 9 et 10 janvier 2027, tels que l’appli les a (dix sur seize) ; plus : ceux qui lui manquent.
const SEIZIEMES = [
  ['08T20:00', 'US Marseille Endoume', 'Olympique Lyonnais'], ['09T17:00', 'RC Lens', 'AJ Auxerre'], ['09T17:00', 'LOSC Lille', 'ESTAC Troyes'], ['09T17:00', 'Stade Brestois 29', 'Stade Rennais FC'],
  ['09T17:00', 'Racing Besançon', 'AS Saint-Étienne'], ['09T20:00', 'US Concarneau', 'Paris Saint-Germain'], ['10T14:00', 'Aviron Bayonnais FC', 'OGC Nice'], ['10T14:00', 'FC Chambly Oise', 'AS Monaco'],
  ['10T14:00', 'CO Les Ulis', 'FC Lorient'], ['10T20:10', 'ES Thaon', 'Olympique de Marseille'],
];
const LES_SIX_AUTRES = [
  ['08T19:45', 'Nîmes Olympique', 'Montpellier HSC'], ['09T14:00', 'RC Strasbourg Alsace', 'Le Havre AC'], ['09T14:00', 'Clermont Foot 63', 'Le Mans FC'], ['09T14:00', 'Les Genêts d’Anglet', 'FC Annecy'],
  ['09T17:00', 'Stade de Reims', 'FC Versailles 78'], ['10T14:00', 'Saint-Pryvé Saint-Hilaire FC', 'FC Sochaux-Montbéliard'],
];
const COUPE = '/matchs/competition/coupe-de-france/';
const lesSeiziemes = (plus = []) => (matchs) => {
  const clubs = new Map(matchs.flatMap((m) => [[m.homeTeam, m.homeClub], [m.awayTeam, m.awayClub]]));
  const modele = matchs.find((m) => m.league === 'Ligue 1');
  for (const [i, [quand, homeTeam, awayTeam]] of [...SEIZIEMES, ...plus].entries()) matchs.push({ ...modele, id: `cdf-${i}`, externalId: `cdf-${i}`, league: 'Coupe de France', startAt: `2027-01-${quand}:00.000Z`, homeTeam, awayTeam, homeClub: clubs.get(homeTeam) ?? null, awayClub: clubs.get(awayTeam) ?? null });
};
const siteDu = (quand) => {
  if (!sites.has(quand)) sites.set(quand, construireEnMemoire({ source: VRAIS_MATCHS, maintenant: paris(quand), racine, contenu: chargerLeContenu(racine) }));
  return sites.get(quand);
};
const pageDu = async (quand, chemin) => {
  const page = (await siteDu(quand)).pages.find((p) => p.chemin === chemin);
  expect(page, `${chemin}, ${quand}`).toBeTruthy();
  return page;
};
const h1De = (p) => lu(p.contenu.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]);
const chapitre = (p, id) => p.contenu.match(new RegExp(`<section class="chap[^"]*" aria-labelledby="${id}">[\\s\\S]*?</section>`))?.[0] ?? '';
const chapitres = (p) => [...p.contenu.matchAll(/<h2 id="([^"]+)">([^<]*)<\/h2>/g)].map((m) => [m[1], m[2].replace(/\u00A0/g, ' ')]);
const programme = (p) => p.contenu.match(/<div class="programme">\n([\s\S]*?)\n<\/div>\n/)?.[1] ?? '';
// Le premier écran, de haut en bas, tel qu’il se lit : une phrase par rangée, les dates au-dessus de leur tableau, une ligne par match (« ven. 1er
// 21:00 Leeds – Everton »).
const LIGNE = /<tr>([\s\S]*?)<\/tr>|<(p|div) class="horaires__dates"[^>]*>([\s\S]*?)<\/\2>|<div class="horaires__question[^>]*>([\s\S]*?)<\/div>/g;
const ecran = (p) => [...programme(p).matchAll(LIGNE)].flatMap(([, ligne, , dates, question]) => {
  if (dates) return [lu(dates)];
  if (question) return [...question.matchAll(/<span class="rangee">([\s\S]*?)<\/span>(?= <span class="rangee">|$)/g)].map(([, x]) => lu(x));
  return ligne.includes('scope="col"') ? [] : [lu(ligne.replace(/<span class="visuellement-cache">[^<]*<\/span>/g, ''))];
});
const phrasesDe = (p) => ecran(p).filter((x) => !/^(?:\p{L}{3}\.? \d+(?:er)? )?(?:\d{1,2}:\d\d|à confirmer|to be confirmed)/u.test(x));
const datesDe = (p) => lu([...programme(p).matchAll(/<p class="horaires__dates">([\s\S]*?)<\/p>/g)].at(-1)[1]);
const messageDe = (p) => decodeURIComponent(p.contenu.match(/https:\/\/wa\.me\/\?text=([^"]+)"/)[1]).replace(/\u00A0/g, ' ');
// Chaque match du programme, à l’heure de Paris : « 2027-01-01T21:00 Leeds Everton ».
const lignes = (p) => [...programme(p).matchAll(/<time datetime="(\d{4}-\d\d-\d\dT\d\d:\d\d)[^"]*">[^<]*(?:<small>[^<]*<\/small>)?<\/time><\/td><td>([^<]*)<\/td>/g)].map(([, quand, match]) => `${quand} ${match.replace(/ (?:–|v) /, ' ')}`);

const heureEcrite = (m) => `${jourDeParis(m.debut)}T${heureDeParis(m.debut)}`;

// À la même minute, les clubs les plus suivis d’abord.
const LE_WEEK_END = [
  '2027-01-01T21:00 Leeds Everton', '2027-01-02T13:30 Brighton Man United', '2027-01-02T16:00 Liverpool Coventry', '2027-01-02T16:00 Arsenal Ipswich',
  '2027-01-02T16:00 Brentford Crystal Palace', '2027-01-02T16:00 Nottingham Forest Fulham', '2027-01-02T16:00 Sunderland Hull City', '2027-01-02T18:30 Bournemouth Aston Villa',
  '2027-01-03T15:00 Chelsea Newcastle', '2027-01-03T17:30 Man City Tottenham',
];

test.describe('un lundi, « ce week-end »', () => {
  test('en français : les mots qu’on tape, les dates, les dix matchs du week-end qui vient, et que chaque club joue aussi d’ici là', async () => {
    const p = await pageDu(LUNDI, FR);
    expect([p.titre, h1De(p), p.indexable]).toEqual(['Matchs de Premier League ce week-end : programme et horaires', 'Premier League ce week-end', true]);
    expect(p.description).toBe('Mardi 29 et mercredi 30 décembre, puis du vendredi 1er au dimanche 3 janvier : 20 matchs de Premier League, jour par jour, à l’heure de Paris.');
    expect(lignes(p)).toEqual(LE_WEEK_END);
    // Les dates, puis, avant la première ligne, ce qu’un fan de Leeds doit savoir : son prochain match n’est pas celui de vendredi. Une ligne par match,
    // chacune avec son heure ; la question du soir ferme la marche.
    expect(ecran(p)).toEqual([
      'Du vendredi 1er au dimanche 3 janvier : 10 matchs, heure de Paris, à jour au 28 décembre', 'Chaque club joue aussi mardi ou mercredi.',
      'ven. 1er 21:00 Leeds – Everton', 'sam. 2 13:30 Brighton – Man United', '16:00 Liverpool – Coventry', '16:00 Arsenal – Ipswich', '16:00 Brentford – Crystal Palace',
      '16:00 Nottingham Forest – Fulham', '16:00 Sunderland – Hull City', '18:30 Bournemouth – Aston Villa', 'dim. 3 15:00 Chelsea – Newcastle', '17:30 Man City – Tottenham',
      'Un match de Premier League ce soir ?', 'Rien au programme.',
    ]);
    expect(programme(p)).toContain('<a href="#titre-avant">Chaque club joue aussi mardi ou mercredi.</a>');
    // Ce qui n’est vrai que ces jours-ci reste hors de l’extrait d’un moteur ; les dates et les heures y sont.
    const extrait = lu(programme(p).replace(/<(span|div)[^>]* data-nosnippet>[\s\S]*?<\/\1>/g, ''));
    expect(extrait).toContain('Du vendredi 1er au dimanche 3 janvier : 10 matchs, heure de Paris');
    expect(extrait).not.toMatch(/ce soir|Rien au programme|Chaque club|à jour|mardi/);
    // À la bande : tout le week-end, et la page.
    const message = messageDe(p);
    expect(message).toMatch(/^Premier League, du vendredi 1er au dimanche 3 janvier, heure de Paris :\nven\. 1er, 21:00 Leeds – Everton\nsam\. 2, 13:30 Brighton – Man United\n/);
    expect(message.split('\n')).toHaveLength(12);
    expect(message).toMatch(/\nOn regarde lequel \? https:\/\/baromatch\.fr\/matchs\/competition\/premier-league\/$/);
    expect(p.contenu).toContain('>Envoyer le programme sur WhatsApp</a>');
  });

  test('en anglais : la jumelle, les mêmes matchs aux mêmes heures, dans les mots qu’on tape là-bas', async () => {
    const [fr, en] = [await pageDu(LUNDI, FR), await pageDu(LUNDI, EN)];
    expect([en.titre, h1De(en), en.indexable]).toEqual(['Premier League matches this weekend: kick-off times in Paris', 'Premier League this weekend', true]);
    expect(en.description).toBe('Tuesday 29 and Wednesday 30 December, then from Friday 1 to Sunday 3 January: 20 Premier League fixtures, day by day, in Paris time (UK + 1 hour).');
    expect(lignes(en)).toEqual(lignes(fr));
    expect(phrasesDe(en)).toEqual(['From Friday 1 to Sunday 3 January: 10 matches, Paris time, one hour ahead of the UK', 'Every club also plays on Tuesday or Wednesday.', 'Any Premier League matches tonight? Nothing on.']);
    // Chacune annonce l’autre aux moteurs, et mène à elle.
    for (const p of [fr, en]) {
      expect([...p.contenu.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="https:\/\/baromatch\.fr([^"]+)">/g)].map((m) => [m[1], m[2]]), p.chemin).toEqual([['fr', FR], ['en', EN], ['x-default', FR]]);
    }
    expect(fr.contenu).toContain(`<p class="regarder-langue"><a href="${EN}" hreflang="en" lang="en">English</a></p>`);
    expect(en.contenu).toContain(`<p class="regarder-langue"><a href="${FR}" hreflang="fr" lang="fr">Français</a></p>`);
    // L’heure du Royaume-Uni, en une phrase.
    expect(lu(chapitre(en, 'titre-matchs'))).toContain('Paris is one hour ahead of the UK, all year: a 3 pm kick-off in England is 4 pm here.');
    // « Manchester United », en toutes lettres une fois : c’est ce qu’on tape ; et son prochain match, contre qui, où, quand.
    expect(lu(chapitre(en, 'titre-clubs'))).toMatch(/Manchester City at Everton Tue 29 Dec 9:15 pm Manchester United v Sunderland Wed 30 Dec 8:30 pm/);
    expect(chapitres(en).map(([, titre]) => titre)).toContain('Fixtures to 31 January 2027');
  });

  // « Paris time: 9 pm here is 8 pm in the UK » se lisait à l’envers : de faux lecteurs ajoutaient une heure à celle du match, et arrivaient en retard.
  test('en anglais : l’heure de Paris se dit sans exemple en chiffres, qu’on prendrait pour un calcul à faire', async () => {
    for (const quand of [LUNDI, '2026-12-29 18:00']) {
      const textes = new Map((await siteDu(quand)).pages.filter((p) => p.chemin.startsWith('/en/')).map((p) => [p.chemin, texteVisible(p.contenu)]));
      expect(textes.get(EN), quand).toMatch(/Paris time/);
      for (const [chemin, texte] of textes) expect(texte, `${quand} ${chemin}`).not.toMatch(/\d [ap]m (?:here )?is \d/);
    }
  });

  test('sans aucun bar, ni le titre, ni le h1, ni la description n’en promettent un ; le premier écran mène à l’aide, et la page le dit une fois', async () => {
    // En anglais, l’aide a sa page : dans un pub de Paris (coin-en-page.mjs).
    for (const [chemin, aide, dit, la] of [[FR, 'Comment trouver un bar pour ces matchs', 'Pas encore de bar sur Baromatch', '#titre-ou'], [EN, 'How to find a pub or bar showing them', 'No Paris bar on Baromatch yet', '/en/premier-league/pubs-in-paris/']]) {
      const p = await pageDu(LUNDI, chemin);
      expect(`${p.titre} ${h1De(p)} ${p.description}`, chemin).not.toMatch(/(?<!\p{L})(?:bars?|pubs?|où|where)(?!\p{L})/iu);
      expect(p.contenu.match(/<section class="scene [\s\S]*?<\/section>/)[0], chemin).toContain(`<p class="scene__fait"><a href="${la}">${aide}</a></p>`);
      expect(chapitre(p, 'titre-ou'), chemin).not.toBe('');
      expect(chapitres(p).filter(([, titre]) => titre === dit), chemin).toHaveLength(1);
    }
  });

  test('la feuille, dans l’ordre des jours : ce qui se joue avant le week-end, le week-end en affiches, où les regarder, le calendrier et les clubs', async () => {
    const p = await pageDu(LUNDI, FR);
    expect(chapitres(p)).toEqual([
      ['titre-avant', 'Avant le week-end'], ['titre-matchs', 'Le week-end de Premier League, jour par jour'], ['titre-ou', 'Où les regarder à Paris ?'],
      ['titre-premiers', 'Pas encore de bar sur Baromatch'], ['titre-jours', 'Le calendrier jusqu’au 31 janvier 2027'], ['titre-clubs', 'Les clubs de la Premier League et leur prochain match'],
    ]);
    expect(chapitre(p, 'titre-matchs').match(/<li>/g)).toHaveLength(10);
    expect(chapitre(p, 'titre-avant').match(/<li>/g)).toHaveLength(10);
    // Le calendrier compte ses matchs, ni plus ni moins.
    const calendrier = chapitre(p, 'titre-jours');
    expect(Number(lu(calendrier).match(/(\d+) matchs, heure de Paris\./)[1])).toBe(calendrier.match(/<li>/g).length);
    // Vingt clubs, chacun avec son prochain match : contre qui, chez qui, le jour et l’heure. Sans l’adversaire, il fallait remonter cinq écrans.
    expect(chapitre(p, 'titre-clubs').match(/<small>(?:chez|reçoit) [^<]+<\/small> <small><time datetime="2026-12-(?:29|30)T(?:20:30|21:15):00\+01:00">m(?:ar|er)\.\u00A0(?:29|30)\u00A0déc\. (?:20:30|21:15)<\/time><\/small>/g)).toHaveLength(20);
    expect(lu(chapitre(p, 'titre-clubs'))).toMatch(/Arsenal chez Fulham mer\. 30 déc\. 20:30 .*Fulham reçoit Arsenal mer\. 30 déc\. 20:30 /);
    // Un club français ou d’ailleurs garde son article : « chez l’Inter », « reçoit le PSG ».
    expect(lu(chapitre(await pageDu(LUNDI, enFrancais('ligue-1')), 'titre-clubs'))).toMatch(/Lens reçoit le PSG dim\. .*OL chez Le Mans dim\. .*PSG chez Lens dim\. /);
    // Les données structurées : les vingt matchs que la page montre en grand, dans l’ordre des jours.
    const [liste] = [...p.contenu.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => { const x = JSON.parse(m[1]); return x['@graph'] ?? [x]; }).filter((x) => x['@type'] === 'ItemList');
    expect([liste.name, liste.numberOfItems, liste.itemListElement[0].name, liste.itemListElement.at(-1).name]).toEqual(['Les prochains matchs de la Premier League', 20, 'Tottenham – Brighton', 'Man City – Tottenham']);
  });
});

test('deux compétitions ne se répètent pas : même de la plus courte des deux pages, moins de 60 % se lit aussi sur l’autre', async () => {
  const { pages } = await siteDu(LUNDI);
  // Par suites de cinq mots, ce que la page dit de sa compétition : sans la liste d’attente ni l’état de l’appli, les mêmes partout. Le test d’à
  // côté (suivre.spec.mjs) compte sur les deux pages ensemble : une page courte, toute dans une longue, y passait (la Ligue Europa, à 65 % dans la
  // Ligue des champions).
  const suites = (p) => {
    const dit = p.contenu.split('<main')[1].split('</main>')[0].replace(/<section class="chap regarder-section (?:regarder-premiers|regarder-attente)[\s\S]*?<\/form>[\s\S]*?<\/section>|<p class="scene__(?:phrase|etat)">[\s\S]*?<\/p>/g, ' ');
    expect(dit, `${p.chemin} : la liste d’attente est retirée`).not.toContain('<form');
    const mots = lu(`<main${dit}`).toLowerCase().split(/\s+/);
    return new Set(mots.slice(0, -4).map((_, i) => mots.slice(i, i + 5).join(' ')));
  };
  for (const type of ['competition', 'guide-en']) {
    const ouvertes = pages.filter((p) => p.type === type && p.indexable).map((p) => [p.chemin, suites(p)]);
    expect(ouvertes.length, type).toBeGreaterThanOrEqual(2);
    ouvertes.forEach(([a, A], i) => ouvertes.slice(i + 1).forEach(([b, B]) => {
      expect([...A].filter((x) => B.has(x)).length / Math.min(A.size, B.size), `${a} et ${b}`).toBeLessThan(0.6);
    }));
  }
});

test.describe('ce que la page dit est ce qu’il y a', () => {
  const MOIS = { janvier: 0, décembre: 11, January: 0, December: 11 };
  // Les dates d’une phrase, dans l’ordre : « du vendredi 1er au dimanche 3 janvier » → 2027-01-01, 2027-01-03.
  const joursDe = (phrase) => {
    const trouves = [...phrase.matchAll(/(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) (\d{1,2})(?:er)?(?: (janvier|décembre|January|December))?/gi)].map(([, jour, mois]) => ({ jour, mois }));
    trouves.forEach((d, i) => { d.mois ??= trouves.slice(i).find((x) => x.mois).mois; });
    return trouves.map(({ jour, mois }) => new Date(Date.UTC(MOIS[mois] ? 2026 : 2027, MOIS[mois], Number(jour), 12)).toISOString().slice(0, 10));
  };
  const NOMS = { [FR]: 'Premier League', [EN]: 'Premier League', [enFrancais('ligue-1')]: 'Ligue 1', [enFrancais('liga')]: 'LaLiga', [enFrancais('serie-a')]: 'Serie A', [enFrancais('bundesliga')]: 'Bundesliga', [enFrancais('ligue-des-champions')]: 'Ligue des champions', '/en/champions-league/': 'Ligue des champions', [enFrancais('ligue-europa')]: 'Ligue Europa' };
  // Un lundi, un soir de match en semaine, un samedi à la mi-journée et à 17 h, un dimanche où il reste un match et une journée le mardi, le même
  // soir, le lundi d’après, un week-end de coupe, un soir d’Europe à moitié joué, et celui des dix-huit matchs.
  for (const quand of [LUNDI, '2026-12-29 18:00', '2027-01-02 12:00', '2027-01-02 17:00', '2027-01-03 16:17', '2027-01-03 20:30', '2027-01-04 09:00', '2027-01-08 12:00', '2027-01-20 20:00', '2027-01-27 18:00']) {
    test(`${quand} : chaque nombre écrit est celui des matchs entre les deux dates écrites, dans la description, à l’écran et dans le message`, async () => {
      const { donnees } = await siteDu(quand);
      const [aujourdhui, demain] = [0, 1].map((n) => jourDeParis(paris(quand) + n * 86_400_000));
      const compter = (nom, [debut, fin], voulu = () => true) => donnees.matchs.filter((m) => m.competition === nom && !m.statut && jourDeParis(m.debut) >= debut && jourDeParis(m.debut) <= fin && voulu(m)).length;
      const aVenir = (m) => m.debut > paris(quand);
      let pages = 0;
      for (const [chemin, nom] of Object.entries(NOMS)) {
        const p = await pageDu(quand, chemin);
        if (!programme(p)) continue;
        pages += 1;
        const bornes = (phrase) => { const jours = joursDe(phrase); return [jours[0], jours.at(-1)]; };
        // La description : la journée entière, matchs joués compris (« Mardi 29 et mercredi 30 décembre, puis du … : 20 matchs »).
        const [tete, suite] = p.description.split(/ ?: /);
        if (/^(?:Du |From |\p{Lu}\p{Ll}+ \d)/u.test(tete)) {
          const parties = tete.split(/, puis |, then /).map(bornes);
          expect(Number(suite.match(/\d+/)[0]), `${chemin} : ${p.description}`).toBe(parties.reduce((n, dates) => n + compter(nom, dates), 0));
        }
        // L’écran : ce qui reste entre ses deux dates, une ligne chacun (au-delà de treize, un jour sans match, « et 5 autres matchs ») ; son nombre, dit une fois (la réponse ou les dates), et « encore » seulement
        // quand un match de ces jours-là a commencé.
        const [phrases, dates] = [phrasesDe(p), datesDe(p).replace(/^(?:Pas de match|No )[^.]*\. (?:Reprise :|Next up:)/, '')];
        const reste = compter(nom, bornes(dates), aVenir);
        const montres = lignes(p).filter((l) => l.slice(0, 10) >= bornes(dates)[0] && l.slice(0, 10) <= bornes(dates)[1] && paris(l.slice(0, 16).replace('T', ' ')) > paris(quand)).length;
        const [, autres = 0] = lu(programme(p)).match(/(?:et|and) (\d+) (?:autres matchs|more matches)/) ?? [];
        expect([montres + Number(autres), autres === 0 || montres === 13], `${chemin} : ${dates}`).toEqual([reste, true]);
        const ecrit = dates.match(/(\d+) match/)?.[1];
        if (ecrit) expect([Number(ecrit), /encore|left/.test(dates)], `${chemin} : ${dates}`).toEqual([reste, compter(nom, bornes(dates)) > reste]);
        const dit = phrases.join(' ');
        const ceJour = [aujourdhui, aujourdhui];
        const [, encore, combien] = dit.match(/(?:Oui|Yes) ?: (encore )?(\d+) match/) ?? [];
        const viennent = compter(nom, ceJour, aVenir);
        if (combien) expect([Number(combien), Boolean(encore) || /matches left/.test(dit)], `${chemin} : ${dit}`).toEqual([viennent || compter(nom, ceJour, (m) => finDuMatch(m) > paris(quand)), compter(nom, ceJour) > Number(combien)]);
        else if (viennent > 1) expect(dit, `${chemin} : un soir de match, la page dit combien`).toMatch(/(?:Oui|Yes) ?: \d/);
        const [, finis] = dit.match(/(?:Déjà joués|Already played) ?: (\d+) match/) ?? [];
        if (finis) expect(Number(finis), `${chemin} : ${dit}`).toBe(compter(nom, ceJour, (m) => finDuMatch(m) <= paris(quand)));
        const [, enPlus] = dit.match(/(?:Demain|Tomorrow) ?: (\d+)/) ?? [];
        if (enPlus) expect(Number(enPlus), `${chemin} : ${dit}`).toBe(compter(nom, [demain, demain]));
        // Un match de plus entre aujourd’hui et la journée ne se tait jamais : « Demain », « Puis », « Avant le week-end », « Chaque club joue aussi ».
        if (compter(nom, [demain, bornes(dates)[0]], (m) => jourDeParis(m.debut) < bornes(dates)[0] && !lignes(p).includes(`${heureEcrite(m)} ${m.domicile.court} ${m.exterieur.court}`)) && !chemin.startsWith('/en/')) {
          expect(dit, chemin).toMatch(/Demain : |Puis |Avant (?:le week-end|ces matchs) : |Chaque club joue aussi |Le prochain : /);
        }
        // Le message : chaque match à venir entre ses deux dates, sur sa ligne (un seul match : sa ligne dit son jour).
        const [entete, ...envoyes] = messageDe(p).split('\n').slice(0, -1);
        expect(envoyes.length, `${chemin} : ${entete}`).toBe(joursDe(entete).length ? compter(nom, bornes(entete), aVenir) : 1);
        // Une rangée tient sur une ligne d’un petit téléphone ; la phrase de l’heure, plus longue, se mesure sur un écran de 320 px (« au premier écran »).
        expect(phrases.filter((x) => x.length > 47 && !joursDe(x).length && x !== HEURE_EN_ANGLAIS), chemin).toEqual([]);
      }
      expect(pages, 'presque toutes ont un programme').toBeGreaterThanOrEqual(6);
    });
  }
});

test.describe('« Où les regarder à Paris ? »', () => {
  const conseils = (p) => [...chapitre(p, 'titre-ou').matchAll(/<li><strong>([\s\S]*?)<\/strong> <span>([\s\S]*?)<\/span><\/li>/g)].map((m) => [lu(m[1]), lu(m[2])]);

  test('la question à poser, avec un vrai match ; puis, dans l’ordre des jours, le jour férié, le match de la journée et l’heure des cinq matchs', async () => {
    const p = await pageDu(LUNDI, FR);
    expect(conseils(p)).toEqual([
      ['Demande ton match, pas « le foot ».', '« Vous passez Man City – Tottenham, dimanche à 17:30, avec le son ? » À plusieurs, demande aussi une table.'],
      ['Le vendredi 1er janvier est férié.', 'Beaucoup de bars changent leurs horaires ce jour-là : appelle avant.'],
      ['Brighton – Man United, samedi à 13:30.', 'À cette heure-là, certains bars ne sont pas encore ouverts : demande.'],
      ['Samedi à 16:00, 5 matchs en même temps.', 'Un écran n’en montre qu’un, et le bar choisit : appelle avant de partir.'],
    ]);
    // « Samedi », « dimanche » : ces phrases ne valent que cette semaine, elles restent hors de l’extrait d’un moteur.
    expect(chapitre(p, 'titre-ou')).toMatch(/<div data-nosnippet>\n<ol class="etapes">[\s\S]*?<\/ol>\n<\/div>/);
    expect(lu(chapitre(p, 'titre-ou'))).toContain('puis appelle. Voici quoi demander, et à quoi faire attention.');
  });

  test('un match de ce soir : la question à poser est la sienne ; à plus de six jours, elle donne la date, jamais « vendredi » tout court', async () => {
    expect(conseils(await pageDu('2026-12-29 18:00', FR))[0][1]).toMatch(/^« Vous passez Everton – Man City, ce soir à 21:15, avec le son \? »/);
    for (const chemin of [FR, enFrancais('ligue-1')]) {
      const vendredi = conseils(await pageDu('2027-01-08 12:00', chemin)).flat().join(' ');
      expect(vendredi, chemin).toMatch(/(?:vendredi|samedi) \d+ janvier à \d\d:\d\d/i);
      expect(vendredi, `${chemin} : le lecteur est un vendredi`).not.toMatch(/(?:vendredi|samedi|dimanche|lundi) à \d/i);
    }
  });

  test('en anglais, la phrase à dire au comptoir reste en français, et la règle du samedi 15 h n’y est qu’un week-end qui a ces matchs', async () => {
    const en = await pageDu(LUNDI, EN);
    expect(chapitre(en, 'titre-ou')).toContain('In French: <q lang="fr">Vous passez Man City – Tottenham, dimanche à 17:30, avec le son\u00A0?</q>');
    // La règle du samedi 15 h, tout de suite après la phrase : c’est ce qu’un supporter anglais ne sait pas.
    expect(conseils(en).map(([titre]) => titre)).toEqual(['Ask for your match, not “the football”.', 'Here for the 3 pm kick-offs?', 'Friday 1 January is a public holiday in France.', 'Brighton v Man United, Saturday at 1:30 pm.', 'Saturday at 4:00 pm: 5 matches at once.']);
    const semaine = await pageDu('2027-01-04 09:00', EN);
    expect(conseils(semaine).map(([titre]) => titre)).not.toContain('Here for the 3 pm kick-offs?');
  });

  test('une soirée d’Europe : l’heure où elle finit, avec un vrai match, de ce soir s’il y en a ; aucune chaîne, et la page le dit', async () => {
    const p = await pageDu(LUNDI, enFrancais('ligue-des-champions'));
    expect(conseils(p).at(-1)).toEqual(['Lille – Slovan Bratislava, mardi 19 janvier à 21:00 : fin vers 23:00.', 'Demande jusqu’à quelle heure on y mange, et si le bar reste ouvert jusqu’au bout.']);
    // Un mardi où l’on joue à 20:30 et à 21:15 : l’heure de ce soir, pas celle du match de jeudi à 21:00.
    expect(conseils(await pageDu('2027-01-05 13:17', FR)).at(-1)[0]).toBe('Sunderland – Liverpool, ce soir à 21:15 : fin vers 23:15.');
    expect(lu(chapitre(p, 'titre-ou'))).toContain('Baromatch ne donne pas la chaîne : demande au bar, il la connaît.');
    expect(lu(chapitre(await pageDu(LUNDI, EN), 'titre-ou'))).toContain('Baromatch doesn’t give the TV channel. Ask the bar, they’ll know.');
  });

  test('sans conseil à donner, la page n’en annonce pas ; sans match, elle parle du match qu’on cherche', async () => {
    for (const [chemin, titre] of [[enFrancais('ligue-conference'), 'Où regarder le match à Paris ?'], ['/en/champions-league/', 'Where can you watch football in Paris?']]) {
      const p = await pageDu(chemin.startsWith('/en/') ? '2027-01-27 22:20' : LUNDI, chemin);
      expect(chapitres(p).find(([id]) => id === 'titre-ou')[1], chemin).toBe(titre);
      expect(conseils(p), chemin).toEqual([]);
      expect(lu(chapitre(p, 'titre-ou')), chemin).not.toMatch(/quoi demander|what to say/);
    }
  });
});

test.describe('d’autres jours', () => {
  test('un soir de match : le grand titre dit « ce soir », la réponse a son heure, demain suit ; les matchs du soir devant, puis le week-end, tous', async () => {
    const mardi = await pageDu('2026-12-29 18:00', FR);
    expect(h1De(mardi)).toBe('Premier League ce soir et ce week-end');
    expect(ecran(mardi).slice(0, 7)).toEqual([
      'Un match de Premier League ce soir ?', 'Oui : 3 matchs, dès 20:30. Demain : 7 matchs.',
      'mar. 29 20:30 Tottenham – Brighton', '20:30 Hull City – Leeds', '21:15 Everton – Man City',
      'Du vendredi 1er au dimanche 3 janvier : 10 matchs', 'ven. 1er 21:00 Leeds – Everton',
    ]);
    expect(lignes(mardi).slice(3)).toEqual(LE_WEEK_END);
    expect(programme(mardi)).toContain('<a href="#titre-avant">7\u00A0matchs</a>');
    expect(mardi.contenu.indexOf('id="titre-avant"')).toBeLessThan(mardi.contenu.indexOf('id="titre-matchs"'));
    expect(messageDe(mardi)).toMatch(/^Premier League, du mardi 29 décembre au dimanche 3 janvier, heure de Paris :\n/);
    expect(messageDe(mardi).split('\n').filter((l) => l.startsWith('mer. 30, '))).toHaveLength(7);
    // « Ce soir » n’est vrai que ce soir : hors de l’extrait d’un moteur, et la page garde l’empreinte et le titre de la veille.
    expect(mardi.contenu).toContain('<span data-nosnippet>ce soir et </span>ce week-end</span></h1>');
    expect([mardi.titre, mardi.description]).toEqual([(await pageDu(LUNDI, FR)).titre, (await pageDu(LUNDI, FR)).description]);
    const en = await pageDu('2026-12-29 18:00', EN);
    expect([h1De(en), phrasesDe(en)]).toEqual(['Premier League tonight and this weekend', [
      'Any Premier League matches tonight?', 'Yes: 3 matches from 8:30 pm. Tomorrow: 7 more.', HEURE_EN_ANGLAIS, 'From Friday 1 to Sunday 3 January: 10 matches',
    ]]);
  });

  test('ceux qui se jouent ont leur nom et leur heure, au-dessus de ceux qui viennent ; la réponse reste vraie une heure après', async () => {
    const [deux, trois] = [await pageDu('2026-12-29 20:45', FR), await pageDu('2026-12-29 21:30', FR)];
    expect(ecran(deux).slice(0, 9)).toEqual([
      'Un match de Premier League ce soir ?', 'Oui : Everton – Man City, à 21:15.', 'Demain : 7 matchs.',
      'Déjà commencés', 'mar. 29 20:30 Tottenham – Brighton', '20:30 Hull City – Leeds', 'À suivre', 'mar. 29 21:15 Everton – Man City', 'Du vendredi 1er au dimanche 3 janvier : 10 matchs',
    ]);
    // Tous ont commencé, à deux heures différentes : la page disait « Oui, depuis 20:30. », et rien d’autre.
    expect(ecran(trois).slice(0, 7)).toEqual([
      'Un match de Premier League ce soir ?', 'Oui : 3 matchs, dès 20:30. Demain : 7 matchs.',
      'Déjà commencés', 'mar. 29 20:30 Tottenham – Brighton', '20:30 Hull City – Leeds', '21:15 Everton – Man City', 'Du vendredi 1er au dimanche 3 janvier : 10 matchs',
    ]);
    expect(phrasesDe(await pageDu('2026-12-29 21:30', EN))).toEqual(expect.arrayContaining(['Yes: 3 matches from 8:30 pm. Tomorrow: 7 more.', 'Already kicked off']));
    // Un seul match avant la journée, un autre soir que celui-ci : « le prochain » serait faux, quatre matchs se jouent avant lui.
    expect(phrasesDe(await pageDu('2027-01-13 12:00', enFrancais('bundesliga'))).slice(0, 3)).toEqual(['Un match de Bundesliga ce soir ?', 'Oui : 4 matchs, dès 18:30.', 'Puis jeudi à 20:30, Schalke 04 – Werder Brême.']);
  });

  test('un samedi à 17 h : les cinq qui se jouent, celui de 13:30 qui est joué, les trois qui restent, puis la semaine ; le titre n’a pas bougé depuis lundi', async () => {
    const [vendredi, samedi] = [await pageDu('2027-01-01 12:00', FR), await pageDu('2027-01-02 17:00', FR)];
    expect(ecran(samedi)).toEqual([
      'Un match de Premier League ce soir ?', 'Oui : Bournemouth – Aston Villa, à 18:30.', 'Déjà joué : Brighton – Man United.',
      'Déjà commencés', 'sam. 2 16:00 Liverpool – Coventry', '16:00 Arsenal – Ipswich', '16:00 Brentford – Crystal Palace', '16:00 Nottingham Forest – Fulham', '16:00 Sunderland – Hull City',
      'Samedi 2 et dimanche 3 janvier : encore 3 matchs', 'sam. 2 18:30 Bournemouth – Aston Villa', 'dim. 3 15:00 Chelsea – Newcastle', '17:30 Man City – Tottenham',
      'Puis 10 matchs de mardi à jeudi.',
    ]);
    expect(programme(samedi)).toContain('Puis <a href="#titre-jours">10\u00A0matchs de mardi à jeudi</a>.');
    // « Encore 3 matchs » n’est vrai que jusqu’au prochain coup d’envoi : hors de l’extrait d’un moteur.
    expect(programme(samedi)).toContain('<span data-nosnippet>encore 3\u00A0matchs</span>');
    expect(samedi.description).toBe('Du vendredi 1er au dimanche 3 janvier : les 10 matchs de Premier League, à l’heure de Paris. Premier coup d’envoi : Leeds – Everton, vendredi à 21:00.');
    expect([samedi.titre, h1De(samedi), samedi.description]).toEqual([vendredi.titre, h1De(vendredi), vendredi.description]);
    expect(phrasesDe(await pageDu('2027-01-02 17:00', EN))).toEqual([
      'Any Premier League matches tonight?', 'Yes: Bournemouth v Aston Villa, 6:30 pm.', 'Already played: Brighton v Man United.', HEURE_EN_ANGLAIS,
      'Already kicked off', 'Saturday 2 and Sunday 3 January: 3 matches left', 'Then 10 matches, Tuesday to Thursday.',
    ]);
    // En anglais, la liste a tous ses matchs : elle n’en doute jamais, un jour de match non plus.
    for (const quand of [LUNDI, '2027-01-02 17:00']) expect((await pageDu(quand, EN)).contenu, quand).not.toContain('it may not have every');
  });

  test('un dimanche avant une journée en semaine : le dernier match devant, la journée d’après entière ; le soir, « les prochains matchs » ; le lundi, « cette semaine »', async () => {
    const dimanche = await pageDu('2027-01-03 16:17', FR);
    expect(h1De(dimanche)).toBe('Premier League ce week-end');
    expect(ecran(dimanche).slice(0, 6)).toEqual([
      'Un match de Premier League ce soir ?', 'Oui : Man City – Tottenham, à 17:30.', 'Déjà commencé : Chelsea – Newcastle, à 15:00.',
      'dim. 3 17:30 Man City – Tottenham', 'Du mardi 5 au jeudi 7 janvier : 10 matchs', 'mar. 5 20:30 Arsenal – Brentford',
    ]);
    expect(programme(dimanche)).toContain('<a href="#titre-commence">Chelsea – Newcastle</a>');
    expect(lignes(dimanche)).toHaveLength(11);
    expect(chapitres(dimanche).slice(0, 3)).toEqual([['titre-commence', 'Déjà commencé'], ['titre-avant', 'Aujourd’hui'], ['titre-matchs', 'La prochaine journée de Premier League']].map(([id, titre]) => [id, id === 'titre-avant' ? 'Ce soir' : titre]));
    // La Serie A, le même soir : un match, puis dix.
    expect(datesDe(await pageDu('2027-01-03 20:30', enFrancais('serie-a')))).toBe('Du mardi 5 au jeudi 7 janvier : 10 matchs');
    // Tout est joué. Le <title>, qu’un moteur garde, reste au week-end jusqu’à minuit : « ce week-end » est encore lui ; le grand titre suit l’écran, déjà à
    // la suite. À minuit, la semaine qui vient, partout à la fois.
    const [soir, lundi] = [await pageDu('2027-01-03 20:30', FR), await pageDu('2027-01-04 00:05', FR)];
    expect([soir.titre, soir.description, h1De(soir), phrasesDe(soir).slice(0, 2)]).toEqual([dimanche.titre, dimanche.description, 'Les prochains matchs de Premier League', ['Un match de Premier League ce soir ?', 'C’est joué.']]);
    expect([lundi.titre, h1De(lundi)]).toEqual(['Premier League cette semaine : programme et horaires', 'Premier League cette semaine']);
    expect(h1De(await pageDu('2027-01-10 20:17', enFrancais('bundesliga')))).toBe('Les prochains matchs de Bundesliga');
  });

  test('un week-end sans match ne se dit que si la page sait pourquoi, et ses dates d’après disent ce qu’elles sont : la reprise', async () => {
    expect(datesDe(await pageDu(LUNDI, enFrancais('bundesliga')))).toBe('Pas de match ce week-end : c’est la trêve. Reprise : du vendredi 8 au dimanche 10 janvier, 9 matchs, heure de Paris, à jour au 28 décembre');
    // Ces données n’ont pas la Coupe d’Angleterre des 9 et 10 janvier : la page de Premier League n’invente pas pourquoi, et n’en dit rien.
    for (const chemin of [FR, EN]) expect(lu(programme(await pageDu('2027-01-04 09:00', chemin))), chemin).not.toMatch(/Pas de match|No Premier League|No matches/);
  });

  test('un week-end de coupe : la page dit laquelle, et donne ses matchs où joue un club du championnat', async () => {
    const site = await siteAvec('2027-01-08 12:00', deLaCoupe);
    const [fr, en] = [FR, EN].map((chemin) => site.pages.find((p) => p.chemin === chemin));
    expect(phrasesDe(fr)[0]).toBe('Pas de match ce week-end : Coupe d’Angleterre. Reprise : du samedi 16 au lundi 18 janvier, 10 matchs, heure de Paris, à jour au 8 janvier');
    expect(phrasesDe(en)[0]).toBe('No Premier League: it’s FA Cup weekend. Next up: from Saturday 16 to Monday 18 January, 10 matches, Paris time, one hour ahead of the UK');
    // Sous le titre, avec des dates, hors de tout « ce week-end » : une phrase qu’un moteur peut citer, et qui reste vraie.
    for (const [p, coupe, titre, phrase] of [[fr, 'Coupe d’Angleterre', 'Ce week-end : la Coupe d’Angleterre', 'Pas de Premier League les 9 et 10 janvier : c’est le week-end de la Coupe d’Angleterre. Ses 20 clubs y jouent.'], [en, 'FA Cup', 'This weekend: the FA Cup', 'No Premier League on 9 and 10 January: it’s FA Cup weekend. All 20 clubs are in it.']]) {
      expect(programme(p), p.chemin).toContain(`<a href="#titre-coupe">${coupe}</a>`);
      expect(lu(chapitre(p, 'titre-coupe')), p.chemin).toMatch(new RegExp(`^${titre} ${phrase.replaceAll('.', '\\.')}`));
      expect(chapitre(p, 'titre-coupe').match(/<li>/g), p.chemin).toHaveLength(10);
      expect(chapitre(p, 'titre-coupe'), p.chemin).not.toContain('Barrow');
      // Dans l’ordre des jours : la coupe, puis la journée d’après.
      expect(p.contenu.indexOf('id="titre-coupe"'), p.chemin).toBeLessThan(p.contenu.indexOf('id="titre-matchs"'));
    }
    // Le lundi d’avant, une journée se joue d’abord : la coupe après elle.
    const lundi = (await siteAvec('2027-01-04 09:00', deLaCoupe)).pages.find((p) => p.chemin === FR);
    expect(phrasesDe(lundi).at(-1)).toBe('Pas de match ce week-end : Coupe d’Angleterre.');
    expect(lundi.contenu.indexOf('id="titre-matchs"')).toBeLessThan(lundi.contenu.indexOf('id="titre-coupe"'));
  });

  test('la trêve : le championnat dit quand il reprend, jusqu’à son premier match', async () => {
    const p = await pageDu(LUNDI, enFrancais('bundesliga'));
    expect([p.titre, h1De(p)]).toEqual(['Reprise de la Bundesliga : dates, programme et horaires', 'La reprise de la Bundesliga']);
    expect(p.description).toBe('La reprise de la Bundesliga : Dortmund – Mayence, vendredi 8 janvier à 20:30. Puis les 8 autres matchs, jusqu’au dimanche 10 janvier, à l’heure de Paris.');
    expect(phrasesDe(p).slice(-2)).toEqual(['Un match de Bundesliga ce soir ?', 'Pas avant la reprise.']);
    // La semaine où elle reprend : « ce week-end » dans le titre, la reprise dans le programme.
    const semaine = await pageDu('2027-01-04 09:00', enFrancais('bundesliga'));
    expect([h1De(semaine), chapitres(semaine)[0][1], phrasesDe(semaine).at(-1)]).toEqual(['Bundesliga ce week-end', 'La reprise de la Bundesliga, jour par jour', 'Pas avant la reprise.']);
  });

  test('une soirée d’Europe : les clubs français d’abord, à la même minute ; les dix-huit matchs du dernier soir, tous, avant et après le coup d’envoi', async () => {
    // Des semaines avant, l’écran garde son bouton : treize matchs, les clubs français d’abord à la même minute, puis un lien vers les autres.
    const [lundi, enLundi] = [await pageDu(LUNDI, enFrancais('ligue-des-champions')), await pageDu(LUNDI, '/en/champions-league/')];
    expect(lignes(lundi)).toHaveLength(13);
    expect(lignes(lundi).filter((l) => l.startsWith('2027-01-19T21:00'))[0]).toBe('2027-01-19T21:00 Lille Slovan Bratislava');
    expect(lignes(lundi).slice(-2)).toEqual(['2027-01-20T21:00 Côme PSG', '2027-01-20T21:00 Lens Man City']);
    expect(programme(lundi)).toContain('<tr><td colspan="2"><a href="#titre-matchs">et 5 autres matchs</a></td></tr>\n</tbody>');
    expect(programme(enLundi)).toContain('<a href="#titre-matchs">and 5 more matches</a>');
    expect(lu(chapitre(lundi, 'titre-matchs')).match(/\d\d:\d\d|\d\d h \d\d/g).length, 'la feuille les a tous').toBeGreaterThanOrEqual(18);
    for (const [chemin, question, reponse, commences] of [[enFrancais('ligue-des-champions'), 'Un match de Ligue des champions ce soir ?', 'Oui : 18 matchs, tous à 21:00.', 'Déjà commencés'], ['/en/champions-league/', 'Any Champions League matches tonight?', 'Yes: 18 matches, all at 9:00 pm.', 'Already kicked off']]) {
      const [avant, apres] = [await pageDu('2027-01-27 18:00', chemin), await pageDu('2027-01-27 22:20', chemin)];
      for (const p of [avant, apres]) expect([lignes(p).length, new Set(lignes(p)).size, ...phrasesDe(p).slice(0, 2)], chemin).toEqual([18, 18, question, reponse]);
      // Le nombre vient d’être dit : les dates, dessous, ne le redisent pas.
      expect(datesDe(avant), chemin).not.toMatch(/\d+ match/);
      expect(phrasesDe(apres), chemin).toContain(commences);
      expect(lignes(apres)).toEqual(lignes(avant));
    }
  });

  test('la Coupe de France : le tour a le nom qu’on tape, ses plus grandes affiches dans la description, et « 10 matchs sur 16 » quand il en manque', async () => {
    const lire = async (quand, plus) => (await siteAvec(quand, lesSeiziemes(plus))).pages.find((p) => p.chemin === COUPE);
    const lundi = await lire(LUNDI);
    expect([lundi.titre, h1De(lundi), lundi.indexable]).toEqual(['Coupe de France : dates et horaires des 16es de finale', 'Coupe de France, les 16es de finale', true]);
    expect(lundi.description).toBe('16es de finale, du vendredi 8 au dimanche 10 janvier : Concarneau – PSG, Thaon – OM, Endoume – OL et les autres matchs de Coupe de France, jour par jour.');
    expect(ecran(lundi).slice(0, 2)).toEqual(['Du vendredi 8 au dimanche 10 janvier : 10 matchs sur 16, à jour au 28 décembre', 'ven. 8 21:00 Endoume – OL']);
    expect(lignes(lundi)).toHaveLength(10);
    // Sur la feuille : ce qu’il manque, et la règle qui change une soirée. En France, personne ne dit « à l’heure de Paris ».
    expect(chapitres(lundi).slice(0, 1)).toEqual([['titre-matchs', 'Les 16es de finale de la Coupe de France, jour par jour']]);
    expect(lu(chapitre(lundi, 'titre-matchs'))).toContain('À égalité, pas de prolongation : on passe tout de suite aux tirs au but, sauf en finale. Ce tour compte 16 matchs : Baromatch en connaît 10.');
    expect(`${lundi.titre} ${lundi.description} ${ecran(lundi).join(' ')} ${messageDe(lundi)}`).not.toMatch(/heure de Paris/);
    // Les clubs amateurs n’ont pas de page : la liste ne se donne pas pour « les clubs de la Coupe de France ».
    expect(chapitres(lundi).at(-1)).toEqual(['titre-clubs', 'Retrouve ton club']);
    expect(chapitre(lundi, 'titre-clubs')).not.toMatch(/Concarneau<\/b>|Endoume<\/b>/);
    // La semaine où elle se joue, « ce week-end » ; le samedi, la réponse ne se donne pas pour tous les matchs du soir.
    const vendredi = await lire('2027-01-08 12:00');
    expect([vendredi.titre, h1De(vendredi)]).toEqual(['Coupe de France ce week-end : programme des 16es de finale', 'Coupe de France ce week-end']);
    expect(datesDe(vendredi)).toBe('16es de finale, du vendredi 8 au dimanche 10 janvier : 10 matchs sur 16, à jour au 8 janvier');
    expect(phrasesDe(await lire('2027-01-09 17:00')).slice(0, 2)).toEqual(['Un match de Coupe de France ce soir ?', 'Oui : 5 matchs dans notre liste, dès 18:00.']);
    // Les six qui manquent ajoutés à l’appli : la page se complète seule.
    const entiere = await lire('2027-01-08 12:00', LES_SIX_AUTRES);
    expect(datesDe(entiere)).toBe('16es de finale, du vendredi 8 au dimanche 10 janvier : 16 matchs, à jour au 8 janvier');
    expect(entiere.contenu).not.toMatch(/Baromatch en connaît|dans notre liste|sur 16/);
  });

  test('la page de la Ligue 1, ce week-end-là, mène à celle de la Coupe ; « La semaine » aussi, et le pied de chaque page ne change pas', async () => {
    const site = await siteAvec('2027-01-08 12:00', lesSeiziemes());
    const lire = (chemin) => site.pages.find((p) => p.chemin === chemin);
    expect(chapitre(lire(enFrancais('ligue-1')), 'titre-coupe')).toContain(`<a href="${COUPE}">Toute la Coupe de France</a>`);
    expect(lire('/matchs/').contenu.split('<footer')[0]).toContain(`<a href="${COUPE}">`);
    for (const p of site.pages) expect(p.contenu.split('<footer')[1] ?? '', p.chemin).not.toContain(COUPE);
    // Un championnat sans page pour sa coupe n’y mène pas.
    expect(chapitre((await siteAvec('2027-01-08 12:00', deLaCoupe)).pages.find((p) => p.chemin === FR), 'titre-coupe')).not.toContain('Toute la');
  });

  test('une journée numérotée se dit devant ses dates, dans les deux langues ; un match qui manque, et le championnat n’en dit plus rien', async () => {
    expect(datesDe(await pageDu(LUNDI, enFrancais('ligue-1')))).toMatch(/^15e journée, samedi 2 et dimanche 3 janvier : 9 matchs/);
    const [fr, en] = [await pageDu(LUNDI, enFrancais('ligue-des-champions')), await pageDu(LUNDI, '/en/champions-league/')];
    // En anglais, la ligne en prendrait deux, et le bouton sortirait d’un petit écran : le numéro est dans la description et sur la feuille.
    expect([datesDe(fr), datesDe(en)].map((x) => x.split(':')[0].trim())).toEqual(['7e journée, mardi 19 et mercredi 20 janvier', 'Tuesday 19 and Wednesday 20 January']);
    expect([fr.description, en.description]).toEqual([expect.stringMatching(/^7e journée, mardi 19 et mercredi 20 janvier : les 18 matchs/), expect.stringMatching(/^Matchday 7, Tuesday 19 and Wednesday 20 January: all 18/)]);
    expect([chapitres(fr)[0][1], chapitres(en)[0][1]]).toEqual(['La 7e journée de la Ligue des champions, jour par jour', 'Champions League matchday 7, day by day']);
    const sansUn = (await siteAvec(LUNDI, (matchs) => matchs.splice(matchs.findIndex((m) => m.league === 'Ligue 1' && m.startAt.startsWith('2027-01-02')), 1))).pages.find((p) => p.chemin === enFrancais('ligue-1'));
    expect(datesDe(sansUn)).toMatch(/^Samedi 2 et dimanche 3 janvier : 8 matchs/);
  });

  test('une coupe d’Europe dont l’appli n’a que les matchs des clubs français : la page le dit partout, ne se donne pas pour la soirée, et montre ses deux dates', async () => {
    const p = await pageDu(LUNDI, enFrancais('ligue-europa'));
    expect([p.titre, h1De(p)]).toEqual(['Ligue Europa : programme et horaires des clubs français', 'Ligue Europa, les clubs français']);
    const n = lignes(p).length;
    expect(p.description).toBe(`Jeudi 21 et jeudi 28 janvier : ${n} matchs de clubs français en Ligue Europa, à l’heure de Paris. Le premier : Jagiellonia – OL, jeudi 21 janvier à 18:45.`);
    expect(datesDe(p)).toBe(`Jeudi 21 et jeudi 28 janvier : ${n} matchs de clubs français, heure de Paris`);
    expect(lignes(p).map((l) => l.slice(0, 10))).toEqual(expect.arrayContaining(['2027-01-21', '2027-01-28']));
    expect(chapitres(p).map(([, titre]) => titre)).toEqual(expect.arrayContaining(['Les clubs français en Ligue Europa', 'Les clubs de ces matchs']));
    expect(lu(chapitre(p, 'titre-matchs'))).toContain('Baromatch suit ici les clubs français, pas encore les autres.');
    // Le soir même, elle dit combien de clubs français jouent, jamais combien de matchs se jouent : elle n’en connaît que quelques-uns sur dix-huit.
    const jeudi = await pageDu('2027-01-21 12:00', enFrancais('ligue-europa'));
    expect(phrasesDe(jeudi).slice(0, 2)).toEqual(['Un match de Ligue Europa ce soir ?', 'Oui : 2 matchs de clubs français, dès 18:45.']);
    expect(lu(jeudi.contenu)).not.toContain('en même temps');
    // Le dernier soir, quand tous ont commencé, elle le dit encore : c’est là qu’on la lit le plus.
    const dernier = await pageDu('2027-01-28 21:30', enFrancais('ligue-europa'));
    expect(h1De(dernier)).toBe('Ligue Europa, les clubs français');
    expect(lu(chapitre(dernier, 'titre-commence'))).toContain('Baromatch suit ici les clubs français, pas encore les autres.');
    expect(messageDe(dernier)).toMatch(/^Ligue Europa, les clubs français, jeudi 28 janvier, heure de Paris :\n/);
    const en = await pageDu(LUNDI, '/en/champions-league/');
    expect(lu(chapitre(en, 'titre-autres'))).toMatch(/^French clubs in the Europa League For now, Baromatch follows the French clubs only\./);
  });

  test('une journée où il manque un match : la page dit que sa liste n’a peut-être pas tout ; les vingt clubs restent dans la sienne', async () => {
    const site = await siteAvec(LUNDI, (matchs) => { const i = matchs.findIndex((m) => m.league === 'Premier League' && m.startAt.startsWith('2027-01-01')); matchs.splice(i, 1); });
    for (const [chemin, phrase] of [[FR, 'C’est la liste de Baromatch : il y manque peut-être des matchs de Premier League.'], [EN, 'This is Baromatch’s calendar: it may not have every Premier League fixture.']]) {
      const [avec, sans] = [await pageDu(LUNDI, chemin), site.pages.find((p) => p.chemin === chemin)];
      expect([lu(chapitre(avec, 'titre-matchs')).includes(phrase), lu(chapitre(sans, 'titre-matchs')).includes(phrase)], chemin).toEqual([false, true]);
    }
  });

  test('un match sans club français, ajouté un jour à la main, ne fait pas de la Ligue Europa toute la soirée', async () => {
    const site = await siteAvec(LUNDI, (matchs) => {
      const modele = matchs.find((m) => m.league === 'Ligue Europa' && m.startAt.startsWith('2027-01-21'));
      const deux = matchs.find((m) => m.league === 'Premier League');
      matchs.push({ ...modele, id: 'sans-francais', externalId: 'sans-francais', homeTeam: deux.homeTeam, homeClub: deux.homeClub, awayTeam: deux.awayTeam, awayClub: deux.awayClub });
    });
    const p = site.pages.find((x) => x.chemin === enFrancais('ligue-europa'));
    expect([p.titre, h1De(p)]).toEqual(['Ligue Europa : programme et horaires des clubs français', 'Ligue Europa, les clubs français']);
  });

  test('un match reporté ne se compte pas : ni « encore », ni dans le nombre d’un jour du calendrier ; seul ce jour-là, il le dit', async () => {
    const site = await siteAvec('2027-01-02 14:00', (matchs) => {
      const siens = matchs.filter((m) => m.league === 'Premier League');
      siens.find((m) => m.startAt === '2027-01-02T12:30:00.000Z').status = 'POSTPONED';
      siens.find((m) => m.startAt.startsWith('2027-01-16')).status = 'POSTPONED';
      siens.find((m) => m.startAt.startsWith('2027-01-18')).status = 'POSTPONED';
    });
    const p = site.pages.find((x) => x.chemin === FR);
    // Aucun match de ce samedi n’a commencé : celui de 13:30 est reporté.
    expect(phrasesDe(p).slice(1, 3)).toEqual(['Oui : 6 matchs, dès 16:00.', 'Samedi 2 et dimanche 3 janvier : 8 matchs, heure de Paris, à jour au 2 janvier']);
    const plis = [...chapitre(p, 'titre-jours').matchAll(/<details class="pli"><summary>([\s\S]*?)<\/summary>\n([\s\S]*?)\n<\/details>/g)].map(([, tete, corps]) => [lu(tete).match(/(\d+ matchs?|Match reporté)/)[1], corps.match(/<li>/g).length]);
    expect(plis.filter(([dit, lignes]) => dit !== `${lignes} match${lignes > 1 ? 's' : ''}`)).toEqual([['6 matchs', 7], ['Match reporté', 1]]);
  });

  test('un bar publié ne compte au premier écran que s’il annonce un des matchs qu’on y lit', async () => {
    const avecUnBar = (jour) => siteAvec(LUNDI, (matchs, listes) => {
      const { id } = matchs.find((m) => m.league === 'Premier League' && m.startAt.startsWith(jour));
      listes.bars.push({ id: 'b-zinc', name: 'Le Zinc des Amis', address: '12 Rue Oberkampf, 75011 Paris', lat: 48.8648, lng: 2.3707, isActive: true, features: { screens: 3 } });
      listes.matchNights.push({ id: 'n-zinc', status: 'OPEN', bar: { id: 'b-zinc' }, match: { id }, offer: null });
    }, { contenu: contenuDuScenario() });
    const fait = (site, chemin) => lu(site.pages.find((p) => p.chemin === chemin).contenu.match(/<p class="scene__fait">([\s\S]*?)<\/p>/)[1]);
    const [vendredi, plusTard] = [await avecUnBar('2027-01-01'), await avecUnBar('2027-01-30')];
    expect([fait(vendredi, FR), fait(vendredi, EN)]).toEqual(['1 bar annonce au moins un de ces matchs', '1 bar in Paris is showing at least one of these matches']);
    expect([fait(plusTard, FR), fait(plusTard, EN)]).toEqual(['Comment trouver un bar pour ces matchs', 'How to find a pub or bar showing them']);
  });

  test('en anglais, pendant les matchs, un club mène au match dont la page donne la date', async () => {
    for (const [quand, chemin] of [['2027-01-02 17:00', EN], ['2026-12-29 21:17', EN], ['2027-01-19 21:17', '/en/champions-league/']]) {
      const p = await pageDu(quand, chemin);
      const clubs = [...chapitre(p, 'titre-clubs').matchAll(/<li><a href="\/en\/matches\/[^"]*-(\d{4}-\d\d-\d\d)\/">[\s\S]*?<time datetime="(\d{4}-\d\d-\d\d)/g)];
      expect(clubs.length, quand).toBeGreaterThanOrEqual(18);
      expect(clubs.filter(([, adresse, dite]) => adresse !== dite).map((m) => m[0]), quand).toEqual([]);
    }
  });

  test('une trêve de mars ou d’été : en anglais, jamais « winter break » ; après l’été, les clubs de la saison qui vient, et eux seuls', async () => {
    const saison = (journees) => (matchs) => {
      const clubs = clubsDeLaPremierLeague(matchs);
      const modele = matchs.find((m) => m.league === 'Premier League');
      const neufs = ['Burnley FC', 'Luton Town FC', 'Norwich City FC'].map((nom) => [nom, null]);
      matchs.length = 0;
      for (const [jour, status, avecLesNeufs] of journees) {
        const engages = avecLesNeufs ? [...clubs.slice(0, 17), ...neufs] : clubs;
        for (let i = 0; i < 10; i += 1) matchs.push({ ...modele, id: `${jour}-${i}`, externalId: `${jour}-${i}`, startAt: `${jour}T14:00:00.000Z`, status, homeTeam: engages[2 * i][0], homeClub: engages[2 * i][1], awayTeam: engages[2 * i + 1][0], awayClub: engages[2 * i + 1][1] });
      }
    };
    const mars = await siteAvec('2027-03-24 12:00', saison([['2027-03-13', 'ENDED'], ['2027-04-03', 'SCHEDULED']]));
    const en = mars.pages.find((p) => p.chemin === EN);
    expect(phrasesDe(en)[0]).toMatch(/^No Premier League this weekend: it’s on a break\. Next up: Saturday 3 April, 10 matches/);
    const juillet = await siteAvec('2027-07-05 12:00', saison([['2027-05-30', 'ENDED'], ['2027-08-14', 'SCHEDULED', true]]));
    const liste = lu(chapitre(juillet.pages.find((p) => p.chemin === FR), 'titre-clubs'));
    expect([chapitre(juillet.pages.find((p) => p.chemin === FR), 'titre-clubs').match(/<li>/g).length, liste.includes('Burnley'), liste.includes('Luton')]).toEqual([20, true, true]);
  });

  test('la Ligue 1 : personne n’y dit « heure de Paris »', async () => {
    const p = await pageDu(LUNDI, enFrancais('ligue-1'));
    expect(`${p.titre} ${p.description} ${ecran(p).join(' ')} ${messageDe(p)}`).not.toMatch(/heure de Paris/);
    expect(datesDe(p)).toBe('15e journée, samedi 2 et dimanche 3 janvier : 9 matchs, à jour au 28 décembre');
  });

  test('l’heure n’est pas encore fixée : ni « premier coup d’envoi », ni « à heure à confirmer » ; le message le dit de l’heure, pas du match', async () => {
    const site = await siteAvec('2027-01-11 09:00', (matchs) => {
      for (const m of matchs) if (m.league === 'Premier League' && m.startAt >= '2027-01-16' && m.startAt < '2027-01-19') m[HEURE] = 'PROVISIONAL';
    });
    const [fr, en] = [FR, EN].map((chemin) => site.pages.find((p) => p.chemin === chemin));
    expect(fr.description).toBe('Du samedi 16 au lundi 18 janvier : les 10 matchs de Premier League, jour par jour. Chaque heure de coup d’envoi arrive ici dès qu’elle est confirmée.');
    expect(en.description).toBe('From Saturday 16 to Monday 18 January: all 10 Premier League fixtures. Each kick-off time, in Paris time, shows here as soon as it is confirmed.');
    expect(messageDe(fr)).toMatch(/\nsam\. 16, heure à confirmer : \S/);
    expect(messageDe(en)).toMatch(/\nSat 16, time to be confirmed: \S/);
    for (const p of [fr, en]) expect(lu(p.contenu), p.chemin).not.toMatch(/à heure à confirmer|at time to be confirmed/);
  });

  test('un seul match encore au programme : la page parle au singulier', async () => {
    // LaLiga s’arrête le 4 janvier dans ces données.
    const p = await pageDu('2027-01-04 09:00', enFrancais('liga'));
    expect([h1De(p), datesDe(p)]).toEqual(['Le prochain match de Liga', 'Lundi 4 janvier : 1 match, heure de Paris, à jour au 4 janvier']);
    expect(chapitres(p).map(([, titre]) => titre)).toEqual(expect.arrayContaining(['Le prochain match de Liga', 'Où le regarder à Paris ?']));
    expect(messageDe(p)).toMatch(/^Liga, heure de Paris :\nlun\. 4, 21:00 .+\nOn le regarde où \? /);
    // Les clubs du championnat restent tous sur sa page, même ceux dont la suite n’est pas annoncée, tant qu’ils ont la leur (etat.mjs les garde).
    const clubs = (await siteDu(LUNDI)).pages.filter((x) => x.type === 'club').map((x) => ({ ...x.memoire, cle: x.cle }));
    const site = await siteAvec('2027-01-04 09:00', () => {}, { anciens: { matchs: [], bars: [], adresses: {}, clubs } });
    const liste = chapitre(site.pages.find((x) => x.chemin === enFrancais('liga')), 'titre-clubs');
    expect(liste.match(/<li>/g)).toHaveLength(20);
    expect(liste.match(/<time /g)).toHaveLength(2);
  });

  test('le dernier match au programme est reporté : la page le dit une fois', async () => {
    const site = await siteAvec('2027-01-27 12:00', (matchs) => {
      const [reporte, ...joues] = matchs.filter((m) => m.league === 'Ligue Europa' && m.startAt > '2027-01-27');
      reporte.status = 'POSTPONED';
      for (const m of joues) m.startAt = '2027-01-20T18:00:00.000Z';
    });
    const p = site.pages.find((x) => x.chemin === enFrancais('ligue-europa'));
    expect(p.contenu.match(/Match reporté/g)).toHaveLength(1);
    expect(chapitre(p, 'titre-jours')).toBe('');
  });

  test('le jour du passage est dit, avec l’année, mais ne fait pas croire à un moteur que la page a changé', async () => {
    // Deux jours de suite sans match, les mêmes matchs à venir : la même empreinte, donc la même date dans le plan du site.
    const chemin = enFrancais('ligue-des-champions');
    const [lundi, mardi] = [await pageDu('2027-01-11 10:00', chemin), await pageDu('2027-01-12 10:00', chemin)];
    expect([lundi, mardi].map((p) => lu(chapitre(p, 'titre-matchs')).match(/Horaires relevés le [^.]*\./)[0])).toEqual(['Horaires relevés le lundi 11 janvier 2027.', 'Horaires relevés le mardi 12 janvier 2027.']);
    expect(empreinteDeLaPage(mardi.contenu)).toBe(empreinteDeLaPage(lundi.contenu));
    expect(mardi.contenu).not.toBe(lundi.contenu);
    // Un match qui change d’heure, lui, la change ; un lien ou une couleur, non.
    const autre = (avant, apres) => { expect(lundi.contenu).toContain(avant); return empreinteDeLaPage(lundi.contenu.replaceAll(avant, apres)); };
    expect(autre('18:45', '19:00')).not.toBe(empreinteDeLaPage(lundi.contenu));
    for (const [avant, apres] of [['class="rang ', 'class="rang rang--neuf '], ['<svg ', '<svg data-neuf ']]) expect(autre(avant, apres), avant).toBe(empreinteDeLaPage(lundi.contenu));
    // Une semaine de championnat, à 9 h chaque matin : la date bouge les matins où un match a été joué la veille ou fini dans la nuit, et ceux-là seuls.
    const matins = ['2027-01-11 09:00', '2027-01-12 09:00', '2027-01-13 09:00', '2027-01-14 09:00'];
    const lesMatins = await Promise.all(matins.map(async (quand) => empreinteDeLaPage((await pageDu(quand, FR)).contenu)));
    expect(new Set(lesMatins).size, 'aucun match de Premier League du 11 au 14 janvier').toBe(1);
    // Un bloc du jour n’en contient jamais un autre de la même balise : l’empreinte le retire en entier.
    const quatre = await Promise.all([LUNDI, '2027-01-02 17:00', '2027-01-03 16:17', '2027-01-08 12:00'].map(siteDu));
    for (const p of quatre.flatMap(({ pages }) => pages)) for (const [, balise, dedans] of p.contenu.matchAll(/<(section|span|div)[^>]* data-nosnippet>([\s\S]*?)<\/\1>/g)) expect(dedans, p.chemin).not.toContain(`<${balise}`);
  });
});

test.describe('au premier écran', () => {
  let dossier;
  let serveur;
  const portLibre = () => new Promise((resoudre) => {
    const sonde = createServer();
    sonde.listen(0, '127.0.0.1', () => { const { port } = sonde.address(); sonde.close(() => resoudre(port)); });
  });
  test.beforeAll(async () => {
    test.setTimeout(90_000);
    dossier = mkdtempSync(path.join(tmpdir(), 'programme-en-mots-'));
    await construireLeSiteDExemple(dossier, { source: VRAIS_MATCHS, maintenant: paris(LUNDI), contenu: chargerLeContenu(racine), rendu: null });
    serveur = await demarrerServeur(await portLibre(), -1, { dossier });
  });
  test.afterAll(async () => {
    await serveur?.arreter();
    if (dossier) rmSync(dossier, { recursive: true, force: true });
  });
  const PAGES = [FR, EN, '/en/champions-league/', ...['ligue-1', 'ligue-des-champions', 'liga', 'serie-a', 'bundesliga'].map((cle) => `/matchs/competition/${cle}/`)];
  const ouvrir = async (browser, largeur, hauteur) => {
    const contexte = await browser.newContext({ viewport: { width: largeur, height: hauteur }, isMobile: largeur < 900, hasTouch: largeur < 900, reducedMotion: 'reduce', timezoneId: 'Europe/Paris' });
    const onglet = await contexte.newPage();
    await onglet.clock.setFixedTime(paris(LUNDI));
    return { contexte, onglet };
  };

  // Ce qu’un visiteur voit sans défiler : chaque ligne du programme, sur une seule rangée, et le bouton.
  const ceQuiSeVoit = async (onglet, adresse) => {
    await onglet.goto(adresse);
    await onglet.evaluate(() => document.fonts.ready);
    return onglet.evaluate(() => {
      const visible = (el) => { const b = el.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth + 1 && el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)); };
      const lignes = [...document.querySelectorAll('.horaires tbody tr')];
      const tailleDuTexte = (el) => parseFloat(getComputedStyle(el).lineHeight);
      return {
        lignes: lignes.length, cachees: lignes.filter((l) => !visible(l.lastElementChild)).map((l) => l.textContent),
        doubles: lignes.filter((l) => l.lastElementChild.getBoundingClientRect().height > tailleDuTexte(l.lastElementChild) * 1.9).map((l) => l.lastElementChild.textContent),
        heure: [...document.querySelectorAll('.horaires__question .rangee')].filter((el) => /Paris time/.test(el.textContent)).map((el) => [el.textContent.replace(/\u00A0/g, ' '), Math.round(el.getBoundingClientRect().height / tailleDuTexte(el))]),
        petit: Math.min(...[...document.querySelectorAll('.programme :is(td, th, .rangee)')].map((el) => parseFloat(getComputedStyle(el).fontSize))),
        bouton: visible(document.querySelector('.scene__bouton')), deborde: document.documentElement.scrollWidth - innerWidth,
      };
    });
  };

  for (const [largeur, hauteur] of [[320, 640], [360, 640], [375, 667], [390, 664], [412, 732], [1280, 720]]) {
    test(`${largeur} × ${hauteur} : chaque match de la journée et le bouton se voient sans défiler, une ligne chacun`, async ({ browser }) => {
      const { contexte, onglet } = await ouvrir(browser, largeur, hauteur);
      for (const chemin of PAGES) {
        const { lignes: nombre, petit, heure, ...vu } = await ceQuiSeVoit(onglet, `${serveur.adresse}${chemin}`);
        expect(nombre, chemin).toBeGreaterThanOrEqual(8);
        expect(vu, chemin).toEqual({ cachees: [], doubles: [], bouton: true, deborde: 0 });
        expect(petit, `${chemin} : jamais plus petit que 13 px`).toBeGreaterThanOrEqual(13);
      }
      await contexte.close();
    });
  }

  // Un jour de match, la question passe devant, puis ses matchs, puis la journée d’après : tout cela, aucun nom caché, et le bouton, sur un téléphone
  // ordinaire. Un mercredi de sept matchs avant un week-end de dix, les dix-sept d’abord : « Me prévenir » est aussi en haut de la page.
  test('un soir de match, un samedi à 17 h, un dimanche : une ligne par match, tous, dans les deux langues, et le bouton sans défiler', async ({ browser }) => {
    for (const [quand, combien] of [['2026-12-29 18:00', 13], ['2027-01-02 17:00', 8], ['2027-01-03 16:17', 11]]) {
      const ici = mkdtempSync(path.join(tmpdir(), 'programme-en-mots-'));
      let le;
      try {
        await construireLeSiteDExemple(ici, { source: VRAIS_MATCHS, maintenant: paris(quand), contenu: chargerLeContenu(racine), rendu: null });
        le = await demarrerServeur(await portLibre(), -1, { dossier: ici });
        for (const [largeur, hauteur] of [[390, 664], [320, 640]]) {
          const { contexte, onglet } = await ouvrir(browser, largeur, hauteur);
          for (const chemin of [FR, EN]) {
            const { lignes: nombre, cachees, doubles, bouton, deborde, heure } = await ceQuiSeVoit(onglet, `${le.adresse}${chemin}`);
            expect({ nombre, doubles, deborde }, `${quand}, ${chemin}, ${largeur} px`).toEqual({ nombre: combien, doubles: [], deborde: 0 });
            expect(heure, `${quand}, ${chemin}, ${largeur} px : la phrase de l’heure, sur une seule ligne`).toEqual(chemin === EN ? [[HEURE_EN_ANGLAIS, 1]] : []);
            if (largeur === 390) expect({ cachees, bouton }, `${quand}, ${chemin} : tout, sans défiler`).toEqual({ cachees: [], bouton: true });
          }
          await contexte.close();
        }
      } finally {
        await le?.arreter();
        rmSync(ici, { recursive: true, force: true });
      }
    }
  });

  // Trois jours que les autres tests ne voient pas : l’appli ouverte, où les liens des magasins remplacent le bouton ; le soir où le dernier match connu
  // d’un championnat se joue, que la page montre avec les mots d’un club ; et un week-end de trêve ou de coupe, dont un mot est un lien. Leurs règles
  // sont dans des feuilles partagées : une règle oubliée, et ces mots s’écrivent en noir sur la nuit.
  test('l’appli ouverte, le soir du dernier match connu, un lien dans les dates : chaque mot du premier écran se lit', async ({ browser }) => {
    test.setTimeout(90_000);
    const contenu = chargerLeContenu(racine);
    const ouverte = { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: 'https://apps.apple.com/fr/app/baromatch/id0000000000' } } };
    for (const [quoi, options, pages] of [
      ['l’appli ouverte', { maintenant: paris(LUNDI), contenu: ouverte }, [[FR, '.scene__etat a'], ['/matchs/club/psg/', '.scene__etat a']]],
      ['le dernier match connu se joue', { maintenant: paris('2027-01-04 22:20'), contenu }, [[enFrancais('liga'), '.prochain__nom, .prochain__question, .prochain__reponse']]],
      ['un week-end de coupe', { maintenant: paris('2027-01-08 12:00'), contenu, change: deLaCoupe }, [[FR, '.programme :is(a, b)'], [EN, '.programme :is(a, b)']]],
    ]) {
      const ici = mkdtempSync(path.join(tmpdir(), 'programme-en-mots-'));
      const brut = structuredClone(await lireLaSource(VRAIS_MATCHS));
      options.change?.(brut.matches);
      const liste = `${ici}.json`;
      writeFileSync(liste, JSON.stringify(brut));
      let le;
      try {
        await construireLeSiteDExemple(ici, { source: `scenario:${liste}`, rendu: null, ...options });
        le = await demarrerServeur(await portLibre(), -1, { dossier: ici });
        const { contexte, onglet } = await ouvrir(browser, 390, 844);
        for (const [chemin, mots] of pages) {
          await onglet.goto(`${le.adresse}${chemin}`);
          const vus = await onglet.locator(mots).evaluateAll((els) => els.map((el) => ({ mot: el.textContent, clair: Math.min(...getComputedStyle(el).color.match(/\d+/g).slice(0, 3).map(Number)), taille: parseFloat(getComputedStyle(el).fontSize), nom: el.matches('.prochain__nom') })));
          expect(vus.length, `${quoi}, ${chemin}`).toBeGreaterThanOrEqual(2);
          for (const { mot, clair, taille, nom } of vus) {
            expect(clair, `${quoi}, ${chemin} : « ${mot} » sur la nuit`).toBeGreaterThan(200);
            if (nom) expect(taille, `${quoi}, ${chemin} : « ${mot} », le nom du match`).toBeGreaterThan(22);
          }
        }
        await contexte.close();
      } finally {
        await le?.arreter();
        rmSync(ici, { recursive: true, force: true });
        rmSync(liste, { force: true });
      }
    }
  });

  test('texte à 200 % : rien ne sort de l’écran, aucun mot n’est coupé, et le programme reste avant l’objet', async ({ browser }) => {
    for (const largeur of [320, 390]) {
      const { contexte, onglet } = await ouvrir(browser, largeur, 844);
      for (const chemin of [FR, EN, '/matchs/competition/ligue-des-champions/']) {
        await onglet.goto(`${serveur.adresse}${chemin}`);
        await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        await onglet.evaluate(() => document.fonts.ready);
        const vu = await onglet.evaluate(() => {
          const table = document.querySelector('.horaires').getBoundingClientRect();
          // Le bord droit de chaque ligne de texte du premier écran : la scène cache ce qui dépasse, un mot coupé ne se verrait pas autrement.
          const coupes = [...document.querySelectorAll('.programme :is(td, th, .rangee, .horaires__dates > *)')].filter((el) => {
            const texte = document.createRange();
            texte.selectNodeContents(el);
            return !el.closest('thead') && [...texte.getClientRects()].some((r) => r.width > 2 && r.right > innerWidth);
          }).map((el) => el.textContent);
          return { deborde: document.documentElement.scrollWidth - innerWidth, coupes, avant: table.bottom <= document.querySelector('.etal').getBoundingClientRect().top + 1 };
        });
        expect(vu, `${chemin}, ${largeur} px`).toEqual({ deborde: 0, coupes: [], avant: true });
      }
      await contexte.close();
    }
  });
});

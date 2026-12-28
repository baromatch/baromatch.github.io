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
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { empreinteDeLaPage } from '../generateur/etat.mjs';
import { jourDeParis } from '../generateur/heure.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { lireLaSource } from '../generateur/sources.mjs';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple } from './outils/site-genere.mjs';

// Le champ d’une liste qui dit qu’une heure n’est pas encore sûre : écrit en deux morceaux (tests/documents-publics.spec.mjs).
const HEURE = ['kickoff', 'Status'].join('');
const VRAIS_MATCHS = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
const paris = (quand) => Date.parse(`${quand.replace(' ', 'T')}:00+01:00`);
const LUNDI = '2026-12-28 14:10';
const FR = '/matchs/competition/premier-league/';
const EN = '/en/premier-league/';
const enFrancais = (cle) => `/matchs/competition/${cle}/`;
// Un morceau de page, tel qu’il se lit : sans ses balises, ni l’espace qu’elles laissent devant une virgule ou un point.
const lu = (html) => texteVisible(`<body>${html}`).replace(/\u00A0/g, ' ').replace(/ (?=[,.])/g, '').replace(/(\d) er\b/g, '$1er');
const sites = new Map();
// Le même site avec d’autres listes (un match reporté, une heure pas encore fixée) : change(matchs) les retouche.
const siteAvec = async (quand, change, plus = {}) => {
  const brut = structuredClone(await lireLaSource(VRAIS_MATCHS));
  change(brut.matches);
  return construireEnMemoire({ brut, maintenant: paris(quand), racine, contenu: chargerLeContenu(racine), ...plus });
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
const datesDe = (p) => lu(programme(p).match(/<p class="horaires__dates">([\s\S]*?)<\/p>/)[1]);
// La question du soir et ce qui la suit, rangée par rangée.
const rangeesDe = (p) => [...programme(p).match(/<div class="horaires__question[^>]*>([\s\S]*?)<\/div>/)[1].matchAll(/<span class="rangee">([\s\S]*?)<\/span>(?= <span class="rangee">|$)/g)].map(([, x]) => lu(x).replace(/ (?=,)/g, ''));
const questionDe = (p) => rangeesDe(p).join(' ');
const messageDe = (p) => decodeURIComponent(p.contenu.match(/https:\/\/wa\.me\/\?text=([^"]+)"/)[1]).replace(/\u00A0/g, ' ');
// Chaque ligne du programme, à l’heure de Paris : « 2027-01-01T21:00 Leeds Everton ».
const lignes = (p) => [...programme(p).matchAll(/<time datetime="(\d{4}-\d\d-\d\dT\d\d:\d\d)[^"]*">[^<]*(?:<small>[^<]*<\/small>)?<\/time><\/td><td>([^<]*)<\/td>/g)].map(([, quand, match]) => `${quand} ${match.replace(/ (?:–|v) /, ' ')}`);

// À la même minute, les clubs les plus suivis d’abord.
const LE_WEEK_END = [
  '2027-01-01T21:00 Leeds Everton', '2027-01-02T13:30 Brighton Man United', '2027-01-02T16:00 Liverpool Coventry', '2027-01-02T16:00 Arsenal Ipswich',
  '2027-01-02T16:00 Brentford Crystal Palace', '2027-01-02T16:00 Nottingham Forest Fulham', '2027-01-02T16:00 Sunderland Hull City', '2027-01-02T18:30 Bournemouth Aston Villa',
  '2027-01-03T15:00 Chelsea Newcastle', '2027-01-03T17:30 Man City Tottenham',
];

test.describe('un lundi, « ce week-end »', () => {
  test('en français : les mots qu’on tape, les dates, les dix matchs du week-end qui vient, et les dix d’ici là', async () => {
    const p = await pageDu(LUNDI, FR);
    expect([p.titre, h1De(p), p.indexable]).toEqual(['Matchs de Premier League ce week-end : programme et horaires', 'Premier League ce week-end', true]);
    expect(p.description).toBe('Mardi 29 et mercredi 30 décembre, puis du vendredi 1er au dimanche 3 janvier : 20 matchs de Premier League, jour par jour, à l’heure de Paris.');
    expect(lignes(p)).toEqual(LE_WEEK_END);
    expect(datesDe(p)).toBe('Du vendredi 1er au dimanche 3 janvier 10 matchs, à l’heure de Paris');
    expect(rangeesDe(p)).toEqual(['Un match de Premier League ce soir ?', 'Rien au programme.', 'D’ici là : 10 matchs mardi et mercredi.']);
    expect(programme(p)).toContain('<a href="#titre-avant">10\u00A0matchs mardi et mercredi</a>');
    // Ce qui n’est vrai que ces jours-ci reste hors de l’extrait d’un moteur ; les dates et les heures y sont.
    const extrait = lu(programme(p).replace(/<(span|div)[^>]* data-nosnippet>[\s\S]*?<\/\1>/g, ''));
    expect(extrait).toContain('Du vendredi 1er au dimanche 3 janvier 10 matchs');
    expect(extrait).not.toMatch(/ce soir|Rien au programme|D’ici là|mardi/);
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
    expect(datesDe(en)).toBe('From Friday 1 to Sunday 3 January 10 matches, Paris time (UK + 1 hour)');
    expect(rangeesDe(en)).toEqual(['Any Premier League matches tonight? Nothing on.', 'Before then: 10 matches, Tuesday and Wednesday.']);
    // Chacune annonce l’autre aux moteurs, et mène à elle.
    for (const p of [fr, en]) {
      expect([...p.contenu.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="https:\/\/baromatch\.fr([^"]+)">/g)].map((m) => [m[1], m[2]]), p.chemin).toEqual([['fr', FR], ['en', EN], ['x-default', FR]]);
    }
    expect(fr.contenu).toContain(`<p class="regarder-langue"><a href="${EN}" hreflang="en" lang="en">English</a></p>`);
    expect(en.contenu).toContain(`<p class="regarder-langue"><a href="${FR}" hreflang="fr" lang="fr">Français</a></p>`);
    // L’ancien nom, que beaucoup tapent encore, dit une fois, et vrai ; l’heure du Royaume-Uni.
    expect(lu(chapitre(en, 'titre-jours'))).toContain('Also known as the Barclays Premier League, its name until 2016.');
    expect(lu(chapitre(en, 'titre-matchs'))).toContain('Paris is one hour ahead of the UK, all year: a 3 pm kick-off in England is 4 pm here.');
    // « Manchester United », en toutes lettres une fois : c’est ce qu’on tape.
    expect(lu(chapitre(en, 'titre-clubs'))).toMatch(/Manchester City Wed 30 Dec|Manchester City .*Manchester United /);
  });

  test('sans aucun bar, ni le titre, ni le h1, ni la description n’en promettent un ; le premier écran mène à l’aide, et la page le dit une fois', async () => {
    for (const [chemin, aide, dit] of [[FR, 'Comment trouver un bar pour ces matchs', 'Pas encore de bar sur Baromatch'], [EN, 'How to find a bar showing them', 'No Paris bar on Baromatch yet']]) {
      const p = await pageDu(LUNDI, chemin);
      expect(`${p.titre} ${h1De(p)} ${p.description}`, chemin).not.toMatch(/(?<!\p{L})(?:bars?|pubs?|où|where)(?!\p{L})/iu);
      expect(p.contenu.match(/<section class="scene [\s\S]*?<\/section>/)[0], chemin).toContain(`<p class="scene__fait"><a href="#titre-ou">${aide}</a></p>`);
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
    expect(Number(lu(calendrier).match(/(\d+) matchs, à l’heure de Paris\./)[1])).toBe(calendrier.match(/<li>/g).length);
    // Vingt clubs, chacun avec le jour et l’heure de son prochain match.
    expect(chapitre(p, 'titre-clubs').match(/<small><time datetime="2026-12-(?:29|30)T(?:20:30|21:15):00\+01:00">m(?:ar|er)\.\u00A0(?:29|30)\u00A0déc\. (?:20:30|21:15)<\/time><\/small>/g)).toHaveLength(20);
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
        // L’écran : ce qui reste, et « encore » seulement quand un match de ces jours-là a commencé.
        const dates = datesDe(p).replace(/^(?:Pas de match|No matches)[^.]*\. /, '');
        const [ecrit, reste] = [Number(dates.match(/(\d+) match/)[1]), compter(nom, bornes(dates), aVenir)];
        expect(ecrit, `${chemin} : ${dates}`).toBe(reste);
        if (reste > 1) expect(/encore|left/.test(dates), `${chemin} : ${dates}`).toBe(compter(nom, bornes(dates)) > reste);
        // Le message : chaque match à venir entre ses deux dates, sur sa ligne (un seul match : sa ligne dit son jour).
        const [entete, ...envoyes] = messageDe(p).split('\n').slice(0, -1);
        expect(envoyes.length, `${chemin} : ${entete}`).toBe(joursDe(entete).length ? compter(nom, bornes(entete), aVenir) : 1);
        // Une rangée tient sur une ligne d’un petit téléphone.
        expect(rangeesDe(p).filter((x) => x.length > 47), chemin).toEqual([]);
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
    expect(conseils(en).map(([titre]) => titre)).toEqual(['Ask for your match, not “the football”.', 'Friday 1 January is a public holiday in France.', 'Brighton v Man United, Saturday at 1:30 pm.', 'Saturday at 4:00 pm: 5 matches at once.', 'Here for the 3 pm kick-offs?']);
    const semaine = await pageDu('2027-01-04 09:00', EN);
    expect(conseils(semaine).map(([titre]) => titre)).not.toContain('Here for the 3 pm kick-offs?');
  });

  test('une soirée d’Europe : l’heure où elle finit ; aucune chaîne, et la page le dit', async () => {
    const p = await pageDu(LUNDI, enFrancais('ligue-des-champions'));
    expect(conseils(p).at(-1)).toEqual(['Coup d’envoi à 21:00 : le match finit vers 23:00.', 'Demande jusqu’à quelle heure on y mange, et si le bar reste ouvert jusqu’au bout.']);
    expect(lu(chapitre(p, 'titre-ou'))).toContain('Baromatch ne donne pas la chaîne : demande au bar, il la connaît.');
    expect(lu(chapitre(await pageDu(LUNDI, EN), 'titre-ou'))).toContain('Baromatch does not give the TV channel: ask the bar, it will know.');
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
  test('un soir de match : combien, puis demain ; les matchs du soir devant, puis le week-end ; et le message a chaque jour entre ses deux dates', async () => {
    const mardi = await pageDu('2026-12-29 18:00', FR);
    expect(lignes(mardi).slice(0, 4)).toEqual(['2026-12-29T20:30 Tottenham Brighton', '2026-12-29T20:30 Hull City Leeds', '2026-12-29T21:15 Everton Man City', LE_WEEK_END[0]]);
    expect(rangeesDe(mardi)).toEqual(['Un match de Premier League ce soir ?', 'Oui : 3 matchs, à l’heure de Paris.', 'Puis 7 matchs mercredi.']);
    expect(programme(mardi).indexOf('horaires__question')).toBeLessThan(programme(mardi).indexOf('<table'));
    expect(mardi.contenu.indexOf('id="titre-avant"')).toBeLessThan(mardi.contenu.indexOf('id="titre-matchs"'));
    expect(messageDe(mardi)).toMatch(/^Premier League, du mardi 29 décembre au dimanche 3 janvier, heure de Paris :\n/);
    expect(messageDe(mardi).split('\n').filter((l) => l.startsWith('mer. 30, '))).toHaveLength(7);
    expect(rangeesDe(await pageDu('2026-12-29 18:00', EN))).toEqual(['Any Premier League matches tonight?', 'Yes: 3 matches, Paris time (UK + 1 hour).', 'Then 7 matches on Wednesday.']);
  });

  test('un samedi à 17 h : ce qui se joue déjà se dit, ce qui reste aussi, et le titre comme la description n’ont pas bougé depuis lundi', async () => {
    const [vendredi, samedi] = [await pageDu('2027-01-01 12:00', FR), await pageDu('2027-01-02 17:00', FR)];
    expect(questionDe(samedi)).toBe('Un match de Premier League ce soir ? Oui, à 18:30, heure de Paris. Déjà commencés : 5 matchs, à 16:00.');
    expect(programme(samedi)).toContain('<a href="#titre-commence">5\u00A0matchs</a>');
    expect(samedi.description).toBe('Du vendredi 1er au dimanche 3 janvier : les 10 matchs de Premier League, à l’heure de Paris. Premier coup d’envoi : Leeds – Everton, vendredi à 21:00.');
    expect([samedi.titre, h1De(samedi), samedi.description]).toEqual([vendredi.titre, h1De(vendredi), vendredi.description]);
    // En anglais, la liste a tous ses matchs : elle n’en doute jamais, un jour de match non plus.
    for (const quand of [LUNDI, '2027-01-02 17:00']) expect((await pageDu(quand, EN)).contenu, quand).not.toContain('it may not have every');
  });

  test('un dimanche avant une journée en semaine : le dernier match devant, la journée d’après entière, et le lundi, « cette semaine »', async () => {
    const dimanche = await pageDu('2027-01-03 16:17', FR);
    expect([h1De(dimanche), datesDe(dimanche)]).toEqual(['Premier League ce week-end', 'Du mardi 5 au jeudi 7 janvier 10 matchs']);
    expect(questionDe(dimanche)).toBe('Un match de Premier League ce soir ? Oui, à 17:30, heure de Paris. Déjà commencé : Chelsea – Newcastle, à 15:00.');
    expect(lignes(dimanche)[0]).toBe('2027-01-03T17:30 Man City Tottenham');
    // Un match, puis dix : une ligne chacun, ou « et 2 autres » au bout de la leur.
    expect(lignes(dimanche).reduce((n, l) => n + 1 + Number(l.match(/ et (\d+) autres$/)?.[1] ?? 0), 0)).toBe(11);
    expect(chapitres(dimanche).slice(0, 3)).toEqual([['titre-commence', 'Déjà commencé'], ['titre-avant', 'La fin du week-end'], ['titre-matchs', 'La prochaine journée de Premier League']]);
    // La Serie A, le même soir : un match, puis dix.
    expect(datesDe(await pageDu('2027-01-03 20:30', enFrancais('serie-a')))).toBe('Du mardi 5 au jeudi 7 janvier 10 matchs');
    // Tout est joué : la semaine qui vient, tout de suite, sans passer par « prochains matchs ».
    for (const quand of ['2027-01-03 20:30', '2027-01-04 09:00']) expect(h1De(await pageDu(quand, FR)), quand).toBe('Premier League cette semaine');
  });

  test('un week-end sans match ne se dit que si la page sait pourquoi : la trêve ; une journée manque peut-être aux données', async () => {
    expect(datesDe(await pageDu(LUNDI, enFrancais('bundesliga')))).toBe('Pas de match ce week-end : c’est la trêve. Du vendredi 8 au dimanche 10 janvier 9 matchs, à l’heure de Paris');
    // Ces données n’ont pas la Coupe d’Angleterre des 9 et 10 janvier : la page de Premier League n’invente pas pourquoi, et n’en dit rien.
    for (const chemin of [FR, EN]) expect(lu(programme(await pageDu('2027-01-04 09:00', chemin))), chemin).not.toMatch(/Pas de match|No matches/);
  });

  test('la trêve : le championnat dit quand il reprend, jusqu’à son premier match', async () => {
    const p = await pageDu(LUNDI, enFrancais('bundesliga'));
    expect([p.titre, h1De(p)]).toEqual(['Reprise de la Bundesliga : dates, programme et horaires', 'La reprise de la Bundesliga']);
    expect(p.description).toBe('La reprise de la Bundesliga : Dortmund – Mayence, vendredi 8 janvier à 20:30. Puis les 8 autres matchs, jusqu’au dimanche 10 janvier, à l’heure de Paris.');
    expect(questionDe(p)).toBe('Un match de Bundesliga ce soir ? Pas avant la reprise.');
    // La semaine où elle reprend : « ce week-end » dans le titre, la reprise dans le programme.
    const semaine = await pageDu('2027-01-04 09:00', enFrancais('bundesliga'));
    expect([h1De(semaine), chapitres(semaine)[0][1], questionDe(semaine)]).toEqual(['Bundesliga ce week-end', 'La reprise de la Bundesliga, jour par jour', 'Un match de Bundesliga ce soir ? Pas avant la reprise.']);
  });

  test('une soirée d’Europe : les clubs français d’abord, à la même minute ; les dix-huit matchs du dernier soir, tous', async () => {
    const soir = lignes(await pageDu(LUNDI, enFrancais('ligue-des-champions'))).filter((l) => l.startsWith('2027-01-19T21:00'));
    expect(soir[0]).toBe('2027-01-19T21:00 Lille Slovan Bratislava');
    expect(soir).toHaveLength(7);
    for (const chemin of [enFrancais('ligue-des-champions'), '/en/champions-league/']) {
      const dernier = await pageDu('2027-01-27 18:00', chemin);
      expect(lignes(dernier), chemin).toHaveLength(18);
      expect(questionDe(dernier), chemin).toMatch(/(?:Oui : 18 matchs, à l’heure de Paris|Yes: 18 matches, Paris time \(UK \+ 1 hour\))\.$/);
      // Une semaine avant, treize lignes : douze noms de plus que « et 16 autres ».
      const avant = lignes(await pageDu('2027-01-21 12:00', chemin));
      expect([avant.length, avant.at(-1).match(/(?:et|and) (\d+) (?:autres|more)$/)[1]], chemin).toEqual([13, '5']);
    }
  });

  test('une coupe d’Europe dont l’appli n’a que les matchs des clubs français : la page le dit partout, et ne se donne pas pour la soirée', async () => {
    const p = await pageDu(LUNDI, enFrancais('ligue-europa'));
    expect([p.titre, h1De(p)]).toEqual(['Ligue Europa : programme et horaires des clubs français', 'Ligue Europa, les clubs français']);
    expect(p.description).toBe('Jeudi 21 janvier : 2 matchs de clubs français en Ligue Europa, à l’heure de Paris. Premier coup d’envoi : Jagiellonia – OL, jeudi à 18:45.');
    expect(datesDe(p)).toBe('Jeudi 21 janvier 2 matchs de clubs français, à l’heure de Paris');
    expect(chapitres(p).map(([, titre]) => titre)).toEqual(expect.arrayContaining(['Les clubs français en Ligue Europa', 'Les clubs de ces matchs']));
    expect(lu(chapitre(p, 'titre-matchs'))).toContain('Baromatch suit ici les clubs français, pas encore les autres.');
    // Le soir même, la page ne dit pas combien de matchs se jouent : elle n’en connaît que deux sur dix-huit.
    const jeudi = await pageDu('2027-01-21 12:00', enFrancais('ligue-europa'));
    expect(questionDe(jeudi)).toBe('Un match de Ligue Europa ce soir ? Oui, plusieurs.');
    expect(lu(jeudi.contenu)).not.toContain('en même temps');
    const en = await pageDu(LUNDI, '/en/champions-league/');
    expect(lu(chapitre(en, 'titre-autres'))).toMatch(/^French clubs in the Europa League For now, Baromatch follows the French clubs only\./);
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
    expect([h1De(p), datesDe(p)]).toEqual(['Le prochain match de Liga', 'Lundi 4 janvier 1 match, à l’heure de Paris']);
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
    for (const p of (await siteDu(LUNDI)).pages) for (const [, balise, dedans] of p.contenu.matchAll(/<(span|div)[^>]* data-nosnippet>([\s\S]*?)<\/\1>/g)) expect(dedans, p.chemin).not.toContain(`<${balise}`);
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
        petit: Math.min(...[...document.querySelectorAll('.programme :is(td, th, .rangee)')].map((el) => parseFloat(getComputedStyle(el).fontSize))),
        bouton: visible(document.querySelector('.scene__bouton')), deborde: document.documentElement.scrollWidth - innerWidth,
      };
    });
  };

  for (const [largeur, hauteur] of [[320, 640], [360, 640], [375, 667], [390, 664], [412, 732], [1280, 720]]) {
    test(`${largeur} × ${hauteur} : chaque match de la journée et le bouton se voient sans défiler, une ligne chacun`, async ({ browser }) => {
      const { contexte, onglet } = await ouvrir(browser, largeur, hauteur);
      for (const chemin of PAGES) {
        const { lignes: nombre, petit, ...vu } = await ceQuiSeVoit(onglet, `${serveur.adresse}${chemin}`);
        expect(nombre, chemin).toBeGreaterThanOrEqual(8);
        expect(vu, chemin).toEqual({ cachees: [], doubles: [], bouton: true, deborde: 0 });
        expect(petit, `${chemin} : jamais plus petit que 13 px`).toBeGreaterThanOrEqual(13);
      }
      await contexte.close();
    });
  }

  // Un jour de match, la question passe devant, puis ses matchs, puis la journée d’après : tout cela, et le bouton, sur un téléphone ordinaire.
  // « Brentford – Crystal Palace et 2 autres » passait à deux lignes : un nom plus court porte alors la suite.
  test('un soir de match et un samedi à 17 h : une ligne chacun, dans les deux langues, et le bouton sans défiler', async ({ browser }) => {
    for (const quand of ['2026-12-29 18:00', '2027-01-02 17:00', '2027-01-03 16:17']) {
      const ici = mkdtempSync(path.join(tmpdir(), 'programme-en-mots-'));
      let le;
      try {
        await construireLeSiteDExemple(ici, { source: VRAIS_MATCHS, maintenant: paris(quand), contenu: chargerLeContenu(racine), rendu: null });
        le = await demarrerServeur(await portLibre(), -1, { dossier: ici });
        for (const [largeur, hauteur] of [[390, 664], [320, 640]]) {
          const { contexte, onglet } = await ouvrir(browser, largeur, hauteur);
          for (const chemin of [FR, EN]) {
            const { doubles, bouton, deborde } = await ceQuiSeVoit(onglet, `${le.adresse}${chemin}`);
            expect({ doubles, deborde }, `${quand}, ${chemin}, ${largeur} px`).toEqual({ doubles: [], deborde: 0 });
            if (largeur === 390) expect(bouton, `${quand}, ${chemin} : le bouton, sans défiler`).toBe(true);
          }
          await contexte.close();
        }
      } finally {
        await le?.arreter();
        rmSync(ici, { recursive: true, force: true });
      }
    }
  });

  // Deux jours que les autres tests ne voient pas : l’appli ouverte, où les liens des magasins remplacent le bouton ; et le dernier soir connu
  // d’une coupe, quand tous ses matchs ont commencé et que la page montre celui qui se joue, avec les mots d’un club. Leurs règles sont dans des
  // feuilles partagées : une règle oubliée, et ces mots s’écrivent en noir sur la nuit.
  test('l’appli ouverte, et le soir où les derniers matchs connus se jouent : chaque mot du premier écran se lit', async ({ browser }) => {
    test.setTimeout(90_000);
    const contenu = chargerLeContenu(racine);
    const ouverte = { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: 'https://apps.apple.com/fr/app/baromatch/id0000000000' } } };
    for (const [quoi, options, pages] of [
      ['l’appli ouverte', { maintenant: paris(LUNDI), contenu: ouverte }, [[FR, '.scene__etat a'], ['/matchs/club/psg/', '.scene__etat a']]],
      ['les derniers matchs se jouent', { maintenant: paris('2027-01-27 22:20'), contenu }, [[enFrancais('ligue-des-champions'), '.prochain__nom, .prochain__question, .prochain__reponse'], ['/en/champions-league/', '.prochain__nom, .prochain__question, .prochain__reponse']]],
    ]) {
      const ici = mkdtempSync(path.join(tmpdir(), 'programme-en-mots-'));
      let le;
      try {
        await construireLeSiteDExemple(ici, { source: VRAIS_MATCHS, rendu: null, ...options });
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

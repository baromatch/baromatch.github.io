// La journée qui vient d’une compétition, sans navigateur (generateur/journee.mjs) : ce qu’est « ce week-end » un lundi, un mercredi de
// championnat, un dimanche soir où il ne reste qu’un match ; où s’arrête une journée, jamais au milieu d’un jour ; ce que le titre annonce toute
// la semaine ; ce que dit un championnat quand une coupe prend le week-end, ou après sa trêve ; ses dates et ses horaires en mots, en français et
// en anglais ; les jours fériés. Des clubs d’une lettre : la règle ne connaît que des jours, des heures et qui joue ; et, à la fin, les vrais
// matchs du 19 décembre 2026 au 31 janvier 2027, toutes les trois heures.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { estFerie } from '../generateur/heure.mjs';
import { apresUneTreve, datesDuTour, desJours, horaires, horairesEnTexte, laJournee, lAnnonce, lesDates, lesToursAttendus, leTour, lHeurePleine, semaineDe, weekEndsDeCoupe, weekEndSansMatch } from '../generateur/journee.mjs';
import { racine } from './outils/environnement.mjs';

const club = (nom) => ({ cle: nom.toLowerCase(), court: nom, nom });
// « 2027-01-02 16:00 » : une heure de Paris en hiver.
const paris = (quand) => Date.parse(`${quand.replace(' ', 'T')}:00+01:00`);
const match = (quand, affiche, { competition = 'Premier League', statut = null, heureConfirmee = true } = {}) => {
  const [domicile, exterieur] = affiche.split(' - ').map(club);
  return { debut: paris(quand), domicile, exterieur, competition, statut, heureConfirmee, soirees: [], slug: `${domicile.cle}-${exterieur.cle}` };
};
const noms = (matchs) => matchs.map((m) => `${m.domicile.court}-${m.exterieur.court}`);
const LUNDI = paris('2026-12-28 14:10');

// La vraie fin de décembre, en petit : trois matchs mardi, un vendredi, deux samedi, un dimanche, puis la journée du mardi suivant.
const FIN_DECEMBRE = [
  match('2026-12-29 20:30', 'A - B'), match('2026-12-29 20:30', 'C - D'), match('2026-12-29 21:15', 'E - F'),
  match('2027-01-01 21:00', 'A - C'), match('2027-01-02 13:30', 'B - E'), match('2027-01-02 16:00', 'D - F'), match('2027-01-03 17:30', 'G - H'),
  match('2027-01-05 20:30', 'A - D'), match('2027-01-05 20:30', 'B - F'),
];

test.describe('la journée', () => {
  test('un lundi, « ce week-end » est celui qui vient ; ce qui se joue avant lui reste à part, rien n’est perdu', () => {
    const { moment, avant, devant, journee, apres } = laJournee(FIN_DECEMBRE, LUNDI);
    expect(moment).toBe('weekEnd');
    expect(noms(journee)).toEqual(['A-C', 'B-E', 'D-F', 'G-H']);
    expect(noms(avant)).toEqual(['A-B', 'C-D', 'E-F']);
    expect(devant, 'aucun match aujourd’hui : le premier écran commence par le week-end').toEqual([]);
    expect([...avant, ...journee, ...apres]).toEqual(FIN_DECEMBRE);
  });

  test('un soir de match, les matchs du soir passent devant, tous', () => {
    const { moment, devant, journee } = laJournee(FIN_DECEMBRE, paris('2026-12-29 18:00'));
    expect([moment, noms(devant), noms(journee)]).toEqual(['weekEnd', ['A-B', 'C-D', 'E-F'], ['A-C', 'B-E', 'D-F', 'G-H']]);
  });

  test('le lundi d’après finit le week-end quand ses clubs n’ont pas joué, et reste à part quand l’un d’eux a déjà joué', () => {
    const samediEtLundi = (lundi) => laJournee([match('2027-01-02 16:00', 'A - B'), match('2027-01-03 16:00', 'C - D'), match('2027-01-04 21:00', lundi)], LUNDI);
    expect(noms(samediEtLundi('E - F').journee)).toEqual(['A-B', 'C-D', 'E-F']);
    expect(noms(samediEtLundi('E - A').journee)).toEqual(['A-B', 'C-D']);
    expect(noms(samediEtLundi('E - A').apres)).toEqual(['E-A']);
    // Un lundi qui a les deux : il en est, entier. « Du samedi 2 au lundi 4 janvier, 4 matchs » : quatre matchs se jouent entre ces deux dates.
    const lundiMixte = [match('2027-01-02 16:00', 'A - B'), match('2027-01-03 16:00', 'C - D'), match('2027-01-04 18:30', 'A - C'), match('2027-01-04 21:00', 'E - F')];
    expect(noms(laJournee(lundiMixte, LUNDI).journee)).toEqual(['A-B', 'C-D', 'A-C', 'E-F']);
  });

  test('après une trêve, la journée s’arrête au premier club qui rejoue : du vendredi 8 au dimanche 10, jamais jusqu’au mardi 12', () => {
    const bundesliga = [match('2027-01-08 20:30', 'A - B'), match('2027-01-09 15:30', 'C - D'), match('2027-01-10 17:30', 'E - F'), match('2027-01-12 20:30', 'A - C')];
    const { moment, avant, journee, apres } = laJournee(bundesliga, LUNDI);
    expect([moment, noms(avant), noms(journee), noms(apres)]).toEqual(['prochains', [], ['A-B', 'C-D', 'E-F'], ['A-C']]);
    // Et jamais plus de quatre jours, même entre clubs différents.
    const espaces = laJournee([match('2027-01-08 20:30', 'A - B'), match('2027-01-09 20:30', 'C - D'), match('2027-01-14 20:30', 'E - F')], LUNDI);
    expect([noms(espaces.journee), noms(espaces.apres)]).toEqual([['A-B', 'C-D'], ['E-F']]);
  });

  test('deux matchs d’ici dimanche, aucun week-end : « cette semaine », jusqu’à dimanche', () => {
    const europe = [match('2026-12-29 21:00', 'A - B', { competition: 'Ligue des champions' }), match('2026-12-30 21:00', 'C - D', { competition: 'Ligue des champions' }), match('2027-01-19 21:00', 'A - C', { competition: 'Ligue des champions' })];
    const { moment, journee, apres } = laJournee(europe, LUNDI);
    expect([moment, noms(journee), noms(apres)]).toEqual(['semaine', ['A-B', 'C-D'], ['A-C']]);
  });

  test('le dernier match d’une journée, le dimanche soir : il passe devant, et la journée qui vient est la suivante', () => {
    const matchs = [match('2027-01-03 20:45', 'Lens - PSG'), match('2027-01-15 20:45', 'A - B'), match('2027-01-16 17:00', 'C - D')];
    for (const quand of ['2027-01-03 20:30', '2027-01-02 23:30']) {
      const { moment, devant, journee, apres } = laJournee(matchs, paris(quand));
      expect([moment, noms(devant), noms(journee), noms(apres)], quand).toEqual(['prochains', ['Lens-PSG'], ['A-B', 'C-D'], []]);
    }
    // Le seul match connu est la journée, à lui seul.
    const seul = laJournee([matchs[0]], paris('2027-01-03 20:30'));
    expect([noms(seul.devant), noms(seul.journee)]).toEqual([[], ['Lens-PSG']]);
  });

  test('la fin d’une journée entamée, trois matchs au plus : devant ; et la journée d’après, entière, même deux jours plus tard et entre d’autres clubs', () => {
    // Le dimanche 3 janvier 2027 de Premier League : un match reste, et la journée suivante va du mardi au jeudi. Elle se collait à lui.
    const joues = [match('2027-01-02 16:00', 'A - B'), match('2027-01-02 16:00', 'C - D'), match('2027-01-03 15:00', 'I - J')];
    const suite = [match('2027-01-05 20:30', 'A - C'), match('2027-01-05 20:30', 'I - B'), match('2027-01-06 20:30', 'J - D'), match('2027-01-06 20:30', 'G - L'), match('2027-01-07 21:00', 'H - K')];
    const dernier = match('2027-01-03 17:30', 'G - H');
    const dimanche = laJournee([dernier, ...suite], paris('2027-01-03 16:17'), [...joues, dernier, ...suite]);
    expect([dimanche.moment, noms(dimanche.devant), noms(dimanche.journee), noms(dimanche.apres)]).toEqual(['prochains', ['G-H'], noms(suite), []]);
    // Le dimanche soir et le lundi d’une même journée : tous les deux devant, la suivante derrière.
    const [lundi, ...dApres] = [match('2027-01-04 21:00', 'K - L'), match('2027-01-08 21:00', 'A - D'), match('2027-01-09 21:00', 'B - C')];
    const finEnDeux = laJournee([dernier, lundi, ...dApres], paris('2027-01-03 16:17'), [...joues, dernier, lundi, ...dApres]);
    expect([noms(finEnDeux.devant), noms(finEnDeux.journee)]).toEqual([['G-H', 'K-L'], ['A-D', 'B-C']]);
    // Plus de trois matchs encore à jouer : c’est toujours la journée. « Encore 5 matchs » le samedi, quand d’autres ont commencé ce jour-là ;
    // le dimanche matin, « 4 matchs » : il s’en joue quatre à cette date.
    const reste = [match('2027-01-02 18:30', 'M - N'), ...[1, 2, 3].map((n) => match('2027-01-03 15:00', `M${n} - N${n}`)), dernier, ...suite];
    const tous = [...joues.slice(0, 2), ...reste];
    const [samedi, matin] = [laJournee(reste, paris('2027-01-02 17:00'), tous), laJournee(reste.slice(1), paris('2027-01-03 09:00'), tous)];
    expect([samedi.moment, samedi.entamee, samedi.journee.length, noms(samedi.devant), noms(samedi.suite)]).toEqual(['weekEnd', true, 5, [], noms(suite)]);
    expect([matin.moment, matin.entamee, matin.journee.length]).toEqual(['weekEnd', false, 4]);
    expect(laJournee(FIN_DECEMBRE, LUNDI).entamee, 'aucun de ses matchs n’a commencé').toBe(false);
  });

  test('un samedi à 17 h, trois matchs viennent et cinq se jouent : c’est encore la journée, pas sa fin', () => {
    const enCours = [1, 2, 3, 4, 5].map((n) => match('2027-01-02 16:00', `M${n} - N${n}`));
    const viennent = [match('2027-01-02 18:30', 'A - B'), match('2027-01-03 15:00', 'C - D'), match('2027-01-03 17:30', 'E - F')];
    const suite = [match('2027-01-05 20:30', 'A - C'), match('2027-01-06 20:30', 'B - D')];
    const tous = [match('2027-01-02 13:30', 'G - H'), ...enCours, ...viennent, ...suite];
    const dit = (commences) => { const { moment, devant, journee } = laJournee([...viennent, ...suite], paris('2027-01-02 17:00'), tous, { commences }); return [moment, noms(devant), noms(journee)]; };
    expect(dit(enCours)).toEqual(['weekEnd', [], ['A-B', 'C-D', 'E-F']]);
    // Les cinq sont joués : la fin du week-end devant, et la journée d’après entière.
    expect(dit([])).toEqual(['prochains', ['A-B', 'C-D', 'E-F'], ['A-C', 'B-D']]);
  });

  test('les quelques matchs d’une coupe, tous ensemble, d’une date à l’autre ; joués, la date qui reste', () => {
    const europe = (quand, affiche) => match(quand, affiche, { competition: 'Ligue Europa' });
    const matchs = [europe('2027-01-21 18:45', 'A - OL'), europe('2027-01-21 21:00', 'B - OM'), europe('2027-01-28 21:00', 'OM - C'), europe('2027-01-28 21:00', 'OL - D')];
    const { journee, avant, apres } = laJournee(matchs, LUNDI, matchs, { ensemble: true });
    expect([noms(journee), avant, apres]).toEqual([noms(matchs), [], []]);
    expect(noms(laJournee(matchs, LUNDI).journee), 'sans cela, la première date seule').toEqual(['A-OL', 'B-OM']);
    expect(noms(lAnnonce(matchs, LUNDI, { ensemble: true }).journee)).toEqual(noms(matchs));
    expect(noms(lAnnonce(matchs, paris('2027-01-22 09:00'), { ensemble: true }).journee)).toEqual(['OM-C', 'OL-D']);
  });

  test('ce que le titre annonce : la journée entière, du lundi à son dernier coup de sifflet, matchs joués compris', () => {
    const semaine = [...FIN_DECEMBRE.slice(0, 7), match('2027-01-09 16:00', 'A - B'), match('2027-01-10 16:00', 'C - D')];
    const dit = (quand, matchs = semaine) => { const { moment, avant, journee } = lAnnonce(matchs, paris(quand)); return [moment, noms(avant), noms(journee)]; };
    // Le dimanche soir, tout est joué : l’annonce le dit, et ne change qu’à minuit.
    for (const [quand, jouee] of [['2026-12-28 09:00', false], ['2027-01-03 19:30', false], ['2027-01-03 21:00', true], ['2027-01-04 00:05', false]]) expect(lAnnonce(semaine, paris(quand)).jouee, quand).toBe(jouee);
    const leWeekEnd = ['A-C', 'B-E', 'D-F', 'G-H'];
    for (const quand of ['2026-12-28 09:00', '2026-12-29 21:00', '2026-12-29 23:10']) expect(dit(quand), quand).toEqual(['weekEnd', ['A-B', 'C-D', 'E-F'], leWeekEnd]);
    // Les matchs d’avant sont joués : le week-end seul, le même jusqu’à dimanche minuit, son dernier match joué ou pas.
    for (const quand of ['2026-12-30 09:00', '2027-01-01 22:00', '2027-01-02 17:00', '2027-01-03 16:17', '2027-01-03 19:30', '2027-01-03 21:00', '2027-01-03 23:59']) expect(dit(quand), quand).toEqual(['weekEnd', [], leWeekEnd]);
    // À minuit, la semaine qui vient ; jamais « prochains matchs » pour une nuit.
    expect(dit('2027-01-04 00:05')).toEqual(['weekEnd', [], ['A-B', 'C-D']]);
    // Une journée en semaine derrière : « cette semaine ». Un week-end sans aucun match : le prochain connu.
    expect(dit('2027-01-04 00:05', FIN_DECEMBRE)).toEqual(['semaine', [], ['A-D', 'B-F']]);
    expect(dit('2027-01-10 21:00', [match('2027-01-05 20:30', 'A - B'), match('2027-01-16 16:00', 'A - C'), match('2027-01-17 16:00', 'B - D')])[0]).toBe('prochains');
    expect(lAnnonce([], LUNDI)).toEqual({ moment: 'prochains', jouee: false, journee: [], avant: [] });
  });

  test('un match reporté garde son jour, mais ne fait pas un week-end ; sans aucun match à jouer, pas de journée', () => {
    const reporte = match('2027-01-02 16:00', 'A - B', { statut: 'reporte' });
    const { moment, journee } = laJournee([match('2027-01-02 13:30', 'C - D'), reporte, match('2027-01-03 16:00', 'E - F')], LUNDI);
    expect([moment, noms(journee)]).toEqual(['weekEnd', ['C-D', 'A-B', 'E-F']]);
    expect(laJournee([reporte], LUNDI)).toEqual({ moment: 'prochains', journee: [], avant: [], devant: [], apres: [reporte], suite: [], entamee: false });
    expect(laJournee([], LUNDI).journee).toEqual([]);
  });

  test('la semaine en cours, à Paris : un lundi, un dimanche, et la nuit du dimanche au lundi', () => {
    expect(semaineDe(LUNDI)).toEqual({ aujourdhui: '2026-12-28', vendredi: '2027-01-01', dimanche: '2027-01-03', lundi: '2027-01-04' });
    expect(semaineDe(paris('2027-01-03 23:59')).dimanche).toBe('2027-01-03');
    expect(semaineDe(paris('2027-01-04 00:01')).dimanche).toBe('2027-01-10');
  });

  test('l’heure pleine : cinq matchs à la même minute ; une heure à confirmer et un match reporté n’en sont pas', () => {
    const samedi = ['A - B', 'C - D', 'E - F'].map((x) => match('2027-01-02 16:00', x));
    const { matchs } = lHeurePleine([match('2027-01-02 13:30', 'G - H'), ...samedi, match('2027-01-02 16:00', 'I - J', { heureConfirmee: false }), match('2027-01-02 16:00', 'K - L', { statut: 'annule' })]);
    expect(noms(matchs)).toEqual(['A-B', 'C-D', 'E-F']);
    expect(lHeurePleine([])).toBeNull();
  });
});

test.describe('un week-end sans match', () => {
  // Six clubs de Premier League, qui laissent le week-end des 9 et 10 janvier à la Coupe d’Angleterre.
  const championnat = [match('2026-12-30 20:30', 'A - B'), match('2027-01-02 16:00', 'C - D'), match('2027-01-06 20:30', 'E - F'), match('2027-01-16 13:30', 'A - C')];
  const coupe = (quand, affiche, competition = 'Coupe d’Angleterre') => match(quand, affiche, { competition });
  const avecLaCoupe = [...championnat, coupe('2027-01-08 20:30', 'A - X'), coupe('2027-01-09 16:00', 'Y - B')];

  test('une coupe l’explique : le week-end, la coupe, et ses matchs où joue un club du championnat', () => {
    const [seul, ...autres] = weekEndsDeCoupe('Premier League', avecLaCoupe, LUNDI);
    expect(autres).toEqual([]);
    expect(seul).toEqual({ samedi: '2027-01-09', dimanche: '2027-01-10', coupe: 'Coupe d’Angleterre', ceWeekEnd: false, siens: avecLaCoupe.slice(-2) });
    expect(weekEndsDeCoupe('Premier League', avecLaCoupe, paris('2027-01-04 09:00'))[0].ceWeekEnd).toBe(true);
  });

  test('sans coupe, avec un seul match de coupe ou des clubs d’ailleurs : la page ne dit rien, une journée manque peut-être aux données', () => {
    expect(weekEndsDeCoupe('Premier League', championnat, LUNDI)).toEqual([]);
    expect(weekEndsDeCoupe('Premier League', [...championnat, coupe('2027-01-09 16:00', 'A - X')], LUNDI)).toEqual([]);
    expect(weekEndsDeCoupe('Premier League', [...championnat, coupe('2027-01-09 16:00', 'X - Y'), coupe('2027-01-09 16:00', 'Z - W')], LUNDI)).toEqual([]);
    // Après le dernier match connu, la page ne sait pas ; et une coupe d’Europe n’a pas de week-end.
    expect(weekEndsDeCoupe('Premier League', avecLaCoupe.filter((m) => m.debut < paris('2027-01-15 00:00')), LUNDI)).toEqual([]);
    expect(weekEndsDeCoupe('Ligue des champions', avecLaCoupe.map((m) => ({ ...m, competition: 'Ligue des champions' })), LUNDI)).toEqual([]);
  });

  test('« Rien ce week-end » : jamais le dimanche soir d’une journée jouée, ni quand il reste un match le lundi', () => {
    expect(weekEndSansMatch('Premier League', championnat, paris('2027-01-03 21:00')), 'joué samedi').toBe(false);
    expect(weekEndSansMatch('Premier League', championnat, paris('2027-01-04 09:00'))).toBe(true);
    expect(weekEndSansMatch('Premier League', [...championnat, match('2027-01-11 21:00', 'B - D')], paris('2027-01-04 09:00')), 'un match le lundi').toBe(false);
    expect(weekEndSansMatch('Ligue des champions', [match('2027-01-19 21:00', 'A - B', { competition: 'Ligue des champions' })], LUNDI)).toBe(false);
  });

  test('« La reprise » : un championnat, après plus de treize jours sans match ; jamais après un seul week-end de coupe, ni pour une coupe d’Europe', () => {
    const trois = (competition, ...jours) => jours.map((quand) => match(quand, 'A - B', { competition }));
    const reprend = (matchs, quand) => apresUneTreve(matchs, matchs.find((m) => m.debut > quand), quand);
    expect(reprend(trois('Bundesliga', '2026-12-20 17:30', '2027-01-08 20:30'), LUNDI)).toBe(true);
    expect(reprend(trois('Premier League', '2027-01-07 21:00', '2027-01-16 13:30'), paris('2027-01-08 12:00')), 'un week-end de coupe').toBe(false);
    expect(reprend(trois('Bundesliga', '2026-12-20 17:30', '2027-01-08 20:30'), paris('2027-01-05 12:00')), 'la semaine où elle reprend, celle où on la cherche le plus').toBe(true);
    expect(reprend(trois('Bundesliga', '2026-12-20 17:30', '2027-01-08 20:30', '2027-01-09 15:30'), paris('2027-01-08 21:00')), 'son premier match joué').toBe(false);
    expect(reprend(trois('Ligue des champions', '2026-12-09 21:00', '2027-01-19 21:00'), LUNDI)).toBe(false);
    expect(reprend(trois('Ligue 1', '2027-08-13 20:45'), paris('2027-07-20 12:00')), 'une saison qui commence').toBe(true);
    expect(apresUneTreve([], null, LUNDI)).toBe(false);
  });
});

test.describe('les mots', () => {
  test('les dates d’une journée, dans les deux langues : un jour, deux, plusieurs, et d’un mois à l’autre', () => {
    const du = (...jours) => jours.map((jour, i) => match(`${jour} 20:00`, `A${i} - B${i}`));
    const dites = (...jours) => ['fr', 'en'].map((langue) => lesDates(du(...jours), langue));
    expect(dites('2027-01-27')).toEqual(['mercredi 27 janvier', 'Wednesday 27 January']);
    expect(dites('2027-01-02', '2027-01-03')).toEqual(['samedi 2 et dimanche 3 janvier', 'Saturday 2 and Sunday 3 January']);
    expect(dites('2027-01-01', '2027-01-02', '2027-01-03')).toEqual(['du vendredi 1er au dimanche 3 janvier', 'from Friday 1 to Sunday 3 January']);
    expect(dites('2027-01-29', '2027-01-30', '2027-02-01')).toEqual(['du vendredi 29 janvier au lundi 1er février', 'from Friday 29 January to Monday 1 February']);
    // Deux matchs le même jour : un jour.
    expect(dites('2027-01-27', '2027-01-27')[0]).toBe('mercredi 27 janvier');
  });

  const FR = { entetes: ['Jour', 'Heure', 'Match'] };
  const EN = { langue: 'en', entetes: ['Day', 'Time', 'Match'] };
  // Une ligne du tableau, telle qu’elle se voit, sans ce qui n’est dit qu’à un lecteur d’écran.
  const lignes = (html) => [...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(([, ligne]) => ligne.replace(/<span class="visuellement-cache">[^<]*<\/span>/g, '').replace(/<sup>er<\/sup>/, 'er').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|').replace(/^\||\|$/g, '')).slice(1);

  test('une ligne par match, toujours : son heure, la même que celle du dessus ou pas, et ses deux clubs ; le jour une fois, dit en entier à un lecteur d’écran', () => {
    const html = horaires([{ matchs: FIN_DECEMBRE.slice(3, 7) }], FR);
    expect(lignes(html)).toEqual(['ven. 1er|21:00|A – C', 'sam. 2|13:30|B – E', '16:00|D – F', 'dim. 3|17:30|G – H']);
    expect(html).toContain('<span class="visuellement-cache">Vendredi 1er janvier</span>');
    expect(html).toContain('<time datetime="2027-01-02T16:00:00+01:00">');
    // Dix-huit matchs à la même heure, le dernier soir de Ligue des champions : dix-huit lignes, dix-huit heures, écrites pareil. Une heure plus pâle se
    // lisait « annulé », et « et 5 autres » cachait un club à qui le cherche.
    const dixHuit = [...'ABCDEFGHIJKLMNOPQR'].map((x) => match('2027-01-27 21:00', `${x} - ${x}x`));
    const ensemble = horaires([{ matchs: dixHuit }], FR);
    expect(lignes(ensemble).map((l) => l.replace('mer. 27|', ''))).toEqual([...'ABCDEFGHIJKLMNOPQR'].map((x) => `21:00|${x} – ${x}x`));
    expect(ensemble.match(/<td><time datetime="2027-01-27T21:00:00\+01:00">21:00<\/time><\/td>/g)).toHaveLength(18);
    // Plusieurs groupes : un tableau chacun, sa phrase au-dessus ; un groupe vide ne laisse rien.
    const deux = horaires([{ matchs: [] }, { matchs: FIN_DECEMBRE.slice(0, 1) }, { titre: '<p>La suite</p>', matchs: FIN_DECEMBRE.slice(3, 4) }], FR);
    expect([deux.match(/<table/g).length, deux.indexOf('<p>La suite</p>') > deux.indexOf('</table>')]).toEqual([2, true]);
    expect(lignes(horaires([{ matchs: FIN_DECEMBRE.slice(3, 5) }], EN))).toEqual(['Fri 1|9:00 |pm|A v C', 'Sat 2|1:30 |pm|B v E']);
    // Une heure pas encore fixée se dit ; un match reporté n’y est pas, la feuille le dit.
    expect(lignes(horaires([{ matchs: [match('2027-01-02 16:00', 'A - B', { heureConfirmee: false }), match('2027-01-02 18:00', 'C - D', { statut: 'reporte' })] }], FR))).toEqual(['sam. 2|à confirmer|A – B']);
  });

  test('les mêmes lignes, en texte, pour la bande', () => {
    expect(horairesEnTexte(FIN_DECEMBRE.slice(3, 5))).toBe('ven. 1er, 21:00 A – C\nsam. 2, 13:30 B – E');
    expect(horairesEnTexte(FIN_DECEMBRE.slice(3, 4), 'en')).toBe('Fri 1, 9:00 pm A v C');
    // C’est l’heure qui est à confirmer, pas le match ; un match reporté ne s’envoie pas.
    const sansHeure = [match('2027-01-02 16:00', 'A - B', { heureConfirmee: false }), match('2027-01-02 18:00', 'C - D', { statut: 'reporte' })];
    expect([horairesEnTexte(sansHeure), horairesEnTexte(sansHeure, 'en')]).toEqual(['sam. 2, heure à confirmer : A – B', 'Sat 2, time to be confirmed: A v B']);
  });
});

test('le tour d’une coupe, le numéro d’une journée : celui dont les dates couvrent tous ces matchs ; une coupe à qui il en manque le garde, un championnat non', () => {
  const tours = [{ du: '2027-01-08', au: '2027-01-10', matchs: 3, fr: 'les 16es de finale' }, { du: '2027-02-02', au: '2027-02-04', matchs: 2, fr: 'les 8es de finale' }];
  const [un, deux, trois] = ['2027-01-08 21:00', '2027-01-09 18:00', '2027-01-10 21:10'].map((quand, i) => match(quand, `${'ABC'[i]} - ${'DEF'[i]}`, { competition: 'Coupe de France' }));
  const suivant = match('2027-02-03 21:00', 'A - B', { competition: 'Coupe de France' });
  expect(leTour(tours, [un, deux, trois]).fr).toBe('les 16es de finale');
  expect(leTour(tours, [un, deux]).fr, 'il en manque un').toBe('les 16es de finale');
  expect(leTour(tours, [suivant]).fr).toBe('les 8es de finale');
  // À cheval sur deux tours, hors de toute date, plus de matchs que le tour n’en compte, sans match : la page n’en dit rien.
  for (const matchs of [[trois, suivant], [match('2027-01-12 21:00', 'A - B', { competition: 'Coupe de France' })], [un, deux, trois, { ...trois, slug: 'g-h' }], []]) expect(leTour(tours, matchs)).toBeNull();
  // Un match reporté ne compte pas. Un championnat dont le compte n’y est pas a peut-être un match en retard : pas de numéro.
  const enLigue1 = [un, deux, trois].map((m) => ({ ...m, competition: 'Ligue 1' }));
  expect(leTour(tours, enLigue1)?.fr).toBe('les 16es de finale');
  expect(leTour(tours, enLigue1.slice(1))).toBeNull();
  expect(leTour(tours, [...enLigue1.slice(1), { ...enLigue1[0], statut: 'reporte' }])).toBeNull();
});

test('les tours que la liste n’a pas encore : le prochain et ceux d’après, jamais un tour joué, ni un tour dont elle a un match, ni un tour lointain', () => {
  const tours = [
    { du: '2027-01-08', au: '2027-01-11', matchs: 10, fr: 'la 19e journée' }, { du: '2027-01-15', au: '2027-01-18', matchs: 10, fr: 'la 20e journée' },
    { du: '2027-01-22', au: '2027-01-25', matchs: 10, fr: 'la 21e journée', weekEnd: true }, { du: '2027-04-20', au: '2027-04-22', matchs: 2, fr: 'les demi-finales' },
  ];
  const noms = (matchs, quand) => lesToursAttendus(tours, matchs, paris(quand)).map(({ fr }) => fr);
  const joue = match('2027-01-11 21:00', 'A - B');
  // Le soir du dernier match connu, la 19e est là, jouée : la page parle de la suite.
  expect(noms([joue], '2027-01-11 23:50')).toEqual(['la 20e journée', 'la 21e journée']);
  // Un tour entamé sans que la liste en ait un match : il est encore à dire, jusqu’à son dernier jour.
  expect(noms([joue], '2027-01-18 20:00')).toEqual(['la 20e journée', 'la 21e journée']);
  expect(noms([joue], '2027-01-19 08:00')).toEqual(['la 21e journée']);
  expect(noms([joue, match('2027-01-16 21:00', 'A - C')], '2027-01-12 08:00')).toEqual(['la 21e journée']);
  expect(noms([], '2027-01-26 08:00'), 'à plus de deux mois, trop tôt').toEqual([]);
});

test('les dates d’un tour, en toutes lettres : ses jours quand ils sont fixés, son week-end sinon', () => {
  const enMots = (tour, langue) => datesDuTour({ fr: 'la 20e journée', ...tour }, langue);
  expect(enMots({ du: '2027-01-15', au: '2027-01-18' })).toBe('du vendredi 15 au lundi 18 janvier');
  expect(enMots({ du: '2027-02-16', au: '2027-02-17' })).toBe('mardi 16 et mercredi 17 février');
  expect(enMots({ du: '2027-02-18', au: '2027-02-18' })).toBe('jeudi 18 février');
  // Le vendredi et le lundi y sont, pour reconnaître ses matchs quand ils arrivent : la page ne dit que le week-end.
  expect(enMots({ du: '2027-02-05', au: '2027-02-08', weekEnd: true })).toBe('le week-end des 6 et 7 février');
  expect(enMots({ du: '2027-01-29', au: '2027-02-01', weekEnd: true })).toBe('le week-end des 30 et 31 janvier');
  expect(enMots({ du: '2027-02-26', au: '2027-03-01', weekEnd: true }, 'en')).toBe('the weekend of 27 and 28 February');
});

test('les onze jours fériés de France, ceux qui suivent Pâques compris', () => {
  const attendus = {
    2026: '01-01 04-06 05-01 05-08 05-14 05-25 07-14 08-15 11-01 11-11 12-25',
    2027: '01-01 03-29 05-01 05-06 05-08 05-17 07-14 08-15 11-01 11-11 12-25',
    2028: '01-01 04-17 05-01 05-08 05-25 06-05 07-14 08-15 11-01 11-11 12-25',
  };
  for (const [annee, jours] of Object.entries(attendus)) {
    const feries = [];
    for (let t = Date.UTC(Number(annee), 0, 1); t < Date.UTC(Number(annee) + 1, 0, 1); t += 86_400_000) if (estFerie(new Date(t).toISOString().slice(0, 10))) feries.push(new Date(t).toISOString().slice(5, 10));
    expect(feries.join(' '), annee).toBe(jours);
  }
});

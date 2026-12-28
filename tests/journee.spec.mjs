// La journée qui vient d’une compétition, sans navigateur (generateur/journee.mjs) : ce qu’est « ce week-end » un lundi, un mercredi de
// championnat, un dimanche soir où il ne reste qu’un match ; où s’arrête une journée, jamais au milieu d’un jour ; ce que le titre annonce toute
// la semaine ; ce que dit un championnat quand une coupe prend le week-end, ou après sa trêve ; ses dates et ses horaires en mots, en français et
// en anglais ; les jours fériés. Des clubs d’une lettre : la règle ne connaît que des jours, des heures et qui joue ; et, à la fin, les vrais
// matchs du 19 décembre 2026 au 31 janvier 2027, toutes les trois heures.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { estFerie } from '../generateur/heure.mjs';
import { apresUneTreve, desJours, horaires, horairesEnTexte, laJournee, lAnnonce, lesDates, lHeurePleine, semaineDe, weekEndsDeCoupe, weekEndSansMatch } from '../generateur/journee.mjs';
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
    expect([samedi.moment, samedi.entamee, samedi.journee.length, noms(samedi.devant)]).toEqual(['weekEnd', true, 5, []]);
    expect([matin.moment, matin.entamee, matin.journee.length]).toEqual(['weekEnd', false, 4]);
    expect(laJournee(FIN_DECEMBRE, LUNDI).entamee, 'aucun de ses matchs n’a commencé').toBe(false);
  });

  test('ce que le titre annonce : la journée entière, du lundi à son dernier coup de sifflet, matchs joués compris', () => {
    const semaine = [...FIN_DECEMBRE.slice(0, 7), match('2027-01-09 16:00', 'A - B'), match('2027-01-10 16:00', 'C - D')];
    const dit = (quand, matchs = semaine) => { const { moment, avant, journee } = lAnnonce(matchs, paris(quand)); return [moment, noms(avant), noms(journee)]; };
    const leWeekEnd = ['A-C', 'B-E', 'D-F', 'G-H'];
    for (const quand of ['2026-12-28 09:00', '2026-12-29 21:00', '2026-12-29 23:10']) expect(dit(quand), quand).toEqual(['weekEnd', ['A-B', 'C-D', 'E-F'], leWeekEnd]);
    // Les matchs d’avant sont joués : le week-end seul, le même jusqu’à la fin de son dernier match.
    for (const quand of ['2026-12-30 09:00', '2027-01-01 22:00', '2027-01-02 17:00', '2027-01-03 16:17', '2027-01-03 19:30']) expect(dit(quand), quand).toEqual(['weekEnd', [], leWeekEnd]);
    // Le dimanche soir, tout est joué : la semaine qui vient, tout de suite ; jamais « prochains matchs » pour une nuit.
    expect(dit('2027-01-03 21:00')).toEqual(['weekEnd', [], ['A-B', 'C-D']]);
    expect(dit('2027-01-04 09:00')).toEqual(['weekEnd', [], ['A-B', 'C-D']]);
    // Une journée en semaine derrière : « cette semaine ». Un week-end sans aucun match n’est pas « joué » : le titre attend lundi.
    expect(dit('2027-01-03 21:00', FIN_DECEMBRE)).toEqual(['semaine', [], ['A-D', 'B-F']]);
    expect(dit('2027-01-10 21:00', [match('2027-01-05 20:30', 'A - B'), match('2027-01-16 16:00', 'A - C'), match('2027-01-17 16:00', 'B - D')])[0]).toBe('prochains');
    expect(lAnnonce([], LUNDI)).toEqual({ moment: 'prochains', journee: [], avant: [] });
  });

  test('un match reporté garde son jour, mais ne fait pas un week-end ; sans aucun match à jouer, pas de journée', () => {
    const reporte = match('2027-01-02 16:00', 'A - B', { statut: 'reporte' });
    const { moment, journee } = laJournee([match('2027-01-02 13:30', 'C - D'), reporte, match('2027-01-03 16:00', 'E - F')], LUNDI);
    expect([moment, noms(journee)]).toEqual(['weekEnd', ['C-D', 'A-B', 'E-F']]);
    expect(laJournee([reporte], LUNDI)).toEqual({ moment: 'prochains', journee: [], avant: [], devant: [], apres: [reporte], entamee: false });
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

  test('une coupe l’explique : le week-end, la coupe et le retour', () => {
    const [seul, ...autres] = weekEndsDeCoupe('Premier League', avecLaCoupe, LUNDI);
    expect(autres).toEqual([]);
    expect(seul).toEqual({ samedi: '2027-01-09', dimanche: '2027-01-10', coupe: 'Coupe d’Angleterre', retour: paris('2027-01-16 13:30'), ceWeekEnd: false });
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

  const FR = { entetes: ['Jour', 'Heure', 'Match'], autres: (n) => `et ${n} autres` };
  const EN = { langue: 'en', entetes: ['Day', 'Time', 'Match'], autres: (n) => `and ${n} others` };
  // Une ligne du tableau, telle qu’elle se voit, sans ce qui n’est dit qu’à un lecteur d’écran.
  const lignes = (html) => [...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(([, ligne]) => ligne.replace(/<span class="visuellement-cache">[^<]*<\/span>/g, '').replace(/<sup>er<\/sup>/, 'er').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|').replace(/^\||\|$/g, '')).slice(1);

  test('une ligne par match : le jour une fois, l’heure une fois, et tout est dit à un lecteur d’écran', () => {
    const html = horaires([{ matchs: FIN_DECEMBRE.slice(3, 7) }], FR);
    expect(lignes(html)).toEqual(['ven. 1er|21:00|A – C', 'sam. 2|13:30|B – E', '16:00|D – F', 'dim. 3|17:30|G – H']);
    expect(html).toContain('<span class="visuellement-cache">Vendredi 1er janvier</span>');
    expect(html).toContain('<time datetime="2027-01-02T16:00:00+01:00">');
    // La même heure se redit à chaque ligne, plus pâle : qui cherche son club la lit à côté de lui.
    const ensemble = horaires([{ matchs: ['A - B', 'C - D'].map((x) => match('2027-01-02 16:00', x)) }], FR);
    expect(lignes(ensemble)).toEqual(['sam. 2|16:00|A – B', '16:00|C – D']);
    expect(ensemble.match(/<td class="horaires__idem">/g)).toHaveLength(1);
    expect(lignes(horaires([{ matchs: FIN_DECEMBRE.slice(3, 5) }], EN))).toEqual(['Fri 1|9:00 |pm|A v C', 'Sat 2|1:30 |pm|B v E']);
    // Une heure pas encore fixée se dit ; un match reporté n’y est pas, la feuille le dit.
    expect(lignes(horaires([{ matchs: [match('2027-01-02 16:00', 'A - B', { heureConfirmee: false }), match('2027-01-02 18:00', 'C - D', { statut: 'reporte' })] }], FR))).toEqual(['sam. 2|à confirmer|A – B']);
  });

  // Dix-huit matchs de Ligue des champions en deux soirs : le premier soir en entier, le second résumé, les clubs suivis d’abord.
  const NEUF = [...'ABCDEFGHI'];
  const soir = (jour, n, heure = '21:00') => [...NEUF, ...NEUF.map((x) => `${x}${x}`)].slice(0, n).map((x) => match(`${jour} ${heure}`, `${x}${jour.slice(-1)} - ${x}x`));
  test('plus de treize lignes : la dernière heure se résume, autant de noms que l’écran en porte, les clubs suivis d’abord, « et 5 autres »', () => {
    const matchs = [...soir('2027-01-19', 9), ...soir('2027-01-20', 9)];
    const html = horaires([{ matchs }], { ...FR, suivi: (m) => m.domicile.court === 'E0' });
    expect(lignes(html)).toHaveLength(13);
    // Un match par ligne, toujours : une ligne qui en porterait deux passerait à la suivante selon la largeur des lettres.
    expect(lignes(html).slice(-4)).toEqual(['mer. 20|21:00|E0 – Ex', '21:00|A0 – Ax', '21:00|B0 – Bx', '21:00|C0 – Cx et 5 autres']);
    // Le dernier soir, dix-huit matchs à la même heure : une semaine avant, douze ou treize noms, jamais « et 16 autres ».
    const dixHuit = lignes(horaires([{ matchs: soir('2027-01-27', 18) }], FR));
    expect([dixHuit.length, dixHuit.at(-1)]).toEqual([13, '21:00|DD7 – DDx et 5 autres']);
    // « Et 2 autres » suit un nom assez court pour sa ligne : celui-là passe en dernier.
    const longs = ['Lens - PSG', 'Brentford - Crystal Palace', 'Nottingham Forest - Aston Villa', 'Mönchengladbach - Union Berlin'].map((x) => match('2027-01-27 21:00', x));
    expect(lignes(horaires([{ matchs: [...soir('2027-01-26', 11), ...longs] }], FR)).slice(-2)).toEqual(['mer. 27|21:00|Brentford – Crystal Palace', '21:00|Lens – PSG et 2 autres']);
    // Trois matchs à la même heure se disent tous ; quatorze matchs pour treize lignes : « et 2 autres », jamais « et 1 autre ».
    const trois = horaires([{ matchs: [...soir('2027-01-19', 9), ...soir('2027-01-20', 1, '18:45'), ...soir('2027-01-20', 3)] }], FR);
    expect(lignes(trois).slice(-3)).toEqual(['21:00|A0 – Ax', '21:00|B0 – Bx', '21:00|C0 – Cx']);
    expect(lignes(horaires([{ matchs: soir('2027-01-27', 14) }], FR)).at(-1)).toBe('21:00|CC7 – CCx et 2 autres');
  });

  test('les matchs du jour même ne se résument jamais ; un mercredi très chargé, le week-end ne garde qu’un nom par heure', () => {
    // Le dernier soir de Ligue des champions, chacun cherche le sien : les dix-huit y sont.
    expect(lignes(horaires([{ matchs: soir('2027-01-27', 18) }], { ...FR, aujourdhui: '2027-01-27' }))).toHaveLength(18);
    const ceSoir = { matchs: soir('2026-12-30', 7) };
    const weekEnd = { titre: '<p>Du vendredi 1er au dimanche 3 janvier</p>', matchs: [match('2027-01-01 21:00', 'Leeds - Everton'), match('2027-01-02 13:30', 'Brighton - Man United'), ...['Arsenal - Ipswich', 'Liverpool - Coventry', 'Brentford - Crystal Palace', 'Sunderland - Hull City', 'Fulham - Nottingham'].map((x) => match('2027-01-02 16:00', x)), match('2027-01-02 18:30', 'Bournemouth - Aston Villa'), match('2027-01-03 15:00', 'Chelsea - Newcastle'), match('2027-01-03 17:30', 'Man City - Tottenham')] };
    const html = horaires([ceSoir, weekEnd], { ...FR, aujourdhui: '2026-12-30' });
    const [avant, apres] = html.split('<p>Du vendredi 1er au dimanche 3 janvier</p>');
    expect(lignes(avant)).toHaveLength(7);
    expect(lignes(apres)).toEqual(['ven. 1er|21:00|Leeds – Everton', 'sam. 2|13:30|Brighton – Man United', '16:00|Arsenal – Ipswich et 4 autres', '18:30|Bournemouth – Aston Villa', 'dim. 3|15:00|Chelsea – Newcastle', '17:30|Man City – Tottenham']);
  });

  test('les mêmes lignes, en texte, pour la bande', () => {
    expect(horairesEnTexte([{ matchs: FIN_DECEMBRE.slice(3, 5) }], FR)).toBe('ven. 1er, 21:00 A – C\nsam. 2, 13:30 B – E');
    expect(horairesEnTexte([{ matchs: FIN_DECEMBRE.slice(3, 4) }], EN)).toBe('Fri 1, 9:00 pm A v C');
    // C’est l’heure qui est à confirmer, pas le match. Un message porte plus de lignes qu’un écran.
    const sansHeure = [{ matchs: [match('2027-01-02 16:00', 'A - B', { heureConfirmee: false })] }];
    expect([horairesEnTexte(sansHeure, FR), horairesEnTexte(sansHeure, EN)]).toEqual(['sam. 2, heure à confirmer : A – B', 'Sat 2, time to be confirmed: A v B']);
    expect(horairesEnTexte([{ matchs: soir('2027-01-27', 18) }], { ...FR, auPlus: 20 }).split('\n')).toHaveLength(18);
  });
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

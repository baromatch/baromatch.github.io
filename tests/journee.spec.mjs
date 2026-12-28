// La journée qui vient d’une compétition, sans navigateur (generateur/journee.mjs) : ce qu’est « ce week-end » un lundi, un mercredi de
// championnat, un dimanche soir où il ne reste qu’un match ; où s’arrête une journée ; ce que dit un championnat quand une coupe prend le
// week-end, ou après sa trêve ; ses dates et ses horaires en mots, en français et en anglais ; les jours fériés. Des clubs d’une lettre : la
// règle ne connaît que des jours, des heures et qui joue.
import { test, expect } from '@playwright/test';
import { estFerie } from '../generateur/heure.mjs';
import { apresUneTreve, horaires, horairesEnTexte, laJournee, lesDates, lHeurePleine, semaineDe, weekEndsDeCoupe, weekEndSansMatch } from '../generateur/journee.mjs';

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

  test('un match reporté garde son jour, mais ne fait pas un week-end ; sans aucun match à jouer, pas de journée', () => {
    const reporte = match('2027-01-02 16:00', 'A - B', { statut: 'reporte' });
    const { moment, journee } = laJournee([match('2027-01-02 13:30', 'C - D'), reporte, match('2027-01-03 16:00', 'E - F')], LUNDI);
    expect([moment, noms(journee)]).toEqual(['weekEnd', ['C-D', 'A-B', 'E-F']]);
    expect(laJournee([reporte], LUNDI)).toEqual({ moment: 'prochains', journee: [], avant: [], devant: [], apres: [reporte] });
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
    expect(reprend(trois('Bundesliga', '2026-12-20 17:30', '2027-01-08 20:30'), paris('2027-01-05 12:00')), 'elle reprend cette semaine').toBe(false);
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
    // La même heure n’est écrite qu’une fois, et dite à chaque ligne.
    const ensemble = horaires([{ matchs: ['A - B', 'C - D'].map((x) => match('2027-01-02 16:00', x)) }], FR);
    expect(lignes(ensemble)).toEqual(['sam. 2|16:00|A – B', 'C – D']);
    expect(ensemble.match(/16:00<\/(?:span><\/)?time>/g)).toHaveLength(2);
    expect(lignes(horaires([{ matchs: FIN_DECEMBRE.slice(3, 5) }], EN))).toEqual(['Fri 1|9:00 |pm|A v C', 'Sat 2|1:30 |pm|B v E']);
    // Une heure pas encore fixée se dit ; un match reporté n’y est pas, la feuille le dit.
    expect(lignes(horaires([{ matchs: [match('2027-01-02 16:00', 'A - B', { heureConfirmee: false }), match('2027-01-02 18:00', 'C - D', { statut: 'reporte' })] }], FR))).toEqual(['sam. 2|à confirmer|A – B']);
  });

  // Dix-huit matchs de Ligue des champions en deux soirs : le premier soir en entier, le second résumé, les clubs suivis d’abord.
  const NEUF = [...'ABCDEFGHI'];
  const soir = (jour, n, heure = '21:00') => NEUF.slice(0, n).map((x) => match(`${jour} ${heure}`, `${x}${jour.slice(-1)} - ${x}x`));
  test('plus de treize lignes : le dernier jour se résume, deux matchs par heure, les clubs suivis d’abord, « et 7 autres »', () => {
    const matchs = [...soir('2027-01-19', 9), ...soir('2027-01-20', 9)];
    const html = horaires([{ matchs }], { ...FR, suivi: (m) => m.domicile.court === 'E0' });
    expect(lignes(html)).toHaveLength(11);
    // Un match par ligne, toujours : une ligne qui en porterait deux passerait à la suivante selon la largeur des lettres.
    expect(lignes(html).slice(-2)).toEqual(['mer. 20|21:00|E0 – Ex', 'A0 – Ax et 7 autres']);
    // Trois matchs à la même heure se disent tous : « et 1 autre » ne serait pas plus court.
    const trois = horaires([{ matchs: [...soir('2027-01-19', 9), ...soir('2027-01-20', 1, '18:45'), ...soir('2027-01-20', 3)] }], FR);
    expect(lignes(trois).slice(-3)).toEqual(['21:00|A0 – Ax', 'B0 – Bx', 'C0 – Cx']);
  });

  test('les matchs du soir même ne se résument jamais ; un mercredi très chargé, le week-end ne garde qu’un nom par heure', () => {
    const ceSoir = { matchs: soir('2026-12-30', 7), entier: true };
    const weekEnd = { titre: '<p>Du vendredi 1er au dimanche 3 janvier</p>', matchs: [match('2027-01-01 21:00', 'Leeds - Everton'), match('2027-01-02 13:30', 'Brighton - Man United'), ...['Arsenal - Ipswich', 'Liverpool - Coventry', 'Brentford - Crystal Palace', 'Sunderland - Hull City', 'Fulham - Nottingham'].map((x) => match('2027-01-02 16:00', x)), match('2027-01-02 18:30', 'Bournemouth - Aston Villa'), match('2027-01-03 15:00', 'Chelsea - Newcastle'), match('2027-01-03 17:30', 'Man City - Tottenham')] };
    const html = horaires([ceSoir, weekEnd], FR);
    const [avant, apres] = html.split('<p>Du vendredi 1er au dimanche 3 janvier</p>');
    expect(lignes(avant)).toHaveLength(7);
    expect(lignes(apres)).toEqual(['ven. 1er|21:00|Leeds – Everton', 'sam. 2|13:30|Brighton – Man United', '16:00|Arsenal – Ipswich et 4 autres', '18:30|Bournemouth – Aston Villa', 'dim. 3|15:00|Chelsea – Newcastle', '17:30|Man City – Tottenham']);
  });

  test('les mêmes lignes, en texte, pour la bande', () => {
    expect(horairesEnTexte([{ matchs: FIN_DECEMBRE.slice(3, 5) }], FR)).toBe('ven. 1er, 21:00 A – C\nsam. 2, 13:30 B – E');
    expect(horairesEnTexte([{ matchs: FIN_DECEMBRE.slice(3, 4) }], EN)).toBe('Fri 1, 9:00 pm A v C');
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

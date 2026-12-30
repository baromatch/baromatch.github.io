// Le coin de la rue, sans navigateur (generateur/coin.mjs) : quel match est sur l’affiche, quels jours on propose, ce que la page dit de l’heure et
// des bars, la phrase à dire au téléphone et comment elle se lit. À chaque moment d’une soirée de championnat, d’une semaine, d’une trêve, et avec
// zéro, un ou plusieurs vrais bars. Les matchs sont ceux du 30 décembre 2026 ; les bars, inventés.
import { test, expect } from '@playwright/test';
import { leCoin, TEXTES_DU_COIN } from '../generateur/coin.mjs';

const CLES = { Arsenal: 'arsenal', Liverpool: 'liverpool', Chelsea: 'chelsea', 'Man United': 'man-united', 'Man City': 'man-city' };
const club = (court) => ({ cle: CLES[court] ?? court.toLowerCase().replaceAll(' ', '-'), court, nom: court });
// « 2027-01-02 16:00 » : une heure de Paris en hiver.
const paris = (quand) => Date.parse(`${quand.replace(' ', 'T')}:00+01:00`);
const bar = (nom, son = true) => ({ bar: { id: nom, nom, atouts: { sound: son } } });
const match = (quand, affiche, { statut = null, heureConfirmee = true, bars = [] } = {}) => {
  const [domicile, exterieur] = affiche.split(' - ').map(club);
  return { debut: paris(quand), domicile, exterieur, competition: 'Premier League', statut, heureConfirmee, soirees: bars, slug: `${domicile.cle}-${exterieur.cle}` };
};
const SUIVIS = ['liverpool', 'arsenal', 'man-united', 'man-city', 'chelsea'];
const SEMAINE = () => [
  match('2026-12-30 20:30', 'Coventry - Brentford'), match('2026-12-30 20:30', 'Fulham - Arsenal'), match('2026-12-30 20:30', 'Man United - Sunderland'),
  match('2026-12-30 21:15', 'Aston Villa - Liverpool'), match('2026-12-30 21:15', 'Ipswich - Chelsea'),
  match('2027-01-01 21:00', 'Leeds - Everton'),
  match('2027-01-02 13:30', 'Brighton - Man United'), match('2027-01-02 16:00', 'Arsenal - Ipswich'), match('2027-01-02 16:00', 'Liverpool - Coventry'),
  match('2027-01-03 17:30', 'Man City - Tottenham'), match('2027-01-05 20:30', 'Everton - Fulham'),
];
const coin = (quand, { langue = 'en', matchs = SEMAINE(), auMoinsUnBar = false } = {}) => leCoin(matchs, { maintenant: paris(quand), langue, suivis: SUIVIS, auMoinsUnBar });
const affiche = (c) => (c.match ? `${c.match.domicile.court}-${c.match.exterieur.court}` : null);
const APRES_MIDI = '2026-12-30 14:10';

test.describe('le match de l’affiche', () => {
  test('le prochain coup d’envoi ; à la même heure, le club le plus suivi ; jamais un match commencé', () => {
    expect(affiche(coin(APRES_MIDI))).toBe('Fulham-Arsenal');
    expect(affiche(coin('2026-12-30 20:29'))).toBe('Fulham-Arsenal');
    expect(affiche(coin('2026-12-30 20:30')), 'Arsenal a commencé : on ne court plus au bar pour lui').toBe('Aston Villa-Liverpool');
    expect(affiche(coin('2026-12-30 21:15')), 'tous commencés : le prochain jour qui en a').toBe('Leeds-Everton');
  });

  test('un match reporté n’est jamais sur l’affiche, ni compté dans son jour', () => {
    const matchs = SEMAINE().map((m) => (m.slug === 'fulham-arsenal' ? { ...m, statut: 'reporte' } : m));
    const c = coin(APRES_MIDI, { matchs });
    expect([affiche(c), c.jours[0].matchs.length]).toEqual(['Man United-Sunderland', 4]);
  });

  test('un vrai bar passe un match du jour : c’est lui, même s’il commence plus tard ; et entre deux, le premier', () => {
    const avec = (...slugs) => SEMAINE().map((m) => (slugs.includes(m.slug) ? { ...m, soirees: [bar('x')] } : m));
    expect(affiche(coin(APRES_MIDI, { matchs: avec('ipswich-chelsea') }))).toBe('Ipswich-Chelsea');
    expect(affiche(coin(APRES_MIDI, { matchs: avec('ipswich-chelsea', 'coventry-brentford') }))).toBe('Coventry-Brentford');
  });

  test('un bar qui ne passe que le match de samedi ne chasse pas ceux de ce soir : son jour le dit', () => {
    const matchs = SEMAINE().map((m) => (m.slug === 'arsenal-ipswich' ? { ...m, soirees: [bar('x'), bar('y')] } : m));
    const c = coin(APRES_MIDI, { matchs, auMoinsUnBar: true });
    expect(affiche(c)).toBe('Fulham-Arsenal');
    expect(c.jours.map((j) => j.sous)).toEqual(['5 matches', '1 match', '2 pubs', '1 match']);
    expect(c.verite).toBe('No pub listed here shows it: tap the sign, then ring.');
  });
});

test.describe('les jours', () => {
  test('les quatre prochains jours qui ont un match, le premier allumé, avec leur nombre de matchs', () => {
    expect(coin(APRES_MIDI).jours.map((j) => [j.jour, j.nom, j.sous, j.id])).toEqual([
      ['2026-12-30', 'Tonight', '5 matches', 'day-30-december'], ['2027-01-01', 'Fri 1', '1 match', 'day-1-january'], ['2027-01-02', 'Sat 2', '3 matches', 'day-2-january'], ['2027-01-03', 'Sun 3', '1 match', 'day-3-january'],
    ]);
    expect(coin(APRES_MIDI, { langue: 'fr' }).jours.map((j) => [j.nom, j.sous, j.id])).toEqual([
      ['Ce soir', '5 matchs', 'jour-30-decembre'], ['Ven. 1er', '1 match', 'jour-1er-janvier'], ['Sam. 2', '3 matchs', 'jour-2-janvier'], ['Dim. 3', '1 match', 'jour-3-janvier'],
    ]);
  });

  test('un jour qui commence avant 17 h est « aujourd’hui » ; à plus de six jours, le mois est dit', () => {
    expect(coin('2027-01-02 10:00').jours[0].nom).toBe('Today');
    expect(coin('2027-01-02 17:00', { matchs: [match('2027-01-02 18:30', 'Bournemouth - Aston Villa'), match('2027-01-16 16:00', 'Arsenal - Chelsea')] }).jours.map((j) => j.nom)).toEqual(['Tonight', 'Sat 16']);
    expect(coin('2027-01-02 17:00', { langue: 'fr', matchs: [match('2027-01-16 16:00', 'Arsenal - Chelsea')] }).jours.map((j) => j.nom)).toEqual(['Sam. 16']);
    // Le mois, quand on en change : le grand titre ne dit que celui du premier jour.
    const deFinJanvier = [match('2027-01-31 17:30', 'Man City - Arsenal'), match('2027-02-13 16:00', 'Arsenal - Chelsea')];
    expect(coin('2027-01-29 10:00', { matchs: deFinJanvier }).jours.map((j) => j.nom)).toEqual(['Sun 31', 'Sat 13 Feb']);
    expect(coin('2027-01-29 10:00', { langue: 'fr', matchs: deFinJanvier }).jours.map((j) => j.nom)).toEqual(['Dim. 31', 'Sam. 13 février']);
  });
});

test.describe('ce que la page dit du match', () => {
  test('le titre et la colonne disent son jour, et rien d’autre', () => {
    const lignes = (quand, options) => { const c = coin(quand, options); return [c.titre, c.colonne]; };
    expect(lignes(APRES_MIDI)).toEqual(['tonight in Paris', 'Ce soir à Paris']);
    expect(lignes('2027-01-02 10:00')).toEqual(['today in Paris', 'Aujourd’hui à Paris']);
    expect(lignes('2026-12-31 10:00')).toEqual(['Friday in Paris', 'Vendredi à Paris']);
    expect(lignes('2027-01-04 10:00', { matchs: [match('2027-01-16 16:00', 'Arsenal - Chelsea')] })).toEqual(['16 January in Paris', '16 janvier à Paris']);
    expect(lignes(APRES_MIDI, { langue: 'fr' })).toEqual(['ce soir à Paris', 'Ce soir à Paris']);
    expect(lignes('2027-01-04 10:00', { langue: 'fr', matchs: [match('2027-01-16 16:00', 'Arsenal - Chelsea')] })).toEqual(['le 16 janvier à Paris', '16 janvier à Paris']);
  });

  test('l’heure de Paris et celle du Royaume-Uni sont le même instant, l’hiver comme l’été ; le jour, seulement si le grand titre ne le dit pas déjà', () => {
    expect(coin(APRES_MIDI).heure).toBe('8:30 pm here, 7:30 pm in the UK.');
    expect(coin('2026-12-31 10:00').heure).toBe('9:00 pm here, 8:00 pm in the UK.');
    const ete = { ...match('2027-05-08 16:00', 'Arsenal - Chelsea'), debut: Date.parse('2027-05-08T14:00:00Z') };
    expect(leCoin([ete], { maintenant: Date.parse('2027-05-08T08:00:00Z'), langue: 'en', suivis: SUIVIS }).heure).toBe('4:00 pm here, 3:00 pm in the UK.');
    expect(coin(APRES_MIDI, { langue: 'fr' }).heure).toBe('À 20:30.');
    expect(coin('2026-12-31 10:00', { langue: 'fr' }).heure).toBe('À 21:00.');
    // Au-delà de six jours, le grand titre dit la date sans le jour de la semaine : il est ici.
    const auLoin = [match('2027-01-16 16:00', 'Arsenal - Chelsea')];
    expect(coin('2027-01-04 10:00', { matchs: auLoin }).heure).toBe('Saturday 16 January, 4:00 pm here, 3:00 pm in the UK.');
    expect(coin('2027-01-04 10:00', { matchs: auLoin, langue: 'fr' }).heure).toBe('Samedi 16 janvier à 16:00.');
  });

  test('une heure à confirmer se dit, sans en inventer une', () => {
    const matchs = [match('2027-01-02 16:00', 'Arsenal - Ipswich', { heureConfirmee: false })];
    expect(coin(APRES_MIDI, { matchs }).heure).toBe('Kick-off time to be confirmed.');
    expect(coin(APRES_MIDI, { matchs, langue: 'fr' }).heure).toBe('Heure à confirmer.');
  });

  test('zéro, un, plusieurs bars : la vérité d’abord ; « avec le son » seulement si chacun le dit', () => {
    const avec = (...bars) => coin(APRES_MIDI, { matchs: SEMAINE().map((m) => (m.slug === 'fulham-arsenal' ? { ...m, soirees: bars } : m)), auMoinsUnBar: bars.length > 0 });
    expect(avec().verite).toBe('No pub listed yet: tap the sign, then ring.');
    expect(avec(bar('x')).verite).toBe('One pub is showing it, with the sound on.');
    expect(avec(bar('x', false)).verite).toBe('One pub is showing it.');
    expect(avec(bar('x'), bar('y')).verite).toBe('2 pubs are showing it, with the sound on.');
    expect(avec(bar('x'), bar('y', false)).verite).toBe('2 pubs are showing it.');
    expect([avec().plaque, avec(bar('x')).plaque, avec(bar('x'), bar('y')).plaque]).toEqual([['Pubs', 'near you'], ['One pub', 'tonight'], ['2 pubs', 'tonight']]);
    const enFrancais = (...bars) => coin(APRES_MIDI, { langue: 'fr', matchs: SEMAINE().map((m) => (m.slug === 'fulham-arsenal' ? { ...m, soirees: bars } : m)), auMoinsUnBar: bars.length > 0 });
    expect(enFrancais().verite).toBe('Aucun bar n’a encore donné ses matchs ici : touche la plaque, puis appelle.');
    expect(enFrancais(bar('x')).verite).toBe('Un bar le diffuse, avec le son.');
    expect(enFrancais(bar('x'), bar('y')).plaque).toEqual(['2 bars', 'ce soir']);
  });

  test('les autres matchs du même jour : leur vrai nombre, et trois clubs qu’on cherche ; aucun quand il est seul', () => {
    expect(coin(APRES_MIDI).autres).toEqual({ combien: '4 more matches tonight:', clubs: 'Liverpool, Man United, Chelsea…', id: 'day-30-december' });
    expect(coin(APRES_MIDI, { langue: 'fr' }).autres.combien).toBe('4 autres matchs ce soir :');
    expect(coin('2026-12-31 10:00').autres).toBeNull();
    // Un autre jour, une date : « on Saturday », « le 16 janvier ».
    const deuxLe16 = [match('2027-01-16 16:00', 'Arsenal - Chelsea'), match('2027-01-16 18:30', 'Aston Villa - Man United')];
    const combien = (quand, langue) => coin(quand, { langue, matchs: deuxLe16 }).autres.combien;
    expect([combien('2027-01-14 10:00', 'en'), combien('2027-01-14 10:00', 'fr'), combien('2027-01-08 10:00', 'en'), combien('2027-01-08 10:00', 'fr')])
      .toEqual(['1 more match on Saturday:', '1 autre match samedi :', '1 more match on 16 January:', '1 autre match le 16 janvier :']);
    expect(coin('2027-01-02 10:00').autres.combien).toBe('2 more matches today:');
    expect(coin('2026-12-30 21:00', { matchs: SEMAINE() }).autres, 'un seul encore à venir ce soir').toEqual({ combien: '1 more match tonight:', clubs: 'Chelsea', id: 'day-30-december' });
  });

  test('ils tiennent sur une ligne de téléphone : un club de moins quand le jour est long', () => {
    for (const langue of ['fr', 'en']) {
      for (const { autres } of coin(APRES_MIDI, { langue }).ecrans.filter((ecran) => ecran.autres)) expect(`${autres.combien} ${autres.clubs}`.length, `${autres.combien} ${autres.clubs}`).toBeLessThanOrEqual(57);
    }
    const charge = [...SEMAINE(), match('2027-01-02 16:00', 'Brentford - Crystal Palace'), match('2027-01-02 16:00', 'Nottingham Forest - Fulham')];
    const [samedi] = coin(APRES_MIDI, { matchs: charge }).ecrans.filter((ecran) => ecran.match.slug.startsWith('arsenal-'));
    expect(samedi.autres).toEqual({ combien: '4 more matches on Saturday:', clubs: 'Liverpool, Man United…', id: 'day-2-january' });
  });
});

test.describe('la phrase à dire', () => {
  test('elle nomme le match et son jour ; « ce soir » seulement dès 17 h, le jour même', () => {
    const dire = (quand, options) => coin(quand, options).phrase?.dire;
    expect(dire(APRES_MIDI)).toBe('Bonjour, vous passez Fulham–Arsenal ce soir ?');
    expect(dire('2027-01-02 10:00')).toBe('Bonjour, vous passez Brighton–Man United aujourd’hui ?');
    expect(dire('2026-12-31 10:00')).toBe('Bonjour, vous passez Leeds–Everton vendredi ?');
    expect(coin(APRES_MIDI).phrase.sens).toBe('Hello, are you showing it tonight?');
    expect(coin('2027-01-02 10:00').phrase.sens).toBe('Hello, are you showing it today?');
    expect(coin('2026-12-31 10:00').phrase.sens).toBe('Hello, are you showing it on Friday?');
  });

  test('comment elle se lit : les mêmes mots, dans le même ordre, pour chaque jour qu’elle peut dire', () => {
    expect(coin(APRES_MIDI).phrase.seLit).toBe('bon-zhoor, voo pah-say … suh swahr');
    for (const jour of ['ce soir', 'aujourd’hui', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']) expect(TEXTES_DU_COIN.seLit[jour], jour).toMatch(/^[a-z]+(?:[- ][a-z]+)*$/);
    expect(coin(APRES_MIDI, { langue: 'fr' }).phrase.seLit, 'en français, personne n’en a besoin').toBeUndefined();
  });

  test('à plus de six jours, aucune : on n’appelle pas un bar deux semaines avant', () => {
    const matchs = [match('2027-01-16 16:00', 'Arsenal - Chelsea')];
    expect(coin('2027-01-10 10:00', { matchs }).phrase.dire).toContain('samedi');
    expect(coin('2027-01-09 10:00', { matchs }).phrase).toBeNull();
    expect(coin('2027-01-09 10:00', { matchs }).verite, 'ni « touche la plaque, puis appelle »').toBe('No pub listed yet.');
  });
});

test('aucun match annoncé : ni affiche, ni jour, ni phrase, et la page le dit', () => {
  for (const langue of ['fr', 'en']) {
    const c = coin(APRES_MIDI, { langue, matchs: [] });
    expect([c.match, c.jours, c.phrase, c.autres]).toEqual([null, [], null, null]);
    expect(c.heure).toBe(TEXTES_DU_COIN[langue].aucunMatch);
  }
});

// « Les matchs du week-end » à coller chez un autre, sans navigateur (generateur/week-end.mjs) : quel week-end, lesquels de ses matchs.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { HUIT, leWeekEnd, TEXTES_DU_WEEK_END } from '../generateur/week-end.mjs';
import { racine } from './outils/environnement.mjs';

const club = (nom) => ({ cle: nom.toLowerCase(), court: nom, nom });
const paris = (quand) => Date.parse(`${quand.replace(' ', 'T')}:00+01:00`);
const match = (quand, affiche, statut = null) => {
  const [domicile, exterieur] = affiche.split(' - ').map(club);
  return { debut: paris(quand), domicile, exterieur, competition: 'Ligue 1', statut, heureConfirmee: true, soirees: [], slug: `${domicile.cle}-${exterieur.cle}` };
};
const noms = (w) => w.matchs.map((m) => m.slug);
// Pour le calendrier, une petite liste suffit ; le nombre de matchs qu’il faut a son essai à lui.
const UN_SUFFIT = { assez: 1 };
const MATCHS = [
  match('2026-12-30 20:30', 'X - Y'), match('2027-01-01 21:00', 'A - B'), match('2027-01-02 17:00', 'C - D'), match('2027-01-03 20:45', 'E - F'),
  match('2027-01-04 21:00', 'G - H'), match('2027-01-09 21:00', 'I - J'),
];

test('du vendredi au dimanche : ni le mercredi, ni le lundi', () => {
  const w = leWeekEnd(MATCHS, paris('2026-12-30 13:00'), UN_SUFFIT);
  expect(noms(w)).toEqual(['a-b', 'c-d', 'e-f']);
  expect(w.jours.map((j) => j.jour)).toEqual(['2027-01-01', '2027-01-02', '2027-01-03']);
  expect([w.du, w.au, w.total]).toEqual(['2027-01-01', '2027-01-03', 3]);
});

test('le week-end reste entier jusqu’à la fin de son dernier match, puis laisse la place au suivant', () => {
  expect(noms(leWeekEnd(MATCHS, paris('2027-01-03 22:00'), UN_SUFFIT)), 'Le dernier match se joue : rien n’a disparu').toEqual(['a-b', 'c-d', 'e-f']);
  expect(noms(leWeekEnd(MATCHS, paris('2027-01-03 23:30'), UN_SUFFIT))).toEqual(['i-j']);
  expect(noms(leWeekEnd(MATCHS, paris('2027-01-04 09:00'), UN_SUFFIT))).toEqual(['i-j']);
});

test('le week-end suivant ne prend jamais la place d’un week-end vide : « du week-end » serait faux', () => {
  expect(leWeekEnd([match('2027-01-23 21:00', 'A - B')], paris('2027-01-05 09:00'), UN_SUFFIT)).toBeNull();
  expect(leWeekEnd([match('2027-01-23 21:00', 'A - B')], paris('2027-01-16 15:00'), UN_SUFFIT), 'Un samedi sans match : pas ceux du samedi d’après').toBeNull();
  expect(leWeekEnd([], paris('2027-01-05 09:00'), UN_SUFFIT)).toBeNull();
  expect(leWeekEnd(MATCHS, paris('2027-02-01 09:00'), UN_SUFFIT)).toBeNull();
});

test('la nuit du changement d’heure, le dimanche soir mène bien au week-end d’après', () => {
  const ete = (quand) => Date.parse(`${quand.replace(' ', 'T')}:00+02:00`);
  const autour = [match('2027-03-21 15:00', 'A - B'), { ...match('2027-03-28 15:00', 'C - D'), debut: ete('2027-03-28 15:00') }, { ...match('2027-04-04 15:00', 'E - F'), debut: ete('2027-04-04 15:00') }];
  expect(noms(leWeekEnd(autour, paris('2027-03-21 23:45'), UN_SUFFIT))).toEqual(['c-d']);
  expect(noms(leWeekEnd(autour, ete('2027-03-28 23:45'), UN_SUFFIT))).toEqual(['e-f']);
});

// Le 6 décembre 2026, les données ne connaissaient qu’un match du week-end : le texte aurait dit « Les matchs du week-end », un seul match, pour toujours.
test('huit matchs connus ou moins : rien à donner, une journée manque peut-être aux données', () => {
  const liste = (n) => Array.from({ length: n }, (_, i) => match(`2027-01-02 ${12 + i}:00`, `Z${i} - W${i}`));
  for (const n of [1, 3, HUIT]) expect(leWeekEnd(liste(n), paris('2026-12-30 13:00')), `${n} matchs`).toBeNull();
  const w = leWeekEnd(liste(HUIT + 1), paris('2026-12-30 13:00'));
  expect([w.matchs.length, w.total]).toEqual([HUIT, HUIT + 1]);
});

test('un match reporté ou annulé n’est ni montré ni compté', () => {
  const w = leWeekEnd([match('2027-01-02 15:00', 'A - B', 'reporte'), match('2027-01-02 17:00', 'C - D'), match('2027-01-02 19:00', 'E - F', 'annule')], paris('2026-12-30 13:00'), UN_SUFFIT);
  expect([noms(w), w.total]).toEqual([['c-d'], 1]);
});

test('huit matchs au plus, les plus suivis d’abord, dans l’ordre des heures ; le total dit tout', () => {
  const autres = Array.from({ length: 12 }, (_, i) => match(`2027-01-02 ${12 + Math.floor(i / 2)}:00`, `Z${i} - W${i}`));
  const w = leWeekEnd([...autres, match('2027-01-02 21:00', 'Q - Star'), match('2027-01-03 20:45', 'Star2 - Star')], paris('2026-12-30 13:00'), { suivis: ['star', 'star2'] });
  expect(w.matchs).toHaveLength(HUIT);
  expect(w.total).toBe(14);
  expect(noms(w).slice(-2)).toEqual(['q-star', 'star2-star']);
  expect(w.matchs.map((m) => m.debut)).toEqual(w.matchs.map((m) => m.debut).toSorted((a, b) => a - b));
});

test('le match du PSG, de l’OM ou de l’OL y est toujours, même un week-end de huit grandes affiches', () => {
  const grands = TEXTES_DU_WEEK_END.suivis.filter((cle) => !['psg', 'om', 'ol'].includes(cle));
  const affiches = Array.from({ length: HUIT }, (_, i) => match(`2027-01-02 ${12 + i}:00`, `${grands[2 * i]} - ${grands[2 * i + 1]}`));
  const w = leWeekEnd([...affiches, match('2027-01-01 20:45', 'Petit - psg'), match('2027-01-02 17:00', 'ol - Moyen'), match('2027-01-03 15:00', 'om - Autre')], paris('2026-12-30 13:00'));
  expect(noms(w)).toEqual(expect.arrayContaining(['petit-psg', 'ol-moyen', 'om-autre']));
  expect([w.matchs.length, w.total]).toEqual([HUIT, HUIT + 3]);
});

test('la page nomme les clubs que la règle garde d’office, et aucun autre', () => {
  const clubs = JSON.parse(readFileSync(path.join(racine, 'generateur/contenu/clubs.json'), 'utf8'));
  const nommes = Object.keys(clubs).filter((cle) => new RegExp(`(?<!\\p{L})${clubs[cle].court}(?!\\p{L})`, 'u').test(TEXTES_DU_WEEK_END.page.choix));
  expect(nommes.toSorted()).toEqual(TEXTES_DU_WEEK_END.toujours.toSorted());
});

test('chaque club suivi existe dans clubs.json, une seule fois', () => {
  const clubs = JSON.parse(readFileSync(path.join(racine, 'generateur/contenu/clubs.json'), 'utf8'));
  expect(TEXTES_DU_WEEK_END.suivis.filter((cle) => !clubs[cle])).toEqual([]);
  expect(new Set(TEXTES_DU_WEEK_END.suivis).size).toBe(TEXTES_DU_WEEK_END.suivis.length);
});

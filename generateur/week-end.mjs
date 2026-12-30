// « Les matchs du week-end », à coller sur le site d’un autre : quel week-end, et lesquels de ses matchs.
// - Un week-end va du vendredi au dimanche, à l’heure de Paris. Il reste entier jusqu’à la fin de son dernier match : un programme qui rétrécit
//   sous les yeux du lecteur, chez quelqu’un d’autre, se lirait comme une panne. Ensuite, le premier week-end qui a des matchs.
// - Au plus HUIT matchs : la page de l’autre reste la sienne. Les clubs les plus suivis d’abord (contenu/week-end.json), une affiche entre deux
//   d’entre eux devant ; puis dans l’ordre des coups d’envoi. « total » dit combien il y en a en tout.
// - Un match reporté ou annulé n’y est pas, et ne compte pas.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { jourDeParis } from './heure.mjs';
import { desJours, lesPlusSuivis, semaineDe } from './journee.mjs';
import { finDuMatch } from './scene.mjs';

export const HUIT = 8;
// La page qui le donne à copier (pour-ton-site.mjs).
export const CHEMIN_POUR_TON_SITE = '/matchs/pour-ton-site/';
export const TEXTES_DU_WEEK_END = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'week-end.json'), 'utf8'));

// { jours: [{ jour, matchs }], matchs, total }, ou null quand aucun week-end connu n’a de match.
export const leWeekEnd = (matchs, maintenant, { suivis = TEXTES_DU_WEEK_END.suivis, combien = HUIT } = {}) => {
  const duWeekEnd = matchs.filter((m) => !m.statut).map((m) => ({ m, ...semaineDe(m.debut) })).filter(({ aujourdhui, vendredi }) => aujourdhui >= vendredi);
  const pasFini = duWeekEnd.filter(({ m }) => finDuMatch(m) > maintenant).map(({ vendredi }) => vendredi).toSorted();
  if (!pasFini.length) return null;
  const tous = duWeekEnd.filter(({ vendredi }) => vendredi === pasFini[0]).map(({ m }) => m);
  const choisis = lesPlusSuivis(suivis)(tous).slice(0, combien).toSorted((a, b) => a.debut - b.debut || a.slug.localeCompare(b.slug));
  return { jours: desJours(choisis), matchs: choisis, total: tous.length, du: jourDeParis(choisis[0].debut), au: jourDeParis(choisis.at(-1).debut) };
};

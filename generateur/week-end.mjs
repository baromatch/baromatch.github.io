// « Les matchs du week-end », à coller sur le site d’un autre : quel week-end, et lesquels de ses matchs.
// - Un week-end va du vendredi au dimanche, à l’heure de Paris. C’est celui de cette semaine, entier jusqu’à la fin de son dernier match : un
//   programme qui rétrécit sous les yeux du lecteur, chez quelqu’un d’autre, se lirait comme une panne. Ensuite, le suivant ; jamais un autre.
// - Il faut PLUS de matchs que ceux qu’on montre. Une journée peut manquer aux données (un seul match connu, le 6 décembre 2026) : collé chez un
//   autre, « Les matchs du week-end » et ce seul match resteraient faux pour toujours. Sans assez de matchs, rien : la page le dit.
// - Au plus HUIT matchs : la page de l’autre reste la sienne. Ceux des clubs « toujours » y sont d’office, le week-end aurait-il dix grandes
//   affiches : la page le promet, et un club de supporters cherche d’abord le sien. Puis les clubs les plus suivis (« suivis »), une affiche
//   entre deux d’entre eux devant. Rangés dans l’ordre des coups d’envoi ; « total » dit combien il y en a en tout.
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

// { jours: [{ jour, matchs }], matchs, total }, ou null quand ce week-end n’a pas « assez » de matchs connus.
export const leWeekEnd = (matchs, maintenant, { suivis = TEXTES_DU_WEEK_END.suivis, toujours = TEXTES_DU_WEEK_END.toujours, combien = HUIT, assez = combien + 1 } = {}) => {
  const duWeekEndDe = (quand) => {
    const { vendredi } = semaineDe(quand);
    return matchs.filter((m) => !m.statut && semaineDe(m.debut).vendredi === vendredi && jourDeParis(m.debut) >= vendredi);
  };
  const celuiCi = duWeekEndDe(maintenant);
  const estFini = celuiCi.length > 0 && celuiCi.every((m) => finDuMatch(m) <= maintenant);
  // Par le lundi à midi, jamais par « sept jours plus tard » : la nuit du changement d’heure n’a pas vingt-quatre heures.
  const tous = estFini ? duWeekEndDe(Date.parse(`${semaineDe(maintenant).lundi}T12:00:00Z`)) : celuiCi;
  if (tous.length < assez) return null;
  const dOffice = (m) => [m.domicile.cle, m.exterieur.cle].some((cle) => toujours.includes(cle));
  const choisis = lesPlusSuivis(suivis)(tous).toSorted((a, b) => dOffice(b) - dOffice(a)).slice(0, combien).toSorted((a, b) => a.debut - b.debut || a.slug.localeCompare(b.slug));
  return { jours: desJours(choisis), matchs: choisis, total: tous.length, du: jourDeParis(choisis[0].debut), au: jourDeParis(choisis.at(-1).debut) };
};

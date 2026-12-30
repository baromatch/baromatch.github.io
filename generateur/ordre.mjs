// L’ordre des matchs, écrit une seule fois pour tout le site. L’alphabet n’y choisit jamais entre un club suivi et un autre.
// - dansLOrdre : une liste. Le premier coup d’envoi d’abord ; à la même heure, le plus attendu ici : un club de Paris (le site est celui
//   de Paris), les clubs les plus suivis en France, puis ceux de l’étranger ; l’adresse du match en dernier, pour que deux passages écrivent
//   la même page. dansLOrdreDe : la même liste, où les clubs d’un autre lecteur (une compétition, une page en anglais) passent d’abord.
// - enTete : un seul match, celui qu’une page met en avant, comme « Ce soir » s’ouvre. Un club suivi en France d’abord, puis un match où joue
//   un club suivi d’ailleurs, puis les autres ; entre eux, dansLOrdre. Une petite affiche de 18 h ne passe donc pas devant celle de 21 h. Une
//   page qui écrit « le prochain match » garde dansLOrdre : le prochain, c’est le premier coup d’envoi.
// - rangDeSuivi : la place d’un match par son club le plus suivi (0 : le PSG) ; sans club suivi, après tous.
// Les listes sont dans contenu/suivre.json : « clubs » (la France), puis « journee.dAbord » (l’étranger), chacune dans son ordre.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER_GENERATEUR } from './contenu.mjs';

const { clubs, journee } = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'suivre.json'), 'utf8'));
const EN_FRANCE = [...new Set(['psg', 'paris-fc', ...Object.keys(clubs).filter((cle) => !cle.startsWith('_'))])];
const SUIVIS = [...new Set([...EN_FRANCE, ...journee.dAbord])];
const rang = (m, liste) => Math.min(...[m.domicile.cle, m.exterieur.cle].map((cle) => liste.indexOf(cle)).filter((i) => i >= 0), liste.length);
const sansClubSuivi = (m) => Number(rang(m, SUIVIS) === SUIVIS.length);

export const rangDeSuivi = (m) => rang(m, SUIVIS);
export const dansLOrdreDe = (dAbord) => {
  const liste = [...new Set([...dAbord, ...SUIVIS])];
  return (a, b) => a.debut - b.debut || rang(a, liste) - rang(b, liste) || a.slug.localeCompare(b.slug);
};
export const dansLOrdre = dansLOrdreDe([]);
export const enTete = (a, b) => rang(a, EN_FRANCE) - rang(b, EN_FRANCE) || sansClubSuivi(a) - sansClubSuivi(b) || dansLOrdre(a, b);

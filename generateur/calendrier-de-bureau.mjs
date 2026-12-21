// L’objet de « Ton club dans ton agenda » : un calendrier de bureau, posé sur la table (agenda.css, .bloc) : un dos de carton, un
// bloc de feuilles, une bande agrafée. La page imprime la feuille du dessus : le jour du prochain match de Ligue 1, en très grand,
// son mois, ses deux disques et son heure. Une date, jamais « demain » : vraie à toute heure. Sans match au programme, la feuille
// ne porte que « Ligue 1 ». Toujours décoratif : la page dit le match à côté.
import { insigne, TAILLES } from './insigne.mjs';
import { heureDeParis, jourEnLettres } from './heure.mjs';
import { capitale, echapper as e } from './texte.mjs';

// La feuille : 300 unités sur 242. Le coin du bas, à droite, se soulève : rien ne s’y imprime.
const FEUILLE = '0 0 300 242';
const T = 58;
const disque = (club, x) => {
  const svg = insigne(club, { taille: TAILLES.liste, fond: 'light' });
  return svg ? `<g transform="translate(${x} 58)">${svg.replace(/^(<svg class="insigne") width="\d+" height="\d+"/, `$1 width="${T}" height="${T}"`)}</g>` : '';
};
const laFeuille = (match) => {
  if (!match) return '<text class="bloc__seul" x="150" y="140" text-anchor="middle">Ligue 1</text>';
  const [jour, numero, mois] = jourEnLettres(match.debut).split(' ');
  const disques = [disque(match.domicile, 174), disque(match.exterieur, 236)];
  return `<text class="bloc__mot" x="4" y="25">${e(capitale(jour))}</text><text class="bloc__mot" x="296" y="25" text-anchor="end">${e(mois)}</text>`
    + '<path d="M4 38H296" stroke="#14151F" stroke-width="2.4"/>'
    + `<text class="bloc__numero${/^\d\d/.test(numero) ? ' bloc__numero--deux' : ''}" x="82" y="${/^\d\d/.test(numero) ? 212 : 222}" text-anchor="middle">${e(numero.replace('er', ''))}</text>`
    + `${disques.every(Boolean) ? disques.join('') : ''}${match.heureConfirmee ? `<text class="bloc__heure" x="174" y="163">${heureDeParis(match.debut)}</text>` : ''}`;
};
export const calendrierDeBureau = (match) => `<div class="objet bloc" aria-hidden="true"><div class="bloc__pile"><span class="bloc__dos"></span><span class="bloc__feuilles"></span><span class="bloc__jour se-pose"><svg class="bloc__encre" viewBox="${FEUILLE}" focusable="false">${laFeuille(match)}</svg></span><span class="bloc__bande"><i></i><i></i></span></div></div>`;

// La pastille d’un club : son disque sans ses trois lettres, pour une ligne où son nom est écrit juste à côté (« Ce soir », ce-soir.mjs).
// Les lettres de l’insigne (« MUN », « LIL », « BAY ») touchent ses filets et ne se lisent pas à cette taille ; à côté du nom, elles ne
// disent rien de plus. Restent les deux couleurs et le motif du maillot, dessinés comme l’insigne de l’appli (insignes/patterns.mjs),
// jamais un écusson. Une sélection : ses bandes. Un club dont on ne connaît pas les couleurs : un carton nu, jamais une couleur devinée.
import { badgePalette } from './insignes/badge.mjs';
import { kitShapes, needsClipPath } from './insignes/patterns.mjs';
import { svgString } from './insignes/svg.mjs';
import { clubDuDisque, dessinDe } from './insigne.mjs';

const R = 84;
const CARTON = '<circle cx="100" cy="100" r="98" fill="#E9DFC8"/>';
const arrondi = (v) => Number(v.toFixed(2));
const bandesDuDrapeau = ({ direction, bands }) => bands.map((couleur, i) => {
  const pas = (2 * R) / bands.length;
  const debut = arrondi(100 - R + pas * i);
  const large = arrondi(pas + (i === bands.length - 1 ? 0 : 0.6));
  return direction === 'vertical' ? `<rect x="${debut}" y="${100 - R}" width="${large}" height="${2 * R}" fill="${couleur}"/>`
    : `<rect x="${100 - R}" y="${debut}" width="${2 * R}" height="${large}" fill="${couleur}"/>`;
}).join('');

// id : propre à cette pastille dans la page (deux motifs ont besoin d’une découpe).
export const pastille = (club, { id, taille = 24 }) => {
  const connu = clubDuDisque(club);
  const { bandes, fiche } = connu ? dessinDe(connu) : {};
  const decouper = (dedans) => `<clipPath id="${id}"><circle cx="100" cy="100" r="${R}"/></clipPath><g clip-path="url(#${id})">${dedans}</g>`;
  let face = '';
  if (bandes) face = decouper(bandesDuDrapeau(bandes));
  else if (fiche) {
    const { keyline } = badgePalette(fiche);
    const formes = kitShapes({
      cx: 100, cy: 100, r: R, tier: 'small', colours: fiche.colours, pattern: fiche.pattern, density: fiche.density, split: fiche.split,
      keyline: keyline ? { colour: keyline, width: 6 } : undefined, inDisc: true, trim: !fiche.noTrim,
    }).map(svgString).join('');
    face = needsClipPath(fiche.pattern, true) ? decouper(formes) : formes;
  }
  return `<svg class="pastille" width="${taille}" height="${taille}" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${CARTON}${face}</svg>`;
};

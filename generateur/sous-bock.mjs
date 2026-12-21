// Le sous-bock : l’objet de la marque. Un rond de carton, ses deux liserés, un tour aux deux couleurs du match.
// Trois impressions : la marque (le carton nu : sa phrase est du texte HTML posé dessus, dans le pied), un match vrai (ses deux disques, son jour, son heure)
// et l’exemple de l’album (son numéro, son bar inventé). Le dessin est un SVG : chaque couleur est un attribut, jamais un
// style (la politique de sécurité des pages n’en laisse passer aucun). Il est décoratif : les mots sont toujours à côté.
import { insigne } from './insigne.mjs';

const PAPIER = '#E9DFC8';
const LISERE = '#F3EBD9';
const BORD = '#D2C5A8';
const e = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const arc = (id, texte, bas) => (texte ? `<text class="sb__bord"><textPath href="#${id}-${bas ? 'b' : 'h'}" startOffset="50%" text-anchor="middle">${e(texte)}</textPath></text>` : '');
// Une ligne au milieu du carton ; un nom trop long se resserre dans la largeur du disque à cette hauteur.
export const ligneDuSousBock = (classe, y, texte, { n = 99, max = 150 } = {}) => `<text class="${classe}" x="100" y="${y}" text-anchor="middle"${texte.length > n ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : ''}>${e(texte)}</text>`;

// id : unique dans la page (les deux arcs de texte) ; a, b : les deux moitiés du tour.
export const sousBock = ({ id, a = BORD, b = BORD, haut = '', bas = '', dedans = '', classe = '' }) => `<span class="sb${classe ? ` ${classe}` : ''}"><span class="sb__carton"><svg class="sb__dessin" viewBox="0 0 200 200" width="200" height="200" aria-hidden="true" focusable="false"><path class="sb__a" d="M100 0A100 100 0 0 0 100 200Z" fill="${a}"/><path class="sb__b" d="M100 0A100 100 0 0 1 100 200Z" fill="${b}"/><circle cx="100" cy="100" r="93" fill="${PAPIER}"/><circle cx="100" cy="100" r="90" fill="none" stroke="${LISERE}" stroke-width="3"/><circle cx="100" cy="100" r="88" fill="none" stroke="${BORD}"/><defs><path id="${id}-h" d="M25 100A75 75 0 0 1 175 100"/><path id="${id}-b" d="M17 100A83 83 0 0 0 183 100"/></defs>${arc(id, haut)}${arc(id, bas, true)}${dedans}</svg></span></span>`;

// L’impression de la marque : le carton et son tour, sans mot au milieu. Sa phrase est du vrai texte, écrit par la page
// (cadre.mjs) sur le carton : un texte du HTML se lit, se copie, s’agrandit avec la page ; un texte du dessin, non.
export const sousBockDeMarque = (id, { classe = '' } = {}) => sousBock({ id, classe, haut: 'Baromatch', bas: 'baromatch.fr' });

const jourCourt = (debut, langue) => new Intl.DateTimeFormat(langue === 'en' ? 'en-GB' : 'fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' }).format(debut);
// Un disque de club, posé dans le dessin du sous-bock (le même dessin que partout ailleurs, à sa place et à sa taille).
// Ses identifiants prennent celui du sous-bock devant : la page qui dessine aussi ce club à la même taille (la page du
// club, sa liste) ne les voit jamais deux fois, comme le pied avec « pied- » (21 décembre 2026).
const pose = (svg, x, y, t, prefixe) => svg
  .replace(/^<svg[^>]*?(viewBox="[^"]*")[^>]*>/, `<svg x="${x}" y="${y}" width="${t}" height="${t}" $1>`)
  .replace(/ id="/g, ` id="${prefixe}-`).replace(/url\(#/g, `url(#${prefixe}-`).replace(/href="#/g, `href="#${prefixe}-`);

// Le sous-bock d’un match vrai : ses deux disques, son nom court, son jour sur le bord. a, b : une couleur vive de chaque
// club (tableau.mjs, couleurVive) ; sans elles, le tour reste en carton. Sans disque connu pour les deux clubs, pas d’objet.
export const sousBockDuMatch = (match, { id = 'sb-match', a, b, langue = 'fr', classe = '' } = {}) => {
  const [da, db] = [match.domicile, match.exterieur].map((club) => insigne(club, { taille: 58, fond: 'light' }));
  if (!da || !db) return '';
  const nom = `${match.domicile.court} – ${match.exterieur.court}`;
  const noms = nom.length <= 19
    ? ligneDuSousBock('sb__nom', 132, nom)
    : `${ligneDuSousBock('sb__nom', 124, match.domicile.court, { n: 19, max: 150 })}${ligneDuSousBock('sb__nom', 140, match.exterieur.court, { n: 17, max: 138 })}`;
  return sousBock({
    id, classe, ...(a && b ? { a, b } : {}), haut: jourCourt(match.debut, langue), bas: 'Baromatch',
    dedans: `${pose(da, 43, 40, 56, id)}${pose(db, 101, 40, 56, id)}${noms}`,
  });
};

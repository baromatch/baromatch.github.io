// Le sous-bock : l’objet de la marque. Un rond de carton, ses deux liserés, un tour aux deux couleurs du match.
// Trois impressions : la marque (le carton nu : sa phrase est du texte HTML posé dessus, dans le pied), un match vrai (ses deux disques, son jour, son heure)
// et l’exemple de l’album (son numéro, son bar inventé). Le dessin est un SVG : chaque couleur est un attribut, jamais un
// style (la politique de sécurité des pages n’en laisse passer aucun). Il est décoratif : les mots sont toujours à côté.
import { insigne, TAILLES } from './insigne.mjs';

const PAPIER = '#E9DFC8';
const LISERE = '#F3EBD9';
const BORD = '#D2C5A8';
const e = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const arc = (id, texte, bas) => (texte ? `<text class="sb__bord"><textPath href="#${id}-${bas ? 'b' : 'h'}" startOffset="50%" text-anchor="middle">${e(texte)}</textPath></text>` : '');
// Une ligne au milieu du carton ; un nom trop long se resserre dans la largeur du disque à cette hauteur.
export const ligneDuSousBock = (classe, y, texte, { n = 99, max = 150 } = {}) => `<text class="${classe}" x="100" y="${y}" text-anchor="middle"${texte.length > n ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : ''}>${e(texte)}</text>`;

// id : unique dans la page (les deux arcs de texte) ; a, b : les deux moitiés du tour.
// photo : le carton est sa photo (img/carton), que le navigateur ne demande qu’à l’approche du pied (loading="lazy").
const PHOTO = '<picture><source type="image/avif" srcset="/img/carton/carton.avif"><img class="sb__photo" src="/img/carton/carton.webp" width="640" height="640" alt="" loading="lazy" decoding="async"></picture>';
// lisere : le rayon du liseré ; arcs : les arcs du texte du bord.
export const sousBock = ({ id, a = BORD, b = BORD, haut = '', bas = '', dedans = '', classe = '', photo = false, lisere = 88, arcs = `<path id="${id}-h" d="M25 100A75 75 0 0 1 175 100"/><path id="${id}-b" d="M17 100A83 83 0 0 0 183 100"/>` }) => `<span class="sb${classe ? ` ${classe}` : ''}"><span class="sb__carton">${photo ? PHOTO : ''}<svg class="sb__dessin" viewBox="0 0 200 200" width="200" height="200" aria-hidden="true" focusable="false"><path class="sb__a" d="M100 0A100 100 0 0 0 100 200Z" fill="${a}"/><path class="sb__b" d="M100 0A100 100 0 0 1 100 200Z" fill="${b}"/><circle cx="100" cy="100" r="93" fill="${PAPIER}"/><circle cx="100" cy="100" r="${lisere + 2}" fill="none" stroke="${LISERE}" stroke-width="3"/><circle cx="100" cy="100" r="${lisere}" fill="none" stroke="${BORD}"/><defs>${arcs}</defs>${arc(id, haut)}${arc(id, bas, true)}${dedans}</svg></span></span>`;

// L’impression de la marque, la même partout (le pied de chaque page, le premier écran de l’accueil, l’image de partage) : son nom en
// haut du bord, et sa phrase, coupée par marque.json (« sousBock »). Trois lignes en grand au milieu ; la dernière suit le bas du
// bord, à la place de l’adresse. Une ligne de plus au milieu aurait rapetissé toutes les autres d’un quart ; au bord, elle laisse
// à la première phrase des lettres plus grandes qu’avant : le carton dit d’abord « Le foot au bar, ce soir. ».
// Sur 200 : le pied de chaque ligne, puis le rayon des deux arcs, celui du nom et celui de la dernière ligne (ses queues restent en deçà du liseré).
export const IMPRESSION = { lignes: [70, 105, 140], nom: 78, bord: 85 };
const demiTour = (rayon, bas) => `M${100 - rayon} 100A${rayon} ${rayon} 0 0 ${bas ? 0 : 1} ${100 + rayon} 100`;
// Les deux arcs d’un carton de la marque : le nom en haut, la dernière ligne en bas.
export const arcsDeLaMarque = (id) => ({ haut: `<path id="${id}-h" d="${demiTour(IMPRESSION.nom)}"/>`, bas: `<path id="${id}-p" d="${demiTour(IMPRESSION.bord, true)}"/>` });

// Le carton du pied : son nom et son liseré, au large de la phrase. La phrase, elle, est du vrai texte, écrit par la page sur le
// carton (phraseDuSousBock) : le dessin, décoratif, n’en porte aucune lettre.
export const sousBockDeMarque = (id, { classe = '', photo = false } = {}) => sousBock({ id, classe, photo, haut: 'Baromatch', arcs: arcsDeLaMarque(id).haut, lisere: 93 });

// Du vrai texte, écrit une fois, dans l’ordre, une espace entre les lignes : il se lit, se copie et s’agrandit avec la page
// (styles.css, .pied__slogan : les mesures d’IMPRESSION). La ligne du bord est un texte de SVG, sur son arc : lui aussi se lit et se copie,
// et role="none" le fait dire avec le reste, d’une traite, au lieu d’annoncer une image.
export const phraseDuSousBock = (id, lignes) => `<p class="pied__slogan">${lignes.slice(0, -1).map((mots) => `<span>${e(mots)}</span>`).join(' ')} <svg role="none" viewBox="0 0 200 200" focusable="false"><defs>${arcsDeLaMarque(id).bas}</defs><text><textPath href="#${id}-p" startOffset="50%" text-anchor="middle">${e(lignes.at(-1))}</textPath></text></svg></p>`;

const jourCourt = (debut, langue) => new Intl.DateTimeFormat(langue === 'en' ? 'en-GB' : 'fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' }).format(debut);
// Un disque de club, posé dans le dessin du sous-bock : le dessin même de la liste (30 px, le fond du jour), déplacé et
// agrandi par son cadre. La page qui dessine aussi ce club dans sa liste le partage avec elle (partagerLesDessins : une
// seule fois par page, un <use> ici) ; ses identifiants ne servent ainsi jamais deux fois (21 décembre 2026 : le dessin
// « grand » à 58 px pesait 6,5 Ko par disque, en double de la liste).
const pose = (svg, x, y, t) => `<g transform="translate(${x} ${y})">${svg.replace(/^(<svg class="insigne") width="\d+" height="\d+"/, `$1 width="${t}" height="${t}"`)}</g>`;

// Le sous-bock d’un match vrai : ses deux disques, son nom court, son jour sur le bord. a, b : une couleur vive de chaque
// club (tableau.mjs, couleurVive) ; sans elles, le tour reste en carton. Sans disque connu pour les deux clubs, pas d’objet.
export const sousBockDuMatch = (match, { id = 'sb-match', a, b, langue = 'fr', classe = '' } = {}) => {
  const [da, db] = [match.domicile, match.exterieur].map((club) => insigne(club, { taille: TAILLES.liste, fond: 'light' }));
  if (!da || !db) return '';
  const nom = `${match.domicile.court} – ${match.exterieur.court}`;
  const noms = nom.length <= 19
    ? ligneDuSousBock('sb__nom', 132, nom)
    : `${ligneDuSousBock('sb__nom', 124, match.domicile.court, { n: 19, max: 150 })}${ligneDuSousBock('sb__nom', 140, match.exterieur.court, { n: 17, max: 138 })}`;
  return sousBock({
    id, classe, ...(a && b ? { a, b } : {}), haut: jourCourt(match.debut, langue), bas: 'Baromatch',
    dedans: `${pose(da, 43, 40, 56)}${pose(db, 101, 40, 56)}${noms}`,
  });
};

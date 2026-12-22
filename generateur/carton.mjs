// Ce qui s’imprime sur le carton des affiches partagées (affiche-partagee.mjs) : l’encre, et elle seule. Le carton est une
// photo (generateur/images/plaques) ; ce calque-ci s’y multiplie, comme une encre : là où il est blanc, rien n’est imprimé
// et le carton reste tel quel, avec ses fibres et sa lumière. Rien ici ne dessine donc de papier, d’ombre ni de reflet.
// - Le sous-bock d’un match : les deux insignes, l’heure en grand, le tour aux couleurs des deux clubs, un mot sur le bord
//   du haut et « Baromatch » sur celui du bas ; sur une affiche qui montre plusieurs matchs, leurs noms aussi.
// - Le sous-bock d’un club : son insigne, aussi grand que la face.
// - Le sous-bock de mots : un bar, une ville, la marque.
// - Paris : le numéro de chaque arrondissement sur son morceau.
// Les insignes sont ceux de l’appli (generateur/insignes) : même motif, mêmes couleurs, mêmes lettres. Leur papier n’est pas
// imprimé (enEncre) ; leur grain et leur ombre non plus, le carton a les siens. Jamais un écusson, jamais un logo.
import { readFileSync } from 'node:fs';
import { badgeTree, COASTER } from './insignes/badge.mjs';
import { contrastRatio, hexToRgb } from './insignes/colour.mjs';
import { num, svgString } from './insignes/svg.mjs';
import { clubDuDisque, dessinDe } from './insigne.mjs';
import { ajuster, coupesPropres, lesPolices } from './polices.mjs';
import { couleurVive } from './tableau.mjs';
import { echapper as e } from './texte.mjs';

export const ENCRE = COASTER.ink;
const RIEN = '#FFFFFF'; // le blanc : aucune encre, le carton
// Les morceaux de Paris, sur leur plaque : le contour du dessus de chacun, et le milieu de son étiquette.
export const PARIS = JSON.parse(readFileSync(new URL('./images/plaques/paris.json', import.meta.url), 'utf8'));

// ---------- Les insignes, en encre ----------

const PAPIERS = new Set([COASTER.paper, COASTER.band, COASTER.rimLight, COASTER.white].map((c) => c.toUpperCase()));
const EFFETS = /url\(#[^)]*(?:grain|shade)\)/;
// Le filet du bord d’un insigne sur fond clair (coaster.mjs, cardboard) : sur la face entière d’un sous-bock, le bord est
// celui du carton.
const estLeFilet = (n) => n.tag === 'circle' && n.attrs?.fill === 'none' && /^rgba\(/.test(String(n.attrs?.stroke));
const enEncre = (noeud, { filet = true } = {}) => {
  if (noeud.tag === 'pattern' || noeud.tag === 'radialGradient') return null;
  if (EFFETS.test(String(noeud.attrs?.fill)) || (!filet && estLeFilet(noeud))) return null;
  const attrs = { ...(noeud.attrs ?? {}) };
  for (const cle of ['fill', 'stroke']) {
    const couleur = String(attrs[cle]).toUpperCase();
    if (PAPIERS.has(couleur)) {
      attrs[cle] = RIEN;
      delete attrs.fillOpacity;
    }
    // Le creux du bord : un trait à peine plus sombre que le carton.
    if (couleur === COASTER.rimDark.toUpperCase()) attrs[cle] = '#D9D3C6';
  }
  const enfants = noeud.children?.map((n) => enEncre(n, { filet })).filter(Boolean);
  if (noeud.tag === 'defs' && !enfants?.length) return null;
  return { ...noeud, attrs, ...(enfants ? { children: enfants } : {}) };
};

// Un insigne en encre, dans sa boîte de 200 unités. taille : celle qu’il aura dans l’image, en px (les traits fins et la
// saison en dépendent) ; id : unique dans l’image ; filet : le trait de son bord. Rien pour un club sans disque.
const encreDeLInsigne = (club, { taille, saison = null, id, filet = true }) => {
  const dessine = clubDuDisque(club);
  if (!dessine) return '';
  const { bandes, fiche } = dessinDe(dessine);
  if (bandes) {
    const [r, n] = [92, bandes.bands.length];
    const pas = (2 * r) / n;
    const rects = bandes.bands.map((couleur, i) => {
      const [debut, large] = [num(100 - r + pas * i), num(pas + (i < n - 1 ? 0.5 : 0))];
      return bandes.direction === 'vertical'
        ? `<rect x="${debut}" y="${100 - r}" width="${large}" height="${2 * r}" fill="${couleur}"/>`
        : `<rect x="${100 - r}" y="${debut}" width="${2 * r}" height="${large}" fill="${couleur}"/>`;
    }).join('');
    return `<defs><clipPath id="${id}"><circle cx="100" cy="100" r="${r}"/></clipPath></defs><g clip-path="url(#${id})">${rects}</g>${filet ? `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${ENCRE}" stroke-opacity="0.6" stroke-width="${num(Math.max(1, 200 / taille))}"/>` : ''}`;
  }
  const arbre = badgeTree(fiche, { size: taille, variant: 'standard', surface: 'light', season: saison, stamps: 0, idPrefix: id });
  return arbre.children.filter((n) => n.tag !== 'title').map((n) => enEncre(n, { filet })).filter(Boolean).map(svgString).join('');
};
const poser = (dessin, x, y, cote) => `<svg x="${num(x)}" y="${num(y)}" width="${num(cote)}" height="${num(cote)}" viewBox="0 0 200 200">${dessin}</svg>`;

// ---------- Les couleurs du tour ----------

const ecart = (a, b) => {
  const [x, y] = [hexToRgb(a), hexToRgb(b)];
  return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b);
};
// Les couleurs d’un club à imprimer, la plus vive d’abord (celle des halos de sa page), puis les autres ; jamais le blanc
// (le carton), l’encre pour un club qui n’a rien d’autre.
const couleursDuClub = (club) => {
  const dessine = clubDuDisque(club);
  if (!dessine) return [ENCRE];
  const { bandes, fiche } = dessinDe(dessine);
  const toutes = (bandes ? bandes.bands : Object.values(fiche.colours)).filter((c) => contrastRatio(c, RIEN) > 1.35);
  return [...new Set([couleurVive(club), ...toutes, ENCRE].filter(Boolean))];
};
// Le tour d’un match : une couleur de chaque club. Deux clubs de la même couleur (Lens et Lille, deux rouges) : l’un des
// deux prend son autre couleur, pour que les deux moitiés se voient.
const ECART_DU_TOUR = 90;
export const couleursDuTour = (domicile, exterieur) => {
  const [a, b] = [couleursDuClub(domicile), couleursDuClub(exterieur)];
  const paires = a.flatMap((x, i) => b.map((y, j) => ({ x, y, rang: i + j })));
  const bonne = paires.filter((p) => ecart(p.x, p.y) >= ECART_DU_TOUR).sort((p, q) => p.rang - q.rang)[0] ?? paires[0];
  return [bonne.x, bonne.y];
};

// ---------- Les sous-bocks ----------

// Chaque sous-bock se dessine dans une boîte de 200 unités, le carton entier (rayon 100).
const BORD = { dehors: 102, dedans: 90.5, trait: 87.5 };
const moitie = (sens) => `M100 ${100 - BORD.dehors}A${BORD.dehors} ${BORD.dehors} 0 0 ${sens} 100 ${100 + BORD.dehors}V${100 + BORD.dedans}A${BORD.dedans} ${BORD.dedans} 0 0 ${1 - sens} 100 ${100 - BORD.dedans}Z`;
// Une seule couleur : un anneau entier, sans couture.
const anneau = (couleur) => `<circle cx="100" cy="100" r="${(BORD.dehors + BORD.dedans) / 2}" fill="none" stroke="${couleur}" stroke-width="${BORD.dehors - BORD.dedans}"/>`;
const tour = ([a, b]) => `${a === b ? anneau(a) : `<path d="${moitie(0)}" fill="${a}"/><path d="${moitie(1)}" fill="${b}"/>`}<circle cx="100" cy="100" r="${BORD.trait}" fill="none" stroke="${ENCRE}" stroke-opacity="0.35" stroke-width="0.6"/>`;
// Un mot sur le bord, en petites capitales espacées, en haut ou en bas ; un mot long se serre, puis rapetisse.
const surLeBord = (texte, { id, bas = false }) => {
  if (!texte) return '';
  const { texte: police } = lesPolices();
  const mot = police.couvrir(texte).toLocaleUpperCase('fr-FR');
  const rayon = bas ? 84 : 78.5;
  const place = rayon * Math.PI * 0.6;
  let [taille, espace] = [9.4, 0.13];
  while (police.largeur(mot, taille, espace * taille) > place && taille > 6) {
    if (espace > 0.05) espace -= 0.02;
    else taille -= 0.2;
  }
  const arc = bas ? `M${100 - rayon} 100A${rayon} ${rayon} 0 0 0 ${100 + rayon} 100` : `M${100 - rayon} 100A${rayon} ${rayon} 0 0 1 ${100 + rayon} 100`;
  return `<defs><path id="${id}" d="${arc}"/></defs><text font-family="${police.famille}" font-size="${num(taille)}" letter-spacing="${num(taille * espace)}" fill="${ENCRE}"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${e(mot)}</textPath></text>`;
};
// La largeur que laisse le rond entre deux hauteurs, à « marge » du bord.
const corde = (haut, bas, rayon) => 2 * Math.sqrt(Math.max(0, rayon ** 2 - Math.max(Math.abs(haut - 100), Math.abs(bas - 100)) ** 2));
const CAPITALE = 0.66; // la hauteur d’une capitale, pour une taille de 1
const enGrand = (texte, { base, max, min = 12, rayon = 84, espacement = -0.008 }) => {
  const { titre: police } = lesPolices();
  const mot = police.couvrir(texte);
  let taille = max;
  while (taille > min && police.largeur(mot, taille, espacement * taille) > corde(base - CAPITALE * taille, base, rayon)) taille -= 0.5;
  return `<text x="100" y="${num(base)}" text-anchor="middle" font-family="${police.famille}" font-size="${num(taille)}" letter-spacing="${num(espacement * taille)}" fill="${ENCRE}">${e(mot)}</text>`;
};

// Un match. grand : l’heure « 20:45 », ou ce qui la remplace (« 31 oct. », « Reporté ») ; haut, bas : les mots du bord ;
// noms : les deux noms courts, quand l’affiche ne les écrit pas à côté. Deux clubs dont un n’a pas de disque : leurs noms à
// la place des insignes (un seul disque ne dirait pas de quel club il est).
const match = ({ domicile, exterieur, saison, grand, haut, bas, noms }, { id, px }) => {
  const cote = noms ? 60 : 70;
  const [y, base] = noms ? [39, 134] : [46, 158];
  const taille = Math.round((cote / 200) * px);
  const [a, b] = [encreDeLInsigne(domicile, { taille, saison, id: `${id}-a` }), encreDeLInsigne(exterieur, { taille, saison, id: `${id}-b` })];
  const cartouche = (lignes, { depart, pas, max }) => lignes.map((ligne, i) => enGrand(ligne, { base: depart + i * pas, max, min: 8, espacement: 0 })).join('');
  const { titre: police } = lesPolices();
  const [d, x] = [domicile.court, exterieur.court];
  const uneLigne = `${d} – ${x}`;
  const tientSurUne = police.largeur(police.couvrir(uneLigne), 13) <= corde(142, 154, 84);
  const deuxDisques = a && b;
  return `${tour(couleursDuTour(domicile, exterieur))}${surLeBord(haut, { id: `${id}-h` })}${surLeBord(bas, { id: `${id}-v`, bas: true })}
${deuxDisques ? `${poser(a, 97.5 - cote, y, cote)}${poser(b, 102.5, y, cote)}` : cartouche([d, x], { depart: y + cote * 0.42, pas: 28, max: 30 })}
${enGrand(grand, { base, max: noms ? 45 : 53 })}
${noms && deuxDisques ? (tientSurUne ? cartouche([uneLigne], { depart: 154, pas: 0, max: 17 }) : cartouche([d, x], { depart: 150, pas: 14.5, max: 14 })) : ''}`;
};

// Un club : son insigne, aussi grand que la face, à un filet de carton du bord (son rond a 96 unités de rayon).
const club = ({ club: c, saison }, { id, px }) => `<svg x="0" y="0" width="200" height="200" viewBox="2.5 2.5 195 195">${encreDeLInsigne(c, { taille: Math.round(px * 1.03), saison, id, filet: false })}</svg>`;

// Des mots, aussi grands que le rond les porte : chaque façon propre de les couper en lignes, la plus grande taille où chaque
// ligne reste dans le rond, entre les deux mots du bord.
const INTERLIGNE = 0.86;
const mots = ({ mots: texte, haut, bas, couleurs = [ENCRE, ENCRE] }, { id }) => {
  const { titre: police } = lesPolices();
  const propre = police.couvrir(texte);
  const rayon = 80;
  const lignesA = (coupe, taille) => {
    const hauteur = (CAPITALE + INTERLIGNE * (coupe.length - 1)) * taille;
    return coupe.map((mot, i) => ({ mot, base: 101 - hauteur / 2 + (CAPITALE + INTERLIGNE * i) * taille }));
  };
  const tient = (coupe, taille) => lignesA(coupe, taille).every(({ mot, base }) => police.largeur(mot, taille, -0.008 * taille) <= corde(base - CAPITALE * taille, base + 0.04 * taille, rayon));
  let [choisie, taille] = [null, 74];
  for (; !choisie && taille >= 10; taille -= 1) choisie = coupesPropres(propre).filter((c) => tient(c, taille)).sort((a, b) => a.length - b.length)[0] ?? null;
  taille += 1;
  const lignes = choisie ? lignesA(choisie, taille) : [{ mot: ajuster(police, propre, { max: 10, min: 10, place: 150 }).lignes[0], base: 104 }];
  return `${tour(couleurs)}${surLeBord(haut, { id: `${id}-h` })}${surLeBord(bas, { id: `${id}-v`, bas: true })}
${lignes.map(({ mot, base }) => `<text x="100" y="${num(base)}" text-anchor="middle" font-family="${police.famille}" font-size="${num(taille)}" letter-spacing="${num(-0.008 * taille)}" fill="${ENCRE}">${e(mot)}</text>`).join('')}`;
};

const SORTES = { match, club, mots };
// Le sous-bock « quoi » (sa sorte et ses mots), imprimé sur la face [cx, cy, r] d’une plaque, un peu tourné, comme on le
// pose. id : unique dans l’image. Rien ne dépasse du carton.
export const imprimerSur = (quoi, [cx, cy, r], { angle = -7, id }) => `<defs><clipPath id="${id}-rond"><circle cx="100" cy="100" r="99.7"/></clipPath></defs>
<g transform="translate(${num(cx - r)} ${num(cy - r)}) scale(${num(r / 100, 5)}) rotate(${angle} 100 100)" clip-path="url(#${id}-rond)">
${SORTES[quoi.sorte](quoi, { id, px: 2 * r })}
</g>`;

// ---------- Paris ----------

const TAILLE_DU_NUMERO = 44;
const pointsDe = (chemin) => [...chemin.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
const dedans = (points, x, y) => points.reduce((oui, [xi, yi], i) => {
  const [xj, yj] = points[(i + points.length - 1) % points.length];
  return (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi ? !oui : oui;
}, false);
// La plus grande taille du numéro qui reste dans son morceau, à « marge » de ses bords.
const tailleDansLeMorceau = (numero, { x, y, haut }, { max = 150, marge = 7 } = {}) => {
  const { titre: police } = lesPolices();
  const points = pointsDe(haut);
  for (let taille = max; taille > TAILLE_DU_NUMERO; taille -= 2) {
    const [l, h] = [police.largeur(numero, taille) / 2 + marge, (CAPITALE * taille) / 2 + marge];
    if ([[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].every(([i, j]) => dedans(points, x + i * l, y + j * h))) return taille;
  }
  return TAILLE_DU_NUMERO;
};
const numeroSur = (n, taille) => {
  const { titre: police } = lesPolices();
  const { x, y } = PARIS[n];
  return `<text x="${num(x)}" y="${num(y + (CAPITALE * taille) / 2)}" text-anchor="middle" font-family="${police.famille}" font-size="${taille}" fill="${ENCRE}">${n}</text>`;
};
const NUMEROS = Object.keys(PARIS).filter((n) => /^\d+$/.test(n)).map(Number);
// Les vingt numéros, chacun sur son morceau.
export const numerosDeParis = () => NUMEROS.map((n) => numeroSur(n, TAILLE_DU_NUMERO)).join('');
// Un seul arrondissement sous la lampe : le reste de la table dans la pénombre (un gris multiplié), avec un bord doux
// autour de lui ; son numéro aussi grand que son morceau, les autres plus petits.
const PENOMBRE = '#6E6968';
export const unArrondissement = (ici) => `<defs><filter id="bord-doux" x="-0.5" y="-0.5" width="2" height="2"><feGaussianBlur stdDeviation="11"/></filter></defs>
<rect width="1200" height="630" fill="${PENOMBRE}"/><path d="${PARIS[ici].haut}" fill="${RIEN}" stroke="${RIEN}" stroke-width="16" filter="url(#bord-doux)"/><path d="${PARIS[ici].haut}" fill="${RIEN}"/>
${NUMEROS.map((n) => numeroSur(n, n === ici ? tailleDansLeMorceau(String(n), PARIS[n]) : 36)).join('')}`;
// La lampe sur ce morceau : une lumière crème sur sa face, et rien à côté.
export const lampeSur = (ici) => `<path d="${PARIS[ici].haut}" fill="#FFE7C4" fill-opacity="0.3"/>`;

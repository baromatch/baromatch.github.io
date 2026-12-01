// L’affiche à l’écran : chaque match a la sienne, comme les clubs en impriment les jours de match. Les couleurs des deux
// clubs en grand, l’heure du coup d’envoi en très grands chiffres, le jour et la compétition en mots, sur le papier du
// jour. Ici, ses dessins, tous décoratifs (aria-hidden : le nom des clubs est écrit à côté) :
// - rencontre(domicile, exterieur) : l’affiche d’un match, deux grands disques qui se touchent au milieu, chacun coupé en
//   diagonale à ses deux couleurs (la principale dehors, en haut ; la seconde vers l’autre club) ;
// - pastille(club) : le disque seul d’un club, à ses deux couleurs (sa petite affiche, sur l’agenda) ;
// - bande(domicile, exterieur) : l’écharpe d’un match, moitié aux couleurs de l’un, moitié aux couleurs de l’autre (les
//   petites affiches : les prochains matchs, « Ce soir », la page d’un bar) ;
// - deuxPoints(domicile, exterieur) : les deux points de l’heure, l’un à la couleur de chaque club.
// Des attributs SVG seulement (la politique de sécurité n’admet aucun style en ligne), aucun identifiant (rien à rendre
// unique dans la page), aucun texte ni image : quelques tracés. Un club blanc ou très clair garde un filet d’encre,
// comme son insigne : il reste visible sur le papier. Un club que l’appli ne connaît pas prend les couleurs de son
// insigne neutre, l’encre et le papier ; une sélection, la première bande de son drapeau et la dernière.
import { dessinDe } from './insigne.mjs';
import { heureDeParis, jourEnLettres } from './heure.mjs';
import { debutDe } from './jsonld.mjs';
import { capitale, echapper as e } from './texte.mjs';

const PAPIER = '#FAF7F1';
const FILET = 'stroke="#0A0B10" stroke-opacity=".5" stroke-width="1.25" vector-effect="non-scaling-stroke"';
const ouvrir = (classe, boite, plus = '') => `<svg class="${classe}" viewBox="${boite}"${plus} aria-hidden="true" focusable="false">`;
const n = (x) => Number(x.toFixed(1));

// Les deux couleurs d’un club (principale, seconde).
export const couleursDe = (club) => {
  const dessin = dessinDe(club);
  if (dessin.bandes) {
    const [premiere, ...autres] = dessin.bandes.bands;
    const derniere = autres.at(-1);
    return [premiere, derniere && derniere !== premiere ? derniere : autres.find((b) => b !== premiere) ?? premiere];
  }
  return [dessin.fiche.colours.primary, dessin.fiche.colours.secondary];
};

// La luminance relative d’une couleur « #RRGGBB » (WCAG).
export const luminance = (hex) => {
  const v = hex.replace('#', '');
  const plein = v.length === 3 ? [...v].map((c) => c + c).join('') : v;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(plein.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// Trop près du papier (moins de 1,6:1) : le dessin prend son filet d’encre.
export const pale = (hex) => (luminance(PAPIER) + 0.05) / (luminance(hex) + 0.05) < 1.6;

// Un disque coupé en diagonale : « / » (sens 1, le club de gauche) ou « \ » (sens -1, celui de droite) ; la principale
// du côté du haut et du dehors, la seconde du côté de l’autre club.
const coupe = (cx, cy, r, [principale, seconde], sens) => {
  const k = r * Math.SQRT1_2;
  const [ax, ay, bx, by] = sens > 0 ? [cx - k, cy + k, cx + k, cy - k] : [cx - k, cy - k, cx + k, cy + k];
  const arc = (balayage) => `M${n(ax)} ${n(ay)}A${r} ${r} 0 0 ${balayage} ${n(bx)} ${n(by)}Z`;
  return `<path d="${arc(1)}" fill="${principale}"/><path d="${arc(0)}" fill="${seconde}"/>${pale(principale) || pale(seconde) ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" ${FILET}/>` : ''}`;
};

// L’affiche d’un match : les deux disques, domicile à gauche, extérieur à droite, qui se touchent au milieu.
export const rencontre = (domicile, exterieur) => `${ouvrir('une__disques', '0 0 404 204')}${coupe(102, 102, 100, couleursDe(domicile), 1)}${coupe(302, 102, 100, couleursDe(exterieur), -1)}</svg>`;

// Le disque d’un club, seul : sa pastille.
export const pastille = (club, classe = 'pastille') => `${ouvrir(classe, '0 0 52 52')}${coupe(26, 26, 25, couleursDe(club), 1)}</svg>`;

// L’écharpe d’un match : la principale du club de gauche, sa seconde, puis la seconde et la principale de l’autre : les
// deux secondes se rencontrent au milieu, comme sur l’affiche. Étirée sur toute la largeur de sa petite affiche.
export const bande = (domicile, exterieur) => {
  const [a, b] = couleursDe(domicile);
  const [c, d] = couleursDe(exterieur);
  const morceaux = [[0, 38, a], [38, 12, b], [50, 12, c], [62, 38, d]];
  const filet = [a, b, c, d].some(pale) ? `<rect x="0" y="0" width="100" height="6" fill="none" ${FILET}/>` : '';
  return `${ouvrir('bande', '0 0 100 6', ' preserveAspectRatio="none"')}${morceaux.map(([x, l, f]) => `<rect x="${x}" y="0" width="${l}" height="6" fill="${f}"/>`).join('')}${filet}</svg>`;
};

// La couleur qui dit le club d’un coup d’œil : sa principale, ou sa seconde quand la principale se perd sur le papier
// (l’OL blanc et rouge : rouge) ; deux couleurs pâles, la principale et son filet.
export const couleurVive = (club) => {
  const [principale, seconde] = couleursDe(club);
  return pale(principale) && !pale(seconde) ? seconde : principale;
};

// Les deux points de l’heure : en haut la couleur du club de gauche, en bas celle de l’autre. Le « : » reste écrit, caché
// à l’œil (la lecture et le copier-coller de l’heure le gardent).
export const deuxPoints = (domicile, exterieur) => {
  const point = (cy, couleur) => `<circle cx="10" cy="${cy}" r="8" fill="${couleur}"${pale(couleur) ? ` ${FILET}` : ''}/>`;
  return `${ouvrir('une__points', '0 0 20 64')}${point(22, couleurVive(domicile))}${point(55, couleurVive(exterieur))}</svg>`;
};

// ---------- Les gabarits de l’affiche ----------

const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
// La taille du nom du match suit sa longueur et son plus long mot (« Mönchengladbach » tient dans sa colonne, au
// téléphone) : une classe par palier, la feuille (regarder.css) dit la taille. Le tiret reste avec le premier club : un nom
// qui passe à la ligne ne la commence jamais par « – ».
export const palier = (texte) => {
  const mot = Math.max(...texte.split(/\s+/).map((m) => m.length));
  if (mot <= 6 && texte.length <= 11) return '';
  return mot <= 9 && texte.length <= 18 ? ' une--l' : mot <= 12 ? ' une--m' : ' une--s';
};

// L’heure en très grands chiffres, ses deux points aux couleurs des deux clubs ; sans heure fixée, « Heure à confirmer ».
export const heureDeLAffiche = (match, textes, classe = 'une__heure') => {
  if (!match.heureConfirmee) return `<time class="${classe} ${classe}--a-confirmer" datetime="${debutDe(match)}">${e(textes.une.heureAConfirmer)}</time>`;
  const [heures, minutes] = heureDeParis(match.debut).split(':');
  return `<time class="${classe}" datetime="${debutDe(match)}">${heures}<span class="une__deux-points"><span class="visuellement-cache">:</span>${deuxPoints(match.domicile, match.exterieur)}</span>${minutes}</time>`;
};

// L’affiche d’un match, en tête de sa page : les deux disques, puis la tête (le nom du match, son h1 ; « où regarder le
// match » dessous, quand la page le promet ; les noms entiers ; l’heure ; le jour ; la compétition ; les notes), puis
// la suite (le verdict : ses bars, ou « pas encore de bar », et l’action ambre). promesse : le titre dit « où regarder
// le match ».
export const afficheDuMatch = (match, { textes, promesse = false, notes = '', suite = '' }) => {
  const nom = nomCourt(match);
  return `<div class="une${palier(nom)}${match.statut ? ' une--statut' : ''}">
<div class="une__dessin">${rencontre(match.domicile, match.exterieur)}</div>
<header class="regarder-tete une__tete">
  <h1 class="une__titre"><span class="une__match">${e(match.domicile.court)}\u00A0– ${e(match.exterieur.court)}</span>${promesse ? `<span class="visuellement-cache"> : </span><span class="une__promesse">${e(textes.une.promesse)}</span>` : ''}</h1>
  <p class="une__noms">${e(match.domicile.nom)} – ${e(match.exterieur.nom)}</p>
  <p class="une__quand">${heureDeLAffiche(match, textes)} <span class="une__jour"><strong>${e(capitale(jourEnLettres(match.debut)))}</strong> · ${e(match.competition)}</span></p>
${notes}</header>
${suite}
</div>`;
};

// Une petite affiche : l’écharpe du match, l’heure en grand, son nom (vers sa page, s’il en a une : toute l’affichette
// est alors à toucher), le jour et la compétition, la suite (le statut du match), puis ses bars sur leur ligne (bars :
// du HTML déjà échappé). niveau : celui du titre (le nom) ; jour : le jour est écrit (sans lui, sous un titre qui le
// donne déjà) ; id : son ancre ; apres : ce qui la termine (l’offre d’une soirée, sur la page d’un bar).
export const affichette = (match, { textes, chemin = null, niveau = 3, jour = true, suite = '', bars = '', id = '', apres = '' }) => `<li class="affichette"${id ? ` id="${id}"` : ''}>
      ${bande(match.domicile, match.exterieur)}
      <h${niveau} class="affichette__nom">${chemin ? `<a href="${chemin}">${e(nomCourt(match))}</a>` : e(nomCourt(match))}</h${niveau}>
      <p class="affichette__quand">${heureDeLAffiche(match, textes, 'affichette__heure')}</p>
      <p class="affichette__infos">${jour ? `${e(capitale(jourEnLettres(match.debut)))} · ` : ''}${e(match.competition)}${suite}</p>${bars ? `
      <p class="affichette__bars">${bars}</p>` : ''}${apres ? `
      ${apres}` : ''}
    </li>`;

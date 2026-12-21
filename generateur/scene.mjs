// « Carton, sous la lampe » (carton.css) : la mise en page des pages générées depuis le deuxième passage (22 décembre 2026).
// Une page, c’est une scène (la table la nuit, un titre d’affiche, un objet de carton, une phrase, un bouton), puis une
// feuille de papier composée comme le programme d’un match. Ce module écrit ces deux pièces et ce qui les remplit ; chaque
// page y met ses mots. Aucun style n’est écrit dans la page (la politique de sécurité n’en laisse passer aucun) : les couleurs
// des clubs sont des attributs SVG. Un objet est toujours décoratif (aria-hidden) : ses mots sont à côté, dans la page.
import { cheminDuMatch, debutDe } from './jsonld.mjs';
import { heureDeParis, jourEnLettres } from './heure.mjs';
import { clubDuDisque, dessinDe, insigne, paireDInsignes, TAILLES } from './insigne.mjs';
import { couleurVive } from './tableau.mjs';
import { capitale, echapper as e } from './texte.mjs';

export const FEUILLE_DU_CARTON = '/carton.css';
export const COULEUR_DU_CARTON = '#0A0B10';
const FOND = 'light';

// ---------- La lumière ----------

// La lumière d’un match (ou d’un club : le même des deux côtés) sur la table : une couleur vive de chaque côté. Rien si un
// club n’a pas de couleur connue : la lampe seule. id : unique dans la page.
export const lumiere = (a, b = a, { id = 'lum' } = {}) => {
  const [ca, cb] = [couleurVive(a), couleurVive(b)];
  if (!ca || !cb) return '';
  const degrade = (n, c, force) => `<radialGradient id="${id}-${n}"><stop offset="0" stop-color="${c}" stop-opacity="${force}"/><stop offset="0.5" stop-color="${c}" stop-opacity="${(force * 0.42).toFixed(2)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  return `<svg class="scene__ecrans" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs>${degrade('a', ca, 0.62)}${degrade('b', cb, 0.72)}</defs><circle cx="-6" cy="16" r="62" fill="url(#${id}-a)"/><circle cx="106" cy="70" r="62" fill="url(#${id}-b)"/></svg>`;
};

// ---------- Le sous-bock : la photo d’un carton nu, et l’encre par-dessus ----------

// Les deux couleurs du tour, du côté d’un club : sa seconde dessous, sa première dessus, par traits. Une sélection : ses bandes.
const couleursDuTour = (club) => {
  const connu = clubDuDisque(club);
  if (!connu) return null;
  const { bandes, fiche } = dessinDe(connu);
  if (bandes) return [bandes.bands[1] ?? bandes.bands[0], bandes.bands[0]];
  const { primary, secondary } = fiche.colours;
  return [secondary ?? primary, primary];
};
const DEMI = { a: 'M100 3.8A96.2 96.2 0 0 0 100 196.2', b: 'M100 3.8A96.2 96.2 0 0 1 100 196.2' };
// epaisseur : le tour s’épaissit quand le sous-bock est petit (7,6 en grand ; 12 dans une pile).
export const tour = (match, { epaisseur = 7.6 } = {}) => {
  const cotes = [couleursDuTour(match.domicile), couleursDuTour(match.exterieur)];
  if (cotes.some((c) => !c)) return '';
  return `<g fill="none" stroke-width="${epaisseur}">${cotes.map(([dessous, dessus], i) => {
    const d = i ? DEMI.b : DEMI.a;
    return `<path d="${d}" stroke="${dessous}"/><path d="${d}" stroke="${dessus}" pathLength="100" stroke-dasharray="30 9 11 9 41"/>`;
  }).join('')}</g>`;
};
// Un disque de club posé dans le dessin : celui de la liste (partagé avec elle par partagerLesDessins : dessiné une fois).
const disque = (club, x, y, t) => {
  const svg = insigne(club, { taille: TAILLES.liste, fond: FOND });
  return svg ? `<g transform="translate(${x} ${y})">${svg.replace(/^(<svg class="insigne") width="\d+" height="\d+"/, `$1 width="${t}" height="${t}"`)}</g>` : '';
};
// L’usure du bord : cinq petits éclats de papier, toujours aux mêmes endroits.
const USURE = '<path d="M12 63l3-5 1.4 1-2.6 5zM20.5 46.5l1.6-2 1.8 1.2-1.4 2.2zM186 146l3-3.4.6 2.2-2.4 3.4zM196.8 96l2.6 1-.4 6-2-1.6zM58 187.6l5 2-.8 1.8-4.6-1.6zM131 3.8l6 2.2-.6 1.8-5-1.4z" fill="#FFFFFF"/>';
const LISERE = '<circle cx="100" cy="100" r="89" fill="none" stroke="#BBA77E" stroke-width=".8"/>';
const arc = (id, texte, bas) => `<text class="sb__bord"><textPath href="#${id}-${bas ? 'b' : 'h'}" startOffset="50%" text-anchor="middle">${e(texte)}</textPath></text>`;
const arcs = (id) => `<defs><path id="${id}-h" d="M25 100A75 75 0 0 1 175 100"/><path id="${id}-b" d="M17 100A83 83 0 0 0 183 100"/></defs>`;
const ligne = (classe, y, texte, { n = 99, max = 150 } = {}) => `<text class="${classe}" x="100" y="${y}" text-anchor="middle"${texte.length > n ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : ''}>${e(texte)}</text>`;
const jourCourt = (debut, langue) => new Intl.DateTimeFormat(langue === 'en' ? 'en-GB' : 'fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' }).format(debut);

// L’encre d’un sous-bock : un SVG de 200 unités, posé par carton.css (.encre) sur la face du carton, un peu tourné.
export const encre = (dedans, { classe = '' } = {}) => `<svg class="encre${classe ? ` ${classe}` : ''}" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${dedans}</svg>`;
// Le carton : la photo, et ce qu’on y imprime (rien : un carton nu, celui du dessous d’une pile).
export const galet = (dessus = '', { classe = '' } = {}) => `<span class="galet${classe ? ` ${classe}` : ''}">${dessus}</span>`;

// Le sous-bock d’un match : son tour aux couleurs des deux clubs, ses deux disques, son heure (celle de Paris, si elle est
// confirmée), son nom, son jour sur le bord. Sans disque connu pour les deux clubs : le nom et l’heure, en grand.
// petit : dans une pile ou à côté d’une ligne, deux disques et l’heure seulement.
export const encreDuMatch = (match, { id = 'sbm', langue = 'fr', petit = false, heure = heureDeParis(match.debut) } = {}) => {
  const avecDisques = Boolean(insigne(match.domicile, { taille: TAILLES.liste, fond: FOND }) && insigne(match.exterieur, { taille: TAILLES.liste, fond: FOND }));
  const lHeure = match.heureConfirmee ? heure : '';
  if (petit) {
    return encre(`${tour(match, { epaisseur: 12 })}${avecDisques ? `${disque(match.domicile, 24, 36, 74)}${disque(match.exterieur, 102, 36, 74)}` : ''}${lHeure ? `<text class="pile__h" x="100" y="${avecDisques ? 154 : 116}" text-anchor="middle">${e(lHeure)}</text>` : ''}`);
  }
  const [a, b] = [match.domicile.court, match.exterieur.court];
  const nom = `${a} – ${b}`;
  const noms = nom.length <= 19 ? ligne('sb__nom', 144, nom) : `${ligne('sb__nom', 141, a, { n: 19, max: 150 })}${ligne('sb__nom', 156, b, { n: 17, max: 138 })}`;
  return encre(`${tour(match)}${LISERE}${USURE}${arcs(id)}${arc(id, jourCourt(match.debut, langue), false)}${arc(id, 'Baromatch', true)}`
    + `${avecDisques ? `${disque(match.domicile, 40, 33, 58)}${disque(match.exterieur, 102, 33, 58)}` : ''}${lHeure ? ligne('sb__heure', 124, lHeure) : ''}${noms}`);
};
export const sousBockPhoto = (match, options = {}) => galet(encreDuMatch(match, options), { classe: options.classe });

// ---------- La scène ----------

// Un titre d’affiche, ligne par ligne (la page dit où il se coupe) : une espace entre deux lignes, pour qu’un lecteur d’écran
// et un robot lisent une phrase. cache : la suite du titre, dite et indexée, mais qui ne se dessine pas.
export const titreEnLignes = (lignes, { classe = '', cache = '' } = {}) => `<div class="titre page"><h1 class="regarder-titre titre__h${classe ? ` ${classe}` : ''}">${lignes.map((l) => `<span>${e(l)}</span>`).join(' ')}${cache ? `<span class="visuellement-cache">${e(cache)}</span>` : ''}</h1></div>`;
// La phrase et le bouton de la page : le seul bouton ambre. ouverte : l’appli est sur les stores, la phrase seule.
export const motsDeLaScene = ({ avant = '', phrase, bouton = '', cible = '%attente%', apres = '' }) => `<div class="scene__mots page">
${avant ? `${avant}\n` : ''}<p class="scene__phrase">${e(phrase)}</p>${bouton ? `
<a class="scene__bouton" href="${cible}">${e(bouton)}</a>` : ''}${apres ? `\n${apres}` : ''}
</div>`;
// classe : le nom de la scène (« match ») ; lum : lumiere() ; dedans : le titre, l’objet et les mots, dans l’ordre du téléphone.
export const scene = ({ classe, lum = '', dedans }) => `<section class="scene scene--${classe}">
<div class="scene__fixe">
${lum ? `${lum}\n` : ''}${dedans}
</div>
</section>`;

// ---------- La feuille ----------

// tete : [à gauche, à droite], du HTML (la compétition, « English »…) ; pages : une ou deux colonnes (deux pages du programme à
// l’ordinateur, l’une après l’autre au téléphone) ; fil : le fil d’Ariane, en bas de la feuille.
export const feuille = ({ tete = null, pages, fil = '' }) => `<div class="feuille${pages.filter(Boolean).length > 1 ? ' feuille--double' : ''}">
${tete ? `<p class="feuille__tete"><span>${tete[0]}</span>${tete[1] ? ` ${tete[1]}` : ''}</p>\n` : ''}${pages.filter(Boolean).length > 1 ? pages.filter(Boolean).map((p) => `<div class="feuille__page">\n${p}\n</div>`).join('\n') : pages.filter(Boolean).join('\n')}${fil ? `\n${fil}` : ''}
</div>`;

// Un chapitre du programme. classe : les classes que la page (ou un test) connaît déjà (« regarder-premiers »).
export const chapitre = ({ id, titre, intro = '', corps = '', classe = '', niveau = 2 }) => `<section class="chap regarder-section${classe ? ` ${classe}` : ''}" aria-labelledby="${id}">
<h${niveau} id="${id}">${e(titre)}</h${niveau}>${intro ? `\n<p class="chap__intro">${e(intro)}</p>` : ''}${corps ? `\n${corps}` : ''}
</section>`;

// Une ligne de match du programme : un grand repère à gauche (l’heure sous le titre d’un jour ; ailleurs, le jour), le match et sa
// compétition, ses insignes. avecPage : la ligne entière mène à la page du match. suite : ses bars, ou son statut (du HTML).
const JOUR = (debut, options) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...options }).format(debut);
export const rangDuMatch = (match, { avecPage = false, sousUnJour = false, sansCompetition = false, suite = '' } = {}) => {
  const heure = match.heureConfirmee ? heureDeParis(match.debut) : 'heure à confirmer';
  const [grand, petit] = sousUnJour
    ? [match.heureConfirmee ? heure : '–', match.heureConfirmee ? '' : heure]
    : [JOUR(match.debut, { day: 'numeric' }), `${JOUR(match.debut, { weekday: 'long' })} ${JOUR(match.debut, { month: 'long' })}`];
  const dit = sousUnJour ? '' : `<span class="visuellement-cache">${e(capitale(jourEnLettres(match.debut)))} · </span>`;
  const infos = [sousUnJour ? '' : `<span class="rang__heure">${e(heure)}</span>`, sansCompetition ? '' : e(match.competition)].filter(Boolean).join(' ');
  const dedans = `<time class="rang__quand" datetime="${debutDe(match)}">${dit}<b${sousUnJour ? '' : ' aria-hidden="true"'}>${e(grand)}</b>${petit ? `<span${sousUnJour ? '' : ' aria-hidden="true"'}>${e(petit)}</span>` : ''}</time> <span class="rang__match"><span class="regarder-matchs__nom">${e(match.domicile.court)} – ${e(match.exterieur.court)}</span><small class="regarder-matchs__infos">${infos}${suite}</small></span>${paireDInsignes(match.domicile, match.exterieur, { fond: FOND })}`;
  return `<li>${avecPage ? `<a class="rang regarder-matchs__match" href="${cheminDuMatch(match)}">${dedans}</a>` : `<span class="rang regarder-matchs__match">${dedans}</span>`}</li>`;
};
export const rangs = (lignes) => `<ul class="rangs regarder-matchs">\n${lignes.join('\n')}\n</ul>`;

// Les renvois : une ligne réglée par lien. [adresse, texte, petite ligne au-dessus].
export const sommaire = (liens) => `<ul class="sommaire">\n${liens.filter(Boolean).map(([adresse, texte, petit]) => `<li class="regarder-suite"><a href="${e(adresse)}">${petit ? `<small>${e(petit)}</small> ` : ''}${e(texte)}</a></li>`).join('\n')}\n</ul>`;

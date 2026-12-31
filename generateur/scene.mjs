// « Carton, sous la lampe » (carton.css) : la mise en page des pages générées depuis le deuxième passage (22 décembre 2026).
// Une page, c’est une scène (la table la nuit, un titre d’affiche, un objet de carton, une phrase, un bouton), puis une
// feuille de papier composée comme le programme d’un match. Ce module écrit ces deux pièces et ce qui les remplit ; chaque
// page y met ses mots. Aucun style n’est écrit dans la page (la politique de sécurité n’en laisse passer aucun) : les couleurs
// des clubs sont des attributs SVG. Un objet est toujours décoratif (aria-hidden) : ses mots sont à côté, dans la page.
import { classesDeLaLigne } from './ajuster.mjs';
import { cheminDeLaVille, debutDe } from './jsonld.mjs';
import { heureDeParis, isoDeParis } from './heure.mjs';
import { clubDuDisque, dessinDe, insigne, paireDInsignes, TAILLES } from './insigne.mjs';
import { grandeHeure, VOIX } from './langue.mjs';
import { couleurVive } from './tableau.mjs';
import { auBoutDeLaLigne, avecSonChiffre, capitale, echapper as e } from './texte.mjs';
import { HEURE_MS } from './donnees.mjs';

// Les deux feuilles servies partout où il y a une scène : leurs longs commentaires sont ici, elles pèsent sur chaque page.
// carton.css, après styles.css, sur <body class="carton"> : une table la nuit (.scene), une feuille de papier (.feuille). Le comptoir, c’est deux
// planches répétées (--planche : leur largeur), éclairées en --lampe. Un grand titre posé sur la nuit ou sur le bois est éclairé par la même
// lampe que les objets : la crème de « Ici. » (à l’écran ; sur papier, il garde l’encre). « Pas encore de bar », déjà dit par la scène : une
// ligne calme ; l’invitation prend le grand titre. À l’ordinateur, le bois rentre dans la nuit en haut et en bas : aucun bord net de part et
// d’autre d’une feuille. À l’impression, « Imprimer les arrière-plans » coché : la nuit du bas de la scène ne sort pas non plus.
export const FEUILLE_DU_CARTON = '/carton.css';
// programme.css : ce qu’une page générée pose sur sa feuille (les bars, la liste d’attente, le partage…), à la place de regarder.css. Le grain
// du papier (img/carton/grain.svg) y est écrit : une demande de moins sur chaque page générée, dont la politique de sécurité l’admet. Un mot
// court du fil (« Paris ») s’y touche sur 44 px : jusqu’aux barres qui l’entourent.
export const FEUILLES_DU_CARTON = [FEUILLE_DU_CARTON, '/programme.css'];
// Ce qu’un club, une compétition et l’agenda ont en commun ; chacun charge en plus sa feuille, et elle seule.
export const FEUILLE_COMMUNE = '/suivre.css';
export const COULEUR_DU_CARTON = '#0A0B10';
const FOND = 'light';

// ---------- La lumière ----------

// La couleur d’un club sur la table : sa couleur vive ; un club tout en noir et blanc éclaire en blanc de papier ; un club
// sans couleurs connues, rien.
const BLANC_DE_PAPIER = '#D9D4C8';
export const lueurDe = (club) => couleurVive(club) ?? (clubDuDisque(club) ? BLANC_DE_PAPIER : null);
// Une couleur claire (un jaune, un blanc) baisse d’elle-même : les mots de la page passent dessus, le menu blanc et le grand titre
// crème (carton.css), à 4,5 contre 1 au moins, là où le bois est le plus clair (mesuré sur les 116 pages de clubs).
const canaux = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const NUIT = canaux(COULEUR_DU_CARTON);
const luminance = (c, force) => canaux(c).map((v, i) => v * force + NUIT[i] * (1 - force)).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((l, v, i) => l + v * [0.2126, 0.7152, 0.0722][i], 0);
const CLAIR_MAX = 0.097;
export const forceDe = (couleur, voulue) => {
  let force = voulue;
  while (force > 0.1 && luminance(couleur, force) > CLAIR_MAX) force -= 0.02;
  return Number(force.toFixed(2));
};
// La lumière d’un match (ou d’un club : le même des deux côtés) sur la table : une couleur de chaque côté. Rien si un
// club n’a pas de couleur connue : la lampe seule. id : unique dans la page.
export const lumiere = (a, b = a, { id = 'lum' } = {}) => {
  const [ca, cb] = [lueurDe(a), lueurDe(b)];
  if (!ca || !cb) return '';
  const degrade = (n, c, force) => `<radialGradient id="${id}-${n}"><stop offset="0" stop-color="${c}" stop-opacity="${force}"/><stop offset="0.5" stop-color="${c}" stop-opacity="${(force * 0.42).toFixed(2)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  return `<svg class="scene__ecrans" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs>${degrade('a', ca, forceDe(ca, 0.62))}${degrade('b', cb, forceDe(cb, 0.72))}</defs><circle cx="-6" cy="16" r="62" fill="url(#${id}-a)"/><circle cx="106" cy="70" r="62" fill="url(#${id}-b)"/></svg>`;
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
const LISERE = '<circle cx="100" cy="100" r="89" fill="none" stroke="#BBA77E" stroke-width=".8"/>';
const arc = (id, texte, bas) => `<text class="sb__bord"><textPath href="#${id}-${bas ? 'b' : 'h'}" startOffset="50%" text-anchor="middle">${e(texte)}</textPath></text>`;
const arcs = (id) => `<defs><path id="${id}-h" d="M25 100A75 75 0 0 1 175 100"/><path id="${id}-b" d="M17 100A83 83 0 0 0 183 100"/></defs>`;
const ligne = (classe, y, texte, { n = 99, max = 150 } = {}) => `<text class="${classe}" x="100" y="${y}" text-anchor="middle"${texte.length > n ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : ''}>${e(texte)}</text>`;
// Sans les couleurs des deux clubs, le tour porte quatre-vingt-dix traits : les minutes d’un match.
const MINUTES = '<circle cx="100" cy="100" r="95.6" fill="none" stroke="#14151F" stroke-width="5" pathLength="90" stroke-dasharray=".3 .7"/>';
const dater = (debut, langue, options) => new Intl.DateTimeFormat(VOIX[langue].locale, { timeZone: 'Europe/Paris', ...options }).format(debut);
const jourDuMois = (debut, langue) => dater(debut, langue, { day: 'numeric', month: 'short' });
const jourCourt = (debut, langue) => dater(debut, langue, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');

// L’encre d’un sous-bock : un SVG de 200 unités, posé par carton.css (.encre) sur la face du carton, un peu tourné.
export const encre = (dedans, { classe = '' } = {}) => `<svg class="encre${classe ? ` ${classe}` : ''}" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${dedans}</svg>`;
// Le carton : la photo, et ce qu’on y imprime (rien : un carton nu, celui du dessous d’une pile).
export const galet = (dessus = '', { classe = '' } = {}) => `<span class="galet${classe ? ` ${classe}` : ''}">${dessus}</span>`;

// Le sous-bock d’un match : son tour aux couleurs des deux clubs, ses deux disques, son heure (celle de Paris ; pas encore
// confirmée, son jour), son nom, son jour sur le bord. Sans disque connu pour les deux clubs : leurs deux noms, et l’heure entre eux.
// petit : dans une pile ou à côté d’une ligne, deux disques et l’heure seulement. sansHeure : un match reporté, annulé ou sorti du
// programme. souvenir : un match joué ; sa date à la place de l’heure, sa compétition sur le bord, jamais un score.
const dateDuSouvenir = (debut, langue) => dater(debut, langue, { day: 'numeric', month: 'short', year: 'numeric' });
export const encreDuMatch = (match, { id = 'sbm', langue = 'fr', petit = false, sansHeure = false, souvenir = false, heure = VOIX[langue].heure(match.debut) } = {}) => {
  const avecDisques = Boolean(insigne(match.domicile, { taille: TAILLES.liste, fond: FOND }) && insigne(match.exterieur, { taille: TAILLES.liste, fond: FOND }));
  const lHeure = match.heureConfirmee && !sansHeure ? heure : '';
  if (petit) {
    return encre(`${tour(match, { epaisseur: 12 })}${avecDisques ? `${disque(match.domicile, 24, 36, 74)}${disque(match.exterieur, 102, 36, 74)}` : ''}${lHeure ? `<text class="pile__h" x="100" y="${avecDisques ? 154 : 116}" text-anchor="middle">${e(lHeure)}</text>` : ''}`);
  }
  const [a, b] = [match.domicile.court, match.exterieur.court];
  const nom = `${a}${VOIX[langue].entre}${b}`;
  const dit = souvenir ? dateDuSouvenir(match.debut, langue) : lHeure || (sansHeure ? '' : jourDuMois(match.debut, langue));
  const milieu = dit ? ligne(`sb__heure${dit === lHeure ? '' : ' sb__date'}${avecDisques ? '' : ' sb__heure--seule'}`, avecDisques ? 124 : 115, dit) : '';
  const bas = milieu ? 144 : 152;
  const noms = !avecDisques ? `${ligne('sb__club', 70, a, { n: 16, max: 142 })}${ligne('sb__club', 144, b, { n: 16, max: 142 })}`
    : nom.length <= 19 ? ligne('sb__nom', milieu ? bas : 157, nom) : `${ligne('sb__nom', bas - 3, a, { n: 19, max: 150 })}${ligne('sb__nom', bas + 12, b, { n: 17, max: 138 })}`;
  return encre(`${tour(match) || MINUTES}${LISERE}${arcs(id)}${arc(id, souvenir ? match.competition : jourCourt(match.debut, langue), false)}${arc(id, 'Baromatch', true)}`
    + `${avecDisques ? `${disque(match.domicile, 40, 33, 58)}${disque(match.exterieur, 102, 33, 58)}` : ''}${milieu}${noms}`);
};
// bande : une bande de papier collée en travers (« Reporté ») : elle couvre l’encre, elle ne s’y mêle pas.
const bandeCollee = (mot) => `<svg class="bande" viewBox="0 0 200 44" aria-hidden="true" focusable="false"><path d="M3 5L197 1L199 40L1 43Z" fill="#FAF7F1"/><text x="100" y="32" text-anchor="middle">${e(mot)}</text></svg>`;
export const sousBockPhoto = (match, { classe = '', bande = '', ...options } = {}) => galet(`${encreDuMatch(match, options)}${bande ? bandeCollee(bande) : ''}`, { classe });
// Le grand sous-bock d’une page, le seul à porter ce nom : d’une page à l’autre, il vole jusqu’à sa place (carton.css).
export const VOYAGE = 'voyage';

// ---------- Le temps qui reste, imprimé sur un sous-bock ----------

// Le sous-bock posé sur le coin d’une affiche (deux-encres.mjs) : le jour du match dans le HTML (« dim. 3 / janv. » : l’affiche dit
// déjà l’heure), et /decompte.js l’imprime une fois en temps qui reste (« dans 12 j / 22 h »), puis change les chiffres à la minute.
// Sans lui, avec une horloge fausse, à plus de cent jours ou le match commencé : le jour, toujours vrai. Le dessin se tait pour un
// lecteur d’écran ; le premier <span>, caché, reçoit la phrase entière, une fois. C’est lui, le sous-bock qui voyage (VOYAGE).
// mots : deux mots à la place du jour ; « heure à / confirmer », pour un match dont l’heure n’est pas fixée : rien à compter ;
// « Commencé / à 20:45 » (compter : vrai), pour une page écrite pendant le match : decompte.js éteint l’éclipse à la fin.
// langue : celle de la page ; /decompte.js la lit sur <html lang>, et compte dans la même.
const COMPTE = { fr: { envoi: 'Coup d’envoi', dans: 'dans' }, en: { envoi: 'Kick-off', dans: 'in' } };
export const resteSurCarton = (match, { classe = '', id = 'rst', mots = null, compter = !mots, langue = 'fr' } = {}) => {
  const jour = (options) => dater(match.debut, langue, options);
  const bord = encre(`${LISERE}${arcs(id)}${arc(id, COMPTE[langue].envoi, false)}${arc(id, 'Baromatch', true)}`);
  const [haut, bas] = mots ?? [jour({ weekday: 'short', day: 'numeric' }), jour({ month: 'short' })];
  const dits = `<span class="reste__mots${mots ? ' reste__mots--longs' : ''}">${mots ? '' : `<small>${COMPTE[langue].dans}</small>`}<span><b>${e(haut)}</b><i></i></span><span><b>${e(bas)}</b><i></i></span></span>`;
  const carton = `<span class="galet ${VOYAGE}" aria-hidden="true">${bord}${dits}</span>`;
  if (!compter) return `<div class="reste objet${classe ? ` ${classe}` : ''}">${carton}</div>`;
  return `<div class="decompte reste objet${classe ? ` ${classe}` : ''}" data-decompte="${isoDeParis(match.debut)}"><span class="visuellement-cache"></span>${carton}</div>`;
};

// ---------- L’heure en volets, puis le temps qui reste ----------

// Les volets disent l’heure du coup d’envoi ; /decompte.js les tourne une fois sur le temps qui reste (« dans 12 j 23 h »), puis
// change les chiffres à la minute. Sans lui, avec une horloge fausse ou le match commencé : l’heure, toujours vraie. Les volets
// se taisent pour un lecteur d’écran ; le premier <span>, caché, reçoit la phrase entière, une fois. À poser une fois par page,
// pour un match dont l’heure est confirmée et à venir (tableau.mjs, tableauPossible).
export const compte = (match, { classe = '' } = {}) => {
  const [h, m] = heureDeParis(match.debut).split(':');
  return `<p class="decompte compte${classe ? ` ${classe}` : ''}" data-decompte="${debutDe(match)}"><span class="visuellement-cache"></span><span class="compte__volets" aria-hidden="true"><small><span>Coup d’envoi</span><em> dans</em></small><b>${h}</b><i></i><b>${m}</b><i></i></span></p>`;
};

// ---------- La scène ----------

// Ce qui n’est vrai qu’au jour du passage (« Rien au programme ce soir. », « Le PSG joue ce soir ? Rien au programme. ») se dit sur la page, et
// jamais dans l’extrait d’un moteur, qui le montrerait encore un autre soir. L’attribut que Google lit pour cela, sur un <span>, un <div> ou
// une <section> seulement (sa page sur la balise meta robots, dans les sources de l’audit SEO d’octobre).
export const SANS_EXTRAIT = ' data-nosnippet';
// Un titre d’affiche, ligne par ligne (la page dit où il se coupe) : une espace entre deux lignes, pour qu’un lecteur d’écran
// et un robot lisent une phrase. Chaque ligne tient la largeur, quel que soit le nom (ajuster.mjs) ; la feuille de la page peut
// borner sa hauteur (--haut). cache : la suite du titre, dite et indexée, mais qui ne se dessine pas. duJour : un titre vrai ce jour-là
// seulement (SANS_EXTRAIT).
export const ligneAjustee = (texte, classe = '') => `<span class="${classe ? `${classe} ` : ''}${classesDeLaLigne(texte)}">${e(texte)}</span>`;
export const titreEnLignes = (lignes, { classe = '', cache = '', duJour = false } = {}) => `<div class="titre page"${duJour ? SANS_EXTRAIT : ''}><h1 class="regarder-titre titre__h${classe ? ` ${classe}` : ''}">${lignes.map((l) => ligneAjustee(l)).join(' ')}${cache ? `<span class="visuellement-cache">${e(cache)}</span>` : ''}</h1></div>`;
// La phrase et le bouton de la page : le seul bouton ambre. ouverte : l’appli est sur les stores, la phrase seule.
export const motsDeLaScene = ({ avant = '', phrase, bouton = '', cible = '%attente%', apres = '' }) => `<div class="scene__mots page">
${avant ? `${avant}\n` : ''}<p class="scene__phrase">${e(phrase)}</p>${bouton ? `
<a class="scene__bouton" href="${cible}">${e(bouton)}</a>` : ''}${apres ? `\n${apres}` : ''}
</div>`;
// « Comment en trouver un ? » : juste après « Pas encore de bar… », au premier écran, le guide (il n’existe qu’en français). La seule réponse
// utile pour ce soir ; la feuille ne le répète pas.
export const commentEnTrouver = ({ premiersBars: t }) => (t.commentEnTrouver ? ` <a class="scene__aide" href="/trouver-un-bar-qui-diffuse-le-match.html">${e(t.commentEnTrouver)}</a>` : '');
// classe : le nom de la scène (« match ») ; lum : lumiere() ; dedans : le titre, l’objet et les mots, dans l’ordre du téléphone.
export const scene = ({ classe, lum = '', dedans }) => `<section class="scene scene--${classe}">
<div class="scene__fixe">
${lum ? `${lum}\n` : ''}${dedans}
</div>
</section>`;

// ---------- Où en est un match ----------

// Une seule règle pour tout le site : « Commencé » au coup d’envoi, « Joué » 2 h 15 plus tard ; 3 h pour un match qui peut aller en
// prolongation (tout ce qui n’est pas un championnat). finDuMatch : l’instant où « Commencé » devient « Joué » ; etatDuMatch : '' (à
// venir, à l’heure pas confirmée, reporté ou annulé), 'commence' ou 'joue'.
export const CHAMPIONNATS = new Set(['Ligue 1', 'Ligue 2', 'Premier League', 'LaLiga', 'Serie A', 'Bundesliga']);
export const finDuMatch = (match) => match.debut + (CHAMPIONNATS.has(match.competition) ? 2.25 : 3) * HEURE_MS;
export const etatDuMatch = (match, maintenant) => {
  if (match.statut || match.heureConfirmee === false || match.debut > maintenant) return '';
  return finDuMatch(match) > maintenant ? 'commence' : 'joue';
};

// ---------- La feuille ----------

// Une page du programme (la moitié de la feuille, à l’ordinateur), ou ce qui tient sur les deux.
export const pageDeLaFeuille = (html) => `<div class="feuille__page">\n${html}\n</div>`;
export const surLesDeuxPages = (html) => `<div class="feuille__large">\n${html}\n</div>`;
// fil : le fil d’Ariane (gabarits.mjs, fil), sur la bande en tête de la feuille, à gauche ; « English » vient se poser à droite quand
// la page a une jumelle (anglais.mjs, avecLesLangues) ; tete : une rubrique à sa place, sur une page sans fil. pages : une ou deux
// colonnes (deux pages du programme à l’ordinateur, l’une après l’autre au téléphone) ; large : ce qui tient ensuite toute la
// largeur ; corps : à la place des deux, une suite à soi de pageDeLaFeuille et de surLesDeuxPages, dans l’ordre du téléphone.
export const feuille = ({ fil = '', tete = '', pages = [], large = '', corps = '' }) => {
  const colonnes = pages.filter(Boolean);
  const dedans = corps || [colonnes.length > 1 ? colonnes.map(pageDeLaFeuille).join('\n') : colonnes.join('\n'), large && surLesDeuxPages(large)].filter(Boolean).join('\n');
  return `<div class="feuille${corps || colonnes.length > 1 ? ' feuille--double' : ''}">
<div class="feuille__tete">
${fil || `<p>${tete}</p>`}
</div>
${dedans}
</div>`;
};

// Beaucoup de jours à venir (la Premier League en montre seize) : à l’ordinateur, leurs plis tiennent les deux pages, en deux colonnes à
// soi (ouvrir un jour ne déplace que les siens), au lieu d’une colonne à côté d’une page vide ; au téléphone, une seule liste (competition.css).
export const plisEnDeux = (plis) => {
  const moitie = Math.ceil(plis.length / 2);
  return `<div class="plis">\n${[plis.slice(0, moitie), plis.slice(moitie)].map((colonne) => `<div>\n${colonne.join('\n')}\n</div>`).join('\n')}\n</div>`;
};

// Les bars d’un match ou d’une ville, rangés par lieu : à gauche l’arrondissement en grand (« 11e »), à droite ses bars, chacun une
// entrée du programme (gabarits.mjs, carteDuBar). quartiers : [{ arrondissement, elements }] (pages.mjs, grouperParLieu) ; carte :
// l’élément (une soirée ou un bar) → son HTML ; niveau : celui du titre de l’arrondissement, un sous celui de la ville.
export const lieux = (quartiers, carte, { niveau = 4, ancres = false, langue = 'fr' } = {}) => quartiers.map(({ arrondissement, elements }) => {
  const enFrancais = `${arrondissement?.numero}${VOIX.fr.rang(arrondissement?.numero)}`;
  return `<div class="lieu">
${arrondissement ? `<h${niveau} class="regarder-quartier"${ancres ? ` id="${arrondissement.ancre}"` : ''}>${e(arrondissement.libelle.slice(0, -enFrancais.length))}<b>${arrondissement.numero}${VOIX[langue].rang(arrondissement.numero)}</b></h${niveau}>\n` : ''}<ul class="regarder-cartes">
    ${elements.map((element) => carte(element, arrondissement ? niveau + 1 : niveau)).join('\n    ')}
</ul>
</div>`;
}).join('\n');
export const titreDeLaVille = (ville, { niveau = 3 } = {}) => `<h${niveau} class="regarder-ville"><a href="${cheminDeLaVille(ville)}">${e(ville.nom)}</a></h${niveau}>`;

// Un chapitre du programme. classe : les classes que la page (ou un test) connaît déjà (« regarder-premiers »).
// duJour : la fin de l’intro, vraie ce jour-là seulement (« Page mise à jour le lundi 28 décembre. ») : hors de l’extrait d’un moteur, et de
// l’empreinte de la page (etat.mjs).
export const chapitre = ({ id, titre, intro = '', duJour = '', corps = '', classe = '', niveau = 2 }) => `<section class="chap regarder-section${classe ? ` ${classe}` : ''}" aria-labelledby="${id}">
<h${niveau} id="${id}">${e(titre)}</h${niveau}>${intro || duJour ? `\n<p class="chap__intro">${e(intro)}${duJour ? `${intro ? ' ' : ''}<span${SANS_EXTRAIT}>${e(duJour)}</span>` : ''}</p>` : ''}${corps ? `\n${corps}` : ''}
</section>`;

// Un jour, dans l’ordre où on le dit : « dimanche » au-dessus, « 3 janvier » dessous, le numéro en grand (carton.css, .jour-bloc). Le même
// partout où un jour est écrit en grand. Il se tait : la date entière est à côté, pour un lecteur d’écran.
export const jourEnBloc = (debut, langue = 'fr') => {
  const [semaine, numero, mois] = VOIX[langue].jour(debut).split(' ');
  return `<span class="jour-bloc" aria-hidden="true"><span>${e(semaine)}</span> <b>${numero.replace(/\D+$/, (rang) => `<sup>${rang}</sup>`)}</b> <span>${e(mois)}</span></span>`;
};

// Une ligne de match du programme : un grand repère à gauche (l’heure sous le titre d’un jour ; ailleurs, le jour), le match et sa
// compétition, ses insignes. avecPage : la ligne entière mène à la page du match. suite : ses bars, ou son statut (du HTML).
const A_CONFIRMER = { fr: 'heure à confirmer', en: 'time to be confirmed' };
export const rangDuMatch = (match, { avecPage = false, sousUnJour = false, sansCompetition = false, suite = '', langue = 'fr' } = {}) => {
  const voix = VOIX[langue];
  const heure = match.heureConfirmee ? voix.heure(match.debut) : A_CONFIRMER[langue];
  const [grand, petit = ''] = match.heureConfirmee ? grandeHeure(heure) : ['–', heure];
  const repere = sousUnJour ? `<b>${e(grand)}</b>${petit ? `<span>${petit}</span>` : ''}` : `<span class="visuellement-cache">${e(capitale(voix.jour(match.debut)))} · </span>${jourEnBloc(match.debut, langue)}`;
  const infos = [sousUnJour ? '' : `<span class="rang__heure">${e(heure)}</span>`, sansCompetition ? '' : e(avecSonChiffre(match.competition))].filter(Boolean).join(' · ');
  const dedans = `<time class="rang__quand" datetime="${debutDe(match)}">${repere}</time> <span class="rang__match"><span class="regarder-matchs__nom">${e(match.domicile.court)}${auBoutDeLaLigne(voix.entre)}${e(match.exterieur.court)}</span><small class="regarder-matchs__infos">${infos}${suite}</small></span>${paireDInsignes(match.domicile, match.exterieur, { fond: FOND })}`;
  return `<li>${avecPage ? `<a class="rang regarder-matchs__match" href="${voix.adresse(match)}">${dedans}</a>` : `<span class="rang regarder-matchs__match">${dedans}</span>`}</li>`;
};
export const rangs = (lignes) => `<ul class="rangs regarder-matchs">\n${lignes.join('\n')}\n</ul>`;

// Les renvois : une ligne réglée par lien. [adresse, texte, petite ligne au-dessus], ou un lien déjà écrit (suivre.mjs, lienDuClub).
export const sommaire = (liens) => `<ul class="sommaire">\n${liens.filter(Boolean).map((lien) => {
  if (typeof lien === 'string') return `<li class="regarder-suite">${lien}</li>`;
  const [adresse, texte, petit] = lien;
  return `<li class="regarder-suite"><a href="${e(adresse)}">${petit ? `<small>${e(petit)}</small> ` : ''}${e(texte)}</a></li>`;
}).join('\n')}\n</ul>`;

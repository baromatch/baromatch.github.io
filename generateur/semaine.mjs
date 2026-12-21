// « La semaine » (/matchs/) et ses piles, dans la direction « Carton, sous la lampe » (22 décembre 2026) : sept jours, sept
// piles de sous-bocks sur la table, puis le programme sur sa feuille, jour par jour. « Ce soir » reprend les piles, en petit.
// Une pile est aussi haute que le jour a de matchs : un sous-bock par match, aux couleurs des deux clubs sur sa tranche. Dessus,
// le premier coup d’envoi du jour (la règle est la même pour tous : aucun match n’est « l’affiche » du jour), dessous les
// suivants, dans l’ordre. Un match reporté ou annulé n’y est pas (sa ligne, sur la feuille, le dit). Un jour sans match laisse
// la marque d’un sous-bock. Et une pile penche avec sa journée : chaque sous-bock est posé d’autant plus à droite que son
// coup d’envoi est tard. Rien ne l’explique ; c’est vrai.
// Tout est dit en mots dans le nom du lien ; le dessin est décoratif (aria-hidden).
import { CHEMIN_DE_L_AFFICHE, joursDeLaSemaine, matchsDeLAffiche, TEXTES_DES_AFFICHES } from './affiche.mjs';
import { heureDeParis, heureDuJour, jourDeParis, jourEnLettres } from './heure.mjs';
import { clubDuDisque, dessinDe, insigne, TAILLES } from './insigne.mjs';
import { encre, encreDuMatch, galet, rangs } from './scene.mjs';
import { cheminDeLaCompetition, cheminDuClub, TEXTES_SUIVRE } from './suivre.mjs';
import { accorder, capitale, echapper as e } from './texte.mjs';

export const FEUILLE_DE_LA_SEMAINE = '/semaine.css';
// Une pile montre au plus ce nombre de sous-bocks (son nombre de matchs, lui, est toujours écrit).
export const SOUS_BOCKS_PAR_PILE = 24;

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
const midiDe = (jour) => Date.parse(`${jour}T12:00:00Z`);
const morceau = (instant, options) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...options }).format(instant);

// ---------- L’ordre des matchs ----------

// Le premier coup d’envoi d’abord ; à la même heure, un club de Paris (le site est celui de Paris), puis les clubs les plus
// suivis en France (la liste de suivre.json, dans son ordre), puis l’ordre des adresses.
const CLUBS_DE_PARIS = ['psg', 'paris-fc'];
export const dansLOrdre = (suivre = TEXTES_SUIVRE) => {
  const suivis = [...new Set([...CLUBS_DE_PARIS, ...Object.keys(suivre.clubs).filter((cle) => !cle.startsWith('_'))])];
  const rang = (m) => Math.min(...[m.domicile, m.exterieur].map((club) => (suivis.includes(club.cle) ? suivis.indexOf(club.cle) : suivis.length)));
  return (a, b) => a.debut - b.debut || rang(a) - rang(b) || a.slug.localeCompare(b.slug);
};

// ---------- Les piles ----------

// Les deux demi-tours d’un sous-bock, dessinés une fois : chaque tranche les reprend et leur donne ses couleurs (stroke : la
// seconde du club, dessous ; color : la première, par traits). Une planche à elle, pas celle des insignes (partagerLesDessins).
export const PLANCHE_DES_TOURS = `<svg class="tours" width="0" height="0" aria-hidden="true" focusable="false">${[['a', 0], ['b', 1]].map(([id, sens]) => {
  const d = `M100 6A94 94 0 0 ${sens} 100 194`;
  return `<symbol id="tour-${id}" viewBox="0 0 200 200"><path d="${d}"/><path d="${d}" stroke="currentColor" pathLength="100" stroke-dasharray="36 28 36"/></symbol>`;
}).join('')}</svg>`;
const couleursDuTour = (club) => {
  const connu = clubDuDisque(club);
  if (!connu) return null;
  const { bandes, fiche } = dessinDe(connu);
  if (bandes) return [bandes.bands[1] ?? bandes.bands[0], bandes.bands[0]];
  return [fiche.colours.secondary ?? fiche.colours.primary, fiche.colours.primary];
};
const tranche = (match) => {
  const cotes = [couleursDuTour(match.domicile), couleursDuTour(match.exterieur)];
  if (cotes.some((c) => !c)) return '';
  return encre(`<g fill="none" stroke-width="12">${cotes.map(([dessous, dessus], i) => `<use href="#tour-${'ab'[i]}" stroke="${dessous}" color="${dessus}"/>`).join('')}</g>`);
};
// L’heure de Paris du coup d’envoi, de midi à 22 h : la place du sous-bock dans sa pile (semaine.css, .h12 à .h22).
const penche = (match) => `h${Math.min(22, Math.max(12, heureDuJour(match.debut)))}`;

// Les sous-bocks d’un jour, du dessous au dessus : du dernier coup d’envoi au premier, qui porte ses deux disques et son heure.
const sousBocks = (joues) => joues.slice(0, SOUS_BOCKS_PAR_PILE).reverse()
  .map((m, i, tous) => galet(i === tous.length - 1 ? encreDuMatch(m, { petit: true }) : tranche(m), { classe: penche(m) }));

// Une pile. jour : « 2026-12-26 » ; matchs : les siens, dans l’ordre ; adresse : où elle mène, quand le jour a un match (même
// reporté) ; nom : le jour écrit court (« ce soir », « sam. 26 »).
const pile = ({ jour, matchs, adresse, nom, textes: t }) => {
  const joues = matchs.filter((m) => !m.statut);
  const cartons = sousBocks(joues);
  const jourDit = capitale(jourEnLettres(midiDe(jour)));
  const [premier] = joues;
  const compte = joues.length ? accorder(joues.length, 'match', 'matchs') : matchs.length ? t.statuts[matchs[0].statut] : t.pasDeMatch;
  const dit = premier ? remplir(joues.length > 1 ? t.dit : t.ditUn, { jour: jourDit, matchs: compte, match: nomCourt(premier), heure: premier.heureConfirmee ? ` à ${heureDeParis(premier.debut)}` : '' }) : `${jourDit}, ${compte}`;
  const dedans = `<span class="pile__carton" aria-hidden="true">${cartons.join('') || `<span class="pile__marque">${e(compte)}</span>`}</span><span class="visuellement-cache">${e(dit)}</span><span class="pile__jour" aria-hidden="true">${e(nom)}${cartons.length ? `<small>${e(compte)}</small>` : ''}</span>`;
  const classe = `pile${cartons.length > 1 ? ` n${cartons.length}` : ''}${cartons.length ? '' : ' pile--vide'}`;
  return `<li>${adresse && matchs.length ? `<a class="${classe}" href="${adresse}">${dedans}</a>` : `<span class="${classe}">${dedans}</span>`}</li>`;
};

// Des jours de Paris (« 2026-12-26 »), chacun avec ses matchs dans l’ordre ; sans liste de jours, ceux qui ont un match.
export const parJour = (matchs, jours = [...new Set(matchs.map((m) => jourDeParis(m.debut)))].sort(), ordre = dansLOrdre()) => jours
  .map((jour) => ({ jour, matchs: matchs.filter((m) => jourDeParis(m.debut) === jour).sort(ordre) }));

// Les sept piles. adresseDe(jour) : l’adresse de la pile ; auJour : le mot du premier jour (« ce soir », « aujourd’hui »).
// Une pile grandit d’un sous-bock par match, de moins en moins vite (HAUTEURS, en part de la largeur d’un sous-bock ; semaine.css
// a les mêmes, .n2 à .n24) : une tour de vingt matchs reste sur l’écran. Au téléphone, deux rangs (quatre jours, puis trois) :
// leur hauteur, écrite en classes comme la longueur d’un titre (carton.css, u et d), donne la largeur des sous-bocks, pour que
// la scène tienne dans l’écran quel que soit le programme.
const FACE = 0.87;
export const hauteurDeLaPile = (n) => (n <= 4 ? 0.085 * Math.max(0, n - 1) : 0.255 + 0.11 * Math.log2(n / 4));
export const piles = (jours, { adresseDe, auJour, textes, titre, classe = '' }) => {
  const plusHaute = (rang) => FACE + hauteurDeLaPile(Math.min(SOUS_BOCKS_PAR_PILE, Math.max(...rang.map(({ matchs }) => matchs.filter((m) => !m.statut).length))));
  const dixiemes = Math.ceil((plusHaute(jours.slice(0, 4)) + plusHaute(jours.slice(4))) * 10);
  return `<ol class="piles u${Math.floor(dixiemes / 10)} d${dixiemes % 10}${classe ? ` ${classe}` : ''}" aria-label="${e(titre)}">
${jours.map(({ jour, matchs }, i) => pile({ jour, matchs, adresse: adresseDe(jour, i), nom: i === 0 ? auJour : `${morceau(midiDe(jour), { weekday: 'short' })} ${Number(jour.slice(8))}`, textes })).join('\n')}
</ol>`;
};

// ---------- Le programme ----------

// Les lignes d’un jour : l’heure en grand ; une heure déjà écrite sur la ligne du dessus se fait discrète, elle reste lue. Un nom qui
// passe à la ligne se coupe après le tiret, jamais devant.
export const lignesDuJour = (matchs, ligneDe) => rangs(matchs.map((m, i) => {
  const meme = i > 0 && m.heureConfirmee && matchs[i - 1].heureConfirmee && matchs[i - 1].debut === m.debut;
  const ligne = ligneDe(m).replace(/(<span class="regarder-matchs__nom">[^<]*?) – /, '$1\u00a0– ');
  return meme ? ligne.replace('<li>', '<li class="meme-heure">') : ligne;
}));
// Une section écrite par gabarits.mjs (« Pas encore de bar », « Comment ça marche »), composée en chapitre du programme.
export const enChapitre = (section) => section.replace('<section class="regarder-section', '<section class="chap regarder-section');

// Le titre d’un jour : son chiffre en très grand, le nom du jour et le mois à côté. avant : « Ce soir », « Aujourd’hui ».
const chiffre = (jour) => (Number(jour.slice(8)) === 1 ? '1<small>er</small>' : String(Number(jour.slice(8))));
export const titreDuJour = (jour, { id, avant = '', niveau = 2 } = {}) => {
  const nom = morceau(midiDe(jour), { weekday: 'long' });
  return `<h${niveau} class="date__h" id="${id}"><span>${avant ? `${e(avant)}, ${e(nom)}` : e(capitale(nom))}</span> <b>${chiffre(jour)}</b> <span>${e(morceau(midiDe(jour), { month: 'long' }))}</span></h${niveau}>`;
};

// Un jour de la semaine d’après : un pli, fermé ; son contenu est dans la page (chaque page de match garde son lien).
const pli = ({ jour, matchs }, ligneDe) => `<details class="pli"><summary><b>${chiffre(jour)}</b> <span>${e(capitale(morceau(midiDe(jour), { weekday: 'long' })))}<small>${e(morceau(midiDe(jour), { month: 'long' }))}</small></span> <i>${e(accorder(matchs.length, 'match', 'matchs'))}</i></summary>
${lignesDuJour(matchs, ligneDe)}
</details>`;
export const plis = (jours, ligneDe) => jours.map((j) => pli(j, ligneDe)).join('\n');

// ---------- Par club et par compétition ----------

// Les clubs de la liste (suivre.json), chacun un sous-bock à son insigne, posé sur la feuille ; puis les compétitions, en index.
export const parClubEtCompetition = ({ clubs, aVenir, t = TEXTES_SUIVRE }) => {
  const joues = aVenir.filter((m) => !m.statut);
  const combien = (n) => accorder(n, 'match', 'matchs');
  const duClub = (cle) => joues.filter((m) => m.domicile.cle === cle || m.exterieur.cle === cle).length;
  const lesClubs = Object.keys(t.clubs).filter((cle) => !cle.startsWith('_'));
  const lesCompetitions = Object.entries(t.competitions).filter(([nom]) => !nom.startsWith('_'));
  const disque = (cle) => insigne({ cle }, { taille: TAILLES.liste, fond: 'light' }).replace(/ width="\d+" height="\d+"/, ' width="200" height="200"');
  return `<section class="chap chap--large regarder-section suivre" aria-labelledby="titre-suivre">
<h2 id="titre-suivre">${e(t.liens.titre)}</h2>
<div class="chap__corps">
<h3 class="visuellement-cache">${e(t.liens.clubs)}</h3>
<ul class="collection">
${lesClubs.map((cle) => `<li><a href="${cheminDuClub(cle)}">${galet(encre(disque(cle)))}<b>${e(clubs[cle]?.court ?? cle)}</b> <small>${e(combien(duClub(cle)))}</small></a></li>`).join('\n')}
</ul>
<h3 class="visuellement-cache">${e(t.liens.competitions)}</h3>
<ul class="index">
${lesCompetitions.map(([nom, c]) => `<li><a href="${cheminDeLaCompetition(c.cle)}">${e(nom)} <small>${e(combien(joues.filter((m) => m.competition === nom).length))}</small></a></li>`).join('\n')}
</ul>
</div>
</section>`;
};

// ---------- L’affiche à imprimer ----------

// L’affiche de la semaine, en petit, telle qu’elle s’imprime (affiche.mjs : ses mots, ses dates, ses matchs) : un dessin.
const LIGNES_DE_L_AFFICHE = 13;
const afficheEnPetit = (donnees) => {
  const f = TEXTES_DES_AFFICHES.feuille;
  const jours = joursDeLaSemaine(donnees.maintenant);
  const matchs = matchsDeLAffiche(donnees).slice(0, LIGNES_DE_L_AFFICHE);
  const [debut, fin] = [jours[0], jours.at(-1)].map((j) => jourEnLettres(midiDe(j)));
  const dates = remplir(f.dates, { debut: jours[0].slice(0, 7) === jours.at(-1).slice(0, 7) ? debut.split(' ').slice(0, 2).join(' ') : debut, fin });
  let [y, avant] = [52, ''];
  const lignes = matchs.map((m) => {
    const jour = jourDeParis(m.debut);
    const nouveau = jour !== avant;
    avant = jour;
    y += nouveau ? 17 : 12;
    return `${nouveau ? `<path d="M14 ${y - 10}h182"/><text x="14" y="${y}">${e(capitale(morceau(midiDe(jour), { weekday: 'short', day: 'numeric' })))}</text>` : ''}<text x="62" y="${y}">${e(m.heureConfirmee ? heureDeParis(m.debut) : '–')}</text><text x="90" y="${y}"${nomCourt(m).length > 25 ? ' textLength="106" lengthAdjust="spacingAndGlyphs"' : ''}>${e(nomCourt(m))}</text>`;
  }).join('');
  return `<svg class="affiche-en-petit" viewBox="0 0 210 297" aria-hidden="true" focusable="false"><text class="affiche-en-petit__titre" x="13" y="33">${e(f.titre)}</text><text class="affiche-en-petit__dates" x="14" y="45">${e(dates)}</text>${lignes}<text class="affiche-en-petit__pied" x="14" y="284">${e(f.adresse)}</text></svg>`;
};
// La nappe : la table revient, l’affiche posée dessus, un seul lien pour le patron d’un bar.
export const nappeDeLAffiche = ({ donnees, textes: t }) => `<section class="nappe nappe--affiche" aria-labelledby="titre-affiche">
<a class="page" href="${CHEMIN_DE_L_AFFICHE}">${afficheEnPetit(donnees)}
<span><small>${e(t.pour)}</small> <strong class="nappe__titre" id="titre-affiche">${e(t.titre)}</strong> <span class="nappe__note">${e(t.suite)}</span></span></a>
</section>`;

// ---------- Les villes ----------

// Les villes, en très grand, l’une après l’autre : leur nom seul se voit, la phrase entière se lit à voix haute et par un robot.
// villes : [{ nom, chemin, note }], la première est la première montrée (Paris, où Baromatch commence).
export const lesVilles = (villes, { avant }) => `<ul class="villes">
${villes.map(({ nom, chemin, note = '' }) => `<li><a href="${chemin}"><span class="visuellement-cache">${e(avant)} </span>${e(nom)}${note ? ` <small>${e(note)}</small>` : ''}</a></li>`).join('\n')}
</ul>`;

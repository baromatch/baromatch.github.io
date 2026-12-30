// « La semaine » (/matchs/) et ses piles, dans la direction « Carton, sous la lampe » (22 décembre 2026) : sept jours, sept
// piles de sous-bocks sur la table, puis le programme sur sa feuille, jour par jour. « Ce soir » reprend les piles, en petit.
// Une pile est aussi haute que le jour a de matchs : un sous-bock par match, aux couleurs des deux clubs sur sa tranche. Dessus,
// le premier coup d’envoi du jour (la règle est la même pour tous : aucun match n’est « l’affiche » du jour), dessous les
// suivants, dans l’ordre. Un match reporté ou annulé n’y est pas (sa ligne, sur la feuille, le dit). Un jour sans match laisse
// la marque d’un sous-bock. Et une pile penche avec sa journée : chaque sous-bock est posé d’autant plus à droite que son
// coup d’envoi est tard. Rien ne l’explique ; c’est vrai.
// Tout est dit en mots dans le nom du lien ; le dessin est décoratif (aria-hidden).
import { CHEMIN_DE_L_AFFICHE, joursDeLaSemaine, matchsDeLAffiche, TEXTES_DES_AFFICHES } from './affiche.mjs';
import { dateCourte, heureDeParis, heureDuJour, jourDeParis, jourEnLettres } from './heure.mjs';
import { clubDuDisque, insigne, TAILLES } from './insigne.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { datesDuTour, jourEnClair, lesToursAttendus } from './journee.mjs';
import { adresseDe } from './jsonld.mjs';
import { TEXTES as TEXTES_DU_PARTAGE } from './partage.mjs';
import { encre, encreDuMatch, galet, rangs } from './scene.mjs';
import { cheminDeLaCompetition, cheminDuClub, TEXTES_SUIVRE } from './suivre.mjs';
import { couleurVive } from './tableau.mjs';
import { accorder, capitale, echapper as e, enumerer } from './texte.mjs';

export const FEUILLE_DE_LA_SEMAINE = '/semaine.css';
// Les piles et les lignes de matchs, que « Ce soir » reprend. Les deux feuilles sont servies : leurs longs commentaires sont ici.
// - piles.css. --c : la largeur d’un sous-bock ; --pas : ce que chacun laisse voir de celui d’en dessous, en part de sa largeur (les
//   hauteurs de hauteurDeLaPile) ; .h12 à .h22 : la pile penche avec l’heure de ses coups d’envoi. Ceux du dessous ne montrent que leur
//   bord : leur encre est posée sans se fondre dans le carton (vingt fusions de moins). Deux jours ne se touchent jamais : --c, et
//   --penche (la moitié d’un centième par heure sur « La semaine »), laissent du bois entre leurs piles. L’heure est à chaque ligne,
//   de la même encre (grise, une heure répétée se lisait « annulé ») ; entre deux matchs à la même heure, aucun trait. Texte agrandi : ce qui était côte à côte passe l’un sous l’autre (mesuré en rem).
//   Le nom d’un jour a la même taille et les mêmes lettres sur les sept piles : celle où « aujourd’hui » tient dans sa colonne.
// - semaine.css. --pris : ce que prennent l’en-tête (--tete), le titre, les noms des jours, la phrase, le bouton et le bord de la feuille ;
//   les piles ont le reste (--c), pour que la scène tienne dans un écran de téléphone quel que soit le programme.
export const FEUILLE_DES_PILES = '/piles.css';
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

// ---------- La réponse ----------

// Les tours prévus que la liste n’a pas encore (journee.mjs), de toutes les compétitions, le plus proche d’abord.
const lesTours = (matchs, maintenant, { competitions } = TEXTES_SUIVRE) => Object.entries(competitions).filter(([nom]) => !nom.startsWith('_'))
  .flatMap(([nom, { nom: competition, tours = [] }]) => lesToursAttendus(tours, matchs.filter((m) => m.competition === nom && !m.statut), maintenant).map((tour) => ({ ...tour, competition })))
  .toSorted((a, b) => a.du.localeCompare(b.du));
// Ces jours sans match, avec « attendu » quand un tour y est prévu : ils ne disent pas « rien au programme ».
export const avecLesToursAttendus = (jours, matchs, maintenant) => {
  const tours = lesTours(matchs, maintenant);
  return jours.map((j) => (j.matchs.length ? j : { ...j, attendu: tours.some(({ du, au }) => j.jour >= du && j.jour <= au) }));
};
// « 56 matchs du 30 décembre au 5 janvier, dont Brest – OM samedi à 17:00 et Lens – PSG dimanche à 20:45. » : le prochain grand match
// du club le plus suivi (suivre.json : le PSG, puis l’OM), puis celui du club suivant, jamais deux fois le même club, dans l’ordre des jours. Un match commencé ou sans heure sûre
// compte, mais n’est pas nommé. matchs : ceux des sept jours qui se jouent ; tous : la liste entière, pour savoir quel tour manque ; jours : le premier et le dernier.
const SUIVIS = [...Object.keys(TEXTES_SUIVRE.clubs).filter((cle) => !cle.startsWith('_')), ...TEXTES_SUIVRE.journee.dAbord];
const rangsDe = (m) => [m.domicile.cle, m.exterieur.cle].map((cle) => SUIVIS.indexOf(cle)).filter((i) => i >= 0);
// Le rang d’un match par son club le plus suivi (0 : le PSG) ; un match sans club suivi, après tous. francais : les seuls clubs français de la liste.
export const rangDeSuivi = ({ francais = false } = {}) => {
  const n = francais ? Object.keys(TEXTES_SUIVRE.clubs).filter((cle) => !cle.startsWith('_')).length : SUIVIS.length;
  return (m) => Math.min(...rangsDe(m), n);
};
const lePlusAttendu = (matchs) => matchs.toSorted((a, b) => Math.min(...rangsDe(a), SUIVIS.length) - Math.min(...rangsDe(b), SUIVIS.length) || rangsDe(b).length - rangsDe(a).length || a.debut - b.debut)[0];
const lesDeuxPlusAttendus = (matchs) => {
  const premier = lePlusAttendu(matchs);
  const clubs = premier ? [premier.domicile.cle, premier.exterieur.cle] : [];
  return [premier, lePlusAttendu(matchs.filter((m) => !clubs.includes(m.domicile.cle) && !clubs.includes(m.exterieur.cle)))].filter(Boolean);
};
export const enUnePhrase = ({ matchs, tous = matchs, jours: [premier, dernier], maintenant, textes: t }) => {
  if (!matchs.length) {
    // D’un tour dont seul le week-end est sûr, le lundi ne le dit plus : son week-end est passé.
    const tour = lesTours(tous, maintenant).find(({ au, weekEnd }) => !weekEnd || au > jourDeParis(maintenant));
    return tour ? e(remplir(t.attendu, { tour: tour.fr, competition: tour.competition, dates: datesDuTour(tour) })) : '';
  }
  const nommes = lesDeuxPlusAttendus(matchs.filter((m) => m.heureConfirmee && m.debut > maintenant)).toSorted((a, b) => a.debut - b.debut);
  const lesquels = enumerer(nommes.map((m) => remplir(t.match, { match: `<b>${e(nomCourt(m)).replace(' – ', '\u00a0– ')}</b>`, jour: e(jourEnClair(m, maintenant)), heure: heureDeParis(m.debut) })));
  const [debut, fin] = [premier, dernier].map((jour) => dateCourte(midiDe(jour)));
  const dates = remplir(t.dates, { debut: premier.slice(0, 7) === dernier.slice(0, 7) ? debut.split(' ')[0] : debut, fin });
  return remplir(!nommes.length ? t.sans : nommes.length === matchs.length ? t.tous : t.dont, { matchs: accorder(matchs.length, 'match', 'matchs'), dates, lesquels });
};

// ---------- Les piles ----------

// Les deux demi-tours d’un sous-bock, dessinés une fois : chaque tranche les reprend, dans la couleur de chaque club. Une planche à
// elle, pas celle des insignes (partagerLesDessins).
export const PLANCHE_DES_TOURS = `<svg class="tours" width="0" height="0" aria-hidden="true" focusable="false">${[['a', 0], ['b', 1]].map(([id, sens]) => `<symbol id="tour-${id}" viewBox="0 0 200 200"><path d="M100 6A94 94 0 0 ${sens} 100 194"/></symbol>`).join('')}</svg>`;
// La couleur d’un club, petite : sa couleur vive (tableau.mjs) ; un club tout en noir et blanc, son noir. Jamais du blanc, qui se
// lirait comme un trou.
const couleurDuClub = (club) => {
  const connu = clubDuDisque(club);
  return connu && (couleurVive(club) ?? ENCRE);
};
const ENCRE = '#14151F';
const couleursDuMatch = (match) => {
  const cotes = [match.domicile, match.exterieur].map(couleurDuClub);
  return cotes.every(Boolean) ? cotes : null;
};
const tranche = (match) => {
  const cotes = couleursDuMatch(match);
  return cotes ? encre(`<g fill="none" stroke-width="12">${cotes.map((c, i) => `<use href="#tour-${'ab'[i]}" stroke="${c}"/>`).join('')}</g>`) : '';
};
// L’heure de Paris du coup d’envoi, de midi à 22 h : la place du sous-bock dans sa pile (piles.css, .h12 à .h22).
const penche = (match) => `h${Math.min(22, Math.max(12, heureDuJour(match.debut)))}`;

// Les sous-bocks d’un jour, du dessous au dessus : du dernier coup d’envoi au premier, qui porte ses deux disques et son heure.
const sousBocks = (joues) => joues.slice(0, SOUS_BOCKS_PAR_PILE).reverse()
  .map((m, i, tous) => galet(i === tous.length - 1 ? encreDuMatch(m, { petit: true }) : tranche(m), { classe: penche(m) }));

// Une pile. jour : « 2026-12-26 » ; matchs : les siens, dans l’ordre ; adresse : où elle mène, quand le jour a un match (même
// reporté) ; nom : le jour écrit court (« ce soir », « sam. 26 »).
const pile = ({ jour, matchs, attendu, adresse, nom, textes: t }) => {
  const joues = matchs.filter((m) => !m.statut);
  const cartons = sousBocks(joues);
  const jourDit = capitale(jourEnLettres(midiDe(jour)));
  const [premier] = joues;
  const compte = joues.length ? accorder(joues.length, 'match', 'matchs') : matchs.length ? t.statuts[matchs[0].statut] : attendu ? t.aConfirmer : t.pasDeMatch;
  const dit = premier ? remplir(joues.length > 1 ? t.dit : t.ditUn, { jour: jourDit, matchs: compte, match: nomCourt(premier), heure: premier.heureConfirmee ? ` à ${heureDeParis(premier.debut)}` : '' }) : `${jourDit}, ${compte}`;
  const dedans = `<span class="pile__carton" aria-hidden="true">${cartons.join('') || `<span class="pile__marque">${e(compte)}</span>`}</span><span class="visuellement-cache">${e(dit)}</span><span class="pile__jour" aria-hidden="true">${e(nom)}${cartons.length ? `<small>${e(compte)}</small>` : ''}</span>`;
  const classe = `pile${cartons.length > 4 ? ` tas${cartons.length}` : ''}${cartons.length ? '' : ' pile--vide'}`;
  return `<li>${adresse && matchs.length ? `<a class="${classe}" href="${adresse}">${dedans}</a>` : `<span class="${classe}">${dedans}</span>`}</li>`;
};

// Des jours de Paris (« 2026-12-26 »), chacun avec ses matchs dans l’ordre ; sans liste de jours, ceux qui ont un match.
export const parJour = (matchs, jours = [...new Set(matchs.map((m) => jourDeParis(m.debut)))].sort(), ordre = dansLOrdre()) => jours
  .map((jour) => ({ jour, matchs: matchs.filter((m) => jourDeParis(m.debut) === jour).sort(ordre) }));

// Les sept piles. adresseDe(jour) : l’adresse de la pile ; auJour : le mot du premier jour (« ce soir », « aujourd’hui »).
// Une pile grandit d’un sous-bock par match, de moins en moins vite (HAUTEURS, en part de la largeur d’un sous-bock ; piles.css
// a les mêmes, .tas5 à .tas24) : une tour de vingt matchs reste sur l’écran. Au téléphone, deux rangs (quatre jours, puis trois) :
// leur hauteur, écrite en classes comme la longueur d’un titre (carton.css, u et d), donne la largeur des sous-bocks, pour que
// la scène tienne dans l’écran quel que soit le programme.
const FACE = 0.87;
export const hauteurDeLaPile = (n) => (n <= 4 ? 0.085 * Math.max(0, n - 1) : 0.255 + 0.11 * Math.log2(n / 4));
export const piles = (jours, { adresseDe, auJour, textes, titre, classe = '' }) => {
  const plusHaute = (rang) => FACE + hauteurDeLaPile(Math.min(SOUS_BOCKS_PAR_PILE, Math.max(...rang.map(({ matchs }) => matchs.filter((m) => !m.statut).length))));
  const dixiemes = Math.ceil((plusHaute(jours.slice(0, 4)) + plusHaute(jours.slice(4))) * 10);
  return `<ol class="piles u${Math.floor(dixiemes / 10)} d${dixiemes % 10}${classe ? ` ${classe}` : ''}" aria-label="${e(titre)}">
${jours.map(({ jour, matchs, attendu }, i) => pile({ jour, matchs, attendu, adresse: adresseDe(jour, i), nom: i === 0 ? auJour : `${morceau(midiDe(jour), { weekday: 'short' })} ${Number(jour.slice(8))}`, textes })).join('\n')}
</ol>`;
};

// ---------- Le programme ----------

// Les lignes d’un jour : l’heure en grand, à chaque ligne ; la même que la ligne d’avant n’a pas de trait au-dessus (.meme-heure). Un nom qui passe
// à la ligne se coupe après le tiret, jamais devant ; un nom court (« Man City ») ne se coupe pas du tout.
const dUnBloc = (nom) => (nom.length <= 10 ? nom.replace(/ /g, '\u00a0') : nom);
export const lignesDuJour = (matchs, ligneDe) => rangs(matchs.map((m, i) => {
  const meme = i > 0 && m.heureConfirmee && matchs[i - 1].heureConfirmee && matchs[i - 1].debut === m.debut;
  const ligne = ligneDe(m).replace(/(<span class="regarder-matchs__nom">)([^<]*?) – ([^<]*)/, (_, avant, a, b) => `${avant}${dUnBloc(a)}\u00a0– ${dUnBloc(b)}`);
  return meme ? ligne.replace('<li>', '<li class="meme-heure">') : ligne;
}));
// Un match commencé le dit au-dessus de son heure : « Commencé à 21:00 ». mots : « commencé à », ou « commencé hier à » ; jusque : les
// attributs qui disent jusqu’à quand c’est vrai, et ce qui le remplace (places.js).
export const depuisSonDebut = (ligne, mots, jusque = '') => ligne.replace(/<time class="rang__quand"([^>]*)>/, (_, reste) => `<time class="rang__quand rang__quand--depuis"${reste}><span${jusque}>${e(capitale(mots))}</span> `);
// Une section écrite par gabarits.mjs (« Pas encore de bar », « Comment ça marche »), composée en chapitre du programme.
export const enChapitre = (section) => section.replace('<section class="regarder-section', '<section class="chap regarder-section');
// La même, à l’ordinateur : son titre à gauche, tout le reste à droite (carton.css, .chap--large).
export const enLarge = (section) => section.replace('<section class="regarder-section', '<section class="chap chap--large regarder-section')
  .replace(/(<h2 [^>]*>[\s\S]*?<\/h2>)([\s\S]*)<\/section>$/, (_, titre, corps) => `${titre}\n<div class="chap__corps">${corps}</div>\n</section>`);
// La même, repliée sous son titre : elle est dans la page, un doigt l’ouvre.
export const enPli = (section) => section.replace(/(<h2 [^>]*>[\s\S]*?<\/h2>)([\s\S]*)<\/section>$/, (_, titre, corps) => `<details class="pli pli--chap"><summary>${titre}</summary>${corps}</details>\n</section>`);

// Le titre d’un jour, dans l’ordre où on le dit : « Ce soir », en très grand, puis « lundi 21 décembre » ; « Mardi », puis « 22 décembre ».
// avant : « Ce soir », « Aujourd’hui ».
const MOT_LONG = 8;
export const titreDuJour = (jour, { id, avant = '', niveau = 2 } = {}) => {
  const [nom, ...date] = jourEnLettres(midiDe(jour)).split(' ');
  const [grand, petit] = avant ? [avant, [nom, ...date]] : [capitale(nom), date];
  return `<h${niveau} class="date__h${grand.length > MOT_LONG ? ' date__h--long' : ''}" id="${id}"><b>${e(grand)}</b> <span>${e(petit.join(' '))}</span></h${niveau}>`;
};

// Un grand jour (plus de trois matchs) a son affiche : celle du premier coup d’envoi, la règle des piles. C’est l’image du jour : sa
// ligne dit déjà le match, elle est donc muette (un doigt peut la toucher, un lecteur d’écran et le clavier passent).
export const MATCHS_D_UN_GRAND_JOUR = 4;
export const premierDuGrandJour = (matchs) => (matchs.filter((m) => !m.statut).length >= MATCHS_D_UN_GRAND_JOUR ? matchs.find((m) => !m.statut) : null);
export const afficheDuJour = (match, { jours, adresse = '' }) => {
  const dessin = afficheDuMatch(match, { niveau: 'span', jours, classe: 'belle--petite' });
  return adresse ? `<a class="date__affiche" href="${adresse}" tabindex="-1" aria-hidden="true">${dessin}</a>` : `<div class="date__affiche" aria-hidden="true">${dessin}</div>`;
};
// Les jours sans match, d’affilée, en une ligne : « Mardi 29 : rien au programme. », « Du mercredi 23 au vendredi 25 : rien au programme. »
// Jamais « pas de match » : la liste de l’appli n’a pas les amicaux, et un match officiel peut y manquer (question-du-soir.mjs).
// attendus : un tour y est prévu, sans ses matchs (lesJoursAttendus) : « Du vendredi 5 au dimanche 7 : matchs à confirmer. »
export const joursSansMatch = (jours, t, { attendus = false } = {}) => {
  const noms = jours.map((jour) => `${morceau(midiDe(jour), { weekday: 'long' })} ${Number(jour.slice(8)) === 1 ? '1er' : Number(jour.slice(8))}`);
  const lesquels = noms.length > 2 ? remplir(t.duAu, { debut: noms[0], fin: noms.at(-1) }) : enumerer(noms);
  return `<p class="date__sans">${e(`${capitale(lesquels)} : ${attendus ? t.aConfirmer : t.pasDeMatch}.`)}</p>`;
};

// Un jour de la semaine d’après : une ligne et sa pile couchée (chaque match, les couleurs de ses deux clubs), à ouvrir ; son contenu
// est dans la page (chaque page de match garde son lien), sans insignes : la pile porte déjà les couleurs, et trente clubs de plus à
// dessiner pèseraient plus que tout le reste de la page.
const SANS_COULEUR = '#B5A886';
const pileCouchee = (matchs) => {
  const pas = 15;
  const cartons = matchs.map((m, i) => (couleursDuMatch(m) ?? [SANS_COULEUR, SANS_COULEUR]).map((c, j) => `<path d="M${i * pas + j * 6} 0h6v12h-6z" fill="${c}"/>`).join('')).join('');
  return `<svg class="ruban" viewBox="-.5 -.5 ${matchs.length * pas} 13" width="${matchs.length * pas}" height="13" aria-hidden="true" focusable="false">${cartons}</svg>`;
};
const pli = ({ jour, matchs }, ligneDe) => `<details class="pli"><summary><span><b>${e(capitale(jourEnLettres(midiDe(jour))))}</b> <i>${e(accorder(matchs.length, 'match', 'matchs'))}</i>${pileCouchee(matchs)}</span></summary>
${lignesDuJour(matchs, ligneDe).replace(/<(svg|span) class="insignes[ "][\s\S]*?<\/\1>(?=<\/a>|<\/span><\/li>)/g, '')}
</details>`;
export const plis = (jours, ligneDe) => jours.map((j) => pli(j, ligneDe)).join('\n');

// « Envoyer sur WhatsApp », à côté du bouton de la scène : la page entière, son titre et son adresse. Un lien, sans script.
export const versWhatsApp = ({ titre, chemin }) => `<a class="scene__second" href="${e(`https://wa.me/?text=${encodeURIComponent(`${titre} ${adresseDe(chemin)}`)}`)}" rel="noopener">${e(TEXTES_DU_PARTAGE.bouton.whatsapp)}</a>`;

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
// villes : [{ nom, chemin, note }], la première est la première montrée (Paris, où Baromatch commence) ; toutes : la dernière ligne, vers
// la page de toutes les villes. Chaque ligne s’ouvre et le montre (son chevron), comme sur l’adresse inconnue.
export const lesVilles = (villes, { avant, toutes }) => `<ul class="villes">
${villes.map(({ nom, chemin, note = '' }) => `<li><a href="${chemin}"><span class="visuellement-cache">${e(avant)} </span>${e(nom)}${note ? ` <small>${e(note)}</small>` : ''}</a></li>`).join('\n')}
<li><a href="/regarder-le-match/">${e(toutes)}</a></li>
</ul>`;

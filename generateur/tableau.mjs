// Le tableau des pages générées : la « feuille de match » de l’accueil, posée sur la page d’un match, d’un club, d’une
// compétition ou de « Ce soir » (la direction : « La direction pour les pages générées », description de la PR).
// Un seul objet de nuit sur la page de jour : un panneau qui dit la phrase vraie de la page (le prochain coup d’envoi),
// l’heure en volets, et laisse sur ses bords les deux couleurs du match (halos). Il se lit sans script, à toute heure :
// il ne dit jamais « dans 2 h », « ce soir » ni « demain » (aucun script ne le réécrit), seulement l’heure de Paris et le
// jour en toutes lettres, qui restent vrais même lus en retard.
// Règle : pas d’heure confirmée et à venir, pas de tableau. Un match déjà joué, reporté, annulé ou à l’heure provisoire garde
// son en-tête sur le papier, qui dit l’état en mots. Les halos ne s’allument que si les deux clubs ont un disque.
// Les volets, les halos et leurs règles sont ceux de l’accueil (feuille.css), copiés dans regarder.css (« Le tableau des pages
// générées ») : feuille.css n’est pas chargée par les pages générées.
import { heureDeParis, isoDeParis } from './heure.mjs';
import { clubDuDisque, dessinDe } from './insigne.mjs';
import { sousBockDuMatch } from './sous-bock.mjs';

const LEGENDE_DE_L_HEURE = { fr: 'Heure de Paris', en: 'Kick-off · Paris time' };
// « Ce soir » : la phrase nomme le match que les volets chronomètrent ; la légende ne dit pas « prochain » (la page peut être
// lue après ce coup d’envoi, quand un autre vient avant le suivant) : elle reste vraie à toute heure.
export const COUP_D_ENVOI_DE_PARIS = 'Coup d’envoi · heure de Paris';

// Un match que le tableau peut annoncer : une heure confirmée, pas de statut (ni reporté ni annulé), pas encore joué.
// maintenant : l’instant du passage ; un match déjà commencé (la page est écrite pendant qu’il se joue) n’a plus de coup d’envoi à annoncer.
export const tableauPossible = (match, { passe = false, maintenant = -Infinity } = {}) => Boolean(match && match.heureConfirmee && !match.statut && !passe && match.debut > maintenant);

// Les volets : chaque chiffre est écrit en texte et dans data-n (tableau.css le fait tomber une fois).
const volets = (heure) => {
  const [h1, h2, m1, m2] = heure.replace(':', '').split('');
  const volet = (n) => `<span class="volet"><b data-n="${n}">${n}</b></span>`;
  return `<p class="volets" aria-hidden="true">${volet(h1)}${volet(h2)}<span class="volets__points"><i></i><i></i></span>${volet(m1)}${volet(m2)}</p>`;
};

// Les halos : une couleur vive de chaque club (ni presque blanche, ni presque noire), en dégradé ; un club sans disque
// n’allume rien, et un match dont un seul club a un disque n’en allume aucun.
const teinte = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const l = (max + min) / 2;
  const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return { s, l };
};
export const couleurVive = (club) => {
  const dessine = clubDuDisque(club);
  if (!dessine) return null;
  const dessin = dessinDe(dessine);
  const couleurs = dessin.bandes ? dessin.bandes.bands : Object.values(dessin.fiche.colours);
  return couleurs.find((c) => /^#[0-9a-f]{6}$/i.test(c) && teinte(c).s > 0.35 && teinte(c).l > 0.18 && teinte(c).l < 0.82) ?? null;
};
const halos = (match) => {
  const [a, b] = [couleurVive(match.domicile), couleurVive(match.exterieur)];
  if (!a || !b) return '';
  // Des rectangles à dégradé radial, dans la boîte du dessin (une ellipse qui en sortirait compterait comme du texte sorti de
  // l'écran) : un coin chacun.
  const degrade = (id, c, cx, cy, r) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${c}" stop-opacity="0.9"/><stop offset="0.55" stop-color="${c}" stop-opacity="0.28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  return `<svg class="tableau__halos" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs>${degrade('halo-a', a, 0.02, 0.04, 0.5)}${degrade('halo-b', b, 0.98, 0.98, 0.52)}</defs><rect width="100" height="100" fill="url(#halo-a)"/><rect width="100" height="100" fill="url(#halo-b)"/></svg>`;
};

// L’heure, dite par les volets, ne s’écrit pas une seconde fois à côté d’eux : elle reste dans la phrase pour les lecteurs
// d’écran (les volets leur sont cachés), invisible. « Samedi 19 décembre · 18:30 », « …janvier à 20:45, Ligue 1… »,
// « Sat 19 Dec, 6:30 pm (Paris time) ». Et la phrase ne se coupe pas devant un tiret, ni entre un nom et son nombre
// (« Stade Brestois 29 – … »).
const sansLHeure = (phrase, match, langue) => {
  const motif = langue === 'en' ? /(?:, | at )?\d{1,2}:\d{2} [ap]m(?: \(Paris time\))?/ : new RegExp(`(?: · | à )${heureDeParis(match.debut)}`);
  return phrase.replace(motif, (dit) => `<span class="visuellement-cache">${dit}</span>`)
    .replace(/(\S) (\d{1,2})(?= – )/g, '$1\u00a0$2').replace(/ – /g, '\u00a0– ');
};

// Le tableau : phrase = le HTML de la phrase vraie de la page (il remplace le paragraphe « regarder-quand » de l’en-tête, qui
// garde sa classe : la phrase est lue telle quelle) ; match = le match dont on annonce le coup d’envoi.
// objet : la page d’un match pose son sous-bock sur le panneau (ses deux disques, une seule fois dans la page).
export const sousBockDuTableau = (match, langue = 'fr') => sousBockDuMatch(match, { a: couleurVive(match.domicile), b: couleurVive(match.exterieur), langue, classe: 'sb--panneau' });
// avant : un morceau posé au-dessus de la phrase, dans le même panneau (le plan de Paris d’un arrondissement).
// decompte : une ligne vide sous l’heure, que /decompte.js remplit à l’ouverture (« Coup d’envoi dans 4 j 23 h ») ; sans lui, elle
// reste vide (écrite à la fabrication, elle serait fausse dès le lendemain). Les pages en français qui ont un tableau de nuit.
export const LIGNE_DU_DECOMPTE = (match) => `<p class="decompte" data-decompte="${isoDeParis(match.debut)}"></p>`;
export const tableau = ({ phrase, match, langue = 'fr', legende = LEGENDE_DE_L_HEURE[langue], objet = false, avant = '', decompte = false }) => {
  const sousBock = objet ? sousBockDuTableau(match, langue) : '';
  // Une phrase longue (la page d’un club, d’une compétition, « Ce soir ») garde toute la largeur : le sous-bock se pose à côté des volets.
  const longue = phrase.replace(/<[^>]*>/g, '').length > 30;
  return `  <div class="tableau panneau${sousBock ? ` panneau--objet${longue ? ' panneau--objet-bas' : ''}` : ''}${avant ? ' panneau--plan' : ''}">
${halos(match) ? `    ${halos(match)}\n` : ''}${avant ? `    ${avant}\n` : ''}    <p class="regarder-quand">${sansLHeure(phrase, match, langue)}</p>
    <div class="tableau__heure">${volets(heureDeParis(match.debut))}<p class="tableau__lieu">${legende}</p>${decompte && match.heureConfirmee ? LIGNE_DU_DECOMPTE(match) : ''}</div>
${sousBock ? `    ${sousBock}\n` : ''}  </div>
`;
};

// La phrase vraie d’un en-tête : sur le tableau quand le match le permet, sinon sur le papier (le paragraphe d’avant).
export const quandOuTableau = (phrase, match, { langue = 'fr', passe = false, maintenant, legende, objet = false, decompte = false } = {}) => (tableauPossible(match, { passe, maintenant })
  ? tableau({ phrase, match, langue, objet, decompte: decompte && langue === 'fr', ...(legende ? { legende } : {}) })
  : `  <p class="regarder-quand">${phrase}</p>\n`);

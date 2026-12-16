// Le tableau des pages générées : la « feuille de match » de l’accueil, posée sur la page d’un match, d’un club, d’une
// compétition ou de « Ce soir » (la direction : « La direction pour les pages générées », description de la PR).
// Un seul objet de nuit sur la page de jour : un panneau qui dit la phrase vraie de la page (le prochain coup d’envoi),
// l’heure en volets, et laisse sur ses bords les deux couleurs du match (halos). Il se lit sans script, à toute heure :
// il ne dit jamais « dans 2 h », « ce soir » ni « demain » (aucun script ne le réécrit), seulement l’heure de Paris et le
// jour en toutes lettres, qui restent vrais même lus en retard.
// Règle : pas d’heure confirmée et à venir, pas de tableau. Un match déjà joué, reporté, annulé ou à l’heure provisoire garde
// son en-tête sur le papier, qui dit l’état en mots. Les halos ne s’allument que si les deux clubs ont un disque.
// Les volets, les halos et leurs règles sont ceux de l’accueil (feuille.css), copiés dans tableau.css : cette feuille-là
// n’est pas chargée par les pages générées.
import { heureDeParis } from './heure.mjs';
import { clubDuDisque, dessinDe } from './insigne.mjs';

export const FEUILLE_DU_TABLEAU = '/tableau.css';
const HEURE_DE_PARIS = { fr: 'Heure de Paris', en: 'Paris time' };
// « Ce soir » : le tableau annonce le premier coup d’envoi de la soirée, pas un match en particulier.
export const PREMIER_COUP_D_ENVOI = 'Premier coup d’envoi · heure de Paris';

// Un match que le tableau peut annoncer : une heure confirmée, pas de statut (ni reporté ni annulé), pas encore joué.
export const tableauPossible = (match, { passe = false } = {}) => Boolean(match && match.heureConfirmee && !match.statut && !passe);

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

// Le tableau : phrase = le HTML de la phrase vraie de la page (il remplace le paragraphe « regarder-quand » de l’en-tête, qui
// garde sa classe : la phrase est lue telle quelle) ; match = le match dont on annonce le coup d’envoi.
export const tableau = ({ phrase, match, langue = 'fr', legende = HEURE_DE_PARIS[langue] }) => `  <div class="tableau panneau">
${halos(match) ? `    ${halos(match)}\n` : ''}    <p class="regarder-quand">${phrase}</p>
    <div class="tableau__heure">${volets(heureDeParis(match.debut))}<p class="tableau__lieu">${legende}</p></div>
  </div>
`;

// La phrase vraie d’un en-tête : sur le tableau quand le match le permet, sinon sur le papier (le paragraphe d’avant).
export const quandOuTableau = (phrase, match, { langue = 'fr', passe = false, legende } = {}) => (tableauPossible(match, { passe })
  ? tableau({ phrase, match, langue, ...(legende ? { legende } : {}) })
  : `  <p class="regarder-quand">${phrase}</p>\n`);

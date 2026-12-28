/* Baromatch — ce que la page d’un invité montre, décidé à un seul endroit.
   Un invité, c’est quelqu’un qui garde sa place sans compte : le lien d’un ami, un prénom, et sa soirée vit dans cette page.
   La page change avec l’heure : l’invitation, la place gardée, la porte, le sous-bock tamponné, puis « Tu y étais ». Elle se dessine
   à partir de quatre choses, et rien d’autre : la dernière réponse du serveur (GET /guests/me), le lien ouvert, ce que ce
   navigateur retient, et l’heure du serveur (jamais celle du téléphone). Ni page, ni réseau ici : des essais lisent chaque cas. */

export const MINUTE = 60_000;
export const HEURE = 60 * MINUTE;

/** Le code passe en grand à partir de là : on arrive au bar une heure et demie avant le match, au plus tôt. */
const PORTE_AVANT = 90 * MINUTE;
/** Une table qui a dit son heure : le code est prêt un quart d’heure avant elle, si c’est plus tôt. */
const AVANT_L_HEURE_DITE = 15 * MINUTE;
/** « Je suis en retard » s’ouvre une heure avant le match (la règle du serveur). */
const RETARD_AVANT = HEURE;
/** Une soirée est finie trois heures après le coup d’envoi : le serveur ne liste plus la place, il ne reste que le sous-bock. */
const FIN_DE_SOIREE = 3 * HEURE;
const TRENTE_JOURS = 30 * 24 * HEURE;
/** Devant la porte, la page relit plus souvent : le tampon tombe quelques secondes après le « oui » du bar. */
const RELIRE_A_LA_PORTE = 5_000;
const RELIRE = 30_000;

const instant = (iso) => (typeof iso === "string" ? Date.parse(iso) : NaN);
const coupDe = (place) => instant(place.barMatch.match.startAt);
/** Une heure de coup d’envoi encore à confirmer : le bar ne rend jamais une telle place. Une soirée finie ne le dit plus : elle a eu lieu. */
export const heureSure = ({ kickoffStatus: dite = "CONFIRMED" }) => dite === "CONFIRMED";

const memeSoiree = (bar, match, autreBar, autreMatch) => Boolean(bar && match) && bar === autreBar && match === autreMatch;

/** La soirée du lien : celle que ce navigateur a retenue en y gardant une place, sinon celle que dit l’invitation. */
function soireeDuLien(lien, liens) {
  const suivie = lien?.code ? liens[lien.code] : null;
  const invitation = lien?.invitation;
  return { place: suivie?.place ?? null, bar: suivie?.bar ?? invitation?.bar?.id ?? null, match: suivie?.match ?? invitation?.match?.id ?? null };
}

const ORDRE = ["HELD", "IN", "NIGHT_CANCELLED", "RELEASED"];
/** Sans lien vivant, la place qui compte : celle qui attend, puis celle où l’on est, puis ce qu’il faut savoir. */
const quiCompte = (places) => ORDRE.map((etat) => places.find((place) => place.state === etat)).find(Boolean) ?? null;

function momentDe(place, maintenant) {
  const { match } = place.barMatch;
  if (heureSure(match) && maintenant >= instant(place.keptUntil)) return "depassee";
  const arrivee = instant(place.arrivalTime);
  const porte = Math.min(coupDe(place) - PORTE_AVANT, Number.isNaN(arrivee) ? Infinity : arrivee - AVANT_L_HEURE_DITE);
  return maintenant >= porte ? "porte" : "avant";
}

/** Le sous-bock d’une place où l’on est entré : celui du serveur ; à défaut (réponse gardée d’hier), fait de la place elle-même. */
const sousBockDe = (place, mats) => mats.find((mat) => mat.id === place.checkInId)
  ?? { id: place.checkInId, createdAt: place.arrivedAt, bar: place.barMatch.bar, match: place.barMatch.match, band: null };

function ecranDeLaPlace(place, mats, maintenant) {
  if (place.state === "IN") {
    const mat = sousBockDe(place, mats);
    return maintenant >= coupDe(place) + FIN_DE_SOIREE ? { nom: "souvenir", mat } : { nom: "entree", place, mat };
  }
  if (place.state === "NIGHT_CANCELLED") return { nom: "annulee", place };
  if (place.state === "RELEASED") return { nom: "rendue", place };
  return { nom: "gardee", place, moment: momentDe(place, maintenant) };
}

/**
 * L’écran à montrer.
 *   lien       { code, etat, invitation } : etat vaut « ouverte » quand l’invitation se lit et qu’un siège est libre
 *   page       la dernière réponse de GET /guests/me, ou null
 *   liens      { ‹code du lien› : { place, bar, match } } : les liens suivis depuis ce navigateur
 *   partie     { vers, le, soirees } : la soirée vit ailleurs (un compte, l’appli) et la clé n’ouvre plus rien ;
 *              ces soirées sont tout ce que la page peut encore montrer
 *   maintenant l’heure du serveur, en millisecondes
 */
export function ecranDe({ lien = null, page = null, liens = {}, partie = null, maintenant }) {
  const [places, mats] = [page?.places ?? [], page?.mats ?? []];
  const soiree = soireeDuLien(lien, liens);
  const vivant = lien?.etat === "ouverte";
  // Un vote, ou la table qu’il vient de garder : tablee.js les montre à tous, même à qui a déjà une place ailleurs.
  if (["vote", "gardee"].includes(lien?.etat)) return { nom: "lien", etat: lien.etat };
  if (partie?.vers === "ferme") return { nom: "partie", ...partie };

  // Le lien d’un autre ami pour la même soirée : une place attend déjà ici, mais pas à cette table-là. L’invitation le dit et demande ;
  // la place ne prend l’écran que pour un lien déjà suivi, un lien mort, ou une fois entré.
  const connu = Boolean(lien?.code && liens[lien.code]);
  const sienne = places.find((place) => place.id === soiree.place)
    ?? places.find((place) => (connu || !vivant || place.state === "IN") && memeSoiree(soiree.bar, soiree.match, place.barMatch.bar.id, place.barMatch.match.id));
  const place = sienne ?? (vivant ? null : quiCompte(places));
  if (place) return ecranDeLaPlace(place, mats, maintenant);

  const duLien = mats.find((mat) => memeSoiree(soiree.bar, soiree.match, mat.bar.id, mat.match?.id));
  const mat = duLien ?? (vivant ? null : mats[0]);
  if (mat) return { nom: "souvenir", mat };

  const partieIci = partie?.soirees.some((s) => memeSoiree(soiree.bar, soiree.match, s.bar.id, s.match.id));
  if (partie && (partieIci || !vivant)) return { nom: "partie", ...partie };

  // Rien à montrer de ce lien, mais ce navigateur retient encore quelqu’un : la page dit ce qu’il en est, et comment tout effacer.
  if (page && ["fermee", "pleine"].includes(lien?.etat)) return { nom: "fin", etat: lien.etat };
  if (!vivant) return { nom: "lien", etat: lien?.etat ?? "inconnue" };
  return { nom: "invitation", invitation: lien.invitation, pseudo: page?.user.username ?? null, ailleurs: places.filter((p) => p.state === "HELD") };
}

/** Les soirées d’une page, dans la forme que rend « Le garder » : ce qui reste à montrer quand la clé n’ouvre plus rien. */
export function soireesDe(page) {
  if (!page) return [];
  const soiree = ({ passNumber = null, partySize = null, bar, match, arrivedAt }) => ({ passNumber, partySize, bar: { id: bar.id, name: bar.name }, match, arrivedAt });
  const places = page.places.filter((place) => place.state === "HELD" || place.state === "IN");
  const mats = page.mats.filter((mat) => !places.some((place) => place.checkInId === mat.id));
  return [...places.map((place) => soiree({ ...place, ...place.barMatch })), ...mats.map((mat) => soiree({ ...mat, arrivedAt: mat.createdAt }))];
}

/** Les soirées que « Le garder » a rendues ne disent que le titre du match : la page y remet ses équipes, qu’elle avait déjà. */
export function avecLeurMatch(soirees, page) {
  const connus = soireesDe(page).map((soiree) => soiree.match);
  return soirees.map((soiree) => ({ ...soiree, match: { ...connus.find((match) => match?.id === soiree.match?.id), ...soiree.match } }));
}

/** « Je suis en retard » : d’une heure avant le match, ou avant l’heure où le bar rend la place si elle est plus tôt ; une seule fois. */
export function retardPossible(place, maintenant) {
  if (place.state !== "HELD" || place.lateUntil) return false;
  if (!heureSure(place.barMatch.match)) return true;
  const limite = instant(place.keptUntil);
  return maintenant >= Math.min(coupDe(place), limite) - RETARD_AVANT && maintenant < limite;
}

/** « Je ne viens plus » : à la table d’un ami, on rend le siège à l’ami ; seul, ou devenu l’hôte, on rend sa place au bar. */
export const commentRendre = (place) => ({
  methode: "DELETE",
  chemin: place.tablee?.role === "MEMBER" && place.tablee.id ? `/tablee/${place.tablee.id}/members/me` : `/me/reservations/${place.id}`,
});

/** Dans combien de temps relire la page ; null quand plus rien ne peut changer tout seul. */
export function attenteAvantRelecture(page, maintenant) {
  if (!page?.places.length) return null;
  const devant = page.places.some((place) => place.state === "HELD" && momentDe(place, maintenant) !== "avant" && maintenant < coupDe(place) + FIN_DE_SOIREE);
  return devant ? RELIRE_A_LA_PORTE : RELIRE;
}

/** Trente jours après, le serveur a tout effacé : ce que ce navigateur retient encore n’a plus lieu d’être. */
export function perimee({ page, partie }, maintenant) {
  if (page) return page.erasedAfter ? maintenant > instant(page.erasedAfter) : false;
  return partie ? maintenant > partie.le + TRENTE_JOURS : false;
}

/** Quand tout s’efface si plus rien n’arrive : la date du serveur. */
export const effaceLe = (page) => (page?.erasedAfter ? instant(page.erasedAfter) : null);

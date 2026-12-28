/* Baromatch — ce que la page d’un invité demande au serveur.
   Trois règles, écrites pour quelqu’un debout dans la rue avec une barre de réseau :
   - la clé est gardée avant la première demande, et chaque demande qui garde une place se renvoie sans risque : une réponse perdue
     ne perd jamais une place ;
   - la session ne dure qu’un quart d’heure : un 401 la refait avec la clé, une seule fois. Il ne veut jamais dire « place perdue » ;
   - la page ne lit que la raison d’un refus (« reason »), jamais un message, et ne montre jamais ni l’un ni l’autre.
   Chaque appel rend { ok: true, … } ou { ok: false, raison, corps } ; rien n’est levé. */

import { avecLeurMatch, commentRendre, soireesDe } from "./invite-etats.mjs";

const DELAI_MS = 8_000;
/** Une session se refait une minute avant sa fin. */
const MARGE_MS = 60_000;
/** Ce qu’on attend avant de renvoyer une demande restée sans réponse. */
const PAUSES_MS = [700, 2_000];
const UNE_RAISON = /^[A-Z][A-Z_]+$/;

const dormir = (ms) => new Promise((suite) => { setTimeout(suite, ms); });

/** La raison d’un refus. Deux formes existent : « reason », ou un « message » qui en est une. Sinon, une raison à nous. */
function raisonDe({ statut, corps }) {
  if (statut === 0) return "RESEAU";
  const dite = corps?.reason ?? corps?.message;
  if (typeof dite === "string" && UNE_RAISON.test(dite)) return dite;
  return statut === 429 || statut === 503 ? "TROP_DE_MONDE" : "INCONNUE";
}
const refus = (reponse) => ({ ok: false, raison: raisonDe(reponse), statut: reponse.statut, corps: reponse.corps });
const reussie = ({ statut }) => statut >= 200 && statut < 300;

export function creerLeServeur({ api, memoire, chercher = (...a) => fetch(...a), maintenant = Date.now, attendre = dormir, delai = DELAI_MS }) {
  let session = null;       // { jeton, fin } : en mémoire seulement
  let ouverture = null;     // la demande de session en cours, partagée

  /** Une demande : { statut, corps } ; statut 0 quand rien n’est revenu (coupure, ou silence au-delà du délai). */
  async function demander(methode, chemin, corps, jeton) {
    const arret = new AbortController();
    const minuteur = setTimeout(() => arret.abort(), delai);
    const headers = { Accept: "application/json" };
    if (corps !== undefined) headers["Content-Type"] = "application/json";
    if (jeton) headers.Authorization = `Bearer ${jeton}`;
    try {
      const reponse = await chercher(api + chemin, {
        method: methode, headers, body: corps === undefined ? undefined : JSON.stringify(corps),
        credentials: "omit", referrerPolicy: "no-referrer", signal: arret.signal,
      });
      return { statut: reponse.status, corps: await reponse.json().catch(() => null) };
    } catch {
      return { statut: 0, corps: null };
    } finally {
      clearTimeout(minuteur);
    }
  }

  function retenir({ corps }) {
    session = { jeton: corps.accessToken, fin: maintenant() + corps.expiresInSeconds * 1000 - MARGE_MS };
    memoire.noter({ pseudo: corps.user.username });
  }

  /** La session de la clé : null quand elle est là, sinon la réponse qui la refuse. */
  function ouvrirLaSession() {
    if (session && maintenant() < session.fin) return Promise.resolve(null);
    const { cle } = memoire.lire();
    ouverture ??= insister(() => demander("POST", "/guests/session", { guestKey: cle })).then((reponse) => {
      ouverture = null;
      if (!reussie(reponse)) return reponse;
      // Effacé entre-temps dans un autre onglet : rien de cette clé ne se retient plus, pas même le prénom.
      if (memoire.lire().cle !== cle) return { statut: 0, corps: null };
      retenir(reponse);
      return null;
    });
    return ouverture;
  }

  /** Renvoie une demande restée sans réponse, deux fois au plus ; et une fois celle que la foule de la même seconde a bousculée. */
  async function insister(envoyer) {
    let reponse = await envoyer();
    let bousculee = false;
    for (const pause of PAUSES_MS) {
      const foule = raisonDe(reponse) === "RESERVATION_CONCURRENT_WRITE_FAILED" && !bousculee;
      if (reponse.statut !== 0 && !foule) break;
      bousculee ||= foule;
      await attendre(pause);
      reponse = { ...(await envoyer()), renvoyee: true };
    }
    return reponse;
  }

  /** Une demande de l’invité, avec sa session : un 401 la refait une fois, puis rejoue. */
  async function enSession(methode, chemin, corps) {
    const refusee = await ouvrirLaSession();
    if (refusee) return refusee;
    const reponse = await demander(methode, chemin, corps, session.jeton);
    if (reponse.statut !== 401) return reponse;
    session = null;
    return (await ouvrirLaSession()) ?? demander(methode, chemin, corps, session.jeton);
  }
  const ecrire = (methode, chemin, corps) => insister(() => enSession(methode, chemin, corps));
  /** Une écriture restée sans réponse a peut-être eu lieu : la page dit qu’elle ne sait pas, puis relit. */
  const refusEcrit = (reponse) => ({ ...refus(reponse), peutEtreFait: reponse.statut === 0 });

  /** Un prénom, la case des 18 ans : un invité. La même clé redonne le même invité. */
  async function devenir({ prenom, langue }) {
    const neuf = !memoire.lire().cle;
    const cle = memoire.cle();
    if (!cle) return { ok: false, raison: "NAVIGATEUR", corps: null };
    const reponse = await insister(() => demander("POST", "/guests", { guestKey: cle, nickname: prenom.trim(), ageConfirmed: true, language: langue }));
    if (reussie(reponse)) {
      retenir(reponse);
      return { ok: true, pseudo: reponse.corps.user.username };
    }
    // Plus personne de nouveau ce soir : la route n’existe pas. Une clé qui n’ouvrira rien ne reste pas dans le navigateur.
    const plusPersonne = reponse.statut === 404;
    if (plusPersonne && neuf) memoire.oublier();
    return { ...refus(reponse), ...(plusPersonne ? { raison: "PLUS_D_INVITES" } : {}) };
  }

  /** Ce que la réponse dit déjà de la place : de quoi la montrer, même si la lecture qui suit se perd. */
  const placeDe = ({ id, partySize = 1, passNumber = "" }) => ({ id, partySize, passNumber });

  /** S’asseoir à la table du lien. « Déjà à cette table » est un oui : la première réponse s’était perdue. */
  async function rejoindre(code, { remplacer = false } = {}) {
    const reponse = await ecrire("POST", `/tablee/${encodeURIComponent(code)}/join`, remplacer ? { replace: true } : {});
    if (reussie(reponse)) return { ok: true, place: placeDe(reponse.corps.reservation) };
    if (raisonDe(reponse) === "DEJA_DANS_LA_TABLEE") return { ok: true, place: placeDe({ id: reponse.corps.reservationId }) };
    return refusEcrit(reponse);
  }

  /**
   * Tout ce que la page montre, en une lecture. `encore()` : ce qu’on a lu compte-t-il toujours ? Une réponse en retard ne remet pas ce
   * qu’un geste, ici ou dans un autre onglet, vient de changer : elle se jette, sans rien toucher.
   */
  async function lire({ encore = () => true } = {}) {
    const reponse = await enSession("GET", "/guests/me");
    if (!encore()) return { ok: false, raison: "DEPASSEE", corps: null };
    if (raisonDe(reponse) === "INVITE_INCONNU") cleFermee();
    if (raisonDe(reponse) === "COMPTE_BLOQUE") accesFerme();
    if (!reussie(reponse)) return refus(reponse);
    const { depart } = memoire.lire();
    if (depart && Date.parse(reponse.corps.now) > depart.jusqua) memoire.noter({ depart: null });
    return { ok: true, page: reponse.corps };
  }

  /**
   * La clé n’ouvre plus rien. Cette page avait lancé un départ, encore possible à sa dernière lecture : la soirée vit ailleurs, et la
   * page garde sa copie. Sinon tout a été effacé, ici ou sur l’autre appareil : ce navigateur oublie aussi.
   */
  function cleFermee() {
    session = null;
    const { depart, page } = memoire.lire();
    if (!depart) memoire.oublier();
    else memoire.partir({ vers: depart.vers, le: maintenant(), soirees: soireesDe(page) });
  }

  /** L’équipe a fermé cet accès : la page ne promet plus rien, ne garde rien d’autre, et ne tire pas une nouvelle clé d’elle-même. */
  function accesFerme() {
    session = null;
    memoire.partir({ vers: "ferme", le: maintenant(), soirees: [] });
  }

  /** « Je ne viens plus ». rendue vaut faux quand l’heure était déjà passée : le bar l’avait reprise. */
  async function rendre(place) {
    const { methode, chemin } = commentRendre(place);
    let reponse = await ecrire(methode, chemin);
    if (raisonDe(reponse) === "HOTE") reponse = await ecrire("DELETE", `/me/reservations/${place.id}`);
    if (raisonDe(reponse) === "PLACE_INTROUVABLE") return { ok: true, rendue: true };
    return reussie(reponse) ? { ok: true, rendue: reponse.corps?.status !== "NO_SHOW" } : refusEcrit(reponse);
  }

  /** « Je suis en retard » : l’heure dite, et l’heure jusqu’à laquelle le bar garde vraiment la place. */
  async function retard(place, minutes) {
    const reponse = await ecrire("POST", `/reservations/${place.id}/late`, { minutes });
    if (!reussie(reponse) && raisonDe(reponse) !== "RETARD_DEJA_ANNONCE") return refusEcrit(reponse);
    return { ok: true, vers: reponse.corps.lateUntil, gardee: reponse.corps.keptUntil };
  }

  /** Le lien à envoyer aux siens, pour qui garde plusieurs places. */
  async function inviter(place) {
    const reponse = await ecrire("POST", `/reservations/${place.id}/tablee/invite`, {});
    return reussie(reponse) ? { ok: true, adresse: reponse.corps.url } : refusEcrit(reponse);
  }

  /** « Le garder » : un code part à cette adresse. */
  async function demanderLeCode(email) {
    const reponse = await enSession("POST", "/guests/me/email", { email });
    return reussie(reponse) && reponse.corps?.ok ? { ok: true } : refus(reponse);
  }

  /**
   * Le code reçu : l’invité devient un compte. La clé et la session n’ouvrent plus rien ensuite, et le site ne reçoit rien du compte :
   * ces soirées sont tout ce que la page peut encore montrer. Le départ est noté avant la demande : la réponse perdue, même la page
   * fermée entre-temps, « invité inconnu » voudra dire que c’était un oui.
   */
  async function verifier(email, code) {
    const dejaDemande = memoire.lire().depart?.vers === "compte";
    memoire.noter({ depart: { vers: "compte", jusqua: 0 } });
    const reponse = await ecrire("POST", "/guests/me/email/verify", { email, code });
    if (raisonDe(reponse) === "INVITE_INCONNU") {
      const cetaitOui = dejaDemande || reponse.renvoyee === true;
      if (!cetaitOui) memoire.noter({ depart: null });
      cleFermee();
      return cetaitOui ? { ok: true } : refus(reponse);
    }
    if (!reussie(reponse) || !reponse.corps?.ok) {
      if (reponse.statut !== 0) memoire.noter({ depart: null });
      return refusEcrit(reponse);
    }
    session = null;
    memoire.partir({ vers: "compte", le: maintenant(), soirees: avecLeurMatch(reponse.corps.evenings, memoire.lire().page) });
    return { ok: true };
  }

  /** « Effacer » : fait, ou déjà fait. Ce navigateur n’oublie qu’à ce moment-là : sans réponse, rien n’est dit effacé. */
  async function effacer() {
    const reponse = await ecrire("POST", "/auth/account/delete");
    if (!reussie(reponse) && raisonDe(reponse) !== "INVITE_INCONNU") return refusEcrit(reponse);
    session = null;
    memoire.oublier();
    return { ok: true };
  }

  /**
   * « Ouvrir dans l’appli » : la place suit la personne, avec un code à usage unique, bon dix minutes, demandé au moment du geste. Il ne
   * va que dans le lien, après un « # », qu’un serveur web ne reçoit jamais ; la clé, elle, ne voyage pas.
   */
  async function emporter() {
    const reponse = await insister(() => demander("POST", "/guests/transfer", { guestKey: memoire.lire().cle }));
    if (raisonDe(reponse) === "INVITE_INCONNU") cleFermee();
    if (!reussie(reponse)) return refus(reponse);
    memoire.noter({ depart: { vers: "appli", jusqua: Date.parse(reponse.corps.expiresAt) } });
    return { ok: true, code: reponse.corps.code };
  }

  /** Les soirées d’un bar, telles que sa page publique les dit : de quoi garder une place à soi quand la table d’un ami est complète. */
  async function lireLeBar(slug) {
    const reponse = await insister(() => demander("GET", `/public/bars/${encodeURIComponent(slug)}`));
    return reussie(reponse) ? { ok: true, soirees: reponse.corps?.nights ?? [] } : refus(reponse);
  }

  /** Une place à soi, dans ce bar, pour un à quatre. Renvoyée sans risque : la même soirée rend la même place. */
  async function garderSeul({ bar, match, combien }) {
    const reponse = await ecrire("POST", `/bars/${encodeURIComponent(bar)}/match-nights/${encodeURIComponent(match)}/reservations`, { partySize: combien });
    if (reussie(reponse)) return { ok: true, place: placeDe(reponse.corps) };
    // La soirée n’existe plus : la même phrase que quand le bar l’a retirée.
    return reponse.statut === 404 ? { ...refus(reponse), raison: "MATCH_NIGHT_NOT_OPEN", corps: null } : refusEcrit(reponse);
  }

  /** Une copie de ce que le serveur garde : le droit de le lire, sans écrire à personne. */
  async function copie() {
    const reponse = await enSession("GET", "/auth/account/export");
    return reussie(reponse) ? { ok: true, donnees: reponse.corps } : refus(reponse);
  }

  return { devenir, rejoindre, lire, rendre, retard, inviter, demanderLeCode, verifier, effacer, emporter, lireLeBar, garderSeul, copie };
}

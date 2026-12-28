/* Baromatch — garder sa place sans compte, depuis le lien d’un ami : https://baromatch.fr/t/‹code›
   tablee.js lit l’invitation, une seule fois, et la lui passe (« baromatch:lien »). Il ne charge ce fichier que si le serveur dit
   « guests: true » ; 404.html, seulement si ce navigateur en retient déjà quelque chose. Sans l’un ni l’autre, la page reste celle de
   tablee.js : rien d’ici n’est demandé, rien n’est gardé.
   Sinon il tient la soirée : ce que le navigateur retient (invite-memoire.mjs), ce que le serveur répond (invite-serveur.mjs), l’écran
   que ça fait (invite-etats.mjs) et son dessin (invite-vue.mjs). La page se relit tant qu’on la regarde, jamais cachée. Le code du
   lien, la clé, le prénom et les six chiffres ne vont ni dans une adresse, ni dans un titre, ni dans un partage. */

import { regler } from "./invite-dom.mjs";
import { attenteAvantRelecture, ecranDe, heureSure, perimee } from "./invite-etats.mjs";
import { CLE_DU_STOCKAGE, creerLaMemoire } from "./invite-memoire.mjs";
import { ditDuRefus, langueDe, motsEn, heureDe } from "./invite-mots.mjs";
import { navigateurDUneAppli } from "./invite-navigateur.mjs";
import { couleursDuMatch } from "./invite-rond.mjs";
import { creerLeServeur } from "./invite-serveur.mjs";
import { creerLaVue } from "./invite-vue.mjs";

/** Le même hôte que tablee.js et que connect-src dans 404.html (tests/invite-page.spec.mjs les compare). */
const API = "https://api-production-8ce4.up.railway.app/api";
const CODE = /^[abcdefghjkmnpqrstuvwxyz2345678]{12}$/;
/** Une place suivie s’affiche tout de suite ; sur un lien jamais ouvert ici, on attend d’abord ce qu’il dit, pas plus longtemps que ça. */
const ATTENTE_DU_LIEN_MS = 2_500;
/** Au texte agrandi, un doigt tenu sur un petit cercle est plus dur : le bouton d’abord (la même limite que invite.css). */
const LARGEUR_MINI_REM = 21.4;

const html = document.documentElement;

function codeDuLien() {
  const trouve = /^\/t\/([^/]*)/.exec(location.pathname);
  try {
    const code = decodeURIComponent(trouve?.[1] ?? "").trim().toLowerCase();
    return CODE.test(code) ? code : null;
  } catch { return null; }
}

function demarrer() {
  const memoire = creerLaMemoire();
  const serveur = creerLeServeur({ api: API, memoire });
  const code = codeDuLien();
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  const enGrand = () => html.clientWidth / parseFloat(getComputedStyle(html).fontSize) < LARGEUR_MINI_REM;

  let lien = null;              // { code, etat, invitation } : ce que tablee.js a lu
  let vue = null;
  let ecart = memoire.lire().ecart;
  let minuteur = 0;
  let relectures = 0;           // de suite sans réponse
  let dernierGeste = null;      // ce que « Réessayer » refait
  let rates = 0;                // gestes lâchés avant la fin
  let fini = null;              // « C’est effacé. » : la page s’arrête là
  let dernierEcran = null;
  let autreTable = null;        // { max } : la table est complète, le bar a encore des places
  let adieu = null;             // « Ta place est rendue. », quand le lien n’a plus rien d’autre à montrer
  let epoque = 0;               // chaque geste en ouvre une : ce qui a été lu avant lui ne compte plus
  let lectures = 0;
  let derniereLue = 0;
  let surSaPlace = false;       // « Voir ma place » : elle, plutôt que l’invitation de ce lien
  let cedee = null;             // l’autre place, que « Venir à cette table » rend

  const etat = {
    langue: memoire.lire().langue ?? langueDe(navigator.languages), mode: calme.matches || enGrand() ? "bouton" : "tenir", panneau: null, message: null, occupe: false, horsLigne: false, codeVu: false, enGrand: false, toutJusteGardee: false, fragile: false,
    lienAEnvoyer: null, pourLAppli: null, brouillon: { prenom: "", age: false, combien: 1, email: "" },
    navigateur: navigateurDUneAppli({ adresse: `https://baromatch.fr${location.pathname}` }),
  };
  const maintenant = () => Date.now() + ecart;

  // Trente jours : le serveur a tout effacé, ce navigateur aussi, dès que la page se rouvre.
  if (perimee(memoire.lire(), maintenant())) memoire.oublier();

  // ---------- Montrer ----------

  function ecranDuMoment() {
    if (fini) return fini;
    const { page, liens, partie } = memoire.lire();
    const ouvert = lien?.etat === "ouverte" && lien.invitation?.guests !== true ? { ...lien, etat: "sans-place" } : lien;
    const ecran = ecranDe({ lien: surSaPlace ? null : ouvert, page, liens, partie, maintenant: maintenant() });
    const vide = ["lien", "fin"].includes(ecran.nom);
    if (vide && ecran.etat === "pleine" && autreTable) return { nom: "complet", invitation: lien.invitation, max: autreTable.max, pseudo: page?.user.username ?? null };
    return vide && adieu ? { nom: "fin", dit: adieu } : ecran;
  }

  /** Le menu du site s’efface : la page garde sa place au pixel près, rien ne saute sous le doigt. */
  function prendreLaPage(sienne) {
    const contenu = document.getElementById("contenu");
    const [neuve, haut] = [sienne && !html.classList.contains("est-invite"), contenu.offsetTop];
    html.classList.toggle("est-invite", sienne);
    html.classList.remove("est-suivi");
    if (sienne) document.getElementById("tablee-place")?.remove();
    if (neuve) { regler(contenu, { "--rendu": "0px" }); regler(contenu, { "--rendu": `${haut - contenu.offsetTop}px` }); }
  }

  function montrer(options) {
    const ecran = ecranDuMoment();
    // Rien à montrer ici : la page de tablee.js reprend sa place, telle qu’elle est sans ce fichier.
    const sienne = ecran.nom !== "lien";
    // L’écran change tout seul (le bar a dit oui, l’heure est passée) : ce qui avait été répondu avant n’a plus de sens.
    if (!options?.geste && ecran.nom !== dernierEcran) Object.assign(etat, { message: null, panneau: null });
    dernierEcran = ecran.nom;
    prendreLaPage(sienne);
    html.lang = sienne ? etat.langue : "fr";
    document.querySelector(".lien-evitement").textContent = motsEn(html.lang).contenu;
    if (!sienne) { if (vue) vue.noeud.hidden = true; return; }
    if (!vue) { vue = creerLaVue({ racine: document.getElementById("contenu"), faire }); regarderLesStores(); }
    vue.noeud.hidden = false;
    if (ecran.pseudo) Object.assign(etat.brouillon, { prenom: ecran.pseudo, age: true });
    vue.montrer({ ...etat, ecran, page: memoire.lire().page, maintenant: maintenant() }, options);
    if (veille) veiller();
  }

  /** Rien de lui ne reste dans cette page : ni son prénom dans le champ, ni son code derrière. */
  function toutOublier() {
    Object.assign(etat, { brouillon: { prenom: "", age: false, combien: 1, email: "" }, message: null, panneau: null, codeVu: false, enGrand: false, toutJusteGardee: false, lienAEnvoyer: null });
    adieu = null;
  }

  /** Un geste a fini : l’écran d’après, et le message s’il y en a un. */
  function conclure({ message = null, panneau = null } = {}) {
    Object.assign(etat, { occupe: false, message, panneau });
    montrer({ geste: true });
    programmer();
  }
  const refus = (demande, reponse) => ditDuRefus(etat.langue, demande, reponse);

  // ---------- Lire, et relire ----------

  /**
   * Une lecture qu’un geste, un autre onglet ou une lecture plus récente a dépassée se jette : elle remettrait ce qui n’est plus vrai.
   * D’un onglet à l’autre, seule l’heure compte : ce qui est retenu l’a-t-il été après que celle-ci est partie ?
   */
  async function lire() {
    const [partie, mienne, numero, { cle }] = [Date.now(), epoque, (lectures += 1), memoire.lire()];
    const encore = () => {
      const ici = memoire.lire();
      const depuis = ici.lueA > partie && ici.lueA <= Date.now();
      return mienne === epoque && numero > derniereLue && ici.cle === cle && !depuis;
    };
    const reponse = await serveur.lire({ encore });
    if (reponse.raison === "DEPASSEE") return reponse;
    if (reponse.ok) {
      derniereLue = numero;
      ecart = Date.parse(reponse.page.now) - Date.now();
      memoire.noter({ page: reponse.page, lueA: Date.now(), ecart });
      relectures = 0;
      etat.horsLigne = false;
    } else if (reponse.raison === "RESEAU") {
      relectures += 1;
      etat.horsLigne = relectures > 1 || navigator.onLine === false;
    }
    return reponse;
  }

  function programmer() {
    clearTimeout(minuteur);
    const { cle, page } = memoire.lire();
    if (!cle || document.hidden || etat.occupe) return;
    const attente = attenteAvantRelecture(page, maintenant());
    if (attente !== null) minuteur = setTimeout(relire, attente);
  }

  async function relire() {
    if (etat.occupe || !memoire.lire().cle) return;
    await lire();
    if (!etat.occupe) montrer();
    programmer();
  }

  /** Un geste qui demande au serveur : un à la fois, et « Réessayer » le refait. */
  function gesteDe(faireQuoi) {
    return async (...avec) => {
      if (etat.occupe) return;
      dernierGeste = () => gesteDe(faireQuoi)(...avec);
      epoque += 1;
      adieu = null;
      clearTimeout(minuteur);
      Object.assign(etat, { occupe: true, message: null });
      montrer();
      try {
        await faireQuoi(...avec);
      } catch (erreur) {
        conclure({ message: refus("", { raison: "INCONNUE" }), panneau: etat.panneau });
        throw erreur;
      }
    };
  }

  // ---------- Les gestes ----------

  const garder = gesteDe(async ({ prenom, remplacer = false }) => {
    const { invitation } = lien;
    const seul = ecranDuMoment().nom === "complet";
    const invite = await serveur.devenir({ prenom, langue: etat.langue });
    if (!invite.ok) return conclure({ message: refus("devenir", invite) });
    const { page: connue } = memoire.lire();
    const dejaCeSoir = connue?.places.some((une) => une.barMatch.bar.id === invitation.bar.id && une.barMatch.match.id === invitation.match.id);
    // Le lien est noté avant la demande : la réponse perdue, la page rouverte sait que cette place est la sienne. Sauf s’il en a déjà une
    // ce soir-là, à une autre table : tant que ce lien-ci n’a pas dit oui, elle ne vient pas de lui.
    const { [code]: dAvant, ...autres } = memoire.lire().liens;
    const suivre = (place) => memoire.noter({ liens: { ...autres, [code]: { place, bar: invitation.bar.id, match: invitation.match.id } } });
    if (!dejaCeSoir) suivre(null);
    const reponse = seul
      ? await serveur.garderSeul({ bar: invitation.bar.id, match: invitation.match.id, combien: etat.brouillon.combien })
      : await serveur.rejoindre(code, { remplacer });
    if (!reponse.ok) {
      if (!reponse.peutEtreFait) memoire.noter({ liens: dAvant ? { ...autres, [code]: dAvant } : autres });
      cedee = reponse.corps?.place?.id ?? cedee;
      if (reponse.raison === "TABLEE_COMPLETE") {
        await chercherUneAutrePlace();
        // Le bar a encore des places : l’écran le dit et les tend. Sinon la page reste là, et dit à qui demander.
        if (autreTable) lien = { ...lien, etat: "pleine" };
        return conclure({ message: autreTable ? null : { dit: motsEn(etat.langue).complet.sansPlace, suite: "cesoir" } });
      }
      // Son autre place, que ce navigateur ne connaît peut-être pas encore : la page la tend à côté du refus.
      if (reponse.raison === "DEJA_UNE_PLACE_CE_SOIR") await lire();
      return conclure({ message: refus(seul ? "garderSeul" : "rejoindre", reponse) });
    }
    suivre(reponse.place.id);
    etat.toutJusteGardee = true;
    navigator.vibrate?.(40);
    await lireEnfin(reponse.place, invitation, remplacer ? cedee : null);
    etat.fragile = memoire.fragile();
    ouvrirSansReseau();
    return conclure();
  });

  /**
   * La place est gardée, c’est sûr ; reste à lire son code. Si la réponse se perd ici, la page montre la place avec ce que le oui en a
   * dit (combien ils sont, son numéro), et relit jusqu’à avoir le reste : elle ne dit jamais « pas gardée » d’une place qui l’est.
   */
  async function lireEnfin(place, { bar, match, keptUntil }, rendue) {
    for (let essai = 0; essai < 3; essai += 1) if ((await lire()).ok) return;
    const { pseudo, page } = memoire.lire();
    if (page?.places.some((une) => une.id === place.id)) return;
    const connue = page ?? { user: { username: pseudo }, code: "", places: [], mats: [], accountNeeded: null, erasedAfter: null };
    const neuve = { ...place, state: "HELD", arrivalTime: null, lateUntil: null, keptUntil: keptUntil ?? match.startAt, barMatch: { bar, match }, tablee: null };
    memoire.noter({ lueA: Date.now(), page: { ...connue, places: [neuve, ...connue.places.filter((une) => une.id !== rendue)] } });
  }

  const rendre = gesteDe(async (place) => {
    const reponse = await serveur.rendre(place);
    if (!reponse.ok) return conclure({ message: refus("rendre", reponse), panneau: "rendre" });
    // Le oui suffit : la place quitte la page tout de suite, même si la lecture qui suit se perd.
    const { page } = memoire.lire();
    if (page) memoire.noter({ lueA: Date.now(), page: { ...page, places: page.places.filter((une) => une.id !== place.id) } });
    surSaPlace = false;
    await lire();
    const m = motsEn(etat.langue).rendre;
    adieu = reponse.rendue ? m.fait : m.troptard(heureDe(place.keptUntil));
    return conclure({ message: { dit: adieu, suite: null } });
  });

  const retard = gesteDe(async (place, minutes) => {
    const reponse = await serveur.retard(place, minutes);
    if (!reponse.ok) return conclure({ message: refus("retard", reponse), panneau: "retard" });
    await lire();
    const m = motsEn(etat.langue).retard;
    const sure = heureSure(place.barMatch.match);
    return conclure({ message: { dit: sure ? m.dit(heureDe(reponse.vers), heureDe(reponse.gardee)) : m.ditSansHeure(heureDe(reponse.vers)), suite: null } });
  });

  const effacer = gesteDe(async () => {
    const reponse = await serveur.effacer();
    if (!reponse.ok) return conclure({ message: refus("effacer", reponse), panneau: "effacer" });
    fini = { nom: "efface" };
    toutOublier();
    fermerSansReseau();
    return conclure();
  });

  const demanderLeCode = gesteDe(async (email) => {
    etat.brouillon.email = email;
    const reponse = await serveur.demanderLeCode(email);
    return conclure(reponse.ok ? { panneau: "code" } : { message: refus("email", reponse), panneau: "email" });
  });

  const verifier = gesteDe(async (chiffres) => {
    const reponse = await serveur.verifier(etat.brouillon.email, chiffres);
    if (!reponse.ok) return conclure({ message: refus("verifier", reponse), panneau: "code" });
    etat.brouillon.email = "";
    return conclure();
  });

  const inviter = gesteDe(async () => {
    const reponse = await serveur.inviter(ecranDuMoment().place);
    if (!reponse.ok) return conclure({ message: refus("inviter", reponse) });
    etat.lienAEnvoyer = reponse.adresse;
    conclure();
    // Partager ouvre la feuille du téléphone ; sans elle, l’adresse est écrite sur la page, prête à copier.
    return navigator.share?.({ url: reponse.adresse }).catch(() => {});
  });

  const emporter = gesteDe(async () => {
    const reponse = await serveur.emporter();
    conclure(reponse.ok ? {} : { message: refus("emporter", reponse) });
    if (reponse.ok) location.href = `baromatch://ta-place#p=${reponse.code}`;
  });

  const copie = gesteDe(async () => {
    const reponse = await serveur.copie();
    if (reponse.ok) {
      const adresse = URL.createObjectURL(new Blob([JSON.stringify(reponse.donnees, null, 2)], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: adresse, download: "baromatch-mes-donnees.json" });
      a.click();
      setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
    }
    return conclure(reponse.ok ? {} : { message: refus("copie", reponse) });
  });

  /** La table est complète : ce bar a-t-il encore des places pour qui n’a pas de compte ? */
  async function chercherUneAutrePlace() {
    const invitation = lien?.invitation;
    if (!invitation?.guests || !invitation.bar?.slug || memoire.lire().page?.accountNeeded) return;
    const reponse = await serveur.lireLeBar(invitation.bar.slug);
    const soiree = reponse.ok ? reponse.soirees.find((une) => une.matchId === invitation.match.id) : null;
    const libres = soiree?.reservationsOpen ? Math.min(4, soiree.remainingGuestSeats ?? 0) : 0;
    autreTable = libres > 0 ? { max: libres } : null;
    if (autreTable) invitation.keptUntil = soiree.keptUntil ?? invitation.keptUntil;
  }

  const faire = {
    couleurs: couleursDuMatch, garder, rendre, retard, effacer, demanderLeCode, verifier, inviter, emporter, copie,
    dire(texte) { etat.message = texte ? { dit: texte, suite: null } : null; montrer(); },
    panneau(nom) { Object.assign(etat, { panneau: nom, message: null }); montrer({ geste: true }); },
    langue(langue) { memoire.noter({ langue }); Object.assign(etat, { langue, message: null }); montrer(); },
    /** Un premier appui montre le QR ; les suivants l’agrandissent, puis le remettent. */
    voirLeCode() {
      if (vue.noeud.querySelector(".languette--grande")) etat.enGrand = !etat.enGrand;
      etat.codeVu = true;
      montrer({ geste: true });
      veiller();
    },
    /** Le geste n’est pas allé au bout : la page répond sur le moment ; au deuxième raté, elle tend un vrai bouton. */
    lache(bref) {
      const m = motsEn(etat.langue).geste;
      rates += 1;
      if (rates >= 2) etat.mode = "bouton";
      etat.message = { dit: rates >= 2 ? m.simple : bref ? m.touche : m.lache, suite: null };
      montrer();
    },
    suite(quoi) {
      if (quoi === "remplacer") garder({ prenom: etat.brouillon.prenom, remplacer: true });
      else if (quoi === "renvoyer") demanderLeCode(etat.brouillon.email);
      else if (quoi === "adresse") faire.panneau("email");
      else if (quoi === "voir") { surSaPlace = true; etat.message = null; montrer({ geste: true }); }
      else if (quoi === "seul") { etat.message = null; montrer({ geste: true }); }
      else dernierGeste?.();
    },
  };

  // ---------- À la porte ----------

  let veille = null;
  /** L’écran ne s’éteint pas sur le code, et seulement là. Un téléphone ne l’accorde qu’après un appui ; un refus ne se dit pas. */
  async function veiller() {
    const surLeCode = Boolean(vue?.noeud.querySelector(".languette--grande"));
    if (!surLeCode) { veille?.release().catch(() => {}); return; }
    if (veille || document.hidden) return;
    try {
      veille = await navigator.wakeLock?.request("screen");
      veille?.addEventListener("release", () => { veille = null; });
    } catch { veille = null; }
  }

  /** La page s’ouvre sans réseau, une fois une place gardée : son fichier à part, qui ne voit jamais passer une donnée de la soirée. */
  function ouvrirSansReseau() { navigator.serviceWorker?.register("/invite-hors-ligne.js", { scope: "/t/" }).catch(() => {}); }
  function fermerSansReseau() {
    navigator.serviceWorker?.getRegistration("/t/").then((garde) => garde?.unregister()).catch(() => {});
    globalThis.caches?.keys().then((noms) => Promise.all(noms.filter((nom) => nom.startsWith("baromatch-invite")).map((nom) => caches.delete(nom)))).catch(() => {});
  }

  /** « L’appli, gratuite » et « Ouvrir dans l’appli » n’existent que le jour où marque.json dit que tout le monde peut l’installer. */
  async function regarderLesStores() {
    try {
      const { appli } = await (await fetch("/marque.json")).json();
      const store = /Android/i.test(navigator.userAgent) ? appli.android : /iPhone|iPad|iPod/.test(navigator.userAgent) ? appli.iphone : "";
      if (appli.ouverte !== true || !/^https:\/\/(?:play\.google|apps\.apple)\.com\//.test(store)) return;
      etat.pourLAppli = store;
      montrer();
    } catch { /* pas de réseau : l’appli se proposera une autre fois */ }
  }

  // ---------- Au départ ----------

  async function entendreLeLien({ detail }) {
    lien = detail.etat === "attente" ? null : detail;
    adieu = null;
    if (lien?.etat === "pleine" && !memoire.lire().liens[code]?.place) await chercherUneAutrePlace();
    if (lien || !html.classList.contains("est-suivi")) montrer();
  }
  document.addEventListener("baromatch:lien", entendreLeLien);
  document.addEventListener("visibilitychange", () => { if (document.hidden) { clearTimeout(minuteur); etat.toutJusteGardee = false; } else { montrer(); veiller(); relire(); } });
  document.addEventListener("pointerup", veiller);
  addEventListener("online", relire);
  addEventListener("offline", () => { if (memoire.lire().page) { etat.horsLigne = true; montrer(); } });
  calme.addEventListener?.("change", () => { if (calme.matches) { etat.mode = "bouton"; montrer(); } });
  addEventListener("resize", () => { if (enGrand()) etat.mode = "bouton"; if (vue && !vue.noeud.hidden) montrer(); });
  // La même page ouverte dans deux onglets : ce qui change dans l’un se voit dans l’autre, l’effacement compris.
  addEventListener("storage", (e) => {
    if (e.key !== null && e.key !== CLE_DU_STOCKAGE) return;
    if ((e.key === null || /"cle":"/.test(e.oldValue)) && !memoire.lire().cle) toutOublier();
    montrer();
  });

  const connu = memoire.lire();
  const dejaLu = document.getElementById("tablee").baromatchLien;
  if (dejaLu) entendreLeLien({ detail: dejaLu });
  if (connu.page || connu.partie) {
    const ici = connu.liens[code] || !code || connu.partie;
    if (ici) montrer();
    else setTimeout(() => { if (html.classList.contains("est-suivi")) montrer(); }, ATTENTE_DU_LIEN_MS);
  } else html.classList.remove("est-suivi");
  if (connu.cle) relire().then(() => { if (memoire.lire().page?.places.length) ouvrirSansReseau(); });
}

if (html.classList.contains("est-tablee") && !html.hasAttribute("data-renvoi")) demarrer();

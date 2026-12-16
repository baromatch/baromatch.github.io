/* Baromatch — la page d’une demande de bande : https://baromatch.fr/d/‹code›
   Un fan veut regarder un match avec sa bande dans un bar qui n’est pas encore sur Baromatch. L’appli enregistre sa
   demande sur le serveur et lui donne un lien, qu’il envoie lui-même au bar (WhatsApp, Instagram, ou un QR montré au
   comptoir) : Baromatch n’écrit jamais au bar. Ce lien ouvre cette page, pour le patron : la demande (le match, l’heure,
   combien ils sont, le bar qu’ils ont nommé) et son premier geste, répondre à la personne qui organise ; Baromatch en
   vingt secondes ; puis, pour un bar déjà sur Baromatch, le code de la demande, en grand (« K7M2 P8QX ») et où le taper
   dans sa Console (« Programme », « Une bande t’a envoyé un code ? ») ; puis « Proposer mon bar », vers le formulaire de
   « Pour les bars ». Le code ne se montre que pour une demande ouverte. La forme de la réponse est celle du contrat du serveur (version 1, 14 décembre 2026).
   GitHub Pages n’a pas de routes : toute adresse inconnue reçoit 404.html, dont le script de tête marque la page
   « est-demande » (et « jour », le thème des pages des bars) quand l’adresse commence par /d/ ; depuis www ou http, il
   renvoie d’abord vers https://baromatch.fr, même chemin (la page est alors marquée « data-renvoi » et ce script ne
   demande rien). Ce script lit le code, demande la demande publique (GET /api/public/bar-requests/‹code›, que le serveur
   ne permet que depuis l’origine exacte https://baromatch.fr) et l’affiche.
   Ni stockage, ni cookie, ni mesure : rien n’est gardé, personne n’est suivi. Aucune personne non plus : la réponse
   publique n’en contient aucune, et le texte du serveur (le nom du bar, tel que le fan l’a tapé) se pose avec
   textContent, jamais innerHTML.

   Les états : en attente, ouverte, prise (un bar l’a prise), retirée (la bande l’a retirée), terminée (le match a
   commencé), inconnue (code mal formé, ou inconnu du serveur) et panne (serveur muet au-delà de DELAI_MS, coupure,
   réponse qui ne suit pas le contrat, ou route absente tant que le serveur de la demande n’est pas en ligne :
   « Réessayer »). Chaque état garde « Baromatch, en vingt secondes » et le chemin vers le formulaire des bars. « signupOpen »
   (l’inscription autonome d’un bar) n’est pas lu : le site n’a pas encore son formulaire ; le jour où il l’a, la page y
   mène quand le serveur dit qu’elle est ouverte. */

(function () {
  var racine = document.documentElement;
  if (!racine.classList.contains("est-demande")) return;
  if (racine.hasAttribute("data-renvoi")) return;
  // La barre du navigateur prend le jour, comme sur « Pour les bars » (404.html la donne de nuit, pour la tablée).
  var couleur = document.querySelector('meta[name="theme-color"]');
  if (couleur) couleur.setAttribute("content", "#FAF7F1");

  // L’adresse publique de l’API, avec /api à la fin : la même que celle de tablee.js, et le même hôte que connect-src
  // dans la politique de sécurité de 404.html (sans lui, le navigateur bloque la demande) : change-les ensemble.
  var API = "https://api-production-8ce4.up.railway.app/api";
  // Le code d’une demande (le contrat du serveur) : huit caractères, sans lettres ni chiffres qui se ressemblent. Il se lit sans
  // casse ni espaces (« K7M2 P8QX » = « k7m2p8qx ») ; un tiret, qu’on tape parfois en recopiant un code, compte comme un
  // espace.
  var CODE = /^[abcdefghjkmnpqrstuvwxyz2345678]{8}$/;
  var DELAI_MS = 8000;
  // Dès cette heure (de Paris), un match du jour se dit « Ce soir » plutôt que « Aujourd’hui » (comme tablee.js).
  var HEURE_DU_SOIR = 18;
  var ETATS = { OPEN: "ouverte", CLAIMED: "prise", CANCELLED: "retiree", ENDED: "terminee" };

  var titre = document.getElementById("demande-titre");
  var etat = document.getElementById("demande-etat");
  var carte = document.getElementById("demande-carte");
  var reessayer = document.getElementById("demande-reessayer");
  var suite = document.getElementById("demande-suite");
  var siOuverte = document.getElementById("demande-si-ouverte");
  var pourUnBar = document.getElementById("demande-pour-un-bar");
  var codeEcrit = document.getElementById("demande-code");
  var NBSP = "\u00a0";

  // Ce que chaque état montre. En attente : le titre et la phrase d’état seulement ; la suite (Baromatch, le chemin vers
  // le formulaire), visible dans le HTML pour qui n’a pas ce script, sort de la page le temps de la lecture et revient
  // avec la carte, sous elle : rien de ce qu’on voyait ne bouge. La phrase d’état a un texte dans chaque état (un lecteur
  // d’écran entend que la demande s’est ouverte). Le titre de l’onglet dit la même chose que celui de la page, sans son
  // point (WCAG 2.4.2). « Réponds à la personne qui t’a envoyé ce lien » seulement quand la demande est ouverte.
  function aller(nom, texteTitre, texteEtat, titreDeLOnglet) {
    racine.setAttribute("data-demande", nom);
    titre.textContent = texteTitre;
    document.title = (titreDeLOnglet || texteTitre).replace(/\.$/, "") + " — Baromatch";
    etat.textContent = texteEtat || "";
    carte.hidden = !(nom in { ouverte: 1, prise: 1, retiree: 1, terminee: 1 });
    reessayer.hidden = nom !== "panne";
    suite.hidden = nom === "attente";
    siOuverte.hidden = nom !== "ouverte";
    // Le code ne se montre que pour une demande ouverte, et il s’efface partout ailleurs (« Réessayer » relit la demande).
    pourUnBar.hidden = nom !== "ouverte";
    if (nom !== "ouverte") codeEcrit.textContent = "";
  }

  // Le code, comme un bar le tape dans sa Console : en majuscules, par groupes de quatre (« K7M2 P8QX »). Chaque groupe est
  // d’un seul tenant : à deux lignes (texte très agrandi), le saut tombe entre eux, jamais dans l’un d’eux.
  function ecrireLeCode(code) {
    codeEcrit.textContent = "";
    [code.slice(0, 4), code.slice(4)].forEach(function (groupe, i) {
      if (i) codeEcrit.appendChild(document.createTextNode(" "));
      var span = document.createElement("span");
      span.className = "demande__groupe";
      span.textContent = groupe.toUpperCase();
      codeEcrit.appendChild(span);
    });
  }

  function attendre() {
    aller("attente", "Une bande veut venir chez toi.", "On ouvre la demande…");
  }

  function inconnue() {
    aller("inconnue", "Ce lien ne mène à aucune demande.", "Il est peut-être incomplet" + NBSP + ": vérifie-le avec la personne qui te l’a envoyé.");
  }

  function indisponible() {
    aller("panne", "Une bande veut venir chez toi.", "La demande ne s’affiche pas pour l’instant. Réessaie dans un moment.");
  }

  function lireCode() {
    var trouve = location.pathname.match(/^\/d\/([^\/]*)\/?$/);
    if (!trouve) return null;
    var brut;
    try { brut = decodeURIComponent(trouve[1]); } catch (e) { return null; }
    var code = brut.replace(/[\s-]+/g, "").toLowerCase();
    return CODE.test(code) ? code : null;
  }

  function texte(valeur) {
    return typeof valeur === "string" ? valeur.replace(/\s+/g, " ").trim() : "";
  }

  // ---------- Les dates, à l’heure de Paris (comme tablee.js) ----------

  var PARIS = "Europe/Paris";
  var jour = new Intl.DateTimeFormat("fr-FR", { timeZone: PARIS, weekday: "long", day: "numeric", month: "long" });
  var jourCourt = new Intl.DateTimeFormat("fr-FR", { timeZone: PARIS, year: "numeric", month: "2-digit", day: "2-digit" });
  var heureMinute = new Intl.DateTimeFormat("fr-FR", { timeZone: PARIS, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  // « 21 h », « 20 h 30 » : l’heure à la française.
  function heures(d) {
    var morceaux = heureMinute.format(d).match(/(\d+)\D+(\d+)/);
    if (!morceaux) return heureMinute.format(d);
    return Number(morceaux[1]) + " h" + (morceaux[2] === "00" ? "" : " " + morceaux[2]);
  }

  // La date du calendrier de Paris, en nombres : [année, mois, jour] ; le lendemain se compte sur les dates.
  function dateAParis(d) {
    var morceaux = jourCourt.format(d).match(/\d+/g);
    return [Number(morceaux[2]), Number(morceaux[1]), Number(morceaux[0])];
  }

  function memeJour(a, b) {
    return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  }

  function lendemain(j) {
    var d = new Date(Date.UTC(j[0], j[1] - 1, j[2] + 1));
    return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
  }

  // « Ce soir », « Aujourd’hui », « Demain », sinon « Jeudi 17 décembre » ; puis l’heure, selon ce que le serveur en sait :
  // fixée (CONFIRMED), prévue (PROVISIONAL), ou pas encore annoncée (TBA).
  function quand(iso, statut) {
    var coup = new Date(iso);
    if (typeof iso !== "string" || isNaN(coup.getTime())) return "";
    var aujourdhui = dateAParis(new Date());
    var jourDuMatch = dateAParis(coup);
    var leJour;
    if (memeJour(jourDuMatch, aujourdhui)) {
      leJour = Number(heureMinute.format(coup).match(/\d+/)[0]) >= HEURE_DU_SOIR ? "Ce soir" : "Aujourd’hui";
    } else if (memeJour(jourDuMatch, lendemain(aujourdhui))) {
      leJour = "Demain";
    } else {
      leJour = jour.format(coup);
      leJour = leJour.charAt(0).toUpperCase() + leJour.slice(1);
    }
    if (statut === "TBA") return leJour + ", heure du coup d’envoi à confirmer";
    if (statut === "PROVISIONAL") return leJour + ", coup d’envoi prévu à " + heures(coup) + ", à confirmer";
    return leJour + ", coup d’envoi à " + heures(coup);
  }

  // ---------- La demande ----------

  // Le nom du match : son titre ; à défaut, les deux clubs.
  function nomDuMatch(match) {
    var titreMatch = texte(match.title);
    if (titreMatch) return titreMatch;
    var dom = match.home && texte(match.home.canonicalName);
    var ext = match.away && texte(match.away.canonicalName);
    return dom && ext ? dom + " – " + ext : "";
  }

  // Une valeur et, dessous, une précision plus discrète. Jamais d’innerHTML : tout vient du serveur.
  function remplir(id, principal, detail) {
    var dd = document.getElementById(id);
    dd.textContent = principal;
    if (detail) {
      var span = document.createElement("span");
      span.textContent = detail;
      dd.appendChild(span);
    }
  }

  // La réponse, lue telle que le contrat la décrit (un état connu, une bande de 2 à 12) ; une réponse qui ne la suit pas
  // est une panne, jamais une carte à moitié vide ni un état deviné.
  function lire(corps) {
    if (!corps || typeof corps !== "object" || !corps.match || typeof corps.match !== "object") return null;
    var nom = Object.prototype.hasOwnProperty.call(ETATS, corps.state) ? ETATS[corps.state] : null;
    var match = nomDuMatch(corps.match);
    var bar = texte(corps.barName);
    var taille = corps.bandSize;
    if (!nom || !match || !bar || typeof taille !== "number" || taille !== Math.floor(taille) || taille < 2 || taille > 12) return null;
    return {
      etat: nom === "ouverte" && corps.claimed === true ? "prise" : nom,
      match: match,
      quand: quand(corps.match.startAtISO, corps.match.kickoffStatus),
      taille: taille,
      bar: bar,
      ou: [texte(corps.barArea), texte(corps.zoneLabel)].filter(Boolean).join(", "),
    };
  }

  function afficher(lu, code) {
    remplir("demande-match", lu.match, lu.quand);
    remplir("demande-taille", lu.taille + " personnes");
    remplir("demande-bar", lu.bar, lu.ou);
    if (lu.etat === "ouverte") {
      ecrireLeCode(code);
      aller("ouverte", "Une bande veut venir chez toi.", "La bande attend ta réponse.", "Une bande veut venir chez toi pour " + lu.match);
    } else if (lu.etat === "prise") {
      aller("prise", "Cette demande est déjà prise.", "Un bar l’a prise sur Baromatch.");
    } else if (lu.etat === "retiree") {
      aller("retiree", "Cette demande a été retirée.", "La bande l’a retirée.");
    } else {
      aller("terminee", "Le match a commencé.", "Cette demande est close. D’autres soirs de match arrivent.");
    }
  }

  // Une seule demande à la fois, sans cookie ni adresse de la page (referrerPolicy). Le serveur répond lui-même
  // « Cache-Control: no-store » : pas de mode de cache ici (il ajouterait des en-têtes que sa règle CORS refuse). Au-delà
  // de DELAI_MS sans réponse, la demande est abandonnée (la panne). Chaque lecture (au départ, après « Réessayer ») a son
  // numéro : la réponse d’une lecture dépassée n’écrit plus rien.
  var tourCourant = 0;

  function charger(code) {
    if (typeof fetch !== "function") return indisponible();
    var tour = ++tourCourant;
    var controle = typeof AbortController === "function" ? new AbortController() : null;
    var minuteur = setTimeout(function () {
      if (controle) controle.abort();
      if (tour === tourCourant) indisponible();
      tour = -1;
    }, DELAI_MS);
    fetch(API + "/public/bar-requests/" + encodeURIComponent(code), {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: controle ? controle.signal : undefined,
    }).then(function (reponse) {
      return reponse.json().then(function (json) { return json; }, function () { return null; }).then(function (json) {
        return { statut: reponse.status, corps: json };
      });
    }).then(function (reponse) {
      if (tour !== tourCourant) return;
      clearTimeout(minuteur);
      try {
        var raison = reponse.corps && reponse.corps.reason;
        if (reponse.statut === 404 && raison === "DEMANDE_INTROUVABLE") return inconnue();
        var lu = reponse.statut === 200 ? lire(reponse.corps) : null;
        if (!lu) return indisponible();
        afficher(lu, code);
      } catch (erreur) {
        indisponible();
        throw erreur;
      }
    }, function () {
      if (tour !== tourCourant) return;
      clearTimeout(minuteur);
      indisponible();
    });
  }

  var code = lireCode();
  if (!code) return inconnue();
  attendre();

  reessayer.addEventListener("click", function () {
    attendre();
    titre.focus();
    charger(code);
  });

  charger(code);
})();

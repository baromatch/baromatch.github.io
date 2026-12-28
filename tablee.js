/* Baromatch — la page d’un lien de tablée : https://baromatch.fr/t/‹code›
   GitHub Pages n’a pas de routes : toutes les adresses inconnues reçoivent 404.html, dont le script de tête marque la
   page « est-tablee » quand l’adresse commence par /t/ (et, depuis www ou http, renvoie d’abord vers
   https://baromatch.fr, même chemin : la page est alors marquée « data-renvoi » et ce script ne demande rien).
   Ce script lit alors le code, demande l’invitation publique à l’API Baromatch (GET /api/tablee/‹code›, que le serveur
   ne permet que depuis l’origine exacte https://baromatch.fr) et l’affiche.
   Sur Android avec l’appli, le lien s’ouvre d’habitude dans l’appli (/.well-known/assetlinks.json) et cette page
   n’apparaît pas : qui la voit n’a, presque toujours, pas l’appli. Elle lui dit donc ce qu’est une tablée, l’invitation,
   qu’il peut venir sans l’appli, puis comment l’installer. Sur Android, « Ouvrir dans l’appli » sert à qui l’a quand
   même : un lien ouvert dans le navigateur d’une autre appli, ou une appli installée avant assetlinks.json.
   Une seule donnée personnelle : le pseudo de qui invite, quand le serveur le dit (le propriétaire, 28 décembre 2026). Jamais ceux de
   la tablée, même si le serveur les envoie ; et jamais dans l’onglet ni dans l’adresse.
   Quand le serveur dit « guests: true », garder sa place se fait sur cette page, sans compte : ce script charge alors les fichiers
   qui le font (invite.js) et leur passe l’invitation. Tant qu’il ne le dit pas, aucun n’est demandé.

   Les états : en attente, ouverte, pleine, fermée (lien inconnu ou invitation terminée) et panne (serveur injoignable,
   muet au-delà de DELAI_MS, ou réponse incomplète : « Réessayer »).

   « On va où ? » : quand le lien est celui d’un vote en cours, le serveur répond 409 « VOTE_EN_COURS » à l’invitation.
   La page lit alors le vote (GET /api/tablee/‹code›/vote : 2 ou 3 bars, leurs votes, leurs places, la fin du vote) et
   chaque bar est un bouton : un appui vote (POST /api/tablee/‹code›/vote), sans compte et sans nom. Le choix est lié à
   un code tiré au hasard par le navigateur, pour ce seul vote (JETON_RE, au moins 128 bits), gardé dans le stockage local
   sous une clé qui nomme le code du lien, avec le bar choisi à côté : rien d’autre, jamais dans l’adresse ni dans un
   en-tête. Le vote se relit toutes les 30 s tant qu’il est ouvert ou en cours de clôture (PAS_DU_VOTE_MS). Ses fins :
   gardé (le bar choisi), sans place, annulé. Un vote qui ne se lit pas ne laisse jamais une page cassée : la panne et
   « Réessayer ». */

(function () {
  if (!document.documentElement.classList.contains("est-tablee")) return;
  if (document.documentElement.hasAttribute("data-renvoi")) return;

  // L’adresse publique de l’API, avec /api à la fin : la même que celle de l’appli, et le même hôte que connect-src
  // dans la politique de sécurité de 404.html (sans lui, le navigateur bloque la demande) : change-les ensemble.
  // Vide, la page ne montre pas le détail de l’invitation et dit de demander le bar et l’heure.
  var API = "https://api-production-8ce4.up.railway.app/api";
  // Le code d’une tablée : douze caractères, sans lettres ni chiffres qui se ressemblent.
  var CODE = /^[abcdefghjkmnpqrstuvwxyz2345678]{12}$/;
  var DELAI_MS = 8000;
  // Dès cette heure (de Paris), un match du jour se dit « Ce soir » plutôt que « Aujourd’hui ».
  var HEURE_DU_SOIR = 18;
  var CARTE = "https://www.google.com/maps/search/?api=1&query=";
  // « Ouvrir dans l’appli » passe par un « intent » de Chrome, qui n’existe que sur Android : ailleurs, le lien ne
  // mènerait nulle part. Il ouvre baromatch://t/‹code› dans l’appli (son propre schéma, qui ouvre l’invitation même
  // sans assetlinks.json) ; sans l’appli, le navigateur va à SANS_L_APPLI au lieu de ne rien faire.
  var ANDROID = /Android/i.test(navigator.userAgent || "");
  var PAQUET = "fr.baromatch.app";
  var SANS_L_APPLI = "https://baromatch.fr/testeurs-android.html";
  // « On va où ? » : le vote se relit de 30 s en 30 s (la page ne reçoit rien toute seule) tant qu’il est ouvert ou
  // en cours de clôture. Le code de celui qui vote : 22 à 64 caractères de base64url, tirés au hasard par ce navigateur
  // (24 octets ici : 192 bits). La clé du stockage local nomme le code du lien : un code par vote, jamais le même d’un vote
  // à l’autre.
  var PAS_DU_VOTE_MS = 30000;
  var JETON_RE = /^[A-Za-z0-9_-]{22,64}$/;
  var CLE_DU_VOTE = "baromatch:vote:";
  // Garder sa place sans compte : ses modules, combien de temps l’invitation les attend, et combien dure une soirée après le coup
  // d’envoi (ensuite, un code ne sert plus à la porte).
  var MODULES_DE_LA_PLACE = "dom etats geste memoire mots navigateur qr rond serveur vue".split(" ").map(function (nom) { return "/invite-" + nom + ".mjs"; })
    .concat("specs patterns svg".split(" ").map(function (nom) { return "/generateur/insignes/" + nom + ".mjs"; }), "/invite.js");
  var ATTENTE_DE_LA_PLACE_MS = 5000;
  var SOIREE_MS = 4 * 3600 * 1000;

  var titre = document.getElementById("tablee-titre");
  var etat = document.getElementById("tablee-etat");
  var definition = document.getElementById("tablee-definition");
  var reessayer = document.getElementById("tablee-reessayer");
  var carte = document.getElementById("tablee-carte");
  var venir = document.getElementById("tablee-venir");
  var appli = document.getElementById("tablee-appli");
  var appliDetail = document.getElementById("tablee-appli-detail");
  var ouvrir = document.getElementById("tablee-ouvrir");
  var ouvrirLien = document.getElementById("tablee-ouvrir-lien");
  var vote = document.getElementById("tablee-vote");
  var voteMatch = document.getElementById("tablee-vote-match");
  var voteListe = document.getElementById("tablee-vote-liste");
  var voteMessage = document.getElementById("tablee-vote-message");
  var voteTotal = document.getElementById("tablee-vote-total");
  var voteFin = document.getElementById("tablee-vote-fin");

  // Ce que chaque état montre. Un lien mort : le titre, la phrase d’état et « Me prévenir au lancement ». Une panne :
  // les mêmes, plus la définition d’une tablée et « Réessayer ». Ni l’un ni l’autre ne dit rien sur l’appli ni sur la
  // façon de venir. En attente, le bloc de l’appli (visible dans le HTML, pour qui n’a pas ce script) sort de la page :
  // rien n’est dessous dans le premier écran (styles.css garde le pied de page plus bas), il ne pousse donc rien en
  // partant, et revient sous la carte comme un bloc neuf, sans rien déplacer de ce qu’on voyait. L’état est aussi posé
  // sur la page (data-tablee) : styles.css ne garde la ligne de la phrase d’état que tant que ce script n’a pas tourné.
  // Le titre de l’onglet dit la même chose que celui de la page, sans son point (WCAG 2.4.2) : « Ce lien ne mène à aucune
  // tablée — Baromatch », « Une place t’attend — Baromatch »…
  // Le vote (« vote », ses bars à toucher) et son issue gardée (« gardee », la carte du bar choisi) ont leur place : un lien
  // de vote ouvre, lui aussi, « Ouvrir dans l’appli » sur Android. Une issue sans table (sans place, annulé) est un lien mort
  // (« fermee ») qui dit pourquoi.
  function aller(nom, texteTitre, texteEtat) {
    var vivante = nom === "ouverte" || nom === "pleine";
    var enVote = nom === "vote";
    var gardee = nom === "gardee";
    if (!enVote) arreterLeVote();
    document.documentElement.setAttribute("data-tablee", nom);
    titre.textContent = texteTitre;
    document.title = texteTitre.replace(/\.$/, "") + " — Baromatch";
    etat.textContent = texteEtat || "";
    definition.hidden = nom === "fermee" || enVote;
    reessayer.hidden = !(nom === "panne" && typeof fetch === "function" && API);
    vote.hidden = !enVote;
    if (!enVote) voteMessage.textContent = "";
    carte.hidden = !(vivante || gardee);
    venir.hidden = !(nom === "ouverte" || gardee);
    appli.hidden = nom === "attente";
    appliDetail.hidden = !(vivante || enVote || gardee);
    ouvrir.hidden = !((vivante || enVote || gardee) && ANDROID);
    passerLeLien(nom);
  }

  // Garder sa place sans compte (invite.js) part de cette même lecture : l’invitation n’est demandée qu’une fois. Le dernier état
  // reste sur le bloc, pour un fichier arrivé après lui.
  var invitationLue = null;
  function passerLeLien(nom) {
    var lien = { code: code, etat: nom, invitation: nom === "ouverte" || nom === "pleine" ? invitationLue : null };
    var bloc = document.getElementById("tablee");
    bloc.baromatchLien = lien;
    if (typeof CustomEvent === "function") document.dispatchEvent(new CustomEvent("baromatch:lien", { detail: lien }));
  }

  // Ces fichiers se demandent tous à la fois, la feuille prête avant le script : la page ne change qu’une fois, jamais nue. S’il en
  // manque un, ou s’ils tardent, l’invitation s’affiche telle qu’elle est sans eux ; arrivés plus tard, ils prennent la page.
  function chargerLaPlace(suite) {
    var enTete = document.querySelector('script[src="/invite.js"]');
    var script = enTete || document.createElement("script");
    if (script.arrive || !("noModule" in script)) return suite();
    var pret = function () { script.arrive = true; clearTimeout(minuteur); if (suite) suite(); suite = null; };
    var minuteur = setTimeout(pret, ATTENTE_DE_LA_PLACE_MS);
    script.addEventListener("load", pret);
    script.addEventListener("error", pret);
    // Déjà demandé par 404.html : il n’y a qu’à l’attendre.
    if (enTete) return;
    function lier(rel, adresse) {
      var lien = document.createElement("link");
      lien.rel = rel;
      lien.href = adresse;
      return document.head.appendChild(lien);
    }
    MODULES_DE_LA_PLACE.forEach(function (adresse) { lier("modulepreload", adresse); });
    script.type = "module";
    script.src = "/invite.js";
    var feuille = lier("stylesheet", "/invite.css");
    feuille.onload = function () { document.head.appendChild(script); };
    feuille.onerror = pret;
  }

  // Qui suit une place dans ce navigateur la voit par invite.js. S’il n’est pas venu, le code se lit quand même, en toutes lettres.
  function direLaPlace() {
    if (document.documentElement.classList.contains("est-invite") || document.getElementById("tablee-place")) return;
    var dit = "";
    try {
      var page = JSON.parse(localStorage.getItem("baromatch:invite")).page;
      var place = page.places.filter(function (une) { return une.state === "HELD" && Date.parse(une.barMatch.match.startAt) + SOIREE_MS > Date.now(); })[0];
      var soiree = place.barMatch;
      // Où, quand et jusqu’à quand : cette ligne peut se lire au-dessus de l’invitation d’un autre soir, ou après l’heure.
      if (/^\d{6}$/.test(page.code)) dit = "Ta place : " + soiree.bar.name + ", " + quand(date(soiree.match.startAt)).toLowerCase() + ", " + nomDuMatch(soiree.match) +
        ", gardée jusqu’à " + heures(date(place.keptUntil)) + ". Au comptoir, dis ton code, " + page.code.slice(0, 3) + "\u00a0" + page.code.slice(3) +
        ", ou ton prénom et ton numéro, " + place.passNumber + ".";
    } catch (e) { /* rien de retenu, ou illisible */ }
    if (!dit) return;
    var ligne = document.createElement("p");
    ligne.id = "tablee-place";
    ligne.className = "tablee__etat";
    ligne.setAttribute("role", "status");
    ligne.textContent = dit;
    titre.parentNode.insertBefore(ligne, titre);
  }

  function attendre() {
    aller("attente", "Une tablée t’attend.", "On regarde l’invitation…");
  }

  function inconnu() {
    aller("fermee", "Ce lien ne mène à aucune tablée.", "Il a peut-être changé : demande le nouveau lien à la personne qui t’invite.");
  }

  function termine() {
    aller("fermee", "Cette invitation est terminée.", "Le match a commencé, ou la tablée n’existe plus.");
  }

  function indisponible() {
    aller("panne", "Une tablée t’attend.", "L’invitation ne s’affiche pas pour l’instant. Réessaie dans un moment, ou demande le bar et l’heure à la personne qui t’invite.");
  }

  function lireCode() {
    var trouve = location.pathname.match(/^\/t\/([^\/]*)/);
    if (!trouve) return null;
    var brut;
    try { brut = decodeURIComponent(trouve[1]); } catch (e) { return null; }
    var code = brut.trim().toLowerCase();
    return CODE.test(code) ? code : null;
  }

  function texte(valeur) {
    return typeof valeur === "string" ? valeur.trim() : "";
  }

  // ---------- Les dates, à l’heure de Paris ----------

  var PARIS = "Europe/Paris";
  var jour = new Intl.DateTimeFormat("fr-FR", { timeZone: PARIS, weekday: "long", day: "numeric", month: "long" });
  var jourCourt = new Intl.DateTimeFormat("fr-FR", { timeZone: PARIS, year: "numeric", month: "2-digit", day: "2-digit" });
  var heureMinute = new Intl.DateTimeFormat("fr-FR", { timeZone: PARIS, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  function date(iso) {
    var d = new Date(iso);
    return isNaN(d.getTime()) ? null : d;
  }

  // « 21 h », « 20 h 30 » : l’heure à la française, insécable.
  function heures(d) {
    var morceaux = heureMinute.format(d).match(/(\d+)\D+(\d+)/);
    if (!morceaux) return heureMinute.format(d);
    var h = Number(morceaux[1]);
    return h + "\u00a0h" + (morceaux[2] === "00" ? "" : "\u00a0" + morceaux[2]);
  }

  // La date du calendrier de Paris, en nombres : [année, mois, jour].
  function dateAParis(d) {
    var morceaux = jourCourt.format(d).match(/\d+/g); // « 13/10/2026 »
    return [Number(morceaux[2]), Number(morceaux[1]), Number(morceaux[0])];
  }

  // Le même jour du calendrier, et le lendemain, comparés comme des dates (pas « maintenant + 24 h », qui se trompe
  // la veille d’un changement d’heure).
  function memeJour(a, b) {
    return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  }

  function lendemain(jourParis) {
    var d = new Date(Date.UTC(jourParis[0], jourParis[1] - 1, jourParis[2] + 1));
    return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
  }

  // « Ce soir » (le jour même, à partir de HEURE_DU_SOIR), « Aujourd’hui », « Demain », sinon « Samedi 17 octobre ».
  function quand(coup) {
    var aujourdhui = dateAParis(new Date());
    var jourDuMatch = dateAParis(coup);
    if (memeJour(jourDuMatch, aujourdhui)) {
      return Number(heureMinute.format(coup).match(/\d+/)[0]) >= HEURE_DU_SOIR ? "Ce soir" : "Aujourd’hui";
    }
    if (memeJour(jourDuMatch, lendemain(aujourdhui))) return "Demain";
    var jourLong = jour.format(coup);
    return jourLong.charAt(0).toUpperCase() + jourLong.slice(1);
  }

  // ---------- L’invitation ----------

  // Le nom du match tel que le serveur le présente : son titre ; à défaut, les deux équipes (homeTeam, awayTeam) ; à
  // défaut, le nom des deux clubs (homeClub.canonicalName).
  function nomDuMatch(match) {
    if (!match || typeof match !== "object") return "";
    var titreMatch = texte(match.title);
    if (titreMatch) return titreMatch;
    var dom = texte(match.homeTeam) || (match.homeClub && texte(match.homeClub.canonicalName));
    var ext = texte(match.awayTeam) || (match.awayClub && texte(match.awayClub.canonicalName));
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
    return dd;
  }

  function lienVersLaCarte(nomBar, adresse) {
    var lien = document.createElement("a");
    lien.className = "tablee__plan";
    lien.href = CARTE + encodeURIComponent(nomBar + ", " + adresse);
    lien.rel = "noopener";
    lien.textContent = "Voir sur la carte";
    return lien;
  }

  function remplirLaCarte(adresse, arrivee, nomBar, match, coup) {
    var ddBar = remplir("tablee-bar", nomBar, adresse);
    if (adresse) ddBar.appendChild(lienVersLaCarte(nomBar, adresse));
    remplir("tablee-match", match);
    // Un vote gardé sans heure lisible : la ligne de l’heure ne dit rien plutôt qu’une date inventée.
    var ddHeure = remplir("tablee-heure", coup ? quand(coup) + ", coup d’envoi à " + heures(coup) : "", coup && arrivee ? "Arrivée prévue à " + heures(arrivee) : "");
    ddHeure.parentNode.hidden = !coup;
  }

  function champsDeLInvitation(invitation) {
    var bar = invitation && invitation.bar;
    var nomBar = bar && texte(bar.name);
    var match = nomDuMatch(invitation && invitation.match);
    var coup = date(invitation && invitation.kickoffAt);
    return nomBar && match && coup ? { nomBar: nomBar, match: match, coup: coup } : null;
  }

  function afficher(invitation) {
    var champs = champsDeLInvitation(invitation);
    if (!champs) return indisponible();
    var nomBar = champs.nomBar;
    var match = champs.match;
    var coup = champs.coup;

    invitationLue = invitation;
    remplirLaCarte(texte(invitation.bar.address), invitation.arrivalTime ? date(invitation.arrivalTime) : null, nomBar, match, coup);
    var tour = tourCourant;
    var montrer = function () { if (tour === tourCourant) proteger(function () { ditLesPlaces(invitation); }); };
    if (invitation.guests === true) chargerLaPlace(montrer);
    else montrer();
  }

  function ditLesPlaces(invitation) {
    var libres = typeof invitation.open === "number" ? invitation.open : null;
    var hote = texte(invitation.host && invitation.host.pseudo);
    var table = "à la table" + (hote ? (/^[aeiouhàâäéèêëîïôöùûü]/i.test(hote) ? " d’" : " de ") + hote : "") + ".";
    if (invitation.full || libres === 0) {
      return aller("pleine", "La table est pleine.", "Le bar a peut-être encore de la place : demande à " + (hote ? hote + ", qui t’invite." : "la personne qui t’invite."));
    }
    aller("ouverte", "Une place t’attend.",
      libres === 1 ? "Il reste 1 place " + table : libres ? "Il reste " + libres + " places " + table : hote ? "À" + table.slice(1) : "");
  }

  function lienVersLAppli(code) {
    return "intent://t/" + code + "#Intent;scheme=baromatch;package=" + PAQUET +
      ";S.browser_fallback_url=" + encodeURIComponent(SANS_L_APPLI) + ";end";
  }

  // ---------- Les demandes à l’API ----------

  // Une demande à l’API : { statut, corps } (le corps lu en JSON, null s’il ne l’est pas) ou un rejet (réseau coupé, ou muet
  // au-delà de DELAI_MS). Elle se règle une seule fois : à la réponse, ou au bout de DELAI_MS, même sans AbortController
  // (le minuteur conclut seul). Les routes de lecture répondent elles-mêmes « Cache-Control: no-store » : pas besoin de les
  // redemander (un mode de cache ajouterait des en-têtes que la règle CORS du serveur refuse). La demande part sans cookie ;
  // seul le vote a un corps, avec le seul en-tête que le serveur permet en plus (Content-Type).
  function demander(methode, chemin, corps) {
    return new Promise(function (resoudre, rejeter) {
      var reglee = false;
      var controle = typeof AbortController === "function" ? new AbortController() : null;
      var minuteur = setTimeout(function () {
        if (reglee) return;
        reglee = true;
        if (controle) controle.abort();
        rejeter(new Error("muet"));
      }, DELAI_MS);
      function regler(suite, valeur) {
        if (reglee) return;
        reglee = true;
        clearTimeout(minuteur);
        suite(valeur);
      }
      var entetes = { Accept: "application/json" };
      var options = { method: methode, headers: entetes, credentials: "omit", signal: controle ? controle.signal : undefined };
      if (corps !== undefined) {
        entetes["Content-Type"] = "application/json";
        options.body = JSON.stringify(corps);
      }
      fetch(API.replace(/\/+$/, "") + chemin, options).then(function (reponse) {
        return reponse.json().then(function (json) { return json; }, function () { return null; }).then(function (json) {
          regler(resoudre, { statut: reponse.status, corps: json });
        });
      }, function (erreur) { regler(rejeter, erreur); });
    });
  }

  // Une erreur du script en affichant laisse la panne à l’écran (jamais « On regarde l’invitation… » sans fin) et reste
  // visible en console.
  function proteger(suite) {
    try {
      suite();
    } catch (erreur) {
      indisponible();
      throw erreur;
    }
  }

  // Chaque lecture de la page (au départ, après « Réessayer ») a son numéro : la réponse d’une lecture dépassée n’écrit plus rien.
  var tourCourant = 0;

  function charger(code) {
    if (!API || typeof fetch !== "function") return indisponible();
    var tour = ++tourCourant;
    demander("GET", "/tablee/" + encodeURIComponent(code)).then(function (reponse) {
      if (tour !== tourCourant) return;
      proteger(function () {
        if (reponse.statut === 404) return inconnu();
        if (reponse.statut === 410) return chercherLaFinDuVote(code, tour);
        // Le lien d’un vote encore ouvert : le serveur le dit par 409, et la page lit alors le vote.
        if (reponse.statut === 409 && reponse.corps && reponse.corps.reason === "VOTE_EN_COURS") return lireLeVote(code, tour, false);
        if (reponse.statut !== 200) return indisponible();
        afficher(reponse.corps);
      });
    }, function () {
      if (tour === tourCourant) indisponible();
    });
  }

  // ---------- « On va où ? » : le vote ----------

  // Ce que le navigateur garde d’un vote : le code tiré au hasard et le bar choisi, sous une clé qui nomme le code du lien,
  // et seulement ça. Sans stockage local (navigation privée, données bloquées), la page garde les deux en mémoire le temps
  // de la visite.
  var memoireVive = null;

  function lireLaMemoire(code) {
    try {
      var brut = window.localStorage.getItem(CLE_DU_VOTE + code);
      var lu = brut ? JSON.parse(brut) : null;
      if (lu && typeof lu.jeton === "string" && JETON_RE.test(lu.jeton)) {
        return { jeton: lu.jeton, choix: typeof lu.choix === "string" ? lu.choix : null };
      }
    } catch (erreur) { /* stockage fermé : la mémoire de la visite */ }
    return memoireVive;
  }

  function ecrireLaMemoire(code, memoire) {
    memoireVive = memoire;
    try { window.localStorage.setItem(CLE_DU_VOTE + code, JSON.stringify(memoire)); } catch (erreur) { /* idem */ }
  }

  // 128 bits au moins, tirés par le navigateur : 24 octets en base64url, sans « = ». Sans générateur sûr, pas de code : la
  // page ne vote pas plutôt que de tirer un code qui se devine.
  function tirerUnJeton() {
    var generateur = window.crypto;
    if (!generateur || typeof generateur.getRandomValues !== "function" || typeof btoa !== "function") return null;
    var octets = new Uint8Array(24);
    generateur.getRandomValues(octets);
    var chaine = "";
    for (var i = 0; i < octets.length; i++) chaine += String.fromCharCode(octets[i]);
    return btoa(chaine).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function nombre(valeur) {
    return typeof valeur === "number" && isFinite(valeur) && valeur >= 0 ? Math.floor(valeur) : null;
  }

  // Le vote tel que le serveur le donne, réduit à ce que la page montre ; null s’il est inutilisable (la page dit alors la
  // panne). Aucun nom : le serveur n’en envoie pas, et la page n’en lirait pas.
  function lireLeFormat(brut) {
    if (!brut || typeof brut !== "object" || !Array.isArray(brut.bars)) return null;
    var etatDuVote = texte(brut.state);
    if (!etatDuVote) return null;
    var bars = [];
    for (var i = 0; i < brut.bars.length; i++) {
      var b = brut.bars[i];
      var id = b && texte(b.barId);
      var nom = b && texte(b.name);
      if (!id || !nom) return null;
      bars.push({
        id: id,
        nom: nom,
        adresse: texte(b.address) || texte(b.arrondissement),
        places: texte(b.placesState),
        restantes: nombre(b.remainingPlatformSeats),
        assez: b.enoughForTable === true,
        votes: nombre(b.votes) || 0
      });
    }
    if (!bars.length) return null;
    var total = nombre(brut.totalVotes);
    if (total === null) {
      total = 0;
      for (var j = 0; j < bars.length; j++) total += bars[j].votes;
    }
    var matchBrut = brut.match && typeof brut.match === "object" ? brut.match : {};
    return {
      etat: etatDuVote,
      fin: brut.endsAt ? date(brut.endsAt) : null,
      coup: matchBrut.kickoffAt ? date(matchBrut.kickoffAt) : null,
      nomDuMatch: nomDuMatch(matchBrut) || texte(matchBrut.competition) || "Le match",
      bars: bars,
      total: total,
      choix: texte(brut.myChoice),
      gardee: brut.outcome && typeof brut.outcome === "object" ? texte(brut.outcome.barId) : ""
    };
  }

  function barDuVote(lu, id) {
    for (var i = 0; i < lu.bars.length; i++) if (lu.bars[i].id === id) return lu.bars[i];
    return null;
  }

  function pluriel(n, un, plusieurs) {
    return n + " " + (n > 1 ? plusieurs : un);
  }

  // Les places d’un soir, en mots et sans pourcentage : celles que le serveur donne, jamais un calcul de la page. Sans
  // bande (la soirée n’est pas annoncée), rien : ni « complet », ni « assez de place ».
  function dirLesPlaces(b) {
    var assez = function (texteAssez, texteSans) { return b.assez ? texteAssez : texteSans; };
    if (b.places === "FULL") return ["Complet"];
    if (b.places === "NO_ONLINE_PLACES") return ["Sans place en ligne"];
    if (b.places === "ALMOST_FULL") return ["Presque complet", assez("Assez de place pour la table", "Pas assez de place pour toute la table")];
    if (b.places === "AVAILABLE") {
      return [b.restantes ? pluriel(b.restantes, "place en ligne", "places en ligne") : "Des places en ligne", assez("Assez de place pour la table", "Pas assez de place pour toute la table")];
    }
    return [];
  }

  function dirLesVotes(n) {
    return n === 0 ? "Aucun vote" : pluriel(n, "vote", "votes");
  }

  function dirLeTotal(n) {
    return n === 0 ? "Personne n’a encore voté." : n === 1 ? "1 personne a voté." : n + " personnes ont voté.";
  }

  // « dans 42 min », « dans 1 h 15 » : le temps qui reste, lu sur l’horloge du téléphone ; l’heure de fin, elle, vient du serveur.
  function dirLeReste(fin) {
    var minutes = Math.ceil((fin.getTime() - Date.now()) / 60000);
    if (minutes <= 0) return "";
    if (minutes < 60) return "dans " + minutes + " min";
    var reste = minutes % 60;
    return "dans " + Math.floor(minutes / 60) + " h" + (reste ? " " + reste : "");
  }

  // ---- Le dessin des bars : un bouton par bar, gardé d’une lecture à l’autre (le focus d’un clavier ne saute pas) ----

  var dessin = { cles: "", parId: {} };

  function ajouterUnSpan(parent, classe) {
    var span = document.createElement("span");
    span.className = classe;
    parent.appendChild(span);
    return span;
  }

  function fixer(element, valeur) {
    if (element.textContent !== valeur) element.textContent = valeur;
    element.hidden = valeur === "";
  }

  function dessinerLesBars(lu, code) {
    var cles = lu.bars.map(function (b) { return b.id; }).join("|");
    if (cles !== dessin.cles) {
      voteListe.textContent = "";
      dessin = { cles: cles, parId: {} };
      lu.bars.forEach(function (b) {
        var li = document.createElement("li");
        var bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = "tablee__vote-bar";
        var ligne = {
          bouton: bouton,
          nom: ajouterUnSpan(bouton, "tablee__vote-nom"),
          adresse: ajouterUnSpan(bouton, "tablee__vote-adresse"),
          places: ajouterUnSpan(bouton, "tablee__vote-places"),
          assez: ajouterUnSpan(bouton, "tablee__vote-assez"),
          pied: ajouterUnSpan(bouton, "tablee__vote-pied")
        };
        ligne.votes = ajouterUnSpan(ligne.pied, "tablee__vote-votes");
        ligne.choix = ajouterUnSpan(ligne.pied, "tablee__vote-choix");
        bouton.addEventListener("click", function () { voter(code, b.id); });
        li.appendChild(bouton);
        voteListe.appendChild(li);
        dessin.parId[b.id] = ligne;
      });
    }
    var ouvert = lu.etat === "OPEN";
    lu.bars.forEach(function (b) {
      var ligne = dessin.parId[b.id];
      var places = dirLesPlaces(b);
      fixer(ligne.nom, b.nom);
      fixer(ligne.adresse, b.adresse);
      fixer(ligne.places, places[0] || "");
      fixer(ligne.assez, places[1] || "");
      fixer(ligne.votes, dirLesVotes(b.votes));
      fixer(ligne.choix, lu.choisi === b.id ? "Ton choix" : "");
      ligne.bouton.setAttribute("aria-pressed", lu.choisi === b.id ? "true" : "false");
      if (ouvert) ligne.bouton.removeAttribute("aria-disabled"); else ligne.bouton.setAttribute("aria-disabled", "true");
    });
  }

  // ---- Lire, montrer, relire ----

  var leVote = null;        // le dernier vote lu (réduit), tant que la page est sur « vote »
  var minuteurDuVote = null;
  var envoiTour = 0;        // le tour de la page dont un bulletin est parti sans réponse (0 : aucun)

  function arreterLeVote() {
    clearTimeout(minuteurDuVote);
    minuteurDuVote = null;
    leVote = null;
  }

  function dernierChoix(code, lu) {
    // Ce que le serveur dit d’abord (la réponse à un vote) ; sinon le bar noté dans ce navigateur, s’il est encore au vote.
    var memoire = lireLaMemoire(code);
    var id = lu.choix || (memoire && memoire.choix) || "";
    return id && barDuVote(lu, id) ? id : "";
  }

  function indisponibleDuVote() {
    aller("panne", "Une tablée t’attend.", "Le vote ne s’affiche pas pour l’instant. Réessaie dans un moment, ou demande le bar à la personne qui t’invite.");
  }

  // Chaque lecture et chaque bulletin prend un numéro à son départ : la réponse d’une lecture plus ancienne que celle déjà
  // montrée n’écrit plus rien (le vote ne revient pas en arrière, un vote fini ne se rouvre pas).
  var ordreParti = 0;
  var ordreMontre = 0;

  function perimee(ordre) {
    if (ordre < ordreMontre) return true;
    ordreMontre = ordre;
    return false;
  }

  function lireLeVote(code, tour, relecture) {
    var ordre = ++ordreParti;
    demander("GET", "/tablee/" + encodeURIComponent(code) + "/vote").then(function (reponse) {
      if (tour !== tourCourant) return;
      proteger(function () {
        if (reponse.statut === 404) return inconnu();
        if (reponse.statut !== 200) {
          // Trop de demandes ou une panne passagère : le vote reste affiché, la relecture suivante réessaie. Tout autre refus
          // (le vote n’existe plus) ne laisse pas des boutons vivants : la panne.
          if (relecture && (reponse.statut === 429 || reponse.statut >= 500)) return programmerLaRelecture(code, tour);
          return indisponibleDuVote();
        }
        if (perimee(ordre)) return;
        montrerLeVote(code, tour, reponse.corps);
      });
    }, function () {
      if (tour !== tourCourant) return;
      // Une relecture qui échoue laisse le vote affiché tel qu’il était, avec son décompte à jour ; la suivante réessaie.
      if (relecture && leVote) { majDuDecompte(); programmerLaRelecture(code, tour); } else indisponibleDuVote();
    });
  }

  // Un lien qui répond 410 est une invitation finie, ou un vote fini sans table (sans place, annulé) : la page le dit alors
  // plutôt que « Le match a commencé, ou la tablée n’existe plus ».
  function chercherLaFinDuVote(code, tour) {
    demander("GET", "/tablee/" + encodeURIComponent(code) + "/vote").then(function (reponse) {
      if (tour !== tourCourant) return;
      proteger(function () {
        var lu = reponse.statut === 200 ? lireLeFormat(reponse.corps) : null;
        if (lu && lu.etat === "NO_PLACE") return aucuneTable();
        if (lu && lu.etat === "CANCELLED") return voteAnnule();
        termine();
      });
    }, function () {
      if (tour === tourCourant) termine();
    });
  }

  function aucuneTable() {
    aller("fermee", "Aucune table n’a pu être gardée.", "Aucun des bars n’avait la place pour toute la table. Demande à la personne qui t’invite où vous allez.");
  }

  function voteAnnule() {
    aller("fermee", "Le vote est annulé.", "Le vote a été arrêté. Demande à la personne qui t’invite où vous allez.");
  }

  function majDuDecompte() {
    if (!leVote) return;
    var ouvert = leVote.etat === "OPEN" && leVote.fin;
    // L’hôte peut finir le vote plus tôt (« On y va ») : l’heure est celle du plus tard.
    var reste = ouvert ? dirLeReste(leVote.fin) : "";
    fixer(voteFin, !ouvert ? "" : reste ? "Le vote se ferme au plus tard à " + heures(leVote.fin) + ", " + reste + "." : "Le vote est sur le point de se fermer.");
  }

  function programmerLaRelecture(code, tour) {
    clearTimeout(minuteurDuVote);
    minuteurDuVote = setTimeout(function () {
      if (tour !== tourCourant || !leVote) return;
      // Un onglet caché ne relit pas : il relira dès qu’il revient (ecouterLeRetour).
      if (document.hidden || envoiTour === tour) return programmerLaRelecture(code, tour);
      lireLeVote(code, tour, true);
    }, PAS_DU_VOTE_MS);
  }

  function montrerLeVote(code, tour, brut) {
    var lu = lireLeFormat(brut);
    if (!lu) return indisponibleDuVote();

    if (lu.etat === "KEPT" || lu.etat === "NO_PLACE" || lu.etat === "CANCELLED") arreterLeVote();
    if (lu.etat === "KEPT") return chercherLInvitationGardee(code, tour, lu);
    if (lu.etat === "NO_PLACE") return aucuneTable();
    if (lu.etat === "CANCELLED") return voteAnnule();
    if (lu.etat !== "OPEN" && lu.etat !== "CLOSING") return indisponibleDuVote();

    lu.choisi = dernierChoix(code, lu);
    if (lu.etat === "OPEN") {
      aller("vote", "On va où ?", "Touche le bar où tu veux aller. Tu peux changer d’avis jusqu’à la fin du vote.");
    } else {
      aller("vote", "Le vote est fini.", "Baromatch demande la table aux bars. Cette page se met à jour toute seule.");
    }
    leVote = lu;
    voteMatch.textContent = "";
    var nomMatch = document.createElement("strong");
    nomMatch.textContent = lu.nomDuMatch;
    voteMatch.appendChild(nomMatch);
    if (lu.coup) voteMatch.appendChild(document.createTextNode(quand(lu.coup) + ", coup d’envoi à " + heures(lu.coup)));
    dessinerLesBars(lu, code);
    fixer(voteTotal, dirLeTotal(lu.total));
    majDuDecompte();
    programmerLaRelecture(code, tour);
  }

  // Le vote est fini et la table gardée : le même lien répond désormais l’invitation de la tablée (le bar, l’heure, les
  // places qui restent), que la page montre comme à l’ouverture d’un lien de tablée. Si elle ne se lit pas encore, la carte du
  // bar choisi, faite du vote lui-même.
  function chercherLInvitationGardee(code, tour, lu) {
    demander("GET", "/tablee/" + encodeURIComponent(code)).then(function (reponse) {
      if (tour !== tourCourant) return;
      proteger(function () {
        if (reponse.statut === 200 && champsDeLInvitation(reponse.corps)) return afficher(reponse.corps);
        montrerLaTableGardee(lu);
      });
    }, function () {
      if (tour === tourCourant) proteger(function () { montrerLaTableGardee(lu); });
    });
  }

  function montrerLaTableGardee(lu) {
    var choisi = lu.gardee ? barDuVote(lu, lu.gardee) : null;
    if (!choisi) {
      return aller("fermee", "C’est réglé.", "La table est gardée. Demande le bar à la personne qui t’invite.");
    }
    remplirLaCarte(choisi.adresse, null, choisi.nom, lu.nomDuMatch, lu.coup);
    aller("gardee", "C’est réglé.", "La table est gardée. Voilà où vous allez.");
  }

  // ---- Voter ----

  function dire(message) {
    voteMessage.textContent = message;
  }

  function voter(code, barId) {
    var lu = leVote;
    if (!lu) return;
    if (envoiTour === tourCourant) return dire("Un instant : ton vote part.");
    if (lu.etat !== "OPEN") return dire("Le vote est fini.");
    var bar = barDuVote(lu, barId);
    if (!bar) return dire("Ce bar ne fait pas partie du vote.");
    var memoire = lireLaMemoire(code);
    if (!memoire) {
      var neuf = tirerUnJeton();
      if (!neuf) return dire("Ce navigateur ne peut pas envoyer ton vote. Ouvre le lien dans un autre, ou vote dans l’appli.");
      memoire = { jeton: neuf, choix: null };
    }
    // Noté avant l’envoi : si la réponse se perd, le même code revotera le même bulletin au lieu d’en ouvrir un second.
    ecrireLaMemoire(code, { jeton: memoire.jeton, choix: memoire.choix });
    envoiTour = tourCourant;
    envoyerLeVote(code, tourCourant, bar, memoire.jeton, false, ++ordreParti);
  }

  function envoyerLeVote(code, tour, bar, jeton, secondeFois, ordre) {
    demander("POST", "/tablee/" + encodeURIComponent(code) + "/vote", { barId: bar.id, voterToken: jeton }).then(function (reponse) {
      if (tour !== tourCourant) return;
      var raison = reponse.corps && reponse.corps.reason;
      // Le code refusé comme mal formé : un code neuf, une seule fois (un bug de la page, jamais dit à celui qui vote).
      if (reponse.statut === 400 && raison === "JETON_INVALIDE" && !secondeFois) {
        var neuf = tirerUnJeton();
        if (neuf) {
          ecrireLaMemoire(code, { jeton: neuf, choix: null });
          return envoyerLeVote(code, tour, bar, neuf, true, ordre);
        }
      }
      if (envoiTour === tour) envoiTour = 0;
      proteger(function () {
        if (reponse.statut === 200) {
          if (perimee(ordre)) return;
          var apres = lireLeFormat(reponse.corps);
          if (!apres) return dire("Ton vote est parti, mais la page ne sait pas l’afficher. Recharge-la.");
          var choisi = barDuVote(apres, apres.choix) ? apres.choix : bar.id;
          ecrireLaMemoire(code, { jeton: jeton, choix: choisi });
          montrerLeVote(code, tour, reponse.corps);
          // Si le vote vient de se finir, la page l’a déjà dit ; sinon, la confirmation.
          if (leVote && leVote.etat === "OPEN") dire("C’est noté : " + barDuVote(apres, choisi).nom + ". Tu peux changer d’avis jusqu’à la fin du vote.");
          return;
        }
        if (reponse.statut === 404) return inconnu();
        if (reponse.statut === 409 && raison === "VOTE_TERMINE") {
          dire("Le vote est fini.");
          return lireLeVote(code, tour, true);
        }
        if (reponse.statut === 409 && raison === "VOTE_COMPLET") return dire("Le vote est complet : il y a déjà autant de votes que de places à la table.");
        if (reponse.statut === 400 && raison === "REQUETE_INVALIDE") return dire("Ce bar ne fait pas partie du vote.");
        if (reponse.statut === 429) return dire("Trop de demandes. Réessaie dans une minute.");
        dire("Ton vote n’est pas parti. Réessaie dans un moment.");
      });
    }, function () {
      if (envoiTour === tour) envoiTour = 0;
      if (tour === tourCourant) dire("Ton vote n’est pas parti. Réessaie dans un moment.");
    });
  }

  // Un onglet qui revient (le téléphone se rallume, on revient de WhatsApp) relit le vote tout de suite plutôt que d’attendre.
  document.addEventListener("visibilitychange", function () {
    if (document.hidden || !leVote || envoiTour === tourCourant) return;
    clearTimeout(minuteurDuVote);
    lireLeVote(code, tourCourant, true);
  });

  var code = lireCode();
  if (!code) return inconnu();
  ouvrirLien.href = lienVersLAppli(code);
  // Sans ce script, la page montre le titre, la définition et l’appli : elle ne dit pas qu’elle cherche l’invitation.
  attendre();
  var fichierDeLaPlace = document.querySelector('script[src="/invite.js"]');
  if (fichierDeLaPlace) {
    // Déjà en échec quand ce script arrive : la page d’avant est revenue (404.html), et le code se dit tout de suite.
    if (!document.documentElement.classList.contains("est-suivi")) direLaPlace();
    fichierDeLaPlace.addEventListener("error", direLaPlace);
    setTimeout(direLaPlace, ATTENTE_DE_LA_PLACE_MS);
  }

  reessayer.addEventListener("click", function () {
    attendre();
    titre.focus();
    charger(code);
  });

  charger(code);
})();

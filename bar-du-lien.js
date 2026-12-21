/* Baromatch — la page d’un bar : https://baromatch.fr/b/‹nom›
   Chaque bar a un lien qui ne change pas : son patron le colle dans un groupe de supporters, puis l’imprime en QR sur
   son affiche. Ce lien ouvre cette page, pour un fan qui n’a peut-être pas l’appli : le bar et son adresse, ses
   prochaines soirées (le match, le jour et l’heure de Paris, les places sur l’appli telles que le serveur les donne,
   l’offre du bar), « Garder ma place dans l’appli » pour chaque soirée où une place se garde, puis où trouver l’appli.
   La place se garde dans l’appli, jamais ici : ni formulaire, ni compte, ni adresse demandée.
   GitHub Pages n’a pas de routes : toute adresse inconnue reçoit 404.html, dont le script de tête marque la page
   « est-bar » (et « jour », le thème des pages des bars) quand l’adresse commence par /b/, puis charge cette feuille et
   ce script ; depuis www ou http, il renvoie d’abord vers https://baromatch.fr, même chemin, sans rien charger. Ce
   script lit le nom du lien, demande la page publique du bar (GET /api/public/bars/‹nom›, que le serveur ne permet que
   depuis l’origine exacte https://baromatch.fr) et l’affiche. La page garde le statut 404 de 404.html : un aperçu de
   lien montre la carte générale du site, et les moteurs de recherche la laissent de côté (la page indexée d’un bar
   publié est /bar/‹nom›/, que le générateur écrit).

   Loi Evin : la règle des pages des matchs (generateur/donnees.mjs, offreDe), à l’identique. Le titre d’une offre ne
   s’affiche que si le bar l’a dite sans alcool, que le filtre du site (generateur/alcool.mjs, chargé ici tel quel) n’y
   lit ni alcool, ni ce qui pousse à boire, ni prix sur une boisson sans nom, ni caractère qu’il ne connaît pas, et que
   le titre ne parle ni de remise, ni de gratuité, ni du score (ceQueLeSiteNEcritPas, copié du générateur : les tests
   comparent les deux) ; ni « ! », ni « % ». Sinon, à sa place, « Une offre du bar dans l’appli », et, dès que le
   bar ne l’a pas dite sans alcool, la mention « L’abus d’alcool… » juste dessous, en clair. Sans le filtre (il ne se
   charge pas), aucun titre ne s’affiche. Un bar dont le nom pousse à boire (« Happy Hour Café ») n’est jamais nommé :
   les pages des matchs l’écartent, celle-ci montre ses soirées sous « Les matchs de ce bar ».

   Les places, seulement telles que la réponse les donne : un nombre (singulier à 0 et 1), « Complet sur l’appli »,
   jamais un pourcentage, jamais un nombre qu’elle ne porte pas ; « Garder ma place dans l’appli » seulement quand une
   place se garde vraiment, et le premier seul en ambre (une seule action ambre par page). Les clubs : l’insigne
   Baromatch de chacun (ses couleurs, le motif de son maillot ; une sélection, les bandes de son drapeau), dessiné par
   les modules du générateur (generateur/insignes/), jamais un écusson ni un logo ; sans eux, les noms suffisent.

   Les états (data-bar sur <html>) : attente, bar (avec ou sans soirée), inconnu (un nom qui ne peut pas en être un, ou
   que le serveur ne connaît pas), retire (un lien que Baromatch a retiré : rien du bar, ni nom, ni adresse, ni
   soirée, ni lien vers un autre bar) et panne (pas de réponse en DELAI_MS, une coupure, une limite du serveur, une
   réponse qui ne suit pas le contrat : « Réessayer »). Chaque état se dit aussi à un lecteur d’écran (#bar-lien-annonce).
   La ligne de l’appli suit marque.json, lu ici : tant que l’appli n’est pas ouverte, « L’appli arrive bientôt sur
   Google Play. », sans bouton ; si marque.json ne se lit pas, rien.
   Ni stockage, ni cookie, ni mesure : rien n’est gardé, personne n’est suivi, aucun lien ne porte d’identifiant. Le
   texte du serveur se pose avec textContent, jamais innerHTML. */

(function () {
  var racine = document.documentElement;
  if (!racine.classList.contains("est-bar") || racine.hasAttribute("data-renvoi")) return;

  // L’adresse publique de l’API, avec /api à la fin : la même que celle de tablee.js et demande.js, et le même hôte que
  // connect-src dans la politique de sécurité de 404.html (sans lui, le navigateur bloque la demande) : change-les ensemble.
  var API = "https://api-production-8ce4.up.railway.app/api";
  // Le nom d’un lien, tel que le serveur les fait : des mots de lettres latines minuscules et de chiffres, liés par un
  // seul tiret, 64 caractères au plus. Il se lit sans casse (« Le-Onze » est « le-onze »).
  var NOM = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  var NOM_MAX = 64;
  var DELAI_MS = 8000;
  // Le filtre des offres a sa propre attente : au-delà, chaque titre reste voilé.
  var DELAI_DU_FILTRE_MS = 4000;
  // Dès cette heure (de Paris), un match du jour à l’heure confirmée se dit « Ce soir » plutôt que « Aujourd’hui ».
  var HEURE_DU_SOIR = 18;
  var NBSP = " ";
  var MENTION = "L’abus d’alcool est dangereux pour la santé, à consommer avec modération.";
  // Les insignes : la taille d’une paire de la liste des matchs (30 px), sur le fond clair du jour.
  var TAILLE = 30;
  var FOND = "light";
  var ANNEAU_DU_DRAPEAU = "rgba(20,21,31,0.6)";
  var COULEUR = /^#[0-9a-fA-F]{3,8}$/;

  // ---------- Ce que le site n’écrit pas (copié de generateur/donnees.mjs et generateur/texte.mjs, à l’identique) ----------
  // generateur/donnees.mjs lit aussi le disque (node:crypto) : un navigateur ne peut pas le charger. Ses règles sont donc
  // recopiées ici, mot pour mot ; tests/page-du-bar.spec.mjs compare ce que la page montre à ce que le générateur
  // publie, titre par titre et nom par nom.

  // Les lettres que la décomposition Unicode ne sépare pas de leur accent (ø, æ, ß…).
  var LETTRES = { ø: "o", Ø: "O", æ: "ae", Æ: "AE", œ: "oe", Œ: "OE", ß: "ss", ł: "l", Ł: "L", đ: "d", Đ: "D", ı: "i" };
  function pourComparer(texte) {
    return String(texte == null ? "" : texte)
      .replace(/[øØæÆœŒßłŁđĐı]/g, function (lettre) { return LETTRES[lettre]; })
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  }
  // Les caractères de contrôle et invisibles retirés : aucun mot ne se cache derrière l’un d’eux (« happy​hour »).
  function nettoyer(texte) {
    return String(texte == null ? "" : texte)
      .replace(/[\t\n\v\f\r\u0085]+/g, " ")
      .replace(/[\p{Cc}\p{Cf}]/gu, "")
      .replace(/ {2,}/g, " ")
      .trim();
  }
  var BOISSON = /\b(?:bieres?|pintes?|demis?|verres?|shots?|shooters?|cocktails?|vins?|champagnes?|alcools?|boissons?|consos?|consommations?|aperos?|aperitifs?|spritz|mojitos?|pastis|ricard|whisky|vodka|rhum|tequila|gin|cidres?|pressions?|bouteilles?|seaux?|pichets?|mousses?|binouzes?|kirs?|punch)\b/;
  var GRATUIT = /\b(?:offert|gratuit|cadeau)|\boffr(?:ons|ez)\b|\b(?:t|vous)['’\s]+offr/;
  var REMISE = /-\s*\d+(?:[.,]\d+)?\s*(?:%|pour\s*cent\b)|\d+(?:[.,]\d+)?\s*(?:%|pour\s*cent\b)\s*(?:de\s+)?(?:remise|reduction|rabais|moins|off|sur)\b|\ba\s+\d+(?:[.,]\d+)?\s*(?:%|pour\s*cent\b)|(?:^|[\s(])-\s*\d+(?:[.,]\d+)?\s*(?:€|euros?\b)|\bmoitie prix\b|\ba moitie\b|\bdemi[\s-]*tarif\b|\breduite?s?\b|\breductions?\b|\bremises?\b|\brabais\b|\bpromos?\b|\bpromotions?\b|\bau lieu de\b|\bhalf[\s-]*price\b/;
  var POUSSE_A_BOIRE = [
    /\ba volonte\b/, /\ba gogo\b/, /\billimitee?s?\b/, /\bopen[\s-]*bars?\b/, /\b(?:\d+|deux|trois|quatre)\s*(?:pour|=)\s*(?:\d+|une?|deux|trois)\b/,
    /\bpour le prix d['’\s]*une?\b/, /\bachete\w*\s*,?\s*(?:\d+|une?|deux)\s+offert/, /\bhappy[\s-]*hours?\b/, /\btournees?\b/,
    /\b(?:a|pour) chaque but/, /\bpar but\b/,
  ];
  // Ce qu’aucune page du site ne dit, même si une offre de bar l’écrit (MOTS_INTERDITS du générateur), et le « ! » et
  // le « % » que le site n’écrit pas.
  var MOTS_INTERDITS = /happy[\s-]*hours?|tournées?|verres? offerts?|\bscores?\b/i;
  var JAMAIS = /[!%]/;

  // Ce qui pousse à boire, dans un texte sans accents ni capitales : un motif, ou la gratuité ou la remise près d’une boisson.
  function pousseABoire(texte) {
    for (var i = 0; i < POUSSE_A_BOIRE.length; i += 1) if (POUSSE_A_BOIRE[i].test(texte)) return true;
    return (GRATUIT.test(texte) || REMISE.test(texte)) && BOISSON.test(texte);
  }
  // Ce qui pousse à boire, une remise ou une gratuité (le site ne sait pas sur quoi elle porte), le score.
  function ceQueLeSiteNEcritPas(titre) {
    var texte = pourComparer(nettoyer(titre));
    return pousseABoire(texte) || GRATUIT.test(texte) || REMISE.test(texte) || /\bscores?\b/.test(texte);
  }
  // Le nom d’un bar que les pages des matchs écartent (« Happy Hour Café », « L’Open Bar »).
  function nomQuiPousseABoire(nom) {
    return pousseABoire(pourComparer(nettoyer(nom)));
  }

  // ---------- Le nom du lien ----------

  function lireLeNom() {
    var trouve = location.pathname.match(/^\/b\/([^\/]+)\/?$/);
    if (!trouve) return null;
    var brut;
    try { brut = decodeURIComponent(trouve[1]); } catch (e) { return null; }
    var nom = brut.trim().toLowerCase();
    return nom.length <= NOM_MAX && NOM.test(nom) ? nom : null;
  }

  function texte(valeur) {
    return typeof valeur === "string" ? valeur.replace(/\s+/g, " ").trim() : "";
  }

  function entier(valeur) {
    return typeof valeur === "number" && isFinite(valeur) && Math.floor(valeur) === valeur;
  }

  // ---------- La réponse, lue telle que le contrat la décrit ----------
  // Une réponse qui ne le suit pas est une panne, jamais une carte à moitié vide ni un état deviné.

  function lireLEquipe(equipe) {
    if (equipe === null || equipe === undefined) return { nom: "", slug: null, nationale: false, pays: null };
    if (typeof equipe !== "object") return null;
    return {
      nom: texte(equipe.name),
      slug: typeof equipe.slug === "string" && equipe.slug ? equipe.slug.toLowerCase() : null,
      nationale: equipe.kind === "NATIONAL",
      pays: typeof equipe.countryCode === "string" && equipe.countryCode ? equipe.countryCode.toLowerCase() : null,
    };
  }

  // L’offre : null sans offre, undefined si elle ne suit pas le contrat.
  function lireLOffre(offre) {
    if (offre === null || offre === undefined) return null;
    if (typeof offre !== "object" || typeof offre.title !== "string" || typeof offre.hasAlcohol !== "boolean") return undefined;
    var prix = offre.priceCents === undefined ? null : offre.priceCents;
    var fin = offre.until === undefined || offre.until === null ? null : typeof offre.until === "string" ? Date.parse(offre.until) : NaN;
    if (!(prix === null || entier(prix)) || (fin !== null && isNaN(fin))) return undefined;
    return { titre: offre.title, prix: prix, fin: fin, alcool: offre.hasAlcohol };
  }

  function lireLaSoiree(soiree) {
    if (!soiree || typeof soiree !== "object") return null;
    var domicile = lireLEquipe(soiree.homeTeam);
    var exterieur = lireLEquipe(soiree.awayTeam);
    var offre = lireLOffre(soiree.offer);
    var debut = typeof soiree.startAt === "string" ? Date.parse(soiree.startAt) : NaN;
    var restantes = soiree.remainingPlatformSeats;
    var match = typeof soiree.matchId === "string" ? soiree.matchId.trim() : "";
    if (!match || typeof soiree.title !== "string" || isNaN(debut) || !domicile || !exterieur || offre === undefined
      || typeof soiree.placesState !== "string" || !(restantes === null || (entier(restantes) && restantes >= 0))
      || typeof soiree.reservationsOpen !== "boolean" || typeof soiree.isSoldOut !== "boolean") return null;
    // Les deux noms quand le catalogue les connaît ; sinon le titre du match, toujours là.
    var nom = domicile.nom && exterieur.nom ? domicile.nom + " – " + exterieur.nom : texte(soiree.title);
    if (!nom) return null;
    return {
      match: match,
      nom: nom,
      debut: debut,
      // L’heure n’est sûre que confirmée ; prévue ou pas encore annoncée, elle reste « à confirmer », sans l’heure.
      confirmee: soiree.kickoffStatus === "CONFIRMED",
      places: soiree.placesState,
      restantes: restantes,
      ouvertes: soiree.reservationsOpen,
      complet: soiree.isSoldOut,
      offre: offre,
      equipes: [domicile, exterieur],
    };
  }

  function lireLaPage(corps) {
    if (!corps || typeof corps !== "object" || !corps.bar || typeof corps.bar !== "object" || !Array.isArray(corps.nights)) return null;
    var id = typeof corps.bar.id === "string" ? corps.bar.id.trim() : "";
    var nom = texte(corps.bar.name);
    if (!id || !nom || typeof corps.bar.address !== "string") return null;
    var soirees = [];
    for (var i = 0; i < corps.nights.length; i += 1) {
      var soiree = lireLaSoiree(corps.nights[i]);
      if (!soiree) return null;
      soirees.push(soiree);
    }
    return { id: id, nom: nom, adresse: texte(corps.bar.address), soirees: soirees };
  }

  // L’issue d’une réponse : un bar, un lien inconnu, un lien retiré (410 et sa raison ; un 410 sans elle se lit comme un
  // lien inconnu), ou une panne (une limite du serveur, une erreur, une route absente, une réponse hors contrat).
  function issue(statut, corps) {
    var raison = corps && typeof corps === "object" ? corps.reason : null;
    if (statut === 404 && raison === "BAR_INTROUVABLE") return { etat: "inconnu" };
    if (statut === 410) return { etat: raison === "LIEN_RETIRE" ? "retire" : "inconnu" };
    var page = statut === 200 ? lireLaPage(corps) : null;
    return page ? { etat: "bar", page: page } : { etat: "panne" };
  }

  // Une lecture : une promesse de son issue, jamais rejetée. Sans cookie ni adresse de la page (referrerPolicy). Le
  // serveur dit lui-même combien de temps la garder (une demi-minute) : pas de mode de cache ici. Au-delà de DELAI_MS
  // sans réponse, la lecture est abandonnée (la panne).
  function lire(nom) {
    return new Promise(function (resoudre) {
      if (typeof fetch !== "function") return resoudre({ etat: "panne" });
      var controle = typeof AbortController === "function" ? new AbortController() : null;
      var fini = false;
      var minuteur = setTimeout(function () {
        if (controle) controle.abort();
        finir({ etat: "panne" });
      }, DELAI_MS);
      function finir(resultat) {
        if (fini) return;
        fini = true;
        clearTimeout(minuteur);
        resoudre(resultat);
      }
      fetch(API + "/public/bars/" + encodeURIComponent(nom), {
        method: "GET",
        headers: { Accept: "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controle ? controle.signal : undefined,
      }).then(function (reponse) {
        return reponse.json().then(function (json) { return json; }, function () { return null; }).then(function (corps) {
          finir(issue(reponse.status, corps));
        });
      }).catch(function () {
        finir({ etat: "panne" });
      });
    });
  }

  // ---------- Les dates, à l’heure de Paris (comme demande.js) ----------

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

  // « Ce soir » (seulement d’une heure confirmée), « Aujourd’hui », « Demain », sinon « Jeudi 17 décembre » ; puis le
  // coup d’envoi s’il est confirmé, sinon « horaire à confirmer », jamais l’heure prévue.
  function quand(instant, confirmee, maintenant) {
    var coup = new Date(instant);
    var aujourdhui = dateAParis(new Date(maintenant));
    var jourDuMatch = dateAParis(coup);
    var leJour;
    if (memeJour(jourDuMatch, aujourdhui)) {
      leJour = confirmee && Number(heureMinute.format(coup).match(/\d+/)[0]) >= HEURE_DU_SOIR ? "Ce soir" : "Aujourd’hui";
    } else if (memeJour(jourDuMatch, lendemain(aujourdhui))) {
      leJour = "Demain";
    } else {
      leJour = jour.format(coup);
      leJour = leJour.charAt(0).toUpperCase() + leJour.slice(1);
    }
    return leJour + (confirmee ? ", coup d’envoi à " + heures(coup) : ", horaire à confirmer");
  }

  // ---------- Les places, telles que la réponse les donne ----------

  // La ligne des places d’une soirée (vide quand il n’y a rien de sûr à dire) et si une place s’y garde. Une soirée sans
  // place sur l’appli arrive aussi « complète » (aucune place en ligne) : elle se dit avant. Les places fermées comme
  // celles qui n’ouvrent que plus tard (quelques heures avant le match) se disent « pour l’instant ».
  function placesDe(soiree, maintenant) {
    if (soiree.confirmee && soiree.debut <= maintenant) return { ligne: "Le match a commencé.", garder: false };
    if (soiree.places === "NO_ONLINE_PLACES") return { ligne: "Pas de place à garder sur l’appli.", garder: false };
    if (soiree.places === "FULL" || soiree.complet) return { ligne: "Complet sur l’appli", garder: false };
    if (!soiree.ouvertes) return { ligne: "Pas de place à garder sur l’appli pour l’instant.", garder: false };
    if (soiree.places !== "AVAILABLE" && soiree.places !== "ALMOST_FULL") return { ligne: "", garder: false };
    if (soiree.restantes === null) return { ligne: "", garder: true };
    return { ligne: soiree.restantes + (soiree.restantes > 1 ? " places" : " place") + " sur l’appli", garder: soiree.restantes > 0 };
  }

  // ---------- L’offre (Loi Evin) ----------

  var filtreEnCours = null;

  // Les cinq lectures du filtre des pages des matchs (generateur/alcool.mjs), telles quelles. null s’il ne se charge pas
  // à temps : alors aucun titre ne s’affiche.
  function chargerLeFiltre() {
    if (!filtreEnCours) {
      filtreEnCours = Promise.race([
        import("/generateur/alcool.mjs").then(function (module) {
          var filtre = {
            motDAlcool: module.motDAlcool,
            incitationABoire: module.incitationABoire,
            boissonAvecUnPrix: module.boissonAvecUnPrix,
            caractereNonPermis: module.caractereNonPermis,
            prixOffert: module.prixOffert,
          };
          for (var cle in filtre) if (typeof filtre[cle] !== "function") return null;
          return filtre;
        }),
        new Promise(function (resoudre) { setTimeout(function () { resoudre(null); }, DELAI_DU_FILTRE_MS); }),
      ]).catch(function () { return null; }).then(function (filtre) {
        if (!filtre) filtreEnCours = null;
        return filtre;
      });
    }
    return filtreEnCours;
  }

  // Le titre tel que le bar l’a écrit, s’il se publie selon la règle des pages des matchs (offreDe) ; sinon null. Le texte
  // tel qu’écrit (un retour à la ligne finit une boisson) et nettoyé (un caractère invisible ne coupe pas un mot).
  function titreSur(offre, titre, filtre) {
    if (offre.alcool !== false || !filtre) return null;
    if (ceQueLeSiteNEcritPas(titre) || MOTS_INTERDITS.test(titre) || JAMAIS.test(titre)) return null;
    var trouve = filtre.incitationABoire(titre) !== null || filtre.prixOffert(offre.prix) !== null
      || filtre.motDAlcool(offre.titre) !== null || filtre.motDAlcool(titre) !== null
      || filtre.boissonAvecUnPrix(titre, offre.prix) !== null || filtre.caractereNonPermis(titre) !== null;
    return trouve ? null : titre;
  }

  // « 12 € », « 5,50 € ».
  function prix(centimes) {
    var reste = centimes % 100;
    return Math.floor(centimes / 100) + (reste ? "," + (reste < 10 ? "0" : "") + reste : "") + NBSP + "€";
  }

  function blocDeLOffre(offre, filtre, maintenant) {
    if (!offre) return null;
    var titre = nettoyer(offre.titre).normalize("NFC");
    if (!titre || (offre.fin !== null && offre.fin <= maintenant)) return null;
    var bloc = creer("div", "bar-lien__offre");
    var ligne = creer("p", "bar-lien__offre-texte");
    var sur = titreSur(offre, titre, filtre);
    if (sur) {
      ligne.appendChild(creer("span", "bar-lien__offre-etiquette", null, "L’offre du bar"));
      var suite = [sur];
      if (offre.prix !== null && offre.prix > 0) suite.push(prix(offre.prix));
      if (offre.fin !== null) suite.push("jusqu’à " + heures(new Date(offre.fin)));
      ligne.appendChild(document.createTextNode(" " + suite.join(" · ")));
    } else {
      ligne.textContent = "Une offre du bar dans l’appli";
    }
    bloc.appendChild(ligne);
    // La mention, juste sous l’offre, dès que le bar ne l’a pas dite sans alcool.
    if (offre.alcool !== false) bloc.appendChild(creer("p", "bar-lien__mention", null, MENTION));
    return bloc;
  }

  // ---------- Les insignes ----------

  var insignesEnCours = null;
  var dessins = 0;

  function chargerLesInsignes() {
    if (!insignesEnCours) {
      insignesEnCours = Promise.all([
        import("/generateur/insignes/badge.mjs"),
        import("/generateur/insignes/specs.mjs"),
        import("/generateur/insignes/svg.mjs"),
        fetch("/generateur/insignes/drapeaux.json", { credentials: "same-origin" }).then(function (reponse) { return reponse.ok ? reponse.json() : {}; }),
      ]).then(function (modules) {
        return { badge: modules[0], fiches: modules[1], svg: modules[2], drapeaux: modules[3] && typeof modules[3] === "object" ? modules[3] : {} };
      }).catch(function () {
        insignesEnCours = null;
        return null;
      });
    }
    return insignesEnCours;
  }

  // Les bandes du drapeau d’une sélection (par son code de pays, ou son nom « nt-‹pays› »), ou null.
  function drapeauDe(equipe, drapeaux) {
    var duNom = /^nt-([a-z]{2}(?:-[a-z]{3})?)$/.exec(equipe.slug || "");
    if (!equipe.nationale && !duNom) return null;
    var pays = equipe.pays || (duNom ? duNom[1] : null);
    if (!pays || !Object.prototype.hasOwnProperty.call(drapeaux, pays)) return null;
    var drapeau = drapeaux[pays];
    if (!drapeau || !Array.isArray(drapeau.bands) || !drapeau.bands.length || (drapeau.direction !== "vertical" && drapeau.direction !== "horizontal")) return null;
    for (var i = 0; i < drapeau.bands.length; i += 1) if (typeof drapeau.bands[i] !== "string" || !COULEUR.test(drapeau.bands[i])) return null;
    return drapeau;
  }

  function arrondi(valeur) {
    return Number(valeur.toFixed(3));
  }

  // Le drapeau, comme les pages des matchs le dessinent (generateur/insigne.mjs) : des bandes égales découpées dans un
  // disque, chacune débordant de 0,5 sous la suivante, puis l’anneau d’encre du fond clair.
  function dessinDuDrapeau(drapeau, decoupe) {
    var centre = TAILLE / 2;
    var pas = TAILLE / drapeau.bands.length;
    var bandes = drapeau.bands.map(function (couleur, i) {
      var debut = arrondi(pas * i);
      var largeur = arrondi(pas + (i === drapeau.bands.length - 1 ? 0 : 0.5));
      return drapeau.direction === "vertical"
        ? '<rect x="' + debut + '" y="0" width="' + largeur + '" height="' + TAILLE + '" fill="' + couleur + '"/>'
        : '<rect x="0" y="' + debut + '" width="' + TAILLE + '" height="' + largeur + '" fill="' + couleur + '"/>';
    }).join("");
    return '<defs><clipPath id="' + decoupe + '"><circle cx="' + centre + '" cy="' + centre + '" r="' + centre + '"/></clipPath></defs>'
      + '<g clip-path="url(#' + decoupe + ')">' + bandes + "</g>"
      + '<circle cx="' + centre + '" cy="' + centre + '" r="' + (centre - 0.5) + '" stroke="' + ANNEAU_DU_DRAPEAU + '" stroke-width="1" fill="none"/>';
  }

  // Ce que l’appli dessine d’un arbre d’insigne : tout, sauf la racine et les titres (le nom est écrit à côté).
  function dessine(noeud) {
    return noeud.tag !== "svg" && noeud.tag !== "title";
  }

  function sansTitres(noeud) {
    return { tag: noeud.tag, attrs: noeud.attrs, text: noeud.text, children: noeud.children ? noeud.children.filter(dessine).map(sansTitres) : undefined };
  }

  // Un insigne : un <svg> sans texte ni image, décoratif. Chaque dessin a ses propres identifiants (découpes, dégradés) :
  // un même club deux fois dans la page ne partage rien. null si le dessin ne se lit pas.
  function insigne(equipe, outils) {
    dessins += 1;
    var drapeau = drapeauDe(equipe, outils.drapeaux);
    var boite = drapeau ? "0 0 " + TAILLE + " " + TAILLE : "0 0 200 200";
    var corps;
    if (drapeau) {
      corps = dessinDuDrapeau(drapeau, "bl" + dessins + "-drapeau");
    } else {
      var fiche = outils.fiches.badgeSpecFor(equipe.slug) || outils.fiches.fallbackBadgeSpec(equipe.nom || null);
      var prefixe = ("bl" + dessins + "-ib-f-" + fiche.slug + "-" + outils.badge.badgeTier(TAILLE) + "-s" + FOND.charAt(0) + "0").replace(/[^a-zA-Z0-9_-]/g, "");
      var arbre = outils.badge.badgeTree(fiche, { size: TAILLE, variant: "standard", surface: FOND, season: null, stamps: 0, idPrefix: prefixe });
      corps = (arbre.children || []).filter(dessine).map(sansTitres).map(outils.svg.svgString).join("");
    }
    var source = '<svg xmlns="http://www.w3.org/2000/svg" class="insigne" width="' + TAILLE + '" height="' + TAILLE + '" viewBox="' + boite + '" aria-hidden="true" focusable="false">' + corps + "</svg>";
    var lu = new DOMParser().parseFromString(source, "image/svg+xml");
    if (!lu.documentElement || lu.documentElement.nodeName !== "svg" || lu.getElementsByTagName("parsererror").length) return null;
    return document.importNode(lu.documentElement, true);
  }

  function poserLesInsignes(paires, tour) {
    chargerLesInsignes().then(function (outils) {
      if (!outils || tour !== tourCourant) return;
      paires.forEach(function (paire) {
        try {
          var a = insigne(paire.equipes[0], outils);
          var b = insigne(paire.equipes[1], outils);
          if (!a || !b) return;
          paire.place.appendChild(a);
          paire.place.appendChild(b);
        } catch (erreur) {
          // Un insigne qui ne se dessine pas laisse la place vide : le nom du match reste.
        }
      });
    });
  }

  // ---------- L’appli et ses stores (marque.json) ----------

  // Les stores ouverts, dans l’ordre des pages des matchs (Android, puis iPhone) : [texte, adresse]. Aucun tant que
  // l’appli n’est pas ouverte ; null si marque.json ne se lit pas (la page n’en dit alors rien).
  function lireLesStores() {
    if (typeof fetch !== "function") return Promise.resolve(null);
    return fetch("/marque.json", { credentials: "same-origin" }).then(function (reponse) {
      return reponse.ok ? reponse.json() : null;
    }).then(function (marque) {
      var appli = marque && typeof marque === "object" ? marque.appli : null;
      if (!appli || typeof appli !== "object") return null;
      if (appli.ouverte !== true) return [];
      return [["Sur Google Play", appli.android], ["Sur l’App Store", appli.iphone]].filter(function (store) {
        return typeof store[1] === "string" && /^https:\/\/[^\s"]+$/.test(store[1]);
      });
    }).catch(function () { return null; });
  }

  // ---------- La page ----------

  function creer(balise, classe, attributs, contenu) {
    var element = document.createElement(balise);
    if (classe) element.className = classe;
    for (var nom in attributs || {}) {
      if (nom === "hidden") element.hidden = attributs[nom];
      else element.setAttribute(nom, attributs[nom]);
    }
    if (contenu) element.textContent = contenu;
    return element;
  }

  var el = null;
  var tourCourant = 0;

  // Les blocs que la page n’a pas dans 404.html : l’adresse sous le titre, « Réessayer » sous la phrase d’état, les
  // soirées, l’appli, et la phrase que le lecteur d’écran entend à chaque état (role=status, cachée à l’écran).
  function construire(bloc) {
    var titre = document.getElementById("bar-lien-titre");
    var etat = document.getElementById("bar-lien-etat");
    var adresse = creer("p", "bar-lien__adresse", { id: "bar-lien-adresse", hidden: true });
    titre.parentNode.insertBefore(adresse, titre.nextSibling);
    var reessayer = creer("button", "bar-lien__reessayer", { id: "bar-lien-reessayer", type: "button", hidden: true }, "Réessayer");
    var soirees = creer("section", "bar-lien__soirees", { id: "bar-lien-soirees", "aria-labelledby": "bar-lien-soirees-titre", hidden: true });
    soirees.appendChild(creer("h2", null, { id: "bar-lien-soirees-titre" }, "Ses prochaines soirées"));
    var liste = creer("ul", "bar-lien__liste", { id: "bar-lien-liste" });
    var vide = creer("p", "bar-lien__vide", { id: "bar-lien-vide", hidden: true }, "Aucune soirée annoncée pour l’instant.");
    soirees.appendChild(liste);
    soirees.appendChild(vide);
    var appli = creer("div", "bar-lien__appli", { id: "bar-lien-appli", hidden: true });
    var annonce = creer("p", "visuellement-cache", { id: "bar-lien-annonce", role: "status" });
    // « Réessayer » sous la phrase d’état, sur la table ; les soirées et l’appli sur la feuille.
    var feuille = creer("div", "feuille feuille--double bar-lien__feuille");
    feuille.appendChild(soirees);
    feuille.appendChild(appli);
    etat.parentNode.appendChild(reessayer);
    bloc.appendChild(feuille);
    bloc.appendChild(annonce);
    return { titre: titre, etat: etat, adresse: adresse, reessayer: reessayer, soirees: soirees, liste: liste, vide: vide, appli: appli, annonce: annonce };
  }

  // Le titre s’imprime sur le sous-bock (bar-du-lien.css) : quatre tailles, selon sa longueur et son plus long mot.
  function tailleSurLeCarton(titre) {
    var mot = Math.max.apply(null, titre.split(/[\s-]+/).map(function (m) { return m.length; }));
    var bornes = [[18, 9], [30, 11], [52, 15]];
    for (var i = 0; i < bornes.length; i++) if (titre.length <= bornes[i][0] && mot <= bornes[i][1]) return String(i + 1);
    return "4";
  }

  // Ce que chaque état montre, et ce qu’il dit au lecteur d’écran. Le titre de l’onglet dit la même chose que celui de la
  // page, sans son point (WCAG 2.4.2). En attente, rien sous le titre : ce qui arrive ensuite ne déplace rien.
  function aller(nom, titre, phrase, onglet, annonce) {
    racine.setAttribute("data-bar", nom);
    el.titre.textContent = titre;
    el.titre.setAttribute("data-taille", tailleSurLeCarton(titre));
    document.title = onglet + " — Baromatch";
    el.etat.textContent = phrase || "";
    el.reessayer.hidden = nom !== "panne";
    el.adresse.hidden = nom !== "bar" || !el.adresse.textContent;
    el.soirees.hidden = nom !== "bar";
    el.appli.hidden = nom === "attente" || !el.appli.firstChild;
    el.annonce.textContent = annonce;
  }

  function attendre() {
    aller("attente", "On ouvre la page du bar…", "", "La page du bar", "On ouvre la page du bar…");
  }

  function inconnu() {
    aller("inconnu", "Ce lien ne mène à aucun bar.", "Il est peut-être incomplet ou mal recopié.", "Ce lien ne mène à aucun bar",
      "Ce lien ne mène à aucun bar. Il est peut-être incomplet ou mal recopié.");
  }

  function retire() {
    el.adresse.textContent = "";
    el.liste.textContent = "";
    aller("retire", "Ce lien n’existe plus.", "", "Ce lien n’existe plus", "Ce lien n’existe plus.");
  }

  function panne() {
    aller("panne", "Impossible de lire la page du bar.", "Réessaie dans un moment.", "Impossible de lire la page du bar",
      "Impossible de lire la page du bar. Réessaie dans un moment.");
  }

  function carteDeLaSoiree(soiree, idDuBar, filtre, maintenant, ambre) {
    var carte = creer("li", "bar-lien__soiree");
    var nom = creer("h3", "bar-lien__match");
    var place = creer("span", "bar-lien__insignes", { "aria-hidden": "true" });
    nom.appendChild(place);
    nom.appendChild(document.createTextNode(soiree.nom));
    carte.appendChild(nom);
    carte.appendChild(creer("p", "bar-lien__quand", null, quand(soiree.debut, soiree.confirmee, maintenant)));
    var places = placesDe(soiree, maintenant);
    if (places.ligne) carte.appendChild(creer("p", "bar-lien__places", null, places.ligne));
    var offre = blocDeLOffre(soiree.offre, filtre, maintenant);
    if (offre) carte.appendChild(offre);
    if (places.garder) {
      // Le schéma de l’appli ouvre ce bar sur ce match ; les deux identifiants viennent de la réponse, rien d’autre.
      var lien = creer("a", "bar-lien__garder " + (ambre ? "capsule" : "bar-lien__garder--verre"), {
        href: "baromatch://bar-detail/" + encodeURIComponent(idDuBar) + "/" + encodeURIComponent(soiree.match),
        "aria-label": "Garder ma place dans l’appli pour " + soiree.nom,
      }, "Garder ma place dans l’appli");
      carte.appendChild(lien);
    }
    return { carte: carte, garder: places.garder, paire: { place: place, equipes: soiree.equipes } };
  }

  function afficherLeBar(page, filtre, tour) {
    var maintenant = Date.now();
    // Un nom que les pages des matchs écartent (il pousse à boire) n’est écrit nulle part.
    var titre = nomQuiPousseABoire(page.nom) ? "Les matchs de ce bar" : page.nom;
    el.adresse.textContent = page.adresse;
    el.liste.textContent = "";
    var ambre = true;
    var paires = [];
    page.soirees.forEach(function (soiree) {
      var lue = carteDeLaSoiree(soiree, page.id, filtre, maintenant, ambre);
      if (lue.garder) ambre = false;
      el.liste.appendChild(lue.carte);
      paires.push(lue.paire);
    });
    el.liste.hidden = !page.soirees.length;
    el.vide.hidden = page.soirees.length > 0;
    var nombre = page.soirees.length;
    aller("bar", titre, "", titre, titre + ". " + (nombre
      ? nombre + (nombre > 1 ? " soirées annoncées." : " soirée annoncée.")
      : "Aucune soirée annoncée pour l’instant."));
    if (paires.length) poserLesInsignes(paires, tour);
  }

  function afficherLesStores(stores) {
    el.appli.textContent = "";
    if (stores && !stores.length) {
      el.appli.appendChild(creer("p", "bar-lien__bientot", null, "L’appli arrive bientôt sur Google Play."));
    } else if (stores) {
      el.appli.appendChild(creer("p", null, null, "Pas encore l’appli" + NBSP + "?"));
      var liens = creer("div", "bar-lien__stores");
      stores.forEach(function (store) {
        liens.appendChild(creer("a", "bar-lien__store", { href: store[1], rel: "noreferrer" }, store[0]));
      });
      el.appli.appendChild(liens);
    }
    el.appli.hidden = racine.getAttribute("data-bar") === "attente" || !el.appli.firstChild;
  }

  // Une lecture à la fois : chacune (au départ, après « Réessayer ») a son numéro, et la réponse d’une lecture dépassée
  // n’écrit plus rien. Une page dont une offre est dite sans alcool attend le filtre avant de s’afficher : rien ne bouge
  // ensuite.
  function charger(lecture) {
    var tour = ++tourCourant;
    attendre();
    lecture.then(function (resultat) {
      if (tour !== tourCourant) return null;
      if (resultat.etat === "inconnu") return inconnu();
      if (resultat.etat === "retire") return retire();
      if (resultat.etat !== "bar") return panne();
      var aLire = resultat.page.soirees.some(function (soiree) { return soiree.offre && soiree.offre.alcool === false; });
      return (aLire ? chargerLeFiltre() : Promise.resolve(null)).then(function (filtre) {
        if (tour === tourCourant) afficherLeBar(resultat.page, filtre, tour);
      });
    }).catch(function () {
      if (tour === tourCourant) panne();
    });
  }

  // Les deux lectures partent tout de suite, avant même la fin de la page : celle du bar et marque.json.
  var nom = lireLeNom();
  var premiere = nom ? lire(nom) : null;
  var stores = lireLesStores();

  function demarrer() {
    var bloc = document.getElementById("bar-lien");
    if (!bloc || !document.getElementById("bar-lien-titre") || !document.getElementById("bar-lien-etat")) return;
    // bar-du-lien.css montre le bloc et cache la page introuvable ; sans elle, le script le fait aussi.
    bloc.hidden = false;
    var perdu = document.querySelector(".perdu__introuvable");
    if (perdu) perdu.hidden = true;
    el = construire(bloc);
    stores.then(afficherLesStores);
    if (!nom) return inconnu();
    el.reessayer.addEventListener("click", function () {
      charger(lire(nom));
      el.titre.focus();
    });
    charger(premiere);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();

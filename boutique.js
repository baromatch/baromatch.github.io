/* Baromatch — la boutique.

   Aujourd’hui : mode « sélection ». Rien n’est vendu, payé ni réservé. Le fan choisit ses pièces, laisse son adresse,
   et sa sélection part par Formspree (le même formulaire que la liste d’attente) vers contact@baromatch.fr ; on lui
   écrit à l’ouverture. Après l’envoi, l’adresse est rappelée ; « Corriger l’adresse » remet la sélection et l’adresse
   dans le formulaire, et le nouvel envoi porte l’adresse qu’il remplace (champ « remplace »). Ce champ informe
   seulement le propriétaire : rien n’est remplacé ni effacé sur sa seule foi (n’importe qui peut l’écrire en envoyant
   au formulaire), une suppression passe par contact@baromatch.fr.
   Chaque échec d’envoi (pas de réponse en 10 s, coupure, refus) offre d’envoyer la sélection par mail, et écrit
   l’adresse contact@baromatch.fr en toutes lettres ; seul un refus de Formspree qui nomme l’adresse dit de la vérifier
   (même règle que la liste d’attente, main.js).

   Pour vendre plus tard, sans toucher au reste : renseigne `lienAchat` sur un produit (un lien de paiement Stripe,
   une page produit d'une boutique en impression à la demande…). Son bouton devient « Acheter » et ouvre ce lien.
   Les prix ci-dessous sont indicatifs : ils sont affichés comme tels tant que `lienAchat` est vide. */

(function () {
  "use strict";

  var CONFIG = {
    formulaire: "https://formspree.io/f/mqpeedoj",
    contact: "contact@baromatch.fr",
    quantiteMax: 5,
    piecesMax: 20,
    cleStockage: "baromatch-boutique-v1"
  };

  // Les deux limites d’une sélection, dites sous la pièce et dans la fenêtre de la sélection.
  var LIMITES = {
    piece: CONFIG.quantiteMax + " exemplaires au plus pour une même pièce.",
    selection: "Ta sélection est pleine (" + CONFIG.piecesMax + " pièces au plus)."
  };

  // tissu : la teinte de la pastille ; les couleurs de la maquette sont dans boutique.css (.maquette--nuit, .maquette--creme…).
  var COULEURS = {
    nuit: { nom: "Nuit", tissu: "#161925" },
    creme: { nom: "Crème", tissu: "#EFE6D6" },
    naturel: { nom: "Naturel", tissu: "#E8DCC3" },
    nuitAmbre: { nom: "Nuit et ambre", tissu: "#161925" }
  };

  var TAILLES = ["XS", "S", "M", "L", "XL", "XXL"];

  // Le nom, le type, le prix et le texte de chaque pièce sont aussi écrits dans le <noscript> de boutique.html,
  // pour qui lit la page sans JavaScript : change les deux ensemble (tests/seo.spec.mjs les compare).
  // photos : la photo de la maquette dans chaque couleur, sans son extension (« .avif » et « .webp », 900 × 900, fond
  // transparent, ombre comprise). Une ligne par pièce, par exemple { nuit: "/img/boutique/pieces-tshirt-nuit", creme:
  // "/img/boutique/pieces-tshirt-creme" } ; null : le dessin.
  var PRODUITS = [
    {
      id: "tshirt-le-verre",
      nom: "Le T-shirt",
      type: "T-shirt en coton bio",
      prix: 29,
      texte: "Coton épais, coupe droite. Le logo de Baromatch sur le cœur, rien d’autre.",
      couleurs: ["nuit", "creme"],
      tailles: TAILLES,
      dessin: "tshirt",
      photos: null,
      lienAchat: null
    },
    {
      id: "sweat-coup-d-envoi",
      nom: "Coup d’envoi",
      type: "Sweat à capuche",
      prix: 59,
      texte: "Molleton doux pour les fins de match en terrasse. Le logo et «\u00a0Coup d’envoi\u00a0» sur la poitrine.",
      couleurs: ["nuit", "creme"],
      tailles: TAILLES,
      dessin: "sweat",
      photos: null,
      lienAchat: null
    },
    {
      id: "casquette",
      nom: "La casquette",
      type: "Casquette brodée",
      prix: 25,
      texte: "Six pans, visière courbée, réglable à l’arrière. Le logo brodé devant.",
      couleurs: ["nuit", "creme"],
      tailles: null,
      dessin: "casquette",
      photos: null,
      lienAchat: null
    },
    {
      id: "echarpe",
      nom: "L’écharpe",
      type: "Écharpe tricotée",
      prix: 25,
      texte: "Aux couleurs de la nuit et de l’ambre. Aucun club dessus\u00a0: elle va à tous les matchs.",
      couleurs: ["nuitAmbre"],
      tailles: null,
      dessin: "echarpe",
      photos: null,
      lienAchat: null
    },
    {
      id: "tote-ce-soir",
      nom: "Ce soir",
      type: "Tote bag",
      prix: 19,
      texte: "Toile de coton épaisse, assez grande pour le maillot et l’écharpe.",
      couleurs: ["naturel"],
      tailles: null,
      dessin: "tote",
      photos: null,
      lienAchat: null
    },
    {
      id: "sous-bocks",
      nom: "Les sous-bocks",
      type: "Lot de 6",
      prix: 12,
      texte: "Le sous-bock de l’appli, en vrai\u00a0: carton épais, six numéros différents.",
      couleurs: null,
      tailles: null,
      dessin: "sousbocks",
      photos: null,
      lienAchat: null
    }
  ];

  // ---------- Les maquettes ----------

  // Le cadre de chaque dessin (viewBox). Les dessins eux-mêmes, des cartons découpés, sont dans boutique.html (« dessins:debut ») :
  // la collection sans JavaScript montre les mêmes.
  var DESSINS = {
    tshirt: "24 76 592 520",
    sweat: "18 18 604 612",
    casquette: "56 88 528 400",
    echarpe: "0 0 760 200",
    tote: "60 24 520 600"
  };

  // La maquette d’une pièce : la photo du carton, si la pièce en a une dans cette couleur (photos), sinon le dessin
  // (sansPhoto : la photo ne s’est pas chargée).
  function maquette(produit, cleCouleur, sansPhoto) {
    var nom = COULEURS[cleCouleur] ? cleCouleur : "nuit";
    var titre = echapper(produit.nom + " (" + produit.type + ")" +
      (produit.couleurs && produit.couleurs.length > 1 ? ", coloris " + COULEURS[nom].nom : ""));
    var photo = !sansPhoto && produit.photos && produit.photos[nom];
    if (photo) {
      return '<picture><source srcset="' + photo + '.avif" type="image/avif"><img class="maquette" src="' + photo +
        '.webp" width="900" height="900" loading="lazy" decoding="async" alt="' + titre + '"></picture>';
    }
    if (produit.dessin === "sousbocks") return pile(titre);
    return '<svg class="maquette maquette--' + nom + '" viewBox="' + DESSINS[produit.dessin] + '" role="img" aria-label="' + titre + '">' +
      '<use href="#m-' + produit.dessin + '"/></svg>';
  }

  // Le lot de six : six sous-bocks de carton, chacun son numéro, imprimés de nuit une fois sur deux (boutique.css). La photo du
  // carton attend l’approche (loading="lazy") : la pile ferme la page, elle ne pèse rien à l’ouverture.
  function pile(titre) {
    var html = '<span class="pile" role="img" aria-label="' + titre + '">';
    for (var i = 1; i <= 6; i++) {
      html += '<span class="galet"><picture><source srcset="/img/carton/carton.avif" type="image/avif"><img src="/img/carton/carton.webp" width="640" height="640" ' +
        'loading="lazy" decoding="async" alt=""></picture><svg class="encre" viewBox="0 0 200 200" aria-hidden="true"><use href="#m-sb"/><text x="100" y="134" text-anchor="middle">' + i + "</text></svg></span>";
    }
    return html + "</span>";
  }

  // ---------- Outils ----------

  var euros = (function () {
    try {
      var f = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
      return function (n) { return f.format(n); };
    } catch (e) {
      return function (n) { return n + " €"; };
    }
  })();

  function echapper(texte) {
    return String(texte).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function produitPar(id) {
    for (var i = 0; i < PRODUITS.length; i++) if (PRODUITS[i].id === id) return PRODUITS[i];
    return null;
  }

  function pieces(n) { return n + (n > 1 ? " pièces" : " pièce"); }

  // ---------- La sélection, gardée sur l’appareil ----------

  var panier = lire();

  function lire() {
    try {
      var brut = window.localStorage.getItem(CONFIG.cleStockage);
      var liste = brut ? JSON.parse(brut) : [];
      return Array.isArray(liste) ? liste.filter(function (l) { return produitPar(l.id) && l.quantite > 0; }) : [];
    } catch (e) {
      return [];
    }
  }

  function garder() {
    try { window.localStorage.setItem(CONFIG.cleStockage, JSON.stringify(panier)); } catch (e) { /* stockage indisponible : la sélection reste en mémoire */ }
  }

  function totalPieces() { return panier.reduce(function (s, l) { return s + l.quantite; }, 0); }
  function totalEuros() { return panier.reduce(function (s, l) { return s + l.quantite * produitPar(l.id).prix; }, 0); }

  function detailLigne(l) {
    var p = produitPar(l.id);
    var morceaux = [];
    if (l.couleur && p.couleurs && p.couleurs.length > 1) morceaux.push(COULEURS[l.couleur].nom);
    if (l.taille) morceaux.push("taille " + l.taille);
    return morceaux.join(", ");
  }

  // ---------- La vitrine ----------

  var grille = document.getElementById("boutique-grille");
  if (!grille) return;

  function choix(produit, nom, legende, options, rendu) {
    var html = '<fieldset class="boutique-choix"><legend>' + legende + '</legend><div class="boutique-choix__options">';
    options.forEach(function (valeur, i) {
      var idChamp = produit.id + "-" + nom + "-" + i;
      html += '<label class="boutique-puce" for="' + idChamp + '"><input type="radio" id="' + idChamp + '" name="' + produit.id + "-" + nom +
        '" value="' + echapper(valeur) + '"' + (nom === "couleur" && i === 0 ? " checked" : "") + "><span>" + rendu(valeur) + "</span></label>";
    });
    return html + "</div></fieldset>";
  }

  PRODUITS.forEach(function (p) {
    var article = document.createElement("article");
    article.className = "boutique-produit boutique-produit--" + p.dessin;
    article.setAttribute("aria-labelledby", "nom-" + p.id);
    var premiere = p.couleurs ? p.couleurs[0] : null;
    var html = '<div class="boutique-produit__vitrine" data-vitrine>' + maquette(p, premiere) + "</div>" +
      '<div class="boutique-produit__corps">' +
      '<p class="boutique-produit__type">' + echapper(p.type) + "</p>" +
      '<h3 class="boutique-produit__nom" id="nom-' + p.id + '">' + echapper(p.nom) + "</h3>" +
      '<p class="boutique-produit__texte">' + echapper(p.texte) + "</p>" +
      '<p class="boutique-produit__prix">' + euros(p.prix) + (p.lienAchat ? "" : " <span>prix indicatif</span>") + "</p>";
    if (p.couleurs && p.couleurs.length > 1) {
      html += choix(p, "couleur", "Couleur", p.couleurs, function (cle) {
        return '<i class="boutique-pastille" data-tissu="' + cle + '" aria-hidden="true"></i>' + COULEURS[cle].nom;
      });
    }
    if (p.tailles) {
      html += choix(p, "taille", "Taille", p.tailles, function (t) { return t; });
    }
    html += p.lienAchat
      ? '<a class="boutique-produit__ajouter" href="' + echapper(p.lienAchat) + '" rel="noopener">Acheter</a>'
      : '<button class="boutique-produit__ajouter" type="button" data-ajouter>Ajouter à ma sélection</button>';
    html += '<p class="boutique-produit__retour" id="retour-' + p.id + '" role="status" aria-live="polite"></p></div>';
    article.innerHTML = html;
    // La couleur de chaque pastille est posée ici, par le style de l’élément : la politique de sécurité de
    // boutique.html refuse tout attribut style= écrit dans du HTML.
    Array.prototype.forEach.call(article.querySelectorAll("[data-tissu]"), function (pastille) {
      pastille.style.background = COULEURS[pastille.getAttribute("data-tissu")].tissu;
    });
    grille.appendChild(article);

    var vitrine = article.querySelector("[data-vitrine]");
    var enVue = premiere;
    vitrine.addEventListener("error", function (event) {
      if (event.target.classList.contains("maquette")) vitrine.innerHTML = maquette(p, enVue, true);
    }, true);
    var retour = article.querySelector(".boutique-produit__retour");
    var tailles = article.querySelectorAll('input[name="' + p.id + '-taille"]');

    // Le message sous la pièce. Tant que « Choisis d’abord ta taille. » se voit, chaque bouton de taille le donne pour
    // description (aria-describedby, WCAG 3.3.1) : revenir sur la taille dit pourquoi ; le lien part avec le message.
    function dire(message, erreur, surLaTaille) {
      retour.textContent = message;
      retour.className = "boutique-produit__retour" + (erreur ? " boutique-produit__retour--erreur" : "");
      Array.prototype.forEach.call(tailles, function (champ) {
        if (surLaTaille) champ.setAttribute("aria-describedby", retour.id);
        else champ.removeAttribute("aria-describedby");
      });
    }

    article.addEventListener("change", function (event) {
      if (event.target.name === p.id + "-couleur") {
        enVue = event.target.value;
        vitrine.classList.add("boutique-produit__vitrine--retournee");
        vitrine.innerHTML = maquette(p, enVue);
      }
      if (event.target.name === p.id + "-taille") dire("", false, false);
    });

    var bouton = article.querySelector("[data-ajouter]");
    if (!bouton) return;
    bouton.addEventListener("click", function () {
      var couleur = p.couleurs ? (article.querySelector('input[name="' + p.id + '-couleur"]:checked') || {}).value || p.couleurs[0] : null;
      var taille = null;
      if (p.tailles) {
        var coche = article.querySelector('input[name="' + p.id + '-taille"]:checked');
        if (!coche) {
          dire("Choisis d’abord ta taille.", true, true);
          tailles[0].focus();
          return;
        }
        taille = coche.value;
      }
      if (totalPieces() >= CONFIG.piecesMax) {
        dire(LIMITES.selection, true, false);
        return;
      }
      var ligne = panier.filter(function (l) { return l.id === p.id && l.couleur === couleur && l.taille === taille; })[0];
      if (ligne) {
        if (ligne.quantite >= CONFIG.quantiteMax) {
          dire(LIMITES.piece, true, false);
          return;
        }
        ligne.quantite += 1;
      } else {
        panier.push({ id: p.id, couleur: couleur, taille: taille, quantite: 1 });
      }
      garder();
      majBarre();
      var detail = detailLigne({ id: p.id, couleur: couleur, taille: taille });
      dire("Ajouté à ta sélection" + (detail ? " (" + detail + ")" : "") + ".", false, false);
    });
  });

  // ---------- La barre et le panneau ----------

  var barre = document.getElementById("boutique-barre");
  var barreTexte = document.getElementById("barre-texte");
  var dialogue = document.getElementById("panier");
  var titrePanier = document.getElementById("panier-titre");
  var liste = document.getElementById("panier-liste");
  var total = document.getElementById("panier-total");
  var annonce = document.getElementById("panier-annonce");
  var formulaire = document.getElementById("panier-form");
  var vue = document.getElementById("panier-vue");
  var merci = document.getElementById("panier-merci");
  var retourForm = document.getElementById("panier-retour");
  var envoyer = formulaire.querySelector('button[type="submit"]');
  var texteEnvoyer = envoyer.textContent;
  var mail = formulaire.querySelector('input[type="email"]');
  var prenom = formulaire.querySelector('input[name="prenom"]');
  var accord = formulaire.querySelector('input[name="accord"]');
  var merciAdresse = document.getElementById("panier-merci-adresse");
  var corriger = document.getElementById("panier-corriger");
  // Au-delà, un envoi sans réponse est une panne : le bouton revient et la sélection peut partir par mail.
  var DELAI_MS = 10000;
  // Une adresse complète, même règle que la liste d’attente (main.js) : un « @ », puis un domaine avec un point suivi
  // d’au moins deux caractères qui ne sont ni un point, ni une espace, ni un « @ » (« paul@gmail » ne passe pas).
  var ADRESSE_COMPLETE = /^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/;
  var TEXTES = {
    vide: "Ajoute au moins une pièce.",
    forme: "Vérifie ton adresse mail\u00a0: elle doit ressembler à prenom@exemple.fr.",
    incomplete: "Il manque la fin de ton adresse, par exemple .fr ou .com.",
    refusee: "Cette adresse ne semble pas valide. Vérifie-la\u00a0: elle doit ressembler à prenom@exemple.fr. Si elle est juste, ",
    refuseeLien: "envoie ta sélection par mail",
    panne: "Ta sélection n’est pas partie. Réessaie dans un instant, ou ",
    panneLien: "envoie-la par mail",
    accord: "Coche la case pour qu’on puisse t’écrire à l’ouverture."
  };
  // Le dernier envoi réussi (sélection, adresse, prénom), pour « Corriger l’adresse ».
  var dernierEnvoi = null;
  var remplace = "";
  var envoiEnCours = false;

  function majBarre() {
    var n = totalPieces();
    barre.hidden = n === 0;
    document.body.classList.toggle("avec-barre", n > 0);
    barreTexte.textContent = pieces(n) + " · " + euros(totalEuros()) + " (indicatif)";
  }

  function majPanier() {
    liste.innerHTML = "";
    panier.forEach(function (l, i) {
      var p = produitPar(l.id);
      var li = document.createElement("li");
      li.className = "panier__ligne";
      var detail = detailLigne(l);
      li.innerHTML = '<span class="panier__vignette" aria-hidden="true">' + maquette(p, l.couleur) + "</span>" +
        '<div><p class="panier__nom">' + echapper(p.nom) + " <span>" + echapper(p.type) + "</span></p>" +
        (detail ? '<p class="panier__detail">' + echapper(detail) + "</p>" : "") +
        '<button class="panier__retirer" type="button" data-retirer="' + i + '">Retirer</button></div>' +
        '<div class="panier__droite"><div class="panier__quantite" role="group" aria-label="Quantité de ' + echapper(p.nom) + '">' +
        '<button type="button" data-moins="' + i + '" aria-label="Un de moins">−</button>' +
        "<output>" + l.quantite + "</output>" +
        '<button type="button" data-plus="' + i + '" aria-label="Un de plus">+</button></div>' +
        '<p class="panier__prix">' + euros(l.quantite * p.prix) + "</p></div>";
      liste.appendChild(li);
    });
    total.textContent = euros(totalEuros());
    if (panier.length === 0) {
      liste.innerHTML = '<li class="panier__vide">Ta sélection est vide. Choisis une pièce dans la collection.</li>';
    }
    envoyer.disabled = panier.length === 0;
  }

  // Le nom d’une ligne, avec sa couleur et sa taille : « Le T-shirt (Nuit, taille M) ».
  function nomLigne(l) {
    var detail = detailLigne(l);
    return produitPar(l.id).nom + (detail ? " (" + detail + ")" : "");
  }

  function totalDit() {
    return panier.length ? "Total indicatif " + euros(totalEuros()) + "." : "Ta sélection est vide.";
  }

  // La liste est refaite à chaque appui (WCAG 2.4.3) : le focus revient au même bouton de la même ligne, ou de celle qui
  // prend la place d’une ligne partie (la suivante, sinon la précédente), sinon au titre de la fenêtre vide. Jamais sur
  // la page : ce qui est hors de la fenêtre est inerte.
  function remettreLeFocus(attribut, i) {
    var cible = panier.length ? liste.querySelector("[" + attribut + '="' + Math.min(i, panier.length - 1) + '"]') : null;
    if (cible) cible.focus();
    else focaliserLeTitre();
  }

  // Le titre ne peut prendre le focus que le temps qu’il l’a (tabindex="-1", retiré quand il le perd) : la fenêtre
  // s’ouvre toujours sur « Fermer », son premier élément focalisable.
  function focaliserLeTitre() {
    titrePanier.setAttribute("tabindex", "-1");
    titrePanier.focus();
  }
  titrePanier.addEventListener("blur", function () { titrePanier.removeAttribute("tabindex"); });

  // « Un de plus », « Un de moins », « Retirer » : la nouvelle quantité et le total sont dits dans la fenêtre (4.1.3).
  liste.addEventListener("click", function (event) {
    var cible = event.target.closest("button");
    if (!cible) return;
    var attribut = ["data-plus", "data-moins", "data-retirer"].filter(function (a) { return cible.hasAttribute(a); })[0];
    if (!attribut) return;
    var i = Number(cible.getAttribute(attribut));
    var ligne = panier[i];
    var message = null;
    if (attribut === "data-plus") {
      if (ligne.quantite >= CONFIG.quantiteMax) message = LIMITES.piece;
      else if (totalPieces() >= CONFIG.piecesMax) message = LIMITES.selection;
      else ligne.quantite += 1;
    } else if (attribut === "data-moins" && ligne.quantite > 1) {
      ligne.quantite -= 1;
    } else {
      panier.splice(i, 1);
      message = "Pièce retirée : " + nomLigne(ligne) + ". " + totalDit();
    }
    garder();
    majPanier();
    majBarre();
    remettreLeFocus(attribut, i);
    annonce.textContent = message || nomLigne(ligne) + " : " + ligne.quantite + ". " + totalDit();
  });

  function ouvrir() {
    vue.hidden = false;
    merci.hidden = true;
    viderLeRetour();
    annonce.textContent = "";
    majPanier();
    if (typeof dialogue.showModal === "function") dialogue.showModal();
    else dialogue.setAttribute("open", "");
  }

  // Fermée, la fenêtre rend le focus à « Voir ma sélection ». Quand la sélection est vide (envoyée, ou tout retiré), ce
  // bouton est caché avec sa barre : le focus va au titre de la collection, à l’écran, au lieu de tomber sur la page
  // (WCAG 2.4.3). « close » vient aussi d’Échap.
  var titreCollection = document.getElementById("titre-collection");
  function apresFermeture() {
    if (barre.hidden) titreCollection.focus();
  }
  dialogue.addEventListener("close", apresFermeture);

  function fermer() {
    if (typeof dialogue.close === "function") {
      dialogue.close();
    } else {
      dialogue.removeAttribute("open");
      apresFermeture();
    }
  }

  document.getElementById("barre-ouvrir").addEventListener("click", ouvrir);
  Array.prototype.forEach.call(document.querySelectorAll("[data-fermer]"), function (b) { b.addEventListener("click", fermer); });
  dialogue.addEventListener("click", function (event) { if (event.target === dialogue) fermer(); });

  function resume() {
    return panier.map(function (l) {
      var p = produitPar(l.id);
      var detail = detailLigne(l);
      return l.quantite + " × " + p.nom + " (" + p.type + ")" + (detail ? " — " + detail : "") + " — " + euros(l.quantite * p.prix);
    }).join("\n");
  }

  // La zone de message de la sélection, vidée ; le lien de la case de consentement à son message part avec lui.
  function viderLeRetour() {
    retourForm.className = "panier__retour";
    retourForm.textContent = "";
    accord.removeAttribute("aria-describedby");
  }

  // Le message s’affiche au-dessus du bouton d’envoi ; sur un téléphone court, la fenêtre défile jusqu’à lui.
  // morceaux : du texte, ou { texte, lien } pour un lien. Jamais d’innerHTML : l’adresse tapée y passe.
  // L’adresse est décrite par ce message dès le HTML ; la case de consentement l’est tant que son erreur se voit
  // (aria-describedby, WCAG 3.3.1).
  function erreur(morceaux, champ) {
    viderLeRetour();
    retourForm.className = "panier__retour panier__retour--erreur";
    [].concat(morceaux).forEach(function (morceau) {
      if (typeof morceau === "string") {
        retourForm.appendChild(document.createTextNode(morceau));
        return;
      }
      var lien = document.createElement("a");
      lien.href = morceau.lien;
      lien.textContent = morceau.texte;
      retourForm.appendChild(lien);
    });
    if (champ) {
      if (champ === mail) mail.setAttribute("aria-invalid", "true");
      if (champ === accord) accord.setAttribute("aria-describedby", retourForm.id);
      champ.focus();
    }
    if (retourForm.scrollIntoView) retourForm.scrollIntoView({ block: "nearest" });
  }

  function copie(liste) {
    return liste.map(function (l) { return { id: l.id, couleur: l.couleur, taille: l.taille, quantite: l.quantite }; });
  }

  // Le mail de secours : la sélection telle qu’elle partait, et l’adresse, vers contact@baromatch.fr.
  function mailDeSecours(selection, adresse) {
    var sujet = encodeURIComponent("Sélection boutique Baromatch");
    var corps = encodeURIComponent("Ma sélection\u00a0:\n" + selection + "\n\nMon adresse\u00a0: " + adresse);
    return "mailto:" + CONFIG.contact + "?subject=" + sujet + "&body=" + corps;
  }

  // Formspree répond 422 quand il refuse un envoi, avec la liste de ce qu’il refuse (errors[].field, errors[].code).
  // Seul un refus de l’adresse elle-même mérite « vérifie ton adresse » ; un autre refus est une panne de notre côté.
  function refusDeLAdresse(corps) {
    var erreurs = corps && corps.errors;
    return Array.isArray(erreurs) && erreurs.some(function (e) {
      return !!e && (e.field === "email" || e.code === "TYPE_EMAIL");
    });
  }

  // L’issue d’un envoi, décidée en un seul endroit : "ok", "refusee" ou "panne" (réseau, pas de réponse en DELAI_MS,
  // tout autre statut). La promesse ne rejette jamais et se règle une seule fois, même sans AbortController ; ce qui
  // s’affiche ensuite est hors de tout catch.
  function transmettre(urlEnvoi, donnees) {
    return new Promise(function (conclure) {
      var regle = false;
      var controle = typeof AbortController === "function" ? new AbortController() : null;
      var minuteur = setTimeout(function () {
        if (controle) controle.abort();
        une("panne");
      }, DELAI_MS);
      function une(issue) {
        if (regle) return;
        regle = true;
        clearTimeout(minuteur);
        conclure(issue);
      }
      fetch(urlEnvoi, {
        method: "POST",
        body: donnees,
        headers: { Accept: "application/json" },
        signal: controle ? controle.signal : undefined
      })
        .then(function (reponse) {
          if (reponse.ok) return "ok";
          if (reponse.status !== 422) return "panne";
          return reponse.json().then(function (corps) {
            return refusDeLAdresse(corps) ? "refusee" : "panne";
          }, function () { return "panne"; });
        }, function () { return "panne"; })
        .then(une, function () { une("panne"); });
    });
  }

  // Pendant l’envoi, le bouton garde le focus (aria-disabled, jamais disabled, comme pour-les-bars.js : WCAG 2.4.3) et
  // la page ignore ses appuis ; « Envoi… » est aussi écrit, caché, dans la zone de statut (4.1.3).
  function marquerLEnvoi(enCours) {
    envoiEnCours = enCours;
    if (enCours) envoyer.setAttribute("aria-disabled", "true");
    else envoyer.removeAttribute("aria-disabled");
    envoyer.textContent = enCours ? "Envoi…" : texteEnvoyer;
    viderLeRetour();
    if (!enCours) return;
    retourForm.className = "panier__retour panier__retour--envoi";
    var texte = document.createElement("span");
    texte.className = "visuellement-cache";
    texte.textContent = "Envoi…";
    retourForm.appendChild(texte);
  }

  // La sélection est partie : elle est vidée sur l’appareil, et gardée pour « Corriger l’adresse ».
  function confirmer(envoi) {
    dernierEnvoi = envoi;
    remplace = "";
    panier = [];
    garder();
    majBarre();
    formulaire.reset();
    merciAdresse.textContent = envoi.adresse;
    vue.hidden = true;
    merci.hidden = false;
    merci.querySelector("h3").focus();
  }

  formulaire.addEventListener("submit", function (event) {
    event.preventDefault();
    if (envoiEnCours) return;
    var adresse = mail.value.trim();
    if (panier.length === 0) { erreur(TEXTES.vide); return; }
    if (!adresse || !mail.checkValidity()) { erreur(TEXTES.forme, mail); return; }
    if (!ADRESSE_COMPLETE.test(adresse)) { erreur(TEXTES.incomplete, mail); return; }
    mail.removeAttribute("aria-invalid");
    if (!accord.checked) { erreur(TEXTES.accord, accord); return; }

    // Ce qui part, lu avant l’envoi : le mail de secours et « Corriger l’adresse » montrent cette sélection-là.
    var selection = resume();
    var envoi = { panier: copie(panier), adresse: adresse, prenom: prenom.value };
    document.getElementById("panier-selection").value = selection;
    document.getElementById("panier-total-champ").value = euros(totalEuros()) + " (indicatif), " + pieces(totalPieces());
    var donnees = new FormData(formulaire);
    if (remplace && remplace !== adresse) donnees.append("remplace", remplace);

    marquerLEnvoi(true);

    transmettre(CONFIG.formulaire, donnees).then(function (issue) {
      marquerLEnvoi(false);
      if (issue === "ok") return confirmer(envoi);
      // Le lien emporte la sélection ; l’adresse est aussi écrite en toutes lettres, pour qui n’a pas de messagerie.
      var secours = mailDeSecours(selection, adresse);
      var aQui = " à " + CONFIG.contact + ".";
      if (issue === "refusee") erreur([TEXTES.refusee, { texte: TEXTES.refuseeLien, lien: secours }, aQui], mail);
      else erreur([TEXTES.panne, { texte: TEXTES.panneLien, lien: secours }, aQui]);
    });
  });

  // « Corriger l’adresse » : la sélection envoyée et l’adresse reviennent dans le formulaire, le champ prend le focus.
  corriger.addEventListener("click", function () {
    if (!dernierEnvoi) return;
    panier = copie(dernierEnvoi.panier);
    garder();
    majBarre();
    remplace = dernierEnvoi.adresse;
    vue.hidden = false;
    merci.hidden = true;
    viderLeRetour();
    majPanier();
    mail.value = dernierEnvoi.adresse;
    prenom.value = dernierEnvoi.prenom;
    accord.checked = false; // la case reste à cocher par la personne : une case précochée ne vaut pas accord
    mail.focus();
    mail.select();
  });

  mail.addEventListener("input", function () { mail.removeAttribute("aria-invalid"); });

  majBarre();
})();

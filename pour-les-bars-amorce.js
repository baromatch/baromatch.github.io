/* Baromatch — « Pour les bars » : ce qui part tout de suite, et ce qui attend le premier écran.

   Le premier écran n’attend que le HTML, styles.css, carton.css et la police : ses règles sont dans le <style> de la
   page. Le reste, pour-les-bars.css (ce qu’on ne voit qu’en descendant) et pour-les-bars.js, le script du formulaire,
   n’est demandé qu’une fois ce premier écran affiché : sur un téléphone en 4G lente, il ne prend plus la bande passante
   de la police et de la page. La feuille et le script partent ensemble, et le script n’attend pas la feuille : le
   formulaire au repos a toutes ses règles dans le style de la page, il s’affiche donc tel quel.

   En attendant sa feuille, la suite de la page (tout, sauf le premier écran et le formulaire) garde sa place sans se
   montrer (data-attente aussi) : qui descend avant elle ne voit rien sauter. Elle paraît avec la feuille, ou sans elle
   si le réseau la perd, au plus tard SANS_FEUILLE_MS après.

   Arrivé sur une ancre (#proposer depuis une affiche, ou un lien partagé), on n’attend pas le premier affichage : la
   feuille et le script partent aussitôt. Un navigateur qui ne dit pas quand il affiche (sans PerformanceObserver
   « paint », ou qui le refuse) fait pareil ; s’il le promet sans jamais le dire, la suite part au bout de
   SANS_AFFICHAGE_MS.

   Le formulaire prend sa place tout de suite, invisible (l’attribut data-attente, que le style de la page rend
   invisible ; pour-les-bars.js le retire en l’affichant), et le chemin e-mail de secours (#demande-secours, visible
   dans le HTML) s’efface : quand le script affiche le formulaire, rien ne bouge autour. Si le formulaire n’est pas
   là ATTENTE_MS après (le script n’arrive pas, s’arrête sur une erreur, ou n’a même pas été demandé), sa place est
   rendue et le chemin e-mail revient en haut de la carte ; un script arrivé en retard affiche quand même le
   formulaire, et efface le secours. Sans JavaScript, le <noscript> de la tête charge la feuille, le formulaire reste
   caché et le secours reste là ; si ce script-ci ne se charge pas, de même.

   pour-les-bars.html a ce script en defer, seul, et pour-les-bars.css dans un <noscript> de la tête, nulle part
   ailleurs (tests/pour-les-bars.spec.mjs). */

(function () {
  "use strict";

  // Le serveur refuse toute autre origine que celle-ci (403 ORIGINE_REFUSEE, et le navigateur bloque la réponse) :
  // une adresse du site en www ou en http renvoie ici, même chemin, avant que rien ne soit tapé. Ailleurs (le
  // serveur local des tests), rien ne change.
  var ORIGINE = "https://baromatch.fr";
  // Sans le point final d’un nom de domaine absolu (« baromatch.fr. »), qui sinon échapperait au renvoi.
  var hote = window.location.hostname.replace(/\.$/, "").toLowerCase();
  if ((hote === "baromatch.fr" || /\.baromatch\.fr$/.test(hote)) && window.location.origin !== ORIGINE) {
    window.location.replace(ORIGINE + window.location.pathname + window.location.search + window.location.hash);
    return;
  }

  var FEUILLE = "/pour-les-bars.css";
  var SCRIPT = "/pour-les-bars.js";
  // Le formulaire s’affiche en 3 s environ sur une 4G lente : au-delà de 12 s, on ne fait plus attendre une carte vide.
  var ATTENTE_MS = 12000;
  // Ce délai ne joue que si le premier affichage n’est jamais signalé.
  var SANS_AFFICHAGE_MS = 3000;
  var SANS_FEUILLE_MS = 4000;
  var demandee = false;

  var formulaire = document.getElementById("demande");
  var secours = document.getElementById("demande-secours");

  // Le formulaire n’est pas venu : sa place revient au chemin e-mail. Rien à faire s’il est déjà affiché. Et « Ta
  // salle, ce soir » est marquée vivante (data-vivant), comme quand le script a tourné : sa salle est déjà à 21:00.
  function rendreLaPlace() {
    var salle = document.querySelector(".salle-soir");
    if (salle && !salle.hasAttribute("data-vivant")) salle.setAttribute("data-vivant", "");
    if (!formulaire || !formulaire.hasAttribute("data-attente")) return;
    formulaire.hidden = true;
    formulaire.removeAttribute("data-attente");
    if (secours) secours.hidden = false;
  }

  var page = document.getElementById("contenu");
  function montrerLaSuite() { page.removeAttribute("data-attente"); }
  page.setAttribute("data-attente", "");
  window.setTimeout(montrerLaSuite, SANS_FEUILLE_MS);

  // La feuille change la hauteur de la page après coup. Rechargée au milieu, ou rouverte par le téléphone, la page revient où
  // l’on était (la place est notée quand le défilement se pose : en partant, il est trop tard pour Chrome) ; « Proposer mon
  // bar » touché avant la feuille, le formulaire reste sous les yeux (Safari n’ancre pas le défilement). Sauf si l’on a
  // bougé depuis.
  var navigation = window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  var place = navigation && /reload|back/.test(navigation.type) && window.history.state ? window.history.state.y : 0;
  var bouge = false;
  var pose = 0;
  ["wheel", "touchstart", "keydown"].forEach(function (geste) {
    window.addEventListener(geste, function () { bouge = true; }, { passive: true });
  });
  window.addEventListener("hashchange", function () { bouge = false; place = 0; });
  window.addEventListener("scroll", function () {
    window.clearTimeout(pose);
    pose = window.setTimeout(function () { window.history.replaceState({ y: window.scrollY }, ""); }, 200);
  }, { passive: true });
  function revenir() {
    var ancre = document.getElementById(window.location.hash.slice(1));
    if (bouge) return;
    if (place > 0) window.scrollTo({ top: place, behavior: "instant" });
    else if (ancre) ancre.scrollIntoView();
  }

  if (formulaire) {
    formulaire.setAttribute("data-attente", "");
    formulaire.hidden = false;
    if (secours) secours.hidden = true;
    window.setTimeout(rendreLaPlace, ATTENTE_MS);
  }

  function chargerLaSuite() {
    if (demandee) return;
    demandee = true;
    var feuille = document.createElement("link");
    feuille.rel = "stylesheet";
    feuille.href = FEUILLE;
    feuille.onerror = montrerLaSuite;
    feuille.onload = function () {
      montrerLaSuite();
      revenir();
    };
    document.head.appendChild(feuille);
    // « load » vient après l’exécution du script : si le formulaire est encore invisible, le script s’est arrêté.
    var script = document.createElement("script");
    script.src = SCRIPT;
    script.addEventListener("error", rendreLaPlace);
    script.addEventListener("load", rendreLaPlace);
    document.body.appendChild(script);
  }

  if (window.location.hash) return chargerLaSuite();

  var Observateur = window.PerformanceObserver;
  var types = Observateur && Observateur.supportedEntryTypes;
  if (!types || types.indexOf("paint") === -1) return chargerLaSuite();

  window.setTimeout(chargerLaSuite, SANS_AFFICHAGE_MS);
  try {
    var observateur = new Observateur(function (liste) {
      if (!liste.getEntriesByName("first-contentful-paint").length) return;
      observateur.disconnect();
      chargerLaSuite();
    });
    observateur.observe({ type: "paint", buffered: true });
  } catch (erreur) {
    chargerLaSuite();
  }
})();

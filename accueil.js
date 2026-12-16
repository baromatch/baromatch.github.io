/* L'accueil, « La feuille de match ». Le robot a écrit le tableau (l'heure en volets, le jour en toutes lettres, les
   matchs) : la page est vraie sans ce script. Il ne fait que dire le temps qui reste, à la minute, tant que l'onglet
   est visible, et les états qui dépendent de l'heure du visiteur : « Ce soir », « Demain à 21:00 », « Les matchs de
   21:00 ont commencé », et « Choisis ton match » quand le soir est passé et que le robot n'a pas encore écrit le
   suivant (une heure passée ne se dit jamais « ce soir »). Puis la semaine (aujourd'hui marqué, les jours passés
   éteints), et le geste « Maintiens », qui allume ta place dans la salle (une démo : rien n'est réservé). */
(function () {
"use strict";
var doc = document, calme = matchMedia("(prefers-reduced-motion: reduce)").matches, NB = " ", P = "Europe/Paris";
function f(o) { o.timeZone = P; return new Intl.DateTimeFormat("fr-FR", o); }
var jourDe = new Intl.DateTimeFormat("en-CA", { timeZone: P, year: "numeric", month: "2-digit", day: "2-digit" });
var heureDe = f({ hour: "2-digit", minute: "2-digit" }), dateDe = f({ weekday: "long", day: "numeric", month: "long" });
function $(s, d) { return (d || doc).querySelector(s); }
function texte(el, t) { if (el && el.textContent !== t) el.textContent = t; }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function ecart(a, b) { return Math.round((Date.parse(jourDe.format(b)) - Date.parse(jourDe.format(a))) / 864e5); }
function duree(ms) {
  var m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60), r = m % 60;
  return m < 60 ? m + NB + "min" : h + NB + "h" + (r ? NB + (r < 10 ? "0" : "") + r : "");
}

/* Le tableau. */
var tableau = $("[data-tableau]"), reste = tableau && $("[data-reste]", tableau);
var envoi = reste && Date.parse(reste.getAttribute("data-coup-d-envoi")), fin = reste && Date.parse(reste.getAttribute("data-fin"));
var n = reste ? +reste.getAttribute("data-n") || 1 : 0, meme = tableau && $(".rangees--meme-heure", tableau);
var quand = tableau && $("[data-quand]", tableau), dit = tableau && $("[data-dit]", tableau);
var bandeau = $("[data-bandeau]"), bTexte = bandeau && $("[data-bandeau-texte]", bandeau), bHeure = bandeau && $("[data-bandeau-heure]", bandeau);
var minuteur = 0, action = bandeau && $("[data-bandeau-action]", bandeau), envoyer = $("#attente [type=submit]");
/* Le mot du bouton du bandeau : celui de l’action de la page (la liste d’attente, ou les stores le jour où l’appli y est). */
texte(action, envoyer ? envoyer.textContent : "Télécharger l’appli");
function mini(chiffres) {
  if (!bHeure) return;
  bHeure.textContent = "";
  chiffres.split("").forEach(function (c) {
    var s = doc.createElement("span");
    s.className = c === ":" ? "mini mini--points" : "mini";
    s.textContent = c; bHeure.appendChild(s);
  });
}
function dire() {
  var maintenant = Date.now(), heure = heureDe.format(envoi), date = dateDe.format(envoi), e = ecart(maintenant, envoi);
  var q, r, d, b;
  if (maintenant >= fin) {
    tableau.classList.add("tableau--passe");
    var v = $(".volets", tableau); if (v) v.classList.add("volets--vide");
    q = "Les prochains matchs"; r = "Choisis ton match"; d = "Choisis ton match : tous les matchs de la semaine sont juste dessous.";
    b = "Choisis ton match"; mini("--:--");
  } else if (maintenant >= envoi) {
    var lesquels = meme ? (n > 1 ? "Les matchs de " + heure + " ont commencé" : "Le match de " + heure + " a commencé") : "Le premier match a commencé à " + heure;
    q = "En ce moment · " + date; r = lesquels; d = lesquels + "."; b = lesquels; mini(heure);
  } else if (e <= 0) {
    var mot = +heure.slice(0, 2) >= 17 ? "ce soir" : "aujourd’hui", reste_ = duree(envoi - maintenant);
    q = cap(mot) + " · " + date; r = "Coup d’envoi dans " + reste_;
    d = "Coup d’envoi " + mot + " à " + heure + ", dans " + reste_ + ", heure de Paris.";
    b = cap(mot) + " · dans " + reste_; mini(heure);
  } else {
    var jour = e === 1 ? "demain" : date.split(" ")[0];
    q = (e === 1 ? "Demain · " + date : cap(date)); r = cap(jour) + " à " + heure;
    d = "Prochain coup d’envoi : " + (e === 1 ? "demain, " : "") + date + " à " + heure + ", heure de Paris.";
    b = cap(jour) + " à " + heure; mini(heure);
  }
  texte(quand, q); texte(reste, r); texte(dit, d); texte(bTexte, b);
}
function suivante() {
  clearTimeout(minuteur);
  if (doc.hidden) return;
  dire();
  minuteur = setTimeout(suivante, 60500 - Date.now() % 6e4);
}
if (reste && envoi && fin) {
  suivante();
  doc.addEventListener("visibilitychange", suivante);
} else if (tableau) { mini("--:--"); texte(bTexte, "Choisis ton match"); }

/* La semaine : aujourd'hui marqué, les jours passés éteints (le robot a pu l'écrire la veille). */
var auj = jourDe.format(Date.now());
[].forEach.call(doc.querySelectorAll(".sept__jour[data-jour]"), function (c) {
  var j = c.getAttribute("data-jour");
  c.classList.toggle("est-passe", j < auj);
  c.classList.toggle("est-aujourdhui", j === auj);
});

/* Le geste : tenir 1,4 s remplit le bouton et allume ta place ; lâché avant, il se vide. Doigt, souris, barre
   d'espace ou Entrée. « Réduire les animations » : un appui suffit. */
var bouton = $("[data-maintiens]");
if (bouton) {
  var statut = $("[data-statut]"), mot = $(".tenir__mot", bouton), salle = $("[data-salle]"), tenu = false, attente = 0, cl = bouton.classList;
  var fini = function () {
    tenu = false; cl.remove("se-remplit"); cl.add("plein");
    if (salle) salle.classList.add("est-gardee");
    texte(statut, "Place gardée. Démo : rien n’est réservé.");
    texte(mot, "Place gardée (démo)");
  };
  var commencer = function () {
    if (tenu || cl.contains("plein")) return;
    if (calme) return fini();
    tenu = true; cl.add("se-remplit"); attente = setTimeout(fini, 1400);
  };
  var lacher = function (e) {
    if (!tenu) return;
    tenu = false; clearTimeout(attente); cl.remove("se-remplit");
    if (!e || e.type !== "pointercancel") texte(statut, "Trop tôt. Maintiens jusqu’au bout.");
  };
  var touche = function (e) { return e.key === " " || e.key === "Enter"; };
  bouton.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button) return;
    e.preventDefault(); if (bouton.setPointerCapture) bouton.setPointerCapture(e.pointerId); commencer();
  });
  ["pointerup", "pointercancel", "lostpointercapture", "blur"].forEach(function (t) { bouton.addEventListener(t, lacher); });
  bouton.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  bouton.addEventListener("keydown", function (e) { if (touche(e) && !e.repeat) { e.preventDefault(); commencer(); } });
  bouton.addEventListener("keyup", function (e) { if (touche(e)) lacher(e); });
}

/* Films : après un geste, à un écran. */
const vue = new IntersectionObserver(e => {
  if (!e.some(x => x.isIntersecting)) return;
  vue.disconnect();
  const l = doc.createElement("link"), s = doc.createElement("script");
  l.rel = "stylesheet"; l.href = "/films-3d.css"; s.src = "/films-3d.js"; doc.head.append(l, s);
}, {rootMargin:"100% 0px"});
["scroll","pointerdown"].forEach(t => addEventListener(t, () => doc.querySelectorAll("[data-film]").forEach(b => vue.observe(b)), {once:true}));
})();

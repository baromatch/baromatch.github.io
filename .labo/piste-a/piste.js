/* Piste A, « Le sous-bock qui te suit ». Le CSS fait tout le mouvement (studio, trajet vers le coin, bascules, album) ;
   ce script n'ajoute que ce que le CSS ne sait pas : l'heure du match de ce soir (lue dans les <time datetime> du bloc
   des matchs), la date du jour sur le sous-bock et le geste « Maintiens » (l'inclinaison au pointeur est dans
   incline.js, partagé avec « Pour les bars »). Sans lui, la page est complète : le sous-bock dit « Choisis ton match ».
   Il n'écrit que du texte. */
(function () {
"use strict";
var d = document;
var calme = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
var PARIS = "Europe/Paris";
var ESP = " ";
function tous(s, f) { Array.prototype.forEach.call(d.querySelectorAll(s), f); }
function dire(s, texte) { tous(s, function (e) { e.textContent = texte; }); }
function format(o, t) {
  try { o.timeZone = PARIS; return new Intl.DateTimeFormat("fr-FR", o).format(t); } catch (e) { return ""; }
}
function jour(t) { return format({ year: "numeric", month: "2-digit", day: "2-digit" }, t); }
function heure(t) { return format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, t); }

/* La date du jour, à Paris, sur le dos du sous-bock. */
var longue = format({ weekday: "long", day: "numeric", month: "long" }, new Date());
if (longue) dire("[data-date-longue]", longue);

/* L'heure du match de ce soir. Les matchs de la liste sont ceux d'un même jour (aujourd'hui ou le prochain jour de
   match) : on dit lequel, combien, à quelle heure, et dans combien de temps. La ligne se relit chaque minute, onglet
   visible seulement (du texte qui change, rien qui bouge). */
var temps = [];
tous(".soir time[datetime]", function (e) {
  var t = new Date(e.getAttribute("datetime"));
  if (!isNaN(t)) temps.push(t);
});
temps.sort(function (a, b) { return a - b; });
var ligne = d.querySelector("[data-soir-ligne]");
var phrase = d.querySelector("[data-soir-phrase]");
var phraseRobot = phrase ? phrase.textContent : "";
var minuteur = 0;
function duree(ms) {
  var m = Math.round(ms / 60000);
  if (m < 60) return m + ESP + "min";
  var h = Math.floor(m / 60);
  m %= 60;
  return h + ESP + "h" + (m ? ESP + (m < 10 ? "0" : "") + m : "");
}
function relire() {
  clearTimeout(minuteur);
  var n = new Date();
  var auj = jour(n);
  var dem = jour(new Date(n.getTime() + 864e5));
  var soir = temps.filter(function (t) { return jour(t) === auj; });
  var liste = soir.length ? soir : temps.filter(function (t) { return t > n; });
  if (!liste.length || !ligne) return;
  var premier = liste[0];
  var leJour = jour(premier);
  var quand = soir.length ? "Ce soir" : leJour === dem ? "Demain" : format({ weekday: "long", day: "numeric", month: "long" }, premier);
  quand = quand.charAt(0).toUpperCase() + quand.slice(1);
  var memeJour = liste.filter(function (t) { return jour(t) === leJour; });
  var aVenir = memeJour.filter(function (t) { return t > n; });
  var prochain = aVenir[0] || memeJour[memeJour.length - 1];
  var une = memeJour.every(function (t) { return heure(t) === heure(memeJour[0]); });
  var envoi = (une ? "coup d’envoi " : (aVenir.length ? "prochain coup d’envoi " : "dernier coup d’envoi ")) + heure(prochain);
  var dans = aVenir.length ? "dans " + duree(prochain - n) : (memeJour.length > 1 ? "les matchs sont lancés" : "le match est lancé");
  var nombre = memeJour.length + ESP + (memeJour.length > 1 ? "matchs" : "match");
  ligne.textContent = nombre + " " + (soir.length ? "ce soir" : quand.charAt(0).toLowerCase() + quand.slice(1)) + " à Paris";
  var detail = d.createElement("span");
  detail.className = "visuellement-cache";
  detail.textContent = " : " + envoi + (soir.length ? ", " + dans : "") + ".";
  ligne.appendChild(detail);
  dire("[data-sb-quand]", quand.length > 12 ? format({ weekday: "short", day: "numeric", month: "short" }, premier) : quand);
  dire("[data-sb-heure]", heure(prochain));
  dire("[data-sb-dans]", soir.length ? dans : nombre);
  d.documentElement.classList.add("heure-a");
  /* La phrase du robot est écrite toutes les 3 heures : si elle dit « Demain » pour les matchs de ce soir, on la remet
     à l'heure, sans rien toucher d'autre. */
  if (phrase && soir.length && /^Demain,/.test(phraseRobot)) phrase.textContent = phraseRobot.replace(/^Demain,/, "Ce soir,");
  if (!d.hidden) minuteur = setTimeout(relire, 60000 - (n.getTime() % 60000) + 50);
}
relire();
d.addEventListener("visibilitychange", function () { if (!d.hidden) relire(); else clearTimeout(minuteur); });

/* Le geste « Maintiens » (accueil) : tenir 1,4 s remplit le bouton ; lâché avant, il se vide. Doigt, souris, espace ou
   Entrée ; avec « réduire les animations », un appui suffit. Rien n'est réservé. */
var bouton = d.querySelector("[data-maintiens]");
if (bouton) {
  var statut = d.querySelector("[data-statut]");
  var mot = bouton.querySelector(".tenir__mot");
  var tenu = false, attente = 0;
  var fini = function () {
    tenu = false;
    bouton.classList.remove("se-remplit");
    bouton.classList.add("plein");
    statut.textContent = "Place gardée. Démo : rien n’est réservé.";
    if (mot) mot.textContent = "Place gardée jusqu’à 21:30";
  };
  var commencer = function () {
    if (tenu || bouton.classList.contains("plein")) return;
    if (calme) return fini();
    tenu = true;
    bouton.classList.add("se-remplit");
    attente = setTimeout(fini, 1400);
  };
  var lacher = function (e) {
    if (!tenu) return;
    tenu = false;
    clearTimeout(attente);
    bouton.classList.remove("se-remplit");
    if (!e || e.type !== "pointercancel") statut.textContent = "Trop tôt. Maintiens jusqu’au bout.";
  };
  bouton.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    if (bouton.setPointerCapture) bouton.setPointerCapture(e.pointerId);
    commencer();
  });
  ["pointerup", "pointercancel", "lostpointercapture", "blur"].forEach(function (t) { bouton.addEventListener(t, lacher); });
  bouton.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  bouton.addEventListener("keydown", function (e) { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); commencer(); } });
  bouton.addEventListener("keyup", function (e) { if (e.key === " " || e.key === "Enter") lacher(e); });
}
})();

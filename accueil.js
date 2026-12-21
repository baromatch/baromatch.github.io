/* L’accueil, à l’heure du visiteur. Le robot a écrit le prochain coup d’envoi (generateur/accueil.mjs), et la page est vraie sans
   ce script. Il dit, à la minute et tant que l’onglet est visible : la question du haut au jour du match (« Ton match passe où
   demain ? »), « Demain 21:00 » à la place de la date entière, et le temps qui reste, imprimé au bord du sous-bock. Le coup
   d’envoi donné, « Commencé à 21:00 » ; le soir fini (le robot n’a pas encore écrit la suite), la ligne montre les matchs du
   dessous. */
(function () {
"use strict";
var doc = document, NB = "\u00a0", P = "Europe/Paris";
function $(s, d) { return (d || doc).querySelector(s); }
function f(o) { o.timeZone = P; return new Intl.DateTimeFormat("fr-FR", o); }
function texte(el, t) { if (el && el.textContent !== t) el.textContent = t; }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
var ligne = $("[data-ligne][data-coup-d-envoi]");
if (!ligne) return;
var envoi = Date.parse(ligne.getAttribute("data-coup-d-envoi")), fin = Date.parse(ligne.getAttribute("data-fin"));
var jourDe = new Intl.DateTimeFormat("en-CA", { timeZone: P, year: "numeric", month: "2-digit", day: "2-digit" });
var heure = f({ hour: "2-digit", minute: "2-digit" }).format(envoi), date = f({ weekday: "long", day: "numeric", month: "long" }).format(envoi);
var question = $(".ici__question"), quand = $("[data-quand]", ligne), dit = $("[data-dit]", ligne), bord = $("[data-sb-soir] [data-reste]");
function duree(ms) {
  var m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60), r = m % 60;
  return m < 60 ? m + NB + "min" : h + NB + "h" + (r ? NB + (r < 10 ? "0" : "") + r : "");
}
function dire() {
  var maintenant = Date.now(), reste = envoi - maintenant, soir = +heure.slice(0, 2) >= 17;
  var e = Math.round((Date.parse(jourDe.format(envoi)) - Date.parse(jourDe.format(maintenant))) / 864e5);
  var demain = e === 1 ? "demain" : "", proche = e < 7 ? date.split(" ")[0] : "";
  if (maintenant >= fin) {
    ligne.classList.add("ligne--passee");
    dit.classList.remove("visuellement-cache");
    texte(dit, "Les prochains matchs sont juste dessous.");
    texte(question, "Ton match passe où ce" + NB + "soir" + NB + "?");
    return;
  }
  /* La question suit le match du sous-bock : ce soir, demain, samedi ; sans jour en journée, ou au-delà d’une semaine. */
  var mot = e <= 0 ? (soir ? "ce" + NB + "soir" : "") : demain || proche;
  texte(question, "Ton match passe où" + (mot && " " + mot) + NB + "?");
  if (reste <= 0) {
    texte(quand, "Commencé à"); texte(bord, "c’est commencé"); texte(dit, "Le match de " + heure + " a commencé, heure de Paris.");
    return;
  }
  var dans = e <= 1 ? duree(reste) : e + NB + "jours";
  texte(quand, e <= 0 ? (soir ? "Ce soir" : "Aujourd’hui") : cap(demain || proche || date));
  texte(bord, "dans " + dans);
  texte(dit, "Coup d’envoi " + (e <= 0 ? (soir ? "ce soir" : "aujourd’hui") : (demain && demain + ", ") + date) + " à " + heure + ", heure de Paris, dans " + dans + ".");
}
var minuteur = 0;
function suivante() {
  clearTimeout(minuteur);
  if (doc.hidden) return;
  dire();
  minuteur = setTimeout(suivante, 60500 - Date.now() % 6e4);
}
suivante();
doc.addEventListener("visibilitychange", suivante);
})();

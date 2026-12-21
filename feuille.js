/* La feuille de match, commune à l'accueil, à « Pour les bars » et à « Presse » : le bandeau. Le tableau replié paraît
   (une transition de 240 ms, jamais à moitié) quand le tableau [data-tableau] et le bouton de la page [data-action] sont
   tous deux sortis de l'écran : une seule action ambre à la fois. Il se replie dès que l'un revient, quand le pied de
   page arrive (il a ses propres liens ; la fin de la page ne passe jamais sous deux bandes), et quand un champ d'un
   formulaire a le focus (le bandeau du bas rentre alors dans son rang : rien ne flotte sur le clavier). Il ne paraît
   qu'après le premier défilement : à l'arrivée, rien n'est fixe. Sans ce script, pas de bandeau : la page reste complète. */
(function () {
"use strict";
var doc = document, racine = doc.documentElement, bandeau = doc.querySelector("[data-bandeau]");
if (!bandeau || !window.IntersectionObserver) return;
var guettes = [].slice.call(doc.querySelectorAll("[data-tableau], [data-action], .pied"));
if (guettes.length < 2) return;
var vus = guettes.map(function () { return true; }), saisie = false, defile = racine.scrollTop > 8;
function poser() {
  var la = defile && vus.indexOf(true) < 0 && !saisie;
  bandeau.classList.toggle("est-la", la);
  bandeau.inert = !la;
  racine.classList.toggle("avec-bandeau", la);
}
var io = new IntersectionObserver(function (entrees) {
  entrees.forEach(function (e) { vus[guettes.indexOf(e.target)] = e.isIntersecting; });
  poser();
});
guettes.forEach(function (g) { io.observe(g); });
window.addEventListener("scroll", function () {
  if (defile || racine.scrollTop <= 8) return;
  defile = true;
  poser();
}, { passive: true });
function champ(el) { return el && el.matches && el.matches("input:not([type=radio]):not([type=checkbox]), textarea, select"); }
doc.addEventListener("focusin", function (e) { if (champ(e.target)) { saisie = true; poser(); } });
doc.addEventListener("focusout", function (e) { if (champ(e.target)) { saisie = false; poser(); } });
})();

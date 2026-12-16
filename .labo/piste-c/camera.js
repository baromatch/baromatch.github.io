/* Baromatch, piste C — la caméra, commune aux plans qui ont un script (l'accueil, « Pour les bars »).
   Le regard : à l'ordinateur, le pointeur déplace la caméra de 12 px au plus, lissé, seulement quand le plan est à
   l'écran et l'onglet visible ; rien avec « réduire les animations ». La hauteur de l'en-tête et le texte agrandi :
   le titre se pose toujours sous l'en-tête et sous l'heure du plan. */
(function () {
"use strict";
var doc = document, racine = doc.documentElement;
var regard = doc.querySelector("[data-regard]");
if (regard && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  var cible = [0, 0], ici = [0, 0], tourne = false, vue = true;
  var pas = function () {
    ici[0] += (cible[0] - ici[0]) * 0.08;
    ici[1] += (cible[1] - ici[1]) * 0.08;
    regard.style.transform = "translate3d(" + ici[0].toFixed(2) + "px," + ici[1].toFixed(2) + "px,0)";
    if (Math.abs(cible[0] - ici[0]) + Math.abs(cible[1] - ici[1]) > 0.05 && vue && !doc.hidden) window.requestAnimationFrame(pas);
    else tourne = false;
  };
  var lancer = function () { if (!tourne && vue && !doc.hidden) { tourne = true; window.requestAnimationFrame(pas); } };
  doc.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse") return;
    cible = [(0.5 - e.clientX / window.innerWidth) * 12, (0.5 - e.clientY / window.innerHeight) * 8];
    lancer();
  }, { passive: true });
  doc.addEventListener("visibilitychange", lancer);
  if ("IntersectionObserver" in window) new IntersectionObserver(function (x) { vue = x[0].isIntersecting; lancer(); }).observe(regard.parentNode);
}
var entete = doc.querySelector(".entete");
if (entete && window.ResizeObserver) new ResizeObserver(function () {
  racine.style.setProperty("--h-entete", entete.offsetHeight + "px");
  racine.classList.toggle("texte-grand", parseFloat(getComputedStyle(racine).fontSize) > 20);
}).observe(entete);
})();

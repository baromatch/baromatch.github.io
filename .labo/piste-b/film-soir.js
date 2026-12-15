/* Piste B : le film, demandé par piste.js quand son cadre approche de l'écran (après le chargement de la page). Sans
   le son ; arrêté hors de l'écran et onglet caché ; bouton pause. Économie de données ou « réduire les animations » :
   l'affiche seulement, et le film sur un toucher. */
(function () {
"use strict";
var doc = document, ecran = doc.querySelector("[data-film]");
if (!ecran || ecran.querySelector("video")) return;
var auto = !matchMedia("(prefers-reduced-motion: reduce)").matches && !(navigator.connection && navigator.connection.saveData);
var v = doc.createElement("video"), bt = ecran.querySelector("[data-film-bouton]"), arrete = false, vu = false;
v.className = "film-soir__video"; v.muted = v.loop = v.playsInline = true; v.preload = "none"; v.poster = "/baromatch-film.webp";
v.setAttribute("aria-hidden", "true");
ecran.insertBefore(v, bt);
function dit() {
  bt.setAttribute("aria-label", v.paused ? "Lire le film" : "Mettre le film en pause");
  bt.querySelector("path").setAttribute("d", v.paused ? "M7 4.5v15l12-7.5z" : "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z");
}
function lire() { if (!v.src) v.src = "/baromatch-film.mp4"; var p = v.play(); if (p && p.catch) p.catch(dit); }
bt.hidden = false; dit();
v.addEventListener("play", dit); v.addEventListener("pause", dit);
bt.addEventListener("click", function () { arrete = !v.paused; if (arrete) v.pause(); else lire(); });
new IntersectionObserver(function (es) { vu = es[0].isIntersecting; if (!vu) v.pause(); else if (auto && !arrete) lire(); }, { threshold: 0.35 }).observe(v);
doc.addEventListener("visibilitychange", function () { if (doc.hidden) v.pause(); else if (vu && auto && !arrete) lire(); });
})();

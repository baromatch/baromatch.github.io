/* Piste A : à l'ordinateur, le sous-bock du studio suit le pointeur, 8° au plus, lissé. Deux variables de transform,
   écrites à l'image tant qu'il n'est pas rendu, puis plus rien. Ni au doigt, ni avec « réduire les animations ». */
(function () {
"use strict";
var d = document;
var tilt = d.querySelector(".sb__tilt");
if (!tilt || !window.matchMedia || matchMedia("(prefers-reduced-motion: reduce)").matches || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
var but = [0, 0], ici = [0, 0], boucle = 0;
function pas() {
  ici[0] += (but[0] - ici[0]) * 0.09;
  ici[1] += (but[1] - ici[1]) * 0.09;
  tilt.style.setProperty("--ry", (ici[0] * 8).toFixed(2) + "deg");
  tilt.style.setProperty("--rx", (ici[1] * -8).toFixed(2) + "deg");
  boucle = Math.abs(but[0] - ici[0]) + Math.abs(but[1] - ici[1]) > 0.003 && !d.hidden ? requestAnimationFrame(pas) : 0;
}
window.addEventListener("pointermove", function (e) {
  if (e.pointerType !== "mouse") return;
  var r = tilt.getBoundingClientRect();
  var x = (e.clientX - r.left - r.width / 2) / (innerWidth / 2);
  var y = (e.clientY - r.top - r.height / 2) / (innerHeight / 2);
  but = [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))];
  if (!boucle) boucle = requestAnimationFrame(pas);
}, { passive: true });
})();

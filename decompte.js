/* Le temps qui reste avant le coup d'envoi, dit à l'ouverture de la page puis une fois par minute, sur l'heure du tableau. Sans ce fichier, la ligne reste vide ; un coup d'envoi passé ou une date illisible n'écrivent rien. */
(function () {
  var d = document, e = d.querySelector("[data-decompte]"), q = e && Date.parse(e.getAttribute("data-decompte")), a = 0, N = "\u00a0";
  function z(n) { return (n < 10 ? "0" : "") + n; }
  function dire() {
    clearTimeout(a);
    var m = Math.ceil((q - Date.now()) / 6e4), j = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), n = m % 60;
    e.textContent = m > 0 ? "Coup d\u2019envoi dans " + (j ? j + N + "j" + (h ? " " + h + N + "h" : "") : h ? h + N + "h" + (n ? N + z(n) : "") : n + N + "min") : "";
    if (m > 0 && !d.hidden) a = setTimeout(dire, 60500 - Date.now() % 6e4);
  }
  if (e) { dire(); d.addEventListener("visibilitychange", dire); }
})();

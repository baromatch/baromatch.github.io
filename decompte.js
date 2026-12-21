/* Le temps qui reste avant le coup d'envoi : une phrase, ou des volets (b, i) et leur phrase, dite une fois. Commencé, illisible, à plus de cent jours : pas de phrase, et les volets redisent l'heure. */
(function () {
  var d = document, e = d.querySelector("[data-decompte]"), q, v, p, o, a;
  function dire() {
    clearTimeout(a);
    var m = Math.ceil((q - Date.now()) / 6e4), j = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), n = m % 60, vrai = m > 0 && m < 144e3,
      t = !vrai ? o : j ? [j, "j", h || "", h ? "h" : ""] : h ? [h, "h", n ? (n < 10 ? "0" : "") + n : "", ""] : [n, "min", "", ""];
    if (!v[0] || !vrai || !p.textContent) p.textContent = vrai ? "Coup d\u2019envoi dans " + t.join("\u00a0").trim() : "";
    e.classList.toggle("compte--reste", vrai);
    v.forEach(function (x, i) { if (x.textContent != t[i]) x.textContent = t[i]; });
    if (vrai && !d.hidden) a = setTimeout(dire, 60500 - Date.now() % 6e4);
  }
  if (!e) return;
  q = Date.parse(e.getAttribute("data-decompte"));
  v = [].slice.call(e.querySelectorAll("b, i"));
  p = v[0] ? e.querySelector("span") : e;
  o = v.map(function (x) { return x.textContent; });
  if (v[0] && !matchMedia("(prefers-reduced-motion: reduce)").matches) a = setTimeout(dire, 1200); else dire();
  d.addEventListener("visibilitychange", dire);
})();

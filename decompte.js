/* Le temps qui reste avant le coup d'envoi : une phrase, ou des chiffres (b, i) et leur phrase, dite une fois ; en anglais sur une page en anglais. Commencé, illisible, à plus de cent jours : pas de phrase, et les chiffres redisent ce que la page disait. La scène d'un match (j7) prend le vrai jour (j0 à j14), et « eclipse » les deux heures du match, où son sous-bock dit « Commencé à 20:45 ». Dans le mois d'un club, aujourd'hui (à Paris) est cerclé. */
(function () {
  var d = document, e = d.querySelector("[data-decompte]"), s, q, v, p, o, a, k, en = d.documentElement.lang == "en",
    w = en ? ["Kick-off in ", "d", "Kicked off", "at "] : ["Coup d\u2019envoi dans ", "j", "Commencé", "à "];
  function dire() {
    clearTimeout(a);
    var m = Math.ceil((q - Date.now()) / 6e4), j = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), n = m % 60, vrai = m > 0 && m < 144e3, joue = s && m < 1 && m > -120,
      t = joue ? [w[2], "", w[3] + k, ""] : !vrai ? o : j ? [j, w[1], h || "", h ? "h" : ""] : h ? [h, "h", n ? (n < 10 && !en ? "0" : "") + n : "", en && n ? "min" : ""] : [n, "min", "", ""];
    if (!v[0] || !vrai || !p.textContent) p.textContent = vrai ? w[0] + t.join("\u00a0").trim() : joue ? w[2] + " " + w[3] + k : "";
    e.classList.toggle("compte--reste", vrai);
    v.forEach(function (x, i) { if (x.textContent != t[i]) x.textContent = t[i]; });
    if (s) {
      if (vrai) s.className = s.className.replace(/\bj\d+/, "j" + Math.min(j, 14));
      s.classList.toggle("eclipse", joue);
    }
    if (m > -120 && m < 144e3 && !d.hidden) a = setTimeout(dire, 60500 - Date.now() % 6e4);
  }
  if (!e) return;
  o = new Date().toLocaleDateString("sv", { timeZone: "Europe/Paris" }).split("-");
  o = d.querySelector('[data-mois="' + o[0] + "-" + o[1] + '"] [data-j="' + +o[2] + '"]');
  if (o) o.className += " est-auj";
  s = e.closest(".scene");
  if (s && !/\bj\d/.test(s.className)) s = 0;
  k = e.getAttribute("data-decompte");
  q = Date.parse(k);
  k = k.slice(11, 16);
  if (en) k = (k.slice(0, 2) % 12 || 12) + k.slice(2) + (k < "12" ? " am" : " pm");
  v = [].slice.call(e.querySelectorAll("b, i"));
  p = v[0] ? e.querySelector("span") : e;
  o = v.map(function (x) { return x.textContent; });
  if (v[0] && !s && !matchMedia("(prefers-reduced-motion: reduce)").matches) a = setTimeout(dire, 1200); else dire();
  d.addEventListener("visibilitychange", dire);
})();

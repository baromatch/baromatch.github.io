/* Piste B, « La feuille de match » : le tableau lit le prochain coup d'envoi dans le bloc du robot (ses <time>), fait
   basculer ses volets une fois, chauffe la lueur selon le temps qui reste, puis se replie en bandeau. Sans script, le
   tableau montre le bloc du robot tel quel. */
(function () {
"use strict";
var doc = document, racine = doc.documentElement, calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
var NB = "\u00a0", P = "Europe/Paris";
function f(o) { o.timeZone = P; return new Intl.DateTimeFormat("fr-FR", o); }
var jourDe = new Intl.DateTimeFormat("en-CA", { timeZone: P, year: "numeric", month: "2-digit", day: "2-digit" });
var heureDe = f({ hour: "2-digit", minute: "2-digit" }), dateDe = f({ weekday: "long", day: "numeric", month: "long" }), nomDe = f({ weekday: "short" });
function ecart(a, b) { return Math.round((Date.parse(jourDe.format(b)) - Date.parse(jourDe.format(a))) / 864e5); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function $(s, d) { return (d || doc).querySelector(s); }
function tous(s, d) { return [].slice.call((d || doc).querySelectorAll(s)); }
function texte(el, t) { if (el) el.textContent = t; }

/* Le jour, dit comme le robot le dit : « ce soir » dès 17 h, « aujourd'hui » avant, « demain », ou la date. */
function quand(t, n) {
  var e = ecart(n, t), d = dateDe.format(t), mot;
  if (e > 1) return { mot: d.split(" ")[0], tete: cap(d), phrase: cap(d) };
  mot = e === 1 ? "demain" : +heureDe.format(t).slice(0, 2) >= 17 ? "ce soir" : "aujourd’hui";
  return { mot: mot, tete: cap(mot) + " · " + d, phrase: cap(mot) + ", " + d };
}
function dans(ms) {
  var m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60), r = m % 60;
  return m < 60 ? m + NB + "min" : h < 48 ? h + NB + "h" + (r ? NB + (r < 10 ? "0" : "") + r : "") : Math.round(h / 24) + NB + "jours";
}

/* Un volet : la moitié haute de l'ancien signe tombe, la moitié basse du nouveau se pose (piste.css). Chaque carte
   compte jusqu'à son chiffre et se pose un peu après sa voisine de gauche. */
function moitie(classe, signe) {
  var s = doc.createElement("span"), b = doc.createElement("b");
  s.className = classe; b.textContent = signe; s.appendChild(b);
  if (classe.charAt(0) === "r") s.appendChild(doc.createElement("i"));
  return s;
}
function volet(carte, cible, rang) {
  var n = calme ? 0 : 2 + rang, t = 140 + rang * 45, suite = ["-"], hauts = [], bas = [], k, x = doc.createDocumentFragment();
  for (k = n - 1; k >= 0; k--) suite.push(String((+cible - k + 10) % 10));
  x.appendChild(moitie("volet__h", cible));
  x.appendChild(moitie("volet__b", n ? "-" : cible));
  for (k = 1; k <= n; k++) {
    var fin = k === n, h = moitie("rabat rabat--h", suite[k - 1]), b = moitie("rabat rabat--b" + (fin ? " rabat--fin" : ""), suite[k]);
    [h, b].forEach(function (el) { var s = el.style; s.setProperty("--t", t + "ms"); s.setProperty("--d1", (fin ? 170 : 70) + "ms"); s.setProperty("--d2", (fin ? 420 : 70) + "ms"); });
    hauts.unshift(h); bas.push(b); t += 70;
  }
  hauts.concat(bas).forEach(function (el) { x.appendChild(el); });
  carte.textContent = ""; carte.appendChild(x);
}

/* L'accueil : le prochain coup d'envoi (ou le match en cours, trois heures au plus). */
var tableau = $("[data-tableau]"), prog = tableau && $("[data-programme]", tableau), le = null, jour = null;
function accueil() {
  var maintenant = Date.now(), suite = $("[data-suite]"), liens = tous(".soir .match", prog), prochain = 0, enCours = 0;
  liens.forEach(function (a) {
    var t = $("time", a), ms = t ? Date.parse(t.getAttribute("datetime")) : NaN;
    if (ms > maintenant) { if (!prochain || ms < prochain) prochain = ms; } else if (maintenant - ms < 108e5) enCours = ms;
  });
  le = prochain || enCours;
  if (!le) return tableau.classList.add("tableau--robot");
  jour = quand(le, maintenant);
  var chiffres = heureDe.format(le).replace(":", ""), ul = $("[data-rangees]"), n = liens.length, autres = $("[data-autres]");
  tous(".volet", $("[data-volets]")).forEach(function (c, i) { volet(c, chiffres.charAt(i), i); });
  /* Les rangées : les matchs du jour, chacun un lien vers sa page. */
  liens.forEach(function (a) { var li = doc.createElement("li"); li.appendChild(a.cloneNode(true)); ul.appendChild(li); });
  tableau.setAttribute("data-n", n);
  if (suite) suite.setAttribute("data-n", n);
  if (n > 1 && autres) {
    autres.innerHTML = "<span class=\"seul-tel\"></span><span class=\"seul-ordi\"></span>";
    texte(autres.firstChild, "+ " + (n - 1) + " autre" + (n > 2 ? "s matchs " : " match ") + jour.mot);
    texte(autres.lastChild, jour.mot === "ce soir" ? "Tous les matchs de ce soir" : "Tous les matchs du jour");
    autres.hidden = false;
  }
  /* La phrase du robot : son jour remis à l'heure ; ce qu'elle dit des bars, sous les rangées. */
  var phrase = $("[data-soir-phrase]", prog);
  if (phrase) {
    var p = phrase.textContent, i = p.search(/\s:\s/), j = p.indexOf(". ");
    if (i > 0) phrase.textContent = jour.phrase + p.slice(i);
    if (j > 0) texte($("[data-note]"), p.slice(j + 2));
  }
  /* La semaine : aujourd'hui marqué, les jours passés éteints. */
  var auj = nomDe.format(maintenant).replace(".", ""), vu = false;
  tous(".sept__jour", prog).forEach(function (c) {
    if (($(".sept__nom", c) || {}).textContent === auj) { c.classList.add("est-aujourdhui"); vu = true; } else if (!vu) c.classList.add("est-passe");
  });
  if (!vu) tous(".est-passe", prog).forEach(function (c) { c.classList.remove("est-passe"); });
  if (suite) suite.appendChild(prog);
  tous(".mini:not(.mini--points)", $("[data-bandeau-heure]")).forEach(function (m, i) { m.textContent = chiffres.charAt(i); });
  texte($("[data-jusqua]"), heureDe.format(le + 18e5));
  dire(maintenant, true);
}
/* Le temps qui reste : au chargement, et quand l'onglet revient ; rien ne s'égrène entre les deux. La lueur : loin du
   coup d'envoi, le papier frais ; une heure avant, l'ambre chaud ; après, la nuit. */
function dire(maintenant, arrivee) {
  var avant = le > maintenant, heure = heureDe.format(le), reste = dans(le - maintenant), r = $("[data-reste]"), lueur = $(".lueur");
  texte($("[data-quand]"), avant ? jour.tete : "En ce moment · " + dateDe.format(maintenant));
  r.innerHTML = avant ? "Coup d’envoi dans <b></b>" : "<b></b>";
  texte($("b", r), avant ? reste : "Le match a commencé");
  texte($("[data-heure-mots]"), avant ? "Coup d’envoi " + jour.mot + " à " + heure + ", dans " + reste + "." : "Le match de " + heure + " a commencé.");
  texte($("[data-bandeau-quand]"), avant ? cap(jour.mot) : "En ce moment");
  texte($("[data-bandeau-reste]"), avant ? "dans " + reste : "le match a commencé");
  if (!lueur) return;
  var chaud = avant ? Math.max(0, Math.min(1, (360 - (le - maintenant) / 6e4) / 300)) : 0;
  var poser = function () { lueur.children[0].style.opacity = chaud.toFixed(3); lueur.children[1].style.opacity = avant ? 0 : 1; };
  if (arrivee && !calme) requestAnimationFrame(function () { requestAnimationFrame(poser); }); else poser();
}
if (prog) {
  accueil();
  if (le) doc.addEventListener("visibilitychange", function () { if (!doc.hidden) dire(Date.now()); });
}

/* Le bandeau : il paraît quand le tableau et ce qui porte l'étape suivante sont sortis de l'écran. */
var bandeau = $("[data-bandeau]");
if (bandeau && window.IntersectionObserver) {
  var guettes = tous("[data-tableau], [data-bandeau-cache]"), vus = guettes.map(function () { return true; });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { vus[guettes.indexOf(e.target)] = e.isIntersecting; });
    var la = vus.indexOf(true) < 0;
    bandeau.classList.toggle("est-la", la); bandeau.inert = !la; racine.classList.toggle("avec-bandeau", la);
  });
  guettes.forEach(function (g) { io.observe(g); });
}

/* Le geste : tenir 1,4 s remplit le bouton ; lâché avant, il se vide. « Réduire les animations » : un appui suffit. */
var bouton = $("[data-maintiens]");
if (bouton) {
  var statut = $("[data-statut]"), tenu = false, minuteur = 0, cl = bouton.classList;
  var fini = function () {
    tenu = false; cl.remove("se-remplit"); cl.add("plein");
    texte(statut, "Place gardée. Démo : rien n’est réservé.");
    texte($(".tenir__mot", bouton), "Place gardée jusqu’à" + NB + $("[data-jusqua]").textContent);
  };
  var commencer = function () {
    if (tenu || cl.contains("plein")) return;
    if (calme) return fini();
    tenu = true; cl.add("se-remplit"); minuteur = setTimeout(fini, 1400);
  };
  var lacher = function (e) {
    if (!tenu) return;
    tenu = false; clearTimeout(minuteur); cl.remove("se-remplit");
    if (e.type !== "pointercancel") texte(statut, "Trop tôt. Maintiens jusqu’au bout.");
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

/* Le film : son pilote (film-soir.js) n'est demandé que quand le cadre approche, après le chargement de la page. */
var ecran = $("[data-film]");
if (ecran && window.IntersectionObserver) {
  var proche = new IntersectionObserver(function (es) {
    if (!es[0].isIntersecting) return;
    proche.disconnect();
    var js = doc.createElement("script"); js.src = "/.labo/piste-b/film-soir.js"; doc.body.appendChild(js);
  }, { rootMargin: "300px 0px" });
  addEventListener("load", function () { setTimeout(function () { proche.observe(ecran); }, 200); });
}
})();

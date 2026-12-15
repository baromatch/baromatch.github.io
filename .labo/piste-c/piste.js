/* Baromatch, piste C — l'accueil. La page connaît l'heure : elle lit les matchs du robot (ses <time datetime>) et dit
   « Ce soir à Paris · 3 matchs · coup d'envoi 21:00, dans 2 h 18 » ; l'horloge de la salle part de maintenant et
   tourne jusqu'au coup d'envoi. Le film arrive tard, avec son bouton pause. Plus bas, le geste « Maintiens ».
   Sans ce script : la phrase du robot, la salle à 18:42. (Le regard au pointeur est dans camera.js.) */
(function () {
"use strict";
var doc = document;
var mm = function (q) { return window.matchMedia(q).matches; };
var calme = mm("(prefers-reduced-motion: reduce)");
var econome = !!(navigator.connection && navigator.connection.saveData);

/* ---------- L'heure ---------- */
var deux = function (n) { return (n < 10 ? "0" : "") + n; };
var hm = function (m) { m = ((m % 1440) + 1440) % 1440; return deux(Math.floor(m / 60)) + ":" + deux(m % 60); };
var duree = function (m) { return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + deux(m % 60); };
var paris = (function () {
  try {
    var f = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    return function (d) { var p = {}; f.formatToParts(d).forEach(function (x) { p[x.type] = x.value; }); return { jour: p.year + p.month + p.day, min: +p.hour * 60 + +p.minute }; };
  } catch (e) { return null; }
})();

function direLHeure() {
  if (!paris) return;
  var maintenant = new Date();
  var ici = paris(maintenant);
  var demain = paris(new Date(maintenant.getTime() + 864e5)).jour;
  var matchs = [].map.call(doc.querySelectorAll("#ce-soir .soir time[datetime]"), function (t) { return new Date(t.getAttribute("datetime")); })
    .filter(function (d) { return !isNaN(d); }).sort(function (a, b) { return a - b; });
  if (!matchs.length) return;
  var premier = paris(matchs[0]);
  var leJour = matchs.filter(function (d) { return paris(d).jour === premier.jour; });
  var n = leJour.length + " match" + (leJour.length > 1 ? "s" : "");
  var avenir = leJour.filter(function (d) { return d > maintenant; });
  var prochain = avenir.length ? paris(avenir[0]) : null;
  var ligne = null;
  var rel = premier.jour === ici.jour ? (premier.min >= 1020 ? "Ce soir" : "Aujourd’hui") : premier.jour === demain ? "Demain" : null;
  if (premier.jour === ici.jour && prochain) {
    var reste = Math.max(1, Math.round((avenir[0] - maintenant) / 6e4));
    ligne = rel + " à Paris · " + n + " · coup d’envoi " + hm(prochain.min) + ", <b>dans " + duree(reste) + "</b>";
  } else if (premier.jour === ici.jour) {
    ligne = rel + " à Paris · " + n + " · coup d’envoi " + hm(premier.min) + ", <b>en ce moment</b>";
  } else if (rel) {
    ligne = rel + " · " + n + " · coup d’envoi " + hm(premier.min);
  }
  var lien = doc.querySelector("[data-horaire]");
  if (lien && ligne) lien.innerHTML = ligne;
  /* La phrase du robot dit le jour à l'heure où il l'a écrite ; si l'horloge la contredit, le premier mot suit l'horloge. */
  var phrase = doc.querySelector("[data-soir-phrase]");
  if (phrase && rel && phrase.firstChild && phrase.firstChild.nodeType === 3) {
    phrase.firstChild.nodeValue = phrase.firstChild.nodeValue.replace(/^(Demain|Ce soir|Aujourd’hui|Aujourd'hui)(?=,)/, rel);
  }
  /* L'horloge de la salle : de maintenant au coup d'envoi, en cinq crans ; l'écran du fond affiche l'heure du match. */
  if (!prochain) return;
  var a = ici.min, b = prochain.min, crans = [a];
  [0.28, 0.55, 0.8].forEach(function (k) {
    var m = Math.round((a + (b - a) * k) / 5) * 5;
    crans.push(Math.min(b - 1, Math.max(crans[crans.length - 1] + 1, m)));
  });
  crans.push(b);
  var rouleau = doc.querySelectorAll("[data-rouleau] span");
  if (rouleau.length === 5 && b - a >= 5) crans.forEach(function (m, i) { rouleau[i].textContent = hm(m); });
  [].forEach.call(doc.querySelectorAll("[data-envoi]"), function (e) { e.textContent = "coup d’envoi " + hm(b); });
  [].forEach.call(doc.querySelectorAll("[data-ecran-heure]"), function (e) { e.textContent = hm(b); });
}
direLHeure();
doc.addEventListener("visibilitychange", function () { if (!doc.hidden) direLHeure(); });

/* ---------- Le film : chargé quand il approche, après le premier affichage ; jamais tout seul en économie de données ---------- */
var video = doc.getElementById("film");
var bouton = doc.getElementById("film-lecture");
if (video && bouton) {
  var icone = bouton.querySelector("path");
  var arrete = calme || econome, charge = false;
  var dire = function () {
    bouton.setAttribute("aria-label", video.paused ? "Lire le film" : "Mettre le film en pause");
    icone.setAttribute("d", video.paused ? "M7 4.5v15l12-7.5z" : "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z");
  };
  var charger = function () { if (!charge) { charge = true; video.src = video.getAttribute("data-film"); } };
  var lire = function () { charger(); var p = video.play(); if (p && p.catch) p.catch(function () { video.controls = true; bouton.hidden = true; }); };
  bouton.hidden = false;
  dire();
  video.addEventListener("play", dire);
  video.addEventListener("pause", dire);
  bouton.addEventListener("click", function () { if (video.paused) { arrete = false; lire(); } else { arrete = true; video.pause(); } });
  doc.addEventListener("visibilitychange", function () { if (doc.hidden) video.pause(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (x) {
      if (x[0].isIntersecting) { if (!video.poster) video.poster = video.getAttribute("data-affiche"); }
    }, { rootMargin: "240px 0px" }).observe(video);
    new IntersectionObserver(function (x) {
      if (!x[0].isIntersecting) video.pause();
      else if (!arrete) lire();
    }, { threshold: 0.5 }).observe(video);
  }
}

/* ---------- Plus bas, l'accueil actuel : le geste « Maintiens » (1,4 s) et la date du sous-bock ---------- */
var tenir = doc.querySelector("[data-maintiens]");
if (tenir) {
  var statut = doc.querySelector("[data-statut]");
  var mot = tenir.querySelector(".tenir__mot");
  var minuteur = 0, tenu = false;
  var fini = function () {
    tenu = false;
    tenir.classList.remove("se-remplit");
    tenir.classList.add("plein");
    statut.textContent = "Place gardée. Démo : rien n’est réservé.";
    if (mot) mot.textContent = "Place gardée jusqu’à 21:30";
  };
  var commencer = function () {
    if (tenu || tenir.classList.contains("plein")) return;
    if (calme) return fini();
    tenu = true;
    tenir.classList.add("se-remplit");
    minuteur = setTimeout(fini, 1400);
  };
  var lacher = function (e) {
    if (!tenu) return;
    tenu = false;
    clearTimeout(minuteur);
    tenir.classList.remove("se-remplit");
    if (!e || e.type !== "pointercancel") statut.textContent = "Trop tôt. Maintiens jusqu’au bout.";
  };
  tenir.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    if (tenir.setPointerCapture) tenir.setPointerCapture(e.pointerId);
    commencer();
  });
  ["pointerup", "pointercancel", "lostpointercapture", "blur"].forEach(function (t) { tenir.addEventListener(t, lacher); });
  tenir.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  tenir.addEventListener("keydown", function (e) { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); commencer(); } });
  tenir.addEventListener("keyup", function (e) { if (e.key === " " || e.key === "Enter") lacher(e); });
}
var jour = doc.querySelector("[data-jour]");
if (jour) { try { jour.textContent = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Paris" }).format(new Date()); } catch (e) {} }

})();

/* Les deux films de l'accueil. accueil.js appelle ce fichier (et films-3d.css) après le premier geste du visiteur, quand une boîte
   approche de l'écran. Chaque boîte [data-film] a sa taille et ses mots (role="img", « Exemple : … ») dans la page ; ici on y met :
   - l'image fixe (AVIF, sinon WebP), toujours ;
   - puis le film (WebM d'abord, MP4 ensuite ; la version de 360 px au téléphone), muet, en boucle, qui joue seulement quand sa
     boîte est à l'écran et l'onglet visible, et un bouton pause (le film dure 7 s : plus de 5 s sans pause, jamais) ;
   - « Réduire les animations » : l'image fixe seule, ni film ni bouton ;
   - économie de données : l'image fixe, et le film seulement au toucher du bouton « lancer ».
   La pause s'arrête sur une image nette : img/film-3d/arrets-sur-image.json donne les fenêtres où le héros ne bouge pas. */
(function () {
"use strict";
var doc = document, DIR = "/img/film-3d/", FPS = 24;
var calme = matchMedia("(prefers-reduced-motion: reduce)");
var eco = !!(navigator.connection && navigator.connection.saveData);
var petit = matchMedia("(max-width: 600px)").matches;
var arrets = null; /* { fps, frames, "sous-bock-9x16": [[1, 14], ...], ... } */
var demande = null;

function el(nom, attrs, parent) {
  var e = doc.createElement(nom);
  Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
  if (parent) parent.appendChild(e);
  return e;
}
function fenetres() {
  if (!demande) {
    demande = fetch(DIR + "arrets-sur-image.json").then(function (r) { return r.json(); }).then(function (j) { arrets = j; }, function () {});
  }
  return demande;
}
/* L'image nette la plus proche de l'instant t (en secondes) : dans une fenêtre, ou au bord de la plus proche. */
function netteProche(nom, t) {
  var liste = arrets && arrets[nom];
  if (!liste) return t;
  var fps = arrets.fps || FPS, n = arrets.frames || 168;
  var f = Math.min(n, Math.max(1, Math.floor(t * fps) + 1)), meilleure = f, ecart = Infinity;
  liste.forEach(function (w) {
    var c = f < w[0] ? w[0] : f > w[1] ? w[1] : f, d = Math.abs(c - f);
    if (d < ecart) { ecart = d; meilleure = c; }
  });
  return (meilleure - 0.5) / fps;
}

/* Les mots de la boîte disent ce qu'on voit : avec « Réduire les animations », une image fixe, pas un film. */
function dire(etat) {
  var m = etat.cadre, a = m.getAttribute("data-mots") || m.getAttribute("aria-label");
  m.setAttribute("data-mots", a);
  m.setAttribute("aria-label", calme.matches ? a.replace("un film de sept secondes, sans son.", "une image fixe, tirée d’un film de sept secondes.") : a);
}

function monter(film) {
  var nom = film.getAttribute("data-film"), cadre = film.querySelector(".bobine__cadre");
  if (!nom || !cadre || film.hasAttribute("data-film-pret")) return;
  film.setAttribute("data-film-pret", "");
  var etat = { film: film, nom: nom, cadre: cadre, video: null, bouton: null, vu: false, arrete: false, lance: !eco };
  dire(etat);

  /* L'image fixe : AVIF, sinon WebP. */
  var picture = el("picture", { "aria-hidden": "true" }, cadre);
  el("source", { type: "image/avif", srcset: DIR + nom + "-affiche.avif" }, picture);
  var carre = nom.indexOf("1x1") > 0;
  el("img", { src: DIR + nom + "-affiche.webp", alt: "", width: "720", height: carre ? "720" : "1280", decoding: "async" }, picture);

  if (calme.matches) return etat;
  suite(etat);
  return etat;
}

function suite(etat) {
  var film = etat.film;
  if (eco && !etat.lance) {
    /* Économie de données : le film ne se charge qu'au toucher. */
    film.classList.add("a-lancer");
    bouton(etat, "Lancer le film");
    return;
  }
  film.classList.remove("a-lancer");
  if (!etat.video) fabriquer(etat);
  bouton(etat, "Mettre le film en pause");
  regler(etat);
}

function bouton(etat, mot) {
  if (!etat.bouton) {
    var b = el("button", { type: "button", "class": "bobine__bouton" });
    el("span", { "class": "bobine__icone", "aria-hidden": "true" }, b);
    b.addEventListener("click", function () { basculer(etat); });
    etat.film.querySelector(".bobine__boite").appendChild(b);
    etat.bouton = b;
  }
  etat.bouton.setAttribute("aria-label", mot);
}

function fabriquer(etat) {
  var v = el("video", { muted: "", playsinline: "", loop: "", preload: "none", "aria-hidden": "true", tabindex: "-1", disablepictureinpicture: "", disableremoteplayback: "" });
  v.muted = true; v.defaultMuted = true; v.loop = true;
  var base = DIR + etat.nom + (petit ? "-360" : "");
  el("source", { src: base + ".webm", type: "video/webm" }, v);
  el("source", { src: base + ".mp4", type: "video/mp4" }, v);
  v.addEventListener("playing", function () { etat.cadre.classList.add("joue"); });
  etat.cadre.appendChild(v);
  etat.video = v;
  fenetres();
}

function jouer(etat) {
  var v = etat.video;
  if (!v || etat.arrete || !etat.vu || doc.hidden || calme.matches) return;
  var p = v.play();
  if (p && p.catch) p.catch(function () { /* lecture refusée : le bouton dit « Relancer », un toucher suffit */
    if (!etat.video) return;
    etat.arrete = true; etat.film.classList.add("en-pause");
    if (etat.bouton) etat.bouton.setAttribute("aria-label", "Relancer le film");
  });
}
function arreter(etat) { if (etat.video) etat.video.pause(); }
function regler(etat) { if (etat.vu && !etat.arrete && !doc.hidden) jouer(etat); else arreter(etat); }

function basculer(etat) {
  if (!etat.lance) { /* le premier toucher, en économie de données */
    etat.lance = true; etat.vu = true; etat.arrete = false;
    suite(etat); etat.film.classList.remove("en-pause"); jouer(etat);
    return;
  }
  var v = etat.video;
  if (!v) return;
  if (etat.arrete) {
    etat.arrete = false; etat.film.classList.remove("en-pause");
    etat.bouton.setAttribute("aria-label", "Mettre le film en pause");
    jouer(etat);
  } else {
    etat.arrete = true; v.pause();
    var t = v.currentTime || 0;
    try { v.currentTime = netteProche(etat.nom, t); } catch (e) {}
    etat.film.classList.add("en-pause");
    etat.bouton.setAttribute("aria-label", "Relancer le film");
  }
}

/* Plus de film quand « Réduire les animations » s'allume ; il revient quand il s'éteint. */
function demonter(etat) {
  arreter(etat);
  if (etat.video) { etat.video.remove(); etat.video = null; }
  if (etat.bouton) { etat.bouton.remove(); etat.bouton = null; }
  etat.cadre.classList.remove("joue"); etat.film.classList.remove("en-pause", "a-lancer");
  etat.arrete = false;
}

var tous = [];
/* Le code ne touche aux boîtes qu'une fois films-3d.css appliqué : l'image n'arrive jamais dans une boîte sans sa feuille. */
var feuille = doc.querySelector('link[href="/films-3d.css"]');
function pret(f) { if (!feuille || feuille.sheet) f(); else feuille.addEventListener("load", f); }
pret(function () {
tous = [].map.call(doc.querySelectorAll("[data-film]"), monter).filter(Boolean);
if (window.IntersectionObserver) {
  var vue = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (e) {
      tous.forEach(function (etat) {
        if (etat.film !== e.target) return;
        etat.vu = e.isIntersecting;
        if (etat.video) regler(etat);
      });
    });
  }, { threshold: 0.35 });
  tous.forEach(function (etat) { vue.observe(etat.film); });
}
});
doc.addEventListener("visibilitychange", function () { tous.forEach(function (etat) { if (etat.video) regler(etat); }); });
function changement() {
  tous.forEach(function (etat) { dire(etat); if (calme.matches) demonter(etat); else suite(etat); });
}
if (calme.addEventListener) calme.addEventListener("change", changement); else if (calme.addListener) calme.addListener(changement);
})();

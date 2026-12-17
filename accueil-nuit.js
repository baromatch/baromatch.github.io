// L’accueil, la nuit (« Ici. ») : l’amorce, chargée avec la page : elle décide si la scène
// 3D peut tourner, puis la charge après le premier affichage et seulement quand elle est à l'écran. Sinon, l'image fixe
// de la même scène reste : la page est entière sans elle (mouvement réduit, économie de données, petite mémoire, sans
// WebGL). La scène elle-même revient à l'image si sa première seconde tourne sous 30 images par seconde.
const racine = document.documentElement;
const scene = document.querySelector('[data-scene]');
const parcours = document.querySelector('[data-parcours]');
const pause = document.querySelector('[data-pause]');
const params = new URLSearchParams(location.search);
// L'en-tête est posé sur la scène : si le texte agrandi le fait passer sur plusieurs lignes, le titre descend d'autant.
const tete = document.querySelector('.entete');
// Le texte agrandi (200 %) se lit à la taille de la police de la page : le premier écran se resserre (b.css, .grand).
new ResizeObserver(() => { const h = tete.offsetHeight; if (h > 104) racine.style.setProperty('--tete', `${h}px`); else racine.style.removeProperty('--tete'); racine.classList.toggle('grand', parseFloat(getComputedStyle(racine).fontSize) >= 24); }).observe(tete);

const raisonDeRester = () => {
  if (params.has('fixe')) return 'demande';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 'mouvement';
  if (navigator.connection && navigator.connection.saveData) return 'donnees';
  // Chrome arrondit la mémoire (un téléphone de 4 ou 6 Go dit 4) ; une valeur absente compte comme suffisante.
  const memoire = navigator.deviceMemory;
  if (typeof memoire === 'number' && memoire < 4) return 'memoire';
  if (!('WebGLRenderingContext' in window)) return 'webgl';
  return '';
};
// Sans la 3D, l'image fixe suit le récit : chaque temps montre son plan (les toits, la vitrine, la porte, la salle).
// L'image d'un temps ne se charge qu'à son arrivée au milieu de l'écran, jamais avec la page.
const affiche = scene.querySelector('[data-affiche]');
const plans = { ici: 'ici', match: 'toits', ville: 'vitrine', place: 'porte', envoi: 'salle' };
let plan = 'ici', montre = 'ici';
const montrer = () => {
  if (racine.dataset.scene !== 'fixe' || plan === montre) return;
  montre = plan;
  for (const s of affiche.querySelectorAll('source')) s.srcset = `/img/accueil/${plan}-1600x1000.webp`;
  affiche.querySelector('img').src = `/img/accueil/${plan}-780x1688.webp`;
};
const temps = new IntersectionObserver((liste) => {
  for (const v of liste) if (v.isIntersecting) plan = plans[v.target.dataset.temps];
  montrer();
}, { rootMargin: '-50% 0px -50% 0px' });
document.querySelectorAll('[data-temps]').forEach((t) => temps.observe(t));
const rester = (raison) => {
  racine.dataset.scene = 'fixe';
  racine.dataset.raison = raison;
  montrer();
};
// La pause a une seule place, fixe, dans la bande de nuit sur la ligne du logo (b.css) : rien à suivre ici.
// L’avancée du parcours, de 0 (les toits) à 1 (la salle du bar, face à l’écran), lue au défilement.
const avancee = () => {
  const r = parcours.getBoundingClientRect();
  const course = r.height - innerHeight;
  return course > 0 ? Math.min(1, Math.max(0, -r.top / course)) : 0;
};

// « Maintiens » : le geste de l'appli, en exemple. Tenu 0,9 s, la place est gardée et l'ambre passe du bouton à la
// lampe de ta table ; au clavier et au lecteur d'écran, un appui suffit. Jamais deux ambres à la fois : tant qu'un
// bouton ambre (« Me prévenir ») est à l'écran, la lampe garde sa lumière chaude.
let scene3d = null, gardee = false, tenue = 0;
const bouton = document.querySelector('[data-garde]'), dit = document.querySelector('[data-garde-dit]');
const garder = () => {
  if (gardee) return;
  gardee = true; clearTimeout(tenue);
  bouton.classList.remove('appuye'); bouton.classList.add('garde--fait'); bouton.setAttribute('aria-disabled', 'true');
  bouton.querySelector('span').textContent = 'Place gardée';
  // « Place gardée » se voit une fois (sur le bouton) ; la ligne dessous le dit au lecteur d'écran, puis l'exemple.
  const lu = document.createElement('span'); lu.className = 'visuellement-cache'; lu.textContent = 'Place gardée. ';
  dit.replaceChildren(lu, 'Exemple : rien n’est réservé.');
  if (scene3d) scene3d.garder(true);
};
const lacher = () => { clearTimeout(tenue); bouton.classList.remove('appuye'); };
bouton.addEventListener('pointerdown', (e) => {
  if (gardee || e.button > 0) return;
  bouton.setPointerCapture?.(e.pointerId); bouton.classList.add('appuye');
  // « Réduire les animations » : un appui suffit, tout de suite (un délai nul serait annulé par le doigt qui se lève).
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { garder(); return; }
  tenue = setTimeout(garder, 900);
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => bouton.addEventListener(n, lacher));
bouton.addEventListener('click', (e) => { if (e.detail === 0) garder(); });
bouton.addEventListener('contextmenu', (e) => e.preventDefault());
const ambresVus = new Set();
const vigie = new IntersectionObserver((es) => {
  es.forEach((e) => (e.isIntersecting ? ambresVus.add(e.target) : ambresVus.delete(e.target)));
  if (scene3d) scene3d.ambre(!ambresVus.size);
});
document.querySelectorAll('.bouton, .attente__bouton').forEach((b) => vigie.observe(b));

const raison = raisonDeRester();
if (raison) rester(raison);
else {
  const demarrer = () => import('/accueil-scene.js')
    .then((m) => m.demarrer({ scene, avancee, pause, rester, affiche: params.get('affiche'), preuve: params.has('preuve'), film: params.has('film') }))
    .then((s) => { if (!s) return; scene3d = s; s.ambre(!ambresVus.size); s.garder(gardee); if (params.has('preuve')) window.__b = s; })
    .catch(() => rester('erreur'));
  const aLEcran = () => {
    const io = new IntersectionObserver((vus) => {
      if (vus.some((v) => v.isIntersecting)) { io.disconnect(); demarrer(); }
    });
    io.observe(scene);
  };
  const auRepos = () => (window.requestIdleCallback || ((f) => setTimeout(f, 1)))(aLEcran, { timeout: 500 });
  // Après le premier affichage (vrai, lu dans la page), puis après le chargement, puis au repos.
  const apresLAffichage = () => {
    if (performance.getEntriesByName('first-contentful-paint').length) { auRepos(); return; }
    new PerformanceObserver((liste, o) => { o.disconnect(); auRepos(); }).observe({ type: 'paint' });
  };
  if (document.readyState === 'complete') apresLAffichage();
  else addEventListener('load', apresLAffichage, { once: true });
}

// L'écran de démonstration, plus bas que le premier écran : son image ne part qu'après le chargement de la page.
const plusTard = () => document.querySelectorAll('img[data-src]').forEach((i) => { i.srcset = i.dataset.srcset || ''; i.src = i.dataset.src; });
if (document.readyState === 'complete') plusTard(); else addEventListener('load', plusTard, { once: true });
// Un soir sans match : le bloc du robot montre déjà le prochain jour (« Demain », ou sa date) ; la ligne au-dessus le
// dit, lue dans le bloc lui-même (le jour de son premier coup d'envoi, à l'heure de Paris), jamais dans une date écrite.
const premier = document.querySelector('[data-tableau] [data-reste]');
if (premier) {
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
  if (jour.format(new Date(premier.dataset.coupDEnvoi)) > jour.format(new Date())) {
    document.querySelector('[data-aucun]').hidden = false;
    document.querySelector('[data-tableau]').classList.add('tableau--demain');
  }
}

// La liste d’attente (#attente) : le formulaire part tel quel à Formspree, sans script. /main.js (l’envoi sans quitter
// la page, ses messages, « Corriger l’adresse ») ne vient qu’à l’approche du formulaire ou au premier geste dessus : il
// n’alourdit pas le premier chargement. Envoyé avant son arrivée, le formulaire l’attend, puis part par lui.
const formulaire = document.querySelector('form[data-attente]');
if (formulaire) {
  let pret = false, charge = null;
  const charger = () => (charge ??= new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = '/main.js';
    s.onload = () => { pret = true; ok(); };
    s.onerror = ko;
    document.body.append(s);
  }));
  const pres = new IntersectionObserver((vus) => { if (vus.some((v) => v.isIntersecting)) { pres.disconnect(); charger(); } }, { rootMargin: '100% 0px' });
  pres.observe(formulaire);
  ['focusin', 'pointerdown'].forEach((n) => formulaire.addEventListener(n, () => { charger(); }, { once: true }));
  formulaire.addEventListener('submit', (e) => {
    if (pret) return;
    e.preventDefault();
    charger().then(() => formulaire.requestSubmit(), () => formulaire.submit());
  });
}

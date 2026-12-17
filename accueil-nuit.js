// L’accueil de nuit, l’amorce : la scène 3D seulement si elle peut tourner, après le premier affichage et à l’écran ;
// sinon l’image fixe (mouvement réduit, économie de données, petite mémoire, sans WebGL, texte agrandi, trop lente).
const racine = document.documentElement;
const scene = document.querySelector('[data-scene]');
const parcours = document.querySelector('[data-parcours]');
const pause = document.querySelector('[data-pause]');
const params = new URLSearchParams(location.search);
// L’en-tête est posé sur la scène : le titre descend d’autant ; .grand : le texte agrandi (24 px et plus).
const tete = document.querySelector('.entete');
new ResizeObserver(() => { const h = tete.offsetHeight; if (h > 104) racine.style.setProperty('--tete', `${h}px`); else racine.style.removeProperty('--tete'); racine.classList.toggle('grand', parseFloat(getComputedStyle(racine).fontSize) >= 24); }).observe(tete);

// La page a quitté son haut : la bande de la pause devient opaque, et l’en-tête glisse dessous (accueil-nuit.css).
const defile = () => racine.classList.toggle('defile', scrollY > 2);
addEventListener('scroll', defile, { passive: true });
defile();
// Une pastille « Exemple » à la vue : celle du temps qui tient le milieu de l’écran (accueil-nuit.css).
racine.classList.add('une-pastille');
const milieu = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('temps--vu', e.isIntersecting)), { rootMargin: '-50% 0px' });
document.querySelectorAll('[data-temps]').forEach((t) => milieu.observe(t));
// Le slogan du pied se coupe à ses points ; une ligne ne finit jamais par « · » (le point tient au mot qui le suit).
const sansLiens = (sel, f) => document.querySelectorAll(sel).forEach((p) => { if (!p.children.length) p.textContent = f(p.textContent); });
sansLiens('.pied__slogan', (t) => t.replace(/(?<!\.) /g, '\u00a0'));
sansLiens('.pied__etat, .ici__etat', (t) => t.replace(/ · /g, ' ·\u00a0'));

const raisonDeRester = () => {
  if (params.has('fixe')) return 'demande';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 'mouvement';
  // Le texte agrandi (24 px et plus) : le texte mène la page, l’image fixe reste.
  if (parseFloat(getComputedStyle(racine).fontSize) >= 24) return 'texte';
  if (navigator.connection && navigator.connection.saveData) return 'donnees';
  const memoire = navigator.deviceMemory;
  if (typeof memoire === 'number' && memoire < 4) return 'memoire';
  if (!('WebGLRenderingContext' in window)) return 'webgl';
  return '';
};
// Sans la 3D, l'image fixe suit le récit : chaque temps montre son plan (les toits, la vitrine, la porte, la salle).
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
// L’avancée du parcours, de 0 (les toits) à 1 (la salle), lue au défilement.
const avancee = () => {
  const r = parcours.getBoundingClientRect();
  const course = r.height - innerHeight;
  return course > 0 ? Math.min(1, Math.max(0, -r.top / course)) : 0;
};

// « Maintiens », en exemple : tenu 0,9 s, la place est gardée, l’ambre passe à ta lampe (jamais deux ambres à la vue) ;
// au clavier, au lecteur d’écran et avec « Réduire les animations », un appui suffit.
let scene3d = null, gardee = false, tenue = 0;
const bouton = document.querySelector('[data-garde]'), dit = document.querySelector('[data-garde-dit]');
const garder = () => {
  if (gardee) return;
  gardee = true; clearTimeout(tenue);
  bouton.classList.remove('appuye'); bouton.classList.add('garde--fait'); bouton.setAttribute('aria-disabled', 'true');
  bouton.querySelector('span').textContent = 'Place gardée';
  const lu = document.createElement('span'); lu.className = 'visuellement-cache'; lu.textContent = 'Place gardée. ';
  dit.replaceChildren(lu, 'Exemple : rien n’est réservé.');
  if (scene3d) scene3d.garder(true);
};
const lacher = () => { clearTimeout(tenue); bouton.classList.remove('appuye'); };
bouton.addEventListener('pointerdown', (e) => {
  if (gardee || e.button > 0) return;
  bouton.setPointerCapture?.(e.pointerId); bouton.classList.add('appuye');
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
// La veille d’un jour de matchs : « Aucun match annoncé ce soir », lu dans le bloc du robot (son premier coup d’envoi).
const premier = document.querySelector('[data-tableau] [data-reste]');
if (premier) {
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
  if (jour.format(new Date(premier.dataset.coupDEnvoi)) > jour.format(new Date())) {
    document.querySelector('[data-aucun]').hidden = false;
    document.querySelector('[data-tableau]').classList.add('tableau--demain');
  }
}

// La liste d’attente part sans script (Formspree) ; /main.js ne vient qu’à son approche ou au premier geste dessus,
// pas au premier chargement. Envoyée avant, elle l’attend, puis part par lui.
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

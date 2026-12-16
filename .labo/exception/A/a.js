// Direction A « Entre. », l'amorce (chargée au premier affichage, quelques centaines d'octets) : elle décide si la scène
// 3D peut tourner, puis la charge après le premier affichage et seulement quand elle est à l'écran. Sinon, l'image fixe
// de la même scène reste : la page est entière sans elle (mouvement réduit, économie de données, petite mémoire, sans
// WebGL). La scène elle-même revient à l'image si sa première seconde tourne sous 30 images par seconde.
const racine = document.documentElement;
const scene = document.querySelector('[data-scene]');
const parcours = document.querySelector('[data-parcours]');
const pause = document.querySelector('[data-pause]');
const params = new URLSearchParams(location.search);
// L'en-tête est posé sur la scène : si le texte agrandi le fait passer sur plusieurs lignes, le titre descend d'autant.
const tete = document.querySelector('.tete');
new ResizeObserver(() => { const h = tete.offsetHeight; if (h > 104) racine.style.setProperty('--tete', `${h}px`); else racine.style.removeProperty('--tete'); }).observe(tete);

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
const rester = (raison) => {
  racine.dataset.scene = 'fixe';
  racine.dataset.raison = raison;
};
// L'avancée du parcours, de 0 (la rue) à 1 (la fin de la salle), lue au défilement.
const avancee = () => {
  const r = parcours.getBoundingClientRect();
  const course = r.height - innerHeight;
  return course > 0 ? Math.min(1, Math.max(0, -r.top / course)) : 0;
};

let scene3d = null;
// Sans la 3D, l'image fixe suit le récit : chaque temps montre son plan (la rue, la salle, ta table, le coup d'envoi).
const affiche = scene.querySelector('[data-affiche]');
const plans = { rue: 'rue', vitrine: 'rue', salle: 'salle', table: 'table', envoi: 'envoi' };
const vus = new IntersectionObserver((liste) => {
  for (const v of liste) {
    if (!v.isIntersecting || racine.dataset.scene !== 'fixe') continue;
    const nom = plans[v.target.dataset.temps];
    for (const s of affiche.querySelectorAll('source')) s.srcset = `img/${nom}-1600x1000.webp`;
    affiche.querySelector('img').src = `img/${nom}-780x1688.webp`;
  }
}, { threshold: 0.5 });
document.querySelectorAll('[data-temps]').forEach((t) => vus.observe(t));
// La pause reste à portée : hors du premier écran, elle flotte tant que le parcours est à l'écran.
let seuilVu = true, parcoursVu = true;
const flotter = () => pause.classList.toggle('bas__pause--flotte', !seuilVu && parcoursVu);
new IntersectionObserver(([v]) => { seuilVu = v.isIntersecting; flotter(); }).observe(document.querySelector('.temps--seuil'));
new IntersectionObserver(([v]) => { parcoursVu = v.isIntersecting; flotter(); }).observe(parcours);
// « Maintiens » : le geste de l'appli, en exemple. Tenu 0,9 s, la place est gardée et l'ambre passe du bouton à la lampe.
const bouton = document.querySelector('[data-maintiens]');
const dit = document.querySelector('[data-maintiens-dit]');
let tenue = 0;
const garde = () => {
  if (bouton.classList.contains('maintiens--fait')) return;
  bouton.classList.remove('appuye'); bouton.classList.add('maintiens--fait');
  bouton.querySelector('span').textContent = 'Ta place est gardée';
  dit.textContent = 'Exemple : ta place est gardée, la lampe de ta table s’allume.';
  if (scene3d) scene3d.garder(true);
};
const lacher = () => { clearTimeout(tenue); bouton.classList.remove('appuye'); };
bouton.addEventListener('pointerdown', (e) => {
  if (bouton.classList.contains('maintiens--fait')) return;
  bouton.setPointerCapture?.(e.pointerId); bouton.classList.add('appuye');
  tenue = setTimeout(garde, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900);
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => bouton.addEventListener(n, lacher));
bouton.addEventListener('click', (e) => { if (e.detail === 0) garde(); }); // clavier et lecteur d'écran : un appui
bouton.addEventListener('contextmenu', (e) => e.preventDefault());

const raison = raisonDeRester();
if (raison) rester(raison);
else {
  const demarrer = () => import('./scene.js')
    .then((m) => m.demarrer({ scene, avancee, pause, rester, affiche: params.get('affiche'), preuve: params.has('preuve'), film: params.has('film') }))
    .then((api) => { scene3d = api; })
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

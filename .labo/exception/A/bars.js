// « Pour les bars » de A : la même salle que l'accueil, vue de l'intérieur, au premier écran ; la même amorce que a.js
// (la scène part après le premier affichage, à l'écran seulement ; sinon l'image fixe de la même salle reste).
const racine = document.documentElement;
const scene = document.querySelector('.ouverture-a [data-scene]');
const pause = document.querySelector('[data-pause]');
const params = new URLSearchParams(location.search);
const avancee = () => 0.55; // la salle
// La feuille du reste de la page (ce qu'on ne voit qu'en descendant) arrive après le premier écran.
for (const l of document.querySelectorAll('link[data-plus-tard]')) l.media = 'all';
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

const raison = raisonDeRester();
if (raison) rester(raison);
else {
  const demarrer = () => import('./scene.js')
    .then((m) => m.demarrer({ scene, avancee, pause, rester, affiche: params.get('affiche'), preuve: params.has('preuve'), film: params.has('film') }))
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

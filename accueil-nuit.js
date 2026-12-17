// L’accueil de nuit : la scène 3D si elle peut tourner, après le premier affichage ; sinon l’image fixe.
const racine = document.documentElement;
const scene = document.querySelector('[data-scene]');
const parcours = document.querySelector('[data-parcours]');
const pause = document.querySelector('[data-pause]');
const params = new URLSearchParams(location.search);
const tete = document.querySelector('.entete');
new ResizeObserver(() => { const h = tete.offsetHeight; if (h > 104) racine.style.setProperty('--tete', `${h}px`); else racine.style.removeProperty('--tete'); racine.classList.toggle('grand', parseFloat(getComputedStyle(racine).fontSize) >= 24); }).observe(tete);

const defile = () => racine.classList.toggle('defile', scrollY > 2);
addEventListener('scroll', defile, { passive: true });
defile();
racine.classList.add('une-pastille');
const tous = [...document.querySelectorAll('[data-temps]')];
// Scène vivante : « Exemple » au-dessus de sa carte, sinon dessous, jamais sur son texte.
const bande = document.querySelector('.bande');
const milieu = () => tous.forEach((t) => {
  const r = t.getBoundingClientRect(), vu = r.top <= innerHeight / 2 && r.bottom > innerHeight / 2;
  t.classList.toggle('temps--vu', vu);
  const e = t.querySelector('.temps__exemple'), c = t.querySelector('.recit');
  if (!vu || !e || !c || racine.dataset.scene !== 'vivante') return;
  const k = c.getBoundingClientRect(), h = e.offsetHeight + 8, b = bande.getBoundingClientRect().bottom + 4, bas = innerHeight - 82 - h;
  e.style.setProperty('--y', `${k.top - h >= b ? Math.min(k.top - h, bas) : k.bottom + h <= innerHeight - 90 ? Math.max(k.bottom + 8, b) : bas}px`);
});
addEventListener('scroll', milieu, { passive: true }); addEventListener('resize', milieu); milieu();
const sansLiens = (sel, f) => document.querySelectorAll(sel).forEach((p) => { if (!p.children.length) p.textContent = f(p.textContent); });
sansLiens('.pied__slogan', (t) => t.replace(/(?<!\.) /g, '\u00a0'));
sansLiens('.pied__etat, .ici__etat', (t) => t.replace(/ · /g, ' ·\u00a0'));

const raisonDeRester = () => {
  if (params.has('fixe')) return 'demande';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 'mouvement';
  if (parseFloat(getComputedStyle(racine).fontSize) >= 24) return 'texte';
  if (navigator.connection && navigator.connection.saveData) return 'donnees';
  const memoire = navigator.deviceMemory;
  if (typeof memoire === 'number' && memoire < 4) return 'memoire';
  if (!('WebGLRenderingContext' in window)) return 'webgl';
  return '';
};
// Sans la 3D, l’image fixe suit le récit ; elle change quand le temps reste à l’écran (250 ms), son image chargée.
const affiche = scene.querySelector('[data-affiche]');
const plans = { ici: 'ici', match: 'toits', ville: 'vitrine', place: 'porte', envoi: 'salle' };
let plan = 'ici', montre = 'ici', attente = 0;
const montrer = () => {
  if (racine.dataset.scene !== 'fixe') return;
  clearTimeout(attente);
  attente = setTimeout(() => {
    const vise = plan, pret = new Image();
    if (vise === montre) return;
    pret.src = `/img/accueil/${vise}-${matchMedia('(min-aspect-ratio: 1/1)').matches ? '1600x1000' : '780x1688'}.webp`;
    pret.decode().catch(() => {}).then(() => {
      if (vise !== plan) return;
      montre = vise;
      for (const s of affiche.querySelectorAll('source')) s.srcset = `/img/accueil/${vise}-1600x1000.webp`;
      affiche.querySelector('img').src = `/img/accueil/${vise}-780x1688.webp`;
    });
  }, 250);
};
const temps = new IntersectionObserver((liste) => {
  for (const v of liste) if (v.isIntersecting) plan = plans[v.target.dataset.temps];
  montrer();
}, { rootMargin: '-50% 0px -50% 0px' });
document.querySelectorAll('[data-temps]').forEach((t) => temps.observe(t));
// Sans 3D, « Ta place » grandit au téléphone : qui lit plus bas ne bouge pas.
const rester = (raison) => {
  const place = document.querySelector('.temps--place'), h = place?.offsetHeight, y = scrollY;
  const dessous = place && place.getBoundingClientRect().top < 0;
  racine.dataset.scene = 'fixe';
  if (dessous) scrollTo(0, y + place.offsetHeight - h);
  racine.dataset.raison = raison;
  montrer();
};
const avancee = () => {
  const r = parcours.getBoundingClientRect();
  const course = r.height - innerHeight;
  return course > 0 ? Math.min(1, Math.max(0, -r.top / course)) : 0;
};

// « Maintiens » : tenu 0,9 s ; au clavier et en mouvement réduit, un appui.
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

const plusTard = () => document.querySelectorAll('img[data-src]').forEach((i) => { i.srcset = i.dataset.srcset || ''; i.src = i.dataset.src; });
if (document.readyState === 'complete') plusTard(); else addEventListener('load', plusTard, { once: true });
const premier = document.querySelector('[data-tableau] [data-reste]');
if (premier) {
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
  if (jour.format(new Date(premier.dataset.coupDEnvoi)) > jour.format(new Date())) {
    document.querySelector('[data-aucun]').hidden = false;
    document.querySelector('[data-tableau]').classList.add('tableau--demain');
  }
}

// La liste d’attente part sans script ; /main.js vient à son approche, ou l’envoi l’attend.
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
  const retour = document.getElementById('attente-retour');
  const voir = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!retour.textContent.trim()) return;
    const r = retour.getBoundingClientRect(), liste = document.querySelector('.menu__liste');
    const bas = liste && getComputedStyle(liste).position === 'fixed' ? liste.getBoundingClientRect().top - 40 : innerHeight;
    if (r.top < 84 || r.bottom > bas) retour.scrollIntoView({ block: 'center' });
  }));
  if (retour) {
    new MutationObserver(() => { voir(); setTimeout(voir, 400); }).observe(retour, { childList: true, characterData: true, subtree: true });
    formulaire.addEventListener('focusout', () => { voir(); setTimeout(voir, 400); });
  }
}

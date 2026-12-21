// L’accueil : les objets de la marque, que le visiteur prend en main. La page est entière sans ce script.
// Le récit de la soirée a le sien, accueil-soiree.js, qui vient après le premier affichage.
const racine = document.documentElement;
const $ = (s, d = document) => d.querySelector(s);
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const econome = Boolean(navigator.connection && navigator.connection.saveData);

// L’en-tête : sa hauteur quand ses mots passent sur deux lignes, et le texte agrandi.
const tete = $('.entete');
new ResizeObserver(() => {
  const h = tete.offsetHeight;
  if (h > 104) racine.style.setProperty('--tete', `${h}px`); else racine.style.removeProperty('--tete');
  racine.classList.toggle('grand', parseFloat(getComputedStyle(racine).fontSize) >= 24);
}).observe(tete);
const sansLiens = (sel, f) => document.querySelectorAll(sel).forEach((p) => { if (!p.children.length) p.textContent = f(p.textContent); });
sansLiens('.pied__slogan', (t) => t.replace(/(?<!\.) /g, '\u00a0'));
sansLiens('.pied__etat, .ici__etat', (t) => t.replace(/ · /g, ' ·\u00a0'));

// Le tableau du soir : un soir sans match, la veille d’un jour de matchs.
const premier = $('[data-tableau] [data-reste]');
if (premier) {
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
  if (jour.format(new Date(premier.dataset.coupDEnvoi)) > jour.format(new Date())) {
    $('[data-aucun]').hidden = false;
    $('[data-tableau]').classList.add('tableau--demain');
  }
}

// Le sous-bock du soir : le prochain coup d’envoi que le robot a écrit dans le tableau (ses disques, son heure, son nom, les
// couleurs de son tour), imprimé sur le carton et posé sur celui de la marque ; il mène à la page du match. Une fois, après le
// premier affichage ; posé d’emblée en mouvement réduit et en économie de données. Le match fini, le carton de la marque reste seul.
const soir = $('[data-sb-soir]');
const ligne = $('[data-tableau] a.match');
if (soir && premier && ligne && Date.now() < Date.parse(premier.dataset.fin)) {
  const quand = ligne.querySelector('time');
  const disques = ligne.querySelectorAll('use');
  const nom = ligne.querySelector('.match__nom').textContent;
  if (disques.length === 2) soir.querySelectorAll('[data-d]').forEach((d, i) => d.setAttribute('href', disques[i].getAttribute('href')));
  else soir.classList.add('galet--sans-disque');
  const tour = premier.dataset.tour?.split(' ') ?? [];
  if (tour.length === 4) soir.querySelectorAll('[data-t]').forEach((t, i) => t.setAttribute('stroke', tour[i]));
  $('[data-h]', soir).textContent = quand.textContent;
  // Un nom long passe sur deux lignes, un club par ligne.
  const lignes = nom.length > 19 ? nom.split(' – ') : [nom];
  soir.querySelectorAll('[data-n]').forEach((t, i) => {
    t.textContent = lignes[i] ?? '';
    if (t.textContent.length > 17) { t.setAttribute('textLength', 132); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); }
  });
  $('textPath', soir).textContent = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(quand.dateTime));
  soir.href = ligne.href;
  // Posé, il ne garde rien de sa chute : la pile suit la lampe sans retard.
  soir.addEventListener('animationend', () => soir.classList.remove('galet--pose'), { once: true });
  const poser = () => { if (!calme && !econome) soir.classList.add('galet--pose'); soir.hidden = false; };
  if (document.readyState === 'complete') poser(); else addEventListener('load', poser, { once: true });
}
// La lampe suit la main : la lueur glisse sur le carton, l’ombre part de l’autre côté (accueil-nuit.css, --lx et --ly). Elle
// rejoint la souris en douceur, puis tout s’arrête. Souris seulement, jamais en mouvement réduit.
const zone = $('[data-ici]');
if (zone && !calme && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const lampe = { x: 0, y: 0 }, main = { x: 0, y: 0 };
  let image = 0;
  const suivre = () => {
    image = 0;
    for (const axe of ['x', 'y']) {
      lampe[axe] += (main[axe] - lampe[axe]) * 0.14;
      zone.style.setProperty(`--l${axe}`, lampe[axe].toFixed(3));
    }
    if (Math.abs(main.x - lampe.x) + Math.abs(main.y - lampe.y) > 0.004) image = requestAnimationFrame(suivre);
  };
  const viser = (x, y) => { main.x = x; main.y = y; image ||= requestAnimationFrame(suivre); };
  zone.addEventListener('pointermove', (e) => viser(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1));
  zone.addEventListener('pointerleave', () => viser(0, 0));
}

// « Ta soirée, heure par heure » : sa feuille et son script arrivent après le premier affichage (ce que le récit
// demande se charge après le premier écran). Sans script, sa feuille vient par <noscript> et le récit reste fixe.
const soiree = $('[data-soiree]');
if (soiree) {
  const venir = () => {
    const feuille = document.createElement('link');
    feuille.rel = 'stylesheet';
    feuille.href = '/accueil-soiree.css';
    // Chargée sans s’appliquer, puis appliquée d’un coup : quand on lit déjà ce qui suit le récit (arrivée par
    // /#attente, par exemple), ce qui est à l’écran ne bouge pas quand le récit change de hauteur avec sa feuille.
    feuille.media = 'print';
    feuille.onload = () => {
      // L’ancrage du navigateur se tait le temps du changement : la seule correction est celle-ci, d’un coup.
      racine.style.overflowAnchor = 'none';
      const bas = soiree.getBoundingClientRect().bottom;
      feuille.media = 'all';
      // Vivant (le plan épinglé, qui s’allume au défilement), jamais en mouvement réduit : posé dans le même geste.
      if (!calme) soiree.classList.add('est-vivante');
      const garder = () => {
        const ecart = soiree.getBoundingClientRect().bottom - bas;
        if (bas < innerHeight / 2 && ecart) scrollBy({ top: ecart, behavior: 'instant' });
      };
      garder();
      // Le script du récit peut encore changer sa hauteur (l’horloge, les écrans) : la même correction, dans le même geste.
      import('/accueil-soiree.js').then(garder).finally(() => requestAnimationFrame(() => requestAnimationFrame(() => racine.style.removeProperty('overflow-anchor'))));
    };
    document.head.append(feuille);
  };
  // Après l’événement « load » et le premier affichage du texte (la police arrivée) : le premier chargement et le premier
  // affichage restent ceux de la page.
  const apres = () => {
    try {
      const vu = new PerformanceObserver((l) => { if (l.getEntriesByName('first-contentful-paint').length) { vu.disconnect(); setTimeout(venir); } });
      vu.observe({ type: 'paint', buffered: true });
    } catch { setTimeout(venir); }
  };
  if (document.readyState === 'complete') apres(); else addEventListener('load', apres, { once: true });
}

// La liste d’attente part sans script ; /main.js vient à son approche, ou l’envoi l’attend.
const formulaire = $('form[data-attente]');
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
    const r = retour.getBoundingClientRect(), liste = $('.menu__liste');
    const bas = liste && getComputedStyle(liste).position === 'fixed' ? liste.getBoundingClientRect().top - 40 : innerHeight;
    if (r.top < 84 || r.bottom > bas) retour.scrollIntoView({ block: 'center' });
  }));
  if (retour) {
    new MutationObserver(() => { voir(); setTimeout(voir, 400); }).observe(retour, { childList: true, characterData: true, subtree: true });
    formulaire.addEventListener('focusout', () => { voir(); setTimeout(voir, 400); });
  }
}

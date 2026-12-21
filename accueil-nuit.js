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

// Le tableau du soir, quand le robot l’a écrit pour un autre jour que le sien : sa première ligne (« Le prochain coup
// d’envoi ») dit ce soir, à la même place. Aucun match, ou des matchs déjà commencés : la phrase est alors celle du robot,
// avec son jour (elle ne vaut que ce jour-là). Le jour venu, elle laisse la place au temps qui reste (accueil.js).
const premier = $('[data-tableau] [data-reste]');
const aucun = $('[data-tableau] [data-aucun]');
if (premier && aucun) {
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
  const aujourdhui = jour.format(new Date());
  const plusTard = jour.format(new Date(premier.dataset.coupDEnvoi)) > aujourdhui;
  if (plusTard) aucun.textContent = premier.dataset.soir === aujourdhui ? premier.dataset.soirDit : 'Aucun match annoncé ce\u00a0soir.';
  aucun.hidden = !plusTard;
  premier.hidden = plusTard;
}

// Le sous-bock du soir : le prochain coup d’envoi que le robot a écrit dans le tableau (ses disques, son heure, son nom,
// ses deux couleurs), imprimé sur le carton et posé sur celui de la marque. Une fois, après le premier affichage ; posé
// d’emblée en mouvement réduit et en économie de données. Le match fini, le carton de la marque reste seul.
const soir = $('[data-sb-soir]');
const ligne = $('[data-tableau] a.match');
if (soir && premier && ligne && Date.now() < Date.parse(premier.dataset.fin)) {
  const quand = ligne.querySelector('time');
  const disques = ligne.querySelectorAll('use');
  const nom = ligne.querySelector('.match__nom').textContent;
  const places = soir.querySelectorAll('use');
  if (disques.length === 2) disques.forEach((d, i) => places[i].setAttribute('href', d.getAttribute('href')));
  else soir.classList.add('sb--sans-disque');
  $('[data-h]', soir).textContent = quand.textContent;
  const mot = $('[data-n]', soir);
  mot.textContent = nom;
  if (nom.length > 19) { mot.setAttribute('textLength', '150'); mot.setAttribute('lengthAdjust', 'spacingAndGlyphs'); }
  $('textPath', soir).textContent = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(quand.dateTime));
  [['.sb__a', '#halo-a stop'], ['.sb__b', '#halo-b stop']].forEach(([moitie, halo]) => {
    const couleur = $(halo)?.getAttribute('stop-color');
    if (couleur && $('#halo-b stop')) $(moitie, soir).setAttribute('fill', couleur);
  });
  const poser = () => { if (!calme && !econome) soir.classList.add('sb--pose'); soir.hidden = false; };
  if (document.readyState === 'complete') poser(); else addEventListener('load', poser, { once: true });
}
// La pile penche sous le pointeur, et sa lumière glisse : un objet, pas une image. Souris seulement, jamais en mouvement réduit.
const pile = $('[data-pile]');
if (pile && !calme && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const zone = $('[data-ici]');
  let image = 0;
  zone.addEventListener('pointermove', (e) => {
    cancelAnimationFrame(image);
    image = requestAnimationFrame(() => {
      const r = pile.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / innerWidth * 2));
      const y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / innerHeight * 2));
      pile.style.setProperty('--ry', `${(x * 16).toFixed(1)}deg`);
      pile.style.setProperty('--rx', `${(-y * 14).toFixed(1)}deg`);
      pile.style.setProperty('--lx', `${(x * 22).toFixed(1)}%`);
      pile.style.setProperty('--ly', `${(y * 22).toFixed(1)}%`);
    });
  });
  zone.addEventListener('pointerleave', () => ['--rx', '--ry', '--lx', '--ly'].forEach((p) => pile.style.removeProperty(p)));
}

// « Ta soirée, heure par heure » : sa feuille et son script arrivent après le premier affichage (ce que le récit
// demande se charge après le premier écran). Sans script, sa feuille vient par <noscript> et le récit reste fixe.
const soiree = $('[data-soiree]');
if (soiree) {
  const venir = () => {
    const feuille = document.createElement('link');
    feuille.rel = 'stylesheet';
    feuille.href = '/accueil-soiree.css';
    // Chargée sans s’appliquer, puis appliquée d’un coup, avec la classe du récit vivant.
    feuille.media = 'print';
    feuille.onload = () => {
      feuille.onload = null;
      // Le récit grandit avec sa feuille, puis son script. Ce qu’on lit déjà sous lui (arrivée par /#attente, ou tout en
      // bas de la page) ne bouge pas : ce qu’il prend en hauteur se rend au défilement avant l’affichage, et l’ancrage du
      // navigateur se tait ce temps-là (une seule correction).
      racine.style.overflowAnchor = 'none';
      let haut = soiree.getBoundingClientRect().height;
      const garder = () => {
        const { height, bottom } = soiree.getBoundingClientRect(), ecart = height - haut;
        haut = height;
        if (ecart && bottom - ecart < innerHeight / 2) scrollBy({ top: ecart, behavior: 'instant' });
      };
      const veille = new ResizeObserver(garder);
      veille.observe(soiree);
      const image = () => new Promise(requestAnimationFrame);
      feuille.media = 'all';
      // Vivant (le plan épinglé, qui s’allume au défilement), jamais en mouvement réduit.
      if (!calme) soiree.classList.add('est-vivante');
      (async () => {
        // Un navigateur applique la feuille tout de suite, un autre un instant après : le script du récit, qui mesure, l’attend.
        while (!getComputedStyle(soiree).getPropertyValue('--recit')) await image();
        garder();
        await import('/accueil-soiree.js');
        garder();
        await image();
        await image();
      })().catch(() => {}).then(() => { veille.disconnect(); racine.style.removeProperty('overflow-anchor'); });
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

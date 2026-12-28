// « Ta soirée, heure par heure » : ce que le récit de l’accueil fait avec un script. Il arrive après le premier
// affichage, avec sa feuille (accueil-nuit.js) : sans lui, le récit est entier et fixe. Rien ne bouge seul : la ville
// suit le défilement ; le film joue une fois, muet, et a son bouton.
const $ = (s, d = document) => d.querySelector(s);
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const econome = Boolean(navigator.connection && navigator.connection.saveData);
const soiree = $('[data-soiree]');

// Vivant (accueil-nuit.js l’a posé avec la feuille, jamais en mouvement réduit) : le plan épinglé derrière le récit, éteint à 18:42,
// s’allume au défilement, puis le bar de 21:00 prend sa place : la feuille s’en charge. Un navigateur qui ne lie pas une animation au
// défilement : le script éteint et rallume, aux mêmes seuils.
if (soiree.classList.contains('est-vivante') && !CSS.supports('animation-timeline: view()')) {
  const large = matchMedia('(min-width: 900px) and (min-aspect-ratio: 1/1)').matches;
  const seuils = (large ? [15, 18, 19.5, 21, 22.5, 24, 25.5, 27, 28.5, 36, 59, 83] : [21.2, 21.9, 22.6, 23.3, 24, 24.7, 25.4, 26.1, 26.8, 42, 63, 85]).map((s) => s / 100);
  const lampes = seuils.map((s, k) => soiree.querySelectorAll(`.k${k}`));
  const salle = $('.salle', soiree);
  // --d de la feuille : ce que 21:00 ajoute au défilement.
  const ajout = () => salle.offsetHeight - (large ? 780 : 1002);
  let trame = 0;
  const avancer = () => {
    trame = 0;
    const r = soiree.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight - ajout())));
    lampes.forEach((liste, k) => liste.forEach((l) => l.classList.toggle('eteint', p < seuils[k])));
    salle.classList.toggle('eteint', salle.getBoundingClientRect().top > 0);
  };
  addEventListener('scroll', () => { trame ||= requestAnimationFrame(avancer); }, { passive: true });
  avancer();
}

// La machine ne suit pas : quand les images se font attendre plusieurs fois de suite pendant que la page défile, la caméra se pose, en
// 0,15 s et sans à-coup, à l’endroit où elle reste dans un navigateur sans animation au défilement, et n’en bouge plus de la visite ;
// la ville s’allume, la nuit tombe et le bar monte comme avant. Seul compte le temps des images : rien n’est deviné de la machine.
// Jamais en mouvement réduit ni dans un navigateur sans animation au défilement : la caméra n’y bouge déjà pas. Et seulement à
// l’ordinateur (écran large, souris) : c’est lui qui peine, un téléphone garde sa caméra, même en économie d’énergie.
// Quatre images lentes sur les huit dernières. Mais des images toutes au rythme de 30 par seconde, sans aucune plus rapide ni plus lente
// (l’économie d’énergie d’un portable, un écran à 30 Hz), sont un plafond posé par l’appareil, pas une machine qui peine : la caméra
// garde alors son approche.
export const tropLent = (images) => {
  const dernieres = images.slice(-8);
  const plafond = dernieres.length >= 8 && dernieres.every((d) => d >= 28 && d <= 40);
  return !plafond && dernieres.filter((d) => d > 28).length >= 4;
};
export const alleger = () => {
  if (soiree.classList.contains('eco')) return;
  const cam = $('.ciel__cam', soiree);
  // Sa pose du moment, posée en ligne avant que l’animation s’en aille : l’image d’après est la même. Puis elle rejoint la pose
  // fixe de la feuille (accueil-soiree.css, .eco), en douceur.
  cam.style.transform = getComputedStyle(cam).transform;
  soiree.classList.add('eco');
  getComputedStyle(cam).transform;
  cam.style.transform = '';
};
if (soiree.classList.contains('est-vivante') && CSS.supports('animation-timeline: view()') && matchMedia('(min-width: 900px) and (pointer: fine)').matches) {
  let images = [], avant = 0, dernier = 0, veille = false;
  // Une image compte quand la page défile (un défilement date de moins de 120 ms), où qu’elle en soit. Le premier écran étant fluide
  // même sur une machine faible, la caméra se pose le plus souvent en entrant dans le récit, ou un peu après : à l’écran, elle recule
  // alors d’un cran en 0,15 s. Chaque défilement se juge seul : un saut d’ancre ou deux accrocs d’un autre jour ne comptent pas.
  const regarder = (t) => {
    const defile = t - dernier < 120;
    if (defile && avant && t - avant < 250) images = [...images.slice(-7), t - avant];
    avant = defile ? t : 0;
    if (tropLent(images)) alleger();
    else if (defile) requestAnimationFrame(regarder);
    else { veille = false; images = []; }
  };
  addEventListener('scroll', (e) => { dernier = e.timeStamp; if (!veille) { veille = true; requestAnimationFrame(regarder); } }, { passive: true });
}

// Les écrans de l’appli (sans script, leur copie dans <noscript>) : chacun vient s’il est à l’écran ; et, dès que la page
// défile, un peu avant son heure. Qui ne défile pas ne les télécharge pas.
const guetter = (marge) => {
  const vue = new IntersectionObserver((vus) => vus.forEach((v) => {
    if (!v.isIntersecting) return;
    vue.unobserve(v.target);
    v.target.querySelectorAll('img[data-src]:not([src])').forEach((i) => { i.srcset = i.dataset.srcset || ''; i.src = i.dataset.src; });
  }), { rootMargin: marge });
  soiree.querySelectorAll('.telephone__ecran').forEach((e) => vue.observe(e));
};
const approcher = () => { soiree.classList.add('est-proche'); guetter('60% 0px'); };
guetter('0px');
// L’intérieur du bar (21:00) part dès 20:15 : il est là quand la ville s’efface, même pour qui défile vite.
const bientot = new IntersectionObserver((vus) => { if (vus.some((v) => v.isIntersecting)) { bientot.disconnect(); $('.salle img', soiree).loading = 'eager'; } }, { rootMargin: '50% 0px' });
bientot.observe($('[data-place]', soiree));
if (scrollY > 0) approcher(); else addEventListener('scroll', approcher, { once: true, passive: true });

// 20:15, ta place : tenir le bouton 1,4 s la garde, au doigt, à la souris, à la barre d’espace ou à Entrée ; un appui bref aussi (au
// lecteur d’écran et en mouvement réduit, un appui). Ton pass, dans la pénombre, s’allume. Un exemple : rien n’est réservé.
const place = $('[data-place]');
if (place) {
  const bouton = $('[data-tenir]', place);
  const mot = $('[data-tenir-mot]', place);
  const dit = $('[data-tenir-dit]', place);
  const suite = $('[data-suite]', place);
  const pass = $('.appli', place);
  // Au téléphone, ta pièce ambre monte au milieu de la plus grande place libre, au-dessus ou au-dessous du bouton, jamais sous la
  // bande de l’étiquette : la ville descend (ou monte) d’autant.
  const halo = $('.toi--halo', soiree);
  const large = matchMedia('(min-width: 900px) and (min-aspect-ratio: 1/1)');
  const bande = () => $('.soiree__exemple', soiree).getBoundingClientRect().bottom;
  const viser = () => {
    if (large.matches) return;
    const b = bouton.getBoundingClientRect(), p = halo.getBoundingClientRect(), k = p.width / halo.offsetWidth;
    const haut = bande(), bas = innerHeight - 60;
    const milieu = b.top - haut > bas - b.bottom ? (haut + b.top) / 2 : (b.bottom + bas) / 2;
    // En montant sous la main, elle gagne encore 3,4 em (accueil-soiree.css).
    const monte = 3.4 * parseFloat(getComputedStyle(halo).fontSize) * k;
    halo.closest('.cite').style.setProperty('--tenue', `${Math.round((milieu + monte - (p.top + p.bottom) / 2) / k)}px`);
  };
  if (calme) { mot.textContent = 'Garder ma place'; dit.textContent = 'Un appui suffit.'; }
  // La place gardée et le doigt levé, au téléphone : la feuille monte sous la bande, avec son heure et son titre ; dessous, la place gardée,
  // l’action et le pass allumé. Le titre ne sort de l’écran que si l’action ne s’y voyait pas encore (petit écran, texte agrandi). Déjà en
  // place, rien ne bouge ; au clavier non plus. (Le jury, 22 décembre 2026 : la récompense cachait son titre et montrait la table vide.)
  let doigt = false, montre = false;
  const montrer = () => {
    const [feuille, action] = [$('.recit', place), suite].map((e) => e.getBoundingClientRect());
    const reste = Math.max(feuille.top - bande() - 8, action.bottom + 12 - (innerHeight - 60));
    if (!montre && !calme && !large.matches && reste > 24) scrollBy({ top: reste, behavior: 'smooth' });
    montre = true;
  };
  let tenue = 0;
  const gardee = () => place.classList.contains('est-gardee');
  const garder = () => {
    if (gardee()) return;
    clearTimeout(tenue);
    const y = pass.getBoundingClientRect().top;
    bouton.classList.remove('se-remplit');
    bouton.classList.add('plein');
    bouton.setAttribute('aria-disabled', 'true');
    place.classList.add('est-gardee');
    mot.textContent = 'Place gardée, pour l’exemple';
    dit.textContent = 'La vraie se garde dans l’appli.';
    suite.hidden = false;
    // Plus court qu’avant (texte agrandi) : le pass reste où il était.
    const reste = y - pass.getBoundingClientRect().top;
    if (reste > 1) suite.style.marginBottom = `${reste}px`;
    if (navigator.vibrate) navigator.vibrate([14, 40, 26]);
  };
  const tenir = () => {
    if (calme || gardee()) return;
    viser();
    bouton.classList.add('se-remplit');
    clearTimeout(tenue);
    tenue = setTimeout(garder, 1400);
  };
  const lacher = () => { clearTimeout(tenue); bouton.classList.remove('se-remplit'); };
  bouton.addEventListener('pointerdown', (e) => { if (!(e.button > 0)) { doigt = true; tenir(); } });
  ['pointerup', 'pointercancel'].forEach((n) => addEventListener(n, () => { if (doigt && gardee()) montrer(); doigt = false; }));
  // Relâché avant, ou le doigt sorti du bouton : le geste s’annule (un appui bref garde quand même la place, par le clic).
  ['pointerup', 'pointerleave', 'pointercancel', 'lostpointercapture', 'blur'].forEach((n) => bouton.addEventListener(n, lacher));
  // Au clavier, le même geste : la touche tenue remplit le bouton ; relâchée avant, elle garde aussi la place, comme un appui.
  const touche = (e) => e.key === ' ' || e.key === 'Enter';
  bouton.addEventListener('keydown', (e) => { if (!touche(e) || gardee()) return; e.preventDefault(); if (!e.repeat) { if (calme) garder(); else tenir(); } });
  bouton.addEventListener('keyup', (e) => { if (!touche(e)) return; e.preventDefault(); if (bouton.classList.contains('se-remplit')) { lacher(); garder(); } });
  bouton.addEventListener('click', (e) => { garder(); if (e.detail) montrer(); });
  bouton.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Le film « L’album » : il vient quand il approche (à un écran), joue une fois, muet, quand son image et son bouton sont à l’écran, et
// ne boucle pas ; sorti de l’écran, il s’arrête. Son bouton, sous son coin : « Pause », « Lecture », puis « Rejouer » à la fin. En
// mouvement réduit ou en économie de données, son image fixe reste, et il ne joue que sur un toucher.
const film = $('[data-film]');
if (film) {
  const video = $('video', film);
  const bouton = $('[data-film-bouton]', film);
  const dire = (texte) => { bouton.textContent = texte; };
  const arreter = () => { if (video.paused || video.ended) return; video.pause(); dire('Lecture'); };
  let charge = false;
  const charger = () => {
    if (charge) return;
    charge = true;
    const taille = matchMedia('(min-width: 900px)').matches ? '' : '-360';
    for (const [type, ext] of [['video/webm', 'webm'], ['video/mp4', 'mp4']]) {
      const source = document.createElement('source');
      source.type = type;
      source.src = `/img/film-3d/${film.dataset.film}${taille}.${ext}`;
      video.append(source);
    }
    video.load();
  };
  const jouer = () => {
    charger();
    film.classList.add('joue');
    dire('Pause');
    // Le navigateur refuse de le lancer seul : son image fixe reste. (Arrêté par nous avant sa première image : « Lecture » reste.)
    video.play().catch((e) => { if (e.name !== 'AbortError') { film.classList.remove('joue'); dire('Lire le film'); } });
  };
  bouton.hidden = false;
  bouton.addEventListener('click', () => {
    if (video.ended) { video.currentTime = 0; jouer(); } else if (!video.paused) arreter(); else jouer();
  });
  video.addEventListener('ended', () => { film.classList.replace('joue', 'vu'); dire('Rejouer'); });
  new IntersectionObserver((vus) => { if (vus.every((v) => !v.isIntersecting)) arreter(); }).observe($('.film3d__cadre', film));
  if (!calme && !econome) {
    const proche = new IntersectionObserver((vus) => { if (vus.some((v) => v.isIntersecting)) { proche.disconnect(); charger(); } }, { rootMargin: '100% 0px' });
    proche.observe(film);
    // Son bouton est juste sous l’image : quand il est entier à l’écran (au-dessus du bandeau du bas), le sous-bock et sa
    // pause se voient tous les deux.
    const entier = new IntersectionObserver((vus) => { if (vus.some((v) => v.isIntersecting)) { entier.disconnect(); jouer(); } }, { rootMargin: '0px 0px -72px', threshold: 1 });
    entier.observe(bouton);
  }
}

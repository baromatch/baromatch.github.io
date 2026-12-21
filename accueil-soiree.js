// « Ta soirée, heure par heure » : ce que le récit de l’accueil fait avec un script. Il arrive après le premier
// affichage, avec sa feuille (accueil-nuit.js) : sans lui, le récit est entier et fixe. Rien ne bouge seul : le plan et
// l’horloge suivent le défilement ; chaque film joue une fois, muet, et a son bouton.
const $ = (s, d = document) => d.querySelector(s);
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const econome = Boolean(navigator.connection && navigator.connection.saveData);
const soiree = $('[data-soiree]');
const pas = [...soiree.querySelectorAll('.chapitre')];

// Vivant (accueil-nuit.js l’a posé avec la feuille, jamais en mouvement réduit) : le plan épinglé derrière le récit,
// éteint à 18:42, qui s’allume au défilement ; l’horloge dit l’heure de la carte à l’écran, et bascule à chaque heure.
if (soiree.classList.contains('est-vivante')) {
  const horloge = $('[data-horloge]', soiree);
  const etiquette = $('.soiree__exemple', soiree);
  const volets = [...horloge.querySelectorAll('b')];
  const cartes = pas.map((c) => $('.recit', c));
  const heures = pas.map((c) => $('time', c).textContent.replace(':', ''));
  // Un navigateur qui ne lie pas une animation au défilement : le script éteint puis rallume les arrondissements, aux
  // mêmes seuils que la feuille.
  const seuils = (matchMedia('(min-width: 900px) and (min-aspect-ratio: 1/1)').matches
    ? [15, 18, 19.5, 21, 22.5, 24, 25.5, 27, 28.5, 36, 59, 83] : [15.5, 17, 18.2, 19.4, 20.6, 21.8, 23, 24.2, 25.4, 41, 62, 85]).map((s) => s / 100);
  const lampes = !CSS.supports('animation-timeline: view()') && seuils.map((s, k) => soiree.querySelectorAll(`.k${k}`));
  // Une demi-seconde, une seule fois par volet qui change.
  const tourner = (b) => { b.classList.remove('tourne'); void b.offsetWidth; b.classList.add('tourne'); };
  volets.forEach((b) => b.addEventListener('animationend', () => b.classList.remove('tourne')));
  let trame = 0;
  const avancer = () => {
    trame = 0;
    // L’heure passe à la carte suivante quand elle monte dans les deux tiers de l’écran, ou quand la précédente s’en va :
    // il est 19:30 dès que la ville s’allume, seule.
    let i = 0;
    while (i < pas.length - 1 && (cartes[i + 1].getBoundingClientRect().top <= innerHeight * 0.66 || cartes[i].getBoundingClientRect().bottom <= innerHeight * 0.4)) i += 1;
    volets.forEach((b, k) => { if (b.textContent !== heures[i][k]) { b.textContent = heures[i][k]; tourner(b); } });
    // Une feuille arrive sur l’étiquette ou l’horloge : elles s’effacent ensemble, avant d’être coupées.
    const coins = [etiquette, horloge].map((e) => e.getBoundingClientRect());
    soiree.classList.toggle('est-couvert', cartes.some((c) => {
      const r = c.getBoundingClientRect();
      return coins.some((b) => r.left < b.right + 8 && r.right > b.left - 8 && r.top < b.bottom + 44 && r.bottom > b.top - 4);
    }));
    if (lampes) {
      const r = soiree.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
      lampes.forEach((liste, k) => liste.forEach((l) => l.classList.toggle('eteint', p < seuils[k])));
    }
  };
  horloge.hidden = false;
  addEventListener('scroll', () => { trame ||= requestAnimationFrame(avancer); }, { passive: true });
  avancer();
  // À l’arrivée du récit, les quatre volets de 18:42 se posent une fois.
  const vue = new IntersectionObserver((vus) => {
    if (!vus.some((v) => v.isIntersecting)) return;
    vue.disconnect();
    volets.forEach(tourner);
  }, { threshold: 0.2 });
  vue.observe(pas[0]);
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
if (scrollY > 0) approcher(); else addEventListener('scroll', approcher, { once: true, passive: true });

// 20:15, ta place : tenir le bouton 1,4 s la garde, au doigt, à la souris, à la barre d’espace ou à Entrée ; un appui bref aussi (au
// lecteur d’écran et en mouvement réduit, un appui). Ton pass, dans la pénombre, s’allume. Un exemple : rien n’est réservé.
const place = $('[data-place]');
if (place) {
  const bouton = $('[data-tenir]', place);
  const mot = $('[data-tenir-mot]', place);
  const dit = $('[data-tenir-dit]', place);
  const suite = $('[data-suite]', place);
  if (calme) { mot.textContent = 'Garder ma place'; dit.textContent = 'Un appui suffit.'; }
  let tenue = 0;
  const gardee = () => place.classList.contains('est-gardee');
  const garder = () => {
    if (gardee()) return;
    clearTimeout(tenue);
    // « Place gardée » est plus court : le bouton garde sa taille, rien ne remonte sous la main.
    bouton.style.minHeight = `${bouton.offsetHeight}px`;
    bouton.classList.remove('se-remplit');
    bouton.classList.add('plein');
    bouton.setAttribute('aria-disabled', 'true');
    place.classList.add('est-gardee');
    mot.textContent = 'Place gardée';
    dit.textContent = 'Voici ton pass. Rien n’est réservé.';
    suite.hidden = false;
    if (navigator.vibrate) navigator.vibrate([14, 40, 26]);
  };
  const tenir = () => {
    if (calme || gardee()) return;
    bouton.classList.add('se-remplit');
    clearTimeout(tenue);
    tenue = setTimeout(garder, 1400);
  };
  const lacher = () => { clearTimeout(tenue); bouton.classList.remove('se-remplit'); };
  bouton.addEventListener('pointerdown', (e) => { if (!(e.button > 0)) tenir(); });
  // Relâché avant, ou le doigt sorti du bouton : le geste s’annule (un appui bref garde quand même la place, par le clic).
  ['pointerup', 'pointerleave', 'pointercancel', 'lostpointercapture', 'blur'].forEach((n) => bouton.addEventListener(n, lacher));
  // Au clavier, le même geste : la touche tenue remplit le bouton ; relâchée avant, elle garde aussi la place, comme un appui.
  const touche = (e) => e.key === ' ' || e.key === 'Enter';
  bouton.addEventListener('keydown', (e) => { if (!touche(e) || gardee()) return; e.preventDefault(); if (!e.repeat) { if (calme) garder(); else tenir(); } });
  bouton.addEventListener('keyup', (e) => { if (!touche(e)) return; e.preventDefault(); if (bouton.classList.contains('se-remplit')) { lacher(); garder(); } });
  bouton.addEventListener('click', garder);
  bouton.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Les deux films (21:00, puis l’album) : chacun vient quand il approche (à un écran), joue une fois, muet, quand son
// image et son bouton sont à l’écran, et ne boucle pas. Jamais les deux ensemble : l’un part, l’autre s’arrête ; un film sorti de l’écran
// s’arrête aussi. Son bouton, sous son coin : « Pause », « Lecture », puis « Rejouer » à la fin. En mouvement réduit ou en
// économie de données, son image fixe reste, et il ne joue que sur un toucher.
const films = [...document.querySelectorAll('[data-film]')];
const arreter = (film) => {
  const video = $('video', film);
  if (video.paused || video.ended) return;
  video.pause();
  $('[data-film-bouton]', film).textContent = 'Lecture';
};
films.forEach((film) => {
  const video = $('video', film);
  const cadre = $('.film3d__cadre', film);
  const bouton = $('[data-film-bouton]', film);
  const dire = (texte) => { bouton.textContent = texte; };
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
    films.forEach((autre) => { if (autre !== film) arreter(autre); });
    film.classList.add('joue');
    dire('Pause');
    // Le navigateur refuse de le lancer seul : son image fixe reste. (Arrêté par nous avant sa première image : « Lecture » reste.)
    video.play().catch((e) => { if (e.name !== 'AbortError') { film.classList.remove('joue'); dire('Lire le film'); } });
  };
  bouton.hidden = false;
  bouton.addEventListener('click', () => {
    if (video.ended) { video.currentTime = 0; jouer(); } else if (!video.paused) arreter(film); else jouer();
  });
  video.addEventListener('ended', () => { film.classList.replace('joue', 'vu'); dire('Rejouer'); });
  new IntersectionObserver((vus) => { if (vus.every((v) => !v.isIntersecting)) arreter(film); }).observe(cadre);
  if (calme || econome) return;
  const proche = new IntersectionObserver((vus) => { if (vus.some((v) => v.isIntersecting)) { proche.disconnect(); charger(); } }, { rootMargin: '100% 0px' });
  proche.observe(film);
  // Son bouton est juste sous l’image : quand il est entier à l’écran (au-dessus du bandeau du bas), le sous-bock et sa
  // pause se voient tous les deux.
  const entier = new IntersectionObserver((vus) => { if (vus.some((v) => v.isIntersecting)) { entier.disconnect(); jouer(); } }, { rootMargin: '0px 0px -72px', threshold: 1 });
  entier.observe(bouton);
});

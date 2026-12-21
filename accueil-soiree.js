// « Ta soirée, heure par heure » : ce que le récit de l’accueil fait avec un script. Il arrive après le premier
// affichage, avec sa feuille (accueil-nuit.js) : sans lui, le récit est entier et fixe. Rien ne bouge seul : le plan et
// l’horloge suivent le défilement ; le film joue une fois, muet, et a son bouton.
const $ = (s, d = document) => d.querySelector(s);
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const econome = Boolean(navigator.connection && navigator.connection.saveData);
const soiree = $('[data-soiree]');
const pas = [...soiree.querySelectorAll('.chapitre')];

// Vivant (accueil-nuit.js l’a posé avec la feuille, jamais en mouvement réduit) : le plan épinglé derrière le récit,
// éteint à 18:42, qui s’allume au défilement ; l’horloge suit l’heure du chapitre à l’écran.
if (soiree.classList.contains('est-vivante')) {
  const horloge = $('[data-horloge]', soiree);
  const minutes = pas.map((c) => { const [h, m] = $('time', c).textContent.split(':'); return h * 60 + Number(m); });
  // Un navigateur qui ne lie pas une animation au défilement : le script éteint puis rallume les arrondissements, aux
  // mêmes seuils que la feuille.
  const seuils = [0.14, 0.18, 0.2, 0.22, 0.24, 0.26, 0.28, 0.3, 0.32, 0.44, 0.66, 0.86];
  const lampes = !CSS.supports('animation-timeline: view()') && seuils.map((s, k) => soiree.querySelectorAll(`.k${k}`));
  let trame = 0;
  const avancer = () => {
    trame = 0;
    const y = pas.map((c) => c.getBoundingClientRect().top);
    let i = 0;
    while (i < pas.length - 1 && y[i + 1] <= 0) i += 1;
    const part = i < pas.length - 1 && y[i] < 0 ? Math.min(1, -y[i] / (y[i + 1] - y[i])) : 0;
    const t = Math.round(minutes[i] + (part ? (minutes[i + 1] - minutes[i]) * part : 0));
    const chiffres = `${Math.floor(t / 60)}`.padStart(2, '0') + `${t % 60}`.padStart(2, '0');
    horloge.querySelectorAll('b').forEach((b, k) => { if (b.textContent !== chiffres[k]) b.textContent = chiffres[k]; });
    if (lampes) {
      const r = soiree.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
      lampes.forEach((liste, k) => liste.forEach((l) => l.classList.toggle('eteint', p < seuils[k])));
    }
  };
  horloge.hidden = false;
  addEventListener('scroll', () => { trame ||= requestAnimationFrame(avancer); }, { passive: true });
  avancer();
  // L’horloge tourne une fois, une demi-seconde, quand le récit arrive ; ensuite ses chiffres changent sans tourner.
  const vue = new IntersectionObserver((vus) => {
    if (!vus.some((v) => v.isIntersecting)) return;
    vue.disconnect();
    horloge.classList.add('bascule');
    setTimeout(() => horloge.classList.remove('bascule'), 600);
  }, { threshold: 0.2 });
  vue.observe(pas[0]);
}

// Les écrans de l’appli : chacun vient quand son heure approche (sans script, sa copie dans <noscript>).
const ecrans = new IntersectionObserver((vus) => vus.forEach((v) => {
  if (!v.isIntersecting) return;
  ecrans.unobserve(v.target);
  v.target.querySelectorAll('img[data-src]').forEach((i) => { i.srcset = i.dataset.srcset || ''; i.src = i.dataset.src; });
}), { rootMargin: '60% 0px' });
soiree.querySelectorAll('.telephone__ecran').forEach((e) => ecrans.observe(e));

// 20:15, ta place : tenir le bouton 1,4 s la garde ; un appui, Entrée ou la barre d’espace aussi (au lecteur d’écran et
// en mouvement réduit, un appui). La page du bar laisse place à ton pass. Un exemple : rien n’est réservé.
const place = $('[data-place]');
if (place) {
  const bouton = $('[data-tenir]', place);
  const mot = $('[data-tenir-mot]', place);
  const dit = $('[data-tenir-dit]', place);
  const suite = $('[data-suite]', place);
  if (calme) mot.textContent = 'Garder ma place';
  let tenue = 0;
  const garder = () => {
    if (place.classList.contains('est-gardee')) return;
    clearTimeout(tenue);
    bouton.classList.remove('se-remplit');
    bouton.classList.add('plein');
    bouton.setAttribute('aria-disabled', 'true');
    place.classList.add('est-gardee');
    mot.textContent = 'Place gardée';
    dit.textContent = 'Place gardée. Voici ton pass. Exemple : rien n’est réservé.';
    suite.hidden = false;
    if (navigator.vibrate) navigator.vibrate([14, 40, 26]);
  };
  bouton.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || calme || place.classList.contains('est-gardee')) return;
    bouton.classList.add('se-remplit');
    tenue = setTimeout(garder, 1400);
  });
  ['pointercancel', 'lostpointercapture'].forEach((n) => bouton.addEventListener(n, () => { clearTimeout(tenue); bouton.classList.remove('se-remplit'); }));
  bouton.addEventListener('click', garder);
  bouton.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Le film du coup d’envoi : il vient quand il approche (à un écran), joue une fois, muet, quand la moitié est à l’écran,
// et ne boucle pas. Son bouton, sous son coin : « Pause », « Lecture », puis « Rejouer » à la fin. En mouvement réduit
// ou en économie de données, son image fixe reste, et il ne joue que sur un toucher.
const film = $('[data-film]');
if (film) {
  const video = $('video', film);
  const bouton = $('[data-film-bouton]', film);
  const surUnToucher = calme || econome;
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
  const dire = (texte) => { bouton.textContent = texte; };
  const jouer = () => {
    charger();
    film.classList.add('joue');
    dire('Pause');
    video.play().catch(() => { film.classList.remove('joue'); dire('Lire le film'); });
  };
  bouton.hidden = false;
  bouton.addEventListener('click', () => {
    if (video.ended) { video.currentTime = 0; jouer(); } else if (!video.paused) { video.pause(); dire('Lecture'); } else jouer();
  });
  video.addEventListener('ended', () => { film.classList.replace('joue', 'vu'); dire('Rejouer'); });
  if (!surUnToucher) {
    const proche = new IntersectionObserver((vus) => { if (vus.some((v) => v.isIntersecting)) { proche.disconnect(); charger(); } }, { rootMargin: '100% 0px' });
    proche.observe(film);
    const moitie = new IntersectionObserver((vus) => { if (vus.some((v) => v.isIntersecting)) { moitie.disconnect(); jouer(); } }, { threshold: 0.5 });
    moitie.observe($('.film3d__cadre', film));
  }
}

// L’accueil : les objets de la marque, que le visiteur prend en main. La page est entière sans ce script.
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

// « Ta soirée, dans ta main » : tenir le bouton 1,4 s garde la place (lâché avant, il retombe), puis un appui pour
// arriver, et le sous-bock se colle. La barre d’espace et Entrée se tiennent aussi ; au lecteur d’écran et en mouvement
// réduit, un appui suffit. Une démo : rien n’est réservé, et les mots le disent à chaque pas.
const demo = $('[data-demo]');
if (demo) {
  const bouton = $('[data-garde]', demo);
  const dit = $('[data-garde-dit]', demo);
  const suite = $('[data-suite]', demo);
  const mots = demo.querySelectorAll('[data-garde-mot]');
  const ecrans = demo.querySelectorAll('.ecran');
  const pas = demo.querySelectorAll('.geste');
  const MOTS = ['Maintiens pour garder ta place', 'J’arrive au bar', 'Rejouer la démo'];
  const DITS = [
    'Maintiens le bouton, ou la barre d’espace. Au lecteur d’écran, un appui suffit.',
    'Place gardée. Voici ton pass : le bar le scanne à ton arrivée. Démo : rien n’est réservé.',
    'Tu y es. Ton sous-bock n°08 est collé dans ton album. Démo : bar et match inventés.',
  ];
  // En mouvement réduit, le geste est un bouton : son nom et sa phrase le disent.
  if (calme) { MOTS[0] = 'Garder ma place'; DITS[0] = 'Un appui garde ta place. Démo : rien n’est réservé.'; }
  const vibrer = (motif) => { if (navigator.vibrate) navigator.vibrate(motif); };
  let etape = 0, tenue = 0, tics = [], avale = false;
  const aller = (n) => {
    etape = n;
    demo.dataset.etape = n;
    bouton.classList.remove('appuye');
    ecrans.forEach((img, i) => img.classList.toggle('est-la', i === n));
    pas.forEach((li, i) => { li.classList.toggle('est-la', i === n); li.classList.toggle('est-fait', i < n); });
    mots.forEach((m) => { m.textContent = MOTS[n]; });
    dit.textContent = DITS[n];
    suite.hidden = n < 2;
  };
  const lacher = (tropTot) => {
    if (!tenue) return;
    clearTimeout(tenue); tenue = 0; tics.forEach(clearTimeout);
    bouton.classList.remove('appuye');
    if (tropTot) dit.textContent = 'Trop tôt. Maintiens jusqu’au bout.';
  };
  const tenir = () => {
    if (etape || tenue) return;
    if (calme) { aller(1); return; }
    bouton.classList.add('appuye');
    tics = [466, 933].map((t) => setTimeout(() => vibrer(8), t));
    tenue = setTimeout(() => { tenue = 0; vibrer([14, 40, 26]); aller(1); }, 1400);
  };
  const touche = (e) => e.key === ' ' || e.key === 'Enter';
  bouton.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    avale = etape === 0;
    if (avale) { if (bouton.setPointerCapture) bouton.setPointerCapture(e.pointerId); tenir(); }
  });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach((n) => bouton.addEventListener(n, () => lacher(n === 'pointerup')));
  bouton.addEventListener('keydown', (e) => {
    if (!touche(e)) return;
    if (e.repeat) { if (etape === 0 || avale) e.preventDefault(); return; }
    avale = etape === 0;
    if (avale) { e.preventDefault(); tenir(); }
  });
  bouton.addEventListener('keyup', (e) => { if (touche(e) && avale) { e.preventDefault(); lacher(true); } });
  bouton.addEventListener('click', (e) => {
    if (avale) { avale = false; return; }
    if (etape === 0) { if (e.detail === 0) aller(1); return; }
    aller(etape === 1 ? 2 : 0);
  });
  bouton.addEventListener('contextmenu', (e) => e.preventDefault());
  if (calme) aller(0);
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

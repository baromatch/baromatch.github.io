/* La page Presse, deux gestes plus courts. Sans ce fichier, tout y est : un texte se prend d’un toucher, un film est un
   lien vers son fichier.
   1. « Copier » : un bouton à côté de chaque texte, seulement si le navigateur sait copier ; une copie refusée le dit, et le
      texte reste à prendre à la main.
   2. Un film : un toucher sur sa carte, ou sur « Voir le film », le joue dans la carte, sans quitter la page. */
(() => {
  const dit = document.querySelector('[data-copie-dite]');
  if (navigator.clipboard?.writeText) {
    for (const bouton of document.querySelectorAll('[data-copie]')) {
      const mot = bouton.firstChild;
      const sonMot = mot.data;
      let retour;
      bouton.hidden = false;
      bouton.addEventListener('click', async () => {
        clearTimeout(retour);
        let pris = true;
        try {
          await navigator.clipboard.writeText(document.getElementById(bouton.dataset.copie).textContent.trim());
        } catch { pris = false; }
        mot.data = pris ? 'Copié' : 'Copie refusée';
        dit.textContent = pris ? 'C’est copié.' : 'Ton navigateur refuse la copie : prends le texte à la main.';
        bouton.classList.toggle('est-pris', pris);
        retour = setTimeout(() => { mot.data = sonMot; dit.textContent = ''; bouton.classList.remove('est-pris'); }, 2400);
      });
    }
  }

  for (const bloc of document.querySelectorAll('.film-bloc')) {
    const carte = bloc.querySelector('.film-carte');
    let film;
    const jouer = (geste) => {
      // Un nouvel onglet demandé : le lien fait son travail.
      if (geste.button || geste.metaKey || geste.ctrlKey || geste.shiftKey || geste.altKey) return;
      geste.preventDefault();
      if (!film) {
        film = document.createElement('video');
        Object.assign(film, { src: carte.href, poster: carte.querySelector('img').currentSrc, controls: true, muted: true, playsInline: true, width: 540, height: 960 });
        film.setAttribute('controlslist', 'nodownload');
        film.setAttribute('aria-label', carte.dataset.nom);
        const cadre = document.createElement('div');
        cadre.className = carte.className;
        cadre.append(film, carte.querySelector('.film-carte__pied'));
        carte.replaceWith(cadre);
      }
      film.focus();
      film.play().catch(() => {});
    };
    for (const lien of bloc.querySelectorAll('.film-carte, .prise--voir')) lien.addEventListener('click', jouer);
  }
})();

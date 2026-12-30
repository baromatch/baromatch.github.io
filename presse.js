/* La page Presse, deux gestes plus courts. Sans ce fichier, tout y est : un texte se prend d’un toucher, un film est un
   lien vers son fichier.
   1. « Copier » : un bouton à côté de chaque texte, seulement si le navigateur sait copier ; une copie refusée le dit, et le
      texte reste à prendre à la main.
   2. Un film : un toucher sur sa carte, ou sur « Voir le film », le joue dans la carte, sans quitter la page. */
(() => {
  const dit = document.querySelector('[data-copie-dite]');
  // Un texte qui a du gras (« pour ton site ») garde ses paragraphes et son gras dans un article ; ailleurs (un message), le texte seul.
  // Nos balises de mise en page restent chez nous.
  const copier = async (bloc) => {
    const texte = bloc.textContent.trim();
    if (window.ClipboardItem && bloc.querySelector('b')) {
      const riche = bloc.innerHTML.replace(/<\/?span[^>]*>/g, '').trim().split('\n\n').map((p) => `<p>${p.replaceAll('\n', '<br>')}</p>`).join('');
      const prise = { 'text/plain': new Blob([texte], { type: 'text/plain' }), 'text/html': new Blob([riche], { type: 'text/html' }) };
      try { return await navigator.clipboard.write([new ClipboardItem(prise)]); } catch { /* le texte seul, juste après */ }
    }
    return navigator.clipboard.writeText(texte);
  };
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
          await copier(document.getElementById(bouton.dataset.copie));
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

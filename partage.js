// Le bloc « Partager » : generateur/partage.mjs dit ce que fait ce fichier, et pourquoi.
(() => {
  document.addEventListener('touchstart', () => {}, { passive: true });

  const imprimer = document.querySelector('.geste[data-imprimer]');
  if (imprimer) {
    imprimer.addEventListener('click', () => {
      const { classList } = document.documentElement;
      classList.add('imprime-l-affiche');
      window.addEventListener('afterprint', () => classList.remove('imprime-l-affiche'), { once: true });
      window.print();
    });
  }

  const bloc = document.querySelector('.partage');
  if (!bloc) return;
  const { titre, message, adresse, copie, echec } = bloc.dataset;
  const natif = bloc.querySelector('.partage__natif');
  const whatsapp = bloc.querySelector('.partage__whatsapp');
  const copier = bloc.querySelector('.partage__copier');
  const lien = bloc.querySelector('.partage__lien');
  const statut = bloc.querySelector('.partage__statut');
  const dire = (texte) => { statut.textContent = texte; };

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    copier.hidden = false;
    lien.hidden = true;
  }

  const sansLeBoutonDuTelephone = () => {
    natif.hidden = true;
    whatsapp.hidden = false;
  };

  copier.addEventListener('click', async () => {
    dire('');
    try {
      await navigator.clipboard.writeText(adresse);
      dire(copie);
    } catch {
      lien.hidden = false;
      dire(echec);
    }
  });

  if (typeof navigator.share !== 'function') {
    sansLeBoutonDuTelephone();
    return;
  }
  natif.hidden = false;
  whatsapp.hidden = true;
  natif.addEventListener('click', async () => {
    try {
      await navigator.share({ title: titre, ...(message && { text: message }), url: adresse });
    } catch (erreur) {
      if (!erreur || erreur.name !== 'AbortError') sansLeBoutonDuTelephone();
    }
  });
})();

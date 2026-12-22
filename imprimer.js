// Le bouton « Imprimer » des trois feuilles à imprimer (/matchs/affiche/, l’affiche d’un bar, la feuille du patron :
// generateur/affiche.mjs) : il ouvre la fenêtre d’impression du navigateur, où seule la feuille sort (affiche.css). Rien n’est
// lu, rien n’est envoyé, rien n’est gardé.
(() => {
  document.querySelector('[data-imprimer]')?.addEventListener('click', () => window.print());
})();

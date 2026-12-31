// Des mots qui ne sont vrais qu’un temps : generateur/gabarits.mjs, SCRIPT_DES_PLACES.
(() => {
  let attente;
  const relire = () => {
    clearTimeout(attente);
    let prochaine = Infinity;
    for (const phrase of document.querySelectorAll('[data-jusqua][data-sinon]')) {
      const jusqua = Date.parse(phrase.dataset.jusqua);
      if (Number.isNaN(jusqua)) continue;
      if (Date.now() >= jusqua) {
        phrase.textContent = phrase.dataset.sinon;
        phrase.removeAttribute('data-jusqua');
      } else prochaine = Math.min(prochaine, jusqua);
    }
    if (prochaine !== Infinity) attente = setTimeout(relire, Math.min(prochaine - Date.now(), 2 ** 31 - 1));
  };
  relire();
  addEventListener('pageshow', (e) => { if (e.persisted) relire(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) relire(); });
})();

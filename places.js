// Ce qui n’est vrai qu’un temps, sur « Ce soir » et la page d’un bar (écrites par le générateur) : ces mots portent
// l’heure où ils cessent d’être vrais (data-jusqua) et ce qui les remplace alors (data-sinon). Un nombre de places : le
// passage qui l’a écrit, plus les trois heures de vie de la page, puis la phrase sans nombre. Un match « Commencé » : trois
// heures après son coup d’envoi, « Joué ». Une page restée en ligne plus longtemps, parce qu’un passage n’a pas eu lieu, ne
// dit donc plus une chose d’il y a des heures. Des mots remplacent des mots, rien ne bouge autour. Rien n’est lu ailleurs
// que dans la page, rien n’est envoyé, rien n’est gardé ; sans ce fichier, la page dit sa phrase telle qu’écrite, avec son
// heure. Une page restée ouverte change à l’heure dite ; une page rouverte par « Précédent » ou revenue au premier plan
// (onglet retrouvé, téléphone déverrouillé : un minuteur peut s’y être tu) est relue.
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
    // Un minuteur n’attend pas plus de 2^31 - 1 ms (24,8 jours) : au-delà, il sonnerait tout de suite, en boucle.
    if (prochaine !== Infinity) attente = setTimeout(relire, Math.min(prochaine - Date.now(), 2 ** 31 - 1));
  };
  relire();
  addEventListener('pageshow', (e) => { if (e.persisted) relire(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) relire(); });
})();

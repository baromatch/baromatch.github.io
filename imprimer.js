// Pourquoi ces nombres : generateur/affiche.mjs
(() => {
  document.querySelector('[data-imprimer]')?.addEventListener('click', () => window.print());
  const affiche = document.querySelector('.affiche:not(.affiche--bar, .affiche--patron, .affiche--vide)');
  if (!affiche) return;
  const ajuster = () => {
    const toutes = [...affiche.querySelectorAll('.affiche-ligne')];
    const cochees = toutes.filter((ligne) => ligne.querySelector(':checked'));
    const lignes = cochees.length ? cochees : toutes;
    const jours = new Set(lignes.map((ligne) => ligne.closest('.affiche-jour'))).size;
    const essai = affiche.cloneNode();
    essai.className = 'affiche-essai';
    essai.append(...lignes.map((ligne) => {
      const nom = ligne.querySelector('.affiche-match__nom').cloneNode(true);
      nom.style.width = `${94 - Math.min(32, ligne.querySelector('.affiche-competition').textContent.length * 2.1)}mm`;
      return nom;
    }));
    affiche.append(essai);
    const tient = (points) => {
      essai.style.fontSize = `${points}pt`;
      return [...essai.children].reduce((haut, nom) => haut + Math.max(10.3, nom.offsetHeight / 3.78 + 2.4), jours * 2.4) <= 184;
    };
    affiche.style.setProperty('--nom', `${[20, 19, 18, 17, 16, 15, 14, 13, 12].find(tient) ?? 20}pt`);
    essai.remove();
  };
  document.fonts.ready.then(ajuster);
  document.fonts.addEventListener('loadingdone', ajuster);
  affiche.addEventListener('change', ajuster);
  addEventListener('beforeprint', ajuster);
})();

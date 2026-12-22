// Le bouton « Imprimer » des trois feuilles à imprimer (/matchs/affiche/, l’affiche d’un bar, la feuille du patron :
// generateur/affiche.mjs) : il ouvre la fenêtre d’impression du navigateur, où seule la feuille sort (affiche.css). Rien n’est
// envoyé, rien n’est gardé ; sur l’affiche de la semaine, il regarde quelles cases sont cochées, le temps de mesurer.
(() => {
  document.querySelector('[data-imprimer]')?.addEventListener('click', () => window.print());

  // L’affiche de la semaine tient sur une feuille jusqu’à 14 matchs. Des noms longs (« Fulham – Brighton & Hove Albion ») prennent deux
  // lignes : à 20 points, onze matchs anglais envoyaient le QR code, seul, sur une seconde feuille (le jury, 22 décembre 2026). Les noms à
  // imprimer (ceux des cases cochées, sinon tous) sont donc mesurés à la largeur du papier, et prennent la plus grande taille, de 20 à 12
  // points, qui tient (affiche.css, --nom). Au-delà, l’affiche passe sur deux feuilles, à 20 points. Sans ce script : 20 points.
  const affiche = document.querySelector('.affiche:not(.affiche--bar, .affiche--patron, .affiche--vide)');
  if (!affiche) return;
  // En millimètres, sur l’A4 (l’A3 agrandit tout) : la place des jours entre la tête et le pied, une ligne d’une heure seule, et ce qui
  // entoure un nom ou un jour.
  const PLACE = 184;
  const [LIGNE, AUTOUR] = [10.3, 2.4];
  const ajuster = () => {
    const lignes = [...affiche.querySelectorAll('.affiche-ligne')];
    const cochees = lignes.filter((ligne) => ligne.querySelector(':checked'));
    const aImprimer = cochees.length ? cochees : lignes;
    const jours = new Set(aImprimer.map((ligne) => ligne.closest('.affiche-jour'))).size;
    const essai = affiche.querySelector('.affiche-lignes').cloneNode(false);
    essai.className = 'affiche-essai';
    essai.append(...aImprimer.map((ligne) => ligne.querySelector('.affiche-match__nom').cloneNode(true)));
    affiche.append(essai);
    const tient = (points) => {
      essai.style.fontSize = `${points}pt`;
      return [...essai.children].reduce((haut, nom) => haut + Math.max(LIGNE, (nom.offsetHeight * 25.4) / 96 + AUTOUR), jours * AUTOUR) <= PLACE;
    };
    affiche.style.setProperty('--nom', `${[20, 19, 18, 17, 16, 15, 14, 13, 12].find(tient) ?? 20}pt`);
    essai.remove();
  };
  document.fonts.ready.then(ajuster);
  affiche.addEventListener('change', ajuster);
  addEventListener('beforeprint', ajuster);
})();

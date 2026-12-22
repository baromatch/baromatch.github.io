// Ce qui dépasse à gauche ou à droite de l’écran, et la page qui défile de côté (texte agrandi : tests/texte-agrandi.spec.mjs,
// et l’accueil sans bar : tests/accueil-sans-bar.spec.mjs). À passer à page.evaluate.
//
// Hors jeu : le verre et son halo (coupés exprès par leur section), les lumières floues de la carte du prochain match et du
// téléphone de démo et leurs halos (des décors aria-hidden que leur cadre rogne exprès : .coup, .g-ecran), les dessins, le
// lien d’évitement (posé hors de l’écran exprès) et les champs pièges des robots.
// (Et le contenu des rangées qui défilent de côté exprès : « Ton club » sur l’accueil (.clubs) ; avec leur propre barre, le programme du soir, et les
// moments de la soirée au téléphone ; la page, elle, ne défile pas de côté : `defile`.)
// (Et le plan de Paris de l’accueil, dans son ciel aria-hidden, .ciel : plus large que l’écran exprès, tant que le ciel le
// coupe à son bord ; le ciel lui-même se mesure.)
// (Et l’encre d’une affiche de match, dans son cadre aria-hidden, .tirage, qui la coupe : l’affiche, elle, se mesure ; et le
// sous-bock de la marque quand il glisse sous celui du soir, coupé au bord par le premier écran : celui du soir se mesure.)
// (Et l’image de la porte d’À propos, dans sa scène, .porte__scene : le bar en carton, plus large que l’écran exprès, tant que la
// scène le coupe à son bord ; la scène et sa phrase, elles, se mesurent.)
// (Et l’intérieur du bar de l’accueil, à 21:00, .salle : il s’avance un peu en entrant, tant que le récit le coupe à son bord.)
export const lireLesDebordements = (onglet) => onglet.evaluate(() => {
  const largeur = document.documentElement.clientWidth;
  const dehors = [];
  for (const e of document.querySelectorAll('body *')) {
    if (!e.getClientRects().length) continue;
    if (e.closest('.verre, svg, .lien-evitement, .attente__piege, .formulaire__piege, .visuellement-cache, .clubs li, .guide__rail, .instants, .geste__lumiere, .coup__lumiere, .g-ecran__halo, .g-verre__vague')) continue;
    const ciel = e.closest('.ciel');
    if (ciel && ciel !== e && ciel.getAttribute('aria-hidden') === 'true' && getComputedStyle(ciel).overflow === 'hidden') continue;
    const tirage = e.closest('.tirage[aria-hidden="true"]');
    if (tirage && tirage !== e && getComputedStyle(tirage).overflow === 'hidden') continue;
    const dessous = e.closest('[aria-hidden="true"] .galet--marque');
    if (dessous && document.querySelector('.galet--soir:not([hidden])') && getComputedStyle(dessous.closest('.ici')).overflowX === 'clip') continue;
    const scene = e.closest('.porte__facade, .porte__salle')?.closest('.porte__scene');
    if (scene && getComputedStyle(scene).overflow === 'hidden') continue;
    const salle = e.closest('.salle');
    if (salle && salle !== e && getComputedStyle(salle.closest('.est-vivante') ?? salle).overflowX === 'clip') continue;
    const r = e.getBoundingClientRect();
    if (r.right > largeur + 0.5 || r.left < -0.5) {
      dehors.push(`${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${e.className && typeof e.className === 'string' ? `.${e.className.split(' ')[0]}` : ''} « ${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)} » de ${Math.round(r.left)} à ${Math.round(r.right)} px`);
    }
  }
  return { defile: document.documentElement.scrollWidth > largeur, dehors };
});

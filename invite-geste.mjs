/* Baromatch — « Garde le doigt dessus » : le geste qui garde la place, le même que dans l’appli.
   Le doigt se pose, ne bouge pas, et la lumière part de lui ; lâché avant la fin, rien n’est gardé et la page le dit. Un appui de
   clavier ou de lecteur d’écran garde la place tout de suite : c’est un choix clair, pas un doigt qui glisse.
   Sur un téléphone, un appui long appartient d’abord au système (menu, sélection, loupe) : le geste le lui retire, sur ce rond-là
   seulement, et la page ne défile pas sous le doigt. */

/** Le doigt immobile, puis tenu : les durées de l’appli. */
export const IMMOBILE_MS = 180;
export const TENUE_MS = 1400;
/** Au-delà, le doigt est parti ailleurs. */
const DERIVE_PX = 60;
/** Un appui plus court n’est pas un essai : c’est quelqu’un qui a touché, comme on touche un bouton. */
const TOUCHE_MS = IMMOBILE_MS + 80;

/** La lumière part franchement, puis arrive en douceur. */
export const avance = (part) => 1 - (1 - part) ** 1.6;

/**
 *   pret()              faux : il manque quelque chose, rien ne part (la page dit quoi)
 *   surLumiere(part)    0 à 1, à chaque image
 *   surFin(appui)       le geste est allé au bout ; appui : au clavier
 *   surLache(bref)      lâché trop tôt ; bref : à peine touché
 *   surManque()         il manquait quelque chose
 */
export function tenir(bouton, { pret, surLumiere, surFin, surLache, surManque }) {
  let geste = null;           // { id, x, y, debut, image }

  const finir = () => {
    if (!geste) return null;
    const fini = geste;
    geste = null;
    cancelAnimationFrame(fini.image);
    return fini;
  };

  function battre(maintenant) {
    if (!geste) return;
    const part = Math.min(1, Math.max(0, (maintenant - geste.debut - IMMOBILE_MS) / TENUE_MS));
    surLumiere(avance(part));
    if (part < 1) { geste.image = requestAnimationFrame(battre); return; }
    finir();
    surFin(false);
  }

  function lacher() {
    const fini = finir();
    if (!fini) return;
    if (!fini.pret) surManque();
    else surLache(performance.now() - fini.debut < TOUCHE_MS);
  }

  bouton.addEventListener("pointerdown", (e) => {
    if (geste || e.button > 0 || !e.isPrimary || bouton.getAttribute("aria-disabled") === "true") return;
    const debut = performance.now();
    geste = { id: e.pointerId, x: e.clientX, y: e.clientY, debut, pret: pret(), image: 0 };
    try { bouton.setPointerCapture(e.pointerId); } catch { /* le doigt est déjà parti */ }
    if (geste.pret) geste.image = requestAnimationFrame(battre);
  });
  bouton.addEventListener("pointermove", (e) => {
    if (geste && e.pointerId === geste.id && Math.hypot(e.clientX - geste.x, e.clientY - geste.y) > DERIVE_PX) lacher();
  });
  for (const fin of ["pointerup", "pointercancel", "lostpointercapture"]) bouton.addEventListener(fin, (e) => { if (geste?.id === e.pointerId) lacher(); });
  addEventListener("blur", lacher);
  document.addEventListener("visibilitychange", () => { if (document.hidden) lacher(); });

  bouton.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  bouton.addEventListener("contextmenu", (e) => e.preventDefault());
  // Un clic sans doigt ni souris vient d’un clavier ou d’un lecteur d’écran ; les autres suivent un appui déjà compté.
  bouton.addEventListener("click", (e) => {
    e.preventDefault();
    if (e.detail !== 0 || geste || bouton.getAttribute("aria-disabled") === "true") return;
    if (pret()) surFin(true); else surManque();
  });
}

// Attendre qu’une page soit finie avant de mesurer ce qui est sous le premier écran.
// Sur « Pour les bars », pour-les-bars-amorce.js ne demande le formulaire et pour-les-bars.css qu’après le premier
// affichage, donc après la fin du goto() : sans cette attente, un test lit le formulaire encore invisible et la page
// sans sa feuille. Sur l’accueil, accueil-nuit.js fait de même pour le récit (leRecitEstLa). Ailleurs, rien à attendre.
export const attendreLaPageFinie = async (onglet) => {
  if (new URL(onglet.url()).pathname === '/') await attendreLeRecit(onglet);
  if (new URL(onglet.url()).pathname !== '/pour-les-bars.html') return;
  await onglet.waitForFunction(() => {
    const formulaire = document.getElementById('demande');
    const feuille = [...document.styleSheets].some((s) => (s.href ?? '').endsWith('/pour-les-bars.css') && s.cssRules.length > 0);
    return feuille && !!formulaire && !formulaire.hidden && getComputedStyle(formulaire).visibility !== 'hidden';
  });
};

// Le récit de l’accueil est entier : sa feuille s’applique (--recit : certains navigateurs l’appliquent un instant après
// l’avoir reçue, et la classe est-vivante ne suffit donc pas), son script a tout posé (le bouton du second film, sa
// dernière ligne) et la page ne corrige plus son défilement. Sans script, la feuille vient par <noscript> avec la page :
// rien à attendre. À passer à waitForFunction.
export const leRecitEstLa = () => {
  const soiree = document.querySelector('[data-soiree]');
  if (!soiree || document.querySelector('noscript')?.children.length) return true;
  return getComputedStyle(soiree).getPropertyValue('--recit').trim() === '1'
    && [...document.querySelectorAll('[data-film-bouton]')].every((b) => !b.hidden)
    && document.documentElement.style.overflowAnchor === '';
};
export const attendreLeRecit = async (onglet) => {
  if (!await onglet.evaluate(leRecitEstLa)) await onglet.waitForFunction(leRecitEstLa, null, { timeout: 15_000 });
};

// Le sous-bock du soir est posé sur l’accueil : il arrive 0,4 s après le chargement, tombe (0,8 s), puis ne garde rien de sa chute
// (accueil-nuit.js). Avant, une mesure le prendrait en l’air, hors de l’écran. Un accueil sans match à venir, ou sans script, n’en a
// pas : rien à attendre. À passer à waitForFunction.
export const leSousBockEstPose = () => {
  const soir = document.querySelector('[data-sb-soir]');
  const prochain = document.querySelector('[data-ligne][data-coup-d-envoi]');
  if (!soir || !prochain || document.querySelector('noscript')?.children.length || Date.now() >= Date.parse(prochain.dataset.fin)) return true;
  return !soir.hidden && !soir.classList.contains('galet--pose');
};

// Retenir la première demande d’un fichier ; les suivantes passent (ensuite : après tant de millisecondes). Chromium 141
// redemande une feuille de style quand son « media » change : retenir aussi cette seconde demande l’empêcherait à jamais
// de s’appliquer.
export const retenir = async (onglet, motif, { ensuite = 0 } = {}) => {
  let tenue = null;
  let dire;
  const demandee = new Promise((ok) => { dire = ok; });
  await onglet.route(motif, async (route) => {
    if (!tenue) { tenue = route; dire(); return; }
    if (ensuite) await new Promise((ok) => { setTimeout(ok, ensuite); });
    await route.continue();
  });
  return { demandee, laisser: () => tenue.continue() };
};

// La police est arrivée : le cœur de Bricolage Grotesque est chargé, et plus aucune police n’est en chemin. Pas
// « chaque police chargée » : les deux autres fichiers de Bricolage Grotesque et la police de secours (styles.css) restent
// « unloaded » tant que la page n’en a pas besoin. À passer à waitForFunction.
export const laPoliceEstLa = () => [...document.fonts].some((police) => police.family === 'Bricolage Grotesque' && police.status === 'loaded')
  && [...document.fonts].every((police) => police.status !== 'loading');

// « Pour les bars » lente, comme sur une machine chargée : sa police (demandée dès la tête, en préchargement)
// retenue 1,5 s. Le premier affichage vient alors avant « load » (la police s’affiche en remplacement, font-display:
// swap), et l’amorce demande la feuille et le script pendant que la page charge encore ; une feuille ou un script que le
// test retient retient alors « load » aussi. Un tel test n’attend que le HTML lu (goto avec waitUntil:
// 'domcontentloaded'), jamais « load ». Rend de quoi attendre que la police soit partie vers la page, ce que le test
// fait avant de finir, et qui vérifie qu’elle a bien été retenue (sinon le test ne reproduirait plus la page lente).
export const ralentirLaPolice = async (onglet) => {
  const envois = [];
  await onglet.route('**/fonts/bricolage-grotesque.woff2', (route) => {
    const envoi = new Promise((resoudre) => { setTimeout(resoudre, 1_500); }).then(() => route.continue());
    envois.push(envoi);
    return envoi;
  });
  return async () => {
    if (envois.length === 0) throw new Error('ralentirLaPolice : la police n’a pas été demandée, rien n’a été retenu');
    await Promise.all(envois);
  };
};

// Les images paresseuses (loading="lazy") ne se chargent qu’en approchant de l’écran : la page défile jusqu’en bas,
// revient en haut, puis chaque image affichée est chargée (une image cachée à cette largeur ne se charge jamais).
// Pour une capture pleine page qui montre toutes les images, ou pour vérifier qu’elles se chargent.
export const chargerLesImages = async (onglet) => {
  await onglet.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight / 2) {
      window.scrollTo(0, y);
      await new Promise((suite) => requestAnimationFrame(() => requestAnimationFrame(suite)));
    }
    // Les rangées qui défilent de côté (les moments de la soirée, au téléphone) : le visiteur les amène à l'écran et les
    // fait défiler aussi, pour que leurs images paresseuses se chargent.
    for (const rangee of document.querySelectorAll('.instants, .guide__rail')) {
      rangee.scrollIntoView({ block: 'center' });
      for (let x = 0; x <= rangee.scrollWidth; x += rangee.clientWidth / 2) {
        rangee.scrollLeft = x;
        await new Promise((suite) => { setTimeout(suite, 120); });
      }
      rangee.scrollLeft = 0;
    }
    window.scrollTo(0, 0);
  });
  await onglet.waitForFunction(() => [...document.images].filter((image) => image.getClientRects().length > 0)
    .every((image) => image.complete));
};

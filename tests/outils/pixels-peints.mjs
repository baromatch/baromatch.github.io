// Le contraste des petits textes, mesuré sur ce que le navigateur PEINT, pixel par pixel : ce que tests/outils/textes-peints.mjs
// ne voit pas, lui qui n’empile que des couleurs de fond. Une ombre portée (celle d’un cadre d’écran, sous sa légende), un halo
// de lumière, un dégradé : aucun n’est une couleur de fond d’un ancêtre, et chacun peut grignoter le contraste d’un texte.
//
// mesurerAuPixel(page, nuit) : le texte de la page est caché (couleur transparente, soulignements et ombres de texte retirés), la
// page est photographiée de haut en bas, un écran à la fois (ce qui est fixe ou collant se peint donc là où le visiteur le
// voit ; une ligne qu’il couvre se mesure à une autre position), et derrière chaque ligne de texte (les rectangles que le navigateur donne pour ses caractères) chaque pixel est
// comparé à la couleur du texte posée dessus. Le pire pixel de chaque ligne en est le contraste. `nuit` : les moments de nuit
// de la page (un sélecteur CSS), que la mesure laisse de côté. Le texte caché l’est par une feuille construite (adoptedStyleSheets) :
// la politique de sécurité de la page, qui n’admet pas de style en ligne, n’a pas à être contournée.
//
// { grandTexte: 'à l’encre' } : un texte en très grand (24 px et plus) est composé serré (une hauteur de ligne de 0,74 à 1) : sa boîte
// déborde sur ses voisins, un filet, le bord d’une photo, qui ne sont pas derrière ses lettres. Ces lignes-là se mesurent alors sur
// les seuls pixels que leurs lettres couvrent, trouvés en comparant la photo du texte à celle où il est caché ; une ligne dont aucune
// lettre ne se voit est rendue à 1:1. De même pour un petit texte composé aussi serré (le « e » de « 11e »). Les autres petits textes
// gardent la règle la plus stricte, toute leur boîte.
import { inflateSync } from 'node:zlib';
import { TOUJOURS_HORS_JEU } from './textes-peints.mjs';

// Une capture du navigateur (PNG, 8 bits, RGB ou RGBA, sans entrelacement) lue en pixels RGBA : rien d’autre que Node.
export const lirePng = (png) => {
  if (png.readUInt32BE(0) !== 0x89504e47) throw new Error('lirePng : ce n’est pas un PNG');
  let place = 8;
  let entete = null;
  const morceaux = [];
  while (place < png.length) {
    const taille = png.readUInt32BE(place);
    const type = png.toString('latin1', place + 4, place + 8);
    const donnees = png.subarray(place + 8, place + 8 + taille);
    if (type === 'IHDR') entete = { largeur: donnees.readUInt32BE(0), hauteur: donnees.readUInt32BE(4), profondeur: donnees[8], couleur: donnees[9], entrelace: donnees[12] };
    if (type === 'IDAT') morceaux.push(donnees);
    if (type === 'IEND') break;
    place += 12 + taille;
  }
  if (!entete || entete.profondeur !== 8 || ![2, 6].includes(entete.couleur) || entete.entrelace !== 0) {
    throw new Error(`lirePng : un PNG de 8 bits, RGB ou RGBA, sans entrelacement est attendu (lu : ${JSON.stringify(entete)})`);
  }
  const canaux = entete.couleur === 6 ? 4 : 3;
  const { largeur, hauteur } = entete;
  const ligne = largeur * canaux;
  const brut = inflateSync(Buffer.concat(morceaux));
  const pixels = new Uint8Array(largeur * hauteur * 4);
  let precedente = new Uint8Array(ligne);
  for (let y = 0; y < hauteur; y += 1) {
    const filtre = brut[y * (ligne + 1)];
    const courante = new Uint8Array(brut.buffer, brut.byteOffset + y * (ligne + 1) + 1, ligne).slice();
    for (let i = 0; i < ligne; i += 1) {
      const gauche = i >= canaux ? courante[i - canaux] : 0;
      const haut = precedente[i];
      const hautGauche = i >= canaux ? precedente[i - canaux] : 0;
      let predit = 0;
      if (filtre === 1) predit = gauche;
      else if (filtre === 2) predit = haut;
      else if (filtre === 3) predit = (gauche + haut) >> 1;
      else if (filtre === 4) {
        const p = gauche + haut - hautGauche;
        const pg = Math.abs(p - gauche);
        const ph = Math.abs(p - haut);
        const pgh = Math.abs(p - hautGauche);
        predit = pg <= ph && pg <= pgh ? gauche : ph <= pgh ? haut : hautGauche;
      } else if (filtre !== 0) throw new Error(`lirePng : filtre inconnu (${filtre})`);
      courante[i] = (courante[i] + predit) & 255;
    }
    for (let x = 0; x < largeur; x += 1) {
      const d = (y * largeur + x) * 4;
      pixels[d] = courante[x * canaux];
      pixels[d + 1] = courante[x * canaux + 1];
      pixels[d + 2] = courante[x * canaux + 2];
      pixels[d + 3] = canaux === 4 ? courante[x * canaux + 3] : 255;
    }
    precedente = courante;
  }
  return { largeur, hauteur, pixels };
};

// Le texte caché : sa couleur, son remplissage, son souligné et son ombre disparaissent ; la mise en page ne bouge pas d’un pixel.
// Le nom qui fait le tour du sous-bock du pied, une encre du dessin, aussi : la boîte de la première ligne le touche, ses lettres jamais
// (tests/cadre.spec.mjs le mesure à l’encre).
const TEXTE_CACHE = `*, *::before, *::after, *::placeholder, *::marker {
  color: transparent !important; -webkit-text-fill-color: transparent !important; text-decoration: none !important;
  text-shadow: none !important; caret-color: transparent !important;
}
.pied__sb .sb__bord { fill: transparent !important; }`;

// Chaque ligne de texte visible tout entière à l’écran, là où elle est : son rectangle (en pixels de l’écran), la couleur de son
// texte (avec l’opacité de ses ancêtres), et de quoi la nommer. L’ordre d’un passage à l’autre est le même (la page n’a pas bougé
// de place) : `cle` retrouve la même ligne à une autre position de défilement.
const lireLesLignes = (nuit) => {
  const lignes = [];
  // Ce qui est fixe et couvre la page (le bandeau du bas) : une ligne qu’il couvre ne se lit pas à cette position, elle
  // se mesure à une autre (un décor fixe sans pointeur, derrière la page, ne couvre rien). Le bandeau de la feuille de match
  // (.bandeau__barre, dans une boîte fixe sans pointeur) couvre, lui, quand il est là.
  const couvrants = [...document.querySelectorAll('body *')]
    .filter((e) => (getComputedStyle(e).position === 'fixed' && getComputedStyle(e).pointerEvents !== 'none' || e.matches('.bandeau__barre')) && e.checkVisibility())
    .map((e) => ({ e, r: e.getBoundingClientRect() }));
  // Le fondu du bandeau du bas (.menu::after, sans pointeur) estompe la page juste au-dessus de lui : une ligne qu’il touche
  // se mesure, elle aussi, à une autre position, là où le visiteur la lit (le blanc sur la nuit y perdait son fond).
  const menu = document.querySelector('.menu');
  const fondu = menu && getComputedStyle(menu, '::after');
  if (fondu && fondu.position === 'fixed' && fondu.content !== 'none' && Number(fondu.opacity) > 0) {
    const bas = window.innerHeight - (parseFloat(fondu.bottom) || 0);
    couvrants.push({ e: menu, r: { left: 0, right: window.innerWidth, top: bas - (parseFloat(fondu.height) || 0), bottom: bas } });
  }
  const marcheur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let rang = 0;
  for (let texte = marcheur.nextNode(); texte; texte = marcheur.nextNode()) {
    rang += 1;
    if (!texte.textContent.trim()) continue;
    const element = texte.parentElement;
    if (!element || element.closest(`${nuit}, script, style, svg, noscript, [hidden]`)) continue;
    if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    // Un texte rangé dans une boîte de 1 px (l’heure d’un match, déjà dite par la ligne d’avant) est pour les lecteurs d’écran.
    if (element.getBoundingClientRect().width <= 1.5) continue;
    // « color(srgb r v b / a) » (de 0 à 1) pour une couleur de color-mix(), « rgb(…) » sinon.
    const css = getComputedStyle(element).color;
    const k = css.startsWith('color(srgb ') ? 255 : 1;
    const [r, v, b] = css.match(/[\d.]+/g).map(Number).slice(0, 3).map((c) => c * k);
    const a = Number(css.match(/[\d.]+/g)[3] ?? 1);
    let opacite = 1;
    for (let e = element; e; e = e.parentElement) opacite *= Number(getComputedStyle(e).opacity);
    // Du premier au dernier caractère qui se voit : l’espace au bout d’un texte n’a pas d’encre, et sa boîte touche ce qui le suit.
    const plage = document.createRange();
    plage.setStart(texte, texte.data.search(/\S/));
    plage.setEnd(texte, texte.data.trimEnd().length);
    [...plage.getClientRects()].forEach((rect, i) => {
      if (rect.width < 2 || rect.height < 2) return;
      // Une ligne coupée par le bord de l’écran se mesure à une autre position de défilement, où elle est entière.
      if (rect.top < 0 || rect.left < 0 || rect.bottom > window.innerHeight || rect.right > window.innerWidth) return;
      if (couvrants.some(({ e, r }) => !e.contains(element) && rect.left < r.right && r.left < rect.right && rect.top < r.bottom && r.top < rect.bottom)) return;
      lignes.push({
        cle: `${rang}:${i}`,
        quoi: `${element.tagName.toLowerCase()}${element.className && typeof element.className === 'string' ? `.${element.className.split(' ')[0]}` : ''} « ${texte.textContent.trim().slice(0, 28)} »`,
        couleur: { r, v, b, a: a * opacite },
        taille: parseFloat(getComputedStyle(element).fontSize), graisse: Number(getComputedStyle(element).fontWeight), affiche: Boolean(element.closest('.belle')),
        serre: parseFloat(getComputedStyle(element).lineHeight) < parseFloat(getComputedStyle(element).fontSize) * 1.1,
        gauche: rect.left, haut: rect.top, droite: rect.right, bas: rect.bottom,
      });
    });
  }
  // Où la page est défilée à l’instant de la lecture (le même tour de script que les rectangles) et jusqu’où elle peut l’être.
  return { lignes, haut: window.scrollY, maximum: document.documentElement.scrollHeight - window.innerHeight };
};

// La luminance relative de WCAG pour chaque valeur de canal, une fois pour toutes.
const LINEAIRE = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const luminance = (r, v, b) => 0.2126 * LINEAIRE[Math.round(r)] + 0.7152 * LINEAIRE[Math.round(v)] + 0.0722 * LINEAIRE[Math.round(b)];
const hex = (r, v, b) => `#${[r, v, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase()}`;

// Le pire pixel derrière une ligne : le texte (sa couleur et son opacité) posé sur lui, comme l’œil le voit.
const pireDerriere = (image, ligne) => {
  const { r, v, b, a } = ligne.couleur;
  const x0 = Math.max(0, Math.floor(ligne.gauche));
  const x1 = Math.min(image.largeur, Math.ceil(ligne.droite));
  const y0 = Math.max(0, Math.floor(ligne.haut));
  const y1 = Math.min(image.hauteur, Math.ceil(ligne.bas));
  let pire = { rapport: Infinity, fond: null, texte: null, x: 0, y: 0 };
  let pixels = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const d = (y * image.largeur + x) * 4;
      const [fr, fv, fb] = [image.pixels[d], image.pixels[d + 1], image.pixels[d + 2]];
      const tr = r * a + fr * (1 - a);
      const tv = v * a + fv * (1 - a);
      const tb = b * a + fb * (1 - a);
      const lt = luminance(tr, tv, tb);
      const lf = luminance(fr, fv, fb);
      const rapport = (Math.max(lt, lf) + 0.05) / (Math.min(lt, lf) + 0.05);
      pixels += 1;
      if (rapport < pire.rapport) pire = { rapport, fond: hex(fr, fv, fb), texte: hex(tr, tv, tb), x, y };
    }
  }
  return pixels === 0 ? null : { ...pire, pixels };
};

// Le pire pixel sous les lettres d’une ligne : `image` sans le texte, `avecTexte` la même vue avec lui. Un pixel est à une lettre quand
// il est passé de plus de moitié du fond à la couleur du texte (le reste est le bord lissé des lettres). null : aucune lettre vue.
// Le fond d’un pixel est la moyenne des 7 × 7 pixels autour de lui : une encre qui n’a pas pris partout, un fil clair du bois sont des
// points d’un pixel ou deux, que l’œil fond dans leur couleur ; une lettre de 24 px et plus a des traits plus larges qu’eux.
const RAYON_DU_GRAIN = 3;
// Deux photos du même bord lissé (l’anneau autour du 11e) ne sont pas les mêmes au niveau près : jusqu’à 7 par canal, soit 12 de distance,
// relevés le 22 décembre 2026. Un pixel qui change de 16 ou moins (9 niveaux par canal : invisible) n’a pas reçu de lettre : c’est ce
// tremblement.
const TREMBLEMENT = 16;
const fondAutour = (image, x, y, rayon) => {
  const somme = [0, 0, 0];
  let n = 0;
  for (let j = Math.max(0, y - rayon); j <= Math.min(image.hauteur - 1, y + rayon); j += 1) {
    for (let i = Math.max(0, x - rayon); i <= Math.min(image.largeur - 1, x + rayon); i += 1) {
      const d = (j * image.largeur + i) * 4;
      for (const c of [0, 1, 2]) somme[c] += image.pixels[d + c];
      n += 1;
    }
  }
  return somme.map((c) => c / n);
};
const pireSousLesLettres = (image, avecTexte, ligne) => {
  const { r, v, b, a } = ligne.couleur;
  let pire = null;
  let pixels = 0;
  for (let y = Math.max(0, Math.floor(ligne.haut)); y < Math.min(image.hauteur, Math.ceil(ligne.bas)); y += 1) {
    for (let x = Math.max(0, Math.floor(ligne.gauche)); x < Math.min(image.largeur, Math.ceil(ligne.droite)); x += 1) {
      const d = (y * image.largeur + x) * 4;
      const fond = [image.pixels[d], image.pixels[d + 1], image.pixels[d + 2]];
      const vu = [avecTexte.pixels[d], avecTexte.pixels[d + 1], avecTexte.pixels[d + 2]];
      const texte = [r, v, b].map((c, i) => c * a + fond[i] * (1 - a));
      const ecart = texte.map((c, i) => c - fond[i]);
      const longueur = ecart.reduce((t, c) => t + c * c, 0);
      if (longueur < 100 || Math.hypot(...vu.map((c, i) => c - fond[i])) <= TREMBLEMENT) continue;
      if (ecart.reduce((t, c, i) => t + c * (vu[i] - fond[i]), 0) / longueur < 0.5) continue;
      pixels += 1;
      const derriere = fondAutour(image, x, y, RAYON_DU_GRAIN);
      const [lt, lf] = [luminance(...texte), luminance(...derriere)];
      const rapport = (Math.max(lt, lf) + 0.05) / (Math.min(lt, lf) + 0.05);
      if (!pire || rapport < pire.rapport) pire = { rapport, fond: hex(...derriere), texte: hex(...texte), x, y };
    }
  }
  return pire && { ...pire, pixels };
};
const GRAND_TEXTE = 24;

// Toutes les lignes de texte de la page, hors de `nuit` : [{ quoi, rapport (le pire pixel), texte, fond, ou (x, y de la page), taille (en px), affiche (un nom imprimé sur l’affiche d’un match) }]
// — une par ligne de texte, la plus faible de ses mesures si elle a été vue à plus d’une position.
export const mesurerAuPixel = async (page, nuit, { grandTexte = 'toute sa boîte' } = {}) => {
  await page.evaluate(() => document.fonts.ready);
  // La feuille qui cache le texte est construite une fois et posée, ou retirée, à chaque passage : les couleurs se lisent
  // texte visible, la photo se prend texte caché.
  await page.evaluate((css) => {
    window.texteCache = new CSSStyleSheet();
    window.texteCache.replaceSync(css);
  }, TEXTE_CACHE);
  const cacher = (oui) => page.evaluate((cache) => {
    const autres = document.adoptedStyleSheets.filter((feuille) => feuille !== window.texteCache);
    document.adoptedStyleSheets = cache ? [...autres, window.texteCache] : autres;
  }, oui);
  const { total, hauteur, largeur } = await page.evaluate(() => ({ total: document.documentElement.scrollHeight, hauteur: window.innerHeight, largeur: window.innerWidth }));
  // Un pas d’un demi-écran : une ligne (moins d’un quart d’écran de haut) est entière à l’écran à deux passages au moins, à deux
  // hauteurs différentes (ce que la lumière du match, fixe dans l’écran, lui fait varie avec la hauteur).
  const pas = Math.floor(hauteur * 0.5);
  const lignes = new Map();
  const jamaisVues = new Map();
  for (let y = 0; ; y += pas) {
    const defilement = Math.min(y, Math.max(0, total - hauteur));
    // Un passage n’est pris que si la page est restée là où on l’a mise, de la lecture des rectangles à la photo. Un défilement qui
    // arrive entre les deux (celui d’une réponse qui s’ouvre : `toggle` puis scrollIntoView, après coup quand la machine est chargée)
    // met les rectangles à un endroit et la photo à un autre, et un texte se mesure alors sur ce qui n’est pas derrière lui (le
    // bandeau du bas, le fond de la page : 1,01:1). Le passage est refait, jusqu’à 5 fois.
    let vues = null;
    let image = null;
    let avecTexte = null;
    for (let essai = 1; !image; essai += 1) {
      if (essai > 5) throw new Error(`mesurerAuPixel : la page défile toute seule (visée : ${defilement} px), la mesure n’est pas fiable`);
      await page.evaluate((haut) => window.scrollTo({ top: haut, behavior: 'instant' }), defilement);
      // Deux images, pour que ce qui suit le défilement (la lumière du match, ses halos) ait fini de se poser, et la fin des
      // transitions et des animations qui ne tournent pas sans fin (une couleur lue à mi-chemin du texte qui reparaît serait un gris).
      // Celles qui suivent le défilement (le menu qui devient le bandeau du bas) ne finissent pas avec le temps : pas d’attente.
      await page.evaluate(() => new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); }));
      await page.evaluate(() => Promise.all(document.getAnimations()
        .filter((animation) => animation.timeline === document.timeline && animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => {}))));
      const lu = await page.evaluate(lireLesLignes, `${nuit}, ${TOUJOURS_HORS_JEU}`);
      const visee = Math.min(defilement, Math.max(0, lu.maximum));
      const aLaBonnePlace = (haut) => Math.abs(haut - visee) < 1;
      if (!aLaBonnePlace(lu.haut)) continue;
      await cacher(true);
      // La photo, les animations arrêtées comme le fait « animations: 'disabled' » (celles qui tournent sans fin ramenées à
      // leur début ; les autres sont déjà finies) ; sauf celles qui suivent le défilement : le menu devenu le bandeau du bas
      // reste là où le visiteur le voit (« disabled » le renverrait dans son rang, en haut de la page).
      await page.evaluate(() => {
        window.animationsArretees = document.getAnimations().filter((animation) => animation.timeline === document.timeline && animation.playState === 'running');
        for (const animation of window.animationsArretees) animation.cancel();
      });
      const photo = lirePng(await page.screenshot());
      let texteVu = null;
      if (grandTexte === 'à l’encre' && lu.lignes.some((ligne) => ligne.taille >= GRAND_TEXTE || ligne.serre)) {
        await cacher(false);
        texteVu = lirePng(await page.screenshot());
      }
      const apres = await page.evaluate(() => window.scrollY);
      await page.evaluate(() => { for (const animation of window.animationsArretees) animation.play(); });
      await cacher(false);
      if (!aLaBonnePlace(apres)) continue;
      vues = lu.lignes;
      image = photo;
      avecTexte = texteVu;
    }
    if (image.largeur !== largeur) throw new Error(`mesurerAuPixel : la capture fait ${image.largeur} px de large, la page ${largeur}`);
    for (const ligne of vues) {
      const grand = avecTexte && (ligne.taille >= GRAND_TEXTE || ligne.serre);
      const pire = grand ? pireSousLesLettres(image, avecTexte, ligne) : pireDerriere(image, ligne);
      if (grand && !pire) jamaisVues.set(ligne.cle, { quoi: ligne.quoi, rapport: 1, texte: 'aucune lettre', fond: 'rien ne se voit', ou: `${Math.round(ligne.gauche)},${Math.round(ligne.haut + defilement)}`, taille: ligne.taille, affiche: ligne.affiche });
      if (!pire) continue;
      const lue = { quoi: ligne.quoi, rapport: Math.round(pire.rapport * 100) / 100, texte: pire.texte, fond: pire.fond, ou: `${pire.x},${pire.y + defilement}`, taille: ligne.taille, graisse: ligne.graisse, affiche: ligne.affiche };
      const vue = lignes.get(ligne.cle);
      if (!vue || vue.rapport > lue.rapport) lignes.set(ligne.cle, lue);
    }
    if (defilement + hauteur >= total) break;
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  for (const [cle, ligne] of jamaisVues) if (!lignes.has(cle)) lignes.set(cle, ligne);
  return [...lignes.values()];
};

// Les lignes sous le seuil, une ligne de texte chacune. `seuil` : un nombre, ou une fonction de la ligne (un grand texte et sa règle à lui).
export const lignesTropFaibles = (mesures, seuil = 4.5) => mesures.filter((m) => m.rapport < (typeof seuil === 'function' ? seuil(m) : seuil))
  .sort((a, b) => a.rapport - b.rapport)
  .map((m) => `${m.quoi} : ${m.rapport}:1 (${m.texte} sur ${m.fond}, au pixel ${m.ou})`);

// Les plus faibles, pour l’annotation d’un test (infos.annotations.push({ type: 'contraste peint', description })).
export const decrireLesPlusFaibles = (mesures, combien = 12) => [...mesures].sort((a, b) => a.rapport - b.rapport).slice(0, combien)
  .map((m) => `${m.rapport}:1 ${m.texte} sur ${m.fond} (${m.quoi}, au pixel ${m.ou})`).join(' | ');

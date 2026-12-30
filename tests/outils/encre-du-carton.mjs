// Les mots imprimés sur un sous-bock de la marque, tels que le navigateur les PEINT : aucune lettre n’en touche une autre, aucune
// ne sort du carton. La boîte d’une ligne ne le dit pas (elle garde la place de hampes et de jambages qui n’y sont pas), et une
// ligne qui suit le bord n’a pas de boîte utile : chaque ligne est donc photographiée seule, en noir sur blanc, et lue pixel par pixel.
//
// mesurerLEncre(page, { carton, lignes }) : `carton`, le sélecteur du rond ; `lignes`, un sélecteur par ligne ({ nom: sélecteur }).
// Rend, pour un carton de 200 unités de large (celles d’IMPRESSION, generateur/sous-bock.mjs) : `rayons`, la distance de l’encre
// la plus loin du centre, ligne par ligne ; `ecarts`, la plus courte distance entre les encres de deux lignes, paire par paire.
// Le style passe par une feuille construite (adoptedStyleSheets) : la politique de sécurité de la page n’a pas à être contournée.
import { lirePng } from './pixels-peints.mjs';

const SEULE = `html { background: #fff !important; }
body { background: none !important; }
* { visibility: hidden !important; opacity: 1 !important; mix-blend-mode: normal !important; filter: none !important; text-shadow: none !important; animation: none !important; transition: none !important; }
[data-encre], [data-encre] * { visibility: visible !important; color: #000 !important; fill: #000 !important; }`;

// Les pixels d’encre qui touchent le papier : les seuls qui comptent, pour une distance comme pour un rayon.
const contour = ({ largeur, hauteur, pixels }) => {
  const encre = (x, y) => x >= 0 && y >= 0 && x < largeur && y < hauteur && pixels[(y * largeur + x) * 4] < 128;
  const points = [];
  for (let y = 0; y < hauteur; y += 1) {
    for (let x = 0; x < largeur; x += 1) if (encre(x, y) && !(encre(x - 1, y) && encre(x + 1, y) && encre(x, y - 1) && encre(x, y + 1))) points.push([x, y]);
  }
  return points;
};

export const mesurerLEncre = async (page, { carton, lignes }) => {
  await page.locator(carton).first().scrollIntoViewIfNeeded();
  await page.evaluate((regles) => {
    const feuille = new CSSStyleSheet();
    feuille.replaceSync(regles);
    window.feuilleDeLEncre = feuille;
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, feuille];
  }, SEULE);
  // Le centre et la largeur du rond : un carton penché garde son centre, et sa largeur se lit sans son penchant.
  const rond = await page.locator(carton).first().evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, large: e.offsetWidth || e.clientWidth };
  });
  const clip = { x: Math.floor(rond.x - rond.large / 2) - 2, y: Math.floor(rond.y - rond.large / 2) - 2, width: Math.ceil(rond.large) + 4, height: Math.ceil(rond.large) + 4 };
  const encres = {};
  for (const [nom, ligne] of Object.entries(lignes)) {
    await page.locator(ligne).first().evaluate((e) => e.setAttribute('data-encre', ''));
    const photo = lirePng(await page.screenshot({ clip }));
    await page.locator(ligne).first().evaluate((e) => e.removeAttribute('data-encre'));
    const parPixel = photo.largeur / clip.width;
    const unite = (rond.large * parPixel) / 200;
    encres[nom] = contour(photo).map(([x, y]) => [((x + 0.5) - (rond.x - clip.x) * parPixel) / unite, ((y + 0.5) - (rond.y - clip.y) * parPixel) / unite]);
    if (!encres[nom].length) throw new Error(`mesurerLEncre : « ${nom} » n’a laissé aucune encre (${ligne})`);
  }
  await page.evaluate(() => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter((f) => f !== window.feuilleDeLEncre); });
  const noms = Object.keys(encres);
  const ecart = (a, b) => {
    let plusCourt = Infinity;
    for (const [x, y] of a) for (const [u, v] of b) plusCourt = Math.min(plusCourt, (x - u) ** 2 + (y - v) ** 2);
    return Math.sqrt(plusCourt);
  };
  return {
    rayons: Object.fromEntries(noms.map((nom) => [nom, Math.max(...encres[nom].map(([x, y]) => Math.hypot(x, y)))])),
    ecarts: Object.fromEntries(noms.flatMap((a, i) => noms.slice(i + 1).map((b) => [`${a} · ${b}`, ecart(encres[a], encres[b])]))),
  };
};

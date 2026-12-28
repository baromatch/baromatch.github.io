// La lumière de la fenêtre, sur la table de l’accueil (accueil-nuit.css, « .ici::after », à l’ordinateur) : cuite une fois.
// Avant, elle était refaite à chaque image du défilement : un dégradé vert, bleu, violet, le masque des vitres, un flou de
// 13 px, le tout couché en perspective (38° et 9°, penché de 22°) et mélangé à la table (color-dodge) : trois couches que
// le navigateur redessinait seul, sans carte graphique, en 35 ms par image. Ici, la même lumière est dessinée une fois, telle
// qu’elle est projetée, sur fond transparent, puis gardée en WebP au quart de sa taille (le flou la rend douce).
// La boîte d’origine mesure 44vw × 66vh ; les fractions écrites dans accueil-nuit.css disent où l’image se pose, par rapport
// à elle, et suivent la taille de l’écran.
//   node generateur/lumiere.mjs            écrit img/carton/lumiere-fenetre.webp et dit les fractions
//   node generateur/lumiere.mjs --verifier ne touche à rien : dit si les fractions de la feuille sont celles d’aujourd’hui
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { CHROMIUM, racine } from '../tests/outils/environnement.mjs';

// La boîte de la lumière à 1 920 × 1 080 (la même à toutes les tailles, au rapport de 44vw et 66vh près), sa perspective, son flou.
export const BOITE = { largeur: 844.797, hauteur: 712.797 };
export const MARGE = 48;
export const PROJECTION = 'matrix3d(0.987688, 0.123272, 0.0963107, -8.75552e-05, -0.555486, 0.728504, 0.56917, -0.000517427, 0, -0.615661, 0.788011, -0.000716373, 0, 0, 0, 1)';
export const ECHELLE = 0.25;
export const QUALITE = 0.4;
const FEUILLE = path.join(racine, 'accueil-nuit.css');
const IMAGE = path.join(racine, 'img', 'carton', 'lumiere-fenetre.webp');

const cuire = async () => {
  const navigateur = await chromium.launch({ executablePath: CHROMIUM });
  try {
    const page = await (await navigateur.newContext({ viewport: { width: 2600, height: 2200 }, deviceScaleFactor: ECHELLE })).newPage();
    const { largeur: W, hauteur: H } = BOITE;
    const X = 800, Y = 700;
    // Le rectangle que la lumière couvre une fois projetée (la boîte, élargie du flou).
    const bords = await page.evaluate(({ W, H, MARGE, PROJECTION }) => {
      const m = new DOMMatrix(PROJECTION);
      const points = [[-MARGE, -MARGE], [W + MARGE, -MARGE], [W + MARGE, H + MARGE], [-MARGE, H + MARGE]].map(([x, y]) => {
        const q = m.transformPoint(new DOMPoint(x - W / 2, y - H / 2, 0, 1));
        return [q.x / q.w + W / 2, q.y / q.w + H / 2];
      });
      const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
      return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
    }, { W, H, MARGE, PROJECTION });
    await page.setContent(`<style>html,body{margin:0;background:transparent}.z{position:absolute;left:${X}px;top:${Y}px;width:${W}px;height:${H}px;background:linear-gradient(128deg,#3E9C85 10%,#4A78A0 46%,#7E66BE 82%);-webkit-mask:linear-gradient(90deg,transparent 4%,#000 10% 32%,transparent 38% 40%,#000 45% 64%,transparent 70% 72%,#000 77% 92%,transparent 99%),linear-gradient(transparent 6%,#000 15% 46%,transparent 53% 56%,#000 63% 84%,transparent 97%);-webkit-mask-composite:source-in;mask-composite:intersect;filter:blur(13px);transform:perspective(1100px) rotateX(38deg) rotateZ(9deg) skewX(-22deg)}</style><div class="z"></div>`);
    const png = await page.screenshot({ omitBackground: true, clip: { x: X + bords.x0, y: Y + bords.y0, width: bords.x1 - bords.x0, height: bords.y1 - bords.y0 } });
    const webp = await page.evaluate(async ({ octets, qualite }) => {
      const image = await createImageBitmap(new Blob([new Uint8Array(octets)], { type: 'image/png' }));
      const toile = new OffscreenCanvas(image.width, image.height);
      toile.getContext('2d').drawImage(image, 0, 0);
      return [...new Uint8Array(await (await toile.convertToBlob({ type: 'image/webp', quality: qualite })).arrayBuffer())];
    }, { octets: [...png], qualite: QUALITE });
    const f = (n) => Number(n.toFixed(8));
    return { webp: Buffer.from(webp), fractions: { x0: f(bords.x0 / W), y0: f(bords.y0 / H), largeur: f((bords.x1 - bords.x0) / W), hauteur: f((bords.y1 - bords.y0) / H) } };
  } finally {
    await navigateur.close();
  }
};

// Les fractions telles que la feuille les écrit : « calc(100% + 3vw - 44vw - 0.48 * 44vw) » pour la gauche (le bord droit de la boîte, 3vw au-delà de la page, sans la barre de défilement), « calc(-9% + 0.1 * 66vh) » pour le haut.
export const fractionsDeLaFeuille = (css) => {
  const regle = css.split('\n').find((l) => l.startsWith('  .ici::after { inset: auto;'));
  const m = regle?.match(/left: calc\(100% \+ 3vw - 44vw ([-+]) ([\d.]+) \* 44vw\); top: calc\(-9% \+ ([\d.]+) \* 66vh\); width: calc\(([\d.]+) \* 44vw\); height: calc\(([\d.]+) \* 66vh\)/);
  return m ? { x0: Number(m[1] + m[2]), y0: Number(m[3]), largeur: Number(m[4]), hauteur: Number(m[5]) } : null;
};

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const { webp, fractions } = await cuire();
  if (process.argv.includes('--verifier')) {
    const dans = fractionsDeLaFeuille(readFileSync(FEUILLE, 'utf8'));
    const pareil = dans && Object.keys(fractions).every((k) => Math.abs(dans[k] - fractions[k]) < 1e-6);
    console.log(pareil ? 'accueil-nuit.css dit les fractions d’aujourd’hui' : `accueil-nuit.css : ${JSON.stringify(dans)}, aujourd’hui : ${JSON.stringify(fractions)}`);
    process.exit(pareil ? 0 : 1);
  }
  writeFileSync(IMAGE, webp);
  console.log(`img/carton/lumiere-fenetre.webp : ${webp.length} octets`);
  console.log(`gauche : calc(100% + 3vw - 44vw ${fractions.x0 < 0 ? '-' : '+'} ${Math.abs(fractions.x0)} * 44vw) ; haut : calc(-9% + ${fractions.y0} * 66vh) ; largeur : calc(${fractions.largeur} * 44vw) ; hauteur : calc(${fractions.hauteur} * 66vh)`);
}

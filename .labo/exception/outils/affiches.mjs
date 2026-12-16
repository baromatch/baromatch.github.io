// Les images fixes d'une scène (l'affiche, et le repli de « Réduire les animations ») : la page de la direction dessine
// sa scène à l'avancée voulue (?affiche=<nom>), au temps 0, et l'image vient de la toile elle-même, jamais d'une
// capture de la page ni de la première image d'une vidéo. Le PNG passe en WebP (ImageMagick, libwebp).
// node .labo/exception/outils/affiches.mjs A            écrit les WebP dans .labo/exception/A/img/
// node .labo/exception/outils/affiches.mjs A --apercu   écrit des PNG d'essai dans le dossier temporaire, rien d'autre
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CHROMIUM, racine } from '../../../tests/outils/environnement.mjs';
import { demarrerServeur } from '../../../tests/outils/serveur.mjs';

const direction = process.argv[2] ?? 'A';
const apercu = process.argv.includes('--apercu');
const seulement = process.argv.find((a) => a.startsWith('--seulement='))?.split('=')[1];
// [nom de l'avancée, largeur, hauteur, échelle, qualité WebP], par direction.
const LISTES = {
  A: [
    ['rue', 390, 844, 2, 58], ['rue', 1600, 1000, 1, 56],
    ['salle', 390, 844, 2, 58], ['salle', 1600, 1000, 1, 56],
    ['table', 390, 844, 2, 58], ['table', 1600, 1000, 1, 56],
    ['envoi', 390, 844, 2, 58], ['envoi', 1600, 1000, 1, 56],
  ],
  B: [
    ['ici', 390, 844, 2, 56], ['ici', 1600, 1000, 1, 54],
    ['toits', 390, 844, 2, 56], ['toits', 1600, 1000, 1, 54],
    ['vitrine', 390, 844, 2, 56], ['vitrine', 1600, 1000, 1, 54],
    ['porte', 390, 844, 2, 56], ['porte', 1600, 1000, 1, 54],
    ['salle', 390, 844, 2, 56], ['salle', 1600, 1000, 1, 54],
  ],
};
const IMAGES = (LISTES[direction] ?? LISTES.A).filter(([nom]) => !seulement || seulement.split(',').includes(nom));

const port = 4231;
const { adresse, arreter } = await demarrerServeur(port, -1);
const navigateur = await chromium.launch({ executablePath: CHROMIUM });
const sortie = apercu ? tmpdir() : path.join(racine, '.labo', 'exception', direction, 'img');
mkdirSync(sortie, { recursive: true });
try {
  for (const [nom, largeur, hauteur, echelle, qualite] of IMAGES) {
    const page = await navigateur.newPage({ viewport: { width: largeur, height: hauteur }, deviceScaleFactor: echelle });
    const erreurs = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
    await page.goto(`${adresse}/.labo/exception/${direction}/?affiche=${nom}`);
    await page.waitForFunction(() => document.documentElement.dataset.affichePrete === '1', null, { timeout: 60_000 });
    const donnees = await page.evaluate(() => document.querySelector('[data-scene] canvas').toDataURL('image/png'));
    const fichier = `${nom}-${largeur * echelle}x${hauteur * echelle}`;
    const png = path.join(tmpdir(), `affiche-${direction}-${fichier}.png`);
    writeFileSync(png, Buffer.from(donnees.split(',')[1], 'base64'));
    if (apercu) console.log(png, erreurs.join(' | '));
    else {
      const webp = path.join(sortie, `${fichier}.webp`);
      execFileSync('convert', [png, '-strip', '-quality', String(qualite), '-define', 'webp:method=6', webp]);
      console.log(`${path.relative(racine, webp)} : ${(statSync(webp).size / 1024).toFixed(1)} Ko`, erreurs.join(' | '));
    }
    await page.close();
  }
} finally {
  await navigateur.close();
  await arreter();
}

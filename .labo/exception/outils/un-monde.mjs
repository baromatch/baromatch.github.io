// Un seul monde d'exemple (reprise 3, étape 5 du plan du jury) : la scène et l'écran de l'appli côte à côte.
// node .labo/exception/outils/un-monde.mjs [B]
//  - la capture : la vitrine du premier écran et la salle (les images fixes de la scène), puis l'écran de démonstration
//    tel que B le montre au temps 3 à 390 px (échelle 2, comme un téléphone) ;
//  - l'ambre de l'écran (sa puce) et l'ambre du bouton « Maintiens » ne partagent jamais une vue de 390 × 844 : entre le
//    bas de l'écran et le haut du bouton, plus d'une hauteur d'écran (mesuré aussi à 200 % et à 1440 × 900, pour info).
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CHROMIUM, racine } from '../../../tests/outils/environnement.mjs';
import { demarrerServeur } from '../../../tests/outils/serveur.mjs';

const direction = process.argv[2] || 'B', d = direction.toLowerCase();
const dossier = path.join(racine, '.labo', 'exception', direction);
const tmp = mkdtempSync(path.join(tmpdir(), 'un-monde-'));
const { adresse, arreter } = await demarrerServeur(4247, -1);
const nav = await chromium.launch({ executablePath: CHROMIUM });
let fautes = 0;
const dire = (ok, quoi, detail = '') => { if (!ok) fautes++; console.log(`${ok ? 'tenu ' : 'FAUTE'}  ${quoi}${detail ? ` : ${detail}` : ''}`); };
try {
  for (const [L, H, taille, echelle] of [[390, 844, '', 2], [390, 844, '200%', 1], [1440, 900, '', 1]]) {
    const page = await nav.newPage({ viewport: { width: L, height: H }, deviceScaleFactor: echelle });
    await page.goto(`${adresse}/.labo/exception/${direction}/?fixe`);
    await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, taille);
    await page.waitForFunction(() => { const i = document.querySelector('.appli img'); return i && i.complete && i.naturalWidth; }, null, { timeout: 15000 });
    const m = await page.evaluate(() => { const e = document.querySelector('.appli').getBoundingClientRect(), b = document.querySelector('[data-garde]').getBoundingClientRect(); return { ecranHaut: e.top + scrollY, ecranBas: e.bottom + scrollY, boutonHaut: b.top + scrollY, boutonBas: b.bottom + scrollY, gauche: e.left, droite: b.right }; });
    // Deux boîtes l'une au-dessus de l'autre partagent une vue de hauteur H si l'écart vertical est plus petit que H
    // (sur ordinateur, côte à côte en hauteur : même règle, l'écran est en haut à droite du temps, le bouton en bas).
    const ecart = Math.round(m.boutonHaut - m.ecranBas);
    const quoi = `${L} × ${H}${taille ? `, texte à ${taille}` : ''} : l'ambre de l'écran et celui du bouton jamais dans la même vue`;
    if (L === 390 && !taille) dire(ecart > H, quoi, `${ecart} px entre le bas de l'écran et le haut du bouton, pour ${H} px de vue`);
    else console.log(`${ecart > H ? 'tenu ' : 'note '}  ${quoi} (pour info) : ${ecart} px pour ${H} px`);
    if (L === 390 && !taille) await page.locator('.appli').screenshot({ path: path.join(tmp, 'ecran.png') });
    await page.close();
  }
  // La capture côte à côte, à la même hauteur : la vitrine (premier écran), la salle, l'écran de l'appli.
  const h = 760;
  execFileSync('convert', [path.join(dossier, 'img', 'ici-780x1688.webp'), '-crop', '780x560+0+520', '-resize', `x${h}`, path.join(tmp, 'a.png')]);
  execFileSync('convert', [path.join(dossier, 'img', 'salle-780x1688.webp'), '-crop', '780x900+0+120', '-resize', `x${h}`, path.join(tmp, 'b.png')]);
  execFileSync('convert', [path.join(tmp, 'ecran.png'), '-resize', `x${h}`, path.join(tmp, 'c.png')]);
  const sortie = path.join(racine, '.labo', 'exception', 'preuves', `${d}-un-seul-monde-scene-et-ecran-r4.webp`);
  execFileSync('montage', [path.join(tmp, 'a.png'), path.join(tmp, 'b.png'), path.join(tmp, 'c.png'), '-tile', '3x1', '-geometry', '+8+0', '-background', '#0A0B10', path.join(tmp, 'm.png')]);
  execFileSync('convert', [path.join(tmp, 'm.png'), '-strip', '-quality', '82', '-define', 'webp:method=6', sortie]);
  console.log(`       capture : ${path.relative(racine, sortie)}`);
} finally {
  await nav.close();
  await arreter();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(fautes ? `${fautes} faute(s)` : 'tout est tenu');
process.exitCode = fautes ? 1 : 0;

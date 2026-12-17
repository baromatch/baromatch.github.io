// Des instants du film du défilement, sans tout le film : la page de B au rythme du film des preuves (25 s, la page
// descendue de 1 à 24 s, 30 images par seconde, la scène avancée de 1/30 s à chaque image, ?film&preuve), capturée aux
// instants voulus, puis une planche. Sert à regarder de près la porte et la salle (rendu logiciel, échelle 1).
// node .labo/exception/outils/instants.mjs <largeur>x<hauteur> <instants en s, séparés par des virgules> <sortie.webp>
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CHROMIUM } from '../../../tests/outils/environnement.mjs';
import { demarrerServeur } from '../../../tests/outils/serveur.mjs';

const [L, H] = process.argv[2].split('x').map(Number);
const instants = process.argv[3].split(',').map(Number);
const sortie = process.argv[4];
const tmp = mkdtempSync(path.join(tmpdir(), 'instants-'));
const { adresse, arreter } = await demarrerServeur(4247, -1);
const nav = await chromium.launch({ executablePath: CHROMIUM });
try {
  const page = await (await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: 1 })).newPage();
  await page.goto(`${adresse}/.labo/exception/B/?film&preuve`);
  await page.waitForFunction(() => window.__filmer, null, { timeout: 60000 });
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const images = [];
  let t = 0;
  for (const cible of instants) {
    for (; t < cible; t += 1 / 30) {
      const y = Math.round(Math.min(1, Math.max(0, (t - 1) / 23)) * max);
      await page.evaluate((yy) => { scrollTo(0, yy); window.__filmer(1 / 30); }, y);
    }
    const f = path.join(tmp, `${cible}.png`);
    await page.screenshot({ path: f });
    execFileSync('convert', [f, '-gravity', 'NorthWest', '-fill', 'white', '-undercolor', '#000000', '-pointsize', String(Math.round(H / 30)), '-annotate', '+8+8', `t = ${String(cible).replace('.', ',')} s`, f]);
    images.push(f);
  }
  const planche = path.join(tmp, 'planche.png');
  execFileSync('montage', [...images, '-tile', `${Math.min(images.length, 3)}x`, '-geometry', `${Math.round(L / 2)}x${Math.round(H / 2)}+3+3`, '-background', '#0A0B10', planche]);
  execFileSync('convert', [planche, '-strip', '-quality', '78', '-define', 'webp:method=6', sortie]);
  console.log(`${sortie} : ${instants.join(', ')} s, ${L} × ${H}, image par image (rendu logiciel)`);
} finally {
  await nav.close(); await arreter(); rmSync(tmp, { recursive: true, force: true });
}

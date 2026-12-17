// Les preuves d'une direction : un film image par image et sa bande de 8 images, puis les captures.
// node .labo/exception/outils/preuves.mjs film <A|B> <nom> <largeur> <hauteur> <durée s> [page] [défilement:début-fin]
// node .labo/exception/outils/preuves.mjs captures <A|B> [page]            (noms de la reprise 4 : suffixe -r4)
// node .labo/exception/outils/preuves.mjs calme <A|B> <nom> <largeur> <hauteur> [page]
//   « Réduire les animations » : la page descendue en 8 arrêts, l'image fixe de chaque temps chargée, une bande.
// Le film : Playwright, échelle 1, sans ralentissement ; à chaque image, l'outil pose le défilement, avance la scène de
// 1/30 s (?film), avance l'horloge de la page d'autant (page.clock), puis prend la capture : 30 images par seconde
// exactes, qui ne peuvent pas saccader par construction.
// La fluidité en temps réel se mesure à part (les temps d'image au défilement) et se vérifie sur un vrai téléphone.
// Headless Chromium dessine le WebGL en logiciel (SwiftShader). Rien n'est simplifié pour le film.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CHROMIUM, racine } from '../../../tests/outils/environnement.mjs';
import { demarrerServeur } from '../../../tests/outils/serveur.mjs';

const [commande, direction = 'A', ...reste] = process.argv.slice(2);
const preuves = path.join(racine, '.labo', 'exception', 'preuves');
mkdirSync(preuves, { recursive: true });
const FICHIERS = { accueil: '', bars: 'pour-les-bars.html', presse: 'presse.html', match: 'match.html' };
const { adresse, arreter } = await demarrerServeur(4241, -1);
const navigateur = await chromium.launch({ executablePath: CHROMIUM });
const doux = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const webp = (png, sortie, q = 80, taille) => execFileSync('convert', [png, ...(taille ? ['-resize', taille] : []), '-strip', '-quality', String(q), '-define', 'webp:method=6', sortie]);

try {
  if (commande === 'film') {
    const [nom, largeur, hauteur, duree, sorte = 'accueil', defile = ''] = reste;
    const L = Number(largeur), H = Number(hauteur), N = Math.round(Number(duree) * 30);
    const [d0, d1] = defile ? defile.split('-').map(Number) : [0, 0];
    const page = await navigateur.newPage({ viewport: { width: L, height: H }, deviceScaleFactor: 1 });
    // L'horloge de la page avance avec les images (1/30 s par image), installée avant que la page s'ouvre : le compte à
    // rebours du tableau du soir reste vrai, même quand le rendu logiciel prend plus d'une seconde par seconde de film.
    await page.clock.install();
    await page.goto(`${adresse}/.labo/exception/${direction}/${FICHIERS[sorte]}?film&preuve`);
    for (let k = 0; k < 60 && !(await page.evaluate(() => document.documentElement.dataset.scene)); k++) await page.clock.runFor(500);
    await page.clock.runFor(800);
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const dossier = mkdtempSync(path.join(tmpdir(), `film-${direction}-`));
    const debut = Date.now();
    for (let i = 0; i < N; i++) {
      const t = i / 30;
      const y = d1 > d0 ? doux((t - d0) / (d1 - d0)) * max : 0;
      await page.evaluate((yy) => { scrollTo(0, yy); if (window.__filmer) window.__filmer(1 / 30); }, y);
      await page.clock.runFor(Math.round(((i + 1) * 1000) / 30) - Math.round((i * 1000) / 30));
      await page.screenshot({ path: path.join(dossier, `i${String(i).padStart(5, '0')}.png`) });
    }
    const mp4 = path.join(preuves, `${direction.toLowerCase()}-${nom}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dossier, 'i%05d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-preset', 'slow', '-movflags', '+faststart', mp4]);
    // La bande : 8 images prises à intervalles égaux, côte à côte (deux rangées pour un écran large), en un WebP.
    const images = readdirSync(dossier).sort();
    const choix = Array.from({ length: 8 }, (_, k) => path.join(dossier, images[Math.min(images.length - 1, Math.round((k * (images.length - 1)) / 7))]));
    const bande = path.join(dossier, 'bande.png');
    const large = L > H;
    execFileSync('montage', [...choix, '-tile', large ? '4x2' : '8x1', '-geometry', large ? '360x225+3+3' : '195x422+3+3', '-background', '#0A0B10', bande]);
    const sortieBande = path.join(preuves, `${direction.toLowerCase()}-${nom}-bande.webp`);
    webp(bande, sortieBande, 78);
    rmSync(dossier, { recursive: true, force: true });
    console.log(`${path.relative(racine, mp4)} : ${(statSync(mp4).size / 1048576).toFixed(2)} Mo, ${N} images (${duree} s), ${L} × ${H}, échelle 1, image par image, ${((Date.now() - debut) / 1000).toFixed(0)} s de calcul`);
    console.log(`${path.relative(racine, sortieBande)} : ${(statSync(sortieBande).size / 1024).toFixed(1)} Ko`);
  } else if (commande === 'captures') {
    const [sorte = 'accueil'] = reste;
    const url = `${adresse}/.labo/exception/${direction}/${FICHIERS[sorte]}`;
    const CAS = [
      ['390', 390, 844, '?film&preuve', {}, null],
      ['1440', 1440, 900, '?film&preuve', {}, null],
      ['390-texte-200', 390, 844, '?fixe', {}, () => { document.documentElement.style.fontSize = '200%'; }],
      ['390-mouvement-reduit', 390, 844, '', { reducedMotion: 'reduce' }, null],
      ['390-sans-webgl', 390, 844, '', {}, 'sansgl'],
    ];
    for (const [nom, L, H, q, contexte, apres] of CAS) {
      const ctx = await navigateur.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: 1, ...contexte });
      if (apres === 'sansgl') await ctx.addInitScript(() => { delete window.WebGLRenderingContext; });
      const page = await ctx.newPage();
      await page.goto(url + q);
      await page.waitForFunction(() => document.documentElement.dataset.scene, null, { timeout: 30000 }).catch(() => 0);
      await page.waitForTimeout(1200);
      if (q.includes('film')) await page.evaluate(() => { for (let i = 0; i < 120; i++) window.__filmer?.(1 / 30); });
      if (typeof apres === 'function') await page.evaluate(apres);
      await page.waitForTimeout(300);
      const png = path.join(tmpdir(), `capture-${direction}-${nom}.png`);
      await page.screenshot({ path: png });
      const sortie = path.join(preuves, `${direction.toLowerCase()}-${sorte}-${nom}-r4.webp`);
      webp(png, sortie, 80);
      console.log(`${path.relative(racine, sortie)} : ${(statSync(sortie).size / 1024).toFixed(1)} Ko`);
      await ctx.close();
    }
  } else if (commande === 'calme') {
    const [nom, largeur, hauteur, sorte = 'accueil'] = reste;
    const L = Number(largeur), H = Number(hauteur);
    const ctx = await navigateur.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(`${adresse}/.labo/exception/${direction}/${FICHIERS[sorte]}`, { waitUntil: 'load' });
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const dossier = mkdtempSync(path.join(tmpdir(), `calme-${direction}-`));
    const choix = [];
    for (let k = 0; k < 8; k++) {
      await page.evaluate((y) => scrollTo(0, y), Math.round((k * max) / 7));
      await page.waitForTimeout(500);
      await page.waitForFunction(() => [...document.images].every((i) => !i.src || i.complete), null, { timeout: 10000 }).catch(() => 0);
      await page.waitForTimeout(200);
      const png = path.join(dossier, `c${k}.png`);
      await page.screenshot({ path: png });
      choix.push(png);
    }
    const bande = path.join(dossier, 'bande.png');
    const large = L > H;
    execFileSync('montage', [...choix, '-tile', large ? '4x2' : '8x1', '-geometry', large ? '360x225+3+3' : '195x422+3+3', '-background', '#0A0B10', bande]);
    const sortie = path.join(preuves, `${direction.toLowerCase()}-${nom}-bande.webp`);
    webp(bande, sortie, 78);
    rmSync(dossier, { recursive: true, force: true });
    console.log(`${path.relative(racine, sortie)} : ${(statSync(sortie).size / 1024).toFixed(1)} Ko, ${L} × ${H}, « Réduire les animations », 8 arrêts de haut en bas`);
    await ctx.close();
  }
} finally {
  await navigateur.close();
  await arreter();
}

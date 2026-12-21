// La planche « avant / après » : chaque image du site aujourd'hui, et celle qui la remplace, dans l'ordre de la soirée.
// Les légendes sont autour des images, jamais dessus.
//   node planche.mjs <dossier du site (images d'aujourd'hui)> <dossier des captures> <sortie.png>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const [site, captures, sortie] = process.argv.slice(2).map((p) => path.resolve(p));
const { chromium } = createRequire(path.join(site, 'package.json'))('@playwright/test');
const image = (dossier, fichier) => `data:image/webp;base64,${fs.readFileSync(path.join(dossier, fichier)).toString('base64')}`;
const police = fs.readFileSync(path.join(site, 'fonts/bricolage-grotesque.woff2')).toString('base64');

const PAIRES = [
  ['18:42', 'img/appli/ce-soir', '7 et 12 places, « dans 2 h », lundi 5 octobre', '7 places, presque complet, coup d’envoi dans 2 h 18'],
  ['18:42', 'img/appli/carte-recherche', '7, 12 et 10 places, 7 bars ; une vraie rue de Paris', '7, 12 et 10 places, 9 bars ; rues inventées'],
  ['18:42', 'img/appli/bar', '« 4 places prises », « Au calme », il en reste 7', '7 places, presque complet : 28 prises sur 35'],
  ['20:15', 'img/appli/ta-soiree', 'pass pour 1 personne, code 686 453', 'pass pour 1 personne, même code, vers 20:30'],
  ['20:37', 'img/appli/tu-y-es', 'arrivée à 20:37, sous-bock n° 08', 'arrivée à 20:37, sous-bock n° 08, 1 place'],
  ['20:54', 'img/bars/porte-c-est-bon', '« 3 arrivés ce soir · encore 0 attendu »', '« 23 arrivés ce soir · encore 7 attendus »'],
  ['20:55', 'img/bars/porte-scanner', '3 arrivés, 0 attendu, 9 places', '23 arrivés, 7 encore attendus, 32 places libres'],
];
const GRANDES = [
  ['20:55', 'img/bars/console-ce-soir', '41 / 80, 23, 7, 18, 5 / 35 ; personne entre 20:35 et 20:40', '41 / 80, 23, 7, 18, 5 / 35 ; Zephyr y est, à 20:37'],
  ['le lendemain', 'img/bars/console-historique', 'septembre, sans rapport avec la soirée', 'la même soirée : 29 venues sur 30 places gardées, 24 sans réservation'],
];
const vue = (dossier, nom, largeur, mot, dit) => `<figure><p class="mot">${mot}</p><img src="${image(dossier, `${nom}-${largeur}.webp`)}"><figcaption>${dit}</figcaption></figure>`;
const paire = ([heure, nom, avant, apres], largeur) => `<section><h2><b>${heure}</b> ${nom.replace('img/', '')}</h2><div>${vue(site, nom, largeur, 'Avant', avant)}${vue(captures, nom, largeur, 'Après', apres)}</div></section>`;

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: B; src: url(data:font/woff2;base64,${police}) format("woff2"); font-weight: 200 800; font-stretch: 75% 100%; }
body { margin: 0; padding: 40px; width: 2320px; background: #F3EBDD; color: #0A0B10; font: 500 17px/1.3 B, sans-serif; }
h1 { margin: 0 0 6px; font-size: 44px; font-weight: 800; letter-spacing: -0.02em; line-height: 1; }
.intro { margin: 0 0 32px; max-width: 1500px; font-size: 20px; }
.rang { display: grid; grid-template-columns: repeat(4, 1fr); gap: 40px 36px; align-items: start; }
.rang--large { grid-template-columns: 1fr 1fr; margin-top: 40px; }
h2 { margin: 0 0 8px; padding-top: 8px; border-top: 3px solid #0A0B10; font-size: 20px; font-weight: 700; }
h2 b { font-weight: 800; font-size: 26px; margin-right: 8px; font-variant-numeric: tabular-nums; }
section div { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
figure { margin: 0; } img { display: block; width: 100%; height: auto; border-radius: 14px; }
.mot { margin: 0 0 6px; font-weight: 700; } figcaption { margin-top: 8px; font-size: 16px; }
table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; } td, th { padding: 9px 0; border-bottom: 1px solid rgba(10,11,16,.25); text-align: left; vertical-align: top; } th { font-weight: 700; } td:first-child { font-weight: 800; padding-right: 14px; white-space: nowrap; }
</style>
<h1>Une seule soirée, une seule appli</h1>
<p class="intro">Les écrans de démonstration de baromatch.fr, avant et après. Mardi 15 décembre, Alvène – Orvèle, La Lucarne Lunaire : une salle de 80, 35 places sur Baromatch. Bars, clubs, pseudos et chiffres inventés.</p>
<div class="rang">${PAIRES.map((p) => paire(p, 300)).join('')}
<section><h2><b>La soirée</b></h2><table>
<tr><td>17:00</td><td>35 places ouvertes</td></tr>
<tr><td>18:42</td><td>28 prises, il en reste 7</td></tr>
<tr><td>20:15</td><td>Zephyr garde la 29e, il en reste 6</td></tr>
<tr><td>20:37</td><td>Zephyr arrive. 30 prises, il en reste 5</td></tr>
<tr><td>20:54</td><td>plume.r, 3 personnes : 23 arrivés</td></tr>
<tr><td>20:55</td><td>23 arrivés, 7 attendus, 18 sans réservation : 41 dans le bar, 80 − 41 − 7 = 32 places libres à la porte ; 35 − 30 = 5 encore en ligne</td></tr>
<tr><td>21:00</td><td>coup d’envoi, les mêmes chiffres</td></tr>
<tr><td>Fin</td><td>29 venues sur 30, 24 sans réservation</td></tr></table></section></div>
<div class="rang rang--large">${GRANDES.map((p) => paire(p, 1280)).join('')}</div>`;

const executablePath = process.env.CHROME_PATH ?? (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const navigateur = await chromium.launch({ executablePath });
const page = await navigateur.newPage({ viewport: { width: 2400, height: 1200 } });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
const deborde = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
await page.screenshot({ path: sortie, fullPage: true });
await navigateur.close();
console.log(`${sortie}${deborde ? '  (déborde)' : ''}`);

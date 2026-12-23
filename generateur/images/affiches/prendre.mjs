// Les affiches de partage écrites à la main : chaque page de ce dossier, prise par le Chromium de la machine en JPEG
// de 1200 × 630, à l’adresse que les pages du site annoncent (og:image). Rien n’est retouché : tout se refait. Une affiche qui change
// change de nom (sa date) : une messagerie garde des mois l’image d’une adresse. Les anciennes adresses restent servies, pour les liens déjà
// envoyés, avec le même dessin que la nouvelle (ANCIENNES).
//
// Usage : node generateur/images/affiches/prendre.mjs [nom] [port]
//   sans nom, toutes les affiches ; port 4376 par défaut.
import { chromium } from '@playwright/test';
import { copyFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { CHROMIUM, racine } from '../../../tests/outils/environnement.mjs';
import { demarrerServeur } from '../../../tests/outils/serveur.mjs';

export const AFFICHES = { accueil: 'img/og-image-2026-12-23.jpg', bars: 'img/og-bars-2026-12-23.jpg', 'for-bars': 'img/og-for-bars-2026-12-23.jpg' };
export const ANCIENNES = {
  accueil: ['img/og-image.jpg'],
  bars: ['img/og-bars-2026-10.jpg', 'img/og-bars-2026-12.jpg'],
  'for-bars': ['img/og-for-bars-2026-12.jpg'],
};
const TAILLE = { width: 1200, height: 630 };
const QUALITE = 88;

const [nom, port = '4376'] = process.argv.slice(2);
const demandees = Object.entries(AFFICHES).filter(([n]) => !nom || n === nom);
if (!demandees.length) throw new Error(`Aucune affiche « ${nom} » : ${Object.keys(AFFICHES).join(', ')}`);

const { adresse, arreter } = await demarrerServeur(Number(port));
let navigateur = null;
try {
  navigateur = await chromium.launch({ executablePath: CHROMIUM });
  const onglet = await navigateur.newPage({ viewport: TAILLE, deviceScaleFactor: 1 });
  for (const [n, sortie] of demandees) {
    await onglet.goto(`${adresse}/generateur/images/affiches/${n}.html`, { waitUntil: 'networkidle' });
    await onglet.evaluate(() => document.fonts.ready);
    await onglet.screenshot({ path: path.join(racine, sortie), type: 'jpeg', quality: QUALITE });
    for (const ancienne of ANCIENNES[n]) copyFileSync(path.join(racine, sortie), path.join(racine, ancienne));
    console.log(`${sortie} : ${TAILLE.width} × ${TAILLE.height}, ${Math.round(statSync(path.join(racine, sortie)).size / 1024)} Ko`);
  }
} finally {
  await navigateur?.close();
  await arreter();
}

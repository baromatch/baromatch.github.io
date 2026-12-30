// Les affiches de partage écrites à la main : chaque page de ce dossier, prise par le Chromium de la machine en JPEG
// de 1200 × 630, à l’adresse que les pages du site annoncent (og:image). Rien n’est retouché : tout se refait. Une affiche qui change
// change de nom (sa date) : une messagerie garde des mois l’image d’une adresse. Les anciennes adresses restent servies, pour les liens déjà
// envoyés, avec le même dessin que la nouvelle (ANCIENNES).
//
// La photo de presse du sous-bock (« presse-sous-bock ») s’y prend aussi : 1500 × 1000, sous le même nom (c’est un fichier à télécharger) ;
// ses aperçus de la page Presse se font d’elle, à la main : img/carton/presse-bock.webp et .avif (900 × 600), presse-bock-1500.avif.
//
// Usage : node generateur/images/affiches/prendre.mjs [nom] [port]
//   sans nom, toutes les affiches ; port 4376 par défaut.
import { chromium } from '@playwright/test';
import { copyFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { CHROMIUM, racine } from '../../../tests/outils/environnement.mjs';
import { demarrerServeur } from '../../../tests/outils/serveur.mjs';

export const AFFICHES = { accueil: 'img/og-image-2026-12-30.jpg', bars: 'img/og-bars-2026-12-23.jpg', 'for-bars': 'img/og-for-bars-2026-12-23.jpg', 'presse-sous-bock': 'presse/baromatch-sous-bock.jpg' };
export const ANCIENNES = {
  accueil: ['img/og-image.jpg', 'img/og-image-2026-12-23.jpg'],
  bars: ['img/og-bars-2026-10.jpg', 'img/og-bars-2026-12.jpg'],
  'for-bars': ['img/og-for-bars-2026-12.jpg'],
};
const TAILLE = { width: 1200, height: 630 };
const TAILLES = { 'presse-sous-bock': { width: 1500, height: 1000 } };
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
    const taille = TAILLES[n] ?? TAILLE;
    await onglet.setViewportSize(taille);
    await onglet.goto(`${adresse}/generateur/images/affiches/${n}.html`, { waitUntil: 'networkidle' });
    await onglet.evaluate(() => document.fonts.ready);
    await onglet.screenshot({ path: path.join(racine, sortie), type: 'jpeg', quality: QUALITE });
    for (const ancienne of ANCIENNES[n] ?? []) copyFileSync(path.join(racine, sortie), path.join(racine, ancienne));
    console.log(`${sortie} : ${taille.width} × ${taille.height}, ${Math.round(statSync(path.join(racine, sortie)).size / 1024)} Ko`);
  }
} finally {
  await navigateur?.close();
  await arreter();
}

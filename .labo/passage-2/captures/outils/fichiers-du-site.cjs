// Les fichiers du site à partir des photos : mêmes noms, mêmes tailles que les fichiers d'aujourd'hui, et pas plus
// lourds. Rien d'autre qu'une réduction et une compression : aucun point n'est retouché.
//
// Le poids : dans chaque dossier et à chaque largeur, une seule qualité pour toutes les images, la plus haute (82 au
// plus) dont le total ne dépasse pas le total des mêmes fichiers aujourd'hui.
//
//   node fichiers-du-site.cjs <copie de l'appli> <photos> <sortie> <img du site aujourd'hui>
const fs = require('node:fs');
const path = require('node:path');

const [appli, photos, sortie, avant] = process.argv.slice(2).map((p) => path.resolve(p));
// sharp vient avec Next, déjà dans les dépendances de la Console : rien à installer.
const next = path.dirname(require.resolve('next/package.json', { paths: [path.join(appli, 'apps/web-admin')] }));
const sharp = require(require.resolve('sharp', { paths: [next] }));

const TELEPHONE = { 600: 1298, 400: 865, 300: 649, 56: 121 };
const LOTS = [
  { dossier: 'img/appli', images: ['ce-soir', 'carte-recherche', 'bar', 'ta-soiree', 'tu-y-es'], tailles: { 600: 1298, 400: 865, 300: 649 } },
  { dossier: 'img/appli', images: ['ce-soir'], tailles: { 56: 121 } },
  { dossier: 'img/bars', images: ['porte-scanner', 'porte-c-est-bon'], tailles: { 600: 1298, 300: 649 } },
  { dossier: 'img/bars', images: ['console-ce-soir'], tailles: { 1280: 651, 640: 326 } },
  { dossier: 'img/bars', images: ['console-historique'], tailles: { 1280: 693, 640: 346 } },
  // Les fichiers du dossier qu'aucune page ne montre aujourd'hui, refaits dans la même appli et la même soirée.
  { dossier: 'img/appli', images: ['liste-attente', 'en-retard'], tailles: { 600: 1298, 300: 649 } },
  { dossier: 'img/bars', images: ['appli-place-liberee', 'appli-en-retard'], tailles: { 600: 1298, 300: 649 } },
  { dossier: 'en-plus', images: ['ta-place', 'ce-soir-maintiens'], tailles: { 600: 1298, 400: 865, 300: 649 }, qualite: 62 },
  { dossier: 'en-plus', images: ['console-telephone'], tailles: { 600: 1298, 300: 649 }, qualite: 74 },
];

const poids = (fichier) => (fs.existsSync(fichier) ? fs.statSync(fichier).size : 0);
const kio = (octets) => (octets / 1024).toFixed(1).padStart(5);

(async () => {
  for (const { dossier, images, tailles, qualite } of LOTS) {
    const presentes = images.filter((nom) => fs.existsSync(path.join(photos, `${nom}.png`)));
    if (!presentes.length) continue;
    fs.mkdirSync(path.join(sortie, dossier), { recursive: true });
    for (const [largeur, hauteur] of Object.entries(tailles).map(([l, h]) => [Number(l), h])) {
      const reduites = await Promise.all(presentes.map(async (nom) => {
        const photo = sharp(path.join(photos, `${nom}.png`)).removeAlpha();
        const { width, height } = await photo.metadata();
        if (Math.abs(height / width - hauteur / largeur) > 0.002) throw new Error(`${nom} : ${width} x ${height}, pas la proportion de ${largeur} x ${hauteur}`);
        return photo.resize(largeur, hauteur, { kernel: 'lanczos3', fit: 'fill' }).png().toBuffer();
      }));
      const vieux = presentes.map((nom) => poids(path.join(avant, '..', dossier, `${nom}-${largeur}.webp`)));
      const plafond = vieux.every(Boolean) ? vieux.reduce((a, b) => a + b, 0) : Infinity;
      let q = qualite ?? 82;
      let neufs;
      for (; q >= 50; q -= 1) {
        neufs = await Promise.all(reduites.map((image) => sharp(image).webp({ quality: q, preset: 'picture', effort: 6 }).toBuffer()));
        if (neufs.reduce((a, b) => a + b.length, 0) <= plafond) break;
      }
      presentes.forEach((nom, i) => {
        fs.writeFileSync(path.join(sortie, dossier, `${nom}-${largeur}.webp`), neufs[i]);
        console.log(`${`${dossier}/${nom}-${largeur}.webp`.padEnd(44)} ${`${largeur} x ${hauteur}`.padEnd(11)} q ${q}  ${kio(neufs[i].length)} Kio   avant ${vieux[i] ? `${kio(vieux[i])} Kio` : '     -'}`);
      });
    }
  }
})();

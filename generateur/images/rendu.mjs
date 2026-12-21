// Le rendu des images qu’on partage. Deux sortes :
// - une affiche : une plaque (plaques/), la photo d’une table et de son carton vierge, et trois calques en SVG posés dessus
//   (generateur/affiche-partagee.mjs) ; ou la photo d’une feuille de carton nue, vue à plat, et un dessin entier imprimé
//   bord à bord (generateur/affiche-encres.mjs). Le tout devient un JPEG de 1200 × 630 (imprimer) ;
// - un dessin entier en SVG, la story de l’affiche de la semaine, qui devient un PNG (rendre).
// Avec les polices de generateur/images/polices et elles seules (aucune police du système : la même image partout).
// La bibliothèque (@resvg/resvg-js, version exacte dans package.json, à côté) n’est installée que par l’Action
// (npm ci dans ce dossier) : rien n’en est servi aux visiteurs. Sans elle, chargerLeRendu rend null avec la raison, et
// le générateur garde l’image générale du site sur chaque page.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARTON } from '../deux-encres.mjs';
import { jpegSousLePoids } from './jpeg.mjs';
import { pngOpaque } from './png.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const PLAQUES = path.join(ICI, 'plaques');
export const DIMENSIONS = { largeur: 1200, hauteur: 630 };
// Une affiche, et ce qu’elle pèse au plus. Ses lettres sont de la lumière (blanc sur la nuit) : la lumière garde la
// meilleure qualité, ses couleurs se contentent de 60. Une affiche trop lourde descend d’un cran, puis d’un autre.
export const JPEG = { poids: 110 * 1024, qualites: [82, 78, 74, 70, 64, 56], qualiteDesCouleurs: 60 };

// La lumière d’un écran sur la salle : un peu de brume dans le noir, et ce que la matière renvoie, le bois plus que le
// carton : déjà clair sous la lampe, il se teinte à peine et ne blanchit pas.
const FORCE = 0.46;
const eclairer = (matiere, lueur) => matiere + lueur * FORCE * (0.34 * (1 - matiere) + 1.3 * matiere * (1 - 0.9 * matiere));

// La couleur du papier sur la photo : l’encre se multiplie par ce qui l’en écarte (ses fibres, son ombre). Sur la table, l’encre
// n’a que ses couleurs, et le carton de la photo donne la sienne : du blanc. Le dessin entier d’une feuille a déjà la couleur du
// carton : la photo de la feuille ne lui donne que ses fibres.
const BLANC = [255, 255, 255];
const PAPIERS = { feuille: [1, 3, 5].map((i) => parseInt(CARTON.slice(i, i + 2), 16)) };

// Les calques sur la plaque, pixel par pixel : l’encre multiplie, la lumière s’ajoute, les lettres couvrent. Chaque calque
// est prémultiplié (ce que resvg rend) ; un calque absent, ou vide à cet endroit, ne change rien : le pixel de la photo est
// repris tel quel.
const enMots = (octets) => {
  const alignes = octets.byteOffset % 4 ? Buffer.from(octets) : octets;
  return new Uint32Array(alignes.buffer, alignes.byteOffset, alignes.length / 4);
};
export const melanger = (plaque, { encre, lumiere, lettres }, papier = BLANC) => {
  const image = Buffer.alloc(plaque.length);
  const [photo, sortie] = [enMots(plaque), new Uint32Array(image.buffer, image.byteOffset, plaque.length / 4)];
  const [motsE, motsL, motsT] = [encre, lumiere, lettres].map((calque) => (calque ? enMots(calque) : null));
  const RIEN = 0xffffffff;
  for (let n = 0, i = 0; n < photo.length; n += 1, i += 4) {
    const avecEncre = motsE !== null && motsE[n] !== 0 && motsE[n] !== RIEN;
    const avecLumiere = motsL !== null && motsL[n] !== 0;
    const avecLettres = motsT !== null && motsT[n] !== 0;
    if (!avecEncre && !avecLumiere && !avecLettres) {
      sortie[n] = photo[n];
      continue;
    }
    for (let c = i; c < i + 3; c += 1) {
      let v = plaque[c] / papier[c - i];
      if (avecEncre) v *= (255 - encre[i + 3] + encre[c]) / 255;
      if (avecLumiere) v = eclairer(v, lumiere[c] / 255);
      if (avecLettres) v = v * (1 - lettres[i + 3] / 255) + lettres[c] / 255;
      image[c] = v >= 1 ? 255 : (v * 255 + 0.5) | 0;
    }
    image[i + 3] = 255;
  }
  return image;
};

export const chargerLeRendu = async ({ polices }) => {
  let Resvg;
  let version;
  try {
    const exiger = createRequire(path.join(ICI, 'package.json'));
    ({ Resvg } = exiger('@resvg/resvg-js'));
    version = JSON.parse(readFileSync(exiger.resolve('@resvg/resvg-js/package.json'), 'utf8')).version;
  } catch (erreur) {
    return { rendu: null, raison: `le rendu des images n’est pas installé (cd generateur/images && npm ci) : ${erreur.code ?? erreur.message}` };
  }
  const fichiers = polices.map((p) => p.fichier);
  // La signature du rendu : la bibliothèque, les polices, les plaques et ce code. Elle entre dans l’empreinte de chaque
  // image : une autre version, une police, une plaque ou un rendu retouchés, et chaque image est refaite.
  const photos = readdirSync(PLAQUES).filter((f) => f.endsWith('.jpg')).sort().map((f) => path.join(PLAQUES, f));
  const sources = [...fichiers, ...photos, fileURLToPath(import.meta.url), path.join(ICI, 'png.mjs'), path.join(ICI, 'jpeg.mjs')].map((f) => readFileSync(f));
  const signature = `resvg-js ${version} ${createHash('sha256').update(Buffer.concat(sources)).digest('base64url').slice(0, 16)}`;
  const dessiner = (svg) => new Resvg(svg, {
    font: { fontFiles: fichiers, loadSystemFonts: false, defaultFontFamily: polices.at(-1).famille },
    fitTo: { mode: 'original' },
    shapeRendering: 2,
    textRendering: 1,
  }).render();
  // Une plaque n’est décodée qu’une fois par passage : toutes les affiches du même objet la reprennent.
  const plaques = new Map();
  const plaque = (nom) => {
    if (!plaques.has(nom)) {
      const photo = readFileSync(path.join(PLAQUES, `plaque-${nom}.jpg`)).toString('base64');
      const { largeur, hauteur } = DIMENSIONS;
      plaques.set(nom, dessiner(`<svg xmlns="http://www.w3.org/2000/svg" width="${largeur}" height="${hauteur}"><image width="${largeur}" height="${hauteur}" href="data:image/jpeg;base64,${photo}"/></svg>`).pixels);
    }
    return plaques.get(nom);
  };
  return {
    raison: null,
    rendu: {
      signature,
      // Le rendu d’un dessin entier, puis le PNG réécrit par png.mjs (le même dessin, plus léger).
      rendre: (svg) => {
        const image = dessiner(svg);
        return pngOpaque(image.pixels, image.width, image.height);
      },
      // Une affiche : ses calques imprimés sur sa plaque. dessin : { plaque, encre, lumiere, lettres }.
      imprimer: ({ plaque: nom, ...calques }) => {
        const pixels = Object.fromEntries(Object.entries(calques).map(([calque, svg]) => [calque, svg ? dessiner(svg).pixels : null]));
        return jpegSousLePoids(melanger(plaque(nom), pixels, PAPIERS[nom]), DIMENSIONS.largeur, DIMENSIONS.hauteur, JPEG);
      },
    },
  };
};

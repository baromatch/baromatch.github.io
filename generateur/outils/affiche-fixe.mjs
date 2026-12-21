// Une affiche fixe (1200 × 630, un JPEG de 110 Ko au plus), du même carton que celles des pages : l’image générale du site,
// celle d’une page écrite à la main. Une plaque, des lignes de texte, des mots imprimés sur le carton ; le générateur ne la
// refait pas, on la lance à la main et on enregistre le fichier.
// Usage :
//   node generateur/outils/affiche-fixe.mjs --sortie=<fichier.jpg> --titre="Ton match.|Ton bar.|Ce soir."
//        [--plaque=un|deux|trois|paris] [--surtitre="…"] [--annonce="…"] [--affiche="…"] [--ligne="…"] [--fort="…"]
//        [--sous-bock="les mots du milieu|le bord du haut|le bord du bas"] (un par sous-bock de la plaque)
//        [--ici=11] (avec la plaque paris : un seul arrondissement sous la lampe)
// Une barre droite sépare les lignes du titre, ou les trois textes d’un sous-bock (les deux bords peuvent manquer). Chaque
// texte prend la plus grande taille qui tient ; un caractère que les polices n’ont pas est refusé.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chargerLeRendu } from '../images/rendu.mjs';
import { carteDessinable, dessinDeLaCarte, lesPolices, POIDS_MAX } from '../partage.mjs';
import { insecables } from '../texte.mjs';

const TEXTES = ['surtitre', 'annonce', 'affiche', 'ligne', 'fort'];
const SOUS_BOCKS = { un: 1, deux: 2, trois: 3, paris: 0 };

// La carte d’une affiche fixe, d’après les options de la commande (chaque valeur en texte ; « sous-bock » : une liste).
export const carteFixe = ({ plaque = 'un', titre, ici, 'sous-bock': sousBocks = [], ...reste }) => {
  if (!(plaque in SOUS_BOCKS)) throw new Error(`plaque « ${plaque} » : ${Object.keys(SOUS_BOCKS).join(', ')}`);
  if (!titre) throw new Error('--titre manque : les grandes lettres de l’affiche');
  const inconnues = Object.keys(reste).filter((cle) => !TEXTES.includes(cle));
  if (inconnues.length) throw new Error(`option inconnue : ${inconnues.join(', ')}`);
  if (sousBocks.length !== SOUS_BOCKS[plaque]) throw new Error(`la plaque « ${plaque} » a ${SOUS_BOCKS[plaque]} sous-bock(s) : ${sousBocks.length} donné(s)`);
  if (ici !== undefined && !(plaque === 'paris' && Number(ici) >= 1 && Number(ici) <= 20)) throw new Error('--ici va avec --plaque=paris, de 1 à 20');
  const carte = {
    sorte: 'fixe', plaque, titre: titre.split('|').map((l) => insecables(l.trim())),
    ...Object.fromEntries(TEXTES.filter((cle) => reste[cle]).map((cle) => [cle, insecables(reste[cle])])),
    ...(ici ? { ici: Number(ici) } : {}),
    cartons: sousBocks.map((texte) => {
      const [mots, haut = '', bas = ''] = texte.split('|').map((t) => insecables(t.trim()));
      return { sorte: 'mots', mots, haut, bas };
    }),
  };
  if (!carteDessinable(carte)) throw new Error('un caractère que les polices de l’affiche n’ont pas');
  return carte;
};

export const imprimerUneAfficheFixe = async (options) => {
  const { rendu, raison } = await chargerLeRendu({ polices: Object.values(lesPolices()) });
  if (!rendu) throw new Error(raison);
  const fichier = rendu.imprimer(dessinDeLaCarte(carteFixe(options)));
  if (fichier.length > POIDS_MAX) throw new Error(`${Math.round(fichier.length / 1024)} Ko : plus de ${POIDS_MAX / 1024} Ko`);
  return fichier;
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const options = { 'sous-bock': [] };
  for (const argument of process.argv.slice(2)) {
    const [cle, ...reste] = argument.replace(/^--/, '').split('=');
    if (cle === 'sous-bock') options[cle].push(reste.join('='));
    else options[cle] = reste.join('=');
  }
  const { sortie, ...carte } = options;
  try {
    if (!sortie) throw new Error('--sortie manque : le fichier à écrire');
    const fichier = await imprimerUneAfficheFixe(carte);
    writeFileSync(path.resolve(sortie), fichier);
    console.log(`${sortie} : 1200 × 630, ${Math.round(fichier.length / 1024)} Ko`);
  } catch (erreur) {
    console.error(erreur.message);
    process.exitCode = 1;
  }
}

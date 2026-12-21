// Les polices des images qu’on partage (partage.mjs, story.mjs) et la mesure d’un texte : deux réglages fixes de
// Bricolage Grotesque, la police du site, dans generateur/images/polices, sous licence OFL comme elle. Rien à installer :
// le fichier de la police est lu ici, chaque ligne est mesurée sur elle avant d’être dessinée.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { sansAccents } from './texte.mjs';

export const DOSSIER_DES_POLICES = path.join(DOSSIER_GENERATEUR, 'images', 'polices');

// Lu dans le fichier TrueType lui-même : l’unité de dessin (head), la largeur de chaque glyphe (hhea, hmtx) et le
// glyphe de chaque caractère (cmap, format 4 : tout le plan de base, qui suffit à la police du site).
const lirePolice = (fichier, famille) => {
  const octets = readFileSync(path.join(DOSSIER_DES_POLICES, fichier));
  const tables = {};
  for (let i = 0; i < octets.readUInt16BE(4); i += 1) {
    const entree = 12 + i * 16;
    tables[octets.toString('latin1', entree, entree + 4)] = octets.readUInt32BE(entree + 8);
  }
  const unite = octets.readUInt16BE(tables.head + 18);
  const nombreDeLargeurs = octets.readUInt16BE(tables.hhea + 34);
  const largeurDuGlyphe = (glyphe) => octets.readUInt16BE(tables.hmtx + 4 * Math.min(glyphe, nombreDeLargeurs - 1));
  const blancDuGlyphe = (glyphe) => octets.readInt16BE(glyphe < nombreDeLargeurs ? tables.hmtx + 4 * glyphe + 2 : tables.hmtx + 4 * nombreDeLargeurs + 2 * (glyphe - nombreDeLargeurs));
  const glyphes = new Map();
  const cmap = tables.cmap;
  for (let i = 0; i < octets.readUInt16BE(cmap + 2); i += 1) {
    const plateforme = octets.readUInt16BE(cmap + 4 + i * 8);
    const codage = octets.readUInt16BE(cmap + 6 + i * 8);
    const sous = cmap + octets.readUInt32BE(cmap + 8 + i * 8);
    if (plateforme !== 3 || codage !== 1 || octets.readUInt16BE(sous) !== 4) continue;
    const segments = octets.readUInt16BE(sous + 6) / 2;
    const fins = sous + 14;
    const debuts = fins + segments * 2 + 2;
    const deltas = debuts + segments * 2;
    const decalages = deltas + segments * 2;
    for (let s = 0; s < segments; s += 1) {
      const fin = octets.readUInt16BE(fins + s * 2);
      const debut = octets.readUInt16BE(debuts + s * 2);
      const delta = octets.readInt16BE(deltas + s * 2);
      const decalage = octets.readUInt16BE(decalages + s * 2);
      for (let code = debut; code <= fin && code !== 0xFFFF; code += 1) {
        let glyphe = 0;
        if (decalage === 0) glyphe = (code + delta) & 0xFFFF;
        else {
          const ou = decalages + s * 2 + decalage + (code - debut) * 2;
          const brut = octets.readUInt16BE(ou);
          glyphe = brut === 0 ? 0 : (brut + delta) & 0xFFFF;
        }
        if (glyphe) glyphes.set(code, glyphe);
      }
    }
  }
  return {
    famille,
    fichier: path.join(DOSSIER_DES_POLICES, fichier),
    // La largeur d’un texte à cette taille, l’espacement des lettres compris (sans crénage : un peu large, jamais trop
    // juste).
    largeur: (texte, taille, espacement = 0) => [...texte].reduce((somme, lettre) => somme + largeurDuGlyphe(glyphes.get(lettre.codePointAt(0)) ?? 0), 0) * taille / unite
      + Math.max(0, [...texte].length - 1) * espacement,
    // Le blanc que la première lettre d’un texte laisse devant elle : retiré de sa place, une grande lettre et une petite
    // s’alignent sur leur encre, pas sur leur boîte.
    blanc: (texte, taille) => blancDuGlyphe(glyphes.get(String(texte).codePointAt(0)) ?? 0) * taille / unite,
    // Un caractère que la police n’a pas (« ş », « ő ») : sa lettre sans accent, ou rien.
    couvrir: (texte) => [...texte].map((lettre) => {
      if (glyphes.has(lettre.codePointAt(0))) return lettre;
      const simple = sansAccents(lettre);
      return [...simple].every((l) => glyphes.has(l.codePointAt(0))) ? simple : '';
    }).join('').replace(/ {2,}/g, ' ').trim(),
    // Chaque caractère du texte se dessine : la police l’a, ou elle a sa lettre sans accent (les blancs ne comptent pas).
    // Une écriture qu’elle n’a pas (grec, cyrillique, arabe…) : non.
    dessine: (texte) => [...texte].every((lettre) => /\s/u.test(lettre) || glyphes.has(lettre.codePointAt(0))
      || (sansAccents(lettre) !== '' && [...sansAccents(lettre)].every((l) => glyphes.has(l.codePointAt(0))))),
  };
};

let polices = null;
// Les polices de l’image : le titre (opsz 96, graisse 800, largeur 75 : le titre resserré du site) et le texte (opsz 32,
// graisse 600, largeur 100).
export const lesPolices = () => {
  polices ??= {
    titre: lirePolice('bricolage-grotesque-titre.ttf', 'Bricolage Grotesque Titre'),
    texte: lirePolice('bricolage-grotesque-texte.ttf', 'Bricolage Grotesque Texte'),
  };
  return polices;
};

// Un texte trop long pour sa place, coupé à la fin d’un mot et terminé par « … ».
export const raccourcir = (police, texte, taille, espacement, place) => {
  if (police.largeur(texte, taille, espacement) <= place) return texte;
  const mots = texte.split(' ');
  while (mots.length > 1) {
    mots.pop();
    const essai = `${mots.join(' ').replace(/[\s,;:.–—-]+$/u, '')}…`;
    if (police.largeur(essai, taille, espacement) <= place) return essai;
  }
  let lettres = [...texte];
  while (lettres.length > 1 && police.largeur(`${lettres.join('')}…`, taille, espacement) > place) lettres = lettres.slice(0, -1);
  return `${lettres.join('')}…`;
};

// Une ligne à la plus grande taille qui tient (de « max » à « min »), puis raccourcie si même « min » ne tient pas.
export const ajuster = (police, texte, { max, min, espacement = 0, place }) => {
  for (let taille = max; taille >= min; taille -= 2) {
    if (police.largeur(texte, taille, espacement * taille) <= place) return { lignes: [texte], taille };
  }
  return { lignes: [raccourcir(police, texte, min, espacement * min, place)], taille: min };
};

// ---------- Couper un texte en lignes ----------

// Chaque façon de couper un texte en « max » lignes au plus, entre deux mots, jamais dans un mot.
export const coupesDe = (texte, max = 4) => {
  const mots = texte.split(' ');
  const coupes = [];
  const suite = (i, lignes) => {
    if (i === mots.length) coupes.push(lignes);
    else if (lignes.length < max) for (let j = i + 1; j <= mots.length; j += 1) suite(j, [...lignes, mots.slice(i, j).join(' ')]);
  };
  suite(0, []);
  return coupes;
};
// Les coupes propres : un petit mot ou un tiret ne finit jamais une ligne (« Le Zinc / des Amis », pas « Le Zinc des /
// Amis »), un tiret ne la commence jamais, et une lettre ou un nombre n’y est jamais seul (« Serie A », « Ligue 1 »). Un
// texte qui n’en a aucune garde toutes les siennes.
const FIN = /(?:^|\s)(?:à|au|aux|de|du|des|la|le|les|en|et|un|une|sur|pour|chez|d’|l’|–|-|·|«)$/iu;
const DEBUT = /^(?:–|-|·|&|et|:|»)(?:\s|$)/iu;
const propre = (lignes) => lignes.length === 1 || lignes.every((ligne, i) => ligne.length > 2 && (i === lignes.length - 1 || !FIN.test(ligne)) && (!i || !DEBUT.test(ligne)));
export const coupesPropres = (texte, max = 4) => {
  const toutes = coupesDe(texte, max);
  const propres = toutes.filter(propre);
  return propres.length ? propres : toutes;
};

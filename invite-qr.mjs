/* Baromatch — le QR de la porte : les six chiffres d’un invité, dessinés par la page elle-même.
   À la porte, il n’y a souvent pas de réseau : ni bibliothèque, ni image, ni service tiers. Le code ne quitte pas le téléphone.
   Un seul format, le plus petit de la norme (ISO/IEC 18004) : version 1, 21 modules de côté, chiffres seuls, correction d’erreur H
   (30 %). Les carrés sont les plus gros possible, et une goutte de pluie n’empêche pas de lire. */

const COTE = 21;
const DONNEES = 9;      // octets de données d’une version 1 en correction H
const CORRECTION = 17;  // octets de correction qui les suivent

// ---------- Les octets : le mode « chiffres », la longueur, les deux groupes de trois, puis le remplissage de la norme ----------

function octetsDuCode(code) {
  const deux = (nombre, bits) => nombre.toString(2).padStart(bits, "0");
  let bits = "0001" + deux(code.length, 10) + deux(Number(code.slice(0, 3)), 10) + deux(Number(code.slice(3)), 10) + "0000";
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, "0");
  const octets = bits.match(/.{8}/g).map((o) => parseInt(o, 2));
  while (octets.length < DONNEES) octets.push(octets.length % 2 ? 0xec : 0x11);
  return octets;
}

// ---------- La correction d’erreur (Reed-Solomon, corps à 256 éléments, polynôme 0x11D) ----------

function multiplier(a, b) {
  let produit = 0;
  for (; b; b >>= 1) {
    if (b & 1) produit ^= a;
    a = a & 0x80 ? (a << 1) ^ 0x11d : a << 1;
  }
  return produit;
}

function correction(octets) {
  let generateur = [1];
  for (let i = 0, racine = 1; i < CORRECTION; i++, racine = multiplier(racine, 2)) {
    const suivant = [...generateur, 0];
    generateur.forEach((terme, j) => { suivant[j + 1] ^= multiplier(terme, racine); });
    generateur = suivant;
  }
  const reste = [...octets, ...new Array(CORRECTION).fill(0)];
  octets.forEach((_, i) => {
    const facteur = reste[i];
    generateur.forEach((terme, j) => { reste[i + j] ^= multiplier(terme, facteur); });
  });
  return reste.slice(octets.length);
}

// ---------- Le dessin ----------

const MASQUES = [
  (l, c) => (l + c) % 2 === 0,
  (l) => l % 2 === 0,
  (l, c) => c % 3 === 0,
  (l, c) => (l + c) % 3 === 0,
  (l, c) => (Math.floor(l / 2) + Math.floor(c / 3)) % 2 === 0,
  (l, c) => ((l * c) % 2) + ((l * c) % 3) === 0,
  (l, c) => (((l * c) % 2) + ((l * c) % 3)) % 2 === 0,
  (l, c) => (((l + c) % 2) + ((l * c) % 3)) % 2 === 0,
];

// Les trois repères des coins, leur bord blanc, les deux règles pointillées et le module toujours noir. Le reste est libre (null).
function gabarit() {
  const grille = Array.from({ length: COTE }, () => new Array(COTE).fill(null));
  for (const [haut, gauche] of [[0, 0], [0, COTE - 7], [COTE - 7, 0]]) {
    for (let l = -1; l <= 7; l++) {
      for (let c = -1; c <= 7; c++) {
        if (grille[haut + l]?.[gauche + c] === undefined) continue;
        const anneau = Math.max(Math.abs(l - 3), Math.abs(c - 3));
        grille[haut + l][gauche + c] = anneau !== 2 && anneau !== 4;
      }
    }
  }
  for (let i = 8; i < COTE - 8; i++) grille[6][i] = grille[i][6] = i % 2 === 0;
  grille[COTE - 8][8] = true;
  return grille;
}

// Le format (correction H et masque), écrit deux fois : autour du repère du haut à gauche, et partagé entre les deux autres.
function ecrireLeFormat(grille, masque) {
  const donnees = (0b10 << 3) | masque;
  let reste = donnees << 10;
  for (let i = 14; i >= 10; i--) if (reste & (1 << i)) reste ^= 0b10100110111 << (i - 10);
  const format = ((donnees << 10) | reste) ^ 0b101010000010010;
  for (let i = 0; i < 15; i++) {
    const noir = ((format >> i) & 1) === 1;
    if (i < 6) grille[i][8] = noir;
    else if (i < 8) grille[i + 1][8] = noir;
    else grille[COTE - 15 + i][8] = noir;
    if (i < 8) grille[8][COTE - 1 - i] = noir;
    else if (i === 8) grille[8][7] = noir;
    else grille[8][14 - i] = noir;
  }
}

// Les données montent et descendent par bandes de deux colonnes, de droite à gauche, en sautant ce qui est déjà pris.
function remplir(grille, octets, masque) {
  let bit = 0;
  for (let droite = COTE - 1, monte = true; droite > 0; droite -= 2, monte = !monte) {
    if (droite === 6) droite--;
    for (let pas = 0; pas < COTE; pas++) {
      const ligne = monte ? COTE - 1 - pas : pas;
      for (const colonne of [droite, droite - 1]) {
        if (grille[ligne][colonne] !== null) continue;
        const noir = ((octets[bit >> 3] >> (7 - (bit & 7))) & 1) === 1;
        grille[ligne][colonne] = noir !== MASQUES[masque](ligne, colonne);
        bit++;
      }
    }
  }
}

// La note d’un masque, selon la norme : les longues suites, les carrés pleins, les faux repères, le déséquilibre. La plus basse gagne.
function note(grille) {
  const lignes = [...grille, ...grille.map((_, i) => grille.map((ligne) => ligne[i]))];
  let total = 0;
  for (const ligne of lignes) {
    const texte = ligne.map((noir) => (noir ? "1" : "0")).join("");
    for (const [suite] of texte.matchAll(/0{5,}|1{5,}/g)) total += suite.length - 2;
    total += 40 * (texte.match(/(?=10111010000|00001011101)/g) ?? []).length;
  }
  for (let l = 1; l < COTE; l++) {
    for (let c = 1; c < COTE; c++) if (new Set([grille[l][c], grille[l - 1][c], grille[l][c - 1], grille[l - 1][c - 1]]).size === 1) total += 3;
  }
  const noirs = grille.flat().filter(Boolean).length;
  return total + 10 * Math.floor(Math.abs((noirs * 20) / (COTE * COTE) - 10));
}

/** Les 21 × 21 modules (vrai : noir) des six chiffres ; null pour toute autre chose : pas de QR plutôt qu’un faux. */
export function matriceDuCode(code) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return null;
  const donnees = octetsDuCode(code);
  const octets = [...donnees, ...correction(donnees)];
  let gardee = null;
  for (let masque = 0; masque < MASQUES.length; masque++) {
    const grille = gabarit();
    ecrireLeFormat(grille, masque);
    remplir(grille, octets, masque);
    const sienne = note(grille);
    if (!gardee || sienne < gardee.note) gardee = { grille, note: sienne };
  }
  return gardee.grille;
}

/** La matrice en un seul tracé SVG : un trait d’un module de haut par suite de modules noirs. */
export function traceDuCode(matrice) {
  return matrice.map((ligne, y) => [...ligne.map((noir) => (noir ? "1" : "0")).join("").matchAll(/1+/g)]
    .map((suite) => `M${suite.index} ${y}h${suite[0].length}v1h-${suite[0].length}z`).join("")).join("");
}

// Un titre d’affiche tient la largeur, ligne par ligne, quel que soit le nom (« PSG », « Brighton & Hove Albion ») : la longueur
// d’une ligne se calcule ici, à la fabrication, avec les avances des signes de la police du titre, et s’écrit en deux classes (u3 d4 :
// 3,4 em) que carton.css (.aj) change en taille. Aucun style en ligne : la politique de sécurité n’en laisse passer aucun.
// Les avances : Bricolage Grotesque à la graisse 800, la largeur 78 %, la taille optique 96, en millièmes d’em, mesurées dans Chromium
// (tests/ajuster.spec.mjs les compare à la police servie). Une lettre accentuée a celle de sa lettre.
const AVANCES = Object.fromEntries('0444 1252 2431 3420 4465 5439 6461 7377 8449 9454 !198 "305 %760 &593 \'152 (250 )250 *372 +365 ,152 -225 .179 /267 :183 ;177 ?329 A467 B450 C449 D453 E348 F336 G455 H450 I203 J277 K457 L347 M655 N506 O467 P443 Q468 R451 S433 T392 U451 V467 W695 X480 Y463 Z375 a417 b435 c408 d435 e414 f293 g427 h428 i199 j211 k427 l195 m651 n429 o424 p438 q435 r309 s402 t275 u427 v423 w671 x448 y423 z372 «411 »411 ·179 Æ585 Ð474 Ø468 Þ444 ß447 æ656 ð423 ø424 þ435 Đ474 đ440 ı197 Ł383 ł277 Œ568 œ675 ’170 –354 —508 …548'
  .split(' ').map((m) => [m[0], Number(m.slice(1))]).concat([[' ', 158], ['\u00a0', 158]]));
// Un signe que la table ne connaît pas : le plus large des courants, pour ne jamais sortir.
const INCONNU = 760;
// L’approche d’une ligne (carton.css, .aj : letter-spacing -0.015em), une fois par signe : un fil d’air entre deux lettres, toujours.
export const APPROCHE = 0.015;

// La longueur d’une ligne, en em.
export const largeurDAffiche = (texte) => [...texte].reduce((em, signe) => em + (AVANCES[signe] ?? AVANCES[signe.normalize('NFD')[0]] ?? INCONNU) / 1000 - APPROCHE, 0);

// Les classes d’une ligne : sa longueur arrondie au dixième du dessus ; v : la longueur de son plus long mot, quand elle en a plusieurs
// (texte agrandi, la ligne se coupe entre deux mots, et chaque mot tient encore).
export const classesDeLaLigne = (texte) => {
  const dixiemes = Math.max(5, Math.ceil(largeurDAffiche(texte) * 10 - 0.001));
  const mots = texte.split(' ').filter(Boolean);
  const mot = mots.length > 1 ? ` v${Math.min(11, Math.max(1, Math.ceil(Math.max(...mots.map(largeurDAffiche)))))}` : '';
  return `aj u${Math.min(19, Math.floor(dixiemes / 10))} d${dixiemes % 10}${mot}`;
};

// Un nom en une ou deux lignes, la coupe la plus équilibrée : jamais après « de », « & », « 1. » ni devant un nombre seul.
const PAS_EN_FIN = /(?:^|\s)(?:de|du|des|d’|la|le|les|l’|en|et|&|\d+\.?)$/i;
export const couperEnDeux = (texte) => {
  const mots = texte.split(' ');
  const coupes = mots.slice(1).map((_, i) => [mots.slice(0, i + 1).join(' '), mots.slice(i + 1).join(' ')])
    .filter(([haut, bas]) => !PAS_EN_FIN.test(haut) && !/^\d+$/.test(bas));
  if (!coupes.length) return [texte];
  const large = (lignes) => Math.max(...lignes.map(largeurDAffiche));
  return coupes.reduce((mieux, coupe) => (large(coupe) < large(mieux) ? coupe : mieux));
};

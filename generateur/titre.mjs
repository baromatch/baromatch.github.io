// Le titre d’un club ou d’une compétition, justifié comme au plomb : chaque ligne tient la largeur, « du PSG » comme « de
// Brighton & Hove Albion ». Une ligne longue rapetisse (ajuster.mjs). Une ligne courte est arrêtée par sa hauteur avant la
// marge : elle prend alors une coupe plus large de la même police (l’axe de largeur de Bricolage Grotesque, de 78 à 100 %),
// comme un imprimeur prenait un caractère de bois plus large. La coupe est une classe de suivre.css (« c96 ») : aucun style
// en ligne.
import { APPROCHE, classesDeLaLigne, couperEnDeux, largeurDAffiche } from './ajuster.mjs';
import { echapper as e } from './texte.mjs';

// Les avances des signes à la coupe la plus large (100 %), en millièmes d’em, mesurées dans Chromium comme celles
// d’ajuster.mjs (78 %). Entre les deux, l’axe est droit : une coupe se calcule.
const LARGES = Object.fromEntries('0594 1310 2551 3565 4607 5565 6592 7498 8608 9603 !268 "340 %948 &697 \'174 (303 )303 *457 +486 ,193 -313 .246 /349 :250 ;235 ?396 A659 B608 C631 D621 E540 F510 G649 H637 I243 J323 K623 L460 M822 N694 O661 P586 Q659 R615 S585 T516 U627 V632 W915 X623 Y595 Z550 a543 b576 c539 d576 e537 f376 g549 h562 i234 j244 k541 l234 m860 n562 o567 p574 q574 r400 s517 t368 u557 v530 w799 x543 y539 z483 «466 »466 ·246 Æ863 Ð645 Ø670 Þ587 ß638 æ858 ð570 ø567 þ574 đ556 Đ722 ı234 Ł667 ł278 Œ942 œ928 ’193 –500 —775 …757'
  .split(' ').map((m) => [m[0], Number(m.slice(1))]).concat([[' ', 203], ['\u00a0', 203]]));
const ETROITE = 78;
const LARGE = 100;
const auPlusLarge = (texte) => [...texte].reduce((em, signe) => em + (LARGES[signe] ?? LARGES[signe.normalize('NFD')[0]] ?? 948) / 1000 - APPROCHE, 0);
export const largeurALaCoupe = (texte, coupe) => {
  const etroite = largeurDAffiche(texte);
  return etroite + ((auPlusLarge(texte) - etroite) * (coupe - ETROITE)) / (LARGE - ETROITE);
};

// La longueur, en em, à laquelle une ligne tient la largeur quand sa hauteur l’arrête (suivre.css, --haut, sur un téléphone) :
// en dessous, la ligne s’élargit jusqu’à elle. 99 : les mots qui ne sont pas un nom (« Le prochain match ») gardent la largeur
// normale de la police, comme les titres de l’accueil ; l’étroit est aux noms, aux heures et aux dates.
const VISEE = { simple: 99, nom: 3.05, moitie: 4.35, lieu: 99 };
export const coupeDeLaLigne = (texte, role = 'simple') => {
  const [etroite, large] = [largeurDAffiche(texte), auPlusLarge(texte)];
  if (etroite >= VISEE[role]) return ETROITE;
  return Math.min(LARGE, ETROITE + 2 * Math.floor(((VISEE[role] - etroite) / (large - etroite)) * ((LARGE - ETROITE) / 2)));
};
const classesALaCoupe = (texte, role) => {
  const coupe = coupeDeLaLigne(texte, role);
  if (coupe === ETROITE) return classesDeLaLigne(texte);
  const dixiemes = Math.ceil(largeurALaCoupe(texte, coupe) * 10 - 0.001);
  const mots = texte.split(' ').filter(Boolean);
  const mot = mots.length > 1 ? ` v${Math.ceil(Math.max(...mots.map((m) => largeurALaCoupe(m, coupe))))}` : '';
  return `aj u${Math.floor(dixiemes / 10)} d${dixiemes % 10}${mot} c${coupe}`;
};

// Les lignes du nom, la plus grande de l’affiche : [texte, rôle]. seule : la longueur (en em) au-delà de laquelle il se coupe
// en deux lignes.
export const lignesDuNom = (nom, { seule = 5.6 } = {}) => {
  const lignes = largeurDAffiche(nom) > seule ? couperEnDeux(nom) : [nom];
  return lignes.map((ligne) => [ligne, lignes.length > 1 ? 'moitie' : 'nom']);
};
// Le titre d’une page : ses lignes, chacune [texte, rôle]. Une espace entre deux lignes : un lecteur d’écran et un robot
// lisent une phrase. Une lettre descend dans la dernière (« du Bayern », « du Barça ») : un peu d’air sous elle, sa queue ne se
// fond pas dans le bord du carton (suivre.css, titre__descend).
// Une ligne peut commencer par des mots qui ne sont vrais qu’aujourd’hui (« ce soir et » ce week-end) : [texte, rôle, ces mots]. Ils restent hors
// de l’extrait d’un moteur.
const DESCEND = /[gjpqyç]/;
export const titreJustifie = (lignes) => `<div class="titre page"><h1 class="regarder-titre titre__h">${lignes
  .map(([texte, role, duJour = ''], i) => `<span class="${role ? `titre__${role} ` : ''}${classesALaCoupe(texte, role)}${i === lignes.length - 1 && DESCEND.test(texte) ? ' titre__descend' : ''}">${duJour ? `<span data-nosnippet>${e(duJour)}</span>` : ''}${e(texte.slice(duJour.length))}</span>`).join(' ')}</h1></div>`;

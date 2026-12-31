// Le budget de vitesse : une page échoue si elle s’alourdit sur un téléphone. Des mesures exactes, qui ne dépendent pas
// de la charge de la machine (Lighthouse, lui, varie de 77 à 99 sur la même page quand la machine est occupée : voir
// npm run lighthouse:budget). Chaque page est ouverte comme Lighthouse l’ouvre sur mobile (412 × 823, ×1,75, tactile),
// jusqu’à ce que le réseau se taise ; on compte ce que le navigateur a vraiment chargé :
// - le poids transféré : celui de GitHub Pages, qui compresse le texte (HTML, CSS, JS, SVG) en gzip ; la police et les
//   images passent telles quelles ;
// - le nombre de requêtes, et le poids (non compressé) du JavaScript, du CSS et des images ;
// - une seule police : le cœur de Bricolage Grotesque, préchargé (ses deux autres fichiers, les signes rares et le
//   latin étendu, ne viennent que pour un caractère que ces pages n’écrivent pas) ;
// - rien d’un autre site pendant le chargement, et aucun script qui bloque l’affichage (chaque script de fichier est
//   defer ou async).
// Deux fois : la mesure d’audience arrêtée (le code de marque.json vide), puis active (un code d’essai). Active, chaque
// page charge en plus /mesure.js, et rien d’autre : son budget l’admet (AVEC_LA_MESURE), quelle que soit marque.json.
// Chaque page est servie par un site d’exemple (tests/outils/site-genere.mjs : une copie des pages du dépôt, réécrites
// avec la mesure comme l’Action le ferait, et le scénario inventé construit par-dessus).
// Les seuils sont un peu au-dessus des mesures du 19 octobre 2026 (en Ko, juste au-dessus de PAGES). Une page qui
// grossit exprès (une nouvelle section, une image) relève son seuil ici, dans le même commit, en le disant.
import { chromium, test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { CHROMIUM, racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple } from './outils/site-genere.mjs';

const KO = 1024;
const SEMAINE_PLEINE = path.join(racine, 'tests', 'donnees', 'semaine-pleine.json');
// Une vraie semaine pour les pages générées (tests/donnees/semaine-reelle.json) : les 261 matchs des listes publiques du
// lundi 21 décembre 2026, lus à 16 h 30 à Paris. Le scénario inventé n’a que quelques matchs ; en vrai, la page d’une
// compétition en liste des dizaines, et quatre pages passaient le seuil de 148 Ko en ligne ce jour-là (match 148,6,
// « Ce soir » 150,1, Ligue 1 155,3, /en/ 156,9 : l’audit technique du 21 décembre, T3).
const SEMAINE_REELLE = path.join(racine, 'tests', 'donnees', 'semaine-reelle.json');
const MAINTENANT_REEL = Date.parse('2026-12-21T15:30:00Z');
// genere : la page vient du scénario inventé (tests/donnees/scenario.json), avec de vrais bars.
// Mesuré le 19 octobre 2026 (Ko) : accueil 6 requêtes, 162 transférés, JS 12, CSS 48, images 15 ; CGU 4, 142, 0, 48, 0 ;
// pour les bars 11, 234, 56, 72, 59 ; « Ce soir », match, ville et pages en anglais 6, 144 à 146, 2, 61, 0 ; bar 7,
// 144, 2, 61, 2 ; agenda/ 5, 143, 0, 61, 0 ; les affiches 6, 147, 0, 72 (affiche.css, 11 Ko), 0.
// La police (121 Ko) fait l’essentiel de chaque page.
// 26 octobre 2026 : le CSS des deux affiches passe de 86 à 87 Ko. styles.css gagne le mot du fondateur (À propos,
// Presse) ; avec « Pour les bars » dans l’en-tête et l’accueil revu, elles arrivent à 86,8 Ko, compté 87.
// 29 octobre 2026 : styles.css gagne le jour (l’accueil en clair) et les matchs de la semaine de l’accueil : de 50,8 à
// 61,4 Ko (2,6 Ko de plus, compressés) : chaque seuil de CSS monte de 11 Ko (celui de l’accueil et des pages fixes, au
// plus juste, de 58 à 62), et le JS de l’accueil de 16 à 17 Ko (main.js remet les dates de la semaine lue un autre jour).
// 29 octobre 2026, après relecture : styles.css gagne le contour du focus du jour, la semaine sans :has(), le point des
// jours qui ont des bars et les longs jours (de 61,4 à 63,7 Ko) : le CSS de l’accueil et des pages fixes monte de 62 à
// 65 Ko ; main.js retire la semaine toute passée (de 17,1 à 17,8 Ko) : le JS de l’accueil, de 17 à 18 Ko.
// 30 octobre 2026 : « Pour les bars » passe au jour. pour-les-bars.css va de 24,3 à 28,6 Ko, styles.css est à 64,4 Ko
// (l’accueil au jour, et l’étiquette des écrans et la page courante de l’en-tête du jour) ; aucun seuil ne bouge.
// Mesuré ce jour-là (Ko) : accueil 6 requêtes, 177 transférés, JS 17,8, CSS 64,4, images 19 ; CGU 4, 147, 0, 64,4, 0 ;
// pour les bars 7, 185, 64, 92,9 (styles.css et pour-les-bars.css), 0 (ses captures se chargent au défilement) ;
// « Ce soir » 6, 150, 2, 80,9, 0 ; l’affiche de la semaine 6, 154, 0, 97,2, 0.
// 30 octobre 2026, après la relecture : le seuil de « Pour les bars » serre au plus juste. Mesuré (Ko) : 7 requêtes,
// 186 transférés, JS 65,3 (pour-les-bars.js 59,9, l’amorce 5,4), CSS 94,1 (styles.css 65,5, pour-les-bars.css 28,7),
// images 0 (ses captures se chargent au défilement) : seuils 8, 190, 67, 96, 4 (de 13, 260, 68, 97, 72).
// 30 octobre 2026 : la police allégée (105 Ko au lieu de 121 : le crénage et les chiffres tabulaires seulement, les
// signes rares à part). Chaque seuil de transfert baisse de 15 Ko ; mesuré : accueil 157, CGU 128, le guide 127, pour
// les bars 165, les pages générées 130 à 133, les affiches 135. Le CSS gagne 3,8 Ko (les @font-face et la police de
// secours) : ses seuils restent.
// 30 octobre 2026, après relecture : la police de secours ne dessine plus que les caractères des trois fichiers (8 fois
// la même unicode-range, 365 octets ; 0,2 Ko compressé) : styles.css passe de 55,8 à 57,7 Ko. Les seuils de CSS montent
// d’autant : l’accueil et les pages fixes de 58 à 59 Ko, les pages générées de 72 à 75, les affiches de 87 à 91.
// 30 octobre 2026, la police allégée et l’accueil au jour ensemble : les seuils de la police (ci-dessus), plus ce que
// l’accueil ajoute vraiment. styles.css : 57,8 Ko de la police, plus 14,3 Ko de l’accueil (le jour, les matchs de la
// semaine) : 72,1 Ko. Mesuré (Ko de CSS) : l’accueil et les pages fixes 72,1, les pages générées 88,7 (avec regarder.css),
// les affiches 105,0 (et affiche.css), pour les bars 96,5 (et pour-les-bars.css). Chaque seuil de CSS monte de 14 Ko :
// l’accueil et les pages fixes de 59 à 73, les pages générées de 75 à 89, les affiches de 91 à 105, pour les bars de 86
// à 100. main.js : 18,3 Ko (16,2 avant l’accueil), le JS de l’accueil de 16 à 18 Ko. Le transfert de l’accueil garde
// les 5 Ko du bloc de la semaine (165 à 170), celui des pages fixes les 3 Ko de leur CSS (140 à 143).
// 30 octobre 2026, la police allégée et « Pour les bars » au jour ensemble : le seuil de la page serre au plus juste.
// Mesuré (Ko) : 7 requêtes, 172 transférés, JS 65,7 (pour-les-bars.js 60,3, l’amorce 5,4), CSS 101,3 (styles.css 72,5,
// pour-les-bars.css 28,7), images 0 (ses captures se chargent au défilement) : seuils 8, 176, 67, 103, 4.
// styles.css garde aussi les trois règles du jour de « Pour les bars » (l’étiquette des écrans, la page courante de
// l’en-tête) : 72,5 Ko ; le CSS des affiches mesure 105,4 Ko (105,6 avant leur commentaire raccourci) : leur seuil
// passe de 105 à 106.
// 30 octobre 2026, les insignes des clubs (ceux de l’appli, generateur/insigne.mjs) : styles.css et regarder.css gagnent
// leurs règles (0,7 Ko ; avec les règles de « Pour les bars », 89,8 Ko pour les pages générées, 106,2 avec affiche.css) :
// le CSS des pages générées monte de 89 à 90 Ko, celui des affiches reste à 106. Le HTML gagne les dessins : mesuré, chaque page
// générée du scénario de 2,4 à 5,9 Ko compressés (une paire de 30 px par ligne de match, deux insignes de 58 px en
// tête d’un match) ; transférés, de 137 à 145 Ko, sous leurs seuils. L’accueil du scénario : 4,7 Ko de plus (6 cartes).
// L’accueil d’une semaine pleine est mesuré à part, le scénario n’en ayant que 6 cartes : avec la copie enregistrée des
// listes publiques (20 cartes sur ses sept jours, 40 insignes, et non 25), 164 Ko transférés sans les insignes, 182 avec
// (les insignes de l’appli ajoutent environ 18 à 21 Ko compressés, surtout les tracés de leurs lettres) ; seuil 185.
// Lighthouse au téléphone reste à 99-100 sur l’accueil réel.
// 30 octobre 2026, les insignes à l’impression : les affiches gagnent leurs insignes imprimés et la paire du
// prochain match d’un bar (affiche.css de 16 915 à 17 474 octets, ses commentaires raccourcis) : leur CSS mesure
// 107,22 Ko (109 797 octets), seuil de 106 à 107. Les pages générées mesurent 90,36 Ko (92 524 octets), l’accueil et les
// pages fixes 73,20 Ko (74 954 octets) : leurs seuils restent.
// 30 octobre 2026, après relecture des insignes : la semaine pleine est celle de l’accueil réel de ce jour
// (tests/donnees/semaine-pleine.json : 25 matchs, 50 insignes, relus dans l’état enregistré du site). Mesurée : 186,09 Ko
// transférés (190 559 octets ; 186,00 avant les corrections) : seuil 187.
// 30 octobre 2026, la navigation « les matchs d’abord » (le menu, son bandeau du bas, le pied de page rangé) à la place
// de l’ancien menu et de l’ancien pied : styles.css passe de 72,2 à 79,9 Ko (1,9 Ko de plus, compressés). Les seuils de
// CSS montent d’autant : l’accueil et les pages fixes de 73 à 80 Ko, les pages générées de 89 à 97, les affiches de 105
// à 113, « Pour les bars » de 100 à 104. Toujours aucun script sur les pages fixes.
// 30 octobre 2026, la même navigation après sa relecture : rien de fixe au premier écran (le rang sous le logo, qui ne
// devient le bandeau du bas qu’une fois sorti de l’écran), l’en-tête serré au téléphone, les retours des formulaires
// au-dessus du bandeau, et le bloc qui met encore en forme l’ancien en-tête et l’ancien pied des pages des matchs déjà
// publiées (2,3 Ko, à retirer quand l’Action les aura réécrites). styles.css passe de 79,9 à 85,1 Ko (de 72,2 avant la
// navigation ; compressé, de 17,6 à 21,0 Ko en tout). Les seuils de CSS : l’accueil et les pages fixes de 80 à 86 Ko,
// les pages générées de 97 à 103, les affiches de 113 à 119, « Pour les bars » de 104 à 111. main.js : 18,8 Ko (le
// retour de la liste d’attente amené à l’écran) : le JS de l’accueil de 18 à 19 Ko.
// 31 octobre 2026, main (les insignes de l’appli, « Pour les bars » au jour) fusionné dans la navigation : les clubs du
// pied de page passent aux insignes de l’appli (8 dessins de 24 px, 13,5 Ko bruts, 3,7 Ko compressés, sur chaque page).
// Mesuré (Ko) : l’accueil 6 requêtes, 173,8 transférés, JS 18,8, CSS 86,1, images 19,2 ; sa semaine pleine 191,9
// transférés ; la CGU 4, 139,1, CSS 86,1 ; le guide 137,4 ; « Pour les bars » 7, 178,9, JS 65,9, CSS 114,8 (styles.css
// 88,2 et pour-les-bars.css 29,4), images 0 ; les pages générées 143,4 à 147,4 transférés (le match en anglais), la
// ville 146,0, CSS 103,2 ; les affiches 149,1 et 150,1, CSS 120,0. Seuils : l’accueil 175, sa semaine pleine 193, JS
// 19, CSS 87 ; les pages fixes CSS 87 ; « Pour les bars » 180 transférés, CSS 116 ; les pages générées 148 transférés
// (la ville 150), CSS 104 ; les affiches 151 transférés, CSS 121.
// 30 octobre 2026, À propos et Presse et partenariats au jour, chacune avec sa feuille, chargée seulement par elle
// (a-propos.css 11,0 Ko, presse.css 13,7 Ko), comme « Pour les bars » : elles ont leur propre budget, un peu au-dessus
// de leur mesure avec la police allégée (Ko) : À propos 5 requêtes, 135 transférés, CSS 81, aucune image au premier
// écran ; Presse 8, 142, CSS 84, images 22 (l’icône et les trois logos en SVG). styles.css perd les règles de
// l’ancienne page Presse (de 72,5 à 69,8 Ko) : aucun autre seuil ne bouge.
// 30 octobre 2026, après relecture d’À propos et Presse : main.js ouvre le texte du film quand on arrive par
// /#film-texte (le lien de la page Presse) : de 18,3 à 18,7 Ko, le JS de l’accueil de 18 à 19 Ko.
// Le même jour, À propos change d’ordre : les écrans de l’appli viennent juste après « Pourquoi », à
// moins de 1 250 px du premier écran, où Chromium charge déjà les images paresseuses. Chaque écran se demande à la
// largeur de son cadre au téléphone (152 px : le WebP de 300 px, 10 à 16 Ko). Mesuré (Ko) : 7 requêtes, 165
// transférés, CSS 81, images 31 (deux écrans) ; seuils 8, 176, 0, 82, 42 (les trois écrans).
// Presse, plus courte au téléphone (les cartes du logo par deux) : ses deux premiers écrans de l’appli arrivent aussi
// dans ces 1 250 px, en 600 px (leur colonne en demande 301 à 412 px × 1,75 : le WebP de 300 px serait agrandi).
// Mesuré (Ko) : 10 requêtes, 213 transférés, CSS 85, images 92 (le logo, l’icône et deux écrans) ; seuils 11, 218,
// 0, 86, 96 (de 9, 147, 0, 85, 26).
// Après la relecture finale : a-propos.css gagne ses requêtes de conteneur (les colonnes suivent la taille du texte),
// l’étiquette des écrans seuls sur leur ligne et ses couleurs forcées : de 11,7 à 12,8 Ko. CSS d’À propos mesuré 83 Ko :
// seuil de 82 à 84. Presse reste sous le sien (85,6 Ko pour 86).
// 1er novembre 2026, dernière vérification d’À propos et Presse : presse.css gagne la largeur du chapô (rien ne bouge
// quand la police arrive). Le CSS de Presse mesurait 86,48 Ko (arrondi à 86, à 20 octets du seuil), 86,59 avec elle :
// seuil de 86 à 87. Puis la rangée des deux boutons de l’ouverture (une grille, une requête de conteneur) : 87,14 Ko.
// Le même jour, CSS d’À propos 84,20 Ko (à 310 octets du seuil). Puis la relecture d’À propos et Presse : les liens en
// ligne, la page large comme son texte, l’étiquette des écrans, les chiffres de la police, l’ouverture de Presse qui ne
// bouge plus quand la police arrive ; les commentaires des deux feuilles raccourcis pour tenir sans relever les seuils.
// Mesuré : CSS d’À propos 83,55 Ko (seuil 84), de Presse 86,97 Ko (seuil 87).
// Les deux ensemble : l’accueil et sa semaine pleine gardent les seuils des insignes, avec le JS de main.js à 19 Ko.
// 1er novembre 2026, la suite des insignes : affiche.css passe de 17 273 à 18 144 octets (à l’écran, les noms des clubs
// entiers, texte agrandi compris ; le grand prochain match d’un bar jamais plus petit que sa date ; imprimée plus
// étroite que l’A4, la paire au-dessus du nom). Le CSS des affiches mesure 108,07 Ko (110 668 octets ; 107,49 Ko avant
// ces corrections, à 9 octets de l’arrondi à 108) : seuil de 107 à 108.
// 1er novembre 2026, main (la suite des insignes, À propos et Presse au jour) fusionné dans la navigation, mesuré avec
// styles.css de la navigation (Ko) : À propos 7 requêtes, 172 transférés, CSS 98, images 30 ; Presse 10, 221, CSS
// 101, images 92 ; seuils d’À propos CSS 99, de Presse 226 transférés et CSS 102 (les autres restent). Les affiches
// tiennent leur seuil de 121.
// 11 novembre 2026, les pages générées au jour (<html class="jour">) : regarder.css (19 446 octets) et affiche.css
// (18 312) gagnent les valeurs du jour, les deux places du bloc « Partager » (rien ne bouge quand partage.js arrive),
// les cibles de 44 px, le bord des boutons seuls à 3:1 et en couleurs forcées, un arrondi fixe sur les pilules (texte
// agrandi) ; styles.css (87 127) la marge des pilules qui grandit avec leur texte. Mesuré : les pages générées 104,08 Ko
// (106 573 octets) : seuil 104 inchangé ; les affiches 121,96 Ko (124 885 octets) : leur seuil de CSS monte de 121 à
// 122. Les transférés tiennent leurs seuils, comme l’accueil (85,08 Ko de CSS) et les pages écrites à la main.
// 26 novembre 2026, l'accueil « La salle » (piste C) : plus de film, d'écrans en WebP, de téléphone de démo ni de grands insignes ;
// une salle dessinée en SVG (une trentaine de gens en <use>), un script de plus (salle.js, 2,7 Ko ; main.js n'a plus que la liste
// d'attente, 5,6 Ko), une feuille de style de moins (accueil.css de 28 à 12 Ko). Mesuré (Ko) : 7 requêtes, 138 transférés, JS 9, CSS 61,
// images 0 (avant : 6, 173,8, 18,8, 86,1, 19,2) ; sa semaine pleine (dix matchs un samedi, six en liste, sept piles) 146 transférés
// (avant : 191,9). Seuils : 7, 140, 9, 62, 0 et, pour la semaine pleine, 148.
// 27 novembre 2026, les corrections des deux relectures de « La salle » : salle.js de 3,9 à 5,2 Ko (la salle qui ne colle
// plus au-delà du tiers du petit écran, le geste au bouton gauche seulement, le doigt qui défile sans « Trop tôt »),
// accueil.css de 12,8 à 14,1 Ko (la marge du focus sous la salle collée, ta place cerclée d'ambre, l'aide sans script).
// Mesuré (Ko) : 7 requêtes, 139 transférés, JS 10,7, CSS 62,8. Seuils du JS de 9 à 11, du CSS de 62 à 63 ; le transfert
// reste à 140 (148 pour la semaine pleine). Le plafond du site (16 Ko de JS pour l'accueil) tient.
// 27 novembre 2026, un seul héros au premier écran (la salle du soir, sa pose en haut de page, « ta place », le bouton
// dans le champ, la veilleuse du comptoir) : accueil.css de 14,5 à 19,0 Ko, index.html de 86,7 à 87,8 Ko (le dessin ; Ko de 1 024 octets).
// Mesuré (Ko) : 7 requêtes, 141 transférés (149 la semaine pleine), JS 10,7, CSS 67,7. Seuils du CSS de 63 à 68, du
// transfert de 140 à 142 (148 à 150) ; JS inchangé. Servi compressé comme GitHub Pages : 150 Ko (main : 176).
// 10 décembre 2026, le jour des stores (un lien par store, un seul en ambre selon le téléphone, inutilisés tant que
// l’appli est en test) : styles.css de 50 901 à 51 568 octets ; le CSS de l’accueil de 68,20 à 68,85 Ko. Seuil du CSS de
// 68 à 69 ; le reste inchangé. Le plafond du site (180 Ko au premier chargement de l’accueil) tient.
// 15 décembre 2026, le passage d’une page à l’autre (le cadre commun : @view-transition, le logo qui reste) : styles.css de
// 51 568 à 52 393 octets ; le CSS de l’accueil de 68,85 à 69,66 Ko. Seuil du CSS de l’accueil de 69 à 70 ; les autres pages
// tiennent leurs seuils.
// 16 décembre 2026, l’accueil « La feuille de match » (D1) : la feuille de match commune
// (feuille.css 16,0 Ko, feuille.js 1,6 Ko, aussi pour « Pour les bars » et « Presse »), accueil.css de 18,9 à 10,6 Ko,
// accueil.js 6,5 Ko à la place de salle.js 5,4 Ko ; index.html de 92,3 à 82,2 Ko. Mesuré (Ko) : 9 requêtes (deux fichiers
// de plus), 145 transférés (152 la semaine pleine), JS 13,7, CSS 77,4. Seuils : 9 requêtes (10 avec la mesure), 147 (154)
// transférés, JS 14 (21 avec la mesure), CSS 78. Les plafonds du site tiennent : 180 Ko au premier chargement, 16 Ko de JS.
// 16 décembre 2026 (D1, phase 3) : styles.css gagne le cadre à 200 % (le bloc --gros : quatre cases sur un rang), 2,7 Ko ;
// l’accueil mesure 80 Ko de CSS (146 transférés, JS 14) : le seuil de CSS de l’accueil passe de 78 à 81 Ko. Les plafonds du
// site tiennent : 180 Ko au premier chargement, 16 Ko de JS.
// 16 décembre 2026, « Pour les bars » et « Presse » dans la feuille de match (D3) : les deux pages chargent feuille.css (16 Ko) et
// feuille.js (1,7 Ko), comme l’accueil. « Pour les bars » : 9 requêtes (8 avant ; mesuré 9, 172 Ko transférés, JS 67, CSS 103, 0 image),
// car le tableau de la soirée est au premier écran à l’ordinateur ; le script du curseur de l’heure part (de quoi tenir sous 67 Ko
// de JS avec feuille.js). Presse : JS 2 Ko pour le seul bandeau (0 avant ; mesuré 11 requêtes, 181 Ko, CSS 88, images 55).
// 17 décembre 2026, l’accueil de nuit : le premier chargement, jusqu’à
// l’événement « load », mesure 7 requêtes, 167 Ko transférés (173 la semaine pleine), JS 15, CSS 73, l’image fixe 24 ;
// sous les plafonds du site, 180 Ko et 16 Ko de JS. La scène 3D (accueil-scene.js, 57 Ko, 21 Ko compressés, pour 60 au plus) et l’écran de démonstration
// (32 Ko) ne partent qu’après : ils ont leur budget à eux (« apres »), et la page s’affiche entière sans eux.
// 21 décembre 2026, le récit de la soirée (B2) : la scène 3D quitte l’accueil. Après « load » et le premier affichage ne
// partent que la feuille et le script du récit (accueil-soiree.css et .js, 2 requêtes, 3 Ko de script compressé) ; les écrans
// de l’appli et les films attendent d’être près de l’écran. « Oui » du propriétaire le même soir (question 2 du verdict) : les
// images d’après le chargement passent de 33 à 85 Kio, pour les affiches des deux films (sous 30 Ko chacune) et rien d’autre,
// et les requêtes de 3 à 4 (la feuille, le script, les deux affiches). Le script compte sous « scene », au même plafond.
// 22 décembre 2026, « Carton, sous la lampe » : le premier écran devient l’affiche de l’image de partage. Deux photos partagées
// avec les autres pages (la table 4,0 Ko, le carton 7,6 Ko), demandées dès la tête : de 7 à 9 requêtes ; les images tiennent leurs
// 25 Ko et le tout ses 170 (177). La scène, sa lampe et la chute du sous-bock : le CSS de l’accueil de 74 à 78 Ko.
// Le même jour, la semaine en affiches sous le premier écran (vote du jury) : la feuille des affiches (deux-encres.css, 5,3 Ko,
// 1,9 compressés), leur encre (encre.webp, 1,9 Ko) et six dessins (1,6 Ko compressés) : de 9 à 11 requêtes, le CSS de 78 à
// 87 Ko. Mesuré : 167 Ko transférés pour 170 (149 avant l’affiche et la semaine).
// 22 décembre 2026, « Pour les bars » et sa jumelle en carton (« Carton, sous la lampe ») : la devanture au premier écran, le grain du
// papier, le sous-bock du pied, puis la salle et le comptoir, que Chrome demande d’avance : 14 requêtes (9 avant), 223 Ko transférés
// (180 au plus avant), images 52 Ko (4 au plus avant), JS 68 (la page revient à sa place après un rechargement). Le CSS, lui, descend de
// 116 à 110 au plus : feuille.css n’est plus chargée, pour-les-bars.css passe de 41,9 à 27 Ko. Le plafond du propriétaire tient : 260 Ko.
// La même nuit, après deux jurés : l’affiche gratuite en vignette sous le bouton (3 Ko) et la vraie table sous le kit (5 Ko au téléphone)
// arrivent, le sous-bock du pied (7,6 Ko) attend le défilement : 15 requêtes, le transfert et les images ne montent pas (50 au plus). La
// salle à trois tailles (40, 80, 120 places) prend la même photo, sans rien demander de plus : CSS 112 au plus.
// 22 décembre 2026, nuit, l’accueil sur son comptoir (B3, après trois jurés) : la table nette de toute la maison (table.avif, de 4 à
// 22,4 Ko), le papier de la feuille du bas (grain.svg, 0,4 Ko), et le bulletin imprimé, l’affiche du premier écran, dans
// accueil-nuit.css ; en échange, le plan pointillé du récit et les insignes cachés de la semaine quittent index.html (de 83,4 à
// 59 Ko). Calculé, une semaine de 13 matchs : 11 requêtes, 179,6 Ko transférés, JS 11,6, CSS 94,3, images 32,3. Le transfert monte de 170
// (177 pour la semaine pleine) au plafond du site, 180 ; le CSS de 87 à 95 ; les images de 25 à 33. Rien de plus n’entre sans que
// quelque chose sorte. Paris en carton (ville.avif, 11,6 Ko) ne vient que si la page défile.
// La même nuit, après le verdict du jury : la table à 16,2 Ko, l’horloge et un film en moins, « Ton club » en plus (les huit disques du
// pied redits mot pour mot : 14 Ko de texte, 0,5 Ko une fois compressés) : 171,8 Ko avant « load », JS 12,4. L’intérieur du bar de 21:00
// (deux cadrages, un seul demandé) ne vient qu’à l’approche de 20:37. Mesuré, la semaine pleine : 176 Ko, CSS 86, images 28 ; les seuils
// descendent de 95 à 90 et de 33 à 30. Requêtes : 11, ou 12 quand l’icône de l’onglet part avant « load » (selon la machine).
const PAGES = [
  { nom: 'accueil', chemin: '/', budget: { requetes: 12, transfere: 180, js: 16, css: 90, images: 30 }, apres: { requetes: 4, scene: 60, images: 85 } },
  { nom: 'accueil, une semaine pleine (25 matchs)', chemin: '/', semainePleine: true, budget: { requetes: 12, transfere: 180, js: 16, css: 90, images: 30 }, apres: { requetes: 4, scene: 60, images: 85 } },
  // 21 décembre 2026 : le pied porte la photo du sous-bock (img/carton/carton.avif, 7,6 Ko), sur chaque page ; le CSS de cette page rend 27 Ko.
  { nom: 'page fixe (CGU)', chemin: '/cgu.html', budget: { requetes: 6, transfere: 143, js: 0, css: 60, images: 8 } },
  // 21 décembre 2026, « Carton, sous la lampe » : les quatre petites pages ont leur objet (une photo de 8 à 9 Ko), la table (en petit au
  // téléphone : table-tel.avif, 8,6 Ko au lieu de 16,2) et deux feuilles de plus (carton.css, documents.css). Mesuré : 9 requêtes, 155 à
  // 157 Ko, CSS 99, images 17 à 18.
  { nom: 'le guide (trouver un bar)', chemin: '/trouver-un-bar-qui-diffuse-le-match.html', budget: { requetes: 9, transfere: 159, js: 0, css: 100, images: 19 } },
  { nom: 'testeurs Android', chemin: '/testeurs-android.html', budget: { requetes: 9, transfere: 159, js: 0, css: 100, images: 19 } },
  { nom: '« Comment on choisit les bars »', chemin: '/comment-on-choisit-les-bars.html', budget: { requetes: 9, transfere: 159, js: 0, css: 100, images: 19 } },
  { nom: 'capitaines', chemin: '/capitaines.html', budget: { requetes: 9, transfere: 159, js: 0, css: 100, images: 19 } },
  // 22 décembre 2026, « Pousse la porte » (deuxième passage) : la page gagne la porte d’un bar en carton, rendue en 3D (quatre images, 47 Ko en
  // tout ; sans elles, la page pèse moins qu’avant), et carton.css, la feuille commune des pages de carton (19 Ko, 5 compressés). L’image du
  // premier écran fait 12 Ko ; les trois autres (la façade ouverte, la porte qui s’ouvre, la salle) partent après elle (fetchpriority="low").
  // Mesuré (Ko) : 11 requêtes, 188 transférés, CSS 98, images 47. Seuils : 11, 190, 99, 48 ; le plafond du site au premier chargement, 200, tient.
  // 23 décembre 2026, après le premier jury : trois portes nommées, le mot du fondateur en deux tailles, un écran court qui garde le bar grand
  // (a-propos.css, 21,5 Ko), et carton.css (19,7 Ko) : CSS 100 ; le seuil du CSS passe de 99 à 101. Le reste ne bouge pas.
  { nom: 'À propos', chemin: '/a-propos.html', budget: { requetes: 11, transfere: 190, js: 0, css: 101, images: 48 } },
  // 21 décembre 2026, Presse passe sur la table, sous la lampe : la photo du kit (39 Ko), puis les petites photos du fond (le bois, le
  // sous-bock, les deux cartes : 22 Ko) à la place de feuille.css, de feuille.js et des écrans qui arrivaient trop tôt. Mesuré : 13
  // requêtes, 206 Ko transférés (226 permis avant), JS 2,3 (« Copier », le film dans sa carte), CSS 104 (carton.css, commune), images 61
  // (96 permises avant).
  // Le même soir : un second film dans la page (son affiche et sa vidéo arrivent plus tard, rien ne pèse sur la première ouverture) et le
  // titre qui s’efface sous la feuille, sans que presse.css grossisse (27,0 Ko). Les feuilles communes ont pris 3,2 Ko (les menus en
  // anglais, les pages de ville) : CSS mesuré 107,7, le seuil passe de 106 à 109, comme la boutique. Les autres seuils restent.
  { nom: 'Presse et partenariats', chemin: '/presse.html', budget: { requetes: 13, transfere: 208, js: 3, css: 109, images: 63 } },
  // 21 décembre 2026, la boutique et l’adresse inconnue passent sous la lampe (carton.css, la table, le sous-bock ; les six pièces en carton
  // découpé sont des dessins de la page, sans une image de plus) : elles prennent leur ligne ici, au plus juste de la mesure : la boutique
  // 163 Ko transférés, CSS 108 ; l’adresse inconnue 166, CSS 98, et JS 48 (tablee.js et demande.js, pour les liens /t/ et /d/ qu’elle sert).
  // 22 décembre 2026, la boutique : 10 demandes, les fibres du carton comptées une fois (un dessin et la feuille de style s’en servent tous
  // les deux : voir « mesurer »).
  { nom: 'la boutique', chemin: '/boutique.html', budget: { requetes: 10, transfere: 164, js: 29, css: 109, images: 10 } },
  // 28 décembre 2026, garder sa place sans compte : tablee.js sait aller chercher les fichiers d’une place quand le serveur le permet, et
  // redire le code d’une place gardée s’ils manquent (4,3 Ko, 1,5 compressé) ; ces fichiers, eux, ne sont jamais demandés ici. JS 48 → 53.
  { nom: 'une adresse inconnue (404.html)', chemin: '/une-adresse-qui-n-existe-pas', budget: { requetes: 12, transfere: 169, js: 53, css: 99, images: 12 } },
  { nom: 'pour les bars', chemin: '/pour-les-bars.html', budget: { requetes: 15, transfere: 227, js: 68, css: 112, images: 50 } },
  { nom: 'pour les bars, en anglais', chemin: '/en/for-bars/', budget: { requetes: 15, transfere: 227, js: 68, css: 112, images: 50 } },
  // 21 décembre 2026, le temps qui reste avant le coup d’envoi (decompte.js, 0,9 Ko, une requête) : sur ces deux pages du scénario, qui
  // chargent déjà partage.js, plan.css et plan.js ou places.js, la requête de plus fait 9 (mesuré 9) ; un club et un arrondissement restent à 7.
  // Les lignes « une vraie semaine » gardent leurs seuils (mesuré : match 8 requêtes, 143 Ko ; « Ce soir » 8, 146 ; club 7, 142 ; arrondissement 7, 144).
  // 21 décembre 2026, deuxième passage : « Ce soir » et la semaine sont mises en scène sur la table (les affiches du soir, leurs
  // autocollants et leur sous-bock ; sept piles et la petite affiche d’un grand jour) : la photo du bois et celle du carton, partagées avec
  // toutes les pages mises en scène, carton.css, programme.css, piles.css et soir.css ou semaine.css. Mesuré, ce soir 146 → 160, la
  // semaine 166 → 164 ; aucun script sur la semaine.
  { nom: '« Ce soir »', chemin: '/ce-soir/', genere: true, budget: { requetes: 15, transfere: 162, js: 4, css: 117, images: 12 } },
  // 21 décembre 2026, la page d’un match mise en scène (« Carton, sous la lampe ») : son affiche à deux encres sur la table, le sous-bock du
  // temps qui reste, la feuille. Quatre feuilles de plus (carton.css, programme.css, deux-encres.css, match.css : 14 Ko compressés) à la place de
  // regarder.css et de plan.css, l’encre des affiches (2 Ko), le bois à la taille du téléphone (5 Ko), le sous-bock du pied (5 Ko). Un match sans
  // bar publié tient sous le plafond des pages générées, 160 ; quand des bars l’annoncent, la ville en carton (12 Ko) vient avec leur liste.
  { nom: 'page de match', chemin: '/matchs/psg-ol-2026-10-25/', genere: true, budget: { requetes: 16, transfere: 174, js: 6, css: 111, images: 26 } },
  // 22 décembre 2026, les clubs, les compétitions et l’agenda mis en scène (« Carton, sous la lampe ») : mesuré, un club 139 → 182,
  // la Ligue 1 140 → 184, la Premier League 143 → 186, la Ligue des champions 174 → 213, l’agenda 139 → 179. Ce que toute page mise en
  // scène charge avant son premier mot pèse déjà 157 Ko : la police (104,5), la photo du comptoir (22,4) et celle du sous-bock (7,6),
  // les styles communs (22). Ce qui est à ces pages : club.css et l’affiche (8 Ko), leur texte et leurs disques (13 à 18). Le même soir, la
  // table et le sous-bock du pied à la taille du téléphone (20 Ko de moins) : ces neuf lignes descendent avec eux, le mur d’affiches d’une
  // compétition compris (un club 161, la Ligue 1 159, la Premier League 161, l’agenda 158) ; la Ligue des champions (161) ne demande plus
  // le latin étendu : « Slovan Bratislava » s’y écrit sans son « ŠK ».
  // 29 décembre 2026, une compétition répond en mots au premier écran (la journée, une ligne par match) : 1,4 Ko de texte de plus, et ses règles.
  // Rien n’est relevé : club.css (31,9 Ko, chargée par un club, une compétition et l’agenda, chacun n’en utilisant qu’une partie) devient
  // suivre.css (ce qu’ils ont en commun), club.css et competition.css ; styles.css perd 3,7 Ko de règles de l’ancien accueil, qu’aucune page
  // n’appelait plus ; le grain du papier est dans programme.css (une demande de moins sur chaque page générée). Mesuré, avant → après (Ko) :
  // la Premier League 165,8 → 165,7, la Ligue des champions 166,0 → 166,3, un club 161,1 → 158,6, l’agenda 158,4 → 153,2 ; le CSS d’une
  // compétition 116,2 → 110,0, d’un club 116,2 → 102,8, de l’agenda 119,1 → 97,8. Les seuils descendent avec eux.
  { nom: 'page d’un club', chemin: '/matchs/club/psg/', genere: true, budget: { requetes: 13, transfere: 163, js: 4, css: 104, images: 14 } },
  { nom: 'page d’une compétition', chemin: '/matchs/competition/ligue-1/', genere: true, budget: { requetes: 13, transfere: 166, js: 4, css: 111, images: 14 } },
  { nom: 'page d’un club hors de la liste', chemin: '/matchs/club/le-havre/', genere: true, budget: { requetes: 13, transfere: 163, js: 4, css: 104, images: 14 } },
  // 21 décembre 2026, deuxième passage : Paris est une ville en carton qu’on touche (sa photo, 11,6 Ko ; le zinc, 1,2), un arrondissement tient
  // sa pièce dans la main (le plateau, 8,3 Ko) ; carton.css, programme.css, ville.css, puis paris.css ou arrondissement.css. Mesuré (Ko) : Paris
  // 11 requêtes, 159,6 transférés, CSS 104,3, images 13,0 ; le 11e 12 requêtes, 157,6, CSS 105, images 15,0 ; une vraie semaine 11, 154,2. Une
  // requête de plus pour l’icône du site (favicon.svg, 0,5 Ko) : Chrome la demande après « load », selon la machine (GitHub la compte).
  { nom: 'page d’un arrondissement', chemin: '/regarder-le-match/paris/11e/', genere: true, budget: { requetes: 13, transfere: 159, js: 4, css: 106, images: 16 } },
  { nom: 'page de ville', chemin: '/regarder-le-match/paris/', genere: true, budget: { requetes: 12, transfere: 160, js: 4, css: 106, images: 14 } },
  // 21 décembre 2026, deuxième passage : la page d’un bar est mise en scène (la devanture en carton, 7 Ko en 800 px, son nom
  // sur l’enseigne, l’affiche du match dans la vitrine ; carton.css, programme.css, deux-encres.css, bar.css).
  { nom: 'page de bar', chemin: '/bar/le-zinc-des-amis-paris-11/', genere: true, budget: { requetes: 14, transfere: 160, js: 4, css: 110, images: 20 } },
  // 22 décembre 2026, les pages en anglais mises en scène comme leurs jumelles, au même poids : une vraie semaine, un match 160,7 en anglais
  // comme en français ; Paris 164,3 (160,9 en français, qui liste moins de jours) ; la Premier League 161,2 et la Ligue des champions 162,1, qui
  // prennent leur ligne ici (leur police : le cœur seul). Dans le scénario : Paris 160,6 ; un match avec des bars 171,6, car le plan éclairé
  // charge la photo de Paris (11,6 Ko). Ce que ces pages ont en propre : leur texte, 14 à 20 Ko.
  // 29 décembre 2026 : la Premier League et la Ligue des champions en anglais deviennent les vraies jumelles des pages en français (le programme
  // en mots, le mur d’affiches, le calendrier en plis) : leur budget est le même, 166. Mesuré : 160,4 → 165,8 et 161,6 → 166,1 ;
  // leur bloc « Partager » s’en va, avec son script : ce qui s’envoie est au premier écran.
  { nom: 'page en anglais (Paris)', chemin: '/en/', genere: true, budget: { requetes: 13, transfere: 163, js: 3, css: 109, images: 14 } },
  { nom: 'match en anglais', chemin: '/en/matches/psg-barca-2026-10-24/', genere: true, budget: { requetes: 15, transfere: 174, js: 5, css: 114, images: 25 } },
  { nom: '« Ton club dans ton agenda »', chemin: '/agenda/', genere: true, budget: { requetes: 11, transfere: 155, js: 1, css: 99, images: 14 } },
  // 21 décembre 2026, deuxième passage : les affiches sont posées sur la table (le bois, le carton du pied, carton.css,
  // programme.css, affiche-table.css) et portent leur bouton « Imprimer » (imprimer.js).
  { nom: 'affiche de la semaine', chemin: '/matchs/affiche/', genere: true, budget: { requetes: 12, transfere: 160, js: 4, css: 122, images: 12 } },
  { nom: 'affiche d’un bar', chemin: '/bar/le-zinc-des-amis-paris-11/affiche/', genere: true, budget: { requetes: 12, transfere: 160, js: 4, css: 122, images: 12 } },
  // 22 décembre 2026, la feuille à laisser au patron les rejoint sur la table et prend sa ligne ici, au plus juste de la mesure :
  // 11 requêtes, 149 Ko transférés, JS 0,4, CSS 115, images 4 (le bois et le grain du papier ; la page elle-même est du texte). Une
  // requête de plus pour l’icône du site, que Chrome demande après « load » selon la machine.
  { nom: 'feuille du patron', chemin: '/matchs/affiche/pour-le-patron/', genere: true, budget: { requetes: 12, transfere: 150, js: 1, css: 115, images: 5 } },
  // 30 décembre 2026, « Pour ton site » prend sa ligne en naissant : les feuilles de la table, le petit script de la page Presse (presse.js),
  // et du texte. Mesuré : 10 requêtes (11 avec l’icône du site), 148 Ko transférés, JS 3, CSS 114, images 4. Une vraie semaine : sans assez de
  // matchs connus, la page n’a pas de texte à donner.
  { nom: '« Pour ton site », une vraie semaine', chemin: '/matchs/pour-ton-site/', reelle: true, genere: true, budget: { requetes: 11, transfere: 149, js: 3, css: 115, images: 5 } },
  // La vraie semaine (SEMAINE_REELLE) : la page la plus lourde de chaque sorte. 21 décembre 2026, mesuré (Ko transférés,
  // mesure d’audience arrêtée), avant → après la police rangée (R-6) et les insignes répétés dessinés une fois (R-1) :
  // la semaine 178,4 → 166,0, « Ce soir » 150,1 → 149,2, un match 150,7 → 149,7, la Ligue des champions 186,4 → 173,3,
  // la Premier League 174,6 → 143,0, la Ligue 1 154,7 → 140,0, /en/ 156,4 → 144,9 ; un match en anglais (142,9 →
  // 142,0), un club (140,2 → 138,9), un arrondissement (140,9 → 139,7) et l’agenda (140,0 → 139,1). Quatre pages restent au-dessus du budget des pages générées (148) : leur
  // seuil est leur poids de ce jour, pour qu’elles ne grossissent plus. La semaine : ses insignes (un par club, rarement
  // répétés) ; « Ce soir » et un match : plan.css (les styles de la place gardée, qu’aucun script ne charge) ; la Ligue
  // des champions : le fichier du latin étendu (27 Ko), chargé pour le seul « Š » de « ŠK Slovan Bratislava ». Les
  // ramener à 148, ou relever ce budget, revient au maestro et au propriétaire. Le même jour, chaque match montré entre
  // dans les données structurées des clubs et des compétitions (T-9) : la Ligue des champions 173,6 (seuil 174), la
  // Premier League 143,3, la Ligue 1 140,2, un club 139,0. Le même soir (B2), le plan d’une page de match est éteint, sans le
  // script ni les styles de la démo : un match pèse 143 et « Ce soir » 146, ils reviennent au budget commun (148, contre 150
  // et 149). Restent au-dessus : la semaine et la Ligue des champions.
  { nom: 'la semaine, une vraie semaine', chemin: '/matchs/', reelle: true, genere: true, budget: { requetes: 13, transfere: 166, js: 4, css: 115, images: 12 } },
  { nom: '« Ce soir », une vraie semaine', chemin: '/ce-soir/', reelle: true, genere: true, budget: { requetes: 15, transfere: 162, js: 4, css: 117, images: 12 } },
  { nom: 'page de match, une vraie semaine', chemin: '/matchs/coventry-city-brentford-2026-12-30/', reelle: true, genere: true, budget: { requetes: 14, transfere: 160, js: 6, css: 111, images: 13 } },
  { nom: 'match en anglais, une vraie semaine', chemin: '/en/matches/coventry-city-brentford-2026-12-30/', reelle: true, genere: true, budget: { requetes: 14, transfere: 163, js: 4, css: 114, images: 13 } },
  { nom: 'Ligue des champions, une vraie semaine', chemin: '/matchs/competition/ligue-des-champions/', reelle: true, genere: true, budget: { requetes: 13, transfere: 166, js: 4, css: 111, images: 14 } },
  { nom: 'Premier League, une vraie semaine', chemin: '/matchs/competition/premier-league/', reelle: true, genere: true, budget: { requetes: 13, transfere: 166, js: 4, css: 111, images: 14 } },
  { nom: 'Ligue 1, une vraie semaine', chemin: '/matchs/competition/ligue-1/', reelle: true, genere: true, budget: { requetes: 13, transfere: 166, js: 4, css: 111, images: 14 } },
  { nom: 'page d’un club, une vraie semaine', chemin: '/matchs/club/arsenal/', reelle: true, genere: true, budget: { requetes: 13, transfere: 163, js: 4, css: 104, images: 14 } },
  { nom: 'page en anglais (Paris), une vraie semaine', chemin: '/en/', reelle: true, genere: true, budget: { requetes: 13, transfere: 166, js: 3, css: 109, images: 14 } },
  { nom: 'Premier League en anglais, une vraie semaine', chemin: '/en/premier-league/', reelle: true, genere: true, budget: { requetes: 13, transfere: 166, js: 4, css: 111, images: 14 } },
  { nom: 'Ligue des champions en anglais, une vraie semaine', chemin: '/en/champions-league/', reelle: true, genere: true, budget: { requetes: 13, transfere: 166, js: 4, css: 111, images: 14 } },
  { nom: 'page d’un arrondissement, une vraie semaine', chemin: '/regarder-le-match/paris/11e/', reelle: true, genere: true, budget: { requetes: 13, transfere: 159, js: 4, css: 106, images: 16 } },
  { nom: '« Ton club dans ton agenda », une vraie semaine', chemin: '/agenda/', reelle: true, genere: true, budget: { requetes: 11, transfere: 155, js: 1, css: 99, images: 14 } },
];
// /mesure.js : 6,7 Ko, 2,6 Ko compressé, une requête.
const AVEC_LA_MESURE = { requetes: 1, transfere: 3, js: 7 };
const MARQUE = JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8'));
const MESURES = [
  { nom: 'la mesure d’audience arrêtée', marque: { ...MARQUE, mesure: { ...MARQUE.mesure, code: '' } }, plus: {} },
  { nom: 'la mesure d’audience active', marque: { ...MARQUE, mesure: { ...MARQUE.mesure, outil: 'goatcounter', code: 'essai' } }, plus: AVEC_LA_MESURE },
];
// La seule police de ces pages : le cœur, celui que chaque page précharge.
const POLICES = ['/fonts/bricolage-grotesque.woff2'];
const TEXTE = /^(?:text\/|application\/(?:javascript|json|ld\+json|xml)|image\/svg\+xml)/;

const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => {
    const { port } = sonde.address();
    sonde.close(() => resoudre(port));
  });
});

// Ouvre la page comme Lighthouse sur mobile et rend ce qu’elle a chargé : { type, adresse, octets, transferes }.
const mesurer = async (browser, adresse) => {
  const contexte = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
  const onglet = await contexte.newPage();
  // Une image « paresseuse » part d’autant plus tôt que Chrome croit la connexion lente : à 1 250 px sous l’écran en 4G, à 2 500 en 3G, et à 3 000
  // tant qu’il ne la connaît pas, à la première page d’un navigateur qui démarre. La photo de la ville (12 Ko) d’une page de match comptait donc
  // une fois sur plusieurs. La 4G, dite avant d’ouvrir la page (1 ms : rien n’est ralenti), et ce sont toujours les mêmes images.
  const reseau = await contexte.newCDPSession(onglet);
  await reseau.send('Network.emulateNetworkConditions', { offline: false, latency: 1, downloadThroughput: -1, uploadThroughput: -1, connectionType: 'cellular4g' });
  const lectures = [];
  const ratees = [];
  // Ce qui part après l’événement « load » (la scène 3D de l’accueil) est rangé à part : son budget est le sien.
  // L’heure de départ de chaque demande est comparée à celle de l’événement, lue dans la page (l’ordre des événements de
  // Playwright ne le dit pas sûrement).
  let finDuChargement = Infinity;
  onglet.on('requestfinished', (requete) => lectures.push((async () => {
    const reponse = await requete.response();
    const corps = reponse ? await reponse.body().catch(() => Buffer.alloc(0)) : Buffer.alloc(0);
    const texte = TEXTE.test(reponse?.headers()['content-type'] ?? '');
    return { type: requete.resourceType(), adresse: requete.url(), octets: corps.length, transferes: texte ? gzipSync(corps).length : corps.length, depart: requete.timing().startTime };
  })()));
  onglet.on('requestfailed', (requete) => ratees.push(requete.url()));
  await onglet.goto(adresse, { waitUntil: 'load' });
  await onglet.waitForLoadState('networkidle');
  finDuChargement = await onglet.evaluate(() => performance.timeOrigin + performance.getEntriesByType('navigation')[0].loadEventStart);
  const scripts = await onglet.evaluate(() => [...document.querySelectorAll('script[src]')]
    .filter((s) => !s.defer && !s.async && s.type !== 'module').map((s) => s.getAttribute('src')));
  // Une adresse demandée deux fois ne se paie qu’une : GitHub Pages la laisse dix minutes dans le cache du navigateur (max-age=600), ce
  // serveur d’essai, jamais. Le Chrome de GitHub (141) redemande parfois la photo du sous-bock, que la scène et le pied montrent tous les
  // deux : le poids de l’adresse inconnue passait de 9 à 14 Ko d’images, un jour sur deux.
  const lues = (await Promise.all(lectures)).toSorted((x, y) => x.depart - y.depart);
  const ressources = lues.filter((r, i) => lues.findIndex((x) => x.adresse === r.adresse) === i).map(({ depart, ...r }) => ({ ...r, apres: depart >= finDuChargement }));
  await contexte.close();
  return { ressources, ratees, scriptsBloquants: scripts };
};

const somme = (ressources, type) => ressources.filter((r) => !type || r.type === type).reduce((total, r) => total + r.octets, 0);

const sites = [];
test.beforeAll(async () => {
  // Six sites à construire : plus que les 30 s d’un crochet ordinaire, sur une machine chargée (aucune mesure n’est encore prise).
  test.setTimeout(180_000);
  for (const { marque } of MESURES) {
    const dossier = mkdtempSync(path.join(tmpdir(), 'budget-vitesse-'));
    sites.push({ dossier });
    await construireLeSiteDExemple(dossier, { rendu: null, marque });
    sites.at(-1).serveur = await demarrerServeur(await portLibre(), -1, { dossier });
    // L’accueil d’une vraie semaine : les 25 matchs de la semaine du vendredi 30 octobre 2026 (tests/donnees/semaine-pleine.json),
    // lus le samedi 31 octobre à 8 h à Paris, le jour le plus chargé (dix matchs : la liste en montre six).
    const plein = mkdtempSync(path.join(tmpdir(), 'budget-vitesse-'));
    sites.at(-1).plein = { dossier: plein };
    await construireLeSiteDExemple(plein, { source: `scenario:${SEMAINE_PLEINE}`, maintenant: Date.parse('2026-10-31T07:00:00Z'), rendu: null, marque });
    sites.at(-1).plein.serveur = await demarrerServeur(await portLibre(), -1, { dossier: plein });
    // Les pages générées d’une vraie semaine (SEMAINE_REELLE).
    const reelle = mkdtempSync(path.join(tmpdir(), 'budget-vitesse-'));
    sites.at(-1).reelle = { dossier: reelle };
    await construireLeSiteDExemple(reelle, { source: `scenario:${SEMAINE_REELLE}`, maintenant: MAINTENANT_REEL, rendu: null, marque });
    sites.at(-1).reelle.serveur = await demarrerServeur(await portLibre(), -1, { dossier: reelle });
  }
});
// Un même processus de test peut repasser par ce fichier (tests en parallèle : un second lot de ses tests, après un autre
// fichier) : beforeAll repart alors d’une liste vide, sinon sites[rang] serait encore un serveur arrêté par afterAll
// (« net::ERR_CONNECTION_REFUSED », vu une fois sous charge).
test.afterAll(async () => {
  for (const { dossier, serveur, plein, reelle } of sites) {
    await serveur?.arreter();
    rmSync(dossier, { recursive: true, force: true });
    for (const autre of [plein, reelle].filter(Boolean)) {
      await autre.serveur?.arreter();
      rmSync(autre.dossier, { recursive: true, force: true });
    }
  }
  sites.length = 0;
});

test('la semaine pleine : l’accueil ne porte qu’un match en ligne, deux disques et six affiches au plus, quel que soit le nombre de matchs de la semaine ; huit clubs, ceux du pied', () => {
  const accueil = readFileSync(path.join(sites[0].plein.dossier, 'index.html'), 'utf8');
  const bloc = accueil.split('<!-- semaine:debut -->')[1].split('<!-- semaine:fin -->')[0];
  expect((bloc.match(/<a class="match"/g) ?? []).length).toBe(1);
  expect((bloc.match(/<a class="affiche"/g) ?? []).length).toBeLessThanOrEqual(6);
  // Un seul petit dessin par club du sous-bock (30 px, comme la liste de l’appli), jamais un grand : la page reste légère.
  const symboles = bloc.match(/<symbol id="[dp]-/g) ?? [];
  expect(symboles.filter((s) => s.includes('"d-'))).toHaveLength(0);
  expect(symboles.length).toBeLessThanOrEqual(2);
  // « Ton club » redit les huit disques du pied, mot pour mot (à leurs identifiants près) : son poids est celui d’une copie.
  const clubs = bloc.match(/<nav class="clubs"[\s\S]*?<\/nav>/)?.[0] ?? '';
  const disques = (html) => [...html.matchAll(/<svg class="insigne"[\s\S]*?<\/svg>/g)].map((m) => m[0].replace(/(id="|url\(#)(?:club|pied)-/g, '$1'));
  expect(disques(clubs)).toHaveLength(8);
  expect(disques(clubs)).toEqual(disques(accueil.match(/<ul class="pied__clubs">[\s\S]*?<\/ul>/)[0]));
  expect(bloc.length - clubs.length, 'octets du bloc').toBeLessThan(30_000);
  expect(gzipSync(accueil, { level: 9 }).length - gzipSync(accueil.replace(clubs, ''), { level: 9 }).length, 'octets de « Ton club », compressé').toBeLessThan(1024);
});

for (const [rang, { nom, marque, plus }] of MESURES.entries()) {
  for (const page of PAGES) {
    test(`${page.nom}, ${nom} : dans son budget sur un téléphone`, async ({ browser }) => {
      const origine = (page.semainePleine ? sites[rang].plein : page.reelle ? sites[rang].reelle : sites[rang]).serveur.adresse;
      const { ressources: toutes, ratees, scriptsBloquants } = await mesurer(browser, `${origine}${page.chemin}`);
      expect(ratees).toEqual([]);
      // Une page qui a un budget « après le chargement » (l’accueil et sa scène) : le premier chargement d’un côté, la suite
      // de l’autre, chacun dans le sien. Sans lui, tout compte dans le budget de la page.
      const ressources = page.apres ? toutes.filter((r) => !r.apres) : toutes;
      if (page.apres) {
        const suite = toutes.filter((r) => r.apres);
        // La scène 3D : son script, compressé (la règle écrite du budget de vitesse).
        const deLaSuite = { requetes: suite.length, scene: Math.round(suite.filter((r) => r.type === 'script').reduce((t, r) => t + r.transferes, 0) / KO), images: Math.round(somme(suite, 'image') / KO) };
        const trop = Object.entries(page.apres).filter(([cle, max]) => deLaSuite[cle] > max).map(([cle, max]) => `${cle} : ${deLaSuite[cle]} pour ${max} au plus`);
        expect(trop, `après le chargement, mesuré ${JSON.stringify(deLaSuite)}`).toEqual([]);
        expect(suite.filter((r) => new URL(r.adresse).origin !== origine).map((r) => r.adresse)).toEqual([]);
      }
      const mesure = {
        requetes: ressources.length,
        transfere: Math.round(ressources.reduce((total, r) => total + r.transferes, 0) / KO),
        js: Math.round(somme(ressources, 'script') / KO),
        css: Math.round(somme(ressources, 'stylesheet') / KO),
        images: Math.round(somme(ressources, 'image') / KO),
      };
      const budget = Object.fromEntries(Object.entries(page.budget).map(([cle, max]) => [cle, max + (plus[cle] ?? 0)]));
      const depasse = Object.entries(budget).filter(([cle, max]) => mesure[cle] > max).map(([cle, max]) => `${cle} : ${mesure[cle]} pour ${max} au plus`);
      expect(depasse, `mesuré ${JSON.stringify(mesure)}`).toEqual([]);
      // /mesure.js, seulement quand la mesure est active (hors de baromatch.fr, il ne compte rien et n’envoie rien).
      const actif = Boolean(marque.mesure.code);
      expect(ressources.filter((r) => new URL(r.adresse).pathname === '/mesure.js')).toHaveLength(actif ? 1 : 0);
      // Une seule police, le cœur, et rien d’un autre site : ni script, ni style, ni police, ni envoi de la mesure d’audience.
      // (Sauf le fichier du latin étendu, chargé quand un nom de club donné par l’appli en a une lettre : tests/police.spec.mjs.)
      expect(ressources.filter((r) => r.type === 'font').map((r) => new URL(r.adresse).pathname)).toEqual(page.polices ?? POLICES);
      expect(ressources.filter((r) => new URL(r.adresse).origin !== origine).map((r) => r.adresse)).toEqual([]);
      expect(scriptsBloquants).toEqual([]);
    });
  }
}

// La page de match porte la photo de la ville à quelque 1 500 px sous l’écran : trop loin pour un téléphone en 4G, assez près pour un Chrome qui
// se croit en 3G ou qui ne connaît pas encore sa connexion. La mesure ne dépend ni de l’un ni de l’autre.
for (const [croit, type] of [['ne connaît pas encore sa connexion', 'Unknown'], ['se croit en 3G', '3G']]) {
  test(`un navigateur qui ${croit} : la page de match se mesure pareil`, async () => {
    const navigateur = await chromium.launch({ executablePath: CHROMIUM, args: [`--force-effective-connection-type=${type}`] });
    try {
      const { ressources } = await mesurer(navigateur, `${sites[1].reelle.serveur.adresse}/matchs/coventry-city-brentford-2026-12-30/`);
      const images = ressources.filter((r) => r.type === 'image').map((r) => new URL(r.adresse).pathname);
      expect(images.length).toBeGreaterThan(0);
      expect(images).not.toContain('/img/carton/ville.avif');
    } finally {
      await navigateur.close();
    }
  });
}

// La scène 3D de l’accueil ne se demande jamais avec « Réduire les animations », en économie de données ni sans WebGL
// (la règle écrite du budget de vitesse). Depuis le 21 décembre 2026, l’accueil n’a plus de scène WebGL : le récit de la
// soirée est en CSS. Le test garde la même garde, et la serre : la scène n’est jamais demandée, personne ne demande WebGL,
// le film ne part de lui-même ni avec « Réduire les animations » ni en économie de données (il attend un toucher), et les
// images fixes restent (la pile de sous-bocks, l’affiche du film). Avec « Réduire les animations », le récit reste immobile.
for (const [nom, options, avant, { filmSeul, recitVivant }] of [
  ['« Réduire les animations »', { reducedMotion: 'reduce' }, null, { filmSeul: false, recitVivant: false }],
  ['l’économie de données', {}, () => { Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }); }, { filmSeul: false, recitVivant: true }],
  ['un navigateur sans WebGL', {}, () => { delete window.WebGLRenderingContext; delete window.WebGL2RenderingContext; }, { filmSeul: true, recitVivant: true }],
]) {
  test(`l’accueil avec ${nom} : la scène 3D n’est jamais demandée, l’image fixe reste`, async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true, ...options });
    if (avant) await contexte.addInitScript(avant);
    await contexte.addInitScript(() => {
      const dOrigine = HTMLCanvasElement.prototype.getContext;
      window.__webgl = 0;
      HTMLCanvasElement.prototype.getContext = function (type, ...reste) {
        if (/webgl/i.test(String(type))) window.__webgl += 1;
        return dOrigine.call(this, type, ...reste);
      };
    });
    const onglet = await contexte.newPage();
    const demandes = [];
    onglet.on('request', (r) => demandes.push(new URL(r.url()).pathname));
    await onglet.goto(`${sites[0].serveur.adresse}/`, { waitUntil: 'load' });
    await onglet.waitForLoadState('networkidle');
    await onglet.waitForTimeout(1500);
    expect(demandes).not.toContain('/accueil-scene.js');
    // La pile de sous-bocks du premier écran : une image fixe, dessinée dans la page.
    await expect(onglet.locator('.ici__objet svg').first()).toBeVisible();
    // Le récit : vivant seulement sans « Réduire les animations ».
    await expect(onglet.locator('[data-soiree]')).toHaveClass(recitVivant ? /est-vivante/ : /^(?!.*est-vivante)/);
    // Le film : on descend jusqu’à lui, son affiche se montre ; la vidéo ne part d’elle-même que si rien ne la retient.
    const films = onglet.locator('figure.film3d');
    await expect(films).toHaveCount(1);
    for (const film of await films.all()) {
      await film.scrollIntoViewIfNeeded();
      await onglet.waitForTimeout(2500);
      const affiche = film.locator('img');
      await expect(affiche).toBeVisible();
      expect(await affiche.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
      const cle = await film.getAttribute('data-film');
      const videos = demandes.filter((chemin) => chemin.startsWith(`/img/film-3d/${cle}`) && /\.(webm|mp4)$/.test(chemin));
      if (filmSeul) expect(videos.length).toBeGreaterThan(0);
      else {
        expect(videos).toEqual([]);
        await expect(film.locator('[data-film-bouton]')).toBeVisible();
        await expect(film.locator('[data-film-bouton]')).toHaveText('Lire le film');
      }
    }
    expect(demandes).not.toContain('/accueil-scene.js');
    expect(await onglet.evaluate(() => window.__webgl)).toBe(0);
    await contexte.close();
  });
}

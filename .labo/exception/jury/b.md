# Direction B — « Ici. »

Dossier du jury, à lire à froid. Tout ce qui est montré ici vit dans le laboratoire (`.labo/exception/B/`, noindex,
lié de nulle part) ; rien n'est en ligne. État : le premier écran de l'accueil, sa scène 3D, son image fixe et sa garde
(la descente des toits jusqu'à la vitrine, « Pour les bars » et la presse viennent ensuite).

## La fiche de marque

- **Le mot-symbole.** Le mot-symbole de nuit (le verre de lumière à la place du o), tel quel, en haut à gauche sur la
  ville : 128 px de large au téléphone, 150 px sur ordinateur.
- **L'échelle des titres.** Un seul titre en deux temps. La question en Bricolage Grotesque 700, de 1,375 à 2,25 rem
  (2,63 sur ordinateur), interligne 1,12 ; la réponse « Ici. » en 800, de 6 à 11 rem au téléphone (14 rem sur
  ordinateur), interligne 0,86, approche −0,055 em. La phrase en 500, 1,125 rem (1,31 sur ordinateur) ; les étiquettes
  en 600, 0,81 rem.
- **Où paraît l'ambre.** Au premier écran, sur un seul objet : le bouton « Me prévenir ». La vitrine du bar n'est pas
  ambre : elle porte les couleurs du match (la sarcelle d'Alvène, l'indigo d'Orvèle). Les fenêtres des immeubles ont la
  lumière chaude d'une maison, jamais l'ambre de la marque.
- **Les images.** Une vraie scène 3D, de nuit, vue d'en haut comme une maquette éclairée : un carrefour de Paris, ses
  immeubles à pan coupé, toits de zinc, souches de cheminées, balcons filants, fenêtres allumées, lampadaires, passages
  piétons, passants. Une seule vitrine brille aux couleurs du match : le bar, anonyme, sans nom ni adresse. Aucune
  photo, aucune boisson.
- **La signature de mouvement.** « La ville répond » : à l'arrivée, une fois, une onde aux deux couleurs du match part
  du bar sur le pavé et le regard se pose (3 s). Ensuite la vitrine vit au rythme d'une réalisation de match, des
  passants vont au bar (deux portent l'écharpe de leur club), quelques fenêtres s'allument et s'éteignent. On peut
  tourner un peu le quartier en glissant de côté ; il revient seul, doucement. Le défilement vertical reste natif.
- **Trois lignes de sa voix.** « Ton match passe où ce soir ? Ici. » · « Baromatch, l'appli qui te trouve un bar qui
  passe ton match, à Paris. » · « Gratuite · d'abord à Paris · en test sur iPhone et Android ».

## La promesse, en une phrase

Le site pose la question que ton match pose chaque soir, et la ville y répond : dans tout un quartier allumé, une seule
vitrine s'éclaire aux couleurs du match, ici.

## Ce que voit un visiteur

| Téléphone, 390 px (scène allumée) | Texte à 200 % | Réduire les animations (image fixe) |
|---|---|---|
| ![Premier écran au téléphone](../preuves/b-accueil-390.webp) | ![Texte à 200 %](../preuves/b-accueil-390-texte-200.webp) | ![Mouvement réduit](../preuves/b-accueil-390-mouvement-reduit.webp) |

Ordinateur, 1440 px : ![Premier écran sur ordinateur](../preuves/b-accueil-1440.webp)

Sans WebGL : `../preuves/b-accueil-390-sans-webgl.webp` (la même image fixe).

**Le film du premier écran** (téléphone 390 × 844, 9 s) : `../preuves/b-accueil-telephone-premier-ecran.mp4`. Fait avec
Playwright à l'échelle 1, sans ralentissement du processeur, image par image (30 images par seconde exactes : l'outil
avance la scène de 1/30 s puis prend la capture ; en film, la boucle du navigateur ne tourne pas du tout) ; il ne peut
donc pas saccader, et ne dit rien de la fluidité en temps réel, mesurée plus bas. Rendu WebGL logiciel (SwiftShader).
Rien n'a été simplifié pour le film.

![Bande de 8 images du film](../preuves/b-accueil-telephone-premier-ecran-bande.webp)

## Les chiffres (garde du laboratoire, `node .labo/exception/outils/garde.mjs B accueil`)

Chromium headless de la machine, rendu WebGL logiciel (SwiftShader) pour tout ce qui touche la scène. Résultat : 35
tenus, 0 non tenus.

| Contrôle | B, premier écran | Seuil |
|---|---|---|
| Poids au chargement, avant la 3D (texte en gzip, police comprise) | 157,0 Ko, 5 requêtes | 180 Ko |
| Scripts au chargement (non compressés) | 3,0 Ko | 16 Ko |
| Poids de la 3D, scène comprise (compressé) | 14,2 Ko | à dire |
| Image fixe (l'affiche, plus gros affichage) | 44,2 Ko au téléphone (780 × 1688), 75,3 Ko sur ordinateur (1600 × 1000) | dans le poids |
| Plus gros affichage, 4G lente et processeur ÷4 émulés (médiane de 3) | 656 ms (l'accueil d'aujourd'hui : 1 552 ms, mesuré pareil) | pas plus lent qu'aujourd'hui |
| CLS | 0 | 0 |
| Première seconde de la scène, échelle 1 | 49,2 images/s (rendu logiciel) | 30, sinon l'image fixe |
| Replis vers l'image fixe | mouvement réduit, économie de données, deviceMemory 2, sans WebGL, première seconde sous 30 images/s : tous tenus | tous |
| Arrêts | pause au clavier, hors écran, onglet caché : 0 image en 1 s | 0 |
| Échelle de dessin | écran à l'échelle 3 : toile à l'échelle 2 | Math.min(dpr, 2) |
| Texte à 200 %, cibles 44 px, une ambre par vue, axe WCAG A et AA, « Me prévenir » au 7e arrêt du clavier | tenus | tous |

Lighthouse téléphone (trois passages, médianes) : à l'étape 4.

## Le plan de recherche (l'accueil)

- **Titre** (54 caractères) : « Baromatch — Trouve où passe ton match ce soir, à Paris ». Il dit ce que fait l'appli ;
  il ne promet aucun bar (l'audit : un titre ne promet des bars que si la page en montre).
- **Description** (131 caractères) : « Ton match passe où ce soir ? Baromatch, l'appli gratuite qui te trouve un bar qui le
  passe, à Paris. En test sur iPhone et Android. »
- **Un seul h1** : « Ton match passe où ce soir ? Ici. », en vrai texte dans le HTML ; la phrase qui suit dit le
  nom, l'appli et Paris ; la scène est décrite en mots (texte lu par les lecteurs d'écran), jamais dans une image seule.
- **Liens internes** : les matchs, Pour les bars (au menu et par « J'ai un bar »), Presse, À propos, la liste d'attente
  (`/#attente`), la Confidentialité, les mentions légales.
- **Données structurées** : à la mise en ligne, celles de l'accueil d'aujourd'hui restent telles quelles ; rien d'ajouté
  qui ne soit vrai. Le laboratoire n'en porte aucune (noindex).
- **Vérifié contre l'audit SEO d'octobre** : texte réel dans le HTML, un h1, titre de 15 à 60 caractères, description de
  70 à 155, aucune promesse de bar, rien d'un autre site au chargement.

## Les six critères, les dix règles, les trois secondes

À l'étape 4 (critique à froid sur les deux premiers écrans).

## Ce qui est vrai, ce qui est « Exemple »

- **Vrai** : Baromatch est une appli gratuite, en test sur iPhone et Android, d'abord à Paris ; elle sert à trouver un bar
  qui passe un match et à y garder une place ; « Me prévenir » mène à la vraie liste d'attente de l'accueil.
- **Exemple** (dit à l'écran : « Exemple · un bar de Paris, deux clubs inventés ») : le quartier, le bar (anonyme,
  jamais nommé, sans adresse, le seul allumé aux couleurs d'un match : jamais un nuage de bars), sa salle, ses fans en
  silhouette, les passants, Alvène et Orvèle.
- **Une question au propriétaire** : B garde tout l'accueil dans la nuit. C'est une proposition ; rien ne part en ligne
  sans son oui.

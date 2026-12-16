# Direction A — « Entre. »

Dossier du jury, à lire à froid. Tout ce qui est montré ici vit dans le laboratoire (`.labo/exception/A/`, noindex,
lié de nulle part) ; rien n'est en ligne. État : le premier écran de l'accueil, sa scène 3D, son image fixe et sa garde
(les autres temps de l'accueil, « Pour les bars » et la presse viennent ensuite).

## La fiche de marque

- **Le mot-symbole.** Le mot-symbole de nuit (le verre de lumière à la place du o), tel quel, en haut à gauche sur la
  scène : 132 px de large au téléphone, 150 px sur ordinateur.
- **L'échelle des titres.** Titre en Bricolage Grotesque 800, de 3 à 7,25 rem au téléphone (jusqu'à 8,5 rem sur
  ordinateur), interligne 0,9, approche −0,035 em ; la phrase en 500, 1,19 rem (1,38 sur ordinateur) ; les étiquettes en
  600, 0,81 rem.
- **Où paraît l'ambre.** Au premier écran, sur un seul objet : le bouton « Me prévenir ». Plus bas, sur le bouton
  « Maintiens » puis sur la lampe de ta table une fois ta place gardée : l'ambre passe du geste à la place, jamais deux à
  la fois.
- **Les images.** Une vraie scène 3D, de nuit : une rue de Paris à l'heure bleue, la vitrine d'un bar anonyme, sa salle,
  des fans de dos face à l'écran, deux clubs inventés (Alvène, Orvèle). Aucune photo, aucune boisson.
- **La signature de mouvement.** « L'entrée » : la caméra passe le seuil au défilement, de la rue à ta table. À
  l'arrivée, une fois : la salle s'allume pour la soirée et la caméra glisse vers la vitrine (3 s), puis se pose.
- **Trois lignes de sa voix.** « Ton match. Ton bar. Ce soir. » · « L'appli qui te trouve un bar qui passe ton match, et
  t'y garde une place. » · « Garde ta place : maintiens le bouton. »

## La promesse, en une phrase

Le site est le chemin d'un fan, de la rue à sa place : en descendant, on entre dans le bar, et on comprend l'appli
parce qu'on la vit.

## Ce que voit un visiteur

| Téléphone, 390 px (scène allumée) | Texte à 200 % | Réduire les animations (image fixe) |
|---|---|---|
| ![Premier écran au téléphone](../preuves/a-accueil-390.webp) | ![Texte à 200 %](../preuves/a-accueil-390-texte-200.webp) | ![Mouvement réduit](../preuves/a-accueil-390-mouvement-reduit.webp) |

Ordinateur, 1440 px : ![Premier écran sur ordinateur](../preuves/a-accueil-1440.webp)

Sans WebGL : `../preuves/a-accueil-390-sans-webgl.webp` (la même image fixe).

**Le film du premier écran** (téléphone 390 × 844, 9 s) : `../preuves/a-accueil-telephone-premier-ecran.mp4`. Fait avec
Playwright à l'échelle 1, sans ralentissement, image par image (30 images par seconde exactes : l'outil pose le
défilement, avance la scène de 1/30 s, prend la capture) ; il ne peut donc pas saccader, et ne dit rien de la fluidité
en temps réel, mesurée plus bas. Rendu WebGL logiciel. Rien n'a été simplifié pour le film.

![Bande de 8 images du film](../preuves/a-accueil-telephone-premier-ecran-bande.webp)

## Les chiffres (garde du laboratoire, `node .labo/exception/outils/garde.mjs A accueil`)

Chromium headless de la machine, rendu WebGL logiciel (SwiftShader) pour tout ce qui touche la scène.

| Contrôle | A, premier écran | Seuil |
|---|---|---|
| Poids au chargement, avant la 3D (texte en gzip, police comprise) | 131,4 Ko, 5 requêtes | 180 Ko |
| Scripts au chargement (non compressés) | 3,0 Ko | 16 Ko |
| Poids de la 3D, scène comprise (compressé) | 14,1 Ko | à dire |
| Plus gros affichage, 4G lente et processeur ÷4 émulés (médiane de 3) | 620 ms (l'accueil d'aujourd'hui : 1 512 ms, mesuré pareil) | pas plus lent qu'aujourd'hui |
| CLS | 0 | 0 |
| Première seconde de la scène, échelle 1 | 49 images/s (rendu logiciel) | 30, sinon l'image fixe |
| Replis vers l'image fixe | mouvement réduit, économie de données, deviceMemory 2, sans WebGL, première seconde sous 30 images/s : tous tenus | tous |
| Arrêts | pause au clavier, hors écran, onglet caché : 0 image en 1 s | 0 |
| Échelle de dessin | écran à l'échelle 3 : toile à l'échelle 2 | Math.min(dpr, 2) |
| Texte à 200 %, cibles 44 px, une ambre par vue, axe WCAG A et AA | tenus | tous |

Lighthouse téléphone (trois passages, médianes) : à l'étape 4.

## Le plan de recherche (l'accueil)

- **Titre** (54 caractères) : « Baromatch — Trouve un bar qui passe ton match, à Paris », la promesse de l'appli, comme
  le titre en ligne ; aucune page de bar n'est promise.
- **Description** (140 caractères) : « L'appli qui te trouve un bar qui passe ton match à Paris, et t'y garde une place.
  Gratuite, en test sur iPhone et Android : laisse ton mail. »
- **Un seul h1** : « Ton match. Ton bar. Ce soir. », en vrai texte dans le HTML ; la scène est décrite en mots
  (texte lu par les lecteurs d'écran), jamais dans une image seule.
- **Liens internes** : les matchs de la semaine, Pour les bars, Presse, À propos, la liste d'attente (`/#attente`), la
  Confidentialité, les mentions légales.
- **Données structurées** : à la mise en ligne, celles de l'accueil d'aujourd'hui restent telles quelles (Organization,
  WebSite, MobileApplication sans note ni prix) ; rien d'ajouté qui ne soit vrai. Le laboratoire n'en porte aucune
  (noindex).
- **Vérifié contre l'audit SEO d'octobre** : texte réel dans le HTML, un h1, titre de 15 à 60 caractères, description de
  70 à 155, aucune promesse de bar, rien d'un autre site au chargement.

## Les six critères, les dix règles, les trois secondes

À l'étape 4 (critique à froid sur les deux premiers écrans).

## Ce qui est vrai, ce qui est « Exemple »

- **Vrai** : Baromatch est une appli gratuite, en test sur iPhone et Android, d'abord à Paris ; elle sert à trouver un bar
  qui passe un match et à y garder une place ; « Me prévenir » mène à la vraie liste d'attente de l'accueil.
- **Exemple** (dit à l'écran : « Exemple · un bar de Paris, deux clubs inventés ») : la rue, le bar (anonyme, jamais
  nommé, sans adresse), sa salle, les fans, Alvène et Orvèle, la « Coupe des Faubourgs » et 21:00 sur l'écran.

# Direction A — « Entre. »

Dossier du jury, à lire à froid. Tout ce qui est montré ici vit dans le laboratoire (`.labo/exception/A/`, noindex,
lié de nulle part) ; rien n'est en ligne. État : l'accueil, du premier écran jusqu'au coup d'envoi, sa scène 3D, ses images fixes et sa garde
et le premier écran de « Pour les bars » (pas encore faits : le temps de jour de l'accueil, la presse, la page d'un match).

## La fiche de marque

- **Le mot-symbole.** Le mot-symbole de nuit (le verre de lumière à la place du o), tel quel, en haut à gauche sur la
  scène : 132 px de large au téléphone, 150 px sur ordinateur.
- **L'échelle des titres.** Titre en Bricolage Grotesque 800, de 3 à 7,25 rem au téléphone (jusqu'à 8,5 rem sur
  ordinateur), interligne 0,9, approche −0,035 em ; la phrase en 500, 1,19 rem (1,38 sur ordinateur) ; les étiquettes en
  600, 0,81 rem.
- **Où paraît l'ambre.** Au premier écran, sur un seul objet : le bouton « Me prévenir ». Plus bas, sur le bouton
  « Maintiens » puis sur la lampe de ta table une fois ta place gardée : l'ambre passe du geste à la place, jamais deux à
  la fois.
- **Les images.** Un écran de l'appli déjà publié, dans le téléphone de verre du site (« Écran de démonstration »). Une vraie scène 3D, de nuit : une rue de Paris à l'heure bleue, la vitrine d'un bar anonyme, sa salle,
  des fans de dos face à l'écran, deux clubs inventés (Alvène, Orvèle). Aucune photo, aucune boisson.
- **La signature de mouvement.** « L'entrée » : la caméra passe le seuil au défilement, de la rue à ta table. À
  l'arrivée, une fois : la salle s'allume pour la soirée et la caméra glisse vers la vitrine (3 s), puis se pose.
- **Trois lignes de sa voix.** « Ton match. Ton bar. Ce soir. » · « L'appli qui trouve un bar qui passe ton match, et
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

**Tout le défilement de l'accueil** (étape 5, faite pour A seulement). Quatre temps montent sur la scène pendant que la
caméra entre : « Choisis ton match » (les vrais matchs du mercredi 16 décembre, copiés de la page du jour avec leur
date), « Le bar qui le passe » (« Baromatch cherche ses premiers bars à Paris : gratuit pendant le lancement »),
« Garde ta place » (le bouton « Maintiens » : tenu 0,9 s, la place est gardée et l'ambre passe du bouton à la lampe de
ta table ; au clavier ou au lecteur d'écran, un appui), « Coup d'envoi » (le match commence à l'écran, puis
« Me prévenir »). Sans la 3D, l'image fixe suit le récit (la rue, la salle, ta table, le coup d'envoi). La pause flotte
en bas à droite tant que la scène est à l'écran.

- Téléphone 390 × 844, 25 s, de haut en bas : `../preuves/a-accueil-telephone-defilement.mp4`.
- Ordinateur 1440 × 900, 25 s : `../preuves/a-accueil-ordinateur-defilement.mp4`.

Les deux films sont faits comme le premier : Playwright à l'échelle 1, sans ralentissement, image par image, en rendu
logiciel, rien de simplifié. Ils ne peuvent pas saccader et ne disent rien de la fluidité en temps réel ; la garde la
mesure au défilement, processeur ÷4 : médiane 16,7 ms entre deux images, 5 % les plus lents 33,3 ms, sur 4,3 écrans
(30 images par seconde en rendu logiciel ; à vérifier sur un vrai téléphone).

![Bande de 8 images du défilement au téléphone](../preuves/a-accueil-telephone-defilement-bande.webp)

![Bande de 8 images du défilement sur ordinateur](../preuves/a-accueil-ordinateur-defilement-bande.webp)

Pas encore fait (faute de budget) : le temps de jour après la salle (l'album, le pont vers les bars). L'écran de
l'appli marqué « Écran de démonstration » est fait : il est au premier écran (plus bas, « Corrigé à la reprise »).

## Les chiffres (garde du laboratoire, `node .labo/exception/outils/garde.mjs A accueil`)

Chromium headless de la machine, rendu WebGL logiciel (SwiftShader) pour tout ce qui touche la scène.

| Contrôle | A, l'accueil entier | Seuil |
|---|---|---|
| Poids au chargement, avant la 3D (texte en gzip, police comprise) | 149,1 Ko, 6 requêtes (l'écran de l'appli compris) | 180 Ko |
| Scripts au chargement (non compressés) | 5,5 Ko | 16 Ko |
| Poids de la 3D, scène comprise (compressé) | 14,4 Ko | à dire |
| Plus gros affichage, 4G lente et processeur ÷4 émulés (médiane de 3) | 784 ms (l'accueil d'aujourd'hui : 1 532 ms, mesuré pareil) | pas plus lent qu'aujourd'hui |
| CLS | 0 | 0 |
| Première seconde de la scène, échelle 1 | 49 images/s (rendu logiciel) | 30, sinon l'image fixe |
| Replis vers l'image fixe | mouvement réduit, économie de données, deviceMemory 2, sans WebGL, première seconde sous 30 images/s : tous tenus | tous |
| Arrêts | pause au clavier, hors écran, onglet caché : 0 image en 1 s | 0 |
| Échelle de dessin | écran à l'échelle 3 : toile à l'échelle 2 | Math.min(dpr, 2) |
| Texte à 200 %, cibles 44 px, une ambre par vue, axe WCAG A et AA | tenus | tous |

**Lighthouse téléphone** (trois passages, médianes ; réglages de `tests/outils/lighthouse.mjs` ; `node .labo/exception/outils/phare.mjs`, rapports hors du dépôt). Le serveur local ne compresse pas : « total » et « scripts » sont non compressés (la scène : 14 Ko compressés).

| Page | Performance | Accessibilité | Plus gros affichage | Blocage | CLS | Total | Scripts |
|---|---|---|---|---|---|---|---|
| L'accueil d'aujourd'hui | 95 | 100 | 2 710 ms | 0 ms | 0 | 287,1 Ko | 15,3 Ko |
| A, comme livrée (l'accueil entier, à la fin de la reprise) | 100 | 100 | 1 878 ms | 0 ms | 0 | 210,9 Ko | 46,6 Ko |
| A, 3D forcée en rendu logiciel (mesure d'avant la reprise, pas refaite) | 70 | 100 | 1 803 ms | 2 744 ms | 0 | 185,2 Ko | 43,4 Ko |

« Comme livrée » : Lighthouse n'a pas de carte graphique ; la page lit le nom du rendu, voit un rendu logiciel et garde l'image fixe, comme pour un visiteur sans carte graphique. « 3D forcée » (`?preuve`) : ce qui coûte, c'est le blocage (total-blocking-time, puis interactive et max-potential-fid) ; chaque image de la scène attend le rendu logiciel sur le fil principal, temps que la simulation multiplie par 4. Sur un téléphone avec sa puce graphique, ce temps-là n'existe pas : à vérifier sur un vrai téléphone. La 3D est demandée vers 80 ms (observé, sans ralentissement).

**Défilement** (une mesure, pas une barrière ; échelle 1, processeur ÷4, rendu logiciel, 3D allumée) : écart entre deux images, médiane 16,7 ms, 5 % les plus lents 33,3 ms, 337 images sur 4,3 écrans (le seuil, les quatre temps, le pied).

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

## « Pour les bars » : le premier écran (`.labo/exception/A/pour-les-bars.html`)

Repris de la version de travail de la page (PR #74), dont la suite est gardée telle quelle. Seul le premier écran change :
la salle de A, la même que celle de l'accueil, vue de l'intérieur en vraie 3D (les fans de dos devant l'écran, Alvène –
Orvèle à 21:00, les lampes qui s'allument pour la soirée), sous « Les soirs de match, ton bar sur Baromatch. » et une
seule action ambre, « Proposer mon bar », vers le formulaire de la vraie page (le laboratoire n'envoie rien : son
formulaire est remplacé par ce lien). L'en-tête est celui de A. Sans 3D, l'image fixe de la même salle.

| Téléphone, 390 px | Texte à 200 % | Sans 3D (mouvement réduit) |
|---|---|---|
| ![Pour les bars, téléphone](../preuves/a-bars-390.webp) | ![Texte à 200 %](../preuves/a-bars-390-texte-200.webp) | ![Image fixe](../preuves/a-bars-390-mouvement-reduit.webp) |

Ordinateur, 1440 px : ![Pour les bars, ordinateur](../preuves/a-bars-1440.webp)

Le film du premier écran (téléphone, 9 s, image par image comme les autres) :
`../preuves/a-bars-telephone-premier-ecran.mp4`.

![Bande de 8 images](../preuves/a-bars-telephone-premier-ecran-bande.webp)

- **Garde** (`node .labo/exception/outils/garde.mjs A bars`) : 38 tenus, 0 non tenus. 171,8 Ko au chargement (seuil
  260), scripts 4,0 Ko (seuil 68), HTML 38 308 octets (seuil 73 000), plus gros affichage 1 196 ms contre 1 192 ms pour
  la page d'aujourd'hui mesurée pareil (dans la marge de la garde), CLS 0, la 3D 14,4 Ko compressés.
- **Référencement** : titre « Les soirs de match, ton bar sur Baromatch — Pour les bars » ; description « Baromatch
  montre ton bar aux fans qui cherchent où regarder le match et garde leurs places. Gratuit pendant le lancement.
  Propose ton bar. » ; un seul h1 ; liens internes : les matchs, Pour les bars, Presse, À propos, le formulaire de la
  vraie page ; aucune donnée structurée au laboratoire.
- **Pas encore** : sur ordinateur, une lampe suspendue toute proche fait un grand disque clair en haut à droite ; la
  page de presse.

## Les six critères, les dix règles, les trois secondes

Une critique à froid (un poste à part, sur les captures du téléphone regardées d'abord seules, puis le code), avant ses corrections. Barre : 9 partout.

| Plaisir | Interaction | Innovation | Visuel et graphisme | Inclusivité | Impact |
|---|---|---|---|---|---|
| 7 | 5 | 6 | 7 | 8 | 7 |

Aucun 9 : la barre n'est pas atteinte.

**Les dix règles** :
1, non tenue d'un mot (15 mots ; corrigée : 14) · 2, tenue · 3, tenue · 4, non tenue (un saut à l'arrivée de la scène dans la bande : c'était le film, qui mêlait l'horloge du navigateur ; refait vraiment image par image, plus de saut) · 5, tenue · 6, tenue de peu (le pas de la soirée se voit peu) · 7, non tenue (aucun vrai écran de l'appli) · 8, tenue · 9, non tenue (Lighthouse 70 avec la 3D forcée ; comme livrée : 100) · 10, non tenue (« J'ai un bar » ; corrigé).

**Les trois secondes** (ce que c'est / pour qui / quoi faire) :
fan : juste, juste, juste · patron de bar : juste, juste, juste (par le lien) · marque : juste, absent, absent (voulu : aucune place de partenaire tant qu'il n'y a pas d'offre) · passant : juste, juste, juste.

**Corrigé après la critique** : « Proposer mon bar » vers `/pour-les-bars.html#proposer`, comme l'accueil en ligne ; « Exemple · scène imaginée, deux clubs inventés » (« un bar de Paris » laissait croire à un vrai bar) ; un voile sombre sous le texte (les appliques ne passent plus sous les mots) ; la phrase en 14 mots ; les apostrophes typographiques ; le film ; la 3D qui refuse le rendu logiciel ; la pause qui garde sa place.

**Corrigé à la reprise** (ce que la critique avait laissé) :

- **Au 1440, « 21:00 » se lit en entier.** Ce n'était pas une lampe mais le montant de la vitrine : le regard part 60 cm
  plus à gauche, et le montant tombe entre « 21:00 » et l'insigne d'Orvèle, à l'arrivée comme au repos (les lampes
  suspendues ne touchent que le haut du cadre de l'écran).
- **Au téléphone, le bas du premier écran porte l'action.** « Me prévenir », « Proposer mon bar » et l'état de l'appli
  descendent sous le pouce ; la salle reste au milieu, entre le titre et l'action.
- **L'appli dans son verre, au premier écran.** L'écran « Ce soir » déjà publié sur le site (Alvène – Orvèle à 21:00),
  dans le téléphone de verre du site, « Écran de démonstration » sur le bord du cadre, jamais sur l'écran ; à droite
  de l'action au téléphone, en bas à droite sur ordinateur, sans rien cacher de l'écran du bar.

**Critique à froid neuve, à la reprise** (un poste à part, qui n'a eu que les captures, les films, les bandes et ces
fichiers, jamais le raisonnement de qui construit). Barre : 9 partout.

| Plaisir | Interaction | Innovation | Visuel et graphisme | Inclusivité | Impact |
|---|---|---|---|---|---|
| 7 | 6 | 6 | 7 | 7 | 7 |

Aucun 9 : la barre n'est toujours pas atteinte.

**Les dix règles** : 1 à 8 tenues (6, le pas de la soirée, la plupart du temps) · 9, **non tenue avec la scène**
(Lighthouse 70 quand la 3D tourne en rendu logiciel ; comme livrée, la page garde l'image fixe sans carte graphique) ·
10, tenue à l'accueil, non tenue sur « Pour les bars » (le menu ne se lisait pas sur l'en-tête sombre ; corrigé).

**Les trois secondes** (ce que c'est / pour qui / quoi faire) : fan, patron de bar, passant : juste, juste, juste ·
marque : juste, absent, absent (voulu : aucune place de partenaire tant qu'il n'y a pas d'offre).

**Corrigé après elle** : ce fichier (l'écran de l'appli est fait ; une seule mesure du défilement) ; la pause passait
sous la carte du temps suivant, elle passe au-dessus ; au téléphone, une image presque noire avant le premier temps :
le premier temps arrive au milieu de l'écran ; le menu de « Pour les bars » se lit ; la pause n'est plus coupée en bas
du premier écran de « Pour les bars ».

**Pas corrigé** (faute de budget) : sur ordinateur, le disque clair d'une lampe toute proche, en haut à droite de
« Pour les bars » ; la bande de « Pour les bars » montre huit images presque pareilles (la caméra y bouge peu) ;
l'écran de démonstration nomme les bars de démonstration de l'appli à côté du bar anonyme (il faudrait le recadrer
sur la carte du match). Le titre « Les soirs de match, ton bar sur Baromatch. », jugé proche d'un nom à éviter, est
gardé : c'est mot pour mot le titre de la page en ligne.

## Ce qui est vrai, ce qui est « Exemple »

- **Vrai** : Baromatch est une appli gratuite, en test sur iPhone et Android, d'abord à Paris ; elle sert à trouver un bar
  qui passe un match et à y garder une place ; « Me prévenir » mène à la vraie liste d'attente de l'accueil.
- **Écran de démonstration** (dit sur le bord du cadre) : l'écran « Ce soir » de l'appli, tel que le site le publie déjà ; ses bars sont ceux des données de démonstration de l'appli.
- **Exemple** (dit à l'écran : « Exemple · scène imaginée, deux clubs inventés ») : la rue, le bar (anonyme, jamais
  nommé, sans adresse), sa salle, les fans, Alvène et Orvèle, la « Coupe des Faubourgs » et 21:00 sur l'écran.

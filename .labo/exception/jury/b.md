# Direction B — « Ici. »

Dossier du jury, à lire à froid. Tout ce qui est montré ici vit dans le laboratoire (`.labo/exception/B/`, noindex,
lié de nulle part) ; rien n'est en ligne. État : l'accueil entier, repris à la troisième passe selon le plan du jury
(la partie « Reprise 3 » juste dessous dit ce qui a changé, étape par étape, avec ses preuves). Le premier écran (le
vrai match du soir, le coup d'envoi de la scène), puis le défilement en quatre temps qui plonge des toits dans la salle
du bar ; sa scène 3D, une image fixe par temps, ses films et sa garde. La presse n'est pas faite.

## Reprise 4 : les six points du deuxième jury

Le deuxième jury garde B et nomme six points qui bloquent la mise en ligne. Cette reprise les corrige au laboratoire, un
par un, chacun prouvé sur de nouvelles captures (suffixe `-r4` ; les preuves des tours d'avant restent pour comparer).

### Point 1 : la vérité de la carte du soir, et un seul monde d'exemple

- **La ligne sous le match, partout** : « Aucun bar ne les annonce encore sur Baromatch : chaque match a déjà sa page. »
  reste sous le premier match sur la carte du téléphone (390 × 844, 360 × 740), à 200 % et sans 3D. La carte est opaque
  (le fond de nuit plein) : les bandes du passage piéton ne passent plus sous son texte.
- **Le soir sans match, la veille d'un jour de matchs** : la carte lit « Aucun match annoncé ce soir. », « Demain · mardi
  20 octobre », « 21:00 PSG – Barça » : un seul « Demain », une seule heure. Le temps qui reste du bloc se tait dans ce
  cas seulement (une classe que `b.js` pose là où il montre la ligne « ce soir »).
- **Le bloc sans aucun match à venir** : B dit sa propre ligne, « Aucun match annoncé pour l'instant. », vue et dite ; la
  phrase du bloc (« … Les prochains arrivent dans la semaine. », une promesse que les données ne tiennent pas) se tait à
  l'œil et au lecteur d'écran. C'est la forme du bloc qui le décide (un tableau sans temps qui reste), jamais une date.
- **« Exemple » à chaque temps inventé** : « Exemple · scène imaginée » sur la scène, au-dessus des cartes des temps 1, 2
  et 4 (hors de leur texte). Les phrases des cartes sur l'appli sont vraies et restent sans étiquette ; le temps 3 garde
  « Écran de démonstration » sur le bord du cadre.
- **Un seul habit par club** : Alvène en cerceaux, sarcelle et corail ; Orvèle à rayures, indigo et anis, comme les écrans
  publiés de l'appli. Les joueurs sur l'écran de la salle (ils étaient blancs contre rouges), les écharpes des passants
  (Alvène était à rayures), les écharpes et les fans de la salle, la vitrine et l'onde : les mêmes deux paires.
- **Sans 3D, l'écran de démonstration ne cache plus l'écran du match** : au téléphone, il se pose bas, sur les tables, et
  le temps « Ta place » s'allonge d'un écran pour que l'écran de démonstration et le bouton « Maintiens » ne soient jamais
  dans la même vue.
- Les images fixes, rendues de nouveau (`node .labo/exception/outils/affiches.mjs B`, mêmes noms, ce sont les images de
  la page), en octets, avant → après : porte 27 124 → 27 366 (téléphone) et 26 162 → 26 180 (ordinateur) ; salle
  34 278 → 34 242 et 43 670 → 43 688. Ici, toits et vitrine ne changent pas (aucun joueur, aucune écharpe à l'image).
- Preuves : [la carte du soir](../preuves/b-accueil-carte-du-soir-r4.webp) (390 × 844 puis 360 × 740 ; scène allumée,
  200 %, mouvement réduit), [les trois états à 390 × 844](../preuves/b-accueil-premier-ecran-trois-etats-390x844-r4.webp)
  et [à 360 × 740](../preuves/b-accueil-premier-ecran-trois-etats-360x740-r4.webp), [les quatre jours](../preuves/b-accueil-soir-quatre-cas-r4.webp),
  [la scène et l'écran de l'appli](../preuves/b-un-seul-monde-scene-et-ecran-r4.webp), [la bande sans 3D](../preuves/b-accueil-telephone-mouvement-reduit-defilement-r4-bande.webp).
  `premier-ecran.mjs` gagne deux contrôles (là où le premier match est à l'écran, sa ligne l'est aussi ; la ligne mot pour
  mot sur la carte, dans chaque état) ; `soir.mjs` gagne la lecture de la carte vue (jamais deux « Demain », jamais deux
  fois la même heure, jamais « Les prochains arrivent », ni vu ni dit). Tout est tenu ; garde 38 sur 38.

### Point 2 : la pause à une seule place, où rien ne passe dessous

- La pause quitte le pied du premier écran et la pilule qui flottait sur les cartes : elle vit sur la ligne du logo, dans
  une bande de nuit opaque et fixe, au téléphone comme sur l'ordinateur, à 100 % et à 200 %. Les cartes, l'écran de
  démonstration et son étiquette passent sous la bande, jamais sous la pause ; le menu part avec la page. Elle est à
  l'écran tant que la scène bouge, garde sa cible de 44 px, ses mots (« Pause », « Reprendre ») et `aria-pressed`.
- La barre blanche à 200 % était le bas du lien d'évitement : il se range désormais tout entier hors de la vue (une
  translation de sa propre hauteur) tant qu'il n'a pas le focus.
- Une ancre ne se pose jamais sous la bande (`scroll-padding-top`).
- La garde gagne un contrôle : la page descendue entière par pas d'un quart d'écran, à 390 × 844, 360 × 740 et
  1440 × 900, à 100 % et à 200 % ; tant que la scène bouge, la pause est à l'écran, et le premier élément sous elle
  (`document.elementsFromPoint` sur une grille de sa boîte) n'est jamais une carte, un lien, un bouton ni l'écran de
  démonstration : 148 positions tenues. Sa contre-épreuve (la pause posée sur « Maintiens ») trouve le bouton. Le contrôle
  « la pause ne couvre aucun mot » reste, et passe un mot seulement quand c'est la bande qui est dessus. Garde 40 sur 40.

### Point 6 : le texte agrandi garde l'ordre du premier écran

- À 200 %, le premier écran lit « Ici. », la phrase « À Paris, l'appli Baromatch te trouve un bar… », « Me prévenir »,
  puis le reste : les règles qui remontaient la ligne « Exemple » et les boutons sont retirées.
- La scène dit toujours « Exemple » au premier écran, sans passer avant la phrase : une étiquette courte dans la bande,
  à côté de la pause (`aria-hidden`), pendant que la ligne entière « Exemple · scène imaginée, deux clubs inventés »
  garde sa place après les boutons. `premier-ecran.mjs` vise cette étiquette à 200 % (elle est à l'écran, tenu).
- Preuves : [trois états à 390 × 844](../preuves/b-accueil-premier-ecran-trois-etats-390x844-r4.webp) et
  [à 360 × 740](../preuves/b-accueil-premier-ecran-trois-etats-360x740-r4.webp) (le panneau du milieu), [les cartes à
  100 %](../preuves/b-accueil-cartes-et-pause-390x844-100-r4.webp) et [à 200 %](../preuves/b-accueil-cartes-et-pause-390x844-200-r4.webp)
  (un arrêt par temps, chacun avec son « Exemple »).

### Point 3 : aucun défaut 3D sur le chemin de la salle

- **Les fils noirs sur les façades** étaient les mains courantes des balcons filants, seules, sans rien dessous : chaque
  balcon a maintenant un garde-corps plein (une bande de fer, de la dalle à la main courante), qui se lit comme un balcon.
- **La porte** : de la rue (0,75 de l'avancée) au seuil (0,875, un point de plus sur le chemin du regard), l'œil avance tout
  droit sur la ligne qui va de lui à l'écran du match, et cette ligne passe au milieu de la porte : il n'entre plus dans un
  montant ni dans la vitrine. Passé 0,7, le plan proche descend à 0,2 m, pour qu'aucun montant ne soit coupé. Les passants
  qui vont au bar disparaissent au seuil (avant, ils restaient debout dans la salle : la grande silhouette bleue), et aucun
  ne passe contre l'objectif. À l'ordinateur, la dernière place du regard est plus à l'intérieur (1,6 m derrière la
  vitrine), un peu plus ouverte.
- **Le haut de la salle** : le plafond est fermé jusqu'aux façades (ses bords entrent dans les murs) ; le linteau des
  vitrines garde sa face du dessous ; les reflets de la rue mouillée ne se dessinent que dehors (sans test de profondeur,
  ils traversaient les murs) ; les halos du dehors s'éteignent à l'entrée.
- **Ce qui reste** : à l'ordinateur, à la toute fin du défilement (quand le pied de page monte, 24,9 s), une bande claire
  occupe encore le haut de la salle. Ce n'est ni le plafond, ni les cônes de lumière, ni les reflets, ni les halos du
  dehors, ni la ville lointaine (chacun éteint à part, la bande restait) ; elle n'apparaît qu'au dernier écran. Elle reste
  à trouver ; au téléphone, rien de tel.
- Preuves (image par image, rendu logiciel, `node .labo/exception/outils/instants.mjs`, au rythme du film des preuves :
  25 s, la page descendue de 1 à 24 s) : [ordinateur à 11,3, 13,6, 15,8, 18,1, 20,4, 22,6 et 24,9 s](../preuves/b-accueil-instants-ordinateur-r4.webp),
  [téléphone aux mêmes instants](../preuves/b-accueil-instants-telephone-r4.webp).

### Point 4 : une salle finie

- Plus aucun fan debout ; chaque chaise entière (l'assise, quatre pieds, deux montants et le dossier qui s'y tient) ;
  les fans assis ont des épaules, des bras (la manche un ton plus sombre) et des mains ; chaque lampe a son abat-jour
  conique, son dedans clair et une ampoule allumée, plus de disque blanc plat.
- Rien à boire, nulle part : ni verre, ni bouteille, ni tireuse, ni étagère ; le sous-bock de ta table est retiré (il
  disait une boisson). Le comptoir reste nu. Sur l'écran du match, la pelouse et les joueurs des deux clubs inventés,
  aucune marque.
- Les images fixes rendues de nouveau (les deux tailles de chaque temps ; `porte` et `salle` changent, les autres à
  peine : les balcons). 3D compressée : 19,6 → 20,4 Ko ; scripts au chargement 14,2 Ko (≤ 16) ; poids au chargement
  174,3 Ko ; défilement (mesure, rendu logiciel, processeur ÷ 4) : médiane 33,3 ms. Garde 40 sur 40.

### Point 5 : la place gardée se pose sur ta table

- Après l'appui tenu, l'ambre quitte le bouton et passe à la lampe de ta table, qui pend maintenant plus haut : vue de la
  porte, elle brille au-dessus de l'écran du match, jamais dessus, et reste dans le cadre au-dessus de la carte. Comme
  avant, elle ne passe à l'ambre que si aucun bouton ambre plein (« Me prévenir ») n'est à l'écran ; sinon elle garde sa
  lumière chaude. Aucun ambre sur l'écran du match.
- Le bouton lit « Place gardée » en blanc plein, jamais grisé ; sans 3D (aucune lampe ne s'allume), il garde son contour
  ambre. « Place gardée » se voit une fois : la ligne dessous ne montre que « Exemple : rien n'est réservé. », et le dit au
  lecteur d'écran d'abord (« Place gardée. », dans un texte caché à l'œil, au début de la ligne). Un appui suffit au
  clavier et au lecteur d'écran.
- `maintiens.mjs` garde tous ses contrôles et en gagne deux (« Place gardée » vu une fois ; le bouton gardé en blanc
  plein) ; son film continue 4 s après l'appui, et sa bande va de 0,6 à 3,4 s après l'appui (la lampe posée dans les
  dernières images). Tout est tenu.
- Preuves : [le film en temps réel](../preuves/b-accueil-maintiens-temps-reel-r4.mp4) (recordVideo, échelle 1, le bouton
  vraiment tenu 1 s, rendu logiciel) et [sa bande](../preuves/b-accueil-maintiens-temps-reel-r4-bande.webp).

### La tête finale de la reprise 4

- `main` fusionné sans conflit juste avant ; le bloc du robot de B vérifié identique, octet pour octet, à celui de
  l'accueil (entre `semaine:debut` et `semaine:fin`).
- Toutes les preuves rendues de nouveau sur cette tête (aucune gardée d'un commit d'avant) :
  [carte du soir](../preuves/b-accueil-carte-du-soir-r4.webp), [trois états 390](../preuves/b-accueil-premier-ecran-trois-etats-390x844-r4.webp)
  et [360](../preuves/b-accueil-premier-ecran-trois-etats-360x740-r4.webp), [cartes à 100 %](../preuves/b-accueil-cartes-et-pause-390x844-100-r4.webp)
  et [à 200 %](../preuves/b-accueil-cartes-et-pause-390x844-200-r4.webp), [quatre jours](../preuves/b-accueil-soir-quatre-cas-r4.webp),
  [scène et appli](../preuves/b-un-seul-monde-scene-et-ecran-r4.webp), [bande sans 3D](../preuves/b-accueil-telephone-mouvement-reduit-defilement-r4-bande.webp),
  [la pause du premier écran au temps 1](../preuves/b-accueil-pause-premier-ecran-vers-etape-1-r4.webp),
  [instants ordinateur](../preuves/b-accueil-instants-ordinateur-r4.webp) et [téléphone](../preuves/b-accueil-instants-telephone-r4.webp),
  [film du geste](../preuves/b-accueil-maintiens-temps-reel-r4.mp4) et [sa bande](../preuves/b-accueil-maintiens-temps-reel-r4-bande.webp),
  captures [390](../preuves/b-accueil-390-r4.webp), [1440](../preuves/b-accueil-1440-r4.webp), [200 %](../preuves/b-accueil-390-texte-200-r4.webp),
  [mouvement réduit](../preuves/b-accueil-390-mouvement-reduit-r4.webp), [sans WebGL](../preuves/b-accueil-390-sans-webgl-r4.webp).
- Les films de tout l'accueil, image par image (30 images par seconde exactes, la scène avancée de 1/30 s et l'horloge de
  la page avec elle à chaque image ; ils ne peuvent pas saccader par construction ; la fluidité en temps réel se juge sur
  un vrai appareil) : [téléphone](../preuves/b-accueil-telephone-defilement-r4.mp4) (1,7 Mo) et [sa bande](../preuves/b-accueil-telephone-defilement-r4-bande.webp),
  [ordinateur](../preuves/b-accueil-ordinateur-defilement-r4.mp4) (2,8 Mo) et [sa bande](../preuves/b-accueil-ordinateur-defilement-r4-bande.webp).
  Le rendu logiciel ne tient pas la scène de 1 440 × 900 en temps réel sur la machine du labo : un film en temps réel y
  montrerait l'image fixe, comme prévu.
- Lighthouse téléphone, l'accueil de B tel que livré (sans `?preuve`), trois passages : performance 97 (97, 98, 97),
  accessibilité 100, CLS 0, plus gros affichage 2 478 ms ; la page d'aujourd'hui 95, 2 709 ms. Ce qui coûte le point :
  la feuille qui bloque le rendu, et le CSS et le JS non minifiés du labo (le générateur les minifierait à la mise en
  ligne).
- Garde 40 sur 40 : poids au chargement 174,5 Ko (≤ 180 ; 174,4 avant la reprise), scripts au chargement 14,4 Ko (≤ 16),
  3D 20,5 Ko compressés (19,6 avant), défilement médiane 33,3 ms (rendu logiciel, processeur ÷ 4, une mesure).

### Les trois choix du propriétaire, toujours ouverts

1. La nuit jusqu'au bout : B garde sa fin de nuit ; aucune fin de jour n'est construite.
2. « Ton match passe où ce soir ? Ici. » en titre, « Ton match. Ton bar. Ce soir. » au pied : les deux restent où ils sont.
3. Ce qu'on dit aux bars après le lancement gratuit : rien de plus n'est écrit ; la phrase proposée par le juré patron de
   bar n'est pas ajoutée, c'est sa question.

## Reprise 3 : le plan du jury, étape par étape

### Étape 1 du plan : le vrai match du soir, au premier écran

- **Ce qui change.** La pastille inventée (« Alvène – Orvèle · 21:00 · Exemple ») est partie. À sa place, sous « Me
  prévenir » et la ligne « Exemple », le vrai tableau du prochain soir de matchs : le bloc que le robot écrit sur
  l'accueil d'aujourd'hui, entre ses deux repères (`<!-- semaine:debut -->`, `<!-- semaine:fin -->`), dans un élément
  `data-tableau`, copié octet pour octet de l'`index.html` de la branche (jamais retapé, jamais lu dans l'API).
  `/accueil.js`, le script de l'accueil d'aujourd'hui, y dit le temps qui reste. B le redessine pour la nuit : le jour
  (« Ce soir · jeudi 17 décembre »), le temps qui reste (« Coup d'envoi dans … »), le premier match avec son heure, ses
  deux disques et le lien vers sa page, puis « La semaine : n matchs ». Sur ordinateur, jusqu'à trois matchs et la
  phrase des bars. Les volets, les halos et la pile des jours restent dans le bloc, cachés par la feuille de B.
- **Un soir sans match.** Le bloc montre alors le prochain jour (« Demain · mardi 20 octobre »). B ajoute au-dessus, hors
  des repères, « Aucun match annoncé ce soir. » : la ligne ne paraît que si le jour du premier coup d'envoi du bloc (son
  `data-coup-d-envoi`, à l'heure de Paris) est après aujourd'hui. Sans aucun match annoncé, le bloc le dit lui-même.
- **Plus aucune date écrite à la main.** Le premier temps disait « Jeudi 17 décembre, par exemple : Monaco – Lincoln Red
  Imps à 21:00. La semaine : 61 matchs. » ; il dit maintenant « Chaque match a déjà la sienne, avec son heure. Ceux de
  la semaine sont tous là. » L'histoire inventée garde son heure inventée (21:00, Alvène et Orvèle) dans la scène, son
  texte, les étiquettes « Exemple », « 21:00. Tu y es. » et l'écran de démonstration, jamais près du bloc.
- **Le cadre de l'appli quitte le premier écran.** Il descend au temps « Ta place », à 300 px de large, et son image ne
  part qu'après le chargement de la page (b.js la demande à l'évènement `load`). L'écran devient « Ta soirée » (voir
  « Ce qui est vrai », plus bas).
- **La preuve.** `node .labo/exception/outils/soir.mjs --captures` construit la page B en mémoire pour un instant
  donné, avec le bloc que le générateur écrirait à cet instant depuis la capture enregistrée des tests (jamais l'API en
  ligne), la sert à l'adresse de B et la capture l'horloge de la page arrêtée sur cet instant. Quatre cas, lus dans la
  capture et non écrits en dates : deux jours de matchs, un soir sans match la veille d'un jour de matchs, le lendemain
  du dernier match. Le même outil échoue si une date de la page construite (texte, `data-coup-d-envoi`, `data-fin`,
  `datetime`, `data-jour`) tombe un jour avant l'instant pour lequel elle est construite, ou si une date paraît hors du
  bloc : tenu dans les quatre cas.

![Le tableau du soir dans quatre cas : deux jours de matchs, un soir sans match, après le dernier match](../preuves/b-accueil-soir-quatre-cas-r3.webp)

- **Les chiffres.** Poids au chargement : 174,8 Ko avant, 174,0 Ko après avec le bloc de la page (10,0 Ko compressés),
  174,8 Ko avec le bloc le plus lourd de la capture (10,7 Ko) ; l'écran de démonstration (15 Ko) n'est plus dans le
  premier chargement. Scripts au chargement : 4,4 Ko avant, 12,5 Ko après (b.js et `/accueil.js`). Garde : 37 tenus,
  0 non tenus.
- **Pour la mise en ligne.** Le générateur écrit aujourd'hui ce bloc dans l'`index.html` de la racine ; quand B
  prendra sa place, la page porte les mêmes repères dans le même élément `data-tableau` : il l'y écrira sans rien
  changer au bloc.

### Étape 2 du plan : une salle de fin digne de l'ouverture

- **Ce qui change.** La salle est refaite depuis celle de A (son code est copié dans la scène de B, A n'est pas touché) :
  un plancher de bois à lames, des lambris sous une main courante, un plâtre chaud, un plafond sombre ; sept tables
  rondes de bistrot sous leurs lampes à abat-jour conique, chacune avec son cône de lumière chaude ; des chaises ; un
  comptoir nu contre le mur de droite (rien dessus, rien derrière : ni étagère, ni tireuse, ni bouteille) ; deux appliques
  par mur ; au mur du fond, l'écran du match dans son cadre et les écharpes des deux clubs inventés (Alvène en bandes en
  travers, sarcelle et corail ; Orvèle à rayures, indigo et anis). Des fans de dos, assis ou debout, habillés : chaque
  maille du vêtement a sa teinte, un col, la nuque, des cheveux, des bras, des jambes pour ceux qui sont debout ;
  certains portent l'écharpe de leur club, d'autres un bonnet. La salle est éclairée par ses lampes ; la sarcelle et
  l'indigo n'y viennent que de l'écran (une lumière qui suit la réalisation du match).
- **La fin.** Le regard passe la porte et se pose sur ta table, vide, sous sa lampe, sa chaise tirée, le sous-bock
  posé (un carton rond aux deux couleurs du match d'exemple) ; derrière, les fans et l'écran. « 21:00. Tu y es. » se lit
  dessous. Le temps 4 dit maintenant « Ta table, sa lampe, l'écran du match. »
- **Plus de plaque noire.** Les fenêtres éteintes de l'immeuble du bar (les plaques noires du défilement sur ordinateur)
  ont un voilage à peine éclairé et leur croisée ; la devanture, vue du dedans, a une doublure de bois et de plâtre.
- **Aucune boisson.** Ni verre, ni bouteille, ni tireuse, ni carte, ni rien qui en évoque une, au premier plan comme au
  fond : sur ta table, seulement le sous-bock ; le comptoir est nu.
- **Plus léger.** La salle entière n'est dessinée qu'à l'approche du bar ; de loin, un sol simple suffit derrière les
  vitres.
- **Les images fixes** (refaites depuis la toile, `node .labo/exception/outils/affiches.mjs B`, toutes : l'immeuble du
  bar a changé dans chaque vue) : la porte, 15,0 → 26,5 Ko au téléphone, 20,2 → 25,7 Ko sur ordinateur ; la salle,
  16,3 → 33,3 Ko et 19,9 → 42,6 Ko ; l'affiche du premier écran, 44,3 → 44,0 Ko au téléphone.

| La porte (téléphone) | La salle (téléphone) | La salle (ordinateur) |
|---|---|---|
| ![La porte](../B/img/porte-780x1688.webp) | ![La salle](../B/img/salle-780x1688.webp) | ![La salle sur ordinateur](../B/img/salle-1600x1000.webp) |

- **Les films du défilement** (Playwright, échelle 1, image par image : l'outil pose le défilement, avance la scène de
  1/30 s puis prend la capture ; ils ne peuvent pas saccader et ne disent rien de la fluidité en temps réel ; rendu WebGL
  logiciel ; 25 s, la page défile de 1 à 24 s) : téléphone `../preuves/b-accueil-telephone-defilement-r3.mp4` (1,9 Mo),
  ordinateur `../preuves/b-accueil-ordinateur-defilement-r3.mp4` (2,8 Mo, réencodé en H.264 plus compressé pour tenir sous 4 Mo).

![Bande de 8 images, téléphone](../preuves/b-accueil-telephone-defilement-r3-bande.webp)

![Bande de 8 images, ordinateur](../preuves/b-accueil-ordinateur-defilement-r3-bande.webp)

- **« Réduire les animations »** (l'image fixe de chaque temps, 8 arrêts de haut en bas, `node
  .labo/exception/outils/preuves.mjs calme B …`) : aucune image vide.

![Bande, Réduire les animations](../preuves/b-accueil-telephone-mouvement-reduit-defilement-r3-bande.webp)

- **Les chiffres.** Garde : 37 tenus, 0 non tenus. Poids de la 3D (compressé) : 15,6 → 19,2 Ko. Poids au chargement :
  174,0 → 173,8 Ko. Première seconde (garde, rendu logiciel) : 48,2 → 36,0 images par seconde, au-dessus du plancher
  de 30, mesurées sur une machine chargée par une autre tâche (charge moyenne 1,3 puis 4,4). Défilement (garde, une
  mesure et non une barrière) : médiane 16,7 → 33,3 ms, 5 % les plus lents 33,4 → 50,1 ms. Pour départager la salle et
  la charge de la machine, les deux scènes mesurées tour à tour, dans les mêmes conditions (deux passes chacune) :
  première seconde 49,2 et 47,0 images par seconde avant, 45,2 et 44,0 après ; défilement de 6 s, 248 et 237 images
  avant, 224 et 224 après (médianes 16,7 et 33,3 ms avant, 33,3 et 33,3 après ; 5 % les plus lents 33,4 ms partout) :
  la salle coûte environ une image sur dix, après allègement.
- **Vérifié par un poste à part** (verificateur, sur les images fixes et les bandes) : aucune des sept images (la porte et la salle au téléphone et sur ordinateur, les deux bandes du défilement, la bande de « Réduire les animations ») ne montre ni ne suggère une boisson : ni verre, ni bouteille, ni tireuse, ni étagère, ni carte, au premier plan comme au fond ; pas de score sur l'écran, aucun écusson. Le seul objet sur les tables est le sous-bock. Il juge aussi que « Baro », sur la carte de l'écran de démonstration, peut se lire comme le nom d'un bar : l'écran est donc coupé à la ligne des clubs (étape 7 du plan, plus bas).


### Étape 3 du plan : le premier écran du téléphone, recomposé

- **La phrase.** « À Paris, l'appli Baromatch te trouve un bar qui passe ton match et t'y garde une place. » Elle est
  posée sous le titre, sur un fond de nuit doux (un dégradé sombre qui monte sous le texte, la scène reste visible
  au-dessus), avec dessous « Me prévenir » et « Proposer mon bar », puis « Gratuite · d'abord à Paris · en test sur
  iPhone et Android », la ligne « Exemple · scène imaginée, deux clubs inventés », et le bloc du match du soir.
- **La phrase de marque, « Ton match. Ton bar. Ce soir. »**, ferme la page (au pied, à la place de la question
  répétée) : à 360 × 740, le seul vide entre le titre et la phrase est celui de la devanture du bar, une ligne de plus
  la couvrirait. Le titre du premier écran reste « Ton match passe où ce soir ? Ici. ». C'est le **choix ouvert n° 2 du
  propriétaire** : « Ici. » en titre (ce que montre le laboratoire), ou la phrase de marque en haut.
- **La fenêtre de 21:00 dans le vide.** Le regard du premier écran est un peu relevé et la phrase est descendue sur
  son fond : à 390 × 844, la devanture du bar s'allume entre le bas du titre (279 px) et le haut du fond de la phrase
  (vers 405 px) ; sur les écrans de moins de 780 px de haut, « Ici. » est un peu plus petit pour lui laisser sa place.
  Film du premier écran : `../preuves/b-accueil-telephone-premier-ecran-r3.mp4` (Playwright, image par image, échelle 1,
  5 s, 0,2 Mo ; la vitrine passe à la lumière du match à 0,9 s et l'onde part du bar ; un film image par image ne peut
  pas saccader et ne dit rien de la fluidité réelle ; rendu WebGL logiciel).

![Bande de 8 images, premier écran](../preuves/b-accueil-telephone-premier-ecran-r3-bande.webp)

- **Au premier écran, dans les trois états** (scène allumée, texte à 200 % scène allumée, « Réduire les animations »),
  à 390 × 844 et à 360 × 740 : « Me prévenir » et la ligne « Exemple » sont à l'écran, la pause aussi là où la scène
  bouge, et à 390 × 844 scène allumée le premier match du soir est sous le bouton. Avec le texte agrandi (racine de
  24 px ou plus), le bouton passe avant la phrase et la ligne « Exemple » remonte sous le titre ; l'ordre du code ne
  change pas. `node .labo/exception/outils/premier-ecran.mjs B` (nouvel outil) : 32 tenus sur 32 pour les positions et
  la pause.

| Vue | « Me prévenir » | Ligne « Exemple » | Pause | Premier match |
|---|---|---|---|---|
| 390 × 844, scène allumée | 518→570 px | 635→664 px | 10→54 px | 741→785 px |
| 390 × 844, texte à 200 % | 440→492 px | 327→412 px | 10→54 px | (plus bas) |
| 360 × 740, scène allumée | 412→464 px | 528→557 px | 10→54 px | 634→681 px |
| 360 × 740, texte à 200 % | 515→567 px | 364→487 px | 10→54 px | (plus bas) |
| « Réduire les animations » | comme scène allumée | comme scène allumée | (image fixe, pas de pause) | |

![Trois états, 390 × 844](../preuves/b-accueil-premier-ecran-trois-etats-390x844-r3.webp)

![Trois états, 360 × 740](../preuves/b-accueil-premier-ecran-trois-etats-360x740-r3.webp)

- **La pause ne couvre plus aucun mot.** Au premier écran, elle se range en haut à droite, sur la ligne du logo, où
  aucun mot ne passe ; plus bas, elle flotte en bas à droite et le pied de page a gagné de la marge. La garde a un
  contrôle de plus (38 au lieu de 37) : la page en haut, puis arrêtée sur chaque carte et au pied de page, texte à
  100 % et à 200 %, scène allumée, la boîte de la pause ne touche aucune ligne de texte (12 arrêts). La contre-épreuve
  de l'outil pose la pause sur le texte d'une carte : la même recherche y trouve « Chaque match a déjà la sienne… ».
  Planches, une image par arrêt : `../preuves/b-accueil-cartes-et-pause-390x844-100-r3.webp` et `-200-r3.webp`.
- **Le contraste** de chaque texte posé sur la scène au premier écran, sur l'image la plus claire : la scène avancée
  image par image de 0 à 8 s, toutes les 0,25 s ; les lettres rendues transparentes (leurs ombres et les fonds restent) ;
  sous les lettres (leur masque, plus un pixel autour), le rapport entre la couleur du texte et chaque pixel du fond.
  Pour chaque texte, l'image la plus claire ; le rapport que tiennent 98 % des pixels, puis le pire pixel. Seuil 4,5:1,
  3:1 pour le grand titre. Tout tient.

| Texte | 390 × 844 | 360 × 740 |
|---|---|---|
| Titre, la question (grand) | 15,8:1 (pire 9,9) | 14,7:1 (pire 9,8) |
| Titre, « Ici. » (grand) | 11,5:1 (pire 4,5) | 9,6:1 (pire 3,8) |
| La phrase | 16,6:1 (pire 11,9) | 15,0:1 (pire 12,2) |
| « Proposer mon bar » | 12,1:1 (pire 11,4) | 14,9:1 (pire 14,2) |
| « Gratuite · d'abord à Paris… » | 11,3:1 (pire 10,9) | 10,4:1 (pire 9,0) |
| « Exemple · scène imaginée… » | 17,5:1 (pire 17,3) | 17,4:1 (pire 17,4) |
| Le bloc du match | 12,3:1 (pire 12,3) | 12,3:1 (pire 12,2) |
| Le menu | 15,5:1 (pire 15,2) | 15,1:1 (pire 10,3) |

- **Le menu.** « Pour les bars » et « Presse » mènent aux pages en ligne, `/pour-les-bars.html` et `/presse.html` : B
  n'a pas encore les siennes (la page des bars de B est l'étape 6 du plan, la première coupée si le temps manque).
- **Les bars sur l'accueil.** Au temps 2, sous les bars près de toi : « Tu tiens un bar ? », « Les fans du coin qui
  cherchent ton match te trouvent, et tu sais qui vient avant le coup d'envoi. Gratuit pendant le lancement. », puis
  « Proposer mon bar ».
- **L'écran de démonstration du temps 3** est maintenant coupé à la ligne des clubs : au-dessus, le mot « Baro » de
  l'en-tête de l'écran pouvait se lire comme le nom d'un bar.
- **Un soir sans match**, la ligne dit « Aucun match annoncé ce soir. ».
- **Les images fixes** du premier écran refaites (`node .labo/exception/outils/affiches.mjs B --seulement=ici`) :
  téléphone 44,0 → 42,8 Ko, ordinateur 74,9 Ko. Captures refaites (`node .labo/exception/outils/preuves.mjs captures
  B`) : `../preuves/b-accueil-390-r3.webp`, `-1440-r3`, `-390-texte-200-r3`, `-390-mouvement-reduit-r3`,
  `-390-sans-webgl-r3`.
- **Les chiffres** (garde, 38 contrôles, rendu WebGL logiciel) : poids au chargement 173,8 → 173,5 Ko ; scripts au
  chargement 12,5 → 12,7 Ko ; première seconde 41,3 images/s ; défilement, médiane 33,3 ms, 5 % les plus lents 50,0 ms.


### Étape 4 du plan : le geste « Maintiens », greffé

- **Ce qui change.** La carte 3 dit « Garde ta place. » (le titre de A) et « Dans l'appli, ce geste garde ta place.
  Ici, c'est un exemple. », avec le bouton « Maintiens pour garder ta place ». Tenu 0,9 s, la place est gardée : le
  bord ambre du bouton s'éteint (« Place gardée »), le message dit « Place gardée. Exemple : rien n'est réservé. », et
  la lampe de ta table, la plus proche, devant l'écran du match, passe à l'ambre : sa lumière, son cône, son halo. Au
  clavier et au lecteur d'écran, un appui suffit (Espace ou Entrée). Avec « Réduire les animations », l'appui garde
  tout de suite (l'image fixe ne change pas).
- **Jamais deux ambres.** La lampe ne s'allume qu'une fois l'ambre du bouton parti ; et tant qu'un bouton ambre
  (« Me prévenir ») est à l'écran, la lampe garde sa lumière chaude.
- **Pas de conflit avec la page en ligne.** Le bouton porte `data-garde`, pas `data-maintiens` : `/accueil.js`, que B
  charge pour le tableau du soir, ne le prend pas.
- **Les preuves** (`node .labo/exception/outils/maintiens.mjs B`, nouvel outil : 12 tenus sur 12) :
  - le film en temps réel, `../preuves/b-accueil-maintiens-temps-reel-r3.mp4` (0,3 Mo) : enregistré par Playwright
    (`recordVideo`), échelle 1, 390 × 844, scène allumée, le bouton vraiment tenu 1 s par le pointeur du script puis
    relâché ; la cadence du film suit celle de la machine (rendu WebGL logiciel) : il peut saccader, il montre le geste,
    pas la fluidité ;
  - la bande, 8 images du film de 0,6 à 1,3 s après l'appui ; l'instant de l'appui est retrouvé dans le film (l'image
    où le bord du bouton quitte l'ambre, 0,9 s après l'appui) : les trois premières montrent le bouton qui se remplit,
    lampe chaude ; les cinq suivantes « Place gardée », bouton éteint, la lampe de ta table ambre ;
  - pendant l'appui, l'état lu toutes les 40 ms environ (48 relevés) : place gardée à 0,97 s ; avant cela, lampe à
    0,0 % d'ambre au plus ; lampe à 100 % à 2,6 s ;
  - au clavier : un appui sur Espace garde la place, un appui sur Entrée aussi (page rechargée), message dit, lampe à
    100 % ;
  - la place gardée, la page arrêtée en haut, sur chaque carte et au pied : là où « Me prévenir » est à l'écran
    (en haut, au temps 4, au pied), la lampe est à 0 % ; ailleurs, à 100 %.

![Bande de 8 images, le geste tenu](../preuves/b-accueil-maintiens-temps-reel-r3-bande.webp)

- **Les chiffres** (garde, 38 tenus, rendu WebGL logiciel) : « une seule ambre pleine par vue » tenu ; poids au
  chargement 173,5 → 174,4 Ko ; scripts au chargement 12,7 → 14,5 Ko (b.js et `/accueil.js`, seuil 16 Ko) ; première
  seconde 46,0 images/s ; défilement, médiane 33,2 ms.


### Étape 5 du plan : un seul monde d'exemple

- **Ce qui change.** La vitrine du bar, l'onde qui en part et l'écran du match prennent les couleurs exactes des écrans
  de l'appli : Alvène sarcelle (#0F8B7E), Orvèle indigo (#3A3FA8), poussées en lumière pour briller la nuit (avant : une
  sarcelle et un indigo plus clairs, voisins mais pas les mêmes). Les écharpes avaient déjà les deux couleurs de chaque
  club et leurs motifs (Alvène en bandes en travers, sarcelle et corail ; Orvèle à rayures, indigo et anis), le
  sous-bock aussi.
- **L'écran de démonstration** du temps 3 est l'écran publié `/img/appli/en-retard-600.webp`, tel quel (aucune retouche,
  aucun écran nouveau), dans son cadre « Écran de démonstration », chargé après la page, coupé à la ligne des clubs.
- **Côte à côte** (`node .labo/exception/outils/un-monde.mjs B`, nouvel outil, tout tenu) : la vitrine du premier écran,
  la salle, puis l'écran de l'appli tel que B le montre à 390 px (échelle 2, comme un téléphone) : mêmes noms
  (Alvène – Orvèle, 21:00), mêmes couleurs, mêmes motifs ; l'écran se lit.

![La scène et l'écran de l'appli, côte à côte](../preuves/b-un-seul-monde-scene-et-ecran-r3.webp)

- **L'ambre de l'écran** (la puce « 10 min ») et celui du bouton « Maintiens » ne partagent jamais une vue de
  390 × 844 : 1 025 px entre le bas de l'écran et le haut du bouton (907 px avec le texte à 200 %, 1 256 px à
  1440 × 900).
- **Un écart, signalé et non corrigé ici** : la liste des clubs d'exemple du générateur d'insignes du site décrit
  Alvène « à rayures », avec le code « ALV » ; les écrans de l'appli montrent Alvène en bandes en travers, avec
  « AVN ». Le laboratoire suit les écrans de l'appli ; le générateur n'est pas touché.
- **Les images fixes**, toutes refaites (`node .labo/exception/outils/affiches.mjs B`) : premier écran 42,8 et 74,9 Ko,
  toits 41,8 et 70,7 Ko, vitrine 21,0 et 51,6 Ko, porte 26,5 et 25,5 Ko, salle 33,5 et 42,6 Ko (téléphone, ordinateur).


### Étape 7 du plan : la tête finale (l'étape 6, « Pour les bars » de B, est coupée)

- **`main` fusionné** une dernière fois, sans conflit (robots.txt et un test, rien sous `.labo/`) ; le bloc du soir de B
  est identique, octet pour octet, à celui de l'accueil.
- **« Pour les bars » de B n'est pas faite** dans cette reprise (la dernière étape du plan, la première à couper) : le
  menu de B mène à la page en ligne. Rien de neuf sur l'après-lancement (choix ouvert n° 3 du propriétaire).
- **Films de tout l'accueil** (Playwright, échelle 1, image par image : l'outil pose le défilement, avance la scène de
  1/30 s puis prend la capture ; ils ne peuvent pas saccader et ne disent rien de la fluidité réelle ; rendu WebGL
  logiciel ; 25 s, la page défile de 1 à 24 s) : téléphone `../preuves/b-accueil-telephone-defilement-r3.mp4` (1,7 Mo),
  ordinateur `../preuves/b-accueil-ordinateur-defilement-r3.mp4` (2,9 Mo, réencodé en H.264 plus compressé pour tenir
  sous 4 Mo) ; leurs bandes de 8 images, `-bande.webp`.
- **Captures** (`node .labo/exception/outils/preuves.mjs captures B`) : 390, 1440, texte à 200 %, « Réduire les
  animations », sans WebGL (`../preuves/b-accueil-*-r3.webp`).
- **Garde** : 38 tenus, 0 non tenus ; poids au chargement 174,4 Ko (seuil 180) ; scripts au chargement 14,5 Ko (seuil
  16) ; plus gros affichage 896 ms contre 1 660 ms pour l'accueil d'aujourd'hui (médianes de 3, 4G lente et processeur
  ÷4 émulés) ; première seconde 35,0 images/s, défilement médiane 33,4 ms, 5 % les plus lents 66,6 ms (rendu logiciel,
  machine partagée).
- **Suites** `concurrent`, `documents-publics`, `marque`, `police`, `insignes`, `confidentialite-verite`,
  `appli-en-test`, trois fois de suite : 1 018 passés chaque fois.
- **Lighthouse téléphone** (`node .labo/exception/outils/phare.mjs 3`, trois passages, médianes, réglages de
  `tests/outils/lighthouse.mjs`, rendu sans carte graphique ; le serveur local ne compresse pas) :

| Page | Performance | Accessibilité | Plus gros affichage | Blocage | CLS | Total | Scripts |
|---|---|---|---|---|---|---|---|
| L'accueil d'aujourd'hui | 95 | 100 | 2 708 ms | 0 ms | 0 | 288,1 Ko | 15,3 Ko |
| B, comme livrée (fin de la reprise 3) | 98 | 100 | 2 262 ms | 12 ms | 0 | 321,4 Ko | 70,2 Ko |
| B, 3D forcée en rendu logiciel | 69 | 100 | 2 478 ms | 2 926 ms | 0 | 321,4 Ko | 70,2 Ko |

  B comme livrée perd un point sur le chiffre du dossier (99 → 98) : le plus gros affichage passe de 2 032 à 2 262 ms
  et le blocage de 0 à 12 ms (le vrai bloc du soir, le geste, l'écran de démonstration ; scripts 47,8 → 70,2 Ko,
  `/accueil.js` compris) ; en tête des audits sous 90, la durée de cache (le serveur local sert 600 s). La 3D forcée
  reste à 69, comme avant la reprise : le rendu logiciel de Lighthouse n'est pas celui d'un téléphone.

## La fiche de marque

- **Le mot-symbole.** Le mot-symbole de nuit (le verre de lumière à la place du o), tel quel, en haut à gauche sur la
  ville : 128 px de large au téléphone, 150 px sur ordinateur.
- **L'échelle des titres.** Un seul titre en deux temps. La question en Bricolage Grotesque 700, de 1,375 à 2,25 rem
  (2,63 sur ordinateur), interligne 1,12 ; la réponse « Ici. » en 800, de 6 à 11 rem au téléphone (14 rem sur
  ordinateur), interligne 0,86, approche −0,055 em. La phrase en 500, 1,125 rem (1,31 sur ordinateur) ; les étiquettes
  en 600, 0,81 rem.
- **Où paraît l'ambre.** Au premier écran, sur un seul objet : le bouton « Me prévenir ». La vitrine du bar n'est pas
  ambre : elle porte les couleurs du match (la sarcelle d'Alvène, l'indigo d'Orvèle). Les fenêtres des immeubles ont la
  lumière chaude d'une maison, jamais l'ambre de la marque. L'écran de démonstration garde ses propres marques ambre (le choix « 10 min ») : son temps
  est assez haut pour qu'elles ne partagent jamais une vue avec l'ambre de la page.
- **Les images.** Une vraie scène 3D, de nuit, vue d'en haut comme une maquette éclairée : un carrefour de Paris, ses
  immeubles à pan coupé, toits de zinc, souches de cheminées, balcons filants, fenêtres allumées, lampadaires, passages
  piétons, passants. Une seule vitrine brille aux couleurs du match : le bar, anonyme, sans nom ni adresse. Aucune
  photo, aucune boisson. Au temps « Ta place », l'appli dans son cadre de verre : l'écran « Ta soirée » publié (Alvène –
  Orvèle à 21:00, la place gardée jusqu'à 21:30), coupé sous sa première ligne, « Écran de démonstration » sur le bord
  du cadre, jamais sur l'écran ; 300 px de large au téléphone, 280 px sur ordinateur. Aucun autre écran, rien d'inventé.
- **La signature de mouvement.** « La ville répond », au coup d'envoi : à l'arrivée, une fois, la vitrine attend
  sous la lumière chaude de sa salle, comme les fenêtres voisines ; 0,9 s plus tard (21:00 dans l'histoire), la
  lumière du match la remplace en un quart de seconde, avec un éclat, et une onde aux deux couleurs du match part du
  bar sur le pavé pendant que le regard se pose (3 s). C'est dit en mots aux lecteurs d'écran ; la pause l'arrête
  aussi ; l'image fixe montre la vitrine déjà allumée. Ensuite la vitrine vit au rythme d'une réalisation de match, des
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

Ces captures sont prises dans un écran de 390 × 844 sans barres de navigateur. Sur un vrai téléphone, les barres
raccourcissent l'écran (environ 660 px de haut sur un iPhone de 390 px). Mesuré à 360 × 740 : le premier écran fait
799 px ; « Me prévenir » reste visible, « Exemple » et Pause passent juste dessous (pas encore corrigé).

**Le film du premier écran** (téléphone 390 × 844, 9 s) : `../preuves/b-accueil-telephone-premier-ecran.mp4`. Fait avec
Playwright à l'échelle 1, sans ralentissement du processeur, image par image (30 images par seconde exactes : l'outil
avance la scène de 1/30 s puis prend la capture ; en film, la boucle du navigateur ne tourne pas du tout) ; il ne peut
donc pas saccader, et ne dit rien de la fluidité en temps réel, mesurée plus bas. Rendu WebGL logiciel (SwiftShader).
Rien n'a été simplifié pour le film. Il montre le coup d'envoi : de 0 à 0,9 s la vitrine attend sous la lumière
chaude de la salle, puis la lumière du match s'allume et l'onde part ; l'écran de l'appli reste immobile, à droite.

![Bande de 8 images du film](../preuves/b-accueil-telephone-premier-ecran-bande.webp)

## Le défilement de l'accueil

Sous le premier écran, quatre temps, un écran chacun. La ville reste collée dessous et le regard descend avec la page,
en vraie 3D écrite à la main : il plonge des toits vers la vitrine, passe la porte du pan coupé et s'arrête dans la
salle. Son chemin ne passe que par le ciel, la place, les rues, puis la porte : il ne traverse aucun mur. Près de la
porte et dans la salle, ni balancement ni main.

1. **Ton match** · « Ton match a sa page. » Les toits se rapprochent du coin allumé. « Chaque match a déjà la sienne, avec son
   heure. Ceux de la semaine sont tous là. » et « Voir les matchs » ; le vrai match du soir est au premier écran.
2. **La ville répond** · « Un bar le passe. » Le regard descend dans la rue, devant la seule vitrine allumée (jamais un
   nuage de bars). « Baromatch cherche ses premiers bars à Paris : pour eux, c'est gratuit pendant le lancement », et
   « Proposer mon bar ».
3. **Ta place** · « Garde ta place. » Sur le pas de la porte, la salle et son écran dans l'encadrement. Depuis la
   reprise 3, le geste « Maintiens » de A : tenu 0,9 s, l'ambre passe du bouton à la lampe de ta table (voir l'étape 4
   du plan, plus haut).
4. **Coup d'envoi** · « 21:00. Tu y es. » Dans la salle chaude : le regard se pose sur ta table, vide, sous sa lampe ;
   derrière, des fans de dos et l'écran du match.
   « Me prévenir », seule ambre de la vue.

Sans 3D, et avec « Réduire les animations », l'image fixe suit chaque temps (les toits, la vitrine, la porte, la
salle). Chacune vient de la toile elle-même et ne se charge qu'à l'arrivée de son temps au milieu de l'écran, jamais
avec la page (huit images, de 11 à 71 Ko). La pause se range en haut à droite au premier écran, puis flotte en bas à droite tant que la scène est à l'écran
(reprise 3).

**Les deux films** : Playwright à l'échelle 1, image par image (l'outil pose le défilement, avance la scène de 1/30 s,
puis prend la capture ; la boucle du navigateur ne tourne pas), rendu WebGL logiciel. Ils ne peuvent donc pas
saccader, et ne disent rien de la fluidité en temps réel, mesurée par la garde. 25 s, la page défile de 1 à 24 s.

- Téléphone 390 × 844 : `../preuves/b-accueil-telephone-defilement.mp4` (1,6 Mo)

![Bande de 8 images, téléphone](../preuves/b-accueil-telephone-defilement-bande.webp)

- Ordinateur 1440 × 900 : `../preuves/b-accueil-ordinateur-defilement.mp4` (2,3 Mo, réencodé en H.264 plus compressé pour tenir sous 4 Mo)

![Bande de 8 images, ordinateur](../preuves/b-accueil-ordinateur-defilement-bande.webp)

**La garde sur la page entière** : 37 tenus, 0 non tenus. Défilement (une mesure, pas une barrière ; échelle 1, processeur ÷4,
rendu logiciel, 3D allumée) : médiane 16,7 ms, 5 % les plus lents 33,3 ms, 341 images, 4,3 écrans, scène vivante.

## Les chiffres (garde du laboratoire, `node .labo/exception/outils/garde.mjs B accueil`)

Chromium headless de la machine, rendu WebGL logiciel (SwiftShader) pour tout ce qui touche la scène. Résultat : 37
tenus, 0 non tenus (depuis l'étape 4, la garde contrôle aussi le CLS une fois la scène allumée et mesure le défilement).

| Contrôle | B, premier écran | Seuil |
|---|---|---|
| Poids au chargement, avant la 3D (texte en gzip, police comprise) | 174,8 Ko, 6 requêtes (dont l'écran de l'appli, 15 Ko) | 180 Ko |
| Scripts au chargement (non compressés) | 4,4 Ko | 16 Ko |
| Poids de la 3D, scène comprise (compressé) | 15,6 Ko (l'écran du match compris) | à dire |
| Image fixe (l'affiche, plus gros affichage) | 44,2 Ko au téléphone (780 × 1688), 75,3 Ko sur ordinateur (1600 × 1000) | dans le poids |
| Plus gros affichage, 4G lente et processeur ÷4 émulés (médiane de 3) | 776 ms (l'accueil d'aujourd'hui : 1 496 ms, mesuré pareil) | pas plus lent qu'aujourd'hui |
| CLS | 0 | 0 |
| Première seconde de la scène, échelle 1 | 53,0 images/s (rendu logiciel) | 30, sinon l'image fixe |
| Replis vers l'image fixe | mouvement réduit, économie de données, deviceMemory 2, sans WebGL, première seconde sous 30 images/s : tous tenus | tous |
| Arrêts | pause au clavier, hors écran, onglet caché : 0 image en 1 s | 0 |
| Échelle de dessin | écran à l'échelle 3 : toile à l'échelle 2 | Math.min(dpr, 2) |
| Texte à 200 %, cibles 44 px, une ambre par vue, axe WCAG A et AA, « Me prévenir » au 7e arrêt du clavier | tenus | tous |

**Lighthouse téléphone** (trois passages, médianes ; réglages de `tests/outils/lighthouse.mjs` ; `node .labo/exception/outils/phare.mjs`, rapports hors du dépôt). Le serveur local ne compresse pas : « total » et « scripts » sont non compressés (la scène : 14 Ko compressés). Ces trois lignes datent d'avant l'écran de l'appli et le coup d'envoi : pas refaites depuis.

| Page | Performance | Accessibilité | Plus gros affichage | Blocage | CLS | Total | Scripts |
|---|---|---|---|---|---|---|---|
| L'accueil d'aujourd'hui | 95 | 100 | 2 710 ms | 0 ms | 0 | 287,1 Ko | 15,3 Ko |
| B, comme livrée (l'accueil entier, à la fin de la reprise) | 99 | 100 | 2 032 ms | 0 ms | 0 | 238,8 Ko | 47,8 Ko |
| B, 3D forcée en rendu logiciel (mesure d'avant la reprise, pas refaite) | 69 | 100 | 1 953 ms | 5 416 ms | 0,020 (corrigé : 0) | 210,2 Ko | 42,4 Ko |

« Comme livrée » : Lighthouse n'a pas de carte graphique ; la page lit le nom du rendu, voit un rendu logiciel et garde l'image fixe, comme pour un visiteur sans carte graphique. « 3D forcée » (`?preuve`) : ce qui coûte, c'est le blocage (total-blocking-time, puis interactive et max-potential-fid) ; chaque image de la scène attend le rendu logiciel sur le fil principal, temps que la simulation multiplie par 4. Sur un téléphone avec sa puce graphique, ce temps-là n'existe pas : à vérifier sur un vrai téléphone. La 3D est demandée vers 80 ms (observé, sans ralentissement).

**Défilement** (une mesure, pas une barrière ; échelle 1, processeur ÷4, rendu logiciel, 3D allumée) : toute la page, premier écran et quatre temps : médiane 16,7 ms, 5 % les plus lents 33,3 ms, 341 images, 4,3 écrans, scène vivante.

## Le plan de recherche (l'accueil)

- **Titre** (54 caractères) : « Baromatch — Trouve où passe ton match ce soir, à Paris ». Il dit ce que fait l'appli ;
  il ne promet aucun bar (l'audit : un titre ne promet des bars que si la page en montre).
- **Description** (131 caractères) : « Ton match passe où ce soir ? Baromatch, l'appli gratuite qui te trouve un bar qui le
  passe, à Paris. En test sur iPhone et Android. »
- **Un seul h1** : « Ton match passe où ce soir ? Ici. », en vrai texte dans le HTML ; la phrase qui suit dit le
  nom, l'appli et Paris ; la scène est décrite en mots (texte lu par les lecteurs d'écran), jamais dans une image seule.
- **Liens internes** : les matchs, Pour les bars (au menu et par « Proposer mon bar »), Presse, À propos, la liste d'attente
  (`/#attente`), la Confidentialité, les mentions légales.
- **Données structurées** : à la mise en ligne, celles de l'accueil d'aujourd'hui restent telles quelles ; rien d'ajouté
  qui ne soit vrai. Le laboratoire n'en porte aucune (noindex).
- **Vérifié contre l'audit SEO d'octobre** : texte réel dans le HTML, un h1, titre de 15 à 60 caractères, description de
  70 à 155, aucune promesse de bar, rien d'un autre site au chargement.

## Les six critères, les dix règles, les trois secondes

Une critique à froid (un poste à part, sur les captures du téléphone regardées d'abord seules, puis le code), avant ses corrections. Barre : 9 partout.

| Plaisir | Interaction | Innovation | Visuel et graphisme | Inclusivité | Impact |
|---|---|---|---|---|---|
| 7 | 6 | 7 | 7 | 7 | 6 |

Aucun 9 : la barre n'est pas atteinte.

**Les dix règles** :
1, tenue (13 mots) mais trop basse (corrigé : la phrase monte sous le titre) · 2, tenue · 3, tenue · 4, tenue · 5, tenue · 6, non tenue (le regard tourne autour de la ville, sans pas de la soirée ; corrigé ensuite : le coup d'envoi) · 7, non tenue (Alvène et Orvèle n'étaient qu'une lueur ; corrigé : leur match et leurs insignes sous « Ici. » ; corrigé ensuite : l'écran « Ce soir » de l'appli dans son cadre) · 8, tenue · 9, non tenue (Lighthouse 69 avec la 3D forcée, CLS 0,020 ; comme livrée : 99, CLS 0) · 10, non tenue (« J'ai un bar » ; corrigé).

**Les trois secondes** (ce que c'est / pour qui / quoi faire) :
fan : juste, juste, juste · patron de bar : juste, juste, juste · marque : juste, absent, absent (voulu : aucune place de partenaire) · passant : absent, juste, juste (que c'est une appli ne se lisait que dans la phrase du bas ; corrigé : elle monte sous « Ici. »).

**Corrigé après la critique** : le match que la vitrine passe (« Alvène – Orvèle · 21:00 », « Exemple », leurs insignes aux couleurs de la lueur) ; la phrase de l'appli sous le titre ; le contraste du texte sur les façades claires ; les flèches du clavier tournent le quartier (dit dans la description de la scène) ; « Proposer mon bar » ; « Exemple · scène imaginée, deux clubs inventés » ; la pause qui garde sa place (le CLS de 0,020 venait d'elle) ; la 3D qui refuse le rendu logiciel.

**Corrigé ensuite** (après la première critique ; les notes ci-dessus datent d'avant) : le coup d'envoi (la vitrine passe de la lumière d'attente à celle du match, une fois, à l'arrivée) ; l'écran « Ce soir » de l'appli dans son cadre de verre, au premier écran.

**Critique à froid neuve, à la reprise** (un poste à part, qui n'a eu que les captures, les films, les bandes et ces fichiers, jamais le raisonnement de qui construit ; elle a vu tout le défilement). Barre : 9 partout.

| Plaisir | Interaction | Innovation | Visuel et graphisme | Inclusivité | Impact |
|---|---|---|---|---|---|
| 7 | 6 | 7 | 6 | 6 | 7 |

Aucun 9 : la barre n'est toujours pas atteinte.

**Les dix règles** : 1, 3, 4, 7, 8 tenues · 2, tenue de peu (l'écran publié de l'appli garde ses propres marques ambre à côté de « Me prévenir ») · 5, tenue en partie · 6, non tenue à l'arrivée (l'écran du match restait vide, d'un cyan uni) · 9, **non tenue avec la scène** (Lighthouse bas quand la 3D tourne en rendu logiciel ; comme livrée, la page garde l'image fixe sans carte graphique) · 10, tenue.

**Les trois secondes** (ce que c'est / pour qui / quoi faire) : fan, patron de bar, passant : juste, juste, juste · marque : juste, absent, absent (voulu).

**Corrigé après elle** : l'écran du match n'est plus vide : la pelouse, ses lignes et les vingt-deux joueurs en place au coup d'envoi, sans score (scène et images fixes) ; la pause passait sous la carte du temps suivant, elle passe au-dessus.

**Pas corrigé à l'époque** (repris à la troisième passe, étape 2 du plan, plus haut) : la salle restait nue (murs orange unis, sol bleu uni, fans sans matière, ni lampes ni écharpes) ; sur ordinateur, des formes noires de fenêtres balaient une image du défilement ; l'écran publié de l'appli nomme les bars de démonstration de l'appli. « Pour les bars » et la presse ne sont pas faits pour B ; « Exemple » et Pause tombent sous le premier écran d'un téléphone court (799 px de haut).

## Ce qui est vrai, ce qui est « Exemple »

- **Vrai** : Baromatch est une appli gratuite, en test sur iPhone et Android, d'abord à Paris ; elle sert à trouver un bar
  qui passe un match et à y garder une place ; « Me prévenir » mène à la vraie liste d'attente de l'accueil. Le tableau du
  premier écran est vrai : c'est le bloc que le robot écrit sur l'accueil d'aujourd'hui (le prochain soir de matchs, le
  temps qui reste, la semaine), sans dire qu'un bar passe un match quand aucun ne l'annonce.
- **Exemple** (dit à l'écran : « Exemple · scène imaginée, deux clubs inventés ») : le quartier, le bar (anonyme,
  jamais nommé, sans adresse, le seul allumé aux couleurs d'un match : jamais un nuage de bars), sa salle, ses fans en
  silhouette, les passants, Alvène et Orvèle, et le chemin du regard jusqu'à l'écran de la salle.
- **Écran de démonstration** (dit sur le bord du cadre) : l'écran « Ta soirée » de l'appli, publié sur le site, coupé
  sous sa première ligne (« Ce soir · coup d'envoi 21:00 ») pour qu'aucun « ce soir » de démonstration ne voisine avec le
  vrai tableau. Ses données sont celles de la démo de l'appli : Alvène – Orvèle à 21:00, la place gardée jusqu'à 21:30.
  Il ne nomme aucun bar de démonstration.
- **Une question au propriétaire** : B garde tout l'accueil dans la nuit. C'est une proposition ; rien ne part en ligne
  sans son oui.

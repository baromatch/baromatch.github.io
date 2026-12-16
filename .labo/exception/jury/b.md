# Direction B — « Ici. »

Dossier du jury, à lire à froid. Tout ce qui est montré ici vit dans le laboratoire (`.labo/exception/B/`, noindex,
lié de nulle part) ; rien n'est en ligne. État : l'accueil entier. Le premier écran (l'écran de l'appli dans son cadre, le coup d'envoi), puis le défilement
en quatre temps qui plonge des toits dans la salle du bar ; sa scène 3D, une image fixe par temps, ses films et sa garde.
Pas encore faits : « Pour les bars », la presse.

## La fiche de marque

- **Le mot-symbole.** Le mot-symbole de nuit (le verre de lumière à la place du o), tel quel, en haut à gauche sur la
  ville : 128 px de large au téléphone, 150 px sur ordinateur.
- **L'échelle des titres.** Un seul titre en deux temps. La question en Bricolage Grotesque 700, de 1,375 à 2,25 rem
  (2,63 sur ordinateur), interligne 1,12 ; la réponse « Ici. » en 800, de 6 à 11 rem au téléphone (14 rem sur
  ordinateur), interligne 0,86, approche −0,055 em. La phrase en 500, 1,125 rem (1,31 sur ordinateur) ; les étiquettes
  en 600, 0,81 rem.
- **Où paraît l'ambre.** Au premier écran, sur un seul objet : le bouton « Me prévenir ». La vitrine du bar n'est pas
  ambre : elle porte les couleurs du match (la sarcelle d'Alvène, l'indigo d'Orvèle). Les fenêtres des immeubles ont la
  lumière chaude d'une maison, jamais l'ambre de la marque. L'écran de démonstration garde, à sa petite échelle, les
  marques ambre de l'appli elle-même (« Changer », deux filtres, la jauge de chaque bar) ; aucun autre élément de la
  page n'est ambre.
- **Les images.** Une vraie scène 3D, de nuit, vue d'en haut comme une maquette éclairée : un carrefour de Paris, ses
  immeubles à pan coupé, toits de zinc, souches de cheminées, balcons filants, fenêtres allumées, lampadaires, passages
  piétons, passants. Une seule vitrine brille aux couleurs du match : le bar, anonyme, sans nom ni adresse. Aucune
  photo, aucune boisson. Au premier écran, l'appli dans son cadre de verre : l'écran « Ce soir » publié sur À propos
  (Alvène – Orvèle à 21:00, le même match d'exemple), « Écran de démonstration » sur le bord du cadre, jamais sur
  l'écran. Au téléphone, 105 px de large, à droite sous le match, à côté du coin allumé ; sur ordinateur, 216 px, à
  droite du coin allumé. Aucun autre écran, rien d'inventé.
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

1. **Ton match** · « Ton match a sa page. » Les toits se rapprochent du coin allumé. Un vrai match, copié du tableau
   généré de l'accueil d'aujourd'hui avec sa date, et « Voir les matchs ».
2. **La ville répond** · « Un bar le passe. » Le regard descend dans la rue, devant la seule vitrine allumée (jamais un
   nuage de bars). « Baromatch cherche ses premiers bars à Paris : pour eux, c'est gratuit pendant le lancement », et
   « Proposer mon bar ».
3. **Ta place** · « Une place t'attend. » Sur le pas de la porte, la salle et son écran dans l'encadrement. B dit la
   place en mots ; il n'a pas de geste « Maintiens » (celui de A) : aucune ambre dans cette vue.
4. **Coup d'envoi** · « 21:00. Tu y es. » Dans la salle, la nuit : l'écran du match au mur du fond, des fans de dos.
   « Me prévenir », seule ambre de la vue.

Sans 3D, et avec « Réduire les animations », l'image fixe suit chaque temps (les toits, la vitrine, la porte, la
salle). Chacune vient de la toile elle-même et ne se charge qu'à l'arrivée de son temps au milieu de l'écran, jamais
avec la page (huit images, de 11 à 71 Ko). La pause flotte en bas à droite tant que la scène est à l'écran.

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

**Pas corrigé** (faute de budget ; c'est le défaut bloquant qu'elle a nommé, en partie seulement levé) : la salle reste nue (murs orange unis, sol bleu uni, fans sans matière, ni lampes ni écharpes) ; sur ordinateur, des formes noires de fenêtres balaient une image du défilement ; l'écran publié de l'appli nomme les bars de démonstration de l'appli. « Pour les bars » et la presse ne sont pas faits pour B ; « Exemple » et Pause tombent sous le premier écran d'un téléphone court (799 px de haut).

## Ce qui est vrai, ce qui est « Exemple »

- **Vrai** : Baromatch est une appli gratuite, en test sur iPhone et Android, d'abord à Paris ; elle sert à trouver un bar
  qui passe un match et à y garder une place ; « Me prévenir » mène à la vraie liste d'attente de l'accueil. Le match du
  premier temps est vrai : copié du tableau généré de l'accueil d'aujourd'hui (jeudi 17 décembre, Monaco – Lincoln Red
  Imps à 21:00 ; la semaine : 61 matchs), sans dire qu'un bar le passe.
- **Exemple** (dit à l'écran : « Exemple · scène imaginée, deux clubs inventés ») : le quartier, le bar (anonyme,
  jamais nommé, sans adresse, le seul allumé aux couleurs d'un match : jamais un nuage de bars), sa salle, ses fans en
  silhouette, les passants, Alvène et Orvèle, et le chemin du regard jusqu'à l'écran de la salle.
- **Écran de démonstration** (dit sur le bord du cadre) : l'écran « Ce soir » de l'appli, tel que publié sur À propos.
  Ses données sont celles de la démo de l'appli : Alvène – Orvèle à 21:00 en Coupe des Faubourgs, deux bars de démo aux
  noms inventés et leurs places. Ces deux bars ne sont pas le bar de la scène, qui reste anonyme.
- **Une question au propriétaire** : B garde tout l'accueil dans la nuit. C'est une proposition ; rien ne part en ligne
  sans son oui.

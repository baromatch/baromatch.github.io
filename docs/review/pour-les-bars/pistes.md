# Les deux pistes et le jury : les consignes

Les consignes données aux deux constructeurs (chacun dans sa propre copie du site, sur une branche locale partie de
`main`, avec son propre port) et au jury. Elles s’ajoutent au cahier des charges commun (`cahier.md`, dans ce dossier),
qui ne se négocie pas. Deux précisions ont suivi le départ : (1) garder le titre h1 choisi par le fondateur, mot pour
mot, en deux lignes (« Les soirs de match, » / « ton bar sur Baromatch. »), et ne changer ni le titre de l’onglet, ni la
description, ni les balises de partage (une autre idée de titre va seulement dans la note) ; (2) ne pas toucher à
`styles.css` ni à `generateur/` (partagés, une autre mission les change), viser un HTML brut sous 73 000 octets, et le
mouvement de la marque : « tout coule, rien ne glisse », transform et opacity seulement, en mouvement réduit des images
fixes et de courts fondus.

## Piste A : « La salle s’allume » (port 4181)

Le soir du match, raconté par la salle elle-même. Le patron ne lit pas un tableau de bord : il voit son bar se remplir,
de nuit, jusqu’au coup d’envoi, et il comprend sans un mot : des fans ont gardé leur place, ils arrivent, la porte les
valide, et le reste de la salle reste à lui.

- Le premier écran : à gauche (ordinateur) ou en haut (téléphone), le titre, le bénéfice (« Sache qui vient avant le
  coup d’envoi. » ou mieux, vrai et court), une ligne qui explique (les fans gardent leur place dans ton bar sur
  l’appli ; tu choisis combien de places tu ouvres ; le reste de ta salle reste à toi), « Gratuit pendant le lancement,
  sans engagement. » en gras, le bouton « Proposer mon bar », le lien de l’affiche gratuite, le délai, la phrase anglaise
  et l’état. À droite (ordinateur) ou juste dessous (téléphone) : la salle, de nuit, une vraie illustration (un bar vu
  de trois quarts, en SVG ou en perspective CSS, ses écrans au mur avec un terrain générique sans aucun logo, le
  comptoir, la porte, les tables et leurs places ; une horloge). L’image qui fait s’arrêter : la lumière, la matière,
  les ombres, la profondeur. Une scène, pas un schéma.
- La soirée qui se joue : une fois à l’écran, l’heure avance seule de 18:00 à 21:00 (8 s au plus, une fois, avec un
  bouton pause) ; les places ouvertes s’allument, les places gardées se remplissent d’ambre, les arrivées validées
  s’éclairent, les clients sans réservation entrent aussi ; une phrase par moment. Deux ou trois chiffres au plus, en
  mots. Le patron peut reprendre la main (l’heure, ses places − 35 +). « Démo », « Exemple, pas un résultat promis ».
  En mouvement réduit et sans JavaScript : la salle à 21:00, immobile, complète.
- Puis « Ta soirée, en quatre temps », avec les vrais écrans dans des cadres de verre (étiquette « Écran de
  démonstration » sur le bord du cadre) : tu ouvres tes places dans la Console ; les fans gardent leur place (la fiche
  du bar) ; un retard, tu le sais ; à la porte, un scan, « C’est bon » ; le lendemain, l’Historique fait les comptes.
- Puis l’accord : trois promesses en grand et le reste en liste serrée, pour démarrer en trois étapes, les cinq
  questions mot pour mot (la première ouverte), le formulaire (#proposer).

## Piste B : « Ton bar, dans l’appli » (port 4182)

Personnelle, directe, lumineuse : une page produit, au jour, où le patron voit son propre bar entre les mains des fans.
Pas de salle vue de dessus, pas de scène de nuit en héros.

- Le premier écran : le titre, une phrase forte et vraie sur ce que vivent les fans et ce que ça lui apporte (à partir
  de « Sur l’appli Baromatch, les fans qui cherchent où voir le match trouvent ton bar et gardent leur place. » et de
  « Sache qui vient avant le coup d’envoi. »), le prix en gras, le bouton, l’affiche, le délai, l’anglais, l’état. Et
  l’objet héros : un téléphone dessiné en HTML/CSS qui montre la fiche de son bar dans l’appli, fidèle à l’écran réel
  `img/appli/bar-600.webp`, étiquetée « Exemple », avec « Ton bar » comme nom par défaut.
- L’essai, le geste signature : un champ « Le nom de ton bar » ; à mesure que le patron tape, le nom s’écrit dans le
  téléphone ; rien ne part (« Rien n’est envoyé. ») ; « Proposer mon bar » mène au formulaire avec le nom déjà dans
  « Nom du bar ». Le téléphone ne met pas un second ambre plein dans le premier écran.
- Puis « Le même soir, deux écrans » : ce que voit le fan (l’appli) à côté de ce que voit le patron (la Console, la
  porte), un seul contrôle de l’heure pour les deux côtés, avec les vrais écrans.
- Puis l’accord : les conditions courtes et franches, pour démarrer en trois étapes, les cinq questions mot pour mot,
  le formulaire (#proposer).

## Ce que chaque constructeur rend

Dans sa copie : la page qui marche, et un dossier `piste/` avec les captures (téléphone 390 × 844 et ordinateur
1440 × 900, premier écran et la suite écran par écran, deux ou trois moments d’interaction, mouvement réduit, texte à
200 %), la preuve que la page anglaise n’a pas bougé, et une note de 15 lignes au plus (`note.md`).

## Le jury : trois patrons, à froid

Chaque juré ne lit qu’un dossier de preuves court (les captures des deux pistes, celles de la page d’aujourd’hui pour
comparer, trois lignes par piste sur ce qui bouge) et une consigne : les dix secondes (ce qu’il a compris du premier
écran au téléphone, et comment il commencerait) ; une note de 0 à 10, avec une ligne de raison, sur le plaisir,
l’inclusion, l’innovation, l’interaction, l’impact social, les visuels et « s’arrêter et admirer » (9 = « jamais vu une
page de fournisseur aussi bien faite pour moi », 7 = « propre et clair, sans plus ») ; « je remplis le formulaire ce
soir ? » ; les trois défauts qui empêchent un 9 ; sa recommandation (A ou B, sa confiance, une ou deux choses à
prendre à l’autre). Soixante lignes au plus, pas de troisième piste, juste plutôt que poli.

Les trois personnages :

1. **Karim**, 52 ans, un bar-brasserie de 60 places dans le 18e, deux télés au-dessus du comptoir. Il lit sur son
   téléphone Android, texte un peu agrandi, debout entre deux services. Pas à l’aise avec les applis, méfiant envers
   les commissions, les contrats et ce qui donne du travail à son équipe. Ses habitués comptent plus que tout.
2. **Claire**, 34 ans, gérante d’un grand pub de 150 places près de Bastille, six écrans, une équipe de huit. Elle
   connaît les outils de réservation et compare. Ce qui la fait souffrir : les tables réservées qui ne viennent pas, la
   porte débordée les soirs de gros match, les clients qui repartent faute de place. iPhone et ordinateur du bureau.
3. **Thomas**, 41 ans, un petit café-bar de quartier de 35 places dans le 11e, un vidéoprojecteur. Sa peur : être
   envahi par des inconnus et perdre les places de ses habitués, ou passer pour un bar « à appli ». Il veut garder la
   main, il déteste qu’on lui raconte des histoires. Il lit le soir, sur son ordinateur portable, et il lit tout.

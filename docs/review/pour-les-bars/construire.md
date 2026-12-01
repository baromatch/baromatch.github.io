# Construire la piste choisie : la consigne du constructeur

Pour la piste A, « La salle s’allume », recommandée par le jury (si le propriétaire choisit B, la même méthode vaut,
à partir de `pistes/b/`). Le cahier des charges commun (`cahier.md`) tient toujours, avec ses deux précisions
(`pistes.md`). Le propriétaire veut la page en ligne aujourd’hui : viser juste, pas large.

## Le point de départ

Sur la branche `claude/site-pour-les-bars` (à jour de `main` : la fusionner d’abord, jamais de rebase), appliquer
`pistes/a/piste.patch.txt` de ce dossier (`git apply`) : il ne touche que `pour-les-bars.html`, `pour-les-bars.css` et
`pour-les-bars.js`. Vérifier que la moitié « formulaire » de `pour-les-bars.js` est restée octet pour octet celle de
`main`, et que la page anglaise (`/en/for-bars/`) est identique au pixel.

## Les tests d’abord

Avant de changer la page, écrire les tests de ce qu’elle doit faire, et les voir échouer :

- la tête, le titre du fondateur (deux lignes), le premier écran à 360 × 740, 393 × 659 et 412 × 839 (le bénéfice,
  « Gratuit pendant le lancement, sans engagement. » en gras, le bouton entier, l’affiche, l’état) : reprendre ceux de
  `tests/pour-les-bars.spec.mjs`, avec les nouvelles classes ;
- la salle : un seul bouton pause (le nom accessible dit ce qu’il fait), l’heure et « − 35 + » réglables au clavier ;
  à 21:00 (sans script, en mouvement réduit, et en fin de soirée), les chiffres affichés sont exactement ceux de la
  Console de démonstration (41 dans le bar, 23 arrivés, 7 encore attendus, 18 sans réservation, 5 places encore en
  ligne sur 35) ; rien ne bouge seul plus de 5 s sans pause ; rien ne bouge en mouvement réduit ;
- **aucun écran montré ne contredit la salle** (un test qui liste les écrans de la page et ce que chacun affiche en
  chiffres) ;
- **au téléphone, chaque écran de démonstration se lit** : son texte principal fait au moins 11 px à l’écran (mesuré
  sur la boîte de l’image et sa taille réelle), sinon il est recadré ou remplacé ;
- **le nom du bar tapé** s’écrit dans la salle et attend dans « Nom du bar » (`#demande-bar`), sans jamais écraser ce que
  le patron y a déjà écrit ; rien ne part ;
- **le billet des conditions** (ce que tu ne paies pas, ce que tu gardes, ce que tu ne vois jamais) : les conditions
  mot pour mot, la mention sanitaire au seul endroit de l’offre du soir ;
- la longueur : au téléphone (390 px), la page entière ne dépasse pas celle d’aujourd’hui (7 642 px) de plus de 10 % ;
- les budgets : transfert au premier chargement ≤ 180 Ko (`tests/budget-vitesse.spec.mjs`), JS ≤ 67 Ko (68 608
  octets), HTML compressé ≤ 40 000 octets, HTML brut sous 73 000 octets.

## Ce que le jury a vu, à corriger (dans l’ordre)

1. **Au téléphone, les vrais écrans sont illisibles** (la Console « Ce soir » et « Historique » réduites à des timbres).
   Les recadrer sur ce qui compte (par exemple la rangée des chiffres de la Console, `object-position` dans un cadre),
   ou les remplacer au téléphone par les écrans étroits de l’appli et de la porte.
2. **La salle est trop chargée** : cinq états qui ne se distinguent que par la couleur, des clients minuscules, une
   réglette trop fine pour le pouce, trois heures en 8 secondes. Garder trois états lisibles d’un coup d’œil (place
   sur Baromatch, encore libre ou gardée ; client arrivé ; client sans réservation), distingués par la forme et les
   mots, pas seulement la couleur ; des clients plus grands (au téléphone, la scène peut être recadrée sur la moitié de
   la salle) ; une réglette de 44 px de haut ; la soirée en 10 à 12 secondes, avec pause.
3. **Des chiffres qui se contredisent** d’un écran à l’autre : 35 places ouvertes et la fiche du bar « il en reste 7 » ;
   le pass « 1 personne » et la porte « 3 personnes » ; la porte « 3 arrivés ce soir » et la Console « 23 ». Ne montrer
   que des écrans (ou des parties d’écran) qui s’accordent avec la salle, ou ne plus dire que c’est la même soirée.
   L’écran « en retard » de l’appli (« Le bar est prévenu. Ta place est gardée jusqu’à 21:30. ») s’accorde avec le
   réglage « 30 min après » de la Console.
4. **La page est longue** (12 écrans au téléphone) : « Ta soirée, en quatre temps » plus serré au téléphone. Et « ton
   équipe compte d’un toucher » sans en faire une corvée (c’est un bouton à la porte, pour qui entre sans l’appli).
5. **Les deux idées de B** (dans `pistes/b/`) : le billet des conditions ; le nom du bar tapé, dans la carte de la salle
   (« Le nom de ton bar » : la carte s’appelle alors « Le Onze Étoilé, ce soir »), qui attend ensuite dans le formulaire.
   Pas de champ dans le premier écran : deux jurés ont cru à une inscription.
6. **Le budget** : une image des « temps » chargée dès l’arrivée au téléphone (202 Ko transférés, limite 180) et le JS
   à 68 941 octets (limite 68 608).

## Ensuite

Réécrire les autres tests qui lisent la page (`tests/pour-les-bars-jour.spec.mjs`, `tests/feuille-du-patron.spec.mjs`
— il attend `<section class="contact bloc page" id="proposer"` et les phrases de la feuille —, `tests/texte-agrandi.spec.mjs`,
`tests/bandeau-du-bas.spec.mjs`, `tests/budget-vitesse.spec.mjs` si un seuil bouge, en le disant), sans jamais sauter
un test. Puis : relecture à froid, relecture « trois visiteurs » au téléphone, `main` fusionné, la suite entière trois
fois, les tests touchés trois fois, Lighthouse au téléphone (avant : 99/100/100/100, LCP 2,10 s, CLS 0), captures avant
et après (390 et 1440 px, texte à 200 %), une PR en brouillon vers `main` : « prête #N — fusionnable : oui ».

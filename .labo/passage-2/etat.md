# Le deuxième passage du site : ce qui reste

*22 décembre 2026, 6 h 30, heure de Paris. Cette branche garde les retouches qui ne sont pas en ligne. Elle ne se fusionne pas.*

## Reprendre ici

Le deuxième passage est en ligne depuis le 22 décembre, 3 h 09 (demande de fusion nº 90). Ce qui suit est venu après.

1. Partir de `main` à jour, sur une branche neuve, jamais de celle-ci : git y croit les ateliers déjà fusionnés, alors que leurs fichiers n’y sont pas.
2. Prendre un atelier à la fois. Le départ commun et le numéro de chaque atelier sont dans le message du dernier commit (`git log -1`). Ses changements : `git diff --binary <départ> <atelier> | git apply -3`.
3. `npm run cadre`, `npm run generer`, les contrôles des pages touchées, puis la suite complète sur GitHub.
4. Ne rien reprendre de `.labo/` ni de `mesures-du-passage.yml` : GitHub Pages sert tout ce qui est dans `main`.

## Les ateliers

| Atelier | État | Ce qui est fait | Ce qui reste | S’applique à `main` sans conflit |
|---|---|---|---|---|
| Presse | fini | Titre sur la ligne du logo, « Ni paris sportifs », vraies couleurs sur la photo du kit. 103 contrôles sur 103. | Le reprendre. En option : une photo du kit plus fine pour les grands écrans. | oui |
| Pages en anglais | fini | Le match de ce soir en premier, aucun nom coupé, la promesse au futur. 31 contrôles sur 31, puis 41 sur 42. | Le dernier (l’affiche de la semaine) ne peut se lire que sur GitHub. Bouton encore coupé à 320 × 640 sur les deux compétitions. | oui |
| Page d’un match | fini | Paris éteint posé sur le bois, chaque pièce mène à son arrondissement ; « Comment en trouver un ? » ; le jour se lit dans l’ordre ; le rappel sur iPhone. | Regarder la ville à 320 px, avec le texte à 200 %, et allumée sur ordinateur. | oui |
| Ce soir et La semaine | fini | Les deux pages finissent ensemble, les villes ont leur chevron, le bois rentre dans la nuit, « aujourd’hui » a les mêmes lettres que les autres jours. | Un regard neuf, puis la suite complète. | oui |
| Boutique | fini | Titre sur la ligne du logo, les pièces sous la même lampe, le même bleu sur les deux manches. | Un regard neuf, puis la suite complète. | oui |
| Clubs, compétitions, agenda | fini | Le compte à rebours sur le sous-bock, « d’ici le 31 janvier », « Copier le lien de l’agenda », les deux grandes affiches d’abord au téléphone. Contient aussi la page d’un match. | Relire le contrôle du compte à rebours (decompte), réécrit à la fin. | oui |
| Accueil | à moitié | De la ville au bar par la nuit, le geste et sa suite, l’arrivée du sous-bock : 23 contrôles sur 23. | Finir les affiches sur deux étagères (dernier commit, en cours). Descendre la feuille de 19:30 en bas de l’écran. | oui |
| Paris, arrondissements, villes | à moitié | La liste d’un arrondissement : ce soir, puis le PSG et le Paris FC ; « Le match de ce soir » au singulier. | Finir le compte à rebours sur le sous-bock (dernier commit, en cours). | non : 2 (paris.css, tests/outils/essai-chrome.mjs) |
| Pour les bars | à moitié | Le nom du bar s’écrit sur l’enseigne dès le premier écran, la porte s’empile au téléphone, les deux façons d’entrer. | Finir les contrôles, vérifier le poids des scripts (plafond 68 Ko), regarder les deux langues. | non : 2 (en/for-bars/index.html, pour-les-bars.html) |
| L’image de 21:00 | fini | Les joueurs de l’écran aux couleurs du sous-bock, sur l’image du bar vide. | À reprendre seulement si le bar vide reste. | non : 2 (paris.css, tests/outils/essai-chrome.mjs) |
| Mes dernières retouches | à moitié | La promesse au futur tant qu’aucun bar n’est publié, les grands titres en crème, la page des testeurs. 208 contrôles verts et 15 rouges sur 223. | Lire les 15 rouges (match-d-abord, petites-pages) : la cause n’est pas encore cherchée. | non : 2 (paris.css, tests/outils/essai-chrome.mjs) |
| Textes de loi | fini, en attente | Le nouvel habit des quatre pages, sans un mot changé. | Attend le oui du propriétaire. Ne pas mettre en ligne sans lui. | oui |

## Les supporters, à la fin de l’accueil

Le propriétaire a dit oui le 22 décembre. Ce n’est pas encore posé sur l’accueil.

- `supporters/bar-table-*` : les quatre images finies, aux mêmes noms que celles de `img/carton/`. Les poser au téléphone et à l’ordinateur, et garder les fichiers du bar vide pour pouvoir y revenir.
- `supporters/supporters-1600x2000.jpg` et `supporters-1920x1080.jpg` : la même scène, pour une affiche.
- `supporters/essai-suivant-*.jpg` : l’image suivante, pas finie (le sous-bock du match sur la chaise ambre, le groupe à droite sur ordinateur).
- `3d/` : les sources des objets. Il y manque une bibliothèque d’aide au rendu (`lib3d`), qui n’est pas à ce dépôt.

## Les notes

- `constats.md` : la réponse à chacun des 231 constats.
- `jury-tour-2.md` : le verdict du deuxième tour (8,5 et 8,5 ; la version d’avant : 5,8 et 7,2).
- `tour-3.md` : la consigne du troisième tour, page par page. Le troisième jury n’a pas eu lieu.
- `referencement-gestes.md` : ce que seul le propriétaire peut faire pour Google.
- `relais-brouillon.md`, `film-visite.mjs` : le brouillon du relais et le script du film de visite.

# B13 (2) — Les capitaines et les associations, et la page de l’appel aux capitaines : où en est la mission

Mis à jour après chaque pas poussé (la session peut s’arrêter d’un coup). Branche `claude/b13-capitaines`, partie de la
tête de `claude/b13-confidentialite-demandes` (#68) le 15 décembre 2026 vers 13 h 30 (Paris). PR #69, en brouillon vers
`main`. Le brief, sans ce qui est interne à l’appli, est dans ce dossier. Rien n’est en ligne : le maestro fusionne #68,
puis cette PR, jamais cette session. Budget 1 point, arrêt à 1,5. Ce dépôt est public : ni ce fichier ni la PR ne disent
rien d’interne à l’appli.

**Reprendre ici** : la mission est finie pour son périmètre : « prête #69 — fusionnable : oui ». Il reste :
1. **Si la fusion n’a pas lieu le 15 décembre** : ce jour-là, fusionner `main` dans la branche (jamais de rebase ni de
   force push), puis mettre la date du jour dans ces lignes : « Mise à jour le … » de `confidentialite.html` et de
   `capitaines.html` ; le `dateModified` des données structurées de `capitaines.html` ; le `lastmod` de ces deux pages dans
   `sitemap.xml` ; et les assertions de date de #68 : `tests/confidentialite-verite.spec.mjs` (deux),
   `tests/liste-attente-villes.spec.mjs` (deux) et `tests/tablee-vote.spec.mjs` (une). Relancer ces tests, `confiance`,
   `mesure`, `capitaines` et `confidentialite-demandes`, trois fois de suite.
2. Ce que « Pour le maestro » de la PR lui laisse.

## Le plan

1. Le brief et cet état, puis la PR en brouillon vers `main` (#69). Fait.
2. Question 3 : « ou son quartier » dans la ligne des demandes aux bars de « Combien de temps », épinglé. Fait.
3. (h) « Les capitaines et les associations que nous contactons » (`#capitaines-et-associations`), juste après « Les bars
   que nous contactons ». Fait.
4. (i) La page de l’appel aux capitaines, `capitaines.html` : le texte décidé, mot pour mot ; son cadre (`npm run cadre`),
   `sitemap.xml`, la liste des pages des tests communs ; ce qu’elle dit de l’appli dans `generateur/contenu/appli.json`.
   Fait.
5. Les tests (`tests/capitaines.spec.mjs`) et les captures. Fait.
6. La critique à froid (`critique-confiance`) et ses corrections, tests d’abord. Fait.
7. Les suites touchées et les tests communs, trois fois de suite ; la date. Fait.

## Les PR ouvertes au départ et avant « prête »

- Site : #68 (B13, la branche de départ de celle-ci), et cette PR. Aucune autre.

## Fait

- Le brief, dans sa version publique, et cet état ; la PR #69 en brouillon vers `main`.
- Question 3 : « le nom du bar et sa rue ou son quartier » dans « Combien de temps », épinglé (rouge avant, vert après).
- (h) et (i). Les mots de (h) ajustés par le rédacteur (phrases plus courtes, « tu » dans les durées ; rien d’ajouté ni
  de retiré) ; dans l’appel, seulement une espace insécable avant le tiret de l’objet. Nouveau test
  `tests/capitaines.spec.mjs` : rouge avant (10 sur 11), vert après.
- **La critique à froid** (`critique-confiance`, verdict GO_WITH_FIXES), et ce qui en est fait (tests d’abord) :
  1. (bloquant) L’ordre des titres épinglé par `confidentialite-bars-contactes` : les capitaines viennent maintenant juste
     après les bars contactés. Mis à jour.
  2. (bloquant) Le jour des stores : l’appel disait « en test » et « bientôt » à la main ; ces phrases sont dans
     `generateur/contenu/appli.json` (et « Quand l’appli ouvre »), que `npm run cadre` réécrit ce jour-là. Les textes
     « ouverte » sont à confirmer (pour le maestro).
  3. Ce qu’on garde d’une association : l’adresse de contact qu’elle publie, le nom et l’adresse de qui nous répond.
  4. La base, pour les associations : on n’écrit qu’à l’adresse de contact qu’elle publie, au sujet de ses soirs de match.
  5. « Qui y a accès » nomme l’hébergeur de notre boîte mail (sans lien : `confidentialite-bars` compte un seul lien vers
     « Nos prestataires » après la section des bars, et reste tel qu’il est).
  6. « Ce qui est obligatoire » a la ligne du capitaine ; le haut de la page cite les bars, capitaines et associations
     que nous contactons.
  7. Notés pour le maestro : « Il n’y a pas encore de bar sur Baromatch » (vrai tant qu’aucun bar n’est publié) ; le
     premier message aux associations doit mener à l’ancre de (h).
- La précision du maestro adjoint (13 h 45) sur la décision 2 : écrite telle quelle dans la PR.

## Preuves

- Rouge avant : `capitaines.spec` échoue sur la page d’avant (10 sur 11) ; la ligne de la durée dans
  `confidentialite-demandes` (1) ; les corrections de la critique (5).
- Les 32 fichiers de tests qui lisent la page, l’appel, le cadre, le plan du site ou toutes les pages, trois fois de suite
  (Paris, UTC, Paris) sur la dernière tête de code : 2 608 passés à chaque tour, aucun test instable, et les mêmes 11 échecs à
  chaque tour. Ces 11 échouent de la même façon sur la tête de #68, avant cette PR, dans ce conteneur : l’affiche de la
  semaine (`/matchs/affiche/`) absente des scénarios générés ici (`generateur`, `maillage`, `mesure`, `cadre` ligne 248).
  Rien de cette PR ne les touche, et les « Vérifications » de GitHub (la suite entière) passent sur la dernière tête de code comme sur
  la tête de #68, deux fois chacune (l’envoi et la PR).
- Les captures de ce dossier : l’appel et la partie des capitaines, au téléphone (390 px), à l’ordinateur (1 440 px) et
  au téléphone avec le texte à 200 %.

## Coût

| Étape | Points (cumul) |
|---|---|
| Lecture, premier commit, PR | environ 0,1 |
| Question 3, (h), (i), le test, le rédacteur | environ 0,35 |
| La critique à froid et ses corrections | environ 0,55 |
| Les tours de tests, l’état final | environ 0,7 |

## Trouvé en chemin

- **Le texte « décidé » d’une page parle de l’état de l’appli** (« en test », « bientôt ») : il passe par
  `generateur/contenu/appli.json`, sinon le jour des stores le rend faux. Leçon proposée : un texte décidé qui dit où en
  est l’appli vient avec son texte « ouverte ».
- **Les tests de l’affiche de la semaine échouent dans ce conteneur** sur la tête de #68 comme ici, et passent sur GitHub
  (voir « Preuves ») : à regarder si un autre conteneur les voit aussi.

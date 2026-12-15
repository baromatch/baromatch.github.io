# B13 (2) — Les capitaines et les associations, et la page de l’appel aux capitaines : où en est la mission

Mis à jour après chaque pas poussé (la session peut s’arrêter d’un coup). Branche `claude/b13-capitaines`, partie de la
tête de `claude/b13-confidentialite-demandes` (#68) le 15 décembre 2026 vers 13 h 30 (Paris). Le brief, sans
ce qui est interne à l’appli, est dans ce dossier. Rien n’est en ligne : le maestro fusionne #68, puis cette PR, jamais
cette session. Budget 1 point, arrêt à 1,5. Ce dépôt est public : ni ce fichier ni la PR ne disent rien d’interne à
l’appli.

**Reprendre ici** : PR #69 ouverte en brouillon ; la question 3 poussée ; (h), (i) et `tests/capitaines.spec.mjs` écrits,
les suites touchées en cours ; ensuite la critique à froid, trois tours, les captures.

## Le plan

1. Le brief et cet état, puis la PR en brouillon vers `main`.
2. Question 3 : « ou son quartier » dans la ligne des demandes aux bars de « Combien de temps », épinglé dans
   `tests/confidentialite-demandes.spec.mjs`.
3. (h) Dans `confidentialite.html`, « Les capitaines et les associations que nous contactons », sur le modèle de « Les bars
   que nous contactons », avec une ancre stable.
4. (i) La page de l’appel aux capitaines, en page française du site (la tête, le pied, `sitemap.xml`, la liste des pages
   des tests communs), son lien de confidentialité vers l’ancre de (h).
5. Les tests qui épinglent (h) et la page ; les captures (390 px, 1 440 px, texte à 200 %).
6. La critique à froid (`critique-confiance`) sur le diff depuis la tête de #68 ; ses corrections, tests d’abord.
7. Les suites touchées et les tests communs, trois fois de suite ; la date du jour.

## Les PR ouvertes au départ (15 décembre, vers 13 h 30)

- Site : #68 (B13, la branche de départ de celle-ci). Aucune autre.

## Fait

- Le brief, dans sa version publique, et cet état ; la PR #69 en brouillon vers `main`.
- Question 3 : « le nom du bar et sa rue ou son quartier » dans « Combien de temps », épinglé (rouge avant, vert après).
- (h) `#capitaines-et-associations`, juste après « Les bars que nous contactons », et (i) `capitaines.html` (le texte
  décidé, mot pour mot ; une espace insécable avant le tiret de l’objet). Les mots de (h) ajustés par le rédacteur
  (phrases plus courtes, « tu » dans les durées ; rien d’ajouté ni de retiré). Nouveau test `tests/capitaines.spec.mjs` :
  rouge avant (10 sur 11), vert après (11).

## Coût

| Étape | Points (cumul) |
|---|---|
| Lecture, premier commit | environ 0,1 |

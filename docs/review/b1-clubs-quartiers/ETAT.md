# Les pages des clubs et des quartiers (mission B1) : où en est la mission

Mis à jour après chaque pas poussé (la session peut s’arrêter d’un coup). Branche : `claude/b1-clubs-quartiers`,
partie de `main` le 15 décembre 2026 (le passage des pages du 14 décembre à 15 h 53). Rien n’est en ligne : le maestro
fusionne, jamais cette session. Le brief est à côté, dans ce dossier.

## La mission

Une page par club des compétitions que le site suit déjà (« Où regarder [club] à Paris » : ses prochains matchs, tirés
des données du générateur ; les bars partenaires qui les diffusent quand il y en a, sinon « Propose ton bar » et
« Préviens-moi »), et une page par arrondissement de Paris (ses bars partenaires et les matchs de la semaine ; vide,
une invitation honnête). Que du vrai ; un club est ses deux couleurs, jamais un écusson ; le plan du site et `llms.txt`
à jour ; Lighthouse tenu. Budget : 3 points, arrêt à 4,5 ; arrêt propre si le quota de la semaine atteint 0,95.

Fichiers de la mission : les nouveaux fichiers du générateur, `generateur/pages.mjs`, `generateur/plan.mjs`,
`sitemap.xml`. Jamais `generateur/gabarits.mjs` ni `pour-les-bars.*` (la mission B2, en même temps), ni le serveur du
formulaire.

## Les écarts au brief

- **Le brief recopié** : mot pour mot, sauf les renvois au dépôt privé de l’appli, remplacés entre crochets. Ce dépôt
  est public, et `tests/documents-publics.spec.mjs` les refuse (le même test relit ce fichier).

## Fait

- Le brief, dans ce dossier.

## Coût

Mesuré à la fin, sur la session (`total_cost_usd`). Quota de la semaine au départ : 0,01.

## Reprendre ici

Le brief est poussé. Étape suivante : lire le générateur (les pages des clubs et des compétitions, le plan de Paris, la
page de la ville, les contrôles et les tests du référencement), puis écrire ici le plan des pages avant de coder.

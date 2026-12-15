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

## Le plan retenu

- **Les clubs.** Chaque club d’un match à venir d’une des huit compétitions suivies a sa page, à l’adresse que les huit
  clubs de la liste ont déjà (`/matchs/club/<club>/`) : 116 clubs avec les listes publiques du 15 décembre. Une page de
  club ne disparaît jamais (l’état garde le club) : aucun lien partagé ne meurt, et la trêve d’été ne supprime pas d’un
  coup les pages de tout un championnat (la prudence du passage le bloquerait). Jamais une sélection nationale.
- **Leur nom.** Celui du site (`clubs.json`), sinon le nom complet de l’appli (« Brentford FC ») : jamais deviné. La
  forme « de » suit la règle du français (« du Havre », « d’Arsenal », « de Hoffenheim ») ; quinze clubs de
  `clubs.json` ont la leur écrite (« du Barça », « de l’Inter »).
- **Le titre.** « Où regarder les matchs de X à Paris » avec un vrai bar de Paris ; « … dans un bar » avec des bars
  d’ailleurs seulement ; sans bar, « Matchs de X : quand les regarder », comme aujourd’hui (décision du 28 octobre).
- **L’index.** Les huit clubs de la liste gardent leur règle (2 matchs à venir). Un autre club n’entre dans Google
  qu’avec un vrai bar qui diffuse un de ses matchs (et 2 matchs à venir). Raison : le garde-fou du référencement
  d’octobre (« 8 clubs, pas un de plus », contre les pages minces à grande échelle) ; sans bar, une page ne dirait que
  des dates. Le passage qui publie le bar l’ouvre à Google, sans rien changer à la main. Question au propriétaire dans
  la PR.
- **Préviens-moi et « Propose ton bar ».** Le bloc des pages des matchs (« Pas encore de bar », la liste d’attente de
  l’accueil, « Tu tiens un bar ? Proposer mon bar »). Le formulaire sur place n’y est pas : la Confidentialité nomme
  les pages qui l’ont (question au propriétaire, une petite PR à part).
- **Les arrondissements.** Vingt pages, `/regarder-le-match/paris/11e/` : les bars publiés de l’arrondissement (leurs
  cartes), leurs soirées de la semaine en tête, puis les douze prochains matchs ; sans bar, le bloc « Pas encore de
  bar » ou « Aucun bar du 11e n’est encore sur Baromatch » ; les vingt arrondissements en pastilles, avec leur nombre
  de bars. Index à partir de 2 bars publiés (un seul bar : sa fiche, pas un choix, comme la page d’un match). « Bars
  foot » dans le titre seulement avec un vrai bar.
- **Les liens.** Chaque page de match mène à ses deux clubs ; chaque compétition à tous ses clubs ; la page de Paris aux
  vingt arrondissements (et ses titres d’arrondissement vers leur page) ; la page d’un bar à son arrondissement ; la
  carte d’un bar sur la page d’un club à son arrondissement.

## Les écarts au brief

- **Le brief recopié** : mot pour mot, sauf les renvois au dépôt privé de l’appli, remplacés entre crochets. Ce dépôt
  est public, et `tests/documents-publics.spec.mjs` les refuse (le même test relit ce fichier).
- **Des fichiers hors de la liste du brief**, qu’aucune autre mission ne tient : `generateur/suivre.mjs` et
  `contenu/suivre.json` (les pages des clubs y sont faites), `contenu/clubs.json` (les formes « de »), `etat.mjs` (la
  mémoire des clubs), `site.mjs` (une ligne), `regarder.css` (les pastilles). `gabarits.mjs` n’est pas touché.

## Fait

- Le brief, dans ce dossier.
- Le générateur : `generateur/clubs.mjs` et `generateur/quartiers.mjs` (nouveaux), `contenu/quartiers.json`, les
  changements ci-dessus. Aucune page refusée sur le scénario, la copie d’octobre et les listes du 15 décembre.
- Les tests : `tests/clubs.spec.mjs` (9) et `tests/quartiers.spec.mjs` (7), nouveaux ; `tests/suivre.spec.mjs` et
  `tests/generateur.spec.mjs` suivent la nouvelle règle (les huit clubs ne sont plus les seuls ; « à Paris » avec un bar
  de Paris).

## Coût

Mesuré à la fin, sur la session (`total_cost_usd`). Quota de la semaine au départ : 0,01.

## Reprendre ici

Le générateur et ses tests sont poussés. Étapes suivantes : la suite complète, puis les pages refaites dans le dépôt
(`npm run generer`, après la fusion de `main`), `llms.txt`, le budget de vitesse et Lighthouse des deux nouvelles
sortes de pages, les captures, la critique à froid, la PR.

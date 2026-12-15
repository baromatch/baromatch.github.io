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

## Le plan retenu (après la critique à froid)

- **Les clubs.** Chaque club d’un match à venir d’une des huit compétitions suivies a sa page, à l’adresse que les huit
  clubs de la liste ont déjà (`/matchs/club/<club>/`) : 116 clubs avec les listes publiques du 15 décembre. Jamais une
  sélection nationale. Hors de la liste, la page reste 120 jours après le dernier match du club (la trêve d’été), en
  noindex, puis disparaît, comme la page d’un match passé.
- **Leur nom.** Celui du site (`clubs.json`), sinon le nom complet de l’appli (« Brentford FC ») : jamais deviné. La
  forme « de » suit la règle du français (« du Havre », « d’Arsenal », « de Hoffenheim », « du FC Porto », « de l’US
  Lecce ») ; quinze clubs de `clubs.json` ont la leur écrite (« du Barça », « de l’Inter »).
- **Le titre.** « Où regarder les matchs de X à Paris » avec un vrai bar de Paris ; « … dans un bar » avec des bars
  d’ailleurs seulement ; sans bar, « Matchs de X : quand les regarder », comme aujourd’hui (décision du 28 octobre).
- **L’index.** Les huit clubs de la liste gardent leur règle (2 matchs à venir). Les autres restent hors de Google, même
  avec un bar : la critique a montré qu’avec des bars, des dizaines de pages presque pareilles y entreraient seules
  (jusqu’à 76 % de suites de cinq mots en commun). Question au propriétaire dans la PR.
- **Préviens-moi et « Propose ton bar ».** Le bloc des pages des matchs (« Pas encore de bar », la liste d’attente de
  l’accueil, « Tu tiens un bar ? Proposer mon bar »). Le formulaire sur place n’y est pas : la Confidentialité nomme
  les pages qui l’ont (question au propriétaire, une petite PR à part).
- **Les arrondissements.** Vingt pages, `/regarder-le-match/paris/11e/` : les bars publiés de l’arrondissement (leurs
  cartes) et leurs soirées de la semaine ; sans bar, le bloc « Pas encore de bar » ou « Aucun bar du 11e n’est encore
  sur Baromatch » et les douze prochains matchs ; les vingt arrondissements en pastilles, avec leur nombre de bars.
  Index à partir de 2 bars publiés ; « Bars foot » dans le titre seulement avec un vrai bar.
- **Les liens.** Chaque page de match mène à ses deux clubs ; chaque compétition à tous ses clubs ; la page de Paris aux
  vingt arrondissements ; la page d’un bar et sa fiche sur le plan de Paris, à son arrondissement.
- **La prudence du passage** (jamais plus de la moitié des pages supprimées d’un coup) ne compte pas les pages des clubs
  et des arrondissements dans son total : le seuil sur les pages des matchs reste celui d’avant.

## Les écarts au brief

- **Le brief recopié** : mot pour mot, sauf les renvois au dépôt privé de l’appli, remplacés entre crochets. Ce dépôt
  est public, et `tests/documents-publics.spec.mjs` les refuse (le même test relit ce fichier). La critique note qu’il
  garde des détails de fonctionnement (le budget en points et en dollars, le second compte) : rien de secret ni de
  personnel ; au maestro de dire s’il les veut hors du dépôt public.
- **Des fichiers hors de la liste du brief**, qu’aucune autre mission ne tient : `generateur/suivre.mjs`,
  `contenu/suivre.json`, `contenu/clubs.json` (les formes « de »), `etat.mjs` (la mémoire des clubs), `site.mjs` (une
  ligne), `construire.mjs` (le total de la prudence), `regarder.css` (les pastilles), l’audit du référencement (un ajout
  daté). `gabarits.mjs` n’est pas touché ; la mission B2 ne touche aucun de ces fichiers (vérifié sur sa branche).
- **Pour le maestro** : la ligne du skill du site « 8 clubs and 8 competitions, not one more » ne décrit plus le
  générateur : « 8 clubs in the index without a bar; every club of the 8 competitions has its page, noindex ».

## Fait

- Le brief, dans ce dossier.
- Le générateur : `generateur/clubs.mjs` et `generateur/quartiers.mjs` (nouveaux), `contenu/quartiers.json`, et les
  changements ci-dessus. Aucune page refusée sur le scénario, la copie d’octobre et les listes du 15 décembre.
- Les tests : `tests/clubs.spec.mjs` (10) et `tests/quartiers.spec.mjs` (8), nouveaux ; `suivre`, `generateur`,
  `maillage` et `mesure` suivent les nouvelles règles ; le budget de vitesse, Lighthouse, axe, le contraste peint, les
  cibles de 44 px et les mots coupés mesurent aussi un club hors de la liste et un arrondissement.
- `llms.txt` : les deux nouvelles sortes de pages.
- Les pages refaites dans le dépôt avec les listes publiques du 15 décembre : 116 clubs (8 indexables), 20
  arrondissements (aucun indexable sans bar). Le plan du site ne change que de dates.
- La critique à froid (confiance) : GO_WITH_FIXES, quatre défauts bloquants et quatre autres, tous corrigés.
- Lighthouse sur les exemples, avant et après : les pages existantes gardent leurs notes (96 à 100, accessibilité 100) ;
  les deux nouvelles pages, performance 99 et 100, accessibilité 100, et pour seule faute de référencement leur
  noindex voulu.
- Les captures pour le propriétaire, dans `captures/`.
- La suite complète sur la tête testée : 4 056 passés, aucun échec (24 min) ; puis les suites touchées (`clubs`,
  `quartiers`, `suivre`, `generateur`, `maillage`, `mesure`, `llms`, `budget-vitesse`, `pages-generees`,
  `pages-generees-jour`, `axe-trois-tailles`, `documents-publics`) deux fois de plus de suite : 1 473 passés à chaque
  fois. `main` n’a pas bougé depuis le départ de la branche : rien à fusionner.
- La PR #66, en brouillon vers `main`, « prête » pour le maestro.

## Coût

Le coût de la session (`total_cost_usd`) s’écrit dans l’événement de fin du tour : la session ne peut pas le lire
pendant son propre tour. Ce que l’on sait : la critique à froid a lu environ 416 000 jetons. Quota de la semaine : 0,01
au départ, aucun signal d’alerte ensuite.

## Les leçons

- Le dépôt du site est public : un brief recopié mot pour mot y casse le test des documents publics. Règle proposée :
  le brief d’une mission du site se recopie avec les renvois au dépôt privé entre crochets.
- Une famille de pages qui restent longtemps dilue le total de la prudence du passage. Règle : toute nouvelle famille
  de pages durables reste hors de ce total (`HORS_DU_COMPTE`, dans `construire.mjs`).
- Une règle d’index « avec un bar » peut ouvrir des dizaines de pages d’un coup. Règle : mesurer les 60 % dans le pire
  cas (les mêmes bars, les mêmes soirées) avant d’ouvrir une famille à Google.
- Une suite lancée pendant qu’on modifie le code mêle l’avant et l’après. Règle : la suite de référence tourne dans une
  copie de travail à part (`git worktree`).

## Reprendre ici

Rien à construire : la PR #66 est prête. Restent au propriétaire les deux questions de la PR (l’index des clubs hors de
la liste ; le formulaire « Préviens-moi » sur ces pages). Pour le maestro : le robot « Pages des matchs » n’a plus
tourné depuis le 14 décembre à 15 h 53 (aucun passage programmé depuis, d’après les Actions) ; la ligne du skill du
site sur les « 8 clubs » ; le brief recopié dans ce dépôt public. Si `main` bouge avant la fusion : le fusionner dans la
branche (jamais de rebase), refaire les pages (`node generateur/construire.mjs --images=exiger`), relancer la suite.
La suite préparée : si le propriétaire dit oui à la question 1, une PR qui ouvre à Google les pages des clubs hors de
la liste qui ont un vrai bar, avec le test des 60 % sur toutes ces pages dans le pire cas ; s’il dit oui à la question
2, une PR qui met le formulaire sur place et ajoute ces pages à la phrase de la Confidentialité ; quand la page de la
mission B2 (« la demande au bar ») sera en ligne, son lien dans le bloc « Pas encore de bar » des clubs et des
arrondissements.

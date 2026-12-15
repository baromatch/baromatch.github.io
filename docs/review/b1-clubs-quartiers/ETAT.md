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
  est public, et `tests/documents-publics.spec.mjs` les refuse (le même test relit ce fichier). La critique notait qu’il
  gardait des détails de fonctionnement : sur décision du maestro adjoint (15 déc.), la première phrase ne garde que la
  mission et « Budget: 3 points; stop at 4.5 » (ni le compte, ni qui l’a lancée, ni le réglage de la session, ni la
  valeur d’un point). La PR demande une fusion par squash, qui garde la première copie du brief hors de `main` ; les
  commits de la PR restent lisibles sur GitHub.
- **Des fichiers hors de la liste du brief**, qu’aucune autre mission ne tient : `generateur/suivre.mjs`,
  `contenu/suivre.json`, `contenu/clubs.json` (les formes « de »), `etat.mjs` (la mémoire des clubs), `site.mjs` (une
  ligne), `construire.mjs` (le total de la prudence), `regarder.css` (les pastilles), l’audit du référencement (un ajout
  daté). `gabarits.mjs` n’est pas touché ; la mission B2 ne touche aucun de ces fichiers (vérifié sur sa branche).
- **Pour le maestro** : la ligne du skill du site « 8 clubs and 8 competitions, not one more » ne décrit plus le
  générateur (voir la décision c ci-dessous).

## Les décisions du 15 décembre

- **Question 1 (chaque page de club dans Google).** Décidé par le maestro adjoint, par délégation du propriétaire (15 déc.) : pas maintenant. Une autre page de club n’entrera dans Google
  que par une PR à part, après le premier bar publié, et seulement si elle montre un vrai bar publié qui diffuse un de
  ses matchs et au moins 2 matchs à venir ; cette PR passe le test des 60 % au pire cas sur toutes les pages indexables.
- **Question 2 (« Préviens-moi » sur les pages des clubs, des compétitions et des arrondissements).** Décidé par le maestro adjoint, par délégation du propriétaire (15 déc.) : oui, dans une
  petite PR à part, après #66, #67 et la PR B13 du site ; Confidentialité liste ces pages dans la même PR. Cette mission
  ne la commence pas : le maestro adjoint la lance une fois #66 fusionnée. `confidentialite.html` appartient à la
  mission B13 (branche `claude/b13-confidentialite-demandes`) jusqu’à sa fusion.
- **Les choix de B1.** Décidé par le maestro adjoint, par délégation du propriétaire (15 déc.) : les choix de B1 sont gardés (une page d’arrondissement entre dans Google dès 2 bars
  publiés ; la page d’un club hors des huit reste en noindex et disparaît 120 jours après son dernier match, comme une
  page de match passée (I8) ; le titre « Où regarder … à Paris » seulement avec un vrai bar).
- **a. L’ordre des fusions du site.** Décidé par le maestro adjoint, par délégation du propriétaire (15 déc.) : #66, puis #67, puis B13 (la page Confidentialité), puis la petite PR du
  formulaire ; au plus une PR du site ouverte à la fois modifie `confidentialite.html` ; aucune fusion et aucun passage
  du robot lancé à la main pendant un match (aucun le mardi 15 décembre ; le mercredi 16, aucun à partir de 21 h).
- **b. Le robot « Pages des matchs ».** Décidé par le maestro adjoint, par délégation du propriétaire (15 déc.) : il n’a plus tourné depuis le lundi 14 décembre à 15 h 53 (ses passages
  programmés sont manqués) : le maestro du compte principal le lance à la main aujourd’hui (jamais une mission), et
  n’ouvre la PR d’une ligne sur son fichier de l’Action que si aucun passage programmé n’apparaît d’ici le jeudi
  17 décembre à 11 h.
- **c. Le skill du site.** Décidé par le maestro adjoint, par délégation du propriétaire (15 déc.) : pour le maestro, dans le skill du site (côté appli, `baromatch-site`) : remplacer « 8 clubs and 8
  competitions, not one more » par « 8 clubs and 8 competitions in the index (with 2 upcoming matches); every other
  club of those competitions has its page, noindex until a decision opens it; no « club × city » page ».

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

Rien à construire : la PR #66 est prête, les deux questions du propriétaire sont décidées (ci-dessus) et la PR le dit.
À la fusion : un squash. Si `main` bouge avant : le fusionner dans la branche (jamais de rebase), refaire les pages
(`node generateur/construire.mjs --images=exiger`), relancer les suites touchées. La suite préparée : la petite PR du
formulaire « Préviens-moi » (après #66, #67 et B13, lancée par le maestro adjoint) ; la PR qui ouvrira à Google une page
de club hors des huit (après le premier bar publié, test des 60 % au pire cas) ; quand la page de la mission B2 (« la
demande au bar ») sera en ligne, son lien dans le bloc « Pas encore de bar » des clubs et des arrondissements.

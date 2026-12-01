# T19 — Les pages des matchs, des bars, « Ce soir » et l’agenda : où en est la mission

Mis à jour après chaque pas poussé (la session peut s’arrêter d’un coup). Branche de travail : `claude/site-pages-matchs`,
partie de `main` le 1er décembre 2026. Rien n’est en ligne. Le maestro fusionne, jamais cette session.

## La mission

Les pages générées sur lesquelles un fan arrive depuis une recherche (chaque match, chaque bar, « Ce soir », l’agenda),
et les deux défauts laissés par la mission de l’en-tête : au téléphone (390 px), la ligne de texte qui passe coupée sous
le bord du bandeau du bas ; sur la page d’un match, « English » seul sur sa ligne et le fil d’Ariane sur deux lignes, qui
repoussent le match au milieu du premier écran. Puis, s’il reste du temps, la vitesse de la page Presse. Le but : 9 ou
plus sur les six critères des Apple Design Awards et sur « s’arrêter et admirer », jugés à froid avec l’œil d’un fan, et
des pages rapides au téléphone (Lighthouse dans la PR). Loi Evin, aucun écusson ni logo, jamais l’ancien nom.

Le propriétaire (1er décembre, matin, par le maestro) : mettre en ligne aujourd’hui quand c’est fini. Si les défauts de
l’en-tête sont prêts avant les pages, ils partent dans leur propre PR d’abord. « Prête », c’est : `main` fusionné et les
pages refaites, la suite entière trois fois, Lighthouse et les budgets, les captures téléphone et ordinateur (texte à
200 % compris), la relecture « trois visiteurs » ; puis la relecture à froid du maestro, puis sa fusion.

## Fait

- Lu : le générateur des pages, leurs styles, le robot des pages des matchs, la CI « verifier », le skill du site (reçu
  du maestro), et la carte de ce que les tests imposent à ces pages.
- **Défaut 1, le bandeau du bas : fait, poussé** (un commit, tests d’abord). Un fondu de la couleur de la page
  (`--fondu`, 1,25 rem), posé juste au-dessus du bandeau, efface ce qui va passer dessous ; il part de derrière le
  bandeau (au texte à 200 %, le bandeau est 15 px plus bas que sa place réservée : aucun trou) ; le pied de nuit passe
  devant lui (jamais de bande claire) ; il ne paraît qu’avec le bandeau. Nouveaux tests au pixel dans
  `tests/bandeau-du-bas.spec.mjs` (échouent sans le fondu : la ligne au bord à 18:1 ; passent avec : au plus 2:1), et le
  haut du fondu compte comme le haut du bandeau pour le focus et les boutons. Les fichiers bandeau-du-bas, cadre et
  entete en entier : 1031 passés. Captures avant et après : `captures/bandeau-390-avant-apres.jpg` (ce dossier).
- Lighthouse au téléphone de l’état d’avant (scénario inventé, servi compressé comme GitHub Pages, trois passages) :
  match 99/99/99 (LCP 1,95 s), « Ce soir » 99, un bar 100, l’agenda 100 ; accessibilité 100, CLS 0 partout. Presse (un
  passage, compressé) : 99, LCP 2,26 s.
- **Deux pistes construites** (deux commits chacune, sur des copies de travail locales, non poussées). Leurs fichiers
  changés, à leur dernier commit, sont copiés dans `pistes/affiche/` et `pistes/salle/` (ce dossier) : copier un de ces
  dossiers par-dessus une copie de `main` redonne la piste.
  - **A « L’affiche »** : chaque match a son affiche, aux couleurs des deux clubs (deux grands disques qui se
    rencontrent), l’heure du coup d’envoi en très grands chiffres ; « Ce soir », l’affiche du soir rangée par heure ; un
    bar, son affiche et ses matchs en bandes ; l’agenda, une tuile par club. Module nouveau : `generateur/une.mjs`.
  - **B « La salle »** : chaque page de match a sa salle dessinée (celle de l’accueil, en plus petit), les gens aux
    couleurs des deux vrais clubs, l’écran du fond montre le match ; « Ce soir », un écran par match ; un bar, sa salle
    d’après ce qu’il dit de lui. Module nouveau : `generateur/salle.mjs`, textes `generateur/contenu/salle.json`.
  - Les captures des deux pistes à leur deuxième commit, et celles d’aujourd’hui, mêmes pages, mêmes réglages :
    `captures/<avant|affiche|salle>-1-premiers-ecrans.jpg`, `-2-defilement-match.jpg`, `-3-ordinateur.jpg`,
    `-4-regard-plisse.jpg` (ce dossier). Les deux pistes règlent déjà le défaut 2 : le fil d’une ligne, « English » sur
    la même ligne, le match nommé dans le premier écran.
  - Règle commune : sur la page d’un match, la carte de Paris n’apparaît qu’avec de vrais bars (plus de carte « Démo »
    tant qu’aucun bar n’est publié). À faire valider par le propriétaire dans la page du choix.

## En cours (1er décembre, 11 h 40 à Paris)

- **Le choix est fait** (carte blanche du propriétaire, par le maestro) : **B « La salle »**, avec les trois corrections
  du jury (sans bar, la salle vide et l’écran éteint ; au téléphone, le match avant le dessin ; l’heure en très grands
  chiffres et les cartes de « Ce soir » reprises de A) ; **la carte « Démo » quitte les pages de match** tant qu’aucun
  bar n’est publié.
- **La PR du bandeau du bas est ouverte : #60** (prête, pas en brouillon, depuis `main` à jour ; la tête est le
  dernier commit de la branche, la CI « verifier » tourne sur chaque tête). Le maestro de ce matin ne joint pas le
  dépôt du site : **le prochain maestro** (sur une session qui a ce dépôt) la relit à froid, la fusionne, regarde la
  page en ligne au téléphone. Aucune Action à lancer pour elle (les pages générées lisent `/styles.css`), mais la
  lancer ne gêne pas. Lighthouse avant et après dans sa description : rien ne bouge (99 sur un match et sur « Ce soir »).
  Jusqu’à sa fusion, ne pousser sur la branche que ce dossier de relecture (ETAT, copie de B) ; après sa fusion, la
  construction de B forme une nouvelle PR depuis la même branche (fusionner `main` d’abord, puis copier
  `pistes/salle/` sur la racine).
- **B corrigée est faite** (douze commits sur la copie locale, recopiés dans `pistes/salle/` avec sa note, captures
  `captures/salle-corrigee-*`). La salle dit vrai (vide, écran éteint, lumières basses sans vrai bar ; pleine avec
  « ta place » seulement avec de vrais bars ; même règle sur « Ce soir » et un bar sans soirée) ; légende « Exemple : une
  salle dessinée. » en 13 px, 9,9:1. Au téléphone, le match d’abord : fil et « English » sur une ligne, insignes,
  compétition, h1, l’heure en très grands chiffres (deux-points aux couleurs des clubs, filet d’encre si pâle), le jour
  en gras, le verdict à pastille, la seule action ambre, trois tuiles à icône sur un rang ; la salle après. Sur
  ordinateur côte à côte ; à 200 %, la salle sous l’info. « Ce soir » en cartes (bande aux couleurs, heure en grand),
  « Comment ça marche » en quatre cases partout. Poids d’un match (brut / compressé) : 66,4 / 16,9 Ko → 75,7 / 19,0 ;
  `regarder.css` 13,4 → 27,0 Ko ; `plan.css` n’est plus chargé sans vrai bar à Paris.
- **Ce qui reste à B** (vu sur les captures, à faire dans la construction) : sur « Ce soir », la salle passe encore
  avant les cartes des matchs (le match d’abord, là aussi) ; la page d’un bar garde les anciens boutons de partage
  (les tuiles à icône, comme sur le match) ; la petite ligne « · » orpheline dans la carte d’un match avec bars sur
  « Ce soir » ; Lighthouse à remesurer ; aucun test relancé après les corrections.

## Reprendre ici

1. Sur une machine neuve : `npm ci --ignore-scripts`, puis la même commande dans le dossier des images du générateur.
   L’API publique n’est pas joignable depuis ces machines (le réseau la refuse) : les pages se regardent sur le scénario
   inventé (bars de démonstration, `construireLeSiteDExemple` de `tests/outils/site-genere.mjs`) et sur la copie
   enregistrée (aucun bar : source `capture:` du dossier des données de test, heure de la capture), comme les tests.
   Les pages publiées seront refaites par l’Action « Pages des matchs » après la fusion : le dire au maestro.
2. **La PR du bandeau du bas d’abord** (le maestro l’a demandé) : la branche ne contient encore que ce correctif.
   Fusionner `main` (jamais de rebase ; le conflit possible est le plan du site, garder les deux côtés), lancer la suite
   entière trois fois (`npx playwright test --trace off`, environ 20 minutes chacune, une seule à la fois), les captures
   (ce dossier en a une planche ; ajouter 1440 px et le texte à 200 %), puis ouvrir la PR en brouillon vers `main`
   (« Bandeau du bas : ce qui passe sous son bord s’efface »), CI « verifier » verte, puis « prête #N — fusionnable :
   oui » au maestro. Tant que cette PR n’est pas fusionnée, ne rien pousser d’autre sur la branche (travailler les pages
   sur une copie locale) ; une fois fusionnée, les commits des pages forment une nouvelle PR.
3. **Les pistes** : refaire les deux copies de travail (`git worktree add` depuis `main`, puis copier `pistes/affiche/`
   et `pistes/salle/` par-dessus), construire les deux sites d’exemple de chacune, prendre les mêmes captures pour les
   deux (téléphone 390 × 844 à l’échelle 2 : le premier écran du match sans bar et avec deux bars, de « Ce soir » avec et
   sans bar, du bar Le Zinc des Amis et de l’agenda ; la page du match avec bars écran par écran ; ordinateur 1440 × 900 ;
   le premier écran flouté à 12 px ; le texte à 200 %). Un dernier tour de critique de chaque piste peut se faire avant
   (chaque constructeur avait des consignes : idée, ce qu’on doit voir, règles dures ; elles sont résumées ci-dessus et
   dans la section « Les règles des pistes »).
4. **Le jury de trois, à froid** (trois agents, modèle et effort imposés par le compte : opus, max), sur un seul fichier
   de preuves court (les planches des deux pistes et celle d’aujourd’hui) : chacun note A et B de 0 à 10 sur plaisir et
   jeu, inclusivité, innovation, interaction, impact social, visuels et graphisme, « s’arrêter et admirer » ; fait le test
   des 3 secondes ; donne les trois plus gros défauts de chaque piste, ce qu’il prendrait à l’autre, et sa
   recommandation. Trois profils de fan : 27 ans, supporter du PSG, regarde au bar avec ses potes, cherche dans le métro
   une heure avant ; 41 ans, supportrice de l’OL à Paris, texte agrandi, attentive au vrai et au lisible ; 34 ans,
   directeur artistique, fan de l’OM, l’œil du métier.
5. **La page du choix** pour le propriétaire (dans ce dossier, une page, en français simple, les images côte à côte,
   la recommandation du jury, et une question : la carte « Démo » retirée des pages de match tant qu’aucun bar n’est
   publié). Puis « pistes prêtes » au maestro avec son chemin, et attendre : le maestro répond avec le choix du
   propriétaire, ou la recommandation du jury 30 minutes après l’avoir montrée.
6. **Si le choix est B (la recommandation du jury)**, la consigne du constructeur, à partir de `pistes/salle/` copié
   sur la branche : (a) le dessin dit vrai : un match qu’aucun bar ne diffuse a une salle vide (chaises vides, lumières
   basses), l’écran éteint, sans « ta place » ; avec de vrais bars, la salle pleine et « ta place » ; toujours la
   légende « Exemple », courte, lisible (13 px au moins, 4,5:1) ; (b) au téléphone, le match d’abord : la ligne du fil
   (avec « English »), la compétition, le h1, l’heure du coup d’envoi en très grands chiffres avec ses deux-points aux
   couleurs des deux clubs (repris de `generateur/une.mjs` de la piste A), le jour en gras, le verdict (« 2 bars le
   diffusent » ou « Pas encore de bar pour ce match ») et la seule action ambre, puis la salle, plus petite ; sur
   ordinateur, l’info et la salle côte à côte ; au texte à 200 %, la salle passe sous l’info et ne pousse rien hors de
   l’écran ; (c) de A : les cartes de « Ce soir » (l’heure en grand, la bande aux couleurs des clubs) et les trois
   actions (agenda, partager, copier le lien) en tuiles à icône sur un seul rang, après le verdict ; (d) une seule
   façon de dessiner un club par page (l’insigne), « Comment ça marche » pareil partout. Viser 9 : un nouveau tour de
   jury à froid sur la version corrigée avant la PR.
7. **Construire la piste choisie**, tests d’abord : les tests qui épinglent le balisage changé se mettent à jour pour
   dire la nouvelle page, jamais pour la relâcher (la carte des contraintes des tests est résumée dans « Les pièges des
   tests ») ; les pages en anglais suivent ; le défaut 2 (« English » et le fil d’Ariane) réglé dans la page ; une
   relecture à froid ; la suite entière trois fois, les fichiers touchés trois fois ; Lighthouse avant et après au
   téléphone ; les captures avant et après ; la relecture « trois visiteurs » ; PR en brouillon « prête #N — fusionnable :
   oui ». Puis, s’il reste du temps : la page Presse.

## Les règles des pistes (résumé des consignes des constructeurs)

Le périmètre : `generateur/pages.mjs` (la page d’un match et celle d’un bar), `generateur/ce-soir.mjs`,
`generateur/agenda.mjs` (la page), `generateur/gabarits.mjs`, `generateur/plan.mjs`, `regarder.css`, `plan.css`, les
textes de `generateur/contenu`. Ne pas toucher l’en-tête, le pied, le bandeau (`generateur/cadre.mjs`, `.menu`,
`.entete`, `.pied` de `styles.css`), ni la page « Pour les bars » (T9). Règles dures : aucun style ni script écrit dans
la page (les couleurs des clubs en attributs SVG) ; aucun verre, aucune boisson, aucun mot qui pousse à boire, aucun
« ! » ; jamais l’ancien nom ; jamais un bar inventé, une démo étiquetée ; l’ambre pour la seule action principale et
« ta place » ; AA, 44 px, rien de côté de 320 à 1440 px, texte à 200 %, sans JavaScript complet, « réduire les
animations » ; budget : CSS au plus 104 Ko non compressé par page (88 aujourd’hui sur un match), JS au plus 4 Ko,
transfert au plus 148 Ko, images au plus 4 Ko, 8 requêtes (9 pour un bar).

## Les pièges des tests (à garder en tête)

- `generateur/controle.mjs` refuse une page en silence (elle devient une page neutre sur le disque) : un seul h1, aucun
  `on*=`, aucun « ! », seuls les scripts permis. Regarder les avertissements « Page refusée » après chaque construction.
- Le site d’exemple ne copie que les fichiers de la racine (et fonts, img, badge, presse) : une feuille dans un
  sous-dossier serait en 404.
- Beaucoup de balisage est épinglé mot pour mot (l’en-tête d’un match, le fil, la carte d’un bar, « Ce soir »,
  l’agenda, le bloc « Partager », le plan) : changer le gabarit oblige à changer le test, en disant la nouvelle page.
- Renommer `regarder.css` ou les classes `.regarder-fil a`, `.regarder-carte__nom a`, `.regarder-matchs a` vide des
  tests sans les faire échouer : les garder, ou mettre les tests à jour.
- Les cartes `.regarder-carte` doivent être blanches dès le premier affichage ; l’ambre seulement en fond sous
  `.capsule` et `.attente__bouton`.

## Ce qui a coûté, ce qui a raté, ce que je ferais autrement (1er décembre, midi)

- **Ce qui a coûté le plus** : les deux constructeurs des pistes (une heure chacun, le plus gros de la dépense), puis la
  carte des contraintes des tests (un explorateur, long mais utile : elle évite de casser ou d’affaiblir des tests en
  silence), puis le jury de trois (environ six minutes chacun). La machine : une suite de 1031 tests (7 minutes).
- **Ce qui a raté** : (1) le constructeur de B a refait ses captures dans le dossier de preuves que le jury lisait : les
  planches de B ont disparu, les jurés ont jugé B sur ses captures brutes (plus récentes que celles de A) ; (2) chaque
  envoi de documents sur la branche a arrêté la CI en cours (un envoi nouveau arrête celle d’avant) ; (3) le flou du
  « regard plissé » était mal cadré (la page en petit dans un cadre blanc) ; (4) le skill du site (le maestro l’a recopié) et l’API
  publique ne sont pas joignables d’ici ; (5) pas de branche à part pour la PR du bandeau : elle porte aussi ce dossier.
- **Ce que je ferais autrement** : un dossier de captures à chaque constructeur, et les preuves du jury figées (copiées)
  avant de le lancer ; le jury après la fin des constructeurs, pas pendant ; grouper les envois de documents quand la
  CI tourne ; vérifier une capture floutée avant de la donner ; demander tôt une seconde branche quand une PR à part est
  probable.

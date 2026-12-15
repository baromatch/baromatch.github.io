# B2 — « Ajoute ton bar » et la demande d’une bande : où en est la mission

Mis à jour après chaque pas poussé (la session peut s’arrêter d’un coup). Branche `claude/b2-demande-au-bar`, partie de
`main` le 14 décembre 2026 (le passage des pages de 15 h 53). Le brief, sans ce qui est interne à l’appli, est dans ce
dossier. Rien n’est en ligne : le maestro du compte principal fusionne, jamais cette session. Budget 2,5 points, arrêt
à 3,75. Ce dépôt est public : ni ce fichier ni la PR ne disent rien d’interne à l’appli (où vit son code, ses branches, ses documents).

**Reprendre ici** : tout est fait ; la PR est la #67 (brouillon vers `main`). Si les vérifications de GitHub
(« Vérifications ») de sa tête sont vertes et que sa description commence par « prête #67 — fusionnable : oui », la
mission est finie : rien d’autre à faire ici, le maestro fusionne (en un seul commit, voir « Trouvé en chemin »). Sinon :
lire l’échec dans l’Action de la tête de la PR, le corriger sur cette branche, relancer les suites touchées trois fois de suite
(les 17 fichiers sont dans « Preuves »), pousser, puis écrire cette première ligne. Avant d’écrire « prête » : si `main` a bougé, le fusionner dans la branche (jamais de rebase) et
relancer les vérifications.

## Le plan (décidé le 15 déc., après lecture du code)

1. **(b) La page `https://baromatch.fr/d/<code>`** (le contrat du serveur, version 1 du 14 déc.). GitHub Pages n’a pas
   de routes : toute adresse inconnue reçoit `404.html`, qui sert déjà les liens de tablée (`/t/<code>`, `tablee.js`).
   La demande suit le même chemin : le script de tête de `404.html` marque la page `est-demande` (et `jour`, le thème
   des pages des bars) sur `/d/…` ; un bloc `#demande` dans `404.html` ; `demande.js` (nouveau) lit
   `GET /api/public/bar-requests/:code` sur l’hôte de l’API que lit déjà `tablee.js` (même `connect-src`) ;
   son style dans la page, sous son empreinte (`style-src`), comme celui du premier écran de « Pour les bars ». Aucun stockage, aucune mesure, aucun cookie, aucune adresse de page envoyée ; le texte du
   serveur posé par `textContent`. États : en attente, ouverte, prise, retirée, terminée, lien inconnu, panne (serveur
   muet 8 s, coupure, réponse qui ne suit pas le contrat, route absente tant que le serveur n’est pas en ligne).
   Chaque état garde « Baromatch, en vingt secondes » et « Proposer mon bar », vers le formulaire de « Pour les bars ».
2. **(a) « Ton bar diffuse ce match ? Ajoute-le gratuitement »** vers « Pour les bars », sur la page de chaque match.
   Aujourd’hui aucun bar n’est publié : chaque page de match passe par `enAttenteDesBars` (`gabarits.mjs`, à B2).
3. **(c) Le kit gratuit, tel qu’il existe**, sur « Pour les bars » : l’affiche de la semaine et la story Instagram
   (pour tous les bars, sans compte), puis ce qu’un bar publié reçoit déjà (son affiche, son badge).
4. Tests (réponses du serveur simulées, jamais le vrai serveur), suites touchées trois fois, critique à froid, PR.

## Fait

- Le brief (premier commit, tel quel), puis remplacé par sa version publique : voir « Trouvé en chemin ».
- (b) `404.html` (script de tête et son empreinte, style de la demande et son empreinte, bloc `#demande`, ligne sans
  JavaScript pour le patron), `demande.js`, `tests/demande.spec.mjs` (16 tests : chaque état, aucun décalage mesuré
  pendant que la demande arrive, le code lu sans casse ni espaces, un
  code mal formé qui ne demande rien, l’heure à Paris et l’heure seulement prévue, le texte du serveur jamais lu comme
  du HTML, rien de gardé, axe aux deux tailles, texte à 200 %, cibles de 44 px, www et http renvoyés vers
  https://baromatch.fr). Une exception écrite et comptée dans `tests/documents-publics.spec.mjs` : le champ qui dit
  qu’une heure n’est que prévue, lu une fois par `demande.js`, comme le générateur le lit déjà.

- (a) `generateur/gabarits.mjs` : sur la page d’un match qui se joue, la ligne du bloc « Pas encore de bar » devient
  « Ton bar diffuse ce match ? Ajoute-le gratuitement », vers le haut de « Pour les bars » (`ajouteTonBar`) ; un match
  reporté ou annulé garde « Tu tiens un bar ? Proposer mon bar ». `tuTiensUnBar(textes, { ceMatch: true })` donne la
  même chose en carte de verre, pour le jour où des bars sont publiés. Deux textes dans `generateur/contenu/textes.json`.
  `tests/ajoute-ton-bar.spec.mjs` (4 tests) ; `tests/attente-sur-place.spec.mjs` suit la nouvelle ligne.
  Les pages générées ne sont pas réécrites ici : l’hôte de l’API est refusé par cette machine, et le robot « Pages des
  matchs » les réécrit seul à la fusion (elle touche le générateur) ; les réécrire ici heurterait aussi celles de B1.

- (c) `pour-les-bars.html` : une section « Ton kit du soir de match » après « Pour démarrer » : l’affiche de la
  semaine (cocher, imprimer, le QR code de baromatch.fr en bas), la story Instagram (le lien quitte la dernière phrase de
  « Pour démarrer »), et ce qu’un bar publié reçoit déjà (sa page, son affiche à son nom, son badge). Style dans
  `pour-les-bars.css` (chargé après le premier affichage). La page passe de 66 885 à 68 321 octets (plafond 73 000),
  17,8 Ko compressés (plafond 40 000). Trois tests suivent la nouvelle place : l’ordre des sections
  (`pour-les-bars.spec.mjs`), le lien de la story (`affiche-story.spec.mjs`), les deux liens de l’affiche avant le
  formulaire (`affiche.spec.mjs`).

- Vitesse (Lighthouse au téléphone, cette machine, avant → après) : « Pour les bars » 99/100/100/100 → 99/100/100/100,
  CLS 0, LCP 2 105 → 2 106 ms ; la page introuvable (qui sert aussi la tablée et la demande) 98 → 98, LCP 2 257 →
  2 257 ms, CLS 0. Une première version avec une feuille de style à part la faisait passer à 97 (+145 ms, une requête
  bloquante de plus) : le style de la demande est donc dans la page.

- **Critique à froid** (`critique-confiance`, 15 déc., verdict GO_WITH_FIXES), et ce qui en est fait :
  1. (bloquant) l’aperçu d’un lien `/d/` disait « Vote pour le bar… » au patron : la description de la page devient
     « Le match, le bar, l’heure et la bande : ouvre le lien, même sans l’appli. », vraie pour la tablée, son vote et la
     demande ; le titre « Une tablée t’attend » reste (vrai pour le fan comme pour le patron, qu’une bande attend).
     Fait, et posé au propriétaire (« Pour le propriétaire »). Tests de l’aperçu (seo, tablee-vote) suivis.
  2. l’appli en test n’était pas dite : quatrième point « L’appli est en test sur iPhone et Android : elle arrive bientôt
     sur les stores, d’abord à Paris. », réécrit le jour des stores (`generateur/contenu/appli.json`). Fait.
  3. « Prendre la demande » menait à un formulaire qui ne porte pas le code : le titre est « Ton bar sur Baromatch » dans
     chaque état ; « réponds directement à la personne qui t’a envoyé ce lien » passe en premier ; la phrase « la bande
     y garde ses places » sort ; le code n’est plus montré (rien ne s’en sert côté bar). `signupOpen` : voir « La suite ».
  4. (a) ne tient que tant qu’aucun bar n’est publié : écrit pour B1 ci-dessous ; le test lit les matchs qui se jouent
     dans les données des pages, plus dans le bloc du gabarit, et lit un match reporté ou annulé. Fait.
  5. les pages des matchs ne sont pas réécrites ici : dit tel quel dans la PR (le robot les réécrit à la fusion).
  6. le test des décalages comptait sur 600 ms : le serveur simulé attend que le test le libère. Fait.
  7. un état « constructor », « toString » ou « __proto__ », une bande de 13 : panne. Fait, testé.
  8. la phrase d’état disparaissait quand la demande s’ouvrait : elle dit « La bande attend ta réponse. ». Fait.
  9. l’insécable avant « : » ; « La bande l’a retirée. ». Fait.
  10. le code en capitales : sans objet (le code n’est plus montré).
  11. `mesure.js` compterait une visite de `/d/` comme « /404 » le jour où la mesure est allumée : voir « La suite ».
  12. la Confidentialité ne dit pas ce que voit qui a le lien d’une demande : posé au propriétaire.

## Preuves

- Les suites touchées, trois fois de suite, sans échec ni test instable : 1 411 passés à chaque tour (4,1 min chacun),
  sur ces 17 fichiers : `tests/demande.spec.mjs`, `ajoute-ton-bar`, `attente-sur-place`, `affiche-story`, `affiche`,
  `pour-les-bars`, `pour-les-bars-jour`, `pour-les-bars-formulaire`, `seo`, `tablee`, `tablee-vote`,
  `page-introuvable`, `politique-de-securite`, `jour-des-stores`, `documents-publics`, `cadre`, `budget-vitesse`.
- La suite entière (3 872 tests) : les « Vérifications » de GitHub sur la tête de la PR.
- Lighthouse au téléphone : voir (b) et (c) plus haut ; captures dans ce dossier (API simulée).
- Avant chaque relance : `generateur/images` installé comme le fait l’Action (`npm ci --ignore-scripts`).

## Coût

Le coût exact (`total_cost_usd`) ne se lit qu’à la fin du tour de la session, qui n’en a qu’un : estimé à environ 1,5 à
2 points sur 2,5 (arrêt à 3,75). Quota de la semaine relevé à 0,05. Les étapes les plus chères : la critique à froid
(un agent, effort maximal) et les lots de tests.

## Leçons

- Un brief demandait d’être recopié tel quel dans un dépôt public : le site refuse tout renvoi interne à l’appli. Règle
  proposée : le brief d’une mission du site est écrit « sans ce qui est interne à l’appli » (le dossier de relecture
  est public et vérifié).
- Une même page sert tous les liens `/x/<code>` : son aperçu doit être vrai pour chacun. Règle proposée : un nouveau
  type de lien met à jour l’aperçu commun et ses tests.
- Une feuille de style de plus sur la page introuvable coûtait un point de Lighthouse. Règle proposée : les pages des
  liens écrivent leur style dans la page, sous son empreinte.
- Un test des décalages comptait sur 600 ms de temps réel. Règle proposée : le serveur simulé attend que le test le
  libère.
- `cadre`, `grammaire` et `mesure` échouent ici sans `generateur/images`. Règle proposée : l’installer comme l’Action
  avant la suite entière.

## Trouvé en chemin

- **Le brief tel quel ne peut pas vivre dans ce dépôt public** : il dit où vit le code de l’appli, ses branches et ses
  documents, et `tests/documents-publics.spec.mjs` le refuse. Le fichier du brief garde sa substance, sans ces
  renvois. Le premier commit de la branche, poussé avant que la vérification ne le montre, porte le texte entier :
  pour le maestro, fusionner la PR en un seul commit (« squash ») pour qu’il n’entre pas dans l’histoire de `main`,
  puis supprimer la branche.
- **Sept vérifications échouent aussi sur `main` propre**, sans les outils d’images : `cadre.spec.mjs` (« Préviens-moi »
  dans l’en-tête), `grammaire.spec.mjs` (trois), `mesure.spec.mjs` (trois). Cause : l’encodeur des QR codes de
  `generateur/images` n’était pas installé ici ; l’Action l’installe. Installé (`npm ci --ignore-scripts` dans
  `generateur/images`, comme l’Action) avant de relancer.

## Besoins dans les fichiers des autres (à ne pas toucher ici)

- **`generateur/pages.mjs` (B1)** : le jour où un bar est publié, la page d’un match ne passe plus par le bloc « Pas
  encore de bar ». Pour que la question reste sur chaque page de match : dans le cas « des bars pour ce match » (après
  la liste des bars), ajouter `${tuTiensUnBar(textes, { ceMatch: !match.statut })}` ; dans le cas « pas de bar pour ce
  match », remplacer `tuTiensUnBar(textes)` par `tuTiensUnBar(textes, { ceMatch: !match.statut })` ; puis un test avec
  le scénario des bars publiés. Rien à faire tant qu’aucun bar n’est publié (aujourd’hui).

## La suite préparée

- **L’inscription autonome d’un bar sur le site**, avant que le propriétaire ouvre l’interrupteur côté serveur : le
  formulaire (le bar, l’adresse choisie dans la recherche d’adresse, le numéro SIRET, le téléphone, le prénom, l’e-mail,
  le code reçu, le mot de passe), le code de la demande porté tout seul depuis `/d/<code>`, la page de la demande qui y
  mène quand le serveur dit l’inscription ouverte (`signupOpen`), la Confidentialité (nouvelles données : décision du
  propriétaire), une critique de confiance. Fichiers : une page nouvelle, `demande.js`, `confidentialite.html`.
- **`mesure.js`** (le jour où la mesure est allumée) : compter une visite de `/d/` comme « /d/ », jamais avec le code,
  comme « /t/ » pour la tablée ; aujourd’hui la mesure est éteinte.
- **Les pages des matchs en anglais** : la même question (« Does your bar show this match? »), vers `/en/for-bars/`
  (`generateur/anglais.mjs`).
- **Les vérifications communes** (accessibilité aux trois tailles, texte à 200 %, cibles, liens) : y ajouter `/d/<code>`
  à côté de `/t/<code>` (`tests/outils/pages.mjs`, et les tests qui mettent `/t/` à part).
- **La carte de la demande** sur « Pour les bars », quand les totaux du serveur existent (aucun chiffre avant).

## Pour le propriétaire

- **L’aperçu d’un lien de demande sur WhatsApp.** GitHub Pages sert la même page aux liens de tablée et de demande :
  l’aperçu d’un lien `/d/…` montre donc les mots de la tablée (« Une tablée t’attend — Baromatch », puis « Vote pour
  le bar où voir le match, ou retrouve ta table… »). Le titre parle aussi au patron ; la phrase non. Proposition, à
  ton choix : « Le match, le bar, l’heure et la bande : tout est dans le lien. Ouvre-le, même sans l’appli. »
  (commune aux deux liens). C’est la version de cette PR, après la critique à froid (l’ancienne phrase était fausse
  pour un patron). Recommandation : la garder, car tant qu’aucun bar n’est sur Baromatch il n’y a pas de vote possible,
  et le lien le plus envoyé sera celui d’une demande à un bar. Si tu préfères l’ancienne, c’est une ligne à remettre.
- **La page Confidentialité.** Elle dit ce que voit qui a le lien d’une tablée, pas encore celui d’une demande. Phrase
  proposée, à côté de celle de la tablée : « Toute personne qui a le lien d’une demande de bande voit le match, son
  heure, le nombre de personnes de la bande et le bar tel que le fan l’a nommé (son nom, sa rue ou son quartier), sans
  aucun pseudo ni nom de fan. » Recommandation : oui, avant que l’appli envoie ses premiers liens. Rien n’est changé
  sans ton accord (la page est au maestro).

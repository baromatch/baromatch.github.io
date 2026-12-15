# B2 — « Ajoute ton bar » et la demande d’une bande : où en est la mission

Mis à jour après chaque pas poussé (la session peut s’arrêter d’un coup). Branche `claude/b2-demande-au-bar`, partie de
`main` le 14 décembre 2026 (le passage des pages de 15 h 53). Le brief, sans ce qui est interne à l’appli, est dans ce
dossier. Rien n’est en ligne : le maestro du compte principal fusionne, jamais cette session. Budget 2,5 points, arrêt
à 3,75. Ce dépôt est public : ni ce fichier ni la PR ne disent rien d’interne à l’appli (où vit son code, ses branches, ses documents).

**Reprendre ici** : (b), (a) et (c) sont faits et vérifiés ; suivent les captures, la critique à froid, la fusion de
`main` dans la branche, les suites touchées trois fois, puis la PR. Lire « Le plan », puis « Fait ».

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
  la liste des bars), ajouter `${tuTiensUnBar(textes, { ceMatch: true })}` ; dans le cas « pas de bar pour ce match »,
  remplacer `tuTiensUnBar(textes)` par `tuTiensUnBar(textes, { ceMatch: true })`. Rien à faire tant qu’aucun bar n’est
  publié (aujourd’hui).

## Pour le propriétaire

- **L’aperçu d’un lien de demande sur WhatsApp.** GitHub Pages sert la même page aux liens de tablée et de demande :
  l’aperçu d’un lien `/d/…` montre donc les mots de la tablée (« Une tablée t’attend — Baromatch », puis « Vote pour
  le bar où voir le match, ou retrouve ta table… »). Le titre parle aussi au patron ; la phrase non. Proposition, à
  ton choix : « Le match, le bar, l’heure et la bande : tout est dans le lien. Ouvre-le, même sans l’appli. »
  (commune aux deux liens). Recommandation : oui, car tant qu’aucun bar n’est sur Baromatch il n’y a pas de vote
  possible, et le lien le plus envoyé sera celui d’une demande à un bar. Rien n’est changé sans ton accord.

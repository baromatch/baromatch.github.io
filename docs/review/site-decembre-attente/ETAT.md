# « Préviens-moi » là où le fan arrive : où en est la mission

Mis à jour après chaque pas poussé (la session peut s’arrêter d’un coup). Branche : `claude/site-decembre-attente`,
partie de `main` le 11 décembre 2026 (le passage des pages de 13 h 19). Rien n’est en ligne : le maestro fusionne, jamais cette session.

## La mission

Le propriétaire a dit oui à la question 1 du chantier de décembre le 11 décembre, à 13 h 22 (« Tout bon »). Le texte
du plan, copié tel quel depuis le plan du site (« Le chantier de décembre », sur la branche du relais,
`claude/relais-site`) :

> 3. **« Préviens-moi » là où le fan arrive** (`claude/site-decembre-attente`, 0,8 point, après le oui du
>    propriétaire). Sur la page d’un match et sur « Ce soir », le fan laisse son e-mail sur place (le formulaire des
>    pages de ville : l’e-mail et la ville, sans script), au lieu d’un lien vers l’accueil. Fini quand : un seul
>    formulaire par page, vers la même adresse que celui de l’accueil ; la phrase de la Confidentialité « Depuis une
>    page de ville ou une page en anglais… » nomme aussi ces pages, datée ; le test des 60 % tient (les pages des clubs
>    et des compétitions, indexables, gardent le lien). Fichiers : le gabarit, `generateur/attente.mjs`,
>    `confidentialite.html`, un test. Prête pour le maestro (la Confidentialité change).

Ce que le maestro ajoute :

- **Les données personnelles** : l’adresse mail en est une, et la Confidentialité change. Le formulaire n’envoie rien
  de nouveau à personne de nouveau, n’ajoute ni script ni cookie : il part exactement là où part celui de l’accueil.
- **Fini quand** aussi : des tests qui échouent avant et passent après ; les vérifications du site au vert ; une
  dernière relecture à froid sur la confiance (les données personnelles et la loi d’abord).
- **La PR** : une seule, en brouillon vers `main`, qui commence par « prête #N — fusionnable : oui » une fois finie ;
  jamais marquée prête, jamais fusionnée ici. `main` est fusionné dans la branche s’il a bougé (jamais de rebase).
- **Le budget** : 0,8 point, arrêt à 1,2 ; arrêt propre si le quota de la semaine atteint 0,95.

## Fait

- Le formulaire des pages de ville est sur la page de chaque match à venir et sur « Ce soir », une seule fois, tant
  que l’appli n’est pas ouverte : dans le bloc « Pas encore de bar » (sous la ligne des bars), ou, avec des bars
  publiés, sous les bars d’un match et en bas de « Ce soir ». Même adresse d’envoi que l’accueil
  (`https://formspree.io/f/mqpeedoj`), mêmes champs, aucun script, aucun cookie. Titre sans ville (« Préviens-moi
  quand Baromatch arrive »), Paris choisi d’avance. « Préviens-moi » et le plan y mènent. Les clubs, les compétitions et
  la semaine gardent le lien.
- La Confidentialité nomme ces pages, datée du 11 décembre 2026 (et le plan du site) ; la correction d’une adresse
  n’est dite « remplacée » que depuis l’accueil. Une ligne sous le bouton des formulaires sans script dit que
  l’inscription part chez Formspree. `llms.txt` et sa source (`generateur/contenu/appli.json`) le disent aussi.
- Tests : `tests/attente-sur-place.spec.mjs` (11 tests ; sur la base de la branche, 6 échouent et 5 gardes-fous
  passent), et les tests qui attendaient l’ancien bouton.
- Relecture à froid (données personnelles et loi d’abord, puis les trois visiteurs) : faite ; ses points corrigés,
  sauf ceux qui reviennent au propriétaire (voir la PR).
- Captures avant et après, dans ce dossier (le bloc à 390 et 1440 px et au texte à 200 %, la page entière au
  téléphone, la page de Paris).

- La suite complète, trois fois de suite sur la tête testée : 3 861 passés à chaque fois ; les vérifications de GitHub
  vertes. Lighthouse sur les pages générées du scénario, avant et après : rien ne bouge (le détail est dans la PR).
- La PR #65, en brouillon vers `main`, « prête » pour le maestro.

## Reprendre ici

Rien à construire. Restent au propriétaire : la place dans la formule Formspree (avant la fusion), et la date de la
Confidentialité si la fusion n’a pas lieu le 11 décembre. Après la fusion : lancer « Pages des matchs » à la main (ou
attendre son passage), puis ouvrir une page de match et « Ce soir » au téléphone.

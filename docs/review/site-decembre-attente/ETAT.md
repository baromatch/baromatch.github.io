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

- Lu : le plan, le skill du site, `generateur/attente.mjs`, le gabarit (`gabarits.mjs`, `pages.mjs`, `ce-soir.mjs`,
  `plan.mjs`), la Confidentialité, et les tests qui lisent ces blocs.
- L’adresse d’envoi de l’accueil (`index.html`) et celle des pages de ville (`ENVOI_DE_LA_LISTE`) sont la même :
  `https://formspree.io/f/mqpeedoj`. La politique de sécurité des pages générées permet déjà cet envoi
  (`form-action https://formspree.io`) : rien à ouvrir de plus.

## Reprendre ici

Construire, dans cet ordre : le test (qui échoue sur `main`), le formulaire sur la page d’un match et sur « Ce soir »,
la phrase datée de la Confidentialité, les pages refaites, la suite, les captures, la relecture à froid, la PR.

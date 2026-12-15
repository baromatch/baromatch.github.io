# B13 — La confidentialité d’une demande de bande et de l’inscription d’un bar : où en est la mission

Mis à jour après chaque pas poussé (la session peut s’arrêter d’un coup). Branche `claude/b13-confidentialite-demandes`,
partie de `main` le 15 décembre 2026 à 10 h 55 (Paris) : la tête en ligne à ce moment-là, le passage des pages du
14 décembre à 15 h 53. Le brief, sans ce qui est interne à l’appli, est dans ce dossier. Rien n’est en ligne : le
maestro du compte principal fusionne, jamais cette session. Budget 1 point, arrêt à 1,5. Ce dépôt est public : ni ce
fichier ni la PR ne disent rien d’interne à l’appli (où vit son code, ses branches, ses documents).

**Reprendre ici** : le premier commit (le brief et cet état) est poussé, la PR est ouverte en brouillon vers `main`.
Prochain pas : le nouveau test d’abord (rouge), puis les lignes dans `confidentialite.html` (vert), comme dit dans
« Le plan ».

## Le plan

1. Le brief et cet état, puis la PR en brouillon vers `main`.
2. Dans `confidentialite.html`, sans toucher aux mots validés (seulement la typographie de la page : insécables,
   apostrophes, guillemets) :
   - « Combien de temps », dans la partie de l’appli : la ligne de l’étape 26 de l’effacement automatique (les demandes
     qu’une bande envoie à un bar qui n’est pas encore sur Baromatch) ;
   - « Qui voit quoi », dans la partie de l’appli, juste après le lien d’invitation de la tablée : la phrase de B2 sur ce
     que voit toute personne qui a le lien d’une demande (`baromatch.fr/d/…`), telle que l’état de B2 la propose ;
   - « Les demandes des bars » : la ligne de l’étape 27 (un bar qui s’inscrit tout seul).
3. Un nouveau test, `tests/confidentialite-demandes.spec.mjs`, qui épingle ces trois phrases mot pour mot, chacune à sa
   place : rouge avant, vert après. Les tests qui épinglent déjà une section touchée suivent.
4. Les suites touchées trois fois de suite (heure de Paris et UTC), la critique à froid (`critique-confiance`), ses
   corrections en une poussée.
5. Le dernier commit (la date de la page, son `lastmod` dans `sitemap.xml`, les assertions de date de
   `confidentialite-verite`, `liste-attente-villes` et `tablee-vote`) : seulement une fois #66 (B1, à qui est
   `sitemap.xml`) et #67 (B2, qui touche `tablee-vote`) fusionnées ; sinon, arrêt, et la PR le dit.

## Les PR ouvertes au départ (15 décembre, 10 h 57)

- Site : #66 (B1, 264 fichiers : le générateur, les pages générées, `sitemap.xml`, des tests) et #67 (B2, 27
  fichiers : `404.html`, `demande.js`, « Pour les bars », le gabarit des pages des matchs, des tests dont
  `tablee-vote`, `seo` et `documents-publics`). Aucune ne touche `confidentialite.html`, ni
  `confidentialite-bars.spec.mjs`, `confidentialite-verite.spec.mjs` ou `liste-attente-villes.spec.mjs`.
- Appli : ses PR ouvertes, relevées une à une ; aucune ne touche ce dépôt, et cette mission ne touche pas l’appli.

## Fait

- Le brief, dans sa version publique dès le premier commit (voir « Trouvé en chemin »), et cet état.

## Preuves

- (à venir : les suites touchées, trois fois de suite, et la critique à froid)

## Coût

Le coût exact (`total_cost_usd`) ne se lit qu’à la fin d’un tour de la session. Au départ : quota de la semaine
« autorisé », sans usage payant.

| Étape | $ début | $ fin | Points |
|---|---|---|---|
| Lecture, PR ouvertes, premier commit | 0 | (à la fin du tour) | |

## Trouvé en chemin

- **Le brief ne peut pas vivre mot pour mot dans ce dépôt public** : il dit où vit le code de l’appli, ses branches et
  ses documents, et `tests/documents-publics.spec.mjs` le refuse (B2 l’a appris : son premier commit portait le texte
  entier). Le fichier du brief garde sa substance, sans ces renvois, dès le premier commit : rien à « squasher » ici.

## Besoins dans les fichiers des autres (à ne pas toucher ici)

- Aucun pour l’instant. `sitemap.xml` (B1) et `tests/tablee-vote.spec.mjs` (B2) ne changent qu’au dernier commit,
  une fois leurs PR fusionnées.

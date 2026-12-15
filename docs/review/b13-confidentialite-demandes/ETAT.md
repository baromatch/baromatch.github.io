# B13 — La confidentialité d’une demande de bande et de l’inscription d’un bar : où en est la mission

Mis à jour après chaque pas poussé (la session peut s’arrêter d’un coup). Branche `claude/b13-confidentialite-demandes`,
partie de `main` le 15 décembre 2026 à 10 h 55 (Paris) : la tête en ligne à ce moment-là, le passage des pages du
14 décembre à 15 h 53. PR #68, en brouillon vers `main`. Le brief, sans ce qui est interne à l’appli, est dans ce
dossier. Rien n’est en ligne : le maestro fusionne, jamais cette session. Budget 1 point, arrêt à 1,5. Ce dépôt est
public : ni ce fichier ni la PR ne disent rien d’interne à l’appli (où vit son code, ses branches, ses documents).

**Reprendre ici** : les lignes sont dans `confidentialite.html` et épinglées par `tests/confidentialite-demandes.spec.mjs`
(rouge avant, vert après). Prochain pas : la critique à froid (`critique-confiance`), ses corrections, puis les suites
touchées trois fois de suite (heure de Paris et UTC). Le dernier commit (la date) attend la fusion de #66, puis de #67.

## Le plan

1. Le brief et cet état, puis la PR en brouillon vers `main` (#68). Fait.
2. Dans `confidentialite.html`, les mots décidés le 15 décembre par le maestro, par délégation du propriétaire (B2 n’en
   ajoute aucun : toutes les lignes d’une demande de bande sont dans cette PR) :
   - « Ce qu’on collecte » : les demandes aux bars, avec un renvoi à leur section ;
   - « Pourquoi, et sur quelle base » : le contrat ;
   - « Qui voit quoi », juste après le lien de la tablée : qui a le lien d’une demande ;
   - une section nouvelle, « Tes demandes aux bars », entre « Propose ton bar » et « Mes bars » : ce qu’on garde, qui la
     voit, combien de temps ;
   - « Combien de temps » : la ligne de l’étape 26 de l’effacement automatique, mot pour mot ;
   - « Quand tu supprimes ton compte », « Tout de suite » : les demandes aux bars ;
   - le site : « La page d’une demande » (`baromatch.fr/d/…`), après le vote « On va où ? » ;
   - « Les demandes des bars » : la ligne de l’étape 27 (un bar qui s’inscrit tout seul), mot pour mot, sous son propre
     titre, après la liste du formulaire, dont le texte validé reste tel quel.
   Chaque phrase a été vérifiée dans le code du serveur et dans la page de B2 (voir « Preuves »). Fait.
3. Un nouveau test, `tests/confidentialite-demandes.spec.mjs`, qui épingle ces phrases mot pour mot, chacune à sa place ;
   `tests/confidentialite-bars.spec.mjs` lit le texte du formulaire jusqu’au titre de l’inscription, et vérifie que seuls
   ce titre et son paragraphe suivent. Fait.
4. La critique à froid (`critique-confiance`), ses corrections en une poussée, puis les suites touchées trois fois de
   suite (heure de Paris et UTC).
5. Le dernier commit (la date de la page, son `lastmod` dans `sitemap.xml`, les assertions de date de
   `confidentialite-verite`, `liste-attente-villes` et `tablee-vote`) : seulement une fois #66 (B1, à qui est
   `sitemap.xml`) puis #67 (B2, qui touche `tablee-vote`) fusionnées, et le jour même de la fusion de cette PR ; sinon,
   arrêt, et la PR le dit.

## Les PR ouvertes au départ (15 décembre, 10 h 57)

- Site : #66 (B1, 264 fichiers : le générateur, les pages générées, `sitemap.xml`, des tests) et #67 (B2, 27
  fichiers : `404.html`, `demande.js`, « Pour les bars », le gabarit des pages des matchs, des tests dont
  `tablee-vote`, `seo` et `documents-publics`). Aucune ne touche `confidentialite.html`, ni
  `confidentialite-bars.spec.mjs`, `confidentialite-verite.spec.mjs` ou `liste-attente-villes.spec.mjs`.
- Appli : ses PR ouvertes, relevées une à une ; aucune ne touche ce dépôt, et cette mission ne touche pas l’appli.

## Fait

- Le brief, dans sa version publique dès le premier commit (voir « Trouvé en chemin »), et cet état. Le brief ne garde
  que la mission, ses règles et son budget en points (décision du maestro, 15 décembre).
- Le poste `redacteur` a été lancé, puis arrêté quand les mots décidés par le maestro sont arrivés : il ne restait à
  écrire que le premier point de « Tes demandes aux bars », fait d’après la liste du maestro et relu par la critique.
- Les lignes de `confidentialite.html` (voir « Le plan », point 2) et leurs tests.

## Preuves

- Rouge avant : sur la page d’avant, `confidentialite-demandes.spec.mjs` échoue partout (10 tests sur 10) et
  `confidentialite-bars.spec.mjs` échoue sur la suite de la section (pas de titre d’inscription).
- Vert après : `confidentialite-demandes`, `confidentialite-bars`, `confidentialite-bars-contactes`,
  `confidentialite-verite`, `typographie`, `documents-publics` et `pages-de-texte` : 735 passés.
- Chaque phrase, vérifiée dans le code du serveur (sa version publiée) et dans la page de B2 : ce que garde une demande
  (le match, la bande, le nom du bar, la rue ou le quartier s’il est donné, l’arrondissement tiré du code postal ou de la
  rue, l’état, le bar qui la prend, les dates, le compte) ; le « Je veux le voir » enregistré avec elle ; ce que lit qui
  a le lien (le match et son heure, la bande, le bar tel que nommé, l’état, si un bar l’a prise sans dire lequel ; jamais
  la personne) ; ce que lit le bar qui la prend (jamais la personne, ni le nom ou la rue tapés), jusqu’à 3 heures après
  le coup d’envoi, sauf demande retirée ; une demande retirée ou close se lit encore par son lien jusqu’à son
  effacement, 30 jours après le match ; l’export et l’effacement du compte ; la page `/d/` sans cookie ni stockage.
- (à venir : la critique à froid, les suites touchées trois fois de suite)

## Coût

Le coût exact ne se lit qu’à la fin d’un tour de la session. Au départ : quota de la semaine « autorisé », sans usage
payant.

| Étape | Points |
|---|---|
| Lecture, PR ouvertes, premier commit, les lignes et leurs tests | (à la fin du tour) |

## Trouvé en chemin

- **Le brief ne peut pas vivre mot pour mot dans ce dépôt public** : il dit où vit le code de l’appli, ses branches et
  ses documents, et `tests/documents-publics.spec.mjs` le refuse (B2 l’a appris). Le fichier du brief garde sa
  substance, sans ces renvois.

## Besoins dans les fichiers des autres (à ne pas toucher ici)

- Aucun. `sitemap.xml` (B1) et `tests/tablee-vote.spec.mjs` (B2) ne changent qu’au dernier commit, une fois leurs PR
  fusionnées.

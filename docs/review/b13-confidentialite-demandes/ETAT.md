# B13 — La confidentialité d’une demande de bande et de l’inscription d’un bar : où en est la mission

Mis à jour après chaque pas poussé (la session peut s’arrêter d’un coup). Branche `claude/b13-confidentialite-demandes`,
partie de `main` le 15 décembre 2026 à 10 h 55 (Paris) : la tête en ligne à ce moment-là, le passage des pages du
14 décembre à 15 h 53. PR #68, en brouillon vers `main`. Le brief, sans ce qui est interne à l’appli, est dans ce
dossier. Rien n’est en ligne : le maestro fusionne, jamais cette session. Budget 1 point, arrêt à 1,5. Ce dépôt est
public : ni ce fichier ni la PR ne disent rien d’interne à l’appli (où vit son code, ses branches, ses documents).

**Reprendre ici** : la mission est finie pour son périmètre : « prête #68 — fusionnable : oui ». `main` est fusionnée
dans la branche (après #66 et #67) et la date est celle du 15 décembre. Il reste :
1. **Si la fusion n’a pas lieu le 15 décembre** : ce jour-là, fusionner `main` dans la branche (jamais de rebase ni de
   force push), puis mettre la date du jour dans ces sept lignes : « Mise à jour le … » en haut de `confidentialite.html` ;
   le `lastmod` de `confidentialite.html` dans `sitemap.xml` ; les assertions de date de
   `tests/confidentialite-verite.spec.mjs` (deux), `tests/liste-attente-villes.spec.mjs` (la date affichée et la ligne
   du plan du site) et `tests/tablee-vote.spec.mjs` (une). Relancer ces trois tests, `confiance` (la date affichée doit
   être le `lastmod`), `mesure` et `confidentialite-demandes`, trois fois de suite.
2. **(h) et (i)**, ajoutés par le maestro le 15 décembre à 11 h 20 : voir « La suite préparée ». Cette session a passé
   400 000 jetons de contexte : une session neuve les fait, dans une deuxième PR partie de la tête de cette branche, pour
   que tout soit en ligne ensemble.
3. Les réponses aux quatre questions de « Pour le propriétaire » (dans la PR).

## Le plan

1. Le brief et cet état, puis la PR en brouillon vers `main` (#68). Fait.
2. Dans `confidentialite.html`, les mots décidés le 15 décembre par le maestro, par délégation du propriétaire (B2 n’en
   ajoute aucun : toutes les lignes d’une demande de bande sont dans cette PR) :
   - « Ce qu’on collecte » : les demandes aux bars, avec un renvoi à leur section ;
   - « Pourquoi, et sur quelle base » : le contrat ;
   - « Qui voit quoi », juste après le lien de la tablée : qui a le lien d’une demande ;
   - une section nouvelle, « Tes demandes aux bars » (`#demandes-aux-bars`), entre « Propose ton bar » et « Mes bars » :
     ce qu’on garde, le « Je veux le voir » qui va avec, qui la voit, combien de temps ;
   - « Combien de temps » : la ligne de l’étape 26 de l’effacement automatique, mot pour mot ;
   - « Quand tu supprimes ton compte », « Tout de suite » : les demandes aux bars ;
   - le site : « La page d’une demande » (`#page-demande`, `baromatch.fr/d/…`), après le vote « On va où ? » ;
   - la ligne de l’étape 27 (un bar qui s’inscrit tout seul), sous son propre titre (`#inscription-du-bar`), juste après
     « Les demandes des bars », dont le texte validé reste tel quel.
   Fait, chaque phrase vérifiée dans le code du serveur et dans la page de B2.
3. Un nouveau test, `tests/confidentialite-demandes.spec.mjs`, qui épingle ces phrases mot pour mot, chacune à sa place.
   Fait.
4. La critique à froid (`critique-confiance`), ses corrections en une poussée, puis les suites touchées trois fois de
   suite (heure de Paris et UTC). Fait.
5. Le dernier commit (la date), une fois #66 puis #67 fusionnées (à 11 h 32 et 11 h 59) : `main` fusionnée dans la
   branche, puis le 15 décembre partout. Fait.

## Les PR ouvertes au départ (15 décembre, 10 h 57)

- Site : #66 (B1, 264 fichiers : le générateur, les pages générées, `sitemap.xml`, des tests) et #67 (B2, 27
  fichiers : `404.html`, `demande.js`, « Pour les bars », le gabarit des pages des matchs, des tests dont
  `tablee-vote`, `seo` et `documents-publics`). Aucune ne touche `confidentialite.html` ni les tests que cette PR change.
- Appli : ses PR ouvertes, relevées une à une ; aucune ne touche ce dépôt, et cette mission ne touche pas l’appli.

## Fait

- Le brief, dans sa version publique dès le premier commit, et cet état. Le brief ne garde que la mission, ses règles
  et son budget en points (décision du maestro, 15 décembre).
- Le poste `redacteur` a été lancé, puis arrêté quand les mots décidés par le maestro sont arrivés : il ne restait à
  écrire que le premier point de « Tes demandes aux bars », fait d’après la liste du maestro et relu par la critique.
- Les lignes de `confidentialite.html` (voir « Le plan », point 2) et leurs tests.
- **La critique à froid** (`critique-confiance`, 15 décembre, verdict GO_WITH_FIXES), et ce qui en est fait :
  1. (bloquant) La ligne validée de l’étape 27 disait l’inscription jamais confirmée « effacée dans l’heure » : elle
     l’est une à deux heures après ses 15 minutes (l’effacement automatique passe une fois par heure et efface ce qui a
     fini depuis plus d’une heure). Corrigé : « puis est effacé une à deux heures plus tard si tu ne l’as pas donné ».
     Posé au propriétaire ; la même phrase est à corriger côté serveur (pour le maestro).
  2. La ligne de l’inscription était sous « Les demandes des bars », dont le texte validé dit « Rien d’autre » et
     qu’aucun compte n’est relié à une demande, et le test de cette section avait été élargi pour la laisser entrer.
     Corrigé : elle a son propre titre, juste après ; `tests/confidentialite-bars.spec.mjs` est revenu tel qu’il était
     sur `main` et passe sans changement ; l’ordre des titres est épinglé (`confidentialite-bars-contactes`), et le
     nouveau test vérifie que ce paragraphe n’a aucun lien.
  3. La partie de l’inscription n’a ni base légale, ni ce que dit l’export, ni le mail qui nous prévient : posé au
     propriétaire (un engagement : effacer ce mail à la même date).
  4. Le « Je veux le voir » d’une demande remplace la bande et l’arrondissement déjà donnés, et reste si la demande est
     retirée : dit.
  5. L’arrondissement se lit aussi dans un quartier : dit (« le code postal, la rue ou le quartier »). La ligne validée
     de l’étape 26 dit « sa rue », la section « sa rue ou son quartier » : posé au propriétaire.
  6. L’ordre de mise en ligne (la page de la demande est celle de #67 ; l’appli n’envoie pas encore de demande) : écrit
     pour le maestro.

## Preuves

- Rouge avant : sur la page d’avant, `confidentialite-demandes.spec.mjs` échoue partout (10 tests sur 10).
- Vert après : `confidentialite-demandes`, `confidentialite-bars` (tel que sur `main`), `confidentialite-bars-contactes`,
  `confidentialite-verite`, `typographie`, `documents-publics` et `pages-de-texte` : 735 passés.
- Les 36 fichiers de tests qui lisent la page (ou toutes les pages) passent sur la tête de départ : 2 689 passés.
- Chaque phrase, vérifiée dans le code du serveur (sa version publiée) et dans la page de B2, par cette session puis par
  la critique : ce que garde une demande ; le « Je veux le voir » enregistré avec elle ; ce que lit qui a le lien (le
  match et son heure, la bande, le bar tel que nommé, l’arrondissement, l’état, si un bar l’a prise sans dire lequel ;
  jamais la personne) ; ce que lit le bar qui la prend (jamais la personne, ni le nom ou la rue tapés), jusqu’à 3 heures
  après le coup d’envoi, sauf demande retirée ; une demande retirée ou close se lit encore par son lien jusqu’à son
  effacement, 30 jours après le match ; l’export et l’effacement du compte ; la page `/d/` sans cookie ni stockage.
- Après les corrections de la critique : les 37 fichiers de tests qui lisent la page (ou toutes les pages), trois fois de
  suite (Paris, UTC, Paris) : 2 700 passés à chaque tour, aucun échec, aucun test instable.
- Après la fusion de `main` (#66, #67, les pages de 12 h) et la date : les mêmes 37 fichiers, trois fois de suite (Paris,
  UTC, Paris) : 2 836 passés à chaque tour, aucun échec, aucun test instable ; les « Vérifications » de GitHub (la suite
  entière) en succès sur la tête de ce code, deux fois (l’envoi et la PR).
- Les captures de ce dossier : « Tes demandes aux bars », « La page d’une demande » et « Si ton bar s’inscrit tout seul »,
  au téléphone (390 px), à l’ordinateur (1 440 px) et au téléphone avec le texte à 200 %.

## Coût

Le coût exact ne se lit qu’à la fin d’un tour de la session. Au départ : quota de la semaine « autorisé », sans usage
payant.

| Étape | Points (cumul) |
|---|---|
| Lecture, PR ouvertes, premier commit, les lignes et leurs tests (fin du premier tour, 11 h 12) | environ 0,5 |
| La critique à froid (un agent, effort maximal) et ses corrections | environ 0,8 |
| La fusion de `main`, la date, les trois tours, l’état final | environ 0,85 |

Les étapes les plus chères : la critique à froid (un agent, effort maximal) et la lecture du départ. Quota de la semaine
relevé à 0,63, sans usage payant.

## Trouvé en chemin

- **Le brief ne peut pas vivre mot pour mot dans ce dépôt public** : il dit où vit le code de l’appli, ses branches et
  ses documents, et `tests/documents-publics.spec.mjs` le refuse (B2 l’a appris). Le fichier du brief garde sa
  substance, sans ces renvois.
- **Une ligne validée peut être fausse** : celle de l’étape 27 disait « dans l’heure ». Leçon proposée : une ligne de
  confidentialité se relit contre le rythme réel de l’effacement (une fois par heure), pas seulement contre sa règle.

## Besoins dans les fichiers des autres (à ne pas toucher ici)

- `sitemap.xml` (B1) et `tests/tablee-vote.spec.mjs` (B2) ne changent qu’au dernier commit, une fois leurs PR
  fusionnées.
- Côté serveur (pas dans ce dépôt) : la ligne de l’étape 27 et une phrase de l’export disent « dans l’heure » ; le maestro
  a le détail.

## La suite préparée

- **(h) et (i), décidés par le maestro le 15 décembre à 11 h 20, par délégation du propriétaire** (à faire par une session
  neuve : celle-ci a passé 400 000 jetons de contexte) :
  - (h) Dans `confidentialite.html`, une partie « Les capitaines et les associations que nous contactons », sur le
    modèle de « Les bars que nous contactons » : ce qu’on garde (les candidatures de capitaine envoyées par mail à
    contact@baromatch.fr, et la liste privée des capitaines : le club et un prénom ou un pseudo ; les réponses des
    associations de supporters), d’où ça vient, pourquoi, la base légale, les durées, pour refuser, les droits,
    contact@baromatch.fr. Les durées, décidées : un capitaine, tant qu’il l’est, puis 3 mois au plus ; un candidat non
    retenu, 3 mois après notre réponse ; une association, 3 mois après le dernier message ; après un refus, seulement le
    nom de l’association et la date, pour ne plus jamais lui écrire ; toujours plus tôt sur demande. Une ancre stable.
    Pas de ligne sur la chaîne WhatsApp (comme le compte X, ce n’est qu’un lien : Baromatch ne garde rien de ses
    abonnés).
  - (i) La version longue de l’appel aux capitaines, en page française du site, pour qu’elle soit en ligne avec (h) :
    le texte de la mission B4 tel qu’il est (le maestro dit où le lire) ; « [durée de conservation à décider] » devient
    « tant que tu es capitaine, puis 3 mois au plus ; si tu n’es pas retenu, 3 mois après notre réponse », et son lien de
    confidentialité mène à l’ancre de (h). Les conventions des pages françaises du site (la tête, le pied entre les
    marques `pied:debut` et `pied:fin`, `sitemap.xml`, la liste des pages des tests communs), tutoiement, pas de « ! »,
    rien qui pousse à boire ; les mots passent par un rédacteur, puis `critique-confiance` avec le reste.
  - Dans « Pour le maestro » : l’adresse de la page et l’ancre de (h), une ligne chacune (la mission B4 en a besoin).
    Dans « Pour le propriétaire », le seul geste : « Avant le lundi 4 janvier, dis oui à la fusion de cette PR (la partie
    Confidentialité et la page de l’appel) ».
- **L’inscription d’un bar, complète** (avec la PR du formulaire d’inscription, avant que le propriétaire ouvre
  l’inscription) : sa base, le code et le mail qui nous prévient (par Resend), ce que l’export en dit, ce qui est
  obligatoire ; selon les réponses du propriétaire.

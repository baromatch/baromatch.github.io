# Deuxième passage du site : la page d'état

Branche : `claude/site-deuxieme-passage-21dec`. Rien de cette branche n'est en ligne. Ce dossier (`.labo/passage-2/`) est un
atelier : `ateliers.bundle` et `outils/` sortent de la branche avant la fusion vers `main`.

## Reprendre ici

1. **Récupérer les ateliers** (chaque famille de pages a sa branche locale, avec toute son histoire) :
   `git fetch .labo/passage-2/ateliers.bundle 'refs/heads/b3/*:refs/heads/b3/*'`, puis
   `git worktree add ../site-wt/<atelier> b3/<atelier>` pour chacun, avec un lien vers `node_modules` (et vers
   `generateur/images/node_modules`).
2. **Réunir** : la branche `b3/integration` a déjà les petites pages, Presse, « Pour les bars », la Boutique, les images de
   partage, le pied de page et les pièces communes. Restent à fusionner, dans cet ordre : `b3/pages` (la page d'un match),
   `b3/soir` (« Ce soir », « La semaine »), `b3/clubs`, `b3/villes`, `b3/barpages`, `b3/accueil`, `b3/apropos`, puis les derniers
   commits de `b3/affiches`, `b3/presse`, `b3/petites`, `b3/bars`. Les conflits attendus : `generateur/pages.mjs`,
   `generateur/ce-soir.mjs`, `generateur/contenu/textes.json` et les specs communes (garder les deux côtés).
3. **Fusionner la tête finale de `claude/site-direction-21dec`** avant de toucher à l'accueil : son premier écran est nouveau
   (la rue de Paris allumée derrière le sous-bock). Choisir ensuite, images côte à côte, entre cette rue et la table de bois.
4. **Finir chaque atelier** : ses vérifications (celles qui lisaient l'ancienne page se réécrivent, jamais plus faibles).
5. `npm run cadre`, `npm run generer` ; `outils/css-mort.py` sur `styles.css` et `regarder.css` (les règles que plus personne n'emploie).
6. Les captures neuves de l'appli : `captures/CAPTURES.md` (une seule et même soirée partout ; toutes ensemble, jamais une par une).
7. Les pages en anglais, dans la même maison (`generateur/anglais.mjs`) : pas commencées.
8. Vérifier : `outils/peigne.mjs` (débordements, sauts, axe, cibles), `outils/lh.mjs` (Lighthouse), la suite entière (elle tourne en
   dix parts sur GitHub à chaque envoi de la branche), puis le jury final (`outils/jury-final.js`).

## La direction, choisie par un jury à l'aveugle entre trois pistes construites pour de vrai

« Carton, sous la lampe » : une table la nuit, une lampe en haut à gauche, un seul objet de carton par page, un seul bouton ambre ;
puis la feuille de papier crème, composée comme le programme d'un match. « Une affiche, c'est un match ; un sous-bock, c'est ta
soirée. »

- **L'affiche d'un match, à deux encres** (`generateur/deux-encres.mjs`, `deux-encres.css`) : un disque par club, la nuit là où ils
  se croisent, l'heure au milieu ; au coup d'envoi, l'éclipse, un anneau aux deux couleurs. Elle est la scène d'un match, l'image
  du lien partagé, et elle s'imprime seule en A4 ou A3 (« Ici. », le jour, une ligne où le bar écrit son nom).
- **Les règles communes** : les titres de section ont les lettres normales de l'accueil ; les lettres étroites sont pour l'heure, les
  dates, les noms et le titre de la scène. Au premier écran, la vérité près du bouton (« Pas encore de bar pour ce match. »), puis
  « Gratuite · d'abord à Paris · en test sur iPhone et Android ». Le bouton ambre entier à 390 × 664 et à 1366 × 768.
- **Les objets** : la devanture « Ton bar » (Pour les bars, À propos), Paris en vingt morceaux sur le zinc, le disque géant du club,
  les piles de la semaine, les affiches du soir, le kit de presse, l'étiquette de la boutique, le brassard du capitaine, le téléphone
  en carton des testeurs.

## Ce que chaque atelier a fait, et ce qui lui reste

| Atelier | Pages | État |
|---|---|---|
| `b3/pages` | un match (tous ses états), les pièces communes | la page est là ; specs de l'ancienne page à réécrire |
| `b3/soir` | « Ce soir », « La semaine » | les deux pages sont là ; vérifications à réécrire |
| `b3/clubs` | les clubs, les compétitions, l'agenda | en carton ; specs à finir |
| `b3/villes` | Paris, ses arrondissements, les villes | en carton ; specs à finir |
| `b3/barpages` | la page d'un bar, l'affiche de la semaine, la story | page d'un bar commencée |
| `b3/accueil` | l'accueil | scène en carton et affiches de la semaine ; à revoir avec la rue de la tête finale |
| `b3/bars` | « Pour les bars », en français et en anglais | presque finie ; un saut à 1920 px à corriger |
| `b3/apropos` | À propos | la porte s'ouvre au défilement ; s'arrêter sur le seuil, le grain du papier à corriger |
| `b3/presse` | Presse | presque finie ; specs à réécrire |
| `b3/boutique` | la Boutique, la page introuvable | la boutique est là |
| `b3/petites` | testeurs Android, capitaines, « Comment on choisit », le guide | presque finies |
| `b3/affiches` | les images qu'on partage (`partage.jpg`) | finies, sauf la date et le logo de l'affiche d'un match, à poser sur une seule encre |

## Ce qui n'est pas prouvé

La vitesse des nouvelles pages (Lighthouse), la suite entière des vérifications sur elles, Safari et Firefox, un vrai téléphone.

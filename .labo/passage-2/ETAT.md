# Le deuxième passage du site : où on en est

*Écrit le 21 décembre 2026 à 23:56 (heure de Paris). La mission continue ; ce fichier sert à la reprendre si la session s'arrête.*

## Reprendre ici

**Tout est sur la branche `claude/site-deuxieme-passage-21dec`.** Les seize ateliers y sont fusionnés, sur la tête finale de l'accueil (53135930) ; les pages sont régénérées avec les vrais matchs. Il n'y a plus de paquet d'ateliers à ouvrir.

1. Lire la dernière suite complète sur GitHub (onglet Actions, « Vérifications », la dernière tête de la branche) : corriger ce qui est rouge.
2. Fusionner `main` (le robot y écrit toutes les trois heures) : pour les dossiers générés (`matchs/`, `regarder-le-match/`, `ce-soir/`, `en/matches/`, `agenda/`, `bar/`, `sitemap.xml`), prendre la version de `main`, puis `npm run cadre` et `npm run generer`. Les anciennes images `partage.png` restent tant que leur page existe.
3. Mesurer Lighthouse au téléphone sur chaque famille (98 au moins, accessibilité 100, CLS 0) et écrire les nombres dans la demande de fusion.
4. Montrer aux trois jurés à froid ; corriger leurs dix points ; trois tours au plus.
5. Écrire la demande de fusion (brouillon) et le rapport.

## Ce qui a été choisi, et pourquoi

- « Carton, sous la lampe » pour toute la maison, « l'affiche à deux encres » pour chaque match : le choix d'un jury à l'aveugle entre trois pistes construites pour de vrai.
- L'accueil garde sa table, pas la rue de Paris derrière le premier écran : trois jurés à froid, 3 voix à 0.
- Le comptoir de bois est une seule petite image répétée, éclairée par le style : nette partout, 17 Ko.
- Les pages légales (Confidentialité, Règles de l'appli, Mentions légales, Supprimer mon compte) gardent leur habit d'avant : leur nouvel habit est prêt, sans un mot changé, et attend le oui du propriétaire.

## À enlever avant de fusionner dans `main`

`.labo/` est servi par GitHub Pages : les outils et les captures de travail de `.labo/passage-2/` s'en vont dans le dernier commit ; il ne reste que `proprietaire/`.

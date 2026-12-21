# Le deuxième passage du site : où on en est

*Écrit le 22 décembre 2026 à 00:48 (heure de Paris). La mission continue ; ce fichier sert à la reprendre si la session s'arrête.*

## Reprendre ici

**Tout est sur la branche `claude/site-deuxieme-passage-21dec`.** Les ateliers y sont fusionnés, `main` aussi (le robot du 21 décembre, 23 h 36), et les pages sont régénérées avec les vrais matchs.

1. Lire la dernière suite complète sur GitHub (onglet Actions, « Vérifications », la dernière tête de la branche) : corriger ce qui est rouge.
2. Lire les mesures (« Mesures du passage », un message de commit avec `[mesures]` les lance) : Lighthouse au téléphone, cette branche puis le site en ligne.
3. Si le robot a écrit dans `main` : fusionner `main`, prendre pour les dossiers générés la version de `main`, puis `npm run cadre` et `npm run generer`. Les anciennes images `partage.png` restent tant que leur page existe.
4. Deuxième tour du jury à froid ; corriger ; trois tours au plus.
5. Écrire la demande de fusion (brouillon) et le rapport.

## Le jury, premier tour (trois jurés à froid, 21 décembre)

| | S'arrêter et admirer | Clair en trois secondes |
|---|---|---|
| Le site en ligne | 5,2 | 7,0 |
| La version du soir (l'autre atelier) | 5,5 | 7,2 |
| Ce passage | 8,2 | 8,0 |

La meilleure page : un match (9,0). La plus faible : Paris (6,8), corrigée depuis.

## Ce qui a été choisi, et pourquoi

- « Carton, sous la lampe » pour toute la maison, « l'affiche à deux encres » pour chaque match : le choix d'un jury à l'aveugle entre trois pistes construites pour de vrai.
- L'accueil garde sa table, pas la rue de Paris derrière le premier écran : trois jurés à froid, 3 voix à 0. Il finit dans le bar, à 21:00.
- Le comptoir de bois est une seule petite image répétée, éclairée par le style : nette partout, 5 Ko au téléphone, 16 Ko à l'ordinateur.
- Les pages en anglais ont leur menu et leur pied en anglais ; un lien vers une page en français le dit.
- Les pages légales (Confidentialité, Règles de l'appli, Mentions légales, Supprimer mon compte) gardent leur habit d'avant : leur nouvel habit est prêt, sans un mot changé, et attend le oui du propriétaire.

## À enlever avant de fusionner dans `main`

`.labo/` est servi par GitHub Pages : les notes de `.labo/passage-2/` s'en vont dans le dernier commit ; il ne reste que `proprietaire/`. Le fichier `.github/workflows/mesures-du-passage.yml` s'en va aussi.

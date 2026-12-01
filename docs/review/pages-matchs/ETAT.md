# T19 — Les pages des matchs, des bars, « Ce soir » et l’agenda : où en est la mission

Mis à jour après chaque pas poussé (la session peut s’arrêter d’un coup). Branche de travail : `claude/site-pages-matchs`,
partie de `main` le 1er décembre 2026. Rien n’est en ligne : un aperçu en noindex, puis le oui du propriétaire (le
maestro le lui demande), jamais une fusion faite ici.

## La mission

Les pages générées sur lesquelles un fan arrive depuis une recherche (chaque match, chaque bar, « Ce soir », l’agenda),
et les deux défauts laissés par la mission de l’en-tête : au téléphone (390 px), la ligne de texte qui passe coupée sous
le bord du bandeau du bas ; sur la page d’un match, « English » seul sur sa ligne et le fil d’Ariane sur deux lignes, qui
repoussent le match au milieu du premier écran. Puis, s’il reste du temps, la vitesse de la page Presse. Le but : 9 ou
plus sur les six critères des Apple Design Awards et sur « s’arrêter et admirer », jugés à froid avec l’œil d’un fan, et
des pages rapides au téléphone (Lighthouse dans la PR). Loi Evin, aucun écusson ni logo, jamais l’ancien nom.

## Fait

- Lu : le générateur des pages (pages, gabarits, « Ce soir », agenda, plan de Paris, insignes, partage), leurs styles,
  le robot des pages des matchs, la CI « verifier », et la carte de ce que les tests imposent à ces pages.
- Captures de l’état d’avant (téléphone 390 et ordinateur 1440, avec des bars de démonstration et sans bar).
- Deux pistes lancées, chacune construite pour de vrai dans le générateur, sur une copie de travail locale :
  A « L’affiche » (chaque match a son affiche, aux couleurs des deux clubs, l’heure en très grands chiffres) et
  B « La salle » (la salle dessinée de l’accueil, aux couleurs des deux vrais clubs, l’écran du fond montre ce match).
- Défaut du bandeau du bas : un fondu de la couleur de la page posé juste au-dessus du bandeau efface ce qui va passer
  dessous (la ligne ne se lit plus coupée) ; il part de derrière le bandeau (aucun trou, même au texte à 200 %, où le
  bandeau est plus bas que sa place réservée) ; le pied de nuit passe devant lui (jamais de bande claire sur la nuit) ;
  il ne paraît qu’avec le bandeau. Tests d’abord, lus au pixel (sans fondu : 18:1, la ligne coupée ; avec : au plus
  2:1), et le haut du fondu compte désormais comme le haut du bandeau pour le focus et les boutons.

## En cours

- Les deux pistes (constructeurs au travail), puis le fichier de preuves court et le jury de trois, puis la page du
  choix pour le propriétaire, puis « pistes prêtes » au maestro.

## Reprendre ici

1. Sur une machine neuve : `npm ci --ignore-scripts`, puis la même commande dans le dossier des images du générateur.
   L’API publique n’est pas joignable d’ici : les pages se regardent sur le scénario inventé (bars de démonstration)
   et sur la copie enregistrée (aucun bar), comme les tests.
2. Les pistes vivent sur des copies de travail locales (elles ne sont pas poussées) : si elles sont perdues, les
   refaire d’après leurs consignes (ce dossier n’en garde que les captures).
3. Prochain pas : le jury, la page du choix, « pistes prêtes » au maestro ; attendre le choix (ou la recommandation du
   jury, 30 minutes après qu’il l’a montrée) ; puis construire, tests d’abord.

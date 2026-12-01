# « Pour les bars » (T9) : où en est le travail

Mis à jour à chaque étape poussée (la session peut s’arrêter d’un coup). Branche : `claude/site-pour-les-bars`, partie
de `main` le 1er décembre 2026.

## Le but

La page qu’un patron lit avant de dire oui : en dix secondes, il comprend ce que Baromatch lui apporte un soir de
match, et comment commencer. Visé : 9 sur 10 ou plus sur les six critères des Apple Design Awards (plaisir, inclusion,
innovation, interaction, impact social, visuels) et sur « s’arrêter et admirer », jugé à froid par un œil de patron.

## Reprendre ici

**1er décembre, 11 h 47. Décision (carte blanche du propriétaire, par le maestro, 11 h 44) : A, « La salle
s’allume », avec les deux idées de B (le billet des conditions ; le nom du bar tapé, qui remplit d’avance le
formulaire), puis les corrections prévues** (des écrans de démonstration lisibles au téléphone, une salle plus simple
et plus grande, des chiffres qui s’accordent d’un écran à l’autre, une page plus courte, le transfert sous 180 Ko).
Le quota de ce compte s’arrête : **la construction se fait dans une session neuve, qui a ce dépôt**, d’après
`construire.md` (ce dossier) et le point de départ `pistes/a/piste.patch.txt`. Cette page est le lien des e-mails du
propriétaire aux bars : elle ne part en ligne qu’après qu’il l’a vue sur un téléphone (le prochain maestro la lui
montre), puis par la fusion du maestro.

- **Ensuite** : construire la piste choisie sur cette branche, tests d’abord, d’après `construire.md` (ce dossier). Pour A : partir de `pistes/a/piste.patch.txt`
  (appliqué sur `main` : il ne touche que `pour-les-bars.html`, `pour-les-bars.css` et `pour-les-bars.js`), puis
  corriger ce que le jury a vu, dans l’ordre :
  1. au téléphone, les vrais écrans illisibles (la Console « Ce soir » et « Historique » réduites) : des écrans qui se
     lisent (recadrés sur ce qui compte, ou les écrans étroits) ;
  2. la salle trop chargée (cinq états qui ne se distinguent que par la couleur, des clients minuscules, une réglette
     trop fine pour le pouce, trois heures en 8 secondes) : moins d’états, des formes et des mots, plus grand ;
  3. des chiffres qui se contredisent d’un écran à l’autre (35 places ouvertes et la fiche « il en reste 7 » ; le pass
     « 1 personne » et la porte « 3 personnes » ; la porte « 3 arrivés ce soir » et la Console « 23 ») : ne pas présenter
     ces écrans comme la même soirée, ou ne montrer que ceux qui s’accordent ;
  4. la page plus courte (12 écrans au téléphone) ; « ton équipe compte d’un toucher » dit sans en faire une corvée ;
  5. les idées de B : le billet des conditions (`pistes/b/`), le nom du bar tapé dans la démo puis dans « Nom du bar » ;
  6. le budget : 202 Ko transférés au premier chargement au téléphone (limite 180 : une image des « temps » chargée
     trop tôt) et le JS à 68 941 octets (limite du test : 67 Ko, soit 68 608 octets).
  Puis réécrire les tests de la page (`tests/pour-les-bars.spec.mjs`, `tests/pour-les-bars-jour.spec.mjs` et les
  autres qui la lisent : feuille du patron, budget de vitesse, texte agrandi, bandeau du bas…) ; relecture à froid et
  relecture « trois visiteurs » au téléphone ; `main` fusionné ; la suite entière trois fois ; les tests touchés trois
  fois ; Lighthouse au téléphone (l’« avant » est plus bas) ; captures avant et après (390 et 1440 px, texte à 200 %) ;
  une PR en brouillon vers `main`, « prête #N — fusionnable : oui ». Le maestro relit à froid, fusionne et vérifie en
  ligne. Le propriétaire veut la page en ligne aujourd’hui.

## Fait

- [x] Lu : les tests de la page (contenu, formulaire, jour), le budget de vitesse, la politique de sécurité, la police,
  les documents publics, la CI « Vérifications » ; captures « avant » à 390 px et 1440 px.
- [x] Le cahier des charges commun (`cahier.md`) et les consignes des pistes et du jury (`pistes.md`), dans ce dossier.
- [x] Lighthouse au téléphone de la page d’aujourd’hui (l’« avant », médiane de trois passages, servie comme GitHub
  Pages) : vitesse 99, accessibilité 100, bonnes pratiques 100, SEO 100, LCP 2,10 s, FCP 1,35 s, TBT 0, CLS 0, 315 Kio.
- [x] Les planches côte à côte pour la page CHOIX (`captures/choix-…`).
- [x] Le jury, trois patrons à froid (Karim, Claire, Thomas) : A à l’unanimité ; leurs verdicts dans `jury/`.
- [x] La page CHOIX pour le propriétaire, et « pistes prêtes » envoyé au maestro (11 h 45).
- [x] La réponse (11 h 44) : A, avec le billet des conditions et le nom du bar tapé de B ; la consigne du
  constructeur écrite (`construire.md`).
- [x] Les deux constructeurs lancés (10 h 33), avec deux précisions ensuite : le titre h1 du fondateur gardé mot pour
  mot ; `styles.css` et `generateur/` pas touchés, HTML brut visé sous 73 000 octets, le mouvement de la marque.

## Les deux pistes

- **A, « La salle s’allume »** : la soirée racontée par la salle, de nuit, qui se remplit jusqu’au coup d’envoi ;
  puis les quatre temps du soir avec les vrais écrans (la Console, l’appli, la porte, le bilan).
- **B, « Ton bar, dans l’appli »** : le patron tape le nom de son bar et voit tout de suite ce que verraient les fans ;
  puis ce que le fan voit et ce que le patron voit, côte à côte, le même soir.

## Les règles de la page (tenues par les tests)

- Ce fichier et les captures sont publics : rien d’interne à l’appli, aucun nom de concurrent.
- La loi Evin : rien qui pousse à boire ; la mention sanitaire, exacte, seulement sous l’offre du soir et dans sa
  réponse. Aucun écusson de club, aucun logo de compétition ou de diffuseur. Jamais l’ancien nom de l’appli.
- Rien d’inventé : pas de faux bar, de faux avis, de faux chiffre ; les démonstrations sont étiquetées.
- Le formulaire, son script et la page anglaise (/en/for-bars/, qui partage la feuille et le script) restent
  intacts ; l’en-tête et le pied de page ne sont pas à cette mission.
- Mise en ligne : seulement sur le oui du propriétaire, par le maestro.

## Notes de la première session (1er décembre, 10 h 20 – 11 h 50)

- **Ce qui a coûté le plus** : les deux constructeurs (environ 50 minutes chacun, la plus grosse part du travail), puis
  les trois jurés (6 à 10 minutes chacun, en parallèle).
- **Ce qui a mal tourné** : le guide du site n’était pas lisible d’ici (le maestro l’a transmis) ; la piste A a dépassé
  le budget de transfert au téléphone et n’a pas relancé Lighthouse ; les vrais écrans montrés ensemble se
  contredisent dans leurs chiffres (vu par les trois jurés, pas par moi avant eux) ; un message de commit a annoncé
  525 tests au lieu de 523 (corrigé dans le suivant) ; un nom de fichier en capitales écrit dans cet état a été refusé
  par le test des documents publics (corrigé avant l’envoi).
- **À faire autrement** : donner aux constructeurs, dès le départ, le contrôle des budgets de `tests/budget-vitesse.spec.mjs`
  à lancer eux-mêmes, et la règle « aucun écran ne contredit un autre » ; pour la piste choisie, lancer la relecture
  « trois visiteurs » sur la page servie, pas seulement sur captures.

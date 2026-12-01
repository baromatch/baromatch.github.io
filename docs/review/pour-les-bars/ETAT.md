# « Pour les bars » (T9) : où en est le travail

Mis à jour à chaque étape poussée (la session peut s’arrêter d’un coup). Branche : `claude/site-pour-les-bars`, partie
de `main` le 1er décembre 2026.

## Le but

La page qu’un patron lit avant de dire oui : en dix secondes, il comprend ce que Baromatch lui apporte un soir de
match, et comment commencer. Visé : 9 sur 10 ou plus sur les six critères des Apple Design Awards (plaisir, inclusion,
innovation, interaction, impact social, visuels) et sur « s’arrêter et admirer », jugé à froid par un œil de patron.

## Reprendre ici

**1er décembre, 11 h 35.** **Les deux pistes sont finies**, copiées en entier dans `pistes/a/` et `pistes/b/`. Le
dossier du jury est complet dans `jury/` (ce dossier) : `consigne.md` (pour chaque juré), `preuves.md`, les images. Le
jury est lancé. Pour lancer le jury :
trois agents à froid, chacun avec un personnage de `pistes.md`, la consigne et le chemin du dossier, rien d’autre.
**1er décembre, 11 h 27.** **La piste B est finie** (copiée en entier dans `pistes/b/` : patch, 24 captures, note ;
Lighthouse téléphone 99/100/100/100, CLS 0, page anglaise identique au pixel). La piste A est en cours (sa page, sa
feuille et son script copiés dans `pistes/a/`, pas encore de captures). **1er décembre, 10 h 50.** Le propriétaire veut la page en ligne aujourd’hui, une fois terminée (message du maestro,
10 h 36). Le quota de ce compte s’épuise vers 11 h 15 : la suite se fera sur un autre compte, à partir d’ici.

- **En cours** : les deux pistes se construisent, chacune dans sa copie du site (branches locales `piste-a` et
  `piste-b`, parties de `main`), d’après `cahier.md` et `pistes.md` (dans ce dossier). Si la session s’arrête avant
  qu’elles soient finies, ce qu’elles ont déjà fait est copié dans `pistes/a/` et `pistes/b/` (dans ce dossier) : un
  patch texte (`piste.patch.txt`), leurs fichiers binaires, leurs captures et leur note.
- **Pour reprendre une piste** : depuis la racine du dépôt, `git worktree add ../piste-a -b piste-a main`, puis dans
  `../piste-a` : `git apply` du fichier `pistes/a/piste.patch.txt` de ce dossier, les fichiers de `pistes/a/fichiers/`
  copiés à leur place, et des liens vers `node_modules` (racine et `generateur/images`). Puis relancer son constructeur
  avec `cahier.md` et la section de la piste dans `pistes.md`, en lui disant ce qui manque (sa note le dit).
- **Ensuite** : des captures identiques des deux pistes (téléphone 390 × 844 et ordinateur 1440 × 900, premier écran
  et suite, la police chargée, la soirée jouée), un seul dossier de preuves court pour le jury, les trois jurés à froid
  (consigne et personnages dans `pistes.md`), puis la page CHOIX pour le propriétaire (français simple, images côte à
  côte, la recommandation du jury), et le message « pistes prêtes » au maestro, en anglais, avec son chemin.
- **Puis** : la piste choisie construite, tests d’abord ; relecture à froid et relecture « trois visiteurs » au
  téléphone ; `main` fusionné ; la suite entière trois fois ; les tests touchés trois fois ; Lighthouse au téléphone ;
  captures avant et après (390 et 1440 px, texte à 200 %) ; une PR en brouillon vers `main`, « prête #N — fusionnable :
  oui ». Le maestro relit à froid, fusionne et vérifie en ligne.

## Fait

- [x] Lu : les tests de la page (contenu, formulaire, jour), le budget de vitesse, la politique de sécurité, la police,
  les documents publics, la CI « Vérifications » ; captures « avant » à 390 px et 1440 px.
- [x] Le cahier des charges commun (`cahier.md`) et les consignes des pistes et du jury (`pistes.md`), dans ce dossier.
- [x] Lighthouse au téléphone de la page d’aujourd’hui (l’« avant », médiane de trois passages, servie comme GitHub
  Pages) : vitesse 99, accessibilité 100, bonnes pratiques 100, SEO 100, LCP 2,10 s, FCP 1,35 s, TBT 0, CLS 0, 315 Kio.
- [x] Les planches côte à côte pour la page CHOIX (`captures/choix-…`).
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

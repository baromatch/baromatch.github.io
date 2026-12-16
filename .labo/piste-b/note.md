# Piste B — « La feuille de match »

**L'idée.** Chaque page a son tableau en tête : un bloc de nuit (#0A0B10, verre) posé sur le papier du jour, avec de
grands volets à bascule (Bricolage Grotesque, chasse 78 %, chiffres en colonnes, charnière, tétons d'axe) qui disent
l'heure, et des rangées qui disent l'étape suivante de SON public. Accueil : le vrai prochain coup d'envoi, lu dans les
`<time>` du robot (« Ce soir · mercredi 16 décembre », « 21:00 », « Coup d'envoi dans 2 h 18 », les matchs et leurs
insignes). Pour les bars : la soirée du patron (Exemple). Presse : la fiche de Baromatch, des faits vrais, et la place
d'un partenaire, vide et dite comme telle. En descendant, le tableau bascule en arrière et se replie en un bandeau de
nuit qui se déplie en haut : l'heure, et l'étape suivante. À l'ordinateur, le tableau prend toute la largeur.

**Ce qui bouge.** Arrivée, une fois : les volets passent de « --:-- » à « 21:00 », chaque carte compte jusqu'à son
chiffre (bascules de 70 ms) et se pose avec un rebond, 115 ms après sa voisine (fini à 1,1 s) ; Bars et Presse : une
bascule par carte, en cascade, en CSS seul (fini à 1,2 s). La lueur de la page (une couche chaude, opacité seulement)
monte en 1,4 s jusqu'à une valeur calculée au chargement : 0 à 6 h du coup d'envoi, 1 à 1 h, voile de nuit après (0,74
à 18:42). Le compte à rebours ne s'égrène pas (chargement, retour de l'onglet). Au défilement (CSS, `view()`), le
tableau bascule en arrière en sortant ; le bandeau se déplie (rotateX −88° → 0, 460 ms) quand le tableau et l'étape
suivante sont sortis. Une rangée touchée avance (translateZ). Rien d'autre ne bouge seul ; transform et opacity seuls.

**Réduire les animations** : volets à l'état final, lueur à sa valeur sans fondu, pas de bascule au défilement,
bandeau d'un coup, « Maintiens » d'un appui, film à son affiche. **Sans script** : le tableau de l'accueil montre la
phrase, les matchs et la semaine du robot ; Bars et Presse sont identiques (volets en CSS).

**Le film** : un cadre 9:16 au 3e écran (« Le soir venu »), à côté de « Garde ta place » à l'ordinateur. En attendant le
sous-bock : le film actuel, demandé (affiche puis vidéo, et son pilote `film-soir.js`) seulement quand le cadre
approche, après le chargement ; sans son ; pause hors écran et onglet caché ; jamais en économie de données.

| Mesures (outil, 412 × 823) | Ko transférés | JS au 1er affichage | Requêtes | LCP | CLS | Console |
|---|---|---|---|---|---|---|
| Accueil (avant : 150,4) | 152,7 | 15,3 Ko (main.js 5,5 + piste.js 9,8) | 7 | chapô, texte (≈ 0,1 s) | 0 | vide |
| Pour les bars (avant : 163,6) | 172,6 | rien d'ajouté (le leur) | 8 | chapô, texte | 0 | vide |
| Presse (avant : 210,5) | 149,1 | aucun | 9 | la fiche, texte | 0 | vide |

**Pour les bars** : titre, tableau du patron (« Coup d'envoi 21:00 », 17:00 tu ouvres tes places, 19:00 la porte
valide, 21:00 le match commence ; étiqueté Exemple), puis une seule action pleine, « Proposer mon bar ». La salle de
démonstration passe au 2e écran, intacte. **Presse** : « PARIS » en volets (« D'abord à »), en test sur iPhone et
Android, ce que c'est, pour qui, le contact, la place de partenaire libre, puis « Écrire pour la presse » et le kit.

**Pour la page entière** : la suite de l'accueil (garde ta place, le film, le pont vers les bars) est déjà dans le
système ; le même tableau irait en tête de « Ce soir », d'un match, d'un club (son prochain coup d'envoi en volets).

**Pour le propriétaire** — (1) La nuit prend le cœur du premier écran sur un site de jour : je recommande d'écrire la
règle « la nuit garde ses moments, dont le tableau en tête de chaque page ». (2) Le robot écrit « Demain, … » et la
page le remet à l'heure en JS (et déplace son bloc sous le formulaire) : je recommande que le robot écrive la date
seule et laisse la page dire « ce soir ». (3) Presse : `content-visibility: auto` sous le premier écran (CSS du reste
de la page) fait passer la page de 210 à 149 Ko. (4) « Partenaire des soirées de match. Place libre : aucune marque
aujourd'hui » est une phrase nouvelle : à valider (et dire si « marque » rejoint « investisseur, club ou ville »).
(5) L'en-tête à 200 % prend un tiers de l'écran sur tout le site : à resserrer partout.

**Les risques** : JS de l'accueil à 15,3 Ko sur 16 (tout ajout doit être chargé tard) ; si `piste.js` ne se charge pas
alors que le script est permis, le tableau de l'accueil reste à « --:-- » sans rangées ; `animation-timeline` absent
(Firefox) : pas de bascule, et pas de bandeau sur Bars et Presse ; un nom de match sur trois lignes au téléphone
pourrait décaler le formulaire de quelques pixels (place gardée pour deux lignes) ; entre deux passages du robot (3 h),
après le dernier match du jour, le tableau montre la phrase du robot, qui peut dater.

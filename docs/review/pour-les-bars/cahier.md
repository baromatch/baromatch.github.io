# Pour les bars : le cahier des charges commun aux deux pistes

## Le but

baromatch.fr/pour-les-bars.html est la page qu'un patron de bar parisien lit avant de dire oui à Baromatch. Le
propriétaire veut qu'un patron, à froid, sur son téléphone entre deux services, comprenne **en dix secondes** :
1. ce que Baromatch lui apporte un soir de match ;
2. comment commencer.

Barre visée : **9/10 ou plus** sur chacun des six critères des Apple Design Awards (Delight and Fun, Inclusivity,
Innovation, Interaction, Social Impact, Visuals and Graphics) et sur « s'arrêter et admirer », jugé par un jury de
trois patrons qui ne voit que des captures. Le jury compare deux pistes ; la tienne doit être **la meilleure version
possible de sa direction**, construite pour de vrai (une vraie page qui marche, pas une maquette).

Baromatch : une appli gratuite pour les fans de foot (choisir un match, trouver un bar qui le diffuse, garder sa place,
garder la soirée en souvenir). Côté bar : la **Console** (dans un navigateur : ta salle, tes places sur Baromatch, tes
matchs, l'Historique) et l'**appli de la porte** (le Mode bar : scanner le pass du fan, « C'est bon »). L'appli tourne
en test sur iPhone et Android ; elle n'est pas encore ouverte au public : les fans ne réservent pas encore. Baromatch
cherche ses premiers bars à Paris.

## Ta copie de travail

- Tu travailles **seulement** dans ta copie (chemin donné dans ta mission), une copie git du site sur sa propre branche
  locale. Commits locaux bienvenus ; **ne pousse rien**, ne touche à aucune autre copie, ne fusionne rien.
- Servir ta copie : `node node_modules/http-server/bin/http-server . -p <TON_PORT> -a 127.0.0.1 -c-1 -s` (en arrière-plan) depuis ta
  copie. La page : `http://127.0.0.1:<TON_PORT>/pour-les-bars.html`.
- Chromium : `/opt/pw-browsers/chromium` ; Playwright : `require('<ta copie>/node_modules/playwright')`.
- Machine partagée à 4 cœurs : **ne lance jamais la suite de tests entière** (`npx playwright test` sans fichier).
  Tu peux lancer un fichier de test précis si utile (`npx playwright test tests/x.spec.mjs --workers=2`), mais ce n'est
  pas ton travail ici : les tests seront réécrits pour la piste choisie, plus tard.

## Les fichiers

- `pour-les-bars.html` : écrit à la main. **Ne touche pas** à ce qui est entre `<!-- entete:debut -->` et
  `<!-- entete:fin -->`, ni entre `<!-- pied:debut -->` et `<!-- pied:fin -->` (l'en-tête et le pied de page sont
  écrits par un générateur et ne sont pas à cette mission).
- `pour-les-bars.css` et `pour-les-bars.js` et `pour-les-bars-amorce.js` sont **partagés avec la page anglaise**
  `/en/for-bars/index.html` (qui charge `pour-les-bars.css` dans sa tête, et `pour-les-bars.js` par l'amorce). La page
  anglaise **ne doit pas changer d'un pixel**. Donc :
  - le formulaire (première moitié de `pour-les-bars.js`, la fonction qui va jusqu'à la ligne ~1008) ne change pas ;
  - tu peux remplacer la seconde moitié de `pour-les-bars.js` (« Ta salle, ce soir », lignes ~1010 à la fin, que la
    page anglaise n'utilise pas) par ton propre code d'interaction, ou ajouter un fichier ;
  - dans `pour-les-bars.css`, garde ce que la page anglaise utilise ; mets tes nouvelles règles sous un sélecteur que
    seule la page française porte (par exemple une classe nouvelle sur son `<main>`), ou dans un nouveau fichier ;
  - vérifie à la fin, par une capture avant/après de `/en/for-bars/` à 390 et 1440 px, qu'elle est identique.
- Le **formulaire** (section `#proposer`, formulaire `#demande` et tout ce qui a un id `demande-…`, le secours
  `#demande-secours`, le `<noscript>`) garde son balisage et ses id : son script et ses 100 Ko de tests en dépendent.
  Tu peux le restyler, le déplacer, changer son titre et son introduction, pas ses champs ni ses messages.
- Images : tu peux utiliser les vrais écrans de démonstration déjà dans le dépôt : `img/bars/` (Console « Ce soir »,
  Console « Historique », Console « Programme / réglages », la porte « scanner » et « C'est bon », l'appli « en retard »
  et « place libérée ») et `img/appli/` (fiche d'un bar, recherche sur la carte, « Ce soir », « en retard », liste
  d'attente, « ta soirée », tablée, « tu y es »). Chacun en deux tailles (300/600 ou 640/1280 ou 360/720). Clubs et
  bars **inventés** (Alvène, Orvèle, La Lucarne Lunaire, rue des Crampons) : jamais de vrai club, de vrai bar ni de
  vraie rue. Un écran montré porte l'étiquette « Écran de démonstration » (posée sur le bord du cadre, jamais sur
  l'écran). Images en WebP, chargées paresseusement sous le premier écran (`loading="lazy"`, `width`/`height` posés).
- Tu peux dessiner (SVG en ligne, CSS). Pas de bibliothèque, pas de WebGL, rien d'un autre site.

## Ce que la page a le droit de dire (la vérité)

Rien d'inventé : aucun faux chiffre, faux avis, faux témoignage, faux logo de partenaire, aucune promesse de résultat
(« remplis ton bar » est refusé : rien ne le mesure). **Chaque phrase sur ce que fait Baromatch doit venir de ce que le
site publie déjà** (la page actuelle `pour-les-bars.html`, `a-propos.html`, `presse.html`,
`comment-on-choisit-les-bars.html`, la Confidentialité) ou de ce que montrent les vrais écrans. Tu peux reformuler,
raccourcir, réordonner ; pas ajouter une fonction ou une promesse. En cas de doute, ne le dis pas. Phrases sûres :

- « Sache qui vient avant le coup d'envoi. »
- « Tu ouvres des places sur Baromatch. Le reste de ta salle reste à toi, et le soir même tu vois qui est là. »
- « Sur l'appli Baromatch, les fans qui cherchent où voir le match trouvent ton bar et gardent leur place. Le fan
  choisit son match et voit les bars qui le diffusent. Tu choisis combien de places tu ouvres, et tes matchs. »
- « Il sait à l'avance combien de fans viennent. Une place gardée pour quelqu'un qui ne vient pas est libérée à l'heure
  qu'il a choisie. » (À propos ; à dire au « tu » : à l'heure que tu choisis.)
- À la porte, un scan valide l'arrivée ; ceux qui entrent sans l'appli ou sans réservation entrent comme d'habitude,
  et ton équipe les compte avec « Sans réservation », sans compte ni nom. Après, l'Historique fait les comptes :
  réservations, arrivées, absents.
- Le fan peut prévenir qu'il est en retard, et la Console le montre (« 1 en retard · vers 21:20 » sur l'écran réel).
- La soirée de démonstration de la page actuelle : 80 places dans la salle, 35 sur Baromatch au départ, coup d'envoi
  21:00 ; à 21:00, 41 dans le bar, 30 gardées, 23 arrivés avec Baromatch, 7 encore attendus, 18 sans réservation,
  5 places encore en ligne ; trois retardataires arrivent avant 21:20 ; à 21:30, une place gardée dont l'arrivée n'est
  pas validée est libérée et comptée absente. Ces chiffres sont ceux de la Console de démonstration (même écran que
  `img/bars/console-ce-soir`). Toujours étiquetés « Exemple » ou « Démo », avec « pas un résultat promis ».
- L'état, **obligatoire, mot pour mot, visible dans le premier écran** : « Les fans ne réservent pas encore : on prépare
  l'ouverture avec les premiers bars. » Et ailleurs : « L'appli tourne déjà en test sur iPhone et Android. Elle arrive
  bientôt sur les stores, d'abord à Paris. Baromatch cherche ses premiers bars à Paris. »
- Les conditions, **mot pour mot** quand elles sont dites en entier : « Gratuit pendant le lancement, sans engagement.
  Aucun paiement tant que tu n'as pas accepté un tarif, et tu arrêtes quand tu veux. » ; la phrase courte
  « Gratuit pendant le lancement, sans engagement. » en gras sous ou près du bouton du premier écran. Et : gratuit pour
  tes clients (ce qu'ils prennent au bar, ils le paient au bar) ; sur ce site, ton bar n'apparaît qu'avec ton accord
  écrit ; tu ne vois jamais l'e-mail d'un fan (à la porte, un pseudo et un nombre ; l'Historique ne garde que des
  totaux) ; aucun bar ne paie pour passer devant un autre (sur ce site, les bars sont rangés par ville, par
  arrondissement, puis par nom ; lien « Comment on choisit les bars ») ; une offre du soir si tu veux (un titre, un
  prix, et c'est toi qui la sers).
- Le délai, **les mêmes mots trois fois** : « sous 48 h » (premier écran : « Réponse sous 48 h, par une personne. » ;
  intro du formulaire : « Pas de compte à créer : une personne lit chaque demande et te répond sous 48 h. » ; et le
  message « C'est envoyé. », inchangé). Aucun autre délai.
- Pour démarrer, trois étapes (texte actuel) : tu nous écris (une minute, quatre champs) ; une personne te répond par
  e-mail sous 48 h (on regarde ensemble ta salle, tes écrans, tes matchs, la porte) ; si on avance ensemble, on crée ton
  bar et ton compte patron, tu règles ta salle dans la Console, tu choisis tes matchs, on t'explique l'appli de la
  porte.
- Les cinq questions et réponses actuelles (« Combien ça coûte ? » ouverte d'abord, etc.) restent, **mot pour mot**,
  et le bloc JSON-LD `FAQPage` de la tête les répète mot pour mot.
- Gardés : le lien « Affiche gratuite pour ton comptoir, sans compte » (`/matchs/affiche/`), la phrase anglaise
  « Running a pub in Paris? This page is also in English. » (lien `/en/for-bars/`, `lang="en"`), la story Instagram
  (`/matchs/affiche/#story`), le lien `confidentialite.html#bars`, `contact@baromatch.fr`.

## Interdits (des tests les refusent)

- **Loi Evin** : rien qui pousse à boire. Aucun mot de boisson ou d'alcool (bière, pinte, demi, vin, cocktail, apéro,
  happy hour, tournée, shot…) **nulle part**, sauf la mention sanitaire exacte, « L'abus d'alcool est dangereux pour la
  santé, à consommer avec modération. », citée **seulement** sous l'explication de l'offre du soir et dans la réponse de
  la FAQ sur les offres. Aucun verre de boisson dessiné qui se remplit de bière ; le verre de la marque (le petit verre
  de lumière ambre du logo) est un symbole de lumière, pas une boisson. Jamais « 0 € » ou « gratuit » à côté d'une
  offre. L'offre visible sur l'écran Console réel (« La planche à partager à 9 € ») est un plat : elle peut rester.
- **Marques** : aucun écusson de club, aucun logo de compétition ou de diffuseur, aucun vrai club. Les insignes
  Baromatch des clubs inventés (Alvène, Orvèle) sont permis. Jamais « Soir de Match » (l'ancien nom). Ne nomme jamais un
  concurrent.
- Aucun « ! » dans le texte ni dans ce qu'un lecteur d'écran lit. Tutoiement partout.
- Aucun caractère hors de la police : seulement ceux-ci (le cœur de Bricolage Grotesque) : ASCII, « » ‹ › ’ ‘ “ ” „ ‚
  – — … • · − € ™ © ® ° × et les lettres accentuées du français, espace insécable. **Pas** de → ✓ ↑ ↓ ★ ni emoji :
  dessine les icônes en SVG.

## La forme (le site au jour)

- `<html lang="fr" class="jour">` : fond crème chaud, texte bleu nuit, **l'ambre seulement pour l'action** (les
  boutons). Aucun fond ambre ailleurs qu'un bouton ; aucun texte ambre sur le clair. La nuit garde ses moments (une
  salle de nuit, les écrans, le pied de page) : une carte de nuit est permise (classe `nuit`), pas une bande pleine
  largeur.
- Une seule police : Bricolage Grotesque (variable : graisse, `font-stretch`, `opsz`), déjà chargée par `styles.css`.
  Chiffres en colonnes (`font-variant-numeric: tabular-nums`).
- Variables de `styles.css` à réutiliser (`--texte`, `--texte-doux`, `--trait`, `--focus`, `--verre-…`, etc.).
- Un seul `<h1>`. **Un seul bouton ambre plein « Proposer mon bar »** dans le premier écran ; le formulaire a son
  propre bouton « Envoyer ma demande ».
- Le **premier écran au téléphone** (360 × 740 et 393 × 659) montre : ce que Baromatch apporte, « Gratuit pendant le
  lancement, sans engagement. » en gras, le bouton « Proposer mon bar » entier, le lien de l'affiche gratuite, et la
  phrase d'état. Sur ordinateur (1440 × 900) : de même, plus ton visuel.
- Contraste : 4,5:1 pour tout texte (mesuré, ombres comprises), 3:1 pour les bords des champs et le focus. Cibles
  tactiles de 44 px. Clavier partout. Aucun défilement de côté à 320, 360, 390, 1440 px, ni avec le texte à 200 %.
- **Mouvement** : la page est complète et belle sans aucune animation. Les effets démarrent après le premier
  affichage, seulement à l'écran ; transform et opacity seulement. Rien ne bouge seul plus de 5 s sans bouton pause.
  `prefers-reduced-motion: reduce` : rien ne bouge (images fixes, état final). Chaque animation a son équivalent en
  mots pour le lecteur d'écran.
- Sans JavaScript : tout le contenu est là (le formulaire est remplacé par le chemin e-mail, déjà prévu).

## La technique (des tests la vérifient)

- Politique de sécurité (balise `<meta http-equiv="Content-Security-Policy">` de la tête) : aucun script en ligne
  (sauf le JSON-LD), aucun attribut `style=` ni gestionnaire `on…=` dans le HTML, aucune image `data:`, rien d'un autre
  site. Le seul `<style>` de la tête (le premier écran) est autorisé par son empreinte sha256 : **si tu le changes,
  recalcule l'empreinte** (`node -e "const s=require('fs').readFileSync('pour-les-bars.html','utf8').match(/<style>([\s\S]*?)<\/style>/)[1];console.log(require('crypto').createHash('sha256').update(s).digest('base64'))"`)
  et remplace-la dans la balise. Vérifie dans la console du navigateur : aucune violation de la politique.
- Le chargement : dans la tête, seule `styles.css` bloque ; le premier écran a ses règles dans le `<style>` de la
  tête ; `pour-les-bars.css` et `pour-les-bars.js` partent après le premier affichage (par `pour-les-bars-amorce.js`,
  seul script de la page, en `defer`) ; `pour-les-bars.css` est aussi dans un `<noscript>` de la tête.
- Budgets : HTML compressé en gzip ≤ 40 000 octets ; JS total de la page ≤ 68 Ko (le formulaire en prend ~52) ; CSS
  (styles.css + la feuille de la page) ≤ 116 Ko non compressés ; au premier affichage, ≤ 8 requêtes et ≤ 180 Ko
  transférés (la police compte ~121 Ko) ; images sous le premier écran seulement, paresseuses. Lighthouse téléphone :
  vitesse ≥ 98, accessibilité 100, CLS 0, LCP < 2,5 s (le plus gros élément doit être du texte, pas une image).
- Aucun décalage de mise en page à l'arrivée de la police ou de la feuille (CLS 0) : réserve la place de tout ce qui
  arrive plus tard.

## Ce que tu rends

Dans ta copie : la page qui marche (HTML, CSS, JS, éventuels SVG), servie sur ton port, et un dossier `piste/` (hors de
toute page) contenant :
- `tel-haut.png` (390 × 844, premier écran), `tel-1.png`, `tel-2.png`… (le reste de la page, écran par écran, 390 ×
  844), `pc-haut.png` (1440 × 900), `pc-1.png`… (le reste, écran par écran), et 2 ou 3 captures d'un moment
  d'interaction (`moment-1.png`…), toutes en `deviceScaleFactor: 1`, la police chargée, après l'arrivée de la feuille ;
- `tel-reduit.png` (premier écran avec `reducedMotion: 'reduce'`), `tel-texte-200.png` (texte à 200 %, premier
  écran), `en-avant-apres.txt` (la preuve que la page anglaise n'a pas bougé) ;
- `note.md` : 15 lignes au plus : l'idée en une phrase ; ce que le patron comprend en dix secondes ; ce qui bouge et
  comment on le contrôle ; ce qui vient de vrais écrans et ce qui est dessiné ; les poids mesurés (HTML gzip, JS, CSS)
  ; ce qui n'est pas fini ; les risques.

Relis ta page à voix haute dans la peau d'un patron pressé. Puis regarde chaque capture toi-même (outil Read) et
corrige tout ce qui déborde, se chevauche, se lit mal ou fait « gabarit ». Vise la page qu'on s'arrête pour admirer.

# Piste A — « Le sous-bock qui te suit »

**L'idée, en cinq lignes.**
1. Un seul objet pour tout le site : le sous-bock Baromatch, en vraie 3D CSS (dix couches de carton, deux faces imprimées), posé dans un studio de nuit au premier écran, éclairé comme une photo de produit, sous de très grands titres.
2. Il ne reste pas au studio : en descendant, il se lève, se retourne, rapetisse et se range en bas à droite. Sa face montre toujours l'étape suivante et se touche (accueil : « Ce soir 21:00, dans 2 h 18 », puis « Garde ta place », puis « Laisse ton mail »).
3. Le billet d'avant, le souvenir d'après : le toucher le retourne (« Ta soirée, gardée », la date du jour, album n° 06) ; l'album s'ouvre en éventail, la place du n° 06 est vide : « Ce soir ? ».
4. La page connaît l'heure : lue dans les `<time datetime>` du robot (« 3 matchs ce soir à Paris » ; sur la face, 21:00 et le compte à rebours ; la phrase du robot remise à « Ce soir » si elle dit « Demain »).
5. La rupture : plus de salle collée en haut ni de colonne sous une image ; un objet-compagnon, le même sur les trois portes du site (fans, bars, marques), mêmes jetons, mêmes titres, même mouvement.

**Ce qui bouge, quand, combien de temps.** Arrivée, une fois, 160 ms après le premier affichage : il tombe d'un peu plus haut, se pose (courbe « poser »), petit rebond, l'ombre se resserre ; 1,15 s. Défilement (lié, rien ne bouge seul) : sur 46 % d'un écran (50 % à l'ordinateur), il monte en se retournant (de chant vers 19 % : c'est là que la face change, sans qu'on la voie), puis retombe au coin, presque de face ; accueil : à « Garde ta place », seconde bascule ; bars et presse : arrivé à ce qu'il annonce (formulaire, contact), il s'efface. L'album s'ouvre pendant que sa section entre. Ordinateur : il suit le pointeur, 8° au plus, lissé ; la boucle s'arrête quand il est rendu ou l'onglet caché. Toucher l'objet, ou « Retourner » (details/summary : clavier, sans script) : bascule de 0,82 s ; le dos a ses mots pour les lecteurs d'écran. Seuls transform et opacity s'animent ; visibility bascule d'un coup quand la face est de chant. Le compagnon est un décor (`aria-hidden`) : chaque raccourci double un vrai lien.

**« Réduire les animations ».** Le sous-bock posé au studio, face visible ; il ne suit pas (rien ne bouge avec le défilement) ; l'album ouvert ; « Retourner » le retourne d'un coup. Même repli dans un navigateur sans défilement lié. Sans script : la face dit « Choisis ton match » (rien de faux à l'heure près).

**Le film.** Sa place est le studio, exactement celle du sous-bock CSS : même cadre carré, même caméra (57° de plongée, −14° de rotation, lumière en haut à gauche), dernière image = la pose du sous-bock CSS. À l'ordinateur seulement, après le premier affichage, jamais en économie de données ni avec « réduire », bouton pause. Le sous-bock CSS en est l'affiche (aucune image à charger), le repli (téléphone, économie de données, réduire, film pas encore là) et le relais : au premier défilement la vidéo s'efface et l'objet CSS part au coin (une vidéo ne peut pas suivre). Pas branché ici : la vidéo de cette scène n'existe pas encore.

**Les mesures** (outil de preuves ; Lighthouse téléphone dans le même banc, l'actuel entre parenthèses ; consoles vides) :

| Page | Transférés | JS | Requêtes | Vitesse · accessibilité · CLS · LCP |
|---|---|---|---|---|
| Accueil | 153,0 Ko (150,4) | 13,0 Ko (main 5,5 + piste 6,3 + incline 1,3) | 8 | 95–96 · 100 · 0 · le titre (actuel 96 · 100 · 0) |
| Pour les bars | 174,4 Ko (163,6) | 66,4 Ko (65,1) | 9 | 97 · 100 · 0 (actuel 99) |
| Presse | 150,2 Ko (210,5 : ses captures différées partent ici plus tard) | 0 | 9 | 93 · 100 · 0 (actuel 95) |

La bande d'arrivée montre une page sans style à ~140 ms : artefact de capture (vérifié : le premier rendu attend les feuilles, ici comme sur l'accueil actuel).

**Pour les bars.** Studio : le vrai titre, « Sache qui vient avant le coup d'envoi », gratuit sans engagement, « Proposer mon bar » (ambre, seule action pleine), l'affiche gratuite, la réponse sous 48 h. Le sous-bock du patron : « Ta salle, ce soir · Démo » mène à la démo gardée juste dessous (qui affleure en bas de l'écran) ; au dos, « Ton bar, gardé dans l'album de chaque fan » ; au coin, « Proposer mon bar ». Formulaire `#proposer`, amorce et scripts inchangés ; le style en ligne et son empreinte CSP aussi.

**Presse et partenariats.** Zéro script (CSP `script-src 'none'` gardée) : tout le compagnon tient en CSS, « Retourner » compris. Le vrai titre, « Le kit pour la presse. Une marque sans alcool à côté des soirées de match : parlons-en. », un bouton ambre (presse), un contour (partenariat), le sommaire. Face : « Le kit presse » ; au dos, une place de marque vide, dite « Place libre · Exemple » ; au coin, « Écrire à Baromatch ».

**Pour la page entière.** Le reste de l'accueil est gardé et recomposé (Garde ta place, Ton bar passe les matchs ?) ; « Tu y es » est fondu dans l'album. Il faudrait : le film dans le studio ; une feuille par page (les règles propres à l'accueil pèsent 2,9 Ko compressés, inutiles sur bars et presse) et l'en-tête de nuit dans styles.css ; essayer Safari 26 et Firefox ; repasser les tests du dépôt.

**Risques.** Au téléphone, le compagnon (≈ 108 px, au-dessus du bandeau) passe sur la fin de lignes ou d'un bouton pendant qu'on lit ; il s'efface à sa cible sur bars et presse, pas encore sur l'accueil. Une feuille bloquante de plus : environ 2 points de vitesse de moins que l'actuel. `view-timeline`/`timeline-scope` : Chrome et Safari 26 ; ailleurs, le repli. La place de marque sur le sous-bock est une idée montrée vide, pas une offre.

**Pour le propriétaire.**
- Règle à changer : « le site est le jour » devient « le premier écran des trois portes (accueil, Pour les bars, Presse) est le studio : la nuit, un seul objet éclairé, de très grands titres ; dessous, le jour ». Recommandation : l'adopter pour ces trois pages seulement ; l'ambre reste l'action et la place du visiteur ; le bandeau du bas reste de nuit, comme la barre de l'appli.
- À valider : un décor qui se touche (le compagnon est `aria-hidden`, ses liens doublent ceux de la page) ; la place d'une marque sans alcool sur le sous-bock, avant de l'écrire plus fort.

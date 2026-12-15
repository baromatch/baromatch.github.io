# Piste C — « la caméra » : une soirée, une salle, un plan par public

**L'idée.** Le site devient un film de nuit tourné dans une seule salle. L'accueil : la salle vue par le fan, depuis
l'entrée. « Pour les bars » : la même salle vue de derrière le comptoir. « Presse et partenariats » : la rue, et la
devanture qui s'allume. Chaque plan est un vrai décor en perspective CSS (sol, murs, écran, comptoir, tables, fans de
dos en SVG) que la caméra traverse au défilement, pendant que l'heure tourne jusqu'au coup d'envoi. Le titre est posé
sur la scène ; une seule action ambre par écran ; la page connaît l'heure (« Ce soir à Paris · 3 matchs · coup
d'envoi 21:00, dans 2 h 18 », calculé depuis les `<time datetime>` du robot ; sans script, sa phrase).

**Ce qui bouge.** *Arrivée* (une fois, < 2 s) : les appliques s'allument une à une (opacity, de 0,15 à 1,6 s), la
caméra se pose (translateZ −90 px → 0, 1,7 s, courbe « poser »). *Défilement* (écran 1 → 2, CSS `scroll()`) : la
caméra avance (transform), l'horloge à rouleau va de l'heure réelle au coup d'envoi, la lumière chauffe (opacity),
l'écran du fond passe au coup d'envoi, « ta place » s'efface quand on arrive à sa table. *Ordinateur* : le pointeur
déplace la caméra de 12 px au plus (camera.js, lissé, arrêté hors écran et onglet caché). Rien d'autre ne bouge seul ;
le film a son bouton pause. Sans `animation-timeline` (Firefox, vieux Safari) : la scène est fixe, éclairée, 18:42.
**Réduire les animations** : la scène fixe et éclairée à 18:42, sans pose ni parallaxe ; au deuxième écran, la liste
seule sous une lumière chaude fixe ; le film en affiche, lancé au toucher.

**Le film.** Son cadre est au deuxième écran (9:16, « Écrans de démonstration », chargé à 240 px de l'écran et après
le premier affichage, bouton pause, jamais seul en économie de données, son texte « Ce que montre le film »). Le film
3D à venir (le sous-bock qui se pose sur la table) doit commencer sur l'image de *ta table* : il peut prendre la place
du premier plan (`.table-toi`) ou de ce cadre.

**Pour les bars.** La caméra derrière le comptoir : le plateau de bois au premier plan, la tablette du patron posée à
plat (la carte de sa salle, places gardées en ambre), l'écran au fond, la porte vitrée sur la rue. À 19:00 la salle
est à moitié pleine ; au défilement elle se remplit rang par rang jusqu'à 21:00. Textes et liens de la page gardés ;
« Proposer mon bar » seule action ambre ; la démo « Ta salle, ce soir » suit, intacte, avec son script.
**Presse.** La rue mouillée, la devanture « BAR » qui s'allume (l'enseigne, puis les lampes), par la vitrine la même
salle et l'affiche de la semaine du kit ; sur la devanture, un caisson vide « Place partenaire · libre ». Aucun script
(sa politique l'interdit) : tout est en CSS, sans pose ni travelling (Chromium perd des tuiles de ce grand plan pendant
un mouvement de caméra) ; au défilement, l'heure tourne et la lumière chauffe.

**Mesures** (outil de preuves, 412 × 823, consoles vides) — accueil : **163,3 Ko**, JS **15,1 Ko** (main.js 5,5 +
piste.js 7,6 + camera.js 2,0), 10 requêtes · Pour les bars : **174,8 Ko**, JS 67,1 Ko (65,1 sont ceux de la page,
+ camera.js), 10 requêtes · Presse : **150,5 Ko** (210,5 avant), JS 0, 10 requêtes. Contraste mesuré sur le pixel le
plus clair derrière chaque texte : titres ≥ 5,2:1, texte courant ≥ 8,9:1. Aucun défilement de côté à 390 px ni à
200 %. Lighthouse non lancé dans le labo.

**Pour la page entière.** Le générateur écrit la ligne sans script (`[data-horaire]`) avec le bloc des matchs. La
suite de l'accueil reste sur le papier, sans ses heures (la salle a déjà sonné 21:00) : à refaire en plans du même
film (« Garde ta place » sur ta table, « Tu y es » sur le sous-bock). Même moteur pour un match, un club, « Ce soir ».
Rejouer les tests du dépôt (budget, accessibilité, pages du jour).

**Risques.** Le tri 3D et les tuiles de Chromium sur de grands plans (corrigés ici : `will-change` sur le monde,
façade recadrée, bords qui ne se touchent pas) : à tester sur Safari iOS et Firefox. Coût GPU du verre flouté sur
une scène qui bouge, sur les vieux téléphones. « Pour les bars » n'a que 5 Ko de marge. À 200 %, l'en-tête du site
prend un quart de l'écran (déjà relevé par l'audit).

**Pour le propriétaire.** 1. *Le site est « le jour » depuis octobre* : ces trois premiers écrans passent de nuit.
Recommandation : la nuit pour les plans (premiers écrans, film, pied), le jour pour ce qu'on lit ensuite. 2. *La phrase
du robot* : quand l'horloge la contredit, piste.js remplace son premier mot (« Demain » → « Ce soir ») ; à valider, ou
faire écrire le robot plus souvent. 3. *salle.js* n'est plus chargé par l'accueil : son geste « Maintiens » est repris
dans piste.js (JS sous 16 Ko). 4. *Presse* : `content-visibility: auto` sur la section des écrans (les captures se
chargent à l'approche) ramène la page sous le budget.

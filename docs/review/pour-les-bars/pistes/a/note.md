# Piste A : « La salle s’allume »

- **L’idée** : le soir du match, raconté par la salle elle-même ; le patron voit son bar se remplir, de nuit, jusqu’au coup d’envoi.
- **En dix secondes** : le titre du fondateur, « Sache qui vient avant le coup d’envoi. », gratuit sans engagement, le bouton ; à côté (dessous au téléphone), son bar de nuit : 35 places cerclées d’ambre, les fans arrivent en or, les clients sans réservation en gris, le reste de la salle à lui.
- **Ce qui bouge** : une fois la scène à l’écran, 18:00 → 21:00 en 8 s, une fois (anneaux qui s’allument, ambre versé, silhouettes posées, horloge du mur, téléphone de la porte) ; bouton pause/rejouer, curseur de l’heure, − 35 + ; deux chiffres visibles (« 23 arrivés · 7 encore attendus »), le reste en légende et en texte pour lecteur d’écran. Sans JavaScript ou en mouvement réduit : 21:00 immobile. Sur ordinateur, « Ta soirée, en quatre temps » garde un cadre à l’écran qui change d’écran au défilement.
- **Vrai / dessiné** : la scène est dessinée (SVG en ligne, 80 places : 18 tables de 4 et 8 tabourets) avec les chiffres de la Console de démo ; les cinq écrans des « temps » sont les vrais écrans de img/bars et img/appli, étiquetés « Écran de démonstration ».
- **Poids mesurés** : HTML 72 630 octets bruts, 20 350 compressés ; JS 68 941 octets (67,3 Ko, formulaire inchangé) ; CSS 81 740 octets (79,8 Ko) ; 677 mots lus dans la page (695 avant).
- **Contrôlé** : aucune violation de la politique ni erreur en console ; pas de défilement de côté à 320/360/390/1440 px ni à 200 % ; caractères de la police, loi Evin, aucun « ! », « sous 48 h » trois fois ; page anglaise identique (en-avant-apres.txt).
- **Pas fini** : au téléphone, Chrome charge la première image des « temps » dès l’arrivée (distance du chargement paresseux) : 202 Ko transférés au premier chargement au lieu de 180 ; Lighthouse et axe non relancés ; les tests de l’ancienne page ne sont pas réécrits.
- **Risques** : la scène fait 14 Ko du HTML ; les états des places passent par les styles hérités dans les <use> (vérifié sous Chromium seulement, pas sous Safari).
- **Titre** : gardé tel quel ; je n’en propose pas d’autre.

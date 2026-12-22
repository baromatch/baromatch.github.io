- **22 décembre, nuit : le deuxième passage, « Carton, sous la lampe » (B3).** Chaque page aussi forte que l'accueil : une table la
  nuit, une lampe, un objet de carton, une action ; puis la feuille de papier crème, composée comme le programme d'un match. Et
  « une affiche, c'est un match ; un sous-bock, c'est ta soirée ». Choisi par un jury à l'aveugle entre trois pistes construites
  pour de vrai (la ville la nuit, le carton, l'imprimé) : le carton pour toute la maison, et de l'imprimé, l'affiche à deux encres.
  - **Les pièces communes** : `carton.css` (la scène, la feuille), `programme.css` (ce que les pages générées posent sur la feuille),
    `deux-encres.css` et `generateur/deux-encres.mjs` (l'affiche d'un match), `generateur/scene.mjs` (la scène, le sous-bock, la
    feuille), `generateur/traces.mjs` (les insignes allégés). Une page générée entre dans la maison par `page({ piece: 'match' })`.
  - **L'affiche d'un match** : un disque par club, dans son encre ; la nuit là où elles se croisent ; l'heure au milieu. Les deux
    disques se rapprochent les quatorze derniers jours, et le coup d'envoi est une éclipse : un anneau aux deux couleurs, celui du
    sous-bock (`decompte.js` pose le jour et l'éclipse à l'ouverture ; la page, elle, ne change pas chaque jour). Un nom se lit
    toujours à 3:1 au moins sur son encre, pour tous les couples de clubs de l'appli (`tests/deux-encres.spec.mjs`). La même affiche
    est l'image du lien partagé, et elle s'imprime seule en A4 ou A3 : « Ici. », le jour, une ligne où le bar écrit son nom.
  - **Les objets de carton** (`img/carton/`) sont des rendus Blender faits pour ce site, sans marque ni photo : la table, le
    sous-bock nu, Paris en vingt morceaux, le bar et sa porte, le zinc… L'encre est toujours du SVG vivant, posé dessus en
    `mix-blend-mode: multiply` : aucun texte n'est dans une image.
  - **Les images qu'on partage** : `partage.jpg` (plus `partage.png`), écrites par `generateur/images/jpeg.mjs`, notre encodeur.
  - Ces lignes, plus haut, ne disent plus vrai :
    - « La direction du design », « le jour » : le papier est le jour, posé sur la nuit de la table. Les pages légales gardent leur
      fond clair : c'est au propriétaire de les changer.
    - « Les règles », la seule boutique en dessin plat : ses pièces sont en papier découpé.
    - « Les scripts des pages générées » : `partage.js` porte aussi le bouton « Imprimer l'affiche de ce match ».

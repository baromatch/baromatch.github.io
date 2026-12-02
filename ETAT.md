# Reprendre ici

Branche : `claude/site-confidentialite-ta-semaine` (PR de la ligne « Ta semaine » dans la confidentialité).

## Fait
- `confidentialite.html` (page écrite à la main, aucun générateur ne l'écrit) :
  - base légale : le push du lundi soir est un accord, coupé au départ ;
  - « Les notifications » : une ligne « Ta semaine », et le choix ajouté à « Tes choix, dans Réglages » (« ces cinq-là ») ;
  - « Combien de temps » : la ligne validée, mot pour mot ;
  - « Quand tu supprimes ton compte » : la semaine gardée est effacée tout de suite ;
  - date affichée : 2 décembre 2026 (plan du site : même date).
- Tests mis à jour (date, « cinq-là », date du plan) et un test ajouté : `tests/confidentialite-verite.spec.mjs`.
- Relecture à froid faite (clarté, français, tutoiement, RGPD) ; correction appliquée sur la suppression de compte.

## Reste
- Le propriétaire valide le texte, puis le maestro demande son oui avant de fusionner (la page publiée est la politique : rien ne part en ligne avant).
- À vérifier côté appli avant publication de l'appli : la notification « Ta semaine » nomme-t-elle le club ? Si oui, la ligne « Ce qu'Apple reçoit » (« celle des matchs de ton club nomme ton club ») doit la citer aussi.
- Le dépôt de l'appli n'a pas pu être attaché (refusé) : la ligne vient du texte de la mission, non relue contre le runbook (étape 25).

## Autres PR
- PR #60 (bandeau du bas) : fusionnable, mais 4 tests de budget de vitesse de l'accueil en échec (CSS 69 Ko pour 68 Ko au plus).

/* © Baromatch, tous droits réservés. Copie produite par generateur/outils/insignes/exporter.mjs (voir provenance.json) : ne pas modifier à la main. */
export const ONE_COLOUR = {
    'ca-pontarlier': 'https://epreuves.fff.fr/competition/club/500527-c-a-de-pontarlier/information.html (couleur des maillots, fiche de la Fédération) : « BLEU » ; https://fr.wikipedia.org/wiki/Club_athl%C3%A9tique_de_Pontarlier (couleurs, lu le 15 décembre 2026) : « Bleu » ; aucune page ne nomme une seconde couleur',
    'co-les-ulis': 'https://epreuves.fff.fr/competition/club/528671-ulis-c-o (couleur des maillots, fiche de la Fédération) : « BLEU » ; aucune page lue ne nomme une seconde couleur',
    'liverpool-fc': 'https://en.wikipedia.org/wiki/Liverpool_F.C. (révision 1392373074) : « For much of Liverpool\'s history, its home colours have been all red. » ; « the team first adopted the distinctive all-red home strip under Shankly, which has been used ever since. » ; https://en.wikipedia.org/wiki/Bill_Shankly (révision 1391512407) : « Liverpool played in all-red only for European matches but that season adopted the colour permanently. » ; https://en.wikipedia.org/wiki/History_of_Liverpool_F.C._(1959%E2%80%931985) (révision 1365453925) : « Shankly decided to change from red shirts, white shorts and socks to an all-red kit. »',
};
export const oneColour = (spec) => Object.prototype.hasOwnProperty.call(ONE_COLOUR, spec.slug);
export const hasTrim = (spec) => !spec.noTrim && !oneColour(spec);

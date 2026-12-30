// « Les matchs du week-end, sur ton site » (/matchs/pour-ton-site/) : ce que quelqu’un qui tient un site prend chez nous, d’un toucher.
// Les deux gestes sont au premier écran, et la première phrase dit ce qui les sépare : le texte collé ne bouge plus, le lien reste à jour (le lien
// attendait un écran et demi plus bas : aucune des vingt-quatre personnes interrogées ne le voyait, 30 décembre 2026). Une façon par ligne :
//   1. le texte, à copier : sur la table, sous la lampe, comme l’affiche de la semaine (affiche-table.css). Du texte seul : une fois collé, il est
//      à lui, rien ne se charge depuis chez nous et rien ne bouge. Notre adresse y est en lettres, jamais en lien tout fait : Google tient pour
//      artificiels les liens qu’on fait poser par les autres ;
//   2. un lien vers la semaine : l’adresse nue, les mots autour sont les siens ;
//   3. la place du cadre qui se met à jour seul. Il n’existe pas : la page n’en dit rien.
// Quels matchs : week-end.mjs ; les mots : contenu/week-end.json. Le seul script est celui de la page Presse (presse.js) : ses boutons
// n’apparaissent que si le navigateur sait copier ; sans lui, un toucher prend le texte entier.
import { CHEMIN_DE_L_AFFICHE, FEUILLE_DE_LA_TABLE, FEUILLE_DE_STYLE, MATCHS_POUR_L_INDEX, TEXTES_DES_AFFICHES } from './affiche.mjs';
import { fil, page } from './gabarits.mjs';
import { heureDeParis, jourEnLettres } from './heure.mjs';
import { adresseDe, filDAriane, pageWeb } from './jsonld.mjs';
import { chapitre, feuille, sommaire } from './scene.mjs';
import { auBoutDeLaLigne, capitale, echapper as e } from './texte.mjs';
import { CHEMIN_POUR_TON_SITE, leWeekEnd, TEXTES_DU_WEEK_END } from './week-end.mjs';

export const SCRIPT_DE_LA_COPIE = '<script src="/presse.js" defer></script>';
const { page: T, texte: M } = TEXTES_DU_WEEK_END;

// « week-end » tient d’un bloc, sa virgule ou son point compris : au bout d’une ligne étroite, son tiret couperait le mot en deux.
const dUnBloc = (html) => html.replace(/week-end[.,]?/g, '<span class="insecable">$&</span>');
const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
// Le bouton qui copie l’élément de cet identifiant (presse.js), caché tant que le navigateur n’a pas dit qu’il sait copier.
const copier = (id, mot, classe) => `<button type="button" class="${classe}" data-copie="${id}" hidden>${e(mot)}</button>`;

// Le texte, ligne à ligne, dans un seul élément : ce qui se lit est ce qui se copie, gras compris (presse.js).
export const texteACopier = (weekEnd, maintenant) => {
  const ligne = (m) => e(remplir(M.match, { heure: m.heureConfirmee ? heureDeParis(m.debut) : M.aConfirmer, match: `${m.domicile.court}${auBoutDeLaLigne(' – ')}${m.exterieur.court}`, competition: m.competition.replaceAll(' ', '\u00A0') }));
  return [
    `<b>${dUnBloc(e(M.titre))}</b>`,
    ...weekEnd.jours.map(({ matchs }) => [`<b>${e(capitale(jourEnLettres(matchs[0].debut)))}</b>`, ...matchs.map(ligne)].join('\n')),
    e(remplir(M.prepare, { jour: jourEnLettres(maintenant) })),
  ].join('\n\n');
};

// affiche : l’affiche de la semaine est écrite (elle ne l’est pas sans l’encodeur des QR codes).
export const fabriquerLaPagePourTonSite = ({ donnees, contenu, cadre, avecPresse = false, affiche = false }) => {
  const { marque, textes } = contenu;
  const chemin = CHEMIN_POUR_TON_SITE;
  const weekEnd = leWeekEnd(donnees.matchs, donnees.maintenant);
  const etapes = [{ nom: textes.fil.accueil, chemin: '/' }, { nom: textes.fil.semaine, chemin: '/matchs/' }, { nom: T.fil, chemin }];
  const corps = `<section class="regarder-section affiche-zone" aria-labelledby="titre-texte">
<header class="regarder-tete atelier__tete">
  <h1 class="regarder-titre">${dUnBloc(e(T.titre))}</h1>
  <p class="atelier__mot">${e(T.mot)}</p>
  <div class="atelier__gestes">${weekEnd ? copier('a-copier', T.copierLeTexte, 'scene__bouton') : ''}${copier('adresse', T.copierLeLien, 'partage__bouton')}</div>
</header>
  <h2 id="titre-texte" class="visuellement-cache">${e(T.titreTexte)}</h2>
  <div class="affiche">
${weekEnd ? `<p class="a-copier" id="a-copier">${texteACopier(weekEnd, donnees.maintenant)}</p>` : `  <p class="affiche-vide">${dUnBloc(e(T.sansMatch))}</p>`}
  </div>
  <p class="visuellement-cache" role="status" data-copie-dite></p>
</section>
${feuille({
    fil: fil(etapes),
    pages: [
      weekEnd && dUnBloc(chapitre({
        id: 'titre-avant', titre: T.titreAvant, classe: 'chap--ouvre', intro: weekEnd.total > weekEnd.matchs.length ? remplir(T.choix, { montres: weekEnd.matchs.length, total: weekEnd.total }) : '',
        corps: `<ol class="regarder-etapes">\n${T.etapes.map((etape) => `<li><span>${e(etape)}</span></li>`).join('\n')}\n</ol>`,
      })),
      [chapitre({
        id: 'titre-lien', titre: T.titreLien, intro: T.lienIntro,
        corps: `<p class="a-copier a-copier--adresse" id="adresse">${adresseDe('/matchs/')}</p>\n${copier('adresse', T.copierLeLien, 'bouton-encre')}`,
      }),
      // 3. Le cadre viendra ici.
      chapitre({
        id: 'titre-qui', titre: T.titreQui, intro: remplir(T.qui, { etat: marque.appli?.ouverte ? '' : T.fermee }).replace(/ {2,}/g, ' '),
        corps: `<p>${e(T.contact)} <a href="mailto:${e(marque.contact)}">${e(marque.contact)}</a></p>${affiche ? `\n${sommaire([[CHEMIN_DE_L_AFFICHE, TEXTES_DES_AFFICHES.ouverte.titre]])}` : ''}`,
      })].join('\n'),
    ],
  })}`;
  const p = {
    // Ni bar, ni offre : un outil fait des vrais matchs, dans l’index à la même règle que l’affiche de la semaine.
    type: 'pour-ton-site', cle: 'pour-ton-site', date: null, chemin, indexable: (weekEnd?.matchs.length ?? 0) >= MATCHS_POUR_L_INDEX, titre: T.titrePage, description: T.description, barsNommes: [],
    piece: 'affiche p-pour-ton-site', feuilles: [FEUILLE_DE_STYLE, FEUILLE_DE_LA_TABLE], scripts: [SCRIPT_DE_LA_COPIE],
    jsonld: [pageWeb({ chemin, titre: T.titrePage, description: T.description }), filDAriane(etapes)],
    corps,
  };
  return { ...p, contenu: page({ cadre, marque, avecPresse, ...p }) };
};

// Un passage du générateur, en mémoire : lire les données, les trier, fabriquer toutes les pages, puis contrôler chacune
// (contrôle.mjs) et valider ses données structurées (validateur.mjs). Une page refusée est mise de côté (refus.mjs dit
// ce qu’elle devient : sa version précédente si elle est sûre, sinon une page neutre) ; deux pages à la même adresse, ou
// toutes les pages refusées, arrêtent tout avant la moindre écriture : les pages en ligne restent comme elles sont.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fabriquerLaPageAgenda } from './agenda.mjs';
import { CHEMIN_DE_LA_FEUILLE_DU_PATRON, fabriquerLesAffiches, feuilleDuPatronEcrite, lienVersLAffiche, lienVersLAfficheDeLaSemaine } from './affiche.mjs';
import { fabriquerLesPagesAnglaises, lierLesLangues } from './anglais.mjs';
import { fabriquerCeSoir, placesEnMots } from './ce-soir.mjs';
import { fabriquerLeCoin } from './coin-en-page.mjs';
import { chargerLeContenu, RACINE } from './contenu.mjs';
import { preparer } from './donnees.mjs';
import { fabriquerLaFeuilleDuPatron } from './feuille-du-patron.mjs';
import { fabriquerLaPagePourTonSite } from './pour-ton-site.mjs';
import { lireLeCadre } from './cadre.mjs';
import { fermerLesJumelles } from './jumelles.mjs';
import { controlerLaPage } from './controle.mjs';
import { lireLaMesure } from './mesure.mjs';
import { fabriquerLesPages } from './pages.mjs';
import { fabriquerLesPagesSuivies, TEXTES_SUIVRE } from './suivre.mjs';
import { lireLaSource } from './sources.mjs';
import { chargerLeVocabulaire, validerLaPage } from './validateur.mjs';

// Ce que fait l’appli, sur chaque page du passage : au futur tant qu’aucun bar n’est publié et que l’appli n’est pas sur les stores
// (« te trouve un bar » à côté de « pas encore de bar » se contredit), au présent dès le premier bar, ou le jour des stores. La phrase de
// chaque page (textes.json), et celles des guides des villes, des clubs et des compétitions (au-futur.json : chacune et sa pareille).
export const promesseDuMoment = (contenu, { bars }) => {
  const { textes, marque, villes, suivre = TEXTES_SUIVRE, auFutur = [] } = contenu;
  if (bars.length || marque.appli?.ouverte) return contenu;
  const dire = (valeur) => {
    if (typeof valeur === 'string') return auFutur.reduce((texte, [present, futur]) => texte.replaceAll(present, futur), valeur);
    if (Array.isArray(valeur)) return valeur.map(dire);
    return valeur && typeof valeur === 'object' ? Object.fromEntries(Object.entries(valeur).map(([cle, v]) => [cle, dire(v)])) : valeur;
  };
  return { ...contenu, textes: { ...textes, match: { ...textes.match, quoi: textes.match.quoiBientot } }, villes: dire(villes), suivre: dire(suivre) };
};

export const construireEnMemoire = async ({
  source, maintenant = Date.now(), racine = RACINE, contenu: contenuEcrit = chargerLeContenu(racine), anciens, adresse, brut, images = false, qr = null,
} = {}) => {
  // L’appli dite ouverte sans aucun lien de magasin : chaque page promettrait une place impossible à garder.
  const { appli = {} } = contenuEcrit.marque;
  if (appli.ouverte && !appli.android && !appli.iphone) {
    throw new Error('marque.json : « appli.ouverte » est vrai, mais aucun lien de magasin n’est rempli (« android » ou « iphone »). Ajoute le lien de l’appli dans le magasin, ou remets « ouverte » à false : rien n’est écrit, les pages en ligne restent comme elles sont.');
  }
  // Un code de mesure d’audience illisible arrête tout, avant de lire les données (mesure.mjs dit quoi corriger).
  const mesure = lireLaMesure(contenuEcrit.marque);
  const listes = brut ?? await lireLaSource(source, adresse ? { adresse } : {});
  const donnees = preparer(listes, { maintenant, ...contenuEcrit, adresses: anciens?.adresses });
  const contenu = promesseDuMoment(contenuEcrit, donnees);
  const cadre = lireLeCadre();
  const avecPresse = existsSync(path.join(racine, 'presse.html'));
  const { pages, avertissements } = fabriquerLesPages({
    donnees, contenu, cadre, avecPresse, anciens, images, afficheDuBar: qr ? lienVersLAffiche : null, afficheDeLaSemaine: qr ? lienVersLAfficheDeLaSemaine : null,
    feuilleDuPatron: feuilleDuPatronEcrite({ qr, marque: contenu.marque }) ? CHEMIN_DE_LA_FEUILLE_DU_PATRON : null,
    // La page d’un bar dit les places de ses soirées, comme « Ce soir » : elles viennent de la liste brute.
    placesDe: placesEnMots({ nuits: listes.matchNights, maintenant: donnees.maintenant, marque: contenu.marque, textes: contenu.textes }),
  });
  // « Ce soir » (/ce-soir/) : les places de ses bars viennent de la liste brute des soirées.
  pages.push(fabriquerCeSoir({ donnees, contenu, cadre, avecPresse, pages, nuits: listes.matchNights, images }));
  // « Où regarder les matchs de … » (/matchs/club/…/ et /matchs/competition/…/) : chaque club des compétitions suivies
  // (clubs.mjs, et ceux que l’état garde : anciens) et chaque compétition de la liste (suivre.mjs), leurs matchs à venir
  // et les vrais bars qui les diffusent.
  pages.push(...fabriquerLesPagesSuivies({ donnees, contenu, cadre, avecPresse, pages, anciens, images }));
  // « La Premier League dans un bar à Paris » (sa version anglaise : anglais.mjs).
  pages.push(fabriquerLeCoin({ donnees, contenu, cadre, avecPresse, pages, anciens, images }));
  // « Ton club dans ton agenda » (/agenda/) : la page ; ses fichiers d’agenda s’écrivent à côté (construire.mjs).
  pages.push(fabriquerLaPageAgenda({ donnees, contenu, cadre, avecPresse, images }));
  // Les affiches à imprimer (affiche.mjs), seulement avec l’encodeur des QR codes (qr.mjs) : sinon, aucune.
  pages.push(...fabriquerLesAffiches({ donnees, contenu, cadre, avecPresse, qr, images }));
  // « Les matchs du week-end, sur ton site » (/matchs/pour-ton-site/) : un texte et un lien à copier (pour-ton-site.mjs).
  pages.push(fabriquerLaPagePourTonSite({ donnees, contenu, cadre, avecPresse, affiche: Boolean(qr) }));
  // Les pages en anglais (/en/) : des mêmes données, et des pages de matchs ci-dessus (anglais.mjs).
  pages.push(...fabriquerLesPagesAnglaises({ donnees, contenu, cadre, avecPresse, pages, anciens, images }));
  // La feuille à laisser au patron d’un bar (feuille-du-patron.mjs), avec l’encodeur des QR codes comme les affiches.
  const feuilleDuPatron = fabriquerLaFeuilleDuPatron({ donnees, contenu, cadre, avecPresse, qr });
  pages.push(...feuilleDuPatron.pages);
  avertissements.push(...feuilleDuPatron.avertissements);
  // De deux pages de match trop pareilles, une seule s’ouvre à Google (jumelles.mjs) : avant le contrôle, qui lit la page telle qu’elle sera.
  avertissements.push(...fermerLesJumelles(pages));

  const vocabulaire = chargerLeVocabulaire();
  const offres = donnees.soirees.map((s) => s.offre?.titre).filter(Boolean);
  const motsDesBars = [...donnees.bars.flatMap((b) => [b.nom, b.adresse, b.rue]), ...(anciens?.bars ?? []).flatMap((b) => [b.nom, b.adresse]), ...offres];
  const controler = (p) => [
    ...controlerLaPage(p, { motsDesBars, mesure }),
    ...validerLaPage(vocabulaire, p.contenu).map((erreur) => `${p.chemin} : ${erreur}`),
  ];
  const erreursDe = new Map();
  for (const p of pages) {
    const erreurs = controler(p);
    if (erreurs.length) erreursDe.set(p, erreurs);
  }
  // Les jumelles (une page en français, sa version en anglais) qui passent toutes deux le contrôle : le lien de langue,
  // et hreflang quand les deux sont indexables (anglais.mjs).
  const liaisons = lierLesLangues(pages.filter((p) => !erreursDe.has(p)), controler);
  const chemins = pages.map((p) => p.chemin);
  const doubles = [...new Set(chemins)].filter((chemin) => chemins.filter((c) => c === chemin).length > 1);
  if (doubles.length) throw new Error(`Pages refusées, rien n’est écrit :\n${doubles.map((c) => `${c} : deux pages à la même adresse`).join('\n')}`);
  // Toutes les pages refusées, ou toutes celles d’une langue (en français, en anglais) : le gabarit commun est en cause,
  // le passage s’arrête. Sinon, une page refusée n’arrête pas les autres : refus.mjs dit ce qu’elle devient
  // (construire.mjs), et le journal le dit.
  const langues = new Set(pages.map((p) => p.langue ?? 'fr'));
  if ([...langues].some((langue) => pages.filter((p) => (p.langue ?? 'fr') === langue).every((p) => erreursDe.has(p)))) {
    throw new Error(`Pages refusées, rien n’est écrit :\n${[...erreursDe.values()].flat().join('\n')}`);
  }
  const refusees = [...erreursDe].map(([p, erreurs]) => ({ ...p, erreurs }));
  return { donnees, pages: pages.filter((p) => !erreursDe.has(p)), refusees, cadre, contenu, avecPresse, controler, avertissements: [...donnees.avertissements, ...avertissements, ...liaisons] };
};

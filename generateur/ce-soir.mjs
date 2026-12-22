// La page « Ce soir » (/ce-soir/), refaite à chaque passage : les matchs de ce soir à l’heure de Paris et, pour chacun,
// les vrais bars publiés qui le diffusent (les mêmes soirées que sur la page du match), avec leurs places seulement
// quand l’appli est ouverte et que les listes publiques les donnent.
// La scène (scene.mjs, soir.css) : ce soir est sur la table, en affiches (deux-encres.mjs). « Une affiche, c’est un match ; un
// sous-bock, c’est ta soirée. » Un match, une grande ; deux à quatre, toutes ; cinq et plus, les trois premières à venir, les autres
// en tête de la feuille, en lignes courtes. La plus proche est dessus, avec le sous-bock du temps qui reste. Un match commencé garde
// son affiche et ses couleurs ; un autocollant rond le dit : « Commencé », puis « Joué » (scene.mjs, etatDuMatch), même sur une page
// qu’aucun passage n’a refaite (places.js). Tous commencés, ou tous joués : la soirée garde sa table ; sous le jour, un lien et sa petite
// affiche mènent au prochain coup d’envoi, et la feuille s’ouvre sur « Et après ? ». Aucun match : la marque d’un sous-bock sur le bois,
// et l’affiche du prochain, avec son jour.
// Un match avant 17 h n’est pas « ce soir » : la page dit alors « Les matchs du jour ».
// « Ce soir », c’est le jour de Paris du passage : ses matchs pas encore joués (tous joués, ils restent jusqu’à minuit, « Joué »), et un
// match de la veille qui se joue encore. Après
// minuit, la page passe au nouveau jour : l’Action passe juste après minuit à Paris (0 h 05, en heure d’été comme
// d’hiver), et qui la lit alors pense à la soirée qui vient ; un match de la veille qui se joue encore y reste
// (« commencé hier »). Le jour est écrit en entier dans son titre et sous ses affiches. Un match fini n’est plus listé.
// Indexable dès qu’un vrai bar publié est sur le site, même un soir où aucun ne diffuse de match : elle n’entre ni ne
// sort de l’index d’un soir à l’autre. Un soir sans bar, elle le dit, et montre les prochains soirs qu’un vrai bar a
// annoncés (le jour, le match, le nom du bar vers sa soirée). Sans aucun vrai bar sur le site, noindex. Elle montre
// toujours les matchs du jour, la semaine en sept piles, les villes et la liste d’attente : jamais vide,
// jamais un faux bar, jamais un bar qu’elle n’a pas. Ses données structurées : la page, son fil d’Ariane et la liste
// des matchs qu’elle montre, chacun vers sa page ; les soirées (Event) restent sur les pages des matchs et des bars, où
// elles sont décrites. Comme une page de match, elle a le bloc « Partager » et son image d’aperçu (partage.mjs) : le jour
// écrit en entier, ses matchs, le vrai nombre de vrais bars.
import { DUREE_MATCH_MS, HEURE_MS, JOUR_MS } from './donnees.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { heureDeParis, heureDuJour, jourDeParis, jourEnLettres } from './heure.mjs';
import { accorder, capitale, echapper as e, enumerer } from './texte.mjs';
import { adresseDe, ancreDeLaSoiree, cheminDuBar, cheminDuMatch, debutDe, filDAriane, pageWeb } from './jsonld.mjs';
import { appel, appelSurPlace, carteDuBar, commentCaMarche, enAttenteDesBars, fil, page, REPERE_DU_PARTAGE, SCRIPT_DES_PLACES } from './gabarits.mjs';
import { description, grouperParLieu, titre } from './pages.mjs';
import { afficheDeLaPage } from './partage.mjs';
import { planDeCarton } from './plan-de-carton.mjs';
import { etatDuMatch, feuille, finDuMatch, lieux, lumiere, motsDeLaScene, pageDeLaFeuille, rangDuMatch, resteSurCarton, scene, titreEnLignes } from './scene.mjs';
import { dansLOrdre, depuisSonDebut, enChapitre, enLarge, enPli, FEUILLE_DES_PILES, lesVilles, lignesDuJour, parJour, piles, PLANCHE_DES_TOURS, versWhatsApp } from './semaine.mjs';
import { tableauPossible } from './tableau.mjs';

// La vie d’une page « Ce soir » : l’écart le plus long entre deux passages qui refont les pages (celui des 3 heures,
// pages-des-matchs.yml).
export const DUREE_DE_VIE_MS = 3 * HEURE_MS;

export const CHEMIN_CE_SOIR = '/ce-soir/';
// Au moins un vrai bar publié sur le site : la page est indexable, ce soir comme les soirs sans bar.
export const BARS_POUR_CE_SOIR = 1;
// Un soir sans match : les prochains, sur la feuille.
export const PROCHAINS = 8;
// Un soir sans bar : les prochains soirs qu’un vrai bar a annoncés, et les bars nommés pour chaque match (au-delà, leur
// nombre, vers la page du match).
export const SOIRS_AU_BAR = 3;
export const BARS_PAR_SOIR = 5;
// Sur la table : tous les matchs du soir jusqu’à quatre ; au-delà, les trois premiers à venir.
export const AFFICHES_AU_PLUS = 4;
export const AFFICHES_D_UN_GRAND_SOIR = 3;

// Tous les coups d’envoi passés : les prochains matchs en tête de la feuille, et jusqu’à quand l’un d’eux est « le prochain ».
export const ET_APRES = 3;
const SEMAINE_MS = 7 * JOUR_MS;

// Le plan de Paris aide à choisir quand les bars du soir sont dans plusieurs arrondissements : au moins ce nombre.
export const ARRONDISSEMENTS_POUR_LE_PLAN = 3;

// À l’ordinateur, les deux pages de la feuille finissent ensemble : les villes vont sous la plus courte, ou sous les deux quand elles se
// valent. Ce que prend chaque bloc, en pixels, mesuré à 1440 px ; une liste d’attente (au complet tant qu’aucun bar n’est publié), ou
// les magasins, tiennent la page de droite.
const H = { titre: 102, ligne: 76, courte: 45, jour: 58, partage: 58, match: 110, bar: 135, plan: 480, attente: [785, 492, 96], suite: 52, villes: 230, ville: 66 };
const hauteurDe = (lignes, { jours = 0, courtes = false, suite = false } = {}) => (lignes ? H.titre + lignes * (courtes ? H.courte : H.ligne) + jours * H.jour + (suite ? H.suite : 0) : 0);
const ouVontLesVilles = ({ gauche, droite, villes }) => [
  ['', Math.abs(gauche + villes - droite)], [' feuille--soir-longue', Math.abs(droite + villes - gauche)], [' feuille--soir-egale', Math.abs(gauche - droite)],
].sort((a, b) => a[1] - b[1])[0][0];

// La feuille de la page, sans long commentaire : servie, chaque mot y pèse. Ce qu’elle fait :
// - La table (.table--1 à .table--4, --prochain, --vide) tient, avec le titre, trois lignes et le bouton, dans un écran de téléphone :
//   --pris est ce que prennent l’en-tête (--tete), le titre (--titre, --haut) et les mots ; la table a le reste (--t) et garde ses
//   proportions (--f). --x, --y, --l, --a : la place, la largeur et l’angle d’une affiche, en centièmes de la table ; --rx, --ry, --rl :
//   ceux du sous-bock, en centièmes de l’affiche.
// - La plus proche est devant, en bas à gauche : elle ne couvre que le coin sans mots de la suivante. Un nom sur deux lignes : l’heure
//   lui laisse sa place. Les mots sont au-dessus des ombres.
// - C’est la page la plus claire du site : une lampe en haut à gauche, puis les deux clubs du prochain match (scene.mjs, lumiere).
// - Les bars de ce soir sont le seul bout de nuit de la feuille (.regarder-lumiere), éclairé par eux.
// - À l’ordinateur : les mots à gauche, la table à droite ; un seul match, son affiche couchée sur toute la largeur. La feuille a deux
//   pages qui se tiennent (.feuille--soir, --soir-longue).
export const FEUILLE_DU_SOIR = '/soir.css';

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
// « 2 bars à Paris et 1 bar à Lyon » : chaque bar une fois, même s’il passe deux matchs.
const compteParVille = (soirees) => {
  const villes = new Map();
  for (const bar of new Map(soirees.map((s) => [s.bar.id, s.bar])).values()) villes.set(bar.ville.nom, (villes.get(bar.ville.nom) ?? 0) + 1);
  return enumerer([...villes].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).map(([ville, n]) => `${accorder(n, 'bar')} à ${ville}`));
};

// Les places de chaque soirée, telles que les listes publiques les donnent (GET /bars/match-nights) : les places que
// l’appli peut encore donner, « complet », et si l’on peut réserver. Une valeur absente ou illisible reste absente :
// aucun nombre n’est deviné.
export const lireLesPlaces = (nuits = []) => new Map(nuits.filter((n) => n && n.id !== undefined && n.id !== null).map((n) => [String(n.id), {
  restantes: Number.isInteger(n.remainingPlatformSeats) && n.remainingPlatformSeats >= 0 ? n.remainingPlatformSeats : null,
  complet: n.isSoldOut === true,
  ouvertes: typeof n.reservationsOpen === 'boolean' ? n.reservationsOpen : null,
}]));

// La phrase des places d’une soirée, à l’heure du passage (la page vit trois heures), ou rien : l’appli fermée, le
// match commencé, une soirée que le bar a fermée, ou rien dans les listes.
const estComplete = (places) => Boolean(places && (places.complet || places.restantes === 0));
const phraseDesPlaces = (places, { heure, t }) => {
  if (!places) return '';
  if (estComplete(places)) return remplir(t.complet, { heure });
  if (places.restantes === null || places.ouvertes === false) return '';
  return remplir(places.restantes > 1 ? t.places : t.placesUne, { heure, n: places.restantes });
};

// Les places d’une soirée telles qu’une page les dit à l’heure de ce passage (« Ce soir » et la page d’un bar) : la phrase,
// et, tant qu’elle porte un nombre, l’heure où elle cesse d’être dite et ce qui la remplace (places.js). Rien : null.
export const placesEnMots = ({ nuits = [], maintenant, marque, textes }) => {
  const places = lireLesPlaces(nuits);
  const heure = heureDeParis(maintenant);
  // La phrase porte l’heure où la page cesse d’être vraie (le passage et ses trois heures de vie, DUREE_DE_VIE_MS) : une
  // page que le passage suivant n’a pas remplacée dit alors seulement que les places sont dans l’appli (places.js).
  const jusqua = new Date(maintenant + DUREE_DE_VIE_MS).toISOString();
  // Une soirée complète garde sa phrase : avec son heure, « plus de place » reste vrai, et la phrase sans nombre laisserait
  // croire qu’il en reste.
  return (s) => {
    const lues = places.get(s.id);
    const phrase = marque.appli?.ouverte && s.match.debut > maintenant ? phraseDesPlaces(lues, { heure, t: textes.ceSoir }) : '';
    if (!phrase) return null;
    return estComplete(lues) ? { phrase } : { phrase, jusqua, sinon: textes.places };
  };
};

const listeDesMatchs = (nom, matchs) => ({
  '@type': 'ItemList',
  name: nom,
  numberOfItems: matchs.length,
  itemListElement: matchs.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: nomCourt(m), url: adresseDe(cheminDuMatch(m)) })),
});

// Ce que la soirée est, en une ligne : « 2 matchs à 21:00 », « 8 matchs, de 13:30 à 21:00 ». Vrai toute la soirée.
const matchsDuSoir = (joues, { aujourdhui, textes }) => {
  const matchs = accorder(joues.length, 'match', 'matchs');
  const heures = [...new Set(joues.map((m) => heureDeParis(m.debut)))].sort();
  const [t, seul] = [textes.ceSoir.scene, joues.length === 1];
  if (joues.some((m) => !m.heureConfirmee)) return seul ? textes.match.aConfirmer : matchs;
  if (seul) return heures[0];
  if (joues.some((m) => jourDeParis(m.debut) !== aujourdhui)) return matchs;
  return heures.length === 1 ? remplir(t.ensemble, { matchs, heure: heures[0] }) : remplir(t.aLaSuite, { matchs, debut: heures[0], fin: heures.at(-1) });
};
// Où en est l’appli : la ligne de l’accueil (marque.json dit son état, et les magasins où elle est).
const MAGASINS = [['iphone', 'l’App Store'], ['android', 'Google Play']];
export const etatDeLAppli = (marque, textes) => {
  const { etat, etatOuverte } = textes.ceSoir.scene;
  return marque.appli?.ouverte ? remplir(etatOuverte, { magasins: capitale(enumerer(MAGASINS.filter(([cle]) => marque.appli[cle]).map(([, nom]) => `sur ${nom}`))) }) : etat;
};

// pages : celles du passage (pour savoir quel match a sa page, et quelles villes en ont une) ; nuits : la liste brute
// des soirées, pour leurs places ; images : le rendu des images de partage est là (sinon, l’image générale du site).
export const fabriquerCeSoir = ({ donnees, contenu, cadre, avecPresse = false, pages = [], nuits = [], images = false }) => {
  const { maintenant } = donnees;
  const { textes, marque } = contenu;
  const t = textes.ceSoir;
  const chemin = CHEMIN_CE_SOIR;
  const aujourdhui = jourDeParis(maintenant);
  const avecPage = new Set(pages.filter((p) => p.type === 'match').map((p) => p.chemin));
  const aUnePage = (m) => avecPage.has(cheminDuMatch(m));
  const commence = (m) => Boolean(etatDuMatch(m, maintenant));
  const duJour = (m) => jourDeParis(m.debut) === aujourdhui;
  const parDebut = dansLOrdre();

  // ---------- Ce soir, et la suite ----------
  // D’abord ce qui vient, puis ce qui se joue déjà, puis un match reporté ou annulé : le même ordre partout sur la page.
  const etape = (m) => (m.statut ? 2 : commence(m) ? 1 : 0);
  const joue = (m) => etatDuMatch(m, maintenant) === 'joue';
  const pasFinis = donnees.matchs.filter((m) => m.debut + DUREE_MATCH_MS > maintenant && !joue(m) && (duJour(m) || commence(m)));
  // Tous les matchs du jour sont joués : ils gardent la table jusqu’à minuit, le dernier parti devant.
  const fini = !pasFinis.some((m) => !m.statut) && donnees.matchs.some((m) => duJour(m) && joue(m));
  const ceSoir = fini ? [...donnees.matchs.filter((m) => duJour(m) && joue(m)).sort((a, b) => b.debut - a.debut || parDebut(a, b)), ...pasFinis]
    : pasFinis.sort((a, b) => etape(a) - etape(b) || parDebut(a, b));
  // « Ce soir », dès 17 h, sauf un jour qui a encore un match de l’après-midi : « aujourd’hui », « Les matchs du jour ».
  const deJour = ceSoir.some((m) => m.heureConfirmee && duJour(m) && heureDuJour(m.debut) < 17);
  const leSoir = heureDuJour(maintenant) >= 17 && !deJour ? 'soir' : 'jour';
  const moment = t[leSoir];
  // Un match reporté ou annulé reste listé, avec son statut, mais sans ses bars.
  const joues = ceSoir.filter((m) => !m.statut);
  const avecBars = joues.filter((m) => m.soirees.length > 0 && !joue(m));
  const soirees = avecBars.flatMap((m) => m.soirees);
  const nombreDeBars = new Set(soirees.map((s) => s.bar.id)).size;
  const indexable = donnees.bars.length >= BARS_POUR_CE_SOIR;
  // Aucun bar publié sur Baromatch : la page le dit (enAttenteDesBars) juste sous les matchs de ce soir, qu’elle montre
  // d’abord, et aucune ligne ne répète « Pas encore de bar ».
  const sansAucunBar = donnees.bars.length === 0;
  // « Où regarder le match ce soir », dans le titre et le h1, seulement quand un vrai bar diffuse un match de ce soir : un bar
  // publié qui n’annonce rien ce soir ne suffit pas (21 décembre 2026 : le titre promettait, la description disait « pas encore »).
  const titreDuSoir = deJour ? (avecBars.length ? t.titreDuJour : t.duJour) : avecBars.length ? t.titre : t.titreSansBar;
  // Tous les coups d’envoi sont passés : la scène le dit, et montre où est la suite.
  const entame = joues.length > 0 && joues.every(commence);
  const prochains = donnees.matchs.filter((m) => !ceSoir.includes(m) && m.debut > maintenant && !m.statut && aUnePage(m)).sort(parDebut).slice(0, PROCHAINS);
  // Les matchs à venir (après ce soir) qu’un vrai bar diffuse : la page ne parle de « bars qui les diffusent » qu’avec eux.
  const aVenirAvecBars = donnees.matchs.filter((m) => !ceSoir.includes(m) && m.debut > maintenant && !m.statut && m.soirees.length > 0).sort(parDebut);

  // ---------- Les places ----------
  const placesDe = placesEnMots({ nuits, maintenant, marque, textes });

  // Ce qu’on envoie avec l’adresse : une question, tant qu’un match du jour est à venir (« On regarde quoi ce soir ? »).
  const aVoir = ceSoir.filter((m) => !m.statut && m.debut > maintenant);
  const question = !aVoir.length ? '' : aVoir.some((m) => heureDuJour(m.debut) < 17) ? t.messageDuJour : t.messageDuSoir;

  // ---------- La table : les affiches de ce soir ----------
  const s = t.scene;
  // Où en est un match : rien s’il vient ; « commencé à 21:00 » (la veille : « commencé hier à 23:30 ») s’il se joue ; son statut s’il
  // ne se joue pas.
  const depuis = (m) => (duJour(m) ? s.commence : s.commenceHier);
  // Ce qui n’est vrai qu’un temps, et ce qui le remplace sur une page restée en ligne (places.js).
  const jusquA = (fin, sinon) => ` data-jusqua="${new Date(fin).toISOString()}" data-sinon="${e(sinon)}"`;
  // Ce que l’affiche ne dit qu’à l’œil, ou pas du tout : son jour (un autre soir), son heure ou son statut, sa compétition.
  const ditAussi = (m) => `, ${[duJour(m) ? '' : jourEnLettres(m.debut), m.statut ? textes.match[m.statut] : m.heureConfirmee ? heureDeParis(m.debut) : textes.match.aConfirmer, m.competition].filter(Boolean).join(', ')}`;
  const surLaTable = joues.length > AFFICHES_AU_PLUS ? joues.slice(0, AFFICHES_D_UN_GRAND_SOIR) : joues.length ? joues : ceSoir.slice(0, AFFICHES_AU_PLUS);
  const affiches = surLaTable.length ? surLaTable : prochains.slice(0, 1);
  const jourCourt = (m) => jourEnLettres(m.debut).split(' ').slice(0, 2).join(' ');
  // « Demain » l’est jusqu’à minuit, à Paris ; ensuite son jour (« mardi 22 »).
  const demain = new Date(Date.parse(`${aujourdhui}T12:00:00Z`) + JOUR_MS).toISOString().slice(0, 10);
  const minuit = [2, 1].map((h) => Date.parse(`${demain}T00:00:00Z`) - h * HEURE_MS).find((x) => jourDeParis(x) === demain);
  const quelJour = (m, ecrire = (x) => x) => (jourDeParis(m.debut) === demain ? `<span${jusquA(minuit, ecrire(jourCourt(m)))}>${e(ecrire(s.demain))}</span>` : `<span>${e(ecrire(jourCourt(m)))}</span>`);
  const pastille = (m) => (!commence(m) ? quelJour(m, capitale) : joue(m) ? `<span>${e(s.joue)}</span>` : `<span${jusquA(finDuMatch(m), s.joue)}>${e(s.commenceSeul)}</span>`);
  const affiche = (m, i) => {
    const classe = surLaTable.length === 1 ? 'belle--couchee belle--imprime' : 'belle--petite';
    const etat = m.statut ? `<span class="affiche__bande" aria-hidden="true">${e(textes.match[`${m.statut}Court`])}</span>`
      : commence(m) || !duJour(m) ? ` <span class="affiche__pastille">${pastille(m)}</span>` : '';
    const dessin = `${afficheDuMatch(m.statut ? { ...m, heureConfirmee: false } : m, { niveau: 'span', jours: 0, classe, suite: ditAussi(m) })}${etat}`;
    const reste = i === 0 && tableauPossible(m, { maintenant }) ? `\n${resteSurCarton(m)}` : '';
    return `<li class="affiche">${aUnePage(m) ? `<a href="${cheminDuMatch(m)}">${dessin}</a>` : dessin}${reste}</li>`;
  };
  // Une table vide garde la marque d’un sous-bock.
  const marques = surLaTable.length ? '' : '<div class="ronds" aria-hidden="true"><span></span></div>\n';
  const laTable = `<div class="table table--${surLaTable.length || (affiches.length ? 'prochain' : 'vide')}">
${marques}${affiches.length ? `<ol aria-label="${e(surLaTable.length ? moment.matchs : s.leProchain)}">
${affiches.map(affiche).join('\n')}
</ol>\n` : ''}</div>`;
  // Ce que la page sait des bars, tout de suite : combien passent un match ce soir ; ou aucun, dit simplement.
  const phraseDesBars = () => {
    if (avecBars.length) return remplir(nombreDeBars > 1 ? s.barsPluriel : s.bars, { moment: capitale(moment.moment), bars: compteParVille(soirees), match: avecBars.length > 1 ? s.unDeCesMatchs : nomCourt(avecBars[0]) });
    if (sansAucunBar) return s.aucunBar;
    if (joues.length && !fini) return moment.sansBar;
    const annonces = aVenirAvecBars.flatMap((m) => m.soirees);
    return annonces.length ? remplir(new Set(annonces.map((x) => x.bar.id)).size > 1 ? s.barsApresPluriel : s.barsApres, { bars: compteParVille(annonces) }) : s.aucunBarApres;
  };
  // Où en est la soirée, quand tout a commencé, puis quand tout est joué, même sur une page qu’aucun passage n’a refaite.
  const [ditCommences, ditJoues] = joues.length > 1 ? [moment.commences, moment.joues] : [moment.commence, moment.joue];
  const etatDuSoir = !entame ? '' : fini ? `${e(ditJoues)} ` : `<span${jusquA(Math.max(...joues.map(finDuMatch)), ditJoues)}>${e(ditCommences)}</span> `;
  // Alors, sous le jour, la suite : le prochain coup d’envoi de la semaine, sa petite affiche et sa page. Rien s’il n’y en a pas.
  const suivant = entame ? prochains.find((m) => m.heureConfirmee && m.debut - maintenant < SEMAINE_MS) ?? null : null;
  const lienDuSuivant = suivant ? `
<a class="scene__suivant" href="${cheminDuMatch(suivant)}"><span class="scene__mini" aria-hidden="true">${afficheDuMatch(suivant, { niveau: 'span', jours: 0, classe: 'belle--petite' })}</span> <span>${e(s.suivant)} <b>${quelJour(suivant)} à ${heureDeParis(suivant.debut)}, ${e(nomCourt(suivant))}</b></span></a>` : '';
  // Le jour, en entier, puis la soirée (« Lundi 21 décembre : 2 matchs à 21:00 ») ; un soir sans match, le prochain. La suite passe
  // à la ligne d’un bloc : aucun signe ne reste en bout de ligne.
  const quandDuSoir = () => {
    const jourDit = capitale(jourEnLettres(maintenant));
    const suite = (texte) => `<span>${e(texte)}</span>`;
    if (joues.length) return `${e(jourDit)}${joues.length === 1 ? ', ' : ' : '}${suite(matchsDuSoir(joues, { aujourdhui, textes }))}`;
    if (ceSoir.length) return `${e(jourDit)} : ${suite(textes.match[ceSoir[0].statut].toLowerCase())}`;
    const [m] = affiches;
    return `${e(jourDit)}. ${suite(m ? remplir(s.prochain, { jour: jourEnLettres(m.debut).split(' ').slice(0, 2).join(' '), heure: m.heureConfirmee ? ` à ${heureDeParis(m.debut)}` : '' }) : s.aucunProchain)}`;
  };
  const titres = deJour ? s.duJour : s;
  const lignesDuTitre = !ceSoir.length ? s.titreRien : avecBars.length ? titres.titreBars : ceSoir.length === 1 ? titres.titreUn : titres.titre;
  // Tous les matchs de la table au même coup d’envoi : la scène le porte (j0). À l’heure dite, sur une page restée ouverte, decompte.js y met
  // « eclipse » : le sous-bock dit « Commencé à 21:00 », et les autres affiches prennent leur autocollant (soir.css). À des heures
  // différentes, il ne saurait pas laquelle a commencé.
  const ensemble = joues.length > 0 && joues.every((m) => m.heureConfirmee && !commence(m) && m.debut === joues[0].debut);
  const laScene = scene({
    classe: ensemble ? 'soir j0' : 'soir',
    lum: affiches.length ? lumiere(affiches[0].domicile, affiches[0].exterieur) : '',
    dedans: `${titreEnLignes(lignesDuTitre)}
${laTable}
${motsDeLaScene({
    avant: `<p class="scene__quand">${quandDuSoir()}</p>${lienDuSuivant}`,
    phrase: phraseDesBars(),
    ...(avecBars.length ? { bouton: nombreDeBars > 1 ? s.voirLesBars : s.voirLeBar, cible: '#titre-bars' } : { bouton: marque.appli?.ouverte ? '' : textes.match.prevenir }),
    apres: `${versWhatsApp({ titre: question || titreDuSoir, chemin })}
<p class="regarder-note">${e(etatDeLAppli(marque, textes))}</p>`,
  }).replace('<p class="scene__phrase">', (debut) => `${debut}${etatDuSoir}`)}`,
  });

  // ---------- La feuille : les matchs de ce soir, et leurs bars ----------
  const parLieu = (a, b) => a.bar.ville.nom.localeCompare(b.bar.ville.nom, 'fr')
    || (a.bar.arrondissement?.numero ?? 0) - (b.bar.arrondissement?.numero ?? 0) || a.bar.nom.localeCompare(b.bar.nom, 'fr');
  const heureEcrite = (m) => (m.heureConfirmee ? `<time datetime="${debutDe(m)}">${heureDeParis(m.debut)}</time>` : e(textes.match.aConfirmer));
  // Les bars d’un match : le seul bout de nuit de la feuille, éclairé par eux.
  const blocDuMatch = (m) => `<div class="regarder-soir">
<h3 class="regarder-soir__match">${aUnePage(m) ? `<a href="${cheminDuMatch(m)}">${e(nomCourt(m))}</a>` : e(nomCourt(m))}</h3>
<p class="regarder-soir__quand">${[commence(m) ? `<span${jusquA(finDuMatch(m), duJour(m) ? s.joueA : s.joueHier)}>${e(capitale(depuis(m)))}</span> ${heureEcrite(m)}` : heureEcrite(m), e(m.competition), e(compteParVille(m.soirees))].join(' · ')}</p>
${lieux(grouperParLieu(m.soirees, (x) => x.bar).flatMap(({ quartiers }) => quartiers), (x, niveau) => carteDuBar(x.bar, textes, { soiree: x, niveau, places: placesDe(x), rue: Boolean(x.bar.arrondissement) }))}
</div>`;
  // Une ligne : l’heure en grand (une fois par heure ; « Commencé à », au-dessus, une fois le match commencé), les deux noms, leurs
  // insignes ; courte, quand le soir est grand. Ce que la page sait de ses bars est une ligne à part, sous la compétition.
  const ligne = (m, { courte = false } = {}) => {
    const note = m.statut ? `<strong>${e(textes.match[m.statut])}</strong>` : !sansAucunBar && !m.soirees.length ? e(textes.semaine.pasDeBar) : '';
    const rang = rangDuMatch(m, { avecPage: aUnePage(m), sousUnJour: true, sansCompetition: courte, suite: note && `</small><small class="regarder-compte">${note}` })
      .replace('<small class="regarder-matchs__infos"></small>', '');
    if (joue(m)) return depuisSonDebut(rang, s.joueA);
    return !m.statut && commence(m) ? depuisSonDebut(rang, depuis(m), jusquA(finDuMatch(m), duJour(m) ? s.joueA : s.joueHier)) : rang;
  };
  const grandSoir = joues.length > AFFICHES_AU_PLUS;
  const autres = ceSoir.filter((m) => !avecBars.includes(m) && (avecBars.length || !grandSoir || suivant || !surLaTable.includes(m)));
  const idDesAutres = avecBars.length ? 'titre-autres' : 'titre-matchs';
  const lesAutres = autres.length ? `<section class="chap regarder-section regarder-programme${grandSoir ? ' regarder-programme--court' : ''}" aria-labelledby="${idDesAutres}">
<h2 id="${idDesAutres}">${e(avecBars.length ? moment.autres : suivant ? moment.matchs : grandSoir ? t[deJour ? 'jour' : 'soir'].etAussi : textes.premiersBars.auProgramme)}</h2>
${lignesDuJour(autres, (m) => ligne(m, { courte: grandSoir }))}
</section>` : '';
  // Des bars dans plusieurs arrondissements de Paris : la ville en carton, allumée où ils sont, pour choisir près de soi ; un ou deux
  // se lisent plus vite dans la liste. Jamais un plan éteint ici.
  const allumes = [...new Set(soirees.filter((x) => x.bar.ville.cle === 'paris' && x.bar.arrondissement).map((x) => x.bar.arrondissement.numero))];
  const lesBars = avecBars.length ? `<section class="chap regarder-section regarder-lumiere" aria-labelledby="titre-bars">
<h2 id="titre-bars">${e(moment.avecBars)}</h2>
${allumes.length >= ARRONDISSEMENTS_POUR_LE_PLAN ? `${planDeCarton({ allumes, legende: remplir(s.plan, { moment: moment.moment }) })}\n` : ''}${avecBars.map(blocDuMatch).join('\n')}
</section>` : '';
  // Un soir sans bar : les prochains soirs qu’un vrai bar a annoncés, sous le titre de leur jour ; pour chaque match, les
  // bars qui le diffusent (vers leur soirée, sur leur page), dans l’ordre annoncé (ville, arrondissement, nom).
  const joursAuBar = avecBars.length ? [] : [...new Set(aVenirAvecBars.map((m) => jourDeParis(m.debut)))].slice(0, SOIRS_AU_BAR);
  const soirsAuBar = joursAuBar.flatMap((j) => aVenirAvecBars.filter((m) => jourDeParis(m.debut) === j));
  const nommeesDu = (m) => [...m.soirees].sort(parLieu).slice(0, BARS_PAR_SOIR);
  const lesBarsDu = (m) => {
    const nommees = nommeesDu(m);
    const reste = m.soirees.length - nommees.length;
    const suite = `et ${accorder(reste, 'autre bar', 'autres bars')}`;
    return `${nommees.map((x) => `<a href="${cheminDuBar(x.bar)}#${ancreDeLaSoiree(m)}">${e(x.bar.nom)}</a> (${e(x.bar.quartier)})`).join(', ')}${reste
      ? ` ${aUnePage(m) ? `<a href="${cheminDuMatch(m)}">${e(suite)}</a>` : e(suite)}` : ''}`;
  };
  // Des jours et leurs matchs : le jour en petit titre, puis ses lignes. suite : ce qui se lit sous une ligne (ses bars).
  const parJours = (jours, matchs, suite = () => '') => jours.map((j) => `<h3 class="regarder-jour">${e(capitale(jourEnLettres(Date.parse(`${j}T12:00:00Z`))))}</h3>
${lignesDuJour(matchs.filter((m) => jourDeParis(m.debut) === j), (m) => rangDuMatch(m, { avecPage: aUnePage(m), sousUnJour: true }).replace(/<\/li>$/, () => `${suite(m)}</li>`))}`).join('\n');
  const sectionSoirsAuBar = joursAuBar.length ? `<section class="chap regarder-section soirs" aria-labelledby="titre-soirs">
<h2 id="titre-soirs">${e(t.soirsAuBar)}</h2>
${parJours(joursAuBar, soirsAuBar, (m) => `<p class="soirs__bars">${lesBarsDu(m)}</p>`)}
</section>` : '';
  // Un soir sans match, ou fini : les prochains, dans l’ordre. Un soir où tout a commencé : « Et après ? », les trois prochains.
  const lesProchains = (matchs, titreDeLaSection) => `<section class="chap regarder-section soirs" aria-labelledby="titre-prochains">
<h2 id="titre-prochains">${e(titreDeLaSection)}</h2>
${matchs.length ? parJours([...new Set(matchs.map((m) => jourDeParis(m.debut)))], matchs) : `<p class="chap__intro">${e(t.aucunProchain)}</p>`}
</section>`;
  const etApres = suivant ? prochains.slice(0, ET_APRES) : [];
  const sectionProchains = suivant ? lesProchains(etApres, t.etApres) : joues.length ? '' : lesProchains(prochains, t.prochains);

  // ---------- La semaine en sept piles : la table revient ----------
  const joursDeLaSemaine = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${aujourdhui}T12:00:00Z`) + i * JOUR_MS).toISOString().slice(0, 10));
  const semaine = parJour(donnees.matchs, joursDeLaSemaine);
  const nappeDeLaSemaine = `<section class="nappe nappe--semaine" aria-labelledby="titre-semaine">
<div class="page"><h2 class="nappe__titre" id="titre-semaine">${e(textes.fil.semaine)}</h2></div>
${PLANCHE_DES_TOURS}
${piles(semaine, { adresseDe: (jour, i) => `/matchs/#${i ? `jour-${jour}` : 'titre-ce-soir'}`, auJour: textes.semaine.auJour[leSoir], textes: textes.semaine.piles, titre: textes.semaine.piles.titre, classe: 'page' })}
<div class="page"><p class="nappe__note"><a href="/matchs/">${e(textes.villes.voirLaSemaine)}</a></p></div>
</section>`;
  // Les villes qui ont leur page : Paris, où Baromatch commence, puis celles qui ont des vrais bars.
  const villes = pages.filter((p) => p.type === 'ville').map((p) => ({ chemin: p.chemin, cle: p.cle, nom: p.memoire?.nom ?? p.cle, bars: donnees.bars.filter((b) => b.ville.cle === p.cle).length }))
    .sort((a, b) => (b.cle === 'paris') - (a.cle === 'paris') || b.bars - a.bars || a.nom.localeCompare(b.nom, 'fr'));
  const sectionVilles = villes.length ? `<section class="chap regarder-section" aria-labelledby="titre-villes">
<h2 id="titre-villes">${e(t.villes)}</h2>
${lesVilles(villes.map((v) => ({ ...v, note: v.bars ? accorder(v.bars, 'bar') : '' })), { avant: remplir(textes.ville.titre, { ville: '' }).trim(), toutes: textes.semaine.toutesLesVilles })}
</section>` : '';

  // ---------- La tête : le jour entier, dans le titre et la description ----------
  const jour = jourEnLettres(maintenant);
  const villesDesBars = [...new Set([...soirees].sort(parLieu).map((s) => s.bar.ville.nom))];
  // Des bars dans une seule ville : le titre la nomme, comme les fans cherchent (« où regarder le match ce soir à Paris »),
  // avec le jour quand il tient dans les 60 caractères.
  const dansLaVille = avecBars.length && villesDesBars.length === 1 ? ` à ${villesDesBars[0]}` : '';
  const titrePage = titre(
    ...(dansLaVille ? [`${titreDuSoir}${dansLaVille}, ${jour} — Baromatch`, `${titreDuSoir}${dansLaVille}, ${jour}`, `${titreDuSoir}${dansLaVille} — Baromatch`] : []),
    `${titreDuSoir}, ${jour} — Baromatch`, `${titreDuSoir}, ${jour}`,
  );
  // La description : le jour, puis ce que la page montre ce soir.
  const decrire = () => {
    const debut = `${capitale(jour)} : `;
    if (avecBars.length) {
      const diffusent = `${accorder(nombreDeBars, 'bar')} ${nombreDeBars > 1 ? 'diffusent' : 'diffuse'} un match ${moment.moment} sur Baromatch`;
      return description(
        `${debut}${diffusent}, ${enumerer(villesDesBars.map((v) => `à ${v}`))}. Les adresses et l’heure du coup d’envoi, à l’heure de Paris.`,
        `${debut}${diffusent}. Les adresses et l’heure du coup d’envoi.`,
      );
    }
    if (fini) return description(`${debut}${ditJoues.charAt(0).toLowerCase()}${ditJoues.slice(1)} Les prochains, à l’heure de Paris, et ${aVenirAvecBars.length ? 'les bars qui les diffusent' : 'les villes,'} sur Baromatch.`);
    const matchs = `${debut}${accorder(ceSoir.length, 'match', 'matchs')} ${moment.moment}, à l’heure de Paris.`;
    // Pas encore de bar ce soir : d’abord ce que la page donne (les matchs, puis les prochains soirs au bar s’il y en a,
    // et les villes), ensuite le manque (21 décembre 2026 : l’aperçu d’un lien partagé commençait par lui).
    if (ceSoir.some((m) => !m.statut)) {
      return description(
        `${matchs.replace(/\.$/, '')}, puis ${joursAuBar.length ? 'les prochains soirs au bar' : 'les prochains matchs'} et les villes. Pas encore de bar pour ${ceSoir.length > 1 ? 'les' : 'le'} voir sur Baromatch.`,
        `${matchs} Pas encore de bar pour ${ceSoir.length > 1 ? 'les' : 'le'} voir sur Baromatch.`,
      );
    }
    // Tous les matchs de ce soir sont reportés ou annulés : la page ne dit pas « pas encore de bar ».
    // Les bars des prochains matchs, seulement s’il y en a.
    if (ceSoir.length) return description(`${matchs} ${aVenirAvecBars.length ? 'Les prochains matchs et les bars qui les diffusent sur Baromatch.' : 'Les prochains matchs et les villes, sur Baromatch.'}`);
    return description(`${debut}pas de match annoncé ce soir. ${aVenirAvecBars.length ? 'Les prochains, à l’heure de Paris, et les bars qui les diffusent sur Baromatch.' : 'Les prochains, à l’heure de Paris, et les villes, sur Baromatch.'}`);
  };
  const desc = decrire();
  const etapes = [{ nom: textes.fil.accueil, chemin: '/' }, { nom: t.fil, chemin }];
  // La liste des matchs que la page montre d’abord : ceux de ce soir, ou, sans eux, les prochains.
  const listes = ceSoir.length && !fini
    ? [listeDesMatchs(moment.matchs, ceSoir.filter(aUnePage))]
    : [listeDesMatchs(t.prochains, prochains)];

  // Son affiche : les matchs de ce jour-là, finis ou pas (pas celui de la veille qui se joue encore après minuit) : elle
  // reste la même toute la journée, tant que les matchs et les bars du jour ne changent pas. Un jour dont aucun match ne
  // s’écrit avec les polices de l’affiche (un seul match, en cyrillique) : l’image générale du site.
  const partage = { sorte: 'ce-soir', jour: maintenant, maintenant, matchs: donnees.matchs.filter((m) => jourDeParis(m.debut) === aujourdhui).sort(parDebut), message: question };
  const { carte, image } = afficheDeLaPage(chemin, partage, { images, textes });

  // Les bars que la page nomme (leurs cartes, et ceux des prochains soirs au bar), gardés dans l’état comme pour toute
  // page qui nomme des bars : refusée au passage où l’un d’eux est retiré, sa version précédente ne reste pas (refus.mjs).
  const barsNommes = [...new Set([...soirees, ...soirsAuBar.flatMap(nommeesDu)].map((s) => s.bar.id))].sort();
  // L’appel des fans, une fois : tant que l’appli n’est pas ouverte, la liste d’attente sur place (appelSurPlace), dans
  // le bloc « Pas encore de bar » quand aucun bar n’est publié, sinon à la suite des matchs ; ouverte, les magasins.
  const fermee = !marque.appli?.ouverte;
  const appelDesFans = sansAucunBar ? enChapitre(enAttenteDesBars(marque, textes, { guide: true, bars: donnees.bars }))
    : fermee ? enChapitre(appelSurPlace(marque, textes, { bars: donnees.bars, niveau: 2 })) : appel(marque, textes, { sansBar: !avecBars.length });
  // La feuille, dans l’ordre du téléphone : ce soir (et le partage), la liste d’attente, les villes. À l’ordinateur, deux pages qui
  // finissent ensemble (ouVontLesVilles, soir.css). Avec des bars, ils ont toute la page de gauche, et passent d’abord : un
  // match commencé s’y regarde encore. Sans bar, une fois tout commencé, la feuille s’ouvre sur la suite.
  const deCeSoir = (avecBars.length ? [lesBars, sectionProchains] : suivant ? [sectionSoirsAuBar, sectionProchains, lesAutres] : [lesAutres, sectionSoirsAuBar, sectionProchains]).filter(Boolean).join('\n');
  const suite = avecBars.length ? [lesAutres, appelDesFans].filter(Boolean).join('\n') : appelDesFans;
  const joursDe = (matchs) => new Set(matchs.map((m) => jourDeParis(m.debut))).size;
  const laSuite = suivant ? etApres : joues.length ? [] : prochains;
  const gauche = H.partage + hauteurDe(laSuite.length, { jours: joursDe(laSuite) }) + (avecBars.length
    ? H.titre + avecBars.reduce((n, m) => n + H.match + H.bar * m.soirees.length, allumes.length >= ARRONDISSEMENTS_POUR_LE_PLAN ? H.plan : 0)
    : hauteurDe(autres.length, { courtes: grandSoir, suite: laSuite.length > 0 }) + hauteurDe(soirsAuBar.length * 1.6, { jours: joursAuBar.length }));
  const droite = H.attente[sansAucunBar ? 0 : fermee ? 1 : 2] + (avecBars.length ? hauteurDe(autres.length, { suite: true }) : 0);
  const placeDesVilles = ouVontLesVilles({ gauche, droite, villes: H.villes + H.ville * villes.length });
  const laFeuille = feuille({
    fil: fil(etapes),
    corps: [pageDeLaFeuille(`${deCeSoir}\n${REPERE_DU_PARTAGE}`), pageDeLaFeuille(suite), sectionVilles && pageDeLaFeuille(sectionVilles)].filter(Boolean).join('\n'),
  }).replace('feuille--double', `feuille--double feuille--soir${placeDesVilles}`);
  const p = {
    type: 'ce-soir', cle: 'ce-soir', date: null, chemin, indexable, titre: titrePage, description: desc, partage, barsNommes, piece: 'soir',
    scripts: `${laScene}${laFeuille}`.includes(' data-jusqua="') ? [SCRIPT_DES_PLACES] : [],
    feuilles: [FEUILLE_DES_PILES, FEUILLE_DU_SOIR],
    jsonld: [pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc }), filDAriane(etapes), ...listes.filter((l) => l.numberOfItems > 0)],
    // %attente% : la liste d’attente de la page quand elle y est, sinon celle de l’accueil.
    corps: ((c) => c.replace('%attente%', c.includes('id="attente"') ? '#attente' : '/#attente'))(`${laScene}
${laFeuille}
${nappeDeLaSemaine}
<div class="feuille feuille--suite">
${enLarge(enPli(commentCaMarche(textes, marque)))}
</div>`),
  };
  return { ...p, carte, ...(image ? { imageDePartage: image } : {}), contenu: page({ cadre, marque, avecPresse, ...p, image }) };
};

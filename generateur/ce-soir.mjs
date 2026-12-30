// La page « Ce soir » (/ce-soir/), refaite à chaque passage : les matchs de ce soir à l’heure de Paris et, pour chacun,
// les vrais bars publiés qui le diffusent (les mêmes soirées que sur la page du match), avec leurs places seulement
// quand l’appli est ouverte et que les listes publiques les donnent.
// La scène (scene.mjs, soir.css ; dessin B, accepté par le propriétaire le 30 décembre 2026) : le jour et ses heures en une phrase, puis
// l’affiche d’un match (deux-encres.mjs) et, contre elle, ce qu’il faut dire au téléphone pour le voir ; dessous, les matchs du soir. On
// touche le sien : l’affiche, ses deux couleurs, son heure, la phrase et la lumière de la scène deviennent les siennes. Un vrai bar publié
// passe ce match : son nom et sa rue prennent la place de la phrase. Des boutons radio et du CSS, aucun script (« matchs à toucher », plus bas).
// Le match ouvert d’avance : un club français suivi, sinon le prochain coup d’envoi ; à la même heure, le club le plus suivi. Un grand
// soir (jusqu’à 24 matchs un samedi) : les plus suivis, en quatre rangées de deux au plus, et un lien vers tous les autres sur la feuille. Un
// match commencé garde son affiche et ses couleurs ; un autocollant rond le dit : « Commencé », puis « Joué » (scene.mjs, etatDuMatch), même
// sur une page qu’aucun passage n’a refaite (places.js). Tous commencés : sous le jour, un lien et sa petite affiche mènent au prochain coup
// d’envoi, et la feuille s’ouvre sur « Et après ? ». Aucun match, ou tous joués : ce sont les prochains qu’on touche, sous leur jour.
// Un match avant 17 h n’est pas « ce soir » : la page dit alors « Les matchs du jour ».
// « Ce soir », c’est le jour de Paris du passage : ses matchs pas encore joués (tous joués, la page le dit jusqu’à minuit et montre la suite), et un
// match de la veille qui se joue encore. Après
// minuit, la page passe au nouveau jour : l’Action passe juste après minuit à Paris (0 h 05, en heure d’été comme
// d’hiver), et qui la lit alors pense à la soirée qui vient ; un match de la veille qui se joue encore y reste
// (« commencé hier »). Le jour est écrit en entier sous ses affiches. Un match fini n’est plus listé.
// Indexable dès qu’un vrai bar publié est sur le site, même un soir où aucun ne diffuse de match ; et, depuis le 23 décembre 2026, sans
// aucun bar, tant qu’elle a des matchs à montrer (pages.mjs, programmeIndexable : la même règle que la semaine) : elle n’entre ni ne sort
// de l’index d’un soir à l’autre. Un soir sans bar, elle le dit, et montre les prochains soirs qu’un vrai bar a annoncés (le jour, le
// match, le nom du bar vers sa soirée). Elle montre toujours les matchs du jour, la semaine en sept piles, les villes et la liste
// d’attente : jamais vide, jamais un faux bar, jamais un bar qu’elle n’a pas.
// Son titre et sa description restent vrais des jours après que Google les a lus : ni date, ni heure, ni « rien au programme ce soir ». Le jour
// est dans la page, et sur son image d’aperçu (partage.mjs) : un lien envoyé se lit le jour même.
// Ses données structurées : la page, son fil d’Ariane et la liste des matchs qu’elle montre, chacun vers sa page ; les soirées (Event)
// restent sur les pages des matchs et des bars, où elles sont décrites. Comme une page de match, elle a le bloc « Partager » et son image
// d’aperçu : le jour écrit en entier, ses matchs, le vrai nombre de vrais bars.
import { DUREE_MATCH_MS, HEURE_MS, JOUR_MS } from './donnees.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { pastille } from './pastille.mjs';
import { heureDeParis, heureDuJour, jourDeParis, jourEnLettres } from './heure.mjs';
import { accorder, capitale, echapper as e, enumerer } from './texte.mjs';
import { adresseDe, ancreDeLaSoiree, cheminDuBar, cheminDuMatch, debutDe, filDAriane, pageWeb } from './jsonld.mjs';
import { appel, appelSurPlace, carteDuBar, commentCaMarche, enAttenteDesBars, fil, page, REPERE_DU_PARTAGE, SCRIPT_DES_PLACES } from './gabarits.mjs';
import { grouperParLieu, programmeIndexable, titre } from './pages.mjs';
import { afficheDeLaPage } from './partage.mjs';
import { planDeCarton } from './plan-de-carton.mjs';
import { CHAMPIONNATS, etatDuMatch, feuille, finDuMatch, lieux, lumiere, motsDeLaScene, pageDeLaFeuille, rangDuMatch, SANS_EXTRAIT, scene, titreEnLignes } from './scene.mjs';
import { dansLOrdre, depuisSonDebut, rangDeSuivi, enChapitre, enLarge, enPli, FEUILLE_DES_PILES, lesVilles, lignesDuJour, parJour, piles, PLANCHE_DES_TOURS, versWhatsApp } from './semaine.mjs';
import { TEXTES_SUIVRE } from './suivre.mjs';

// La vie d’une page « Ce soir » : l’écart le plus long entre deux passages qui refont les pages (celui des 3 heures,
// pages-des-matchs.yml).
export const DUREE_DE_VIE_MS = 3 * HEURE_MS;

export const CHEMIN_CE_SOIR = '/ce-soir/';
// Un soir sans match : les prochains, sur la feuille.
export const PROCHAINS = 8;
// Un soir sans bar : les prochains soirs qu’un vrai bar a annoncés, et les bars nommés pour chaque match (au-delà, leur
// nombre, vers la page du match).
export const SOIRS_AU_BAR = 3;
export const BARS_PAR_SOIR = 5;
// Les matchs à toucher, deux par rangée sur un petit écran : au-delà de ces rangées, l’affiche ou le bouton sortirait d’un écran de
// 390 × 664 (ce que Safari montre d’un iPhone de 390 × 844). Les autres sont à un geste, sur la feuille.
export const RANGEES_A_TOUCHER = 4;
// Un soir sans match, trois : la page dit aussi ce qu’elle suit et qui ne joue pas, et le bouton reste entier.
export const RANGEES_DES_PROCHAINS = 3;
// Un soir de plus de matchs que cela : leurs lignes, sur la feuille, sont courtes.
export const LIGNES_LONGUES_AU_PLUS = 4;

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
// - .choix garde en haut une place vide (--heros) ; l’affiche et la phrase de chaque match (.vue) y sont posées, une seule visible : celle
//   dont le bouton radio est coché, juste avant elle. Rien ne bouge autour quand on en touche une autre. --heros est ce que l’écran laisse
//   (--reste) quand l’en-tête, le titre, le jour, les rangées de matchs (--rangs) et le bouton ont pris leur place.
// - Une ligne par match dès que l’écran est assez haut (sept au plus) ; sinon, deux par rangée.
// - Les lumières de la scène sont toutes là, une allumée (:has ; sans lui, celle du match ouvert d’avance).
// - Texte agrandi (mesuré en rem) : l’affiche s’ouvre sous la ligne touchée.
// - C’est la page la plus claire du site : une lampe en haut à gauche, puis les deux clubs du prochain match (scene.mjs, lumiere).
// - Les bars de ce soir sont le seul bout de nuit de la feuille (.regarder-lumiere), éclairé par eux.
// - Un seul match : son affiche au milieu, la phrase glissée dessous. À l’ordinateur : les matchs à gauche, l’affiche à droite. La feuille a
//   deux pages qui se tiennent (.feuille--soir, --soir-longue).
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

// Ce que la soirée est, en une ligne : « 1 match, à 21:00 », « 7 matchs, à 20:30 et à 21:15 », « 21 matchs, de 12:30 à 21:00 ». Vrai toute la soirée.
const matchsDuSoir = (joues, { aujourdhui, textes }) => {
  const matchs = accorder(joues.length, 'match', 'matchs');
  const heures = [...new Set(joues.map((m) => heureDeParis(m.debut)))].sort();
  const t = textes.ceSoir.scene;
  if (joues.some((m) => !m.heureConfirmee)) return joues.length === 1 ? `${matchs}, ${textes.match.aConfirmer}` : matchs;
  if (joues.some((m) => jourDeParis(m.debut) !== aujourdhui)) return matchs;
  if (heures.length === 1) return remplir(t.ensemble, { matchs, heure: heures[0] });
  return remplir(heures.length === 2 ? t.deuxHeures : t.aLaSuite, { matchs, debut: heures[0], fin: heures.at(-1) });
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
  // Tous les matchs du jour sont joués : ils restent sur la feuille jusqu’à minuit, le dernier parti devant ; la scène donne les prochains.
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
  const indexable = programmeIndexable(donnees);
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

  // ---------- La scène ----------
  const s = t.scene;
  // Où en est un match : rien s’il vient ; « commencé à 21:00 » (la veille : « commencé hier à 23:30 ») s’il se joue ; son statut s’il
  // ne se joue pas.
  const depuis = (m) => (duJour(m) ? s.commence : s.commenceHier);
  // Ce qui n’est vrai qu’un temps, et ce qui le remplace sur une page restée en ligne (places.js).
  const jusquA = (fin, sinon) => ` data-jusqua="${new Date(fin).toISOString()}" data-sinon="${e(sinon)}"`;
  // Ce que l’affiche ne dit qu’à l’œil, ou pas du tout : son jour (un autre soir), son heure ou son statut, sa compétition.
  const ditAussi = (m) => `, ${[duJour(m) ? '' : jourEnLettres(m.debut), m.statut ? textes.match[m.statut] : m.heureConfirmee ? heureDeParis(m.debut) : textes.match.aConfirmer, m.competition].filter(Boolean).join(', ')}`;
  const jourCourt = (m) => jourEnLettres(m.debut).split(' ').slice(0, 2).join(' ');
  // « Demain » l’est jusqu’à minuit, à Paris ; ensuite son jour (« mardi 22 »).
  const demain = new Date(Date.parse(`${aujourdhui}T12:00:00Z`) + JOUR_MS).toISOString().slice(0, 10);
  const minuit = [2, 1].map((h) => Date.parse(`${demain}T00:00:00Z`) - h * HEURE_MS).find((x) => jourDeParis(x) === demain);
  const quelJour = (m, ecrire = (x) => x) => (jourDeParis(m.debut) === demain ? `<span${jusquA(minuit, ecrire(jourCourt(m)))}>${e(ecrire(s.demain))}</span>` : `<span>${e(ecrire(jourCourt(m)))}</span>`);
  const pastilleDe = (m) => (joue(m) ? `<span>${e(s.joue)}</span>` : `<span${jusquA(finDuMatch(m), s.joue)}>${e(s.commenceSeul)}</span>`);
  // ---------- Les matchs à toucher ----------
  const parLieu = (a, b) => a.bar.ville.nom.localeCompare(b.bar.ville.nom, 'fr')
    || (a.bar.arrondissement?.numero ?? 0) - (b.bar.arrondissement?.numero ?? 0) || a.bar.nom.localeCompare(b.bar.nom, 'fr');
  // Ceux de ce soir qui se jouent encore ; sans eux (aucun, reportés, tous joués), les prochains, sous leur jour.
  const aRegarder = joues.filter((m) => !joue(m));
  const sujet = aRegarder.length ? aRegarder : prochains;
  // Deux ordres. Ceux qu’on garde un grand soir : un vrai bar, puis à venir, puis les clubs les plus suivis. Celui qu’on ouvre d’avance : un
  // vrai bar, à venir, un club français suivi, puis le premier coup d’envoi.
  const auBar = (m) => (m.soirees.length ? 0 : 1);
  const [francais, suivi] = [rangDeSuivi({ francais: true }), rangDeSuivi()];
  const parAttente = (a, b) => auBar(a) - auBar(b) || etape(a) - etape(b) || suivi(a) - suivi(b) || parDebut(a, b);
  const parUrgence = (a, b) => auBar(a) - auBar(b) || etape(a) - etape(b) || francais(a) - francais(b) || a.debut - b.debut || suivi(a) - suivi(b) || parDebut(a, b);
  // Un paquet par coup d’envoi ; la place de « Et 13 autres » compte dans le dernier.
  const parHeure = (matchs) => [...Map.groupBy([...matchs].sort((a, b) => a.debut - b.debut || etape(a) - etape(b) || suivi(a) - suivi(b) || parDebut(a, b)), (m) => `${m.debut} ${m.heureConfirmee}`).values()];
  const rangees = (matchs) => parHeure(matchs).reduce((n, paquet, i, tous) => n + Math.ceil((paquet.length + (i === tous.length - 1 && matchs.length < sujet.length)) / 2), 0);
  // Un soir sans match : les premiers à se jouer, et d’abord celui que le jour annonce (« Prochain match : vendredi 1er à 21:00 »).
  const parOrdre = aRegarder.length ? parAttente : (a, b) => a.debut - b.debut || parAttente(a, b);
  const aToucher = [...sujet].sort(parOrdre).reduce((choisis, m) => (rangees([...choisis, m]) <= (aRegarder.length ? RANGEES_A_TOUCHER : RANGEES_DES_PROCHAINS) ? [...choisis, m] : choisis), []);
  const ouvert = [...aToucher].sort(aRegarder.length ? parUrgence : parOrdre)[0];
  const paquets = parHeure(aToucher);
  const numeros = new Map(paquets.flat().map((m, i) => [m, i + 1]));
  const reste = sujet.length - aToucher.length;

  // Avant son coup d’envoi, puis après, même sur une page qu’aucun passage n’a refaite (places.js).
  const puis = (m, avant, apres) => (commence(m) ? ['', apres] : m.heureConfirmee ? [jusquA(m.debut, apres), avant] : ['', avant]);
  const affiche = (m) => {
    const colle = commence(m) ? pastilleDe(m) : m.heureConfirmee && duJour(m) ? `<span${jusquA(m.debut, s.commenceSeul)}></span>` : '';
    const dessin = `${afficheDuMatch(m, { niveau: 'span', jours: 0, classe: 'belle--petite', suite: ditAussi(m) })}${colle ? ` <span class="affiche__pastille">${colle}</span>` : ''}`;
    return `<div class="affiche">${aUnePage(m) ? `<a href="${cheminDuMatch(m)}">${dessin}</a>` : dessin}</div>`;
  };
  // Contre l’affiche : un vrai bar qui passe ce match, son nom et sa rue ; sinon, ce qu’on demande à un bar au téléphone.
  const quandLeDire = (m) => ` ${[duJour(m) ? (m.heureConfirmee ? '' : moment.moment) : jourCourt(m).replaceAll(' ', '\u00a0'), m.heureConfirmee ? `à ${heureDeParis(m.debut)}` : ''].filter(Boolean).join(' ')}`;
  // Deux noms courts ne se séparent pas ; plus longs, ils passent à la ligne après le tiret, jamais avant.
  const bienCoupe = (texte, m) => e(texte).replace(e(nomCourt(m)), (deux) => (deux.length < 22 ? `<span class="paire">${deux}</span>` : deux.split(' – ').map((nom) => nom.replaceAll(' ', '\u00a0')).join('\u00a0– '))).replace(/ à (\d)/, ' à\u00a0$1').replace(' son\u00a0?', '\u00a0son\u00a0?');
  const barsDe = (m) => new Set(m.soirees.map((x) => x.bar.id)).size;
  const leBarDe = (m) => [...m.soirees].sort((a, b) => (b.bar.ville.cle === 'paris') - (a.bar.ville.cle === 'paris') || parLieu(a, b))[0]?.bar;
  // « 3 écrans, avec le son » : ce que le bar dit de lui, et ce qu’on lui demanderait au téléphone.
  const ecransEtSon = ({ atouts: { screens: n, sound } }) => {
    const ecrans = Number.isInteger(n) && n > 0 ? remplir(n > 1 ? textes.atouts.screensPluriel : textes.atouts.screens, { n }) : '';
    return capitale([ecrans, sound === true ? s.avecLeSon : ''].filter(Boolean).join(', '));
  };
  const papier = (m) => {
    const bar = leBarDe(m);
    if (bar) {
      const n = barsDe(m);
      const faits = ecransEtSon(bar);
      // Un long nom s’écrit plus petit, et laisse la place des écrans quand l’affiche est basse (soir.css).
      const longueur = bar.nom.length > 26 ? ' papier--long papier--tres-long' : bar.nom.length > 17 || bar.adresse.length > 32 ? ' papier--long' : '';
      const passe = n > 1 ? remplir(s.desBars, { n }) : s.unBar;
      // Toute la ligne se remplace d’un coup : un mot ajouté devant pousserait les autres.
      const [desQue, dit] = puis(m, passe, `${s.commenceSeul}. ${passe}`);
      return `<a class="papier papier--bar${longueur}" href="${cheminDuBar(bar)}#${ancreDeLaSoiree(m)}"><small${desQue}>${e(dit)}</small> <b>${e(bar.nom)}</b> <span>${e(bar.adresse).replace(/(\d{5}) (?=\S+$)/, '$1\u00a0')}</span>${faits ? ` <span class="papier__faits">${e(faits)}</span>` : ''}</a>`;
    }
    const demande = (quand) => remplir(s.demande, { match: nomCourt(m), quand });
    const [[jusqueLa, appelle], [ensuite, phrase]] = [puis(m, s.appelle, remplir(s.appelleEnCours, { heure: heureDeParis(m.debut) })), puis(m, demande(quandLeDire(m)), demande(''))];
    // Une longue phrase s’écrit plus petit : elle tient contre l’affiche (soir.css).
    const taille = phrase.length > 72 ? ' class="tres-long"' : phrase.length > 57 ? ' class="long"' : '';
    return `<div class="papier"><small${jusqueLa}>${e(appelle)}</small><p${taille}${ensuite}>${bienCoupe(phrase, m)}</p></div>`;
  };
  const vue = (m) => `<div class="vue">\n${affiche(m)}\n${papier(m)}\n</div>`;
  const aToucherUn = (m) => {
    const n = numeros.get(m);
    const club = (c, cote) => `<span class="choix__club">${pastille(c, { id: `p${n}${cote}` })}<span>${e(c.court)}</span></span>`;
    return `<li><input class="m${n}${avecBars.length && !avecBars.includes(m) ? ' sans-bar' : ''}" type="radio" name="match" id="match-${n}"${m === ouvert ? ' checked' : ''}><label for="match-${n}"><span class="choix__noms">${club(m.domicile, 'a')}<span class="choix__tiret"> – </span>${club(m.exterieur, 'b')}</span>${barsDe(m) ? ` <small class="choix__bars">${accorder(barsDe(m), 'bar')}</small>` : ''}</label>
${vue(m)}</li>`;
  };
  const jourBref = (m) => { const [jour, n] = jourEnLettres(m.debut).split(' '); return `${capitale(jour.slice(0, 3))}. ${n}`; };
  // Commencés ensemble : c’est l’heure qui le dit, une fois.
  const etatDeLHeure = (m) => { const [quand, mot] = duJour(m) || commence(m) ? puis(m, '', s.commenceSeul) : ['', '']; return quand || mot ? `<small class="choix__etat"${quand}>${e(mot)}</small>` : ''; };
  const tetePaquet = (m) => [duJour(m) ? '' : `<small>${e(commence(m) ? textes.ceSoir.scene.hier : jourBref(m))}</small>`, m.heureConfirmee ? `<time datetime="${debutDe(m)}">${heureDeParis(m.debut)}</time>` : `<small>${e(textes.match.aConfirmer)}</small>`, etatDeLHeure(m)].filter(Boolean).join(' ');
  // Ceux qu’on ne touche pas ici sont sur la feuille : au programme, sous les bars de ce soir, ou parmi les prochains.
  const autres = ceSoir.filter((m) => !avecBars.includes(m));
  const idDesAutres = avecBars.length ? 'titre-autres' : 'titre-matchs';
  const ouSontLesAutres = !aRegarder.length ? 'titre-prochains' : autres.length ? idDesAutres : 'titre-bars';
  const versLesAutres = reste ? `\n<li class="choix__autres"><a href="#${ouSontLesAutres}">${e(reste > 1 ? remplir(s.autres, { n: reste }) : s.autre)}</a></li>` : '';
  // Alors, sous le jour, la suite : le prochain coup d’envoi de la semaine, sa petite affiche et sa page. Rien s’il n’y en a pas.
  const suivant = entame && !fini ? prochains.find((m) => m.heureConfirmee && m.debut - maintenant < SEMAINE_MS) ?? null : null;
  const lienDuSuivant = suivant ? `<a class="scene__suivant" href="${cheminDuMatch(suivant)}"><span class="scene__mini" aria-hidden="true">${afficheDuMatch(suivant, { niveau: 'span', jours: 0, classe: 'belle--petite' })}</span> <span>${joues.length > 1 ? `<span${SANS_EXTRAIT}${jusquA(Math.max(...joues.map(finDuMatch)), s.toutEstJoue)}>${e(s.toutACommence)}</span> ` : ''}${e(s.suivant)} <b>${quelJour(suivant)} à ${heureDeParis(suivant.debut)}, ${e(nomCourt(suivant))}</b></span></a>` : '';
  const lesMatchs = !ouvert ? '' : sujet.length === 1 ? `<div class="choix page choix--seul${ouvert.soirees.length ? ' choix--bars' : ''}${lienDuSuivant ? ' choix--puis' : ''}">\n${vue(ouvert)}\n</div>`
    : `<div class="choix page rangees-${rangees(aToucher)} ${reste || aToucher.length > 7 ? 'choix--court' : `matchs-${aToucher.length}`}${aRegarder.length ? '' : ' choix--suite'}${lienDuSuivant ? ' choix--puis' : avecBars.length ? ' choix--bars' : ''}" role="radiogroup" aria-labelledby="touche">
<p class="choix__touche" id="touche">${e(s.touche)}</p>
${paquets.map((paquet, i) => `<div class="choix__heure" role="group" aria-labelledby="heure-${i + 1}"><p class="choix__quand" id="heure-${i + 1}">${tetePaquet(paquet[0])}</p>
<ul>
${paquet.map(aToucherUn).join('\n')}${i === paquets.length - 1 ? versLesAutres : ''}
</ul></div>`).join('\n')}
</div>`;
  const lumieres = paquets.flat().map((m) => lumiere(m.domicile, m.exterieur, { id: `l${numeros.get(m)}` }).replace('class="scene__ecrans"', `class="scene__ecrans l${numeros.get(m)}${m === ouvert ? ' l0' : ''}"`)).join('\n');
  // Ce que la page sait des bars, tout de suite : combien passent un match ce soir ; ou aucun, dit simplement.
  const phraseDesBars = () => {
    if (avecBars.length) return remplir(nombreDeBars > 1 ? s.barsPluriel : s.bars, { moment: capitale(moment.moment), bars: compteParVille(soirees), match: avecBars.length > 1 ? remplir(s.deCesMatchs, { n: avecBars.length }) : nomCourt(avecBars[0]) });
    if (sansAucunBar) return `${s.quelBar} ${s.aucunIci}`;
    if (joues.length && !fini) return `${s.quelBar} ${moment.sansBar}`;
    const annonces = aVenirAvecBars.flatMap((m) => m.soirees);
    return annonces.length ? remplir(new Set(annonces.map((x) => x.bar.id)).size > 1 ? s.barsApresPluriel : s.barsApres, { bars: compteParVille(annonces) }) : s.aucunBarApres;
  };
  // Où en est la soirée, quand tout a commencé, puis quand tout est joué, même sur une page qu’aucun passage n’a refaite.
  const [ditCommences, ditJoues] = joues.length > 1 ? [moment.commences, moment.joues] : [moment.commence, moment.joue];
  const etatDuSoir = !entame ? '' : `<span${SANS_EXTRAIT}${fini ? '' : jusquA(Math.max(...joues.map(finDuMatch)), ditJoues)}>${e(fini ? ditJoues : ditCommences)}</span> `;
  // Un soir sans match de la liste, « rien au programme » se lisait « pas de football ce soir » : la page nomme ce qu’elle suit et qui ne joue pas
  // (un championnat dont elle n’a plus la suite n’y est pas), et dit que d’autres jouent peut-être. Vrai ce soir seulement : hors de l’extrait.
  const suivies = [...CHAMPIONNATS, 'Ligue des champions'].filter((nom) => nom in TEXTES_SUIVRE.competitions && donnees.matchs.some((m) => m.competition === nom && m.debut > maintenant)).map((nom) => TEXTES_SUIVRE.competitions[nom].dit ?? nom);
  // Un nom de championnat ne se coupe jamais en deux ; ce qui suit a sa rangée (soir.css).
  const rienEn = ceSoir.length || !sansAucunBar || suivies.length < 2 ? '' : `<span class="rien"${SANS_EXTRAIT}>${e(remplir(s.rienEn, { competitions: suivies.map((nom) => nom.replaceAll(' ', '\u00a0')).join(', ') }))}</span> `;
  // Le jour, en entier, puis la soirée (« Mercredi 30 décembre : 7 matchs, à 20:30 et à 21:15. ») ; un soir sans match, ou tout joué, le
  // prochain. La suite passe à la ligne d’un bloc : aucun signe ne reste en bout de ligne.
  const quandDuSoir = () => {
    const jourDit = capitale(jourEnLettres(maintenant));
    const suite = (texte) => `<span>${e(texte)}</span>`;
    if (aRegarder.length) return `${e(jourDit)} : ${suite(`${matchsDuSoir(joues, { aujourdhui, textes })}.`)}`;
    const [m] = prochains;
    const prochain = m ? `${remplir(s.prochain, { jour: jourCourt(m), heure: m.heureConfirmee ? ` à ${heureDeParis(m.debut)}` : '' })}.` : s.aucunProchain;
    return `${e(jourDit)}${ceSoir.length && !joues.length ? ` : ${e(textes.match[ceSoir[0].statut].toLowerCase())}` : ''}. ${suite(prochain)}`;
  };
  const titres = deJour ? s.duJour : s;
  const lignesDuTitre = !ceSoir.length ? s.titreRien : avecBars.length ? titres.titreBars : ceSoir.length === 1 ? titres.titreUn : titres.titre;
  // Les mots du bas : ce que la page sait des bars, un bouton, et l’envoi aux autres. Tout a commencé : le prochain coup d’envoi prend la
  // place de cette phrase, et le bouton reste entier.
  const mots = (de) => motsDeLaScene(de).replace('<p class="scene__phrase">', (debut) => `${debut}${lienDuSuivant && joues.length > 1 ? '' : etatDuSoir}${rienEn}`).replace('<p class="scene__phrase"></p>\n', '');
  const pourTous = {
    phrase: rienEn ? s.ailleurs : lienDuSuivant ? '' : phraseDesBars(),
    ...(avecBars.length ? { bouton: nombreDeBars > 1 ? s.voirLesBars : s.voirLeBar, cible: '#titre-bars' } : { bouton: marque.appli?.ouverte ? '' : textes.match.prevenir }),
    apres: versWhatsApp({ titre: question || titreDuSoir, chemin }),
  };
  // Un vrai bar passe le match touché : ce qu’on envoie aux autres est ce match, son heure, ce bar et sa rue, avec la page du match. Un bloc
  // par match au bar et un pour les autres, l’un sur l’autre ; soir.css montre celui du match touché, sans script.
  const ancreDesBars = (m) => (avecBars.length > 1 && numeros.has(m) ? `bars-${numeros.get(m)}` : '');
  const duMatch = (m) => {
    const [bar, n] = [leBarDe(m), barsDe(m)];
    const quand = `${duJour(m) ? moment.moment : jourCourt(m)}${m.heureConfirmee ? ` à ${heureDeParis(m.debut)}` : ''}`;
    return {
      phrase: lienDuSuivant ? '' : n > 1 ? s.envoieLesBars : s.envoieLeBar,
      bouton: n > 1 ? s.voirLesBars : s.voirLeBar,
      cible: `#${ancreDesBars(m) || 'titre-bars'}`,
      apres: versWhatsApp({ titre: remplir(n > 1 ? s.messageDesBars : s.messageDuBar, { match: nomCourt(m), quand, n, bar: bar.nom, adresse: bar.adresse }), chemin: aUnePage(m) ? cheminDuMatch(m) : chemin }),
    };
  };
  const envoi = (classe, de) => mots(de).replace('class="scene__mots page"', `class="envoi ${classe}"`);
  const aEnvoyer = paquets.flat().filter((m) => avecBars.includes(m));
  const envois = !aEnvoyer.length ? '' : `<div class="envois">
${[...aEnvoyer.map((m) => envoi(`s${numeros.get(m)}${m === ouvert ? ' s0' : ''}`, duMatch(m))), ...(aEnvoyer.length < aToucher.length ? [envoi('envoi--sans', pourTous)] : [])].join('\n')}
</div>`;
  const note = `<p class="regarder-note">${e(envois ? s.gratuit : etatDeLAppli(marque, textes))}</p>`;
  const laScene = scene({
    classe: 'soir',
    lum: lumieres,
    dedans: `${titreEnLignes(lignesDuTitre, { duJour: !ceSoir.length })}
<p class="scene__quand page">${quandDuSoir()}</p>
${lesMatchs}
${envois ? `<div class="scene__mots page">\n${lienDuSuivant ? `${lienDuSuivant}\n` : ''}${envois}\n${note}\n</div>` : mots({ ...pourTous, avant: lienDuSuivant, apres: `${pourTous.apres}\n${note}` })}`,
  });

  // ---------- La feuille : les matchs de ce soir, et leurs bars ----------
  const heureEcrite = (m) => (m.heureConfirmee ? `<time datetime="${debutDe(m)}">${heureDeParis(m.debut)}</time>` : e(textes.match.aConfirmer));
  // Les bars d’un match : le seul bout de nuit de la feuille, éclairé par eux.
  const blocDuMatch = (m) => `<div class="regarder-soir">
<h3 class="regarder-soir__match"${ancreDesBars(m) ? ` id="${ancreDesBars(m)}"` : ''}>${aUnePage(m) ? `<a href="${cheminDuMatch(m)}">${e(nomCourt(m))}</a>` : e(nomCourt(m))}</h3>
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
  const grandSoir = joues.length > LIGNES_LONGUES_AU_PLUS;
  const lesAutres = autres.length ? `<section class="chap regarder-section regarder-programme${grandSoir ? ' regarder-programme--court' : ''}" aria-labelledby="${idDesAutres}">
<h2 id="${idDesAutres}">${e(avecBars.length ? moment.autres : suivant || fini ? moment.matchs : textes.premiersBars.auProgramme)}</h2>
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
  // Ce soir n’a plus rien à regarder (aucun match, reportés, tous joués) : tous ceux que la scène donne à toucher, et leur suite.
  const etApres = suivant ? prochains.slice(0, ET_APRES) : aRegarder.length ? [] : prochains;
  const laSuiteDAbord = Boolean(suivant) || fini;
  const sectionProchains = suivant || !aRegarder.length ? lesProchains(etApres, laSuiteDAbord ? t.etApres : t.prochains) : '';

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

  // ---------- La tête : ce que Google garde plusieurs jours ----------
  // Lus un soir, montrés un autre : le titre et la description ne disent ni le jour, ni une heure, ni ce qu’il en est de ce soir. « Où
  // regarder le match ce soir » dans le titre seulement un soir où un vrai bar en diffuse un, avec sa ville quand tous les bars publiés y
  // sont (celle des bars de ce soir ne serait plus vraie un autre soir). Le jour, la page le dit ; l’affiche d’un lien envoyé aussi.
  const villesDesBars = new Set(donnees.bars.map((b) => b.ville.nom));
  const titreAuBar = `${t.titre}${villesDesBars.size === 1 ? ` à ${[...villesDesBars][0]}` : ''}`;
  const titrePage = avecBars.length ? titre(`${titreAuBar} — Baromatch`, titreAuBar, `${t.titre} — Baromatch`) : t.titrePage;
  const desc = avecBars.length || aVenirAvecBars.length ? t.descriptionAuBar : t.description;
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
  const deCeSoir = (avecBars.length ? [lesBars, sectionProchains] : laSuiteDAbord ? [sectionSoirsAuBar, sectionProchains, lesAutres] : [lesAutres, sectionSoirsAuBar, sectionProchains]).filter(Boolean).join('\n');
  const suite = avecBars.length ? [lesAutres, appelDesFans].filter(Boolean).join('\n') : appelDesFans;
  const joursDe = (matchs) => new Set(matchs.map((m) => jourDeParis(m.debut))).size;
  const gauche = H.partage + hauteurDe(etApres.length, { jours: joursDe(etApres) }) + (avecBars.length
    ? H.titre + avecBars.reduce((n, m) => n + H.match + H.bar * m.soirees.length, allumes.length >= ARRONDISSEMENTS_POUR_LE_PLAN ? H.plan : 0)
    : hauteurDe(autres.length, { courtes: grandSoir, suite: etApres.length > 0 }) + hauteurDe(soirsAuBar.length * 1.6, { jours: joursAuBar.length }));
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

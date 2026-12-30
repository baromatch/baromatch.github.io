// Toutes les pages d’un passage, en mémoire, avant toute écriture : la semaine (/matchs/), une page par match des
// 14 prochains jours (/matchs/<slug>/), les villes (/regarder-le-match/ et une page par ville), une page par
// arrondissement de Paris (/regarder-le-match/paris/11e/ : quartiers.mjs, ses règles d’index comprises), une page par
// vrai bar (/bar/<slug>/). Les pages déjà publiées restent : un match passé garde la sienne 30 jours après son coup d’envoi
// (« Ce match est passé », sans score, vers le prochain match d’un des deux clubs), un bar qui n’est plus là aussi
// (vers sa ville). Chaque page dit si elle est indexable ; les règles sont ici, et seulement ici. Chaque page dit aussi
// quels bars elle nomme (barsNommes, gardé dans l’état) : une page refusée qui nommerait un bar retiré ne reste pas.
import { DESCRIPTION_MAX, DESCRIPTION_MIN, TITRE_MAX, TITRE_MIN } from './bornes.mjs';
import { DUREE_MATCH_MS, JOUR_MS } from './donnees.mjs';
import { dateCourte, heureDuJour, jourDeParis, jourEnLettres, heureDeParis } from './heure.mjs';
import { accorder, capitale, echapper as e, enumerer } from './texte.mjs';
import {
  adresseDe, cheminDeLaVille, cheminDuBar, cheminDuMatch, adresseDuMatch, evenementDeLaSoiree, evenementDuMatch, filDAriane, listeDesBars, pageWeb, questions, ancreDeLaSoiree,
  barOuPub,
} from './jsonld.mjs';
import { aSonFichier, clubsDeLigue1 } from './agenda.mjs';
import { lignesDuBadge } from './badge.mjs';
import { corpsDuBar, corpsDuBarParti, FEUILLE_DU_BAR } from './bar.mjs';
import { listeDAttente } from './attente.mjs';
import { appel, appelSurPlace, carteDuBar, commentCaMarche, corpsEnDeuxColonnes, enAttenteDesBars, fil, filDuSoir, insignesDeLEnTete, insignesDuMatch, ligneDeListe, ligneDeMatch, offre, page, quand, quoi, REPERE_DU_PARTAGE, statutDuMatch, atouts, SCRIPT_DES_PLACES } from './gabarits.mjs';
import { afficheDeLaPage, datesEnLettres, TEXTES as TEXTES_DU_PARTAGE } from './partage.mjs';
import { lireLEtatDeLAppli, TEXTES_DE_L_APPLI, texteSelonLEtat } from './appli.mjs';
import { corpsDuMatch, FEUILLE_DU_MATCH } from './match.mjs';
import { FEUILLE_DU_PLAN, planDeParis } from './plan.mjs';
import { arrondissementsDe, lienVersLArrondissement, pagesDesArrondissements, planEteint, sectionDesArrondissements } from './quartiers.mjs';
import { clubsDesPages } from './clubs.mjs';
import { quandOuTableau, sousBockDuTableau, tableauPossible } from './tableau.mjs';
import { TEXTES_SUIVRE, cheminDeLaCompetition, clubAvecBars, competitionAvecBars, lienDeLaCompetition, lienDuClub, sectionDesPagesSuivies } from './suivre.mjs';
import { chapitre, etatDuMatch, feuille, motsDeLaScene, rangDuMatch, SANS_EXTRAIT, scene, titreEnLignes } from './scene.mjs';
import { afficheDuJour, avecLesToursAttendus, depuisSonDebut, enChapitre, enPli, enUnePhrase, FEUILLE_DE_LA_SEMAINE, FEUILLE_DES_PILES, joursSansMatch, lignesDuJour, nappeDeLAffiche, parClubEtCompetition, parJour, piles, PLANCHE_DES_TOURS, plis, premierDuGrandJour, titreDuJour, versWhatsApp } from './semaine.mjs';
import { corpsDeLaVille, corpsDesVilles, FEUILLES_DE_PARIS, FEUILLES_D_UNE_AUTRE_VILLE } from './villes.mjs';
import { CHEMIN_POUR_TON_SITE, TEXTES_DU_WEEK_END } from './week-end.mjs';

export const FENETRE_MS = 14 * JOUR_MS;
export const SEMAINE_JOURS = 7;
export const CONSERVATION_MS = 30 * JOUR_MS;
// Les seuils d’indexation, contre les pages minces : en dessous, la page existe (lisible, utile au visiteur) mais
// porte noindex et reste hors du plan du site. Les bars comptés sont les vrais bars publiés (bars-publies.json).
export const SEUILS = {
  // Une page de match : un seul vrai bar qui le diffuse suffit (le propriétaire, le 30 décembre 2026 : « Oui un seul bar suffit » ; il en
  // fallait deux). La question « où le voir ? » y a sa réponse entière : un bar, comment y aller, l’heure. La page du club dont ce bar reçoit
  // les supporters s’ouvre avec elle (clubs.mjs). Le bar parti, ou le match retiré, elles se referment au passage d’après. De deux pages de
  // match trop pareilles, une seule s’ouvre (jumelles.mjs).
  barsParMatch: 1,
  // La même page en anglais (anglais.mjs) en attend toujours deux : d’un match à l’autre du même bar, ses mots changent trop peu.
  barsParMatchEnAnglais: 2,
  // Une page de ville : avec un guide écrit (villes.json), dès son premier bar ; sans guide, à partir de 3 bars.
  barsParVilleAvecGuide: 1,
  barsParVilleSansGuide: 3,
  // Une page de bar : noindex après 60 jours sans soirée annoncée.
  joursSansSoireePourUnBar: 60,
  // La semaine (/matchs/) et « Ce soir » (/ce-soir/) : indexables dès qu’il existe un vrai bar publié actif, même sans soirée cette
  // semaine ; et, depuis le 23 décembre 2026, sans aucun bar, dès qu’elles ont 3 matchs à montrer (le seuil de l’affiche de la semaine,
  // affiche.mjs) : elles répondent à « quel match ce soir, à quelle heure ? » avec de vrais matchs, et ne promettent aucun bar.
  barsPourLaSemaine: 1,
  matchsPourLaSemaine: 3,
};
// Ces deux pages sont-elles dans l’index ? Leurs matchs sont ceux qui ont une page : en cours ou à venir dans les 14 jours, ni reportés ni
// annulés. Quatorze jours, pas sept : elles n’entrent ni ne sortent de l’index d’un soir à l’autre. Un soir sans match, une trêve
// internationale (douze jours d’un week-end de match à l’autre) les gardent ouvertes ; la trêve d’été les ferme.
export const programmeIndexable = ({ bars, matchs, maintenant }) => bars.length >= SEUILS.barsPourLaSemaine
  || matchs.filter((m) => !m.statut && m.debut + DUREE_MATCH_MS > maintenant && m.debut <= maintenant + FENETRE_MS).length >= SEUILS.matchsPourLaSemaine;

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');

// Un texte trop long coupé proprement : à la fin d’un mot, sans ponctuation pendante, terminé par « … ».
export const couper = (texte, max) => {
  if (texte.length <= max) return texte;
  const debut = texte.slice(0, max - 1);
  const espace = debut.lastIndexOf(' ');
  return `${(espace > max / 2 ? debut.slice(0, espace) : debut).replace(/[\s,;:.–—-]+$/u, '')}…`;
};
// Les bornes (bornes.mjs) : un titre de 15 à 60 caractères, une description de 70 à 155.
// Le premier texte dont la longueur va (un titre ou une description aux bornes ci-dessus). Si aucun ne va
// (un nom de club ou de bar très long), le dernier, coupé proprement ; trop court, il prend la suite donnée. Le
// contrôle des pages vérifie ensuite ces bornes.
const choisir = (candidats, min, max, suite) => {
  const juste = candidats.find((t) => t.length >= min && t.length <= max);
  if (juste) return juste;
  const dernier = candidats.at(-1);
  return couper(dernier.length < min ? `${dernier}${suite}` : dernier, max);
};
export const titre = (...candidats) => choisir(candidats, TITRE_MIN, TITRE_MAX, ' — Baromatch');
export const description = (...candidats) => choisir(candidats, DESCRIPTION_MIN, DESCRIPTION_MAX, ' Les bars qui diffusent le match, sur Baromatch.');

const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
const quandCourt = (m) => (m.heureConfirmee ? `${jourEnLettres(m.debut)} à ${heureDeParis(m.debut)}` : `${jourEnLettres(m.debut)}, heure à confirmer`);

// « 2 bars à Paris, 1 bar à Lyon » : en texte (compteDesBars : une ligne qui mène déjà quelque part, ou « Ce soir », où chaque bar dit
// sa ville), ou chaque décompte un lien vers la page de sa ville (barsParVille).
const parVille = (soirees) => {
  const villes = new Map();
  for (const s of soirees) {
    const ville = villes.get(s.bar.ville.cle) ?? { ville: s.bar.ville, n: 0 };
    ville.n += 1;
    villes.set(s.bar.ville.cle, ville);
  }
  return [...villes.values()].sort((a, b) => b.n - a.n || a.ville.nom.localeCompare(b.ville.nom, 'fr'))
    .map(({ ville, n }) => ({ ville, texte: `${accorder(n, 'bar')} à ${ville.nom}` }));
};
export const compteDesBars = (soirees) => parVille(soirees).map(({ texte }) => texte).join(', ');
export const barsParVille = (soirees) => parVille(soirees).map(({ ville, texte }) => `<a href="${cheminDeLaVille(ville)}">${e(texte)}</a>`).join(', ');

// Les bars, groupés par ville puis par arrondissement (dans l’ordre des arrondissements), puis dans l’ordre
// alphabétique de leur nom, quel que soit l’ordre reçu : c’est l’ordre que « Comment on choisit les bars » annonce.
// Aucun bar ne passe devant un autre pour une autre raison.
export const grouperParLieu = (recus, barDe) => {
  const elements = [...recus].sort((a, b) => barDe(a).nom.localeCompare(barDe(b).nom, 'fr'));
  const villes = new Map();
  for (const element of elements) {
    const bar = barDe(element);
    if (!villes.has(bar.ville.cle)) villes.set(bar.ville.cle, { ville: bar.ville, quartiers: new Map() });
    const quartiers = villes.get(bar.ville.cle).quartiers;
    const cle = bar.arrondissement ? bar.arrondissement.numero : 0;
    if (!quartiers.has(cle)) quartiers.set(cle, { arrondissement: bar.arrondissement, elements: [] });
    quartiers.get(cle).elements.push(element);
  }
  return [...villes.values()].sort((a, b) => a.ville.nom.localeCompare(b.ville.nom, 'fr'))
    .map(({ ville, quartiers }) => ({ ville, quartiers: [...quartiers.entries()].sort((a, b) => a[0] - b[0]).map(([, q]) => q) }));
};
// Des soirées dans l’ordre de leur coup d’envoi, un match après l’autre ; pour un même match, dans l’ordre annoncé : la
// ville, l’arrondissement, puis le nom du bar.
const parHeureEtLieu = (a, b) => a.match.debut - b.match.debut || a.match.slug.localeCompare(b.match.slug)
  || a.bar.ville.nom.localeCompare(b.bar.ville.nom, 'fr') || (a.bar.arrondissement?.numero ?? 0) - (b.bar.arrondissement?.numero ?? 0)
  || a.bar.nom.localeCompare(b.bar.nom, 'fr');

// afficheDuBar : le lien de la page d’un bar vers son affiche à imprimer (affiche.mjs), quand les affiches sont écrites ;
// afficheDeLaSemaine : de même, le lien de la semaine vers l’affiche de ses matchs ; feuilleDuPatron : l’adresse de la feuille à
// laisser au patron d’un bar, quand elle est écrite (feuilleDuPatronEcrite) : une ville sans bar y mène.
export const fabriquerLesPages = ({
  donnees, contenu, cadre, avecPresse = false, anciens = { matchs: [], bars: [] }, images = false, afficheDuBar = null, afficheDeLaSemaine = null, feuilleDuPatron = null,
  placesDe = () => null,
}) => {
  const { maintenant } = donnees;
  const { textes, marque, villes: guides } = contenu;
  const enCoursOuAVenir = (m) => m.debut + DUREE_MATCH_MS > maintenant;
  const pages = [];
  const commun = { cadre, marque, avecPresse };
  // Une page qui a son affiche (partage.mjs) : ce qu’elle dit (carte), et l’affiche en aperçu quand le rendu des images est
  // là (images). partage : un match, une ville ou un bar, avec le bloc « Partager » sur la page ; apercu : la semaine ou un
  // arrondissement, l’affiche seule. Un nom que les polices ne dessinent pas : l’image générale du site.
  const ajouter = (p) => {
    const { carte, image } = afficheDeLaPage(p.chemin, p.partage ?? p.apercu, { images, textes });
    pages.push({ ...p, carte, ...(image ? { imageDePartage: image } : {}), contenu: page({ ...commun, ...p, image }) });
  };
  const accueil = { nom: textes.fil.accueil, chemin: '/' };
  // Dans le fil d’une page, la semaine porte le mot du menu (« La semaine ») : au téléphone, le fil d’une page de match
  // tient sur la ligne du lien « English ». Sur sa propre page, la semaine garde son titre (« Les matchs de la semaine »).
  const laSemaine = { nom: textes.fil.semaine, chemin: '/matchs/' };
  const lesVilles = { nom: textes.fil.villes, chemin: '/regarder-le-match/' };
  // « Les places qui restent sont dans l’appli » : seulement quand l’appli est ouverte (sinon, aucune place promise).
  const places = marque.appli?.ouverte ? `  <p class="regarder-note">${e(textes.places)}</p>\n` : '';
  // Aucun bar publié sur Baromatch : les pages des matchs le disent en tête (enAttenteDesBars), leurs titres ne promettent
  // aucun bar, et aucune ligne ne répète « Pas encore de bar ».
  const sansAucunBar = donnees.bars.length === 0;
  // « Le match de ce soir » quand il n’y en a qu’un, comme le titre de sa page.
  const duJour = donnees.matchs.filter((m) => jourDeParis(m.debut) === jourDeParis(maintenant));
  const aVoirCeSoir = duJour.filter((m) => etatDuMatch(m, maintenant) !== 'joue');
  const lienCeSoir = !sansAucunBar ? textes.ceSoir.lien : textes.premiersBars[(aVoirCeSoir.length || duJour.length) === 1 ? 'ceSoirUn' : 'ceSoir'];

  // ---------- Quels matchs ont une page ----------
  const anciensParSlug = new Map(anciens.matchs.map((m) => [m.slug, m]));
  const avecPage = donnees.matchs.filter((m) => (enCoursOuAVenir(m) && m.debut <= maintenant + FENETRE_MS)
    || (anciensParSlug.has(m.slug) && m.debut + CONSERVATION_MS > maintenant));
  const slugsAvecPage = new Set(avecPage.map((m) => m.slug));
  // Les pages d’avant dont le match n’est plus dans les données : passées, ou plus au programme.
  const disparus = anciens.matchs.filter((m) => !slugsAvecPage.has(m.slug) && m.debut + CONSERVATION_MS > maintenant);
  for (const m of disparus) slugsAvecPage.add(m.slug);
  const aUnePage = (m) => slugsAvecPage.has(m.slug);
  // Les clubs qui ont leur agenda (agenda.mjs) : la page d’un match y mène.
  const clubsSuivis = new Set(clubsDeLigue1(donnees.matchs).map((c) => c.cle));
  const prochainsDe = (match) => donnees.matchs
    .filter((m) => m.slug !== match.slug && m.debut > Math.max(match.debut, maintenant - DUREE_MATCH_MS)
      && [m.domicile.cle, m.exterieur.cle].some((cle) => cle === match.domicile.cle || cle === match.exterieur.cle))
    .sort((a, b) => a.debut - b.debut);

  // Les pages des deux clubs (chacun qui en a une : clubs.mjs) et de la compétition d’un match (suivre.mjs) : « Les
  // matchs du PSG et où les voir » si la page du PSG montre un vrai bar, sinon « Les matchs du PSG ».
  const aVenir = donnees.matchs.filter(enCoursOuAVenir);
  const clubsAvecPage = clubsDesPages({ matchs: donnees.matchs, maintenant, suivre: contenu.suivre ?? TEXTES_SUIVRE, clubs: contenu.clubs, anciens: anciens.clubs ?? [] });
  // court : le nom que la page donne déjà au club (« Leeds United » sur l’affiche, jamais « Leeds United FC » dans le lien dessous).
  const laPageDuClub = (cle, court) => lienDuClub(clubsAvecPage.get(cle), undefined, { avecBars: clubAvecBars(cle, aVenir), ...(court ? { court } : {}) });
  const suivis = (match) => [laPageDuClub(match.domicile.cle, match.domicile.court), laPageDuClub(match.exterieur.cle, match.exterieur.court),
    lienDeLaCompetition(match.competition, undefined, { avecBars: competitionAvecBars(match.competition, aVenir) })]
    .filter(Boolean);

  // ---------- Les pages des matchs ----------
  // Où en est l’appli, sous le bouton : la ligne de l’accueil (appli.json), qui suit marque.json.
  const etatDeLAppli = texteSelonLEtat(TEXTES_DE_L_APPLI.phrases.find((p) => p.nom === 'l’accueil : l’état, sous l’action'), lireLEtatDeLAppli(marque), 'page').replace(/<\/p>$/, '');
  for (const match of [...avecPage, ...disparus]) {
    const chemin = cheminDuMatch(match);
    const nom = nomCourt(match);
    // Le fil : « Matchs / Ligue 1 / Lens – PSG » en tête de la feuille (la compétition quand elle a sa page) ; les données
    // structurées le disent depuis l’accueil, où mène le logo.
    const competition = TEXTES_SUIVRE.competitions[match.competition];
    const etapes = [{ nom: textes.fil.lesMatchs, chemin: '/matchs/' }, ...(competition ? [{ nom: match.competition, chemin: cheminDeLaCompetition(competition.cle) }] : []), { nom, chemin }];
    const vivant = donnees.matchs.includes(match);
    const passe = !enCoursOuAVenir(match);
    const soirees = vivant ? match.soirees.filter(() => !passe) : [];
    const indexable = vivant && !passe && soirees.length >= SEUILS.barsParMatch;
    const prochains = prochainsDe(match).filter((m) => enCoursOuAVenir(m));
    const memoire = { slug: match.slug, ids: match.ids, debut: new Date(match.debut).toISOString(), heureConfirmee: match.heureConfirmee, competition: match.competition, domicile: match.domicile, exterieur: match.exterieur };
    // « Ajouter à mon agenda » : un match à venir, ni reporté ni annulé ; son fichier s’écrit à côté de la page.
    const evenement = vivant && aSonFichier(match, maintenant);
    // Le titre dit « où regarder le match » seulement si la page montre au moins un vrai bar publié pour un match qui se
    // joue (ce que les fans cherchent) ; sans bar, reporté ou annulé, passé ou plus au programme, le match seul, et son
    // jour dans le titre de la page. Comme les pages des clubs et des compétitions (suivre.mjs, barsDe).
    const ouRegarder = !passe && vivant && !match.statut && soirees.length > 0;
    const promesse = ouRegarder ? ' : où regarder le match' : '';
    // L’action de la page, dans le premier écran (%attente% : la liste d’attente de la page, sinon celle de l’accueil).
    const avecLAttente = (corps) => corps.replace('%attente%', corps.includes('id="attente"') ? '#attente' : '/#attente');
    // Le corps (match.mjs) : la scène, puis la feuille. Ce que la page sait : les bars qui annoncent ce match, les prochains
    // matchs des deux clubs, les renvois, le fil.
    const groupes = grouperParLieu(soirees, (s) => s.bar);
    const deplace = !passe && !vivant ? donnees.matchs.find((m) => m.ids.some((id) => match.ids.includes(id)) && aUnePage(m)) : null;
    const corps = () => avecLAttente(corpsDuMatch(match, {
      donnees, textes, marque, maintenant, vivant, passe, soirees, groupes, prochains, deplace, aUnePage, clubsSuivis,
      fichier: evenement, promesse, compteDesBars: barsParVille(soirees), statutDuMatch: (m) => statutDuMatch(m, textes),
      liens: [...suivis(match), ['/ce-soir/', lienCeSoir], ...(guides.paris ? [[cheminDeLaVille({ cle: 'paris' }), remplir(textes.ville.titre, { ville: guides.paris.nom })]] : [])], fil: fil(etapes), etatDeLAppli,
    }));

    if (passe || !vivant) {
      // Le match est passé (ou n’est plus au programme) : la page le dit, sans score, et mène au match suivant.
      const titrePage = titre(`${nom} du ${dateCourte(match.debut)} : match passé — Baromatch`, `${nom} du ${dateCourte(match.debut)} : match passé`, `${nom} : match passé`);
      // Aucun bar publié sur Baromatch : la description ne parle pas des bars du prochain match.
      const desc = description(
        `${nom} (${match.competition}), ${quandCourt(match)}. ${passe ? textes.match.passe : textes.match.plusAnnonce} : le prochain match des deux clubs${sansAucunBar ? '' : ' et les bars qui le diffusent'}.`,
        `${nom}, ${quandCourt(match)}. ${passe ? textes.match.passe : textes.match.plusAnnonce} : les matchs à venir${sansAucunBar ? '' : ' et les bars qui les diffusent'}.`,
      );
      ajouter({
        type: 'match', cle: match.slug, date: memoire.debut, memoire, chemin, indexable: false, titre: titrePage, description: desc,
        jsonld: [pageWeb({ chemin, titre: titrePage, description: desc }), filDAriane([accueil, ...etapes])],
        piece: 'match', feuilles: [FEUILLE_DU_MATCH], corps: corps(),
      });
      continue;
    }

    const villesDuMatch = groupes.map((g) => g.ville.nom);
    // Le titre (et donc og:title et le texte envoyé sur WhatsApp) : « où regarder le match » seulement avec de vrais
    // bars (« PSG – OL, 25 octobre : où regarder le match ») ; sans, le match et son jour (« PSG – Barça, mardi 20
    // octobre »). Rien à changer à la main : le passage qui publie un bar pour ce match lui rend son « où ».
    // Les bars d’une seule ville (Paris, le plus souvent) : le titre reprend ce que les fans tapent, « regarder PSG – OL dans
    // un bar à Paris » ; sur deux villes ou plus, la forme avec la date, qui n’en nomme aucune.
    const uneVille = villesDuMatch.length === 1 ? villesDuMatch[0] : null;
    const titrePage = ouRegarder
      ? titre(...(uneVille ? [`Regarder ${nom} dans un bar à ${uneVille} — Baromatch`, `Regarder ${nom} dans un bar à ${uneVille}`] : []),
        `${nom}, ${dateCourte(match.debut)} : où regarder le match — Baromatch`, `${nom}, ${dateCourte(match.debut)} : où regarder le match`,
        `${nom} : où regarder le match — Baromatch`, `${nom} : où regarder le match`)
      : titre(`${nom}, ${jourEnLettres(match.debut)} — Baromatch`, `${nom}, ${dateCourte(match.debut)} — Baromatch`, `${nom}, ${jourEnLettres(match.debut)}`, nom);
    // Un seul bar : son nom et son quartier (« 1 bar le diffuse : les adresses » n’allait pas) ; à partir de deux, leur nombre.
    const bar = soirees.length === 1 ? soirees[0].bar : null;
    const desc = match.statut
      // Reporté ou annulé, avec ou sans bar : ce qui lui arrive ; ni « encore », ni « un bar le diffuse ».
      ? description(
        `${nom} (${match.competition}), ${quandCourt(match)} : ${textes.match[match.statut].toLowerCase()}. Les prochains matchs des deux clubs, à l’heure de Paris.`,
        `${nom}, ${quandCourt(match)} : ${textes.match[match.statut].toLowerCase()}. Les prochains matchs des deux clubs.`,
      )
      : bar
        ? description(
          `${nom} (${match.competition}), ${quandCourt(match)}. ${bar.nom} le diffuse, à ${bar.quartier} : l’adresse et l’heure.`,
          `${nom}, ${quandCourt(match)}. ${bar.nom} le diffuse, à ${bar.quartier} : l’adresse et l’heure.`,
          `${nom}, ${quandCourt(match)}. 1 bar le diffuse sur Baromatch, à ${bar.quartier} : l’adresse et l’heure.`,
        )
        : soirees.length ? description(
          `${nom} (${match.competition}), ${quandCourt(match)}. ${accorder(soirees.length, 'bar')} le diffusent sur Baromatch, à ${enumerer(villesDuMatch)} : les adresses et l’heure.`,
          `${nom}, ${quandCourt(match)}. ${accorder(soirees.length, 'bar')} le diffusent sur Baromatch : les adresses et l’heure.`,
        )
        // Sans bar : d’abord ce que la page donne (le jour, l’heure, l’agenda, les prochains matchs), puis qu’aucun bar ne
        // l’annonce encore (21 décembre 2026 : l’aperçu d’un lien partagé commençait par le manque).
        : description(
          `${nom} (${match.competition}), ${quandCourt(match)}${evenement ? ' : ajoute-le à ton agenda,' : ' :'} et les prochains matchs des deux clubs. Pas encore de bar sur Baromatch.`,
          `${nom}, ${quandCourt(match)}${evenement ? ' : ajoute-le à ton agenda,' : ' :'} et les prochains matchs des deux clubs. Pas encore de bar sur Baromatch.`,
          `${nom}, ${quandCourt(match)}${evenement ? ' : ajoute-le à ton agenda' : ''}. Pas encore de bar sur Baromatch.`,
        );
    // Le SportsEvent du match : seulement avec un stade connu (jsonld.mjs, evenementDuMatch) ; aujourd’hui, jamais.
    const sportif = evenementDuMatch(match);
    ajouter({
      // Reporté ou annulé : la page reste lisible (pas de noindex forcé si des bars l’annonçaient), hors du plan du site.
      type: 'match', cle: match.slug, date: memoire.debut, memoire, chemin, indexable, horsPlan: Boolean(match.statut), titre: titrePage, description: desc,
      barsNommes: soirees.map((s) => s.bar.id), evenement: evenement ? match : null, piece: 'match', feuilles: [FEUILLE_DU_MATCH],
      partage: { sorte: 'match', match, soirees, maintenant, message: match.statut || match.debut <= maintenant ? '' : remplir(textes.match.messageDuPartage, { match: nom, quand: `${jourEnLettres(match.debut)}${match.heureConfirmee ? ` à ${heureDeParis(match.debut)}` : ''}` }) },
      // De quoi parle la page : les deux clubs, par leur nom entier (le match lui-même n’est écrit qu’avec un lieu, jsonld.mjs).
      jsonld: [pageWeb({ chemin, titre: titrePage, description: desc, about: [match.domicile, match.exterieur].map((c) => ({ '@type': 'SportsTeam', name: c.nom, sport: 'Football' })), ...(sportif ? { mainEntity: { '@id': adresseDuMatch(match) } } : {}) }), filDAriane([accueil, ...etapes]), ...(sportif ? [sportif] : []), ...soirees.map((s) => evenementDeLaSoiree(s, contenu, { matchDansLaPage: Boolean(sportif) }))],
      corps: corps(),
    });
  }

  // ---------- La semaine ----------
  // La scène : sept piles de sous-bocks (semaine.mjs). La feuille : chaque jour qui a un match, son chiffre en très grand puis
  // ses matchs, l’heure d’abord ; la liste d’attente ; la semaine d’après, en plis ; les clubs, l’affiche à imprimer, les villes.
  {
    const chemin = '/matchs/';
    const t = textes.semaine;
    const aujourdhui = jourDeParis(maintenant);
    // Les sept jours de Paris à partir d’aujourd’hui, comptés sur les dates (un jour de changement d’heure dure 23 ou
    // 25 heures : ajouter 24 heures à un instant sauterait ou répéterait un jour).
    const midi = Date.parse(`${aujourdhui}T12:00:00Z`);
    const jours = Array.from({ length: SEMAINE_JOURS }, (_, i) => new Date(midi + i * JOUR_MS).toISOString().slice(0, 10));
    const semaine = avecLesToursAttendus(parJour(donnees.matchs.filter(enCoursOuAVenir), jours), donnees.matchs, maintenant);
    const dansLaSemaine = semaine.flatMap((j) => j.matchs);
    // Un match reporté ou annulé ne se joue pas : il a sa ligne, il ne compte pas (ni dans les piles).
    const quiSeJouent = dansLaSemaine.filter((m) => !m.statut);
    const reponse = enUnePhrase({ matchs: quiSeJouent, tous: donnees.matchs, jours: [jours[0], jours.at(-1)], maintenant, textes: t.reponse });
    const indexable = programmeIndexable(donnees);
    // Chaque liste est sous le titre de son jour : la ligne ne donne que l’heure. Un match reporté ou annulé dit son statut à la
    // place de ses bars ; la ligne entière mène à la page du match, qui a ses bars : ici, leur compte seulement.
    // Un match commencé le dit, comme sur « Ce soir ».
    const ligne = (m) => {
      const rang = rangDuMatch(m, { avecPage: aUnePage(m), sousUnJour: true, suite: statutDuMatch(m, textes) || (sansAucunBar ? ''
        : m.soirees.length ? ` <b class="rang__bars">${e(compteDesBars(m.soirees))}</b>` : ` · <span class="regarder-compte">${e(t.pasDeBar)}</span>`) });
      const etat = etatDuMatch(m, maintenant);
      const mots = textes.ceSoir.scene;
      return etat ? depuisSonDebut(rang, etat === 'joue' ? mots.joueA : jourDeParis(m.debut) === aujourdhui ? mots.commence : mots.commenceHier) : rang;
    };
    const [ceSoir, ...suivants] = semaine;
    // Le premier bloc : « Aujourd’hui, vendredi 23 octobre » avant 17 h, « Ce soir, … » ensuite ; quand tous les matchs
    // du jour ont commencé depuis plus de trois heures, « Fini pour ce soir », et la suite commence au lendemain.
    const fini = ceSoir.matchs.length === 0 && donnees.matchs.some((m) => jourDeParis(m.debut) === aujourdhui && !m.statut);
    const moment = heureDuJour(maintenant) >= 17 ? 'soir' : 'jour';
    const rienDuJour = fini ? t.finiSuite : ceSoir.attendu ? t.arrivent : moment === 'soir' ? t.rienCeSoir : t.rienAujourdhui;
    const autres = suivants.filter((j) => j.matchs.length);
    // Les matchs qui ont déjà leur page, après ces sept jours (la fenêtre des pages est de 14 jours) : la semaine d’après,
    // une ligne chacun, pour qu’aucune page de match ne reste sans lien depuis la semaine.
    const ensuite = parJour(donnees.matchs.filter((m) => enCoursOuAVenir(m) && aUnePage(m) && jourDeParis(m.debut) > jours.at(-1)));
    const etapes = [accueil, { nom: textes.fil.matchs, chemin }];
    // « et où les voir », dans le titre et le h1, seulement quand un vrai bar diffuse un match de ces sept jours.
    const ouLesVoir = dansLaSemaine.some((m) => !m.statut && m.soirees.length > 0);
    // Le titre et la description, tels que Google les garde des jours après les avoir lus : ni date, ni heure, ni nombre de matchs (la page
    // les dit, l’affiche d’un lien envoyé aussi).
    const [titrePage, desc] = ouLesVoir ? [t.titrePage, t.descriptionAuBar] : [t.titreSansBar, t.description];
    const ancre = (jour) => (jour === aujourdhui ? 'titre-ce-soir' : `jour-${jour}`);
    // Un jour : son titre, l’affiche de son premier match si c’est un grand jour, puis ses lignes.
    const jourDuProgramme = ({ jour, matchs }, { classe = '', titre: sonTitre = titreDuJour(jour, { id: ancre(jour) }), suite = '' } = {}) => {
      const premier = premierDuGrandJour(matchs);
      return `<section class="date regarder-section${classe}${premier ? ' date--affiche' : ''}" aria-labelledby="${ancre(jour)}">
${sonTitre}
${premier ? `${afficheDuJour(premier, { jours: jours.indexOf(jour), adresse: aUnePage(premier) ? cheminDuMatch(premier) : '' })}\n` : ''}${matchs.length ? lignesDuJour(matchs, ligne) : ''}${suite}
</section>`;
    };
    // Les jours de la semaine, dans l’ordre : un jour sans match se dit en une ligne, avec ses voisins.
    const lesJours = () => {
      const suite = [];
      for (const j of suivants) {
        if (j.matchs.length) suite.push(jourDuProgramme(j));
        else if (Array.isArray(suite.at(-1)) && suite.at(-1)[0].attendu === j.attendu) suite.at(-1).push(j);
        else suite.push([j]);
      }
      return suite.map((x) => (Array.isArray(x) ? joursSansMatch(x.map((j) => j.jour), t.piles, { attendus: x[0].attendu }) : x)).join('\n');
    };
    const aujourdhuiSurLaFeuille = jourDuProgramme(ceSoir, {
      classe: ` regarder-ce-soir${ceSoir.matchs.length ? '' : ' date--vide'}`,
      titre: fini ? `<h2 class="date__h date__h--mots" id="titre-ce-soir">${e(t.fini)}</h2>` : titreDuJour(aujourdhui, { id: 'titre-ce-soir', avant: t.avantLeJour[moment] }),
      suite: `${ceSoir.matchs.length ? '' : `<p><span${SANS_EXTRAIT}>${e(rienDuJour)}</span></p>`}${ceSoir.matchs.length || !sansAucunBar ? `
<p class="regarder-suite"><a href="/ce-soir/">${e(lienCeSoir)}</a></p>` : ''}`,
    });
    const corps = `${scene({
      classe: 'semaine',
      dedans: `${titreEnLignes(ouLesVoir ? ['Les matchs', 'de la semaine', 'et où les voir'] : ['Les matchs', 'de la semaine'])}${reponse ? `
<p class="semaine__reponse page"${SANS_EXTRAIT}>${reponse}</p>` : ''}
${PLANCHE_DES_TOURS}
${piles(semaine, { adresseDe: (jour) => `#${ancre(jour)}`, auJour: t.auJour[moment], textes: t.piles, titre: t.piles.titre, classe: 'page' })}
${motsDeLaScene({ phrase: textes.match.quoi, bouton: marque.appli?.ouverte ? '' : textes.match.prevenir, apres: versWhatsApp({ titre: ouLesVoir ? t.titre : textes.premiersBars.semaine, chemin }) })}`,
    })}
${feuille({
      fil: fil(etapes),
      pages: [`${reponse && !quiSeJouent.length ? '' : `<p class="semaine__compte">${e(remplir(t.tete, { matchs: capitale(quiSeJouent.length ? accorder(quiSeJouent.length, 'match', 'matchs') : 'aucun match annoncé') }))}</p>
`}${aujourdhuiSurLaFeuille}
${autres.length || suivants.some((j) => j.attendu) ? lesJours() : `<p class="chap__intro">${e(t.rienCetteSemaine)}</p>`}
${enChapitre(sansAucunBar ? enAttenteDesBars(marque, textes, { guide: true, bars: donnees.bars }) : appelSurPlace(marque, textes, { bars: donnees.bars, niveau: 2 }))}
${ensuite.length ? `${chapitre({ id: 'titre-ensuite', titre: t.ensuite, corps: `<div class="chap__corps">\n${plis(ensuite, ligne)}\n</div>`, classe: 'chap--large' })}\n` : ''}${parClubEtCompetition({ clubs: contenu.clubs, aVenir: donnees.matchs.filter(enCoursOuAVenir) })}
${enPli(commentCaMarche(textes, marque))}
<p class="regarder-suite"><a href="${CHEMIN_POUR_TON_SITE}">${e(TEXTES_DU_WEEK_END.page.lien)}</a></p>
<p class="regarder-retour"><a href="/regarder-le-match/">${e(t.toutesLesVilles)}</a></p>`],
    })}${afficheDeLaSemaine ? `\n${nappeDeLAffiche({ donnees, textes: t.affiche })}` : ''}`;
    ajouter({
      type: 'semaine', cle: 'semaine', date: null, chemin, indexable, titre: titrePage, description: desc, piece: 'semaine', feuilles: [FEUILLE_DES_PILES, FEUILLE_DE_LA_SEMAINE],
      apercu: { sorte: 'semaine', dates: datesEnLettres(jours[0], jours.at(-1), TEXTES_DU_PARTAGE.semaine.dates), matchs: dansLaSemaine, maintenant },
      // La liste de ses matchs, dans l’ordre de la page, chacun vers la sienne quand il en a une (comme un club, une compétition).
      jsonld: [pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc }), filDAriane(etapes), ...(dansLaSemaine.length ? [{
        '@type': 'ItemList', name: textes.premiersBars.semaine, numberOfItems: dansLaSemaine.length,
        itemListElement: dansLaSemaine.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: `${m.domicile.court} – ${m.exterieur.court}`, ...(aUnePage(m) ? { url: adresseDe(cheminDuMatch(m)) } : {}) })),
      }] : [])],
      corps: corps.replace('%attente%', corps.includes('id="attente"') ? '#attente' : '/#attente'),
    });
  }

  // ---------- Les villes ----------
  const villes = new Map();
  for (const [cle, guide] of Object.entries(guides)) if (!cle.startsWith('_')) villes.set(cle, { cle, nom: guide.nom, guide });
  for (const bar of [...donnees.bars].sort((a, b) => a.ville.nom.localeCompare(b.ville.nom, 'fr'))) {
    if (!villes.has(bar.ville.cle)) villes.set(bar.ville.cle, { cle: bar.ville.cle, nom: bar.ville.nom, guide: null });
  }
  const avertissements = [];
  // La liste d’attente d’une ville (attente.mjs) : les villes où Baromatch a déjà un bar.
  const clesAvecBars = new Set(donnees.bars.map((b) => b.ville.cle));
  for (const ville of villes.values()) {
    ville.bars = donnees.bars.filter((b) => b.ville.cle === ville.cle).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    ville.soirees = ville.bars.flatMap((b) => b.soirees).filter((s) => enCoursOuAVenir(s.match)).sort(parHeureEtLieu);
    ville.indexable = ville.bars.length >= (ville.guide ? SEUILS.barsParVilleAvecGuide : SEUILS.barsParVilleSansGuide);
    ville.quartiers = [...new Set(ville.bars.map((b) => b.quartier))];
    if (!ville.guide) avertissements.push(`Ville sans guide : ${ville.nom} (${accorder(ville.bars.length, 'bar')}). Son guide s’écrit dans generateur/contenu/villes.json.`);
  }

  for (const ville of villes.values()) {
    const chemin = cheminDeLaVille(ville);
    const etapes = [accueil, lesVilles, { nom: ville.nom, chemin }];
    const nomVille = ville.nom;
    // « Bars foot à … » seulement quand la ville en a sur Baromatch ; sans, la question de la page, son h1.
    const titrePage = ville.bars.length
      ? titre(`Bars foot à ${nomVille} : où regarder le match — Baromatch`, `Bars foot à ${nomVille} : où regarder le match`, `Où regarder le match à ${nomVille}`)
      : titre(`${remplir(textes.ville.titre, { ville: nomVille })} — Baromatch`, remplir(textes.ville.titre, { ville: nomVille }));
    const quartiers = ville.quartiers.filter((q) => q !== nomVille);
    ville.resume = ville.bars.length
      ? `${accorder(ville.bars.length, 'bar')} de ${nomVille} ${ville.bars.length > 1 ? 'diffusent' : 'diffuse'} le match sur Baromatch${quartiers.length ? ` (${enumerer(quartiers)})` : ''}.`
      : '';
    const adresses = ville.bars.length > 1 ? 'les adresses' : 'l’adresse';
    const desc = ville.bars.length
      ? description(
        `${ville.resume} ${ville.guide ? `Les prochaines soirées, ${adresses} et le guide des soirs de match.` : `Les prochaines soirées et ${adresses}.`}`,
        `${accorder(ville.bars.length, 'bar')} de ${nomVille} ${ville.bars.length > 1 ? 'diffusent' : 'diffuse'} le match sur Baromatch : les prochaines soirées et ${adresses}.`,
      )
      : description(ville.guide.accroche, `Où regarder le match à ${nomVille} : le guide des soirs de match, et les bars de la ville dès qu’ils sont sur Baromatch.`);
    // La FAQ commence par une question vraie, faite des données : Baromatch est-il dans cette ville, et l’appli.
    const estIci = {
      question: remplir(textes.ville.estIci, { ville: nomVille }),
      reponse: `${ville.bars.length ? remplir(ville.bars.length > 1 ? textes.ville.estIciOuiPluriel : textes.ville.estIciOui, { bars: accorder(ville.bars.length, 'bar'), ville: nomVille }) : remplir(textes.ville.estIciNon, { ville: nomVille })} ${marque.appli?.ouverte ? textes.ville.appliOuverte : textes.ville.appliFermee}`,
    };
    const faq = [estIci, ...(ville.guide?.faq ?? [])];
    const principal = faq.length
      ? pageWeb({ type: 'FAQPage', chemin, titre: titrePage, description: desc, mainEntity: questions(faq) })
      : pageWeb({ chemin, titre: titrePage, description: desc });
    const corps = corpsDeLaVille(ville, {
      titre: remplir(textes.ville.titre, { ville: nomVille }), textes, marque, clubs: contenu.clubs, clesAvecBars, faq, fil: fil(etapes), quandCourt,
      groupes: grouperParLieu(ville.bars, (b) => b), aVenir, maintenant, aUnePage, clubsAvecPage, lienCeSoir, feuilleDuPatron,
      // Ses clubs, chacun vers sa page : « Les matchs du PSG ».
      pagesDesClubs: (ville.guide?.clubs ?? []).map((cle) => laPageDuClub(cle)).filter(Boolean),
      // Ses arrondissements, chacun vers sa page (Paris : quartiers.mjs ; rien pour une autre ville).
      arrondissements: sectionDesArrondissements({ donnees, ville }) ?? '', ...arrondissementsDe({ donnees, ville }),
    });
    ajouter({
      type: 'ville', cle: ville.cle, date: null, chemin, indexable: ville.indexable, titre: titrePage, description: desc,
      barsNommes: ville.bars.map((b) => b.id),
      partage: { sorte: 'ville', ville },
      memoire: { nom: ville.nom },
      jsonld: [principal, filDAriane(etapes), ...(ville.bars.length ? [listeDesBars(remplir(textes.ville.titreBars, { ville: nomVille }), ville.bars)] : [])],
      piece: ville.cle === 'paris' ? 'paris' : 'ville', feuilles: ville.cle === 'paris' ? FEUILLES_DE_PARIS : FEUILLES_D_UNE_AUTRE_VILLE, corps,
    });
  }

  // ---------- Les arrondissements ----------
  // Une page par arrondissement des villes qui ont les leurs (quartiers.mjs : Paris), après la page de leur ville.
  for (const ville of villes.values()) {
    for (const p of pagesDesArrondissements({ donnees, contenu, ville, debut: [accueil, lesVilles], aUnePage, clubsAvecPage, lienCeSoir })) ajouter(p);
  }

  // ---------- L’index des villes ----------
  {
    const chemin = '/regarder-le-match/';
    const etapes = [accueil, { nom: textes.fil.villes, chemin }];
    const liste = [...villes.values()];
    const indexable = liste.some((v) => v.indexable);
    const titrePage = `${textes.villes.titre} — Baromatch`;
    const noms = liste.map((v) => v.nom);
    const desc = description(
      `${enumerer(noms)} : les bars qui diffusent le match sur Baromatch, ville par ville, et le guide des soirs de match.`,
      `${enumerer(noms.slice(0, 4))} et d’autres villes : les bars qui diffusent le match sur Baromatch, ville par ville.`,
    );
    ajouter({
      type: 'villes', cle: 'villes', date: null, chemin, indexable, titre: titrePage, description: desc,
      jsonld: [pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc }), filDAriane(etapes)],
      piece: 'villes', feuilles: FEUILLES_D_UNE_AUTRE_VILLE,
      corps: corpsDesVilles(liste, { textes, marque, clubs: contenu.clubs, titre: textes.villes.titre, fil: fil(etapes), clesAvecBars, aVenir, maintenant, lienCeSoir }),
    });
  }

  // ---------- Les bars ----------
  // Un bar qui sort (retiré de la liste des bars publiés, exclu, ou disparu des données) : sa page reste 30 jours, en
  // noindex, sans son nom, son adresse ni sa position (« Ce bar n’est plus sur Baromatch. », vers sa ville), puis
  // disparaît. L’état ne garde de lui que son identifiant, sa ville et la date de sa sortie.
  const reels = new Set(donnees.bars.map((b) => b.slug));
  const anciensBars = new Map(anciens.bars.map((b) => [b.slug, b]));
  const partis = anciens.bars.filter((b) => !reels.has(b.slug) && b.ville?.cle
    && Date.parse(b.disparu ?? new Date(maintenant).toISOString()) + CONSERVATION_MS > maintenant);
  for (const bar of donnees.bars) {
    const chemin = cheminDuBar(bar);
    const etapes = [accueil, lesVilles, { nom: bar.ville.nom, chemin: cheminDeLaVille(bar.ville) }, { nom: bar.nom, chemin }];
    const soirees = bar.soirees.filter((s) => enCoursOuAVenir(s.match));
    const prochaine = soirees[0];
    // Sa dernière soirée annoncée (ou, sans aucune, le jour où il est arrivé) : 60 jours sans soirée, et sa page sort
    // de l’index.
    const reperes = [...bar.soirees.map((s) => s.match.debut), Date.parse(anciensBars.get(bar.slug)?.derniereSoiree ?? '')].filter(Number.isFinite);
    const derniereSoiree = reperes.length ? Math.max(...reperes) : maintenant;
    const indexable = derniereSoiree + SEUILS.joursSansSoireePourUnBar * JOUR_MS > maintenant;
    const titrePage = titre(`${bar.nom}, ${bar.quartier} : les matchs diffusés — Baromatch`, `${bar.nom}, ${bar.quartier} — Baromatch`, `${bar.nom} : les matchs diffusés`, `${bar.nom} — Baromatch`, bar.nom.slice(0, 60));
    const desc = prochaine
      ? description(
        `${bar.nom}, ${bar.adresse}. ${accorder(soirees.length, 'soirée de match annoncée', 'soirées de match annoncées')} sur Baromatch, la prochaine : ${nomCourt(prochaine.match)}, ${quandCourt(prochaine.match)}.`,
        `${bar.nom}, ${bar.quartier}. ${accorder(soirees.length, 'soirée de match annoncée', 'soirées de match annoncées')} sur Baromatch, la prochaine : ${nomCourt(prochaine.match)}.`,
        `${bar.nom.slice(0, 80)}, ${bar.quartier} : les soirées de match annoncées sur Baromatch, avec l’heure de Paris.`,
      )
      : description(
        `${bar.nom}, ${bar.adresse} : un bar qui diffuse le match, sur Baromatch. ${textes.bar.sansSoiree}`,
        `${bar.nom.slice(0, 80)}, ${bar.quartier} : un bar qui diffuse le match, sur Baromatch. ${textes.bar.sansSoiree}`,
      );
    const { apercu } = lignesDuBadge({ bar, soiree: prochaine ?? null, maintenant, marque, textes });
    ajouter({
      type: 'bar', cle: bar.slug, date: null, chemin, indexable, titre: titrePage, description: desc, bar, soirees, barsNommes: [bar.id],
      partage: { sorte: 'bar', bar, prochaine: soirees.find((s) => !s.match.statut) ?? null },
      memoire: { id: bar.id, ville: bar.ville, derniereSoiree: new Date(derniereSoiree).toISOString() },
      jsonld: [
        pageWeb({ chemin, titre: titrePage, description: desc, about: { '@id': `${adresseDe(chemin)}#bar` } }),
        barOuPub(bar),
        filDAriane(etapes),
        ...soirees.map((s) => evenementDeLaSoiree(s, contenu)),
      ],
      piece: 'bar', feuilles: [FEUILLE_DU_BAR],
      // places.js : seulement quand une soirée dit un nombre de places.
      scripts: soirees.some((s) => placesDe(s)?.jusqua) ? [SCRIPT_DES_PLACES] : [],
      corps: corpsDuBar(bar, {
        soirees, textes, marque, fil: fil(etapes), aUnePage, placesDe, lienArrondissement: lienVersLArrondissement(bar),
        patron: codeDuBadge(bar, textes, apercu, afficheDuBar ? afficheDuBar(bar) : ''),
      }),
    });
  }
  for (const bar of partis) {
    const chemin = `/bar/${bar.slug}/`;
    const ville = { cle: bar.ville.cle, nom: bar.ville.nom };
    const etapes = [accueil, lesVilles, { nom: ville.nom, chemin: cheminDeLaVille(ville) }, { nom: textes.bar.partiFil, chemin }];
    const titrePage = textes.bar.parti.replace(/\.$/, '');
    const desc = description(`${textes.bar.parti} ${remplir(textes.bar.partiSuite, { ville: ville.nom })}`, `${textes.bar.parti} Les bars qui diffusent le match sont sur la page de leur ville, sur Baromatch.`);
    ajouter({
      type: 'bar', cle: bar.slug, date: null, chemin, indexable: false, titre: titrePage, description: desc, parti: true, bar: null,
      memoire: { id: bar.id, ville, disparu: bar.disparu ?? new Date(maintenant).toISOString() },
      jsonld: [pageWeb({ chemin, titre: titrePage, description: desc }), filDAriane(etapes)],
      piece: 'bar', feuilles: [FEUILLE_DU_BAR],
      corps: corpsDuBarParti(ville, { textes, fil: fil(etapes) }),
    });
  }

  return { pages, avertissements };
};

// « Tu tiens ce bar ? » : un seul bloc pour le patron, avec son affiche à imprimer (affiche : le lien, quand les
// affiches sont écrites) et le code à coller pour son badge : une image qui pointe vers sa page, sans aucun paramètre
// de suivi ; le texte de remplacement et le lien portent le nom du bar. L’aperçu, sur la page, dit ce que le badge
// affiche aujourd’hui.
export const codeDuBadge = (bar, textes, apercu, affiche = '') => {
  const adresse = adresseDe(cheminDuBar(bar));
  const nom = `${bar.nom} sur Baromatch`;
  const code = `<a href="${adresse}" title="${e(nom)}"><img src="${adresse}badge.svg" width="360" height="72" alt="${e(nom)}"></a>`;
  return `<section class="chap regarder-section regarder-patron" aria-labelledby="titre-patron">
  <h2 id="titre-patron">${e(textes.bar.patron)}</h2>
${affiche ? `  ${affiche}
` : ''}  <details class="regarder-badge">
    <summary>${e(textes.bar.badgeTitre)}</summary>
    <p>${e(textes.bar.badgeTexte)}</p>
    <img class="regarder-badge__image" src="${cheminDuBar(bar)}badge.svg" width="360" height="72" alt="${e(apercu)}">
    <label class="regarder-badge__etiquette" for="code-badge">${e(textes.bar.badgeCode)}</label>
    <textarea class="regarder-badge__code" id="code-badge" readonly rows="4">${e(code)}</textarea>
  </details>
</section>`;
};

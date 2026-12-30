// Les pages « Où regarder les matchs de … » : une par club (/matchs/club/<club>/) et une par compétition
// (/matchs/competition/<compétition>/), en français. Les compétitions sont celles de contenu/suivre.json ; les clubs,
// chaque club de ces compétitions (clubs.mjs dit lesquels, leur nom et leur « de ») : ceux de la liste de suivre.json
// (les clubs les plus suivis en France) et tous les autres. Chacune est faite des vraies données du passage : les
// matchs à venir (la compétition, le jour et l’heure de Paris, vers leur page quand ils en ont une), les vrais bars
// publiés qui en diffusent un (le nom vers sa page, sa prochaine soirée), et ce que le
// site sait faire pour ce club (son agenda, la page de sa ville, le guide). Aucune chaîne : les données n’en donnent
// pas, la page le dit. Aucune offre de bar, aucun score.
// L’index : une page avec au moins 2 matchs à venir au programme (ni reportés ni annulés, dansLIndex) est
// indexable, même sans vrai bar, pour une compétition et pour un club de la liste, comme l’affiche de la semaine : elle
// répond à une vraie question (quand joue ce club, à quelle heure, et où le voir) avec des données vraies, et elle le
// dit quand aucun bar ne diffuse encore ses matchs. Un autre club n’y entre que si un vrai bar reçoit ses supporters (clubs.mjs).
// Son titre dit « où » seulement si elle montre au moins un vrai bar publié (« Où regarder les matchs du PSG à Paris »
// avec un bar de Paris, « … dans un bar » avec des bars d’ailleurs seulement) ; sans bar, « quand » (« Matchs du PSG :
// quand les regarder »). Les liens vers elle suivent la même règle (« Les matchs du PSG et où les voir », ou « Les
// matchs du PSG »). Rien à changer à la main : le passage qui publie un bar pour un de ses matchs lui rend son « où ».
// En dessous de 2 matchs, la page reste à son adresse (aucun lien ne meurt), en noindex, et le dit. Une page déjà ouverte à Google ne se ferme pas
// pour un creux du programme (dansLIndex).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DESCRIPTION_MAX, DESCRIPTION_MIN, TITRE_MAX } from './bornes.mjs';
import { adresseACopier, CHEMIN_AGENDA, cheminDuCalendrier, clubsDeLigue1, TEXTES as TEXTES_AGENDA, webcalDe } from './agenda.mjs';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { conseilsAuComptoir } from './au-comptoir.mjs';
import { CHEMINS_DU_COIN } from './coin.mjs';
import { morceauxDUneCompetition, nAQueLesFrancais } from './competition.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { cartonDeLaCompetition, etalDeLaCompetition, lumiereDuClub, lumiereDuMatch, pileDuClub } from './disque.mjs';
import { DUREE_MATCH_MS, JOUR_MS } from './donnees.mjs';
import { tableauPossible } from './tableau.mjs';
import { appelSurPlace, fil, FOND_DES_PAGES, leMetro, leursSupporters, ligneDeListe, page, quand, statutDuMatch } from './gabarits.mjs';
import { insigne, TAILLES } from './insigne.mjs';
import { clubsDesPages, deDuNom, memoireDuClub } from './clubs.mjs';
import { heureDeParis, jourDeParis, jourEnLettres } from './heure.mjs';
import { horaires, horairesEnTexte, lesPlusSuivis } from './journee.mjs';
import { adresseDe, cheminDeLaVille, cheminDuBar, cheminDuMatch, debutDe, filDAriane, listeDesBars, pageWeb } from './jsonld.mjs';
import { lesMoisDuClub, ancreDuMatch } from './mois.mjs';
import { lireLEtatDeLAppli, texteSelonLEtat, TEXTES_DE_L_APPLI } from './appli.mjs';
import { afficheDeLaPage, TEXTES as TEXTES_DU_PARTAGE } from './partage.mjs';
import { nomAvecArticle, questionDuSoir, sujetDe } from './question-du-soir.mjs';
import { CHAMPIONNATS, chapitre, etatDuMatch, FEUILLE_COMMUNE, feuille, jourEnBloc, pageDeLaFeuille, rangs, resteSurCarton, SANS_EXTRAIT, scene, sommaire, surLesDeuxPages } from './scene.mjs';
import { accorder, auBoutDeLaLigne, avecSonChiffre, capitale, echapper as e, enumerer, insecables } from './texte.mjs';
import { lignesDuNom, titreJustifie } from './titre.mjs';

export const TEXTES_SUIVRE = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'suivre.json'), 'utf8'));
export const cheminDuClub = (cle) => `/matchs/club/${cle}/`;
export const cheminDeLaCompetition = (cle) => `/matchs/competition/${cle}/`;
// Le guide écrit à la main : comment trouver un bar qui diffuse le match.
export const CHEMIN_DU_GUIDE = '/trouver-un-bar-qui-diffuse-le-match.html';
// En dessous, une page mince : noindex, tant qu’elle n’a pas été ouverte à Google.
const MATCHS_POUR_L_INDEX = 2;
// Ouverte, elle ne se ferme pas pour un creux (la trêve, une journée que la liste n’a pas encore) : une page fermée quelques jours sort de Google,
// et n’y revient que des semaines après. Elle reste ouverte avec un seul match à venir, et CREUX_MS après son dernier match, et elle dit que les
// prochains ne sont pas encore annoncés. dejaOuverte : au passage précédent (etat.mjs, anciensDe).
const CREUX_MS = 45 * JOUR_MS;
export const dansLIndex = ({ joues, dejaOuverte = false, dernierMatch, maintenant }) => joues.length >= MATCHS_POUR_L_INDEX
  || (dejaOuverte && (joues.length > 0 || dernierMatch + CREUX_MS > maintenant));
// Les feuilles de style d’un club et d’une compétition, après carton.css : ce qu’ils ont en commun, puis ce que chacun a en propre.
// suivre.css, la feuille commune : ce qu’un club, une compétition et l’agenda ont en commun (suivre.mjs, titre.mjs), après carton.css ; ce que
// chacun a en propre est dans club.css, competition.css et agenda.css. Dit ici, pas dans la feuille : la page d’un club est près de sa limite de
// poids (tests/bar-chez-ses-voisines.spec.mjs). Ses deux règles « .scene__fait:has(> .prochain__question) » tiennent « Un match de Ligue Conférence
// ce soir ? Rien au programme. … » : jamais un mot seul sur la dernière ligne.
const FEUILLES_D_UN_CLUB = [FEUILLE_COMMUNE, '/club.css'];
// Sans aucun match à venir, une compétition montre celui qui se joue, ou son grand sous-bock (disque.mjs, cartonDeLaCompetition), avec les mots
// d’un club : sa feuille vient avec. enMots : la page a son programme en mots.
export const feuillesDUneCompetition = (enMots) => [...(enMots ? [FEUILLE_COMMUNE] : FEUILLES_D_UN_CLUB), '/competition.css'];
// L’état de l’appli, tel que l’accueil le dit sous son bouton (appli.json).
const ETAT_DE_L_APPLI = TEXTES_DE_L_APPLI.phrases.find((p) => p.nom === 'l’accueil : l’état, sous l’action');
// Ce qui tient sur une ligne d’un petit téléphone, dans la police du site comme dans celle de secours (suivre.css, .prochain__question et
// .prochain__ou).
const SIGNES_PAR_LIGNE = 46;
const tient = (...mots) => mots.join(' ').length <= SIGNES_PAR_LIGNE;
// Sous le prochain match d’un club, ceux d’après, en mots.
const ENSUITE = 3;
// Au même moment qu’un match : ce qui a commencé depuis moins d’une heure trois quarts, ou commence dans la demi-heure. C’est ce qu’un bar a sur ses
// écrans quand son tour vient.
const PRESQUE_FINI_MS = 105 * 60_000;
const UNE_DEMI_HEURE_MS = 30 * 60_000;

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const clubsSuivis = (t) => Object.entries(t.clubs).filter(([cle]) => !cle.startsWith('_'));
const competitionsSuivies = (t) => Object.entries(t.competitions).filter(([nom]) => !nom.startsWith('_'));

// Les vrais bars publiés qui diffusent un de ces matchs, chacun avec sa prochaine soirée parmi eux (un match reporté
// ou annulé ne compte pas), dans l’ordre annoncé : la ville, l’arrondissement, puis le nom.
export const barsDe = (matchs) => {
  const parBar = new Map();
  for (const m of matchs.filter((x) => !x.statut)) for (const s of m.soirees) if (!parBar.has(s.bar.id)) parBar.set(s.bar.id, s);
  return [...parBar.values()].sort((a, b) => a.bar.ville.nom.localeCompare(b.bar.ville.nom, 'fr')
    || (a.bar.arrondissement?.numero ?? 0) - (b.bar.arrondissement?.numero ?? 0) || a.bar.nom.localeCompare(b.bar.nom, 'fr'));
};
// Les matchs d’un club, ou d’une compétition, parmi ceux du passage (aVenir : ceux qui ne sont pas finis).
const matchsDuClub = (cle, aVenir) => aVenir.filter((m) => m.domicile.cle === cle || m.exterieur.cle === cle);
const matchsDeLaCompetition = (nom, aVenir) => aVenir.filter((m) => m.competition === nom);
// Un club de la liste ou une compétition suivie joue-t-il ce jour-là (« 2026-10-26 ») ? La réponse de sa page change alors avec la soirée
// (« Oui », « depuis 20:45 », « C’est joué ») : les passages du soir la refont, même sans bar (construire.mjs).
export const unSuiviJoue = (matchs, jour) => matchs.some((m) => jourDeParis(m.debut) === jour
  && (m.competition in TEXTES_SUIVRE.competitions || [m.domicile, m.exterieur].some(({ cle }) => cle in TEXTES_SUIVRE.clubs)));
// La page d’un club, ou d’une compétition, montre-t-elle au moins un vrai bar ? Son titre et les liens vers elle ne
// disent « où » qu’alors.
export const clubAvecBars = (cle, aVenir) => barsDe(matchsDuClub(cle, aVenir)).length > 0;
export const competitionAvecBars = (nom, aVenir) => barsDe(matchsDeLaCompetition(nom, aVenir)).length > 0;

// Le lien vers la page d’un club (club : son entrée de clubsDesPages ; rien, pour un club sans page : pas de lien), ou
// de la compétition d’un match (pages.mjs : la page d’un match y mène).
// avecBars : la page montre un vrai bar (clubAvecBars, competitionAvecBars) ; le lien dit alors « et où les voir ».
// court : le nom que la page donne déjà au club (« Leeds United » sur l’affiche, jamais « Leeds United FC » dans le lien dessous).
export const lienDuClub = (club, t = TEXTES_SUIVRE, { avecBars = false, court = club?.nom } = {}) => (club
  ? `<a href="${cheminDuClub(club.cle)}">${e(remplir(avecBars ? t.lienDuClub : t.lienDuClubSansBar, { de: court === club.nom ? club.de : deDuNom(court) }))}</a>` : null);
const renvoiDeLaCompetition = (nom, t, { avecBars = false } = {}) => (t.competitions[nom]
  ? [cheminDeLaCompetition(t.competitions[nom].cle), remplir(avecBars ? t.lienDeLaCompetition : t.lienDeLaCompetitionSansBar, { nom: t.competitions[nom].nom })] : null);
export const lienDeLaCompetition = (nom, t = TEXTES_SUIVRE, options = {}) => {
  const renvoi = renvoiDeLaCompetition(nom, t, options);
  return renvoi ? `<a href="${renvoi[0]}">${e(renvoi[1])}</a>` : null;
};

// « Par club et par compétition » : chaque page de la liste, depuis la semaine (/matchs/) et le guide. Les pages
// existent toujours (une par entrée de la liste) : aucun de ces liens ne meurt.
// aVenir : les matchs à venir du passage (ni reportés ni annulés) ; chaque ligne dit combien en a la page.
const aVenirDe = (n, t) => (n ? accorder(n, 'match à venir', 'matchs à venir') : t.liens.aucun);
export const sectionDesPagesSuivies = ({ clubs, aVenir, t = TEXTES_SUIVRE }) => {
  const courts = new Map(Object.entries(clubs).filter(([cle]) => !cle.startsWith('_')).map(([cle, c]) => [cle, c.court]));
  const joues = aVenir.filter((m) => !m.statut);
  return `<section class="regarder-section" aria-labelledby="titre-suivre">
  <h2 id="titre-suivre">${e(t.liens.titre)}</h2>
  <h3 class="regarder-jour">${e(t.liens.clubs)}</h3>
  <ul class="regarder-matchs">
${clubsSuivis(t).map(([cle]) => `    ${ligneDeListe(e(courts.get(cle) ?? cle), cheminDuClub(cle), e(aVenirDe(joues.filter((m) => m.domicile.cle === cle || m.exterieur.cle === cle).length, t)))}`).join('\n')}
  </ul>
  <h3 class="regarder-jour">${e(t.liens.competitions)}</h3>
  <ul class="regarder-matchs">
${competitionsSuivies(t).map(([nom, c]) => `    ${ligneDeListe(e(nom), cheminDeLaCompetition(c.cle), e(aVenirDe(joues.filter((m) => m.competition === nom).length, t)))}`).join('\n')}
  </ul>
</section>`;
};

// pages : celles du passage (les pages de matchs : un match qui a la sienne y mène).
// anciens : ce que l’état garde (etat.mjs, anciensDe) ; ses clubs gardent leur page (clubs.mjs). images : le rendu des
// images de partage est là : une page de l’index a son affiche (partage.mjs), les autres l’image générale du site.
export const fabriquerLesPagesSuivies = ({ donnees, contenu, cadre, avecPresse = false, pages = [], anciens = {}, images = false }) => {
  const t = contenu.suivre ?? TEXTES_SUIVRE;
  const { marque, textes, villes = {}, clubs = {} } = contenu;
  const clubsAvecPage = clubsDesPages({ matchs: donnees.matchs, maintenant: donnees.maintenant, suivre: t, clubs, anciens: anciens.clubs ?? [] });
  const { maintenant } = donnees;
  const enCoursOuAVenir = (m) => m.debut + DUREE_MATCH_MS > maintenant && etatDuMatch(m, maintenant) !== 'joue';
  const aVenir = donnees.matchs.filter(enCoursOuAVenir).sort((a, b) => a.debut - b.debut || a.slug.localeCompare(b.slug));
  // Le dernier jour connu de chaque championnat (« 31 janvier », « 11 janvier » pour LaLiga, dont la suite n’est pas annoncée) : au-delà, on ne
  // sait pas encore.
  const dernierJour = new Map(aVenir.filter((m) => CHAMPIONNATS.has(m.competition)).map((m) => [m.competition, m.debut]));
  const avecPage = new Set(pages.filter((p) => p.type === 'match' && p.partage).map((p) => p.cle));
  const accueil = { nom: textes.fil.accueil, chemin: '/' };
  const semaine = { nom: textes.fil.semaine, chemin: '/matchs/' };
  const ligue1 = new Set(clubsDeLigue1(donnees.matchs).map((c) => c.cle));
  const sortie = [];
  // Les villes où Baromatch a de vrais bars publiés.
  const barsDeLaVille = new Set(donnees.bars.map((b) => b.ville.cle));
  // Aucun bar publié sur Baromatch : la page le dit une fois, au-dessus de la liste d’attente, et aucune ligne ne répète
  // « Pas encore de bar ».
  const sansAucunBar = donnees.bars.length === 0;
  const ouverte = Boolean(marque.appli?.ouverte);

  // Un match commencé (scene.mjs, etatDuMatch) reste sur la page, mais il n’est plus « le prochain », ni dans « Les prochains
  // matchs » : il a son chapitre, « Déjà commencé », en tête de la feuille, et dit « Commencé à 21:00 ». Joué, il quitte la page.
  const commence = (m) => etatDuMatch(m, maintenant) === 'commence';
  const depuis = (m) => `${jourDeParis(m.debut) === jourDeParis(maintenant) ? textes.ceSoir.commenceA : `${textes.ceSoir.commenceLe} ${jourEnLettres(m.debut)} à`} ${heureDeParis(m.debut)}`;
  const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
  const quandCourt = (m) => (m.heureConfirmee ? `${jourEnLettres(m.debut)} à ${heureDeParis(m.debut)}` : `${jourEnLettres(m.debut)}, heure à confirmer`);
  const heureDe = (m) => (m.heureConfirmee ? heureDeParis(m.debut) : 'heure à confirmer');
  // Ce qu’on sait d’un match dans la liste, sur sa ligne à lui : le vrai nombre de ses vrais bars. Un match reporté ou annulé dit son
  // statut (celui-ci ne se compte pas) ; un match commencé, rien de plus que son heure.
  const statutDe = (m) => statutDuMatch(m, textes).replace(/^ · /, '');
  const barsDuMatch = (m) => (sansAucunBar || m.statut || commence(m) ? ''
    : ` <span class="regarder-compte">${m.soirees.length ? e(accorder(m.soirees.length, 'bar')) : e(textes.semaine.pasDeBar)}</span>`);

  // ---------- La scène ----------
  // Le prochain match, sous l’objet, en trois lignes : qui, quand, où. Le bloc entier mène à la page du match, s’il en a une.
  // Le temps qui reste (/decompte.js), une fois par page : un club a le sous-bock qui compte, posé au coin de son disque
  // (scene.mjs, resteSurCarton : c’est lui qui vole jusqu’à la page du match) ; une compétition, le même, sur
  // le coin de l’affiche au milieu de sa table (disque.mjs, etalDeLaCompetition ; surLaTable).
  const leReste = (m, classe) => (tableauPossible(m, { maintenant }) ? resteSurCarton(m, { classe }) : '');
  // « Le PSG joue ce soir ? Rien au programme. » (question-du-soir.mjs), en tête de ces mots : le match qui la suit finit la phrase. Sa
  // réponse n’est vraie qu’aujourd’hui : elle reste hors de l’extrait d’un moteur. Courte (un club), elle tient sur la ligne de la question ;
  // plus longue, elle va dessous, toujours : une coupe qui dépendrait de la largeur des lettres ferait bouger la page quand la police arrive.
  // « Le prochain : » la suit s’il reste de la place ; sinon il se dit sans se dessiner, comme avant : le jour du match, dessous, suffit.
  const laQuestion = ({ question, reponse, suite }) => {
    const dessous = !tient(question, reponse);
    const reste = [reponse && `<span class="prochain__reponse"${SANS_EXTRAIT}>${e(reponse)}</span>`,
      suite && `<span class="${dessous && tient(reponse, suite) ? 'prochain__suite' : 'visuellement-cache'}">${e(suite)}</span>`].filter(Boolean).join(' ');
    return `<span class="prochain__question">${e(question)}${reste && ` ${dessous ? `<span class="prochain__dessous">${reste}</span>` : reste}`}</span> `;
  };
  // « Heure de Paris, à l’extérieur, en Ligue 1 » : pour le même match, d’autres pages donnent l’heure de Londres ou de Greenwich sans le dire. Trop
  // longue pour un petit téléphone, elle se coupe toujours au même endroit : rien ne bouge quand la police arrive.
  const sousLHeure = (m, lieu) => {
    const [ou, quoi] = t.lieu.map((bout) => remplir(bout, { lieu: m.heureConfirmee && !commence(m) ? `${t.journee.heureDeParis}, ${lieu}` : lieu, competition: avecSonChiffre(m.competition) }));
    return `${e(capitale(ou))} ${tient(ou, quoi) ? e(quoi) : `<span class="prochain__dessous">${e(quoi)}</span>`}`;
  };
  const leProchain = (m, { ou = '', surLaTable = false, question = null } = {}) => {
    const nom = `${e(m.domicile.court)} – ${e(m.exterieur.court)}`;
    const classe = `prochain__nom${nomCourt(m).length > 24 ? ' prochain__nom--long' : ''}`;
    const compte = surLaTable ? '' : leReste(m, 'prochain__reste');
    return `<div class="prochain">
<p class="regarder-quand">${question ? laQuestion(question) : commence(m) ? '' : `<span class="visuellement-cache">${e(t.leProchain)} </span>`}${avecPage.has(m.slug) ? `<a class="${classe}" href="${cheminDuMatch(m)}">${nom}</a>` : `<span class="${classe}">${nom}</span>`} <time class="prochain__jour" datetime="${debutDe(m)}">${e(commence(m) ? depuis(m) : capitale(quandCourt(m)))}</time>${ou ? ` <span class="prochain__ou">${ou}</span>` : ''}</p>
${compte ? `${compte}\n` : ''}</div>`;
  };
  // Ceux d’après, une ligne chacun, comme sur la page d’une compétition (journee.mjs) : qui tape « match psg horaire » en veut plus d’un. La
  // compétition, seulement quand ce n’est pas le championnat du club, et en un mot : « Coupe », « Europe ». Son nom entier est dans la liste, plus bas.
  const enCourt = ({ competition }) => (/^Coupe /.test(competition) ? t.enCourt.coupe : /^Ligue (?:des champions|Europa|Conférence)$/.test(competition) ? t.enCourt.europe : competition);
  const ceuxDApres = (matchs, championnat) => `<div class="programme">\n${horaires([{ matchs }], { entetes: t.journee.entetes, precision: (m) => (m.competition === championnat ? '' : enCourt(m)) })}\n</div>`;
  // Les vrais bars qui annoncent ce match ; aucun, comment en trouver un, plus bas (« Pas encore de bar pour ce match. » se lisait « aucun bar ne le
  // passe »).
  const leFait = (m) => (m.soirees.length
    ? `<a href="#titre-bars">${e(remplir(m.soirees.length > 1 ? t.annoncentCeMatch : t.annonceCeMatch, { bars: accorder(m.soirees.length, 'bar') }))}</a>`
    : `<a href="#titre-ou">${e(t.journee.trouverUnBar.un)}</a>`);
  // Où en est l’appli : la ligne de l’accueil, écrite selon marque.json (appli.json, appli.mjs).
  const etatDeLAppli = `<p class="scene__etat">${texteSelonLEtat(ETAT_DE_L_APPLI, lireLEtatDeLAppli(marque), 'page').replace(/<\/p>$/, '')}</p>`;
  // « Envoyer sur WhatsApp » : le match et la page, à un ami. Un lien, rien à charger.
  const lienWhatsApp = (message, dit = TEXTES_DU_PARTAGE.bouton.whatsapp) => `<a class="scene__envoyer partage__whatsapp" href="${e(`https://wa.me/?text=${encodeURIComponent(insecables(message))}`)}" rel="noopener">${e(dit)}</a>`;
  const surWhatsApp = (m, ensuite, chemin) => lienWhatsApp(remplir(t.message[ensuite.length ? 'plusieurs' : 'un'], { match: nomCourt(m), quand: quandCourt(m), horaires: horairesEnTexte(ensuite), adresse: adresseDe(chemin) }));
  // Sous la réponse, d’un club comme d’une compétition : le bouton, l’envoi à la bande, le fait (les bars, ou comment en trouver un), ce que fait
  // l’appli, et où elle en est.
  const sousLaReponse = ({ envoi = '', fait = '' }) => [
    !ouverte && `<a class="scene__bouton" href="#attente">${e(textes.match.prevenir)}</a>`, envoi, fait && `<p class="scene__fait">${fait}</p>`,
    `<p class="scene__phrase">${e(textes.match.quoi)}</p>`, etatDeLAppli,
  ].filter(Boolean).join('\n');
  // Plus un match à venir : la page le dit. Un tour est annoncé (competition.mjs, enAttente) : « Un match de Ligue Conférence ce soir ? Rien au
  // programme. Barrages aller : jeudi 18 février. », d’une traite.
  const sansProchain = ({ question, enAttente }) => `<p class="scene__fait">${!question ? '' : !enAttente ? laQuestion(question)
    : `<span class="prochain__question">${e(question.question)}</span> ${question.reponse && `<span${SANS_EXTRAIT}>${e(question.reponse)}</span> `}`}${e(enAttente?.phrase ?? t.chapeauSansMatch)}</p>`;
  // Les mots sous l’objet d’un club, ou d’une compétition qui n’a plus de match à venir : la question du soir, le prochain match, ceux d’après, puis le
  // bouton.
  const lesMots = (prochain, chemin, { ensuite = [], championnat = null, ...options } = {}) => `<div class="scene__mots page">
${[
    prochain ? leProchain(prochain, options) : sansProchain(options),
    ensuite.length && ceuxDApres(ensuite, championnat),
    sousLaReponse(prochain ? { envoi: surWhatsApp(prochain, ensuite, chemin), fait: leFait(prochain) } : {}),
  ].filter(Boolean).join('\n')}
</div>`;
  // Le prochain match : le premier qui n’a pas commencé. La scène l’annonce ; s’il n’y en a pas, elle montre celui qui se joue
  // (enScene), et le titre ne dit plus « le prochain ».
  const prochainDe = (joues) => joues.find((m) => !commence(m)) ?? null;

  // ---------- La feuille ----------
  // Un match dans la liste d’un club : le jour en grand, l’adversaire en gras (le club est chez lui sur sa page), l’heure, la
  // compétition et le lieu. La date entière est dite, une fois, au lecteur d’écran. Le prochain a sa petite affiche
  // (deux-encres.mjs, à l’écart de sept jours : la page ne change pas chaque jour) ; les autres, le seul disque de l’adversaire.
  // Un match qui se joue : son affiche en éclipse, comme sur « Ce soir ».
  const petiteAffiche = (m) => afficheDuMatch(m, { niveau: 'span', jours: null, eclipse: commence(m), classe: `belle--petite${commence(m) ? ' belle--eclipse' : ''}` });
  const rangDuClub = (m, cle, lieu, { affiche = false } = {}) => {
    const [a, b] = [m.domicile, m.exterieur].map((club) => (club.cle === cle ? e(club.court) : `<b>${e(club.court)}</b>`));
    const adverse = m.domicile.cle === cle ? m.exterieur : m.domicile;
    const date = `<time class="rang__quand" datetime="${debutDe(m)}"><span class="visuellement-cache">${e(capitale(jourEnLettres(m.debut)))}</span>${jourEnBloc(m.debut)}</time>`;
    const mots = `<span class="rang__match"><span class="regarder-matchs__nom">${a}${auBoutDeLaLigne(' – ')}${b}</span> <small class="regarder-matchs__infos"><span class="rang__heure">${m.statut ? statutDe(m) : e(commence(m) ? depuis(m) : heureDe(m))}</span> ${e(avecSonChiffre(m.competition))}, ${e(lieu)}${barsDuMatch(m)}</small></span>`;
    const dedans = affiche ? `<span class="rang__affiche j7" aria-hidden="true">${petiteAffiche(m)}</span> ${date} ${mots}`
      : `${date} ${mots}${insigne(adverse, { taille: TAILLES.liste, fond: FOND_DES_PAGES })}`;
    const classe = `rang${affiche ? ' rang--affiche' : ''}${m.statut ? ' rang--hors' : ''} regarder-matchs__match`;
    return `<li id="${ancreDuMatch(m)}">${avecPage.has(m.slug) ? `<a class="${classe}" href="${cheminDuMatch(m)}">${dedans}</a>` : `<span class="${classe}">${dedans}</span>`}</li>`;
  };
  // Ce qui se joue, en tête de la feuille ; rien quand rien n’a commencé.
  const dejaCommence = (matchs, corps, intro = '') => (matchs.length ? chapitre({ id: 'titre-commence', titre: matchs.length > 1 ? t.dejaCommences : t.dejaCommence, classe: 'chap--ouvre', intro, corps }) : '');
  // « Les prochains matchs » : ce qui n’a pas commencé. Rien d’autre au programme : la page le dit, sauf sous un match qui se joue.
  const lesProchains = ({ commences, suivants, titre, intro, duJour = '', corps, sansMatch = [t.sansMatch], ouvre = !commences.length }) => (!suivants.length && commences.length ? '' : chapitre({
    id: 'titre-matchs', titre, classe: ouvre ? 'chap--ouvre' : '', intro, duJour, corps: suivants.length ? corps() : sansMatch.map((phrase) => `<p class="chap__intro">${e(phrase)}</p>`).join('\n'),
  }));
  // de : « du PSG », « de la Ligue 1 ».
  const carte = (s, de) => `<li class="regarder-carte">
<h3 class="regarder-carte__nom"><a href="${cheminDuBar(s.bar)}">${e(s.bar.nom)}</a></h3>${s.bar.metro ? `\n${leMetro(s.bar, textes)}` : ''}
<p class="regarder-carte__lieu">${e(s.bar.quartier)} · ${e(s.bar.adresse)}</p>${s.supporters ? `\n<p class="regarder-carte__qui">${e(leursSupporters(s.supporters, textes))}</p>` : ''}
<p class="regarder-carte__suite">${e(remplir(t.prochaineSoiree, { de }))} ${avecPage.has(s.match.slug) ? `<a href="${cheminDuMatch(s.match)}">${e(nomCourt(s.match))}</a>` : e(nomCourt(s.match))}, ${quand(s.match)}.</p>
</li>`;
  const tuTiensUnBar = sommaire([['/pour-les-bars.html#proposer', textes.match.proposerMonBar, textes.match.tuTiensUnBar]]);
  // La liste d’attente, sur la page (21 décembre 2026 : « Me prévenir » menait à l’accueil, et le fan perdait son club) ;
  // l’appli ouverte, les magasins.
  const attente = (niveau, options) => appelSurPlace(marque, textes, { bars: donnees.bars, niveau, ...options }).replace('class="regarder-section regarder-attente"', 'class="chap regarder-section regarder-attente"');
  // Les bars : aucun sur Baromatch, la page le dit et prend l’adresse du fan ; sinon les vrais bars qui diffusent un de ces
  // matchs (ou aucun d’eux), puis la liste d’attente dans son chapitre.
  const sectionBars = (soirees, de) => {
    if (sansAucunBar) return chapitre({ id: 'titre-premiers', titre: textes.premiersBars.titre, intro: remplir(t.premiersBars, { de }), classe: 'regarder-premiers', corps: `${attente(3, { note: false, sansBar: true })}\n${tuTiensUnBar}` });
    const bars = soirees.length ? `<p class="regarder-compte">${e(remplir(t.barsEnCompte, { bars: accorder(soirees.length, 'bar') }))}</p>
<ul class="regarder-cartes">
${soirees.map((s) => carte(s, de)).join('\n')}
</ul>` : `<p class="regarder-vide">${e(t.sansBar)}</p>\n${tuTiensUnBar}`;
    return `${chapitre({ id: 'titre-bars', titre: t.titreBars, corps: ouverte ? `${bars}\n${attente(2, { sansBar: !soirees.length })}` : bars })}${ouverte ? '' : `\n${attente(2)}`}`;
  };
  // La liste des données structurées, dans l’ordre de la page, avec l’adresse de chaque page qui existe : chaque match d’un club (21 décembre
  // 2026 : seulement ceux qui avaient leur page, 1 sur 6 pour le PSG) ; d’une compétition, la journée que son titre annonce, et elle seule :
  // « les 10 matchs », dix lignes (les 47 d’un mois pesaient 0,6 Ko de plus à chaque visite, pour répondre à une autre question).
  const listeDesMatchs = (nom, matchs) => (matchs.length ? [{
    '@type': 'ItemList', name: nom, numberOfItems: matchs.length,
    itemListElement: matchs.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: nomCourt(m), ...(avecPage.has(m.slug) ? { url: adresseDe(cheminDuMatch(m)) } : {}) })),
  }] : []);
  // Le nombre de matchs à venir d’un club, sous le titre de la liste, et jusqu’où vont les données : « 6 matchs d’ici le 31 janvier ». Un match
  // d’Europe plus loin que le dernier jour connu de son championnat (ou un club dont l’appli ne suit pas le championnat) : des matchs manquent
  // d’ici là, et la page dit seulement « 5 matchs au programme ». matchs : ceux qui se jouent (ni reportés ni annulés), comme la description.
  // nom : le nom entier du club (« Paris Saint-Germain »), que le titre dit en court ; une fois sur la page.
  const enCompte = (matchs, nom = '') => {
    const aJouer = matchs.filter((m) => !commence(m));
    const horizon = dernierJour.get(matchs.find((m) => CHAMPIONNATS.has(m.competition))?.competition);
    const complet = aJouer.length && horizon >= aJouer.at(-1).debut;
    const dit = !aJouer.length ? t.liens.aucun
      : remplir(complet ? t.dIci : t.auProgramme, { matchs: accorder(aJouer.length, 'match', 'matchs'), jour: complet ? jourEnLettres(horizon).split(' ').slice(1).join(' ') : '' });
    return `${nom ? `${nom} : ${dit.charAt(0).toLowerCase()}${dit.slice(1)}` : dit}.`;
  };
  const ajouter = (p) => {
    const { carte, image } = p.indexable ? afficheDeLaPage(p.chemin, p.apercu, { images, textes }) : { carte: null, image: null };
    sortie.push({ ...p, carte, ...(image ? { imageDePartage: image } : {}), contenu: page({ cadre, marque, avecPresse, ...p, image }) });
  };
  const titreDe = (texte) => (texte.length + ' — Baromatch'.length <= TITRE_MAX ? `${texte} — Baromatch` : texte);
  // La première description de 70 à 155 caractères ; sinon la dernière (le contrôle des pages vérifie ces bornes).
  const description = (...candidats) => candidats.find((d) => d.length >= DESCRIPTION_MIN && d.length <= DESCRIPTION_MAX) ?? candidats.at(-1);
  const nBars = (soirees) => accorder(soirees.length, 'bar');

  // Les clubs les plus suivis d’ici, puis ceux d’ailleurs : ce qu’on attend le plus d’une soirée.
  const suivis = [...clubsSuivis(t).map(([cle]) => cle), ...t.journee.dAbord];
  // Les morceaux d’une page de compétition, les mêmes qu’en anglais (competition.mjs) ; un club en prend le jour du relevé.
  const morceaux = morceauxDUneCompetition({
    t, maintenant, avecPage: (m) => avecPage.has(m.slug), statutDe, combienDeBars: (m) => m.soirees.length, barsDuMatch, depuis, suivis,
    // « chez le PSG », « chez l’Inter », « chez Fulham » ; « Le Mans » a déjà le sien.
    leClub: ({ cle, court }) => (/^L[ae]s? /.test(court) ? court : nomAvecArticle(clubsAvecPage.get(cle)?.nom === court ? clubsAvecPage.get(cle).de : deDuNom(court))),
    versLaCompetition: (nom) => (t.competitions[nom] ? cheminDeLaCompetition(t.competitions[nom].cle) : null),
  });

  // « Où regarder le match du PSG à Paris ? » : la question à poser au bar, avec son prochain match (au-comptoir.mjs), et ce qui se joue au même
  // moment, car un écran ne montre qu’un match. Avec les mots d’un club (suivre.json, « ou ») : plus courts, le guide dit le reste.
  const lesPlusAttendus = lesPlusSuivis(suivis);
  const auMemeMoment = (m, de) => {
    const autres = lesPlusAttendus(aVenir.filter((x) => x !== m && !x.statut && x.heureConfirmee && x.debut > m.debut - PRESQUE_FINI_MS && x.debut <= m.debut + UNE_DEMI_HEURE_MS));
    if (!autres.length) return [];
    return [[t.ou.memeMoment[autres.length > 2 ? 'plusieurs' : 'un'], t.ou.memeMomentSuite].map((phrase) => e(remplir(phrase, { n: autres.length, matchs: enumerer(autres.slice(0, 2).map(nomCourt)), de })))];
  };
  const saVille = (ville) => villes[ville] && [cheminDeLaVille({ cle: ville }), remplir(textes.ville.titre, { ville: villes[ville].nom }),
    barsDeLaVille.has(ville) ? remplir(t.ville, { ville: villes[ville].nom }) : ville === 'paris' ? t.journee.ou.parArrondissement : ''];
  // « Demande le PSG », « Demande l’OM », « Demande Le Mans » : ce dernier a déjà le sien.
  const ouLeRegarder = (m, { nom, de, ville }) => conseilsAuComptoir({
    t: { ...t.journee, ou: { ...t.journee.ou, ...t.ou, demande: remplir(t.ou.demande, { club: /^L[ae]s? /.test(nom) ? nom : nomAvecArticle(de) }), phrase: t.ou.phrase.replace('{de}', de) } }, maintenant, lesPlusSuivis: lesPlusAttendus,
  })({
    matchs: m ? [m] : [], ensemble: false, enPlus: m?.heureConfirmee ? auMemeMoment(m, de) : [], titre: m ? remplir(t.ou.titreDuMatch, { de }) : t.journee.ou.aucun, sansBar: sansAucunBar,
    liens: [[CHEMIN_DU_GUIDE, t.guide], saVille(ville), ['/ce-soir/', t.ou.ceSoir]],
  });

  // ---------- Les clubs ----------
  // Chaque club des compétitions suivies (clubs.mjs) : son nom (« PSG », « Brentford FC »), son nom complet
  // (« Paris Saint-Germain », pour ses données structurées et son insigne), son « de » et s’il est de la liste.
  for (const club of clubsAvecPage.values()) {
    const { cle } = club;
    const chemin = cheminDuClub(cle);
    const court = club.nom;
    const { nomComplet } = club;
    // Son nom en toutes lettres, tel qu’on le tape (« Paris Saint-Germain », « Barcelone ») : une fois sur la page, quand son titre dit le court.
    const [enEntier] = [t.journee.nomsEntiers[cle] ?? nomComplet].filter((nom) => nom !== court);
    const matchs = aVenir.filter((m) => m.domicile.cle === cle || m.exterieur.cle === cle);
    const [commences, suivants] = [matchs.filter(commence), matchs.filter((m) => !commence(m))];
    const joues = matchs.filter((m) => !m.statut);
    const soirees = barsDe(matchs);
    // Dans l’index (clubs.mjs) : un club de la liste, avec ses matchs, même sans bar ; un autre, tant qu’un vrai bar reçoit ses supporters.
    const indexable = (club.suivi || club.recu) && dansLIndex({ joues, dejaOuverte: anciens.ouvertes?.has(chemin), dernierMatch: club.dernierMatch, maintenant });
    // « à Paris » seulement avec un vrai bar de Paris ; des bars d’ailleurs seulement : « dans un bar ».
    const aParis = soirees.some((s) => s.bar.ville.cle === 'paris');
    // Le titre dit ce qu’on cherche et ce que la page donne : « Où regarder les matchs du PSG dans un bar à Paris » avec un vrai
    // bar de Paris ; sans bar, « Prochain match du PSG : date, heure et calendrier » (jamais « où ») ; sans match à venir, « Matchs
    // du PSG : quand les regarder ». Un nom très long prend la forme courte, puis le nom seul.
    const prochain = prochainDe(joues);
    const enScene = prochain ?? joues[0];
    // Un club de la liste, dont l’appli suit le championnat et toutes les coupes, a toujours sa réponse. Un autre joue souvent des coupes qu’elle ne
    // suit pas (la Coupe de la Ligue anglaise) : la page ne répond que s’il joue ce jour-là, jamais « Rien au programme ».
    const joueCeJour = donnees.matchs.some((m) => [m.domicile.cle, m.exterieur.cle].includes(cle) && !m.statut && jourDeParis(m.debut) === jourDeParis(maintenant));
    const question = club.suivi || joueCeJour ? questionDuSoir({ matchs: matchsDuClub(cle, donnees.matchs), prochain, maintenant, sujet: { club: sujetDe(club.de) }, t }) : null;
    const titrePage = (soirees.length ? [...(aParis ? [t.titreBarParis, t.titreParis] : [t.titre]), t.titreCourt] : [...(prochain ? [t.titreProchain, t.titreProchainMoyen, t.titreProchainCourt] : [t.titreSansBar]), t.titreCourtSansBar])
      .map((modele) => titreDe(remplir(modele, { de: club.de, nom: court }))).concat(titreDe(court))
      .find((x) => x.length <= TITRE_MAX) ?? `${court.slice(0, TITRE_MAX - 1).trimEnd()}…`;
    // La description donne la réponse : le prochain match, son jour, son heure, celle de Paris, puis celui d’après.
    const lesSuivants = prochain ? joues.filter((m) => m.debut > prochain.debut) : [];
    const [leur, celuiDApres] = [prochain, lesSuivants[0]].map((m) => m && `${nomCourt(m)}, ${quandCourt(m)}`);
    const compter = (dit) => remplir(t.description, { n: capitale(accorder(joues.length, 'match', 'matchs')), de: club.de, bars: nBars(soirees), diffuse: soirees.length > 1 ? 'diffusent' : 'diffuse', prochain: dit });
    const desc = prochain
      ? description(
        ...(soirees.length ? [compter(leur), compter(nomCourt(prochain))]
          : t.descriptionsSansBar.slice(lesSuivants.length > 2 ? 0 : 1, lesSuivants.length ? 2 : 0).map((modele) => remplir(modele, { de: club.de, prochain: `${leur}${prochain.heureConfirmee ? `, ${t.journee.heureDeParis}` : ''}`, suivant: celuiDApres, n: lesSuivants.length - 1 }))),
        remplir(t.descriptionCourte, { de: club.de, prochain: leur }),
        remplir(t.descriptionCourte, { de: club.de, prochain: nomCourt(prochain) }),
      )
      : remplir(t.descriptionSansMatch, { de: club.de });
    const etapes = [accueil, semaine, { nom: court, chemin }];
    const dessine = { cle, nom: nomComplet, ...(club.slug ? { slug: club.slug } : {}) };
    // Le prochain match se joue à l’extérieur ? La page dit aussi quand ils reviennent à la maison (et l’inverse).
    const aDomicile = (m) => m.domicile.cle === cle;
    const lAutreTerrain = prochain && joues.find((m) => m.debut > prochain.debut && aDomicile(m) !== aDomicile(prochain));
    const lieuDe = (m) => (m.domicile.cle === cle ? t.domicile : t.exterieur).replace(' ', '\u00a0');
    // Les deux ou trois d’après, au premier écran ; de son championnat, la ligne ne le dit pas. Passé le dernier jour connu de ce championnat (LaLiga,
    // le 11 janvier), des matchs manquent à la liste : ces lignes s’arrêtent là, elles n’en sautent pas. Un club dont Baromatch ne suit pas le
    // championnat (le Celtic) n’en a pas.
    const championnat = matchs.find((m) => CHAMPIONNATS.has(m.competition))?.competition;
    const ensuite = championnat ? lesSuivants.filter((m) => m.debut <= dernierJour.get(championnat)).slice(0, ENSUITE) : [];
    // L’affiche : le nom du club est toujours la plus grande ligne (deux lignes pour un nom long).
    const duClub = lignesDuNom(club.de);
    const affiche = soirees.length ? [[t.affiche.ou], ...duClub, [aParis ? t.affiche.paris : t.affiche.bar, 'lieu']]
      : [[prochain ? t.affiche.prochain : t.affiche.matchs], ...duClub];
    const agenda = ligue1.has(cle) ? chapitre({
      id: 'titre-agenda', titre: remplir(t.agenda, { de: club.de }), intro: remplir(t.agendaTexte, { de: club.de }), corps: `<ul class="gestes">
<li><a class="geste" href="${webcalDe(cle)}"><span>${e(TEXTES_AGENDA.page.sAbonner)}<span class="visuellement-cache"> : ${e(court)}</span> <small>${e(TEXTES_AGENDA.page.surIPhone)}</small></span></a></li>
<li>${adresseACopier(adresseDe(cheminDuCalendrier(cle)), court)}</li>
<li><a class="geste" href="${CHEMIN_AGENDA}">${e(TEXTES_AGENDA.lien)}</a></li>
</ul>`,
    }) : '';
    const mois = joues.length > 1 ? chapitre({
      id: 'titre-mois', titre: remplir(t.titreMois, { de: club.de }), intro: lAutreTerrain ? remplir(aDomicile(prochain) ? t.prochainALExterieur : t.prochainADomicile, { match: nomCourt(lAutreTerrain), quand: quandCourt(lAutreTerrain) }) : '',
      corps: `<div class="lesmois">\n${lesMoisDuClub(joues, { cle, adresse: (m) => (avecPage.has(m.slug) ? cheminDuMatch(m) : null) })}\n</div>`,
    }) : '';
    const sonCalendrier = [mois, agenda].filter(Boolean).join('\n');
    const [ou, bars] = [ouLeRegarder(prochain, club), sectionBars(soirees, club.de)];
    const competitions = [...new Set(matchs.map((m) => m.competition))].map((nom) => renvoiDeLaCompetition(nom, t, { avecBars: competitionAvecBars(nom, aVenir) })).filter(Boolean);
    const suite = chapitre({ id: 'titre-suite', titre: remplir(t.titreSuite, { de: club.de }), corps: sommaire([...competitions, ['/matchs/', textes.villes.voirLaSemaine]]) });
    ajouter({
      type: 'club', cle, date: null, chemin, indexable, titre: titrePage, description: desc, barsNommes: soirees.map((s) => s.bar.id),
      apercu: { sorte: 'club', club, prochain: prochain?.heureConfirmee ? prochain : null, maintenant },
      memoire: memoireDuClub(club), piece: 'club', feuilles: FEUILLES_D_UN_CLUB,
      jsonld: [
        pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc, about: { '@type': 'SportsTeam', name: nomComplet, sport: 'Football' } }),
        filDAriane(etapes),
        ...listeDesMatchs(remplir(t.titreMatchs, { de: club.de }), suivants),
        ...(soirees.length ? [listeDesBars(t.titreBars, soirees.map((s) => s.bar))] : []),
      ],
      corps: `${scene({
        classe: 'club', lum: lumiereDuClub(dessine), dedans: `${titreJustifie(affiche)}
${pileDuClub(dessine, { maintenant })}
${lesMots(enScene, chemin, { ou: enScene && sousLHeure(enScene, lieuDe(enScene)), question, ensuite, championnat })}`,
      })}
${feuille({
        fil: fil(etapes),
        // Dans l’ordre du téléphone : ses matchs, où voir le prochain, son calendrier, la liste d’attente, ses compétitions. De vrais bars passent
        // devant la façon d’en trouver un.
        pages: [
          [dejaCommence(commences, rangs(commences.map((m) => rangDuClub(m, cle, lieuDe(m), { affiche: true })))),
            lesProchains({
              commences, suivants, titre: remplir(t.titreMatchs, { de: club.de }), duJour: suivants.length ? morceaux.releves : '',
              intro: suivants.length ? enCompte(joues, enEntier) : enEntier && `${enEntier}.`,
              corps: () => rangs(suivants.map((m) => rangDuClub(m, cle, lieuDe(m), { affiche: m === prochain }))),
            })].filter(Boolean).join('\n'),
          soirees.length ? bars : ou, sonCalendrier, ...(sonCalendrier ? [`${soirees.length ? ou : bars}\n${suite}`] : [soirees.length ? ou : bars, suite]),
        ],
      })}`,
    });
  }

  // ---------- Les compétitions ----------
  for (const [nom, competition] of competitionsSuivies(t)) {
    const chemin = cheminDeLaCompetition(competition.cle);
    const tous = matchsDeLaCompetition(nom, donnees.matchs);
    const matchs = morceaux.dansLOrdre(matchsDeLaCompetition(nom, aVenir));
    const [commences, suivants] = [matchs.filter(commence), matchs.filter((m) => !commence(m))];
    const joues = matchs.filter((m) => !m.statut);
    const dernierMatch = Math.max(anciens.competitions?.[competition.cle] || 0, ...tous.filter((m) => !m.statut).map((m) => m.debut));
    const indexable = dansLIndex({ joues, dejaOuverte: anciens.ouvertes?.has(chemin), dernierMatch, maintenant });
    const soirees = barsDe(matchs);
    const partielle = !CHAMPIONNATS.has(nom) && !competition.enFrance && nAQueLesFrancais(tous, ligue1);
    const dit = competition.dit ?? nom;
    const etapes = [accueil, semaine, { nom: dit, chemin }];
    // La journée qui vient, ce qui se joue d’ici elle et la suite (journee.mjs), et tout ce que la page en dit (competition.mjs).
    const la = morceaux.laCompetition({ nom, dit, avecArticle: competition.nom, tous, toutes: donnees.matchs, suivants, commences, enFrance: competition.enFrance, partielle, tours: competition.tours });
    const { enMots, enScene, journee, avant, question } = la;
    const aParis = soirees.some((s) => s.bar.ville.cle === 'paris');
    // Sans bar, dans l’index, le titre a les mots qu’on tape : « Matchs de Premier League ce week-end : programme et horaires » quand c’est vrai,
    // « cette semaine » pour une coupe d’Europe un mardi, « Reprise de la Bundesliga » pendant la trêve, sinon ses prochains matchs ; jamais
    // « où » sans un vrai bar.
    const titrePage = titreDe(soirees.length ? remplir(aParis ? t.titreCompetitionParis : t.titreCompetition, { nom: competition.nom })
      : la.titre || la.enAttente?.titre || remplir(t.titreCompetitionSansBar, { competition: dit }));
    const avecSesBars = soirees.length > 0 && joues.length > 0 && !partielle;
    const desc = avecSesBars
      ? remplir(t.descriptionCompetition, { n: capitale(accorder(joues.length, 'match', 'matchs')), nom: competition.nom, bars: nBars(soirees), diffuse: soirees.length > 1 ? 'diffusent' : 'diffuse' })
      : description(...la.descriptions, ...(la.enAttente ? [la.enAttente.description] : []), remplir(t.descriptionCompetitionSansMatch, { nom: competition.nom }));
    // Sous le programme, combien de bars annoncent un de ces matchs : ceux de l’écran, et eux seuls.
    const sousLeProgramme = (message) => {
      const lesBars = barsDe(la.aLEcran);
      const bars = lesBars.length;
      // Les bars de Paris qui passent la Premier League ont leur page (coin-en-page.mjs) : ils y ont leur nom au premier écran.
      const versEux = competition.cle === 'premier-league' && lesBars.every((s) => s.bar.ville.cle === 'paris') ? CHEMINS_DU_COIN.fr : '#titre-bars';
      return sousLaReponse({
        envoi: lienWhatsApp(message(adresseDe(chemin)), t.journee.envoyer),
        fait: bars ? `<a href="${versEux}">${e(remplir(bars > 1 ? t.journee.annoncent : t.journee.annonce, { bars: accorder(bars, 'bar') }))}</a>` : la.versLAide,
      });
    };
    // Avec un vrai bar, le titre dit « où » ; sinon, ce qu’on a tapé.
    const affiche = soirees.length ? [[t.affiche.ou], ...lignesDuNom(`de ${competition.nom}`, { seule: 9 }), [t.affiche.bar, 'lieu']]
      : enMots ? la.lignesDuTitre : [[t.affiche.matchs], ...lignesDuNom(`de ${competition.nom}`, { seule: 9 })];
    const lesSiens = remplir(t.titreMatchsCompetition, { nom: competition.nom });
    const laSienne = lesProchains({
      commences, suivants, titre: journee.length ? la.titreDesMatchs : lesSiens, ouvre: !commences.length && !avant.length,
      intro: la.intro(competition.phrase), sansMatch: la.enAttente?.tours, duJour: la.enAttente ? '' : morceaux.releves, corps: () => morceaux.leMur(journee.length ? journee : suivants),
    });
    const paris = villes.paris?.nom ?? 'Paris';
    const ou = la.ouLesRegarder({
      sansBar: sansAucunBar,
      liens: [[CHEMIN_DU_GUIDE, t.guide], [cheminDeLaVille({ cle: 'paris' }), remplir(textes.ville.titre, { ville: paris }), barsDeLaVille.has('paris') ? remplir(t.ville, { ville: paris }) : t.journee.ou.parArrondissement]],
    });
    const bars = sectionBars(soirees, `de ${competition.nom}`);
    const lesJoursSuivants = la.leCalendrier();
    // Les clubs de cette compétition qui ont leur page (clubs.mjs), chacun vers la sienne, avec son disque (insigne.mjs) et le jour et l’heure de son
    // prochain match ici. (Le nombre de ses matchs se lisait de travers : « 4 matchs » ici, « 6 matchs » sur la page du club, toutes compétitions
    // comprises. Le jury, 22 décembre 2026.)
    const sectionClubs = la.lesClubs((club) => (clubsAvecPage.has(club.cle) ? cheminDuClub(club.cle) : null));
    const lObjet = enScene ? etalDeLaCompetition(joues, enScene, { titre: remplir(t.titreClubs, { nom: competition.nom }), adresse: (c) => (clubsAvecPage.has(c.cle) ? cheminDuClub(c.cle) : null), reste: leReste(enScene, 'etal__reste') }) : cartonDeLaCompetition(nom, { maintenant });
    ajouter({
      type: 'competition', cle: competition.cle, date: null, chemin, indexable, titre: titrePage, description: desc, barsNommes: soirees.map((s) => s.bar.id),
      apercu: { sorte: 'competition', nom, matchs: joues, maintenant },
      memoire: dernierMatch ? { dernierMatch: new Date(dernierMatch).toISOString() } : null, piece: 'competition', feuilles: feuillesDUneCompetition(enMots),
      jsonld: [
        pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc }),
        filDAriane(etapes),
        ...listeDesMatchs(partielle ? la.titreDesMatchs : lesSiens, la.aLister),
        ...(soirees.length ? [listeDesBars(t.titreBars, soirees.map((s) => s.bar))] : []),
      ],
      corps: `${scene({
        classe: `competition${enMots ? ' scene--en-mots' : ''}`, lum: enScene ? lumiereDuMatch(enScene) : '', dedans: `${titreJustifie(affiche)}
${enMots ? morceaux.enSceneAvecLesMots(la.leProgramme(sousLeProgramme), lObjet) : `${lObjet}\n${lesMots(enScene, chemin, { surLaTable: true, question: la.enAttente?.enCours ? null : question, enAttente: la.enAttente })}`}`,
      })}
${feuille({
        fil: fil(etapes),
        // Dans l’ordre du téléphone, et des jours : ce qui se joue d’ici la journée, puis elle, sur les deux pages ; où les regarder, en face de la
        // liste d’attente (avec de vrais bars, eux d’abord) ; le calendrier, en deux colonnes ; les clubs ferment la page.
        corps: [
          surLesDeuxPages([dejaCommence(commences, commences.length ? morceaux.enAffiches(commences) : '', suivants.length ? '' : la.intro('')), la.dIciLaJournee(commences.length ? '' : 'chap--ouvre'), la.laCoupeDuWeekEnd(true), laSienne, la.laCoupeDuWeekEnd(false)].filter(Boolean).join('\n')),
          ...(soirees.length ? [bars, ou] : [ou, bars]).map(pageDeLaFeuille),
          lesJoursSuivants && surLesDeuxPages(lesJoursSuivants),
          sectionClubs && surLesDeuxPages(sectionClubs),
        ].filter(Boolean).join('\n'),
      })}`,
    });
  }
  return sortie;
};

// Les pages « Où regarder les matchs de … » : une par club (/matchs/club/<club>/) et une par compétition
// (/matchs/competition/<compétition>/), en français. Les compétitions sont celles de contenu/suivre.json ; les clubs,
// chaque club de ces compétitions (clubs.mjs dit lesquels, leur nom et leur « de ») : ceux de la liste de suivre.json
// (les clubs les plus suivis en France) et tous les autres. Chacune est faite des vraies données du passage : les
// matchs à venir (la compétition, le jour et l’heure de Paris, vers leur page quand ils en ont une), les vrais bars
// publiés qui en diffusent un (le nom vers sa page, sa prochaine soirée), et ce que le
// site sait faire pour ce club (son agenda, la page de sa ville, le guide). Aucune chaîne : les données n’en donnent
// pas, la page le dit. Aucune offre de bar, aucun score.
// L’index : une page avec au moins 2 matchs à venir au programme (ni reportés ni annulés, MATCHS_POUR_L_INDEX) est
// indexable, même sans vrai bar, pour une compétition et pour un club de la liste, comme l’affiche de la semaine : elle
// répond à une vraie question (quand joue ce club, à quelle heure, et où le voir) avec des données vraies, et elle le
// dit quand aucun bar ne diffuse encore ses matchs. Un autre club reste hors de l’index (clubs.mjs).
// Son titre dit « où » seulement si elle montre au moins un vrai bar publié (« Où regarder les matchs du PSG à Paris »
// avec un bar de Paris, « … dans un bar » avec des bars d’ailleurs seulement) ; sans bar, « quand » (« Matchs du PSG :
// quand les regarder »). Les liens vers elle suivent la même règle (« Les matchs du PSG et où les voir », ou « Les
// matchs du PSG »). Rien à changer à la main : le passage qui publie un bar pour un de ses matchs lui rend son « où ».
// En dessous de 2 matchs, la page reste à son adresse (aucun lien ne meurt), en noindex, et le dit.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DESCRIPTION_MAX, DESCRIPTION_MIN, TITRE_MAX } from './bornes.mjs';
import { adresseACopier, CHEMIN_AGENDA, cheminDuCalendrier, clubsDeLigue1, TEXTES as TEXTES_AGENDA, webcalDe } from './agenda.mjs';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { cartonDeLaCompetition, etalDeLaCompetition, lumiereDuClub, lumiereDuMatch, pileDuClub } from './disque.mjs';
import { DUREE_MATCH_MS, JOUR_MS } from './donnees.mjs';
import { tableauPossible } from './tableau.mjs';
import { appelSurPlace, fil, FOND_DES_PAGES, ligneDeListe, page, quand, statutDuMatch } from './gabarits.mjs';
import { insigne, paireDInsignes, TAILLES } from './insigne.mjs';
import { clubsDesPages, deDuNom, memoireDuClub } from './clubs.mjs';
import { dateCourte, heureDeParis, jourDeParis, jourEnLettres } from './heure.mjs';
import { adresseDe, cheminDeLaVille, cheminDuBar, cheminDuMatch, debutDe, filDAriane, listeDesBars, pageWeb } from './jsonld.mjs';
import { lesMoisDuClub, ancreDuMatch } from './mois.mjs';
import { lireLEtatDeLAppli, texteSelonLEtat, TEXTES_DE_L_APPLI } from './appli.mjs';
import { afficheDeLaPage, TEXTES as TEXTES_DU_PARTAGE } from './partage.mjs';
import { questionDuSoir, sujetDe } from './question-du-soir.mjs';
import { chapitre, etatDuMatch, feuille, jourEnBloc, motsDeLaScene, pageDeLaFeuille, PLIS_SUR_DEUX_PAGES, plisEnDeux, rangDuMatch, rangs, resteSurCarton, SANS_EXTRAIT, scene, sommaire, surLesDeuxPages } from './scene.mjs';
import { accorder, auBoutDeLaLigne, avecSonChiffre, capitale, echapper as e, insecables } from './texte.mjs';
import { lignesDuNom, titreJustifie } from './titre.mjs';

export const TEXTES_SUIVRE = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'suivre.json'), 'utf8'));
export const cheminDuClub = (cle) => `/matchs/club/${cle}/`;
export const cheminDeLaCompetition = (cle) => `/matchs/competition/${cle}/`;
// Le guide écrit à la main : comment trouver un bar qui diffuse le match.
export const CHEMIN_DU_GUIDE = '/trouver-un-bar-qui-diffuse-le-match.html';
// En dessous, une page mince : noindex.
export const MATCHS_POUR_L_INDEX = 2;
// La feuille de style des pages d’un club et d’une compétition, après carton.css.
export const FEUILLE_DU_CLUB = '/club.css';
// L’état de l’appli, tel que l’accueil le dit sous son bouton (appli.json).
const ETAT_DE_L_APPLI = TEXTES_DE_L_APPLI.phrases.find((p) => p.nom === 'l’accueil : l’état, sous l’action');
// Sur la page d’une compétition, la journée qui vient est ouverte : ses jours tant qu’ils ne dépassent pas ce nombre de matchs (9 ou 10
// dans un championnat), et à moins de quatre jours du premier (du vendredi au lundi) ; les suivants sont des plis. Une compétition qui
// n’a pas plus de matchs que cela n’a pas de plis.
const JOURNEE_OUVERTE = 9;
const JOURNEE_MS = 4 * JOUR_MS;
// Ce qui tient sur une ligne d’un téléphone de 360 px, dans la police du site comme dans celle de secours (club.css, .prochain__question).
const SIGNES_PAR_LIGNE = 46;

// Le moment des prochains matchs d’une compétition, à Paris, pour son titre (21 décembre 2026) : « weekEnd » quand au
// moins deux de ses matchs se jouent d’ici la fin du week-end, du vendredi au dimanche ; sinon « semaine » quand au
// moins deux se jouent d’ici dimanche ; sinon « prochains ». Deux au moins : le titre dit « les matchs ». La trêve n’a
// pas de week-end : le titre ne le promet que s’il est vrai, et le robot le refait à chaque passage.
export const momentDesMatchs = (matchs, maintenant) => {
  const midi = Date.parse(`${jourDeParis(maintenant)}T12:00:00Z`);
  const dimanche = new Date(midi + ((7 - new Date(midi).getUTCDay()) % 7) * JOUR_MS).toISOString().slice(0, 10);
  const vendredi = new Date(Date.parse(`${dimanche}T12:00:00Z`) - 2 * JOUR_MS).toISOString().slice(0, 10);
  const jours = matchs.map((m) => jourDeParis(m.debut)).filter((jour) => jour <= dimanche);
  if (jours.filter((jour) => jour >= vendredi).length >= 2) return 'weekEnd';
  return jours.length >= 2 ? 'semaine' : 'prochains';
};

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
  // Le dernier jour des données du passage (« 31 janvier ») : au-delà, on ne sait pas encore.
  const horizon = aVenir.length ? jourEnLettres(aVenir.at(-1).debut).split(' ').slice(1).join(' ') : '';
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
    const tient = (...mots) => mots.join(' ').length <= SIGNES_PAR_LIGNE;
    const dessous = !tient(question, reponse);
    const reste = [reponse && `<span class="prochain__reponse"${SANS_EXTRAIT}>${e(reponse)}</span>`,
      suite && `<span class="${dessous && tient(reponse, suite) ? 'prochain__suite' : 'visuellement-cache'}">${e(suite)}</span>`].filter(Boolean).join(' ');
    return `<span class="prochain__question">${e(question)}${reste && ` ${dessous ? `<span class="prochain__dessous">${reste}</span>` : reste}`}</span> `;
  };
  const leProchain = (m, ou, { surLaTable = false, question = null } = {}) => {
    const nom = `${e(m.domicile.court)} – ${e(m.exterieur.court)}`;
    const classe = `prochain__nom${nomCourt(m).length > 24 ? ' prochain__nom--long' : ''}`;
    const compte = surLaTable ? '' : leReste(m, 'prochain__reste');
    return `<div class="prochain">
<p class="regarder-quand">${question ? laQuestion(question) : commence(m) ? '' : `<span class="visuellement-cache">${e(t.leProchain)} </span>`}${avecPage.has(m.slug) ? `<a class="${classe}" href="${cheminDuMatch(m)}">${nom}</a>` : `<span class="${classe}">${nom}</span>`} <time class="prochain__jour" datetime="${debutDe(m)}">${e(commence(m) ? depuis(m) : capitale(quandCourt(m)))}</time>${ou ? ` <span class="prochain__ou">${e(ou)}</span>` : ''}</p>
${compte ? `${compte}\n` : ''}</div>`;
  };
  // Ce que Baromatch sait de ce match aujourd’hui, à côté du bouton : combien de bars l’annoncent, ou qu’aucun ne l’annonce.
  const leFait = (m) => `<p class="scene__fait">${m.soirees.length
    ? `<a href="#titre-bars">${e(remplir(m.soirees.length > 1 ? t.annoncentCeMatch : t.annonceCeMatch, { bars: accorder(m.soirees.length, 'bar') }))}</a>`
    : `${e(textes.premiersBars.titreMatch)}.`}</p>`;
  // Où en est l’appli : la ligne de l’accueil, écrite selon marque.json (appli.json, appli.mjs).
  const etatDeLAppli = `<p class="scene__etat">${texteSelonLEtat(ETAT_DE_L_APPLI, lireLEtatDeLAppli(marque), 'page').replace(/<\/p>$/, '')}</p>`;
  // « Envoyer sur WhatsApp » : le match et la page, à un ami. Un lien, rien à charger.
  const surWhatsApp = (m, chemin) => `<a class="scene__envoyer partage__whatsapp" href="${e(`https://wa.me/?text=${encodeURIComponent(insecables(remplir(t.message, { match: nomCourt(m), quand: quandCourt(m), adresse: adresseDe(chemin) })))}`)}" rel="noopener">${e(TEXTES_DU_PARTAGE.bouton.whatsapp)}</a>`;
  // Les mots sous l’objet, les mêmes pour un club et une compétition : la question du soir et le prochain match, le fait, ce qu’est l’appli,
  // le bouton, WhatsApp, l’état de l’appli. Sans match : la page le dit.
  const lesMots = (prochain, ou, chemin, options = {}) => motsDeLaScene({
    avant: prochain ? `${leProchain(prochain, ou, options)}\n${leFait(prochain)}` : `<p class="scene__fait">${options.question ? laQuestion(options.question) : ''}${e(t.chapeauSansMatch)}</p>`,
    phrase: textes.match.quoi, bouton: ouverte ? '' : textes.match.prevenir, cible: '#attente',
    apres: `${prochain ? `${surWhatsApp(prochain, chemin)}\n` : ''}${etatDeLAppli}`,
  });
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
  // Le programme d’une compétition, jour par jour, le chiffre du jour en très grand. La journée qui vient (jusqu’à JOURNEE_OUVERTE
  // matchs) est un mur d’affiches (deux-encres.mjs, à l’écart de sept jours : la page ne change pas chaque jour), chacune vers la page
  // de son match ; un match reporté ou annulé n’a pas d’affiche, sa ligne le dit. Les jours d’après sont des plis : qui joue, puis, ouverts,
  // leurs heures.
  const parJour = (matchs) => {
    const jours = [];
    for (const m of matchs) {
      const jour = jourEnLettres(m.debut);
      if (jours.at(-1)?.jour !== jour) jours.push({ jour, matchs: [], avant: jours.reduce((n, j) => n + j.matchs.length, 0) });
      jours.at(-1).matchs.push(m);
    }
    const ouvert = ({ avant, matchs: duJour }) => matchs.length <= JOURNEE_OUVERTE || (avant < JOURNEE_OUVERTE && duJour[0].debut - matchs[0].debut < JOURNEE_MS);
    const plis = jours.filter((jour) => !ouvert(jour));
    const ligneDuJour = (m) => rangDuMatch(m, { avecPage: avecPage.has(m.slug), sousUnJour: true, sansCompetition: true, suite: statutDe(m) || barsDuMatch(m).trim() });
    // Sous une affiche : depuis quand le match se joue, ou ses bars quand il en a.
    const uneAffiche = (m) => {
      const dit = commence(m) ? e(depuis(m)) : m.soirees.length ? barsDuMatch(m).trim() : '';
      const dedans = `<time class="visuellement-cache" datetime="${debutDe(m)}">${e(heureDe(m))}</time> ${petiteAffiche(m)}${dit ? ` <small>${dit}</small>` : ''}`;
      return `<li>${avecPage.has(m.slug) ? `<a class="affiches__match regarder-matchs__match" href="${cheminDuMatch(m)}">${dedans}</a>` : `<span class="affiches__match regarder-matchs__match">${dedans}</span>`}</li>`;
    };
    const date = (jour) => {
      const [semaineEnLettres, numero, mois] = jour.split(' ');
      return `<h3 class="regarder-jour date"><span>${e(capitale(semaineEnLettres))}</span> <b>${numero === '1er' ? '1<sup>er</sup>' : e(numero)}</b> <span>${e(mois)}</span></h3>`;
    };
    const mur = jours.filter(ouvert).map(({ jour, matchs: duJour }) => {
      const [affiches, lignes] = [duJour.filter((m) => !m.statut), duJour.filter((m) => m.statut)];
      return `<div class="journee">
${date(jour)}
${affiches.length ? `<ul class="affiches j7">\n${affiches.map(uneAffiche).join('\n')}\n</ul>${lignes.length ? '\n' : ''}` : ''}${lignes.length ? rangs(lignes.map(ligneDuJour)) : ''}
</div>`;
    }).join('\n');
    // D’un coup d’œil, qui joue ce jour-là, sans l’ouvrir : les deux disques de chaque match (leurs noms sont dans le pli).
    const quiJoue = (duJour) => `<span class="pli__qui" aria-hidden="true">${duJour.map((m) => paireDInsignes(m.domicile, m.exterieur, { taille: TAILLES.liste, fond: FOND_DES_PAGES, maintenant })).join('')}</span>`;
    const lesPlis = plis.map(({ jour, matchs: duJour }) => `<details class="pli"><summary>${date(jour)} <small>${e(accorder(duJour.length, 'match', 'matchs'))}</small>${quiJoue(duJour)}</summary>
${rangs(duJour.map(ligneDuJour))}
</details>`);
    return { mur: `<div class="jours">\n${mur}\n</div>`, suite: plis.length >= PLIS_SUR_DEUX_PAGES ? plisEnDeux(lesPlis) : lesPlis.join('\n'), plis: plis.length };
  };
  // Ce qui se joue, en tête de la feuille ; rien quand rien n’a commencé.
  const dejaCommence = (matchs, corps) => (matchs.length ? chapitre({ id: 'titre-commence', titre: matchs.length > 1 ? t.dejaCommences : t.dejaCommence, classe: 'chap--ouvre', corps }) : '');
  // « Les prochains matchs » : ce qui n’a pas commencé. Rien d’autre au programme : la page le dit, sauf sous un match qui se joue.
  const lesProchains = ({ commences, suivants, titre, intro, corps }) => (!suivants.length && commences.length ? '' : chapitre({
    id: 'titre-matchs', titre, classe: commences.length ? '' : 'chap--ouvre', intro, corps: suivants.length ? corps() : `<p class="chap__intro">${e(t.sansMatch)}</p>`,
  }));
  // de : « du PSG », « de la Ligue 1 ».
  const carte = (s, de) => `<li class="regarder-carte">
<h3 class="regarder-carte__nom"><a href="${cheminDuBar(s.bar)}">${e(s.bar.nom)}</a></h3>
<p class="regarder-carte__lieu">${e(s.bar.quartier)} · ${e(s.bar.adresse)}</p>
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
  // La liste des données structurées : chaque match que la page montre, dans son ordre (21 décembre 2026 : seulement ceux
  // qui avaient leur page, 1 sur 6 pour le PSG, 9 sur 36 pour la Ligue 1) ; l’adresse de sa page quand il en a une.
  const listeDesMatchs = (nom, matchs) => (matchs.length ? [{
    '@type': 'ItemList', name: nom, numberOfItems: matchs.length,
    itemListElement: matchs.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: nomCourt(m), ...(avecPage.has(m.slug) ? { url: adresseDe(cheminDuMatch(m)) } : {}) })),
  }] : []);
  // Ce qui suit le prochain match dans la description : combien de matchs après lui (ceux qui se jouent déjà ne comptent pas).
  const apres = (joues, prochain, un, plusieurs) => {
    const n = joues.length - joues.indexOf(prochain) - 1;
    return n ? remplir(n > 1 ? plusieurs : un, { n }) : '';
  };
  // Le nombre de matchs à venir, sous le titre de la liste, et jusqu’où vont les données : « 6 matchs d’ici le 31 janvier ».
  // matchs : ceux qui se jouent (ni reportés ni annulés), comme la description.
  // nom : le nom entier du club (« Paris Saint-Germain »), que le titre dit en court ; une fois sur la page.
  const enCompte = (matchs, suite, nom = '') => {
    const aJouer = matchs.filter((m) => !commence(m)).length;
    const dit = aJouer ? remplir(t.dIci, { matchs: accorder(aJouer, 'match', 'matchs'), jour: horizon }) : t.liens.aucun;
    return `${nom ? `${nom} : ${dit.charAt(0).toLowerCase()}${dit.slice(1)}` : dit}.${matchs.length && suite ? ` ${suite}` : ''}`;
  };
  const ajouter = (p) => {
    const { carte, image } = p.indexable ? afficheDeLaPage(p.chemin, p.apercu, { images, textes }) : { carte: null, image: null };
    sortie.push({ ...p, carte, ...(image ? { imageDePartage: image } : {}), contenu: page({ cadre, marque, avecPresse, ...p, image }) });
  };
  const titreDe = (texte) => (texte.length + ' — Baromatch'.length <= TITRE_MAX ? `${texte} — Baromatch` : texte);
  // La première description de 70 à 155 caractères ; sinon la dernière (le contrôle des pages vérifie ces bornes).
  const description = (...candidats) => candidats.find((d) => d.length >= DESCRIPTION_MIN && d.length <= DESCRIPTION_MAX) ?? candidats.at(-1);
  const nBars = (soirees) => accorder(soirees.length, 'bar');
  const sectionTrouver = (ville) => chapitre({
    id: 'titre-trouver', titre: t.titreTrouver, intro: t.chaine, corps: sommaire([
      ville && villes[ville] && [cheminDeLaVille({ cle: ville }), remplir(textes.ville.titre, { ville: villes[ville].nom }), remplir(barsDeLaVille.has(ville) ? t.ville : t.villeSansBar, { ville: villes[ville].nom })],
      [CHEMIN_DU_GUIDE, t.guide],
    ]),
  });

  // ---------- Les clubs ----------
  // Chaque club des compétitions suivies (clubs.mjs) : son nom (« PSG », « Brentford FC »), son nom complet
  // (« Paris Saint-Germain », pour ses données structurées et son insigne), son « de » et s’il est de la liste.
  for (const club of clubsAvecPage.values()) {
    const { cle } = club;
    const chemin = cheminDuClub(cle);
    const court = club.nom;
    const { nomComplet } = club;
    const matchs = aVenir.filter((m) => m.domicile.cle === cle || m.exterieur.cle === cle);
    const [commences, suivants] = [matchs.filter(commence), matchs.filter((m) => !commence(m))];
    const joues = matchs.filter((m) => !m.statut);
    const soirees = barsDe(matchs);
    // Seul un club de la liste entre dans l’index (clubs.mjs) : avec ses matchs, même sans bar.
    const indexable = club.suivi && joues.length >= MATCHS_POUR_L_INDEX;
    // « à Paris » seulement avec un vrai bar de Paris ; des bars d’ailleurs seulement : « dans un bar ».
    const aParis = soirees.some((s) => s.bar.ville.cle === 'paris');
    // Le titre dit ce qu’on cherche et ce que la page donne : « Où regarder les matchs du PSG dans un bar à Paris » avec un vrai
    // bar de Paris ; sans bar, « Prochain match du PSG : date, heure et calendrier » (jamais « où ») ; sans match à venir, « Matchs
    // du PSG : quand les regarder ». Un nom très long prend la forme courte, puis le nom seul.
    const prochain = prochainDe(joues);
    const enScene = prochain ?? joues[0];
    // Seulement un club de la liste, dont l’appli suit le championnat et toutes les coupes. Un autre joue souvent des coupes qu’elle ne suit
    // pas (la Coupe de la Ligue anglaise) : sa page garde sa première ligne d’avant.
    const question = club.suivi ? questionDuSoir({ matchs: matchsDuClub(cle, donnees.matchs), prochain, maintenant, sujet: { club: sujetDe(club.de) }, t }) : null;
    const titrePage = (soirees.length ? [...(aParis ? [t.titreBarParis, t.titreParis] : [t.titre]), t.titreCourt] : [...(prochain ? [t.titreProchain, t.titreProchainCourt] : [t.titreSansBar]), t.titreCourtSansBar])
      .map((modele) => titreDe(remplir(modele, { de: club.de, nom: court }))).concat(titreDe(court))
      .find((x) => x.length <= TITRE_MAX) ?? `${court.slice(0, TITRE_MAX - 1).trimEnd()}…`;
    // La description commence par la réponse : le prochain match, son jour, son heure ; puis ce que la page a de plus. L’agenda
    // n’est promis qu’à un club qui a le sien (la Ligue 1).
    const puis = prochain ? apres(joues, prochain, t.suiteUn, t.suite) : '';
    const leur = prochain && `${nomCourt(prochain)}, ${quandCourt(prochain)}`;
    const compter = (dit) => remplir(t.description, { n: capitale(accorder(joues.length, 'match', 'matchs')), de: club.de, bars: nBars(soirees), diffuse: soirees.length > 1 ? 'diffusent' : 'diffuse', prochain: dit });
    const desc = prochain
      ? description(
        ...(soirees.length ? [compter(leur), compter(nomCourt(prochain))]
          : puis ? [...(ligue1.has(cle) ? [t.descriptionSansBar, t.descriptionSansBarMoyenne] : [t.descriptionSansAgenda]), t.descriptionSansBarCourte].map((modele) => remplir(modele, { de: club.de, prochain: leur, suite: puis })) : []),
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
    const competitions = [...new Set(matchs.map((m) => m.competition))].map((nom) => renvoiDeLaCompetition(nom, t, { avecBars: competitionAvecBars(nom, aVenir) })).filter(Boolean);
    const suite = chapitre({ id: 'titre-suite', titre: t.titreSuite, corps: sommaire([...competitions, ['/matchs/', textes.villes.voirLaSemaine]]) });
    ajouter({
      type: 'club', cle, date: null, chemin, indexable, titre: titrePage, description: desc, barsNommes: soirees.map((s) => s.bar.id),
      apercu: { sorte: 'club', club, prochain: prochain?.heureConfirmee ? prochain : null, maintenant },
      memoire: memoireDuClub(club), piece: 'club', feuilles: [FEUILLE_DU_CLUB],
      jsonld: [
        pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc, about: { '@type': 'SportsTeam', name: nomComplet, sport: 'Football' } }),
        filDAriane(etapes),
        ...listeDesMatchs(remplir(t.titreMatchs, { de: club.de }), suivants),
        ...(soirees.length ? [listeDesBars(t.titreBars, soirees.map((s) => s.bar))] : []),
      ],
      corps: `${scene({
        classe: 'club', lum: lumiereDuClub(dessine), dedans: `${titreJustifie(affiche)}
${pileDuClub(dessine, { maintenant })}
${lesMots(enScene, enScene && remplir(t.lieu, { lieu: capitale(lieuDe(enScene)), competition: enScene.competition }), chemin, { question })}`,
      })}
${feuille({
        fil: fil(etapes),
        pages: [
          [dejaCommence(commences, rangs(commences.map((m) => rangDuClub(m, cle, lieuDe(m), { affiche: true })))),
            lesProchains({
              commences, suivants, titre: remplir(t.titreMatchs, { de: club.de }),
              intro: suivants.length ? enCompte(joues, '', nomComplet === court ? '' : nomComplet) : nomComplet === court ? '' : `${nomComplet}.`,
              corps: () => rangs(suivants.map((m) => rangDuClub(m, cle, lieuDe(m), { affiche: m === prochain }))),
            })].filter(Boolean).join('\n'),
          [joues.length > 1 && chapitre({ id: 'titre-mois', titre: t.titreMois, intro: lAutreTerrain ? remplir(aDomicile(prochain) ? t.prochainALExterieur : t.prochainADomicile, { match: nomCourt(lAutreTerrain), quand: quandCourt(lAutreTerrain) }) : '', corps: `<div class="lesmois">\n${lesMoisDuClub(joues, { cle, adresse: (m) => (avecPage.has(m.slug) ? cheminDuMatch(m) : null) })}\n</div>` }), agenda].filter(Boolean).join('\n'),
          sectionBars(soirees, club.de),
          `${suite}\n${sectionTrouver(club.ville)}`,
        ],
      })}`,
    });
  }

  // ---------- Les compétitions ----------
  for (const [nom, competition] of competitionsSuivies(t)) {
    const chemin = cheminDeLaCompetition(competition.cle);
    const matchs = aVenir.filter((m) => m.competition === nom);
    const [commences, suivants] = [matchs.filter(commence), matchs.filter((m) => !commence(m))];
    const joues = matchs.filter((m) => !m.statut);
    const indexable = joues.length >= MATCHS_POUR_L_INDEX;
    const soirees = barsDe(matchs);
    // Sans bar, dans l’index : « Ligue 1 ce week-end : programme et horaires » quand c’est vrai, « cette semaine » pour une
    // coupe d’Europe un mardi, sinon « programme des prochains matchs » (momentDesMatchs) ; jamais « où » sans un vrai bar.
    const sansBar = { weekEnd: t.titreCompetitionWeekEnd, semaine: t.titreCompetitionSemaine, prochains: t.titreCompetitionProchains };
    const aParis = soirees.some((s) => s.bar.ville.cle === 'paris');
    const titrePage = titreDe(remplir(soirees.length ? (aParis ? t.titreCompetitionParis : t.titreCompetition) : (indexable ? sansBar[momentDesMatchs(joues, maintenant)] : t.titreCompetitionSansBar), { nom: competition.nom, competition: nom }));
    const etapes = [accueil, semaine, { nom, chemin }];
    const prochain = prochainDe(joues);
    // Comme un club : le prochain match d’abord, puis ce que la page montre ; deux noms très longs, la phrase qui n’en dit aucun (une
    // description trop longue ferait refuser la page : controle.mjs).
    const puis = prochain ? apres(joues, prochain, t.suiteCompetitionUn, t.suiteCompetition) : '';
    const desc = soirees.length && joues.length
      ? remplir(t.descriptionCompetition, { n: capitale(accorder(joues.length, 'match', 'matchs')), nom: competition.nom, bars: nBars(soirees), diffuse: soirees.length > 1 ? 'diffusent' : 'diffuse' })
      : puis ? description(...[t.descriptionCompetitionSansBar, t.descriptionCompetitionCourte, t.descriptionCompetitionSansMatch].map((modele) => remplir(modele, { nom: competition.nom, prochain: `${nomCourt(prochain)}, ${quandCourt(prochain)}`, suite: puis })))
        : remplir(t.descriptionCompetitionSansMatch, { nom: competition.nom });
    // Tous les matchs ont commencé : la scène montre celui qui se joue.
    const enScene = prochain ?? joues[0];
    const question = questionDuSoir({ matchs: matchsDeLaCompetition(nom, donnees.matchs), prochain, maintenant, sujet: { competition: nom }, t });
    // Les clubs de cette compétition qui ont leur page (clubs.mjs), dans l’ordre de leur nom, chacun vers la sienne, avec
    // son disque (21 décembre 2026), celui de ses matchs (son insigne, insigne.mjs ; aucun pour un club inconnu).
    const dansLesMatchs = new Map(matchs.flatMap((m) => [m.domicile, m.exterieur]).map((club) => [club.cle, club]));
    const lesClubs = [...new Set(matchs.flatMap((m) => [m.domicile.cle, m.exterieur.cle]))].map((cle) => clubsAvecPage.get(cle)).filter(Boolean)
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.cle.localeCompare(b.cle));
    // Sous chaque club, le jour de son prochain match dans cette compétition, comme sur la page en anglais. (Le nombre de ses matchs se lisait
    // de travers : « 4 matchs » ici, « 6 matchs » sur la page du club, toutes compétitions comprises. Le jury, 22 décembre 2026.)
    const parDate = joues.toSorted((x, y) => x.debut - y.debut);
    const sonProchain = (c) => parDate.find((m) => m.domicile.cle === c.cle || m.exterieur.cle === c.cle);
    const sectionClubs = lesClubs.length ? chapitre({
      id: 'titre-clubs', titre: remplir(t.titreClubs, { nom: competition.nom }), corps: `<ul class="ecurie">
${lesClubs.map((c) => `<li><a href="${cheminDuClub(c.cle)}">${insigne(dansLesMatchs.get(c.cle) ?? c, { taille: TAILLES.liste, fond: FOND_DES_PAGES })}<b>${e(c.nom)}</b>${sonProchain(c) ? ` <small>${e(dateCourte(sonProchain(c).debut))}</small>` : ''}</a></li>`).join('\n')}
</ul>`,
    }) : '';
    const programme = parJour(suivants);
    const lesJoursSuivants = programme.suite && chapitre({ id: 'titre-jours', titre: t.titreJours, classe: 'les-jours', corps: programme.suite });
    // Une seule ligne, même pour « de la Ligue des champions » : la table a besoin de la place.
    const deLa = lignesDuNom(`de ${competition.nom}`, { seule: 9 });
    const affiche = soirees.length ? [[t.affiche.ou], ...deLa, [t.affiche.bar, 'lieu']] : [[t.affiche.matchs], ...deLa];
    ajouter({
      type: 'competition', cle: competition.cle, date: null, chemin, indexable, titre: titrePage, description: desc, barsNommes: soirees.map((s) => s.bar.id),
      apercu: { sorte: 'competition', nom, matchs: joues, maintenant },
      piece: 'competition', feuilles: [FEUILLE_DU_CLUB],
      jsonld: [
        pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc }),
        filDAriane(etapes),
        ...listeDesMatchs(remplir(t.titreMatchsCompetition, { nom: competition.nom }), suivants),
        ...(soirees.length ? [listeDesBars(t.titreBars, soirees.map((s) => s.bar))] : []),
      ],
      corps: `${scene({
        classe: 'competition', lum: enScene ? lumiereDuMatch(enScene) : '', dedans: `${titreJustifie(affiche)}
${enScene ? etalDeLaCompetition(joues, enScene, { titre: remplir(t.titreClubs, { nom: competition.nom }), adresse: (c) => (clubsAvecPage.has(c.cle) ? cheminDuClub(c.cle) : null), reste: leReste(enScene, 'etal__reste') }) : cartonDeLaCompetition(nom, { maintenant })}
${lesMots(enScene, '', chemin, { surLaTable: true, question })}`,
      })}
${feuille({
        fil: fil(etapes),
        // Le mur tient les deux pages du programme ; puis les jours suivants d’un côté, la liste d’attente de l’autre (« Trouver un
        // bar » va sous la plus courte) ; les clubs ferment la page, sur toute sa largeur. Beaucoup de jours : ils tiennent les deux
        // pages, les clubs vont en face de la liste d’attente, et « Trouver un bar » ferme la page.
        corps: [
          surLesDeuxPages([dejaCommence(commences, parJour(commences).mur),
            lesProchains({
              commences, suivants, titre: remplir(t.titreMatchsCompetition, { nom: competition.nom }),
              intro: joues.length ? enCompte(joues, competition.phrase) : competition.phrase, corps: () => programme.mur,
            })].filter(Boolean).join('\n')),
          ...(programme.plis >= PLIS_SUR_DEUX_PAGES
            ? [surLesDeuxPages(lesJoursSuivants), pageDeLaFeuille(sectionBars(soirees, `de ${competition.nom}`)), ...(sectionClubs ? [pageDeLaFeuille(sectionClubs), surLesDeuxPages(sectionTrouver('paris'))] : [pageDeLaFeuille(sectionTrouver('paris'))])]
            : [pageDeLaFeuille([lesJoursSuivants, programme.plis < 5 && sectionTrouver('paris')].filter(Boolean).join('\n')),
              pageDeLaFeuille([sectionBars(soirees, `de ${competition.nom}`), programme.plis >= 5 && sectionTrouver('paris')].filter(Boolean).join('\n')),
              sectionClubs && surLesDeuxPages(sectionClubs)]),
        ].filter(Boolean).join('\n'),
      })}`,
    });
  }
  return sortie;
};

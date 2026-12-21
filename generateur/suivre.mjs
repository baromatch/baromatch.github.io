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
import { adresseACopier, cheminDuCalendrier, clubsDeLigue1, lienVersLAgenda, webcalDe } from './agenda.mjs';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { DUREE_MATCH_MS } from './donnees.mjs';
import { quandOuTableau } from './tableau.mjs';
import { appel, corpsEnDeuxColonnes, enAttenteDesBars, fil, FOND_DES_PAGES, insignesDeLEnTete, ligneDeListe, ligneDeMatch, page, quand, quoi, statutDuMatch, tuTiensUnBar } from './gabarits.mjs';
import { insigne, TAILLES } from './insigne.mjs';
import { clubsDesPages, memoireDuClub } from './clubs.mjs';
import { heureDeParis, jourDeParis, jourEnLettres } from './heure.mjs';
import { adresseDe, cheminDeLaVille, cheminDuBar, cheminDuMatch, filDAriane, listeDesBars, pageWeb } from './jsonld.mjs';
import { afficheDeLaPage } from './partage.mjs';
import { accorder, capitale, echapper as e } from './texte.mjs';

export const TEXTES_SUIVRE = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'suivre.json'), 'utf8'));
export const cheminDuClub = (cle) => `/matchs/club/${cle}/`;
export const cheminDeLaCompetition = (cle) => `/matchs/competition/${cle}/`;
// Le guide écrit à la main : comment trouver un bar qui diffuse le match.
export const CHEMIN_DU_GUIDE = '/trouver-un-bar-qui-diffuse-le-match.html';
// En dessous, une page mince : noindex.
export const MATCHS_POUR_L_INDEX = 2;

// Le moment des prochains matchs d’une compétition, à Paris, pour son titre (21 décembre 2026) : « weekEnd » quand au
// moins deux de ses matchs se jouent d’ici la fin du week-end, du vendredi au dimanche ; sinon « semaine » quand au
// moins deux se jouent d’ici dimanche ; sinon « prochains ». Deux au moins : le titre dit « les matchs ». La trêve n’a
// pas de week-end : le titre ne le promet que s’il est vrai, et le robot le refait à chaque passage.
const JOUR_MS = 86_400_000;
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
// La page d’un club, ou d’une compétition, montre-t-elle au moins un vrai bar ? Son titre et les liens vers elle ne
// disent « où » qu’alors.
export const clubAvecBars = (cle, aVenir) => barsDe(matchsDuClub(cle, aVenir)).length > 0;
export const competitionAvecBars = (nom, aVenir) => barsDe(matchsDeLaCompetition(nom, aVenir)).length > 0;

// Le lien vers la page d’un club (club : son entrée de clubsDesPages ; rien, pour un club sans page : pas de lien), ou
// de la compétition d’un match (pages.mjs : la page d’un match y mène).
// avecBars : la page montre un vrai bar (clubAvecBars, competitionAvecBars) ; le lien dit alors « et où les voir ».
export const lienDuClub = (club, t = TEXTES_SUIVRE, { avecBars = false } = {}) => (club
  ? `<a href="${cheminDuClub(club.cle)}">${e(remplir(avecBars ? t.lienDuClub : t.lienDuClubSansBar, { de: club.de }))}</a>` : null);
export const lienDeLaCompetition = (nom, t = TEXTES_SUIVRE, { avecBars = false } = {}) => (t.competitions[nom]
  ? `<a href="${cheminDeLaCompetition(t.competitions[nom].cle)}">${e(remplir(avecBars ? t.lienDeLaCompetition : t.lienDeLaCompetitionSansBar, { nom: t.competitions[nom].nom }))}</a>` : null);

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
  const enCoursOuAVenir = (m) => m.debut + DUREE_MATCH_MS > maintenant;
  const aVenir = donnees.matchs.filter(enCoursOuAVenir).sort((a, b) => a.debut - b.debut || a.slug.localeCompare(b.slug));
  const avecPage = new Set(pages.filter((p) => p.type === 'match' && p.partage).map((p) => p.cle));
  const accueil = { nom: textes.fil.accueil, chemin: '/' };
  const semaine = { nom: textes.fil.semaine, chemin: '/matchs/' };
  const ligue1 = new Set(clubsDeLigue1(donnees.matchs).map((c) => c.cle));
  const sortie = [];
  // Les villes où Baromatch a de vrais bars publiés.
  const barsDeLaVille = new Set(donnees.bars.map((b) => b.ville.cle));
  // Aucun bar publié sur Baromatch : la page le dit juste sous sa tête (enAttenteDesBars), à la place de la section des
  // bars, et aucune ligne ne répète « Pas encore de bar ».
  const sansAucunBar = donnees.bars.length === 0;
  const premiers = sansAucunBar ? `${enAttenteDesBars(marque, textes, { note: true })}\n` : '';

  const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
  const quandCourt = (m) => (m.heureConfirmee ? `${jourEnLettres(m.debut)} à ${heureDeParis(m.debut)}` : `${jourEnLettres(m.debut)}, heure à confirmer`);
  // Ce qu’on sait d’un match dans la liste : son statut, ou le vrai nombre de ses vrais bars (vers leurs villes).
  const etatDuMatch = (m) => statutDuMatch(m, textes) || (sansAucunBar ? ''
    : ` · <span class="regarder-compte">${m.soirees.length ? e(accorder(m.soirees.length, 'bar')) : e(textes.semaine.pasDeBar)}</span>`);
  const ligne = (m) => `    ${ligneDeMatch(m, { avecPage: avecPage.has(m.slug), suite: etatDuMatch(m) })}`;
  // de : « du PSG », « de la Ligue 1 ».
  const carte = (s, de) => `    <li class="regarder-carte">
      <h3 class="regarder-carte__nom"><a href="${cheminDuBar(s.bar)}">${e(s.bar.nom)}</a></h3>
      <p class="regarder-carte__lieu">${e(s.bar.quartier)} · ${e(s.bar.adresse)}</p>
      <p class="regarder-carte__suite">${e(remplir(t.prochaineSoiree, { de }))} ${avecPage.has(s.match.slug) ? `<a href="${cheminDuMatch(s.match)}">${e(nomCourt(s.match))}</a>` : e(nomCourt(s.match))}, ${quand(s.match)}.</p>
    </li>`;
  const sectionBars = (soirees, de, tete = false) => (sansAucunBar ? '' : `<section class="regarder-section" aria-labelledby="titre-bars">
  <h2 id="titre-bars">${e(t.titreBars)}</h2>
${soirees.length ? `  <p class="regarder-compte">${e(remplir(t.barsEnCompte, { bars: accorder(soirees.length, 'bar') }))}</p>
  <ul class="regarder-cartes">
${soirees.map((s) => carte(s, de)).join('\n')}
  </ul>` : `  <p class="regarder-vide">${e(t.sansBar)}</p>
  ${tuTiensUnBar(textes)}`}
  ${appel(marque, textes, { fermee: !tete })}
</section>\n`);
  // liens : les pages des compétitions de ces matchs (sur la page d’un club). parJour (la page d’une compétition) : un
  // titre par jour et, sous lui, l’heure seule et sans la compétition, qui est celle de la page (21 décembre 2026 : 36
  // lignes redisaient leur jour et « · Ligue 1 »). La phrase qui redisait les heures de coup d’envoi, déjà écrites sur
  // chaque ligne, est partie.
  const sectionMatchs = (titreSection, matchs, liens = [], { parJour = false } = {}) => {
    const jours = [];
    for (const m of matchs) {
      const jour = capitale(jourEnLettres(m.debut));
      if (jours.at(-1)?.jour !== jour) jours.push({ jour, matchs: [] });
      jours.at(-1).matchs.push(m);
    }
    const ligneDuJour = (m) => `    ${ligneDeMatch(m, { avecPage: avecPage.has(m.slug), suite: etatDuMatch(m), heureSeule: true, sansCompetition: true })}`;
    const liste = parJour
      ? jours.map(({ jour, matchs: duJour }) => `  <h3 class="regarder-jour">${e(jour)}</h3>
  <ul class="regarder-matchs">
${duJour.map(ligneDuJour).join('\n')}
  </ul>`).join('\n')
      : `  <ul class="regarder-matchs">
${matchs.map(ligne).join('\n')}
  </ul>`;
    return `<section class="regarder-section" aria-labelledby="titre-matchs">
  <h2 id="titre-matchs">${e(titreSection)}</h2>
${matchs.length ? liste : `  <p>${e(t.sansMatch)}</p>`}${liens.map((lien) => `\n  <p class="regarder-suite">${lien}</p>`).join('')}
</section>`;
  };
  // La liste des données structurées : chaque match que la page montre, dans son ordre (21 décembre 2026 : seulement ceux
  // qui avaient leur page, 1 sur 6 pour le PSG, 9 sur 36 pour la Ligue 1) ; l’adresse de sa page quand il en a une.
  const listeDesMatchs = (nom, matchs) => (matchs.length ? [{
    '@type': 'ItemList', name: nom, numberOfItems: matchs.length,
    itemListElement: matchs.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: nomCourt(m), ...(avecPage.has(m.slug) ? { url: adresseDe(cheminDuMatch(m)) } : {}) })),
  }] : []);
  // Le nombre de matchs à venir et le dernier jour qu’ils atteignent : « 4 matchs au programme de Baromatch, jusqu’au
  // dimanche 8 novembre ».
  // matchs : ceux qui se jouent (ni reportés ni annulés), comme la description.
  const chapeau = (modele, matchs, soirees) => (matchs.length
    ? remplir(modele, { n: capitale(accorder(matchs.length, 'match', 'matchs')), jour: jourEnLettres(matchs.at(-1).debut), bars: soirees.length ? t.chapeauBars : '' })
    : t.chapeauSansMatch);
  const ajouter = (p) => {
    const { carte, image } = p.indexable ? afficheDeLaPage(p.chemin, p.apercu, { images, textes }) : { carte: null, image: null };
    sortie.push({ ...p, carte, ...(image ? { imageDePartage: image } : {}), contenu: page({ cadre, marque, avecPresse, ...p, image }) });
  };
  const titreDe = (texte) => (texte.length + ' — Baromatch'.length <= TITRE_MAX ? `${texte} — Baromatch` : texte);
  // La première description de 70 à 155 caractères ; sinon la dernière (le contrôle des pages vérifie ces bornes).
  const description = (...candidats) => candidats.find((d) => d.length >= DESCRIPTION_MIN && d.length <= DESCRIPTION_MAX) ?? candidats.at(-1);
  const nBars = (soirees) => accorder(soirees.length, 'bar');
  const sectionTrouver = (ville) => {
    const guide = ville && villes[ville] ? `  <p>${e(remplir(barsDeLaVille.has(ville) ? t.ville : t.villeSansBar, { ville: villes[ville].nom }))} <a href="${cheminDeLaVille({ cle: ville })}">${e(remplir(textes.ville.titre, { ville: villes[ville].nom }))}</a></p>\n` : '';
    return `<section class="regarder-section" aria-labelledby="titre-trouver">
  <h2 id="titre-trouver">${e(t.titreTrouver)}</h2>
${guide}  <p>${e(t.chaine)}</p>
  <p class="regarder-suite"><a href="${CHEMIN_DU_GUIDE}">${e(t.guide)}</a></p>
</section>`;
  };

  // ---------- Les clubs ----------
  // Chaque club des compétitions suivies (clubs.mjs) : son nom (« PSG », « Brentford FC »), son nom complet
  // (« Paris Saint-Germain », pour ses données structurées et son insigne), son « de » et s’il est de la liste.
  for (const club of clubsAvecPage.values()) {
    const { cle } = club;
    const chemin = cheminDuClub(cle);
    const court = club.nom;
    const { nomComplet } = club;
    const matchs = aVenir.filter((m) => m.domicile.cle === cle || m.exterieur.cle === cle);
    const joues = matchs.filter((m) => !m.statut);
    const soirees = barsDe(matchs);
    // Seul un club de la liste entre dans l’index (clubs.mjs) : avec ses matchs, même sans bar.
    const indexable = club.suivi && joues.length >= MATCHS_POUR_L_INDEX;
    // « à Paris » seulement avec un vrai bar de Paris ; des bars d’ailleurs seulement : « dans un bar ».
    const aParis = soirees.some((s) => s.bar.ville.cle === 'paris');
    // Un club suivi, dans l’index, sans bar : le titre dit ce qu’on cherche et ce que la page donne, « Prochain match du
    // PSG : date et heure (heure de Paris) » (21 décembre 2026) ; jamais « où » sans un vrai bar.
    const h1 = remplir(soirees.length ? (aParis ? t.titreParis : t.titre) : (indexable ? t.titreProchain : t.titreSansBar), { de: club.de });
    // Un nom très long (« Real Racing Club de Santander ») : le titre de la page prend la forme courte, puis le nom seul.
    const titrePage = [titreDe(h1), titreDe(remplir(soirees.length ? t.titreCourt : t.titreCourtSansBar, { nom: court })), titreDe(court)]
      .find((x) => x.length <= TITRE_MAX) ?? `${court.slice(0, TITRE_MAX - 1).trimEnd()}…`;
    const prochain = joues[0];
    const desc = prochain
      ? description(
        remplir(soirees.length ? t.description : t.descriptionSansBar, { n: capitale(accorder(joues.length, 'match', 'matchs')), de: club.de, bars: nBars(soirees), diffuse: soirees.length > 1 ? 'diffusent' : 'diffuse', prochain: `${nomCourt(prochain)}, ${quandCourt(prochain)}` }),
        remplir(soirees.length ? t.description : t.descriptionSansBar, { n: capitale(accorder(joues.length, 'match', 'matchs')), de: club.de, bars: nBars(soirees), diffuse: soirees.length > 1 ? 'diffusent' : 'diffuse', prochain: nomCourt(prochain) }),
        remplir(t.descriptionCourte, { de: club.de, prochain: nomCourt(prochain) }),
      )
      : remplir(t.descriptionSansMatch, { de: club.de });
    const etapes = [accueil, semaine, { nom: court, chemin }];
    const agenda = ligue1.has(cle) ? `<section class="regarder-section" aria-labelledby="titre-agenda">
  <h2 id="titre-agenda">${e(remplir(t.agenda, { de: club.de }))}</h2>
  <p>${e(remplir(t.agendaTexte, { de: club.de }))}</p>
  <p class="regarder-agenda"><a class="regarder-agenda__bouton" href="${webcalDe(cle)}">${e('S’abonner')}<span class="visuellement-cache"> : ${e(court)}</span></a></p>
  ${adresseACopier(adresseDe(cheminDuCalendrier(cle)), court)}
  ${lienVersLAgenda()}
</section>\n` : '';
    const competitions = [...new Set(matchs.map((m) => m.competition))].map((nom) => lienDeLaCompetition(nom, t, { avecBars: competitionAvecBars(nom, aVenir) })).filter(Boolean);
    ajouter({
      type: 'club', cle, date: null, chemin, indexable, titre: titrePage, description: desc, barsNommes: soirees.map((s) => s.bar.id),
      apercu: { sorte: 'club', club, prochain: prochain?.heureConfirmee ? prochain : null, maintenant },
      memoire: memoireDuClub(club),
      jsonld: [
        pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc, about: { '@type': 'SportsTeam', name: nomComplet, sport: 'Football' } }),
        filDAriane(etapes),
        ...listeDesMatchs(remplir(t.titreMatchs, { de: club.de }), matchs),
        ...(soirees.length ? [listeDesBars(t.titreBars, soirees.map((s) => s.bar))] : []),
      ],
      corps: `${fil(etapes, { court: true })}
<header class="regarder-tete">
${insignesDeLEnTete({ cle, nom: nomComplet, ...(club.slug ? { slug: club.slug } : {}) })}  <p class="regarder-surtitre">${e(t.surtitreClub)}</p>
  <h1 class="regarder-titre">${e(h1)}</h1>
${quoi(textes.match, { ouverte: marque.appli?.ouverte, cible: '/#attente' })}  <p class="regarder-chapeau">${e(chapeau(t.chapeauClub, joues, soirees))}</p>
${prochain ? quandOuTableau(e(remplir(t.prochain, { match: `${prochain.domicile.nom} – ${prochain.exterieur.nom}`, quand: quandCourt(prochain), competition: prochain.competition, lieu: prochain.domicile.cle === cle ? t.domicile : t.exterieur })), prochain, { maintenant, objet: true, decompte: true }) : ''}</header>
${corpsEnDeuxColonnes({ histoire: `${sansAucunBar ? `${enAttenteDesBars(marque, textes, { note: true, tete: true })}\n` : ''}${sectionBars(soirees, club.de, true)}${agenda}${sectionTrouver(club.ville)}`.trimEnd(), liste: sectionMatchs(remplir(t.titreMatchs, { de: club.de }), matchs, competitions) })}
<p class="regarder-retour"><a href="/matchs/">${e(textes.villes.voirLaSemaine)}</a></p>`,
    });
  }

  // ---------- Les compétitions ----------
  for (const [nom, competition] of competitionsSuivies(t)) {
    const chemin = cheminDeLaCompetition(competition.cle);
    const matchs = aVenir.filter((m) => m.competition === nom);
    const joues = matchs.filter((m) => !m.statut);
    const indexable = joues.length >= MATCHS_POUR_L_INDEX;
    const soirees = barsDe(matchs);
    // Sans bar, dans l’index : « Ligue 1 ce week-end : les matchs et l’heure » quand c’est vrai, « cette semaine »
    // pour une coupe d’Europe un mardi, sinon « les prochains matchs » (momentDesMatchs) ; jamais « où » sans un vrai bar.
    const sansBar = { weekEnd: t.titreCompetitionWeekEnd, semaine: t.titreCompetitionSemaine, prochains: t.titreCompetitionProchains };
    const h1 = remplir(soirees.length ? t.titreCompetition : (indexable ? sansBar[momentDesMatchs(joues, maintenant)] : t.titreCompetitionSansBar), { nom: competition.nom, competition: nom });
    const titrePage = titreDe(h1);
    const desc = joues.length
      ? remplir(soirees.length ? t.descriptionCompetition : t.descriptionCompetitionSansBar, { n: capitale(accorder(joues.length, 'match', 'matchs')), nom: competition.nom, bars: nBars(soirees), diffuse: soirees.length > 1 ? 'diffusent' : 'diffuse' })
      : remplir(t.descriptionCompetitionSansMatch, { nom: competition.nom });
    const etapes = [accueil, semaine, { nom, chemin }];
    // Les clubs de cette compétition qui ont leur page (clubs.mjs), dans l’ordre de leur nom, chacun vers la sienne, avec
    // son disque (21 décembre 2026), celui de ses matchs (son insigne, insigne.mjs ; aucun pour un club inconnu).
    const dansLesMatchs = new Map(matchs.flatMap((m) => [m.domicile, m.exterieur]).map((club) => [club.cle, club]));
    const lesClubs = [...new Set(matchs.flatMap((m) => [m.domicile.cle, m.exterieur.cle]))].map((cle) => clubsAvecPage.get(cle)).filter(Boolean)
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.cle.localeCompare(b.cle));
    const sectionClubs = lesClubs.length ? `<section class="regarder-section" aria-labelledby="titre-clubs">
  <h2 id="titre-clubs">${e(remplir(t.titreClubs, { nom: competition.nom }))}</h2>
  <ul class="regarder-matchs">
${lesClubs.map((c) => `    ${ligneDeListe(e(c.nom), cheminDuClub(c.cle), e(remplir(t.clubDeLaCompetition, { n: aVenirDe(joues.filter((m) => m.domicile.cle === c.cle || m.exterieur.cle === c.cle).length, t), nom })), insigne(dansLesMatchs.get(c.cle) ?? c, { taille: TAILLES.liste, fond: FOND_DES_PAGES }))}`).join('\n')}
  </ul>
</section>\n` : '';
    ajouter({
      type: 'competition', cle: competition.cle, date: null, chemin, indexable, titre: titrePage, description: desc, barsNommes: soirees.map((s) => s.bar.id),
      apercu: { sorte: 'competition', nom, matchs: joues, maintenant },
      jsonld: [
        pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc }),
        filDAriane(etapes),
        ...listeDesMatchs(remplir(t.titreMatchsCompetition, { nom: competition.nom }), matchs),
        ...(soirees.length ? [listeDesBars(t.titreBars, soirees.map((s) => s.bar))] : []),
      ],
      corps: `${fil(etapes)}
<header class="regarder-tete">
  <p class="regarder-surtitre">${e(t.surtitreCompetition)}</p>
  <h1 class="regarder-titre">${e(h1)}</h1>
  <p class="regarder-chapeau">${e(chapeau(t.chapeauCompetition, joues, soirees))}</p>
  <p class="regarder-chapeau">${e(competition.phrase)}</p>
${joues[0] ? quandOuTableau(e(remplir(t.prochainCompetition, { match: `${joues[0].domicile.nom} – ${joues[0].exterieur.nom}`, quand: quandCourt(joues[0]) })), joues[0], { maintenant, objet: true }) : ''}</header>
${premiers}${sectionMatchs(remplir(t.titreMatchsCompetition, { nom: competition.nom }), matchs, [], { parJour: true })}
${sectionBars(soirees, `de ${competition.nom}`)}${sectionClubs}${sectionTrouver(null)}
<p class="regarder-retour"><a href="/matchs/">${e(textes.villes.voirLaSemaine)}</a></p>`,
    });
  }
  return sortie;
};

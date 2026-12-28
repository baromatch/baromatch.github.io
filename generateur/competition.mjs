// La page d’une compétition, la même en français (suivre.mjs, /matchs/competition/…) et en anglais (anglais.mjs, /en/…) : au premier écran, la
// journée qui vient en mots, une ligne par match ; dessous, ce qui se joue d’ici elle, son mur d’affiches, « Où les regarder », le calendrier en
// plis, et ses clubs, chacun avec son prochain match. Les mêmes morceaux, dans le même ordre ; chaque langue a ses mots (suivre.json, et le bloc
// « competition » d’en.json, aux mêmes clés), ses noms de clubs et ses liens (langue.mjs, VOIX). Ce qui est « la journée » et ce qui est vrai un
// lundi ou un soir de match se décide dans journee.mjs ; ce que la page en dit, ici, une fois pour les deux langues.
import { TITRE_MAX } from './bornes.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { HEURE_MS, JOUR_MS } from './donnees.mjs';
import { FOND_DES_PAGES } from './gabarits.mjs';
import { estFerie, heureDuJour, jourDeParis, joursEntre } from './heure.mjs';
import { insigne, paireDInsignes, TAILLES } from './insigne.mjs';
import { apresUneTreve, desJours, enHaut, horaires, horairesEnTexte, laJournee, lAnnonce, lesDates, leTour, lHeurePleine, semaineDe, weekEndsDeCoupe, weekEndSansMatch } from './journee.mjs';
import { debutDe } from './jsonld.mjs';
import { VOIX } from './langue.mjs';
import { questionDuSoir } from './question-du-soir.mjs';
import { CHAMPIONNATS, chapitre, etatDuMatch, plisEnDeux, rangDuMatch, rangs, SANS_EXTRAIT, sommaire } from './scene.mjs';
import { capitale, echapper as e } from './texte.mjs';
import { lignesDuNom } from './titre.mjs';

// Le mur d’affiches porte une journée de championnat (9 ou 10 matchs), et le premier soir d’une coupe d’Europe.
const JOURNEE_OUVERTE = 9;
// Avant 17 h, un bar du soir est souvent fermé ; après 20 h 30, le match finit tard (deux heures environ, mi-temps comprise).
const LE_SOIR = 17;
const TARD = '20:30';
const UN_MATCH_MS = 2 * HEURE_MS;
// Un jour sans match, le premier écran d’un téléphone porte treize lignes et le bouton : une journée de championnat entière (neuf ou dix matchs) ;
// deux soirs de Ligue des champions, le premier et le début du second, puis « et 5 autres matchs », vers la feuille, qui les a tous. Un jour de
// match, tous y sont, et le bouton descend s’il le faut. Une coupe dont l’appli n’a que quelques matchs tient d’un seul tenant, jusque-là.
const LIGNES = 13;
// À partir de là, les lignes se serrent sur un petit écran (competition.css, .horaires--serre).
const BEAUCOUP = 11;
// Les clubs d’un championnat : ceux qui y jouent, ou y ont joué, ces deux derniers mois ; après l’été, ceux de la saison qui vient, et eux seuls.
const DEUX_MOIS_MS = 60 * JOUR_MS;
const UN_ETE = 45;
// Les matchs que la description d’un tour nomme, les plus attendus d’abord.
const PHARES = 3;
// La Ligue 1 et la Bundesliga, les plus petites des compétitions suivies.
const CLUBS_AU_MOINS = 18;
// Les mois, en court, sous un club.
const MOIS_COURTS = { janvier: 'janv.', février: 'févr.', avril: 'avr.', juillet: 'juil.', septembre: 'sept.', octobre: 'oct.', novembre: 'nov.', décembre: 'déc.' };
const insecable = (texte) => texte.replaceAll(' ', '\u00a0');
const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const lesDeux = (m) => [m.domicile, m.exterieur];
const aJouer = (matchs) => matchs.filter((m) => !m.statut);
// Une coupe d’Europe dont l’appli n’a que les matchs des clubs français (la Ligue Europa), ou presque : un match sans eux, ajouté un jour, ne fait pas
// la soirée entière. La page le dit, et ne se donne pas pour toute la compétition. francais : les clés des clubs de Ligue 1.
export const nAQueLesFrancais = (matchs, francais) => matchs.filter((m) => lesDeux(m).some(({ cle }) => francais.has(cle))).length * 4 > matchs.length * 3;
// Un tour à élimination (« les 16es de finale ») est le nom qu’on tape : il va dans le titre. Une journée numérotée, seulement devant ses dates.
const aElimination = (tour) => Boolean(tour) && /finale/i.test(tour.fr);
const sansArticle = (nom) => nom.replace(/^(?:les|la|le) /, '');
const deLArticle = (nom) => nom.replace(/^les /, 'des ').replace(/^le /, 'du ').replace(/^la /, 'de la ');

// Des phrases, chacune en un ou plusieurs bouts ([ce qui se lit, son HTML]), sur des rangées de RANGEE signes au plus : la coupe est la même sur
// chaque téléphone et dans chaque police, et le premier écran ne bouge pas quand celle du site arrive (competition.css, .rangee). Une phrase trop
// longue se coupe entre deux bouts, et garde ses rangées pour elle ; deux phrases qui tiennent ensemble en partagent une.
const RANGEE = 47;
const serrer = (bouts) => bouts.reduce((rangees, [lu, html = e(lu)]) => {
  const [avant, avantHtml] = rangees.at(-1) ?? [''];
  return avant && avant.length + 1 + lu.length <= RANGEE ? [...rangees.slice(0, -1), [`${avant} ${lu}`, `${avantHtml} ${html}`]] : [...rangees, [lu, html]];
}, []);
const enRangees = (phrases) => {
  const rangees = [];
  for (const siennes of phrases.map(serrer)) {
    const entiere = siennes.length === 1;
    const derniere = rangees.at(-1);
    if (entiere && derniere?.entiere) rangees.splice(-1, 1, ...serrer([derniere.bout, ...siennes]).map((bout) => ({ bout, entiere })));
    else rangees.push(...siennes.map((bout) => ({ bout, entiere })));
  }
  return rangees.map(({ bout: [, html] }) => `<span class="rangee">${html}</span>`).join(' ');
};

// t : les textes de la langue (« leProchain », « ceSoir », « journee »). avecPage(m) : ce match a sa page dans cette langue. statutDe(m) :
// « Reporté », ou rien. combienDeBars(m) : les bars qui l’annoncent ; barsDuMatch(m) : ce nombre en mots, ou rien. depuis(m) : « Commencé à
// 21:00 ». suivis : les clubs que l’on suit d’abord, du plus suivi au moins suivi (leurs clés). leClub(club) : son nom après « chez » (« l’Inter »).
// versLaCompetition(nom) : la page d’une autre compétition dans cette langue, ou rien.
export const morceauxDUneCompetition = ({ langue = 'fr', t, maintenant, avecPage, statutDe, combienDeBars, barsDuMatch, depuis, suivis, leClub, versLaCompetition = () => null }) => {
  const tj = t.journee;
  const voix = VOIX[langue];
  const commence = (m) => etatDuMatch(m, maintenant) === 'commence';
  const estDuJour = (m) => joursEntre(maintenant, m.debut) === 0;
  const nomDuMatch = (m) => `${m.domicile.court}${voix.entre}${m.exterieur.court}`;
  const heureDe = (m) => (m.heureConfirmee ? voix.heure(m.debut) : tj.aConfirmer);
  const semaine = (m) => voix.jour(m.debut).split(' ')[0];
  const quandDe = (m, jour = voix.jour(m.debut)) => `${jour}${m.heureConfirmee ? tj.a : ', '}${heureDe(m)}`;
  // Un jour, dans une phrase : « samedi » s’il vient dans les six jours, « samedi 16 janvier » plus loin (le 8 janvier, « samedi » serait demain) ;
  // le jour même, « ce soir » ou « aujourd’hui ». Ces mots ne valent qu’aujourd’hui : ils restent hors de l’extrait d’un moteur.
  const enClair = (m, langueDite = langue) => {
    const mots = langueDite === langue ? tj : { ceSoir: 'ce soir', aujourdhui: 'aujourd’hui' };
    if (estDuJour(m)) return heureDuJour(m.debut) < LE_SOIR ? mots.aujourdhui : mots.ceSoir;
    const jour = VOIX[langueDite].jour(m.debut);
    return joursEntre(maintenant, m.debut) < 7 ? jour.split(' ')[0] : jour;
  };
  const compter = (n) => insecable(`${n} ${(langue === 'fr' ? n < 2 : n === 1) ? tj.match : tj.matchs}`);
  // « 7 matchs mercredi », « 10 matchs mardi et mercredi », « 10 matchs de mardi à jeudi » : cette semaine. modeles : une autre phrase, aux mêmes jours.
  const auxJours = (matchs, modeles = tj.aux) => {
    const jours = desJours(matchs).map(({ matchs: [m] }) => semaine(m));
    return remplir(modeles[['unJour', 'deuxJours'][jours.length - 1] ?? 'jours'], { matchs: compter(matchs.length), debut: jours[0], fin: jours.at(-1) });
  };
  const rangsSuivis = (m) => lesDeux(m).map(({ cle }) => suivis.indexOf(cle)).filter((i) => i >= 0);
  const estSuivi = (m) => rangsSuivis(m).length > 0;
  // Dans l’ordre des coups d’envoi ; à la même minute, les clubs que l’on suit d’ici d’abord (« Lille – Slovan Bratislava » avant « AEK
  // Athènes – Rome »).
  const dansLOrdre = (matchs) => matchs.toSorted((a, b) => a.debut - b.debut || Math.min(...rangsSuivis(a), suivis.length) - Math.min(...rangsSuivis(b), suivis.length) || a.slug.localeCompare(b.slug));
  // Les plus attendus d’ici : deux clubs suivis d’abord, puis l’ordre de la liste (le PSG en tête).
  const lesPlusSuivis = (matchs) => matchs.toSorted((a, b) => rangsSuivis(b).length - rangsSuivis(a).length || Math.min(...rangsSuivis(a), suivis.length) - Math.min(...rangsSuivis(b), suivis.length) || a.debut - b.debut);

  // ---------- Une ligne, une affiche, un pli ----------
  const ligneDuJour = (m) => rangDuMatch(m, { avecPage: avecPage(m), sousUnJour: true, sansCompetition: true, suite: statutDe(m) || barsDuMatch(m).trim(), langue });
  // Le jour en très grand : « Samedi 2 janvier », « Saturday 2 January ».
  const laDate = ([m]) => {
    const [semaine, numero, mois] = voix.jour(m.debut).split(' ');
    return `<h3 class="regarder-jour date"><span>${e(capitale(semaine))}</span> <b>${enHaut(numero)}</b> <span>${e(mois)}</span></h3>`;
  };
  // Une petite affiche (deux-encres.mjs), à l’écart de sept jours : la page ne change pas chaque jour. Dessous : depuis quand le match se joue
  // (son affiche est en éclipse, comme sur « Ce soir »), ou ses bars quand il en a.
  const uneAffiche = (m) => {
    const dit = commence(m) ? `<span${SANS_EXTRAIT}>${e(depuis(m))}</span>` : combienDeBars(m) ? barsDuMatch(m).trim() : '';
    const affiche = afficheDuMatch(m, { niveau: 'span', jours: null, eclipse: commence(m), classe: `belle--petite${commence(m) ? ' belle--eclipse' : ''}`, langue });
    const dedans = `<time class="visuellement-cache" datetime="${debutDe(m)}">${e(heureDe(m))}</time> ${affiche}${dit ? ` <small>${dit}</small>` : ''}`;
    return `<li>${avecPage(m) ? `<a class="affiches__match regarder-matchs__match" href="${voix.adresse(m)}">${dedans}</a>` : `<span class="affiches__match regarder-matchs__match">${dedans}</span>`}</li>`;
  };
  const enLignes = (matchs) => `<div class="par-jour">\n${desJours(matchs).map(({ matchs: duJour }) => `<div>\n${laDate(duJour)}\n${rangs(duJour.map(ligneDuJour))}\n</div>`).join('\n')}\n</div>`;
  // Un match reporté ou annulé n’a pas d’affiche : sa ligne le dit.
  const enAffiches = (matchs) => `<div class="jours">\n${desJours(matchs).map(({ matchs: duJour }) => {
    const [affiches, lignes] = [duJour.filter((m) => !m.statut), duJour.filter((m) => m.statut)];
    return `<div class="journee">
${laDate(duJour)}
${affiches.length ? `<ul class="affiches j7">\n${affiches.map(uneAffiche).join('\n')}\n</ul>${lignes.length ? '\n' : ''}` : ''}${lignes.length ? rangs(lignes.map(ligneDuJour)) : ''}
</div>`;
  }).join('\n')}\n</div>`;
  // Le mur garde les jours entiers tant qu’il porte moins de JOURNEE_OUVERTE affiches ; ce qui reste de la journée vient dessous, en lignes.
  const leMur = (matchs) => {
    const jours = desJours(matchs);
    const surLeMur = jours.filter((_, i) => jours.slice(0, i).reduce((n, j) => n + j.matchs.length, 0) < JOURNEE_OUVERTE).flatMap((j) => j.matchs);
    const dessous = matchs.filter((m) => !surLeMur.includes(m));
    return `${enAffiches(surLeMur)}${dessous.length ? `\n${enLignes(dessous)}` : ''}`;
  };
  // D’un coup d’œil, qui joue ce jour-là, sans l’ouvrir : les deux disques de chaque match (leurs noms sont dans le pli).
  const quiJoue = (duJour) => `<span class="pli__qui" aria-hidden="true">${duJour.map((m) => paireDInsignes(m.domicile, m.exterieur, { taille: TAILLES.liste, fond: FOND_DES_PAGES, maintenant })).join('')}</span>`;
  const enPlis = (matchs) => {
    // Un match reporté ne compte pas ; seul ce jour-là, il le dit à la place du nombre.
    const combien = (duJour) => (aJouer(duJour).length ? e(compter(aJouer(duJour).length)) : statutDe(duJour[0]));
    const plis = desJours(matchs).map(({ matchs: duJour }) => `<details class="pli"><summary>${laDate(duJour)} <small>${combien(duJour)}</small>${quiJoue(duJour)}</summary>
${rangs(duJour.map(ligneDuJour))}
</details>`);
    return plis.length > 1 ? plisEnDeux(plis) : plis.join('\n');
  };

  // La réponse juste après le titre, l’objet ensuite : ce que lisent un moteur, un lecteur d’écran et la touche Tabulation suit ce que voit un
  // téléphone (l’objet est sous les mots) ; à l’ordinateur, il reste à leur droite (competition.css, suivre.css).
  const enSceneAvecLesMots = (mots, objet) => `${mots}\n${objet}`;
  // Ce que Baromatch lit à chaque passage : l’heure de chaque match, dans la liste de l’appli.
  const releves = remplir(tj.releves, { jour: `${voix.jour(maintenant)} ${jourDeParis(maintenant).slice(0, 4)}` });

  // ---------- Une compétition, un jour ----------
  // nom : celui des données (« LaLiga ») ; dit : celui qu’on tape (« Liga ») ; avecArticle : « la Liga ». tous : ses matchs, joués compris ;
  // toutes : ceux de chaque compétition (une coupe explique un week-end sans match) ; suivants : ceux qui n’ont pas commencé, dans l’ordre ;
  // commences : ceux qui se jouent. enFrance : la Ligue 1, où « à l’heure de Paris » ne dit rien. partielle : l’appli n’a que les matchs des
  // clubs français de cette coupe ; la page le dit partout. tours : ceux de cette compétition (suivre.json ; journee.mjs, leTour).
  const laCompetition = ({ nom, dit = nom, avecArticle = nom, tous, toutes, suivants, commences, enFrance = false, partielle = false, tours = [] }) => {
    const sesMatchs = dansLOrdre(tous);
    const ensemble = partielle && aJouer(suivants).length <= LIGNES;
    const { moment, journee, avant, devant, apres: ensuite, suite, entamee } = laJournee(suivants, maintenant, sesMatchs, { commences, ensemble });
    const annonce = lAnnonce(sesMatchs, maintenant, { ensemble });
    const dites = aJouer(journee);
    const prochain = aJouer(suivants)[0] ?? null;
    const combienEnTout = aJouer([...avant, ...journee]).length;
    const nombre = combienEnTout === 1 ? 'un' : 'plusieurs';
    const treve = apresUneTreve(tous, prochain, maintenant);
    const question = questionDuSoir({ matchs: tous, prochain, maintenant, sujet: { competition: dit }, t, langue });
    // Le tour que l’écran montre, et celui que le titre annonce (un dimanche soir, ils diffèrent). L’appli n’en a parfois qu’une partie : la page
    // dit combien de matchs il compte, et ne se donne pas pour le tour entier.
    const [tour, tourAnnonce] = partielle ? [null, null] : [leTour(tours, dites), leTour(tours, annonce.journee)];
    const nomDuTour = tour && sansArticle(tour[langue]);
    const ilEnManqueAuTour = Boolean(tourAnnonce) && annonce.journee.length < tourAnnonce.matchs;

    // « 10 matchs » ; de quelques matchs d’une coupe, « 3 matchs de clubs français » ; la journée entamée, « encore 3 matchs ».
    const enNombre = (n, { reste = false } = {}) => {
      const matchs = partielle ? remplir(tj.deFrancais[n > 1 ? 'plusieurs' : 'un'], { matchs: compter(n) }) : compter(n);
      return `${reste ? remplir(tj.encore, { matchs }) : matchs}${ilEnManqueAuTour ? tj.deNotreListe : ''}`;
    };
    // De la Ligue 1, personne ne dit « à l’heure de Paris ».
    const heureDeParis = enFrance ? '' : tj.heureDeParis;
    const sansParis = (phrase) => (enFrance ? phrase.replace(/, (?:à l’)?heure de Paris/, '') : phrase);

    // ---------- Le titre, la description ----------
    // Ce qu’on a tapé, quand c’est vrai : « weekEnd », « semaine », « reprise », « prochains », « un » seul match, « partielle ». Le même du lundi
    // au dernier coup de sifflet du dimanche (journee.mjs, lAnnonce).
    const cle = partielle ? 'partielle' : annonce.moment !== 'prochains' ? annonce.moment : treve ? 'reprise' : annonce.journee.length + annonce.avant.length === 1 ? 'un' : 'prochains';
    // Chaque club de la compétition joue cette journée : la page a tous ses matchs, et dit « les 10 matchs ». Peu de clubs dans les données ne font
    // pas une petite compétition : la page dit alors que des matchs y manquent peut-être.
    const clubsConnus = new Set(aJouer(tous).flatMap(lesDeux).map((club) => club.cle)).size;
    const entiere = annonce.journee.length * 2 >= Math.max(CLUBS_AU_MOINS, clubsConnus);
    const compte = (n, toute) => remplir(tj.compte[n === 1 ? (partielle ? 'unPartielle' : 'un') : partielle ? 'partielle' : toute ? 'tous' : 'certains'], { n, competition: dit });
    const valeurs = (() => {
      const [premier] = annonce.journee;
      if (!premier) return null;
      const [n, dates] = [annonce.journee.length, lesDates(annonce.journee, langue)];
      return {
        nom: avecArticle, competition: dit, dates, Dates: capitale([tourAnnonce && sansArticle(tourAnnonce[langue]), dates].filter(Boolean).join(', ')), Avant: annonce.avant.length ? capitale(lesDates(annonce.avant, langue)) : '',
        ...(tourAnnonce ? { duTour: deLArticle(tourAnnonce[langue]), phares: lesPlusSuivis(annonce.journee).slice(0, PHARES).map(nomDuMatch).join(', ') } : {}),
        matchs: compte(n, entiere), ensemble: compte(n + annonce.avant.length, false), autres: n - 1, fin: voix.jour(annonce.journee.at(-1).debut),
        // Deux jeudis dans la même phrase : celui-là a sa date.
        match: nomDuMatch(premier), quand: quandDe(premier), coup: joursEntre(premier.debut, annonce.journee.at(-1).debut) < 7 ? quandDe(premier, semaine(premier)) : quandDe(premier),
      };
    })();
    const titresPossibles = [...(aElimination(tourAnnonce) ? tj.titres.tour?.[cle] ?? [] : []), ...tj.titres[cle]];
    const titre = valeurs && titresPossibles.map((modele) => remplir(modele, valeurs)).find((x) => x.length <= TITRE_MAX);
    // Les dates, combien de matchs, le premier coup d’envoi : rien qui ne soit faux le lendemain. Un match dont l’heure n’est pas fixée ne donne
    // pas un premier coup d’envoi ; un seul jour ne se dit pas « jour par jour ».
    const descriptions = (() => {
      if (!valeurs) return [];
      const [premier] = annonce.journee;
      const sansHeure = annonce.journee.some((m) => !m.heureConfirmee && joursEntre(premier.debut, m.debut) === 0);
      const modeles = annonce.avant.length ? tj.descriptions.avecAvant : aElimination(tourAnnonce) && tj.descriptions.tour ? tj.descriptions.tour : sansHeure ? tj.descriptions.sansHeure : cle === 'reprise' && valeurs.autres < 2 ? tj.descriptions.journee : tj.descriptions[cle] ?? tj.descriptions.journee;
      const plusieursJours = annonce.avant.length > 0 || desJours(annonce.journee).length > 1;
      return modeles.filter((modele) => plusieursJours || !modele.includes(tj.jourParJour)).map((modele) => remplir(sansParis(modele), valeurs));
    })();
    // « Premier League / ce week-end », « Ligue Europa, / les clubs français » ; ou, sans ces mots-là dans la langue, « La reprise / de la Bundesliga ».
    // Un mardi où l’on joue le soir et le week-end, « ce soir et ce week-end » : un titre qui ne disait que le week-end, à qui cherchait le match du
    // soir, disait « mauvaise page » (deux visiteurs, 28 décembre 2026). Vrai ce jour-là seulement.
    const duJour = aJouer([...avant, ...journee]).filter(estDuJour);
    const [ceJour] = [...commences.filter(estDuJour), ...duJour];
    const etCeSoir = cle === 'weekEnd' && ceJour && jourDeParis(maintenant) < jourDeParis(annonce.journee[0].debut) ? `${enClair(ceJour)}${voix.et}` : '';
    // Un dimanche soir, une fois le week-end joué, l’écran est à la suite : le grand titre aussi, « les prochains matchs ».
    const cleDuTitre = annonce.jouee && cle !== 'partielle' ? 'prochains' : cle;
    // « Coupe de France, / les 16es de finale », tant que ce n’est pas ce week-end.
    const leTourEnTitre = cleDuTitre === 'prochains' && aElimination(tour);
    const [, virgule, momentDit] = (leTourEnTitre ? `, ${tour[langue]}` : tj.moment[cleDuTitre])?.match(/^(,?) ?(.+)$/) ?? [];
    const lignesDuTitre = momentDit ? [[`${dit}${virgule}`, 'nom'], [`${etCeSoir}${momentDit}`, 'nom', etCeSoir]] : [[tj.devant[cleDuTitre]], ...lignesDuNom(`de ${cleDuTitre === 'reprise' ? avecArticle : dit}`, { seule: 9 })];
    const titreDesMatchs = (() => {
      const quoi = partielle ? 'partielle' : combienEnTout === 1 ? 'un' : treve && moment === 'weekEnd' && tj.titre.reprise ? 'reprise' : tour && tj.titre.tour && (aElimination(tour) || moment === 'prochains') ? 'tour' : moment;
      const dite = remplir(tj.titre[quoi], { competition: dit, nom: avecArticle, ...(tour ? { tour: tour[langue], Tour: capitale(tour[langue]) } : {}) });
      return desJours(journee).length > 1 ? dite : dite.replace(`, ${tj.jourParJour}`, '');
    })();

    // ---------- Le premier écran ----------
    // Un week-end sans match, quand la page sait pourquoi : une coupe que les textes connaissent, ou la trêve. Sinon elle se tait : ses dates suffisent.
    const pauses = weekEndsDeCoupe(nom, toutes, maintenant).filter(({ coupe }) => tj.coupes.includes(coupe));
    const lien = (ancre, texte) => `<a href="#${ancre}">${e(texte)}</a>`;
    // Ce week-end-là, les matchs de la coupe où joue un de ses clubs, pas encore finis : la page les donne (laCoupeDuWeekEnd).
    const laPause = pauses.find((pause) => pause.ceWeekEnd);
    const deLaCoupe = laPause ? dansLOrdre(laPause.siens.filter((m) => etatDuMatch(m, maintenant) !== 'joue')) : [];
    // « Pas de match ce week-end : Coupe d’Angleterre. », en bouts de phrase ; la coupe mène à ses matchs.
    const pasCeWeekEnd = (() => {
      if (!weekEndSansMatch(nom, toutes, maintenant)) return null;
      const { coupe } = laPause ?? {};
      if (!coupe && !treve) return null;
      const dite = remplir(tj.pasCeWeekEnd[coupe ? 'coupe' : 'treve'], { coupe, competition: dit });
      return [dite, deLaCoupe.length ? e(dite).replace(e(coupe), () => lien('titre-coupe', coupe)) : e(dite)];
    })();
    // Une phrase et son match, en bouts : « Oui : », « Man City – Tottenham, », « à 17:30. » ; s’il se joue, son nom mène à son chapitre.
    const enBouts = (bouts, m) => bouts.map((bout) => {
      const [match, heure] = [nomDuMatch(m), heureDe(m)];
      return [remplir(bout, { match, heure }), remplir(e(bout), { match: commence(m) ? lien('titre-commence', match) : e(match), heure: e(heure) })];
    });

    // « Un match de Premier League ce soir ? Oui : 3 matchs, dès 20:30. » ; un seul, son nom et son heure ; tous à la même heure, « tous à 21:00 ».
    // Ceux qui viennent aujourd’hui ; plus aucun à venir, ceux qui se jouent, dans les mêmes mots, toujours vrais.
    const laReponse = () => {
      const lesSiens = duJour.length ? duJour : commences.filter(estDuJour);
      if (!lesSiens.length || !lesSiens.every((m) => m.heureConfirmee)) return question.reponse ? [[question.reponse.replace(/\s*:$/, '.')]] : [];
      if (lesSiens.length === 1) return enBouts(tj.oui.un, lesSiens[0]);
      const reste = tous.filter((m) => !m.statut && estDuJour(m)).length > lesSiens.length;
      const ensemble = lesSiens.every((m) => m.debut === lesSiens[0].debut);
      return tj.oui[ensemble ? 'ensemble' : 'plusieurs'].map((bout) => [remplir(bout, { matchs: enNombre(lesSiens.length, { reste }), heure: voix.heure(lesSiens[0].debut) })]);
    };
    // Un seul match se joue quand d’autres viennent aujourd’hui : son nom et son heure (plusieurs : leur tableau). Vrai même une heure après.
    const ceQuiSeJoue = () => (commences.length === 1 && duJour.length ? enBouts(tj.enCours, commences[0]) : []);
    // Ceux du jour qui sont finis, tant qu’un autre se joue ou vient : sans eux, le match de 13:30 a disparu sans un mot. Jamais un score.
    const dejaJoues = () => {
      const finis = sesMatchs.filter((m) => estDuJour(m) && etatDuMatch(m, maintenant) === 'joue');
      if (!finis.length || !(duJour.length || commences.length)) return [];
      return finis.length === 1 ? enBouts(tj.dejaJoue.un, finis[0]) : [[remplir(tj.dejaJoue.plusieurs, { matchs: enNombre(finis.length) })]];
    };
    // Ce qui se joue d’ici la journée et que l’écran ne montre pas : un fan de Leeds ne doit pas partir en croyant que son club attend vendredi.
    // Chaque club y joue : la page le dit ; sinon, combien de matchs, et quand, vers leur liste ; un seul, son heure et qui joue.
    const dIciLa = () => {
      const autres = aJouer(avant).filter((m) => !devant.includes(m));
      const [premier] = autres;
      if (!premier) return [];
      if (autres.length === 1) {
        const [quand, qui] = [quandDe(premier, semaine(premier)), nomDuMatch(premier)];
        return (ceJour ? tj.puisUn : [`${t.leProchain} {quand},`, '{match}.']).map((bout) => [
          remplir(bout, { quand, match: qui }), remplir(e(bout), { quand: `<time datetime="${debutDe(premier)}">${e(quand)}</time>`, match: avecPage(premier) ? `<a href="${voix.adresse(premier)}">${e(qui)}</a>` : e(qui) }),
        ]);
      }
      const versEux = (modele, quoi) => [[remplir(modele, { quoi }), e(modele).replace('{quoi}', () => lien('titre-avant', quoi))]];
      if (ceJour) return autres.every((m) => joursEntre(maintenant, m.debut) === 1) ? versEux(tj.demain, remplir(tj.lendemain, { matchs: compter(autres.length), n: autres.length })) : versEux(tj.puis, auxJours(autres));
      const yJouent = new Set(autres.flatMap(lesDeux).map(({ cle: sien }) => sien));
      return dites.flatMap(lesDeux).every(({ cle: sien }) => yJouent.has(sien)) ? versEux('{quoi}', auxJours(autres, tj.chaqueClub)) : versEux(tj.dIciLa[moment] ?? tj.dIciLa.autre, auxJours(autres));
    };
    // Le week-end se joue : la journée d’après, quand elle tient dans les six jours qui viennent.
    const laSuite = () => {
      if (moment !== 'weekEnd' || !ceJour || etCeSoir || suite.length < 2 || joursEntre(maintenant, suite.at(-1).debut) > 6) return [];
      return [[remplir(tj.puis, { quoi: auxJours(suite) }), e(tj.puis).replace('{quoi}', () => lien('titre-jours', auxJours(suite)))]];
    };

    // Le programme en mots, avant l’objet : « matchs premier league ce week-end » a sa réponse là, sans défiler. La question du soir passe devant
    // un jour de match, ou quand un match en tête finit une journée ; dessous les autres jours. Puis ce qui se joue (plusieurs matchs), ce qui vient
    // aujourd’hui, et la journée, ses dates au-dessus d’elle. Ce qui n’est vrai qu’aujourd’hui est hors de l’extrait d’un moteur.
    // apres(message) : le bouton, l’envoi à la bande, le fait, ce que fait l’appli et où elle en est (chaque langue a les siens).
    const enMots = dites.length > 0 || commences.length > 1;
    const leProgramme = (apres) => {
      const pauseDAbord = moment !== 'semaine' && pasCeWeekEnd;
      const plusieursSeJouent = commences.length > 1;
      // Un jour de match, les dates de la journée et son compte tiennent sur une rangée ; les autres jours, le compte a la sienne, et le jour du
      // relevé avec lui : qui ne connaît pas Baromatch veut savoir de quand date ce qu’il lit.
      const enCourt = devant.length > 0 || plusieursSeJouent;
      const quandDonc = dIciLa();
      const unBloc = (phrases) => (phrases.some((bouts) => bouts.length) ? `<div class="horaires__question regarder-quand"${SANS_EXTRAIT}>${enRangees(phrases.filter((bouts) => bouts.length))}</div>` : '');
      const sousTitre = (texte) => `<div class="horaires__dates"${SANS_EXTRAIT}><b>${e(texte)}</b></div>`;
      const dates = () => {
        // « Pas de match ce week-end : c’est la trêve. Reprise : du vendredi 8 au dimanche 10 janvier » : sans ce mot, les dates se lisaient comme
        // celles de la trêve (les deux visiteurs, 28 décembre 2026).
        // Un numéro de journée ne passe devant les dates que s’il tient sur leur rangée : sur un petit téléphone, une de plus pousse le bouton dehors.
        const [avecSonTour, sansTour] = [`${nomDuTour}, ${lesDates(dites, langue)}`, lesDates(dites, langue)];
        const quand = nomDuTour && !leTourEnTitre && (aElimination(tour) || avecSonTour.length < RANGEE) ? avecSonTour : sansTour;
        const lesSiennes = pauseDAbord ? `${e(tj.pasCeWeekEnd.retour)} ${enHaut(lesDates(dites, langue))},` : `${enHaut(capitale(quand))}${tj.deuxPoints}`;
        const compte = ilEnManqueAuTour && dites.length === annonce.journee.length ? remplir(tj.surTous, { matchs: compter(dites.length), total: tourAnnonce.matchs }) : enNombre(dites.length, { reste: entamee });
        // La réponse vient de dire « 18 matchs, tous à 21:00 » : le nombre ne se redit pas dessous.
        const dit = enCourt ? compte : [duJour.length === dites.length && dites.length > 1 ? '' : compte, heureDeParis].filter(Boolean).join(', ');
        const leReleve = !enCourt && tj.aJour ? remplir(tj.aJour, { jour: voix.jour(maintenant).split(' ').slice(1).join(' ') }) : '';
        // « Encore 3 matchs » n’est vrai que jusqu’au prochain coup d’envoi, le jour du relevé que ce jour-là : hors de l’extrait d’un moteur.
        return `<p class="horaires__dates">${pauseDAbord ? `<span${SANS_EXTRAIT}>${pasCeWeekEnd[1]}</span> ` : ''}<b>${lesSiennes}</b> <span${entamee ? SANS_EXTRAIT : ''}>${e(dit)}</span>${leReleve && dit.length + leReleve.length < RANGEE ? `<span class="horaires__releve"${SANS_EXTRAIT}>${dit ? ', ' : ''}${enHaut(leReleve)}</span>` : ''}</p>`;
      };
      // « Et 1 autre match » prendrait la place de ce match : une ligne de plus, et il y est.
      const montres = ceJour || dites.length === LIGNES + 1 ? dites : dites.slice(0, LIGNES);
      const autres = dites.length - montres.length;
      const groupes = [
        ...(plusieursSeJouent ? [{ titre: sousTitre(t.dejaCommences), matchs: commences }] : []),
        { titre: plusieursSeJouent ? sousTitre(tj.aSuivre) : '', matchs: devant },
        ...(dites.length ? [{ titre: [dates(), ceJour ? '' : unBloc([quandDonc])].filter(Boolean).join('\n'), matchs: montres, suite: autres ? lien('titre-matchs', remplir(tj.autres, { n: autres })) : '' }] : []),
      ];
      const laQuestion = unBloc([
        [[question.question, `<span class="prochain__question">${e(question.question)}</span>`]],
        serrer(laReponse()).map(([lu, html]) => [lu, `<span class="prochain__reponse">${html}</span>`]),
        ceQuiSeJoue(), dejaJoues(), ceJour ? quandDonc : [],
        !pauseDAbord && pasCeWeekEnd ? [pasCeWeekEnd] : [],
        enCourt && !enFrance && tj.heureDIci ? [[tj.heureDIci]] : [],
      ]);
      const serre = groupes.reduce((n, { matchs }) => n + matchs.length, 0) >= BEAUCOUP;
      const tableaux = [horaires(groupes, { langue, entetes: tj.entetes, serre }), unBloc([laSuite()])].filter(Boolean).join('\n');
      // À la bande : tout ce qui se joue entre les deux dates que dit le message, et la page.
      const envoyes = devant.length ? aJouer([...avant, ...journee]) : dites.length ? dites : commences;
      const message = (adresse) => remplir(sansParis(tj.message[nombre]), {
        competition: partielle ? `${dit}${tj.moment.partielle}` : dit, dates: lesDates(envoyes, langue), horaires: horairesEnTexte(envoyes, langue), adresse,
      });
      return `<div class="scene__mots page">
<div class="programme">
${(question.aujourdhui || devant.length ? [laQuestion, tableaux] : [tableaux, laQuestion]).join('\n')}
</div>
${apres(message)}
</div>`;
    };
    // « Comment trouver un bar pour ces matchs » : au premier écran, vers l’aide plus bas (ouLesRegarder). « Pas encore de bar pour ces matchs » se
    // lisait : aucun bar ne les passe ; et l’aide était six écrans plus bas, sans que rien ne la dise.
    const versLAide = lien('titre-ou', tj.trouverUnBar[nombre]);

    // ---------- La feuille ----------
    // Sous le titre du programme : la compétition en une phrase, et ce qui manque à la liste de Baromatch, quand il y manque quelque chose : elle n’a
    // que les clubs français de cette coupe, peu de clubs, ou neuf matchs d’une journée de dix (un match reporté, lui, y est).
    const enTout = annonce.journee.length + journee.filter((m) => m.statut).length;
    const ilEnManque = clubsConnus > 0 && (clubsConnus < CLUBS_AU_MOINS || (CHAMPIONNATS.has(nom) && enTout * 2 < clubsConnus && enTout * 4 >= clubsConnus));
    const ceQuiManque = () => {
      if (partielle) return tj.partielle;
      if (ilEnManqueAuTour) return remplir(tj.tourIncomplet, { total: tourAnnonce.matchs, n: annonce.journee.length });
      return !tourAnnonce && ilEnManque ? remplir(tj.incomplete, { competition: dit }) : '';
    };
    const intro = (phrase) => [phrase, ceQuiManque()].filter(Boolean).join(' ');

    // « Pas de Premier League les 9 et 10 janvier : c’est le week-end de la Coupe d’Angleterre. » Des dates : vrai toujours, un moteur peut le citer.
    const court = (jour) => voix.jour(Date.parse(`${jour}T12:00:00Z`)).split(' ').slice(1);
    const sansElle = (pause) => {
      const [samedi, dimanche] = [court(pause.samedi), court(pause.dimanche)];
      return remplir(tj.pause, { jours: `${samedi[1] === dimanche[1] ? samedi[0] : samedi.join(' ')}${voix.et}${dimanche.join(' ')}`, competition: dit, coupe: pause.coupe });
    };

    // Le week-end laissé à une coupe : ses matchs, ceux où joue un club de ce championnat. « Premier League ce week-end » un 8 janvier, c’est la
    // Coupe d’Angleterre, et les vingt clubs y sont : dire « pas de match » et s’arrêter là renvoyait à Google. avant : elle se joue avant la journée.
    const laCoupeDuWeekEnd = (avantElle) => {
      if (!pasCeWeekEnd || !deLaCoupe.length || (dites.length > 0 && deLaCoupe[0].debut < dites[0].debut) !== avantElle) return '';
      const yJouent = new Set(laPause.siens.flatMap(lesDeux).map(({ cle: sien }) => sien));
      const tousYSont = clubsConnus >= CLUBS_AU_MOINS && aJouer(tous).flatMap(lesDeux).every(({ cle: sien }) => yJouent.has(sien));
      const saPage = versLaCompetition(laPause.coupe);
      return chapitre({
        id: 'titre-coupe', titre: remplir(tj.coupe.titre, { coupe: laPause.coupe }), intro: `${sansElle(laPause)} ${remplir(tousYSont ? tj.coupe.tous : tj.coupe.certains, { competition: dit, n: clubsConnus })}`,
        corps: `${enLignes(deLaCoupe)}${saPage ? `\n${sommaire([[saPage, remplir(tj.coupe.lien, { coupe: laPause.coupe })]])}` : ''}`,
      });
    };

    // Ce qui se joue d’ici la journée : avant elle sur la feuille, dans l’ordre des jours (le premier écran a déjà donné la journée). Le lien
    // « Chaque club joue aussi mardi ou mercredi » y mène.
    const dIciLaJournee = (classe = '') => {
      if (!avant.length) return '';
      const { aujourdhui, vendredi } = semaineDe(maintenant);
      const fin = moment === 'prochains' && aujourdhui >= vendredi && avant.every((m) => jourDeParis(m.debut) >= vendredi);
      const titre = avant.every(estDuJour) ? capitale(enClair(avant[0])) : tj.avant[fin ? 'fin' : moment] ?? tj.avant.autre;
      return chapitre({ id: 'titre-avant', titre, classe, corps: enLignes(avant) });
    };

    // « Le calendrier jusqu’au 31 janvier 2027 » : ce qui suit la journée, un pli par jour ; devant, combien de matchs, les week-ends laissés à une
    // coupe. Le dernier jour est celui de cette compétition : au-delà, la page ne sait pas encore.
    const leCalendrier = () => {
      if (!ensuite.length || !dites.length) return '';
      const dernier = jourDeParis(ensuite.at(-1).debut);
      const sansMatch = pauses.filter((pause) => pause.samedi > jourDeParis(dites.at(-1).debut)).map(sansElle);
      const n = aJouer(ensuite).length;
      return chapitre({
        id: 'titre-jours', titre: remplir(tj.calendrier, { jour: `${court(dernier).join(' ')} ${dernier.slice(0, 4)}` }), classe: 'les-jours', intro: [n && `${[enNombre(n), heureDeParis].filter(Boolean).join(', ')}.`, ...sansMatch].filter(Boolean).join(' '), corps: enPlis(ensuite),
      });
    };

    // « Où les regarder à Paris ? » : aucun bar inventé, et une aide quand même. Ce qui décide d’un bar se lit dans les matchs qui viennent : la
    // question à poser, avec un vrai match (de ce soir s’il y en a, sinon le plus attendu) ; puis, dans l’ordre des jours, un jour férié, un coup
    // d’envoi en plein jour (un bar du soir est encore fermé), l’heure où plusieurs matchs se jouent ensemble (un écran n’en montre qu’un). Une
    // soirée d’Europe n’a rien de tout cela : l’heure où elle finit. En anglais, la question à poser reste en français, avec sa traduction : c’est
    // celle du comptoir ; et, pour qui vient d’Angleterre, la règle du samedi 15 h, qui s’arrête à la frontière.
    // sansBar : aucun bar sur Baromatch ; par où commencer. Ces phrases disent « samedi » ou « ce soir » : hors de l’extrait d’un moteur.
    const ouLesRegarder = ({ sansBar, liens }) => {
      const cesMatchs = aJouer([...devant, ...journee]).filter((m) => m.heureConfirmee);
      const aujourdhui = cesMatchs.filter(estDuJour);
      const dAbord = aujourdhui.length ? aujourdhui : cesMatchs;
      const [exemple] = lesPlusSuivis(dAbord);
      const pleine = !partielle && [aujourdhui, cesMatchs].map(lHeurePleine).find((heure) => heure?.matchs.length > 2);
      const deJour = cesMatchs.find((m) => heureDuJour(m.debut) < LE_SOIR);
      const ferie = cesMatchs.find((m) => estFerie(jourDeParis(m.debut)));
      const [tard] = dAbord.filter((m) => VOIX.fr.heure(m.debut) >= TARD).toSorted((a, b) => VOIX.fr.heure(b.debut).localeCompare(VOIX.fr.heure(a.debut)));
      const samediTroisHeures = tj.ou.regle && cesMatchs.some((m) => new Date(m.debut).getUTCDay() === 6 && VOIX.fr.heure(m.debut) === '16:00');
      const quandDit = (m) => ({ match: nomDuMatch(m), jour: enClair(m), Jour: capitale(enClair(m)), date: voix.jour(m.debut), heure: voix.heure(m.debut) });
      const auComptoir = (m) => {
        const phrase = remplir(tj.ou.phrase, { match: lesDeux(m).map((club) => club.court).join(VOIX.fr.entre), jour: enClair(m, 'fr'), heure: VOIX.fr.heure(m.debut) });
        return e(tj.ou.demandeSuite).replace('{phrase}', () => (langue === 'fr' ? e(phrase) : `<q lang="fr">${e(phrase)}</q>`)).replace(/\{(\w+)\}/g, (_, valeur) => e(quandDit(m)[valeur]));
      };
      const parDate = [
        ferie && [ferie, enHaut(remplir(tj.ou.ferie, quandDit(ferie))), e(tj.ou.ferieSuite)],
        deJour && [deJour, e(remplir(tj.ou.deJour, quandDit(deJour))), e(remplir(tj.ou.deJourSuite, quandDit(deJour)))],
        pleine && [pleine.matchs[0], e(remplir(tj.ou.ensemble, { ...quandDit(pleine.matchs[0]), n: pleine.matchs.length })), e(tj.ou.ensembleSuite)],
      ].filter(Boolean).toSorted(([a], [b]) => a.debut - b.debut).map(([, ...phrases]) => phrases);
      const conseils = [
        exemple && [e(tj.ou.demande), auComptoir(exemple)],
        samediTroisHeures && [e(tj.ou.regle), e(tj.ou.regleSuite)],
        ...parDate,
        parDate.length < 2 && !samediTroisHeures && tard && [e(remplir(tj.ou.tard, { ...quandDit(tard), fin: voix.heure(tard.debut + UN_MATCH_MS) })), e(tj.ou.tardSuite)],
      ].filter(Boolean);
      return chapitre({
        id: 'titre-ou', titre: tj.ou[combienEnTout > 1 ? 'titre' : combienEnTout ? 'un' : 'aucun'], classe: 'ou', intro: sansBar ? `${tj.ou.intro}${conseils.length ? ` ${tj.ou.introSuite}` : ''}` : '',
        corps: `${conseils.length ? `<div${SANS_EXTRAIT}>\n<ol class="etapes">\n${conseils.map(([fort, suite]) => `<li><strong>${fort}</strong> <span>${suite}</span></li>`).join('\n')}\n</ol>\n</div>\n` : ''}${sommaire(liens)}\n<p class="regarder-note">${e(tj.ou.chaine)}</p>`,
      });
    };

    // Les clubs de la page : tous ceux d’un championnat ; d’une coupe, ceux qui ont un match à venir (les autres sont dehors).
    const dernierJoue = sesMatchs.findLast((m) => m.debut <= maintenant);
    const enSaison = CHAMPIONNATS.has(nom) && prochain && !(dernierJoue && joursEntre(dernierJoue.debut, prochain.debut) > UN_ETE);
    const clubs = [...new Map((enSaison ? aJouer(tous).filter((m) => m.debut > maintenant - DEUX_MOIS_MS) : [...commences, ...suivants]).flatMap(lesDeux).map((club) => [club.cle, club])).values()];
    // Chacun avec son disque et son prochain match dans cette compétition, contre qui, quand : « Arsenal, chez Fulham, mer. 30 déc., 20:30 » (sans
    // l’adversaire, il fallait remonter cinq écrans), dans l’ordre des noms, ceux des matchs de la page (« Porto », jamais « FC Porto » sous la lettre
    // F). adresse(club, m) : où mène son disque dans cette langue, sa page ou celle de ce match ; rien, il n’est pas un lien.
    const contre = (m, sien) => (m.domicile.cle === sien ? remplir(tj.clubs.recoit, { club: leClub(m.exterieur) }) : remplir(tj.clubs.chez, { club: leClub(m.domicile) }));
    const lesClubs = (adresse) => {
      const sonProchain = ({ cle: sien }) => aJouer(suivants).find((m) => lesDeux(m).some((club) => club.cle === sien));
      const siens = clubs.map((club) => ({ club, m: sonProchain(club) })).map(({ club, m }) => ({ club, m, ou: adresse(club, m), nomDit: tj.nomsEntiers[club.cle] ?? club.court })).filter(({ ou }) => ou || CHAMPIONNATS.has(nom)).toSorted((a, b) => a.nomDit.localeCompare(b.nomDit, langue));
      if (!siens.length) return '';
      const quandJoue = ({ cle: sien }, m) => {
        if (!m) return '';
        const [nomDuJour, numero, mois] = voix.jour(m.debut).split(' ');
        const jour = langue === 'fr' ? `${nomDuJour.slice(0, 3)}. ${numero} ${MOIS_COURTS[mois] ?? mois}` : `${nomDuJour.slice(0, 3)} ${numero} ${mois.slice(0, 3)}`;
        return ` <small>${e(contre(m, sien))}</small> <small><time datetime="${debutDe(m)}">${enHaut(insecable(jour))}${m.heureConfirmee ? ` ${e(insecable(voix.heure(m.debut)))}` : ''}</time></small>`;
      };
      return chapitre({
        // Des clubs amateurs, sans page ici, n’y sont pas : le titre ne dit pas « les clubs de la Coupe de France ».
        id: 'titre-clubs', titre: remplir(tj.clubs[partielle ? 'partielle' : siens.length < clubs.length && tj.clubs.amateurs ? 'amateurs' : 'tous'], { nom: avecArticle }), corps: `<ul class="ecurie">
${siens.map(({ club, m, ou, nomDit }) => `<li><${ou ? `a href="${ou}"` : 'span'}>${insigne(club, { taille: TAILLES.liste, fond: FOND_DES_PAGES })}<b>${e(nomDit)}</b>${quandJoue(club, m)}</${ou ? 'a' : 'span'}></li>`).join('\n')}
</ul>`,
      });
    };

    return {
      enMots, journee, avant, question, titre, descriptions, lignesDuTitre, titreDesMatchs, intro, versLAide, leProgramme, dIciLaJournee, laCoupeDuWeekEnd, leCalendrier, ouLesRegarder, lesClubs,
      // Le match de l’objet : le premier que l’écran annonce (un lundi, celui de vendredi, sous « ce week-end »), sinon celui qui se joue.
      enScene: aJouer([...devant, ...journee])[0] ?? prochain ?? commences[0] ?? null,
      // Ceux dont le premier écran parle : le nombre de bars qui les annoncent se compte sur eux, et eux seuls.
      aLEcran: [...commences, ...devant, ...dites],
      // Les matchs que la page montre en grand et qui se jouent, dans l’ordre des jours : la liste de ses données structurées.
      aLister: aJouer(journee.length ? [...avant, ...journee] : suivants),
    };
  };

  return { dansLOrdre, releves, enAffiches, leMur, enSceneAvecLesMots, laCompetition };
};

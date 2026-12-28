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
import { apresUneTreve, desJours, enHaut, horaires, horairesEnTexte, laJournee, lAnnonce, lesDates, lHeurePleine, semaineDe, weekEndsDeCoupe, weekEndSansMatch } from './journee.mjs';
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
// Un message porte plus de lignes qu’un écran : une journée en semaine et un week-end entiers.
const LIGNES_D_UN_MESSAGE = 20;
// Les clubs d’un championnat : ceux qui y jouent, ou y ont joué, ces deux derniers mois (jamais ceux de la saison d’avant).
const DEUX_MOIS_MS = 60 * JOUR_MS;
// La Ligue 1 et la Bundesliga, les plus petites des compétitions suivies.
const CLUBS_AU_MOINS = 18;
// Les mois, en court, sous un club.
const MOIS_COURTS = { janvier: 'janv.', février: 'févr.', avril: 'avr.', juillet: 'juil.', septembre: 'sept.', octobre: 'oct.', novembre: 'nov.', décembre: 'déc.' };
const insecable = (texte) => texte.replaceAll(' ', '\u00a0');
const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const lesDeux = (m) => [m.domicile, m.exterieur];
const aJouer = (matchs) => matchs.filter((m) => !m.statut);

// Des bouts de phrase ([ce qui se lit, son HTML]) sur des rangées de RANGEE signes au plus : la coupe est la même sur chaque téléphone et
// dans chaque police, et le premier écran ne bouge pas quand celle du site arrive (competition.css, .rangee).
const RANGEE = 47;
// Une phrase en plusieurs bouts reste entière si elle tient sur une rangée.
const enUn = (bouts) => { const lu = bouts.map(([x]) => x).join(' '); return lu.length > RANGEE ? bouts : [[lu, bouts.map(([x, html = e(x)]) => html).join(' ')]]; };
const enRangees = (bouts) => {
  const rangees = [];
  for (const [lu, html = e(lu)] of bouts) {
    const derniere = rangees.at(-1);
    if (derniere && derniere.lu.length + 1 + lu.length <= RANGEE) Object.assign(derniere, { lu: `${derniere.lu} ${lu}`, html: `${derniere.html} ${html}` });
    else rangees.push({ lu, html });
  }
  return rangees.map(({ html }) => `<span class="rangee">${html}</span>`).join(' ');
};

// t : les textes de la langue (« leProchain », « ceSoir », « journee »). avecPage(m) : ce match a sa page dans cette langue. statutDe(m) :
// « Reporté », ou rien. combienDeBars(m) : les bars qui l’annoncent ; barsDuMatch(m) : ce nombre en mots, ou rien. depuis(m) : « Commencé à
// 21:00 ». suivis : les clubs que l’on suit d’abord, du plus suivi au moins suivi (leurs clés).
export const morceauxDUneCompetition = ({ langue = 'fr', t, maintenant, avecPage, statutDe, combienDeBars, barsDuMatch, depuis, suivis }) => {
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
  // « 7 matchs mercredi », « 10 matchs mardi et mercredi », « 10 matchs de mardi à jeudi » : cette semaine.
  const auxJours = (matchs) => {
    const jours = desJours(matchs).map(({ matchs: [m] }) => semaine(m));
    return remplir(tj.aux[['unJour', 'deuxJours'][jours.length - 1] ?? 'jours'], { matchs: compter(matchs.length), debut: jours[0], fin: jours.at(-1) });
  };
  const rangsSuivis = (m) => lesDeux(m).map(({ cle }) => suivis.indexOf(cle)).filter((i) => i >= 0);
  const estSuivi = (m) => rangsSuivis(m).length > 0;
  // Dans l’ordre des coups d’envoi ; à la même minute, les clubs que l’on suit d’ici d’abord (« Lille – Slovan Bratislava » avant « AEK
  // Athènes – Rome »).
  const dansLOrdre = (matchs) => matchs.toSorted((a, b) => a.debut - b.debut || Math.min(...rangsSuivis(a), suivis.length) - Math.min(...rangsSuivis(b), suivis.length) || a.slug.localeCompare(b.slug));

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
    const plis = desJours(matchs).map(({ matchs: duJour }) => `<details class="pli"><summary>${laDate(duJour)} <small>${e(compter(duJour.length))}</small>${quiJoue(duJour)}</summary>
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
  // clubs français de cette coupe ; la page le dit partout.
  const laCompetition = ({ nom, dit = nom, avecArticle = nom, tous, toutes, suivants, commences, enFrance = false, partielle = false }) => {
    const sesMatchs = dansLOrdre(tous);
    const { moment, journee, avant, devant, apres: ensuite, entamee } = laJournee(suivants, maintenant, sesMatchs);
    const annonce = lAnnonce(sesMatchs, maintenant);
    const dites = aJouer(journee);
    const prochain = aJouer(suivants)[0] ?? null;
    const combienEnTout = aJouer([...avant, ...journee]).length;
    const nombre = combienEnTout === 1 ? 'un' : 'plusieurs';
    const treve = apresUneTreve(tous, prochain, maintenant);
    const question = questionDuSoir({ matchs: tous, prochain, maintenant, sujet: { competition: dit }, t, langue });

    // « 10 matchs, à l’heure de Paris » ; la journée entamée, « encore 3 matchs, … ».
    const combien = (n, { reste = false } = {}) => {
      const matchs = partielle ? remplir(tj.deFrancais, { matchs: compter(n) }) : compter(n);
      return remplir(enFrance ? tj.sansParis : tj.combien, { matchs: reste ? remplir(tj.encore, { matchs }) : matchs });
    };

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
        nom: avecArticle, competition: dit, dates, Dates: capitale(dates), Avant: annonce.avant.length ? capitale(lesDates(annonce.avant, langue)) : '',
        matchs: compte(n, entiere), ensemble: compte(n + annonce.avant.length, false), autres: n - 1, fin: voix.jour(annonce.journee.at(-1).debut),
        match: nomDuMatch(premier), quand: quandDe(premier), coup: quandDe(premier, semaine(premier)),
      };
    })();
    const titre = valeurs && tj.titres[cle].map((modele) => remplir(modele, valeurs)).find((x) => x.length <= TITRE_MAX);
    // Les dates, combien de matchs, le premier coup d’envoi : rien qui ne soit faux le lendemain. Un match dont l’heure n’est pas fixée ne donne
    // pas un premier coup d’envoi ; un seul jour ne se dit pas « jour par jour ».
    const descriptions = (() => {
      if (!valeurs) return [];
      const [premier] = annonce.journee;
      const sansHeure = annonce.journee.some((m) => !m.heureConfirmee && joursEntre(premier.debut, m.debut) === 0);
      const modeles = annonce.avant.length ? tj.descriptions.avecAvant : sansHeure ? tj.descriptions.sansHeure : cle === 'reprise' && valeurs.autres < 2 ? tj.descriptions.journee : tj.descriptions[cle] ?? tj.descriptions.journee;
      const plusieursJours = annonce.avant.length > 0 || desJours(annonce.journee).length > 1;
      return modeles.filter((modele) => plusieursJours || !modele.includes(tj.jourParJour)).map((modele) => remplir(modele, valeurs));
    })();
    // « Premier League / ce week-end », « Ligue Europa, / les clubs français » ; ou, sans ces mots-là dans la langue, « La reprise / de la Bundesliga ».
    const lignesDuTitre = tj.moment[cle] ? [[partielle ? `${dit},` : dit, 'nom'], [tj.moment[cle], 'nom']] : [[tj.devant[cle]], ...lignesDuNom(`de ${cle === 'reprise' ? avecArticle : dit}`, { seule: 9 })];
    const titreDesMatchs = (() => {
      const quoi = partielle ? 'partielle' : combienEnTout === 1 ? 'un' : treve && moment === 'weekEnd' && tj.titre.reprise ? 'reprise' : moment;
      const dite = remplir(tj.titre[quoi], { competition: dit, nom: avecArticle });
      return desJours(journee).length > 1 ? dite : dite.replace(`, ${tj.jourParJour}`, '');
    })();

    // ---------- Le premier écran ----------
    // Un week-end sans match, quand la page sait pourquoi : une coupe que les textes connaissent, ou la trêve. Sinon elle se tait : ses dates suffisent.
    const laCoupe = (pause) => (tj.coupes.includes(pause?.coupe) ? pause.coupe : '');
    const pauses = weekEndsDeCoupe(nom, toutes, maintenant).filter(laCoupe);
    const pasCeWeekEnd = (() => {
      if (!weekEndSansMatch(nom, toutes, maintenant)) return '';
      const coupe = laCoupe(pauses.find((pause) => pause.ceWeekEnd));
      return coupe ? remplir(tj.pasCeWeekEnd.coupe, { coupe }) : treve ? tj.pasCeWeekEnd.treve : '';
    })();
    const lien = (ancre, texte) => `<a href="#${ancre}">${e(texte)}</a>`;
    const duJour = aJouer([...avant, ...journee]).filter(estDuJour);
    // Les matchs qui se jouent ont-ils commencé ensemble ? Leur heure.
    const heureCommune = commences.length && commences.every((m) => m.debut === commences[0].debut) ? voix.heure(commences[0].debut) : '';

    // Ce qui se joue, en bouts de phrase : « 5 matchs, à 16:00. », vers leur chapitre ; un seul, son nom.
    const enCours = (avant, heure) => {
      const dit = commences.length > 1 ? compter(commences.length) : nomDuMatch(commences[0]);
      const fin = heureCommune ? ',' : '.';
      return enUn([[avant], [`${dit}${fin}`, `${lien('titre-commence', dit)}${fin}`], heureCommune && [remplir(heure, { heure: heureCommune })]].filter(Boolean));
    };
    // « Un match de Premier League ce soir ? Oui : 7 matchs, à l’heure de Paris. » Un seul : son heure. Plus aucun à venir, mais ils se jouent :
    // « Oui : 7 matchs, depuis 21:00. » De quelques matchs d’une coupe, la page ne dit pas combien.
    const laReponse = () => {
      const toutCourt = question.reponse ? [[question.reponse.replace(/\s*:$/, '.')]] : [];
      if (!duJour.length) return commences.length && heureCommune && estDuJour(commences[0]) && !partielle ? enCours(tj.oui.commences, tj.oui.depuis) : toutCourt;
      if (duJour.length === 1) return duJour[0].heureConfirmee ? [[remplir(tj.oui.un, { heure: heureDe(duJour[0]) })]] : toutCourt;
      if (partielle) return toutCourt;
      const reste = tous.some((m) => estDuJour(m) && m.debut <= maintenant);
      return [[remplir(reste ? tj.oui.encore : tj.oui.plusieurs, { combien: combien(duJour.length, { reste }) })]];
    };
    // « Déjà commencés : 5 matchs, à 16:00. », quand d’autres viennent aujourd’hui (sinon, la réponse le dit) : vrai même une heure après.
    const ceQuiSeJoue = () => (commences.length && duJour.length ? enCours(commences.length > 1 ? tj.enCours.plusieurs : tj.enCours.un, tj.enCours.heure) : []);
    // Ce qui se joue d’ici la journée et que l’écran ne montre pas (un fan de Newcastle ne doit pas partir en croyant que son club attend
    // dimanche) : un match, son heure et qui joue ; plusieurs, leur nombre et leurs jours, vers leur liste.
    const dIciLa = () => {
      const [premier, ...autres] = aJouer(avant).filter((m) => !devant.includes(m));
      if (!premier) return [];
      const modele = devant.length ? tj.puis : tj.dIciLa;
      if (autres.length) return [[remplir(modele, { quoi: auxJours([premier, ...autres]) }), e(modele).replace('{quoi}', () => lien('titre-avant', auxJours([premier, ...autres])))]];
      const [quand, qui] = [quandDe(premier, semaine(premier)), nomDuMatch(premier)];
      return [[`${t.leProchain} ${quand},`, `${e(t.leProchain)} <time datetime="${debutDe(premier)}">${e(quand)}</time>,`], [`${qui}.`, `${avecPage(premier) ? `<a href="${voix.adresse(premier)}">${e(qui)}</a>` : e(qui)}.`]];
    };

    // Le programme en mots, avant l’objet : « matchs premier league ce week-end » a sa réponse là, sans défiler. La question du soir passe devant
    // un jour de match, ou quand un match en tête finit une journée ; dessous les autres jours, avec ce qui se joue déjà, ce qui se joue d’ici la
    // journée, et un week-end sans match quand la semaine en a. Tout ce bloc n’est vrai qu’aujourd’hui : hors de l’extrait d’un moteur.
    // apres(message) : le bouton, l’envoi à la bande, le fait, ce que fait l’appli et où elle en est (chaque langue a les siens).
    const leProgramme = (apres) => {
      const pauseDAbord = moment !== 'semaine' && pasCeWeekEnd;
      // Un jour de match, la réponse a déjà dit « heure de Paris » : les dates de la journée et son compte tiennent sur une rangée.
      const compteDit = duJour.length && devant.length ? compter(dites.length) : combien(dites.length, { reste: entamee && dites.length > 1 });
      const dates = `<p class="horaires__dates">${pauseDAbord ? `<span${SANS_EXTRAIT}>${e(pasCeWeekEnd)}</span> ` : ''}<b>${enHaut(capitale(lesDates(dites, langue)))}</b> <span>${e(compteDit)}</span></p>`;
      const options = { langue, suivi: estSuivi, autres: (n) => remplir(tj.autres, { n }), aujourdhui: jourDeParis(maintenant) };
      const tableau = horaires([{ matchs: devant }, { titre: dates, matchs: dites }], { ...options, entetes: tj.entetes });
      const rangees = enRangees([
        [question.question, `<span class="prochain__question">${e(question.question)}</span>`],
        ...laReponse().map(([lu, html = e(lu)]) => [lu, `<span class="prochain__reponse">${html}</span>`]),
        ...ceQuiSeJoue(), ...dIciLa(),
        !pauseDAbord && pasCeWeekEnd && [pasCeWeekEnd],
      ].filter(Boolean));
      const laQuestion = `<div class="horaires__question regarder-quand"${SANS_EXTRAIT}>${rangees}</div>`;
      // À la bande : tout ce qui se joue entre les deux dates que dit le message, et la page.
      const envoyes = devant.length ? aJouer([...avant, ...journee]) : dites;
      const message = (adresse) => remplir(tj.message[nombre], {
        competition: partielle ? `${dit}, ${tj.moment.partielle}` : dit, dates: lesDates(envoyes, langue), horaires: horairesEnTexte([{ matchs: envoyes }], { ...options, auPlus: LIGNES_D_UN_MESSAGE }), adresse,
      });
      return `<div class="scene__mots page">
<div class="programme">
${(question.aujourdhui || devant.length ? [laQuestion, tableau] : [tableau, laQuestion]).join('\n')}
</div>
${apres(message)}
</div>`;
    };
    // « Comment trouver un bar pour ces matchs » : au premier écran, vers l’aide plus bas (ouLesRegarder). « Pas encore de bar pour ces matchs » se
    // lisait : aucun bar ne les passe ; et l’aide était six écrans plus bas, sans que rien ne la dise.
    const versLAide = lien('titre-ou', tj.trouverUnBar[nombre]);

    // ---------- La feuille ----------
    // Sous le titre du programme : la compétition en une phrase, et ce qui manque à la liste de Baromatch, quand il y manque quelque chose.
    const intro = (phrase) => [phrase, partielle ? tj.partielle : clubsConnus && clubsConnus < CLUBS_AU_MOINS ? remplir(tj.incomplete, { competition: dit }) : ''].filter(Boolean).join(' ');

    // Ce qui se joue d’ici la journée : avant elle sur la feuille, dans l’ordre des jours (le premier écran a déjà donné la journée). Le lien
    // « D’ici là : 10 matchs mardi et mercredi. » y mène.
    const dIciLaJournee = (classe = '') => {
      if (!avant.length) return '';
      const fin = moment === 'prochains' && avant.every((m) => jourDeParis(m.debut) >= semaineDe(maintenant).vendredi);
      return chapitre({ id: 'titre-avant', titre: tj.avant[fin ? 'fin' : moment] ?? tj.avant.autre, classe, corps: enLignes(avant) });
    };

    // « Le calendrier jusqu’au 31 janvier 2027 » : ce qui suit la journée, un pli par jour ; devant, combien de matchs, les week-ends laissés à une
    // coupe, puis ce que la langue ajoute (dit). Le dernier jour est celui de cette compétition : au-delà, la page ne sait pas encore.
    const leCalendrier = (enPlus = '') => {
      if (!ensuite.length || !dites.length) return '';
      const court = (jour) => voix.jour(Date.parse(`${jour}T12:00:00Z`)).split(' ').slice(1);
      const dernier = jourDeParis(ensuite.at(-1).debut);
      const sansMatch = pauses.filter((pause) => pause.samedi > jourDeParis(dites.at(-1).debut)).map((pause) => {
        const [samedi, dimanche] = [court(pause.samedi), court(pause.dimanche)];
        return remplir(tj.pause, { jours: `${samedi[1] === dimanche[1] ? samedi[0] : samedi.join(' ')}${voix.et}${dimanche.join(' ')}`, competition: dit, coupe: laCoupe(pause) });
      });
      const n = aJouer(ensuite).length;
      return chapitre({
        id: 'titre-jours', titre: remplir(tj.calendrier, { jour: `${court(dernier).join(' ')} ${dernier.slice(0, 4)}` }), classe: 'les-jours', intro: [n && `${combien(n)}.`, ...sansMatch, enPlus].filter(Boolean).join(' '), corps: enPlis(ensuite),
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
      const ceJour = cesMatchs.filter(estDuJour);
      const [exemple] = (ceJour.length ? ceJour : cesMatchs).toSorted((a, b) => rangsSuivis(b).length - rangsSuivis(a).length || Math.min(...rangsSuivis(a), suivis.length) - Math.min(...rangsSuivis(b), suivis.length) || a.debut - b.debut);
      const pleine = !partielle && [ceJour, cesMatchs].map(lHeurePleine).find((heure) => heure?.matchs.length > 2);
      const deJour = cesMatchs.find((m) => heureDuJour(m.debut) < LE_SOIR);
      const ferie = cesMatchs.find((m) => estFerie(jourDeParis(m.debut)));
      const tard = cesMatchs.findLast((m) => VOIX.fr.heure(m.debut) >= TARD);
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
        ...parDate,
        samediTroisHeures && [e(tj.ou.regle), e(tj.ou.regleSuite)],
        parDate.length < 2 && !samediTroisHeures && tard && [e(remplir(tj.ou.tard, { heure: voix.heure(tard.debut), fin: voix.heure(tard.debut + UN_MATCH_MS) })), e(tj.ou.tardSuite)],
      ].filter(Boolean);
      return chapitre({
        id: 'titre-ou', titre: tj.ou[combienEnTout > 1 ? 'titre' : combienEnTout ? 'un' : 'aucun'], classe: 'ou', intro: sansBar ? `${tj.ou.intro}${conseils.length ? ` ${tj.ou.introSuite}` : ''}` : '',
        corps: `${conseils.length ? `<div${SANS_EXTRAIT}>\n<ol class="etapes">\n${conseils.map(([fort, suite]) => `<li><strong>${fort}</strong> <span>${suite}</span></li>`).join('\n')}\n</ol>\n</div>\n` : ''}${sommaire(liens)}\n<p class="regarder-note">${e(tj.ou.chaine)}</p>`,
      });
    };

    // Les clubs de la page : tous ceux d’un championnat ; d’une coupe, ceux qui ont un match à venir (les autres sont dehors).
    const clubs = [...new Map((CHAMPIONNATS.has(nom) && suivants.length ? aJouer(tous).filter((m) => m.debut > maintenant - DEUX_MOIS_MS) : [...commences, ...suivants]).flatMap(lesDeux).map((club) => [club.cle, club])).values()];
    // Chacun avec son disque et le jour et l’heure de son prochain match dans cette compétition : « Arsenal, mer. 30 déc., 20:30 », dans l’ordre des
    // noms, ceux des matchs de la page (« Porto », jamais « FC Porto » sous la lettre F). adresse(club) : sa page dans cette langue ; rien, il n’y est pas.
    const lesClubs = (adresse) => {
      const siens = clubs.map((club) => ({ club, ou: adresse(club), nomDit: tj.nomsEntiers[club.cle] ?? club.court })).filter(({ ou }) => ou).toSorted((a, b) => a.nomDit.localeCompare(b.nomDit, langue));
      if (!siens.length) return '';
      const quandJoue = ({ cle: sien }) => {
        const m = aJouer(suivants).find((x) => lesDeux(x).some((club) => club.cle === sien));
        if (!m) return '';
        const [nomDuJour, numero, mois] = voix.jour(m.debut).split(' ');
        const jour = langue === 'fr' ? `${nomDuJour.slice(0, 3)}. ${numero} ${MOIS_COURTS[mois] ?? mois}` : `${nomDuJour.slice(0, 3)} ${numero} ${mois.slice(0, 3)}`;
        return ` <small><time datetime="${debutDe(m)}">${enHaut(insecable(jour))}${m.heureConfirmee ? ` ${e(insecable(voix.heure(m.debut)))}` : ''}</time></small>`;
      };
      return chapitre({
        id: 'titre-clubs', titre: remplir(tj.clubs[partielle ? 'partielle' : 'tous'], { nom: avecArticle }), corps: `<ul class="ecurie">
${siens.map(({ club, ou, nomDit }) => `<li><a href="${ou}">${insigne(club, { taille: TAILLES.liste, fond: FOND_DES_PAGES })}<b>${e(nomDit)}</b>${quandJoue(club)}</a></li>`).join('\n')}
</ul>`,
      });
    };

    return {
      journee, avant, prochain, question, titre, descriptions, lignesDuTitre, titreDesMatchs, intro, versLAide, leProgramme, dIciLaJournee, leCalendrier, ouLesRegarder, lesClubs,
      // Les matchs que la page montre en grand et qui se jouent, dans l’ordre des jours : la liste de ses données structurées.
      aLister: aJouer(journee.length ? [...avant, ...journee] : suivants),
    };
  };

  return { commence, dansLOrdre, releves, enAffiches, leMur, enSceneAvecLesMots, laCompetition };
};

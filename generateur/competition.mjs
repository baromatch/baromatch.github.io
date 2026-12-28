// La page d’une compétition, la même en français (suivre.mjs, /matchs/competition/…) et en anglais (anglais.mjs, /en/…) : au premier écran, la
// journée qui vient en mots, une ligne par match ; dessous, son mur d’affiches, ce qui se joue d’ici elle, « Où les regarder », le calendrier
// en plis, et ses clubs, chacun avec son prochain match. Les mêmes morceaux, dans le même ordre ; chaque langue a ses mots (suivre.json, et le
// bloc « competition » d’en.json, aux mêmes clés), ses noms de clubs et ses liens (langue.mjs, VOIX). Ce qui est « la journée » et ce qui est
// vrai un lundi ou un soir de match se décide dans journee.mjs.
import { TITRE_MAX } from './bornes.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { HEURE_MS } from './donnees.mjs';
import { FOND_DES_PAGES } from './gabarits.mjs';
import { estFerie, heureDuJour, jourDeParis } from './heure.mjs';
import { insigne, paireDInsignes, TAILLES } from './insigne.mjs';
import { desJours, enHaut, horaires, horairesEnTexte, lesDates, lHeurePleine, weekEndsDeCoupe, weekEndSansMatch } from './journee.mjs';
import { debutDe } from './jsonld.mjs';
import { VOIX } from './langue.mjs';
import { chapitre, etatDuMatch, plisEnDeux, rangDuMatch, rangs, SANS_EXTRAIT, sommaire } from './scene.mjs';
import { capitale, echapper as e } from './texte.mjs';
import { lignesDuNom } from './titre.mjs';

// Le mur d’affiches porte une journée de championnat (9 ou 10 matchs), et le premier soir d’une coupe d’Europe.
const JOURNEE_OUVERTE = 9;
// Avant 17 h, un bar du soir est souvent fermé ; après 20 h 30, le match finit tard (deux heures environ, mi-temps comprise).
const LE_SOIR = 17;
const TARD = '20:30';
const UN_MATCH_MS = 2 * HEURE_MS;
// La Ligue 1 et la Bundesliga, les plus petites des compétitions suivies.
const CLUBS_AU_MOINS = 18;
// Les mois, en court, sous un club.
const MOIS_COURTS = { janvier: 'janv.', février: 'févr.', avril: 'avr.', juillet: 'juil.', septembre: 'sept.', octobre: 'oct.', novembre: 'nov.', décembre: 'déc.' };
const insecable = (texte) => texte.replaceAll(' ', '\u00a0');
const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const lesDeux = (m) => [m.domicile, m.exterieur];

// Des bouts de phrase ([ce qui se lit, son HTML]) sur des rangées de RANGEE signes au plus : la coupe est la même sur chaque téléphone et
// dans chaque police, et le premier écran ne bouge pas quand celle du site arrive (competition.css, .rangee).
const RANGEE = 47;
const enRangees = (bouts) => {
  const rangees = [];
  for (const [lu, html] of bouts) {
    const derniere = rangees.at(-1);
    if (derniere && derniere.lu.length + 1 + lu.length <= RANGEE) Object.assign(derniere, { lu: `${derniere.lu} ${lu}`, html: `${derniere.html} ${html}` });
    else rangees.push({ lu, html });
  }
  return rangees.map(({ html }) => `<span class="rangee">${html}</span>`).join(' ');
};

// t : les textes de la langue (« leProchain », « journee »). avecPage(m) : ce match a sa page dans cette langue. statutDe(m) : « Reporté », ou
// rien. combienDeBars(m) : les bars qui l’annoncent ; barsDuMatch(m) : ce nombre en mots, ou rien. depuis(m) : « Commencé à 21:00 ». suivis : les
// clubs que l’on suit d’abord, du plus suivi au moins suivi (leurs clés).
export const morceauxDUneCompetition = ({ langue = 'fr', t, maintenant, avecPage, statutDe, combienDeBars, barsDuMatch, depuis, suivis }) => {
  const tj = t.journee;
  const voix = VOIX[langue];
  const commence = (m) => etatDuMatch(m, maintenant) === 'commence';
  const nomDuMatch = (m) => `${m.domicile.court}${voix.entre}${m.exterieur.court}`;
  const heureDe = (m) => (m.heureConfirmee ? voix.heure(m.debut) : tj.aConfirmer);
  const quandDe = (m) => (m.heureConfirmee ? `${voix.jour(m.debut)}${tj.a}${voix.heure(m.debut)}` : `${voix.jour(m.debut)}, ${tj.aConfirmer}`);
  const semaineDe = (m) => voix.jour(m.debut).split(' ')[0];
  const compter = (n) => `${n} ${(langue === 'fr' ? n < 2 : n === 1) ? tj.match : tj.matchs}`;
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
    const dit = commence(m) ? e(depuis(m)) : combienDeBars(m) ? barsDuMatch(m).trim() : '';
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

  // ---------- Le premier écran ----------
  // Pourquoi un championnat ne joue pas ce week-end-là : une coupe que les textes connaissent, ou rien quand la page ne sait pas.
  const laCoupe = (pause) => (tj.coupes.includes(pause?.coupe) ? pause.coupe : '');

  // Le programme en mots, avant l’objet : « matchs premier league ce week-end » a sa réponse là, sans défiler. La question du soir passe devant
  // un jour de match (ses matchs la suivent, d’abord), dessous les autres jours, avec le prochain match s’il se joue avant cette journée. Un
  // championnat sans match ce week-end le dit, et pourquoi quand il le sait : « Rien ce week-end : Coupe d’Angleterre. », « … : c’est la
  // trêve. », vrai cette semaine seulement.
  // apres : le bouton, l’envoi à la bande, le fait, ce que fait l’appli et où elle en est (chaque langue a les siens).
  const leProgramme = ({ journee, avant, devant, reprise, prochain, question, nom, tous, apres }) => {
    const dites = journee.filter((m) => !m.statut);
    const [pause] = weekEndsDeCoupe(nom, tous, maintenant).filter((x) => x.ceWeekEnd);
    const rien = !weekEndSansMatch(nom, tous, maintenant) ? '' : reprise ? tj.rienCeWeekEndTreve : laCoupe(pause) ? remplir(tj.rienCeWeekEndCoupe, { coupe: laCoupe(pause) }) : tj.rienCeWeekEnd;
    const dates = `<p class="horaires__dates">${rien ? `<span${SANS_EXTRAIT}>${e(rien)}</span> ` : ''}<b>${enHaut(capitale(lesDates(dites, langue)))}</b> <span>${e(remplir(tj.combien, { matchs: insecable(compter(dites.length)) }))}</span></p>`;
    const groupes = [{ matchs: devant, entier: true }, { titre: dates, matchs: dites }];
    const options = { langue, suivi: estSuivi, autres: (n) => remplir(tj.autres, { n }) };
    const tableau = horaires(groupes, { ...options, entetes: tj.entetes });
    // Un match a lieu, se joue ou s’est joué aujourd’hui ? Sa réponse passe devant ; sinon, dessous, avec le prochain s’il vient avant la
    // journée : son jour (cette semaine) et son heure, puis qui joue. Ce qui n’est vrai qu’aujourd’hui reste hors de l’extrait d’un moteur.
    const reponse = question.reponse.replace(/\s*:$/, '.');
    const suivant = !question.aujourdhui && avant.includes(prochain) && !devant.includes(prochain) && prochain;
    const laReponse = `<p class="horaires__question regarder-quand">${enRangees([
      [question.question, `<span class="prochain__question">${e(question.question)}</span>`],
      reponse && [reponse, `<span class="prochain__reponse"${SANS_EXTRAIT}>${e(reponse)}</span>`],
      suivant && [`${t.leProchain} ${semaineDe(suivant)}${tj.a}${heureDe(suivant)},`, `<span${SANS_EXTRAIT}>${e(t.leProchain)} <time datetime="${debutDe(suivant)}">${e(suivant.heureConfirmee ? `${semaineDe(suivant)}${tj.a}${heureDe(suivant)}` : `${semaineDe(suivant)}, ${tj.aConfirmer}`)}</time>,</span>`],
      suivant && [`${nomDuMatch(suivant)}.`, `<span${SANS_EXTRAIT}>${avecPage(suivant) ? `<a href="${voix.adresse(suivant)}">${e(nomDuMatch(suivant))}</a>` : e(nomDuMatch(suivant))}.</span>`],
    ].filter(Boolean))}</p>`;
    // Ce qu’on envoie à la bande : le programme entier, et la page.
    const message = (adresse) => remplir(tj.message, { competition: nom, dates: lesDates([...devant, ...dites], langue), horaires: horairesEnTexte(groupes, options), adresse });
    return `<div class="scene__mots page">
<div class="programme">
${(question.aujourdhui || devant.length ? [laReponse, tableau] : [tableau, laReponse]).join('\n')}
</div>
${apres(message)}
</div>`;
  };

  // La réponse juste après le titre, l’objet ensuite : ce que lisent un moteur, un lecteur d’écran et la touche Tabulation suit ce que voit un
  // téléphone (l’objet est sous les mots) ; à l’ordinateur, il reste à leur droite (competition.css, suivre.css).
  const enSceneAvecLesMots = (mots, objet) => `${mots}\n${objet}`;

  // Le titre de la scène : ce qu’on a tapé, quand c’est vrai. cle : « weekEnd », « semaine », « reprise », « prochains ». « Premier League / ce
  // week-end » ; ou, sans ces mots-là dans la langue, « La reprise / de la Bundesliga ». nom : « Bundesliga » ; de : « de la Bundesliga ».
  const lignesDuTitre = (cle, { nom, de }) => (tj.moment[cle] ? [[nom, 'nom'], [tj.moment[cle], 'nom']] : [[tj.devant[cle]], ...lignesDuNom(cle === 'reprise' ? de : `de ${nom}`, { seule: 9 })]);

  // Chaque club de la compétition joue cette journée : la page a tous ses matchs. D’une coupe d’Europe, elle n’a parfois que ceux des clubs
  // français. tous : les matchs de la compétition dans les données, joués ou à venir ; peu de clubs dans les données ne font pas une petite
  // compétition.
  const estEntiere = (journee, tous) => journee.filter((m) => !m.statut).length * 2 >= Math.max(CLUBS_AU_MOINS, new Set(tous.flatMap(lesDeux).map(({ cle }) => cle)).size);
  // Ce que le titre et la description prennent entre accolades : « les 10 matchs de Premier League » quand la journée est entière, sinon « 3
  // matchs de Ligue Europa ».
  const valeursDe = (journee, { nom, competition, tous }) => {
    const dites = journee.filter((m) => !m.statut);
    const [premier] = dites;
    if (!premier) return null;
    const n = dites.length;
    return {
      nom, competition, dates: lesDates(dites, langue), Dates: capitale(lesDates(dites, langue)), match: nomDuMatch(premier), quand: quandDe(premier), jour: semaineDe(premier), heure: heureDe(premier),
      matchs: remplir(n === 1 ? tj.compte.un : estEntiere(journee, tous) ? tj.compte.tous : tj.compte.certains, { n, competition }),
    };
  };
  const titres = (cle, valeurs) => tj.titres[cle].map((modele) => remplir(modele, valeurs)).filter((x) => x.length <= TITRE_MAX);
  // Un seul jour ne se dit pas « jour par jour ».
  const descriptions = (cle, valeurs, journee) => (tj.descriptions[cle] ?? tj.descriptions.journee)
    .filter((modele) => desJours(journee.filter((m) => !m.statut)).length > 1 || !tj.jourParJour || !modele.includes(tj.jourParJour)).map((modele) => remplir(modele, valeurs));

  // ---------- La feuille ----------
  // « 59 matchs d’ici le 31 janvier 2027, à l’heure de Paris. » matchs : ceux qui se jouent. Le dernier jour est celui de cette compétition :
  // au-delà, la page ne sait pas encore. Puis, à part, le jour où la page a été refaite.
  const enCompte = (matchs) => {
    const aJouer = matchs.filter((m) => !commence(m));
    if (!aJouer.length) return '';
    const dernier = aJouer.at(-1).debut;
    return remplir(tj.enCompte, { matchs: compter(aJouer.length), jour: `${voix.jour(dernier).split(' ').slice(1).join(' ')} ${jourDeParis(dernier).slice(0, 4)}` });
  };
  const misAJour = remplir(tj.misAJour, { jour: voix.jour(maintenant) });

  // « Le calendrier jusqu’au 31 janvier 2027 » : ce qui suit la journée, un pli par jour ; devant, les week-ends laissés à une coupe, et le retour,
  // puis ce que la langue ajoute (dit).
  const leCalendrier = (ensuite, { nom, tous, dit = '' }) => {
    if (!ensuite.length) return '';
    const dernier = ensuite.at(-1).debut;
    const court = (jour) => voix.jour(Date.parse(`${jour}T12:00:00Z`)).split(' ').slice(1);
    const pauses = weekEndsDeCoupe(nom, tous, maintenant).filter(laCoupe).map((pause) => {
      const [samedi, dimanche] = [court(pause.samedi), court(pause.dimanche)];
      const jours = `${samedi[1] === dimanche[1] ? samedi[0] : samedi.join(' ')}${voix.et}${dimanche.join(' ')}`;
      return remplir(tj.pause, { jours, competition: nom, coupe: laCoupe(pause), retour: voix.jour(pause.retour) });
    });
    return chapitre({
      id: 'titre-jours', titre: remplir(tj.calendrier, { jour: `${court(jourDeParis(dernier)).join(' ')} ${jourDeParis(dernier).slice(0, 4)}` }), classe: 'les-jours', intro: [...pauses, dit].filter(Boolean).join(' '), corps: enPlis(ensuite),
    });
  };

  // « Où les regarder à Paris ? » : la page n’invente aucun bar, et aide quand même. Ce qui décide d’un bar se lit dans la journée elle-même : la
  // question à poser, avec un vrai match ; l’heure où plusieurs matchs se jouent ensemble (un écran n’en montre qu’un) ; un jour férié ; un coup
  // d’envoi en plein jour (un bar du soir est encore fermé). Une soirée d’Europe n’a rien de tout cela : l’heure où elle finit. En anglais, la
  // question à poser reste en français : c’est celle du comptoir ; et, pour qui vient d’Angleterre, la règle du samedi 15 h, qui s’arrête à la
  // frontière.
  const ouLesRegarder = (journee, { intro = '', liens, note = '' }) => {
    const dites = journee.filter((m) => !m.statut && m.heureConfirmee);
    const pleine = lHeurePleine(dites);
    // L’exemple : le match le plus attendu d’ici, deux clubs suivis d’abord, puis l’ordre de la liste (le PSG en tête).
    const [exemple] = dites.toSorted((a, b) => rangsSuivis(b).length - rangsSuivis(a).length || Math.min(...rangsSuivis(a), suivis.length) - Math.min(...rangsSuivis(b), suivis.length) || a.debut - b.debut);
    const deJour = dites.find((m) => heureDuJour(m.debut) < LE_SOIR);
    const ferie = dites.find((m) => estFerie(jourDeParis(m.debut)));
    const quandDit = (m) => ({ match: nomDuMatch(m), jour: semaineDe(m), Jour: capitale(semaineDe(m)), heure: voix.heure(m.debut) });
    const laPhrase = (m) => remplir(tj.ou.phrase, { match: lesDeux(m).map((club) => club.court).join(VOIX.fr.entre), jour: VOIX.fr.jour(m.debut).split(' ')[0], heure: VOIX.fr.heure(m.debut) });
    const auComptoir = (m) => (langue === 'fr' ? e(laPhrase(m)) : `<q lang="fr">${e(laPhrase(m))}</q>`);
    const samediTroisHeures = tj.ou.regle && dites.some((m) => new Date(m.debut).getUTCDay() === 6 && VOIX.fr.heure(m.debut) === '16:00');
    const conseils = [
      exemple && [e(tj.ou.demande), e(tj.ou.demandeSuite).replace('{phrase}', () => auComptoir(exemple))],
      pleine?.matchs.length > 2 && [e(remplir(tj.ou.ensemble, { ...quandDit(pleine.matchs[0]), n: pleine.matchs.length })), e(tj.ou.ensembleSuite)],
      ferie && [enHaut(remplir(tj.ou.ferie, { Jour: capitale(voix.jour(ferie.debut)) })), e(tj.ou.ferieSuite)],
      deJour && [e(remplir(tj.ou.deJour, quandDit(deJour))), e(tj.ou.deJourSuite)],
      samediTroisHeures && [e(tj.ou.regle), e(tj.ou.regleSuite)],
    ].filter(Boolean);
    const tard = dites.findLast((m) => VOIX.fr.heure(m.debut) >= TARD);
    if (conseils.length < 3 && tard) conseils.push([e(remplir(tj.ou.tard, { heure: voix.heure(tard.debut), fin: voix.heure(tard.debut + UN_MATCH_MS) })), e(tj.ou.tardSuite)]);
    return chapitre({
      id: 'titre-ou', titre: tj.ou.titre, classe: 'ou', intro,
      corps: `${conseils.length ? `<ol class="etapes">\n${conseils.map(([titre, suite]) => `<li><strong>${titre}</strong> <span>${suite}</span></li>`).join('\n')}\n</ol>\n` : ''}${sommaire(liens)}${note ? `\n<p class="regarder-note">${e(note)}</p>` : ''}`,
    });
  };

  // Les clubs, chacun avec son disque et le jour et l’heure de son prochain match dans cette compétition : « Arsenal, mer. 30 déc., 20:30 ».
  // clubs : [{ cle, nom, adresse, dessin }], dans l’ordre de la page.
  const lesClubs = (clubs, joues, { titre }) => {
    if (!clubs.length) return '';
    const parDate = joues.toSorted((a, b) => a.debut - b.debut);
    const quandJoue = (cle) => {
      const m = parDate.find((x) => lesDeux(x).some((club) => club.cle === cle));
      if (!m) return '';
      const [semaine, numero, mois] = voix.jour(m.debut).split(' ');
      const jour = langue === 'fr' ? `${semaine.slice(0, 3)}. ${numero} ${MOIS_COURTS[mois] ?? mois}` : `${semaine.slice(0, 3)} ${numero} ${mois.slice(0, 3)}`;
      return ` <small><time datetime="${debutDe(m)}">${enHaut(insecable(jour))}${m.heureConfirmee ? ` ${e(insecable(voix.heure(m.debut)))}` : ''}</time></small>`;
    };
    return chapitre({
      id: 'titre-clubs', titre, corps: `<ul class="ecurie">
${clubs.map(({ cle, nom, adresse, dessin }) => `<li><a href="${adresse}">${insigne(dessin, { taille: TAILLES.liste, fond: FOND_DES_PAGES })}<b>${e(nom)}</b>${quandJoue(cle)}</a></li>`).join('\n')}
</ul>`,
    });
  };

  return { commence, dansLOrdre, misAJour, enLignes, enAffiches, leMur, leProgramme, enSceneAvecLesMots, lignesDuTitre, estEntiere, valeursDe, titres, descriptions, enCompte, leCalendrier, ouLesRegarder, lesClubs };
};

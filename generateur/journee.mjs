// La journée qui vient d’une compétition, en mots : ce que cherche quelqu’un qui tape « matchs premier league ce week-end », « match de
// Ligue 1 ce soir » ou « reprise bundesliga », le jour où il le tape. Une seule règle, pour les pages en français (suivre.mjs) et leurs
// jumelles en anglais (anglais.mjs).
// Une journée, c’est tout ce qui se joue du vendredi au lundi, ou du mardi au jeudi : des jours entiers. La page dit « du mardi 5 au jeudi 7
// janvier, 10 matchs » : il s’en joue dix entre ces deux dates, ni plus ni moins (la liste de l’appli ne donne pas le numéro d’une journée, et
// un dimanche soir, « jusqu’au premier club qui rejoue » coupait un mercredi en deux : tests/journee.spec.mjs).
// - « weekEnd » : au moins deux matchs ce week-end, celui de la semaine en cours. Un lundi, « ce week-end » est donc celui qui vient, et la page
//   donne ses dates ;
// - « semaine » : une journée du mardi au jeudi de cette semaine ;
// - « prochains » : rien de tout cela ; la journée du premier match qui vient.
// Deux questions, deux réponses : laJournee, ce qui reste à jouer, pour l’écran ; lAnnonce, la journée entière, matchs joués compris, pour le
// titre et la description : un moteur les garde plusieurs jours, ils doivent rester vrais.
import { capitale, echapper as e } from './texte.mjs';
import { JOUR_MS } from './donnees.mjs';
import { jourDeParis, joursEntre } from './heure.mjs';
import { debutDe } from './jsonld.mjs';
import { grandeHeure, VOIX } from './langue.mjs';
import { CHAMPIONNATS, finDuMatch } from './scene.mjs';

// La fin d’une journée entamée : trois matchs au plus passent devant, et l’écran montre aussi la journée d’après.
const LA_FIN = 3;
// Au premier écran d’un téléphone, une ligne par match, jusqu’à treize : une journée entière (neuf ou dix matchs), ou le premier soir d’une
// Ligue des champions et le second en bref ; dix quand des matchs passent devant, la journée ayant alors ses dates au milieu. Au-delà, les
// dernières heures se résument, quand plus de trois matchs s’y jouent ensemble : assez de noms pour remplir l’écran, puis « et 5 autres ». Les
// matchs du jour même ne se résument jamais (dix-huit le dernier soir de Ligue des champions), et la feuille, dessous, les a tous.
const LIGNES = 13;
const LIGNES_EN_DEUX = 10;
const ENSEMBLE = 3;
// Ce que porte la colonne des matchs, « et 5 autres » compris, sur le plus petit téléphone (tests/programme-en-mots.spec.mjs).
const COLONNE = { fr: 32, en: 31 };

const jours = new Map();
const jourDuMatch = ({ debut }) => jours.get(debut) ?? jours.set(debut, jourDeParis(debut)).get(debut);
const lesDeux = (m) => [m.domicile.cle, m.exterieur.cle];
const midi = (jour) => Date.parse(`${jour}T12:00:00Z`);
const plus = (jour, n) => new Date(midi(jour) + n * JOUR_MS).toISOString().slice(0, 10);
// Lundi 0, dimanche 6.
const rangDansLaSemaine = (jour) => (new Date(midi(jour)).getUTCDay() + 6) % 7;
// Le vendredi, le dimanche et le lundi de la semaine en cours, à Paris.
export const semaineDe = (maintenant) => {
  const aujourdhui = jourDeParis(maintenant);
  const dimanche = plus(aujourdhui, 6 - rangDansLaSemaine(aujourdhui));
  return { aujourdhui, vendredi: plus(dimanche, -2), dimanche, lundi: plus(dimanche, 1) };
};

// Un lundi finit le week-end quand un de ses matchs oppose deux clubs qui n’y ont pas encore joué ; il en est alors, entier. Sinon, il ouvre la
// journée du mardi.
const finitLeWeekEnd = (lundi, matchs) => {
  const duWeekEnd = matchs.filter((m) => jourDuMatch(m) >= plus(lundi, -3) && jourDuMatch(m) < lundi);
  const vus = new Set(duWeekEnd.flatMap(lesDeux));
  return duWeekEnd.length > 0 && matchs.some((m) => jourDuMatch(m) === lundi && !lesDeux(m).some((cle) => vus.has(cle)));
};
// Les journées d’une liste de matchs, dans l’ordre : [{ debut, matchs }] ; debut : leur vendredi, ou leur mardi.
const lesJournees = (matchs) => {
  const parDebut = new Map();
  for (const m of matchs) {
    const jour = jourDuMatch(m);
    const rang = rangDansLaSemaine(jour);
    const debut = rang > 3 ? plus(jour, 4 - rang) : rang === 0 && finitLeWeekEnd(jour, matchs) ? plus(jour, -3) : plus(jour, 1 - rang);
    parDebut.set(debut, [...(parDebut.get(debut) ?? []), m]);
  }
  return [...parDebut].map(([debut, siens]) => ({ debut, matchs: siens }));
};
// Deux matchs au moins : le titre dit « les matchs ».
const momentDe = (journee, { vendredi, dimanche }) => (journee.matchs.length < 2 || journee.debut > dimanche || journee.debut < plus(dimanche, -6) ? 'prochains' : journee.debut === vendredi ? 'weekEnd' : 'semaine');
const estCeWeekEnd = ({ vendredi }) => ({ debut, matchs }) => debut === vendredi && matchs.length > 1;

// Ce qui reste à jouer. matchs : ceux qui n’ont pas commencé, dans l’ordre ; un match reporté ou annulé garde son jour, mais ne compte pas.
// tous : ceux de la compétition, commencés et joués compris, pour savoir où en est une journée.
// { moment, journee, avant, devant, apres, entamee } : avant, ce qui se joue d’ici elle ; devant, ce que le premier écran en montre d’abord : les
// matchs du jour même, la fin d’une journée entamée (Lens – PSG, le dimanche soir), un match seul ; apres, ce qui la suit ; entamee : des matchs
// de son premier jour ont commencé (« samedi 2 et dimanche 3 janvier, encore 4 matchs »). Rien n’est perdu, rien n’est dit deux fois.
export const laJournee = (matchs, maintenant, tous = matchs) => {
  const aJouer = new Set(matchs.filter((m) => !m.statut));
  if (!aJouer.size) return { moment: 'prochains', journee: [], avant: [], devant: [], apres: matchs, entamee: false };
  const semaine = semaineDe(maintenant);
  const journees = lesJournees(tous.filter((m) => !m.statut)).map((j) => ({ ...j, reste: j.matchs.filter((m) => aJouer.has(m)) })).filter(({ reste }) => reste.length);
  const premiere = Math.max(0, journees.findIndex(estCeWeekEnd(semaine)));
  const { matchs: siens, reste } = journees[premiere];
  const passeDevant = Boolean(journees[premiere + 1]) && (siens.length === 1 || (reste.length < siens.length && reste.length <= LA_FIN));
  const la = journees[passeDevant ? premiere + 1 : premiere];
  // Du vendredi au dimanche ou au lundi, du mardi au jeudi : un match reporté ce jour-là reste avec les autres.
  const [du, au] = [[la.debut, jourDuMatch(la.matchs[0])].toSorted()[0], [plus(la.debut, 2), jourDuMatch(la.matchs.at(-1))].toSorted()[1]];
  const avant = matchs.filter((m) => jourDuMatch(m) < du);
  return {
    moment: momentDe(la, semaine), avant,
    devant: avant.filter((m) => !m.statut && ((passeDevant && reste.includes(m)) || jourDuMatch(m) === semaine.aujourdhui)),
    journee: matchs.filter((m) => jourDuMatch(m) >= du && jourDuMatch(m) <= au), apres: matchs.filter((m) => jourDuMatch(m) > au),
    entamee: la.matchs.some((m) => !aJouer.has(m) && jourDuMatch(m) === jourDuMatch(la.reste[0])),
  };
};

// Ce que le titre et la description annoncent : { moment, journee, avant }, une journée entière, matchs joués compris, et ce qui se joue avant
// elle cette semaine, tant que tout n’en est pas joué. Le même texte du lundi au dernier coup de sifflet du dimanche : jamais « 3 matchs » un
// samedi où il s’en joue neuf. Le dimanche soir, une fois ce week-end joué, la semaine qui vient, tout de suite ; un week-end sans aucun match
// n’est pas joué : le titre attend lundi. matchs : tous ceux de la compétition, dans l’ordre.
export const lAnnonce = (matchs, maintenant) => {
  const estJouee = (journee) => journee.matchs.every((m) => finDuMatch(m) <= maintenant);
  const cetteSemaine = semaineDe(maintenant);
  const journees = lesJournees(matchs.filter((m) => !m.statut));
  const finie = cetteSemaine.aujourdhui === cetteSemaine.dimanche && journees.some((j) => j.debut === cetteSemaine.vendredi && estJouee(j));
  const semaine = finie ? semaineDe(midi(cetteSemaine.lundi)) : cetteSemaine;
  const lundi = plus(semaine.dimanche, -6);
  const vives = journees.filter((j) => !estJouee(j));
  const siennes = vives.filter((j) => j.debut >= lundi);
  // Le match du lundi soir, quand le week-end d’avant n’est pas fini.
  const deLaVeille = vives.filter((j) => j.debut < lundi).flatMap((j) => j.matchs).filter((m) => jourDuMatch(m) >= lundi);
  if (!siennes.length) return { moment: 'prochains', journee: deLaVeille, avant: [] };
  const ceWeekEnd = siennes.findIndex(estCeWeekEnd(semaine));
  const rang = ceWeekEnd >= 0 ? ceWeekEnd : siennes[0].matchs.length === 1 && siennes[1] ? 1 : 0;
  return { moment: momentDe(siennes[rang], semaine), journee: siennes[rang].matchs, avant: [...deLaVeille, ...siennes.slice(0, rang).flatMap((j) => j.matchs)] };
};

// Un championnat après une vraie trêve, jusqu’à son premier match : deux week-ends sans match au moins, donc plus de dix-sept jours entre son
// dernier match et le prochain (d’un vendredi au lundi de la semaine d’après la suivante, il n’en manque qu’un). Un seul week-end laissé à une
// coupe n’est pas une trêve : la page dit alors « Les prochains matchs ». Aucun match joué dans les données : une saison qui commence, quand le
// premier est encore à plus d’une semaine ; plus près, la liste est peut-être seulement courte. Une coupe d’Europe joue toutes les deux ou trois
// semaines : elle ne « reprend » pas.
const UN_WEEK_END_SANS_MATCH = 17;
const UNE_SEMAINE = 7;
export const apresUneTreve = (matchs, prochain, maintenant) => {
  if (!prochain || !CHAMPIONNATS.has(prochain.competition)) return false;
  const joues = matchs.filter((m) => !m.statut && m.debut <= maintenant).map((m) => m.debut);
  return joues.length ? joursEntre(Math.max(...joues), prochain.debut) > UN_WEEK_END_SANS_MATCH : joursEntre(maintenant, prochain.debut) > UNE_SEMAINE;
};

// Le week-end d’un championnat, du vendredi au lundi, n’a aucun de ses matchs (joués ou à venir). La page ne le dit que si elle sait pourquoi (une
// coupe, la trêve) : une journée manque parfois aux données, et « rien ce week-end » serait faux.
const duChampionnat = (nom, matchs) => (CHAMPIONNATS.has(nom) ? matchs.filter((m) => m.competition === nom && !m.statut) : []);
export const weekEndSansMatch = (nom, matchs, maintenant) => {
  const siens = duChampionnat(nom, matchs);
  const { vendredi, lundi } = semaineDe(maintenant);
  return siens.length > 0 && !siens.some((m) => jourDuMatch(m) >= vendredi && jourDuMatch(m) <= lundi);
};

// Les week-ends sans match qu’une coupe explique, de celui de la semaine en cours jusqu’au dernier match connu du championnat : au moins deux
// matchs de la même coupe, du vendredi au lundi, avec un de ses clubs (« pas de Premier League les 9 et 10 janvier : c’est la Coupe
// d’Angleterre »). Sans coupe, la liste se tait : une journée manque peut-être aux données. matchs : tous ceux du passage.
// [{ samedi, dimanche, coupe, retour, ceWeekEnd }] ; retour : le coup d’envoi du premier match d’après.
export const weekEndsDeCoupe = (nom, matchs, maintenant) => {
  const siens = duChampionnat(nom, matchs).toSorted((a, b) => a.debut - b.debut);
  if (!siens.length) return [];
  const clubs = new Set(siens.flatMap((m) => [m.domicile.cle, m.exterieur.cle]));
  const cetteSemaine = semaineDe(maintenant).dimanche;
  const trouves = [];
  for (let dimanche = cetteSemaine; dimanche < jourDuMatch(siens.at(-1)); dimanche = plus(dimanche, 7)) {
    const duWeekEnd = (m) => jourDuMatch(m) >= plus(dimanche, -2) && jourDuMatch(m) <= plus(dimanche, 1);
    if (siens.some(duWeekEnd)) continue;
    const coupes = matchs.filter((m) => !m.statut && m.competition !== nom && duWeekEnd(m) && [m.domicile, m.exterieur].some(({ cle }) => clubs.has(cle))).map((m) => m.competition);
    const combien = (coupe) => coupes.filter((x) => x === coupe).length;
    const [coupe] = [...new Set(coupes)].filter((x) => combien(x) > 1).toSorted((a, b) => combien(b) - combien(a));
    if (coupe) trouves.push({ samedi: plus(dimanche, -1), dimanche, coupe, retour: siens.find((m) => jourDuMatch(m) > plus(dimanche, 1)).debut, ceWeekEnd: dimanche === cetteSemaine });
  }
  return trouves;
};

// L’heure où le plus de matchs d’une journée se jouent ensemble : { debut, matchs }. « Samedi à 16:00, cinq matchs en même temps. »
export const lHeurePleine = (matchs) => {
  const parHeure = new Map();
  for (const m of matchs.filter((x) => !x.statut && x.heureConfirmee)) parHeure.set(m.debut, [...(parHeure.get(m.debut) ?? []), m]);
  return [...parHeure].map(([debut, siens]) => ({ debut, matchs: siens })).toSorted((a, b) => b.matchs.length - a.matchs.length || a.debut - b.debut)[0] ?? null;
};

// Les jours d’une liste de matchs, dans l’ordre : [{ jour: « 2027-01-02 », matchs }].
export const desJours = (matchs) => {
  const jours = [];
  for (const m of matchs) {
    const jour = jourDeParis(m.debut);
    if (jours.at(-1)?.jour !== jour) jours.push({ jour, matchs: [] });
    jours.at(-1).matchs.push(m);
  }
  return jours;
};

// « du vendredi 1er au dimanche 3 janvier », « samedi 2 et dimanche 3 janvier », « mercredi 27 janvier » ; « from Friday 1 to Sunday 3
// January » en anglais. Le mois se dit une fois, sauf s’il change en route (« du vendredi 29 janvier au lundi 1er février »).
const LIENS = { fr: { du: 'du ', au: ' au ', et: ' et ' }, en: { du: 'from ', au: ' to ', et: ' and ' } };
export const lesDates = (matchs, langue = 'fr') => {
  const jours = desJours(matchs).map(({ matchs: [m] }) => VOIX[langue].jour(m.debut));
  if (jours.length === 1) return jours[0];
  const [debut, fin] = [jours[0], jours.at(-1)];
  const mois = (jour) => jour.split(' ').at(-1);
  const court = mois(debut) === mois(fin) ? debut.split(' ').slice(0, -1).join(' ') : debut;
  const { du, au, et } = LIENS[langue];
  return jours.length === 2 ? `${court}${et}${fin}` : `${du}${court}${au}${fin}`;
};

// ---------- Les horaires, en mots ----------

// « ven. 1er », « Fri 1 » : le jour dans la marge ; le jour entier est dit à côté, pour un lecteur d’écran et un robot.
const jourDansLaMarge = (debut, langue) => {
  const [semaine, numero] = VOIX[langue].jour(debut).split(' ');
  return langue === 'en' ? `${semaine.slice(0, 3)} ${numero}` : `${semaine.slice(0, 3)}. ${numero}`;
};
// « 1er », le rang en petit et en haut, comme partout où un jour s’écrit en grand.
export const enHaut = (jour) => e(jour).replace(/(\d)er\b/g, '$1<sup>er</sup>');
const A_CONFIRMER = { fr: 'à confirmer', en: 'to be confirmed' };
const HEURE_A_CONFIRMER = { fr: 'heure à confirmer :', en: 'time to be confirmed:' };

// Les groupes de l’écran (ce soir, puis la journée) en jours et en lignes. groupes : [{ titre, matchs }], titre : la phrase au-dessus de ses
// lignes (du HTML). Un match reporté ou annulé n’y est pas : la feuille le dit. aujourdhui : le jour dont aucun match ne se résume ; auPlus :
// combien de lignes en tout ; suivi(m) : un club que l’on suit d’ici, nommé d’abord dans une heure résumée ; autres(n) : « et 5 autres ».
// Une ligne ne porte jamais deux matchs : elle tient dans sa colonne, et ne passe pas à deux quand la police arrive.
const enBlocs = (groupes, { langue = 'fr', suivi = () => false, autres, aujourdhui = '', auPlus }) => {
  const heureDe = (m) => (m.heureConfirmee ? VOIX[langue].heure(m.debut) : A_CONFIRMER[langue]);
  const parHeure = (duJour) => [...new Set(duJour.map(heureDe))].map((heure) => ({ heure, siens: duJour.filter((m) => heureDe(m) === heure) }));
  const blocs = groupes.map(({ titre = '', matchs }) => ({
    titre, jours: desJours(matchs.filter((m) => !m.statut)).map(({ jour, matchs: duJour }) => ({ debut: duJour[0].debut, heures: parHeure(duJour).map((h) => ({ ...h, entiere: jour === aujourdhui, dits: h.siens.length })) })),
  })).filter((bloc) => bloc.jours.length);
  const heures = blocs.flatMap((bloc) => bloc.jours.flatMap((jour) => jour.heures));
  const enTrop = () => heures.reduce((n, { dits }) => n + dits, 0) - (auPlus ?? (blocs.length > 1 ? LIGNES_EN_DEUX : LIGNES));
  // De la dernière heure à la première : deux noms au moins ; un seul, si cela ne suffit pas (un mercredi de championnat : sept matchs ce soir,
  // dix ce week-end). « Et 1 autre » ne serait pas plus court que lui : une heure résumée en tait deux.
  for (const auMoins of [2, 1]) {
    for (const h of heures.toReversed().filter(({ entiere, siens }) => !entiere && siens.length > ENSEMBLE)) {
      if (enTrop() > 0) h.dits = Math.max(auMoins, Math.min(h.dits - enTrop(), h.siens.length - 2));
    }
  }
  const nom = (m) => `${m.domicile.court}${VOIX[langue].entre}${m.exterieur.court}`;
  // « Et 5 autres » suit le dernier nom d’une heure résumée : si ce nom est trop long pour sa ligne, un plus court prend sa place.
  const enBref = (siens, dits, suite) => {
    const dAbord = [...siens.filter(suivi), ...siens.filter((m) => !suivi(m))];
    const nommes = dAbord.slice(0, dits);
    const tient = (m) => nom(m).length + suite.length <= COLONNE[langue];
    if (tient(nommes.at(-1))) return nommes;
    const dernier = nommes.findLast(tient) ?? dAbord.find(tient) ?? dAbord.toSorted((a, b) => nom(a).length - nom(b).length)[0];
    return [...nommes.filter((m) => m !== dernier).slice(0, dits - 1), dernier];
  };
  const lignes = ({ heure, siens, dits }) => {
    const suite = dits < siens.length ? ` ${autres(siens.length - dits)}` : '';
    const nommes = suite ? enBref(siens, dits, suite) : siens;
    return nommes.map((m) => ({ match: m, heure, dit: `${nom(m)}${m === nommes.at(-1) ? suite : ''}` }));
  };
  return blocs.map(({ titre, jours: siens }) => ({ titre, jours: siens.map(({ debut, heures: h }) => ({ debut, lignes: h.flatMap(lignes) })) }));
};

// Le programme en mots, au premier écran : un tableau, une ligne par match (le jour, l’heure de Paris, les deux clubs).
export const horaires = (groupes, { langue = 'fr', entetes, ...options }) => {
  const tete = `<thead class="visuellement-cache"><tr>${entetes.map((mot) => `<th scope="col">${e(mot)}</th>`).join('')}</tr></thead>`;
  const ligne = ({ match, heure, dit }, i, siennes, debut) => {
    const [grand, petit = ''] = match.heureConfirmee ? grandeHeure(heure) : [heure];
    const jour = i ? '' : `<th scope="rowgroup" rowspan="${siennes.length}"><span class="visuellement-cache">${e(capitale(VOIX[langue].jour(debut)))}</span><span aria-hidden="true">${enHaut(jourDansLaMarge(debut, langue))}</span></th>`;
    // La même heure que la ligne du dessus se redit, plus pâle : qui cherche son club lit son heure à côté de lui.
    const redite = i && siennes[i - 1].heure === heure ? ' class="horaires__idem"' : '';
    return `<tr>${jour}<td${redite}><time datetime="${debutDe(match)}">${e(grand)}${petit ? ` <small>${petit}</small>` : ''}</time></td><td>${e(dit)}</td></tr>`;
  };
  return enBlocs(groupes, { langue, ...options }).map(({ titre, jours: siens }) => `${titre ? `${titre}\n` : ''}<table class="horaires">
${tete}
${siens.map(({ debut, lignes }) => `<tbody>\n${lignes.map((l, i) => ligne(l, i, lignes, debut)).join('\n')}\n</tbody>`).join('\n')}
</table>`).join('\n');
};

// Les mêmes lignes, en texte, pour un message à la bande : « ven. 1er, 21:00 Leeds – Everton ».
export const horairesEnTexte = (groupes, { langue = 'fr', ...options }) => enBlocs(groupes, { langue, ...options })
  .flatMap(({ jours: siens }) => siens.flatMap(({ debut, lignes }) => lignes.map(({ match, heure, dit }) => `${jourDansLaMarge(debut, langue)}, ${match.heureConfirmee ? heure : HEURE_A_CONFIRMER[langue]} ${dit}`))).join('\n');

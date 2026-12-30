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
import { heureDuJour, jourDeParis, joursEntre } from './heure.mjs';
import { debutDe } from './jsonld.mjs';
import { grandeHeure, VOIX } from './langue.mjs';
import { CHAMPIONNATS, finDuMatch } from './scene.mjs';

// La fin d’une journée entamée : trois matchs au plus, à venir ou qui se jouent, passent devant, et l’écran montre aussi la journée d’après.
const LA_FIN = 3;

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
// tous : ceux de la compétition, commencés et joués compris, pour savoir où en est une journée. commences : ceux qui se jouent ; ils comptent dans
// ce qui reste d’une journée (un samedi à 17 h, cinq matchs se jouent et trois viennent : c’est encore la journée). ensemble : les quelques
// matchs d’une coupe dont la page n’a pas tout, d’un seul tenant (« jeudi 21 et jeudi 28 janvier »).
// { moment, journee, avant, devant, apres, suite, entamee } : avant, ce qui se joue d’ici elle ; devant, ce que le premier écran en montre d’abord :
// les matchs du jour même, la fin d’une journée entamée (Lens – PSG, le dimanche soir), un match seul ; apres, ce qui la suit ; suite : la journée
// d’après, à elle seule ; entamee : des matchs de son premier jour ont commencé (« samedi 2 et dimanche 3 janvier, encore 4 matchs »). Rien n’est
// perdu, rien n’est dit deux fois.
export const laJournee = (matchs, maintenant, tous = matchs, { commences = [], ensemble = false } = {}) => {
  const aJouer = new Set(matchs.filter((m) => !m.statut));
  if (!aJouer.size) return { moment: 'prochains', journee: [], avant: [], devant: [], apres: matchs, suite: [], entamee: false };
  const semaine = semaineDe(maintenant);
  const vives = lesJournees(tous.filter((m) => !m.statut)).map((j) => ({ ...j, reste: j.matchs.filter((m) => aJouer.has(m)), enJeu: j.matchs.filter((m) => commences.includes(m)).length })).filter(({ reste }) => reste.length);
  const journees = ensemble ? [{ debut: vives[0].debut, matchs: vives.flatMap((j) => j.matchs), reste: vives.flatMap((j) => j.reste), enJeu: 0 }] : vives;
  const premiere = Math.max(0, journees.findIndex(estCeWeekEnd(semaine)));
  const { matchs: siens, reste, enJeu } = journees[premiere];
  const passeDevant = Boolean(journees[premiere + 1]) && (siens.length === 1 || (reste.length < siens.length && reste.length + enJeu <= LA_FIN));
  const rang = passeDevant ? premiere + 1 : premiere;
  const la = journees[rang];
  // Du vendredi au dimanche ou au lundi, du mardi au jeudi : un match reporté ce jour-là reste avec les autres.
  const [du, au] = [[la.debut, jourDuMatch(la.matchs[0])].toSorted()[0], [plus(la.debut, 2), jourDuMatch(la.matchs.at(-1))].toSorted()[1]];
  const avant = matchs.filter((m) => jourDuMatch(m) < du);
  return {
    moment: momentDe(la, semaine), avant,
    devant: avant.filter((m) => !m.statut && ((passeDevant && reste.includes(m)) || jourDuMatch(m) === semaine.aujourdhui)),
    journee: matchs.filter((m) => jourDuMatch(m) >= du && jourDuMatch(m) <= au), apres: matchs.filter((m) => jourDuMatch(m) > au),
    suite: journees[rang + 1]?.reste ?? [],
    entamee: la.matchs.some((m) => !aJouer.has(m) && jourDuMatch(m) === jourDuMatch(la.reste[0])),
  };
};

// Ce que le titre et la description annoncent : { moment, journee, avant, jouee }, une journée entière, matchs joués compris, et ce qui se joue
// avant elle cette semaine, tant que tout n’en est pas joué. Le même texte du lundi au dimanche soir : jamais « 3 matchs » un samedi où il s’en joue
// neuf. Un dimanche soir, le week-end joué reste celui qu’on annonce, jusqu’à minuit (jouee : le grand titre, lui, passe à la suite) : « ce week-end »
// du suivant y serait faux, et la page changerait deux fois dans la nuit. matchs : tous ceux de la compétition, dans l’ordre ; ensemble : comme dans
// laJournee.
export const lAnnonce = (matchs, maintenant, { ensemble = false } = {}) => {
  const estJouee = (journee) => journee.matchs.every((m) => finDuMatch(m) <= maintenant);
  const semaine = semaineDe(maintenant);
  const lundi = plus(semaine.dimanche, -6);
  const vives = lesJournees(matchs.filter((m) => !m.statut)).filter((j) => !estJouee(j) || (semaine.aujourdhui === semaine.dimanche && j.debut === semaine.vendredi));
  if (ensemble) return { moment: 'prochains', jouee: false, journee: vives.flatMap((j) => j.matchs), avant: [] };
  const siennes = vives.filter((j) => j.debut >= lundi);
  // Le match du lundi soir, quand le week-end d’avant n’est pas fini.
  const deLaVeille = vives.filter((j) => j.debut < lundi).flatMap((j) => j.matchs).filter((m) => jourDuMatch(m) >= lundi);
  if (!siennes.length) return { moment: 'prochains', jouee: false, journee: deLaVeille, avant: [] };
  const ceWeekEnd = siennes.findIndex(estCeWeekEnd(semaine));
  const rang = ceWeekEnd >= 0 ? ceWeekEnd : siennes[0].matchs.length === 1 && siennes[1] ? 1 : 0;
  return { moment: momentDe(siennes[rang], semaine), jouee: estJouee(siennes[rang]), journee: siennes[rang].matchs, avant: [...deLaVeille, ...siennes.slice(0, rang).flatMap((j) => j.matchs)] };
};

// Le tour d’une coupe ou la journée d’un championnat (« les 16es de finale », « la 7e journée »), comme on les tape : relevés chez l’organisateur
// (suivre.json, « tours »), car l’appli ne les donne pas. Celui dont les dates couvrent chacun de ces matchs ; aucun, la page n’en dit rien. Un
// championnat dont le compte n’y est pas (un match en retard, joué ces jours-là) n’a pas de numéro non plus.
export const leTour = (tours, matchs) => {
  const siens = matchs.filter((m) => !m.statut);
  const tour = siens.length ? tours.find(({ du, au }) => siens.every((m) => jourDuMatch(m) >= du && jourDuMatch(m) <= au)) : null;
  return tour && (siens.length === tour.matchs || (siens.length < tour.matchs && !CHAMPIONNATS.has(siens[0].competition))) ? tour : null;
};

// Les tours que la liste n’a pas encore : ni joués, ni avec un match chez elle, dans les deux mois. Ce que dit la page d’une compétition qui n’a
// plus un match à venir (la Liga le 12 janvier 2027) : « 20e journée : du vendredi 15 au lundi 18 janvier », et non « Pas de match ».
const DEUX_MOIS = 60;
export const lesToursAttendus = (tours, matchs, maintenant) => {
  const aujourdhui = jourDeParis(maintenant);
  return tours.filter(({ du, au }) => au >= aujourdhui && du <= plus(aujourdhui, DEUX_MOIS) && !matchs.some((m) => jourDuMatch(m) >= du && jourDuMatch(m) <= au));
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
// [{ samedi, dimanche, coupe, ceWeekEnd, siens }] ; siens : les matchs de cette coupe, ce week-end-là, où joue un club du championnat.
export const weekEndsDeCoupe = (nom, matchs, maintenant) => {
  const siens = duChampionnat(nom, matchs).toSorted((a, b) => a.debut - b.debut);
  if (!siens.length) return [];
  const clubs = new Set(siens.flatMap((m) => [m.domicile.cle, m.exterieur.cle]));
  const cetteSemaine = semaineDe(maintenant).dimanche;
  const trouves = [];
  for (let dimanche = cetteSemaine; dimanche < jourDuMatch(siens.at(-1)); dimanche = plus(dimanche, 7)) {
    const duWeekEnd = (m) => jourDuMatch(m) >= plus(dimanche, -2) && jourDuMatch(m) <= plus(dimanche, 1);
    if (siens.some(duWeekEnd)) continue;
    const deCoupe = matchs.filter((m) => !m.statut && m.competition !== nom && duWeekEnd(m) && lesDeux(m).some((cle) => clubs.has(cle)));
    const de = (coupe) => deCoupe.filter((m) => m.competition === coupe);
    const [coupe] = [...new Set(deCoupe.map((m) => m.competition))].filter((x) => de(x).length > 1).toSorted((a, b) => de(b).length - de(a).length);
    if (coupe) trouves.push({ samedi: plus(dimanche, -1), dimanche, coupe, ceWeekEnd: dimanche === cetteSemaine, siens: de(coupe) });
  }
  return trouves;
};

// L’heure où le plus de matchs d’une journée se jouent ensemble : { debut, matchs }. « Samedi à 16:00, cinq matchs en même temps. »
export const lHeurePleine = (matchs) => {
  const parHeure = new Map();
  for (const m of matchs.filter((x) => !x.statut && x.heureConfirmee)) parHeure.set(m.debut, [...(parHeure.get(m.debut) ?? []), m]);
  return [...parHeure].map(([debut, siens]) => ({ debut, matchs: siens })).toSorted((a, b) => b.matchs.length - a.matchs.length || a.debut - b.debut)[0] ?? null;
};

// Avant 17 h, un match n’est pas « ce soir », et un bar du soir est souvent fermé.
export const LE_SOIR = 17;
// Un jour, dans une phrase : « samedi » s’il vient dans les six jours, « samedi 16 janvier » plus loin (le 8 janvier, « samedi » serait demain) ; le
// jour même, « ce soir » ou « aujourd’hui ». Ces mots ne valent qu’aujourd’hui : ils restent hors de l’extrait d’un moteur.
const MOTS_DU_JOUR = { ceSoir: 'ce soir', aujourdhui: 'aujourd’hui' };
export const jourEnClair = (m, maintenant, { langue = 'fr', mots = MOTS_DU_JOUR } = {}) => {
  const dIci = joursEntre(maintenant, m.debut);
  if (dIci === 0) return heureDuJour(m.debut) < LE_SOIR ? mots.aujourdhui : mots.ceSoir;
  const jour = VOIX[langue].jour(m.debut);
  return dIci < 7 ? jour.split(' ')[0] : jour;
};

// Les plus attendus d’ici d’abord : deux clubs suivis, puis l’ordre de la liste (le PSG en tête). suivis : leurs clés, du plus suivi au moins suivi.
export const lesPlusSuivis = (suivis) => {
  const rangs = (m) => lesDeux(m).map((cle) => suivis.indexOf(cle)).filter((i) => i >= 0);
  return (matchs) => matchs.toSorted((a, b) => rangs(b).length - rangs(a).length || Math.min(...rangs(a), suivis.length) - Math.min(...rangs(b), suivis.length) || a.debut - b.debut);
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
// Les dates d’un tour (suivre.json). weekEnd : l’organisateur n’en a fixé que le week-end ; ses matchs vont peut-être du vendredi au lundi.
const LE_WEEK_END = { fr: ['le week-end des ', ' et '], en: ['the weekend of ', ' and '] };
export const datesDuTour = ({ du, au, weekEnd = false }, langue = 'fr') => {
  const jours = Array.from({ length: joursEntre(midi(du), midi(au)) + 1 }, (_, i) => plus(du, i));
  if (!weekEnd) return lesDates(jours.map((jour) => ({ debut: midi(jour) })), langue);
  const [samedi, dimanche] = jours.filter((jour) => rangDansLaSemaine(jour) > 4).map((jour) => VOIX[langue].jour(midi(jour)).split(' ').slice(1));
  const [avant, et] = LE_WEEK_END[langue];
  return `${avant}${samedi[1] === dimanche[1] ? samedi[0] : samedi.join(' ')}${et}${dimanche.join(' ')}`;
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

// Le programme en mots, au premier écran : un tableau par groupe, une ligne par match (le jour, l’heure de Paris, les deux clubs). Chaque match a
// la sienne, et son heure : « Arsenal – Ipswich et 3 autres » cachait Nottingham Forest à qui le cherche, et une heure plus pâle, sous la même, se
// lisait « annulé » (deux visiteurs, 28 décembre 2026). groupes : [{ titre, matchs, suite }] ; titre : la phrase au-dessus de ses lignes, suite : la
// dernière ligne, vers les matchs que l’écran n’a pas (du HTML) ; serre : beaucoup de lignes, plus serrées sur un petit écran. precision(m) : ce qui
// suit les deux clubs, en petit (la compétition, quand il y en a plusieurs) ; unJour : tous le même jour, déjà dit au-dessus : pas de marge. Un match
// reporté ou annulé n’y est pas : la feuille le dit.
export const horaires = (groupes, { langue = 'fr', entetes, serre = false, precision = () => '', unJour: leMemeJour = false }) => {
  const voix = VOIX[langue];
  const tete = `<thead class="visuellement-cache"><tr>${entetes.map((mot) => `<th scope="col">${e(mot)}</th>`).join('')}</tr></thead>`;
  const ligne = (m, i, combien) => {
    const [grand, petit = ''] = m.heureConfirmee ? grandeHeure(voix.heure(m.debut)) : [A_CONFIRMER[langue]];
    const jour = i || leMemeJour ? '' : `<th scope="rowgroup" rowspan="${combien}"><span class="visuellement-cache">${e(capitale(voix.jour(m.debut)))}</span><span aria-hidden="true">${enHaut(jourDansLaMarge(m.debut, langue))}</span></th>`;
    return `<tr>${jour}<td><time datetime="${debutDe(m)}">${e(grand)}${petit ? ` <small>${petit}</small>` : ''}</time></td><td>${e(`${m.domicile.court}${voix.entre}${m.exterieur.court}`)}${precision(m) ? ` <small>${e(precision(m))}</small>` : ''}</td></tr>`;
  };
  const unJour = ({ matchs }, suite) => {
    const combien = matchs.length + (suite ? 1 : 0);
    return `<tbody>\n${matchs.map((m, i) => ligne(m, i, combien)).join('\n')}${suite ? `\n<tr><td colspan="2">${suite}</td></tr>` : ''}\n</tbody>`;
  };
  return groupes.map(({ titre = '', suite = '', matchs }) => ({ titre, suite, jours: desJours(matchs.filter((m) => !m.statut)) })).filter(({ jours: siens }) => siens.length)
    .map(({ titre, suite, jours: siens }) => `${titre ? `${titre}\n` : ''}<table class="horaires${serre ? ' horaires--serre' : ''}">
${tete}
${siens.map((jour, i) => unJour(jour, i === siens.length - 1 ? suite : '')).join('\n')}
</table>`).join('\n');
};

// Les mêmes lignes, en texte, pour un message à la bande : « ven. 1er, 21:00 Leeds – Everton ».
export const horairesEnTexte = (matchs, langue = 'fr') => matchs.filter((m) => !m.statut)
  .map((m) => `${jourDansLaMarge(m.debut, langue)}, ${m.heureConfirmee ? VOIX[langue].heure(m.debut) : HEURE_A_CONFIRMER[langue]} ${m.domicile.court}${VOIX[langue].entre}${m.exterieur.court}`).join('\n');

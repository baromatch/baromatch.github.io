// La journée qui vient d’une compétition, en mots : ce que cherche quelqu’un qui tape « matchs premier league ce week-end », « match de
// Ligue 1 ce soir » ou « reprise bundesliga », le jour où il le tape. Une seule règle, pour les pages en français (suivre.mjs) et leurs
// jumelles en anglais (anglais.mjs) :
// - « weekEnd » : au moins deux matchs du vendredi au dimanche de la semaine en cours. Un lundi, « ce week-end » est donc celui qui vient,
//   et la page donne ses dates. Le lundi d’après finit la journée quand il a un match : il est dedans, ses dates le disent ;
// - « semaine » : au moins deux matchs d’ici dimanche (un mardi et un mercredi d’Europe) ;
// - « prochains » : rien de tout cela ; la prochaine journée, à partir du premier match qui vient.
// Une journée s’arrête au premier club qui rejoue (du vendredi 8 au dimanche 10, jamais jusqu’au mardi 12 où commence la suivante), et tient
// en quatre jours. S’il n’en reste qu’un match (Lens – PSG, le dimanche soir), il passe devant, et la journée qui vient est la suivante.
// Ce qui se joue avant elle (ce soir, demain) et après elle reste à part : rien n’est perdu, rien n’est dit deux fois.
import { capitale, echapper as e } from './texte.mjs';
import { JOUR_MS } from './donnees.mjs';
import { jourDeParis, joursEntre } from './heure.mjs';
import { debutDe } from './jsonld.mjs';
import { grandeHeure, VOIX } from './langue.mjs';
import { CHAMPIONNATS } from './scene.mjs';

const JOURNEE_MS = 4 * JOUR_MS;
// Au premier écran d’un téléphone, une ligne par match, jusqu’à treize : une journée entière (neuf ou dix matchs), ou le premier soir d’une
// Ligue des champions et le second en bref ; onze quand les matchs du soir passent devant, la journée ayant alors ses dates au milieu. Au-delà,
// les derniers jours se résument : quand plus de trois matchs se jouent à la même heure, deux d’entre eux, puis « et 5 autres » ; un seul, si
// cela ne suffit pas (un mercredi de championnat : sept matchs ce soir, dix ce week-end). Les matchs du soir même ne se résument jamais, et la
// feuille, dessous, les a tous.
const LIGNES = 13;
const LIGNES_EN_DEUX = 11;
const ENSEMBLE = 3;

const jourDuMatch = (m) => jourDeParis(m.debut);
const midi = (jour) => Date.parse(`${jour}T12:00:00Z`);
const plus = (jour, n) => new Date(midi(jour) + n * JOUR_MS).toISOString().slice(0, 10);
// Le vendredi, le dimanche et le lundi de la semaine en cours, à Paris.
export const semaineDe = (maintenant) => {
  const aujourdhui = jourDeParis(maintenant);
  const dimanche = plus(aujourdhui, (7 - new Date(midi(aujourdhui)).getUTCDay()) % 7);
  return { aujourdhui, vendredi: plus(dimanche, -2), dimanche, lundi: plus(dimanche, 1) };
};

// Le moment des prochains matchs d’une compétition, à Paris : « weekEnd » quand au moins deux de ses matchs se jouent d’ici la fin du
// week-end, du vendredi au dimanche ; sinon « semaine » quand au moins deux se jouent d’ici dimanche ; sinon « prochains ». Deux au moins :
// le titre dit « les matchs ». La trêve n’a pas de week-end : le titre ne le promet que s’il est vrai, et le robot le refait à chaque passage.
export const momentDesMatchs = (matchs, maintenant) => {
  const { vendredi, dimanche } = semaineDe(maintenant);
  const jours = matchs.map((m) => jourDeParis(m.debut)).filter((jour) => jour <= dimanche);
  if (jours.filter((jour) => jour >= vendredi).length >= 2) return 'weekEnd';
  return jours.length >= 2 ? 'semaine' : 'prochains';
};

// La journée qui commence au premier de ces matchs : jusqu’au premier club qui rejoue, en quatre jours au plus.
const premiereJournee = (matchs) => {
  const vus = new Set();
  const fin = matchs.findIndex((m) => {
    const clubs = [m.domicile.cle, m.exterieur.cle];
    if (m.debut - matchs[0].debut >= JOURNEE_MS || clubs.some((cle) => vus.has(cle))) return true;
    clubs.forEach((cle) => vus.add(cle));
    return false;
  });
  return fin < 0 ? matchs : matchs.slice(0, fin);
};

// matchs : ceux qui n’ont pas commencé, dans l’ordre ; un match reporté ou annulé garde son jour, mais ne compte pas.
// { moment, journee, avant, devant, apres } : avant, ce qui se joue d’ici elle ; devant, ce que le premier écran en montre d’abord (les matchs
// du jour même, ou le dernier d’une journée) ; apres, ce qui la suit.
export const laJournee = (matchs, maintenant) => {
  const joues = matchs.filter((m) => !m.statut);
  if (!joues.length) return { moment: 'prochains', journee: [], avant: [], devant: [], apres: matchs };
  const moment = momentDesMatchs(joues, maintenant);
  const { aujourdhui, vendredi, dimanche, lundi } = semaineDe(maintenant);
  const jour = jourDuMatch;
  const leDernier = (() => {
    const premiere = premiereJournee(matchs.slice(matchs.indexOf(joues[0])));
    return moment === 'prochains' && premiere.filter((m) => !m.statut).length === 1 && joues.length > 1;
  })();
  const debut = moment === 'weekEnd' ? matchs.findIndex((m) => jour(m) >= vendredi) : moment === 'semaine' ? 0 : matchs.indexOf(joues[leDernier ? 1 : 0]);
  const suite = matchs.slice(debut);
  // Ce week-end et cette semaine finissent dimanche ; le lundi en est quand aucun de ses clubs n’a déjà joué.
  const fin = moment === 'prochains' ? premiereJournee(suite).length : (() => {
    const jusquaDimanche = suite.filter((m) => jour(m) <= dimanche);
    if (moment === 'semaine') return jusquaDimanche.length;
    const vus = new Set(jusquaDimanche.flatMap((m) => [m.domicile.cle, m.exterieur.cle]));
    return suite.filter((m) => jour(m) <= dimanche || (jour(m) === lundi && ![m.domicile.cle, m.exterieur.cle].some((cle) => vus.has(cle)))).length;
  })();
  const avant = matchs.slice(0, debut);
  return { moment, avant, devant: avant.filter((m) => !m.statut && (leDernier || jour(m) === aujourdhui)), journee: suite.slice(0, fin), apres: suite.slice(fin) };
};

// Un championnat après une vraie trêve : plus de treize jours entre son dernier match et le prochain (deux week-ends sans match), qui est
// encore à plus d’une semaine ; ou aucun match joué dans les données (une saison qui commence). Un seul week-end laissé à une coupe n’est pas
// une trêve : la page dit alors « Les prochains matchs ». Une coupe d’Europe joue toutes les deux ou trois semaines : elle ne « reprend » pas.
const UNE_SEMAINE = 7;
const DEUX_WEEK_ENDS = 13;
export const apresUneTreve = (matchs, prochain, maintenant) => {
  if (!prochain || !CHAMPIONNATS.has(prochain.competition) || joursEntre(maintenant, prochain.debut) <= UNE_SEMAINE) return false;
  const joues = matchs.filter((m) => !m.statut && m.debut <= maintenant).map((m) => m.debut);
  return !joues.length || joursEntre(Math.max(...joues), prochain.debut) > DEUX_WEEK_ENDS;
};

// Le week-end d’un championnat, du vendredi au lundi, n’a aucun de ses matchs (joués ou à venir) : « Rien ce week-end. »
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
    const duWeekEnd = (m) => Math.abs(m.debut - midi(dimanche)) < JOURNEE_MS && jourDuMatch(m) >= plus(dimanche, -2) && jourDuMatch(m) <= plus(dimanche, 1);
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

// Un jour, ligne par ligne : [{ match, heure, dit }]. Une ligne par match ; serre : plus de trois matchs à la même heure ne disent que les
// deux (noms) premiers, d’abord ceux que l’on suit d’ici (suivi), puis autres(n) : « et 5 autres ». Une ligne ne porte jamais deux matchs :
// elle tient dans sa colonne, et ne passe pas à deux quand la police arrive.
const lignesDuJour = (matchs, { langue, serre, suivi, autres, noms }) => {
  const voix = VOIX[langue];
  const heure = (m) => (m.heureConfirmee ? voix.heure(m.debut) : A_CONFIRMER[langue]);
  const ligne = (m, suite = '') => ({ match: m, heure: heure(m), dit: `${m.domicile.court}${voix.entre}${m.exterieur.court}${suite}` });
  if (!serre) return matchs.map((m) => ligne(m));
  return [...new Set(matchs.map(heure))].flatMap((h) => {
    const siens = matchs.filter((m) => heure(m) === h);
    if (siens.length <= ENSEMBLE) return siens.map((m) => ligne(m));
    const dits = [...siens.filter(suivi), ...siens.filter((m) => !suivi(m))].slice(0, noms);
    return dits.map((m) => ligne(m, m === dits.at(-1) ? ` ${autres(siens.length - noms)}` : ''));
  });
};

// Les groupes de l’écran (ce soir, puis la journée) en jours et en lignes. groupes : [{ titre, matchs, entier }], titre : la phrase au-dessus
// de ses lignes (du HTML), entier : jamais résumé. Un match reporté ou annulé n’y est pas : la feuille le dit.
const enBlocs = (groupes, { langue = 'fr', suivi = () => false, autres }) => {
  const blocs = groupes.map(({ titre = '', matchs, entier = false }) => ({ titre, jours: desJours(matchs.filter((m) => !m.statut)).map((jour) => ({ ...jour, entier, serre: false })) })).filter(({ jours }) => jours.length);
  const jours = blocs.flatMap((bloc) => bloc.jours);
  let noms = 2;
  const lignes = (jour) => lignesDuJour(jour.matchs, { langue, serre: jour.serre, suivi, autres, noms });
  const combien = () => jours.reduce((n, jour) => n + lignes(jour).length, 0);
  const auPlus = blocs.length > 1 ? LIGNES_EN_DEUX : LIGNES;
  for (const jour of jours.filter((x) => !x.entier).toReversed()) if (combien() > auPlus) jour.serre = true;
  if (combien() > auPlus) noms = 1;
  return blocs.map((bloc) => ({ titre: bloc.titre, jours: bloc.jours.map((jour) => ({ debut: jour.matchs[0].debut, lignes: lignes(jour) })) }));
};

// Le programme en mots, au premier écran : un tableau, une ligne par match (le jour, l’heure de Paris, les deux clubs).
export const horaires = (groupes, { langue = 'fr', entetes, ...options }) => {
  const tete = `<thead class="visuellement-cache"><tr>${entetes.map((mot) => `<th scope="col">${e(mot)}</th>`).join('')}</tr></thead>`;
  const ligne = ({ match, heure, dit }, i, siennes, debut) => {
    const [grand, petit = ''] = match.heureConfirmee ? grandeHeure(heure) : [heure];
    const jour = i ? '' : `<th scope="rowgroup" rowspan="${siennes.length}"><span class="visuellement-cache">${e(capitale(VOIX[langue].jour(debut)))}</span><span aria-hidden="true">${enHaut(jourDansLaMarge(debut, langue))}</span></th>`;
    const lue = i && siennes[i - 1].heure === heure ? `<span class="visuellement-cache">${e(heure)}</span>` : `${e(grand)}${petit ? ` <small>${petit}</small>` : ''}`;
    return `<tr>${jour}<td><time datetime="${debutDe(match)}">${lue}</time></td><td>${e(dit)}</td></tr>`;
  };
  return enBlocs(groupes, { langue, ...options }).map(({ titre, jours }) => `${titre ? `${titre}\n` : ''}<table class="horaires">
${tete}
${jours.map(({ debut, lignes }) => `<tbody>\n${lignes.map((l, i) => ligne(l, i, lignes, debut)).join('\n')}\n</tbody>`).join('\n')}
</table>`).join('\n');
};

// Les mêmes lignes, en texte, pour un message à la bande : « ven. 1er, 21:00 Leeds – Everton ».
export const horairesEnTexte = (groupes, { langue = 'fr', ...options }) => enBlocs(groupes, { langue, ...options })
  .flatMap(({ jours }) => jours.flatMap(({ debut, lignes }) => lignes.map(({ heure, dit }) => `${jourDansLaMarge(debut, langue)}, ${heure} ${dit}`))).join('\n');

// « Le PSG joue ce soir ? Rien au programme. Le prochain : » : la question que se pose un fan, et sa réponse, au premier écran de la page
// d’un club de la liste ou d’une compétition (suivre.mjs), juste au-dessus du match qui finit la phrase (« Lens – PSG, dimanche 3 janvier à
// 20:45 »). Rien n’est dit deux fois : le match, son jour et son heure étaient déjà là.
// Écrite à chaque passage, d’après les données, au jour de Paris (ses mots : suivre.json, « ceSoir ») :
// - un match vient aujourd’hui : « Oui : » ; il n’est pas le seul (une compétition) : « Oui, plusieurs. Le prochain : ». « Ce soir » dès
//   17 h, comme sur la page « Ce soir » ; plus tôt, ou à une heure à confirmer : « aujourd’hui » ;
// - il se joue : « Oui : PSG – OL, depuis 20:45. » (plusieurs : « Oui, depuis 21:00. »), puis le prochain ; il est joué : « C’est joué :
//   PSG – OL. », sans score ;
// - il est reporté ou annulé : « Non : Lens – OM est reporté. » ;
// - rien aujourd’hui : « Rien au programme. Le prochain : », et pas « Non. » : la liste de l’appli n’a pas les amicaux, et un match officiel
//   peut y manquer. Le soir où il se joue, « Non » serait faux ;
// - un championnat qui ne joue pas de la semaine : « Pas avant la reprise : » ;
// - aucun match connu : la question seule, et la page répond « Pas de match au programme de Baromatch pour l’instant. ».
// Jamais un nombre de matchs : d’une coupe d’Europe, le programme de Baromatch ne connaît parfois que ceux des clubs français.
import { heureDeParis, heureDuJour, jourDeParis, joursEntre } from './heure.mjs';
import { CHAMPIONNATS, etatDuMatch } from './scene.mjs';
import { auBoutDeLaLigne, avecSonChiffre, capitale } from './texte.mjs';

// Plus de jours que cela sans match : un championnat est en pause, et son prochain match la finit (la semaine de l’accueil : accueil.mjs,
// retourDeLaLigue1). Une coupe d’Europe joue toutes les deux ou trois semaines : elle ne « reprend » pas.
const UNE_SEMAINE = 7;

// Le club, sujet de la phrase, depuis la forme qui suit « les matchs » : « du PSG » → « Le PSG », « de l’OM » → « L’OM », « de la
// Juventus » → « La Juventus », « de Lens » → « Lens », « d’Arsenal » → « Arsenal ».
export const sujetDe = (de) => capitale(de.replace(/^du /, 'le ').replace(/^de (?=l’|la )/, '').replace(/^(?:de |d’)/, ''));

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');

// matchs : tous ceux du club ou de la compétition dans les données, joués, reportés et à venir ; prochain : le premier qui n’a pas commencé,
// celui que la page montre (null : il n’y en a plus) ; sujet : { club: « Le PSG » } ou { competition: « Ligue 1 » } ; t : les textes de
// suivre.json. Rend la question ; la réponse, vraie aujourd’hui seulement (suivre.mjs la garde hors de l’extrait d’un moteur) ; la suite,
// « Le prochain : », qui mène au match écrit dessous.
export const questionDuSoir = ({ matchs, prochain, maintenant, sujet, t }) => {
  const dits = t.ceSoir;
  const aujourdhui = (m) => jourDeParis(m.debut) === jourDeParis(maintenant);
  const ceux = (voulu) => matchs.filter(voulu).sort((a, b) => a.debut - b.debut);
  const heure = (m) => (aujourdhui(m) ? heureDeParis(m.debut) : remplir(dits.hier, { heure: heureDeParis(m.debut) }));
  const dire = (m, reponse, suite = prochain ? t.leProchain : '') => ({
    question: remplir(sujet.club ? dits.club : dits.competition, { club: sujet.club, competition: avecSonChiffre(sujet.competition), moment: m && (m.heureConfirmee === false || heureDuJour(m.debut) < 17) ? dits.jour : dits.soir }),
    reponse: remplir(reponse, m ? { match: `${m.domicile.court}${auBoutDeLaLigne(' – ')}${m.exterieur.court}`, heure: heure(m) } : {}),
    suite,
  });

  if (prochain && aujourdhui(prochain)) {
    const plusieurs = ceux((m) => !m.statut && aujourdhui(m) && m.debut >= prochain.debut).length > 1;
    return plusieurs ? dire(prochain, dits.plusieurs) : dire(prochain, dits.oui, '');
  }
  // Un match qui se joue peut avoir commencé hier, avant minuit. Sans autre match au programme, c’est lui que la page montre.
  const commences = ceux((m) => etatDuMatch(m, maintenant) === 'commence');
  if (commences.length) return dire(commences[0], commences.length > 1 ? dits.commences : prochain ? dits.commence : dits.oui);
  const joues = ceux((m) => aujourdhui(m) && etatDuMatch(m, maintenant) === 'joue');
  if (joues.length) return dire(joues.at(-1), joues.length > 1 ? dits.joues : dits.joue);
  // Une heure jamais confirmée, le jour même : la page ne le montre plus, mais il se joue.
  const [sansHeure] = ceux((m) => aujourdhui(m) && !m.statut && m.heureConfirmee === false);
  if (sansHeure) return dire(sansHeure, dits.sansHeure);
  const horsJeu = ceux((m) => aujourdhui(m) && m.statut);
  if (horsJeu.length) return dire(horsJeu[0], horsJeu.length > 1 ? dits.horsJeu : dits[horsJeu[0].statut]);
  if (prochain && CHAMPIONNATS.has(sujet.competition) && joursEntre(maintenant, prochain.debut) > UNE_SEMAINE) return dire(null, dits.treve, '');
  return dire(null, prochain ? dits.rien : '');
};

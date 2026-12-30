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
// - un championnat pendant sa trêve (journee.mjs, apresUneTreve) : « Pas avant la reprise : » ;
// - aucun match à venir dans la liste, mais un tour annoncé (journee.mjs, lesToursAttendus) : « Rien au programme. », puis la page donne ses jours,
//   « Barrages aller : jeudi 18 février. » (« attendu ») ;
// - ni match ni tour : la question seule, et la page répond « Pas de match au programme de Baromatch pour l’instant. ».
// Jamais un nombre de matchs : d’une coupe d’Europe, le programme de Baromatch ne connaît parfois que ceux des clubs français.
// En anglais aussi, sur la page d’une compétition (en.json, « competition ») : « Is there a Premier League match tonight? Nothing on. »
import { heureDuJour, jourDeParis } from './heure.mjs';
import { apresUneTreve } from './journee.mjs';
import { VOIX } from './langue.mjs';
import { etatDuMatch } from './scene.mjs';
import { auBoutDeLaLigne, avecSonChiffre, capitale } from './texte.mjs';

// Le nom d’un club avec son article, depuis la forme qui suit « les matchs » : « du PSG » → « le PSG », « de l’OM » → « l’OM », « de la Juventus » →
// « la Juventus », « de Lens » → « Lens », « d’Arsenal » → « Arsenal » ; et le même, sujet de la phrase : « Le PSG ».
export const nomAvecArticle = (de) => de.replace(/^du /, 'le ').replace(/^de (?=l’|la )/, '').replace(/^(?:de |d’)/, '');
export const sujetDe = (de) => capitale(nomAvecArticle(de));

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');

// matchs : tous ceux du club ou de la compétition dans les données, joués, reportés et à venir ; prochain : le premier qui n’a pas commencé,
// celui que la page montre (null : il n’y en a plus) ; sujet : { club: « Le PSG » } ou { competition: « Ligue 1 » } ; t : les textes de
// suivre.json ; attendu : sans prochain match, la page donne les jours d’un tour à venir. Rend la question ; la réponse, vraie aujourd’hui
// seulement (suivre.mjs la garde hors de l’extrait d’un moteur) ; la suite, « Le prochain : », qui mène au match écrit dessous ; aujourdhui : la
// réponse parle d’un match du jour (à venir, qui se joue, joué, reporté).
export const questionDuSoir = ({ matchs, prochain, maintenant, sujet, t, attendu = false, langue = 'fr' }) => {
  const voix = VOIX[langue];
  const dits = t.ceSoir;
  const aujourdhui = (m) => jourDeParis(m.debut) === jourDeParis(maintenant);
  const ceux = (voulu) => matchs.filter(voulu).sort((a, b) => a.debut - b.debut);
  const heure = (m) => (aujourdhui(m) ? voix.heure(m.debut) : remplir(dits.hier, { heure: voix.heure(m.debut) }));
  const dire = (m, reponse, suite = prochain ? t.leProchain : '') => ({
    question: remplir(sujet.club ? dits.club : dits.competition, { club: sujet.club, competition: avecSonChiffre(sujet.competition), moment: m && (m.heureConfirmee === false || heureDuJour(m.debut) < 17) ? dits.jour : dits.soir }),
    reponse: remplir(reponse, m ? { match: `${m.domicile.court}${auBoutDeLaLigne(voix.entre)}${m.exterieur.court}`, heure: heure(m) } : {}),
    suite, aujourdhui: Boolean(m),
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
  if (sujet.competition && apresUneTreve(matchs, prochain, maintenant)) return dire(null, dits.treve, '');
  return dire(null, prochain || attendu ? dits.rien : '');
};

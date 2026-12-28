// « Où les regarder à Paris ? » : aucun bar inventé, et une aide quand même (la page d’une compétition, celle d’un club, « Ce soir »). Ce qui
// décide d’un bar se lit dans les matchs qui viennent : la question à poser, avec un vrai match (de ce soir s’il y en a, sinon le plus attendu) ;
// puis, dans l’ordre des jours, un jour férié, un coup d’envoi en plein jour (un bar du soir est encore fermé), l’heure où plusieurs matchs se
// jouent ensemble (un écran n’en montre qu’un). Une soirée d’Europe n’a rien de tout cela : l’heure où elle finit. En anglais, la question à poser
// reste en français, avec sa traduction : c’est celle du comptoir ; et, pour qui vient d’Angleterre, la règle du samedi 15 h, qui s’arrête à la
// frontière. Ces phrases disent « samedi » ou « ce soir » : hors de l’extrait d’un moteur.
import { HEURE_MS } from './donnees.mjs';
import { estFerie, heureDuJour, jourDeParis, joursEntre } from './heure.mjs';
import { enHaut, jourEnClair, LE_SOIR, lHeurePleine } from './journee.mjs';
import { VOIX } from './langue.mjs';
import { chapitre, SANS_EXTRAIT, sommaire } from './scene.mjs';
import { capitale, echapper as e } from './texte.mjs';

// Après 20 h 30, le match finit tard (deux heures environ, mi-temps comprise).
const TARD = '20:30';
const UN_MATCH_MS = 2 * HEURE_MS;
const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');

// t : les textes de la langue (« ou », et « ceSoir », « aujourdhui »). lesPlusSuivis(matchs) : les plus attendus d’ici d’abord (journee.mjs).
// matchs : ceux dont la page parle ; titre ; sansBar : aucun bar sur Baromatch, par où commencer ; liens : où aller ensuite ; ensemble : ces matchs
// sont tous ceux de la compétition, ou de la soirée, et l’heure où ils se jouent ensemble a un sens ; enPlus : d’autres conseils, déjà écrits
// ([fort, suite], du HTML), juste après la question.
export const conseilsAuComptoir = ({ langue = 'fr', t, maintenant, lesPlusSuivis }) => {
  const voix = VOIX[langue];
  const estDuJour = (m) => joursEntre(maintenant, m.debut) === 0;
  return ({ matchs, titre, sansBar, liens, ensemble = true, enPlus = [] }) => {
    const cesMatchs = matchs.filter((m) => m.heureConfirmee && !m.statut);
    const aujourdhui = cesMatchs.filter(estDuJour);
    const dAbord = aujourdhui.length ? aujourdhui : cesMatchs;
    const [exemple] = lesPlusSuivis(dAbord);
    const pleine = ensemble && [aujourdhui, cesMatchs].map(lHeurePleine).find((heure) => heure?.matchs.length > 2);
    const deJour = cesMatchs.find((m) => heureDuJour(m.debut) < LE_SOIR);
    const ferie = cesMatchs.find((m) => estFerie(jourDeParis(m.debut)));
    const [tard] = dAbord.filter((m) => VOIX.fr.heure(m.debut) >= TARD).toSorted((a, b) => VOIX.fr.heure(b.debut).localeCompare(VOIX.fr.heure(a.debut)));
    const samediTroisHeures = t.ou.regle && cesMatchs.some((m) => new Date(m.debut).getUTCDay() === 6 && VOIX.fr.heure(m.debut) === '16:00');
    const quandDit = (m) => {
      const jour = jourEnClair(m, maintenant, { langue, mots: t });
      return { match: `${m.domicile.court}${voix.entre}${m.exterieur.court}`, jour, Jour: capitale(jour), date: voix.jour(m.debut), heure: voix.heure(m.debut) };
    };
    const laQuestion = (m) => {
      const phrase = remplir(t.ou.phrase, { match: `${m.domicile.court}${VOIX.fr.entre}${m.exterieur.court}`, jour: jourEnClair(m, maintenant), heure: VOIX.fr.heure(m.debut) });
      return e(t.ou.demandeSuite).replace('{phrase}', () => (langue === 'fr' ? e(phrase) : `<q lang="fr">${e(phrase)}</q>`)).replace(/\{(\w+)\}/g, (_, valeur) => e(quandDit(m)[valeur]));
    };
    const parDate = [
      ferie && [ferie, enHaut(remplir(t.ou.ferie, quandDit(ferie))), e(t.ou.ferieSuite)],
      deJour && [deJour, e(remplir(t.ou.deJour, quandDit(deJour))), e(remplir(t.ou.deJourSuite, quandDit(deJour)))],
      pleine && [pleine.matchs[0], e(remplir(t.ou.ensemble, { ...quandDit(pleine.matchs[0]), n: pleine.matchs.length })), e(t.ou.ensembleSuite)],
    ].filter(Boolean).toSorted(([a], [b]) => a.debut - b.debut).map(([, ...phrases]) => phrases);
    const conseils = [
      exemple && [e(t.ou.demande), laQuestion(exemple)],
      ...enPlus,
      samediTroisHeures && [e(t.ou.regle), e(t.ou.regleSuite)],
      ...parDate,
      parDate.length + enPlus.length < 2 && !samediTroisHeures && tard && [e(remplir(t.ou.tard, { ...quandDit(tard), fin: voix.heure(tard.debut + UN_MATCH_MS) })), e(t.ou.tardSuite)],
    ].filter(Boolean);
    return chapitre({
      id: 'titre-ou', titre, classe: 'ou', intro: sansBar ? `${t.ou.intro}${conseils.length ? ` ${t.ou.introSuite}` : ''}` : '',
      corps: `${conseils.length ? `<div${SANS_EXTRAIT}>\n<ol class="etapes">\n${conseils.map(([fort, suite]) => `<li><strong>${fort}</strong> <span>${suite}</span></li>`).join('\n')}\n</ol>\n</div>\n` : ''}${sommaire(liens)}\n<p class="regarder-note">${e(t.ou.chaine)}</p>`,
    });
  };
};

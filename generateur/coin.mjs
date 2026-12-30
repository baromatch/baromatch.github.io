// « La Premier League dans un bar à Paris » : la page du coin de la rue, en français et en anglais, pour qui cherche un bar et non une liste
// d’horaires (la liste a sa page : suivre.mjs, anglais.mjs). Un match sur l’affiche, l’heure, où aller, quoi dire au téléphone ; dès qu’un vrai
// bar publié passe un match, son nom et son métro à la place. Ici, ce que la page sait et dit, sans une ligne de HTML : quel match, quels jours,
// quels mots. Ses mots : contenu/coin.json.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { heureDuJour, joursEntre } from './heure.mjs';
import { desJours, jourEnClair, lesPlusSuivis, LE_SOIR } from './journee.mjs';
import { heureALAnglaise, VOIX } from './langue.mjs';
import { capitale, slug } from './texte.mjs';

export const TEXTES_DU_COIN = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'coin.json'), 'utf8'));

// Les jours proposés sous le titre, et les clubs nommés dans « 6 autres matchs ce soir » : au-delà, la rangée ou la ligne déborde à 320 px.
const JOURS_AU_PLUS = 4;
const CLUBS_NOMMES = 3;
// Un jour de la semaine se dit seul (« samedi ») tant qu’il vient dans les six jours ; plus loin, personne n’appelle un bar pour ce match.
const SIX_JOURS = 6;

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const loin = (m, maintenant) => joursEntre(maintenant, m.debut) > SIX_JOURS;
// « samedi 16 janvier » → « 16 janvier ».
const sansLaSemaine = (jour) => jour.split(' ').slice(1).join(' ');
const barsDe = (matchs) => [...new Map(matchs.flatMap((m) => m.soirees).map((s) => [s.bar.id, s.bar])).values()];

// Le jour d’un match, dans une phrase : « ce soir », « samedi », « 16 janvier ».
const leJour = (m, maintenant, langue, mots) => { const jour = jourEnClair(m, maintenant, { langue, mots }); return loin(m, maintenant) ? sansLaSemaine(jour) : jour; };

// Un jour de la rangée : « Ce soir », « Sam. 2 », « Sat 2 » ; loin, avec son mois. id : là où ses matchs sont listés dans la page. sous : ses vrais
// bars s’il en a, sinon ses matchs.
const unJour = ({ jour, matchs }, { maintenant, langue, t }) => {
  const [premier] = matchs;
  const enEntier = VOIX[langue].jour(premier.debut);
  const [semaine, numero, mois] = enEntier.split(' ');
  const dIci = joursEntre(maintenant, premier.debut);
  const marge = langue === 'en' ? `${semaine.slice(0, 3)} ${numero}` : `${capitale(semaine.slice(0, 3))}. ${numero}`;
  const bars = barsDe(matchs).length;
  return {
    jour, matchs, combien: matchs.length, id: `${t.ancre}-${slug(sansLaSemaine(enEntier))}`,
    nom: dIci === 0 ? capitale(matchs.every((m) => heureDuJour(m.debut) >= LE_SOIR) ? t.ceSoir : t.aujourdhui) : dIci > SIX_JOURS ? `${marge} ${langue === 'en' ? mois.slice(0, 3) : mois}` : marge,
    sous: bars ? remplir(bars > 1 ? t.bars : t.bar, { n: bars }) : remplir(matchs.length > 1 ? t.matchs : t.match, { n: matchs.length }),
  };
};

// La phrase à dire au bar : en français dans les deux langues, c’est au bar qu’on la dit ; en anglais, comment elle se lit et ce qu’elle veut dire.
const laPhrase = (m, { maintenant, langue, t }) => {
  if (loin(m, maintenant)) return null;
  const jour = jourEnClair(m, maintenant);
  const lignes = TEXTES_DU_COIN.phrase.map((ligne) => remplir(ligne, { match: `${m.domicile.court}–${m.exterieur.court}`, jour }));
  if (langue === 'fr') return { dire: lignes.join(' '), lignes };
  const dit = jourEnClair(m, maintenant, { langue, mots: t });
  return {
    dire: lignes.join(' '), lignes, seLit: `${TEXTES_DU_COIN.seLit.debut} ${TEXTES_DU_COIN.seLit[jour]}`,
    sens: remplir(t.sens, { quand: joursEntre(maintenant, m.debut) === 0 ? dit : remplir(t.unJour, { jour: dit }) }),
  };
};

// Tout ce que la page dit de ses matchs, à cette heure. matchs : ceux dont elle parle, chacun avec ses vraies soirées de Paris ; suivis : les clubs,
// du plus suivi au moins suivi ; auMoinsUnBar : un vrai bar a déjà donné un de ces matchs.
export const leCoin = (matchs, { maintenant, langue = 'fr', suivis = [], auMoinsUnBar = false }) => {
  const t = TEXTES_DU_COIN[langue];
  const aVoir = matchs.filter((m) => !m.statut && m.debut > maintenant).toSorted((a, b) => a.debut - b.debut || a.slug.localeCompare(b.slug));
  const [duJour] = desJours(aVoir);
  const jours = desJours(aVoir).slice(0, JOURS_AU_PLUS).map((jour) => unJour(jour, { maintenant, langue, t }));
  const rienDeBars = auMoinsUnBar ? t.sansBarCeMatch : t.sansBar;
  if (!duJour) return { match: null, jours, titre: t.sansMatch, colonne: '', heure: t.aucunMatch, verite: `${rienDeBars}.`, plaque: t.plaque, bars: [], autres: null, phrase: null };

  // L’affiche : le premier match de ce jour qu’un vrai bar passe, sinon le prochain coup d’envoi ; à la même heure, le club le plus suivi.
  const parAttente = lesPlusSuivis(suivis);
  const passes = duJour.matchs.filter((m) => m.soirees.length);
  const candidats = passes.length ? passes : duJour.matchs;
  const [match] = parAttente(candidats.filter((m) => m.debut === candidats[0].debut));

  const jour = leJour(match, maintenant, langue, t);
  const Jour = capitale(jourEnClair(match, maintenant, { langue, mots: t }));
  const memeJour = joursEntre(maintenant, match.debut) === 0;
  const heure = match.heureConfirmee
    ? remplir(memeJour ? t.heure : t.heureUnJour, { Jour, ici: VOIX[langue].heure(match.debut), labas: heureALAnglaise(match.debut, 'Europe/London') })
    : remplir(memeJour ? t.aConfirmer : t.aConfirmerUnJour, { Jour });
  const phrase = laPhrase(match, { maintenant, langue, t });
  const bars = barsDe([match]);
  const n = bars.length;
  const verite = n ? `${remplir(n > 1 ? t.desBars : t.unBar, { n })}${bars.every((b) => b.atouts?.sound === true) ? t.son : ''}.` : `${rienDeBars}${phrase ? t.faire : '.'}`;

  // Les autres matchs du même jour : combien, et les clubs qu’on y cherche (le plus suivi des deux).
  const lesAutres = parAttente(duJour.matchs.filter((m) => m !== match));
  const nomme = (m) => [m.domicile, m.exterieur].toSorted((a, b) => (suivis.indexOf(a.cle) + 1 || Infinity) - (suivis.indexOf(b.cle) + 1 || Infinity))[0].court;
  const autres = lesAutres.length ? {
    combien: remplir(lesAutres.length > 1 ? t.autres : t.unAutre, { n: lesAutres.length, jour: memeJour ? jours[0].nom.toLowerCase() : jour }),
    clubs: `${lesAutres.slice(0, CLUBS_NOMMES).map(nomme).join(', ')}${lesAutres.length > CLUBS_NOMMES ? '…' : ''}`, id: jours[0].id,
  } : null;

  return {
    match, jours, heure, verite, bars, autres, phrase,
    titre: remplir(loin(match, maintenant) ? t.titreLoin : t.titre, { jour }),
    colonne: remplir(TEXTES_DU_COIN.colonne, { Jour: capitale(leJour(match, maintenant, 'fr')) }),
    plaque: n ? [remplir(n > 1 ? t.plaqueDesBars : t.plaqueUnBar, { n }), jour] : t.plaque,
  };
};

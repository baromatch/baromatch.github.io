// Des clubs, chacun avec son disque et son prochain match : contre qui, quel jour, à quelle heure (« Arsenal, chez Fulham, mer. 30 déc. 20:30 ») ;
// sans l’adversaire, il fallait remonter cinq écrans. La page d’une compétition (competition.mjs), « Ce soir » et la page d’un club s’en servent ;
// programme.css, .ecurie, les met en page.
import { FOND_DES_PAGES } from './gabarits.mjs';
import { insigne, TAILLES } from './insigne.mjs';
import { enHaut } from './journee.mjs';
import { debutDe } from './jsonld.mjs';
import { VOIX } from './langue.mjs';
import { echapper as e } from './texte.mjs';

// Les mois, en court, sous un club.
const MOIS_COURTS = { janvier: 'janv.', février: 'févr.', avril: 'avr.', juillet: 'juil.', septembre: 'sept.', octobre: 'oct.', novembre: 'nov.', décembre: 'déc.' };
const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const insecable = (texte) => texte.replaceAll(' ', '\u00a0');

// clubs : [{ club, m, ou, nomDit }], dans l’ordre ; m : son prochain match, ou rien ; ou : l’adresse où mène son disque, ou rien ; nomDit : le nom
// sous son disque. leClub(club) : son nom après « chez » (« l’Inter ») ; t : « chez » et « recoit » (suivre.json, « clubs »).
export const ecurie = (clubs, { langue = 'fr', t, leClub }) => {
  const voix = VOIX[langue];
  const contre = (m, cle) => (m.domicile.cle === cle ? remplir(t.recoit, { club: leClub(m.exterieur) }) : remplir(t.chez, { club: leClub(m.domicile) }));
  const quandJoue = ({ cle }, m) => {
    if (!m) return '';
    const [nomDuJour, numero, mois] = voix.jour(m.debut).split(' ');
    const jour = langue === 'fr' ? `${nomDuJour.slice(0, 3)}. ${numero} ${MOIS_COURTS[mois] ?? mois}` : `${nomDuJour.slice(0, 3)} ${numero} ${mois.slice(0, 3)}`;
    return ` <small>${e(contre(m, cle))}</small> <small><time datetime="${debutDe(m)}">${enHaut(insecable(jour))}${m.heureConfirmee ? ` ${e(insecable(voix.heure(m.debut)))}` : ''}</time></small>`;
  };
  return `<ul class="ecurie">
${clubs.map(({ club, m, ou, nomDit }) => `<li><${ou ? `a href="${ou}"` : 'span'}>${insigne(club, { taille: TAILLES.liste, fond: FOND_DES_PAGES })}<b>${e(nomDit)}</b>${quandJoue(club, m)}</${ou ? 'a' : 'span'}></li>`).join('\n')}
</ul>`;
};

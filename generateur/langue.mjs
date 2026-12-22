// Ce qu’une page mise en scène écrit autrement selon sa langue : l’heure, le jour, le mot entre deux clubs, le rang d’un
// arrondissement, l’adresse d’un match. Les scènes (scene.mjs, match.mjs, disque.mjs, ville-en-carton.mjs, plan-de-carton.mjs)
// prennent « langue » (« fr » quand rien n’est dit) et lisent ici ; leurs phrases, elles, viennent de textes.json, ou d’en.json
// pour les pages en anglais (anglais.mjs). L’heure est toujours celle de Paris.
import { heureDeParis, jourEnLettres } from './heure.mjs';
import { cheminDuMatch } from './jsonld.mjs';

const morceaux = (instant, fuseau, options) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: fuseau, ...options })
  .formatToParts(new Date(instant)).filter((m) => m.type !== 'literal').map((m) => [m.type, m.value]));
// « 9:00 pm », à Paris (ou au Royaume-Uni : fuseau « Europe/London »).
export const heureALAnglaise = (instant, fuseau = 'Europe/Paris') => {
  const { hour, minute } = morceaux(instant, fuseau, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const heure = Number(hour);
  return `${heure % 12 || 12}:${minute} ${heure < 12 ? 'am' : 'pm'}`;
};
// « Sat 24 Oct ».
export const jourALAnglaise = (instant) => {
  const { weekday, day, month } = morceaux(instant, 'Europe/Paris', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${weekday} ${day} ${month}`;
};
// « Saturday 24 October ».
export const jourEntierALAnglaise = (instant) => {
  const { weekday, day, month } = morceaux(instant, 'Europe/Paris', { weekday: 'long', day: 'numeric', month: 'long' });
  return `${weekday} ${day} ${month}`;
};
const rangALAnglaise = (n) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
export const cheminEnAnglais = (slug) => `/en/matches/${slug}/`;

// jour : « mardi 22 décembre », « Tuesday 22 December » : la semaine, le numéro, le mois, dans cet ordre dans les deux langues.
// rang : ce qui suit un numéro d’arrondissement (« 11e », « 11th »). soude : un nom court que son titre ne coupe pas (« Man City »).
export const VOIX = {
  fr: { langue: 'fr', locale: 'fr-FR', entre: ' – ', et: ' et ', heure: heureDeParis, jour: jourEnLettres, rang: (n) => (n === 1 ? 'er' : 'e'), adresse: cheminDuMatch, soude: (nom) => nom },
  en: { langue: 'en', locale: 'en-GB', entre: ' v ', et: ' and ', heure: (instant) => heureALAnglaise(instant), jour: jourEntierALAnglaise, rang: rangALAnglaise, adresse: (match) => cheminEnAnglais(match.slug), soude: (nom) => (nom.length > 12 ? nom : nom.replaceAll(' ', '\u00a0')) },
};
// Une grande heure : ses chiffres, et ce qui les suit en anglais (« 9:00 », « pm »), en petit.
export const grandeHeure = (heure) => heure.split(' ');

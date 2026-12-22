// Le mois d’un club, sur sa feuille : un calendrier de ses jours de match (un ou deux mois), sept colonnes, et sur chaque jour
// de match le disque de l’adversaire (le sien serait le même partout). Chaque jour de match est un lien : vers la page du
// match quand il en a une, sinon vers sa ligne, juste au-dessus. Les autres jours sont là, en petit, pour qu’on compte les
// semaines (data-j, écrit par club.css : une case vide n’est pas du texte de la page, la même d’un club à l’autre) ; une semaine
// sans match est moins haute. Ce sont les mêmes matchs que la liste : rien de plus.
// Une page ne change pas chaque jour : elle ne dit pas « aujourd’hui ». /decompte.js, déjà là pour le temps qui reste, retrouve sa
// case (data-mois, data-j) et la cercle à l’encre (club.css, .est-auj) ; sans lui, rien ne manque.
import { heureDeParis, jourDeParis, jourEnLettres } from './heure.mjs';
import { insigne, TAILLES } from './insigne.mjs';
import { capitale, echapper as e } from './texte.mjs';

const SEMAINE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const ancreDuMatch = (m) => `m-${jourDeParis(m.debut)}`;
// Les jours d’un mois (« 2027-01 »), rangés par semaines du lundi au dimanche : des nombres, 0 hors du mois.
export const semainesDuMois = (mois) => {
  const [annee, numero] = mois.split('-').map(Number);
  const avant = (new Date(Date.UTC(annee, numero - 1, 1)).getUTCDay() + 6) % 7;
  const jours = new Date(Date.UTC(annee, numero, 0)).getUTCDate();
  const cases = [...Array(avant).fill(0), ...Array.from({ length: jours }, (_, i) => i + 1)];
  while (cases.length % 7) cases.push(0);
  return Array.from({ length: cases.length / 7 }, (_, i) => cases.slice(i * 7, i * 7 + 7));
};

// matchs : ceux qui se jouent, dans l’ordre ; cle : le club de la page ; adresse(m) : la page du match, ou rien.
export const lesMoisDuClub = (matchs, { cle, adresse, max = 2 }) => {
  const parJour = new Map(matchs.map((m) => [jourDeParis(m.debut), m]));
  const mois = [...new Set([...parJour.keys()].map((jour) => jour.slice(0, 7)))].slice(0, max);
  return mois.map((unMois) => {
    const nom = capitale(jourEnLettres(Date.parse(`${unMois}-15T12:00:00Z`)).split(' ')[2]);
    const jourDuMois = (n) => {
      if (!n) return '<td></td>';
      const m = parJour.get(`${unMois}-${String(n).padStart(2, '0')}`);
      if (!m) return `<td data-j="${n}"></td>`;
      const adverse = m.domicile.cle === cle ? m.exterieur : m.domicile;
      return `<td class="mois__match" data-j="${n}"><a href="${adresse(m) ?? `#${ancreDuMatch(m)}`}"><b>${n}</b>${insigne(adverse, { taille: TAILLES.liste, fond: 'light' }) || '<i aria-hidden="true"></i>'}<span class="visuellement-cache"> : ${e(m.domicile.court)} – ${e(m.exterieur.court)}${m.heureConfirmee ? `, ${heureDeParis(m.debut)}` : ''}</span></a></td>`;
    };
    return `<table class="mois" data-mois="${unMois}">
<caption>${nom}</caption>
<thead><tr>${SEMAINE.map((jour) => `<th scope="col" aria-label="${jour}">${capitale(jour[0])}</th>`).join('')}</tr></thead>
<tbody>
${semainesDuMois(unMois).map((semaine) => `<tr>${semaine.map(jourDuMois).join('')}</tr>`).join('\n')}
</tbody>
</table>`;
  }).join('\n');
};

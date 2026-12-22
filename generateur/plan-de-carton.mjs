// Le plan de Paris d’une page de match, en carton : la photo de la ville (img/carton/ville.avif), la nuit, éteinte. Un arrondissement
// s’y allume, en crème, quand un bar publié y annonce CE match, et pour aucune autre raison ; jamais une adresse, jamais un bar posé en
// un point. Sans bar, la même ville, éteinte, avec sa phrase (la règle et les mots de planEteint, quartiers.mjs). La légende dit ce que
// le dessin montre : le dessin se tait pour un lecteur d’écran. La photo est paresseuse : elle est sous le premier écran.
import { readFileSync } from 'node:fs';
import { VOIX } from './langue.mjs';
import { echapper as e } from './texte.mjs';
import { numeroSurLePlan } from './ville-en-carton.mjs';

const { boite: [L, H], arrondissements } = JSON.parse(readFileSync(new URL('./contenu/paris-carton.json', import.meta.url), 'utf8'));
// Le milieu de la face d’une pièce (sa boîte), où s’écrit son numéro.
const centre = (d) => {
  const n = d.match(/-?\d+(?:\.\d+)?/g).map(Number);
  const [x, y] = [n.filter((_, i) => i % 2 === 0), n.filter((_, i) => i % 2)];
  const aire = x.map((v, i) => { const j = (i + 1) % x.length; const c = v * y[j] - x[j] * y[i]; return [c, (v + x[j]) * c, (y[i] + y[j]) * c]; });
  const [s, sx, sy] = [0, 1, 2].map((k) => aire.reduce((t, a) => t + a[k], 0));
  return [Math.round(sx / (3 * s)), Math.round(sy / (3 * s))];
};

// La légende est en deux phrases : ce que c’est (en petit), ce qu’il dit (en grand).
export const planDeCarton = ({ allumes = [], legende, langue = 'fr' }) => {
  const [, ceQueCEst, ceQuIlDit] = legende.match(/^(.+?\.) (.+)$/);
  const clairs = [...new Set(allumes)].filter((n) => arrondissements[n]).sort((a, b) => a - b);
  const pieces = clairs.map((n) => `<path class="allume" d="${arrondissements[n].haut}"/>`).join('');
  const noms = Object.entries(arrondissements).map(([k, { haut }]) => {
    const [x, y] = centre(haut);
    return `<text${clairs.includes(Number(k)) ? ' class="nom--allume"' : ''} x="${x}" y="${y}">${k}${VOIX[langue].rang(Number(k))}</text>`;
  }).join('');
  return `<figure class="reperage reperage--${clairs.length ? 'allume' : 'eteint'}"><div class="reperage__ville"><picture><source type="image/avif" srcset="/img/carton/ville.avif"><img src="/img/carton/ville.webp" width="900" height="744" alt="" loading="lazy" decoding="async"></picture><svg viewBox="0 0 ${L} ${H}" aria-hidden="true" focusable="false">${pieces}<g class="reperage__noms">${noms}</g></svg></div><figcaption><span>${e(ceQueCEst)}</span> ${e(ceQuIlDit)}</figcaption></figure>`;
};

// La même ville sur la page d’un match, posée sur la table : un seul lien, vers la page de Paris, où chaque pièce, en grand, mène à son
// arrondissement. Ici, sur un téléphone, celles du centre feraient 37 × 29 px, trop petites pour un doigt, et vingt arrêts de plus au
// clavier. La pièce sous le doigt ou la souris se lève quand même (match.css), ses numéros écrits comme sur la page de Paris. legende :
// deux phrases, ce qu’est la ville (dite par le lien) et ce qu’elle dit (écrite) ; porte : [adresse, texte], l’invitation du patron.
export const villeDuMatch = ({ allumes = [], adresse, legende, porte, langue = 'fr' }) => {
  const [, ceQueCEst, ceQuElleDit] = legende.match(/^(.+?)\. (.+)$/);
  const clairs = new Set(allumes);
  const pieces = Object.entries(arrondissements).map(([k, { haut }]) => `<g${clairs.has(Number(k)) ? ' class="allume"' : ''}><use href="#p${k}"/><g><path id="p${k}" d="${haut}"/>${numeroSurLePlan(Number(k), langue)}</g></g>`).join('\n');
  return `<figure class="reperage reperage--${clairs.size ? 'allume' : 'eteint'}"><a class="reperage__ville" href="${adresse}" aria-label="${e(ceQueCEst)}"><picture><source type="image/avif" srcset="/img/carton/ville.avif"><img src="/img/carton/ville.webp" width="900" height="744" alt="" loading="lazy" decoding="async"></picture><svg viewBox="0 0 ${L} ${H}" aria-hidden="true" focusable="false">
${pieces}
</svg></a><figcaption>${e(ceQuElleDit)}${porte ? ` <a href="${porte[0]}">${e(porte[1])}</a>` : ''}</figcaption></figure>`;
};

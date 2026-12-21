// Les insignes des clubs (generateur/insigne.mjs) sont décoratifs (aria-hidden) : un test qui lit le texte ou la
// structure d’une page les retire d’abord (sansInsignes), avec l’élément que le nom d’un match n’a qu’à cause d’eux
// (pour passer sous la paire), et lit le reste tel quel. tests/insignes.spec.mjs vérifie, lui, qu’ils sont là, où et
// lesquels.
const DESSIN = String.raw`<svg class="insignes?"[\s\S]*?<\/svg>`;
export const sansInsignes = (html) => html
  .replace(new RegExp(String.raw`  <div class="regarder-insignes">(?:${DESSIN})+<\/div>\n`, 'g'), '')
  .replace(new RegExp(String.raw`<span class="insignes insignes--drapeau" aria-hidden="true">(?:${DESSIN}){2}<\/span>`, 'g'), '')
  .replace(new RegExp(DESSIN, 'g'), '')
  .replace(/<span class="(?:regarder-matchs__nom|affiche-match__nom)">([^<]*)<\/span>/g, '$1');

// Le même dessin, quelle que soit l’écriture de ses tracés : les pages les allègent (generateur/traces.mjs, commandes relatives au
// dixième), l’appli les donne en absolu. Chaque tracé devient sa forme : où commence chaque contour, et la suite de ses commandes.
// Que chaque point reste à sa place est prouvé, club par club, par tests/traces.spec.mjs.
const formeDuContour = (texte) => {
  const jetons = texte.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)/g);
  const suite = [];
  let i = 1;
  const depart = [Number(jetons[i++]), Number(jetons[i++])];
  let c = 'L';
  while (i < jetons.length) {
    if (/[a-zA-Z]/.test(jetons[i])) c = jetons[i++].toUpperCase();
    if (c === 'Z') { suite.push('Z'); continue; }
    i += { L: 2, H: 1, V: 1, Q: 4, A: 7 }[c];
    suite.push(c === 'H' || c === 'V' ? 'L' : c);
  }
  return `(${depart.join(' ')} ${suite.join('')})`;
};
export const formeDesDessins = (html) => html.replace(/(<path\b[^>]*? d=")(M[^"]+)(")/g, (_, avant, d, apres) => `${avant}${d.split(/(?=M)/).map(formeDuContour).join('')}${apres}`);

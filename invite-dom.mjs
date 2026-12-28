/* Baromatch — de quoi écrire la page d’un invité : des éléments, jamais du HTML en texte (tout vient d’un serveur ou d’un clavier). */

const SVG = "http://www.w3.org/2000/svg";

function poser(noeud, attributs, enfants) {
  for (const [nom, valeur] of Object.entries(attributs ?? {})) {
    if (valeur === null || valeur === undefined || valeur === false) continue;
    if (nom.startsWith("on")) noeud.addEventListener(nom.slice(2), valeur);
    else if (nom === "texte") noeud.textContent = valeur;
    else noeud.setAttribute(nom, valeur === true ? "" : String(valeur));
  }
  noeud.append(...enfants.flat().filter((enfant) => enfant !== null && enfant !== undefined && enfant !== false));
  return noeud;
}

export const el = (nom, attributs, ...enfants) => poser(document.createElement(nom), attributs, enfants);
export const svg = (nom, attributs, ...enfants) => poser(document.createElementNS(SVG, nom), attributs, enfants);

/** Une variable de style : la politique de sécurité refuse l’attribut « style », pas cette écriture. */
export const regler = (noeud, variables) => {
  for (const [nom, valeur] of Object.entries(variables)) noeud.style.setProperty(nom, String(valeur));
  return noeud;
};

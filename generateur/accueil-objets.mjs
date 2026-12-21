// Les objets de l’accueil que le générateur dessine (21 décembre 2026) : ils étaient collés à la main dans index.html
// depuis un outil du labo ; ils viennent maintenant des mêmes modules que le reste du site, et « npm run cadre » les
// écrit entre leurs repères (index.html et accueil-soiree.css), rien d’autre.
// - la pile du premier écran : le sous-bock de la marque, et dessus celui du soir, que accueil-nuit.js remplit avec le
//   prochain coup d’envoi écrit par le robot (ses deux disques, son heure, son nom) ;
// - le plan de Paris de « Ta soirée, heure par heure » : les vingt arrondissements (contenu/plan-paris.json, celui des
//   pages générées), la Seine, les îles, et les quinze arrondissements qui s’allument, d’une lumière crème, jamais ambre :
//   c’est un exemple, et l’ambre reste au visiteur ;
// - les colonnes de lumière debout sur ces arrondissements, et leur place dans la feuille de style ;
// - le sous-bock de l’album, l’exemple de la soirée gardée (Alvène – Orvèle, deux clubs inventés).
// Tout est décoratif : chaque dessin a ses mots à côté, dans la page.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { CLUBS_DE_DEMO, insigneDeFiche } from './insigne.mjs';
import { ligneDuSousBock, sousBock, sousBockDeMarque } from './sous-bock.mjs';

const GEO = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'plan-paris.json'), 'utf8'));

// Les repères : chaque objet s’écrit entre les deux siens, une fois chacun et dans cet ordre.
export const REPERES_DES_OBJETS = {
  pile: { fichier: 'index.html', debut: '<!-- objets:pile:debut -->', fin: '<!-- objets:pile:fin -->' },
  plan: { fichier: 'index.html', debut: '<!-- objets:plan:debut -->', fin: '<!-- objets:plan:fin -->' },
  album: { fichier: 'index.html', debut: '<!-- objets:album:debut -->', fin: '<!-- objets:album:fin -->' },
  rais: { fichier: 'accueil-soiree.css', debut: '/* objets:rais:debut */', fin: '/* objets:rais:fin */' },
};

// L’ordre des lumières : quatre ensemble d’abord (k0), puis une à une (k1 à k11). Le récit les allume de 19:30 à 21:00.
export const LUMIERES = [[11, 18, 6, 13], [10], [9], [5], [20], [14], [2], [19], [17], [3], [4], [12]];
const VUE = { x: 22, y: 30, l: 970, h: 772 };
// Les colonnes plus courtes et plus hautes, pour que la ville ait un relief.
const COURTES = new Set([18, 5, 13, 2, 3]);
const HAUTES = new Set([6, 20, 9]);

// La pile : la marque dessous, le soir dessus (caché tant que accueil-nuit.js ne l’a pas rempli).
export const pileDeLAccueil = () => {
  const soir = sousBock({
    id: 'sb-soir', classe: 'sb--match', haut: '·', bas: 'Baromatch',
    dedans: '<use data-d x="46" y="34" width="52" height="52"/><use data-d x="102" y="34" width="52" height="52"/><text class="sb__heure" x="100" y="117" text-anchor="middle" data-h></text><text class="sb__nom" x="100" y="137" text-anchor="middle" data-n></text>',
  }).replace('<span class="sb sb--match">', '<span class="sb sb--match" data-sb-soir hidden>');
  return `<span class="pile" data-pile>${sousBockDeMarque('sb-ici', { classe: 'sb--marque' })}${soir}</span>`;
};

// Le plan : un SVG, chaque couleur en attribut (la politique de sécurité de la page n’admet aucun style écrit dedans).
export const planDeLaSoiree = () => {
  const cellules = Object.entries(GEO.cells);
  const tous = cellules.map(([n]) => `<use href="#c-a${n}"/>`).join('');
  const lumieres = LUMIERES.flatMap((groupe, k) => groupe.map((n) => {
    const [x, y] = GEO.labels[n];
    return `<g class="q k${k} q${n}"><use href="#c-a${n}" fill="url(#c-lu)"/><use href="#c-a${n}" fill="url(#c-fen)"/><circle cx="${x}" cy="${y}" r="34" fill="url(#c-pt)"/></g>`;
  })).join('');
  const defs = cellules.map(([n, d]) => `<path id="c-a${n}" d="${d}"/>`).join('')
    + '<pattern id="c-nuit" width="38" height="38" patternUnits="userSpaceOnUse" patternTransform="rotate(24)"><circle cx="6" cy="9" r="1.6" fill="#FFE9C2" fill-opacity=".5"/><circle cx="25" cy="4" r="1.1" fill="#FFE9C2" fill-opacity=".34"/><circle cx="17" cy="23" r="1.4" fill="#FFD9A0" fill-opacity=".42"/><circle cx="33" cy="30" r="1" fill="#FFE9C2" fill-opacity=".3"/></pattern>'
    + '<pattern id="c-fen" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(24)"><circle cx="4" cy="5" r="1.9" fill="#FFF3DA"/><circle cx="15" cy="3" r="1.3" fill="#FFE2B0" fill-opacity=".8"/><circle cx="10" cy="14" r="1.7" fill="#FFF3DA" fill-opacity=".9"/><circle cx="19" cy="18" r="1.2" fill="#FFD9A0" fill-opacity=".8"/></pattern>'
    + '<radialGradient id="c-lu" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#FFE6B8" stop-opacity=".66"/><stop offset=".5" stop-color="#FFD9A0" stop-opacity=".24"/><stop offset="1" stop-color="#FFD9A0" stop-opacity=".07"/></radialGradient>'
    + '<radialGradient id="c-pt"><stop offset="0" stop-color="#FFF6E4"/><stop offset=".35" stop-color="#FFE9C2" stop-opacity=".6"/><stop offset="1" stop-color="#FFE2B0" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="c-a"><stop offset="0" stop-color="#17B3A2" stop-opacity=".5"/><stop offset="1" stop-color="#0F8B7E" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="c-b"><stop offset="0" stop-color="#6A70F0" stop-opacity=".55"/><stop offset="1" stop-color="#3A3FA8" stop-opacity="0"/></radialGradient>'
    + `<clipPath id="c-paris"><path d="${GEO.bound}"/></clipPath>`;
  const svg = `<svg class="carte" viewBox="${VUE.x} ${VUE.y} ${VUE.l} ${VUE.h}" width="${VUE.l}" height="${VUE.h}" aria-hidden="true" focusable="false"><defs>${defs}</defs>`
    + `<path class="carte__sol" d="${GEO.bound}"/><g clip-path="url(#c-paris)"><g class="carte__halos"><ellipse cx="300" cy="500" rx="420" ry="360" fill="url(#c-a)"/><ellipse cx="800" cy="330" rx="420" ry="360" fill="url(#c-b)"/></g>`
    + `<rect x="${VUE.x}" y="${VUE.y}" width="${VUE.l}" height="${VUE.h}" fill="url(#c-nuit)"/><g class="carte__lum">${lumieres}</g>`
    + `<path class="carte__seine" d="${GEO.seineExt}"/><path class="carte__reflet" d="${GEO.seineExt}"/><path class="carte__ile" d="${GEO.cite}"/><path class="carte__ile" d="${GEO.stlouis}"/></g>`
    + `<g class="carte__joints" clip-path="url(#c-paris)">${tous}</g><g class="carte__arrs">${tous}</g><path class="carte__bord" d="${GEO.bound}"/></svg>`;
  const rais = LUMIERES.flatMap((groupe, k) => groupe.map((n) => `<i class="rai r${n} k${k}"></i>`)).join('');
  return `${svg}\n${rais}`;
};

// La place de chaque colonne sur le plan, en pour cent de sa boîte (le centre de l’arrondissement, celui de son nom).
export const raisDeLaSoiree = () => LUMIERES.flat().map((n) => {
  const [x, y] = GEO.labels[n];
  const hauteur = COURTES.has(n) ? ' height: 26em; margin-top: -26em;' : HAUTES.has(n) ? ' height: 36em; margin-top: -36em;' : '';
  return `.r${n} { left: ${(((x - VUE.x) / VUE.l) * 100).toFixed(1)}%; top: ${(((y - VUE.y) / VUE.h) * 100).toFixed(1)}%;${hauteur} }`;
}).join('\n');

// Un disque de club inventé, posé dans le dessin du sous-bock ; ses identifiants prennent celui du sous-bock devant.
const disque = (cle, x, prefixe) => insigneDeFiche(CLUBS_DE_DEMO.find((c) => c.cle === cle).fiche, { taille: 44, fond: 'light' })
  .replace(/^<svg[^>]*?(viewBox="[^"]*")[^>]*>/, `<svg x="${x}" y="34" width="52" height="52" $1>`)
  .replace(/ id="/g, ` id="${prefixe}-`).replace(/url\(#/g, `url(#${prefixe}-`).replace(/href="#/g, `href="#${prefixe}-`);

// Le sous-bock de l’album : la soirée du récit, gardée, imprimé comme celui du soir sur la pile du premier écran (les
// deux disques, l’heure, le nom). Ses deux couleurs sont celles des deux clubs inventés.
export const sousBockDeLAlbum = () => sousBock({
  id: 'sb-album', classe: 'sb--album', a: '#0F8B7E', b: '#3A3FA8', haut: 'Exemple', bas: 'Baromatch',
  dedans: `${disque('alvene', 46, 'sb-album')}${disque('orvele', 102, 'sb-album')}${ligneDuSousBock('sb__heure', 117, '21:00')}${ligneDuSousBock('sb__nom', 137, 'Alvène – Orvèle')}`,
});

const OBJETS = { pile: pileDeLAccueil, plan: planDeLaSoiree, album: sousBockDeLAlbum, rais: raisDeLaSoiree };

// Le texte avec chaque objet écrit entre ses repères ; une erreur qui dit lequel manque.
export const avecLesObjets = (texte, fichier) => Object.entries(REPERES_DES_OBJETS)
  .filter(([, r]) => r.fichier === fichier)
  .reduce((html, [cle, { debut, fin }]) => {
    const i = html.indexOf(debut);
    const j = html.indexOf(fin);
    if (i < 0 || j < i || html.indexOf(debut, i + 1) >= 0 || html.indexOf(fin, j + 1) >= 0) throw new Error(`${fichier} : les repères ${debut} et ${fin}, une fois chacun et dans cet ordre, sont introuvables`);
    return `${html.slice(0, i + debut.length)}\n${OBJETS[cle]()}\n${html.slice(j)}`;
  }, texte);

// Écrit les objets dans index.html et accueil-nuit.css ; verifier : n’écrit rien. Rend les fichiers changés.
export const ecrireLesObjets = ({ racine, verifier = false }) => {
  const changes = [];
  for (const fichier of new Set(Object.values(REPERES_DES_OBJETS).map((r) => r.fichier))) {
    const chemin = path.join(racine, fichier);
    // Une copie du site sans l’accueil (tests) : rien à écrire.
    if (!existsSync(chemin)) continue;
    const avant = readFileSync(chemin, 'utf8');
    const apres = avecLesObjets(avant, fichier);
    if (apres !== avant) {
      changes.push(fichier);
      if (!verifier) writeFileSync(chemin, apres);
    }
  }
  return changes;
};

// Les objets de l’accueil que le générateur dessine (21 décembre 2026) : ils étaient collés à la main dans index.html
// depuis un outil du labo ; ils viennent maintenant des mêmes modules que le reste du site, et « npm run cadre » les
// écrit entre leurs repères (index.html et accueil-soiree.css), rien d’autre.
// - la pile du premier écran : le sous-bock de la marque, celui de l’image de partage (generateur/images/affiches/), et
//   dessus celui du soir, que accueil-nuit.js remplit avec le prochain coup d’envoi écrit par le robot (ses deux disques,
//   son heure, son nom, les couleurs de son tour) ; seule l’encre est dessinée, le carton est une photo (accueil-nuit.css) ;
// - le plan de Paris de « Ta soirée, heure par heure » : les vingt arrondissements (contenu/plan-paris.json, celui des
//   pages générées), la Seine, les îles, et les quinze arrondissements qui s’allument, d’une lumière crème, jamais ambre :
//   c’est un exemple, et l’ambre reste au visiteur ;
// - les colonnes de lumière debout sur ces arrondissements, et leur place dans la feuille de style.
// (L’album, lui, est un film depuis le « oui » du propriétaire, le même soir : img/film-3d/album-1x1.)
// Et, depuis le même soir, les deux listes du guide « Comment trouver un bar qui diffuse le match » : ses clubs, en disques, et
// ses compétitions, celles de contenu/suivre.json, dans leur ordre (le pied de chaque page a les mêmes).
// Tout est décoratif : chaque dessin a ses mots à côté, dans la page.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { insigne } from './insigne.mjs';
import { echapper } from './texte.mjs';

const lireLeContenu = (fichier) => JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', fichier), 'utf8'));
const GEO = lireLeContenu('plan-paris.json');

// Les repères : chaque objet s’écrit entre les deux siens, une fois chacun et dans cet ordre.
export const REPERES_DES_OBJETS = {
  pile: { fichier: 'index.html', debut: '<!-- objets:pile:debut -->', fin: '<!-- objets:pile:fin -->' },
  plan: { fichier: 'index.html', debut: '<!-- objets:plan:debut -->', fin: '<!-- objets:plan:fin -->' },
  rais: { fichier: 'accueil-soiree.css', debut: '/* objets:rais:debut */', fin: '/* objets:rais:fin */' },
  clubs: { fichier: 'trouver-un-bar-qui-diffuse-le-match.html', debut: '<!-- objets:clubs:debut -->', fin: '<!-- objets:clubs:fin -->' },
  competitions: { fichier: 'trouver-un-bar-qui-diffuse-le-match.html', debut: '<!-- objets:competitions:debut -->', fin: '<!-- objets:competitions:fin -->' },
};

// L’ordre des lumières : quatre ensemble d’abord (k0), puis une à une (k1 à k11). Le récit les allume de 19:30 à 21:00.
export const LUMIERES = [[11, 18, 6, 13], [10], [9], [5], [20], [14], [2], [19], [17], [3], [4], [12]];
const VUE = { x: 22, y: 30, l: 970, h: 772 };
// Les colonnes plus courtes et plus hautes, pour que la ville ait un relief.
const COURTES = new Set([18, 5, 13, 2, 3]);
const HAUTES = new Set([6, 20, 9]);

// L’encre d’un sous-bock : un SVG de 200 unités, que la feuille de style multiplie sur la photo du carton (.encre).
const encre = (id, { haut, bas, dedans, vivant = false }) => {
  const arc = (cle, texte, donnee) => `<text class="sb__bord"><textPath href="#${id}-${cle}" startOffset="50%" text-anchor="middle"${vivant ? ` ${donnee}` : ''}>${texte}</textPath></text>`;
  return `<svg class="encre" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs><path id="${id}-h" d="M23 100A77 77 0 0 1 177 100"/><path id="${id}-b" d="M15 100A85 85 0 0 0 185 100"/></defs>${dedans}${arc('h', haut, 'data-jour')}${arc('b', bas, 'data-reste')}</svg>`;
};
// Le tour aux couleurs du match : une moitié par club, d’une seule encre pleine (accueil-nuit.js), un filet de carton entre elles ;
// puis le liseré.
const COTES = ['M97.6 3.9A96.2 96.2 0 0 0 97.6 196.1', 'M102.4 3.9A96.2 96.2 0 0 1 102.4 196.1'];
const TOUR = `<g fill="none" stroke-width="7.6">${COTES.map((d) => `<path data-t d="${d}"/>`).join('')}</g><circle cx="100" cy="100" r="89" fill="none" stroke="#BBA77E" stroke-width=".8"/>`;
const ligne = (classe, y, texte = '', donnee = '') => `<text class="${classe}" x="100" y="${y}" text-anchor="middle"${donnee}>${texte}</text>`;

// La pile : la marque dessous (sa phrase, celle de l’image de partage), le soir dessus : un lien vers la page du match,
// pour la souris et le doigt (la ligne, sous le bouton, porte le même lien pour le clavier et les lecteurs d’écran), caché
// tant que accueil-nuit.js ne l’a pas rempli. À son bord, le jour en haut ; en bas, le temps qui reste (accueil.js).
export const pileDeLAccueil = () => {
  const marque = encre('sb-ici', {
    haut: 'Baromatch', bas: 'baromatch.fr',
    dedans: `<g fill="none" stroke="#14151F"><circle cx="100" cy="100" r="95.5" stroke-width="1.1"/><circle cx="100" cy="100" r="92.6" stroke-width=".35"/></g>${['Ton match.', 'Ton bar.', 'Ce soir.'].map((mots, i) => ligne('sb__mot', 82 + 32 * i, mots)).join('')}`,
  });
  const soir = encre('sb-soir', {
    haut: '·', bas: 'Baromatch', vivant: true,
    dedans: `${TOUR}<use data-d x="40" y="33" width="58" height="58"/><use data-d x="102" y="33" width="58" height="58"/>${ligne('sb__heure', 124, '', ' data-h')}${ligne('sb__nom', 143, '', ' data-n')}${ligne('sb__nom', 159, '', ' data-n')}`,
  });
  const lueur = '<i class="galet__lueur"></i>';
  return `<span class="pile" data-pile><span class="galet galet--marque">${marque}${lueur}</span><a class="galet galet--soir" data-sb-soir tabindex="-1" hidden>${soir}${lueur}</a></span>`;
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

// Les deux listes du guide. Le disque d’un club est le petit dessin de l’appli (son code se lit), que documents.css montre à
// 64 px : le grand, celui d’un en-tête, pèse six Ko par club.
const TAILLE_DES_CLUBS = 48;
export const clubsDuGuide = () => {
  const noms = lireLeContenu('clubs.json');
  return `<ul class="ecurie">\n${Object.keys(lireLeContenu('suivre.json').clubs).map((cle) => {
    const nom = noms[cle]?.court ?? cle;
    return `<li><a href="/matchs/club/${cle}/">${insigne({ cle, nom }, { taille: TAILLE_DES_CLUBS, fond: 'light' })}${echapper(nom)}</a></li>`;
  }).join('\n')}\n</ul>`;
};
export const competitionsDuGuide = () => `<ul class="index">\n${Object.entries(lireLeContenu('suivre.json').competitions)
  .map(([nom, { cle }]) => `<li><a href="/matchs/competition/${cle}/">${echapper(nom)}</a></li>`).join('\n')}\n</ul>`;

const OBJETS = { pile: pileDeLAccueil, plan: planDeLaSoiree, rais: raisDeLaSoiree, clubs: clubsDuGuide, competitions: competitionsDuGuide };

// Le texte avec chaque objet écrit entre ses repères ; une erreur qui dit lequel manque.
export const avecLesObjets = (texte, fichier) => Object.entries(REPERES_DES_OBJETS)
  .filter(([, r]) => r.fichier === fichier)
  .reduce((html, [cle, { debut, fin }]) => {
    const i = html.indexOf(debut);
    const j = html.indexOf(fin);
    if (i < 0 || j < i || html.indexOf(debut, i + 1) >= 0 || html.indexOf(fin, j + 1) >= 0) throw new Error(`${fichier} : les repères ${debut} et ${fin}, une fois chacun et dans cet ordre, sont introuvables`);
    return `${html.slice(0, i + debut.length)}\n${OBJETS[cle]()}\n${html.slice(j)}`;
  }, texte);

// Écrit les objets dans leurs fichiers ; verifier : n’écrit rien. Rend les fichiers changés.
export const ecrireLesObjets = ({ racine, verifier = false }) => {
  const changes = [];
  for (const fichier of new Set(Object.values(REPERES_DES_OBJETS).map((r) => r.fichier))) {
    const chemin = path.join(racine, fichier);
    // Une copie du site sans cette page (tests) : rien à écrire.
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

// Les objets de l’accueil que le générateur dessine (21 décembre 2026) : ils étaient collés à la main dans index.html
// depuis un outil du labo ; ils viennent maintenant des mêmes modules que le reste du site, et « npm run cadre » les
// écrit entre leurs repères (index.html et accueil-soiree.css), rien d’autre.
// - la pile du premier écran : le sous-bock de la marque, celui de l’image de partage (generateur/images/affiches/), et
//   dessus celui du soir, que accueil-nuit.js remplit avec le prochain coup d’envoi écrit par le robot (ses deux disques,
//   son heure, son nom, les couleurs de son tour) ; seule l’encre est dessinée, le carton est une photo (accueil-nuit.css) ;
// - la ville de « Ta soirée, heure par heure » : Paris en carton, celui de la page de Paris (contenu/paris-carton.json) ; les
//   quinze arrondissements qui s’allument, d’une lumière crème, jamais ambre : c’est un exemple, et l’ambre reste au visiteur ;
// - la place et le contour de chacun, dans la feuille de style.
// (L’album, lui, est un film depuis le « oui » du propriétaire, le même soir : img/film-3d/album-1x1.)
// Et, depuis le même soir, les deux listes du guide « Comment trouver un bar qui diffuse le match » : ses clubs, en disques, et
// ses compétitions, celles de contenu/suivre.json, dans leur ordre (le pied de chaque page a les mêmes).
// Tout est décoratif : chaque dessin a ses mots à côté, dans la page.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { insigne } from './insigne.mjs';
import { arcsDeLaMarque, IMPRESSION } from './sous-bock.mjs';
import { echapper } from './texte.mjs';
import { HAUTEUR, LARGEUR, numeroDans, rangDe } from './ville-en-carton.mjs';

const lireLeContenu = (fichier) => JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', fichier), 'utf8'));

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

// L’encre d’un sous-bock : un SVG de 200 unités, que la feuille de style multiplie sur la photo du carton (.encre).
const arc = (id, texte, { classe = 'sb__bord', donnee = '' } = {}) => `<text class="${classe}"><textPath href="#${id}" startOffset="50%" text-anchor="middle"${donnee}>${texte}</textPath></text>`;
const encre = (arcs, dedans) => `<svg class="encre" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs>${arcs}</defs>${dedans}</svg>`;
// Le tour aux couleurs du match : une moitié par club, d’une seule encre pleine (accueil-nuit.js), un filet de carton entre elles ;
// puis le liseré.
const COTES = ['M97.6 3.9A96.2 96.2 0 0 0 97.6 196.1', 'M102.4 3.9A96.2 96.2 0 0 1 102.4 196.1'];
const TOUR = `<g fill="none" stroke-width="7.6">${COTES.map((d) => `<path data-t d="${d}"/>`).join('')}</g><circle cx="100" cy="100" r="89" fill="none" stroke="#BBA77E" stroke-width=".8"/>`;
const ligne = (classe, y, texte = '', donnee = '') => `<text class="${classe}" x="100" y="${y}" text-anchor="middle"${donnee}>${texte}</text>`;

// La pile : la marque dessous (sa phrase, dans la coupe et aux mesures de sous-bock.mjs), le soir dessus : un lien vers la page du match,
// pour la souris et le doigt (la ligne, sous le bouton, porte le même lien pour le clavier et les lecteurs d’écran), caché
// tant que accueil-nuit.js ne l’a pas rempli. À son bord, le jour en haut ; en bas, le temps qui reste (accueil.js).
export const pileDeLAccueil = ({ sousBock }) => {
  const [un, deux, trois, bord] = sousBock.map(echapper);
  const { haut, bas } = arcsDeLaMarque('sb-ici');
  const marque = encre(haut + bas, `<g fill="none" stroke="#14151F"><circle cx="100" cy="100" r="95.5" stroke-width="1.1"/><circle cx="100" cy="100" r="92.6" stroke-width=".35"/></g>${arc('sb-ici-h', 'Baromatch')}${[un, deux, trois].map((mots, i) => ligne('sb__mot', IMPRESSION.lignes[i], mots)).join('')}${arc('sb-ici-p', bord, { classe: 'sb__place' })}`);
  const soir = encre('<path id="sb-soir-h" d="M23 100A77 77 0 0 1 177 100"/><path id="sb-soir-b" d="M15 100A85 85 0 0 0 185 100"/>',
    `${TOUR}<use data-d x="40" y="33" width="58" height="58"/><use data-d x="102" y="33" width="58" height="58"/>${ligne('sb__heure', 124, '', ' data-h')}${ligne('sb__nom', 143, '', ' data-n')}${ligne('sb__nom', 159, '', ' data-n')}${arc('sb-soir-h', '·', { donnee: ' data-jour' })}${arc('sb-soir-b', 'Baromatch', { donnee: ' data-reste' })}`);
  const lueur = '<i class="galet__lueur"></i>';
  return `<span class="pile" data-pile><span class="galet galet--marque">${marque}${lueur}</span><a class="galet galet--soir" data-sb-soir tabindex="-1" hidden>${soir}${lueur}</a></span>`;
};

// Paris en carton (ville-en-carton.mjs, la photo est dans la feuille) : la lumière de chaque arrondissement qui s’allume est une
// pièce de carton éclairée du dedans, crème, à sa place exacte sur la photo ; son numéro est imprimé dessus.
const PIECES = lireLeContenu('paris-carton.json').arrondissements;
const sommets = (n) => { const v = PIECES[n].haut.match(/-?\d+(?:\.\d+)?/g).map(Number); return Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i], v[2 * i + 1]]); };
const cadreDe = (n) => {
  const [x, y] = [0, 1].map((k) => sommets(n).map((p) => p[k]));
  return { x: Math.min(...x), y: Math.min(...y), l: Math.max(...x) - Math.min(...x), h: Math.max(...y) - Math.min(...y) };
};
export const planDeLaSoiree = () => LUMIERES.flatMap((groupe, k) => groupe.map((n) => `<i class="rai r${n} k${k}"><b>${n}<sup>${rangDe(n)}</sup></b></i>`)).join('');

// Leur place et leur contour : en pour cent de la ville, puis de la pièce ; le numéro, aussi grand que sa pièce le permet. Le
// visiteur a la place du 11e : .toi prend son cadre et son contour.
const pc = (v, total) => `${Number(((v / total) * 100).toFixed(1))}%`;
export const raisDeLaSoiree = () => LUMIERES.flat().map((n) => {
  const { x, y, l, h } = cadreDe(n);
  const contour = sommets(n).filter((p, i, tous) => !i || Math.hypot(p[0] - tous[i - 1][0], p[1] - tous[i - 1][1]) > 3).map((p) => `${pc(p[0] - x, l)} ${pc(p[1] - y, h)}`).join(',');
  const place = numeroDans(n, sommets(n), { marge: 12, max: 58 });
  const boite = `.r${n}${n === 11 ? ', .toi--halo' : ''} { left: ${pc(x, LARGEUR)}; top: ${pc(y, HAUTEUR)}; width: ${pc(l, LARGEUR)}; height: ${pc(h, HAUTEUR)}; --piece: polygon(${contour}); }`;
  return `${boite}\n.r${n} b { left: ${pc(place.x - x, l)}; top: ${pc(place.y - place.corps * 0.33 - y, h)}; font-size: ${Number((place.corps / 10).toFixed(1))}em; }`;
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

// Le texte avec chaque objet écrit entre ses repères ; une erreur qui dit lequel manque. marque : marque.json (la phrase du sous-bock).
export const avecLesObjets = (texte, fichier, marque) => Object.entries(REPERES_DES_OBJETS)
  .filter(([, r]) => r.fichier === fichier)
  .reduce((html, [cle, { debut, fin }]) => {
    const i = html.indexOf(debut);
    const j = html.indexOf(fin);
    if (i < 0 || j < i || html.indexOf(debut, i + 1) >= 0 || html.indexOf(fin, j + 1) >= 0) throw new Error(`${fichier} : les repères ${debut} et ${fin}, une fois chacun et dans cet ordre, sont introuvables`);
    return `${html.slice(0, i + debut.length)}\n${OBJETS[cle](marque)}\n${html.slice(j)}`;
  }, texte);

// Écrit les objets dans leurs fichiers, avec la phrase de marque.json ; verifier : n’écrit rien. Rend les fichiers changés.
export const ecrireLesObjets = ({ racine, verifier = false }) => {
  const marque = JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8'));
  const changes = [];
  for (const fichier of new Set(Object.values(REPERES_DES_OBJETS).map((r) => r.fichier))) {
    const chemin = path.join(racine, fichier);
    // Une copie du site sans cette page (tests) : rien à écrire.
    if (!existsSync(chemin)) continue;
    const avant = readFileSync(chemin, 'utf8');
    const apres = avecLesObjets(avant, fichier, marque);
    if (apres !== avant) {
      changes.push(fichier);
      if (!verifier) writeFileSync(chemin, apres);
    }
  }
  return changes;
};

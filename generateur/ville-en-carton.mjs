// Paris découpé dans le carton : l’objet de la page de Paris et des vingt pages d’arrondissement (paris.css, arrondissement.css). Une seule photo
// (img/carton/ville.avif, puis .webp), les vingt contours de ses pièces (contenu/paris-carton.json) et le plan d’où elles
// viennent (contenu/plan-paris.json, qui dit les vrais voisins). Rien d’autre n’est dessiné à la main : la place et la taille de
// chaque numéro, le cadre de chaque page et la liste des voisins se calculent ici, à la fabrication.
// La vérité : une pièce est éteinte tant qu’aucun bar publié n’est dans l’arrondissement ; allumée de l’intérieur, en crème, le
// jour où il y en a un. Jamais une adresse, jamais d’ambre. Aucun style ni script en ligne : des attributs SVG et des classes.
import { readFileSync } from 'node:fs';
import { VOIX } from './langue.mjs';
import { accorder, echapper as e } from './texte.mjs';

const lire = (fichier) => JSON.parse(readFileSync(new URL(`./contenu/${fichier}`, import.meta.url), 'utf8'));
const CARTON = lire('paris-carton.json');
const PLAN = lire('plan-paris.json');
export const [LARGEUR, HAUTEUR] = CARTON.boite;
export const NOMBRE = Object.keys(CARTON.arrondissements).length;
const NUMEROS = Array.from({ length: NOMBRE }, (_, i) => i + 1);

// ---------- La géométrie ----------

const points = (d) => {
  const n = d.match(/-?\d+(?:\.\d+)?/g).map(Number);
  return Array.from({ length: n.length / 2 }, (_, i) => [n[2 * i], n[2 * i + 1]]);
};
const cotes = (poly) => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);
const boiteDe = (poly) => {
  const [x, y] = [0, 1].map((k) => poly.map((p) => p[k]));
  return { x0: Math.min(...x), y0: Math.min(...y), x1: Math.max(...x), y1: Math.max(...y) };
};
const dedans = ([x, y], poly) => cotes(poly).reduce((d, [[ax, ay], [bx, by]]) => ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !d : d), false);
const distance = ([x, y], [[ax, ay], [bx, by]]) => {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
// Un rectangle tout entier dans la pièce : son centre dedans, et aucun bord de la pièce qui le traverse.
const coupe = ([[ax, ay], [bx, by]], [x0, y0, x1, y1]) => {
  let [t0, t1] = [0, 1];
  for (const [p, d, min, max] of [[ax, bx - ax, x0, x1], [ay, by - ay, y0, y1]]) {
    if (Math.abs(d) < 1e-9) { if (p < min || p > max) return false; continue; }
    const [a, b] = [(min - p) / d, (max - p) / d].sort((u, v) => u - v);
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return false;
  }
  return true;
};

// Le plus grand rectangle de ces proportions (largeur sur hauteur) qui tient dans la pièce, à « marge » de son bord : son
// centre et sa hauteur. C’est la place d’un numéro : aussi grand que sa pièce le permet. vue : la partie visible, dont il ne
// sort pas ; cache : des formes posées dessus, qu’il ne touche pas.
export const plusGrandCadre = (poly, proportion, { marge = 0, vue = null, cache = [] } = {}) => {
  const { x0, y0, x1, y1 } = boiteDe(poly);
  const bords = [poly, ...cache].flatMap(cotes);
  let mieux = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, h: 0 };
  const essayer = (x, y) => {
    if (!dedans([x, y], poly) || cache.some((c) => dedans([x, y], c))) return;
    const tient = (h) => {
      const [l, v] = [(h * proportion) / 2 + marge, h / 2 + marge];
      if (vue && (x - l < vue.x || y - v < vue.y || x + l > vue.x + vue.l || y + v > vue.y + vue.h)) return false;
      return !bords.some((b) => coupe(b, [x - l, y - v, x + l, y + v]));
    };
    if (!tient(mieux.h)) return;
    let [bas, haut] = [mieux.h, y1 - y0];
    for (let i = 0; i < 11; i += 1) { const m = (bas + haut) / 2; if (tient(m)) bas = m; else haut = m; }
    if (bas > mieux.h) mieux = { x, y, h: bas };
  };
  // Une grille large, puis plus fine autour du meilleur centre.
  const pas = Math.max(6, Math.min(x1 - x0, y1 - y0) / 13);
  for (let y = y0 + pas / 2; y <= y1; y += pas) for (let x = x0 + pas / 2; x <= x1; x += pas) essayer(x, y);
  for (const fin of [pas / 2, pas / 5]) {
    const { x: cx, y: cy } = mieux;
    for (let j = -2; j <= 2; j += 1) for (let i = -2; i <= 2; i += 1) essayer(cx + i * fin, cy + j * fin);
  }
  return mieux;
};

// Les vrais voisins : ceux qui partagent un côté du plan, même court (la Seine compte : elle a des ponts) ; un seul point ne
// suffit pas. Une longueur en unités du plan.
const COTE_PARTAGE = 8;
const CELLULES = Object.fromEntries(NUMEROS.map((n) => [n, cotes(points(PLAN.cells[n]))]));
const partage = (a, b) => CELLULES[a].reduce((total, [p, q]) => {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const n = Math.max(1, Math.round(l));
  let commun = 0;
  for (let i = 0; i < n; i += 1) {
    const t = (i + 0.5) / n;
    const m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    if (CELLULES[b].some((c) => distance(m, c) < 0.8)) commun += 1;
  }
  return total + (commun * l) / n;
}, 0);
// Ce qui se calcule une fois par arrondissement, et pas à chaque page ni à chaque passage : la ville ne change pas de forme.
const uneFois = (calcul) => { const garde = new Map(); return (n) => { if (!garde.has(n)) garde.set(n, calcul(n)); return garde.get(n); }; };
export const voisinsDe = uneFois((n) => NUMEROS.filter((m) => m !== n && partage(n, m) >= COTE_PARTAGE));

// ---------- Un numéro ----------

// Les avances des chiffres, et de « er » ou de « st, nd, rd, th », dans la police du titre (graisse 800, largeur 78 %), en em, et la
// hauteur d’un chiffre.
const AVANCE = { 0: 0.444, 1: 0.252, 2: 0.431, 3: 0.42, 4: 0.465, 5: 0.439, 6: 0.461, 7: 0.377, 8: 0.449, 9: 0.454, d: 0.435, e: 0.414, h: 0.428, n: 0.429, r: 0.309, s: 0.402, t: 0.275 };
const HAUTEUR_DU_CHIFFRE = 0.66;
const EXPOSANT = 0.4;
export const rangDe = (n, langue = 'fr') => VOIX[langue].rang(n);
const longueur = (texte) => [...String(texte)].reduce((l, c) => l + AVANCE[c], 0);
const proportion = (n, langue) => (longueur(n) + 0.03 + longueur(rangDe(n, langue)) * EXPOSANT) / HAUTEUR_DU_CHIFFRE;
const un = (x) => Number(x.toFixed(1));
// Le numéro dans une forme : son corps (la taille de la police) et le milieu de sa ligne de base.
export const numeroDans = (n, poly, { max = Infinity, langue = 'fr', ...cadre }) => {
  const { x, y, h } = plusGrandCadre(poly, proportion(n, langue), cadre);
  const corps = Math.min(max, h / HAUTEUR_DU_CHIFFRE);
  return { x: un(x), y: un(y + (corps * HAUTEUR_DU_CHIFFRE) / 2), corps: un(corps) };
};
const face = (n) => points(CARTON.arrondissements[n].haut);

// ---------- Le dessin ----------

const PHOTO = '/img/carton/ville';
const nomDe = (n, langue) => `${n}${rangDe(n, langue)}`;
// Un numéro du dessin : ses chiffres, et « e » ou « er » (« th » en anglais) plus petit, en haut. enfonce : voir « nombre », plus bas.
const numero = (n, { x, y, corps, enfonce = 0 }, classe = '', langue = 'fr') => `<text${classe ? ` class="${classe}"` : ''} x="${x}" y="${y}" font-size="${corps}">${n}<tspan dy="${un(-corps * 0.25 - enfonce * (1 - EXPOSANT))}" font-size="${un(corps * EXPOSANT)}">${rangDe(n, langue)}</tspan></text>`;

// La photo de la ville : l’AVIF, puis le WebP. Elle est toujours décorative : les noms sont dans les liens posés dessus.
const photo = ({ attributs = '' } = {}) => `<picture class="ville__photo"><source srcset="${PHOTO}.avif" type="image/avif"><img src="${PHOTO}.webp" width="900" height="744" alt=""${attributs}></picture>`;

// La tranche d’une pièce soulevée : sa face, reprise plus bas, un ton de carton par couche. pas : la descente de chaque couche ; sans
// lui, paris.css la dit (la même pour les vingt pièces du plan).
const TRANCHE = 6;
const tranche = (id, pas) => Array.from({ length: TRANCHE }, (_, i) => `<use href="#${id}"${pas ? ` y="${un((TRANCHE - i) * pas)}"` : ''}/>`).join('');

// Le plan qu’on touche : chaque arrondissement est un lien, dans l’ordre du 1er au 20e ; sous le doigt, la souris ou le clavier,
// sa pièce se soulève et la phrase de sa page s’écrit sous la ville (phrase : « Où regarder le match dans le {arr} »). adresse(n) :
// sa page ; bars(n) : combien de bars publiés il a (0 : éteint). invite : ce que dit cette ligne tant que rien n’est soulevé.
const placerSurLePlan = (langue) => uneFois((n) => numeroDans(n, face(n), { langue, marge: n === 1 || n === 4 ? 4 : n < 5 ? 9 : 15, max: n < 5 ? 52 : 62 }));
const PLACES_SUR_LE_PLAN = { fr: placerSurLePlan('fr'), en: placerSurLePlan('en') };
// phraseDe(n, combien) : la phrase d’une pièce, quand « phrase » ne suffit pas (la page en anglais nomme ses quartiers).
export const villeATOucher = ({ adresse, bars = () => 0, legende, phrase, invite, langue = 'fr', phraseDe = (n, combien) => `${phrase.replace('{arr}', nomDe(n, langue))}${combien ? ` · ${accorder(combien, 'bar')}` : ''}` }) => {
  const pieces = NUMEROS.map((n) => {
    const { haut, piece } = CARTON.arrondissements[n];
    const combien = bars(n);
    const place = PLACES_SUR_LE_PLAN[langue](n);
    const dit = phraseDe(n, combien);
    return `<a href="${adresse(n)}"${combien ? ' class="est-allume"' : ''} aria-label="${e(dit)}"><path class="trou" d="${piece}"/><use class="ombre" href="#h${n}"/><g class="leve"><g class="corps"><g class="tranche">${tranche(`h${n}`)}</g><g class="face"><path id="h${n}" d="${haut}"/></g></g>${numero(n, place, '', langue)}</g><text class="dit" x="${LARGEUR / 2}" y="${HAUTEUR - 6}" font-size="31">${e(dit)}</text></a>`;
  });
  return `<div class="ville${NUMEROS.some((n) => bars(n)) ? ' ville--allumee' : ''}" role="group" aria-label="${e(legende)}">
${photo({ attributs: ' fetchpriority="high"' })}
<svg class="ville__pieces" viewBox="0 0 ${LARGEUR} ${HAUTEUR}" focusable="false">
<text class="dit dit--invite" x="${LARGEUR / 2}" y="${HAUTEUR - 6}" font-size="31" aria-hidden="true">${e(invite)}</text>
${NUMEROS.some((n) => bars(n)) ? `<g class="lueurs" aria-hidden="true">${NUMEROS.filter((n) => bars(n)).map((n) => `<use href="#h${n}"/>`).join('')}</g>\n` : ''}${pieces.join('\n')}
</svg>
</div>`;
};

// Le numéro d’une pièce, écrit à sa place sur le plan (plan-de-carton.mjs, villeDuMatch : la ville d’une page de match).
export const numeroSurLePlan = (n, langue = 'fr') => numero(n, PLACES_SUR_LE_PLAN[langue](n), '', langue);

// ---------- Une pièce dans la main ----------

// Le plateau de tout près, la lampe basse, ses pièces nettes (1360 px, 8 Ko) : une seule image pour les vingt pages, posée à sa
// place et déplacée par le cadre (viewBox) de chaque page. Son cadre, en unités du plan.
const PLATEAU = { adresse: '/img/carton/plateau.webp', x: -300, y: -300, l: 1500, h: 1360 };
// La pièce soulevée se rapproche de l’œil, et sa tranche se voit : d’autant plus haute que son quartier est une colline. La main
// la tourne un peu, du côté où son numéro a le plus de place : TOURNE, en degrés, du 1er au 20e. Le 1er et le 4e, deux bandes
// étroites le long de la Seine, se redressent davantage.
const GROSSIE = 1.16;
const LEVEE = 34;
const COUCHES = 9;
const TOURNE = [-16, -2, -3, -14, 4, -8, -4, 4, 3, 4, 3, 5, 6, -7, -6, 5, 8, 2, 5, 6];
const epaisseur = (n) => 15 + CARTON.arrondissements[n].h * 0.4;
const chemin = (poly) => `M${poly.map((p) => p.map(un).join(' ')).join('L')}Z`;
const milieu = (poly) => { const b = boiteDe(poly); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]; };
const tourner = (poly, degres, k = 1, [dx, dy] = [0, 0]) => {
  const [cx, cy] = milieu(poly);
  const [c, s] = [Math.cos((degres * Math.PI) / 180) * k, Math.sin((degres * Math.PI) / 180) * k];
  return poly.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy]);
};
const deplacer = (poly, dy) => poly.map(([x, y]) => [x, y + dy]);
// Une page plus large que haute (téléphone et ordinateur) : la pièce entière au milieu, de quoi voir ses voisins autour.
const PAGE = 1.12;
// Le sous-bock du temps qui reste s’appuie sur la pièce, en bas à droite le plus souvent. POSE : son centre, du 1er au 20e, en parts de
// l’image (de gauche, du haut), là où il ne cache ni son numéro ni celui d’un voisin que la page nomme (numerosDesVoisins : un contrôle
// le prouve pour les vingt). Sa largeur et son rayon au téléphone (100 px sur une image de 232), en hauteurs d’image. Sur un téléphone
// court, il garde 88 px sur une image de 158 : un dixième plus gros, et c’est ce que les numéros évitent (gros).
const POSE = [
  [0.64, 0.7], [0.9, 0.58], [0.78, 0.76], [0.8, 0.6], [0.1, 0.6], [0.9, 0.62], [0.86, 0.58], [0.2, 0.58], [0.82, 0.46], [0.82, 0.72],
  [0.84, 0.6], [0.86, 0.64], [0.8, 0.64], [0.84, 0.76], [0.92, 0.56], [0.58, 0.74], [0.32, 0.62], [0.92, 0.48], [0.84, 0.66], [0.74, 0.72],
];
const APPUI = { largeur: 0.51, rayon: 0.228, gros: 1.1 };
// Le point d’un contour le plus proche d’un point : là où le sous-bock touche la pièce.
const plusProche = ([x, y], poly) => poly.map(([ax, ay], i) => {
  const [bx, by] = poly[(i + 1) % poly.length];
  const [dx, dy] = [bx - ax, by - ay];
  const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return [ax + k * dx, ay + k * dy];
}).reduce((m, p) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(m[0] - x, m[1] - y) ? p : m));
const appuyer = (n, poly, ep, vue) => {
  const [gauche, haut] = POSE[n - 1];
  const centre = [vue.x + gauche * vue.l, vue.y + haut * vue.h];
  return { coin: plusProche(centre, [poly, deplacer(poly, ep)].map((p) => plusProche(centre, p))), centre };
};
const tenueDe = uneFois((n) => {
  const poly = tourner(face(n), TOURNE[n - 1], GROSSIE, [0, -LEVEE]);
  const place = numeroDans(n, poly, { marge: n === 1 || n === 4 ? 6 : 9, max: 190 });
  const ep = epaisseur(n);
  const b = boiteDe(poly);
  const [l, h] = [b.x1 - b.x0, b.y1 - b.y0 + ep];
  const large = Math.max(l / 0.66, (h / 0.84) * PAGE);
  const vue = { x: (b.x0 + b.x1 - large) / 2, y: (b.y0 + b.y1 + ep - large / PAGE) / 2, l: large, h: large / PAGE };
  const appui = appuyer(n, poly, ep, vue);
  const rond = Array.from({ length: 24 }, (_, i) => [0, 1].map((k) => appui.coin[k] + APPUI.gros * (appui.centre[k] - appui.coin[k] + APPUI.rayon * vue.h * (k ? Math.sin : Math.cos)((i * Math.PI) / 12))));
  // Ce que la pièce, sa tranche, son ombre et le sous-bock cachent du plateau : un voisin écrit son numéro dans ce qui reste de lui à l’image.
  const cache = [poly, deplacer(poly, ep), deplacer(poly, ep + LEVEE * 0.8)];
  const dansLaVue = { x: vue.x + 6, y: vue.y + 6, l: vue.l - 12, h: vue.h - 12 };
  const autour = (caches) => voisinsDe(n).map((m) => ({ m, place: numeroDans(m, face(m), { marge: 5, max: large * 0.115, vue: dansLaVue, cache: caches }) }))
    .map((v) => ({ ...v, lisible: v.place.corps >= large * 0.05 }));
  return { poly, place, ep, boite: b, vue, voisins: autour([...cache, rond]), sansLui: () => autour(cache), appui };
});
// Les voisins dont le numéro se lit autour de la pièce : avec le sous-bock posé dessus, et sans lui.
export const numerosDesVoisins = (n) => {
  const { voisins, sansLui } = tenueDe(n);
  return [voisins, sansLui()].map((liste) => liste.filter((v) => v.lisible).map((v) => v.m));
};
// Ce que redit arrondissement.css, pièce par pièce : où le sous-bock touche la pièce, à partir du milieu de l’image et en hauteurs
// d’image ; puis l’écart entre ce point et le centre du sous-bock, en largeurs de sous-bock (sur un grand écran, il est plus petit, et reste contre elle).
export const appuiDe = (n) => {
  const { appui: { coin: [x, y], centre: [cx, cy] }, vue } = tenueDe(n);
  return [(x - vue.x - vue.l / 2) / vue.h, (y - vue.y - vue.h / 2) / vue.h, (cx - x) / vue.h / APPUI.largeur, (cy - y) / vue.h / APPUI.largeur].map((v) => Number(v.toFixed(2)) + 0);
};

// La page d’un arrondissement : sa pièce soulevée du plateau, son numéro découpé dedans ; autour, dans l’ombre, ses voisins,
// chacun un lien vers sa page. Le dessin est décoratif pour un lecteur d’écran : la page dit et relie la même chose en mots.
// appuye : le sous-bock posé contre la pièce (appuiDe).
export const pieceEnMain = (n, { adresse, bars = () => 0, appuye = '' }) => {
  const { poly, place, ep, boite, vue, voisins: autour } = tenueDe(n);
  const creux = un(place.corps * 0.075);
  // Un numéro découpé dans le carton : ses parois descendent de dy ; celles du petit « e », d’autant moins qu’il est petit, sinon elles le bouchent.
  const nombre = (classe, dy) => numero(n, { ...place, y: un(place.y + dy), enfonce: dy }, classe);
  const voisins = autour.map(({ m, place: p, lisible }) => `<a href="${adresse(m)}" tabindex="-1"${bars(m) ? ' class="est-allume"' : ''}><path id="v${m}" d="${CARTON.arrondissements[m].haut}"/>${lisible ? numero(m, p) : ''}</a>`);
  const allumes = autour.filter(({ m }) => bars(m));
  return `<div class="tenue n${n}${bars(n) ? ' tenue--allumee' : ''}">
<svg viewBox="${[vue.x, vue.y, vue.l, vue.h].map(un).join(' ')}" aria-hidden="true" focusable="false">
<defs><clipPath id="creux">${numero(n, place)}</clipPath><path id="face" d="${chemin(poly)}"/><pattern id="fibres" width="86" height="86" patternUnits="userSpaceOnUse"><image href="/img/carton/fibres.svg" width="86" height="86"/></pattern><linearGradient id="lampe" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" class="l1"/><stop offset="1" class="l2"/></linearGradient><radialGradient id="nuit" gradientUnits="userSpaceOnUse" cx="${un(vue.x + vue.l * 0.48)}" cy="${un(vue.y + vue.h * 0.46)}" r="${un(vue.l * 0.74)}"><stop offset=".34" class="s1"/><stop offset=".66" class="s2"/><stop offset="1" class="s3"/></radialGradient></defs>
<image href="${PLATEAU.adresse}" x="${PLATEAU.x}" y="${PLATEAU.y}" width="${PLATEAU.l}" height="${PLATEAU.h}" preserveAspectRatio="none"/>${allumes.length ? `<g class="lueurs">${allumes.map(({ m }) => `<use href="#v${m}"/>`).join('')}</g>` : ''}<rect class="nuit" x="${PLATEAU.x}" y="${PLATEAU.y}" width="${PLATEAU.l}" height="${PLATEAU.h}"/>
<g class="voisins">
${voisins.join('\n')}
</g>
${bars(n) ? `<path class="halo" d="${CARTON.arrondissements[n].piece}"/>\n` : ''}<path class="place" d="${CARTON.arrondissements[n].piece}"/>
<use class="portee" href="#face" x="12" y="${un(LEVEE + ep + 6)}"/>
<g class="en-main">
<g class="tranche">${Array.from({ length: COUCHES }, (_, i) => `<use href="#face" y="${un(((COUCHES - i) * ep) / COUCHES)}"/>`).join('')}</g>
<use class="dessus" href="#face"/><use class="fibres" href="#face"/>
${nombre('rebord', 1.3)}
<g clip-path="url(#creux)"><rect class="paroi" x="${un(boite.x0)}" y="${un(boite.y0)}" width="${un(boite.x1 - boite.x0)}" height="${un(boite.y1 - boite.y0)}"/>${nombre('strate', creux * 0.45)}${nombre('fond', creux)}</g>
</g>
</svg>${appuye && `\n${appuye}`}
</div>`;
};

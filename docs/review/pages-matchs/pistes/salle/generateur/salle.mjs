// La salle dessinée des pages générées : la maquette de l’accueil (generateur/outils/salle.mjs), en axonométrie, posée
// sur le papier (murs sombres et chauds, plancher de bois, appliques au blanc chaud, un socle et une ombre douce), plus
// petite, plus légère (une dizaine de Ko au plus), et aux couleurs du jour :
// - la page d’un match : les gens portent les couleurs des deux clubs du match (le maillot et son motif, l’écharpe : des
//   couleurs, jamais un écusson), l’écran du fond montre ce match (les deux disques et l’heure), et une place t’attend ;
// - « Ce soir » : un écran par match du soir (jusqu’à quatre), chacun avec ses deux disques et son heure, et devant
//   chaque écran les couleurs de son match ;
// - la page d’un bar : autant d’écrans qu’il en déclare (jusqu’à quatre), le son et la terrasse s’il les annonce, et
//   ses écrans qui montrent son prochain match ;
// - l’agenda : le mur des écharpes, une par club.
// Les couleurs d’un club sont celles de son insigne (insigne.mjs, dessinDe) ; un club que l’appli ne connaît pas porte
// l’encre et le papier de son insigne neutre : jamais une couleur devinée. Rien d’un verre, d’une bouteille ni d’une
// boisson : le comptoir est un plan de bois, des gens y sont debout. L’ambre n’est qu’à « ta place ». Le dessin est
// décoratif (aria-hidden) : ce qu’il montre est écrit en mots à côté, et sa légende dit que c’est un dessin. Aucun style
// en ligne : les couleurs propres à la page sont des attributs SVG, les autres viennent de regarder.css (.sl-…).
// Le même dessin à chaque passage pour les mêmes données : le hasard (qui s’assoit où) vient d’une graine tirée du match.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { dessinDe } from './insigne.mjs';
import { echapper as e } from './texte.mjs';

export const TEXTES_DE_LA_SALLE = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'salle.json'), 'utf8'));

// La projection de l’accueil : une unité au sol (A, B), une unité de hauteur (C).
const A = 15.5;
const B = 8.9;
const C = 17;
const f = (n) => Number(n.toFixed(1));
const pt = ([x, y]) => `${f(x)} ${f(y)}`;
const poly = (pts, attrs) => `<path d="M${pts.map(pt).join('L')}Z" ${attrs}/>`;
const contour = (pts) => `M${pts.map(pt).join('L')}Z`;

export const hachage = (texte) => {
  let h = 2166136261;
  for (const c of String(texte)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return h;
};
const hasard = (graine) => {
  let x = graine % 233280;
  return () => ((x = (x * 9301 + 49297) % 233280) / 233280);
};

// ---------- Les couleurs d’un club ----------

// La tenue d’un club : son maillot (c1), sa seconde couleur (c2 : l’écharpe et le motif), la troisième s’il en a une,
// et le motif du maillot de son insigne. Une sélection : les bandes de son drapeau. Un club que l’appli ne connaît pas :
// l’encre et le papier de son insigne neutre.
export const tenueDe = (club) => {
  const d = dessinDe(club);
  if (d.bandes) {
    const bandes = d.bandes.bands;
    return { c1: bandes[0], c2: bandes.at(-1), c3: null, motif: 'solid' };
  }
  const { colours = {}, pattern = 'solid' } = d.fiche;
  return { c1: colours.primary ?? '#1B1D27', c2: colours.secondary ?? '#E9DFC8', c3: colours.tertiary ?? null, motif: pattern };
};
// Les gens d’une salle sans match : l’encre et le papier.
export const TENUE_NEUTRE = { c1: '#1B1D27', c2: '#E9DFC8', c3: null, motif: 'solid' };

// La lumière qu’un écran jette d’un club : sa couleur la plus vive (ni presque blanche, ni presque noire) ; à défaut,
// la lumière froide d’un écran.
const lueurDe = (t) => [t.c1, t.c2, t.c3].filter((c) => /^#[0-9a-f]{6}$/i.test(c ?? '')).map((c) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const clarte = (max + min) / 2;
  return { c, clarte, vivacite: max === min ? 0 : (max - min) / (1 - Math.abs(max + min - 1)) };
}).filter((x) => x.vivacite > 0.35 && x.clarte > 0.18 && x.clarte < 0.85).sort((x, y) => y.vivacite - x.vivacite)[0]?.c ?? '#CFE0F5';

// ---------- Les gens ----------

// Un corps dessiné sur 12 × 17 (assis : le maillot, son motif, l’écharpe, la tête), posé dans la salle à 11/12 : les
// tracés sont réduits une fois pour toutes, chaque personne n’est qu’un <use> et sa position.
const K = 11 / 12;
const reduire = (d) => d.replace(/-?\d*\.?\d+/g, (n) => String(f(Number(n) * K)));
const CORPS = reduire('M.8 17C.8 11.2 3 8.6 6 8.6s5.2 2.6 5.2 8.4z');
const ECHARPE = reduire('M3 9.1C4 10.7 8 10.7 9 9.1l.7 1.3C8.4 12.1 3.6 12.1 2.3 10.4z');
const MOTIFS = {
  stripes: 'M2.2 8h1.5v9H2.2zM5.25 8h1.5v9h-1.5zM8.3 8h1.5v9H8.3z',
  pinstripes: 'M2.7 8h.6v9h-.6zM4.7 8h.6v9h-.6zM6.7 8h.6v9h-.6zM8.7 8h.6v9h-.6z',
  hoops: 'M0 11.3h12v1.6H0zM0 14.5h12v1.6H0z',
  band: 'M4.9 8h2.2v9H4.9z',
  sleeves: 'M0 8h2.9v9H0zM9.1 8H12v9H9.1z',
  halves: 'M6 8h6v9H6z',
  diagonal: 'M0 17L12 9.4V17z',
  bar: 'M0 11.6h12v2.3H0z',
};
const BORDURE_DE_LA_BANDE = reduire('M4.4 8h.5v9h-.5zM7.1 8h.5v9h-.5z');
const TETE = `<circle class="sl-tete" cx="${f(6 * K)}" cy="${f(4.3 * K)}" r="${f(3.3 * K)}"/>`;

// Les définitions d’un camp (k) : le corps (I + k), et le supporter qui tend son écharpe à bout de bras (I + 'e' + k).
const leCamp = (I, t, k, avecLeSupporter) => {
  const motif = MOTIFS[t.motif] ? reduire(MOTIFS[t.motif]) : '';
  const echarpe = t.c2.toUpperCase() === t.c1.toUpperCase() ? '#E9DFC8' : t.c2;
  // Le corps, l’écharpe et la tête sont communs (lesCommuns) : un camp n’y met que ses couleurs.
  const corps = `<use href="#${I}C" fill="${t.c1}"/>${motif ? `<path d="${motif}" fill="${t.c2}" clip-path="url(#${I}k)"/>` : ''}`
    + `${t.motif === 'band' && t.c3 ? `<path d="${BORDURE_DE_LA_BANDE}" fill="${t.c3}" clip-path="url(#${I}k)"/>` : ''}<use href="#${I}E" fill="${echarpe}"/><use href="#${I}T"/>`;
  const tendue = avecLeSupporter
    ? `<g id="${I}e${k}"><path class="sl-bras" d="${reduire('M3 10.3L1-3M9 10.3L11-3')}" stroke="${t.c1}"/><path d="${reduire('M-3.4-5.4h18.8v2.7H-3.4z')}" fill="${t.c1}"/>`
      + `<path d="${reduire('M-1.1-5.4h2.3v2.7h-2.3zM3.5-5.4h2.3v2.7H3.5zM8.1-5.4h2.3v2.7H8.1zM12.7-5.4h2.3v2.7h-2.3z')}" fill="${echarpe}"/><use href="#${I}${k}"/></g>`
    : '';
  return `<g id="${I}${k}">${corps}</g>${tendue}`;
};

const lesCommuns = (I) => `<path id="${I}j" class="sl-jambes" d="${reduire('M2.4 0h3v10h-3zM6.6 0h3v10h-3z')}"/>`
  + `<ellipse id="${I}s" class="sl-chaise" rx="4.6" ry="2.8"/>`
  + `<path id="${I}C" class="sl-corps" d="${CORPS}"/><path id="${I}E" d="${ECHARPE}"/>${TETE.replace('<circle', `<circle id="${I}T"`)}<clipPath id="${I}k"><path d="${CORPS}"/></clipPath>`
  + `<radialGradient id="${I}c"><stop offset="0" stop-color="#FFF4DC" stop-opacity=".95"/><stop offset=".45" stop-color="#FFF1D2" stop-opacity=".4"/><stop offset="1" stop-color="#FFF1D2" stop-opacity="0"/></radialGradient>`
  + `<radialGradient id="${I}o"><stop offset="0" stop-color="#0A0B10" stop-opacity=".3"/><stop offset=".6" stop-color="#0A0B10" stop-opacity=".1"/><stop offset="1" stop-color="#0A0B10" stop-opacity="0"/></radialGradient>`;

// L’heure sur l’écran du fond, en chiffres d’afficheur (sept segments) : un dessin, pas un texte (rien à lire pour un
// lecteur d’écran ni pour un robot ; l’heure est écrite en mots à côté du dessin). x centré sur 0, y le haut des chiffres.
const SEGMENTS = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const chiffresDeLEcran = (heure, haut) => {
  const [w, h, t] = [2, 3.4, 0.5];
  const morceaux = { a: [0, 0, w, t], b: [w - t, 0, t, h / 2], c: [w - t, h / 2, t, h / 2], d: [0, h - t, w, t], e: [0, h / 2, t, h / 2], f: [0, 0, t, h / 2], g: [0, (h - t) / 2, w, t] };
  const pas = w + 0.6;
  const largeur = [...heure].reduce((l, c) => l + (c === ':' ? 1.2 : pas), -0.6);
  let x = -largeur / 2;
  let d = '';
  for (const c of heure) {
    if (c === ':') {
      d += `M${f(x + 0.2)} ${f(haut + 0.8)}h.5v.5h-.5zM${f(x + 0.2)} ${f(haut + 2.1)}h.5v.5h-.5z`;
      x += 1.2;
      continue;
    }
    for (const s of SEGMENTS[c] ?? '') {
      const [sx, sy, sw, sh] = morceaux[s];
      d += `M${f(x + sx)} ${f(haut + sy)}h${f(sw)}v${f(sh)}h${f(-sw)}z`;
    }
    x += pas;
  }
  return d;
};

// ---------- La salle ----------

// config :
// - U, V, H : la salle (au sol : U le long du mur du fond, V le long du mur du comptoir) et sa hauteur ;
// - tables : leurs centres [u, v], quatre chaises chacune ; debout : les places debout devant le comptoir [u, v] ;
// - ecrans : [{ mur: 'd' (le mur du fond) ou 'g' (au-dessus du comptoir), centre, largeur, a, b (les tenues des deux
//   clubs), heure (ou rien) }] ; un écran sans club est éteint ;
// - camps : les tenues des gens ; campDe(place, tirer) : l’indice de la tenue d’une place ;
// - toi : la chaise qui t’attend [u, v] (une chaise de table), ou rien ; libelle : son étiquette ;
// - son, terrasse : ce que le bar dit de lui ; graine : le hasard ; remplissage : la part des chaises prises ;
//   supporters : combien tendent leur écharpe (un par camp, au comptoir) ; I : le préfixe des identifiants.
export const dessinerLaSalle = (config) => {
  const {
    U, V, H, tables = [], debout = [], ecrans = [], camps = [TENUE_NEUTRE], toi = null, son = false, terrasse = false,
    graine = 1, remplissage = 0.82, supporters = 2, libelle = TEXTES_DE_LA_SALLE.taPlace, I = 'sl', campDe = () => 0, echarpes = [],
    echarpesAuComptoir = false, vide = false,
  } = config;
  const tirer = hasard(graine);
  const marge = 7;
  const enPlus = terrasse ? 2.4 : 0;
  const OX = V * A + marge;
  const OY = H * C + 9;
  const p = (u, v, z = 0) => [OX + (u - v) * A, OY + (u + v) * B - z * C];
  const largeurVue = (U + enPlus + V) * A + 2 * marge;
  const hauteurVue = OY + (U + enPlus + V) * B + 9;

  // Le socle et l’ombre : la salle posée sur le papier comme une maquette.
  const EP = 0.3;
  const [ox, oy] = p((U + enPlus) * 0.55, V * 0.6);
  const murD = [p(0, 0), p(U, 0), p(U, 0, H), p(0, 0, H)];
  const murG = [p(0, 0), p(0, V), p(0, V, H), p(0, 0, H)];
  const sol = [p(0, 0), p(U, 0), p(U, V), p(0, V)];
  const fin = U + enPlus;
  let dessin = `<ellipse cx="${f(ox)}" cy="${f(oy + 6)}" rx="${f((fin + V) * 8.6)}" ry="${f((fin + V) * 3.5)}" fill="url(#${I}o)"/>`
    + poly([p(fin, 0), p(fin, V), p(fin, V, -EP), p(fin, 0, -EP)], 'class="sl-socle-d"')
    + poly([p(0, V), p(fin, V), p(fin, V, -EP), p(0, V, -EP)], 'class="sl-socle-g"');
  // La terrasse : le trottoir devant la porte, au bout du mur du fond.
  if (terrasse) {
    dessin += poly([p(U, 0), p(fin, 0), p(fin, V), p(U, V)], 'class="sl-trottoir"')
      + poly([p(U, 0), p(fin, 0), p(fin, 0, H), p(U, 0, H)], 'class="sl-facade"')
      + poly([p(U, 0), p(fin, 0), p(fin, 0, 0.3), p(U, 0, 0.3)], 'class="sl-plinthe"');
  }
  dessin += poly(murD, 'class="sl-mur-d"') + poly(murG, 'class="sl-mur-g"') + poly(sol, 'class="sl-sol"')
    + `<path class="sl-lames" d="${Array.from({ length: Math.floor(V / 0.7) }, (_, k) => `M${pt(p(0, (k + 1) * 0.7))}L${pt(p(U, (k + 1) * 0.7))}`).join('')}"/>`
    + poly([p(0, 0), p(U, 0), p(U, 0, 0.16), p(0, 0, 0.16)], 'class="sl-plinthe"');

  // La lumière : des appliques au blanc chaud, leur lueur qui reste sur les murs, des flaques de lumière au sol.
  // Pas d’applique sur un écran : celles du mur du comptoir s’effacent quand il porte des écrans.
  const ecransAGauche = ecrans.some((ec) => ec.mur === 'g');
  const lieux = (echarpes.length && !echarpesAuComptoir ? [[0.35, 0], [U - 0.35, 0], [0, V - 0.35]] : [[U * 0.14, 0], [U * 0.9, 0], ...(ecransAGauche ? [] : [[0, V * 0.2], [0, V * 0.84]])])
    .map(([u, v]) => p(u, v, H * 0.74));
  dessin += `<clipPath id="${I}m"><path d="${contour(murD)}"/><path d="${contour(murG)}"/></clipPath><clipPath id="${I}l"><path d="${contour(sol)}"/></clipPath>`
    + `<g clip-path="url(#${I}l)" class="sl-flaques">${[[U * 0.25, V * 0.5], [U * 0.72, V * 0.42], [U * 0.5, V * 0.95]].map(([u, v]) => {
      const [x, y] = p(u, v);
      return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="44" ry="22" fill="url(#${I}c)"/>`;
    }).join('')}</g>`
    + `<g clip-path="url(#${I}m)"><g class="sl-lueurs">${lieux.map(([x, y]) => `<ellipse cx="${f(x)}" cy="${f(y + 4)}" rx="38" ry="30" fill="url(#${I}c)"/>`).join('')}</g>`;
  // La lumière de chaque écran allumé sur son mur : la couleur vive de chaque club, de son côté.
  const allumes = ecrans.map((ec, i) => ({ ...ec, i })).filter((ec) => ec.a && ec.b);
  const z0 = H * 0.42;
  const z1 = H * 0.86;
  const auMur = (ec, x, z) => (ec.mur === 'd' ? p(ec.centre + x, 0, z) : p(0, ec.centre - x, z));
  const lueursDesClubs = allumes.length === 1;
  dessin += allumes.map((ec) => [[-0.5, 'a'], [0.5, 'b']].map(([x, cote]) => {
    const [hx, hy] = auMur(ec, x * ec.largeur * 0.6, (z0 + z1) / 2);
    return `<ellipse cx="${f(hx)}" cy="${f(hy)}" rx="${f(ec.largeur * 9)}" ry="${f(H * 7)}" fill="url(#${I}h${lueursDesClubs ? cote : ''})"/>`;
  }).join('')).join('') + '</g>';
  dessin += lieux.map(([x, y]) => `<rect class="sl-lampe" x="${f(x - 2)}" y="${f(y - 3)}" width="4" height="6" rx="1.6"/>`).join('');
  dessin += poly([p(U - 1.5, 0), p(U - 0.5, 0), p(U - 0.5, 0, 2.05), p(U - 1.5, 0, 2.05)], 'class="sl-porte"');

  // Les écrans : chacun montre son match, dessiné dans le plan de son mur (le repère du mur : x le long du mur, en
  // dixièmes d’unité, y vers le bas) : les deux disques, chacun à ses deux couleurs, et l’heure entre eux.
  const repere = (ec) => {
    const [x, y] = auMur(ec, 0, (z0 + z1) / 2);
    return `matrix(${f(A / 10)} ${f((ec.mur === 'd' ? B : -B) / 10)} 0 ${f(C / 10)} ${f(x)} ${f(y)})`;
  };
  const disque = (t, cx, r) => `<circle class="sl-disque" cx="${cx}" cy="-2.3" r="${r}" fill="${t.c1}"/><path d="M${cx} ${f(-2.05 - r)}a${f(r - 0.25)} ${f(r - 0.25)} 0 0 1 0 ${f(2 * r - 0.5)}z" fill="${t.c2}"/>`;
  dessin += ecrans.map((ec) => {
    const coins = [auMur(ec, -ec.largeur / 2, z0), auMur(ec, ec.largeur / 2, z0), auMur(ec, ec.largeur / 2, z1), auMur(ec, -ec.largeur / 2, z1)];
    const cadre = poly(coins, `class="sl-ecran${ec.a && ec.b ? '' : ' sl-ecran--eteint'}"`);
    if (!(ec.a && ec.b)) return cadre;
    const l = ec.largeur * 10;
    const r = f(Math.min(3.1, l * 0.11));
    return `${cadre}<g transform="${repere(ec)}">${disque(ec.a, f(-l * 0.27), r)}${disque(ec.b, f(l * 0.27), r)}`
      + `${ec.heure ? `<path class="sl-heure" d="${chiffresDeLEcran(ec.heure, 1.6)}"/>` : ''}<path class="sl-vs" d="M-1.5-2.3h3"/></g>`;
  }).join('');
  // Le son : deux enceintes de part et d’autre du premier écran.
  if (son && ecrans.length) {
    const ec = ecrans[0];
    dessin += [-1, 1].map((cote) => {
      const x = cote * (ec.largeur / 2 + 0.42);
      const coins = [auMur(ec, x - 0.19, z0 + 0.12), auMur(ec, x + 0.19, z0 + 0.12), auMur(ec, x + 0.19, z1 - 0.04), auMur(ec, x - 0.19, z1 - 0.04)];
      const [mx, my] = auMur(ec, x, z0 + 0.42);
      return `${poly(coins, 'class="sl-enceinte"')}<ellipse class="sl-membrane" cx="${f(mx)}" cy="${f(my)}" rx="2" ry="2.3"/>`;
    }).join('');
  }
  // La lumière des écrans au sol, devant eux.
  if (allumes.length) {
    dessin += `<linearGradient id="${I}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E4EDFA" stop-opacity=".55"/><stop offset="1" stop-color="#E4EDFA" stop-opacity="0"/></linearGradient>`
      + `<g clip-path="url(#${I}l)" class="sl-coulee">${allumes.map((ec) => {
        const d = ec.largeur / 2;
        const pts = ec.mur === 'd'
          ? [p(ec.centre - d, 0), p(ec.centre + d, 0), p(ec.centre + d + 0.8, V * 0.6), p(ec.centre - d - 0.8, V * 0.6)]
          : [p(0, ec.centre + d), p(0, ec.centre - d), p(U * 0.4, ec.centre - d - 0.8), p(U * 0.4, ec.centre + d + 0.8)];
        return poly(pts, `fill="url(#${I}f)"`);
      }).join('')}</g>`;
  }

  // Les écharpes, tendues au mur (le fond, puis au-dessus du comptoir), en rangs : chacune dans le plan de son mur (en
  // dixièmes d’unité), ses blocs de couleurs, sa troisième couleur en filet, ses franges, un rien de travers.
  if (echarpes.length) {
    const auFond = echarpesAuComptoir ? 0 : Math.ceil(echarpes.length * (U / (U + V)));
    const murs = [{ mur: 'd', liste: echarpes.slice(0, auFond), long: U }, { mur: 'g', liste: echarpes.slice(auFond), long: V }];
    let n = 0;
    for (const { mur, liste, long } of murs) {
      const rangs = Math.max(1, Math.min(3, Math.ceil(liste.length / Math.max(1, Math.floor((long - 0.9) / 2.2)))));
      const parRang = Math.ceil(liste.length / rangs);
      const pas = (long - 1.1) / Math.max(1, parRang);
      const longueur = Math.min(21, pas * 10 * 0.88);
      dessin += liste.map((t, i) => {
        const rang = Math.floor(i / parRang);
        const k = i % parRang;
        const decale = rang % 2 && rangs > 1 ? pas * 0.3 : 0;
        const le = 0.55 + k * pas + pas / 2 + decale;
        const z = H * (0.86 - rang * 0.19);
        const [x, y] = mur === 'd' ? p(le, 0, z) : p(0, long - le, z);
        const pente = ((n += 1) * 37) % 7 - 3;
        const l = longueur / 6;
        const debut = f(-longueur / 2);
        return `<g transform="matrix(${f(A / 10)} ${f((mur === 'd' ? B : -B) / 10)} 0 ${f(C / 10)} ${f(x)} ${f(y)}) rotate(${pente})"><path class="sl-echarpe" d="M${debut} -2.1h${f(longueur)}v4.2h${f(-longueur)}z" fill="${t.c1}"/>`
          + `<path d="${[1, 3, 5].map((b) => `M${f(-longueur / 2 + b * l)} -2.1h${f(l)}v4.2h${f(-l)}z`).join('')}" fill="${t.c2.toUpperCase() === t.c1.toUpperCase() ? '#E9DFC8' : t.c2}"/>`
          + `${t.c3 ? `<path d="M${debut} -.4h${f(longueur)}v.8h${f(-longueur)}z" fill="${t.c3}"/>` : ''}<path class="sl-frange" d="M${debut} -1.5h-1.3M${debut} 0h-1.3M${debut} 1.5h-1.3M${f(longueur / 2)} -1.5h1.3M${f(longueur / 2)} 0h1.3M${f(longueur / 2)} 1.5h1.3"/></g>`;
      }).join('');
    }
  }

  // Le comptoir, le long du mur de gauche : un plan de bois, rien dessus.
  if (debout.length) {
    const v0 = 0.7;
    const v1 = V - 0.8;
    dessin += poly([p(0.22, v0, 1.02), p(0.9, v0, 1.02), p(0.9, v1, 1.02), p(0.22, v1, 1.02)], 'class="sl-comptoir-dessus"')
      + poly([p(0.9, v0, 0), p(0.9, v1, 0), p(0.9, v1, 1.02), p(0.9, v0, 1.02)], 'class="sl-comptoir-face"')
      + poly([p(0.22, v1, 0), p(0.9, v1, 0), p(0.9, v1, 1.02), p(0.22, v1, 1.02)], 'class="sl-comptoir-bout"');
  }

  // Les places : quatre chaises par table (dehors aussi), puis le comptoir. Chacun a son camp et la teinte de sa tête.
  const toutesLesTables = [...tables, ...(terrasse ? [[U + 1.25, 1.5], [U + 1.25, V - 1.6]] : [])];
  const places = [];
  for (const [u, v] of toutesLesTables) {
    for (const [du, dv] of [[-0.5, -0.5], [-0.5, 0.5], [0.5, -0.5], [0.5, 0.5]]) places.push({ u: u + du, v: v + dv, table: [u, v] });
  }
  for (const [u, v] of debout) places.push({ u, v, debout: true });
  const leTiens = toi ? places.findIndex((q) => q.table && Math.abs(q.u - toi[0]) < 0.01 && Math.abs(q.v - toi[1]) < 0.01) : -1;
  for (const [i, q] of places.entries()) {
    q.present = !vide && (q.debout || tirer() < remplissage);
    q.camp = campDe(q, tirer);
    q.teinte = 1 + Math.floor(tirer() * 4);
    if (i === leTiens) { q.present = false; q.toi = true; }
  }
  // Les supporters, au comptoir : le premier debout de chacun des premiers camps tend son écharpe.
  const leurCamp = new Set();
  for (const q of places.filter((x) => x.debout)) {
    if (leurCamp.size >= supporters || leurCamp.has(q.camp) || q.camp > 1) continue;
    q.supporter = true;
    leurCamp.add(q.camp);
  }
  const table = ([u, v]) => {
    const [x, y] = p(u, v, 0.78);
    return `<ellipse class="sl-table" cx="${f(x)}" cy="${f(y)}" rx="9.6" ry="5.5"/><path class="sl-pied" d="M${f(x)} ${f(y)}v13.3"/>`;
  };
  const place = (q) => {
    if (q.toi) return '';
    const [x, y] = p(q.u, q.v, q.debout ? 0 : 0.5);
    const gens = (dy, ref) => `<use href="#${I}${ref}" x="${f(x - 5.5)}" y="${f(y - dy)}" class="t${q.teinte}"/>`;
    if (!q.debout) return `<use href="#${I}s" x="${f(x)}" y="${f(y)}"/>${q.present ? gens(14.4, q.camp) : ''}`;
    if (!q.present) return '';
    return `<use href="#${I}j" x="${f(x - 5.5)}" y="${f(y - 9.2)}"/>${gens(24.2, q.supporter ? `e${q.camp}` : q.camp)}`;
  };
  // De l’arrière vers l’avant : tables et places triées par profondeur (u + v).
  dessin += [
    ...toutesLesTables.map((t) => ({ prof: t[0] + t[1], svg: table(t) })),
    ...places.map((q) => ({ prof: q.u + q.v + (q.table ? (q.u + q.v < q.table[0] + q.table[1] ? -0.4 : 0.4) : 0.2), svg: place(q) })),
  ].sort((a, b) => a.prof - b.prof).map((o) => o.svg).join('');

  // Le store de la terrasse, rayé, au-dessus du trottoir.
  if (terrasse) {
    const u0 = U + 0.1;
    const pas = (fin - 0.1 - u0) / 6;
    dessin += poly([p(u0, 0, 2.3), p(fin - 0.1, 0, 2.3), p(fin - 0.1, 1.1, 1.8), p(u0, 1.1, 1.8)], 'class="sl-store"')
      + `<path class="sl-store-raie" d="${[0, 2, 4].map((k) => contour([p(u0 + k * pas, 0, 2.3), p(u0 + (k + 1) * pas, 0, 2.3), p(u0 + (k + 1) * pas, 1.1, 1.8), p(u0 + k * pas, 1.1, 1.8)])).join('')}"/>`;
  }

  // Ta place : une chaise de plus, la seule à l’ambre, en pointillé, et son étiquette de papier.
  if (leTiens >= 0) {
    const q = places[leTiens];
    const [tx, ty] = p(q.u, q.v, 0.5);
    const largeur = f(libelle.length * 4.4 + 10);
    const [lx, ly] = [tx + 8, ty - 22];
    dessin += `<g class="sl-toi"><ellipse class="sl-toi-anneau" cx="${f(tx)}" cy="${f(ty)}" rx="9.4" ry="5.7"/><ellipse class="sl-toi-chaise" cx="${f(tx)}" cy="${f(ty)}" rx="5.4" ry="3.3"/>`
      + `<path class="sl-toi-trait" d="M${f(tx + 2)} ${f(ty - 4.5)}L${f(lx + 3)} ${f(ly + 5)}"/><rect class="sl-toi-etiquette" x="${f(lx - 4)}" y="${f(ly - 7)}" width="${largeur}" height="12.5" rx="6.2"/>`
      + `<text class="sl-toi-texte" x="${f(lx - 4 + largeur / 2)}" y="${f(ly + 2)}" text-anchor="middle">${e(libelle)}</text></g>`;
  }

  const halo = (id, couleur) => `<radialGradient id="${I}h${id}"><stop offset="0" stop-color="${couleur}" stop-opacity=".34"/><stop offset="1" stop-color="${couleur}" stop-opacity="0"/></radialGradient>`;
  const degrades = !allumes.length ? '' : lueursDesClubs ? halo('a', lueurDe(allumes[0].a)) + halo('b', lueurDe(allumes[0].b)) : halo('', '#CFE0F5');
  const defs = `<defs>${lesCommuns(I)}${camps.map((t, k) => leCamp(I, t, k, k < supporters && debout.length > 0)).join('')}${degrades}</defs>`;
  return `<svg class="salle__dessin${vide ? ' salle__dessin--vide' : ''}" viewBox="0 0 ${f(largeurVue)} ${f(hauteurVue)}" width="${Math.round(largeurVue)}" height="${Math.round(hauteurVue)}" aria-hidden="true" focusable="false">${defs}${dessin}</svg>`;
};

// ---------- Les salles des pages ----------

// La salle d’un match : vingt-quatre places autour de cinq tables et au comptoir, l’écran du fond qui montre ce match,
// et ta place devant lui. À gauche les gens du club qui reçoit, à droite ceux du club qui se déplace, un voisin sur
// cinq de l’autre camp ; au comptoir, les deux camps côte à côte, et un supporter de chaque camp tend son écharpe.
// Le dessin dit vrai : sans vrai bar qui le diffuse, la salle est vide (chaises vides, lumières basses, écran éteint, sans
// « ta place » ni gens) ; pleine seulement quand de vrais bars le diffusent (plein).
export const salleDuMatch = (match, { heure = null, plein = false, I = 'sl' } = {}) => {
  if (!plein) return salleVide(I, hachage(match.slug));
  const a = tenueDe(match.domicile);
  const b = tenueDe(match.exterieur);
  const U = 8.6;
  let rang = 0;
  return dessinerLaSalle({
    U, V: 5.4, H: 2.8, I,
    tables: [[3.2, 1.9], [5.7, 1.9], [3.4, 4.1], [5.9, 4.1], [7.7, 3.0]],
    debout: [[1.45, 1.2], [1.45, 2.15], [1.45, 3.1], [1.45, 4.05]],
    ecrans: [{ mur: 'd', centre: 4.6, largeur: 3.4, a, b, heure }],
    camps: [a, b],
    campDe: (q, tirer) => {
      if (q.debout) return (rang += 1) % 2 ? 0 : 1;
      const cote = q.u < U * 0.5 ? 0 : 1;
      return tirer() < 0.2 ? 1 - cote : cote;
    },
    toi: [6.2, 1.4],
    echarpes: [a, b],
    echarpesAuComptoir: true,
    graine: hachage(match.slug),
  });
};

// Les écrans d’une salle : un, deux ou trois et quatre (les deux derniers au-dessus du comptoir), à leur place.
const placerLesEcrans = (n, U, V) => [
  [],
  [{ mur: 'd', centre: U * 0.52, largeur: 3.4 }],
  [{ mur: 'd', centre: U * 0.31, largeur: 2.6 }, { mur: 'd', centre: U * 0.67, largeur: 2.6 }],
  [{ mur: 'd', centre: U * 0.31, largeur: 2.6 }, { mur: 'd', centre: U * 0.67, largeur: 2.6 }, { mur: 'g', centre: V * 0.48, largeur: 2.4 }],
  [{ mur: 'd', centre: U * 0.31, largeur: 2.6 }, { mur: 'd', centre: U * 0.67, largeur: 2.6 }, { mur: 'g', centre: V * 0.7, largeur: 2 }, { mur: 'g', centre: V * 0.3, largeur: 2 }],
][n];
// L’écran le plus proche d’une place, et de quel côté de lui elle est.
const ecranLePlusProche = (q, ecrans) => ecrans.map((ec, i) => {
  const [eu, ev] = ec.mur === 'd' ? [ec.centre, 0] : [0, ec.centre];
  return { i, d: (q.u - eu) ** 2 + (q.v - ev) ** 2 * 0.7, gauche: ec.mur === 'd' ? q.u < ec.centre : q.v > ec.centre };
}).sort((x, y) => x.d - y.d)[0];

// La salle du soir (« Ce soir ») : un écran par match de ce soir (jusqu’à quatre), chacun avec ses deux disques et son
// heure ; devant chaque écran, les gens aux couleurs de son match. Sans match ce soir, les écrans sont éteints et la
// salle attend, à moitié vide, en encre et papier.
export const salleDuSoir = (matchs, { heureDe = () => null, I = 'sl', graine = 1 } = {}) => {
  // Le dessin dit vrai : seuls les matchs que de vrais bars diffusent passent à l’écran ; sans eux, la salle vide.
  const liste = matchs.filter((m) => m.soirees?.length).slice(0, 4);
  if (!liste.length) return salleVide(I, graine);
  const U = 9.6;
  const V = 5.8;
  const ecrans = (placerLesEcrans(Math.max(1, liste.length), U, V)).map((ec, i) => (liste[i]
    ? { ...ec, a: tenueDe(liste[i].domicile), b: tenueDe(liste[i].exterieur), heure: heureDe(liste[i]) }
    : ec));
  const camps = liste.length ? ecrans.flatMap((ec) => [ec.a, ec.b]) : [TENUE_NEUTRE];
  return dessinerLaSalle({
    U, V, H: 2.9, I, graine,
    tables: [[3.0, 1.9], [5.4, 1.9], [7.8, 2.0], [3.2, 4.2], [5.8, 4.3], [8.1, 4.4]],
    debout: [[1.45, 1.2], [1.45, 2.2], [1.45, 3.2], [1.45, 4.2]],
    ecrans, camps,
    remplissage: liste.length ? 0.8 : 0.4,
    supporters: liste.length ? 2 : 0,
    campDe: (q, tirer) => {
      if (!liste.length) return 0;
      const { i, gauche } = ecranLePlusProche(q, ecrans);
      const cote = gauche ? 0 : 1;
      return 2 * i + (tirer() < 0.2 ? 1 - cote : cote);
    },
  });
};

// La salle d’un bar, d’après ce qu’il dit de lui : autant d’écrans qu’il en annonce (de un à quatre ; tous montrent son
// prochain match), le son (deux enceintes), une terrasse, des places debout ; les deux camps mêlés s’il les accueille.
// Sans prochain match, ses écrans sont éteints et la salle attend, en encre et papier.
export const salleDuBar = (bar, prochain, { heure = null, I = 'sl' } = {}) => {
  const atouts = bar.atouts ?? {};
  const n = Math.min(4, Math.max(1, Number.isInteger(atouts.screens) ? atouts.screens : 1));
  const U = 8.4;
  const V = 5.6;
  const match = prochain?.match ?? null;
  if (!match) return salleVide(I, hachage(bar.slug));
  const a = match ? tenueDe(match.domicile) : null;
  const b = match ? tenueDe(match.exterieur) : null;
  const ecrans = placerLesEcrans(n, U, V).map((ec) => (match ? { ...ec, a, b, heure } : ec));
  const debout = atouts.standing === true
    ? [[1.45, 1.1], [1.45, 1.9], [1.45, 2.7], [1.45, 3.5], [1.45, 4.3]]
    : [[1.45, 1.4], [1.45, 2.6], [1.45, 3.8]];
  const melange = atouts.bothCamps === true ? 0.45 : 0.2;
  let rang = 0;
  return dessinerLaSalle({
    U, V, H: 2.8, I, graine: hachage(`${bar.slug}|${match?.slug ?? ''}`),
    tables: [[3.3, 1.9], [5.7, 1.9], [3.5, 4.1], [6.0, 4.1]],
    debout, ecrans,
    camps: match ? [a, b] : [TENUE_NEUTRE],
    son: atouts.sound === true,
    terrasse: atouts.outdoor === true,
    remplissage: match ? 0.75 : 0.4,
    supporters: match ? 2 : 0,
    toi: match ? [6.5, 3.6] : null,
    campDe: (q, tirer) => {
      if (!match) return 0;
      if (q.debout) return (rang += 1) % 2 ? 0 : 1;
      const cote = q.u < U * 0.5 ? 0 : 1;
      return tirer() < melange ? 1 - cote : cote;
    },
  });
};

// Le mur des écharpes (l’agenda) : la salle, un soir sans match (les écrans laissent la place), et l’écharpe de chaque
// club suivi tendue au mur, à ses couleurs (celles de son insigne), dans l’ordre de la page ; quelques habitués.
export const murDesEcharpes = (clubs, { I = 'sl' } = {}) => dessinerLaSalle({
  U: 7.8, V: 4.6, H: 2.7, I, graine: 7,
  tables: [[3.4, 2.4], [5.8, 2.6]],
  debout: [[1.45, 1.6], [1.45, 2.9]],
  echarpes: clubs.slice(0, 24).map(tenueDe),
  remplissage: 0.5,
  supporters: 0,
});

// La salle vide : les tables et leurs chaises, le comptoir, l’écran éteint, les lumières basses ; personne.
const salleVide = (I, graine) => dessinerLaSalle({
  U: 8.6, V: 5.4, H: 2.8, I, graine, vide: true, supporters: 0,
  tables: [[3.2, 1.9], [5.7, 1.9], [3.4, 4.1], [5.9, 4.1], [7.7, 3.0]],
  debout: [[1.45, 1.2]],
  ecrans: [{ mur: 'd', centre: 4.6, largeur: 3.4 }],
});

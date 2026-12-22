// Les clubs, dessinés comme l’appli les dessine : chaque club est son insigne Baromatch (ses couleurs, le motif de son
// maillot, un code de trois lettres tiré d’un lieu du club, le plus souvent sa ville), jamais un écusson ni un logo. Le
// dessin vient du générateur de l’appli, copié dans generateur/insignes/ (generateur/outils/insignes/exporter.mjs) ; ce
// fichier le pose dans les pages comme l’appli le pose dans ses écrans :
// - un insigne seul (l’en-tête d’une page de match, l’image de partage) : le dessin de l’appli à cette taille, dans un
//   <svg> carré de 200 unités ;
// - deux insignes côte à côte, domicile puis extérieur (une ligne de match) : comme sa paire de la liste « Les matchs »,
//   les deux dans un seul <svg>, à 4 px l’un de l’autre, sans se chevaucher ;
// - une sélection nationale (un nom « nt-<pays> » dans les données) garde son drapeau : des bandes égales découpées dans
//   un disque, sous un anneau blanc à 18 % ; une paire qui en contient une devient deux dessins, à 4 px ;
// - une équipe féminine (un nom « …-feminines ») porte le disque de son club, quand l’appli le connaît ;
// - un club que l’appli ne connaît pas (ni ses couleurs) n’a pas de disque : son nom seul. Ni carton d’encre, ni
//   initiales grises (deux clubs pouvaient s’y lire « PAR »), jamais une couleur devinée : l’insigne, la paire et
//   clubDuDisque() le disent par une chaîne vide ou par rien. Une paire dont un club n’a pas de disque n’est pas
//   dessinée (un seul disque ne dirait pas de quel club il est) : les deux noms, seuls.
// Toujours décoratif (aria-hidden) : le nom du club, écrit à côté, dit le sens. Des attributs SVG seulement, ni style en
// ligne, ni image, ni lien, ni texte (les lettres sont des tracés) : la politique de sécurité des pages n’a rien à
// permettre de plus. Les identifiants (découpes, dégradés) sont ceux que l’appli donne ; sur une même page, un insigne
// dessiné une seconde fois prend « -2 », « -3 »… (un identifiant est unique dans une page : identifiantsUniques, sur
// la page entière).
import { readFileSync } from 'node:fs';
import { badgeTier, badgeTree, seasonMark } from './insignes/badge.mjs';
import { badgeSpecFor } from './insignes/specs.mjs';
import { svgString } from './insignes/svg.mjs';

// Les tailles, en pixels, calquées sur l’appli : la paire d’une ligne de match (sa liste « Les matchs ») ; l’en-tête d’un
// match (son écran « Ce soir ») ; l’image de partage (la taille de référence de ses insignes, où la saison s’écrit).
export const TAILLES = { liste: 30, entete: 58, partage: 160 };
// L’écart entre les deux insignes d’une paire.
export const ECART_DE_LA_PAIRE = 4;
// La boîte d’un insigne, en unités du dessin.
const BOITE = 200;

// Les bandes des drapeaux, par code de pays (les données de l’appli, copiées avec le dessin).
const DRAPEAUX = JSON.parse(readFileSync(new URL('./insignes/drapeaux.json', import.meta.url), 'utf8'));
// Les clubs du site (clubs.json) : le nom de l’insigne d’un club que les données ne nomment plus (un match d’avant,
// gardé par l’état sans ce nom) se retrouve par sa clé, le premier de ses noms dans l’appli.
const CLUBS = JSON.parse(readFileSync(new URL('./contenu/clubs.json', import.meta.url), 'utf8'));
// Le drapeau : chaque bande déborde de 0,5 sous la suivante (aucun fil de fond entre deux bandes) ; l’anneau intérieur,
// à 0,5 du bord, d’un trait de 1 : blanc à 18 % sur un fond sombre, comme l’appli (une bande blanche s’y lit). L’appli
// ne pose jamais un drapeau sur un fond clair ; ici, sur le papier d’une affiche ou une carte claire, une bande blanche
// s’y perdrait : l’anneau y est le filet d’encre que l’insigne d’un club prend sur un fond clair (encre à 60 %).
const RECOUVREMENT = 0.5;
const ANNEAU_DU_DRAPEAU = { night: 'rgba(255,255,255,0.18)', light: 'rgba(20,21,31,0.6)' };

const arrondi = (valeur) => Number(valeur.toFixed(3));

// Le code de pays d’une sélection, lu dans son nom (« nt-fr », « nt-gb-eng ») ; rien pour un club.
export const codeDuPays = (slug) => {
  if (typeof slug !== 'string') return undefined;
  const trouve = /^nt-([a-z]{2}(?:-[a-z]{3})?)$/.exec(slug.trim().toLowerCase());
  return trouve ? trouve[1] : undefined;
};

// Les bandes d’une sélection que la table connaît ; rien pour un club, ou pour une sélection inconnue (son insigne
// neutre, comme dans l’appli).
export const bandesDe = (slug) => {
  const code = codeDuPays(slug);
  return code && Object.hasOwn(DRAPEAUX, code) ? DRAPEAUX[code] : undefined;
};

// Le nom de l’insigne d’un club : le sien (donnees.mjs, clubDe), sinon celui de sa clé dans clubs.json.
export const slugDe = (club) => club?.slug ?? (club?.cle && !club.cle.startsWith('_') ? CLUBS[club.cle]?.slugs?.[0] : undefined);

// Ce qu’on dessine pour un club : son drapeau (une sélection), sa fiche (un club que l’appli connaît), ou rien : { }.
export const dessinDe = (club) => {
  const slug = slugDe(club);
  const bandes = bandesDe(slug);
  if (bandes) return { bandes, slug };
  const fiche = badgeSpecFor(slug);
  return fiche ? { fiche } : {};
};

// Le club dont on dessine le disque : le sien, quand l’appli connaît ses couleurs (un club de sa table, une sélection de
// ses drapeaux) ; une équipe féminine, celui de son club (« olympique-lyonnais-feminines » → « olympique-lyonnais ») ;
// sinon rien (son nom seul).
const SUFFIXE_FEMININ = /-feminines$/;
const connu = (club) => {
  const d = dessinDe(club);
  return Boolean(d.bandes || d.fiche);
};
export const clubDuDisque = (club) => {
  if (!club) return null;
  if (connu(club)) return club;
  const slug = slugDe(club);
  if (slug && SUFFIXE_FEMININ.test(slug)) {
    const duClub = { ...club, slug: slug.replace(SUFFIXE_FEMININ, '') };
    if (connu(duClub)) return duClub;
  }
  return null;
};

// Le préfixe que l’appli donne aux identifiants d’un insigne de club (variante standard, sans tampon).
export const prefixeDeLInsigne = (fiche, taille, fond) => `ib-f-${fiche.slug}-${badgeTier(taille)}-s${fond[0]}0`.replace(/[^a-zA-Z0-9_-]/g, '');

// Ce que l’appli dessine d’un arbre : tout, sauf la racine et les titres (son nom est dit à côté).
const dessine = (noeud) => noeud.tag !== 'svg' && noeud.tag !== 'title';
const sansTitres = (noeud) => ({ ...noeud, children: noeud.children?.filter(dessine).map(sansTitres) });

// Le dessin d’une fiche, sans sa racine : ses éléments, en texte.
const elements = (fiche, { taille, fond, saison }) => {
  const arbre = badgeTree(fiche, { size: taille, variant: 'standard', surface: fond, season: saison, stamps: 0, idPrefix: prefixeDeLInsigne(fiche, taille, fond) });
  return (arbre.children ?? []).filter(dessine).map(sansTitres).map(svgString).join('');
};

// Les bandes d’un drapeau, égales, sur un disque de « taille » centré en « centre ».
const rectanglesDe = (centre, taille, { direction, bands }) => {
  const origine = centre - taille / 2;
  const pas = taille / bands.length;
  return bands.map((couleur, i) => {
    const debut = arrondi(origine + pas * i);
    const largeur = arrondi(pas + (i === bands.length - 1 ? 0 : RECOUVREMENT));
    return direction === 'vertical'
      ? `<rect x="${debut}" y="${arrondi(origine)}" width="${largeur}" height="${taille}" fill="${couleur}"/>`
      : `<rect x="${arrondi(origine)}" y="${debut}" width="${taille}" height="${largeur}" fill="${couleur}"/>`;
  }).join('');
};

const ouvrir = (classe, largeur, hauteur, boite) => `<svg class="${classe}" width="${largeur}" height="${hauteur}" viewBox="${boite}" aria-hidden="true" focusable="false">`;

// Le disque d’une sélection : ses bandes découpées dans un cercle, puis l’anneau.
const drapeau = (bandes, { taille, slug, fond }) => {
  const centre = taille / 2;
  const rayon = taille / 2;
  const decoupe = `drapeau-${codeDuPays(slug)}-${taille}`.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${ouvrir('insigne', taille, taille, `0 0 ${taille} ${taille}`)}<defs><clipPath id="${decoupe}"><circle cx="${centre}" cy="${centre}" r="${rayon}"/></clipPath></defs><g clip-path="url(#${decoupe})">${rectanglesDe(centre, rayon * 2, bandes)}</g><circle cx="${centre}" cy="${centre}" r="${rayon - 0.5}" stroke="${ANNEAU_DU_DRAPEAU[fond] ?? ANNEAU_DU_DRAPEAU.night}" stroke-width="1" fill="none"/></svg>`;
};

// La saison écrite sur le bord (à partir de 128 px) : celle de l’instant du passage ; aucune sans lui (une liste, où
// elle ne s’écrit pas).
export const saisonDe = (maintenant) => (Number.isFinite(maintenant) ? seasonMark(new Date(maintenant)) : null);

// Un insigne seul. club : { slug, nom } ; taille en px ; fond : 'night' (un fond sombre) ou 'light' (un fond clair) ;
// maintenant : l’instant du passage (la saison), ou saison : la saison elle-même (« 26/27 »).
export const insigne = (club, { taille, fond, maintenant, saison = saisonDe(maintenant) }) => {
  const dessine = clubDuDisque(club);
  if (!dessine) return '';
  const dessin = dessinDe(dessine);
  if (dessin.bandes) return drapeau(dessin.bandes, { taille, slug: dessin.slug, fond });
  return `${ouvrir('insigne', taille, taille, `0 0 ${BOITE} ${BOITE}`)}${elements(dessin.fiche, { taille, fond, saison })}</svg>`;
};

// Les deux clubs inventés des démonstrations (jamais un vrai club) : leurs fiches, dessinées comme celle d’un club de
// l’appli, avec le code et le maillot que l’appli leur donne. Alvène, AVN, cerceaux vert et corail ; Orvèle, ORV, rayures
// indigo et vert tendre.
export const CLUBS_DE_DEMO = [
  { cle: 'alvene', fiche: { slug: 'alvene', code: 'AVN', pattern: 'hoops', colours: { primary: '#0F8B7E', secondary: '#FF7F66' } } },
  { cle: 'orvele', fiche: { slug: 'orvele', code: 'ORV', pattern: 'stripes', colours: { primary: '#3A3FA8', secondary: '#C6E45A' } } },
];

// Le dessin d’une fiche donnée (un club inventé), comme insigne() dessine celle d’un club.
export const insigneDeFiche = (fiche, { taille, fond }) => `${ouvrir('insigne', taille, taille, `0 0 ${BOITE} ${BOITE}`)}${elements(fiche, { taille, fond, saison: null })}</svg>`;

// Les deux clubs d’un match, domicile puis extérieur, comme la paire de l’appli.
export const paireDInsignes = (domicile, exterieur, { taille = TAILLES.liste, fond, maintenant }) => {
  const [aDessine, bDessine] = [clubDuDisque(domicile), clubDuDisque(exterieur)];
  if (!aDessine || !bDessine) return '';
  const a = dessinDe(aDessine);
  const b = dessinDe(bDessine);
  if (a.bandes || b.bandes) {
    return `<span class="insignes insignes--drapeau" aria-hidden="true">${insigne(aDessine, { taille, fond, maintenant })}${insigne(bDessine, { taille, fond, maintenant })}</span>`;
  }
  const saison = saisonDe(maintenant);
  const ecart = (ECART_DE_LA_PAIRE / taille) * BOITE;
  return `${ouvrir('insignes', taille * 2 + ECART_DE_LA_PAIRE, taille, `0 0 ${BOITE * 2 + ecart} ${BOITE}`)}<g>${elements(a.fiche, { taille, fond, saison })}</g><g transform="translate(${BOITE + ecart} 0)">${elements(b.fiche, { taille, fond, saison })}</g></svg>`;
};

// Un dessin répété sur une page n’y est posé qu’une fois (21 décembre 2026) : la page d’une compétition dessinait chaque
// club à chacun de ses matchs, et ces tracés faisaient les trois quarts de son poids. Chaque dessin qui revient (le même
// club, à la même taille, sur le même fond) va dans une planche cachée, à la fin du contenu (<svg class="planche">,
// regarder.css), en <symbol> ; chacune de ses places le reprend par <use>, dans le même <svg> qu’avant (sa classe, sa
// taille, sa boîte). Un dessin qui ne revient pas reste écrit à sa place, comme avant. Le rendu est le même : le
// <symbol> a la boîte du dessin et ne coupe rien (overflow visible), le <use> a la taille de cette boîte, et le second
// club d’une paire garde son décalage (x). La planche n’est jamais masquée : Chrome ne dessine rien d’un <use> dont la
// planche est en display:none (essayé) ; une page qui s’imprime (une affiche) garde donc ses dessins entiers, sa feuille
// d’impression masquant tout sauf l’affiche. À la fin, et pas en tête : une règle qui lit le voisin d’un élément (la
// ligne de langue qui flotte à côté du fil d’Ariane qui la suit) ne voit jamais la planche. deplierLesDessins fait le
// chemin inverse (les tests lisent ainsi chaque dessin à sa place).
export const PREFIXE_DES_DESSINS = 'dessin-';
const DESSIN = /<svg class="(insignes?)" width="([^"]+)" height="([^"]+)" viewBox="0 0 ([^" ]+) ([^" ]+)" aria-hidden="true" focusable="false">([\s\S]*?)<\/svg>/g;
// Les deux clubs d’une paire (paireDInsignes) : « <g>A</g><g transform="translate(X 0)">B</g> », découpé là où le
// premier <g> se ferme (ses <g> intérieurs comptés) ; rien si le dessin n’a pas cette forme.
const clubsDeLaPaire = (dedans) => {
  if (!dedans.startsWith('<g>')) return null;
  let profondeur = 0;
  for (const balise of dedans.matchAll(/<g[\s>]|<\/g>/g)) {
    profondeur += balise[0] === '</g>' ? -1 : 1;
    if (profondeur > 0) continue;
    const fin = balise.index + 4;
    const suite = /^<g transform="translate\(([^ )]+) 0\)">([\s\S]*)<\/g>$/.exec(dedans.slice(fin));
    return suite ? { a: dedans.slice(3, balise.index), x: suite[1], b: suite[2] } : null;
  }
  return null;
};
export const partagerLesDessins = (html) => {
  const cle = (boite, dessin) => `${boite}|${dessin}`;
  const places = [];
  for (const [, classe, , , l, h, dedans] of html.matchAll(DESSIN)) {
    if (classe === 'insigne') {
      places.push(cle(`${l} ${h}`, dedans));
      continue;
    }
    const paire = clubsDeLaPaire(dedans);
    if (paire) places.push(cle(`${BOITE} ${BOITE}`, paire.a), cle(`${BOITE} ${BOITE}`, paire.b));
  }
  const fois = new Map();
  for (const place of places) fois.set(place, (fois.get(place) ?? 0) + 1);
  const symboles = new Map();
  const reprise = (boite, dessin, x) => {
    const k = cle(boite, dessin);
    if ((fois.get(k) ?? 0) < 2) return null;
    if (!symboles.has(k)) symboles.set(k, { id: `${PREFIXE_DES_DESSINS}${symboles.size + 1}`, boite, dessin });
    const [largeur, hauteur] = boite.split(' ');
    return `<use href="#${symboles.get(k).id}"${x === undefined ? '' : ` x="${x}"`} width="${largeur}" height="${hauteur}"/>`;
  };
  const corps = html.replace(DESSIN, (tout, classe, largeur, hauteur, l, h, dedans) => {
    if (classe === 'insigne') {
      const use = reprise(`${l} ${h}`, dedans);
      return use ? `${ouvrir(classe, largeur, hauteur, `0 0 ${l} ${h}`)}${use}</svg>` : tout;
    }
    const paire = clubsDeLaPaire(dedans);
    if (!paire) return tout;
    const [a, b] = [reprise(`${BOITE} ${BOITE}`, paire.a), reprise(`${BOITE} ${BOITE}`, paire.b, paire.x)];
    if (!a && !b) return tout;
    return `${ouvrir(classe, largeur, hauteur, `0 0 ${l} ${h}`)}${a ?? `<g>${paire.a}</g>`}${b ?? `<g transform="translate(${paire.x} 0)">${paire.b}</g>`}</svg>`;
  });
  if (!symboles.size) return html;
  const planche = [...symboles.values()].map((s) => `<symbol id="${s.id}" viewBox="0 0 ${s.boite}" overflow="visible">${s.dessin}</symbol>`).join('');
  return `${corps}\n<svg class="planche" width="0" height="0" aria-hidden="true" focusable="false">${planche}</svg>`;
};
// Le chemin inverse : chaque <use> de la planche redevient le dessin qu’il reprend, à sa place, et la planche s’en va.
export const deplierLesDessins = (html) => {
  // La planche des insignes, celle qui a des <symbol> : une page d’affiches a aussi la planche de ses trames (deux-encres.mjs).
  const planche = /\n?<svg class="planche" width="0" height="0" aria-hidden="true" focusable="false">(<symbol[\s\S]*?)<\/svg>/.exec(html);
  if (!planche) return html;
  const dessins = new Map([...planche[1].matchAll(/<symbol id="([^"]+)" viewBox="[^"]+" overflow="visible">([\s\S]*?)<\/symbol>/g)].map(([, id, d]) => [id, d]));
  return html.replace(planche[0], '').replace(DESSIN, (tout, classe, largeur, hauteur, l, h, dedans) => {
    const deplie = dedans.replace(/<use href="#([^"]+)"(?: x="([^"]+)")? width="[^"]+" height="[^"]+"\/>/g, (use, id, x) => {
      if (!dessins.has(id)) return use;
      if (classe === 'insigne') return dessins.get(id);
      return x === undefined ? `<g>${dessins.get(id)}</g>` : `<g transform="translate(${x} 0)">${dessins.get(id)}</g>`;
    });
    return `${ouvrir(classe, largeur, hauteur, `0 0 ${l} ${h}`)}${deplie}</svg>`;
  });
};

// Les identifiants des insignes d’une page (ou d’un bloc), uniques : dans l’ordre de la page, un identifiant déjà donné
// par un insigne précédent prend « -2 », « -3 »… dans le dessin suivant, avec ses renvois (url(#…)). Le premier garde
// celui de l’appli. Les <symbol> de la planche (partagerLesDessins) comptent chacun comme un dessin. Rien d’autre de la
// page ne change.
export const identifiantsUniques = (html) => {
  const vus = new Map();
  return html.replace(new RegExp(`<svg class="insignes?"[\\s\\S]*?<\\/svg>|<symbol id="${PREFIXE_DES_DESSINS}\\d+"[\\s\\S]*?<\\/symbol>`, 'g'), (dessin) => {
    let sortie = dessin;
    for (const id of new Set([...dessin.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id))) {
      const fois = (vus.get(id) ?? 0) + 1;
      vus.set(id, fois);
      if (fois > 1) sortie = sortie.replaceAll(`id="${id}"`, `id="${id}-${fois}"`).replaceAll(`url(#${id})`, `url(#${id}-${fois})`);
    }
    return sortie;
  });
};

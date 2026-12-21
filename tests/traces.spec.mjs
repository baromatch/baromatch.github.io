// Les tracés des insignes, allégés (generateur/traces.mjs) : en commandes relatives, au dixième d’unité, et une même lettre
// toujours écrite avec les mêmes caractères (le gzip de GitHub Pages ne l’envoie alors qu’une fois). C’est le même dessin que
// celui de l’appli : chaque point à moins d’un huitième d’unité de sa place (un insigne en fait 200), et la même image.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { insigne, paireDInsignes } from '../generateur/insigne.mjs';
import { CLUB_BADGE_SLUGS } from '../generateur/insignes/specs.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { allegerLesTraces } from '../generateur/traces.mjs';
import { racine } from './outils/environnement.mjs';

const CLUBS = [...CLUB_BADGE_SLUGS];
const traces = (html) => [...html.matchAll(/ d="([^"]+)"/g)].map(([, d]) => d);
const sansTraces = (html) => html.replace(/ d="[^"]+"/g, ' d=""');

// Les contours d’un tracé, chacun en coordonnées absolues quelle que soit son écriture : ses points (les arrivées et les points
// de contrôle) et les rayons de ses arcs.
const contours = (d) => d.split(/(?=M)/).map((texte) => {
  const jetons = texte.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)/g);
  const [points, arcs] = [[], []];
  let [x, y, c, i] = [0, 0, '', 0];
  const lire = () => Number(jetons[i++]);
  while (i < jetons.length) {
    if (/[a-zA-Z]/.test(jetons[i])) c = jetons[i++];
    const [ox, oy] = c === c.toLowerCase() ? [x, y] : [0, 0];
    const C = c.toUpperCase();
    if (C === 'Z') continue;
    if (C === 'A') arcs.push([lire(), lire(), lire(), lire(), lire()]);
    if (C === 'Q') points.push([ox + lire(), oy + lire()]);
    if (C === 'H') x = ox + lire();
    else if (C === 'V') y = oy + lire();
    else if ('MLAQ'.includes(C)) [x, y] = [ox + lire(), oy + lire()];
    else throw new Error(`commande inconnue : ${c}`);
    points.push([x, y]);
  }
  return { points, arcs, ferme: /z$/i.test(texte) };
});
// La plus grande distance d’un point d’un contour au contour de l’autre dessin (à son point le plus proche), dans les deux sens.
const ecartDe = (a, b) => {
  const pres = (p, liste) => Math.min(...liste.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
  return Math.max(...a.map((p) => pres(p, b)), ...b.map((p) => pres(p, a)));
};

test('chaque club, à la taille d’une liste et d’un en-tête, sur le clair et sur la nuit : chaque contour à sa place, et rien d’autre ne change', () => {
  expect(CLUBS.length).toBeGreaterThan(100);
  const fautes = [];
  let [vus, pire] = [0, 0];
  for (const slug of CLUBS) {
    for (const [taille, fond] of [[30, 'light'], [58, 'night']]) {
      const avant = insigne({ slug }, { taille, fond });
      const apres = allegerLesTraces(avant);
      if (sansTraces(apres) !== sansTraces(avant)) fautes.push(`${slug}, ${taille} px : autre chose que ses tracés a changé`);
      const [a, b] = [traces(avant).flatMap(contours), traces(apres).flatMap(contours)];
      if (a.length !== b.length) { fautes.push(`${slug}, ${taille} px : ${b.length} contours pour ${a.length}`); continue; }
      const forme = (contour) => JSON.stringify([contour.ferme, contour.arcs.map((arc) => arc.slice(2))]);
      a.forEach((contour, i) => {
        if (forme(contour) !== forme(b[i])) fautes.push(`${slug}, ${taille} px, contour ${i + 1} : ses arcs ou sa fermeture ont changé`);
        pire = Math.max(pire, ecartDe(contour.points, b[i].points));
        vus += contour.points.length;
      });
    }
  }
  expect(fautes).toEqual([]);
  // Un insigne fait 200 unités : à 30 px, un huitième d’unité est un cinquantième de pixel.
  expect(pire).toBeLessThanOrEqual(1 / 8);
  expect(vus).toBeGreaterThan(10_000);
});

test('une même lettre s’écrit toujours pareil ; un second passage ne change rien ; un autre dessin reste tel quel', () => {
  const html = CLUBS.slice(0, 60).map((slug) => insigne({ slug }, { taille: 30, fond: 'light' })).join('');
  const leger = allegerLesTraces(html);
  // Les contours sans leur place : dans soixante insignes, chacun revient au moins quatre fois en moyenne.
  const formes = traces(leger).flatMap((d) => d.split(/(?=M)/)).map((s) => s.replace(/^M-?[\d.]+ -?[\d.]+/, ''));
  expect(new Set(formes).size).toBeLessThan(formes.length / 4);
  expect(allegerLesTraces(leger)).toBe(leger);
  const autres = '<path d="M12 63l3-5 1.4 1-2.6 5z"/><path d="m1 2h3v4c1 2 3 4 5 6z"/><path fill="none" d="M10 10C 20 20, 40 20, 50 10"/>';
  expect(allegerLesTraces(autres)).toBe(autres);
  expect(allegerLesTraces('<p title="M1 2L3 4">d="M1 2L3 4"</p>')).toBe('<p title="M1 2L3 4">d="M1 2L3 4"</p>');
});

test('la même image : quarante paires, à la taille d’une liste et en grand, avant et après', async ({ browser }) => {
  const paires = Array.from({ length: 40 }, (_, i) => paireDInsignes({ slug: CLUBS[i * 2] }, { slug: CLUBS[i * 2 + 1] }, { fond: 'light' })).join('');
  const contexte = await browser.newContext({ viewport: { width: 700, height: 700 }, deviceScaleFactor: 3 });
  const images = [];
  for (const version of [paires, allegerLesTraces(paires)]) {
    const onglet = await contexte.newPage();
    await onglet.setContent(`<!doctype html><style>body{margin:0;background:#FAF7F1}svg{margin:2px}.grand svg{width:256px;height:120px}</style><div>${version}</div><div class="grand">${version.split('</svg>').slice(0, 6).join('</svg>')}</svg></div>`);
    images.push((await onglet.screenshot()).toString('base64'));
    await onglet.close();
  }
  const onglet = await contexte.newPage();
  const ecart = await onglet.evaluate(async ([a, b]) => {
    const lire = async (png) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const toile = new OffscreenCanvas(image.width, image.height);
      const dessin = toile.getContext('2d');
      dessin.drawImage(image, 0, 0);
      return dessin.getImageData(0, 0, image.width, image.height).data;
    };
    const [x, y] = [await lire(a), await lire(b)];
    let [pire, loin] = [0, 0];
    for (let i = 0; i < x.length; i += 4) {
      const e = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2]));
      pire = Math.max(pire, e);
      if (e > 40) loin += 1;
    }
    return { pire, part: loin / (x.length / 4) };
  }, images);
  await contexte.close();
  // Le lissage d’un bord, à trois points par pixel : jamais un pixel qui change de camp, et presque aucun qui change de teinte.
  expect(ecart.pire).toBeLessThan(128);
  expect(ecart.part).toBeLessThan(0.0005);
});

test('une vraie semaine : la page pèse au moins deux fois moins, compressée', async () => {
  const site = await construireEnMemoire({ source: `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`, maintenant: Date.parse('2026-12-21T15:30:00Z'), racine });
  const semaine = site.pages.find((p) => p.chemin === '/matchs/').contenu;
  const dessins = semaine.match(/<svg class="(?:insignes?|planche)"[\s\S]*?<\/svg>/g).join('\n');
  const poids = (texte) => gzipSync(texte).length;
  expect(poids(allegerLesTraces(dessins))).toBeLessThan(23_000);
  expect(readFileSync(path.join(racine, 'generateur', 'traces.mjs'), 'utf8')).not.toMatch(/\bstyle=/);
});

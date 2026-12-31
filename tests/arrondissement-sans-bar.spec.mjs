// La page d’un arrondissement où aucun bar n’est encore (generateur/quartiers.mjs) : elle dit quoi demander au téléphone pour voir le match du soir,
// où chercher le bar, et que Baromatch s’en chargera. À la place où un bar aura son nom, le papier de « Ce soir », écrit une seule fois
// (generateur/au-telephone.mjs). Ici, une vraie semaine :
// - le papier est celui de « Ce soir » pour le match qu’elle ouvre, mot pour mot, sur les vingt pages ; un jour sans match, celui du prochain, son jour dit ;
// - au coup d’envoi, la page restée ouverte change ses mots toute seule (un match annoncé des jours avant garde son jour), et rien ne bouge autour ;
// - au téléphone, le papier, les deux phrases et le bouton tiennent au premier écran, même avec deux noms très longs (la pièce de Paris et son
//   sous-bock, qui se lisent au-dessus : tests/ville-en-carton.spec.mjs) ;
// - sur une connexion lente, la police arrive tard : ils restent où ils sont (les autres pages : tests/police.spec.mjs).
// Avec un bar, rien de tout cela : tests/bar-chez-ses-voisines.spec.mjs.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';

const REELLE = path.join(racine, 'tests', 'donnees', 'semaine-reelle.json');
const CHEMINS = Array.from({ length: 20 }, (_, i) => `/regarder-le-match/paris/${i === 0 ? '1er' : `${i + 1}e`}/`);
const CINQUIEME = CHEMINS[4];
const SOIR = '2026-12-30T17:20:00Z';
const COUP_D_ENVOI = '2026-12-30T19:30:00Z';
const LENDEMAIN = '2026-12-31T10:00:00Z';
const ORIGINE = 'https://baromatch.test';
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.avif': 'image/avif' };
const lisse = (texte) => texte.replace(/[\s\u00a0\u202f]+/g, ' ').trim();
const enClair = (html) => lisse(html.replace(/<[^>]+>/g, ''));

const construire = async (maintenant, source = REELLE) => {
  const { pages } = await construireEnMemoire({ source: `scenario:${source}`, maintenant: Date.parse(maintenant), racine, contenu: chargerLeContenu(racine) });
  return new Map(pages.map((p) => [p.chemin, p.contenu]));
};
// Le même soir, un seul match, aux deux noms les plus longs de la semaine.
const construireAuxLongsNoms = async (maintenant) => {
  const donnees = JSON.parse(readFileSync(REELLE, 'utf8'));
  const duSoir = (m) => m.startAt.startsWith('2026-12-30');
  const club = (nom) => donnees.matches.flatMap((m) => [[m.homeTeam, m.homeClub], [m.awayTeam, m.awayClub]]).find(([n]) => n === nom);
  const [[homeTeam, homeClub], [awayTeam, awayClub]] = ['Nottingham Forest FC', 'ŠK Slovan Bratislava'].map(club);
  const long = { ...donnees.matches.find(duSoir), homeTeam, homeClub, awayTeam, awayClub };
  const dossier = mkdtempSync(path.join(tmpdir(), 'arrondissement-'));
  try {
    const source = path.join(dossier, 'longs-noms.json');
    writeFileSync(source, JSON.stringify({ ...donnees, matches: [long, ...donnees.matches.filter((m) => !duSoir(m))] }));
    return await construire(maintenant, source);
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
};
const papierDe = (html) => html.match(/<div class="papier">[\s\S]*?<\/p><\/div>/)?.[0];
// Les pages servies comme en ligne, à l’heure dite ; l’horloge de l’onglet n’avance d’une heure que quand l’essai le demande.
const servir = async (onglet, pages, maintenant) => {
  await onglet.route(`${ORIGINE}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pages.has(pathname)) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: pages.get(pathname) });
    try { return route.fulfill({ contentType: TYPES[path.extname(pathname)], body: readFileSync(path.join(racine, pathname)) }); } catch { return route.fulfill({ status: 404, body: '' }); }
  });
  await onglet.emulateMedia({ reducedMotion: 'reduce' });
  await onglet.clock.install({ time: new Date(maintenant) });
};
const ouvrir = async (onglet, chemin, taille) => {
  await onglet.setViewportSize(taille);
  await onglet.goto(`${ORIGINE}${chemin}`);
  await onglet.evaluate(() => document.fonts.ready);
};

test('le papier est celui de « Ce soir » pour le match qu’elle ouvre, mot pour mot, sur les vingt pages ; un jour sans match, le prochain, avec son jour', async () => {
  test.setTimeout(60_000);
  const soir = await construire(SOIR);
  const ouvert = soir.get('/ce-soir/').match(/<input[^>]* checked[^>]*>[\s\S]*?<\/section>/)?.[0] ?? soir.get('/ce-soir/');
  expect(enClair(papierDe(ouvert))).toBe('Appelle un bar, et demande :« Vous passez Fulham – Arsenal à 20:30, avec le son ? »');
  for (const chemin of CHEMINS) expect(papierDe(soir.get(chemin)), chemin).toBe(papierDe(ouvert));
  const lendemain = await construire(LENDEMAIN);
  for (const chemin of CHEMINS) expect(enClair(papierDe(lendemain.get(chemin))), chemin).toBe('Appelle un bar, et demande :« Vous passez Paris FC – Le Havre dimanche 3 à 17:15, avec le son ? »');
});

for (const taille of [{ width: 390, height: 844 }, { width: 360, height: 640 }, { width: 1366, height: 768 }]) {
  test(`${taille.width} × ${taille.height}, la page restée ouverte : au coup d’envoi, elle demande si le match passe, « ce soir » à la place de l’heure ; un match annoncé des jours avant garde son jour ; et rien ne bouge`, async ({ page: onglet }) => {
    test.setTimeout(60_000);
    const servies = new Map();
    await servir(onglet, servies, SOIR);
    const papier = onglet.locator('.scene .papier');
    const dit = async () => lisse(await papier.innerText());
    const boites = () => onglet.evaluate(() => ['.papier', '.papier p', '.papier .paire', '.scene__verite', '.scene__phrase', '.scene__bouton'].map((q) => {
      const { left, top, width, height } = document.querySelector(`.scene ${q}`).getBoundingClientRect();
      return [q, ...[left, top, width, height].map((v) => Math.round(v * 10) / 10)].join(' ');
    }));
    for (const [ouverte, coup, avant, apres] of [
      [SOIR, COUP_D_ENVOI, 'Fulham – Arsenal à 20:30', 'Fulham – Arsenal ce soir'],
      [LENDEMAIN, '2027-01-03T16:15:00Z', 'Paris FC – Le Havre dimanche 3 à 17:15', 'Paris FC – Le Havre dimanche 3 à 17:15'],
    ]) {
      for (const [chemin, html] of await construire(ouverte)) servies.set(chemin, html);
      await onglet.clock.setSystemTime(new Date(ouverte));
      await ouvrir(onglet, CINQUIEME, taille);
      expect(await dit()).toBe(`Appelle un bar, et demande : « Vous passez ${avant}, avec le son ? »`);
      const places = await boites();
      await onglet.clock.fastForward(Date.parse(coup) - Date.parse(ouverte) + 60_000);
      await expect.poll(dit).toBe(`Commencé. Demande à un bar : « Vous passez ${apres}, avec le son ? »`);
      expect(await boites(), apres).toEqual(places);
    }
  });
}

const TELEPHONES = [{ width: 390, height: 844 }, { width: 390, height: 664 }, { width: 360, height: 640 }];
test('au téléphone, sur les vingt pages : la phrase, où chercher le bar, ce que fait Baromatch et le bouton sont au premier écran, même avec deux noms très longs', async ({ page: onglet }) => {
  test.setTimeout(150_000);
  const servies = new Map();
  await servir(onglet, servies, SOIR);
  for (const [pages, phrase] of [[await construire(SOIR), 'Fulham – Arsenal à 20:30'], [await construireAuxLongsNoms(SOIR), 'Nottingham Forest – Slovan Bratislava à 20:30']]) {
    for (const [chemin, html] of pages) servies.set(chemin, html);
    for (const chemin of CHEMINS) {
      await ouvrir(onglet, chemin, TELEPHONES[0]);
      for (const taille of TELEPHONES) {
        await onglet.setViewportSize(taille);
        const vu = await onglet.evaluate(() => {
          const boite = (choix) => document.querySelector(`.scene ${choix}`).getBoundingClientRect();
          const dansLEcran = ({ left, right, top, bottom }) => left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight;
          const papier = document.querySelector('.scene .papier');
          return {
            dit: papier.innerText,
            entiers: ['.papier', '.scene__verite', '.scene__phrase', '.scene__bouton'].filter((choix) => !dansLEcran(boite(choix))),
            coupes: [papier, ...papier.querySelectorAll('*')].filter((x) => getComputedStyle(x).display !== 'inline' && x.scrollWidth > x.clientWidth + 1).length,
            dansLOrdre: boite('.papier').bottom <= boite('.scene__verite').top && boite('.scene__verite').bottom <= boite('.scene__phrase').top && boite('.scene__phrase').bottom <= boite('.scene__bouton').top,
          };
        });
        const ou = `${chemin} ${taille.width} × ${taille.height}, ${phrase}`;
        expect(lisse(vu.dit), ou).toContain(phrase);
        expect(vu.entiers, `${ou} : au-dessous du premier écran`).toEqual([]);
        expect(vu.coupes, `${ou} : rien ne dépasse du papier`).toBe(0);
        expect(vu.dansLOrdre, `${ou} : rien ne se recouvre`).toBe(true);
      }
    }
  }
});

for (const [largeur, hauteur] of [[390, 844], [360, 640], [1366, 768]]) {
  test(`${largeur} × ${hauteur}, une connexion lente : quand Bricolage Grotesque remplace la police de secours, le papier, les deux phrases et le bouton restent où ils sont`, async ({ browser }) => {
    test.setTimeout(120_000);
    for (const [quand, pages, phrase] of [
      [SOIR, await construire(SOIR), 'Fulham – Arsenal à 20:30'],
      [SOIR, await construireAuxLongsNoms(SOIR), 'Nottingham Forest – Slovan Bratislava à 20:30'],
      [LENDEMAIN, await construire(LENDEMAIN), 'Paris FC – Le Havre dimanche 3 à 17:15'],
    ]) {
      const contexte = await browser.newContext({ viewport: { width: largeur, height: hauteur } });
      const onglet = await contexte.newPage();
      let arriver;
      const police = new Promise((resoudre) => { arriver = resoudre; });
      try {
        await servir(onglet, pages, quand);
        await onglet.route('**/fonts/*.woff2', async (route) => { await police; await route.fallback(); });
        await onglet.goto(`${ORIGINE}/regarder-le-match/paris/13e/`, { waitUntil: 'domcontentloaded' });
        await expect(onglet.locator('.scene .papier')).toContainText(phrase);
        const lire = () => onglet.evaluate(() => ({
          arrivee: [...document.fonts].some((f) => f.family === 'Bricolage Grotesque' && f.status === 'loaded'),
          boites: ['.papier', '.scene__verite', '.scene__phrase', '.scene__bouton'].map((q) => {
            const { top, height } = document.querySelector(`.scene ${q}`).getBoundingClientRect();
            return `${q} ${Math.round(top)} ${Math.round(height)}`;
          }),
        }));
        await expect.poll(() => onglet.evaluate(() => [...document.fonts].some((f) => f.family.startsWith('Bricolage repli') && f.status === 'loaded'))).toBe(true);
        const avant = await lire();
        expect(avant.arrivee, phrase).toBe(false);
        arriver();
        await expect.poll(async () => (await lire()).arrivee).toBe(true);
        await onglet.evaluate(() => document.fonts.ready);
        expect((await lire()).boites, phrase).toEqual(avant.boites);
      } finally {
        arriver();
        await contexte.close();
      }
    }
  });
}

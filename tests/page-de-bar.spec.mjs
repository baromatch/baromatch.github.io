// La page d’un bar publié (/bar/<slug>/, generateur/bar.mjs), mise en scène : la devanture en carton la nuit, le nom du
// bar imprimé sur l’enseigne et écrit en titre, son prochain match en affiche dans la vitrine, un seul bouton ambre ; puis
// ses soirées sur le papier, le jour d’abord et l’heure en grand, avec leurs places quand l’appli est ouverte. Un bar parti
// garde la même devanture, éteinte, sans son nom. Le scénario inventé (tests/donnees/scenario.json), le 23 octobre 2026.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple, contenuDuScenario, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { controlerLaPage } from '../generateur/controle.mjs';
import { largeurDAffiche } from '../generateur/ajuster.mjs';
import { lignesDeLEnseigne } from '../generateur/bar.mjs';

const portLibre = () => new Promise((resoudre) => {
  const s = createServer();
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resoudre(port)); });
});
const ZINC = '/bar/le-zinc-des-amis-paris-11/';
const COIN = '/bar/au-bon-coin-lyon-2/';
const contenu = contenuDuScenario();
const ouverte = { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: '' } } };
const lireLeScenario = () => JSON.parse(readFileSync(SCENARIO, 'utf8'));
const construit = async ({ brut = lireLeScenario(), avec = contenu, maintenant = MAINTENANT_DU_SCENARIO, anciens } = {}) => construireEnMemoire({
  brut, maintenant, racine, contenu: avec, anciens,
});
const pageDe = (site, chemin) => {
  const p = site.pages.find((x) => x.chemin === chemin);
  expect(p, chemin).toBeTruthy();
  return p;
};
const enseigneDe = (html) => [...(html.match(/<svg class="devanture__enseigne"[\s\S]*?<\/svg>/)?.[0] ?? '').matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1].replace(/\u00A0/g, ' '));
const boutons = (html) => [...html.matchAll(/<a class="scene__bouton" href="([^"]*)">([^<]*)<\/a>/g)].map((m) => [m[1], m[2].replace(/\u00A0/g, ' ')]);
const affiches = (html) => [...html.matchAll(/<(?:a|div) class="devanture__affiche j7"(?: href="([^"]*)")?>/g)].map((m) => m[1] ?? '');

test('la devanture porte le nom du bar, en titre et sur l’enseigne ; son prochain match est en affiche dans la vitrine', async () => {
  const site = await construit();
  const p = pageDe(site, ZINC);
  expect(p.contenu).toContain('<body class="carton p-bar">');
  expect(p.contenu).toContain('<link rel="stylesheet" href="/bar.css">');
  expect(p.contenu.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(p.contenu).toMatch(/<h1 class="regarder-titre titre__h bar__nom"><span class="aj [^"]+">Le Zinc des Amis<\/span><\/h1>/);
  expect(enseigneDe(p.contenu)).toEqual(['Le Zinc des Amis']);
  // La photo est la même pour tous : décorative, le nom est dit par le titre.
  expect(p.contenu).toMatch(/<picture aria-hidden="true"><source type="image\/avif" srcset="\/img\/carton\/devanture-800\.avif 800w, \/img\/carton\/devanture\.avif 1200w"/);
  // La première soirée qui se joue : PSG – Barça, le samedi ; son affiche mène à sa page.
  expect(affiches(p.contenu)).toEqual(['/matchs/psg-barca-2026-10-24/']);
  expect(p.contenu).toMatch(/<p class="scene__quand"><small>Prochaine soirée de match<\/small> <time datetime="2026-10-24T21:00:00\+02:00">Samedi 24 octobre · 21:00<\/time><\/p>/);
  expect(p.contenu).toContain('/deux-encres.css');
  // Un seul bouton ambre, et sous lui la ligne de l’accueil, telle quelle.
  expect(boutons(p.contenu)).toEqual([['/#attente', 'Me prévenir']]);
  expect(p.contenu.replace(/\u00A0/g, ' ')).toContain('<p class="scene__etat"><span>On t’écrit quand l’appli ouvre dans ta ville.</span> <span>Gratuite, en test sur iPhone et Android.</span></p>');
  expect(p.contenu).not.toContain('class="capsule"');
  expect(controlerLaPage(p)).toEqual([]);
});

test('les soirées : le jour d’abord, puis l’heure en grand, le match, sa compétition ; l’adresse en grand', async () => {
  const p = pageDe(await construit(), ZINC);
  const soirees = [...p.contenu.matchAll(/<li class="regarder-carte soiree" id="(soiree-[^"]+)">\n<p class="soiree__quand"><time datetime="([^"]+)"><span class="soiree__jour">([^<]+)<\/span> <span class="soiree__heure">([^<]+)<\/span><\/time><\/p>/g)].map((m) => [m[1], m[3].replace(/\u00A0/g, ' '), m[4]]);
  expect(soirees).toEqual([
    ['soiree-psg-barca-2026-10-24', 'Samedi 24 octobre', '21:00'],
    ['soiree-psg-ol-2026-10-25', 'Dimanche 25 octobre', '20:45'],
  ]);
  expect(p.contenu).toContain('<address class="adresse"><b>12 Rue Oberkampf</b><span class="visuellement-cache">, </span><span>75011 Paris</span></address>');
  // L’appli fermée : aucune place, aucun script des places.
  expect(p.contenu).not.toContain('regarder-carte__places');
  expect(p.contenu).not.toContain('places.js');
});

test('un match reporté ou annulé ne passe pas en affiche : c’est le suivant ; aucun match à venir, aucune affiche', async () => {
  const brut = lireLeScenario();
  for (const m of brut.matches.filter((x) => x.id.startsWith('m-psg-barca'))) m.status = 'POSTPONED';
  const p = pageDe(await construit({ brut }), ZINC);
  expect(affiches(p.contenu)).toEqual(['/matchs/psg-ol-2026-10-25/']);
  expect(p.contenu).toMatch(/<p class="regarder-carte__lieu">[^<]+ · <strong>Match reporté<\/strong><\/p>/);

  // Toutes reportées ou annulées : la tête de la page le dit, avec le match ; aucune affiche.
  for (const m of brut.matches) m.status = 'POSTPONED';
  const toutes = pageDe(await construit({ brut }), ZINC);
  expect(affiches(toutes.contenu)).toEqual([]);
  expect(toutes.contenu.replace(/\u00A0/g, ' ')).toContain('<p class="scene__quand">PSG – Barça : match reporté.</p>');

  const vide = pageDe(await construit(), COIN);
  expect(affiches(vide.contenu)).toEqual([]);
  expect(vide.contenu).toMatch(/<p class="scene__quand">Pas de soirée annoncée pour l’instant\.<\/p>/);
  expect(vide.contenu).not.toContain('/deux-encres.css');
  expect(enseigneDe(vide.contenu)).toEqual(['Au Bon Coin']);
});

test('un long nom tient sur l’enseigne, en deux lignes au plus, et dans la largeur du bandeau', () => {
  for (const nom of ['Le Kop', 'Le Zinc des Amis', 'La Brasserie du Stade et des Supporters Réunis', 'Wolverhamptonwanderersarena']) {
    const { lignes, taille } = lignesDeLEnseigne(nom);
    expect(lignes.length, nom).toBeLessThanOrEqual(2);
    expect(lignes.join(' '), nom).toBe(nom);
    expect(taille, nom).toBeLessThanOrEqual(104);
    for (const ligne of lignes) expect(largeurDAffiche(ligne) * taille, ligne).toBeLessThanOrEqual(901);
  }
  expect(lignesDeLEnseigne('La Brasserie du Stade et des Supporters Réunis').lignes).toHaveLength(2);
});

test('l’appli ouverte : le bouton garde la place, les soirées disent leurs places en mots, une soirée complète aussi', async () => {
  const brut = lireLeScenario();
  Object.assign(brut.matchNights.find((n) => n.id === 'n-zinc-psg-ol'), { remainingPlatformSeats: 0, isSoldOut: true, reservationsOpen: false });
  Object.assign(brut.matchNights.find((n) => n.id === 'n-zinc-barca'), { remainingPlatformSeats: 12, reservationsOpen: true });
  const p = pageDe(await construit({ brut, avec: ouverte }), ZINC);
  const texte = p.contenu.replace(/\u00A0/g, ' ');
  // Un seul magasin ouvert : le bouton y mène.
  expect(boutons(p.contenu)).toEqual([[ouverte.marque.appli.android, 'Réserve ta place dans l’appli']]);
  expect(texte).toContain('<p class="regarder-carte__places" data-jusqua="2026-10-23T11:00:00.000Z" data-sinon="Les places qui restent sont dans l’appli.">À 10:00, 12 places à réserver dans l’appli.</p>');
  expect(texte).toContain('<p class="regarder-carte__places">À 10:00, plus de place à réserver dans l’appli.</p>');
  expect(p.contenu).toContain('<script src="/places.js" defer></script>');
  expect(texte).toContain('<p class="regarder-note">Les places qui restent sont dans l’appli.</p>');
  expect(texte).toContain('<div id="garder">');
  expect(controlerLaPage(p, { mesure: { active: false } })).toEqual([]);
  // places.js reste réservé à « Ce soir » et à la page d’un bar.
  expect(controlerLaPage({ ...p, type: 'match' }).join()).toMatch(/un script autre que/);
  // Deux magasins : le bouton mène au bas des soirées, où ils sont tous les deux.
  const deux = { ...ouverte, marque: { ...ouverte.marque, appli: { ...ouverte.marque.appli, iphone: 'https://apps.apple.com/fr/app/baromatch/id1' } } };
  expect(boutons(pageDe(await construit({ brut, avec: deux }), ZINC).contenu)).toEqual([['#garder', 'Réserve ta place dans l’appli']]);
});

test('un bar parti : la même devanture, éteinte, l’enseigne nue ; rien de lui', async () => {
  const avant = await construit();
  const anciens = {
    matchs: [], adresses: {},
    bars: avant.pages.filter((p) => p.type === 'bar').map((p) => ({ slug: p.cle, ...p.memoire })),
  };
  const brut = lireLeScenario();
  brut.bars = brut.bars.filter((b) => b.id !== 'b-zinc');
  brut.matchNights = brut.matchNights.filter((n) => n.bar.id !== 'b-zinc');
  const p = pageDe(await construit({ brut, anciens }), ZINC);
  expect(p.contenu).toContain('<section class="scene scene--bar scene--parti">');
  expect(p.contenu).toContain('/img/carton/devanture-nuit.avif');
  expect(p.contenu).not.toMatch(/devanture\.(?:avif|webp)|devanture__enseigne|devanture__affiche|Zinc des|Oberkampf/);
  expect(boutons(p.contenu)).toEqual([]);
  expect(p.contenu.replace(/\u00A0/g, ' ')).toContain('<a href="/regarder-le-match/paris/">Où regarder le match à Paris</a>');
  expect(controlerLaPage(p)).toEqual([]);
});

// Dans le navigateur : le premier écran d’un téléphone et d’un petit ordinateur montre le bouton entier, rien ne dépasse de
// côté, à 320 px et texte à 200 % compris, et aucun mot d’un titre n’est coupé.
test('le premier écran montre le bouton ; rien ne dépasse, même texte à 200 %', async ({ browser }) => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'bar-'));
  const brut = lireLeScenario();
  brut.bars.find((b) => b.id === 'b-comptoir').name = 'La Brasserie du Stade et des Supporters Réunis';
  const fichier = path.join(dossier, 'long.json');
  writeFileSync(fichier, JSON.stringify(brut));
  const site = path.join(dossier, 'site');
  await construireLeSiteDExemple(site, { source: `scenario:${fichier}`, rendu: null });
  const serveur = await demarrerServeur(await portLibre(), -1, { dossier: site });
  try {
    const onglet = await browser.newPage();
    for (const chemin of [ZINC, '/bar/la-brasserie-du-stade-et-des-supporters-reunis-paris-10/', COIN]) {
      for (const [width, height, texte] of [[390, 664, 100], [1366, 768, 100], [320, 640, 100], [320, 640, 200]]) {
        await onglet.setViewportSize({ width, height });
        await onglet.goto(`${serveur.adresse}${chemin}`);
        if (texte !== 100) await onglet.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; }, texte);
        await onglet.evaluate(() => document.fonts.ready);
        const cas = `${chemin} ${width}×${height} à ${texte} %`;
        const bouton = await onglet.locator('.scene__bouton').boundingBox();
        if (texte === 100) expect(bouton.y + bouton.height, cas).toBeLessThanOrEqual(height);
        expect(await onglet.evaluate(() => document.documentElement.scrollWidth), cas).toBeLessThanOrEqual(width);
        // Un titre qui dépasse sa boîte, c’est un mot plus large qu’elle.
        expect(await onglet.evaluate(() => [...document.querySelectorAll('main h1, main h2')].filter((h) => h.scrollWidth > h.clientWidth + 1).map((h) => h.textContent)), cas).toEqual([]);
        // L’en-tête du site ne recouvre pas le haut de la page.
        const [tete, ou] = await Promise.all([onglet.locator('.entete').boundingBox(), onglet.locator('.bar__ou').boundingBox()]);
        expect(ou.y, cas).toBeGreaterThanOrEqual(tete.y + tete.height - 1);
      }
    }
    await onglet.close();
  } finally {
    await serveur.arreter();
    rmSync(dossier, { recursive: true, force: true });
  }
});

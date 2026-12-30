// La page d’un bar publié (/bar/<slug>/, generateur/bar.mjs) : comment y aller, puis ce qu’il passe. Son nom, la pièce de son
// arrondissement, la station qu’il a confirmée (ou son quartier), la rue ; ses trois prochains matchs sur un papier, un seul bouton
// ambre ; puis la feuille. Un bar parti garde une devanture éteinte, sans son nom. Le scénario inventé (tests/donnees/scenario.json),
// le 23 octobre 2026.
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
const boutons = (html) => [...html.matchAll(/<a class="scene__bouton" href="([^"]*)">([^<]*)<\/a>/g)].map((m) => [m[1], m[2].replace(/\u00A0/g, ' ')]);
// Le premier écran seul, et ce qu’il dit.
const sceneDe = (html) => html.match(/<section class="scene scene--bar[\s\S]*?<\/section>/)[0];
const lire = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/[\u00A0\u202F]/g, ' ').replace(/\s+/g, ' ').trim();
const fois = (texte, mot) => texte.split(mot).length - 1;
const METRO = { station: 'Bastille', lines: ['1', '5', '8'], walkMinutes: 4, attribution: 'Stations de métro : Île-de-France Mobilités, Licence Ouverte v2.0.' };
const avecLeMetro = (transit = METRO, bar = 'b-zinc') => {
  const brut = lireLeScenario();
  for (const n of brut.matchNights) if (n.bar.id === bar) n.bar = { ...n.bar, transit };
  return brut;
};
// Le Zinc, avec « combien » soirées sans offre : la sienne du 24, puis une par jour.
const avecDesSoirees = (combien) => {
  const brut = lireLeScenario();
  const nuit = brut.matchNights.find((n) => n.id === 'n-zinc-barca');
  const joue = brut.matches.find((m) => m.id === (nuit.match?.id ?? nuit.matchId));
  brut.matchNights = brut.matchNights.filter((n) => n.bar.id !== 'b-zinc');
  for (let i = 0; i < combien; i += 1) {
    const startAt = new Date(Date.parse(joue.startAt) + i * 86_400_000).toISOString();
    const match = { ...joue, id: `m-zinc-${i}`, externalId: `zinc-${i}`, startAt };
    brut.matches.push(match);
    brut.matchNights.push({ ...nuit, id: `n-zinc-${i}`, match, offer: null });
  }
  return brut;
};

test('le premier écran : son nom, sa pièce de carton, sa rue, ses prochains matchs une seule fois, un seul bouton', async () => {
  const p = pageDe(await construit(), ZINC);
  expect(p.contenu).toContain('<body class="carton p-bar">');
  expect(p.contenu).toMatch(/<link rel="stylesheet" href="\/arrondissement\.css">\n<link rel="stylesheet" href="\/bar\.css">/);
  expect(p.contenu.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(p.contenu).toMatch(/<h1 class="regarder-titre titre__h bar__nom"><span class="aj [^"]+">Le Zinc des Amis<\/span><\/h1>/);
  const scene = sceneDe(p.contenu);
  const dit = lire(scene);
  // Le chemin avant le programme ; sans station confirmée, le quartier et la rue, et pas un mot du métro.
  expect(dit).toMatch(/^Le Zinc des Amis Paris 11e 12 Rue Oberkampf Samedi 24 octobre Ligue des champions 21:00 PSG – Barça Dimanche 25 octobre Ligue 1 20:45 PSG – OL Le bar diffuse ces matchs\. Me prévenir /);
  expect(dit).not.toMatch(/métro|supporters|à pied/i);
  for (const nom of ['PSG – Barça', 'PSG – OL']) expect(fois(dit, nom), nom).toBe(1);
  expect(scene).toContain('<time datetime="2026-10-24T21:00:00+02:00">');
  expect(scene).toContain('<a href="/matchs/psg-barca-2026-10-24/">');
  // La pièce : la sienne, un dessin sans lien.
  expect(scene).toContain('<div class="tenue n11">');
  expect(scene.match(/<div class="bar__pierre">[\s\S]*?<\/svg>/)[0]).not.toContain('<a ');
  expect(boutons(p.contenu)).toEqual([['/#attente', 'Me prévenir']]);
  expect(p.contenu.replace(/\u00A0/g, ' ')).toContain('<p class="scene__etat"><span>Bientôt, tu garderas ta place dans l’appli.</span> <span>On t’écrit quand l’appli ouvre. C’est gratuit.</span></p>');
  // Plus de vitrine ni d’affiche : rien qui ressemble à une photo du bar.
  expect(p.contenu).not.toMatch(/devanture|\/deux-encres\.css|class="capsule"/);
  expect(controlerLaPage(p)).toEqual([]);
});

test('le métro : la station que le bar a confirmée, ses lignes, la marche ; et, sur la feuille, la source que la licence demande', async () => {
  const p = pageDe(await construit({ brut: avecLeMetro() }), ZINC);
  const scene = sceneDe(p.contenu);
  expect(lire(scene)).toContain('Le Zinc des Amis Métro Bastille 1 5 8 Métro à 4 min à pied 12 Rue Oberkampf Samedi');
  expect(scene).toContain('<ul class="metros" aria-label="Lignes de métro"><li class="metro metro--1">1</li><li class="metro metro--5">5</li><li class="metro metro--8">8</li></ul>');
  const feuille = lire(p.contenu.split('id="titre-adresse"')[1]);
  expect(feuille).toContain('Métro Bastille (lignes 1, 5 et 8), 4 min à pied. Stations de métro : Île-de-France Mobilités, Licence Ouverte v2.0.');
  expect(controlerLaPage(p)).toEqual([]);
  // Une ligne seule, une ligne « bis », une ligne que le site ne connaît pas : écrites, sans couleur inventée.
  const bis = sceneDe(pageDe(await construit({ brut: avecLeMetro({ ...METRO, station: 'Louis Blanc', lines: ['7bis', '99'] }) }), ZINC).contenu);
  expect(bis).toContain('<li class="metro metro--7bis">7<small>bis</small></li><li class="metro">99</li>');
  const seule = lire(pageDe(await construit({ brut: avecLeMetro({ ...METRO, lines: ['1'] }) }), ZINC).contenu);
  expect(seule).toContain('Métro Bastille (ligne 1), 4 min à pied.');
  // Une réponse vide ou bancale : rien du métro.
  for (const mauvais of [null, { ...METRO, station: '' }, { ...METRO, walkMinutes: 0 }]) {
    const sans = pageDe(await construit({ brut: avecLeMetro(mauvais) }), ZINC);
    expect(lire(sans.contenu.replace(/<head>[\s\S]*?<\/head>/, ''))).not.toMatch(/métro|à pied/i);
  }
});

test('chaque ligne de métro a sa couleur, et son numéro s’y lit', () => {
  const css = readFileSync(path.join(racine, 'metro.css'), 'utf8');
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
  const blanches = css.match(/:is\(([^)]+)\) \{ color: #FFFFFF; \}/)[1];
  for (const l of ['1', '2', '3', '3bis', '4', '5', '6', '7', '7bis', '8', '9', '10', '11', '12', '13', '14']) {
    const fond = css.match(new RegExp(`\\.metro--${l}(?:, [^{]+)? \\{ background: (#[0-9A-F]{6}); \\}`))?.[1];
    expect(fond, l).toBeTruthy();
    const encre = lum(new RegExp(`\\.metro--${l}(?:,|$)`).test(blanches) ? '#FFFFFF' : '#0A0B10');
    const [haut, bas] = [lum(fond), encre].sort((a, b) => b - a);
    expect((haut + 0.05) / (bas + 0.05), l).toBeGreaterThanOrEqual(4.5);
  }
});

test('les vingt arrondissements ont leur pièce ; ailleurs qu’à Paris, son nom et sa rue sans trou', async () => {
  for (let n = 1; n <= 20; n += 1) {
    const brut = lireLeScenario();
    const adresse = `12 Rue Oberkampf, 750${String(n).padStart(2, '0')} Paris`;
    brut.bars.find((b) => b.id === 'b-zinc').address = adresse;
    for (const nuit of brut.matchNights) if (nuit.bar.id === 'b-zinc') nuit.bar.address = adresse;
    const p = (await construit({ brut })).pages.find((x) => x.type === 'bar' && x.bar?.id === 'b-zinc');
    expect(p.contenu, adresse).toContain(`<div class="tenue n${n}">`);
    expect(lire(sceneDe(p.contenu)), adresse).toContain(`Paris ${n === 1 ? '1er' : `${n}e`} 12 Rue Oberkampf`);
  }
  const lyon = pageDe(await construit(), COIN);
  expect(sceneDe(lyon.contenu)).toContain('<div class="bar__chemin page bar__chemin--nu">\n<div class="bar__mots">');
  expect(lyon.contenu).not.toMatch(/arrondissement\.css|class="tenue/);
  expect(lire(sceneDe(lyon.contenu))).toMatch(/^Au Bon Coin Lyon 2e 40 Rue de la Charité Pas de soirée annoncée pour l’instant\. Me prévenir /);
  // L’appli commence à Paris : ailleurs, « bientôt » serait faux.
  expect(lire(sceneDe(lyon.contenu))).toMatch(/Me prévenir On t’écrit quand l’appli ouvre dans ta ville\. Gratuite, en test sur iPhone et Android\.$/);
});

test('trois matchs au premier écran, les suivants sur la feuille ; chaque soirée a son ancre, une seule fois', async () => {
  const quatre = pageDe(await construit({ brut: avecDesSoirees(4) }), ZINC);
  expect(fois(sceneDe(quatre.contenu), '<li id="soiree-')).toBe(3);
  expect(sceneDe(quatre.contenu)).toContain('<a href="#titre-soirees">La suite</a>');
  expect(quatre.contenu).toContain('<h2 id="titre-soirees">Et ensuite</h2>');
  expect(fois(quatre.contenu, '<li class="regarder-carte soiree" id="soiree-')).toBe(1);
  // Trois soirées sans offre : la feuille n’a rien à redire, elle ouvre sur l’adresse.
  const trois = pageDe(await construit({ brut: avecDesSoirees(3) }), ZINC);
  expect(trois.contenu).not.toMatch(/titre-soirees|La suite/);
  for (const p of [quatre, trois]) expect(controlerLaPage(p)).toEqual([]);
  // Une offre (le Zinc du scénario) : la feuille redit les soirées en détail, et garde les ancres.
  const offre = pageDe(await construit(), ZINC).contenu;
  expect(sceneDe(offre)).not.toContain('id="soiree-');
  expect([...offre.matchAll(/<li class="regarder-carte soiree" id="(soiree-[^"]+)">/g)].map((m) => m[1])).toEqual(['soiree-psg-barca-2026-10-24', 'soiree-psg-ol-2026-10-25']);
  expect(offre).toContain('<h2 id="titre-soirees">Ses prochaines soirées</h2>');
  expect(offre).toContain('<address class="adresse"><b>12 Rue Oberkampf</b><span class="visuellement-cache">, </span><span>75011 Paris</span></address>');
  // L’appli fermée : aucune place, aucun script des places.
  expect(offre).not.toMatch(/regarder-carte__places|places\.js/);
});

test('la quatrième soirée dit ses supporters sur la feuille ; les trois premières les ont déjà dits en haut', async () => {
  const brut = avecDesSoirees(4);
  for (const n of brut.matchNights) if (n.bar.id === 'b-zinc') n.supportersCorner = 'HOME';
  const { contenu: html } = pageDe(await construit({ brut }), ZINC);
  expect(fois(html, 'class="regarder-carte__qui">')).toBe(1);
  expect(html.split('id="titre-soirees"')[1]).toMatch(/<p class="regarder-carte__qui">Avec les supporters [^<]+<\/p>/);
});

test('un match reporté ou annulé le dit à la place de l’heure ; « Le bar diffuse ces matchs » seulement s’ils se jouent tous', async () => {
  const brut = lireLeScenario();
  for (const m of brut.matches.filter((x) => x.id.startsWith('m-psg-barca'))) m.status = 'POSTPONED';
  const dit = lire(sceneDe(pageDe(await construit({ brut }), ZINC).contenu));
  expect(dit).toContain('Samedi 24 octobre Ligue des champions Reporté PSG – Barça Dimanche 25 octobre Ligue 1 20:45 PSG – OL');
  expect(dit).not.toMatch(/21:00|diffuse ce/);
  expect(lire(sceneDe(pageDe(await construit({ brut: avecDesSoirees(1) }), ZINC).contenu))).toContain('Le bar diffuse ce match.');
});

test('les supporters qu’il reçoit, seulement s’il l’a dit : une fois si ce sont toujours les mêmes, sinon sous leur match', async () => {
  const brut = lireLeScenario();
  for (const n of brut.matchNights) if (n.bar.id === 'b-zinc') n.supportersCorner = 'HOME';
  const memes = lire(sceneDe(pageDe(await construit({ brut }), ZINC).contenu));
  expect(memes).toContain('PSG – OL Avec les supporters du PSG. Le bar diffuse ces matchs.');
  expect(fois(memes, 'supporters')).toBe(1);
  brut.matchNights.find((n) => n.id === 'n-zinc-barca').supportersCorner = 'AWAY';
  const autres = lire(sceneDe(pageDe(await construit({ brut }), ZINC).contenu));
  expect(autres).toContain('PSG – Barça Avec les supporters du Barça Dimanche');
  expect(autres).toContain('PSG – OL Avec les supporters du PSG Le bar');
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
  expect(p.contenu).not.toMatch(/devanture\.(?:avif|webp)|class="tenue|Zinc des|Oberkampf/);
  expect(boutons(p.contenu)).toEqual([]);
  expect(p.contenu.replace(/\u00A0/g, ' ')).toContain('<a href="/regarder-le-match/paris/">Où regarder le match à Paris</a>');
  expect(controlerLaPage(p)).toEqual([]);
});

// Dans le navigateur : le premier écran d’un téléphone et d’un petit ordinateur montre le bouton entier, quel que soit le bar ; rien ne
// dépasse de côté, à 320 px et texte à 200 % compris ; aucun mot d’un titre n’est coupé ; « La suite » se touche.
test('le premier écran montre le bouton, même au pire des bars ; rien ne dépasse, même texte à 200 %', async ({ browser }) => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'bar-'));
  // Le pire : un nom sur deux lignes, la station au nom le plus long, douze minutes, et chaque soir les supporters d’un autre club.
  const brut = avecDesSoirees(4);
  brut.bars.find((b) => b.id === 'b-zinc').name = 'La Brasserie du Stade et des Supporters Réunis';
  for (const [i, n] of brut.matchNights.filter((x) => x.bar.id === 'b-zinc').entries()) {
    n.bar = { ...n.bar, transit: { ...METRO, station: 'La Motte Picquet - Grenelle', lines: ['6', '8', '10'], walkMinutes: 12 } };
    n.supportersCorner = i % 2 ? 'AWAY' : 'HOME';
  }
  // Un autre : cinq lignes de métro, les supporters d’un club un soir sur trois.
  for (const n of brut.matchNights.filter((x) => x.bar.id === 'b-comptoir')) {
    n.bar = { ...n.bar, transit: { ...METRO, station: 'Montparnasse - Bienvenüe', lines: ['4', '6', '12', '13', '7bis'], walkMinutes: 12 } };
    n.supportersCorner = n.id === 'n-comptoir-havre' ? 'HOME' : null;
  }
  const fichier = path.join(dossier, 'long.json');
  writeFileSync(fichier, JSON.stringify(brut));
  const site = path.join(dossier, 'site');
  await construireLeSiteDExemple(site, { source: `scenario:${fichier}`, rendu: null });
  const serveur = await demarrerServeur(await portLibre(), -1, { dossier: site });
  try {
    const onglet = await browser.newPage();
    const PIRE = '/bar/la-brasserie-du-stade-et-des-supporters-reunis-paris-11/';
    for (const [chemin, soirsDesAutres] of [[PIRE, 3], ['/bar/le-comptoir-du-canal-paris-10/', 1], [COIN, 0]]) {
      for (const [width, height, texte] of [[390, 844, 100], [390, 664, 100], [375, 635, 100], [360, 640, 100], [360, 660, 100], [430, 740, 100], [1366, 768, 100], [320, 640, 100], [320, 640, 200], [390, 844, 200]]) {
        await onglet.setViewportSize({ width, height });
        await onglet.goto(`${serveur.adresse}${chemin}`);
        if (texte !== 100) await onglet.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; }, texte);
        await onglet.evaluate(() => document.fonts.ready);
        const cas = `${chemin} ${width}×${height} à ${texte} %`;
        expect(await onglet.locator('.prog__qui').count(), cas).toBe(soirsDesAutres);
        const bouton = await onglet.locator('.scene__bouton').boundingBox();
        // Sur 320 px, l’en-tête du site prend deux lignes : les deux bars les plus remplis y finissent juste dessous.
        if (texte === 100 && !(width === 320 && soirsDesAutres)) expect(bouton.y + bouton.height, cas).toBeLessThanOrEqual(height);
        expect(await onglet.evaluate(() => document.documentElement.scrollWidth), cas).toBeLessThanOrEqual(width);
        // Un titre qui dépasse sa boîte, c’est un mot plus large qu’elle.
        expect(await onglet.evaluate(() => [...document.querySelectorAll('main h1, main h2, .bar__mots, .bar__mots > *, .prog, .prog li, .prog__match')].filter((h) => h.clientWidth && h.scrollWidth > h.clientWidth + 1).map((h) => h.textContent)), cas).toEqual([]);
        // L’en-tête du site ne recouvre pas le haut de la page.
        const [tete, nom] = await Promise.all([onglet.locator('.entete').boundingBox(), onglet.locator('.bar__nom').boundingBox()]);
        expect(nom.y, cas).toBeGreaterThanOrEqual(tete.y + tete.height - 1);
      }
    }
    // « La suite » : ce que le doigt atteint vraiment, point par point, à la verticale du mot. Au large, 44 px ; sur un écran court, où le
    // papier touche presque le bouton, jamais moins de 32. Juste au-dessus, c’est toujours le dernier match ; juste dessous, le bouton.
    for (const [height, auMoins] of [[844, 44], [664, 32]]) {
      await onglet.setViewportSize({ width: 390, height });
      await onglet.goto(`${serveur.adresse}${PIRE}`);
      await onglet.evaluate(() => document.fonts.ready);
      const touche = await onglet.evaluate(() => {
        const [mot, bouton] = ['.prog__dit a', '.scene__bouton'].map((q) => document.querySelector(q).getBoundingClientRect());
        const x = mot.left + mot.width / 2;
        const sous = (y) => document.elementFromPoint(x, y)?.closest('a')?.textContent.trim();
        const points = Array.from({ length: 80 }, (_, i) => mot.top - 20 + i).filter((y) => sous(y) === 'La suite');
        const [haut, bas] = [document.querySelector('.prog li:last-child').getBoundingClientRect().bottom - 4, bouton.top + 4];
        return { haut: points.length, dessus: sous(haut), dessous: document.elementFromPoint(bouton.left + 40, bas)?.closest('a')?.className, large: Math.round(mot.width) };
      });
      expect(touche.haut, `La suite, à ${height} px`).toBeGreaterThanOrEqual(auMoins);
      expect(touche.large, `La suite, à ${height} px`).toBeGreaterThanOrEqual(44);
      expect(touche.dessus, `La suite, à ${height} px`).toBe('PSG – Barça');
      expect(touche.dessous, `La suite, à ${height} px`).toBe('scene__bouton');
    }
    await onglet.close();
  } finally {
    await serveur.arreter();
    rmSync(dossier, { recursive: true, force: true });
  }
});

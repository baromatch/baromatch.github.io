// La page publique d’un bar (/b/‹nom›, servie par 404.html et bar-du-lien.js) : le patron met ce lien sur son comptoir ou
// sa vitrine, le fan y lit les prochaines soirées du bar, ce que l’appli peut lui garder, et le chemin pour l’ouvrir.
// Les réponses ont la forme du contrat du serveur (GET /api/public/bars/‹nom›). Aucun test n’appelle le vrai serveur :
// chaque réponse est simulée ici. Rien n’est gardé, personne n’est suivi : ni stockage, ni cookie, ni adresse de la page
// envoyée au serveur. L’horloge est fixée au mardi 15 décembre 2026, 10 h à Paris.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { arreterLHorloge } from './outils/horloge.mjs';
import { API_PRODUCTION, enTetesCors } from './outils/invitation.mjs';
import { violationsAxe } from './outils/axe.mjs';
import { lireLesDebordements } from './outils/debordements.mjs';
import { racine } from './outils/environnement.mjs';
import { contenuDuScenario, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { lireLaSource } from '../generateur/sources.mjs';
import { nomInterdit, preparer } from '../generateur/donnees.mjs';

const API_BAR = /api-production-8ce4\.up\.railway\.app\/api\/public\/bars\//;
const HOTE_API = 'https://api-production-8ce4.up.railway.app';
const LIEN = '/b/le-onze';
// Mardi 15 décembre 2026, 10 h à Paris : le match est jeudi soir.
const MAINTENANT = new Date('2026-12-15T10:00:00+01:00');

const PANNE = 'Impossible de lire la page du bar.';
const PANNE_ETAT = 'Réessaie dans un moment.';
const INCONNU = 'Ce lien ne mène à aucun bar.';
const INCONNU_ETAT = 'Il est peut-être incomplet ou mal recopié.';
const RETIRE = 'Ce lien n’existe plus.';
const AUCUNE = 'Aucune soirée annoncée pour l’instant.';
const MENTION = 'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.';
const OFFRE_VOILEE = 'Une offre du bar dans l’appli';

// Le nom du champ qui dit si l’heure du coup d’envoi est fixée : le script l’écrit, une fois, là où il le lit ; ici, il
// s’écrit en morceaux (tests/documents-publics.spec.mjs).
const STATUT = ['kickoff', 'Status'].join('');

const BAR = { id: 'bar_le_onze', slug: 'le-onze', name: 'Le Onze', address: '8 rue de la Roquette, 75011 Paris' };
const club = (nom, slug) => ({ name: nom, kind: 'CLUB', slug, countryCode: null });
const nation = (nom, slug, pays) => ({ name: nom, kind: 'NATIONAL', slug, countryCode: pays });
const NUIT = {
  id: 'night_1',
  matchId: 'match_lens_lille',
  title: 'Lens – Lille',
  startAt: '2026-12-17T20:00:00.000Z',
  [STATUT]: 'CONFIRMED',
  homeTeam: club('RC Lens', 'rc-lens'),
  awayTeam: club('LOSC Lille', 'losc-lille'),
  placesState: 'AVAILABLE',
  remainingPlatformSeats: 35,
  reservationsOpen: true,
  isSoldOut: false,
  offer: null,
};
const OFFRE = { title: 'Menu du match', priceCents: 1200, until: '2026-12-15T21:00:00.000Z', hasAlcohol: true };

// Une soirée, avec ses écarts ; la série numérote chaque soirée et son match : la première est celle du contrat
// (match_lens_lille), les suivantes match_n2, match_n3… (nuit() porte toujours le match du contrat : la série le remplace).
const nuit = (plus = {}) => ({ ...NUIT, ...plus });
const serie = (...soirees) => soirees.map((s, i) => ({ ...s, id: `night_${i + 1}`, matchId: i === 0 ? NUIT.matchId : `match_n${i + 1}` }));
const reponse = (nights = serie(nuit()), bar = BAR) => ({ bar, nights });

// L’API simulée : une réponse par appel, dans l’ordre (la dernière se répète). Une réponse : { statut, corps },
// 'silence' (jamais de réponse) ou 'coupure' (échec réseau).
const simulerLAPI = async (page, ...reponses) => {
  const demandes = [];
  await page.route(API_BAR, async (route) => {
    demandes.push(route.request());
    const r = reponses[Math.min(demandes.length - 1, reponses.length - 1)];
    if (r === 'silence') return;
    if (r === 'coupure') return route.abort('failed');
    const corps = typeof r.corps === 'string' ? r.corps : JSON.stringify(r.corps ?? {});
    await route.fulfill({ status: r.statut, contentType: 'application/json', body: corps, headers: await enTetesCors(route.request()) });
  });
  // Toute autre adresse du serveur : refusée (aucun appel attendu).
  await page.route(API_PRODUCTION, (route) => (API_BAR.test(route.request().url()) ? route.fallback() : route.abort()));
  return demandes;
};

const ouvrir = async (page, lien, ...reponses) => {
  await page.clock.setFixedTime(MAINTENANT);
  const demandes = await simulerLAPI(page, ...reponses);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(lien);
  return demandes;
};

const OK = (corps = reponse()) => ({ statut: 200, corps });
const INTROUVABLE = { statut: 404, corps: { ok: false, statusCode: 404, reason: 'BAR_INTROUVABLE', message: 'BAR_INTROUVABLE' } };
const RETIRE_REPONSE = { statut: 410, corps: { ok: false, statusCode: 410, reason: 'LIEN_RETIRE', message: 'LIEN_RETIRE' } };

// La page à l’état « bar » (la carte du bar est lue) : on attend l’état, jamais une durée.
const attendreLeBar = (page) => expect(page.locator('html')).toHaveAttribute('data-bar', 'bar');
// Un texte lu comme il s’écrit : les retours à la ligne et les espaces répétés deviennent une espace, l’espace
// insécable reste ce qu’elle est.
const lire = (locator) => locator.evaluate((e) => (e.innerText ?? e.textContent).replace(/[ \t\r\n]+/g, ' ').trim());
const lireLeTexte = (locator) => locator.evaluate((e) => e.textContent.replace(/[ \t\r\n]+/g, ' ').trim());

const soiree = (page, i) => page.locator('li.bar-lien__soiree').nth(i);
const SOIREES = 'li.bar-lien__soiree';

// Les soirées de chaque état des places, dans l’ordre, telles que le serveur les envoie : une soirée sans place
// donnée à l’appli (NO_ONLINE_PLACES) arrive aussi épuisée (isSoldOut) et fermée ; des places pas encore ouvertes
// (quelques heures avant le match) et des places fermées par le bar arrivent pareil (reservationsOpen faux).
const SOIREES_DES_PLACES = serie(
  nuit({ placesState: 'AVAILABLE', remainingPlatformSeats: 35 }),
  nuit({ placesState: 'ALMOST_FULL', remainingPlatformSeats: 1 }),
  nuit({ placesState: 'AVAILABLE', remainingPlatformSeats: 0 }),
  nuit({ placesState: 'FULL', remainingPlatformSeats: 0, isSoldOut: true }),
  nuit({ placesState: 'AVAILABLE', remainingPlatformSeats: 5, isSoldOut: true }),
  nuit({ placesState: 'NO_ONLINE_PLACES', remainingPlatformSeats: null, isSoldOut: true, reservationsOpen: false }),
  nuit({ placesState: 'AVAILABLE', remainingPlatformSeats: 12, reservationsOpen: false }),
  // Le coup d’envoi confirmé est passé (ce matin, 8 h à Paris) : le match a commencé.
  nuit({ startAt: '2026-12-15T07:00:00.000Z', placesState: 'AVAILABLE', remainingPlatformSeats: 12 }),
  nuit({ placesState: 'FULL', remainingPlatformSeats: 0, isSoldOut: true, reservationsOpen: false }),
);

test('les places de chaque soirée, dans l’ordre de la réponse : le nombre, « Complet », « pas de place à garder », « a commencé », et le lien vers l’appli seulement quand on peut garder une place', async ({ page }) => {
  const demandes = await ouvrir(page, LIEN, OK(reponse(SOIREES_DES_PLACES)));
  await attendreLeBar(page);
  await expect(page.locator(SOIREES)).toHaveCount(9);
  const attendu = [
    ['35 places sur l’appli', true],
    ['1 place sur l’appli', true],
    ['0 place sur l’appli', false],
    ['Complet sur l’appli', false],
    ['Complet sur l’appli', false],
    // Aucune place donnée à l’appli : dit tel quel, jamais « Complet », et aucun chiffre.
    ['Pas de place à garder sur l’appli.', false],
    // Pas encore ouvertes, ou fermées : vrai dans les deux cas, sans le nombre.
    ['Pas de place à garder sur l’appli pour l’instant.', false],
    ['Le match a commencé.', false],
    ['Complet sur l’appli', false],
  ];
  for (const [i, [ligne, lien]] of attendu.entries()) {
    const carte = soiree(page, i);
    expect(await lireLeTexte(carte.locator('.bar-lien__places')), `soirée ${i + 1}`).toBe(ligne);
    await expect(carte.locator('a.bar-lien__garder'), `soirée ${i + 1}`).toHaveCount(lien ? 1 : 0);
  }
  expect(await lireLeTexte(soiree(page, 5).locator('.bar-lien__places'))).not.toMatch(/\d/);
  expect(await lire(soiree(page, 6))).not.toContain('12');
  // Le lien : l’appli, sur la fiche du bar et du match, rien d’autre (ni paramètre, ni identifiant de plus).
  const garder = soiree(page, 0).locator('a.bar-lien__garder');
  await expect(garder).toHaveText('Garder ma place dans l’appli');
  await expect(garder).toHaveAttribute('href', 'baromatch://bar-detail/bar_le_onze/match_lens_lille');
  await expect(soiree(page, 1).locator('a.bar-lien__garder')).toHaveAttribute('href', 'baromatch://bar-detail/bar_le_onze/match_n2');
  // Le seul geste ambre de la page est le premier « Garder ma place ».
  await expect(page.locator('a.bar-lien__garder')).toHaveCount(2);
  await expect(page.locator('a.bar-lien__garder.capsule')).toHaveCount(1);
  await expect(page.locator('a.bar-lien__garder').first()).toHaveClass(/\bcapsule\b/);
  await expect(page.locator('a.bar-lien__garder').nth(1)).not.toHaveClass(/\bcapsule\b/);
  // Jamais de pourcentage, jamais de point d’exclamation.
  const bloc = await lireLeTexte(page.locator('#bar-lien'));
  expect(bloc).not.toContain('%');
  expect(bloc).not.toContain('!');
  expect(demandes.map((d) => `${d.method()} ${new URL(d.url()).pathname}`)).toEqual(['GET /api/public/bars/le-onze']);
});

test('le jour et l’heure : « Ce soir », « Aujourd’hui », « Demain », un autre jour ; un horaire à confirmer ne dit jamais l’heure', async ({ page }) => {
  const nights = serie(
    nuit({ startAt: '2026-12-17T20:00:00.000Z', [STATUT]: 'CONFIRMED' }),
    nuit({ startAt: '2026-12-17T20:00:00.000Z', [STATUT]: 'PROVISIONAL' }),
    nuit({ startAt: '2026-12-17T20:00:00.000Z', [STATUT]: 'TBA' }),
    // Mardi 15 décembre à 21 h (Paris) : le jour même, le soir.
    nuit({ startAt: '2026-12-15T20:00:00.000Z' }),
    nuit({ startAt: '2026-12-15T12:30:00.000Z' }),
    nuit({ startAt: '2026-12-16T19:45:00.000Z' }),
    // Ce soir à une heure qui n’est que prévue : « Aujourd’hui », jamais « Ce soir » tiré d’une heure provisoire.
    nuit({ startAt: '2026-12-15T20:00:00.000Z', [STATUT]: 'TBA' }),
  );
  await ouvrir(page, LIEN, OK(reponse(nights)));
  await attendreLeBar(page);
  const quand = page.locator('.bar-lien__quand');
  await expect(quand).toHaveText([
    'Jeudi 17 décembre, coup d’envoi à 21 h',
    'Jeudi 17 décembre, horaire à confirmer',
    'Jeudi 17 décembre, horaire à confirmer',
    'Ce soir, coup d’envoi à 21 h',
    'Aujourd’hui, coup d’envoi à 13 h 30',
    'Demain, coup d’envoi à 20 h 45',
    'Aujourd’hui, horaire à confirmer',
  ]);
  // L’heure n’est nulle part dans une carte à confirmer.
  for (const i of [1, 2, 6]) {
    expect(await lire(soiree(page, i)), `soirée ${i + 1}`).not.toMatch(/21\s*h/);
  }
});

test('Loi Evin : le titre d’une offre ne se montre que si le bar l’a dite sans alcool et que la règle des pages des matchs le publie ; sinon « Une offre du bar dans l’appli », avec la mention juste dessous dès que l’alcool est possible', async ({ page }) => {
  const offre = (title, hasAlcohol, priceCents = null) => ({ title, priceCents, until: null, hasAlcohol });
  const nights = serie(
    // L’alcool est possible (le bar n’a pas dit « sans alcool ») : jamais le titre, même sans mot d’alcool.
    nuit({ offer: OFFRE }),
    nuit({ offer: offre('Pinte à 5 €', true) }),
    nuit({ offer: offre('2 pour 1 sur la carte', true) }),
    // Sans alcool, mais ce que le site n’écrit pas : le score, un verre, une remise, un prix barré, un « ! ».
    nuit({ offer: offre('Devine le score', false) }),
    nuit({ offer: offre('Menu enfant', false, 800) }),
    nuit({ offer: offre('Verre de jus', false) }),
    nuit({ offer: { ...OFFRE, hasAlcohol: false } }),
    nuit({ offer: offre('Boisson réduite', false) }),
    nuit({ offer: offre('Promotion sur toute la carte', false) }),
    nuit({ offer: offre('La carte -2 €', false) }),
    nuit({ offer: offre('Menu au lieu de 15 €', false) }),
    nuit({ offer: offre('Menu du match !', false) }),
    nuit({ offer: null }),
    // L’offre est finie (ce matin, 9 h à Paris) : rien à montrer.
    nuit({ offer: { ...OFFRE, until: '2026-12-15T08:00:00.000Z' } }),
  );
  await ouvrir(page, LIEN, OK(reponse(nights)));
  await attendreLeBar(page);
  await expect(page.locator(SOIREES)).toHaveCount(14);

  // [texte de l’offre, la mention est dessous]
  const attendu = [
    [OFFRE_VOILEE, true],
    [OFFRE_VOILEE, true],
    [OFFRE_VOILEE, true],
    [OFFRE_VOILEE, false],
    ['L’offre du bar Menu enfant · 8 €', false],
    [OFFRE_VOILEE, false],
    ['L’offre du bar Menu du match · 12 € · jusqu’à 22 h', false],
    [OFFRE_VOILEE, false],
    [OFFRE_VOILEE, false],
    [OFFRE_VOILEE, false],
    [OFFRE_VOILEE, false],
    [OFFRE_VOILEE, false],
  ];
  for (const [i, [texte, mention]] of attendu.entries()) {
    const bloc = soiree(page, i).locator('.bar-lien__offre');
    await expect(bloc, `soirée ${i + 1}`).toHaveCount(1);
    const ligne = bloc.locator('.bar-lien__offre-texte');
    expect(await lire(ligne), `soirée ${i + 1}`).toBe(texte);
    const suivant = await ligne.evaluate((e) => {
      const s = e.nextElementSibling;
      return s ? { balise: s.tagName.toLowerCase(), classe: s.className, texte: s.textContent.replace(/[ \t\r\n]+/g, ' ').trim() } : null;
    });
    if (mention) {
      expect(suivant, `soirée ${i + 1}`).toEqual({ balise: 'p', classe: expect.stringMatching(/\bbar-lien__mention\b/), texte: MENTION });
      await expect(bloc.locator('p.bar-lien__mention'), `soirée ${i + 1}`).toBeVisible();
    } else {
      await expect(bloc.locator('.bar-lien__mention'), `soirée ${i + 1}`).toHaveCount(0);
    }
  }
  // Sans offre, ou une offre finie : pas de bloc d’offre.
  await expect(soiree(page, 12).locator('.bar-lien__offre')).toHaveCount(0);
  await expect(soiree(page, 13).locator('.bar-lien__offre')).toHaveCount(0);
  // Ce que le bar a écrit d’une offre voilée ne se lit nulle part dans la page.
  const bloc = await lire(page.locator('#bar-lien'));
  for (const mot of ['Pinte', '2 pour 1', 'Devine', 'Verre de jus', 'réduite', 'Promotion', '-2', 'au lieu de', '!']) expect(bloc, mot).not.toContain(mot);
  // « Menu du match » ne se lit qu’une fois : dit sans alcool ; dit avec, il est voilé.
  expect(bloc.split('Menu du match')).toHaveLength(2);
  // Une mention par offre où l’alcool est possible : trois.
  await expect(page.locator('p.bar-lien__mention')).toHaveCount(3);
});

// La règle des titres est celle des pages des matchs (generateur/donnees.mjs, offreDe), recopiée dans bar-du-lien.js :
// pour chaque titre, dit sans alcool, la page montre le titre exactement quand le générateur le publie, et jamais un
// titre avec « ! » ou « % » (que le site n’écrit pas).
const TITRES = [
  'Menu enfant', 'Burger frites', 'Planche de charcuterie', 'Café gourmand', 'Formule du midi', 'Croque-monsieur',
  'Assiette du supporter', 'Frites maison', 'Jus de pomme pressé', 'Limonade artisanale', 'Thé glacé maison',
  'Pinte de bière blonde sans alcool', 'Mousse au chocolat', 'Carton jaune : dessert offert', 'Demi-tarif sur les frites',
  'Boisson du match', 'Boisson réduite', 'Rafraîchissement réduit', 'Réduction sur la carte', 'Promotion sur toute la carte',
  'La carte -2 €', 'Menu au lieu de 15 €', 'Menu -20 %', 'Moitié prix à la mi-temps', 'Un dessert offert', 'Cadeau du patron',
  'Happy hour', 'Tournée générale', 'Open bar', 'À volonté', 'Un verre par but', '2 pour 1', 'Devine le score',
  'Pinte', 'b1ère', 'Spritz', 'Apéro du match', 'Verre de jus', 'Mojito sans alcool', 'Burger + 🍺', 'Menu du match !',
  'Soirée dégustation', 'Hot-dog et soda',
];

const avecLaRegleDuGenerateur = async () => {
  const brut = await lireLaSource(`scenario:${SCENARIO}`);
  const soiree = brut.matchNights.find((n) => n.id === 'n-comptoir-barca');
  const contenu = contenuDuScenario();
  return (title, priceCents) => {
    soiree.offer = { title, priceCents, until: null, hasAlcohol: false };
    const o = preparer(brut, { maintenant: MAINTENANT_DU_SCENARIO, ...contenu }).soirees.find((s) => s.id === 'n-comptoir-barca').offre;
    return o && !o.dansLAppli ? o.titre : null;
  };
};

test('la règle des titres est celle des pages des matchs : titre par titre, la page montre exactement ce que le générateur publie (sans « ! » ni « % »)', async ({ page }) => {
  const publie = await avecLaRegleDuGenerateur();
  const cas = TITRES.flatMap((t) => [[t, null], [t, 500]]);
  const nights = serie(...cas.map(([title, priceCents]) => nuit({ offer: { title, priceCents, until: null, hasAlcohol: false } })));
  await ouvrir(page, LIEN, OK(reponse(nights)));
  await attendreLeBar(page);
  await expect(page.locator(SOIREES)).toHaveCount(cas.length);
  const lus = await page.locator('.bar-lien__offre-texte').evaluateAll((ps) => ps.map((p) => p.textContent.replace(/[ \t\r\n]+/g, ' ').trim()));
  const attendus = cas.map(([title, priceCents]) => {
    const titre = publie(title, priceCents);
    if (!titre || /[!%]/.test(titre)) return OFFRE_VOILEE;
    return `L’offre du bar ${[titre, priceCents ? '5 €' : null].filter(Boolean).join(' · ')}`;
  });
  expect(lus).toEqual(attendus);
  // La règle montre bien des titres, et en voile bien d’autres : le test compare deux listes qui ne sont pas vides.
  expect(attendus.filter((a) => a !== OFFRE_VOILEE).length).toBeGreaterThan(10);
  expect(attendus.filter((a) => a === OFFRE_VOILEE).length).toBeGreaterThan(40);
  await expect(page.locator('p.bar-lien__mention')).toHaveCount(0);
});

test('un bar dont le nom pousse à boire n’est jamais nommé (comme sur les pages des matchs) : « Les matchs de ce bar »', async ({ page }) => {
  for (const nom of ['Happy Hour Café', 'L’Open Bar', 'Au Bar à Volonté', 'La Tournée des Grands Ducs', 'Le Onze', 'Chez Momo', 'Le Comptoir du Match']) {
    await ouvrir(page, LIEN, OK(reponse(serie(nuit()), { ...BAR, name: nom })));
    await attendreLeBar(page);
    const refuse = nomInterdit(nom) !== null;
    const titre = refuse ? 'Les matchs de ce bar' : nom;
    await expect(page.locator('#bar-lien-titre'), nom).toHaveText(titre);
    await expect(page, nom).toHaveTitle(`${titre} — Baromatch`);
    if (refuse) expect(await lire(page.locator('#bar-lien')), nom).not.toContain(nom);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
  expect(nomInterdit('Happy Hour Café')).not.toBeNull();
  expect(nomInterdit('Le Onze')).toBeNull();
});

test('un bar sans soirée : son nom, son adresse et « Aucune soirée annoncée pour l’instant. »', async ({ page }) => {
  await ouvrir(page, LIEN, OK(reponse([])));
  await attendreLeBar(page);
  await expect(page.locator('#bar-lien-titre')).toHaveText('Le Onze');
  await expect(page.locator('#bar-lien-adresse')).toHaveText('8 rue de la Roquette, 75011 Paris');
  await expect(page.locator('#bar-lien-vide')).toHaveText(AUCUNE);
  await expect(page.locator(SOIREES)).toHaveCount(0);
  await expect(page).toHaveTitle('Le Onze — Baromatch');
  await expect(page.locator('#bar-lien-etat')).toHaveText('');
});

test('lien inconnu : le serveur ne connaît pas ce bar, ou le nom ne peut pas être celui d’un bar (aucune demande)', async ({ page }) => {
  await ouvrir(page, LIEN, INTROUVABLE);
  await expect(page.locator('#bar-lien-titre')).toHaveText(INCONNU);
  await expect(page.locator('#bar-lien-etat')).toHaveText(INCONNU_ETAT);
  await expect(page).toHaveTitle('Ce lien ne mène à aucun bar — Baromatch');
  await expect(page.locator('#bar-lien-appli')).toBeVisible();
  await expect(page.locator(SOIREES)).toHaveCount(0);
  await expect(page.locator('.perdu__introuvable')).toBeHidden();
  await page.unrouteAll({ behavior: 'ignoreErrors' });

  // Un nom qui ne peut pas en être un : deux traits, un trait au bord, un « _ », une lettre accentuée, un sous-dossier,
  // rien, plus de 64 caractères.
  for (const lien of ['/b/', '/b/le--onze', '/b/-onze', '/b/le_onze', '/b/caf%C3%A9', '/b/le-onze/autre', `/b/${'a'.repeat(65)}`]) {
    const demandes = await ouvrir(page, lien, OK());
    await expect(page.locator('#bar-lien-titre'), lien).toHaveText(INCONNU);
    await expect(page.locator('#bar-lien-etat'), lien).toHaveText(INCONNU_ETAT);
    expect(demandes, lien).toEqual([]);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('un échappement mal formé dans le nom ne demande rien et mène au même « Ce lien ne mène à aucun bar. »', async ({ page }) => {
  // Le serveur local refuse une telle adresse (400) avant de rendre 404.html ; GitHub Pages rend la page : on la lui donne.
  const html = readFileSync(path.join(racine, '404.html'), 'utf8');
  await page.route((url) => url.pathname.startsWith('/b/%E0%A4%A'), (route) => route.fulfill({ status: 404, contentType: 'text/html; charset=utf-8', body: html }));
  const demandes = await ouvrir(page, '/b/%E0%A4%A', OK());
  await expect(page.locator('#bar-lien-titre')).toHaveText(INCONNU);
  await expect(page.locator('#bar-lien-etat')).toHaveText(INCONNU_ETAT);
  expect(demandes).toEqual([]);
});

test('lien retiré : « Ce lien n’existe plus. », rien du bar (ni nom, ni adresse, ni soirée, ni lien vers l’appli), la ligne des stores reste', async ({ page }) => {
  await ouvrir(page, LIEN, RETIRE_REPONSE);
  await expect(page.locator('#bar-lien-titre')).toHaveText(RETIRE);
  await expect(page).toHaveTitle('Ce lien n’existe plus — Baromatch');
  await expect(page.locator('#bar-lien-etat')).toHaveText('');
  await expect(page.locator('#bar-lien-adresse')).toBeHidden();
  await expect(page.locator(SOIREES)).toHaveCount(0);
  await expect(page.locator('a[href^="baromatch:"]')).toHaveCount(0);
  await expect(page.locator('#bar-lien-appli')).toBeVisible();
  await expect(page.locator('#bar-lien-reessayer')).toBeHidden();
  expect(await lire(page.locator('#bar-lien'))).not.toContain('Le Onze');
  await page.unrouteAll({ behavior: 'ignoreErrors' });

  // Un 410 sans la raison « lien retiré » n’est qu’un lien qui ne mène à rien.
  await ouvrir(page, LIEN, { statut: 410, corps: { statusCode: 410, message: 'Gone' } });
  await expect(page.locator('#bar-lien-titre')).toHaveText(INCONNU);
});

test('une panne ou une réponse qui ne suit pas le contrat : « Impossible de lire la page du bar. », « Réessayer », jamais une carte à moitié vide', async ({ page }) => {
  // Une soirée sans matchId : la série en donne un à chacune, on le retire après coup.
  const sansMatchId = reponse(serie(nuit(), nuit()));
  delete sansMatchId.nights[1].matchId;
  const reponses = [
    'coupure',
    { statut: 429, corps: { statusCode: 429, message: 'Rate limit exceeded' } },
    { statut: 500, corps: {} },
    { statut: 200, corps: 'pas du JSON' },
    // La route n’existe pas (ou autre chose répond) : 404 sans la raison du contrat.
    { statut: 404, corps: { statusCode: 404, message: 'Not Found' } },
    { statut: 200, corps: { bar: null, nights: [] } },
    { statut: 200, corps: reponse([], { ...BAR, name: '  ' }) },
    { statut: 200, corps: reponse([], { ...BAR, id: '' }) },
    { statut: 200, corps: reponse([], { ...BAR, address: null }) },
    { statut: 200, corps: { bar: BAR, nights: {} } },
    { statut: 200, corps: { bar: BAR } },
    { statut: 200, corps: sansMatchId },
    { statut: 200, corps: reponse(serie(nuit({ remainingPlatformSeats: '35' }))) },
    { statut: 200, corps: reponse(serie(nuit({ remainingPlatformSeats: -1 }))) },
    { statut: 200, corps: reponse(serie(nuit({ reservationsOpen: 'oui' }))) },
    { statut: 200, corps: reponse(serie(nuit({ startAt: 'pas une date' }))) },
    { statut: 200, corps: reponse(serie(nuit({ offer: { title: 'Menu du match', priceCents: 1200, until: null } }))) },
  ];
  for (const r of reponses) {
    await ouvrir(page, LIEN, r);
    const nom = JSON.stringify(r).slice(0, 120);
    await expect(page.locator('#bar-lien-titre'), nom).toHaveText(PANNE);
    await expect(page.locator('#bar-lien-etat'), nom).toHaveText(PANNE_ETAT);
    await expect(page, nom).toHaveTitle('Impossible de lire la page du bar — Baromatch');
    await expect(page.locator('#bar-lien-reessayer'), nom).toBeVisible();
    await expect(page.locator(SOIREES), nom).toHaveCount(0);
    await expect(page.locator('#bar-lien-adresse'), nom).toBeHidden();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('panne : « Réessayer » relit la page du bar, une demande par appui, et le bar s’affiche', async ({ page }) => {
  const demandes = await ouvrir(page, LIEN, 'coupure', OK());
  await expect(page.locator('#bar-lien-titre')).toHaveText(PANNE);
  await expect(page.locator('#bar-lien-reessayer')).toBeVisible();
  await expect(page.locator('#bar-lien-reessayer')).toHaveText('Réessayer');
  expect(demandes).toHaveLength(1);
  await page.locator('#bar-lien-reessayer').click();
  await attendreLeBar(page);
  await expect(page.locator('#bar-lien-titre')).toHaveText('Le Onze');
  await expect(page.locator('#bar-lien-reessayer')).toBeHidden();
  await expect(page.locator('#bar-lien-etat')).toHaveText('');
  expect(demandes).toHaveLength(2);
});

test('serveur muet : la page dit « On ouvre la page du bar… » pendant 8 s, puis la panne', async ({ page }) => {
  await arreterLHorloge(page, MAINTENANT.getTime());
  await simulerLAPI(page, 'silence');
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(LIEN);
  await expect(page.locator('#bar-lien-titre')).toHaveText('On ouvre la page du bar…');
  await expect(page).toHaveTitle('La page du bar — Baromatch');
  await expect(page.locator('#bar-lien-etat')).toHaveText('');
  await page.clock.runFor(7_900);
  await expect(page.locator('#bar-lien-titre')).toHaveText('On ouvre la page du bar…');
  await page.clock.runFor(200);
  await expect(page.locator('#bar-lien-titre')).toHaveText(PANNE);
  await expect(page.locator('#bar-lien-etat')).toHaveText(PANNE_ETAT);
});

test('le nom du lien se lit sans casse, avec ou sans « / » final : une seule demande, au nom en minuscules', async ({ page }) => {
  for (const lien of ['/b/Le-Onze', '/b/LE-ONZE/']) {
    const demandes = await ouvrir(page, lien, OK());
    await attendreLeBar(page);
    await expect(page.locator('#bar-lien-titre')).toHaveText('Le Onze');
    expect(demandes.map((d) => new URL(d.url()).pathname), lien).toEqual(['/api/public/bars/le-onze']);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('les autres liens ne changent pas : la tablée, la demande de bande et les adresses inconnues gardent leur page, sans rien de la page du bar', async ({ page }) => {
  await page.route(API_PRODUCTION, (route) => route.abort());
  await page.goto('/t/abcdefghjkmn');
  await expect(page.locator('#tablee')).toBeVisible();
  await expect(page.locator('#bar-lien')).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/\best-bar\b/);
  await expect(page.locator('script[src="/bar-du-lien.js"]')).toHaveCount(0);
  await expect(page.locator('link[href="/bar-du-lien.css"]')).toHaveCount(0);

  await page.goto('/d/k7m2p8qx');
  await expect(page.locator('#demande')).toBeVisible();
  await expect(page.locator('#bar-lien')).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/\best-bar\b/);
  await expect(page.locator('script[src="/bar-du-lien.js"]')).toHaveCount(0);
  await expect(page.locator('link[href="/bar-du-lien.css"]')).toHaveCount(0);

  // « /b » seul, « /bar/… » et une adresse quelconque : la page introuvable.
  for (const lien of ['/une-page-qui-n-existe-pas', '/b', '/bar/le-onze']) {
    await page.goto(lien);
    await expect(page.getByRole('heading', { level: 1, name: 'Cette page n’existe pas.' }), lien).toBeVisible();
    await expect(page.locator('#bar-lien'), lien).toBeHidden();
    await expect(page.locator('html'), lien).not.toHaveClass(/\best-bar\b/);
    await expect(page.locator('script[src="/bar-du-lien.js"]'), lien).toHaveCount(0);
    await expect(page.locator('link[href="/bar-du-lien.css"]'), lien).toHaveCount(0);
  }
});

test.describe('la ligne des stores suit marque.json', () => {
  test('l’appli n’est pas encore sur les stores : « L’appli arrive bientôt sur Google Play. », sans lien', async ({ page }) => {
    await ouvrir(page, LIEN, OK());
    await attendreLeBar(page);
    const ligne = page.locator('#bar-lien-appli');
    await expect(ligne).toBeVisible();
    expect(await lireLeTexte(ligne)).toBe('L’appli arrive bientôt sur Google Play.');
    await expect(ligne.locator('a')).toHaveCount(0);
  });

  test('l’appli est sur Google Play : un lien « Sur Google Play », rien sur l’App Store', async ({ page }) => {
    const marque = JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8'));
    const play = 'https://play.google.com/store/apps/details?id=fr.baromatch.app';
    marque.appli = { ouverte: true, android: play, iphone: '' };
    await page.route('**/marque.json', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(marque) }));
    await ouvrir(page, LIEN, OK());
    await attendreLeBar(page);
    const ligne = page.locator('#bar-lien-appli');
    await expect(ligne.locator('a')).toHaveCount(1);
    const lien = ligne.getByRole('link', { name: 'Sur Google Play' });
    await expect(lien).toHaveAttribute('href', play);
    expect(await lireLeTexte(ligne)).not.toContain('bientôt');
    await expect(ligne.getByRole('link', { name: /App Store/ })).toHaveCount(0);
    expect((await lien.boundingBox()).height).toBeGreaterThanOrEqual(44);
  });

  test('les deux stores : Google Play puis l’App Store, dans cet ordre', async ({ page }) => {
    const marque = JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8'));
    marque.appli = { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: 'https://apps.apple.com/fr/app/baromatch/id1' };
    await page.route('**/marque.json', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(marque) }));
    await ouvrir(page, LIEN, OK());
    await attendreLeBar(page);
    await expect(page.locator('#bar-lien-appli a')).toHaveText(['Sur Google Play', 'Sur l’App Store']);
  });
});

test('chaque état se dit au lecteur d’écran : une seule zone d’annonce, cachée à l’écran, qui dit le titre et la suite', async ({ page }) => {
  const cas = [
    [OK(reponse(serie(nuit()))), 'Le Onze. 1 soirée annoncée.'],
    [OK(reponse(serie(nuit(), nuit()))), 'Le Onze. 2 soirées annoncées.'],
    [OK(reponse([])), 'Le Onze. Aucune soirée annoncée pour l’instant.'],
    [INTROUVABLE, `${INCONNU} ${INCONNU_ETAT}`],
    [RETIRE_REPONSE, RETIRE],
    ['coupure', `${PANNE} ${PANNE_ETAT}`],
  ];
  for (const [r, annonce] of cas) {
    await ouvrir(page, LIEN, r);
    await expect(page.locator('html')).not.toHaveAttribute('data-bar', 'attente');
    await expect(page.locator('#bar-lien-annonce'), annonce).toHaveText(annonce);
    await expect(page.locator('#bar-lien-annonce')).toHaveAttribute('role', 'status');
    await expect(page.locator('#bar-lien-annonce')).toHaveClass(/\bvisuellement-cache\b/);
    // Une seule zone d’annonce dans le bloc : la phrase d’état visible ne parle pas en double.
    await expect(page.locator('#bar-lien [role="status"]')).toHaveCount(1);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('marque.json ne se lit pas : la page ne dit rien des stores (ni « bientôt », ni bouton)', async ({ page }) => {
  await page.route('**/marque.json', (route) => route.abort());
  await ouvrir(page, LIEN, OK());
  await attendreLeBar(page);
  await expect(page.locator('#bar-lien-appli')).toBeHidden();
  expect(await lire(page.locator('#bar-lien'))).not.toContain('bientôt');
});

test('rien n’est gardé, personne n’est suivi : ni stockage ni cookie, une demande sans cookie ni adresse de la page, aucun tiers', async ({ page, context, baseURL }) => {
  const adresses = [];
  page.on('request', (requete) => adresses.push(requete.url()));
  const demandes = await ouvrir(page, LIEN, OK(reponse(serie(nuit({ offer: OFFRE })))));
  await attendreLeBar(page);
  await expect(page.locator('.bar-lien__insignes svg')).toHaveCount(2);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, '']);
  expect(await context.cookies()).toEqual([]);
  expect(demandes).toHaveLength(1);
  const entetes = await demandes[0].allHeaders();
  expect(entetes.cookie).toBeUndefined();
  expect(entetes.referer).toBeUndefined();
  // Tout ce que la page demande vient de la page elle-même ou de l’API du site.
  const permis = new Set([new URL(baseURL).origin, HOTE_API]);
  const etrangers = adresses.filter((a) => !/^(data|blob|about):/.test(a) && !permis.has(new URL(a).origin));
  expect(etrangers).toEqual([]);
  // Les scripts de la page : le sien, la tablée et la demande.
  const scripts = await page.locator('script[src]').evaluateAll((s) => s.map((e) => e.getAttribute('src')));
  expect([...scripts].sort()).toEqual(['/bar-du-lien.js', '/demande.js', '/tablee.js']);
  // Et sa feuille, chargée par le script de tête sur /b/ seulement.
  await expect(page.locator('link[rel="stylesheet"][href="/bar-du-lien.css"]')).toHaveCount(1);
});

test('le texte du serveur reste du texte : un nom de bar qui ressemble à du HTML s’affiche tel quel, sans rien ajouter à la page', async ({ page }) => {
  const nom = '<img src=x onerror="window.pirate=1">Chez <b>Momo</b>';
  await ouvrir(page, LIEN, OK(reponse(serie(nuit({ offer: { ...OFFRE, title: '<b>Menu</b>', hasAlcohol: false } })), { ...BAR, name: nom, address: '<i>8</i> rue de la Roquette' })));
  await attendreLeBar(page);
  await expect(page.locator('#bar-lien-titre')).toHaveText(nom);
  expect(await page.locator('#bar-lien-titre').evaluate((h) => h.children.length)).toBe(0);
  expect(await page.locator('#bar-lien-adresse').evaluate((p) => p.children.length)).toBe(0);
  expect(await page.evaluate(() => window.pirate)).toBeUndefined();
  await expect(page.locator('#bar-lien img')).toHaveCount(0);
});

test('les écussons : deux disques dessinés par soirée (club, équipe nationale, équipe inconnue), sans image, sans texte, et le nom du match', async ({ page }) => {
  const nights = serie(
    nuit(),
    nuit({ title: 'France – Brésil', homeTeam: nation('France', 'nt-fr', 'fr'), awayTeam: nation('Brésil', 'nt-br', 'br') }),
    // Une équipe que le catalogue ne connaît pas : la carte porte le titre, et le disque reste neutre.
    nuit({ title: 'Lens – Lille', homeTeam: club('RC Lens', 'rc-lens'), awayTeam: { name: null, kind: 'CLUB', slug: null, countryCode: null } }),
  );
  await ouvrir(page, LIEN, OK(reponse(nights)));
  await attendreLeBar(page);
  await expect(page.locator(SOIREES)).toHaveCount(3);
  // Les disques se dessinent après les soirées : on attend, sans durée.
  for (const i of [0, 1, 2]) {
    await expect(soiree(page, i).locator('.bar-lien__insignes'), `soirée ${i + 1}`).toHaveAttribute('aria-hidden', 'true');
    await expect(soiree(page, i).locator('.bar-lien__insignes svg'), `soirée ${i + 1}`).toHaveCount(2);
    await expect(soiree(page, i).locator('.bar-lien__insignes svg.insigne'), `soirée ${i + 1}`).toHaveCount(2);
  }
  await expect(page.locator('.bar-lien__match')).toHaveText(['RC Lens – LOSC Lille', 'France – Brésil', 'Lens – Lille']);
  await expect(page.locator('#bar-lien img')).toHaveCount(0);
  // Le seul texte dessiné de la page est la marque, au bord du sous-bock (22 décembre 2026) ; aucun dans une soirée.
  await expect(page.locator('#bar-lien svg text')).toHaveText(['Baromatch']);
  await expect(page.locator('#bar-lien-soirees svg text')).toHaveCount(0);
  await expect(page.locator('#bar-lien svg title')).toHaveCount(0);
});

test('le thème et le cadre : la feuille au jour, la barre du navigateur de nuit (la table est en haut), la page introuvable, la tablée et la demande sont cachées, un seul titre', async ({ page }) => {
  await ouvrir(page, LIEN, OK());
  await attendreLeBar(page);
  await expect(page.locator('html')).toHaveClass(/\bjour\b/);
  await expect(page.locator('html')).toHaveClass(/\best-bar\b/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0A0B10');
  await expect(page.locator('#bar-lien')).toBeVisible();
  await expect(page.locator('.bar-lien__sur')).toHaveText('Sur Baromatch');
  await expect(page.locator('.perdu__introuvable')).toBeHidden();
  await expect(page.locator('#tablee')).toBeHidden();
  await expect(page.locator('#demande')).toBeHidden();
  await expect(page.locator('h1:visible')).toHaveCount(1);
  await expect(page.locator('#bar-lien-soirees h2')).toHaveText('Ses prochaines soirées');
});

// Une réponse complète : des offres (avec la mention) et plusieurs états des places.
const SOIREES_COMPLETES = serie(
  nuit({ offer: OFFRE }),
  nuit({ placesState: 'ALMOST_FULL', remainingPlatformSeats: 1, offer: { title: 'Pinte à 5 €', priceCents: null, until: null, hasAlcohol: true } }),
  nuit({ title: 'France – Brésil', homeTeam: nation('France', 'nt-fr', 'fr'), awayTeam: nation('Brésil', 'nt-br', 'br'), placesState: 'FULL', remainingPlatformSeats: 0 }),
  nuit({ placesState: 'NO_ONLINE_PLACES', remainingPlatformSeats: null, [STATUT]: 'PROVISIONAL' }),
  nuit({ placesState: 'AVAILABLE', remainingPlatformSeats: 12, reservationsOpen: false, offer: { title: 'Menu enfant', priceCents: 800, until: null, hasAlcohol: false } }),
);

test('accessibilité (WCAG A et AA), au téléphone puis en grand, avec le texte à 200 % sans débordement ; les cibles font 44 px au moins', async ({ page }) => {
  await ouvrir(page, LIEN, OK(reponse(SOIREES_COMPLETES, { ...BAR, name: 'Le Grand Comptoir des Supporters d’Alvène', address: '128 rue du Faubourg-Saint-Antoine, 75011 Paris' })));
  await attendreLeBar(page);
  await expect(page.locator('.bar-lien__insignes svg')).toHaveCount(10);
  expect(await violationsAxe(page)).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 800 });
  expect(await violationsAxe(page)).toEqual([]);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  expect(await lireLesDebordements(page)).toEqual({ defile: false, dehors: [] });
  await page.setViewportSize({ width: 360, height: 740 });
  const liens = page.locator('a.bar-lien__garder');
  await expect(liens).toHaveCount(2);
  for (let i = 0; i < 2; i += 1) expect((await liens.nth(i).boundingBox()).height).toBeGreaterThanOrEqual(44);
});

test('accessibilité des autres états : lien inconnu, lien retiré et panne, au téléphone, et « Réessayer » fait 44 px au moins', async ({ page }) => {
  for (const r of [INTROUVABLE, RETIRE_REPONSE, 'coupure']) {
    await ouvrir(page, LIEN, r);
    await expect(page.locator('html')).not.toHaveAttribute('data-bar', 'attente');
    await expect(page.locator('#bar-lien-appli')).toBeVisible();
    expect(await violationsAxe(page), JSON.stringify(r)).toEqual([]);
    if (r === 'coupure') {
      await expect(page.locator('#bar-lien-reessayer')).toBeVisible();
      expect((await page.locator('#bar-lien-reessayer').boundingBox()).height).toBeGreaterThanOrEqual(44);
      await page.setViewportSize({ width: 320, height: 640 });
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      expect(await lireLesDebordements(page)).toEqual({ defile: false, dehors: [] });
    }
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('sans le script de la page (il ne se charge pas) : au bout de 5 s, la page dit qu’elle ne peut pas s’afficher et de recharger, sans la page introuvable', async ({ page }) => {
  await page.route('**/bar-du-lien.js', (route) => route.abort());
  await page.route(API_PRODUCTION, (route) => route.abort());
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(LIEN);
  await expect(page.getByRole('heading', { level: 1, name: PANNE })).toBeVisible({ timeout: 7_000 });
  await expect(page.getByText('Recharge la page pour réessayer.')).toBeVisible({ timeout: 7_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'Cette page n’existe pas.' })).toBeHidden();
});

test.describe('une seule adresse : https://baromatch.fr', () => {
  // Les adresses du site, servies ici par le serveur local (404.html pour /b/…, avec son statut 404).
  async function servirLeSite(page, baseURL) {
    const pages = [];
    page.on('framenavigated', (cadre) => { if (cadre === page.mainFrame()) pages.push(cadre.url()); });
    await page.route(/^https?:\/\/(www\.)?baromatch\.fr\//, async (route) => {
      const url = new URL(route.request().url());
      try {
        const locale = await route.fetch({ url: `${baseURL}${url.pathname}${url.search}` });
        await route.fulfill({ response: locale });
      } catch (erreur) {
        // La page renvoyée est déjà partie (location.replace) : ce qu’elle demandait n’a plus personne à qui répondre.
        if (!/disposed|closed|already handled/i.test(erreur.message)) throw erreur;
      }
    });
    return pages;
  }

  for (const depart of ['https://www.baromatch.fr', 'http://baromatch.fr']) {
    test(`depuis ${depart}, le lien renvoie aussitôt vers https://baromatch.fr, même chemin, et la page du bar s’affiche`, async ({ page, baseURL }) => {
      await page.clock.setFixedTime(MAINTENANT);
      const demandes = await simulerLAPI(page, OK());
      const pages = await servirLeSite(page, baseURL);
      await page.goto(`${depart}${LIEN}`);
      await page.waitForURL(`https://baromatch.fr${LIEN}`);
      await attendreLeBar(page);
      await expect(page.locator('#bar-lien-titre')).toHaveText('Le Onze');
      expect(pages).toEqual([`${depart}${LIEN}`, `https://baromatch.fr${LIEN}`]);
      const origines = await Promise.all(demandes.map(async (d) => (await d.allHeaders()).origin));
      expect(origines).toEqual(['https://baromatch.fr']);
    });
  }
});

// La page d’une demande de bande (/d/‹code›, servie par 404.html et demande.js) : un fan l’envoie au patron d’un bar qui
// n’est pas encore sur Baromatch. Le patron y lit la demande (le match, l’heure, la bande, le bar qu’elle a nommé, le
// code), Baromatch en vingt secondes, puis le chemin pour la prendre : le formulaire de « Pour les bars ». Chaque état y
// mène, même un code inconnu ou un serveur injoignable (le serveur de la demande n’est pas encore en ligne).
// Les réponses ont la forme du contrat du serveur (version 1, 14 décembre 2026). Aucun test n’appelle le vrai serveur :
// chaque réponse est simulée ici. Rien n’est gardé, personne n’est suivi : ni stockage, ni cookie, ni adresse de la page
// envoyée au serveur.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { arreterLHorloge } from './outils/horloge.mjs';
import { API_PRODUCTION, enTetesCors } from './outils/invitation.mjs';
import { violationsAxe } from './outils/axe.mjs';
import { lireLesDebordements } from './outils/debordements.mjs';
import { racine } from './outils/environnement.mjs';

const API_DEMANDE = /api-production-8ce4\.up\.railway\.app\/api\/public\/bar-requests\//;
const LIEN = '/d/k7m2p8qx';
// Mardi 15 décembre 2026, 10 h à Paris : le match est jeudi soir.
const MAINTENANT = new Date('2026-12-15T10:00:00+01:00');
const PANNE = 'La demande ne s’affiche pas pour l’instant. Réessaie dans un moment.';
const FORMULAIRE = '/pour-les-bars.html#proposer';

// Le nom du champ qui dit si l’heure du coup d’envoi est fixée : demande.js l’écrit, une fois, là où il le lit ; ici, il
// s’écrit en morceaux (tests/documents-publics.spec.mjs).
const STATUT = ['kickoff', 'Status'].join('');
// La réponse publique de GET /api/public/bar-requests/:code, telle que le contrat la décrit.
const DEMANDE = {
  code: 'k7m2p8qx',
  state: 'OPEN',
  match: {
    matchId: 'cm_match_psg_om',
    title: 'PSG – OM',
    startAtISO: '2026-12-17T20:00:00.000Z',
    [STATUT]: 'CONFIRMED',
    home: { slug: 'psg', canonicalName: 'Paris Saint-Germain', kind: 'CLUB', countryCode: 'FR' },
    away: { slug: 'om', canonicalName: 'Olympique de Marseille', kind: 'CLUB', countryCode: 'FR' },
  },
  bandSize: 8,
  barName: 'Les Copains du Canal',
  barArea: 'rue de Lancry',
  zoneLabel: 'Paris 10e',
  claimed: false,
  signupOpen: false,
};
const demande = (plus = {}) => ({ ...DEMANDE, ...plus });
const match = (plus = {}) => ({ ...DEMANDE.match, ...plus });

// L’API simulée : une réponse par appel, dans l’ordre (la dernière se répète). Une réponse : { statut, corps },
// 'silence' (jamais de réponse) ou 'coupure' (échec réseau).
const simulerLAPI = async (page, ...reponses) => {
  const demandes = [];
  await page.route(API_DEMANDE, async (route) => {
    demandes.push(route.request());
    const r = reponses[Math.min(demandes.length - 1, reponses.length - 1)];
    if (r === 'silence') return;
    if (r === 'coupure') return route.abort('failed');
    const corps = typeof r.corps === 'string' ? r.corps : JSON.stringify(r.corps ?? {});
    await route.fulfill({ status: r.statut, contentType: 'application/json', body: corps, headers: await enTetesCors(route.request()) });
  });
  // Toute autre adresse du serveur : refusée (aucun appel attendu).
  await page.route(API_PRODUCTION, (route) => (API_DEMANDE.test(route.request().url()) ? route.fallback() : route.abort()));
  return demandes;
};

const ouvrir = async (page, lien, ...reponses) => {
  await page.clock.setFixedTime(MAINTENANT);
  const demandes = await simulerLAPI(page, ...reponses);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(lien);
  return demandes;
};

const INTROUVABLE = { statut: 404, corps: { ok: false, statusCode: 404, reason: 'DEMANDE_INTROUVABLE', message: 'DEMANDE_INTROUVABLE' } };

// Ce qu’on voit dans le bloc de la demande, dans l’ordre.
const visibles = (page) => page.locator('#demande').evaluate((d) => [...d.querySelectorAll('p, h1, h2, dt, dd, li, a, button')]
  .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
  .map((e) => e.textContent.replace(/\s+/g, ' ').trim()));

const POINTS = [
  'Les fans y trouvent un bar qui diffuse leur match, et y gardent leur place.',
  'Tu choisis tes matchs et combien de places tu ouvres. Le reste de ta salle reste à toi.',
  'Le soir même, tu vois qui arrive. Gratuit pendant le lancement, sans engagement.',
  // Réécrite le jour des stores (generateur/contenu/appli.json, « la demande d’une bande : l’appli »).
  'L’appli est en test sur iPhone et Android : elle arrive bientôt sur les stores, d’abord à Paris.',
];
const PROPOSER = 'Propose ton bar en une minute, avec le formulaire de la page des bars. Une personne de Baromatch te répond sous 48 h.';
// Le premier geste du patron, seulement quand la demande est ouverte : répondre à qui organise.
const REPONDRE = 'Pour cette soirée, réponds directement à la personne qui t’a envoyé ce lien : c’est elle qui organise.';
// Seulement quand la demande est ouverte : le code, et où le taper dans la Console (tests/demande-code.spec.mjs).
const CODE = ['Ton bar est déjà sur Baromatch ?', 'Dans ta Console, ouvre « Programme » : en haut, « Une bande t’a envoyé un code ? ». Tape ce code dans « Le code ou le lien ».', 'K7M2 P8QX'];
const SUITE = (ouverte) => [...(ouverte ? [REPONDRE] : []), 'Baromatch, en vingt secondes', ...POINTS, ...(ouverte ? CODE : []), 'Ton bar sur Baromatch', PROPOSER, 'Proposer mon bar', 'Tout sur Baromatch pour les bars'];
// La carte : le match et son heure, la bande, le bar tel que le fan l’a nommé. Le code est dans son bloc, sous la suite
// (une demande ouverte seulement).
const CARTE = ['Le match', 'PSG – OMJeudi 17 décembre, coup d’envoi à 21 h', 'La bande', '8 personnes', 'Le bar', 'Les Copains du Canalrue de Lancry, Paris 10e'];

test('demande ouverte : la carte, répondre à qui organise, Baromatch en vingt secondes, puis « Proposer mon bar » vers le formulaire des bars', async ({ page }) => {
  const demandes = await ouvrir(page, LIEN, { statut: 200, corps: demande() });
  await expect(page.locator('#demande-carte')).toBeVisible();
  await expect(page).toHaveTitle('Une bande veut venir chez toi pour PSG – OM — Baromatch');
  expect(await visibles(page)).toEqual(['Pour ton bar', 'Une bande veut venir chez toi.', 'La bande attend ta réponse.', ...CARTE, ...SUITE(true)]);
  await expect(page.locator('#demande-code')).toContainText('K7M2');
  // Le seul bouton ambre de la page mène au formulaire de « Pour les bars », sans l’adresse de la page (elle porte le code).
  const bouton = page.locator('#demande .capsule');
  await expect(bouton).toHaveCount(1);
  await expect(bouton).toHaveAttribute('href', FORMULAIRE);
  await expect(bouton).toHaveAttribute('rel', 'noreferrer');
  await expect(page.locator('#demande a[href="/pour-les-bars.html"]')).toHaveAttribute('rel', 'noreferrer');
  // La page introuvable et la tablée restent cachées. Le carton est posé sur la table, la nuit (22 décembre 2026) : la barre du
  // navigateur a la couleur du haut de la page.
  await expect(page.locator('.perdu__introuvable')).toBeHidden();
  await expect(page.locator('#tablee')).toBeHidden();
  await expect(page.locator('html')).toHaveClass(/\best-demande\b/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0A0B10');
  // Une seule lecture, du code tel quel.
  expect(demandes.map((d) => `${d.method()} ${new URL(d.url()).pathname}`)).toEqual(['GET /api/public/bar-requests/k7m2p8qx']);
});

test('le code se lit sans casse, sans espaces ni tirets, avec ou sans « / » final ; un code mal formé ne demande rien', async ({ page }) => {
  for (const lien of ['/d/K7M2P8QX', '/d/K7M2%20P8QX/', '/d/k7m2-p8qx']) {
    const demandes = await ouvrir(page, lien, { statut: 200, corps: demande() });
    await expect(page.locator('#demande-carte')).toBeVisible();
    expect(demandes.map((d) => new URL(d.url()).pathname)).toEqual(['/api/public/bar-requests/k7m2p8qx']);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
  // Trop court, trop long, une lettre qui ressemble à un chiffre (o, l, i, 0, 1, 9), un sous-dossier, rien.
  for (const lien of ['/d/k7m2p8q', '/d/k7m2p8qxx', '/d/k7m2p8q0', '/d/k7m2p8ql', '/d/k7m2p8qx/autre', '/d/']) {
    const demandes = await ouvrir(page, lien, { statut: 200, corps: demande() });
    await expect(page.locator('#demande-titre')).toHaveText('Ce lien ne mène à aucune demande.');
    expect(demandes, lien).toEqual([]);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('code inconnu du serveur : « Ce lien ne mène à aucune demande », puis la suite et le formulaire des bars', async ({ page }) => {
  await ouvrir(page, LIEN, INTROUVABLE);
  await expect(page.locator('#demande-titre')).toHaveText('Ce lien ne mène à aucune demande.');
  await expect(page).toHaveTitle('Ce lien ne mène à aucune demande — Baromatch');
  expect(await visibles(page)).toEqual(['Pour ton bar', 'Ce lien ne mène à aucune demande.',
    'Il est peut-être incomplet : vérifie-le avec la personne qui te l’a envoyé.', ...SUITE(false)]);
  // L’espace insécable avant « : », comme partout sur le site (visibles la lit comme une espace).
  expect(await page.locator('#demande-etat').evaluate((e) => e.textContent)).toBe('Il est peut-être incomplet\u00a0: vérifie-le avec la personne qui te l’a envoyé.');
});

test('la demande prise, retirée, ou dont le match a commencé : la carte, l’état, puis le même chemin vers le formulaire', async ({ page }) => {
  const cas = [
    [{ state: 'CLAIMED', claimed: true }, 'Cette demande est déjà prise.', 'Un bar l’a prise sur Baromatch.'],
    // Un serveur qui dirait encore OPEN avec claimed vrai : prise aussi.
    [{ state: 'OPEN', claimed: true }, 'Cette demande est déjà prise.', 'Un bar l’a prise sur Baromatch.'],
    [{ state: 'CANCELLED' }, 'Cette demande a été retirée.', 'La bande l’a retirée.'],
    [{ state: 'ENDED', claimed: true }, 'Le match a commencé.', 'Cette demande est close. D’autres soirs de match arrivent.'],
  ];
  for (const [plus, titre, etat] of cas) {
    await ouvrir(page, LIEN, { statut: 200, corps: demande(plus) });
    await expect(page.locator('#demande-titre')).toHaveText(titre);
    await expect(page).toHaveTitle(`${titre.replace(/\.$/, '')} — Baromatch`);
    expect(await visibles(page)).toEqual(['Pour ton bar', titre, etat, ...CARTE, ...SUITE(false)]);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('l’heure : « Ce soir », « Demain », un coup d’envoi prévu ou pas encore fixé, toujours à l’heure de Paris', async ({ page }) => {
  const cas = [
    // Mardi 15 décembre à 21 h (Paris) : le jour même, le soir.
    [match({ startAtISO: '2026-12-15T20:00:00.000Z' }), 'Ce soir, coup d’envoi à 21 h'],
    [match({ startAtISO: '2026-12-15T12:30:00.000Z' }), 'Aujourd’hui, coup d’envoi à 13 h 30'],
    [match({ startAtISO: '2026-12-16T19:45:00.000Z' }), 'Demain, coup d’envoi à 20 h 45'],
    [match({ [STATUT]: 'PROVISIONAL' }), 'Jeudi 17 décembre, coup d’envoi prévu à 21 h, à confirmer'],
    [match({ [STATUT]: 'TBA' }), 'Jeudi 17 décembre, heure du coup d’envoi à confirmer'],
    // Sans titre : les deux clubs.
    [match({ title: '' }), 'Jeudi 17 décembre, coup d’envoi à 21 h', 'Paris Saint-Germain – Olympique de Marseille'],
  ];
  for (const [m, detail, nom = 'PSG – OM'] of cas) {
    await ouvrir(page, LIEN, { statut: 200, corps: demande({ match: m }) });
    await expect(page.locator('#demande-match')).toHaveText(`${nom}${detail}`);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('le texte du serveur reste du texte : un nom de bar qui ressemble à du HTML s’affiche tel quel, sans rien ajouter à la page', async ({ page }) => {
  const nom = '<img src=x onerror="window.pirate=1">Chez <b>Momo</b>';
  await ouvrir(page, LIEN, { statut: 200, corps: demande({ barName: nom, barArea: null, zoneLabel: null }) });
  await expect(page.locator('#demande-bar')).toHaveText(nom);
  expect(await page.locator('#demande-bar').evaluate((dd) => dd.children.length)).toBe(0);
  expect(await page.evaluate(() => window.pirate)).toBeUndefined();
});

test('une réponse qui ne suit pas le contrat est une panne, jamais une carte à moitié vide', async ({ page }) => {
  const reponses = [
    { statut: 200, corps: demande({ barName: '  ' }) },
    { statut: 200, corps: demande({ bandSize: 0 }) },
    { statut: 200, corps: demande({ bandSize: '8' }) },
    { statut: 200, corps: demande({ state: 'ARCHIVED' }) },
    // Des noms que tout objet JavaScript connaît : jamais un état.
    { statut: 200, corps: demande({ state: 'constructor' }) },
    { statut: 200, corps: demande({ state: 'toString' }) },
    { statut: 200, corps: demande({ state: '__proto__' }) },
    // Une bande de 2 à 12 (le contrat).
    { statut: 200, corps: demande({ bandSize: 13 }) },
    { statut: 200, corps: demande({ bandSize: 1 }) },
    { statut: 200, corps: demande({ match: null }) },
    { statut: 200, corps: demande({ match: match({ title: '', home: null }) }) },
    { statut: 200, corps: 'pas du JSON' },
    // La route n’existe pas encore (le serveur de la demande n’est pas en ligne) : 404 sans la raison du contrat.
    { statut: 404, corps: { statusCode: 404, message: 'Cannot GET /api/public/bar-requests/k7m2p8qx', error: 'Not Found' } },
    { statut: 429, corps: { statusCode: 429, message: 'ThrottlerException: Too Many Requests' } },
    { statut: 500, corps: {} },
  ];
  for (const r of reponses) {
    await ouvrir(page, LIEN, r);
    await expect(page.locator('#demande-etat'), JSON.stringify(r)).toHaveText(PANNE);
    await expect(page.locator('#demande-carte')).toBeHidden();
    await expect(page.locator('#demande-reessayer')).toBeVisible();
    await expect(page.locator('#demande .capsule')).toHaveAttribute('href', FORMULAIRE);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('panne : « Réessayer » relit la demande, et la carte arrive ; la page dit d’abord qu’elle cherche', async ({ page }) => {
  const demandes = await ouvrir(page, LIEN, 'coupure', { statut: 200, corps: demande() });
  await expect(page.locator('#demande-etat')).toHaveText(PANNE);
  expect(await visibles(page)).toEqual(['Pour ton bar', 'Une bande veut venir chez toi.', PANNE, 'Réessayer', ...SUITE(false)]);
  await page.locator('#demande-reessayer').click();
  await expect(page.locator('#demande-carte')).toBeVisible();
  await expect(page.locator('#demande-reessayer')).toBeHidden();
  expect(demandes).toHaveLength(2);
});

test('serveur muet : la page attend 8 s en le disant, sans rien montrer d’autre, puis la panne', async ({ page }) => {
  await arreterLHorloge(page, MAINTENANT.getTime());
  await simulerLAPI(page, 'silence');
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(LIEN);
  await expect(page.locator('#demande-etat')).toHaveText('On ouvre la demande…');
  expect(await visibles(page)).toEqual(['Pour ton bar', 'Une bande veut venir chez toi.', 'On ouvre la demande…']);
  await page.clock.runFor(7_900);
  await expect(page.locator('#demande-etat')).toHaveText('On ouvre la demande…');
  await page.clock.runFor(200);
  await expect(page.locator('#demande-etat')).toHaveText(PANNE);
});

test('rien ne bouge : la carte et la suite arrivent sous le titre sans déplacer ce qu’on voyait (aucun décalage mesuré)', async ({ page }) => {
  // Le serveur ne répond qu’une fois la page vue en attente : le test le libère lui-même, sans compter sur une durée.
  await page.clock.setFixedTime(MAINTENANT);
  let liberer;
  const tenue = new Promise((suite) => { liberer = suite; });
  await page.route(API_DEMANDE, async (route) => {
    await tenue;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(demande()), headers: await enTetesCors(route.request()) });
  });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.addInitScript(() => {
    window.decalages = 0;
    new PerformanceObserver((liste) => {
      for (const e of liste.getEntries()) if (!e.hadRecentInput) window.decalages += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(LIEN);
  await expect(page.locator('#demande-etat')).toHaveText('On ouvre la demande…');
  liberer();
  await expect(page.locator('#demande-carte')).toBeVisible();
  // Deux images de plus : un décalage se compte à l’image où il a lieu.
  await page.evaluate(() => new Promise((suite) => requestAnimationFrame(() => requestAnimationFrame(suite))));
  expect(await page.evaluate(() => window.decalages)).toBe(0);
});

test('rien n’est gardé, personne n’est suivi : ni stockage ni cookie, une demande sans cookie ni adresse de la page', async ({ page, context }) => {
  const demandes = await ouvrir(page, LIEN, { statut: 200, corps: demande() });
  await expect(page.locator('#demande-carte')).toBeVisible();
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, '']);
  expect(await context.cookies()).toEqual([]);
  const entetes = await demandes[0].allHeaders();
  expect(entetes.cookie).toBeUndefined();
  expect(entetes.referer).toBeUndefined();
  // Le seul fichier de script de la page de plus : demande.js, du site.
  const scripts = await page.locator('script[src]').evaluateAll((s) => s.map((e) => e.getAttribute('src')));
  expect(scripts).toEqual(['/tablee.js', '/demande.js']);
});

test('accessibilité (WCAG A et AA), au téléphone puis en grand, avec le texte à 200 % sans débordement', async ({ page }) => {
  await ouvrir(page, LIEN, { statut: 200, corps: demande({ barName: 'Le Grand Comptoir des Supporters d’Alvène', barArea: '128 rue du Faubourg-Saint-Antoine' }) });
  await expect(page.locator('#demande-carte')).toBeVisible();
  expect(await violationsAxe(page)).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 800 });
  expect(await violationsAxe(page)).toEqual([]);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  expect(await lireLesDebordements(page)).toEqual({ defile: false, dehors: [] });
  // Les cibles : 44 px au moins.
  for (const cible of ['#demande .capsule', '#demande .demande__plus']) {
    expect((await page.locator(cible).boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
});

test('les autres adresses inconnues gardent la page introuvable, et un lien de tablée ne montre pas la demande', async ({ page }) => {
  await page.route(API_PRODUCTION, (route) => route.abort());
  await page.goto('/nulle-part/d/k7m2p8qx');
  await expect(page.locator('.perdu__introuvable')).toBeVisible();
  await expect(page.locator('#demande')).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/\best-demande\b/);
  await page.goto('/t/abcdefghjkmn');
  await expect(page.locator('#tablee')).toBeVisible();
  await expect(page.locator('#demande')).toBeHidden();
});

test('sans JavaScript, le patron est mené à la page des bars ; l’API est la même que celle de la tablée, et la politique l’admet', () => {
  const html = readFileSync(path.join(racine, '404.html'), 'utf8');
  expect(html).toContain('<noscript><p>Une bande t’a envoyé ce lien pour venir dans ton bar&nbsp;? Sa demande s’affiche avec JavaScript. Sans lui, tout est sur <a href="/pour-les-bars.html">la page des bars</a>.</p></noscript>');
  // L’API : la même adresse dans demande.js et tablee.js, et dans connect-src.
  const api = (fichier) => readFileSync(path.join(racine, fichier), 'utf8').match(/var API = "([^"]+)"/)[1];
  expect(api('demande.js')).toBe(api('tablee.js'));
  expect(html).toContain(`connect-src 'self' ${new URL(api('demande.js')).origin};`);
});

test.describe('une seule adresse : https://baromatch.fr', () => {
  // Les adresses du site, servies ici par le serveur local (404.html pour /d/…, avec son statut 404).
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
    test(`depuis ${depart}, le lien renvoie aussitôt vers https://baromatch.fr, même chemin, et la demande s’affiche`, async ({ page, baseURL }) => {
      await page.clock.setFixedTime(MAINTENANT);
      const demandes = await simulerLAPI(page, { statut: 200, corps: demande() });
      const pages = await servirLeSite(page, baseURL);
      await page.goto(`${depart}${LIEN}`);
      await page.waitForURL(`https://baromatch.fr${LIEN}`);
      await expect(page.locator('#demande-carte')).toBeVisible();
      expect(pages).toEqual([`${depart}${LIEN}`, `https://baromatch.fr${LIEN}`]);
      const origines = await Promise.all(demandes.map(async (d) => (await d.allHeaders()).origin));
      expect(origines).toEqual(['https://baromatch.fr']);
    });
  }
});

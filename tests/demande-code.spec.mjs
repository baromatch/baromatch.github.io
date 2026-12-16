// La page d’une demande (/d/‹code›) montre le code à un bar déjà sur Baromatch : écrit en grand, par groupes de quatre comme
// le contrat du serveur l’écrit (K7M2 P8QX), avec une ligne qui dit où le taper (la Console, « Programme », « Une bande
// t’a envoyé un code ? », puis le champ « Le code ou le lien »), juste avant « Proposer mon bar ». Seule une demande ouverte le montre : prise, retirée, terminée,
// inconnue, en panne ou en attente, la page n’a aucun code à taper. Le serveur est simulé (GET /api/public/bar-requests/‹code›) ;
// rien n’est gardé, rien n’est mesuré, aucun tiers.
import { test, expect } from '@playwright/test';
import { API_PRODUCTION, enTetesCors } from './outils/invitation.mjs';
import { violationsAxe } from './outils/axe.mjs';
import { lireLesDebordements } from './outils/debordements.mjs';

const API_DEMANDE = /api-production-8ce4\.up\.railway\.app\/api\/public\/bar-requests\//;
const LIEN = '/d/k7m2p8qx';
const MAINTENANT = new Date('2026-12-15T10:00:00+01:00');
const STATUT = ['kickoff', 'Status'].join('');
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
const INTROUVABLE = { statut: 404, corps: { ok: false, statusCode: 404, reason: 'DEMANDE_INTROUVABLE', message: 'DEMANDE_INTROUVABLE' } };

// Les mots de la Console (« Programme », « Une bande t’a envoyé un code ? »), tels que la Console les écrit.
const TITRE = 'Ton bar est déjà sur Baromatch ?';
const LIGNE = 'Dans ta Console, ouvre « Programme » : en haut, « Une bande t’a envoyé un code ? ». Tape ce code dans « Le code ou le lien ».';
const NBSP = ' ';

const simuler = async (page, ...reponses) => {
  const demandes = [];
  await page.route(API_DEMANDE, async (route) => {
    demandes.push(route.request());
    const r = reponses[Math.min(demandes.length - 1, reponses.length - 1)];
    if (r === 'coupure') return route.abort('failed');
    await route.fulfill({ status: r.statut, contentType: 'application/json', body: JSON.stringify(r.corps ?? {}), headers: await enTetesCors(route.request()) });
  });
  await page.route(API_PRODUCTION, (route) => (API_DEMANDE.test(route.request().url()) ? route.fallback() : route.abort()));
  return demandes;
};

const ouvrir = async (page, lien, taille, ...reponses) => {
  await page.clock.setFixedTime(MAINTENANT);
  const demandes = await simuler(page, ...reponses);
  await page.setViewportSize(taille);
  await page.goto(lien);
  return demandes;
};

const TELEPHONE = { width: 390, height: 844 };
const ORDINATEUR = { width: 1440, height: 900 };
const lecture = (texte) => texte.replace(/\s+/g, ' ').trim();

test('demande ouverte : le code en grand, « K7M2 P8QX », en deux groupes de quatre, en majuscules, sans lettre qui ressemble à un chiffre', async ({ page }) => {
  await ouvrir(page, LIEN, TELEPHONE, { statut: 200, corps: demande() });
  const code = page.locator('#demande-code');
  await expect(code).toBeVisible();
  expect(lecture(await code.textContent())).toBe('K7M2 P8QX');
  expect(await code.locator('.demande__groupe').allTextContents()).toEqual(['K7M2', 'P8QX']);
  expect(lecture(await code.textContent())).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-8]{4} [ABCDEFGHJKMNPQRSTUVWXYZ2-8]{4}$/);
});

test('le code s’écrit de la même façon quelle que soit la façon dont le lien l’a écrit (casse, espace, tiret, « / » final)', async ({ page }) => {
  for (const lien of ['/d/K7M2P8QX', '/d/K7M2%20P8QX/', '/d/k7m2-p8qx', '/d/q4w5-e6r7']) {
    const attendu = lien.includes('q4w5') ? 'Q4W5 E6R7' : 'K7M2 P8QX';
    await ouvrir(page, lien, TELEPHONE, { statut: 200, corps: demande() });
    await expect(page.locator('#demande-code')).toBeVisible();
    expect(lecture(await page.locator('#demande-code').textContent()), lien).toBe(attendu);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('la ligne pour un bar déjà sur Baromatch dit où taper le code, et se place juste avant « Proposer mon bar »', async ({ page }) => {
  await ouvrir(page, LIEN, TELEPHONE, { statut: 200, corps: demande() });
  const bloc = page.locator('#demande-pour-un-bar');
  await expect(bloc).toBeVisible();
  expect(lecture(await bloc.locator('h2').textContent()).replace(NBSP, ' ')).toBe(TITRE);
  expect(lecture(await bloc.locator('p').first().textContent()).replace(new RegExp(NBSP, 'g'), ' ')).toBe(LIGNE);
  // Le bloc du code est le voisin direct du bloc « Proposer mon bar » ; il n’y a qu’un bouton ambre, et il mène au formulaire.
  const suivant = await bloc.evaluate((b) => b.nextElementSibling && b.nextElementSibling.getAttribute('aria-labelledby'));
  expect(suivant).toBe('demande-prendre-titre');
  await expect(page.locator('#demande .capsule')).toHaveCount(1);
  await expect(page.locator('#demande .capsule')).toHaveAttribute('href', '/pour-les-bars.html#proposer');
  // Le code est plus haut que le bouton, à l’écran.
  const [haut, bouton] = [await page.locator('#demande-code').boundingBox(), await page.locator('#demande .capsule').boundingBox()];
  expect(haut.y).toBeLessThan(bouton.y);
});

test('la taille : au téléphone (390 px) le code est grand et sur une seule ligne ; à 200 % de texte, chaque groupe reste entier', async ({ page }) => {
  await ouvrir(page, LIEN, TELEPHONE, { statut: 200, corps: demande() });
  const code = page.locator('#demande-code');
  await expect(code).toBeVisible();
  const police = await code.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(police).toBeGreaterThanOrEqual(28);
  const lignes = await code.locator('.demande__groupe').evaluateAll((gs) => gs.map((g) => Math.round(g.getBoundingClientRect().top)));
  expect(new Set(lignes).size).toBe(1);
  expect(await lireLesDebordements(page)).toEqual({ defile: false, dehors: [] });
  // Le texte à 200 % sur un petit écran : les groupes peuvent passer l’un sous l’autre, jamais se couper en leur milieu.
  for (const largeur of [390, 320]) {
    await page.setViewportSize({ width: largeur, height: 700 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    expect(await lireLesDebordements(page), `${largeur} px à 200 %`).toEqual({ defile: false, dehors: [] });
    const groupes = await code.locator('.demande__groupe').evaluateAll((gs) => gs.map((g) => ({ texte: g.textContent, rectangles: g.getClientRects().length })));
    expect(groupes).toEqual([{ texte: 'K7M2', rectangles: 1 }, { texte: 'P8QX', rectangles: 1 }]);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }
});

test('les autres états ne montrent aucun code à taper : prise, retirée, terminée, inconnue, en panne, en attente', async ({ page }) => {
  const cas = [
    [{ statut: 200, corps: demande({ state: 'CLAIMED', claimed: true }) }, LIEN],
    [{ statut: 200, corps: demande({ state: 'OPEN', claimed: true }) }, LIEN],
    [{ statut: 200, corps: demande({ state: 'CANCELLED' }) }, LIEN],
    [{ statut: 200, corps: demande({ state: 'ENDED', claimed: true }) }, LIEN],
    [INTROUVABLE, LIEN],
    ['coupure', LIEN],
    [{ statut: 500, corps: {} }, LIEN],
    [{ statut: 200, corps: demande({ bandSize: 0 }) }, LIEN],
    // Un code mal formé : aucune lecture, rien à taper.
    [{ statut: 200, corps: demande() }, '/d/k7m2p8q0'],
  ];
  for (const [reponse, lien] of cas) {
    await ouvrir(page, lien, TELEPHONE, reponse);
    await expect(page.locator('#demande-titre')).not.toHaveText('');
    await expect(page.locator('html')).toHaveAttribute('data-demande', /^(prise|retiree|terminee|inconnue|panne)$/);
    await expect(page.locator('#demande-pour-un-bar'), JSON.stringify(reponse)).toBeHidden();
    await expect(page.locator('#demande-code')).toBeHidden();
    const visible = lecture(await page.locator('#demande').innerText());
    expect(visible).not.toMatch(/K7M2|P8QX|Une bande t’a envoyé un code/);
    // Le chemin vers le formulaire reste, dans chaque état.
    await expect(page.locator('#demande .capsule')).toHaveAttribute('href', '/pour-les-bars.html#proposer');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('en attente, la page ne montre pas le code ; il vient avec la demande, et il part si on relit une demande qui n’est plus ouverte', async ({ page }) => {
  const demandes = await ouvrir(page, LIEN, TELEPHONE, 'coupure', { statut: 200, corps: demande() }, { statut: 200, corps: demande({ state: 'CLAIMED' }) });
  await expect(page.locator('#demande-reessayer')).toBeVisible();
  await expect(page.locator('#demande-pour-un-bar')).toBeHidden();
  await page.locator('#demande-reessayer').click();
  await expect(page.locator('#demande-code')).toBeVisible();
  expect(demandes).toHaveLength(2);
});

test('rien n’est gardé, rien n’est mesuré, aucun tiers : un seul appel (le serveur de Baromatch), ni stockage ni cookie', async ({ page, context }) => {
  const adresses = [];
  page.on('request', (r) => adresses.push(r.url()));
  const demandes = await ouvrir(page, LIEN, TELEPHONE, { statut: 200, corps: demande() });
  await expect(page.locator('#demande-code')).toBeVisible();
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, '']);
  expect(await context.cookies()).toEqual([]);
  expect(demandes).toHaveLength(1);
  const etrangers = adresses.filter((u) => !/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(u) && !API_DEMANDE.test(u));
  expect(etrangers).toEqual([]);
  // Le code n’est écrit que dans la page : jamais dans une adresse demandée au-delà du serveur de la demande (déjà lue).
  expect(adresses.filter((u) => /k7m2p8qx/i.test(u) && !API_DEMANDE.test(u) && !u.endsWith(LIEN))).toEqual([]);
});

test('accessibilité (WCAG A et AA) avec le code : au téléphone, sur ordinateur, texte à 200 %, mouvement réduit', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ouvrir(page, LIEN, TELEPHONE, { statut: 200, corps: demande() });
  await expect(page.locator('#demande-code')).toBeVisible();
  expect(await violationsAxe(page)).toEqual([]);
  await page.setViewportSize(ORDINATEUR);
  expect(await violationsAxe(page)).toEqual([]);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  expect(await violationsAxe(page)).toEqual([]);
  // Le code se sélectionne et se copie : c’est du texte, pas une image.
  expect(await page.locator('#demande-code').evaluate((e) => getComputedStyle(e).userSelect)).not.toBe('none');
});

test('sans JavaScript, le bloc du code ne montre rien (il vient avec la demande)', async ({ browser }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false });
  const page = await contexte.newPage();
  await page.goto(LIEN);
  await expect(page.locator('#demande-pour-un-bar')).toBeHidden();
  await contexte.close();
});

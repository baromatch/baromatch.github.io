// Les accrocs d’une soirée sans compte : une réponse qui se perd, une lecture qui arrive trop tard, le lien d’un autre ami, un téléphone
// plein, un fichier qui manque. Chacun a été trouvé par une relecture et rejoué avant d’être réparé. Ce qui compte : la page ne dit
// jamais gardée une place rendue, ni perdue une place gardée, et le code se lit quoi qu’il arrive.
import { test, expect } from '@playwright/test';
import { aLHeure, ecrire, memoire, suivi, tenirLeDoigt, titre } from './outils/gestes-invite.mjs';
import { enTetesCors } from './outils/invitation.mjs';
import { aParis, CHEZ_UN_AMI, corps, TABLE_OUVERTE, VIDE } from './outils/reponses-invite.mjs';
import { CLE_DES_ESSAIS, jouerLeServeur, LIEN, LIEN_DU_CONTRAT, LIEN_SUIVI, retenir } from './outils/serveur-invite.mjs';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const message = (page) => page.locator('.invite__message p');
const PLEINE = () => ({ ...TABLE_OUVERTE(), taken: 4, open: 0, full: true, bar: { ...TABLE_OUVERTE().bar, slug: 'le-onze' } });
/** Le bar de la table pleine a encore trois places pour qui n’a pas de compte. */
const barAvecDesPlaces = () => { const bar = corps('GET /public/bars/:slug'); bar.nights = bar.nights.map((n) => ({ ...n, matchId: 'match_psg_lens', reservationsOpen: true, remainingGuestSeats: 3 })); return { status: 200, body: bar }; };
const SEUL = 'POST /bars/bar_onze/match-nights/match_psg_lens/reservations';

/** Une place déjà gardée depuis ce navigateur, rouverte à 17 h 30. */
async function placeGardee(page, { retenu = suivi(CHEZ_UN_AMI()), ...plus } = {}) {
  const s = await jouerLeServeur(page, { page: CHEZ_UN_AMI(), ...plus });
  if (s.page) s.page.now = new Date(aParis('17:30')).toISOString();
  await aLHeure(page, aParis('17:30'));
  await retenir(page, retenu);
  await page.goto(LIEN);
  return s;
}

test.describe('une réponse se perd, ou arrive trop tard', () => {
  test('rendue, et la lecture d’après se perd : la page ne la dit plus gardée, même rouverte sans réseau', async ({ page }) => {
    const s = await placeGardee(page);
    await expect(titre(page)).toHaveText('Ta place est gardée');
    await page.locator('#invite-rendre').click();
    s.refus['GET /guests/me'] = 'coupure';
    await page.locator('#invite-oui').click();
    await expect(titre(page)).toHaveText('On t’a gardé une place');
    await expect(message(page)).toHaveText('Ta place est rendue.');
    Object.assign(s.refus, { 'POST /guests/session': 'coupure', 'GET /tablee/x': 'coupure' });
    await page.reload();
    await expect(page.locator('#tablee-titre')).toHaveText('Une tablée t’attend.');
    await expect(page.locator('.rond__etiquette, .languette')).toHaveCount(0);
    expect((await memoire(page)).page.places).toEqual([]);
  });

  test('une lecture partie avant « Je ne viens plus » et arrivée après ne remet pas la place', async ({ page }) => {
    const s = await placeGardee(page);
    await expect(titre(page)).toHaveText('Ta place est gardée');
    let [demandee, lacher] = [null, null];
    const [partie, attente] = [new Promise((suite) => { demandee = suite; }), new Promise((suite) => { lacher = suite; })];
    let retardee = false;
    await page.route(/\/guests\/me$/, async (route) => {
      if (route.request().method() !== 'GET' || retardee) return route.fallback();
      retardee = true;
      const alors = JSON.stringify(s.page);
      demandee();
      await attente;
      return route.fulfill({ status: 200, contentType: 'application/json', body: alors, headers: await enTetesCors(route.request()) });
    });
    await page.clock.runFor(31_000);
    await partie;
    await page.locator('#invite-rendre').click();
    await page.locator('#invite-oui').click();
    await expect(message(page)).toHaveText('Ta place est rendue.');
    lacher();
    await page.waitForResponse((reponse) => /\/guests\/me$/.test(reponse.url()));
    await page.waitForTimeout(200);
    await expect(titre(page)).toHaveText('On t’a gardé une place');
    expect((await memoire(page)).page.places).toEqual([]);
  });

  test('une place rendue à une table pleine : la page le dit, au lieu de « La table est pleine. »', async ({ page }) => {
    await placeGardee(page, { invitation: { ...PLEINE(), bar: TABLE_OUVERTE().bar } });
    await page.locator('#invite-rendre').click();
    await page.locator('#invite-oui').click();
    await expect(titre(page)).toHaveText('Ta place est rendue.');
    await expect(page.locator('#tablee')).toBeHidden();
    await expect(page.locator('#invite-effacer')).toBeVisible();
  });

  test('la réponse du oui se perd, la page est fermée : rouverte, elle montre la place, sans rien redemander', async ({ page }) => {
    const s = await jouerLeServeur(page, { refus: { 'POST /tablee/x/join': 'coupure' } });
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    await tenirLeDoigt(page, 1700);
    await page.clock.runFor(3000);
    await expect(message(page)).toHaveText('Pas de réponse. On ne sait pas encore si c’est fait.');
    s.refus = {};
    s.page = CHEZ_UN_AMI();
    s.demandes.length = 0;
    await page.reload();
    await expect(titre(page)).toHaveText('Ta place est gardée');
    expect(s.faites()).not.toContain('POST /tablee/x/join');
  });
});

test.describe('une autre place, un autre lien', () => {
  const AUTRE_LIEN = { bcdefghjkmnp: LIEN_SUIVI[LIEN_DU_CONTRAT] };

  test('le lien d’un autre ami, même bar, même match : l’invitation de cette table-là, et sa place à un appui', async ({ page }) => {
    await placeGardee(page, { retenu: suivi(CHEZ_UN_AMI(), { liens: AUTRE_LIEN }) });
    await expect(titre(page)).toHaveText('On t’a gardé une place');
    await page.locator('#invite-voir').click();
    await expect(titre(page)).toHaveText('Ta place est gardée');
  });

  test('il vient à cette table : la page dit d’abord ce qu’il rend', async ({ page }) => {
    const s = await placeGardee(page, { retenu: suivi(CHEZ_UN_AMI(), { liens: AUTRE_LIEN }), refus: { 'POST /tablee/x/join': 'hold 409 DEJA_UNE_PLACE_CE_SOIR' } });
    await tenirLeDoigt(page, 1700);
    await expect(message(page)).toHaveText('Tu as déjà une place à cette heure-là, au Onze. Si tu viens à cette table, tu la rends.');
    s.refus = {};
    await page.getByRole('button', { name: 'Venir à cette table' }).click();
    await expect(titre(page)).toHaveText('Ta place est gardée');
    expect(s.demandes.filter((d) => d.quoi.endsWith('/join')).at(-1).corps).toEqual({ replace: true });
  });

  test('une place à soi, quand il en a déjà une à cette heure-là : la page la montre, et ne propose pas un échange que le bar ne fait pas', async ({ page }) => {
    const deja = corps('hold 409 DEJA_UNE_PLACE_CE_SOIR');
    const s = await jouerLeServeur(page, { invitation: PLEINE(), refus: { 'GET /public/bars/le-onze': barAvecDesPlaces(), [SEUL]: { status: 409, body: { ...deja, place: { ...deja.place, bar: { id: 'bar_momo', name: 'Chez Momo' } } } } } });
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await expect(titre(page)).toHaveText('La table est complète');
    await ecrire(page);
    s.page = CHEZ_UN_AMI();
    s.page.places[0].barMatch.bar = { ...s.page.places[0].barMatch.bar, id: 'bar_momo', name: 'Chez Momo' };
    await tenirLeDoigt(page, 1700);
    await expect(message(page)).toHaveText('Tu as déjà une place à cette heure-là, chez Momo.');
    await expect(page.getByRole('button', { name: 'Venir à cette table' })).toHaveCount(0);
    await page.locator('.invite__message button').click();
    await expect(titre(page)).toHaveText('Ta place est gardée');
    await expect(page.locator('.invite__tete')).toContainText('Chez Momo');
  });
});

test('l’équipe a fermé cet accès : la page le dit, ne promet plus la place, et ne prend pas une autre clé', async ({ page }) => {
  const s = await placeGardee(page, { refus: { 'POST /guests/session': { status: 403, body: { ok: false, statusCode: 403, reason: 'COMPTE_BLOQUE' } } } });
  await expect(titre(page)).toHaveText('L’équipe a fermé cet accès.');
  await expect(page.locator('#invite')).toContainText('Écris à contact@baromatch.fr');
  await expect(page.locator('#invite a[href="mailto:contact@baromatch.fr"]').first()).toBeVisible();
  await expect(page.locator('.languette, .rond__etiquette, #invite-doigt')).toHaveCount(0);
  await page.reload();
  await expect(titre(page)).toHaveText('L’équipe a fermé cet accès.');
  expect(s.faites()).not.toContain('POST /guests');
  expect((await memoire(page)).page).toBe(null);
});

test.describe('ce que ce navigateur retient', () => {
  test('un téléphone plein : la place se garde quand même, avec une seule clé, et la page dit quoi retenir', async ({ page }) => {
    await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError'); }; });
    const s = await jouerLeServeur(page);
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    await tenirLeDoigt(page, 1700);
    await expect(titre(page)).toHaveText('Ta place est gardée');
    await expect(page.locator('.invite__conseils')).toContainText('retiens ton prénom et ton numéro, 2037');
    await page.clock.runFor(31_000);
    await expect(titre(page)).toHaveText('Ta place est gardée');
    expect(new Set(s.demandes.map((d) => d.corps?.guestKey).filter(Boolean)).size).toBe(1);
  });

  test('un lien fini, plus de place, mais un prénom encore retenu : la page le dit, et tout s’efface d’ici', async ({ page }) => {
    const s = await placeGardee(page, { page: VIDE(), retenu: suivi(VIDE()), refus: { 'GET /tablee/x': 'join 410 LIEN_EXPIRE', 'GET /tablee/x/vote': { status: 404, body: {} } } });
    await expect(titre(page)).toHaveText('Cette soirée est finie.');
    await page.locator('#invite-effacer').click();
    await page.locator('#invite-oui').click();
    await expect(titre(page)).toHaveText('C’est effacé.');
    expect(s.faites()).toContain('POST /auth/account/delete');
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  });

  test('« Effacer mes données » retire aussi le vote fait depuis ce lien, et pas ceux d’autres liens', async ({ page }) => {
    await page.addInitScript(() => { for (const code of ['abcdefghjkmn', 'zzzzzzzzzzzz']) localStorage.setItem(`baromatch:vote:${code}`, '{"jeton":"x","choix":null}'); });
    await placeGardee(page);
    await page.locator('#invite-effacer').click();
    await page.locator('#invite-oui').click();
    await expect(titre(page)).toHaveText('C’est effacé.');
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['baromatch:vote:zzzzzzzzzzzz']);
  });

  test('une clé seule, sur un lien mort, et le serveur ne la connaît plus : elle s’en va, la page d’avant reste', async ({ page }) => {
    await placeGardee(page, { page: null, retenu: { cle: CLE_DES_ESSAIS, pseudo: 'lou', page: null, lueA: null }, refus: { 'GET /tablee/x': 'join 410 LIEN_EXPIRE', 'GET /tablee/x/vote': { status: 404, body: {} } } });
    await expect(page.locator('#tablee-titre')).toHaveText('Cette invitation est terminée.');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('baromatch:invite'))).toBe(null);
  });
});

test.describe('un fichier manque', () => {
  for (const fichier of ['invite.js', 'invite-vue.mjs']) {
    test(`${fichier} ne vient pas, à la porte : la page d’avant, et le code en toutes lettres`, async ({ page }) => {
      await page.route(`**/${fichier}`, (route) => route.abort());
      await placeGardee(page);
      await page.clock.runFor(5100);
      await expect(page.locator('#tablee-place')).toHaveText('Ta place est gardée. Au comptoir, dis ton code, 495\u00a0260, ou ton prénom et ton numéro, 2037.');
      await expect(page.locator('#tablee-place')).toBeVisible();
      await expect(page.locator('#tablee-titre')).toHaveText('Une place t’attend.');
    });

    test(`${fichier} ne vient pas, sur un lien jamais ouvert ici : la page d’avant, sans attendre`, async ({ page }) => {
      await page.route(`**/${fichier}`, (route) => route.abort());
      await jouerLeServeur(page);
      await page.goto(LIEN);
      await expect(page.locator('#tablee-titre')).toHaveText('Une place t’attend.', { timeout: 3000 });
      await expect(page.locator('#tablee-carte')).toBeVisible();
      await expect(page.locator('#tablee-place')).toHaveCount(0);
    });
  }

  test('sa feuille ne vient pas : la page d’avant, jamais une page nue', async ({ page }) => {
    await page.route('**/invite.css', (route) => route.abort());
    await jouerLeServeur(page);
    await page.goto(LIEN);
    await expect(page.locator('#tablee-titre')).toHaveText('Une place t’attend.', { timeout: 3000 });
    await expect(page.locator('#invite')).toHaveCount(0);
  });

  test('ils tardent : l’invitation attend cinq secondes, pas plus ; arrivés ensuite, ils la prennent', async ({ page }) => {
    let lacher = null;
    const attente = new Promise((suite) => { lacher = suite; });
    await page.route('**/invite.js', async (route) => { await attente; return route.fallback(); });
    await jouerLeServeur(page);
    await aLHeure(page, aParis('17:30'));
    const demande = page.waitForRequest('**/invite.js');
    await page.goto(LIEN);
    await demande;
    await expect(page.locator('#tablee-titre')).toHaveText('Une tablée t’attend.');
    await page.clock.runFor(5100);
    await expect(page.locator('#tablee-titre')).toHaveText('Une place t’attend.');
    lacher();
    await expect(titre(page)).toHaveText('On t’a gardé une place');
  });
});

test.describe('le geste', () => {
  test('le bar dit non : la lumière rentre, le prénom se relit sur le noir', async ({ page }) => {
    await jouerLeServeur(page, { refus: { 'POST /tablee/x/join': 'join 410 LIEN_EXPIRE' } });
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    await tenirLeDoigt(page, 1700);
    await expect(message(page)).toBeVisible();
    const part = () => page.locator('#invite').evaluate((noeud) => [noeud, noeud.querySelector('.rond-i')].map((un) => Number(getComputedStyle(un).getPropertyValue('--part') || 0)));
    expect(await part()).toEqual([0, 0]);
  });

  test('animations réduites : écrire son prénom fait monter la page d’un coup, sans glisser', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => { window.montees = []; const vraie = window.scrollTo.bind(window); window.scrollTo = (...a) => { window.montees.push(a[0]?.behavior); vraie(...a); }; });
    await jouerLeServeur(page);
    await page.goto(LIEN);
    await page.locator('#invite-prenom').click();
    await expect.poll(() => page.evaluate(() => window.montees)).toEqual(['auto']);
  });
});

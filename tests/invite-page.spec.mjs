// La page de qui garde sa place sans compte (/t/‹code›, invite.js), dans un navigateur : du lien d’un ami au sous-bock tamponné. Le
// serveur y est joué par ses vraies réponses enregistrées. Ce qui compte : rien n’est dit gardé avant son oui, rien ne se perd, la clé
// et le code ne vont nulle part, et qui n’a pas de place à prendre voit la page d’avant.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { racine } from './outils/environnement.mjs';
import { aLHeure, ecrire, memoire, suivi, tenirLeDoigt, titre } from './outils/gestes-invite.mjs';
import { simulerLInvitation } from './outils/invitation.mjs';
import { ANNULEE, aParis, CHEZ_UN_AMI, corps, ENTRE, GARDEE, LENDEMAIN, RENDUE, REPONSES, TABLE_OUVERTE } from './outils/reponses-invite.mjs';
import { CLE_DES_ESSAIS, jouerLeServeur, LIEN, LIEN_DU_CONTRAT, retenir } from './outils/serveur-invite.mjs';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

/** Le même geste, sans toucher à l’horloge : un doigt posé, et le temps qui passe. */
async function tenirLeDoigtVraiment(page) {
  const { x, y, width, height } = await page.locator('#invite-doigt').boundingBox();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] });
  await page.waitForTimeout(1900);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('le lien d’un ami', () => {
  test('sans « guests: true », la page d’avant, au mot près : une seule demande, rien dans le navigateur', async ({ page }) => {
    const { guests, ...dAvant } = TABLE_OUVERTE();
    expect(guests).toBe(true);
    const s = await jouerLeServeur(page, { invitation: dAvant });
    await page.addInitScript(() => { window.veilles = 0; Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { window.veilles += 1; throw new Error('non'); } } }); });
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await expect(page.locator('#tablee-titre')).toHaveText('Une place t’attend.');
    await expect(page.locator('#tablee-venir')).toBeVisible();
    await expect(page.locator('#invite')).toHaveCount(0);
    await expect(page.locator('.entete .menu')).toBeVisible();
    await page.clock.runFor(120_000);
    await page.locator('#tablee-titre').click();
    expect(s.faites()).toEqual(['GET /tablee/x']);
    expect(await page.evaluate(() => [Object.keys(localStorage), window.veilles])).toEqual([[], 0]);
  });

  test('l’invitation : où, quand, chez qui, que c’est gratuit, et jusqu’à quand le bar attend, avant le geste ; une seule lecture', async ({ page }) => {
    const s = await jouerLeServeur(page);
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
    await expect(page.locator('.invite__tete .invite__faits li')).toHaveText(['à sa table.', 'Paris Saint-Germain – RC Lens', 'Ce soir à 21:00 · Le Onze', '11 rue Oberkampf, 75011 Paris', 'Gratuit, sans compte, sans appli.']);
    await expect(page.locator('.invite__promesse')).toHaveText('Gratuit. Tu annules quand tu veux. Même en retard, le bar t’attend jusqu’à 21:30.');
    await expect(page).toHaveTitle('Un ami t’a gardé une place — Baromatch');
    await expect(page.locator('#tablee')).toBeHidden();
    await page.clock.runFor(120_000);
    expect(s.faites()).toEqual(['GET /tablee/x']);
    // Rien n’est gardé tant qu’il n’a rien fait.
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  });

  test('le serveur dit qui invite : son nom en grand sur la page, dans les deux langues, et nulle part ailleurs', async ({ page }) => {
    const dites = [];
    page.on('console', (ligne) => dites.push(ligne.text()));
    const s = await jouerLeServeur(page, { invitation: { ...TABLE_OUVERTE(), host: { pseudo: 'camille' } } });
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await expect(titre(page)).toHaveText('camille t’a gardé une place');
    await expect(page.locator('.invite__chez')).toHaveText('à sa table.');
    await expect(page).toHaveTitle('Un ami t’a gardé une place — Baromatch');
    await page.locator('#invite-langue').click();
    await expect(titre(page)).toHaveText('camille saved you a seat');
    await expect(page).toHaveTitle('A friend saved you a seat — Baromatch');
    expect(JSON.stringify([dites, page.url(), await page.evaluate(() => JSON.stringify(localStorage)), s.demandes.map((d) => [d.adresse, d.corps])])).not.toContain('camille');
    // Un nom qui n’est pas du texte reste du texte ; un nom vide n’en est pas un.
    s.invitation = { ...TABLE_OUVERTE(), host: { pseudo: '' } };
    await page.reload();
    await expect(titre(page)).toHaveText('A friend saved you a seat');
  });

  test('un prénom écrit dessus, le doigt tenu : la place, son heure, son étiquette et son code ; le titre l’annonce', async ({ page }) => {
    const s = await jouerLeServeur(page);
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    await tenirLeDoigt(page, 1700);
    await expect(titre(page)).toHaveText('Ta place est gardée');
    await expect(titre(page)).toBeFocused();
    await expect(page.locator('.invite__tete .invite__faits')).toContainText('Tu es à la table de nico, qui t’invite et voit que tu viens.');
    await expect(page.locator('.invite__tete .invite__faits')).toContainText('Au bar, ta place est au nom de lou.');
    await expect(page.locator('.invite__sur')).toHaveText('Ce soir, coup d’envoi à 21:00');
    await expect(page.locator('.rond__heure')).toHaveText('Arrive avant le match, vers20:50');
    await expect(page.locator('.rond__etiquette')).toHaveText('Ta placegardée jusqu’à 21:30');
    await expect(page.locator('.languette b')).toHaveText('495\u2009260');
    await expect(page.locator('.invite__conseils')).toContainText('C’est tout. Fais une capture d’écran\u00a0: à la porte, elle suffit.');
    await expect(page.locator('.invite__conseils')).toContainText('Pour la revoir, rouvre le même lien sur ce téléphone. Sans elle, ton prénom et ton numéro, 2037, suffisent au comptoir.');
    expect(s.faites()).toEqual(['GET /tablee/x', 'POST /guests', 'POST /tablee/x/join', 'GET /guests/me']);
    expect(s.demandes[1].corps).toMatchObject({ nickname: 'Lou', ageConfirmed: true, language: 'fr' });
    expect(await memoire(page)).toMatchObject({ pseudo: 'lou', liens: { [LIEN_DU_CONTRAT]: { place: 'place_1' } } });
  });

  test('tant que le bar n’a pas répondu : jamais « gardée », pas d’étiquette, pas de code, et le geste ne part qu’une fois', async ({ page }) => {
    const s = await jouerLeServeur(page);
    let repondre;
    await page.route(/\/join$/, async (route) => { await new Promise((suite) => { repondre = suite; }); await route.fallback(); });
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    const doigt = await tenirLeDoigt(page, 1700);
    await expect(page.locator('.invite__geste')).toHaveText('Une seconde, on s’occupe de ta place.');
    await doigt.lacher();
    await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
    await expect(page.locator('.rond__etiquette, .languette')).toHaveCount(0);
    await expect(page.locator('.invite__sous')).not.toContainText('gardée');
    await expect(page.locator('.rond-i:not(.rond-i--ami)')).toHaveAttribute('data-etat', 'attente');
    repondre();
    await expect(titre(page)).toHaveText('Ta place est gardée');
    expect(s.faites().filter((d) => d.endsWith('/join'))).toHaveLength(1);
  });

  test('lâché trop tôt, ou à peine touché : rien ne part, la page répond ; au deuxième raté, un vrai bouton', async ({ page }) => {
    const s = await jouerLeServeur(page);
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    await (await tenirLeDoigt(page, 100)).lacher();
    await expect(page.locator('.invite__message')).toHaveText('Garde le doigt dessus deux secondes.');
    await expect(page.locator('#invite-doigt')).toBeVisible();
    // Une consigne à la fois : pas d’autre bouton à côté.
    await expect(page.locator('.invite__sous button')).toHaveCount(0);
    await (await tenirLeDoigt(page, 900)).lacher();
    await expect(page.locator('.invite__message')).toHaveText('Pas grave\u00a0: touche simplement «\u00a0Garder ma place\u00a0».');
    await expect(page.locator('#invite-doigt')).toHaveCount(0);
    expect(s.faites()).toEqual(['GET /tablee/x']);
    await page.locator('#invite-garder').click();
    await expect(titre(page)).toHaveText('Ta place est gardée');
  });

  test('lâché juste avant la fin : la page le dit, et le même geste repart', async ({ page }) => {
    await jouerLeServeur(page);
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await expect(page.locator('.invite__cest')).toHaveText('Des places dans les bars, les soirs de match.');
    await ecrire(page);
    await (await tenirLeDoigt(page, 900)).lacher();
    await expect(page.locator('.invite__message')).toHaveText('Lâché trop tôt\u00a0? Recommence.');
    await tenirLeDoigt(page, 1700);
    await expect(titre(page)).toHaveText('Ta place est gardée');
    await expect(page.locator('.invite__cest')).toBeHidden();
  });

  test('deux appuis coup sur coup, deux fois « Entrée » : une seule demande de chaque', async ({ page }) => {
    const s = await jouerLeServeur(page);
    const enAttente = [];
    await page.route(/\/guests$/, async (route) => { if (route.request().method() === 'POST') await new Promise((suite) => { enAttente.push(suite); }); await route.fallback(); });
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    await page.locator('#invite-doigt').evaluate((bouton) => { bouton.click(); bouton.click(); });
    await expect.poll(() => enAttente.length).toBe(1);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    expect(enAttente).toHaveLength(1);
    enAttente[0]();
    await expect(titre(page)).toHaveText('Ta place est gardée');
    expect(s.faites()).toEqual(['GET /tablee/x', 'POST /guests', 'POST /tablee/x/join', 'GET /guests/me']);
  });

  test('le doigt qui glisse ailleurs ne garde rien', async ({ page }) => {
    const s = await jouerLeServeur(page);
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    const doigt = await tenirLeDoigt(page, 700);
    await doigt.bouger(90);
    await page.clock.runFor(2000);
    await expect(page.locator('.invite__message')).toHaveText('Lâché trop tôt\u00a0? Recommence.');
    expect(s.faites()).toEqual(['GET /tablee/x']);
  });

  test('il manque le prénom, puis la case : la page dit quoi et y mène, rien ne part', async ({ page }) => {
    const s = await jouerLeServeur(page);
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await (await tenirLeDoigt(page, 1700)).lacher();
    await expect(page.locator('.invite__message')).toHaveText('Écris d’abord ton prénom.');
    await expect(page.locator('#invite-prenom')).toBeFocused();
    await page.fill('#invite-prenom', '   ');
    await (await tenirLeDoigt(page, 100)).lacher();
    await expect(page.locator('.invite__message')).toHaveText('Écris d’abord ton prénom.');
    await page.fill('#invite-prenom', 'Lou');
    await (await tenirLeDoigt(page, 1700)).lacher();
    await expect(page.locator('.invite__message')).toHaveText('Coche d’abord la case des 18\u00a0ans.');
    await expect(page.locator('#invite-age')).toBeFocused();
    expect(s.faites()).toEqual(['GET /tablee/x']);
  });

  for (const hauteur of [664, 760, 932]) {
    test(`le prénom écrit, la case se coche au premier appui et la place se garde, la page ne bouge pas sous le doigt (écran de ${hauteur} px)`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: hauteur });
      await jouerLeServeur(page);
      await page.goto(LIEN);
      const toucher = async (quoi) => { const r = await page.locator(quoi).boundingBox(); await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); };
      await toucher('#invite-prenom');
      await page.keyboard.type('Lou');
      // Le rond monte au-dessus du clavier, puis s’arrête.
      const haut = () => page.locator('.rond-i:not(.rond-i--ami)').evaluate((rond) => Math.round(rond.getBoundingClientRect().top));
      await expect.poll(haut).toBeLessThanOrEqual(12);
      await expect.poll(async () => { const avant = await haut(); await page.waitForTimeout(120); return (await haut()) - avant; }).toBe(0);
      const avant = await haut();
      await toucher('.invite__age');
      await expect(page.locator('#invite-age')).toBeChecked();
      expect(await haut()).toBe(avant);
      await tenirLeDoigtVraiment(page);
      await expect(titre(page)).toHaveText('Ta place est gardée');
      await expect(titre(page)).toBeInViewport();
    });
  }

  test('au clavier : le prénom, la case, puis Entrée garde la place, sans rien tenir', async ({ page }) => {
    await jouerLeServeur(page);
    await page.goto(LIEN);
    await page.locator('#invite-prenom').focus();
    await page.keyboard.type('Lou');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await expect(page.locator('#invite-doigt')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(titre(page)).toHaveText('Ta place est gardée');
  });

  test.describe('animations réduites', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });
    test('un bouton tout de suite, rien à maintenir', async ({ page }) => {
      await jouerLeServeur(page);
      await page.goto(LIEN);
      await expect(page.locator('#invite-doigt')).toHaveCount(0);
      await ecrire(page);
      await page.locator('#invite-garder').click();
      await expect(titre(page)).toHaveText('Ta place est gardée');
    });
  });

  test('gardée une heure avant le match : la page le dit d’abord, puis son QR à un appui', async ({ page }) => {
    await jouerLeServeur(page, { maintenant: () => aParis('20:10') });
    await aLHeure(page, aParis('20:10'));
    await page.goto(LIEN);
    await ecrire(page);
    await tenirLeDoigt(page, 1700);
    await expect(titre(page)).toHaveText('Ta place est gardée');
    await page.locator('#invite-code').click();
    await expect(titre(page)).toHaveText('Montre ce QR à la porte');
  });
});

test.describe('ce que le serveur refuse', () => {
  const REFUS = [
    ['POST /guests', 'POST /guests 400 PSEUDO_REFUSE', 'Choisis un autre prénom.', null],
    ['POST /guests', { status: 404, body: { statusCode: 404, message: 'Not Found' } }, /Plus de place à garder sans compte pour l’instant\. Viens avec la personne qui t’invite/, 'Voir sur la carte'],
    ['POST /guests', { status: 429, body: { statusCode: 429, message: 'Too Many Requests' } }, 'Beaucoup de monde en même temps. Réessaie dans dix secondes.', 'Réessayer'],
    ['POST /tablee/x/join', 'join 410 LIEN_EXPIRE', /Le match a commencé\. Viens directement\.|Cette table n’existe plus\./, null],
    ['POST /tablee/x/join', 'join 404 LIEN_INCONNU', /Ce lien ne mène à aucune table\./, 'Voir les autres bars'],
    ['POST /tablee/x/join', 'hold 409 MATCH_NIGHT_NOT_OPEN (keptUntil)', /le bar ne garde plus de place\. Viens directement\./, 'Voir sur la carte'],
    ['POST /tablee/x/join', 'hold 409 RESERVATIONS_PAS_OUVERTES', /Les places ouvrent à \d\d:\d\d\. Reviens sur ce lien\./, null],
    ['POST /tablee/x/join', { status: 500, body: { statusCode: 500, message: 'Internal server error' } }, 'Ça n’a pas marché. Réessaie.', 'Réessayer'],
    ['POST /tablee/x/join', { status: 403, body: { ok: false, statusCode: 403, reason: 'TABLEE_INDISPONIBLE' } }, 'Cette table n’est pas disponible.', 'Voir les autres bars'],
  ];
  for (const [ou, reponse, phrase, suite] of REFUS) {
    test(`${ou}, ${typeof reponse === 'string' ? reponse : reponse.status} : une phrase, une suite, et la page reste là`, async ({ page }) => {
      await jouerLeServeur(page, { refus: { [ou]: reponse } });
      await aLHeure(page, aParis('17:30'));
      await page.goto(LIEN);
      await ecrire(page);
      await tenirLeDoigt(page, 1700);
      await page.clock.runFor(3000);
      const message = page.locator('.invite__message');
      await expect(message.locator('p')).toHaveText(phrase);
      if (suite) await expect(message.locator('a, button')).toHaveText(suite); else await expect(message.locator('button')).toHaveCount(0);
      await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
      await expect(page.locator('#invite-prenom')).toHaveValue('Lou');
      expect(await message.innerText()).not.toMatch(/[A-Z]{3,}_|undefined|null/);
    });
  }

  test('le réseau se coupe juste après le oui : la place est dite gardée, son code arrive dès qu’il se lit', async ({ page }) => {
    const s = await jouerLeServeur(page, { refus: { 'GET /guests/me': 'coupure' }, maintenant: () => aParis('17:31') });
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    await tenirLeDoigt(page, 1700);
    await expect(titre(page)).toHaveText('Ta place est gardée');
    await expect(page.locator('.languette')).toHaveCount(0);
    await expect(page.locator('.invite__tete .invite__faits')).toContainText('Au bar, ta place est au nom de lou.');
    await expect(page.locator('.invite__conseils .fort')).toHaveText('Ton code arrive dès que le réseau revient. Sans lui, ton prénom et ton numéro, 2037, suffisent au comptoir.');
    delete s.refus['GET /guests/me'];
    await page.clock.runFor(31_000);
    await expect(page.locator('.languette b')).toHaveText('495\u2009260');
  });

  test('le réseau se coupe pendant la demande : la page ne dit ni oui ni non, « Réessayer » le sait', async ({ page }) => {
    const s = await jouerLeServeur(page, { refus: { 'POST /tablee/x/join': 'coupure' } });
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    await tenirLeDoigt(page, 1700);
    await page.clock.runFor(3000);
    await expect(page.locator('.invite__message p')).toHaveText('Pas de réponse. On ne sait pas encore si c’est fait.');
    s.refus['POST /tablee/x/join'] = 'join 409 DEJA_DANS_LA_TABLEE';
    s.page = CHEZ_UN_AMI();
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await expect(titre(page)).toHaveText('Ta place est gardée');
  });

  test('déjà une place à cette heure-là : la page le dit, « Venir à cette table » échange, une fois', async ({ page }) => {
    const s = await jouerLeServeur(page, { refus: { 'POST /tablee/x/join': 'hold 409 DEJA_UNE_PLACE_CE_SOIR' } });
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    // Gardée d’un autre lien, sans que ce navigateur l’ait encore lue.
    s.page = CHEZ_UN_AMI();
    await tenirLeDoigt(page, 1700);
    await expect(page.locator('.invite__message p')).toHaveText('Tu as déjà une place à cette heure-là, au Onze. Si tu viens à cette table, tu la rends.');
    await expect(page.locator('#invite-voir')).toBeVisible();
    s.refus = {};
    await page.getByRole('button', { name: 'Venir à cette table' }).click();
    await expect(titre(page)).toHaveText('Ta place est gardée');
    expect(s.demandes.filter((d) => d.quoi.endsWith('/join')).map((d) => d.corps)).toEqual([{}, { replace: true }]);
  });
});

test.describe('la table est complète', () => {
  const PLEINE = () => ({ ...TABLE_OUVERTE(), taken: 4, open: 0, full: true, bar: { ...TABLE_OUVERTE().bar, slug: 'le-onze' }, keptUntil: '2026-10-13T19:30:00.000Z' });
  const soirees = (plus) => { const bar = corps('GET /public/bars/:slug'); bar.nights = bar.nights.map((n) => ({ ...n, matchId: PLEINE().match.id, reservationsOpen: true, remainingGuestSeats: 3, ...plus })); return { status: 200, body: bar }; };

  test('le bar a encore des places : combien, puis le même geste, et une place à soi', async ({ page }) => {
    const HOLD = 'POST /bars/bar_onze/match-nights/match_psg_lens/reservations';
    const s = await jouerLeServeur(page, { invitation: PLEINE(), refus: { 'GET /public/bars/le-onze': soirees(), [HOLD]: 'POST …/reservations' } });
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await expect(titre(page)).toHaveText('La table est complète');
    await expect(page.locator('.invite__tete .invite__faits')).toContainText('Il reste des places au Onze\u00a0: même bar, autre table.');
    await expect(page.locator('.invite__combien input')).toHaveCount(3);
    await page.locator('.invite__combien label').nth(1).click();
    await ecrire(page);
    s.page = GARDEE();
    await tenirLeDoigt(page, 1700);
    await expect(titre(page)).toHaveText('Ta place est gardée');
    await expect(page.locator('.rond__etiquette')).toHaveText('Tes 2 placesgardées jusqu’à 21:30');
    expect(s.demandes.find((d) => d.quoi === HOLD).corps).toEqual({ partySize: 2 });
  });

  for (const [quoi, plus, attendu] of [['le bar a encore des places : la page les tend', {}, 'La table est complète'], ['le bar n’en a plus : la page reste là, et dit à qui demander', { remainingGuestSeats: 0 }, 'Un ami t’a gardé une place']]) {
    test(`complète pendant qu’il écrivait son prénom, ${quoi}`, async ({ page }) => {
      const invitation = { ...TABLE_OUVERTE(), bar: { ...TABLE_OUVERTE().bar, slug: 'le-onze' } };
      await jouerLeServeur(page, { invitation, refus: { 'POST /tablee/x/join': { status: 409, body: { ok: false, statusCode: 409, reason: 'TABLEE_COMPLETE' } }, 'GET /public/bars/le-onze': soirees(plus) } });
      await aLHeure(page, aParis('17:30'));
      await page.goto(LIEN);
      await ecrire(page);
      await tenirLeDoigt(page, 1700);
      await page.clock.runFor(1000);
      if (attendu === 'La table est complète') {
        await expect(titre(page)).toHaveText(attendu);
        await expect(page.locator('.invite__combien')).toBeVisible();
      } else {
        await expect(page.locator('.invite__message p')).toHaveText('La table vient d’être complète. Demande à la personne qui t’a envoyé ce lien.');
        await expect(page.locator('.invite__message a')).toHaveAttribute('href', '/ce-soir/');
        await expect(titre(page)).toBeVisible();
      }
      await expect(page.locator('#invite-prenom')).toHaveValue(/^Lou$/i);
      await expect(page.locator('#tablee')).toBeHidden();
    });
  }

  test('il lui faudrait un compte pour la prochaine : la page ne lui propose pas une place que le bar refuserait', async ({ page }) => {
    const sienne = { ...RENDUE(), places: [], accountNeeded: { cause: 'SOIREE_MANQUEE', evening: null }, now: new Date(aParis('17:30')).toISOString() };
    await jouerLeServeur(page, { invitation: PLEINE(), page: sienne, refus: { 'GET /public/bars/le-onze': soirees() } });
    await aLHeure(page, aParis('17:30'));
    await retenir(page, suivi(sienne));
    await page.goto(LIEN);
    await expect(titre(page)).toHaveText('La table est complète');
    await expect(page.locator('.invite__combien, #invite-doigt, #invite-prenom')).toHaveCount(0);
    // Ce navigateur retient encore son prénom : de quoi l’effacer reste là.
    await expect(page.locator('#invite-effacer')).toBeVisible();
  });

  for (const [quoi, plus] of [['le bar demande un compte', { remainingGuestSeats: 0 }], ['personne ne garde de place seul sans compte', { remainingGuestSeats: undefined }], ['les places ne sont pas ouvertes', { reservationsOpen: false }]]) {
    test(`${quoi} : la page d’avant, « La table est pleine. »`, async ({ page }) => {
      await jouerLeServeur(page, { invitation: PLEINE(), refus: { 'GET /public/bars/le-onze': soirees(plus) } });
      await page.goto(LIEN);
      await expect(page.locator('#tablee-titre')).toHaveText('La table est pleine.');
      await expect(page.locator('#invite')).toHaveCount(0);
    });
  }
});

test.describe('la soirée avance', () => {
  const ouvrir = async (page, sienne, quand, plus = {}) => {
    const s = await jouerLeServeur(page, { page: sienne, maintenant: () => page.evaluate(() => Date.now()), ...plus });
    s.maintenant = null;
    s.page.now = new Date(quand).toISOString();
    await aLHeure(page, quand);
    await retenir(page, suivi(sienne));
    await page.goto(LIEN);
    // La page a lu une première fois, et compte déjà jusqu’à la suivante.
    await expect.poll(async () => (await memoire(page))?.lueA).toBeGreaterThan(0);
    return s;
  };

  test('devant la porte : le QR se lit avec les six chiffres, le code pend dessous, la page se relit toutes les 5 s', async ({ page }) => {
    const s = await ouvrir(page, CHEZ_UN_AMI(), aParis('20:20'));
    await expect(titre(page)).toHaveText('Montre ce QR à la porte');
    await expect(page.locator('.invite__sur')).toHaveText('Coup d’envoi dans 40\u00a0min');
    await expect(page.locator('.languette--grande')).toContainText('Ça ne marche pas\u00a0? Dis ce code au comptoir.');
    const { default: jsQR } = await import('jsqr');
    const { donnees, cote } = await page.locator('canvas.rond__qr').evaluate((toile) => ({ cote: toile.width, donnees: [...toile.getContext('2d').getImageData(0, 0, toile.width, toile.width).data] }));
    expect(jsQR(Uint8ClampedArray.from(donnees), cote, cote).data).toBe(CHEZ_UN_AMI().code);
    const lectures = () => s.faites().filter((d) => d === 'GET /guests/me').length;
    await expect.poll(lectures).toBe(1);
    await page.clock.runFor(5_100);
    await expect.poll(lectures).toBe(2);
  });

  test('la page cachée ne demande rien ; revenue sous les yeux, elle relit tout de suite', async ({ page }) => {
    const s = await ouvrir(page, CHEZ_UN_AMI(), aParis('20:20'));
    const lectures = () => s.faites().filter((d) => d === 'GET /guests/me').length;
    const cacher = (cachee) => page.evaluate((oui) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => oui }); document.dispatchEvent(new Event('visibilitychange')); }, cachee);
    await expect.poll(lectures).toBe(1);
    await cacher(true);
    await page.clock.runFor(600_000);
    await page.waitForTimeout(100);
    expect(lectures()).toBe(1);
    await cacher(false);
    await expect.poll(lectures).toBe(2);
  });

  test('un téléphone qui retarde de cinq heures : la page vit à l’heure du bar, pas à la sienne', async ({ page }) => {
    const s = await jouerLeServeur(page, { page: CHEZ_UN_AMI(), maintenant: () => aParis('20:20') });
    await aLHeure(page, aParis('15:20'));
    await retenir(page, suivi(s.page));
    await page.goto(LIEN);
    await expect(titre(page)).toHaveText('Montre ce QR à la porte');
    await expect(page.locator('.invite__sur')).toHaveText('Coup d’envoi dans 40\u00a0min');
    await expect(page.locator('#invite')).toHaveAttribute('data-heure', 'lampe');
  });

  test('touché, le sous-bock montre son QR ; touché encore, le QR prend la largeur, puis revient', async ({ page }) => {
    await ouvrir(page, CHEZ_UN_AMI(), aParis('17:30'));
    await expect(titre(page)).toHaveText('Ta place est gardée');
    await page.locator('.rond-i:not(.rond-i--ami)').click({ position: { x: 170, y: 60 } });
    await expect(titre(page)).toHaveText('Montre ce QR à la porte');
    const large = () => page.locator('canvas.rond__qr').evaluate((qr) => qr.getBoundingClientRect().width);
    const avant = await large();
    await page.locator('canvas.rond__qr').click();
    await expect.poll(large).toBeGreaterThan(avant * 1.9);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.locator('canvas.rond__qr').click();
    await expect.poll(large).toBeCloseTo(avant, 0);
  });

  test('l’écran ne s’éteint pas sur le code : seulement là, et plus après le oui du bar', async ({ page }) => {
    await page.addInitScript(() => {
      window.veilles = [];
      Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { const v = new EventTarget(); v.release = async () => { window.veilles.push('rendue'); v.dispatchEvent(new Event('release')); }; window.veilles.push('prise'); return v; } } });
    });
    const s = await ouvrir(page, CHEZ_UN_AMI(), aParis('17:30'));
    const veilles = () => page.evaluate(() => window.veilles);
    await page.locator('.invite__titre').click();
    expect(await veilles()).toEqual([]);
    await page.locator('#invite-code').click();
    await expect.poll(veilles).toEqual(['prise']);
    s.page = ENTRE();
    await page.clock.runFor(31_000);
    await expect(titre(page)).toHaveText('Tu y es.');
    await expect.poll(veilles).toEqual(['prise', 'rendue']);
  });

  test('le bar dit oui : le tampon tombe tout seul, à l’heure de l’arrivée, et la page l’annonce', async ({ page }) => {
    const s = await ouvrir(page, CHEZ_UN_AMI(), aParis('20:20'));
    await expect(titre(page)).toHaveText('Montre ce QR à la porte');
    s.page = ENTRE();
    await page.clock.runFor(5_100);
    await expect(titre(page)).toHaveText('Tu y es.');
    await expect(page.locator('.rond__tampon')).toHaveText('ARRIVÉE20:10');
    await expect(page.locator('#invite [role=status]')).toContainText('Tu y es.');
    await expect(page.locator('.languette, .rond__qr')).toHaveCount(0);
  });

  test('le lendemain : « Tu y étais », le sous-bock, le jour où il s’efface, et « Le garder »', async ({ page }) => {
    await ouvrir(page, LENDEMAIN(), aParis('11:00', 14));
    await expect(titre(page)).toHaveText('Tu y étais.');
    await expect(page.locator('.invite__sous')).toContainText('Sans compte, il s’efface le 12 novembre.');
    await expect(page.locator('#invite')).toHaveAttribute('data-heure', 'jour');
    await page.locator('#invite-garder-sous-bock').click();
    await page.fill('#invite-email', 'ana@example.com');
    await page.getByRole('button', { name: 'Recevoir un code' }).click();
    await page.fill('#invite-chiffres', '482 913');
    await page.getByRole('button', { name: 'Garder', exact: true }).click();
    await expect(titre(page)).toHaveText('C’est gardé.');
    // Le site ne garde ni l’adresse, ni la clé, ni les six chiffres.
    const reste = JSON.stringify(await memoire(page));
    expect(reste).not.toMatch(/ana@example\.com|482913|369079/);
    expect(await memoire(page)).toMatchObject({ cle: null, page: null, partie: { vers: 'compte' } });
    await page.reload();
    await expect(titre(page)).toHaveText('C’est gardé.');
  });

  test('l’heure est passée, ou le bar a annulé : la page le dit, et la suite', async ({ page }) => {
    await ouvrir(page, RENDUE(), aParis('21:40'));
    await expect(titre(page)).toHaveText('Ta place n’est plus gardée');
    await expect(page.locator('.rond__heure')).toHaveText('Le bar t’attendait jusqu’à21:30');
    await expect(page.locator('.rond__qr, .languette, .rond__etiquette')).toHaveCount(0);
  });
  test('la soirée annulée : personne d’autre ne peut le lui dire', async ({ page }) => {
    await ouvrir(page, ANNULEE(), aParis('19:05'));
    await expect(titre(page)).toHaveText('Le Onze a annulé la soirée');
    await expect(page.locator('.invite__sous').getByRole('link', { name: 'Voir les autres bars' })).toHaveAttribute('href', '/ce-soir/');
  });

  test('« Je suis en retard » : l’heure dite, et jusqu’à quand le bar attend vraiment', async ({ page }) => {
    await ouvrir(page, CHEZ_UN_AMI(), aParis('20:20'));
    await page.locator('#invite-retard').click();
    await expect(page.locator('#invite-question')).toBeFocused();
    await page.getByRole('button', { name: '20\u00a0min' }).click();
    await expect(page.locator('.invite__message')).toHaveText(/^Le bar est prévenu\u00a0: tu arrives vers \d\d:\d\d\. Il t’attend jusqu’à 21:30\.$/);
    await expect(page.locator('#invite-retard')).toHaveCount(0);
  });

  test('« Je ne viens plus » : la question d’abord, puis le siège revient à la table et l’invitation avec lui', async ({ page }) => {
    const s = await ouvrir(page, CHEZ_UN_AMI(), aParis('17:30'));
    await page.locator('#invite-rendre').click();
    await expect(page.locator('.invite__question')).toContainText('Elle revient à la table de la personne qui t’invite.');
    await page.locator('#invite-non').click();
    expect(s.faites()).not.toContain('DELETE /tablee/table_1/members/me');
    await page.locator('#invite-rendre').click();
    await page.locator('#invite-oui').click();
    await expect(page.locator('.invite__message')).toHaveText('Ta place est rendue.');
    await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
  });

  for (const [bouton, quand] of [['#invite-rendre', '17:30'], ['#invite-rendre', '20:20'], ['#invite-retard', '20:20'], ['#invite-effacer', '17:30'], ['#invite-effacer', '20:20']]) {
    test(`deux appuis coup sur coup sur ${bouton}, à ${quand} : la question s’ouvre, et rien n’est rendu, dit ni effacé`, async ({ page }) => {
      for (const [width, height] of [[320, 568], [390, 664], [412, 915]]) {
        await page.setViewportSize({ width, height });
        const s = await ouvrir(page, CHEZ_UN_AMI(), aParis(quand));
        await page.locator(bouton).scrollIntoViewIfNeeded();
        const r = await page.locator(bouton).boundingBox();
        const appui = () => page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
        await appui();
        await page.waitForTimeout(140);
        await appui();
        await page.waitForTimeout(250);
        await expect(page.locator('.invite__question')).toBeVisible();
        expect(s.faites().filter((d) => /^DELETE|delete$|late$/.test(d)), `${width} × ${height}`).toEqual([]);
        await page.unrouteAll({ behavior: 'ignoreErrors' });
      }
    });
  }

  test('« Effacer mes données » : la question, puis plus rien dans ce navigateur, et la page le dit', async ({ page }) => {
    const s = await ouvrir(page, CHEZ_UN_AMI(), aParis('17:30'));
    await page.locator('#invite-effacer').click();
    await expect(page.locator('.invite__question')).toContainText('plus rien ne mène à toi');
    await page.locator('#invite-oui').click();
    await expect(titre(page)).toHaveText('C’est effacé.');
    expect(s.faites()).toContain('POST /auth/account/delete');
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
    await page.reload();
    await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
  });

  test('la même place dans deux onglets : ce qui change dans l’un se voit dans l’autre, et aucun ne s’emballe', async ({ page, context }) => {
    await ouvrir(page, CHEZ_UN_AMI(), aParis('17:30'));
    const autre = await context.newPage();
    const s = await jouerLeServeur(autre, { page: CHEZ_UN_AMI() });
    s.page.now = new Date(aParis('17:30')).toISOString();
    await aLHeure(autre, aParis('17:30'));
    await autre.goto(LIEN);
    await expect(titre(autre)).toHaveText('Ta place est gardée');
    for (const onglet of [page, autre]) await onglet.evaluate(() => { window.echos = 0; addEventListener('storage', () => { window.echos += 1; }); });
    await page.waitForTimeout(800);
    for (const onglet of [page, autre]) expect(await onglet.evaluate(() => window.echos)).toBeLessThanOrEqual(2);
    await autre.locator('#invite-effacer').click();
    await autre.locator('#invite-oui').click();
    await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
  });

  test('effacé sur l’autre appareil, ou au bout de trente jours : la page recommence sans un mot', async ({ page }) => {
    const s = await ouvrir(page, CHEZ_UN_AMI(), aParis('17:30'));
    s.page = null;
    s.refus['GET /guests/me'] = REPONSES['401'];
    await page.clock.runFor(31_000);
    await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  });
});

test.describe('sans réseau', () => {
  test('à la porte, réseau coupé : le QR et le code restent là, et la page le dit sans s’alarmer', async ({ page }) => {
    const s = await jouerLeServeur(page, { page: CHEZ_UN_AMI() });
    s.page.now = new Date(aParis('20:20')).toISOString();
    await aLHeure(page, aParis('20:20'));
    await retenir(page, suivi(CHEZ_UN_AMI()));
    await page.goto(LIEN);
    await expect(titre(page)).toHaveText('Montre ce QR à la porte');
    s.refus = { 'GET /guests/me': 'coupure', 'POST /guests/session': 'coupure' };
    for (let i = 0; i < 6; i += 1) { await page.clock.runFor(5_000); await page.waitForTimeout(30); }
    await expect(page.locator('.invite__reseau')).toHaveText('Pas de réseau\u00a0: ton QR et ton code marchent quand même.');
    await expect(page.locator('.languette b')).toHaveText('495\u2009260');
    await expect(page.locator('canvas.rond__qr')).toBeVisible();
  });
  test('l’heure passe sans réseau : la page ne promet plus la place, et garde le code', async ({ page }) => {
    const s = await jouerLeServeur(page, { page: CHEZ_UN_AMI(), refus: { 'GET /guests/me': 'coupure', 'POST /guests/session': 'coupure', 'GET /tablee/x': 'coupure' } });
    expect(s.page.places).toHaveLength(1);
    await aLHeure(page, aParis('21:35'));
    await retenir(page, suivi(CHEZ_UN_AMI()));
    await page.goto(LIEN);
    await expect(page.locator('.invite__tete .invite__faits')).toContainText('Ta place était gardée jusqu’à 21:30. Montre quand même ton code à la porte.');
    await expect(page.locator('.languette b')).toHaveText('495\u2009260');
  });
});

test('la clé, le code du lien, les six chiffres et le prénom ne vont ni dans une adresse, ni dans un titre, ni dans la console', async ({ page }) => {
  const [adresses, dits] = [[], []];
  page.on('request', (r) => adresses.push(r.url()));
  page.on('console', (m) => dits.push(m.text()));
  const s = await jouerLeServeur(page);
  await page.context().route('https://www.google.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<p>La carte</p>' }));
  await aLHeure(page, aParis('17:30'));
  await page.goto(LIEN);
  await ecrire(page, 'Prénomrare');
  await tenirLeDoigt(page, 1700);
  await expect(titre(page)).toHaveText('Ta place est gardée');
  const { cle } = await memoire(page);
  expect(cle).toMatch(/^[A-Za-z0-9_-]{43}$/);
  const partout = [...adresses, ...dits, page.url(), await page.title(), ...s.demandes.map((d) => JSON.stringify(d.entetes))].join('\n');
  for (const secret of [cle, '495260', 'Prénomrare', encodeURIComponent('Prénomrare')]) expect(partout).not.toContain(secret);
  expect(s.demandes.filter((d) => JSON.stringify(d.corps ?? '').includes(cle)).map((d) => d.quoi)).toEqual(['POST /guests']);
  // Le code de la table n’est que dans l’adresse de la page et dans les demandes au serveur : ni écrit ailleurs, ni dit à qui l’on va voir ensuite.
  expect([...dits, await page.title(), await page.locator('#invite').innerText()].join('\n')).not.toContain(LIEN_DU_CONTRAT);
  const carte = page.context().waitForEvent('request', (r) => r.url().startsWith('https://www.google.com/maps/'));
  await page.locator('.invite__tete a').first().click();
  const demande = await carte;
  expect(demande.url()).not.toContain(LIEN_DU_CONTRAT);
  expect((await demande.allHeaders()).referer ?? '').not.toContain('/t/');
});

test('l’anglais : toute la page, son titre d’onglet et sa langue ; on change d’un appui', async ({ browser, baseURL }) => {
  const contexte = await browser.newContext({ baseURL, locale: 'en-GB', timezoneId: 'America/New_York', viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();
  await jouerLeServeur(page);
  await aLHeure(page, aParis('17:30'));
  await page.goto(LIEN);
  await expect(titre(page)).toHaveText('A friend saved you a seat');
  await expect(page.locator('.invite__tete .invite__faits')).toContainText('Tonight at 21:00 · Le Onze');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('A friend saved you a seat — Baromatch');
  await expect(page.locator('.lien-evitement')).toHaveText('Skip to content');
  expect((await page.locator('#invite').innerText()).replace('Français', '')).not.toMatch(/[éèêàùç]|\bgardée/);
  await page.locator('#invite-langue').click();
  await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.locator('.lien-evitement')).toHaveText('Aller au contenu');
  // Son choix tient : la page rouverte lui parle toujours français.
  await page.reload();
  await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
  await contexte.close();
});

test('dans une autre appli : le conseil d’ouvrir son navigateur vient avant la place, jamais après', async ({ browser, baseURL }) => {
  const agent = 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.58 Mobile Safari/537.36 Instagram 355.1.0.44.103 Android';
  const contexte = await browser.newContext({ baseURL, userAgent: agent, locale: 'fr-FR', viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await contexte.newPage();
  await jouerLeServeur(page);
  await aLHeure(page, aParis('17:30'));
  await page.goto(LIEN);
  await expect(page.locator('.invite__ailleurs')).toContainText('Tu es dans Instagram.');
  await expect(page.locator('.invite__ailleurs a')).toHaveAttribute('href', `intent://baromatch.fr${LIEN}#Intent;scheme=https;end`);
  await ecrire(page);
  await tenirLeDoigt(page, 1700);
  await expect(titre(page)).toHaveText('Ta place est gardée');
  await expect(page.locator('.invite__ailleurs')).toHaveCount(0);
  await expect(page.locator('.invite__conseils')).toContainText('Pour la revoir, rouvre le même lien dans Instagram.');
  await contexte.close();
});

test('l’adresse du serveur est la même partout : invite.js, tablee.js, et ce que la page a le droit de joindre', () => {
  const lu = (fichier) => readFileSync(path.join(racine, fichier), 'utf8');
  const [, api] = /const API = "([^"]+)"/.exec(lu('invite.js'));
  expect(lu('tablee.js')).toContain(`var API = "${api}"`);
  expect(lu('404.html')).toContain(`connect-src 'self' ${new URL(api).origin};`);
});

test.describe('l’appli', () => {
  const PLAY = 'https://play.google.com/store/apps/details?id=fr.exemple.baromatch';
  const ouvrir = async (page, appli) => {
    const s = await jouerLeServeur(page, { page: CHEZ_UN_AMI(), refus: { 'POST /guests/transfer': 'POST /guests/transfer' } });
    s.page.now = new Date(aParis('17:30')).toISOString();
    await aLHeure(page, aParis('17:30'));
    await retenir(page, suivi(CHEZ_UN_AMI()));
    if (appli) await page.route('**/marque.json', (route) => route.fulfill({ json: { appli } }));
    const marque = page.waitForResponse('**/marque.json');
    await page.goto(LIEN);
    await marque;
    await expect(titre(page)).toHaveText('Ta place est gardée');
  };
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' });

  test('rien tant que marque.json ne dit pas qu’on peut l’installer', async ({ page }) => {
    await ouvrir(page, null);
    await expect(page.locator('#invite-appli, #invite-store')).toHaveCount(0);
    expect(await page.locator('#invite').innerText()).not.toMatch(/App Store|Google Play|bientôt|appli\b/i);
  });
  test('ouverte sur un autre téléphone que le sien : toujours rien', async ({ page }) => {
    await ouvrir(page, { ouverte: true, android: '', iphone: 'https://apps.apple.com/fr/app/id0000000000' });
    await expect(page.locator('#invite-appli, #invite-store')).toHaveCount(0);
  });
  test('ouverte : « L’appli, gratuite » mène au store, « Ouvrir dans l’appli » emmène la place, son code après le « # » seulement', async ({ page }) => {
    await ouvrir(page, { ouverte: true, android: PLAY, iphone: '' });
    await expect(page.locator('#invite-store')).toHaveText('L’appli, gratuite');
    await expect(page.locator('#invite-store')).toHaveAttribute('href', PLAY);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Page.enable');
    const partie = new Promise((suite) => { cdp.on('Page.frameRequestedNavigation', ({ url }) => suite(url)); });
    await page.locator('#invite-appli').click();
    expect(await partie).toMatch(/^baromatch:\/\/ta-place#p=[A-Za-z0-9_-]+$/);
    expect(new URL(page.url()).hash).toBe('');
  });
});

test.describe('le revenir voir', () => {
  test('il a déjà une clé ici : son prénom est écrit et ne se change pas, son autre place est à un appui', async ({ page }) => {
    const autre = CHEZ_UN_AMI();
    Object.assign(autre.places[0].barMatch.bar, { id: 'bar_autre', name: 'Chez Momo' });
    Object.assign(autre.places[0].barMatch.match, { id: 'match_om_ol', startAt: new Date(aParis('21:00', 17)).toISOString() });
    autre.now = new Date(aParis('17:30')).toISOString();
    await jouerLeServeur(page, { page: autre });
    await aLHeure(page, aParis('17:30'));
    await retenir(page, suivi(autre, { liens: {} }));
    await page.goto(LIEN);
    await expect(titre(page)).toHaveText('Un ami t’a gardé une place');
    await expect(page.locator('#invite-prenom')).toHaveValue(autre.user.username);
    await expect(page.locator('#invite-prenom')).not.toBeEditable();
    await expect(page.locator('#invite-age')).toBeChecked();
    await expect(page.locator('.invite__aussi')).toContainText('Tu as aussi une place samedi 17 octobre, chez Momo.');
    await page.locator('#invite-voir').click();
    await expect(titre(page)).toHaveText('Ta place est gardée');
    await expect(page.locator('.invite__tete .invite__faits')).toContainText('Chez Momo');
  });

  test('gardée dans un autre navigateur : la question a sa réponse dans la page, à un appui, et l’adresse où écrire', async ({ page }) => {
    await jouerLeServeur(page);
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    const reponse = page.locator('.invite__perdue');
    await expect(reponse.locator('p').first()).toBeHidden();
    await reponse.getByText('Tu as déjà gardé ta place\u00a0?').click();
    await expect(reponse).toContainText('Sinon, dis ton prénom et ton numéro au comptoir, ça suffit.');
    await expect(reponse).toContainText('Écris à contact@baromatch.fr avec ton numéro, le bar, la soirée et ton prénom.');
    await expect(reponse.getByRole('link')).toHaveAttribute('href', 'mailto:contact@baromatch.fr');
  });

  test('un navigateur qui ne retient rien : la place se garde quand même, et la page dit quoi retenir', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('fermé', 'SecurityError'); } }); });
    await jouerLeServeur(page);
    await aLHeure(page, aParis('17:30'));
    await page.goto(LIEN);
    await ecrire(page);
    await tenirLeDoigt(page, 1700);
    await expect(titre(page)).toHaveText('Ta place est gardée');
    await expect(page.locator('.languette b')).toHaveText('495\u2009260');
    await expect(page.locator('.invite__conseils')).toContainText('ce navigateur oubliera cette page\u00a0: retiens ton prénom et ton numéro, 2037.');
    await expect(page.locator('.invite__conseils')).not.toContainText('rouvre le même lien');
  });
});

// ---------- Lisible par tous ----------

/** Le réglage du téléphone, là dès l’ouverture : la feuille de style de tout le site le reçoit. */
const agrandir = (page, pourcent) => page.route('**/styles.css', async (route) => {
  const reponse = await route.fetch();
  await route.fulfill({ response: reponse, body: `${await reponse.text()}\nhtml { font-size: ${pourcent}%; }` });
});

/** Ce qu’on lit ou touche et qui sort de l’écran : la page rogne ce qui dépasse, sa largeur seule ne le dirait pas. */
const horsDeLEcran = (page) => page.evaluate(() => [...document.querySelectorAll('#invite :is(h1, h2, p, li, a, button, input, label, summary, legend, b)')]
  .filter((n) => n.offsetParent && !n.closest('.rond-i--ami, .visuellement-cache') && n.getBoundingClientRect().width > 1)
  .filter((n) => { const { left, right } = n.getBoundingClientRect(); return left < -1 || right > innerWidth + 1; }).map((n) => n.textContent.trim().slice(0, 40)));

const ECRANS = {
  invitation: [null, aParis('17:30')], gardee: [CHEZ_UN_AMI, aParis('17:30')], porte: [CHEZ_UN_AMI, aParis('20:20')], entree: [ENTRE, aParis('20:15')], souvenir: [LENDEMAIN, aParis('11:00', 14)],
  rendue: [RENDUE, aParis('21:40')], annulee: [ANNULEE, aParis('19:05')],
};
for (const [nom, [sienne, quand]] of Object.entries(ECRANS)) {
  for (const { largeur, texte } of [{ largeur: 390, texte: 100 }, { largeur: 320, texte: 100 }, { largeur: 320, texte: 200 }, { largeur: 1280, texte: 100 }]) {
    test(`${nom}, à ${largeur} px, texte à ${texte} % : aucune violation axe, rien ne déborde, cibles d’au moins 44 px`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 844 });
      const s = await jouerLeServeur(page, { page: sienne?.() ?? null });
      if (s.page) { s.page.now = new Date(quand).toISOString(); await retenir(page, suivi(sienne())); }
      await aLHeure(page, quand);
      if (texte !== 100) await agrandir(page, texte);
      await page.goto(LIEN);
      await expect(titre(page)).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'la page déborde').toBeLessThanOrEqual(0);
      expect(await horsDeLEcran(page), 'coupé au bord de l’écran').toEqual([]);
      // Le code se lit en entier, quelle que soit la taille du texte : rien ne passe devant ses chiffres.
      const chiffres = page.locator('.languette b');
      if (await chiffres.count()) {
        await chiffres.scrollIntoViewIfNeeded();
        const devant = await chiffres.evaluate((b) => {
          const { left, right, top, bottom } = b.getBoundingClientRect();
          const points = [0.08, 0.5, 0.92].flatMap((x) => [0.2, 0.8].map((y) => document.elementFromPoint(left + (right - left) * x, top + (bottom - top) * y)));
          return points.filter((n) => !n?.closest('.languette') && !n?.contains(b)).map((n) => n?.className ?? 'hors de l’écran');
        });
        expect(devant, 'quelque chose couvre les six chiffres').toEqual([]);
      }
      // Rien ne se pose sur la ligne d’en dessous : le carton, le code, puis les mots.
      const blocs = await page.evaluate(() => ['.invite__tete', '.rond-i:not(.rond-i--ami)', '.languette b', '.languette', '.invite__redit', '.invite__sous', '.invite__pied'].flatMap((quoi) => {
        const bloc = document.querySelector(`#invite ${quoi}`);
        const r = bloc?.getBoundingClientRect();
        return !r || r.height < 2 || getComputedStyle(bloc).position === 'absolute' ? [] : [{ quoi, haut: Math.round(r.top), bas: Math.round(r.bottom), gauche: r.left }];
      }));
      if (largeur < 960) for (const [i, bloc] of blocs.entries()) if (i && bloc.quoi !== '.languette') expect(bloc.haut, `${bloc.quoi} passe sous ${blocs[i - 1].quoi}`).toBeGreaterThanOrEqual(blocs[i - 1].bas - 2);
      const petites = await page.locator('#invite :is(a, button, input, label.invite__age)').evaluateAll((tous) => tous.filter((n) => n.offsetParent && !(n.matches('input[type=checkbox]')))
        .map((n) => [n.id || n.textContent, Math.round(n.getBoundingClientRect().height)]).filter(([, h]) => h < 44));
      expect(petites).toEqual([]);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target).join(' ; ')}`)).toEqual([]);
    });
  }
}

const QUESTIONS = { retard: [CHEZ_UN_AMI, aParis('20:20'), '#invite-retard'], rendre: [CHEZ_UN_AMI, aParis('17:30'), '#invite-rendre'], effacer: [CHEZ_UN_AMI, aParis('17:30'), '#invite-effacer'], 'garder le sous-bock': [LENDEMAIN, aParis('11:00', 14), '#invite-garder-sous-bock'] };
for (const [nom, [sienne, quand, bouton]] of Object.entries(QUESTIONS)) {
  for (const { largeur, texte, langue } of [{ largeur: 320, texte: 100, langue: 'en' }, { largeur: 320, texte: 200, langue: 'fr' }]) {
    test(`la question « ${nom} », à ${largeur} px, texte à ${texte} %, en ${langue} : entière, sans violation axe, cibles d’au moins 44 px`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 640 });
      const s = await jouerLeServeur(page, { page: sienne() });
      s.page.now = new Date(quand).toISOString();
      await retenir(page, suivi(sienne(), { langue }));
      await aLHeure(page, quand);
      if (texte !== 100) await agrandir(page, texte);
      await page.goto(LIEN);
      await page.locator(bouton).click();
      await expect(page.locator('.invite__question')).toBeVisible();
      expect(await horsDeLEcran(page), 'coupé au bord de l’écran').toEqual([]);
      // Les trois minutes tiennent sur une ligne ; au texte agrandi, elles passent dessous plutôt que de sortir.
      if (nom === 'retard') expect(new Set(await page.locator('.invite__minutes button').evaluateAll((tous) => tous.map((n) => Math.round(n.getBoundingClientRect().top)))).size === 1).toBe(texte === 100);
      const petites = await page.locator('.invite__question :is(button, input)').evaluateAll((tous) => tous.map((n) => [n.textContent, Math.round(n.getBoundingClientRect().height)]).filter(([, h]) => h < 44));
      expect(petites).toEqual([]);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target).join(' ; ')}`)).toEqual([]);
    });
  }
}

test('les noms les plus longs, 20 signes, à 320 px, texte à 200 % : rien ne sort de l’écran, de l’invitation à la porte', async ({ page }) => {
  const long = 'wwwwwwwwwwwwwwwwwwww';
  const sienne = CHEZ_UN_AMI();
  sienne.user.username = long;
  sienne.places[0].tablee.hostPseudo = long;
  sienne.places[0].tablee.members[0].pseudo = long;
  await page.setViewportSize({ width: 320, height: 640 });
  await agrandir(page, 200);
  const s = await jouerLeServeur(page, { invitation: { ...TABLE_OUVERTE(), host: { pseudo: long } } });
  await aLHeure(page, aParis('20:10'));
  await page.goto(LIEN);
  await expect(titre(page)).toContainText(long);
  expect(await horsDeLEcran(page)).toEqual([]);
  s.page = sienne;
  s.page.now = new Date(aParis('20:10')).toISOString();
  await page.evaluate((retenu) => localStorage.setItem('baromatch:invite', JSON.stringify({ v: 1, ecart: 0, ...retenu })), suivi(sienne));
  await page.reload();
  await expect(titre(page)).toHaveText('Montre ce QR à la porte');
  await expect(page.locator('#invite')).toContainText(long);
  expect(await horsDeLEcran(page)).toEqual([]);
});

test('un navigateur d’avant 2023, sans les règles récentes de la feuille : le rond, le geste et le code tiennent quand même', async ({ page }) => {
  await page.route('**/invite.css', async (route) => {
    const reponse = await route.fetch();
    const feuille = (await reponse.text()).replace(/@supports \(width: 1cqi\)[^\n]*\n/, '').replace(/@container [\s\S]*?\n\}\n/, '').replace(/ font-size: clamp\([^;]*cqi[^;]*;/, '').replace('container-type: inline-size; ', '');
    expect(feuille).not.toMatch(/cqi|:has\(|@container/);
    await route.fulfill({ response: reponse, body: feuille });
  });
  await jouerLeServeur(page, { maintenant: () => aParis('20:10') });
  await aLHeure(page, aParis('20:10'));
  await page.goto(LIEN);
  expect((await page.locator('.rond-i:not(.rond-i--ami)').boundingBox()).width).toBeGreaterThan(300);
  await ecrire(page);
  await tenirLeDoigt(page, 1700);
  await page.locator('#invite-code').click();
  // La languette glisse de sous le rond, puis s’arrête : ses chiffres sont alors entiers.
  const sousLeRond = async () => { const [rond, chiffres] = await Promise.all(['.rond-i:not(.rond-i--ami)', '.languette--grande b'].map((quoi) => page.locator(quoi).boundingBox())); return Math.round(chiffres.y - rond.y - rond.height); };
  await expect.poll(sousLeRond, { message: 'le rond couvre les six chiffres' }).toBeGreaterThanOrEqual(-2);
});

test('rien ne saute : l’invitation arrive après la page, puis la place, sans que ce qu’on voit ne bouge', async ({ page }) => {
  await page.addInitScript(() => { window.sauts = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.sauts += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  await jouerLeServeur(page);
  await page.goto(LIEN);
  await expect(titre(page)).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(await page.evaluate(() => window.sauts)).toBeLessThanOrEqual(0.01);
});

test('le lien d’un ami sans place à garder : simulerLInvitation d’avant donne toujours la page d’avant', async ({ page }) => {
  await simulerLInvitation(page);
  await page.goto(LIEN);
  await expect(page.locator('#tablee-titre')).toHaveText('Une place t’attend.');
  await expect(page.locator('#invite')).toHaveCount(0);
});

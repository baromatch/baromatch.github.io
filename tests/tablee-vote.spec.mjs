// « On va où ? » sur la page d’un lien de tablée (/t/‹code›, servie par 404.html et tablee.js) : un ami sans l’appli ouvre le
// lien du groupe WhatsApp et vote en deux appuis, sans compte et sans nom. La page lit
// l’invitation, voit « VOTE_EN_COURS », lit le vote (2 ou 3 bars, leurs votes, leurs places, la fin), vote par un code tiré au
// hasard par le navigateur, relit toutes les 30 s, et dit la fin : table gardée, sans place, annulé. Vote éteint, code inconnu,
// serveur muet : une page claire, jamais cassée. L’invitation d’une tablée reste celle de tests/tablee.spec.mjs.
import { test, expect } from '@playwright/test';
import { arreterLHorloge as arreterLHorlogeA } from './outils/horloge.mjs';
import { INVITATION } from './outils/invitation.mjs';
import { violationsAxe } from './outils/axe.mjs';
import { lireLesDebordements } from './outils/debordements.mjs';
import { APRES_UN_VOTE, CODE, LE_VOTE, LIEN, MAINTENANT, VOTE_EN_COURS, simulerLeVote } from './outils/vote.mjs';

const CLE = `baromatch:vote:${CODE}`;
const BASE64URL = /^[A-Za-z0-9_-]{22,64}$/;
const SANS_NOM = /Nico_B|Lea_93|Hugo_75/;

const ouvrir = async (page, scenario, largeur = 360) => {
  await page.clock.setFixedTime(MAINTENANT);
  const journal = await simulerLeVote(page, scenario);
  await page.setViewportSize({ width: largeur, height: 800 });
  await page.goto(LIEN);
  return journal;
};

const barre = (page, nom) => page.locator('.tablee__vote-bar', { hasText: nom });
const lireLaMemoire = (page) => page.evaluate((cle) => localStorage.getItem(cle), CLE);
const texteDe = (page) => page.locator('#tablee-vote').evaluate((v) => v.innerText.replace(/\s+/g, ' ').trim());

test('un lien de vote : le match, les 3 bars dans l’ordre de l’hôte avec leurs votes et leurs places, la fin du vote', async ({ page }) => {
  const journal = await ouvrir(page, {});
  await expect(page.locator('#tablee-titre')).toHaveText('On va où ?');
  await expect(page).toHaveTitle('On va où ? — Baromatch');
  await expect(page.locator('#tablee-etat')).toHaveText('Touche le bar où tu veux aller. Tu peux changer d’avis jusqu’à la fin du vote.');
  await expect(page.locator('#tablee-vote-match')).toHaveText('Paris Saint-Germain – Olympique de MarseilleCe soir, coup d’envoi à 21 h');
  const bars = page.locator('.tablee__vote-bar');
  await expect(bars).toHaveCount(3);
  const lignes = await bars.evaluateAll((l) => l.map((b) => b.innerText.replace(/\s+/g, ' ').trim()));
  expect(lignes).toEqual([
    'Le Comptoir 12 rue Oberkampf, 75011 Paris 12 places en ligne Assez de place pour la table 2 votes',
    'Chez Lulu 8 rue de la Roquette, 75011 Paris Presque complet Pas assez de place pour toute la table 1 vote',
    'La Cantine 8 rue de la Roquette, 75011 Paris Complet Aucun vote',
  ]);
  await expect(page.locator('#tablee-vote-total')).toHaveText('3 personnes ont voté.');
  await expect(page.locator('#tablee-vote-fin')).toHaveText('Le vote se ferme au plus tard à 18 h 12, dans 42 min.');
  // Rien d’une tablée qui n’existe pas encore : ni carte, ni « Tu n’as pas l’appli ? », ni la définition.
  for (const id of ['#tablee-carte', '#tablee-venir', '#tablee-definition', '#tablee-reessayer']) await expect(page.locator(id)).toBeHidden();
  await expect(page.locator('.tablee__vote-prive')).toHaveText('Sans compte : ton choix est lié à un code tiré au hasard par ton navigateur, jamais à ton nom. Ce que ça garde');
  await expect(page.locator('.tablee__vote-prive a')).toHaveAttribute('href', '/confidentialite.html#on-va-ou');
  await expect(page.getByRole('link', { name: 'Me prévenir au lancement' })).toBeVisible();
  // Lire ne garde rien : pas de code tiré, rien dans le stockage, tant qu’on ne vote pas.
  expect(await lireLaMemoire(page)).toBeNull();
  expect(journal.invitations).toHaveLength(1);
  expect(journal.lectures).toHaveLength(1);
  expect(journal.bulletins).toHaveLength(0);
});

test('deux appuis : le lien, puis un bar. Le bulletin ne porte que le bar et le code, sans cookie ni en-tête de compte', async ({ page }) => {
  const journal = await ouvrir(page, {});
  await barre(page, 'Le Comptoir').click();
  await expect(page.locator('#tablee-vote-message')).toHaveText('C’est noté : Le Comptoir. Tu peux changer d’avis jusqu’à la fin du vote.');
  expect(journal.bulletins).toHaveLength(1);
  const { corps, entetes, adresse } = journal.bulletins[0];
  expect(Object.keys(corps).sort()).toEqual(['barId', 'voterToken']);
  expect(corps.barId).toBe('bar_comptoir');
  expect(corps.voterToken).toMatch(BASE64URL);
  // Au moins 128 bits (16 octets) tirés au hasard : 22 caractères de base64url au moins.
  expect(corps.voterToken.length).toBeGreaterThanOrEqual(22);
  // Le code part dans le corps seulement : jamais dans l’adresse ni dans un en-tête.
  expect(adresse).toBe(`https://api-production-8ce4.up.railway.app/api/tablee/${CODE}/vote`);
  expect(JSON.stringify(entetes)).not.toContain(corps.voterToken);
  expect(entetes['content-type']).toContain('application/json');
  expect(entetes.cookie).toBeUndefined();
  expect(entetes.authorization).toBeUndefined();
  // La réponse du serveur est le vote : les compteurs et « Ton choix » viennent d’elle.
  await expect(barre(page, 'Le Comptoir')).toHaveAttribute('aria-pressed', 'true');
  await expect(barre(page, 'Le Comptoir')).toContainText('Ton choix');
  await expect(barre(page, 'Le Comptoir')).toContainText('3 votes');
  await expect(barre(page, 'Chez Lulu')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#tablee-vote-total')).toHaveText('4 personnes ont voté.');
  // Le navigateur garde le code et le choix, rien d’autre, sous une clé qui nomme le code du lien.
  expect(JSON.parse(await lireLaMemoire(page))).toEqual({ jeton: corps.voterToken, choix: 'bar_comptoir' });
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([CLE]);
  expect(await page.evaluate(() => document.cookie)).toBe('');
});

test('changer d’avis : le même code, un autre bar ; en revenant sur le lien, le choix est encore montré', async ({ page }) => {
  const journal = await ouvrir(page, {
    bulletins: [
      { statut: 200, corps: APRES_UN_VOTE(LE_VOTE(), 'bar_comptoir') },
      { statut: 200, corps: APRES_UN_VOTE(APRES_UN_VOTE(LE_VOTE(), 'bar_comptoir'), 'bar_lulu', 'bar_comptoir') },
    ],
  });
  await barre(page, 'Le Comptoir').click();
  await expect(barre(page, 'Le Comptoir')).toHaveAttribute('aria-pressed', 'true');
  await barre(page, 'Chez Lulu').click();
  await expect(barre(page, 'Chez Lulu')).toHaveAttribute('aria-pressed', 'true');
  await expect(barre(page, 'Le Comptoir')).toHaveAttribute('aria-pressed', 'false');
  expect(journal.bulletins.map((b) => b.corps.barId)).toEqual(['bar_comptoir', 'bar_lulu']);
  expect(journal.bulletins[1].corps.voterToken).toBe(journal.bulletins[0].corps.voterToken);
  // Le serveur ne redit pas le choix d’un navigateur à la lecture : la page le retrouve dans ce que le navigateur garde.
  await page.reload();
  await expect(barre(page, 'Chez Lulu')).toHaveAttribute('aria-pressed', 'true');
  await expect(barre(page, 'Chez Lulu')).toContainText('Ton choix');
  expect(JSON.parse(await lireLaMemoire(page)).choix).toBe('bar_lulu');
});

test('un code par navigateur et par vote : deux navigateurs, deux codes ; un autre vote, un autre code', async ({ browser }) => {
  const codes = [];
  for (const chemin of [LIEN, LIEN, '/t/mnpqrstuvwxy']) {
    const contexte = await browser.newContext({ locale: 'fr-FR', timezoneId: 'Europe/Paris' });
    const page = await contexte.newPage();
    await page.clock.setFixedTime(MAINTENANT);
    const journal = await simulerLeVote(page, {});
    await page.goto(chemin);
    await page.locator('.tablee__vote-bar').first().click();
    await expect(page.locator('#tablee-vote-message')).toContainText('C’est noté');
    codes.push(journal.bulletins[0].corps.voterToken);
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([`baromatch:vote:${chemin.slice(3)}`]);
    await contexte.close();
  }
  expect(new Set(codes).size).toBe(3);
  for (const c of codes) expect(Buffer.from(c.replace(/-/g, '+').replace(/_/g, '/'), 'base64').length).toBeGreaterThanOrEqual(16);
});

test('le code vient du générateur sûr du navigateur ; sans lui, la page ne vote pas plutôt que de tirer un code qui se devine', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'crypto', { value: undefined, configurable: true }); });
  const journal = await ouvrir(page, {});
  await barre(page, 'Le Comptoir').click();
  await expect(page.locator('#tablee-vote-message')).toHaveText('Ce navigateur ne peut pas envoyer ton vote. Ouvre le lien dans un autre, ou vote dans l’appli.');
  expect(journal.bulletins).toHaveLength(0);
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
});

test('sans stockage local (navigation privée) : le vote part, et le même code sert au vote suivant de la visite', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('fermé', 'SecurityError'); }, configurable: true });
  });
  const journal = await ouvrir(page, {});
  await barre(page, 'Le Comptoir').click();
  await expect(barre(page, 'Le Comptoir')).toHaveAttribute('aria-pressed', 'true');
  await barre(page, 'Chez Lulu').click();
  // Le second bar pris, et lui seul : « un bar pris » était déjà vrai avant ce second appui, et se lisait parfois avant qu’il parte.
  await expect(barre(page, 'Chez Lulu')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.tablee__vote-bar[aria-pressed="true"]')).toHaveCount(1);
  expect(journal.bulletins).toHaveLength(2);
  expect(journal.bulletins[1].corps.voterToken).toBe(journal.bulletins[0].corps.voterToken);
});

test('aucun nom : le serveur n’en envoie pas, et la page n’en montre aucun même s’il en glisse un', async ({ page }) => {
  const avecDesNoms = LE_VOTE({ host: { pseudo: 'Nico_B' }, voters: [{ pseudo: 'Lea_93' }, { pseudo: 'Hugo_75' }], bars: LE_VOTE().bars.map((b) => ({ ...b, voters: ['Lea_93'] })) });
  await ouvrir(page, { lectures: [{ statut: 200, corps: avecDesNoms }] });
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
  expect(await page.locator('body').innerText()).not.toMatch(SANS_NOM);
  expect(await page.title()).not.toMatch(SANS_NOM);
});

// Les refus du serveur, dits avec les mots de la page (jamais le « reason »).
for (const cas of [
  { nom: 'bar hors vote (400 REQUETE_INVALIDE)', reponse: { statut: 400, corps: { reason: 'REQUETE_INVALIDE' } }, dit: 'Ce bar ne fait pas partie du vote.' },
  { nom: 'vote complet (409 VOTE_COMPLET)', reponse: { statut: 409, corps: { reason: 'VOTE_COMPLET' } }, dit: 'Le vote est complet : il y a déjà autant de votes que de places à la table.' },
  { nom: 'trop de demandes (429)', reponse: { statut: 429, corps: { reason: 'THROTTLED' } }, dit: 'Trop de demandes. Réessaie dans une minute.' },
  { nom: 'panne du serveur (500)', reponse: { statut: 500 }, dit: 'Ton vote n’est pas parti. Réessaie dans un moment.' },
  { nom: 'coupure du réseau', reponse: 'coupure', dit: 'Ton vote n’est pas parti. Réessaie dans un moment.' },
]) {
  test(`un vote refusé : ${cas.nom}, dit avec les mots de la page, le vote reste là`, async ({ page }) => {
    await ouvrir(page, { bulletins: [cas.reponse] });
    await barre(page, 'Le Comptoir').click();
    await expect(page.locator('#tablee-vote-message')).toHaveText(cas.dit);
    expect(await texteDe(page)).not.toMatch(/REQUETE_INVALIDE|VOTE_COMPLET|THROTTLED/);
    await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
    await expect(page.locator('.tablee__vote-bar[aria-pressed="true"]')).toHaveCount(0);
  });
}

test('un vote refusé par 409 VOTE_TERMINE : « Le vote est fini. », puis la page relit le vote et dit où il en est', async ({ page }) => {
  const journal = await ouvrir(page, {
    bulletins: [{ statut: 409, corps: { reason: 'VOTE_TERMINE' } }],
    lectures: [{ statut: 200, corps: LE_VOTE() }, { statut: 200, corps: LE_VOTE({ state: 'CLOSING' }) }],
  });
  await barre(page, 'Le Comptoir').click();
  await expect(page.locator('#tablee-titre')).toHaveText('Le vote est fini.');
  await expect(page.locator('#tablee-etat')).toHaveText('Baromatch demande la table aux bars. Cette page se met à jour toute seule.');
  expect(journal.lectures).toHaveLength(2);
});

test('un code refusé comme mal formé (400 JETON_INVALIDE) : un code neuf, une seule fois, sans rien dire à celui qui vote', async ({ page }) => {
  const journal = await ouvrir(page, {
    bulletins: [{ statut: 400, corps: { reason: 'JETON_INVALIDE' } }, { statut: 200, corps: APRES_UN_VOTE(LE_VOTE(), 'bar_comptoir') }],
  });
  await barre(page, 'Le Comptoir').click();
  await expect(barre(page, 'Le Comptoir')).toHaveAttribute('aria-pressed', 'true');
  expect(journal.bulletins).toHaveLength(2);
  expect(journal.bulletins[1].corps.voterToken).not.toBe(journal.bulletins[0].corps.voterToken);
  expect(JSON.parse(await lireLaMemoire(page)).jeton).toBe(journal.bulletins[1].corps.voterToken);
});

test('un code refusé deux fois : la page n’insiste pas, elle dit que le vote n’est pas parti', async ({ page }) => {
  const journal = await ouvrir(page, { bulletins: [{ statut: 400, corps: { reason: 'JETON_INVALIDE' } }] });
  await barre(page, 'Le Comptoir').click();
  await expect(page.locator('#tablee-vote-message')).toHaveText('Ton vote n’est pas parti. Réessaie dans un moment.');
  expect(journal.bulletins).toHaveLength(2);
});

// Relire toutes les 30 s (la page ne reçoit rien toute seule) tant que le vote est ouvert ou en cours de clôture ; s’arrêter à la fin.
const horloge = (page) => arreterLHorlogeA(page, MAINTENANT.getTime() + 1000);

// Fait avancer l’horloge arrêtée, par petits pas, jusqu’à ce que le faux serveur ait reçu la n-ième lecture et que la page ait
// eu le temps d’en traiter la réponse (sinon le pas suivant partirait avant que la page n’ait programmé sa relecture).
const jusqua = async (page, journal, n) => {
  for (let pas = 0; pas < 400 && journal.lectures.length < n; pas++) {
    await page.clock.runFor(5_000);
    await page.waitForTimeout(20);
  }
  expect(journal.lectures.length).toBe(n);
  await page.waitForTimeout(150);
};

test('le vote se relit toutes les 30 s : les compteurs et le décompte suivent, le bouton touché garde le focus', async ({ page }) => {
  await horloge(page);
  const journal = await simulerLeVote(page, {
    lectures: [
      { statut: 200, corps: LE_VOTE() },
      { statut: 200, corps: LE_VOTE({ totalVotes: 5, bars: LE_VOTE().bars.map((b) => ({ ...b, votes: b.barId === 'bar_lulu' ? 3 : b.votes })) }) },
    ],
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(LIEN);
  await expect(barre(page, 'Chez Lulu')).toContainText('1 vote');
  await barre(page, 'Chez Lulu').focus();
  await page.clock.runFor(29_000);
  expect(journal.lectures).toHaveLength(1);
  await page.clock.runFor(1_000);
  await expect(barre(page, 'Chez Lulu')).toContainText('3 votes');
  await expect(page.locator('#tablee-vote-total')).toHaveText('5 personnes ont voté.');
  // 30 s de plus : 41 min 29 s restent, dites « dans 42 min » (arrondi vers le haut, jamais « 0 » avant la fin).
  await expect(page.locator('#tablee-vote-fin')).toHaveText('Le vote se ferme au plus tard à 18 h 12, dans 42 min.');
  expect(journal.lectures).toHaveLength(2);
  await page.clock.runFor(30_000);
  await expect(page.locator('#tablee-vote-fin')).toHaveText('Le vote se ferme au plus tard à 18 h 12, dans 41 min.');
  expect(journal.lectures).toHaveLength(3);
  // Les boutons ne sont pas refaits : le focus du clavier est resté sur celui qu’il tenait.
  expect(await page.evaluate(() => document.activeElement.textContent)).toContain('Chez Lulu');
});

test('une relecture qui échoue laisse le vote affiché ; la suivante réussit', async ({ page }) => {
  await horloge(page);
  const journal = await simulerLeVote(page, {
    lectures: [{ statut: 200, corps: LE_VOTE() }, 'coupure', { statut: 200, corps: LE_VOTE({ totalVotes: 4, bars: LE_VOTE().bars.map((b) => ({ ...b, votes: b.barId === 'bar_cantine' ? 1 : b.votes })) }) }],
  });
  await page.goto(LIEN);
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
  await jusqua(page, journal, 2);
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
  await expect(page.locator('#tablee-reessayer')).toBeHidden();
  await jusqua(page, journal, 3);
  await expect(barre(page, 'La Cantine')).toContainText('1 vote');
  expect(journal.lectures).toHaveLength(3);
});

test('à la clôture : « Le vote est fini. », les bars ne se touchent plus ; puis la table gardée, et la page cesse de relire', async ({ page }) => {
  await horloge(page);
  const journal = await simulerLeVote(page, {
    lectures: [
      { statut: 200, corps: LE_VOTE() },
      { statut: 200, corps: LE_VOTE({ state: 'CLOSING' }) },
      { statut: 200, corps: LE_VOTE({ state: 'KEPT', outcome: { barId: 'bar_comptoir' } }) },
    ],
  });
  await page.goto(LIEN);
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
  await page.clock.runFor(30_000);
  await expect(page.locator('#tablee-titre')).toHaveText('Le vote est fini.');
  await expect(page.locator('#tablee-vote-fin')).toBeHidden();
  await expect(barre(page, 'Le Comptoir')).toHaveAttribute('aria-disabled', 'true');
  // aria-disabled : le bouton se touche encore (il garde le focus), mais ne vote plus.
  await barre(page, 'Chez Lulu').click({ force: true });
  expect(journal.bulletins).toHaveLength(0);
  await expect(page.locator('#tablee-vote-message')).toHaveText('Le vote est fini.');

  await page.clock.runFor(30_000);
  await expect(page.locator('#tablee-titre')).toHaveText('C’est réglé.');
  await expect(page).toHaveTitle('C’est réglé — Baromatch');
  await expect(page.locator('#tablee-etat')).toHaveText('La table est gardée. Voilà où vous allez.');
  await expect(page.locator('#tablee-vote')).toBeHidden();
  await expect(page.locator('#tablee-bar')).toContainText('Le Comptoir');
  await expect(page.locator('#tablee-bar')).toContainText('12 rue Oberkampf, 75011 Paris');
  await expect(page.locator('#tablee-bar a')).toHaveText('Voir sur la carte');
  await expect(page.locator('#tablee-match')).toHaveText('Paris Saint-Germain – Olympique de Marseille');
  await expect(page.locator('#tablee-heure')).toHaveText('Ce soir, coup d’envoi à 21 h');
  await expect(page.locator('#tablee-venir')).toBeVisible();
  await page.clock.runFor(120_000);
  expect(journal.lectures).toHaveLength(3);
});

test('une table gardée sans bar que la page connaisse : « C’est réglé. », et demander le bar à la personne qui invite', async ({ page }) => {
  await ouvrir(page, { lectures: [{ statut: 200, corps: LE_VOTE() }] });
  // Le même lien, une fois le vote gardé, répond l’invitation de la tablée (tests/tablee.spec.mjs) : ici le vote lu dit KEPT sans bar.
  await page.unroute(/api-production-8ce4/);
  await simulerLeVote(page, { lectures: [{ statut: 200, corps: LE_VOTE({ state: 'KEPT' }) }] });
  await page.reload();
  await expect(page.locator('#tablee-titre')).toHaveText('C’est réglé.');
  await expect(page.locator('#tablee-etat')).toHaveText('La table est gardée. Demande le bar à la personne qui t’invite.');
});

test('la table gardée : le même lien répond l’invitation de la tablée, que la page montre (le bar, l’heure, les places)', async ({ page }) => {
  await horloge(page);
  const journal = await simulerLeVote(page, {
    invitation: [VOTE_EN_COURS, { statut: 200, corps: INVITATION }],
    lectures: [{ statut: 200, corps: LE_VOTE() }, { statut: 200, corps: LE_VOTE({ state: 'KEPT', outcome: { barId: 'bar_comptoir' } }) }],
  });
  await page.goto(LIEN);
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
  await page.clock.runFor(30_000);
  await expect(page.locator('#tablee-titre')).toHaveText('Une place t’attend.');
  await expect(page.locator('#tablee-etat')).toHaveText('Il reste 3 places à la table de Nico_B.');
  await expect(page.locator('#tablee-heure')).toHaveText('Ce soir, coup d’envoi à 21 hArrivée prévue à 20 h 30');
  await expect(page.locator('#tablee-vote')).toBeHidden();
  expect(journal.invitations).toHaveLength(2);
  await page.clock.runFor(120_000);
  expect(journal.lectures).toHaveLength(2);
});

test('la table gardée dont l’invitation est pleine : « La table est pleine. », jamais une place promise', async ({ page }) => {
  await horloge(page);
  await simulerLeVote(page, {
    invitation: [VOTE_EN_COURS, { statut: 200, corps: { ...INVITATION, open: 0, full: true } }],
    lectures: [{ statut: 200, corps: LE_VOTE() }, { statut: 200, corps: LE_VOTE({ state: 'KEPT', outcome: { barId: 'bar_comptoir' } }) }],
  });
  await page.goto(LIEN);
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
  await page.clock.runFor(30_000);
  await expect(page.locator('#tablee-titre')).toHaveText('La table est pleine.');
});

// Une relecture refusée : trop de demandes ou panne passagère, le vote reste ; le vote qui n’existe plus, pas de boutons vivants.
test('une relecture refusée par 429 ou 500 laisse le vote affiché et réessaie', async ({ page }) => {
  await horloge(page);
  const journal = await simulerLeVote(page, { lectures: [{ statut: 200, corps: LE_VOTE() }, { statut: 429 }, { statut: 500 }, { statut: 200, corps: LE_VOTE({ totalVotes: 9 }) }] });
  await page.goto(LIEN);
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
  for (let n = 2; n <= 4; n++) {
    await jusqua(page, journal, n);
    await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
  }
  await expect(page.locator('#tablee-vote-total')).toHaveText('9 personnes ont voté.');
  expect(journal.lectures).toHaveLength(4);
});

test('une relecture qui répond 410 : plus de boutons vivants ni de relecture, la panne', async ({ page }) => {
  await horloge(page);
  const journal = await simulerLeVote(page, { lectures: [{ statut: 200, corps: LE_VOTE() }, { statut: 410 }] });
  await page.goto(LIEN);
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
  await page.clock.runFor(30_000);
  await expect(page.locator('#tablee-etat')).toHaveText(PANNE_DU_VOTE);
  await expect(page.locator('#tablee-vote')).toBeHidden();
  await page.clock.runFor(120_000);
  expect(journal.lectures).toHaveLength(2);
});

// Les réponses arrivent dans le désordre : une lecture plus ancienne que celle déjà montrée n’écrit plus rien.
test('une lecture partie avant un vote et arrivée après lui ne fait pas revenir les compteurs en arrière', async ({ page }) => {
  const lenteEtVieille = () => new Promise((suite) => setTimeout(() => suite({ statut: 200, corps: LE_VOTE() }), 700));
  const journal = await ouvrir(page, { lectures: [{ statut: 200, corps: LE_VOTE() }, lenteEtVieille] });
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
  // L’onglet revient : une lecture part, lente ; le vote part ensuite et revient d’abord.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(() => journal.lectures.length).toBe(2);
  await barre(page, 'Le Comptoir').click();
  await expect(barre(page, 'Le Comptoir')).toContainText('3 votes');
  await page.waitForTimeout(1_000);
  await expect(barre(page, 'Le Comptoir')).toContainText('3 votes');
  await expect(barre(page, 'Le Comptoir')).toContainText('Ton choix');
  await expect(page.locator('#tablee-vote-total')).toHaveText('4 personnes ont voté.');
});

test('un deuxième appui pendant que le premier vote part : « Un instant », un seul bulletin ; ensuite le vote se change', async ({ page }) => {
  // La réponse au premier vote ne part qu’une fois le deuxième appui fait : le test la libère lui-même, sans compter sur une durée.
  let liberer;
  const lent = (corps) => new Promise((suite) => { liberer = () => suite({ statut: 200, corps: APRES_UN_VOTE(LE_VOTE(), corps.barId) }); });
  const journal = await ouvrir(page, { bulletins: [lent] });
  await barre(page, 'Le Comptoir').click();
  await expect.poll(() => journal.bulletins.length).toBe(1);
  await barre(page, 'Chez Lulu').click();
  await expect(page.locator('#tablee-vote-message')).toHaveText('Un instant : ton vote part.');
  expect(journal.bulletins).toHaveLength(1);
  liberer();
  await expect(barre(page, 'Le Comptoir')).toHaveAttribute('aria-pressed', 'true');
  expect(journal.bulletins).toHaveLength(1);
  await expect(page.locator('#tablee-vote-message')).toHaveText('C’est noté : Le Comptoir. Tu peux changer d’avis jusqu’à la fin du vote.');
  await barre(page, 'Chez Lulu').click();
  await expect.poll(() => journal.bulletins.length).toBe(2);
});

// Un vote fini sans table : le lien répond 410 (« LIEN_EXPIRE »), la page lit alors le vote pour dire pourquoi.
for (const cas of [
  { nom: 'sans place (NO_PLACE)', etat: 'NO_PLACE', titre: 'Aucune table n’a pu être gardée.', dit: 'Aucun des bars n’avait la place pour toute la table. Demande à la personne qui t’invite où vous allez.' },
  { nom: 'annulé (CANCELLED)', etat: 'CANCELLED', titre: 'Le vote est annulé.', dit: 'Le vote a été arrêté. Demande à la personne qui t’invite où vous allez.' },
]) {
  test(`un vote ${cas.nom} : « ${cas.titre} », rien d’autre que « Me prévenir au lancement »`, async ({ page }) => {
    const journal = await ouvrir(page, { invitation: { statut: 410, corps: { reason: 'LIEN_EXPIRE' } }, lectures: [{ statut: 200, corps: LE_VOTE({ state: cas.etat }) }] });
    await expect(page.locator('#tablee-titre')).toHaveText(cas.titre);
    await expect(page.locator('#tablee-etat')).toHaveText(cas.dit);
    await expect(page.locator('#tablee-vote')).toBeHidden();
    await expect(page.locator('#tablee-appli .tablee__bouton')).toBeVisible();
    await expect(page).toHaveTitle(`${cas.titre.replace(/\.$/, '')} — Baromatch`);
    expect(journal.lectures).toHaveLength(1);
  });
}

test('une invitation terminée (410) qui n’est le lien d’aucun vote : « Cette invitation est terminée. », comme avant', async ({ page }) => {
  await ouvrir(page, { invitation: { statut: 410, corps: { reason: 'LIEN_EXPIRE' } }, lectures: [{ statut: 404, corps: { reason: 'LIEN_INCONNU' } }] });
  await expect(page.locator('#tablee-titre')).toHaveText('Cette invitation est terminée.');
  await expect(page.locator('#tablee-etat')).toHaveText('Le match a commencé, ou la tablée n’existe plus.');
});

test('une invitation terminée dont le vote ne se lit pas : la même fin, sans panne', async ({ page }) => {
  await ouvrir(page, { invitation: { statut: 410 }, lectures: ['coupure'] });
  await expect(page.locator('#tablee-titre')).toHaveText('Cette invitation est terminée.');
  await ouvrir(page, { invitation: { statut: 410 }, lectures: [{ statut: 200, corps: LE_VOTE({ state: 'KEPT' }) }] });
  await expect(page.locator('#tablee-titre')).toHaveText('Cette invitation est terminée.');
});

// Le vote éteint, le lien inconnu, le serveur muet : une page claire.
test('un lien qu’aucun vote ni aucune tablée ne connaît (vote éteint, lien inventé) : « Ce lien ne mène à aucune tablée. »', async ({ page }) => {
  const journal = await ouvrir(page, { invitation: { statut: 404, corps: { reason: 'LIEN_INCONNU' } } });
  await expect(page.locator('#tablee-titre')).toHaveText('Ce lien ne mène à aucune tablée.');
  await expect(page.locator('#tablee-vote')).toBeHidden();
  expect(journal.lectures).toHaveLength(0);
});

test('le vote disparaît entre l’invitation et sa lecture (404) : « Ce lien ne mène à aucune tablée. »', async ({ page }) => {
  await ouvrir(page, { lectures: [{ statut: 404, corps: { reason: 'LIEN_INCONNU' } }] });
  await expect(page.locator('#tablee-titre')).toHaveText('Ce lien ne mène à aucune tablée.');
});

const PANNE_DU_VOTE = 'Le vote ne s’affiche pas pour l’instant. Réessaie dans un moment, ou demande le bar à la personne qui t’invite.';
for (const cas of [
  { nom: 'une panne du serveur (500)', lectures: [{ statut: 500 }] },
  { nom: 'une coupure du réseau', lectures: ['coupure'] },
  { nom: 'une réponse qui n’est pas du JSON', lectures: [{ statut: 200, corps: '<html>erreur</html>' }] },
  { nom: 'un vote sans bar', lectures: [{ statut: 200, corps: LE_VOTE({ bars: [] }) }] },
  { nom: 'un bar sans nom', lectures: [{ statut: 200, corps: LE_VOTE({ bars: [{ barId: 'bar_x', name: ' ' }] }) }] },
  { nom: 'un état que la page ne connaît pas', lectures: [{ statut: 200, corps: LE_VOTE({ state: 'BIZARRE' }) }] },
]) {
  test(`${cas.nom} en lisant le vote : la panne, « Réessayer », jamais une page vide`, async ({ page }) => {
    await ouvrir(page, { lectures: cas.lectures });
    await expect(page.locator('#tablee-titre')).toHaveText('Une tablée t’attend.');
    await expect(page.locator('#tablee-etat')).toHaveText(PANNE_DU_VOTE);
    await expect(page.locator('#tablee-reessayer')).toBeVisible();
    await expect(page.locator('#tablee-vote')).toBeHidden();
    await expect(page.getByRole('link', { name: 'Me prévenir au lancement' })).toBeVisible();
  });
}

test('un serveur muet 8 s en lisant le vote : la panne ; « Réessayer » relit et le vote s’affiche', async ({ page }) => {
  await horloge(page);
  const journal = await simulerLeVote(page, { lectures: ['silence', { statut: 200, corps: LE_VOTE() }] });
  await page.goto(LIEN);
  // Le minuteur de 8 s part avec la lecture du vote : on attend qu’elle soit partie avant de faire avancer l’horloge.
  await expect.poll(() => journal.lectures.length).toBe(1);
  await page.clock.runFor(7_900);
  await expect(page.locator('#tablee-etat')).toHaveText('On regarde l’invitation…');
  await page.clock.runFor(200);
  await expect(page.locator('#tablee-etat')).toHaveText(PANNE_DU_VOTE);
  await page.locator('#tablee-reessayer').click();
  await expect(page.locator('#tablee-titre')).toHaveText('On va où ?');
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
  expect(journal.lectures).toHaveLength(2);
});

test('une invitation en 409 pour une autre raison que « VOTE_EN_COURS » : la panne, sans lire de vote', async ({ page }) => {
  const journal = await ouvrir(page, { invitation: { statut: 409, corps: { reason: 'AUTRE' } } });
  await expect(page.locator('#tablee-etat')).toHaveText('L’invitation ne s’affiche pas pour l’instant. Réessaie dans un moment, ou demande le bar et l’heure à la personne qui t’invite.');
  expect(journal.lectures).toHaveLength(0);
});

test('l’invitation d’une tablée ordinaire (200) ne lit aucun vote, et ne garde rien dans le navigateur', async ({ page }) => {
  const journal = await ouvrir(page, { invitation: { statut: 200, corps: INVITATION } });
  await expect(page.locator('#tablee-titre')).toHaveText('Une place t’attend.');
  expect(journal.lectures).toHaveLength(0);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('sans l’appli ni compte : un lien de vote ouvert depuis www renvoie vers https://baromatch.fr, même chemin', async ({ page, baseURL }) => {
  await page.clock.setFixedTime(MAINTENANT);
  await simulerLeVote(page, {});
  await page.route(/^https?:\/\/(www\.)?baromatch\.fr\//, async (route) => {
    const url = new URL(route.request().url());
    try { await route.fulfill({ response: await route.fetch({ url: `${baseURL}${url.pathname}${url.search}` }) }); } catch (erreur) {
      if (!/disposed|closed|already handled/i.test(erreur.message)) throw erreur;
    }
  });
  await page.goto(`https://www.baromatch.fr${LIEN}?depuis=whatsapp`);
  await page.waitForURL(`https://baromatch.fr${LIEN}?depuis=whatsapp`);
  await expect(page.locator('.tablee__vote-bar')).toHaveCount(3);
});

// ---------- « Ouvrir dans l’appli », sur Android, pour qui l’a déjà ----------

test.describe('sur Android', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' });
  test('un lien de vote propose « Ouvrir dans l’appli » ; pas dans l’état « vote fini sans table »', async ({ page }) => {
    await ouvrir(page, {});
    await expect(page.locator('#tablee-ouvrir-lien')).toBeVisible();
    await ouvrir(page, { invitation: { statut: 410 }, lectures: [{ statut: 200, corps: LE_VOTE({ state: 'NO_PLACE' }) }] });
    await expect(page.locator('#tablee-ouvrir')).toBeHidden();
  });
});

// ---------- Le vote se voit et se touche à toutes les tailles ----------

for (const largeur of [320, 360, 1280]) {
  test(`à ${largeur} px, le vote voté : aucune violation axe, des cibles de 44 px, rien ne sort de l’écran, même à 200 % de texte`, async ({ page }) => {
    await ouvrir(page, {}, largeur);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await barre(page, 'Le Comptoir').click();
    await expect(barre(page, 'Le Comptoir')).toHaveAttribute('aria-pressed', 'true');
    expect(await violationsAxe(page)).toEqual([]);
    const cibles = await page.locator('.tablee__vote-bar').evaluateAll((l) => l.map((b) => b.getBoundingClientRect()));
    for (const c of cibles) {
      expect(c.height).toBeGreaterThanOrEqual(44);
      expect(c.width).toBeGreaterThanOrEqual(Math.min(largeur - 32, 280));
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const lu = await lireLesDebordements(page);
    expect(lu.dehors).toEqual([]);
    expect(lu.defile, 'la page défile de côté').toBe(false);
  });
}

test('le vote qui arrive après une demi-seconde ne fait pas sauter la page', async ({ page }) => {
  await page.clock.setFixedTime(MAINTENANT);
  await simulerLeVote(page, { lectures: [() => new Promise((suite) => setTimeout(() => suite({ statut: 200, corps: LE_VOTE() }), 500))] });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(LIEN);
  await expect(page.locator('.tablee__vote-bar').first()).toBeVisible();
  const decalage = await page.evaluate(() => new Promise((resoudre) => {
    let total = 0;
    new PerformanceObserver((liste) => {
      for (const entree of liste.getEntries()) if (!entree.hadRecentInput) total += entree.value;
    }).observe({ type: 'layout-shift', buffered: true });
    setTimeout(() => resoudre(total), 300);
  }));
  expect(decalage).toBeLessThanOrEqual(0.05);
});

// ---------- Ce que la page dit en dehors du vote ----------

// Depuis le 15 décembre 2026, la même page sert aussi la demande d’une bande au patron d’un bar (/d/‹code›) : l’aperçu dit
// ce qui est vrai pour chacun de ces liens, sans annoncer le vote, qu’un patron ne verrait pas.
test('la page d’un lien a un aperçu vrai pour chaque lien qu’elle sert (WhatsApp lit ces balises sans lancer le script)', async ({ page }) => {
  await simulerLeVote(page, {});
  await page.goto(LIEN);
  const lu = await page.evaluate(() => ({
    description: document.querySelector('meta[name="description"]').content,
    og: document.querySelector('meta[property="og:description"]').content,
  }));
  expect(lu.description).toBe('Le match, le bar, l’heure et la bande : ouvre le lien, même sans l’appli.');
  expect(lu.og).toBe(lu.description);
});

// ---------- La page Confidentialité dit ce que le vote garde (la ligne du propriétaire, 12 et 14 nov. 2026) ----------

test.describe('la page Confidentialité', () => {
  test.use({ javaScriptEnabled: false });
  const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();

  test('la ligne validée sur les votes « On va où ? », et ce que le navigateur garde', async ({ page }) => {
    await page.goto('/confidentialite.html');
    const durees = normaliser(await page.locator('#combien-de-temps ~ ul').first().innerText());
    expect(durees).toContain('Les votes « On va où ? » (les bars proposés, le nombre de places, le choix de chacun) : effacés le lendemain du match, ou avec ton compte. Sans compte, ton choix est lié à un code tiré au hasard par ton navigateur ou par l’appli, jamais à ton nom.');
    const vote = normaliser(await page.locator('#on-va-ou').evaluate((h) => { let t = ''; for (let e = h.nextElementSibling; e && e.tagName !== 'H3'; e = e.nextElementSibling) t += ` ${e.innerText}`; return t; }));
    expect(vote).toContain('sans compte et sans nom');
    expect(vote).toContain('ce code et le bar que tu as choisi, dans son stockage local');
    expect(vote).toContain('Ton navigateur les garde jusqu’à ce que tu effaces les données du site.');
    expect(vote).not.toMatch(/!/);
    // Le lien de la page de vote arrive ici, à cette ancre.
    await expect(page.locator('#on-va-ou')).toHaveCount(1);
    await expect(page.locator('.document__date')).toHaveText('Mise à jour le 28 décembre 2026');
  });
});

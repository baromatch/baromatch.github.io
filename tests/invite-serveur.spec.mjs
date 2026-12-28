// Ce que la page d’un invité demande au serveur (invite-serveur.mjs), et ce que ce navigateur retient (invite-memoire.mjs). Le serveur
// est joué par ses vraies réponses enregistrées. Ce qui compte ici : une place gardée ne se perd jamais dans un réseau faible, et la
// clé, seul chemin de retour, ne sort que dans le corps de deux demandes.
import { test, expect } from '@playwright/test';
import { creerLaMemoire, CLE_DU_STOCKAGE } from '../invite-memoire.mjs';
import { creerLeServeur } from '../invite-serveur.mjs';
import { CHEZ_UN_AMI, corps, GARDEE, REPONSES } from './outils/reponses-invite.mjs';

const API = 'https://api.exemple/api';
const CLE = /^[A-Za-z0-9_-]{43}$/;

// Un stockage de navigateur, et sa version fermée (navigation privée, données bloquées).
const stockage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), m }; };
const stockageFerme = { getItem() { throw new Error('fermé'); }, setItem() { throw new Error('fermé'); }, removeItem() { throw new Error('fermé'); } };

// Le réseau : une suite de réponses par « METHODE chemin », la dernière se répète. 'coupure' : pas de réseau ; 'silence' : jamais de réponse.
const reseau = (table, { surAppel } = {}) => {
  const appels = [];
  const chercher = async (url, options) => {
    const chemin = `${options.method} ${url.slice(API.length)}`;
    appels.push({ chemin, corps: options.body === undefined ? undefined : JSON.parse(options.body), entetes: options.headers, options, url });
    surAppel?.(appels.at(-1));
    const suite = table[chemin];
    if (!suite) throw new Error(`demande inattendue : ${chemin}`);
    const r = [suite].flat()[Math.min(appels.filter((a) => a.chemin === chemin).length, [suite].flat().length) - 1];
    if (r === 'coupure') throw new TypeError('Failed to fetch');
    if (r === 'silence') return new Promise((_, rejeter) => options.signal?.addEventListener('abort', () => rejeter(new Error('abandon'))));
    const { status, body } = typeof r === 'string' ? REPONSES[r] : r;
    return { status, json: async () => { if (body === undefined) throw new SyntaxError('vide'); return structuredClone(body); } };
  };
  return { chercher, appels, chemins: () => appels.map((a) => a.chemin) };
};

const monter = (table, { ferme = false, connu = null, surAppel, delai = 40 } = {}) => {
  const boite = ferme ? stockageFerme : stockage();
  if (connu) boite.setItem(CLE_DU_STOCKAGE, JSON.stringify({ v: 1, liens: {}, ...connu }));
  const memoire = creerLaMemoire(() => boite);
  const horloge = { maintenant: 1_000_000 };
  const r = reseau(table, { surAppel });
  const serveur = creerLeServeur({ api: API, chercher: r.chercher, memoire, maintenant: () => horloge.maintenant, attendre: async () => {}, delai });
  return { ...r, serveur, memoire, boite, horloge };
};
const INVITE = { cle: 'a'.repeat(43), pseudo: 'lou' };
const JOIN = 'POST /tablee/tag6sunxkpmw/join';
const [PLACE] = CHEZ_UN_AMI().places;

test('devenir invité : la clé est dans le navigateur AVANT la première demande, tirée au hasard, 256 bits', async () => {
  let gardeeAvant = null;
  const m = monter({ 'POST /guests': 'POST /guests' }, { surAppel: () => { gardeeAvant = JSON.parse(m.boite.getItem(CLE_DU_STOCKAGE)).cle; } });
  const r = await m.serveur.devenir({ prenom: '  Sami ', langue: 'fr' });
  expect(r.ok).toBe(true);
  expect(gardeeAvant).toMatch(CLE);
  expect(m.appels[0].corps).toEqual({ guestKey: gardeeAvant, nickname: 'Sami', ageConfirmed: true, language: 'fr' });
  expect(m.memoire.lire().pseudo).toBe(corps('POST /guests').user.username);
});

test('deux navigateurs, deux clés ; le même navigateur garde la sienne d’un essai à l’autre', async () => {
  const [un, deux] = [monter({ 'POST /guests': ['coupure', 'coupure', 'coupure', 'POST /guests'] }), monter({ 'POST /guests': 'POST /guests' })];
  expect((await un.serveur.devenir({ prenom: 'Sami', langue: 'fr' })).raison).toBe('RESEAU');
  await un.serveur.devenir({ prenom: 'Sami', langue: 'fr' });
  await deux.serveur.devenir({ prenom: 'Sami', langue: 'fr' });
  expect(new Set(un.appels.map((a) => a.corps.guestKey)).size).toBe(1);
  expect(deux.appels[0].corps.guestKey).not.toBe(un.appels[0].corps.guestKey);
});

test('la clé ne part que dans le corps des deux demandes qui l’attendent : jamais dans une adresse, un en-tête ou ailleurs', async () => {
  const m = monter({
    'POST /guests': 'POST /guests', 'POST /guests/session': 'POST /guests/session', [JOIN]: 'POST /tablee/:code/join', 'GET /guests/me': 'GET /guests/me (at a friend’s table)',
    [`DELETE /tablee/${PLACE.tablee.id}/members/me`]: 'DELETE /tablee/:tableeId/members/me', 'POST /auth/account/delete': 'POST /auth/account/delete',
  });
  await m.serveur.devenir({ prenom: 'Lou', langue: 'fr' });
  await m.serveur.rejoindre('tag6sunxkpmw');
  await m.serveur.lire();
  m.horloge.maintenant += 16 * 60_000;
  await m.serveur.lire();
  await m.serveur.rendre(PLACE);
  await m.serveur.effacer();
  const cle = m.appels[0].corps.guestKey;
  for (const a of m.appels) {
    expect(`${a.url} ${JSON.stringify(a.entetes)}`, a.chemin).not.toContain(cle);
    if (!['POST /guests', 'POST /guests/session'].includes(a.chemin)) expect(JSON.stringify(a.corps ?? null), a.chemin).not.toContain(cle);
    expect(a.options.credentials, a.chemin).toBe('omit');
    expect(a.options.referrerPolicy, a.chemin).toBe('no-referrer');
  }
  expect(m.chemins()).toEqual(['POST /guests', JOIN, 'GET /guests/me', 'POST /guests/session', 'GET /guests/me', `DELETE /tablee/${PLACE.tablee.id}/members/me`, 'POST /auth/account/delete']);
});

test('la session tient 15 minutes : un 401 la refait avec la clé, une fois, et rejoue la demande ; ce n’est jamais une place perdue', async () => {
  const m = monter({ 'POST /guests/session': 'POST /guests/session', 'GET /guests/me': ['GET /guests/me (at a friend’s table)', '401', 'GET /guests/me (at a friend’s table)'] }, { connu: INVITE });
  expect((await m.serveur.lire()).ok).toBe(true);
  expect((await m.serveur.lire()).ok).toBe(true);
  expect(m.chemins()).toEqual(['POST /guests/session', 'GET /guests/me', 'GET /guests/me', 'POST /guests/session', 'GET /guests/me']);
});

test('des 401 sans fin : une seule relance, puis un refus ordinaire ; la clé reste', async () => {
  const m = monter({ 'POST /guests/session': 'POST /guests/session', 'GET /guests/me': '401' }, { connu: INVITE });
  expect(await m.serveur.lire()).toMatchObject({ ok: false, raison: 'INCONNUE' });
  expect(m.appels).toHaveLength(4);
  expect(m.memoire.lire().cle).toBe(INVITE.cle);
});

test('deux demandes en même temps sans session : une seule clé présentée', async () => {
  const m = monter({ 'POST /guests/session': 'POST /guests/session', 'GET /guests/me': 'GET /guests/me (at a friend’s table)' }, { connu: INVITE });
  await Promise.all([m.serveur.lire(), m.serveur.lire()]);
  expect(m.chemins().filter((c) => c === 'POST /guests/session')).toHaveLength(1);
});

test('la réponse se perd au moment de garder la place : on renvoie ; « déjà à cette table » est un oui', async () => {
  const m = monter({ 'POST /guests/session': 'POST /guests/session', [JOIN]: ['coupure', 'join 409 DEJA_DANS_LA_TABLEE'] }, { connu: INVITE });
  expect(await m.serveur.rejoindre('tag6sunxkpmw')).toMatchObject({ ok: true, place: corps('join 409 DEJA_DANS_LA_TABLEE').reservationId });
  expect(m.chemins()).toEqual(['POST /guests/session', JOIN, JOIN]);
});

test('un serveur muet : au bout du délai, on renvoie ; toujours muet, la page sait qu’elle ne sait pas', async () => {
  const m = monter({ 'POST /guests/session': 'POST /guests/session', [JOIN]: 'silence' }, { connu: INVITE, delai: 15 });
  expect(await m.serveur.rejoindre('tag6sunxkpmw')).toMatchObject({ ok: false, raison: 'RESEAU', peutEtreFait: true });
  expect(m.chemins().filter((c) => c === JOIN)).toHaveLength(3);
});

test('une foule à la même seconde (409 du serveur) : renvoyé une fois ; trop de demandes (429, 503) : la page n’insiste pas seule', async () => {
  const foule = { status: 409, body: { ok: false, statusCode: 409, reason: 'RESERVATION_CONCURRENT_WRITE_FAILED' } };
  const m = monter({ 'POST /guests/session': 'POST /guests/session', [JOIN]: [foule, 'POST /tablee/:code/join'] }, { connu: INVITE });
  expect((await m.serveur.rejoindre('tag6sunxkpmw')).ok).toBe(true);
  for (const status of [429, 503]) {
    const trop = monter({ 'POST /guests/session': 'POST /guests/session', [JOIN]: { status, body: { statusCode: status, message: 'Too Many Requests' } } }, { connu: INVITE });
    expect(await trop.serveur.rejoindre('tag6sunxkpmw')).toMatchObject({ ok: false, raison: 'TROP_DE_MONDE' });
    expect(trop.chemins().filter((c) => c === JOIN)).toHaveLength(1);
  }
});

test('« Venir à cette table » à la place de l’autre : la page le demande, une seule fois', async () => {
  const m = monter({ 'POST /guests/session': 'POST /guests/session', [JOIN]: ['hold 409 DEJA_UNE_PLACE_CE_SOIR', 'POST /tablee/:code/join'] }, { connu: INVITE });
  const refus = await m.serveur.rejoindre('tag6sunxkpmw');
  expect(refus).toMatchObject({ ok: false, raison: 'DEJA_UNE_PLACE_CE_SOIR' });
  expect(refus.corps.place.bar.name).toBe('Le Onze');
  expect((await m.serveur.rejoindre('tag6sunxkpmw', { remplacer: true })).ok).toBe(true);
  expect(m.appels.filter((a) => a.chemin === JOIN).map((a) => a.corps)).toEqual([{}, { replace: true }]);
});

test('chaque refus du serveur garde sa raison et ce qui va avec ; un refus sans raison ne devient jamais un code affiché', async () => {
  for (const [nom, { status, body }] of Object.entries(REPONSES).filter(([, r]) => r.status >= 400 && r.body.reason && r.body.reason !== 'DEJA_DANS_LA_TABLEE')) {
    const m = monter({ 'POST /guests/session': 'POST /guests/session', [JOIN]: { status, body } }, { connu: INVITE });
    expect(await m.serveur.rejoindre('tag6sunxkpmw'), nom).toMatchObject({ ok: false, raison: body.reason, corps: body });
  }
  const m = monter({ 'POST /guests/session': 'POST /guests/session', [JOIN]: { status: 500, body: { statusCode: 500, message: 'Internal server error' } } }, { connu: INVITE });
  expect(await m.serveur.rejoindre('tag6sunxkpmw')).toMatchObject({ ok: false, raison: 'INCONNUE' });
});

test('plus d’invités nouveaux ce soir (404 à la création) : une raison à elle, et rien ne reste dans le navigateur', async () => {
  const m = monter({ 'POST /guests': { status: 404, body: { statusCode: 404, message: 'Not Found' } } });
  expect(await m.serveur.devenir({ prenom: 'Sami', langue: 'fr' })).toMatchObject({ ok: false, raison: 'PLUS_D_INVITES' });
  expect(m.boite.getItem(CLE_DU_STOCKAGE)).toBeNull();
});

test('un prénom refusé : la même clé ressert pour le suivant', async () => {
  const m = monter({ 'POST /guests': ['POST /guests 400 PSEUDO_REFUSE', 'POST /guests'] });
  expect((await m.serveur.devenir({ prenom: 'admin', langue: 'fr' })).raison).toBe('PSEUDO_REFUSE');
  expect((await m.serveur.devenir({ prenom: 'Sami', langue: 'fr' })).ok).toBe(true);
  expect(m.appels[0].corps.guestKey).toBe(m.appels[1].corps.guestKey);
});

test('l’invité n’existe plus (effacé, ou devenu un compte) : la page l’apprend par sa raison', async () => {
  const m = monter({ 'POST /guests/session': 'POST /guests/session 404 INVITE_INCONNU' }, { connu: INVITE });
  expect(await m.serveur.lire()).toMatchObject({ ok: false, raison: 'INVITE_INCONNU' });
});

test('« Je ne viens plus » : devenu l’hôte entre-temps, la page rend sa place au bar ; déjà rendue, c’est un oui ; son heure passée, elle le sait', async () => {
  const membre = `DELETE /tablee/${PLACE.tablee.id}/members/me`;
  const seul = `DELETE /me/reservations/${PLACE.id}`;
  const hote = monter({ 'POST /guests/session': 'POST /guests/session', [membre]: { status: 409, body: { ok: false, statusCode: 409, reason: 'HOTE' } }, [seul]: 'DELETE /me/reservations/:id' }, { connu: INVITE });
  expect(await hote.serveur.rendre(PLACE)).toMatchObject({ ok: true, rendue: true });
  const deja = monter({ 'POST /guests/session': 'POST /guests/session', [membre]: { status: 404, body: { ok: false, statusCode: 404, reason: 'PLACE_INTROUVABLE' } } }, { connu: INVITE });
  expect(await deja.serveur.rendre(PLACE)).toMatchObject({ ok: true, rendue: true });
  const [mienne] = GARDEE().places;
  const tard = monter({ 'POST /guests/session': 'POST /guests/session', [`DELETE /me/reservations/${mienne.id}`]: 'DELETE /me/reservations/:id (its hour has passed)' }, { connu: INVITE });
  expect(await tard.serveur.rendre(mienne)).toMatchObject({ ok: true, rendue: false });
});

test('« Je suis en retard », dit deux fois : la seconde réponse montre ce qui a été dit', async () => {
  const chemin = `POST /reservations/${PLACE.id}/late`;
  const m = monter({ 'POST /guests/session': 'POST /guests/session', [chemin]: ['POST /reservations/:id/late', 'late 409 RETARD_DEJA_ANNONCE'] }, { connu: INVITE });
  const dit = corps('POST /reservations/:id/late');
  for (const minutes of [20, 10]) expect(await m.serveur.retard(PLACE, minutes)).toMatchObject({ ok: true, vers: dit.lateUntil, gardee: dit.keptUntil });
  expect(m.appels.filter((a) => a.chemin === chemin).map((a) => a.corps)).toEqual([{ minutes: 20 }, { minutes: 10 }]);
});

test('« Le garder » : le bon code rend les soirées ; un mauvais code est un refus même quand le serveur répond 200', async () => {
  const V = 'POST /guests/me/email/verify';
  const m = monter({ 'POST /guests/session': 'POST /guests/session', 'POST /guests/me/email': 'POST /guests/me/email', [V]: ['POST /guests/me/email/verify CODE_INVALIDE', 'POST /guests/me/email/verify'] }, { connu: INVITE });
  expect((await m.serveur.demanderLeCode('ana@example.test')).ok).toBe(true);
  expect(await m.serveur.verifier('ana@example.test', '000000')).toMatchObject({ ok: false, raison: 'CODE_INVALIDE' });
  expect(await m.serveur.verifier('ana@example.test', '482913')).toMatchObject({ ok: true, soirees: corps(V).evenings, reunies: false });
  // Rien d’un compte n’est demandé : le site n’en reçoit jamais la session.
  expect(m.appels.at(-1).corps).toEqual({ email: 'ana@example.test', code: '482913' });
});

test('« Le garder », la réponse perdue après le bon code : l’invité n’existe plus parce qu’il est devenu un compte, la page ne dit pas le contraire', async () => {
  const V = 'POST /guests/me/email/verify';
  const m = monter({ 'POST /guests/session': ['POST /guests/session', 'POST /guests/session 404 INVITE_INCONNU'], [V]: ['coupure', '401'] }, { connu: INVITE });
  expect(await m.serveur.verifier('ana@example.test', '482913')).toMatchObject({ ok: true, soirees: null });
});

test('« Effacer » : fait, ou déjà fait ; sans réseau, la page ne dit pas que c’est effacé', async () => {
  const E = 'POST /auth/account/delete';
  expect((await monter({ 'POST /guests/session': 'POST /guests/session', [E]: E }, { connu: INVITE }).serveur.effacer()).ok).toBe(true);
  expect((await monter({ 'POST /guests/session': 'POST /guests/session 404 INVITE_INCONNU' }, { connu: INVITE }).serveur.effacer()).ok).toBe(true);
  expect(await monter({ 'POST /guests/session': 'coupure' }, { connu: INVITE }).serveur.effacer()).toMatchObject({ ok: false, raison: 'RESEAU' });
});

test('stockage fermé (navigation privée) : la page marche le temps de la visite, et sait qu’elle oubliera', async () => {
  const m = monter({ 'POST /guests': 'POST /guests', [JOIN]: 'POST /tablee/:code/join' }, { ferme: true });
  expect((await m.serveur.devenir({ prenom: 'Lou', langue: 'fr' })).ok).toBe(true);
  expect((await m.serveur.rejoindre('tag6sunxkpmw')).ok).toBe(true);
  expect(m.memoire.fragile()).toBe(true);
  expect(monter({}).memoire.fragile()).toBe(false);
});

test('sans générateur sûr, pas de clé qui se devine : la page ne devient pas invitée', async () => {
  const boite = stockage();
  const memoire = creerLaMemoire(() => boite, null);
  const r = reseau({});
  const serveur = creerLeServeur({ api: API, chercher: r.chercher, memoire, maintenant: () => 0, attendre: async () => {} });
  expect(await serveur.devenir({ prenom: 'Lou', langue: 'fr' })).toMatchObject({ ok: false, raison: 'NAVIGATEUR' });
  expect(r.appels).toHaveLength(0);
});

test('un stockage abîmé ou d’un autre format : la page repart de zéro, sans planter', () => {
  for (const brut of ['{', '[]', 'null', '{"v":1,"cle":42}', '{"v":1,"cle":"trop court"}', '{"v":99}']) {
    const boite = stockage();
    boite.setItem(CLE_DU_STOCKAGE, brut);
    expect(creerLaMemoire(() => boite).lire(), brut).toMatchObject({ cle: null, page: null, liens: {} });
  }
});

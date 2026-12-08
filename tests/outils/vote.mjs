// Le vote « On va où ? » d’une tablée, dans la forme où le serveur le renvoie (GET et POST /api/tablee/‹code›/vote,
// contrat du serveur), et un faux serveur pour la page /t/‹code› : l’invitation du lien (409 « VOTE_EN_COURS » tant que le vote est ouvert),
// la lecture du vote et le bulletin. Aucun test n’appelle l’API de production.
// Le serveur n’envoie aucun nom : le test « aucun nom » en ajoute exprès, que la page doit ignorer.
import { API_TABLEE, enTetesCors } from './invitation.mjs';

export const CODE = 'abcdefghjkmn';
export const LIEN = `/t/${CODE}`;
export const VOTE_EN_COURS = { statut: 409, corps: { ok: false, statusCode: 409, reason: 'VOTE_EN_COURS', message: 'Un vote est en cours.' } };

// Mardi 13 octobre 2026, 17:30 à Paris : le vote se ferme dans 42 minutes (18 h 12), le match est à 21 h.
export const MAINTENANT = new Date('2026-10-13T17:30:00+02:00');

const bar = (barId, name, plus = {}) => ({
  barId, name, address: `${name === 'Le Comptoir' ? '12 rue Oberkampf' : '8 rue de la Roquette'}, 75011 Paris`, arrondissement: 'Paris 11e',
  placesState: 'AVAILABLE', remainingPlatformSeats: 12, enoughForTable: true, votes: 0, ...plus,
});

export const BARS = () => [
  bar('bar_comptoir', 'Le Comptoir', { votes: 2 }),
  bar('bar_lulu', 'Chez Lulu', { placesState: 'ALMOST_FULL', remainingPlatformSeats: 2, enoughForTable: false, votes: 1 }),
  bar('bar_cantine', 'La Cantine', { placesState: 'FULL', remainingPlatformSeats: 0, enoughForTable: false, votes: 0 }),
];

export const LE_VOTE = (plus = {}) => ({
  voteId: 'vote_1',
  state: 'OPEN',
  endsAt: '2026-10-13T16:12:00.000Z',
  seats: 4,
  match: { id: 'match_psg_om', homeTeam: 'Paris Saint-Germain', awayTeam: 'Olympique de Marseille', kickoffAt: '2026-10-13T19:00:00.000Z', competition: 'Ligue 1' },
  bars: BARS(),
  totalVotes: 3,
  ...plus,
});

// Le vote après un bulletin : un vote de plus pour le bar choisi (un de moins pour l’ancien), et « myChoice ».
export const APRES_UN_VOTE = (avant, barId, ancien = null) => ({
  ...avant,
  bars: avant.bars.map((b) => ({ ...b, votes: b.votes + (b.barId === barId ? 1 : 0) - (b.barId === ancien ? 1 : 0) })),
  totalVotes: avant.totalVotes + (ancien ? 0 : 1),
  myChoice: barId,
});

const reponseDe = async (route, r) => {
  const requete = route.request();
  const corps = typeof r.corps === 'string' ? r.corps : JSON.stringify(r.corps ?? {});
  await route.fulfill({ status: r.statut, contentType: 'application/json', body: corps, headers: await enTetesCors(requete) });
};

// Le faux serveur. Une réponse : { statut, corps }, 'silence' (jamais), 'coupure' (échec réseau), ou une fonction qui la rend.
//   invitation : GET /api/tablee/‹code›        (VOTE_EN_COURS par défaut ; une liste : une par appel, la dernière se répète)
//   lectures   : GET /api/tablee/‹code›/vote   (une par appel, la dernière se répète)
//   bulletins  : POST /api/tablee/‹code›/vote  (une par appel, la dernière se répète ; par défaut : le vote avec le choix)
// Il rend le journal des demandes : { invitations, lectures, bulletins } (chaque bulletin : { corps, entetes, adresse }).
export const simulerLeVote = async (page, { invitation = VOTE_EN_COURS, lectures = [{ statut: 200, corps: LE_VOTE() }], bulletins = null } = {}) => {
  const journal = { invitations: [], lectures: [], bulletins: [] };
  const choisir = (liste, n) => liste[Math.min(n, liste.length - 1)];
  const servir = async (route, r, argument) => {
    const reponse = typeof r === 'function' ? await r(argument) : r;
    if (reponse === 'silence') return;
    if (reponse === 'coupure') return route.abort('failed');
    return reponseDe(route, reponse);
  };
  await page.route(API_TABLEE, async (route) => {
    const requete = route.request();
    const adresse = new URL(requete.url());
    const entetes = await requete.allHeaders();
    if (requete.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { ...(await enTetesCors(requete)), 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET, POST', vary: 'Origin' } });
    }
    if (adresse.pathname.endsWith('/vote') && requete.method() === 'POST') {
      const corps = JSON.parse(requete.postData() ?? 'null');
      journal.bulletins.push({ corps, entetes, adresse: requete.url() });
      const r = bulletins ? choisir(bulletins, journal.bulletins.length - 1) : { statut: 200, corps: APRES_UN_VOTE(LE_VOTE(), corps.barId) };
      return servir(route, r, corps);
    }
    if (adresse.pathname.endsWith('/vote')) {
      journal.lectures.push(requete);
      return servir(route, choisir(lectures, journal.lectures.length - 1));
    }
    journal.invitations.push(requete);
    return servir(route, Array.isArray(invitation) ? choisir(invitation, journal.invitations.length - 1) : invitation);
  });
  return journal;
};

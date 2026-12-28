// Le serveur de qui n’a pas de compte, joué dans le navigateur par ses vraies réponses enregistrées (reponses-invite.mjs). Il se
// souvient de ce qu’on lui a demandé : une place gardée se lit ensuite, une place rendue non.
//   const s = await jouerLeServeur(page, { … });   s.demandes : ce que la page a demandé, dans l’ordre
//   s.page = PAGE() ou null : ce que lit la page maintenant ; s.refus['POST …'] = nom d’une réponse, 'coupure' ou { status, body }
import { API_PRODUCTION, enTetesCors } from './invitation.mjs';
import { CHEZ_UN_AMI, corps, REPONSES, TABLE_OUVERTE } from './reponses-invite.mjs';

export const LIEN = '/t/abcdefghjkmn';
export const LIEN_DU_CONTRAT = 'abcdefghjkmn';
/** Ce que ce navigateur retient du lien, une fois la place gardée depuis lui. */
export const LIEN_SUIVI = { [LIEN_DU_CONTRAT]: { place: 'place_1', bar: 'bar_onze', match: 'match_psg_lens' } };

export async function jouerLeServeur(onglet, { invitation = TABLE_OUVERTE(), page = null, refus = {}, maintenant } = {}) {
  const s = { demandes: [], page, invitation, refus, maintenant };
  const table = {
    'GET /tablee/x': () => ({ status: 200, body: s.invitation }),
    'POST /guests': ({ corps: { nickname } }) => ({ status: 201, body: { ...corps('POST /guests'), user: { ...corps('POST /guests').user, username: nickname.toLowerCase().normalize('NFD').replace(/[^a-z0-9._-]/g, '') } } }),
    'POST /guests/session': () => (s.page ? REPONSES['POST /guests/session'] : REPONSES['POST /guests/session 404 INVITE_INCONNU']),
    'POST /tablee/x/join': () => { s.page = CHEZ_UN_AMI(); return REPONSES['POST /tablee/:code/join']; },
    'GET /guests/me': () => ({ status: 200, body: { ...s.page, now: new Date(s.maintenant?.() ?? Date.parse(s.page.now)).toISOString() } }),
    'DELETE /tablee/table_1/members/me': () => { s.page = { ...s.page, places: [] }; return REPONSES['DELETE /tablee/:tableeId/members/me']; },
    'POST /reservations/place_1/late': () => { const dit = REPONSES['POST /reservations/:id/late']; s.page.places[0].lateUntil = dit.body.lateUntil; return dit; },
    'POST /auth/account/delete': () => { s.page = null; return REPONSES['POST /auth/account/delete']; },
    'POST /guests/me/email': () => REPONSES['POST /guests/me/email'],
    'POST /guests/me/email/verify': () => { s.page = null; return REPONSES['POST /guests/me/email/verify']; },
  };
  await onglet.route(API_PRODUCTION, async (route) => {
    const requete = route.request();
    const cors = await enTetesCors(requete);
    if (requete.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST, DELETE' } });
    const adresse = new URL(requete.url());
    const quoi = `${requete.method()} ${adresse.pathname.replace(/^\/api/, '').replace(/^\/tablee\/[a-z2-9]{12}/, '/tablee/x')}`;
    const demande = { quoi, adresse: requete.url(), entetes: await requete.allHeaders(), corps: requete.postDataJSON?.() ?? null };
    s.demandes.push(demande);
    const voulu = s.refus[quoi];
    if (voulu === 'coupure') return route.abort('internetdisconnected');
    const reponse = (typeof voulu === 'string' ? REPONSES[voulu] : voulu) ?? table[quoi]?.(demande);
    if (!reponse) throw new Error(`demande inattendue : ${quoi}`);
    return route.fulfill({ status: reponse.status, contentType: 'application/json', body: JSON.stringify(reponse.body ?? null), headers: cors });
  });
  s.faites = () => s.demandes.map((d) => d.quoi);
  return s;
}

/** Ce que ce navigateur retient, posé avant l’ouverture de la page. */
export const retenir = (onglet, retenu) => onglet.addInitScript(([cle, brut]) => { if (!sessionStorage.getItem('pose')) { localStorage.setItem(cle, brut); sessionStorage.setItem('pose', '1'); } }, ['baromatch:invite', JSON.stringify({ v: 1, ecart: 0, liens: {}, ...retenu })]);
export const CLE_DES_ESSAIS = 'k'.repeat(43);

// Ce que la page d’un invité montre (invite-etats.mjs) : une seule fonction décide, à partir de la dernière réponse du serveur, du
// lien ouvert, de ce que ce navigateur retient et de l’heure du serveur. Les réponses sont celles du vrai serveur.
import { test, expect } from '@playwright/test';
import { attenteAvantRelecture, avecLeurMatch, commentRendre, ecranDe, effaceLe, HEURE, MINUTE, perimee, retardPossible, soireesDe } from '../invite-etats.mjs';
import { ANNULEE, aParis, CHEZ_UN_AMI, corps, COUP, ENTRE, GARDEE, LENDEMAIN, RENDUE, TABLE_OUVERTE, VIDE, STATUT } from './outils/reponses-invite.mjs';

const CODE = 'tag6sunxkpmw';
const ouverte = (plus = {}) => ({ code: CODE, etat: 'ouverte', invitation: { ...TABLE_OUVERTE(), ...plus } });
const morte = (etat = 'terminee') => ({ code: CODE, etat });
const SUIVI = { [CODE]: { place: 'place_1', bar: 'bar_onze', match: 'match_psg_lens' } };
const autreSoir = (page) => { page.places.forEach((p) => { p.barMatch.match.id = 'match_om_ol'; p.barMatch.bar.id = 'bar_voisin'; }); return page; };

test('personne encore, un lien vivant : l’invitation', () => {
  expect(ecranDe({ lien: ouverte(), maintenant: aParis('17:30') }).nom).toBe('invitation');
});

test('un invité sans place : l’invitation encore, à son nom', () => {
  const ecran = ecranDe({ lien: ouverte(), page: VIDE(), maintenant: aParis('17:30') });
  expect(ecran).toMatchObject({ nom: 'invitation', pseudo: 'sami' });
});

test('la place gardée depuis ce lien l’emporte sur l’invitation, table encore ouverte, pleine, finie, ou lien illisible', () => {
  for (const lien of [ouverte(), { ...ouverte(), etat: 'pleine' }, morte('fermee'), morte('panne'), morte('attente'), undefined]) {
    const ecran = ecranDe({ lien, page: CHEZ_UN_AMI(), liens: SUIVI, maintenant: aParis('19:05') });
    expect(ecran.nom, JSON.stringify(lien?.etat)).toBe('gardee');
    expect(ecran.place.passNumber).toBe('2037');
  }
});

test('le lien d’un autre ami pour la même soirée : l’invitation de cette table-là, avec sa place à côté ; entré, il y est', () => {
  const page = CHEZ_UN_AMI();
  const autre = { bcdefghjkmnp: SUIVI[CODE] };
  const ecran = ecranDe({ lien: ouverte(), page, liens: autre, maintenant: aParis('20:50') });
  expect(ecran.nom).toBe('invitation');
  expect(ecran.ailleurs.map((place) => place.id)).toEqual(['place_1']);
  // Table pleine, lien mort, ou son arrivée validée : il n’y a plus rien à choisir, sa soirée prend l’écran.
  for (const lien of [{ ...ouverte(), etat: 'pleine' }, morte('fermee'), undefined]) expect(ecranDe({ lien, page, liens: autre, maintenant: aParis('20:50') }).nom).toBe('gardee');
  expect(ecranDe({ lien: ouverte(), page: ENTRE(), liens: autre, maintenant: aParis('20:50') }).nom).toBe('entree');
});

test('rien à montrer, mais un prénom encore retenu : la page dit la fin et laisse l’effacer ; sans lui, le lien reprend la parole', () => {
  for (const etat of ['fermee', 'pleine']) {
    expect(ecranDe({ lien: morte(etat), page: VIDE(), maintenant: aParis('17:30') })).toEqual({ nom: 'fin', etat });
    expect(ecranDe({ lien: morte(etat), maintenant: aParis('17:30') })).toEqual({ nom: 'lien', etat });
  }
  // Une panne, ou un lien pas encore lu : rien n’est fini.
  for (const etat of ['panne', 'attente']) expect(ecranDe({ lien: morte(etat), page: VIDE(), maintenant: aParis('17:30') }).nom).toBe('lien');
});

test('l’équipe a fermé cet accès : la page ne dit que ça, sur tous les liens', () => {
  const partie = { vers: 'ferme', le: aParis('17:00'), soirees: [] };
  for (const lien of [ouverte(), morte('fermee'), undefined]) expect(ecranDe({ lien, partie, maintenant: aParis('17:30') })).toMatchObject({ nom: 'partie', vers: 'ferme' });
});

test('une place un autre soir ne cache pas l’invitation de ce lien ; sans invitation à lire, c’est elle qu’on montre', () => {
  const page = autreSoir(CHEZ_UN_AMI());
  const avec = ecranDe({ lien: ouverte(), page, maintenant: aParis('17:30') });
  expect(avec.nom).toBe('invitation');
  expect(avec.ailleurs.map((p) => p.passNumber)).toEqual(['2037']);
  expect(ecranDe({ lien: morte(), page, maintenant: aParis('17:30') }).nom).toBe('gardee');
});

test('ce lien, déjà suivi depuis ce navigateur : sa place se retrouve même quand le serveur ne dit plus la table', () => {
  const page = CHEZ_UN_AMI();
  page.places.push({ ...structuredClone(page.places[0]), id: 'place_autre', passNumber: '9999' });
  const liens = { [CODE]: { place: 'place_autre', bar: 'bar_onze', match: 'match_psg_lens' } };
  expect(ecranDe({ lien: morte(), page, liens, maintenant: aParis('19:05') }).place.passNumber).toBe('9999');
});

test('la soirée avance : gardée, puis à la porte 90 minutes avant le coup d’envoi, jusqu’à l’heure où le bar rend la place', () => {
  const page = CHEZ_UN_AMI();
  const moment = (quand) => ecranDe({ lien: ouverte(), page, liens: SUIVI, maintenant: quand }).moment;
  expect(moment(aParis('17:30'))).toBe('avant');
  expect(moment(COUP - 90 * MINUTE - 1)).toBe('avant');
  expect(moment(COUP - 90 * MINUTE)).toBe('porte');
  expect(moment(aParis('21:29'))).toBe('porte');
  // Hors réseau, l’heure passe sans que le serveur l’ait dit : la page ne promet plus la place, et ne dit pas non plus qu’elle est perdue.
  expect(moment(aParis('21:30'))).toBe('depassee');
});

test('l’ami arrive tôt : la porte s’ouvre à son heure, si elle est plus tôt', () => {
  const page = CHEZ_UN_AMI();
  page.places[0].arrivalTime = new Date(aParis('18:45')).toISOString();
  expect(ecranDe({ page, maintenant: aParis('18:40') }).moment).toBe('porte');
  expect(ecranDe({ page, maintenant: aParis('18:20') }).moment).toBe('avant');
});

test('une heure à confirmer : jamais « dépassée », le bar ne rend pas cette place', () => {
  const page = CHEZ_UN_AMI();
  for (const heure of ['PROVISIONAL', 'TBA']) {
    page.places[0].barMatch.match[STATUT] = heure;
    expect(ecranDe({ page, maintenant: aParis('23:50') }).moment).toBe('porte');
  }
});

test('la porte a dit oui : le sous-bock, avec l’heure d’arrivée', () => {
  const ecran = ecranDe({ lien: morte(), page: ENTRE(), maintenant: aParis('20:15') });
  expect(ecran).toMatchObject({ nom: 'entree' });
  expect(ecran.place.arrivedAt).toBe(ENTRE().places[0].arrivedAt);
});

test('l’heure est passée, ou le bar a annulé : la page le dit', () => {
  expect(ecranDe({ lien: morte(), page: RENDUE(), maintenant: aParis('21:40') }).nom).toBe('rendue');
  expect(ecranDe({ lien: ouverte(), page: ANNULEE(), liens: SUIVI, maintenant: aParis('19:05') }).nom).toBe('annulee');
});

test('le lendemain : « Tu y étais », même hors réseau avec la réponse de la veille', () => {
  expect(ecranDe({ lien: morte(), page: LENDEMAIN(), maintenant: aParis('11:00', 14) })).toMatchObject({ nom: 'souvenir' });
  const vieille = ecranDe({ lien: morte('panne'), page: ENTRE(), maintenant: aParis('11:00', 14) });
  expect(vieille).toMatchObject({ nom: 'souvenir' });
  expect(vieille.mat.bar.name).toBe('Le Onze');
});

test('le lendemain, une place jamais venue ne revient pas hanter la page : elle dit que c’est fini', () => {
  const page = { ...VIDE(), now: new Date(aParis('11:00', 14)).toISOString() };
  expect(ecranDe({ lien: morte('fermee'), page, liens: SUIVI, maintenant: aParis('11:00', 14) }).nom).toBe('fin');
});

test('un nouveau lien, un autre soir : l’invitation d’abord, pas le sous-bock d’avant', () => {
  const page = LENDEMAIN();
  page.mats[0].match.id = 'match_om_ol';
  expect(ecranDe({ lien: ouverte(), page, maintenant: aParis('17:30', 20) }).nom).toBe('invitation');
});

test('la soirée vit ailleurs (un compte, l’appli) : la page montre sa copie, même le lien encore ouvert, jusqu’à une autre invitation', () => {
  for (const vers of ['compte', 'appli']) {
    const partie = { vers, le: aParis('22:00'), soirees: corps('POST /guests/me/email/verify').evenings };
    expect(ecranDe({ lien: morte(), partie, maintenant: aParis('22:01') })).toMatchObject({ nom: 'partie', vers });
    expect(ecranDe({ lien: ouverte(), partie, maintenant: aParis('20:01') })).toMatchObject({ nom: 'partie', vers });
    expect(ecranDe({ lien: ouverte({ match: { ...TABLE_OUVERTE().match, id: 'match_om_ol' } }), partie, maintenant: aParis('17:00', 20) }).nom).toBe('invitation');
  }
});

test('la copie que garde la page a la forme de ce que rend « Le garder » : la même soirée, dite une seule fois', () => {
  const [rendue] = corps('POST /guests/me/email/verify').evenings;
  const soirees = soireesDe(ENTRE());
  expect(soirees).toHaveLength(1);
  expect(soirees[0]).toMatchObject({ ...rendue, arrivedAt: soirees[0].arrivedAt });
  // Et ce que « Le garder » rend retrouve les équipes du match : le bord du rond garde ses couleurs.
  expect(avecLeurMatch([rendue], ENTRE())[0]).toMatchObject({ passNumber: rendue.passNumber, match: { title: rendue.match.title, homeClub: { slug: 'paris-saint-germain' } } });
  expect(avecLeurMatch([rendue], null)).toEqual([rendue]);
  expect(soirees[0].arrivedAt).toBe(ENTRE().places[0].arrivedAt);
  expect(soireesDe(LENDEMAIN())).toMatchObject([{ passNumber: null, bar: { name: 'Le Onze' }, arrivedAt: ENTRE().mats[0].createdAt }]);
  expect(soireesDe(RENDUE())).toEqual([]);
  expect(soireesDe(null)).toEqual([]);
});

test('« Je suis en retard » : d’une heure avant le match (ou avant l’heure du bar, si elle est plus tôt) jusqu’à son heure, une seule fois', () => {
  const [place] = CHEZ_UN_AMI().places;
  expect(retardPossible(place, COUP - HEURE - 1)).toBe(false);
  expect(retardPossible(place, COUP - HEURE)).toBe(true);
  expect(retardPossible(place, aParis('21:29'))).toBe(true);
  expect(retardPossible(place, aParis('21:30'))).toBe(false);
  const tot = { ...place, keptUntil: new Date(aParis('20:30')).toISOString() };
  expect(retardPossible(tot, aParis('19:29'))).toBe(false);
  expect(retardPossible(tot, aParis('19:30'))).toBe(true);
  expect(retardPossible({ ...place, lateUntil: place.keptUntil }, aParis('20:30'))).toBe(false);
  expect(retardPossible({ ...place, state: 'IN' }, aParis('20:30'))).toBe(false);
  const aConfirmer = structuredClone(place);
  aConfirmer.barMatch.match[STATUT] = 'TBA';
  expect(retardPossible(aConfirmer, aParis('09:00'))).toBe(true);
});

test('rendre sa place : un membre quitte la table, un hôte ou quelqu’un seul rend la sienne', () => {
  const [chezUnAmi] = CHEZ_UN_AMI().places;
  expect(commentRendre(chezUnAmi)).toEqual({ methode: 'DELETE', chemin: '/tablee/table_1/members/me' });
  const [seul] = GARDEE().places;
  expect(commentRendre(seul)).toEqual({ methode: 'DELETE', chemin: `/me/reservations/${seul.id}` });
  // Son ami est parti : il est devenu l’hôte.
  expect(commentRendre({ ...chezUnAmi, tablee: { ...chezUnAmi.tablee, role: 'HOST' } }).chemin).toBe('/me/reservations/place_1');
});

test('relire : toutes les 5 s devant la porte, toutes les 30 s sinon, plus du tout le lendemain', () => {
  const [page, loin] = [CHEZ_UN_AMI(), aParis('12:00')];
  expect(attenteAvantRelecture(page, loin)).toBe(30_000);
  expect(attenteAvantRelecture(page, COUP - 90 * MINUTE - 1)).toBe(30_000);
  expect(attenteAvantRelecture(page, COUP - 90 * MINUTE)).toBe(5_000);
  expect(attenteAvantRelecture(page, aParis('21:20'))).toBe(5_000);
  expect(attenteAvantRelecture(ENTRE(), aParis('20:15'))).toBe(30_000);
  expect(attenteAvantRelecture(LENDEMAIN(), aParis('11:00', 14))).toBeNull();
  expect(attenteAvantRelecture(null, loin)).toBeNull();
});

test('trente jours après, ce navigateur oublie lui aussi, à la date du serveur ; jamais avant', () => {
  const fin = Date.parse(ENTRE().erasedAfter);
  expect(perimee({ page: ENTRE(), partie: null }, fin)).toBe(false);
  expect(perimee({ page: ENTRE(), partie: null }, fin + 1)).toBe(true);
  expect(perimee({ page: { ...ENTRE(), erasedAfter: null }, partie: null }, fin + 1)).toBe(false);
  const partie = { vers: 'compte', le: aParis('22:00'), soirees: [] };
  expect(perimee({ page: null, partie }, aParis('21:00', 31))).toBe(false);
  expect(perimee({ page: null, partie }, aParis('22:01') + 30 * 24 * HEURE)).toBe(true);
  expect(perimee({ page: null, partie: null }, fin)).toBe(false);
});

test('le jour où tout s’efface vient du serveur, jamais d’un calcul de la page', () => {
  expect(effaceLe(CHEZ_UN_AMI())).toBe(Date.parse(CHEZ_UN_AMI().erasedAfter));
  expect(effaceLe(null)).toBeNull();
});

// Deux renseignements que le bar a donnés, lus avec ses soirées : son métro (station, lignes, minutes à pied) et le camp des
// supporters qu’il accueille ce soir-là. Rien n’est deviné : un renseignement absent, vide ou mal formé ne donne rien.
import { test, expect } from '@playwright/test';
import { contenuDuScenario, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { lireLaSource } from '../generateur/sources.mjs';
import { preparer } from '../generateur/donnees.mjs';

const BASTILLE = { station: 'Bastille', lines: ['1', '5', '8'], walkMinutes: 4, attribution: 'Île-de-France Mobilités' };
// La première soirée publiée du scénario, avec ce que le bar en dit de plus.
const lire = async ({ transit, coin } = {}) => {
  const brut = structuredClone(await lireLaSource(`scenario:${SCENARIO}`));
  const temoin = preparer(brut, { maintenant: MAINTENANT_DU_SCENARIO, ...contenuDuScenario() }).soirees[0];
  const nuit = brut.matchNights.find((n) => String(n.id) === temoin.id);
  nuit.bar = { ...nuit.bar, transit };
  nuit.supportersCorner = coin;
  const { soirees } = preparer(brut, { maintenant: MAINTENANT_DU_SCENARIO, ...contenuDuScenario() });
  return soirees.find((s) => s.id === temoin.id);
};

test('le métro que le bar a confirmé suit le bar, avec sa source', async () => {
  const { bar } = await lire({ transit: BASTILLE });
  expect(bar.metro).toEqual({ station: 'Bastille', lignes: ['1', '5', '8'], minutes: 4, source: 'Île-de-France Mobilités' });
});

test('sans métro confirmé, ou mal formé, le bar n’en a pas', async () => {
  for (const transit of [undefined, null, {}, { ...BASTILLE, station: ' ' }, { ...BASTILLE, walkMinutes: 0 }, { ...BASTILLE, walkMinutes: '4' }, { ...BASTILLE, walkMinutes: 61 }]) {
    expect((await lire({ transit })).bar.metro, JSON.stringify(transit)).toBeNull();
  }
});

test('des lignes absentes n’effacent pas la station', async () => {
  expect((await lire({ transit: { ...BASTILLE, lines: undefined } })).bar.metro).toMatchObject({ station: 'Bastille', lignes: [], minutes: 4 });
});

test('un match reçu deux fois, les deux clubs dans l’autre sens : le coin reste celui du match que le bar a choisi', async () => {
  const brut = structuredClone(await lireLaSource(`scenario:${SCENARIO}`));
  const nuit = brut.matchNights.find((n) => n.id === 'n-zinc-barca');
  const vrai = brut.matches.find((m) => m.id === nuit.match.id);
  // L’identifiant du double vient après : c’est le vrai qui garde sa place, et ses clubs dans son sens.
  brut.matches.push({ ...vrai, id: `${vrai.id}-z`, homeTeam: vrai.awayTeam, awayTeam: vrai.homeTeam, homeClub: vrai.awayClub, awayClub: vrai.homeClub });
  Object.assign(nuit, { match: { id: `${vrai.id}-z` }, supportersCorner: 'HOME' });
  const { soirees } = preparer(brut, { maintenant: MAINTENANT_DU_SCENARIO, ...contenuDuScenario() });
  const soiree = soirees.find((s) => s.id === 'n-zinc-barca');
  expect(soiree.match.ids).toContain(`${vrai.id}-z`);
  expect(soiree.match.domicile.nom).toBe('Paris Saint-Germain');
  expect(soiree.supporters).toBe(soiree.match.exterieur);
});

test('le coin des supporters est le club du camp que le bar a choisi, et rien sinon', async () => {
  const domicile = await lire({ coin: 'HOME' });
  expect(domicile.supporters).toBe(domicile.match.domicile);
  const exterieur = await lire({ coin: 'AWAY' });
  expect(exterieur.supporters).toBe(exterieur.match.exterieur);
  for (const coin of [undefined, null, 'BOTH', '']) expect((await lire({ coin })).supporters, String(coin)).toBeNull();
});

// Les mots de la page de qui garde sa place sans compte (invite-mots.mjs) : les deux langues disent la même chose, chaque refus du
// serveur a sa phrase et sa suite, et rien de faux ni de cassé ne s’affiche.
import { test, expect } from '@playwright/test';
import { auBar, codeEnDeux, dateDe, ditDuRefus, heureDe, jourDe, langueDe, motsEn, RAISONS } from '../invite-mots.mjs';
import { aParis, corps, COUP, REPONSES } from './outils/reponses-invite.mjs';

const LANGUES = ['fr', 'en'];
// De quoi remplir chaque phrase : un argument par nom de paramètre.
const ARGUMENTS = ['Le Onze', 'nico'];

/** Chaque phrase d’une langue, par son chemin ; les phrases à trous sont remplies. */
function phrases(langue) {
  const toutes = {};
  const parcourir = (valeur, chemin) => {
    if (typeof valeur === 'string') toutes[chemin] = valeur;
    else if (typeof valeur === 'function') {
      for (const n of [1, 3]) toutes[`${chemin}(${n})`] = valeur(...(/\.(?:reste|minutes|dans|etiquette|etiquetteSansHeure)$/.test(chemin) ? [n] : chemin.endsWith('.avec') ? [['nico'], n] : chemin.endsWith('.table') ? ['nico', ['lea'], n] : chemin.endsWith('.chiffres') ? ['482913'] : ARGUMENTS));
    } else for (const [cle, v] of Object.entries(valeur)) parcourir(v, chemin ? `${chemin}.${cle}` : cle);
  };
  parcourir(motsEn(langue), '');
  return toutes;
}
/** Chaque refus que la page sait dire, avec de quoi le remplir, et sans rien. */
const PLEIN = { opensAt: '2026-10-13T15:00:00.000Z', keptUntil: '2026-10-13T19:30:00.000Z', left: 1, max: 4, cause: 'KICKOFF_PASSED', place: { bar: { name: 'Le Onze' } }, evening: { bar: { name: 'Le Onze' } } };
function refusDits(langue) {
  const dits = {};
  for (const [demande, raisons] of Object.entries({ ...RAISONS.demandes, ailleurs: RAISONS.communes })) {
    for (const raison of Object.keys(raisons)) {
      dits[`${demande} ${raison}`] = ditDuRefus(langue, demande, { raison, corps: PLEIN });
      dits[`${demande} ${raison}, sans détail`] = ditDuRefus(langue, demande, { raison, corps: null, peutEtreFait: true });
    }
  }
  for (const cause of Object.keys(RAISONS.causes)) {
    dits[`cause ${cause}`] = ditDuRefus(langue, 'garderSeul', { raison: 'COMPTE_REQUIS', corps: { ...PLEIN, cause } });
    dits[`cause ${cause}, sans détail`] = ditDuRefus(langue, 'garderSeul', { raison: 'COMPTE_REQUIS', corps: { cause } });
  }
  return dits;
}

test('le français et l’anglais ont les mêmes phrases, et chacune la sienne', () => {
  const [fr, en] = LANGUES.map(phrases);
  expect(Object.keys(en)).toEqual(Object.keys(fr));
  // « 20 min » : tout le reste diffère.
  const memes = Object.keys(fr).filter((cle) => fr[cle] === en[cle]);
  expect(memes.map((cle) => cle.replace(/\(\d\)$/, '')).filter((cle, i, tous) => tous.indexOf(cle) === i)).toEqual(['retard.minutes']);
});

test('aucune phrase cassée, aucun mot interdit : ni code du serveur, ni « invité », ni promesse d’alcool, ni « ! »', () => {
  for (const langue of LANGUES) {
    const toutes = { ...phrases(langue), ...Object.fromEntries(Object.entries(refusDits(langue)).map(([cle, { dit }]) => [cle, dit])) };
    for (const [cle, phrase] of Object.entries(toutes)) {
      const ou = `${langue} ${cle} : ${phrase}`;
      expect(typeof phrase, ou).toBe('string');
      expect(phrase.trim().length, ou).toBeGreaterThan(1);
      expect(phrase, ou).not.toMatch(/undefined|null|NaN|Invalid|\[object|[A-Z]{3,}_[A-Z]|  /);
      expect(phrase, ou).not.toMatch(/!|%|…{2}|\bserveur\b|\bserver\b|\bAPI\b|invitée?s?\b|\bguests?\b|tablée|réserv|Soir de Match/i);
      expect(phrase, ou).not.toMatch(/\b(?:verre|boire|bière|pinte|tournée|happy hour|drinks?|beer|pint)\b/i);
      // Baromatch ne garde qu’une partie des places d’un bar : quand elles sont prises, ce n’est pas le bar qui est plein.
      expect(phrase, ou).not.toMatch(/\bbar est (?:complet|plein)|\bbar is full/i);
      // Une ponctuation double porte son espace insécable en français ; jamais l’espace fine, que la police n’a pas.
      expect(phrase, ou).not.toMatch(/\u202f/);
      if (langue === 'fr') expect(phrase, ou).not.toMatch(/[^\u00a0][?;»]| :|«[^\u00a0]/);
    }
  }
});

test('chaque refus que le vrai serveur a répondu a sa phrase à lui, dans les deux langues, et une suite qui existe', () => {
  const essayer = ditDuRefus('fr', 'rejoindre', { raison: 'INCONNUE', corps: null }).dit;
  const demandeDe = (nom) => (/^POST \/guests \d/.test(nom) ? 'devenir' : /^join/.test(nom) ? 'rejoindre' : /verify/.test(nom) ? 'verifier' : 'garderSeul');
  // Ceux qui ne sont pas des refus pour la page : un oui déjà dit, une clé retirée au sort sans le dire, une route que la page n’appelle pas.
  const muets = ['DEJA_DANS_LA_TABLEE', 'RETARD_DEJA_ANNONCE', 'CLE_DEJA_UTILISEE'];
  // Et les refus du lien vers l’appli : c’est l’appli qui les dit.
  const refus = Object.entries(REPONSES).filter(([nom, { body }]) => body?.reason && !muets.includes(body.reason) && !/closed route|transfer/.test(nom));
  expect(refus.length).toBeGreaterThanOrEqual(17);
  for (const langue of LANGUES) {
    for (const [nom, { body }] of refus) {
      const { dit, suite } = ditDuRefus(langue, demandeDe(nom), { raison: body.reason, corps: body });
      expect(dit, nom).not.toBe(essayer);
      if (suite) expect(motsEn(langue).suites[suite], `${nom} : ${suite}`).toBeTruthy();
    }
    for (const [cle, { suite }] of Object.entries(refusDits(langue))) if (suite) expect(motsEn(langue).suites[suite], `${cle} : ${suite}`).toBeTruthy();
  }
});

test('chaque raison du contrat a sa phrase, même celles que les réponses enregistrées n’ont pas ; une raison inconnue aussi', () => {
  const contrat = ['PSEUDO_REFUSE', 'MATCH_NIGHT_FULL', 'PLATFORM_QUOTA_EXHAUSTED', 'MATCH_NIGHT_STARTED', 'RESERVATIONS_PAS_OUVERTES', 'MATCH_NIGHT_NOT_OPEN', 'DEJA_UNE_PLACE_CE_SOIR',
    'RESERVATION_CONCURRENT_WRITE_FAILED', 'ANNULATION_DEJA_ARRIVE', 'LIEN_INCONNU', 'LIEN_EXPIRE', 'TABLEE_COMPLETE', 'TABLEE_INDISPONIBLE', 'RETARD_TROP_TOT', 'RETARD_TROP_TARD',
    'RETARD_DEJA_ARRIVE', 'RETARD_PLACE_NON_CONFIRMEE', 'CODE_INVALIDE', 'TROP_DE_TENTATIVES', 'COMPTE_STAFF_MOT_DE_PASSE', 'EMAIL_RESERVE', 'OTP_EMAIL_BUDGET_EXHAUSTED', 'COMPTE_BLOQUE',
    'INVITE_INCONNU', 'VOTE_EN_COURS', 'REQUETE_INVALIDE'];
  // Une cause ajoutée un jour au contrat : une vraie phrase, jamais un blanc.
  expect(ditDuRefus('fr', 'garderSeul', { raison: 'COMPTE_REQUIS', corps: { cause: 'UNE_CAUSE_DE_DEMAIN' } })).toEqual({ dit: 'Pour cette place, il faut un compte.', suite: 'cesoir' });
  expect(ditDuRefus('fr', 'garderSeul', { raison: 'COMPTE_REQUIS', corps: { cause: 'BAR_DEMANDE_UN_COMPTE', thisNight: true } }).dit).toBe('Pour ce match, ce bar demande un compte.');
  // Celles que la page ajoute (invite-serveur.mjs).
  const siennes = ['RESEAU', 'TROP_DE_MONDE', 'NAVIGATEUR', 'PLUS_D_INVITES'];
  const connues = new Set([...Object.values(RAISONS.demandes), RAISONS.communes].flatMap((r) => Object.keys(r)));
  expect([...contrat, ...siennes].filter((raison) => !connues.has(raison))).toEqual([]);
  for (const langue of LANGUES) {
    const { dit, suite } = ditDuRefus(langue, 'rejoindre', { raison: 'UNE_RAISON_DE_DEMAIN', corps: { reason: 'UNE_RAISON_DE_DEMAIN' } });
    expect(dit).toBe(langue === 'fr' ? 'Ça n’a pas marché. Réessaie.' : 'That didn’t work. Try again.');
    expect(suite).toBe('reessayer');
  }
});

test('une autre place à la même heure : à la table d’un ami, le bouton l’échange, et la phrase le dit avant ; une place à soi, il ne peut que la revoir', () => {
  const refus = { raison: 'DEJA_UNE_PLACE_CE_SOIR', corps: corps('hold 409 DEJA_UNE_PLACE_CE_SOIR') };
  expect(ditDuRefus('fr', 'rejoindre', refus)).toEqual({ dit: 'Tu as déjà une place à cette heure-là, au Onze. Si tu viens à cette table, tu la rends.', suite: 'remplacer' });
  expect(ditDuRefus('en', 'rejoindre', refus).suite).toBe('remplacer');
  for (const demande of ['garderSeul', 'verifier']) expect(ditDuRefus('fr', demande, refus).suite, demande).not.toBe('remplacer');
});

test('trop de codes demandés : la page dit une heure, pas dix secondes', () => {
  expect(ditDuRefus('fr', 'email', { raison: 'TROP_DE_MONDE' }).dit).toBe('Trop de codes demandés pour l’instant. Réessaie dans une heure.');
  expect(ditDuRefus('fr', 'rejoindre', { raison: 'TROP_DE_MONDE' }).dit).toContain('dix secondes');
});

test('le bar avec sa préposition, comme on le dit', () => {
  const dits = { 'Le Onze': 'au Onze', 'Les Trois Coins': 'aux Trois Coins', 'La Lucarne': 'à La Lucarne', 'L’Olympia': 'à l’Olympia', "L'Olympia": 'à l’Olympia', 'Chez Momo': 'chez Momo', Momo: 'chez Momo', 'Au Vieux Comptoir': 'au Vieux Comptoir', 'À la Bonne Heure': 'à la Bonne Heure' };
  expect(Object.fromEntries(Object.keys(dits).map((nom) => [nom, auBar('fr', nom)]))).toEqual(dits);
  expect(auBar('en', ' Le  Onze ')).toBe('at Le Onze');
});

test('un prénom après « de » : « de lou », « d’élise », « d’hugo »', () => {
  const { pourLeBar, table } = motsEn('fr').gardee;
  expect(pourLeBar('lou')).toBe('Au bar, ta place est au nom de lou.');
  expect(pourLeBar('élise')).toBe('Au bar, ta place est au nom d’élise.');
  // Déjà pris, le prénom reçoit un numéro : la phrase dit pourquoi. Le nom tiré au sort d’un ami ne dirait rien à personne.
  expect(pourLeBar('monique-58')).toBe('Au bar, ta place est au nom de monique-58. Le 58 te distingue des autres.');
  expect(table('ballon-49', [], 0)).toBe('Tu es à la table de la personne qui t’invite, et qui voit que tu viens.');
  expect(table('hugo', [], 0)).toBe('Tu es à la table d’hugo, qui t’invite et voit que tu viens.');
  expect(table('nico', ['lea', 'sam'], 1)).toBe('Tu es à la table de nico, qui t’invite et voit que tu viens. Il y a aussi lea, sam et 1 autre.');
});

test('le jour et l’heure : ceux de Paris, où que soit le téléphone, et le premier du mois', () => {
  expect(heureDe(COUP)).toBe('21:00');
  expect(jourDe('fr', COUP, aParis('10:00'))).toBe('ce soir');
  expect(jourDe('en', COUP, aParis('10:00'))).toBe('tonight');
  expect(jourDe('fr', aParis('15:00'), aParis('10:00'))).toBe('aujourd’hui');
  expect(jourDe('fr', COUP, aParis('23:59', 12))).toBe('demain');
  expect(jourDe('fr', COUP, aParis('10:00', 11))).toBe('mardi 13 octobre');
  expect(jourDe('en', COUP, aParis('10:00', 11))).toBe('Tuesday 13 October');
  expect(dateDe('fr', '2026-11-01T12:00:00Z', { semaine: false })).toBe('1er\u00a0novembre');
  expect(dateDe('fr', '2026-11-12T12:00:00Z', { semaine: false })).toBe('12 novembre');
  // La nuit du changement d’heure (dimanche 25 octobre, 25 heures) : le lendemain reste le lendemain.
  expect(jourDe('fr', '2026-10-26T20:00:00+01:00', Date.parse('2026-10-25T00:30:00+02:00'))).toBe('demain');
});

test('la langue : la première des deux que le navigateur demande, sinon l’anglais', () => {
  expect(langueDe(['fr-FR', 'en'])).toBe('fr');
  expect(langueDe(['en-US', 'fr'])).toBe('en');
  expect(langueDe(['es-ES', 'fr-FR'])).toBe('fr');
  expect(langueDe(['de-DE'])).toBe('en');
  expect(langueDe(undefined)).toBe('en');
});

test('les six chiffres se lisent en deux groupes, et se disent un par un', () => {
  expect(codeEnDeux('482913')).toBe('482\u2009913');
  expect(motsEn('fr').porte.chiffres('482913')).toBe('Ton code\u00a0: 4 8 2 9 1 3');
});

// « La semaine » répond en une phrase, sous son titre, avant les piles : combien de matchs, de quel jour à quel jour, et les deux plus attendus avec
// leur jour et leur heure (« matchs foot ce week-end »). Quand la liste est courte, un jour où un tour est prévu ne dit pas « rien au programme ».
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { texteVisible } from '../generateur/controle.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { racine } from './outils/environnement.mjs';

const SOURCE = `scenario:${path.join(racine, 'tests', 'donnees', 'decembre.json')}`;
const laSemaine = async (quand, source = SOURCE) => {
  const { pages } = await construireEnMemoire({ source, maintenant: Date.parse(quand), racine });
  return pages.find((p) => p.chemin === '/matchs/').contenu;
};
const propre = (html) => texteVisible(html).replace(/\s+/g, ' ');
const sansBalises = (html) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const reponse = (html) => sansBalises(html.match(/<p class="semaine__reponse page"[\s\S]*?<\/p>/)?.[0] ?? '');

test('la phrase : le compte, les dates, et les deux matchs les plus attendus dans l’ordre des jours', async () => {
  const html = await laSemaine('2026-12-30T17:20:00Z');
  expect(reponse(html)).toMatch(/^\d+ matchs du 30 décembre au 5 janvier, dont .+ – .+ (?:ce soir|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) à \d\d:\d\d et .+ – .+ à \d\d:\d\d\.$/);
  expect(reponse(html)).toContain('PSG');
  expect(html.indexOf('semaine__reponse'), 'avant les piles').toBeLessThan(html.indexOf('<ol class="piles'));
  expect(html, 'des mots qui ne valent qu’aujourd’hui : hors de l’extrait de Google').toMatch(/<p class="semaine__reponse page" data-nosnippet>/);
  // Le même compte que la feuille.
  expect(propre(html)).toContain(`${reponse(html).match(/^\d+/)[0]} matchs en sept jours`);
});

test('un match commencé ou sans heure sûre n’est jamais nommé', async () => {
  const { enUnePhrase } = await import('../generateur/semaine.mjs');
  const club = (cle) => ({ cle, court: cle.toUpperCase() });
  const m = (a, b, debut, plus = {}) => ({ domicile: club(a), exterieur: club(b), debut: Date.parse(debut), heureConfirmee: true, statut: null, soirees: [], competition: 'Ligue 1', ...plus });
  const maintenant = Date.parse('2026-12-30T17:20:00Z');
  const jours = ['2026-12-30', '2027-01-05'];
  const dit = (...matchs) => sansBalises(enUnePhrase({ matchs, jours, maintenant, textes: JSON.parse(readFileSync(path.join(racine, 'generateur', 'contenu', 'textes.json'), 'utf8')).semaine.reponse }));
  expect(dit(m('lens', 'nice', '2027-01-02T16:00:00Z'), m('brest', 'metz', '2027-01-03T16:00:00Z', { heureConfirmee: false }), m('psg', 'lyon', '2026-12-30T16:30:00Z')))
    .toBe('3 matchs du 30 décembre au 5 janvier, dont LENS – NICE samedi à 17:00.');
  expect(dit(m('lens', 'nice', '2027-01-02T16:00:00Z'))).toBe('1 match du 30 décembre au 5 janvier : LENS – NICE samedi à 17:00.');
  expect(dit(m('om', 'nice', '2027-01-03T16:00:00Z'), m('psg', 'lens', '2027-01-02T16:00:00Z'))).toBe('2 matchs du 30 décembre au 5 janvier : PSG – LENS samedi à 17:00 et OM – NICE dimanche à 17:00.');
  expect(dit(m('lens', 'nice', '2027-01-02T16:00:00Z', { heureConfirmee: false }))).toBe('1 match du 30 décembre au 5 janvier.');
  // Le club le plus suivi, à son plus grand match ; puis un autre club : jamais deux matchs du PSG.
  expect(dit(m('psg', 'rouen', '2027-01-05T20:00:00Z'), m('monaco', 'nice', '2027-01-02T20:00:00Z'), m('lens', 'psg', '2027-01-03T19:45:00Z'), m('brest', 'om', '2027-01-02T16:00:00Z')))
    .toBe('4 matchs du 30 décembre au 5 janvier, dont BREST – OM samedi à 17:00 et LENS – PSG dimanche à 20:45.');
  expect(enUnePhrase({ matchs: [], jours: ['2027-06-08', '2027-06-14'], maintenant: Date.parse('2027-06-08T09:00:00Z'), textes: {} }), 'ni match ni tour prévu : aucune phrase').toBe('');
  expect(reponse(await laSemaine('2026-12-21T09:00:00Z', `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`)), 'le mois, une fois').toMatch(/^13 matchs du 21 au 27 décembre, dont /);
});

test('la liste s’arrête : les jours d’un tour prévu disent « matchs à confirmer », et la phrase dit ce tour', async () => {
  const html = await laSemaine('2027-02-01T09:00:00Z');
  const texte = propre(html);
  expect(reponse(html)).toMatch(/^Prochains matchs : .+, .+ février\. Les heures arrivent ici dès qu’on les a vérifiées\.$/);
  expect(texte).toContain('Samedi 6 février, matchs à confirmer');
  expect(texte).toContain('Du mardi 2 au dimanche 7 : matchs à confirmer.');
  expect(reponse(html), 'le lundi, le week-end d’avant est passé').not.toContain('30 et 31 janvier');
  expect(texte).not.toContain('Aucun match annoncé');
  expect(texte, 'jamais un match ni une heure inventés').not.toMatch(/\d\d:\d\d/);
  // Un jour sans aucun tour garde ses mots.
  expect(propre(await laSemaine('2027-02-08T09:00:00Z'))).toContain('Mardi 9 : rien au programme.');
  // Le soir d’un de ces jours.
  const ceSoir = propre(await laSemaine('2027-02-06T17:00:00Z'));
  expect(ceSoir).not.toMatch(/Rien au programme (?:ce soir|aujourd)/);
});

// La page construite, servie au navigateur avec les vraies feuilles et les vraies polices.
const poser = async (page, contenu) => {
  await page.route('https://baromatch.test/**', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/matchs/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: contenu });
    const type = { '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' }[path.extname(pathname)];
    return type ? route.fulfill({ contentType: type, body: readFileSync(path.join(racine, pathname)) }) : route.fulfill({ status: 404, body: '' });
  });
  await page.goto('https://baromatch.test/matchs/');
  await page.evaluate(() => document.fonts.ready);
};

// « Lens – », puis « PSG » à la ligne : on lisait deux clubs, pas un match.
for (const [largeur, texte] of [[390, 100], [360, 100], [412, 100], [320, 200]]) {
  test(`à ${largeur} px, texte à ${texte} % : les deux noms d’un match restent sur la même ligne, et rien ne dépasse`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 });
    await poser(page, await laSemaine('2026-12-30T17:20:00Z', `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`));
    if (texte !== 100) await page.evaluate((pct) => { document.documentElement.style.fontSize = `${pct}%`; }, texte);
    const noms = await page.locator('.semaine__reponse b').evaluateAll((tous) => tous.map((b) => {
      const mots = document.createRange(); mots.selectNodeContents(b);
      return { dit: b.textContent, lignes: new Set([...mots.getClientRects()].map((r) => Math.round(r.top))).size };
    }));
    expect(noms.length).toBe(2);
    // Texte doublé sur le plus petit écran : deux noms trop longs pour une ligne se partagent, à la seule condition de ne rien faire dépasser.
    if (texte === 100) expect(noms.map(({ lignes }) => lignes), JSON.stringify(noms)).toEqual([1, 1]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur);
  });
}

// Sur le plus petit téléphone (320 × 568), le bouton dépassait déjà de quelques points : la réponse et le premier rang de piles y passent d’abord.
for (const [largeur, hauteur] of [[390, 844], [390, 664], [375, 667], [360, 640], [820, 1180], [1366, 768], [320, 568]]) {
  test(`à ${largeur} × ${hauteur}, la phrase${largeur > 320 ? ', les sept piles et le bouton tiennent' : ' tient'} au premier écran`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur });
    const contenu = await laSemaine('2026-10-31T07:00:00Z', `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-pleine.json')}`);
    await poser(page, contenu);
    const bas = await page.evaluate((l) => Object.fromEntries((l > 320 ? ['.semaine__reponse', '.piles', '.scene__bouton'] : ['.semaine__reponse', '.pile']).map((s) => [s, document.querySelector(s).getBoundingClientRect().bottom])), largeur);
    for (const [quoi, y] of Object.entries(bas)) expect(y, quoi).toBeLessThanOrEqual(hauteur);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur);
  });
}

// « Les matchs du week-end, sur ton site » (/matchs/pour-ton-site/, generateur/pour-ton-site.mjs) : ce que quelqu’un qui tient un site prend
// chez nous. Deux façons : un texte à copier, un lien.
// - Le texte est à lui : du texte seul, sans balise ni lien tout fait (Google tient pour artificiels les liens qu’on fait poser par les autres),
//   avec la date où il a été préparé ; notre adresse y est écrite en lettres, il la garde ou non.
// - Rien n’y charge quoi que ce soit chez l’autre : la page ne parle d’aucun cadre tant qu’il n’existe pas.
// - Sans script, ou si le navigateur refuse la copie, le texte et l’adresse se prennent à la main ; aucun bouton mort.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { CAPTURE, construireLeSiteDExemple, contenuDuScenario, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { controlerLaPage, texteVisible } from '../generateur/controle.mjs';
import { estPermis, fichierDuChemin } from '../generateur/etat.mjs';
import { chargerLeVocabulaire, validerLaPage } from '../generateur/validateur.mjs';

const CHEMIN = '/matchs/pour-ton-site/';
const SEMAINE = 'https://baromatch.fr/matchs/';
const contenu = contenuDuScenario();
const vocabulaire = chargerLeVocabulaire();
const scenario = () => JSON.parse(readFileSync(SCENARIO, 'utf8'));
const listes = (matches) => ({ ...scenario(), matchNights: [], matches });
const batir = (options) => construireEnMemoire({ maintenant: MAINTENANT_DU_SCENARIO, racine, contenu, ...options });
const laPage = (resultat) => resultat.pages.find((p) => p.chemin === CHEMIN);
// Le texte tel que le bouton le copie : sans ses balises, blancs des bords retirés, espaces insécables comprises.
const leTexte = (p) => p.contenu.match(/<p [^>]*id="a-copier"[^>]*>([\s\S]*?)<\/p>/)[1].replace(/<[^>]+>/g, '').trim();
const simple = (texte) => texte.replace(/[\u00a0\u202f]/g, ' ');

test.describe('la page, telle que le générateur l’écrit', () => {
  test('elle existe, dans l’index, passe tous les contrôles et s’écrit à sa place', async () => {
    const p = laPage(await batir({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE }));
    expect(p).toBeTruthy();
    expect(p.indexable).toBe(true);
    expect(controlerLaPage(p)).toEqual([]);
    expect(validerLaPage(vocabulaire, p.contenu)).toEqual([]);
    expect(estPermis(fichierDuChemin(CHEMIN))).toBe(true);
    expect(p.barsNommes).toEqual([]);
  });

  test('le texte : les matchs du week-end, jour par jour, à l’heure de Paris, et le jour où il a été préparé', async () => {
    const matches = [
      ['a', '2026-10-24T19:00:00Z', 'Ligue 1', 'Paris Saint-Germain', 'Olympique Lyonnais'],
      ['b', '2026-10-25T14:00:00Z', 'Premier League', 'Arsenal FC', 'Chelsea FC'],
      ['c', '2026-10-25T19:45:00Z', 'Ligue 1', 'Olympique de Marseille', 'AS Monaco', { heureProvisoire: true }],
      ['d', '2026-10-25T16:00:00Z', 'Ligue 1', 'RC Lens', 'LOSC Lille', { status: 'POSTPONED' }],
      ['e', '2026-10-27T20:00:00Z', 'Ligue 1', 'OGC Nice', 'Toulouse FC'],
    ].map(([id, startAt, league, homeTeam, awayTeam, plus = {}]) => ({ id, startAt, league, homeTeam, awayTeam, ...plus }));
    const p = laPage(await batir({ brut: listes(matches) }));
    // Le dimanche 25 octobre, Paris a changé d’heure dans la nuit : 14 h UTC, c’est 15 h.
    expect(simple(leTexte(p))).toBe([
      'Les matchs du week-end, à l’heure de Paris',
      '',
      'Samedi 24 octobre',
      '21:00 · PSG – OL (Ligue 1)',
      '',
      'Dimanche 25 octobre',
      '15:00 · Arsenal – Chelsea (Premier League)',
      'Heure à confirmer · OM – Monaco (Ligue 1)',
      '',
      'Programme préparé par Baromatch le vendredi 23 octobre. Tous les matchs de la semaine : baromatch.fr/matchs',
    ].join('\n'));
  });

  test('le texte ne porte ni lien, ni balise, ni adresse complète : rien n’est posé à la place de celui qui colle', async () => {
    const p = laPage(await batir({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE }));
    const bloc = p.contenu.match(/<p [^>]*id="a-copier"[^>]*>[\s\S]*?<\/p>/)[0];
    expect(bloc).not.toMatch(/<a\b|href=/);
    expect(leTexte(p)).not.toMatch(/https?:|www\.|[<>]/);
    expect(leTexte(p).match(/baromatch\.fr/g)).toHaveLength(1);
  });

  test('elle ne promet que ce qui existe : ni cadre, ni module, ni mise à jour chez l’autre ; aucun chiffre sur nous', async () => {
    const p = laPage(await batir({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE }));
    expect(p.contenu).not.toMatch(/<iframe|<textarea|<form|<input/);
    expect(texteVisible(p.contenu)).not.toMatch(/cadre|widget|iframe|module|se met à jour/i);
    // L’appli n’est pas ouverte : la page le dit.
    expect(contenu.marque.appli.ouverte).toBe(false);
    expect(simple(texteVisible(p.contenu))).toContain('pas encore ouverte');
  });

  test('moins de trois matchs : lisible, mais hors de l’index ; aucun : elle le dit, et le lien reste', async () => {
    const un = laPage(await batir({ brut: listes([{ id: 'a', startAt: '2026-10-24T19:00:00Z', league: 'Ligue 1', homeTeam: 'Paris Saint-Germain', awayTeam: 'Olympique Lyonnais' }]) }));
    expect(un.indexable).toBe(false);
    expect(leTexte(un)).toContain('PSG');
    const aucun = laPage(await batir({ brut: listes([{ id: 'a', startAt: '2026-10-27T20:00:00Z', league: 'Ligue 1', homeTeam: 'OGC Nice', awayTeam: 'Toulouse FC' }]) }));
    expect(aucun.indexable).toBe(false);
    expect(aucun.contenu).not.toContain('id="a-copier"');
    expect(aucun.contenu).not.toContain('data-copie="a-copier"');
    expect(simple(texteVisible(aucun.contenu))).toContain('Aucun match annoncé ce week-end.');
    expect(aucun.contenu).toContain('data-copie="adresse"');
    expect(controlerLaPage(aucun)).toEqual([]);
  });

  test('la page de la semaine y mène, d’un lien', async () => {
    const { pages } = await batir({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE });
    expect(pages.find((p) => p.chemin === '/matchs/').contenu.split(`href="${CHEMIN}"`)).toHaveLength(2);
  });
});

const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => { const { port } = sonde.address(); sonde.close(() => resoudre(port)); });
});
test.describe('dans un navigateur', () => {
  let dossier;
  let serveur;
  test.beforeAll(async () => {
    dossier = mkdtempSync(path.join(tmpdir(), 'pour-ton-site-'));
    await construireLeSiteDExemple(dossier, { rendu: null });
    serveur = await demarrerServeur(await portLibre(), -1, { dossier });
  });
  test.afterAll(async () => {
    await serveur?.arreter();
    rmSync(dossier, { recursive: true, force: true });
  });
  const ouvrir = async (onglet) => {
    await onglet.goto(`${serveur.adresse}${CHEMIN}`);
    await onglet.evaluate(() => document.fonts.ready);
  };

  test('un toucher copie le texte entier, un autre l’adresse ; chaque bouton reprend son mot', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const onglet = await contexte.newPage();
    await ouvrir(onglet);
    const texte = onglet.getByRole('button', { name: 'Copier le texte' });
    await texte.click();
    await expect(onglet.getByRole('button', { name: 'Copié' })).toBeVisible();
    await expect(onglet.getByRole('status')).toHaveText('C’est copié.');
    const pris = simple(await onglet.evaluate(() => navigator.clipboard.readText()));
    expect(pris).toMatch(/^Les matchs du week-end, à l’heure de Paris\n\n/);
    expect(pris).toMatch(/\n\nProgramme préparé par Baromatch le vendredi 23 octobre\. Tous les matchs de la semaine : baromatch\.fr\/matchs$/);
    await expect(texte).toBeVisible();
    await onglet.getByRole('button', { name: 'Copier l’adresse' }).click();
    await expect.poll(() => onglet.evaluate(() => navigator.clipboard.readText())).toBe(SEMAINE);
    await expect(onglet.getByRole('button', { name: 'Copier l’adresse' })).toBeVisible();
    await contexte.close();
  });

  test('sans script : aucun bouton, le texte et l’adresse sont là et se prennent d’un toucher', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const onglet = await contexte.newPage();
    await onglet.goto(`${serveur.adresse}${CHEMIN}`);
    await expect(onglet.locator('main button:visible')).toHaveCount(0);
    for (const id of ['a-copier', 'adresse']) {
      await expect(onglet.locator(`#${id}`)).toBeVisible();
      await expect(onglet.locator(`#${id}`)).toHaveCSS('user-select', 'all');
    }
    await contexte.close();
  });

  test('un navigateur qui refuse la copie le dit', async ({ page: onglet }) => {
    await onglet.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('non')) } }); });
    await ouvrir(onglet);
    await onglet.getByRole('button', { name: 'Copier le texte' }).click();
    await expect(onglet.getByRole('status')).toHaveText(/prends le texte à la main/);
  });

  for (const [largeur, taille] of [[320, 100], [390, 100], [390, 200], [768, 100], [1280, 100]]) {
    test(`rien ne déborde à ${largeur} px, texte à ${taille} %, et chaque geste a sa place pour le doigt`, async ({ page: onglet }) => {
      await onglet.setViewportSize({ width: largeur, height: 844 });
      await ouvrir(onglet);
      await onglet.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; }, taille);
      expect(await onglet.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      for (const bouton of await onglet.locator('main button:visible').all()) expect((await bouton.boundingBox()).height).toBeGreaterThanOrEqual(44);
    });
  }
});

// Ce que pèse le lien d’un ami quand on peut y garder sa place : la première page que beaucoup voient de Baromatch, souvent dehors, en 4G.
// Compté comme budget-vitesse.spec.mjs le compte (le texte compressé, le reste tel quel), l’API jouée. 28 décembre 2026, mesuré : 29
// requêtes, 239 Ko transférés (la police en fait 104,5, la page d’avant et son décor 60), 79 Ko de scripts compressés. Tant que le serveur
// ne permet pas de garder une place sans compte, la page ne demande aucun de ces fichiers. Sur GitHub, le navigateur demande en plus l’icône
// de l’onglet (une requête, 5 Ko) : elle est dans les seuils.
import { test, expect } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { TABLE_OUVERTE } from './outils/reponses-invite.mjs';
import { LIEN, jouerLeServeur } from './outils/serveur-invite.mjs';

const KO = 1024;
const TEXTE = /^(?:text\/|application\/(?:javascript|json|xml)|image\/svg\+xml)/;

test.use({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });

test('le lien d’un ami, ouvert sur un téléphone : dans son poids, une seule police, rien d’un autre site que le serveur de Baromatch', async ({ page, baseURL }) => {
  const lectures = [];
  page.on('requestfinished', (requete) => lectures.push((async () => {
    const reponse = await requete.response();
    const corps = await reponse.body().catch(() => Buffer.alloc(0));
    return { type: requete.resourceType(), adresse: new URL(requete.url()), octets: TEXTE.test(reponse.headers()['content-type'] ?? '') ? gzipSync(corps).length : corps.length };
  })()));
  await jouerLeServeur(page);
  await page.goto(LIEN);
  await expect(page.locator('#invite .invite__titre')).toHaveText('Un ami t’a gardé une place');
  await page.waitForLoadState('networkidle');
  const lues = await Promise.all(lectures);
  const poids = (type) => Math.round(lues.filter((r) => !type || r.type === type).reduce((total, r) => total + r.octets, 0) / KO);
  const mesure = { requetes: lues.length, transfere: poids(), scripts: poids('script'), images: poids('image') };
  const budget = { requetes: 30, transfere: 246, scripts: 80, images: 17 };
  expect(Object.keys(budget).filter((quoi) => mesure[quoi] > budget[quoi]), `mesuré ${JSON.stringify(mesure)}`).toEqual([]);
  expect(lues.filter((r) => r.type === 'font').map((r) => r.adresse.pathname)).toEqual(['/fonts/bricolage-grotesque.woff2']);
  expect([...new Set(lues.map((r) => r.adresse.origin))].sort()).toEqual([baseURL, 'https://api-production-8ce4.up.railway.app'].sort());
});

for (const [quoi, plus] of [['sans place à garder', {}], ['la table pleine, sans place à garder', { full: true, open: 0 }]]) {
  test(`${quoi} : aucun des fichiers d’ici n’est demandé, la page pèse ce qu’elle pesait`, async ({ page }) => {
    const demandes = [];
    page.on('request', (requete) => demandes.push(new URL(requete.url()).pathname));
    const { guests, ...invitation } = TABLE_OUVERTE();
    expect(guests).toBe(true);
    await jouerLeServeur(page, { invitation: { ...invitation, ...plus } });
    await page.goto(LIEN);
    await expect(page.locator('#tablee-titre')).toHaveText(plus.full ? 'La table est pleine.' : 'Une place t’attend.');
    await page.waitForLoadState('networkidle');
    expect(demandes.filter((adresse) => /^\/(?:invite|generateur|marque)/.test(adresse))).toEqual([]);
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  });
}

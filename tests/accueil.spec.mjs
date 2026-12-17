// L’accueil de nuit, « Ici. » (le propriétaire, 17 décembre 2026 : « on termine le site ») : la question et sa réponse,
// la ville vue d’en haut (une scène 3D d’exemple, son image fixe d’abord), le tableau de nuit du prochain coup d’envoi que
// le robot écrit (le jour, l’heure, les matchs, la phrase vraie sur les bars, la semaine), puis le récit en quatre temps :
// ton match, la ville répond (et les bars), ta place (l’écran de l’appli, « Maintiens »), le coup d’envoi et la liste
// d’attente. Ce fichier vérifie la page : sa structure, sa vérité à toute heure (avec et sans script), et ses mots.
// Le bloc du robot lui-même : tests/accueil-semaine.spec.mjs et tests/accueil-bloc.spec.mjs ; la scène, la pause, le
// geste, le poids : tests/accueil-nuit.spec.mjs.
// Les heures : l’accueil que le générateur écrit pour une semaine inventée (tests/donnees/semaine-pleine.json, le
// samedi 31 octobre 2026 à 8 h), servi à la place de index.html ; ses coups d’envoi se lisent dans son bloc
// (data-coup-d-envoi, data-fin). La structure de la page, elle, se lit dans index.html.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { REPERES } from '../generateur/accueil.mjs';
import { racine } from './outils/environnement.mjs';
import { construireLeSiteDExemple } from './outils/site-genere.mjs';

const ACCUEIL = readFileSync(path.join(racine, 'index.html'), 'utf8');
const normaliser = (texte) => texte.replace(/\s+/g, ' ').trim();
const MINUTE = 60_000;
let EXEMPLE = '';
let ENVOI = 0;
let FIN = 0;
let HEURE = '';
test.beforeAll(async () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'accueil-'));
  try {
    await construireLeSiteDExemple(dossier, { source: `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-pleine.json')}`, maintenant: Date.parse('2026-10-31T07:00:00Z'), rendu: null });
    EXEMPLE = readFileSync(path.join(dossier, 'index.html'), 'utf8');
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
  ENVOI = Date.parse(/data-coup-d-envoi="([^"]+)"/.exec(EXEMPLE)[1]);
  FIN = Date.parse(/data-fin="([^"]+)"/.exec(EXEMPLE)[1]);
  HEURE = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(ENVOI);
});
const servirLExemple = (cible) => cible.route((adresse) => adresse.pathname === '/', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: EXEMPLE }));
const ouvrir = async (page, { largeur = 390, hauteur = 844, quand, reduit = false } = {}) => {
  if (reduit) await page.emulateMedia({ reducedMotion: 'reduce' });
  if (quand !== undefined) await page.clock.install({ time: new Date(quand) });
  await servirLExemple(page);
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.goto('/?fixe');
  await page.evaluate(() => document.fonts.ready);
};
const lire = (page, selecteur) => page.locator(selecteur).first().textContent().then(normaliser);

test.describe('la page', () => {
  test('un seul h1, puis le tableau (le bloc du robot entre ses repères), le récit en quatre temps, la liste d’attente au dernier, les bars au deuxième', () => {
    expect(ACCUEIL.match(/<h1\b/g)).toHaveLength(1);
    const ordre = ['id="titre"', 'data-tableau', REPERES.debut, REPERES.fin, 'data-temps="match"', 'data-temps="ville"', 'id="bars"', 'data-temps="place"', 'data-garde', 'data-temps="envoi"', 'id="attente"'];
    const positions = ordre.map((m) => ACCUEIL.indexOf(m));
    for (const [i, p] of positions.entries()) expect(p, ordre[i]).toBeGreaterThan(0);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // Le titre, la question et sa réponse (Q24) ; le slogan reste au pied, celui de chaque page.
    expect(ACCUEIL).toContain('<h1 class="ici__titre" id="titre"><span class="ici__question">Ton match passe où ce soir&nbsp;?</span> <span class="ici__reponse">Ici.</span></h1>');
    // Les actions : « Me prévenir » mène à la liste d’attente de la page, « Proposer mon bar » au formulaire de « Pour les bars ».
    expect(ACCUEIL).toContain('<a class="bouton" href="#attente">Me prévenir</a>');
    expect(ACCUEIL.match(/href="\/pour-les-bars\.html#proposer">Proposer mon bar<\/a>/g).length).toBeGreaterThanOrEqual(2);
    // Les feuilles et scripts de la page : la feuille du site (le cadre, la liste d’attente), puis celle de la nuit ;
    // l’amorce (module) et accueil.js. main.js ne vient qu’à l’approche du formulaire ; plus rien de l’accueil d’hier.
    expect(ACCUEIL).toContain('<link rel="stylesheet" href="/styles.css">\n<link rel="stylesheet" href="/accueil-nuit.css">');
    expect(ACCUEIL).toContain('<script src="/accueil-nuit.js" type="module"></script>\n<script src="/accueil.js" defer></script>');
    expect(ACCUEIL).not.toMatch(/src="\/(main|feuille|film)\.js"|href="\/(feuille|accueil|films-3d)\.css"|data-bandeau|class="promesse"|salle\.js/);
  });

  test('le titre a la taille d’un héros : « Ici. » de 96 px au moins à 390 px, d’une seule couleur, sans dégradé', async ({ page }) => {
    await ouvrir(page);
    const titre = await page.locator('.ici__reponse').evaluate((h) => { const s = getComputedStyle(h); return { taille: parseFloat(s.fontSize), fond: s.backgroundImage, couleur: s.color }; });
    expect(titre.taille).toBeGreaterThanOrEqual(96);
    expect(titre.fond).toBe('none');
    expect(titre.couleur).toBe('rgb(247, 247, 249)');
  });

  test('la vérité : « Exemple » sur chaque scène inventée, « Écran de démonstration » sur le bord du cadre, « Exemple » sur le geste ; aucun mot qui pousse à boire', async ({ page }) => {
    await ouvrir(page);
    // La pastille du premier écran tient à la scène ; les deux clubs inventés sont dits à l’étape 2, où passe leur match.
    expect(await page.locator('.ici__exemple').textContent()).toBe('Exemple · scène imaginée');
    expect(await page.locator('.temps__exemple').allTextContents()).toEqual(['Exemple · scène imaginée', 'Exemple · scène imaginée, deux clubs inventés', 'Exemple · scène imaginée']);
    expect(await lire(page, '.appli > .exemple')).toBe('Écran de démonstration');
    expect(await lire(page, '[data-temps="place"] .recit__texte')).toContain('Ici, c’est un exemple.');
    expect(normaliser(await page.locator('[data-scene-dit]').textContent())).toMatch(/^Exemple, en image : .*Alvène et d’Orvèle, deux clubs inventés/);
    // Les seules images : l’image fixe de la scène (décorative, la scène est dite en mots) et l’écran de démonstration.
    expect(ACCUEIL.match(/<img\b[^>]*>/g)).toHaveLength(2);
    const texte = normaliser(await page.locator('main').innerText());
    expect(texte).not.toMatch(/bière|pinte|verre offert|happy hour|tournée|apéro|!/i);
    expect(ACCUEIL).not.toMatch(/Soir de Match/i);
  });
});

test.describe('le tableau dit vrai à toute heure', () => {
  test('sans script : l’heure en chiffres, le jour en toutes lettres, les matchs et la phrase des bars, à 390 et 1440 px', async ({ browser }) => {
    for (const largeur of [390, 1440]) {
      const contexte = await browser.newContext({ javaScriptEnabled: false, viewport: { width: largeur, height: 900 } });
      await servirLExemple(contexte);
      const page = await contexte.newPage();
      await page.goto('/');
      const chiffres = await page.locator('.volets b').allInnerTexts();
      expect(chiffres.join('')).toBe(HEURE.replace(':', ''));
      expect(await lire(page, '[data-quand]')).toMatch(/^(Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche) \d{1,2} \w+/);
      expect(await page.locator('.rangees .match').count()).toBeGreaterThan(0);
      await expect(page.locator('[data-soir-phrase]')).toBeVisible();
      await contexte.close();
    }
  });

  test('accueil.js qui ne répond pas (404) : le tableau se lit quand même, l’heure posée', async ({ page }) => {
    await page.route('**/accueil.js', (r) => r.fulfill({ status: 404, body: '' }));
    await ouvrir(page, { quand: ENVOI - 138 * MINUTE });
    expect((await page.locator('.volets b').allInnerTexts()).join('')).toBe(HEURE.replace(':', ''));
    await expect(page.locator('.rangees .match').first()).toBeVisible();
    await expect(page.locator('[data-soir-phrase]')).toBeVisible();
  });

  test('le soir même : « Ce soir » (ou « Aujourd’hui »), « Coup d’envoi dans 2 h 18 », réécrit à la minute : 30 minutes plus tard, « dans 1 h 48 »', async ({ page }) => {
    await ouvrir(page, { quand: ENVOI - 138 * MINUTE });
    expect(await lire(page, '[data-quand]')).toMatch(/^(Ce soir|Aujourd’hui) · /);
    expect(await lire(page, '[data-reste]')).toBe('Coup d’envoi dans 2 h 18');
    expect(normaliser(await page.locator('[data-dit]').textContent())).toMatch(/^Coup d’envoi (ce soir|aujourd’hui) à \d\d:\d\d, dans 2 h 18, heure de Paris\.$/);
    await page.clock.runFor(30 * MINUTE + 1000);
    expect(await lire(page, '[data-reste]')).toBe('Coup d’envoi dans 1 h 48');
  });

  test('la veille : « Demain à 21:00 », jamais « dans 30 h » ; deux jours avant : le jour de la semaine', async ({ page }) => {
    await ouvrir(page, { quand: ENVOI - 26 * 60 * MINUTE });
    const reste = await lire(page, '[data-reste]');
    expect([`Demain à ${HEURE}`, expect.stringMatching(/^(Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche) à /)]).toContainEqual(reste);
    expect(reste).not.toMatch(/dans/);
    await page.clock.setSystemTime(ENVOI - 24 * 60 * MINUTE);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(await lire(page, '[data-reste]')).toBe(`Demain à ${HEURE}`);
    expect(await lire(page, '[data-quand]')).toMatch(/^Demain · /);
  });

  test('après le coup d’envoi : « … ont commencé » ; le soir passé (bloc pas encore réécrit) : « Choisis ton match », des « – », plus de matchs passés', async ({ page }) => {
    await ouvrir(page, { quand: ENVOI + 100 * MINUTE });
    expect(await lire(page, '[data-reste]')).toMatch(/^(Les matchs de \d\d:\d\d ont commencé|Le match de \d\d:\d\d a commencé|Le premier match a commencé à \d\d:\d\d)$/);
    expect(await lire(page, '[data-quand]')).toMatch(/^En ce moment · /);
    await page.clock.setSystemTime(FIN + 90 * MINUTE);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(await lire(page, '[data-reste]')).toBe('Choisis ton match');
    await expect(page.locator('.volets')).toHaveClass(/volets--vide/);
    await expect(page.locator('.rangees')).toBeHidden();
    await expect(page.locator('.sept')).toBeVisible();
    expect(await lire(page, '[data-reste]')).not.toMatch(/ce soir/i);
  });
});

test.describe('les mots et les couleurs', () => {
  test('la ville choisie est une puce blanche au texte de nuit, jamais ambre', async ({ page }) => {
    await ouvrir(page);
    const puce = await page.locator('.attente__ville input:checked + span').evaluate((s) => { const c = getComputedStyle(s); return [c.backgroundColor, c.color]; });
    // Le blanc de la nuit (--blanc-nuit, #F7F7F9) : l’accueil est de nuit, comme les pages de ville.
    expect(puce).toEqual(['rgb(247, 247, 249)', 'rgb(10, 11, 16)']);
  });

  test('texte à 200 % : aucun mot coupé dans les noms de clubs et les titres, aucune page qui défile de côté', async ({ page }) => {
    await ouvrir(page, { quand: ENVOI - 138 * MINUTE });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const coupes = await page.evaluate(() => {
      const mots = [];
      for (const el of document.querySelectorAll('.match__nom, h1, h2, .tableau__reste, .tableau__quand')) {
        if (!el.getClientRects().length) continue;
        const marche = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (marche.nextNode()) {
          const n = marche.currentNode;
          for (const m of n.textContent.matchAll(/[^\s\u00A0]+/g)) {
            const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
            const lignes = new Set([...r.getClientRects()].map((x) => Math.round(x.top)));
            if (lignes.size > 1) mots.push(m[0]);
          }
        }
      }
      return mots;
    });
    expect(coupes).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

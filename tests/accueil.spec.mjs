// L’accueil de nuit, « Ici. » : la question et sa réponse,
// le sous-bock du prochain coup d’envoi, le tableau de nuit que le robot écrit (le jour, l’heure, les matchs, la phrase
// vraie sur les bars, la semaine), puis « Ta soirée, heure par heure » sur le plan de Paris (18:42, 19:30 et les bars,
// 20:15 « Maintiens », 20:37, 21:00 et son film), l’album et la liste d’attente, les bars, la porte des partenaires. Ce fichier vérifie la page : sa structure, sa vérité à toute heure (avec et sans script), et ses mots.
// Le bloc du robot lui-même : tests/accueil-semaine.spec.mjs et tests/accueil-bloc.spec.mjs ; le récit, le geste, le
// film, le poids : tests/accueil-nuit.spec.mjs.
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
  test('un seul h1, puis le tableau (le bloc du robot entre ses repères), le récit en cinq heures, l’album et la liste d’attente juste après, puis les bars et la porte des partenaires', () => {
    expect(ACCUEIL.match(/<h1\b/g)).toHaveLength(1);
    const ordre = ['id="titre"', 'data-tableau', REPERES.debut, REPERES.fin, 'data-soiree', 'id="t-match"', 'id="t-ville"', 'href="#bars"', 'id="t-place"', 'data-tenir', 'id="t-porte"', 'id="t-envoi"', 'data-film="sous-bock-9x16"', 'id="t-souvenir"', 'data-film="album-1x1"', 'id="attente"', 'id="bars"', 'class="portes"'];
    const positions = ordre.map((m) => ACCUEIL.indexOf(m));
    for (const [i, p] of positions.entries()) expect(p, ordre[i]).toBeGreaterThan(0);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // Le titre, la question et sa réponse, et l’objet de la marque (la pile, aria-hidden) ; le slogan reste au pied.
    expect(ACCUEIL).toMatch(/<h1 class="ici__titre" id="titre"><span class="ici__question">Ton match passe où ce soir&nbsp;\?<\/span> <span class="ici__reponse">Ici\.<\/span> <span class="ici__objet" aria-hidden="true"><!-- objets:pile:debut -->/);
    // Les actions : « Me prévenir » mène à la liste d’attente de la page, « Proposer mon bar » au formulaire de « Pour les bars ».
    expect(ACCUEIL).toContain('<a class="bouton" href="#attente">Me prévenir</a>');
    expect(ACCUEIL.match(/href="\/pour-les-bars\.html#proposer">Proposer mon bar<\/a>/g).length).toBeGreaterThanOrEqual(2);
    // Les feuilles et scripts de la page : la feuille du site (le cadre, la liste d’attente), celle de la nuit, celle des
    // affiches de la semaine (22 décembre 2026 : leur haut se voit au premier écran), et celle du récit seulement sans script (avec, elle vient après le chargement) ; l’amorce (module) et accueil.js. main.js et
    // le script du récit ne viennent qu’après ; plus rien de l’accueil d’hier (la scène, la bande, le film en tête).
    expect(ACCUEIL).toContain('<link rel="stylesheet" href="/styles.css">\n<link rel="stylesheet" href="/accueil-nuit.css">\n<link rel="stylesheet" href="/deux-encres.css">\n<noscript><link rel="stylesheet" href="/accueil-soiree.css"></noscript>');
    expect(ACCUEIL).toContain('<script src="/accueil-nuit.js" type="module"></script>\n<script src="/accueil.js" defer></script>');
    expect(ACCUEIL).not.toMatch(/src="\/(main|feuille|film|accueil-scene|accueil-soiree)\.js"|href="\/(feuille|accueil|films-3d)\.css"|data-bandeau|class="promesse"|salle\.js|data-scene|class="bande"/);
  });

  test('le titre a la taille d’un héros : « Ici. » de 96 px au moins à 390 px, d’une seule couleur, sans dégradé', async ({ page }) => {
    await ouvrir(page);
    const titre = await page.locator('.ici__reponse').evaluate((h) => { const s = getComputedStyle(h); return { taille: parseFloat(s.fontSize), fond: s.backgroundImage, couleur: s.color }; });
    expect(titre.taille).toBeGreaterThanOrEqual(96);
    expect(titre.fond).toBe('none');
    expect(titre.couleur).toBe('rgb(247, 247, 249)');
  });

  test('la vérité : « Exemple » sur la scène inventée, « Écran de démonstration » sur le bord de chaque cadre, « Rien n’est réservé. » sous le geste ; aucun mot qui pousse à boire', async ({ page }) => {
    await ouvrir(page);
    // Une étiquette par scène inventée : une pour la rue du premier écran (son sous-bock et son tableau, eux, sont vrais),
    // une pour le récit.
    expect(await page.locator('.soiree__exemple').allTextContents()).toEqual(['Exemple · bar et match inventés']);
    expect(await page.locator('.ici__exemple').allTextContents()).toEqual(['Exemple · rue imaginée']);
    expect(await page.locator('.ici .exemple').count()).toBe(0);
    for (const e of await page.locator('.appli > .exemple').allTextContents()) expect(normaliser(e)).toBe('Écran de démonstration');
    // « Exemple » une seule fois par scène (CORRECTIONS du verdict, point 2) : l’étiquette du coin le dit pour le récit.
    expect(await page.locator('[data-soiree] .recit').evaluateAll((l) => l.map((c) => [...c.querySelectorAll('p, h2')].map((e) => e.textContent).join(' ')).join(' '))).not.toMatch(/exemple/i);
    expect(await lire(page, '[data-place] .recit__note')).toBe('Rien n’est réservé.');
    // Les images : l’image fixe des deux films (leurs mots dessous), les trois écrans de démonstration du récit (« Ce soir »
    // à 18:42, le pass à 20:15, « Tu y es » à 20:37, chacun avec sa copie sans script) et la porte du Mode bar.
    const images = ACCUEIL.match(/<img\b[^>]*>/g);
    expect(images.filter((i) => /\/img\/film-3d\//.test(i))).toHaveLength(2);
    expect(images.filter((i) => /\/img\/appli\//.test(i))).toHaveLength(6);
    expect(images.filter((i) => /\/img\/bars\//.test(i))).toHaveLength(1);
    expect(images.filter((i) => /\/img\/accueil\/rue-/.test(i))).toHaveLength(1);
    expect(images).toHaveLength(10);
    for (const i of images) expect(i).toMatch(/\balt="[^"]+"/);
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
          // Les mots imprimés en arc sur un sous-bock (le dessin de la pile, décoratif) ne passent pas à la ligne : ils
          // suivent le bord du carton. Tous les autres mots du titre sont lus.
          if (n.parentElement.closest('svg')) continue;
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

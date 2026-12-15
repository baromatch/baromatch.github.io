// L’accueil « La feuille de match » (verdict du jury, 15 décembre 2026) : le titre, le tableau de nuit de ce soir que le
// robot écrit (l’heure en volets, le jour, trois matchs, la phrase vraie sur les bars, la semaine), la liste d’attente,
// la salle de « Garde ta place » (un plan fixe, maintenir allume ta place), le sous-bock du soir venu et la porte des
// bars. Ce fichier vérifie la page : sa vérité à toute heure (avec et sans script), ses volets qui tombent une fois, son
// bandeau replié (une seule action ambre, un seul bloc fixe au téléphone), son geste, son sous-bock, et ses mots.
// Le bloc du robot lui-même : tests/accueil-semaine.spec.mjs et tests/accueil-bloc.spec.mjs.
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
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
};
const lire = (page, selecteur) => page.locator(selecteur).first().textContent().then(normaliser);

test.describe('la page', () => {
  test('un seul h1, puis le tableau (le bloc du robot entre ses repères), la liste d’attente, la salle, le sous-bock, la porte des bars', () => {
    expect(ACCUEIL.match(/<h1\b/g)).toHaveLength(1);
    const ordre = ['id="titre"', 'data-tableau', REPERES.debut, REPERES.fin, 'class="promesse" data-action', 'id="attente"', 'id="titre-garde"', 'data-salle', 'id="titre-album"', 'id="bars"'];
    const positions = ordre.map((m) => ACCUEIL.indexOf(m));
    for (const [i, p] of positions.entries()) expect(p, ordre[i]).toBeGreaterThan(0);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // Le pont des bars garde « Proposer mon bar », vers le formulaire de « Pour les bars » (l’adresse ne bouge pas).
    expect(ACCUEIL).toContain('<a class="bouton-trait" href="/pour-les-bars.html#proposer">Proposer mon bar</a>');
    expect(ACCUEIL).not.toContain('Le tableau du patron');
    // Les feuilles et scripts de l’accueil : la feuille de match (commune), puis ceux de la page ; plus l’ancienne salle.
    expect(ACCUEIL).toContain('<link rel="stylesheet" href="/feuille.css">');
    for (const js of ['/main.js', '/feuille.js', '/accueil.js']) expect(ACCUEIL).toContain(`<script src="${js}" defer></script>`);
    expect(ACCUEIL).not.toMatch(/salle\.js|data-heure="|class="veillee"/);
  });

  test('le titre a la taille d’un héros : 36 px au moins à 390 px, une seule couleur, ni dégradé ni voile sur le papier', async ({ page }) => {
    await ouvrir(page);
    const titre = await page.locator('#titre').evaluate((h) => { const s = getComputedStyle(h); return { taille: parseFloat(s.fontSize), fond: s.backgroundImage, couleur: s.color }; });
    expect(titre.taille).toBeGreaterThanOrEqual(36);
    expect(titre.fond).toBe('none');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toBe('none');
    expect(await page.locator('.lueur').count()).toBe(0);
  });

  test('la vérité : « Exemple » sur la salle et sur le sous-bock, « Démo » sur le geste ; aucune image, aucun écusson, aucun mot qui pousse à boire', async ({ page }) => {
    await ouvrir(page);
    expect(await page.locator('.salle-soir__cadre').getAttribute('role')).toBe('img');
    expect(await page.locator('.salle-soir__cadre').getAttribute('aria-label')).toMatch(/^Exemple : .*Alvène.*Orvèle.*ta place\.$/);
    expect(await lire(page, '.salle-soir figcaption')).toMatch(/^Exemple : /);
    expect(await lire(page, '#sousbock-legende')).toMatch(/^Exemple : .*clubs inventés/);
    expect(await lire(page, '#maintien-aide')).toContain('Démo : rien n’est réservé.');
    expect(ACCUEIL).not.toMatch(/<img\b/);
    const texte = normaliser(await page.locator('main').innerText());
    expect(texte).not.toMatch(/bière|pinte|verre offert|happy hour|tournée|apéro|!/i);
    // La salle n’a ni verre, ni tireuse, ni bouteille, ni horloge : rien qu’un écran, des gens, une table vide.
    expect(ACCUEIL.split('data-salle')[1].split('</figure>')[0]).not.toMatch(/verre|tireuse|bouteille|horloge|\d\d:\d\d/);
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

  test('les volets tombent une fois, de « – » au chiffre, en 1,1 s au plus ; « réduire les animations » : posés, sans bascule', async ({ page }) => {
    await ouvrir(page, { quand: ENVOI - 138 * MINUTE });
    const fin = await page.evaluate(() => Math.max(...document.getAnimations().filter((a) => /^volet-/.test(a.animationName)).map((a) => {
      const t = a.effect.getComputedTiming(); return t.delay + t.activeDuration;
    })));
    expect(fin).toBeGreaterThan(500);
    expect(fin).toBeLessThanOrEqual(1100);
    // Seuls transform et opacity bougent.
    const proprietes = await page.evaluate(() => [...new Set(document.getAnimations().filter((a) => /^volet-/.test(a.animationName)).flatMap((a) => a.effect.getKeyframes().flatMap((k) => Object.keys(k))))].filter((p) => !['offset', 'computedOffset', 'easing', 'composite'].includes(p)).sort());
    expect(proprietes.filter((p) => !['opacity', 'transform', 'visibility'].includes(p))).toEqual([]);
    const calme = await page.context().newPage();
    await ouvrir(calme, { quand: ENVOI - 138 * MINUTE, reduit: true });
    expect(await calme.evaluate(() => document.getAnimations().filter((a) => /^volet-/.test(a.animationName)).length)).toBe(0);
    expect(await calme.locator('.volet').first().evaluate((v) => getComputedStyle(v, '::before').display)).toBe('none');
  });
});

test.describe('le bandeau : le tableau replié', () => {
  const etat = (page) => page.evaluate(() => {
    const b = document.querySelector('[data-bandeau]');
    const barre = b.querySelector('.bandeau__barre').getBoundingClientRect();
    const ambres = [...document.querySelectorAll('a, button')].filter((e) => {
      const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
      return r.bottom > 0 && r.top < innerHeight && r.width && s.visibility !== 'hidden' && s.backgroundColor === 'rgb(255, 177, 61)' && Number(getComputedStyle(e.closest('.bandeau__barre') || e).opacity) > 0.5;
    }).length;
    return { la: b.classList.contains('est-la'), inerte: b.inert, opacite: Number(getComputedStyle(b.querySelector('.bandeau__barre')).opacity), haut: barre.top, bas: barre.bottom, ambres };
  });

  for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
    test(`à ${largeur} px : absent tant que le tableau ou le formulaire se voit ; ensuite, opaque, avec l’heure et « Me prévenir » ; jamais deux boutons ambre`, async ({ page }) => {
      await ouvrir(page, { largeur, hauteur, quand: ENVOI - 138 * MINUTE });
      expect((await etat(page)).la).toBe(false);
      expect((await etat(page)).inerte).toBe(true);
      // Chaque 120 px jusqu’à la fin de la liste d’attente, puis au-delà : au repos, opacité 0 ou 1, au plus un bouton ambre.
      const bas = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      for (let y = 0; y <= Math.min(bas, 3200); y += 120) {
        await page.evaluate((h) => window.scrollTo(0, h), y);
        await page.waitForTimeout(320);
        const e = await etat(page);
        expect([0, 1], `opacité à ${y} px`).toContain(e.opacite);
        expect(e.ambres, `boutons ambre à ${y} px`).toBeLessThanOrEqual(1);
      }
      await page.evaluate(() => document.querySelector('#titre-garde').scrollIntoView());
      await page.waitForTimeout(320);
      const e = await etat(page);
      expect(e.la).toBe(true);
      expect(e.inerte).toBe(false);
      expect(await lire(page, '[data-bandeau-texte]')).toMatch(/^(Ce soir|Aujourd’hui) · dans 2 h 18$/);
      expect((await page.locator('[data-bandeau-heure]').innerText()).replace(/\s/g, '')).toBe(HEURE);
      if (largeur < 720) {
        // Au téléphone, posé au bord et sur le bandeau du bas : un seul bloc fixe.
        expect(e.bas).toBeCloseTo(hauteur, 0);
        const menu = await page.locator('.menu__liste').boundingBox();
        expect(menu.y + menu.height).toBeCloseTo(hauteur, 0);
        const bouton = await page.locator('.bandeau__action').boundingBox();
        expect(bouton.y + bouton.height).toBeLessThanOrEqual(menu.y + 1);
      } else {
        expect(e.haut).toBe(0);
      }
    });
  }

  test('texte à 200 % au téléphone : le bouton du bandeau tient dans l’écran (son bord droit à 374 px au plus)', async ({ page }) => {
    await ouvrir(page, { quand: ENVOI - 138 * MINUTE });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.evaluate(() => document.querySelector('#titre-garde').scrollIntoView());
    await page.waitForTimeout(320);
    const bouton = await page.locator('.bandeau__action').boundingBox();
    expect(bouton.x + bouton.width).toBeLessThanOrEqual(374);
    expect(await page.locator('.bandeau__action').evaluate((a) => a.scrollWidth <= a.clientWidth + 1)).toBe(true);
  });

  test('un champ du formulaire a le focus : le bandeau se replie (rien ne flotte sur le clavier)', async ({ page }) => {
    await ouvrir(page, { quand: ENVOI - 138 * MINUTE });
    await page.evaluate(() => document.querySelector('#titre-garde').scrollIntoView());
    await expect(page.locator('[data-bandeau]')).toHaveClass(/est-la/);
    await page.locator('#attente-mail').focus();
    await expect(page.locator('[data-bandeau]')).not.toHaveClass(/est-la/);
  });
});

test.describe('le geste « Maintiens » allume ta place', () => {
  const ouvrirLeGeste = async (page, reduit = false) => {
    if (reduit) await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.locator('[data-maintiens]').scrollIntoViewIfNeeded();
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
    return page.locator('[data-maintiens]');
  };
  const place = (page) => page.evaluate(() => ({
    gardee: document.querySelector('[data-salle]').classList.contains('est-gardee'),
    cone: Number(getComputedStyle(document.querySelector('.salle-soir__cone-ambre')).opacity),
  }));

  test('le texte, l’aide, une cible de 44 px ; à la souris, lâché à 1399 ms : « Trop tôt » ; tenu 1400 ms : ta place s’allume en ambre', async ({ page }) => {
    const bouton = await ouvrirLeGeste(page);
    expect(normaliser(await bouton.innerText())).toBe('Maintiens · ta place jusqu’à 21:30');
    expect((await bouton.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect((await place(page)).gardee).toBe(false);
    const r = await bouton.boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.clock.runFor(1399);
    await page.mouse.up();
    await expect(page.locator('[data-statut]')).toHaveText('Trop tôt. Maintiens jusqu’au bout.');
    expect((await place(page)).gardee).toBe(false);
    await page.mouse.down();
    await page.clock.runFor(1400);
    await page.mouse.up();
    await expect(page.locator('[data-statut]')).toHaveText('Place gardée. Démo : rien n’est réservé.');
    expect((await place(page)).gardee).toBe(true);
    await expect(bouton).toHaveText('Place gardée jusqu’à 21:30');
  });

  test('au clavier, la barre d’espace tenue jusqu’au bout garde ta place ; « réduire les animations » : un appui suffit, sans fondu', async ({ page }) => {
    const bouton = await ouvrirLeGeste(page);
    await bouton.focus();
    await page.keyboard.down(' ');
    await page.clock.runFor(1400);
    await page.keyboard.up(' ');
    expect((await place(page)).gardee).toBe(true);
    const calme = await page.context().newPage();
    const autre = await ouvrirLeGeste(calme, true);
    await autre.click();
    expect(await place(calme)).toEqual({ gardee: true, cone: 1 });
  });
});

test.describe('le sous-bock du soir venu', () => {
  test('posé, face visible ; « Retourner » (details et summary) le retourne, au clavier et sans script ; son dos est dit en mots', async ({ browser }) => {
    for (const script of [true, false]) {
      const contexte = await browser.newContext({ javaScriptEnabled: script, viewport: { width: 390, height: 844 } });
      const page = await contexte.newPage();
      await page.goto('/');
      const tour = page.locator('.sousbock__tour');
      await expect(tour).not.toHaveAttribute('open', '');
      await expect(page.locator('.sousbock__dit')).toBeHidden();
      await page.locator('.sousbock__retourner').focus();
      await page.keyboard.press('Enter');
      await expect(tour).toHaveAttribute('open', '');
      await expect(page.locator('.sousbock__dit')).toHaveText('Au dos : ta soirée, gardée dans ton album.');
      expect(await page.locator('.sousbock__retourner').evaluate((s) => s.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
      await contexte.close();
    }
  });
});

test.describe('les mots et les couleurs', () => {
  test('la ville choisie est une puce blanche au texte de nuit, jamais ambre', async ({ page }) => {
    await ouvrir(page);
    const puce = await page.locator('.attente__ville input:checked + span').evaluate((s) => { const c = getComputedStyle(s); return [c.backgroundColor, c.color]; });
    expect(puce).toEqual(['rgb(255, 255, 255)', 'rgb(10, 11, 16)']);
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

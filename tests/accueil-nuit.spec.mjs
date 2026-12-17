// L’accueil de nuit (« Ici. », index.html, accueil-nuit.css, accueil-nuit.js, accueil-scene.js) : ce qui doit tenir
// chaque jour :
// - le bloc du robot (generateur/accueil.mjs) dans la page, quatre jours : un match ce soir, demain, plus tard dans la
//   semaine, aucun ; et la phrase du jour sans match, vraie ;
// - l’image fixe d’abord (ses dimensions écrites), la 3D seulement après le premier affichage et le chargement, jamais avec
//   « Réduire les animations » ni sans WebGL (l’image fixe, et aucune pause) ;
// - « Maintiens » au pointeur (tenu 0,9 s) et au clavier (un appui) ;
// - la pause : à l’écran tant que la scène bouge, jamais sur une carte, un lien, un bouton ni l’écran de démonstration, à
//   390, 360 et 1440 px, texte à 100 et 200 % ;
// - rien d’un autre site ; le premier chargement à 180 Ko au plus, ses scripts à 16 Ko au plus, aucun décalage (CLS 0) ;
// - une seule ambre pleine par vue.
// Le rendu WebGL de Chromium sans carte graphique est logiciel : la page le refuse d’elle-même ; « ?preuve » ne lève que ce
// refus, et « ?film » saute l’essai de la première seconde, pour lire la mise en page de la scène vivante.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { accueilAvecLaSemaine, blocDeLaSemaine } from '../generateur/accueil.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { racine } from './outils/environnement.mjs';

const KO = 1024;
const AMBRE = 'rgb(255, 177, 61)';
const INDEX = readFileSync(path.join(racine, 'index.html'), 'utf8');
const SEMAINE_PLEINE = JSON.parse(readFileSync(path.join(racine, 'tests', 'donnees', 'semaine-pleine.json'), 'utf8'));
const normaliser = (t) => t.replace(/\s+/g, ' ').trim();

// L’accueil que le robot écrirait à l’instant « maintenant », avec les matchs gardés de la semaine pleine (25 matchs du
// vendredi 30 octobre au jeudi 5 novembre 2026).
const accueilDu = async (maintenant, garder = () => true) => {
  const { _lisezMoi, ...liste } = SEMAINE_PLEINE;
  const site = await construireEnMemoire({ brut: { ...liste, matches: SEMAINE_PLEINE.matches.filter(garder) }, maintenant, racine });
  return accueilAvecLaSemaine(INDEX, blocDeLaSemaine({ donnees: site.donnees, textes: site.contenu.textes, maintenant }));
};
const servir = (page, html) => page.route((u) => u.pathname === '/', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
const jourUTC = (m) => m.startAt.slice(0, 10);

test.describe('le bloc du robot dans l’accueil de nuit', () => {
  test('le soir sans aucun match : la phrase dit ce que les données savent, et ne promet rien', async () => {
    const html = await accueilDu(Date.parse('2026-10-31T07:00:00Z'), () => false);
    const bloc = html.split('<!-- semaine:debut -->')[1].split('<!-- semaine:fin -->')[0];
    expect(normaliser(bloc.match(/data-soir-phrase>([^<]*)</)[1])).toBe('Aucun match annoncé pour l’instant.');
    expect(normaliser(bloc.match(/data-dit>([^<]*)</)[1])).toBe('Aucun match annoncé pour l’instant.');
    expect(bloc).not.toMatch(/arrivent|bientôt|prochains/);
  });

  // Les quatre jours : ce que le tableau dit, lu au téléphone et à l’ordinateur, sans débordement ; la ligne de la page
  // (« Aucun match annoncé ce soir. ») seulement quand le prochain coup d’envoi n’est pas aujourd’hui.
  const JOURS = [
    { nom: 'des matchs ce soir', maintenant: Date.parse('2026-10-31T17:30:00Z'), garder: (m) => jourUTC(m) !== '2026-10-31' || m.startAt === '2026-10-31T19:45:00.000Z', quand: /^Ce soir · samedi 31 octobre$/, aucun: false, match: true },
    { nom: 'le prochain demain', maintenant: Date.parse('2026-10-30T21:30:00Z'), garder: (m) => jourUTC(m) !== '2026-10-30', quand: /^Demain · samedi 31 octobre$/, aucun: true, match: true },
    { nom: 'le prochain plus tard dans la semaine', maintenant: Date.parse('2026-10-31T07:00:00Z'), garder: (m) => !['2026-10-31', '2026-11-01'].includes(jourUTC(m)), quand: /lundi 2 novembre$/i, aucun: true, match: true },
    { nom: 'aucun match', maintenant: Date.parse('2026-10-31T07:00:00Z'), garder: () => false, quand: /^La semaine$/, aucun: false, match: false },
  ];
  for (const jour of JOURS) {
    for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
      test(`${jour.nom}, à ${largeur} px : le tableau le dit, sans débordement`, async ({ page }) => {
        const html = await accueilDu(jour.maintenant, jour.garder);
        await page.setViewportSize({ width: largeur, height: hauteur });
        await page.clock.setFixedTime(jour.maintenant);
        await servir(page, html);
        await page.goto('/?fixe');
        const tableau = page.locator('[data-tableau]');
        await expect(tableau).toBeVisible();
        await expect(tableau.locator('[data-quand]')).toHaveText(jour.quand);
        await expect(tableau.locator('[data-aucun]')).toBeVisible({ visible: jour.aucun });
        await expect(tableau.locator('a.match').first()).toBeVisible({ visible: jour.match });
        if (!jour.match) await expect(tableau.locator('[data-soir-phrase]')).toHaveText('Aucun match annoncé pour l’instant.');
        // Sous un vrai match, la phrase vraie des bars, que le robot écrit entre ses repères, se voit.
        else await expect(tableau.locator('[data-soir-phrase]')).toHaveText('Aucun bar ne les annonce encore sur Baromatch : chaque match a déjà sa page.', { useInnerText: true });
        if (jour.match) await expect(tableau.locator('[data-soir-phrase]')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        const boite = await tableau.boundingBox();
        expect(boite.x).toBeGreaterThanOrEqual(0);
        expect(boite.x + boite.width).toBeLessThanOrEqual(largeur);
      });
    }
  }
});

test.describe('l’image fixe, puis la 3D', () => {
  test('l’image fixe est dans la page, ses dimensions écrites et préchargée ; la scène part après le chargement et le premier affichage', async ({ page }) => {
    const img = INDEX.match(/<picture class="scene__affiche"[\s\S]*?<img ([^>]+)>/)[1];
    expect(img).toMatch(/width="780" height="1688"/);
    expect(INDEX).toMatch(/<link rel="preload" href="\/img\/accueil\/ici-780x1688\.webp" as="image"/);
    await page.goto('/?preuve');
    await page.waitForFunction(() => ['vivante', 'fixe'].includes(document.documentElement.dataset.scene), null, { timeout: 15_000 });
    const t = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const scene = performance.getEntriesByType('resource').find((r) => r.name.endsWith('/accueil-scene.js'));
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      return { scene: scene?.startTime ?? null, charge: nav.loadEventEnd, fcp: fcp?.startTime ?? null };
    });
    expect(t.scene, 'la scène est demandée').not.toBeNull();
    expect(t.scene).toBeGreaterThanOrEqual(t.charge);
    expect(t.scene).toBeGreaterThanOrEqual(t.fcp);
  });

  test('le texte agrandi dès l’arrivée (police de 32 px) : l’image fixe, la scène jamais demandée, pas de bande', async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    const demandes = [];
    page.on('request', (r) => demandes.push(new URL(r.url()).pathname));
    await page.goto('/?preuve');
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => ({ ...document.documentElement.dataset }))).toMatchObject({ scene: 'fixe', raison: 'texte' });
    expect(demandes).not.toContain('/accueil-scene.js');
    await expect(page.locator('.bande')).toBeHidden();
  });

  for (const [nom, options, raison] of [
    ['« Réduire les animations »', { reducedMotion: 'reduce' }, 'mouvement'],
    ['sans WebGL', { init: () => { delete window.WebGLRenderingContext; } }, 'webgl'],
  ]) {
    test(`${nom} : l’image fixe, aucune pause, la scène jamais demandée`, async ({ browser }) => {
      const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: options.reducedMotion ?? 'no-preference' });
      if (options.init) await contexte.addInitScript(options.init);
      const page = await contexte.newPage();
      const demandes = [];
      page.on('request', (r) => demandes.push(new URL(r.url()).pathname));
      await page.goto('/');
      await page.waitForLoadState('networkidle');
      expect(await page.evaluate(() => ({ ...document.documentElement.dataset }))).toMatchObject({ scene: 'fixe', raison });
      const image = page.locator('.scene__affiche img');
      await expect(image).toBeVisible();
      expect(await image.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
      await expect(page.locator('[data-pause]')).toBeHidden();
      expect(await page.locator('.bande').evaluate((b) => getComputedStyle(b).display)).toBe('none');
      expect(demandes).not.toContain('/accueil-scene.js');
      // Le récit suit, image par image : la salle au dernier temps.
      await page.locator('[data-temps="envoi"] .recit').scrollIntoViewIfNeeded();
      await page.evaluate(() => document.querySelector('[data-temps="envoi"]').scrollIntoView({ block: 'center' }));
      await expect(image).toHaveAttribute('src', '/img/accueil/salle-780x1688.webp');
      await contexte.close();
    });
  }
});

// La loi Évin : la salle dessinée (le code de la scène, de la salle aux passants) et la scène dite en mots ne montrent rien
// à boire, ni l’heure d’une horloge.
test('la salle dessinée et la scène dite en mots : ni verre, ni tireuse, ni bouteille, ni horloge', () => {
  const SCENE = readFileSync(path.join(racine, 'accueil-scene.js'), 'utf8');
  const debut = SCENE.indexOf('// La salle du bar'), fin = SCENE.indexOf('// Les passants');
  expect(debut).toBeGreaterThan(0);
  expect(fin).toBeGreaterThan(debut);
  const salle = SCENE.slice(debut, fin);
  expect(salle).toMatch(/comptoir/);
  expect(salle).not.toMatch(/verre|tireuse|bouteille|pinte|bi[eè]re|chope|cocktail|\bvin\b|horloge|\d\d:\d\d/i);
  const dit = INDEX.match(/data-scene-dit>([^<]*)</)[1];
  expect(dit).not.toMatch(/verre|tireuse|bouteille|pinte|bi[eè]re|chope|cocktail|\bvin\b|horloge|boire/i);
});

test.describe('« Maintiens » pour garder ta place (un exemple)', () => {
  test('avec « Réduire les animations », un appui du doigt garde la place tout de suite', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const garde = page.locator('[data-garde]');
    await garde.scrollIntoViewIfNeeded();
    const b = await garde.boundingBox();
    expect(b.height).toBeGreaterThanOrEqual(44);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    await expect(garde).toHaveText('Place gardée');
    await expect(page.locator('[data-garde-dit]')).toHaveText('Place gardée. Exemple : rien n’est réservé.');
  });

  test('au pointeur : un appui bref ne garde rien, tenu 0,9 s la place est gardée', async ({ page }) => {
    await page.goto('/?fixe');
    const garde = page.locator('[data-garde]');
    await garde.scrollIntoViewIfNeeded();
    const b = await garde.boundingBox();
    // Une cible de 44 px au moins.
    expect(b.height).toBeGreaterThanOrEqual(44);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(200);
    await page.mouse.up();
    await expect(garde).toHaveText('Maintiens pour garder ta place');
    await page.mouse.down();
    await page.waitForTimeout(1100);
    await page.mouse.up();
    await expect(garde).toHaveText('Place gardée');
    await expect(garde).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('[data-garde-dit]')).toHaveText('Place gardée. Exemple : rien n’est réservé.');
  });

  for (const touche of ['Space', 'Enter']) {
    test(`au clavier (${touche}) : un appui suffit`, async ({ page }) => {
      await page.goto('/?fixe');
      await page.locator('[data-garde]').focus();
      await page.keyboard.press(touche);
      await expect(page.locator('[data-garde]')).toHaveText('Place gardée');
      await expect(page.locator('[data-garde-dit]')).toHaveText('Place gardée. Exemple : rien n’est réservé.');
    });
  }
});

// Sous la pause (une grille de sa boîte, la pause et ses enfants sautés), jamais le texte d’une carte, un lien, un bouton
// ni le cadre de l’appli, tant que la scène bouge ; et la pause à l’écran tout ce temps.
const sousLaPause = () => {
  const p = document.querySelector('[data-pause]');
  const bande = document.querySelector('.bande');
  // La bande, opaque une fois la page défilée, cache ce qui passe dessous : on la fait répondre à la recherche, le temps
  // de lire ce qui est devant elle (une bande transparente, en haut de la page, ne cache rien).
  const opaque = getComputedStyle(bande).backgroundColor !== 'rgba(0, 0, 0, 0)';
  bande.style.pointerEvents = 'auto';
  // Une seule pastille « Exemple » par vue.
  const pastilles = [...document.querySelectorAll('.ici__exemple, .temps__exemple, .bande__exemple')].filter((e) => {
    const r = e.getBoundingClientRect();
    return e.checkVisibility({ opacityProperty: true }) && r.width && r.bottom > 0 && r.top < innerHeight && !(opaque && r.bottom <= bande.getBoundingClientRect().bottom);
  }).length;
  const pc = document.querySelector('[data-parcours]').getBoundingClientRect();
  const bouge = document.documentElement.dataset.scene === 'vivante' && p.getAttribute('aria-pressed') !== 'true' && pc.bottom > 0 && pc.top < innerHeight;
  if (!bouge) { bande.style.pointerEvents = ''; return { bouge, faute: pastilles > 1 ? `${pastilles} pastilles « Exemple » à la vue` : '' }; }
  const b = p.getBoundingClientRect();
  if (p.hidden || getComputedStyle(p).visibility === 'hidden' || !b.width || b.top < 0 || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth) return { bouge, faute: 'la scène bouge, la pause est hors de la vue' };
  const fautes = new Set();
  for (const fx of [0.1, 0.5, 0.9]) {
    for (const fy of [0.15, 0.5, 0.85]) {
      const pile = document.elementsFromPoint(b.left + b.width * fx, b.top + b.height * fy).filter((e) => !p.contains(e));
      const i = pile.indexOf(bande);
      const vus = opaque && i >= 0 ? pile.slice(0, i) : pile.filter((e) => e !== bande);
      const dessous = vus[0];
      const k = dessous && dessous.closest('a, button, svg, .appli, .recit, .tableau, .temps__exemple, .ici__exemple, .entete__logo, .menu__lien, p, h1, h2, h3, li, form');
      if (k) fautes.add(`${k.tagName.toLowerCase()}${k.className ? `.${String(k.className).split(' ')[0]}` : ''}`);
    }
  }
  bande.style.pointerEvents = '';
  // La pause répond au doigt : c’est elle, et pas l’en-tête, qui reçoit le geste.
  if (!p.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2))) fautes.add('la pause ne reçoit pas le geste');
  if (pastilles > 1) fautes.add(`${pastilles} pastilles « Exemple » à la vue`);
  // Et au moins une, tant que la scène bouge sous un temps du récit (celui qui tient le milieu de l’écran).
  const auMilieu = [...document.querySelectorAll('.temps--recit')].find((t) => { const r = t.getBoundingClientRect(); return r.top <= innerHeight / 2 && r.bottom > innerHeight / 2; });
  if (auMilieu && pastilles === 0) fautes.add(`aucune pastille « Exemple » sur la scène (${auMilieu.dataset.temps})`);
  return { bouge, faute: fautes.size ? [...fautes].join(', ') : '' };
};
test.describe('la pause, à une seule place', () => {
  for (const [largeur, hauteur] of [[390, 844], [360, 740], [1440, 900]]) {
    test(`à ${largeur} × ${hauteur}, texte à 100 et 200 % : à l’écran tant que la scène bouge, jamais sur une carte ni sur « Maintiens »`, async ({ page }) => {
      test.slow();
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto('/?film&preuve');
      await page.waitForFunction(() => document.documentElement.dataset.scene === 'vivante', null, { timeout: 20_000 });
      const fautes = [];
      let enMouvement = 0;
      for (const taille of ['', '200%']) {
        await page.evaluate((t) => { document.documentElement.style.fontSize = t; scrollTo(0, 0); }, taille);
        await page.waitForTimeout(300);
        const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        for (let y = 0; ; y = Math.min(total, y + (y < 400 ? 8 : Math.floor(hauteur / 4)))) {
          await page.evaluate((yy) => scrollTo(0, yy), y);
          await page.waitForTimeout(40);
          const r = await page.evaluate(sousLaPause);
          if (r.bouge) enMouvement += 1;
          if (r.faute) fautes.push(`${taille || '100%'}, ${y} px : ${r.faute}`);
          if (y >= total) break;
        }
      }
      expect(fautes).toEqual([]);
      expect(enMouvement).toBeGreaterThan(0);
      // Le mot « Pause » grandit avec le texte : à 200 %, deux fois sa taille à 100 %.
      const taille = (t) => page.evaluate((tt) => { document.documentElement.style.fontSize = tt; return parseFloat(getComputedStyle(document.querySelector('[data-pause]')).fontSize); }, t);
      expect(await taille('200%')).toBeCloseTo(2 * (await taille('')), 1);
      // Contre-épreuve : la pause posée sur « Maintiens », la recherche l’y trouve.
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '';
        document.querySelector('[data-garde]').scrollIntoView({ block: 'center' });
      });
      await page.waitForTimeout(300);
      await page.evaluate(() => { const r = document.querySelector('[data-garde]').getBoundingClientRect(); Object.assign(document.querySelector('[data-pause]').style, { position: 'fixed', left: `${r.left + 8}px`, top: `${r.top + 4}px` }); });
      expect((await page.evaluate(sousLaPause)).faute).toMatch(/button/);
    });
  }
});

test.describe('le poids, les hôtes, la stabilité', () => {
  // Le premier écran réserve d’emblée (accueil-nuit.css, 109 px) la hauteur de l’en-tête du téléphone : le script qui la
  // mesure ne déplace rien quand la police arrive (Lighthouse au téléphone voyait le titre glisser de 11 px, CLS 0,004).
  for (const largeur of [360, 390, 412]) {
    test(`à ${largeur} px : la place de l’en-tête, réservée d’emblée, est sa vraie hauteur`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 823 });
      await page.goto('/?fixe');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      // La place que la feuille réserve seule (sans la mesure du script), et la vraie hauteur de l’en-tête.
      const lu = await page.evaluate(() => {
        document.documentElement.style.removeProperty('--tete');
        return { tete: document.querySelector('body > .entete').offsetHeight, haut: getComputedStyle(document.querySelector('.ici')).paddingTop };
      });
      // La place réservée : max(10px, env(safe-area-inset-top)) + 109 px + 2 px, la même avec ou sans le script.
      expect(lu).toEqual({ tete: 109, haut: '121px' });
    });
  }

  test('au téléphone : rien d’un autre site, le premier chargement à 180 Ko au plus (texte en gzip), ses scripts à 16 Ko au plus, CLS 0', async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await contexte.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    const page = await contexte.newPage();
    const origine = new URL(baseURL).origin;
    const ailleurs = [];
    const reponses = [];
    let charge = false;
    page.once('load', () => { charge = true; });
    page.on('request', (r) => { if (new URL(r.url()).origin !== origine) ailleurs.push(r.url()); });
    page.on('response', (r) => {
      const avant = !charge;
      reponses.push(r.body().then((corps) => {
        const type = r.headers()['content-type'] ?? '';
        return { adresse: r.url(), avant, type, brut: corps.length, transfert: /text|javascript|json|svg|css|html/.test(type) ? gzipSync(corps).length : corps.length };
      }, () => null));
    });
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const lues = (await Promise.all(reponses)).filter(Boolean);
    const avant = lues.filter((r) => r.avant);
    const total = avant.reduce((s, r) => s + r.transfert, 0);
    const scripts = avant.filter((r) => /javascript/.test(r.type)).reduce((s, r) => s + r.brut, 0);
    expect(ailleurs).toEqual([]);
    expect(total / KO, `transférés : ${avant.map((r) => `${new URL(r.adresse).pathname} ${(r.transfert / KO).toFixed(1)}`).join(', ')}`).toBeLessThanOrEqual(180);
    expect(scripts / KO).toBeLessThanOrEqual(16);
    expect(avant.map((r) => new URL(r.adresse).pathname)).not.toContain('/accueil-scene.js');
    expect(avant.map((r) => new URL(r.adresse).pathname)).not.toContain('/main.js');
    expect(await page.evaluate(() => window.__cls)).toBe(0);
    // La politique de sécurité : les fichiers du site, et Formspree pour la liste d’attente, rien d’autre.
    const csp = INDEX.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    expect(csp.match(/https?:\/\/[^\s;]+/g)).toEqual(['https://formspree.io', 'https://formspree.io']);
    expect(csp).toMatch(/script-src 'self';/);
    expect(csp).toMatch(/style-src 'self';/);
    await contexte.close();
  });

  test('la scène et ses scripts : ni eval, ni WebAssembly, ni adresse d’un autre site', () => {
    for (const fichier of ['accueil-nuit.js', 'accueil-scene.js']) {
      const code = readFileSync(path.join(racine, fichier), 'utf8');
      expect(code, fichier).not.toMatch(/\beval\s*\(|new Function|WebAssembly|https?:\/\/|hardwareConcurrency/);
    }
  });

  test('une seule ambre pleine par demi-écran, du haut au bas de la page (téléphone et ordinateur)', async ({ page }) => {
    for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto('/?fixe');
      const vues = await page.evaluate(async (ambre) => {
        const sorties = [];
        const H = innerHeight;
        const total = document.documentElement.scrollHeight;
        for (let y = 0; y < total; y += H * 0.5) {
          scrollTo(0, y);
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          sorties.push([...document.querySelectorAll('body *')].filter((el) => {
            const r = el.getBoundingClientRect();
            if (r.bottom <= 0 || r.top >= H || r.width === 0) return false;
            const s = getComputedStyle(el);
            return s.backgroundColor === ambre && s.visibility !== 'hidden' && s.opacity !== '0';
          }).length);
        }
        return sorties;
      }, AMBRE);
      expect(Math.max(...vues), `à ${largeur} px, par demi-écran : ${vues.join(' ')}`).toBeLessThanOrEqual(1);
    }
  });
});

test.describe('l’inscription, les étiquettes « Exemple », le texte agrandi, le pied et la fin du parcours', () => {
  // 1. « Me prévenir » (le premier écran) mène au formulaire de la liste d’attente de la page, dans le dernier temps ;
  // le même formulaire qu’hier : la même adresse Formspree, les mêmes champs, la même ligne de confidentialité.
  test('« Me prévenir » mène au formulaire de la page, qui part à l’adresse d’hier avec les mêmes champs, rien de plus', async ({ page }) => {
    await page.goto('/?fixe');
    const cibles = await page.$$eval('a', (a) => a.filter((l) => l.textContent.trim() === 'Me prévenir').map((l) => l.getAttribute('href')));
    expect(cibles).toEqual(['#attente']);
    const formulaire = page.locator('#attente');
    expect(await formulaire.evaluate((f) => f.tagName)).toBe('FORM');
    await expect(formulaire).toHaveAttribute('action', 'https://formspree.io/f/mqpeedoj');
    await expect(formulaire).toHaveAttribute('method', 'POST');
    expect(await formulaire.evaluate((f) => [...new Set([...f.elements].filter((e) => e.name).map((e) => e.name))])).toEqual(['ville', 'email', '_gotcha', '_subject']);
    await expect(formulaire.locator('.attente__etiquette')).toHaveText('Préviens-moi quand l’appli arrive dans ta ville');
    await expect(formulaire.locator('a[href="/confidentialite.html#liste-attente"]')).toHaveCount(1);
    expect(await formulaire.evaluate((f) => f.closest('[data-temps]').dataset.temps)).toBe('envoi');
    await expect(formulaire.locator('button[type="submit"]')).toHaveText('Me prévenir');
    // Le geste : le bouton du premier écran amène le formulaire à l’écran.
    await page.getByRole('link', { name: 'Me prévenir' }).click();
    await expect(formulaire.locator('#attente-mail')).toBeInViewport();
  });

  test('une inscription, l’envoi intercepté : il part à l’adresse d’hier, et la page dit merci', async ({ page }) => {
    const envois = [];
    await page.route('https://formspree.io/**', (route) => { envois.push({ url: route.request().url(), corps: route.request().postData() }); route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
    await page.goto('/?fixe');
    await page.getByRole('link', { name: 'Me prévenir' }).click();
    await page.locator('#attente-mail').fill('fan.invente@example.com');
    await page.locator('#attente button[type="submit"]').click();
    await expect(page.locator('#attente-retour')).toContainText('fan.invente@example.com');
    expect(envois.map((e) => e.url)).toEqual(['https://formspree.io/f/mqpeedoj']);
  });

  // 2. « deux clubs inventés » quitte le premier écran : il est au deuxième temps, où Alvène et Orvèle paraissent.
  for (const [largeur, hauteur] of [[390, 844], [360, 740], [1440, 900]]) {
    test(`à ${largeur} px, à 100 et 200 % : le premier écran dit « Exemple · scène imaginée », sans « inventés »`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto('/?fixe');
      for (const taille of ['', '200%']) {
        await page.evaluate((t) => { document.documentElement.style.fontSize = t; scrollTo(0, 0); }, taille);
        await page.waitForTimeout(200);
        const vus = await page.evaluate(() => {
          const textes = [];
          const marche = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let n = marche.nextNode(); n; n = marche.nextNode()) {
            const e = n.parentElement;
            if (!e || e.closest('.visuellement-cache, .ici__dit, [aria-hidden="true"]') || !e.checkVisibility()) continue;
            const r = e.getBoundingClientRect();
            if (r.bottom > 0 && r.top < innerHeight && n.textContent.trim()) textes.push(n.textContent.trim());
          }
          return textes.join(' ');
        });
        expect(vus, taille || '100%').toContain('Exemple · scène imaginée');
        expect(vus, taille || '100%').not.toContain('inventés');
      }
      expect(await page.locator('[data-temps="ville"] .temps__exemple').textContent()).toBe('Exemple · scène imaginée, deux clubs inventés');
    });
  }

  // 5 et 7. À 360 px et 200 % : « Proposer mon bar » au premier écran ; les phrases ne se coupent pas en leur milieu.
  test('à 360 px et 200 % : « Proposer mon bar » au premier écran ; « 21:00. Tu y es. » et le slogan du pied se coupent aux points', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/?fixe');
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.waitForTimeout(200);
    const proposer = await page.locator('.ici__action .trait').boundingBox();
    expect(proposer.y + proposer.height).toBeLessThanOrEqual(740);
    for (const [selecteur, phrases] of [['#t-envoi', ['21:00.', 'Tu y es.']], ['.pied__slogan', ['Ton match.', 'Ton bar.', 'Ce soir.']]]) {
      const lignes = await page.locator(selecteur).evaluate((el, ph) => {
        const texte = el.firstChild && el.childNodes.length === 1 ? el.firstChild : null;
        const noeuds = [];
        const marche = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = marche.nextNode(); n; n = marche.nextNode()) noeuds.push(n);
        return ph.map((phrase) => {
          for (const n of noeuds) {
            const i = n.textContent.replace(/\u00a0/g, ' ').indexOf(phrase);
            if (i < 0) continue;
            const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + phrase.length);
            return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size;
          }
          return texte ? -1 : -2;
        });
      }, phrases);
      expect(lignes, selecteur).toEqual(phrases.map(() => 1));
    }
  });

  // 9. Le pied, et l’état sous l’action du premier écran : aucune ligne ne finit par « · », au téléphone, à 100 et 200 %.
  for (const largeur of [390, 360]) {
    test(`le pied à ${largeur} px, 100 et 200 % : aucun « · » en bout de ligne`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto('/?fixe');
      for (const taille of ['', '200%']) {
        await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, taille);
        const pendants = await page.evaluate(() => {
          const fautes = [];
          for (const pied of document.querySelectorAll('.pied, .ici__pied')) {
          const marche = document.createTreeWalker(pied, NodeFilter.SHOW_TEXT);
          for (let n = marche.nextNode(); n; n = marche.nextNode()) {
            for (const m of n.textContent.matchAll(/·\s*(\S)/g)) {
              const a = document.createRange(); a.setStart(n, m.index); a.setEnd(n, m.index + 1);
              const j = m.index + m[0].length - 1;
              const b = document.createRange(); b.setStart(n, j); b.setEnd(n, j + 1);
              const [ra, rb] = [a.getClientRects()[0], b.getClientRects()[0]];
              if (ra && rb && rb.top > ra.bottom - 2) fautes.push(n.textContent.trim());
            }
          }
          }
          return fautes;
        });
        expect(pendants, taille || '100%').toEqual([]);
      }
    });
  }

  // 12. À l’ordinateur, le parcours finit dans la salle : l’écran du match entier, et ni bande grise en bas ni bande noire
  // en haut (la bande de la pause, tout à fait opaque au-dessus de la toile, faisait peindre au compositeur une bande
  // de sa hauteur sur la salle).
  test('à 1440 px, la fin du parcours : la salle entière, sans bande grise ni noire sur la toile', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?film&preuve');
    await page.waitForFunction(() => document.documentElement.dataset.scene === 'vivante', null, { timeout: 20_000 });
    await page.evaluate(() => {
      scrollTo(0, document.querySelector('[data-temps="envoi"]').getBoundingClientRect().top + scrollY);
      for (let i = 0; i < 150; i++) window.__filmer(1 / 30);
    });
    expect(await page.evaluate(() => { const r = document.querySelector('[data-parcours]').getBoundingClientRect(); return -r.top / (r.height - innerHeight); })).toBeCloseTo(1, 2);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.bande')).backgroundColor)).toBe('rgba(10, 11, 16, 0.97)');
    const image = await page.screenshot();
    const bandes = await page.evaluate(async (octets) => {
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(octets)], { type: 'image/png' }));
      const toile = new OffscreenCanvas(bitmap.width, bitmap.height);
      const x = toile.getContext('2d');
      x.drawImage(bitmap, 0, 0);
      const zone = (y0, y1) => {
        const d = x.getImageData(900, y0, 500, y1 - y0).data;
        let teinte = 0, clarte = 0;
        for (let i = 0; i < d.length; i += 4) { teinte += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); clarte += (d[i] + d[i + 1] + d[i + 2]) / 3; }
        const n = d.length / 4;
        return { teinte: teinte / n, clarte: clarte / n };
      };
      return { bas: zone(830, 895), haut: zone(84, 130) };
    }, [...image]);
    // En bas, le plancher : un bois, pas un gris ; en haut, le plafond et ses lampes : pas le noir de la toile vide.
    expect(bandes.bas.teinte, JSON.stringify(bandes)).toBeGreaterThan(25);
    expect(bandes.haut.clarte, JSON.stringify(bandes)).toBeGreaterThan(12);
  });

  // 10. L’écran de démonstration : la puce choisie « 10 min » est blanche au texte de nuit, comme l’appli la dessine.
  test('l’écran de démonstration : sa puce choisie est blanche, l’ambre reste à la place gardée', async ({ page }) => {
    expect(INDEX).toContain('data-src="/img/accueil/ta-soiree-600.webp"');
    await page.goto('/?fixe');
    const couleur = await page.evaluate(async () => {
      const img = new Image(); img.src = '/img/accueil/ta-soiree-600.webp'; await img.decode();
      const c = document.createElement('canvas'); c.width = 600; c.height = 1298;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      return [...x.getImageData(95, 600, 1, 1).data].slice(0, 3);
    });
    for (const v of couleur) expect(v).toBeGreaterThan(225);
  });

  // 11. Le premier affichage est de nuit : les feuilles bloquent l’affichage, la page dit sa nuit au navigateur.
  test('le premier affichage est de nuit : color-scheme sombre, les feuilles dans la tête, la racine de nuit', async ({ page }) => {
    expect(INDEX).toContain('<meta name="color-scheme" content="dark">');
    expect(INDEX.split('</head>')[0]).toMatch(/<link rel="stylesheet" href="\/styles\.css">\n<link rel="stylesheet" href="\/accueil-nuit\.css">/);
    await page.goto('/?fixe');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(10, 11, 16)');
  });
});


// La liste d’attente au téléphone, touchée sans focus (comme sur un iPhone), avec /main.js lent à venir : une adresse vide
// puis incomplète, depuis « Me prévenir » du premier écran ou depuis le formulaire de l’étape 4. Le message se voit sous la
// bande du haut et au-dessus du bandeau du bas, tout de suite, puis encore quand la page a bougé et que le champ se
// quitte (le clavier se ferme) ; role="status" le fait lire.
const messageALEcran = () => {
  const r = document.getElementById('attente-retour').getBoundingClientRect();
  const bande = document.querySelector('.bande');
  const haut = bande && getComputedStyle(bande).display !== 'none' ? bande.getBoundingClientRect().bottom : 0;
  const liste = document.querySelector('.menu__liste');
  const bas = liste && getComputedStyle(liste).position === 'fixed' ? liste.getBoundingClientRect().top - 3 : innerHeight;
  return r.height > 0 && r.top >= haut && r.bottom <= bas;
};
// Au téléphone, sans 3D, « Ta place » grandit : quand la scène renonce pendant qu’on lit le message, plus bas, rien ne
// bouge à l’écran.
test('390 px : la scène 3D renonce pendant que le message de la liste d’attente s’affiche, le message ne bouge pas', async ({ page }) => {
  let tenue;
  const demandee = new Promise((ok) => { page.route('**/accueil-scene.js', (r) => { tenue = r; ok(); }); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await demandee;
  await page.evaluate(() => scrollTo(0, document.querySelector('[data-temps="envoi"]').getBoundingClientRect().top + scrollY));
  await page.locator('#attente-mail').fill('fan.inventee@exemple');
  await page.evaluate(() => document.querySelector('.attente__bouton').scrollIntoView({ block: 'end' }));
  await page.locator('.attente__bouton').click();
  await expect(page.locator('#attente-retour')).toHaveText(/Il manque la fin/);
  await expect.poll(() => page.evaluate(messageALEcran)).toBe(true);
  const avant = await page.locator('#attente-retour').evaluate((e) => e.getBoundingClientRect().top);
  await tenue.abort();
  await expect(page.locator('html')).toHaveAttribute('data-scene', 'fixe');
  const apres = await page.locator('#attente-retour').evaluate((e) => e.getBoundingClientRect().top);
  expect(Math.abs(apres - avant), `le message est passé de ${Math.round(avant)} à ${Math.round(apres)} px`).toBeLessThan(2);
  expect(await page.evaluate(messageALEcran)).toBe(true);
});

test.describe('la liste d’attente au téléphone : son message à l’écran, depuis les deux entrées', () => {
  for (const [largeur, hauteur] of [[390, 844], [360, 640]]) {
    for (const texte of ['', '200%']) {
      for (const entree of ['le premier écran', 'l’étape 4']) {
        test(`${largeur} px, texte à ${texte || '100%'}, depuis ${entree} : vide puis incomplète, le message se voit, puis encore le champ quitté`, async ({ page }) => {
          await page.route('**/main.js', async (r) => { await new Promise((ok) => setTimeout(ok, 1200)); await r.continue(); });
          await page.route('https://formspree.io/**', (r) => r.abort());
          await page.setViewportSize({ width: largeur, height: hauteur });
          await page.goto('/?fixe');
          await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, texte);
          if (entree === 'le premier écran') await page.locator('.ici__action .bouton').click();
          else await page.evaluate(() => scrollTo(0, document.querySelector('[data-temps="envoi"]').getBoundingClientRect().top + scrollY));
          await expect(page.locator('#attente-retour')).toHaveAttribute('role', 'status');
          for (const [adresse, message] of [['', /Vérifie ton adresse/], ['fan.inventee@exemple', /Il manque la fin/]]) {
            await page.locator('#attente-mail').fill(adresse);
            await page.evaluate(() => document.activeElement?.blur());
            await page.evaluate(() => document.querySelector('.attente__bouton').scrollIntoView({ block: 'end' }));
            await page.locator('.attente__bouton').click();
            await page.evaluate(() => document.activeElement?.blur());
            await expect(page.locator('#attente-retour')).toHaveText(message);
            await expect.poll(() => page.evaluate(messageALEcran)).toBe(true);
            // La page bouge (un défilement, une image qui arrive), puis le champ se quitte : le message revient à l’écran.
            await page.locator('#attente-mail').focus();
            await page.evaluate(() => scrollBy(0, -700));
            await page.evaluate(() => document.activeElement?.blur());
            await expect.poll(() => page.evaluate(messageALEcran)).toBe(true);
          }
        });
      }
    }
  }
});

// « Exemple · scène imaginée » ne cache jamais le texte des cartes : ni le titre de l’étape 4 après chaque « Me
// prévenir », ni une ligne de carte pendant le défilement ; avec l’image fixe (« / », la 3D dessinée sans carte
// graphique) comme avec la scène vivante (« /?film&preuve »).
const seCroisent = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
const croisementsDesEtiquettes = () => {
  const croise = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const trouves = [];
  for (const etiquette of document.querySelectorAll('.temps__exemple')) {
    const boite = etiquette.getBoundingClientRect();
    const carte = etiquette.parentElement.querySelector('.recit');
    if (!carte || !etiquette.checkVisibility({ opacityProperty: true }) || boite.bottom < 0 || boite.top > innerHeight) continue;
    const textes = document.createTreeWalker(carte, NodeFilter.SHOW_TEXT);
    for (let n = textes.nextNode(); n; n = textes.nextNode()) {
      if (!n.textContent.trim()) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const ligne of r.getClientRects()) if (croise(boite, ligne)) trouves.push(`${etiquette.parentElement.dataset.temps} : « ${n.textContent.trim().slice(0, 30)} »`);
    }
  }
  return trouves;
};
const MODES = [['image fixe', '/', 'fixe'], ['scène vivante', '/?film&preuve', 'vivante']];
const ouvrirDansLeMode = async (page, adresse, scene) => {
  await page.goto(adresse);
  await page.waitForFunction((s) => document.documentElement.dataset.scene === s, scene, { timeout: 20_000 });
  expect(await page.evaluate(() => document.documentElement.dataset.scene)).toBe(scene);
};
const deuxImages = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
test.describe('l’étiquette « Exemple » ne cache pas le texte des cartes', () => {
  for (const [mode, adresse, scene] of MODES) {
    for (const [largeur, hauteur] of [[390, 844], [360, 740]]) {
      for (const texte of ['', '200%']) {
        for (const entree of ['.ici__action a[href="#attente"]', '.entete__attente', '.pied__action']) {
          test(`${mode}, ${largeur}×${hauteur}, texte à ${texte || '100%'}, « Me prévenir » par ${entree} : le titre de l’étape 4 reste libre`, async ({ page }) => {
            await page.setViewportSize({ width: largeur, height: hauteur });
            await ouvrirDansLeMode(page, adresse, scene);
            await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, texte);
            await page.locator(entree).first().click();
            await expect.poll(() => page.evaluate(() => location.hash)).toBe('#attente');
            await deuxImages(page);
            await page.waitForTimeout(350);
            const [etiquette, titre] = await page.evaluate(() => [document.querySelector('[data-temps="envoi"] .temps__exemple'), document.getElementById('t-envoi')]
              .map((e) => e.getBoundingClientRect().toJSON()));
            expect(seCroisent(etiquette, titre), `étiquette ${Math.round(etiquette.top)}–${Math.round(etiquette.bottom)}, titre ${Math.round(titre.top)}–${Math.round(titre.bottom)}`).toBe(false);
          });
        }
      }
    }
    // Avec la scène vivante, au téléphone à 200 %, la carte du formulaire dépasse l’écran : la règle « une étiquette
    // à l’écran tant que la scène bouge » (la pause, plus haut) passe alors avant ; le défilement s’y lit à 100 %.
    const tailles = scene === 'fixe' ? [[390, 844, ''], [390, 844, '200%'], [360, 740, '200%'], [1440, 900, '']] : [[390, 844, ''], [1440, 900, '']];
    for (const [largeur, hauteur, texte] of tailles) {
      test(`${mode}, ${largeur}×${hauteur}, texte à ${texte || '100%'}, à chaque pas du défilement : aucune ligne de carte sous l’étiquette`, async ({ page }) => {
        test.slow();
        await page.setViewportSize({ width: largeur, height: hauteur });
        await ouvrirDansLeMode(page, adresse, scene);
        await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, texte);
        const fin = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        const trouves = [];
        for (let y = 0; y <= fin; y += Math.round(hauteur / 4)) {
          await page.evaluate((y) => scrollTo(0, y), y);
          await deuxImages(page);
          await page.waitForTimeout(350);
          for (const t of await page.evaluate(croisementsDesEtiquettes)) trouves.push(`${y} px — ${t}`);
        }
        expect(trouves).toEqual([]);
      });
    }
  }
});

test.describe('« Ce soir » : tous les matchs du soir sur un ordinateur, le premier seul au téléphone', () => {
  for (const [largeur, hauteur, tous] of [[1440, 900, true], [1024, 1200, true], [390, 900, false]]) {
    test(`${largeur} × ${hauteur} : ${tous ? 'chaque' : 'seul le premier'} match du soir se voit`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto('/?fixe');
      // Un soir à trois matchs : le premier rang du bloc recopié, ou, un soir sans match, un rang d’exemple.
      const n = await page.evaluate(() => {
        let liste = document.querySelector('.soir');
        if (!liste) {
          liste = Object.assign(document.createElement('ul'), { className: 'soir rangees' });
          document.querySelector('.tableau').append(liste);
        }
        const rang = liste.firstElementChild ?? Object.assign(document.createElement('li'), { textContent: '21:00 Alvène – Orvèle (exemple)' });
        if (!rang.parentElement) liste.append(rang);
        while (liste.children.length < 3) liste.append(rang.cloneNode(true));
        document.querySelector('.tableau')?.classList.remove('tableau--passe');
        return liste.children.length;
      });
      expect(n).toBe(3);
      const vus = await page.locator('.soir > li').evaluateAll((l) => l.map((e) => e.checkVisibility()));
      expect(vus).toEqual(tous ? [true, true, true] : [true, false, false]);
    });
  }
});

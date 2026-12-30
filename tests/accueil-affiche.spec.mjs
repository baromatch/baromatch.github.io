// Le premier écran de l’accueil est l’affiche de l’image de partage (22 décembre 2026) : un comptoir de bois sous une lampe,
// « Ici. » peint aussi grand que l’écran le permet, et le sous-bock de carton posé dessus, qui est le point du « i ».
// Ce qui doit tenir : la géométrie de l’affiche à toutes les tailles (un ruban de bois entre le sous-bock et la hampe : on lit
// « Ici. », jamais « Icl. ») ; l’encre du soir, celle du bloc du robot (heure, nom, jour, disques, une encre par club) et le temps
// qui reste ; le sous-bock mène à la page du match sans ajouter d’arrêt au clavier ; la marque seule sans script, sans match ou le
// match fini ; un carton dessiné si la photo ne vient pas ; rien ne bouge quand la police arrive ; la lampe qui suit la souris, puis
// s’arrête. Et chaque mot posé sur le bois se lit, mesuré au pixel peint, à onze tailles (la vérification qu’avait
// tests/accueil-rue.spec.mjs, partie le même soir avec sa rue), sous les couleurs de n’importe quel club ; deux photos légères.
import { test, expect } from '@playwright/test';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { CAS, servirLAccueil } from './outils/accueils-fixes.mjs';
import { mesurerLEncre } from './outils/encre-du-carton.mjs';
import { agrandir } from './outils/mesures-du-jour.mjs';
import { racine } from './outils/environnement.mjs';
import { mesurerAuPixel } from './outils/pixels-peints.mjs';

const [TROIS, UN] = CAS;
const MARQUE = JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8'));
// La phrase de la marque sur son sous-bock : trois lignes en grand, la dernière le long du bord (marque.json, « sousBock »).
const PHRASE_DU_CARTON = '.galet--marque :is(.sb__mot, .sb__place)';
const opacites = (p) => p.locator(PHRASE_DU_CARTON).evaluateAll((l) => l.map((t) => getComputedStyle(t).opacity));
const ouvrir = async (page, cas, { largeur = 390, hauteur = 844, reduit = true, instant } = {}) => {
  if (reduit) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: largeur, height: hauteur });
  await servirLAccueil(page, await cas.html());
  await page.clock.setFixedTime(new Date(instant ?? cas.maintenant));
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
};
// Le rond de carton du dessus, dans la page (la photo : 8,3 % à gauche, 2,3 % en haut, 83,4 % de large).
const rond = (page) => page.evaluate(() => {
  const g = [...document.querySelectorAll('.pile .galet')].filter((e) => e.checkVisibility()).at(-1);
  const r = g.getBoundingClientRect(); const d = r.width * 0.834;
  return { gauche: r.left + r.width * 0.083, haut: r.top + r.height * 0.023, d, bas: r.top + r.height * 0.023 + d, milieu: r.left + r.width / 2 };
});

test.describe('l’affiche', () => {
  for (const [largeur, hauteur, part] of [[320, 568, 0.45], [360, 740, 0.6], [390, 844, 0.7], [390, 664, 0.55], [768, 1024, 0.55], [1024, 768, 0.4], [1440, 900, 0.35], [1920, 1080, 0.3]]) {
    test(`${largeur} × ${hauteur} : « Ici. » tient ${Math.round(part * 100)} % de la largeur au moins ; le sous-bock est le point du « i », un ruban de bois le sépare de la hampe`, async ({ page }) => {
      await ouvrir(page, TROIS, { largeur, hauteur });
      const mot = await page.locator('.ici__reponse').evaluate((e) => {
        const f = parseFloat(getComputedStyle(e).fontSize); const r = e.getBoundingClientRect();
        // Le dessin de la police (800, 96 points), en part du corps : la tige du « i » de 0,758 à 0,92, son sommet à 0,528
        // au-dessus de la ligne, qui est le bas du bloc ; le mot, de 0,04 à 1,172.
        return { f, tige: [r.left + 0.758 * f, r.left + 0.92 * f], sommet: r.bottom - 0.528 * f, bord: r.left + 1.172 * f, large: 1.132 * f, coupe: getComputedStyle(e).clipPath, texte: e.textContent };
      });
      const carton = await rond(page);
      expect(mot.large / largeur).toBeGreaterThanOrEqual(part);
      expect(mot.bord, 'le mot entier dans l’écran').toBeLessThanOrEqual(largeur);
      expect(mot.texte, 'le mot reste entier pour qui l’entend').toBe('Ici.');
      // Le point de la police s’efface (coupé), le sous-bock le remplace : au milieu de la hampe, au-dessus d’elle, avec du bois
      // entre les deux, assez pour se voir (plus que l’épaisseur du carton), pas assez pour les séparer.
      expect(mot.coupe).toMatch(/^polygon\(/);
      expect(Math.abs(carton.milieu - (mot.tige[0] + mot.tige[1]) / 2)).toBeLessThanOrEqual(0.02 * mot.f);
      expect((mot.sommet - carton.bas) / mot.f, 'le ruban de bois').toBeGreaterThanOrEqual(0.06);
      expect((mot.sommet - carton.bas) / mot.f).toBeLessThanOrEqual(0.12);
      // Celui de la marque, dessous, presque entier caché : un croissant.
      const dessous = await page.evaluate(() => { const [a, b] = ['.galet--marque', '.galet--soir'].map((s) => document.querySelector(s).getBoundingClientRect()); return Math.hypot(a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2) / (b.width * 0.834); });
      expect(dessous).toBeGreaterThan(0.02);
      expect(dessous).toBeLessThanOrEqual(0.09);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test('entre le sous-bock et la hampe, du bois : ni la crème des lettres, ni le reste du point de la police', async ({ page }) => {
    await ouvrir(page, TROIS);
    const { bas, milieu } = await rond(page);
    const sommet = await page.locator('.ici__reponse').evaluate((e) => e.getBoundingClientRect().bottom - 0.528 * parseFloat(getComputedStyle(e).fontSize));
    const image = await page.screenshot({ clip: { x: milieu - 30, y: sommet - (sommet - bas) * 0.35, width: 60, height: 4 } });
    const clair = await page.evaluate(async (octets) => {
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(octets)], { type: 'image/png' }));
      const x = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d'); x.drawImage(bitmap, 0, 0);
      return Math.max(...x.getImageData(0, 0, bitmap.width, bitmap.height).data.filter((_, i) => i % 4 !== 3));
    }, [...image]);
    expect(clair).toBeLessThan(130);
  });

  test('deux photos légères : la table 26 Ko au plus, le carton 10 Ko', () => {
    expect(statSync(path.join(racine, 'img', 'carton', 'table.avif')).size).toBeLessThanOrEqual(26 * 1024);
    expect(statSync(path.join(racine, 'img', 'carton', 'carton.avif')).size).toBeLessThanOrEqual(10 * 1024);
  });

  test('la table et le carton sont deux photos du site, demandées dès la tête de la page ; si elles ne viennent pas, un rond de papier dessiné tient la place', async ({ page }) => {
    const vues = [];
    page.on('request', (r) => { if (/\/img\/carton\//.test(r.url())) vues.push(new URL(r.url()).pathname); });
    await page.route(/\/img\/carton\//, (r) => r.fulfill({ status: 404, body: '' }));
    await ouvrir(page, TROIS);
    await page.waitForTimeout(300);
    // (Les deux autres : encre.webp, l’encre qui n’a pas pris partout, sur les affiches de la semaine ; grain.svg, 0,4 Ko, le papier.)
    expect([...new Set(vues)].sort()).toEqual(['/img/carton/carton.avif', '/img/carton/encre.webp', '/img/carton/grain.svg', '/img/carton/table.avif']);
    const { gauche, haut, d } = await rond(page);
    // Un point du carton sans encre : à gauche de l’heure. Du papier clair, jamais la nuit de la page.
    const image = await page.screenshot({ clip: { x: gauche + d * 0.14, y: haut + d * 0.6, width: 4, height: 4 } });
    const [r, g, b] = await page.evaluate(async (octets) => {
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(octets)], { type: 'image/png' }));
      const x = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d'); x.drawImage(bitmap, 0, 0);
      return [...x.getImageData(1, 1, 1, 1).data];
    }, [...image]);
    expect(Math.min(r, g, b), `rgb(${r}, ${g}, ${b})`).toBeGreaterThan(150);
  });

  for (const largeur of [320, 360, 375, 390, 412, 430, 1440]) {
    test(`${largeur} px : rien ne bouge quand la police du site remplace celle de secours`, async ({ page }) => {
      const hauteurs = () => page.evaluate(() => ['.ici__titre', '.ici__phrase', '.ici__action', '.ici__etat', '.ligne'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().height)));
      let laisser; const tenue = new Promise((ok) => { laisser = ok; });
      await page.route(/\.woff2$/, async (r) => { await tenue; await r.continue(); });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: largeur, height: 844 });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.styleSheets.length >= 2 && getComputedStyle(document.querySelector('.ici__titre')).display === 'grid');
      const avant = await hauteurs();
      laisser();
      await page.evaluate(() => document.fonts.load('700 17px "Bricolage Grotesque"').then(() => document.fonts.ready));
      expect(await hauteurs()).toEqual(avant);
    });
  }
});

test.describe('le sous-bock du soir', () => {
  const lu = (page) => page.locator('[data-sb-soir]').evaluate((s) => ({
    heure: s.querySelector('[data-h]').textContent, noms: [...s.querySelectorAll('[data-n]')].map((n) => n.textContent).filter(Boolean),
    jour: s.querySelector('[data-jour]').textContent, reste: s.querySelector('[data-reste]').textContent.replace(/\s+/g, ' '), disques: [...s.querySelectorAll('[data-d]')].map((d) => d.getAttribute('href')),
    tour: [...s.querySelectorAll('[data-t]')].map((t) => t.getAttribute('stroke')), lien: s.getAttribute('href') && new URL(s.href).pathname,
    cache: s.closest('[aria-hidden="true"]') !== null, arret: s.tabIndex,
  }));

  test('il porte ce que le robot a écrit : l’heure, le nom, le jour, les deux disques, une encre pleine par club à son tour ; à son bord, le temps qui reste ; il mène à la page du match', async ({ page }) => {
    await ouvrir(page, TROIS);
    await expect(page.locator('[data-sb-soir]')).toBeVisible();
    const ligne = await page.locator('[data-ligne]').evaluate((l) => ({ heure: l.querySelector('time').textContent, nom: l.querySelector('.match__nom').textContent, disques: l.dataset.disques.split(' ').map((d) => `#${d}`), lien: l.querySelector('a.match').getAttribute('href'), tour: l.dataset.tour.split(' ') }));
    expect(ligne.tour).toHaveLength(2);
    expect(new Set(ligne.tour).size, 'deux moitiés qui se distinguent').toBe(2);
    for (const c of ligne.tour) {
      // Une encre franche, jamais pâle au point de se fondre dans le carton (#E9DFC8) : 1,5:1 au moins.
      expect(c).toMatch(/^#[0-9A-F]{6}$/i);
      const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      expect((lum('#E9DFC8') + 0.05) / (lum(c) + 0.05)).toBeGreaterThanOrEqual(1.5);
    }
    const s = await lu(page);
    expect(s).toEqual({ heure: ligne.heure, noms: [ligne.nom], jour: 'sam. 31 oct.', reste: 'dans 12 h 45', disques: ligne.disques, tour: ligne.tour, lien: ligne.lien, cache: true, arret: -1 });
    // Le même lien, dans la ligne, se prend au clavier, après les deux du premier écran ; le sous-bock n’ajoute aucun arrêt.
    await page.locator('.ici__action .bouton').focus();
    const arrets = [];
    for (let i = 0; i < 2; i += 1) { await page.keyboard.press('Tab'); arrets.push(await page.evaluate(() => document.activeElement.getAttribute('href'))); }
    expect(arrets).toEqual(['/pour-les-bars.html#proposer', ligne.lien]);
    await page.locator('[data-sb-soir]').click({ position: { x: 90, y: 90 } });
    await expect(page).toHaveURL(new RegExp(`${ligne.lien}$`));
  });

  test('un nom long passe sur deux lignes, un club par ligne ; un club sans disque connu : ni disque ni tour, jamais une couleur devinée', async ({ page }) => {
    // Le même accueil, le robot n’ayant ni disque ni couleur pour ce match au nom long.
    const html = (await UN.html()).replace(/ data-tour="[^"]*"/, '').replace(/ data-disques="[^"]*"/, '').replace(/(<span class="match__nom">)[\s\S]*?(<\/span> · )/, '$1Servette Chênois féminines – Paris féminines$2');
    await ouvrir(page, { html: async () => html, maintenant: UN.maintenant });
    const s = await lu(page);
    expect(s.noms).toEqual(['Servette Chênois féminines', 'Paris féminines']);
    expect(s.tour).toEqual([null, null]);
    for (const d of await page.locator('[data-sb-soir] [data-d]').all()) expect(await d.isVisible()).toBe(false);
  });

  test('le match fini, aucun match annoncé, ou sans script : le sous-bock de la marque seul, avec sa phrase, comme sur l’image de partage', async ({ page, browser }) => {
    const marque = async (p) => {
      expect(await p.locator(PHRASE_DU_CARTON).allTextContents()).toEqual(MARQUE.sousBock);
      expect(await opacites(p)).toEqual(['1', '1', '1', '1']);
      await expect(p.locator('[data-sb-soir]')).toBeHidden();
    };
    await ouvrir(page, TROIS, { instant: TROIS.maintenant + 3 * 86_400_000 });
    await marque(page);
    const contexte = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    await servirLAccueil(contexte, await UN.html());
    const sans = await contexte.newPage();
    await sans.goto('/');
    await marque(sans);
    await contexte.close();
  });

  test.describe('la phrase sur le sous-bock de la marque', () => {
    test.use({ deviceScaleFactor: 3 });
    for (const [largeur, hauteur, pourcent] of [[320, 568, 100], [390, 664, 100], [390, 844, 100], [1280, 800, 100], [320, 568, 200], [390, 844, 200]]) {
      test(`à ${largeur} × ${hauteur}, texte à ${pourcent} % : aucune lettre n’en touche une autre ni le liseré, et la dernière ligne se lit`, async ({ page }) => {
        await ouvrir(page, TROIS, { largeur, hauteur, instant: TROIS.maintenant + 3 * 86_400_000 });
        await agrandir(page, pourcent);
        await page.waitForFunction((grand) => document.documentElement.classList.contains('grand') === grand, pourcent > 100);
        const { rayons, ecarts } = await mesurerLEncre(page, {
          carton: '.galet--marque .encre',
          lignes: { nom: '.galet--marque .sb__bord', un: '.galet--marque .sb__mot >> nth=0', deux: '.galet--marque .sb__mot >> nth=1', trois: '.galet--marque .sb__mot >> nth=2', bord: '.galet--marque .sb__place' },
        });
        for (const [ligne, rayon] of Object.entries(rayons)) expect(rayon, `« ${ligne} » en deçà du liseré`).toBeLessThan(90.5);
        for (const [paire, ecart] of Object.entries(ecarts)) expect(ecart, `l’air entre ${paire}`).toBeGreaterThan(2.5);
        const corps = await page.evaluate(() => {
          const encre = document.querySelector('.galet--marque .encre');
          return parseFloat(getComputedStyle(encre.querySelector('.sb__place')).fontSize) * (encre.clientWidth / 200);
        });
        expect(corps, 'le corps de la ligne du bord, sur le plus petit écran compris').toBeGreaterThanOrEqual(13.5);
      });
    }
  });

  // Le texte agrandi rapetisse « Ici. » : le carton, lui, garde de quoi se lire, et reste le point du « i » sans toucher la question.
  for (const [largeur, hauteur] of [[320, 568], [360, 740], [390, 844], [430, 932]]) {
    test(`texte à 200 %, ${largeur} × ${hauteur} : le sous-bock reste le point du « i », du bois sous lui, la question entière au-dessus`, async ({ page }) => {
      await ouvrir(page, TROIS, { largeur, hauteur });
      await agrandir(page, 200);
      await page.waitForFunction(() => document.documentElement.classList.contains('grand'));
      const carton = await rond(page);
      const lu = await page.evaluate(() => {
        const e = document.querySelector('.ici__reponse'); const f = parseFloat(getComputedStyle(e).fontSize); const r = e.getBoundingClientRect();
        const plage = document.createRange(); plage.selectNodeContents(document.querySelector('.ici__question'));
        return { f, hampe: r.left + 0.839 * f, sommet: r.bottom - 0.528 * f, question: [...plage.getClientRects()].map((l) => ({ droite: l.right, bas: l.bottom })) };
      });
      expect(Math.abs(carton.milieu - lu.hampe)).toBeLessThanOrEqual(0.02 * lu.f);
      expect((lu.sommet - carton.bas) / lu.f, 'le ruban de bois').toBeGreaterThanOrEqual(0.06);
      expect((lu.sommet - carton.bas) / lu.f).toBeLessThanOrEqual(0.12);
      const boite = await page.locator('.ici__objet').boundingBox();
      expect(boite.x + boite.width, 'le carton et le bord de sa photo dans l’écran').toBeLessThanOrEqual(largeur);
      // Le coin d’une ligne de la question, au plus près du rond : il en reste à l’écart.
      const rayon = carton.d / 2; const y = carton.haut + rayon;
      for (const { droite, bas } of lu.question) expect(Math.hypot(Math.max(0, carton.milieu - droite), Math.max(0, y - bas)), 'la question ne touche pas le carton').toBeGreaterThan(rayon);
    });
  }

  test('il tombe une fois, pousse celui de la marque, puis ne bouge plus seul ; « Réduire les animations » : il est posé d’emblée', async ({ page }) => {
    await ouvrir(page, TROIS, { reduit: false });
    const soir = page.locator('[data-sb-soir]');
    await expect(soir).toBeVisible();
    await expect.poll(() => soir.evaluate((s) => s.classList.contains('galet--pose')), { message: 'posé, il ne garde rien de sa chute' }).toBe(false);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.querySelector('.pile').getAnimations({ subtree: true }).filter((a) => a.timeline === document.timeline).length)).toBe(0);
    // Celui de la marque a glissé d’un côté : ses mots ne se lisent plus à moitié.
    expect(await opacites(page)).toEqual(['0', '0', '0', '0']);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect(soir).toBeVisible();
    expect(await page.evaluate(() => document.querySelector('.pile').getAnimations({ subtree: true }).length)).toBe(0);
  });
});

// La semaine, en affiches posées sur la même table (deux-encres.css) : quatre au téléphone et à la tablette, six à l’ordinateur.
test.describe('les affiches de la semaine', () => {
  for (const [largeur, hauteur, combien, parRang] of [[390, 844, 4, 2], [768, 1024, 4, 4], [1440, 900, 6, 6]]) {
    test(`${largeur} px : ${combien} affiches, ${parRang} par rang, entières ; leurs heures se lisent dans le premier écran ; hors de la scène d’exemple`, async ({ page }) => {
      await ouvrir(page, TROIS, { largeur, hauteur });
      const lues = await page.locator('.affiche').evaluateAll((l) => l.filter((a) => a.checkVisibility()).map((a) => { const r = a.querySelector('.belle').getBoundingClientRect(); const t = a.getBoundingClientRect(); return { g: r.left, d: r.right, h: r.top, l: t.width, H: t.height, exemple: a.closest('[data-soiree]') !== null }; }));
      expect(lues).toHaveLength(combien);
      for (const a of lues) {
        expect(a.g).toBeGreaterThanOrEqual(0);
        expect(a.d).toBeLessThanOrEqual(largeur);
        expect(Math.min(a.l, a.H)).toBeGreaterThanOrEqual(44);
        expect(a.exemple, 'de vrais matchs').toBe(false);
      }
      // Chacune est tournée d’un rien : deux affiches d’un même rang ont leur haut à quelques pixels près.
      const hauts = lues.map((a) => a.h).toSorted((a, b) => a - b);
      expect(1 + hauts.filter((h, i) => i && h - hauts[i - 1] > 60).length).toBe(combien / parRang);
      const heure = await page.locator('.affiche .heure').first().evaluate((h) => h.getBoundingClientRect().bottom);
      expect(heure, 'leurs heures, entières, font descendre').toBeLessThanOrEqual(hauteur);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test('au clavier, une affiche se lève et montre son contour ; elle mène à la page du match', async ({ page }) => {
    await ouvrir(page, TROIS, { largeur: 1440, hauteur: 900 });
    const premiere = page.locator('.affiche').first();
    const avant = await premiere.locator('.belle').evaluate((b) => getComputedStyle(b).transform);
    await page.locator('a.match').focus();
    await page.keyboard.press('Tab');
    await expect(premiere).toBeFocused();
    expect(await premiere.evaluate((a) => getComputedStyle(a).outlineStyle)).toBe('solid');
    await expect.poll(() => premiere.locator('.belle').evaluate((b) => getComputedStyle(b).transform)).not.toBe(avant);
    const lien = await premiere.getAttribute('href');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${lien}$`));
  });
});

test.describe('la lumière', () => {
  // Les couleurs des deux clubs éclairent la table, de chaque côté. La pire : la plus claire que le robot écrive (tableau.mjs et
  // accueil.mjs, couleurVive : une clarté de 0,82), des deux côtés. Les mots du premier écran gardent 4,5:1, et 3:1 pour les
  // grands (WCAG 1.4.3 : 24 px, ou 18,66 px en gras) et pour le dessin du logo (1.4.11).
  for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
    test(`${largeur} px : sous les couleurs les plus claires, chaque mot du premier écran garde 4,5:1 (3:1 les grands)`, async ({ page }) => {
      test.slow();
      await ouvrir(page, TROIS, { largeur, hauteur });
      const zones = await page.evaluate(() => {
        for (const s of document.querySelectorAll('.tableau__halos stop')) s.setAttribute('stop-color', '#FFE8A3');
        const boites = [...document.querySelectorAll('.entete a, .ici__question, .ici__phrase, .ici__etat, .ligne p, .sept__texte b, .sept__lien')].flatMap((e) => {
          const p = document.createRange(); p.selectNodeContents(e);
          return [...p.getClientRects()].filter((r) => r.width > 3 && r.height > 3 && r.bottom < innerHeight && r.left >= 0 && r.right <= innerWidth).map((r) => ({ mot: e.textContent.trim().slice(0, 24), seuil: !e.textContent.trim() || parseFloat(getComputedStyle(e).fontSize) >= (Number(getComputedStyle(e).fontWeight) >= 700 ? 18.66 : 24) ? 3 : 4.5, couleur: getComputedStyle(e).color, x: r.left, y: r.top, l: r.width, h: r.height }));
        });
        document.documentElement.classList.add('sans-mots');
        const f = [...document.styleSheets].find((s) => s.href?.endsWith('/accueil-nuit.css'));
        f.insertRule('.sans-mots :is(.entete, .ici__question, .ici__reponse, .ici__phrase, .ici__etat, .ici__action, .tableau) { visibility: hidden; }', f.cssRules.length);
        f.insertRule('.sans-mots .tableau__halos { visibility: visible; }', f.cssRules.length);
        return boites;
      });
      expect(zones.length).toBeGreaterThan(9);
      const image = await page.screenshot();
      const faibles = await page.evaluate(async ({ octets, zones }) => {
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(octets)], { type: 'image/png' }));
        const toile = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true }); toile.drawImage(bitmap, 0, 0);
        const lin = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
        const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        return zones.flatMap((z) => {
          const [r, g, b, a = 1] = z.couleur.match(/[\d.]+/g).map(Number);
          const d = toile.getImageData(Math.round(z.x), Math.round(z.y), Math.max(1, Math.round(z.l)), Math.max(1, Math.round(z.h))).data;
          let pire = 99;
          for (let i = 0; i < d.length; i += 28) {
            const fond = [d[i], d[i + 1], d[i + 2]];
            const mot = [r, g, b].map((c, k) => c * a + fond[k] * (1 - a));
            pire = Math.min(pire, (lum(mot) + 0.05) / (lum(fond) + 0.05));
          }
          return pire < z.seuil ? [`« ${z.mot} » ${pire.toFixed(2)}:1`] : [];
        });
      }, { octets: [...image], zones });
      expect(faibles).toEqual([]);
    });
  }

  // La mesure au pixel peint, à onze tailles : chaque ligne de texte posée sur le bois, contre le pire pixel derrière elle.
  for (const [largeur, hauteur, taille] of [[390, 844, '100%'], [390, 664, '100%'], [360, 740, '200%'], [320, 568, '100%'], [430, 932, '100%'], [600, 900, '100%'], [768, 1024, '100%'], [1024, 768, '100%'], [1440, 900, '100%'], [1920, 1080, '100%'], [1440, 900, '200%']]) {
    test(`à ${largeur} × ${hauteur}, texte à ${taille} : chaque mot posé sur la table se lit`, async ({ page }) => {
      test.slow(); // la page photographiée et relue pixel par pixel
      await ouvrir(page, TROIS, { largeur, hauteur });
      await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, taille);
      // Seul le premier écran est mesuré ici : le reste de la page a ses propres vérifications.
      await page.evaluate(() => { for (const e of document.querySelectorAll('main > :not(.ici), body > footer, body > .pied')) e.remove(); });
      await page.waitForTimeout(300);
      const mesures = await mesurerAuPixel(page, '.affiches, .ici__reponse, .ici__objet');
      expect(mesures.length).toBeGreaterThan(6);
      expect(mesures.filter((m) => m.rapport < 4.5)).toEqual([]);
      // « Ici. » : la boîte de son texte est plus haute que ses lettres et passe derrière le bouton et le sous-bock ; on mesure le
      // bois sous ses lettres (de la ligne à la hauteur d’une capitale), le sous-bock enlevé : 3:1 au moins (un très grand texte).
      const clip = await page.evaluate(() => {
        scrollTo(0, 0);
        document.querySelector('.pile').replaceChildren(); document.querySelector('.pile').classList.remove('pile');
        const e = document.querySelector('.ici__reponse'); const f = parseFloat(getComputedStyle(e).fontSize); const r = e.getBoundingClientRect();
        e.textContent = '';
        return { x: r.left + 0.04 * f, y: Math.max(0, r.bottom - 0.66 * f), width: 1.13 * f, height: 0.66 * f };
      });
      const image = await page.screenshot({ clip });
      const pire = await page.evaluate(async (octets) => {
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(octets)], { type: 'image/png' }));
        const x = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true }); x.drawImage(bitmap, 0, 0);
        const d = x.getImageData(0, 0, bitmap.width, bitmap.height).data;
        const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        let bas = 99;
        for (let i = 0; i < d.length; i += 4 * 7) { const bois = [d[i], d[i + 1], d[i + 2]]; const lettre = [241, 231, 211].map((v, k) => v * 0.94 + bois[k] * 0.06); bas = Math.min(bas, (lum(lettre) + 0.05) / (lum(bois) + 0.05)); }
        return bas;
      }, [...image]);
      expect(pire).toBeGreaterThanOrEqual(3);
    });
  }

  test('sous la souris, la lampe suit la main, puis s’arrête ; jamais avec « Réduire les animations »', async ({ page }) => {
    const lampe = () => page.locator('[data-ici]').evaluate((z) => [z.style.getPropertyValue('--lx'), z.style.getPropertyValue('--ly')].map(Number));
    await ouvrir(page, TROIS, { largeur: 1440, hauteur: 900, reduit: false });
    await page.mouse.move(1300, 800);
    await expect.poll(async () => (await lampe())[0]).toBeGreaterThan(0.7);
    await page.waitForTimeout(700);
    const posee = await lampe();
    await page.waitForTimeout(300);
    expect(await lampe(), 'la main immobile, plus rien ne bouge').toEqual(posee);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await page.mouse.move(1300, 800);
    await page.waitForTimeout(300);
    expect(await lampe()).toEqual([0, 0]);
  });
});

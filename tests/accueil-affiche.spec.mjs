// Le premier écran de l’accueil est l’affiche de l’image de partage (22 décembre 2026) : une table de bois sous une lampe,
// « Ici. » peint aussi grand que l’écran le permet, et le sous-bock de carton posé dessus, qui est le point du « i ».
// Ce qui doit tenir : la géométrie de l’affiche à toutes les tailles ; l’encre du soir, celle du bloc du robot (heure, nom,
// jour, disques, couleurs du tour) ; le sous-bock mène à la page du match sans ajouter d’arrêt au clavier ; la marque seule
// sans script, sans match ou le match fini ; un carton dessiné si la photo ne vient pas ; rien ne bouge quand la police arrive ;
// des mots lisibles sous les couleurs de n’importe quel club ; la lampe qui suit la souris, puis s’arrête.
import { test, expect } from '@playwright/test';
import { CAS, servirLAccueil } from './outils/accueils-fixes.mjs';

const [TROIS, UN, SANS_DISQUE] = CAS;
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
  for (const [largeur, hauteur, part] of [[320, 568, 0.55], [360, 740, 0.6], [390, 844, 0.7], [390, 664, 0.55], [768, 1024, 0.55], [1024, 768, 0.4], [1440, 900, 0.4], [1920, 1080, 0.3]]) {
    test(`${largeur} × ${hauteur} : « Ici. » tient ${Math.round(part * 100)} % de la largeur au moins, et le sous-bock est le point du « i »`, async ({ page }) => {
      await ouvrir(page, TROIS, { largeur, hauteur });
      const mot = await page.locator('.ici__reponse').evaluate((e) => {
        const f = parseFloat(getComputedStyle(e).fontSize); const r = e.getBoundingClientRect();
        // Le dessin de la police (800, 96 points), en part du corps : la tige du « i » de 0,758 à 0,92, son point de 0,566 à
        // 0,719 au-dessus de la ligne, qui est le bas du bloc ; le mot, de 0,04 à 1,172.
        return { f, tige: [r.left + 0.758 * f, r.left + 0.92 * f], point: [r.bottom - 0.719 * f, r.bottom - 0.566 * f], sommet: r.bottom - 0.528 * f, bord: r.left + 1.172 * f, large: 1.132 * f };
      });
      const carton = await rond(page);
      expect(mot.large / largeur).toBeGreaterThanOrEqual(part);
      expect(mot.bord, 'le mot entier dans l’écran').toBeLessThanOrEqual(largeur);
      // Le carton couvre le point de la police, s’arrête à la tige, et tombe au milieu d’elle.
      expect(carton.haut).toBeLessThan(mot.point[0]);
      expect(carton.bas).toBeGreaterThanOrEqual(mot.point[1]);
      expect(carton.bas - mot.sommet, 'il touche la tige sans la cacher').toBeLessThanOrEqual(0.02 * mot.f);
      expect(Math.abs(carton.milieu - (mot.tige[0] + mot.tige[1]) / 2)).toBeLessThanOrEqual(0.02 * mot.f);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test('la table et le carton sont deux photos du site, demandées dès la tête de la page ; si elles ne viennent pas, un rond de papier dessiné tient la place', async ({ page }) => {
    const vues = [];
    page.on('request', (r) => { if (/\/img\/carton\//.test(r.url())) vues.push(new URL(r.url()).pathname); });
    await page.route(/\/img\/carton\//, (r) => r.fulfill({ status: 404, body: '' }));
    await ouvrir(page, TROIS);
    await page.waitForTimeout(300);
    // (La troisième, encre.webp, est l’encre qui n’a pas pris partout, sur les affiches de la semaine.)
    expect([...new Set(vues)].sort()).toEqual(['/img/carton/carton.avif', '/img/carton/encre.webp', '/img/carton/table.avif']);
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
      const hauteurs = () => page.evaluate(() => ['.ici__titre', '.ici__phrase', '.ici__action', '.ici__etat'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().height)));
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
    jour: s.querySelector('textPath').textContent, disques: [...s.querySelectorAll('[data-d]')].map((d) => d.getAttribute('href')),
    tour: [...s.querySelectorAll('[data-t]')].map((t) => t.getAttribute('stroke')), lien: s.getAttribute('href') && new URL(s.href).pathname,
    cache: s.closest('[aria-hidden="true"]') !== null, arret: s.tabIndex,
  }));

  test('il porte ce que le robot a écrit : l’heure, le nom, le jour, les deux disques et les quatre couleurs de son tour ; il mène à la page du match', async ({ page }) => {
    await ouvrir(page, TROIS);
    await expect(page.locator('[data-sb-soir]')).toBeVisible();
    const ligne = await page.locator('[data-tableau] a.match').first().evaluate((a) => ({ heure: a.querySelector('time').textContent, nom: a.querySelector('.match__nom').textContent, disques: [...a.querySelectorAll('use')].map((u) => u.getAttribute('href')), lien: a.getAttribute('href') }));
    const tour = (await page.locator('[data-reste]').getAttribute('data-tour')).split(' ');
    expect(tour).toHaveLength(4);
    for (const c of tour) expect(c).toMatch(/^#[0-9A-F]{6}$/i);
    const s = await lu(page);
    expect(s).toEqual({ heure: ligne.heure, noms: [ligne.nom], jour: 'sam. 31 oct.', disques: ligne.disques, tour, lien: ligne.lien, cache: true, arret: -1 });
    // Le même lien, dans le tableau, se prend au clavier ; le sous-bock n’ajoute aucun arrêt.
    await page.locator('.ici__action .trait').focus();
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement.getAttribute('href'))).toBe(ligne.lien);
    await page.locator('[data-sb-soir]').click({ position: { x: 90, y: 90 } });
    await expect(page).toHaveURL(new RegExp(`${ligne.lien}$`));
  });

  test('un nom long passe sur deux lignes, un club par ligne ; un club sans disque connu : ni disque ni tour, jamais une couleur devinée', async ({ page }) => {
    await ouvrir(page, SANS_DISQUE);
    const s = await lu(page);
    expect(s.noms).toHaveLength(2);
    expect(s.tour).toEqual([null, null, null, null]);
    expect(await page.locator('[data-reste]').getAttribute('data-tour')).toBeNull();
    for (const d of await page.locator('[data-sb-soir] [data-d]').all()) expect(await d.isVisible()).toBe(false);
  });

  test('le match fini, aucun match annoncé, ou sans script : le sous-bock de la marque seul, avec sa phrase, comme sur l’image de partage', async ({ page, browser }) => {
    const PHRASE = ['Ton match.', 'Ton bar.', 'Ce soir.'];
    const marque = async (p) => {
      expect(await p.locator('.galet--marque .sb__mot').allTextContents()).toEqual(PHRASE);
      expect(await p.locator('.galet--marque .sb__mot').evaluateAll((l) => l.map((t) => getComputedStyle(t).opacity))).toEqual(['1', '1', '1']);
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

  test('il tombe une fois, pousse celui de la marque, puis ne bouge plus seul ; « Réduire les animations » : il est posé d’emblée', async ({ page }) => {
    await ouvrir(page, TROIS, { reduit: false });
    const soir = page.locator('[data-sb-soir]');
    await expect(soir).toBeVisible();
    await expect.poll(() => soir.evaluate((s) => s.classList.contains('galet--pose')), { message: 'posé, il ne garde rien de sa chute' }).toBe(false);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.querySelector('.pile').getAnimations({ subtree: true }).filter((a) => a.timeline === document.timeline).length)).toBe(0);
    // Celui de la marque a glissé d’un côté : ses mots ne se lisent plus à moitié.
    expect(await page.locator('.galet--marque .sb__mot').evaluateAll((l) => l.map((t) => getComputedStyle(t).opacity))).toEqual(['0', '0', '0']);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect(soir).toBeVisible();
    expect(await page.evaluate(() => document.querySelector('.pile').getAnimations({ subtree: true }).length)).toBe(0);
  });
});

// La semaine, en affiches posées sur la même table (deux-encres.css) : quatre au téléphone et à la tablette, six à l’ordinateur.
test.describe('les affiches de la semaine', () => {
  for (const [largeur, hauteur, combien, parRang] of [[390, 844, 4, 2], [768, 1024, 4, 4], [1440, 900, 6, 6]]) {
    test(`${largeur} px : ${combien} affiches, ${parRang} par rang, entières ; leur haut se voit dans le premier écran ; hors de la scène d’exemple`, async ({ page }) => {
      await ouvrir(page, TROIS, { largeur, hauteur });
      const lues = await page.locator('.affiche').evaluateAll((l) => l.filter((a) => a.checkVisibility()).map((a) => { const r = a.querySelector('.belle').getBoundingClientRect(); const t = a.getBoundingClientRect(); return { g: r.left, d: r.right, h: r.top, l: t.width, H: t.height, exemple: a.closest('[data-soiree]') !== null }; }));
      expect(lues).toHaveLength(combien);
      for (const a of lues) {
        expect(a.g).toBeGreaterThanOrEqual(0);
        expect(a.d).toBeLessThanOrEqual(largeur);
        expect(Math.min(a.l, a.H)).toBeGreaterThanOrEqual(44);
        expect(a.exemple, 'de vrais matchs').toBe(false);
      }
      const rangs = [...new Set(lues.map((a) => Math.round(a.h / 40)))];
      expect(rangs.length).toBe(combien / parRang);
      expect(hauteur - lues[0].h, 'leurs couleurs font descendre').toBeGreaterThanOrEqual(24);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test('au clavier, une affiche se lève et montre son contour ; elle mène à la page du match', async ({ page }) => {
    await ouvrir(page, TROIS, { largeur: 1440, hauteur: 900 });
    const premiere = page.locator('.affiche').first();
    const avant = await premiere.locator('.belle').evaluate((b) => getComputedStyle(b).transform);
    await page.locator('[data-tableau] a.match').last().focus();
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
      await ouvrir(page, TROIS, { largeur, hauteur });
      const zones = await page.evaluate(() => {
        for (const s of document.querySelectorAll('.tableau__halos stop')) s.setAttribute('stop-color', '#FFE8A3');
        const boites = [...document.querySelectorAll('.entete a, .ici__question, .ici__phrase, .ici__etat, .ici__action .trait, .tableau__quand, .tableau__reste, .match__heure, .match__nom, .tableau__note, .sept__texte b, .sept__lien')].flatMap((e) => {
          const p = document.createRange(); p.selectNodeContents(e);
          return [...p.getClientRects()].filter((r) => r.width > 3 && r.height > 3 && r.bottom < innerHeight && r.left >= 0 && r.right <= innerWidth).map((r) => ({ mot: e.textContent.trim().slice(0, 24), seuil: !e.textContent.trim() || parseFloat(getComputedStyle(e).fontSize) >= (Number(getComputedStyle(e).fontWeight) >= 700 ? 18.66 : 24) ? 3 : 4.5, couleur: getComputedStyle(e).color, x: r.left, y: r.top, l: r.width, h: r.height }));
        });
        document.documentElement.classList.add('sans-mots');
        const f = [...document.styleSheets].find((s) => s.href?.endsWith('/accueil-nuit.css'));
        f.insertRule('.sans-mots :is(.entete, .ici__question, .ici__reponse, .ici__phrase, .ici__etat, .ici__action, .tableau) { visibility: hidden; }', f.cssRules.length);
        f.insertRule('.sans-mots .tableau__halos { visibility: visible; }', f.cssRules.length);
        return boites;
      });
      expect(zones.length).toBeGreaterThan(12);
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

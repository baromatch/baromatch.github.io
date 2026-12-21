// « Pour les bars » et sa jumelle anglaise, B2 (21 décembre 2026) : la salle grande à l’ordinateur, le premier écran qui dit
// ce que le bar gagne, « Scanner un pass » qui ne jette plus la page, la dernière question, le vrai QR de l’affiche.
// Chaque règle a son essai, qui échouait avant et passe après. Le serveur est simulé (page.route) : aucun essai n’écrit à
// l’API de production.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import jsQR from 'jsqr';
import { laPoliceEstLa } from './outils/attente.mjs';

const FR = '/pour-les-bars.html';
const EN = '/en/for-bars/';
const API = 'https://api-production-8ce4.up.railway.app/**';

const ouvrir = async (page, chemin, largeur, hauteur) => {
  await page.route(API, (route) => route.abort());
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.goto(chemin);
  await page.waitForFunction(laPoliceEstLa);
  await page.waitForFunction(() => [...document.styleSheets].some((s) => (s.href ?? '').endsWith('/pour-les-bars.css') && s.cssRules.length > 0)
    && getComputedStyle(document.getElementById('demande')).visibility !== 'hidden');
};

// Les écrans de la porte arrivent à l’approche du bloc : on les attend avant de mesurer, pour que la page ait sa hauteur finie.
const approcherLesOutils = async (page) => {
  await page.locator('#outils').scrollIntoViewIfNeeded();
  await expect(page.locator('.outil__ecran img')).toHaveCount(3);
  await page.waitForFunction(() => [...document.querySelectorAll('.outil__ecran img')].every((i) => i.complete && i.naturalWidth > 0));
};

const centreDuBouton = (page) => page.locator('.outil__cadre--porte').locator('xpath=..').locator('.outil__bouton')
  .evaluate((b) => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });

// La page anglaise n’a pas ce bloc (la porte et la Console n’y sont pas) : « Scanner un pass » n’existe qu’en français.
const chemin = FR;
test.describe('« Scanner un pass » ne jette pas la page', () => {
  // Le haut du bouton à 80 px du haut de l’écran (le début du bloc est alors loin au-dessus), au milieu, ou près du bas.
  for (const [place, cible] of [['près du haut', 80], ['au milieu', 420], ['près du bas', 780]]) {
    test(`à l’ordinateur, le bouton ${place} de l’écran : cliquer ne fait pas bouger la page`, async ({ page }) => {
      await ouvrir(page, chemin, 1440, 900);
      await approcherLesOutils(page);
      await page.evaluate((y) => scrollBy(0, document.querySelector('.outil__bouton').getBoundingClientRect().top - y), cible);
      const avant = await page.evaluate(() => Math.round(scrollY));
      const c = await centreDuBouton(page);
      await page.mouse.click(c.x, c.y);
      await expect(page.locator('.outil__case')).toBeChecked();
      await page.waitForTimeout(300);
      const apres = await page.evaluate(() => Math.round(scrollY));
      expect(Math.abs(apres - avant), `la page a bougé de ${apres - avant} px au clic`).toBeLessThanOrEqual(2);
    });
  }

    test('au téléphone, le bouton au milieu de l’écran, le haut du bloc déjà passé : cliquer ne fait pas bouger la page', async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      await approcherLesOutils(page);
      await page.evaluate(() => scrollBy(0, document.querySelector('.outil__bouton').getBoundingClientRect().top - 420));
      const haut = await page.locator('.outil__cadre--porte').boundingBox();
      expect(haut.y, 'le haut de l’image de la porte est au-dessus de l’écran').toBeLessThan(0);
      const avant = await page.evaluate(() => Math.round(scrollY));
      const c = await centreDuBouton(page);
      await page.mouse.click(c.x, c.y);
      await expect(page.locator('.outil__case')).toBeChecked();
      await page.waitForTimeout(300);
      const apres = await page.evaluate(() => Math.round(scrollY));
      expect(Math.abs(apres - avant), `la page a bougé de ${apres - avant} px au clic`).toBeLessThanOrEqual(2);
    });

    test('au téléphone, l’image de la porte à l’écran : cliquer ne fait pas bouger la page', async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      await approcherLesOutils(page);
      // L’image de la porte à 16 px du haut de l’écran, et le bouton dessous, dans l’écran lui aussi.
      await page.evaluate(() => {
        const f = document.querySelector('.outil__cadre--porte');
        scrollTo(0, scrollY + f.getBoundingClientRect().top - 16);
      });
      const cadre = await page.locator('.outil__cadre--porte').boundingBox();
      const bouton = await page.locator('.outil__bouton').first().boundingBox();
      expect(cadre.y, 'l’image de la porte est à l’écran').toBeGreaterThanOrEqual(0);
      expect(bouton.y + bouton.height, 'le bouton est à l’écran').toBeLessThanOrEqual(844);
      const avant = await page.evaluate(() => Math.round(scrollY));
      const c = await centreDuBouton(page);
      await page.mouse.click(c.x, c.y);
      await expect(page.locator('.outil__case')).toBeChecked();
      await page.waitForTimeout(300);
      const apres = await page.evaluate(() => Math.round(scrollY));
      expect(Math.abs(apres - avant), `la page a bougé de ${apres - avant} px au clic`).toBeLessThanOrEqual(2);
    });

    test('au téléphone, l’image de la porte au-dessus de l’écran : la page l’amène à l’écran, « C’est bon » se voit', async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      await approcherLesOutils(page);
      // Le bouton en haut de l’écran : l’image de la porte est entièrement au-dessus.
      await page.evaluate(() => {
        const b = document.querySelector('.outil__bouton');
        const r = b.getBoundingClientRect();
        scrollTo(0, scrollY + r.top - 80);
      });
      const cadre = await page.locator('.outil__cadre--porte').boundingBox();
      expect(cadre.y + cadre.height, 'l’image de la porte est au-dessus de l’écran').toBeLessThan(0);
      const c = await centreDuBouton(page);
      await page.mouse.click(c.x, c.y);
      await expect(page.locator('.outil__case')).toBeChecked();
      await page.waitForTimeout(500);
      const apres = await page.locator('.outil__apres').boundingBox();
      const visible = Math.min(apres.y + apres.height, 844) - Math.max(apres.y, 0);
      expect(visible, '« C’est bon » est dans l’écran, sur au moins 200 px').toBeGreaterThanOrEqual(200);
    });
});

test.describe('la salle, grande à l’ordinateur', () => {
  test('à 1440 × 900 : la salle prend toute la largeur du tableau (216 px de haut), les trois heures sont en rangée dessous, le sol se voit', async ({ page }) => {
    await ouvrir(page, FR, 1440, 900);
    const tableau = await page.locator('.tableau--bars').boundingBox();
    const salle = await page.locator('.veillee__salle .salle').boundingBox();
    expect(Math.round(salle.height)).toBe(216);
    expect(salle.width, 'la salle fait au moins 90 % de la largeur du tableau').toBeGreaterThan(tableau.width * 0.9);
    const etapes = await page.locator('.etape').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }));
    expect(new Set(etapes.map(([, haut]) => haut)).size, 'les trois heures sont sur une même rangée').toBe(1);
    expect(new Set(etapes.map(([gauche]) => gauche)).size, 'en trois colonnes').toBe(3);
    expect(etapes[0][1], 'sous la salle et ses boutons').toBeGreaterThan(salle.y + salle.height);
    // Le sol n’est plus un voile transparent qui se perd dans le noir : un fond opaque et un trait clair.
    const sol = await page.locator('.salle__sol').evaluate((e) => { const s = getComputedStyle(e); return { fond: s.backgroundImage, trait: s.boxShadow }; });
    expect(sol.fond).toContain('rgb(35, 40, 56)');
    expect(sol.trait).toContain('rgba(255, 255, 255, 0.26)');
    // Tout le tableau est dans les 900 premiers pixels.
    expect(tableau.y + tableau.height).toBeLessThanOrEqual(900);
  });

  test('à 1440 × 900, la salle entière se voit : le sol incliné ne sort pas de sa boîte', async ({ page }) => {
    await ouvrir(page, FR, 1440, 900);
    const dedans = await page.evaluate(() => {
      const boite = document.querySelector('.veillee__salle .salle').getBoundingClientRect();
      return [...document.querySelectorAll('.veillee__salle .salle i')].filter((i) => { const r = i.getBoundingClientRect(); return r.left < boite.left - 1 || r.right > boite.right + 1; }).length;
    });
    expect(dedans, 'aucune place ne sort de la boîte de la salle').toBe(0);
  });

  test('au téléphone, la salle reste telle qu’elle était : une colonne, sa hauteur d’avant', async ({ page }) => {
    await ouvrir(page, FR, 390, 844);
    const salle = await page.locator('.veillee__salle .salle').boundingBox();
    expect(Math.round(salle.height), 'à 390 px, 196 px comme avant').toBe(196);
  });
});

test.describe('le premier écran dit ce que le bar gagne', () => {
  test('« Pour les bars » : les fans qui cherchent où voir le match trouveront ton bar, et le bar choisit ses places', async ({ page }) => {
    await ouvrir(page, FR, 390, 844);
    await expect(page.locator('.ouverture-bars__texte')).toHaveText('Les fans qui cherchent où voir le match trouveront ton bar dans l’appli. Toi, tu choisis combien de places tu ouvres.');
    await expect(page.locator('.ouverture-bars__texte')).toBeInViewport({ ratio: 1 });
    // « Pour démarrer » ne répète pas la phrase du premier écran : il dit où en est l’appli.
    const resume = await page.locator('.marche__resume').textContent();
    expect(resume).toBe('L’appli tourne déjà en test sur iPhone et Android. Elle arrive bientôt sur les stores, d’abord à Paris. Baromatch cherche ses premiers bars à Paris.');
  });
});

test.describe('la dernière question', () => {
  test('en français : pas de champ « question » dans la demande, donc on écrit à l’adresse de contact', async ({ page }) => {
    await ouvrir(page, FR, 390, 844);
    await expect(page.locator('.questions__entete .chapo')).toHaveText('Une autre question ? Écris à contact@baromatch.fr.');
    await expect(page.locator('.questions__entete .chapo a')).toHaveAttribute('href', 'mailto:contact@baromatch.fr');
    await expect(page.locator('main')).not.toContainText('Pose-la dans ta demande');
  });

  test('en anglais : la même chose', async ({ page }) => {
    await ouvrir(page, EN, 390, 844);
    await expect(page.locator('.questions__entete .chapo')).toHaveText('Another question? Write to contact@baromatch.fr.');
    await expect(page.locator('main')).not.toContainText('Ask it in your request');
  });
});

test.describe('l’affiche d’exemple porte le vrai QR code', () => {
  test('le fichier est celui de l’affiche à imprimer, et jsQR le lit : https://baromatch.fr/', async ({ page }) => {
    const affiche = readFileSync('matchs/affiche/index.html', 'utf8').match(/<svg class="affiche-qr__code"[\s\S]*?<\/svg>/)[0];
    const fichier = readFileSync('img/bars/affiche-qr.svg', 'utf8');
    expect(fichier.match(/ d="([^"]+)"/)[1], 'le même dessin que l’affiche à imprimer').toBe(affiche.match(/ d="([^"]+)"/)[1]);
    await page.setContent('<body></body>');
    const { largeur, pixels } = await page.evaluate(async (svg) => {
      const img = new Image();
      img.src = `data:image/svg+xml;base64,${btoa(svg)}`;
      await img.decode();
      const toile = document.createElement('canvas');
      toile.width = toile.height = 330;
      const c = toile.getContext('2d');
      c.imageSmoothingEnabled = false;
      c.drawImage(img, 0, 0, 330, 330);
      return { largeur: 330, pixels: [...c.getImageData(0, 0, 330, 330).data] };
    }, fichier);
    expect(jsQR(Uint8ClampedArray.from(pixels), largeur, largeur)?.data).toBe('https://baromatch.fr/');
  });

  test('il est demandé à l’approche de l’affiche, pas au premier chargement, et il remplit la case (plus de damier)', async ({ page }) => {
    const demandes = [];
    page.on('request', (r) => { if (r.url().endsWith('/img/bars/affiche-qr.svg')) demandes.push(r.url()); });
    await ouvrir(page, FR, 390, 844);
    await page.waitForLoadState('networkidle');
    expect(demandes, 'aucune demande avant l’approche de l’affiche').toEqual([]);
    await page.locator('.affiche-demo').scrollIntoViewIfNeeded();
    await expect.poll(() => demandes.length).toBe(1);
    const case_ = await page.locator('.affiche-demo__qr').evaluate((e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return { fond: s.backgroundImage, l: Math.round(r.width), h: Math.round(r.height) }; });
    expect(case_.fond).toContain('/img/bars/affiche-qr.svg');
    expect(case_.fond).not.toContain('conic');
    expect([case_.l, case_.h]).toEqual([66, 66]);
  });
});

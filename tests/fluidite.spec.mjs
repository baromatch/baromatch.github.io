// La fluidité de l’accueil à l’ordinateur (28 décembre 2026). Le propriétaire : « il lag sur le navigateur, je veux qu’il soit fluide
// comme sur mobile ». Mesuré sur un Chromium sans carte graphique (une machine faible) : 48 images par seconde à 1 440 px, 37 à
// 1 920, 44 sur un Mac en 2×, contre 58 sur un téléphone. Deux causes :
//   1. au premier écran, la lumière de la fenêtre (dégradé, masque, flou, perspective, mélange) refaisait trois couches à chaque image ;
//   2. dans le récit, la caméra bouge la ville et ses quinze lumières, redessinées en entier à chaque image.
// Ce qui est vérifié ici : la lumière est une image à plat (accueil-nuit.css, generateur/lumiere.mjs) ; aucun calque animé du récit
// n’est plus grand que deux écrans ; et la machine qui ne suit pas allège la page d’elle-même (accueil-soiree.js) : quand les images
// se font attendre plusieurs fois de suite, la caméra se pose sans à-coup et n’en bouge plus ; la ville s’allume et la nuit tombe
// comme avant. Les mesures d’images par seconde, elles, ne sont pas un test (elles dépendent de la machine) : preuves du commit.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';

const ouvrir = async (page, largeur = 1440, hauteur = 900) => {
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.goto('/');
  await page.waitForFunction(() => document.querySelector('[data-soiree]')?.classList.contains('est-vivante'), null, { timeout: 15_000 });
  // Le script du récit est celui que la page a chargé : le même module, ses fonctions sont les siennes.
  await page.evaluate(() => import('/accueil-soiree.js'));
};
// Où est le récit dans la page, et combien il défile (la caméra va de 0 à 100 % de ce défilement, moins le dernier moment).
const allerAu = async (page, part) => {
  await page.evaluate((part) => {
    const s = document.querySelector('[data-soiree]');
    const r = s.getBoundingClientRect();
    scrollTo({ top: Math.round(r.top + scrollY + (r.height - innerHeight) * part), behavior: 'instant' });
  }, part);
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  await page.waitForTimeout(150);
};
const pose = (page) => page.locator('.ciel__cam').evaluate((c) => getComputedStyle(c).transform);
const nombres = (matrice) => matrice.slice(matrice.indexOf('(') + 1).match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);

test.describe('la machine qui ne suit pas (accueil-soiree.js)', () => {
  test('« plusieurs images lentes de suite » : quatre sur les huit dernières, jamais un accroc seul', async ({ page }) => {
    await ouvrir(page);
    const verdicts = await page.evaluate(async () => {
      const { tropLent } = await import('/accueil-soiree.js');
      const rapide = Array(20).fill(17);
      return {
        rapide: tropLent(rapide),
        accrocs: tropLent([...rapide, 50, 17, 17, 83, 17, 17, 17, 33]),
        troisSurHuit: tropLent([17, 33, 17, 33, 17, 17, 33, 17]),
        // La même page à 30 images par seconde en économie d’énergie, ou une machine qui n’y arrive pas : une image sur deux manquée, ou toutes.
        uneSurDeux: tropLent([17, 33, 17, 33, 17, 33, 17, 33]),
        toutes: tropLent(Array(8).fill(50)),
        // Un plafond posé par l’appareil (économie d’énergie, écran à 30 Hz) : huit images à 33 ms, aucune plus rapide. Pas une machine qui peine.
        plafond: tropLent(Array(8).fill(33)),
        plafondLarge: tropLent([...Array(4).fill(17), ...Array(8).fill(34)]),
        plafondEtUnAccroc: tropLent([33, 33, 33, 33, 33, 33, 33, 67]),
        debut: tropLent([50, 50, 33]),
      };
    });
    expect(verdicts.rapide, 'une machine à 60 images par seconde').toBe(false);
    expect(verdicts.accrocs, 'des accrocs seuls, entre des images rapides').toBe(false);
    expect(verdicts.troisSurHuit, 'trois sur huit').toBe(false);
    expect(verdicts.uneSurDeux, 'quatre sur huit').toBe(true);
    expect(verdicts.toutes, 'toutes lentes').toBe(true);
    expect(verdicts.debut, 'pas assez d’images pour juger').toBe(false);
    expect(verdicts.plafond, 'huit images à 30 par seconde, aucune plus rapide : un plafond, pas une machine faible').toBe(false);
    expect(verdicts.plafondLarge, 'même chose, après des images rapides').toBe(false);
    expect(verdicts.plafondEtUnAccroc, 'un accroc de 67 ms dans ce rythme : la machine peine').toBe(true);
  });

  test('des images lentes pendant le défilement allègent la page ; sans défilement, rien ne bouge', async ({ page }) => {
    await ouvrir(page);
    await allerAu(page, 0.05);
    await page.waitForTimeout(1200);
    expect(await page.locator('[data-soiree]').evaluate((s) => s.classList.contains('eco')), 'la page ne défile pas : rien').toBe(false);
    // Une machine qui n’y arrive pas : chaque image prend 70 ms (la page défile d’un pas à chaque image).
    await page.evaluate(() => new Promise((fini) => {
      let n = 0;
      const image = () => {
        const bout = performance.now() + 70;
        while (performance.now() < bout);
        scrollBy({ top: 30, behavior: 'instant' });
        if (++n < 14) requestAnimationFrame(image); else fini();
      };
      requestAnimationFrame(image);
    }));
    await expect(page.locator('[data-soiree]')).toHaveClass(/eco/);
  });

  test('chaque défilement se juge seul : quelques accrocs ici, d’autres plus tard, entre deux un moment sans bouger, ne comptent pas', async ({ page }) => {
    await ouvrir(page);
    await page.evaluate(async () => {
      const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
      const lente = () => new Promise((ok) => requestAnimationFrame(() => { const bout = performance.now() + 70; while (performance.now() < bout); ok(); }));
      // Six sauts d’ancre ou de touche « fin », chacun suivi de deux images lentes, puis une pause : douze images lentes en tout, jamais quatre dans un même défilement.
      for (let i = 0; i < 6; i++) { scrollTo({ top: 400 + i * 300, behavior: 'instant' }); await lente(); await lente(); await attendre(400); }
    });
    expect(await page.locator('[data-soiree]').evaluate((s) => s.classList.contains('eco'))).toBe(false);
  });

  test('au téléphone (écran étroit, doigt), rien ne guette : même des images lentes ne posent pas la caméra', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const page = await contexte.newPage();
    await page.goto('/');
    await page.waitForFunction(() => document.querySelector('[data-soiree]')?.classList.contains('est-vivante'), null, { timeout: 15_000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => new Promise((fini) => {
      let n = 0;
      const image = () => { const bout = performance.now() + 70; while (performance.now() < bout); scrollBy({ top: 30, behavior: 'instant' }); if (++n < 14) requestAnimationFrame(image); else fini(); };
      requestAnimationFrame(image);
    }));
    await page.waitForTimeout(300);
    expect(await page.locator('[data-soiree]').evaluate((s) => s.classList.contains('eco')), 'la caméra du téléphone reste').toBe(false);
    await contexte.close();
  });

  test('jamais en mouvement réduit : la caméra n’y bouge déjà pas, le script n’y guette rien', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await contexte.newPage();
    await page.goto('/');
    await page.waitForTimeout(1500);
    await page.evaluate(() => new Promise((fini) => {
      let n = 0;
      const image = () => { const bout = performance.now() + 70; while (performance.now() < bout); scrollBy({ top: 30, behavior: 'instant' }); if (++n < 14) requestAnimationFrame(image); else fini(); };
      requestAnimationFrame(image);
    }));
    expect(await page.locator('[data-soiree]').evaluate((s) => s.classList.contains('eco'))).toBe(false);
    await contexte.close();
  });

  test('sans à-coup : la caméra reste où elle est à l’instant de l’allègement, puis se pose, et n’en bouge plus', async ({ page }) => {
    await ouvrir(page);
    await allerAu(page, 0.12);
    const avant = nombres(await pose(page));
    const [pendant, encore] = await page.evaluate(async () => {
      const cam = document.querySelector('.ciel__cam');
      const { alleger } = await import('/accueil-soiree.js');
      const lire = () => getComputedStyle(cam).transform;
      const avant = lire();
      alleger();
      return [avant, lire()];
    });
    // Au même instant, la même pose (à une image près de défilement : aucun saut).
    const a = nombres(pendant), b = nombres(encore);
    for (let i = 0; i < a.length; i++) expect(Math.abs(a[i] - b[i]), `terme ${i} de la pose`).toBeLessThan(0.02);
    expect(a.map((v, i) => Math.abs(v - avant[i])).every((d) => d < 40), 'et la pose d’avant est proche').toBe(true);
    // Elle se pose (0,15 s) à la pose d’un navigateur sans animation au défilement : 86vw, 50vh, à l’échelle 0,6 (à l’ordinateur).
    await page.waitForTimeout(600);
    const fixe = nombres(await pose(page));
    // (À plat, le navigateur la dit sur 6 nombres ; en 3D, sur 16 : la place est à la fin de la colonne de gauche.)
    const [x, y] = fixe.length === 6 ? [fixe[4], fixe[5]] : [fixe[12], fixe[13]];
    expect(x, 'à 86vw').toBeCloseTo(1440 * 0.86, 0);
    expect(y, 'à 50vh').toBeCloseTo(900 * 0.5, 0);
    expect(fixe[0], 'à l’échelle 0,6, sans tourner').toBeCloseTo(0.6, 2);
    // Et la page défile : elle n’en bouge plus.
    for (const part of [0.3, 0.55, 0.9]) {
      await allerAu(page, part);
      expect(nombres(await pose(page)), `à ${part * 100} % du récit`).toEqual(fixe);
    }
  });

  test('allégée, la ville s’allume, la nuit tombe et le bar monte comme avant', async ({ page }) => {
    await ouvrir(page);
    await allerAu(page, 0.02);
    await page.evaluate(async () => (await import('/accueil-soiree.js')).alleger());
    await page.waitForTimeout(400);
    const pas = [];
    for (let part = 0; part <= 1.0001; part += 0.05) {
      await allerAu(page, part);
      pas.push(await page.evaluate((part) => ({
        part: Number(part.toFixed(2)),
        lumieres: [...document.querySelectorAll('.rai')].map((e) => Number(getComputedStyle(e).opacity)),
        nuit: ['::before', '::after'].map((q) => Number(getComputedStyle(document.querySelector('.ciel__cam'), q).opacity)),
        bar: Number(getComputedStyle(document.querySelector('.salle img')).opacity),
      }), part));
    }
    const dit = JSON.stringify(pas.map((p) => [p.part, Math.min(...p.lumieres), Math.max(...p.lumieres), ...p.nuit, p.bar]));
    expect(Math.max(...pas[0].lumieres), 'la ville est éteinte au début').toBe(0);
    expect(pas.some((p) => Math.min(...p.lumieres) === 1 && p.nuit[0] === 0 && p.nuit[1] === 0), `toute la ville allumée, avant la nuit : ${dit}`).toBe(true);
    // Jamais moins de lumières qu’avant, tant que la nuit n’est pas là.
    const avantLaNuit = pas.filter((p) => p.nuit[0] === 0);
    for (let i = 1; i < avantLaNuit.length; i++) expect(Math.min(...avantLaNuit[i].lumieres), dit).toBeGreaterThanOrEqual(Math.min(...avantLaNuit[i - 1].lumieres));
    expect(pas.some((p) => p.nuit[0] > 0.05 && p.nuit[0] < 0.95) || pas.some((p) => p.nuit[1] > 0.05 && p.nuit[1] < 0.95), `la nuit tombe peu à peu : ${dit}`).toBe(true);
    expect(pas.at(-1).bar, 'le bar est là à la fin').toBe(1);
    expect(pas.filter((p) => (1 - p.nuit[0]) * (1 - p.nuit[1]) > 0 && p.bar > 0), `jamais la ville et le bar ensemble : ${dit}`).toEqual([]);
  });
});

test.describe('ce que le navigateur dessine à chaque image', () => {
  test('aucun calque animé du récit n’est plus grand que deux écrans (1 920 × 1 080)', async ({ page }) => {
    await ouvrir(page, 1920, 1080);
    await allerAu(page, 0.35);
    const calques = await page.evaluate(() => {
      const soiree = document.querySelector('[data-soiree]');
      const boites = [];
      for (const a of soiree.getAnimations({ subtree: true })) {
        const cible = a.effect.target, pseudo = a.effect.pseudoElement;
        const s = getComputedStyle(cible, pseudo || null);
        boites.push({ quoi: `${cible.className || cible.tagName}${pseudo || ''}`, mpx: parseFloat(s.width) * parseFloat(s.height) / 1e6 });
      }
      // La caméra n’a pas de taille : ce qu’elle porte, si (la ville, et les deux voiles de nuit).
      const cite = document.querySelector('.cite');
      boites.push({ quoi: 'cite', mpx: cite.offsetWidth * cite.offsetHeight / 1e6 });
      for (const q of ['::before', '::after']) { const s = getComputedStyle(document.querySelector('.ciel__cam'), q); boites.push({ quoi: `voile ${q}`, mpx: parseFloat(s.width) * parseFloat(s.height) / 1e6 }); }
      return boites;
    });
    const ecran = (1920 * 1080) / 1e6;
    const trop = calques.filter((c) => c.mpx > 2 * ecran);
    expect(calques.length, 'des calques animés à regarder').toBeGreaterThan(10);
    expect(trop, 'plus grands que deux écrans (Mpx)').toEqual([]);
  });

  test('la lumière de la fenêtre est une image à plat : ni perspective, ni masque, ni flou à refaire à chaque image', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const demandes = [];
    page.on('request', (r) => { if (/lumiere-fenetre/.test(r.url())) demandes.push(new URL(r.url()).pathname); });
    await page.goto('/');
    await page.waitForTimeout(500);
    const lumiere = await page.evaluate(() => {
      const s = getComputedStyle(document.querySelector('.ici'), '::after');
      return { transform: s.transform, filtre: s.filter, masque: s.webkitMaskImage || s.maskImage, fond: s.backgroundImage, melange: s.mixBlendMode, opacite: s.opacity };
    });
    expect(lumiere.transform, 'pas de transformation 3D').toBe('none');
    expect(lumiere.filtre).toBe('none');
    expect(lumiere.masque).toBe('none');
    expect(lumiere.fond).toContain('/img/carton/lumiere-fenetre.webp');
    expect([lumiere.melange, lumiere.opacite], 'la même lumière : mélangée à la table, à 0,42').toEqual(['color-dodge', '0.42']);
    expect(demandes, 'demandée dès la tête (préchargée), une seule fois').toEqual(['/img/carton/lumiere-fenetre.webp']);
    expect(statSync(path.join(racine, 'img', 'carton', 'lumiere-fenetre.webp')).size, 'légère').toBeLessThanOrEqual(12 * 1024);
  });

  test('la lumière a son propre calque entre 900 et 1 920 px (premier écran fluide sur un portable), pas au-delà', async ({ page }) => {
    const calque = async (largeur, hauteur) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto('/');
      return page.evaluate(() => getComputedStyle(document.querySelector('.ici'), '::after').willChange);
    };
    expect(await calque(1366, 768), '1 366 px').toBe('transform');
    expect(await calque(1920, 1080), '1 920 px').toBe('transform');
    expect(await calque(2048, 1152), 'au-delà de 1 920 px, le calque coûte plus qu’il ne rend').toBe('auto');
    expect(await calque(2560, 1440)).toBe('auto');
  });

  test('le préchargement de la lumière ne vaut que pour l’ordinateur (900 px et plus) : le téléphone, même couché, ne le télécharge pas à l’avance', async ({ page }) => {
    await page.goto('/');
    const media = await page.evaluate(() => document.querySelector('link[rel=preload][href$="lumiere-fenetre.webp"]')?.getAttribute('media'));
    expect(media).toBe('(min-width: 900px)');
  });

  test('avec une barre de défilement visible, la lumière reste à sa place : elle suit la page, pas la fenêtre', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    // Le navigateur de test cache ses barres : la page se serre de 17 px, comme avec la barre d’un Windows (les « vw » restent ceux de la fenêtre).
    await page.evaluate(() => { document.documentElement.style.width = 'calc(100vw - 17px)'; });
    const m = await page.evaluate(() => {
      const ici = document.querySelector('.ici');
      return { page: ici.getBoundingClientRect().width, fenetre: innerWidth, gauche: parseFloat(getComputedStyle(ici, '::after').left) };
    });
    expect(m.fenetre - m.page, 'la barre prend de la place').toBeGreaterThan(10);
    // Le bord droit de la boîte d’origine : 3vw au-delà de la page ; la gauche : 44vw plus loin, moins 0,48068491 fois 44vw.
    const attendu = m.page + 0.03 * m.fenetre - 0.44 * m.fenetre * (1 + 0.48068491);
    expect(m.gauche).toBeCloseTo(attendu, 0);
  });

  test('au téléphone, rien ne change : pas de lumière de fenêtre, rien de plus à télécharger', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const demandes = [];
    page.on('request', (r) => { if (/lumiere-fenetre/.test(r.url())) demandes.push(r.url()); });
    await page.goto('/');
    await page.waitForTimeout(800);
    expect(demandes).toEqual([]);
    const bande = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.ici'), '::after'); return [s.backgroundImage.includes('lumiere'), s.mixBlendMode]; });
    expect(bande).toEqual([false, 'normal']);
  });

  test('la feuille dit la même place et la même taille que celles de la lumière d’origine (generateur/lumiere.mjs)', () => {
    // Le générateur refait la lumière à la main (3D, masque, flou) et en tire la place : la feuille doit la dire.
    expect(() => execFileSync(process.execPath, [path.join(racine, 'generateur', 'lumiere.mjs'), '--verifier'], { stdio: 'pipe', timeout: 60_000 })).not.toThrow();
  });
});

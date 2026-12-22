// Le bord des champs se voit (WCAG 2.2, 1.4.11 « contraste des éléments non textuels » : 3:1 au moins).
// Le champ de la liste d’attente de l’accueil est une ligne pour écrire, à l’encre sur le papier (22 décembre 2026 : plus de pilule) ;
// les champs de la sélection de la boutique ont un bord tout autour. Ce test calcule le contraste de ce bord, tel qu’il est peint,
// contre la surface qui entoure le champ. La ligne de l’accueil est posée sur un papier qui a son grain (une image), et la case à cocher
// est dessinée par le navigateur : pour elles, on lit les pixels.
import { test, expect } from '@playwright/test';
import { lireCouleur, poser, rapport } from './outils/contraste.mjs';

const SEUIL = 3;

// Les couleurs dont dépend chaque bord, lues dans la page : le bord, le fond du champ (et s’il passe sous le bord),
// puis les fonds des parents, du plus proche au premier opaque.
const lireLesCouleurs = (page, selecteur) => page.evaluate((sel) => [...document.querySelectorAll(sel)]
  .filter((e) => parseFloat(getComputedStyle(e).borderTopWidth) > 0)
  .map((e) => {
    const style = getComputedStyle(e);
    const parents = [];
    for (let n = e.parentElement; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage !== 'none') throw new Error(`${n.tagName}.${n.className} : fond en image, que ce test ne lit pas`);
      parents.push(s.backgroundColor);
      if (/^rgb\(/.test(s.backgroundColor)) break;
    }
    return { champ: e.id || e.className, bord: style.borderTopColor, fond: style.backgroundColor, clip: style.backgroundClip, parents };
  }), selecteur);

// Le bord peint = sa couleur posée sur le fond du champ (le fond passe sous le bord, sauf `background-clip` plus
// étroit), posé sur la surface qui entoure le champ.
const mesurerLesBords = async (page, selecteur) => (await lireLesCouleurs(page, selecteur)).map((champ) => {
  const couches = champ.parents.map(lireCouleur).filter((c) => c.a > 0);
  if (!couches.length || couches[couches.length - 1].a !== 1) throw new Error('aucun fond opaque derrière le champ');
  const dehors = couches.reverse().reduce((dessous, couche) => poser(couche, dessous));
  const fond = champ.clip === 'border-box' ? poser(lireCouleur(champ.fond), dehors) : dehors;
  return { champ: champ.champ, bord: champ.bord, rapport: rapport(poser(lireCouleur(champ.bord), fond), dehors) };
});

const ouvrirLaSelection = (page) => page.evaluate(() => document.querySelector('dialog.panier').showModal());

// Les pixels d’un petit rectangle de la page : [{ r, v, b, a }], ligne par ligne. Ils se lisent dans un onglet vierge : la politique de
// sécurité de la boutique refuse les images data: (et elle a raison).
const lirePixels = async (page, clip) => {
  const image = await page.screenshot({ clip });
  const vierge = await page.context().newPage();
  const { largeur, octets } = await vierge.evaluate(async (base64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${base64}`;
    await img.decode();
    const toile = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    const contexte = toile.getContext('2d');
    contexte.drawImage(img, 0, 0);
    return { largeur: img.width, octets: [...contexte.getImageData(0, 0, img.width, img.height).data] };
  }, image.toString('base64'));
  await vierge.close();
  const pixels = Array.from({ length: octets.length / 4 }, (_, i) => ({ r: octets[i * 4], v: octets[i * 4 + 1], b: octets[i * 4 + 2], a: 1 }));
  return { largeur, hauteur: pixels.length / largeur, pixels };
};

// Le meilleur contraste, sur la ligne médiane, entre la surface (le pixel de la marge) et les pixels du bord de la case.
const rapportDesPixelsDeLaCase = async (page) => {
  const boite = await page.locator('#panier-accord').boundingBox();
  const marge = 8;
  const { largeur, hauteur, pixels } = await lirePixels(page, { x: boite.x - marge, y: boite.y - marge, width: boite.width + 2 * marge, height: boite.height + 2 * marge });
  const pixel = (x) => pixels[Math.floor(hauteur / 2) * largeur + x];
  let meilleur = 1;
  for (let x = 1; x < marge + 4; x++) meilleur = Math.max(meilleur, rapport(pixel(x), pixel(0)));
  return meilleur;
};

// La ligne où l’on écrit : une colonne de pixels qui la traverse, près du bout droit du champ (où il n’y a pas de texte). Son contraste
// avec le papier des deux côtés, dessus et dessous : le plus faible des deux, au plus foncé de la ligne.
const rapportDesPixelsDeLaLigne = async (page, champ) => {
  // La feuille du récit arrive après le premier affichage et change ce qu’il y a au-dessus du champ : on le ramène sous les yeux jusqu’à
  // ce qu’il y reste, d’une image à l’autre.
  await expect.poll(async () => {
    await champ.scrollIntoViewIfNeeded();
    const [avant, apres] = [await champ.boundingBox(), await page.evaluate(() => new Promise((suite) => { setTimeout(suite, 150); })).then(() => champ.boundingBox())];
    return avant.y === apres.y && apres.y >= 0 && apres.y + apres.height + 8 <= page.viewportSize().height;
  }).toBe(true);
  const boite = await champ.boundingBox();
  const { largeur, hauteur, pixels } = await lirePixels(page, { x: Math.round(boite.x + boite.width - 10), y: Math.round(boite.y + boite.height - 12), width: 4, height: 20 });
  const colonne = Array.from({ length: hauteur }, (_, y) => pixels[y * largeur + 1]);
  return Math.max(...colonne.map((p) => Math.min(rapport(p, colonne[0]), rapport(p, colonne.at(-1)))));
};

test.describe('le bord des champs de la liste d’attente (accueil)', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  // À toutes les largeurs, une seule ligne pour écrire, de 2 px : ni bord ailleurs, ni pilule autour d’elle et de son bouton.
  for (const largeur of [320, 360, 559, 560, 1280]) {
    test(`à ${largeur} px : la ligne où l’on écrit son e-mail contraste 3:1 avec la page`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto('/');
      const champ = page.locator('.attente__champ');
      await expect(champ).toHaveCount(1);
      const traits = await page.locator('.attente__champ, .attente__ligne').evaluateAll((elements) => elements.map((e) => {
        const s = getComputedStyle(e);
        return [e.className, ...['Top', 'Right', 'Bottom', 'Left'].map((c) => (s[`border${c}Style`] === 'none' ? 0 : parseFloat(s[`border${c}Width`])))];
      }));
      expect(traits, 'seul le champ porte une ligne, dessous').toEqual([['attente__ligne', 0, 0, 0, 0], ['attente__champ', 0, 0, 2, 0]]);
      expect(await rapportDesPixelsDeLaLigne(page, champ)).toBeGreaterThanOrEqual(SEUIL);
    });
  }
});

test.describe('le bord des champs de la sélection (boutique)', () => {
  for (const largeur of [360, 1280]) {
    test(`à ${largeur} px : le bord de chaque champ contraste 3:1 avec le panneau`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto('/boutique.html');
      await ouvrirLaSelection(page);
      const bords = await mesurerLesBords(page, '.panier__champ');
      expect(bords.map((b) => b.champ)).toEqual(['panier-prenom', 'panier-mail']);
      for (const bord of bords) expect(bord.rapport, `${bord.champ} : bord ${bord.bord}`).toBeGreaterThanOrEqual(SEUIL);
    });
  }

  test('la case de consentement se détache du panneau : 3:1 au moins (pixels dessinés par le navigateur)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/boutique.html');
    await ouvrirLaSelection(page);
    expect(await rapportDesPixelsDeLaCase(page)).toBeGreaterThanOrEqual(SEUIL);
  });
});

// Le formulaire de la page des bars reprend .panier__champ et pose un bord à 0,34 de blanc sur sa carte de verre.
// Le fond de nuit de .panier__champ s’arrête au bord (background-clip) : sans cela, il tirerait le bord peint à
// 2,6:1. Ce test lit le bord tel qu’il est peint, pour qu’un retour en arrière échoue.
test.describe('le bord des champs du formulaire des bars', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  for (const largeur of [360, 1280]) {
    test(`à ${largeur} px : le bord de chacun des quatre champs contraste 3:1 avec la carte`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto('/pour-les-bars.html');
      const bords = await mesurerLesBords(page, '.formulaire .panier__champ');
      expect(bords.map((b) => b.champ)).toEqual(['demande-bar', 'demande-nom', 'demande-email', 'demande-ville']);
      for (const bord of bords) expect(bord.rapport, `${bord.champ} : bord ${bord.bord}`).toBeGreaterThanOrEqual(SEUIL);
    });
  }
});

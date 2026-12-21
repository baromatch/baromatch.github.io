// L’encodeur JPEG des affiches partagées (generateur/images/jpeg.mjs), écrit avec Node seul : chaque fichier est décodé
// ici par Chromium, comme le fera le téléphone de celui qui reçoit le lien, et comparé aux pixels de départ. Un JPEG de
// base (SOF0), que tout lecteur connaît ; les mêmes pixels donnent les mêmes octets ; un poids demandé est tenu.
import { test, expect } from '@playwright/test';
import { jpeg, jpegSousLePoids } from '../generateur/images/jpeg.mjs';

// Des pixels (rouge, vert, bleu, opacité) faits par une fonction de x et y.
const pixels = (largeur, hauteur, couleur) => {
  const rgba = Buffer.alloc(largeur * hauteur * 4);
  for (let y = 0; y < hauteur; y += 1) for (let x = 0; x < largeur; x += 1) rgba.set([...couleur(x, y), 255], (y * largeur + x) * 4);
  return rgba;
};

// Le fichier, décodé par le navigateur : ses dimensions et ses pixels.
const decoder = async (page, octets) => {
  const lu = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${base64}`;
    await image.decode();
    const toile = document.createElement('canvas');
    toile.width = image.naturalWidth;
    toile.height = image.naturalHeight;
    const encre = toile.getContext('2d', { willReadFrequently: true });
    encre.drawImage(image, 0, 0);
    const { data } = encre.getImageData(0, 0, toile.width, toile.height);
    let binaire = '';
    for (let i = 0; i < data.length; i += 32768) binaire += String.fromCharCode(...data.subarray(i, i + 32768));
    return { largeur: toile.width, hauteur: toile.height, base64: btoa(binaire) };
  }, octets.toString('base64'));
  return { largeur: lu.largeur, hauteur: lu.hauteur, rgba: Buffer.from(lu.base64, 'base64') };
};

// L’écart moyen et l’écart le plus grand entre deux images, sur leurs trois couleurs.
const ecarts = (a, b) => {
  let somme = 0;
  let max = 0;
  for (let i = 0; i < a.length; i += 1) {
    if (i % 4 === 3) continue;
    const d = Math.abs(a[i] - b[i]);
    somme += d;
    if (d > max) max = d;
  }
  return { moyen: somme / (a.length * 0.75), max };
};

// Les segments du fichier, dans l’ordre, jusqu’aux données (SOS) : leur marqueur et leur contenu.
const segments = (octets) => {
  const lus = [];
  let i = 2;
  while (i < octets.length) {
    expect(octets[i]).toBe(0xff);
    const marqueur = octets[i + 1];
    const longueur = octets.readUInt16BE(i + 2);
    lus.push({ marqueur, contenu: octets.subarray(i + 4, i + 2 + longueur) });
    if (marqueur === 0xda) break;
    i += 2 + longueur;
  }
  return lus;
};

// Une image qui ressemble à une affiche : un dégradé sombre, un aplat rouge, un aplat bleu, des lettres blanches (des
// barres de 3 px), une photo (un grain régulier).
const AFFICHE = (x, y) => {
  if (x > 40 && x < 100 && y > 20 && y < 60 && x % 9 < 3) return [247, 247, 249];
  if (x > 110 && y < 40) return [218, 41, 28];
  if (x > 110 && y >= 40 && y < 80) return [0, 65, 112];
  return [20 + Math.round(x / 6), 12 + Math.round(y / 12), 8 + ((x * 7 + y * 13) % 5)];
};

test.describe('l’encodeur JPEG des affiches', () => {
  for (const [couleurs, attendu] of [['444', { composantes: 0x11, moyen: 1.6 }], ['420', { composantes: 0x22, moyen: 3 }]]) {
    test(`${couleurs.split('').join(':')} : décodé par Chromium, l’image est la même à l’œil, à toute dimension`, async ({ page }) => {
      for (const [largeur, hauteur] of [[160, 96], [37, 23], [8, 8], [1, 1], [17, 64]]) {
        const depart = pixels(largeur, hauteur, AFFICHE);
        const fichier = jpeg(depart, largeur, hauteur, { qualite: 92, couleurs });
        const lu = await decoder(page, fichier);
        expect([lu.largeur, lu.hauteur]).toEqual([largeur, hauteur]);
        const { moyen } = ecarts(depart, lu.rgba);
        expect(moyen, `${largeur} × ${hauteur}`).toBeLessThan(attendu.moyen);
      }
      const [app0, dqt, sof, dht, sos] = ['JFIF', null, null, null, null].map((_, i) => segments(jpeg(pixels(16, 16, AFFICHE), 16, 16, { couleurs }))[i]);
      expect([app0.marqueur, dqt.marqueur, sof.marqueur, dht.marqueur, sos.marqueur]).toEqual([0xe0, 0xdb, 0xc0, 0xc4, 0xda]);
      expect(app0.contenu.toString('latin1', 0, 5)).toBe('JFIF\0');
      // Trois couleurs, 8 bits ; la finesse de la première dit si les couleurs sont réduites de moitié.
      expect([sof.contenu[0], sof.contenu[5], sof.contenu[7]]).toEqual([8, 3, attendu.composantes]);
    });
  }

  test('la transformée est juste : à la qualité 100, n’importe quelle image revient à trois unités près, pixel par pixel', async ({ page }) => {
    // Un bruit (toujours le même) : chaque coefficient d’un bloc y compte, une seule constante fausse s’y verrait.
    let graine = 7;
    const hasard = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
    const grain = pixels(64, 48, () => { const l = 60 + hasard() * 130; return [l + hasard() * 30, l, l - hasard() * 30].map(Math.round); });
    const { moyen, max } = ecarts(grain, (await decoder(page, jpeg(grain, 64, 48, { qualite: 100 }))).rgba);
    expect(max).toBeLessThanOrEqual(3);
    expect(moyen).toBeLessThan(0.6);
  });

  test('un aplat garde sa couleur, à une unité près ; une lettre blanche sur la nuit reste blanche, et la nuit reste la nuit autour d’elle', async ({ page }) => {
    for (const couleur of [[0, 0, 0], [255, 255, 255], [218, 41, 28], [255, 209, 0], [0, 65, 112], [233, 223, 200]]) {
      const depart = pixels(48, 48, () => couleur);
      const { max } = ecarts(depart, (await decoder(page, jpeg(depart, 48, 48, { qualite: 90 }))).rgba);
      expect(max, couleur.join()).toBeLessThanOrEqual(2);
    }
    // Une jambe de lettre de 24 px : au milieu, le blanc ; à 9 px d’elle (un autre bloc), la nuit. À la qualité des
    // affiches (la lumière à 82, les couleurs à 60).
    const lettre = pixels(80, 48, (x) => (x >= 32 && x < 56 ? [247, 247, 249] : [10, 11, 16]));
    const lu = (await decoder(page, jpeg(lettre, 80, 48, { qualite: 82, qualiteDesCouleurs: 60 }))).rgba;
    const pixel = (x, y) => [...lu.subarray((y * 80 + x) * 4, (y * 80 + x) * 4 + 3)];
    for (const x of [36, 44, 52]) for (const v of pixel(x, 24)) expect(v).toBeGreaterThanOrEqual(240);
    for (const x of [4, 23, 65, 76]) for (const v of pixel(x, 24)) expect(v).toBeLessThanOrEqual(22);
  });

  test('les mêmes pixels donnent les mêmes octets ; une qualité plus basse pèse moins ; un poids demandé est tenu, à la meilleure qualité qui y entre', () => {
    const largeur = 400;
    const hauteur = 210;
    const depart = pixels(largeur, hauteur, (x, y) => AFFICHE(x % 160, y % 96));
    expect(jpeg(depart, largeur, hauteur).equals(jpeg(Buffer.from(depart), largeur, hauteur))).toBe(true);
    const poids = [95, 85, 70, 50].map((qualite) => jpeg(depart, largeur, hauteur, { qualite }).length);
    expect([...poids].sort((a, b) => b - a)).toEqual(poids);
    expect(new Set(poids).size).toBe(4);
    // Sous le poids demandé : la première qualité quand elle y entre, sinon la suivante, jusqu’à la dernière.
    expect(jpegSousLePoids(depart, largeur, hauteur, { poids: poids[0] + 1, qualites: [95, 85, 70, 50] }).length).toBe(poids[0]);
    expect(jpegSousLePoids(depart, largeur, hauteur, { poids: poids[1] + 1, qualites: [95, 85, 70, 50] }).length).toBe(poids[1]);
    expect(jpegSousLePoids(depart, largeur, hauteur, { poids: 10, qualites: [95, 85, 70, 50] }).length).toBe(poids[3]);
    // Les couleurs à une qualité plus basse que la lumière : plus léger que tout à la même, plus lourd que tout plus bas.
    const mixte = jpeg(depart, largeur, hauteur, { qualite: 85, qualiteDesCouleurs: 50 }).length;
    expect(mixte).toBeLessThan(poids[1]);
    expect(mixte).toBeGreaterThan(poids[3]);
    // Ce qu’on ne sait pas écrire est refusé, jamais un fichier faux.
    expect(() => jpeg(depart, largeur, hauteur + 1)).toThrow(/pixels/);
    expect(() => jpeg(depart, largeur, hauteur, { couleurs: '411' })).toThrow(/couleurs/);
  });
});

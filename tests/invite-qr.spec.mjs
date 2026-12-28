// Le QR de la porte (invite-qr.mjs) : les six chiffres de l’invité, et eux seuls, dessinés par la page sans réseau ni bibliothèque.
// Chaque dessin est relu par un vrai lecteur de QR (jsQR), même taché.
import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { matriceDuCode, traceDuCode } from '../invite-qr.mjs';

const jsQR = createRequire(import.meta.url)('jsqr');
const PX = 6;
const MARGE = 4;

// La matrice peinte en noir sur blanc, 6 px par module, avec la marge blanche que demande la norme.
const peindre = (matrice, cacher = () => false) => {
  const cote = (matrice.length + 2 * MARGE) * PX;
  const pixels = new Uint8ClampedArray(cote * cote * 4).fill(255);
  for (let y = 0; y < cote; y++) {
    for (let x = 0; x < cote; x++) {
      const [ligne, colonne] = [Math.floor(y / PX) - MARGE, Math.floor(x / PX) - MARGE];
      const noir = matrice[ligne]?.[colonne] === true;
      const valeur = cacher(ligne, colonne) ? 128 : noir ? 0 : 255;
      const i = (y * cote + x) * 4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = valeur;
    }
  }
  return { pixels, cote };
};
const lire = (matrice, cacher) => { const { pixels, cote } = peindre(matrice, cacher); return jsQR(pixels, cote, cote)?.data ?? null; };

test('400 codes tirés de tout l’éventail, et les plus bizarres : chacun se relit, chiffre pour chiffre', () => {
  const codes = ['000000', '000001', '100000', '999999', '012345', '482913', ...Array.from({ length: 400 }, (_, i) => String((i * 2503 + 17) % 1_000_000).padStart(6, '0'))];
  for (const code of codes) expect(lire(matriceDuCode(code)), code).toBe(code);
});

test('le plus petit QR qui existe (21 modules) : les plus gros carrés pour un écran mouillé, dans le noir', () => {
  const matrice = matriceDuCode('446894');
  expect(matrice).toHaveLength(21);
  for (const ligne of matrice) expect(ligne).toHaveLength(21);
});

test('une goutte de pluie sur trois modules de côté : il se lit encore (correction d’erreur la plus forte)', () => {
  const matrice = matriceDuCode('446894');
  for (const [l, c] of [[10, 10], [16, 14], [12, 17], [9, 11]]) {
    expect(lire(matrice, (ligne, colonne) => ligne >= l && ligne < l + 3 && colonne >= c && colonne < c + 3), `tache en ${l}, ${c}`).toBe('446894');
  }
});

test('autre chose que six chiffres : pas de QR plutôt qu’un faux', () => {
  for (const faux of ['', '12345', '1234567', '12a456', null, undefined, 123456]) expect(matriceDuCode(faux), String(faux)).toBeNull();
});

test('le tracé SVG dit la même chose que la matrice', () => {
  const matrice = matriceDuCode('446894');
  const relue = matrice.map((ligne) => ligne.map(() => false));
  for (const [, x, y, l] of traceDuCode(matrice).matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let i = 0; i < Number(l); i++) relue[Number(y)][Number(x) + i] = true;
  expect(relue).toEqual(matrice);
});

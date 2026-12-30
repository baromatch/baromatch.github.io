// Le contrôle de la page à coller voit chaque faute (outils/cadre-a-coller.mjs) : une bonne page passe, chaque page gâtée est nommée.
import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { fautesDeLaLigne, fautesDuCadre } from './outils/cadre-a-coller.mjs';

// Un texte long que gzip ne réduit pas, le même à chaque fois : il entre dans le nom de l’essai.
const LOURD = Array.from({ length: 200 }, (_, i) => createHash('sha512').update(String(i)).digest('base64')).join('');
const BONNE = '<!doctype html><html lang="fr"><head><meta name="robots" content="noindex"><link rel="canonical" href="https://baromatch.fr/x/"><style>@font-face{src:url(data:font/woff2;base64,AA)}</style></head><body><p>À l’heure de Paris</p><a href="https://baromatch.fr/" target="_blank" rel="noopener">Baromatch</a></body></html>';
const LIGNE = '<iframe src="https://baromatch.fr/x/" title="Les matchs du week-end" loading="lazy"></iframe><p>Préparé par <a href="https://baromatch.fr/" rel="nofollow">Baromatch</a></p>';

test('la bonne page et la bonne ligne passent', () => {
  expect(fautesDuCadre(BONNE)).toEqual([]);
  expect(fautesDeLaLigne(LIGNE)).toEqual([]);
});

for (const [faute, de, vers] of [
  ['trop lourde', '<p>', `<p>${LOURD}`], ['un script', '</body>', '<script src="/a.js"></script></body>'],
  ['un geste', '<p>', '<p onclick="a()">'], ['un cookie', '</head>', '<meta http-equiv="set-cookie" content="a=1"></head>'],
  ['un fichier', '<p>', '<img src="/logo.png" alt=""><p>'], ['un fichier', '</head>', '<link rel="stylesheet" href="https://ailleurs.test/a.css"></head>'],
  ['un style', '</style>', 'body{background:url(/a.png)}</style>'], ['ouverte aux moteurs', 'noindex', 'index'], ['sa langue', ' lang="fr"', ''],
  ['« heure de Paris »', 'À l’heure de Paris', 'Ce soir'], ['un lien qui s’ouvre dans le cadre', ' target="_blank"', ''],
]) test(`la page gâtée est vue : ${faute} (${vers.slice(0, 30)})`, () => {
  expect(BONNE).toContain(de);
  expect(fautesDuCadre(BONNE.replace(de, vers)).join(' | ')).toContain(faute);
});

for (const [faute, de, vers] of [
  ['plus d’une ligne', '</iframe>', '</iframe>\n'], ['un script', '<p>', '<script></script><p>'], ['pas de cadre', '<iframe', '<div'],
  ['ne vient pas de baromatch.fr', 'src="https://baromatch.fr', 'src="https://ailleurs.test'], ['pas de nom', ' title="Les matchs du week-end"', ''],
  ['avant d’être vu', ' loading="lazy"', ''], ['il en faut un', '<p>Préparé par <a href="https://baromatch.fr/" rel="nofollow">Baromatch</a></p>', ''],
  ['nofollow', ' rel="nofollow"', ''], ['notre seul nom', '>Baromatch<', '>matchs du week-end à la télé<'], ['caché', '<p>', '<p style="display:none">'],
]) test(`la ligne gâtée est vue : ${faute}`, () => {
  expect(LIGNE).toContain(de);
  expect(fautesDeLaLigne(LIGNE.replace(de, vers)).join(' | ')).toContain(faute);
});

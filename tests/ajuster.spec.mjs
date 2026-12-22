// Un titre d’affiche tient la largeur (generateur/ajuster.mjs, carton.css) : la longueur d’une ligne se calcule à la fabrication avec
// les avances de la police du titre, et chaque nom de club des listes réelles, « PSG » comme « Real Racing Club de Santander », s’y
// écrit au plus grand, sans jamais sortir de son cadre, texte agrandi compris.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { APPROCHE, classesDeLaLigne, couperEnDeux, largeurDAffiche } from '../generateur/ajuster.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { preparer } from '../generateur/donnees.mjs';
import { racine } from './outils/environnement.mjs';

const listes = JSON.parse(readFileSync(path.join(racine, 'tests', 'donnees', 'semaine-reelle.json'), 'utf8'));
const { matchs } = preparer(listes, { maintenant: Date.parse('2026-12-21T15:30:00Z'), ...chargerLeContenu(racine) });
const NOMS = [...new Set(matchs.flatMap((m) => [m.domicile.court, m.exterieur.court]))];
const CARTON = readFileSync(path.join(racine, 'carton.css'), 'utf8');

test('la coupe d’un long nom : équilibrée, jamais après « de », « & » ou « 1. », ni devant un nombre seul', () => {
  expect(couperEnDeux('PSG')).toEqual(['PSG']);
  expect(couperEnDeux('Como 1907')).toEqual(['Como 1907']);
  expect(couperEnDeux('1. Union Berlin')).toEqual(['1. Union', 'Berlin']);
  expect(couperEnDeux('Real Racing Club de Santander')).toEqual(['Real Racing Club', 'de Santander']);
  expect(couperEnDeux('La Saint-Pierre de Milizac')).toEqual(['La Saint-Pierre', 'de Milizac']);
  expect(couperEnDeux('Brighton & Hove Albion')).toEqual(['Brighton', '& Hove Albion']);
  for (const nom of NOMS) expect(couperEnDeux(nom).join(' '), nom).toBe(nom);
});

test('les classes d’une ligne sont toutes dans carton.css, et l’approche des titres est celle du calcul', () => {
  const connues = new Set([...CARTON.matchAll(/\.([uvd]\d+) ?\{/g)].map((m) => m[1]));
  for (const nom of [...NOMS, 'Où regarder le match', 'Les matchs de la semaine']) {
    for (const classe of classesDeLaLigne(nom).split(' ').slice(1)) expect(connues.has(classe), `${nom} : ${classe}`).toBe(true);
  }
  expect(CARTON).toMatch(new RegExp(`\\.aj \\{[^}]*letter-spacing: -${String(APPROCHE)}em`));
});

test('la longueur calculée est celle de la police servie : chaque nom de club, à 6 % près, jamais plus court que le vrai', async ({ page }) => {
  await page.goto('/cgu.html');
  const vrais = await page.evaluate(async ({ noms, approche }) => {
    const s = document.createElement('span');
    s.style.cssText = `position:absolute;white-space:pre;font-weight:800;font-stretch:78%;font-variation-settings:"opsz" 96;font-size:1000px;letter-spacing:-${approche}em`;
    document.body.append(s);
    s.textContent = noms.join('');
    await document.fonts.load('800 20px "Bricolage Grotesque"', s.textContent);
    await document.fonts.ready;
    return noms.map((nom) => { s.textContent = nom; return s.getBoundingClientRect().width / 1000; });
  }, { noms: NOMS, approche: APPROCHE });
  const ecarts = NOMS.map((nom, i) => [nom, largeurDAffiche(nom) / vrais[i]]);
  expect(ecarts.filter(([, r]) => r < 0.995 || r > 1.06).map(([nom, r]) => `${nom} : ${r.toFixed(3)}`)).toEqual([]);
});

for (const [largeur, taille] of [[320, 100], [320, 200], [390, 100], [390, 200], [1440, 100]]) {
  test(`à ${largeur} px, texte à ${taille} % : chaque nom remplit la largeur sans en sortir ni couper un mot`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 });
    await page.goto('/cgu.html');
    const lu = await page.evaluate(async ({ noms, css, taille: t }) => {
      const feuille = new CSSStyleSheet();
      feuille.replaceSync(css);
      document.adoptedStyleSheets = [feuille];
      document.documentElement.style.fontSize = `${t}%`;
      const main = document.querySelector('main');
      main.innerHTML = noms.map(([, classes], i) => `<div class="titre page"><p class="titre__h"><span class="${classes}" data-i="${i}"></span></p></div>`).join('');
      await document.fonts.ready;
      const dehors = []; const parts = [];
      for (const span of main.querySelectorAll('span')) {
        const [nom] = noms[Number(span.dataset.i)];
        span.textContent = nom;
        const cadre = span.parentElement.getBoundingClientRect();
        const texte = document.createRange();
        texte.selectNodeContents(span);
        const boite = texte.getBoundingClientRect();
        if (boite.right > cadre.right + 0.5 || boite.left < cadre.left - 0.5) dehors.push(`${nom} : ${Math.round(boite.width)} px pour ${Math.round(cadre.width)}`);
        // Un nom composé peut passer à la ligne après son trait d’union, comme dans un livre ; jamais ailleurs.
        for (const mot of nom.matchAll(/[^\s-]+-?/g)) {
          const r = document.createRange();
          r.setStart(span.firstChild, mot.index);
          r.setEnd(span.firstChild, mot.index + mot[0].length);
          if (new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size > 1) dehors.push(`${nom} : « ${mot[0]} » coupé`);
        }
        // Remplit la largeur, ou tient sa plus grande taille (« OL »), ou sa plus petite (un nom de trente signes sur un petit téléphone).
        const px = parseFloat(getComputedStyle(span).fontSize);
        if (px < cadre.width - 1 && px > 36.5) parts.push([nom, boite.width / cadre.width]);
      }
      return { dehors, parts, defile: document.documentElement.scrollWidth > document.documentElement.clientWidth };
    }, { noms: NOMS.map((n) => [n, classesDeLaLigne(n)]), css: CARTON, taille });
    expect(lu.dehors).toEqual([]);
    expect(lu.defile).toBe(false);
    expect(lu.parts.length).toBeGreaterThan(NOMS.length * 0.6);
    if (taille === 100) expect(lu.parts.filter(([, p]) => p < 0.86).map(([nom, p]) => `${nom} : ${p.toFixed(2)}`)).toEqual([]);
  });
}

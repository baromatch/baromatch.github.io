// Paris sur la page d’un match (generateur/plan-de-carton.mjs, villeDuMatch), en carton, posé sur la table entre deux feuilles : les vingt
// arrondissements, éteints tant qu’aucun bar ne l’annonce, avec sa phrase et la porte du patron. La ville entière est un seul lien, vers la
// page de Paris ; la pièce sous le doigt ou la souris se lève. Il s’allume, en crème, là où un bar publié annonce CE match, et pour aucune
// autre raison. Rien d’une démo, rien d’ambre, aucun nom de bar, aucune adresse.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple, contenuDuScenario } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { texteVisible } from '../generateur/controle.mjs';

const SCENARIO = path.join(racine, 'tests', 'donnees', 'scenario.json');
const VENDREDI = Date.parse('2026-10-23T08:00:00Z');
const fabriquer = (contenu) => construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu });
const css = readFileSync(path.join(racine, 'match.css'), 'utf8');
const PHRASE = 'Paris s’allume quand un bar annonce ce match. Tu tiens un bar ? Allume le tien.';
const NOMS = ['1er', ...Array.from({ length: 19 }, (_, i) => `${i + 2}e`)];

const luminance = ([r, g, b]) => { const [x, y, z] = [r, g, b].map((v) => v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * x + 0.7152 * y + 0.0722 * z; };
const rvb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const contraste = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const figureDe = (html) => /<figure class="reperage reperage--(\w+)">[\s\S]*?<\/figure>/.exec(html);
// Le texte visible d’un morceau de page (controle.mjs lit une page entière, son <body>).
const dit = (morceau) => texteVisible(`<body>${morceau}</body>`).trim();
// Les numéros écrits, « 18 » et son petit « e » ; ceux des pièces allumées ; les liens de la ville : où ils mènent, et ce qu’ils disent.
const nomsDe = (figure) => [...figure.matchAll(/<text x="[\d.]+" y="[\d.]+" font-size="[\d.]+">(\d+)<tspan[^>]*>(er|e)<\/tspan><\/text>/g)].map((m) => m[1] + m[2]);
const allumesDe = (figure) => [...figure.matchAll(/<g class="allume"><use href="#p(\d+)"\/><g><path id="p\1" d="[^"]+"\/><text[^>]*>(\1)<tspan[^>]*>(er|e)<\/tspan>/g)].map((m) => m[2] + m[3]);
const liensDe = (morceau) => [...morceau.matchAll(/<a\b[^>]*? href="([^"]+)"[^>]*>/g)].map((m) => [m[1], m[0].match(/ aria-label="([^"]+)"/)?.[1] ?? null]);
const LA_VILLE = ['/regarder-le-match/paris/', 'Plan de Paris, par arrondissement'];

test('sans bar publié : chaque match qui se joue porte le plan éteint, sous « Pas encore de bar pour ce match »', async () => {
  const site = await fabriquer(chargerLeContenu(racine));
  const matchs = site.pages.filter((p) => p.type === 'match' && !p.horsPlan);
  expect(matchs.length).toBeGreaterThan(5);
  for (const p of matchs) {
    const bloc = /<section class="[^"]*\bregarder-premiers"[\s\S]*?<\/section>/.exec(p.contenu)?.[0];
    expect(bloc, p.chemin).toBeTruthy();
    expect(p.contenu.match(/class="reperage /g), p.chemin).toHaveLength(1);
    const [figure, etat] = figureDe(bloc);
    expect(etat, p.chemin).toBe('eteint');
    // Sous le titre et le fait ; la phrase vraie en légende.
    expect(bloc, p.chemin).toMatch(/<h2 id="titre-premiers">Pas encore de bar pour ce match<\/h2>\n<p class="chap__intro">Baromatch cherche ses premiers bars à Paris\.<\/p>/);
    expect(bloc.indexOf('Baromatch cherche ses premiers bars à Paris.'), p.chemin).toBeLessThan(bloc.indexOf(figure));
    expect(dit(/<figcaption>[\s\S]*?<\/figcaption>/.exec(figure)[0]), p.chemin).toBe(PHRASE);
    // Éteint : aucun arrondissement allumé, les vingt noms écrits, aucun style en ligne.
    expect(figure, p.chemin).not.toMatch(/class="allume"|plan__demo|\sstyle=/);
    expect(nomsDe(figure), p.chemin).toEqual(NOMS);
    // Un seul lien pour toute la ville, vers la page de Paris ; la porte du patron, à « Pour les bars ». La photo n’a pas de texte, ni de
    // saut quand elle arrive ; le dessin se tait, son lien dit ce qu’il est.
    expect(liensDe(figure), p.chemin).toEqual([LA_VILLE, ['/pour-les-bars.html', null]]);
    expect(figure, p.chemin).toMatch(/<svg viewBox="[^"]+" aria-hidden="true" focusable="false">/);
    expect(figure, p.chemin).toMatch(/<figcaption>[^<]* <a href="\/pour-les-bars\.html">/);
    expect(figure, p.chemin).toMatch(/<img src="\/img\/carton\/ville\.webp" width="\d+" height="\d+" alt="" loading="lazy" decoding="async">/);
    // « Pas encore de bar » : au premier écran, puis en titre de ce chapitre ; nulle part ailleurs.
    expect(texteVisible(p.contenu).match(/Aucun bar ne l’annonce|Pas encore de bar/g), p.chemin).toHaveLength(2);
    expect(p.contenu.replace(/\u00A0/g, ' '), p.chemin).toContain('<p class="scene__verite">Pas encore de bar pour ce match. <a class="scene__aide" href="/trouver-un-bar-qui-diffuse-le-match.html">Comment en trouver un ?</a></p>');
    expect(dit(bloc), p.chemin).not.toMatch(/Dès qu’un bar annonce ce match, il s’affiche ici/);
    // Aucun ambre dans le dessin : l’ambre est pour l’action du visiteur, et le plan n’en est pas une.
    expect(figure, p.chemin).not.toMatch(/FFB13D|amber|ambre/i);
  }
});

test('un match que personne ne joue plus (reporté, annulé), la semaine, un club, une ville : aucun plan éteint ; une page en anglais n’a jamais sa phrase française', async () => {
  const site = await fabriquer(chargerLeContenu(racine));
  for (const p of site.pages) {
    if (p.type === 'match' && !p.horsPlan) continue;
    if (p.chemin.startsWith('/en/matches/')) expect(texteVisible(p.contenu), p.chemin).not.toMatch(/Plan de Paris|Allume le tien/);
    else expect(p.contenu, p.chemin).not.toContain('reperage--eteint');
  }
});

test('avec de vrais bars publiés : s’allument les arrondissements des bars qui annoncent ce match, et eux seuls ; aucun nom de bar, aucune adresse', async () => {
  const site = await fabriquer(contenuDuScenario());
  const avecBars = site.pages.filter((p) => p.type === 'match' && p.barsNommes?.length);
  expect(avecBars.length).toBeGreaterThan(0);
  let allumes = 0;
  for (const p of avecBars) {
    expect(p.contenu, p.chemin).not.toContain('reperage--eteint');
    const paris = [...new Set(p.partage.soirees.map((s) => s.bar).filter((b) => b.ville.cle === 'paris' && b.arrondissement).map((b) => b.arrondissement.numero))].sort((a, b) => a - b);
    const trouve = figureDe(p.contenu);
    if (p.horsPlan || !paris.length) { expect(trouve, p.chemin).toBeNull(); continue; }
    allumes += 1;
    const [figure, etat] = trouve;
    expect(etat, p.chemin).toBe('allume');
    expect(allumesDe(figure), p.chemin).toEqual(paris.map((n) => NOMS[n - 1]));
    expect(figure.match(/class="allume"/g), p.chemin).toHaveLength(paris.length);
    expect(nomsDe(figure), p.chemin).toEqual(NOMS);
    expect(liensDe(figure), p.chemin).toEqual([LA_VILLE]);
    expect(dit(/<figcaption>[\s\S]*?<\/figcaption>/.exec(figure)[0]), p.chemin).toBe(paris.length === 1 ? 'Allumé : celui où un bar annonce ce match.' : 'Allumés : ceux où un bar annonce ce match.');
    for (const { bar } of p.partage.soirees) expect(dit(figure), p.chemin).not.toContain(bar.nom);
    expect(figure, p.chemin).not.toMatch(/750\d\d|\bRue\b|FFB13D/i);
  }
  expect(allumes).toBeGreaterThan(0);
});

test('un arrondissement allumé se lit : 4,5 contre 1 au moins, en crème, jamais en ambre', () => {
  const crème = /\.reperage \.allume path \{[^}]*fill: (#[0-9A-Fa-f]{6})/.exec(css)?.[1];
  const nom = /\.reperage \.allume text \{[^}]*fill: (#[0-9A-Fa-f]{6})/.exec(css)?.[1];
  expect(contraste(rvb(crème), rvb(nom))).toBeGreaterThanOrEqual(4.5);
  expect(css.match(/\.reperage[^{]*\{[^}]*\}/g).join(' ')).not.toMatch(/FFB13D|--ambre/i);
});

// Vu sur GitHub le 22 décembre 2026 : à l’ordinateur, la ville n’avait aucune taille (0 × 0) tant que son image n’était pas arrivée.
test('la ville a sa place avant son image : rien ne bouge quand elle arrive, au téléphone comme à l’ordinateur', async ({ page, baseURL }) => {
  const site = await fabriquer(chargerLeContenu(racine));
  const { contenu } = site.pages.find((p) => p.type === 'match' && !p.horsPlan);
  await page.route((adresse) => adresse.pathname === '/essai-ville/', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: contenu }));
  for (const [largeur, hauteur, moins] of [[390, 844, 300], [1280, 720, 440]]) {
    const retenues = [];
    await page.route('**/img/carton/ville.*', (route) => { retenues.push(route); });
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto(`${baseURL}/essai-ville/`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.fonts.ready.then(() => {}));
    const lire = () => page.evaluate(() => ['.reperage__ville', '.reperage'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
    await page.locator('.reperage').scrollIntoViewIfNeeded();
    await expect.poll(() => retenues.length, 'l’image est demandée').toBeGreaterThan(0);
    const avant = await lire();
    expect(avant[0][0], `${largeur} px : sa largeur, avant l’image`).toBeGreaterThanOrEqual(moins);
    expect(avant[0][1], `${largeur} px : sa hauteur, avant l’image`).toBeGreaterThanOrEqual(moins * 0.8);
    for (const route of retenues) await route.continue();
    await expect.poll(() => page.locator('.reperage__ville img').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
    // Un pixel d’arrondi au plus : les deux formats de l’image ont des proportions égales à un demi-millième près.
    const apres = (await lire()).flat();
    for (const [i, v] of avant.flat().entries()) expect(Math.abs(apres[i] - v), `${largeur} px : elle arrive, rien ne bouge (${avant} → ${apres})`).toBeLessThanOrEqual(1);
    await page.unroute('**/img/carton/ville.*');
  }
});

test('éteint, les vingt noms se lisent sur la photo : 4,5 contre 1 au moins, au téléphone et à l’ordinateur', async ({ page }) => {
  test.setTimeout(90_000);
  const dossier = mkdtempSync(path.join(tmpdir(), 'plan-eteint-'));
  await construireLeSiteDExemple(dossier, { source: `scenario:${SCENARIO}`, maintenant: VENDREDI, contenu: chargerLeContenu(racine), rendu: null });
  const port = await new Promise((resoudre) => { const sonde = createServer(); sonde.listen(0, '127.0.0.1', () => { const { port: libre } = sonde.address(); sonde.close(() => resoudre(libre)); }); });
  const serveur = await demarrerServeur(port, -1, { dossier });
  try {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${serveur.adresse}/matchs/psg-ol-2026-10-25/`);
      const ville = page.locator('.reperage__ville');
      await ville.scrollIntoViewIfNeeded();
      await expect.poll(() => ville.locator('img').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
      const encre = await ville.locator('text').first().evaluate((t) => getComputedStyle(t).fill.match(/\d+/g).slice(0, 3).map(Number));
      const boites = await ville.evaluate((v) => { const o = v.getBoundingClientRect(); return [...v.querySelectorAll('text')].map((t) => { const r = t.getBoundingClientRect(); return { nom: t.textContent, x: r.x - o.x, y: r.y - o.y, l: r.width, h: r.height }; }); });
      expect(boites.map((b) => b.nom)).toEqual(NOMS);
      // Sans les noms, la photo seule sous chacun : le point le plus clair compte.
      await ville.locator('svg').evaluate((s) => { s.style.visibility = 'hidden'; });
      const image = (await ville.screenshot()).toString('base64');
      const fonds = await page.evaluate(async ([png, liste]) => {
        const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: 'image/png' }));
        const toile = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height }).getContext('2d');
        toile.drawImage(bitmap, 0, 0);
        return liste.map(({ nom, x, y, l, h }) => {
          const { data } = toile.getImageData(Math.round(x), Math.round(y), Math.max(1, Math.round(l)), Math.max(1, Math.round(h)));
          let clair = [0, 0, 0];
          for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > clair[0] + clair[1] + clair[2]) clair = [data[i], data[i + 1], data[i + 2]];
          return { nom, clair };
        });
      }, [image, boites]);
      for (const { nom, clair } of fonds) expect(contraste(encre, clair), `${nom} à ${width} px, sur ${clair}`).toBeGreaterThanOrEqual(4.5);
      await ville.locator('svg').evaluate((x) => { x.style.visibility = ''; });
      // Posées sur le bois, à trois pour un au moins : une pièce contre la table, à côté de la ville.
      const [dessus, bois] = await page.evaluate(async (png) => {
        const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: 'image/png' }));
        const toile = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height }).getContext('2d');
        toile.drawImage(bitmap, 0, 0);
        const moyenne = (x, y, c) => { const { data } = toile.getImageData(Math.round(x * bitmap.width), Math.round(y * bitmap.height), c, c); return [0, 1, 2].map((k) => { let t = 0; for (let i = k; i < data.length; i += 4) t += data[i]; return t / (c * c); }); };
        return [moyenne(0.47, 0.78, 8), moyenne(0.04, 0.12, 14)];
      }, image);
      expect(contraste(dessus, bois), `le 14e contre le bois, ${width} px`).toBeGreaterThanOrEqual(3);
      // Au clavier, un seul arrêt, avec son contour. Sous la souris (et sous le doigt), la pièce se lève, éclairée, et elle seule ; un
      // geste de plus, et c’est la page de Paris.
      const enLAir = () => ville.locator('svg > g').evaluateAll((pieces) => pieces.filter((g) => getComputedStyle(g.lastElementChild).transform !== 'none').map((g) => g.textContent));
      await page.mouse.move(1, 1);
      await expect.poll(enLAir).toEqual([]);
      await ville.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      expect(await ville.evaluate((v) => [document.activeElement === v, getComputedStyle(v).outlineStyle, parseFloat(getComputedStyle(v).outlineWidth) >= 2])).toEqual([true, 'solid', true]);
      const onzieme = await ville.locator('#p11').boundingBox();
      await page.mouse.move(onzieme.x + onzieme.width / 2, onzieme.y + onzieme.height / 2);
      await expect.poll(enLAir).toEqual(['11e']);
      await page.mouse.down();
      await page.mouse.up();
      await expect(page, 'la page de Paris').toHaveURL(/\/regarder-le-match\/paris\/$/);
    }
  } finally {
    await serveur.arreter();
    rmSync(dossier, { recursive: true, force: true });
  }
});

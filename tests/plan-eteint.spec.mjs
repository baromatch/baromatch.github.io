// Le plan de Paris sur la page d’un match (generateur/plan-de-carton.mjs), en carton, la nuit : les vingt arrondissements, éteints tant
// qu’aucun bar ne l’annonce, avec sa phrase, sous « Pas encore de bar pour ce match ». Il s’allume, en crème, là où un bar publié
// annonce CE match, et pour aucune autre raison. Rien d’une démo, rien d’ambre, aucun nom de bar, aucune adresse : un dessin.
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
const PHRASE = 'Plan de Paris, par arrondissement. Il s’allume quand un bar annonce ce match.';
const NOMS = ['1er', ...Array.from({ length: 19 }, (_, i) => `${i + 2}e`)];

const luminance = ([r, g, b]) => { const [x, y, z] = [r, g, b].map((v) => v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * x + 0.7152 * y + 0.0722 * z; };
const rvb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const contraste = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const figureDe = (html) => /<figure class="reperage reperage--(\w+)">[\s\S]*?<\/figure>/.exec(html);
// Le texte visible d’un morceau de page (controle.mjs lit une page entière, son <body>).
const dit = (morceau) => texteVisible(`<body>${morceau}</body>`).trim();
const nomsDe = (figure) => [...figure.matchAll(/<text(?: class="[^"]*")? x="\d+" y="\d+">([^<]+)<\/text>/g)].map((m) => m[1]);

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
    expect(figure, p.chemin).not.toMatch(/allume"|plan__demo|\sstyle=/);
    expect(nomsDe(figure), p.chemin).toEqual(NOMS);
    // Le dessin se tait pour les lecteurs d’écran : la légende dit tout. La photo n’a pas de texte, ni de saut quand elle arrive.
    expect(figure, p.chemin).toMatch(/<svg viewBox="[^"]+" aria-hidden="true" focusable="false">/);
    expect(figure, p.chemin).toMatch(/<img src="\/img\/carton\/ville\.webp" width="\d+" height="\d+" alt="" loading="lazy" decoding="async">/);
    // « Pas encore de bar » : au premier écran, puis en titre de ce chapitre ; nulle part ailleurs.
    expect(texteVisible(p.contenu).match(/Aucun bar ne l’annonce|Pas encore de bar/g), p.chemin).toHaveLength(2);
    expect(p.contenu, p.chemin).toContain('<p class="scene__verite">Pas encore de bar pour ce match.</p>');
    expect(dit(bloc), p.chemin).not.toMatch(/Dès qu’un bar annonce ce match, il s’affiche ici/);
    // Aucun ambre dans le dessin : l’ambre est pour l’action du visiteur, et le plan n’en est pas une.
    expect(figure, p.chemin).not.toMatch(/FFB13D|amber|ambre/i);
  }
});

test('un match que personne ne joue plus (reporté, annulé), la semaine, un club, une ville : aucun plan éteint ; une page en anglais n’a jamais sa phrase française', async () => {
  const site = await fabriquer(chargerLeContenu(racine));
  for (const p of site.pages) {
    if (p.type === 'match' && !p.horsPlan) continue;
    if (p.chemin.startsWith('/en/matches/')) expect(texteVisible(p.contenu), p.chemin).not.toContain('Plan de Paris');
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
    expect(figure.match(/<path class="allume"/g), p.chemin).toHaveLength(paris.length);
    expect([...figure.matchAll(/<text class="nom--allume"[^>]*>([^<]+)</g)].map((m) => m[1]), p.chemin).toEqual(paris.map((n) => NOMS[n - 1]));
    expect(nomsDe(figure), p.chemin).toEqual(NOMS);
    expect(dit(/<figcaption>[\s\S]*?<\/figcaption>/.exec(figure)[0]), p.chemin).toBe('Plan de Paris, par arrondissement. Allumés : ceux où un bar annonce ce match.');
    for (const { bar } of p.partage.soirees) expect(dit(figure), p.chemin).not.toContain(bar.nom);
    expect(figure, p.chemin).not.toMatch(/750\d\d|\bRue\b|FFB13D/i);
  }
  expect(allumes).toBeGreaterThan(0);
});

test('un arrondissement allumé se lit : 4,5 contre 1 au moins, en crème, jamais en ambre', () => {
  const crème = /\.reperage \.allume \{[^}]*fill: (#[0-9A-Fa-f]{6})/.exec(css)?.[1];
  const nom = /\.nom--allume \{[^}]*fill: (#[0-9A-Fa-f]{6})/.exec(css)?.[1];
  expect(contraste(rvb(crème), rvb(nom))).toBeGreaterThanOrEqual(4.5);
  expect(css.match(/\.reperage[^{]*\{[^}]*\}/g).join(' ')).not.toMatch(/FFB13D|--ambre/i);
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
    }
  } finally {
    await serveur.arreter();
    rmSync(dossier, { recursive: true, force: true });
  }
});

// Le premier écran du téléphone (reprise 3, étape 4 du plan du jury), en trois preuves.
// node .labo/exception/outils/premier-ecran.mjs [A|B] [parties, 123 par défaut]
//  1. Trois états côte à côte, à 390 × 844 et à 360 × 740 : la scène allumée, le texte à 200 % (scène allumée), puis
//     « Réduire les animations » ; dans chacun, « Me prévenir » et la ligne « Exemple » à l'écran, la pause aussi là où
//     la scène bouge ; à 390 × 844 scène allumée, le premier match du soir sous le bouton.
//  2. Les planches du défilement, 390 × 844, 100 % et 200 %, scène allumée : la page en haut, puis arrêtée sur chaque
//     carte et au pied de page ; aucun mot sous la pause. Contre-épreuve : la pause posée sur le texte d'une carte, la
//     même recherche doit y trouver des mots.
//  3. Le contraste de chaque texte posé sur la scène au premier écran : la scène avancée image par image (?film) de 0 à
//     8 s, toutes les 0,25 s ; les lettres rendues transparentes (leurs ombres et les fonds restent) ; sous les lettres
//     (leur masque, plus un pixel autour), le rapport entre la couleur du texte et chaque pixel du fond. On garde, pour chaque texte, l'image la plus claire :
//     le rapport que tiennent 98 % des pixels, et le pire pixel. Seuil : 4,5:1, et 3:1 pour le grand titre.
// Headless Chromium dessine le WebGL en logiciel (SwiftShader).
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CHROMIUM, racine } from '../../../tests/outils/environnement.mjs';
import { demarrerServeur } from '../../../tests/outils/serveur.mjs';

const direction = process.argv[2] || 'B', parties = process.argv[3] || '123';
const d = direction.toLowerCase();
const preuves = path.join(racine, '.labo', 'exception', 'preuves');
const tmp = mkdtempSync(path.join(tmpdir(), 'premier-ecran-'));
const { adresse, arreter } = await demarrerServeur(4243, -1);
const nav = await chromium.launch({ executablePath: CHROMIUM });
const base = `${adresse}/.labo/exception/${direction}/`;
let fautes = 0;
const dire = (ok, quoi, detail = '') => { if (!ok) fautes++; console.log(`${ok ? 'tenu ' : 'FAUTE'}  ${quoi}${detail ? ` : ${detail}` : ''}`); };
const webp = (png, sortie) => execFileSync('convert', [png, '-strip', '-quality', '78', '-define', 'webp:method=6', path.join(preuves, sortie)]);

async function ouvrir(L, H, { calme = false, grand = false, film = false } = {}) {
  const ctx = await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: 1, reducedMotion: calme ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  await page.goto(calme ? base : `${base}?${film ? 'film&' : ''}preuve`);
  await page.waitForFunction(() => document.documentElement.dataset.scene, null, { timeout: 30000 });
  if (grand) await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.waitForTimeout(calme ? 800 : 2500);
  return { ctx, page };
}
const boites = (page, grand = false) => page.evaluate((grand) => {
  const b = (s) => { const e = document.querySelector(s); if (!e || e.hidden || e.closest('[hidden]')) return null; const r = e.getBoundingClientRect(); return r.height ? { haut: Math.round(r.top), bas: Math.round(r.bottom) } : null; };
  return { bouton: b('.ici__action a'), exemple: b(grand ? '.bande__exemple' : '.bas__exemple'), pause: b('[data-pause]'), match: b('[data-tableau] .match'), phrase: b('[data-tableau] [data-soir-phrase]'), scene: document.documentElement.dataset.scene };
}, grand);
// Les mots dont une ligne touche la boîte de la pause (la même recherche que la garde).
const sous = (page) => page.evaluate(() => {
  const p = document.querySelector('[data-pause]');
  if (!p || p.hidden || getComputedStyle(p).visibility === 'hidden') return [];
  const b = p.getBoundingClientRect(), mots = [];
  const marche = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = marche.nextNode(); n; n = marche.nextNode()) {
    if (!n.textContent.trim() || p.contains(n) || n.parentElement.closest('.visuellement-cache, .ici__dit, [hidden]')) continue;
    const g = document.createRange(); g.selectNodeContents(n);
    for (const r of g.getClientRects()) {
            if (!(r.width && r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom)) continue;
            // Un mot sous la bande de nuit est caché par la bande, pas couvert par la pause : on le passe.
            const x = (Math.max(r.left, b.left) + Math.min(r.right, b.right)) / 2, y = (Math.max(r.top, b.top) + Math.min(r.bottom, b.bottom)) / 2;
            const dessus = document.elementsFromPoint(x, y).find((e) => !p.contains(e));
            if (dessus && dessus.closest('[data-bande]')) continue;
            mots.push(n.textContent.trim().slice(0, 30));
          }
  }
  return mots;
});

try {
  // 1. Les trois états.
  const cartes = [];
  if (parties.includes('1')) for (const [L, H] of [[390, 844], [360, 740]]) {
    const images = [];
    for (const [nom, o] of [['scène allumée', {}], ['texte à 200 %', { grand: true }], ['Réduire les animations', { calme: true }]]) {
      const { ctx, page } = await ouvrir(L, H, o);
      const b = await boites(page, !!o.grand);
      const dedans = (x) => x && x.haut >= 0 && x.bas <= H;
      dire(dedans(b.bouton) && dedans(b.exemple), `${L} × ${H}, ${nom} (scène ${b.scene}) : « Me prévenir » et ${o.grand ? 'l\'étiquette « Exemple » de la bande' : 'la ligne « Exemple »'} à l'écran`, `bouton ${b.bouton?.haut}→${b.bouton?.bas}, exemple ${b.exemple?.haut}→${b.exemple?.bas}`);
      if (b.scene === 'vivante') dire(dedans(b.pause), `${L} × ${H}, ${nom} : la pause à l'écran`, `${b.pause?.haut}→${b.pause?.bas}`);
      else dire(!o.calme || b.scene === 'fixe', `${L} × ${H}, ${nom} : l'image fixe, sans pause`, `scène ${b.scene}`);
      if (L === 390 && !o.grand && !o.calme) dire(b.match && b.match.haut >= b.bouton.bas && b.match.bas <= H, '390 × 844, scène allumée : le premier match du soir sous le bouton, à l\'écran', `match ${b.match?.haut}→${b.match?.bas}`);
      const vu = (x) => x && x.bas > 0 && x.haut < H;
      dire(!vu(b.match) || (b.phrase && b.phrase.haut >= 0 && b.phrase.bas <= H), `${L} × ${H}, ${nom} : là où le premier match est à l'écran, la ligne « Aucun bar ne les annonce encore » l'est aussi`, `match ${b.match ? `${b.match.haut}→${b.match.bas}` : 'hors de l\'écran'}, ligne ${b.phrase ? `${b.phrase.haut}→${b.phrase.bas}` : 'absente'}`);
      const mots = await sous(page);
      dire(!mots.length, `${L} × ${H}, ${nom} : aucun mot sous la pause`, mots.join(' / '));
      const f = path.join(tmp, `e${L}-${images.length}.png`);
      await page.screenshot({ path: f });
      images.push(f);
      // La carte du soir elle-même (capture de l'élément ; à 200 %, elle est sous le premier écran).
      const carte = path.join(tmp, `carte-${L}-${cartes.length}.png`);
      await page.locator('[data-tableau]').screenshot({ path: carte });
      const ligne = await page.evaluate(() => { const l = document.querySelector('[data-tableau] [data-soir-phrase]'); return l && l.getClientRects().length ? l.textContent.replace(/\s+/g, ' ').trim() : ''; });
      dire(ligne === 'Aucun bar ne les annonce encore sur Baromatch : chaque match a déjà sa page.', `${L} × ${H}, ${nom} : la carte du soir garde sa ligne sous le match, mot pour mot`, ligne || 'absente');
      cartes.push(carte);
      await ctx.close();
    }
    const f = path.join(tmp, `trois-${L}.png`);
    execFileSync('montage', [...images, '-tile', '3x1', '-geometry', '+8+0', '-background', '#0A0B10', f]);
    webp(f, `${d}-accueil-premier-ecran-trois-etats-${L}x${H}-r4.webp`);
  }
  if (cartes.length) {
    const f = path.join(tmp, 'cartes.png');
    execFileSync('montage', [...cartes, '-tile', '3x', '-geometry', '+8+8', '-background', '#2A2B30', f]);
    webp(f, `${d}-accueil-carte-du-soir-r4.webp`);
  }

  // 2. Les planches du défilement, et la contre-épreuve.
  if (parties.includes('2')) for (const grand of [false, true]) {
    const { ctx, page } = await ouvrir(390, 844, { grand });
    const ys = await page.evaluate(() => [0].concat([...document.querySelectorAll('.recit, .pied')].map((c) => { const t = c.closest('.temps') || c; const r = t.getBoundingClientRect(); return Math.max(0, Math.round(r.bottom + scrollY - innerHeight)); })));
    const images = [];
    for (const [i, y] of ys.entries()) {
      await page.evaluate((yy) => scrollTo(0, yy), y);
      await page.waitForTimeout(400);
      const mots = await sous(page);
      dire(!mots.length, `390 × 844, texte à ${grand ? '200' : '100'} %, arrêt ${i + 1}/${ys.length} (${y} px) : aucun mot sous la pause`, mots.join(' / '));
      const f = path.join(tmp, `c${grand ? 2 : 1}-${i}.png`);
      await page.screenshot({ path: f });
      images.push(f);
    }
    const f = path.join(tmp, `planche-${grand ? 2 : 1}.png`);
    execFileSync('montage', [...images, '-tile', `${images.length}x1`, '-geometry', '195x422+4+0', '-background', '#0A0B10', f]);
    webp(f, `${d}-accueil-cartes-et-pause-390x844-${grand ? '200' : '100'}-r4.webp`);
    if (!grand) {
      await page.evaluate(() => { const t = document.querySelector('.recit__texte'); t.scrollIntoView({ block: 'center' }); });
      await page.waitForTimeout(400);
      await page.evaluate(() => { const r = document.querySelector('.recit__texte').getBoundingClientRect(), p = document.querySelector('[data-pause]'); p.hidden = false; p.closest('[data-bande]').style.display = 'flex'; Object.assign(p.style, { position: 'fixed', left: `${r.left + 10}px`, top: `${r.top}px`, right: 'auto', bottom: 'auto' }); });
      const mots = await sous(page);
      dire(mots.length > 0, 'contre-épreuve : la pause posée sur le texte d\'une carte, la recherche y trouve des mots', mots.slice(0, 3).join(' / '));
    }
    await ctx.close();
  }

  // 3. Le contraste sur l'image la plus claire.
  const TEXTES = [['le titre (question)', '.ici__question', 3], ['le titre (« Ici. »)', '.ici__reponse', 3], ['la phrase', '.ici__phrase', 4.5], ['« Proposer mon bar »', '.ici__action .trait', 4.5], ['la ligne « Gratuite… »', '.ici__etat', 4.5], ['la ligne « Exemple »', '.bas__exemple', 4.5], ['le bloc du match', '[data-tableau] .tableau__tete, [data-tableau] .tableau__corps, [data-tableau] .sept', 4.5], ['le menu', '.tete__menu', 4.5]];
  if (parties.includes('3')) for (const [L, H] of [[390, 844], [360, 740]]) {
    const { ctx, page } = await ouvrir(L, H, { film: true });
    const zones = await page.evaluate((textes) => textes.map(([nom, sel, seuil]) => {
      const lignes = [];
      for (const e of document.querySelectorAll(sel)) {
        const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          if (!n.textContent.trim() || n.parentElement.closest('.visuellement-cache, [hidden]')) continue;
          const g = document.createRange(); g.selectNodeContents(n);
          const c = getComputedStyle(n.parentElement).color.match(/[\d.]+/g).map(Number);
          for (const r of g.getClientRects()) if (r.width > 1 && r.top >= 0 && r.bottom <= innerHeight) lignes.push({ r: [r.left, r.top, r.width, r.height], c: [c[0], c[1], c[2], c[3] ?? 1] });
        }
      }
      return { nom, seuil, lignes };
    }), TEXTES);
    // La page interdit les styles en ligne : les règles passent par sa feuille (CSSOM). D'abord le masque des lettres :
    // le texte en magenta pur, sans ombre ; ses pixels, et un pixel autour, sont ceux dont on mesure le fond. Puis les
    // lettres transparentes : leurs ombres et les fonds restent, la scène bouge dessous.
    const SEL = '.ici__question, .ici__reponse, .ici__phrase, .ici__action .trait, .ici__etat, .bas__exemple, .tete__menu a, .tableau, .tableau *';
    await page.evaluate((sel) => {
      const f = [...document.styleSheets].find((x) => { try { return x.cssRules && x.href; } catch { return false; } });
      window.__feuille = f;
      f.insertRule(`${sel} { color: #f0f !important; -webkit-text-fill-color: #f0f !important; text-shadow: none !important; }`, f.cssRules.length);
    }, SEL);
    const masque = await page.screenshot();
    await page.evaluate((sel) => {
      const f = window.__feuille;
      f.deleteRule(f.cssRules.length - 1);
      f.insertRule(`${sel} { color: transparent !important; -webkit-text-fill-color: transparent !important; }`, f.cssRules.length);
      f.insertRule('.tableau svg, .tete__logo, [data-pause], .ici__action a:not(.trait) { visibility: hidden !important; }', f.cssRules.length);
    }, SEL);
    const ana = await ctx.newPage();
    await ana.setContent('<canvas></canvas>');
    const lettres = await ana.evaluate(async ({ donnees, zones }) => {
      const img = new Image(); img.src = `data:image/png;base64,${donnees}`; await img.decode();
      const c = document.querySelector('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
      const px = x.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height;
      window.__zones = zones.map((z) => {
        const pts = new Map();
        for (const { r: [l, t, w, h], c: coul } of z.lignes) {
          for (let y = Math.max(0, Math.floor(t)); y < Math.min(H, Math.ceil(t + h)); y++) for (let xx = Math.max(0, Math.floor(l)); xx < Math.min(W, Math.ceil(l + w)); xx++) {
            const k = (y * W + xx) * 4;
            if (px[k] - px[k + 1] > 90 && px[k + 2] - px[k + 1] > 90) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xd = xx + dx; if (yy >= 0 && yy < H && xd >= 0 && xd < W) pts.set(yy * W + xd, coul); }
          }
        }
        return [...pts];
      });
      return window.__zones.map((p) => p.length);
    }, { donnees: masque.toString('base64'), zones });
    const pire = zones.map(() => ({ p98: Infinity, min: Infinity, t: 0 }));
    for (let i = 0; i <= 32; i++) {
      if (i) await page.evaluate(() => { for (let k = 0; k < 4; k++) window.__filmer(1 / 16); });
      const png = await page.screenshot();
      const res = await ana.evaluate(async (donnees) => {
        const img = new Image(); img.src = `data:image/png;base64,${donnees}`; await img.decode();
        const c = document.querySelector('canvas'); c.width = img.width; c.height = img.height;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
        const px = x.getImageData(0, 0, c.width, c.height).data;
        const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
        const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        return window.__zones.map((pts) => {
          if (!pts.length) return null;
          const rapports = pts.map(([i, [cr, cg, cb, ca]]) => {
            const k = i * 4, f = lum(px[k], px[k + 1], px[k + 2]), tx = lum(cr * ca + px[k] * (1 - ca), cg * ca + px[k + 1] * (1 - ca), cb * ca + px[k + 2] * (1 - ca));
            return (Math.max(f, tx) + 0.05) / (Math.min(f, tx) + 0.05);
          }).sort((a, b) => a - b);
          return { p98: rapports[Math.floor(rapports.length * 0.02)], min: rapports[0] };
        });
      }, png.toString('base64'));
      res.forEach((r, k) => { if (r && r.p98 < pire[k].p98) pire[k] = { p98: r.p98, min: r.min, t: i / 4 }; });
    }
    zones.forEach((z, k) => { if (z.lignes.length && !lettres[k]) z.lignes = []; });
    zones.forEach((z, k) => {
      if (!z.lignes.length) return console.log(`       ${L} × ${H}, ${z.nom} : pas au premier écran`);
      dire(pire[k].p98 >= z.seuil, `${L} × ${H}, contraste de ${z.nom} sur l'image la plus claire (${pire[k].t} s)`, `${pire[k].p98.toFixed(1)}:1 pour 98 % des pixels, pire pixel ${pire[k].min.toFixed(1)}:1, seuil ${z.seuil}:1`);
    });
    await ctx.close();
  }
} finally {
  await nav.close();
  await arreter();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(fautes ? `${fautes} faute(s)` : 'tout est tenu');
process.exitCode = fautes ? 1 : 0;

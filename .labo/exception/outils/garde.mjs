// La garde du laboratoire : la condition du propriétaire, vérifiée sur la vraie page, dans le Chromium de la machine.
// node .labo/exception/outils/garde.mjs <A|B> [accueil|bars]
// Elle n'écrit rien dans le dépôt : elle affiche chaque contrôle (✓ ou ✗) et ses chiffres, et sort en erreur si un
// seuil n'est pas tenu. Headless Chromium dessine le WebGL en logiciel (SwiftShader) : chaque chiffre de la scène le dit.
// La page refuse le rendu logiciel (failIfMajorPerformanceCaveat) ; « ?preuve » ne lève que ce refus, pour mesurer.
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { CHROMIUM, racine } from '../../../tests/outils/environnement.mjs';
import { demarrerServeur } from '../../../tests/outils/serveur.mjs';

const direction = process.argv[2] ?? 'A';
const sorte = process.argv[3] ?? 'accueil';
const PAGES = {
  accueil: { fichier: 'index.html', aujourdhui: '/', poids: 180, scripts: 16, html: Infinity, action: '/#attente', mot: 'Me prévenir' },
  bars: { fichier: 'pour-les-bars.html', aujourdhui: '/pour-les-bars.html', poids: 260, scripts: 68, html: 73000, action: '/pour-les-bars.html#proposer', mot: 'Proposer mon bar' },
  presse: { fichier: 'presse.html', aujourdhui: '/presse.html', poids: 260, scripts: 16, html: Infinity, action: 'mailto:contact@baromatch.fr', mot: 'Écrire pour un partenariat' },
};
const P = PAGES[sorte];
const dossier = path.join(racine, '.labo', 'exception', direction);
const chemin = `/.labo/exception/${direction}/${P.fichier === 'index.html' ? '' : P.fichier}`;
const AMBRE = 'rgb(255, 177, 61)';
const resultats = [];
const note = (ok, nom, detail = '', gate = true) => { resultats.push({ ok, nom, detail, gate }); console.log(`${ok ? '✓' : gate ? '✗' : '·'} ${nom}${detail ? ` — ${detail}` : ''}`); };
const ko = (n) => `${(n / 1024).toFixed(1)} Ko`;

// ---------- 1. Les fichiers ----------
const fichiers = (d) => readdirSync(d).flatMap((f) => (statSync(path.join(d, f)).isDirectory() ? fichiers(path.join(d, f)) : [path.join(d, f)]));
const tous = fichiers(dossier);
const html = readFileSync(path.join(dossier, P.fichier), 'utf8');
const scripts = tous.filter((f) => f.endsWith('.js'));
note(/<meta name="robots" content="noindex, nofollow">/.test(html), 'noindex, nofollow');
const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
note(/script-src 'self'(;|$)/.test(csp) && /connect-src 'self'/.test(csp) && /form-action 'none'/.test(csp) && !/unsafe|wasm/.test(csp), 'politique de sécurité', csp);
note(!/<form[\s>]/i.test(html), 'aucun formulaire dans le laboratoire');
note(html.includes(`href="${P.action}"`), `l'action mène à la page en ligne (${P.action})`);
const interdits = new RegExp(String.raw`\beval\s*\(|new Function|WebAssembly|https?:\/\/|` + ['BYTES', 'PER', 'ELEMENT'].join('_')); // le nom écrit en morceaux
const fautifs = scripts.filter((f) => interdits.test(readFileSync(f, 'utf8')));
note(!fautifs.length, 'scripts : ni eval, ni WebAssembly, ni adresse extérieure', fautifs.map((f) => path.basename(f)).join(', '));
const externes = [...html.matchAll(/<(?:script|link|img|source)[^>]*(?:src|href|srcset)="(https?:)?\/\/[^"]*"/g)];
note(!externes.length, 'rien d\'un autre hôte au chargement');
const live = readdirSync(racine).filter((f) => f.endsWith('.html') || f === 'sitemap.xml').concat(['en', 'matchs'].flatMap((d) => [`${d}/index.html`]));
const liens = live.filter((f) => { try { return readFileSync(path.join(racine, f), 'utf8').includes('.labo/exception'); } catch { return false; } });
note(!liens.length, 'lié de nulle part (pages en ligne, plan du site)', liens.join(', '));

// ---------- 2. La page dans le navigateur ----------
const port = 4237;
const { adresse, arreter } = await demarrerServeur(port, 600);
const navigateur = await chromium.launch({ executablePath: CHROMIUM });
const MESURES = () => {
  window.__mesures = { lcp: 0, cls: 0 };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__mesures.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__mesures.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
};
const ouvrir = async (url, { largeur = 390, hauteur = 844, echelle = 2, contexte = {}, init } = {}) => {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, deviceScaleFactor: echelle, ...contexte });
  await ctx.addInitScript(MESURES);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const reponses = [];
  const hotes = new Set();
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('request', (r) => { const u = new URL(r.url()); if (!['127.0.0.1', 'localhost'].includes(u.hostname) && u.protocol.startsWith('http')) hotes.add(u.hostname); });
  let charge = false;
  page.once('load', () => { charge = true; });
  page.on('response', async (r) => {
    const avant = !charge;
    try {
      const corps = await r.body();
      const type = r.headers()['content-type'] || '';
      const texte = /text|javascript|json|svg|css|html/.test(type);
      reponses.push({ url: r.url(), avant, type, brut: corps.length, transfert: texte ? gzipSync(corps).length : corps.length });
    } catch { /* une redirection n'a pas de corps */ }
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(250);
  return { ctx, page, reponses, hotes, erreurs };
};
const etat = (page) => page.evaluate(() => ({ scene: document.documentElement.dataset.scene, raison: document.documentElement.dataset.raison }));
const attendreScene = (page, ms = 15000) => page.waitForFunction(() => ['vivante', 'fixe'].includes(document.documentElement.dataset.scene), null, { timeout: ms }).catch(() => 0);

// 2a. Le poids au chargement, avant toute 3D (téléphone 390 × 844).
{
  const { ctx, page, reponses, hotes, erreurs } = await ouvrir(`${adresse}${chemin}`);
  const avant = reponses.filter((r) => r.avant);
  const total = avant.reduce((s, r) => s + r.transfert, 0);
  const js = avant.filter((r) => /javascript/.test(r.type)).reduce((s, r) => s + r.brut, 0);
  const brutHtml = Buffer.byteLength(html);
  note(total <= P.poids * 1024, `poids au chargement ≤ ${P.poids} Ko`, `${ko(total)} transférés (texte compressé en gzip comme GitHub Pages), ${avant.length} requêtes`);
  note(js <= P.scripts * 1024, `scripts au chargement ≤ ${P.scripts} Ko`, `${ko(js)} (non compressés)`);
  if (P.html !== Infinity) note(brutHtml < P.html, `HTML < ${P.html} octets`, `${brutHtml} octets`);
  const apres = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; const t = performance.getEntriesByType('resource').find((r) => /scene/.test(r.name)); return t ? t.startTime - n.loadEventEnd : null; });
  note(!avant.some((r) => /scene/.test(r.url)) && (apres === null || apres >= 0), 'la scène 3D part après la fin du chargement', apres === null ? 'pas demandée' : `${apres.toFixed(0)} ms après`);
  note(!hotes.size, 'aucune requête vers un autre hôte', [...hotes].join(', '));
  await page.waitForTimeout(2500);
  const m = await page.evaluate(() => window.__mesures);
  const fcp = await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0);
  note(m.cls === 0, 'CLS 0', String(m.cls));
  const e = await etat(page);
  note(true, 'état de la scène sans « ?preuve »', `${e.scene} (${e.raison || '—'}), rendu logiciel (SwiftShader)`, false);
  note(!erreurs.length, 'console sans erreur de script', erreurs.join(' | '));
  console.log(`   (premier affichage ${fcp.toFixed(0)} ms, plus gros affichage ${m.lcp.toFixed(0)} ms, au labo, sans ralentissement)`);
  await ctx.close();
}

// 2b. Le plus gros affichage, comparé à la page d'aujourd'hui, mesuré de la même façon (médiane de 3, réseau 4G lent
//     et processeur ralenti 4 fois par le protocole de Chromium).
const lcpDe = async (url) => {
  const vals = [];
  for (let i = 0; i < 3; i++) {
    const ctx = await navigateur.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75 });
    await ctx.addInitScript(MESURES);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    vals.push(await page.evaluate(() => window.__mesures.lcp));
    await ctx.close();
  }
  return vals.sort((a, b) => a - b)[1];
};
{
  const lab = await lcpDe(`${adresse}${chemin}`);
  const auj = await lcpDe(`${adresse}${P.aujourdhui}`);
  note(lab <= auj * 1.05 + 50, 'plus gros affichage pas plus lent que la page d\'aujourd\'hui', `${lab.toFixed(0)} ms contre ${auj.toFixed(0)} ms (médianes de 3, 4G lente et processeur ÷4 émulés)`);
}

// 2c. La scène (avec « ?preuve ») : elle part après le premier affichage, à l'échelle 2 au plus, s'arrête hors écran,
//     onglet caché ou en pause, et son bouton pause se prend au clavier.
{
  {
    // L'échelle d'abord : sur un écran à l'échelle 3, la toile de l'essai est à l'échelle 2 au plus.
    const { ctx: c3, page: p3 } = await ouvrir(`${adresse}${chemin}?preuve`, { echelle: 3 });
    await p3.waitForFunction(() => document.querySelector('[data-scene] canvas'), null, { timeout: 15000 }).catch(() => 0);
    const t = await p3.evaluate(() => { const c = document.querySelector('[data-scene] canvas'); return c ? [c.width, c.clientWidth] : [0, 0]; });
    note(t[0] > 0 && t[0] <= t[1] * 2 + 1, 'dessinée à Math.min(devicePixelRatio, 2) au plus', `écran à l'échelle 3 : toile ${t[0]} px pour ${t[1]} px CSS`);
    await c3.close();
  }
  const { ctx, page, reponses, erreurs } = await ouvrir(`${adresse}${chemin}?preuve`, { echelle: 1 });
  await attendreScene(page);
  const e = await etat(page);
  const info = await page.evaluate(() => {
    const t = performance.getEntriesByType('resource').find((r) => /scene/.test(r.name));
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0;
    const toile = document.querySelector('[data-scene] canvas');
    return { debut: t ? t.startTime : -1, fcp, largeur: toile?.width ?? 0, css: toile?.clientWidth ?? 0, fps: window.__scene?.fps ?? 0 };
  });
  const poids3d = reponses.filter((r) => /scene/.test(r.url)).reduce((s, r) => s + r.transfert, 0);
  note(e.scene === 'vivante', 'la scène s\'allume (échelle 1, rendu logiciel, ?preuve)', `${e.scene} ${e.raison || ''}, première seconde ${info.fps.toFixed(1)} images/s`);
  note(info.debut > info.fcp, 'la 3D part après le premier affichage', `scène demandée à ${info.debut.toFixed(0)} ms, premier affichage à ${info.fcp.toFixed(0)} ms`);
  note(true, 'poids de la 3D (compressé, scène comprise)', ko(poids3d), false);
  const compte = () => page.evaluate(() => window.__scene?.dessins ?? 0);
  if (e.scene === 'vivante') {
    const pause = page.locator('[data-pause]');
    note(await pause.isVisible(), 'bouton pause visible', await pause.textContent());
    // La pause apparaît quand la scène s'allume : sa place est déjà gardée, rien ne bouge.
    const clsVivante = await page.evaluate(() => window.__mesures.cls);
    note(clsVivante === 0, 'CLS 0 une fois la scène allumée', clsVivante.toFixed(4));
    // Au clavier : Tab jusqu'au bouton, Entrée.
    let atteint = false;
    for (let i = 0; i < 30 && !atteint; i++) { await page.keyboard.press('Tab'); atteint = await page.evaluate(() => document.activeElement?.hasAttribute('data-pause')); }
    if (atteint) await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    const a1 = await compte(); await page.waitForTimeout(1000); const a2 = await compte();
    note(atteint && (await pause.getAttribute('aria-pressed')) === 'true' && a2 - a1 <= 1, 'pause au clavier : la scène s\'arrête', `${a2 - a1} images en 1 s après la pause`);
    if (atteint) await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const b1 = await compte(); await page.waitForTimeout(1000); const b2 = await compte();
    note(b2 - b1 > 5, 'reprise : la scène revit', `${b2 - b1} images en 1 s`);
    await page.evaluate(() => { const d = document.createElement('div'); d.style.height = '4000px'; document.body.append(d); window.scrollTo(0, document.documentElement.scrollHeight); });
    await page.waitForTimeout(700);
    const c1 = await compte(); await page.waitForTimeout(1000); const c2 = await compte();
    note(c2 - c1 <= 1, 'hors de l\'écran : la scène s\'arrête', `${c2 - c1} images en 1 s`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(600);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(500);
    const d1 = await compte(); await page.waitForTimeout(1000); const d2 = await compte();
    note(d2 - d1 <= 1, 'onglet caché : la scène s\'arrête', `${d2 - d1} images en 1 s`);
  }
  note(!erreurs.length, 'console sans erreur (?preuve)', erreurs.join(' | '));
  await ctx.close();
}

// 2c ter. La pause ne couvre aucun mot : la scène allumée, la page en haut (premier écran), puis arrêtée sur chaque carte (le bas de son temps au bas
//         de l'écran) et au pied de page, texte à 100 % et à 200 % ; la boîte de la pause ne touche aucune ligne de texte.
{
  const { ctx, page } = await ouvrir(`${adresse}${chemin}?preuve`, { echelle: 1 });
  await attendreScene(page);
  const fautes = [];
  let arrets = 0;
  for (const taille of ['', '200%']) {
    await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, taille);
    await page.waitForTimeout(300);
    const cibles = await page.evaluate(() => [0].concat([...document.querySelectorAll('.recit, .pied')].map((c) => { const t = c.closest('.temps') || c; const r = t.getBoundingClientRect(); return Math.max(0, Math.round(r.bottom + scrollY - innerHeight)); })));
    for (const y of cibles) {
      await page.evaluate((yy) => scrollTo(0, yy), y);
      await page.waitForTimeout(250);
      arrets++;
      const touche = await page.evaluate(() => {
        const p = document.querySelector('[data-pause]');
        if (!p || p.hidden || getComputedStyle(p).visibility === 'hidden') return [];
        const b = p.getBoundingClientRect();
        const mots = [];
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
      if (touche.length) fautes.push(`${taille || '100%'} à ${y} px : ${touche.join(' / ')}`);
    }
  }
  note(!fautes.length, 'la pause ne couvre aucun mot (premier écran, arrêts sur chaque carte et au pied de page, 100 % et 200 %)', fautes.length ? fautes.join(' ; ') : `${arrets} arrêts`);
  await ctx.close();
}

// 2c quater. La pause à sa place : la page descendue entière par pas d'un quart d'écran au plus, à 100 % et à 200 %, à
//          390 × 844, 360 × 740 et 1440 × 900, la scène allumée (?film&preuve). Tant que la scène bouge (vivante, à l'écran,
//          pas en pause), la pause est à l'écran ; sous elle (document.elementsFromPoint sur une grille de sa boîte, la
//          pause et ses enfants sautés), le premier élément n'est jamais le texte d'une carte, un lien, un bouton ni le
//          cadre de l'appli. Contre-épreuve : la pause posée sur le bouton « Maintiens », la recherche doit l'y trouver.
const sousLaPause = () => {
  const racine = document.documentElement, p = document.querySelector('[data-pause]');
  const pc = document.querySelector('[data-parcours]').getBoundingClientRect();
  const bouge = racine.dataset.scene === 'vivante' && p.getAttribute('aria-pressed') !== 'true' && pc.bottom > 0 && pc.top < innerHeight;
  if (!bouge) return { bouge };
  const b = p.getBoundingClientRect();
  if (p.hidden || getComputedStyle(p).visibility === 'hidden' || !b.width || b.top < 0 || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth) return { bouge, faute: 'la scène bouge, la pause est hors de la vue' };
  const fautes = new Set();
  for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.15, 0.5, 0.85]) {
    const dessous = document.elementsFromPoint(b.left + b.width * fx, b.top + b.height * fy).find((e) => !p.contains(e));
    const k = dessous && dessous.closest('a, button, .appli, .recit, .tableau, .temps__exemple, p, h1, h2, h3, li');
    if (k) fautes.add(`${k.tagName.toLowerCase()}${k.className ? `.${String(k.className).split(' ')[0]}` : ''}`);
  }
  return { bouge, faute: fautes.size ? `sous la pause : ${[...fautes].join(', ')}` : '' };
};
{
  const fautes = [];
  let pas = 0, enMouvement = 0, contre = '';
  for (const [L, H] of [[390, 844], [360, 740], [1440, 900]]) {
    // ?film : la scène allumée sans l'essai d'une seconde (le rendu logiciel n'y tient pas 30 images par seconde à
    // 1440 × 900) ; la mise en page est celle de la scène vivante, et c'est elle qu'on lit ici.
    const { ctx, page } = await ouvrir(`${adresse}${chemin}?film&preuve`, { largeur: L, hauteur: H, echelle: 1 });
    await attendreScene(page);
    const scene = await page.evaluate(() => document.documentElement.dataset.scene);
    if (scene !== 'vivante') fautes.push(`${L} × ${H} : la scène ne s'allume pas (${scene})`);
    for (const taille of ['', '200%']) {
      await page.evaluate((t) => { document.documentElement.style.fontSize = t; scrollTo(0, 0); }, taille);
      await page.waitForTimeout(300);
      const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      for (let y = 0; ; y = Math.min(total, y + Math.floor(H / 4))) {
        await page.evaluate((yy) => scrollTo(0, yy), y);
        await page.waitForTimeout(40);
        const r = await page.evaluate(sousLaPause);
        pas++; if (r.bouge) enMouvement++;
        if (r.faute) fautes.push(`${L} × ${H}, ${taille || '100%'}, ${y} px : ${r.faute}`);
        if (y >= total) break;
      }
    }
    if (L === 390) {
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; document.querySelector('[data-garde]').scrollIntoView({ block: 'center' }); });
      await page.waitForTimeout(300);
      await page.evaluate(() => { const r = document.querySelector('[data-garde]').getBoundingClientRect(), p = document.querySelector('[data-pause]'); Object.assign(p.style, { position: 'fixed', left: `${r.left + 8}px`, top: `${r.top + 4}px` }); });
      contre = (await page.evaluate(sousLaPause)).faute || '';
    }
    await ctx.close();
  }
  note(!fautes.length && enMouvement > 0, 'la pause à sa place : à l\'écran tant que la scène bouge, jamais sur une carte, un lien, un bouton ou l\'écran de démonstration (pas d\'un quart d\'écran, 390, 360 et 1440 px, 100 % et 200 %)', fautes.length ? fautes.slice(0, 6).join(' ; ') : `${pas} positions, dont ${enMouvement} scène en mouvement`);
  note(/button/.test(contre), 'contre-épreuve : la pause posée sur le bouton « Maintiens », la recherche trouve le chevauchement', contre || 'rien trouvé');
}

// 2c bis. Le défilement, une mesure et non une barrière : échelle 1, processeur ÷4, la 3D allumée (?preuve), la page
// descendue de haut en bas en 6 s ; l'écart entre deux images, médiane et 5 % les plus lents.
{
  const { ctx, page } = await ouvrir(`${adresse}${chemin}?preuve`, { echelle: 1 });
  await attendreScene(page);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const r = await page.evaluate(() => new Promise((fin) => {
    const total = document.documentElement.scrollHeight - innerHeight;
    const ecarts = [];
    let avant = 0, debut = 0;
    const pas = (t) => {
      if (!debut) debut = t; else ecarts.push(t - avant);
      avant = t;
      const x = Math.min(1, (t - debut) / 6000);
      scrollTo(0, total * x * x * (3 - 2 * x));
      if (x < 1) requestAnimationFrame(pas);
      else { ecarts.sort((a, b) => a - b); fin({ n: ecarts.length, med: ecarts[ecarts.length >> 1], lent: ecarts[Math.floor(ecarts.length * 0.95)], ecrans: total / innerHeight, scene: document.documentElement.dataset.scene, raison: document.documentElement.dataset.raison || '' }); }
    };
    requestAnimationFrame(pas);
  }));
  note(true, 'défilement : écart entre images (échelle 1, processeur ÷4, rendu logiciel)', `médiane ${r.med.toFixed(1)} ms, 5 % les plus lents ${r.lent.toFixed(1)} ms, ${r.n} images, ${r.ecrans.toFixed(1)} écrans, scène ${r.scene} ${r.raison}`, false);
  await ctx.close();
}

// 2d. Les replis : chaque cas donne l'image fixe, sans demander la scène (ou en la rendant si elle est trop lente).
const REPLIS = [
  ['mouvement réduit', { contexte: { reducedMotion: 'reduce' } }, 'mouvement'],
  ['économie de données', { init: () => Object.defineProperty(navigator, 'connection', { get: () => ({ saveData: true }) }) }, 'donnees'],
  ['petite mémoire (deviceMemory 2)', { init: () => Object.defineProperty(navigator, 'deviceMemory', { get: () => 2 }) }, 'memoire'],
  ['sans WebGL', { init: () => { delete window.WebGLRenderingContext; const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : g.call(this, t, ...r); }; } }, 'webgl'],
];
for (const [nom, options, raison] of REPLIS) {
  const { ctx, page, reponses } = await ouvrir(`${adresse}${chemin}?preuve`, options);
  await attendreScene(page, 6000);
  const e = await etat(page);
  const affiche = await page.evaluate(() => { const i = document.querySelector('[data-affiche] img'); const r = i?.getBoundingClientRect(); return i && i.complete && i.naturalWidth > 0 && r.width > 0 && getComputedStyle(i).visibility !== 'hidden'; });
  const demandee = reponses.some((r) => /scene/.test(r.url));
  note(e.scene === 'fixe' && e.raison === raison && affiche && (raison === 'webgl' || !demandee), `repli : ${nom}`, `${e.scene} (${e.raison}), image fixe ${affiche ? 'visible' : 'absente'}, scène ${demandee ? 'demandée' : 'jamais demandée'}`);
  await ctx.close();
}
{
  // Sous 30 images par seconde : le processeur ralenti 20 fois pendant l'essai d'une seconde.
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 });
  await page.goto(`${adresse}${chemin}?preuve`, { waitUntil: 'load' });
  await attendreScene(page, 30000);
  const e = await etat(page);
  const fps = await page.evaluate(() => window.__scene?.fps ?? 0);
  note(e.scene === 'fixe' && e.raison === 'lent', 'repli : première seconde sous 30 images/s', `${e.scene} (${e.raison || '—'}), ${fps.toFixed(1)} images/s, processeur ÷20`);
  await ctx.close();
}

// 2e. Lisible par tous : texte à 200 %, cibles de 44 px, une seule ambre par vue, axe (WCAG AA), au clavier.
{
  const { ctx, page } = await ouvrir(`${adresse}${chemin}?fixe`);
  const vues = await page.evaluate(async (AMBRE) => {
    const sorties = [];
    const H = innerHeight, total = document.documentElement.scrollHeight;
    for (let y = 0; y < total; y += H * 0.5) {
      scrollTo(0, y); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const ambres = [...document.querySelectorAll('body *')].filter((el) => {
        const r = el.getBoundingClientRect(); if (r.bottom <= 0 || r.top >= H || r.width === 0) return false;
        const s = getComputedStyle(el); return s.backgroundColor === AMBRE && s.visibility !== 'hidden' && s.opacity !== '0';
      });
      sorties.push(ambres.length);
    }
    scrollTo(0, 0);
    return sorties;
  }, AMBRE);
  note(Math.max(...vues) <= 1, 'une seule ambre pleine par vue', `par demi-écran : ${vues.join(' ')}`);
  const petites = await page.evaluate(() => [...document.querySelectorAll('a, button, summary, [role="button"]')].filter((el) => {
    const r = el.getBoundingClientRect(); if (!r.width || getComputedStyle(el).visibility === 'hidden') return false;
    if (el.closest('p, li') && getComputedStyle(el).display === 'inline') return false; // lien dans une phrase (exception WCAG)
    if (el.classList.contains('evitement')) return false;
    return r.height < 44 || r.width < 44;
  }).map((el) => `${el.textContent.trim().slice(0, 24)} ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`));
  note(!petites.length, 'cibles de 44 px', petites.join(' ; '));
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.waitForTimeout(300);
  const casse = await page.evaluate(() => {
    const fautes = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) fautes.push(`la page déborde de ${document.documentElement.scrollWidth - innerWidth} px`);
    for (const el of document.querySelectorAll('h1, h2, h3, p, a, button, li, figcaption, span')) {
      const s = getComputedStyle(el);
      if (el.getBoundingClientRect().width <= 1) continue;
      if (s.hyphens === 'auto' || /anywhere|break-word/.test(s.overflowWrap) || s.wordBreak === 'break-all') fautes.push(`coupure permise : ${el.tagName}`);
      if (el.scrollWidth > el.clientWidth + 1 && s.overflow !== 'visible' && el.clientWidth > 0) fautes.push(`déborde : ${el.textContent.trim().slice(0, 24)}`);
    }
    return [...new Set(fautes)];
  });
  note(!casse.length, 'texte à 200 % sans mot coupé ni débordement (390 px)', casse.join(' ; '));
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  const axe = readFileSync(path.join(racine, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
  await page.evaluate(axe);
  const violations = await page.evaluate(async () => (window.axe ? (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((v) => `${v.id} (${v.nodes.length})`) : ['axe absent']));
  note(!violations.length, 'axe, WCAG A et AA (contraste compris)', violations.join(' ; '));
  const ordre = [];
  for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); ordre.push(await page.evaluate(() => (document.activeElement?.textContent || document.activeElement?.getAttribute('aria-label') || '').trim().slice(0, 22))); }
  note(ordre.some((t) => t.startsWith(P.mot)), `au clavier, l'action « ${P.mot} » vient dans les 8 premiers arrêts`, ordre.join(' → '));
  await ctx.close();
}

await navigateur.close();
await arreter();
const rates = resultats.filter((r) => r.gate && !r.ok);
console.log(`\n${resultats.filter((r) => r.ok).length} tenus, ${rates.length} non tenus (${direction}, ${sorte}).`);
process.exit(rates.length ? 1 : 0);

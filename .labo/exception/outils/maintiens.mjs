// Le geste « Maintiens » de B (reprise 3, étape 4 du plan du jury ; reprise 4, point 5 du deuxième jury), en trois preuves.
// node .labo/exception/outils/maintiens.mjs [B]
//  1. Le film en temps réel : Playwright enregistre la page (recordVideo, échelle 1, 390 × 844, scène allumée,
//     ?preuve), arrêtée sur la carte « Garde ta place » ; le bouton est vraiment tenu 1 s (le pointeur appuyé par le
//     script, puis relâché). Le film est réencodé en MP4 (H.264) ; la bande : 8 images du film, de 0,6 à 3,4 s après
//     l'appui (le film continue 4 s après l'appui : la lampe posée) (l'instant de l'appui est mesuré par l'outil, à un dixième de seconde près). Pendant l'appui, l'outil lit
//     l'état toutes les 40 ms environ : jamais le bouton ambre (pas encore gardé) et la lampe ambre (plus de 5 %) ensemble.
//  2. Au clavier : un appui sur Espace, puis (page rechargée) un appui sur Entrée ; la place est gardée, le message dit,
//     la lampe passe à l'ambre.
//  3. Jamais deux ambres : la place gardée, la page arrêtée en haut, sur chaque carte et au pied ; là où un bouton ambre
//     (« Me prévenir ») est à l'écran, la lampe a repris sa lumière chaude.
// Headless Chromium dessine le WebGL en logiciel (SwiftShader) : le film dit le geste, pas la fluidité.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CHROMIUM, racine } from '../../../tests/outils/environnement.mjs';
import { demarrerServeur } from '../../../tests/outils/serveur.mjs';

const direction = process.argv[2] || 'B', d = direction.toLowerCase(), parties = process.argv[3] || '12';
const preuves = path.join(racine, '.labo', 'exception', 'preuves');
const tmp = mkdtempSync(path.join(tmpdir(), 'maintiens-'));
const { adresse, arreter } = await demarrerServeur(4245, -1);
const nav = await chromium.launch({ executablePath: CHROMIUM });
const base = `${adresse}/.labo/exception/${direction}/?preuve`;
let fautes = 0;
const dire = (ok, quoi, detail = '') => { if (!ok) fautes++; console.log(`${ok ? 'tenu ' : 'FAUTE'}  ${quoi}${detail ? ` : ${detail}` : ''}`); };
const surLaCarte = (page) => page.evaluate(() => { const t = document.querySelector('[data-garde]').closest('.temps'); scrollTo(0, t.getBoundingClientRect().bottom + scrollY - innerHeight); });
const etat = (page) => page.evaluate(() => { const b = document.querySelector('[data-garde]'), e = window.__b.etat(); return { fait: b.classList.contains('garde--fait'), appuye: b.classList.contains('appuye'), garde: e.garde, dit: document.querySelector('[data-garde-dit]').textContent }; });
const pret = (page) => page.waitForFunction(() => document.documentElement.dataset.scene === 'vivante' && window.__b, null, { timeout: 30000 });

try {
  // 1. Le film en temps réel.
  if (parties.includes('1')) {
    const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, recordVideo: { dir: tmp, size: { width: 390, height: 844 } } });
    const t0 = Date.now();
    const page = await ctx.newPage();
    await page.goto(base);
    await pret(page);
    await surLaCarte(page);
    await page.waitForTimeout(2500);
    const b = await page.locator('[data-garde]').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    const appui = Date.now();
    await page.mouse.down();
    const releves = [];
    while (Date.now() - appui < 1000) { releves.push({ t: (Date.now() - appui) / 1000, ...(await etat(page)) }); await page.waitForTimeout(25); }
    await page.mouse.up();
    while (Date.now() - appui < 4000) { releves.push({ t: (Date.now() - appui) / 1000, ...(await etat(page)) }); await page.waitForTimeout(40); }
    const decalage = (appui - t0) / 1000;
    await ctx.close();
    const premier = releves.find((r) => r.fait), dernier = releves[releves.length - 1];
    dire(premier && premier.t >= 0.85 && premier.t <= 1.05, 'tenu, le bouton garde la place vers 0,9 s', premier ? `gardée à ${premier.t.toFixed(2)} s (${releves.length} relevés)` : 'jamais gardée');
    dire(releves.every((r) => r.fait || r.garde <= 0.05), 'jamais deux ambres : la lampe ne s\'allume qu\'une fois l\'ambre du bouton parti', `lampe à ${(releves.filter((r) => !r.fait).reduce((m, r) => Math.max(m, r.garde), 0) * 100).toFixed(1)} % au plus avant`);
    dire(dernier.garde > 0.8, 'la lampe de ta table passe à l\'ambre', `${(dernier.garde * 100).toFixed(0)} % à ${dernier.t.toFixed(1)} s ; « ${dernier.dit} »`);
    const webm = path.join(tmp, readdirSync(tmp).find((f) => f.endsWith('.webm')));
    const mp4 = path.join(preuves, `${d}-accueil-maintiens-temps-reel-r4.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', '-preset', 'slow', '-movflags', '+faststart', mp4]);
    // L'instant de l'appui dans le film : le film ne commence pas tout à fait avec la page. On cherche l'image où le
    // bord du bouton quitte l'ambre (la place gardée, 0,9 s après l'appui) ; l'appui est 0,9 s avant.
    const bx = Math.round(b.x + b.width / 2), by = Math.round(b.y + 1), deb = Math.max(0, decalage - 1);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', deb.toFixed(2), '-t', '4', '-i', mp4, '-vf', 'fps=50', path.join(tmp, 'v%04d.png')]);
    let garde = null, avant = false;
    for (const [i, f] of readdirSync(tmp).filter((x) => /^v\d+\.png$/.test(x)).sort().entries()) {
      const [r, g, bl] = execFileSync('convert', [path.join(tmp, f), '-crop', `1x1+${bx}+${by}`, '-depth', '8', 'txt:']).toString().match(/\((\d+),(\d+),(\d+)/).slice(1).map(Number);
      const ambre = r > 180 && g > 100 && g < 215 && bl < 130;
      if (avant && !ambre) { garde = deb + i / 50; break; }
      avant = ambre;
    }
    dire(garde !== null, 'dans le film, le bord du bouton quitte l\'ambre', garde !== null ? `à ${garde.toFixed(2)} s du début du film` : 'pas trouvé');
    const zero = garde !== null ? garde - 0.9 : decalage;
    const images = [];
    for (let k = 0; k < 8; k++) {
      const f = path.join(tmp, `b${k}.png`);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', (zero + 0.6 + k * 0.4).toFixed(2), '-i', mp4, '-frames:v', '1', f]);
      images.push(f);
    }
    const bande = path.join(tmp, 'bande.png');
    execFileSync('montage', [...images, '-tile', '8x1', '-geometry', '195x422+3+3', '-background', '#0A0B10', bande]);
    execFileSync('convert', [bande, '-strip', '-quality', '80', '-define', 'webp:method=6', path.join(preuves, `${d}-accueil-maintiens-temps-reel-r4-bande.webp`)]);
    console.log(`       film : ${path.relative(racine, mp4)}, ${(statSync(mp4).size / 1048576).toFixed(2)} Mo ; appui à ${decalage.toFixed(2)} s du début`);
  }
  // 2. Au clavier, un appui.
  if (parties.includes('2')) for (const touche of ['Space', 'Enter']) {
    const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(base);
    await pret(page);
    await surLaCarte(page);
    await page.waitForTimeout(800);
    await page.focus('[data-garde]');
    await page.keyboard.press(touche);
    await page.waitForTimeout(1800);
    const e = await etat(page);
    dire(e.fait && e.dit.startsWith('Place gardée') && e.garde > 0.8, `au clavier, un appui sur ${touche === 'Space' ? 'Espace' : 'Entrée'} garde la place`, `« ${e.dit} », lampe ${(e.garde * 100).toFixed(0)} %`);
    // « Place gardée » se voit une fois : sur le bouton ; la ligne dessous ne le dit qu'au lecteur d'écran.
    const vu = await page.evaluate(() => { const d = document.querySelector('[data-garde-dit]'), c = d.querySelector('.visuellement-cache'); return { cache: c?.textContent ?? '', visible: [...d.childNodes].filter((n) => n !== c).map((n) => n.textContent).join(''), bouton: document.querySelector('[data-garde]').textContent.trim(), bord: getComputedStyle(document.querySelector('[data-garde]')).borderTopColor }; });
    dire(vu.bouton === 'Place gardée' && vu.cache.startsWith('Place gardée') && !vu.visible.includes('Place gardée'), '« Place gardée » se voit une fois (le bouton), la ligne dessous le dit au lecteur d\'écran', `bouton « ${vu.bouton} », ligne vue « ${vu.visible} », dite d'abord « ${vu.cache.trim()} »`);
    dire(vu.bord === 'rgb(247, 247, 249)', 'le bouton gardé en blanc plein, jamais grisé', vu.bord);
    // 3. Jamais deux ambres, la place gardée, à chaque arrêt.
    if (touche === 'Space') {
      const ys = await page.evaluate(() => [0].concat([...document.querySelectorAll('.recit, .pied')].map((c) => { const t = c.closest('.temps') || c; const r = t.getBoundingClientRect(); return Math.max(0, Math.round(r.bottom + scrollY - innerHeight)); })));
      const vu = [];
      for (const y of ys) {
        await page.evaluate((yy) => scrollTo(0, yy), y);
        await page.waitForTimeout(1500);
        const r = await page.evaluate(() => ({ bouton: [...document.querySelectorAll('.bouton')].some((b) => { const q = b.getBoundingClientRect(); return q.bottom > 0 && q.top < innerHeight; }), garde: window.__b.etat().garde }));
        vu.push(`${y} px : ${r.bouton ? 'bouton ambre' : 'pas de bouton ambre'}, lampe ${(r.garde * 100).toFixed(0)} %`);
        dire(!(r.bouton && r.garde > 0.05), `place gardée, arrêt à ${y} px : jamais la lampe ambre et un bouton ambre ensemble`, vu[vu.length - 1]);
      }
    }
    await ctx.close();
  }
} finally {
  await nav.close();
  await arreter();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(fautes ? `${fautes} faute(s)` : 'tout est tenu');
process.exitCode = fautes ? 1 : 0;

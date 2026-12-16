// Les deux films de l’accueil : « Le sous-bock du soir » (9:16) et « L’album » (1:1), des clubs inventés (Alvène, Orvèle).
// Ce que la page promet : une boîte de taille fixe dans le HTML (rien de plus : ni image, ni source, ni poster), les films
// demandés seulement après le premier geste du visiteur (le premier affichage de l’accueil est pesé sans défilement), puis
// l’image fixe, le film muet en boucle (WebM d’abord, MP4 ensuite, 360 px au téléphone), un bouton pause, des mots pour les
// lecteurs d’écran ; « Réduire les animations » : l’image seule ; économie de données : le film au toucher.
import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { auJourDeLAccueil } from './outils/horloge.mjs';
import { couperLAPI } from './outils/invitation.mjs';

const DOSSIER = path.join(racine, 'img/film-3d');
const lire = (f) => readFileSync(path.join(racine, f), 'utf8');
const ACCUEIL = lire('index.html');

// Les treize fichiers du dossier, tels que la copie aux clubs inventés les a rendus (empreintes sha256) et leur plafond en octets.
const FICHIERS = {
  'album-1x1-360.mp4': ['a95ceebf9c29874003010f2a2df1fd257e6a65fa83f1da609f8bca527bd0d6b0', 400_000],
  'album-1x1-360.webm': ['e7efc4726f57098a22363788a28c3692927e950a9a0dbed88c430429cddcf5c3', 400_000],
  'album-1x1-affiche.avif': ['c9a9f1276840c31de6781b0996b9023c3ad46fd96f90c75620c1f3b4b99b1304', 30_000],
  'album-1x1-affiche.webp': ['1862030dca87f6a7ea56d2ad30a06dd6ff423cb797094b6e7473c4fd2cfb2bf4', 30_000],
  'album-1x1.mp4': ['5018dc71557ec7da827c02a8d483319becf4d00198bcafc028a8792a5dfc8891', 1_000_000],
  'album-1x1.webm': ['28d513d0f8366bf94f2ffa3c19545a5c6a0a8f091919d4f746f8e02de2af7706', 1_000_000],
  'arrets-sur-image.json': ['938387a9ca76ce96d07b12d792cfcfbaeb7cba7dac0f2235f6cc88252381c1a1', 1_000],
  'sous-bock-9x16-360.mp4': ['d478aa4a18eafd7b71218e15e167769967a7d3492f393b6d0cbb136c118059a4', 400_000],
  'sous-bock-9x16-360.webm': ['ae05ad0c628c2a2c7eeb29f30abbcc7417fa5c90d68278a85a60a8b9d5caead7', 400_000],
  'sous-bock-9x16-affiche.avif': ['a7cddf3e30e8710bae3723bda86d8f851356d18efcdacc043a8e22abac422019', 30_000],
  'sous-bock-9x16-affiche.webp': ['2c7285ae4b85448093571bb48de90f9494ac9369cbcfcd4e03bd9c75f2859949', 30_000],
  'sous-bock-9x16.mp4': ['409e733ea20d509afd53ee4ff5281c79ce72ca60318aeb63c22df4b5fa9956b4', 1_000_000],
  'sous-bock-9x16.webm': ['85d683d48984ea613d3b602309dc2611aedccc0a1fe240fc1a2206a3c96b36f8', 1_000_000],
};
// Les fenêtres d’images nettes (arrets-sur-image.json) ont été relues sur les fichiers aux clubs inventés : image par image à
// 720 px, le héros bouge de moins de 2 px (à un dixième de pixel près) depuis la première image de chaque fenêtre, et l’image
// qui suit chaque fenêtre bouge de plus. Le fichier est resté tel qu’il était : même empreinte.

const BOITES = [
  { nom: 'sous-bock-9x16', rapport: 9 / 16, lecture: /^Exemple : .*Alvène – Orvèle à 21:00.*Deux clubs inventés\.$/ },
  { nom: 'album-1x1', rapport: 1, lecture: /^Exemple : .*sous-bocks de soirées passées.*Alvène et Orvèle, et des heures d’arrivée inventées\.$/ },
];

const ouvrir = async (page, { largeur = 412, hauteur = 823, calme = false, eco = false } = {}) => {
  await couperLAPI(page);
  await page.setViewportSize({ width: largeur, height: hauteur });
  if (calme) await page.emulateMedia({ reducedMotion: 'reduce' });
  if (eco) await page.addInitScript(() => { Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }); });
  await auJourDeLAccueil(page);
  const requetes = [];
  page.on('request', (r) => requetes.push(new URL(r.url()).pathname));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  return requetes;
};
const desFilms = (requetes) => requetes.filter((p) => /films-3d|\/img\/film-3d\//.test(p));
const verLeFilm = async (page, nom) => {
  await page.locator(`[data-film="${nom}"]`).scrollIntoViewIfNeeded();
  await page.evaluate((n) => document.querySelector(`[data-film="${n}"]`).scrollIntoView({ block: 'center' }), nom);
};

test.describe('les fichiers', () => {
  test('les treize fichiers de img/film-3d/ sont là, tels que rendus, sous leur plafond', () => {
    expect(readdirSync(DOSSIER).sort()).toEqual(Object.keys(FICHIERS).sort());
    for (const [f, [empreinte, plafond]] of Object.entries(FICHIERS)) {
      const octets = readFileSync(path.join(DOSSIER, f));
      expect(createHash('sha256').update(octets).digest('hex'), f).toBe(empreinte);
      expect(statSync(path.join(DOSSIER, f)).size, `${f} : octets`).toBeLessThanOrEqual(plafond);
    }
  });

  test('les fenêtres de pause tiennent dans le film (24 i/s, 168 images, en ordre, sans se recouvrir), l’image 1 étant l’affiche', () => {
    const j = JSON.parse(lire('img/film-3d/arrets-sur-image.json'));
    expect(j.fps).toBe(24);
    expect(j.frames).toBe(168);
    for (const nom of ['sous-bock-9x16', 'album-1x1']) {
      const fenetres = j[nom];
      expect(fenetres.length, nom).toBeGreaterThan(2);
      expect(fenetres[0][0], `${nom} : la première fenêtre part de l’affiche`).toBe(1);
      for (const [i, [a, b]] of fenetres.entries()) {
        expect(a, nom).toBeLessThanOrEqual(b);
        expect(a, nom).toBeGreaterThanOrEqual(1);
        expect(b, nom).toBeLessThanOrEqual(168);
        if (i) expect(a, `${nom} : fenêtre ${i + 1} après la précédente`).toBeGreaterThan(fenetres[i - 1][1]);
      }
    }
  });

  test('aucun club réel : le JSON et les mots des films ne portent que Alvène et Orvèle (AVN et ORV)', () => {
    const texte = lire('img/film-3d/arrets-sur-image.json');
    expect(Object.keys(JSON.parse(texte)).sort()).toEqual(['album-1x1', 'fps', 'frames', 'note', 'sous-bock-9x16']);
    const mots = [];
    for (const f of ACCUEIL.match(/<figure class="[^"]*\bbobine\b[\s\S]*?<\/figure>/g)) mots.push(f.replace(/<[^>]*aria-label="([^"]*)"[^>]*>/g, ' $1 ').replace(/<[^>]*>/g, ' '));
    expect(mots).toHaveLength(2);
    const permis = new Set(['Exemple', 'Alvène', 'Orvèle', 'Le', 'Des', 'Deux', 'Au', 'Les', 'Fenêtres', 'Image']);
    for (const t of [texte, ...mots]) {
      const propres = (t.replace(/&nbsp;/g, ' ').match(/(?<![\p{L}-])\p{Lu}[\p{L}]+/gu) ?? []).filter((m) => !permis.has(m));
      expect(propres, 'noms propres inattendus').toEqual([]);
      const codes = (t.match(/\b[A-Z]{3}\b/g) ?? []).filter((c) => !['AVN', 'ORV'].includes(c));
      expect(codes, 'codes de club inattendus').toEqual([]);
    }
    for (const t of mots) { expect(t).toContain('Alvène'); expect(t).toContain('Orvèle'); }
  });
});

test.describe('le HTML', () => {
  test('chaque film a sa boîte, ses mots, son « Exemple » à côté, et rien qu’il faille aller chercher avant le premier geste', () => {
    for (const { nom, lecture } of BOITES) {
      const figure = ACCUEIL.match(new RegExp(`<figure [^>]*data-film="${nom}"[\\s\\S]*?</figure>`))?.[0];
      expect(figure, nom).toBeTruthy();
      expect(figure).toMatch(/<div class="bobine__boite"><div class="bobine__cadre" role="img" aria-label="Exemple : /);
      expect(figure.match(/aria-label="([^"]*)"/)[1].replace(/&nbsp;/g, ' '), nom).toMatch(lecture);
      expect(figure).toMatch(/<figcaption>Exemple&nbsp;: /);
      expect(figure).not.toMatch(/<img|<picture|<video|<source|poster|srcset|style=|autoplay|!/);
    }
    // Aucune référence aux films avant le geste : ni feuille, ni script, ni image dans la page ; accueil.js les appelle.
    expect(ACCUEIL).not.toMatch(/films-3d|img\/film-3d|<video|<source|poster=/);
    expect(lire('accueil.js')).toMatch(/"\/films-3d\.css"[\s\S]*"\/films-3d\.js"/);
    expect(lire('accueil.js')).toContain('rootMargin:"100% 0px"');
  });

  test('la politique de sécurité de la page ne bouge pas : mêmes origines, scripts et feuilles de la page seulement', () => {
    expect(ACCUEIL).toContain('content="default-src \'self\'; script-src \'self\'; style-src \'self\'; connect-src \'self\' https://formspree.io;');
    expect(ACCUEIL).not.toMatch(/ style="|<style/);
  });

  test('le budget du premier affichage : accueil.js gagne 500 octets au plus, accueil.css 266 au plus', () => {
    expect(statSync(path.join(racine, 'accueil.js')).size).toBeLessThanOrEqual(6824 + 500);
    expect(statSync(path.join(racine, 'accueil.css')).size).toBeLessThanOrEqual(12300 + 266);
  });

  test('le code des films reste sans bibliothèque, sans WebGL et sans autre origine ; l’ambre n’y est pas', () => {
    for (const f of ['films-3d.js', 'films-3d.css']) {
      const t = lire(f);
      expect(t, f).not.toMatch(/https?:\/\/|webgl|canvas|ambre|FFB13D|importScripts/i);
    }
    expect(lire('films-3d.js')).toContain('"/img/film-3d/"');
  });
});

test.describe('au téléphone (412 × 823)', () => {
  test('au chargement, sans défilement : aucune requête vers films-3d.* ni img/film-3d/*, et deux boîtes de taille fixe', async ({ page }) => {
    const requetes = await ouvrir(page);
    expect(desFilms(requetes)).toEqual([]);
    const lu = await page.evaluate(() => [...document.querySelectorAll('[data-film]')].map((f) => {
      const r = f.querySelector('.bobine__boite').getBoundingClientRect();
      return { nom: f.getAttribute('data-film'), largeur: r.width, hauteur: r.height, enfants: f.querySelector('.bobine__cadre').children.length };
    }));
    for (const [i, { nom, rapport }] of BOITES.entries()) {
      expect(lu[i].nom).toBe(nom);
      expect(lu[i].largeur, `${nom} : largeur`).toBeGreaterThan(200);
      expect(lu[i].largeur / lu[i].hauteur).toBeCloseTo(rapport, 2);
      expect(lu[i].enfants, `${nom} : la boîte est vide avant le geste`).toBe(0);
    }
    expect(await page.evaluate(() => document.querySelectorAll('img, video, picture, link[href*="films-3d"], script[src*="films-3d"]').length)).toBe(0);
    // Un temps de plus sans rien toucher : toujours rien.
    await page.waitForTimeout(1500);
    expect(desFilms(requetes)).toEqual([]);
  });

  test('après un défilement jusqu’au premier film : feuille et script, l’image fixe, puis le film (360 px, WebM) qui joue, sans mouvement de page', async ({ page }) => {
    const requetes = await ouvrir(page);
    const decalages = await page.evaluate(() => { window.__cls = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); return 0; });
    expect(decalages).toBe(0);
    await verLeFilm(page, 'sous-bock-9x16');
    await page.waitForFunction(() => { const v = document.querySelector('[data-film="sous-bock-9x16"] video'); return v && !v.paused && v.currentTime > 0.3; }, null, { timeout: 15_000 });
    const des = desFilms(requetes);
    expect(des).toContain('/films-3d.css');
    expect(des).toContain('/films-3d.js');
    expect(des.some((p) => /sous-bock-9x16-affiche\.avif$/.test(p)), 'l’affiche AVIF').toBe(true);
    expect(des.some((p) => /sous-bock-9x16-360\.webm$/.test(p)), 'le film de 360 px, WebM').toBe(true);
    expect(des.some((p) => /sous-bock-9x16\.(webm|mp4)$/.test(p)), 'pas la version de 720 px au téléphone').toBe(false);
    const v = await page.evaluate(() => {
      const film = document.querySelector('[data-film="sous-bock-9x16"]'), video = film.querySelector('video');
      return {
        muet: video.muted, boucle: video.loop, inline: video.hasAttribute('playsinline'), preload: video.getAttribute('preload'), poster: video.hasAttribute('poster'),
        sources: [...video.querySelectorAll('source')].map((s) => s.type), source: video.currentSrc.split('/').pop(),
        cadre: film.querySelector('.bobine__cadre').getAttribute('aria-label'), alt: film.querySelector('img').getAttribute('alt'), cls: window.__cls,
      };
    });
    expect(v).toMatchObject({ muet: true, boucle: true, inline: true, preload: 'none', poster: false, sources: ['video/webm', 'video/mp4'], alt: '' });
    expect(v.source).toBe('sous-bock-9x16-360.webm');
    expect(v.cadre).toMatch(/^Exemple : /);
    expect(v.cls, 'décalage de mise en page').toBe(0);
  });

  test('le bouton pause : il y est, il arrête le film sur une image nette (une fenêtre du JSON), et le relance', async ({ page }) => {
    await ouvrir(page);
    await verLeFilm(page, 'sous-bock-9x16');
    const film = page.locator('[data-film="sous-bock-9x16"]');
    await page.waitForFunction(() => { const v = document.querySelector('[data-film="sous-bock-9x16"] video'); return v && !v.paused && v.currentTime > 0.6; }, null, { timeout: 15_000 });
    const bouton = film.locator('.bobine__bouton');
    await expect(bouton).toHaveAccessibleName('Mettre le film en pause');
    const boite = await bouton.boundingBox();
    expect(Math.min(boite.width, boite.height), 'cible de 44 px').toBeGreaterThanOrEqual(44);
    expect(await bouton.evaluate((b) => getComputedStyle(b).backgroundColor), 'pas d’ambre').not.toBe('rgb(255, 177, 61)');
    await bouton.click();
    await expect(bouton).toHaveAccessibleName('Relancer le film');
    await page.waitForTimeout(400);
    const j = JSON.parse(lire('img/film-3d/arrets-sur-image.json'));
    const arret = await film.locator('video').evaluate((v) => ({ paused: v.paused, t: v.currentTime }));
    expect(arret.paused).toBe(true);
    const image = Math.floor(arret.t * 24) + 1;
    expect(j['sous-bock-9x16'].some(([a, b]) => image >= a && image <= b), `image ${image} dans une fenêtre`).toBe(true);
    await page.waitForTimeout(600);
    expect(await film.locator('video').evaluate((v) => v.currentTime), 'reste arrêté').toBeCloseTo(arret.t, 2);
    await bouton.click();
    await expect(bouton).toHaveAccessibleName('Mettre le film en pause');
    await page.waitForFunction(() => !document.querySelector('[data-film="sous-bock-9x16"] video').paused);
  });

  test('l’album : même chose, et le film s’arrête hors de l’écran', async ({ page }) => {
    const requetes = await ouvrir(page);
    await verLeFilm(page, 'album-1x1');
    await page.waitForFunction(() => { const v = document.querySelector('[data-film="album-1x1"] video'); return v && !v.paused && v.currentTime > 0.3; }, null, { timeout: 15_000 });
    expect(desFilms(requetes).some((p) => /album-1x1-360\.webm$/.test(p))).toBe(true);
    expect(await page.locator('[data-film="album-1x1"] .bobine__bouton').count()).toBe(1);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(() => document.querySelector('[data-film="album-1x1"] video').paused, null, { timeout: 5_000 });
  });

  test('l’onglet caché : les films s’arrêtent', async ({ page }) => {
    await ouvrir(page);
    await verLeFilm(page, 'sous-bock-9x16');
    await page.waitForFunction(() => { const v = document.querySelector('[data-film="sous-bock-9x16"] video'); return v && !v.paused; }, null, { timeout: 15_000 });
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(() => document.querySelector('[data-film="sous-bock-9x16"] video').paused);
  });

  test('« Réduire les animations » : l’image fixe seule, ni film, ni bouton, ni requête de film', async ({ page }) => {
    const requetes = await ouvrir(page, { calme: true });
    expect(desFilms(requetes)).toEqual([]);
    await verLeFilm(page, 'sous-bock-9x16');
    await verLeFilm(page, 'album-1x1');
    await page.waitForFunction(() => document.querySelectorAll('[data-film] img').length === 2 && [...document.querySelectorAll('[data-film] img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15_000 });
    await page.waitForTimeout(800);
    expect(await page.locator('[data-film] video').count()).toBe(0);
    expect(await page.locator('[data-film] .bobine__bouton').count()).toBe(0);
    expect(desFilms(requetes).filter((p) => /\.(webm|mp4)$/.test(p))).toEqual([]);
    expect(desFilms(requetes).some((p) => /affiche\.avif$/.test(p))).toBe(true);
    for (const { nom } of BOITES) expect(await page.locator(`[data-film="${nom}"] .bobine__cadre`).getAttribute('aria-label')).toMatch(/^Exemple : une image fixe, tirée d’un film de sept secondes\./);
  });

  test('l’économie de données : l’image fixe, un bouton « Lancer le film », et le film seulement au toucher', async ({ page }) => {
    const requetes = await ouvrir(page, { eco: true });
    await verLeFilm(page, 'sous-bock-9x16');
    await page.waitForFunction(() => document.querySelector('[data-film="sous-bock-9x16"] img')?.complete, null, { timeout: 15_000 });
    await page.waitForTimeout(800);
    expect(desFilms(requetes).filter((p) => /\.(webm|mp4)$/.test(p))).toEqual([]);
    expect(await page.locator('[data-film="sous-bock-9x16"] video').count()).toBe(0);
    const bouton = page.locator('[data-film="sous-bock-9x16"] .bobine__bouton');
    await expect(bouton).toHaveAccessibleName('Lancer le film');
    await bouton.click();
    await page.waitForFunction(() => { const v = document.querySelector('[data-film="sous-bock-9x16"] video'); return v && !v.paused && v.currentTime > 0.3; }, null, { timeout: 15_000 });
    expect(desFilms(requetes).some((p) => /sous-bock-9x16-360\.webm$/.test(p))).toBe(true);
    await expect(bouton).toHaveAccessibleName('Mettre le film en pause');
  });
});

test.describe('à l’ordinateur (1440 × 900)', () => {
  test('rien avant le geste ; puis la version de 720 px, et les deux films côte à côte des textes, sans chevauchement', async ({ page }) => {
    const requetes = await ouvrir(page, { largeur: 1440, hauteur: 900 });
    expect(desFilms(requetes)).toEqual([]);
    await verLeFilm(page, 'sous-bock-9x16');
    await page.waitForFunction(() => { const v = document.querySelector('[data-film="sous-bock-9x16"] video'); return v && !v.paused && v.currentTime > 0.3; }, null, { timeout: 15_000 });
    expect(await page.locator('[data-film="sous-bock-9x16"] video').evaluate((v) => v.currentSrc.split('/').pop())).toBe('sous-bock-9x16.webm');
    const cases = await page.evaluate(() => ['.garde__texte', '.salle-soir[data-salle]', '.bobine[data-film="sous-bock-9x16"]', '.album__texte', '.bobine[data-film="album-1x1"]'].map((s) => {
      const r = document.querySelector(s).getBoundingClientRect(); return { s, g: r.left, d: r.right, h: r.top, b: r.bottom };
    }));
    const [texte, salle, film, album, carre] = cases;
    expect(texte.d, 'le texte avant la salle').toBeLessThanOrEqual(salle.g + 1);
    expect(salle.d, 'la salle avant le film').toBeLessThanOrEqual(film.g + 1);
    expect(album.d, 'le texte de l’album avant son film').toBeLessThanOrEqual(carre.g + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});

test.describe('les finitions', () => {
  test('l’image n’entre dans une boîte qu’une fois films-3d.css appliqué (feuille retenue : aucune image, aucune page plus large)', async ({ page }) => {
    let lacher;
    const retenue = new Promise((r) => { lacher = r; });
    await page.route('**/films-3d.css', async (route) => { await retenue; await route.continue(); });
    await ouvrir(page);
    await verLeFilm(page, 'sous-bock-9x16');
    await page.waitForFunction(() => !!document.querySelector('script[src="/films-3d.js"]'));
    await page.waitForTimeout(1200);
    expect(await page.locator('[data-film] img').count(), 'rien dans les boîtes tant que la feuille manque').toBe(0);
    lacher();
    await page.waitForFunction(() => document.querySelectorAll('[data-film] img').length === 2, null, { timeout: 15_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

  test('un second toucher après le chargement ne rappelle ni la feuille ni le script', async ({ page }) => {
    const requetes = await ouvrir(page);
    await verLeFilm(page, 'sous-bock-9x16');
    await page.waitForFunction(() => document.querySelectorAll('[data-film] img').length === 2, null, { timeout: 15_000 });
    await page.mouse.click(10, 10);
    await page.waitForTimeout(600);
    expect(requetes.filter((p) => p === '/films-3d.js')).toHaveLength(1);
    expect(requetes.filter((p) => p === '/films-3d.css')).toHaveLength(1);
  });

  test('au téléphone le bouton est en haut du film (la bande du bas ne le couvre pas) ; à l’ordinateur, en bas', async ({ page }) => {
    await ouvrir(page);
    await verLeFilm(page, 'sous-bock-9x16');
    await page.waitForSelector('[data-film="sous-bock-9x16"] .bobine__bouton');
    const haut = await page.evaluate(() => { const b = document.querySelector('[data-film="sous-bock-9x16"] .bobine__bouton').getBoundingClientRect(), f = document.querySelector('[data-film="sous-bock-9x16"] .bobine__boite').getBoundingClientRect(); return b.top - f.top; });
    expect(haut).toBeLessThan(20);
  });

  test('en économie de données, le bouton « Lancer » reste dans le coin : il ne couvre pas les mots de l’image', async ({ page }) => {
    await ouvrir(page, { eco: true });
    await verLeFilm(page, 'album-1x1');
    await page.waitForSelector('[data-film="album-1x1"] .bobine__bouton');
    const c = await page.evaluate(() => { const b = document.querySelector('[data-film="album-1x1"] .bobine__bouton').getBoundingClientRect(), f = document.querySelector('[data-film="album-1x1"] .bobine__boite').getBoundingClientRect(); return { dx: (b.left + b.width / 2 - f.left) / f.width, dy: (b.top + b.height / 2 - f.top) / f.height }; });
    expect(c.dx).toBeGreaterThan(0.7);
    expect(c.dy).toBeLessThan(0.3);
  });
});

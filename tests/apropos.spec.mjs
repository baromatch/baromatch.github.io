// À propos, « Pousse la porte » (22 décembre 2026) : un bar en carton, la nuit. Au défilement sa porte s’ouvre, la caméra s’approche
// et s’arrête sur le seuil ; la lumière qui sort porte la phrase de la page et devient son papier. Aucun script : la porte est une
// animation CSS liée au défilement (a-propos.css). Ce que ce fichier garde :
// - le bouton ambre, le seul de la page, entier dans le premier écran, du petit téléphone au grand écran ;
// - à chaque pas du mouvement, aucune image de la porte n’est montrée plus grande que ses pixels (un téléphone ×3, un ordinateur) ;
// - la phrase se lit à 4,5:1 au moins sur ce que le navigateur peint, entière, au-dessus du bandeau du bas ;
// - la porte s’ouvre dans l’ordre, et la page s’arrête sur le seuil, la porte ouverte ;
// - sans mouvement (« Réduire les animations »), et avec le texte agrandi : la même image, fixe, la porte déjà ouverte ;
// - au clavier, un lien de l’ouverture qui prend le focus se voit toujours ; une fois les mots effacés, on ne les touche plus ;
// - seules des transformations et des opacités bougent.
// Ce que la page dit : tests/confiance.spec.mjs ; le reste de sa mise en page : tests/pages-du-jour.spec.mjs.
import { test, expect } from '@playwright/test';
import { lirePng } from './outils/pixels-peints.mjs';

const PAGE = '/a-propos.html';
const AMBRE = 'rgb(255, 177, 61)';
// Aller à un pas du mouvement, de 0 à 100 : la course de la porte, quand elle tient tout l’écran.
const allerA = async (page, pas) => {
  await page.evaluate((p) => {
    const porte = document.querySelector('.porte');
    window.scrollTo({ top: porte.getBoundingClientRect().top + window.scrollY + ((porte.offsetHeight - window.innerHeight) * p) / 100, behavior: 'instant' });
  }, pas);
  await page.evaluate(() => new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); }));
};
const ouvrir = async (page, mouvement = 'no-preference') => {
  await page.emulateMedia({ reducedMotion: mouvement });
  await page.goto(PAGE);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.querySelectorAll('.porte img')].every((i) => i.complete && i.naturalWidth > 0));
};

// ---------- Le premier écran ----------

const TAILLES = [[320, 568], [320, 640], [344, 882], [360, 640], [360, 740], [375, 553], [375, 667], [390, 664], [390, 844], [393, 659], [412, 823], [430, 739], [430, 932],
  [600, 960], [768, 1024], [820, 1180], [1024, 768], [1280, 720], [1366, 768], [1440, 900], [1920, 1080]];
for (const mouvement of ['no-preference', 'reduce']) {
  test(`le bouton ambre, le seul de la page, est entier dans le premier écran, de 320 × 568 à 1 920 × 1 080 (« ${mouvement} »)`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: mouvement });
    for (const [largeur, hauteur] of TAILLES) {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto(PAGE);
      await page.evaluate(() => document.fonts.ready);
      const lu = await page.evaluate((ambre) => {
        const pleins = [...document.querySelectorAll('main *')].filter((e) => getComputedStyle(e).backgroundColor === ambre);
        const r = pleins[0].getBoundingClientRect();
        // Ce qu’on touche au milieu du bouton et à ses quatre bords : lui.
        const points = [[0.5, 0.5], [0.06, 0.5], [0.94, 0.5], [0.5, 0.08], [0.5, 0.92]].map(([x, y]) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y));
        return { pleins: pleins.map((e) => [e.textContent.trim(), e.getAttribute('href')]), haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right, touche: points.every((e) => e === pleins[0]), defile: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      }, AMBRE);
      const ici = `${largeur} × ${hauteur}`;
      expect(lu.pleins, ici).toEqual([['Proposer mon bar', '/pour-les-bars.html#proposer']]);
      expect(lu.haut, ici).toBeGreaterThan(0);
      expect(lu.bas, ici).toBeLessThanOrEqual(hauteur);
      expect(lu.gauche, ici).toBeGreaterThanOrEqual(0);
      expect(lu.droite, ici).toBeLessThanOrEqual(largeur);
      expect(lu.touche, `${ici} : quelque chose couvre le bouton`).toBe(true);
      expect(lu.defile, `${ici} : la page défile de côté`).toBe(0);
    }
  });
}

// Trois portes parallèles (23 décembre 2026 : en trois secondes, on ne savait pas à qui la page parle) : le bar, le fan, la presse, chacune
// avec à qui elle est, au-dessus de ce qu’elle ouvre. À l’ordinateur, sur un même rang.
test('trois portes, chacune avec son nom au-dessus : « Tu tiens un bar », « Tu es fan », « Presse ou partenaire »', async ({ page }) => {
  for (const [largeur, hauteur] of [[390, 664], [390, 844], [1366, 768], [1440, 900]]) {
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto(PAGE);
    await page.evaluate(() => document.fonts.ready);
    const portes = await page.$$eval('.apropos__entrees > li', (li) => li.map((e) => {
      const nom = e.querySelector('.apropos__qui');
      const ouvre = e.querySelector('.scene__bouton, .apropos__quoi');
      const [n, o] = [nom, ouvre].map((x) => x.getBoundingClientRect());
      return { nom: nom.firstChild.textContent.trim(), ouvre: ouvre.textContent.trim(), vu: nom.checkVisibility({ opacityProperty: true }), dessus: n.bottom <= o.top + 0.5, gauche: Math.abs(n.left - o.left) < 1, haut: Math.round(n.top), milieu: Math.round((o.top + o.bottom) / 2), bas: o.bottom };
    }));
    const ici = `${largeur} × ${hauteur}`;
    expect(portes.map((p) => [p.nom, p.ouvre]), ici).toEqual([['Tu tiens un bar', 'Proposer mon bar'], ['Tu es fan', 'Me prévenir'], ['Presse ou partenaire', 'Logos, écrans et contact']]);
    expect(portes.every((p) => p.vu && p.dessus && p.gauche && p.bas <= hauteur), ici).toBe(true);
    if (largeur > 1000) {
      expect(new Set(portes.map((p) => p.haut)).size, `${ici} : les trois noms sur une ligne`).toBe(1);
      expect(Math.max(...portes.map((p) => p.milieu)) - Math.min(...portes.map((p) => p.milieu)), `${ici} : ce qu’elles ouvrent, à la même hauteur`).toBeLessThanOrEqual(1);
    }
  }
});

// ---------- Le mouvement, pas à pas ----------

// Les images de la porte que l’on voit, avec leur taille à l’écran et celle de leur fichier : la salle et la façade porte ouverte,
// toujours là ; et, tant que la porte n’est pas ouverte, ce qui les cache (le mur, la porte fermée, ses trois pas, la table).
const lireLesImages = () => {
  const vu = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  return ['.porte__salle img', '.porte__ouverte', '.porte__mur', '.porte__fermee', '.porte__battant img', '.porte__rayon img'].map((s) => document.querySelector(s)).filter(vu).map((i) => ({ nom: i.currentSrc.replace(/^.*\//, ''), place: i.getBoundingClientRect().width * devicePixelRatio, fichier: i.naturalWidth }));
};
for (const [nom, options] of [['un téléphone ×3 (390 × 844)', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
  ['un iPhone sous les barres de Safari ×3 (390 × 664)', { viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
  ['un ordinateur (1 440 × 900)', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }],
  ['un ordinateur ×2 (1 440 × 900)', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }]]) {
  test(`${nom} : à chaque pas du mouvement, aucune image de la porte plus grande que ses pixels`, async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, ...options });
    const page = await contexte.newPage();
    try {
      await ouvrir(page);
      const agrandies = [];
      let vues = 0;
      for (let pas = 0; pas <= 100; pas += 3) {
        await allerA(page, pas);
        const images = await page.evaluate(lireLesImages);
        expect(images.length, `au pas ${pas}`).toBeGreaterThanOrEqual(2);
        vues += images.length;
        agrandies.push(...images.filter((i) => i.place > i.fichier * 1.01).map((i) => `au pas ${pas}, ${i.nom} : ${i.fichier} px pour ${Math.round(i.place)}`));
      }
      // Deux images à chacun des 34 pas, et celles des premiers pas en plus.
      expect(vues).toBeGreaterThan(85);
      expect(agrandies).toEqual([]);
    } finally {
      await contexte.close();
    }
  });
}

test('la porte s’ouvre dans l’ordre, les mots s’effacent, la page s’arrête sur le seuil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrir(page);
  const lire = () => page.evaluate(() => {
    const vu = (s) => { const e = document.querySelector(s); return getComputedStyle(e).display !== 'none' && Number(getComputedStyle(e).opacity) > 0.99; };
    const decale = new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.porte__battant img')).transform).m41 / document.querySelector('.porte__battant img').offsetWidth;
    // Ce que l’on voit de la porte : ce qui est posé dessus (fermée, puis ses trois pas), sinon la façade porte ouverte, dessous.
    const dessus = ['fermee', 'battant'].filter((n) => vu(`.porte__${n}`)).map((n) => (n === 'battant' ? `battant ${Math.round(-decale * 3) + 1}` : n));
    return { porte: [...dessus, ...(vu('.porte__mur') ? ['mur'] : []), ...(vu('.porte__ouverte') ? [] : ['façade absente'])].join(' + ') || 'ouverte', mots: Number(getComputedStyle(document.querySelector('.apropos__ouverture')).opacity), phrases: [...document.querySelectorAll('.porte__phrase span')].filter((e) => Number(getComputedStyle(e).opacity) > 0.99).length, largeur: document.querySelector('.porte__facade').getBoundingClientRect().width };
  });
  const pas = {};
  for (const p of [0, 5, 11, 17, 25, 40, 57, 61, 67, 75, 100]) { await allerA(page, p); pas[p] = await lire(); }
  expect(Object.values(pas).map((p) => p.porte)).toEqual(['fermee + mur', 'battant 1 + mur', 'battant 2 + mur', 'battant 3 + mur', 'ouverte', 'ouverte', 'ouverte', 'ouverte', 'ouverte', 'ouverte', 'ouverte']);
  expect(pas[0].mots).toBe(1);
  expect(pas[17].mots).toBe(0);
  // La phrase vient quand la lumière est là, ligne après ligne, et reste.
  expect([0, 25, 57, 61, 67, 75, 100].map((p) => pas[p].phrases)).toEqual([0, 0, 0, 1, 2, 3, 3]);
  // La caméra avance, puis s’arrête sur le seuil : du pas 61 à la fin, plus rien ne grandit.
  expect(pas[25].largeur).toBeGreaterThan(pas[0].largeur);
  expect(pas[57].largeur).toBeGreaterThan(pas[25].largeur * 1.3);
  expect(Math.abs(pas[100].largeur - pas[61].largeur)).toBeLessThan(0.5);
});

// ---------- La phrase dans la lumière ----------

// Chaque ligne de la phrase que l’on voit : le pire pixel derrière elle, le texte caché, comparé à la couleur du texte.
const lignesDeLaPhrase = async (page) => {
  const lu = await page.evaluate(() => [...document.querySelectorAll('.porte__phrase span')].filter((e) => Number(getComputedStyle(e).opacity) > 0.99).flatMap((e) => {
    const plage = document.createRange();
    plage.selectNodeContents(e);
    return [...plage.getClientRects()].filter((r) => r.width > 2).map((r) => ({ haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right, couleur: getComputedStyle(e).color.match(/\d+/g).map(Number) }));
  }));
  if (!lu.length) return [];
  await page.evaluate(() => { const f = new CSSStyleSheet(); f.replaceSync('.porte__phrase { color: transparent !important; }'); document.adoptedStyleSheets = [f]; });
  const image = lirePng(await page.screenshot());
  await page.evaluate(() => { document.adoptedStyleSheets = []; });
  const lum = (c) => c.slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
  return lu.map((l) => {
    const texte = lum(l.couleur);
    let pire = Infinity;
    // Le dessin des lettres tient entre 18 et 84 % de la hauteur de leur ligne : les bords de la boîte, vides, ne se lisent pas.
    const [y0, y1] = [l.haut + (l.bas - l.haut) * 0.18, l.haut + (l.bas - l.haut) * 0.84].map(Math.round);
    for (let y = Math.max(0, y0); y < Math.min(image.hauteur, y1); y += 1) for (let x = Math.max(0, Math.round(l.gauche)); x < Math.min(image.largeur, Math.round(l.droite)); x += 1) {
      const d = (y * image.largeur + x) * 4;
      const fond = lum([image.pixels[d], image.pixels[d + 1], image.pixels[d + 2]]);
      pire = Math.min(pire, (Math.max(fond, texte) + 0.05) / (Math.min(fond, texte) + 0.05));
    }
    return { ...l, rapport: Math.round(pire * 100) / 100 };
  });
};
const LECTURES = [[320, 640], [360, 640], [375, 667], [390, 664], [390, 844], [430, 739], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080]];
test('sur le seuil, la phrase est entière dans la lumière, à 4,5:1 au moins sur ce que le navigateur peint, au-dessus du bandeau du bas', async ({ page }, infos) => {
  test.setTimeout(120_000);
  const rapports = [];
  for (const [largeur, hauteur] of LECTURES) {
    await page.setViewportSize({ width: largeur, height: hauteur });
    await ouvrir(page);
    for (const pas of [59, 71, 85, 100]) {
      await allerA(page, pas);
      const ici = `${largeur} × ${hauteur}, au pas ${pas}`;
      const lignes = await lignesDeLaPhrase(page);
      const bandeau = await page.evaluate(() => { const m = document.querySelector('.menu'); return getComputedStyle(m).position === 'fixed' ? m.getBoundingClientRect().top : window.innerHeight; });
      // Trois lignes, de plus en plus larges, comme la lumière.
      expect(lignes.length, ici).toBe(pas < 64 ? 1 : 3);
      const largeurs = lignes.map((l) => l.droite - l.gauche);
      expect(largeurs, ici).toEqual([...largeurs].sort((a, b) => a - b));
      for (const l of lignes) {
        expect(l.rapport, ici).toBeGreaterThanOrEqual(4.5);
        expect(l.haut, ici).toBeGreaterThan(0);
        expect(l.bas, ici).toBeLessThanOrEqual(bandeau);
        expect(l.gauche, ici).toBeGreaterThanOrEqual(0);
        expect(l.droite, ici).toBeLessThanOrEqual(largeur);
      }
      rapports.push(...lignes.map((l) => l.rapport));
    }
  }
  infos.annotations.push({ type: 'contraste peint', description: `la ligne la plus faible : ${Math.min(...rapports)}:1 (${rapports.length} lignes)` });
});

// ---------- Sans mouvement ----------

for (const [nom, preparer] of [
  ['« Réduire les animations »', async (page) => { await ouvrir(page, 'reduce'); }],
  ['le texte à 200 %', async (page) => { await ouvrir(page); await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); }],
]) {
  test(`${nom} : une image fixe, la porte déjà ouverte, la même phrase dans la lumière`, async ({ page }) => {
    for (const [largeur, hauteur] of [[320, 568], [390, 844], [1280, 800]]) {
      const ici = `${largeur} × ${hauteur}`;
      await page.setViewportSize({ width: largeur, height: hauteur });
      await preparer(page);
      const lu = await page.evaluate(() => {
        const montre = (s) => { const e = document.querySelector(s); const c = getComputedStyle(e); return c.display !== 'none' && Number(c.opacity) === 1; };
        return {
          animations: document.getAnimations().filter((a) => a.effect.target.closest('main')).length,
          porte: ['mur', 'fermee', 'battant', 'rayon', 'ouverte'].filter((n) => montre(`.porte__${n}`)),
          scene: getComputedStyle(document.querySelector('.porte__scene')).position,
          phrases: [...document.querySelectorAll('.porte__phrase span')].filter((e) => Number(getComputedStyle(e).opacity) === 1).length,
          // Les mots, puis la porte dessous (au téléphone) ou à côté : jamais l’un sur l’autre.
          mots: document.querySelector('.apropos__mots').getBoundingClientRect().toJSON(),
          facade: document.querySelector('.porte__enseigne text').getBoundingClientRect().toJSON(),
        };
      });
      expect(lu, ici).toMatchObject({ animations: 0, porte: ['ouverte'], scene: 'relative', phrases: 3 });
      expect(lu.facade.top > lu.mots.bottom || lu.facade.left > lu.mots.right, `${ici} : l’enseigne est sur les mots`).toBe(true);
      await page.locator('.porte__phrase').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.evaluate(() => new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); }));
      const lignes = (await lignesDeLaPhrase(page)).filter((l) => l.haut > 0 && l.bas < hauteur - 90);
      expect(lignes.length, ici).toBeGreaterThanOrEqual(3);
      for (const l of lignes) expect(l.rapport, ici).toBeGreaterThanOrEqual(4.5);
    }
  });
}

// La page n’a pas de script, et n’en demande pas : JavaScript coupé, la porte s’ouvre pareil.
test('sans script : la page n’en charge aucun, et la porte s’ouvre quand même', async ({ browser, baseURL }) => {
  const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const page = await contexte.newPage();
  const scripts = [];
  page.on('request', (r) => { if (r.resourceType() === 'script') scripts.push(r.url()); });
  try {
    await page.goto(PAGE);
    expect(await page.locator('script:not([type="application/ld+json"])').count()).toBe(0);
    await expect(page.locator('.porte__fermee')).toHaveCSS('opacity', '1');
    await expect(page.locator('.porte__mur')).toHaveCSS('opacity', '1');
    await page.mouse.move(200, 400);
    await page.mouse.wheel(0, 900);
    for (const nom of ['fermee', 'battant', 'mur']) await expect(page.locator(`.porte__${nom}`)).toHaveCSS('opacity', '0');
    await expect(page.locator('.porte__ouverte')).toBeVisible();
    await expect(page.locator('.porte__phrase span').last()).toHaveCSS('opacity', '1');
    expect(scripts).toEqual([]);
  } finally {
    await contexte.close();
  }
});

// ---------- Au clavier, au doigt ----------

test('au clavier : chaque lien de l’ouverture se voit quand il a le focus, même en revenant du milieu de la porte', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrir(page);
  const liens = page.locator('.apropos__entrees a');
  await expect(liens).toHaveCount(3);
  for (const depart of [0, 40, 100]) for (let i = 0; i < 3; i += 1) {
    await page.evaluate(() => document.activeElement?.blur());
    await allerA(page, depart);
    await liens.nth(i).focus();
    await page.evaluate(() => new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); }));
    const lu = await liens.nth(i).evaluate((e) => {
      const r = e.getBoundingClientRect();
      const ici = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { opacite: Number(getComputedStyle(e.closest('.apropos__ouverture')).opacity), haut: r.top, bas: r.bottom, touche: ici === e || e.contains(ici) };
    });
    expect(lu.opacite, `lien ${i + 1}, parti du pas ${depart}`).toBe(1);
    expect(lu.haut).toBeGreaterThanOrEqual(0);
    expect(lu.bas).toBeLessThanOrEqual(844);
    expect(lu.touche, `lien ${i + 1}, parti du pas ${depart} : quelque chose le couvre`).toBe(true);
  }
});

test('une fois les mots effacés, on ne touche plus leurs liens sans les voir', async ({ page }) => {
  for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
    await page.setViewportSize({ width: largeur, height: hauteur });
    await ouvrir(page);
    for (const pas of [14, 20, 35, 60, 100]) {
      await allerA(page, pas);
      const trouves = await page.evaluate(() => {
        const liens = new Set();
        for (let x = 10; x < innerWidth; x += 24) for (let y = 10; y < innerHeight - 70; y += 24) { const a = document.elementFromPoint(x, y)?.closest('.apropos__ouverture a'); if (a) liens.add(a.textContent.trim()); }
        return [...liens];
      });
      expect(trouves, `${largeur} px, au pas ${pas}`).toEqual([]);
    }
  }
});

// ---------- Ce qui bouge, et les couleurs forcées ----------

test('seules des transformations et des opacités bougent, au rythme du défilement', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrir(page);
  const lu = await page.evaluate(() => document.getAnimations().filter((a) => a.effect.target?.closest?.('main')).map((a) => ({
    nom: a.animationName,
    suitLeDefilement: a.timeline instanceof ViewTimeline,
    proprietes: [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((p) => !['offset', 'computedOffset', 'easing', 'composite'].includes(p)),
  })));
  expect(lu.length).toBeGreaterThan(8);
  expect(lu.filter((a) => !a.suitLeDefilement).map((a) => a.nom)).toEqual([]);
  expect(lu.filter((a) => a.proprietes.some((p) => !['transform', 'opacity'].includes(p))).map((a) => `${a.nom} : ${a.proprietes}`)).toEqual([]);
});

test('couleurs forcées : les quatre boutons ont un bord', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto(PAGE);
  const bords = await page.$$eval('main :is(.scene__bouton, .bouton-encre, .apropos__bouton)', (boutons) => boutons.map((e) => [e.textContent.trim(), parseFloat(getComputedStyle(e).borderTopWidth) >= 1]));
  expect(bords).toEqual([['Proposer mon bar', true], ['Proposer mon bar', true], ['Me prévenir', true], ['Écrire à Baromatch', true]]);
});

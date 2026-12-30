// « Ce soir » : on touche son match, l’affiche et la phrase à dire suivent (dessin B, accepté par le propriétaire le 30 décembre 2026).
// Sur un téléphone dont le navigateur garde ses barres (390 × 664), tout tient au premier écran : le jour, les matchs, leurs heures, l’affiche,
// la phrase, le bouton. Rien de tout cela ne demande de script. Chaque soir a le sien : un match, sept, vingt et un, aucun, tout commencé, la nuit.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { contenuDuScenario } from './outils/site-genere.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { controlerLaPage } from '../generateur/controle.mjs';
import { heureDeParis, jourDeParis } from '../generateur/heure.mjs';

const CHEMIN = '/ce-soir/';
const REELLE = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
const INVENTE = `scenario:${path.join(racine, 'tests', 'donnees', 'scenario.json')}`;
const ORIGINE = 'https://baromatch.test';
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.avif': 'image/avif' };
const sansBar = chargerLeContenu(racine);
const avecBars = contenuDuScenario();
const lisse = (texte) => texte.replace(/[\s\u00a0\u202f]+/g, ' ').trim();

const SEPT = '2026-12-30T17:20:00Z';
const SOIRS = {
  'sept matchs, à deux heures': SEPT,
  'un seul match': '2027-01-01T17:20:00Z',
  'deux matchs': '2026-12-21T17:00:00Z',
  'douze matchs': '2026-12-19T09:00:00Z',
  'vingt et un matchs, un samedi matin': '2027-01-02T09:00:00Z',
  'dix-huit matchs à la même heure': '2027-01-27T17:20:00Z',
  'aucun match': '2026-12-31T17:20:00Z',
  'tout est commencé': '2026-12-30T20:30:00Z',
  'après minuit': '2027-01-02T23:10:00Z',
};
const PETIT = { width: 390, height: 664 };

const construire = async (maintenant, { source = REELLE, contenu = sansBar } = {}) => {
  const site = await construireEnMemoire({ source, maintenant: Date.parse(maintenant), racine, contenu });
  return { site, page: site.pages.find((p) => p.chemin === CHEMIN) };
};
const montrer = async (onglet, page, maintenant, taille = PETIT) => {
  await onglet.setViewportSize(taille);
  await onglet.route(`${ORIGINE}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === CHEMIN) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: page.contenu });
    const type = TYPES[path.extname(pathname)];
    try { return route.fulfill({ contentType: type, body: readFileSync(path.join(racine, pathname)) }); } catch { return route.fulfill({ status: 404, body: '' }); }
  });
  await onglet.clock.setFixedTime(new Date(maintenant));
  await onglet.goto(`${ORIGINE}${CHEMIN}`);
};
const ouvrir = async (onglet, maintenant, { taille, ...options } = {}) => {
  const { site, page } = await construire(maintenant, options);
  await onglet.emulateMedia({ reducedMotion: 'reduce' });
  await montrer(onglet, page, maintenant, taille);
  await onglet.evaluate(() => document.fonts.ready);
  const jour = jourDeParis(Date.parse(maintenant));
  return { site, page, matchs: site.donnees.matchs.filter((m) => !m.statut && jourDeParis(m.debut) === jour) };
};
// Les mots entiers dans l’écran, tels que l’œil les voit.
const vus = async (onglet) => lisse(await onglet.evaluate(() => {
  const mots = [];
  const marche = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
  while (marche.nextNode()) {
    const { currentNode: noeud } = marche;
    const parent = noeud.parentElement;
    if (!noeud.data.trim() || parent.closest('script, style, .visuellement-cache') || !parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const zone = document.createRange();
    zone.selectNodeContents(noeud);
    const { top, bottom, left, right } = zone.getBoundingClientRect();
    if (right - left > 1 && top >= 0 && bottom <= innerHeight && left >= -1 && right <= innerWidth + 1) mots.push(noeud.data);
  }
  return mots.join(' ');
}));
const entier = (onglet, choix) => onglet.locator(choix).first().evaluate((x) => {
  const { top, bottom, left, right, width } = x.getBoundingClientRect();
  return width > 0 && top >= 0 && bottom <= innerHeight && left >= -8 && right <= innerWidth + 8;
});
const VUE = '.choix input:checked ~ .vue';
// Un lien d’un endroit à l’autre de la page y arrive, et aucun endroit n’a deux fois le même nom. Rend celui où mène « Et N autres ».
const sansLienPerdu = (page) => {
  const noms = [...page.contenu.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
  expect(noms.filter((id, i) => noms.indexOf(id) !== i)).toEqual([]);
  for (const [, cible] of page.contenu.matchAll(/ href="#([^"]+)"/g)) expect(noms, `#${cible}`).toContain(cible);
  return page.contenu.match(/<li class="choix__autres"><a href="#([^"]+)"/)?.[1] ?? null;
};

for (const taille of [PETIT, { width: 390, height: 844 }, { width: 360, height: 640 }, { width: 412, height: 785 }]) {
  test(`${taille.width} × ${taille.height}, sept matchs : le jour, chaque match, ses deux heures, l’affiche, la phrase et le bouton, sans défiler`, async ({ page: onglet }) => {
    const { matchs } = await ouvrir(onglet, SEPT, { taille });
    expect(matchs).toHaveLength(7);
    const vu = await vus(onglet);
    for (const m of matchs) for (const mot of [m.domicile.court, m.exterieur.court, heureDeParis(m.debut)]) expect(vu).toContain(lisse(mot));
    expect(vu).toContain('Mercredi 30 décembre : 7 matchs, à 20:30 et à 21:15.');
    expect(vu).toContain('« Vous passez Fulham – Arsenal à 20:30, avec le son ? »');
    expect(vu).toMatch(/bar sportif/);
    for (const choix of [`${VUE} .belle`, `${VUE} .papier`, '.scene__bouton']) expect(await entier(onglet, choix), choix).toBe(true);
    // Grande : l’affiche est ce que l’œil attrape d’abord.
    expect((await onglet.locator(`${VUE} .belle`).boundingBox()).width).toBeGreaterThanOrEqual(taille.width * 0.36);
  });
}

test('on touche un autre match, sans aucun script : l’affiche change ses noms, son heure et ses deux couleurs, la phrase et la lumière suivent', async ({ browser }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const onglet = await contexte.newPage();
  const { page } = await construire(SEPT);
  await onglet.setViewportSize(PETIT);
  await onglet.route(`${ORIGINE}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === CHEMIN) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: page.contenu });
    try { return route.fulfill({ contentType: TYPES[path.extname(pathname)], body: readFileSync(path.join(racine, pathname)) }); } catch { return route.fulfill({ status: 404, body: '' }); }
  });
  await onglet.goto(`${ORIGINE}${CHEMIN}`);
  const visibles = onglet.locator('.vue').filter({ visible: true });
  const dit = async () => lisse(await visibles.innerText());
  await expect(visibles).toHaveCount(1);
  const [avant, encresAvant] = [await dit(), await visibles.locator('.plaque > circle').evaluateAll((l) => l.map((c) => c.getAttribute('fill')))];
  const haut = (await visibles.boundingBox()).y;
  await onglet.getByText('Liverpool', { exact: true }).filter({ visible: true }).last().tap();
  await expect(visibles).toHaveCount(1);
  expect(await dit()).toContain('« Vous passez Aston Villa – Liverpool à 21:15, avec le son ? »');
  expect(await dit()).not.toBe(avant);
  expect(await visibles.locator('.heure text').first().textContent()).toBe('21');
  expect(await visibles.locator('.plaque > circle').evaluateAll((l) => l.map((c) => c.getAttribute('fill')))).not.toEqual(encresAvant);
  // Rien ne bouge autour : l’affiche suivante est posée à la même place, et une seule lumière reste allumée.
  expect((await visibles.boundingBox()).y).toBe(haut);
  expect(await onglet.locator('.scene__ecrans').evaluateAll((l) => l.map((x) => getComputedStyle(x).opacity).filter((o) => o === '1').length)).toBe(1);
  await contexte.close();
});

test('au clavier : les flèches passent d’un match à l’autre, la ligne choisie se voit, chaque ligne a un nom', async ({ page: onglet }) => {
  await ouvrir(onglet, SEPT);
  const groupe = onglet.getByRole('radiogroup', { name: 'Touche le tien' });
  await expect(groupe.getByRole('radio')).toHaveCount(7);
  await groupe.getByRole('radio', { name: /Fulham – Arsenal/ }).focus();
  await onglet.keyboard.press('ArrowDown');
  await expect(groupe.getByRole('radio', { name: /Man United – Sunderland/ })).toBeChecked();
  expect(await onglet.locator('.choix input:checked + label').evaluate((x) => getComputedStyle(x).outlineStyle)).not.toBe('none');
});

for (const [soir, maintenant] of Object.entries(SOIRS)) {
  test(`${soir} : un vrai premier écran à 390 × 664, une seule affiche, le bouton entier, une page sans erreur`, async ({ page: onglet }) => {
    const { page, matchs } = await ouvrir(onglet, maintenant);
    expect(controlerLaPage(page)).toEqual([]);
    const autres = sansLienPerdu(page);
    expect(autres === null || autres === (matchs.length ? 'titre-matchs' : 'titre-prochains')).toBe(true);
    const vu = await vus(onglet);
    const jour = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(maintenant)).replace(/^1 | 1 /, (x) => x.replace('1', '1er'));
    expect(vu.toLowerCase()).toContain(jour);
    if (matchs.length > 1) expect(vu).toContain(`${matchs.length} matchs`);
    await expect(onglet.locator('.vue').filter({ visible: true })).toHaveCount(1);
    for (const choix of ['.vue:visible .belle', '.vue:visible .papier', '.scene__bouton']) expect(await entier(onglet, choix), choix).toBe(true);
    // Jamais plus de lignes que l’écran n’en montre, et aucun match perdu : ceux qui n’y sont pas sont à un geste, tous sur la feuille.
    const lignes = await onglet.locator('.choix label').evaluateAll((l) => l.map((x) => x.getBoundingClientRect().bottom <= innerHeight));
    expect(lignes.every(Boolean), `${lignes.length} lignes`).toBe(true);
    if (matchs.length > lignes.length && lignes.length) {
      await expect(onglet.locator('.choix__autres')).toHaveText(new RegExp(`${matchs.length - lignes.length} autres`));
      const feuille = lisse(page.contenu.slice(page.contenu.indexOf('<div class="feuille')));
      for (const m of matchs) expect(feuille).toContain(`${m.domicile.court} – ${m.exterieur.court}`.replaceAll('&', '&amp;'));
    }
  });
}

test('tous joués, ou chaque match chez un bar : « Et N autres » mène toujours à une liste qui existe', async () => {
  test.setTimeout(120_000);
  // Dix-huit matchs à la même heure, chacun chez un vrai bar : il n’y a plus de liste « sans bar » sur la feuille.
  const [reelle, invente] = [REELLE, INVENTE].map((x) => JSON.parse(readFileSync(x.slice('scenario:'.length), 'utf8')));
  const duSoir = reelle.matches.filter((m) => jourDeParis(Date.parse(m.startAt)) === '2027-01-27');
  const tousAuBar = path.join(mkdtempSync(path.join(tmpdir(), 'a-toucher-')), 'scenario.json');
  writeFileSync(tousAuBar, JSON.stringify({ ...invente, matches: reelle.matches, matchNights: duSoir.map((m) => ({ id: `n-${m.id}`, status: 'OPEN', bar: { id: 'b-zinc' }, match: { id: m.id }, offer: null })) }));
  const auBar = { source: INVENTE, contenu: avecBars };
  expect(sansLienPerdu((await construire('2026-12-30T22:40:00Z')).page)).toBe('titre-prochains');
  expect(sansLienPerdu((await construire('2026-10-23T16:20:00Z', auBar)).page)).toBe(null);
  expect(sansLienPerdu((await construire('2026-10-23T21:01:00Z', auBar)).page)).toBe('titre-prochains');
  expect(sansLienPerdu((await construire(SOIRS['dix-huit matchs à la même heure'], { source: `scenario:${tousAuBar}`, contenu: avecBars })).page)).toBe('titre-bars');
  rmSync(path.dirname(tousAuBar), { recursive: true, force: true });
});

test('tout est commencé : l’affiche porte « Commencé », la phrase ne donne plus une heure passée comme à venir', async ({ page: onglet }) => {
  await ouvrir(onglet, SOIRS['tout est commencé']);
  const vu = await vus(onglet);
  expect(vu).toContain('Commencé');
  expect(vu).not.toMatch(/Vous passez [^?]* à \d\d:\d\d/);
});

test('une page ouverte avant le coup d’envoi et lue après : « Commencé » vient tout seul, et la phrase suit', async ({ page: onglet }) => {
  const { page } = await construire(SEPT);
  await montrer(onglet, page, '2026-12-30T19:40:00Z');
  await onglet.evaluate(() => document.fonts.ready);
  const deSonHeure = (club) => onglet.locator('.choix__heure', { hasText: club }).locator('.choix__quand');
  await expect(deSonHeure('Fulham')).toHaveText('20:30 Commencé');
  await expect(onglet.locator('.choix li', { hasText: 'Fulham' }).locator('.papier')).toContainText('« Vous passez Fulham – Arsenal, avec le son ? »');
  await expect(onglet.locator(`${VUE} .affiche__pastille`)).toHaveText('Commencé');
  await expect(deSonHeure('Liverpool')).toHaveText('21:15');
});

// Ce que l’autocollant couvre (deux noms, l’heure, le papier), et ce que l’affiche cache du papier glissé sous elle.
const couverts = (onglet) => onglet.evaluate(() => {
  const vue = [...document.querySelectorAll('.vue')].find((x) => x.checkVisibility({ visibilityProperty: true }));
  const boites = (n) => { const zone = document.createRange(); zone.selectNodeContents(n); return [...zone.getClientRects()].filter((r) => r.width > 1); };
  const dessous = [];
  const colle = vue.querySelector('.affiche__pastille');
  if (colle?.checkVisibility()) {
    const c = colle.getBoundingClientRect();
    const [x, y] = [c.left + c.width / 2, c.top + c.height / 2];
    const touche = (r) => Math.hypot(x - Math.min(Math.max(x, r.left), r.right), y - Math.min(Math.max(y, r.top), r.bottom)) < colle.offsetWidth / 2 - 1;
    for (const n of vue.querySelectorAll('.belle__noms .nom > span')) if (n.checkVisibility() && boites(n).some(touche)) dessous.push(n.textContent);
    for (const n of vue.querySelectorAll('.belle .heure g:last-of-type text')) if (touche(n.getBoundingClientRect())) dessous.push(n.textContent);
  }
  const papier = vue.querySelector('.papier');
  papier.scrollIntoView({ block: 'center' });
  const marche = document.createTreeWalker(papier, NodeFilter.SHOW_TEXT);
  // Du haut des capitales au milieu des lettres.
  while (marche.nextNode()) {
    const capitales = parseFloat(getComputedStyle(marche.currentNode.parentElement).fontSize) * 0.36;
    for (const r of boites(marche.currentNode)) for (const x of [r.left + 3, (r.left + r.right) / 2, r.right - 3]) for (const y of [(r.top + r.bottom) / 2 - capitales, (r.top + r.bottom) / 2]) if (!papier.contains(document.elementFromPoint(x, y))) dessous.push(marche.currentNode.data.trim());
  }
  return { dessous: [...new Set(dessous)], colle: Boolean(colle?.checkVisibility()), papier: papier.textContent.replace(/\s+/g, ' '), affiche: vue.querySelector('.affiche').getBoundingClientRect().width };
});
test('« Commencé » se colle là où il ne couvre ni un nom ni l’heure ; ailleurs, le papier seul le dit, à toutes les tailles', async ({ page: onglet }) => {
  test.setTimeout(120_000);
  await ouvrir(onglet, SOIRS['tout est commencé']);
  const collees = [];
  for (const [width, height] of [[320, 568], [360, 640], [390, 664], [390, 844], [768, 1024], [844, 390], [1280, 720]]) {
    for (const texte of [100, 125, 200]) {
      await onglet.setViewportSize({ width, height });
      await onglet.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; }, texte);
      for (const etiquette of await onglet.locator('.choix label').all()) {
        await etiquette.click();
        const { dessous, colle, papier } = await couverts(onglet);
        expect(dessous, `${width} × ${height}, texte à ${texte} %`).toEqual([]);
        expect(papier).toMatch(/^Commencé\. /);
        if (colle) collees.push(`${width} ${texte}`);
      }
    }
  }
  expect([...new Set(collees)]).toEqual(expect.arrayContaining(['390 100', '768 100', '1280 100', '1280 125']));
});

test('un seul match, d’un petit téléphone à l’ordinateur : son affiche en grand, et rien de caché, ni le titre, ni le menu, ni le papier', async ({ page: onglet }) => {
  await ouvrir(onglet, '2026-10-23T19:30:00Z', { source: INVENTE, contenu: avecBars });
  for (const [width, height] of [[320, 568], [390, 664], [600, 900], [768, 1024], [844, 390], [1280, 720]]) {
    for (const texte of [100, 200]) {
      const ou = `${width} × ${height}, texte à ${texte} %`;
      await onglet.setViewportSize({ width, height });
      await onglet.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; scrollTo(0, 0); }, texte);
      const { dessous, papier, affiche } = await couverts(onglet);
      expect(dessous, ou).toEqual([]);
      expect(papier, ou).toMatch(/^Commencé\. Un bar le passe : La Cave des Gones/);
      expect(affiche, ou).toBeGreaterThan(110);
      const [bas, haut] = await onglet.evaluate(() => [Math.max(...['.entete', '.titre__h', '.scene__quand'].map((s) => document.querySelector(s).getBoundingClientRect().bottom)), Math.min(...['.affiche', '.papier'].map((s) => document.querySelector(s).getBoundingClientRect().top))]);
      if (width < 900) expect(haut, `${ou} : l’affiche sous le jour`).toBeGreaterThanOrEqual(bas - 6);
    }
  }
});

test('un vrai bar passe ce match : son nom et sa rue prennent la place du conseil, au premier écran ; sans bar, le conseil', async ({ page: onglet }) => {
  // Le vendredi 23 octobre du scénario inventé : Brest – Nice, chez un bar inventé, à Lyon.
  const { page, site } = await ouvrir(onglet, '2026-10-23T16:20:00Z', { source: INVENTE, contenu: avecBars });
  const [match] = site.donnees.matchs.filter((m) => m.soirees.length && jourDeParis(m.debut) === '2026-10-23');
  const { bar } = match.soirees[0];
  const vu = await vus(onglet);
  expect(vu).toContain(lisse(bar.nom));
  expect(vu).toContain(lisse(bar.adresse.split(',')[0]));
  expect(vu).not.toMatch(/bar sportif|Appelle un bar/);
  expect(await entier(onglet, `${await onglet.locator('.choix input').count() ? VUE : '.vue'} .papier`)).toBe(true);
  expect(page.contenu).toContain(`<a class="papier papier--bar" href="/bar/${bar.slugPage ?? ''}`);
});

// ---------- Un soir de la vraie semaine, chez les bars inventés du scénario ----------
// soirees : [un club du match, le bar]. noms : ce qu’un bar change à son nom ou à son adresse.
const soirAuBar = async (soirees, { maintenant = SEPT, noms = {} } = {}) => {
  const [reelle, invente] = [REELLE, INVENTE].map((x) => JSON.parse(readFileSync(x.slice('scenario:'.length), 'utf8')));
  const duSoir = reelle.matches.filter((m) => jourDeParis(Date.parse(m.startAt)) === jourDeParis(Date.parse(maintenant)));
  const fichier = path.join(mkdtempSync(path.join(tmpdir(), 'au-bar-')), 'scenario.json');
  writeFileSync(fichier, JSON.stringify({ ...invente, matches: reelle.matches, bars: invente.bars.map((b) => ({ ...b, ...noms[b.id] })), matchNights: soirees.map(([club, bar], i) => ({ id: `s-${i}`, status: 'OPEN', bar: { id: bar }, match: { id: duSoir.find((m) => `${m.homeTeam} ${m.awayTeam}`.includes(club)).id }, offer: null })) }));
  try { return await construire(maintenant, { source: `scenario:${fichier}`, contenu: avecBars }); } finally { rmSync(path.dirname(fichier), { recursive: true, force: true }); }
};

test('un vrai bar passe le match touché : ce qu’on envoie est ce match, son heure, ce bar et sa rue ; sans bar, la question du soir', async ({ browser }) => {
  const { page } = await soirAuBar([['Fulham', 'b-zinc'], ['Liverpool', 'b-zinc'], ['Liverpool', 'b-comptoir']]);
  expect(controlerLaPage(page)).toEqual([]);
  sansLienPerdu(page);
  const contexte = await browser.newContext({ javaScriptEnabled: false, hasTouch: true, isMobile: true, viewport: PETIT, reducedMotion: 'reduce' });
  const onglet = await contexte.newPage();
  await onglet.route(`${ORIGINE}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === CHEMIN) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: page.contenu });
    try { return route.fulfill({ contentType: TYPES[path.extname(pathname)], body: readFileSync(path.join(racine, pathname)) }); } catch { return route.fulfill({ status: 404, body: '' }); }
  });
  await onglet.goto(`${ORIGINE}${CHEMIN}`);
  const mots = onglet.locator('.envoi').filter({ visible: true });
  const lu = async () => {
    await expect(mots).toHaveCount(1);
    const lien = mots.getByRole('link', { name: 'Envoyer sur WhatsApp' });
    return { phrase: lisse(await mots.locator('.scene__phrase').innerText()), bouton: await mots.locator('.scene__bouton').innerText(), cible: await mots.locator('.scene__bouton').getAttribute('href'), message: lisse(new URL(await lien.getAttribute('href')).searchParams.get('text')) };
  };
  const toucher = (club) => onglet.locator('.choix label', { hasText: club }).tap();
  const place = (await mots.boundingBox()).y;
  const fulham = await lu();
  expect(fulham).toMatchObject({ phrase: 'Envoie aux autres le match, l’heure, le bar et sa rue.', bouton: 'Voir le bar', message: `On regarde Fulham – Arsenal ce soir à 20:30 ? Le Zinc des Amis, 12 Rue Oberkampf, 75011 Paris. https://baromatch.fr/matchs/fulham-arsenal-2026-12-30/` });
  await toucher('Liverpool');
  const liverpool = await lu();
  expect(liverpool).toMatchObject({ phrase: 'Envoie aux autres le match, l’heure et les bars.', bouton: 'Voir les bars' });
  expect(liverpool.message).toMatch(/^On regarde Aston Villa – Liverpool ce soir à 21:15 \? 2 bars le passent, dont Le Comptoir du Canal, 5 Quai de Valmy, 75010 Paris\. https:\/\/baromatch\.fr\/matchs\/aston-villa-liverpool-2026-12-30\/$/);
  await toucher('Coventry');
  expect(await lu()).toEqual({ phrase: 'Ce soir, 2 bars à Paris passent 2 de ces matchs.', bouton: 'Voir les bars', cible: '#titre-bars', message: 'On regarde quoi ce soir ? https://baromatch.fr/ce-soir/' });
  // Rien ne bouge quand on touche, et « Voir le bar » mène au match touché.
  expect((await mots.boundingBox()).y).toBe(place);
  for (const [{ cible }, match] of [[fulham, 'Fulham – Arsenal'], [liverpool, 'Aston Villa – Liverpool']]) await expect(onglet.locator(cible)).toHaveText(match);
  await contexte.close();
});

test('le papier d’un bar : ses écrans et le son, comme il les annonce ; rien de plus s’il n’en dit rien', async () => {
  const papiers = async (bar) => (await soirAuBar([['Fulham', bar]])).page.contenu.match(/<a class="papier papier--bar[\s\S]*?<\/a>/)[0].replace(/<[^>]+>/g, '|');
  for (const [bar, dit] of [['b-zinc', '3 écrans, avec le son'], ['b-coin', '1 écran'], ['b-rennes', 'Avec le son']]) expect(await papiers(bar), bar).toContain(`|${dit}|`);
  expect(await papiers('b-gones')).not.toMatch(/écran|son\|/);
});

test('au bar, rien ne se couvre : ni le jour ni « Touche le tien » sous le papier, ni un nom de club sous « 2 bars »', async ({ page: onglet }) => {
  test.setTimeout(120_000);
  const long = { name: 'Le Grand Café du Marché Couvert', address: '142 bis Avenue de la Grande Armée, 75017 Paris' };
  const clubs = ['Fulham', 'Sunderland', 'Coventry', 'Crystal Palace', 'Newcastle', 'Liverpool', 'Chelsea'];
  const { page } = await soirAuBar(clubs.flatMap((club, i) => [[club, 'b-zinc'], ...(i % 2 ? [[club, 'b-comptoir']] : [])]), { noms: { 'b-zinc': long } });
  expect(page.contenu.match(/class="choix__bars"/g)).toHaveLength(7);
  await onglet.emulateMedia({ reducedMotion: 'reduce' });
  await montrer(onglet, page, SEPT);
  await onglet.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[320, 568], [360, 640], [375, 667], [375, 812], [390, 664], [390, 844], [768, 1024], [1280, 720]]) {
    await onglet.setViewportSize({ width, height });
    for (const i of [0, 1, 3]) {
      await onglet.locator('.choix label').nth(i).click();
      const dessous = await onglet.evaluate(() => {
        const seVoit = (x) => x.checkVisibility({ visibilityProperty: true });
        // Les lettres d’une ligne : du haut des capitales à la ligne de base.
        const lettres = (choix) => [...document.querySelectorAll(choix)].filter(seVoit).flatMap((x) => {
          const zone = document.createRange();
          zone.selectNodeContents(x);
          const corps = parseFloat(getComputedStyle(x).fontSize) * 0.36;
          return [...zone.getClientRects()].filter((r) => r.width > 1).map((r) => ({ mot: x.textContent.trim(), g: r.left, d: r.right, h: (r.top + r.bottom) / 2 - corps, b: (r.top + r.bottom) / 2 + corps }));
        });
        const boites = (choix) => [...document.querySelectorAll(choix)].filter(seVoit).map((x) => { const r = x.getBoundingClientRect(); return { mot: x.textContent.trim().slice(0, 20), g: r.left, d: r.right, h: r.top, b: r.bottom }; });
        const couvre = (x, y) => Math.min(x.d, y.d) - Math.max(x.g, y.g) > 1 && Math.min(x.b, y.b) - Math.max(x.h, y.h) > 1;
        return [['.papier', '.scene__quand, .choix__touche, .choix__quand'], ['.choix__bars', '.choix__club > span:last-child, .choix__touche, .choix__quand']]
          .flatMap(([dessus, sous]) => boites(dessus).flatMap((x) => lettres(sous).filter((y) => couvre(x, y)).map((y) => `${x.mot} sur ${y.mot}`)));
      });
      expect(dessous, `${width} × ${height}, match ${i + 1}`).toEqual([]);
    }
  }
});

for (const nom of [{}, { name: 'Le Grand Café du Marché Couvert', address: '142 bis Avenue de la Grande Armée, 75017 Paris' }]) {
  test(`un seul match, au bar : ${nom.name ? 'un long nom' : 'un nom court'}, ses écrans et le son se lisent sous l’affiche, du petit téléphone à l’ordinateur`, async ({ page: onglet }) => {
    const { page } = await soirAuBar([['Leeds', 'b-zinc']], { maintenant: SOIRS['un seul match'], noms: { 'b-zinc': nom } });
    expect(controlerLaPage(page)).toEqual([]);
    await onglet.emulateMedia({ reducedMotion: 'reduce' });
    await montrer(onglet, page, SOIRS['un seul match']);
    await onglet.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[320, 568], [360, 640], [390, 664], [390, 844], [768, 1024], [1280, 720]]) {
      const ou = `${width} × ${height}`;
      await onglet.setViewportSize({ width, height });
      expect((await couverts(onglet)).dessous, ou).toEqual([]);
      expect(lisse(await onglet.locator('.papier').innerText()), ou).toMatch(/^Un bar le passe : .* Paris 3 écrans, avec le son$/);
      // Sur le plus petit téléphone, la page se déroule de quelques points ; partout ailleurs, le bouton est entier.
      if (width > 320) expect(await entier(onglet, '.scene__bouton'), ou).toBe(true);
    }
  });
}

for (const [soir, maintenant, soirees, suite] of [
  ['sept matchs', SOIRS['tout est commencé'], [], 'Tout a commencé. Prochain coup d’envoi : vendredi 1er à 21:00, Leeds – Everton'],
  ['sept matchs, dont deux chez un bar', SOIRS['tout est commencé'], [['Fulham', 'b-zinc'], ['Liverpool', 'b-comptoir']], 'Tout a commencé. Prochain coup d’envoi : vendredi 1er à 21:00, Leeds – Everton'],
  ['un match', '2027-01-01T20:40:00Z', [], 'Prochain coup d’envoi : demain à 12:30, Cagliari – Genoa Le match de ce soir a commencé.'],
  ['un match, chez un bar', '2027-01-01T20:40:00Z', [['Leeds', 'b-zinc']], 'Prochain coup d’envoi : demain à 12:30, Cagliari – Genoa Le match de ce soir a commencé.'],
]) {
  test(`tout est commencé, ${soir} : la suite est dite, et le bouton reste entier sur un écran court`, async ({ page: onglet }) => {
    const { page } = soirees.length ? await soirAuBar(soirees, { maintenant }) : await construire(maintenant);
    await montrer(onglet, page, maintenant);
    await onglet.evaluate(() => document.fonts.ready);
    for (const taille of [PETIT, { width: 360, height: 640 }]) {
      await onglet.setViewportSize(taille);
      for (let i = await onglet.locator('.choix label').count(); i >= 0; i -= 3) {
        if (i) await onglet.locator('.choix label').nth(i - 1).click();
        expect(await entier(onglet, '.scene__bouton:visible'), `${taille.width} × ${taille.height}`).toBe(true);
      }
      expect(await vus(onglet)).toContain(suite);
    }
  });
}

for (const [nom, taille, police] of [['un petit téléphone', { width: 320, height: 568 }, 16], ['un texte à 200 %', { width: 390, height: 844 }, 32]]) {
  test(`${nom} : rien ne dépasse sur le côté, aucun mot coupé, chaque geste fait 44 px`, async ({ page: onglet }) => {
    await ouvrir(onglet, SEPT, { taille });
    await onglet.evaluate((px) => { document.documentElement.style.fontSize = `${px}px`; }, police);
    expect(await onglet.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const petits = await onglet.locator('.scene a, .scene label, .scene button').evaluateAll((l) => l.filter((x) => x.checkVisibility({ visibilityProperty: true }))
      .map((x) => [x.textContent.trim().slice(0, 40), Math.round(x.getBoundingClientRect().height)]).filter(([, h]) => h > 0 && h < 44));
    expect(petits).toEqual([]);
    const coupes = await onglet.locator('.papier p, .choix label, .choix__quand').evaluateAll((l) => l.filter((x) => x.checkVisibility({ visibilityProperty: true }) && x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent.trim().slice(0, 50)));
    expect(coupes).toEqual([]);
  });
}

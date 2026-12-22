// Les mesures d’une page écrite à la main, dans le navigateur, telle qu’elle est peinte : le texte agrandi, les mots coupés, les
// liens pris dans une phrase, la police qui arrive tard. Pour tests/presse-mesures.spec.mjs (les mêmes que pages-du-jour.spec.mjs).
import { createServer } from 'node:http';
import { expect } from '@playwright/test';

export const agrandir = (page, pourcent) => page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);

export const ouvrir = async (page, chemin, largeur, hauteur = 900) => {
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(chemin);
  await page.evaluate(() => document.fonts.ready);
};

// Ce qui sort de l’écran, les mots coupés (une ligne commence après une espace ou un trait d’union), la ponctuation seule en
// début de ligne, et les étiquettes dont le texte déborde. À passer à page.evaluate.
export const lireLaMiseEnPage = () => {
  const nomDe = (e) => `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className ? `.${e.className.split(' ')[0]}` : ''} « ${e.textContent.replace(/\s+/g, ' ').trim().slice(0, 32)} »`;
  const ecran = document.documentElement.clientWidth;
  const dehors = [...document.querySelectorAll('main *')].filter((e) => e.getClientRects().length && !e.closest('svg, .visuellement-cache'))
    .filter((e) => { const r = e.getBoundingClientRect(); return r.left < -0.5 || r.right > ecran + 0.5; }).map(nomDe);
  const signes = [];
  const parcours = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  while (parcours.nextNode()) {
    const noeud = parcours.currentNode;
    if (!noeud.parentElement.getClientRects().length || noeud.parentElement.closest('.visuellement-cache, svg')) continue;
    let bloc = noeud.parentElement;
    while (/^(inline|contents)/.test(getComputedStyle(bloc).display)) bloc = bloc.parentElement;
    for (let i = 0; i < noeud.nodeValue.length; i += 1) {
      if (/[ \t\n\r]/.test(noeud.nodeValue[i])) continue;
      const plage = document.createRange();
      plage.setStart(noeud, i);
      plage.setEnd(noeud, i + 1);
      const r = [...plage.getClientRects()].find((x) => x.width > 0);
      if (r) signes.push({ noeud, i, bloc, milieu: (r.top + r.bottom) / 2, haut: r.height });
    }
  }
  const coupes = [];
  for (let k = 1; k < signes.length; k += 1) {
    const [avant, ici] = [signes[k - 1], signes[k]];
    if (avant.bloc !== ici.bloc || ici.milieu - avant.milieu <= ici.haut / 2) continue;
    const signe = ici.noeud.nodeValue[ici.i];
    const extrait = `${avant.noeud.nodeValue.slice(Math.max(0, avant.i - 14), avant.i + 1)}|${ici.noeud.nodeValue.slice(ici.i, ici.i + 6)}`;
    const espace = avant.noeud !== ici.noeud || /[ \t\n\r]/.test(avant.noeud.nodeValue.slice(avant.i + 1, ici.i));
    if (',.;:!?»)…'.includes(signe)) coupes.push(`« ${signe} » seul en début de ligne : « ${extrait} »`);
    else if (!espace && !/[-‑–—]/.test(avant.noeud.nodeValue[avant.i])) coupes.push(`mot coupé : « ${extrait} »`);
  }
  const etiquettes = [...document.querySelectorAll('main .exemple')].filter((e) => e.checkVisibility()).map((e) => {
    const boite = e.getBoundingClientRect();
    const plage = document.createRange();
    plage.selectNodeContents(e);
    return [...plage.getClientRects()].filter((l) => l.top < boite.top - 0.5 || l.bottom > boite.bottom + 0.5 || l.left < boite.left - 0.5 || l.right > boite.right + 0.5).length;
  });
  return { dehors, coupes, signes: signes.length, etiquettes, defile: document.documentElement.scrollWidth > ecran };
};

// Les liens pris dans une phrase, là où le doigt touche (elementFromPoint) : sur 7 × 7 points de chaque morceau de texte d’un
// lien, c’est ce lien qui répond ; au milieu, il répond sur toute la hauteur de sa ligne, à 0,1 em près. À passer à page.evaluate.
export const toucherLesLiens = () => {
  const nom = (e) => e.textContent.replace(/\s+/g, ' ').trim();
  const repond = (x, y) => document.elementFromPoint(x, y)?.closest('a') ?? null;
  const fautes = [];
  let liens = 0;
  for (const a of document.querySelectorAll('main a[href]')) {
    if (getComputedStyle(a).display !== 'inline' || !a.getClientRects().length || a.closest('.visuellement-cache')) continue;
    let bloc = a.parentElement;
    while (/^(inline|contents)/.test(getComputedStyle(bloc).display)) bloc = bloc.parentElement;
    if (nom(bloc) === nom(a)) continue;
    liens += 1;
    const interligne = parseFloat(getComputedStyle(bloc).lineHeight);
    const taille = parseFloat(getComputedStyle(a).fontSize);
    const bord = (x, depart, sens) => {
      let dedans = depart;
      let dehors = depart + sens;
      while (Math.abs(dehors - depart) < interligne && repond(x, dehors) === a) { dedans = dehors; dehors += sens; }
      for (let i = 0; i < 6; i += 1) { const m = (dedans + dehors) / 2; if (repond(x, m) === a) dedans = m; else dehors = m; }
      return dedans;
    };
    a.scrollIntoView({ block: 'center' });
    const morceaux = [];
    const parcours = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
    while (parcours.nextNode()) {
      if (!parcours.currentNode.nodeValue.trim() || parcours.currentNode.parentElement.closest('.visuellement-cache')) continue;
      const plage = document.createRange();
      plage.selectNodeContents(parcours.currentNode);
      morceaux.push(...[...plage.getClientRects()].filter((r) => r.width > 2));
    }
    for (const r of morceaux) {
      const points = Array.from({ length: 49 }, (_, k) => [r.left + 1 + ((r.width - 2) * (k % 7)) / 6, r.top + 1 + ((r.height - 2) * Math.floor(k / 7)) / 6]);
      const ailleurs = points.map(([x, y]) => repond(x, y)).find((c) => c && c !== a);
      if (ailleurs) fautes.push(`toucher « ${nom(a)} » ouvre « ${nom(ailleurs)} »`);
      const x = r.left + r.width / 2;
      const milieu = (r.top + r.bottom) / 2;
      const hauteur = bord(x, milieu, 1) - bord(x, milieu, -1);
      if (hauteur < interligne - 0.1 * taille) fautes.push(`« ${nom(a)} » se touche sur ${hauteur.toFixed(1)} px, sa ligne en fait ${interligne.toFixed(1)}`);
    }
  }
  return { liens, fautes: [...new Set(fautes)] };
};

// La police retenue jusqu’au premier affichage, puis lâchée : la somme des décalages de la page (CLS).
export const decalageQuandLaPoliceArrive = async (browser, baseURL, chemin, largeur, hauteur) => {
  const contexte = await browser.newContext({ baseURL, viewport: { width: largeur, height: hauteur }, reducedMotion: 'reduce', locale: 'fr-FR' });
  await contexte.addInitScript(() => {
    window.decalages = [];
    const garder = (entrees) => { for (const e of entrees) if (!e.hadRecentInput) window.decalages.push(e.value); };
    window.observateurDesDecalages = new PerformanceObserver((liste) => garder(liste.getEntries()));
    window.observateurDesDecalages.observe({ type: 'layout-shift', buffered: true });
    window.relever = () => garder(window.observateurDesDecalages.takeRecords());
  });
  const onglet = await contexte.newPage();
  let lacher;
  const porte = new Promise((resoudre) => { lacher = resoudre; });
  const retenues = [];
  await onglet.route('**/fonts/*.woff2', (route) => { const envoi = porte.then(() => route.continue()); retenues.push(envoi); return envoi; });
  try {
    await onglet.goto(chemin, { waitUntil: 'domcontentloaded' });
    await onglet.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0);
    expect(retenues.length).toBeGreaterThan(0);
    lacher();
    await onglet.waitForFunction(() => [...document.fonts].some((f) => f.family === 'Bricolage Grotesque' && f.status === 'loaded'));
    await onglet.evaluate(() => new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); }));
    return await onglet.evaluate(() => { window.relever(); return window.decalages.reduce((t, v) => t + v, 0); });
  } finally {
    lacher();
    await Promise.all(retenues);
    await contexte.close();
  }
};

// Ce qui saute quand la page arrive en deux fois (connexion lente) : l’en-tête coupé juste après le logo, peint, puis la suite.
// Sans la police : ce qu’elle déplace en arrivant se mesure à part, juste au-dessus.
export const decalageQuandLaSuiteTarde = async (browser, baseURL, chemin, largeur, hauteur) => {
  const page = await (await fetch(new URL(chemin, baseURL))).text();
  const debut = page.indexOf('entete__logo');
  const coupe = page.indexOf('</a>', debut) + '</a>'.length;
  expect(debut).toBeGreaterThan(0);
  let lacher;
  const porte = new Promise((resoudre) => { lacher = resoudre; });
  const serveur = createServer(async (demande, reponse) => {
    if (demande.url === chemin) {
      reponse.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      reponse.write(page.slice(0, coupe));
      await porte;
      reponse.end(page.slice(coupe));
      return;
    }
    try {
      const lu = await fetch(new URL(demande.url, baseURL));
      reponse.writeHead(lu.status, { 'Content-Type': lu.headers.get('content-type') ?? 'application/octet-stream' });
      reponse.end(Buffer.from(await lu.arrayBuffer()));
    } catch { reponse.destroy(); }
  });
  await new Promise((pret) => { serveur.listen(0, '127.0.0.1', pret); });
  const contexte = await browser.newContext({ viewport: { width: largeur, height: hauteur }, reducedMotion: 'reduce', locale: 'fr-FR' });
  await contexte.addInitScript(() => {
    window.decalages = 0;
    new PerformanceObserver((liste) => { for (const e of liste.getEntries()) if (!e.hadRecentInput) window.decalages += e.value; }).observe({ type: 'layout-shift', buffered: true });
  });
  await contexte.route('**/fonts/*.woff2', (route) => route.abort());
  try {
    const onglet = await contexte.newPage();
    await onglet.goto(`http://127.0.0.1:${serveur.address().port}${chemin}`, { waitUntil: 'commit' });
    await onglet.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0);
    const seul = await onglet.evaluate(() => document.querySelector('.entete__logo svg').getBoundingClientRect().top);
    expect(await onglet.locator('.entete__attente').count()).toBe(0);
    lacher();
    await onglet.waitForLoadState('load');
    await onglet.evaluate(() => new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); }));
    return { logo: await onglet.evaluate(() => document.querySelector('.entete__logo svg').getBoundingClientRect().top) - seul, decalage: await onglet.evaluate(() => window.decalages) };
  } finally {
    lacher();
    await contexte.close();
    await new Promise((ferme) => { serveur.close(ferme); serveur.closeAllConnections(); });
  }
};

// Une page ouverte deux fois : dans la police de secours (Bricolage Grotesque refusée) et dans Bricolage Grotesque.
export const deuxPolices = async (browser, baseURL, chemin, largeur) => {
  const ouvrirAvec = async (secours) => {
    const contexte = await browser.newContext({ baseURL, viewport: { width: largeur, height: 900 }, reducedMotion: 'reduce' });
    const onglet = await contexte.newPage();
    if (secours) await onglet.route('**/fonts/*.woff2', (route) => route.abort());
    await onglet.goto(chemin);
    await onglet.evaluate(() => document.fonts.ready);
    const chargee = await onglet.evaluate(() => [...document.fonts].some((f) => f.family === 'Bricolage Grotesque' && f.status === 'loaded'));
    expect(chargee, secours ? 'la police de secours' : 'Bricolage Grotesque').toBe(!secours);
    return { contexte, onglet };
  };
  const polices = [await ouvrirAvec(true), await ouvrirAvec(false)];
  return { onglets: polices.map((p) => p.onglet), fermer: () => Promise.all(polices.map((p) => p.contexte.close())) };
};

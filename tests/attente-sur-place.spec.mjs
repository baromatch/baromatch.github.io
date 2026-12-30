// « Préviens-moi » là où le fan arrive (chantier de décembre 2026). Sur la page d’un match, « Ce soir », la semaine, un club et une
// compétition, tant que l’appli n’est pas ouverte, le fan laisse son adresse sur place, dans le formulaire des pages de ville
// (l’adresse et la ville, sans script, Paris choisi d’avance), au lieu d’un lien vers la liste d’attente de l’accueil :
// - un seul formulaire par page, qui envoie à la même adresse que celui de l’accueil, et rien de plus (l’adresse, la
//   ville, le champ piège et l’objet du mail) ;
// - aucun script, aucun cookie, aucune requête vers un autre site de plus : sans JavaScript, le navigateur vérifie
//   l’adresse et l’envoie lui-même. Sous le bouton, d’abord ce qu’on fait de l’adresse (« On t’écrit seulement quand… ») ; en
//   dernier, que l’inscription part chez Formspree, qui affiche sa propre page : le bouton porte cette ligne
//   (aria-describedby), un lecteur d’écran l’entend avant l’envoi ;
// - un titre sans ville (« Préviens-moi quand Baromatch arrive ») : la page d’un match n’est pas celle d’une ville ;
// - sur la page d’un match, la liste du fan vient juste après « Baromatch cherche ses premiers bars » ; les lignes du patron et le
//   guide, après elle (22 décembre 2026 : à l’ordinateur, ils sont au pied de la page de gauche, sous le match) ;
// - « Préviens-moi » (l’en-tête) et « Me prévenir » (la scène) mènent à ce formulaire, sur la page ;
// - deux pages indexables ne se ressemblent pas pour autant (le test des 60 %, tests/suivre.spec.mjs, et ici les pages des matchs
//   indexables quand des bars sont publiés) ;
// - l’appli ouverte, plus de formulaire : les liens des magasins.
// La phrase de la Confidentialité qui nomme ces pages : tests/liste-attente-villes.spec.mjs.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { violationsAxe } from './outils/axe.mjs';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, SCENARIO, construireLeSiteDExemple, contenuDuScenario } from './outils/site-genere.mjs';
import { ENVOI_DE_LA_LISTE } from '../generateur/attente.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';

const ACCUEIL = readFileSync(path.join(racine, 'index.html'), 'utf8');
const VILLES = ['Paris', 'Lyon', 'Marseille', 'Lille', 'Autre'];
const normaliser = (texte) => texte.replace(/\s+/g, ' ').replace(/> </g, '><').trim();
const principal = (p) => p.contenu.split('<main')[1].split('</main>')[0];
// Les pages où le fan arrive : les matchs qui se jouent encore (ceux qui se partagent) et « Ce soir ».
const pagesOuLeFanArrive = (pages) => pages.filter((p) => (p.type === 'match' && p.partage) || p.type === 'ce-soir');
// Et les listes : la semaine, un club, une compétition.
const listes = (pages) => pages.filter((p) => ['semaine', 'club', 'competition'].includes(p.type));

// La capture enregistrée des listes publiques (aucun bar publié : les pages en ligne aujourd’hui) et le scénario
// inventé (des bars publiés, des pages de match indexables) ; l’appli fermée dans les deux (marque.json).
const sites = {};
test.beforeAll(async () => {
  test.setTimeout(120_000);
  sites.capture = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, racine, contenu: chargerLeContenu(racine) });
  sites.scenario = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
});

test('un match, « Ce soir », la semaine, un club, une compétition : un seul formulaire, celui des pages de ville, vers l’adresse de l’accueil', () => {
  const action = ACCUEIL.match(/<form class="attente" id="attente" action="([^"]+)" method="POST"/)?.[1];
  expect(action).toBe(ENVOI_DE_LA_LISTE);
  // Les villes et leurs phrases (avant l’adresse), puis chaque ligne de la fin du formulaire (après le bouton), mot pour mot celles
  // de la page de Paris du même passage ; sans bar publié, celles de l’accueil aussi (le scénario a des bars à Lyon et hors des
  // villes de la liste : ces deux phrases « pas de date » y tombent, comme sur les pages de ville). Le champ piège et
  // l’objet du mail, ceux de l’accueil.
  const blocs = (html) => [/<fieldset class="attente__villes"[\s\S]*?<label class="attente__etiquette"/, /<p class="attente__plateformes">[\s\S]*?<\/p>/, /<p class="attente__note" id="attente-usage">[\s\S]*?<\/p>/]
    .map((motif) => normaliser(html.match(motif)?.[0] ?? 'absent').replace(' checked', ''));
  const champsCaches = [/<input id="attente-piege"[^>]*>/, /<input type="hidden" name="_subject"[^>]*>/];
  for (const [nom, site] of Object.entries(sites)) {
    const pages = [...pagesOuLeFanArrive(site.pages), ...listes(site.pages)];
    expect(pages.map((p) => p.type), nom).toEqual(expect.arrayContaining(['match', 'ce-soir', 'semaine', 'club', 'competition']));
    expect(pages.length, nom).toBeGreaterThan(5);
    const deParis = blocs(site.pages.find((p) => p.chemin === '/regarder-le-match/paris/').contenu);
    expect(deParis).not.toContain('absent');
    if (nom === 'capture') expect(deParis).toEqual(blocs(ACCUEIL));
    for (const p of pages) {
      const cle = `${nom} ${p.chemin}`;
      expect(p.contenu.match(/<form\b/g), cle).toHaveLength(1);
      expect(p.contenu, cle).toContain(`<form class="attente" id="attente" action="${ENVOI_DE_LA_LISTE}" method="POST">`);
      // La page d’un match qu’un bar annonce a le formulaire court : son premier écran a déjà dit que l’appli n’est pas ouverte.
      const courte = p.type === 'match' && p.barsNommes.length > 0;
      if (courte) expect(texteVisible(`<body>${principal(p).split('id="titre-attente"')[0]}</body>`), cle).toMatch(/On t’écrit quand (?:elle|l’appli) ouvre/);
      expect(blocs(p.contenu), cle).toEqual(courte ? [deParis[0], 'absent', deParis[2]] : deParis);
      for (const champ of champsCaches) expect(p.contenu.match(champ)?.[0], cle).toBe(ACCUEIL.match(champ)?.[0]);
      // Paris choisi d’avance, comme sur l’accueil : Baromatch y arrive d’abord.
      expect([...p.contenu.matchAll(/name="ville" value="(\w+)" checked/g)].map((m) => m[1]), cle).toEqual(['Paris']);
      // Sous un h3 dans la section qui l’appelle ; sous un h2, en section à lui, en bas de « Ce soir » quand des bars sont
      // publiés. Le titre de l’accueil et de « Préviens-moi », sans ville.
      expect(p.contenu, cle).toMatch(/<h([23]) id="titre-attente">Préviens-moi quand Baromatch arrive<\/h\1>/);
      // Ce que le formulaire envoie : la ville, l’adresse, le champ piège et l’objet du mail. Rien d’autre.
      const formulaire = p.contenu.match(/<form\b[\s\S]*?<\/form>/)[0];
      expect([...new Set([...formulaire.matchAll(/\sname="([^"]+)"/g)].map((m) => m[1]))].sort(), cle).toEqual(['_gotcha', '_subject', 'email', 'ville']);
      // Avant d’envoyer, le fan sait que l’inscription part chez Formspree, et qu’il verra sa page.
      expect(texteVisible(`<body>${formulaire}</body>`), cle).toContain('L’inscription part chez Formspree, notre prestataire aux États-Unis, qui affiche ensuite sa propre page de confirmation.');
      expect(formulaire, cle).toContain('<button class="attente__bouton" type="submit" aria-describedby="attente-envoi">');
      // Sous le bouton, dans l’ordre : ce qu’on fait de l’adresse, où en est l’appli (si la page ne l’a pas dit), chez qui l’inscription part.
      expect([...formulaire.split('</button>')[1].matchAll(/<p class="(attente__\w+)"/g)].map((m) => m[1]), cle).toEqual(['attente__note', ...(courte ? [] : ['attente__plateformes']), 'attente__envoi']);
      expect(formulaire, cle).toContain('<p class="attente__envoi" id="attente-envoi">');
      // Le navigateur vérifie l’adresse : aucun script n’est là pour le faire.
      expect(formulaire, cle).toMatch(/<input class="attente__champ" id="attente-mail" name="email" type="email"[^>]* required>/);
      expect(formulaire, cle).not.toMatch(/novalidate|data-attente/);
      // Plus aucun lien du corps de la page vers la liste de l’accueil : « Préviens-moi » et le plan mènent au formulaire.
      expect(principal(p), cle).not.toContain('href="/#attente"');
      expect(p.contenu.match(/<a class="entete__attente[^"]*" href="([^"]+)"/)?.[1], cle).toBe('#attente');
      for (const [, cible] of principal(p).matchAll(/<a class="tenir__btn" href="([^"]+)"/g)) expect(cible, cle).toBe('#attente');
      // Aucun script de plus : le partage, les places sur « Ce soir » et le temps qui reste avant le coup d’envoi (controle.mjs les permet seuls).
      for (const [balise] of p.contenu.matchAll(/<script\b[^>]*>/g)) {
        expect(balise, cle).toMatch(/^<script (?:src="\/(?:partage|places|decompte)\.js" defer|type="application\/ld\+json")>$/);
      }
      // L’envoi est permis vers Formspree seulement, comme sur les pages de ville.
      expect(p.contenu, cle).toContain('form-action https://formspree.io"');
    }
  }
});

test('sans bar publié, la liste du fan suit « Baromatch cherche ses premiers bars » ; sur la page d’un match, les lignes du patron viennent après elle, et le guide n’est qu’au premier écran', () => {
  const pages = pagesOuLeFanArrive(sites.capture.pages);
  expect(pages.filter((p) => p.type === 'match').length).toBeGreaterThan(5);
  for (const p of pages) {
    const bloc = p.contenu.match(/<section class="[^"]*\bregarder-premiers"[\s\S]*?<\/section>/)?.[0] ?? '';
    const ou = (texte) => { const i = bloc.indexOf(texte); expect(i, `${p.chemin} : ${texte}`).toBeGreaterThan(-1); return i; };
    expect(bloc, p.chemin).not.toContain('class="capsule"');
    const [fait, liste, fin, patron] = [ou('>Baromatch cherche ses premiers bars'), ou('<h3 id="titre-attente">'), ou('</form>'), ou('href="/pour-les-bars.html')];
    expect(fait, p.chemin).toBeLessThan(liste);
    if (p.type === 'match') {
      // « Comment en trouver un ? » (le guide) répond au premier écran, juste après « Pas encore de bar… » ; la feuille ne le répète pas.
      expect(p.contenu.match(/href="\/trouver-un-bar-qui-diffuse-le-match\.html"[^>]*>Comment en trouver un/g), p.chemin).toHaveLength(1);
      expect(bloc, p.chemin).not.toContain('trouver-un-bar-qui-diffuse-le-match');
      // « Tu tiens un bar ? », le titre du patron, et sa ligne vers « Pour les bars ».
      expect(bloc, p.chemin).toContain('<h2 id="titre-premiers">Pas encore de bar pour ce match</h2>');
      expect(bloc.match(/Proposer mon bar|Ajoute-le gratuitement/g), p.chemin).toEqual(['Proposer mon bar']);
      expect(fin, p.chemin).toBeLessThan(patron);
      expect(ou('<h3>Tu tiens un bar\u00A0?</h3>'), p.chemin).toBeLessThan(patron);
    } else {
      // « Ce soir » : « Tu tiens un bar ? Proposer mon bar », juste sous le fait.
      expect(bloc.match(/Proposer mon bar|Ajoute-le gratuitement/g), p.chemin).toEqual(['Proposer mon bar']);
      expect(patron, p.chemin).toBeLessThan(liste);
    }
    // Une seule fois la phrase de l’appli en test, celle du formulaire (plus la note de l’ancien appel).
    expect(texteVisible(p.contenu).match(/arrive bientôt sur l’App Store et Google Play/g), p.chemin).toHaveLength(1);
  }
  // Des bars publiés, l’appli fermée : la liste vient après les bars de la page, une fois.
  for (const chemin of ['/matchs/psg-ol-2026-10-25/', '/ce-soir/']) {
    const contenu = principal(sites.scenario.pages.find((p) => p.chemin === chemin));
    expect(contenu.lastIndexOf('regarder-carte__nom'), chemin).toBeGreaterThan(-1);
    expect(contenu.lastIndexOf('regarder-carte__nom'), chemin).toBeLessThan(contenu.indexOf('<form class="attente" id="attente"'));
  }
  const ceSoir = principal(sites.scenario.pages.find((p) => p.type === 'ce-soir'));
  expect(ceSoir).toMatch(/<section class="[^"]*\bregarder-attente" aria-labelledby="titre-attente">\n  <h2 id="titre-attente">Préviens-moi quand Baromatch arrive<\/h2>/);
  expect(ceSoir.indexOf('id="titre-attente"')).toBeLessThan(ceSoir.indexOf('id="titre-comment"'));
});

// Le formulaire court dit une fois ce que l’autre dit ville par ville (generateur/jumelles.mjs : c’est ce que deux matchs du même bar
// répétaient le plus) ; un bar ailleurs qu’à Paris, et chaque ville reprend sa phrase.
test('le formulaire de la page d’un match qu’un bar annonce : une phrase pour toutes les villes sans date, tant que les bars sont à Paris', async () => {
  const parisSeul = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: { ...contenuDuScenario(), publies: ['b-comptoir'] } });
  const phrases = (p) => [...p.contenu.matchAll(/<p class="attente__date[^"]*"[^>]*>([^<]*)<\/p>/g)].map((m) => m[1]);
  const [avecBar, sansBar] = [true, false].map((oui) => parisSeul.pages.filter((p) => p.type === 'match' && p.partage && (p.barsNommes.length > 0) === oui));
  expect([avecBar.length > 0, sansBar.length > 0]).toEqual([true, true]);
  for (const p of avecBar) expect(phrases(p), p.chemin).toEqual(['Pas de date hors de Paris. On t’écrit seulement si Baromatch y arrive.']);
  for (const p of sansBar) expect(phrases(p), p.chemin).toHaveLength(4);
  // Le scénario a un bar à Lyon et un hors des villes de la liste : leurs phrases tombent, il reste Marseille et Lille.
  const avecLyon = sites.scenario.pages.find((p) => p.chemin === '/matchs/psg-ol-2026-10-25/');
  expect(phrases(avecLyon).map((x) => x.split('.')[0])).toEqual(['Pas de date pour Marseille', 'Pas de date pour Lille']);
});

// Le test des 60 % (tests/suivre.spec.mjs) tient pour les clubs et les compétitions, qui n’ont pas le formulaire. Quand
// des bars sont publiés, des pages de match deviennent indexables, avec le formulaire : deux d’entre elles, ou l’une et
// « Ce soir », ne partagent pas non plus plus de 60 % de leurs suites de cinq mots (mesuré le 11 décembre 2026 : au plus
// 56 %, PSG – Barça et PSG – OL ; 52 % sans le formulaire).
test('des bars publiés : les pages de match indexables restent distinctes, formulaire compris', () => {
  const suites = (p) => {
    const mots = texteVisible(`<body>${principal(p)}</body>`).toLowerCase().split(/\s+/);
    return new Set(mots.slice(0, -4).map((_, i) => mots.slice(i, i + 5).join(' ')));
  };
  const indexables = pagesOuLeFanArrive(sites.scenario.pages).filter((p) => p.indexable).map((p) => [p.chemin, suites(p)]);
  expect(indexables.length).toBeGreaterThan(2);
  for (let i = 0; i < indexables.length; i += 1) {
    for (let j = i + 1; j < indexables.length; j += 1) {
      const [a, A] = indexables[i];
      const [b, B] = indexables[j];
      const communes = [...A].filter((s) => B.has(s)).length;
      expect(communes / (A.size + B.size - communes), `${a} et ${b}`).toBeLessThan(0.6);
    }
  }
});

test('l’appli ouverte : plus de formulaire, les liens des magasins', async () => {
  const contenu = contenuDuScenario();
  const ouverte = await construireEnMemoire({
    source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine,
    contenu: { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: 'https://apps.apple.com/fr/app/baromatch/id1' } } },
  });
  const pages = [...pagesOuLeFanArrive(ouverte.pages), ...listes(ouverte.pages)];
  expect(pages.length).toBeGreaterThan(5);
  for (const p of pages) {
    expect(p.contenu, p.chemin).not.toContain('<form');
    expect(p.contenu, p.chemin).toContain('<a class="capsule" href="https://play.google.com/store/apps/details?id=fr.baromatch.app">');
    expect(p.contenu, p.chemin).toContain('<a class="capsule" href="https://apps.apple.com/fr/app/baromatch/id1">');
    expect(principal(p), p.chemin).not.toContain('#attente');
  }
});

// ---------- Dans le navigateur, sur le site d’exemple (la capture : aucun bar publié, comme aujourd’hui) ----------

const MATCH = '/matchs/psg-barca-2026-10-20/';
const CE_SOIR = '/ce-soir/';
let site;
test.describe('dans le navigateur', () => {
  test.beforeAll(async () => {
    test.setTimeout(120_000);
    const dossier = mkdtempSync(path.join(tmpdir(), 'site-attente-sur-place-'));
    await construireLeSiteDExemple(dossier, { source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, contenu: chargerLeContenu(racine), rendu: null });
    const port = await new Promise((resoudre) => {
      const sonde = createServer();
      sonde.listen(0, '127.0.0.1', () => { const { port: libre } = sonde.address(); sonde.close(() => resoudre(libre)); });
    });
    site = { dossier, serveur: await demarrerServeur(port, -1, { dossier }) };
  });
  test.afterAll(async () => {
    await site?.serveur?.arreter();
    if (site) rmSync(site.dossier, { recursive: true, force: true });
  });

  test('la page d’un match qu’un bar annonce : une autre ville que Paris choisie, sa phrase s’affiche ; Paris, elle se cache', async ({ page }) => {
    const { pages } = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: { ...contenuDuScenario(), publies: ['b-comptoir'] } });
    const p = pages.find((x) => x.chemin === '/matchs/psg-barca-2026-10-24/');
    // Les feuilles de style du site d’exemple, sous la page de ce match.
    await page.route(`${site.serveur.adresse}${p.chemin}`, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: p.contenu }));
    await page.goto(`${site.serveur.adresse}${p.chemin}`);
    const phrase = page.locator('#attente .attente__date');
    await expect(phrase).toHaveCount(1);
    await expect(phrase).toBeHidden();
    for (const ville of ['Lyon', 'Lille', 'Autre']) {
      await page.locator('#attente .attente__ville', { hasText: ville }).click();
      await expect(phrase, ville).toBeVisible();
      await expect(phrase, ville).toHaveText('Pas de date hors de Paris. On t’écrit seulement si Baromatch y arrive.');
    }
    await page.locator('#attente .attente__ville', { hasText: 'Paris' }).click();
    await expect(phrase).toBeHidden();
  });

  for (const [chemin, ville] of [[MATCH, 'Lyon'], [CE_SOIR, 'Paris']]) {
    test(`sans JavaScript, ${chemin} envoie l’adresse et la ville à l’adresse de l’accueil, rien d’autre ; sans adresse, rien ne part`, async ({ browser }) => {
      const contexte = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
      const onglet = await contexte.newPage();
      const refus = [];
      onglet.on('console', (message) => { if (/Content Security Policy/i.test(message.text())) refus.push(message.text()); });
      const envois = [];
      await onglet.route(/formspree\.io/, (route) => {
        envois.push([route.request().method(), route.request().url(), route.request().postData()]);
        // Une icône en ligne : le navigateur ne la demande pas au vrai Formspree.
        return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,"><p>Merci</p>' });
      });
      await onglet.goto(`${site.serveur.adresse}${chemin}`);
      await expect(onglet.locator('form')).toHaveCount(1);
      // Sans adresse, le navigateur arrête l’envoi.
      await onglet.locator('#attente button[type="submit"]').click();
      expect(await onglet.locator('#attente-mail').evaluate((c) => c.validity.valueMissing)).toBe(true);
      expect(envois).toEqual([]);

      await expect(onglet.getByRole('group', { name: 'Ta ville' }).getByRole('radio', { name: 'Paris' })).toBeChecked();
      await onglet.getByRole('radio', { name: ville, exact: true }).check();
      await onglet.locator('#attente-mail').fill('fan.inventee@example.org');
      await onglet.locator('#attente button[type="submit"]').click();
      await onglet.waitForURL(/formspree\.io/, { waitUntil: 'commit' });
      expect(envois.map(([methode, adresse]) => [methode, adresse])).toEqual([['POST', ENVOI_DE_LA_LISTE]]);
      const envoi = new URLSearchParams(envois[0][2]);
      expect([...envoi.keys()].sort()).toEqual(['_gotcha', '_subject', 'email', 'ville']);
      expect(envoi.get('email')).toBe('fan.inventee@example.org');
      expect(envoi.get('ville')).toBe(ville);
      expect(envoi.get('_gotcha')).toBe('');
      expect(refus).toEqual([]);
      await contexte.close();
    });

    test(`${chemin} : au chargement, aucun cookie, aucun script ni requête de plus vers un autre site`, async ({ browser }) => {
      const contexte = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const onglet = await contexte.newPage();
      const requetes = [];
      onglet.on('request', (r) => requetes.push([r.resourceType(), r.url()]));
      await onglet.goto(`${site.serveur.adresse}${chemin}`);
      await onglet.waitForLoadState('networkidle');
      const origine = new URL(site.serveur.adresse).origin;
      expect(requetes.filter(([, adresse]) => !adresse.startsWith(origine) && !adresse.startsWith('data:'))).toEqual([]);
      // Ceux que la page écrit, et eux seuls : le partage ; ce qui cesse d’être vrai à une heure dite (« Ce soir », places.js) ; le temps qui reste
      // avant le coup d’envoi (decompte.js). Des scripts du site, rien d’autre.
      const ecrite = await (await contexte.request.get(`${site.serveur.adresse}${chemin}`)).text();
      const connus = ['/partage.js', ...(/ data-jusqua="/.test(ecrite) ? ['/places.js'] : []), ...((await onglet.locator('.decompte').count()) ? ['/decompte.js'] : [])];
      expect(requetes.filter(([type]) => type === 'script').map(([, adresse]) => new URL(adresse).pathname)).toEqual(connus);
      expect(await contexte.cookies()).toEqual([]);
      expect(await onglet.evaluate(() => document.cookie)).toBe('');
      await contexte.close();
    });
  }

  for (const largeur of [360, 1280]) {
    test(`la page d’un match à ${largeur} px : « Préviens-moi » mène au formulaire de la page ; puces de 44 px, aucune violation d’axe, aucun débordement`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto(`${site.serveur.adresse}${MATCH}`);
      await page.locator('.entete__attente').click();
      await expect(page).toHaveURL(/\/matchs\/psg-barca-2026-10-20\/#attente$/);
      await expect(page.locator('#attente-mail')).toBeInViewport();
      const puces = await page.locator('.attente__ville span').evaluateAll((liste) => liste.map((p) => { const r = p.getBoundingClientRect(); return [p.textContent, r.width >= 44 && r.height >= 44]; }));
      expect(puces).toEqual(VILLES.map((v) => [v, true]));
      await page.getByRole('radio', { name: 'Lille' }).check();
      await expect(page.locator('.attente__date:visible')).toHaveText(['Pas de date pour Lille. On t’écrit seulement si Baromatch y arrive.']);
      expect(await violationsAxe(page)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }
});

// « Préviens-moi » là où le fan arrive (chantier de décembre 2026). Sur la page d’un match et sur « Ce soir », tant que
// l’appli n’est pas ouverte, le fan laisse son adresse sur place, dans le formulaire des pages de ville (l’adresse et
// la ville, sans script, Paris choisi d’avance), au lieu d’un lien vers la liste d’attente de l’accueil :
// - un seul formulaire par page, qui envoie à la même adresse que celui de l’accueil, et rien de plus (l’adresse, la
//   ville, le champ piège et l’objet du mail) ;
// - aucun script, aucun cookie, aucune requête vers un autre site de plus : sans JavaScript, le navigateur vérifie
//   l’adresse et l’envoie lui-même, et une ligne sous le bouton dit que l’inscription part chez Formspree, qui affiche
//   sa propre page ;
// - un titre sans ville (« Préviens-moi quand Baromatch arrive ») : la page d’un match n’est pas celle d’une ville ;
// - la ligne des bars (« Tu tiens un bar ? ») reste juste sous « Baromatch cherche ses premiers bars », avant le
//   formulaire ;
// - « Préviens-moi » (l’en-tête) et « Garder ta place dans l’appli » (le plan) mènent à ce formulaire, sur la page ;
// - les pages des clubs et des compétitions, indexables, et la semaine gardent le lien (le test des 60 %,
//   tests/suivre.spec.mjs, et ici les pages des matchs indexables quand des bars sont publiés) ;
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

// La capture enregistrée des listes publiques (aucun bar publié : les pages en ligne aujourd’hui) et le scénario
// inventé (des bars publiés, des pages de match indexables) ; l’appli fermée dans les deux (marque.json).
const sites = {};
test.beforeAll(async () => {
  test.setTimeout(120_000);
  sites.capture = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, racine, contenu: chargerLeContenu(racine) });
  sites.scenario = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
});

test('la page d’un match et « Ce soir » : un seul formulaire, celui des pages de ville, vers l’adresse de l’accueil', () => {
  const action = ACCUEIL.match(/<form class="attente" id="attente" action="([^"]+)" method="POST"/)?.[1];
  expect(action).toBe(ENVOI_DE_LA_LISTE);
  // Les villes et leurs phrases (avant l’adresse), puis la fin du formulaire (après le bouton), mot pour mot ceux de la
  // page de Paris du même passage ; sans bar publié, ceux de l’accueil aussi (le scénario a des bars à Lyon et hors des
  // villes de la liste : ces deux phrases « pas de date » y tombent, comme sur les pages de ville). Le champ piège et
  // l’objet du mail, ceux de l’accueil.
  const blocs = (html) => [/<fieldset class="attente__villes"[\s\S]*?<label class="attente__etiquette"/, /<p class="attente__plateformes">[\s\S]*?<\/form>/]
    .map((motif) => normaliser(html.match(motif)?.[0] ?? '').replace(' checked', ''));
  const champsCaches = [/<input id="attente-piege"[^>]*>/, /<input type="hidden" name="_subject"[^>]*>/];
  for (const [nom, site] of Object.entries(sites)) {
    const pages = pagesOuLeFanArrive(site.pages);
    expect(pages.map((p) => p.type), nom).toEqual(expect.arrayContaining(['match', 'ce-soir']));
    expect(pages.length, nom).toBeGreaterThan(5);
    const deParis = blocs(site.pages.find((p) => p.chemin === '/regarder-le-match/paris/').contenu);
    if (nom === 'capture') expect(deParis).toEqual(blocs(ACCUEIL));
    for (const p of pages) {
      const cle = `${nom} ${p.chemin}`;
      expect(p.contenu.match(/<form\b/g), cle).toHaveLength(1);
      expect(p.contenu, cle).toContain(`<form class="attente" id="attente" action="${ENVOI_DE_LA_LISTE}" method="POST">`);
      expect(blocs(p.contenu), cle).toEqual(deParis);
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

test('le formulaire prend la place de l’appel : sous « Pas encore de bar » et la ligne des bars, avant le guide', () => {
  for (const p of pagesOuLeFanArrive(sites.capture.pages)) {
    const bloc = p.contenu.match(/<section class="regarder-section regarder-premiers"[\s\S]*?<\/section>/)?.[0] ?? '';
    expect(bloc, p.chemin).toContain('<form class="attente" id="attente"');
    expect(bloc, p.chemin).not.toContain('class="capsule"');
    // Le fait, la ligne des bars (juste sous « cherche ses premiers bars »), puis la liste d’attente. La ligne des bars :
    // sur la page d’un match qui se joue, « Ton bar diffuse ce match ? Ajoute-le gratuitement », vers le haut de « Pour
    // les bars » ; sur « Ce soir » et la page d’un match reporté ou annulé, « Tu tiens un bar ? Proposer mon bar ».
    const ceMatch = bloc.includes('<h2 id="titre-premiers">Pas encore de bar pour ce match</h2>');
    const lien = ceMatch ? '<a href="/pour-les-bars.html">Ajoute-le gratuitement</a>' : '<a href="/pour-les-bars.html#proposer">Proposer mon bar</a>';
    expect(bloc.indexOf('<p>Baromatch cherche ses premiers bars'), p.chemin).toBeLessThan(bloc.indexOf(lien));
    expect(bloc.indexOf(lien), p.chemin).toBeLessThan(bloc.indexOf('<h3 id="titre-attente">'));
    expect(bloc.match(/Proposer mon bar|Ajoute-le gratuitement/g), p.chemin).toEqual([ceMatch ? 'Ajoute-le gratuitement' : 'Proposer mon bar']);
    if (bloc.includes('regarder-premiers__guide')) expect(bloc.indexOf('</form>'), p.chemin).toBeLessThan(bloc.indexOf('regarder-premiers__guide'));
    // Une seule fois la phrase de l’appli en test, celle du formulaire (plus la note de l’ancien appel).
    expect(texteVisible(p.contenu).match(/arrive bientôt sur l’App Store et Google Play/g), p.chemin).toHaveLength(1);
  }
  // Des bars publiés, l’appli fermée : sur la page d’un match, à la place de l’appel, sous la liste des bars ; sur
  // « Ce soir », en bas de la page, en section à lui, à la place de l’appel.
  const match = sites.scenario.pages.find((p) => p.chemin === '/matchs/psg-ol-2026-10-25/');
  const bars = match.contenu.match(/<section class="regarder-section" aria-labelledby="titre-bars">[\s\S]*?<\/section>/)[0];
  expect(bars.indexOf('regarder-carte__nom')).toBeLessThan(bars.indexOf('<form class="attente" id="attente"'));
  const ceSoir = sites.scenario.pages.find((p) => p.type === 'ce-soir');
  expect(ceSoir.contenu).toContain('<section class="regarder-section regarder-attente" aria-labelledby="titre-attente">\n  <h2 id="titre-attente">Préviens-moi quand Baromatch arrive</h2>');
  expect(principal(ceSoir).indexOf('id="titre-attente"')).toBeLessThan(principal(ceSoir).indexOf('id="titre-comment"'));
});

test('les pages des clubs, des compétitions et la semaine gardent le lien vers la liste de l’accueil', () => {
  const autres = sites.capture.pages.filter((p) => ['club', 'competition', 'semaine'].includes(p.type));
  expect(autres.map((p) => p.type)).toEqual(expect.arrayContaining(['club', 'competition', 'semaine']));
  // 21 décembre 2026 (B2) : la page d’un club porte la tête commune (la phrase de Baromatch) ; son bouton « Me prévenir »
  // est ce lien. La semaine et les compétitions gardent leur capsule.
  for (const p of autres) {
    expect(p.contenu, p.chemin).not.toContain('<form');
    const lien = p.type === 'club' ? '<a class="regarder-quoi__bouton" href="/#attente">Me prévenir</a>' : '<a class="capsule" href="/#attente">';
    expect(principal(p), p.chemin).toContain(lien);
  }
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
    contenu: { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: 'https://magasin.exemple/baromatch-android', iphone: 'https://magasin.exemple/baromatch-iphone' } } },
  });
  const pages = pagesOuLeFanArrive(ouverte.pages);
  expect(pages.length).toBeGreaterThan(5);
  for (const p of pages) {
    expect(p.contenu, p.chemin).not.toContain('<form');
    expect(p.contenu, p.chemin).toContain('<a class="capsule" href="https://magasin.exemple/baromatch-android">');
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
      // Le partage, et le temps qui reste avant le coup d’envoi (decompte.js) sur la page qui porte sa ligne : un script du site, rien d’autre.
      expect(requetes.filter(([type]) => type === 'script').map(([, adresse]) => new URL(adresse).pathname)).toEqual(['/partage.js', ...((await onglet.locator('.decompte').count()) ? ['/decompte.js'] : [])]);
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

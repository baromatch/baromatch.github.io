// Les pages générées, dans le navigateur : le scénario inventé construit dans un dossier temporaire (avec une copie du
// site autour, tests/outils/site-genere.mjs) et servi comme GitHub Pages le sert. Sur une page de ville, une page de
// match, la semaine, une page de bar, « Ce soir », « Ton club dans ton agenda », les affiches, la page neutre (celle qui
// remplace une page refusée, refus.mjs) et les pages en anglais (anglais.mjs : Paris, les deux guides, un match indexable
// et un match à un seul bar de Paris) :
// aucune violation d’axe à 360 et 1280 px, rien qui dépende de JavaScript (hors du bloc « Partager », que partage.js
// enrichit), aucun débordement horizontal à 360 px, et chaque lien interne qui répond.
import { test, expect } from '@playwright/test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { violationsAxe } from './outils/axe.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { racine } from './outils/environnement.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, construireLeSiteDExemple } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { lireLeCadre } from '../generateur/cadre.mjs';
import { mesureDuSite } from '../generateur/mesure.mjs';
import { pageDeRepli } from '../generateur/refus.mjs';

// partage : la page a le bloc « Partager » (et son script, /partage.js). soir : la page d’un soir, lue ce soir-là ; places.js y écrit
// ensuite « Commencé », puis « Joué » (tests/ce-soir.spec.mjs le suit dans le navigateur).
const PAGES = [
  { chemin: '/regarder-le-match/paris/', nom: 'ville avec des bars', partage: true },
  { chemin: '/matchs/psg-ol-2026-10-25/', nom: 'match avec des bars', partage: true },
  { chemin: '/matchs/lille-lens-2026-10-26/', nom: 'match sans bar', partage: true },
  { chemin: '/matchs/', nom: 'semaine' },
  { chemin: '/bar/le-zinc-des-amis-paris-11/', nom: 'bar', partage: true },
  { chemin: '/regarder-le-match/paris/11e/', nom: 'arrondissement avec un bar' },
  // Son sous-bock compte le temps qui reste, et sa phrase change au coup d’envoi (places.js, comme « Ce soir ») : à plus de cent jours du match, ni
  // l’un ni l’autre n’a rien à changer. Les mots du jour même, puis ceux du coup d’envoi : tests/arrondissement-sans-bar.spec.mjs.
  { chemin: '/regarder-le-match/paris/12e/', nom: 'arrondissement sans bar', soir: MAINTENANT_DU_SCENARIO - 101 * 86_400_000 },
  { chemin: '/matchs/club/le-havre/', nom: 'club hors de la liste, avec des bars' },
  { chemin: '/regarder-le-match/', nom: 'villes' },
  { chemin: '/matchs/page-neutre/', nom: 'page neutre' },
  { chemin: '/ce-soir/', nom: 'ce soir', partage: true, soir: MAINTENANT_DU_SCENARIO },
  { chemin: '/agenda/', nom: 'agenda' },
  { chemin: '/matchs/affiche/', nom: 'affiche de la semaine', partage: true, imprimer: true },
  { chemin: '/bar/le-zinc-des-amis-paris-11/affiche/', nom: 'affiche d’un bar' },
  { chemin: '/matchs/affiche/pour-le-patron/', nom: 'feuille du patron' },
  { chemin: '/en/', nom: 'Paris en anglais', partage: true },
  { chemin: '/en/premier-league/', nom: 'Premier League en anglais' },
  { chemin: '/en/champions-league/', nom: 'Ligue des champions en anglais' },
  { chemin: '/en/matches/psg-barca-2026-10-24/', nom: 'match en anglais avec des bars', partage: true },
  { chemin: '/en/matches/le-havre-psg-2026-10-30/', nom: 'match en anglais, un bar de Paris', partage: true },
];

const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => {
    const { port } = sonde.address();
    sonde.close(() => resoudre(port));
  });
});

let dossier;
let serveur;
test.beforeAll(async () => {
  // Tout un site à construire, images comprises : plus que les 30 s d’un crochet ordinaire, sur une machine chargée.
  test.setTimeout(180_000);
  dossier = mkdtempSync(path.join(tmpdir(), 'site-genere-'));
  await construireLeSiteDExemple(dossier);
  // La page neutre, écrite à une adresse à elle dans le site d’exemple.
  const neutre = pageDeRepli({ chemin: '/matchs/page-neutre/', type: 'match', cle: 'page-neutre' }, {
    cadre: lireLeCadre(), marque: JSON.parse(readFileSync(path.join(dossier, 'marque.json'), 'utf8')), avecPresse: existsSync(path.join(dossier, 'presse.html')),
  });
  mkdirSync(path.join(dossier, 'matchs', 'page-neutre'), { recursive: true });
  writeFileSync(path.join(dossier, 'matchs', 'page-neutre', 'index.html'), neutre.contenu);
  serveur = await demarrerServeur(await portLibre(), -1, { dossier });
});
test.afterAll(async () => {
  await serveur?.arreter();
  if (dossier) rmSync(dossier, { recursive: true, force: true });
});

// Le texte agrandi à 200 % (la méthode de texte-agrandi.spec.mjs), sur une page sans bar en français et en anglais : la place du
// patron (« Ton bar diffuse ce match ? », ou la carte des bars) et son lien vers la page des bars restent dans l’écran, le lien
// passe à la ligne et se touche du doigt.
const AU_PATRON = 'main a[href^="/pour-les-bars.html"], main a[href^="/en/for-bars/"]';
for (const chemin of ['/matchs/lille-lens-2026-10-26/', '/en/premier-league/']) {
  for (const largeur of [320, 360]) {
    test(`${chemin} à ${largeur} px, texte à 200 % : la place du patron et son lien restent dans l’écran`, async ({ page: onglet }) => {
      await onglet.setViewportSize({ width: largeur, height: 800 });
      await onglet.goto(`${serveur.adresse}${chemin}`);
      await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      // Sur un match sans bar, une seconde porte, sous Paris éteint (« Allume le tien. ») : chacune se lit et se touche.
      await expect(onglet.locator(AU_PATRON)).toHaveCount(chemin.startsWith('/matchs/') ? 2 : 1);
      const portes = await onglet.locator(AU_PATRON).evaluateAll((liens) => liens.map((lien) => {
        const carte = lien.closest('.patron, .reperage, .regarder-bars-pro, section');
        const [c, b] = [carte.getBoundingClientRect(), lien.getBoundingClientRect()];
        const ecran = document.documentElement.clientWidth;
        return {
          dansLaCarte: b.left >= c.left - 0.5 && b.right <= c.right + 0.5,
          dansLEcran: c.left >= -0.5 && b.left >= -0.5 && c.right <= ecran + 0.5 && b.right <= ecran + 0.5,
          coupe: lien.scrollWidth > lien.clientWidth + 1,
          defile: document.documentElement.scrollWidth > ecran,
          hauteur: b.height >= 44,
        };
      }));
      for (const porte of portes) expect(porte).toEqual({ dansLaCarte: true, dansLEcran: true, coupe: false, defile: false, hauteur: true });
    });
  }
  // En contraste forcé (Windows), ombres et fonds disparaissent : un vrai bord, repeint par le système, garde sa forme au lien.
  test(`${chemin} en contraste forcé : le lien du patron garde un bord`, async ({ page: onglet }) => {
    await onglet.emulateMedia({ forcedColors: 'active' });
    await onglet.goto(`${serveur.adresse}${chemin}`);
    // Une ligne réglée garde son trait ; un lien écrit dans la légende de la ville, son soulignement.
    const bords = await onglet.locator(AU_PATRON).evaluateAll((liens) => liens.map((b) => (b.closest('figcaption') ? [getComputedStyle(b).textDecorationLine, true]
      : [getComputedStyle(b).borderTopStyle, parseFloat(getComputedStyle(b).borderTopWidth) >= 1])));
    expect(bords).toEqual(chemin.startsWith('/matchs/') ? [['solid', true], ['underline', true]] : [['solid', true]]);
  });
}

for (const page of PAGES) {
  test.describe(page.nom, () => {
    for (const largeur of [360, 1280]) {
      test(`à ${largeur} px : aucune violation d’axe, aucun débordement`, async ({ page: onglet }) => {
        await onglet.setViewportSize({ width: largeur, height: 800 });
        await onglet.goto(`${serveur.adresse}${page.chemin}`);
        // Le badge replié se déplie : son code et son image sont jugés aussi.
        await onglet.evaluate(() => { for (const details of document.querySelectorAll('details')) details.open = true; });
        expect(await violationsAxe(onglet)).toEqual([]);
        const debord = await onglet.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(debord, 'débordement horizontal').toBeLessThanOrEqual(0);
      });
    }

    test(`sans JavaScript, la page est la même, elle ne charge que les scripts dont elle a l’usage, et sa politique de sécurité n’arrête rien`, async ({ browser }) => {
      const scripts = [];
      const refus = [];
      const lire = async (avecScript) => {
        const contexte = await browser.newContext({ javaScriptEnabled: avecScript, viewport: { width: 360, height: 800 } });
        const onglet = await contexte.newPage();
        onglet.on('request', (requete) => { if (requete.resourceType() === 'script') scripts.push(requete.url()); });
        onglet.on('console', (message) => { if (/Content Security Policy/i.test(message.text())) refus.push(message.text()); });
        if (avecScript && page.soir) await onglet.clock.setFixedTime(page.soir);
        await onglet.goto(`${serveur.adresse}${page.chemin}`);
        // Le bloc « Partager » est le seul que JavaScript change (tests/partage.spec.mjs le suit avec et sans).
        expect(await onglet.locator('.partage').count()).toBe(page.partage ? 1 : 0);
        await onglet.locator('.partage').evaluateAll((blocs) => blocs.forEach((bloc) => bloc.remove()));
        // « Imprimer l’affiche de ce match » ne marche qu’avec un script : sans lui, le bouton n’est pas là, plutôt que mort.
        const imprimer = onglet.locator('[data-imprimer]');
        const imprimables = await imprimer.count();
        for (const bouton of await imprimer.all()) expect(await bouton.isVisible(), 'le bouton « Imprimer »').toBe(avecScript);
        await imprimer.evaluateAll((boutons) => boutons.forEach((bouton) => (bouton.closest('li') ?? bouton).remove()));
        // Le plan de « Ce soir » et de la page d’un match se lit sans script : ni état d’horloge (« dans 1 h 42 »), ni heure
        // qui avance, ni geste ; la page ne charge pas plan.js (budget de vitesse), seul l’accueil le charge.
        expect(await onglet.locator('.prog__etat, .plan__heure').count(), 'rien de ce que plan.js écrit').toBe(0);
        const texte = await onglet.locator('main').innerText();
        const titre = await onglet.locator('h1').innerText();
        // La ligne du temps qui reste (decompte.js) : vide ici, sans l’horloge d’un visiteur ; sa présence dit si le script est attendu.
        const decompte = await onglet.locator('.decompte').count();
        // Et celui du bouton « Imprimer » d’une affiche (imprimer.js) ; la page d’un match imprime avec partage.js, l’affiche de la semaine a les deux.
        const impression = avecScript && (!page.partage || page.imprimer === true) && imprimables > 0;
        await contexte.close();
        return { lu: { texte, titre, decompte }, impression };
      };
      const { lu: sans } = await lire(false);
      const { lu: avec, impression } = await lire(true);
      expect(sans).toEqual(avec);
      expect(sans.titre.length).toBeGreaterThan(0);
      // Et /mesure.js, si marque.json active la mesure d’audience (hors de baromatch.fr, elle ne compte rien).
      expect(scripts).toEqual([...(page.partage ? [`${serveur.adresse}/partage.js`] : []), ...(page.soir ? [`${serveur.adresse}/places.js`] : []), ...(avec.decompte ? [`${serveur.adresse}/decompte.js`] : []), ...(impression ? [`${serveur.adresse}/imprimer.js`] : []), ...(mesureDuSite().active ? [`${serveur.adresse}/mesure.js`] : [])]);
      expect(refus).toEqual([]);
    });

    test('chaque lien interne et chaque fichier de la page répondent, chaque ancre existe', async ({ page: onglet, request }) => {
      await onglet.goto(`${serveur.adresse}${page.chemin}`);
      const liens = await onglet.evaluate(() => [...document.querySelectorAll('a[href], link[href], img[src]')]
        .map((e) => e.getAttribute('href') ?? e.getAttribute('src')));
      const internes = [...new Set(liens)].filter((l) => l.startsWith('/') || l.startsWith('https://baromatch.fr/'));
      expect(internes.length).toBeGreaterThan(5);
      const casses = [];
      for (const lien of internes) {
        const url = new URL(lien.replace('https://baromatch.fr', serveur.adresse), `${serveur.adresse}${page.chemin}`);
        const reponse = await request.get(url.href.replace(url.hash, ''));
        if (reponse.status() !== 200) casses.push(`${lien} : ${reponse.status()}`);
        if (url.hash && url.hash.length > 1) {
          const html = await reponse.text();
          if (!html.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`)) casses.push(`${lien} : ancre absente`);
        }
      }
      expect(casses).toEqual([]);
    });
  });
}

test('le badge d’un bar se dessine à 360 × 72', async ({ page: onglet }) => {
  await onglet.goto(`${serveur.adresse}/bar/le-zinc-des-amis-paris-11/`);
  await onglet.evaluate(() => { document.querySelector('details').open = true; });
  const image = onglet.locator('.regarder-badge__image');
  await expect(image).toBeVisible();
  expect(await image.evaluate((img) => [img.complete, img.naturalWidth, img.naturalHeight])).toEqual([true, 360, 72]);
});

test('les cibles de 44 px, le chevron du fil sans alternative lue, et la boîte du code à la taille du code', async ({ page: onglet }) => {
  await onglet.setViewportSize({ width: 360, height: 800 });
  const mesurer = (selecteur) => onglet.locator(selecteur).evaluateAll((liens) => liens.map((a) => {
    const { width, height } = a.getBoundingClientRect();
    return { texte: a.textContent.trim(), width: Math.round(width), height: Math.round(height) };
  }));
  const tropPetits = (mesures, largeur = 0) => mesures.filter((m) => m.height < 44 || m.width < largeur);
  await onglet.goto(`${serveur.adresse}/matchs/psg-ol-2026-10-25/`);
  // Le fil : chaque lien fait au moins 44 px de large et de haut, et le chevron reste sur la ligne du lien qui le suit.
  expect(tropPetits(await mesurer('.regarder-fil a'), 44)).toEqual([]);
  // La barre qui sépare deux pas n’est pas lue : une alternative vide. Le premier pas n’en a pas.
  expect(await onglet.locator('.regarder-fil li').evaluateAll((pas) => pas.map((li) => getComputedStyle(li, '::before').content))).toEqual(['none', ...Array((await onglet.locator('.regarder-fil li').count()) - 1).fill('"/" / ""')]);
  // Chaque lien seul de la feuille : le nom d’un bar, l’affiche d’un prochain match, les renvois, les gestes du patron.
  for (const selecteur of ['.regarder-carte__nom a', '.mur a', '.regarder-suite a', '.regarder-suite button', '.regarder-ville a']) {
    const mesures = await mesurer(selecteur);
    expect(mesures.length, selecteur).toBeGreaterThan(0);
    expect(tropPetits(mesures), selecteur).toEqual([]);
  }
  await onglet.goto(`${serveur.adresse}/regarder-le-match/paris/`);
  for (const selecteur of ['.regarder-suite a', '.rang--soir a']) {
    const mesures = await mesurer(selecteur);
    expect(mesures.length, selecteur).toBeGreaterThan(0);
    expect(tropPetits(mesures), selecteur).toEqual([]);
  }
  await onglet.goto(`${serveur.adresse}/matchs/page-neutre/`);
  for (const selecteur of ['.regarder-fil a', '.regarder-matchs a']) expect(tropPetits(await mesurer(selecteur)), selecteur).toEqual([]);
  await onglet.goto(`${serveur.adresse}/bar/le-zinc-des-amis-paris-11/`);
  expect(await onglet.locator('.regarder-badge__code').evaluate((t) => getComputedStyle(t).fieldSizing)).toBe('content');
});

test('« Ce soir » au téléphone : le match, le bar et chaque lien seul se touchent sur 44 px', async ({ page: onglet }) => {
  await onglet.setViewportSize({ width: 360, height: 800 });
  await onglet.goto(`${serveur.adresse}/ce-soir/`);
  await expect(onglet.locator('h1')).toHaveText('Où regarder le match ce soir');
  await expect(onglet.locator('.regarder-soir__match a')).toHaveText('Brest – Nice');
  await expect(onglet.locator('.regarder-carte__nom a')).toHaveText('La Cave des Gones');
  for (const selecteur of ['.scene .affiche a', '.scene__bouton', '.regarder-soir__match a', '.regarder-carte__nom a', '.villes a', '.piles a.pile']) {
    const hauteurs = await onglet.locator(selecteur).evaluateAll((liens) => liens.map((a) => Math.round(a.getBoundingClientRect().height)));
    expect(hauteurs.length, selecteur).toBeGreaterThan(0);
    expect(hauteurs.filter((h) => h < 44), selecteur).toEqual([]);
  }
  // La semaine et une ville y mènent par un lien seul, lui aussi de 44 px.
  for (const chemin of ['/matchs/', '/regarder-le-match/paris/']) {
    await onglet.goto(`${serveur.adresse}${chemin}`);
    const lien = onglet.locator('.regarder-suite a[href="/ce-soir/"]');
    await expect(lien, chemin).toHaveText('Où regarder le match ce soir');
    expect(Math.round((await lien.boundingBox()).height), chemin).toBeGreaterThanOrEqual(44);
  }
});

test('« Ton club dans ton agenda » : ses boutons et ses liens sur 44 px, chaque agenda servi en text/calendar, chaque lien webcal vers un agenda', async ({ page: onglet, request }) => {
  await onglet.setViewportSize({ width: 360, height: 800 });
  const hauteurs = (selecteur) => onglet.locator(selecteur).evaluateAll((liens) => liens.map((a) => Math.round(a.getBoundingClientRect().height)));
  await onglet.goto(`${serveur.adresse}/agenda/`);
  for (const selecteur of ['.scene__bouton', '.ecurie a']) {
    const mesures = await hauteurs(selecteur);
    expect(mesures.length, selecteur).toBeGreaterThan(0);
    expect(mesures.filter((h) => h < 44), selecteur).toEqual([]);
  }
  // Un agenda à la fois, celui que l’adresse de la page nomme (/agenda/#club-psg) : on le choisit dans la liste, ses gestes se touchent
  // sur 44 px. Son adresse à copier est rangée derrière « Le lien de l’agenda, à copier » : le dépli fait 44 px, et le lien aussi une fois ouvert.
  const choix = await onglet.locator('.ecurie a').evaluateAll((liens) => liens.map((a) => a.getAttribute('href')));
  expect(choix).toHaveLength(11);
  for (const ancre of choix) {
    await onglet.goto(`${serveur.adresse}/agenda/${ancre}`);
    await expect(onglet.locator(ancre)).toBeVisible();
    await onglet.locator(`${ancre} .regarder-agenda__adresse summary`).click();
    for (const selecteur of ['.regarder-agenda__bouton', '.regarder-agenda__adresse summary', '.regarder-agenda__adresse a', '.geste']) {
      const mesures = await hauteurs(`${ancre} ${selecteur}`);
      expect(mesures.length, `${ancre} ${selecteur}`).toBeGreaterThan(0);
      expect(mesures.filter((h) => h < 44), `${ancre} ${selecteur}`).toEqual([]);
    }
  }
  const abonnements = await onglet.locator('a[href^="webcal:"]').evaluateAll((liens) => liens.map((a) => a.getAttribute('href')));
  const adresses = await onglet.locator('.regarder-agenda__adresse a').evaluateAll((liens) => liens.map((a) => a.getAttribute('href')));
  // Toute la Ligue 1, puis ses dix clubs du scénario.
  expect(abonnements).toHaveLength(11);
  expect(abonnements[0]).toBe('webcal://baromatch.fr/agenda/ligue-1.ics');
  expect(adresses).toEqual(abonnements.map((lien) => lien.replace('webcal:', 'https:')));
  for (const lien of abonnements) {
    const reponse = await request.get(lien.replace('webcal://baromatch.fr', serveur.adresse));
    expect(reponse.status(), lien).toBe(200);
    expect(reponse.headers()['content-type'], lien).toMatch(/^text\/calendar/);
    expect((await reponse.text()).startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'), lien).toBe(true);
  }
  // La page d’un match à venir : « Ajouter à mon agenda » (44 px), son fichier en text/calendar, l’agenda de ses clubs.
  await onglet.goto(`${serveur.adresse}/matchs/psg-ol-2026-10-25/`);
  const bouton = onglet.locator('.regarder-agenda__bouton');
  await expect(bouton).toHaveText('Ajouter à mon agenda');
  const boite = await bouton.boundingBox();
  expect(Math.round(boite.height)).toBeGreaterThanOrEqual(44);
  expect(Math.round(boite.width)).toBeGreaterThanOrEqual(44);
  expect((await hauteurs('.regarder-agenda__clubs a')).filter((h) => h < 44)).toEqual([]);
  const fichier = await request.get(`${serveur.adresse}${await bouton.getAttribute('href')}`);
  expect(fichier.status()).toBe(200);
  expect(fichier.headers()['content-type']).toMatch(/^text\/calendar/);
  // La page d’une ville y mène, par un lien seul de 44 px.
  await onglet.goto(`${serveur.adresse}/regarder-le-match/paris/`);
  const lien = onglet.locator('.regarder-suite a[href="/agenda/"]');
  await expect(lien).toHaveText('Ton club dans ton agenda');
  expect(Math.round((await lien.boundingBox()).height)).toBeGreaterThanOrEqual(44);
});

test('les pages en anglais au téléphone : le lien de langue, le fil, les matchs et les bars se touchent sur 44 px', async ({ page: onglet }) => {
  await onglet.setViewportSize({ width: 360, height: 800 });
  const hauteurs = (selecteur) => onglet.locator(selecteur).evaluateAll((liens) => liens.map((a) => Math.round(a.getBoundingClientRect().height)));
  for (const [chemin, selecteurs] of [
    ['/en/', ['.regarder-langue a', '.regarder-matchs a', '.regarder-suite a', '.regarder-carte__nom a', '.regarder-carte__suite a']],
    ['/en/matches/psg-barca-2026-10-24/', ['.scene__bouton', '.regarder-langue a', '.regarder-fil a', '.regarder-carte__nom a', '.mur a', '.sommaire a']],
    ['/en/premier-league/', ['.scene__bouton', '.regarder-fil a', '.regarder-suite a', '.sommaire a']],
    // Les jumelles en français mènent à leur version en anglais par un lien seul, lui aussi de 44 px.
    ['/regarder-le-match/paris/', ['.regarder-langue a']],
    ['/matchs/psg-barca-2026-10-24/', ['.regarder-langue a']],
  ]) {
    await onglet.goto(`${serveur.adresse}${chemin}`);
    for (const selecteur of selecteurs) {
      const liste = await hauteurs(selecteur);
      expect(liste.length, `${chemin} ${selecteur}`).toBeGreaterThan(0);
      expect(liste.filter((h) => h < 44), `${chemin} ${selecteur}`).toEqual([]);
    }
  }
  // Le lien de langue dit sa langue (lang, hreflang) et mène à la jumelle.
  await onglet.goto(`${serveur.adresse}/regarder-le-match/paris/`);
  await expect(onglet.locator('.regarder-langue a')).toHaveText('English');
  expect(await onglet.locator('.regarder-langue a').evaluate((a) => [a.getAttribute('href'), a.lang, a.hreflang])).toEqual(['/en/', 'en', 'en']);
  await onglet.goto(`${serveur.adresse}/en/`);
  // Depuis le 21 décembre 2026, l’en-tête et le pied d’une page en anglais sont en anglais ; un lien vers une page en français le dit (hreflang).
  expect(await onglet.evaluate(() => [document.documentElement, document.querySelector('.entete'), document.querySelector('.pied')].map((e) => e.closest('[lang]').lang))).toEqual(['en', 'en', 'en']);
  await expect(onglet.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(1);
  expect(await onglet.locator('.pied a[hreflang="fr"]').count()).toBeGreaterThan(0);
  await expect(onglet.locator('.regarder-langue a')).toHaveText('Français');
  expect(await onglet.locator('.regarder-langue a').evaluate((a) => [a.getAttribute('href'), a.lang, a.hreflang])).toEqual(['/regarder-le-match/paris/', 'fr', 'fr']);
});

// Aucun bar publié (le dépôt tel quel, sur la copie enregistrée des listes publiques) : « Pas encore de bar » en tête
// des pages des matchs (gabarits.mjs, enAttenteDesBars), jugé dans le navigateur comme le reste : aucune violation
// d’axe, aucun débordement, l’appel des fans et le lien des bars sur 44 px, et le texte à 200 % qui reste dans l’écran.
test.describe('sans aucun bar publié', () => {
  let dossierSansBar;
  let serveurSansBar;
  test.beforeAll(async () => {
    dossierSansBar = mkdtempSync(path.join(tmpdir(), 'site-sans-bar-'));
    await construireLeSiteDExemple(dossierSansBar, { source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, contenu: chargerLeContenu(racine) });
    serveurSansBar = await demarrerServeur(await portLibre(), -1, { dossier: dossierSansBar });
  });
  test.afterAll(async () => {
    await serveurSansBar?.arreter();
    if (dossierSansBar) rmSync(dossierSansBar, { recursive: true, force: true });
  });

  for (const chemin of ['/matchs/', '/ce-soir/', '/matchs/psg-barca-2026-10-20/', '/matchs/club/psg/', '/matchs/competition/ligue-1/']) {
    test(`${chemin} : « Pas encore de bar », sans violation d’axe ni débordement, ses liens sur 44 px, et à 200 %`, async ({ page: onglet }) => {
      const bloc = onglet.locator('.regarder-premiers');
      // L’appel des fans (« Me prévenir », l’envoi de la liste d’attente sur place) et la ligne du patron, vers la page des bars.
      const liens = bloc.locator('.attente__bouton, a[href^="/pour-les-bars.html"]');
      for (const largeur of [360, 1280]) {
        await onglet.setViewportSize({ width: largeur, height: 800 });
        await onglet.goto(`${serveurSansBar.adresse}${chemin}`);
        await expect(bloc).toHaveCount(1);
        await expect(bloc.locator('h2')).toHaveText(/^Pas encore de bar (?:sur Baromatch|pour ce match)$/);
        expect(await violationsAxe(onglet), `${largeur} px`).toEqual([]);
        expect(await onglet.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${largeur} px`).toBeLessThanOrEqual(0);
        const hauteurs = await liens.evaluateAll((as) => as.map((a) => Math.round(a.getBoundingClientRect().height)));
        // Sur un match, une seconde porte pour le patron, sous Paris éteint.
        expect(hauteurs, `${largeur} px`).toHaveLength(chemin.includes('psg-barca') ? 3 : 2);
        expect(hauteurs.filter((h) => h < 44), `${largeur} px`).toEqual([]);
        // Et le bouton du premier écran, qui mène à cette liste.
        const bouton = onglet.locator('.scene__bouton');
        await expect(bouton).toHaveAttribute('href', '#attente');
        expect(Math.round((await bouton.boundingBox()).height), `${largeur} px`).toBeGreaterThanOrEqual(44);
      }
      await onglet.setViewportSize({ width: 320, height: 800 });
      await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      const dehors = await onglet.evaluate(() => {
        const ecran = document.documentElement.clientWidth;
        return [...document.querySelectorAll('.regarder-premiers, .regarder-premiers *')].filter((n) => n.getBoundingClientRect().right > ecran + 0.5).map((n) => n.outerHTML.slice(0, 60));
      });
      expect(dehors).toEqual([]);
      expect(await onglet.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }
});

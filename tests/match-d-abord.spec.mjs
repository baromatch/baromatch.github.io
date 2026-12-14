// La page d’un match, le match d’abord (chantier de décembre 2026). Au téléphone, ce qui précède le match tient sur une
// seule ligne, pour que le match ouvre la page :
// - le lien vers la jumelle anglaise (« English », anglais.mjs) se pose à droite, sur la ligne du fil d’Ariane, sans
//   le toucher (avant, il prenait une ligne à lui seul au-dessus du fil) ;
// - au téléphone (moins de 560 px), le fil d’une page de match s’arrête au parent (« Accueil › La semaine ») et tient
//   sur une ligne ; son dernier pas, le nom du match, reste dans la page pour un lecteur d’écran, et se voit sur
//   ordinateur ; les données structurées du fil gardent ses trois pas ;
// - avec le texte à 200 %, rien ne sort de l’écran et le lien de langue ne chevauche pas le fil.
// Sur la page anglaise d’un match, « Version française », plus long, garde sa ligne au-dessus du fil (à côté, le fil
// passerait sur trois lignes) ; le fil y est court aussi. La page de Paris, qui a aussi sa jumelle, prend « English » sur
// la ligne de son fil.
// Sans bar publié (aujourd’hui), le bloc « Pas encore de bar pour ce match » mène au guide « Comment trouver un bar qui
// diffuse le match », sous le bouton de l’appel, dans sa phrase (le point qui suit le lien reste sur sa ligne) ;
// « Ce soir » et la semaine aussi. Les pages des clubs et des compétitions, indexables, n’ont pas cette ligne (le test
// des 60 % garde leurs textes distincts), ni un match reporté ou annulé, qu’aucun bar n’annoncera, ni les pages en
// anglais (le guide n’existe qu’en français).
// Mesuré sur la copie enregistrée des listes publiques (aucun bar publié), comme les pages en ligne aujourd’hui.
import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { enAttenteDesBars } from '../generateur/gabarits.mjs';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, construireLeSiteDExemple } from './outils/site-genere.mjs';

const GUIDE = '/trouver-un-bar-qui-diffuse-le-match.html';
// Des pages de match de la copie : avec leur jumelle anglaise (la Ligue des champions, la Premier League au nom long),
// et sans (la Ligue 1).
const MATCHS = [
  { chemin: '/matchs/psg-barca-2026-10-20/', nom: 'PSG – Barça', jumelle: true },
  { chemin: '/matchs/newcastle-aston-villa-2026-10-17/', nom: 'Newcastle – Aston Villa', jumelle: true },
  { chemin: '/matchs/lille-brest-2026-10-17/', nom: 'Lille – Brest', jumelle: false },
];
const TELEPHONES = [{ width: 390, height: 844 }, { width: 320, height: 568 }];
const ORDINATEUR = { width: 1440, height: 900 };
// Une ligne du fil : ses liens ont 11 px de marge en haut et en bas (regarder.css), 45 px en tout ; deux lignes en
// font 69 à 90.
const UNE_LIGNE = 48;

const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => {
    const { port } = sonde.address();
    sonde.close(() => resoudre(port));
  });
});

let site;
test.beforeAll(async () => {
  test.setTimeout(120_000);
  const dossier = mkdtempSync(path.join(tmpdir(), 'site-match-d-abord-'));
  await construireLeSiteDExemple(dossier, { source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, contenu: chargerLeContenu(racine) });
  site = { dossier, serveur: await demarrerServeur(await portLibre(), -1, { dossier }) };
});
test.afterAll(async () => {
  await site?.serveur?.arreter();
  if (site) rmSync(site.dossier, { recursive: true, force: true });
});

const agrandir = (onglet, pourcent) => onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);

// Le haut de la page, tel qu’il est peint : le lien de langue, la liste du fil, son dernier pas, le titre.
const lireLeHaut = (onglet) => onglet.evaluate(() => {
  const boite = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right, largeur: r.width, hauteur: r.height };
  };
  const liste = document.querySelector('.regarder-fil ol');
  return {
    langue: boite(document.querySelector('.regarder-langue a')),
    liste: boite(liste),
    // Le haut et le bas des pas visibles du fil (le dernier, caché au téléphone, n’en est pas).
    pas: [...liste.querySelectorAll('li')].map((li) => ({ texte: li.textContent.trim(), ...boite(li) })),
    titre: boite(document.querySelector('h1')),
    largeurDuDocument: document.documentElement.scrollWidth,
  };
});

for (const taille of TELEPHONES) {
  for (const match of MATCHS) {
    test(`${match.nom} à ${taille.width} px : le fil tient sur une ligne${match.jumelle ? ', avec « English » à sa droite,' : ''} et le match ouvre la page`, async ({ page: onglet }) => {
      await onglet.setViewportSize(taille);
      await onglet.goto(`${site.serveur.adresse}${match.chemin}`);
      const haut = await lireLeHaut(onglet);
      const visibles = haut.pas.filter((p) => p.largeur > 1);
      expect(visibles.map((p) => p.texte), 'au téléphone, le fil s’arrête au parent').toEqual(['Accueil', 'La semaine']);
      expect(haut.liste.hauteur, `le fil sur une seule ligne (${Math.round(haut.liste.hauteur)} px)`).toBeLessThanOrEqual(UNE_LIGNE);
      // Le dernier pas reste dans la page, pour un lecteur d’écran : le nom du match, marqué page courante.
      await expect(onglet.locator('.regarder-fil li[aria-current="page"]')).toHaveText(match.nom);
      if (match.jumelle) {
        expect(Math.abs(haut.langue.haut - haut.liste.haut), '« English » sur la ligne du fil').toBeLessThanOrEqual(2);
        expect(haut.langue.gauche, '« English » à droite du fil, sans le toucher').toBeGreaterThanOrEqual(haut.liste.droite);
      }
      // Rien entre le fil et le match : le titre vient juste après les deux disques et la compétition.
      expect(haut.titre.haut).toBeGreaterThan(haut.liste.bas);
      expect(haut.titre.haut - Math.max(haut.liste.bas, haut.langue?.bas ?? 0), 'le titre sous le fil, à la distance des disques et de la compétition').toBeLessThanOrEqual(130);
    });
  }
}

test('dès 560 px et sur ordinateur, le fil d’une page de match se voit en entier, « English » sur sa ligne', async ({ page: onglet }) => {
  for (const taille of [{ width: 560, height: 800 }, { width: 768, height: 1024 }, ORDINATEUR]) for (const match of MATCHS) {
    await onglet.setViewportSize(taille);
    await onglet.goto(`${site.serveur.adresse}${match.chemin}`);
    const haut = await lireLeHaut(onglet);
    const ou = `${match.nom} à ${taille.width} px`;
    expect(haut.pas.filter((p) => p.largeur > 1).map((p) => p.texte), ou).toEqual(['Accueil', 'La semaine', match.nom]);
    expect(haut.liste.hauteur, ou).toBeLessThanOrEqual(UNE_LIGNE);
    if (match.jumelle) {
      expect(Math.abs(haut.langue.haut - haut.liste.haut), ou).toBeLessThanOrEqual(2);
      expect(haut.langue.gauche, ou).toBeGreaterThanOrEqual(haut.liste.droite);
    }
  }
});

for (const largeur of [320, 390]) {
  test(`texte à 200 % à ${largeur} px : le haut d’une page de match reste dans l’écran, « English » ne chevauche pas le fil`, async ({ page: onglet }) => {
    await onglet.setViewportSize({ width: largeur, height: 800 });
    for (const match of MATCHS) {
      await onglet.goto(`${site.serveur.adresse}${match.chemin}`);
      await agrandir(onglet, 200);
      const haut = await lireLeHaut(onglet);
      expect(haut.largeurDuDocument, `${match.nom} : rien ne sort de l’écran`).toBeLessThanOrEqual(largeur);
      for (const pas of haut.pas.filter((p) => p.largeur > 1)) expect(pas.droite, `${match.nom} : « ${pas.texte} » dans l’écran`).toBeLessThanOrEqual(largeur);
      if (match.jumelle) {
        const { langue } = haut;
        const chevauche = haut.pas.filter((p) => p.largeur > 1)
          .some((p) => p.gauche < langue.droite && langue.gauche < p.droite && p.haut < langue.bas && langue.haut < p.bas);
        expect(chevauche, `${match.nom} : « English » ne chevauche aucun pas du fil`).toBe(false);
      }
    }
  });
}

// La page anglaise d’un match : « Version française » sur sa ligne, au-dessus du fil ; le fil court aussi (le nom du
// match est le titre) ; deux lignes au plus.
for (const taille of TELEPHONES) {
  test(`la page anglaise d’un match à ${taille.width} px : le fil s’arrête au parent, « Version française » au-dessus`, async ({ page: onglet }) => {
    await onglet.setViewportSize(taille);
    for (const [chemin, parent] of [['/en/matches/newcastle-aston-villa-2026-10-17/', 'Premier League'], ['/en/matches/psg-barca-2026-10-20/', 'Champions League']]) {
      await onglet.goto(`${site.serveur.adresse}${chemin}`);
      const haut = await lireLeHaut(onglet);
      expect(haut.pas.filter((p) => p.largeur > 1).map((p) => p.texte), chemin).toEqual(['Baromatch', 'Football in Paris', parent]);
      await expect(onglet.locator('.regarder-fil li[aria-current="page"]'), chemin).toHaveText(/ v /);
      expect(haut.langue.bas, `${chemin} : le lien sur sa ligne, au-dessus du fil`).toBeLessThanOrEqual(haut.liste.haut + 1);
      expect(haut.liste.hauteur, `${chemin} : deux lignes au plus`).toBeLessThanOrEqual(2 * UNE_LIGNE);
    }
  });
}

test('la page de Paris prend « English » sur la ligne de son fil, au téléphone comme sur ordinateur', async ({ page: onglet }) => {
  for (const taille of [...TELEPHONES, ORDINATEUR]) {
    await onglet.setViewportSize(taille);
    await onglet.goto(`${site.serveur.adresse}/regarder-le-match/paris/`);
    const haut = await lireLeHaut(onglet);
    expect(haut.pas.filter((p) => p.largeur > 1).map((p) => p.texte), `${taille.width} px`).toEqual(['Accueil', 'Les villes', 'Paris']);
    expect(Math.abs(haut.langue.haut - haut.liste.haut), `${taille.width} px`).toBeLessThanOrEqual(2);
    expect(haut.langue.gauche, `${taille.width} px`).toBeGreaterThanOrEqual(haut.liste.droite);
    expect(haut.liste.hauteur, `${taille.width} px`).toBeLessThanOrEqual(UNE_LIGNE);
  }
});

test('les données structurées du fil d’une page de match gardent ses trois pas, avec « La semaine »', async ({ page: onglet }) => {
  const match = MATCHS[0];
  await onglet.goto(`${site.serveur.adresse}${match.chemin}`);
  const fils = await onglet.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')]
    .flatMap((s) => { const j = JSON.parse(s.textContent); return j['@graph'] ?? [j]; })
    .filter((j) => j['@type'] === 'BreadcrumbList'));
  expect(fils).toHaveLength(1);
  expect(fils[0].itemListElement.map((pas) => pas.name)).toEqual(['Accueil', 'La semaine', match.nom]);
});

// Le point qui suit le lien du guide est sur la ligne où le lien finit (comme tests/liens-en-ligne.spec.mjs).
const lireLaPhraseDuGuide = (onglet) => onglet.evaluate((guide) => {
  const lien = document.querySelector(`.regarder-premiers a[href="${guide}"]`);
  if (!lien) return null;
  const rects = lien.getClientRects();
  const fin = rects[rects.length - 1];
  const suite = lien.nextSibling;
  const plage = document.createRange();
  plage.setStart(suite, 0);
  plage.setEnd(suite, 1);
  // L’appel : le bouton vers la liste de l’accueil (la semaine), ou la liste d’attente sur place (un match, « Ce soir »).
  const bouton = document.querySelector('.regarder-premiers :is(.capsule, .regarder-attente)');
  return {
    texte: lien.textContent.trim(), phrase: lien.parentElement.textContent.replace(/\s+/g, ' ').trim(), finDuLien: fin.top, point: plage.getBoundingClientRect().top,
    // Le bouton de l’appel d’abord, la ligne du guide dessous.
    basDuBouton: bouton.getBoundingClientRect().bottom, hautDeLaLigne: lien.parentElement.getBoundingClientRect().top,
  };
}, GUIDE);

for (const chemin of [MATCHS[0].chemin, MATCHS[2].chemin, '/ce-soir/', '/matchs/']) {
  test(`${chemin} sans bar publié : « Pas encore de bar » mène au guide, dans sa phrase`, async ({ page: onglet }) => {
    for (const [largeur, pourcent] of [[320, 100], [390, 100], [1440, 100], [320, 200], [390, 200]]) {
      await onglet.setViewportSize({ width: largeur, height: 800 });
      await onglet.goto(`${site.serveur.adresse}${chemin}`);
      await agrandir(onglet, pourcent);
      const phrase = await lireLaPhraseDuGuide(onglet);
      expect(phrase, `${largeur} px, ${pourcent} % : le lien du guide`).not.toBeNull();
      expect(phrase.phrase).toBe('En attendant : comment trouver un bar qui diffuse le match.');
      expect(Math.abs(phrase.point - phrase.finDuLien), `${largeur} px, ${pourcent} % : le point reste sur la ligne du lien`).toBeLessThanOrEqual(2);
      expect(phrase.hautDeLaLigne, `${largeur} px, ${pourcent} % : la ligne du guide sous le bouton de l’appel`).toBeGreaterThanOrEqual(phrase.basDuBouton);
    }
  });
}

for (const chemin of ['/matchs/club/psg/', '/matchs/competition/ligue-1/']) {
  test(`${chemin} : le bloc « Pas encore de bar » reste sans la ligne du guide`, async ({ page: onglet }) => {
    await onglet.goto(`${site.serveur.adresse}${chemin}`);
    await expect(onglet.locator('.regarder-premiers')).toHaveCount(1);
    await expect(onglet.locator(`.regarder-premiers a[href="${GUIDE}"]`)).toHaveCount(0);
  });
}

test('un match reporté ou annulé garde « Pas encore de bar » sans la ligne du guide', () => {
  const contenu = chargerLeContenu(racine);
  const marque = { appli: { ouverte: false, android: '', iphone: '' } };
  const match = { statut: 'reporte' };
  expect(enAttenteDesBars(marque, contenu.textes, { match })).not.toContain(GUIDE);
  expect(enAttenteDesBars(marque, contenu.textes, { match: {} })).toContain(GUIDE);
});

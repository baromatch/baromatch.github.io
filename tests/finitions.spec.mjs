// Les finitions des pages générées, dans le navigateur, sur le scénario inventé (tests/outils/site-genere.mjs) :
// « Une offre du bar dans l’appli » se lit comme un texte, pas comme un bouton.
import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple } from './outils/site-genere.mjs';

const MATCH = '/matchs/psg-ol-2026-10-25/';
const ZINC = '/bar/le-zinc-des-amis-paris-11/';

const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => { const { port } = sonde.address(); sonde.close(() => resoudre(port)); });
});

let dossier;
let serveur;
test.beforeAll(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'finitions-'));
  await construireLeSiteDExemple(dossier, { rendu: null });
  serveur = await demarrerServeur(await portLibre(), -1, { dossier });
});
test.afterAll(async () => {
  await serveur?.arreter();
  if (dossier) rmSync(dossier, { recursive: true, force: true });
});

test('« Une offre du bar dans l’appli » : un texte discret, sans fond ni cadre, comme l’étiquette d’une offre', async ({ page: onglet }) => {
  await onglet.setViewportSize({ width: 360, height: 800 });
  for (const chemin of [MATCH, ZINC]) {
    await onglet.goto(`${serveur.adresse}${chemin}`);
    const offre = onglet.locator('.regarder-offre', { hasText: 'Une offre du bar dans l’appli' });
    await expect(offre, chemin).toHaveCount(1);
    const lu = await offre.evaluate((bloc) => {
      const style = getComputedStyle(bloc);
      const texte = getComputedStyle(bloc.querySelector('.regarder-offre__texte'));
      return { fond: style.backgroundColor, bord: style.borderTopStyle, gauche: style.paddingLeft, couleur: texte.color };
    });
    const discret = await onglet.evaluate(() => getComputedStyle(document.body).getPropertyValue('--texte-doux').trim());
    const attendu = await onglet.evaluate((c) => { const s = document.createElement('span'); s.style.color = c; document.body.append(s); const lu = getComputedStyle(s).color; s.remove(); return lu; }, discret);
    expect(lu, chemin).toEqual({ fond: 'rgba(0, 0, 0, 0)', bord: 'none', gauche: '0px', couleur: attendu });
  }
});

// Les listes de matchs (la semaine, « Ce soir », une ville, une page de match, un club, les pages en anglais ; une compétition a son mur
// d’affiches, au test d’après) :
// un lien de 44 px au moins, le nom du match seul sur sa ligne ; dessous, l’heure, la compétition ou les bars, sans « · » en tête.
// Une ligne commence par une capitale ou un chiffre, partout. Sur une page mise en scène, la ligne entière est le lien ; sur
// « Ce soir », quand un bar montre le match, son nom est le titre de ses bars (.regarder-soir__match).
const LISTES = ['/ce-soir/', '/matchs/', '/regarder-le-match/paris/', '/regarder-le-match/lyon/', MATCH, '/matchs/club/psg/', '/en/', '/en/matches/psg-barca-2026-10-24/'];

test('les listes de matchs à 360 px : le match sur sa ligne (44 px), les détails dessous, sans « · » en tête', async ({ page: onglet }) => {
  await onglet.setViewportSize({ width: 360, height: 800 });
  for (const chemin of LISTES) {
    await onglet.goto(`${serveur.adresse}${chemin}`);
    await onglet.evaluate(() => { for (const pli of document.querySelectorAll('details')) pli.open = true; });
    const lignes = await onglet.locator('.regarder-matchs > li, .rang--soir, .regarder-soir').evaluateAll((liste) => liste.map((ligne) => {
      const match = ligne.querySelector('.regarder-matchs__match, .regarder-soir__match a');
      const infos = ligne.querySelector('.regarder-matchs__infos, .regarder-soir__quand');
      const nom = (match?.querySelector('.regarder-matchs__nom') ?? match)?.getBoundingClientRect();
      const i = infos?.getBoundingClientRect();
      return {
        texte: ligne.textContent.replace(/\s+/g, ' ').trim(),
        estLeMatch: Boolean(match),
        hauteur: match?.tagName === 'A' ? Math.round(match.getBoundingClientRect().height) : 44,
        infos: infos ? infos.textContent.replace(/\s+/g, ' ').trim() : null,
        dessous: i && nom ? i.top >= nom.bottom - 1 : false,
      };
    }));
    expect(lignes.length, chemin).toBeGreaterThan(0);
    for (const l of lignes) {
      expect(l.estLeMatch, `${chemin} : ${l.texte}`).toBe(true);
      expect(l.hauteur, `${chemin} : ${l.texte}`).toBeGreaterThanOrEqual(44);
      expect(l.infos, `${chemin} : ${l.texte}`).not.toBeNull();
      expect(l.infos, `${chemin} : ${l.texte}`).not.toMatch(/^·/);
      expect(l.infos, `${chemin} : ${l.texte}`).toMatch(/^[\p{Lu}\d]/u);
      expect(l.dessous, `${chemin} : ${l.texte}`).toBe(true);
    }
  }
});

// Une compétition : la journée qui vient est un mur d’affiches, jour par jour (22 décembre 2026). La même promesse que dans une liste :
// toute l’affiche est le lien (44 px au moins), le match s’y lit et l’heure se dit ; dessous, le nombre de bars qui l’annoncent, sans
// « · » en tête, ou rien. La suite est dans le calendrier, une ligne par match (29 décembre 2026 : le mur répond à « ce week-end », et ne
// mêle plus deux journées) ; un match qui n’a pas encore de page y a sa ligne, sans lien.
test('une compétition à 360 px : le mur d’affiches, chacune un lien de 44 px au moins, et dessous le nombre de bars ou rien ; la suite au calendrier', async ({ page: onglet }) => {
  await onglet.setViewportSize({ width: 360, height: 800 });
  await onglet.goto(`${serveur.adresse}/matchs/competition/ligue-1/`);
  const mur = await onglet.locator('.affiches > li').evaluateAll((liste) => liste.map((ligne) => {
    const dire = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
    const lien = ligne.querySelector('a');
    const affiche = ligne.querySelector('.belle').getBoundingClientRect();
    const dessous = ligne.querySelector('small');
    const r = ligne.querySelector('.affiches__match').getBoundingClientRect();
    return {
      dit: [dire(ligne.querySelector('time')), dire(ligne.querySelector('.belle__noms')), lien?.getAttribute('href') ?? 'pas de page', dire(dessous)],
      touche: Math.min(r.width, r.height),
      // L’affiche est un peu penchée : ses coins dépassent de son lien de quelques pixels.
      couvre: r.left <= affiche.left + 4 && r.right >= affiche.right - 4 && r.top <= affiche.top + 4 && r.bottom >= affiche.bottom - 4,
      dessous: !dessous || dessous.getBoundingClientRect().top >= affiche.bottom - 1,
    };
  }));
  expect(mur.map((m) => m.dit)).toEqual([
    ['20:45', 'Brest – Nice', '/matchs/brest-nice-2026-10-23/', '1 bar'],
    ['14:00', 'Le Havre – Auxerre', '/matchs/le-havre-auxerre-2026-10-25/', '1 bar'],
    ['20:45', 'PSG – OL', '/matchs/psg-ol-2026-10-25/', '2 bars'],
    ['20:00', 'Lille – Lens', '/matchs/lille-lens-2026-10-26/', ''],
  ]);
  for (const m of mur) {
    expect(m.touche, m.dit[1]).toBeGreaterThanOrEqual(44);
    expect([m.couvre, m.dessous], m.dit[1]).toEqual([true, true]);
  }
  const calendrier = onglet.locator('section[aria-labelledby="titre-jours"]');
  await calendrier.locator('details').evaluateAll((plis) => plis.forEach((pli) => { pli.open = true; }));
  expect(await calendrier.locator('.rang').evaluateAll((rangs) => rangs.map((rang) => {
    const dire = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
    return [dire(rang.querySelector('time')), dire(rang.querySelector('.regarder-matchs__nom')), rang.getAttribute('href') ?? 'pas de page', dire(rang.querySelector('.regarder-compte')), rang.tagName !== 'A' || rang.getBoundingClientRect().height >= 44];
  }))).toEqual([
    ['20:00', 'OM – Nice', '/matchs/om-nice-2026-10-28/', 'Pas encore de bar', true],
    ['19:00', 'Le Havre – PSG', '/matchs/le-havre-psg-2026-10-30/', '1 bar', true],
    ['–heure à confirmer', 'OL – Angers', '/matchs/ol-angers-2026-10-31/', 'Pas encore de bar', true],
    ['21:00', 'PSG – OM', 'pas de page', 'Pas encore de bar', true],
  ]);
});

test('la date en tête de ligne prend une capitale : la tête d’un match, les soirées d’un bar, les listes', async ({ page: onglet }) => {
  await onglet.goto(`${serveur.adresse}${MATCH}`);
  await expect(onglet.locator('.scene__quand')).toHaveText('Coup d’envoi dimanche 25 octobre à 20:45');
  await expect(onglet.locator('#titre-match .visuellement-cache')).toHaveText('Dimanche 25 octobre');
  // Les prochains matchs des deux clubs : ceux qui ont leur page, sous leur affiche ; les autres, en lignes du programme.
  expect((await onglet.locator('.mur__quand time').allTextContents())).toEqual(['Vendredi 30 octobre à 19:00', 'Samedi 31 octobre, heure à confirmer']);
  await expect(onglet.locator('.prochains .rang__quand .visuellement-cache')).toHaveText('Vendredi 20 novembre ·');
  await onglet.goto(`${serveur.adresse}${ZINC}`);
  await expect(onglet.locator('.scene__quand time')).toHaveText('Samedi 24 octobre · 21:00');
  const soirees = await onglet.locator('#titre-soirees ~ .regarder-cartes .soiree').evaluateAll((liste) => liste.map((s) => ['.soiree__quand', '.regarder-carte__lieu'].map((q) => s.querySelector(q).textContent.replace(/\s+/g, ' ').trim())));
  expect(soirees).toEqual([
    ['Samedi 24 octobre 21:00', 'Ligue des champions'],
    ['Dimanche 25 octobre 20:45', 'Ligue 1'],
  ]);
});

// Les cibles qui restaient sous 44 px : « 1 bar à Lyon » (le décompte des bars, sur la page d’un match), le nom d’une ville
// au-dessus de ses bars, les clubs de « Suis ton club dans ton agenda », les bars d’une soirée. Sur la semaine et sur « Ce soir », le
// décompte est dans la ligne du match, qui est tout entière un lien ou un titre : il n’y est pas un lien à lui.
test('« 1 bar à Lyon », la ville au-dessus des bars et les clubs de l’agenda se touchent sur 44 × 44 px', async ({ page: onglet }) => {
  await onglet.setViewportSize({ width: 360, height: 800 });
  for (const [chemin, selecteurs] of [
    [MATCH, ['.regarder-compte a', '.regarder-ville a', '.regarder-agenda__clubs a']],
    ['/matchs/', ['a.rang:has(.rang__bars)', '.pile[href]']],
    ['/ce-soir/', ['.regarder-soir__match a', '.regarder-carte__nom a', '.villes a']],
    ['/regarder-le-match/paris/', ['.rang--soir .rang__bars a', '.regarder-carte__nom a']],
  ]) {
    await onglet.goto(`${serveur.adresse}${chemin}`);
    for (const bars of await onglet.locator('.regarder-compte a, .rang__bars a').evaluateAll((liens) => liens.map((a) => a.getAttribute('href')))) expect(bars, chemin).toMatch(/^\/(?:regarder-le-match|bar)\//);
    for (const selecteur of selecteurs) {
      const tailles = await onglet.locator(selecteur).evaluateAll((liens) => liens.map((a) => {
        const r = a.getBoundingClientRect();
        return `${a.textContent.trim()} ${Math.round(r.width)}×${Math.round(r.height)}`;
      }));
      expect(tailles.length, `${chemin} ${selecteur}`).toBeGreaterThan(0);
      expect(tailles.filter((t) => { const [l, h] = t.split(' ').at(-1).split('×').map(Number); return l < 44 || h < 44; }), `${chemin} ${selecteur}`).toEqual([]);
    }
  }
});

// La page d’un bar : un seul bloc « Tu tiens ce bar ? », qui donne l’affiche à imprimer et le badge.
test('la page d’un bar : un seul bloc « Tu tiens ce bar ? », avec l’affiche et le badge', async ({ page: onglet }) => {
  await onglet.setViewportSize({ width: 360, height: 800 });
  await onglet.goto(`${serveur.adresse}${ZINC}`);
  const texte = await onglet.locator('main').innerText();
  expect(texte.match(/Tu tiens ce bar/g)).toHaveLength(1);
  const bloc = onglet.locator('section.regarder-patron');
  await expect(bloc).toHaveCount(1);
  await expect(bloc.getByRole('heading', { level: 2 })).toHaveText('Tu tiens ce bar ?');
  await expect(bloc.locator(`a[href="${ZINC}affiche/"]`)).toHaveText('Ton affiche à imprimer');
  await expect(bloc.locator('details.regarder-badge summary')).toHaveText('Ton badge, pour ton site');
  // Le lien de l’affiche se touche sur 44 px, le badge se déplie au clavier.
  expect(Math.round((await bloc.locator(`a[href="${ZINC}affiche/"]`).boundingBox()).height)).toBeGreaterThanOrEqual(44);
  await bloc.locator('summary').focus();
  await onglet.keyboard.press('Enter');
  await expect(bloc.locator('.regarder-badge__code')).toBeVisible();
});

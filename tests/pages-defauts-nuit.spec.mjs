// Les défauts qu’une critique à froid a trouvés sur les pages générées et « Pour les bars » (21 décembre 2026), vus par
// des mesures de boîtes dans le vrai navigateur : la semaine en un coup d’œil (noms de jours qui se touchent, défilement de
// côté, cibles de 30 px ; en piles de sous-bocks depuis le 22 décembre), le sous-bock posé sur l’heure, la page d’un
// arrondissement (une moitié vide), « La semaine » (deux boutons pleins ambre), « Pour les bars » à 200 % (une étiquette
// coupée, deux textes l’un sur l’autre).
import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { lireCouleur, rapport } from './outils/contraste.mjs';
import { racine } from './outils/environnement.mjs';
import { contenuDuScenario, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';

const AMBRE = 'rgb(255, 177, 61)';
const croise = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

const ouvrir = async (onglet, chemin, largeur, hauteur, texte) => {
  await onglet.setViewportSize({ width: largeur, height: hauteur });
  await onglet.goto(chemin);
  // Les feuilles de style de « Pour les bars » arrivent sans bloquer la peinture : on mesure quand tout est là.
  await onglet.waitForLoadState('networkidle');
  await onglet.evaluate(() => document.fonts.ready);
  await onglet.evaluate((pct) => { document.documentElement.style.fontSize = `${pct}%`; }, texte);
};

// La semaine en piles de sous-bocks (generateur/semaine.mjs) : sur la table de « La semaine », et sur la nappe de « Ce soir ».
test.describe('la semaine en piles de sous-bocks', () => {
  for (const [nom, chemin] of [['« Ce soir »', '/ce-soir/'], ['« La semaine »', '/matchs/']]) for (const largeur of [320, 360, 390, 412]) {
    for (const texte of [100, 200]) {
      test(`${nom}, ${largeur} px, texte à ${texte} % : noms de jours séparés, rien ne défile, piles de 44 px`, async ({ page: onglet }) => {
        await ouvrir(onglet, chemin, largeur, 800, texte);
        const mesure = await onglet.evaluate(() => {
          const rect = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
          const ecran = document.documentElement.clientWidth;
          const jours = [...document.querySelectorAll('.piles > li')];
          const noms = jours.map((j) => {
            // Le nom du jour et, dessous, son nombre de matchs : chaque ligne de texte peinte.
            const nom = j.querySelector('.pile__jour');
            const plage = document.createRange();
            plage.selectNodeContents(nom);
            return { colonne: rect(j), texte: nom.textContent, plein: nom.scrollWidth <= nom.clientWidth + 1, lignes: [...plage.getClientRects()].filter((r) => r.width > 1).map((r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })) };
          });
          return {
            ecran, defile: document.documentElement.scrollWidth - ecran, jours: jours.length,
            liste: rect(document.querySelector('.piles')),
            noms,
            liens: [...document.querySelectorAll('.piles a.pile')].map((a) => ({ ...rect(a), nom: a.querySelector('.visuellement-cache').textContent })),
          };
        });
        expect(mesure.jours).toBe(7);
        expect(mesure.defile, 'défilement de côté').toBeLessThanOrEqual(0);
        expect(mesure.liste.left).toBeGreaterThanOrEqual(0);
        expect(mesure.liste.right).toBeLessThanOrEqual(mesure.ecran + 0.5);
        const lignes = mesure.noms.flatMap((n, i) => n.lignes.map((l) => ({ ...l, i })));
        expect(lignes.length).toBeGreaterThanOrEqual(7);
        for (const n of mesure.noms) {
          expect(n.texte.trim().length, 'un jour a son nom').toBeGreaterThan(3);
          expect(n.plein, `« ${n.texte} » dans sa place, sans mot coupé`).toBe(true);
        }
        for (const l of lignes) {
          expect(l.left, 'un nom de jour dans son écran').toBeGreaterThanOrEqual(0);
          expect(l.right).toBeLessThanOrEqual(mesure.ecran + 0.5);
        }
        // Deux jours ne se touchent pas (les lignes d’un même jour, elles, se suivent).
        for (let a = 0; a < lignes.length; a++) {
          for (let b = a + 1; b < lignes.length; b++) {
            if (lignes[a].i !== lignes[b].i) expect(croise(lignes[a], lignes[b]), `les noms de jours ${lignes[a].i} et ${lignes[b].i} se touchent`).toBe(false);
          }
        }
        // Chaque nom reste sous sa propre pile : la colonne le contient.
        for (const n of mesure.noms) for (const l of n.lignes) expect(l.left).toBeGreaterThanOrEqual(n.colonne.left - 0.5), expect(l.right).toBeLessThanOrEqual(n.colonne.right + 0.5);
        expect(mesure.liens.length).toBeGreaterThan(0);
        for (const lien of mesure.liens) {
          expect(lien.width, lien.nom).toBeGreaterThanOrEqual(43.5);
          expect(lien.height, lien.nom).toBeGreaterThanOrEqual(43.5);
          expect(lien.left, `${lien.nom} reste dans l’écran`).toBeGreaterThanOrEqual(-0.5);
          expect(lien.right).toBeLessThanOrEqual(mesure.ecran + 0.5);
        }
      });
    }
  }

  for (const chemin of ['/ce-soir/', '/matchs/']) test(`${chemin} : le focus au clavier se voit sur une pile`, async ({ page: onglet }) => {
    await ouvrir(onglet, chemin, 390, 800, 100);
    const lien = onglet.locator('.piles a.pile').first();
    await lien.focus();
    await onglet.keyboard.press('Shift+Tab');
    await onglet.keyboard.press('Tab');
    await expect(lien).toBeFocused();
    const contour = await lien.evaluate((a) => { const s = getComputedStyle(a); return { style: s.outlineStyle, largeur: parseFloat(s.outlineWidth), couleur: s.outlineColor }; });
    expect(contour.style).not.toBe('none');
    expect(contour.largeur).toBeGreaterThanOrEqual(2);
    // Sur la table de nuit : à 3:1 au moins (le blanc du texte ou l’ambre), jamais le bleu nuit du papier.
    expect(rapport(lireCouleur(contour.couleur), lireCouleur('rgb(10, 11, 16)')), contour.couleur).toBeGreaterThanOrEqual(3);
  });
});

// Le sous-bock du temps qui reste est posé sur le coin de l’affiche d’un match : il ne cache ni un nom, ni l’heure, ni ce qui suit.
// Un vrai match du dépôt (celui aux noms les plus longs) et « Ce soir » du scénario inventé (celui du dépôt change avec l’heure), au
// téléphone et à l’ordinateur, texte à 100 et 200 %. « Ce soir » n’a plus de sous-bock depuis le 30 décembre 2026 : son match, commencé ici,
// porte un autocollant là où il tient, et son papier le dit toujours.
const LE_PLUS_LONG = readdirSync(path.join(racine, 'matchs')).filter((d) => /-20\d\d-\d\d-\d\d$/.test(d) && readFileSync(path.join(racine, 'matchs', d, 'index.html'), 'utf8').includes('plateau__sb')).sort((a, b) => b.length - a.length || a.localeCompare(b))[0];
test.describe('le sous-bock du temps qui reste, sur le coin de l’affiche', () => {
  let ceSoir;
  test.beforeAll(async () => {
    const site = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
    ceSoir = site.pages.find((p) => p.chemin === '/ce-soir/').contenu;
  });
  test.beforeEach(({ page: onglet }) => onglet.route('**/essai/ce-soir/', (route) => route.fulfill({ contentType: 'text/html', body: ceSoir })));
  for (const chemin of ['/essai/ce-soir/', `/matchs/${LE_PLUS_LONG}/`]) for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) for (const texte of [100, 200]) {
    test(`${chemin} à ${largeur} px, texte à ${texte} % : il ne couvre ni les noms, ni l’heure, ni la suite`, async ({ page: onglet }) => {
      await onglet.emulateMedia({ reducedMotion: 'reduce' });
      await ouvrir(onglet, chemin, largeur, hauteur, texte);
      await onglet.waitForTimeout(300);
      const m = await onglet.evaluate(() => {
        const boite = (r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
        const textes = (n) => { const p = document.createRange(); p.selectNodeContents(n); return [...p.getClientRects()].filter((r) => r.width > 1).map(boite); };
        // La face ronde du carton (carton.css : 83,4 % de la photo, centrée à 50 % et 44 %).
        const rond = (g) => { const r = g.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.44, rayon: r.width * 0.417 }; };
        const scene = document.querySelector('.scene');
        return {
          ronds: [...[...scene.querySelectorAll('.reste .galet')].filter((g) => g.checkVisibility()).map(rond),
            ...[...scene.querySelectorAll('.affiche__pastille')].filter((g) => g.checkVisibility()).map((g) => { const r = g.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, rayon: g.offsetWidth / 2 }; })],
          papier: scene.querySelector('.papier')?.textContent ?? '',
          noms: [...scene.querySelectorAll('.belle__noms .nom > span')].filter((n) => n.checkVisibility()).flatMap((n) => textes(n).map((r) => ({ quoi: n.textContent, ...r }))),
          heures: [...scene.querySelectorAll('.belle .heure g:last-of-type text')].map((n) => ({ quoi: n.textContent, ...boite(n.getBoundingClientRect()) })),
          suite: [...scene.querySelectorAll('.scene__mots > *, .papier > *')].filter((n) => n.checkVisibility()).flatMap((n) => textes(n).map((r) => ({ quoi: n.textContent.trim().slice(0, 30), ...r }))),
        };
      });
      expect(m.noms.length, 'les noms de l’affiche').toBeGreaterThanOrEqual(2);
      expect(m.heures.length, 'l’heure de l’affiche').toBeGreaterThanOrEqual(2);
      expect(m.suite.length).toBeGreaterThanOrEqual(3);
      const deCeSoir = chemin === '/essai/ce-soir/';
      if (deCeSoir) expect(m.papier, 'le papier dit que le match a commencé').toMatch(/^Commencé\. /);
      if (!deCeSoir || texte === 100) expect(m.ronds.length, 'le sous-bock, ou l’autocollant, est là').toBeGreaterThanOrEqual(1);
      const couvre = ({ x, y, rayon }, r) => Math.hypot(x - Math.min(Math.max(x, r.left), r.right), y - Math.min(Math.max(y, r.top), r.bottom)) < rayon - 1;
      expect(m.ronds.flatMap((rond) => [...m.noms, ...m.heures, ...m.suite].filter((r) => couvre(rond, r)).map((r) => r.quoi))).toEqual([]);
    });
  }
});

test('une page d’arrondissement sur ordinateur : aucune des deux moitiés n’est vide', async ({ page: onglet }) => {
  await ouvrir(onglet, '/regarder-le-match/paris/11e/', 1440, 900, 100);
  const m = await onglet.evaluate(() => {
    // Les pages du programme, côte à côte sur la feuille : ce que chaque moitié remplit, du haut de la feuille à son dernier bloc.
    const feuille = document.querySelector('.feuille--double').getBoundingClientRect();
    const pages = [...document.querySelectorAll('.feuille--double > .feuille__page')].filter((p) => p.checkVisibility());
    const cote = (gauche) => pages.filter((p) => { const r = p.getBoundingClientRect(); return ((r.left + r.right) / 2 < (feuille.left + feuille.right) / 2) === gauche; })
      .reduce((total, p) => total + ([...p.children].filter((c) => c.checkVisibility()).pop()?.getBoundingClientRect().bottom ?? 0) - p.getBoundingClientRect().top, 0);
    return { pages: pages.length, gauche: cote(true), droite: cote(false) };
  });
  expect(m.pages).toBeGreaterThanOrEqual(2);
  // Le plus court des deux remplit au moins les deux tiers du plus long (avant : la moitié gauche n’en remplissait que le tiers).
  expect(Math.min(m.gauche, m.droite) / Math.max(m.gauche, m.droite), `gauche ${Math.round(m.gauche)} px, droite ${Math.round(m.droite)} px`).toBeGreaterThan(0.66);
});

test.describe('« La semaine » : un seul bouton plein ambre', () => {
  for (const largeur of [390, 1440]) {
    test(`${largeur} px : un bouton ambre, « Me prévenir » ; l’envoi de la liste d’attente au second style`, async ({ page: onglet }) => {
      await ouvrir(onglet, '/matchs/', largeur, 900, 100);
      const m = await onglet.evaluate((ambre) => {
        const visibles = [...document.querySelectorAll('main a, main button')].filter((n) => n.checkVisibility());
        const lire = (n) => { const s = getComputedStyle(n); const b = n.getBoundingClientRect(); return { fond: s.backgroundColor, texte: s.color, haut: b.height, large: b.width, mots: n.textContent.trim(), vers: n.getAttribute('href') }; };
        return { ambres: visibles.filter((n) => getComputedStyle(n).backgroundColor === ambre).map(lire), envois: [...document.querySelectorAll('main .attente__bouton')].map(lire) };
      }, AMBRE);
      expect(m.ambres.map((b) => [b.mots, b.vers]), 'boutons pleins ambre sur la page').toEqual([['Me prévenir', '#attente']]);
      expect(m.ambres[0].texte).toBe('rgb(10, 11, 16)');
      expect(m.ambres[0].haut).toBeGreaterThanOrEqual(43.5);
      expect(m.envois).toHaveLength(1);
      expect(m.envois[0].fond).toBe('rgb(10, 11, 16)');
      expect(m.envois[0].texte).toBe('rgb(247, 247, 249)');
      expect(m.envois[0].haut).toBeGreaterThanOrEqual(43.5);
    });
  }
});

test.describe('« Pour les bars » à 390 px, texte à 200 %', () => {
  for (const largeur of [320, 360, 390]) test(`${largeur} px : l’étiquette « Écran de démonstration » reste entière, dans l’écran`, async ({ page: onglet }) => {
    await ouvrir(onglet, '/pour-les-bars.html', largeur, 900, 200);
    const m = await onglet.evaluate(() => [...document.querySelectorAll('.outil__demo')].map((n) => {
      const b = n.getBoundingClientRect(); const cadre = n.parentElement.getBoundingClientRect();
      return { texte: n.textContent.trim(), left: b.left, right: b.right, plein: n.scrollWidth <= n.clientWidth + 1, ecran: document.documentElement.clientWidth, cadreMilieu: (cadre.left + cadre.right) / 2, milieu: (b.left + b.right) / 2 };
    }));
    expect(m.length).toBeGreaterThanOrEqual(2);
    for (const e of m) {
      expect(e.texte).toBe('Écran de démonstration');
      expect(e.left, 'l’étiquette sort à gauche').toBeGreaterThanOrEqual(0);
      expect(e.right, 'l’étiquette sort à droite').toBeLessThanOrEqual(e.ecran + 0.5);
      expect(e.plein).toBe(true);
    }
  });

  // « Exemple » dit que la soirée montrée est inventée : il se lit en entier, sous le titre, sans rien couvrir.
  for (const largeur of [320, 390]) test(`${largeur} px : le titre de la soirée et « Exemple » ne se recouvrent pas`, async ({ page: onglet }) => {
    await ouvrir(onglet, '/pour-les-bars.html', largeur, 900, 200);
    const m = await onglet.evaluate(() => {
      const r = (s) => { const n = document.querySelector(s); const b = n.getBoundingClientRect(); return { texte: n.textContent.trim(), plein: n.scrollWidth <= n.clientWidth + 1 || getComputedStyle(n).display === 'inline', left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
      return { titre: r('.veillee__tete h2'), exemple: r('.veillee__exemple'), ecran: document.documentElement.clientWidth };
    });
    expect(m.exemple.texte).toBe('Exemple');
    expect(croise(m.titre, m.exemple), `« Exemple » est sur le titre : ${JSON.stringify(m)}`).toBe(false);
    expect(m.exemple.left).toBeGreaterThanOrEqual(0);
    expect(m.exemple.right).toBeLessThanOrEqual(m.ecran + 0.5);
    expect(m.exemple.plein).toBe(true);
  });
});

// Ce que le troisième jury a prouvé (22 décembre 2026) et qu’aucun contrôle ne regardait. Quatre jurés neufs (un fan, un patron de bar, un
// directeur artistique, un journaliste qui lit aussi en anglais et au texte agrandi) ont comparé le site en ligne et celui-ci sans savoir
// lequel est lequel. Chaque contrôle tombe au rouge sur la version en ligne ce jour-là, à l’une au moins de ses tailles.
// - Sur un écran large (1440 à 2560 px), aucun champ écrasé, aucun texte tombé en colonne : à 1920 px, le champ de l’adresse de l’accueil
//   faisait 12 px, et on ne pouvait pas voir ce qu’on y tapait.
// - Le grand titre s’ouvre au bord du logo.
// - Texte à 200 % : l’étiquette d’une heure, le nombre de matchs d’un jour plié et le dessin d’une heure ne sortent pas et ne se couvrent pas.
// - L’affiche d’un match, imprimée : « Ici. » ou « Here. » à côté de l’heure, jamais dessus ; aucune nuit de la page derrière elle.
// - Un grand titre posé sur la nuit ou sur le bois a la crème de la lampe, partout.
import { test, expect } from '@playwright/test';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';

const dossiersDe = (dossier) => readdirSync(path.join(racine, dossier), { withFileTypes: true }).filter((d) => d.isDirectory() && /-\d{4}-\d\d-\d\d$/.test(d.name)).map((d) => `/${dossier}/${d.name}/`).sort((a, b) => a.slice(-11).localeCompare(b.slice(-11)));
const MATCH = dossiersDe('matchs').at(-1);
const MATCH_EN = dossiersDe('en/matches').at(-1);
const PAGES = [
  '/', '/pour-les-bars.html', '/en/for-bars/', '/ce-soir/', '/matchs/', MATCH, '/matchs/club/psg/', '/matchs/competition/ligue-1/', '/regarder-le-match/', '/regarder-le-match/paris/', '/regarder-le-match/paris/11e/',
  '/regarder-le-match/lyon/', '/agenda/', '/en/', MATCH_EN, '/en/premier-league/', '/presse.html', '/boutique.html', '/a-propos.html', '/comment-on-choisit-les-bars.html', '/trouver-un-bar-qui-diffuse-le-match.html',
  '/testeurs-android.html', '/capitaines.html', '/matchs/affiche/', '/matchs/affiche/pour-le-patron/', '/confidentialite.html', '/cgu.html', '/404.html',
];
const aller = async (page, chemin) => {
  await page.route(/railway\.app|formspree\.io/, (r) => r.abort());
  await page.goto(chemin);
  await page.evaluate(() => document.fonts.ready);
};
const agrandir = (page, pourcent) => page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);

test.use({ reducedMotion: 'reduce' });

test('de 1440 à 2560 px, chaque sorte de page : aucun champ sous 160 px, aucun texte en colonne de quelques lettres, rien ne déborde', async ({ page }) => {
  test.setTimeout(240_000);
  for (const [largeur, hauteur] of [[1440, 900], [1920, 1080], [2560, 1440]]) {
    await page.setViewportSize({ width: largeur, height: hauteur });
    for (const chemin of PAGES) {
      await aller(page, chemin);
      const ecarts = await page.evaluate(() => {
        const vus = [];
        for (const d of document.querySelectorAll('details')) d.open = true;
        if (document.documentElement.scrollWidth > innerWidth) vus.push(`la page déborde de ${document.documentElement.scrollWidth - innerWidth} px`);
        for (const champ of document.querySelectorAll('input:not([type=checkbox], [type=radio], [type=hidden]), textarea, select')) {
          const { width, height } = champ.getBoundingClientRect();
          if (width && height && width < 160 && !champ.closest('[aria-hidden=true]')) vus.push(`le champ ${champ.id || champ.name} : ${Math.round(width)} px`);
        }
        const marcheur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (marcheur.nextNode()) {
          const mots = marcheur.currentNode.data.trim();
          if (mots.length < 8 || marcheur.currentNode.parentElement.closest('script, style, svg, noscript, [aria-hidden=true], .visuellement-cache')) continue;
          const plage = document.createRange();
          plage.selectNodeContents(marcheur.currentNode);
          const lignes = new Set([...plage.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top))).size;
          if (lignes > 2 && mots.length / lignes < 7) vus.push(`« ${mots.slice(0, 40)} » sur ${lignes} lignes`);
        }
        return vus;
      });
      expect(ecarts, `${chemin} à ${largeur} px`).toEqual([]);
    }
  }
});

test('le grand titre s’ouvre au bord du logo, de 1024 à 1920 px', async ({ page }) => {
  for (const largeur of [1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width: largeur, height: 900 });
    for (const chemin of ['/comment-on-choisit-les-bars.html', '/trouver-un-bar-qui-diffuse-le-match.html', '/testeurs-android.html', '/capitaines.html', '/presse.html', '/boutique.html', '/pour-les-bars.html', '/ce-soir/', '/matchs/']) {
      await aller(page, chemin);
      const [titre, logo] = await page.evaluate(() => {
        const plage = document.createRange();
        plage.selectNodeContents(document.querySelector('main h1'));
        return [Math.min(...[...plage.getClientRects()].filter((r) => r.width > 2).map((r) => r.left)), document.querySelector('.entete__logo').getBoundingClientRect().left];
      });
      expect(Math.abs(titre - logo), `${chemin} à ${largeur} px : le titre à ${Math.round(titre)}, le logo à ${Math.round(logo)}`).toBeLessThanOrEqual(6);
    }
  }
});

test.describe('texte à 200 %', () => {
  for (const [largeur, hauteur] of [[390, 844], [320, 640]]) {
    test(`${largeur} px : sur l’accueil, chaque heure du récit et son mot tiennent dans leur feuille, l’un à côté de l’autre ou l’un sous l’autre`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await aller(page, '/');
      // La feuille de style du récit arrive après la page : la mesure attend qu’elle soit posée.
      await expect.poll(() => page.locator('.recit__etape').first().evaluate((e) => getComputedStyle(e).display)).toBe('flex');
      await agrandir(page, 200);
      const etapes = await page.locator('.recit__etape').evaluateAll((l) => l.map((e) => {
        const plage = document.createRange();
        plage.setStartAfter(e.querySelector('time'));
        plage.setEndAfter(e.lastChild);
        const [heure, feuille] = [e.querySelector('time'), e.closest('.recit')].map((x) => x.getBoundingClientRect());
        const mot = [...plage.getClientRects()].filter((r) => r.width > 1);
        return { mot: e.lastChild.textContent.trim(), dehors: Math.max(...mot.map((r) => r.right)) > feuille.right, dessus: mot.some((r) => r.left < heure.right - 1 && r.right > heure.left + 1 && r.top < heure.bottom - 1 && r.bottom > heure.top + 1 && r.top < heure.top + heure.height * 0.6) };
      }));
      expect(etapes.length).toBeGreaterThanOrEqual(5);
      expect(etapes.filter((e) => e.dehors || e.dessus)).toEqual([]);
      // « Écran de démonstration », au-dessus de chaque écran, reste sur sa feuille.
      const dits = await page.locator('main .appli > .exemple').evaluateAll((l) => l.filter((e) => e.checkVisibility()).map((e) => {
        const plage = document.createRange();
        plage.selectNodeContents(e);
        const feuille = e.closest('.recit, .patron').getBoundingClientRect();
        return Math.round(Math.max(...[...plage.getClientRects()].map((r) => r.right)) - feuille.right);
      }));
      expect(dits.length).toBeGreaterThanOrEqual(3);
      expect(dits.filter((d) => d > 0), 'ce qui sort de la feuille, en px').toEqual([]);
    });

    test(`${largeur} px : en anglais, le nombre de matchs d’un jour plié et son « + » restent dans l’écran`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await aller(page, '/en/');
      await agrandir(page, 200);
      const jours = await page.locator('.question:has(summary small) summary').evaluateAll((l) => l.map((s) => ({ jour: s.textContent.trim(), nombre: s.querySelector('small').getBoundingClientRect().right, plis: s.scrollWidth - s.clientWidth, bord: s.getBoundingClientRect().right })));
      // Une semaine sans match à plier : rien à lire (la page de demain en a).
      for (const j of jours) {
        expect(j.nombre, j.jour).toBeLessThanOrEqual(j.bord - 18);
        expect(j.plis, j.jour).toBeLessThanOrEqual(0);
      }
    });

    test(`${largeur} px : sur la page d’un match, aucun dessin ne couvre son heure`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await aller(page, MATCH);
      await agrandir(page, 200);
      // Les lettres, pas leur boîte : « 19:45 » en sortait et passait sous les deux disques. Celle de 20:45 touche le halo de l’éclipse, qui
      // s’éteint sur la nuit : on la lit entière.
      const couverts = await page.locator('.soir > li:not(.soir__envoi)').evaluateAll((l) => l.map((e) => {
        const heure = e.querySelector('.soir__h');
        const plage = document.createRange();
        plage.selectNodeContents(heure);
        const [lettres, ligne, d] = [plage, heure, e.querySelector('.phase')].map((x) => x.getBoundingClientRect());
        return lettres.right > d.left + 1 && lettres.left < d.right - 1 && ligne.bottom > d.top + 1 && ligne.top < d.bottom - 1 ? e.textContent.trim().slice(0, 30) : null;
      }));
      expect(couverts.length).toBeGreaterThanOrEqual(3);
      expect(couverts.filter(Boolean)).toEqual([]);
    });
  }
});

for (const [langue, chemin, mot] of [['en français', MATCH, 'Ici.'], ['en anglais', MATCH_EN, 'Here.']]) {
  test(`l’affiche d’un match imprimée, ${langue} : « ${mot} » à gauche de l’heure, sans la toucher ; aucune nuit de la page derrière elle`, async ({ page }) => {
    await page.setViewportSize({ width: 718, height: 1000 });
    await aller(page, chemin);
    await page.evaluate(() => document.documentElement.classList.add('imprime-l-affiche'));
    await page.emulateMedia({ media: 'print' });
    const lu = await page.evaluate(() => {
      const quand = document.querySelector('.scene__quand');
      const avant = getComputedStyle(quand, '::before');
      const essai = document.createElement('span');
      essai.textContent = avant.content.replace(/^"|"$/g, '');
      Object.assign(essai.style, { position: 'absolute', whiteSpace: 'nowrap', fontFamily: avant.fontFamily, fontSize: avant.fontSize, fontWeight: avant.fontWeight, fontStretch: avant.fontStretch, letterSpacing: avant.letterSpacing });
      quand.append(essai);
      const large = essai.getBoundingClientRect().width;
      essai.remove();
      return { mot: avant.content, large, place: Number.parseFloat(getComputedStyle(quand).paddingLeft), nuits: ['.scene', '.scene__fixe'].flatMap((s) => ['::before', '::after'].map((x) => getComputedStyle(document.querySelector(s), x).content)) };
    });
    expect(lu.mot).toBe(`"${mot}"`);
    expect(lu.large, 'le mot finit avant l’heure').toBeLessThan(lu.place - 8);
    expect(new Set(lu.nuits)).toEqual(new Set(['none']));
  });
}

// (La question de l’accueil, « Ton match passe où ce soir ? », en blanc avec « Ici. » en crème, est son dessin : elle n’est pas un titre h2
// ni un h1 d’une seule couleur. Les pages de textes, Confidentialité et Les règles de l’appli, ont leur propre habit.)
test('un grand titre posé sur la nuit ou sur le bois a la crème de la lampe, sur chaque page', async ({ page }) => {
  test.setTimeout(120_000);
  for (const largeur of [390, 1440]) {
    await page.setViewportSize({ width: largeur, height: 900 });
    for (const chemin of PAGES.filter((c) => !['/confidentialite.html', '/cgu.html'].includes(c))) {
      await aller(page, chemin);
      const blancs = await page.evaluate(() => [...document.querySelectorAll('main :is(h1, h2)')].filter((t) => t.checkVisibility() && !t.closest('.visuellement-cache')).map((t) => ({ mots: t.textContent.trim().slice(0, 40), taille: Number.parseFloat(getComputedStyle(t).fontSize), couleur: getComputedStyle(t).color }))
        .filter(({ taille, couleur }) => { const [r, v, b] = couleur.match(/[\d.]+/g).map(Number); return taille >= 28 && r > 200 && v > 200 && b > 180 && couleur !== 'rgb(235, 225, 205)'; }));
      expect(blancs, `${chemin} à ${largeur} px`).toEqual([]);
    }
  }
});

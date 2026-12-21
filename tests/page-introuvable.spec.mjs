// La page introuvable (404.html), que GitHub Pages sert à toute adresse inconnue, même profonde : elle dit où trouver
// le match (« Ce soir », la semaine, chaque ville et toutes les villes), puis ramène à l’accueil. Chaque lien part de la
// racine, sinon il casserait sous /matchs/un-ancien-match/. Une ville de generateur/contenu/villes.json y a son lien.
// Le lien d’une tablée (/t/‹code›) passe par la même page : là, ces liens se cachent (tests/tablee.spec.mjs le reste).
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { couperLAPI } from './outils/invitation.mjs';

const HTML = readFileSync(path.join(racine, '404.html'), 'utf8');
const VILLES = Object.entries(JSON.parse(readFileSync(path.join(racine, 'generateur', 'contenu', 'villes.json'), 'utf8')))
  .filter(([cle]) => !cle.startsWith('_'))
  .map(([cle, ville]) => ({ nom: ville.nom, chemin: `/regarder-le-match/${cle}/` }));
const ATTENDUS = [
  { nom: 'Les matchs de ce soir', chemin: '/ce-soir/' },
  { nom: 'Les matchs de la semaine', chemin: '/matchs/' },
  ...VILLES,
  { nom: 'Toutes les villes', chemin: '/regarder-le-match/' },
];

// La phrase sous le titre ne promet que ce qui est là (21 décembre 2026) : tant qu’aucun bar n’est publié
// (generateur/bars-publies.json), « Les matchs, eux, sont juste ici. », sans « et les bars ». Le premier bar publié fait
// tomber ce test : la phrase pourra alors le dire.
test('la phrase sous le titre : les matchs, et les bars seulement quand un bar est publié', () => {
  const publies = JSON.parse(readFileSync(path.join(racine, 'generateur', 'bars-publies.json'), 'utf8')).bars;
  const phrase = HTML.match(/<h1 class="titre-section perdu__titre">[^<]*<\/h1>\s*<p>([^<]*)<\/p>/)[1];
  expect(publies).toEqual([]);
  expect(phrase).toBe('Le lien est peut-être incomplet ou ancien. Les matchs, eux, sont juste ici.');
  expect(phrase).not.toMatch(/\bbars?\b/);
});

// Le bouton ambre de la page, « Revenir à l’accueil », est entier dans le premier écran d’un téléphone, texte à 100 %
// (21 décembre 2026 : sous les liens, il était coupé à 844 px).
test('le bouton « Revenir à l’accueil » est entier dans le premier écran, à 390 × 844 et à 360 × 740', async ({ page }) => {
  for (const [largeur, hauteur] of [[390, 844], [360, 740]]) {
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto('/une-adresse-qui-n-existe-pas/');
    const bouton = page.getByRole('link', { name: 'Revenir à l’accueil' });
    await expect(bouton).toBeVisible();
    const boite = await bouton.boundingBox();
    expect(boite.y + boite.height, `${largeur} × ${hauteur}`).toBeLessThanOrEqual(hauteur);
    expect(boite.height).toBeGreaterThanOrEqual(44);
  }
});

test('chaque lien et chaque fichier de la page partent de la racine (ou sont une adresse complète)', () => {
  const adresses = [...HTML.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((m) => m[1]);
  expect(adresses.length).toBeGreaterThan(10);
  expect(adresses.filter((a) => !/^(?:\/(?!\/)|https:\/\/|mailto:|#)/.test(a))).toEqual([]);
});

for (const adresse of ['/une-page-qui-n-existe-pas', '/matchs/un-ancien-match-2025-01-01/', '/bar/un/deux/trois/']) {
  test(`à ${adresse} : « Où regarder le match », « Ce soir », la semaine, chaque ville, puis l’accueil`, async ({ page }) => {
    const reponse = await page.goto(adresse);
    expect(reponse.status()).toBe(404);
    await expect(page.locator('h1:visible')).toHaveText('Cette page n’existe pas.');
    const liens = page.locator('nav.perdu__liens');
    await expect(liens).toBeVisible();
    await expect(liens).toHaveAccessibleName('Où regarder le match');
    const lus = await liens.locator('a').evaluateAll((as) => as.map((a) => ({ nom: a.textContent.trim(), chemin: a.getAttribute('href') })));
    expect(lus).toEqual(ATTENDUS);
    await expect(page.locator('a.perdu__accueil')).toHaveAttribute('href', '/');
    // Rien qui crie, et chaque lien se touche sur 44 px.
    expect(await page.locator('.perdu__introuvable').innerText()).not.toContain('!');
    for (const hauteur of await liens.locator('a').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height))) {
      expect(hauteur).toBeGreaterThanOrEqual(44);
    }
  });
}

test('depuis une adresse profonde, chaque lien mène à une page qui répond', async ({ page, request }) => {
  await page.goto('/matchs/un-ancien-match-2025-01-01/');
  const cibles = await page.locator('nav.perdu__liens a, a.perdu__accueil').evaluateAll((as) => as.map((a) => a.href));
  expect(cibles).toHaveLength(ATTENDUS.length + 1);
  for (const cible of cibles) expect((await request.get(cible)).status(), cible).toBe(200);
  await page.locator('nav.perdu__liens a', { hasText: 'Les matchs de ce soir' }).click();
  await expect(page).toHaveURL(/\/ce-soir\/$/);
});

test('sur le lien d’une tablée, ces liens se cachent : seule l’invitation compte', async ({ page }) => {
  await couperLAPI(page);
  await page.goto('/t/abcdefghjkmn');
  await expect(page.locator('#tablee')).toBeVisible();
  await expect(page.locator('nav.perdu__liens')).toBeHidden();
});

// En couleurs forcées (contraste élevé de Windows), la photo du carton s’efface : le titre prend la couleur du système et ne se
// multiplie plus avec le fond, sinon il disparaît (vu le 21 décembre 2026).
test('en couleurs forcées, le titre se lit : la couleur du système, posée sur le fond sans s’y multiplier', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/une-adresse-qui-n-existe-pas/');
  const lu = await page.locator('h1.perdu__titre').evaluate((h) => { const s = getComputedStyle(h); return { encre: s.color, fusion: s.mixBlendMode, systeme: getComputedStyle(document.querySelector('.scene--perdu .scene__fixe > p')).color }; });
  expect(lu.fusion).toBe('normal');
  expect(lu.encre).toBe(lu.systeme);
  await expect(page.locator('a.perdu__accueil')).toBeVisible();
});

// Le sous-bock vierge rejoint celui de la page suivante (styles.css, le passage d’une page à l’autre) : un seul élément visible
// porte ce nom, sinon le navigateur annule le passage ; aucun avec « réduire les animations ».
test('le sous-bock vierge voyage vers la page suivante : un seul porte ce nom, aucun avec « réduire les animations »', async ({ page }) => {
  await page.goto('/une-adresse-qui-n-existe-pas/');
  const nommes = () => page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => getComputedStyle(e).viewTransitionName !== 'none' && e.checkVisibility()).map((e) => getComputedStyle(e).viewTransitionName).filter((n) => n !== 'root').sort());
  expect(await nommes()).toEqual(['logo', 'sous-bock']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await nommes()).toEqual([]);
});

// À l’ordinateur, la feuille est plus courte que la scène : en défilant, le bas du sous-bock ressortait sous elle, coupé net par le
// pied de page (le premier jury, 21 décembre 2026). La scène s’arrête au bord de la feuille.
for (const [largeur, hauteur] of [[1440, 900], [390, 844]]) {
  test(`en défilant à ${largeur} px, rien de la scène ne ressort sous la feuille`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto('/une-adresse-qui-n-existe-pas/');
    await page.evaluate(() => document.fonts.ready);
    const lu = await page.evaluate(async () => {
      const feuille = document.querySelector('.perdu__introuvable .feuille');
      const ressort = [];
      let lectures = 0;
      for (let y = 0; y <= document.documentElement.scrollHeight - innerHeight; y += 40) {
        window.scrollTo({ top: y, behavior: 'instant' });
        await new Promise((suite) => requestAnimationFrame(() => requestAnimationFrame(suite)));
        const bas = feuille.getBoundingClientRect().bottom;
        for (const x of [0.2, 0.35, 0.5]) for (const plus of [4, 20, 36]) {
          if (bas + plus < 0 || bas + plus >= innerHeight) continue;
          lectures += 1;
          const dessous = document.elementFromPoint(innerWidth * x, bas + plus);
          if (dessous && dessous.closest('.scene')) ressort.push(`${y} px : ${dessous.className}`);
        }
      }
      return { lectures, ressort };
    });
    expect(lu.lectures).toBeGreaterThan(20);
    expect(lu.ressort).toEqual([]);
  });
}

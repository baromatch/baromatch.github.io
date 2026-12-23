// Ce que les pages de confiance affirment, vrai à la lettre : le film de l’accueil dit que ses bars et ses chiffres
// sont inventés (« Les captures … le disent ») ; une offre qui parle d’alcool ne s’affiche jamais sur le site (la page
// dit seulement « Une offre du bar dans l’appli ») et la mention santé l’accompagne dans l’appli ; « ni mise, ni cote,
// ni argent en jeu », comme llms.txt et la page presse ; le nom d’un bar parti reste dans l’adresse de sa page ; et
// aucune phrase datée qui deviendrait fausse le jour où un bar arrive.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';

const lire = (fichier) => readFileSync(path.join(racine, fichier), 'utf8');
const TEXTES = JSON.parse(lire('generateur/contenu/textes.json'));
const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();
const CONFIANCE = '/comment-on-choisit-les-bars.html';
const MENTION_SANTE = 'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.';

test.use({ javaScriptEnabled: false });

// Tant que l’appli n’est pas ouverte, aucun fan ne trouve un bar sur Baromatch : le guide, et la carte « Tu tiens un
// bar ? » des pages générées, disent ce qui est vrai, que Baromatch cherche ses premiers bars.
test('avant l’ouverture, ni le guide ni les pages générées ne disent aux bars que des fans les trouvent', async ({ page }) => {
  expect(JSON.parse(lire('marque.json')).appli.ouverte, 'l’appli est ouverte : relire ce que le guide et la carte des bars promettent').toBe(false);
  await page.goto('/trouver-un-bar-qui-diffuse-le-match.html');
  const bars = normaliser(await page.locator('#bars + p').textContent());
  expect(bars).toContain('Baromatch cherche ses premiers bars à Paris.');
  expect(bars).not.toMatch(/te trouvent|Annonce tes matchs/);
  expect(TEXTES.match.tuTiensUnBarSuite).toBe('Baromatch cherche ses premiers bars à Paris.');
});

// De même sur la page presse, que les journalistes citent : « Avec qui » (« Pour les bars » jusqu’au 21 décembre 2026) dit ce
// qui est vrai avant l’ouverture, avec les mots de la page des bars, et y mène toujours.
test('avant l’ouverture, la page presse ne dit pas que des fans trouvent les bars', async ({ page }) => {
  expect(JSON.parse(lire('marque.json')).appli.ouverte, 'l’appli est ouverte : relire ce que la page presse dit des bars').toBe(false);
  await page.goto('/presse.html');
  const bars = page.locator('.presse__faits > div').filter({ has: page.locator('dt', { hasText: /^Avec qui$/ }) }).locator('dd');
  const texte = normaliser(await bars.textContent());
  expect(texte).toMatch(/^Baromatch cherche ses premiers bars à Paris\. Chaque bar choisit ses matchs et combien de places il ouvre\. /);
  expect(texte).not.toMatch(/trouvent|annoncent|gardées avant l’arrivée/);
  await expect(bars.locator('a')).toHaveAttribute('href', '/pour-les-bars.html');
});

test('le récit, les écrans de l’appli, le film et le geste de l’accueil disent qu’ils sont des exemples : une vraie affiche, un bar inventé', async ({ page }) => {
  await page.goto('/');
  // Une étiquette pour la scène inventée (le plan et ses heures), sur la page, une seule fois.
  expect(normaliser(await page.locator('.soiree__exemple').textContent())).toBe('Exemple · bar inventé');
  expect(await page.locator('.soiree__exemple').count()).toBe(1);
  // 19:30, la ville qui s’allume est dans la même scène, sous cette étiquette ; sa phrase dit ce que l’appli fait, sans nombre.
  expect(normaliser(await page.locator('#t-ville ~ .recit__texte').textContent())).toBe('L’appli te montre les bars qui annoncent ton match, près de toi.');
  // Chaque écran de l’appli, dans son cadre : « Écran de démonstration » sur le bord du cadre.
  const cadres = await page.locator('.appli > .exemple').allTextContents();
  expect(cadres.length).toBeGreaterThanOrEqual(3);
  for (const c of cadres) expect(normaliser(c)).toBe('Écran de démonstration');
  // Le geste : rien n’est réservé, dit sous le bouton.
  expect(normaliser(await page.locator('[data-place] .recit__note').textContent())).toBe('Rien n’est réservé.');
  // Le film de l’accueil, l’album : « Exemple », ses clubs inventés, et le mot « inventés ». (Le sous-bock du soir est sur la page Presse
  // depuis le 22 décembre 2026 : « Exemple · match inventé », tests/presse.spec.mjs.)
  await expect(page.locator('[data-film]')).toHaveCount(1);
  expect((await page.locator('[data-film] figcaption span').allTextContents()).map(normaliser)).toEqual([
    'Exemple · un album : le dernier sous-bock, Orvèle – Alvène, 8 déc. Matchs inventés.',
  ]);
  // (Sans script, comme tout ce fichier : le message du geste tenu, « La vraie se garde dans l’appli. », est vérifié avec le
  // script dans tests/accueil-nuit.spec.mjs.)
  // La page de confiance le promet pour chaque capture de l’appli.
  await page.goto(CONFIANCE);
  expect(normaliser(await page.locator('#accord + ul').textContent())).toContain('ont de vrais matchs, avec des bars, des pseudos et des chiffres inventés, et le disent');
});

// Depuis le 23 décembre 2026, les photos de l’appli et de la Console montrent une vraie affiche, dans un bar inventé.
test('les photos de l’appli et de la Console : une vraie affiche, jamais un club inventé', () => {
  const pages = ['index.html', 'a-propos.html', 'presse.html', 'pour-les-bars.html', 'en/for-bars/index.html'];
  let photos = 0;
  for (const nom of pages) {
    const html = readFileSync(path.join(racine, nom), 'utf8');
    for (const [img] of html.matchAll(/<img[^>]+src="\/img\/(?:appli|bars)\/[^>]+>/g)) {
      photos += 1;
      expect(img, nom).toMatch(/ alt="[^"]{40,}"/);
      expect(img, nom).not.toMatch(/Alvène|Orvèle|Coupe des Faubourgs|invented club|clubs inventés/);
    }
  }
  expect(photos).toBeGreaterThanOrEqual(20);
});

test('une offre qui parle d’alcool : jamais affichée sur le site, la mention santé dans l’appli', async ({ page }) => {
  await page.goto(CONFIANCE);
  const boire = normaliser(await page.locator('#refus + ul > li', { hasText: 'Ce qui pousse à boire.' }).textContent());
  expect(boire).toContain(`Sur ce site, une offre de bar qui parle d’alcool ne s’affiche jamais : la page dit seulement « ${TEXTES.offre.dansLAppli} ».`);
  // La règle, dite en entier (tests/mention-sous-l-offre.spec.mjs) : par défaut, et toujours si le texte nomme un alcool.
  expect(boire).toContain(`Dans l’appli, sous une offre, la mention « ${MENTION_SANTE} » s’affiche dès que l’offre peut contenir de l’alcool`);
  expect(boire).not.toContain('on écrit');
});

test('les paris : « ni mise, ni cote, ni argent en jeu », sur chaque page qui en parle, jamais « pronostic »', async ({ page }) => {
  for (const chemin of ['/a-propos.html', CONFIANCE, '/presse.html']) {
    await page.goto(chemin);
    const texte = normaliser(await page.locator('main').textContent());
    expect(texte, chemin).toMatch(/ni mise, ni cote, ni argent en jeu/i);
    expect(texte, chemin).not.toMatch(/pronostic/i);
  }
  expect(lire('llms.txt')).toContain('ni mise, ni cote, ni argent en jeu');
});

test('un bar parti : la page dit que son nom reste dans l’adresse, 30 jours', async ({ page }) => {
  await page.goto(CONFIANCE);
  const accord = normaliser(await page.locator('#accord + ul').textContent());
  expect(accord).toContain(`Sa page dit alors « ${TEXTES.bar.parti} » pendant 30 jours, puis disparaît.`);
  expect(accord).toContain('Son nom n’y est plus écrit, sauf dans l’adresse de la page.');
  expect(accord).not.toContain('sans son nom');
});

test('aucune phrase datée qui deviendrait fausse le jour où un bar arrive', async ({ page }) => {
  await page.goto(CONFIANCE);
  const texte = normaliser(await page.locator('main').textContent());
  expect(texte).not.toMatch(/aucun bar n’est encore publié/);
  expect(texte).not.toMatch(/\bAu \d{1,2}(?:er)? [a-zéû]+ \d{4}\b/);
});

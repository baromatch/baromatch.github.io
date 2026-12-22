// Les chemins qui mènent à « Pour les bars » depuis le reste du site : le moment « bars » de l’accueil (en « tu »,
// avec son lien vers le formulaire de la page) et le lien des règles de l’appli, au texte qui dit où l’on
// va (un lien interne descriptif aide aussi le référencement de la page).
import { test, expect } from '@playwright/test';
import { MARQUE } from './outils/marque.mjs';

const normaliser = (texte) => texte.replace(/\s+/g, ' ').trim();

// Sur l’accueil de nuit (depuis le 17 décembre 2026), le moment des bars est dans le récit, au temps « La ville répond » :
// « Tu tiens un bar ? », sous la carte du fan.
// 21 décembre 2026, le récit de la soirée (B2) : le récit raconte la soirée d’un fan, heure par heure. À 19:30, « La ville
// s’allume. », il invite le patron vers sa page (« Tu tiens un bar ? Allume le tien. ») ; le moment des bars (#bars) suit le récit
// et l’album, avec le même texte, au futur tant que l’appli n’est pas ouverte, et le même lien vers le formulaire.
test.describe('le moment « bars » de l’accueil, au temps « La ville répond »', () => {
  test('il garde son ancre #bars et parle « tu », sans « vous »', async ({ page }) => {
    await page.goto('/?fixe#bars');
    const moment = page.locator('#bars');
    await expect(moment).toHaveCount(1);
    await expect(moment.locator('h2, h3')).toHaveText('Tu tiens un bar ?');
    // Le texte tel qu’il est écrit (le tampon « Gratuit pendant le lancement. » s’affiche en capitales).
    const texte = normaliser(await moment.textContent());
    expect(texte).not.toMatch(/\b(vous|vos|votre)\b|(?<!-)\bnous\b/i);
    // La phrase vraie, tant que l’appli n’est pas ouverte : aucun fan ne voit encore les soirées d’un bar sur Baromatch.
    expect(MARQUE.appli.ouverte, 'l’appli est ouverte : relire la phrase du moment des bars').toBe(false);
    expect(texte).toContain('Baromatch cherche ses premiers bars à Paris');
    expect(texte).toContain('te trouveront dans l’appli');
    // La condition du lancement, telle que la page la dit : rien de plus.
    expect(texte).toContain('Gratuit pendant le lancement.');
    expect(texte).not.toMatch(/aux fans qui cherchent|qui a réservé|les fans te trouvent|te trouvent\b|tu sais qui|Avant tout tarif/i);
  });

  test('« Proposer mon bar » mène droit au formulaire de la page Pour les bars, comme chaque « Proposer mon bar » du site', async ({ page }) => {
    await page.goto('/');
    const liens = page.locator('#bars a');
    // Le premier lien du moment, le seul « Proposer mon bar » ; l’autre dit où il mène, sur la même page.
    await expect(liens).toHaveCount(2);
    const lien = liens.first();
    await expect(lien).toHaveAttribute('href', '/pour-les-bars.html#proposer');
    await expect(lien).toHaveText('Proposer mon bar');
    await expect(page.locator('#bars a', { hasText: 'Proposer mon bar' })).toHaveCount(1);
    // « Voir la porte et la Console » : à elles, pas en haut de la page, trois écrans plus haut (le jury, 22 décembre 2026).
    await expect(liens.nth(1)).toHaveAttribute('href', '/pour-les-bars.html#outils');
    await expect(liens.nth(1)).toHaveText('Voir la porte et la Console');
  });

  test('il est dans le récit, après ton match et avant ta place et le coup d’envoi', async ({ page }) => {
    await page.goto('/');
    const ordre = await page.$$eval('[data-soiree] .chapitre h2', (titres) => titres.map((t) => t.textContent.replace(/\s+/g, ' ').trim()));
    expect(ordre).toEqual(['Tu choisis ton match.', 'La ville s’allume.', 'Tu gardes ta place.', 'Tu arrives, tu scannes.', '21:00. Tu y es.']);
    // Le temps « La ville » (19:30) appelle le patron, droit vers sa page ; aucun autre temps du récit ne le fait.
    const versLesBars = await page.$$eval('[data-soiree] a[href="/pour-les-bars.html"], [data-soiree] a[href="#bars"]', (a) => a.map((l) => [l.closest('.chapitre').querySelector('h2').textContent.trim(), l.getAttribute('href')]));
    expect(versLesBars).toEqual([['La ville s’allume.', '/pour-les-bars.html']]);
    // Le moment lui-même suit le récit, et vient avant la porte de la presse.
    const rang = await page.evaluate(() => {
      const avant = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      const bars = document.querySelector('#bars');
      return { apresLeRecit: avant(document.querySelector('[data-soiree]'), bars), avantLaPresse: avant(bars, document.querySelector('.portes')) };
    });
    expect(rang).toEqual({ apresLeRecit: true, avantLaPresse: true });
  });

  test('aucune phrase du moment ne promet ce que Baromatch ne tient pas', async ({ page }) => {
    await page.goto('/');
    const texte = normaliser(await page.locator('#bars .patron__texte').innerText());
    // Pas de chiffre, de prix, de partenaire cité ni de promesse de résultat : rien n’est encore mesuré. Seule la
    // condition du lancement, celle de la page des bars, dit « gratuit ».
    expect(texte).not.toMatch(/\d/);
    expect(texte.replace('Gratuit pendant le lancement.', '')).not.toMatch(/€|gratuit|garanti|toujours|n°\s?1|plein/i);
    expect(texte).not.toContain('!');
  });

  for (const largeur of [320, 360, 1280]) {
    test(`à ${largeur} px : le titre, le texte et le lien tiennent dans le moment, le lien se touche du doigt`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto('/?fixe');
      await page.locator('#bars').scrollIntoViewIfNeeded();
      const r = await page.evaluate(() => {
        const moment = document.querySelector('#bars');
        const cadre = moment.getBoundingClientRect();
        const lien = moment.querySelector('a');
        const c = lien.getBoundingClientRect();
        return {
          lienDansLeMoment: c.left >= cadre.left && c.right <= cadre.right && c.bottom <= cadre.bottom,
          lienLigneUnique: lien.scrollHeight <= lien.clientHeight && lien.scrollWidth <= lien.clientWidth,
          defileDeCote: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          hauteur: c.height,
        };
      });
      expect(r.lienDansLeMoment).toBe(true);
      expect(r.lienLigneUnique).toBe(true);
      expect(r.defileDeCote).toBe(false);
      expect(r.hauteur).toBeGreaterThanOrEqual(44);
    });
  }
});

test.describe('les règles de l’appli', () => {
  test('un seul lien descriptif vers « Pour les bars », dans la partie sur le rôle des bars', async ({ page }) => {
    await page.goto('/cgu.html');
    const liens = await page.$$eval('main a[href="/pour-les-bars.html"]', (a) => a.map((l) => ({
      texte: l.textContent.replace(/\s+/g, ' ').trim(),
      // La partie du lien : le dernier h2 qui le précède dans la page.
      partie: [...document.querySelectorAll('main h2')]
        .filter((h) => h.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING)
        .map((h) => h.id).pop(),
    })));
    expect(liens).toHaveLength(1);
    expect(liens[0].partie).toBe('roles');
    // Un texte qui dit où l’on va, jamais « ici » ni « cliquer ».
    expect(liens[0].texte.length).toBeGreaterThanOrEqual(15);
    expect(liens[0].texte).not.toMatch(/\b(ici|cliquer|clique|ce lien)\b/i);
    expect(liens[0].texte.toLowerCase()).toContain('bars');
  });
});

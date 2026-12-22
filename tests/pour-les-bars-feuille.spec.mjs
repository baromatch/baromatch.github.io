// « Pour les bars », « Carton, sous la lampe » (22 décembre 2026, après « La feuille de match » du 15) : un premier écran qui tient
// la devanture, la promesse, le bouton et la confiance ; la salle du bar, le toit ôté (une valeur d’exemple sur des volets, trois
// heures, 80 places) ; le bandeau qui garde l’action quand la salle et le bouton sont partis ; les conditions en grandes phrases
// réglées ; l’affiche dépliée. Le formulaire, ses états et la salle qui se joue ont leurs propres fichiers
// (pour-les-bars-formulaire, pour-les-bars.spec).
import { test, expect } from '@playwright/test';
import { laPoliceEstLa } from './outils/attente.mjs';
import { lirePng } from './outils/pixels-peints.mjs';

const PAGE = '/pour-les-bars.html';
// Des mots qui poussent à boire : aucun, ni dans le tableau, ni sur l’affiche.
const ALCOOL = /\b(alcool\w*|bières?|pintes?|demis?|vins?|cocktails?|apéros?|spiritueux|whisky|vodka|rhum|champagne|verres?|bouteilles?|tireuses?)\b/i;

const ouvrir = async (page, largeur, hauteur) => {
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.goto(PAGE);
  await page.waitForFunction(laPoliceEstLa);
};
const boite = (page, selecteur) => page.locator(selecteur).first().evaluate((e) => {
  const r = e.getBoundingClientRect();
  return { haut: Math.round(r.top + scrollY), bas: Math.round(r.bottom + scrollY), droite: Math.round(r.right), gauche: Math.round(r.left), hauteur: Math.round(r.height) };
});

test.describe('le premier écran : la devanture, la promesse, le bouton, la confiance', () => {
  // Les hauteurs que Safari et Chrome montrent vraiment (leurs barres ôtées), puis l’écran entier. La devanture cède la place :
  // le bouton et l’affiche gratuite sont toujours entiers ; dès 640 px de haut, le prix se lit jusqu’au bout de sa phrase
  // (22 décembre 2026 : « Gratuit pendant le lancement » s’arrêtait avant la suite ; les deux autres faits viennent juste après).
  for (const [largeur, hauteur] of [[320, 568], [360, 640], [375, 553], [375, 667], [390, 664], [390, 844], [412, 839]]) {
    test(`à ${largeur} × ${hauteur} : la devanture et « Proposer mon bar » sont entiers, et la confiance se lit sous lui`, async ({ page }) => {
      await ouvrir(page, largeur, hauteur);
      const bouton = await boite(page, '.ouverture-bars .actions .capsule');
      await expect(page.locator('.ouverture-bars .actions .capsule')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('.ouverture-bars .devanture')).toBeInViewport({ ratio: 0.99 });
      expect(await page.locator('.ouverture-bars .devanture').evaluate((d) => d.getBoundingClientRect().height), 'la devanture garde sa présence').toBeGreaterThanOrEqual(150);
      const confiance = page.locator('.ouverture-bars__confiance li');
      await expect(confiance).toHaveText([
        'Gratuit pendant le lancement, sans engagement. Si ça devient payant, on te propose un tarif : tu acceptes, ou tu arrêtes.',
        'Réponse sous 48 h, par une personne.',
        'Rien sans ton accord écrit.',
      ]);
      // Sous le bouton, dans l’ordre : le bouton d’abord.
      const affiche = page.locator('.ouverture-bars__affiche');
      expect((await boite(page, '.ouverture-bars__affiche')).haut).toBeGreaterThanOrEqual(bouton.bas);
      expect((await boite(page, '.ouverture-bars__confiance')).haut).toBeGreaterThan((await boite(page, '.ouverture-bars__affiche')).bas);
      await expect(affiche).toHaveAttribute('href', '/matchs/affiche/');
      await expect(affiche).toBeInViewport({ ratio: 1 });
      expect((await boite(page, '.ouverture-bars__affiche')).hauteur, 'on la touche du pouce').toBeGreaterThanOrEqual(44);
      // Sa vignette est la vraie affiche, en petit ; elle ne pousse pas le bouton, et l’image se tait (le lien dit tout).
      expect(await affiche.locator('img').evaluate(async (i) => { await i.decode(); return [i.naturalWidth, i.width, i.alt]; })).toEqual([90, 30, '']);
      if (hauteur >= 640) await expect(confiance.first()).toBeInViewport({ ratio: 1 });
    });
  }

  for (const [largeur, hauteur] of [[1280, 800], [1366, 768], [1440, 900], [1920, 1080]]) {
    test(`à ${largeur} × ${hauteur} : le titre à 72 px au moins sur deux lignes ; la devanture entière, le bouton et les trois faits dans l’écran`, async ({ page }) => {
      await ouvrir(page, largeur, hauteur);
      const titre = await page.locator('h1').evaluate((h1) => ({ taille: parseFloat(getComputedStyle(h1).fontSize), lignes: [...h1.querySelectorAll('span')].map((s) => Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight))) }));
      expect(titre.taille).toBeGreaterThanOrEqual(72);
      expect(titre.lignes).toEqual([1, 1]);
      await expect(page.locator('.ouverture-bars .actions .capsule')).toBeInViewport({ ratio: 1 });
      for (const li of await page.locator('.ouverture-bars__confiance li').all()) await expect(li).toBeInViewport({ ratio: 1 });
      // La devanture prend la moitié droite, au moins 600 px, et ne passe jamais sous le texte de la promesse.
      const devanture = await boite(page, '.ouverture-bars .devanture');
      expect(devanture.droite - devanture.gauche).toBeGreaterThanOrEqual(600);
      expect(devanture.gauche).toBeGreaterThanOrEqual((await boite(page, '.ouverture-bars__texte')).gauche + 480);
      expect(devanture.bas, 'l’enseigne et la salle sont dans l’écran').toBeLessThanOrEqual(hauteur + 60);
      // Entière, son toit compris (22 décembre 2026) : coupée de quelques pixels par le bord de la fenêtre, elle avait l’air d’une erreur.
      // Lu sur l’écran peint : les 40 derniers pixels à droite sont de la nuit, du menu au bas de la photo ; puis vient la devanture.
      const depuis = 90;
      const bande = lirePng(await page.screenshot({ clip: { x: largeur - 120, y: depuis, width: 120, height: Math.min(devanture.bas, hauteur) - depuis } }));
      const clairs = Array.from({ length: bande.largeur }, () => 0);
      for (let i = 0; i < bande.pixels.length; i += 4) if (Math.max(bande.pixels[i], bande.pixels[i + 1], bande.pixels[i + 2]) > 60) clairs[(i / 4) % bande.largeur] += 1;
      expect(clairs.slice(-40).reduce((a, b) => a + b, 0), 'de la nuit à droite de la devanture').toBe(0);
      expect(clairs.slice(0, 80).reduce((a, b) => a + b, 0), 'la devanture va jusque-là, en grand').toBeGreaterThan(200);
      // Entre les derniers mots du premier écran et le titre de la salle, un souffle de nuit, pas 300 px de noir (22 décembre 2026 ; la
      // salle s’est encore rapprochée de la devanture, de 120 à 92 px) ; dans les deux langues.
      const nuit = async () => (await boite(page, '.veillee h2')).haut - (await boite(page, '.ouverture-bars__promesse')).bas;
      expect(await nuit()).toBeGreaterThanOrEqual(80);
      expect(await nuit()).toBeLessThanOrEqual(130);
      // Une seule soirée d’exemple : une salle, une heure de démonstration.
      await expect(page.locator('.salle')).toHaveCount(1);
      await expect(page.locator('.salle-soir__heure')).toHaveCount(1);
      await page.goto('/en/for-bars/');
      await page.waitForFunction(laPoliceEstLa);
      expect(await nuit()).toBeGreaterThanOrEqual(80);
      expect(await nuit()).toBeLessThanOrEqual(130);
    });
  }
});

test.describe('la salle du bar, un soir de match', () => {
  test('un exemple dit comme tel : une valeur sur les volets, trois heures, la salle et ses 80 places, rien à boire', async ({ page }) => {
    await ouvrir(page, 1440, 900);
    const salle = page.locator('#veillee');
    await expect(salle).toHaveAttribute('data-tableau', '');
    await expect(salle.locator('.veillee__lieu')).toHaveText('Exemple un bar inventé, pas un résultat promis');
    // Les volets portent le chiffre et se taisent pour les lecteurs d’écran : la phrase est dite à côté.
    expect(await salle.locator('.compte b').allTextContents()).toEqual(['4', '1']);
    await expect(salle.locator('.compte')).toHaveAttribute('aria-hidden', 'true');
    // La salle s’ouvre sur des chiffres pleins et nommés, jamais « 0/80 · 0 · 0 » : les volets et la phrase disent la même chose.
    await expect(salle.locator('.veillee__dit')).toHaveText('41 dans le bar à 21:00. 23 arrivés avec Baromatch, 18 sans réservation, 7 encore attendus.');
    // Les trois heures de la soirée, dans l’ordre, écrites en toutes lettres (aucun volet à moitié tombé, aucun « – »).
    expect(await salle.locator('.heure').evaluateAll((l) => l.map((e) => e.innerText.replace(/\s+/g, ' ').trim()))).toEqual([
      '17:00 Tu ouvres 35 places sur Baromatch. Les 45 autres restent à toi.',
      '19:00 La porte valide les arrivées d’un scan. Ceux qui entrent sans l’appli se comptent d’un toucher.',
      '21:00 Coup d’envoi. Tu sais qui est là, et qui est encore attendu.',
    ]);
    // La salle est une image muette (la phrase, les heures et la légende disent la même chose) ; la légende dit ce que les ronds
    // veulent dire.
    await expect(salle.locator('.salle')).toHaveAttribute('aria-hidden', 'true');
    expect(await salle.locator('.salle__tables i').count()).toBe(80);
    await expect(salle.locator('.salle-soir__legende li')).toHaveText(['place en ligne', 'place gardée', 'arrivé, validé', 'sans réservation', 'reste de ta salle']);
    expect(await salle.innerText()).not.toMatch(ALCOOL);
  });

  test('sans script ou en mouvement réduit, la salle et ses heures sont posées, les places à leur place', async ({ browser, baseURL }) => {
    for (const options of [{ javaScriptEnabled: false }, { reducedMotion: 'reduce' }]) {
      const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, ...options });
      const page = await contexte.newPage();
      await page.goto(PAGE);
      await expect(page.locator('.heure b')).toHaveText(['17:00', '19:00', '21:00']);
      await expect.poll(() => page.locator('.salle i').first().evaluate((i) => getComputedStyle(i).position), { message: JSON.stringify(options) }).toBe('absolute');
      await contexte.close();
    }
  });
});

test.describe('le bandeau de la page', () => {
  // 21 décembre 2026 (C3, C8) : une seule bande fixe à la fois au téléphone (le bandeau prend la place du bandeau du bas),
  // d’au moins 44 px. 22 décembre 2026 : son bouton reprend l’ambre de « Proposer mon bar » une fois celui du premier écran parti
  // (il était de papier, comme une option choisie) ; un seul bouton plein ambre à la fois.
  test('quand la salle et le bouton sont partis, il remplace le bandeau du bas et garde « Proposer mon bar » sur une ligne ; il s’efface devant le formulaire ; jamais deux boutons pleins ambre', async ({ page }) => {
    await ouvrir(page, 390, 844);
    const bandeau = page.locator('.bandeau');
    await expect(bandeau).not.toHaveClass(/est-la/);
    await page.locator('.conditions').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 400));
    await expect(bandeau).toHaveClass(/est-la/);
    const action = bandeau.locator('.bandeau__action');
    await expect(action).toHaveText('Proposer mon bar');
    await expect(action).toHaveAttribute('href', '#proposer');
    // Deux lignes au plus, dans la hauteur du bouton : les mots du premier écran et des conditions, en entier (« Gratuit au
    // lancement » les raccourcissait, 22 décembre 2026).
    const lignes = await bandeau.locator('.bandeau__texte').evaluate((e) => Math.round(e.getBoundingClientRect().height));
    expect(lignes, 'le texte du bandeau tient dans la hauteur du bouton').toBeLessThanOrEqual(36);
    expect((await boite(page, '.bandeau__action')).droite, 'son bord droit à 16 px du bord').toBeLessThanOrEqual(374);
    expect((await bandeau.locator('.bandeau__texte').innerText()).replace(/\s+/g, ' ')).toBe('Gratuit pendant le lancement');
    // Le texte ne passe jamais sous le bouton : il finit avant lui.
    expect(await bandeau.locator('.bandeau__texte').evaluate((t) => t.scrollWidth <= t.clientWidth)).toBe(true);
    // Le bandeau est de nuit, son bouton ambre (le texte de nuit), 44 px au moins, le rayon de la capsule ; c’est le seul bouton
    // plein ambre de l’écran (celui de la page est parti).
    await expect(bandeau.locator('.bandeau__barre')).toHaveCSS('background-color', 'rgb(10, 11, 16)');
    await expect(action).toHaveCSS('background-color', 'rgb(255, 177, 61)');
    await expect(action).toHaveCSS('color', 'rgb(10, 11, 16)');
    await expect(action).toHaveCSS('border-top-left-radius', await page.locator('.ouverture-bars .actions .capsule').evaluate((c) => getComputedStyle(c).borderTopLeftRadius));
    expect((await boite(page, '.bandeau__action')).hauteur).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => [...document.querySelectorAll('a, button')].filter((a) => {
      const r = a.getBoundingClientRect();
      return getComputedStyle(a).backgroundColor === 'rgb(255, 177, 61)' && getComputedStyle(a).visibility !== 'hidden' && r.bottom > 0 && r.top < innerHeight;
    }).map((a) => a.className))).toEqual(['bandeau__action']);
    // Une seule bande fixe : le bandeau est collé en bas, et le bandeau du bas reste dans son rang (en haut de la page).
    expect(await bandeau.evaluate((b) => getComputedStyle(b).position)).toBe('fixed');
    expect(await page.locator('.menu__liste').evaluate((m) => getComputedStyle(m).position)).toBe('static');
    expect(await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => {
      const r = e.getBoundingClientRect();
      return getComputedStyle(e).position === 'fixed' && getComputedStyle(e).visibility !== 'hidden' && r.height > 20 && r.bottom > innerHeight - 4 && r.top < innerHeight && !e.closest('.bandeau');
    }).map((e) => e.className))).toEqual([]);
    // Devant le formulaire, il s’efface : il ne couvre jamais « Envoyer ma demande » ; le bandeau du bas revient.
    await page.locator('#proposer').scrollIntoViewIfNeeded();
    await expect(bandeau).not.toHaveClass(/est-la/);
    await expect.poll(() => page.locator('.menu__liste').evaluate((m) => getComputedStyle(m).position)).toBe('fixed');
  });
});

test.describe('les conditions : de grandes phrases réglées', () => {
  test('cinq phrases, le prix d’abord ; un trait au-dessus de chacune, aucune carte ; lisibles d’un coup d’œil', async ({ page }) => {
    for (const largeur of [390, 1440]) {
      await ouvrir(page, largeur, 900);
      await page.locator('.conditions').scrollIntoViewIfNeeded();
      expect(await page.locator('.conditions__liste h3').allTextContents()).toEqual([
        'Gratuit pendant le lancement.', 'Sans engagement.', 'Tu choisis tes matchs et combien de places tu ouvres.', 'Rien sans ton accord.', 'Aucun bar ne paie pour passer devant un autre.',
      ]);
      const lignes = await page.locator('.conditions__liste li').evaluateAll((l) => l.map((e) => { const c = getComputedStyle(e); return { fond: c.backgroundColor, ombre: c.boxShadow, rayon: c.borderTopLeftRadius, trait: parseFloat(c.borderTopWidth) >= 1, titre: parseFloat(getComputedStyle(e.querySelector('h3')).fontSize) }; }));
      for (const { titre, ...reste } of lignes) {
        expect(reste).toEqual({ fond: 'rgba(0, 0, 0, 0)', ombre: 'none', rayon: '0px', trait: true });
        expect(titre, 'une phrase en grand').toBeGreaterThanOrEqual(26);
      }
    }
  });
});

test.describe('l’affiche du kit, un objet imprimé', () => {
  test('dépliée sur une table, « Exemple », des clubs inventés, sa photo décrite ; deux liens pour l’imprimer et prendre la story ; aucun cadre en pointillé', async ({ page }) => {
    for (const largeur of [390, 1440]) {
      await ouvrir(page, largeur, 900);
      const affiche = page.locator('.affiche-demo');
      await affiche.scrollIntoViewIfNeeded();
      await expect(affiche.locator('figcaption')).toHaveText('Exemple : clubs et matchs inventés.');
      const image = affiche.locator('img');
      await expect.poll(() => image.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
      const alt = await image.getAttribute('alt');
      expect(alt).toContain('Clubs et matchs inventés.');
      expect(alt).not.toMatch(ALCOOL);
      expect(alt).not.toMatch(/\b\d{1,2}\s+(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\b/i);
      // Sa photo n’est pas étirée.
      expect(await image.evaluate((i) => Math.abs((i.getBoundingClientRect().width / i.getBoundingClientRect().height) / (i.naturalWidth / i.naturalHeight) - 1))).toBeLessThan(0.02);
    }
    expect(await page.locator('.kit a').evaluateAll((l) => l.map((a) => [a.getAttribute('href'), a.textContent, a.getBoundingClientRect().height >= 44]))).toEqual([
      ['/matchs/affiche/', 'Imprimer l’affiche', true],
      ['/matchs/affiche/#story', 'Télécharger la story', true],
    ]);
    // Le kit vient avant les conditions : le gain qu’on peut prendre aujourd’hui avant les règles.
    expect(await page.evaluate(() => Boolean(document.querySelector('.kit').compareDocumentPosition(document.querySelector('.conditions')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    await expect(page.locator('main')).not.toContainText(/place (libre|partenaire)|partenaire des soirées|présenté par/i);
    expect(await page.evaluate(() => [...document.querySelectorAll('main *, .bandeau *')].filter((e) => /dashed|dotted/.test(`${getComputedStyle(e).borderStyle} ${getComputedStyle(e).outlineStyle}`)).length)).toBe(0);
  });
});

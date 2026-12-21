// « Pour les bars » dans « La feuille de match » (la direction choisie le 15 décembre 2026) : un premier écran qui tient la
// promesse, la confiance et le bouton ; le tableau de la soirée du bar (une valeur d’exemple sur des volets, trois heures
// qui tombent quand on les atteint, la salle, qui est la soirée du tableau) ; le bandeau qui garde l’action quand le tableau et le
// bouton sont partis ; les conditions en un seul feuillet ; l’affiche de démonstration. Le formulaire, ses états et la
// salle de démonstration ont leurs propres fichiers (pour-les-bars-formulaire, pour-les-bars.spec).
import { test, expect } from '@playwright/test';
import { laPoliceEstLa } from './outils/attente.mjs';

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

test.describe('le premier écran : la promesse, la confiance, le bouton', () => {
  for (const [largeur, hauteur] of [[390, 844], [375, 667], [412, 839]]) {
    test(`à ${largeur} × ${hauteur} : « Proposer mon bar » est entier, et la confiance se lit sous lui`, async ({ page }) => {
      await ouvrir(page, largeur, hauteur);
      const bouton = await boite(page, '.ouverture-bars .actions .capsule');
      expect(bouton.bas, 'le bouton finit à 600 px au plus (Safari montre environ 660 px)').toBeLessThanOrEqual(600);
      await expect(page.locator('.ouverture-bars .actions .capsule')).toBeInViewport({ ratio: 1 });
      const confiance = page.locator('.ouverture-bars__confiance li');
      await expect(confiance).toHaveText([
        'Gratuit pendant le lancement, sans engagement.',
        'Réponse sous 48 h, par une personne.',
        'Rien sans ton accord écrit.',
      ]);
      // Sous le bouton, dans l’ordre : le bouton d’abord.
      expect((await boite(page, '.ouverture-bars__confiance')).haut).toBeGreaterThan(bouton.bas);
      if (hauteur >= 800) {
        // « accord » et « 48 h » sont dans les 844 premiers pixels (au téléphone, sans défiler).
        for (const li of await confiance.all()) await expect(li).toBeInViewport({ ratio: 1 });
      }
    });
  }

  test('à 1440 × 900 : le titre à 72 px au moins sur deux lignes, le bouton à 600 px au plus, le tableau de la soirée est le seul exemple', async ({ page }) => {
    await ouvrir(page, 1440, 900);
    const titre = await page.locator('h1').evaluate((h1) => ({ taille: parseFloat(getComputedStyle(h1).fontSize), lignes: Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)) }));
    expect(titre.taille).toBeGreaterThanOrEqual(72);
    expect(titre.lignes).toBe(2);
    // Le titre n’est pas plus serré que celui de l’accueil : 88 % de largeur, −0,02 em, interligne 0,98.
    expect(await page.locator('h1').evaluate((h1) => { const s = getComputedStyle(h1); return [s.fontStretch, parseFloat(s.letterSpacing) / parseFloat(s.fontSize), parseFloat(s.lineHeight) / parseFloat(s.fontSize)].map((n) => (typeof n === 'number' ? Math.round(n * 100) / 100 : n)); })).toEqual(['88%', -0.02, 0.98]);
    const bouton = await boite(page, '.ouverture-bars .actions .capsule');
    expect(bouton.haut).toBeLessThanOrEqual(600);
    const tableau = await boite(page, '.tableau--bars');
    expect(tableau.hauteur, 'le tableau, salle comprise, fait 540 px au plus (la salle prend toute sa largeur depuis le 21 décembre : 440 px avant)').toBeLessThanOrEqual(540);
    expect(tableau.haut).toBeLessThan(900);
    expect(tableau.bas, 'le tableau entier se voit dans l’écran').toBeLessThanOrEqual(900);
    // Une seule soirée d’exemple (MUST 6) : la salle de démonstration est DANS le tableau, avec son heure à lui ; il n’y a
    // ni seconde carte, ni seconde heure, ni second titre, ni bloc de la salle sous le tableau.
    expect(await page.locator('.salle-soir').count(), 'le tableau est la salle').toBe(1);
    await expect(page.locator('.tableau--bars.salle-soir .salle')).toHaveCount(1);
    await expect(page.locator('.salle-bloc, .salle-soir__tete, .salle-soir__titre, .kpis')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText('Ta salle, ce soir');
    expect(await page.locator('.salle-soir__heure').count(), 'une seule heure de démonstration').toBe(1);
    // Pas de bande vide : le bas du tableau touche sa dernière ligne (la note), et, depuis que la salle prend toute la largeur du tableau (21 décembre), le tableau n’est pas plus haut que la promesse de plus de 170 px (il en dépassait 60).
    const promesse = await boite(page, '.ouverture-bars__promesse');
    expect(tableau.hauteur - promesse.hauteur, 'pas de bande vide à côté de la promesse (la salle pleine largeur dépasse la promesse de 161 px mesurés, jamais de plus de 170)').toBeLessThanOrEqual(170);
  });
});

test.describe('le tableau de la soirée du bar', () => {
  test('un exemple dit comme tel : une valeur sur les volets, trois heures, la salle dedans, rien à boire', async ({ page }) => {
    await ouvrir(page, 1440, 900);
    const tableau = page.locator('.tableau--bars');
    await expect(tableau).toHaveAttribute('data-tableau', '');
    await expect(tableau.locator('.tableau__lieu')).toHaveText('Exemple bar inventé');
    // Les volets portent le chiffre en texte et dans data-n, et se taisent pour les lecteurs d’écran : la phrase est dite à côté.
    expect(await tableau.locator('.volet b').evaluateAll((l) => l.map((b) => [b.textContent, b.dataset.n]))).toEqual([['4', '4'], ['1', '1']]);
    await expect(tableau.locator('.volets')).toHaveAttribute('aria-hidden', 'true');
    // La salle s’ouvre sur des chiffres pleins et nommés, jamais « 0/80 · 0 · 0 » : les volets et la phrase disent la même chose.
    await expect(tableau.locator('.veillee__dit')).toHaveText('41 dans le bar à 21:00. 23 arrivés avec Baromatch, 18 sans réservation, 7 encore attendus.');
    // Les trois heures de la soirée, dans l’ordre, chacune dite en texte pour les lecteurs d’écran.
    expect(await tableau.locator('.etape').evaluateAll((l) => l.map((e) => e.lastElementChild.textContent.replace(/\s+/g, ' ').trim()))).toEqual([
      '17:00 · Tu ouvres 35 places sur Baromatch. Les 45 autres restent à toi.',
      '19:00 · La porte valide les arrivées d’un scan. Ceux qui entrent sans l’appli se comptent d’un toucher.',
      '21:00 · Coup d’envoi. Tu sais qui est là, et qui est encore attendu.',
    ]);
    // Les heures dessinées en volets ne sont pas lues deux fois.
    expect(await tableau.locator('.etape__heure').evaluateAll((l) => l.map((e) => e.getAttribute('aria-hidden')))).toEqual(['true', 'true', 'true']);
    // La salle : l’image est dessinée en CSS (aria-hidden, sans texte qui ne soit l’heure de son écran) ; la légende des places
    // dit ce que les ronds veulent dire ; « Écran de démonstration » au bord du cadre, jamais sur l’écran.
    await expect(tableau.locator('.salle')).toHaveAttribute('aria-hidden', 'true');
    await expect(tableau.locator('svg[role="img"]')).toHaveCount(0);
    expect(await tableau.locator('.salle__tables i').count()).toBe(80);
    await expect(tableau.locator('.salle-soir__legende li')).toHaveCount(5);
    await expect(tableau.locator('.veillee__note')).toContainText('Écran de démonstration');
    expect(await tableau.innerText()).not.toMatch(ALCOOL);
  });

  // 21 décembre 2026 (C8) : la dernière heure n’était qu’un « – » sur la page au repos (capture entière, premier écran du
  // téléphone). Une heure n’est un « – » que lorsqu’elle arrive à l’écran (40 px sous son bord au plus), et jusqu’à ce
  // qu’elle soit bien en vue : plus bas, elle garde son chiffre.
  test('avec un script, chaque heure est écrite au repos ; à l’arrivée à l’écran elle est un « – », puis elle tombe une fois ; sans script ou en mouvement réduit, elle est posée', async ({ browser, baseURL, page }) => {
    for (const options of [{ javaScriptEnabled: false }, { reducedMotion: 'reduce' }]) {
      const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, ...options });
      const page = await contexte.newPage();
      await page.goto(PAGE);
      for (const chiffre of await page.locator('.etape .mini b').all()) await expect(chiffre, JSON.stringify(options)).toHaveCSS('opacity', '1');
      await contexte.close();
    }
    await ouvrir(page, 390, 844);
    await page.waitForFunction(() => document.documentElement.hasAttribute('data-vu-vivant'));
    const etapes = page.locator('.etape');
    // Au repos, aucune heure n’est un « – » : les trois sont sous l’écran, chacune garde son chiffre (la dernière aussi).
    for (const rang of [0, 1, 2]) {
      await expect(etapes.nth(rang)).not.toHaveClass(/est-vu/);
      await expect(etapes.nth(rang)).not.toHaveAttribute('data-arme', '');
      await expect(etapes.nth(rang).locator('.mini b').first()).toHaveCSS('opacity', '1');
    }
    // La dernière heure à 20 px du bas de l’écran (moins de 60 % en vue) : armée, un « – », pas encore de chiffre.
    await etapes.nth(2).evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - innerHeight + 20));
    await expect(etapes.nth(2)).toHaveAttribute('data-arme', '');
    await expect(etapes.nth(2)).not.toHaveClass(/est-vu/);
    await expect(etapes.nth(2).locator('.mini b').first()).toHaveCSS('opacity', '0');
    await expect(etapes.nth(2).locator('.mini').first()).toHaveCSS('opacity', '1');
    await etapes.nth(2).scrollIntoViewIfNeeded();
    await expect(etapes.nth(2)).toHaveClass(/est-vu/);
    await expect.poll(() => etapes.nth(2).locator('.mini b').first().evaluate((b) => getComputedStyle(b).opacity), { timeout: 3000 }).toBe('1');
    // Seuls transform et opacité bougent.
    const proprietes = await page.evaluate(() => [...new Set(document.getAnimations().filter((a) => /^mini-pose|coche/.test(a.animationName ?? '')).flatMap((a) => a.effect.getKeyframes().flatMap((k) => Object.keys(k).filter((p) => !['offset', 'easing', 'composite', 'computedOffset'].includes(p)))))]);
    expect(proprietes.sort()).toEqual(['opacity', 'transform']);
  });
});

test.describe('le bandeau de la page', () => {
  // 21 décembre 2026 (C3, C8) : une seule bande fixe à la fois au téléphone (le bandeau prend la place du bandeau du bas),
  // son bouton de nuit, le texte blanc, d’au moins 44 px ; l’ambre reste au seul « Proposer mon bar » du premier écran.
  test('quand le tableau et le bouton sont partis, il remplace le bandeau du bas et garde « Proposer mon bar » sur une ligne ; il s’efface devant le formulaire ; jamais deux boutons pleins ambre', async ({ page }) => {
    await ouvrir(page, 390, 844);
    const bandeau = page.locator('.bandeau');
    await expect(bandeau).not.toHaveClass(/est-la/);
    await page.locator('.conditions').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 400));
    await expect(bandeau).toHaveClass(/est-la/);
    const action = bandeau.locator('.bandeau__action');
    await expect(action).toHaveText('Proposer mon bar');
    await expect(action).toHaveAttribute('href', '#proposer');
    const ligne = await bandeau.locator('.bandeau__texte').evaluate((e) => Math.round(e.getBoundingClientRect().height));
    expect(ligne, 'le texte du bandeau reste sur une ligne').toBeLessThanOrEqual(24);
    expect((await boite(page, '.bandeau__action')).droite, 'son bord droit à 16 px du bord').toBeLessThanOrEqual(374);
    expect(await bandeau.locator('.bandeau__texte').innerText()).toMatch(/^Gratuit, sans engagement/);
    // Le texte ne passe jamais sous le bouton : il finit avant lui.
    expect(await bandeau.locator('.bandeau__texte').evaluate((t) => t.scrollWidth <= t.clientWidth)).toBe(true);
    // Le bouton du bandeau est le second style plein : de nuit, le texte blanc, 44 px au moins, le rayon de la capsule ; aucun
    // bouton plein ambre dans l’écran (le bouton de la page est parti, le bandeau n’est plus ambre).
    await expect(action).toHaveCSS('background-color', 'rgb(10, 11, 16)');
    await expect(action).toHaveCSS('color', 'rgb(247, 247, 249)');
    await expect(action).toHaveCSS('border-top-left-radius', await page.locator('.ouverture-bars .actions .capsule').evaluate((c) => getComputedStyle(c).borderTopLeftRadius));
    expect((await boite(page, '.bandeau__action')).hauteur).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => [...document.querySelectorAll('a, button')].filter((a) => {
      const r = a.getBoundingClientRect();
      return getComputedStyle(a).backgroundColor === 'rgb(255, 177, 61)' && getComputedStyle(a).visibility !== 'hidden' && r.bottom > 0 && r.top < innerHeight;
    }).length)).toBe(0);
    // Une seule bande fixe : le bandeau est collé en bas, et le bandeau du bas reste dans son rang (en haut de la page).
    expect(await bandeau.evaluate((b) => getComputedStyle(b).position)).toBe('fixed');
    expect(await page.locator('.menu__liste').evaluate((m) => getComputedStyle(m).position)).toBe('static');
    expect(await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => {
      const r = e.getBoundingClientRect();
      return getComputedStyle(e).position === 'fixed' && getComputedStyle(e).visibility !== 'hidden' && r.height > 20 && r.bottom > innerHeight - 4 && r.top < innerHeight && !e.closest('.bandeau') && !e.classList.contains('lumiere');
    }).map((e) => e.className))).toEqual([]);
    // Devant le formulaire, il s’efface : il ne couvre jamais « Envoyer ma demande » ; le bandeau du bas revient.
    await page.locator('#proposer').scrollIntoViewIfNeeded();
    await expect(bandeau).not.toHaveClass(/est-la/);
    await expect.poll(() => page.locator('.menu__liste').evaluate((m) => getComputedStyle(m).position)).toBe('fixed');
  });
});

test.describe('les conditions, un seul feuillet', () => {
  test('trois lignes fortes d’abord, puis le reste ; un lien calme, pas un second bouton', async ({ page }) => {
    await ouvrir(page, 1440, 900);
    expect(await page.locator('.conditions__liste li.fort').evaluateAll((l) => l.map((e) => e.innerText.replace(/\s+/g, ' ').trim()))).toEqual([
      'Gratuit pendant le lancement. Si ça devient payant, on te propose un tarif : tu acceptes, ou tu arrêtes.',
      'Sans engagement. Tu arrêtes quand tu veux.',
      'Tu choisis tes matchs et combien de places tu ouvres. Le reste de ta salle reste à toi.',
    ]);
    // Un seul feuillet : la liste est blanche, ses lignes n’ont ni fond ni ombre propres.
    expect(await page.locator('.conditions__liste li').evaluateAll((l) => l.every((e) => getComputedStyle(e).boxShadow === 'none' && getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)'))).toBe(true);
    const calme = page.locator('.conditions__suite a.lien-calme');
    await expect(calme).toHaveText('Proposer mon bar');
    expect((await boite(page, '.conditions__suite a')).hauteur).toBeGreaterThanOrEqual(44);
    await expect(calme).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  });
});

test.describe('l’affiche de démonstration du kit', () => {
  test('« Exemple », sans dates, avec des clubs inventés, le match coché ; aucune place de partenaire, aucun cadre en pointillé', async ({ page }) => {
    await ouvrir(page, 1440, 900);
    const affiche = page.locator('.affiche-demo');
    await affiche.scrollIntoViewIfNeeded();
    await expect(affiche.locator('figcaption')).toHaveText('Exemple : l’affiche de la semaine, le match que tu diffuses coché.');
    expect(await affiche.locator('.affiche-demo__papier').innerText()).toMatch(/Les matchs ici\s+Exemple\s+Alvène – Orvèle · 21:00/);
    expect(await affiche.innerText()).not.toMatch(/\b\d{1,2}\s+(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\b|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche/i);
    expect(await affiche.innerText()).not.toMatch(ALCOOL);
    await expect(page.locator('main')).not.toContainText(/place (libre|partenaire)|partenaire des soirées|présenté par/i);
    expect(await page.evaluate(() => [...document.querySelectorAll('main *, .bandeau *')].filter((e) => /dashed|dotted/.test(`${getComputedStyle(e).borderStyle} ${getComputedStyle(e).outlineStyle}`)).length)).toBe(0);
  });
});

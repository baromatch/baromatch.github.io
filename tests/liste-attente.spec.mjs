// La liste d’attente de l’accueil : une adresse sans fin de domaine (« paul@gmail ») est refusée avec un message clair,
// sans rien envoyer ; après l’inscription, l’adresse est rappelée pour qu’une faute se voie, et on peut la corriger (la
// correction dit à Baromatch quelle adresse elle remplace). Chaque échec d’envoi laisse une issue : contact@baromatch.fr.
// Seul un refus de l’adresse elle-même par le service d’envoi (422 qui la nomme) dit de la vérifier ; un service muet
// au-delà de 10 s, une coupure ou un autre refus sont une panne. Les messages ont l’apostrophe typographique.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { attendreLaPageFinie } from './outils/attente.mjs';
import { racine } from './outils/environnement.mjs';
import { champDe, FORMSPREE, simulerFormspree } from './outils/formspree.mjs';
import { arreterLHorloge } from './outils/horloge.mjs';

// toHaveText ramène chaque blanc, espace insécable compris, à une espace simple.
const PANNE = 'L’inscription n’est pas passée. Réessaie dans un instant, ou écris à contact@baromatch.fr.';
const REFUSEE = 'Cette adresse ne semble pas valide. Vérifie-la : elle doit ressembler à prenom@exemple.fr. Si elle est juste, écris à contact@baromatch.fr.';
const INSCRITE = (adresse) => `C’est noté : on t’écrit à ${adresse} au lancement et pour les premiers tests.`;

const retour = (page) => page.locator('#attente-retour');
const champ = (page) => page.locator('#attente-mail');
const bouton = (page) => page.locator('#attente button[type="submit"]');
const corriger = (page) => page.locator('#attente-corriger');

const sInscrire = async (page, adresse = 'paul@exemple.fr') => {
  await champ(page).fill(adresse);
  await bouton(page).click();
};

// Le champ dit où l’on tape et ce qui ne va pas, pas seulement par la couleur d’un bord : au clavier, un contour de 3 px
// autour de lui (le bulletin imprimé des autres pages, depuis le 22 décembre 2026 : une ligne pour écrire, plus de pilule) ; une
// adresse refusée, un bord entier de 2 px à la couleur de l’erreur, sans que le champ bouge.
const enLigne = (largeur) => largeur >= 900;
for (const largeur of [320, 360, 1280]) {
  test(`à ${largeur} px : un contour au clavier, et un bord d’erreur quand l’adresse est refusée, sans rien déplacer`, async ({ page }) => {
    await simulerFormspree(page);
    await page.setViewportSize({ width: largeur, height: 800 });
    // Sans l’animation d’ouverture de l’accueil, qui déplace encore le formulaire pendant ses premières secondes.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    // Le récit, au-dessus, prend sa hauteur avec sa feuille : la place du champ dans la page se lit une fois la page finie.
    await attendreLaPageFinie(page);
    const cadre = champ(page);
    expect(await page.locator('#attente .attente__ligne').evaluate((e) => getComputedStyle(e).flexDirection)).toBe(enLigne(largeur) ? 'row' : 'column');
    await champ(page).focus();
    expect(await cadre.evaluate((e) => [getComputedStyle(e).outlineStyle, getComputedStyle(e).outlineWidth])).toEqual(['solid', '3px']);
    // La place du champ dans la page (pas dans l’écran, qui peut défiler quand le message arrive).
    const place = () => champ(page).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top + window.scrollY, r.width, r.height]; });
    const avant = await place();
    await sInscrire(page, 'paul@gmail');
    await expect(champ(page)).toHaveAttribute('aria-invalid', 'true');
    // La liste d’attente est sur le papier : le rouge foncé du jour, #B42318 (6:1 sur ce papier), pas celui de la nuit.
    expect(await cadre.evaluate((e) => [getComputedStyle(e).borderTopColor, getComputedStyle(e).borderTopWidth])).toEqual(['rgb(180, 35, 24)', '2px']);
    expect(await place()).toEqual(avant);
  });
}

test('en contraste élevé (Windows), à 1280 px : le champ garde son contour au clavier', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await champ(page).focus();
  expect(await champ(page).evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('solid');
});

// En couleurs forcées, la couleur de l’erreur disparaît : le bord d’erreur se distingue par sa forme (3 px, en tirets),
// toujours sans déplacer le champ.
for (const largeur of [320, 360, 1280]) {
  test(`en contraste élevé (Windows), à ${largeur} px : une adresse refusée se voit à la forme du bord`, async ({ page }) => {
    await simulerFormspree(page);
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    await page.setViewportSize({ width: largeur, height: 800 });
    await page.goto('/');
    await attendreLaPageFinie(page);
    const cadre = champ(page);
    expect(await cadre.evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe('solid');
    const place = () => champ(page).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top + window.scrollY, r.width, r.height]; });
    const avant = await place();
    await sInscrire(page, 'paul@gmail');
    await expect(champ(page)).toHaveAttribute('aria-invalid', 'true');
    expect(await cadre.evaluate((e) => [getComputedStyle(e).borderTopStyle, getComputedStyle(e).borderTopWidth])).toEqual(['dashed', '3px']);
    expect(await place()).toEqual(avant);
  });
}

test('« paul@gmail » est refusé sans envoi, avec ce qui manque', async ({ page }) => {
  const envois = await simulerFormspree(page);
  await page.goto('/');
  await sInscrire(page, 'paul@gmail');
  await expect(retour(page)).toHaveText('Il manque la fin de ton adresse, par exemple .fr ou .com.');
  await expect(retour(page)).toHaveClass(/attente__retour--erreur/);
  await expect(champ(page)).toBeFocused();
  await expect(champ(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(champ(page)).toHaveAttribute('aria-describedby', 'attente-retour');
  expect(envois).toEqual([]);

  await sInscrire(page, 'bonjour');
  await expect(retour(page)).toHaveText('Vérifie ton adresse mail : elle doit ressembler à prenom@exemple.fr.');
  expect(envois).toEqual([]);
});

test('après l’inscription, l’adresse est rappelée et on peut la corriger', async ({ page }) => {
  const envois = await simulerFormspree(page);
  await page.goto('/');
  await sInscrire(page, 'paul.martin@gmail.co');
  await expect(retour(page)).toHaveClass(/attente__retour--ok/);
  await expect(retour(page)).toHaveText(INSCRITE('paul.martin@gmail.co'));
  await expect(champ(page)).toHaveValue('paul.martin@gmail.co');
  await expect(champ(page)).not.toHaveAttribute('aria-invalid', 'true');
  await expect(bouton(page)).toHaveText('Inscrit');
  await expect(bouton(page)).toBeDisabled();
  await expect(corriger(page)).toBeVisible();
  await expect(corriger(page)).toHaveText('Corriger l’adresse');
  expect(envois).toHaveLength(1);
  expect(champDe(envois[0], 'email')).toBe('paul.martin@gmail.co');
  expect(champDe(envois[0], 'remplace')).toBeNull();

  await corriger(page).click();
  await expect(champ(page)).toBeFocused();
  await expect(bouton(page)).toBeEnabled();
  await expect(bouton(page)).toHaveText('Me prévenir');
  await expect(corriger(page)).toBeHidden();
  await sInscrire(page, 'paul.martin@gmail.com');
  await expect(retour(page)).toHaveText(INSCRITE('paul.martin@gmail.com'));
  expect(envois).toHaveLength(2);
  expect(champDe(envois[1], 'email')).toBe('paul.martin@gmail.com');
  expect(champDe(envois[1], 'remplace')).toBe('paul.martin@gmail.co');
});

test('taper dans le champ après l’inscription rouvre l’envoi', async ({ page }) => {
  await simulerFormspree(page);
  // Un service d’envoi lent, comme sur une machine chargée : la réponse arrive 0,5 s après la demande.
  await page.route(FORMSPREE, async (route) => {
    await new Promise((resoudre) => { setTimeout(resoudre, 500); });
    await route.fallback();
  });
  await page.goto('/');
  await sInscrire(page, 'paul@gmail.com');
  // L’inscription faite, pas seulement partie : pendant « Envoi… », le bouton est déjà inactif, et ce qu’on tape alors
  // ne rouvre rien.
  await expect(retour(page)).toHaveText(INSCRITE('paul@gmail.com'));
  await expect(bouton(page)).toHaveText('Inscrit');
  await expect(bouton(page)).toBeDisabled();
  await champ(page).press('End');
  await champ(page).pressSequentially('x');
  await expect(bouton(page)).toBeEnabled();
  await expect(bouton(page)).toHaveText('Me prévenir');
});

test('une adresse refusée par le service d’envoi (422 sur l’adresse) : le message dit de la vérifier, et à qui écrire', async ({ page }) => {
  await simulerFormspree(page, 422);
  await page.goto('/');
  await sInscrire(page);
  await expect(retour(page)).toHaveClass(/attente__retour--erreur/);
  await expect(retour(page)).toHaveText(REFUSEE);
  await expect(champ(page)).toBeFocused();
  await expect(champ(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(bouton(page)).toBeEnabled();
  await expect(bouton(page)).toHaveText('Me prévenir');
});

for (const cas of [
  { nom: 'un 422 sur autre chose que l’adresse', reponse: { statut: 422, corps: { errors: [{ code: 'REQUIRED_FIELD_MISSING', field: 'message' }] } } },
  { nom: 'un 422 sans corps lisible', reponse: { statut: 422, corps: '<html>erreur</html>' } },
  { nom: 'une panne du service (500)', reponse: 500 },
  { nom: 'une coupure du réseau', reponse: 'coupure' },
]) {
  test(`${cas.nom} : une panne, avec l’adresse de secours, sans accuser l’adresse`, async ({ page }) => {
    await simulerFormspree(page, cas.reponse);
    await page.goto('/');
    await sInscrire(page);
    await expect(retour(page)).toHaveText(PANNE);
    await expect(retour(page)).toHaveClass(/attente__retour--erreur/);
    await expect(champ(page)).not.toHaveAttribute('aria-invalid', 'true');
    await expect(bouton(page)).toBeEnabled();
    await expect(bouton(page)).toHaveText('Me prévenir');
  });
}

test('un service qui ne répond pas : au bout de 10 s, une panne avec l’adresse de secours, et l’envoi se rouvre', async ({ page }) => {
  // L’horloge de la page est simulée et arrêtée : seul runFor la fait avancer.
  const debut = new Date('2026-10-13T17:30:00+02:00').getTime();
  await arreterLHorloge(page, debut + 1000);
  const envois = await simulerFormspree(page, 'silence');
  await page.goto('/');
  await sInscrire(page);
  await expect(bouton(page)).toHaveText('Envoi…');
  await page.clock.runFor(9_000);
  await expect(bouton(page)).toHaveText('Envoi…');
  await page.clock.runFor(1_000);
  await expect(retour(page)).toHaveText(PANNE);
  await expect(bouton(page)).toBeEnabled();
  await expect(bouton(page)).toHaveText('Me prévenir');
  expect(envois).toHaveLength(1);
  // Réessayer est possible tout de suite.
  await bouton(page).click();
  await expect.poll(() => envois.length).toBe(2);
});

// WCAG 2.4.3 et 4.1.3 : pendant l’envoi, le bouton garde le focus (aria-disabled, jamais disabled, comme sur « Pour les
// bars ») et ignore un second appui ; « Envoi… » est dit dans la zone de statut. Après l’issue, quelle qu’elle soit, le
// focus n’est jamais sur la page elle-même.
const focusSurLaPage = (page) => page.evaluate(() => !document.activeElement || document.activeElement === document.body);

test('pendant l’envoi, le bouton garde le focus et ignore un second appui ; « Envoi… » est dit, puis la panne au bout de 10 s', async ({ page }) => {
  const debut = new Date('2026-10-13T17:30:00+02:00').getTime();
  await arreterLHorloge(page, debut + 1000);
  const envois = await simulerFormspree(page, 'silence');
  await page.goto('/');
  await champ(page).fill('paul@exemple.fr');
  await bouton(page).focus();
  await page.keyboard.press('Enter');
  await expect(bouton(page)).toHaveText('Envoi…');
  await expect(bouton(page)).toBeFocused();
  await expect(bouton(page)).toHaveAttribute('aria-disabled', 'true');
  await expect(bouton(page)).not.toHaveAttribute('disabled', /.*/);
  await expect(retour(page)).toHaveText('Envoi…');
  await expect(retour(page)).toHaveAttribute('role', 'status');
  // Un second appui, et Entrée dans le champ, n’envoient rien de plus.
  await page.keyboard.press('Enter');
  await champ(page).press('Enter');
  await bouton(page).focus();
  expect(envois).toHaveLength(1);
  await page.clock.runFor(10_000);
  await expect(retour(page)).toHaveText(PANNE);
  await expect(bouton(page)).toBeFocused();
  await expect(bouton(page)).not.toHaveAttribute('aria-disabled', /.*/);
  await expect(bouton(page)).toHaveText('Me prévenir');
  expect(envois).toHaveLength(1);
});

for (const cas of [
  { nom: 'une coupure du réseau', reponse: 'coupure', texte: PANNE },
  { nom: 'une panne du service (500)', reponse: 500, texte: PANNE },
  { nom: 'une inscription réussie', reponse: 200, texte: INSCRITE('paul@exemple.fr') },
]) {
  test(`après ${cas.nom}, le focus reste sur le bouton, jamais sur la page`, async ({ page }) => {
    await simulerFormspree(page, cas.reponse);
    await page.goto('/');
    await champ(page).fill('paul@exemple.fr');
    await bouton(page).focus();
    await page.keyboard.press('Enter');
    await expect(retour(page)).toHaveText(cas.texte);
    expect(await focusSurLaPage(page)).toBe(false);
    await expect(bouton(page)).toBeFocused();
  });
}

test('une erreur d’affichage après une inscription réussie ne la fait pas passer pour un échec', async ({ page }) => {
  await simulerFormspree(page);
  await page.goto('/');
  // Le bouton « Corriger l’adresse » refuse de s’afficher : l’inscription est pourtant partie.
  await page.evaluate(() => {
    const corrigerLAdresse = document.getElementById('attente-corriger');
    const { get, set } = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidden');
    Object.defineProperty(corrigerLAdresse, 'hidden', {
      configurable: true,
      get() { return get.call(this); },
      set(valeur) { if (!valeur) throw new Error('affichage en panne'); set.call(this, valeur); },
    });
  });
  await sInscrire(page);
  await expect(retour(page)).toHaveText(INSCRITE('paul@exemple.fr'));
  await expect(retour(page)).not.toHaveText(PANNE);
});

test('les messages des scripts du site ont l’apostrophe typographique', () => {
  for (const fichier of ['main.js', 'boutique.js', 'tablee.js']) {
    const source = readFileSync(path.join(racine, fichier), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const chaines = [...source.matchAll(/"([^"\n]*)"/g)].map((m) => m[1]);
    expect(chaines.filter((c) => /\p{L}'\p{L}/u.test(c)), fichier).toEqual([]);
  }
});

// Relevé par le jury (22 décembre 2026) : comme chaque formulaire du site, celui de l’accueil dit où part l’adresse. Avec un script, la
// page répond elle-même : la page de confirmation de Formspree n’est annoncée que sans lui, quand elle s’affiche vraiment.
test('l’accueil dit que l’inscription part chez Formspree, aux États-Unis ; sans script, qu’il affiche sa propre page de confirmation, mot pour mot comme les autres pages', async ({ browser }) => {
  const { envoi } = JSON.parse(readFileSync(path.join(racine, 'generateur', 'contenu', 'textes.json'), 'utf8')).attente;
  for (const [script, attendu] of [[true, 'L’inscription part chez Formspree, notre prestataire aux États-Unis.'], [false, envoi]]) {
    const contexte = await browser.newContext({ javaScriptEnabled: script, viewport: { width: 390, height: 844 } });
    const page = await contexte.newPage();
    await page.goto('/');
    const lue = page.locator('#attente #attente-envoi');
    await expect(lue).toBeVisible();
    expect((await lue.innerText()).replace(/\s+/g, ' ').trim()).toBe(attendu);
    await expect(bouton(page)).toHaveAttribute('aria-describedby', 'attente-envoi');
    await contexte.close();
  }
});

// La seule vraie action de la page a sa récompense : le bulletin est tamponné, une fois, sans rien déplacer autour de lui ensuite ; une erreur, non.
test('inscrit : la réponse est un tampon, posé d’un coup (l’opacité et le transform seuls), immobile avec « Réduire les animations » ; une adresse refusée n’en a pas', async ({ page }) => {
  await simulerFormspree(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await sInscrire(page, 'paul@gmail');
  await expect(champ(page)).toHaveAttribute('aria-invalid', 'true');
  expect(await retour(page).evaluate((e) => [getComputedStyle(e).borderTopWidth, getComputedStyle(e).animationName])).toEqual(['0px', 'none']);
  await sInscrire(page);
  await expect(retour(page)).toHaveText(INSCRITE('paul@exemple.fr'));
  expect(await retour(page).evaluate((e) => { const c = getComputedStyle(e); return [c.borderTopWidth, c.borderTopStyle, c.animationName, c.animationIterationCount]; })).toEqual(['3px', 'solid', 'tamponner', '1']);
  expect(await retour(page).evaluate((e) => [...new Set(e.getAnimations().flatMap((a) => a.effect.getKeyframes()).flatMap((k) => Object.keys(k)))].filter((p) => !['offset', 'computedOffset', 'easing', 'composite'].includes(p)).every((p) => ['opacity', 'transform'].includes(p)))).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await retour(page).evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

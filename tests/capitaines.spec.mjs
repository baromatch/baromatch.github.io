// L’appel aux capitaines (/capitaines.html) et ce que la page Confidentialité dit des capitaines et des associations de
// supporters que Baromatch contacte (#capitaines-et-associations). Le texte de l’appel est celui décidé par délégation du
// propriétaire, mot pour mot ; seul son lien de confidentialité change, vers l’ancre de la partie des capitaines. Les
// durées de cette partie sont celles décidées le 15 décembre 2026 : un capitaine, tant qu’il l’est, puis 3 mois au plus ;
// un candidat non retenu, 3 mois après notre réponse ; une association, 3 mois après le dernier message ; après un refus,
// seulement le nom de l’association et la date ; toujours plus tôt sur demande. Les textes attendus sont écrits avec des
// espaces ordinaires ; les espaces insécables ont leur propre test (typographie).
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { PAGES } from './outils/pages.mjs';
import { PAGES_DU_CADRE } from '../generateur/cadre.mjs';
import { motDAlcool } from '../generateur/alcool.mjs';

const APPEL = '/capitaines.html';
const CONFIDENTIALITE = '/confidentialite.html';
const ANCRE = 'capitaines-et-associations';
const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();
const lire = (fichier) => readFileSync(path.join(racine, fichier), 'utf8');

// ---------- La partie de la page Confidentialité ----------

const PARTIE_TITRE = 'Les capitaines et les associations que nous contactons';
const PARTIE_INTRO = 'Pour faire connaître Baromatch, on cherche un capitaine par club : le fan qui organise les soirées de '
    + 'match de son groupe (l’appel aux capitaines). On écrit aussi à des associations de supporters. Cette '
    + 'partie concerne les fans qui se proposent comme capitaines, et les personnes qui nous répondent pour une '
    + 'association.';
const PARTIE_POINTS = [
  'Ce qu’on garde : ta candidature de capitaine, le mail que tu envoies à contact@baromatch.fr (ton adresse '
    + 'mail, ton prénom ou ton pseudo, ton club, « J’ai 18 ans ou plus » et « Je vis à Paris ou pas loin »), '
    + 'puis nos échanges. Si tu deviens capitaine, ton club et ton prénom ou ton pseudo, dans notre liste des '
    + 'capitaines, qui reste privée. Pour une association de supporters, son nom, l’adresse de contact qu’elle '
    + 'publie, le nom et l’adresse mail de la personne qui nous répond, et ses réponses.',
  'D’où ça vient : de toi, par mail. Pour une association, de ses pages publiques (son site, ses réseaux), '
    + 'où on trouve comment la joindre, puis de ses réponses.',
  'Pourquoi : te répondre et organiser les capitaines. Pour une association, lui présenter Baromatch et '
    + 'l’appel aux capitaines. Rien d’autre.',
  'Sur quelle base : notre intérêt légitime à répondre aux fans qui se proposent, à organiser les capitaines '
    + 'et à présenter Baromatch aux associations de supporters. On n’écrit à une association qu’à l’adresse de '
    + 'contact qu’elle publie elle-même, et seulement au sujet de ses soirs de match. Tu peux t’y opposer à tout '
    + 'moment (voir « Pour refuser »).',
  'Combien de temps : tant que tu es capitaine, puis 3 mois au plus. Si tu n’es pas retenu, 3 mois après '
    + 'notre réponse. Pour une association, 3 mois après le dernier message. Ensuite, on efface nous-mêmes. '
    + 'Toujours plus tôt si tu le demandes.',
  'Pour refuser : tu arrêtes d’être capitaine quand tu veux. Tu peux demander qu’on efface ton message à '
    + 'tout moment : écris à contact@baromatch.fr. Une association qui ne veut plus de nos messages répond « non '
    + 'merci », ou écrit à la même adresse. On ne lui écrit plus. On garde alors seulement son nom et la date, '
    + 'pour ne plus jamais lui écrire.',
  'Qui y a accès : uniquement Baromatch, et l’hébergeur de notre boîte mail, où arrivent les mails (voir « Nos '
    + 'prestataires », plus haut). La liste des capitaines n’est publiée nulle part. Rien n’est vendu ni loué.',
  'Tes droits : voir, corriger ou effacer ces données, à la même adresse. Si tu estimes que tes droits ne '
    + 'sont pas respectés, tu peux saisir la CNIL sur cnil.fr.',
];

test.describe('Confidentialité : les capitaines et les associations que nous contactons', () => {
  test('la partie a son ancre stable, une fois, juste après « Les bars que nous contactons » et avant « Tes droits »', async ({ page }) => {
    await page.goto(CONFIDENTIALITE);
    await expect(page.locator(`#${ANCRE}`)).toHaveCount(1);
    await expect(page.locator(`h2#${ANCRE}`)).toHaveText(PARTIE_TITRE);
    const titres = await page.locator('main > h2').evaluateAll((hs) => hs.map((h) => h.id));
    const i = titres.indexOf(ANCRE);
    expect(titres[i - 1]).toBe('bars-contactes');
    expect(titres[i + 1]).toBe('droits');
  });

  test('son texte, mot pour mot : ce qu’on garde, d’où ça vient, pourquoi, la base, les durées, refuser, qui y a accès, les droits', async ({ page }) => {
    await page.goto(CONFIDENTIALITE);
    const suite = await page.locator(`h2#${ANCRE}`).evaluate((h) => {
      const vus = [];
      for (let e = h.nextElementSibling; e && e.tagName !== 'H2'; e = e.nextElementSibling) vus.push(e.tagName);
      return vus;
    });
    expect(suite).toEqual(['P', 'UL']);
    expect(normaliser(await page.locator(`h2#${ANCRE} + p`).innerText())).toBe(PARTIE_INTRO);
    const points = (await page.locator(`h2#${ANCRE} + p + ul > li`).allTextContents()).map(normaliser);
    expect(points).toEqual(PARTIE_POINTS);
  });

  test('les durées décidées, chacune une fois, et « plus tôt » sur demande', async ({ page }) => {
    await page.goto(CONFIDENTIALITE);
    const texte = normaliser(await page.locator(`h2#${ANCRE} + p + ul`).innerText());
    for (const duree of [
      'tant que tu es capitaine, puis 3 mois au plus.',
      'Si tu n’es pas retenu, 3 mois après notre réponse.',
      'Pour une association, 3 mois après le dernier message.',
      'Toujours plus tôt si tu le demandes.',
      'On garde alors seulement son nom et la date, pour ne plus jamais lui écrire.',
    ]) expect(texte.split(duree).length - 1, duree).toBe(1);
  });

  test('ses liens : l’appel aux capitaines, contact@baromatch.fr et la CNIL ; ni WhatsApp ni mot d’alcool', async ({ page }) => {
    await page.goto(CONFIDENTIALITE);
    const liens = await page.locator(`h2#${ANCRE} + p a, h2#${ANCRE} + p + ul a`).evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    // « Nos prestataires » est nommé sans lien : tests/confidentialite-bars.spec.mjs compte le seul lien vers eux après la
    // section des bars (#bars ~ ul), et reste tel qu’il est.
    expect(liens).toEqual([APPEL, 'mailto:contact@baromatch.fr', 'https://www.cnil.fr']);
    const texte = normaliser(await page.locator(`h2#${ANCRE} + p`).innerText() + ' ' + await page.locator(`h2#${ANCRE} + p + ul`).innerText());
    expect(texte).not.toMatch(/whatsapp|!/i);
    expect(motDAlcool(texte)).toBeNull();
  });
});

test('le haut de la page et « Ce qui est obligatoire » parlent aussi des capitaines et des associations', async ({ page }) => {
  await page.goto(CONFIDENTIALITE);
  const intro = page.locator('main > h1 ~ p:not(.document__date)').first();
  expect(normaliser(await intro.innerText())).toContain('et ce que deviennent les demandes des bars, et les données des bars, '
    + 'des capitaines et des associations que nous contactons.');
  expect(await intro.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href'))))
    .toEqual(expect.arrayContaining(['#bars-contactes', `#${ANCRE}`]));
  const obligatoire = (await page.locator('h2:text-is("Ce qui est obligatoire, ce qui ne l’est pas") + ul > li').allTextContents()).map(normaliser);
  expect(obligatoire).toContain('Pour te proposer comme capitaine : ton prénom ou ton pseudo, ton club, et que tu as 18 ans ou plus '
    + 'et vis à Paris ou pas loin.');
});

// ---------- L’appel aux capitaines ----------

const TITRE = 'Deviens capitaine Baromatch de ton club, à Paris';
const H1 = 'Capitaine Baromatch : organise les soirs de match de ton club à Paris';
// Ce qu’est un capitaine, dit d’abord avec les mots d’un fan (21 décembre 2026) ; puis ce qu’est Baromatch, tel que décidé.
const CHAPO = 'Un capitaine, c’est quoi ? C’est le fan qui, dans son groupe, demande « on regarde le match où ? », trouve le bar et prévient '
  + 'les autres. Si c’est déjà toi, on te cherche.';
const SUITE = 'Baromatch est une appli gratuite pour les fans de foot : tu choisis ton match, tu trouves un bar qui le diffuse, '
  + 'tu gardes ta place, et la soirée reste dans ton album, en sous-bock. L’appli est en test sur iPhone et Android, et arrive '
  + 'bientôt sur les stores, d’abord à Paris. Il n’y a pas encore de bar sur Baromatch : on cherche les premiers.';
// Toute la page, du grand titre à la fin, bloc par bloc : le texte décidé, mot pour mot. Depuis le 21 décembre 2026 (« Carton, sous
// la lampe »), « On cherche un capitaine par club » et le geste sont sur la scène, avant le chapô, et « Qui peut être capitaine »
// est en trois lignes ; les mots n’ont pas changé.
const CORPS = [
  ['H1', H1],
  ['P', 'On cherche un capitaine par club : le fan qui organise les soirées de match de son groupe.'],
  ['A', 'Devenir capitaine'],
  ['P', 'Capitaines'],
  ['P', 'Mise à jour le 21 décembre 2026'],
  ['P', CHAPO],
  ['P', SUITE],
  ['H2', 'Ce que fait un capitaine'],
  ['P', 'Aujourd’hui, tu nous dis où ton groupe regarde les matchs à Paris. Si ton bar habituel les diffuse, tu peux lui envoyer '
    + 'le message qu’on te donne. Tu partages les matchs de la semaine avec ton groupe le lundi, si tu veux. Et tu nous dis ce qui manque.'],
  ['P', 'Quand l’appli ouvre, tu choisis le bar, tu gardes les places de ta bande en un geste, et tu leur envoies le lien.'],
  ['H2', 'Ce qu’on ne te demande jamais'],
  ['P', 'Pas d’objectif, pas d’obligation, pas d’argent. Tu arrêtes quand tu veux.'],
  ['H2', 'Ce que tu y gagnes'],
  ['P', 'Un échange direct avec le fondateur de Baromatch.'],
  ['H2', 'Qui peut être capitaine'],
  ['LI', 'Tu as 18 ans ou plus.'],
  ['LI', 'Tu vis à Paris ou pas loin.'],
  ['LI', 'Tu suis un club, français ou étranger.'],
  ['H2', 'Comment te proposer'],
  ['P', 'Écris à contact@baromatch.fr, avec l’objet « Capitaine – ton club ». Dis-nous seulement :'],
  ['LI', 'ton prénom ou ton pseudo ;'],
  ['LI', 'ton club ;'],
  ['LI', '« J’ai 18 ans ou plus » ;'],
  ['LI', '« Je vis à Paris ou pas loin ».'],
  ['P', 'Rien d’autre : ni adresse, ni numéro, ni photo. On te répond.'],
  ['H2', 'Tes données'],
  ['P', 'Ton message sert seulement à te répondre et à organiser les capitaines, et tu peux demander qu’on l’efface quand tu veux, '
    + 'en écrivant à contact@baromatch.fr. On le garde tant que tu es capitaine, puis 3 mois au plus ; si tu n’es pas retenu, '
    + '3 mois après notre réponse. Ensuite, on l’efface. Tout est expliqué dans la page Confidentialité.'],
];
const QUATRE = ['ton prénom ou ton pseudo ;', 'ton club ;', '« J’ai 18 ans ou plus » ;', '« Je vis à Paris ou pas loin ».'];

test.describe('l’appel aux capitaines', () => {
  test('son titre, son grand titre et son chapô, mot pour mot', async ({ page }) => {
    await page.goto(APPEL);
    await expect(page).toHaveTitle(TITRE);
    await expect(page.locator('h1')).toHaveCount(1);
    expect(normaliser(await page.locator('h1').innerText())).toBe(H1);
    expect(normaliser(await page.locator('main .document__chapeau').innerText())).toBe(CHAPO);
  });

  test('le corps, mot pour mot et dans l’ordre : rien de plus, rien de moins', async ({ page }) => {
    await page.goto(APPEL);
    const corps = await page.locator('main :is(h1, h2, h3, h4, p, li, a.scene__bouton)').evaluateAll((l) => l.map((e) => [e.tagName, e.textContent]));
    expect(corps.map(([balise, texte]) => [balise, normaliser(texte)])).toEqual(CORPS);
    // Et aucun mot hors de ces blocs : la page entière, ce sont eux, bout à bout.
    const serre = (texte) => normaliser(texte).replace(/ /g, '');
    expect(serre(await page.locator('main').textContent())).toBe(serre(CORPS.map(([, texte]) => texte).join(' ')));
  });

  test('les quatre choses à envoyer, et seulement elles ; l’objet « Capitaine – ton club » ; « 18 ans ou plus »', async ({ page }) => {
    await page.goto(APPEL);
    expect((await page.locator('#te-proposer ~ ul > li').allTextContents()).map(normaliser)).toEqual(QUATRE);
    const texte = normaliser(await page.locator('main').innerText());
    expect(texte).toContain('avec l’objet « Capitaine – ton club »');
    expect(texte.split('18 ans ou plus').length - 1).toBe(2);
  });

  test('les durées, et le lien de confidentialité vers la partie des capitaines, qui existe', async ({ page }) => {
    await page.goto(APPEL);
    const donnees = normaliser(await page.locator('#tes-donnees + p').innerText());
    expect(donnees).toContain('On le garde tant que tu es capitaine, puis 3 mois au plus ; si tu n’es pas retenu, 3 mois après notre réponse.');
    const lien = page.locator('#tes-donnees + p a', { hasText: 'Confidentialité' });
    await expect(lien).toHaveAttribute('href', `${CONFIDENTIALITE}#${ANCRE}`);
    await lien.click();
    await expect(page).toHaveURL(new RegExp(`${CONFIDENTIALITE.replace('.', '\\.')}#${ANCRE}$`));
    await expect(page.locator(`#${ANCRE}`)).toBeInViewport();
  });

  test('chaque adresse mail est contact@baromatch.fr, le bouton avec l’objet que la page donne ; aucun formulaire, aucun script', async ({ page }) => {
    await page.goto(APPEL);
    const mails = await page.locator('main a[href^="mailto:"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(mails).toEqual([`mailto:contact@baromatch.fr?subject=${encodeURIComponent('Capitaine – ton club')}`, 'mailto:contact@baromatch.fr', 'mailto:contact@baromatch.fr']);
    await expect(page.locator('form')).toHaveCount(0);
    await expect(page.locator('script:not([type="application/ld+json"])')).toHaveCount(0);
  });

  test('ni « ! », ni mot d’alcool (le sous-bock, l’album de l’appli, mis à part), ni « Soir de Match »', async ({ page }) => {
    await page.goto(APPEL);
    const texte = normaliser(await page.evaluate(() => document.body.innerText));
    expect(texte).not.toContain('!');
    expect(texte).not.toMatch(/Soir de Match/i);
    const corps = normaliser(await page.locator('main').innerText()).replace(/sous-bock/g, '');
    expect(motDAlcool(corps)).toBeNull();
    expect(motDAlcool(`${await page.title()} ${await page.locator('meta[name="description"]').getAttribute('content')}`)).toBeNull();
  });

  test('le jour des stores : ce que la page dit de l’appli est dans appli.json, mot pour mot, et « npm run cadre » le réécrit', () => {
    const { phrases } = JSON.parse(lire('generateur/contenu/appli.json'));
    const siennes = phrases.filter((p) => p.pages.includes('capitaines.html'));
    expect(siennes.map((p) => p.fermee)).toEqual([
      'L’appli est en test sur iPhone et Android, et arrive bientôt sur les stores, d’abord à Paris.',
      '<p><strong>Quand l’appli ouvre,</strong> tu choisis le bar,',
    ]);
    const html = lire('capitaines.html');
    for (const p of siennes) expect(html.split(p.fermee).length - 1, p.nom).toBe(1);
  });

  test('une page française du site : son cadre, le plan du site, la liste des pages des tests communs', () => {
    expect(PAGES_DU_CADRE).toContainEqual({ fichier: 'capitaines.html', chemin: APPEL, action: true });
    expect(PAGES.filter((p) => p.chemin === APPEL)).toHaveLength(1);
    expect(lire('sitemap.xml')).toContain(`<url><loc>https://baromatch.fr${APPEL}</loc><lastmod>`);
    const html = lire('capitaines.html');
    expect(html).toMatch(/^<!doctype html>\n<html lang="fr" class="jour">/);
    expect(html.split('<!-- pied:debut -->').length - 1).toBe(1);
    expect(html.split('<!-- pied:fin -->').length - 1).toBe(1);
    expect(html).toContain(`<link rel="canonical" href="https://baromatch.fr${APPEL}">`);
  });
});

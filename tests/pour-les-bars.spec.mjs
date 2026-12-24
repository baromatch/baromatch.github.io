// La page « Pour les bars » (pour-les-bars.html) : ce qu’elle dit et dans quel ordre, ce qu’elle charge, ce qu’elle
// ne dit jamais, et comment elle se tient sans JavaScript, sur un petit écran ou sans animation. Le formulaire
// lui-même (ce qui part, chaque réponse du serveur) est vérifié par pour-les-bars-formulaire.spec.mjs. Le serveur
// est simulé (page.route) : aucun test n’écrit à l’API de production.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { AxeBuilder } from '@axe-core/playwright';
import { MARQUE } from './outils/marque.mjs';
import { PIED } from './outils/pied.mjs';
import { laPoliceEstLa, ralentirLaPolice } from './outils/attente.mjs';
import { arreterLHorloge } from './outils/horloge.mjs';
import { estPermis } from '../generateur/etat.mjs';
import { mesureDuSite, politiqueAvecLaMesure } from '../generateur/mesure.mjs';

const PAGE = '/pour-les-bars.html';
const ORIGINE = 'https://baromatch.fr';
const CANONIQUE = `${ORIGINE}${PAGE}`;
const API = 'https://api-production-8ce4.up.railway.app';
const ADRESSE = `${API}/api/public/bar-contact`;

// Le titre choisi par le fondateur (26 octobre 2026) : celui de l’onglet, de la carte de partage et de la FAQ balisée.
const TITRE = 'Les soirs de match, ton bar sur Baromatch — Pour les bars';
// L’image de partage : la devanture et son enseigne (22 décembre 2026) ; un nouveau nom de fichier, pour que les aperçus déjà vus se refassent.
const IMAGE_OG = '/img/og-bars-2026-12-23.jpg';
const DESCRIPTION = 'Baromatch montre ton bar aux fans qui cherchent où regarder le match et garde leurs places. Gratuit pendant le lancement. Propose ton bar.';
const IMAGE_OG_ALT = 'La devanture d’un bar en carton, la nuit : la salle est allumée, « Ton bar » est écrit sur l’enseigne. À côté : « Ton bar, un soir de match. Sache qui vient avant le coup d’envoi. »';
// Le style du premier écran, en ligne dans la tête : la politique ne l’autorise que par son empreinte.
const SOURCE = readFileSync('pour-les-bars.html', 'utf8');
const PREMIER_ECRAN = SOURCE.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
const EMPREINTE = `'sha256-${createHash('sha256').update(PREMIER_ECRAN).digest('base64')}'`;
// La politique de la page (la balise de la tête renvoie ici), règle par règle :
// - script-src 'self' : aucun script en ligne (d’où pour-les-bars-amorce.js) ;
// - style-src : l’empreinte du style de la tête (EMPREINTE, au-dessus : un style retouché, et ce test donne la nouvelle) ;
// - img-src 'self' : les écrans de démonstration, sur le site ; aucune image d’ailleurs, aucune source data: ;
// - connect-src : 'self' (Lighthouse y lit /robots.txt) et l’API, seul hôte à qui la page écrit (ADRESSE de
//   pour-les-bars.js), pour la seule demande d’un bar ;
// - form-action 'none' : seul le script envoie le formulaire ; base-uri et object-src : rien.
// Quand marque.json active la mesure d’audience, la page charge aussi /mesure.js, et connect-src admet son compte.
const MESURE = mesureDuSite();
const POLITIQUE = politiqueAvecLaMesure(`default-src 'self'; script-src 'self'; style-src 'self' ${EMPREINTE}; img-src 'self'; font-src 'self'; `
  + "connect-src 'self' https://api-production-8ce4.up.railway.app; base-uri 'none'; object-src 'none'; form-action 'none'", MESURE);

// Les conditions des premiers bars, mot pour mot comme le fondateur les a écrites (26 octobre 2026) : en entier en tête
// de « Combien ça coûte ? », reprises sans rien y ajouter dans « Je m’engage pour combien de temps ? », et leur première
// phrase sous le bouton (le titre tient sur trois lignes au téléphone : la phrase du prix reste dans le premier écran).
const CONDITIONS = 'Gratuit pendant le lancement, sans engagement. Aucun paiement tant que tu n’as pas accepté un tarif, et tu arrêtes quand tu veux.';
const CONDITIONS_COURTES = 'Gratuit pendant le lancement, sans engagement.';
const COMBIEN = 'Pour ton bar : gratuit pendant le lancement, sans engagement. Aucun paiement tant que tu n’as pas accepté un tarif, et tu arrêtes quand tu veux. Pour tes clients, Baromatch est gratuit : ce qu’ils prennent au bar, ils le paient au bar.';
// « Le tarif est à préciser », « tarif à préciser » : ce que la page disait avant ces conditions.
const TARIF_A_PRECISER = /tarif\s+(?:est\s+)?à\s+préciser/i;

// La loi Evin : la mention sanitaire, citée une fois, sous l’explication de l’offre du soir ; aucun mot d’alcool ailleurs.
const MENTION = 'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.';
const ALCOOL = /\b(alcool\w*|bières?|pintes?|demis?|vins?|cocktails?|apéros?|apéritifs?|spiritueux|whisky|vodka|rhum|champagne|happy hours?|shots?)\b/i;

const SAISIE = {
  '#demande-bar': 'Le Zinc des Amis',
  '#demande-ville': 'Paris',
  '#demande-nom': 'Camille Martin',
  '#demande-email': 'camille@lezinc.fr',
};

const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();
const fois = (texte, morceau) => texte.split(morceau).length - 1;

// Le serveur simulé : 201 par défaut, ou la réponse donnée ; 'silence' ne répond jamais.
const simulerServeur = (page, reponse = { status: 201, json: { ok: true } }) => page.route(ADRESSE, (route) => {
  if (reponse === 'silence') return undefined;
  return route.fulfill({
    status: reponse.status,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify(reponse.json ?? {}),
  });
});

// Le reste de la page arrive après le premier écran (pour-les-bars-amorce.js) : pour-les-bars.css et le script du
// formulaire partent ensemble, et le formulaire s’affiche dès que son script a tourné, sans attendre la feuille.
// `formulaireAffiche` dit seulement « le script a tourné » ; `pret` attend aussi la feuille appliquée : un test qui lit
// la mise en page sous le premier écran attend `pret`.
const formulaireAffiche = (page) => expect(page.locator('#demande')).toBeVisible();
const feuilleAppliquee = (page) => expect.poll(() => page.evaluate(() => [...document.styleSheets]
  .some((feuille) => feuille.href?.endsWith('/pour-les-bars.css')))).toBe(true);
async function pret(page) {
  await formulaireAffiche(page);
  await feuilleAppliquee(page);
}

// Amène chaque image paresseuse affichée à l’écran, une à une, et attend qu’elle soit chargée (pas de minuterie à
// deviner : c’est l’image qui dit qu’elle est là), puis remonte. Une image cachée à cette largeur n’est pas touchée.
async function parcourir(page) {
  // Les écrans de la porte et de la Console entrent dans la page à leur approche : eux d’abord, la liste des images est alors finie.
  await page.locator('#outils').scrollIntoViewIfNeeded();
  await expect(page.locator('.outil__ecran img')).toHaveCount(4);
  for (const image of await page.locator('main img[loading="lazy"]').all()) {
    if (!(await image.isVisible())) continue;
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((i) => i.complete && i.naturalWidth > 0), { timeout: 10_000 }).toBe(true);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => [...document.images]
    .filter((image) => image.getClientRects().length > 0)
    .every((image) => image.complete)), { timeout: 10_000 }).toBe(true);
}

// Remplit la demande, case cochée, et l’envoie une fois le formulaire affiché depuis 3 s (horloge simulée), sauf
// { attendre: false }.
async function envoyerUneDemande(page, saisie = SAISIE, { attendre = true } = {}) {
  for (const [champ, valeur] of Object.entries(saisie)) await page.fill(champ, valeur);
  await page.check('#demande-accord');
  if (attendre) await page.clock.fastForward(3000);
  await page.click('#demande-envoyer');
}

test.describe('ce que la page dit', () => {
  test('la tête : titre, description, adresse canonique, carte de partage, feuilles de style et police', async ({ page }) => {
    await page.goto(PAGE);
    await pret(page);
    const tete = await page.evaluate(() => {
      const contenu = (selecteur) => [...document.querySelectorAll(selecteur)].map((e) => e.getAttribute('content'));
      return {
        titre: document.title,
        description: contenu('meta[name="description"]'),
        robots: contenu('meta[name="robots"]'),
        canonique: [...document.querySelectorAll('link[rel="canonical"]')].map((l) => l.getAttribute('href')),
        ogTitre: contenu('meta[property="og:title"]'),
        ogDescription: contenu('meta[property="og:description"]'),
        ogUrl: contenu('meta[property="og:url"]'),
        ogImage: contenu('meta[property="og:image"]'),
        ogImageAlt: contenu('meta[property="og:image:alt"]'),
        twitter: [...contenu('meta[name="twitter:card"]'), ...contenu('meta[name="twitter:site"]')],
        feuilles: [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href')),
        police: [...document.querySelectorAll('link[rel="preload"][as="font"]')].map((l) => [l.getAttribute('href'), l.getAttribute('as')]),
      };
    });
    expect(tete).toEqual({
      titre: TITRE,
      description: [DESCRIPTION],
      robots: ['max-image-preview:large'],
      canonique: [CANONIQUE],
      ogTitre: [TITRE],
      ogDescription: [DESCRIPTION],
      ogUrl: [CANONIQUE],
      ogImage: [`${ORIGINE}${IMAGE_OG}`],
      ogImageAlt: [IMAGE_OG_ALT],
      twitter: ['summary_large_image', '@baromatchapp'],
      feuilles: ['/styles.css', '/carton.css', '/pour-les-bars.css'],
      police: [['/fonts/bricolage-grotesque.woff2', 'font']],
    });
    // La feuille de la page n’est chargée que par elle.
    const autres = readdirSync('.').filter((f) => f.endsWith('.html') && f !== 'pour-les-bars.html');
    expect(autres.filter((f) => readFileSync(f, 'utf8').includes('pour-les-bars.css'))).toEqual([]);
  });

  test('un seul titre h1, ce que le bar gagne ; juste après, ce que c’est : une appli, le foot, son bar', async ({ page }) => {
    await page.goto(PAGE);
    const titres = await page.locator('h1').allTextContents();
    expect(titres).toHaveLength(1);
    // Le gain d’abord (22 décembre 2026), sur deux lignes ; puis ce que c’est, que rien ne disait au premier écran d’un téléphone.
    expect(await page.locator('h1 > span').allTextContents()).toEqual(['Sache qui vient', 'avant le coup d’envoi.']);
    const suite = await page.evaluate(() => [...document.querySelectorAll('main :is(h1, p)')].slice(0, 2).map((e) => [e.tagName, e.textContent]));
    expect(suite).toEqual([['H1', 'Sache qui vient avant le coup d’envoi.'], ['P', 'L’appli où les fans de foot trouveront ton bar.']]);
    expect(suite[1][1]).toMatch(/\bbar\b/i);
    expect(suite[1][1]).toMatch(/\bappli\b/i);
    expect(suite[1][1]).toMatch(/\bfoot\b/i);
    // L’ancien titre ne se lit plus nulle part : ni l’onglet, ni la carte de partage, ni la FAQ balisée. Sa nouvelle
    // image est dans le dépôt.
    expect(await page.content()).not.toContain('Remplis ton bar');
    expect(existsSync(IMAGE_OG.slice(1)), IMAGE_OG).toBe(true);
  });

  // Depuis le 22 décembre 2026 (« Carton, sous la lampe »), la page se lit comme une visite : dehors, la devanture ; dedans, la
  // salle ; ce qu’on a en main ; la peur du fan qui ne vient pas ; ce qu’on peut prendre aujourd’hui (le kit) ; puis le
  // papier : les conditions, pour démarrer, les questions ; et son enseigne, au-dessus du formulaire.
  test('les sections dans l’ordre : la devanture, la salle, la porte et la Console, le fan absent, le kit, les conditions, pour démarrer, les questions, le formulaire', async ({ page }) => {
    await page.goto(PAGE);
    const sections = await page.$$eval('main section', (liste) => liste.map((s) => ({
      id: s.id,
      nom: s.getAttribute('aria-labelledby'),
      titre: s.querySelector('h1, h2').textContent.replace(/\s+/g, ' ').trim(),
      premier: s.querySelector('h1, h2').id,
    })));
    expect(sections.map((s) => [s.titre, s.id])).toEqual([
      ['Sache qui vient avant le coup d’envoi.', ''],
      ['Un soir de match dans ton bar', 'veillee'],
      ['Un téléphone à la porte, un écran pour le reste.', 'outils'],
      ['Et si un fan ne vient pas ?', 'absent'],
      ['Ton kit du soir de match', 'kit'],
      ['Les conditions', ''],
      ['Pour démarrer', 'comment'],
      ['Les questions des bars', ''],
      ['Propose ton bar', 'proposer'],
    ]);
    // Chaque section porte le nom de son titre.
    expect(sections.filter((s) => s.nom !== s.premier)).toEqual([]);
    // La porte et la Console, sous leur nom : l’accueil y renvoie avec ces mots (« Voir la porte et la Console »).
    expect(await page.locator('#outils h3').allTextContents()).toEqual(['La porte', 'La Console']);
    // Rien n’est raconté deux fois : une seule soirée heure par heure, un seul endroit pour le fan absent.
    await expect(page.locator('.heures')).toHaveCount(1);
    expect(fois(normaliser(await page.locator('main').textContent()), 'l’Historique compte l’absent')).toBe(1);
    await expect(page.locator('main > section').first().locator('h1')).toHaveCount(1);
  });

  test('l’en-tête et le pied de page du site, « Pour les bars » marqué comme la page en cours', async ({ page }) => {
    await page.goto(PAGE);
    // Le menu des quatre entrées, « Pour les bars » marqué ; pas de « Préviens-moi » : l’action de la page est
    // « Proposer mon bar ».
    const liens = await page.$$eval('.entete a', (a) => a.map((l) => [l.getAttribute('href'), l.textContent.trim(), l.getAttribute('aria-current')]));
    expect(liens).toEqual([
      ['/', '', null],
      ['/ce-soir/', 'Ce soir', null],
      ['/matchs/', 'La semaine', null],
      ['/pour-les-bars.html', 'Pour les bars', 'page'],
      ['/a-propos.html', 'À propos', null],
    ]);
    // Le pied de page est celui des autres pages (tests/pages-de-texte.spec.mjs le vérifie mot pour mot) : les CGU
    // nommées, et « Supprimer mon compte » après « Confidentialité ». « Proposer mon bar » y mène au formulaire.
    const pied = await page.$$eval('.pied a', (a) => a.map((l) => [l.getAttribute('href'), l.textContent.replace(/\s+/g, ' ').trim()]));
    expect(pied).toEqual(PIED);
    expect(pied).toContainEqual(['/pour-les-bars.html#proposer', 'Proposer mon bar']);
    await expect(page.locator('#proposer')).toHaveCount(1);
  });


  test('les données structurées : le fil d’Ariane et la FAQ, qui répète mot pour mot chaque question de la page, rien d’autre', async ({ page }) => {
    await page.goto(PAGE);
    const blocs = (await page.$$eval('script[type="application/ld+json"]', (s) => s.map((e) => e.textContent))).map((t) => JSON.parse(t));
    const noeuds = blocs.flatMap((bloc) => bloc['@graph'] ?? [bloc]);
    expect(noeuds.map((n) => n['@type'])).toEqual(['BreadcrumbList', 'FAQPage']);
    const [fil, faq] = noeuds;
    expect(fil.itemListElement.map(({ position, name, item }) => ({ position, name, item }))).toEqual([
      { position: 1, name: 'Accueil', item: `${ORIGINE}/` },
      { position: 2, name: 'Pour les bars', item: CANONIQUE },
    ]);
    expect(faq.url).toBe(CANONIQUE);
    expect(faq.name).toBe(TITRE);
    // Les questions que la page montre : celle qu’elle imprime en grand (le fan qui ne vient pas), puis celles qui s’ouvrent.
    const visibles = await page.evaluate(() => [
      { question: document.querySelector('#titre-absent').textContent, reponse: document.querySelector('.absent__reponse').textContent },
      ...[...document.querySelectorAll('.questions details')].map((details) => ({
        question: details.querySelector('summary').textContent,
        reponse: [...details.children].filter((e) => e.tagName !== 'SUMMARY').map((e) => e.textContent).join(' '),
      })),
    ]);
    expect(visibles).toHaveLength(6);
    const espaces = (texte) => texte.replace(/[ \t\r\n]+/g, ' ').trim();
    expect(faq.mainEntity.map((q) => [q['@type'], q.acceptedAnswer['@type'], espaces(q.name), espaces(q.acceptedAnswer.text)]))
      .toEqual(visibles.map((v) => ['Question', 'Answer', espaces(v.question), espaces(v.reponse)]));
  });

  // Un seul endroit explique l’offre du soir, la question « Je peux mettre une offre sur une boisson ? » : il cite la mention en
  // entier ; aucun autre texte ne parle d’alcool, ni sur la page, ni hors de la vue.
  test('la mention sanitaire, en entier, dans la réponse sur les offres ; aucun mot d’alcool ailleurs, même hors de la vue', async ({ page }) => {
    await page.goto(PAGE);
    const lu = await page.evaluate(() => {
      const offre = (racine) => [...racine.querySelectorAll('.questions details')].filter((d) => /offre sur une boisson/.test(d.querySelector('summary').textContent));
      const corps = document.body.cloneNode(true);
      const reponses = offre(corps).map((d) => d.querySelector('p').textContent);
      offre(corps).forEach((d) => d.remove());
      const attributs = [...document.querySelectorAll('[alt], [aria-label], [title], [data-max], meta[content]')]
        .map((e) => ['alt', 'aria-label', 'title', 'data-max', 'content'].map((a) => e.getAttribute(a)).filter(Boolean).join(' '));
      const questions = [...document.querySelectorAll('script[type="application/ld+json"]')]
        .flatMap((s) => JSON.parse(s.textContent)['@graph'] ?? []).flatMap((n) => n.mainEntity ?? []);
      const autresQuestions = questions.filter((q) => !/offre sur une boisson/.test(q.name)).map((q) => `${q.name} ${q.acceptedAnswer.text}`);
      const questionOffre = questions.filter((q) => /offre sur une boisson/.test(q.name)).map((q) => q.acceptedAnswer.text);
      return { tout: document.body.textContent, reponses, reste: corps.textContent, questionOffre,
        ailleurs: [document.title, ...attributs, ...autresQuestions].join(' ') };
    });
    expect(fois(normaliser(lu.tout), MENTION)).toBe(1);
    expect(lu.reponses).toHaveLength(1);
    expect(normaliser(lu.reponses[0])).toContain(MENTION);
    expect(lu.questionOffre.map(normaliser)).toEqual([normaliser(lu.reponses[0])]);
    // Aucun exemple de boisson dans la réponse : le mot « alcool » seul, pour dire quand la mention s’affiche.
    expect(normaliser(lu.reponses[0]).replace(/alcool/gi, '').match(ALCOOL)).toBeNull();
    expect(normaliser(lu.reste).match(ALCOOL)).toBeNull();
    expect(normaliser(lu.ailleurs).match(ALCOOL)).toBeNull();
  });

  test('aucun point d’exclamation, ni dans le texte ni dans ce que lit un lecteur d’écran', async ({ page }) => {
    await page.goto(PAGE);
    const textes = await page.evaluate(() => [
      document.title,
      document.body.textContent,
      ...[...document.querySelectorAll('[alt], [aria-label], meta[content]')].map((e) => e.getAttribute('alt') ?? e.getAttribute('aria-label') ?? e.getAttribute('content')),
    ]);
    expect(textes.filter((t) => t.includes('!'))).toEqual([]);
  });

  test('le bord de chaque champ se voit sur la carte du formulaire : 3:1 au moins (WCAG 1.4.11)', async ({ page }) => {
    await page.goto(PAGE);
    await pret(page);
    const couleurs = await page.evaluate(() => ({
      page: getComputedStyle(document.body).backgroundColor,
      carte: getComputedStyle(document.querySelector('.carte-formulaire')).backgroundColor,
      bords: [...document.querySelectorAll('#demande .panier__champ')].map((c) => getComputedStyle(c).borderTopColor),
    }));
    const lire = (css) => {
      const [r, v, b, a = 1] = css.match(/[\d.]+/g).map(Number);
      return { r, v, b, a };
    };
    const poser = (dessus, dessous) => ({
      r: dessus.r * dessus.a + dessous.r * (1 - dessus.a),
      v: dessus.v * dessus.a + dessous.v * (1 - dessus.a),
      b: dessus.b * dessus.a + dessous.b * (1 - dessus.a),
      a: 1,
    });
    const luminance = ({ r, v, b }) => [r, v, b]
      .map((c) => c / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((somme, c, i) => somme + c * [0.2126, 0.7152, 0.0722][i], 0);
    const rapport = (x, y) => {
      const [clair, sombre] = [luminance(x), luminance(y)].sort((m, n) => n - m);
      return (clair + 0.05) / (sombre + 0.05);
    };
    const carte = poser(lire(couleurs.carte), lire(couleurs.page));
    expect(couleurs.bords).toHaveLength(4);
    for (const bord of couleurs.bords) expect(rapport(poser(lire(bord), carte), carte), bord).toBeGreaterThanOrEqual(3);
  });

  // Au pouce, le lien e-mail sous le formulaire et le lien vers la page Confidentialité se touchent sur 44 px de haut,
  // et ce dernier n’est pas dans l’étiquette de la case (en visant la case, on ouvrirait la page).
  test('à 360 px, le lien e-mail sous le formulaire et celui de la page Confidentialité font 44 px de haut ; la case n’a plus de lien dans son étiquette', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(PAGE);
    await pret(page);
    await expect(page.locator('label[for="demande-accord"] a')).toHaveCount(0);
    await expect(page.locator('label[for="demande-accord"]')).toHaveText('J’ai lu comment Baromatch utilise ces informations pour me répondre.');
    const confidentialite = page.locator('#demande .formulaire__confidentialite a');
    await expect(confidentialite).toHaveAttribute('href', '/confidentialite.html#bars');
    await expect(confidentialite).toHaveText('Lire la page Confidentialité');
    for (const lien of [confidentialite, page.locator('.formulaire__ailleurs a[href="mailto:contact@baromatch.fr"]')]) {
      expect((await lien.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
  });

  test('le résumé des erreurs est un groupe, nommé par son titre', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('#demande-resume')).toHaveAttribute('role', 'group');
    await expect(page.locator('#demande-resume')).toHaveAttribute('aria-labelledby', 'demande-resume-titre');
  });
});

// Ce qu’un patron pressé cherche : l’état du service, le prix et l’Android se lisent là où on les cherche, les mots de
// la Console sont expliqués au premier emploi, et les réponses utiles ne sont pas fermées au bas de la page. Chaque
// phrase ne dit que ce qui est vrai aujourd’hui : rien n’est promis ni mesuré.
test.describe('ce qu’un patron pressé lit sans chercher', () => {
  const questions = (page) => page.$$eval('.questions details', (liste) => liste.map((d) => ({
    question: d.querySelector('summary').textContent.replace(/\s+/g, ' ').trim(),
    ouverte: d.open,
    reponse: d.querySelector('p').textContent.replace(/\s+/g, ' ').trim(),
  })));

  test('le premier écran, à 360 × 740 : la devanture, la valeur, le bouton et le prix, puis où en est Baromatch ; un seul bouton « Proposer mon bar », rien d’autre à toucher avant lui', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(PAGE);
    await page.waitForFunction(laPoliceEstLa);
    const ouverture = page.locator('.ouverture-bars');
    // Le gain en titre, puis ce que c’est (le jury, 22 décembre 2026 : « je me demande ce que c’est, et rien ne répond » ; le titre du
    // fondateur, « Les soirs de match, ton bar sur Baromatch », reste celui de l’onglet et de la feuille à laisser), ce que le bar ouvre, et le prix.
    await expect(ouverture.locator('h1')).toHaveText('Sache qui vient avant le coup d’envoi.');
    await expect(ouverture.locator('.ouverture-bars__valeur')).toHaveText('L’appli où les fans de foot trouveront ton bar.');
    await expect(ouverture.locator('.ouverture-bars__texte')).toHaveText('Ceux qui cherchent où voir le match garderont leur place dans l’appli. Toi, tu choisis combien tu en ouvres.');
    await expect(ouverture.locator('.ouverture-bars__prix')).toHaveText(CONDITIONS_COURTES);
    // Tant que l’appli n’est pas ouverte (marque.json), la page dit que les fans ne réservent pas encore. Le jour où
    // l’appli ouvre, ce test échoue tant que la ligne n’a pas changé : la page ne dit jamais « pas encore » d’une appli ouverte.
    expect(MARQUE.appli.ouverte, 'l’appli est ouverte : réécrire la ligne « Les fans ne réservent pas encore » de pour-les-bars.html').toBe(false);
    await expect(ouverture.locator('.ouverture-bars__etat')).toHaveText('Les fans ne réservent pas encore : on prépare l’ouverture avec les premiers bars.');
    // Un seul « Proposer mon bar » dans la page (le bandeau le reprend quand il est parti), et la première chose qu’on touche
    // dans l’ouverture ; après lui, l’affiche gratuite (ce qu’un bar peut prendre sans rien nous confier), notre adresse, la page en anglais.
    const bouton = page.locator('main a[href="#proposer"]');
    await expect(bouton).toHaveCount(1);
    await expect(bouton).toHaveText('Proposer mon bar');
    expect(await ouverture.locator('a, button').evaluateAll((l) => l.map((a) => a.getAttribute('href')))).toEqual(['#proposer', '/matchs/affiche/', 'mailto:contact@baromatch.fr', '/en/for-bars/']);
    await expect(ouverture.locator('.ouverture-bars__affiche')).toHaveText('Affiche gratuite pour ton comptoir, sans compte');
    await expect(ouverture.locator('.ouverture-bars__question')).toHaveText('Une question d’abord ? contact@baromatch.fr');
    // Tout ça sans défiler : la devanture entière, la valeur, le bouton, l’affiche, le prix et ce qui se passe s’il change.
    for (const element of [ouverture.locator('h1'), ouverture.locator('.devanture'), ouverture.locator('.ouverture-bars__valeur'), bouton, ouverture.locator('.ouverture-bars__affiche'), ouverture.locator('.ouverture-bars__prix'), ouverture.locator('.ouverture-bars__confiance small')]) await expect(element).toBeInViewport({ ratio: 0.99 });
    // Plus de lien du fan égaré, ni de pastilles : une seule navigation, celle de l’en-tête.
    await expect(ouverture.locator('a[href="/#attente"]')).toHaveCount(0);
    expect(await page.locator('nav').count()).toBe(await page.locator('header nav, footer nav').count());
    await expect(ouverture).not.toContainText('Premiers bars à Paris');
  });

  test('la devanture : son image dit ce qu’elle montre, « Ton bar » est imprimé dessus (muet pour un lecteur d’écran), et rien n’y nomme un vrai bar', async ({ page }) => {
    await page.goto(PAGE);
    const devanture = page.locator('.ouverture-bars .devanture');
    const image = devanture.locator('img');
    expect(await image.getAttribute('alt')).toMatch(/^La devanture d’un bar en carton, la nuit.*«\u00a0Ton bar\u00a0»\.$/);
    expect(await image.evaluate(async (i) => { await i.decode(); return [i.naturalWidth > 0, i.width > 0 && i.height > 0]; })).toEqual([true, true]);
    await expect(devanture.locator('svg text')).toHaveText('Ton bar');
    await expect(devanture.locator('svg')).toHaveAttribute('aria-hidden', 'true');
    // L’encre se multiplie sur le carton : la photo garde son grain et sa lumière.
    await expect(devanture.locator('svg')).toHaveCSS('mix-blend-mode', 'multiply');
  });

  // Sur un iPhone (393 × 659 de page, sous la barre du navigateur), un Pixel 7 (412 × 839) et un Android de 360 px
  // (360 × 640, sous les barres de Chrome), « Gratuit pendant le lancement, sans engagement. » se lit sans défiler (sous
  // la ligne d’état, elle commençait à 702 px), et le bouton « Proposer mon bar » est entier dans le premier écran (le
  // prix remonté l’avait poussé de 13 px sous le bas de l’iPhone ; le menu sous le logo, de 6 px sous celui d’Android).
  for (const [appareil, largeur, hauteur] of [['un iPhone', 393, 659], ['un Pixel 7', 412, 839], ['un Android de 360 px', 360, 640]]) {
    test(`à ${largeur} × ${hauteur}, comme ${appareil} : « Gratuit pendant le lancement, sans engagement. » en gras et le bouton « Proposer mon bar » dans le premier écran`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto(PAGE);
      await page.waitForFunction(laPoliceEstLa);
      await expect(page.locator('.ouverture-bars__prix')).toHaveText(CONDITIONS_COURTES);
      await expect(page.locator('.ouverture-bars__prix')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('.ouverture-bars .actions .capsule')).toBeInViewport({ ratio: 1 });
      // Le prix va jusqu’au bout de sa phrase, dans le même écran : les mots des conditions, plus bas, à la lettre.
      const suite = page.locator('.ouverture-bars__confiance small');
      await expect(suite).toBeInViewport({ ratio: 1 });
      await expect(suite).toHaveText(await page.locator('.conditions__liste li').first().locator('p').innerText());
      // Le prix se voit : la couleur du texte (blanc sur la nuit, jamais l’ambre), en gras, d’au moins 15 px (sous le bouton, avec « Réponse sous 48 h » et « Rien sans ton accord écrit »).
      const prix = await page.locator('.ouverture-bars__prix').evaluate((p) => {
        const style = getComputedStyle(p);
        return { couleur: style.color, gras: Number(style.fontWeight) >= 600, taille: parseFloat(style.fontSize) >= 15 };
      });
      expect(prix).toEqual({ couleur: 'rgb(247, 247, 249)', gras: true, taille: true });
    });
  }

  // Le titre tient sur deux lignes, à chaque largeur : chacune à la largeur de sa colonne, la seconde un peu plus petite (sa taille
  // suit la colonne, en cqi). La police de secours coupe le titre au même endroit (tests/pour-les-bars-jour.spec.mjs : rien ne bouge).
  const DEUX_LIGNES = ['Sache qui vient', 'avant le coup d’envoi.'];
  for (const [largeur, lignes, taille] of [
    [320, DEUX_LIGNES], [360, DEUX_LIGNES], [390, DEUX_LIGNES], [768, DEUX_LIGNES],
    [1024, DEUX_LIGNES], [1100, DEUX_LIGNES], [1280, DEUX_LIGNES], [1440, DEUX_LIGNES], [1920, DEUX_LIGNES],
  ]) {
    test(`à ${largeur} px, le titre tient sur ${lignes.length} lignes : « ${lignes.join(' / ')} »`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto(PAGE);
      await page.waitForFunction(laPoliceEstLa);
      // Chaque mot rejoint la ligne du mot d’avant s’il a le même haut, sinon il en commence une.
      const titre = await page.locator('h1').evaluate((h1) => {
        const rangees = [];
        for (const span of h1.querySelectorAll('span')) {
          let haut = null;
          for (const mot of span.firstChild.data.matchAll(/\S+/g)) {
            const morceau = document.createRange();
            morceau.setStart(span.firstChild, mot.index);
            morceau.setEnd(span.firstChild, mot.index + mot[0].length);
            const y = Math.round(morceau.getBoundingClientRect().top);
            if (y === haut) rangees[rangees.length - 1] += ` ${mot[0]}`;
            else rangees.push(mot[0]);
            haut = y;
          }
        }
        return { rangees, taille: getComputedStyle(h1).fontSize, deborde: h1.scrollWidth > h1.clientWidth + 1 };
      });
      expect(titre.rangees).toEqual(lignes);
      if (taille) expect(titre.taille).toBe(taille);
      expect(titre.deborde, 'le titre dépasse sa colonne').toBe(false);
    });
  }

  // Cinq questions qui s’ouvrent. Celle du fan qui ne vient pas (T-7) est imprimée en grand, plus haut, et une seule fois ; le prix
  // est dans le premier écran, dans le bandeau et en tête des conditions : c’est l’objection à laquelle rien d’autre ne répond
  // (« Mes clients doivent télécharger une appli ? ») qui est ouverte d’emblée.
  test('les questions : cinq, « Mes clients doivent télécharger une appli ? » d’abord et ouverte ; le prix, la porte, l’offre du soir et les données répondus ; le fan absent, en grand, plus haut', async ({ page }) => {
    await page.goto(PAGE);
    const lues = await questions(page);
    expect(lues.map((q) => q.question)).toEqual([
      'Mes clients doivent télécharger une appli ?',
      'Combien ça coûte ?',
      'De quoi j’ai besoin ?',
      'Je peux mettre une offre sur une boisson ?',
      'Que deviennent les données ?',
    ]);
    expect(lues.filter((q) => q.ouverte).map((q) => q.question)).toEqual(['Mes clients doivent télécharger une appli ?']);
    await expect(page.locator('.questions details').first().locator('p')).toBeVisible();
    // Chaque question se touche du doigt, sur toute sa ligne ; son signe est dessiné, jamais le triangle du navigateur.
    for (const h of await page.locator('.questions summary').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(44);
    expect(await page.locator('.questions summary').evaluateAll((l) => l.map((e) => getComputedStyle(e).listStyleType))).toEqual(Array(5).fill('none'));
    const reponse = (debut) => lues.find((q) => q.question.startsWith(debut)).reponse;
    expect(reponse('Combien')).toBe(COMBIEN);
    expect(reponse('Mes clients')).toMatch(/^Pour garder une place, oui : l’appli Baromatch, gratuite, sur iPhone et Android, bientôt sur l’App Store et Google Play\. Pour entrer, non : /);
    // Le fan qui ne vient pas : ce que le bar règle, ce qui arrive à la place, ce que l’Historique en fait. La page À propos dit la
    // même règle : la place est libérée à l’heure que le bar a fixée.
    await expect(page.locator('#titre-absent')).toHaveText('Et si un fan ne vient pas ?');
    await expect(page.locator('.absent__reponse')).toHaveText('Tu fixes jusqu’à quand une place est gardée : 30 minutes avant le match, au coup d’envoi, 15 ou 30 minutes après. À cette heure, une place dont l’arrivée n’est pas validée est libérée, et l’Historique compte l’absent.');
    expect(await page.evaluate(async () => (await (await fetch('/a-propos.html')).text()).replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')))
      .toContain('Une place gardée pour quelqu’un qui ne vient pas est libérée à l’heure que le bar a fixée.');
    // La porte : l’appli sur un téléphone, ou la page Scan de la Console, pour le seul patron ; ni lien vers un store, ni date.
    expect(reponse('De quoi')).toMatch(/^Pour la porte, l’appli Baromatch sur un téléphone, iPhone ou Android\./);
    expect(reponse('De quoi')).toContain('Sans l’appli, tu valides un pass depuis la page Scan de la Console, avec ton compte de patron, en tapant le code du fan.');
    expect(reponse('De quoi')).toContain('On t’explique comment installer l’appli quand on te répond.');
    expect(normaliser(await page.locator('main').textContent())).not.toMatch(/bientôt[^.]*\b(20\d\d|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\b/i);
    await expect(page.locator('a[href*="apps.apple.com"], a[href*="play.google.com"]')).toHaveCount(0);
    // Tant que la question n’est pas tranchée avec un avocat (loi Evin), la réponse ne dit pas « Oui » : elle dit ce
    // qu’est l’offre du soir, et la mention sanitaire sous une offre qui parle d’alcool. Pareil dans la FAQ balisée.
    const boisson = 'L’offre du soir est la tienne : c’est toi qui la décides et qui la sers. Tu écris un titre et un prix : les fans la voient sur la fiche de ton bar, dans l’appli. Sous une offre qui parle d’alcool, l’appli affiche « L’abus d’alcool est dangereux pour la santé, à consommer avec modération. »';
    expect(reponse('Je peux mettre')).toBe(boisson);
    expect(reponse('Je peux mettre')).not.toMatch(/^\s*Oui\b/i);
    const balisee = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph']
      .flatMap((n) => n.mainEntity ?? []).find((q) => q.name.startsWith('Je peux mettre')).acceptedAnswer.text);
    expect(balisee.replace(/\s+/g, ' ')).toBe(boisson);
    expect(reponse('Que deviennent')).toContain('tu ne vois jamais leur e-mail');
  });

  // Rien ne pousse à boire : une gratuité ne se lit jamais près d’une offre ou d’une boisson (le générateur du site ne
  // publie ni « Boisson gratuite » ni une offre à 0 €), ni sur la page, ni dans la FAQ balisée.
  test('aucun bloc de la page ni de la FAQ balisée ne met « 0 € » ou « gratuit » avec une offre ou une boisson', async ({ page }) => {
    await page.goto(PAGE);
    // Chaque bloc : un paragraphe, un point de liste, une question avec sa réponse, la carte « Ton offre du soir », et
    // chaque question de la FAQ balisée avec sa réponse.
    const blocs = await page.evaluate(() => [
      ...[...document.querySelectorAll('main p, main li, main details, main .conditions__liste li')].map((e) => e.textContent),
      ...JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph']
        .flatMap((n) => n.mainEntity ?? []).map((q) => `${q.name} ${q.acceptedAnswer.text}`),
    ]);
    const lus = blocs.map(normaliser);
    const fautifs = lus.filter((b) => /\boffres?\b|boissons?/i.test(b) && /\b0\s?€|gratuit|offert/i.test(b));
    expect(fautifs).toEqual([]);
    expect(lus.filter((b) => /boissons?/i.test(b)).length).toBeGreaterThan(1);
  });

  // Les conditions des premiers bars : sous le bouton, dans les pastilles, dans les deux questions et dans la FAQ
  // balisée, les mêmes mots. « Tarif à préciser » ne se lit plus nulle part : ni sur la page, ni dans ce que lisent un
  // lecteur d’écran, un aperçu de partage ou un moteur de recherche.
  test('les conditions des premiers bars, mot pour mot : sous le bouton, dans « Combien ça coûte ? » et dans la FAQ balisée ; « tarif à préciser » nulle part', async ({ page }) => {
    await page.goto(PAGE);
    expect(CONDITIONS.startsWith(CONDITIONS_COURTES)).toBe(true);
    await expect(page.locator('.ouverture-bars__prix')).toHaveText(CONDITIONS_COURTES);
    // En entier dans « Combien ça coûte ? », après « Pour ton bar : ».
    expect(COMBIEN.toLowerCase()).toContain(`pour ton bar : ${CONDITIONS.toLowerCase()} pour tes clients`);
    expect(normaliser(await page.locator('main').textContent()).toLowerCase()).toContain(CONDITIONS.toLowerCase());
    // La FAQ balisée dit les mêmes mots.
    const balisees = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap((s) => JSON.parse(s.textContent)['@graph'] ?? []).flatMap((n) => n.mainEntity ?? [])
      .map((q) => [q.name, q.acceptedAnswer.text]));
    const balisee = (question) => normaliser(balisees.find(([nom]) => normaliser(nom) === question)?.[1] ?? '');
    expect(balisee('Combien ça coûte ?')).toBe(COMBIEN);
    // Ce que tout le monde lit de la page : le texte, les attributs, la tête, les données structurées.
    const lu = await page.evaluate(() => [
      document.title,
      document.body.textContent,
      ...[...document.querySelectorAll('[alt], [aria-label], [title], meta[content]')]
        .map((e) => [e.getAttribute('alt'), e.getAttribute('aria-label'), e.getAttribute('title'), e.getAttribute('content')].filter(Boolean).join(' ')),
      ...[...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.stringify(JSON.parse(s.textContent))),
    ].join(' '));
    expect(normaliser(lu)).not.toMatch(TARIF_A_PRECISER);
  });

  // Ailleurs que sur cette page : les pages écrites à la main, leurs scripts, llms.txt. Les pages que le générateur
  // écrit (sa liste blanche) sont relues à leur source, dans tests/feuille-du-patron.spec.mjs.
  test('aucun fichier publié écrit à la main ne dit encore « tarif à préciser »', () => {
    const fichiers = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
      .split('\0')
      .filter((f) => /\.(?:html|js|txt|xml|json)$/.test(f) && !/^(?:docs|tests|generateur)\//.test(f) && !estPermis(f) && existsSync(f));
    expect(fichiers).toEqual(expect.arrayContaining(['pour-les-bars.html', 'pour-les-bars.js', 'index.html', 'presse.html', 'llms.txt']));
    expect(fichiers.filter((f) => TARIF_A_PRECISER.test(readFileSync(f, 'utf8').replace(/&nbsp;/g, ' ')))).toEqual([]);
  });

  // Un seul formulaire, et un seul « Proposer mon bar » dans la page : le bouton ambre du premier écran ; dès qu’il est parti, le
  // bandeau le reprend, ambre à son tour. Dans la salle, ni le « + » ni « Rejouer » ne sont ambre.
  test('« Proposer mon bar » : un seul bouton, ambre plein, en haut ; rien d’autre n’est ambre plein dans la page, hors les places de la salle', async ({ page }) => {
    await page.goto(PAGE);
    await pret(page);
    expect(await page.$$eval('main a[href="#proposer"]', (liens) => liens.map((a) => [a.closest('section').className.split(' ')[0], a.className, a.textContent.trim()])))
      .toEqual([['ouverture-bars', 'capsule', 'Proposer mon bar']]);
    // Le formulaire est là, à l’ancre du bouton.
    await expect(page.locator('#proposer #demande')).toHaveCount(1);
    const fonds = await page.$$eval('main :is(button, a, label, summary, input)', (cibles) => cibles.map((c) => getComputedStyle(c).backgroundColor));
    expect(fonds.filter((f) => f === 'rgb(255, 177, 61)')).toHaveLength(1);
  });

  test('dans les conditions, ce qui est vrai sur ce site : l’accord écrit du bar, et aucun bar qui paie pour passer devant ; le formulaire commence juste sous son délai', async ({ page }) => {
    await page.goto(PAGE);
    // Cinq phrases en grand, chacune avec son explication ; ce qui se dit ailleurs (le prix des clients, l’e-mail d’un fan,
    // l’offre du soir) n’y est pas redit.
    expect(await page.locator('.conditions__liste li').evaluateAll((l) => l.map((e) => e.textContent.replace(/\s+/g, ' ').trim()))).toEqual([
      'Gratuit pendant le lancement. Si ça devient payant, on te propose un tarif : tu acceptes, ou tu arrêtes.',
      'Sans engagement. Tu arrêtes quand tu veux.',
      'Tu choisis tes matchs et combien de places tu ouvres. Le reste de ta salle reste à toi.',
      'Rien sans ton accord. Sur ce site, ton bar n’apparaît qu’avec ton accord écrit.',
      'Aucun bar ne paie pour passer devant un autre. Sur ce site, les bars sont rangés par ville, par arrondissement, puis par nom. Comment on choisit les bars',
    ]);
    // À la porte, les deux façons d’entrer (22 décembre 2026) ; puis ce que le patron ne voit jamais, là et dans la question sur
    // les données.
    await expect(page.locator('#outils .outil--porte .outil__mots p')).toHaveText([
      'Deux façons de valider une place : le fan scanne le QR de ton bar, ou tu vises son pass. Sans l’appli, on entre comme d’habitude.',
      'Tu vois un pseudo et un nombre de personnes, jamais un e-mail.',
    ]);
    await expect(page.locator('.questions details', { hasText: 'Que deviennent les données' }).locator('p')).toContainText('tu ne vois jamais leur e-mail, et ton Historique ne garde que des totaux.');
    // La description ne promet pas ce que le produit ne fait pas encore : aucun bar n’apprend « qui a réservé » ; à la porte, un pseudo et un nombre.
    for (const balise of ['meta[name="description"]', 'meta[property="og:description"]']) {
      expect(await page.locator(balise).getAttribute('content'), balise).not.toMatch(/qui a réservé|te dit qui/);
    }
    const ordre = page.locator('.conditions__liste li', { hasText: 'Aucun bar ne paie' });
    await expect(ordre.locator('a')).toHaveAttribute('href', '/comment-on-choisit-les-bars.html');
    // Au-dessus du formulaire, rien qui le répète ou qui en éloigne : son titre et son délai.
    expect(await page.$$eval('#proposer .contact__intro > *', (e) => e.map((x) => x.tagName.toLowerCase()))).toEqual(['h2', 'p']);
    await expect(page.locator('#proposer .contact__intro a')).toHaveCount(0);
    // Les deux faits sont ceux de la page qui explique le choix des bars, avec la même limite, « sur ce site » : la page
    // des bars ne promet rien de plus, et rien sur l’ordre des bars dans l’appli.
    const choix = readFileSync('comment-on-choisit-les-bars.html', 'utf8');
    expect(choix).toContain('Il n’apparaît sur ce site qu’avec son accord écrit.');
    expect(choix).toContain('Sur ce site, les bars sont rangés par ville, par arrondissement, puis par nom. Aucun bar ne paie pour passer devant un autre.');
  });
});

// Le délai choisi par le fondateur (26 octobre 2026) : une personne répond à chaque demande sous 48 h. Il est dit avant
// le formulaire, redit dans « C’est envoyé. », toujours avec les mêmes mots. Rien d’autre n’est promis : ni le temps de mise en place, ni une date d’ouverture.
test.describe('le délai de réponse : sous 48 h', () => {
  const DELAI = 'sous 48 h';

  test('avant le formulaire : une personne lit chaque demande et répond sous 48 h', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('#proposer .contact__intro > .chapo').first())
      .toHaveText('Pas de compte à créer : une personne lit chaque demande et te répond sous 48 h.');
  });

  test('« C’est envoyé. » : la réponse sous 48 h à l’adresse tapée, et deux choses à faire en attendant, deux liens : l’affiche gratuite, la liste d’attente pour les habitués', async ({ page }) => {
    await simulerServeur(page);
    await page.clock.install();
    await page.goto(PAGE);
    await pret(page);
    await envoyerUneDemande(page);
    const merci = page.locator('#demande-envoyee');
    await expect(merci).toBeVisible();
    await expect(merci.locator('p')).toHaveText([
      `On te répond sous 48 h à ${SAISIE['#demande-email']}, par une personne. Pas d’e-mail automatique : c’est une personne qui te répond.`,
      // Rien ne prouve à la page que l’e-mail est arrivé : elle dit quoi faire si personne ne répond (le jury, 22 décembre 2026).
      'Rien reçu d’ici là ? Écris à contact@baromatch.fr.',
      'Une erreur dans l’adresse ? Envoie une nouvelle demande',
      'En attendant, imprime l’affiche gratuite des matchs de la semaine pour ton comptoir. Dis aussi à tes habitués de laisser leur e-mail pour être prévenus du lancement.',
    ]);
    // Notre adresse, puis des liens vers deux pages du site qui existent : l’affiche de la semaine, la liste d’attente de l’accueil.
    expect(await merci.locator('a').evaluateAll((liens) => liens.map((a) => [a.getAttribute('href'), a.textContent]))).toEqual([
      ['mailto:contact@baromatch.fr', 'contact@baromatch.fr'],
      ['/matchs/affiche/', 'imprime l’affiche gratuite des matchs de la semaine'],
      ['/#attente', 'laisser leur e-mail pour être prévenus du lancement'],
    ]);
    expect(existsSync('matchs/affiche/index.html')).toBe(true);
    expect(readFileSync('index.html', 'utf8')).toContain('id="attente"');
    // axe lit « C’est envoyé. » et ses liens dans tests/pour-les-bars-formulaire.spec.mjs, à 360 et 1280 px.
  });

  // Dans l’ouverture (un des quatre faits du haut), dans les conditions, avant le formulaire, dans « Comment je démarre » et dans « C’est envoyé. ».
  test('un seul délai, dit trois fois avec les mêmes mots (l’ouverture, le formulaire, « C’est envoyé. ») ; la FAQ balisée n’en promet pas d’autre', async ({ page }) => {
    await page.goto(PAGE);
    const texte = normaliser(await page.locator('main').textContent());
    expect(fois(texte, DELAI)).toBe(3);
    await expect(page.locator('.ouverture-bars__delai:not([lang="en"])')).toHaveText('Réponse sous 48 h, par une personne.');
    expect(texte).not.toMatch(/48\s*heures|deux jours|2 jours|24 h/i);
    const balisee = normaliser(await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')]
      .map((s) => JSON.stringify(JSON.parse(s.textContent))).join(' ')));
    expect(fois(balisee, DELAI)).toBe(0);
  });
});


test.describe('ce que la page charge', () => {
  test('au chargement, rien d’autre que le site ; la demande ne part qu’à l’envoi, vers le seul serveur Baromatch', async ({ page, baseURL }) => {
    const origines = [];
    page.on('request', (requete) => {
      if (!requete.url().startsWith('data:')) origines.push(new URL(requete.url()).origin);
    });
    await simulerServeur(page);
    await page.clock.install();
    await page.goto(PAGE);
    await parcourir(page);
    expect([...new Set(origines)]).toEqual([new URL(baseURL).origin]);
    await envoyerUneDemande(page);
    await expect(page.locator('#demande-envoyee')).toBeVisible();
    expect([...new Set(origines)]).toEqual([new URL(baseURL).origin, API]);
  });

  test('la politique de sécurité : exactement ce que la page utilise, aucune violation du chargement jusqu’à « C’est envoyé. », et elle bloque le reste', async ({ page }) => {
    await page.addInitScript(() => {
      window.violations = [];
      document.addEventListener('securitypolicyviolation', (e) => window.violations.push(`${e.violatedDirective} ${e.blockedURI}`));
    });
    await simulerServeur(page);
    await page.clock.install();
    await page.goto(PAGE);
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', POLITIQUE);
    await parcourir(page);
    for (const details of await page.locator('.questions summary').all()) await details.click();
    await envoyerUneDemande(page);
    await expect(page.locator('#demande-envoyee')).toBeVisible();
    expect(await page.evaluate(() => window.violations)).toEqual([]);

    // La politique est bien appliquée : une connexion vers un autre hôte est refusée, et signalée.
    await page.evaluate(() => fetch('https://exemple.invalid/').catch(() => null));
    await expect.poll(() => page.evaluate(() => window.violations)).toEqual([expect.stringMatching(/^connect-src https:\/\/exemple\.invalid/)]);
  });

  test('la politique laisse la page lire son propre site : Lighthouse y lit /robots.txt (audit SEO « robots.txt »)', async ({ page }) => {
    await page.addInitScript(() => {
      window.violations = [];
      document.addEventListener('securitypolicyviolation', (e) => window.violations.push(`${e.violatedDirective} ${e.blockedURI}`));
    });
    await page.goto(PAGE);
    expect(await page.evaluate(() => fetch('/robots.txt').then((r) => r.status, (e) => e.message))).toBe(200);
    expect(await page.evaluate(() => window.violations)).toEqual([]);
  });

  test('le HTML n’a ni attribut style, ni style en ligne autre que le premier écran (autorisé par son empreinte), ni script en ligne autre que les données structurées, ni gestionnaire d’événement', () => {
    expect(SOURCE.match(/<[^>]+\sstyle\s*=/gi)).toBeNull();
    expect(SOURCE.match(/<style[\s>]/gi)).toEqual(['<style>']);
    expect(SOURCE.indexOf('<style>')).toBeLessThan(SOURCE.indexOf('</head>'));
    const politique = SOURCE.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)[1];
    expect(politique, `style-src doit porter l’empreinte du premier écran : ${EMPREINTE}`).toContain(`style-src 'self' ${EMPREINTE};`);
    expect(SOURCE.match(/<[^>]+\son[a-z]+\s*=/gi)).toBeNull();
    const scripts = [...SOURCE.matchAll(/<script\b([^>]*)>/gi)].map(([, attributs]) => attributs.trim());
    expect(scripts.filter((a) => a !== 'type="application/ld+json"')).toEqual([
      ...(MESURE.active ? [`src="/mesure.js" data-mesure="${MESURE.adresse}" defer`] : []), 'src="/feuille.js" defer', 'src="/pour-les-bars-amorce.js" defer',
    ]);
  });
});

// Ce qui bloque le premier affichage sur un téléphone en 4G lente : le HTML, styles.css et la police. Le premier écran
// a ses règles dans la page ; pour-les-bars.css et le script du formulaire attendent qu’il soit affiché
// (pour-les-bars-amorce.js). Lighthouse mobile : 93–97 quand ils partaient avec le reste, 98–99 depuis.
test.describe('le premier écran d’abord', () => {
  // La part de chaque boîte qui est à l’écran (un conteneur peut grandir sous l’écran sans que rien ne bouge). La suite de la page n’en est
  // pas : elle attend la feuille, cachée (opacity 0, vérifié plus bas), et paraît d’un coup, à une place encore vide ; sur un très grand
  // écran, son début est sous le premier.
  // Chaque élément garde son numéro d’un relevé à l’autre (« #12 ») : une boîte se compare à elle-même.
  const boitesALEcran = (page) => page.evaluate(() => {
    window.numeros ??= new Map();
    return [...document.querySelectorAll('body *')]
      .filter((e) => !e.closest('main > :not(.scene, .contact)'))
      .map((e) => [e, e.getBoundingClientRect()])
      .filter(([, b]) => b.width > 0 && b.height > 0 && b.top < window.innerHeight && b.bottom > 0)
      .map(([e, b]) => {
        if (!window.numeros.has(e)) window.numeros.set(e, window.numeros.size);
        const haut = Math.max(b.top, 0);
        const bas = Math.min(b.bottom, window.innerHeight);
        return `#${window.numeros.get(e)} ${e.tagName.toLowerCase()}.${e.getAttribute('class') ?? ''} ${Math.round(b.left)},${Math.round(haut)} ${Math.round(b.width)}×${Math.round(bas - haut)}`;
      });
  });
  // Les boîtes qui ont bougé de plus de `tolerance` pixels entre deux relevés, ou qui sont entrées dans l’écran, ou sorties. Une seule
  // exception : au bord de l’écran, une boîte qui n’y montre qu’un pixel de plus que la tolérance peut y entrer ou en sortir sans que
  // rien ait bougé (à 412 × 823, l’étiquette de la case commence à 822,4 ou à 823,0 px selon l’arrondi du défilement).
  const bougees = (avant, apres, tolerance) => {
    const lire = (ligne) => { const [, numero, nom, ...boite] = ligne.match(/^#(\d+) (.*) (-?\d+),(-?\d+) (\d+)×(\d+)$/); return [numero, { ligne, nom, boite: boite.map(Number) }]; };
    const [a, b] = [new Map(avant.map(lire)), new Map(apres.map(lire))];
    return [...new Set([...a.keys(), ...b.keys()])].filter((n) => {
      const [x, y] = [a.get(n), b.get(n)];
      if (!x || !y) return (x ?? y).boite[3] > tolerance + 1;
      return x.nom !== y.nom || x.boite.some((v, j) => Math.abs(v - y.boite[j]) > tolerance);
    }).map((n) => `${a.get(n)?.ligne ?? 'absente'} → ${b.get(n)?.ligne ?? 'absente'}`);
  };
  test('témoin : une boîte qui bouge de 2 px, qui entre dans l’écran de 3 px ou qui en sort est vue ; un pixel au bord ne compte pas', () => {
    const repos = ['#1 p.a 16,100 300×40', '#2 p.b 16,820 300×2'];
    expect(bougees(repos, ['#1 p.a 16,101 300×40', '#2 p.b 16,820 300×2', '#3 p.c 16,822 300×1'], 1)).toEqual([]);
    expect(bougees(repos, ['#1 p.a 16,102 300×40', '#2 p.b 16,820 300×2'], 1)).toHaveLength(1);
    expect(bougees(repos, [...repos, '#3 p.c 16,820 300×3'], 1)).toEqual(['absente → #3 p.c 16,820 300×3']);
    expect(bougees(repos, [repos[1]], 1)).toEqual(['#1 p.a 16,100 300×40 → absente']);
  });
  // Retient une adresse jusqu’à ce qu’on la lâche.
  const retenir = async (page, motif) => {
    let lacher;
    const retenue = new Promise((resoudre) => { lacher = resoudre; });
    await page.route(motif, async (route) => { await retenue; await route.continue(); });
    return lacher;
  };
  // Note le moment où le formulaire apparaît (son script l’affiche en s’exécutant ; avant, l’amorce lui garde sa place,
  // invisible), et ceux où l’amorce ajoute la feuille et le script à la page (leur demande part à ce moment).
  const suivreLeFormulaire = (page) => page.addInitScript(() => {
    window.formulaireAffiche = null;
    window.ajoutes = {};
    new MutationObserver(() => {
      for (const [nom, selecteur] of [['feuille', 'link[href="/pour-les-bars.css"]'], ['script', 'script[src="/pour-les-bars.js"]']]) {
        if (!window.ajoutes[nom] && document.querySelector(selecteur)) window.ajoutes[nom] = performance.now();
      }
      const formulaire = document.getElementById('demande');
      if (!formulaire || formulaire.hidden || formulaire.hasAttribute('data-attente') || window.formulaireAffiche) return;
      window.formulaireAffiche = { moment: performance.now() };
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'data-attente'] });
  });
  const moments = (page) => page.evaluate(() => {
    const entree = (chemin) => performance.getEntriesByType('resource').find((r) => new URL(r.name).pathname === chemin);
    return {
      affichage: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
      feuille: entree('/pour-les-bars.css')?.startTime ?? null,
      feuilleArrivee: entree('/pour-les-bars.css')?.responseEnd ?? null,
      script: entree('/pour-les-bars.js')?.startTime ?? null,
      fin: performance.getEntriesByType('navigation')[0].loadEventStart,
      formulaire: window.formulaireAffiche,
      ajoutes: window.ajoutes,
    };
  });

  test('dans la tête, deux feuilles bloquent (styles.css et carton.css, la matière des pages) ; pour-les-bars.css n’y est que pour qui n’a pas JavaScript, et le HTML compressé arrive en deux allers-retours', () => {
    const tete = SOURCE.slice(0, SOURCE.indexOf('</head>'));
    const sansNoscript = tete.replace(/<noscript>[\s\S]*?<\/noscript>/g, '');
    expect([...sansNoscript.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)].map(([lien]) => lien)).toEqual(['<link rel="stylesheet" href="/styles.css">', '<link rel="stylesheet" href="/carton.css">']);
    expect([...tete.matchAll(/<noscript>([\s\S]*?)<\/noscript>/g)].map(([, contenu]) => contenu)).toEqual(['<link rel="stylesheet" href="/pour-les-bars.css">']);
    expect(SOURCE.slice(SOURCE.indexOf('</head>')).match(/<link\b/g)).toBeNull();
    // Le HTML est la première chose qu’attend le téléphone. GitHub Pages le sert compressé en gzip, et Lighthouse se
    // mesure ainsi depuis le 30 octobre 2026 (avant, le serveur local le servait tel quel, et la règle était de 73 000
    // octets bruts). La 4G lente simulée lui laisse 14 600 octets au premier aller-retour, puis 29 200 : au-delà de
    // 43 800 octets compressés, un aller-retour de plus avant de demander quoi que ce soit (+150 ms sur le premier
    // affichage comme sur le LCP, un point de moins). Mesuré le 31 octobre 2026 : 22,2 Ko compressés (87,7 Ko bruts,
    // avec le pied de page rangé et les insignes de ses clubs) ; 18,6 Ko compressés (72,7 Ko bruts) avant la navigation.
    expect(gzipSync(Buffer.from(SOURCE)).length, 'pour-les-bars.html, compressé : 40 000 octets au plus. Pour ajouter du texte, faire de la '
      + 'place dans la page : un commentaire HTML, un SVG répété (un <symbol> dans les définitions cachées et des <use>), '
      + 'une règle du style de la tête qui ne sert pas au premier écran (elle va dans pour-les-bars.css)').toBeLessThanOrEqual(40000);
    // Et 73 000 octets bruts au plus, comme la page en anglais (62 500 le 22 décembre 2026 ; 72 142 la veille).
    expect(Buffer.byteLength(SOURCE)).toBeLessThan(73_000);
  });

  // Le formulaire au repos a toutes ses règles dans le style de la page (grille, marges, bord des champs à 3:1) : son
  // script n’attend plus la feuille, qui ne sert qu’à ce qu’on voit en descendant et aux messages. Aucun gain mesuré
  // sur 4G lente (environ 2,95 s avant comme après) : gardé parce qu’une feuille bloquée ne retient plus le formulaire.
  test('après le premier affichage, pour-les-bars.css et le script partent ensemble ; le formulaire s’affiche sans attendre la feuille, avec le bord de ses champs', async ({ page }) => {
    await suivreLeFormulaire(page);
    const policeArrivee = await ralentirLaPolice(page);
    const lacher = await retenir(page, '**/pour-les-bars.css');
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await formulaireAffiche(page);
    const m = await moments(page);
    expect(m.affichage).not.toBeNull();
    expect(m.ajoutes.feuille).toBeGreaterThan(m.affichage);
    expect(m.ajoutes.script).toBeGreaterThan(m.affichage);
    expect(Math.abs(m.ajoutes.script - m.ajoutes.feuille)).toBeLessThan(50);
    // La feuille est encore retenue, et le formulaire est là, ses champs bordés comme sur la page finie. Le bord du jour
    // (--champ-bord : du bleu nuit à 50 % sur la carte blanche, 3,7:1) ; celui de la nuit était du blanc à 34 %.
    expect(m.feuilleArrivee).toBeNull();
    expect(await page.evaluate(() => [...document.styleSheets].some((f) => f.href?.endsWith('/pour-les-bars.css')))).toBe(false);
    expect(await page.locator('#demande-bar').evaluate((c) => getComputedStyle(c).borderTopColor)).toBe('rgba(10, 11, 16, 0.5)');
    lacher();
    await policeArrivee();
  });

  test('arrivé sur une ancre (#proposer, depuis une affiche), la feuille et le script partent sans attendre le premier affichage, ensemble', async ({ page }) => {
    await suivreLeFormulaire(page);
    await page.goto(`${PAGE}#proposer`);
    await pret(page);
    const m = await moments(page);
    expect(Math.abs(m.ajoutes.script - m.ajoutes.feuille)).toBeLessThan(50);
    expect(m.feuilleArrivee).toBeLessThanOrEqual(m.fin);
  });

  // Le formulaire garde sa place, invisible, dès que l’amorce tourne : s’il ne vient pas, la carte ne reste pas un
  // grand vide. Sa place est rendue, et le chemin e-mail de secours revient en haut de la carte.
  test('pour-les-bars.js s’arrête sur une erreur avant d’afficher le formulaire : la place est rendue, le chemin e-mail en haut de la carte', async ({ page }) => {
    await page.route('**/pour-les-bars.js', (route) => route.fulfill({ contentType: 'text/javascript', body: 'throw new Error("panne");' }));
    await page.goto(`${PAGE}#proposer`);
    await expect(page.locator('#demande-secours')).toBeVisible();
    await expect(page.locator('#demande')).toBeHidden();
    const carte = await page.locator('.carte-formulaire').boundingBox();
    expect((await page.locator('#demande-secours').boundingBox()).y - carte.y).toBeLessThan(48);
  });

  // Un navigateur qui liste « paint » mais ne signale jamais le premier affichage (un moteur durci contre le pistage) :
  // l’observateur de l’amorce ne se réveille pas. Rien ne doit en dépendre.
  // L’horloge de la page arrêtée : ses minuteurs n’avancent que quand le test le dit.
  const horlogeArretee = async (page) => {
    const debut = new Date('2026-10-12T16:00:00Z').getTime();
    await arreterLHorloge(page, debut + 1000);
  };
  const observateurMuet = (page) => page.addInitScript(() => {
    const Muet = function () {};
    Muet.prototype.observe = function () {};
    Muet.prototype.disconnect = function () {};
    Muet.supportedEntryTypes = ['paint', 'resource', 'navigation'];
    window.PerformanceObserver = Muet;
  });

  test('le premier affichage jamais signalé : la feuille et le script partent quand même, 3 s après, et le formulaire s’affiche', async ({ page }) => {
    await observateurMuet(page);
    await horlogeArretee(page);
    await page.goto(PAGE);
    await page.clock.runFor(2_900);
    await expect(page.locator('#demande')).toHaveAttribute('data-attente', '');
    expect(await page.evaluate(() => Boolean(document.querySelector('script[src="/pour-les-bars.js"]')))).toBe(false);
    await page.clock.runFor(100);
    await formulaireAffiche(page);
    await feuilleAppliquee(page);
    await expect(page.locator('#demande-secours')).toBeHidden();
  });

  test('le premier affichage jamais signalé et le script qui ne vient pas : le chemin e-mail revient en haut de la carte au bout de 12 s', async ({ page }) => {
    await observateurMuet(page);
    await horlogeArretee(page);
    const lacher = await retenir(page, '**/pour-les-bars.js');
    await page.goto(PAGE);
    await page.clock.runFor(11_000);
    await expect(page.locator('#demande-secours')).toBeHidden();
    await page.clock.runFor(1_000);
    await expect(page.locator('#demande-secours')).toBeVisible();
    await expect(page.locator('#demande')).toBeHidden();
    const carte = await page.locator('.carte-formulaire').boundingBox();
    expect((await page.locator('#demande-secours').boundingBox()).y - carte.y).toBeLessThan(48);
    lacher();
  });

  test('l’amorce garde la place du formulaire par un attribut data-attente que le style de la page rend invisible, jamais par un style écrit', async ({ page }) => {
    // Le script retenu pendant que la page charge encore : on n’attend que le HTML lu, puis la demande du script.
    const policeArrivee = await ralentirLaPolice(page);
    const lacher = await retenir(page, '**/pour-les-bars.js');
    const demande = page.waitForRequest('**/pour-les-bars.js');
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await demande;
    const formulaire = page.locator('#demande');
    await expect(formulaire).toHaveAttribute('data-attente', '');
    await expect(formulaire).toHaveCSS('visibility', 'hidden');
    await expect(formulaire).not.toHaveAttribute('style');
    lacher();
    await formulaireAffiche(page);
    await expect(formulaire).not.toHaveAttribute('data-attente');
    await expect(formulaire).not.toHaveAttribute('style');
    await policeArrivee();
  });

  test('pour-les-bars.js toujours pas là au bout de 12 s : la place est rendue au chemin e-mail ; arrivé ensuite, il affiche le formulaire et efface le secours', async ({ page }) => {
    // L’horloge installée avance aussi d’elle-même, au rythme réel : sur une machine chargée, une seconde passée entre
    // le chargement et la première avance suffisait à montrer le secours avant la 12e seconde. Elle reste donc
    // arrêtée, et seuls les runFor la font avancer ; elle repart avant que le script n’arrive.
    await page.clock.install({ time: new Date('2026-10-27T20:00:00+01:00') });
    await page.clock.pauseAt(new Date('2026-10-27T20:00:01+01:00'));
    const lacher = await retenir(page, '**/pour-les-bars.js');
    const demande = page.waitForRequest('**/pour-les-bars.js');
    await page.goto(`${PAGE}#proposer`, { waitUntil: 'domcontentloaded' });
    await demande;
    await page.clock.runFor(11_000);
    await expect(page.locator('#demande-secours')).toBeHidden();
    await page.clock.runFor(1_000);
    await expect(page.locator('#demande-secours')).toBeVisible();
    await expect(page.locator('#demande')).toBeHidden();
    await page.clock.resume();
    lacher();
    await pret(page);
    await expect(page.locator('#demande-secours')).toBeHidden();
  });

  test('sans JavaScript, la suite de la page a ses règles (le <noscript> de la tête)', async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const page = await contexte.newPage();
    await page.goto(PAGE);
    // Les trois étapes sont une liste numérotée (D4), pas trois cartes : un trait au-dessus de chacune, ni rayon ni fond, et de
    // grands chiffres (carton.css).
    const etape = page.locator('.marche__etapes li').first();
    await expect(etape).toHaveCSS('border-top-width', /^(1|1\.5|2)px$/);
    await expect(etape).toHaveCSS('border-radius', '0px');
    await expect(etape).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(etape).toHaveCSS('box-shadow', 'none');
    expect(await etape.evaluate((e) => parseFloat(getComputedStyle(e, '::before').fontSize))).toBeGreaterThanOrEqual(64);
    await contexte.close();
  });

  // Sans pour-les-bars.css (pas encore là, ou perdue en route) : pas d’icône géante, pas de numéro en double, et la
  // page a déjà à peu près sa hauteur ; le lien e-mail reste là.
  for (const largeur of [360, 1280]) {
    test(`à ${largeur} px, sans pour-les-bars.css : aucune icône ne grandit, la page garde à peu près sa hauteur, le lien e-mail reste`, async ({ browser, baseURL }) => {
      const mesurer = async (bloquer) => {
        const page = await browser.newPage({ baseURL, viewport: { width: largeur, height: 800 } });
        if (bloquer) await page.route('**/pour-les-bars.css', (route) => route.abort());
        const feuille = page.waitForEvent(bloquer ? 'requestfailed' : 'requestfinished', (r) => r.url().endsWith('/pour-les-bars.css'));
        await page.goto(PAGE);
        await feuille;
        await formulaireAffiche(page);
        if (!bloquer) await feuilleAppliquee(page);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('.formulaire__ailleurs a[href="mailto:contact@baromatch.fr"]')).toBeVisible();
        const mesure = await page.evaluate(() => ({
          hauteur: document.documentElement.scrollHeight,
          icones: [...document.querySelectorAll('main svg')].map((s) => (s.getClientRects().length ? Math.round(s.getBoundingClientRect().width) : 0)),
          numerotees: [...document.querySelectorAll('main ol')].filter((l) => l.getClientRects().length && getComputedStyle(l).listStyleType !== 'none').map((l) => l.className),
        }));
        await page.close();
        return mesure;
      };
      const finie = await mesurer(false);
      const sans = await mesurer(true);
      expect(sans.icones).toHaveLength(finie.icones.length);
      const geantes = sans.icones.map((l, i) => [l, finie.icones[i], i]).filter(([l, f]) => l > Math.max(48, f));
      expect(geantes, '[largeur sans la feuille, largeur finie, n° du svg dans main]').toEqual([]);
      expect(sans.numerotees).toEqual([]);
      expect(sans.hauteur).toBeLessThanOrEqual(finie.hauteur * 1.6);
    });
  }

  // Le premier écran ne doit pas bouger quand le reste arrive : tout ce qu’il montre a ses règles dans la page. On
  // retient pour-les-bars.css, on relève chaque boîte à l’écran, on la laisse arriver, on relève encore.
  for (const [largeur, hauteur] of [[360, 800], [412, 823], [768, 1024], [1350, 940], [1920, 1080], [2560, 1440]]) {
    test(`à ${largeur}×${hauteur} : l’arrivée de pour-les-bars.css ne bouge rien de ce qu’on voit en arrivant`, async ({ page }) => {
      const lacher = await retenir(page, '**/pour-les-bars.css');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: largeur, height: hauteur });
      const demande = page.waitForRequest('**/pour-les-bars.css');
      await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
      await demande;
      // La police est là (document.fonts.ready, lui, attend aussi la feuille retenue).
      await page.waitForFunction(laPoliceEstLa);
      const avant = await boitesALEcran(page);
      expect(avant.length).toBeGreaterThan(20);
      lacher();
      await pret(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(await boitesALEcran(page)).toEqual(avant);
    });
  }

  // Descendu avant que la feuille soit là (un réseau lent, un patron pressé) : la suite, encore sans ses règles, ne se montre pas
  // à moitié et ne saute pas sous les yeux ; elle paraît d’un coup, à sa place (0,37 à 0,62 de décalage avant le 22 décembre 2026).
  for (const [largeur, hauteur] of [[390, 844], [1440, 900], [1920, 1080]]) {
    test(`à ${largeur}×${hauteur}, descendu avant l’arrivée de pour-les-bars.css : rien ne saute sous les yeux`, async ({ page }) => {
      await page.addInitScript(() => {
        window.decalages = [];
        new PerformanceObserver((liste) => { for (const e of liste.getEntries()) window.decalages.push({ valeur: e.value, quoi: e.sources.map((s) => s.node?.className ?? '') }); }).observe({ type: 'layout-shift', buffered: true });
      });
      const lacher = await retenir(page, '**/pour-les-bars.css');
      await page.setViewportSize({ width: largeur, height: hauteur });
      const demande = page.waitForRequest('**/pour-les-bars.css');
      await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
      await demande;
      await page.waitForFunction(laPoliceEstLa);
      await page.evaluate(() => document.querySelector('#veillee').scrollIntoView());
      const opacites = () => page.evaluate(() => [...document.querySelectorAll('main > :not(.scene, .contact)')].map((e) => getComputedStyle(e).opacity));
      expect(new Set(await opacites())).toEqual(new Set(['0']));
      lacher();
      await pret(page);
      await expect.poll(async () => [...new Set(await opacites())]).toEqual(['1']);
      await expect(page.locator('#veillee h2')).toBeVisible();
      await page.waitForTimeout(400);
      const decalages = await page.evaluate(() => window.decalages);
      expect(decalages.reduce((total, d) => total + d.valeur, 0), JSON.stringify(decalages)).toBeLessThanOrEqual(0.003);
    });
  }

  // « Proposer mon bar » touché avant que la feuille soit là, ou un lien #proposer ouvert sur un iPhone : ce qui est au-dessus du formulaire
  // change ensuite de hauteur (de 90 à 300 px au téléphone, selon ce que la page porte, de 1 700 px à l’ordinateur). Chrome garde la place
  // tout seul (l’ancrage du défilement) ; Safari, non : le test l’éteint, comme lui.
  for (const [comment, chemin] of [['le bouton touché tout de suite', PAGE], ['un lien vers #proposer', `${PAGE}#proposer`]]) {
    test(`${comment}, sans l’ancrage du défilement (Safari) : le formulaire est encore sous les yeux quand la feuille est arrivée`, async ({ page }) => {
      const lacher = await retenir(page, '**/pour-les-bars.css');
      await page.setViewportSize({ width: 390, height: 844 });
      await page.addInitScript(() => { const f = new CSSStyleSheet(); f.replaceSync('* { overflow-anchor: none !important; }'); document.adoptedStyleSheets = [f]; });
      const demande = page.waitForRequest('**/pour-les-bars.css');
      await page.goto(chemin, { waitUntil: 'domcontentloaded' });
      await demande;
      await page.waitForFunction(laPoliceEstLa);
      if (chemin === PAGE) await page.locator('.ouverture-bars .capsule').click();
      await expect(page.locator('#demande-bar')).toBeInViewport();
      const place = () => page.evaluate(() => document.querySelector('#proposer').getBoundingClientRect().top + scrollY);
      const avant = await place();
      lacher();
      await pret(page);
      await page.waitForTimeout(300);
      // Témoin : le formulaire a bien changé de place dans la page, d’assez pour sortir de l’écran sans ce que ce test protège.
      expect(Math.abs(avant - await place()), 'le formulaire a changé de place dans la page').toBeGreaterThan(40);
      expect(Math.abs(await page.evaluate(() => document.querySelector('#proposer').getBoundingClientRect().top)), 'le haut du formulaire, au haut de l’écran').toBeLessThanOrEqual(6);
      await expect(page.locator('#demande-bar')).toBeInViewport();
    });
  }

  test('pour-les-bars.css perdue en route : la suite paraît quand même, et se lit', async ({ page }) => {
    await page.route('**/pour-les-bars.css', (route) => route.abort());
    await page.goto(PAGE);
    await expect.poll(() => page.evaluate(() => [...new Set([...document.querySelectorAll('main > *')].map((e) => getComputedStyle(e).opacity))]), { timeout: 7000 }).toEqual(['1']);
    await expect(page.locator('#titre-conditions')).toBeVisible();
  });

  // Arrivé par #proposer, on voit la fin des questions et la carte du formulaire : ni l’arrivée de la feuille, ni
  // celle du script n’y bougent rien, dans un ordre comme dans l’autre (le formulaire a déjà sa place, invisible ; il
  // apparaît avec son script, qui n’attend pas la feuille).
  for (const [largeur, hauteur, scriptDAbord] of [[412, 823, false], [1350, 940, false], [412, 823, true], [1350, 940, true]]) {
    test(`à ${largeur}×${hauteur}, arrivé par #proposer : ni pour-les-bars.css ni le script du formulaire ne bougent rien de ce qu’on voit (${scriptDAbord ? 'le script d’abord' : 'la feuille d’abord'})`, async ({ page }) => {
      const lacherFeuille = await retenir(page, '**/pour-les-bars.css');
      const lacherScript = await retenir(page, '**/pour-les-bars.js');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: largeur, height: hauteur });
      const demande = page.waitForRequest('**/pour-les-bars.css');
      await page.goto(`${PAGE}#proposer`, { waitUntil: 'domcontentloaded' });
      await demande;
      await page.waitForFunction(laPoliceEstLa);
      await page.evaluate(() => new Promise((resoudre) => { requestAnimationFrame(() => requestAnimationFrame(resoudre)); }));
      const avant = await boitesALEcran(page);
      expect(avant.join('\n')).toContain('carte-formulaire');
      const deuxImages = () => page.evaluate(() => new Promise((resoudre) => { requestAnimationFrame(() => requestAnimationFrame(resoudre)); }));
      const laFeuille = async () => {
        lacherFeuille();
        await feuilleAppliquee(page);
      };
      const leScript = async () => {
        lacherScript();
        await formulaireAffiche(page);
      };
      for (const arrivee of scriptDAbord ? [leScript, laFeuille] : [laFeuille, leScript]) {
        await arrivee();
        await deuxImages();
        // Un pixel près : la hauteur de ce qui est au-dessus change, et la position de défilement s’arrondit.
        expect(bougees(avant, await boitesALEcran(page), 1)).toEqual([]);
      }
    });
  }
});

// Une page rechargée au milieu (ou rouverte par le téléphone, qui l’avait jetée) : la feuille arrive après coup et change la hauteur de la
// page ; le navigateur, seul, rendait une place jusqu’à 1 300 px plus haut. La page note la sienne en partant et y revient.
test.describe('rechargée, la page revient où l’on était', () => {
  for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
    test(`à ${largeur}×${hauteur}, au milieu des questions, la feuille ralentie : la même ligne est au même endroit ; un visiteur qui a déjà bougé n’est pas ramené`, async ({ page }) => {
      await page.route('**/pour-les-bars.css', async (route) => { await new Promise((suite) => { setTimeout(suite, 500); }); await route.continue(); });
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto(PAGE);
      await pret(page);
      const haut = () => page.evaluate(() => Math.round(document.querySelector('#titre-questions').getBoundingClientRect().top));
      await page.evaluate(() => window.scrollTo(0, document.querySelector('#titre-questions').getBoundingClientRect().top + window.scrollY - 200));
      await page.waitForTimeout(300);
      const avant = await haut();
      expect(Math.abs(avant - 200)).toBeLessThanOrEqual(1);
      await page.reload();
      await pret(page);
      await page.waitForTimeout(400);
      expect(Math.abs((await haut()) - avant), 'la même ligne, au même endroit').toBeLessThanOrEqual(2);
      // Rechargée, puis une molette avant que la feuille arrive : la main du visiteur gagne.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.mouse.move(200, 300);
      await page.mouse.wheel(0, -20000);
      await pret(page);
      await page.waitForTimeout(700);
      expect(await page.evaluate(() => window.scrollY)).toBeLessThan(avant + 2000);
      expect(await page.evaluate(() => window.scrollY < document.querySelector('#titre-questions').getBoundingClientRect().top + window.scrollY - 900)).toBe(true);
    });
  }
});

// Le chemin e-mail qui remplace le formulaire quand son script ne tourne pas : sans JavaScript, ou quand
// pour-les-bars.js n’arrive pas (réseau faible, JavaScript actif). Les mots ne parlent pas de JavaScript, et l’e-mail
// tout prêt a une ligne par information du formulaire.
async function verifierLeSecours(page) {
  const remplacant = page.locator('.sans-js');
  await expect(remplacant).toBeVisible();
  await expect(remplacant.locator('.sans-js__titre')).toHaveText('Écris-nous à contact@baromatch.fr');
  await expect(remplacant).toContainText('Le formulaire ne s’est pas affiché. Envoie-nous plutôt un e-mail avec :');
  await expect(remplacant).not.toContainText('JavaScript');
  const lien = remplacant.locator('a[href^="mailto:"]');
  await expect(lien).toBeVisible();
  await expect(lien).toHaveText('Écrire à Baromatch');
  const [destinataire, requete] = (await lien.getAttribute('href')).slice('mailto:'.length).split('?');
  const parametres = Object.fromEntries(requete.split('&').map((paire) => paire.split('=')).map(([cle, valeur]) => [cle, decodeURIComponent(valeur)]));
  expect(destinataire).toBe('contact@baromatch.fr');
  expect(parametres.subject).toBe('Demande d’un bar');
  expect(parametres.body.split('\r\n')).toEqual(['Bar : ', 'Prénom : ', 'E-mail : ', 'Quartier : ']);
}

test.describe('quand le formulaire ne vient pas, le chemin e-mail le remplace', () => {
  test('JavaScript actif mais pour-les-bars.js perdu en route : l’adresse et l’e-mail tout prêt se voient', async ({ page }) => {
    await page.route('**/pour-les-bars.js', (route) => route.abort());
    await page.goto(`${PAGE}#proposer`);
    await verifierLeSecours(page);
    await expect(page.locator('#demande')).toBeHidden();
    // Le chemin e-mail de secours passe axe, comme le reste de la page.
    const resultat = await new AxeBuilder({ page }).include('#proposer').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(resultat.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  });

  test('le script là, le formulaire s’affiche et le chemin e-mail de secours s’efface ; arrivé par #proposer, rien ne saute', async ({ page }) => {
    await page.goto(`${PAGE}#proposer`);
    await pret(page);
    await expect(page.locator('.sans-js')).toBeHidden();
  });
});

test.describe('sans JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('le formulaire reste caché ; l’adresse et un e-mail tout prêt, avec son objet, le remplacent ; le reste est dans le HTML', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('#demande')).toBeHidden();
    await verifierLeSecours(page);
    // Ce qu’un robot doit lire est dans le HTML, sans script.
    await expect(page.locator('.salle-soir .veillee__dit')).toHaveText('41 dans le bar à 21:00. 23 arrivés avec Baromatch, 18 sans réservation, 7 encore attendus.');
    await expect(page.locator('.salle-soir [data-v]')).toHaveCount(4);
    await expect(page.locator('.marche__etapes li')).toHaveCount(3);
    await expect(page.locator('.conditions__liste li')).toHaveCount(5);
    await expect(page.locator('.questions details')).toHaveCount(5);
    // Sans script, l’enseigne au-dessus du formulaire est allumée, « Ton bar » imprimé : jamais une devanture éteinte sans raison.
    await expect(page.locator('#enseigne')).toHaveText('Ton bar');
    await expect(page.locator('#enseigne')).toHaveCSS('opacity', '1');
    await expect(page.locator('.devanture__allumee')).toHaveCSS('opacity', '1');
    await expect(page.locator('.formulaire__ailleurs a[href="mailto:contact@baromatch.fr"]')).toBeVisible();
  });
});

test.describe('pas de défilement de côté', () => {
  for (const largeur of [320, 360, 768, 1280]) {
    test(`à ${largeur} px : ni la page, ni les questions ouvertes, ni l’étape de l’e-mail ne dépassent`, async ({ page }) => {
      const debordement = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      await simulerServeur(page, { status: 404 });
      await page.clock.install();
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto(PAGE);
      await page.evaluate(() => document.fonts.ready);
      await pret(page);
      expect(await debordement()).toBeLessThanOrEqual(0);
      await page.evaluate(() => document.querySelectorAll('.questions details').forEach((d) => { d.open = true; }));
      expect(await debordement()).toBeLessThanOrEqual(0);
      await envoyerUneDemande(page);
      await expect(page.locator('#demande-courriel')).toBeVisible();
      expect(await debordement()).toBeLessThanOrEqual(0);
    });
  }

  // WCAG 1.4.4 : l’étape de l’e-mail avec le texte agrandi (150 et 200 %, réglage du navigateur), sur un téléphone. Le
  // texte à copier, « Ouvrir ma messagerie », « Copier le texte » et « Modifier ma demande » passent à la ligne : rien ne
  // sort de l’écran, aucune ligne n’est coupée, la page ne défile pas de côté.
  for (const largeur of [320, 360, 414]) {
    for (const texte of [150, 200]) {
      test(`à ${largeur} px, texte à ${texte} % : l’étape de l’e-mail tient dans l’écran, sans ligne coupée`, async ({ page }) => {
        await simulerServeur(page, { status: 404 });
        await page.clock.install();
        await page.setViewportSize({ width: largeur, height: 800 });
        await page.goto(PAGE);
        await pret(page);
        await envoyerUneDemande(page, { ...SAISIE, '#demande-email': 'camille.martin.longue-adresse@lezinc-des-amis.fr' });
        await expect(page.locator('#demande-courriel')).toBeVisible();
        await page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, texte);
        const lu = await page.evaluate(() => {
          const ecran = document.documentElement.clientWidth;
          const bloc = document.getElementById('demande-courriel');
          const coupes = [...bloc.querySelectorAll('*'), bloc].filter((e) => e.getClientRects().length && !e.closest('svg'))
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return r.left < -0.5 || r.right > ecran + 0.5 || e.scrollWidth > e.clientWidth + 1;
            })
            .map((e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''} « ${e.textContent.trim().slice(0, 30)} »`);
          return { coupes, defile: document.documentElement.scrollWidth > ecran };
        });
        expect(lu.coupes).toEqual([]);
        expect(lu.defile, 'la page défile de côté').toBe(false);
      });
    }
  }
});

// « Ta salle, ce soir », dans le tableau, avec le texte agrandi (WCAG 1.4.4) : les mots de la phrase des chiffres ne se
// coupent jamais au milieu, et le tableau ne saute pas pendant que la soirée se joue.
test.describe('ta salle, ce soir, au téléphone et avec le texte agrandi', () => {
  for (const [largeur, texte] of [[320, 100], [360, 100], [375, 100], [414, 100], [1280, 100], [320, 200], [414, 200]]) {
    test(`à ${largeur} px, texte à ${texte} % : aucun mot des chiffres ne se coupe ; le tableau garde sa hauteur de 21:00 à 21:30`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.install();
      await page.goto(PAGE);
      await pret(page);
      await page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, texte);
      // Chaque mot affiché de la phrase des chiffres : une seule ligne chacun.
      const coupes = await page.$$eval('.veillee__dit', (liste) => liste.flatMap((kpi) => {
        const textes = [];
        const parcours = document.createTreeWalker(kpi, NodeFilter.SHOW_TEXT);
        while (parcours.nextNode()) {
          const noeud = parcours.currentNode;
          if (noeud.parentElement.getClientRects().length) textes.push(noeud);
        }
        return textes.flatMap((noeud) => [...noeud.nodeValue.matchAll(/\S+/g)].filter((mot) => {
          const morceau = document.createRange();
          morceau.setStart(noeud, mot.index);
          morceau.setEnd(noeud, mot.index + mot[0].length);
          return morceau.getClientRects().length > 1;
        }).map((mot) => mot[0]));
      }));
      expect(coupes, 'mots coupés').toEqual([]);
      // La phrase et les chiffres (un mot qui passe au singulier) ne changent pas la hauteur du tableau : « Rejouer » avance
      // d’un moment à l’autre (sans mouvement, toutes les 1,6 s), l’horloge est la nôtre.
      const hauteur = () => page.locator('.salle-soir').evaluate((f) => Math.round(f.getBoundingClientRect().height));
      const hauteurs = [await hauteur()];
      await page.locator('#salle-jouer').click();
      for (let moment = 0; moment < 5; moment += 1) {
        hauteurs.push(await hauteur());
        await page.clock.runFor(1700);
      }
      expect(new Set(hauteurs).size, hauteurs.join(' ')).toBe(1);
    });
  }
});

test.describe('le mouvement', () => {
  const enCours = (page) => page.evaluate(() => document.getAnimations()
    .filter((animation) => animation.playState === 'running')
    .map((animation) => animation.animationName ?? animation.transitionProperty ?? 'animation'));

  test('avec « réduire les animations », rien ne bouge : ni au chargement, ni en descendant, ni pendant l’envoi', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await simulerServeur(page, 'silence');
    await page.clock.install();
    await page.goto(PAGE);
    expect(await enCours(page)).toEqual([]);
    await pret(page);
    expect(await enCours(page)).toEqual([]);
    await parcourir(page);
    expect(await enCours(page)).toEqual([]);
    await envoyerUneDemande(page);
    await expect(page.locator('#demande-envoyer')).toHaveAttribute('aria-disabled', 'true');
    expect(await enCours(page)).toEqual([]);
  });

  // Ta salle, ce soir : ce qu’elle montre (l’heure, la phrase, ses quatre chiffres, les volets, la première heure, l’état des 80 places).
  const salle = (page) => page.evaluate(() => {
    const figure = document.querySelector('.salle-soir');
    const lire = (e) => e.innerText.replace(/\s+/g, ' ').trim();
    const etats = {};
    figure.querySelectorAll('.salle__tables i').forEach((i) => { etats[i.dataset.e] = (etats[i.dataset.e] ?? 0) + 1; });
    return {
      heure: lire(figure.querySelector('.salle-soir__heure')),
      dit: lire(figure.querySelector('.veillee__dit')),
      chiffres: [...figure.querySelectorAll('[data-v]')].map(lire),
      volets: [...figure.querySelectorAll('.compte b')].map((b) => b.textContent).join(''),
      ouverte: lire(figure.querySelector('.heure')),
      etats,
    };
  });
  // À 21:00, les chiffres de la page Ce soir de la Console de démonstration.
  const A_21_H = {
    heure: '21:00',
    dit: '41 dans le bar à 21:00. 23 arrivés avec Baromatch, 18 sans réservation, 7 encore attendus.',
    chiffres: ['41', '23', '18', '7'],
    volets: '41',
    ouverte: '17:00 Tu ouvres 35 places sur Baromatch. Les 45 autres restent à toi.',
    etats: { a: 23, g: 7, e: 5, s: 18, l: 27 },
  };
  // À 21:30 : 3 des 7 fans attendus sont arrivés, et les 4 autres places gardées sont libérées, comptées absentes,
  // pas remises en ligne. Plus personne ne réserve depuis le coup d’envoi, mais comme la Console, la salle compte
  // toujours les 5 places en ligne pas prises.
  const A_21_H_30 = {
    heure: '21:30',
    dit: '44 dans le bar à 21:30. 26 arrivés avec Baromatch, 18 sans réservation, 0 encore attendu.',
    chiffres: ['44', '26', '18', '0'],
    volets: '44',
    ouverte: '17:00 Tu ouvres 35 places sur Baromatch. Les 45 autres restent à toi.',
    etats: { a: 26, e: 5, s: 18, l: 31 },
  };
  // Les mots des chiffres, comme dans la Console : au singulier à 0 et 1.
  const mots = (page) => page.$$eval('[data-mot]', (liste) => liste.map((m) => m.textContent));
  const deuxImages = (page) => page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); }));

  // La salle s’ouvre sur ses chiffres pleins et nommés (21:00), sans se jouer d’elle-même : la soirée se joue au toucher,
  // de 17:00 à 21:30, avec son bouton pause ; les places sur Baromatch se règlent, et la salle répond.
  test('la salle s’ouvre à 21:00, chiffres pleins ; « Rejouer » la joue de 17:00 à 21:30, avec sa pause ; les places sur Baromatch se règlent et la salle répond', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(PAGE);
    await pret(page);
    await expect(page.locator('.salle-soir')).toHaveAttribute('data-vivant', '');
    expect(await salle(page)).toEqual(A_21_H);
    await page.locator('.salle').scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    expect((await salle(page)).heure, 'rien ne se joue d’elle-même').toBe('21:00');
    const jouer = page.locator('#salle-jouer');
    // Le bouton est écrit (un triangle seul ne dit pas ce qu’il fait) ; la ligne au-dessus dit d’essayer.
    await expect(jouer).toHaveAccessibleName('Rejouer la soirée');
    await expect(jouer).toHaveText('Rejouer la soirée');
    await expect(page.locator('.salle-soir__essai')).toHaveText('Essaie : choisis ta salle, ouvre tes places, rejoue la soirée.');
    await expect(page.locator('#salle-reponse')).toHaveText('Les 45 autres restent à toi.');
    // Chaque heure affichée, dans l’ordre, depuis le toucher.
    await page.evaluate(() => {
      window.heures = [];
      new MutationObserver(() => {
        const heure = document.querySelector('.salle-soir__heure')?.textContent;
        if (heure && heure !== window.heures.at(-1)) window.heures.push(heure);
      }).observe(document.querySelector('.salle-soir__heure'), { subtree: true, childList: true, characterData: true });
    });
    await jouer.click();
    await expect(jouer).toHaveText('Mettre en pause');
    await expect.poll(async () => (await salle(page)).heure, { timeout: 10_000 }).not.toBe('21:00');
    await jouer.click();
    await expect(jouer).toHaveText('Reprendre la soirée');
    const arretee = (await salle(page)).heure;
    await page.waitForTimeout(600);
    expect((await salle(page)).heure).toBe(arretee);
    await jouer.click();
    await expect.poll(async () => (await salle(page)).heure, { timeout: 15_000 }).toBe('21:30');
    expect(await salle(page)).toEqual(A_21_H_30);
    expect(await mots(page)).toEqual(['arrivés', 'attendu']);
    const heures = await page.evaluate(() => window.heures);
    expect(heures.length, heures.join(' ')).toBeGreaterThan(10);
    expect([...heures].sort()).toEqual(heures);
    await expect(jouer).toHaveText('Rejouer la soirée');
    // Les places sur Baromatch, de 5 en 5 : la salle, les chiffres et sa réponse suivent. Lu avec son nom.
    const quota = page.locator('#salle-quota');
    await page.getByRole('button', { name: '5 places en ligne de plus' }).click();
    await expect(quota).toHaveText('40 places sur Baromatch');
    await expect(page.locator('#salle-reponse')).toHaveText('Les 40 autres restent à toi.');
    expect((await salle(page)).ouverte, 'la première heure suit les places ouvertes').toBe('17:00 Tu ouvres 40 places sur Baromatch. Les 40 autres restent à toi.');
    await page.getByRole('button', { name: '5 places en ligne de moins' }).click();
    await expect(quota).toHaveText('35 places sur Baromatch');
    await expect(page.locator('#salle-reponse')).toHaveText('Les 45 autres restent à toi.');
  });

  // Tant que le script de la page n’est pas là (il met du temps, ou n’arrive pas), la salle a déjà son état de 21:00 :
  // un siège pris, gardé, en ligne ou sans réservation porte le même aspect que la pastille de la légende de son état,
  // et ne change pas tout seul quand le script arrive. (« l », le reste de la salle, est le tabouret de la photo, sans rien
  // dessus : sa pastille est comparée à ce qui est peint, dans pour-les-bars-objet.spec.mjs.)
  test('avec le script de la page retenu, les sièges de la salle ont déjà l’aspect de leur état de 21:00, comme la légende', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    // Retient le script sans jamais lui répondre, ni en erreur : l’amorce ne le sait pas arrivé ni perdu.
    let lacher;
    const retenue = new Promise((resoudre) => { lacher = resoudre; });
    await page.route('**/pour-les-bars.js', async (route) => { await retenue; await route.continue(); });
    try {
      await page.goto(PAGE);
      await feuilleAppliquee(page);
      await expect.poll(() => enCours(page)).toEqual([]);
      const salle = page.locator('.salle-soir');
      await expect(salle, 'le script n’est pas arrivé : la salle n’est pas « vivante »').not.toHaveAttribute('data-vivant', /.*/);
      const aspects = await page.evaluate(() => {
        const aspect = (e) => {
          const s = getComputedStyle(e);
          return `${s.backgroundImage} | ${s.backgroundColor} | ${s.boxShadow}`;
        };
        const sieges = {};
        for (const etat of ['a', 'g', 'e', 's']) {
          const siege = document.querySelector(`.salle__tables i[data-e=${etat}]`);
          const pastille = document.querySelector(`.salle-soir__legende i[data-e=${etat}]`);
          sieges[etat] = { siege: siege && aspect(siege), legende: pastille && aspect(pastille) };
        }
        return sieges;
      });
      for (const [etat, { siege, legende }] of Object.entries(aspects)) {
        expect(siege, `état ${etat} : un siège existe`).toBeTruthy();
        expect(siege, `état ${etat} : le siège a l’aspect de sa pastille de légende`).toBe(legende);
      }
      await expect(salle, 'toujours avant le script (lu dans les 12 s de l’amorce)').not.toHaveAttribute('data-vivant', /.*/);
    } finally {
      lacher();
    }
  });

  test('au téléphone, les places vont de 10 à 60 : la salle garde ses 80 places, et le mot passe au singulier', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(PAGE);
    await pret(page);
    const plus = page.getByRole('button', { name: '5 places en ligne de plus' });
    const moins = page.getByRole('button', { name: '5 places en ligne de moins' });
    for (let i = 0; i < 8; i += 1) await plus.click();
    await expect(page.locator('#salle-quota')).toHaveText('60 places sur Baromatch');
    await expect(page.locator('#salle-reponse')).toHaveText('Les 20 autres restent à toi.');
    expect(Object.values((await salle(page)).etats).reduce((a, b) => a + b, 0)).toBe(80);
    for (let i = 0; i < 14; i += 1) await moins.click();
    await expect(page.locator('#salle-quota')).toHaveText('10 places sur Baromatch');
    await expect(page.locator('#salle-reponse')).toHaveText('Les 70 autres restent à toi.');
    expect(Object.values((await salle(page)).etats).reduce((a, b) => a + b, 0)).toBe(80);
    // Avec 10 places : à 21:30, le mot au singulier se lit après « Rejouer ».
    await page.locator('#salle-jouer').click();
    await expect.poll(async () => (await salle(page)).heure, { timeout: 15_000 }).toBe('21:30');
    expect((await salle(page)).ouverte).toBe('17:00 Tu ouvres 10 places sur Baromatch. Les 70 autres restent à toi.');
    expect(await mots(page), 'à 10 places, plus personne n’est attendu à 21:30 : le mot passe au singulier').toEqual(['arrivés', 'attendu']);
  });

  // 22 décembre 2026 : « j’ai 45 places, un comptoir et un coin sous l’écran ; ça, c’est une cantine, pas mon bar » (un juré). La salle
  // prend trois tailles, avec les mêmes tabourets : la même photo, deux rangs de tables en moins ou en plus. Les chiffres suivent.
  const TAILLES = {
    40: { heure: '21:00', dit: '19 dans le bar à 21:00. 10 arrivés avec Baromatch, 9 sans réservation, 3 encore attendus.', chiffres: ['19', '10', '9', '3'], volets: '19', ouverte: '17:00 Tu ouvres 15 places sur Baromatch. Les 25 autres restent à toi.', etats: { a: 10, g: 3, e: 2, s: 9, l: 16 } },
    120: { heure: '21:00', dit: '60 dans le bar à 21:00. 33 arrivés avec Baromatch, 27 sans réservation, 10 encore attendus.', chiffres: ['60', '33', '27', '10'], volets: '60', ouverte: '17:00 Tu ouvres 50 places sur Baromatch. Les 70 autres restent à toi.', etats: { a: 33, g: 10, e: 7, s: 27, l: 43 } },
  };
  for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
    test(`à ${largeur} px, la salle prend trois tailles, 40, 80 et 120 places : chaque place sur son tabouret, les chiffres justes, et la page ne bouge pas`, async ({ page }) => {
      const photos = [];
      page.on('request', (r) => { if (/\/img\/carton\/salle\./.test(r.url())) photos.push(r.url()); });
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto(PAGE);
      await pret(page);
      await page.waitForFunction(laPoliceEstLa);
      await page.locator('.salle').scrollIntoViewIfNeeded();
      await expect.poll(() => page.locator('.salle img').evaluateAll((l) => l.length === 1 && l.every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
      // La seconde pose attend qu’on touche une taille : avant, la photo n’est demandée qu’une fois (Chrome 141 la redemandait au chargement).
      expect(photos).toHaveLength(1);
      const boutons = page.locator('[data-taille]');
      await expect(boutons).toHaveText(['40 places', '80 places', '120 places']);
      expect(await boutons.evaluateAll((l) => l.map((b) => b.getAttribute('aria-pressed')))).toEqual(['false', 'true', 'false']);
      for (const b of await boutons.all()) expect((await b.boundingBox()).height, 'on le touche du pouce').toBeGreaterThanOrEqual(44);
      // Où sont les places, comptées depuis les bords de la photo (en largeurs de photo) : le haut de la photo pour les deux premiers rangs, le
      // bas pour les deux derniers. À 80 places, une seule photo ; à 40 et 120, les deux morceaux ; les distances doivent être les mêmes.
      const relever = () => page.evaluate(() => {
        const r = (e) => e.getBoundingClientRect();
        const [haut, bas] = [...document.querySelectorAll('.salle img')].map(r);
        const petite = document.querySelector('.salle').dataset.places !== '80';
        const pied = petite ? bas : haut;
        // Le centre d’une place, et sa taille posée (sans l’échelle d’une place vide, ni son mouvement).
        const places = [...document.querySelectorAll('.salle__tables i')].map((i) => { const b = r(i); return [b.left + b.width / 2, b.top + b.height / 2, parseFloat(getComputedStyle(i).width)]; });
        const l = haut.width;
        const page = r(document.documentElement);
        const boites = ['.salle', '.salle-soir__legende', '.tailles', '.heures', '#outils'].map((s) => { const b = r(document.querySelector(s)); return [b.left, b.top - page.top, b.width, b.height].map(Math.round); });
        return {
          boites,
          debut: places.slice(0, 40).map(([x, y, d]) => [(x - haut.left) / l, (y - haut.top) / l, d / l]),
          fin: places.slice(-40).map(([x, y, d]) => [(x - pied.left) / l, (pied.bottom - y) / l, d / l]),
          // Les deux morceaux se recouvrent (le fondu), et tiennent dans le cadre.
          raccord: petite ? haut.bottom - bas.top : null,
          dedans: haut.top >= r(document.querySelector('.salle')).top - 1 && pied.bottom <= r(document.querySelector('.salle')).bottom + 1,
        };
      });
      const a80 = await relever();
      const proches = (lu, attendu, quoi) => lu.forEach((p, k) => p.forEach((v, n) => expect(Math.abs(v - attendu[k][n]), `${quoi}, place ${k}, ${['x', 'y', 'taille'][n]}`).toBeLessThanOrEqual(0.004)));
      for (const taille of [40, 120, 80]) {
        await page.locator(`[data-taille="${taille}"]`).click();
        await expect(page.locator('.salle__tables i')).toHaveCount(taille);
        // Quand la salle change, les deux morceaux de la photo sont là, prêts à peindre : jamais une demi-salle.
        expect(await page.locator('.salle img').evaluateAll((l) => l.map((i) => i.complete && i.naturalWidth > 0))).toEqual([true, true]);
        expect(await salle(page), `${taille} places`).toEqual(TAILLES[taille] ?? A_21_H);
        await expect(page.locator('#salle-quota')).toHaveText(`${{ 40: 15, 80: 35, 120: 50 }[taille]} places sur Baromatch`);
        expect(await boutons.evaluateAll((l) => l.map((b) => [b.dataset.taille, b.getAttribute('aria-pressed')]))).toEqual(['40', '80', '120'].map((t) => [t, String(t === String(taille))]));
        const lu = await relever();
        proches(lu.debut, a80.debut, `${taille} places, les premiers rangs`);
        proches(lu.fin, a80.fin, `${taille} places, les derniers rangs`);
        expect(lu.dedans, `${taille} places : la salle tient dans son cadre`).toBe(true);
        if (lu.raccord !== null) expect(lu.raccord, 'les deux morceaux se fondent').toBeGreaterThan(5);
        expect(lu.boites, `${taille} places : rien ne bouge autour`).toEqual(a80.boites);
      }
    });
  }

  test('dans une salle de 40 places, la soirée se joue aussi, et les places en ligne vont de 10 à 30 ; dans une de 120, jusqu’à 90', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PAGE);
    await pret(page);
    const plus = page.getByRole('button', { name: '5 places en ligne de plus' });
    const moins = page.getByRole('button', { name: '5 places en ligne de moins' });
    await page.getByRole('group', { name: 'La taille de ta salle' }).getByRole('button', { name: '40 places' }).press('Enter');
    await page.locator('#salle-jouer').click();
    await expect.poll(async () => (await salle(page)).heure, { timeout: 15_000 }).toBe('21:30');
    const fin = await salle(page);
    expect(fin.dit).toBe('20 dans le bar à 21:30. 11 arrivés avec Baromatch, 9 sans réservation, 0 encore attendu.');
    expect(Object.values(fin.etats).reduce((a, b) => a + b, 0)).toBe(40);
    for (let i = 0; i < 5; i += 1) await plus.click();
    await expect(page.locator('#salle-quota')).toHaveText('30 places sur Baromatch');
    await expect(page.locator('#salle-reponse')).toHaveText('Les 10 autres restent à toi.');
    for (let i = 0; i < 6; i += 1) await moins.click();
    await expect(page.locator('#salle-quota')).toHaveText('10 places sur Baromatch');
    await page.locator('[data-taille="120"]').click();
    for (let i = 0; i < 10; i += 1) await plus.click();
    await expect(page.locator('#salle-quota')).toHaveText('90 places sur Baromatch');
    await expect(page.locator('#salle-reponse')).toHaveText('Les 30 autres restent à toi.');
    expect(Object.values((await salle(page)).etats).reduce((a, b) => a + b, 0)).toBe(120);
  });

  test('en mouvement réduit, et sans JavaScript, la salle est à 21:00 d’emblée ; sans mouvement, « Rejouer » avance d’un moment à l’autre, d’un coup', async ({ browser, baseURL }) => {
    for (const options of [{ reducedMotion: 'reduce' }, { javaScriptEnabled: false }]) {
      const contexte = await browser.newContext({ baseURL, ...options });
      const page = await contexte.newPage();
      await page.goto(PAGE);
      if (options.javaScriptEnabled === false) {
        expect(await salle(page), JSON.stringify(options)).toEqual(A_21_H);
        // Sans script, les boutons sont dans le HTML, inactifs : rien ne les branche. La page n’invite donc pas à les essayer : ni la
        // ligne « Essaie », ni eux, ne se montrent.
        await expect(page.locator('.salle-soir__reglages button')).toHaveCount(6);
        await expect(page.locator('.salle-soir__reglages button:not([disabled])')).toHaveCount(0);
        for (const quoi of ['.salle-soir__commandes', '.tailles', '.salle-soir__essai']) await expect(page.locator(quoi)).toBeHidden();
        await expect(page.locator('.salle-soir__legende')).toBeVisible();
        await contexte.close();
        continue;
      }
      await pret(page);
      expect(await salle(page), JSON.stringify(options)).toEqual(A_21_H);
      await expect(page.locator('.salle-soir__reglages [disabled]')).toHaveCount(0);
      // Les places changent sans mouvement, la devanture au-dessus du formulaire s’allume d’un coup.
      expect(await page.locator('.salle i').first().evaluate((i) => getComputedStyle(i).transitionDuration)).toBe('0s');
      expect(await page.locator('.devanture__allumee').evaluate((i) => getComputedStyle(i).transitionDuration)).toBe('0s');
      // Les places changées d’abord : « Rejouer » repart quand même de 17:00, et le dit.
      await page.getByRole('button', { name: '5 places en ligne de plus' }).click();
      await page.getByRole('button', { name: '5 places en ligne de moins' }).click();
      await expect(page.locator('#salle-jouer')).toHaveText('Rejouer la soirée');
      await page.locator('#salle-jouer').click();
      expect((await salle(page)).heure).toBe('17:00');
      await expect.poll(async () => (await salle(page)).heure, { timeout: 10_000 }).toBe('21:30');
      expect(await salle(page)).toEqual(A_21_H_30);
      await contexte.close();
    }
  });

  test('les capsules de la page s’enfoncent sous le doigt (0,96), pas pendant l’envoi, et pas en mouvement réduit', async ({ page }) => {
    const enfoncee = async (selecteur) => {
      const cible = page.locator(selecteur);
      await cible.scrollIntoViewIfNeeded();
      await cible.hover();
      await page.mouse.down();
      // Lire le style lance la transition d’appui s’il y en a une ; on attend sa fin, puis on lit l’état posé.
      const transformation = await cible.evaluate(async (e) => {
        getComputedStyle(e).transform;
        await Promise.all(e.getAnimations().map((a) => a.finished));
        return getComputedStyle(e).transform;
      });
      await page.mouse.up();
      return transformation;
    };
    await simulerServeur(page, 'silence');
    await page.clock.install();
    await page.goto(PAGE);
    for (const selecteur of ['.ouverture-bars .capsule', '#demande-envoyer']) {
      expect(await enfoncee(selecteur), selecteur).toBe('matrix(0.96, 0, 0, 0.96, 0, 0)');
    }
    await envoyerUneDemande(page);
    await expect(page.locator('#demande-envoyer')).toHaveAttribute('aria-disabled', 'true');
    expect(await enfoncee('#demande-envoyer')).toBe('none');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(PAGE);
    for (const selecteur of ['.ouverture-bars .capsule', '#demande-envoyer']) {
      expect(await enfoncee(selecteur), selecteur).toBe('none');
    }
  });

  // WCAG 2.2.2 : rien ne bouge de lui-même plus de 5 s. Les animations de la page finissent avant 5 s ; la soirée ne se joue que
  // si on le demande, en 4,8 s, et son bouton devient une pause.
  test('aucune animation de la page ne dure plus de 5 s d’elle-même', async ({ page }) => {
    await page.goto(PAGE);
    await pret(page);
    const durees = await page.evaluate(() => document.getAnimations().map((a) => [a.animationName ?? a.transitionProperty, a.effect.getComputedTiming().endTime]));
    expect(durees.filter(([, fin]) => !(fin <= 5000))).toEqual([]);
  });

  // La soirée rejouée : 4,8 s, et le début, où il ne se passe presque rien (17:00 à 18:45), en un cinquième du temps. L’horloge est
  // la nôtre ; « Reprendre » repart de la minute où l’on s’est arrêté, au même rythme.
  test('« Rejouer la soirée » dure 4,8 s : 18:45 au bout d’une seconde, 21:30 à la fin ; « Reprendre » repart de la même minute', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-21T20:00:00+01:00') });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(PAGE);
    await pret(page);
    await page.clock.pauseAt(new Date('2026-12-21T20:05:00+01:00'));
    const minutes = async () => { const [h, m] = (await salle(page)).heure.split(':').map(Number); return h * 60 + m; };
    const jouer = page.locator('#salle-jouer');
    await jouer.click();
    expect(await minutes(), 'elle part de 17:00').toBe(17 * 60);
    await page.clock.runFor(980);
    const uneSeconde = await minutes();
    expect(uneSeconde, 'après une seconde environ : 18:45, à dix minutes près').toBeGreaterThan(18 * 60 + 35);
    expect(uneSeconde).toBeLessThan(18 * 60 + 55);
    await jouer.click();
    await page.clock.runFor(3000);
    expect(await minutes(), 'en pause, l’heure ne bouge pas').toBe(uneSeconde);
    await jouer.click();
    await page.clock.runFor(120);
    expect(await minutes(), '« Reprendre » repart de la même minute').toBeLessThan(uneSeconde + 12);
    await page.clock.runFor(3600);
    expect(await minutes(), 'elle finit à 21:30, moins de 4,8 s de lecture en tout').toBeGreaterThan(21 * 60);
    await page.clock.runFor(500);
    expect(await minutes()).toBe(21 * 60 + 30);
  });

  test('sans réduction, une place change en douceur (transform), et un petit verre se remplit pendant l’envoi', async ({ page }) => {
    await simulerServeur(page, 'silence');
    await page.clock.install();
    await page.goto(PAGE);
    await pret(page);
    expect(await page.locator('.salle i').first().evaluate((i) => getComputedStyle(i).transitionProperty)).toContain('transform');
    await envoyerUneDemande(page);
    await expect(page.locator('#demande-envoyer')).toHaveAttribute('aria-disabled', 'true');
    expect(await enCours(page)).toContain('pb-monter');
  });
});

// « L’enseigne à ton nom » (22 décembre 2026) : au-dessus du formulaire, la devanture est éteinte et son enseigne vide ; le nom
// tapé dans « Nom du bar » s’y imprime, et la salle s’allume. Rien d’envoyé ni de gardé en plus. La plaque du premier écran, qui le
// remplit d’avance, a ses essais (pour-les-bars-nom.spec.mjs).
test.describe('l’enseigne à son nom, au-dessus du formulaire', () => {
  const enseigne = (page) => page.evaluate(() => {
    const texte = document.getElementById('enseigne');
    const boite = texte.getBoundingClientRect();
    const devanture = texte.closest('.devanture').getBoundingClientRect();
    return {
      // Un très long nom est sur deux lignes (deux <tspan>), coupé entre deux mots.
      texte: (texte.children.length ? [...texte.children] : [texte]).map((l) => l.textContent).join(' '),
      lignes: Math.max(1, texte.children.length),
      enfants: texte.querySelectorAll(':not(tspan)').length,
      allumee: Number(getComputedStyle(document.querySelector('.devanture__allumee')).opacity),
      encre: Number(getComputedStyle(texte).opacity),
      taille: parseFloat(texte.getAttribute('font-size')),
      large: Math.round(boite.width),
      deborde: boite.width > 0 && (boite.left < devanture.left || boite.right > devanture.right),
      part: boite.width / devanture.width,
    };
  });
  const attendreLAllumage = (page, opacite) => expect.poll(async () => (await enseigne(page)).allumee).toBe(opacite);

  test('vide et éteinte à l’arrivée ; le nom s’imprime lettre à lettre et la salle s’allume ; un champ vidé l’éteint', async ({ page }) => {
    await page.goto(`${PAGE}#proposer`);
    await pret(page);
    let lue = await enseigne(page);
    expect([lue.allumee, lue.encre], 'éteinte, rien d’imprimé').toEqual([0, 0]);
    const champ = page.locator('#demande-bar');
    for (const [touche, attendu] of [['L', 'L'], ['e', 'Le'], [' ', 'Le'], ['Z', 'Le Z']]) {
      await champ.press(touche === ' ' ? 'Space' : touche);
      expect((await enseigne(page)).texte).toBe(attendu);
    }
    await champ.pressSequentially('inc des Amis');
    lue = await enseigne(page);
    expect([lue.texte, lue.encre, lue.enfants]).toEqual(['Le Zinc des Amis', 1, 0]);
    await attendreLAllumage(page, 1);
    await champ.fill('');
    lue = await enseigne(page);
    expect([lue.texte, lue.encre]).toEqual(['', 0]);
    await attendreLAllumage(page, 0);
    // Une espace seule n’est pas un nom.
    await champ.fill('   ');
    expect((await enseigne(page)).encre).toBe(0);
  });

  test('un long nom rétrécit pour tenir sur l’enseigne, un très long s’y pose sur deux lignes, toujours en entier ; jamais plus grand qu’un nom court ; du texte, jamais du HTML', async ({ page }) => {
    for (const largeur of [390, 1280]) {
      await page.setViewportSize({ width: largeur, height: 844 });
      await page.goto(`${PAGE}#proposer`);
      await pret(page);
      await page.waitForFunction(laPoliceEstLa);
      const tailles = {};
      for (const nom of ['Ici', 'Le Zinc des Amis', 'Le Grand Café des Sports du Faubourg', 'W'.repeat(80), 'Le Grand Café des Sports du Faubourg et de la Porte Saint-Denis']) {
        await page.fill('#demande-bar', nom);
        const lue = await enseigne(page);
        tailles[nom] = lue.taille;
        expect(lue.deborde, `${largeur} px, « ${nom.slice(0, 20)}… » dépasse la devanture`).toBe(false);
        expect(lue.part, `${largeur} px, « ${nom.slice(0, 20)}… » tient sur l’enseigne`).toBeLessThanOrEqual(0.86);
        expect(lue.texte, 'le nom entier').toBe(nom);
        expect(lue.lignes, nom).toBe(nom.length > 46 && nom.includes(' ') ? 2 : 1);
      }
      expect(tailles['Le Zinc des Amis']).toBe(tailles.Ici);
      expect(tailles['Le Grand Café des Sports du Faubourg']).toBeLessThan(tailles.Ici);
      expect(tailles['Le Grand Café des Sports du Faubourg et de la Porte Saint-Denis'], 'sur deux lignes, il se lit encore').toBeGreaterThanOrEqual(56);
      await page.fill('#demande-bar', '<img src=x onerror=alert(1)><b>Bar</b>');
      const lue = await enseigne(page);
      expect(lue.enfants, 'aucun élément créé').toBe(0);
      expect(lue.texte.startsWith('<img src=x')).toBe(true);
    }
  });

  test('elle ne dit rien à un lecteur d’écran, n’ajoute aucun champ, et n’écrit nulle part', async ({ page }) => {
    const demandes = [];
    page.on('request', (r) => demandes.push(new URL(r.url()).pathname));
    await page.goto(`${PAGE}#proposer`);
    await pret(page);
    await expect(page.locator('.devanture--nuit')).toHaveAttribute('aria-hidden', 'true');
    expect(await page.locator('#demande :is(input, textarea, select)').evaluateAll((l) => l.map((e) => e.name))).toEqual(['barName', 'contactName', 'email', 'city', 'consent', 'piege', '']);
    await page.waitForLoadState('networkidle');
    demandes.length = 0;
    await page.locator('#demande-bar').pressSequentially('Le Zinc');
    await page.waitForTimeout(400);
    expect(demandes, 'taper ne demande rien au réseau').toEqual([]);
    // Le brouillon de l’onglet est celui d’avant : les quatre champs, rien de plus.
    expect(await page.evaluate(() => [Object.keys(sessionStorage), Object.keys(localStorage), Object.keys(JSON.parse(sessionStorage.getItem('baromatch-demande-bar')))]))
      .toEqual([['baromatch-demande-bar'], [], ['barName', 'contactName', 'email', 'city']]);
  });

  test('après l’envoi, la devanture allumée garde son nom ; elle le retrouve aussi avec le brouillon, après un rechargement', async ({ page }) => {
    await simulerServeur(page);
    await page.clock.install();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PAGE);
    await pret(page);
    await page.fill('#demande-bar', 'Le Zinc des Amis');
    await page.reload();
    await pret(page);
    expect((await enseigne(page)).texte, 'le brouillon retrouvé').toBe('Le Zinc des Amis');
    await envoyerUneDemande(page);
    await expect(page.locator('#demande-envoyee')).toBeVisible();
    const lue = await enseigne(page);
    expect([lue.texte, lue.encre]).toEqual(['Le Zinc des Amis', 1]);
    await attendreLAllumage(page, 1);
    // « C’est envoyé. » et l’enseigne sont ensemble à l’écran.
    await expect(page.locator('.merci__titre')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#enseigne')).toBeInViewport({ ratio: 0.9 });
  });

  // Sur un iPhone, sous les barres de Safari (390 × 664), la feuille du formulaire couvrait toute la devanture : l’enseigne n’y était
  // jamais lue. Elle dépasse maintenant de la feuille à toutes les hauteurs, et le premier champ est dans l’écran avec elle.
  for (const chemin of [PAGE, '/en/for-bars/']) {
    for (const [largeur, hauteur] of [[320, 640], [360, 640], [375, 667], [390, 664], [390, 844], [768, 1024]]) {
      test(`${chemin}, arrivé par #proposer à ${largeur} × ${hauteur} : l’enseigne se lit en entier au-dessus de la feuille, le premier champ avec elle`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await page.goto(`${chemin}#proposer`);
        await pret(page);
        await page.waitForFunction(laPoliceEstLa);
        await page.fill('#demande-bar', 'Le Zinc des Amis');
        await page.evaluate(() => document.querySelector('#proposer').scrollIntoView());
        const lu = await page.evaluate(() => {
          const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { haut: Math.round(b.top), bas: Math.round(b.bottom), hauteur: b.height }; };
          return { enseigne: r('#enseigne'), devanture: r('.devanture--nuit'), feuille: r('.carte-formulaire'), champ: r('#demande-bar') };
        });
        const ou = JSON.stringify(lu);
        expect(lu.enseigne.haut, ou).toBeGreaterThanOrEqual(0);
        // Sous l’enseigne, un bout de la salle allumée : la maquette est vue sur 40 % de sa hauteur au moins.
        expect(lu.feuille.haut - lu.devanture.haut, ou).toBeGreaterThanOrEqual(0.4 * lu.devanture.hauteur);
        expect(lu.feuille.haut, ou).toBeGreaterThanOrEqual(lu.enseigne.bas + 20);
        expect(lu.champ.bas, ou).toBeLessThanOrEqual(hauteur);
      });
    }
  }

  test('au téléphone, l’enseigne reste au-dessus du champ : le champ amené à l’écran, son nom s’y lit en le tapant', async ({ page }) => {
    // La hauteur qui reste sur un iPhone quand le clavier est sorti : environ 400 px.
    await page.setViewportSize({ width: 390, height: 400 });
    await page.goto(PAGE);
    await pret(page);
    await page.locator('#demande-bar').focus();
    await page.locator('#demande-bar').pressSequentially('Le Zinc des Amis');
    await expect(page.locator('#demande-bar')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#enseigne')).toBeInViewport({ ratio: 0.9 });
  });
});

// Les deux objets du comptoir, montrés d’un toucher et sans script : le scan à la porte, puis ce qui reste après le match.
test.describe('« Voir après le match » : l’Historique, d’un toucher', () => {
  for (const [nom, options] of [['au doigt', {}], ['sans JavaScript', { javaScriptEnabled: false }]]) {
    test(`${nom} : la Console montre l’Historique, puis revient à ce soir ; la page ne bouge pas`, async ({ browser, baseURL }) => {
      const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, ...options });
      const page = await contexte.newPage();
      await page.goto(PAGE);
      if (options.javaScriptEnabled !== false) await pret(page);
      const console_ = page.locator('.outil--console');
      await console_.scrollIntoViewIfNeeded();
      const apres = console_.locator('.outil__apres');
      await expect(apres).toHaveAttribute('src', '/img/bars/console-historique-640.webp');
      await expect(apres).toHaveCSS('opacity', '0');
      const bouton = console_.locator('.outil__bouton');
      await expect(bouton).toHaveText(/Voir après le match/);
      await bouton.evaluate((b) => scrollBy(0, b.getBoundingClientRect().top - 700));
      const avant = await page.evaluate(() => scrollY);
      await bouton.click();
      await expect(apres).toHaveCSS('opacity', '1');
      await expect(console_.locator('.outil__retour')).toBeVisible();
      expect(Math.abs(await page.evaluate(() => scrollY) - avant)).toBeLessThanOrEqual(2);
      await expect(console_.locator('.outil__demo')).toHaveText('Écran de démonstration');
      // Ce que l’image dit en mots : aucun chiffre inventé, rien n’est promis.
      expect(await apres.getAttribute('alt')).not.toMatch(/\d|%/);
      await bouton.click();
      await expect(apres).toHaveCSS('opacity', '0');
      await contexte.close();
    });
  }
});

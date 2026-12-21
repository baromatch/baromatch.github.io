// La page Presse et partenariats, « le kit sur la page » : les logos à télécharger, cinq écrans de l’appli d’aujourd’hui
// (chacun marqué « Écran de démonstration »), le film à regarder, les deux couleurs et la police, le texte à copier avec
// les mots de marque.json, ce que Baromatch n’est pas (ni paris sportifs, ni diffuseur, ni vente d’alcool), le mot du
// fondateur (ses mots, mot pour mot, rien d’écrit à sa place), les partenariats et à qui écrire. Aucun emplacement vide
// en ligne. Ses données structurées la relient à l’Organization de l’accueil.
// Le reste (référencement, liens, accessibilité, politique de sécurité, pied de page) vient de tests/outils/pages.mjs ;
// le jour (un seul bouton ambre, contraste, texte agrandi, rien qui bouge), de tests/pages-du-jour.spec.mjs.
import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { MOT_DU_FONDATEUR, motPourMot, SIGNATURE_DU_FONDATEUR } from './outils/fondateur.mjs';

const PAGE = '/presse.html';
const ORIGINE = 'https://baromatch.fr';
const MARQUE = JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8'));
const PHRASE_DROITS = 'Les logos, les captures, l’affiche et le texte à copier de cette page peuvent être repris pour parler de Baromatch : les images sans les modifier, le texte sans en changer le sens.';
const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();

test.use({ javaScriptEnabled: false });

test('Baromatch en bref : le slogan, la phrase et la description de marque.json, mot pour mot', async ({ page }) => {
  await page.goto(PAGE);
  const texte = normaliser(await page.locator('main').textContent());
  for (const cle of ['slogan', 'uneLigne', 'description']) expect(texte, cle).toContain(normaliser(MARQUE[cle]));
  // Vrai aujourd’hui : iPhone et Android, d’abord Paris, bientôt sur les stores ; l’appli ne coûte rien au fan (la boutique, elle,
  // vend des pièces : jamais « tu ne paies rien à Baromatch »).
  if (!MARQUE.appli.ouverte) expect(texte).toContain('Elle arrive bientôt sur l’App Store et Google Play, d’abord à Paris.');
  // « bientôt sur l’App Store » tient tant que marque.json n’a pas de lien iPhone : le jour où il en a un, ce test tombe.
  if (texte.includes('bientôt sur l’App Store')) expect(MARQUE.appli.iphone, 'un lien iPhone dans marque.json : relire « bientôt sur l’App Store » (Presse, À propos), l’accueil et llms.txt').toBe('');
  const fait = async (nom) => normaliser(await page.locator('.presse__faits > div').filter({ has: page.locator('dt', { hasText: nom }) }).locator('dd').textContent());
  expect(await fait('Pour les fans')).toBe('L’appli ne te coûte rien. Ce que tu prends au bar, tu le paies au bar.');
  expect(await fait('Aujourd’hui')).toBe('L’appli tourne déjà en test sur iPhone et Android. Elle arrive bientôt sur l’App Store et Google Play, d’abord à Paris.');
  // Qui publie : le nom, puis les mentions légales pour le reste.
  expect(await fait('Qui publie')).toBe('Skander Kamoun, fondateur. Détails dans les mentions légales.');
  expect(texte).not.toMatch(/Tu ne paies rien|Gratuit\. Ce qu’ils/);
  // Le chapô : la description de marque.json, entière (le kit est dans la fiche, à côté).
  expect(normaliser(await page.locator('.presse__chapo').textContent())).toBe(normaliser(MARQUE.description));
});

// Une seule liste : ce que Baromatch n’est pas, et ce qu’il refuse (les écussons et les logos de compétition ou de
// chaîne, un bar qui paierait pour passer devant), rien qui ne soit déjà vrai ailleurs sur le site.
test('ce que Baromatch n’est pas : ni paris sportifs, ni diffuseur, ni vente d’alcool, ni écusson, ni bar qui paie', async ({ page }) => {
  await page.goto(PAGE);
  const points = (await page.locator('#n-est-pas + ul > li > strong').allTextContents()).map(normaliser);
  expect(points).toEqual(['Pas un site de paris sportifs.', 'Pas un diffuseur.', 'Pas un vendeur d’alcool.', 'Ni écusson, ni logo.', 'Aucun bar ne paie pour passer devant un autre.']);
  const liste = normaliser(await page.locator('#n-est-pas + ul').textContent());
  expect(liste).toContain('Et jamais d’alcool à gagner.');
  expect(liste).toContain('Pas d’écusson de club : chaque club a son insigne Baromatch, celui de l’appli (ses couleurs, le motif de son maillot, un code de trois lettres), et son nom écrit en toutes lettres. Aucun logo de compétition ni de chaîne.');
  expect(liste).toContain('Sur ce site, les bars sont rangés par ville, par arrondissement, puis par nom.');
  await expect(page.locator('main')).not.toContainText('Ce que Baromatch refuse');
  // Vrai aussi le jour où l’appli proposera des pronostics entre amis : ni pari, ni cote, ni argent, jamais.
  const paris = normaliser(await page.locator('#n-est-pas + ul > li').first().textContent());
  expect(paris).toContain('on ne parie pas sur Baromatch : ni mise, ni cote, ni argent en jeu.');
  expect(paris).not.toMatch(/pronostic/i);
});

// Ses mots à lui, écrits le 26 octobre 2026 : publiés tels quels, avec la typographie du site (l’apostrophe ’, une
// espace insécable avant « : » et « ? »), signés. Le kit d’abord (le logo, les écrans, le film, les couleurs, le texte à
// copier), puis ce que Baromatch n’est pas, et ses mots juste après, là où un journaliste les cite. Les partenariats
// remontent avant les couleurs : une phrase et son bouton.
test('le mot du fondateur : ses mots, mot pour mot, signés, juste après « Ce que Baromatch n’est pas »', async ({ page }) => {
  await page.goto(PAGE);
  const titres = (await page.locator('main h2').allTextContents()).map(normaliser);
  expect(titres).toEqual(['La fiche de Baromatch', 'Le logo', 'Les écrans de l’appli', 'Le film', 'Partenariats', 'Les couleurs et la police', 'Le texte à copier', 'Ce que Baromatch n’est pas', 'Le mot du fondateur', 'Écrire à Baromatch']);
  const mot = page.locator('#mot-du-fondateur + figure');
  const cite = await mot.locator('blockquote').textContent();
  expect(motPourMot(cite)).toBe(MOT_DU_FONDATEUR);
  expect(cite).not.toMatch(/'| [:;?!]/);
  expect(cite).toContain('simple\u00a0: où');
  expect(cite).toContain('de la place\u00a0? Je');
  expect(normaliser(await mot.locator('figcaption').textContent())).toBe(SIGNATURE_DU_FONDATEUR);
});

test('aucun emplacement vide, ni lu, ni dans la source, et la page reste indexable', async ({ page, request }) => {
  // Ni dans la page servie (texte, commentaires, classes), ni dans aucune page HTML du dépôt.
  const source = await (await request.get(PAGE)).text();
  const aEcrire = /[àa] [ée]crire|[àa] compl[ée]ter|presse__a-ecrire|son fondateur arrive/i;
  expect(source).not.toMatch(aEcrire);
  for (const fichier of readdirSync(racine).filter((f) => f.endsWith('.html'))) {
    expect(readFileSync(path.join(racine, fichier), 'utf8'), fichier).not.toMatch(aEcrire);
  }
  await page.goto(PAGE);
  await expect(page.locator('#histoire')).toHaveCount(0);
  // Chaque titre de la page a son contenu : aucun titre vide.
  const vides = await page.$$eval('main h2', (titres) => titres.filter((h2) => !h2.nextElementSibling || /^H[12]$/.test(h2.nextElementSibling.tagName)).map((h2) => h2.textContent));
  expect(vides).toEqual([]);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'max-image-preview:large');
  expect(readFileSync(path.join(racine, 'sitemap.xml'), 'utf8')).toContain('<loc>https://baromatch.fr/presse.html</loc>');
});

test('les logos : fond clair, fond sombre et icône, chacun en SVG et en PNG à télécharger', async ({ page }) => {
  await page.goto(PAGE);
  const fichiers = await page.$$eval('.presse__logo .presse__fichiers a', (liens) => liens.map((a) => [a.getAttribute('href'), a.hasAttribute('download')]));
  expect(fichiers).toEqual(['baromatch-logo-fond-clair', 'baromatch-logo-fond-sombre', 'baromatch-icone']
    .flatMap((nom) => [[`/presse/${nom}.svg`, true], [`/presse/${nom}.png`, true]]));
  // Chaque aperçu montre le SVG qu’on télécharge.
  const apercus = await page.$$eval('.presse__apercu img', (images) => images.map((img) => img.getAttribute('src')));
  expect(apercus).toEqual(['/presse/baromatch-logo-fond-clair.svg', '/presse/baromatch-logo-fond-sombre.svg', '/presse/baromatch-icone.svg']);
});

// Les écrans d’aujourd’hui, ceux de l’accueil (des clubs, des bars et des rues inventés), chacun marqué « Écran de
// démonstration » et téléchargeable en 600 px. Les anciennes captures (un bar inventé à une vraie adresse, de vrais
// clubs à une date passée, « 1 place par compte ») ne sont plus ni sur la page, ni dans le site.
test('les écrans et le film : cinq écrans d’aujourd’hui chargés tard, chacun marqué et à télécharger, le film à un clic', async ({ page }) => {
  await page.goto(PAGE);
  const ecrans = await page.$$eval('#ecrans ~ .presse__ecrans figure', (figures) => figures.map((figure) => {
    const img = figure.querySelector('img');
    const lien = figure.querySelector('figcaption a');
    return {
      src: img.getAttribute('src'), srcset: img.getAttribute('srcset'), paresseuse: img.getAttribute('loading') === 'lazy',
      etiquette: figure.querySelector('.exemple')?.textContent ?? '', nom: figure.querySelector('figcaption strong')?.textContent ?? '',
      telecharger: lien && [lien.getAttribute('href'), lien.hasAttribute('download'), lien.textContent.replace(/\s+/g, ' ').trim()],
    };
  }));
  expect(ecrans.map((e) => e.nom)).toEqual(['Ce soir', 'La recherche', 'La page d’un bar', 'Ta soirée', 'Tu y es']);
  for (const [i, nom] of ['ce-soir', 'carte-recherche', 'bar', 'ta-soiree', 'tu-y-es'].entries()) {
    const ecran = ecrans[i];
    expect(ecran.src).toBe(`/img/appli/${nom}-300.webp`);
    expect(ecran.srcset).toBe(`/img/appli/${nom}-300.webp 300w, /img/appli/${nom}-400.webp 400w, /img/appli/${nom}-600.webp 600w`);
    expect(ecran.paresseuse, nom).toBe(true);
    expect(ecran.etiquette, nom).toBe('Écran de démonstration');
    // Le fichier téléchargé porte lui-même « Écran de démonstration » (le test suivant le vérifie dans l’image).
    expect(ecran.telecharger[0], nom).toBe(`/presse/ecran-${nom}-demonstration.png`);
    expect(ecran.telecharger[1], nom).toBe(true);
    expect(ecran.telecharger[2], nom).toMatch(/^Télécharger l’écran .+ \(PNG, 600 px\)$/);
  }
  expect(normaliser(await page.locator('#ecrans + p').textContent())).toContain('Sur ces écrans, les bars, les clubs, les pseudos et les chiffres sont inventés. Chaque fichier le dit, sous l’écran.');
  const source = readFileSync(path.join(racine, 'presse.html'), 'utf8');
  expect(source).not.toMatch(/capture-|Oberkampf|1 place par compte/);
  expect(readdirSync(path.join(racine, 'presse')).filter((nom) => nom.startsWith('capture-'))).toEqual([]);
  await expect(page.locator('a.presse__affiche')).toHaveAttribute('href', '/baromatch-film.mp4');
  await expect(page.locator('a.presse__affiche img')).toHaveAttribute('src', '/baromatch-film.webp');
  // Le film est daté sous ses liens (21 décembre 2026) : sa dernière image dit « Bientôt sur Android, à Paris », la page
  // dit l’appli en test sur iPhone et Android ; la date dit pourquoi (le film n’est pas refait). La phrase reste vraie le
  // jour des stores : elle ne recopie pas l’image de fin (citée une fois, dans « Ce que montre le film ») et ne dit ni
  // « bientôt » ni « en test » (tests/jour-des-stores.spec.mjs).
  await expect(page.locator('.presse__liens-film + .presse__film-date')).toHaveText('Le film date du 28 octobre 2026 : sa dernière image dit où en était l’appli ce jour-là.');
  expect(normaliser(await page.locator('#film-texte li').last().textContent())).toContain('« Bientôt sur Android, à Paris »');
  // La phrase du film, entière, et rien d’un attribut perdu dans le texte.
  await expect(page.locator('#film + p')).toHaveText('Le film de présentation de Baromatch : 15 secondes, sans le son, en portrait. Ses bars, ses clubs, ses pseudos et ses chiffres sont inventés.');
  expect(await page.locator('#film ~ *').evaluateAll((e) => e.map((x) => x.textContent).join(' '))).not.toMatch(/">|<\/a>|alt=/);
});

// Un écran téléchargé quitte la page qui dit qu’il est inventé : le fichier le dit lui-même. Chaque PNG est l’écran de
// 600 px de l’accueil, pixel pour pixel, puis, dessous et jamais dessus, une bande de nuit écrite en clair (« Écran de
// démonstration », et ce qui est inventé). La recette : generateur/outils/ecrans-presse.mjs, à relancer quand une capture
// change ; ce test tombe si un fichier n’est plus l’écran du jour ou n’a plus sa bande.
test.describe('les écrans à télécharger', () => {
  test.use({ javaScriptEnabled: true });
  test('chaque fichier est l’écran du jour, avec sous lui la bande « Écran de démonstration »', async ({ page }) => {
    const { ECRANS_DE_LA_PRESSE, LARGEUR, HAUTEUR_DE_L_ECRAN, HAUTEUR_DE_LA_BANDE, ETIQUETTE, PRECISION, fichierDeLaPresse } = await import('../generateur/outils/ecrans-presse.mjs');
    expect(ECRANS_DE_LA_PRESSE).toEqual(['ce-soir', 'carte-recherche', 'bar', 'ta-soiree', 'tu-y-es']);
    expect([ETIQUETTE, PRECISION]).toEqual(['Écran de démonstration', 'Les bars, les clubs, les pseudos et les chiffres sont inventés.']);
    await page.goto(PAGE);
    for (const ecran of ECRANS_DE_LA_PRESSE) {
      // Un PNG de 600 px de large, l’écran plus la bande.
      const octets = readFileSync(path.join(racine, fichierDeLaPresse(ecran)));
      expect(octets.subarray(1, 4).toString(), ecran).toBe('PNG');
      expect([octets.readUInt32BE(16), octets.readUInt32BE(20)], ecran).toEqual([LARGEUR, HAUTEUR_DE_L_ECRAN + HAUTEUR_DE_LA_BANDE]);
      const lu = await page.evaluate(async ({ png, webp, hauteur, bande }) => {
        const pixels = async (src, y, h) => {
          const image = new Image();
          image.src = src;
          await image.decode();
          const toile = document.createElement('canvas');
          toile.width = image.naturalWidth;
          toile.height = h;
          const contexte = toile.getContext('2d', { willReadFrequently: true });
          contexte.drawImage(image, 0, -y);
          return contexte.getImageData(0, 0, toile.width, h).data;
        };
        // L’écran : le haut du PNG est l’écran de 600 px, au plus 3 niveaux d’écart sur chaque point d’une grille.
        const [a, b] = [await pixels(png, 0, hauteur), await pixels(webp, 0, hauteur)];
        let ecart = 0;
        for (let y = 5; y < hauteur; y += 37) for (let x = 5; x < 600; x += 23) {
          const i = (y * 600 + x) * 4;
          ecart = Math.max(ecart, Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
        }
        // La bande : de la nuit, et du texte clair dessus (ses deux lignes).
        const d = await pixels(png, hauteur, bande);
        let clairs = 0;
        let nuit = 0;
        for (let i = 600 * 4 * 4; i < d.length; i += 4) {
          if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 190) clairs += 1;
          if (d[i] < 20 && d[i + 1] < 20 && d[i + 2] < 25) nuit += 1;
        }
        return { ecart, clairs, nuit, total: d.length / 4 - 600 * 4 };
      }, { png: `/${fichierDeLaPresse(ecran)}`, webp: `/img/appli/${ecran}-600.webp`, hauteur: HAUTEUR_DE_L_ECRAN, bande: HAUTEUR_DE_LA_BANDE });
      expect(lu.ecart, `${ecran} : l’écran du fichier n’est plus celui de l’accueil`).toBeLessThanOrEqual(3);
      expect(lu.nuit / lu.total, `${ecran} : la bande n’est pas de nuit`).toBeGreaterThan(0.75);
      expect(lu.clairs, `${ecran} : la bande n’a pas son texte`).toBeGreaterThan(2000);
    }
  });
});

// Écrire : les deux boutons vont à l’adresse de marque.json, sans phrase qui la redise ; la phrase de secours la donne
// en toutes lettres. Sous les écrans, un autre format ou une plus grande taille se demande à la même adresse.
// Chaque écran se charge à la taille de son cadre (21 décembre 2026). Son écran fait au plus 196 px de large, à toute
// taille de texte (le cadre plafonne à 206 px) : à 2 points par pixel, 392 px, d’où le fichier de 400 px, et non celui
// de 600 (sur un réseau lent, Chromium charge les images paresseuses de plus loin : les cinq partaient en 600 px,
// 161 Ko). Au téléphone de Lighthouse (412 px, 1,75 point par pixel), celui de 400 aussi ; à 3 points par pixel,
// celui de 600 ; à l’ordinateur, celui de 300. La miniature du kit, haute de 34 à 40 px, a son fichier de 56 px (1,5 Ko), et non
// l’écran « Ce soir » de 300 px (15 Ko) : l’écran entier ne se charge qu’une fois, dans son cadre.
test('chaque écran à la taille de son cadre : 400 px au téléphone, 600 à 3 points par pixel, 300 à l’ordinateur ; la miniature du kit à 56 px', async ({ browser }) => {
  const NOMS = ['ce-soir', 'carte-recherche', 'bar', 'ta-soiree', 'tu-y-es'];
  for (const [vue, attendu] of [
    [{ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true }, 400],
    [{ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 400],
    [{ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 600],
    [{ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, 300],
  ]) {
    const contexte = await browser.newContext(vue);
    const page = await contexte.newPage();
    const demandes = [];
    page.on('request', (requete) => { if (requete.url().includes('/img/appli/')) demandes.push(new URL(requete.url()).pathname); });
    await page.goto(PAGE);
    const ecrans = page.locator('#ecrans ~ .presse__ecrans img');
    await expect(ecrans).toHaveCount(5);
    for (let i = 0; i < 5; i += 1) {
      await ecrans.nth(i).scrollIntoViewIfNeeded();
      await expect.poll(() => ecrans.nth(i).evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    }
    const choisis = await ecrans.evaluateAll((images) => images.map((img) => new URL(img.currentSrc).pathname));
    expect(choisis, `${vue.viewport.width} px, ${vue.deviceScaleFactor}×`).toEqual(NOMS.map((nom) => `/img/appli/${nom}-${attendu}.webp`));
    const miniature = page.locator('.fiche__kit li').nth(1).locator('img');
    expect(await miniature.evaluate((img) => new URL(img.currentSrc).pathname)).toBe('/img/appli/ce-soir-56.webp');
    // Assez de points pour la miniature : sa largeur affichée, à ce nombre de points par pixel, tient dans 56 px.
    expect(await miniature.evaluate((img) => img.getBoundingClientRect().width * devicePixelRatio)).toBeLessThanOrEqual(56);
    // Chaque fichier une fois, et rien d’autre que la miniature et les cinq écrans à cette taille.
    expect(demandes.toSorted()).toEqual(['/img/appli/ce-soir-56.webp', ...NOMS.map((nom) => `/img/appli/${nom}-${attendu}.webp`)].toSorted());
    await contexte.close();
  }
});

test('le contact presse : l’adresse de marque.json, et un autre format des écrans sur demande', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator('#contact + ul.presse__ecrire')).toHaveCount(1);
  for (const lien of await page.locator('#contact ~ .presse__ecrire a').all()) expect(await lien.getAttribute('href')).toMatch(new RegExp(`^mailto:${MARQUE.contact}\\?subject=`));
  await expect(page.locator('#contact ~ .presse__secours .presse__adresse')).toHaveText(MARQUE.contact);
  const autre = page.locator('#ecrans ~ .presse__autre-format');
  expect(normaliser(await autre.textContent())).toBe('Besoin d’un autre format ou d’une plus grande taille ? Écris-nous.');
  await expect(autre.locator('a')).toHaveAttribute('href', `mailto:${MARQUE.contact}?subject=Presse%20%E2%80%93%20Baromatch`);
});

// Le logo et l’icône, avec les tailles des fichiers qu’on télécharge, lues dans leurs PNG.
test('les tailles dites du logo et de l’icône sont celles de leurs fichiers', async ({ page }) => {
  const tailleDuPng = (nom) => { const o = readFileSync(path.join(racine, 'presse', nom)); return [o.readUInt32BE(16), o.readUInt32BE(20), o[25]]; };
  expect(tailleDuPng('baromatch-logo-fond-clair.png').slice(0, 1)).toEqual([2400]);
  expect(tailleDuPng('baromatch-logo-fond-sombre.png').slice(0, 1)).toEqual([2400]);
  // Le logo a de la transparence (type 6) ; l’icône est sur la nuit, carrée, sans transparence.
  expect(tailleDuPng('baromatch-logo-fond-clair.png')[2]).toBe(6);
  expect(tailleDuPng('baromatch-icone.png')).toEqual([1024, 1024, 2]);
  await page.goto(PAGE);
  expect(normaliser(await page.locator('#logos + p').textContent())).toBe('Le logo en SVG (net à toutes les tailles) et en PNG (2400 px de large, fond transparent). L’icône de l’appli en SVG et en PNG (1024 px, sur la nuit). Garde-les tels quels : mêmes couleurs, mêmes proportions, sans effet ajouté.');
});

test('données structurées : une page « à propos » de l’Organization de l’accueil, et son fil d’Ariane', async ({ page }) => {
  await page.goto('/');
  const accueil = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  const organisation = accueil['@graph'].find((n) => n['@type'] === 'Organization');

  await page.goto(PAGE);
  const { '@graph': graphe } = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  const fiche = graphe.find((n) => n['@type'] === 'AboutPage');
  // La page se suffit : elle recopie l’Organization complète de l’accueil.
  expect(graphe.find((n) => n['@type'] === 'Organization')).toEqual(organisation);
  const fil = graphe.find((n) => n['@type'] === 'BreadcrumbList');
  expect(fiche.about['@id']).toBe(organisation['@id']);
  expect(fiche.isPartOf['@id']).toBe(`${ORIGINE}/#site`);
  expect(fiche.breadcrumb['@id']).toBe(fil['@id']);
  expect(fiche.description).toBe(await page.locator('meta[name="description"]').getAttribute('content'));
  expect(fil.itemListElement.map((e) => [e.position, e.name, e.item])).toEqual([
    [1, 'Accueil', `${ORIGINE}/`],
    [2, 'Presse et partenariats', `${ORIGINE}${PAGE}`],
  ]);
  // Datée comme la page, et comme le plan du site : le 21 décembre 2026, ses écrans, la date du film et le lien du kit.
  const affichee = normaliser(await page.locator('.document__date').textContent());
  expect(affichee).toBe('Mise à jour le 21 décembre 2026');
  expect(fiche.dateModified).toBe('2026-12-21');
  expect(readFileSync(path.join(racine, 'sitemap.xml'), 'utf8')).toContain('<url><loc>https://baromatch.fr/presse.html</loc><lastmod>2026-12-21</lastmod></url>');
});

test('le film en texte, les droits des visuels, et une adresse qui passe à la ligne à 200 %', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator('#film ~ .presse__liens-film a[href="#film-texte"]')).toHaveText('Ce que montre le film, en texte');
  // Le film reste à regarder, et la page le dit : un lien pour le voir, aucun pour le télécharger ; l’affiche, elle,
  // se télécharge, et c’est elle que la description de la page nomme.
  await expect(page.locator('#film ~ p.presse__film-droits')).toHaveText('Le film se regarde, il ne se reprend pas. Seule son affiche peut être utilisée.');
  const description = 'Le kit de Baromatch, l’appli gratuite pour trouver un bar qui diffuse ton match à Paris : logos, écrans, affiche du film, texte à copier et contact.';
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', description);
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description);
  expect(JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph'].find((n) => n['@type'] === 'AboutPage').description).toBe(description);
  // L’affiche du film, en 540 et 720 px : jamais agrandie sur un téléphone à ×3 (tests/pages-du-jour.spec.mjs).
  await expect(page.locator('a.presse__affiche img')).toHaveAttribute('srcset', '/baromatch-film.webp 540w, /baromatch-film-720.webp 720w');
  // Le film reste à regarder : un lien pour le voir, aucun pour le télécharger ; l’affiche, elle, se télécharge.
  await expect(page.locator('#film ~ .presse__liens-film a[href="/baromatch-film.mp4"]')).toHaveText('Voir le film (MP4)');
  expect(await page.locator('a[download][href$=".mp4"]').count()).toBe(0);
  await expect(page.locator('#film ~ .presse__liens-film a[download][href="/baromatch-film.webp"]')).toHaveCount(1);
  await expect(page.locator('main')).toContainText(PHRASE_DROITS);
  const adresses = await page.$$eval('a[href="mailto:contact@baromatch.fr"]', (liens) => liens.map((a) => a.innerHTML));
  expect(adresses.length).toBeGreaterThan(0);
  for (const html of adresses) expect(html).toBe('contact@<wbr>baromatch.fr');
});

test('les droits du kit presse : la phrase du propriétaire, texte à copier compris, citée mot pour mot dans les mentions légales, et plus de « libres d’utilisation »', async ({ page }) => {
  const lire = (fichier) => readFileSync(path.join(racine, fichier), 'utf8');
  const texteDe = (html) => normaliser(html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' '));
  const phrase = texteDe(lire('presse.html').match(/<p>(Les logos, les captures[^<]*)<\/p>/)[1]);
  expect(phrase).toBe(normaliser(PHRASE_DROITS));
  const mentions = texteDe(lire('mentions-legales.html').match(/<h2>Propriété intellectuelle<\/h2>\s*<p>([\s\S]*?)<\/p>/)[1]);
  expect(mentions).toContain(`Seule exception, celle de la page Presse : « ${phrase} »`);
  // Rendu : la page Presse et les mentions disent la même phrase, et la citation mène à la page Presse.
  await page.goto(PAGE);
  expect(normaliser(await page.locator('main').textContent())).toContain(phrase);
  await page.goto('/mentions-legales.html');
  expect(normaliser(await page.locator('main').textContent())).toContain(`« ${phrase} »`);
  await expect(page.locator('main a[href="/presse.html"]')).toHaveText('page Presse');
  // Les mentions sont datées du jour de la nouvelle phrase, sur la page et dans le plan du site.
  await expect(page.locator('.document__date')).toHaveText('Mises à jour le 1er novembre 2026');
  expect(lire('sitemap.xml')).toContain('<url><loc>https://baromatch.fr/mentions-legales.html</loc><lastmod>2026-11-01</lastmod></url>');
  // Le film reste à regarder : aucun lien de téléchargement vers le MP4.
  expect(await page.locator('a[download][href$=".mp4"]').count()).toBe(0);
  // L’ancienne formule n’est plus nulle part dans les fichiers publiés.
  const publies = (dossier) => readdirSync(path.join(racine, dossier), { withFileTypes: true }).flatMap((e) => {
    if (['node_modules', '.git', 'tests', 'docs'].includes(e.name)) return [];
    const chemin = path.join(dossier, e.name);
    if (e.isDirectory()) return publies(chemin);
    return /\.(html|txt|md|json|xml|js|css)$/.test(e.name) ? [chemin] : [];
  });
  // Ni « libres d’utilisation », ni l’ancienne phrase des droits (le 1er novembre, le texte à copier y entre).
  for (const fichier of publies('.')) {
    expect(lire(fichier), fichier).not.toContain('libres d’utilisation');
    expect(lire(fichier), fichier).not.toContain('peuvent être utilisés pour parler de Baromatch');
  }
});

// L’ouverture dit à qui écrire : un seul bouton ambre, pour la presse (le visiteur de cette page), puis le partenariat
// en contour, et une ligne pour le patron de bar qui arrive ici. Les deux objets de message sont ceux de la page.
test('l’ouverture : la fiche (écrire pour la presse ou pour un partenariat, l’adresse, le kit, ce que Baromatch n’est pas), une ligne pour un bar, et les étiquettes du kit', async ({ page }) => {
  await page.goto(PAGE);
  const ouverture = page.locator('.presse__ouverture');
  const liens = await ouverture.locator('.fiche__boutons a, .presse__bar a').evaluateAll((a) => a.map((l) => [l.className, l.textContent.trim(), l.getAttribute('href')]));
  expect(liens).toEqual([
    ['capsule', 'Écrire pour la presse', `mailto:${MARQUE.contact}?subject=Presse%20%E2%80%93%20Baromatch`],
    ['presse__bouton', 'Écrire pour un partenariat', `mailto:${MARQUE.contact}?subject=Partenariat%20%E2%80%93%20Baromatch`],
    ['', 'Proposer mon bar', '/pour-les-bars.html#proposer'],
  ]);
  expect(normaliser(await ouverture.locator('.presse__bar').textContent())).toBe('Tu tiens un bar ? Proposer mon bar');
  expect(normaliser(await ouverture.textContent())).toContain(PHRASE_DROITS);
  // La fiche : ce qu’est Baromatch (le chapô), pour qui, où, une personne à qui écrire, le kit, ce qu’il n’est pas.
  const fiche = ouverture.locator('.tableau--fiche');
  await expect(fiche.locator('.tableau__lieu')).toHaveText('Paris d’abord');
  expect(await fiche.locator('dt').allTextContents()).toEqual(['Écrire', 'Le kit', 'Ce qu’il n’est pas', 'Pour qui', 'À prendre']);
  await expect(fiche.locator('.fiche__ligne--chiffre dd')).toContainText('L’appli est pour les fans de 18 ans et plus, et gratuite pour eux.');
  expect(await fiche.locator('.volet b').evaluateAll((l) => l.map((b) => b.dataset.n))).toEqual(['1', '8']);
  await expect(fiche.locator('.fiche__dit')).toHaveText('Le fondateur te répond.');
  await expect(fiche.locator('.fiche__adresse')).toHaveAttribute('href', `mailto:${MARQUE.contact}`);
  await expect(fiche.locator('.fiche__kit-lien')).toHaveAttribute('href', '#logos');
  // Le lien dit ce qu’il fait (21 décembre 2026) : il mène aux fichiers, plus bas ; « Tout le kit, à télécharger »
  // promettait un seul fichier qui n’existe pas.
  await expect(fiche.locator('.fiche__kit-lien')).toHaveText('Chaque fichier, à télécharger plus bas');
  expect(readFileSync(path.join(racine, 'presse.html'), 'utf8')).not.toContain('Tout le kit');
  await expect(fiche.locator('.fiche__nest-pas')).toHaveAttribute('href', '#n-est-pas');
  expect(normaliser(await fiche.locator('.fiche__nest-pas').textContent())).toBe('Ni paris, ni alcool à gagner, ni écusson ni logo de compétition ; aucun bar ne paie pour passer devant.');
  // Le kit à prendre : le logo et l’écran de démonstration se téléchargent ; le film se regarde, il ne se reprend pas.
  expect(await fiche.locator('.fiche__kit a').evaluateAll((a) => a.map((l) => [l.getAttribute('href'), l.hasAttribute('download')]))).toEqual([
    ['/presse/baromatch-logo-fond-clair.svg', true], ['/presse/ecran-ce-soir-demonstration.png', true], ['#film', false],
  ]);
  expect(normaliser(await fiche.locator('.fiche__kit li').nth(1).textContent())).toContain('Écran de démonstration');
  // Les étiquettes du kit, une par section, dans l’ordre réel de la page (elles remplacent le sommaire de huit pastilles).
  const etiquettes = page.getByRole('list', { name: 'Le kit, section par section' });
  const entrees = await etiquettes.locator('a').evaluateAll((a) => a.map((l) => [l.textContent.trim(), l.getAttribute('href')]));
  expect(entrees).toEqual([['Logo', '#logos'], ['Écrans', '#ecrans'], ['Film', '#film'], ['Partenariats', '#partenariats'], ['Couleurs', '#couleurs'], ['Texte', '#texte']]);
  for (const [, ancre] of entrees) await expect(page.locator(`h2${ancre}`)).toHaveCount(1);
  const ordre = await page.locator('main h2').evaluateAll((h) => h.map((e) => `#${e.id}`));
  const rangs = entrees.map(([, ancre]) => ordre.indexOf(ancre));
  expect(rangs).toEqual([...rangs].sort((x, y) => x - y));
  // Aucune pastille de sommaire, aucune icône isolée, aucune place de partenaire.
  await expect(page.locator('.presse__sommaire, .presse__icone')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText(/place (libre|partenaire)|partenaire des soirées|présenté par/i);
});

// Les cibles de la fiche, mesurées : le lien « Ni paris, ni alcool à gagner… » fait 44 px de haut même quand il tient sur une
// seule ligne (à 848 px il faisait 29 px), et chaque étiquette du kit (« Logo », « Film », « Texte ») fait 44 × 44 au moins.
test('la fiche à 848 px, texte à 100 % : le lien « Ni paris, ni alcool à gagner… » fait 44 px de haut au moins', async ({ page }) => {
  await page.setViewportSize({ width: 848, height: 900 });
  await page.goto(PAGE);
  expect((await page.locator('.fiche__nest-pas').boundingBox()).height).toBeGreaterThanOrEqual(44);
});

for (const largeur of [390, 1440]) {
  test(`à ${largeur} px, texte à 100 % : chaque étiquette du kit (« Logo », « Film », « Texte »…) fait 44 × 44 px au moins`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto(PAGE);
    const tailles = await page.locator('.fiche__etiquettes a').evaluateAll((a) => a.map((l) => { const r = l.getBoundingClientRect(); return [l.textContent.trim(), Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; }));
    expect(tailles.length).toBe(6);
    for (const [nom, largeurLien, hauteurLien] of tailles) {
      expect(largeurLien, `${nom} : largeur`).toBeGreaterThanOrEqual(44);
      expect(hauteurLien, `${nom} : hauteur`).toBeGreaterThanOrEqual(44);
    }
  });
}

// La fiche au premier écran, mesurée : l’adresse, le lien du kit et la ligne « ce qu’il n’est pas » se voient sans défiler,
// l’adresse est une cible de 44 px, et « Écrire pour la presse » est le seul bouton ambre.
for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
  test(`à ${largeur} × ${hauteur} : l’adresse, le lien du kit et « ce qu’il n’est pas » sont dans le premier écran ; l’adresse fait 44 px au moins`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto(PAGE);
    for (const selecteur of ['.fiche__adresse', '.fiche__kit-lien', '.fiche__nest-pas', '.fiche .capsule']) await expect(page.locator(selecteur), selecteur).toBeInViewport({ ratio: 1 });
    expect((await page.locator('.fiche__adresse').boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => [...document.querySelectorAll('main a, main button')].filter((e) => getComputedStyle(e).backgroundColor === 'rgb(255, 177, 61)').length)).toBe(1);
    // Aucun cadre en pointillé nulle part.
    expect(await page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => /dashed|dotted/.test(`${getComputedStyle(e).borderStyle} ${getComputedStyle(e).outlineStyle}`)).length)).toBe(0);
  });
}

// Le kit de la fiche avec le texte à 200 % (WCAG 1.4.4, le réglage du navigateur) sur un iPhone SE : les trois pièces se
// rangent l’une sous l’autre quand la fiche est étroite (en rem : la largeur suit le texte), chaque étiquette reste dans sa
// pièce, les pièces ne se chevauchent pas, et la fiche (qui rogne ce qui dépasse) ne coupe rien.
for (const texte of [100, 200]) {
  test(`à 320 px, texte à ${texte} % : les étiquettes du kit restent dans leur pièce, les pièces ne se chevauchent pas et la fiche ne coupe rien`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(PAGE);
    await page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, texte);
    const lu = await page.evaluate(() => {
      const fiche = document.querySelector('.tableau--fiche').getBoundingClientRect();
      const pieces = [...document.querySelectorAll('.fiche__kit a')].map((a) => ({ a, boite: a.getBoundingClientRect() }));
      const dehors = [];
      for (const { a, boite } of pieces) {
        // Le texte que l’on voit : celui qui n’est pas dans un « visuellement-cache » (son texte pour les lecteurs d’écran est hors cadre).
        const marcheur = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
        for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
          if (!n.data.trim() || n.parentElement.closest('.visuellement-cache')) continue;
          const plage = document.createRange();
          plage.selectNodeContents(n);
          for (const ligne of plage.getClientRects()) {
            if (ligne.width > 0 && (ligne.left < boite.left - 0.5 || ligne.right > boite.right + 0.5 || ligne.left < fiche.left - 0.5 || ligne.right > fiche.right + 0.5)) dehors.push(`${n.data.trim().slice(0, 24)} : ${Math.round(ligne.left)}–${Math.round(ligne.right)} px pour ${Math.round(boite.left)}–${Math.round(boite.right)} px`);
          }
        }
      }
      const chevauche = [];
      for (let i = 0; i < pieces.length; i += 1) for (let j = i + 1; j < pieces.length; j += 1) {
        const x = pieces[i].boite, y = pieces[j].boite;
        if (x.left < y.right - 0.5 && y.left < x.right - 0.5 && x.top < y.bottom - 0.5 && y.top < x.bottom - 0.5) chevauche.push(`${i} et ${j}`);
      }
      return { pieces: pieces.length, dehors, chevauche, defile: document.documentElement.scrollWidth > innerWidth };
    });
    expect(lu.pieces).toBe(3);
    expect(lu.dehors, 'une étiquette sort de sa pièce ou de la fiche').toEqual([]);
    expect(lu.chevauche, 'des pièces se chevauchent').toEqual([]);
    expect(lu.defile, 'la page défile de côté').toBe(false);
  });
}

// Le clavier suit ce que l’œil voit : dans la fiche, la touche Tab descend, elle ne remonte jamais (« Écrire pour la presse »
// passait avant l’adresse à l’écran, mais après elle au clavier : le foyer descendait, remontait, redescendait). À 320 et
// 1 440 px, texte à 100 et à 200 %, chaque élément qui prend le foyer dans la fiche est au même niveau que le précédent ou plus bas.
for (const largeur of [320, 1440]) for (const texte of [100, 200]) {
  test(`à ${largeur} px, texte à ${texte} % : dans la fiche, chaque lien qui prend le foyer est au niveau du précédent ou plus bas`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 700 });
    await page.goto(PAGE);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, texte);
    const parcours = [];
    for (let i = 0; i < 60; i += 1) {
      await page.keyboard.press('Tab');
      const foyer = await page.evaluate(() => {
        const e = document.activeElement;
        if (!e || !e.closest('.fiche')) return null;
        return { nom: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 40) || e.getAttribute('href'), haut: Math.round(e.getBoundingClientRect().top + window.scrollY) };
      });
      if (foyer) parcours.push(foyer);
      else if (parcours.length) break;
    }
    // Le parcours entier de la fiche, pas seulement son début : les trois liens d’écriture, le kit, « ce qu’il n’est pas ».
    expect(parcours.length).toBeGreaterThanOrEqual(7);
    const remontees = parcours.flatMap((f, i) => (i > 0 && f.haut < parcours[i - 1].haut - 0.5 ? [`« ${f.nom} » à ${f.haut} px après « ${parcours[i - 1].nom} » à ${parcours[i - 1].haut} px`] : []));
    expect(remontees).toEqual([]);
    expect(parcours.slice(0, 3).map((f) => f.nom)).toEqual(['Écrire pour la presse', 'Écrire pour un partenariat', 'contact@baromatch.fr']);
  });
}

// Le bandeau : sorti de l’écran, le tableau laisse « Écrire pour la presse » ; il s’efface devant « Écrire à Baromatch » et le pied.
test.describe('le bandeau, avec son script (la page se lit entière sans lui)', () => {
  test.use({ javaScriptEnabled: true });
  test('le bandeau garde « Écrire pour la presse » quand la fiche est partie, et s’efface devant la section d’écriture', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(PAGE);
    const bandeau = page.locator('.bandeau');
    await expect(bandeau).not.toHaveClass(/est-la/);
    await page.locator('#couleurs').scrollIntoViewIfNeeded();
    await expect(bandeau).toHaveClass(/est-la/);
    await expect(bandeau.locator('.bandeau__action')).toHaveText('Écrire pour la presse');
    await expect(bandeau.locator('.bandeau__action')).toHaveAttribute('href', `mailto:${MARQUE.contact}?subject=Presse%20%E2%80%93%20Baromatch`);
    await page.locator('#contact').scrollIntoViewIfNeeded();
    await expect(bandeau).not.toHaveClass(/est-la/);
  });

  // Au téléphone, une seule bande fixe, le menu du site (21 décembre 2026) : le bandeau s’y posait (deux bandes, 104 px
  // sur 844) et coupait son texte. À l’ordinateur, son texte est entier.
  test('au téléphone, une seule bande fixe (le menu), le pied sans la place du bandeau ; à l’ordinateur, son texte entier', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PAGE);
    const pied = () => page.locator('.pied').evaluate((p) => getComputedStyle(p).paddingBottom);
    const avant = await pied();
    await page.locator('#couleurs').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    expect(await page.locator('.bandeau').evaluate((b) => getComputedStyle(b).display)).toBe('none');
    const fixes = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => getComputedStyle(e).position === 'fixed'
      && e.getClientRects().length && e.getBoundingClientRect().height > 30 && getComputedStyle(e).visibility !== 'hidden').map((e) => e.className));
    expect(fixes.filter((c) => /bandeau/.test(c))).toEqual([]);
    expect(await pied()).toBe(avant);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(PAGE);
    await page.locator('#couleurs').scrollIntoViewIfNeeded();
    const texte = page.locator('.bandeau.est-la .bandeau__texte');
    await expect(texte).toBeVisible();
    await expect(texte).toHaveText('Presse et partenariats · le fondateur te répond');
    expect(await texte.evaluate((t) => t.scrollWidth <= t.clientWidth)).toBe(true);
  });
});

// Les deux couleurs, dites comme on les copie : le code, ses valeurs RVB (calculées du code ici), le disque peint de la
// même couleur, et leur rôle. Une seule police, nommée, avec sa licence.
test('les couleurs et la police : chaque code, ses valeurs RVB et son disque disent la même couleur', async ({ page }) => {
  await page.goto(PAGE);
  const teintes = await page.$$eval('.presse__teintes li', (liste) => liste.map((li) => ({
    nom: li.querySelector('.presse__teinte-nom').textContent.trim(),
    codes: [...li.querySelectorAll('code')].map((c) => c.textContent.trim()),
    disque: getComputedStyle(li.querySelector('.presse__disque')).backgroundColor,
    role: li.querySelector('.presse__role').textContent.trim(),
  })));
  expect(teintes.map(({ nom, role }) => [nom, role])).toEqual([['Ambre', 'La couleur de l’action.'], ['Nuit', 'Le fond de l’appli.']]);
  for (const { nom, codes: [hex, rvb], disque } of teintes) {
    const valeurs = hex.match(/^#([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})$/).slice(1).map((x) => parseInt(x, 16));
    expect(rvb, nom).toBe(valeurs.join(' '));
    expect(disque, nom).toBe(`rgb(${valeurs.join(', ')})`);
  }
  expect(teintes.map((t) => t.codes[0])).toEqual(['#FFB13D', '#0A0B10']);
  await expect(page.locator('.presse__police .presse__teinte-nom')).toHaveText('Bricolage Grotesque');
  await expect(page.locator('.presse__police a')).toHaveAttribute('href', '/fonts/LICENSE-OFL.txt');
  expect(readFileSync(path.join(racine, 'fonts', 'LICENSE-OFL.txt'), 'utf8')).toMatch(/SIL OPEN FONT LICENSE/i);
});

// « Les chiffres sont à chasse fixe, pour que les heures s’alignent : 18:42, 20:37, 21:00. » : vrai sur la page même.
// Chaque chiffre de la phrase a la même largeur (avant, la page les dessinait proportionnels : 5,5 px pour « 1 »,
// 11,7 px pour « 0 »).
test('la police : les chiffres de la phrase sur la chasse fixe ont tous la même largeur', async ({ page }) => {
  await page.goto(PAGE);
  await page.evaluate(() => document.fonts.ready);
  const phrase = page.locator('.presse__police .presse__role').filter({ hasText: 'chasse fixe' });
  await expect(phrase).toHaveCount(1);
  const chiffres = await phrase.evaluate((p) => [...p.childNodes].filter((n) => n.nodeType === 3).flatMap((noeud) => [...noeud.nodeValue].flatMap((c, i) => {
    if (!/\d/.test(c)) return [];
    const plage = document.createRange();
    plage.setStart(noeud, i);
    plage.setEnd(noeud, i + 1);
    return [[c, plage.getBoundingClientRect().width]];
  })));
  expect(chiffres.length).toBe(12);
  const largeurs = chiffres.map(([, l]) => l);
  expect(Math.max(...largeurs) - Math.min(...largeurs), chiffres.map(([c, l]) => `${c} ${l.toFixed(2)} px`).join(', ')).toBeLessThan(0.1);
});

// Le texte à copier se prend d’un geste (un toucher le sélectionne en entier), y compris sur iPhone, où Safari ne lit
// que -webkit-user-select.
test('le texte à copier : la phrase, la ligne et le paragraphe de marque.json, chacun sélectionné d’un geste', async ({ page }) => {
  await page.goto(PAGE);
  const copie = await page.$$eval('.presse__copie > div', (lignes) => lignes.map((div) => [div.querySelector('dt').textContent.trim(), div.querySelector('dd').textContent.replace(/[\s ]+/g, ' ').trim(), getComputedStyle(div.querySelector('dd')).userSelect]));
  expect(copie).toEqual([
    ['La phrase', MARQUE.slogan, 'all'],
    ['En une ligne', normaliser(MARQUE.uneLigne), 'all'],
    ['En un paragraphe', normaliser(MARQUE.description), 'all'],
  ]);
  const feuille = readFileSync(path.join(racine, 'presse.css'), 'utf8');
  for (const regle of feuille.split('}').filter((r) => /user-select: all/.test(r))) expect(regle).toContain('-webkit-user-select: all;');
});

// Partenariats : une phrase et son bouton, en contour. Puis à qui écrire : deux boutons en contour, chacun avec son
// objet, et la phrase de secours qui nomme ces deux objets quand la messagerie ne s’ouvre pas.
test('partenariats et contact : une phrase et son bouton, deux objets déjà écrits et la phrase de secours', async ({ page }) => {
  await page.goto(PAGE);
  const partenariats = page.locator('section[aria-labelledby="partenariats"]');
  expect(normaliser(await partenariats.textContent())).toBe('Partenariats Investisseur, club ou ville : écris-nous. Écrire pour un partenariat');
  await expect(partenariats.locator('a')).toHaveAttribute('href', `mailto:${MARQUE.contact}?subject=Partenariat%20%E2%80%93%20Baromatch`);
  await expect(partenariats.locator('a')).toHaveClass('presse__bouton');
  await expect(page.locator('main')).not.toContainText('Baromatch aujourd’hui');
  const contact = page.locator('section[aria-labelledby="contact"]');
  const boutons = await contact.locator('.presse__ecrire li').evaluateAll((li) => li.map((l) => [l.querySelector('p').textContent.trim(), l.querySelector('a').className, l.querySelector('a').getAttribute('href')]));
  expect(boutons).toEqual([
    ['Pour un article, une interview, des images', 'presse__bouton', `mailto:${MARQUE.contact}?subject=Presse%20%E2%80%93%20Baromatch`],
    ['Pour un investisseur, un club ou une ville', 'presse__bouton', `mailto:${MARQUE.contact}?subject=Partenariat%20%E2%80%93%20Baromatch`],
  ]);
  expect(normaliser(await contact.locator('.presse__secours').textContent())).toBe(`Ta messagerie ne s’ouvre pas ? Écris à ${MARQUE.contact} avec l’objet « Presse – Baromatch » ou « Partenariat – Baromatch ».`);
  // Une seule famille d’objets sur la page : « Presse – Baromatch » et « Partenariat – Baromatch ».
  const objets = await page.$$eval('main a[href^="mailto:"]', (a) => [...new Set(a.map((l) => new URL(l.href).searchParams.get('subject')).filter(Boolean))]);
  expect(objets.sort()).toEqual(['Partenariat – Baromatch', 'Presse – Baromatch']);
});

// « Ce que montre le film, en texte » mène au texte du film, sur la page Presse même (il était sur l’accueil, qui n’a plus le
// film) : le résumé est replié, il s’ouvre au toucher, et chaque scène du film y est dite en mots.
test.describe('le film en texte, sur la page Presse', () => {
  test('le lien mène au texte du film, replié ; il s’ouvre au toucher et se lit', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#film ~ .presse__liens-film a[href="#film-texte"]').click();
    await expect(page).toHaveURL(/\/presse\.html#film-texte$/);
    await expect(page.locator('#film-texte')).not.toHaveAttribute('open', '');
    await page.locator('#film-texte summary').click();
    await expect(page.locator('#film-texte')).toHaveAttribute('open', '');
    await expect(page.locator('#film-texte ol li')).toHaveCount(9);
    await expect(page.locator('#film-texte ol li').first()).toBeVisible();
  });
  test('l’accueil n’a plus le film ni son texte : l’ancre #film-texte n’y est plus', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#film-texte, #film')).toHaveCount(0);
    // Les seules vidéos de l’accueil sont ses deux films 3D (21 décembre 2026, B2) ; le film de la page Presse n’y est pas.
    expect(await page.locator('video').evaluateAll((l) => l.map((v) => v.closest('[data-film]')?.dataset.film ?? 'inconnue'))).toEqual(['sous-bock-9x16', 'album-1x1']);
    expect(await page.content()).not.toContain('baromatch-film');
  });
});

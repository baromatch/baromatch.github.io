// La page Presse et partenariats, « le kit posé sur la table » (21 décembre 2026) : une phrase de faits sous le titre, puis la
// fiche (les questions d’un article), les logos à télécharger, cinq écrans de l’appli d’aujourd’hui (chacun marqué « Écran de
// démonstration »), deux images à publier (marquées « Image de synthèse »), le film à regarder, les trois couleurs et la police, le
// texte à copier avec les mots de marque.json, ce que Baromatch n’est pas (ni paris sportifs, ni diffuseur, ni vente d’alcool), le
// mot du fondateur (ses mots, mot pour mot, rien d’écrit à sa place), les partenariats et à qui écrire. Chaque fichier dit son
// format et son vrai poids. Aucun emplacement vide en ligne. Ses données structurées la relient à l’Organization de l’accueil.
// Le reste (référencement, liens, accessibilité, politique de sécurité, pied de page) vient de tests/outils/pages.mjs ; ce qui se
// mesure dans le navigateur (un seul bouton ambre, contraste, texte agrandi, le kit et ses liens), de tests/presse-mesures.spec.mjs.
import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { chargerLesImages } from './outils/attente.mjs';
import { mesurerLEncre } from './outils/encre-du-carton.mjs';
import { racine } from './outils/environnement.mjs';
import { MOT_DU_FONDATEUR, motPourMot, SIGNATURE_DU_FONDATEUR } from './outils/fondateur.mjs';

const PAGE = '/presse.html';
const ORIGINE = 'https://baromatch.fr';
const MARQUE = JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8'));
const PHRASE_DROITS = 'Les logos, les captures, l’affiche et le texte à copier de cette page peuvent être repris pour parler de Baromatch : les images sans les modifier, le texte sans en changer le sens.';
// Où on en est, à copier (le jury, 22 décembre 2026 : un journaliste croyait des bars déjà là, et des places déjà gardées). Sans date : une
// phrase datée vieillit le jour où un bar arrive (tests/verite.spec.mjs).
const OU_EN_EST = 'L’appli est en test sur iPhone et Android : on ne réserve pas encore, et Baromatch cherche ses premiers bars à Paris.';
const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();

// Un fichier à télécharger, son poids tel que la page le dit : en Ko de 1 000 octets, ou en Mo.
const poidsDit = (fichier) => { const o = statSync(path.join(racine, fichier)).size; return o < 1e6 ? `${Math.round(o / 1000)} Ko` : `${String(Math.round(o / 1e5) / 10).replace('.', ',')} Mo`; };

test.use({ javaScriptEnabled: false });

test('la fiche : le slogan, la phrase et la description de marque.json, mot pour mot, et une réponse à chaque question d’un article', async ({ page }) => {
  await page.goto(PAGE);
  const texte = normaliser(await page.locator('main').textContent());
  for (const cle of ['slogan', 'uneLigne', 'description']) expect(texte, cle).toContain(normaliser(MARQUE[cle]));
  // Vrai aujourd’hui : iPhone et Android, d’abord Paris, bientôt sur les stores ; l’appli ne coûte rien au fan (la boutique, elle,
  // vend des pièces : jamais « tu ne paies rien à Baromatch »).
  if (!MARQUE.appli.ouverte) expect(texte).toContain('Elle arrive bientôt sur l’App Store et Google Play, d’abord à Paris.');
  // « bientôt sur l’App Store » tient tant que marque.json n’a pas de lien iPhone : le jour où il en a un, ce test tombe.
  if (texte.includes('bientôt sur l’App Store')) expect(MARQUE.appli.iphone, 'un lien iPhone dans marque.json : relire « bientôt sur l’App Store » (Presse, À propos), l’accueil et llms.txt').toBe('');
  const faits = await page.locator('#en-bref > div').evaluateAll((l) => l.map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent.replace(/[\s\u00a0\u202f]+/g, ' ').trim()]));
  expect(faits).toEqual([
    ['Quoi', normaliser(MARQUE.description)],
    ['Pour qui', 'Les fans de foot de 18 ans et plus, et les bars qui diffusent les matchs.'],
    ['Où', 'Paris d’abord.'],
    ['Quand', 'L’appli tourne déjà en test sur iPhone et Android. Elle arrive bientôt sur l’App Store et Google Play, d’abord à Paris.'],
    ['Combien', 'L’appli ne te coûte rien. Ce que tu prends au bar, tu le paies au bar.'],
    ['Avec qui', 'Baromatch cherche ses premiers bars à Paris. Chaque bar choisit ses matchs et combien de places il ouvre. Baromatch pour les bars'],
    // Qui publie : le nom, puis les mentions légales pour le reste.
    ['Qui', 'Skander Kamoun, fondateur. Détails dans les mentions légales. Le fondateur te répond.'],
  ]);
  expect(texte).not.toMatch(/Tu ne paies rien|Gratuit\. Ce qu’ils/);
  await expect(page.locator('#en-bref a[href="/mentions-legales.html"]')).toHaveText('mentions légales');
  await expect(page.locator('#en-bref a[href="/pour-les-bars.html"]')).toHaveText('Baromatch pour les bars');
});

// Sous le titre, ce qu’un journaliste cherche d’abord : ce que c’est, pour qui, où, où ça en est. Rien que ce que le site dit
// ailleurs : la fin est celle de la description de marque.json, l’âge et la ville ceux de la fiche. Aucune date de début : le site
// n’en donne pas.
test('la phrase sous le titre : ce que c’est, pour qui, où, où ça en est, rien que des faits déjà sur le site', async ({ page }) => {
  await page.goto(PAGE);
  const phrase = normaliser(await page.locator('.titre + .presse__fait').textContent());
  expect(phrase).toBe(`L’appli gratuite des fans de foot, 18 ans et plus : trouver un bar qui diffuse le match, et y garder sa place. Paris d’abord. ${normaliser(MARQUE.description).split('. ').slice(1).join('. ')}`);
  if (!MARQUE.appli.ouverte) expect(phrase).toMatch(/En test sur iPhone et Android, bientôt sur les stores\.$/);
  expect(phrase).not.toMatch(/depuis|20\d\d/);
});

// Une seule liste : ce que Baromatch n’est pas, et ce qu’il refuse (les écussons et les logos de compétition ou de
// chaîne, un bar qui paierait pour passer devant), rien qui ne soit déjà vrai ailleurs sur le site.
test('ce que Baromatch n’est pas : ni paris sportifs, ni diffuseur, ni vente d’alcool, ni écusson, ni bar qui paie', async ({ page }) => {
  await page.goto(PAGE);
  const points = (await page.locator('#n-est-pas + ul > li > h3').allTextContents()).map(normaliser);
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
  expect(titres).toEqual(['La fiche', 'Le logo', 'Les écrans de l’appli', 'Les images', 'Les films', 'Partenariats', 'Les couleurs et la police', 'Le texte à copier', 'Ce que Baromatch n’est pas', 'Le mot du fondateur', 'Écrire à Baromatch']);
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

test('les logos : fond clair, fond sombre et dans sa tuile, chacun en SVG et en PNG à télécharger', async ({ page }) => {
  await page.goto(PAGE);
  const fichiers = await page.$$eval('.logos .prise', (liens) => liens.map((a) => [a.getAttribute('href'), a.hasAttribute('download')]));
  expect(fichiers).toEqual(['baromatch-logo-fond-clair', 'baromatch-logo-fond-sombre', 'baromatch-icone']
    .flatMap((nom) => [[`/presse/${nom}.svg`, true], [`/presse/${nom}.png`, true]]));
  // Chaque aperçu montre le SVG qu’on télécharge.
  const apercus = await page.$$eval('.logos img', (images) => images.map((img) => img.getAttribute('src')));
  expect(apercus).toEqual(['/presse/baromatch-logo-fond-clair.svg', '/presse/baromatch-logo-fond-sombre.svg', '/presse/baromatch-icone.svg']);
});

// Chaque fichier de la page dit son format et son vrai poids, lus ici dans le fichier : un fichier refait sans sa ligne fait tomber
// ce test. Un lecteur d’écran entend, sur la même ligne, de quel fichier il s’agit.
test('chaque fichier à prendre est une ligne qui dit son format et son vrai poids', async ({ page }) => {
  await page.goto(PAGE);
  const lignes = await page.$$eval('main .prise', (liens) => liens.map((a) => [a.getAttribute('href'), a.hasAttribute('download'), a.textContent.replace(/[\s\u00a0\u202f]+/g, ' ').trim()]));
  // Trois logos en deux formats, cinq écrans, deux images, deux films et leurs affiches.
  expect(lignes).toHaveLength(17);
  expect(new Set(lignes.map(([href]) => href)).size).toBe(17);
  const FORMATS = { svg: 'SVG', png: 'PNG', jpg: 'JPEG', webp: 'WebP', mp4: 'MP4' };
  for (const [href, telecharge, texte] of lignes) {
    expect(texte, href).toContain(FORMATS[href.split('.').pop()]);
    expect(texte.endsWith(` ${poidsDit(href.slice(1))}`) || texte.endsWith(`px${poidsDit(href.slice(1))}`), `${href} : « ${texte} », le fichier pèse ${poidsDit(href.slice(1))}`).toBe(true);
    // Un film se regarde, il ne se télécharge pas ; tout le reste se télécharge.
    expect(telecharge, href).toBe(!href.endsWith('.mp4'));
    expect(texte.replace(/ .*$/, '').length, href).toBeGreaterThan(1);
  }
});

// Les écrans d’aujourd’hui, ceux de l’accueil (une vraie affiche, dans des bars inventés), chacun marqué « Écran de
// démonstration » et téléchargeable en 600 px. Les anciennes captures (un bar inventé à une vraie adresse, de vrais
// clubs à une date passée, « 1 place par compte ») ne sont plus ni sur la page, ni dans le site.
test('les écrans et le film : cinq écrans d’aujourd’hui chargés tard, chacun marqué et à télécharger, le film daté', async ({ page }) => {
  await page.goto(PAGE);
  const ecrans = await page.$$eval('#ecrans ~ .planche figure', (figures) => figures.map((figure) => {
    const img = figure.querySelector('img');
    const lien = figure.querySelector('figcaption a');
    return {
      src: img.getAttribute('src'), srcset: img.getAttribute('srcset'), paresseuse: img.getAttribute('loading') === 'lazy',
      etiquette: figure.querySelector('.exemple')?.textContent ?? '', nom: figure.querySelector('figcaption b')?.textContent ?? '',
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
    expect(ecran.telecharger[2], nom).toMatch(/^Télécharger l’écran .+ PNG, 600 px ?\d+ Ko$/);
  }
  expect(normaliser(await page.locator('#ecrans + p').textContent())).toContain('Sur ces écrans, le match est vrai ; bars, pseudos et chiffres sont inventés. Chaque fichier le dit, sous l’écran.');
  const source = readFileSync(path.join(racine, 'presse.html'), 'utf8');
  expect(source).not.toMatch(/capture-|Oberkampf|1 place par compte/);
  expect(readdirSync(path.join(racine, 'presse')).filter((nom) => nom.startsWith('capture-'))).toEqual([]);
  // Le film est daté sous ses liens (21 décembre 2026) : sa dernière image dit « Bientôt sur Android, à Paris », la page
  // dit l’appli en test sur iPhone et Android ; la date dit pourquoi (le film n’est pas refait). La phrase reste vraie le
  // jour des stores : elle ne recopie pas l’image de fin (citée une fois, dans « Ce que montre le film ») et ne dit ni
  // « bientôt » ni « en test » (tests/jour-des-stores.spec.mjs).
  await expect(page.locator('.film__texte + .presse__film-date')).toHaveText('Le film date du 28 octobre 2026 : sa dernière image dit où en était l’appli ce jour-là.');
  expect(normaliser(await page.locator('#film-texte li').last().textContent())).toContain('« Bientôt sur Android, à Paris »');
  // La phrase des films, entière, et rien d’un attribut perdu dans le texte.
  await expect(page.locator('#film + p')).toHaveText('Le film de présentation de Baromatch, 15 secondes, et le sous-bock du soir, 7 secondes : sans le son, en portrait. Leurs bars, leurs clubs, leurs pseudos et leurs chiffres sont inventés.');
  expect(await page.locator('.presse__film > *').evaluateAll((e) => e.map((x) => x.textContent).join(' '))).not.toMatch(/">|<\/a>|alt=/);
});

// Les deux films (21 décembre 2026 : « Le sous-bock du soir » rejoint le film de présentation, il était sur l’accueil). Une carte
// chacun, avec son affiche, son nom et sa durée ; dessous, ce qu’il montre, et ses deux lignes.
const FILMS = [
  { fichier: 'baromatch-film.mp4', affiche: 'baromatch-film.webp', secondes: 15, carte: 'Le film 15 secondes', etiquette: 'Écrans de démonstration', voir: 'Voir le film', telecharger: 'Télécharger l’affiche du film,', nom: 'Le film de Baromatch, 15 secondes, sans le son' },
  { fichier: 'img/film-3d/sous-bock-9x16.mp4', affiche: 'img/film-3d/sous-bock-9x16-affiche.webp', secondes: 7, carte: 'Le sous-bock du soir 7 secondes, sans son', etiquette: 'Exemple · match inventé', voir: 'Voir le film « Le sous-bock du soir »,', telecharger: 'Télécharger l’affiche du sous-bock du soir,', nom: 'Le sous-bock du soir, 7 secondes, sans le son' },
];
// La durée écrite dans le fichier (la boîte mvhd du MP4), et s’il porte une piste de son.
const lireLeFilm = (fichier) => {
  const o = readFileSync(path.join(racine, fichier));
  const i = o.indexOf('mvhd');
  return { secondes: o[i + 4] ? Number(o.readBigUInt64BE(i + 28)) / o.readUInt32BE(i + 24) : o.readUInt32BE(i + 20) / o.readUInt32BE(i + 16), son: o.includes('soun') };
};
test('deux films, chacun sur sa carte : son nom, sa vraie durée, ce qu’il montre, un lien pour le voir et un pour son affiche', async ({ page }) => {
  await page.goto(PAGE);
  const lus = await page.$$eval('.film-bloc', (blocs) => blocs.map((b) => {
    const mots = (e) => e.textContent.replace(/[\s\u00a0\u202f]+/g, ' ').trim();
    return {
      vers: b.querySelector('a.film-carte').getAttribute('href'), affiche: b.querySelector('a.film-carte img').getAttribute('src'), paresseuse: b.querySelector('a.film-carte img').loading,
      alt: b.querySelector('a.film-carte img').alt.replace(/\s+/g, ' '), carte: mots(b.querySelector('.film-carte__pied')), etiquette: mots(b.querySelector('.mention')),
      lignes: [...b.querySelectorAll('.presse__liens-film a')].map((a) => [a.getAttribute('href'), mots(a)]),
    };
  }));
  expect(lus).toHaveLength(FILMS.length);
  for (const [i, f] of FILMS.entries()) {
    expect(lireLeFilm(f.fichier), f.fichier).toEqual({ secondes: expect.closeTo(f.secondes, 0), son: false });
    expect(lus[i]).toEqual({
      vers: `/${f.fichier}`, affiche: `/${f.affiche}`, paresseuse: 'lazy', alt: expect.stringMatching(/^Voir .+ : son affiche, /), carte: f.carte, etiquette: f.etiquette,
      lignes: [[`/${f.fichier}`, `${f.voir} MP4, ${poidsDit(f.fichier)}`], [`/${f.affiche}`, `${f.telecharger} WebP, ${poidsDit(f.affiche)}`]],
    });
  }
  // « Le sous-bock du soir » n’a pas de texte replié : sa phrase dit tout ce qu’il montre.
  await expect(page.locator('.film-bloc').last().locator('.presse__film-date')).toHaveText('Un sous-bock tombe sur la table d’un bar, sous des lumières chaudes : Alvène – Orvèle, ce soir, 21:00.');
  await expect(page.locator('video')).toHaveCount(0);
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
    expect([ETIQUETTE, PRECISION]).toEqual(['Écran de démonstration', 'Vrai match, bars et chiffres inventés. Aucun lien avec les clubs.']);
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

// Deux images à publier, en grand (1 500 × 1 000 px : 13 cm imprimés à 300 points par pouce), chacune marquée « Image de synthèse »
// sur la page, qui demande de garder la mention. Ni verre ni bouteille : rien n’y pousse à boire.
test('les images à publier : le petit bar et le sous-bock, 1 500 px, marqués « Image de synthèse », et la mention à garder', async ({ page }) => {
  await page.goto(PAGE);
  const images = await page.$$eval('#images ~ .tirages figure', (figures) => figures.map((f) => ({
    apercu: [f.querySelector('source').getAttribute('srcset'), f.querySelector('img').getAttribute('src')], paresseuse: f.querySelector('img').getAttribute('loading'), alt: f.querySelector('img').alt,
    mention: f.querySelector('.mention').textContent, nom: f.querySelector('b').textContent, lien: [f.querySelector('a').getAttribute('href'), f.querySelector('a').hasAttribute('download')], dit: f.querySelector('small').textContent,
  })));
  expect(images.map((i) => [i.nom, ...i.lien, i.mention, i.paresseuse])).toEqual([
    ['Le petit bar', '/presse/baromatch-petit-bar.jpg', true, 'Image de synthèse', 'lazy'],
    ['Le sous-bock', '/presse/baromatch-sous-bock.jpg', true, 'Image de synthèse', 'lazy'],
  ]);
  // L’aperçu en deux tailles : 900 px, et 1 500 pour un écran fin.
  expect(images.map((i) => i.apercu[0])).toEqual(['bar', 'bock'].map((n) => `/img/carton/presse-${n}.avif 900w, /img/carton/presse-${n}-1500.avif 1500w`));
  for (const image of images) {
    expect(image.alt.length, image.nom).toBeGreaterThan(40);
    expect(image.alt, image.nom).not.toMatch(/verre|bière|bouteille|mousse|pression/i);
    // Un JPEG de 1 500 px de large, comme la page le dit : sa taille, lue dans son segment SOF.
    const o = readFileSync(path.join(racine, image.lien[0].slice(1)));
    let i = 2;
    while (o[i] === 0xff && !(o[i + 1] >= 0xc0 && o[i + 1] <= 0xc2)) i += 2 + o.readUInt16BE(i + 2);
    expect([o.readUInt16BE(0), o.readUInt16BE(i + 7), o.readUInt16BE(i + 5)], image.nom).toEqual([0xffd8, 1500, 1000]);
    expect(normaliser(image.dit), image.nom).toMatch(/^JPEG, 1500 px/);
    // Rien d’un appareil, d’un logiciel ou d’un lieu dans le fichier : aucune donnée EXIF ni XMP.
    expect(o.includes('Exif') || o.includes('http://ns.adobe.com/xap'), image.nom).toBe(false);
  }
  expect(normaliser(await page.locator('#images + p').textContent())).toBe('Deux images de Baromatch, en grand, à télécharger. Ce sont des images de synthèse : garde la mention à côté, et garde-les telles quelles.');
});

// Écrire : les liens vont à l’adresse de marque.json ; la phrase de secours la donne en toutes lettres. Sous les écrans, un autre
// format ou une plus grande taille se demande à la même adresse.
// Chaque écran se charge à la taille de son cadre. Au téléphone, son écran fait au plus 133 px de large, à toute taille de texte :
// à 2 points par pixel, le fichier de 300 px ; à 3, celui de 400. À l’ordinateur, 190 px : le fichier de 300, et celui de 400 à 2
// points par pixel. (Avant le 21 décembre 2026 : 206 px au téléphone, le fichier de 400 ou de 600, et une miniature de 56 px.)
test('chaque écran à la taille de son cadre : 300 px au téléphone, 400 à 3 points par pixel, 300 ou 400 à l’ordinateur', async ({ browser }) => {
  const NOMS = ['ce-soir', 'carte-recherche', 'bar', 'ta-soiree', 'tu-y-es'];
  for (const [vue, attendu] of [
    [{ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true }, 300],
    [{ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 300],
    [{ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 400],
    [{ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, 300],
    [{ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, 400],
  ]) {
    const contexte = await browser.newContext(vue);
    const page = await contexte.newPage();
    const demandes = [];
    page.on('request', (requete) => { if (requete.url().includes('/img/appli/')) demandes.push(new URL(requete.url()).pathname); });
    await page.goto(PAGE);
    const ecrans = page.locator('#ecrans ~ .planche img');
    await expect(ecrans).toHaveCount(5);
    for (let i = 0; i < 5; i += 1) {
      await ecrans.nth(i).scrollIntoViewIfNeeded();
      await expect.poll(() => ecrans.nth(i).evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    }
    const choisis = await ecrans.evaluateAll((images) => images.map((img) => new URL(img.currentSrc).pathname));
    expect(choisis, `${vue.viewport.width} px, ${vue.deviceScaleFactor}×`).toEqual(NOMS.map((nom) => `/img/appli/${nom}-${attendu}.webp`));
    // Chaque fichier une fois, et aucun autre.
    expect(demandes.toSorted()).toEqual(NOMS.map((nom) => `/img/appli/${nom}-${attendu}.webp`).toSorted());
    await contexte.close();
  }
});

test('le contact presse : l’adresse de marque.json, et un autre format des écrans sur demande', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator('#contact + ul.presse__ecrire')).toHaveCount(1);
  for (const lien of await page.locator('#contact ~ .presse__ecrire a').all()) expect(await lien.getAttribute('href')).toMatch(new RegExp(`^mailto:${MARQUE.contact}\\?subject=`));
  await expect(page.locator('#contact ~ .presse__secours .presse__adresse')).toHaveText(MARQUE.contact);
  const autre = page.locator('#ecrans ~ .planche .presse__autre-format');
  expect(normaliser(await autre.textContent())).toBe('Besoin d’un autre format ou d’une plus grande taille ? Écris-nous.');
  await expect(autre.locator('a')).toHaveAttribute('href', `mailto:${MARQUE.contact}?subject=Presse%20%E2%80%93%20Baromatch`);
});

// Le logo, seul et dans sa tuile, avec les tailles des fichiers qu’on télécharge, lues dans leurs PNG.
test('les tailles dites du logo et de sa tuile sont celles de leurs fichiers', async ({ page }) => {
  const tailleDuPng = (nom) => { const o = readFileSync(path.join(racine, 'presse', nom)); return [o.readUInt32BE(16), o.readUInt32BE(20), o[25]]; };
  expect(tailleDuPng('baromatch-logo-fond-clair.png').slice(0, 1)).toEqual([2400]);
  expect(tailleDuPng('baromatch-logo-fond-sombre.png').slice(0, 1)).toEqual([2400]);
  // Le logo a de la transparence (type 6) ; sa tuile est sur la nuit, carrée, sans transparence.
  expect(tailleDuPng('baromatch-logo-fond-clair.png')[2]).toBe(6);
  expect(tailleDuPng('baromatch-icone.png')).toEqual([1024, 1024, 2]);
  await page.goto(PAGE);
  expect(normaliser(await page.locator('#logos + p').textContent())).toBe('Le logo en SVG (net à toutes les tailles) et en PNG (2400 px de large, fond transparent). Le même dans sa tuile, en SVG et en PNG (1024 px, sur la nuit). Garde-les tels quels : mêmes couleurs, mêmes proportions, sans effet ajouté, jamais le « m » tout seul ni le dessin hors de sa tuile.');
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
  // Datée comme la page, en tête de la fiche, et comme le plan du site.
  const affichee = normaliser(await page.locator('.document__date').textContent());
  expect(affichee).toBe('Mise à jour le 23 décembre 2026');
  expect(await page.locator('.document__date').evaluate((p) => p.previousElementSibling?.id), 'sous le titre de la fiche').toBe('fiche-titre');
  expect(fiche.dateModified).toBe('2026-12-23');
  expect(readFileSync(path.join(racine, 'sitemap.xml'), 'utf8')).toContain('<url><loc>https://baromatch.fr/presse.html</loc><lastmod>2026-12-23</lastmod></url>');
});

test('le film en texte, les droits des visuels, et une adresse qui passe à la ligne à 200 %', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator('.presse__film #film-texte > summary')).toHaveText('Ce que montre le film, en texte');
  // Les films restent à regarder, et la page le dit : un lien pour les voir, aucun pour les télécharger ; leurs affiches,
  // elles, se téléchargent, et la description de la page nomme celle du film de présentation.
  await expect(page.locator('#film ~ p.presse__film-droits')).toHaveText('Les films se regardent, ils ne se reprennent pas. Seules leurs affiches peuvent être utilisées.');
  const description = 'Le kit de Baromatch, l’appli gratuite pour trouver un bar qui diffuse ton match à Paris : logos, écrans, affiche du film, texte à copier et contact.';
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', description);
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description);
  expect(JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph'].find((n) => n['@type'] === 'AboutPage').description).toBe(description);
  // L’affiche du film, en 540 et 720 px : jamais agrandie sur un téléphone à ×3 (tests/presse-mesures.spec.mjs).
  await expect(page.locator('a.film-carte img').first()).toHaveAttribute('srcset', '/baromatch-film.webp 540w, /baromatch-film-720.webp 720w');
  // Le film reste à regarder : un lien pour le voir, aucun pour le télécharger ; l’affiche, elle, se télécharge.
  expect(normaliser(await page.locator('.presse__liens-film a[href="/baromatch-film.mp4"]').textContent())).toBe(`Voir le film MP4, ${poidsDit('baromatch-film.mp4')}`);
  expect(await page.locator('a[download][href$=".mp4"]').count()).toBe(0);
  await expect(page.locator('.presse__liens-film a[download][href="/baromatch-film.webp"]')).toHaveCount(1);
  await expect(page.locator('main')).toContainText(PHRASE_DROITS);
  const adresses = await page.$$eval('a[href="mailto:contact@baromatch.fr"]', (liens) => liens.map((a) => a.innerHTML));
  expect(adresses.length).toBeGreaterThan(0);
  for (const html of adresses) expect(html).toBe('contact@<wbr>baromatch.fr');
});

test('les droits du kit presse : la phrase du propriétaire, texte à copier compris, citée mot pour mot dans les mentions légales, avec le texte de « Pour ton site », et plus de « libres d’utilisation »', async ({ page }) => {
  const lire = (fichier) => readFileSync(path.join(racine, fichier), 'utf8');
  const texteDe = (html) => normaliser(html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' '));
  const phrase = texteDe(lire('presse.html').match(/<p>(Les logos, les captures[^<]*)<\/p>/)[1]);
  expect(phrase).toBe(normaliser(PHRASE_DROITS));
  const mentions = texteDe(lire('mentions-legales.html').match(/<h2>Propriété intellectuelle<\/h2>\s*<p>([\s\S]*?)<\/p>/)[1]);
  // « Pour ton site » dit « Le texte est à toi » (generateur/contenu/week-end.json) : les mentions disent la même chose, et ne connaissent que ces deux cas.
  expect(mentions).toContain(`Toute reproduction sans autorisation écrite est interdite, sauf dans deux cas. La page Presse : « ${phrase} » Le texte des matchs, sur la page « Pour ton site », peut être copié sans nous demander.`);
  // Rendu : la page Presse et les mentions disent la même phrase, et la citation mène à la page Presse.
  await page.goto(PAGE);
  expect(normaliser(await page.locator('main').textContent())).toContain(phrase);
  await page.goto('/mentions-legales.html');
  expect(normaliser(await page.locator('main').textContent())).toContain(`« ${phrase} »`);
  await expect(page.locator('main a[href="/presse.html"]')).toHaveText('page Presse');
  // Les mentions sont datées de leur dernier changement, sur la page et dans le plan du site.
  await expect(page.locator('.document__date')).toHaveText('Mises à jour le 30 décembre 2026');
  expect(lire('sitemap.xml')).toContain('<url><loc>https://baromatch.fr/mentions-legales.html</loc><lastmod>2026-12-30</lastmod></url>');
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

// L’ouverture dit à qui écrire : un seul bouton ambre, pour la presse (le visiteur de cette page), puis le partenariat ; l’adresse en
// toutes lettres en tête de la feuille ; une ligne pour le patron de bar qui arrive ici. Le kit est la table des matières : son nom
// n’est que pour les lecteurs d’écran, chaque objet dit le sien.
test('l’ouverture : le kit et ses six liens, écrire pour la presse ou pour un partenariat, l’adresse, ce que Baromatch n’est pas, une ligne pour un bar', async ({ page }) => {
  await page.goto(PAGE);
  const liens = await page.locator('.scene__mots a').evaluateAll((a) => a.map((l) => [l.textContent.trim(), l.getAttribute('href')]));
  expect(liens).toEqual([
    ['Écrire pour la presse', `mailto:${MARQUE.contact}?subject=Presse%20%E2%80%93%20Baromatch`],
    ['Écrire pour un partenariat', `mailto:${MARQUE.contact}?subject=Partenariat%20%E2%80%93%20Baromatch`],
  ]);
  const table = page.getByRole('navigation', { name: 'Table des matières' });
  const entrees = await table.locator('a').evaluateAll((a) => a.map((l) => [l.textContent.trim(), l.getAttribute('href')]));
  expect(entrees).toEqual([['La fiche', '#fiche'], ['Le logo', '#logos'], ['Les écrans', '#ecrans'], ['Le film', '#film'], ['Les couleurs', '#couleurs'], ['Le texte', '#texte']]);
  // Dans l’ordre de la page, et chaque lien mène à un titre qui existe.
  const ordre = await page.locator('main [id]').evaluateAll((e) => e.map((x) => `#${x.id}`));
  const rangs = entrees.map(([, ancre]) => ordre.indexOf(ancre));
  expect(rangs.every((x) => x >= 0)).toBe(true);
  expect(rangs).toEqual([...rangs].sort((x, y) => x - y));
  await expect(page.locator('main')).not.toContainText('Table des matières');
  // La photo dit ce qu’on y voit, et que ses clubs et ses matchs sont inventés, sauf celui de l’écran, une vraie affiche.
  expect(normaliser(await page.locator('.kit__photo').getAttribute('alt'))).toMatch(/^Le kit de presse posé sur une table.*Les clubs et les matchs y sont inventés, sauf PSG – Galatasaray, sur l’écran\.$/);
  // L’adresse, en toutes lettres, en tête de chaque feuille.
  expect(await page.locator('.feuille__tete').evaluateAll((l) => l.map((t) => [t.textContent.trim(), t.querySelector('a').getAttribute('href')]))).toEqual(Array(2).fill([`Presse et partenariats ${MARQUE.contact}`, `mailto:${MARQUE.contact}`]));
  const suite = await page.locator('.presse__suite a').evaluateAll((a) => a.map((l) => [l.textContent.replace(/[\s\u00a0]+/g, ' ').trim(), l.getAttribute('href')]));
  expect(suite).toEqual([
    ['Ce qu’il n’est pas Ni paris sportifs, ni alcool à gagner, ni écusson ni logo de compétition ; aucun bar ne paie pour passer devant.', '#n-est-pas'],
    ['Tu tiens un bar ? Proposer mon bar', '/pour-les-bars.html#proposer'],
  ]);
  // Les droits, avant le premier fichier.
  expect(normaliser(await page.locator('.droits').textContent())).toBe(PHRASE_DROITS);
  expect(ordre.indexOf('#logos')).toBeGreaterThan(-1);
  expect(await page.evaluate(() => !!(document.querySelector('.droits').compareDocumentPosition(document.querySelector('.prise')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  // Aucun fichier unique promis qui n’existe pas, aucune place de partenaire, aucun bandeau.
  expect(readFileSync(path.join(racine, 'presse.html'), 'utf8')).not.toMatch(/Tout le kit|class="bandeau|feuille\.js/);
  await expect(page.locator('main')).not.toContainText(/place (libre|partenaire)|partenaire des soirées|présenté par/i);
});

// Les trois couleurs (celles des cartons de la photo), dites comme on les copie : le code, ses valeurs RVB (calculées du code ici),
// le carton peint de la même couleur, et leur rôle. Une seule police, nommée, avec sa licence.
test('les couleurs et la police : chaque code, ses valeurs RVB et son disque disent la même couleur', async ({ page }) => {
  await page.goto(PAGE);
  const teintes = await page.$$eval('.presse__teintes li', (liste) => liste.map((li) => ({
    nom: li.querySelector('.presse__teinte-nom').textContent.trim(),
    codes: [...li.querySelectorAll('code')].map((c) => c.textContent.trim()),
    disque: getComputedStyle(li.querySelector('.presse__disque')).backgroundColor,
    role: li.querySelector('.presse__role').textContent.trim(),
  })));
  expect(teintes.map(({ nom, role }) => [nom, role])).toEqual([['Ambre', 'La couleur de l’action.'], ['Nuit', 'Le fond de l’appli.'], ['Crème', 'Le liseré du sous-bock.']]);
  for (const { nom, codes: [hex, rvb], disque } of teintes) {
    const valeurs = hex.match(/^#([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})$/).slice(1).map((x) => parseInt(x, 16));
    expect(rvb, nom).toBe(valeurs.join(' '));
    expect(disque, nom).toBe(`rgb(${valeurs.join(', ')})`);
  }
  expect(teintes.map((t) => t.codes[0])).toEqual(['#FFB13D', '#0A0B10', '#F3EBD9']);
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
test('le texte à copier : la phrase, la ligne et le paragraphe de marque.json, puis où on en est, chacun sélectionné d’un geste', async ({ page }) => {
  expect(MARQUE.appli.ouverte, 'l’appli est ouverte : relire « Où on en est »').toBe(false);
  await page.goto(PAGE);
  const copie = await page.$$eval('.presse__copie > div', (lignes) => lignes.map((div) => {
    const texte = document.getElementById(div.querySelector('button').dataset.copie);
    return [div.querySelector('dt').textContent.trim(), texte.textContent.replace(/[\s\u00a0]+/g, ' ').trim(), getComputedStyle(texte).userSelect, div.contains(texte), div.querySelector('button').checkVisibility()];
  }));
  // Sans script, aucun bouton qui ne ferait rien.
  expect(copie).toEqual([
    ['La phrase', MARQUE.slogan, 'all', true, false],
    ['En une ligne', normaliser(MARQUE.uneLigne), 'all', true, false],
    ['En un paragraphe', normaliser(MARQUE.description), 'all', true, false],
    ['Où on en est', OU_EN_EST, 'all', true, false],
  ]);
  const feuille = readFileSync(path.join(racine, 'presse.css'), 'utf8');
  for (const regle of feuille.split('}').filter((r) => /user-select: all/.test(r))) expect(regle).toContain('-webkit-user-select: all;');
});

// La phrase est imprimée sur le sous-bock de la photo, dans la coupe du pied de page et à ses mesures.
test.describe('le sous-bock de la phrase', () => {
  test.use({ deviceScaleFactor: 3 });
  for (const largeur of [320, 390, 1280]) {
    test(`à ${largeur} px, texte à 100 et 200 % : la coupe de marque.json, aucune lettre n’en touche une autre ni le liseré`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 844 });
      await page.goto(PAGE);
      expect((await page.locator('.presse__phrase > span, .presse__phrase textPath').allTextContents()).map((mots) => mots.trim())).toEqual(MARQUE.sousBock);
      for (const pourcent of [100, 200]) {
        await page.evaluate(async (p) => { document.documentElement.style.fontSize = `${p}%`; await document.fonts.ready; }, pourcent);
        const { rayons, ecarts } = await mesurerLEncre(page, {
          carton: '.presse__bock .encre',
          lignes: { nom: '.presse__bock .sb__bord', un: '.presse__phrase > span >> nth=0', deux: '.presse__phrase > span >> nth=1', trois: '.presse__phrase > span >> nth=2', bord: '.presse__phrase svg' },
        });
        for (const [ligne, rayon] of Object.entries(rayons)) expect(rayon, `${pourcent} % : « ${ligne} » en deçà du liseré`).toBeLessThan(90.5);
        for (const [paire, ecart] of Object.entries(ecarts)) expect(ecart, `${pourcent} % : l’air entre ${paire}`).toBeGreaterThan(2.5);
      }
    });
  }
});

// Avec le script (presse.js) : « Copier » prend le texte exact de marque.json, le dit au bouton et aux lecteurs d’écran, puis revient.
// Un navigateur qui refuse le dit aussi, et le texte se prend à la main ; un navigateur qui ne sait pas copier n’a pas de bouton.
test.describe('« Copier »', () => {
  test.use({ javaScriptEnabled: true });
  test('chaque bouton prend son texte, mot pour mot, et dit « Copié »', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(PAGE);
    const dit = page.locator('[data-copie-dite]');
    for (const [nom, attendu] of [['Copier la phrase', MARQUE.slogan], ['Copier la ligne', MARQUE.uneLigne], ['Copier le paragraphe', MARQUE.description], ['Copier où on en est', OU_EN_EST]]) {
      const bouton = page.getByRole('button', { name: nom });
      await bouton.click();
      await expect(page.getByRole('button', { name: nom.replace('Copier', 'Copié') })).toBeVisible();
      await expect(dit).toHaveText('C’est copié.');
      expect(normaliser(await page.evaluate(() => navigator.clipboard.readText()))).toBe(normaliser(attendu));
      await expect(bouton, 'le bouton revient').toBeVisible({ timeout: 5000 });
      await expect(dit).toHaveText('');
    }
    await expect(dit).toHaveAttribute('role', 'status');
  });
  test('la copie refusée se dit, et le texte reste à prendre', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('non')) }, configurable: true }); });
    await page.goto(PAGE);
    await page.getByRole('button', { name: 'Copier la ligne' }).click();
    await expect(page.getByRole('button', { name: 'Copie refusée la ligne' })).toBeVisible();
    await expect(page.locator('[data-copie-dite]')).toHaveText('Ton navigateur refuse la copie : prends le texte à la main.');
  });
  test('sans de quoi copier, aucun bouton', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); });
    await page.goto(PAGE);
    await expect(page.locator('.copier').first()).toBeHidden();
    await expect(page.locator('#copie-paragraphe')).toBeVisible();
  });
});

// Partenariats : une phrase et son bouton, de nuit. Puis à qui écrire : deux lignes à toucher, chacune avec son
// objet, et la phrase de secours qui nomme ces deux objets quand la messagerie ne s’ouvre pas.
test('partenariats et contact : une phrase et son bouton, deux objets déjà écrits et la phrase de secours', async ({ page }) => {
  await page.goto(PAGE);
  const partenariats = page.locator('section[aria-labelledby="partenariats"]');
  expect(normaliser(await partenariats.textContent())).toBe('Partenariats Investisseur, club ou ville : écris-nous. Écrire pour un partenariat');
  await expect(partenariats.locator('a')).toHaveAttribute('href', `mailto:${MARQUE.contact}?subject=Partenariat%20%E2%80%93%20Baromatch`);
  await expect(partenariats.locator('a')).toHaveClass('bouton-encre');
  await expect(page.locator('main')).not.toContainText('Baromatch aujourd’hui');
  const contact = page.locator('section[aria-labelledby="contact"]');
  const boutons = await contact.locator('.presse__ecrire li').evaluateAll((li) => li.map((l) => [l.querySelector('small').textContent.trim(), l.querySelector('small').nextSibling.data.trim(), l.querySelector('a').getAttribute('href')]));
  expect(boutons).toEqual([
    ['Pour un article, une interview, des images', 'Écrire pour la presse', `mailto:${MARQUE.contact}?subject=Presse%20%E2%80%93%20Baromatch`],
    ['Pour un investisseur, un club ou une ville', 'Écrire pour un partenariat', `mailto:${MARQUE.contact}?subject=Partenariat%20%E2%80%93%20Baromatch`],
  ]);
  expect(normaliser(await contact.locator('.presse__secours').textContent())).toBe(`Ta messagerie ne s’ouvre pas ? Écris à ${MARQUE.contact} avec l’objet « Presse – Baromatch » ou « Partenariat – Baromatch ».`);
  // Une seule famille d’objets sur la page : « Presse – Baromatch » et « Partenariat – Baromatch ».
  const objets = await page.$$eval('main a[href^="mailto:"]', (a) => [...new Set(a.map((l) => new URL(l.href).searchParams.get('subject')).filter(Boolean))]);
  expect(objets.sort()).toEqual(['Partenariat – Baromatch', 'Presse – Baromatch']);
});

// « Ce que montre le film, en texte », sur la page Presse même : replié, il s’ouvre au toucher, et chaque scène du film y est dite en
// mots. L’ancre #film-texte y mène toujours. Avec le script, le film se joue dans sa carte, sans quitter la page.
test.describe('le film, en texte et dans sa carte', () => {
  test('le texte du film, replié, s’ouvre au toucher et se lit ; l’ancre #film-texte y mène', async ({ page }) => {
    await page.goto(`${PAGE}#film-texte`);
    await expect(page.locator('#film-texte summary')).toBeInViewport();
    await expect(page.locator('#film-texte')).not.toHaveAttribute('open', '');
    await page.locator('#film-texte summary').click();
    await expect(page.locator('#film-texte')).toHaveAttribute('open', '');
    await expect(page.locator('#film-texte ol li')).toHaveCount(9);
    await expect(page.locator('#film-texte ol li').first()).toBeVisible();
  });
  test.describe('avec le script', () => {
    test.use({ javaScriptEnabled: true });
    test('rien ne se joue seul : la page ouverte et parcourue jusqu’en bas, aucun film n’est demandé', async ({ page }) => {
      const videos = [];
      page.on('request', (q) => { if (/\.(?:mp4|webm)(?:$|\?)/.test(q.url())) videos.push(q.url()); });
      await page.goto(PAGE);
      await chargerLesImages(page);
      await expect(page.locator('video')).toHaveCount(0);
      expect(videos).toEqual([]);
    });
    for (const [rang, f] of FILMS.entries()) for (const lien of ['.film-carte', '.prise--voir']) {
      test(`« ${f.carte} » : toucher « ${lien === '.film-carte' ? 'la carte' : 'Voir le film'} » joue le film dans sa carte, sans le son, sans quitter la page ni proposer de le télécharger`, async ({ page }) => {
        await page.goto(PAGE);
        await expect(page.locator('video')).toHaveCount(0);
        const bloc = page.locator('.film-bloc').nth(rang);
        const avant = await bloc.locator('.film-carte').boundingBox();
        await bloc.locator(lien).click();
        const film = bloc.locator('.film-carte video');
        await expect(film).toHaveCount(1);
        await expect(page.locator('video')).toHaveCount(1);
        await expect(film).toBeFocused();
        expect(await film.evaluate((v) => ({ src: new URL(v.src).pathname, controles: v.controls, muet: v.muted, enPlace: v.playsInline, sansTelechargement: v.getAttribute('controlslist'), nom: v.getAttribute('aria-label') })))
          .toEqual({ src: `/${f.fichier}`, controles: true, muet: true, enPlace: true, sansTelechargement: 'nodownload', nom: f.nom });
        await expect(page).toHaveURL(new RegExp(`${PAGE.replace('.', '\\.')}$`));
        // La carte garde sa place et sa taille : rien ne saute.
        const apres = await bloc.locator('.film-carte').boundingBox();
        expect([Math.round(apres.width), Math.round(apres.height)]).toEqual([Math.round(avant.width), Math.round(avant.height)]);
        await expect(bloc.locator('.prise--voir')).toHaveAttribute('href', `/${f.fichier}`);
      });
    }
  });
  test('l’accueil n’a plus le film ni son texte : l’ancre #film-texte n’y est plus', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#film-texte, #film')).toHaveCount(0);
    // Les seules vidéos de l’accueil sont ses films 3D ; le film de la page Presse n’y est pas.
    expect(await page.locator('video').evaluateAll((l) => l.map((v) => v.closest('[data-film]')?.dataset.film ?? 'inconnue'))).not.toContain('inconnue');
    expect(await page.content()).not.toContain('baromatch-film');
  });
});

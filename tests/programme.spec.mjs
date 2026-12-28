// Les pièces communes des pages mises en scène (generateur/scene.mjs, gabarits.mjs, carton.css, programme.css) : une page qui se met en
// scène charge ses deux feuilles à la place de regarder.css, porte le lien « English » en tête de sa feuille, et pose ses bars, ses
// renvois et ses volets toujours de la même façon. Les pages sans scène ne changent pas.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { avecLesLangues } from '../generateur/anglais.mjs';
import { lireLeCadre } from '../generateur/cadre.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { preparer } from '../generateur/donnees.mjs';
import { afficheDuMatch } from '../generateur/deux-encres.mjs';
import { carteDuBar, fil, page, REPERE_DU_PARTAGE } from '../generateur/gabarits.mjs';
import { compte, encreDuMatch, feuille, jourEnBloc, lieux, pageDeLaFeuille, rangDuMatch, scene, sommaire, sousBockPhoto, surLesDeuxPages, titreEnLignes, VOYAGE } from '../generateur/scene.mjs';
import { racine } from './outils/environnement.mjs';
import { contenuDuScenario, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';

const contenu = contenuDuScenario();
const donnees = preparer(JSON.parse(readFileSync(SCENARIO, 'utf8')), { maintenant: MAINTENANT_DU_SCENARIO, ...contenu });
const { textes } = chargerLeContenu(racine);
const match = donnees.matchs.find((m) => m.slug === 'psg-ol-2026-10-25');
const lire = (f) => readFileSync(path.join(racine, f), 'utf8');
const sansCommentaires = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const FIL = fil([{ nom: 'Matchs', chemin: '/matchs/' }, { nom: 'Ligue 1', chemin: '/matchs/competition/ligue-1/' }, { nom: 'PSG – OL', chemin: match ? '/matchs/psg-ol-2026-10-25/' : '/' }]);
const exemple = (options) => page({
  cadre: lireLeCadre(), marque: contenu.marque, avecPresse: true, titre: 'Une page mise en scène', description: 'x'.repeat(80), chemin: '/matchs/', indexable: false, jsonld: [],
  corps: `${scene({ classe: 'essai', dedans: titreEnLignes(['Les matchs', 'de la semaine']) })}\n${feuille({ pages: ['<p>Une page.</p>'], fil: FIL })}`,
  ...options,
});

test('une page mise en scène charge carton.css et programme.css, jamais regarder.css ; une page sans scène garde regarder.css', () => {
  const feuilles = (html) => [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
  const enScene = exemple({ piece: 'essai', feuilles: ['/essai.css'] });
  expect(feuilles(enScene)).toEqual(['/styles.css', '/carton.css', '/programme.css', '/essai.css']);
  expect(enScene).toContain('<body class="carton p-essai">');
  expect(enScene).toContain('<main id="contenu" class="regarder">');
  expect(enScene).toContain('<meta name="theme-color" content="#0A0B10">');
  expect(feuilles(exemple({}))).toEqual(['/styles.css', '/regarder.css']);
});

test('la bande en tête de la feuille : le fil à gauche, « English » à droite ; sans fil, une rubrique ; une page sans scène garde « English » en haut de son contenu', () => {
  const lien = '<p class="regarder-langue"><a href="/en/" hreflang="en" lang="en">English</a></p>\n';
  const lier = (html) => avecLesLangues(html, { autre: { chemin: '/en/', langue: 'en', texte: 'English' } });
  expect(lier(exemple({ piece: 'essai' }))).toContain(`<div class="feuille__tete">\n${FIL}\n${lien}</div>`);
  expect(lier(exemple({ piece: 'essai', corps: feuille({ tete: 'Ligue 1', pages: ['<p>x</p>'] }) }))).toContain(`<div class="feuille__tete">\n<p>Ligue 1</p>\n${lien}</div>`);
  expect(lier(exemple({}))).toContain(`<main id="contenu" class="regarder page">\n${lien}`);
});

test('la feuille : une page, deux pages, puis ce qui tient sur les deux ; ou une suite à soi, dans l’ordre du téléphone', () => {
  expect(feuille({ fil: FIL, pages: ['<p>a</p>'] })).toBe(`<div class="feuille">\n<div class="feuille__tete">\n${FIL}\n</div>\n<p>a</p>\n</div>`);
  const deux = feuille({ fil: FIL, pages: ['<p>a</p>', '', '<p>b</p>'], large: '<p>c</p>' });
  expect(deux).toContain('<div class="feuille feuille--double">');
  expect(deux).toContain('<div class="feuille__page">\n<p>a</p>\n</div>\n<div class="feuille__page">\n<p>b</p>\n</div>\n<div class="feuille__large">\n<p>c</p>\n</div>');
  expect(feuille({ fil: FIL, corps: [pageDeLaFeuille('<p>a</p>'), surLesDeuxPages('<p>c</p>')].join('\n') })).toMatch(/^<div class="feuille feuille--double">[\s\S]*<div class="feuille__page">\n<p>a<\/p>\n<\/div>\n<div class="feuille__large">/);
});

test('le titre commence sous l’en-tête du site, et le fil tient dans la bande, à toutes les largeurs, texte à 130 et 200 % compris', async ({ page: onglet }) => {
  test.setTimeout(90_000);
  await onglet.route('**/essai-de-scene/', (route) => route.fulfill({ contentType: 'text/html', body: exemple({ piece: 'essai' }) }));
  await onglet.goto('/essai-de-scene/');
  for (const taille of [100, 130, 200]) {
    await onglet.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; }, taille);
    for (const width of [320, 359, 360, 390, 600, 719, 720, 900, 959, 960, 1024, 1440]) {
      await onglet.setViewportSize({ width, height: 800 });
      const m = await onglet.evaluate(() => {
        const cadre = (s) => document.querySelector(s).getBoundingClientRect();
        const fil = document.querySelector('.feuille__tete ol');
        return { tete: cadre('.entete').bottom, titre: cadre('h1').top, bande: cadre('.feuille__tete').top, fil: cadre('.feuille__tete ol').top, separateur: getComputedStyle(fil.querySelector('li:nth-child(2)'), '::before').content };
      });
      expect(m.titre, `${width} px, texte à ${taille} %`).toBeGreaterThanOrEqual(m.tete);
      // Pas de trou : jamais plus de 60 px entre l’en-tête et le titre (texte agrandi, où l’en-tête change de rang selon la largeur, 100).
      expect(m.titre - m.tete, `${width} px, texte à ${taille} %`).toBeLessThanOrEqual(taille === 100 ? 60 : 100);
      expect(m.fil - m.bande, `le fil dans sa bande, ${width} px, texte à ${taille} %`).toBeLessThan(12);
      expect(m.separateur).toContain('/');
    }
  }
});

test('le fil tient sur une ligne : un long nom se finit par « … », ou s’en va quand il n’a plus sa place, jamais l’un sur l’autre ; texte à 200 %, tout se lit, sur plusieurs lignes', async ({ page: onglet }) => {
  const LONG = fil([{ nom: 'Matchs', chemin: '/matchs/' }, { nom: 'Ligue des champions', chemin: '/matchs/competition/ligue-des-champions/' }, { nom: 'Borussia Mönchengladbach – Newcastle', chemin: '/' }]);
  const anglais = '<p class="regarder-langue"><a href="/en/" hreflang="en" lang="en">English</a></p>\n';
  await onglet.route('**/essai-du-fil/', (route) => route.fulfill({ contentType: 'text/html', body: exemple({ piece: 'essai', corps: `${scene({ classe: 'essai', dedans: titreEnLignes(['Un titre']) })}\n${feuille({ pages: ['<p>Une page.</p>'], fil: LONG }).replace(`${LONG}\n`, `${LONG}\n${anglais}`)}` }) }));
  await onglet.goto('/essai-du-fil/');
  const lire = () => onglet.evaluate(() => {
    const boite = (e) => { const r = e.getBoundingClientRect(); return { gauche: r.left, droite: r.right, haut: r.top, bas: r.bottom }; };
    const ol = document.querySelector('.feuille__tete ol');
    const bande = boite(ol);
    // Ce qui se voit : les pas dont le rang est dans la bande.
    return { bande, langue: boite(document.querySelector('.regarder-langue a')), pas: [...ol.children].map((li) => ({ texte: li.textContent, ...boite(li) })).filter((p) => p.haut < bande.bas - 1), document: document.documentElement.scrollWidth };
  });
  for (const [width, voulus] of [[320, 1], [360, 2], [390, 2], [768, 3], [1440, 3]]) {
    await onglet.setViewportSize({ width, height: 800 });
    const vu = await lire();
    expect(vu.bande.bas - vu.bande.haut, `${width} px`).toBeLessThanOrEqual(48);
    expect(vu.pas.map((p) => p.texte), `${width} px`).toEqual(['Matchs', 'Ligue des champions', 'Borussia Mönchengladbach – Newcastle'].slice(0, voulus));
    for (const p of vu.pas) expect(p.droite, `${width} px, « ${p.texte} »`).toBeLessThanOrEqual(vu.langue.gauche);
  }
  // Un nom court garde sa place, sans attendre celle d’un long.
  await onglet.locator('.feuille__tete li').evaluateAll(([, competition, match]) => { competition.querySelector('a').textContent = 'Ligue 1'; match.textContent = 'PSG – OM'; });
  for (const width of [390, 768, 1440]) {
    await onglet.setViewportSize({ width, height: 800 });
    expect((await lire()).pas.map((p) => p.texte), `${width} px`).toEqual(['Matchs', 'Ligue 1', 'PSG – OM']);
  }
  for (const width of [320, 390]) {
    await onglet.setViewportSize({ width, height: 800 });
    await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const vu = await lire();
    expect(vu.pas).toHaveLength(3);
    expect(vu.document).toBeLessThanOrEqual(width);
    for (const p of vu.pas) expect(p.gauche < vu.langue.droite && vu.langue.gauche < p.droite && p.haut < vu.langue.bas && vu.langue.haut < p.bas, `${width} px, « ${p.texte} » sur « English »`).toBe(false);
  }
});

test('une page qui porte une affiche de match charge deux-encres.css et reçoit la planche de ses trames, une fois ; les autres, rien', () => {
  const avec = exemple({ piece: 'essai', corps: `${afficheDuMatch(match, { classe: 'belle--petite' })}${afficheDuMatch(match)}` });
  expect(avec).toContain('<link rel="stylesheet" href="/programme.css">\n<link rel="stylesheet" href="/deux-encres.css">');
  expect(avec.match(/<svg class="planche" width="0" height="0" aria-hidden="true" focusable="false"><defs><pattern id="points-/g)).toHaveLength(1);
  expect(exemple({ piece: 'essai' })).not.toMatch(/deux-encres\.css|id="points-/);
});

test('une page mise en scène qui se partage pose son bloc « Partager » elle-même : l’oublier est une erreur, jamais un bloc perdu', () => {
  const corps = (dedans) => feuille({ tete: 'x', pages: [`<p>${dedans}</p>`] });
  expect(() => exemple({ piece: 'essai', partage: { sorte: 'match', match }, corps: corps('') })).toThrow(/REPERE_DU_PARTAGE/);
  expect(exemple({ piece: 'essai', partage: { sorte: 'match', match }, corps: corps(REPERE_DU_PARTAGE) }).match(/<div class="partage"/g)).toHaveLength(1);
});

test('les bars d’un lieu : l’arrondissement en grand, « Paris 11e » pour un lecteur d’écran, puis chaque bar, son nom, sa rue, ce qu’il dit', () => {
  const paris = match.soirees.filter((s) => s.bar.ville.cle === 'paris');
  const html = lieux([{ arrondissement: paris[0].bar.arrondissement, elements: paris }], (s, niveau) => carteDuBar(s.bar, textes, { soiree: s, niveau, rue: true }));
  expect(html).toContain('<h4 class="regarder-quartier">Paris <b>11e</b></h4>');
  expect(html).toContain('<h5 class="regarder-carte__nom"><a href="/bar/le-zinc-des-amis-paris-11/">Le Zinc des Amis</a></h5>');
  // L’arrondissement est dit une fois : la carte n’a que la rue. Hors d’un lieu, elle le garde.
  expect(html).toContain('<p class="regarder-carte__lieu">12 Rue Oberkampf, 75011 Paris</p>');
  expect(carteDuBar(paris[0].bar, textes)).toContain('<p class="regarder-carte__lieu">Paris 11e · 12 Rue Oberkampf, 75011 Paris</p>');
  // Une ville sans arrondissement (Rennes) : ses bars, sans grand repère, un niveau de titre plus haut.
  const rennes = donnees.bars.find((b) => b.ville.cle === 'rennes');
  const seul = lieux([{ arrondissement: null, elements: [rennes] }], (b, niveau) => carteDuBar(b, textes, { niveau }));
  expect(seul).not.toContain('regarder-quartier');
  expect(seul).toContain('<h4 class="regarder-carte__nom">');
});

test('une ligne de match : sous un jour, l’heure en grand ; ailleurs, le jour en grand, puis l’heure et la compétition ; la date entière pour un lecteur d’écran', () => {
  const ailleurs = rangDuMatch(match, { avecPage: true });
  expect(ailleurs).toContain('<span class="visuellement-cache">Dimanche 25 octobre · </span><span class="jour-bloc" aria-hidden="true"><span>dimanche</span> <b>25</b> <span>octobre</span></span></time>');
  // Le premier du mois se dit « 1er » ; en anglais, le même ordre.
  expect(jourEnBloc(Date.parse('2027-01-01T20:00:00Z'))).toBe('<span class="jour-bloc" aria-hidden="true"><span>vendredi</span> <b>1<sup>er</sup></b> <span>janvier</span></span>');
  expect(jourEnBloc(Date.parse('2027-01-02T20:00:00Z'), 'en')).toBe('<span class="jour-bloc" aria-hidden="true"><span>Saturday</span> <b>2</b> <span>January</span></span>');
  expect(ailleurs, 'le chiffre reste avec son nom').toContain('<span class="rang__heure">20:45</span> · Ligue\u00a01<');
  // Sur deux lignes, le tiret reste au bout de la première.
  expect(ailleurs).toContain('>PSG\u00a0– OL</span>');
  const sousUnJour = rangDuMatch(match, { avecPage: true, sousUnJour: true, sansCompetition: true });
  expect(sousUnJour).toContain('<b>20:45</b></time>');
  expect(sousUnJour).not.toContain('dimanche');
});

test('les renvois : un lien à écrire, ou un lien déjà écrit ; une petite ligne au-dessus quand il y en a une', () => {
  expect(sommaire([['/ce-soir/', 'Les matchs de ce soir'], ['/pour-les-bars.html', 'Proposer mon bar', 'Tu tiens un bar ?'], null, '<a href="/matchs/club/psg/">Les matchs du PSG</a>']))
    .toBe('<ul class="sommaire">\n<li class="regarder-suite"><a href="/ce-soir/">Les matchs de ce soir</a></li>\n<li class="regarder-suite"><a href="/pour-les-bars.html"><small>Tu tiens un bar ?</small> Proposer mon bar</a></li>\n<li class="regarder-suite"><a href="/matchs/club/psg/">Les matchs du PSG</a></li>\n</ul>');
});

test('le sous-bock : l’heure confirmée ; reporté, une bande et aucune heure ; joué, sa date et aucun score ; sans disque connu, les deux noms et l’heure', () => {
  const mots = (svg) => [...svg.matchAll(/<text\b[^>]*>(?:<textPath[^>]*>)?([^<]+)/g)].map((m) => m[1]);
  expect(mots(encreDuMatch(match))).toEqual(['dim. 25 oct.', 'Baromatch', '20:45', 'PSG – OL']);
  expect(mots(sousBockPhoto(match, { sansHeure: true, bande: 'Reporté' }))).toEqual(['dim. 25 oct.', 'Baromatch', 'PSG – OL', 'Reporté']);
  expect(mots(encreDuMatch({ ...match, domicileScore: 3 }, { souvenir: true }))).toEqual(['Ligue 1', 'Baromatch', '25 oct. 2026', 'PSG – OL']);
  const inconnu = { ...match, domicile: { cle: 'milizac', court: 'La Saint-Pierre de Milizac', nom: 'La Saint-Pierre de Milizac' } };
  expect(mots(encreDuMatch(inconnu))).toEqual(['dim. 25 oct.', 'Baromatch', '20:45', 'La Saint-Pierre de Milizac', 'OL']);
  expect(encreDuMatch(inconnu)).not.toContain('class="insigne"');
  // Une heure pas encore confirmée : le jour à sa place, jamais une heure devinée.
  expect(mots(encreDuMatch({ ...match, heureConfirmee: false }))).toEqual(['dim. 25 oct.', 'Baromatch', '25 oct.', 'PSG – OL']);
  expect(sousBockPhoto(match, { classe: VOYAGE })).toMatch(/^<span class="galet voyage">/);
});

test('le tour d’un sous-bock est entier : aucun éclat blanc (on y voyait un défaut du dessin)', () => {
  expect(encreDuMatch(match)).not.toContain('#FFFFFF" d=');
  expect(encreDuMatch(match).replace(/<svg class="insigne"[\s\S]*?<\/svg>/g, '')).not.toMatch(/fill="#FFFFFF"/i);
});

test('les volets disent l’heure sans script, et se taisent pour un lecteur d’écran', () => {
  expect(compte(match)).toBe('<p class="decompte compte" data-decompte="2026-10-25T20:45:00+01:00"><span class="visuellement-cache"></span><span class="compte__volets" aria-hidden="true"><small><span>Coup d’envoi</span><em> dans</em></small><b>20</b><i></i><b>45</b><i></i></span></p>');
});

test('les titres du papier ont les lettres de l’accueil ; les lettres étroites sont pour l’heure, une date, un club, une ville', () => {
  const css = sansCommentaires(lire('carton.css'));
  expect(css.match(/\.chap h2 \{[^}]*\}/)[0]).not.toMatch(/font-stretch|font-variation-settings/);
});

test('les feuilles des pages mises en scène : la seule police du site, rien d’un autre site, aucun ambre sur le papier, et rien que l’opacité et le transform qui bougent', () => {
  for (const fichier of ['carton.css', 'programme.css', 'suivre.css', 'club.css', 'competition.css']) {
    // Un dessin écrit sur place (le grain du papier, en data:) porte le nom de son langage, pas une adresse : rien n’est demandé.
    const css = sansCommentaires(lire(fichier)).replaceAll("xmlns='http://www.w3.org/2000/svg'", '');
    expect(css, fichier).not.toMatch(/@import|https?:|font-family|!important/);
    for (const [, images] of css.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)) {
      const proprietes = [...images.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
      expect(proprietes.filter((p) => !['opacity', 'transform'].includes(p)), fichier).toEqual([]);
    }
    expect(css, fichier).not.toMatch(/transition:(?![^;]*(?:none|transform|opacity))/);
  }
  // L’ambre est à l’action du visiteur, une fois, sur la scène : jamais sur la feuille.
  expect(sansCommentaires(lire('programme.css'))).not.toMatch(/--ambre|#FFB13D|#FFC163/i);
});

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
import { carteDuBar, fil, page } from '../generateur/gabarits.mjs';
import { compte, encreDuMatch, feuille, lieux, rangDuMatch, scene, sommaire, sousBockPhoto, titreEnLignes, VOYAGE } from '../generateur/scene.mjs';
import { racine } from './outils/environnement.mjs';
import { contenuDuScenario, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';

const contenu = contenuDuScenario();
const donnees = preparer(JSON.parse(readFileSync(SCENARIO, 'utf8')), { maintenant: MAINTENANT_DU_SCENARIO, ...contenu });
const { textes } = chargerLeContenu(racine);
const match = donnees.matchs.find((m) => m.slug === 'psg-ol-2026-10-25');
const lire = (f) => readFileSync(path.join(racine, f), 'utf8');
const sansCommentaires = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const exemple = (options) => page({
  cadre: lireLeCadre(), marque: contenu.marque, avecPresse: true, titre: 'Une page mise en scène', description: 'x'.repeat(80), chemin: '/matchs/', indexable: false, jsonld: [],
  corps: `${scene({ classe: 'essai', dedans: titreEnLignes(['Les matchs', 'de la semaine']) })}\n${feuille({ tete: 'Ligue 1', pages: ['<p>Une page.</p>'], fil: fil([{ nom: 'Accueil', chemin: '/' }, { nom: 'La semaine', chemin: '/matchs/' }]) })}`,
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

test('« English » se pose en tête de la feuille, à droite de la rubrique ; une page sans scène le garde en haut de son contenu', () => {
  const lien = '<p class="regarder-langue"><a href="/en/" hreflang="en" lang="en">English</a></p>\n';
  const lier = (html) => avecLesLangues(html, { autre: { chemin: '/en/', langue: 'en', texte: 'English' } });
  expect(lier(exemple({ piece: 'essai' }))).toContain(`<div class="feuille__tete">\n<p>Ligue 1</p>\n${lien}</div>`);
  expect(lier(exemple({}))).toContain(`<main id="contenu" class="regarder page">\n${lien}`);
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
  expect(ailleurs).toContain('<span class="visuellement-cache">Dimanche 25 octobre · </span><b aria-hidden="true">25</b><span aria-hidden="true">dimanche<br>octobre</span>');
  expect(ailleurs).toContain('<span class="rang__heure">20:45</span> · Ligue 1');
  const sousUnJour = rangDuMatch(match, { avecPage: true, sousUnJour: true, sansCompetition: true });
  expect(sousUnJour).toContain('<b>20:45</b></time>');
  expect(sousUnJour).not.toContain('dimanche');
});

test('les renvois : un lien à écrire, ou un lien déjà écrit ; une petite ligne au-dessus quand il y en a une', () => {
  expect(sommaire([['/ce-soir/', 'Les matchs de ce soir'], ['/pour-les-bars.html', 'Ajoute-le gratuitement', 'Ton bar diffuse ce match ?'], null, '<a href="/matchs/club/psg/">Les matchs du PSG</a>']))
    .toBe('<ul class="sommaire">\n<li class="regarder-suite"><a href="/ce-soir/">Les matchs de ce soir</a></li>\n<li class="regarder-suite"><a href="/pour-les-bars.html"><small>Ton bar diffuse ce match ?</small> Ajoute-le gratuitement</a></li>\n<li class="regarder-suite"><a href="/matchs/club/psg/">Les matchs du PSG</a></li>\n</ul>');
});

test('le sous-bock : l’heure confirmée ; reporté, une bande et aucune heure ; joué, sa date et aucun score ; sans disque connu, les deux noms et l’heure', () => {
  const mots = (svg) => [...svg.matchAll(/<text\b[^>]*>(?:<textPath[^>]*>)?([^<]+)/g)].map((m) => m[1]);
  expect(mots(encreDuMatch(match))).toEqual(['dim. 25 oct.', 'Baromatch', '20:45', 'PSG – OL']);
  expect(mots(sousBockPhoto(match, { sansHeure: true, bande: 'Reporté' }))).toEqual(['dim. 25 oct.', 'Baromatch', 'PSG – OL', 'Reporté']);
  expect(mots(encreDuMatch({ ...match, domicileScore: 3 }, { souvenir: true }))).toEqual(['Ligue 1', 'Baromatch', '25 oct. 2026', 'PSG – OL']);
  const inconnu = { ...match, domicile: { cle: 'milizac', court: 'La Saint-Pierre de Milizac', nom: 'La Saint-Pierre de Milizac' } };
  expect(mots(encreDuMatch(inconnu))).toEqual(['dim. 25 oct.', 'Baromatch', '20:45', 'La Saint-Pierre de Milizac', 'OL']);
  expect(encreDuMatch(inconnu)).not.toContain('class="insigne"');
  expect(mots(encreDuMatch({ ...match, heureConfirmee: false }))).toEqual(['dim. 25 oct.', 'Baromatch', 'PSG – OL']);
  expect(sousBockPhoto(match, { classe: VOYAGE })).toMatch(/^<span class="galet voyage">/);
});

test('les volets disent l’heure sans script, et se taisent pour un lecteur d’écran', () => {
  expect(compte(match)).toBe('<p class="decompte compte" data-decompte="2026-10-25T20:45:00+01:00"><span class="visuellement-cache"></span><span class="compte__volets" aria-hidden="true"><small>Coup d’envoi<em> dans</em></small><b>20</b><i></i><b>45</b><i></i></span></p>');
});

test('les deux feuilles : la seule police du site, aucun ambre sur le papier, et rien que l’opacité et le transform qui bougent', () => {
  for (const fichier of ['carton.css', 'programme.css']) {
    const css = sansCommentaires(lire(fichier));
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

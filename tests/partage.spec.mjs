// Le partage d’une page : l’affiche que montre une conversation à côté de son lien (generateur/partage.mjs dit ses mots,
// affiche-partagee.mjs les pose, carton.mjs dessine l’encre des sous-bocks ; celle d’un match est l’affiche de sa page,
// affiche-encres.mjs ; generateur/images les imprime sur une photo de carton) et le bloc « Partager » (partage.js). L’affiche : partage.jpg, 1200 × 630, 110 Ko au plus, à côté de sa page,
// annoncée en og:image et twitter:image à son adresse absolue, une par sorte de page, lisible à 300 px de large ; le vrai
// nombre de bars (jamais « 0 bar »), refaite seulement quand son dessin change, partie avec sa page ; sans le rendu,
// l’image générale du site. Le bloc : sans JavaScript, WhatsApp et l’adresse ; avec, le bouton du téléphone s’il existe,
// sinon WhatsApp et « Copier le lien » ; toujours l’adresse canonique, sans paramètre.
// Le rendu est installé ici comme dans l’Action : cd generateur/images && npm ci.
import { test, expect } from '@playwright/test';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { mesurerLEncre } from './outils/encre-du-carton.mjs';
import { racine } from './outils/environnement.mjs';
import {
  CAS_DU_PARTAGE, lireCeQuiSeMontre, montresAttendus, partageArriveTard, poserLeCas, SANS_LE_SCRIPT,
} from './outils/partage-tard.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple, contenuDuScenario, MAINTENANT_DU_SCENARIO, PUBLIES_DU_SCENARIO, renduDesTests, SCENARIO } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { construire } from '../generateur/construire.mjs';
import { estEffacable, estPermis } from '../generateur/etat.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { controlerLaPage } from '../generateur/controle.mjs';
import { IMAGE_ALT } from '../generateur/gabarits.mjs';
import { mesureDuSite } from '../generateur/mesure.mjs';
import { arcsDeLaMarque, IMPRESSION } from '../generateur/sous-bock.mjs';
import { afficheAEncres } from '../generateur/affiche-encres.mjs';
import { disposer, placeLibre, PLAQUES } from '../generateur/affiche-partagee.mjs';
import { CARTON, contraste, encresDuMatch, nuitDuMilieu, RESERVE, surimpression } from '../generateur/deux-encres.mjs';
import { CLUB_BADGE_SLUGS } from '../generateur/insignes/specs.mjs';
import { dessinDeLaCarte, lesPolices, lignesDeLaCarte, POIDS_MAX, SCRIPT_DU_PARTAGE } from '../generateur/partage.mjs';

const ORIGINE = 'https://baromatch.fr';
const IMAGE_DU_SITE = `${ORIGINE}/img/og-image-2026-12-30.jpg`;
const MARQUE = JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8'));
const CAPTURE = path.join(racine, 'tests', 'donnees', 'capture');
const ENREGISTREMENT = Date.parse('2026-10-15T19:44:29Z');
// Une vraie semaine (le 21 décembre 2026) : les longs noms, les jours pleins et les jours vides.
const SEMAINE_REELLE = path.join(racine, 'tests', 'donnees', 'semaine-reelle.json');
const LE_21_DECEMBRE = Date.parse('2026-12-21T15:30:00Z');
const contenu = contenuDuScenario();
const TEXTES_EN = JSON.parse(readFileSync(path.join(racine, 'generateur', 'contenu', 'en.json'), 'utf8'));

// Lu dans le fichier lui-même : un JPEG de base (SOF0), sa largeur et sa hauteur.
const lireJpeg = (fichier) => {
  const octets = readFileSync(fichier);
  let i = 2;
  while (octets[i] === 0xff && octets[i + 1] !== 0xc0) i += 2 + octets.readUInt16BE(i + 2);
  return {
    jpeg: octets[0] === 0xff && octets[1] === 0xd8 && octets[i + 1] === 0xc0 && octets.subarray(-2).equals(Buffer.from([0xff, 0xd9])),
    largeur: octets.readUInt16BE(i + 7),
    hauteur: octets.readUInt16BE(i + 5),
    poids: octets.length,
  };
};
// Le contenu d’une balise meta, tel que le lit un robot : entités décodées, espaces insécables en espaces.
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"' };
const decoder = (texte) => texte.replace(/&(amp|lt|gt|quot);/g, (_, n) => ENTITES[n]);
const meta = (html, nom) => [...html.matchAll(new RegExp(`<meta (?:property|name)="${nom.replace(/[:.]/g, '\\$&')}" content="([^"]*)">`, 'g'))]
  .map((m) => decoder(m[1]).replace(/\u00A0/g, ' '));
// Les textes d’un calque, dans l’ordre du dessin (droits, ou sur le bord d’un sous-bock).
const textesDe = (svg) => [...(svg ?? '').matchAll(/<text\b[^>]*>(?:<textPath[^>]*>)?([^<]*)</g)].map((m) => decoder(m[1]).replace(/\u00A0/g, ' '));
// L’affiche d’un match, un dessin entier : ses mots en réserve (l’heure y est aussi deux fois dessous, un cheveu de chaque encre).
const enReserve = (svg) => [...svg.matchAll(new RegExp(`<g fill="${RESERVE}">([\\s\\S]*?)</g>`, 'g'))].map((m) => m[1]).join('');
const motsDe = (dessin) => (dessin.plaque === 'feuille' ? textesDe(enReserve(dessin.encre)) : [...textesDe(dessin.lettres), ...textesDe(dessin.encre)]);
const texteDessine = (dessin) => motsDe(dessin).join(' · ');
const plat = (valeur) => JSON.parse(JSON.stringify(valeur).replace(/\u00A0/g, ' '));
const dossiers = [];
const dossierVide = () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'partage-'));
  dossiers.push(dossier);
  return dossier;
};
test.afterAll(() => { for (const dossier of dossiers) rmSync(dossier, { recursive: true, force: true }); });

// Les sortes de pages qui ont leur affiche ; toutes les autres gardent l’image générale du site.
const SORTES = ['match', 'ce-soir', 'club', 'competition', 'semaine', 'ville', 'arrondissement', 'bar', 'affiche', 'agenda'];

test.describe('les affiches', () => {
  let sortie;
  let resultat;
  test.beforeAll(async () => {
    sortie = dossierVide();
    resultat = await construireLeSiteDExemple(sortie);
  });
  const lire = (relatif) => readFileSync(path.join(sortie, relatif), 'utf8');
  const pageDe = (chemin) => resultat.fichiers.find((f) => f.chemin === chemin);
  const carteDe = (chemin) => plat(pageDe(chemin).carte);

  test('un JPEG de 1200 × 630, de 110 Ko au plus, à côté de chaque page qui a la sienne, une affiche par sorte de page ; les autres gardent l’image générale', () => {
    expect(POIDS_MAX).toBe(110 * 1024);
    const images = resultat.fichiers.filter((f) => f.type === 'partage');
    const pageDeLImage = (image) => pageDe(image.chemin.replace(/partage\.jpg$/, ''));
    expect([...new Set(images.map((f) => pageDeLImage(f).type))].sort()).toEqual([...SORTES].sort());
    for (const image of images) {
      expect(image.chemin).toMatch(/^\/(?:(?:matchs|regarder-le-match|bar)\/(?:[a-z0-9-]+\/)*|ce-soir\/|agenda\/)partage\.jpg$/);
      const lu = lireJpeg(path.join(sortie, image.chemin));
      expect(lu, image.chemin).toEqual({ jpeg: true, largeur: 1200, hauteur: 630, poids: expect.any(Number) });
      expect(lu.poids, image.chemin).toBeLessThanOrEqual(POIDS_MAX);
    }
    const chemins = images.map((f) => f.chemin.replace(/partage\.jpg$/, '')).sort();
    // Chaque match à venir, chaque ville, chaque bar et chaque arrondissement a la sienne.
    for (const type of ['match', 'ville', 'bar', 'arrondissement']) {
      for (const p of resultat.fichiers.filter((f) => f.type === type && f.chemin.endsWith('/') && !/match passé/.test(f.titre))) expect(chemins, p.chemin).toContain(p.chemin);
    }
    // Un club et une compétition : ceux de l’index, et eux seuls.
    for (const type of ['club', 'competition']) {
      const deCetteSorte = resultat.fichiers.filter((f) => f.type === type);
      expect(chemins.filter((c) => deCetteSorte.some((f) => f.chemin === c))).toEqual(deCetteSorte.filter((f) => f.indexable).map((f) => f.chemin).sort());
      expect(deCetteSorte.some((f) => f.indexable) && deCetteSorte.some((f) => !f.indexable), type).toBe(true);
    }
    // L’affiche d’un bar (une feuille à imprimer), l’index des villes, les guides en anglais et la page d’un club hors de l’index :
    // l’image générale.
    for (const chemin of ['bar/le-zinc-des-amis-paris-11/affiche/index.html', 'regarder-le-match/index.html', 'en/index.html', 'matchs/club/auxerre/index.html']) {
      expect(meta(lire(chemin), 'og:image'), chemin).toEqual([IMAGE_DU_SITE]);
      expect(existsSync(path.join(sortie, chemin.replace(/index\.html$/, 'partage.jpg'))), chemin).toBe(false);
    }
    // Aucun fichier de l’ancien format.
    expect(readdirSync(sortie, { recursive: true }).filter((f) => /partage\.png$/.test(f))).toEqual([]);
  });

  test('og:image et twitter:image : l’adresse absolue de son affiche et sa version, ses dimensions, ce qu’elle dit', () => {
    const pages = resultat.fichiers.filter((f) => f.carte);
    expect([...new Set(pages.map((p) => p.type))].sort()).toEqual([...SORTES].sort());
    for (const p of pages) {
      const html = p.contenu;
      // La version : le début de l’empreinte de l’affiche, celle que l’état garde.
      const version = resultat.etat.pages[`${p.chemin}partage.jpg`].empreinte.slice(0, 10);
      expect(version, p.chemin).toMatch(/^[\w-]{10}$/);
      const adresse = `${ORIGINE}${p.chemin}partage.jpg?v=${version}`;
      expect(meta(html, 'og:image'), p.chemin).toEqual([adresse]);
      expect(meta(html, 'twitter:image'), p.chemin).toEqual([adresse]);
      expect(meta(html, 'og:image:width')).toEqual(['1200']);
      expect(meta(html, 'og:image:height')).toEqual(['630']);
      expect(meta(html, 'og:image:alt')).toEqual([p.carte.alt.replace(/\u00A0/g, ' ')]);
      expect(existsSync(path.join(sortie, p.chemin, 'partage.jpg'))).toBe(true);
      expect(controlerLaPage(p), p.chemin).toEqual([]);
    }
    // Le bloc « Partager » : les pages qui l’avaient, et l’affiche de la semaine depuis le 30 décembre 2026 (elle s’envoie d’un toucher).
    expect([...new Set(pages.filter((p) => p.contenu.includes('class="partage"')).map((p) => p.type))].sort()).toEqual(['affiche', 'bar', 'ce-soir', 'match', 'ville']);
  });

  // Les autres pages montrent toutes la même image, img/og-image-2026-12-30.jpg, faite de generateur/images/affiches/accueil.html. (L’accueil
  // la décrit lui-même, dans index.html.)
  test('l’image générale du site : chaque page qui la montre la décrit pareil, et sa description dit les mots qui y sont vraiment', () => {
    const dessinee = readFileSync(path.join(racine, 'generateur/images/affiches/accueil.html'), 'utf8').replace(/<style[\s\S]*?<\/style>|<title>.*?<\/title>/g, '').replace(/<br>|&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const cites = [...IMAGE_ALT.matchAll(/« ([^»]+) »/g)].map((m) => m[1]);
    expect(cites).toEqual(['Ton match passe où ce soir ? Ici.', MARQUE.slogan]);
    for (const mots of cites) for (const mot of mots.split(/(?<=[.?]) /)) expect(dessinee, mot).toContain(mot);
    const ecrites = readdirSync(racine).filter((f) => f.endsWith('.html') && f !== 'index.html').map((f) => [f, readFileSync(path.join(racine, f), 'utf8')]);
    const generees = resultat.fichiers.filter((f) => typeof f.contenu === 'string' && f.contenu.startsWith('<!doctype html>')).map((f) => [f.chemin, f.contenu]);
    const generales = [...ecrites, ...generees].filter(([, html]) => meta(html, 'og:image')[0]?.startsWith(IMAGE_DU_SITE));
    expect(generales.length).toBeGreaterThan(20);
    for (const [nom, html] of generales) expect([IMAGE_ALT, TEXTES_EN.imageAlt].map((t) => t.replace(/\u00A0/g, ' ')), nom).toContain(meta(html, 'og:image:alt')[0]);
  });

  // Deux images portent la phrase de la marque, imprimée sur un sous-bock : l’image générale et la photo de presse. Leurs pages
  // (generateur/images/affiches) la recopient : marque.json la tient, sous-bock.mjs en donne les mesures, celles de l’accueil et du pied.
  for (const [nom, large, haut] of [['accueil', 1200, 630], ['presse-sous-bock', 1500, 1000]]) {
    test(`le sous-bock de « ${nom} » : la phrase de marque.json, dans sa coupe et aux mesures du site ; aucune lettre n’en touche une autre ni le liseré`, async ({ page }) => {
      const dessin = readFileSync(path.join(racine, `generateur/images/affiches/${nom}.html`), 'utf8');
      const phrase = dessin.match(/<g class="phrase">([\s\S]*?)<\/g>/)[1];
      expect([...phrase.matchAll(/<text x="100" y="([^"]+)">([^<]+)<\/text>/g)].map((m) => [Number(m[1]), m[2]])).toEqual(IMPRESSION.lignes.map((y, i) => [y, MARQUE.sousBock[i]]));
      expect(phrase.match(/<text class="bord"><textPath href="#bas" [^>]*>([^<]+)</)[1]).toBe(MARQUE.sousBock.at(-1));
      expect(phrase.match(/<text\b/g)).toHaveLength(MARQUE.sousBock.length);
      const trace = (html) => html.match(/ d="([^"]+)"/)[1];
      for (const cote of ['haut', 'bas']) expect(dessin, `l’arc du ${cote}`).toContain(`<path id="${cote}" d="${trace(arcsDeLaMarque('x')[cote])}"/>`);
      await page.setViewportSize({ width: large, height: haut });
      await page.goto(`/generateur/images/affiches/${nom}.html`);
      await page.evaluate(() => document.fonts.ready);
      const { rayons, ecarts } = await mesurerLEncre(page, {
        carton: '.encre',
        lignes: { nom: '.encre text >> nth=0', un: '.phrase text >> nth=0', deux: '.phrase text >> nth=1', trois: '.phrase text >> nth=2', bord: '.phrase .bord' },
      });
      for (const [ligne, rayon] of Object.entries(rayons)) expect(rayon, `« ${ligne} » en deçà du liseré`).toBeLessThan(90.5);
      for (const [paire, ecart] of Object.entries(ecarts)) expect(ecart, `l’air entre ${paire}`).toBeGreaterThan(2.5);
    });
  }

  test('les mots d’un match : ses deux noms, son heure, son jour, le vrai nombre de vrais bars ; sans bar, ni nombre ni promesse', () => {
    const LILLE = { slug: 'losc-lille', cle: 'lille', nom: 'LOSC Lille', court: 'Lille' };
    const LENS = { slug: 'rc-lens', cle: 'lens', nom: 'RC Lens', court: 'Lens' };
    // Sans vrai bar : le match, son heure et son jour, rien de plus.
    expect(carteDe('/matchs/lille-lens-2026-10-26/')).toEqual({
      sorte: 'match', plaque: 'feuille', domicile: LILLE, exterieur: LENS, titre: ['Lille', 'Lens'], milieu: ['20', '00'], jour: ['Lundi 26 octobre'],
      alt: 'Lille – Lens, Ligue 1, lundi 26 octobre · 20:00.',
    });
    expect(carteDe('/matchs/brest-nice-2026-10-23/')).toMatchObject({ titre: ['Brest', 'Nice'], bars: { nombre: '1 bar', suites: ['le diffuse à Lyon', 'à Lyon', 'le diffuse'] }, alt: 'Brest – Nice, Ligue 1, vendredi 23 octobre · 20:45. 1 bar le diffuse à Lyon.' });
    expect(carteDe('/matchs/psg-ol-2026-10-25/')).toMatchObject({ titre: ['PSG', 'OL'], milieu: ['20', '45'], jour: ['Dimanche 25 octobre'], bars: { nombre: '2 bars', suites: ['le diffusent à Lyon et Paris', 'à Lyon et Paris', 'le diffusent'] }, alt: 'PSG – OL, Ligue 1, dimanche 25 octobre · 20:45. 2 bars le diffusent à Lyon et Paris.' });
    // Une heure pas encore confirmée ne s’imprime pas : le jour prend sa place, en grand.
    expect(carteDe('/matchs/ol-angers-2026-10-31/')).toMatchObject({ milieu: ['31', 'oct.'], jour: ['Samedi', 'heure à confirmer'] });
    // Sur chaque page de match, le nombre de l’affiche est celui des cartes de bars de la page.
    for (const p of resultat.fichiers.filter((f) => f.type === 'match' && f.carte)) {
      const cartes = (p.contenu.match(/<li class="regarder-carte">/g) ?? []).length;
      if (cartes === 0) expect(p.carte.bars, p.chemin).toBeUndefined();
      else expect(plat(p.carte.bars).nombre, p.chemin).toBe(`${cartes} bar${cartes > 1 ? 's' : ''}`);
    }
  });

  test('un match reporté ou annulé le dit à la place de l’heure, et n’annonce aucun bar', () => {
    const { match } = pageDe('/matchs/lille-lens-2026-10-26/').partage;
    const { soirees } = pageDe('/matchs/psg-ol-2026-10-25/').partage;
    expect(soirees.length).toBeGreaterThan(0);
    for (const [statut, phrase] of [['reporte', 'Match reporté'], ['annule', 'Match annulé']]) {
      const carte = plat(lignesDeLaCarte({ sorte: 'match', match: { ...match, statut }, soirees, maintenant: MAINTENANT_DU_SCENARIO }, undefined, contenu.textes));
      expect(carte).toMatchObject({ milieu: phrase.split(' '), jour: ['Lundi 26 octobre'], alt: `Lille – Lens, Ligue 1, lundi 26 octobre · 20:00. ${phrase}.` });
      expect(motsDe(dessinDeLaCarte(carte))).toEqual([...phrase.split(' '), 'Lille', 'Lens', 'Lundi 26 octobre']);
    }
  });

  test('les mots des autres sortes : la semaine, un club, une compétition, une ville, un arrondissement, un bar, l’affiche à imprimer', () => {
    // La semaine : ses vraies dates, trois sous-bocks, d’abord les matchs qu’un vrai bar diffuse, dans l’ordre de l’heure.
    const semaine = carteDe('/matchs/');
    expect(semaine).toMatchObject({ plaque: 'trois', titre: ['Les matchs', 'de la semaine'], ligne: 'Du vendredi 23 au jeudi 29 octobre' });
    expect(semaine.cartons.map((c) => [c.domicile.court, c.exterieur.court, c.haut, c.grand])).toEqual([['Brest', 'Nice', 'Ven. 23 oct.', '20:45'], ['PSG', 'Barça', 'Sam. 24 oct.', '21:00'], ['PSG', 'OL', 'Dim. 25 oct.', '20:45']]);
    // Un club : son nom, son insigne aussi grand que le carton, son prochain match.
    expect(carteDe('/matchs/club/psg/')).toMatchObject({
      plaque: 'un', titre: ['PSG'], annonce: 'Le prochain match', affiche: 'PSG – Barça', ligne: 'Samedi 24 octobre · 21:00',
      cartons: [{ sorte: 'club', club: { cle: 'psg', slug: 'paris-saint-germain', nom: 'Paris Saint-Germain' }, saison: '26/27' }],
      alt: 'PSG. Le prochain match : PSG – Barça, samedi 24 octobre · 21:00.',
    });
    // Sans match à l’heure confirmée : le club seul.
    const seul = plat(lignesDeLaCarte({ sorte: 'club', club: { cle: 'psg', nom: 'PSG', slug: 'paris-saint-germain' }, prochain: null, maintenant: MAINTENANT_DU_SCENARIO }));
    expect(textesDe(dessinDeLaCarte(seul).lettres)).toEqual(['PSG']);
    expect(seul.alt).toBe('PSG.');
    // Une compétition : son nom, et le sous-bock de son prochain match.
    expect(carteDe('/matchs/competition/ligue-1/')).toMatchObject({ plaque: 'un', titre: ['Ligue 1'], annonce: 'Les prochains matchs', cartons: [{ sorte: 'match', noms: true, haut: 'Vendredi 23 octobre', grand: '20:45' }] });
    // Paris, en carton ; une autre ville, son nom sur le sous-bock. Sans vrai bar : « Les soirs de match », sans promesse.
    expect(carteDe('/regarder-le-match/paris/')).toEqual({ sorte: 'ville', plaque: 'paris', surtitre: 'Où regarder le match', titre: ['Paris'], ligne: 'Prochaine soirée : PSG – Barça, samedi 24 octobre', fort: '2 bars sur Baromatch', alt: 'Où regarder le match à Paris. 2 bars sur Baromatch. Prochaine soirée : PSG – Barça, samedi 24 octobre.' });
    expect(carteDe('/regarder-le-match/marseille/')).toEqual({ sorte: 'ville', plaque: 'un', titre: ['Les soirs', 'de match'], cartons: [{ sorte: 'mots', mots: 'Marseille', haut: 'Baromatch', bas: 'baromatch.fr' }], alt: 'Les soirs de match à Marseille.' });
    // Un arrondissement : son morceau de Paris.
    expect(carteDe('/regarder-le-match/paris/4e/')).toEqual({ sorte: 'arrondissement', plaque: 'paris', ici: 4, surtitre: 'Les soirs de match', titre: ['Paris', '4e'], alt: 'Les soirs de match, Paris 4e.' });
    expect(carteDe('/regarder-le-match/paris/11e/')).toMatchObject({ ici: 11, surtitre: 'Où regarder le match', titre: ['Paris', '11e'], fort: '1 bar sur Baromatch' });
    expect(carteDe('/regarder-le-match/paris/1er/')).toMatchObject({ ici: 1, titre: ['Paris', '1er'] });
    // Un bar : son nom sur le sous-bock ; à gauche, le match qu’il annonce, ou qu’il diffuse le match.
    expect(carteDe('/bar/le-zinc-des-amis-paris-11/')).toMatchObject({ plaque: 'un', surtitre: 'Prochain match', titre: ['PSG', 'Barça'], ligne: 'Samedi 24 octobre · 21:00', cartons: [{ sorte: 'mots', mots: 'Le Zinc des Amis', haut: 'Paris 11e', bas: 'Baromatch' }] });
    expect(carteDe('/bar/au-bon-coin-lyon-2/')).toMatchObject({ titre: ['On diffuse', 'le match'], cartons: [{ sorte: 'mots', mots: 'Au Bon Coin', haut: 'Lyon 2e' }], alt: 'Au Bon Coin, Lyon 2e. On diffuse le match.' });
    // L’agenda : ce que la page propose, et la date du prochain match de Ligue 1 en grand sur le sous-bock, ses deux clubs et son jour.
    expect(carteDe('/agenda/')).toMatchObject({
      plaque: 'un', titre: ['Ton club', 'dans ton', 'agenda'], ligne: 'Chaque match, à l’heure de Paris',
      cartons: [{ sorte: 'match', noms: true, haut: 'Vendredi', grand: '23 oct.', domicile: { court: 'Brest' }, exterieur: { court: 'Nice' } }],
      alt: 'Ton club dans ton agenda. Prochain match de Ligue 1 : Brest – Nice, vendredi 23 octobre.',
    });
    // L’affiche de la semaine, telle qu’un bar la reçoit : ce qu’elle est, les dates de sa semaine, gratuite. Ni
    // « sur Baromatch », ni place promise, ni un nombre de bars.
    const affiche = carteDe('/matchs/affiche/');
    expect(affiche).toMatchObject({ plaque: 'trois', surtitre: 'Pour ton comptoir', titre: ['L’affiche', 'des matchs', 'de la semaine'], ligne: 'Du vendredi 23 au jeudi 29 octobre', fort: 'Gratuite, à imprimer' });
    expect(affiche.alt).toBe('L’affiche des matchs de la semaine, du vendredi 23 au jeudi 29 octobre. Gratuite, à imprimer.');
    expect(texteDessine(dessinDeLaCarte(affiche))).not.toMatch(/sur Baromatch|place|\d+\s?bars?\b/i);
  });

  test('ce que chaque affiche dessine : les mots de sa carte, en entier, en blanc ; jamais « 0 bar », ni score, ni « ! », ni boisson, ni écusson ; sans vrai bar, aucune promesse', () => {
    for (const p of resultat.fichiers.filter((f) => f.carte)) {
      const dessin = dessinDeLaCarte(p.carte);
      const dit = `${texteDessine(dessin)} · ${plat(p.carte.alt)}`;
      expect(dit, p.chemin).not.toMatch(/\b0 bars?\b|(?<![\d:])\d\s*[-–]\s*\d|!/);
      expect(dit, p.chemin).not.toMatch(/(?<!\p{L})(?:bières?|pintes?|verres?|alcool|cocktails?|apéro|tournée|happy|boire|trinquer?)(?!\p{L})/iu);
      // Une page qui ne montre aucun vrai bar : son affiche n’en promet pas non plus.
      if (!/<li class="regarder-carte">/.test(p.contenu)) expect(dit, p.chemin).not.toMatch(/regarder|(?<!\p{L})bars?(?!\p{L})|guide/iu);
      // Des formes et des mots : aucune image, aucun lien, rien d’un autre site.
      for (const calque of [dessin.encre, dessin.lumiere, dessin.lettres].filter(Boolean)) expect(calque, p.chemin).not.toMatch(/<image|https?:\/\/(?!www\.w3\.org)|href="(?!#)/);
      if (p.type === 'match') {
        // Un match : l’heure et son « h », les deux noms, le jour, les bars (la plus longue phrase qui reste lisible), et rien d’autre.
        const { milieu, titre, jour, bars } = plat(p.carte);
        const heure = milieu.every((t) => /^\d+$/.test(t)) ? ['h'] : [];
        const attendus = (bars?.suites ?? [null]).map((suite) => [...milieu, ...heure, ...titre, ...jour, ...(suite ? [bars.nombre, suite] : [])].join(' '));
        expect(attendus, p.chemin).toContain(texteDessine(dessin).replaceAll(' · ', ' '));
        continue;
      }
      const lettres = textesDe(dessin.lettres).join(' ');
      // Chaque morceau du titre, dessiné en entier, dans l’ordre (un long nom peut tenir sur plusieurs lignes).
      expect(lettres, p.chemin).toContain(plat(p.carte.titre).join(' '));
      for (const cle of ['surtitre', 'annonce', 'affiche', 'reste', 'fort']) if (p.carte[cle]) expect(lettres, `${p.chemin} ${cle}`).toContain(plat(p.carte[cle]));
      expect(lettres, p.chemin).not.toContain('…');
      // Les lettres, toutes du même blanc : jamais d’ambre, l’action du visiteur.
      expect([...new Set([...dessin.lettres.matchAll(/<text\b[^>]*\bfill="([^"]+)"/g)].map((m) => m[1]))], p.chemin).toEqual(['#F7F7F9']);
      // Aucun papier dessiné : le carton est la photo, le blanc de l’encre n’y pose rien.
      expect(dessin.encre, p.chemin).not.toMatch(/#(?:E9DFC8|E2D6B8|F3EBD9|D2C5A8|FEFDFC)/i);
    }
  });

  test('la copie enregistrée de ce soir (aucun vrai bar) : aucun nombre de bars, nulle part', async () => {
    const site = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: ENREGISTREMENT, racine, contenu: chargerLeContenu(racine), images: true });
    const cartes = site.pages.filter((p) => p.carte);
    expect(cartes.filter((p) => p.type === 'match').length).toBeGreaterThan(5);
    expect(site.pages.filter((p) => p.type === 'bar')).toEqual([]);
    for (const p of cartes) {
      expect(`${texteDessine(dessinDeLaCarte(p.carte))} ${p.carte.alt}`, p.chemin).not.toMatch(/\d+ bars?(?!\p{L})|regarder|(?<!\p{L})bars?(?!\p{L})|guide/iu);
      if (p.type === 'match') expect(p.carte.bars, p.chemin).toBeUndefined();
      if (p.type === 'ville') expect([p.carte.surtitre ?? p.carte.titre.join(' '), p.carte.ligne, p.carte.fort]).toEqual(['Les soirs de match', undefined, undefined]);
      if (p.type === 'arrondissement') expect([p.carte.surtitre, p.carte.ligne, p.carte.fort]).toEqual(['Les soirs de match', undefined, undefined]);
    }
  });

  // Une conversation montre l’affiche à 300 px de large : un quart de sa taille.
  test('lisible à 300 px de large, sur le scénario et sur une vraie semaine : le titre très grand, chaque ligne à sa place, sans rien recouvrir', async () => {
    const reelle = await construireEnMemoire({ source: `scenario:${SEMAINE_REELLE}`, maintenant: LE_21_DECEMBRE, racine, contenu: chargerLeContenu(racine) });
    const cartes = [...resultat.fichiers, ...reelle.pages].filter((p) => p.carte && p.type !== 'match');
    expect(cartes.length).toBeGreaterThan(70);
    const titres = [];
    for (const p of cartes) {
      const lignes = disposer(p.carte);
      const deCette = (cle) => lignes.filter((l) => l.cle === cle);
      const [taille] = deCette('titre').map((l) => l.taille);
      titres.push(taille);
      // À 300 px : aucun titre sous 20 px, aucune autre ligne sous 7,5 px.
      expect(taille / 4, `${p.chemin} : ${plat(p.carte.titre).join(' / ')}`).toBeGreaterThanOrEqual(20);
      for (const l of lignes) expect(l.taille / 4, `${p.chemin} : « ${l.texte} »`).toBeGreaterThanOrEqual(7.5);
      // De haut en bas, sans se toucher : le haut des capitales d’une ligne sous la base de la précédente ; tout entre la
      // marge du haut et le logo.
      const rangees = [...new Map(lignes.map((l) => [l.base, l])).values()].sort((a, b) => a.base - b.base);
      expect(rangees[0].base - 0.66 * rangees[0].taille, p.chemin).toBeGreaterThanOrEqual(63);
      expect(rangees.at(-1).base, p.chemin).toBeLessThanOrEqual(500);
      for (const [i, l] of rangees.entries()) if (i) expect(l.base - 0.66 * l.taille, `${p.chemin} : « ${l.texte} » sous « ${rangees[i - 1].texte} »`).toBeGreaterThan(rangees[i - 1].base + 8);
      // Aucune lettre sur l’objet : chaque ligne finit avant lui, à la hauteur où elle est.
      for (const l of lignes) {
        const police = lesPolices()[['titre', 'affiche', 'fort'].includes(l.cle) ? 'titre' : 'texte'];
        const fin = (l.x ?? 0) + police.largeur(l.texte, l.taille, l.cle === 'titre' ? -0.012 * l.taille : 0) - police.blanc(l.texte, l.taille);
        expect(fin, `${p.chemin} : « ${l.texte} »`).toBeLessThanOrEqual(placeLibre(p.carte.plaque, l.base - 0.66 * l.taille, l.base) + 1);
      }
    }
    // La moitié des titres font au moins 30 px à 300 px de large.
    titres.sort((a, b) => a - b);
    expect(titres[Math.floor(titres.length / 2)] / 4).toBeGreaterThanOrEqual(30);
  });

  // ---------- L’affiche d’un match : deux encres, la nuit, l’heure ----------

  // Les deux disques, lus dans le dessin, et la zone d’un point : l’encre d’un club, la nuit, ou le carton nu.
  const lireLAffiche = (svg) => {
    const [a, b] = [...svg.matchAll(/^<circle cx="([\d.]+)" cy="([\d.]+)" r="(\d+)" fill="(#[0-9A-F]{6})"\/>/gm)].map((m) => m.slice(1, 4).map(Number));
    const dans = ([cx, cy, r], x, y) => Math.hypot(x - cx, y - cy) <= r;
    const zone = (x, y) => ['carton', 'domicile', 'exterieur', 'nuit'][Number(dans(a, x, y)) + 2 * Number(dans(b, x, y))];
    const titre = lesPolices().titre;
    const mots = [...enReserve(svg).matchAll(/<text x="([\d.-]+)" y="([\d.]+)" font-size="([\d.]+)" letter-spacing="([\d.-]+)">([^<]*)</g)].map((m) => {
      const [x, base, taille, serre] = m.slice(1, 5).map(Number);
      const texte = decoder(m[5]);
      const [gauche, droite] = [x + titre.blanc(texte, taille), x + titre.largeur(texte, taille, serre)];
      const [haut, bas] = [base - 0.66 * taille, base + (/[gjpqyç,;&@()]/.test(texte) ? 0.14 * taille : 0)];
      // Un « h » : sa hampe, à gauche, monte plus haut que sa jambe ; il lui faut 10 px d’air de chaque côté.
      const coins = texte === 'h' ? [[gauche - 10, base - 0.69 * taille], [gauche + 0.17 * taille, base - 0.69 * taille], [droite + 10, base - 0.42 * taille], [gauche - 10, bas], [droite + 10, bas]] : [[gauche, haut], [droite, haut], [gauche, bas], [droite, bas]];
      return { texte, taille, gauche, droite, haut, bas, zones: [...new Set(coins.map(([px, py]) => zone(px, py)))].sort() };
    });
    const [, x, y, large, bord] = svg.match(/<svg x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" viewBox="0 0 1085 203">/).map(Number);
    const logo = { gauche: x + (24 / 1085) * large, droite: x + (1061 / 1085) * large, haut: y + (14 / 203) * bord, bas: y + (188.8 / 203) * bord };
    logo.zones = [...new Set([[logo.gauche, logo.haut], [logo.droite, logo.haut], [logo.gauche, logo.bas], [logo.droite, logo.bas]].map(([px, py]) => zone(px, py)))];
    const points = [...svg.matchAll(/<path d="(M[^"]+)" fill="(#[0-9A-F]{6})" clip-path="url\(#[\w-]+\)"\/>/g)].map((m) => [...m[1].matchAll(/M([\d.-]+) ([\d.-]+)a([\d.]+)/g)].map((q) => ({ x: Number(q[1]) + Number(q[3]), y: Number(q[2]), r: Number(q[3]) })));
    return { mots, logo, zone, points };
  };
  const seCroisent = (p, q) => p.gauche < q.droite && q.gauche < p.droite && p.haut < q.bas && q.haut < p.bas;
  const club = (court, slug = court) => ({ nom: court, court, slug, cle: slug });
  const DEBUT = Date.parse('2027-01-03T19:45:00Z');
  const matchDe = (domicile, exterieur, plus = {}) => ({ domicile, exterieur, debut: DEBUT, heureConfirmee: true, ...plus });
  const LONGS = [
    [club('Brighton & Hove Albion', 'brighton-hove-albion'), club('Nottingham Forest', 'nottingham-forest-fc')], [club('Royale Union Saint-Gilloise', 'royale-union-saint-gilloise'), club('Borussia Mönchengladbach', 'borussia-monchengladbach')],
    [club('La Saint-Pierre de Milizac', 'la-saint-pierre-de-milizac'), club('Wolverhampton Wanderers')], [club('Saint-Étienne', 'as-saint-etienne'), club('Real Racing Club de Santander', 'real-racing-club-de-santander')],
    [club('Real Madrid', 'real-madrid-c-f'), club('Aston Villa', 'aston-villa')],
  ];

  test('l’affiche d’un match : chaque mot sur une seule encre, l’heure et le jour dans la nuit, les noms chez eux, le logo en bas du premier disque, les bars en haut du second ; rien ne se touche', async () => {
    const reelle = await construireEnMemoire({ source: `scenario:${SEMAINE_REELLE}`, maintenant: LE_21_DECEMBRE, racine, contenu: chargerLeContenu(racine) });
    const copie = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: ENREGISTREMENT, racine, contenu: chargerLeContenu(racine) });
    const cas = [...resultat.fichiers, ...reelle.pages, ...copie.pages].filter((p) => p.type === 'match' && p.carte).map((p) => [p.chemin, dessinDeLaCarte(p.carte).encre]);
    expect(cas.length).toBeGreaterThan(40);
    for (const [a, b] of [...LONGS, ...LONGS.map(([x, y]) => [y, x])]) {
      const nom = `${a.court} – ${b.court}`;
      cas.push([nom, afficheAEncres(matchDe(a, b), { bars: { nombre: '12 bars', suites: ['le diffusent à Lyon et Paris', 'à Lyon et Paris', 'le diffusent'] } })], [`${nom}, sans heure`, afficheAEncres(matchDe(a, b, { debut: Date.parse('2026-12-31T19:45:00Z'), heureConfirmee: false }))],
        [`${nom}, reporté`, afficheAEncres(matchDe(a, b, { debut: Date.parse('2026-09-30T19:45:00Z') }), { milieu: ['Match', 'reporté'], jour: ['Mercredi 30 septembre'] })]);
    }
    for (const [nom, svg] of cas) {
      const { mots, logo, points } = lireLAffiche(svg);
      const fautes = [];
      const exiger = (vrai, faute) => { if (!vrai) fautes.push(faute); };
      // Dans l’ordre du dessin : le milieu (deux lignes, et le « h » d’une heure), les noms, le jour, les bars.
      const milieu = mots.slice(0, 2);
      const uneHeure = milieu.every((m) => /^\d+$/.test(m.texte));
      exiger((mots[2].texte === 'h') === uneHeure, 'une heure, et elle seule, porte son « h »');
      const suite = mots.slice(uneHeure ? 3 : 2);
      if (uneHeure) {
        const [h, nombre] = [mots[2], milieu[0]];
        exiger(h.zones.join() === 'nuit', `le « h » sur ${h.zones}`);
        exiger(h.gauche - nombre.droite >= 6 && h.gauche - nombre.droite <= 24 && Math.abs(h.bas - 0.69 * h.taille - nombre.haut) < 3, 'le « h » est en haut à droite du premier nombre');
        exiger(h.taille / 4 >= 32, `le « h » : ${h.taille / 4} px`);
        exiger(!suite.some((m) => seCroisent(h, m)), 'le « h » touche un mot');
      }
      const jour = suite.filter((m) => m.zones.join() === 'nuit');
      const bars = suite.filter((m) => m.zones.join() === 'exterieur' && m.bas < 200);
      const noms = suite.filter((m) => !jour.includes(m) && !bars.includes(m));
      for (const m of milieu) exiger(m.zones.join() === 'nuit', `« ${m.texte} » hors de la nuit : ${m.zones}`);
      exiger(milieu[0].taille / 4 >= (/^\d+$/.test(milieu[0].texte) ? 70 : 30), `« ${milieu[0].texte} » trop petit`);
      exiger(jour.length >= 1 && jour.length <= 2 && noms.length >= 2 && noms.length <= 4, `${jour.length} ligne(s) pour le jour, ${noms.length} pour les noms`);
      for (const m of jour) {
        exiger(m.haut > milieu.at(-1).bas, `« ${m.texte} » touche l’heure`);
        exiger(Math.abs((m.gauche + m.droite) / 2 - 600) < 3, `« ${m.texte} » n’est pas sur l’axe de l’heure`);
      }
      // Un nom tient sur l’encre de son club ; un long nom déborde dans la nuit, à 30 px au moins de l’heure ; jamais sur le
      // carton, jamais chez l’autre. À 300 px de large : 16 px au moins (15 à côté de « reporté », plus large qu’une heure, pour les deux
      // plus longs noms, depuis que les lettres ont leur fil d’air) ; les petites lignes, 7,5.
      for (const m of noms) {
        const chezLui = m.droite < 600 ? 'domicile' : 'exterieur';
        exiger([chezLui, `${chezLui},nuit`].includes(m.zones.join()), `« ${m.texte} » sur ${m.zones}`);
        exiger((chezLui === 'domicile' ? Math.min(...milieu.map((h) => h.gauche)) - m.droite : m.gauche - Math.max(...milieu.map((h) => h.droite))) >= 30, `« ${m.texte} » touche l’heure`);
        exiger(m.taille / 4 >= (uneHeure ? 16 : 15), `« ${m.texte} » : ${m.taille / 4} px`);
      }
      for (const m of [...jour, ...bars]) exiger(m.taille / 4 >= 7.5, `« ${m.texte} » : ${m.taille / 4} px`);
      if (bars.length) exiger(Math.min(...noms.filter((m) => m.droite > 600).map((m) => m.haut)) - bars.at(-1).bas >= 24, 'le nom est collé aux bars');
      exiger(logo.zones.join() === 'domicile', `le logo sur ${logo.zones}`);
      // Rien ne se recouvre, rien ne sort ; aucun mot, ni le logo, sur la trame.
      const boites = [...suite, ...milieu, { texte: 'le logo', ...logo }];
      for (const [i, m] of boites.entries()) {
        exiger(m.gauche >= 40 && m.droite <= 1160 && m.haut >= 40 && m.bas <= 590, `« ${m.texte} » sort de l’affiche`);
        for (const autre of boites.slice(i + 1)) exiger((milieu.includes(m) && milieu.includes(autre)) || !seCroisent(m, autre), `« ${m.texte} » et « ${autre.texte} » se recouvrent`);
        if (!m.zones.includes('nuit')) exiger(!points.flat().some((p) => p.x > m.gauche - p.r && p.x < m.droite + p.r && p.y > m.haut - p.r && p.y < m.bas + p.r), `« ${m.texte} » sur la trame`);
      }
      expect(fautes, nom).toEqual([]);
    }
  });

  test('l’affiche d’un match n’a que les couleurs du module de sa page, pour tous les clubs de l’appli ; un club inconnu, jamais une couleur devinée', () => {
    const clubs = [...CLUB_BADGE_SLUGS.map((slug) => club(slug)), club('Zorglub FC'), club('France', 'nt-fr')];
    for (const [i, domicile] of clubs.entries()) {
      const exterieur = clubs[(i * 7 + 3) % clubs.length];
      const p = encresDuMatch(domicile, exterieur);
      const permises = [CARTON, RESERVE, nuitDuMilieu(p), ...[p.a, p.b].flatMap((c) => [c.encre, c.seconde]).filter(Boolean).map((c) => surimpression(c, CARTON))];
      const svg = afficheAEncres(matchDe(domicile, exterieur));
      expect([...new Set(svg.match(/#[0-9a-f]{6}/gi))].filter((c) => !permises.includes(c.toUpperCase())), `${domicile.slug} – ${exterieur.slug}`).toEqual([]);
      expect(svg, domicile.slug).not.toMatch(/NaN|undefined|url\(#en-/);
    }
    expect(encresDuMatch(club('Zorglub FC'), club('Autre')).a.seconde).toBeNull();
  });

  test('l’affiche d’un match : un long nom se coupe entre deux mots, ou après un trait d’union ; il reste entier', () => {
    const nomsDe = (a, b) => lireLAffiche(afficheAEncres(matchDe(a, b))).mots.slice(3, -1).map((m) => m.texte);
    expect(nomsDe(club('Lens', 'rc-lens'), club('PSG', 'paris-saint-germain'))).toEqual(['Lens', 'PSG']);
    expect(nomsDe(...LONGS[0])).toEqual(['Brighton &', 'Hove Albion', 'Nottingham', 'Forest']);
    expect(nomsDe(...LONGS[1])).toEqual(['Royale Union', 'Saint-Gilloise', 'Borussia', 'Mönchengladbach']);
    expect(nomsDe(...LONGS[2])).toEqual(['La Saint-Pierre', 'de Milizac', 'Wolverhampton', 'Wanderers']);
    expect(nomsDe(...LONGS[3])).toEqual(['Saint-', 'Étienne', 'Real Racing Club', 'de Santander']);
    // Deux noms d’un même match gardent un air de famille : le plus grand ne fait pas le double de l’autre.
    for (const [a, b] of [[club('OM'), club('Borussia Mönchengladbach')], [club('PSG'), club('Wolverhampton Wanderers')]]) {
      const tailles = lireLAffiche(afficheAEncres(matchDe(a, b))).mots.slice(3, -1).map((m) => m.taille);
      expect(Math.max(...tailles) / Math.min(...tailles)).toBeLessThan(2);
    }
  });

  test('un long nom se coupe entre ses mots, jamais après un petit mot, jamais dans un mot, et reste entier', () => {
    // Le bar : à gauche, les deux noms du match qu’il annonce, l’un sur l’autre.
    const lignesDu = (domicile, exterieur) => disposer(lignesDeLaCarte({
      sorte: 'bar', bar: { nom: 'Le Zinc', quartier: 'Paris 11e' }, maintenant: MAINTENANT_DU_SCENARIO,
      prochaine: { match: { debut: Date.parse('2026-10-31T19:00:00Z'), heureConfirmee: true, statut: null, competition: 'Ligue des champions', domicile: { cle: 'a', court: domicile, nom: domicile }, exterieur: { cle: 'b', court: exterieur, nom: exterieur } } },
    })).filter((l) => l.cle === 'titre').map((l) => l.texte);
    expect(lignesDu('Lens', 'PSG')).toEqual(['Lens', 'PSG']);
    expect(lignesDu('Brighton & Hove Albion', 'Man United')).toEqual(['Brighton &', 'Hove Albion', 'Man United']);
    expect(lignesDu('OL', 'Royale Union Saint-Gilloise')).toEqual(['OL', 'Royale Union', 'Saint-Gilloise']);
    expect(lignesDu('Borussia Mönchengladbach', 'Bayern')).toEqual(['Borussia', 'Mönchengladbach', 'Bayern']);
    expect(lignesDu('Real Racing Club de Santander', 'Athletic Club')).toEqual(['Real Racing Club', 'de Santander', 'Athletic Club']);
    expect(lignesDu('Le Havre', 'Schalke 04')).toEqual(['Le Havre', 'Schalke 04']);
    // Une phrase garde ses lignes ; une compétition se coupe comme un nom.
    const titreDe = (chemin) => disposer(pageDe(chemin).carte).filter((l) => l.cle === 'titre').map((l) => plat(l.texte));
    expect(titreDe('/matchs/')).toEqual(['Les matchs', 'de la semaine']);
    expect(disposer(lignesDeLaCarte({ sorte: 'competition', nom: 'Ligue des champions', matchs: [pageDe('/matchs/psg-ol-2026-10-25/').partage.match], maintenant: MAINTENANT_DU_SCENARIO })).filter((l) => l.cle === 'titre').map((l) => l.texte)).toEqual(['Ligue', 'des champions']);
  });

  test('un nom que les polices de l’affiche ne dessinent pas (grec, cyrillique) : l’image générale du site, jamais une affiche où il manque', async () => {
    const sortie = dossierVide();
    const fichier = path.join(sortie, 'scenario.json');
    const brut = JSON.parse(readFileSync(SCENARIO, 'utf8'));
    const PSG = { slug: 'paris-saint-germain', canonicalName: 'Paris Saint-Germain' };
    brut.matches.push(
      // Le mardi 27, seul match du jour : Шахтар Донецьк – PSG, montré par le Zinc ; le jeudi 29, Ολυμπιακός – PSG.
      { id: 'cmshakhtar', startAt: '2026-10-27T17:45:00.000Z', league: 'Ligue des champions', homeTeam: 'Шахтар Донецьк', awayTeam: 'Paris Saint-Germain', homeClub: null, awayClub: PSG },
      { id: 'cmolympiakos', startAt: '2026-10-29T17:45:00.000Z', league: 'Ligue Europa', homeTeam: 'Ολυμπιακός', awayTeam: 'Paris Saint-Germain', homeClub: null, awayClub: PSG },
      // Un nom latin à accents que la police n’a pas (« ş ») : dessiné sans son accent, l’affiche reste.
      { id: 'm-besiktas', startAt: '2026-10-28T17:45:00.000Z', league: 'Ligue Europa', homeTeam: 'Beşiktaş JK', awayTeam: 'Olympique de Marseille', homeClub: null, awayClub: { slug: 'olympique-de-marseille', canonicalName: 'Olympique de Marseille' } },
    );
    brut.bars.push({ id: 'b-taverna', name: 'Taverna Ελληνική', address: '9 Rue de Lappe, 75011 Paris', isActive: true });
    brut.matchNights.push({ id: 'n-zinc-shakhtar', status: 'OPEN', bar: { id: 'b-zinc' }, match: { id: 'cmshakhtar' }, offer: null });
    writeFileSync(fichier, JSON.stringify(brut));
    const avec = { ...contenu, publies: [...PUBLIES_DU_SCENARIO, 'b-taverna'] };
    const site = await construireEnMemoire({ source: `scenario:${fichier}`, maintenant: Date.parse('2026-10-27T08:00:00Z'), racine, contenu: avec, images: true });
    const pageDe = (chemin) => site.pages.find((p) => p.chemin === chemin);
    // Les deux matchs, le bar, « Ce soir » (son seul match), la page en anglais du match, et le club dont c’est le prochain.
    const sansImage = ['/matchs/match-cmshakhtar-2026-10-27/', '/matchs/match-cmolympiakos-2026-10-29/', '/bar/taverna-paris-11/', '/ce-soir/', '/en/matches/match-cmshakhtar-2026-10-27/', '/matchs/club/psg/'];
    for (const chemin of sansImage) {
      const p = pageDe(chemin);
      expect(p, chemin).toBeTruthy();
      expect(p.carte ?? null, chemin).toBeNull();
      expect(meta(p.contenu, 'og:image'), chemin).toEqual([IMAGE_DU_SITE]);
      expect(meta(p.contenu, 'twitter:image'), chemin).toEqual([IMAGE_DU_SITE]);
      // Le bloc « Partager » reste : il ne dépend pas de l’affiche.
      if (!chemin.startsWith('/matchs/club/')) expect(p.contenu, chemin).toContain('class="partage"');
      expect(controlerLaPage(p), chemin).toEqual([]);
    }
    // Le match à accents garde son affiche, le nom dessiné sans l’accent qui manque.
    const besiktas = pageDe('/matchs/besiktas-om-2026-10-28/');
    expect(besiktas.carte).toMatchObject({ titre: ['Beşiktaş', 'OM'] });
    expect(motsDe(dessinDeLaCarte(besiktas.carte))).toContain('Besiktas');
    expect(meta(besiktas.contenu, 'og:image')[0]).toMatch(new RegExp(`^${ORIGINE}/matchs/besiktas-om-2026-10-28/partage\\.jpg`));
    // La semaine garde la sienne : un match qu’elle ne sait pas écrire laisse sa place au suivant.
    const semaine = pageDe('/matchs/').carte;
    expect(semaine.cartons).toHaveLength(3);
    expect(JSON.stringify(semaine)).not.toMatch(/\p{Script=Cyrillic}|\p{Script=Greek}/u);
    // Écrit : aucune affiche pour ces pages.
    const resultat = await construire({ source: `scenario:${fichier}`, sortie, maintenant: Date.parse('2026-10-27T08:00:00Z'), racine, contenu: avec, rendu: await renduDesTests() });
    const images = resultat.fichiers.filter((f) => f.type === 'partage').map((f) => f.chemin);
    expect(images).toContain('/matchs/besiktas-om-2026-10-28/partage.jpg');
    for (const chemin of sansImage) expect(images, chemin).not.toContain(`${chemin}partage.jpg`);
  });

  test('la liste blanche : partage.jpg à côté d’une page, rien d’autre ; un ancien partage.png peut encore s’effacer, et ne s’écrit plus', () => {
    for (const permis of ['matchs/partage.jpg', 'matchs/psg-ol-2026-10-25/partage.jpg', 'matchs/club/psg/partage.jpg', 'regarder-le-match/paris/11e/partage.jpg', 'bar/le-zinc-des-amis-paris-11/partage.jpg', 'ce-soir/partage.jpg', 'agenda/partage.jpg']) {
      expect(estPermis(permis), permis).toBe(true);
      expect(estEffacable(permis), permis).toBe(true);
    }
    for (const refuse of ['partage.jpg', 'img/partage.jpg', 'matchs/x/partage.jpeg', 'matchs/x/autre.jpg', 'tests/x/partage.jpg', 'matchs/../partage.jpg', 'ce-soir/x/partage.jpg', 'ce-soir/autre.jpg', 'en/partage.jpg', 'agenda/psg/partage.jpg', 'agenda/autre.jpg']) {
      expect(estPermis(refuse), refuse).toBe(false);
      expect(estEffacable(refuse), refuse).toBe(false);
    }
    for (const ancien of ['matchs/psg-ol-2026-10-25/partage.png', 'regarder-le-match/paris/partage.png', 'bar/x/partage.png', 'ce-soir/partage.png']) {
      expect(estPermis(ancien), ancien).toBe(false);
      expect(estEffacable(ancien), ancien).toBe(true);
    }
    for (const refuse of ['partage.png', 'img/og-image-2026-12-30.jpg', 'matchs/../partage.png', 'ce-soir/x/partage.png', 'matchs/x/autre.png']) expect(estEffacable(refuse), refuse).toBe(false);
  });

  test('« Ce soir » : le jour écrit en entier, jusqu’à trois matchs et leurs sous-bocks, le nombre des autres, le vrai nombre de vrais bars (aucun sans bar), et le bloc « Partager »', async () => {
    const pageDuJour = async (maintenant, { source = `scenario:${SCENARIO}`, avec = contenu } = {}) => {
      const site = await construireEnMemoire({ source, maintenant: Date.parse(maintenant), racine, contenu: avec, images: true });
      const p = site.pages.find((x) => x.chemin === '/ce-soir/');
      return { ...p, carte: plat(p.carte) };
    };
    // Le vendredi 23 octobre, 10 h à Paris : Brest – Nice, diffusé par un vrai bar, à Lyon.
    const vendredi = await pageDuJour('2026-10-23T08:00:00Z');
    expect(vendredi.carte).toMatchObject({
      sorte: 'ce-soir', plaque: 'un', titre: ['Vendredi', '23 octobre'], programme: [{ heure: '20:45', nom: 'Brest – Nice' }], fort: '1 bar le diffuse à Lyon',
      cartons: [{ sorte: 'match', haut: 'Ligue 1', grand: '20:45', noms: true }],
      alt: 'Où regarder le match, vendredi 23 octobre : 20:45 Brest – Nice. 1 bar le diffuse à Lyon.',
    });
    expect(meta(vendredi.contenu, 'og:image')[0]).toMatch(/^https:\/\/baromatch\.fr\/ce-soir\/partage\.jpg\?v=[\w-]{10}$/);
    expect(meta(vendredi.contenu, 'twitter:image')).toEqual(meta(vendredi.contenu, 'og:image'));
    expect(meta(vendredi.contenu, 'og:image:alt')).toEqual([vendredi.carte.alt]);
    expect(vendredi.contenu.split(SCRIPT_DU_PARTAGE)).toHaveLength(2);
    // 21 décembre 2026, deuxième passage : le partage est sur la feuille, une seule fois, juste après les bars du soir et avant
    // tout le reste ; jamais dans la scène.
    const BLOC = '<div class="partage" role="group" aria-label="Partager la page"';
    expect(vendredi.contenu.split(BLOC)).toHaveLength(2);
    const [avant, apres] = vendredi.contenu.split(BLOC);
    const titres = (html) => [...html.matchAll(/<section [^>]*aria-labelledby="([\w-]+)"/g)].map((m) => m[1]);
    expect(titres(avant)).toEqual(['titre-bars']);
    expect(titres(apres).length).toBeGreaterThanOrEqual(3);
    expect(avant.trimEnd().endsWith('</section>'), 'juste après la section des bars').toBe(true);
    expect(avant.match(/<section /g).length - avant.match(/<\/section>/g).length, 'hors de toute section').toBe(0);
    expect(controlerLaPage(vendredi)).toEqual([]);
    // Après minuit, le samedi : son match et ses deux bars ; le match de la veille n’y est pas.
    expect((await pageDuJour('2026-10-23T23:15:00Z')).carte).toMatchObject({ titre: ['Samedi', '24 octobre'], programme: [{ heure: '21:00', nom: 'PSG – Barça' }], fort: '2 bars le diffusent à Paris' });
    // Aucun vrai bar publié : le jour et le match, sans nombre de bars ni « où regarder ».
    const sansBar = (await pageDuJour('2026-10-23T08:00:00Z', { avec: chargerLeContenu(racine) })).carte;
    expect(sansBar).toMatchObject({ titre: ['Vendredi', '23 octobre'], programme: [{ heure: '20:45', nom: 'Brest – Nice' }], alt: 'Les matchs du jour, vendredi 23 octobre : 20:45 Brest – Nice.' });
    expect(sansBar.fort).toBeUndefined();
    // Plusieurs matchs : trois au plus, chacun avec son sous-bock, d’abord ceux des clubs que le site suit, dans l’ordre de
    // l’heure ; les autres comptés, jamais plus ni moins que les matchs du jour.
    const plusieurs = (await pageDuJour('2026-10-17T16:00:00Z', { source: `capture:${CAPTURE}`, avec: chargerLeContenu(racine) })).carte;
    expect(plusieurs).toMatchObject({ plaque: 'trois', titre: ['Samedi', '17 octobre'], reste: '+ 5 autres' });
    expect(plusieurs.programme).toHaveLength(3);
    expect(plusieurs.cartons.map((c) => [c.grand, `${c.domicile.court} – ${c.exterieur.court}`])).toEqual(plusieurs.programme.map((m) => [m.heure, m.nom]));
    expect(plusieurs.programme.map((m) => m.heure)).toEqual(plusieurs.programme.map((m) => m.heure).sort());
    const deux = (await pageDuJour('2026-12-21T15:30:00Z', { source: `scenario:${SEMAINE_REELLE}`, avec: chargerLeContenu(racine) })).carte;
    expect(deux).toMatchObject({ plaque: 'deux', titre: ['Lundi', '21 décembre'], programme: [{ heure: '21:00', nom: 'Athletic Bilbao – Betis' }, { heure: '21:00', nom: 'Chelsea – Aston Villa' }] });
    expect(deux.reste).toBeUndefined();
    // Aucun ce jour-là : le jour, qu’il n’y en a pas, et le sous-bock de la marque.
    expect((await pageDuJour('2026-10-15T19:44:29Z', { source: `capture:${CAPTURE}`, avec: chargerLeContenu(racine) })).carte)
      .toEqual({ sorte: 'ce-soir', plaque: 'un', titre: ['Jeudi', '15 octobre'], ligne: 'Pas de match annoncé', cartons: [{ sorte: 'mots', mots: 'Baromatch', haut: 'Baromatch', bas: 'baromatch.fr' }], alt: 'Jeudi 15 octobre. Pas de match annoncé.' });
    // Le même jour, le matin, le soir et le match fini : la même affiche (la page, elle, change).
    for (const heure of ['2026-10-23T17:30:00Z', '2026-10-23T21:46:00Z']) {
      const p = await pageDuJour(heure);
      expect(p.carte, heure).toEqual(vendredi.carte);
      expect(p.contenu, heure).not.toBe(vendredi.contenu);
    }
  });

  // Les pixels de l’affiche elle-même, décodée par le navigateur, à côté de sa plaque.
  const pixelsDe = async (page, fichier) => {
    const base64 = await page.evaluate(async (donnees) => {
      const image = new Image();
      image.src = `data:image/jpeg;base64,${donnees}`;
      await image.decode();
      const toile = Object.assign(document.createElement('canvas'), { width: image.naturalWidth, height: image.naturalHeight });
      const encre = toile.getContext('2d', { willReadFrequently: true });
      encre.drawImage(image, 0, 0);
      const { data } = encre.getImageData(0, 0, toile.width, toile.height);
      let binaire = '';
      for (let i = 0; i < data.length; i += 32768) binaire += String.fromCharCode(...data.subarray(i, i + 32768));
      return btoa(binaire);
    }, readFileSync(fichier).toString('base64'));
    const rgba = Buffer.from(base64, 'base64');
    // La couleur moyenne d’un carré de 9 px autour d’un point.
    return (x, y) => [0, 1, 2].map((c) => {
      let somme = 0;
      for (let j = -4; j <= 4; j += 1) for (let i = -4; i <= 4; i += 1) somme += rgba[((Math.round(y) + j) * 1200 + Math.round(x) + i) * 4 + c];
      return Math.round(somme / 81);
    });
  };
  const plaque = (nom) => path.join(racine, 'generateur', 'images', 'plaques', `plaque-${nom}.jpg`);
  const ecart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

  test('l’encre est imprimée sur le carton de la photo : intact où rien n’est imprimé, multiplié où elle l’est, et rien ne dépasse', async ({ page }) => {
    const nue = await pixelsDe(page, plaque('un'));
    const [cx, cy, r] = PLAQUES.un[0];
    // Marseille : une ville sans lumière de club. Le carton entre les lettres et le bord est celui de la photo ; le tour est
    // d’encre ; le bois, hors des lettres, est celui de la photo.
    const ville = await pixelsDe(page, path.join(sortie, 'regarder-le-match/marseille/partage.jpg'));
    for (const [x, y] of [[cx, cy - 0.45 * r], [cx, cy + 0.45 * r], [cx - 0.5 * r, cy + 0.35 * r]]) expect(ecart(ville(x, y), nue(x, y)), `carton ${Math.round(x)}, ${Math.round(y)}`).toBeLessThanOrEqual(5);
    for (const angle of [0.3, 1.8, 3.4, 5]) {
      const [x, y] = [cx + 0.955 * r * Math.cos(angle), cy + 0.955 * r * Math.sin(angle)];
      expect(Math.max(...ville(x, y)), `tour ${angle}`).toBeLessThan(60);
    }
    for (const [x, y] of [[620, 60], [600, 600], [1180, 30], [420, 480]]) expect(ecart(ville(x, y), nue(x, y)), `bois ${x}, ${y}`).toBeLessThanOrEqual(5);
    // Les lettres : du blanc plein (la jambe du « L » de « Les soirs »).
    const blanc = disposer(pageDe('/regarder-le-match/marseille/').carte).find((l) => l.cle === 'titre');
    expect(Math.min(...ville(64 + 0.06 * blanc.taille, blanc.base - 0.3 * blanc.taille))).toBeGreaterThan(235);
  });

  test('l’affiche d’un match, imprimée : le carton nu aux coins, l’encre de chaque club, la nuit au milieu, l’heure et les noms en clair', async ({ page }) => {
    const vue = await pixelsDe(page, path.join(sortie, 'matchs/lille-lens-2026-10-26/partage.jpg'));
    const nue = await pixelsDe(page, plaque('feuille'));
    const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const hexa = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    const p = encresDuMatch(pageDe('/matchs/lille-lens-2026-10-26/').carte.domicile, pageDe('/matchs/lille-lens-2026-10-26/').carte.exterieur);
    // La feuille a la couleur du carton, partout (la lampe est dans le dessin).
    for (const [x, y] of [[40, 30], [1160, 30], [600, 315], [40, 600], [1160, 600]]) expect(ecart(nue(x, y), rvb(CARTON)), `la feuille ${x}, ${y}`).toBeLessThanOrEqual(16);
    // Un coin de carton nu, loin de la lampe et de l’ombre ; l’encre de celui qui reçoit à gauche, celle de l’autre à droite ; la
    // nuit entre l’heure et le bord ; à la lampe et à l’ombre près.
    expect(ecart(vue(1180, 30), rvb(CARTON))).toBeLessThanOrEqual(18);
    expect(ecart(vue(200, 460), rvb(surimpression(p.a.encre, CARTON)))).toBeLessThanOrEqual(22);
    expect(ecart(vue(1010, 180), rvb(surimpression(p.b.encre, CARTON)))).toBeLessThanOrEqual(22);
    expect(Math.max(...vue(430, 380))).toBeLessThan(40);
    // Chaque mot se lit sur son encre : 3 contre 1 au moins, mesuré sur l’image ; l’heure sur la nuit, 9 contre 1.
    const { mots } = lireLAffiche(dessinDeLaCarte(pageDe('/matchs/lille-lens-2026-10-26/').carte).encre);
    const jambe = (m) => vue(m.gauche + 0.075 * m.taille, m.haut + 0.4 * m.taille);
    const [lille, lens] = ['Lille', 'Lens'].map((t) => mots.find((m) => m.texte === t));
    expect(contraste(hexa(jambe(lille)), hexa(vue(200, 460)))).toBeGreaterThanOrEqual(3);
    expect(contraste(hexa(jambe(lens)), hexa(vue(1010, 180)))).toBeGreaterThanOrEqual(3);
    const zero = mots[1]; // « 00 » : le flanc gauche du premier zéro
    expect(contraste(hexa(vue(zero.gauche + 0.1 * zero.taille, (zero.haut + zero.bas) / 2)), hexa(vue(430, 380)))).toBeGreaterThanOrEqual(9);
  });

  test('un arrondissement : son morceau de Paris sous la lampe, le reste de la ville dans la pénombre', async ({ page }) => {
    const nue = await pixelsDe(page, plaque('paris'));
    const affiche = await pixelsDe(page, path.join(sortie, 'regarder-le-match/paris/11e/partage.jpg'));
    const clarte = (p) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2];
    // Sur chaque morceau, un coin sans numéro : le 11e s’éclaire, les autres perdent plus de 40 % de leur clarté.
    const [onzieme, seizieme, quinzieme, dixNeuvieme] = [[1070, 250], [600, 350], [660, 440], [1080, 60]];
    expect(clarte(affiche(...onzieme))).toBeGreaterThan(clarte(nue(...onzieme)) + 8);
    for (const [x, y] of [seizieme, quinzieme, dixNeuvieme]) expect(clarte(affiche(x, y)) / clarte(nue(x, y)), `${x}, ${y}`).toBeLessThan(0.6);
    // Paris en entier : chaque morceau garde sa lumière, et les vingt numéros y sont.
    const paris = await pixelsDe(page, path.join(sortie, 'regarder-le-match/paris/partage.jpg'));
    for (const [x, y] of [onzieme, seizieme, quinzieme, dixNeuvieme]) expect(ecart(paris(x, y), nue(x, y)), `${x}, ${y}`).toBeLessThanOrEqual(5);
    expect(textesDe(dessinDeLaCarte(pageDe('/regarder-le-match/paris/').carte).encre).map(Number).sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });
});

test.describe('d’un passage à l’autre', () => {
  const passer = async (sortie, maintenant, options = {}) => construire({ source: `scenario:${SCENARIO}`, sortie, maintenant: Date.parse(maintenant), racine, contenu, rendu: await renduDesTests(), ...options });
  // Chaque affiche écrite, dans tous les dossiers du générateur.
  const images = (dossier) => ['matchs', 'regarder-le-match', 'bar', 'ce-soir', 'agenda'].flatMap((d) => readdirSync(path.join(dossier, d), { recursive: true }).filter((f) => f.endsWith('partage.jpg')).map((f) => `/${d}/${f}`)).sort();
  const etatDe = (dossier) => JSON.parse(readFileSync(path.join(dossier, 'regarder-le-match/etat.json'), 'utf8'));

  test('une affiche n’est refaite que si son dessin change, et part avec sa page', async () => {
    const sortie = dossierVide();
    await passer(sortie, '2026-10-21T08:00:00Z');
    const avant = images(sortie);
    expect(avant).toContain('/matchs/psg-ol-2026-10-25/partage.jpg');
    expect(avant).toContain('/bar/le-zinc-des-amis-paris-11/partage.jpg');
    expect(avant).toContain('/matchs/om-lens-2026-10-22/partage.jpg');
    const rennes = path.join(sortie, 'regarder-le-match/rennes/partage.jpg');
    const dateDeRennes = statSync(rennes).mtimeMs;
    // Chaque image a son entrée dans l’état : pas indexable, l’empreinte de son dessin.
    expect(etatDe(sortie).pages['/regarder-le-match/rennes/partage.jpg']).toMatchObject({ type: 'partage', cle: 'rennes', indexable: false, empreinte: expect.stringMatching(/^[\w-]{22}$/) });

    // Le même passage refait : aucune image refaite ni réécrite.
    expect((await passer(sortie, '2026-10-21T08:00:00Z')).ecrits).toEqual([]);
    expect(statSync(rennes).mtimeMs).toBe(dateDeRennes);

    // Le Zinc retiré de la liste des bars publiés : l’image de Paris et celle de PSG – OL changent (un bar de moins),
    // celle du Zinc part (sa page reste 30 jours, sans son nom, avec l’image générale), Rennes ne bouge pas.
    const resultat = await passer(sortie, '2026-10-22T08:00:00Z', { contenu: { ...contenu, publies: PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-zinc') } });
    expect(resultat.ecrits).toEqual(expect.arrayContaining(['/regarder-le-match/paris/partage.jpg', '/matchs/psg-ol-2026-10-25/partage.jpg']));
    expect(resultat.ecrits).not.toContain('/regarder-le-match/rennes/partage.jpg');
    expect(statSync(rennes).mtimeMs).toBe(dateDeRennes);
    expect(resultat.supprimees).toContain('/bar/le-zinc-des-amis-paris-11/partage.jpg');
    expect(existsSync(path.join(sortie, 'bar/le-zinc-des-amis-paris-11/partage.jpg'))).toBe(false);
    const parti = readFileSync(path.join(sortie, 'bar/le-zinc-des-amis-paris-11/index.html'), 'utf8');
    expect(meta(parti, 'og:image')).toEqual([IMAGE_DU_SITE]);
    expect(parti).not.toContain('class="partage"');

    // Le match joué : sa page reste 30 jours (« Ce match est passé »), sans image ni bloc « Partager ».
    await passer(sortie, '2026-10-23T08:00:00Z', { contenu: { ...contenu, publies: PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-zinc') } });
    expect(existsSync(path.join(sortie, 'matchs/om-lens-2026-10-22/index.html'))).toBe(true);
    expect(existsSync(path.join(sortie, 'matchs/om-lens-2026-10-22/partage.jpg'))).toBe(false);
    // 30 jours plus tard, les pages disparues partent avec tout leur dossier, et l’état les oublie.
    await passer(sortie, '2026-11-23T08:00:00Z', { contenu: { ...contenu, publies: PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-zinc') } });
    expect(existsSync(path.join(sortie, 'bar/le-zinc-des-amis-paris-11'))).toBe(false);
    expect(existsSync(path.join(sortie, 'matchs/om-lens-2026-10-22'))).toBe(false);
    expect(Object.keys(etatDe(sortie).pages).filter((c) => c.includes('om-lens-2026-10-22') || c.includes('le-zinc'))).toEqual([]);
    for (const image of images(sortie)) expect(existsSync(path.join(sortie, image.replace(/partage\.jpg$/, 'index.html'))), image).toBe(true);
  });

  // Les mots qui changent de sens avec l’heure de lecture : jamais dans une image, qui resterait fausse le lendemain.
  const RELATIFS = /ce soir|cette nuit|demain|aujourd|hier|cette semaine|ce week-end|maintenant|en ce moment|bientôt|tout à l’heure|en direct/i;

  test('le même dessin, imprimé deux fois : les mêmes octets, et aucun mot qui dépend du moment de la lecture', async () => {
    const { chargerLeRendu } = await import('../generateur/images/rendu.mjs');
    const charger = () => chargerLeRendu({ polices: Object.values(lesPolices()) });
    const [premier, second] = [await charger(), await charger()];
    expect(premier.rendu.signature).toBe(second.rendu.signature);
    const vues = [];
    // Le scénario le matin, le soir, la nuit et le lendemain ; la copie des listes publiques, un samedi ; la vraie semaine.
    for (const [source, maintenant, avec] of [
      [`scenario:${SCENARIO}`, '2026-10-23T08:00:00Z', contenu], [`scenario:${SCENARIO}`, '2026-10-23T18:30:00Z', contenu],
      [`scenario:${SCENARIO}`, '2026-10-23T22:30:00Z', contenu], [`scenario:${SCENARIO}`, '2026-10-24T08:00:00Z', contenu],
      [`capture:${CAPTURE}`, '2026-10-17T16:00:00Z', chargerLeContenu(racine)], [`scenario:${SEMAINE_REELLE}`, '2026-12-21T15:30:00Z', chargerLeContenu(racine)],
    ]) {
      const site = await construireEnMemoire({ source, maintenant: Date.parse(maintenant), racine, contenu: avec, images: true });
      for (const p of site.pages.filter((x) => x.carte)) {
        const dessin = dessinDeLaCarte(p.carte);
        expect(dessinDeLaCarte(structuredClone(p.carte)), p.chemin).toEqual(dessin);
        expect(`${texteDessine(dessin)} · ${p.carte.alt}`, `${p.chemin} à ${maintenant}`).not.toMatch(RELATIFS);
        vues.push({ type: p.type, chemin: p.chemin, dessin });
      }
    }
    // Les textes des affiches eux-mêmes (generateur/contenu/partage.json, hors du bloc « Partager ») : aucun non plus.
    const { bouton, _lisezMoi, ...dessines } = JSON.parse(readFileSync(path.join(racine, 'generateur/contenu/partage.json'), 'utf8'));
    expect(Object.keys(dessines).sort()).toEqual(['affiche', 'agenda', 'arrondissement', 'bar', 'carton', 'ceSoir', 'club', 'competition', 'match', 'semaine', 'ville']);
    for (const [sorte, cles] of Object.entries(dessines)) for (const [cle, texte] of Object.entries(cles)) expect([texte].flat().join(' '), `${sorte}.${cle}`).not.toMatch(RELATIFS);
    // Une affiche de chaque sorte, imprimée deux fois par deux rendus chargés à part : octet pour octet, la même.
    const sortes = [...new Map(vues.map((v) => [v.type, v])).values()];
    expect(sortes.map((v) => v.type).sort()).toEqual(SORTES.filter((sorte) => sorte !== 'affiche').sort());
    for (const { chemin, dessin } of sortes) {
      const une = premier.rendu.imprimer(dessin);
      expect(une.equals(premier.rendu.imprimer(dessin)), chemin).toBe(true);
      expect(une.equals(second.rendu.imprimer(dessin)), chemin).toBe(true);
    }
  });

  test('une affiche n’est réécrite que si son texte change : le matin, le soir, la nuit et le lendemain', async () => {
    const sortie = dossierVide();
    // Le texte dessiné de chaque image d’un passage, par son adresse.
    const textes = (resultat) => new Map(resultat.fichiers.filter((f) => f.carte).map((f) => [`${f.chemin}partage.jpg`, texteDessine(dessinDeLaCarte(f.carte))]));
    const ecrites = (resultat) => resultat.ecrits.filter((c) => c.endsWith('partage.jpg')).sort();
    let avant = await passer(sortie, '2026-10-23T08:00:00Z');
    for (const maintenant of ['2026-10-23T17:30:00Z', '2026-10-23T22:05:00Z', '2026-10-24T08:00:00Z']) {
      const apres = await passer(sortie, maintenant);
      const [t1, t2] = [textes(avant), textes(apres)];
      expect(ecrites(apres), maintenant).toEqual([...t2.keys()].filter((c) => t1.get(c) !== t2.get(c)).sort());
      avant = apres;
    }
    // Le vendredi, du matin au soir : la page « Ce soir » change (« Aujourd’hui », puis « Ce soir »), pas son image ;
    // le samedi, un autre jour, une autre image.
    const dossier = dossierVide();
    await passer(dossier, '2026-10-23T08:00:00Z');
    const image = path.join(dossier, 'ce-soir/partage.jpg');
    const date = statSync(image).mtimeMs;
    const soir = await passer(dossier, '2026-10-23T17:30:00Z');
    expect(soir.ecrits).toContain('/ce-soir/');
    expect(soir.ecrits).not.toContain('/ce-soir/partage.jpg');
    expect(statSync(image).mtimeMs).toBe(date);
    expect((await passer(dossier, '2026-10-24T08:00:00Z')).ecrits).toContain('/ce-soir/partage.jpg');
  });

  test('l’affiche annoncée par la page porte sa version : la même tant qu’elle ne change pas, une autre quand elle change', async () => {
    const sortie = dossierVide();
    const lire = (relatif) => readFileSync(path.join(sortie, relatif), 'utf8');
    const versionDe = (chemin) => etatDe(sortie).pages[`${chemin}partage.jpg`].empreinte.slice(0, 10);
    await passer(sortie, '2026-10-23T08:00:00Z');
    const matin = { ceSoir: meta(lire('ce-soir/index.html'), 'og:image'), rennes: meta(lire('regarder-le-match/rennes/index.html'), 'og:image') };
    expect(matin.ceSoir).toEqual([`${ORIGINE}/ce-soir/partage.jpg?v=${versionDe('/ce-soir/')}`]);
    expect(meta(lire('ce-soir/index.html'), 'twitter:image')).toEqual(matin.ceSoir);
    // Le soir : la page « Ce soir » change (« Ce soir » au lieu d’« Aujourd’hui »), pas son image : la même adresse.
    const soir = await passer(sortie, '2026-10-23T17:30:00Z');
    expect(soir.ecrits).toContain('/ce-soir/');
    expect(meta(lire('ce-soir/index.html'), 'og:image')).toEqual(matin.ceSoir);
    // Le lendemain : une autre image, une autre adresse (l’aperçu se refait) ; Rennes, inchangée, garde la sienne.
    const lendemain = await passer(sortie, '2026-10-24T08:00:00Z');
    expect(lendemain.ecrits).toContain('/ce-soir/partage.jpg');
    expect(meta(lire('ce-soir/index.html'), 'og:image')).not.toEqual(matin.ceSoir);
    expect(meta(lire('ce-soir/index.html'), 'og:image')).toEqual([`${ORIGINE}/ce-soir/partage.jpg?v=${versionDe('/ce-soir/')}`]);
    expect(meta(lire('regarder-le-match/rennes/index.html'), 'og:image')).toEqual(matin.rennes);
    // Le texte de remplacement, lui, ne change pas de forme : ce que l’image montre, sans version.
    expect(meta(lire('ce-soir/index.html'), 'og:image:alt')[0]).toMatch(/^Où regarder le match, samedi 24 octobre : 21:00 PSG – Barça\. /);
  });

  test('une page refusée : gardée, elle garde son affiche ; remplacée par la page neutre, son image part avec elle', async () => {
    const sortie = dossierVide();
    await passer(sortie, '2026-10-21T08:00:00Z');
    const octets = (relatif) => readFileSync(path.join(sortie, relatif));
    const brest = { image: octets('matchs/brest-nice-2026-10-23/partage.jpg'), etat: etatDe(sortie).pages['/matchs/brest-nice-2026-10-23/partage.jpg'] };
    expect(existsSync(path.join(sortie, 'matchs/psg-ol-2026-10-25/partage.jpg'))).toBe(true);
    // Le Zinc retire son accord, au passage même où un texte faux fait refuser chaque page de match à venir.
    const faux = structuredClone(contenu);
    faux.publies = PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-zinc');
    faux.textes.match.titreBars = 'Les bars qui le diffusent !';
    const resultat = await passer(sortie, '2026-10-21T09:00:00Z', { contenu: faux });
    // Brest – Nice ne nomme que des bars encore publiés : sa version précédente reste, avec son image, octet pour octet.
    expect(resultat.avertissements).toContainEqual(expect.stringMatching(/^Page refusée, sa version précédente reste en ligne : \/matchs\/brest-nice-2026-10-23\//));
    expect(octets('matchs/brest-nice-2026-10-23/partage.jpg').equals(brest.image)).toBe(true);
    expect(etatDe(sortie).pages['/matchs/brest-nice-2026-10-23/partage.jpg']).toEqual(brest.etat);
    expect(meta(readFileSync(path.join(sortie, 'matchs/brest-nice-2026-10-23/index.html'), 'utf8'), 'og:image')).toEqual([`${ORIGINE}/matchs/brest-nice-2026-10-23/partage.jpg?v=${brest.etat.empreinte.slice(0, 10)}`]);
    // PSG – OL nommait le Zinc : la page neutre, avec l’image générale du site, sans bloc « Partager » ; son image part.
    const neutre = readFileSync(path.join(sortie, 'matchs/psg-ol-2026-10-25/index.html'), 'utf8');
    expect(neutre).toContain('<h1 class="regarder-titre">Cette page se met à jour</h1>');
    expect(meta(neutre, 'og:image')).toEqual([IMAGE_DU_SITE]);
    expect(meta(neutre, 'twitter:image')).toEqual([IMAGE_DU_SITE]);
    expect(neutre).not.toContain('class="partage"');
    expect(neutre).not.toContain(SCRIPT_DU_PARTAGE);
    expect(resultat.supprimees).toContain('/matchs/psg-ol-2026-10-25/partage.jpg');
    expect(existsSync(path.join(sortie, 'matchs/psg-ol-2026-10-25/partage.jpg'))).toBe(false);
    expect(etatDe(sortie).pages['/matchs/psg-ol-2026-10-25/partage.jpg']).toBeUndefined();
    // Le bar retiré n’a plus d’image nulle part.
    expect(existsSync(path.join(sortie, 'bar/le-zinc-des-amis-paris-11/partage.jpg'))).toBe(false);
    for (const image of images(sortie)) expect(existsSync(path.join(sortie, image.replace(/partage\.jpg$/, 'index.html'))), image).toBe(true);

    // Une version précédente qui annonce son image alors que l’image n’est plus là ne reste pas : la page neutre.
    rmSync(path.join(sortie, 'matchs/brest-nice-2026-10-23/partage.jpg'));
    const encore = await passer(sortie, '2026-10-21T10:00:00Z', { contenu: faux });
    expect(encore.avertissements).toContainEqual(expect.stringMatching(/^Page refusée, remplacée par une page neutre : \/matchs\/brest-nice-2026-10-23\/ .* sa version précédente ne reste pas : son image de partage n’est plus là$/));
    expect(meta(readFileSync(path.join(sortie, 'matchs/brest-nice-2026-10-23/index.html'), 'utf8'), 'og:image')).toEqual([IMAGE_DU_SITE]);
    expect(etatDe(sortie).pages['/matchs/brest-nice-2026-10-23/partage.jpg']).toBeUndefined();

    // Le texte réparé : la vraie page revient, avec une image neuve.
    await passer(sortie, '2026-10-21T11:00:00Z', { contenu: { ...contenu, publies: faux.publies } });
    expect(existsSync(path.join(sortie, 'matchs/psg-ol-2026-10-25/partage.jpg'))).toBe(true);
    expect(meta(readFileSync(path.join(sortie, 'matchs/psg-ol-2026-10-25/index.html'), 'utf8'), 'og:image')).toEqual([`${ORIGINE}/matchs/psg-ol-2026-10-25/partage.jpg?v=${etatDe(sortie).pages['/matchs/psg-ol-2026-10-25/partage.jpg'].empreinte.slice(0, 10)}`]);
  });

  // Le passage du premier format (partage.png) au second. 22 décembre 2026 : une ancienne image est dans des liens déjà envoyés ;
  // elle garde son adresse tant que sa page est là. Sauf une image faite pour une page qui nommait un bar : il a pu partir.
  test('un ancien partage.png reste, tel quel, tant que sa page est là, sauf si sa page nommait un bar ; il part avec elle ; une page gardée garde l’ancienne image qu’elle annonce', async () => {
    const sortie = dossierVide();
    await passer(sortie, '2026-10-21T08:00:00Z');
    // Un site d’avant, fait à la main : les pages qui avaient une image (un match, une ville, un bar, « Ce soir », l’affiche
    // de la semaine) annoncent leur partage.png, que l’état et le disque ont ; les autres (la semaine, l’agenda, un club, un
    // arrondissement…), l’image générale. Aucun .jpg.
    const etat = etatDe(sortie);
    const toutes = images(sortie);
    expect(toutes).toEqual(expect.arrayContaining(['/ce-soir/partage.jpg', '/agenda/partage.jpg', '/matchs/partage.jpg']));
    const avaitUneImage = (chemin) => /^\/(?:ce-soir|bar\/[^/]+|matchs\/[^/]+|regarder-le-match\/[^/]+)\/partage\.jpg$/.test(chemin);
    const anciennes = toutes.filter(avaitUneImage);
    expect(anciennes.length).toBeGreaterThan(15);
    expect(toutes.length - anciennes.length).toBeGreaterThan(20);
    const enPng = (texte) => texte.replaceAll('partage.jpg', 'partage.png');
    for (const chemin of toutes) {
      rmSync(path.join(sortie, chemin));
      const page = path.join(sortie, chemin.replace(/partage\.jpg$/, 'index.html'));
      const html = readFileSync(page, 'utf8');
      if (avaitUneImage(chemin)) {
        writeFileSync(path.join(sortie, enPng(chemin)), Buffer.from(`ancienne image ${chemin}`));
        writeFileSync(page, enPng(html));
      } else {
        writeFileSync(page, html.replace(/https:\/\/baromatch\.fr[^"]*partage\.jpg\?v=[\w-]+/g, IMAGE_DU_SITE));
        delete etat.pages[chemin];
      }
    }
    writeFileSync(path.join(sortie, 'regarder-le-match/etat.json'), enPng(JSON.stringify(etat)));
    const pngs = () => readdirSync(sortie, { recursive: true }).filter((f) => /partage\.png$/.test(f)).sort();
    expect(pngs()).toHaveLength(anciennes.length);

    // Celles des pages qui ne nommaient aucun bar : un match, une ville, l’affiche de la semaine.
    const sansBar = anciennes.filter((c) => !etat.pages[c.replace(/partage\.jpg$/, '')].bars.length).map((c) => enPng(c).slice(1)).sort();
    expect(sansBar).toEqual(expect.arrayContaining(['matchs/affiche/partage.png', 'matchs/lille-lens-2026-10-26/partage.png', 'regarder-le-match/marseille/partage.png']));
    expect(sansBar.length).toBeLessThan(anciennes.length);
    const telleQuelle = (png) => readFileSync(path.join(sortie, png), 'utf8') === `ancienne image /${png.replace(/\.png$/, '.jpg')}`;

    // Le passage suivant, où un texte faux fait refuser chaque page de match : Brest – Nice garde sa version d’avant, avec
    // l’ancienne image qu’elle annonce ; les images des pages sans bar restent, à côté de la nouvelle affiche de leur page ; toutes
    // les autres images d’avant sont parties.
    const faux = structuredClone(contenu);
    faux.textes.match.titreBars = 'Les bars qui le diffusent !';
    const premier = await passer(sortie, '2026-10-21T09:00:00Z', { contenu: faux });
    const gardees = pngs();
    expect(gardees).toContain('matchs/brest-nice-2026-10-23/partage.png');
    expect(gardees).toEqual(expect.arrayContaining(sansBar));
    for (const png of gardees) {
      const page = readFileSync(path.join(sortie, png.replace(/partage\.png$/, 'index.html')), 'utf8');
      const annoncee = meta(page, 'og:image')[0];
      // Une page refusée annonce encore son ancienne image ; une page refaite annonce la nouvelle, et l’ancienne n’est là que si sa
      // page ne nommait aucun bar.
      if (!annoncee.includes(`/${png}?v=`)) {
        expect(annoncee, png).toContain(`/${png.replace(/\.png$/, '.jpg')}?v=`);
        expect(sansBar, png).toContain(png);
      }
      expect(telleQuelle(png), `${png} : ses octets d’avant`).toBe(true);
      expect(etatDe(sortie).pages[`/${png}`], png).toMatchObject({ type: 'partage' });
    }
    expect(premier.supprimees).toEqual(expect.arrayContaining(['/regarder-le-match/paris/partage.png', '/ce-soir/partage.png']));
    expect(existsSync(path.join(sortie, 'regarder-le-match/paris/partage.jpg'))).toBe(true);
    expect(meta(readFileSync(path.join(sortie, 'regarder-le-match/paris/index.html'), 'utf8'), 'og:image')[0]).toMatch(/\/partage\.jpg\?v=/);

    // Le texte réparé : il ne reste que les anciennes images des pages sans bar, sur le disque comme dans l’état, telles quelles ;
    // aucune page ne les annonce plus ; chaque affiche annoncée est là, et l’état connaît chacune.
    await passer(sortie, '2026-10-21T10:00:00Z');
    expect(pngs()).toEqual(sansBar);
    expect(sansBar.filter((png) => !telleQuelle(png))).toEqual([]);
    expect(Object.keys(etatDe(sortie).pages).filter((c) => c.endsWith('partage.png')).map((c) => c.slice(1)).sort()).toEqual(sansBar);
    for (const chemin of images(sortie)) {
      expect(etatDe(sortie).pages[chemin], chemin).toMatchObject({ type: 'partage', indexable: false });
      expect(meta(readFileSync(path.join(sortie, chemin.replace(/partage\.jpg$/, 'index.html')), 'utf8'), 'og:image')[0], chemin).toContain(`${chemin}?v=`);
    }
    expect(images(sortie)).toEqual(toutes);
    // Un passage de plus n’écrit rien, et ne supprime rien.
    expect(await passer(sortie, '2026-10-21T10:00:00Z')).toMatchObject({ ecrits: [], supprimees: [] });
    // 31 jours après le match : sa page s’en va, son ancienne image avec elle ; celle d’une ville reste.
    await passer(sortie, '2026-11-27T08:00:00Z', { accepterLesSuppressions: true });
    expect(existsSync(path.join(sortie, 'matchs/lille-lens-2026-10-26'))).toBe(false);
    expect(pngs()).not.toContain('matchs/lille-lens-2026-10-26/partage.png');
    expect(pngs()).toContain('regarder-le-match/marseille/partage.png');
    expect(etatDe(sortie).pages['/matchs/lille-lens-2026-10-26/partage.png']).toBeUndefined();
  });

  test('sans le rendu des images : l’image générale du site et un avertissement ; exigé (l’Action), rien n’est écrit', async () => {
    const sortie = dossierVide();
    const journal = [];
    await passer(sortie, '2026-10-21T08:00:00Z');
    expect(images(sortie).length).toBeGreaterThan(10);
    // Sans le rendu, les images partent et chaque page reprend l’image générale du site.
    await passer(sortie, '2026-10-21T08:00:00Z', { rendu: null, journal: (ligne) => journal.push(ligne) });
    expect(journal.filter((l) => /images de partage/.test(l))).toEqual([expect.stringMatching(/^avertissement : images de partage : .* chaque page garde l’image générale du site\.$/)]);
    expect(images(sortie)).toEqual([]);
    const html = readFileSync(path.join(sortie, 'matchs/psg-ol-2026-10-25/index.html'), 'utf8');
    expect(meta(html, 'og:image')).toEqual([IMAGE_DU_SITE]);
    expect(meta(html, 'twitter:image')).toEqual([IMAGE_DU_SITE]);
    // Le bloc « Partager » reste : il ne dépend pas de l’image.
    expect(html).toContain('class="partage"');
    // L’affiche de la semaine aussi : l’image générale du site, et plus de partage.jpg à côté d’elle.
    const affiche = readFileSync(path.join(sortie, 'matchs/affiche/index.html'), 'utf8');
    expect(meta(affiche, 'og:image')).toEqual([IMAGE_DU_SITE]);
    expect(meta(affiche, 'twitter:image')).toEqual([IMAGE_DU_SITE]);
    expect(existsSync(path.join(sortie, 'matchs/affiche/partage.jpg'))).toBe(false);

    const vide = dossierVide();
    await expect(passer(vide, '2026-10-21T08:00:00Z', { rendu: null, images: 'exiger' })).rejects.toThrow(/Images de partage exigées, rien n’est écrit/);
    expect(readdirSync(vide)).toEqual([]);
  });

  test('la bibliothèque du rendu : une version exacte, dans son dossier, que seule l’Action installe', () => {
    const paquet = JSON.parse(readFileSync(path.join(racine, 'generateur/images/package.json'), 'utf8'));
    const verrou = JSON.parse(readFileSync(path.join(racine, 'generateur/images/package-lock.json'), 'utf8'));
    // Avec lui, l’encodeur des QR codes des affiches (generateur/qr.mjs, tests/affiche.spec.mjs).
    expect(Object.keys(paquet.dependencies)).toEqual(['@resvg/resvg-js', 'qrcode-generator']);
    expect(paquet.dependencies['@resvg/resvg-js']).toMatch(/^\d+\.\d+\.\d+$/);
    expect(verrou.packages['node_modules/@resvg/resvg-js'].version).toBe(paquet.dependencies['@resvg/resvg-js']);
    expect(verrou.packages['node_modules/@resvg/resvg-js'].integrity).toMatch(/^sha512-/);
    const racineDuSite = JSON.parse(readFileSync(path.join(racine, 'package.json'), 'utf8'));
    expect(JSON.stringify(racineDuSite)).not.toContain('resvg');
    // L’encodeur JPEG et les plaques sont au dépôt : rien d’autre à installer.
    expect(readdirSync(path.join(racine, 'generateur/images/plaques')).filter((f) => f.endsWith('.jpg')).sort()).toEqual(['plaque-deux.jpg', 'plaque-feuille.jpg', 'plaque-paris.jpg', 'plaque-presse.jpg', 'plaque-trois.jpg', 'plaque-un.jpg']);
    // Les polices du rendu, avec leur licence (OFL, celle de la police du site).
    expect(readdirSync(path.join(racine, 'generateur/images/polices')).sort()).toEqual(['LICENSE-OFL.txt', 'bricolage-grotesque-texte.ttf', 'bricolage-grotesque-titre.ttf']);
    expect(readFileSync(path.join(racine, 'generateur/images/polices/LICENSE-OFL.txt'), 'utf8')).toBe(readFileSync(path.join(racine, 'fonts/LICENSE-OFL.txt'), 'utf8'));
  });
});

// ---------- Le bloc « Partager », dans le navigateur ----------

test('le contrôle des pages : partage.js, et lui seul, tel quel', async () => {
  const site = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: Date.parse('2026-10-23T08:00:00Z'), racine, contenu });
  const p = site.pages.find((x) => x.chemin === '/matchs/psg-ol-2026-10-25/');
  expect(p.contenu.split(SCRIPT_DU_PARTAGE)).toHaveLength(2);
  expect(controlerLaPage(p)).toEqual([]);
  for (const autre of ['<script src="/partage.js"></script>', '<script src="/autre.js" defer></script>', '<script src="https://exemple.fr/partage.js" defer></script>', '<script>alert(1)</script>']) {
    expect(controlerLaPage({ ...p, contenu: p.contenu.replace(SCRIPT_DU_PARTAGE, autre) }).join(), autre).toMatch(/un script autre que les données structurées, le partage, les places, le décompte ou la mesure d’audience/);
  }
  // La semaine n’a pas de bloc « Partager », donc pas de script (sauf /mesure.js, si marque.json active la mesure).
  expect(site.pages.find((x) => x.chemin === '/matchs/').contenu.match(/<script src="[^"]*"/g) ?? []).toEqual(mesureDuSite().active ? ['<script src="/mesure.js"'] : []);
});

const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => {
    const { port } = sonde.address();
    sonde.close(() => resoudre(port));
  });
});

test.describe('le bloc « Partager »', () => {
  let serveur;
  test.beforeAll(async () => {
    const dossier = dossierVide();
    await construireLeSiteDExemple(dossier);
    serveur = await demarrerServeur(await portLibre(), -1, { dossier });
  });
  test.afterAll(async () => { await serveur?.arreter(); });

  const MATCH = '/matchs/psg-ol-2026-10-25/';
  const canonique = (chemin) => `${ORIGINE}${chemin}`;
  const ouvrir = async (onglet, chemin = MATCH) => {
    await onglet.goto(`${serveur.adresse}${chemin}`);
    return {
      natif: onglet.locator('.partage__natif'),
      whatsapp: onglet.locator('.partage__whatsapp'),
      copier: onglet.locator('.partage__copier'),
      lien: onglet.locator('.partage__lien'),
      statut: onglet.locator('.partage__statut'),
    };
  };
  // Le bouton du téléphone, simulé : chaque partage est noté ; « refus » le fait échouer avec cette erreur.
  const avecLeBoutonDuTelephone = (onglet, refus = null) => onglet.addInitScript((nom) => {
    window.__partages = [];
    Object.defineProperty(Navigator.prototype, 'share', {
      configurable: true,
      value: async (donnees) => {
        window.__partages.push(donnees);
        if (nom) throw new DOMException('refus', nom);
      },
    });
  }, refus);
  const sansLeBoutonDuTelephone = (onglet, { copieRefusee = false } = {}) => onglet.addInitScript((refusee) => {
    delete Navigator.prototype.share;
    window.__copies = [];
    Object.defineProperty(Navigator.prototype, 'clipboard', {
      configurable: true,
      get: () => ({ writeText: async (texte) => { if (refusee) throw new DOMException('refus', 'NotAllowedError'); window.__copies.push(texte); } }),
    });
  }, copieRefusee);

  // Ce qu’on envoie : un match à venir et « Ce soir » posent la question aux amis ; les autres pages envoient leur titre.
  const QUESTION = 'On le regarde où ? PSG – OL, dimanche 25 octobre à 20:45.';
  const enClair = (texte) => texte.replace(/\u00A0/g, ' ');
  const envoiDe = async (whatsapp) => enClair(new URL(await whatsapp.getAttribute('href')).searchParams.get('text'));
  for (const [chemin, question] of [[MATCH, QUESTION], ['/ce-soir/', 'On regarde quoi ce soir ?'], ['/regarder-le-match/paris/', null], ['/bar/le-zinc-des-amis-paris-11/', null]]) {
    test(`${chemin} : sans JavaScript, WhatsApp (${question ? 'la question' : 'le titre'} et l’adresse canonique) et l’adresse en lien`, async ({ browser }) => {
      const contexte = await browser.newContext({ javaScriptEnabled: false });
      const onglet = await contexte.newPage();
      const { natif, whatsapp, copier, lien } = await ouvrir(onglet, chemin);
      expect(await onglet.locator('link[rel="canonical"]').getAttribute('href')).toBe(canonique(chemin));
      await expect(whatsapp).toBeVisible();
      await expect(whatsapp).toHaveText('Envoyer sur WhatsApp');
      expect(await whatsapp.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\?text=[^&]+$/);
      expect(await envoiDe(whatsapp)).toBe(`${question ?? enClair(await onglet.title())} ${canonique(chemin)}`);
      await expect(lien).toBeVisible();
      expect(await lien.getAttribute('href')).toBe(canonique(chemin));
      await expect(natif).toBeHidden();
      await expect(copier).toBeHidden();
      // Aucun paramètre de suivi, nulle part dans le bloc : chaque adresse du site y est l’adresse canonique, telle quelle.
      const bloc = decodeURIComponent(await onglet.locator('.partage').evaluate((e) => e.outerHTML));
      expect(bloc).not.toMatch(/utm_|[?&](?:ref|source|fbclid|gclid)=/i);
      expect([...new Set([...bloc.matchAll(/https:\/\/baromatch\.fr[^\s"<]*/g)].map((m) => m[0]))]).toEqual([canonique(chemin)]);
      await contexte.close();
    });
  }

  test('avec le bouton du téléphone : « Partager », au clavier, avec le titre et l’adresse canonique ; dessous, « Copier le lien »', async ({ page: onglet }) => {
    await avecLeBoutonDuTelephone(onglet);
    const { natif, whatsapp, copier, lien } = await ouvrir(onglet);
    await expect(natif).toBeVisible();
    await expect(natif).toHaveText('Partager');
    await expect(whatsapp).toBeHidden();
    await expect(copier).toBeVisible();
    await expect(lien).toBeHidden();
    await natif.focus();
    await onglet.keyboard.press('Enter');
    // La question part avec le titre et l’adresse ; une page sans question (Paris) envoie son titre et son adresse, rien d’autre.
    const partages = async () => (await onglet.evaluate(() => window.__partages)).map((p) => ({ ...p, ...(p.text && { text: enClair(p.text) }) }));
    await expect.poll(partages).toEqual([{ title: (await onglet.title()), text: QUESTION, url: canonique(MATCH) }]);
    const paris = await ouvrir(onglet, '/regarder-le-match/paris/');
    await paris.natif.click();
    await expect.poll(partages).toEqual([{ title: (await onglet.title()), url: canonique('/regarder-le-match/paris/') }]);
  });

  test('fermé sans partager : rien ne change ; refusé par le navigateur : WhatsApp et « Copier le lien »', async ({ browser }) => {
    for (const [refus, attendu] of [['AbortError', 'natif'], ['NotAllowedError', 'autres']]) {
      const contexte = await browser.newContext();
      const onglet = await contexte.newPage();
      await avecLeBoutonDuTelephone(onglet, refus);
      const { natif, whatsapp, copier } = await ouvrir(onglet);
      await natif.click();
      await expect.poll(() => onglet.evaluate(() => window.__partages.length)).toBe(1);
      if (attendu === 'natif') {
        await expect(natif).toBeVisible();
        await expect(whatsapp).toBeHidden();
      } else {
        await expect(natif).toBeHidden();
        await expect(whatsapp).toBeVisible();
        await expect(copier).toBeVisible();
      }
      await contexte.close();
    }
  });

  test('sans le bouton du téléphone : WhatsApp et « Copier le lien », qui copie l’adresse canonique et le dit', async ({ page: onglet }) => {
    await sansLeBoutonDuTelephone(onglet);
    const { natif, whatsapp, copier, lien, statut } = await ouvrir(onglet);
    await expect(natif).toBeHidden();
    await expect(whatsapp).toBeVisible();
    await expect(copier).toBeVisible();
    await expect(lien).toBeHidden();
    await expect(statut).toHaveAttribute('aria-live', 'polite');
    await expect(statut).toHaveAttribute('role', 'status');
    await copier.focus();
    await onglet.keyboard.press('Enter');
    await expect(statut).toHaveText('Lien copié.');
    expect(await onglet.evaluate(() => window.__copies)).toEqual([canonique(MATCH)]);
  });

  test('la copie refusée : l’adresse revient en lien, sous « Copier le lien » sans le recouvrir, et la page dit comment la copier', async ({ page: onglet }) => {
    await sansLeBoutonDuTelephone(onglet, { copieRefusee: true });
    const { copier, lien, statut } = await ouvrir(onglet);
    await copier.click();
    await expect(statut).toHaveText('Copie impossible : appuie longtemps sur le lien pour le copier.'.replace(' :', ' :'));
    await expect(lien).toBeVisible();
    await expect(copier).toBeVisible();
    const [boiteDuBouton, boiteDuLien] = [await copier.boundingBox(), await lien.boundingBox()];
    expect(boiteDuLien.y).toBeGreaterThanOrEqual(boiteDuBouton.y + boiteDuBouton.height);
  });

  // Un navigateur qui ne connaît pas :has() (Firefox avant la 121, Safari avant la 15.4) jette toute règle qui l’emploie : chaque
  // feuille de la page est servie sans elles. La copie refusée garde l’adresse sous « Copier le lien », sans le recouvrir.
  test('sans :has() (un navigateur plus ancien) : la copie refusée, l’adresse toujours sous « Copier le lien »', async ({ page: onglet }) => {
    const servies = [];
    await onglet.route('**/*.css', async (route) => {
      const reponse = await route.fetch();
      const feuille = await reponse.text();
      const sansHas = feuille.replace(/[^{}]*:has\([^{}]*\{[^{}]*\}/g, '');
      servies.push([new URL(route.request().url()).pathname, feuille.length - sansHas.length]);
      await route.fulfill({ response: reponse, body: sansHas });
    });
    await sansLeBoutonDuTelephone(onglet, { copieRefusee: true });
    const { copier, lien, statut } = await ouvrir(onglet);
    // La feuille du bloc est du nombre, et des règles ont bien été retirées.
    expect(servies.map(([feuille]) => feuille)).toContain('/programme.css');
    expect(servies.reduce((somme, [, retire]) => somme + retire, 0)).toBeGreaterThan(0);
    await copier.click();
    await expect(statut).not.toBeEmpty();
    await expect(lien).toBeVisible();
    await expect(copier).toBeVisible();
    const [boiteDuBouton, boiteDuLien] = [await copier.boundingBox(), await lien.boundingBox()];
    expect(boiteDuLien.y).toBeGreaterThanOrEqual(boiteDuBouton.y + boiteDuBouton.height);
  });

  // Le bloc a la même taille avant et après partage.js : deux rangées (le partage, puis la copie ou le lien), chacune
  // avec ses deux possibles, l’un caché mais à sa place. Quand le script arrive après le premier affichage, rien ne bouge
  // (aucun décalage hors réponse à un geste, ni la hauteur du bloc, ni ce qui le suit), à toute taille de texte ; avant
  // lui, WhatsApp et l’adresse ; après lui, les bons boutons, et seulement eux. Les quatre cas (le bouton du téléphone,
  // le presse-papiers, l’un, l’autre, aucun ; tests/outils/partage-tard.mjs), à 320, 390, 412 et 1280 px, le texte à
  // 100, 125, 150 et 200 %, sur chaque sorte de page qui a ce bloc : un match, une ville, un bar, « Ce soir », un match
  // et Paris en anglais.
  const PAGES_DU_BLOC = [MATCH, '/regarder-le-match/paris/', '/bar/le-zinc-des-amis-paris-11/', '/ce-soir/', '/en/matches/psg-ol-2026-10-25/', '/en/'];
  for (const chemin of PAGES_DU_BLOC) {
    for (const cas of CAS_DU_PARTAGE) {
      test(`${chemin}, partage.js en retard, ${cas.nom} : rien ne bouge à 320, 390, 412 et 1280 px, le texte de 100 à 200 %, et les bons boutons se montrent`, async ({ browser }) => {
        const attendu = { decalages: 0, bouge: { hauteur: 0, dessous: 0 }, avant: SANS_LE_SCRIPT, apres: montresAttendus(cas) };
        for (const largeur of [320, 390, 412, 1280]) {
          for (const texte of [100, 125, 150, 200]) {
            const { auChargement, ...vu } = await partageArriveTard(browser, `${serveur.adresse}${chemin}`, { largeur, texte, cas });
            expect(vu, `${largeur} px, texte à ${texte} %`).toEqual(attendu);
            // Avant partage.js, la page se peint pendant qu’elle se lit : sur une machine lente, le logo de l’en-tête bouge parfois de
            // 9 px (0,0003) quand le menu arrive après lui. Rien de plus.
            expect(auChargement, `${largeur} px, texte à ${texte} %, avant partage.js`).toBeLessThan(0.001);
          }
        }
      });
    }
  }

  // Le jour d’une fusion, en attendant que l’Action réécrive les pages (quelques minutes ; des heures si les listes de l’appli ne
  // répondent pas), et pour une page refusée dont la version précédente reste en ligne (refus.mjs, 24 heures au plus) : une page
  // d’avant, avec ses feuilles à elle (styles.css et regarder.css, toujours servies), reçoit les feuilles et le partage.js
  // d’aujourd’hui. Deux versions d’avant : celle du premier passage (la classe jour, les deux places du bloc) et celle des
  // gabarits de nuit (<html> sans classe, les quatre possibles côte à côte). Leur bloc reste juste : sans JavaScript, WhatsApp et
  // l’adresse ; avec, les bons boutons et seulement eux, l’un sous l’autre. (Avant la correction, « Partager » et « Copier le
  // lien », cachés par leur attribut hidden, se montraient tous les quatre, sans JavaScript aussi.)
  const avecSesFeuilles = (html) => html.replace(/<link rel="stylesheet" href="\/(?!styles\.css)[\w-]+\.css">\n/g, '').replace('<link rel="stylesheet" href="/styles.css">\n', '$&<link rel="stylesheet" href="/regarder.css">\n');
  const VERSIONS_D_AVANT = [
    { nom: 'par le premier passage', classe: 'jour', places: 2, ecrire: (html) => avecSesFeuilles(html).replace(/<html lang="(fr|en)"[^>]*>/, '<html lang="$1" class="jour">') },
    {
      nom: 'par les gabarits de nuit', classe: '', places: 0,
      ecrire: (html) => avecSesFeuilles(html).replace(/<html lang="(fr|en)"[^>]*>/, '<html lang="$1">')
        .replace(/\n {2}<span class="partage__place">\n((?: {4}.*\n)+?) {2}<\/span>/g, (_, dedans) => `\n${dedans.replace(/^ {4}/gm, '  ').replace(/\n$/, '')}`),
    },
  ];
  for (const chemin of [MATCH, '/regarder-le-match/paris/', '/en/']) {
    for (const version of VERSIONS_D_AVANT) {
      test(`${chemin} écrite ${version.nom}, servie avec les feuilles d’aujourd’hui : sans JavaScript, WhatsApp et l’adresse ; avec, les bons boutons, l’un sous l’autre`, async ({ browser }) => {
        for (const cas of [null, ...CAS_DU_PARTAGE]) {
          const contexte = await browser.newContext({ javaScriptEnabled: Boolean(cas) });
          const onglet = await contexte.newPage();
          if (cas) await poserLeCas(onglet, cas);
          await onglet.route(`${serveur.adresse}${chemin}`, async (route) => {
            const reponse = await route.fetch();
            await route.fulfill({ response: reponse, body: version.ecrire(await reponse.text()) });
          });
          await onglet.goto(`${serveur.adresse}${chemin}`, { waitUntil: 'load' });
          const nom = cas ? cas.nom : 'sans JavaScript';
          // La page est bien celle d’avant : sa classe, ses deux feuilles, ses places ou non, ses quatre possibles.
          expect(await onglet.evaluate(() => [
            document.documentElement.className,
            [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href')).join(' '),
            document.querySelectorAll('.partage__place').length,
            document.querySelectorAll('.partage :is(.partage__natif, .partage__whatsapp, .partage__copier, .partage__lien)').length,
          ]), nom).toEqual([version.classe, '/styles.css /regarder.css', version.places, 4]);
          expect(await lireCeQuiSeMontre(onglet), nom).toEqual(cas ? montresAttendus(cas) : SANS_LE_SCRIPT);
          const [haut, bas] = await onglet.locator('.partage a, .partage button').evaluateAll((elements) => elements
            .filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.getBoundingClientRect().toJSON()));
          expect(bas.top, nom).toBeGreaterThanOrEqual(haut.bottom);
          await contexte.close();
        }
      });
    }
  }

  // Le bloc au texte agrandi, de 320 à 1280 px (tous les 10 px), le texte à 100, 125, 150 et 200 % (le réglage du
  // navigateur, comme tests/texte-agrandi.spec.mjs), la police arrivée. Ses états sont posés comme partage.js les pose
  // (l’attribut hidden de chaque possible ; partage.js retenu) : avant lui ou sans JavaScript, chacun de ses quatre
  // choix, et la copie refusée (l’adresse revenue sous « Copier le lien »). Dans chacun : la page ne défile pas de côté,
  // le bloc reste dans sa colonne et chaque possible montré dans le bloc, chaque bouton garde 44 × 44 px au moins et
  // tout son texte (l’adresse, sur une ligne, peut finir par « … »), rien ne se recouvre. Et chaque choix de partage.js
  // garde la hauteur du bloc et le haut de ce qui le suit : rien ne bouge quand il arrive, à toute largeur et à toute
  // taille de texte (les vrais décalages, partage.js arrivé tard, sont comptés plus haut).
  const ETATS_DU_BLOC = [
    { nom: 'avant partage.js', montres: SANS_LE_SCRIPT },
    ...CAS_DU_PARTAGE.map((cas) => ({ nom: cas.nom, montres: montresAttendus(cas), choix: true })),
    { nom: 'la copie refusée, avec le bouton du téléphone', montres: { natif: true, whatsapp: false, copier: true, lien: true } },
    { nom: 'la copie refusée, sans le bouton du téléphone', montres: { natif: false, whatsapp: true, copier: true, lien: true } },
  ];
  const mesurerLeBlocAgrandi = (onglet, etats) => onglet.evaluate((liste) => {
    const bloc = document.querySelector('.partage');
    const possibles = ['natif', 'whatsapp', 'copier', 'lien'].map((nom) => [nom, bloc.querySelector(`.partage__${nom}`)]);
    const arrondi = (n) => Math.round(n * 100) / 100;
    const problemes = [];
    let mesures = 0;
    for (const texte of [100, 125, 150, 200]) {
      document.documentElement.style.fontSize = `${texte}%`;
      let avant = null;
      for (const etat of liste) {
        for (const [nom, e] of possibles) e.hidden = !etat.montres[nom];
        const dire = (probleme) => problemes.push(`texte à ${texte} %, ${etat.nom} : ${probleme}`);
        const ecran = document.documentElement.clientWidth;
        const colonne = bloc.parentElement.getBoundingClientRect();
        const b = bloc.getBoundingClientRect();
        if (document.documentElement.scrollWidth > ecran) dire(`la page défile de côté (${document.documentElement.scrollWidth} px pour ${ecran})`);
        if (b.left < colonne.left - 0.5 || b.right > Math.min(colonne.right, ecran) + 0.5) dire(`le bloc sort de sa colonne (${arrondi(b.left)} à ${arrondi(b.right)} px, la colonne de ${arrondi(colonne.left)} à ${arrondi(colonne.right)} px)`);
        const vus = possibles.filter(([, e]) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
        const montres = Object.fromEntries(possibles.map(([nom, e]) => [nom, vus.some(([, v]) => v === e)]));
        if (JSON.stringify(montres) !== JSON.stringify(etat.montres)) dire(`se montrent ${JSON.stringify(montres)}`);
        for (const [nom, e] of vus) {
          const r = e.getBoundingClientRect();
          if (r.left < b.left - 0.5 || r.right > b.right + 0.5) dire(`${nom} sort du bloc (${arrondi(r.left)} à ${arrondi(r.right)} px)`);
          if (r.width < 44 || r.height < 44) dire(`${nom} mesure ${arrondi(r.width)} × ${arrondi(r.height)} px`);
          if (nom !== 'lien' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) dire(`le texte de ${nom} sort de sa capsule (${e.scrollWidth} × ${e.scrollHeight} px dans ${e.clientWidth} × ${e.clientHeight})`);
        }
        for (const [i, [nom, e]] of vus.entries()) {
          for (const [autre, f] of vus.slice(i + 1)) {
            const [r, s] = [e.getBoundingClientRect(), f.getBoundingClientRect()];
            if (Math.min(r.right, s.right) - Math.max(r.left, s.left) > 0.5 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 0.5) dire(`${nom} et ${autre} se recouvrent`);
          }
        }
        const place = { hauteur: arrondi(b.height), dessous: arrondi((bloc.nextElementSibling?.getBoundingClientRect().top ?? b.bottom) + window.scrollY) };
        if (!avant) avant = place;
        else if (etat.choix && JSON.stringify(place) !== JSON.stringify(avant)) dire(`le bloc bouge : ${JSON.stringify(avant)} avant partage.js, ${JSON.stringify(place)} après`);
        mesures += 1;
      }
    }
    document.documentElement.style.fontSize = '';
    for (const [nom, e] of possibles) e.hidden = !liste[0].montres[nom];
    return { problemes, mesures };
  }, etats);
  for (const chemin of PAGES_DU_BLOC) {
    test(`${chemin}, le texte de 100 à 200 %, de 320 à 1280 px : le bloc reste dans sa colonne, ses boutons gardent 44 px et leur texte, et rien ne bouge quand partage.js choisit`, async ({ page: onglet }) => {
      await onglet.route('**/partage.js', (route) => route.abort());
      await onglet.setViewportSize({ width: 320, height: 800 });
      await onglet.goto(`${serveur.adresse}${chemin}`);
      await onglet.evaluate(() => document.fonts.ready);
      expect(await lireCeQuiSeMontre(onglet)).toEqual(SANS_LE_SCRIPT);
      const problemes = [];
      let mesures = 0;
      for (let largeur = 320; largeur <= 1280; largeur += 10) {
        await onglet.setViewportSize({ width: largeur, height: 800 });
        const lu = await mesurerLeBlocAgrandi(onglet, ETATS_DU_BLOC);
        problemes.push(...lu.problemes.map((p) => `${largeur} px, ${p}`));
        mesures += lu.mesures;
      }
      expect(mesures).toBe(97 * 4 * ETATS_DU_BLOC.length);
      expect({ problemes: problemes.length, premiers: problemes.slice(0, 20) }).toEqual({ problemes: 0, premiers: [] });
    });
  }

  test('des cibles de 44 px, sans animation, à 360 px comme au bureau', async ({ browser }) => {
    for (const largeur of [360, 1280]) {
      const contexte = await browser.newContext({ javaScriptEnabled: false, viewport: { width: largeur, height: 800 }, reducedMotion: 'reduce' });
      const onglet = await contexte.newPage();
      await ouvrir(onglet);
      const tailles = await onglet.locator('.partage a, .partage button').evaluateAll((elements) => elements
        .filter((e) => !e.hidden).map((e) => ({ texte: e.textContent.trim(), hauteur: Math.round(e.getBoundingClientRect().height), largeur: Math.round(e.getBoundingClientRect().width) })));
      expect(tailles.length).toBe(2);
      expect(tailles.filter((t) => t.hauteur < 44 || t.largeur < 44)).toEqual([]);
      const mouvements = await onglet.locator('.partage, .partage *').evaluateAll((elements) => elements
        .map((e) => getComputedStyle(e)).filter((s) => s.transitionDuration !== '0s' || s.animationName !== 'none').length);
      expect(mouvements).toBe(0);
      await contexte.close();
    }
  });
});

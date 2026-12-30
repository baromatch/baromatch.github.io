// La feuille à laisser au patron d’un bar (/matchs/affiche/pour-le-patron/ : generateur/feuille-du-patron.mjs, la
// troisième entrée du moteur des affiches, affiche.css). Une page utilitaire, comme l’affiche d’un bar : noindex, hors du
// plan du site, écrite seulement avec l’encodeur des QR codes. Sur la feuille : le titre, quatre lignes que les pages
// publiées disent déjà (vérifié ici, phrase par phrase), la ligne « Où on en est » liée à l’état de l’appli
// (marque.json), et un QR code vers le formulaire de la page des bars, sans paramètre de suivi (comparé à la matrice de
// l’encodeur, puis lu par jsQR sur la matrice et sur la capture de la page). Rien sur l’alcool, aucun « ! ».
// À l’impression : seulement la feuille, papier blanc, encre noire ; en A4, deux feuilles l’une au-dessus de l’autre
// (une seule page) ; en A5, une seule.
// À l’écran, depuis le 22 décembre 2026 : la table sous la lampe, comme l’affiche de la semaine (les mêmes pièces) ; un
// bouton ambre, « Imprimer la feuille » (absent sans script), et la page qui sort de l’imprimante posée sur le bois : en A4,
// deux feuilles et leur coupe ; en A5, une seule. À l’ordinateur, à ses vraies proportions, et chaque ligne où l’imprimante
// la met (mesuré ici, élément par élément). Puis le programme : « Comment faire », et ce qui aide celui qui la laisse, chaque
// ligne déjà dite par la page où elle mène (vérifié ici aussi).
// Le scénario inventé (tests/donnees/scenario.json), lu à l’heure du vendredi 23 octobre 2026, 10 h à Paris.
import { test, expect } from '@playwright/test';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import jsQR from 'jsqr';
import { violationsAxe } from './outils/axe.mjs';
import { racine } from './outils/environnement.mjs';
import { MARQUE } from './outils/marque.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple, contenuDuScenario, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { TEXTES_DE_LA_FEUILLE_DU_PATRON } from '../generateur/affiche.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { construire } from '../generateur/construire.mjs';
import { controlerLaPage, texteVisible } from '../generateur/controle.mjs';
import { MOTS_INTERDITS } from '../generateur/donnees.mjs';
import { estPermis, fichierDuChemin } from '../generateur/etat.mjs';
import { ADRESSE_DU_QR_DU_PATRON } from '../generateur/feuille-du-patron.mjs';
import { baliseDeLaMesure, mesureDuSite } from '../generateur/mesure.mjs';
import { chargerLeQr, MARGE_DU_QR } from '../generateur/qr.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { chargerLeVocabulaire, validerLaPage } from '../generateur/validateur.mjs';

const FEUILLE = '/matchs/affiche/pour-le-patron/';
const OUVERTE = '/matchs/affiche/';
const QR_ATTENDU = 'https://baromatch.fr/pour-les-bars.html#proposer';
const { qr } = chargerLeQr();
const contenu = contenuDuScenario();
// Le contenu du dépôt tel quel : aucun vrai bar publié.
const sansBarPublie = chargerLeContenu(racine);
const vocabulaire = chargerLeVocabulaire();
const SOURCE = `scenario:${SCENARIO}`;

// Le texte de la feuille, tel qu’il a été relu (les espaces insécables de la typographie française comprises).
const TITRE = 'Les soirs de match, ton bar sur Baromatch.';
const LIGNES = [
  'Sur l’appli Baromatch, les fans de foot trouveront un bar qui diffuse leur match et y garderont leur place.',
  'Tu choisis tes matchs et combien de places tu ouvres.',
  'Gratuit pour tes clients. Pour ton bar, gratuit pendant le lancement, sans engagement. Aucun paiement tant que tu n’as pas accepté un tarif, et tu arrêtes quand tu veux.',
  'Sur baromatch.fr, ton bar n’apparaît qu’avec ton accord écrit.',
];
const OU_EN_EST = 'Baromatch cherche ses premiers bars à Paris. L’appli tourne déjà en test sur iPhone et Android, bientôt sur les stores ; les fans ne réservent pas encore.';

const dossiers = [];
const dossierVide = () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'patron-'));
  dossiers.push(dossier);
  return dossier;
};
test.afterAll(() => { for (const dossier of dossiers) rmSync(dossier, { recursive: true, force: true }); });

const enMemoire = ({ avec = contenu, encodeur = qr } = {}) => construireEnMemoire({ source: SOURCE, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: avec, qr: encodeur });
const pageDe = (site, chemin) => {
  const p = site.pages.find((x) => x.chemin === chemin);
  expect(p, chemin).toBeTruthy();
  return p;
};
// La feuille (pas sa copie) : du début de la première .affiche--patron à celui de la copie.
const laFeuille = (html) => html.slice(html.indexOf('<div class="affiche affiche--patron">'), html.indexOf('<div class="affiche affiche--patron affiche--copie"'));
// Un dossier de sortie qui a ce qu’il faut au générateur (l’accueil et le plan du site du dépôt).
const siteAvecLeDepot = () => {
  const sortie = dossierVide();
  writeFileSync(path.join(sortie, 'index.html'), readFileSync(path.join(racine, 'index.html')));
  writeFileSync(path.join(sortie, 'sitemap.xml'), readFileSync(path.join(racine, 'sitemap.xml')));
  return sortie;
};
// Les modules d’un QR code dessiné par svgDuQr, relus dans son SVG (marge comprise), et en pixels pour jsQR.
const matriceDuSvg = (svg) => {
  const cote = Number(svg.match(/viewBox="0 0 (\d+) \1"/)[1]);
  const lignes = Array.from({ length: cote }, () => Array(cote).fill('.'));
  for (const [, x, y, n] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) for (let i = 0; i < Number(n); i += 1) lignes[Number(y)][Number(x) + i] = 'X';
  return lignes.map((l) => l.join(''));
};
const sansMarge = (matrice) => matrice.slice(MARGE_DU_QR, -MARGE_DU_QR).map((l) => l.slice(MARGE_DU_QR, -MARGE_DU_QR));
const pixelsDe = (matrice) => {
  const k = 8;
  const largeur = matrice.length * k;
  const pixels = new Uint8ClampedArray(largeur * largeur * 4).fill(255);
  matrice.forEach((ligne, y) => [...ligne].forEach((module, x) => {
    if (module !== 'X') return;
    for (let dy = 0; dy < k; dy += 1) for (let dx = 0; dx < k; dx += 1) pixels.fill(0, ((y * k + dy) * largeur + x * k + dx) * 4, ((y * k + dy) * largeur + x * k + dx) * 4 + 3);
  }));
  return { pixels, largeur };
};
// Le texte d’une page fixe du dépôt, balises ôtées, espaces (insécables comprises) normalisées.
const texteDuDepot = (fichier) => readFileSync(path.join(racine, fichier), 'utf8')
  .replace(/<(?:script|style)\b[\s\S]*?<\/(?:script|style)>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;| /g, ' ')
  .replace(/\s+/g, ' ');

// ---------- Dans le générateur ----------

test('la feuille : dans la liste blanche, noindex, hors du plan du site, contrôlée, sans formulaire, avec les pièces de l’affiche de la semaine et le seul script de son bouton', async () => {
  expect(qr, 'l’encodeur des QR codes (cd generateur/images && npm ci)').toBeTruthy();
  const site = await enMemoire({ avec: sansBarPublie });
  const p = pageDe(site, FEUILLE);
  expect(site.refusees.map((r) => r.chemin)).not.toContain(FEUILLE);
  expect(controlerLaPage(p)).toEqual([]);
  expect(validerLaPage(vocabulaire, p.contenu)).toEqual([]);
  expect(p).toMatchObject({ type: 'affiche-patron', cle: 'pour-le-patron', indexable: false, barsNommes: [] });
  expect(p.contenu).toContain('<meta name="robots" content="noindex">');
  expect(p.contenu).toContain('<title>Feuille à laisser au patron d’un bar</title>');
  // Le titre ne se coupe ni après « à », ni après « au ».
  expect(p.contenu.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(p.contenu).toContain('<h1 class="regarder-titre">La feuille à\u00a0laisser au\u00a0patron</h1>');
  // La même maison que l’affiche de la semaine : la même pièce, les mêmes feuilles de style dans le même ordre, le même haut de
  // table (le titre, une ligne, un bouton, le choix du papier) ; « p-patron » pour ce qu’elle seule a. Aucun style dans la page.
  const feuillesDeStyle = (html) => [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
  const soeur = pageDe(site, OUVERTE).contenu;
  expect(feuillesDeStyle(p.contenu)).toEqual(['/styles.css', '/carton.css', '/programme.css', '/affiche.css', '/affiche-table.css']);
  expect(feuillesDeStyle(soeur)).toEqual(feuillesDeStyle(p.contenu));
  expect(p.contenu).toContain('<body class="carton p-affiche p-patron">');
  expect(soeur).toContain('<body class="carton p-affiche">');
  expect(p.contenu).not.toMatch(/\sstyle=|<style\b/i);
  const hautDeTable = (html) => html.match(/<header class="regarder-tete atelier__tete">[\s\S]*?<\/header>/)[0];
  const charpente = (html) => [...hautDeTable(html).matchAll(/<(\/?[a-z0-9]+)(?: class="([^"]*)")?/g)].map((m) => `${m[1]}${m[2] ? `.${m[2]}` : ''}`);
  // L’affiche de la semaine a en plus son bloc « Partager » (30 décembre 2026) : elle seule circule, la feuille se laisse en main propre.
  const blocPartager = /<div class="partage"[\s\S]*?<\/div>/;
  expect(soeur).toMatch(blocPartager);
  expect(p.contenu).not.toMatch(blocPartager);
  expect(charpente(p.contenu)).toEqual(charpente(soeur.replace(blocPartager, '')));
  // Un seul bouton : « Imprimer la feuille ».
  expect(p.contenu.split('<main')[1].match(/<button\b[^>]*>[^<]*<\/button>/g)).toEqual(['<button type="button" class="scene__bouton" data-imprimer>Imprimer la feuille</button>']);
  // Le fil, en tête du programme : l’accueil, la semaine, l’affiche de la semaine, puis la feuille.
  expect(p.contenu).toMatch(/<div class="feuille feuille--double">\n<div class="feuille__tete">\n<nav class="regarder-fil" aria-label="Fil d’Ariane">/);
  expect(p.contenu).toContain(`<li><a href="${OUVERTE}">L’affiche de la semaine</a></li>
    <li aria-current="page">La feuille du patron</li>`);
  // Un seul script, celui du bouton (/imprimer.js, relu dans affiche.spec.mjs : il ouvre la fenêtre d’impression, et rien
  // d’autre), avec /mesure.js quand marque.json active la mesure d’audience, et les données structurées ; aucun formulaire ni
  // champ de texte : seulement le choix du papier.
  expect([...p.contenu.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1])).toEqual([
    ' src="/imprimer.js" defer',
    ...(mesureDuSite().active ? [baliseDeLaMesure(mesureDuSite()).replace(/^<script|><\/script>$/g, '')] : []), ' type="application/ld+json"',
  ]);
  expect(p.contenu).not.toMatch(/<form\b|<textarea\b|<select\b|contenteditable/i);
  expect([...p.contenu.matchAll(/<input\b[^>]*>/g)].map((m) => m[0])).toEqual([
    '<input type="radio" name="patron-papier" id="patron-a4" value="a4" checked>',
    '<input type="radio" name="patron-papier" id="patron-a5" value="a5">',
  ]);

  // Écrite par construire : sa place dans la liste blanche (sans l’élargir), hors du plan du site et d’IndexNow.
  const sortie = siteAvecLeDepot();
  const resultat = await construire({ source: SOURCE, sortie, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: sansBarPublie, rendu: null, qr });
  expect(estPermis(fichierDuChemin(FEUILLE))).toBe(true);
  expect(existsSync(path.join(sortie, 'matchs', 'affiche', 'pour-le-patron', 'index.html'))).toBe(true);
  expect(resultat.plan).not.toContain('pour-le-patron');
  expect([...resultat.changees].join()).not.toContain('pour-le-patron');
  expect(resultat.etat.pages[FEUILLE]).toMatchObject({ type: 'affiche-patron', cle: 'pour-le-patron', indexable: false, bars: [] });
});

test('sans l’encodeur des QR codes : ni feuille, ni lien vers elle', async () => {
  const site = await enMemoire({ encodeur: null });
  expect(site.pages.map((p) => p.chemin)).not.toContain(FEUILLE);
  expect(site.pages.filter((p) => p.contenu.includes('pour-le-patron')).map((p) => p.chemin)).toEqual([]);
  const resultat = await construire({ source: SOURCE, sortie: siteAvecLeDepot(), maintenant: MAINTENANT_DU_SCENARIO, racine, contenu, rendu: null, qr: null });
  expect(resultat.ecrits).not.toContain(FEUILLE);
  expect(Object.keys(resultat.etat.pages)).not.toContain(FEUILLE);
});

test('le QR code : exactement le formulaire de la page des bars, sans paramètre, et jsQR le lit ; l’adresse en clair dessous', async () => {
  expect(ADRESSE_DU_QR_DU_PATRON).toBe(QR_ATTENDU);
  // L’ancre existe sur la page des bars : le formulaire.
  expect(readFileSync(path.join(racine, 'pour-les-bars.html'), 'utf8')).toContain('<section class="contact" id="proposer"');
  const p = pageDe(await enMemoire(), FEUILLE);
  const svgs = [...p.contenu.matchAll(/<svg class="affiche-qr__code"[\s\S]*?<\/svg>/g)].map((m) => m[0]);
  // La feuille et sa copie : le même code.
  expect(svgs).toHaveLength(2);
  expect(svgs[1]).toBe(svgs[0]);
  const avecMarge = matriceDuSvg(svgs[0]);
  expect(sansMarge(avecMarge)).toEqual(qr.matrice(QR_ATTENDU));
  const { pixels, largeur } = pixelsDe(avecMarge);
  expect(jsQR(pixels, largeur, largeur, { inversionAttempts: 'dontInvert' })?.data).toBe(QR_ATTENDU);
  expect(svgs[0]).toContain('role="img" aria-label="QR code vers la page des bars de baromatch.fr, au formulaire pour proposer un bar"');
  expect(laFeuille(p.contenu)).toContain('<figcaption class="affiche-qr__adresse">baromatch.fr/pour-les-bars.html</figcaption>');
  expect(p.contenu).not.toMatch(/depuis=|utm_|\.html\?|\/\?[a-z]+=/);
});

test('le texte de la feuille : le titre, les quatre lignes, où on en est et le pied ; chaque phrase est déjà publiée', async () => {
  const p = pageDe(await enMemoire(), FEUILLE);
  const feuille = laFeuille(p.contenu);
  expect(feuille).toContain('<p class="affiche-patron__surtitre">Baromatch · pour les bars</p>');
  // « ton bar » ne se coupe pas : le titre passe à la ligne après la virgule.
  expect(feuille).toContain(`<h3 class="affiche-titre">${TITRE.replace('ton bar', 'ton\u00a0bar')}</h3>`);
  expect([...feuille.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1])).toEqual(LIGNES);
  expect(feuille).toContain(`<p class="affiche-patron__etat"><strong>Où on en est :</strong> ${OU_EN_EST}</p>`);
  expect(feuille).toContain('<p class="affiche-appel">Propose ton bar : scanne le code.</p>');
  expect(feuille).toContain(`<p class="affiche-appel__suite">Ou écris à ${MARQUE.contact}</p>`);
  expect(MARQUE.contact).toBe('contact@baromatch.fr');
  // « Laissée par : » et sa ligne vide : un dessin, écrit au stylo sur le papier, qu’un lecteur d’écran ne lit pas.
  expect(feuille).toContain('<p class="affiche-laissee" aria-hidden="true">Laissée par :<span class="affiche-laissee__trait"></span></p>');
  expect(feuille).toContain('<span>Feuille préparée sur baromatch.fr, le vendredi 23 octobre.</span>');
  // La copie (la seconde feuille de l’A4) dit la même chose, cachée aux lecteurs d’écran, sans titre ni identifiant à elle.
  const copie = p.contenu.slice(p.contenu.indexOf('<div class="affiche affiche--patron affiche--copie" aria-hidden="true">'), p.contenu.indexOf('</section>', p.contenu.indexOf('affiche--copie')));
  expect(texteVisible(`<body>${copie}`)).toBe(texteVisible(`<body>${feuille}`));
  expect(copie).not.toMatch(/<h\d/);
  const ids = [...p.contenu.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  expect(ids.length).toBe(new Set(ids).size);

  // Ce que la feuille affirme, les pages publiées le disent déjà : la page des bars, « Comment on choisit les bars ».
  // Une de ces pages change : relire la feuille (generateur/contenu/feuille-du-patron.json), puis ce test.
  const publie = {
    'pour-les-bars.html': texteDuDepot('pour-les-bars.html').toLowerCase(),
    'comment-on-choisit-les-bars.html': texteDuDepot('comment-on-choisit-les-bars.html').toLowerCase(),
  };
  const SOURCES = [
    [TITRE, 'pour-les-bars.html', ['Les soirs de match, ton bar sur Baromatch']],
    [LIGNES[0], 'pour-les-bars.html', ['L’appli où les fans de foot trouveront ton bar.', 'Ceux qui cherchent où voir le match garderont leur place dans l’appli.', 'Pour garder une place, oui']],
    [LIGNES[1], 'pour-les-bars.html', [LIGNES[1]]],
    [LIGNES[2], 'pour-les-bars.html', ['Pour tes clients, Baromatch est gratuit', 'Pour ton bar : gratuit pendant le lancement, sans engagement. Aucun paiement tant que tu n’as pas accepté un tarif, et tu arrêtes quand tu veux.']],
    [LIGNES[3], 'comment-on-choisit-les-bars.html', ['Il n’apparaît sur ce site qu’avec son accord écrit.']],
    [LIGNES[3], 'pour-les-bars.html', ['Sur ce site, ton bar n’apparaît qu’avec ton accord écrit']],
    [OU_EN_EST, 'pour-les-bars.html', ['Baromatch cherche ses premiers bars à Paris.', 'tourne déjà en test sur iPhone et Android', 'bientôt sur les stores', 'les fans ne réservent pas encore']],
  ];
  for (const [phrase, page, dejaDit] of SOURCES) for (const morceau of dejaDit) expect(publie[page], `${phrase} ← ${page}`).toContain(morceau.toLowerCase());
});

test('« Comment faire » et « Avant de la laisser » : trois étapes et leur note ; puis chaque ligne est déjà dite par la page où elle mène', async () => {
  const site = await enMemoire();
  const { contenu: html } = pageDe(site, FEUILLE);
  const propre = (texte) => texte.replace(/<[^>]+>/g, ' ').replace(/[\s\u00a0]+/g, ' ').trim();
  const chapitre = (id) => html.match(new RegExp(`<section class="chap[^"]*" aria-labelledby="${id}">[\\s\\S]*?</section>`))[0];

  // À gauche : ce que la feuille dit (chaque morceau est sur elle), les trois étapes, la note sur les marges.
  const mode = chapitre('titre-mode');
  expect(propre(mode.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)[1])).toBe('Comment faire');
  expect(propre(mode.match(/<p class="chap__intro">([\s\S]*?)<\/p>/)[1])).toBe('La feuille dit au patron ce que Baromatch fait pour son bar, où on en est, et comment le proposer.');
  for (const morceau of [...LIGNES, 'Où on en est', 'Propose ton bar']) expect(propre(laFeuille(html)), morceau).toContain(propre(morceau));
  expect([...mode.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => propre(m[1]))).toEqual([
    'Choisis ton papier ici, puis le même dans la fenêtre d’impression : A4, avec deux feuilles à couper au milieu, ou A5.',
    'Imprime : le bouton en haut de la page, ou le menu de ton navigateur (Ctrl + P, ou Cmd + P sur Mac). Sur téléphone : Partager, puis Imprimer.',
    'Au stylo, écris ton prénom après « Laissée par », puis laisse la feuille au patron.',
  ]);
  expect(propre(mode.match(/<p class="regarder-note">([\s\S]*?)<\/p>/)[1])).toBe('Garde les marges par défaut dans la fenêtre d’impression : les deux feuilles tiennent sur une page A4.');

  // À droite : ce qu’il peut dire au patron, et quoi laisser avec ; chaque petite ligne est un fait, la grande y mène.
  const avant = chapitre('titre-avant');
  expect(propre(avant.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)[1])).toBe('Avant de la laisser');
  expect(propre(avant.match(/<p class="chap__intro">([\s\S]*?)<\/p>/)[1])).toBe('Ce que tu peux dire au patron, et quoi laisser avec la feuille.');
  // [l’adresse, la petite ligne, la grande, ce que la page où elle mène dit déjà]. Une de ces pages change : relire la ligne
  // (generateur/contenu/feuille-du-patron.json, « avant »), puis ce test.
  const LIGNES_D_AVANT = [
    ['/pour-les-bars.html#proposer', 'Une personne lui répond sous 48 h', 'Le formulaire où mène le code', ['une personne lit chaque demande et te répond sous 48 h']],
    ['/pour-les-bars.html#titre-questions', 'Le prix, l’appli, ce qu’il lui faut', 'Les questions des bars', ['Les questions des bars', 'Combien ça coûte ?', 'Mes clients doivent télécharger une appli ?', 'De quoi j’ai besoin ?']],
    ['/comment-on-choisit-les-bars.html', 'Aucun bar ne paie pour passer devant un autre', 'Comment on choisit les bars', ['Comment on choisit les bars', 'Aucun bar ne paie pour passer devant un autre.']],
    [OUVERTE, 'À laisser avec : gratuite, sans compte', 'L’affiche de la semaine', ['L’affiche des matchs de la semaine', 'Gratuite, sans compte : coche tes matchs, ou imprime-les tous.', 'Gratuite, même si ton bar n’est pas sur Baromatch.']],
  ];
  expect([...avant.matchAll(/<a href="([^"]+)"><small>([^<]*)<\/small> ([^<]*)<\/a>/g)].map((m) => [m[1], propre(m[2]), propre(m[3])])).toEqual(LIGNES_D_AVANT.map((l) => l.slice(0, 3)));
  for (const [adresse, petite, , dejaDit] of LIGNES_D_AVANT) {
    const [chemin, ancre] = adresse.split('#');
    const source = chemin.endsWith('.html') ? readFileSync(path.join(racine, chemin.slice(1)), 'utf8') : pageDe(site, chemin).contenu;
    const texte = propre(source.replace(/<(?:script|style)\b[\s\S]*?<\/(?:script|style)>/g, ' ').replace(/&nbsp;/g, ' ')).toLowerCase();
    for (const morceau of dejaDit) expect(texte, `« ${petite} » ← ${chemin}`).toContain(morceau.toLowerCase());
    if (ancre) expect(source, adresse).toContain(`id="${ancre}"`);
  }
  // Le premier lien est l’adresse même du QR code.
  expect(`https://baromatch.fr${LIGNES_D_AVANT[0][0]}`).toBe(QR_ATTENDU);
});

test('les conditions des premiers bars sur la feuille ; aucune page générée ne dit plus « tarif à préciser »', async () => {
  // Les mots du fondateur (26 octobre 2026), tels que la page des bars les publie, et rien de plus.
  const conditions = 'Pour ton bar, gratuit pendant le lancement, sans engagement. Aucun paiement tant que tu n’as pas accepté un tarif, et tu arrêtes quand tu veux.';
  expect(TEXTES_DE_LA_FEUILLE_DU_PATRON.feuille.lignes.filter((ligne) => ligne.includes(conditions))).toHaveLength(1);
  for (const avec of [contenu, sansBarPublie]) {
    const site = await enMemoire({ avec });
    expect(laFeuille(pageDe(site, FEUILLE).contenu)).toContain(conditions);
    const disent = site.pages.filter((p) => /tarif\s+(?:est\s+)?à\s+préciser/i.test(p.contenu.replace(/&nbsp;/g, ' '))).map((p) => p.chemin);
    expect(disent).toEqual([]);
  }
});

test('« Où on en est » suit marque.json : l’appli ouverte, la feuille n’est plus écrite tant que sa phrase n’est pas relue', async () => {
  // La feuille dit « les fans ne réservent pas encore » : vrai tant que l’appli n’est pas ouverte. Le jour où elle ouvre
  // (marque.json), ce test échoue tant que la phrase de l’appli ouverte n’est pas écrite et relue.
  expect(MARQUE.appli.ouverte, 'l’appli est ouverte : écrire la ligne « Où on en est » de l’appli ouverte (generateur/contenu/feuille-du-patron.json, « ouverte »), puis ce test').toBe(false);
  expect(TEXTES_DE_LA_FEUILLE_DU_PATRON.feuille.ouEnEst.ouverte).toBe('');

  // L’appli ouverte, sans phrase pour elle : ni feuille, ni lien de l’affiche de la semaine, et le journal le dit.
  const ouverte = { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: '' } } };
  const site = await enMemoire({ avec: ouverte });
  expect(site.pages.map((p) => p.chemin)).not.toContain(FEUILLE);
  expect(pageDe(site, OUVERTE).contenu).not.toContain('pour-le-patron');
  expect(site.pages.filter((p) => p.contenu.includes('pour-le-patron')).map((p) => p.chemin)).toEqual([]);
  expect(site.avertissements).toContain('feuille du patron : sa ligne « Où on en est » pour l’appli ouverte est vide (generateur/contenu/feuille-du-patron.json, « ouverte ») ; la feuille n’est pas écrite.');
  expect(site.pages.map((p) => texteVisible(p.contenu)).join(' ')).not.toContain('ne réservent pas encore');

  // Sa phrase écrite : la feuille revient, avec elle.
  const { ouEnEst } = TEXTES_DE_LA_FEUILLE_DU_PATRON.feuille;
  ouEnEst.ouverte = 'Phrase d’essai pour l’appli ouverte.';
  try {
    const relue = await enMemoire({ avec: ouverte });
    const p = pageDe(relue, FEUILLE);
    expect(laFeuille(p.contenu)).toContain('<strong>Où on en est :</strong> Phrase d’essai pour l’appli ouverte.</p>');
    expect(p.contenu).not.toContain('ne réservent pas encore');
    expect(pageDe(relue, OUVERTE).contenu).toContain(`<a href="${FEUILLE}">`);
  } finally {
    ouEnEst.ouverte = '';
  }
});

test('aucun « ! », jamais l’ancien nom, rien sur l’alcool, aucune image ; l’affiche de la semaine y mène par un lien seul', async () => {
  const p = pageDe(await enMemoire(), FEUILLE);
  const texte = texteVisible(p.contenu);
  expect(texte).not.toContain('!');
  expect(texte).not.toMatch(MOTS_INTERDITS);
  expect(texte).not.toMatch(/alcool|bière|pinte|boisson|verre offert|happy|apéro|partenaire/i);
  expect(p.contenu).not.toMatch(/soir de match/i);
  expect(p.contenu.split('<main')[1].split('</main>')[0]).not.toMatch(/<img\b/); // le sous-bock du pied, commun à toutes les pages, est hors du contenu
  // Les textes eux-mêmes (sans le mode d’emploi du fichier, qui dit « rien sur l’alcool ») : apostrophes typographiques.
  const { _lisezMoi, ...textes } = JSON.parse(readFileSync(path.join(racine, 'generateur', 'contenu', 'feuille-du-patron.json'), 'utf8'));
  expect(_lisezMoi).toBeTruthy();
  expect(JSON.stringify(textes)).not.toMatch(/!|soir de match|alcool|bière|boisson|'/i);

  // Le lien de « Avant d’afficher » (/matchs/affiche/), un lien seul, avec ou sans vrai bar publié.
  for (const avec of [contenu, sansBarPublie]) {
    const apres = pageDe(await enMemoire({ avec }), OUVERTE).contenu.match(/<section class="chap regarder-section" aria-labelledby="titre-apres">[\s\S]*?<\/section>/)[0];
    expect(apres).toContain(`\n  <p class="regarder-suite"><a href="${FEUILLE}">Un patron veut en savoir plus ? La feuille à lui laisser</a></p>\n</section>`);
  }
});

// ---------- Dans le navigateur ----------

const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => {
    const { port } = sonde.address();
    sonde.close(() => resoudre(port));
  });
});
let serveur;
test.describe('dans le navigateur', () => {
  test.beforeAll(async () => {
    const dossier = dossierVide();
    await construireLeSiteDExemple(dossier, { rendu: null });
    serveur = await demarrerServeur(await portLibre(), -1, { dossier });
  });
  test.afterAll(async () => { await serveur?.arreter(); });

  // Chaque requête de la page, au chargement, à l’impression et pendant le PDF : toutes vers le site.
  const surveiller = (onglet) => {
    const ailleurs = [];
    onglet.on('request', (requete) => { if (!requete.url().startsWith(`${serveur.adresse}/`)) ailleurs.push(requete.url()); });
    return ailleurs;
  };
  const visibles = (onglet, selecteur) => onglet.locator(selecteur).evaluateAll((elements) => elements.filter((el) => el.getClientRects().length > 0).length);
  const pagesDuPdf = (pdf) => (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;
  const MM = 96 / 25.4;
  // Les feuilles imprimées : leur haut et leur hauteur (mm), et ce qui dépasse de chacune (px) : le bas de son élément
  // le plus bas sous le bas de la feuille. Ni la ligne de coupe (dessinée 7 mm sous la première feuille), ni l’intérieur
  // des dessins (la vague du verre, rognée par son cercle) n’en sont.
  const feuilles = (onglet) => onglet.locator('.affiche--patron').evaluateAll((liste) => liste.filter((f) => f.getClientRects().length).map((f) => {
    const cadre = f.getBoundingClientRect();
    return {
      haut: cadre.top, hauteur: cadre.height,
      deborde: Math.max(...[...f.querySelectorAll('*:not(svg *)')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect().bottom)) - cadre.bottom,
    };
  }));

  test('à l’impression, en A4 : la feuille et sa copie sur une seule page, la coupe au milieu ; papier blanc, encre noire, rien d’autre du site', async ({ page: onglet }) => {
    const ailleurs = surveiller(onglet);
    // La largeur imprimable d’une A4 entre les marges de 12 mm (186 mm).
    await onglet.setViewportSize({ width: Math.round(186 * MM), height: 1000 });
    await onglet.goto(`${serveur.adresse}${FEUILLE}`);
    await onglet.evaluate(() => document.fonts.ready);
    await onglet.emulateMedia({ media: 'print' });
    await expect(onglet.locator('#patron-a4')).toBeChecked();
    const [haut, bas] = await feuilles(onglet);
    expect(bas, 'la copie s’imprime en A4').toBeTruthy();
    // 127 mm chacune, 5 mm de jeu dans la zone imprimable (273 mm), sans rien qui dépasse ; la coupe, en pointillés,
    // entre les deux. Chacune reste d’un seul tenant si la page est plus courte (break-inside). Le titre de la feuille
    // y tient sur une ligne (32 pt, affiche.css) : sur deux, la feuille déborderait de ses 127 mm.
    for (const f of [haut, bas]) {
      expect(f.hauteur / MM).toBeCloseTo(127, 0);
      expect(f.deborde).toBeLessThanOrEqual(0.5);
    }
    expect(await onglet.locator('.affiche--patron').evaluateAll((liste) => liste.map((f) => getComputedStyle(f).breakInside))).toEqual(['avoid', 'avoid']);
    expect((bas.haut - haut.haut - haut.hauteur) / MM).toBeCloseTo(14, 0);
    expect((bas.haut + bas.hauteur - haut.haut) / MM).toBeLessThanOrEqual(268.5);
    // La ligne de coupe tient à la première feuille, 7 mm sous elle : au milieu de l’écart de 14 mm.
    expect(await onglet.locator('.affiche--patron').evaluateAll((liste) => liste.map((f) => [getComputedStyle(f, '::after').borderTopStyle, getComputedStyle(f, '::after').bottom])))
      .toEqual([['dashed', `${(-7 * 96 / 25.4).toFixed(4).replace(/0+$/, '')}px`], ['none', 'auto']]);
    // Ni l’en-tête, ni le pied du site, ni le fil, ni la tête de la page, ni le mode d’emploi et le choix du papier.
    for (const selecteur of ['header.entete', 'footer.pied', '.regarder-fil', '.regarder-tete', '.affiche-mode', '.affiche-format', '#titre-feuille']) {
      expect(await visibles(onglet, selecteur), selecteur).toBe(0);
    }
    expect(await visibles(onglet, '.affiche-qr__code')).toBe(2);
    expect(await visibles(onglet, '.affiche-laissee__trait')).toBe(2);
    // Papier blanc, encre noire ; le QR code, 36 mm marge comprise (le code lui-même, 33 modules sur 41, près de 3 cm).
    expect(await onglet.evaluate(() => [
      getComputedStyle(document.body).backgroundColor,
      getComputedStyle(document.querySelector('.affiche--patron')).backgroundColor,
      getComputedStyle(document.querySelector('.affiche-patron__lignes li')).color,
      getComputedStyle(document.querySelector('.affiche--patron .affiche-titre')).color,
    ])).toEqual(['rgb(255, 255, 255)', 'rgb(255, 255, 255)', 'rgb(0, 0, 0)', 'rgb(0, 0, 0)']);
    const cote = await onglet.locator('.affiche--patron .affiche-qr__code').first().evaluate((svg) => svg.getBoundingClientRect().width);
    expect(cote / MM).toBeCloseTo(36, 0);
    expect(pagesDuPdf(await onglet.pdf({ format: 'A4' }))).toBe(1);
    expect(ailleurs).toEqual([]);
  });

  test('à l’impression, en A4 sur une page plus courte (Letter) : la copie passe entière sur la page suivante', async ({ page: onglet }) => {
    // Le choix A4 resté coché, mais du papier Letter dans la fenêtre d’impression (192 × 255 mm imprimables) : les deux
    // feuilles ne tiennent plus sur une page ; la copie, d’un seul tenant, va sur la deuxième.
    await onglet.setViewportSize({ width: Math.round(191.9 * MM), height: 1000 });
    await onglet.goto(`${serveur.adresse}${FEUILLE}`);
    await onglet.evaluate(() => document.fonts.ready);
    await expect(onglet.locator('#patron-a4')).toBeChecked();
    expect(pagesDuPdf(await onglet.pdf({ format: 'Letter' }))).toBe(2);
    // Deux pages, coupée ou non : on regarde donc les feuilles dans une colonne de la hauteur d’une page Letter (le même
    // découpage que l’impression). Chaque feuille y tient d’un seul morceau.
    await onglet.emulateMedia({ media: 'print' });
    expect(await onglet.evaluate(() => {
      Object.assign(document.querySelector('.affiche-zone').style, { height: '255.4mm', columnCount: '1', columnGap: '0', columnFill: 'auto' });
      return [...document.querySelectorAll('.affiche--patron')].map((f) => f.getClientRects().length);
    })).toEqual([1, 1]);
  });

  test('à l’impression, en A5 : la feuille seule, sur une seule page, sans rien qui dépasse', async ({ page: onglet }) => {
    // La largeur imprimable d’une A5 entre les marges de 12 mm (124 mm).
    await onglet.setViewportSize({ width: Math.round(124 * MM), height: 1000 });
    await onglet.goto(`${serveur.adresse}${FEUILLE}`);
    await onglet.evaluate(() => document.fonts.ready);
    await onglet.locator('#patron-a5').check();
    await onglet.emulateMedia({ media: 'print' });
    const imprimees = await feuilles(onglet);
    expect(imprimees).toHaveLength(1);
    expect(imprimees[0].deborde).toBeLessThanOrEqual(0.5);
    expect(imprimees[0].hauteur / MM).toBeLessThanOrEqual(186);
    expect(await visibles(onglet, '.affiche-qr__code')).toBe(1);
    expect(pagesDuPdf(await onglet.pdf({ format: 'A5' }))).toBe(1);
    // En A5, une feuille seule : pas de ligne de coupe.
    expect(await onglet.locator('.affiche--patron').first().evaluate((f) => getComputedStyle(f, '::after').borderTopStyle)).toBe('none');
  });

  // La table et l’imprimante partagent leurs règles (affiche.css, « La feuille telle qu’elle sort de l’imprimante ») : ce que l’écran
  // demande ne change jamais ce qui s’imprime. Les tailles du papier, en points, le QR code, en millimètres ; et le texte agrandi à
  // l’écran, ou la fenêtre d’un téléphone, n’y déplacent rien (avant le 22 décembre 2026, au texte à 200 %, le code de l’A5
  // s’imprimait à 32 mm au lieu de 42, et l’adresse passait sur deux lignes).
  test('à l’impression, chaque taille du papier, au point près, en A4 et en A5 ; ni le texte agrandi ni un écran de téléphone n’y changent rien', async ({ page: onglet }) => {
    const COMMUNES = { '.affiche-patron__surtitre': 10, '.affiche-appel': 16, '.affiche-appel__suite': 11, '.affiche-laissee': 11, '.affiche-prepare': 8.5, '.affiche-qr__adresse': 9 };
    const PAPIERS = {
      a4: { largeur: 186, code: 36, tailles: { ...COMMUNES, '.affiche-titre': 32, '.affiche-patron__lignes li': 12.5, '.affiche-patron__etat': 10 } },
      a5: { largeur: 124, code: 42, tailles: { ...COMMUNES, '.affiche-titre': 36, '.affiche-patron__lignes li': 13.5, '.affiche-patron__etat': 10.5 } },
    };
    for (const [papier, { largeur, code, tailles }] of Object.entries(PAPIERS)) {
      let reference = null;
      for (const [texte, ecran] of [[100, 1440], [200, 1440], [100, 390], [200, 390]]) {
        await onglet.emulateMedia({ media: 'screen' });
        await onglet.setViewportSize({ width: ecran, height: 900 });
        await onglet.goto(`${serveur.adresse}${FEUILLE}`);
        await onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, texte);
        await onglet.locator(`#patron-${papier}`).check();
        await onglet.setViewportSize({ width: Math.round(largeur * MM), height: 1000 });
        await onglet.emulateMedia({ media: 'print' });
        await onglet.evaluate(() => document.fonts.ready);
        const cas = `${papier}, texte à ${texte} %, écran de ${ecran} px`;
        const lues = await onglet.evaluate((selecteurs) => Object.fromEntries(selecteurs.map((q) => [q, Math.round(parseFloat(getComputedStyle(document.querySelector(`.affiche--patron ${q}`)).fontSize) * 0.75 * 100) / 100])), Object.keys(tailles));
        expect(lues, cas).toEqual(tailles);
        expect(await onglet.locator('.affiche-qr__code').first().evaluate((svg) => svg.getBoundingClientRect().width) / MM, cas).toBeCloseTo(code, 1);
        // La page posée sur la table n’ajoute rien au papier : ni marge, ni fond, ni ombre, ni grain, ni pli.
        expect(await onglet.evaluate(() => {
          const [page, copie] = ['.affiche-page', '.affiche--copie'].map((q) => document.querySelector(q));
          const st = getComputedStyle(page);
          return [st.display, st.padding, st.margin, st.boxShadow, st.backgroundColor, ...['::before', '::after'].map((q) => getComputedStyle(page, q).content), getComputedStyle(copie, '::before').content];
        }), cas).toEqual(['block', '0px', '0px', 'none', 'rgba(0, 0, 0, 0)', 'none', 'none', 'none']);
        // Chaque élément et chaque ligne de texte, à la même place dans chaque cas.
        const imprimee = await composition(onglet);
        reference ??= imprimee;
        expect(imprimee, cas).toEqual(reference);
      }
    }
    await onglet.emulateMedia({ media: 'screen' });
  });

  // ---------- Sur la table ----------

  // La page qui sort de l’imprimante, posée sur le bois : sa boîte, ses feuilles visibles, leur coupe (en pointillé ; null s’il n’y en
  // a pas), et le programme qui la suit. En pixels de la page entière.
  const lireLaTable = (onglet) => onglet.evaluate(() => {
    const boite = (e) => { const r = e.getBoundingClientRect(); return { gauche: r.left, droite: r.right, haut: r.top + window.scrollY, bas: r.bottom + window.scrollY, largeur: r.width, hauteur: r.height }; };
    const feuilles = [...document.querySelectorAll('.affiche-page > .affiche--patron')].filter((f) => f.getClientRects().length);
    const trait = getComputedStyle(feuilles[0], '::after');
    return {
      page: boite(document.querySelector('.affiche-page')), feuilles: feuilles.map(boite),
      coupe: trait.content !== 'none' && trait.borderTopStyle === 'dashed' ? boite(feuilles[0]).bas - parseFloat(trait.bottom) : null,
      programme: boite(document.querySelector('.feuille')), bois: boite(document.querySelector('.affiche-zone')),
    };
  });
  const choisir = (onglet, papier) => onglet.locator(`#patron-${papier}`).check();
  const ouvrir = async (onglet, [width, height], { papier = 'a4', texte = 100 } = {}) => {
    await onglet.setViewportSize({ width, height });
    await onglet.goto(`${serveur.adresse}${FEUILLE}`);
    await onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, texte);
    await onglet.evaluate(() => document.fonts.ready);
    if (papier !== 'a4') await choisir(onglet, papier);
  };

  test('le papier choisi est celui qu’on voit : en A4, deux feuilles et leur coupe ; en A5, une seule, plus petite ; aucune violation d’axe, rien ne défile de côté', async ({ page: onglet }) => {
    test.setTimeout(90_000);
    for (const largeur of [360, 768, 1280]) {
      await ouvrir(onglet, [largeur, 800]);
      await expect(onglet.locator('#patron-a4')).toBeChecked();
      const vues = {};
      for (const papier of ['a4', 'a5', 'a4']) {
        await choisir(onglet, papier);
        const cas = `${largeur} px, ${papier}`;
        const table = await lireLaTable(onglet);
        vues[papier] = table;
        expect(table.feuilles.length, cas).toBe(papier === 'a4' ? 2 : 1);
        if (papier === 'a4') {
          // La coupe, à mi-chemin des deux feuilles, dans la page.
          const [haut, bas] = table.feuilles;
          expect(Math.abs(table.coupe - (haut.bas + bas.haut) / 2), cas).toBeLessThanOrEqual(1);
          await expect(onglet.locator('.affiche--copie .affiche-titre'), cas).toBeVisible();
        } else {
          expect(table.coupe, cas).toBeNull();
          await expect(onglet.locator('.affiche--copie'), cas).toBeHidden();
        }
        // La copie se tait : un lecteur d’écran lit la feuille une seule fois.
        await expect(onglet.locator('.affiche--copie')).toHaveAttribute('aria-hidden', 'true');
        await expect(onglet.getByRole('heading', { name: TITRE }), cas).toHaveCount(1);
        expect(await violationsAxe(onglet), cas).toEqual([]);
        expect(await onglet.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), cas).toBeLessThanOrEqual(0);
      }
      // L’A5 est plus étroite que l’A4 : ça se voit dès le haut de la page, sans défiler.
      expect(vues.a5.page.largeur, `${largeur} px`).toBeLessThan(vues.a4.page.largeur * 0.9);
      expect(vues.a5.page.haut, `${largeur} px`).toBeCloseTo(vues.a4.page.haut, 0);
      // Le choix du papier se touche sur 44 px ; chaque papier y est dessiné en petit : l’A4, sa coupe ; l’A5, deux fois plus petite.
      const choix = await onglet.locator('.affiche-format__choix').evaluateAll((el) => el.map((x) => { const st = getComputedStyle(x, '::before'); return { hauteur: x.getBoundingClientRect().height, dessin: [parseFloat(st.width), parseFloat(st.height)] }; }));
      expect(choix).toHaveLength(2);
      expect(choix.filter((c) => c.hauteur < 44)).toEqual([]);
      const [a4, a5] = choix.map((c) => c.dessin);
      expect(Math.abs(a4[1] / a4[0] - Math.SQRT2), `${largeur} px`).toBeLessThan(0.05);
      expect(Math.abs(a5[1] / a5[0] - Math.SQRT2), `${largeur} px`).toBeLessThan(0.05);
      expect(Math.abs((a4[0] * a4[1]) / (a5[0] * a5[1]) - 2), `${largeur} px`).toBeLessThan(0.05);
    }
  });

  // Ce que chaque feuille montre, élément par élément : son nom, sa place par rapport au coin de la première feuille ; et chaque ligne
  // de texte, telle qu’elle est coupée.
  const composition = (onglet) => onglet.evaluate(() => {
    const feuilles = [...document.querySelectorAll('.affiche--patron')].filter((f) => f.getClientRects().length);
    const coin = feuilles[0].getBoundingClientRect();
    return feuilles.flatMap((feuille, i) => [...feuille.querySelectorAll('*:not(svg *)')].map((e) => {
      const r = e.getBoundingClientRect();
      const lignes = [];
      for (const n of e.childNodes) {
        if (n.nodeType !== 3) continue;
        let haut = null;
        for (const mot of n.data.matchAll(/\S+/g)) {
          const plage = document.createRange();
          plage.setStart(n, mot.index);
          plage.setEnd(n, mot.index + mot[0].length);
          const y = Math.round(plage.getBoundingClientRect().top);
          if (haut === null || Math.abs(y - haut) > 3) lignes.push(mot[0]); else lignes[lignes.length - 1] += ` ${mot[0]}`;
          haut = y;
        }
      }
      return { nom: `${i} ${e.tagName.toLowerCase()}.${String(e.className.baseVal ?? e.className).split(' ')[0]}`, place: [r.left - coin.left, r.top - coin.top, r.width, r.height], lignes };
    }));
  });

  test('à l’ordinateur, la page sur la table est celle qui sort de l’imprimante : ses proportions, sa coupe, et chaque élément, chaque ligne de texte à la même place', async ({ page: onglet }) => {
    for (const [papier, [l, h], imprimable] of [['a4', [210, 297], 186], ['a5', [148, 210], 124]]) {
      await ouvrir(onglet, [1440, 900], { papier });
      const table = await lireLaTable(onglet);
      // 210 × 297 mm, ou 148 × 210 : la vraie forme, à la vraie échelle du papier (96 points par pouce, comme à l’impression).
      expect(table.page.largeur / MM, papier).toBeCloseTo(l, 0);
      expect(table.page.hauteur / MM, papier).toBeCloseTo(h, 0);
      // Les marges de 12 mm de @page ; la coupe là où l’imprimante la dessine : 12 mm de marge, 127 de feuille, 7 jusqu’à elle.
      expect((table.feuilles[0].gauche - table.page.gauche) / MM, papier).toBeCloseTo(12, 0);
      expect((table.feuilles[0].haut - table.page.haut) / MM, papier).toBeCloseTo(12, 0);
      if (papier === 'a4') expect((table.coupe - table.page.haut) / MM).toBeCloseTo(12 + 127 + 7, 0);
      const surLaTable = await composition(onglet);
      await onglet.setViewportSize({ width: Math.round(imprimable * MM), height: 1000 });
      await onglet.emulateMedia({ media: 'print' });
      const imprimee = await composition(onglet);
      await onglet.emulateMedia({ media: 'screen' });
      expect(surLaTable.length, papier).toBeGreaterThan(papier === 'a4' ? 40 : 20);
      expect(surLaTable.map((e) => [e.nom, ...e.lignes]), papier).toEqual(imprimee.map((e) => [e.nom, ...e.lignes]));
      const ecarts = surLaTable.flatMap((e, i) => (e.place.some((v, k) => Math.abs(v - imprimee[i].place[k]) > 0.75) ? [`${e.nom} : ${e.place.map((v) => v.toFixed(1))} sur la table, ${imprimee[i].place.map((v) => v.toFixed(1))} imprimé`] : []));
      expect(ecarts, papier).toEqual([]);
    }
  });

  // Le premier écran : le titre, le bouton entier, le choix du papier et le haut de la page, dans cet ordre, sans rien qui se
  // recouvre ; à l’ordinateur, la première feuille entière, sa coupe et le titre de la seconde, sans défiler ; l’A5, tout entière.
  test('au premier écran, le titre, le bouton entier et le haut de la page : 390 × 664, 375 × 667, 1280 × 720 et 1440 × 900', async ({ page: onglet }) => {
    const lire = () => onglet.evaluate(() => {
      const boite = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return { gauche: r.left, droite: r.right, haut: r.top, bas: r.bottom }; };
      return { h1: boite('h1'), mot: boite('.atelier__mot'), bouton: boite('.scene__bouton'), choix: boite('.affiche-format'), page: boite('.affiche-page'), titre: boite('.affiche--patron .affiche-titre'), copie: boite('.affiche--copie .affiche-titre'), entete: boite('.entete').bas, ecran: [innerWidth, innerHeight] };
    });
    for (const [taille, minimum] of [[[390, 664], 150], [[375, 667], 150], [[1280, 720], 500], [[1440, 900], 700]]) {
      await ouvrir(onglet, taille);
      const v = await lire();
      const cas = taille.join(' × ');
      const entier = (b) => b.haut >= 0 && b.bas <= v.ecran[1] && b.gauche >= 0 && b.droite <= v.ecran[0];
      for (const nom of ['h1', 'mot', 'bouton', 'choix']) expect(entier(v[nom]), `${cas} : ${nom} entier`).toBe(true);
      expect(v.h1.haut, cas).toBeGreaterThanOrEqual(v.entete);
      expect(v.mot.haut, cas).toBeGreaterThanOrEqual(v.h1.bas);
      expect(v.bouton.haut, cas).toBeGreaterThanOrEqual(v.mot.bas);
      expect(v.choix.haut, cas).toBeGreaterThanOrEqual(v.bouton.bas);
      // Le haut de la page se voit, avec le titre de la feuille entier.
      expect(v.ecran[1] - v.page.haut, `${cas} : la page visible`).toBeGreaterThanOrEqual(minimum);
      expect(entier(v.titre), `${cas} : le titre de la feuille`).toBe(true);
      if (taille[0] < 720) expect(v.page.haut, cas).toBeGreaterThanOrEqual(v.choix.bas);
      else {
        // À l’ordinateur, côte à côte : la page à droite du titre et de ses gestes ; la coupe au premier écran.
        for (const nom of ['h1', 'mot', 'bouton', 'choix']) expect(v[nom].droite, `${cas} : ${nom}`).toBeLessThan(v.page.gauche);
        expect((await lireLaTable(onglet)).coupe, `${cas} : la coupe`).toBeLessThan(taille[1]);
      }
      if (taille[0] === 1440) {
        expect(entier(v.copie), `${cas} : le titre de la seconde feuille`).toBe(true);
        await choisir(onglet, 'a5');
        expect(entier((await lire()).page), `${cas} : l’A5 entière`).toBe(true);
      }
    }
  });

  test('à l’ordinateur, le titre, le bouton et le choix du papier restent à l’écran pendant que la page défile', async ({ page: onglet }) => {
    for (const taille of [[1280, 720], [1440, 900]]) {
      await ouvrir(onglet, taille);
      // Jusqu’à voir le bas de la page : le titre, au-dessus d’eux, est encore entier.
      await onglet.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), (await lireLaTable(onglet)).page.bas - taille[1]);
      for (const quoi of ['h1', '.scene__bouton', '#patron-a4', '#patron-a5']) await expect(onglet.locator(quoi), `${taille.join(' × ')} : ${quoi}`).toBeInViewport({ ratio: 1 });
    }
    // Et ils ne passent jamais sur le programme.
    await onglet.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), (await lireLaTable(onglet)).programme.haut);
    const { choix, haut } = await onglet.evaluate(() => ({ choix: document.querySelector('.affiche-format').getBoundingClientRect().bottom, haut: document.querySelector('.feuille').getBoundingClientRect().top }));
    expect(choix).toBeLessThanOrEqual(haut);
  });

  // Au téléphone, la page ne tient pas à l’écran : la première feuille se lit en entier ; sous la coupe, le haut de la seconde, qui
  // passe sous le programme (elle dit la même chose) ; en A5, toute la feuille, puis le bois.
  test('au téléphone, en A4, la seconde feuille dépasse sous la coupe et passe sous le programme ; en A5, la feuille seule, posée sur le bois', async ({ page: onglet }) => {
    for (const taille of [[320, 640], [390, 664]]) {
      const cas = taille.join(' × ');
      await ouvrir(onglet, taille);
      const a4 = await lireLaTable(onglet);
      const [haut, bas] = a4.feuilles;
      expect(haut.bas, cas).toBeLessThan(a4.coupe);
      // De la seconde feuille, la tête seule, tout entière au-dessus du programme ; et la page continue dessous.
      expect(await onglet.locator('.affiche--copie > *').evaluateAll((l) => l.filter((e) => e.getClientRects().length).map((e) => e.className)), cas).toEqual(['affiche-tete']);
      expect(bas.bas, cas).toBeLessThan(a4.programme.haut - 16);
      expect(a4.page.bas, cas).toBeGreaterThan(a4.programme.haut + 60);
      // Le programme est bien posé dessus.
      await onglet.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), a4.programme.haut - 200);
      expect(await onglet.evaluate(([x, y]) => Boolean(document.elementFromPoint(x, y).closest('.feuille')), [taille[0] / 2, 230]), cas).toBe(true);
      expect(await onglet.evaluate(([x, y]) => Boolean(document.elementFromPoint(x, y).closest('.affiche-page')), [taille[0] / 2, 190]), cas).toBe(true);

      await choisir(onglet, 'a5');
      const a5 = await lireLaTable(onglet);
      expect(a5.feuilles, cas).toHaveLength(1);
      expect(a5.page.bas, cas).toBeLessThan(a5.programme.haut - 24);
      // Toute la première feuille se lit, avec chaque papier : son pied, son QR code et l’adresse.
      for (const quoi of ['.affiche-patron__etat', '.affiche-laissee', '.affiche-qr__code', '.affiche-qr__adresse']) await expect(onglet.locator(`.affiche--patron:not(.affiche--copie) ${quoi}`), quoi).toBeVisible();
    }
  });

  // Chaque mot d’un seul tenant et sur son papier, à chaque largeur, texte à 100 et à 200 %, avec chaque papier ; rien ne se
  // recouvre dans la feuille ; la page grandit avec ce qu’elle porte.
  const ecartsDeLaPage = (onglet) => onglet.evaluate(() => {
    const ecarts = [];
    const ecran = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > ecran) ecarts.push('la page défile de côté');
    const marcheur = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
    let mots = 0;
    for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
      const parent = n.parentElement;
      // Le dernier pas du fil, coupé par « … » quand il n’a plus sa place (carton.css), a ses propres vérifications (programme.spec.mjs).
      if (!n.data.trim() || parent.closest('svg, .visuellement-cache, .regarder-fil') || !parent.checkVisibility()) continue;
      const cadre = parent.closest('.affiche-page, .feuille, .affiche-format__choix, .scene__bouton')?.getBoundingClientRect() ?? { left: 0, right: ecran };
      for (const mot of n.data.matchAll(/[^\s\u00a0]+/g)) {
        const plage = document.createRange();
        plage.setStart(n, mot.index);
        plage.setEnd(n, mot.index + mot[0].length);
        const boites = [...plage.getClientRects()].filter((r) => r.width > 0);
        if (!boites.length) continue;
        mots += 1;
        // Un mot passe à la ligne après son trait d’union ; une adresse, où elle peut.
        if (new Set(boites.map((r) => Math.round(r.top))).size > 1 && !/[-@/]|\.fr/.test(mot[0])) ecarts.push(`« ${mot[0]} » coupé`);
        if (Math.min(...boites.map((r) => r.left)) < Math.max(cadre.left, 0) - 0.5 || Math.max(...boites.map((r) => r.right)) > Math.min(cadre.right, ecran) + 0.5) ecarts.push(`« ${mot[0]} » sort de son papier`);
      }
    }
    const page = document.querySelector('.affiche-page').getBoundingClientRect();
    for (const feuille of [...document.querySelectorAll('.affiche--patron')].filter((f) => f.getClientRects().length)) {
      const blocs = [...feuille.children].filter((e) => e.getClientRects().length).map((e) => ({ nom: e.className, r: e.getBoundingClientRect() }));
      blocs.slice(1).forEach((b, i) => { if (b.r.top < blocs[i].r.bottom - 0.5) ecarts.push(`${b.nom} passe sur ${blocs[i].nom}`); });
      for (const e of feuille.querySelectorAll('*:not(svg *)')) {
        const r = e.getBoundingClientRect();
        if (r.width && (r.left < page.left - 0.5 || r.right > page.right + 0.5 || r.bottom > page.bottom + 0.5)) ecarts.push(`${e.className.baseVal ?? e.className} dépasse de la page`);
      }
      const [texte, code] = ['.affiche-pied__texte', '.affiche-qr'].map((q) => feuille.querySelector(q)?.getBoundingClientRect());
      if (texte?.width && code?.width && texte.left < code.right - 0.5 && code.left < texte.right - 0.5 && texte.top < code.bottom - 0.5 && code.top < texte.bottom - 0.5) ecarts.push('le pied passe sur le QR code');
    }
    return { mots, ecarts: [...new Set(ecarts)] };
  });
  test('de 320 à 1920 px, texte à 100 et 200 %, en A4 et en A5 : aucun mot coupé ni sorti de son papier, rien ne se recouvre, la page ne défile pas de côté', async ({ page: onglet }) => {
    test.setTimeout(90_000);
    const tout = [];
    for (const largeur of [320, 360, 390, 430, 719, 720, 768, 1024, 1239, 1240, 1280, 1440, 1920]) {
      await ouvrir(onglet, [largeur, 800]);
      for (const texte of [100, 200]) {
        await onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, texte);
        for (const papier of ['a5', 'a4']) {
          await choisir(onglet, papier);
          const { mots, ecarts } = await ecartsDeLaPage(onglet);
          expect(mots, `${largeur} px`).toBeGreaterThan(200);
          tout.push(...ecarts.map((e) => `${largeur} px, ${texte} %, ${papier} : ${e}`));
        }
      }
    }
    expect(tout).toEqual([]);
  });

  // Le seul bouton ambre : il ouvre la fenêtre d’impression, une fois par clic, sans rien changer à la page. Sans script, il n’est pas
  // là (plutôt que mort), le mode d’emploi dit comment imprimer, et le papier se choisit quand même.
  test('« Imprimer la feuille » ouvre la fenêtre d’impression ; sans script, le bouton n’est pas là et le choix du papier marche', async ({ browser }) => {
    const avec = await browser.newContext({ viewport: { width: 390, height: 664 } });
    await avec.addInitScript(() => { window.impressions = 0; window.print = () => { window.impressions += 1; }; });
    const onglet = await avec.newPage();
    await onglet.goto(`${serveur.adresse}${FEUILLE}`);
    const bouton = onglet.getByRole('button', { name: 'Imprimer la feuille' });
    await expect(bouton).toBeVisible();
    expect(await bouton.evaluate((b) => [getComputedStyle(b).backgroundColor, getComputedStyle(b).color, b.getBoundingClientRect().height >= 44])).toEqual(['rgb(255, 177, 61)', 'rgb(10, 11, 16)', true]);
    await choisir(onglet, 'a5');
    await bouton.click();
    expect(await onglet.evaluate(() => window.impressions)).toBe(1);
    await bouton.press('Enter');
    expect(await onglet.evaluate(() => window.impressions)).toBe(2);
    await expect(onglet.locator('#patron-a5')).toBeChecked();
    expect(onglet.url()).toBe(`${serveur.adresse}${FEUILLE}`);
    await avec.close();

    const sans = await browser.newContext({ viewport: { width: 390, height: 664 }, javaScriptEnabled: false });
    const page = await sans.newPage();
    await page.goto(`${serveur.adresse}${FEUILLE}`);
    await expect(page.locator('[data-imprimer]')).toHaveCount(1);
    await expect(page.locator('[data-imprimer]')).toBeHidden();
    await expect(page.locator('.regarder-etapes')).toContainText('ou le menu de ton navigateur (Ctrl + P, ou Cmd + P sur Mac)');
    expect((await lireLaTable(page)).feuilles).toHaveLength(2);
    await choisir(page, 'a5');
    expect((await lireLaTable(page)).feuilles).toHaveLength(1);
    await sans.close();
  });

  // Rien ne bouge sur cette page, « réduire les animations » ou non : tout est posé dès la première image, et le papier change d’un coup.
  for (const mouvement of ['reduce', 'no-preference']) {
    test(`« réduire les animations » ${mouvement === 'reduce' ? 'demandé' : 'pas demandé'} : la page est complète et immobile, et le papier change d’un coup`, async ({ browser }) => {
      const contexte = await browser.newContext({ reducedMotion: mouvement });
      const onglet = await contexte.newPage();
      for (const taille of [[390, 664], [1440, 900]]) {
        await ouvrir(onglet, taille);
        const animations = () => onglet.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.closest?.('main')).length);
        for (const papier of ['a4', 'a5', 'a4']) {
          await choisir(onglet, papier);
          const aussitot = await lireLaTable(onglet);
          expect(await animations(), `${taille[0]} px, ${papier}`).toBe(0);
          expect(await onglet.evaluate(() => [...document.querySelectorAll('h1, .scene__bouton, .affiche-page, .affiche-page > .affiche, .feuille')].filter((e) => e.getClientRects().length).map((e) => [getComputedStyle(e).opacity, getComputedStyle(e).transform]).filter(([o, t]) => o !== '1' || t !== 'none')), papier).toEqual([]);
          await onglet.waitForTimeout(350);
          expect(await lireLaTable(onglet), `${taille[0]} px, ${papier}`).toEqual(aussitot);
        }
      }
      await contexte.close();
    });
  }

  test('un seul script, celui du bouton, avec la mesure d’audience ; aucune requête hors du site ; le lien de l’affiche de la semaine se touche sur 44 px et y mène', async ({ page: onglet }) => {
    const ailleurs = surveiller(onglet);
    const scripts = [];
    onglet.on('request', (r) => { if (r.resourceType() === 'script') scripts.push(r.url()); });
    await onglet.setViewportSize({ width: 360, height: 800 });
    await onglet.goto(`${serveur.adresse}${OUVERTE}`);
    const lien = onglet.locator(`main .regarder-suite a[href="${FEUILLE}"]`);
    await expect(lien).toHaveText('Un patron veut en savoir plus ? La feuille à lui laisser');
    expect(Math.round((await lien.boundingBox()).height)).toBeGreaterThanOrEqual(44);
    await lien.click();
    await expect(onglet).toHaveURL(`${serveur.adresse}${FEUILLE}`);
    await expect(onglet.locator('h1')).toHaveText('La feuille à laisser au patron');
    await onglet.waitForLoadState('networkidle');
    // Les deux pages ont le même bouton « Imprimer » (/imprimer.js, du site) ; l’affiche, d’abord, a aussi son bloc « Partager ».
    const mesure = mesureDuSite().active ? [`${serveur.adresse}/mesure.js`] : [];
    expect(scripts).toEqual([`${serveur.adresse}/partage.js`, `${serveur.adresse}/imprimer.js`, ...mesure, `${serveur.adresse}/imprimer.js`, ...mesure]);
    expect(ailleurs).toEqual([]);
    // Et le programme de la feuille ramène à l’affiche de la semaine.
    await onglet.locator(`.sommaire a[href="${OUVERTE}"]`).click();
    await expect(onglet).toHaveURL(`${serveur.adresse}${OUVERTE}`);
  });

  test('le QR code, capturé sur la page, se lit : le formulaire de la page des bars', async ({ page: onglet }) => {
    await onglet.setViewportSize({ width: 1280, height: 900 });
    await onglet.goto(`${serveur.adresse}${FEUILLE}`);
    const capture = await onglet.locator('.affiche--patron .affiche-qr__code').first().screenshot();
    // La capture (PNG) relue en pixels par le navigateur, sur une page vide, puis lue par jsQR.
    const lecteur = await onglet.context().newPage();
    await lecteur.setContent(`<img src="data:image/png;base64,${capture.toString('base64')}">`);
    const { largeur, hauteur, pixels } = await lecteur.locator('img').evaluate(async (img) => {
      await img.decode();
      const toile = document.createElement('canvas');
      toile.width = img.naturalWidth;
      toile.height = img.naturalHeight;
      const contexte = toile.getContext('2d');
      contexte.drawImage(img, 0, 0);
      return { largeur: toile.width, hauteur: toile.height, pixels: [...contexte.getImageData(0, 0, toile.width, toile.height).data] };
    });
    await lecteur.close();
    expect(jsQR(Uint8ClampedArray.from(pixels), largeur, hauteur)?.data).toBe(QR_ATTENDU);
  });
});

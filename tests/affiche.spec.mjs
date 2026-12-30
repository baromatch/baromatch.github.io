// Les affiches à imprimer (generateur/affiche.mjs, affiche.css) : un seul moteur, deux entrées.
// - L’affiche de la semaine (/matchs/affiche/), pour tous les bars : les matchs des sept jours de /matchs/, sans les
//   reportés ni les annulés ; on coche, on imprime ; aucun formulaire, aucun champ de texte, rien ne part ailleurs que
//   sur le site. Indexable même sans aucun vrai bar publié : c’est un outil, pas une liste de bars (l’exception voulue,
//   vérifiée ici) ; mais en noindex avec moins de 3 matchs à montrer.
// - L’affiche d’un bar publié (/bar/<bar>/affiche/) : sa prochaine soirée, ses autres soirées de la semaine, un QR code
//   vers sa page ; noindex ; jamais pour un bar qui n’est pas publié, et effacée quand il ne l’est plus.
// À l’impression : seulement la feuille, seulement les lignes cochées (toutes si rien n’est coché), une seule page en A4
// comme en A3 avec 14 matchs. Le QR code : comparé à une matrice de référence fixe, puis lu par un décodeur
// indépendant (jsQR) sur la matrice et sur la capture de la page.
// Le scénario inventé (tests/donnees/scenario.json), complété ici de matchs pour remplir la semaine (dont un reporté,
// un annulé et une heure provisoire), lu à l’heure du vendredi 23 octobre 2026, 10 h à Paris.
import { test, expect } from '@playwright/test';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import jsQR from 'jsqr';
import { racine } from './outils/environnement.mjs';
import { sansInsignes } from './outils/insignes.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple, contenuDuScenario, MAINTENANT_DU_SCENARIO, PUBLIES_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { construire } from '../generateur/construire.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { paireDInsignes } from '../generateur/insigne.mjs';
import { allegerLesTraces } from '../generateur/traces.mjs';
import { controlerLaPage, texteVisible } from '../generateur/controle.mjs';
import { MOTS_INTERDITS } from '../generateur/donnees.mjs';
import { estPermis, fichierDuChemin } from '../generateur/etat.mjs';
import { baliseDeLaMesure, mesureDuSite } from '../generateur/mesure.mjs';
import { chargerLeQr, MARGE_DU_QR, svgDuQr } from '../generateur/qr.mjs';
import { chargerLeVocabulaire, validerLaPage } from '../generateur/validateur.mjs';

const OUVERTE = '/matchs/affiche/';
const ZINC = '/bar/le-zinc-des-amis-paris-11/';
const AFFICHE_DU_ZINC = `${ZINC}affiche/`;
const { qr } = chargerLeQr();
const contenu = contenuDuScenario();
// Le contenu du dépôt tel quel : bars-publies.json est vide, aucun vrai bar n’est publié.
const sansBarPublie = chargerLeContenu(racine);
const vocabulaire = chargerLeVocabulaire();

// La semaine du scénario, remplie : 15 matchs jouables du vendredi 23 au jeudi 29, un reporté, un annulé (hors de
// l’affiche), une heure provisoire, des noms longs.
const AJOUTS = [
  ['m-ars-che', '2026-10-23T17:00:00Z', 'Premier League', 'Arsenal FC', 'Chelsea FC'],
  ['m-ren-nan', '2026-10-24T13:30:00Z', 'Ligue 1', 'Stade Rennais FC', 'FC Nantes'],
  ['m-str-tou', '2026-10-24T15:00:00Z', 'Ligue 1', 'RC Strasbourg Alsace', 'Toulouse FC'],
  ['m-mon-bre', '2026-10-25T15:00:00Z', 'Ligue 1', 'AS Monaco', 'Stade Brestois 29'],
  ['m-liv-mci', '2026-10-26T20:00:00Z', 'Premier League', 'Liverpool FC', 'Manchester City'],
  ['m-lor-met', '2026-10-27T18:45:00Z', 'Coupe de France', 'FC Lorient', 'FC Metz'],
  ['m-atl-rso', '2026-10-27T20:00:00Z', 'UEFA Europa League', 'Atlético de Madrid', 'Real Sociedad'],
  ['m-pfc-ang', '2026-10-28T17:30:00Z', 'Ligue 1', 'Paris FC', 'Angers SCO', { heureProvisoire: true }],
  ['m-rma-juv', '2026-10-29T20:00:00Z', 'UEFA Champions League', 'Real Madrid', 'Juventus'],
  ['m-nice-lens', '2026-10-27T19:00:00Z', 'Ligue 1', 'OGC Nice', 'RC Lens', { status: 'POSTPONED' }],
  ['m-toulouse-metz', '2026-10-28T19:00:00Z', 'Ligue 1', 'Toulouse FC', 'FC Metz', { status: 'CANCELLED' }],
];
const scenarioCharge = () => {
  const s = JSON.parse(readFileSync(SCENARIO, 'utf8'));
  for (const [id, startAt, league, homeTeam, awayTeam, plus = {}] of AJOUTS) s.matches.push({ id, startAt, league, homeTeam, awayTeam, ...plus });
  return s;
};

const dossiers = [];
const dossierVide = () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'affiche-'));
  dossiers.push(dossier);
  return dossier;
};
const ecrireLeScenario = (scenario) => {
  const fichier = path.join(dossierVide(), 'scenario.json');
  writeFileSync(fichier, JSON.stringify(scenario));
  return `scenario:${fichier}`;
};
// Écrit à la demande : les dossiers temporaires partent après les tests d’un passage du fichier dans un processus, et
// un passage suivant dans le même processus réécrit le scénario.
let scenarioEcrit = null;
const sourceChargee = () => {
  if (!scenarioEcrit || !existsSync(scenarioEcrit.slice('scenario:'.length))) scenarioEcrit = ecrireLeScenario(scenarioCharge());
  return scenarioEcrit;
};

const enMemoire = ({ source = sourceChargee(), maintenant = MAINTENANT_DU_SCENARIO, avec = contenu, encodeur = qr } = {}) => construireEnMemoire({
  source, maintenant, racine, contenu: avec, qr: encodeur,
});
const pageDe = (site, chemin) => {
  const p = site.pages.find((x) => x.chemin === chemin);
  expect(p, chemin).toBeTruthy();
  return p;
};
const robotsDe = (p) => p.contenu.match(/<meta name="robots" content="([^"]*)">/)[1];
// Les lignes de l’affiche : « 2026-10-23T20:45:00+02:00 Brest – Nice ».
const lignesDe = (html) => [...sansInsignes(html).matchAll(/<li class="affiche-ligne">[\s\S]*?<time class="affiche-heure[^"]*" datetime="([^"]+)">[^<]*<\/time> <span class="affiche-match">([^<]+)<\/span>/g)].map((m) => `${m[1]} ${m[2]}`);
// Les lignes des jours de /matchs/ (le bloc du jour et les jours suivants, sans « La semaine d’après », qui mène aux
// pages des matchs plus lointains), dans le même format.
const lignesDeLaSemaine = (html) => [...sansInsignes(html).split('aria-labelledby="titre-ensuite"')[0].matchAll(/<li(?: class="meme-heure")?><(?:a|span) class="rang regarder-matchs__match"(?: href="[^"]*")?><time class="rang__quand" datetime="([^"]+)">(?:(?!<\/time>)[\s\S])*<\/time> <span class="rang__match">([^<]+?)<small class="regarder-matchs__infos">/g)].map((m) => `${m[1]} ${m[2].replace(/\u00A0/g, ' ')}`);
// Les modules d’un QR code dessiné par svgDuQr, relus dans son SVG (marge comprise).
const matriceDuSvg = (svg) => {
  const cote = Number(svg.match(/viewBox="0 0 (\d+) \1"/)[1]);
  const lignes = Array.from({ length: cote }, () => Array(cote).fill('.'));
  for (const [, x, y, n] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) for (let i = 0; i < Number(n); i += 1) lignes[Number(y)][Number(x) + i] = 'X';
  return lignes.map((l) => l.join(''));
};
const sansMarge = (matrice) => matrice.slice(MARGE_DU_QR, -MARGE_DU_QR).map((l) => l.slice(MARGE_DU_QR, -MARGE_DU_QR));
// Une matrice (avec sa marge) en pixels RGBA, chaque module sur 8 × 8 pixels, pour jsQR.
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

test.afterAll(() => { for (const dossier of dossiers) rmSync(dossier, { recursive: true, force: true }); });

// ---------- Le QR code ----------

// https://baromatch.fr/ en QR code (version 2, correction M, octets), tel qu’il doit sortir, module par module : X noir,
// . blanc, sans la marge. Une autre version de l’encodeur qui changerait le dessin fait échouer ce test.
const REFERENCE_ACCUEIL = [
  'XXXXXXX..XXX..X.X.XXXXXXX',
  'X.....X.X.X.XXX...X.....X',
  'X.XXX.X.XX..X..X..X.XXX.X',
  'X.XXX.X.XXXXXX.XX.X.XXX.X',
  'X.XXX.X..X.X....X.X.XXX.X',
  'X.....X......XX.X.X.....X',
  'XXXXXXX.X.X.X.X.X.XXXXXXX',
  '........X...X..X.........',
  'X.....X.X..X.XXX.XX..XXX.',
  '.XXXX.......X..X...XXXXX.',
  'XXX...X.XX..XX.X..X.XX.XX',
  '.XX.XX.X...X....XXX..X..X',
  '..XX.XXX..X.X.XX..XX....X',
  'X.XXXX.X.XX..X.XXX.X...X.',
  'X.....X.XX.XXXXXX.XXXX.XX',
  'X.XXX..XX.XX....X..X.XX.X',
  'X..X..XX.X.X...XXXXXX.X..',
  '........X...XX..X...X....',
  'XXXXXXX...XX....X.X.X...X',
  'X.....X..X..XX.XX...X..XX',
  'X.XXX.X...X.X.XXXXXXX.XXX',
  'X.XXX.X..X....XXXXX....XX',
  'X.XXX.X..XXXX...X....XX.X',
  'X.....X..XXX..X.XX.XX...X',
  'XXXXXXX.XXX..XX.X....X..X',
];

test('le QR code de l’accueil : la matrice de référence, sa marge blanche de 4 modules, et jsQR le lit', () => {
  expect(qr, 'l’encodeur des QR codes (cd generateur/images && npm ci)').toBeTruthy();
  expect(qr.signature).toBe('qrcode-generator 2.0.4');
  expect(qr.matrice('https://baromatch.fr/')).toEqual(REFERENCE_ACCUEIL);
  const svg = svgDuQr(REFERENCE_ACCUEIL, { etiquette: 'QR code vers baromatch.fr' });
  // Le carré blanc peint (il s’imprime sans les fonds), 25 modules et 4 de marge de chaque côté.
  expect(svg).toContain('viewBox="0 0 33 33"');
  expect(svg).toContain('<rect width="33" height="33" fill="#FFFFFF"/>');
  expect(svg).toContain('role="img" aria-label="QR code vers baromatch.fr"');
  const avecMarge = matriceDuSvg(svg);
  expect(sansMarge(avecMarge)).toEqual(REFERENCE_ACCUEIL);
  for (const bord of [avecMarge.slice(0, 4), avecMarge.slice(-4), avecMarge.map((l) => l.slice(0, 4)), avecMarge.map((l) => l.slice(-4))].flat()) expect(bord).toMatch(/^\.+$/);
  const { pixels, largeur } = pixelsDe(avecMarge);
  expect(jsQR(pixels, largeur, largeur, { inversionAttempts: 'dontInvert' })?.data).toBe('https://baromatch.fr/');
  // Une adresse longue (celle d’une page de bar) se lit aussi ; un texte hors ASCII est refusé.
  const bar = 'https://baromatch.fr/bar/le-zinc-des-amis-paris-11/';
  const grand = pixelsDe(matriceDuSvg(svgDuQr(qr.matrice(bar), { etiquette: 'x' })));
  expect(jsQR(grand.pixels, grand.largeur, grand.largeur, { inversionAttempts: 'dontInvert' })?.data).toBe(bar);
  expect(() => qr.matrice('https://baromatch.fr/é')).toThrow(/ASCII/);
});

// ---------- L’affiche de la semaine, dans le générateur ----------

test('l’affiche de la semaine : indexable même sans vrai bar publié, contrôlée, sans autre script que ses gestes et la mesure d’audience, et dans le plan du site', async () => {
  const site = await enMemoire({ avec: sansBarPublie });
  const p = pageDe(site, OUVERTE);
  expect(site.refusees.map((r) => r.chemin)).not.toContain(OUVERTE);
  expect(controlerLaPage(p)).toEqual([]);
  expect(validerLaPage(vocabulaire, p.contenu)).toEqual([]);
  // L’exception à « pas de vrai bar, pas d’index » : un outil fait des vrais matchs, qui ne nomme aucun bar.
  expect(site.donnees.bars).toEqual([]);
  expect(p.indexable).toBe(true);
  expect(robotsDe(p)).toBe('max-image-preview:large');
  expect(p.barsNommes).toEqual([]);
  expect(p.contenu).toContain('<title>Affiche des matchs de foot de la semaine pour ton bar</title>');
  expect(p.contenu).toContain('<meta name="description" content="Les matchs des sept prochains jours, à l’heure de Paris\u00A0: coche ceux que tu diffuses et imprime ton affiche en A4 ou en A3. Gratuit, sans compte.">');
  expect(p.contenu.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(p.contenu).toContain('<h1 class="regarder-titre">L’affiche des matchs de la semaine</h1>');
  expect(p.contenu).toContain('<link rel="stylesheet" href="/affiche.css">');
  // Celui du bloc « Partager » (/partage.js, 30 décembre 2026 : l’affiche s’envoie d’un toucher ; il ne lit aucune case et n’envoie que
  // l’adresse, au geste), celui du bouton « Imprimer » (/imprimer.js), /mesure.js quand
  // marque.json active la mesure d’audience (l’affiche compte ses visites comme les autres pages ; rien de ce qu’on y coche
  // ne part), et les données structurées. /imprimer.js ouvre la fenêtre d’impression, et donne aux noms la taille qui tient sur une feuille :
  // il n’envoie, n’écrit ni ne garde rien. Il lit une seule chose, quelles lignes sont cochées, pour mesurer celles qui sortiront.
  const impression = readFileSync(path.join(racine, 'imprimer.js'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  expect(impression).toContain('window.print()');
  expect(impression).not.toMatch(/fetch|XMLHttpRequest|sendBeacon|WebSocket|Storage|indexedDB|cookie|location|\.src\b|createElement|import|innerHTML|value/);
  expect(impression.match(/checked/g), 'les cases cochées, lues une fois, pour mesurer').toHaveLength(1);
  expect(impression).toContain("ligne.querySelector(':checked')");
  const partage = readFileSync(path.join(racine, 'partage.js'), 'utf8');
  expect(partage).not.toMatch(/checked|affiche-(?:case|ligne)|fetch|XMLHttpRequest|sendBeacon|WebSocket|Storage|indexedDB|cookie/);
  expect([...p.contenu.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1])).toEqual([
    ' src="/partage.js" defer', ' src="/imprimer.js" defer',
    ...(mesureDuSite().active ? [baliseDeLaMesure(mesureDuSite()).replace(/^<script|><\/script>$/g, '')] : []), ' type="application/ld+json"',
  ]);

  // Écrite par construire : sa place dans la liste blanche, dans le plan du site, et parmi les adresses pour IndexNow.
  const sortie = await siteAvecLeDepot();
  const resultat = await construire({ source: sourceChargee(), sortie, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: sansBarPublie, rendu: null, qr });
  expect(estPermis(fichierDuChemin(OUVERTE))).toBe(true);
  expect(existsSync(path.join(sortie, 'matchs', 'affiche', 'index.html'))).toBe(true);
  expect(resultat.plan).toContain('<loc>https://baromatch.fr/matchs/affiche/</loc>');
  expect(resultat.changees).toContain('https://baromatch.fr/matchs/affiche/');
  expect(resultat.etat.pages[OUVERTE]).toMatchObject({ type: 'affiche', cle: 'affiche', indexable: true, bars: [] });
});

test('moins de 3 matchs à montrer : l’affiche de la semaine reste lisible, mais en noindex et hors du plan du site', async () => {
  // Le scénario réduit à quelques matchs : deux dans la semaine du vendredi 23 (Brest – Nice, PSG – OL), un reporté qui
  // ne compte pas, puis un troisième (Lille – Lens).
  const avecLesMatchs = (ids, reporte = null) => {
    const brut = JSON.parse(readFileSync(SCENARIO, 'utf8'));
    return ecrireLeScenario({ ...brut, matches: brut.matches.filter((m) => ids.includes(m.id)).map((m) => (m.id === reporte ? { ...m, status: 'POSTPONED' } : m)) });
  };
  const deux = avecLesMatchs(['m-ce-soir', 'm-psg-ol', 'm-lille-lens'], 'm-lille-lens');
  const p = pageDe(await enMemoire({ source: deux, avec: sansBarPublie }), OUVERTE);
  expect(lignesDe(p.contenu)).toHaveLength(2);
  expect(p.indexable).toBe(false);
  expect(robotsDe(p)).toBe('noindex');
  expect(controlerLaPage(p)).toEqual([]);
  const sortie = await siteAvecLeDepot();
  const resultat = await construire({ source: deux, sortie, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: sansBarPublie, rendu: null, qr });
  expect(resultat.plan).not.toContain('/matchs/affiche/');
  expect(resultat.etat.pages[OUVERTE]).toMatchObject({ type: 'affiche', indexable: false });
  // Trois matchs à montrer : indexable, et au plan du site.
  const trois = avecLesMatchs(['m-ce-soir', 'm-psg-ol', 'm-lille-lens']);
  const q = pageDe(await enMemoire({ source: trois, avec: sansBarPublie }), OUVERTE);
  expect(lignesDe(q.contenu)).toHaveLength(3);
  expect(q.indexable).toBe(true);
  const ensuite = await construire({ source: trois, sortie, maintenant: MAINTENANT_DU_SCENARIO + 3_600_000, racine, contenu: sansBarPublie, rendu: null, qr });
  expect(ensuite.plan).toContain('<loc>https://baromatch.fr/matchs/affiche/</loc>');
});

// Un dossier de sortie qui a ce qu’il faut au générateur (l’accueil et le plan du site du dépôt).
const siteAvecLeDepot = async () => {
  const sortie = dossierVide();
  writeFileSync(path.join(sortie, 'index.html'), readFileSync(path.join(racine, 'index.html')));
  writeFileSync(path.join(sortie, 'sitemap.xml'), readFileSync(path.join(racine, 'sitemap.xml')));
  return sortie;
};

test('les lignes sont les matchs des sept jours de /matchs/, dans l’ordre, sans les reportés ni les annulés ; une heure provisoire est « à confirmer »', async () => {
  const site = await enMemoire();
  const affiche = pageDe(site, OUVERTE).contenu;
  const semaine = lignesDeLaSemaine(pageDe(site, '/matchs/').contenu);
  const lignes = lignesDe(affiche);
  // /matchs/ montre aussi les matchs reportés et annulés (avec leur statut ailleurs) : l’affiche, non.
  const horsAffiche = semaine.filter((l) => /Nice – Lens|Toulouse – Metz/.test(l));
  expect(horsAffiche).toHaveLength(2);
  expect(lignes).toEqual(semaine.filter((l) => !horsAffiche.includes(l)));
  expect(lignes).toHaveLength(15);
  // Dans l’ordre des coups d’envoi, groupées par jour ; la première est celle de ce soir, la dernière jeudi.
  expect(lignes[0]).toBe('2026-10-23T19:00:00+02:00 Arsenal – Chelsea');
  expect(lignes.at(-1)).toBe('2026-10-29T21:00:00+01:00 Real Madrid – Juventus');
  expect(affiche).toContain('<p class="affiche-dates">Du vendredi 23 au jeudi 29 octobre</p>');
  expect(affiche).toContain('<h4 class="affiche-jour__nom" id="jour-2026-10-25"><time datetime="2026-10-25">Dimanche 25</time></h4>');
  // Une heure provisoire n’est pas écrite.
  expect(sansInsignes(affiche)).toContain('<time class="affiche-heure affiche-heure--a-confirmer" datetime="2026-10-28">Heure à confirmer</time> <span class="affiche-match">Paris FC – Angers</span>');
  // Le passé (le match d’hier) et l’au-delà des sept jours (vendredi 30) n’y sont pas.
  expect(affiche).not.toMatch(/OM – Lens|Le Havre – PSG/);
  // Le pied : la phrase de préparation et le QR code vers l’accueil, sans aucun paramètre de suivi.
  expect(affiche).toContain('Programme préparé sur baromatch.fr, à l’heure de Paris, le vendredi 23 octobre.');
  const svg = affiche.match(/<svg class="affiche-qr__code"[\s\S]*?<\/svg>/)[0];
  expect(sansMarge(matriceDuSvg(svg))).toEqual(REFERENCE_ACCUEIL);
  // Le seul paramètre de la page : le message de WhatsApp, qui finit par l’adresse de l’affiche, telle quelle.
  const envois = affiche.match(/https:\/\/wa\.me\/\?text=[^"]+/g);
  expect(envois).toHaveLength(1);
  expect(decodeURIComponent(envois[0])).toMatch(/ https:\/\/baromatch\.fr\/matchs\/affiche\/$/);
  expect(affiche.replace(envois[0], '')).not.toMatch(/depuis=|utm_|\?[a-z]+=/);
});

test('aucun formulaire, aucun champ de texte : seulement les cases des matchs et le choix du papier', async () => {
  const p = pageDe(await enMemoire(), OUVERTE);
  expect(p.contenu).not.toMatch(/<form\b|<textarea\b|<select\b|contenteditable/i);
  const champs = [...p.contenu.matchAll(/<input\b[^>]*>/g)].map((m) => m[0].match(/type="([^"]+)"/)?.[1]);
  expect(champs.filter((type) => type !== 'checkbox' && type !== 'radio')).toEqual([]);
  expect(champs.filter((type) => type === 'checkbox')).toHaveLength(15);
  expect(champs.filter((type) => type === 'radio')).toHaveLength(2);
  // Aucune case cochée au départ, A4 choisi.
  expect(p.contenu).not.toMatch(/type="checkbox"[^>]*checked/);
  expect(p.contenu).toContain('<input type="radio" name="affiche-format" id="affiche-a4" value="a4" checked>');
});

test('« Ton bar est sur Baromatch ? » seulement quand un vrai bar est publié ; aucun mot interdit, rien sur l’alcool, aucune image', async () => {
  const phrase = 'Ton bar est sur Baromatch\u00A0? Ton affiche, déjà remplie avec tes soirées, est sur la page de ton bar.';
  const avec = pageDe(await enMemoire(), OUVERTE).contenu;
  const sans = pageDe(await enMemoire({ avec: sansBarPublie }), OUVERTE).contenu;
  expect(avec).toContain(phrase);
  expect(sans).not.toContain('Ton bar est sur Baromatch');
  for (const html of [avec, sans]) {
    const texte = texteVisible(html);
    expect(texte).not.toMatch(MOTS_INTERDITS);
    expect(texte).not.toMatch(/alcool|bière|pinte|verre offert|happy|partenaire/i);
    expect(texte).toContain('Ton bar est à Paris ? Propose-le sur Baromatch');
    // Le lien mène droit au formulaire de la page des bars.
    expect(html).toContain('<a href="/pour-les-bars.html#proposer">');
    expect(html.split('<main')[1].split('</main>')[0]).not.toMatch(/<img\b/); // le sous-bock du pied, commun à toutes les pages, est hors du contenu
  }
});

// ---------- L’affiche d’un bar publié ----------

test('l’affiche d’un bar publié : noindex, sa prochaine soirée, ses soirées de la semaine, un QR code vers sa page, aucune offre', async () => {
  const site = await enMemoire();
  const p = pageDe(site, AFFICHE_DU_ZINC);
  expect(controlerLaPage(p)).toEqual([]);
  expect(validerLaPage(vocabulaire, p.contenu)).toEqual([]);
  expect(p.indexable).toBe(false);
  expect(robotsDe(p)).toBe('noindex');
  expect(p.type).toBe('affiche-bar');
  expect(p.barsNommes).toEqual(['b-zinc']);
  expect(p.contenu).toContain('<h1 class="regarder-titre">Le Zinc des Amis\u00A0: ton affiche</h1>');
  expect(p.contenu).toContain('<p class="affiche-bar">Le Zinc des Amis</p>');
  // Pas ce soir : « Ici, on diffuse le match. », puis le match, son jour et son heure en entier.
  expect(p.contenu).toContain('<h3 class="affiche-titre">Ici, on diffuse le match.</h3>');
  expect(sansInsignes(p.contenu)).toContain('<span class="affiche-prochain__match">PSG – Barça</span> <span class="affiche-prochain__quand">Samedi 24 octobre · <time class="affiche-heure" datetime="2026-10-24T21:00:00+02:00">21:00</time></span>');
  // Le prochain match a sa paire d’insignes, comme l’en-tête d’une page de match : 58 px, sur le papier (fond clair).
  const psgBarca = site.donnees.matchs.find((m) => m.slug === 'psg-barca-2026-10-24');
  // La page allège les tracés des insignes (traces.mjs) : la même paire, allégée pareil.
  expect(p.contenu).toContain(`<span class="affiche-prochain__match">${allegerLesTraces(paireDInsignes(psgBarca.domicile, psgBarca.exterieur, { taille: 58, fond: 'light' }))}PSG – Barça</span>`);
  expect(lignesDe(p.contenu)).toEqual(['2026-10-25T20:45:00+01:00 PSG – OL']);
  // L’appli n’est pas ouverte : aucune place promise.
  expect(p.contenu).toContain('Nos soirées de match sont sur Baromatch.');
  expect(p.contenu).not.toContain('Garde ta place');
  // Rien sur l’alcool : l’offre « Pinte et planche » de sa soirée n’y est pas, ni aucune offre.
  expect(p.contenu).not.toMatch(/Pinte|offre|L’abus d’alcool/i);
  // Rien à cocher (ses soirées sont toutes imprimées) : seulement le choix du papier.
  expect(p.contenu).not.toMatch(/type="checkbox"|<form\b|<textarea\b/);
  // Le QR code ouvre sa page, sans paramètre.
  const svg = p.contenu.match(/<svg class="affiche-qr__code"[\s\S]*?<\/svg>/)[0];
  expect(sansMarge(matriceDuSvg(svg))).toEqual(qr.matrice('https://baromatch.fr/bar/le-zinc-des-amis-paris-11/'));
  expect(svg).toContain('aria-label="QR code vers la page du bar Le Zinc des Amis sur Baromatch"');
  expect(p.contenu).toContain('<figcaption class="affiche-qr__adresse">baromatch.fr/bar/le-zinc-des-amis-paris-11/</figcaption>');
  // La page du bar mène à son affiche.
  expect(pageDe(site, ZINC).contenu).toContain('<p class="regarder-suite"><a href="/bar/le-zinc-des-amis-paris-11/affiche/">Ton affiche à imprimer</a></p>');
});

test('le jour même : « Ce soir, on diffuse le match. » ; l’appli ouverte : « Garde ta place sur Baromatch. »', async () => {
  const ouverte = { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: '' } } };
  const site = await enMemoire({ maintenant: Date.parse('2026-10-24T08:00:00Z'), avec: ouverte });
  const p = pageDe(site, AFFICHE_DU_ZINC);
  expect(p.contenu).toContain('<h3 class="affiche-titre">Ce soir, on diffuse le match.</h3>');
  expect(p.contenu).toContain('<p class="affiche-appel">Garde ta place sur Baromatch.</p>');
  expect(controlerLaPage(p)).toEqual([]);
});

test('aucune affiche pour un bar qui n’est pas publié ; elle est effacée avec lui ; elle reste hors du plan du site', async () => {
  // Les bars de démo et d’essai, même dans la liste des bars publiés du scénario, n’en ont pas.
  const site = await enMemoire();
  const affichesDeBars = site.pages.filter((p) => p.type === 'affiche-bar').map((p) => p.chemin);
  expect(affichesDeBars).toEqual(site.donnees.bars.map((b) => `/bar/${b.slug}/affiche/`));
  expect(affichesDeBars.join()).not.toMatch(/demo|test|essai/i);
  expect((await enMemoire({ avec: sansBarPublie })).pages.filter((p) => p.type === 'affiche-bar')).toEqual([]);

  // Publié, puis plus publié : sa page passe à « n’est plus sur Baromatch », son affiche est effacée au même passage.
  const sortie = await siteAvecLeDepot();
  const premier = await construire({ source: sourceChargee(), sortie, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu, rendu: null, qr });
  const fichier = path.join(sortie, fichierDuChemin(AFFICHE_DU_ZINC));
  expect(existsSync(fichier)).toBe(true);
  expect(estPermis(fichierDuChemin(AFFICHE_DU_ZINC))).toBe(true);
  expect(premier.plan).not.toMatch(/\/bar\/[a-z0-9-]+\/affiche\//);
  expect(premier.etat.pages[AFFICHE_DU_ZINC]).toMatchObject({ type: 'affiche-bar', indexable: false, bars: ['b-zinc'] });
  const sansLeZinc = { ...contenu, publies: PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-zinc') };
  const second = await construire({ source: sourceChargee(), sortie, maintenant: MAINTENANT_DU_SCENARIO + 3_600_000, racine, contenu: sansLeZinc, rendu: null, qr });
  expect(second.supprimees).toContain(AFFICHE_DU_ZINC);
  expect(existsSync(fichier)).toBe(false);
  expect(existsSync(path.join(sortie, fichierDuChemin(ZINC)))).toBe(true);
  expect(readFileSync(path.join(sortie, fichierDuChemin(ZINC)), 'utf8')).not.toContain('/affiche/');
});

test('sans l’encodeur des QR codes : aucune affiche, ni lien vers elles, et le journal le dit ; l’Action, elle, s’arrête', async () => {
  const site = await enMemoire({ encodeur: null });
  expect(site.pages.filter((p) => p.type.startsWith('affiche'))).toEqual([]);
  expect(pageDe(site, ZINC).contenu).not.toContain('/affiche/');
  expect(site.pages.filter((p) => p.contenu.includes('/affiche/')).map((p) => p.chemin)).toEqual([]);
  const journal = [];
  const sortie = await siteAvecLeDepot();
  const resultat = await construire({ source: sourceChargee(), sortie, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu, rendu: null, qr: null, journal: (l) => journal.push(l) });
  expect(resultat.ecrits).not.toContain(OUVERTE);
  expect(journal).toContain('avertissement : affiches : l’encodeur des QR codes est écarté ; les affiches à imprimer ne sont pas écrites.');
  await expect(construire({ source: sourceChargee(), sortie: await siteAvecLeDepot(), maintenant: MAINTENANT_DU_SCENARIO, racine, contenu, images: 'exiger', rendu: { signature: 'essai', rendre: () => Buffer.from('') }, qr: null }))
    .rejects.toThrow('Affiches exigées, rien n’est écrit : l’encodeur des QR codes est écarté.');
});

test('l’Action installe l’encodeur avec le rendu des images, et enregistre les affiches (matchs/ et bar/ sont dans sa liste)', () => {
  const paquet = JSON.parse(readFileSync(path.join(racine, 'generateur', 'images', 'package.json'), 'utf8'));
  expect(paquet.dependencies['qrcode-generator']).toBe('2.0.4');
  const verrou = JSON.parse(readFileSync(path.join(racine, 'generateur', 'images', 'package-lock.json'), 'utf8'));
  expect(verrou.packages['node_modules/qrcode-generator']).toMatchObject({ version: '2.0.4', license: 'MIT' });
  const action = readFileSync(path.join(racine, '.github', 'workflows', 'pages-des-matchs.yml'), 'utf8');
  expect(action).toContain('working-directory: generateur/images\n        run: npm ci --ignore-scripts --no-audit --no-fund');
  expect(action).toContain('--images=exiger');
  expect(action).toContain('for chemin in matchs regarder-le-match bar ce-soir en agenda sitemap.xml index.html; do');
  expect(action).toContain("grep -vqE '^(matchs|regarder-le-match|bar|ce-soir|en|agenda)/|^sitemap\\.xml$|^index\\.html$'");
});

test('la semaine (/matchs/) mène à l’affiche de ses matchs, par un lien seul, qui ferme la page après « Toutes les villes »', async () => {
  // Le bloc de l’affiche : une feuille en petit et ses mots, tout entier un seul lien.
  const unSeulLien = (contenu) => {
    const corps = contenu.split('<main')[1].split('</main>')[0];
    expect(corps.split(`href="${OUVERTE}"`)).toHaveLength(2);
    const bloc = corps.match(/<section class="nappe nappe--affiche" aria-labelledby="titre-affiche">[\s\S]*?<\/section>/)?.[0];
    expect(bloc).toBeTruthy();
    expect(bloc).toContain(`<a class="page" href="${OUVERTE}">`);
    expect(bloc).toContain('<small>Tu tiens un bar\u00A0?</small> <strong class="nappe__titre" id="titre-affiche">L’affiche de la semaine</strong>');
    const retour = '<p class="regarder-retour"><a href="/regarder-le-match/">Toutes les villes</a></p>';
    expect(corps).toContain(retour);
    expect(corps.indexOf(retour)).toBeLessThan(corps.indexOf(bloc));
    expect(corps.slice(corps.indexOf(bloc) + bloc.length)).not.toContain('<section');
  };
  unSeulLien(pageDe(await enMemoire(), '/matchs/').contenu);
  // Sans vrai bar publié aussi : l’affiche est ouverte à tous les bars.
  unSeulLien(pageDe(await enMemoire({ avec: sansBarPublie }), '/matchs/').contenu);
});

// Le 21 décembre 2026 (deuxième passage), « Pour les bars » montre l’affiche dans le kit du soir de match, avec la pièce
// en image, et « C’est envoyé. » y renvoie. Depuis le 22 décembre (le jury), un patron pressé la trouve aussi sous le bouton ambre.
test('la page des bars mène à l’affiche de la semaine, sous le bouton ambre et dans le kit, avant le formulaire ; puis après l’envoi', () => {
  const html = readFileSync(path.join(racine, 'pour-les-bars.html'), 'utf8');
  const lien = '<a class="kit__lien" href="/matchs/affiche/">Imprimer l’affiche</a>';
  const avant = html.slice(0, html.indexOf('id="proposer"'));
  expect(avant.split('href="/matchs/affiche/"')).toHaveLength(3);
  expect(avant).toContain(lien);
  expect(avant.indexOf('<a class="ouverture-bars__affiche" href="/matchs/affiche/">')).toBeGreaterThan(avant.indexOf('Proposer mon bar'));
  expect(avant.indexOf('<a class="ouverture-bars__affiche" href="/matchs/affiche/">')).toBeLessThan(avant.indexOf('id="veillee"'));
  expect(avant.indexOf('id="titre-kit"')).toBeLessThan(avant.indexOf(lien));
  expect(avant.indexOf(lien)).toBeLessThan(avant.indexOf('id="titre-marche"'));
  expect(html.slice(html.indexOf('id="proposer"'))).toContain('<a href="/matchs/affiche/">imprime l’affiche gratuite des matchs de la semaine</a>');
});

// ---------- Dans le navigateur ----------

// Chaque match visible : son nom, et chacun de ses mots coupé (sur plus d’une ligne) ou sorti de sa colonne. Un nom à
// trait d’union peut passer à la ligne après son trait (« Saint- », puis « Étienne »), comme en typographie : ses
// parties sont des mots, chacun d’un seul tenant.
const motsDesNoms = (onglet) => onglet.evaluate(() => [...document.querySelectorAll('.affiche-match, .affiche-prochain__match')].filter((b) => b.getClientRects().length).map((bloc) => {
  const colonne = bloc.getBoundingClientRect();
  const ecarts = [];
  let nom = '';
  const marcheur = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
  for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
    if (n.parentElement.closest('svg')) continue;
    nom += n.data;
    for (const mot of n.data.matchAll(/[^\s–-]+/g)) {
      const plage = document.createRange();
      plage.setStart(n, mot.index);
      plage.setEnd(n, mot.index + mot[0].length);
      const boites = [...plage.getClientRects()].filter((r) => r.width > 0);
      if (new Set(boites.map((r) => Math.round(r.top))).size > 1) ecarts.push(`« ${mot[0]} » coupé`);
      if (Math.min(...boites.map((r) => r.left)) < colonne.left - 0.5 || Math.max(...boites.map((r) => r.right)) > colonne.right + 0.5) ecarts.push(`« ${mot[0]} » sort de sa colonne`);
    }
  }
  return { nom: nom.trim(), grand: bloc.matches('.affiche-prochain__match'), ecarts };
}));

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
    await construireLeSiteDExemple(dossier);
    // La semaine remplie, construite par-dessus le site d’exemple.
    await construire({ source: sourceChargee(), sortie: dossier, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu, rendu: null, qr, accepterLesSuppressions: true });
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

  // Les cases du patron au style du site (21 décembre 2026) : un carré de 24 px (le minimum de WCAG 2.2, sans compter
  // l’espace autour) bordé d’encre (2 px), plein d’encre une fois coché ; la case du système en couleurs forcées. Chaque
  // ligne et chaque choix du papier se touchent sur 44 px.
  test('les cases du patron au style du site, et des cibles de 44 px pour les lignes et le papier', async ({ page: onglet }) => {
    await onglet.setViewportSize({ width: 390, height: 844 });
    await onglet.goto(`${serveur.adresse}${OUVERTE}`);
    const premiere = onglet.locator('.affiche-case').first();
    const style = () => premiere.evaluate((c) => { const s = getComputedStyle(c); return { apparence: s.appearance, bord: s.borderTopWidth, encre: s.borderTopColor, fond: s.backgroundColor }; });
    expect(await style()).toEqual({ apparence: 'none', bord: '2px', encre: 'rgb(10, 11, 16)', fond: 'rgba(0, 0, 0, 0)' });
    expect(await premiere.boundingBox()).toMatchObject({ width: 24, height: 24 });
    await onglet.locator('.affiche-ligne__texte').first().click();
    await expect(premiere).toBeChecked();
    expect((await style()).fond).toBe('rgb(10, 11, 16)');
    const hauteurs = await onglet.locator('label.affiche-ligne__texte, .affiche-format__choix').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height));
    expect(hauteurs.length).toBeGreaterThan(5);
    for (const h of hauteurs) expect(h).toBeGreaterThanOrEqual(44);
    await onglet.emulateMedia({ forcedColors: 'active' });
    expect((await style()).apparence).toBe('auto');
  });

  test('à l’impression : seulement la feuille ; trois cases cochées, trois matchs et les deux lignes vides ; rien de coché, tous', async ({ page: onglet }) => {
    const ailleurs = surveiller(onglet);
    await onglet.goto(`${serveur.adresse}${OUVERTE}`);
    await onglet.emulateMedia({ media: 'print' });
    expect(await visibles(onglet, '.affiche-ligne')).toBe(15);
    await onglet.emulateMedia({ media: 'screen' });
    const cases = onglet.locator('.affiche-case');
    for (const i of [0, 4, 11]) await cases.nth(i).check();
    await onglet.emulateMedia({ media: 'print' });
    expect(await visibles(onglet, '.affiche-ligne')).toBe(3);
    expect(await onglet.locator('.affiche-ligne').evaluateAll((l) => l.filter((el) => el.getClientRects().length).map((el) => el.querySelector('.affiche-match').textContent)))
      .toEqual(['Arsenal – Chelsea', 'PSG – Barça', 'Atlético – Real Sociedad']);
    // Seulement les jours qui ont une ligne cochée.
    expect(await visibles(onglet, '.affiche-jour')).toBe(3);
    expect(await visibles(onglet, '.affiche-blanc li')).toBe(2);
    expect(await visibles(onglet, '.affiche-qr__code')).toBe(1);
    // Ni l’en-tête, ni le pied du site, ni le mode d’emploi, ni les cases, ni le choix du papier.
    for (const selecteur of ['header.entete', 'footer.pied', '.regarder-fil', '.regarder-tete', '.affiche-mode', '.affiche-case', '#titre-feuille', '#titre-apres']) {
      expect(await visibles(onglet, selecteur), selecteur).toBe(0);
    }
    // Papier blanc, encre noire.
    expect(await onglet.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('.affiche-match')).color]))
      .toEqual(['rgb(255, 255, 255)', 'rgb(0, 0, 0)']);
    // Le QR code imprimé : 40 mm marge comprise, le code lui-même plus de 3 cm (25 modules sur 33).
    const largeur = await onglet.locator('.affiche-qr__code').evaluate((svg) => svg.getBoundingClientRect().width);
    expect(largeur / 96 * 25.4).toBeCloseTo(40, 0);
    expect(largeur * 25 / 33 / 96 * 25.4).toBeGreaterThan(30);
    await onglet.pdf({ format: 'A4' });
    expect(ailleurs).toEqual([]);
  });

  test('à l’écran, les deux lignes vides disent « À compléter au stylo » ; à l’impression, ce mot disparaît, les lignes restent', async ({ page: onglet }) => {
    await onglet.setViewportSize({ width: 360, height: 800 });
    await onglet.goto(`${serveur.adresse}${OUVERTE}`);
    const indice = onglet.locator('.affiche-stylo');
    await expect(indice).toHaveCount(1);
    await expect(indice).toBeVisible();
    await expect(indice).toHaveText('À compléter au stylo');
    // Juste au-dessus des lignes vides, dans le pied de la feuille.
    expect(await indice.evaluate((p) => p.nextElementSibling?.classList.contains('affiche-blanc'))).toBe(true);
    await onglet.emulateMedia({ media: 'print' });
    await expect(indice).toBeHidden();
    expect(await visibles(onglet, '.affiche-blanc li')).toBe(2);
    await onglet.emulateMedia({ media: 'screen' });
    // L’affiche d’un bar n’a pas de lignes vides : pas d’indice non plus.
    await onglet.goto(`${serveur.adresse}${AFFICHE_DU_ZINC}`);
    await expect(onglet.locator('.affiche-stylo')).toHaveCount(0);
  });

  // Chaque match de la feuille (les lignes, et le grand prochain match d’un bar) : sa boîte, sa paire d’insignes, chacun
  // de ses dessins (la largeur que son attribut lui donne, et celle qu’il a), son nom (le texte seul : ses lignes, ses
  // bords), la boîte de sa ligne et celle de sa compétition.
  const lireLesMatchs = (onglet) => onglet.evaluate(() => [...document.querySelectorAll('.affiche-match, .affiche-prochain__match')].filter((b) => b.getClientRects().length).map((bloc) => {
    const boite = (e) => { const r = e.getBoundingClientRect(); return { gauche: r.left, droite: r.right, haut: r.top, bas: r.bottom, hauteur: r.height }; };
    const textes = [];
    let nom = '';
    const marcheur = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
    for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
      if (n.parentElement.closest('svg') || !n.data.trim()) continue;
      const plage = document.createRange();
      plage.selectNodeContents(n);
      textes.push(...[...plage.getClientRects()].filter((r) => r.width > 0));
      nom += n.data;
    }
    const ligne = bloc.closest('.affiche-ligne__texte');
    // La ligne de base d’un texte : le bas d’un repère vide posé en ligne à son début.
    const base = (element) => {
      const repere = document.createElement('span');
      repere.style.cssText = 'display: inline-block; width: 0; height: 0';
      element.prepend(repere);
      const y = repere.getBoundingClientRect().bottom;
      repere.remove();
      return y;
    };
    const nomSeul = bloc.querySelector('.affiche-match__nom');
    const heure = ligne?.querySelector('.affiche-heure');
    // La largeur du nom sur une seule ligne.
    const essai = document.createElement('span');
    essai.style.whiteSpace = 'nowrap';
    essai.textContent = nom.trim();
    bloc.append(essai);
    const surUneLigne = essai.getBoundingClientRect().width;
    essai.remove();
    return {
      // L’écart entre la ligne de base du nom et celles de l’heure et de la compétition (quand elle est sur la même rangée).
      ecartHeure: nomSeul && heure ? base(heure) - base(nomSeul) : 0,
      aConfirmer: Boolean(heure?.classList.contains('affiche-heure--a-confirmer')),
      ecartCompetition: nomSeul && ligne ? base(ligne.querySelector('.affiche-competition')) - base(nomSeul) : 0,
      troisColonnes: ligne ? getComputedStyle(ligne).gridTemplateAreas.startsWith('"heure match competition"') : false,
      // L’heure et le nom sur la même rangée (une ligne trop étroite met l’heure au-dessus).
      memeRangee: ligne ? getComputedStyle(ligne).gridTemplateAreas.startsWith('"heure match') : false,
      surUneLigne,
      nom: nom.trim(),
      prochain: bloc.matches('.affiche-prochain__match'),
      bloc: boite(bloc),
      ligne: ligne ? boite(ligne) : null,
      competition: ligne ? boite(ligne.querySelector('.affiche-competition')) : null,
      paire: boite(bloc.querySelector('.insignes')),
      dessins: [...bloc.querySelectorAll('svg')].map((d) => ({ attribut: Number(d.getAttribute('width')), largeur: d.getBoundingClientRect().width, hauteur: d.getBoundingClientRect().height })),
      // milieu : celui de sa première ligne.
      texte: {
        lignes: new Set(textes.map((r) => Math.round(r.top))).size, gauche: Math.min(...textes.map((r) => r.left)), droite: Math.max(...textes.map((r) => r.right)),
        haut: Math.min(...textes.map((r) => r.top)), bas: Math.max(...textes.map((r) => r.bottom)), milieu: (Math.min(...textes.map((r) => r.top)) + Math.min(...textes.map((r) => r.bottom))) / 2,
      },
    };
  }));

  // Le texte à 100 et à 200 % (WCAG 1.4.4 et 1.4.10) : la page ne défile pas de côté ; chaque match tient dans sa ligne,
  // sans passer sur la compétition ; chaque insigne garde sa taille, même de 720 à 800 px (trois colonnes seulement si
  // la ligne en a la place). Au téléphone (sous 560 px), une seule disposition : la paire toujours au-dessus du nom ;
  // au-delà, à côté de lui ou au-dessus quand la place manque. L’heure (sauf « à confirmer », centrée) et la compétition
  // sur la même rangée suivent la ligne de base du nom. Le grand prochain match d’un bar a sa paire de 58 px au-dessus.
  for (const [chemin, nom] of [[OUVERTE, 'l’affiche de la semaine'], [AFFICHE_DU_ZINC, 'l’affiche d’un bar']]) {
    test(`${nom}, texte à 100 et 200 % : à 320, 360, 412, 720, 760, 800 et 1280 px, rien ne déborde, les insignes gardent leur taille, au-dessus du nom au téléphone ; l’heure sur la ligne de base du nom`, async ({ page: onglet }) => {
      for (const largeur of [320, 360, 412, 720, 760, 800, 1280]) {
        await onglet.setViewportSize({ width: largeur, height: 800 });
        await onglet.goto(`${serveur.adresse}${chemin}`);
        for (const pourcent of [100, 200]) {
          await onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);
          const cas = `${largeur} px, ${pourcent} %`;
          const matchs = await lireLesMatchs(onglet);
          expect(matchs.filter((m) => !m.prochain).length, cas).toBeGreaterThan(0);
          expect(await onglet.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${cas} : la page défile de côté`).toBe(0);
          const ecarts = [];
          for (const m of matchs) {
            if (m.ligne && (m.bloc.droite > m.ligne.droite + 0.5 || m.bloc.gauche < m.ligne.gauche - 0.5 || m.texte.droite > m.ligne.droite + 0.5)) ecarts.push(`${m.nom} : sort de sa ligne`);
            const c = m.competition;
            if (c && m.bloc.gauche < c.droite - 0.5 && c.gauche < m.bloc.droite - 0.5 && m.bloc.haut < c.bas - 0.5 && c.haut < m.bloc.bas - 0.5) ecarts.push(`${m.nom} : passe sur la compétition`);
            for (const d of m.dessins) if (Math.abs(d.largeur - d.attribut) > 0.5) ecarts.push(`${m.nom} : un insigne de ${d.largeur} px au lieu de ${d.attribut}`);
            if ((largeur < 560 || m.prochain) && m.paire.bas > m.texte.milieu) ecarts.push(`${m.nom} : la paire n’est pas au-dessus du nom`);
            if (m.prochain && m.dessins.some((d) => d.hauteur !== 58)) ecarts.push(`${m.nom} : la paire du prochain match n’a pas 58 px`);
            if (m.memeRangee && !m.aConfirmer && Math.abs(m.ecartHeure) > 0.5) ecarts.push(`${m.nom} : l’heure à ${m.ecartHeure.toFixed(1)} px de la ligne de base du nom`);
            if (m.troisColonnes && Math.abs(m.ecartCompetition) > 0.5) ecarts.push(`${m.nom} : la compétition à ${m.ecartCompetition.toFixed(1)} px de la ligne de base du nom`);
          }
          expect(ecarts, cas).toEqual([]);
          if (chemin === AFFICHE_DU_ZINC) expect(matchs.filter((m) => m.prochain).map((m) => m.nom), cas).toEqual(['PSG – Barça']);
        }
      }
    });
  }

  // Le grand prochain match d’un bar, le titre de son affiche : la feuille le plafonne (15 lettres larges y tiennent),
  // mais il suit le réglage du texte (WCAG 1.4.4) et ne passe jamais sous sa date (« Samedi 24 octobre · 21:00 ») : au
  // téléphone, texte agrandi, il gardait 29,8 px quand sa date passait à 44. Taille calculée, tous les 8 px, sans
  // recharger (la feuille suit la fenêtre).
  test('le grand prochain match d’un bar, texte de 100 à 200 %, de 320 à 1280 px : jamais plus petit que sa date', async ({ page: onglet }) => {
    await onglet.setViewportSize({ width: 320, height: 800 });
    await onglet.goto(`${serveur.adresse}${AFFICHE_DU_ZINC}`);
    const ecarts = [];
    for (let largeur = 320; largeur <= 1280; largeur += 8) {
      await onglet.setViewportSize({ width: largeur, height: 800 });
      for (const pourcent of [100, 125, 150, 175, 200]) {
        const [nom, date] = await onglet.evaluate((p) => {
          document.documentElement.style.fontSize = `${p}%`;
          return ['.affiche-prochain__match', '.affiche-prochain__quand'].map((s) => parseFloat(getComputedStyle(document.querySelector(s)).fontSize));
        }, pourcent);
        if (nom < date) ecarts.push(`${largeur} px, ${pourcent} % : le nom à ${nom.toFixed(1)} px, sa date à ${date.toFixed(1)}`);
      }
    }
    expect(ecarts).toEqual([]);
  });

  // L’impression, émulée à la largeur imprimable du papier (A4 : 210 mm moins deux marges de 12 ; A3 : 297 mm moins
  // deux marges, et tout 1,414 fois plus grand) : chaque paire à côté de son nom, sur la même ligne, le nom d’un seul
  // tenant ; la paire d’une ligne à 8 mm de haut en A4 quand les noms sont à 20 points, plus petite avec eux (29 décembre 2026), celle du
  // prochain match d’un bar à 15 mm, au-dessus de son nom.
  // Le texte agrandi à 200 % n’y change rien : la mise en page de l’écran n’entre pas dans l’impression.
  test('à l’impression, en A4 et en A3, texte à 100 et à 200 % : chaque paire en haut, à côté de son nom, à l’échelle du papier ; l’heure et la compétition sur la ligne de base du nom', async ({ page: onglet }) => {
    const MM = 96 / 25.4;
    for (const chemin of [OUVERTE, AFFICHE_DU_ZINC]) {
      for (const [format, largeur, echelle] of [['A4', 186, 1], ['A3', 273, 1.414]]) {
        for (const pourcent of [100, 200]) {
          await onglet.emulateMedia({ media: 'screen' });
          await onglet.setViewportSize({ width: Math.round(largeur * MM), height: 1200 });
          await onglet.goto(`${serveur.adresse}${chemin}`);
          if (format === 'A3') await onglet.locator('#affiche-a3').check();
          await onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);
          await onglet.emulateMedia({ media: 'print' });
          const cas = `${chemin}, ${format}, texte à ${pourcent} %`;
          const matchs = await lireLesMatchs(onglet);
          const points = await onglet.evaluate(() => Number.parseFloat(document.querySelector('.affiche').style.getPropertyValue('--nom')) || 20);
          expect(points, cas).toBeGreaterThanOrEqual(12);
          expect(matchs.filter((m) => !m.prochain).length, cas).toBeGreaterThan(chemin === OUVERTE ? 10 : 0);
          const ecarts = [];
          for (const m of matchs) {
            const attendue = (m.prochain ? 15 : (8 * points) / 20) * MM * echelle;
            for (const d of m.dessins) if (Math.abs(d.hauteur - attendue) > 0.5) ecarts.push(`${m.nom} : un insigne de ${d.hauteur.toFixed(1)} px de haut au lieu de ${attendue.toFixed(1)}`);
            if (m.prochain) {
              if (m.paire.bas > m.texte.milieu) ecarts.push(`${m.nom} : la paire n’est pas au-dessus du nom`);
              continue;
            }
            // À côté de la paire, sa première ligne à hauteur de la paire ; d’un seul tenant quand il tient à côté d’elle (un
            // nom plus long passe à la ligne à côté d’elle, jamais dessous).
            if (m.paire.droite > m.texte.gauche + 0.5) ecarts.push(`${m.nom} : le nom n’est pas à côté de la paire`);
            if (m.texte.milieu < m.paire.haut || m.texte.milieu > m.paire.bas) ecarts.push(`${m.nom} : la paire et le nom ne sont pas sur la même ligne`);
            if (m.texte.gauche - m.bloc.gauche + m.surUneLigne <= m.bloc.droite - m.bloc.gauche && m.texte.lignes !== 1) ecarts.push(`${m.nom} : sur ${m.texte.lignes} lignes, alors qu’il tient sur une`);
            // L’heure (sauf « à confirmer ») et la compétition sur la ligne de base du nom, la paire restant en haut.
            if (!m.aConfirmer && Math.abs(m.ecartHeure) > 0.5) ecarts.push(`${m.nom} : l’heure à ${m.ecartHeure.toFixed(1)} px de la ligne de base du nom`);
            if (Math.abs(m.ecartCompetition) > 0.5) ecarts.push(`${m.nom} : la compétition à ${m.ecartCompetition.toFixed(1)} px de la ligne de base du nom`);
            if (Math.abs(m.paire.haut - m.bloc.haut) > 0.5) ecarts.push(`${m.nom} : la paire n’est pas en haut`);
          }
          expect(ecarts, cas).toEqual([]);
          if (chemin === OUVERTE) expect(matchs.filter((m) => m.texte.lignes === 1).length, cas).toBeGreaterThan(10);
        }
      }
    }
    await onglet.emulateMedia({ media: 'screen' });
  });

  // Imprimée plus étroite que l’A4 (une échelle de 110 % et plus dans la fenêtre d’impression, ou l’A5 : 124 mm
  // imprimables), émulée de même : le jour au-dessus de ses matchs, la paire au-dessus du nom, et aucun nom de club coupé
  // en plein mot (à 124 mm, « Arsenal » et « Chelsea » se coupaient lettre par lettre), texte à 100 et à 200 %.
  test('imprimée plus étroite que l’A4 (échelle de 110 à 150 %, ou A5) : la paire au-dessus du nom, aucun nom de club coupé en plein mot', async ({ page: onglet }) => {
    const MM = 96 / 25.4;
    const ecarts = [];
    for (const chemin of [OUVERTE, AFFICHE_DU_ZINC]) {
      for (const [papier, largeur] of [['A4 à 110 %', 186 / 1.1], ['A4 à 125 %', 186 / 1.25], ['A4 à 135 %', 186 / 1.35], ['A5', 124]]) {
        for (const pourcent of [100, 200]) {
          await onglet.emulateMedia({ media: 'screen' });
          await onglet.setViewportSize({ width: Math.round(largeur * MM), height: 1200 });
          await onglet.goto(`${serveur.adresse}${chemin}`);
          await onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);
          await onglet.emulateMedia({ media: 'print' });
          const cas = `${chemin}, ${papier}, texte à ${pourcent} %`;
          const lignes = (await lireLesMatchs(onglet)).filter((m) => !m.prochain);
          expect(lignes.length, cas).toBeGreaterThan(chemin === OUVERTE ? 10 : 0);
          for (const m of lignes) if (m.paire.bas > m.texte.haut + 0.5) ecarts.push(`${cas}, ${m.nom} : la paire n’est pas au-dessus du nom`);
          for (const m of await motsDesNoms(onglet)) ecarts.push(...m.ecarts.map((ecart) => `${cas}, ${m.nom} : ${ecart}`));
        }
      }
    }
    await onglet.emulateMedia({ media: 'screen' });
    expect(ecarts).toEqual([]);
  });

  test('14 matchs cochés : une seule page en A4, une seule en A3 ; l’affiche d’un bar aussi ; texte à 100 et à 200 %', async ({ page: onglet }) => {
    const ailleurs = surveiller(onglet);
    for (const pourcent of [100, 200]) {
      const texte = (p) => { document.documentElement.style.fontSize = `${p}%`; };
      await onglet.goto(`${serveur.adresse}${OUVERTE}`);
      await onglet.evaluate(texte, pourcent);
      const cases = onglet.locator('.affiche-case');
      for (let i = 0; i < 14; i += 1) await cases.nth(i).check();
      expect(pagesDuPdf(await onglet.pdf({ format: 'A4' })), `la semaine, A4, ${pourcent} %`).toBe(1);
      await onglet.locator('#affiche-a3').check();
      expect(pagesDuPdf(await onglet.pdf({ format: 'A3' })), `la semaine, A3, ${pourcent} %`).toBe(1);
      await onglet.goto(`${serveur.adresse}${AFFICHE_DU_ZINC}`);
      await onglet.evaluate(texte, pourcent);
      expect(pagesDuPdf(await onglet.pdf({ format: 'A4' })), `un bar, A4, ${pourcent} %`).toBe(1);
      await onglet.locator('#affiche-a3').check();
      expect(pagesDuPdf(await onglet.pdf({ format: 'A3' })), `un bar, A3, ${pourcent} %`).toBe(1);
    }
    expect(ailleurs).toEqual([]);
  });

  test('aucun autre script que ses gestes et la mesure d’audience, aucune requête hors du site ; les cases, le papier et les liens se touchent sur 44 px', async ({ page: onglet }) => {
    for (const chemin of [OUVERTE, AFFICHE_DU_ZINC]) {
      const ailleurs = surveiller(onglet);
      const scripts = [];
      onglet.on('request', (r) => { if (r.resourceType() === 'script') scripts.push(r.url()); });
      await onglet.setViewportSize({ width: 360, height: 800 });
      await onglet.goto(`${serveur.adresse}${chemin}`);
      // Seulement /imprimer.js (le bouton « Imprimer »), /partage.js sur l’affiche de la semaine, et /mesure.js si marque.json active la mesure d’audience (hors de
      // baromatch.fr, elle ne compte rien).
      expect(scripts, chemin).toEqual([...(chemin === OUVERTE ? [`${serveur.adresse}/partage.js`] : []), `${serveur.adresse}/imprimer.js`, ...(mesureDuSite().active ? [`${serveur.adresse}/mesure.js`] : [])]);
      expect(ailleurs, chemin).toEqual([]);
      const hauteurs = await onglet.locator('label.affiche-ligne__texte, .affiche-format__choix, main .regarder-suite a').evaluateAll((el) => el.map((x) => Math.round(x.getBoundingClientRect().height)));
      expect(hauteurs.length, chemin).toBeGreaterThanOrEqual(chemin === OUVERTE ? 18 : 2);
      expect(hauteurs.filter((h) => h < 44), chemin).toEqual([]);
    }
    // Les liens qui y mènent, depuis la semaine et depuis la page du bar : seuls sur leur ligne, 44 px.
    for (const [chemin, cible] of [['/matchs/', OUVERTE], [ZINC, AFFICHE_DU_ZINC]]) {
      await onglet.goto(`${serveur.adresse}${chemin}`);
      // Sur la semaine, l’affiche est un bloc entier (une feuille en petit et ses mots), un seul lien.
      const boite = await onglet.locator(chemin === '/matchs/' ? `main a[href="${cible}"]` : `main .regarder-suite a[href="${cible}"]`).boundingBox();
      expect(Math.round(boite.height), chemin).toBeGreaterThanOrEqual(44);
    }
  });

  test('le QR code, capturé sur la page, se lit : l’accueil, et la page du bar', async ({ page: onglet }) => {
    for (const [chemin, attendu] of [[OUVERTE, 'https://baromatch.fr/'], [AFFICHE_DU_ZINC, 'https://baromatch.fr/bar/le-zinc-des-amis-paris-11/']]) {
      await onglet.setViewportSize({ width: 1280, height: 900 });
      await onglet.goto(`${serveur.adresse}${chemin}`);
      const capture = await onglet.locator('.affiche-qr__code').screenshot();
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
      expect(jsQR(Uint8ClampedArray.from(pixels), largeur, hauteur)?.data, chemin).toBe(attendu);
    }
  });
});

// ---------- Les noms longs, dans le navigateur ----------

// Aucun mot coupé sur l’aperçu des affiches : chaque mot d’un nom de club (un Range par mot) tient sur une seule ligne et
// reste dans sa colonne. Tous les 2 px, sans recharger (la feuille suit la fenêtre) : texte à 100 % de 320 à 1280 px ;
// à 150 et 200 % de 560 à 1280 px (là où « Juvent/us » et « Monac/o » se coupaient, de 720 à 760 px, et où un seuil
// reculé de 4 px coupait de nouveau des noms, sur 4 px). Au téléphone avec le texte agrandi, la feuille est plus étroite
// qu’un mot de 15 lettres larges, qui passe alors à la ligne (styles.css) : de 400 à 558 px, texte de 125 à 200 %, les
// noms réels seulement (« Nordsjælland », 12 lettres, y reste entier ; sous 388 px à 200 %, il se coupe).
// La semaine remplie, avec le nom le plus long que le générateur publie (« Nottingham Forest »), son mot le plus long
// (« Nordsjælland »), un nom à trait d’union (« Saint-Étienne ») et un nom inventé de 15 lettres sans espace
// (« Montwermalbourg ») face à la compétition la plus longue (« Trophée des champions ») ; sur l’affiche d’un bar, ses
// lignes (le Zinc des Amis) et son grand prochain match (le Café des Sports).
const NOM_INVENTE = 'Montwermalbourg';
const NOMS_LONGS = [
  ['m-not-mwb', '2026-10-24T16:15:00Z', 'Trophée des Champions', 'Nottingham Forest FC', NOM_INVENTE],
  ['m-mwb-juv', '2026-10-26T18:00:00Z', 'UEFA Conference League', NOM_INVENTE, 'Juventus'],
  ['m-mon-nor', '2026-10-28T20:00:00Z', 'UEFA Champions League', 'AS Monaco', 'FC Nordsjælland'],
  ['m-ste-lor', '2026-10-25T12:00:00Z', 'Ligue 1', 'AS Saint-Étienne', 'FC Lorient'],
];
const SOIREES_DES_NOMS_LONGS = [['b-zinc', 'm-mon-bre'], ['b-zinc', 'm-mwb-juv'], ['b-zinc', 'm-mon-nor'], ['b-zinc', 'm-rma-juv'], ['b-rennes', 'm-not-mwb'], ['b-rennes', 'm-mwb-juv']];
const AFFICHE_DE_RENNES = '/bar/le-cafe-des-sports-rennes/affiche/';
// Les balayages : [texte en %, de, à (px), les noms réels seulement].
const BALAYAGES = [[100, 320, 1280, false], [150, 560, 1280, false], [200, 560, 1280, false], ...[125, 150, 175, 200].map((p) => [p, 400, 558, true])];

test.describe('les noms longs, dans le navigateur', () => {
  let site;
  test.beforeAll(async () => {
    const dossier = dossierVide();
    const scenario = scenarioCharge();
    for (const [id, startAt, league, homeTeam, awayTeam] of NOMS_LONGS) scenario.matches.push({ id, startAt, league, homeTeam, awayTeam });
    for (const [bar, match] of SOIREES_DES_NOMS_LONGS) scenario.matchNights.push({ id: `n-${bar}-${match}`, status: 'OPEN', bar: { id: bar }, match: { id: match }, offer: null });
    await construireLeSiteDExemple(dossier, { rendu: null });
    await construire({ source: ecrireLeScenario(scenario), sortie: dossier, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu, rendu: null, qr, accepterLesSuppressions: true });
    site = await demarrerServeur(await portLibre(), -1, { dossier });
  });
  test.afterAll(async () => { await site?.arreter(); });

  const AFFICHES = [
    ['l’affiche de la semaine', OUVERTE, { lignes: ['Nottingham Forest – Montwermalbourg', 'Montwermalbourg – Juventus', 'Monaco – Nordsjælland', 'Saint-Étienne – Lorient', 'Real Madrid – Juventus', 'Monaco – Brest'] }],
    ['l’affiche d’un bar', AFFICHE_DU_ZINC, { lignes: ['Monaco – Brest', 'Montwermalbourg – Juventus', 'Monaco – Nordsjælland', 'Real Madrid – Juventus'], grand: 'PSG – Barça' }],
    ['le grand prochain match d’un bar', AFFICHE_DE_RENNES, { lignes: ['Montwermalbourg – Juventus'], grand: 'Nottingham Forest – Montwermalbourg' }],
  ];
  for (const [nom, chemin, attendu] of AFFICHES) {
    test(`${nom}, tous les 2 px, texte à 100 % dès 320 px, à 150 et 200 % dès 560 px, les noms réels dès 400 px de 125 à 200 % : chaque mot d’un nom de club sur une seule ligne, dans sa colonne`, async ({ page: onglet }) => {
      test.setTimeout(180_000);
      await onglet.setViewportSize({ width: 320, height: 800 });
      await onglet.goto(`${site.adresse}${chemin}`);
      await onglet.evaluate(() => document.fonts.ready);
      const ecarts = [];
      for (let largeur = 320; largeur <= 1280; largeur += 2) {
        const ici = BALAYAGES.filter(([, de, a]) => largeur >= de && largeur <= a);
        if (!ici.length) continue;
        await onglet.setViewportSize({ width: largeur, height: 800 });
        for (const [pourcent, , , reels] of ici) {
          await onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);
          const matchs = await motsDesNoms(onglet);
          const cas = `${largeur} px, ${pourcent} %`;
          expect(matchs.filter((m) => !m.grand).map((m) => m.nom), cas).toEqual(expect.arrayContaining(attendu.lignes));
          expect(matchs.filter((m) => m.grand).map((m) => m.nom), cas).toEqual(attendu.grand ? [attendu.grand] : []);
          for (const m of matchs) ecarts.push(...m.ecarts.filter((ecart) => !reels || !ecart.includes(`« ${NOM_INVENTE} »`)).map((ecart) => `${cas}, ${m.nom} : ${ecart}`));
        }
      }
      expect(ecarts).toEqual([]);
    });
  }
});

// Le jury du 22 décembre 2026 : la semaine d’avant Noël, onze matchs presque tous anglais, deux lignes par nom ; imprimée telle que la page
// la propose, le QR code partait seul sur une seconde feuille, alors que la page promet une feuille jusqu’à 14 matchs. Les contrôles ne
// connaissaient que des noms courts.
const PAIRES_LONGUES = [
  ['Brighton & Hove Albion FC', 'Nottingham Forest FC'], ['Nottingham Forest FC', 'Brighton & Hove Albion FC'], ['Crystal Palace FC', 'Brighton & Hove Albion FC'], ['Tottenham Hotspur FC', 'Nottingham Forest FC'],
  ['Brighton & Hove Albion FC', 'Crystal Palace FC'], ['Nottingham Forest FC', 'Newcastle United FC'], ['Newcastle United FC', 'Brighton & Hove Albion FC'], ['Manchester United FC', 'Nottingham Forest FC'],
  ['Atlético de Madrid', 'Real Sociedad'], ['Brighton & Hove Albion FC', 'Manchester City FC'], ['Nottingham Forest FC', 'Crystal Palace FC'], ['Tottenham Hotspur FC', 'Brighton & Hove Albion FC'],
  ['Manchester City FC', 'Nottingham Forest FC'], ['Brighton & Hove Albion FC', 'Tottenham Hotspur FC'],
];
const PAIRES_COURTES = [
  ['RC Lens', 'OGC Nice'], ['Paris Saint-Germain', 'RC Lens'], ['OGC Nice', 'Paris Saint-Germain'], ['Stade Brestois 29', 'RC Lens'], ['RC Lens', 'LOSC Lille'], ['LOSC Lille', 'OGC Nice'], ['OGC Nice', 'Stade Brestois 29'],
  ['Paris Saint-Germain', 'LOSC Lille'], ['LOSC Lille', 'Stade Brestois 29'], ['Stade Brestois 29', 'Paris Saint-Germain'], ['RC Lens', 'Paris Saint-Germain'], ['OGC Nice', 'RC Lens'], ['LOSC Lille', 'Paris Saint-Germain'], ['Stade Brestois 29', 'LOSC Lille'],
];
test.describe('une seule feuille jusqu’à 14 matchs, quels que soient les noms', () => {
  const sites = {};
  const pagesDuPdf = (pdf) => (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;
  const tailleDesNoms = (onglet) => onglet.evaluate(() => Number.parseFloat(document.querySelector('.affiche').style.getPropertyValue('--nom')));
  test.beforeAll(async () => {
    test.setTimeout(180_000);
    // Quatre matchs par jour sur sept jours : un court, un long, un court, un long.
    const jours = [22, 23, 24, 25, 26, 27, 28];
    const matches = PAIRES_LONGUES.flatMap((longue, i) => [longue, PAIRES_COURTES[i]].map(([homeTeam, awayTeam], j) => ({
      id: `m-${i}-${j}`, startAt: `2026-12-${jours[Math.floor(i / 2)]}T${15 + (i % 2) * 3 + j}:00:00Z`, league: j ? 'Ligue 1' : 'Premier League', homeTeam, awayTeam,
    })));
    for (const [nom, source] of [['reelle', `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`], ['noms', ecrireLeScenario({ matches, bars: [], matchNights: [] })]]) {
      const dossier = dossierVide();
      await construireLeSiteDExemple(dossier, { rendu: null });
      await construire({ source, sortie: dossier, maintenant: Date.parse('2026-12-22T08:00:00Z'), racine, contenu: sansBarPublie, rendu: null, qr, accepterLesSuppressions: true });
      sites[nom] = await demarrerServeur(await portLibre(), -1, { dossier });
    }
  });
  test.afterAll(async () => { for (const s of Object.values(sites)) await s.arreter(); });

  test('la vraie semaine du 22 décembre, onze matchs, rien de coché : une feuille en A4, une en A3', async ({ page: onglet }) => {
    await onglet.goto(`${sites.reelle.adresse}${OUVERTE}`);
    await expect.poll(() => tailleDesNoms(onglet)).toBeGreaterThan(0);
    await expect(onglet.locator('.affiche-ligne')).toHaveCount(11);
    expect(await tailleDesNoms(onglet), 'à peine plus petits').toBeGreaterThanOrEqual(17);
    expect(pagesDuPdf(await onglet.pdf({ format: 'A4' })), 'A4').toBe(1);
    await onglet.locator('#affiche-a3').check();
    expect(pagesDuPdf(await onglet.pdf({ format: 'A3' })), 'A3').toBe(1);
    // La mesure ne laisse rien dans la page.
    await expect(onglet.locator('.affiche-essai')).toHaveCount(0);
  });

  test('les 14 noms les plus longs, sur sept jours : une feuille ; les 14 plus courts : une feuille, à 20 points ; trois longs : 20 points ; tout : deux feuilles, à 20 points', async ({ page: onglet }) => {
    await onglet.goto(`${sites.noms.adresse}${OUVERTE}`);
    const cocher = async (longs, combien = 14) => {
      let n = 0;
      for (const ligne of await onglet.locator('.affiche-ligne').all()) {
        const long = (await ligne.locator('.affiche-competition').textContent()) === 'Premier League';
        const oui = long === longs && n < combien;
        await ligne.locator('.affiche-case').setChecked(oui);
        if (oui) n += 1;
      }
      expect(n).toBe(combien);
    };
    await expect(onglet.locator('.affiche-ligne')).toHaveCount(28);
    await expect.poll(() => tailleDesNoms(onglet)).toBe(20);
    expect(pagesDuPdf(await onglet.pdf({ format: 'A4' })), 'les 28 matchs').toBeGreaterThan(1);
    await cocher(true);
    expect(await onglet.locator('.affiche-jour:has(:checked)').count(), 'sur sept jours').toBe(7);
    const taille = await tailleDesNoms(onglet);
    expect(taille, 'encore lisibles').toBeGreaterThanOrEqual(12);
    expect(taille).toBeLessThan(20);
    for (const format of ['A4', 'A3']) { await onglet.locator(`#affiche-${format.toLowerCase()}`).check(); expect(pagesDuPdf(await onglet.pdf({ format })), `14 longs, ${format}`).toBe(1); }
    await onglet.locator('#affiche-a4').check();
    await cocher(false);
    expect(await tailleDesNoms(onglet), '14 courts').toBe(20);
    expect(pagesDuPdf(await onglet.pdf({ format: 'A4' })), '14 courts').toBe(1);
    await cocher(true, 3);
    expect(await tailleDesNoms(onglet), 'trois longs').toBe(20);
  });
});

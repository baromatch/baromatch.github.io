// Paris en carton (generateur/ville-en-carton.mjs, villes.mjs, quartiers.mjs ; ville.css, paris.css, arrondissement.css, autres-villes.css) : le plan qu’on touche, la pièce d’un
// arrondissement dans la main, le sous-bock d’une ville. Ce qui doit rester vrai, sans bar publié (la réalité d’aujourd’hui) et avec
// un bar dans le 10e et un dans le 11e (le scénario inventé) :
// - la vérité : une pièce n’est allumée que si un bar publié est dans l’arrondissement ; la scène dit combien, ou qu’il n’y en a pas ;
//   une autre ville dit qu’elle n’a pas de date, et ce que son fan peut faire dès aujourd’hui ;
// - les vingt numéros : chacun dans sa pièce, à l’encre pleine dès la première image, lisible au téléphone ; les pièces dans l’ordre
//   des arrondissements ; le doigt posé sur un numéro touche la bonne pièce ; sans script, chaque pièce est un lien ;
// - sous la souris, le doigt ou le clavier, la pièce se soulève et dit où elle mène ;
// - les mêmes vingt adresses, sur le papier, en grands numéros de 44 px au moins, cinq par rang, sans vingt arrêts de plus au clavier ;
// - les vrais voisins et les quatre quartiers de chaque arrondissement ;
// - le mouvement : une vague, une fois, en moins de deux secondes, par l’opacité et le transform seuls ; rien sous « réduire les
//   animations » ; et le temps qui reste arrive sans rien pousser ;
// - le bouton ambre, seul de son espèce, entier sur le premier écran (390 × 664 et 1366 × 768 compris).
// Les pages sont fabriquées en mémoire et servies à leur adresse ; leurs feuilles, leurs images et la police viennent du dépôt.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, SCENARIO, contenuDuScenario, PUBLIES_DU_SCENARIO } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { chargerLeQr } from '../generateur/qr.mjs';
import { TEXTES_QUARTIERS } from '../generateur/quartiers.mjs';
import { appuiDe, NOMBRE, numerosDesVoisins, voisinsDe } from '../generateur/ville-en-carton.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';

const PARIS = '/regarder-le-match/paris/';
const nomDe = (n) => (n === 1 ? '1er' : `${n}e`);
const VINGT = Array.from({ length: 20 }, (_, i) => i + 1);
const CHEMINS = VINGT.map((n) => `${PARIS}${nomDe(n)}/`);
const AUTRES = [['lyon', 'Lyon', 'l’OL', 'ol'], ['marseille', 'Marseille', 'l’OM', 'om'], ['lille', 'Lille', 'Lille', 'lille']];
const AMBRE = 'rgb(255, 177, 61)';
const VILLE_CSS = ['ville.css', 'paris.css', 'arrondissement.css', 'autres-villes.css'].map((f) => readFileSync(path.join(racine, f), 'utf8')).join('\n');

const sites = {};
test.beforeAll(async () => {
  // Deux sites à construire : plus que les 30 s d’un crochet ordinaire, sur une machine chargée.
  test.setTimeout(180_000);
  sites.sansBar = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, racine, contenu: chargerLeContenu(racine), qr: chargerLeQr().qr });
  sites.avecBars = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
});
const pageDe = (etat, chemin) => {
  const trouvee = sites[etat].pages.find((p) => p.chemin === chemin);
  expect(trouvee, `${etat} : ${chemin}`).toBeTruthy();
  return trouvee.contenu;
};
const sceneDe = (html) => html.split('<section class="scene')[1].split('</section>')[0];
const texteDe = (html) => html.replace(/<[^>]+>/g, ' ').replace(/[\s\u00a0]+/g, ' ');
// La page de l’état demandé, à son adresse. maintenant : l’horloge du visiteur ; calme : « réduire les animations ».
const ouvrir = async (onglet, etat, chemin, { largeur = 390, hauteur = 844, calme = true } = {}) => {
  await onglet.setViewportSize({ width: largeur, height: hauteur });
  await onglet.emulateMedia({ reducedMotion: calme ? 'reduce' : 'no-preference' });
  await onglet.unrouteAll();
  await onglet.route((url) => url.pathname.startsWith('/regarder-le-match/'), (route) => {
    const { pathname } = new URL(route.request().url());
    const page = sites[etat].pages.find((p) => p.chemin === pathname);
    return page ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: page.contenu }) : route.fulfill({ status: 404, body: '' });
  });
  await onglet.goto(chemin);
  await onglet.evaluate(() => document.fonts.ready);
};

// ---------- La vérité ----------

test('une pièce n’est allumée que si un bar publié est dans l’arrondissement', async () => {
  const allumees = (html) => [...sceneDe(html).matchAll(/<a href="\/regarder-le-match\/paris\/([^/]+)\/" class="est-allume"/g)].map(([, n]) => n);
  expect(allumees(pageDe('sansBar', PARIS))).toEqual([]);
  expect(pageDe('sansBar', PARIS)).toContain('<div class="ville" role="group"');
  expect(allumees(pageDe('avecBars', PARIS))).toEqual(['10e', '11e']);
  expect(pageDe('avecBars', PARIS)).toContain('<div class="ville ville--allumee" role="group"');
  // Le même scénario, un seul bar retiré de la liste des bars publiés : sa pièce s’éteint, celle de l’autre reste.
  const sansLeZinc = await construireEnMemoire({
    source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: { ...contenuDuScenario(), publies: PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-zinc') },
  });
  expect(allumees(sansLeZinc.pages.find((p) => p.chemin === PARIS).contenu)).toEqual(['10e']);
  // La page d’un arrondissement : sa pièce, et celles de ses voisins, disent la même chose que le plan.
  for (const [etat, avec] of [['sansBar', []], ['avecBars', [10, 11]]]) {
    for (const n of VINGT) {
      const scene = sceneDe(pageDe(etat, CHEMINS[n - 1]));
      expect(scene.includes('tenue--allumee'), `${etat}, ${nomDe(n)}`).toBe(avec.includes(n));
      const voisins = [...scene.matchAll(/<a href="\/regarder-le-match\/paris\/(\d+)er?\/"([^>]*)>/g)].map(([, v, suite]) => [Number(v), suite.includes('est-allume')]);
      expect(voisins.sort(([a], [b]) => a - b), `${etat}, les voisins du ${nomDe(n)}`).toEqual(voisinsDe(n).map((v) => [v, avec.includes(v)]));
    }
  }
});

test('la scène dit ce qui est vrai : aucun bar, ou combien ; et la même ligne que l’accueil à côté du bouton', () => {
  // Un arrondissement qui a des bars : combien, en haut du papier qui les nomme (tests/bar-chez-ses-voisines.spec.mjs).
  const verite = (html) => sceneDe(html).match(/<p class="(?:scene__verite|chez__titre)">([^<]*)<\/p>/)?.[1].replace(/\u00a0/g, ' ') ?? null;
  expect(verite(pageDe('sansBar', PARIS))).toBe('Aucun bar de Paris n’est encore sur Baromatch.');
  expect(verite(pageDe('avecBars', PARIS))).toBe('2 bars de Paris sont sur Baromatch.');
  expect(verite(pageDe('avecBars', CHEMINS[10]))).toBe('1 bar du 11e diffuse ce match.');
  // Un arrondissement qui n’en a pas dit aussi où chercher le bar qu’on appelle, avec les mots de « Ce soir ».
  expect(verite(pageDe('avecBars', CHEMINS[11]))).toBe('Quel bar ? Cherche « bar sportif » sur la carte de ton téléphone. Aucun bar du 12e n’est encore sur Baromatch.');
  expect(verite(pageDe('sansBar', '/regarder-le-match/'))).toBe('Aucun bar n’est encore sur Baromatch.');
  for (const chemin of [PARIS, CHEMINS[10], '/regarder-le-match/lyon/', '/regarder-le-match/']) {
    expect(sceneDe(pageDe('sansBar', chemin)), chemin).toMatch(/<a class="scene__bouton" href="#attente">Me prévenir<\/a>\s*<p class="scene__etat">On t’écrit quand l’appli ouvre dans ta ville\. Gratuite, en test sur iPhone et Android\.<\/p>/);
    expect(pageDe('sansBar', chemin).match(/<form class="attente" id="attente"/g), chemin).toHaveLength(1);
    // Une phrase dit ce qu’est Baromatch, ou où il commence, avant le bouton.
    const quoi = chemin === CHEMINS[10] ? /Bientôt, plus besoin d’appeler : Baromatch te trouve le bar et garde ta place\. Me prévenir/ : /Baromatch t’aidera à trouver un bar qui passe ton match|Baromatch commence à Paris/;
    expect(texteDe(sceneDe(pageDe('sansBar', chemin))), chemin).toMatch(quoi);
  }
});

// Le chapitre « À Lyon, dès aujourd’hui », et ce qu’il propose.
const FEUILLE_DU_PATRON = '/matchs/affiche/pour-le-patron/';
const desAujourdhui = (html) => html.split('id="titre-bars"')[1].split('</section>')[0];
const gestesDe = (html) => [...desAujourdhui(html).matchAll(/<a href="([^"]+)"><small>/g)].map(([, adresse]) => adresse);
test('Lyon, Marseille, Lille : pas de date, aucune promesse, et ce que leur fan peut faire dès aujourd’hui', () => {
  for (const [cle, nom, club, cleDuClub] of AUTRES) {
    const html = pageDe('sansBar', `/regarder-le-match/${cle}/`);
    expect(texteDe(sceneDe(html)), nom).toContain(`Baromatch commence à Paris, et n’a pas de date pour ${nom}. Me prévenir`);
    const chapitre = desAujourdhui(html);
    expect(texteDe(chapitre), nom).toContain(`À ${nom}, dès aujourd’hui`);
    expect(texteDe(chapitre), nom).toContain(`Aucun bar de ${nom} n’est encore sur Baromatch.`);
    expect(gestesDe(html), nom).toEqual(['#attente', `/agenda/#club-${cleDuClub}`, FEUILLE_DU_PATRON, '/pour-les-bars.html#proposer']);
    expect(texteDe(chapitre), nom).toContain(`Les matchs de ${club} dans ton agenda`);
    // La page mène aux matchs du club de la ville.
    expect(html, nom).toContain(`<li class="regarder-suite"><a href="/matchs/club/${cleDuClub}/">Les matchs de ${club}</a></li>`);
    expect(texteDe(html), nom).not.toMatch(/bientôt à (?:Lyon|Marseille|Lille)|ouvre à (?:Lyon|Marseille|Lille)/);
  }
  // L’agenda a bien une ligne à cette ancre, pour chacun.
  const agenda = pageDe('sansBar', '/agenda/');
  for (const [, , , cle] of AUTRES) expect(agenda).toContain(`id="club-${cle}"`);
});

test('la feuille à laisser au patron : une ville y mène quand la page est écrite, et seulement alors ; sans elle, les trois autres lignes', async () => {
  test.setTimeout(120_000);
  const contenu = chargerLeContenu(racine);
  const appliOuverte = { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: '' } } };
  const ecriteDans = (site) => site.pages.some((p) => p.chemin === FEUILLE_DU_PATRON);
  expect(ecriteDans(sites.sansBar), 'avec l’encodeur des QR codes, la feuille est écrite').toBe(true);
  // Sans l’encodeur des QR codes ; puis l’appli ouverte, tant que la phrase de la feuille pour ce jour-là n’est pas écrite.
  for (const [cas, reglage] of [['sans l’encodeur', { contenu, qr: null }], ['l’appli ouverte', { contenu: appliOuverte, qr: chargerLeQr().qr }]]) {
    const site = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, racine, ...reglage });
    const ecrite = ecriteDans(site);
    if (cas === 'sans l’encodeur') expect(ecrite, cas).toBe(false);
    for (const [cle, nom, , cleDuClub] of AUTRES) {
      const html = site.pages.find((p) => p.chemin === `/regarder-le-match/${cle}/`).contenu;
      expect(gestesDe(html), `${cas}, ${nom}`).toEqual(['#attente', `/agenda/#club-${cleDuClub}`, ...(ecrite ? [FEUILLE_DU_PATRON] : []), '/pour-les-bars.html#proposer']);
      expect(desAujourdhui(html), `${cas}, ${nom} : aucune ligne vide`).not.toMatch(/<li[^>]*>\s*<\/li>/);
    }
    expect(site.pages.filter((p) => p.contenu.includes('pour-le-patron') && p.chemin !== FEUILLE_DU_PATRON).length > 0, cas).toBe(ecrite);
  }
});

test('« Les villes » : sous chaque ville, ses bars ou « Pas encore de bar », puis le prochain match d’un de ses clubs, avec son jour', () => {
  const lignes = [...pageDe('sansBar', '/regarder-le-match/').matchAll(/<p class="regarder-carte__lieu">(.*?)<\/p>/gs)].map(([, l]) => texteDe(l).trim());
  expect(lignes).toHaveLength(4);
  for (const l of lignes) expect(l).toMatch(/^Pas encore de bar Prochain match : [^–]+ – [^,]+, (?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d+(?:er)? \p{L}+/u);
});

test('pendant un match : la première ligne est toujours celui que la scène compte ; la soirée commencée passe en dernier, et le dit ; sans bar, un match commencé n’est plus un prochain match', async () => {
  test.setTimeout(120_000);
  const pageA = (site, chemin) => site.pages.find((p) => p.chemin === chemin).contenu;
  const lignes = (html) => html.split('<ul class="rangs')[1].split('\n</ul>\n')[0].split(/<li>(?=<(?:div|a|span) class="rang)/).slice(1).map((l) => ({
    match: l.match(/regarder-matchs__nom">([^<]+)</)[1].replace(/\u00a0/g, ' '), debut: Date.parse(l.match(/datetime="([^"]+)"/)[1]), commence: texteDe(l).includes('Commencé'),
  }));
  // Le match que la scène nomme : sur sa ligne quand un bar le passe ; sans bar, dans la phrase à dire au téléphone.
  const compteDe = (html) => sceneDe(html).match(/<p class="prochain">\s*<(?:a|strong)[^>]*>([^<]+)</)?.[1] ?? texteDe(sceneDe(html)).match(/« Vous passez (.+?),? (?:(?:\p{L}+ \d+ )?à \d\d:\d\d,|avec le son)/u)?.[1];
  // Trente minutes après le premier coup d’envoi de la liste : sans bar (la semaine enregistrée), puis avec des bars (le scénario).
  const reglages = { sansBar: { source: `capture:${CAPTURE}`, contenu: chargerLeContenu(racine) }, avecBars: { source: `scenario:${SCENARIO}`, contenu: contenuDuScenario() } };
  for (const etat of ['sansBar', 'avecBars']) {
    const avant = lignes(pageDe(etat, CHEMINS[10]));
    expect(compteDe(pageDe(etat, CHEMINS[10])), `${etat}, avant`).toBe(avant[0].match);
    expect(avant.filter((l) => l.commence), `${etat}, avant`).toEqual([]);
    const site = await construireEnMemoire({ ...reglages[etat], racine, maintenant: avant[0].debut + 30 * 60_000 });
    const pendant = lignes(pageA(site, CHEMINS[10]));
    expect(compteDe(pageA(site, CHEMINS[10])), `${etat}, pendant`).toBe(pendant[0].match);
    if (etat === 'sansBar') {
      expect(pendant.filter((l) => l.commence || l.debut <= avant[0].debut), 'sans bar').toEqual([]);
    } else {
      expect(pendant.map((l) => l.commence), 'les soirées commencées ferment la liste').toEqual([...pendant].map((l) => l.commence).sort((a, b) => a - b));
      expect(pendant.at(-1)).toMatchObject({ match: avant[0].match, commence: true });
      const paris = lignes(pageA(site, PARIS));
      expect(paris[0].commence, 'Paris : la première ligne est à venir').toBe(false);
      expect(paris.at(-1).commence, 'Paris : la dernière a commencé').toBe(true);
    }
  }
  // Deux heures vingt après le coup d’envoi d’un match de Ligue 1 : il est joué (etatDuMatch, scene.mjs), il quitte ces listes.
  const league1 = lignes(pageDe('avecBars', PARIS)).find((l) => l.match === 'PSG – OL');
  const joue = await construireEnMemoire({ ...reglages.avecBars, racine, maintenant: league1.debut + 140 * 60_000 });
  expect(lignes(pageA(joue, PARIS)).map((l) => l.match)).toEqual(['Le Havre – PSG']);
  expect(texteDe(pageA(joue, CHEMINS[10]).split('id="titre-semaine"')[1].split('</section>')[0])).not.toContain('PSG – OL');
});

// Paris tel qu’il est : deux arrondissements qui partagent une rue ou la Seine ; et ceux qui ne se touchent qu’à un carrefour
// (Belleville, la place de Clichy, le pont Saint-Michel), que le plan peut nommer ou non.
const BORDS = {
  1: [2, 3, 4, 6, 7, 8, 9], 2: [1, 3, 9, 10], 3: [1, 2, 4, 10, 11], 4: [1, 3, 5, 11, 12], 5: [4, 6, 12, 13, 14], 6: [1, 5, 7, 14, 15],
  7: [1, 6, 8, 15, 16], 8: [1, 7, 9, 16, 17], 9: [1, 2, 8, 10, 18], 10: [2, 3, 9, 11, 18, 19], 11: [3, 4, 10, 12, 20], 12: [4, 5, 11, 13, 20],
  13: [5, 12, 14], 14: [5, 6, 13, 15], 15: [6, 7, 14, 16], 16: [7, 8, 15, 17], 17: [8, 16, 18], 18: [9, 10, 17, 19], 19: [10, 18, 20], 20: [11, 12, 19],
};
const CARREFOURS = [[11, 19], [10, 20], [9, 17], [8, 18], [4, 6]];
test('les voisins d’un arrondissement sont ses vrais voisins, dans les deux sens ; ses quartiers sont quatre, chacun à un seul arrondissement', () => {
  expect(NOMBRE).toBe(20);
  for (const n of VINGT) {
    const lus = voisinsDe(n);
    for (const v of BORDS[n]) expect(lus, `le ${nomDe(n)} touche le ${nomDe(v)}`).toContain(v);
    for (const v of lus) {
      expect(BORDS[n].includes(v) || CARREFOURS.some((c) => c.includes(n) && c.includes(v)), `le ${nomDe(n)} ne touche pas le ${nomDe(v)}`).toBe(true);
      expect(voisinsDe(v), `le ${nomDe(v)} touche aussi le ${nomDe(n)}`).toContain(n);
    }
  }
  const { quartiers } = TEXTES_QUARTIERS.villes.paris;
  expect(Object.keys(quartiers).map(Number)).toEqual(VINGT);
  expect(Object.values(quartiers).map((q) => q.length)).toEqual(VINGT.map(() => 4));
  expect(new Set(Object.values(quartiers).flat()).size, 'quatre-vingts quartiers, aucun deux fois').toBe(80);
  for (const n of VINGT) for (const q of quartiers[n]) expect(texteDe(pageDe('sansBar', CHEMINS[n - 1])), `le ${nomDe(n)}`).toContain(q);
});

test('aucun ambre dans les dessins, aucun style en ligne, aucun « ! » ni « % » sur les scènes', () => {
  expect(VILLE_CSS).not.toMatch(/#FFB13D|255, 177, 61|--ambre/i);
  for (const etat of ['sansBar', 'avecBars']) {
    for (const chemin of [PARIS, ...CHEMINS, '/regarder-le-match/lyon/', '/regarder-le-match/']) {
      const scene = sceneDe(pageDe(etat, chemin));
      expect(scene, `${etat} ${chemin}`).not.toMatch(/FFB13D|\sstyle=/i);
      expect(texteDe(scene), `${etat} ${chemin}`).not.toMatch(/[!%]/);
    }
  }
});

// ---------- Le plan, sous le doigt ----------

// Ce qu’on voit de chaque pièce : son numéro (les chiffres seuls, sans le petit « e »), s’il tient dans son contour, et ce que touche
// un doigt posé en son milieu.
const lireLesPieces = (onglet) => onglet.evaluate(() => [...document.querySelectorAll('.ville__pieces a')].map((a) => {
  const piece = a.querySelector('.trou');
  const texte = a.querySelector('.leve text');
  const echelle = piece.getScreenCTM();
  const vers = echelle.inverse();
  const dans = (x, y) => piece.isPointInFill(new DOMPoint(x, y).matrixTransform(vers));
  const plage = document.createRange();
  plage.selectNode(texte.firstChild);
  const r = plage.getBoundingClientRect();
  const s = getComputedStyle(texte);
  // La hauteur d’un chiffre : du pied (y) à 0,7 fois le corps au-dessus.
  const taille = parseFloat(s.fontSize) * echelle.a;
  const pied = new DOMPoint(0, Number(texte.getAttribute('y'))).matrixTransform(echelle).y;
  const [haut, x, y] = [pied - taille * 0.7, (r.left + r.right) / 2, pied - taille * 0.35];
  const opacites = [];
  for (let n = texte; n && n !== document.body; n = n.parentElement) opacites.push(Number(getComputedStyle(n).opacity));
  const boite = piece.getBoundingClientRect();
  return {
    adresse: a.getAttribute('href'), nom: a.getAttribute('aria-label'), dit: texte.textContent, taille,
    dedans: [[r.left, haut], [r.right, haut], [r.left, pied], [r.right, pied]].every(([px, py]) => dans(px, py)),
    encre: s.fill, opacite: Math.min(...opacites), touche: document.elementFromPoint(x, y)?.closest('a')?.getAttribute('href') ?? null,
    ecran: boite.left >= 0 && boite.right <= document.documentElement.clientWidth,
  };
}));

test.describe('le plan de Paris', () => {
  for (const [largeur, hauteur, corps] of [[390, 844, 20], [360, 640, 12], [768, 1024, 24], [1440, 900, 34], [1920, 1080, 34]]) {
    test(`${largeur} × ${hauteur} : vingt numéros dans l’ordre, chacun dans sa pièce, à l’encre pleine, et le doigt posé dessus touche la bonne`, async ({ page: onglet }) => {
      await ouvrir(onglet, 'sansBar', PARIS, { largeur, hauteur });
      const lus = await lireLesPieces(onglet);
      expect(lus.map((l) => l.adresse)).toEqual(CHEMINS);
      expect(lus.map((l) => l.dit)).toEqual(VINGT.map(nomDe));
      expect(lus.map((l) => l.nom)).toEqual(VINGT.map((n) => `Où regarder le match dans le ${nomDe(n)}`));
      expect(lus.filter((l) => !l.dedans).map((l) => l.dit), 'un numéro qui sort de sa pièce').toEqual([]);
      expect(lus.filter((l) => l.touche !== l.adresse).map((l) => `${l.dit} → ${l.touche}`), 'le doigt sur un numéro touche une autre pièce').toEqual([]);
      expect([...new Set(lus.map((l) => `${l.encre} ${l.opacite}`))], 'la même encre, pleine, partout').toEqual(['rgb(20, 21, 31) 1']);
      expect(Math.min(...lus.map((l) => l.taille)), 'le plus petit numéro').toBeGreaterThanOrEqual(corps);
      expect(lus.filter((l) => !l.ecran).map((l) => l.dit), 'une pièce qui sort de l’écran').toEqual([]);
      // Rien ne se pose sur le bouton.
      expect(await onglet.evaluate(() => {
        const b = document.querySelector('.scene__bouton').getBoundingClientRect();
        return [0.1, 0.5, 0.9].map((k) => document.elementFromPoint(b.left + b.width * k, (b.top + b.bottom) / 2)?.className);
      })).toEqual(['scene__bouton', 'scene__bouton', 'scene__bouton']);
    });
  }

  // Le titre, la phrase, ce qui est vrai, la note, « Choisis ton arrondissement » et la phrase d’une pièce soulevée : pour chaque ligne, la
  // distance au contour de pièce le plus proche. (La ville de la page en anglais a la même vérification : anglais-scenes.spec.mjs.)
  test('aucun mot de la scène ne touche la ville : 24 px d’air de 1024 à 1920 px, 12 px au téléphone et sur une tablette', async ({ page: onglet }) => {
    test.setTimeout(90_000);
    for (const etat of ['sansBar', 'avecBars']) {
      await ouvrir(onglet, etat, PARIS, { largeur: 1024, hauteur: 768 });
      for (const [largeur, hauteur, air] of [[1024, 768, 24], [1180, 820, 24], [1280, 720, 24], [1280, 900, 24], [1366, 768, 24], [1440, 900, 24], [1536, 864, 24], [1728, 1117, 24], [1920, 1080, 24], [768, 1024, 12], [390, 844, 12], [390, 664, 12]]) {
        await onglet.setViewportSize({ width: largeur, height: hauteur });
        const mots = await onglet.evaluate(() => {
          const contours = [...document.querySelectorAll('.trou')].flatMap((t) => { const m = t.getScreenCTM(); const l = t.getTotalLength(); return Array.from({ length: 120 }, (_, i) => t.getPointAtLength((l * i) / 120).matrixTransform(m)); });
          return [...document.querySelectorAll('.titre__h > span, .scene__phrase, .scene__verite, .scene__etat, .ville__pieces .dit')].map((n) => {
            const plage = document.createRange();
            plage.selectNodeContents(n);
            // Une ligne : la hauteur d’une capitale autour de son milieu.
            const capitale = parseFloat(getComputedStyle(n).fontSize) * (n.getScreenCTM?.().a ?? 1) * 0.36;
            const lignes = [...plage.getClientRects()].filter((r) => r.width > 4).map((r) => ({ g: r.left, d: r.right, h: (r.top + r.bottom) / 2 - capitale, b: (r.top + r.bottom) / 2 + capitale }));
            const air = Math.min(...lignes.flatMap((r) => contours.map((c) => Math.hypot(Math.max(r.g - c.x, 0, c.x - r.d), Math.max(r.h - c.y, 0, c.y - r.b)))));
            return { dit: n.textContent.trim().slice(0, 40), lignes: lignes.length, air: Math.round(air) };
          });
        });
        expect(mots.length, 'le titre, la phrase, la vérité, la note, l’invitation, une phrase par pièce').toBe(26);
        expect(mots.filter((m) => !m.lignes || m.air < air), `${etat}, ${largeur} × ${hauteur} : moins de ${air} px d’air`).toEqual([]);
      }
    }
  });

  test('dès la première image, avant que la vague passe : chaque numéro est déjà à l’encre pleine, dans sa pièce', async ({ page: onglet }) => {
    await ouvrir(onglet, 'sansBar', PARIS, { calme: false });
    await onglet.evaluate(() => { for (const a of document.getAnimations()) if (a.timeline === document.timeline) { a.pause(); a.currentTime = 0; } });
    const lus = await lireLesPieces(onglet);
    expect([...new Set(lus.map((l) => `${l.encre} ${l.opacite}`))]).toEqual(['rgb(20, 21, 31) 1']);
    expect(lus.filter((l) => !l.dedans).map((l) => l.dit)).toEqual([]);
  });

  test('sous la souris, la pièce se soulève et dit où elle mène ; elle seule ; les autres ne bougent pas', async ({ page: onglet }) => {
    await ouvrir(onglet, 'sansBar', PARIS, { largeur: 1440, hauteur: 900 });
    const etat = () => onglet.evaluate(() => [...document.querySelectorAll('.ville__pieces a')].filter((a) => getComputedStyle(a.querySelector('.leve')).transform !== 'none').map((a) => ({
      dit: [...a.querySelectorAll('.dit')].filter((t) => getComputedStyle(t).opacity === '1').map((t) => t.textContent).join(), corps: getComputedStyle(a.querySelector('.corps')).opacity,
    })));
    const invite = () => onglet.locator('.dit--invite').evaluate((t) => Number(getComputedStyle(t).opacity));
    expect(await etat()).toEqual([]);
    await expect(onglet.locator('.dit--invite')).toHaveText('Choisis ton arrondissement');
    expect(await invite()).toBeGreaterThan(0.5);
    for (const n of [1, 4, 11, 16, 20]) {
      const b = await onglet.locator(`.ville__pieces a[href$="/${nomDe(n)}/"] .leve text`).boundingBox();
      await onglet.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      expect(await etat(), nomDe(n)).toEqual([{ dit: `Où regarder le match dans le ${nomDe(n)}`, corps: '1' }]);
      expect(await invite(), 'l’invitation laisse la place à la phrase').toBe(0);
    }
    await onglet.mouse.move(5, 895);
    expect(await etat()).toEqual([]);
    // Au retour d’un arrondissement, sa pièce a le focus : elle reste levée, jusqu’à ce que la souris passe sur une autre.
    await onglet.locator('.ville__pieces a').nth(12).evaluate((a) => { a.addEventListener('click', (clic) => clic.preventDefault()); });
    const treize = await onglet.locator('.ville__pieces a[href$="/13e/"] .leve text').boundingBox();
    await onglet.mouse.click(treize.x + treize.width / 2, treize.y + treize.height / 2);
    await onglet.mouse.move(5, 895);
    expect((await etat()).map((l) => l.dit)).toEqual(['Où regarder le match dans le 13e']);
    const quatre = await onglet.locator('.ville__pieces a[href$="/4e/"] .leve text').boundingBox();
    await onglet.mouse.move(quatre.x + quatre.width / 2, quatre.y + quatre.height / 2);
    expect((await etat()).map((l) => l.dit), 'une seule à la fois').toEqual(['Où regarder le match dans le 4e']);
  });

  test('au doigt : la pièce touchée se soulève avant même la fin de la vague, le reste tant que sa page arrive, puis l’ouvre', async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const onglet = await contexte.newPage();
    await ouvrir(onglet, 'sansBar', PARIS, { calme: false });
    const b = await onglet.locator('.ville__pieces a[href$="/13e/"] .leve text').boundingBox();
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    // La vague arrêtée en route : la pièce touchée n’attend pas son tour. Un réseau lent : sa page met plus d’une demi-seconde à arriver.
    // Pendant ce temps, à chaque image, la page note quelles pièces sont levées : aucune, puis celle qu’on a touchée, elle seule, jusqu’au bout
    // (un navigateur qui oublie « :hover » et « :active » dès le doigt levé garde le focus).
    await onglet.route(`**${CHEMINS[12]}`, async (route) => {
      await new Promise((suite) => { setTimeout(suite, 700); });
      await route.fulfill({ contentType: 'text/html; charset=utf-8', body: pageDe('sansBar', CHEMINS[12]) });
    });
    await onglet.evaluate(async () => {
      const vague = document.getAnimations().filter((a) => a.timeline === document.timeline);
      for (const a of vague) { a.pause(); a.currentTime = 300; }
      // La pause demandée ici prend une image. Touchée avant, dans Chrome 141, la pièce se levait, puis la pause arrivait et la vague la
      // reprenait : un état que seul ce test fabrique.
      await Promise.all(vague.map((a) => a.ready));
      const vues = [];
      const noter = () => {
        const levees = [...document.querySelectorAll('.ville__pieces a')].filter((a) => getComputedStyle(a.querySelector('.leve')).animationName === 'none' && getComputedStyle(a.querySelector('.corps')).opacity === '1').map((a) => a.getAttribute('href')).join();
        if (vues.at(-1) !== levees) { vues.push(levees); sessionStorage.setItem('levees', JSON.stringify(vues)); }
        requestAnimationFrame(noter);
      };
      noter();
    });
    await onglet.touchscreen.tap(x, y);
    await onglet.waitForURL(`**${CHEMINS[12]}`);
    expect(await onglet.evaluate(() => JSON.parse(sessionStorage.getItem('levees'))), 'les pièces levées, image après image').toEqual(['', CHEMINS[12]]);
    await expect(onglet.locator('h1')).toHaveText('Où regarder le match dans le 13e');
    await contexte.close();
  });

  test('au clavier : vingt arrêts, de 1 à 20, chacun soulevé et entouré ; Entrée ouvre l’arrondissement ; les numéros du papier n’en ajoutent pas', async ({ page: onglet }) => {
    await ouvrir(onglet, 'sansBar', PARIS);
    await onglet.locator('.menu a').last().focus();
    for (let i = 0; i < 6 && !(await onglet.evaluate(() => Boolean(document.activeElement.closest('.ville__pieces')))); i += 1) await onglet.keyboard.press('Tab');
    const arrets = [];
    for (let i = 0; i < 20; i += 1) {
      arrets.push(await onglet.evaluate(() => {
        const a = document.activeElement;
        const face = a.querySelector?.('.face');
        return { adresse: a.getAttribute('href'), leve: face ? getComputedStyle(a.querySelector('.leve')).transform !== 'none' : false, trait: face ? `${getComputedStyle(face).stroke} ${parseFloat(getComputedStyle(face).strokeWidth) >= 6}` : '' };
      }));
      await onglet.keyboard.press('Tab');
    }
    expect(arrets).toEqual(CHEMINS.map((adresse) => ({ adresse, leve: true, trait: 'rgb(10, 11, 16) true' })));
    // Après le vingtième : le bouton de la page, pas un second tour des vingt.
    expect(await onglet.evaluate(() => document.activeElement.className)).toBe('scene__bouton');
    expect(await onglet.locator('.numeros a').evaluateAll((liens) => liens.every((a) => a.tabIndex === -1))).toBe(true);
    await onglet.locator('.ville__pieces a').nth(10).focus();
    await onglet.keyboard.press('Enter');
    await onglet.waitForURL(`**${CHEMINS[10]}`);
    await expect(onglet.locator('h1')).toHaveText('Où regarder le match dans le 11e');
  });

  test('sans JavaScript : chaque pièce est un lien, et mène à son arrondissement', async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const onglet = await contexte.newPage();
    await onglet.route((url) => url.pathname.startsWith('/regarder-le-match/'), (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: pageDe('sansBar', new URL(route.request().url()).pathname) }));
    await onglet.goto(PARIS);
    const b = await onglet.locator('.ville__pieces a[href$="/20e/"] .leve text').boundingBox();
    await onglet.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await onglet.waitForURL(`**${CHEMINS[19]}`);
    await contexte.close();
  });

  test('avec des bars : leurs pièces allumées, leur nombre dit dans le lien et sous le plan ; une pièce sans bar reste dans l’ombre, même soulevée', async ({ page: onglet }) => {
    await ouvrir(onglet, 'avecBars', PARIS, { largeur: 1440, hauteur: 900 });
    await expect(onglet.locator('.ville__pieces a.est-allume')).toHaveCount(2);
    await expect(onglet.locator('.ville__pieces a[href$="/11e/"]')).toHaveAttribute('aria-label', 'Où regarder le match dans le 11e · 1 bar');
    const clarte = (n) => onglet.locator(`.ville__pieces a[href$="/${nomDe(n)}/"]`).evaluate((a) => {
      const [r, v, b] = getComputedStyle(a.querySelector('.face')).fill.match(/\d+/g).map(Number);
      return { corps: getComputedStyle(a.querySelector('.corps')).opacity, clair: (r + v + b) / 3 > 200 };
    });
    expect(await clarte(11)).toEqual({ corps: '1', clair: true });
    expect(await clarte(16)).toEqual({ corps: '0', clair: false });
    const b = await onglet.locator('.ville__pieces a[href$="/16e/"] .leve text').boundingBox();
    await onglet.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    expect(await clarte(16), 'soulevé, le 16e n’a pas l’air d’avoir un bar').toEqual({ corps: '1', clair: false });
  });
});

// ---------- Les vingt numéros, sur le papier ----------

test.describe('les vingt numéros sur le papier', () => {
  for (const [etat, chemin] of [['sansBar', PARIS], ['avecBars', PARIS], ['sansBar', CHEMINS[10]], ['avecBars', CHEMINS[10]]]) {
    test(`${chemin}, ${etat === 'sansBar' ? 'sans bar' : 'avec des bars'} : cinq par rang, dans l’ordre, 44 px au moins, de 320 à 1440 px ; à 200 %, aucun ne déborde`, async ({ page: onglet }) => {
      await ouvrir(onglet, etat, chemin);
      const lireLesCases = () => onglet.locator('.numeros a').evaluateAll((liens) => liens.map((a) => {
        const r = a.getBoundingClientRect();
        const plage = document.createRange();
        plage.selectNodeContents(a);
        const t = [...plage.getClientRects()].filter((c) => c.width > 1);
        return { adresse: a.getAttribute('href'), x: Math.round(r.x), y: Math.round(r.y), l: r.width, h: r.height, plein: t.every((c) => c.left >= r.left - 0.5 && c.right <= r.right + 0.5) };
      }));
      for (const largeur of [320, 390, 1440]) {
        await onglet.setViewportSize({ width: largeur, height: 844 });
        const cases = await lireLesCases();
        expect(cases.map((c) => c.adresse)).toEqual(CHEMINS);
        expect(cases.filter((c) => c.l < 44 || c.h < 44).map((c) => c.adresse), `${largeur} px`).toEqual([]);
        expect(cases.filter((c) => !c.plein).map((c) => c.adresse), `${largeur} px : un numéro qui déborde de sa case`).toEqual([]);
        expect(new Set(cases.map((c) => c.x)).size, `${largeur} px : cinq colonnes`).toBe(5);
        expect(new Set(cases.map((c) => c.y)).size, `${largeur} px : quatre rangs`).toBe(4);
      }
      await onglet.setViewportSize({ width: 320, height: 844 });
      await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      const grandes = await lireLesCases();
      expect(grandes.map((c) => c.adresse)).toEqual(CHEMINS);
      expect(grandes.filter((c) => !c.plein || c.l < 44 || c.h < 44).map((c) => c.adresse), '320 px, texte à 200 %').toEqual([]);
    });
  }
});

// ---------- Le mouvement ----------

test.describe('le mouvement', () => {
  const lire = (onglet) => onglet.evaluate(() => document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => ({
    nom: a.animationName, fin: a.effect.getComputedTiming().endTime, cible: a.effect.target?.closest('a')?.getAttribute('href') ?? '', debut: a.effect.getComputedTiming().delay,
    proprietes: [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((k) => !['offset', 'computedOffset', 'easing', 'composite'].includes(k)),
  })));

  test('à l’arrivée, une vague du 1er au 20e, une fois, en moins de deux secondes, par l’opacité et le transform seuls', async ({ page: onglet }) => {
    await onglet.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { for (const a of document.getAnimations()) a.pause(); }); });
    for (const [etat, chemin] of [['sansBar', PARIS], ['avecBars', PARIS], ['sansBar', CHEMINS[10]], ['sansBar', '/regarder-le-match/lyon/'], ['sansBar', '/regarder-le-match/']]) {
      await ouvrir(onglet, etat, chemin, { calme: false });
      const animations = await lire(onglet);
      expect(animations.length, `${etat} ${chemin}`).toBeGreaterThan(0);
      expect(Math.max(...animations.map((a) => a.fin)), `${etat} ${chemin} : la fin du dernier mouvement`).toBeLessThanOrEqual(2000);
      expect([...new Set(animations.flatMap((a) => a.proprietes))].sort().filter((p) => p !== 'opacity' && p !== 'transform'), `${etat} ${chemin}`).toEqual([]);
      const vague = animations.filter((a) => a.nom === 'soulever').sort((a, b) => a.debut - b.debut).map((a) => a.cible);
      if (chemin === PARIS) expect(vague, etat).toEqual(etat === 'sansBar' ? CHEMINS : [CHEMINS[9], CHEMINS[10]]);
    }
  });

  test('« réduire les animations » : rien ne bouge à l’arrivée, une pièce est soulevée tout de suite, sans glisser', async ({ page: onglet }) => {
    for (const chemin of [PARIS, CHEMINS[10], '/regarder-le-match/lyon/', '/regarder-le-match/']) {
      await ouvrir(onglet, 'sansBar', chemin, { calme: true });
      expect(await lire(onglet), chemin).toEqual([]);
    }
    await ouvrir(onglet, 'sansBar', PARIS, { calme: true });
    const duree = () => onglet.locator('.ville__pieces .leve').first().evaluate((g) => parseFloat(getComputedStyle(g).transitionDuration));
    expect(await duree()).toBe(0);
    await onglet.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await duree()).toBeGreaterThan(0);
    expect(await duree()).toBeLessThan(0.5);
  });

  test('du plan à un arrondissement : la caméra plonge vers sa pièce, en moins d’une demi-seconde, seulement si le mouvement est permis', () => {
    // Tout ce qui suit est écrit dans « pas de réduction des animations », dans chaque feuille.
    const permis = VILLE_CSS.split('@media (prefers-reduced-motion: no-preference) {').slice(1).map((m) => m.split('\n}')[0]).join('\n');
    for (const mot of ['view-transition', 'animation:', 'transition:']) expect(VILLE_CSS.split(mot).length, mot).toBe(permis.split(mot).length);
    expect([...VILLE_CSS.matchAll(/view-transition-name:\s*([\w-]+)/g)].map((m) => m[1])).toEqual(['paris']);
    expect(permis).toContain('view-transition-name: paris');
    // Un centre par arrondissement, celui de sa pièce sur le plan (la page suivante porte la classe de son numéro).
    expect([...permis.matchAll(/:root:has\(\.n(\d+)\)::view-transition-old\(paris\)/g)].map((m) => Number(m[1]))).toEqual(VINGT);
    for (const n of VINGT) expect(sceneDe(pageDe('sansBar', CHEMINS[n - 1])), nomDe(n)).toContain(`<div class="tenue n${n}"`);
    for (const m of permis.matchAll(/::view-transition-(?:old|new)\(paris\) \{ animation: \w+ ([\d.]+)s/g)) expect(Number(m[1])).toBeLessThanOrEqual(0.5);
  });

  test('le temps qui reste, sur son sous-bock : juste dès la première image, sans rien pousser', async ({ page: onglet }) => {
    // L’horloge du visiteur : celle du scénario, la veille du premier match que le bar du 11e annonce. Elle est arrêtée : ce qui est
    // écrit l’a été tout de suite, sans attendre.
    await onglet.clock.install({ time: new Date(MAINTENANT_DU_SCENARIO - 60_000) });
    await onglet.clock.pauseAt(new Date(MAINTENANT_DU_SCENARIO));
    for (const [largeur, hauteur] of [[390, 844], [320, 640], [1366, 768]]) {
      await ouvrir(onglet, 'avecBars', CHEMINS[10], { largeur, hauteur, calme: false });
      const lu = () => onglet.evaluate(() => [document.querySelector('.reste__mots').innerText, ...['.prochain', '.chez', '.scene__bouton', '.feuille'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width)]; })]);
      await expect(onglet.locator('.tenue .reste')).toHaveClass(/compte--reste/);
      await expect(onglet.locator('.tenue .reste .visuellement-cache')).toHaveText(/^Coup d’envoi dans 1/);
      const avant = await lu();
      expect(avant[0].replace(/\s+/g, ' '), `${largeur} × ${hauteur}`).toMatch(/^dans 1 ?[jh]/);
      await onglet.clock.runFor(4000);
      expect(await lu(), `${largeur} × ${hauteur}`).toEqual(avant);
    }
  });
});

// ---------- Le bouton, l’appli ouverte ----------

const MES_PAGES = [PARIS, CHEMINS[0], CHEMINS[10], CHEMINS[19], '/regarder-le-match/lyon/', '/regarder-le-match/marseille/', '/regarder-le-match/'];
test.describe('le bouton ambre', () => {
  for (const [largeur, hauteur] of [[390, 664], [390, 844], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080]]) {
    test(`${largeur} × ${hauteur} : seul de son espèce, entier sur le premier écran, sans bar et avec`, async ({ page: onglet }) => {
      test.setTimeout(90_000);
      for (const etat of ['sansBar', 'avecBars']) {
        for (const chemin of MES_PAGES) {
          await ouvrir(onglet, etat, chemin, { largeur, hauteur });
          const lu = await onglet.evaluate((ambre) => {
            const pleins = [...document.querySelectorAll('main *')].filter((n) => n.checkVisibility() && getComputedStyle(n).backgroundColor === ambre);
            const r = pleins[0]?.getBoundingClientRect();
            return { combien: pleins.length, classe: pleins[0]?.className, dedans: Boolean(r) && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, bas: Math.round(r?.bottom ?? 0), defile: document.documentElement.scrollWidth > document.documentElement.clientWidth };
          }, AMBRE);
          expect({ ...lu, bas: 0 }, `${etat} ${chemin} : le bas du bouton est à ${lu.bas} px`).toEqual({ combien: 1, classe: 'scene__bouton', dedans: true, bas: 0, defile: false });
        }
      }
    });
  }

  test('l’appli ouverte : un magasin par bouton, un seul plein, l’autre au trait', async ({ page: onglet }) => {
    const contenu = contenuDuScenario();
    sites.ouverte = await construireEnMemoire({
      source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine,
      contenu: { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.exemple.baromatch', iphone: 'https://apps.apple.com/fr/app/exemple/id0000000000' } } },
    });
    for (const chemin of [PARIS, CHEMINS[10], '/regarder-le-match/lille/', '/regarder-le-match/']) {
      await ouvrir(onglet, 'ouverte', chemin);
      const boutons = await onglet.locator('.scene .capsule').evaluateAll((liens, ambre) => liens.map((a) => [getComputedStyle(a).backgroundColor === ambre, Math.round(a.getBoundingClientRect().height) >= 44]), AMBRE);
      expect(boutons, chemin).toEqual([[true, true], [false, true]]);
      await expect(onglet.locator('.scene__etat')).toHaveText('Gratuite, d’abord à Paris. Sur l’App Store et sur Google Play.');
      expect(await onglet.locator('main').evaluate((m, ambre) => [...m.querySelectorAll('*')].filter((n) => n.checkVisibility() && getComputedStyle(n).backgroundColor === ambre).length, AMBRE), chemin).toBe(1);
    }
  });
});

// ---------- L’arrondissement dans la main, l’ordre de la page ----------

// Ce que mesure le navigateur : la pièce, le sous-bock (un disque, plus petit que son image), et le vrai contour des numéros (leurs chiffres,
// puis leur petit « e »), en pixels.
const lireLaPiece = () => {
  const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { g: b.left, d: b.right, h: b.top, b: b.bottom }; };
  const poser = (el, x, y) => { const p = new DOMPoint(x, y).matrixTransform(el.getScreenCTM()); return [p.x, p.y]; };
  const numero = (t) => {
    const [x, y, corps] = ['x', 'y', 'font-size'].map((a) => Number(t.getAttribute(a)));
    const [tout, chiffres] = [t.getComputedTextLength(), t.getSubStringLength(0, t.firstChild.data.length)];
    const g = x - tout / 2;
    return [[g, y - corps * 0.66, g + chiffres, y], [g + chiffres, y - corps * 0.66, g + tout, y - corps * 0.25]].map(([x0, y0, x1, y1]) => [...poser(t, x0, y0), ...poser(t, x1, y1)]);
  };
  const carton = document.querySelector('.tenue .galet');
  const l = carton.offsetWidth;
  const boite = carton.getBoundingClientRect();
  const a = (parseFloat(getComputedStyle(carton.parentElement).rotate) * Math.PI) / 180;
  const rond = { x: boite.left + boite.width / 2 + Math.sin(a) * 0.049 * l, y: boite.top + boite.height / 2 - Math.cos(a) * 0.049 * l, r: 0.42 * l };
  const loin = ([x0, y0, x1, y1]) => Math.hypot(Math.max(x0 - rond.x, 0, rond.x - x1), Math.max(y0 - rond.y, 0, rond.y - y1)) - rond.r;
  const face = document.querySelector('#face');
  // Son contour : celui de sa face, et le même au pied de sa tranche.
  const bas = document.querySelector('.tranche use');
  const bord = Array.from({ length: 200 }, (_, i) => face.getPointAtLength((face.getTotalLength() * i) / 200)).flatMap((p) => [0, Number(bas.getAttribute('y'))].map((y) => poser(bas, p.x, p.y + y)));
  return {
    piece: r('.en-main'), titre: r('.titre__h'), mots: r('.scene__mots > :first-child'), ecran: innerWidth, dit: document.querySelector('.tenue clipPath text').textContent,
    rond: { g: rond.x - rond.r, d: rond.x + rond.r, h: rond.y - rond.r, b: rond.y + rond.r }, taille: 2 * rond.r,
    // Négatif : le sous-bock le touche, de tant de pixels.
    duBord: Math.min(...bord.map(([x, y]) => Math.hypot(x - rond.x, y - rond.y))) - rond.r,
    duNumero: Math.min(...numero(document.querySelector('.tenue .fond')).map(loin)),
    desVoisins: [...document.querySelectorAll('.voisins text')].filter((t) => numero(t).some((n) => loin(n) < 1)).map((t) => t.textContent),
  };
};
test('chacun des vingt : sa pièce tient dans la scène, son numéro est le sien ; le sous-bock s’appuie sur elle, sans cacher un numéro ni passer sur les mots', async ({ page: onglet }) => {
  test.setTimeout(240_000);
  // Sur un téléphone court, le sous-bock garde 88 px sur une image plus petite : c’est là qu’il touchait le 14e, sur la page du 15e.
  for (const [largeur, hauteur] of [[390, 844], [390, 664], [360, 640], [320, 568], [1366, 768]]) {
    for (const n of VINGT) {
      await ouvrir(onglet, 'sansBar', CHEMINS[n - 1], { largeur, hauteur });
      const lu = await onglet.evaluate(lireLaPiece);
      const ou = `le ${nomDe(n)} à ${largeur} × ${hauteur}`;
      expect(lu.dit, ou).toBe(nomDe(n));
      for (const [quoi, z] of [['la pièce', lu.piece], ['le sous-bock', lu.rond]]) {
        expect(z.g, `${ou} : ${quoi}, à gauche`).toBeGreaterThanOrEqual(0);
        expect(z.d, `${ou} : ${quoi}, à droite`).toBeLessThanOrEqual(lu.ecran);
        const passeSur = (autre) => z.g < autre.d - 2 && z.d > autre.g + 2 && z.h < autre.b - 2 && z.b > autre.h + 2;
        expect(passeSur(lu.titre), `${ou} : ${quoi} passe sur le titre`).toBe(false);
        expect(passeSur(lu.mots), `${ou} : ${quoi} passe sur les mots`).toBe(false);
      }
      expect(lu.taille, `${ou} : le sous-bock`).toBeGreaterThanOrEqual(largeur < 900 ? 72 : 120);
      expect(lu.duBord, `${ou} : le sous-bock touche la pièce`).toBeLessThan(-6);
      expect(lu.duNumero, `${ou} : le sous-bock laisse le numéro libre`).toBeGreaterThan(0);
      expect(lu.desVoisins, `${ou} : les numéros des voisins`).toEqual([]);
    }
  }
});

// Le jury du 22 décembre 2026 : le sous-bock avait pris la place du 12e sur la page du 11e, qui le nomme comme voisin ; onze pages en perdaient un.
test('le sous-bock ne prend la place d’aucun voisin : les numéros qui se lisent autour de la pièce sont les mêmes avec lui et sans lui', () => {
  for (const n of VINGT) {
    const [avecLui, sansLui] = numerosDesVoisins(n);
    expect(avecLui, `le ${nomDe(n)}`).toEqual(sansLui);
    expect(avecLui.length, `le ${nomDe(n)} : ses voisins`).toBeGreaterThanOrEqual(2);
  }
});

test('la place du sous-bock, pièce par pièce : la feuille de style redit ce que le plan calcule', () => {
  const dites = [...readFileSync(path.join(racine, 'arrondissement.css'), 'utf8').matchAll(/^\.n(\d+) \.reste \{ --x: ([\d.-]+); --y: ([\d.-]+); --dx: ([\d.-]+); --dy: ([\d.-]+); \}$/gm)].map((m) => m.slice(1).map(Number));
  expect(dites).toEqual(VINGT.map((n) => [n, ...appuiDe(n)]));
});

test('les matchs passent avant le récit au téléphone ; à l’ordinateur, aucune des deux pages côte à côte n’est à moitié vide', async ({ page: onglet }) => {
  for (const [etat, chemins] of [['sansBar', [PARIS, CHEMINS[10], CHEMINS[11], ...AUTRES.map(([cle]) => `/regarder-le-match/${cle}/`)]], ['avecBars', [PARIS, CHEMINS[10], CHEMINS[11], '/regarder-le-match/lyon/']]]) {
    for (const chemin of chemins) {
      await ouvrir(onglet, etat, chemin);
      // Le premier chapitre de la feuille est celui des matchs (ou des soirées des bars), à moins d’un écran sous la scène.
      const premier = await onglet.locator('.feuille .chap h2').first().evaluate((h) => ({ id: h.id, sous: h.getBoundingClientRect().top - document.querySelector('.feuille').getBoundingClientRect().top }));
      expect(['titre-soirees', 'titre-semaine'], `${etat} ${chemin}`).toContain(premier.id);
      expect(premier.sous, `${etat} ${chemin}`).toBeLessThan(140);
      await onglet.setViewportSize({ width: 1440, height: 900 });
      const rangees = await onglet.evaluate(() => {
        // Quatre pages : deux rangées de deux, chacune mesurée jusqu’au bas de son dernier chapitre. Trois (une liste d’attente glissée sous
        // la plus courte) : une colonne contre l’autre.
        const pages = [...document.querySelectorAll('.feuille__page')];
        const milieu = document.querySelector('.feuille').getBoundingClientRect().left + document.querySelector('.feuille').getBoundingClientRect().width / 2;
        return (pages.length === 4 ? [pages.slice(0, 2), pages.slice(2)] : [pages]).map((rangee) => {
          const haut = rangee[0].getBoundingClientRect().top;
          const cote = (droite) => rangee.filter((p) => (p.getBoundingClientRect().left > milieu) === droite).map((p) => p.lastElementChild.getBoundingClientRect().bottom - haut);
          return [Math.max(...cote(false)), Math.max(...cote(true))];
        });
      });
      for (const [i, [gauche, droite]] of rangees.entries()) expect(Math.min(gauche, droite) / Math.max(gauche, droite), `${etat} ${chemin}, rangée ${i + 1} : gauche ${Math.round(gauche)} px, droite ${Math.round(droite)} px`).toBeGreaterThan(0.6);
    }
  }
});

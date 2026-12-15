// Les pages des arrondissements (generateur/quartiers.mjs) : une par arrondissement de Paris,
// /regarder-le-match/paris/11e/, faite des vraies données. Sur la copie enregistrée des listes publiques (aucun bar
// publié : la réalité d’aujourd’hui) et sur le scénario inventé (un bar publié dans le 10e, un dans le 11e) :
// - vingt pages, aucune pour une autre ville, aucune refusée ;
// - sans bar, la page le dit et invite (la liste d’attente, « Tu tiens un bar ? »), en noindex, sans « Bars foot » ;
// - avec ses bars : leurs cartes, leurs soirées de la semaine, chacune vers le bar (pas la semaine entière) ;
// - l’index à partir de deux bars publiés dans l’arrondissement, et deux pages indexables qui ne se ressemblent pas,
//   même quand leurs bars annoncent les mêmes soirées ; une tête toujours vraie ;
// - la page de Paris, celle d’un bar, les pages des clubs et le plan de Paris mènent aux arrondissements.
import { test, expect } from '@playwright/test';
import { racine } from './outils/environnement.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, SCENARIO, contenuDuScenario, PUBLIES_DU_SCENARIO } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { BARS_POUR_L_INDEX, MATCHS_MAX, cheminDeLArrondissement, nomDeLArrondissement } from '../generateur/quartiers.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { lireLaSource } from '../generateur/sources.mjs';

const robotsDe = (p) => p.contenu.match(/<meta name="robots" content="([^"]*)">/)[1];
const corps = (p) => texteVisible(`<body>${p.contenu.split('<main')[1].split('</main>')[0]}`);
const CHEMINS = Array.from({ length: 20 }, (_, i) => `/regarder-le-match/paris/${i === 0 ? '1er' : `${i + 1}e`}/`);

let capture;
let scenario;
test.beforeAll(async () => {
  capture = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, racine, contenu: chargerLeContenu(racine) });
  scenario = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
});
const pageDe = (site, chemin) => {
  const trouvee = site.pages.find((p) => p.chemin === chemin);
  expect(trouvee, chemin).toBeTruthy();
  return trouvee;
};

test('l’adresse d’un arrondissement : « 1er », « 11e », et rien hors de Paris ni hors de ses vingt arrondissements', () => {
  expect(nomDeLArrondissement(1)).toBe('1er');
  expect(nomDeLArrondissement(11)).toBe('11e');
  expect(cheminDeLArrondissement('paris', 1)).toBe('/regarder-le-match/paris/1er/');
  expect(cheminDeLArrondissement('paris', 20)).toBe('/regarder-le-match/paris/20e/');
  expect(cheminDeLArrondissement('paris', 21)).toBeNull();
  expect(cheminDeLArrondissement('lyon', 2)).toBeNull();
});

test('vingt pages, une par arrondissement de Paris, aucune autre, aucune refusée', () => {
  for (const site of [capture, scenario]) {
    expect(site.pages.filter((p) => p.type === 'arrondissement').map((p) => p.chemin).sort()).toEqual([...CHEMINS].sort());
    expect(site.refusees.filter((p) => p.type === 'arrondissement')).toEqual([]);
  }
});

test('aujourd’hui, sans aucun bar publié : chaque page le dit, invite, reste hors de l’index, et montre les prochains matchs', () => {
  for (const chemin of CHEMINS) {
    const p = pageDe(capture, chemin);
    expect(p.indexable, chemin).toBe(false);
    expect(robotsDe(p), chemin).toBe('noindex');
    expect(p.titre, chemin).not.toContain('Bars foot');
    expect(p.contenu, chemin).toContain('Pas encore de bar sur Baromatch');
    expect(p.contenu, chemin).toContain('href="/#attente"');
    expect(p.contenu, chemin).toContain('href="/pour-les-bars.html#proposer"');
    expect(p.contenu, chemin).toContain('<p class="regarder-suite"><a href="/matchs/">Tous les matchs de la semaine</a></p>');
    // Les vingt arrondissements, celui de la page marqué.
    expect(p.contenu.match(/<ul class="regarder-arrondissements">[\s\S]*?<\/ul>/)[0].match(/<li>/g)).toHaveLength(20);
    expect(p.contenu, chemin).toContain(`<a href="${chemin}" aria-current="page">`);
    expect(p.barsNommes, chemin).toEqual([]);
  }
  const onzieme = pageDe(capture, '/regarder-le-match/paris/11e/');
  expect(onzieme.titre).toBe('Où regarder le match dans le 11e — Baromatch');
  expect(onzieme.contenu).toContain('Les prochains matchs, à l’heure de Paris, et les bars du 11e dès qu’ils sont sur Baromatch.');
  const lignes = onzieme.contenu.split('id="titre-semaine"')[1].split('</section>')[0].match(/<li>/g) ?? [];
  expect(lignes.length).toBeGreaterThan(0);
  expect(lignes.length).toBeLessThanOrEqual(MATCHS_MAX);
  expect(pageDe(capture, '/regarder-le-match/paris/1er/').titre).toBe('Où regarder le match dans le 1er — Baromatch');
});

test('avec un bar publié : sa carte, ses soirées de la semaine en tête, vers sa page ; toujours hors de l’index avec un seul bar', () => {
  const onzieme = pageDe(scenario, '/regarder-le-match/paris/11e/');
  expect(onzieme.barsNommes).toEqual(['b-zinc']);
  expect(onzieme.indexable).toBe(false);
  expect(BARS_POUR_L_INDEX).toBe(2);
  expect(onzieme.titre).toBe('Bars foot Paris 11e : où regarder le match — Baromatch');
  expect(corps(onzieme)).toContain('1 bar du 11e diffuse le match sur Baromatch : son adresse et ses soirées de la semaine, à l’heure de Paris.');
  expect(onzieme.description).toBe('1 bar du 11e arrondissement de Paris diffuse le match sur Baromatch : son adresse et les matchs qu’il annonce, à l’heure de Paris.');
  expect(onzieme.contenu).toContain('<a href="/bar/le-zinc-des-amis-paris-11/">Le Zinc des Amis</a>');
  const semaine = onzieme.contenu.split('id="titre-semaine"')[1].split('</section>')[0];
  expect(semaine).toContain('Cette semaine dans le 11e');
  expect(semaine).toContain('<a href="/bar/le-zinc-des-amis-paris-11/#soiree-psg-barca-2026-10-24">Le Zinc des Amis</a>');
  // Avec des bars, leurs soirées seulement : la semaine entière est sur /matchs/.
  expect(semaine).not.toContain('Brest – Nice');
  expect(semaine).toContain('<a href="/matchs/">Tous les matchs de la semaine</a>');
  // Un arrondissement sans bar, quand d’autres en ont : il le dit, et les pastilles montrent où sont les bars.
  const douzieme = pageDe(scenario, '/regarder-le-match/paris/12e/');
  expect(corps(douzieme)).toContain('Aucun bar du 12e n’est encore sur Baromatch.');
  expect(douzieme.contenu).not.toContain('Pas encore de bar sur Baromatch');
  expect(douzieme.contenu).toContain('<a href="/regarder-le-match/paris/11e/">11e<span class="regarder-arrondissements__compte"> · 1 bar</span></a>');
  expect(douzieme.titre).toBe('Où regarder le match dans le 12e — Baromatch');
  expect(corps(douzieme)).toContain('Les arrondissements qui ont les leurs sont juste en dessous');
});

test('ce que dit la tête est toujours vrai : un seul bar publié, à Lyon, et aucun arrondissement de Paris n’en a', async () => {
  const site = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: { ...contenuDuScenario(), publies: ['b-gones'] } });
  for (const chemin of CHEMINS) {
    const p = pageDe(site, chemin);
    expect(corps(p), chemin).not.toContain('Les arrondissements qui ont les leurs');
    expect(p.contenu, chemin).not.toContain('regarder-arrondissements__compte');
  }
  expect(corps(pageDe(site, '/regarder-le-match/paris/11e/'))).toContain('Aucun bar du 11e n’est encore sur Baromatch.');
});

test('un bar sans soirée cette semaine : la page le dit, sans promettre de soirée', async () => {
  const brut = await lireLaSource(`scenario:${SCENARIO}`);
  brut.matchNights = brut.matchNights.filter((n) => (n.bar?.id ?? n.barId) !== 'b-zinc');
  const site = await construireEnMemoire({ brut, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
  const onzieme = pageDe(site, '/regarder-le-match/paris/11e/');
  expect(corps(onzieme)).toContain('1 bar du 11e diffuse le match sur Baromatch. Aucune soirée n’y est encore annoncée cette semaine.');
  expect(corps(onzieme)).toContain('Aucune soirée annoncée cette semaine dans le 11e pour l’instant.');
});

test('à partir de deux bars publiés, l’arrondissement entre dans l’index, et deux arrondissements indexables ne se ressemblent pas', async () => {
  // Le pire cas : dans le 12e et dans le 13e, deux bars chacun, qui annoncent tous les quatre les mêmes soirées (celles
  // du Zinc des Amis). Seuls leurs noms et leurs adresses diffèrent.
  const brut = await lireLaSource(`scenario:${SCENARIO}`);
  const zinc = brut.bars.find((b) => b.id === 'b-zinc');
  const nouveaux = [
    ['b-douze-a', 'Le Ballon Rond', '30 Rue de Charenton, 75012 Paris'],
    ['b-douze-b', 'Le Coin des Supporters', '8 Avenue Daumesnil, 75012 Paris'],
    ['b-treize-a', 'La Mi-Temps', '12 Rue de Tolbiac, 75013 Paris'],
    ['b-treize-b', 'Le Poteau Rentrant', '5 Place d’Italie, 75013 Paris'],
  ];
  const nuits = brut.matchNights.filter((n) => (n.bar?.id ?? n.barId) === 'b-zinc');
  expect(nuits.length).toBeGreaterThan(1);
  for (const [id, name, address] of nouveaux) {
    brut.bars.push({ ...zinc, id, name, address });
    for (const n of nuits) brut.matchNights.push({ ...n, id: `${n.id}-${id}`, bar: n.bar ? { ...n.bar, id } : undefined, barId: n.bar ? undefined : id });
  }
  const site = await construireEnMemoire({ brut, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: { ...contenuDuScenario(), publies: [...PUBLIES_DU_SCENARIO, ...nouveaux.map(([id]) => id)] } });
  const douzieme = pageDe(site, '/regarder-le-match/paris/12e/');
  const treizieme = pageDe(site, '/regarder-le-match/paris/13e/');
  for (const p of [douzieme, treizieme]) {
    expect(p.barsNommes.length, p.chemin).toBe(2);
    expect(p.indexable, p.chemin).toBe(true);
    expect(robotsDe(p), p.chemin).toBe('max-image-preview:large');
  }
  // Un seul bar : toujours hors de l’index.
  expect(pageDe(site, '/regarder-le-match/paris/11e/').indexable).toBe(false);
  expect(corps(douzieme)).toContain('2 bars du 12e diffusent le match sur Baromatch : leurs adresses et leurs soirées de la semaine');
  // Le gabarit ne prend pas le pas sur les données : moins de 60 % de suites de cinq mots en commun.
  const suites = (p) => {
    const mots = corps(p).toLowerCase().split(/\s+/);
    return new Set(mots.slice(0, -4).map((_, i) => mots.slice(i, i + 5).join(' ')));
  };
  const [A, B] = [suites(douzieme), suites(treizieme)];
  const communes = [...A].filter((s) => B.has(s)).length;
  expect(communes / (A.size + B.size - communes)).toBeLessThan(0.6);
});

test('la page de Paris, celle d’un bar et la page d’un club mènent aux arrondissements', () => {
  const paris = pageDe(scenario, '/regarder-le-match/paris/');
  expect(paris.contenu).toContain('<h2 id="arrondissements">Paris, quartier par quartier</h2>');
  for (const chemin of CHEMINS) expect(paris.contenu, chemin).toContain(`href="${chemin}"`);
  expect(pageDe(scenario, '/bar/le-zinc-des-amis-paris-11/').contenu).toContain('<p class="regarder-suite"><a href="/regarder-le-match/paris/11e/">Les bars du 11e sur Baromatch</a></p>');
  // Sur le plan de Paris d’un match, la fiche d’un vrai bar mène à son arrondissement.
  const plan = pageDe(scenario, '/matchs/psg-ol-2026-10-25/').contenu.split('<ol class="bars">')[1].split('</ol>')[0];
  expect(plan).toContain('<p class="bar__page"><a class="lien" href="/regarder-le-match/paris/11e/">Les bars du 11e</a></p>');
  // Lyon n’a pas de pages d’arrondissement : ni pastilles, ni lien.
  const lyon = pageDe(scenario, '/regarder-le-match/lyon/');
  expect(lyon.contenu).not.toContain('regarder-arrondissements');
  expect(lyon.contenu).toContain('<h3 class="regarder-quartier" id="lyon-2">Lyon 2e</h3>');
  expect(paris.contenu).toContain('<a href="/regarder-le-match/paris/11e/">11e<span class="regarder-arrondissements__compte"> · 1 bar</span></a>');
});

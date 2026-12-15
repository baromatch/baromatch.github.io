// Les pages des arrondissements (generateur/quartiers.mjs) : une par arrondissement de Paris,
// /regarder-le-match/paris/11e/, faite des vraies données. Sur la copie enregistrée des listes publiques (aucun bar
// publié : la réalité d’aujourd’hui) et sur le scénario inventé (un bar publié dans le 10e, un dans le 11e) :
// - vingt pages, aucune pour une autre ville, aucune refusée ;
// - sans bar, la page le dit et invite (la liste d’attente, « Tu tiens un bar ? »), en noindex, sans « Bars foot » ;
// - avec ses bars : leurs cartes, leurs soirées de la semaine en tête, chacune vers le bar ;
// - l’index à partir de deux bars publiés dans l’arrondissement, et deux pages indexables qui ne se ressemblent pas ;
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
  expect(onzieme.indexable).toBe(BARS_POUR_L_INDEX <= 1);
  expect(onzieme.titre).toBe('Bars foot Paris 11e : où regarder le match — Baromatch');
  expect(corps(onzieme)).toContain('1 bar du 11e diffuse le match sur Baromatch : son adresse, ses soirées de la semaine et les prochains matchs, à l’heure de Paris.');
  expect(onzieme.contenu).toContain('<a href="/bar/le-zinc-des-amis-paris-11/">Le Zinc des Amis</a>');
  const semaine = onzieme.contenu.split('id="titre-semaine"')[1].split('</section>')[0];
  expect(semaine).toContain('Cette semaine dans le 11e');
  expect(semaine).toContain('<a href="/bar/le-zinc-des-amis-paris-11/#soiree-psg-barca-2026-10-24">Le Zinc des Amis</a>');
  expect(semaine.indexOf('soiree-psg-barca')).toBeLessThan(semaine.indexOf('Les autres matchs à venir'));
  // Un arrondissement sans bar, quand d’autres en ont : il le dit, et les pastilles montrent où sont les bars.
  const douzieme = pageDe(scenario, '/regarder-le-match/paris/12e/');
  expect(corps(douzieme)).toContain('Aucun bar du 12e n’est encore sur Baromatch.');
  expect(douzieme.contenu).not.toContain('Pas encore de bar sur Baromatch');
  expect(douzieme.contenu).toContain('<a href="/regarder-le-match/paris/11e/">11e<span class="regarder-arrondissements__compte"> · 1 bar</span></a>');
  expect(douzieme.titre).toBe('Où regarder le match dans le 12e — Baromatch');
});

test('à partir de deux bars publiés, l’arrondissement entre dans l’index, et deux arrondissements indexables ne se ressemblent pas', async () => {
  // Le scénario, avec un second bar dans le 11e et un second dans le 10e, chacun avec sa soirée.
  const brut = await lireLaSource(`scenario:${SCENARIO}`);
  const zinc = brut.bars.find((b) => b.id === 'b-zinc');
  const canal = brut.bars.find((b) => b.id === 'b-comptoir');
  brut.bars.push({ ...zinc, id: 'b-onze', name: 'Le Ballon Rond', address: '30 Rue de la Folie-Méricourt, 75011 Paris' });
  brut.bars.push({ ...canal, id: 'b-dix', name: 'Le Coin des Supporters', address: '8 Rue de Lancry, 75010 Paris' });
  const nuits = brut.matchNights.filter((n) => [n.bar?.id ?? n.barId].includes('b-zinc')).slice(0, 1);
  for (const [id, n] of [['b-onze', nuits[0]], ['b-dix', nuits[0]]]) brut.matchNights.push({ ...n, id: `n-${id}`, bar: n.bar ? { ...n.bar, id } : undefined, barId: n.bar ? undefined : id });
  const site = await construireEnMemoire({ brut, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: { ...contenuDuScenario(), publies: [...PUBLIES_DU_SCENARIO, 'b-onze', 'b-dix'] } });
  const onzieme = pageDe(site, '/regarder-le-match/paris/11e/');
  const dixieme = pageDe(site, '/regarder-le-match/paris/10e/');
  for (const p of [onzieme, dixieme]) {
    expect(p.barsNommes.length, p.chemin).toBe(2);
    expect(p.indexable, p.chemin).toBe(true);
    expect(robotsDe(p), p.chemin).toBe('max-image-preview:large');
  }
  expect(corps(onzieme)).toContain('2 bars du 11e diffusent le match sur Baromatch : leurs adresses, leurs soirées de la semaine');
  // Le gabarit ne prend pas le pas sur les données : moins de 60 % de suites de cinq mots en commun.
  const suites = (p) => {
    const mots = corps(p).toLowerCase().split(/\s+/);
    return new Set(mots.slice(0, -4).map((_, i) => mots.slice(i, i + 5).join(' ')));
  };
  const [A, B] = [suites(onzieme), suites(dixieme)];
  const communes = [...A].filter((s) => B.has(s)).length;
  expect(communes / (A.size + B.size - communes)).toBeLessThan(0.6);
});

test('la page de Paris, celle d’un bar et la page d’un club mènent aux arrondissements', () => {
  const paris = pageDe(scenario, '/regarder-le-match/paris/');
  expect(paris.contenu).toContain('<h2 id="arrondissements">Paris, quartier par quartier</h2>');
  for (const chemin of CHEMINS) expect(paris.contenu, chemin).toContain(`href="${chemin}"`);
  expect(paris.contenu).toContain('<h3 class="regarder-quartier" id="paris-11"><a href="/regarder-le-match/paris/11e/">Paris 11e</a></h3>');
  expect(pageDe(scenario, '/bar/le-zinc-des-amis-paris-11/').contenu).toContain('<p class="regarder-suite"><a href="/regarder-le-match/paris/11e/">Les bars du 11e sur Baromatch</a></p>');
  // Sur le plan de Paris d’un match, la fiche d’un vrai bar mène à son arrondissement.
  const plan = pageDe(scenario, '/matchs/psg-ol-2026-10-25/').contenu.split('<ol class="bars">')[1].split('</ol>')[0];
  expect(plan).toContain('<p class="bar__page"><a class="lien" href="/regarder-le-match/paris/11e/">Les bars du 11e</a></p>');
  // Lyon n’a pas de pages d’arrondissement : ni pastilles, ni lien.
  const lyon = pageDe(scenario, '/regarder-le-match/lyon/');
  expect(lyon.contenu).not.toContain('regarder-arrondissements');
  expect(lyon.contenu).toContain('<h3 class="regarder-quartier" id="lyon-2">Lyon 2e</h3>');
});

// Les pages des arrondissements (generateur/quartiers.mjs) : une par arrondissement de Paris,
// /regarder-le-match/paris/11e/, faite des vraies données. Sur la copie enregistrée des listes publiques (aucun bar
// publié : la réalité d’aujourd’hui) et sur le scénario inventé (un bar publié dans le 10e, un dans le 11e) :
// - vingt pages, aucune pour une autre ville, aucune refusée ;
// - sans bar, la page le dit et invite (la liste d’attente, « Tu tiens un bar ? »), en noindex, sans « Bars foot » ; ses matchs : celui de
//   ce soir, puis ceux du PSG et du Paris FC ;
// - avec ses bars : leurs cartes, leurs soirées de la semaine, chacune vers le bar (pas la semaine entière) ;
// - ses vrais voisins, nommés, avec une ligne vers chacun de ceux qui ont des bars ;
// - l’index à partir de deux bars publiés dans l’arrondissement, et deux pages indexables qui ne se ressemblent pas,
//   même quand leurs bars annoncent les mêmes soirées ; une tête toujours vraie ;
// - la page de Paris, celle d’un bar, les pages des clubs et le plan de Paris mènent aux arrondissements.
import { test, expect } from '@playwright/test';
import { racine } from './outils/environnement.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, SCENARIO, contenuDuScenario, PUBLIES_DU_SCENARIO } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { BARS_POUR_L_INDEX, MATCHS_MAX, cheminDeLArrondissement, nomDeLArrondissement } from '../generateur/quartiers.mjs';
import { voisinsDe } from '../generateur/ville-en-carton.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { insecables } from '../generateur/gabarits.mjs';
import { lireLaSource } from '../generateur/sources.mjs';

const robotsDe = (p) => p.contenu.match(/<meta name="robots" content="([^"]*)">/)[1];
// Les vingt numéros d’une page, dans l’ordre, et les voisins de l’arrondissement tels que la page les nomme et les marque.
const numeros = (p) => [...p.contenu.match(/<ol class="numeros [\s\S]*?<\/ol>/)[0].matchAll(/<li><a href="([^"]+)"/g)].map(([, href]) => href);
const voisinsNommes = (p) => {
  const marques = [...p.contenu.matchAll(/<li><a href="\/regarder-le-match\/paris\/([^/]+)\/" class="[^"]*\best-voisin\b/g)].map(([, n]) => n);
  const dits = [...texteVisible(`<body>${p.contenu.split('id="arrondissements"')[1].split('<ol')[0]}`).split(' touche ')[1].matchAll(/le[ \u00a0](\d+er?)/g)].map(([, n]) => n);
  expect(marques, `${p.chemin} : les voisins marqués sont ceux que la phrase nomme`).toEqual(dits);
  return dits;
};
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
  CHEMINS.forEach((chemin, i) => {
    const p = pageDe(capture, chemin);
    const arr = nomDeLArrondissement(i + 1);
    expect(p.indexable, chemin).toBe(false);
    expect(robotsDe(p), chemin).toBe('noindex');
    expect(p.titre, chemin).toBe(`Où regarder le match dans le ${arr} — Baromatch`);
    // Quel bar appeler, puis le fait, sur la scène, à côté du bouton ; le bouton mène à la liste d’attente, qui est sur la page.
    const scene = p.contenu.split('<section class="scene')[1].split('</section>')[0];
    expect(scene, chemin).toContain(insecables(`<p class="scene__verite">Quel bar ? Cherche « bar sportif » sur la carte de ton téléphone. Aucun bar du ${arr} n’est encore sur Baromatch.</p>`));
    expect(scene, chemin).toContain('<a class="scene__bouton" href="#attente">Me prévenir</a>');
    expect(p.contenu.match(/<form class="attente" id="attente" action="https:\/\/formspree\.io\/f\/mqpeedoj" method="POST">/g), chemin).toHaveLength(1);
    expect(p.contenu, chemin).toContain(insecables(`<h2 id="titre-bars">Tu tiens un bar dans le ${arr} ?</h2>`));
    expect(p.contenu, chemin).toContain('href="/pour-les-bars.html#proposer"');
    expect(p.contenu, chemin).toContain('<li class="regarder-suite"><a href="/matchs/">Tous les matchs de la semaine</a></li>');
    // Les vingt arrondissements dans l’ordre, celui de la page marqué, ses voisins nommés ; aucun allumé.
    expect(numeros(p), chemin).toEqual(CHEMINS);
    expect(p.contenu, chemin).toContain(`<a href="${chemin}" aria-current="page">`);
    expect(voisinsNommes(p), chemin).toEqual(voisinsDe(i + 1).map(nomDeLArrondissement));
    expect(p.contenu, chemin).not.toContain('est-allume');
    expect(p.barsNommes, chemin).toEqual([]);
  });
  const onzieme = pageDe(capture, '/regarder-le-match/paris/11e/');
  const autour = onzieme.contenu.split('id="arrondissements"')[1].split('<ol')[0].replace(/<[^>]+>/g, '').replace(/[\s\u00a0]+/g, ' ');
  expect(autour).toContain('Le 11e, c’est Bastille, Oberkampf, la Roquette et Parmentier. Il touche le 3e, le 4e, le 10e, le 12e, le 19e et le 20e.');
  const lignes = onzieme.contenu.split('id="titre-semaine"')[1].split('</section>')[0].match(/<li><(?:a|span) class="rang /g) ?? [];
  expect(lignes.length).toBeGreaterThan(0);
  expect(lignes.length).toBeLessThanOrEqual(MATCHS_MAX);
});

// La même semaine enregistrée, lue trois jours différents : un soir d’un seul match, un matin sans match, un jour où les deux clubs jouent.
test('sans bar : le match de ce soir, puis les cinq prochains du PSG et du Paris FC, comme la page de Paris ; « Le match de ce soir » quand il n’y en a qu’un', async () => {
  test.setTimeout(90_000);
  const PARIS = '/regarder-le-match/paris/';
  const auMatinDu = async (jour) => {
    const site = await construireEnMemoire({ source: `scenario:${racine}/tests/donnees/semaine-reelle.json`, maintenant: Date.parse(`${jour}T08:00:00Z`), racine, contenu: chargerLeContenu(racine) });
    const enClair = (html) => html.replace(/<[^>]+>/g, '').replace(/\u00a0/g, ' ').trim();
    return {
      liste: (chemin) => {
        const [, bloc] = pageDe(site, chemin).contenu.split(/id="titre-(?:semaine|soirees)">/);
        return { titre: enClair(bloc.split('</h2>')[0]), matchs: [...bloc.split('</section>')[0].matchAll(/regarder-matchs__nom">([^<]+)</g)].map(([, m]) => enClair(m)) };
      },
      // La phrase à dire au téléphone, sur le papier de la scène : elle nomme le match que le sous-bock compte.
      demande: (chemin) => enClair(pageDe(site, chemin).contenu.match(/<div class="papier">[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/)[1]),
      lien: (chemin) => pageDe(site, chemin).contenu.match(/<a href="\/ce-soir\/">([^<]*de ce soir)<\/a>/)?.[1],
    };
  };
  const aEux = (m) => /(?:^|– )(?:PSG|Paris FC)(?: –|$)/.test(m);

  const unSoir = await auMatinDu('2026-12-22');
  for (const chemin of CHEMINS) {
    const { titre, matchs } = unSoir.liste(chemin);
    expect(titre, chemin).toBe('Ce soir, puis le PSG et le Paris FC');
    expect(matchs[0], chemin).toBe('Inter – Lazio');
    expect(unSoir.demande(chemin), `${chemin} : la phrase à dire nomme la première ligne`).toBe('« Vous passez Inter – Lazio à 21:00, avec le son ? »');
    expect(matchs.slice(1), chemin).toHaveLength(5);
    expect(matchs.slice(1).filter((m) => !aEux(m)), chemin).toEqual([]);
  }
  expect(unSoir.liste(CHEMINS[10]).matchs.slice(1), 'le même choix que la page de Paris').toEqual(unSoir.liste(PARIS).matchs);
  for (const chemin of [CHEMINS[10], PARIS, '/regarder-le-match/', '/matchs/', '/matchs/inter-lazio-2026-12-22/']) expect(unSoir.lien(chemin), chemin).toBe('Le match de ce soir');

  const sansMatch = await auMatinDu('2026-12-24');
  expect(sansMatch.liste(CHEMINS[10]).titre).toBe('Les prochains matchs du PSG et du Paris FC');
  expect(sansMatch.liste(CHEMINS[10])).toEqual(sansMatch.liste(PARIS));
  expect(sansMatch.demande(CHEMINS[10])).toMatch(new RegExp(`^« Vous passez ${sansMatch.liste(CHEMINS[10]).matchs[0]} \\p{L}+ \\d+ à \\d\\d:\\d\\d, avec le son \\? »$`, 'u'));

  // Les deux clubs jouent ce jour-là : ils sont déjà en tête, aucun match ne se répète.
  const leurJour = await auMatinDu('2027-01-03');
  expect(leurJour.liste(CHEMINS[10])).toEqual(sansMatch.liste(CHEMINS[10]));
  expect(leurJour.lien(CHEMINS[10])).toBe('Les matchs de ce soir');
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
  // La scène dit combien, sa pièce est allumée, et le temps qui reste est celui d’un match que ce bar annonce.
  const scene = onzieme.contenu.split('<section class="scene')[1].split('</section>')[0];
  expect(scene).toContain('<p class="chez__titre">1 bar du 11e diffuse ce match.</p>');
  expect(scene).toContain('<div class="tenue n11 tenue--allumee"');
  expect(scene).toContain('<a href="/matchs/psg-barca-2026-10-24/">PSG – Barça</a>');
  // Un arrondissement sans bar, quand un voisin en a : il le dit, les numéros montrent où sont les bars, une ligne mène au voisin.
  const douzieme = pageDe(scenario, '/regarder-le-match/paris/12e/');
  expect(corps(douzieme)).toContain('Aucun bar du 12e n’est encore sur Baromatch.');
  expect(douzieme.contenu).toContain('<a href="/regarder-le-match/paris/11e/" class="est-allume est-voisin">11<sup>e</sup><span class="regarder-arrondissements__compte"><span class="visuellement-cache"> · </span>1 bar</span></a>');
  expect(douzieme.titre).toBe('Où regarder le match dans le 12e — Baromatch');
  expect(douzieme.contenu).toContain('<a href="/regarder-le-match/paris/11e/"><small>Juste à côté</small> 1 bar dans le 11e</a>');
  expect(douzieme.contenu).not.toContain('tenue--allumee');
});

test('ce que dit la tête est toujours vrai : un seul bar publié, à Lyon, et aucun arrondissement de Paris n’en a', async () => {
  const site = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: { ...contenuDuScenario(), publies: ['b-gones'] } });
  for (const chemin of CHEMINS) {
    const p = pageDe(site, chemin);
    expect(corps(p), chemin).not.toContain('Juste à côté');
    expect(p.contenu, chemin).not.toContain('regarder-arrondissements__compte');
    expect(p.contenu, chemin).not.toContain('est-allume');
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
  // Aucun compte à rebours : la page ne laisse pas croire que ce bar passe le prochain match.
  expect(onzieme.contenu).not.toContain('data-decompte');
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
  expect(paris.contenu).toContain('<h2 id="arrondissements">Les 20 arrondissements</h2>');
  for (const chemin of CHEMINS) expect(paris.contenu, chemin).toContain(`href="${chemin}"`);
  expect(pageDe(scenario, '/bar/le-zinc-des-amis-paris-11/').contenu).toContain('<p class="regarder-suite"><a href="/regarder-le-match/paris/11e/">Les bars du 11e sur Baromatch</a></p>');
  // La page d’un match que des bars de Paris annoncent mène à l’arrondissement de chacun, une fois, sous leurs cartes ; un match sans
  // bar à Paris, non.
  const versLes = (chemin) => [...pageDe(scenario, chemin).contenu.matchAll(/<p class="regarder-suite"><a href="(\/regarder-le-match\/paris\/[^"]+)">Les bars du [^<]+ sur Baromatch<\/a><\/p>/g)].map(([, adresse]) => adresse);
  expect(versLes('/matchs/psg-ol-2026-10-25/')).toEqual(['/regarder-le-match/paris/11e/']);
  expect(versLes('/matchs/psg-barca-2026-10-24/')).toEqual(['/regarder-le-match/paris/10e/', '/regarder-le-match/paris/11e/']);
  expect(versLes('/matchs/brest-nice-2026-10-23/')).toEqual([]);
  // Lyon n’a pas de pages d’arrondissement : ni pastilles, ni lien.
  const lyon = pageDe(scenario, '/regarder-le-match/lyon/');
  expect(lyon.contenu).not.toContain('regarder-arrondissements');
  expect(lyon.contenu).toContain('<h3 class="regarder-quartier" id="lyon-2">Lyon <b>2e</b></h3>');
  // Les vingt numéros de Paris, dans l’ordre ; ceux qui ont un bar sont allumés et disent combien.
  expect(numeros(paris)).toEqual(CHEMINS);
  const allumes = [...paris.contenu.match(/<ol class="numeros [\s\S]*?<\/ol>/)[0].matchAll(/<a href="\/regarder-le-match\/paris\/([^/]+)\/" class="est-allume"[^>]*>\d+<sup>er?<\/sup><span class="regarder-arrondissements__compte"><span class="visuellement-cache"> · <\/span>([^<]+)<\/span>/g)].map(([, n, bars]) => [n, bars]);
  expect(allumes).toEqual([['10e', '1 bar'], ['11e', '1 bar']]);
});

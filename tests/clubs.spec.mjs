// Les pages des clubs (generateur/clubs.mjs et suivre.mjs) : chaque club des compétitions que le site suit a la sienne,
// /matchs/club/<club>/, et pas seulement les huit clubs de la liste. Sur la copie enregistrée des listes publiques
// (aucun bar publié : la réalité d’aujourd’hui) et sur le scénario inventé (de vrais bars) :
// - une page pour chaque club d’un match à venir d’une compétition suivie, jamais pour une sélection nationale ;
// - seul un club de la liste entre dans l’index (avec 2 matchs à venir), et celui dont un vrai bar reçoit les supporters
//   (tests/un-seul-bar.spec.mjs) ; sans bar, la page dit « quand », avec un bar de Paris « où regarder … à Paris » ;
// - son nom (« d’Arsenal », « du Havre », « de l’Inter »), son insigne à ses couleurs (jamais une image d’écusson) ;
// - la page d’un club reste quand il n’a plus de match (l’état la garde, 120 jours après son dernier match), en
//   noindex, et le dit ;
// - les pages des matchs et des compétitions mènent à chaque club qui a sa page.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, SCENARIO, contenuDuScenario } from './outils/site-genere.mjs';
import { clubsDesPages, deDuNom } from '../generateur/clubs.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { anciensDe } from '../generateur/etat.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { lireLaSource } from '../generateur/sources.mjs';
import { TEXTES_SUIVRE, cheminDuClub } from '../generateur/suivre.mjs';
import { preparer } from '../generateur/donnees.mjs';

const robotsDe = (p) => p.contenu.match(/<meta name="robots" content="([^"]*)">/)[1];
// Un morceau de page, tel qu’il se lit : sans ses balises.
const lu = (html) => texteVisible(`<body>${html}`).replace(/\u00A0/g, ' ');
// Les mots d’un dessin, dans leur ordre.
const texteDuDessin = (svg) => [...svg.matchAll(/<(?:textPath|text)\b[^>]*>([^<]+)</g)].map((m) => m[1]).join(' ');
// Le titre de la page, tel qu’il se lit : ses lignes (generateur/titre.mjs) font une phrase.
const h1De = (p) => lu(p.contenu.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]);
const SUIVIS = Object.keys(TEXTES_SUIVRE.clubs).filter((cle) => !cle.startsWith('_'));
const COMPETITIONS = new Set(Object.keys(TEXTES_SUIVRE.competitions).filter((nom) => !nom.startsWith('_')));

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

test('« de » suit la règle du français : l’article, la voyelle, jamais devant un h ni dans un nom qui commence par « Le »', () => {
  expect(deDuNom('Le Havre')).toBe('du Havre');
  expect(deDuNom('Le Mans')).toBe('du Mans');
  expect(deDuNom('La Gantoise')).toBe('de la Gantoise');
  expect(deDuNom('Les Herbiers')).toBe('des Herbiers');
  expect(deDuNom('Arsenal')).toBe('d’Arsenal');
  expect(deDuNom('Everton')).toBe('d’Everton');
  expect(deDuNom('Hoffenheim')).toBe('de Hoffenheim');
  expect(deDuNom('Leipzig')).toBe('de Leipzig');
  expect(deDuNom('Levante UD')).toBe('de Levante UD');
  expect(deDuNom('Lens')).toBe('de Lens');
  // Un sigle, un numéro ou un mot qui prend l’article, en tête du nom complet d’un club que clubs.json ne connaît pas.
  expect(deDuNom('FC Porto')).toBe('du FC Porto');
  expect(deDuNom('PSV Eindhoven')).toBe('du PSV Eindhoven');
  expect(deDuNom('SK Sturm Graz')).toBe('du SK Sturm Graz');
  expect(deDuNom('ŠK Slovan Bratislava')).toBe('du ŠK Slovan Bratislava');
  expect(deDuNom('LASK')).toBe('du LASK');
  expect(deDuNom('US Lecce')).toBe('de l’US Lecce');
  expect(deDuNom('AC Monza')).toBe('de l’AC Monza');
  expect(deDuNom('AEK Athens FC')).toBe('de l’AEK Athens FC');
  expect(deDuNom('AFC Bournemouth')).toBe('de l’AFC Bournemouth');
  expect(deDuNom('1. FC Köln')).toBe('du FC Köln');
  expect(deDuNom('1. FSV Mainz 05')).toBe('du FSV Mainz 05');
  expect(deDuNom('Rayo Vallecano')).toBe('du Rayo Vallecano');
  expect(deDuNom('Sporting Clube de Portugal')).toBe('du Sporting Clube de Portugal');
  expect(deDuNom('Borussia Mönchengladbach')).toBe('du Borussia Mönchengladbach');
  expect(deDuNom('Hamburger SV')).toBe('du Hamburger SV');
  expect(deDuNom('Athletic Club')).toBe('de l’Athletic Club');
  expect(deDuNom('Olympiacos FC')).toBe('de l’Olympiacos FC');
  expect(deDuNom('Brentford FC')).toBe('de Brentford FC');
  expect(deDuNom('Ipswich Town FC')).toBe('d’Ipswich Town FC');
});

test('une page pour chaque club d’un match à venir d’une compétition suivie, et pour les huit de la liste, aucune autre', async () => {
  const contenu = chargerLeContenu(racine);
  const donnees = preparer(await lireLaSource(`capture:${CAPTURE}`), { maintenant: MAINTENANT_DE_LA_CAPTURE, ...contenu });
  const attendus = new Set(SUIVIS);
  for (const m of donnees.matchs.filter((x) => x.debut + 3 * 3_600_000 > MAINTENANT_DE_LA_CAPTURE && COMPETITIONS.has(x.competition))) {
    for (const c of [m.domicile, m.exterieur]) attendus.add(c.cle);
  }
  const chemins = capture.pages.filter((p) => p.type === 'club').map((p) => p.chemin).sort();
  expect(chemins).toEqual([...attendus].map(cheminDuClub).sort());
  // La copie d’octobre : les huit clubs de la liste et 52 autres.
  expect(chemins).toHaveLength(60);
  for (const site of [capture, scenario]) expect(site.refusees.filter((p) => p.type === 'club'), 'aucune page de club refusée').toEqual([]);
  // Les matchs de la liste publique qui ne sont pas d’une compétition suivie (la Ligue des champions sous son nom
  // anglais, dans la copie) ne donnent aucune page à leurs clubs quand ils n’en ont pas d’autre.
  const horsSuivies = donnees.matchs.filter((m) => !COMPETITIONS.has(m.competition)).flatMap((m) => [m.domicile.cle, m.exterieur.cle])
    .filter((cle) => !attendus.has(cle));
  for (const cle of horsSuivies) expect(chemins, cle).not.toContain(cheminDuClub(cle));
});

test('jamais une sélection nationale, ni un club sans adresse', () => {
  const match = (domicile, exterieur) => ({ debut: Date.parse('2026-11-14T20:00:00Z'), slug: `${domicile.cle}-${exterieur.cle}`, competition: 'Ligue 1', domicile, exterieur });
  const pages = clubsDesPages({
    matchs: [
      match({ cle: 'france', nom: 'France', slug: 'nt-fr' }, { cle: 'portugal', nom: 'Portugal', slug: 'nt-pt' }),
      match({ cle: 'club-1a2b3c4d', nom: 'Шахтар', sansAdresse: true }, { cle: 'brentford', nom: 'Brentford FC', slug: 'brentford-fc' }),
    ],
    maintenant: Date.parse('2026-11-10T12:00:00Z'),
    suivre: { clubs: {}, competitions: { 'Ligue 1': {} } },
  });
  expect([...pages.keys()]).toEqual(['brentford']);
  expect(pages.get('brentford')).toMatchObject({ nom: 'Brentford FC', de: 'de Brentford FC', suivi: false, ville: 'paris', slug: 'brentford-fc' });
});

test('une coupe où jouent des clubs amateurs (« clubsSansPage ») ne leur donne pas de page ; un club d’une autre compétition garde la sienne', () => {
  const maintenant = Date.parse('2027-01-05T12:00:00Z');
  const un = (competition, domicile, exterieur) => ({ debut: Date.parse('2027-01-09T20:00:00Z'), slug: `${domicile}-${exterieur}`, competition, domicile: { cle: domicile, nom: domicile }, exterieur: { cle: exterieur, nom: exterieur } });
  const suivre = { clubs: {}, competitions: { 'Ligue 1': {}, 'Coupe de France': { clubsSansPage: true } } };
  expect([...clubsDesPages({ matchs: [un('Coupe de France', 'concarneau', 'psg')], maintenant, suivre }).keys()]).toEqual([]);
  expect([...clubsDesPages({ matchs: [un('Coupe de France', 'concarneau', 'psg'), un('Ligue 1', 'angers', 'psg')], maintenant, suivre }).keys()]).toEqual(['angers', 'psg']);
});

test('un club que l’état garde, sans match : sa page reste 120 jours après son dernier match connu, puis disparaît', () => {
  const maintenant = Date.parse('2026-11-10T12:00:00Z');
  const suivre = { clubs: {}, competitions: { 'Ligue 1': {} } };
  const jours = (n) => new Date(maintenant - n * 86_400_000).toISOString();
  const pages = clubsDesPages({
    matchs: [], maintenant, suivre,
    anciens: [
      { cle: 'recent-fc', nom: 'Récent FC', nomComplet: 'Récent FC', dernierMatch: jours(119) },
      { cle: 'ancien-fc', nom: 'Ancien FC', nomComplet: 'Ancien FC', dernierMatch: jours(121) },
      { cle: 'sans-date', nom: 'Sans Date FC', nomComplet: 'Sans Date FC' },
    ],
  });
  expect([...pages.keys()]).toEqual(['recent-fc']);
  expect(pages.get('recent-fc').dernierMatch).toBe(Date.parse(jours(119)));
});

test('aujourd’hui, sans aucun bar publié : les huit clubs de la liste dans l’index, les autres hors de l’index, et tous disent quand', () => {
  const clubs = capture.pages.filter((p) => p.type === 'club');
  for (const p of clubs) {
    const suivi = SUIVIS.includes(p.cle);
    expect(p.indexable, p.chemin).toBe(suivi);
    expect(robotsDe(p), p.chemin).toBe(suivi ? 'max-image-preview:large' : 'noindex');
    // Un club avec un match à venir : « Prochain match du PSG : horaire, date et calendrier », ce qu’on cherche et ce que la page
    // donne ; sans match : « quand les regarder ». Jamais « où » sans un vrai bar.
    const aVenir = h1De(p).startsWith('Le prochain match ');
    expect(p.titre, p.chemin).toMatch(aVenir ? /^Prochain match (?:du |de l’|de la |des |de |d’)\S.*(?: : horaire, date et calendrier| : date et horaire| — Baromatch)$/ : /: quand (?:les regarder|regarder ses matchs) — Baromatch$/);
    if (suivi) expect(aVenir, p.chemin).toBe(true);
    expect(p.contenu, p.chemin).toContain('Pas encore de bar sur Baromatch');
    // « Me prévenir » et « Tu tiens un bar ? » : la liste d’attente, sur la page même (22 décembre 2026), et le formulaire des bars.
    expect(p.contenu, p.chemin).toContain('<a class="scene__bouton" href="#attente">Me prévenir</a>');
    expect(p.contenu.match(/<form\b/g), p.chemin).toHaveLength(1);
    expect(p.contenu.match(/\bid="attente"/g), p.chemin).toHaveLength(1);
    expect(p.contenu, p.chemin).toContain('href="/pour-les-bars.html#proposer"');
  }
  const arsenal = pageDe(capture, '/matchs/club/arsenal/');
  expect(arsenal.titre).toBe('Prochain match d’Arsenal : horaire, date et calendrier');
  // En grand sur la page, pour chaque club qui a un match à venir : « Le prochain match du … ».
  expect(h1De(arsenal)).toBe('Le prochain match d’Arsenal');
  expect(h1De(pageDe(capture, '/matchs/club/le-havre/'))).toBe('Le prochain match du Havre');
  expect(h1De(pageDe(capture, '/matchs/club/inter/'))).toBe('Le prochain match de l’Inter');
  expect(h1De(pageDe(capture, '/matchs/club/leipzig/'))).toBe('Le prochain match de Leipzig');
  // Un club que clubs.json ne connaît pas garde le nom complet que lui donne l’appli.
  expect(h1De(pageDe(capture, '/matchs/club/sturm-graz/'))).toBe('Le prochain match du SK Sturm Graz');
});

test('un club hors de la liste reste hors de l’index quand un vrai bar passe ses matchs sans recevoir ses supporters ; son titre dit alors où', () => {
  // Le Havre : deux matchs à venir, diffusés par un bar de Paris (le 10e) et un bar de Rennes ; aucun ne dit recevoir ses supporters.
  const havre = pageDe(scenario, '/matchs/club/le-havre/');
  expect(havre.indexable).toBe(false);
  expect(robotsDe(havre)).toBe('noindex');
  expect(havre.titre).toBe('Où regarder les matchs du Havre dans un bar à Paris');
  expect(havre.contenu).toContain('<a href="/bar/le-comptoir-du-canal-paris-10/">Le Comptoir du Canal</a>');
  expect(havre.contenu).toContain('<p class="regarder-carte__lieu">Paris 10e · 5 Quai de Valmy, 75010 Paris</p>');
  // Aucun bar du scénario ne reçoit les supporters d’un club hors de la liste : aucune de leurs pages n’est indexable.
  expect(scenario.pages.filter((p) => p.type === 'club' && p.indexable).map((p) => p.cle).sort()).toEqual(['nice', 'ol', 'om', 'psg']);
  // Des bars d’ailleurs seulement : « dans un bar », jamais « à Paris ».
  expect(pageDe(scenario, '/matchs/club/nice/').titre).toBe('Où regarder les matchs de Nice dans un bar — Baromatch');
  // Un seul match à venir, même avec un bar : hors de l’index.
  const brest = pageDe(scenario, '/matchs/club/brest/');
  expect(brest.indexable).toBe(false);
  // Sans bar : hors de l’index, et « quand ».
  const angers = pageDe(scenario, '/matchs/club/angers/');
  expect(angers.indexable).toBe(false);
  expect(angers.titre).toBe('Prochain match d’Angers : horaire, date et calendrier');
});

test('chaque club de Ligue 1 a, sur sa page, l’abonnement à son propre agenda, et à aucun autre', () => {
  // Les clubs de « Ton club dans ton agenda » (agenda/) : la page de chacun mène à son agenda à lui (S-4, 21 décembre 2026).
  const agenda = capture.pages.find((p) => p.type === 'agenda');
  const cles = [...new Set([...agenda.contenu.matchAll(/webcal:\/\/baromatch\.fr\/agenda\/([a-z0-9-]+)\.ics/g)].map((m) => m[1]))];
  // Toute la Ligue 1 d’abord, puis ses dix-huit clubs.
  expect(cles).toHaveLength(19);
  expect(cles.shift()).toBe('ligue-1');
  for (const cle of cles) {
    const club = pageDe(capture, cheminDuClub(cle));
    expect([...club.contenu.matchAll(/webcal:\/\/[^"]+/g)].map((m) => m[0]), cle).toEqual([`webcal://baromatch.fr/agenda/${cle}.ics`]);
  }
});

test('un club, c’est son disque à ses deux couleurs : aucune image, aucun écusson', () => {
  for (const p of capture.pages.filter((x) => x.type === 'club')) {
    // Une pile de trois cartons, un seul imprimé ; le dessin se tait (le nom du club est dans le titre).
    const [, pile] = p.contenu.match(/<div class="objet disque" aria-hidden="true"><div class="disque__pile">([\s\S]*?)<\/div><\/div>/) ?? [];
    expect(pile, p.chemin).toMatch(/^<span class="galet"><\/span><span class="galet"><\/span><span class="galet se-pose[^"]*"><svg class="encre"/);
    expect(pile.match(/class="galet/g), p.chemin).toHaveLength(3);
    // Aucune image dans la page ; au pied du site, une photo de carton, rien d’autre.
    const [avant, apres] = p.contenu.split('</main>');
    expect(avant, p.chemin).not.toMatch(/<img\b|<image\b/);
    for (const [, src] of apres.matchAll(/<img\b[^>]*\bsrc="([^"]*)"/g)) expect(src, p.chemin).toMatch(/^\/img\/carton\/[a-z-]+\.(?:webp|avif)$/);
    // Le nom du club écrit en rond autour de ses couleurs ferait un écusson : le bord ne dit que la saison et Baromatch.
    const bord = [...pile.matchAll(/<textPath[^>]*>([^<]*)<\/textPath>/g)].map((m) => m[1]);
    expect(bord.at(-1), p.chemin).toBe('Baromatch');
    for (const mot of bord.slice(0, -1)) expect(mot, p.chemin).toMatch(/^Saison \d\d\/\d\d$/);
  }
});

test('la page d’un club reste quand il n’a plus de match au programme : en noindex, et elle le dit', async () => {
  const dernierMatch = new Date(MAINTENANT_DE_LA_CAPTURE - 10 * 86_400_000).toISOString();
  const precedent = { pages: { '/matchs/club/exemple-fc/': { type: 'club', cle: 'exemple-fc', memoire: { nom: 'Exemple FC', nomComplet: 'Exemple FC', dernierMatch } } } };
  const anciens = anciensDe(precedent);
  expect(anciens.clubs).toEqual([{ cle: 'exemple-fc', nom: 'Exemple FC', nomComplet: 'Exemple FC', dernierMatch }]);
  const site = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, racine, contenu: chargerLeContenu(racine), anciens: { matchs: [], bars: [], ...anciens } });
  const p = pageDe(site, '/matchs/club/exemple-fc/');
  expect(p.indexable).toBe(false);
  expect(p.contenu).toContain(TEXTES_SUIVRE.chapeauSansMatch);
  expect(p.memoire).toEqual({ nom: 'Exemple FC', nomComplet: 'Exemple FC', dernierMatch });
  // La mémoire d’un club porte toujours la date de son dernier match connu.
  expect(pageDe(capture, '/matchs/club/arsenal/').memoire.dernierMatch).toMatch(/^2026-/);
  // Les pages des clubs gardent leur mémoire dans l’état, pour le passage suivant.
  expect(pageDe(capture, '/matchs/club/arsenal/').memoire).toMatchObject({ nom: 'Arsenal' });
});

test('chaque page de match mène aux pages de ses deux clubs, et chaque compétition à tous ses clubs', () => {
  const clubs = new Set(capture.pages.filter((p) => p.type === 'club').map((p) => p.chemin));
  const matchs = capture.pages.filter((p) => p.type === 'match' && p.memoire?.debut && Date.parse(p.memoire.debut) > MAINTENANT_DE_LA_CAPTURE);
  expect(matchs.length).toBeGreaterThan(10);
  for (const p of matchs) {
    for (const lien of [...p.contenu.matchAll(/href="(\/matchs\/club\/[^"]+)"/g)].map((m) => m[1])) expect(clubs.has(lien), `${p.chemin} → ${lien}`).toBe(true);
  }
  expect(pageDe(capture, '/matchs/arsenal-everton-2026-10-24/').contenu).toContain('<a href="/matchs/club/arsenal/">Les matchs d’Arsenal</a>');
  expect(pageDe(capture, '/matchs/arsenal-everton-2026-10-24/').contenu).toContain('<a href="/matchs/club/everton/">Les matchs d’Everton</a>');
  const premier = pageDe(capture, '/matchs/competition/premier-league/');
  expect(premier.contenu).toContain('<h2 id="titre-clubs">Les clubs de la Premier League et leur prochain match</h2>');
  for (const cle of ['arsenal', 'chelsea', 'man-city']) expect(premier.contenu).toContain(`href="/matchs/club/${cle}/"`);
});

// ---------- Ce qui n’arrive que certains jours : un match qui se joue, un report, un club sans couleurs connues ----------

const CLUBS_DES_CAS = { psg: ['paris-saint-germain', 'Paris Saint-Germain'], ol: ['olympique-lyonnais', 'Olympique Lyonnais'], om: ['olympique-de-marseille', 'Olympique de Marseille'], lens: ['rc-lens', 'RC Lens'], inconnu: [null, 'Football Club de Saint-Exemple-les-Bois'] };
// Le lundi 21 décembre 2026, à 21:00 à Paris : PSG – OL a commencé à 20:45, et l’OL n’a plus d’autre match.
const soirDeMatch = async (matchs, maintenant = '2026-12-21T20:00:00Z') => {
  const club = (cle) => { const [slug, nom] = CLUBS_DES_CAS[cle]; return { nom, fiche: { ...(slug ? { slug } : {}), canonicalName: nom } }; };
  const dossier = mkdtempSync(path.join(tmpdir(), 'clubs-'));
  try {
    const fichier = path.join(dossier, 'cas.json');
    writeFileSync(fichier, JSON.stringify({ bars: [], matchNights: [], matches: matchs.map(([startAt, league, a, b, plus = {}], i) => ({ id: `cas-${i}`, startAt, league, homeTeam: club(a).nom, awayTeam: club(b).nom, homeClub: club(a).fiche, awayClub: club(b).fiche, ...plus })) }));
    return await construireEnMemoire({ source: `scenario:${fichier}`, maintenant: Date.parse(maintenant), racine, contenu: chargerLeContenu(racine) });
  } finally { rmSync(dossier, { recursive: true, force: true }); }
};
const PENDANT_LE_MATCH = [
  ['2026-12-21T19:45:00.000Z', 'Ligue 1', 'psg', 'ol'],
  ['2026-12-28T19:45:00.000Z', 'Ligue 1', 'psg', 'om'],
  ['2026-12-23T19:00:00.000Z', 'Ligue 1', 'lens', 'om', { status: 'POSTPONED' }],
  ['2026-12-29T17:45:00.000Z', 'Ligue Conférence', 'inconnu', 'lens'],
];
const sceneDe = (p) => p.contenu.match(/<section class="scene [\s\S]*?<\/section>/)[0];
const chapitreDe = (p, id) => p.contenu.match(new RegExp(`<section class="chap[^"]*" aria-labelledby="${id}">[\\s\\S]*?<\\/section>`))?.[0] ?? null;
const listeDe = (p) => chapitreDe(p, 'titre-matchs');
// Ce qui se joue, en tête de la feuille.
const commenceDe = (p) => chapitreDe(p, 'titre-commence');
// Les matchs que les données structurées annoncent : « Les prochains matchs … » d’un club, la journée qui vient d’une compétition.
const annoncesDe = (p) => [...p.contenu.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].flatMap((m) => JSON.parse(m[1])['@graph'])
  .filter((n) => n['@type'] === 'ItemList' && /^(?:Les prochains matchs|Le week-end|La semaine|La prochaine journée)/.test(n.name)).flatMap((n) => n.itemListElement.map((i) => i.name));

test('un match commencé quitte « Les prochains matchs » : il a son chapitre, en tête, et dit « Commencé à 20:45 » ; le prochain est toujours à venir', async () => {
  const site = await soirDeMatch(PENDANT_LE_MATCH);
  expect(site.refusees).toEqual([]);
  // Le PSG a un autre match : la scène l’annonce et le compte. Celui qui se joue ouvre la feuille, son affiche en éclipse ; la liste et
  // les données structurées ne l’appellent plus un prochain match.
  const psg = pageDe(site, '/matchs/club/psg/');
  expect(h1De(psg)).toBe('Le prochain match du PSG');
  expect(lu(sceneDe(psg))).toContain('Le prochain : PSG – OM Lundi 28 décembre à 20:45');
  expect(psg.contenu.match(/data-decompte="([^"]*)"/)[1]).toBe('2026-12-28T20:45:00+01:00');
  expect(psg.description).toContain('PSG – OM, lundi 28 décembre à 20:45');
  expect(lu(commenceDe(psg))).toMatch(/^Déjà commencé .*PSG – OL Commencé à 20:45 Ligue 1, à domicile$/);
  expect(commenceDe(psg).match(/class="belle belle--petite belle--eclipse"/g)).toHaveLength(1);
  expect(psg.contenu.indexOf('id="titre-commence"')).toBeLessThan(psg.contenu.indexOf('id="titre-matchs"'));
  // Jusqu’où vont les données : le dernier jour connu de son championnat (la Ligue Conférence, le 29, n’en dit rien).
  expect(lu(listeDe(psg))).toMatch(/Paris Saint-Germain : 1 match d’ici le 28 décembre, à l’heure de Paris\..*PSG – OM 20:45/);
  expect(lu(listeDe(psg))).not.toMatch(/OL|Commencé/);
  expect(listeDe(psg)).not.toContain('belle--eclipse');
  expect(annoncesDe(psg)).toEqual(['PSG – OM']);
  // L’OL n’en a plus d’autre : ni « prochain », ni temps qui reste, ni liste ; la scène montre le match qui se joue.
  const ol = pageDe(site, '/matchs/club/ol/');
  expect(h1De(ol)).toBe('Les matchs de l’OL');
  expect(`${ol.titre} ${lu(sceneDe(ol))} ${ol.description}`).not.toMatch(/prochain/i);
  expect(lu(sceneDe(ol))).toContain('PSG – OL Commencé à 20:45 À l’extérieur, en Ligue 1');
  expect(ol.contenu).not.toContain('data-decompte');
  expect(lu(commenceDe(ol))).toMatch(/^Déjà commencé .*PSG – OL Commencé à 20:45 Ligue 1, à l’extérieur$/);
  expect(listeDe(ol)).toBeNull();
  expect(annoncesDe(ol)).toEqual([]);
  // La compétition : le prochain ; en tête, sous l’affiche de celui qui se joue, en éclipse, « Commencé à 20:45 ».
  const ligue1 = pageDe(site, '/matchs/competition/ligue-1/');
  expect(lu(sceneDe(ligue1))).toMatch(/Un match de Ligue 1 ce soir \? Oui : PSG – OL ?, à 20:45\. Lundi 28 décembre : 1 match .*20:45 PSG – OM /);
  expect(lu(commenceDe(ligue1))).toMatch(/^Déjà commencé Lundi 21 décembre 20:45 PSG – OL Commencé à 20:45$/);
  expect(commenceDe(ligue1).match(/class="belle belle--petite belle--eclipse"/g)).toHaveLength(1);
  expect(lu(listeDe(ligue1))).toMatch(/^Le prochain match de Ligue 1 .*Horaires relevés le lundi 21 décembre 2026\./);
  expect(lu(listeDe(ligue1))).not.toMatch(/OL|Commencé/);
  // La journée qui vient, et ce qui se joue d’ici elle ; un match reporté est sur la page, pas dans la liste.
  expect(annoncesDe(ligue1)).toEqual(['PSG – OM']);
  // Un match reporté n’a pas d’affiche : sa ligne le dit, sous son jour.
  expect(chapitreDe(ligue1, 'titre-avant')).toMatch(/<span class="regarder-matchs__nom">Lens\u00a0– OM<\/span><small class="regarder-matchs__infos"><strong>Match reporté<\/strong>/);
  // Avant le coup d’envoi, rien n’a commencé : pas de chapitre en plus.
  const avant = await soirDeMatch(PENDANT_LE_MATCH, '2026-12-21T19:44:00Z');
  for (const chemin of ['/matchs/club/psg/', '/matchs/club/ol/', '/matchs/competition/ligue-1/']) {
    expect(commenceDe(pageDe(avant, chemin)), chemin).toBeNull();
    // Le match du soir, en tête de la feuille : dans la liste d’un club ; d’une compétition, dans son chapitre, devant la journée qui vient.
    const page = pageDe(avant, chemin);
    const [premier] = page.contenu.match(/<section class="chap[^"]*" aria-labelledby="titre-(?:matchs|avant)">[\s\S]*?<\/section>/);
    expect(lu(premier), chemin).toMatch(/PSG – OL/);
  }
});

test('un match est joué 2 h 15 après son coup d’envoi, 3 h dans une coupe : il quitte la page', async () => {
  const deux = [['2026-12-21T19:45:00.000Z', 'Ligue 1', 'psg', 'ol'], ['2026-12-21T19:45:00.000Z', 'Ligue des champions', 'lens', 'om'], ['2026-12-28T19:45:00.000Z', 'Ligue 1', 'psg', 'om']];
  const aLheure = async (heure) => {
    const site = await soirDeMatch(deux, `2026-12-21T${heure}:00Z`);
    return ['/matchs/club/psg/', '/matchs/club/om/', '/matchs/competition/ligue-1/', '/matchs/competition/ligue-des-champions/'].map((chemin) => {
      const p = pageDe(site, chemin);
      return commenceDe(p) ? lu(commenceDe(p)).match(/PSG – OL|Lens – OM/)[0] : null;
    });
  };
  // 22:59 à Paris, puis 23:00 ; 23:44, puis 23:45.
  expect(await aLheure('21:59')).toEqual(['PSG – OL', 'Lens – OM', 'PSG – OL', 'Lens – OM']);
  expect(await aLheure('22:00')).toEqual([null, 'Lens – OM', null, 'Lens – OM']);
  expect(await aLheure('22:44')).toEqual([null, 'Lens – OM', null, 'Lens – OM']);
  expect(await aLheure('22:45')).toEqual([null, null, null, null]);
});

test('un match reporté le dit à la place de son heure, et ne compte pas', async () => {
  const site = await soirDeMatch(PENDANT_LE_MATCH);
  const om = pageDe(site, '/matchs/club/om/');
  expect(lu(listeDe(om))).toContain('Olympique de Marseille : 1 match d’ici le 28 décembre, à l’heure de Paris.');
  const [reporte] = [...listeDe(om).matchAll(/<li id="m-2026-12-23">[\s\S]*?<\/li>/g)].map((m) => m[0]);
  expect(lu(reporte)).toMatch(/Lens – OM Match reporté Ligue 1, à l’extérieur$/);
  expect(lu(reporte)).not.toMatch(/\d\d:\d\d/);
});

test('un club dont l’appli ne connaît pas les couleurs : un carton nu à son nom, sur sa page et sur la table, jamais une couleur devinée', async () => {
  const site = await soirDeMatch(PENDANT_LE_MATCH);
  const inconnu = pageDe(site, '/matchs/club/football-club-de-saint-exemple-les-bois/');
  const pile = inconnu.contenu.match(/<div class="disque__pile">([\s\S]*?)<\/div>/)[1];
  expect(texteDuDessin(pile)).toBe('Saison 26/27 Baromatch Football Club de Saint-Exemple-les-Bois');
  expect([...new Set([...pile.matchAll(/(?:fill|stroke)="(#[0-9A-Fa-f]{6})"/g)].map((m) => m[1]))]).toEqual(['#14151F']);
  expect(inconnu.contenu).not.toContain('class="scene__ecrans"');
  const table = pageDe(site, '/matchs/competition/ligue-conference/').contenu.match(/<ul class="etal__clubs"[\s\S]*?<\/ul>/)[0];
  expect(table.match(/<li\b/g)).toHaveLength(2);
  expect(table).toMatch(/<a class="jeton" href="\/matchs\/club\/football-club-de-saint-exemple-les-bois\/"><svg class="jeton__nu"/);
});

test('une compétition dont le prochain match oppose deux noms très longs garde sa page : sa description tient dans ses bornes', async () => {
  const site = await soirDeMatch([['2026-12-29T17:45:00.000Z', 'Ligue Conférence', 'inconnu', 'lens'], ['2026-12-30T17:45:00.000Z', 'Ligue Conférence', 'om', 'inconnu']]);
  expect(site.refusees).toEqual([]);
  const { description } = pageDe(site, '/matchs/competition/ligue-conference/');
  expect(description.length).toBeGreaterThanOrEqual(70);
  expect(description.length).toBeLessThanOrEqual(155);
});

test('le mois d’un club : chaque jour de match porte le disque de l’adversaire et mène au match ; les autres jours ne sont pas du texte', () => {
  const psg = pageDe(capture, '/matchs/club/psg/');
  const mois = [...psg.contenu.matchAll(/<table class="mois" data-mois="(\d{4}-\d\d)">([\s\S]*?)<\/table>/g)];
  expect(mois.map((m) => m[1])).toEqual(['2026-10', '2026-11']);
  const [, , octobre] = mois[0];
  // Octobre 2026 commence un jeudi et a trente et un jours, chacun une fois, dans l’ordre.
  expect([...octobre.matchAll(/data-j="(\d+)"/g)].map((m) => Number(m[1]))).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
  expect(octobre.match(/<tbody>\n<tr>((?:<td><\/td>)*)/)[1]).toBe('<td></td>'.repeat(3));
  expect([...octobre.matchAll(/<th scope="col" aria-label="(\w+)">(\w)<\/th>/g)].map((m) => `${m[2]}${m[1]}`)).toEqual(['Llundi', 'Mmardi', 'Mmercredi', 'Jjeudi', 'Vvendredi', 'Ssamedi', 'Ddimanche']);
  const jours = [...octobre.matchAll(/<td class="mois__match" data-j="(\d+)"><a href="([^"]+)">([\s\S]*?)<\/a><\/td>/g)];
  expect(jours.map((m) => lu(m[3]))).toEqual(['17 : Strasbourg – PSG, 17:15', '20 : PSG – Barça, 21:00', '25 : PSG – OL, 20:45', '30 : Le Havre – PSG, 19:00']);
  // L’adversaire, jamais le club de la page : son disque est partout ailleurs.
  const code = (html) => html.match(/<svg class="insigne"[\s\S]*?<\/svg>/)[0].replace(/\bid="[^"]*"|url\([^)]*\)|href="[^"]*"/g, '');
  expect(new Set(jours.map((m) => code(m[3]))).size).toBeGreaterThan(1);
  // Le match qui a sa page y mène ; un autre, à sa ligne, qui existe.
  for (const [, , adresse] of jours) {
    if (adresse.startsWith('#')) expect(psg.contenu).toContain(`<li id="${adresse.slice(1)}">`);
    else expect(capture.pages.some((p) => p.chemin === adresse), adresse).toBe(true);
  }
  // Une page ne change pas chaque jour : « aujourd’hui » n’y est pas écrit (decompte.js le cercle).
  expect(psg.contenu).not.toMatch(/est-auj|aujourd’hui/);
});

test('le lisez-moi de clubs.json dit à quoi sert « de »', () => {
  const clubs = JSON.parse(readFileSync(`${racine}/generateur/contenu/clubs.json`, 'utf8'));
  expect(clubs._lisezMoi).toContain('« de » (facultatif)');
  expect(clubs.inter.de).toBe('de l’Inter');
});

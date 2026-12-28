// La page d’un club répond à « match psg horaire », « prochain match om », « psg calendrier » (generateur/suivre.mjs) : au premier écran, son
// prochain match, l’heure de Paris, puis les trois d’après ; plus bas, comment le voir à Paris. Sur les vrais matchs du 19 décembre 2026 au
// 31 janvier 2027 (tests/donnees/semaine-reelle.json), aucun bar publié, comme aujourd’hui :
// - chaque ligne est un match des données, à son jour et à son heure, et aucun ne manque entre eux ; l’envoi à la bande dit les mêmes ;
// - « Au même moment » : chaque nombre et chaque match se recomptent dans la liste ;
// - le nom entier du club, tel qu’on le tape, se lit une fois ;
// - deux clubs ouverts à Google ne se répètent pas, même quand ils se rencontrent ;
// - sur le plus petit téléphone, le match, les suivants et le bouton se voient sans défiler.
import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { heureDeParis, jourDeParis } from '../generateur/heure.mjs';
import { etatDuMatch } from '../generateur/scene.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { TEXTES_SUIVRE } from '../generateur/suivre.mjs';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple } from './outils/site-genere.mjs';

const VRAIS_MATCHS = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
const paris = (quand) => Date.parse(`${quand.replace(' ', 'T')}:00+01:00`);
const lu = (html) => texteVisible(`<body>${html}`).replace(/\u00A0/g, ' ').replace(/ (?=[,.])/g, '');
const OUVERTS = Object.keys(TEXTES_SUIVRE.clubs).filter((cle) => !cle.startsWith('_'));
// Un lundi de trêve, un samedi pendant des matchs, un dimanche où Lens et le PSG se rencontrent, un mercredi d’Europe, la veille d’un derby.
const QUAND = ['2026-12-28 14:10', '2027-01-02 17:30', '2027-01-03 18:00', '2027-01-12 10:00', '2027-01-20 20:00'];
const sites = new Map();
const siteDu = (quand) => {
  if (!sites.has(quand)) sites.set(quand, construireEnMemoire({ source: VRAIS_MATCHS, maintenant: paris(quand), racine, contenu: chargerLeContenu(racine) }));
  return sites.get(quand);
};
const pageDuClub = async (quand, cle) => {
  const page = (await siteDu(quand)).pages.find((p) => p.chemin === `/matchs/club/${cle}/`);
  expect(page, `${cle}, ${quand}`).toBeTruthy();
  return page.contenu;
};
const sceneDe = (html) => html.match(/<section class="scene scene--club[\s\S]*?<\/section>/)[0];
const nomDe = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
// Les matchs d’un club qui n’ont pas commencé, relus dans les données : ni reportés, ni annulés.
const aVenirDe = async (quand, cle) => (await siteDu(quand)).donnees.matchs
  .filter((m) => [m.domicile.cle, m.exterieur.cle].includes(cle) && !m.statut && m.debut > paris(quand)).sort((a, b) => a.debut - b.debut);
// Ceux que le premier écran montre après le prochain : trois au plus, jusqu’au dernier jour connu du championnat du club. Au-delà, il en manque à la
// liste ; un club dont elle n’a pas le championnat n’en a aucun.
const CHAMPIONNAT = /^(?:Ligue 1|Premier League|LaLiga|Serie A|Bundesliga)$/;
const suiteDe = async (quand, cle) => {
  const [, ...apres] = await aVenirDe(quand, cle);
  const { matchs } = (await siteDu(quand)).donnees;
  const championnat = matchs.find((m) => [m.domicile.cle, m.exterieur.cle].includes(cle) && !m.statut && m.debut > paris(quand) - 2 * 3_600_000 && CHAMPIONNAT.test(m.competition))?.competition;
  const dernier = Math.max(...matchs.filter((m) => championnat && m.competition === championnat).map((m) => m.debut));
  return { championnat, suite: apres.filter((m) => m.debut <= dernier).slice(0, 3) };
};
const chapitre = (html, id) => html.match(new RegExp(`<section class="chap[^"]*" aria-labelledby="${id}">[\\s\\S]*?</section>`))?.[0];

test('au premier écran, le prochain match à l’heure de Paris, puis les trois d’après, sans en sauter un ; l’envoi à la bande dit les mêmes', async () => {
  let lignes = 0;
  for (const quand of QUAND) {
    for (const p of (await siteDu(quand)).pages.filter((x) => x.type === 'club')) {
      const [prochain] = await aVenirDe(quand, p.cle);
      const { championnat, suite } = await suiteDe(quand, p.cle);
      const scene = sceneDe(p.contenu);
      const rangs = [...scene.matchAll(/<tr><th[^>]*><span class="visuellement-cache">([^<]+)<\/span>.*?<time datetime="([^"]+)">([^<]+)<\/time><\/td><td>([^<]+?)(?: <small>([^<]+)<\/small>)?<\/td><\/tr>/g)]
        .map(([, , iso, heure, match, competition]) => [Date.parse(iso), heure, match, competition]);
      const enUnMot = (nom) => (nom === championnat ? undefined : /^Coupe /.test(nom) ? 'Coupe' : /^Ligue (?:des champions|Europa|Conférence)$/.test(nom) ? 'Europe' : nom);
      expect(rangs, `${p.cle}, ${quand}`).toEqual(suite.map((m) => [m.debut, m.heureConfirmee ? heureDeParis(m.debut) : expect.any(String), nomDe(m), enUnMot(m.competition)]));
      lignes += rangs.length;
      if (!prochain) continue;
      expect(lu(scene), `${p.cle}, ${quand}`).toContain(nomDe(prochain));
      if (prochain.heureConfirmee) expect(lu(scene), `${p.cle}, ${quand}`).toMatch(new RegExp(`à ${heureDeParis(prochain.debut)} Heure de Paris, à (?:domicile|l’extérieur), en ${prochain.competition}`));
      const message = decodeURIComponent(scene.match(/href="https:\/\/wa\.me\/\?text=([^"]+)"/)[1]).replace(/\u00A0/g, ' ');
      for (const m of [prochain, ...suite]) expect(message, `${p.cle}, ${quand}`).toContain(nomDe(m));
      expect(message.split('\n'), `${p.cle}, ${quand}`).toHaveLength(suite.length ? 3 + suite.length : 1);
    }
  }
  expect(lignes).toBeGreaterThan(500);
  // LaLiga s’arrête au 11 janvier dans ces listes : Barcelone ne passe pas de là à son match d’Europe du 20. Le Celtic, dont le championnat n’y est
  // pas, n’a que son prochain match.
  expect((await suiteDe(QUAND[0], 'barca')).suite.every((m) => m.debut < Date.parse('2027-01-12T00:00:00Z'))).toBe(true);
});

test('un jour où il joue, chaque club le dit dès le premier écran ; un club hors de la liste ne dit jamais « Rien au programme »', async () => {
  let hors = 0;
  for (const quand of QUAND) {
    const { donnees, pages } = await siteDu(quand);
    for (const p of pages.filter((x) => x.type === 'club')) {
      const joue = donnees.matchs.some((m) => [m.domicile.cle, m.exterieur.cle].includes(p.cle) && !m.statut && jourDeParis(m.debut) === jourDeParis(paris(quand)));
      const question = lu(sceneDe(p.contenu)).match(/ joue (?:ce soir|aujourd’hui) \? (Oui|C’est joué|Rien au programme)/);
      expect(question?.[1] ?? null, `${p.cle}, ${quand}`).toEqual(joue ? expect.stringMatching(/^(?:Oui|C’est joué)$/) : OUVERTS.includes(p.cle) ? 'Rien au programme' : null);
      if (joue && !OUVERTS.includes(p.cle)) hors += 1;
    }
  }
  expect(hors).toBeGreaterThan(20);
});

test('« Au même moment » : ce que la liste a d’autre quand le match commence, le bon nombre, et chaque match nommé en est', async () => {
  let lus = 0;
  for (const quand of QUAND) {
    const { donnees, pages } = await siteDu(quand);
    for (const p of pages.filter((x) => x.type === 'club')) {
      const ou = lu(chapitre(p.contenu, 'titre-ou') ?? '');
      const enScene = (await aVenirDe(quand, p.cle))[0];
      if (!enScene?.heureConfirmee) { expect(ou, `${p.cle}, ${quand}`).not.toContain('Au même moment'); continue; }
      const ensemble = donnees.matchs.filter((m) => m !== enScene && !m.statut && m.heureConfirmee && etatDuMatch(m, paris(quand)) !== 'joue'
        && m.debut > enScene.debut - 105 * 60_000 && m.debut <= enScene.debut + 30 * 60_000);
      const phrase = ou.match(/Au même moment : (?:(\d+) autres matchs, dont )?(.+?)\. Un écran n’en montre qu’un : demande bien celui /);
      expect(Boolean(phrase), `${p.cle}, ${quand}`).toBe(ensemble.length > 0);
      if (!phrase) continue;
      if (phrase[1]) expect(Number(phrase[1]), `${p.cle}, ${quand}`).toBe(ensemble.length);
      else expect(ensemble.length, `${p.cle}, ${quand}`).toBeLessThanOrEqual(2);
      const nommes = phrase[2].split(' et ');
      expect(nommes, `${p.cle}, ${quand}`).toHaveLength(Math.min(2, ensemble.length));
      for (const nom of nommes) expect(ensemble.map(nomDe), `${p.cle}, ${quand}`).toContain(nom);
      lus += 1;
    }
  }
  expect(lus).toBeGreaterThan(200);
});

test('« Où regarder le match du PSG à Paris ? » : la question avec le vrai jour et la vraie heure, sans bar inventé', async () => {
  const ou = lu(chapitre(await pageDuClub('2026-12-28 14:10', 'psg'), 'titre-ou'));
  expect(ou).toContain('Où regarder le match du PSG à Paris ?');
  expect(ou).toContain('Demande le PSG, pas « le foot ». « Vous passez le match du PSG, dimanche à 20:45, avec le son ? »');
  expect(ou).toContain('Coup d’envoi à 20:45, fin vers 22:45.');
  expect(ou).toContain('Arrondissement par arrondissement Où regarder le match à Paris');
  expect(ou).toContain('Baromatch ne donne pas la chaîne : demande au bar, il la connaît.');
  // Le jour du relevé, sous le titre de ses matchs.
  const siens = lu(chapitre(await pageDuClub('2026-12-28 14:10', 'psg'), 'titre-matchs'));
  expect(siens).toContain(`Paris Saint-Germain : ${(await aVenirDe('2026-12-28 14:10', 'psg')).length} matchs`);
  expect(siens).toContain('à l’heure de Paris. Horaires relevés le lundi 28 décembre 2026.');
  // Son seul match se joue déjà : la question ne donne pas une heure passée.
  const pendant = lu(chapitre(await pageDuClub('2027-01-02 17:30', 'levante'), 'titre-ou'));
  expect(pendant).toMatch(/^Où regarder le match à Paris \? Cherche « bar sportif »/);
  expect(pendant).not.toMatch(/Vous passez|Coup d’envoi|Au même moment/);
});

test('le titre et la description ont les mots qu’on tape ; le nom entier du club se lit une fois', async () => {
  const { pages } = await siteDu('2026-12-28 14:10');
  const titre = (cle) => pages.find((p) => p.chemin === `/matchs/club/${cle}/`).titre;
  expect(titre('psg')).toBe('Prochain match du PSG : horaire, date et calendrier');
  expect(titre('om')).toBe('Prochain match de l’OM : horaire, date et calendrier');
  const { description } = pages.find((p) => p.chemin === '/matchs/club/psg/');
  expect(description).toMatch(/^Le prochain match du PSG : Lens – PSG, dimanche 3 janvier à 20:45, heure de Paris, puis .+ janvier à \d\d:\d\d/);
  for (const [cle, nom] of [['psg', 'Paris Saint-Germain'], ['om', 'Olympique de Marseille'], ['ol', 'Olympique Lyonnais'], ['barca', 'Barcelone'], ['man-united', 'Manchester United'], ['man-city', 'Manchester City'], ['bayern', 'Bayern Munich'], ['inter', 'Inter Milan']]) {
    const mots = lu((await pageDuClub('2026-12-28 14:10', cle)).split('<main')[1].split('</main>')[0]);
    expect(mots.split(`${nom} :`), cle).toHaveLength(2);
  }
});

test('deux clubs ouverts à Google ne se répètent pas, même quand ils se rencontrent : moins de 60 % de la plus courte des deux pages se lit aussi sur l’autre', async () => {
  // La même mesure que pour deux compétitions (programme-en-mots.spec.mjs) : par suites de cinq mots, sans la liste d’attente ni l’état de l’appli.
  const suites = (p) => {
    const dit = p.contenu.split('<main')[1].split('</main>')[0].replace(/<section class="chap regarder-section (?:regarder-premiers|regarder-attente)[\s\S]*?<\/form>[\s\S]*?<\/section>|<p class="scene__(?:phrase|etat)">[\s\S]*?<\/p>/g, ' ');
    expect(dit, `${p.chemin} : la liste d’attente est retirée`).not.toContain('<form');
    const mots = lu(`<main${dit}`).toLowerCase().split(/\s+/);
    return new Set(mots.slice(0, -4).map((_, i) => mots.slice(i, i + 5).join(' ')));
  };
  for (const quand of QUAND) {
    const ouverts = (await siteDu(quand)).pages.filter((p) => p.type === 'club' && p.indexable).map((p) => [p.cle, suites(p)]);
    expect(ouverts.map(([cle]) => cle).sort()).toEqual([...OUVERTS].sort());
    ouverts.forEach(([a, A], i) => ouverts.slice(i + 1).forEach(([b, B]) => {
      expect([...A].filter((x) => B.has(x)).length / Math.min(A.size, B.size), `${a} et ${b}, ${quand}`).toBeLessThan(0.6);
    }));
  }
});

test.describe('au premier écran d’un téléphone', () => {
  let dossier;
  let serveur;
  test.beforeAll(async () => {
    test.setTimeout(120_000);
    dossier = mkdtempSync(path.join(tmpdir(), 'club-en-mots-'));
    await construireLeSiteDExemple(dossier, { source: VRAIS_MATCHS, maintenant: paris(QUAND[0]), contenu: chargerLeContenu(racine), rendu: null });
    const port = await new Promise((resoudre) => { const sonde = createServer(); sonde.listen(0, '127.0.0.1', () => { const { port: libre } = sonde.address(); sonde.close(() => resoudre(libre)); }); });
    serveur = await demarrerServeur(port, -1, { dossier });
  });
  test.afterAll(async () => { await serveur?.arreter(); rmSync(dossier, { recursive: true, force: true }); });

  for (const [largeur, hauteur, lignes] of [[320, 640, 2], [360, 640, 2], [375, 667, 2], [390, 664, 2], [390, 844, 3], [430, 932, 3]]) {
    test(`${largeur} × ${hauteur} : le prochain match, ${lignes} d’après, une ligne chacun, et le bouton entier`, async ({ browser }) => {
      const contexte = await browser.newContext({ viewport: { width: largeur, height: hauteur }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', timezoneId: 'Europe/Paris' });
      const onglet = await contexte.newPage();
      await onglet.clock.setFixedTime(paris(QUAND[0]));
      for (const cle of [...OUVERTS, 'man-united', 'barca']) {
        await onglet.goto(`${serveur.adresse}/matchs/club/${cle}/`);
        await onglet.evaluate(() => document.fonts.ready);
        const vu = await onglet.evaluate(() => {
          const rangs = [...document.querySelectorAll('.scene .horaires tbody tr')].filter((tr) => tr.getClientRects().length);
          const bouton = document.querySelector('.scene__bouton').getBoundingClientRect();
          return { hauts: rangs.map((tr) => Math.round(tr.getBoundingClientRect().height / parseFloat(getComputedStyle(tr).lineHeight))), bas: Math.max(...rangs.map((tr) => tr.getBoundingClientRect().bottom)), haut: bouton.top, bouton: bouton.bottom, deborde: document.documentElement.scrollWidth - innerWidth };
        });
        expect(vu.hauts, cle).toEqual(Array(Math.min(lignes, (await suiteDe(QUAND[0], cle)).suite.length)).fill(1));
        expect(vu.bas, cle).toBeLessThanOrEqual(vu.haut);
        expect(vu.bouton, cle).toBeLessThanOrEqual(hauteur);
        expect(vu.deborde, cle).toBeLessThanOrEqual(0);
      }
      await contexte.close();
    });
  }
});

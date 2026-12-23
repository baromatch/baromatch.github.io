// Ce que le générateur (generateur/accueil.mjs) écrit dans l’accueil : une ligne vraie sur le prochain coup d’envoi (le jour,
// vrai à toute heure, même lu sans script : « samedi » dans les sept jours, sa date entière au-delà ; l’heure, le match, sa page), ce qu’il en est des bars et la porte du
// bar ; les affiches des matchs suivants ; puis la semaine, qui mène à tous les matchs. Ce fichier vérifie la logique du jour, la
// vérité sur les bars, la ligne, les affiches, la semaine, les insignes, et la tenue de la page dans une semaine chargée (25
// matchs, tests/donnees/semaine-pleine.json).
// (Réécrit le 22 décembre 2026 : le tableau de trois matchs est devenu cette ligne et les affiches ; ses volets et sa première ligne,
// « Le prochain coup d’envoi » ou « Les matchs de ce soir ont commencé. », sont partis : le sous-bock montre l’heure, la question du
// haut dit le jour.)
// Ce que le script dit selon l’heure du visiteur (« Ce soir », « Demain »…) : tests/accueil.spec.mjs.
import { test, expect } from '@playwright/test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { AFFICHES_DE_L_ACCUEIL, blocDeLaSemaine, controlerLaSemaine, jourDit, matchsDeLAccueil, MATCHS_DE_L_ACCUEIL } from '../generateur/accueil.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { DUREE_MATCH_MS } from '../generateur/donnees.mjs';
import { heureDeParis } from '../generateur/heure.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { racine } from './outils/environnement.mjs';
import { leSousBockEstPose } from './outils/attente.mjs';
import { lireLesDebordements } from './outils/debordements.mjs';
import { construireLeSiteDExemple } from './outils/site-genere.mjs';

const SEMAINE_PLEINE = path.join(racine, 'tests', 'donnees', 'semaine-pleine.json');
const normaliser = (texte) => texte.replace(/\s+/g, ' ').trim();
// La phrase des bars et la porte, le jour et l’heure du match, la phrase dite aux lecteurs d’écran : sans leurs balises.
const sansBalises = (html = '') => normaliser(html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&'));
const phrase = (bloc) => sansBalises(bloc.match(/<p class="ligne__bars"[^>]*>([\s\S]*?)<\/p>/)?.[1]);
const quand = (bloc) => sansBalises(bloc.match(/<span class="match__quand">([\s\S]*?<span data-quand>[^<]*)<\/span><\/span>/)?.[1]);
const dit = (bloc) => sansBalises(bloc.match(/data-dit>([^<]*)</)?.[1]);

let site;
test.beforeAll(async () => {
  site = await construireEnMemoire({ source: `scenario:${SEMAINE_PLEINE}`, maintenant: Date.parse('2026-10-30T07:00:00Z'), racine });
});
const bloc = (maintenant, donnees = site.donnees) => blocDeLaSemaine({ donnees, textes: site.contenu.textes, maintenant: Date.parse(maintenant) });

test.describe('le jour, dit comme on le dit', () => {
  test('le jour s’écrit comme accueil.js le dira (« samedi » dans les sept jours, sa date entière au-delà), avec l’heure du premier match ; la date et le nombre de matchs, pour qui écoute', () => {
    // Vendredi : deux matchs, à 19 h et 21 h 05 à Paris, à venir à 8 h comme à 19 h.
    const vendredi = bloc('2026-10-30T07:00:00Z');
    expect(quand(vendredi)).toBe('19:00, vendredi');
    expect(quand(bloc('2026-10-30T17:00:00Z'))).toBe('19:00, vendredi');
    expect(vendredi).toContain('data-coup-d-envoi="2026-10-30T19:00:00+01:00"');
    expect(dit(vendredi)).toBe('Prochain coup d’envoi : vendredi 30 octobre à 19:00, heure de Paris. 2 matchs ce jour-là.');
    // Vendredi 21 h 30 : ils ont commencé, le prochain jour de matchs est le samedi (les dix du samedi).
    expect(quand(bloc('2026-10-30T20:30:00Z'))).toMatch(/^\d\d:\d\d, samedi$/);
    expect(dit(bloc('2026-10-30T20:30:00Z'))).toMatch(/10 matchs ce jour-là\.$/);
    const sansLesDeuxProchains = { ...site.donnees, matchs: site.donnees.matchs.filter((m) => !/^2026-11-0[1-4]/.test(new Date(m.debut).toISOString())) };
    // Le jeudi 5, lu le vendredi 30 (six jours avant) puis le jeudi 29 (sept) : « jeudi » serait celui d’aujourd’hui, la date entière le dit.
    const leCinq = { ...site.donnees, matchs: site.donnees.matchs.filter((m) => new Date(m.debut).toISOString() >= '2026-11-05') };
    expect(quand(bloc('2026-10-31T23:00:00Z', sansLesDeuxProchains))).toMatch(/^\d\d:\d\d, jeudi$/);
    expect(quand(bloc('2026-10-30T12:00:00Z', leCinq))).toMatch(/^\d\d:\d\d, jeudi$/);
    expect(quand(bloc('2026-10-29T12:00:00Z', leCinq))).toMatch(/^\d\d:\d\d, jeudi 5 novembre$/);
    expect(dit(bloc('2026-10-30T12:00:00Z', leCinq))).toMatch(/^Prochain coup d’envoi : jeudi 5 novembre à /);
    // La fin du soir : trois heures après le dernier coup d’envoi (accueil.js laisse alors la place aux matchs suivants).
    expect(vendredi).toMatch(/data-fin="2026-10-31T00:05:00\+01:00"/);
  });

  test('un jour sans match à venir : les matchs du prochain jour qui en a ; aucun match à venir : une phrase vraie, aucun lien de match', () => {
    const saisons = matchsDeLAccueil(site.donnees, Date.parse('2026-11-02T10:00:00Z'));
    expect(saisons.length).toBeGreaterThan(0);
    expect(new Set(saisons.map((m) => new Date(m.debut).toISOString().slice(0, 10))).size).toBe(1);
    const rien = bloc('2026-12-30T10:00:00Z');
    expect(rien).toContain('Aucun match annoncé pour l’instant.');
    expect(rien).not.toMatch(/ligne__bars|class="etagere/);
    expect(rien).not.toMatch(/class="match"|data-coup-d-envoi|data-fin/);
    expect(controlerLaSemaine(rien)).toEqual([]);
  });

  // La ligne écrite pour un autre jour que celui de sa lecture : elle porte le jour de son match, jamais « ce soir » ni « demain », qui
  // deviendraient faux entre deux passages du robot ; un soir déjà commencé comme un soir sans match. (Vu en ligne le 21 décembre
  // 2026 : « Aucun match ce soir », deux matchs commencés.)
  test('à toute heure, la ligne porte le jour de son match, sa date pour qui écoute, et ne dit rien de ce soir : un soir commencé, fini, sans match, reporté', () => {
    const garder = (f) => ({ ...site.donnees, matchs: site.donnees.matchs.filter(f) });
    const leVendredi = (m) => new Date(m.debut).toISOString().startsWith('2026-10-30');
    const reporte = { ...site.donnees, matchs: site.donnees.matchs.map((m) => (leVendredi(m) ? { ...m, statut: 'reporte' } : m)) };
    for (const [heure, donnees, jour] of [
      ['2026-10-30T07:00:00Z', site.donnees, 'vendredi 30 octobre'], ['2026-10-30T19:30:00Z', site.donnees, 'vendredi 30 octobre'],
      ['2026-10-30T21:30:00Z', site.donnees, 'samedi 31 octobre'], ['2026-10-30T21:30:00Z', garder((m) => !leVendredi(m)), 'samedi 31 octobre'],
      ['2026-10-30T21:30:00Z', reporte, 'samedi 31 octobre'],
    ]) {
      const b = bloc(heure, donnees);
      const ligne = b.slice(b.indexOf('<div class="ligne"'), b.indexOf('</div>', b.indexOf('<div class="ligne"')));
      expect(quand(b), heure).toMatch(new RegExp(`^\\d\\d:\\d\\d, ${jour.split(' ')[0]}$`));
      expect(dit(b), heure).toContain(` : ${jour} à `);
      expect(sansBalises(ligne.replace(/<p class="soir__suite">[\s\S]*?<\/p>/, '')), heure).not.toMatch(/ce soir|demain|aujourd’hui/i);
      expect(b, 'plus de première ligne en gras').not.toMatch(/data-aucun|data-soir=|tableau__reste|class="volets"/);
      expect(controlerLaSemaine(b)).toEqual([]);
    }
  });

  test('jourDit : ce soir, aujourd’hui, demain, ou la date', () => {
    const t = site.contenu.textes.accueil;
    expect(jourDit(Date.parse('2026-10-30T19:00:00Z'), Date.parse('2026-10-30T07:00:00Z'), t)).toBe('ce soir');
    expect(jourDit(Date.parse('2026-10-30T11:00:00Z'), Date.parse('2026-10-30T07:00:00Z'), t)).toBe('aujourd’hui');
    expect(jourDit(Date.parse('2026-10-31T19:00:00Z'), Date.parse('2026-10-30T07:00:00Z'), t)).toBe('demain');
    expect(jourDit(Date.parse('2026-11-02T19:00:00Z'), Date.parse('2026-10-30T07:00:00Z'), t)).toBe('lundi 2 novembre');
  });
});

test.describe('la vérité sur les bars', () => {
  // La porte du bar (« Proposer mon bar ») est à côté de « Me prévenir », dans la page : la ligne ne la répète pas.
  test('aujourd’hui aucun bar n’est publié : la phrase le dit, et répond à « Ici. »', () => {
    const b = bloc('2026-10-31T07:00:00Z');
    expect(phrase(b)).toBe('Pas encore de bar : le premier s’affiche ici.');
    expect(b).not.toMatch(/pour-les-bars|Tu tiens un bar/);
    // Un seul match ce jour-là : au singulier.
    const premier = matchsDeLAccueil(site.donnees, Date.parse('2026-10-31T07:00:00Z'))[0];
    const seul = bloc('2026-10-31T07:00:00Z', { ...site.donnees, matchs: site.donnees.matchs.filter((m) => m === premier || new Date(m.debut).toISOString() > '2026-11-01') });
    expect(phrase(seul)).toBe('Pas encore de bar : le premier s’affiche ici.');
    // Il a un bar, deux, ou deux dans deux villes : leur nombre, et plus personne n’est « le premier ».
    const avec = (...villes) => phrase(bloc('2026-10-31T07:00:00Z', { ...site.donnees, matchs: [{ ...premier, soirees: villes.map((nom) => ({ bar: { ville: { nom } } })) }] }));
    expect(avec('Paris')).toBe('1 bar à Paris l’annonce déjà.');
    expect(avec('Paris', 'Paris')).toBe('2 bars à Paris l’annoncent déjà.');
    expect(avec('Paris', 'Lyon')).toBe('2 bars l’annoncent déjà.');
  });

  test('dès qu’un match a un bar, la phrase le dit : « Un de ces matchs a déjà son bar », puis « 2 de ces matchs ont déjà leur bar »', () => {
    const jour = matchsDeLAccueil(site.donnees, Date.parse('2026-10-31T07:00:00Z'));
    const avec = (nombre) => blocDeLaSemaine({ donnees: { ...site.donnees, matchs: site.donnees.matchs.map((m) => (jour.slice(0, nombre).includes(m) ? { ...m, soirees: [{ bar: { ville: { nom: 'Paris' } } }] } : m)) }, textes: site.contenu.textes, maintenant: Date.parse('2026-10-31T07:00:00Z') });
    expect(phrase(avec(1))).toBe('Un de ces matchs a déjà son bar.');
    expect(phrase(avec(2))).toBe('2 de ces matchs ont déjà leur bar.');
    for (const n of [1, 2]) { expect(controlerLaSemaine(avec(n))).toEqual([]); expect(avec(n)).not.toMatch(/le premier/); }
  });
});

// « Ton club » (le jury, 22 décembre 2026) : un fan cherche le sien avant tout.
test.describe('« Ton club » : les huit clubs suivis, chacun vers sa page', () => {
  const cles = Object.keys(JSON.parse(readFileSync(path.join(racine, 'generateur', 'contenu', 'suivre.json'), 'utf8')).clubs).filter((c) => !c.startsWith('_'));
  test('dans l’ordre de la liste, un jour de matchs comme un jour sans, le disque du pied et le nom écrit ; chaque page existe ; aucun identifiant en double', () => {
    expect(cles).toHaveLength(8);
    for (const quand_ of ['2026-10-31T07:00:00Z', '2026-12-30T10:00:00Z']) {
      const b = bloc(quand_);
      const liens = [...b.matchAll(/<a class="clubs__un" href="\/matchs\/club\/([a-z0-9-]+)\/"><svg class="insigne"[^>]*aria-hidden="true"[\s\S]*?<\/svg>([^<]+)<\/a>/g)];
      expect(liens.map((m) => m[1])).toEqual(cles);
      for (const [, , nom] of liens) expect(nom.trim().length).toBeGreaterThan(1);
      const ids = [...b.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      expect(ids.length).toBe(new Set(ids).size);
    }
    for (const cle of cles) expect(existsSync(path.join(racine, 'matchs', 'club', cle, 'index.html')), cle).toBe(true);
  });

  test('au téléphone, la rangée défile de côté sans la page ; 56 px chacun, le sixième coupé au bord dit la suite ; à l’ordinateur, les huit se voient', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const lire = () => page.evaluate(() => ({ defile: document.documentElement.scrollWidth > document.documentElement.clientWidth, rangee: document.querySelector('.clubs ul').scrollWidth > document.querySelector('.clubs ul').clientWidth, clubs: [...document.querySelectorAll('.clubs__un')].map((a) => { const [r, d] = [a.getBoundingClientRect(), a.querySelector('svg').getBoundingClientRect()]; return { l: r.width, h: r.height, disque: d.width, g: d.left, d: d.right }; }) }));
    const tel = await lire();
    expect([tel.defile, tel.rangee]).toEqual([false, true]);
    for (const c of tel.clubs) { expect(c.disque).toBe(56); expect(Math.min(c.l, c.h)).toBeGreaterThanOrEqual(56); }
    expect(tel.clubs[5].g).toBeLessThan(390 - 12); expect(tel.clubs[5].d).toBeGreaterThan(390 + 4);
    // Au clavier, le dernier vient à l’écran.
    await page.locator('.clubs__un').last().focus();
    await expect.poll(async () => (await lire()).clubs.at(-1).d).toBeLessThanOrEqual(390);
    await page.setViewportSize({ width: 1440, height: 900 });
    const ordi = await lire();
    expect([ordi.defile, ordi.rangee]).toEqual([false, false]);
    for (const c of ordi.clubs) { expect(c.g).toBeGreaterThanOrEqual(0); expect(c.d).toBeLessThanOrEqual(1440); }
  });
});

test.describe('la ligne du jour', () => {
  test('un match, le premier du jour, avec le lien de sa page, son heure et ses deux insignes sur la planche ; un grand soir (plus de trois matchs) a son lien vers « Ce soir », ou vers la semaine', () => {
    const b = bloc('2026-10-31T07:00:00Z');
    const jour = matchsDeLAccueil(site.donnees, Date.parse('2026-10-31T07:00:00Z'));
    expect(jour.length).toBeGreaterThan(MATCHS_DE_L_ACCUEIL);
    const lignes = [...b.matchAll(/<a class="match" href="([^"]+)">/g)].map((m) => m[1]);
    expect(lignes).toEqual([`/matchs/${jour[0].slug}/`]);
    expect(sansBalises(b.match(/<p class="ligne__match">([\s\S]*?)<\/p>/)[1])).toMatch(/^\S.* – \S.* · \d\d:\d\d, samedi$/);
    for (const id of b.match(/data-disques="([^"]+)"/)[1].split(' ')) expect(b).toContain(`<symbol id="${id}"`);
    // Ce samedi-là, le premier match est l’après-midi : « du jour », comme le titre de « Ce soir » ; le soir, « de ce soir ».
    expect(heureDeParis(jour[0].debut) < '17:00').toBe(true);
    expect(b).toContain('<p class="soir__suite"><a class="lien-trait" href="/ce-soir/">Tous les matchs du jour</a></p>');
    // Dans la ligne du jour, sous ce qu’il en est des bars : au premier écran, avant les affiches.
    expect(b.indexOf('class="soir__suite"')).toBeLessThan(b.indexOf('<ul class="affiches'));
    // Le soir d’avant, le même lien mène à la semaine : « ce soir » n’est pas ce jour-là.
    expect(bloc('2026-10-30T20:30:00Z')).toContain('<p class="soir__suite"><a class="lien-trait" href="/matchs/">Tous les matchs de la semaine</a></p>');
    // Un jour de deux matchs : pas de lien, le second a son affiche.
    const deux = bloc('2026-10-30T07:00:00Z');
    expect(deux).not.toContain('soir__suite');
    const second = matchsDeLAccueil(site.donnees, Date.parse('2026-10-30T07:00:00Z'))[1];
    expect(deux).toContain(`<a class="affiche" href="/matchs/${second.slug}/">`);
  });

  test('un match commencé ou fini n’y est plus ; un match reporté ou à l’heure non confirmée non plus', () => {
    const m0 = site.donnees.matchs.find((m) => new Date(m.debut).toISOString().startsWith('2026-10-30'));
    const donnees = { ...site.donnees, matchs: site.donnees.matchs.map((m) => (m === m0 ? { ...m, statut: 'POSTPONED' } : m)) };
    expect(matchsDeLAccueil(donnees, Date.parse('2026-10-30T07:00:00Z')).includes(m0)).toBe(false);
    const sansHeure = { ...site.donnees, matchs: site.donnees.matchs.map((m) => (m === m0 ? { ...m, heureConfirmee: false } : m)) };
    expect(matchsDeLAccueil(sansHeure, Date.parse('2026-10-30T07:00:00Z')).includes(m0)).toBe(false);
    // Un match en cours reste dans la liste du jour ; fini, il en sort.
    expect(matchsDeLAccueil(site.donnees, m0.debut + 1000).includes(m0)).toBe(true);
    expect(matchsDeLAccueil(site.donnees, m0.debut + DUREE_MATCH_MS + 1000).includes(m0)).toBe(false);
  });
});

// La semaine en affiches (22 décembre 2026) : de vrais matchs, ceux que le tableau ne montre pas déjà.
test.describe('les affiches de la semaine', () => {
  const lire = (b) => [...b.matchAll(/<li(?: class="plus")?><a class="affiche" href="(\/matchs\/[a-z0-9-]+-(\d{4}-\d\d-\d\d)\/)">([\s\S]*?)<\/a><\/li>/g)].map(([, lien, jour, dedans]) => ({ lien, jour, dedans, dit: normaliser(dedans.replace(/<span class="tirage" aria-hidden="true">[\s\S]*?<\/span><span class="belle__noms">/, '').replace(/<span class="affiche__jour" aria-hidden="true">[^<]*<\/span>/, '').replace(/<[^>]+>/g, '')), vu: normaliser(/<span class="affiche__jour" aria-hidden="true">([^<]*)</.exec(dedans)?.[1] ?? '') }));
  // Les étagères (la troisième relecture du 22 décembre 2026) : deux au plus, chacune son titre puis ses affiches, dans l’ordre des jours :
  // les deux clubs suivis, puis les autres. « plus » : à l’ordinateur seulement ; au téléphone, quatre affiches en tout.
  const etageres = (b) => [...b.matchAll(/<div class="etagere etagere--(\w+)">\n<p id="([^"]+)">([^<]*)<\/p>\n<ul class="affiches" aria-labelledby="([^"]+)">([\s\S]*?)<\/ul>/g)]
    .map(([, nom, id, titre, par, dedans]) => { expect(par).toBe(id); return { nom, titre: normaliser(titre), affiches: lire(dedans), auTelephone: (dedans.match(/<li>/g) ?? []).length, plus: (dedans.match(/<li class="plus">/g) ?? []).length }; });
  const enDate = (jour, options) => { const dit = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', ...options }).format(new Date(`${jour}T12:00:00Z`)); return dit[0].toUpperCase() + dit.slice(1); };
  const jourEntier = (jour) => enDate(jour, { weekday: 'long', month: 'long' }).replace(/ 1 /, ' 1er ');
  const jourCourt = (jour) => enDate(jour, { weekday: 'short', month: 'short' });
  // Le jour de chaque affiche est dit une fois, et une seule : sous elle, ou par le titre de son étagère quand toutes sont de ce jour.
  const verifierLesEtageres = (b) => {
    const liste = etageres(b);
    expect(liste.map((x) => x.nom)).toEqual(['clubs', 'semaine'].filter((nom) => liste.some((x) => x.nom === nom)));
    expect(liste.flatMap((x) => x.affiches)).toHaveLength(lire(b).length);
    for (const x of liste) {
      const jours = x.affiches.map((a) => a.jour);
      expect(jours, `${x.titre} : dans l’ordre des jours`).toEqual(jours.toSorted());
      const memeJour = x.nom === 'semaine' && new Set(jours).size === 1;
      if (x.nom === 'semaine') {
        // Les affiches des clubs suivis viennent avant : si elles sont d’un jour plus tardif, le titre le dit (« D’ici là, … »).
        const quand = memeJour ? jourEntier(jours[0]) : 'Cette semaine';
        const plusTot = memeJour && liste[0].nom === 'clubs' && jours[0] < liste[0].affiches[0].jour;
        expect(x.titre).toBe(plusTot ? `D’ici là, ${quand[0].toLowerCase()}${quand.slice(1)}` : quand);
      }
      expect(x.affiches.map((a) => a.vu), x.titre).toEqual(jours.map((j) => (memeJour ? '' : jourCourt(j))));
      expect(x.auTelephone + x.plus).toBe(x.affiches.length);
    }
    const [clubs] = liste.filter((x) => x.nom === 'clubs');
    if (clubs) expect(clubs.plus, 'les clubs suivis, toujours au téléphone').toBe(0);
    expect(liste.reduce((n, x) => n + x.auTelephone, 0), 'au téléphone').toBe(Math.min(4, lire(b).length));
    return liste;
  };

  // Relevé par un fan de Paris du jury (22 décembre 2026) : « aucun club français sur l’accueil ». Un fan cherche le sien avant tout.
  const PAGES_SUIVIES = JSON.parse(readFileSync(path.join(racine, 'generateur', 'contenu', 'suivre.json'), 'utf8')).clubs;
  const SUIVIS = Object.keys(PAGES_SUIVIES).filter((c) => !c.startsWith('_'));
  const joue = (m, cle) => m.domicile.cle === cle || m.exterieur.cle === cle;
  const leurs = (matchs) => [...new Set(SUIVIS.map((cle) => matchs.find((m) => joue(m, cle))).filter(Boolean))].slice(0, 2).toSorted((x, y) => x.debut - y.debut);
  test('aucun des huit clubs suivis ne joue de la semaine : les affiches s’ouvrent sur le prochain match du PSG et de l’OM, quelle que soit leur date, sous « La Ligue 1 revient les 2 et 3 janvier », puis la semaine, sous son jour', async () => {
    const reel = await construireEnMemoire({ source: `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`, maintenant: Date.parse('2026-12-21T23:45:00Z'), racine });
    const leBloc = (matchs, quand_ = '2026-12-21T23:45:00Z') => blocDeLaSemaine({ donnees: { ...reel.donnees, matchs }, textes: reel.contenu.textes, maintenant: Date.parse(quand_) });
    const titres = (b) => verifierLesEtageres(b).map((x) => x.titre);
    const b = leBloc(reel.donnees.matchs);
    expect(lire(b).slice(0, 2).map((a) => a.lien)).toEqual(['/matchs/brest-om-2027-01-02/', '/matchs/lens-psg-2027-01-03/']);
    expect(lire(b)).toHaveLength(AFFICHES_DE_L_ACCUEIL);
    for (const a of lire(b).slice(2)) expect(a.jour <= '2026-12-28', a.lien).toBe(true);
    expect(titres(b)).toEqual(['La Ligue 1 revient les 2 et 3 janvier', 'D’ici là, samedi 26 décembre']);
    // Les deux matchs le même jour : ce jour, avec son nom ; à cheval sur deux mois : les deux.
    const auJour = (debut) => titres(leBloc(reel.donnees.matchs.filter((m) => m.competition !== 'Ligue 1' || SUIVIS.some((cle) => joue(m, cle))).map((m) => (m.slug === 'lens-psg-2027-01-03' ? { ...m, slug: `lens-psg-${debut.slice(0, 10)}`, debut: Date.parse(debut) } : m))))[0];
    expect(auJour('2027-01-02T20:05:00Z')).toBe('La Ligue 1 revient samedi 2 janvier');
    // Un autre match de Ligue 1 la veille (vendredi) : « revient » dirait un jour qu’aucune affiche ne montre ; les deux clubs, alors.
    const leVendredi = { ...reel.donnees.matchs.find((m) => m.slug === 'brest-om-2027-01-02'), slug: 'nantes-metz-2027-01-01', debut: Date.parse('2027-01-01T19:45:00Z'), domicile: { cle: 'nantes', nom: 'FC Nantes', court: 'Nantes' }, exterieur: { cle: 'metz', nom: 'FC Metz', court: 'Metz' } };
    expect(titres(leBloc([...reel.donnees.matchs, leVendredi]))[0]).toBe('Les matchs de l’OM et du PSG');
    expect(etageres(b)[0].affiches.map((a) => a.vu), 'chacune garde son jour').toEqual(['Sam. 2 janv.', 'Dim. 3 janv.']);
    expect(b.match(/La Ligue 1 revient/g), 'dit une seule fois').toHaveLength(1);
    // Le titre ne s’écrit que si les données le prouvent : un match de Ligue 1 dans les sept jours, il se tait ; les affiches, elles, restent.
    const modele = reel.donnees.matchs.find((m) => m.competition === 'Ligue 1' && m.slug === 'brest-om-2027-01-02');
    const plusTot = { ...modele, slug: 'auxerre-lorient-2026-12-27', debut: Date.parse('2026-12-27T14:00:00Z'), domicile: { ...modele.domicile, cle: 'auxerre' }, exterieur: { ...modele.exterieur, cle: 'lorient' } };
    const avec = leBloc([...reel.donnees.matchs, plusTot]);
    expect(titres(avec)[0]).toBe('Les matchs de l’OM et du PSG');
    expect(avec).not.toContain('revient');
    expect(lire(avec).slice(0, 2).map((a) => a.lien)).toEqual(['/matchs/brest-om-2027-01-02/', '/matchs/lens-psg-2027-01-03/']);
    // Un club suivi joue dans la semaine : son match vient le premier, celui du PSG le suit, et la Ligue 1 ne « revient » pas.
    const lille = { ...modele, slug: 'nancy-lorraine-lille-2026-12-27', competition: 'Coupe de France', debut: Date.parse('2026-12-27T17:00:00Z'), domicile: { ...modele.domicile, cle: 'nancy-lorraine' }, exterieur: { ...modele.exterieur, cle: 'lille' } };
    const enSemaine = leBloc([...reel.donnees.matchs, lille]);
    expect(lire(enSemaine).slice(0, 2).map((a) => a.lien)).toEqual(['/matchs/nancy-lorraine-lille-2026-12-27/', '/matchs/lens-psg-2027-01-03/']);
    expect(lire(enSemaine).slice(2).every((a) => a.jour <= '2026-12-28')).toBe(true);
    expect(enSemaine).not.toContain('revient');
    expect(titres(enSemaine)).toEqual(['Les matchs de Lille et du PSG', 'D’ici là, samedi 26 décembre']);
    // Sept jours avant la reprise, elle n’est plus à plus d’une semaine : rien.
    expect(leBloc(reel.donnees.matchs, '2026-12-26T09:00:00Z')).not.toContain('revient');
    // Deux clubs suivis, mais pas en Ligue 1 (une coupe, en janvier) : elle ne s’annonce pas sur leurs matchs.
    const enCoupe = leBloc(reel.donnees.matchs.map((m) => (m.slug === 'brest-om-2027-01-02' ? { ...m, competition: 'Coupe de France' } : m)));
    expect(enCoupe).not.toContain('revient');
    expect(titres(enCoupe)[0]).toBe('Les matchs de l’OM et du PSG');
    // Un seul match d’un club suivi dans les données : au singulier ; aucun : pas d’étagère pour eux, six affiches de la semaine.
    const sansEux = reel.donnees.matchs.filter((m) => !SUIVIS.some((cle) => joue(m, cle)));
    const unSeul = leBloc([...sansEux, lille]);
    expect(titres(unSeul)[0]).toBe('Le match de Lille');
    const aucun = leBloc(sansEux);
    expect(verifierLesEtageres(aucun).map((x) => [x.nom, x.affiches.length])).toEqual([['semaine', AFFICHES_DE_L_ACCUEIL]]);
    for (const x of [b, avec, enSemaine, enCoupe, unSeul, aucun]) expect(controlerLaSemaine(x)).toEqual([]);
  });

  test('six au plus, sans celui que la ligne montre : le match de deux clubs suivis, puis ceux du même jour, le premier match de chaque coup d’envoi avant le second ; chacune dit son match, son jour et son heure', () => {
    const maintenant = Date.parse('2026-10-31T07:00:00Z');
    const b = bloc('2026-10-31T07:00:00Z');
    const affiches = lire(b);
    expect(affiches).toHaveLength(AFFICHES_DE_L_ACCUEIL);
    expect(b.match(/class="affiche"/g)).toHaveLength(AFFICHES_DE_L_ACCUEIL);
    const duTableau = [...b.matchAll(/<a class="match" href="([^"]+)"/g)].map((m) => m[1]);
    for (const a of affiches) expect(duTableau).not.toContain(a.lien);
    const matchs = affiches.map((a) => site.donnees.matchs.find((m) => a.lien === `/matchs/${m.slug}/`));
    expect(matchs.every((m) => m && m.debut > maintenant && m.heureConfirmee && !m.statut)).toBe(true);
    // Devant, le prochain match des deux premiers clubs suivis qui jouent de la semaine (la ligne en montre peut-être déjà un) : leur étagère
    // porte leurs deux noms, dans l’ordre des affiches.
    const dansLaSemaine = site.donnees.matchs.filter((m) => m.debut > maintenant && m.debut < maintenant + 6.7 * 86_400_000 && m.heureConfirmee && !m.statut && !duTableau.includes(`/matchs/${m.slug}/`)).toSorted((x, y) => x.debut - y.debut);
    const devant = leurs(dansLaSemaine);
    expect(devant.length).toBe(2);
    expect(matchs.slice(0, 2)).toEqual(devant);
    const [siennes, autres] = verifierLesEtageres(b);
    expect(siennes.titre).toBe(`Les matchs ${devant.map((m) => PAGES_SUIVIES[SUIVIS.find((cle) => joue(m, cle))].de).join(' et ')}`);
    const reste = matchs.slice(2);
    expect(autres.affiches.map((a) => a.lien)).toEqual(reste.map((m) => `/matchs/${m.slug}/`));
    expect(reste.map((m) => m.debut)).toEqual(reste.map((m) => m.debut).toSorted((x, y) => x - y));
    // Le samedi 31 octobre a dix matchs : les quatre autres affiches sont à lui, à autant de coups d’envoi différents que ce jour en offre.
    const libres = matchsDeLAccueil(site.donnees, maintenant).slice(1).filter((m) => !devant.includes(m));
    expect(libres.length).toBeGreaterThan(reste.length);
    for (const m of reste) expect(libres).toContain(m);
    expect(new Set(reste.map((m) => m.debut)).size).toBe(Math.min(reste.length, new Set(libres.map((m) => m.debut)).size));
    // Le premier match des clubs suivis est du lendemain : leur étagère passe devant, la seconde le dit.
    expect(siennes.affiches[0].jour).toBe('2026-11-01');
    expect(autres.titre).toBe('D’ici là, samedi 31 octobre');
    // Un jour de deux matchs, la veille : le second, puis la semaine, à autant de coups d’envoi différents.
    const laVeille = bloc('2026-10-30T07:00:00Z');
    const veille = lire(laVeille).map((a) => site.donnees.matchs.find((m) => a.lien === `/matchs/${m.slug}/`));
    expect(veille).toContain(matchsDeLAccueil(site.donnees, Date.parse('2026-10-30T07:00:00Z'))[1]);
    expect(new Set(veille.slice(2).map((m) => m.debut)).size).toBe(AFFICHES_DE_L_ACCUEIL - 2);
    expect(verifierLesEtageres(laVeille)[1].titre).toBe('Cette semaine');
    for (const [i, a] of affiches.entries()) {
      const m = matchs[i];
      const quand = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' }).format(m.debut).replace(/ 1 /, ' 1er ');
      const heure = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(m.debut);
      expect(a.dit).toBe(`${m.domicile.court} – ${m.exterieur.court}, ${quand} à ${heure}`.replace(/&/g, '&amp;'));
    }
  });

  test('la page ne change pas chaque jour pour elles (j7, sur la liste) ; leurs trames sont dessinées une fois ; le bloc passe son contrôle', () => {
    const b = bloc('2026-10-30T07:00:00Z');
    expect(b.match(/<div class="etageres j7">/g)).toHaveLength(1);
    expect(b.match(/<ul class="affiches"/g).length).toBe(etageres(b).length);
    expect(b.match(/class="belle[^"]*"/g).every((c) => !/\bj\d/.test(c))).toBe(true);
    const ids = [...b.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBe(new Set(ids).size);
    for (const [, trame] of b.matchAll(/url\(#(trame-[ab][012])\)/g)) expect(ids).toContain(trame);
    // Après le tableau du soir, avant la ligne vers tous les matchs.
    expect(b.indexOf('class="affiches')).toBeGreaterThan(b.indexOf('data-soir-phrase'));
    expect(b.indexOf('class="affiches')).toBeLessThan(b.indexOf('<a class="sept"'));
    expect(controlerLaSemaine(b)).toEqual([]);
  });

  test('une semaine d’un seul match, ou sans match : aucune affiche, la ligne de la semaine seule', () => {
    const vendredi = { ...site.donnees, matchs: site.donnees.matchs.filter((m) => new Date(m.debut).toISOString().startsWith('2026-10-30')).slice(0, 1) };
    const seul = bloc('2026-10-30T07:00:00Z', vendredi);
    expect(lire(seul)).toHaveLength(0);
    expect(seul).not.toMatch(/class="affiche|trame-/);
    expect(seul).toContain('<a class="sept" href="/matchs/">');
    expect(bloc('2026-12-30T10:00:00Z')).not.toMatch(/class="affiche|trame-/);
  });
});

test.describe('la ligne de la semaine', () => {
  // (22 décembre 2026 : ses sept piles d’insignes, que l’accueil cachait depuis la nuit, sont parties, avec leurs dessins ; les affiches
  // montrent la semaine, et cette ligne garde le compte, à l’œil et à l’oreille.)
  test('le nombre de matchs des sept jours, un seul lien, vers tous les matchs ; pour un lecteur d’écran, chaque jour qui en a et son compte', () => {
    const b = bloc('2026-10-30T07:00:00Z');
    expect(b.match(/<a class="sept"/g)).toHaveLength(1);
    const semaine = b.match(/<a class="sept" href="\/matchs\/">[\s\S]*?<\/a>/)[0].replace(/\u00A0/g, ' ');
    expect(semaine).toContain('<b>La semaine : 25 matchs</b>');
    expect(semaine).toContain('Tous les matchs, clubs et villes');
    const jours = semaine.match(/<span class="visuellement-cache">([^<]*)<\/span>/)[1];
    expect(jours).toBe('Vendredi 30 octobre : 2 matchs ; Samedi 31 octobre : 10 matchs ; Dimanche 1 novembre : 5 matchs ; Lundi 2 novembre : 1 match ; Mardi 3 novembre : 2 matchs ; Mercredi 4 novembre : 1 match ; Jeudi 5 novembre : 4 matchs.');
    // Un jour sans match, ou que les données ne connaissent pas encore, ne se dit pas : jamais « 0 match » pour « on ne sait pas ».
    const jusquAuLundi = { ...site.donnees, matchs: site.donnees.matchs.filter((m) => new Date(m.debut).toISOString() < '2026-11-02T23:00:00Z') };
    expect(bloc('2026-10-30T07:00:00Z', jusquAuLundi).replace(/\u00A0/g, ' ')).toMatch(/Lundi 2 novembre : 1 match\.<\/span>/);
    expect(bloc('2026-10-30T07:00:00Z', jusquAuLundi)).not.toMatch(/ 0\u00A0?match|: 0 /);
  });

  test('la page ne porte que les deux disques du sous-bock, dessinés une fois : jamais un insigne caché', () => {
    const b = bloc('2026-10-30T07:00:00Z');
    expect(b.match(/<symbol id="p-/g)).toHaveLength(2);
    expect(b).not.toMatch(/sept__jour|sept__pile/);
  });

  test('le bloc passe son contrôle, n’écrit aucun titre et aucun mot qui pousse à boire, et son texte est celui des données', () => {
    for (const maintenant of ['2026-10-30T07:00:00Z', '2026-10-31T07:00:00Z', '2026-11-02T10:00:00Z', '2026-12-30T10:00:00Z']) {
      const b = bloc(maintenant);
      expect(controlerLaSemaine(b), maintenant).toEqual([]);
      expect(texteVisible(`<body>${b}`)).not.toMatch(/happy hour|tournée|verre offert|!/i);
    }
  });
});

test.describe('dans une semaine chargée (25 matchs, un samedi de 10)', () => {
  let page_;
  test.beforeAll(async () => {
    const dossier = mkdtempSync(path.join(tmpdir(), 'accueil-semaine-'));
    try {
      await construireLeSiteDExemple(dossier, { source: `scenario:${SEMAINE_PLEINE}`, maintenant: Date.parse('2026-10-31T07:00:00Z'), rendu: null });
      page_ = readFileSync(path.join(dossier, 'index.html'), 'utf8');
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });
  const ouvrir = async (page, largeur, hauteur = 844) => {
    await page.route((adresse) => adresse.pathname === '/', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: page_ }));
    await page.setViewportSize({ width: largeur, height: hauteur });
    // L’heure du visiteur : celle du site d’exemple (sinon le soir serait passé, et le tableau dirait « Choisis ton match »).
    await page.clock.setFixedTime(new Date('2026-10-31T07:00:00Z'));
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
  };

  for (const largeur of [320, 360, 390]) {
    test(`à ${largeur} px, texte à 200 % : rien ne sort de l’écran, la page ne défile pas de côté`, async ({ page }) => {
      await ouvrir(page, largeur);
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      // Pendant la chute du sous-bock du soir (0,8 s), la page ne défile déjà pas de côté ; au repos, rien ne sort de l’écran.
      expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), 'pendant la chute').toBe(false);
      await page.waitForFunction(leSousBockEstPose);
      const lu = await lireLesDebordements(page);
      expect(lu.dehors).toEqual([]);
      expect(lu.defile, 'la page défile de côté').toBe(false);
    });
  }

  test('à 390 px : la ligne, les affiches et la semaine tiennent en un écran et demi au plus ; chaque lien se touche du doigt (44 px), aucun ne marche sur un autre', async ({ page }) => {
    await ouvrir(page, 390);
    const mesure = await page.evaluate(() => {
      const bloc = document.querySelector('[data-tableau]').getBoundingClientRect();
      const fin = document.querySelector('.sept').getBoundingClientRect();
      const liens = [...document.querySelectorAll('.ligne a, .affiche, .soir__suite a, .sept')].filter((a) => a.checkVisibility()).map((a) => { const r = a.getBoundingClientRect(); return { mot: a.textContent.trim().slice(0, 24), h: r.top, b: r.bottom, g: r.left, d: r.right }; });
      return { bloc: fin.bottom - bloc.top, liens };
    });
    expect(mesure.bloc).toBeLessThanOrEqual(1.5 * 844);
    expect(mesure.liens.length).toBe(7);
    for (const l of mesure.liens) expect(l.b - l.h, l.mot).toBeGreaterThanOrEqual(44);
    for (const [i, a] of mesure.liens.entries()) for (const b of mesure.liens.slice(i + 1)) expect(a.g < b.d - 1 && b.g < a.d - 1 && a.h < b.b - 1 && b.h < a.b - 1, `${a.mot} / ${b.mot}`).toBe(false);
  });

  test('les liens de la ligne, des affiches et de la semaine mènent aux pages que le générateur écrit', async ({ page }) => {
    await ouvrir(page, 390);
    const liens = await page.$$eval('.ligne a, .affiche, .soir__suite a, .sept', (a) => a.map((l) => l.getAttribute('href')));
    expect(liens.filter((l) => /^\/matchs\/[a-z0-9-]+-\d{4}-\d\d-\d\d\/$/.test(l))).toHaveLength(1 + AFFICHES_DE_L_ACCUEIL);
    expect(liens.filter((l) => !l.startsWith('/matchs/'))).toEqual(['/ce-soir/']);
    expect(liens.at(-1)).toBe('/matchs/');
  });
});

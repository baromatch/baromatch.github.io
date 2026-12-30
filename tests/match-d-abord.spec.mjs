// La page d’un match, le match d’abord. Mise en scène le 22 décembre 2026 (generateur/match.mjs, match.css) : son affiche à deux encres
// sur la table, le sous-bock du temps qui reste sur son coin, et la vérité dessous. Ce qu’on tient ici :
// - au premier écran d’un téléphone (390 × 664, Safari avec ses barres) comme d’un petit ordinateur (1366 × 768) : les deux noms,
//   l’heure, le jour, ce qu’est Baromatch, ce qu’il en est des bars, et le bouton entier ; dans chaque état du match ;
// - le sous-bock n’est jamais sur un nom ni sur l’heure ; aucun mot n’est sous une ombre, aucun ne sort de l’écran ;
// - sans script, la page est entière (le sous-bock dit le jour) ; « Réduire les animations » : rien ne bouge ; sinon, tout est posé
//   en moins de cinq secondes ;
// - le fil « Matchs / Ligue 1 / Lens – PSG » et « English » tiennent sur la bande en tête de la feuille, sans se toucher ; les données
//   structurées du fil partent de l’accueil ;
// - avec le texte à 200 %, rien ne sort de l’écran.
// Sans bar publié (aujourd’hui), « Pas encore de bar pour ce match » mène au guide « Comment trouver un bar qui diffuse le match » ;
// « Ce soir » et la semaine aussi, dans leur phrase (le point qui suit le lien reste sur sa ligne). Les pages des clubs et des
// compétitions, indexables, n’ont pas cette ligne (le test des 60 % garde leurs textes distincts), ni un match reporté ou annulé,
// qu’aucun bar n’annoncera, ni les pages en anglais (le guide n’existe qu’en français).
// Mesuré sur la copie enregistrée des listes publiques (aucun bar publié), comme les pages en ligne aujourd’hui ; les autres états, sur
// des matchs choisis pour ces cas.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, construireLeSiteDExemple } from './outils/site-genere.mjs';

const GUIDE = '/trouver-un-bar-qui-diffuse-le-match.html';
// Des pages de match de la copie : avec leur jumelle anglaise (la Ligue des champions, la Premier League au nom long),
// et sans (la Ligue 1).
const MATCHS = [
  { chemin: '/matchs/psg-barca-2026-10-20/', nom: 'PSG – Barça', competition: 'Ligue des champions', jumelle: true },
  { chemin: '/matchs/newcastle-aston-villa-2026-10-17/', nom: 'Newcastle – Aston Villa', competition: 'Premier League', jumelle: true },
  { chemin: '/matchs/lille-brest-2026-10-17/', nom: 'Lille – Brest', competition: 'Ligue 1', jumelle: false },
];
const TELEPHONES = [{ width: 390, height: 844 }, { width: 320, height: 568 }];
const ORDINATEUR = { width: 1440, height: 900 };
// La bande en tête de la feuille : une ligne, dont les liens ont 44 px de haut.
const UNE_LIGNE = 48;

// Les autres états : des matchs choisis pour leurs noms (longs, sur deux lignes), leurs couleurs (deux rouges, deux blancs), leur heure
// (l’après-midi, pas encore fixée), leur sort (reporté, annulé, en train de se jouer), et un que deux bars annoncent.
const LUNDI = Date.parse('2026-12-21T15:30:00Z');
const equipe = (nom, slug) => ({ nom, slug });
const unMatch = (id, startAt, a, b, league = 'Ligue 1', plus = {}) => ({ id, startAt, league, homeTeam: a.nom, awayTeam: b.nom, homeClub: { slug: a.slug, canonicalName: a.nom }, awayClub: { slug: b.slug, canonicalName: b.nom }, ...plus });
const [PSG, OM, LENS, NICE, LEEDS, REAL, JUVE] = [['Paris Saint-Germain', 'paris-saint-germain'], ['Olympique de Marseille', 'olympique-de-marseille'], ['RC Lens', 'rc-lens'], ['OGC Nice', 'ogc-nice'], ['Leeds United FC', 'leeds-united-fc'], ['Real Madrid C.F.', 'real-madrid-c-f'], ['Juventus FC', 'juventus-fc']].map((x) => equipe(...x));
const [BRIGHTON, FOREST, SANTANDER, GLADBACH, MONACO, FRANCE, MAROC] = [['Brighton & Hove Albion', 'brighton-hove-albion'], ['Nottingham Forest FC', 'nottingham-forest-fc'], ['Real Racing Club de Santander', 'real-racing-club-de-santander'], ['Borussia Mönchengladbach', 'borussia-monchengladbach'], ['AS Monaco', 'as-monaco'], ['France', 'nt-fr'], ['Maroc', 'nt-ma']].map((x) => equipe(...x));
const CAS = {
  matches: [
    unMatch('c-bars', '2026-12-27T19:45:00.000Z', PSG, OM), unMatch('c-longs', '2026-12-26T12:30:00.000Z', BRIGHTON, FOREST, 'Premier League'), unMatch('c-tres-longs', '2026-12-30T19:00:00.000Z', GLADBACH, SANTANDER, 'Ligue des champions'),
    unMatch('c-leeds', '2026-12-26T20:00:00.000Z', LEEDS, NICE, 'Premier League'), unMatch('c-blancs', '2027-01-02T20:00:00.000Z', REAL, JUVE, 'Ligue des champions'), unMatch('c-nations', '2027-01-01T20:00:00.000Z', FRANCE, MAROC, 'Équipes de France'),
    unMatch('c-sans-heure', '2027-01-03T14:00:00.000Z', LENS, MONACO, 'Ligue 1', { heureProvisoire: true }), unMatch('c-reporte', '2026-12-23T19:00:00.000Z', NICE, LENS, 'Ligue 1', { status: 'POSTPONED' }), unMatch('c-annule', '2026-12-24T19:00:00.000Z', MONACO, PSG, 'Ligue 1', { status: 'CANCELLED' }),
    unMatch('c-commence', '2026-12-21T14:45:00.000Z', MONACO, LENS),
  ],
  bars: [['un', 'Le Vestiaire', '4 Rue des Halles, 75001 Paris'], ['deux', 'La Lucarne', '31 Rue Monge, 75005 Paris']].map(([id, name, address]) => ({ id: `c-bar-${id}`, name, address, isActive: true })),
  matchNights: ['un', 'deux'].map((id) => ({ id: `c-nuit-${id}`, status: 'OPEN', bar: { id: `c-bar-${id}` }, match: { id: 'c-bars' }, offer: null })),
};
const ETATS = [
  { nom: 'des bars l’annoncent', chemin: '/matchs/psg-om-2026-12-27/', quand: 'Coup d’envoi dimanche 27 décembre à 20:45', phrase: null, verite: null, etat: 'Bientôt, tu garderas ta place dans l’appli. On t’écrit quand l’appli ouvre. C’est gratuit.', bars: ['Le Vestiaire', 'La Lucarne'] },
  { nom: 'deux noms sur deux lignes, l’après-midi', chemin: '/matchs/brighton-hove-albion-nottingham-forest-2026-12-26/', quand: 'Coup d’envoi samedi 26 décembre à 13:30' },
  { nom: 'deux noms très longs', chemin: '/matchs/borussia-monchengladbach-real-racing-club-de-santander-2026-12-30/', quand: 'Coup d’envoi mercredi 30 décembre à 20:00' },
  { nom: 'deux clubs en blanc', chemin: '/matchs/real-madrid-juventus-2027-01-02/', quand: 'Coup d’envoi samedi 2 janvier à 21:00' },
  { nom: 'deux sélections', chemin: '/matchs/france-maroc-2027-01-01/', quand: 'Coup d’envoi vendredi 1er janvier à 21:00' },
  { nom: 'l’heure pas encore fixée', chemin: '/matchs/lens-monaco-2027-01-03/', quand: 'Dimanche 3 janvier, heure à confirmer' },
  { nom: 'le match se joue', chemin: '/matchs/monaco-lens-2026-12-21/', quand: 'Commencé à 15:45' },
  { nom: 'reporté', chemin: '/matchs/nice-lens-2026-12-23/', quand: 'Match reporté', statut: 'Reporté', verite: null },
  { nom: 'annulé', chemin: '/matchs/monaco-psg-2026-12-24/', quand: 'Match annulé', statut: 'Annulé', verite: null },
];

const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => {
    const { port } = sonde.address();
    sonde.close(() => resoudre(port));
  });
});

let site;
let cas;
test.beforeAll(async () => {
  test.setTimeout(180_000);
  const dossier = mkdtempSync(path.join(tmpdir(), 'site-match-d-abord-'));
  await construireLeSiteDExemple(dossier, { source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, contenu: chargerLeContenu(racine), rendu: null });
  site = { dossier, serveur: await demarrerServeur(await portLibre(), -1, { dossier }) };
  const autre = mkdtempSync(path.join(tmpdir(), 'cas-match-d-abord-'));
  const listes = `${autre}.json`; // à côté : le dossier d’un site d’exemple est vidé avant d’être écrit
  writeFileSync(listes, JSON.stringify(CAS));
  await construireLeSiteDExemple(autre, { source: `scenario:${listes}`, maintenant: LUNDI, contenu: { ...chargerLeContenu(racine), publies: CAS.bars.map((b) => b.id) }, rendu: null });
  rmSync(listes);
  cas = { dossier: autre, serveur: await demarrerServeur(await portLibre(), -1, { dossier: autre }) };
});
test.afterAll(async () => {
  for (const s of [site, cas]) {
    await s?.serveur?.arreter();
    if (s) rmSync(s.dossier, { recursive: true, force: true });
  }
});

const agrandir = (onglet, pourcent) => onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);

// Le haut de la page, tel qu’il est peint : le lien de langue, la liste du fil, son dernier pas, le titre.
const lireLeHaut = (onglet) => onglet.evaluate(() => {
  const boite = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right, largeur: r.width, hauteur: r.height };
  };
  const liste = document.querySelector('.regarder-fil ol');
  return {
    langue: boite(document.querySelector('.regarder-langue a')),
    liste: boite(liste),
    // Les pas du fil qui se voient : ceux dont le rang est dans la bande (un pas qui n’a plus sa place passe dessous, où rien ne se voit).
    pas: [...liste.querySelectorAll('li')].map((li) => ({ texte: li.textContent.trim(), ...boite(li) })).filter((p) => p.largeur > 1 && p.haut < boite(liste).bas - 1),
    titre: boite(document.querySelector('h1')),
    largeurDuDocument: document.documentElement.scrollWidth,
  };
});

// ---------- La scène ----------

// Ce que montre le premier écran : chaque mot de l’affiche, l’heure, le sous-bock (un rond), les mots dessous, le bouton.
const lireLaScene = (onglet) => onglet.evaluate(() => {
  const boite = (el) => { const r = el.getBoundingClientRect(); return { haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right }; };
  const encre = (el) => { const plage = document.createRange(); plage.selectNodeContents(el); return boite(plage); };
  const scene = document.querySelector('.scene--match');
  const rond = scene.querySelector('.plateau__sb .galet');
  // Ce qui est peint au milieu d’un élément : lui (ou ce qu’il contient), jamais l’ombre ou la photo d’un autre.
  const dessus = (el) => { const r = el.getBoundingClientRect(); const touche = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(touche && (el.contains(touche) || touche.contains(el))); };
  return {
    ecran: { largeur: innerWidth, hauteur: innerHeight, document: document.documentElement.scrollWidth },
    noms: [...scene.querySelectorAll('.nom > span')].map((l) => ({ texte: l.textContent, ...encre(l) })),
    heure: [...scene.querySelectorAll('.heure g:last-child text')].map((t) => ({ texte: t.textContent, ...boite(t) })),
    sousBock: rond && { dit: [...rond.querySelectorAll('b, i')].map((x) => x.textContent).filter(Boolean).join(' '), ...boite(rond) },
    quand: scene.querySelector('.scene__quand').textContent.trim(),
    phrase: scene.querySelector('.scene__phrase')?.textContent ?? null,
    bars: [...scene.querySelectorAll('.chez__nom')].map((b) => b.textContent),
    verite: scene.querySelector('.scene__verite')?.textContent.replace(/\u00A0/g, ' ') ?? null,
    etat: scene.querySelector('.scene__etat').textContent.trim(),
    mots: [...scene.querySelectorAll('.scene__mots > *')].map((el) => ({ classe: el.className, dessus: dessus(el), ...boite(el) })),
    bouton: { texte: scene.querySelector('.scene__bouton').textContent.trim(), ambres: scene.querySelectorAll('.scene__bouton').length, ...boite(scene.querySelector('.scene__bouton')) },
    // Reporté ou annulé : la bande de papier, son mot sur une ligne, et les noms qu’elle cache (aucun).
    bande: (() => {
      const bande = scene.querySelector('.barre');
      if (!bande) return null;
      const plage = document.createRange();
      plage.selectNodeContents(bande);
      const sous = (x, y) => document.elementsFromPoint(x, y).includes(bande);
      const caches = [...scene.querySelectorAll('.nom > span')].filter((l) => { const e = encre(l); return [0.03, 0.25, 0.5, 0.75, 0.97].some((k) => [0.35, 0.6].some((j) => sous(e.gauche + (e.droite - e.gauche) * k, e.haut + (e.bas - e.haut) * j))); });
      return { mot: bande.textContent, lignes: plage.getClientRects().length, caches: caches.map((l) => l.textContent) };
    })(),
    envoyer: (() => { const a = scene.querySelector('.scene__envoyer'); return a && { texte: a.textContent, href: a.href, ...boite(a) }; })(),
    affiche: boite(scene.querySelector('.belle')),
  };
});
// Ce que le rond du sous-bock couvre d’un mot, en pixels (0 : il ne le touche pas).
const couvre = (rond, mot) => {
  const [cx, cy, r] = [(rond.gauche + rond.droite) / 2, (rond.haut + rond.bas) / 2, (rond.droite - rond.gauche) / 2];
  const [x, y] = [Math.max(mot.gauche, Math.min(cx, mot.droite)), Math.max(mot.haut, Math.min(cy, mot.bas))];
  return Math.max(0, r - Math.hypot(cx - x, cy - y));
};
const ACCUEIL = readFileSync(path.join(racine, 'index.html'), 'utf8');

const PHRASE = 'À Paris, l’appli Baromatch te trouve un bar qui passe ton match et t’y garde une place.';
const ETAT = 'On t’écrit quand l’appli ouvre dans ta ville. Gratuite, en test sur iPhone et Android.';
for (const { nom, chemin, quand, phrase = PHRASE, verite = 'Pas encore de bar pour ce match. Comment en trouver un ?', etat = ETAT, bars = [], statut } of ETATS) {
  test(`${nom} : au premier écran, les noms, l’heure, le jour, la vérité et le bouton entier ; le sous-bock ne couvre ni un nom ni l’heure`, async ({ browser }) => {
    for (const [width, height] of [[390, 664], [375, 667], [1366, 768]]) {
      const contexte = await browser.newContext({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700, timezoneId: 'Europe/Paris', reducedMotion: 'reduce' });
      const onglet = await contexte.newPage();
      await onglet.clock.install({ time: LUNDI });
      await onglet.goto(`${cas.serveur.adresse}${chemin}`);
      await onglet.evaluate(() => document.fonts.ready.then(() => {}));
      const vu = await lireLaScene(onglet);
      const ou = `${nom}, ${width} × ${height}`;
      // Les mots, une fois chacun, dans l’ordre.
      expect(vu.quand, ou).toBe(quand);
      // Au présent : ces matchs-là viennent d’un site où deux bars sont publiés (au futur sans bar : tests/generateur.spec.mjs, « la promesse »).
      expect(vu.phrase, ou).toBe(phrase);
      // Des bars l’annoncent : leurs noms, à la place de la phrase et du compte.
      expect([...vu.bars].sort(), ou).toEqual([...bars].sort());
      expect(vu.verite, ou).toBe(verite);
      expect(vu.etat, ou).toBe(etat);
      expect(vu.bouton, ou).toMatchObject({ texte: 'Me prévenir', ambres: 1 });
      // La page part au groupe sans défiler : « Envoyer sur WhatsApp » à droite du bouton, sur sa ligne, une cible de 44 px, avec l’adresse.
      expect(vu.envoyer.texte, ou).toBe('Envoyer sur WhatsApp');
      expect(decodeURIComponent(vu.envoyer.href), ou).toContain(`https://baromatch.fr${chemin}`);
      expect(vu.envoyer.gauche, ou).toBeGreaterThanOrEqual(vu.bouton.droite + 8);
      expect(vu.envoyer.droite, ou).toBeLessThanOrEqual(width);
      expect(vu.envoyer.bas - vu.envoyer.haut, ou).toBeGreaterThanOrEqual(44);
      expect(Math.abs((vu.envoyer.haut + vu.envoyer.bas - vu.bouton.haut - vu.bouton.bas) / 2), `${ou} : sur la ligne du bouton`).toBeLessThanOrEqual(4);
      expect(vu.mots.filter((m) => !m.dessus && m.bas <= height).map((m) => m.classe), `${ou} : des mots cachés`).toEqual([]);
      // Tout est dans l’écran, le bouton en entier.
      expect(vu.ecran.document, ou).toBeLessThanOrEqual(width);
      expect(vu.bouton.bas, `${ou} : le bouton finit à ${Math.round(vu.bouton.bas)} px`).toBeLessThanOrEqual(height);
      for (const m of [...vu.noms, ...vu.heure]) {
        expect(m.gauche, `${ou} : « ${m.texte} »`).toBeGreaterThanOrEqual(0);
        expect(m.droite, `${ou} : « ${m.texte} »`).toBeLessThanOrEqual(width);
        expect(m.bas, `${ou} : « ${m.texte} »`).toBeLessThanOrEqual(vu.mots[0].haut);
      }
      if (statut) {
        expect(vu.sousBock, ou).toBeNull();
        await expect(onglet.locator('.barre')).toHaveText(statut);
        await expect(onglet.locator('.barre')).toBeInViewport({ ratio: 1 });
        expect(vu.bande, ou).toEqual({ mot: statut, lignes: 1, caches: [] });
      } else {
        expect(vu.sousBock.droite, ou).toBeLessThanOrEqual(width);
        expect(vu.sousBock.haut, ou).toBeGreaterThanOrEqual(0);
        // Au plus un pixel de carton : les boîtes des lettres sont un peu plus grandes qu’elles.
        for (const m of [...vu.noms, ...vu.heure]) expect(couvre(vu.sousBock, m), `${ou} : le sous-bock sur « ${m.texte} »`).toBeLessThanOrEqual(1);
      }
      await contexte.close();
    }
  });
}

test('un match annulé, en anglais : la bande dit « Cancelled » en un mot entier, sans cacher un nom, du plus petit téléphone à l’ordinateur', async ({ page: onglet }) => {
  for (const [width, height] of [[320, 640], [390, 664], [900, 700], [1366, 768], [1920, 1080]]) {
    await onglet.setViewportSize({ width, height });
    await onglet.goto(`${cas.serveur.adresse}/en/matches/monaco-psg-2026-12-24/`);
    await onglet.evaluate(() => document.fonts.ready.then(() => {}));
    expect((await lireLaScene(onglet)).bande, `${width} × ${height}`).toEqual({ mot: 'Cancelled', lignes: 1, caches: [] });
  }
});

test('la ligne sous le bouton est celle de l’accueil, qui dit où en est l’appli', () => {
  expect(ACCUEIL.replace(/<[^>]*>/g, '')).toContain('On t’écrit quand l’appli ouvre dans ta ville. Gratuite, en test sur iPhone et Android.');
});

test('sans script, la page est entière : le sous-bock dit le jour, sans « dans » ; aucun bouton qui ne ferait rien', async ({ browser }) => {
  const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const onglet = await contexte.newPage();
  await onglet.goto(`${cas.serveur.adresse}/matchs/psg-om-2026-12-27/`);
  await expect(onglet.locator('.plateau__sb b')).toHaveText(['dim. 27', 'déc.']);
  await expect(onglet.locator('.plateau__sb small')).toBeHidden();
  for (const s of ['.belle h1', '.scene__quand', '.scene__bouton', '.partage__whatsapp', '.partage__lien', '.chez', '.reperage', '#attente']) await expect(onglet.locator(s).first(), s).toBeVisible();
  await expect(onglet.locator('[data-imprimer]')).toBeHidden();
  await contexte.close();
});

test('rien ne bouge avec « Réduire les animations » ; sinon, tout est posé en moins de cinq secondes, et seuls l’opacité et le transform bougent', async ({ browser }) => {
  for (const reducedMotion of ['reduce', 'no-preference']) {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion, timezoneId: 'Europe/Paris' });
    const onglet = await contexte.newPage();
    await onglet.goto(`${cas.serveur.adresse}/matchs/psg-om-2026-12-27/`);
    // Celles de la page elle-même : l’en-tête et le pied, communs à tout le site, ont leurs propres tests. Une animation que le
    // défilement conduit (pas l’heure) n’a pas de durée : rien n’y bouge tout seul.
    const animations = await onglet.evaluate(() => document.querySelector('main').getAnimations({ subtree: true }).map((a) => ({ fin: a.timeline instanceof DocumentTimeline ? a.effect.getComputedTiming().endTime : 0, proprietes: [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((k) => !['offset', 'computedOffset', 'easing', 'composite'].includes(k)) })));
    if (reducedMotion === 'reduce') expect(animations).toEqual([]);
    for (const { fin, proprietes } of animations) {
      expect(fin).toBeLessThanOrEqual(5000);
      expect(proprietes.filter((p) => !['opacity', 'transform', 'translate', 'rotate', 'scale'].includes(p))).toEqual([]);
    }
    await contexte.close();
  }
});

for (const largeur of [320, 390, 1280]) {
  test(`texte à 200 % à ${largeur} px : rien ne sort de l’écran, le bouton et le sous-bock restent entiers, dans chaque état`, async ({ page: onglet }) => {
    test.setTimeout(90_000);
    await onglet.setViewportSize({ width: largeur, height: 800 });
    for (const { nom, chemin } of ETATS) {
      await onglet.goto(`${cas.serveur.adresse}${chemin}`);
      await agrandir(onglet, 200);
      const vu = await lireLaScene(onglet);
      expect(vu.ecran.document, nom).toBeLessThanOrEqual(largeur);
      for (const m of vu.mots) expect(m.droite, `${nom} : ${m.classe}`).toBeLessThanOrEqual(largeur);
      // Les mots suivent l’affiche, jamais dessus.
      expect(vu.mots[0].haut, nom).toBeGreaterThanOrEqual(vu.affiche.bas - 1);
      if (vu.sousBock) for (const m of [...vu.noms, ...vu.heure]) expect(couvre(vu.sousBock, m), `${nom} : le sous-bock sur « ${m.texte} »`).toBeLessThanOrEqual(1);
    }
  });
}

test('les renvois reprennent les noms de l’affiche ; un match de l’après-midi finit par « Le match reste. », un soir par « La soirée reste. »', async ({ page: onglet }) => {
  await onglet.goto(`${cas.serveur.adresse}/matchs/leeds-united-nice-2026-12-26/`);
  await expect(onglet.locator('h1 .nom')).toHaveText(['Leeds', 'Nice']);
  await expect(onglet.locator('.sommaire a[href="/matchs/club/leeds-united/"], .sommaire a[href^="/matchs/club/leeds"]')).toHaveText(/^Les matchs de Leeds$/);
  await expect(onglet.locator('.soir li').last()).toContainText('La soirée reste.');
  await onglet.goto(`${cas.serveur.adresse}/matchs/brighton-hove-albion-nottingham-forest-2026-12-26/`);
  await expect(onglet.locator('#titre-fil')).toHaveText('Ton match, heure par heure');
  await expect(onglet.locator('.soir li').last()).toContainText('Le match reste.');
});

test('la feuille : le jour en grand, puis « Partager », l’agenda, les bars ou leur absence, la soirée, les prochains matchs ; un match reporté n’a ni agenda ni plan', async ({ page: onglet }) => {
  const ordre = () => onglet.evaluate(() => { const l = [['le jour', '.jour-du-match'], ['partager', '.partage'], ['agenda', '.regarder-agenda__bouton'], ['bars', '#titre-bars, #titre-premiers'], ['plan', '.reperage'], ['liste', '#attente'], ['soirée', '.soir'], ['prochains', '#titre-prochains']].map(([nom, s]) => [nom, document.querySelector(s)]).filter(([, el]) => el); return l.sort(([, a], [, b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)).map(([nom]) => nom); });
  await onglet.goto(`${cas.serveur.adresse}/matchs/real-madrid-juventus-2027-01-02/`);
  expect(await ordre()).toEqual(['le jour', 'partager', 'agenda', 'bars', 'liste', 'plan', 'soirée', 'prochains']);
  await onglet.goto(`${cas.serveur.adresse}/matchs/psg-om-2026-12-27/`);
  expect(await ordre()).toEqual(['le jour', 'partager', 'agenda', 'bars', 'plan', 'liste', 'prochains']);
  await onglet.goto(`${cas.serveur.adresse}/matchs/nice-lens-2026-12-23/`);
  expect(await ordre()).toEqual(['le jour', 'partager', 'bars', 'liste', 'prochains']);
  // Un seul titre de page, et aucun niveau sauté.
  const niveaux = await onglet.evaluate(() => [...document.querySelectorAll('main :is(h1, h2, h3, h4, h5)')].map((h) => Number(h.tagName[1])));
  expect(niveaux.filter((n) => n === 1)).toHaveLength(1);
  niveaux.forEach((n, i) => { if (i) expect(n - niveaux[i - 1]).toBeLessThanOrEqual(1); });
});

// « Imprimer l’affiche de ce match » (partage.js, match.css) : l’affiche seule, sur une feuille en A4 et en A3, « Ici. », le jour, et
// rien d’autre de la page ; après, la page redevient elle-même. Un match déjà commencé quand on l’imprime garde ses deux encres.
test('l’affiche seule s’imprime sur une feuille, en A4 et en A3, avec « Ici. » et le jour ; puis la page redevient elle-même', async ({ page: onglet }) => {
  test.setTimeout(90_000);
  await onglet.setViewportSize({ width: 1280, height: 900 });
  for (const { chemin, quand } of [ETATS[1], ETATS[4]]) {
    await onglet.goto(`${cas.serveur.adresse}${chemin}`);
    await onglet.evaluate(() => { window.imprime = 0; window.print = () => { window.imprime += 1; }; });
    const imprimer = async () => { await onglet.getByRole('button', { name: 'Imprimer l’affiche de ce match' }).click(); await expect(onglet.locator('html')).toHaveClass(/imprime-l-affiche/); };
    for (const [i, format] of ['A4', 'A3'].entries()) {
      await imprimer();
      expect(await onglet.evaluate(() => window.imprime)).toBe(i + 1);
      const pdf = (await onglet.pdf({ format, printBackground: true })).toString('latin1');
      expect(pdf.match(/\/Type\s*\/Page(?!s)/g), `${chemin} en ${format}`).toHaveLength(1);
      // Imprimée (« afterprint »), la page redevient elle-même.
      await expect(onglet.locator('html')).not.toHaveClass(/imprime-l-affiche/);
    }
    await imprimer();
    await onglet.emulateMedia({ media: 'print' });
    await onglet.setViewportSize({ width: 718, height: 1047 }); // une feuille A4, marges de 10 mm déduites
    // Ce qui reste de la page : les deux noms, l’heure, le jour. Rien d’autre ne se voit.
    const vus = await onglet.evaluate(() => [...document.querySelectorAll('body *')].filter((x) => !x.closest('svg') && x.checkVisibility() && !x.classList.contains('visuellement-cache') && [...x.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((x) => x.textContent.trim()));
    expect(vus.at(-1)).toBe(quand);
    expect(vus.slice(0, -1).join(' ')).toBe((await onglet.locator('h1 .nom > span').allTextContents()).join(' '));
    const affiche = await onglet.locator('.scene .belle').boundingBox();
    expect([Math.round(affiche.x), Math.round(affiche.y), Math.round(affiche.width)]).toEqual([0, 0, 718]);
    const dessous = await onglet.locator('.scene__quand').evaluate((x) => ({ haut: x.getBoundingClientRect().top, bas: x.getBoundingClientRect().bottom, ici: getComputedStyle(x, '::before').content }));
    expect(dessous.haut).toBeGreaterThanOrEqual(affiche.y + affiche.height - 1);
    expect(dessous.bas).toBeLessThanOrEqual(1047);
    expect(dessous.ici).toBe('"Ici."');
    await onglet.locator('.scene').evaluate((x) => x.classList.add('eclipse'));
    expect(await onglet.locator('.scene .plaque--a').evaluate((x) => getComputedStyle(x).opacity)).toBe('1');
    await onglet.emulateMedia({ media: null });
    await onglet.setViewportSize({ width: 1280, height: 900 });
  }
});

// ---------- Le fil, en tête de la feuille ----------

const chevauchent = (a, b) => a.gauche < b.droite - 0.5 && b.gauche < a.droite - 0.5 && a.haut < b.bas - 0.5 && b.haut < a.bas - 0.5;
test('le fil tient sur une ligne, « English » à sa droite sans le toucher, du plus petit téléphone à l’ordinateur', async ({ page: onglet }) => {
  test.setTimeout(90_000);
  for (const taille of [...TELEPHONES, { width: 560, height: 800 }, { width: 768, height: 1024 }, ORDINATEUR]) for (const match of MATCHS) {
    await onglet.setViewportSize(taille);
    await onglet.goto(`${site.serveur.adresse}${match.chemin}`);
    const haut = await lireLeHaut(onglet);
    const ou = `${match.nom} à ${taille.width} px`;
    // Tous ses pas, le nom du match compris (un long nom se finit par « … ») ; au téléphone, ceux qui ont leur place, dans l’ordre : le
    // titre dit le match en entier, et le fil garde tous ses pas pour un lecteur d’écran.
    const tous = ['Matchs', match.competition, match.nom];
    const vus = haut.pas.map((p) => p.texte);
    expect(vus, ou).toEqual(taille.width >= 560 ? tous : tous.slice(0, Math.max(1, vus.length)));
    if (taille.width >= 390) expect(vus, ou).toContain(match.competition);
    await expect(onglet.locator('.regarder-fil li'), ou).toHaveText(tous);
    expect(haut.liste.hauteur, `${ou} : le fil sur une seule ligne (${Math.round(haut.liste.hauteur)} px)`).toBeLessThanOrEqual(UNE_LIGNE);
    for (const pas of haut.pas) expect(pas.droite, `${ou} : « ${pas.texte} » dans l’écran`).toBeLessThanOrEqual(taille.width);
    if (match.jumelle) {
      expect(Math.abs((haut.langue.haut + haut.langue.bas) / 2 - (haut.liste.haut + haut.liste.bas) / 2), `${ou} : « English » sur la ligne du fil`).toBeLessThanOrEqual(4);
      expect(haut.langue.gauche, `${ou} : « English » à droite du fil, sans le toucher`).toBeGreaterThanOrEqual(haut.liste.droite);
    }
    // Le match ouvre la page : le titre est au-dessus du fil.
    expect(haut.titre.haut, ou).toBeLessThan(haut.liste.haut);
  }
});

for (const largeur of [320, 390]) {
  test(`texte à 200 % à ${largeur} px : le fil reste dans l’écran, « English » ne le chevauche pas`, async ({ page: onglet }) => {
    await onglet.setViewportSize({ width: largeur, height: 800 });
    for (const match of MATCHS) {
      await onglet.goto(`${site.serveur.adresse}${match.chemin}`);
      await agrandir(onglet, 200);
      const haut = await lireLeHaut(onglet);
      expect(haut.largeurDuDocument, `${match.nom} : rien ne sort de l’écran`).toBeLessThanOrEqual(largeur);
      for (const pas of haut.pas) {
        expect(pas.droite, `${match.nom} : « ${pas.texte} » dans l’écran`).toBeLessThanOrEqual(largeur);
        if (match.jumelle) expect(chevauchent(pas, haut.langue), `${match.nom} : « English » ne chevauche aucun pas du fil`).toBe(false);
      }
    }
  });
}

// La page anglaise d’un match : « Version française » et le fil ne se touchent pas, rien ne sort de l’écran, texte agrandi compris.
test('la page anglaise d’un match : le fil mène à sa compétition, « Version française » ne le touche pas', async ({ page: onglet }) => {
  for (const taille of TELEPHONES) for (const pourcent of [100, 200]) {
    await onglet.setViewportSize(taille);
    for (const [chemin, parent] of [['/en/matches/newcastle-aston-villa-2026-10-17/', 'Premier League'], ['/en/matches/psg-barca-2026-10-20/', 'Champions League']]) {
      await onglet.goto(`${site.serveur.adresse}${chemin}`);
      await agrandir(onglet, pourcent);
      const haut = await lireLeHaut(onglet);
      const ou = `${chemin} à ${taille.width} px, ${pourcent} %`;
      const visibles = haut.pas;
      if (taille.width >= 390 || pourcent === 200) expect(visibles.map((p) => p.texte), ou).toContain(parent);
      await expect(onglet.locator('.regarder-fil li'), ou).toHaveText(['Paris', parent, / v /]);
      await expect(onglet.locator('.regarder-fil li[aria-current="page"]'), ou).toHaveText(/ v /);
      for (const pas of visibles) expect(chevauchent(pas, haut.langue), `${ou} : « ${pas.texte} »`).toBe(false);
      expect(haut.largeurDuDocument, ou).toBeLessThanOrEqual(taille.width);
    }
  }
});

test('la page de Paris prend « English » sur la ligne de son fil, au téléphone comme sur ordinateur', async ({ page: onglet }) => {
  for (const taille of [...TELEPHONES, ORDINATEUR]) {
    await onglet.setViewportSize(taille);
    await onglet.goto(`${site.serveur.adresse}/regarder-le-match/paris/`);
    const haut = await lireLeHaut(onglet);
    expect(haut.pas.map((p) => p.texte), `${taille.width} px`).toEqual(['Accueil', 'Les villes', 'Paris']);
    expect(Math.abs(haut.langue.haut - haut.liste.haut), `${taille.width} px`).toBeLessThanOrEqual(2);
    expect(haut.langue.gauche, `${taille.width} px`).toBeGreaterThanOrEqual(haut.liste.droite);
    expect(haut.liste.hauteur, `${taille.width} px`).toBeLessThanOrEqual(UNE_LIGNE);
  }
});

test('les données structurées du fil d’une page de match : de l’accueil au match, par la semaine et sa compétition', async ({ page: onglet }) => {
  const match = MATCHS[0];
  await onglet.goto(`${site.serveur.adresse}${match.chemin}`);
  const fils = await onglet.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')]
    .flatMap((s) => { const j = JSON.parse(s.textContent); return j['@graph'] ?? [j]; })
    .filter((j) => j['@type'] === 'BreadcrumbList'));
  expect(fils).toHaveLength(1);
  expect(fils[0].itemListElement.map((pas) => [pas.position, pas.name])).toEqual([[1, 'Accueil'], [2, 'Matchs'], [3, match.competition], [4, match.nom]]);
});

// Le point qui suit le lien du guide est sur la ligne où le lien finit (comme tests/liens-en-ligne.spec.mjs).
const lireLaPhraseDuGuide = (onglet) => onglet.evaluate((guide) => {
  const lien = document.querySelector(`.regarder-premiers a[href="${guide}"]`);
  if (!lien) return null;
  const rects = lien.getClientRects();
  const fin = rects[rects.length - 1];
  const suite = lien.nextSibling;
  const plage = document.createRange();
  plage.setStart(suite, 0);
  plage.setEnd(suite, 1);
  // L’appel : le bouton vers la liste de l’accueil (la semaine), ou la liste d’attente sur place (un match, « Ce soir »).
  const bouton = document.querySelector('.regarder-premiers :is(.capsule, .regarder-attente)');
  return {
    texte: lien.textContent.trim(), phrase: lien.parentElement.textContent.replace(/\s+/g, ' ').trim(), finDuLien: fin.top, point: plage.getBoundingClientRect().top,
    // Le bouton de l’appel d’abord, la ligne du guide dessous (à l’ordinateur, elle peut être à côté).
    basDuBouton: bouton.getBoundingClientRect().bottom, hautDeLaLigne: lien.parentElement.getBoundingClientRect().top,
    aCote: lien.parentElement.getBoundingClientRect().left >= bouton.getBoundingClientRect().right || lien.parentElement.getBoundingClientRect().right <= bouton.getBoundingClientRect().left,
  };
}, GUIDE);

test('la page d’un match sans bar : « Comment en trouver un ? » mène au guide, au premier écran, une cible de 44 px ; la feuille ne le répète pas ; sur le plus petit écran, il laisse sa place au bouton', async ({ page: onglet }) => {
  for (const { chemin } of [MATCHS[0], MATCHS[2]]) {
    await onglet.setViewportSize({ width: 390, height: 664 });
    await onglet.goto(`${site.serveur.adresse}${chemin}`);
    await expect(onglet.locator(`main a[href="${GUIDE}"]`)).toHaveCount(1);
    const lien = onglet.locator(`.scene__verite a[href="${GUIDE}"]`);
    await expect(lien).toHaveText(/^Comment en trouver un\s\?$/);
    await expect(lien).toBeInViewport({ ratio: 1 });
    expect((await lien.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await onglet.setViewportSize({ width: 320, height: 640 });
    await expect(lien).toBeHidden();
    await expect(onglet.locator('.scene__bouton')).toBeInViewport({ ratio: 1 });
  }
});

for (const chemin of ['/ce-soir/', '/matchs/']) {
  test(`${chemin} sans bar publié : « Pas encore de bar » mène au guide, dans sa phrase`, async ({ page: onglet }) => {
    for (const [largeur, pourcent] of [[320, 100], [390, 100], [1440, 100], [320, 200], [390, 200]]) {
      await onglet.setViewportSize({ width: largeur, height: 800 });
      await onglet.goto(`${site.serveur.adresse}${chemin}`);
      await agrandir(onglet, pourcent);
      const phrase = await lireLaPhraseDuGuide(onglet);
      expect(phrase, `${largeur} px, ${pourcent} % : le lien du guide`).not.toBeNull();
      expect(phrase.phrase).toBe('En attendant : comment trouver un bar qui diffuse le match.');
      expect(Math.abs(phrase.point - phrase.finDuLien), `${largeur} px, ${pourcent} % : le point reste sur la ligne du lien`).toBeLessThanOrEqual(2);
      if (largeur < 900 || !phrase.aCote) expect(phrase.hautDeLaLigne, `${largeur} px, ${pourcent} % : la ligne du guide sous le bouton de l’appel`).toBeGreaterThanOrEqual(phrase.basDuBouton);
    }
  });
}

for (const chemin of ['/matchs/club/psg/', '/matchs/competition/ligue-1/']) {
  test(`${chemin} : le bloc « Pas encore de bar » reste sans la ligne du guide`, async ({ page: onglet }) => {
    await onglet.goto(`${site.serveur.adresse}${chemin}`);
    await expect(onglet.locator('.regarder-premiers')).toHaveCount(1);
    await expect(onglet.locator(`.regarder-premiers a[href="${GUIDE}"]`)).toHaveCount(0);
  });
}

test('un match reporté ou annulé n’a pas la ligne du guide, et ne dit pas « pas encore »', async ({ page: onglet }) => {
  for (const chemin of ['/matchs/nice-lens-2026-12-23/', '/matchs/monaco-psg-2026-12-24/']) {
    await onglet.goto(`${cas.serveur.adresse}${chemin}`);
    await expect(onglet.locator(`main a[href="${GUIDE}"]`)).toHaveCount(0);
    await expect(onglet.locator('main')).not.toContainText('Pas encore de bar');
  }
});

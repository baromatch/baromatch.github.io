// Les pages en anglais (/en/), sans navigateur : lesquelles existent (Paris, la Premier League, la Ligue des champions,
// et les matchs de la Premier League, des coupes d’Europe et du PSG, rien d’autre), quand elles sont indexables (une compétition
// dès 2 matchs à venir, comme en français ; le reste, jamais sans vrai bar de Paris), hreflang seulement entre deux jumelles indexables, l’heure de Paris à l’anglaise, l’état de
// l’appli dit d’emblée, aucune offre ni mot de boisson, et leur vie d’un passage à l’autre (un match passé, retiré, puis
// effacé avec sa jumelle française). Depuis le 22 décembre 2026, elles sont mises en scène comme les pages en français : la même
// affiche, la même ville en carton, la même table de clubs (scene.mjs), dans leurs mots ; les clubs sous le nom qu’un Anglais leur
// donne (« PSG v Barcelona »), et « where to watch » seulement avec un vrai bar de Paris. Le scénario inventé (des vrais bars à Paris et à Lyon) se lit le vendredi
// 23 octobre 2026 ; la copie réduite des listes publiques (aucun vrai bar) à l’heure de son enregistrement.
import { test, expect } from '@playwright/test';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { sansInsignes } from './outils/insignes.mjs';
import { VOIX } from '../generateur/langue.mjs';
import { slug } from '../generateur/texte.mjs';
import { liensDuPied, PIED } from './outils/pied.mjs';
import { contenuDuScenario, PUBLIES_DU_SCENARIO } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { lireLaSource } from '../generateur/sources.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { construire } from '../generateur/construire.mjs';
import { BOISSONS_EN_ANGLAIS, controlerLaPage, texteVisible } from '../generateur/controle.mjs';
import { estPermis, nouveauPlan } from '../generateur/etat.mjs';
import { avecLesLangues, heureALAnglaise, jourEntierALAnglaise, nomAnglais, quandALAnglaise, TEXTES_EN } from '../generateur/anglais.mjs';
import { TEXTES_SUIVRE } from '../generateur/suivre.mjs';
import { blocsDe } from '../generateur/validateur.mjs';

// Le pied d’une page en anglais : les quarante liens du pied français (PIED, sans son lien vers l’anglais), dans le même ordre ; une adresse
// qui a sa jumelle en anglais y mène, partout où elle est (le jury, 22 décembre 2026 : « Premier League » menait une fois à l’anglais, une fois au
// français), et chaque mot est en anglais.
const PIED_EN = [
  ['/en/#attente', 'Notify me when the app opens in Paris'], ['/en/for-bars/#proposer', 'Suggest your bar'], ['/testeurs-android.html', 'Become an Android tester'],
  ['/presse.html', 'Press and partnerships'], ['mailto:contact@baromatch.fr', 'contact@baromatch.fr'], ['https://x.com/baromatchapp', 'X: @baromatchapp'],
  ['/en/', 'In Paris'], ['/en/premier-league/', 'Premier League'], ['/en/champions-league/', 'Champions League'],
  ...PIED.filter(([adresse]) => adresse.startsWith('/matchs/club/')),
  ['/matchs/competition/ligue-1/', 'Ligue 1'], ['/en/champions-league/', 'Champions League'], ['/matchs/competition/ligue-europa/', 'Europa League'],
  ['/matchs/competition/ligue-conference/', 'Conference League'], ['/en/premier-league/', 'Premier League'], ['/matchs/competition/liga/', 'LaLiga'],
  ['/matchs/competition/serie-a/', 'Serie A'], ['/matchs/competition/bundesliga/', 'Bundesliga'],
  ['/en/', 'Paris'], ['/regarder-le-match/lyon/', 'Lyon'], ['/regarder-le-match/marseille/', 'Marseille'], ['/regarder-le-match/lille/', 'Lille'], ['/regarder-le-match/', 'All cities'],
  ['/en/for-bars/', 'For bars'], ['/a-propos.html', 'About'], ['/presse.html', 'Press and partnerships'], ['/comment-on-choisit-les-bars.html', 'How we choose bars'],
  ['/trouver-un-bar-qui-diffuse-le-match.html', 'How to find a bar showing the match'], ['/boutique.html', 'Shop'],
  ['/mentions-legales.html', 'Legal notice'], ['/cgu.html', 'App rules (terms)'], ['/confidentialite.html', 'Privacy'], ['/supprimer-mon-compte.html', 'Delete my account'],
];
const SCENARIO = path.join(racine, 'tests', 'donnees', 'scenario.json');
const CAPTURE = path.join(racine, 'tests', 'donnees', 'capture');
const VENDREDI = Date.parse('2026-10-23T08:00:00Z');
const ENREGISTREMENT = Date.parse('2026-10-15T19:44:29Z');
const ORIGINE = 'https://baromatch.fr';
const contenu = contenuDuScenario();
const IMAGE_DU_SITE = `${ORIGINE}/img/og-image-2026-12-30.jpg`;

// « 9:00 pm » : l’espace insécable du contenu est lue comme une espace.
const lisible = (p) => ({ ...p, contenu: p.contenu.replace(/\u00a0(?=[ap]m\b)/g, ' ') });
const pageDe = (site, chemin) => {
  const trouvee = site.pages.find((p) => p.chemin === chemin);
  expect(trouvee, chemin).toBeTruthy();
  return lisible(trouvee);
};
const anglaises = (site) => site.pages.filter((p) => p.langue === 'en').map(lisible);
const robotsDe = (p) => p.contenu.match(/<meta name="robots" content="([^"]*)">/)[1];
const meta = (html, propriete) => [...html.matchAll(new RegExp(`<meta (?:property|name)="${propriete}" content="([^"]*)">`, 'g'))].map((m) => m[1]);
// Les hreflang de la tête d’une page : [langue, adresse].
const hreflangs = (p) => [...p.contenu.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]);
// Le lien visible vers l’autre langue : [adresse, texte], ou null.
const lienDeLangue = (p) => {
  const lien = p.contenu.match(/<p class="regarder-langue"><a href="([^"]+)" hreflang="(?:fr|en)" lang="(?:fr|en)">([^<]+)<\/a><\/p>/);
  return lien ? [lien[1], lien[2]] : null;
};
const graphe = (p) => blocsDe(p.contenu).flatMap((bloc) => bloc['@graph']);
// Le titre d’une page, en une phrase : ses lignes (<span>), sans leurs balises. Un titre vide est une erreur, jamais une réussite.
// Un seul bouton ambre à l’écran : le coin de la rue a un écran par match (coin-en-page.mjs), un seul à la fois à l’œil.
const ecransDe = (p) => (p.type === 'coin' ? p.contenu.match(/<article class="coin__vue/g).length : 1);
const h1De = (p) => {
  const texte = p.contenu.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();
  expect(texte, p.chemin).toBeTruthy();
  return texte;
};
// La scène d’une page : son haut, jusqu’à la feuille.
const sceneDe = (p) => {
  const [scene, reste] = p.contenu.split('<main id="contenu" class="regarder">')[1].split('<div class="feuille');
  expect(reste, p.chemin).toBeTruthy();
  return scene;
};
// Une ligne de match, sans ses dessins : [son nom, ses détails].
const lignesDe = (html) => [...sansInsignes(html).matchAll(/<li><(a|span) class="rang regarder-matchs__match"(?: href="([^"]+)")?>([\s\S]*?)<\/\1><\/li>/g)]
  .map(([, , adresse, dedans]) => ({ adresse: adresse ?? null, texte: dedans.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() }));
const paire = (fr, en) => [['fr', `${ORIGINE}${fr}`], ['en', `${ORIGINE}${en}`], ['x-default', `${ORIGINE}${fr}`]];

// Un scénario modifié, écrit à côté (la source « scenario: » lit un fichier).
const dossiers = [];
const dossierVide = () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'pages-en-anglais-'));
  dossiers.push(dossier);
  return dossier;
};
test.afterAll(() => { for (const dossier of dossiers) rmSync(dossier, { recursive: true, force: true }); });
const scenarioModifie = (modifier) => {
  const fichier = path.join(dossierVide(), 'scenario.json');
  writeFileSync(fichier, JSON.stringify(modifier(JSON.parse(readFileSync(SCENARIO, 'utf8')))));
  return `scenario:${fichier}`;
};
// Un match de Premier League le samedi 24 octobre (15:00 au Royaume-Uni, 16:00 à Paris), et les bars qui le diffusent.
const avecUnMatchDePremierLeague = (bars) => scenarioModifie((brut) => ({
  ...brut,
  matches: [...brut.matches, {
    id: 'm-arsenal-chelsea', startAt: '2026-10-24T14:00:00.000Z', league: 'Premier League', homeTeam: 'Arsenal FC', awayTeam: 'Chelsea FC',
    homeClub: { slug: 'arsenal-fc', canonicalName: 'Arsenal FC' }, awayClub: { slug: 'chelsea-fc', canonicalName: 'Chelsea FC' },
  }],
  matchNights: [...brut.matchNights, ...bars.map((bar) => ({ id: `n-${bar}-pl`, status: 'OPEN', bar: { id: bar }, match: { id: 'm-arsenal-chelsea' }, offer: null }))],
}));

test.describe('le scénario : de vrais bars à Paris et à Lyon', () => {
  let site;
  test.beforeAll(async () => {
    site = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu, images: true });
  });

  test('les pages en anglais : les trois guides, le coin de la rue, et un match seulement s’il est de Premier League, d’Europe ou du PSG', () => {
    expect(anglaises(site).map((p) => p.chemin).sort()).toEqual([
      '/en/', '/en/champions-league/', '/en/matches/le-havre-psg-2026-10-30/', '/en/matches/psg-barca-2026-10-24/', '/en/matches/psg-ol-2026-10-25/', '/en/premier-league/', '/en/premier-league/pubs-in-paris/',
    ]);
    // Un match de Ligue 1 sans le PSG (Brest – Nice, Lille – Lens) a sa page en français, pas en anglais.
    for (const slug of ['brest-nice-2026-10-23', 'lille-lens-2026-10-26', 'om-nice-2026-10-28', 'le-havre-auxerre-2026-10-25']) {
      expect(site.pages.some((p) => p.chemin === `/matchs/${slug}/`), slug).toBe(true);
      expect(site.pages.some((p) => p.chemin === `/en/matches/${slug}/`), slug).toBe(false);
      expect(lienDeLangue(pageDe(site, `/matchs/${slug}/`)), slug).toBeNull();
    }
    // Un lien dans la page trouve sa place (« #attente », « #titre-bars », les vingt pièces de Paris) ; l’heure et son « pm » ne se coupent pas.
    for (const p of site.pages.filter((q) => q.langue === 'en')) {
      for (const [, ancre] of p.contenu.matchAll(/href="#([^"]+)"/g)) expect(p.contenu.split(` id="${ancre}"`).length - 1, `${p.chemin} #${ancre}`).toBe(1);
      expect(p.contenu.split('<main ')[1].split('</main>')[0], p.chemin).not.toMatch(/\d [ap]m\b/);
    }
    // Aucune page refusée : chaque page en anglais passe le contrôle et la validation de ses données structurées.
    expect(site.refusees).toEqual([]);
  });

  test('chaque page : lang="en", sa tête (adresse canonique, aperçus en anglais), le fil, le menu et le pied du site en anglais', () => {
    for (const p of anglaises(site)) {
      expect(p.contenu.startsWith('<!doctype html>\n<html lang="en" class="jour">\n'), p.chemin).toBe(true);
      expect(p.contenu).toContain(`<link rel="canonical" href="${ORIGINE}${p.chemin}">`);
      expect(meta(p.contenu, 'og:locale'), p.chemin).toEqual(['en_GB']);
      expect(meta(p.contenu, 'og:url'), p.chemin).toEqual([`${ORIGINE}${p.chemin}`]);
      expect(meta(p.contenu, 'og:title'), p.chemin).toEqual([p.titre]);
      expect(p.contenu).toContain('<a class="lien-evitement" href="#contenu">Skip to content</a>');
      // Le menu, en anglais : quatre portes, vers quatre pages en anglais, et le logo vers Paris en anglais.
      const entete = p.contenu.match(/<header class="entete page">([\s\S]*?)<\/header>/)?.[1] ?? '';
      expect([...entete.matchAll(/<a class="(?:entete__logo|menu__lien)" href="([^"]+)"/g)].map((m) => m[1]), p.chemin).toEqual(['/en/', '/en/', '/en/premier-league/', '/en/champions-league/', '/en/for-bars/']);
      expect(texteVisible(`<body>${entete}`), p.chemin).toBe('Matches Premier League Champions League For bars');
      // Le fil, en tête de la feuille : depuis Paris sur un match et une compétition ; sur Paris, première page en anglais, son nom seul
      // (« Baromatch » y menait à l’accueil en français sans le dire : le jury, 22 décembre 2026).
      expect(p.contenu, p.chemin).toMatch(new RegExp(`<div class="feuille__tete">\\n<nav class="regarder-fil" aria-label="Breadcrumb">\\s*<ol>\\s*${p.chemin === '/en/' ? '<li aria-current="page">Football in Paris</li>\\s*</ol>' : '<li><a href="/en/">Paris</a></li>'}`));
      // Une page mise en scène (les mêmes feuilles de style que les pages en français), un seul h1, un seul bouton ambre à l’écran.
      expect(p.contenu, p.chemin).toMatch(/<body class="carton p-(?:match|paris|competition|coin)">/);
      expect(p.contenu.match(/<h1[\s>]/g), p.chemin).toHaveLength(1);
      expect(p.contenu.match(/class="scene__bouton"/g), p.chemin).toHaveLength(ecransDe(p));
      expect(p.contenu, p.chemin).not.toMatch(/regarder\.css|regarder-tete|class="tableau/);
      const [page] = graphe(p);
      expect(page.inLanguage, p.chemin).toBe('en');
      const [fil] = graphe(p).filter((n) => n['@type'] === 'BreadcrumbList');
      expect(fil.itemListElement.slice(0, 2), p.chemin).toEqual([
        { '@type': 'ListItem', position: 1, name: 'Baromatch', item: `${ORIGINE}/` },
        { '@type': 'ListItem', position: 2, name: 'Football in Paris', item: `${ORIGINE}/en/` },
      ]);
      // Le pied de page du site, mot pour mot, en anglais ; une phrase dit d’abord que le reste du site est en français, et chaque lien
      // vers une page en français le dit (hreflang="fr"). Plus rien, dans le cadre, n’est annoncé en français (lang="fr").
      const pied = p.contenu.match(/<footer class="pied page">([\s\S]*?)<\/footer>/)?.[1] ?? '';
      expect(pied, p.chemin).toMatch(/^\n<p class="pied__langue">The rest of baromatch\.fr is in French\.<\/p>/);
      expect(liensDuPied(p.contenu), p.chemin).toEqual(PIED_EN);
      expect(PIED).toContainEqual(['/en/', 'Baromatch in English']);
      expect(PIED_EN).toHaveLength(PIED.length - 1);
      for (const [lien, adresse] of `${entete}${pied}`.matchAll(/<a\b[^>]*\bhref="(\/[^"]*)"[^>]*>/g)) expect(/ hreflang="fr"/.test(lien), `${p.chemin} : ${adresse}`).toBe(!adresse.startsWith('/en/'));
      expect(`${entete}${pied}`, p.chemin).not.toContain(' lang="fr"');
    }
  });

  test('une page de match avec 2 vrais bars de Paris : indexable, et hreflang dans les deux sens avec sa jumelle', () => {
    const en = pageDe(site, '/en/matches/psg-barca-2026-10-24/');
    const fr = pageDe(site, '/matchs/psg-barca-2026-10-24/');
    expect([en.indexable, fr.indexable]).toEqual([true, true]);
    expect(robotsDe(en)).toBe('max-image-preview:large');
    expect(hreflangs(en)).toEqual(paire(fr.chemin, en.chemin));
    expect(hreflangs(fr)).toEqual(paire(fr.chemin, en.chemin));
    expect(lienDeLangue(en)).toEqual([fr.chemin, 'Français']);
    expect(lienDeLangue(fr)).toEqual([en.chemin, 'English']);
    // Les deux vrais bars de Paris, chacun sous le numéro de son arrondissement, vers leur page (en français) ; aucune offre.
    expect([...en.contenu.matchAll(/<h3 class="regarder-quartier">([^<]+)<b>([^<]+)<\/b><\/h3>/g)].map((m) => m[1] + m[2])).toEqual(['Paris 10th', 'Paris 11th']);
    expect([...en.contenu.matchAll(/<h4 class="regarder-carte__nom"><a href="([^"]+)" hreflang="fr">([^<]+)<\/a><\/h4>/g)].map((m) => [m[1], m[2]])).toEqual([
      ['/bar/le-comptoir-du-canal-paris-10/', 'Le Comptoir du Canal'], ['/bar/le-zinc-des-amis-paris-11/', 'Le Zinc des Amis'],
    ]);
    expect(en.contenu).toContain('<p class="regarder-carte__lieu">5 Quai de Valmy, 75010 Paris</p>');
    expect(en.contenu).toContain('<ul class="regarder-atouts"><li>3 screens</li><li>Match sound on</li><li>Terrace</li></ul>');
    expect(en.contenu).not.toMatch(/regarder-offre|burger|Une offre/i);
    expect(en.contenu).toContain('<p class="regarder-compte">2 bars in Paris</p>');
    // Paris, éteint, sauf ces deux arrondissements ; ses numéros en anglais.
    expect(en.contenu.match(/class="allume"/g)).toHaveLength(2);
    expect([...en.contenu.matchAll(/<g class="allume"><use[^>]*\/><g><path[^>]*\/><text[^>]*>(\d+)<tspan[^>]*>([a-z]+)<\/tspan>/g)].map((m) => m[1] + m[2])).toEqual(['10th', '11th']);
    // La ville entière mène à la page de Paris en anglais.
    expect(en.contenu).toContain('<a class="reperage__ville" href="/en/" aria-label="Map of Paris, by arrondissement">');
    expect(sceneDe(en)).toContain('<p class="scene__verite"><a href="#titre-bars">2 bars in Paris are showing it.</a></p>');
    // L’heure de Paris, à l’anglaise (sur l’affiche, sous elle et sur le papier), et celle du Royaume-Uni.
    expect(sceneDe(en)).toContain('<p class="scene__quand"><time datetime="2026-10-24T21:00:00+02:00">Kick-off Saturday 24 October at 9:00 pm</time></p>');
    expect(en.contenu).toContain('<p class="le-match__quand">Champions League, 9:00 pm, Paris time.</p>\n<p class="le-match__quand">That’s 8:00 pm in the UK.</p>');
    expect(sceneDe(en)).not.toMatch(/\b(?:21|20):00\b|Coup d’envoi|dans<|>oct\.</);
    // Le titre : les deux clubs, comme un Anglais les dit, et où regarder ; leurs noms entiers, une fois, sur le papier.
    expect(h1De(en)).toBe('PSG v Barcelona: where to watch it in Paris');
    expect(en.contenu.match(/<p class="regarder-affiche">Paris Saint-Germain v FC Barcelona<\/p>/g)).toHaveLength(1);
    expect(en.titre).toBe('PSG v Barcelona: where to watch it in Paris — Baromatch');
    expect(en.description).toBe('PSG v Barcelona, Sat 24 Oct, 9:00 pm (Paris time). 2 bars in Paris on Baromatch are showing it: the addresses, and kick-off in Paris time.');
    // Le fil passe par le guide de sa compétition.
    expect(graphe(en).find((n) => n['@type'] === 'BreadcrumbList').itemListElement.map((i) => i.name)).toEqual(['Baromatch', 'Football in Paris', 'Champions League', 'PSG v Barcelona']);
    // L’image de partage de sa jumelle, décrite en anglais.
    expect(meta(en.contenu, 'og:image')[0]).toMatch(/^https:\/\/baromatch\.fr\/matchs\/psg-barca-2026-10-24\/partage\.jpg\?v=[\w-]{10}$/);
    expect(meta(en.contenu, 'og:image')).toEqual(meta(fr.contenu, 'og:image'));
    expect(meta(en.contenu, 'twitter:image')).toEqual(meta(fr.contenu, 'og:image'));
    expect(meta(en.contenu, 'og:image:alt')).toEqual(['The match card: PSG v Barcelona, Sat 24 Oct, 9:00 pm (Paris time).']);
  });

  test('un seul vrai bar de Paris : noindex, donc aucun hreflang, ni sur elle ni sur sa jumelle indexable', () => {
    const en = pageDe(site, '/en/matches/psg-ol-2026-10-25/');
    const fr = pageDe(site, '/matchs/psg-ol-2026-10-25/');
    // En français, 2 bars (Paris et Lyon) : indexable. En anglais, Paris seulement : 1 bar.
    expect([en.indexable, fr.indexable]).toEqual([false, true]);
    expect(robotsDe(en)).toBe('noindex');
    expect(hreflangs(en)).toEqual([]);
    expect(hreflangs(fr)).toEqual([]);
    // Le lien visible reste, dans les deux sens.
    expect(lienDeLangue(en)).toEqual([fr.chemin, 'Français']);
    expect(lienDeLangue(fr)).toEqual([en.chemin, 'English']);
    // Le bar de Lyon n’est pas sur la page : la version française le montre.
    expect(en.contenu).toContain('Le Zinc des Amis');
    expect(en.contenu).not.toContain('La Cave des Gones');
    expect(en.contenu).toContain(`Bars in other French cities showing it are on the <a href="${fr.chemin}" hreflang="fr">French version of this page</a>.`);
    // Après le changement d’heure, le décalage d’hiver, et toujours une heure de moins au Royaume-Uni.
    expect(sceneDe(en)).toContain('<time datetime="2026-10-25T20:45:00+01:00">Kick-off Sunday 25 October at 8:45 pm</time>');
    expect(sceneDe(en)).toContain('1 bar in Paris is showing it.');
    expect(en.contenu).toContain('That’s 7:45 pm in the UK.');
  });

  test('Paris en anglais (/en/) : indexable avec un vrai bar pour un match choisi, hreflang avec la page de Paris', () => {
    const en = pageDe(site, '/en/');
    const fr = pageDe(site, '/regarder-le-match/paris/');
    expect([en.indexable, fr.indexable]).toEqual([true, true]);
    expect(hreflangs(en)).toEqual(paire(fr.chemin, en.chemin));
    expect(hreflangs(fr)).toEqual(paire(fr.chemin, en.chemin));
    expect(lienDeLangue(fr)).toEqual(['/en/', 'English']);
    expect(en.titre).toBe('Where to watch football in Paris — Baromatch');
    expect(en.description).toBe('2 bars in Paris on Baromatch are showing Premier League, European or PSG matches soon. Kick-off in Paris time, and the addresses.');
    expect(h1De(en)).toBe('Where to watch football in Paris');
    // Paris en carton : vingt pièces, chacune un lien dans la page (à ses bars, ou à ce qu’on trouve autour) ; deux allumées.
    const ville = sceneDe(en).match(/<div class="ville ville--allumee"[\s\S]*?<\/svg>\n<\/div>/)[0];
    const pieces = [...ville.matchAll(/<a href="#([^"]+)"( class="est-allume")? aria-label="([^"]+)">/g)];
    expect(pieces.map((m) => m[1])).toEqual(Array.from({ length: 20 }, (_, i) => `paris-${i + 1}`));
    for (const [, ancre] of pieces) expect(en.contenu.match(new RegExp(` id="${ancre}"`, 'g')), ancre).toHaveLength(1);
    expect(pieces.filter((m) => m[2]).map((m) => m[3])).toEqual(['10th: Canal Saint-Martin, Gare du Nord · 1 bar', '11th: Oberkampf, Bastille · 1 bar']);
    expect(pieces[0][3]).toBe('1st: Louvre, Les Halles');
    expect(sceneDe(en)).toContain('<p class="scene__verite">2 bars in Paris are on Baromatch.</p>');
    // Les matchs à venir, sous leur jour ; les deux vrais bars de Paris, pas ceux de Lyon ni de Rennes.
    expect(en.contenu).toContain('<h3 class="regarder-jour">Saturday 24 October</h3>');
    expect(lignesDe(en.contenu)).toContainEqual({ adresse: '/en/matches/psg-barca-2026-10-24/', texte: '9:00 pm PSG v Barcelona Champions League · 2 bars in Paris' });
    expect(en.contenu).not.toMatch(/Cave des Gones|Bon Coin|Café des Sports/);
    expect(en.barsNommes.sort()).toEqual(['b-comptoir', 'b-zinc']);
  });

  test('Paris en anglais commence par ce soir, comme « Ce soir » : un match sans page en anglais mène à sa page en français, et le dit', async () => {
    const lesJours = (html) => [...html.split('id="titre-matchs"')[1].split('<ul class="sommaire">')[0].matchAll(/<h3 class="regarder-jour">([^<]+)<\/h3>\n<ul class="rangs regarder-matchs">\n([\s\S]*?)\n<\/ul>/g)].map((m) => [m[1], m[2].split('\n')]);
    const chapeau = (html) => html.split('id="titre-matchs"')[1].match(/<p class="chap__intro">([^<]+)<\/p>/)[1];
    const accueil = pageDe(site, '/en/');
    // Vendredi 23 octobre : Brest – Nice (Ligue 1, 20 h 45), le seul match du soir de « Ce soir ». Il n’a pas de page en anglais.
    expect(pageDe(site, '/ce-soir/').contenu).toContain('/matchs/brest-nice-2026-10-23/');
    const [[jour, lignes]] = lesJours(accueil.contenu);
    expect(jour).toBe('Tonight, Friday 23 October');
    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toContain('<li><a class="rang regarder-matchs__match" href="/matchs/brest-nice-2026-10-23/" hreflang="fr">');
    expect(texteVisible(`<body>${lignes[0]}`)).toMatch(/^8:45 pm Brest v Nice Ligue 1 · .+, page in French$/);
    expect(chapeau(accueil.contenu)).toBe('Tonight first, then the Premier League, European and PSG matches in Baromatch’s calendar for the next two weeks.');
    // Les données structurées suivent la liste : le premier match, sans adresse (sa page n’est pas en anglais).
    const [liste] = graphe(accueil).filter((n) => n['@type'] === 'ItemList');
    expect(liste.itemListElement[0]).toEqual({ '@type': 'ListItem', position: 1, name: 'Brest v Nice' });
    // Le lendemain, PSG – Barça a sa page en anglais : la ligne y mène, sans rien ajouter.
    const samedi = pageDe(await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI + 24 * 3_600_000, racine, contenu }), '/en/').contenu;
    expect(lesJours(samedi)[0][0]).toBe('Tonight, Saturday 24 October');
    expect(lesJours(samedi)[0][1].join('\n')).toContain('href="/en/matches/psg-barca-2026-10-24/"');
    expect(lesJours(samedi)[0][1].join('\n')).not.toContain('page in French');
    // Le match fini, puis un soir sans match : la page le dit, et la liste commence au jour suivant.
    const tard = pageDe(await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: Date.parse('2026-10-23T21:45:00Z'), racine, contenu }), '/en/').contenu;
    expect(chapeau(tard)).toMatch(/^Tonight’s matches are over\. /);
    expect(lesJours(tard)[0][0]).toBe('Saturday 24 October');
    const sansMatch = await lireLaSource(`scenario:${SCENARIO}`);
    sansMatch.matches = sansMatch.matches.filter((m) => !m.startAt.startsWith('2026-10-23'));
    const calme = pageDe(await construireEnMemoire({ brut: sansMatch, maintenant: VENDREDI, racine, contenu }), '/en/').contenu;
    expect(chapeau(calme)).toMatch(/^Nothing on tonight in Baromatch’s calendar\. /);
    expect(lesJours(calme)[0][0]).toBe('Saturday 24 October');
  });

  test('ce que fait l’appli se dit au futur tant qu’aucun bar de Paris n’est publié, au présent dès le premier bar ou l’appli ouverte', async () => {
    const promesses = (lieu) => new Set(anglaises(lieu).filter((p) => /class="scene__phrase"/.test(p.contenu)).map((p) => p.contenu.match(/<p class="scene__phrase">([^<]+)<\/p>/)[1]));
    const PRESENT = 'The Baromatch app finds you a bar in Paris showing your match, and holds your spot.';
    const FUTUR = 'Baromatch will help you find a bar in Paris showing your match, and help you keep your spot there.';
    const sansBar = (options = {}) => construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: ENREGISTREMENT, racine, contenu: chargerLeContenu(racine), ...options });
    expect([...promesses(site)]).toEqual([PRESENT]);
    expect([...promesses(await sansBar())]).toEqual([FUTUR]);
    const vrai = chargerLeContenu(racine);
    const ouverte = { ...vrai, marque: { ...vrai.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: '' } } };
    expect([...promesses(await sansBar({ contenu: ouverte }))]).toEqual([PRESENT]);
  });

  test('les compétitions avec moins de 2 matchs à venir : en noindex, comme leurs jumelles en français, même avec un vrai bar de Paris', () => {
    const ldc = pageDe(site, '/en/champions-league/');
    const jumelle = pageDe(site, '/matchs/competition/ligue-des-champions/');
    expect([ldc.indexable, jumelle.indexable]).toEqual([false, false]);
    // Chacune mène à l’autre, sans hreflang : une page hors de l’index n’en a pas.
    expect([hreflangs(ldc), hreflangs(jumelle)]).toEqual([[], []]);
    expect([lienDeLangue(ldc), lienDeLangue(jumelle)]).toEqual([['/matchs/competition/ligue-des-champions/', 'Français'], ['/en/champions-league/', 'English']]);
    // Un vrai bar de Paris : « where to watch » dans son titre. Ses clubs sur la table, chacun vers son prochain match, sans logo.
    expect([h1De(ldc), ldc.titre]).toEqual(['Champions League nights in Paris', 'Where to watch the Champions League in Paris — Baromatch']);
    expect([...sansInsignes(sceneDe(ldc)).matchAll(/<a class="jeton" href="([^"]+)">[\s\S]*?<span class="visuellement-cache">([^<]+)</g)].map((m) => [m[1], m[2]])).toEqual([
      ['/en/matches/psg-barca-2026-10-24/', 'PSG: next match'], ['/en/matches/psg-barca-2026-10-24/', 'Barcelona: next match'],
    ]);
    // Le calendrier européen des données ne suit que des clubs français : la page le dit, et ne se donne pas pour toute la soirée.
    expect(ldc.contenu).toContain('an 8 pm kick-off in England is 9 pm here. For now, Baromatch follows the French clubs only. <span data-nosnippet>Kick-off times as of Friday 23 October 2026.</span></p>');
    const pl = pageDe(site, '/en/premier-league/');
    expect(pl.indexable).toBe(false);
    expect(robotsDe(pl)).toBe('noindex');
    expect([h1De(pl), pl.titre]).toEqual(['Premier League, in Paris time', 'Premier League kick-off times in Paris — Baromatch']);
    expect(sceneDe(pl)).toContain('No Premier League match in Baromatch’s calendar for now. The next ones show up here as soon as they are in.');
    // « For now », pas « yet » : vrai aussi quand un bar en a montré un, passé depuis.
    expect(pl.contenu).toContain('For now, no Paris bar on Baromatch has listed an upcoming Premier League match.');
    expect(pl.description).toBe('The Premier League matches in Baromatch’s calendar, club by club, with kick-off in Paris time, one hour ahead of the UK.');
    // Les guides prennent l’image générale du site, décrite en anglais.
    for (const guide of [ldc, pl, pageDe(site, '/en/')]) {
      expect(meta(guide.contenu, 'og:image'), guide.chemin).toEqual([IMAGE_DU_SITE]);
      expect(meta(guide.contenu, 'og:image:alt'), guide.chemin).toEqual([TEXTES_EN.imageAlt]);
    }
  });

  test('ce que les pages disent : l’état de l’appli d’emblée, aucun « ! », aucun mot de boisson, aucun score, rien de promis', () => {
    for (const p of anglaises(site)) {
      // La page du coin de la rue le dit au formulaire, où mène son bouton (coin-en-page.spec.mjs).
      if (p.type !== 'coin') expect(sceneDe(p), p.chemin).toContain(`<p class="scene__etat">${TEXTES_EN.appli.etat}</p>`);
      expect(p.contenu, p.chemin).toContain(`<p class="regarder-note">${TEXTES_EN.appli.fermee}</p>`);
      const texte = `${p.titre} ${p.description} ${texteVisible(p.contenu)}`;
      expect(texte, p.chemin).not.toContain('!');
      expect(texte.replace(/Le Zinc des Amis|Le Comptoir du Canal/g, ''), p.chemin).not.toMatch(BOISSONS_EN_ANGLAIS);
      expect(texte, p.chemin).not.toMatch(/\bscores?\b|\bplaces\b|every match|all (?:the )?matches|réserv/i);
      // Le bloc « Partager », en anglais. Une compétition envoie son programme entier dès le premier écran, comme sa jumelle : ni ce bloc, ni
      // son script ; sans match, rien à envoyer.
      if (['/en/premier-league/', '/en/champions-league/'].includes(p.chemin)) {
        expect(p.contenu, p.chemin).not.toMatch(/class="partage"|partage\.js/);
        expect(sceneDe(p).includes('>Send these times on WhatsApp</a>'), p.chemin).toBe(p.contenu.includes('<div class="programme">'));
      } else {
        expect(p.contenu, p.chemin).toContain('<div class="partage" role="group" aria-label="Share this page"');
        expect(p.contenu, p.chemin).toContain('data-copie="Link copied."');
        expect(p.contenu, p.chemin).toContain('>Send on WhatsApp</a>');
      }
      // La liste d’attente de Paris : l’adresse et la ville, rien d’autre, vers le même envoi que l’accueil.
      expect(p.contenu, p.chemin).toContain('<input type="hidden" name="ville" value="Paris">');
      expect([...p.contenu.matchAll(/<(?:input|select|textarea)[^>]* name="([^"]+)"/g)].map((m) => m[1]).sort(), p.chemin).toEqual(['_gotcha', '_subject', 'email', 'ville']);
    }
  });

  test('aucune phrase des pages en français dans le contenu d’une page en anglais : ni celles des scènes, ni celles de la feuille', () => {
    // Les textes des pages en français (textes.json, suivre.json, agenda.json), mot pour mot, sans leurs valeurs entre accolades.
    const phrases = (valeur) => (typeof valeur === 'string' ? valeur.split(/\{\w+\}/) : valeur && typeof valeur === 'object' ? Object.entries(valeur).filter(([cle]) => !cle.startsWith('_')).flatMap(([, v]) => phrases(v)) : []);
    const francaises = ['textes', 'suivre', 'agenda'].flatMap((f) => phrases(JSON.parse(readFileSync(path.join(racine, 'generateur', 'contenu', `${f}.json`), 'utf8'))))
      .map((p) => p.replace(/\u00a0/g, ' ').trim()).filter((p) => p.length > 7 && !/^https?:|^\/|^[a-z-]+$/.test(p));
    expect(francaises.length).toBeGreaterThan(200);
    const deTrop = [/Coup d’envoi/, /heure (?:de Paris|à confirmer)/, /\bmatchs?\b.{0,12}\bde\b/, /Accueil/, /arrondissements? (?:de|du)/, /\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|janvier|février|décembre)\b/i];
    for (const p of anglaises(site)) {
      // Une seule phrase reste en français, exprès, et le dit (lang="fr") : la question à poser au comptoir d’un bar.
      const main = texteVisible(`<body>${p.contenu.split('<main ')[1].split('</main>')[0].replace(/<q lang="fr">[^<]*<\/q>/g, ' ')}`.replace('<body>id=', '<body><main id=')).replace(/\u00a0/g, ' ');
      expect(francaises.filter((f) => main.includes(f)), p.chemin).toEqual([]);
      for (const motif of deTrop) expect(main, p.chemin).not.toMatch(motif);
      // Les dessins non plus : ce qu’un sous-bock ou une affiche imprime est en anglais.
      const imprime = [...p.contenu.matchAll(/<text(?:Path)?[^>]*>([^<]+)</g)].map((m) => m[1]).join(' | ');
      expect(imprime, p.chemin).not.toMatch(/Coup|Saison|janv\.|févr\.|avr\.|juil\.|août|\bdéc\.|\b\d+(?:er|e)\b|(?:sam|dim|lun|mar|mer|jeu|ven)\. \d/);
    }
  });

  test('l’appli ouverte : son lien de magasin et « Get the app », plus de liste d’attente', async () => {
    const ouverte = { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: '' } } };
    const autre = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: ouverte });
    const p = pageDe(autre, '/en/matches/psg-barca-2026-10-24/');
    expect(p.contenu).toContain('<a class="capsule" href="https://play.google.com/store/apps/details?id=fr.baromatch.app">Get the app · Android</a>');
    expect(p.contenu).toContain('Good to know: the Baromatch app works in English as well as French, on Android.');
    // Le bouton ambre, puis l’envoi à un ami (dans les mots de la page), puis où en est l’appli.
    const message = encodeURIComponent('Where are we watching it? PSG v Barcelona, Saturday 24 October at 9:00 pm. https://baromatch.fr/en/matches/psg-barca-2026-10-24/').replaceAll("'", '%27');
    expect(sceneDe(p)).toContain(`<a class="scene__bouton" href="https://play.google.com/store/apps/details?id=fr.baromatch.app">Get the app</a>\n<a class="scene__envoyer" href="https://wa.me/?text=${message}" rel="noopener">Send on WhatsApp</a>\n<p class="scene__etat">Free, on Android</p>`);
    expect(p.contenu).not.toContain('name="email"');
    expect(p.contenu).not.toContain('When the app opens');
  });
});

test.describe('d’autres jours', () => {
  test('la copie enregistrée (aucun vrai bar) : seules les deux compétitions sont indexables, avec leurs jumelles ; tout le reste en noindex, sans hreflang', async () => {
    const site = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: ENREGISTREMENT, racine, contenu: chargerLeContenu(racine) });
    const en = anglaises(site);
    const PAIRES = { '/en/champions-league/': '/matchs/competition/ligue-des-champions/', '/en/premier-league/': '/matchs/competition/premier-league/' };
    // Le coin de la rue, en anglais : ouvert sans bar, et seul (sa jumelle française attend le premier bar de Paris).
    expect(en.filter((p) => p.indexable).map((p) => p.chemin).sort()).toEqual([...Object.keys(PAIRES), '/en/premier-league/pubs-in-paris/']);
    for (const p of en) expect(robotsDe(p), p.chemin).toBe(p.indexable ? 'max-image-preview:large' : 'noindex');
    expect(site.pages.filter((p) => hreflangs(p).length).map((p) => p.chemin).sort()).toEqual(Object.entries(PAIRES).flat().sort());
    for (const [anglaise, fr] of Object.entries(PAIRES)) for (const chemin of [anglaise, fr]) expect(hreflangs(pageDe(site, chemin)), chemin).toEqual(paire(fr, anglaise));
    // Les matchs choisis de la copie : la Premier League, les coupes d’Europe (seulement des clubs français ici) et le PSG.
    expect(en.filter((p) => p.type === 'match-en').map((p) => p.cle)).toEqual([
      'everton-chelsea-2026-10-17', 'strasbourg-psg-2026-10-17', 'newcastle-aston-villa-2026-10-17', 'psg-barca-2026-10-20', 'lille-galatasaray-2026-10-21',
      'bruges-lens-2026-10-21', 'juventus-rennes-2026-10-22', 'sturm-graz-om-2026-10-22', 'monaco-fribourg-2026-10-22', 'hoffenheim-ol-2026-10-22',
      'aston-villa-man-city-2026-10-24', 'arsenal-everton-2026-10-24', 'chelsea-tottenham-2026-10-24', 'psg-ol-2026-10-25',
    ]);
    // Chaque page de match française a sa jumelle exactement quand son match est choisi ; aucune pour la Liga, la
    // Bundesliga, la Serie A ou la Ligue 1 sans le PSG.
    const competitionsChoisies = ['Premier League', 'Ligue des champions', 'Ligue Europa', 'Ligue Conférence'];
    for (const fr of site.pages.filter((p) => p.type === 'match')) {
      const choisi = competitionsChoisies.includes(fr.memoire.competition) || [fr.memoire.domicile.cle, fr.memoire.exterieur.cle].includes('psg');
      expect(site.pages.some((p) => p.chemin === `/en/matches/${fr.cle}/`), fr.chemin).toBe(choisi);
      expect(lienDeLangue(fr)?.[0] ?? null, fr.chemin).toBe(choisi ? `/en/matches/${fr.cle}/` : null);
    }
    // Sans vrai bar : la page le dit, avec l’heure ; aucun nombre de bars.
    const pl = pageDe(site, '/en/matches/everton-chelsea-2026-10-17/');
    expect(sceneDe(pl)).toContain('<p class="scene__verite">No Paris bar for this match yet.</p>');
    expect(pl.contenu).toContain('<h2 id="titre-premiers">No Paris bar for this match yet</h2>\n<p class="chap__intro">Baromatch is looking for its first bars in Paris.</p>');
    // Aucun titre ne promet un bar : « where to watch » et « Paris bars » attendent un vrai bar de Paris (le titre de /en/ est celui de
    // la page de Paris, comme en français).
    for (const p of en.filter((q) => q.chemin !== '/en/')) expect(`${p.titre} ${h1De(p)}`, p.chemin).not.toMatch(/where to watch|\bbars?\b/i);
    // The bars’ line: what is true before the app opens, and a link straight to the English page for bars (since 21 December 2026: it
    // said « The page for bars is in French. » and sent a pub owner to the French form, while /en/for-bars/ exists) ; right at its form,
    // since the link says « Suggest your bar » (22 December 2026).
    expect(pl.contenu).toContain('<h3>Run a bar in Paris?</h3>\n<ul class="sommaire">\n<li class="regarder-suite"><a href="/en/for-bars/#proposer">Suggest your bar</a></li>');
    for (const p of en.filter((q) => q.type === 'guide-en')) expect(p.contenu, p.chemin).toContain('<a href="/en/for-bars/#proposer"><small>Run a bar in Paris?</small> Suggest your bar</a>');
    // Aucun lien vers une page en français sans le dire (hreflang="fr") ; l’en-tête et le pied ont leur vérification, plus haut.
    for (const p of en) {
      const main = p.contenu.split('<main ')[1].split('</main>')[0];
      const versLeFrancais = [...main.matchAll(/<a [^>]*href="(\/[^"]*)"[^>]*>/g)].filter((m) => !/^\/(?:en\/|$)/.test(m[1]) && !/hreflang="fr"|type="text\/calendar"/.test(m[0]));
      expect(versLeFrancais.map((m) => m[0]), p.chemin).toEqual([]);
      expect(p.contenu, p.chemin).not.toContain('The page for bars is in French');
    }
    // L’action de la page, dès sa scène : le seul bouton ambre, vers la liste d’attente de la page (21 décembre 2026, A-5 / T7, D5).
    for (const p of en) {
      expect(sceneDe(p).match(/<a class="scene__bouton" href="#attente">Notify me<\/a>/g), p.chemin).toHaveLength(ecransDe(p));
      // Sur Paris, chaque numéro sans bar a en plus sa suite, du texte : la ville y mène d’une touche, et la ligne ne s’arrêtait à rien.
      const suites = p.contenu.match(/<a class="suite" href="#attente">No bar here yet\. Notify me<\/a>/g) ?? [];
      expect(suites, p.chemin).toHaveLength(p.chemin === '/en/' ? 20 : 0);
      expect(p.contenu.match(/href="#attente"/g), p.chemin).toHaveLength(ecransDe(p) + suites.length);
      expect(p.contenu.match(/<form class="attente" id="attente"/g), p.chemin).toHaveLength(1);
    }
    expect(pl.contenu).not.toContain('List your match nights');
    expect(sceneDe(pl)).toContain('Kick-off Saturday 17 October at 1:30 pm');
    expect(pl.contenu).toContain('That’s 12:30 pm in the UK.');
    for (const p of en) expect(texteVisible(p.contenu), p.chemin).not.toMatch(/\d+ (?:Paris bars?|bars? in Paris)/);
    expect(sceneDe(pageDe(site, '/en/'))).toContain('<p class="scene__verite">No Paris bar is on Baromatch yet.</p>');
    expect(pageDe(site, '/en/').contenu).toContain(TEXTES_EN.paris.sansBar);
    expect(sceneDe(pageDe(site, '/en/'))).not.toContain('est-allume');
    expect(pageDe(site, '/en/champions-league/').contenu).toContain('For now, Baromatch follows the French clubs only.');
  });

  test('un vrai bar de Paris montre le seul match de Premier League : la page le dit, et sa voisine dit « where to watch » ; un seul match, elle attend le second ; en français, un bar suffit', async () => {
    const site = await construireEnMemoire({ source: avecUnMatchDePremierLeague(['b-zinc']), maintenant: VENDREDI, racine, contenu });
    expect(pageDe(site, '/en/premier-league/').indexable).toBe(false);
    const en = pageDe(site, '/en/matches/arsenal-chelsea-2026-10-24/');
    const fr = pageDe(site, '/matchs/arsenal-chelsea-2026-10-24/');
    // En français, un seul bar ouvre la page (tests/un-seul-bar.spec.mjs) ; la page en anglais en attend deux, et rien ne relie une page ouverte à une fermée.
    expect([en.indexable, fr.indexable]).toEqual([false, true]);
    expect([hreflangs(en), hreflangs(fr)]).toEqual([[], []]);
    expect(sceneDe(en)).toContain('<time datetime="2026-10-24T16:00:00+02:00">Kick-off Saturday 24 October at 4:00 pm</time>');
    expect(en.contenu).toContain('That’s 3:00 pm in the UK.');
    // La page de la compétition : son affiche sous son jour, avec ses bars dessous ; au premier écran, le jour, l’heure de Paris et le match.
    const guide = pageDe(site, '/en/premier-league/');
    const affiche = guide.contenu.match(/<a class="affiches__match regarder-matchs__match" href="([^"]+)">([\s\S]*?)<\/a>/);
    expect([affiche[1], affiche[2].match(/<small>(.*)<\/small>/)[1].replace(/<[^>]+>/g, '')]).toEqual(['/en/matches/arsenal-chelsea-2026-10-24/', '1 bar in Paris']);
    expect(guide.contenu).toContain('<h3 class="regarder-jour date"><span>Saturday</span> <b>24</b> <span>October</span></h3>');
    expect(texteVisible(`<body>${sceneDe(guide)}`)).toContain('Saturday 24 October: 1 match, Paris time, one hour ahead of the UK Day Paris time Match Saturday 24 October Sat 24 4:00 pm Arsenal v Chelsea Any Premier League matches tonight? Nothing on.');
    // Deux clubs connus sur vingt : la page dit que sa liste n’a peut-être pas tout.
    expect(guide.contenu).toContain('This is Baromatch’s calendar: it may not have every Premier League fixture.');
    // Avec un bar comme sans, cette page dit les horaires, en tête et dans son titre ; le bar, sa voisine (coin-en-page.mjs), et sa ligne y mène.
    expect(sceneDe(guide)).toContain('<p class="scene__fait"><a href="/en/premier-league/pubs-in-paris/">1 bar in Paris is showing at least one of these matches</a></p>');
    expect([h1De(guide), guide.titre]).toEqual(['Premier League, the next match', 'Next Premier League match: kick-off time in Paris']);
    const coin = pageDe(site, '/en/premier-league/pubs-in-paris/');
    expect(coin.titre).toBe('Where to watch the Premier League in Paris — Baromatch');
    expect(texteVisible(`<body>${sceneDe(coin)}`)).toContain('Le Zinc des Amis');
  });

  test('deux vrais bars de Paris le montrent : la page du match indexable, hreflang dans les deux sens', async () => {
    const site = await construireEnMemoire({ source: avecUnMatchDePremierLeague(['b-zinc', 'b-comptoir']), maintenant: VENDREDI, racine, contenu });
    const en = pageDe(site, '/en/matches/arsenal-chelsea-2026-10-24/');
    const fr = pageDe(site, '/matchs/arsenal-chelsea-2026-10-24/');
    expect([en.indexable, fr.indexable]).toEqual([true, true]);
    expect(hreflangs(en)).toEqual(paire(fr.chemin, en.chemin));
    expect(hreflangs(fr)).toEqual(paire(fr.chemin, en.chemin));
    expect(graphe(en).find((n) => n['@type'] === 'BreadcrumbList').itemListElement[2]).toEqual({ '@type': 'ListItem', position: 3, name: 'Premier League', item: `${ORIGINE}/en/premier-league/` });
  });

  test('Paris seulement : un bar de Lyon qui montre un match de Premier League ne rend rien indexable en anglais', async () => {
    const site = await construireEnMemoire({ source: avecUnMatchDePremierLeague(['b-gones', 'b-coin']), maintenant: VENDREDI, racine, contenu });
    expect(pageDe(site, '/matchs/arsenal-chelsea-2026-10-24/').indexable).toBe(true);
    expect(pageDe(site, '/en/matches/arsenal-chelsea-2026-10-24/').indexable).toBe(false);
    expect(pageDe(site, '/en/premier-league/').indexable).toBe(false);
    expect(hreflangs(pageDe(site, '/matchs/arsenal-chelsea-2026-10-24/'))).toEqual([]);
  });

  test('un match européen sans club français dans les données : la page ne dit plus qu’elle suit les clubs français, mais que des matchs y manquent peut-être', async () => {
    const source = scenarioModifie((brut) => ({
      ...brut,
      matches: [...brut.matches, {
        id: 'm-real-bayern', startAt: '2026-10-27T20:00:00.000Z', league: 'UEFA Champions League', homeTeam: 'Real Madrid CF', awayTeam: 'FC Bayern München',
        homeClub: { slug: 'real-madrid-cf', canonicalName: 'Real Madrid CF' }, awayClub: { slug: 'fc-bayern-munchen', canonicalName: 'FC Bayern München' },
      }],
    }));
    const site = await construireEnMemoire({ source, maintenant: VENDREDI, racine, contenu });
    const ldc = pageDe(site, '/en/champions-league/');
    expect(ldc.contenu).toContain('This is Baromatch’s calendar: it may not have every Champions League fixture. <span data-nosnippet>Kick-off times as of Friday 23 October 2026.</span></p>');
    expect(ldc.contenu).not.toContain('follows the French clubs');
    expect(site.pages.some((p) => p.chemin === '/en/matches/real-madrid-bayern-2026-10-27/')).toBe(true);
  });

  test('une jumelle française refusée : la page en anglais n’a ni lien vers elle, ni hreflang, ni son image', async () => {
    // Un texte fixe des pages de matchs que le contrôle refuse : chaque page de match en français est refusée.
    const refuse = { ...contenu, textes: { ...contenu.textes, match: { ...contenu.textes.match, titreBars: 'Où le regarder !' } } };
    const site = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: refuse, images: true });
    expect(site.refusees.map((p) => p.chemin)).toContain('/matchs/psg-barca-2026-10-24/');
    const en = pageDe(site, '/en/matches/psg-barca-2026-10-24/');
    expect(en.indexable).toBe(true);
    expect(hreflangs(en)).toEqual([]);
    expect(lienDeLangue(en)).toBeNull();
    expect(meta(en.contenu, 'og:image')).toEqual([IMAGE_DU_SITE]);
    expect(controlerLaPage(en)).toEqual([]);
    // La page de Paris, elle, passe : /en/ garde ses liens.
    expect(hreflangs(pageDe(site, '/en/'))).toEqual(paire('/regarder-le-match/paris/', '/en/'));
  });
});

test.describe('le contrôle et l’écriture', () => {
  test('le contrôle refuse une page en anglais qui parle de boire, qui se dit en français, ou un hreflang en noindex', async () => {
    const site = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu });
    const en = pageDe(site, '/en/matches/psg-ol-2026-10-25/');
    expect(controlerLaPage(en)).toEqual([]);
    const avec = (remplacer, p = en) => controlerLaPage({ ...p, contenu: remplacer(p.contenu) }).join('\n');
    for (const mot of ['Pints from 6 pm.', 'Cold beers on tap.', 'Two drinks for one.', 'Happy hour before kick-off.']) {
      expect(avec((h) => h.replace('</main>', `<p>${mot}</p></main>`)), mot).toMatch(/un mot de boisson sur une page en anglais/);
    }
    // Un nom de bar est le sien : « The Beer Garden » ne refuse rien.
    expect(controlerLaPage({ ...en, contenu: en.contenu.replace('</main>', '<p>The Beer Garden</p></main>') }, { motsDesBars: ['The Beer Garden'] })).toEqual([]);
    // La même phrase sur une page en français n’est pas jugée par cette liste-là.
    const fr = pageDe(site, '/matchs/psg-ol-2026-10-25/');
    expect(avec((h) => h.replace('</main>', '<p>Drinks</p></main>'), fr)).not.toMatch(/boisson/);
    expect(avec((h) => h.replace('<html lang="en" class="jour">', '<html lang="fr" class="jour">'))).toMatch(/<html lang="en" class="jour"> attendu en tête/);
    // Une page sans le jour (la classe jour de sa balise html) : refusée aussi, en anglais comme en français.
    expect(avec((h) => h.replace('<html lang="en" class="jour">', '<html lang="en">'))).toMatch(/<html lang="en" class="jour"> attendu en tête/);
    expect(avec((h) => h.replace('<html lang="fr" class="jour">', '<html lang="fr">'), fr)).toMatch(/<html lang="fr" class="jour"> attendu en tête/);
    // hreflang sur une page en noindex : refusé, en anglais comme en français.
    const sansLien = en.contenu.replace(/<p class="regarder-langue">.*<\/p>\n/, '');
    expect(sansLien).not.toBe(en.contenu);
    const lie = avecLesLangues(sansLien, { autre: { chemin: fr.chemin, langue: 'fr', texte: 'Version française' }, alternatives: [{ hreflang: 'fr', chemin: fr.chemin }, { hreflang: 'en', chemin: en.chemin }] });
    expect(controlerLaPage({ ...en, contenu: lie }).join()).toMatch(/hreflang sur une page en noindex/);
    const jumelle = pageDe(site, '/matchs/psg-barca-2026-10-24/');
    expect(hreflangs(jumelle)).toHaveLength(3);
    expect(controlerLaPage({ ...jumelle, indexable: false, contenu: jumelle.contenu.replace('max-image-preview:large', 'noindex') }).join()).toMatch(/hreflang sur une page en noindex/);
    // Un gabarit qui perdrait l’adresse canonique : les liens de langue ne se posent pas en silence.
    expect(() => avecLesLangues('<html></html>', { autre: { chemin: '/', langue: 'fr', texte: 'x' } })).toThrow(/gabarit/);
  });

  test('un texte faux sur chaque page en anglais (leur gabarit commun) : toutes refusées, le passage s’arrête sans rien écrire', async () => {
    const sortie = dossierVide();
    await construire({ source: `scenario:${SCENARIO}`, sortie, maintenant: VENDREDI, racine, contenu, rendu: null });
    const etatAvant = readFileSync(path.join(sortie, 'regarder-le-match', 'etat.json'), 'utf8');
    const faux = { ...contenu, anglais: { ...TEXTES_EN, appli: { ...TEXTES_EN.appli, fermee: 'Free !' } } };
    await expect(construire({ source: `scenario:${SCENARIO}`, sortie, maintenant: VENDREDI + 3_600_000, racine, contenu: faux, rendu: null })).rejects.toThrow(/Pages refusées, rien n’est écrit/);
    expect(readFileSync(path.join(sortie, 'regarder-le-match', 'etat.json'), 'utf8')).toBe(etatAvant);
  });

  test('la liste blanche : en/ et ses pages, rien d’autre ; le plan du site les remplace sans les doubler', () => {
    for (const permis of ['en/index.html', 'en/premier-league/index.html', 'en/matches/psg-ol-2026-10-25/index.html']) expect(estPermis(permis), permis).toBe(true);
    for (const refuse of ['en/partage.jpg', 'en/partage.png', 'en/matches/x/badge.svg', 'en/x.html', 'en/../index.html', 'en/Matches/x/index.html', 'english/index.html']) expect(estPermis(refuse), refuse).toBe(false);
    const ancien = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://baromatch.fr/</loc><lastmod>2026-10-19</lastmod></url>\n  <url><loc>https://baromatch.fr/en/</loc><lastmod>2026-10-20</lastmod></url>\n</urlset>\n';
    const plan = nouveauPlan(ancien, { pages: { '/en/': { indexable: true, change: '2026-10-23' }, '/en/premier-league/': { indexable: false, change: '2026-10-23' } } });
    expect(plan).toBe('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://baromatch.fr/</loc><lastmod>2026-10-19</lastmod></url>\n  <url><loc>https://baromatch.fr/en/</loc><lastmod>2026-10-23</lastmod></url>\n</urlset>\n');
  });

  test('d’un passage à l’autre : indexables dans le plan du site et IndexNow, puis le match passé, puis effacé avec sa jumelle', async () => {
    const sortie = dossierVide();
    const passer = (maintenant, options = {}) => construire({ source: `scenario:${SCENARIO}`, sortie, maintenant: Date.parse(maintenant), racine, contenu, rendu: null, ...options });
    const lire = (relatif) => readFileSync(path.join(sortie, relatif), 'utf8');
    const etat = () => JSON.parse(lire('regarder-le-match/etat.json'));
    const premier = await passer('2026-10-23T08:00:00Z');
    const plan = lire('sitemap.xml');
    for (const chemin of ['/en/', '/en/matches/psg-barca-2026-10-24/']) {
      expect(plan, chemin).toContain(`<loc>${ORIGINE}${chemin}</loc>`);
      expect(premier.changees, chemin).toContain(`${ORIGINE}${chemin}`);
    }
    for (const chemin of ['/en/premier-league/', '/en/champions-league/', '/en/matches/psg-ol-2026-10-25/']) expect(plan, chemin).not.toContain(`<loc>${ORIGINE}${chemin}</loc>`);
    expect(etat().pages['/en/matches/psg-barca-2026-10-24/']).toMatchObject({ type: 'match-en', cle: 'psg-barca-2026-10-24', indexable: true, bars: ['b-comptoir', 'b-zinc'] });
    expect(etat().pages['/en/']).toMatchObject({ type: 'guide-en', cle: 'paris', indexable: true });
    expect(existsSync(path.join(sortie, 'en', 'index.html'))).toBe(true);

    // Le lundi 26 : le match est passé. Les deux pages le disent, sans score, en noindex, sans hreflang ; IndexNow le sait.
    const lundi = await passer('2026-10-26T08:00:00Z');
    const en = lire('en/matches/psg-barca-2026-10-24/index.html');
    expect(en).toContain('<h2 id="titre-passe">This match has been played</h2>');
    expect(en).toContain('<meta name="robots" content="noindex">');
    expect(en).not.toContain('hreflang="x-default"');
    expect(en).toContain('<p class="regarder-langue"><a href="/matchs/psg-barca-2026-10-24/" hreflang="fr" lang="fr">Français</a></p>');
    // « Notify me » mène à la liste d’attente de la page, en anglais, même une fois le match joué.
    expect(en).toContain('<a class="scene__bouton" href="#attente">Notify me</a>');
    expect(en.match(/<form class="attente" id="attente"/g)).toHaveLength(1);
    // Il reste son sous-bock, daté, sans score ; et le prochain match d’un des deux clubs, sur la table et sur le papier.
    expect(en).toContain('<section class="scene scene--match scene--souvenir">');
    expect(en).toMatch(/<text class="sb__heure sb__date"[^>]*>24 Oct 2026<\/text>/);
    expect(en).toContain('<a class="plateau__suivant" href="/en/matches/le-havre-psg-2026-10-30/">');
    expect(lignesDe(en)).toEqual([{ adresse: '/en/matches/le-havre-psg-2026-10-30/', texte: 'Friday 30 October · Friday 30 October Le Havre v PSG 7:00 pm · Ligue 1' }]);
    expect(lire('matchs/psg-barca-2026-10-24/index.html')).not.toContain('hreflang="x-default"');
    expect(lundi.changees).toEqual(expect.arrayContaining([`${ORIGINE}/en/matches/psg-barca-2026-10-24/`, `${ORIGINE}/matchs/psg-barca-2026-10-24/`]));
    expect(lire('sitemap.xml')).not.toContain('psg-barca');

    // Plus de 30 jours après le match : les deux pages sont effacées, comme leur entrée dans l’état.
    await passer('2026-11-24T08:00:00Z');
    expect(existsSync(path.join(sortie, 'en', 'matches', 'psg-barca-2026-10-24'))).toBe(false);
    expect(existsSync(path.join(sortie, 'matchs', 'psg-barca-2026-10-24'))).toBe(false);
    expect(Object.keys(etat().pages).filter((c) => c.includes('psg-barca'))).toEqual([]);
    // Les guides restent.
    expect(existsSync(path.join(sortie, 'en', 'premier-league', 'index.html'))).toBe(true);
  });

  test('la page de la Premier League : indexable dès 2 matchs à venir, avec ou sans bar ; ensuite un creux ne la ferme pas, ni sa jumelle, ni un club de la liste', async () => {
    const sortie = dossierVide();
    // Arsenal – Chelsea le samedi 24 à 16:00, qu’un bar de Paris montre ; Everton – Fulham le mardi 27, sans bar.
    const deux = JSON.parse(readFileSync(avecUnMatchDePremierLeague(['b-zinc']).replace('scenario:', ''), 'utf8'));
    deux.matches.push({
      id: 'm-everton-fulham', startAt: '2026-10-27T20:00:00.000Z', league: 'Premier League', homeTeam: 'Everton FC', awayTeam: 'Fulham FC',
      homeClub: { slug: 'everton-fc', canonicalName: 'Everton FC' }, awayClub: { slug: 'fulham-fc', canonicalName: 'Fulham FC' },
    });
    const source = scenarioModifie(() => deux);
    const passer = (maintenant) => construire({ source, sortie, maintenant: Date.parse(maintenant), racine, contenu, rendu: null });
    const pages = ['/en/premier-league/', '/matchs/competition/premier-league/', '/matchs/club/psg/'];
    const plan = () => readFileSync(path.join(sortie, 'sitemap.xml'), 'utf8');
    const lire = (chemin) => readFileSync(path.join(sortie, chemin, 'index.html'), 'utf8');
    const ouvertes = (chemins = pages) => { const etat = JSON.parse(readFileSync(path.join(sortie, 'regarder-le-match', 'etat.json'), 'utf8')); return chemins.map((chemin) => etat.pages[chemin].indexable); };
    const premier = await passer('2026-10-23T08:00:00Z');
    expect(ouvertes()).toEqual([true, true, true]);
    for (const chemin of pages) { expect(plan()).toContain(`<loc>${ORIGINE}${chemin}</loc>`); expect(premier.changees).toContain(`${ORIGINE}${chemin}`); }
    // Le lundi 26 : Arsenal – Chelsea est joué, il reste un match. Une page que Google a déjà ne se ferme pas pour si peu.
    await passer('2026-10-26T08:00:00Z');
    expect(ouvertes()).toEqual([true, true, true]);
    expect(lire('en/premier-league')).toContain('For now, no Paris bar on Baromatch has listed an upcoming Premier League match.');
    expect(lire('en/premier-league')).not.toContain('Le Zinc des Amis');
    // Dix jours sans un match annoncé : les pages restent ouvertes, l’anglaise et la française toujours liées, et elles disent que les prochains
    // ne sont pas encore au programme.
    await passer('2026-11-06T08:00:00Z');
    expect(ouvertes()).toEqual([true, true, true]);
    for (const chemin of pages) {
      expect(plan(), chemin).toContain(`<loc>${ORIGINE}${chemin}</loc>`);
      expect(lire(chemin), chemin).toContain('<meta name="robots" content="max-image-preview:large">');
    }
    expect(lire('en/premier-league')).toContain('hreflang="x-default"');
    expect(lire('en/premier-league')).toContain('No Premier League match in Baromatch’s calendar for now. The next ones show up here as soon as they are in.');
    expect(lire('matchs/competition/premier-league')).toContain('Les prochains arrivent ici dès qu’ils sont annoncés.');
    // Une page qui n’a jamais été ouverte ne profite pas de la règle : avec un seul match à venir, elle attend toujours le deuxième.
    expect(ouvertes(['/matchs/club/lille/', '/matchs/competition/ligue-europa/'])).toEqual([false, false]);
    // Plus de 45 jours après son dernier match (Everton – Fulham, le 27 octobre), la page sort de l’index et du plan du site, et IndexNow le sait ;
    // celle du PSG, qui a joué le 20 novembre, reste ouverte sans un match au programme, jusqu’au 4 janvier.
    const fermees = await passer('2026-12-12T08:00:00Z');
    expect(ouvertes()).toEqual([false, false, true]);
    for (const chemin of pages.slice(0, 2)) { expect(plan()).not.toContain(`<loc>${ORIGINE}${chemin}</loc>`); expect(fermees.changees).toContain(`${ORIGINE}${chemin}`); }
    expect(lire('matchs/club/psg')).toContain('Les prochains arrivent ici dès qu’ils sont annoncés.');
    await passer('2027-01-06T08:00:00Z');
    expect(ouvertes()).toEqual([false, false, false]);
  });

  test('un match retiré du programme : « no longer in the calendar », en noindex, comme sa jumelle', async () => {
    const sortie = dossierVide();
    await construire({ source: `scenario:${SCENARIO}`, sortie, maintenant: VENDREDI, racine, contenu, rendu: null });
    const sansBarca = scenarioModifie((brut) => ({ ...brut, matches: brut.matches.filter((m) => !m.id.startsWith('m-psg-barca')), matchNights: brut.matchNights.filter((n) => !n.match.id.startsWith('m-psg-barca')) }));
    const resultat = await construire({ source: sansBarca, sortie, maintenant: VENDREDI + 3_600_000, racine, contenu, rendu: null });
    const en = resultat.fichiers.find((f) => f.chemin === '/en/matches/psg-barca-2026-10-24/');
    expect(en.indexable).toBe(false);
    expect(en.contenu).toContain('<h2 id="titre-passe">This match is no longer in the calendar</h2>');
    expect(en.contenu).not.toMatch(/Le Zinc|Comptoir/);
    expect(resultat.changees).toContain(`${ORIGINE}/en/matches/psg-barca-2026-10-24/`);
  });
});

test.describe('les textes en anglais', () => {
  test('l’heure de Paris, écrite à l’anglaise', () => {
    expect(heureALAnglaise(Date.parse('2026-10-24T19:00:00Z'))).toBe('9:00 pm');
    expect(heureALAnglaise(Date.parse('2026-10-24T10:30:00Z'))).toBe('12:30 pm');
    expect(heureALAnglaise(Date.parse('2026-10-24T22:05:00Z'))).toBe('12:05 am');
    expect(heureALAnglaise(Date.parse('2026-10-24T19:00:00Z'), 'Europe/London')).toBe('8:00 pm');
    expect(jourEntierALAnglaise(Date.parse('2026-11-01T12:00:00Z'))).toBe('Sunday 1 November');
    expect(quandALAnglaise({ debut: Date.parse('2026-10-31T19:00:00Z'), heureConfirmee: false })).toBe('Sat 31 Oct, kick-off time to be confirmed');
  });

  test('en.json : ni « ! », ni mot de boisson, ni « score » ou « places », ni espace avant « : », et un calendrier incomplet dit comme tel', () => {
    const textes = JSON.parse(readFileSync(path.join(racine, 'generateur', 'contenu', 'en.json'), 'utf8'));
    const { _lisezMoi: _, ...affiches } = textes;
    // La question à poser au comptoir reste en français, avec ses espaces.
    const tout = JSON.stringify(affiches).replace(JSON.stringify(textes.competition.journee.ou.phrase), '""').replace(JSON.stringify(textes.competition._lisezMoi), '""');
    expect(textes.competition.journee.ou.phrase).toBe(TEXTES_SUIVRE.journee.ou.phrase);
    expect(tout).not.toContain('!');
    expect(tout).not.toMatch(BOISSONS_EN_ANGLAIS);
    expect(tout).not.toMatch(/\bscores?\b|\bplaces\b|every match|all (?:the )?matches/i);
    expect(tout.match(/.{20} [?:;]/g)).toBeNull();
    expect(textes.competition.journee.incomplete).toBe('This is Baromatch’s calendar: it may not have every {competition} fixture.');
    expect(textes.competition.journee.partielle).toBe('For now, Baromatch follows the French clubs only.');
    // Les mêmes clés que sa jumelle : un texte ajouté d’un côté manque à l’autre.
    // (Les noms entiers des clubs sont ceux de chaque langue : « Barcelone » ici, « Barcelona » partout là-bas.)
    const cles = (texte, avant = '') => Object.entries(texte).filter(([cle]) => !cle.startsWith('_') && cle !== 'nomsEntiers').flatMap(([cle, valeur]) => (valeur && typeof valeur === 'object' && !Array.isArray(valeur) ? cles(valeur, `${avant}${cle}.`) : [`${avant}${cle}`]));
    const [fr, en] = [cles(TEXTES_SUIVRE.journee), cles(textes.competition.journee)];
    // Ce que l’une dit et l’autre non : la reprise d’un championnat après sa trêve, le jour du relevé et la page de Paris, arrondissement par
    // arrondissement ; le titre et la description d’une page sans match à venir ; l’heure du Royaume-Uni un jour de match, et la règle anglaise du samedi 15 h. Et les mots du titre, au-dessus du nom en français,
    // dessous en anglais. Et tout ce qui dit un tour de coupe, ou une liste à qui il manque des matchs de ce tour : la Coupe de France n’a pas de page
    // en anglais.
    const duneCoupe = ['coupe.lien', 'titres.tour.weekEnd', 'titres.tour.semaine', 'titres.tour.prochains', 'titres.tour.un', 'descriptions.tour', 'surTous', 'deNotreListe', 'tourIncomplet', 'clubs.amateurs'];
    expect(fr.filter((cle) => !en.includes(cle) && !duneCoupe.includes(cle))).toEqual(['devant.reprise', 'devant.prochains', 'devant.un', 'aJour', 'attendu.titre', 'attendu.description', 'titre.reprise', 'descriptions.reprise', 'ou.parArrondissement']);
    expect(duneCoupe.filter((cle) => !fr.includes(cle) || en.includes(cle))).toEqual([]);
    expect(en.filter((cle) => !fr.includes(cle))).toEqual(['moment.reprise', 'moment.prochains', 'moment.un', 'heureDIci', 'ou.regle', 'ou.regleSuite']);
    expect(Object.keys(textes.selection).sort()).toEqual(['Ligue Conférence', 'Ligue Europa', 'Ligue des champions', 'Premier League']);
    expect(textes.clubsSuivis).toEqual(['psg']);
    // Les bars du scénario publiés : le test ne dépend pas de la liste du dépôt, vide aujourd’hui.
    expect(PUBLIES_DU_SCENARIO).toEqual(expect.arrayContaining(['b-zinc', 'b-comptoir']));
    // Vingt arrondissements, chacun avec ce qu’on trouve autour ; jamais un bar ni une promesse.
    expect(textes.numeros).toHaveLength(20);
    expect(new Set(textes.numeros).size).toBe(20);
    expect(textes.numeros.join(' ')).not.toMatch(/\bbars?\b|\bpub\b|best|watch/i);
  });

  test('les clubs sous le nom qu’un Anglais leur donne : « Man City », « PSG » ; jamais « Séville » ni « Naples »', () => {
    const { clubs } = chargerLeContenu(racine);
    // Les noms d’en.json : une clé de club (celle de l’adresse d’un match), un nom que la police de la page sait écrire.
    for (const [cle, nomDit] of Object.entries(TEXTES_EN.noms)) expect([slug(cle), /^[\u0020-\u00FF]+$/.test(nomDit)], cle).toEqual([cle, true]);
    const nom = (cle, nomDesDonnees) => nomAnglais({ cle, nom: nomDesDonnees, court: clubs[cle]?.court ?? nomDesDonnees });
    expect([['psg', 'Paris Saint-Germain'], ['om', 'Olympique de Marseille'], ['man-city', 'Manchester City'], ['seville', 'Sevilla FC'], ['naples', 'SSC Napoli'], ['barca', 'FC Barcelona'],
      ['rennes', 'Stade Rennais FC'], ['brest', 'Stade Brestois 29'], ['arsenal', 'Arsenal FC']].map(([cle, n]) => nom(cle, n)))
      .toEqual(['PSG', 'Marseille', 'Man City', 'Sevilla', 'Napoli', 'Barcelona', 'Rennes', 'Brest', 'Arsenal']);
    // Un nom français ajouté demain à clubs.json cède de lui-même au nom des données (« Vérone », « Hellas Verona »).
    expect(nomAnglais({ cle: 'hellas-verona', nom: 'Hellas Verona FC', court: 'Vérone' })).toBe('Hellas Verona');
    // Comme les journaux anglais : sans les signes que la police de la page n’a pas (« Š », « ł » : 26 Ko de plus pour deux noms).
    expect(nomAnglais({ cle: 'x', nom: 'ŠK Białystok', court: 'ŠK Białystok' })).toBe('SK Bialystok');
    expect(nomAnglais({ cle: 'x', nom: 'Fenerbahçe SK', court: 'Fenerbahçe' })).toBe('Fenerbahçe');
    // Chaque club que clubs.json nomme : son nom anglais est dans en.json, ou chacun de ses mots vient des données.
    for (const [cle, { court, slugs }] of Object.entries(clubs).filter(([c]) => !c.startsWith('_') && !TEXTES_EN.noms[c])) {
      const mots = slug(nomAnglais({ cle, nom: slugs[0].split('-').join(' '), court })).split('-');
      expect(mots.filter((mot) => !slugs[0].split('-').some((m) => m.startsWith(mot))), cle).toEqual([]);
    }
  });

  test('un numéro d’arrondissement à l’anglaise : 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 20th', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 20].map((n) => `${n}${VOIX.en.rang(n)}`)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '20th']);
  });

  test('les noms de compétitions reçus en anglais ou en français mènent aux mêmes pages', async () => {
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    // Le scénario a le même match sous « Ligue des champions » et « UEFA Champions League » : une seule page, en anglais aussi.
    expect(brut.matches.filter((m) => m.id.startsWith('m-psg-barca')).map((m) => m.league).sort()).toEqual(['Ligue des champions', 'UEFA Champions League']);
    const site = await construireEnMemoire({ brut, maintenant: VENDREDI, racine, contenu });
    expect(anglaises(site).filter((p) => p.chemin.includes('psg-barca')).map((p) => p.chemin)).toEqual(['/en/matches/psg-barca-2026-10-24/']);
  });
});

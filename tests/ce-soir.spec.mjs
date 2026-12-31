// La page « Ce soir » (/ce-soir/), écrite par le générateur à chaque passage, sans navigateur : les matchs de ce soir à
// l’heure de Paris et, pour chacun, les vrais bars publiés qui le diffusent, avec leurs places seulement quand l’appli
// est ouverte et que les listes publiques les donnent. Indexable dès qu’un vrai bar publié est sur le site, même un soir
// sans bar (elle le dit, et montre les prochains soirs au bar) ; et sans aucun vrai bar tant qu’elle a trois matchs à montrer dans les
// quatorze jours (23 décembre 2026) : un soir sans match la garde ouverte, la trêve d’été la ferme. Son titre et sa description restent
// vrais des jours après que Google les a lus : jamais un jour, une heure, ni ce qu’il en est de ce soir (sansErreur le vérifie à chaque
// page de ce fichier). Elle montre toujours les matchs du soir et les suivants, les villes et la liste d’attente : jamais vide, jamais un
// bar qu’elle n’a pas.
// Mise en scène (dessin B, accepté par le propriétaire le 30 décembre 2026 ; soir.css) : l’affiche d’un match et, contre elle, ce qu’on dit à un
// bar au téléphone, ou le vrai bar qui le passe ; dessous, les matchs du soir, qu’on touche (tests/ce-soir-a-toucher.spec.mjs les touche, au
// premier écran d’un téléphone). Ici, ce que la page dit, soir après soir.
// Le scénario inventé (tests/donnees/scenario.json) et la copie réduite des listes publiques (tests/donnees/capture),
// lus à l’heure qu’on leur donne.
import { test, expect } from '@playwright/test';
import { blocDeLaSemaine, matchsDeLAccueil, MATCHS_DE_L_ACCUEIL } from '../generateur/accueil.mjs';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { sansInsignes } from './outils/insignes.mjs';
import { contenuDuScenario, PUBLIES_DU_SCENARIO, renduDesTests } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { construire } from '../generateur/construire.mjs';
import { estPermis } from '../generateur/etat.mjs';
import { ARRONDISSEMENTS_POUR_LE_PLAN, ET_APRES, LIGNES_LONGUES_AU_PLUS, RANGEES_A_TOUCHER } from '../generateur/ce-soir.mjs';
import { programmeIndexable } from '../generateur/pages.mjs';
import { jourDeParis } from '../generateur/heure.mjs';
import { finDuMatch } from '../generateur/scene.mjs';
import { controlerLaPage, texteVisible } from '../generateur/controle.mjs';
import { insecables } from '../generateur/gabarits.mjs';
import { blocsDe, chargerLeVocabulaire, validerLaPage } from '../generateur/validateur.mjs';

const SCENARIO = path.join(racine, 'tests', 'donnees', 'scenario.json');
const CAPTURE = path.join(racine, 'tests', 'donnees', 'capture');
const CHEMIN = '/ce-soir/';
// Le vendredi 23 octobre 2026, 10 h à Paris : Brest – Nice à 20 h 45, diffusé par un vrai bar publié (Lyon).
const VENDREDI = '2026-10-23T08:00:00Z';
// L’enregistrement de la copie des listes publiques : le jeudi 15 octobre, 21 h 44 à Paris, aucun match ce soir-là.
const ENREGISTREMENT = '2026-10-15T19:44:29Z';
const contenu = contenuDuScenario();
const ouverte = { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: '' } } };
// Le contenu du dépôt tel quel : bars-publies.json est vide, aucun vrai bar n’est publié.
const sansBarPublie = chargerLeContenu(racine);

const dossiers = [];
const dossierVide = () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'ce-soir-'));
  dossiers.push(dossier);
  return dossier;
};
test.afterAll(() => { for (const dossier of dossiers) rmSync(dossier, { recursive: true, force: true }); });

// Le scénario retouché (des places, un match de plus…), écrit dans un dossier temporaire.
const scenarioModifie = (modifier) => {
  const fichier = path.join(dossierVide(), 'scenario.json');
  writeFileSync(fichier, JSON.stringify(modifier(JSON.parse(readFileSync(SCENARIO, 'utf8')))));
  return `scenario:${fichier}`;
};

const ceSoir = async ({ source = `scenario:${SCENARIO}`, maintenant = VENDREDI, avec = contenu } = {}) => {
  const site = await construireEnMemoire({ source, maintenant: Date.parse(maintenant), racine, contenu: avec });
  const p = site.pages.find((x) => x.chemin === CHEMIN);
  expect(p, `${CHEMIN} à ${maintenant}`).toBeTruthy();
  return { ...p, site };
};
const NOEUDS = (valeur) => (Array.isArray(valeur) ? valeur.flatMap(NOEUDS)
  : valeur && typeof valeur === 'object' ? [valeur, ...Object.values(valeur).flatMap(NOEUDS)] : []);
const deType = (p, type) => NOEUDS(blocsDe(p.contenu).flatMap((bloc) => bloc['@graph'])).filter((n) => [].concat(n['@type'] ?? []).includes(type));
const robotsDe = (p) => p.contenu.match(/<meta name="robots" content="([^"]*)">/)[1];
const titreDe = (p) => p.contenu.match(/<title>([^<]*)<\/title>/)[1];
const sectionDe = (p, id) => {
  const debut = p.contenu.indexOf(`id="${id}"`);
  expect(debut, `section #${id}`).toBeGreaterThan(-1);
  return p.contenu.slice(debut, p.contenu.indexOf('</section>', debut));
};
// Le texte d’un morceau de page, comme un lecteur d’écran le lit : les mots cachés à l’œil y sont, les dessins n’y sont pas.
const lu = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
const premierDe = (html, motif) => { const t = html.match(motif); expect(t, String(motif)).toBeTruthy(); return lu(t[1]); };
const sceneDe = (p) => p.contenu.match(/<section class="scene scene--soir(?: j0)?">[\s\S]*?<\/section>/)[0];
const titreDeLaScene = (p) => { expect(p.contenu.match(/<h1\b/g)).toHaveLength(1); return premierDe(sceneDe(p), /<h1[^>]*>([\s\S]*?)<\/h1>/); };
const quandDe = (p) => premierDe(sceneDe(p), /<p class="scene__quand page">([\s\S]*?)<\/p>/);
const phraseDe = (p) => premierDe(sceneDe(p), /<p class="scene__phrase">([\s\S]*?)<\/p>/);
const sansPhrase = (p) => !sceneDe(p).includes('class="scene__phrase"');
const boutonDe = (p) => { const [, cible, mots] = sceneDe(p).match(/<a class="scene__bouton" href="([^"]+)">([^<]+)<\/a>/) ?? []; return cible ? [mots, cible] : null; };
// Les matchs de la scène, dans l’ordre de la page : où mène l’affiche, ce qu’elle dit, son autocollant (« Commencé », et jusqu’à quand) ; ce qui est
// écrit contre elle (ce qu’on dit à un bar, ou le vrai bar, et son adresse sur le site) ; s’il est ouvert d’avance. Une affiche garde ses deux couleurs.
const affichesDe = (p) => [...sceneDe(p).matchAll(/(<input class="m\d+"[^>]*>)?(?:<label [\s\S]*?<\/label>\n)?<div class="vue">\n<div class="affiche">([\s\S]*?)<\/div>\n<(a|div) class="papier[^"]*"(?: href="([^"]+)")?>([\s\S]*?)<\/\3>\n<\/div>/g)].map(([, bouton, affiche, , bar, papier]) => ({
  adresse: affiche.match(/^<a href="([^"]+)">/)?.[1] ?? null,
  dit: premierDe(affiche, /<span class="belle__noms">([\s\S]*?)<\/span><\/span>(?: <span class="affiche__pastille"|<\/a>|$)/),
  colle: affiche.match(/<span class="affiche__pastille"><span(?: data-jusqua="[^"]+" data-sinon="[^"]+")?>([^<]+)<\/span><\/span>/)?.[1] ?? null,
  contre: lu(papier.replace('</small>', ' ')),
  bar: bar ?? null,
  ouvert: !bouton || bouton.includes(' checked'),
}));
// L’heure écrite devant ses matchs, une fois par coup d’envoi, et « Commencé » une fois passée.
const heuresDe = (p) => [...sceneDe(p).matchAll(/<p class="choix__quand"[^>]*>([\s\S]*?)<\/p>/g)].map(([, x]) => lu(x));
const aDire = (match, quand = '') => `« Vous passez ${match}${quand}, avec le son ? »`;
// Une fois tout commencé, sous le jour : la petite affiche du prochain coup d’envoi, sa phrase et sa page.
const suivantDe = (p) => { const [, adresse, dedans] = sceneDe(p).match(/<a class="scene__suivant" href="([^"]+)">([\s\S]*?)<\/a>/) ?? []; return adresse ? [lu(dedans.replace(/<span class="scene__mini" aria-hidden="true">[\s\S]*<\/span><\/span> (?=<span>)/, '')), adresse] : null; };
// Ce que la page dira d’elle-même, l’heure venue (places.js).
const sinonDe = (p) => [...p.contenu.matchAll(/data-sinon="([^"]+)"/g)].map(([, x]) => x);
// Les lignes d’une section, dans l’ordre : où chacune mène, son heure (dite à chaque fois), le match, ce qu’elle en dit.
const rangsDe = (html) => [...html.matchAll(/<(a|span) class="rang regarder-matchs__match"(?: href="([^"]+)")?>([\s\S]*?)<\/\1>(?=(?:<p|<\/li>))/g)].map(([, , adresse, dedans]) => ({
  adresse: adresse ?? null,
  quand: premierDe(dedans, /<time class="rang__quand[^>]*>([\s\S]*?)<\/time>/),
  nom: premierDe(dedans, /<span class="regarder-matchs__nom">([\s\S]*?)<\/span>/),
  infos: [...dedans.matchAll(/<small[^>]*>([\s\S]*?)<\/small>/g)].map(([, x]) => lu(x)),
}));
// Les sept piles de la semaine : où chacune mène et ce qu’elle dit.
const pilesDe = (p) => [...sectionDe(p, 'titre-semaine').matchAll(/<li><(?:a class="pile[^"]*" href="([^"]+)"|span class="pile[^"]*")>[\s\S]*?<span class="visuellement-cache">([^<]+)<\/span>/g)].map(([, adresse, dit]) => [adresse ?? null, lu(dit)]);
const vocabulaire = chargerLeVocabulaire();
// Ce que Google garde plusieurs jours, et montre un autre soir : ni un jour, ni un mois, ni une heure, ni l’état de la soirée.
const PERIME = /(?<!\p{L})(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|demain|hier)(?!\p{L})|\d\d?\s?[:h]\s?\d\d|pas de match|aucun match|rien au programme|commencé|joués?(?!\p{L})/iu;
const QUEL_MATCH = insecables('Quel match de foot ce soir ? Le programme et les heures');
const OU_REGARDER = 'Où regarder le match ce soir';
const sansErreur = (p) => {
  expect(controlerLaPage(p), p.chemin).toEqual([]);
  expect(validerLaPage(vocabulaire, p.contenu), p.chemin).toEqual([]);
  // Quel que soit le soir : la question que tape un fan, et « où » seulement avec un vrai bar ce soir.
  expect(`${p.titre} ${p.description}`).not.toMatch(PERIME);
  expect(p.titre).toMatch(p.contenu.includes('id="titre-bars"') ? /^Où regarder le match ce soir(?: à \p{Lu}\S+)? — Baromatch$/u : /^Quel match de foot ce soir\s\? /);
  expect([contenu.textes.ceSoir.description, contenu.textes.ceSoir.descriptionAuBar]).toContain(p.description);
};

test('un soir avec un vrai bar publié : indexable, le match, le bar ; le jour entier est dans la page, pas dans son titre', async () => {
  const p = await ceSoir();
  sansErreur(p);
  expect(p.indexable).toBe(true);
  expect(robotsDe(p)).toBe('max-image-preview:large');
  // Le bar de ce soir est à Lyon, les bars publiés dans trois villes : un autre soir, « à Lyon » serait faux, le titre n’en nomme aucune.
  expect(titreDe(p)).toBe(`${OU_REGARDER} — Baromatch`);
  // La scène : le titre, le jour et l’heure, l’affiche du match (vers sa page) et, contre elle, le bar qui le passe : son nom, sa rue, sa page.
  expect(titreDeLaScene(p)).toBe('Où regarder le match ce soir');
  expect(affichesDe(p)).toEqual([{ adresse: '/matchs/brest-nice-2026-10-23/', dit: 'Brest – Nice, 20:45, Ligue 1', colle: null, contre: 'Un bar le passe : La Cave des Gones 8 Rue Mercière, 69002 Lyon', bar: '/bar/la-cave-des-gones-lyon-2/#soiree-brest-nice-2026-10-23', ouvert: true }]);
  expect(texteVisible(sceneDe(p))).not.toContain('Vous passez');
  expect(quandDe(p)).toBe('Vendredi 23 octobre : 1 match, à 20:45.');
  expect(phraseDe(p)).toBe('Aujourd’hui, 1 bar à Lyon passe Brest – Nice.');
  expect(boutonDe(p)).toEqual(['Voir le bar', '#titre-bars']);
  expect(lu(sceneDe(p))).toContain('On t’écrit quand l’appli ouvre dans ta ville. Gratuite, en test sur iPhone et Android.');
  // Avant 17 h, « Aujourd’hui » ; le match, son heure, sa compétition, ses bars par ville, puis le bar : son arrondissement, son nom, sa rue.
  const bars = sectionDe(p, 'titre-bars');
  expect(bars).toMatch(/^id="titre-bars">Aujourd’hui, dans un bar<\/h2>/);
  expect(bars).toContain('<h3 class="regarder-soir__match"><a href="/matchs/brest-nice-2026-10-23/">Brest – Nice</a></h3>');
  expect(bars).toContain('<p class="regarder-soir__quand"><time datetime="2026-10-23T20:45:00+02:00">20:45</time> · Ligue 1 · 1 bar à Lyon</p>');
  expect(bars).toContain('<h4 class="regarder-quartier">Lyon <b>2e</b></h4>');
  expect(bars).toContain('<h5 class="regarder-carte__nom"><a href="/bar/la-cave-des-gones-lyon-2/">La Cave des Gones</a></h5>');
  expect(bars).toContain('<p class="regarder-carte__lieu">8 Rue Mercière, 69002 Lyon</p>');
  // La description dit ce que la page donne chaque soir : les matchs, leurs heures et les bars qui les annoncent.
  expect(p.description).toBe(insecables('Qui joue ce soir, à quelle heure, et dans quel bar ? Les matchs de foot d’aujourd’hui et les prochains, à l’heure de Paris, et les bars qui les annoncent.'));
  // Jamais un faux bar : ni le bar de démo, ni un bar d’essai, même dans la liste des bars publiés du scénario.
  // (« Démo : rien n’est réservé », sous « Maintiens à l’essai », est le geste de l’appli à l’essai, pas un bar de démonstration.)
  expect(p.contenu.replace(/Démo\s*: rien n’est réservé/, '')).not.toMatch(/démo|TestBar|Testament/i);
  // Les jours d’après : sept piles, un jour chacune, vers son programme ; un jour sans match le dit et ne mène nulle part.
  expect(pilesDe(p)).toEqual([
    ['/matchs/#titre-ce-soir', 'Vendredi 23 octobre, 1 match à 20:45, Brest – Nice'],
    ['/matchs/#jour-2026-10-24', 'Samedi 24 octobre, 1 match à 21:00, PSG – Barça'],
    ['/matchs/#jour-2026-10-25', 'Dimanche 25 octobre, 2 matchs, le premier à 14:00, Le Havre – Auxerre'],
    ['/matchs/#jour-2026-10-26', 'Lundi 26 octobre, 1 match à 20:00, Lille – Lens'],
    [null, 'Mardi 27 octobre, rien au programme'],
    ['/matchs/#jour-2026-10-28', 'Mercredi 28 octobre, 1 match à 20:00, OM – Nice'],
    [null, 'Jeudi 29 octobre, rien au programme'],
  ]);
  // Chaque pile mène à un jour qui existe sur la page de la semaine.
  const laSemaine = p.site.pages.find((x) => x.chemin === '/matchs/').contenu;
  for (const [adresse] of pilesDe(p).filter(([a]) => a)) expect(laSemaine, adresse).toContain(`id="${adresse.split('#')[1]}"`);
  expect(sectionDe(p, 'titre-semaine')).toContain('<a href="/matchs/">Tous les matchs de la semaine</a>');
});

test('les données structurées : la page, son fil, la liste des matchs de ce soir vers leurs pages ; aucun évènement, aucune offre', async () => {
  const p = await ceSoir();
  const [page] = deType(p, 'CollectionPage');
  expect(page).toMatchObject({ '@id': 'https://baromatch.fr/ce-soir/', url: 'https://baromatch.fr/ce-soir/', name: `${OU_REGARDER} — Baromatch`, inLanguage: 'fr-FR', publisher: { '@id': 'https://baromatch.fr/#organisation' } });
  expect(deType(p, 'BreadcrumbList')[0].itemListElement).toEqual([
    { '@type': 'ListItem', position: 1, name: 'Accueil', item: 'https://baromatch.fr/' },
    { '@type': 'ListItem', position: 2, name: 'Ce soir', item: 'https://baromatch.fr/ce-soir/' },
  ]);
  expect(deType(p, 'ItemList')).toEqual([{
    '@type': 'ItemList', name: 'Les matchs d’aujourd’hui', numberOfItems: 1,
    itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Brest – Nice', url: 'https://baromatch.fr/matchs/brest-nice-2026-10-23/' }],
  }]);
  // Les soirées (Event) restent sur les pages des matchs et des bars : une page de liste n’en répète aucune.
  expect(deType(p, 'Event')).toEqual([]);
  expect(deType(p, 'SportsEvent')).toEqual([]);
  expect(p.contenu.split(/<body[^>]*>/)[0]).not.toMatch(/Pinte|Menu burger|offre/i);
});

test('un jour sans vrai bar : dans l’index, sans promettre un bar ; les matchs du jour et les suivants vers leurs pages, les villes, la liste d’attente', async () => {
  const p = await ceSoir({ avec: sansBarPublie });
  sansErreur(p);
  // De vrais matchs à montrer (neuf en quatorze jours) : la page répond à « quel match ce soir ? », même sans bar (23 décembre 2026).
  expect(p.indexable).toBe(true);
  expect(robotsDe(p)).toBe('max-image-preview:large');
  expect(p.contenu).not.toContain('id="titre-bars"');
  // Aucun bar publié sur Baromatch : le titre ne promet aucun bar, et la page le dit une fois, juste sous les matchs de
  // ce soir : l’appel des fans, puis une ligne pour les bars, vers le formulaire de leur page.
  expect(titreDe(p)).toBe(QUEL_MATCH);
  expect(titreDeLaScene(p)).toBe('Le match de ce soir');
  expect(phraseDe(p)).toBe('Quel bar ? Cherche « bar sportif » sur la carte de ton téléphone. Aucun n’annonce encore ses matchs ici.');
  // Contre l’affiche, là où serait un bar : ce qu’on lui demande au téléphone.
  expect(affichesDe(p)).toEqual([{ adresse: '/matchs/brest-nice-2026-10-23/', dit: 'Brest – Nice, 20:45, Ligue 1', colle: null, contre: `Appelle un bar, et demande : ${aDire('Brest – Nice', ' à 20:45')}`, bar: null, ouvert: true }]);
  expect(boutonDe(p)).toEqual(['Me prévenir', '#attente']);
  const premiers = sectionDe(p, 'titre-premiers');
  expect(premiers).toMatch(/^id="titre-premiers">Pas encore de bar sur Baromatch<\/h2>\n {2}<p>Baromatch cherche ses premiers bars à Paris\. Dès qu’un bar annonce un match, il s’affiche ici\.<\/p>/);
  // L’appel des fans : la liste d’attente sur place, le formulaire des pages de ville (tests/attente-sur-place.spec.mjs),
  // à la place du lien vers celle de l’accueil ; ni note, ni second appel en bas de la page.
  expect(premiers).not.toContain(sansBarPublie.textes.appel.fermee.note);
  expect(premiers).toContain('<form class="attente" id="attente" action="https://formspree.io/f/mqpeedoj" method="POST">');
  expect(premiers).not.toContain('class="capsule"');
  expect(premiers).toContain(insecables('<p class="regarder-premiers__bars"><strong>Tu tiens un bar ?</strong> <a href="/pour-les-bars.html#proposer">Proposer mon bar</a></p>'));
  // Dans l’ordre du téléphone : les matchs du jour, « Pas encore de bar » et sa liste d’attente, les villes, la semaine, comment ça marche.
  const corps = p.contenu.split('<main')[1];
  const ordre = ['titre-matchs', 'titre-premiers', 'titre-villes', 'titre-semaine', 'titre-comment'].map((id) => corps.indexOf(`id="${id}"`));
  expect(ordre.every((x) => x > -1)).toBe(true);
  expect(ordre).toEqual([...ordre].sort((a, b) => a - b));
  // Les matchs du jour, « au programme » (le h1 dit déjà « de ce soir ») ; aucune ligne ne répète « Pas encore de bar », et la carte
  // des bars n’est plus que la ligne du haut.
  const matchs = sectionDe(p, 'titre-matchs');
  expect(matchs).toMatch(/^id="titre-matchs">Au programme<\/h2>\n<ul class="rangs regarder-matchs">/);
  expect(rangsDe(matchs)).toEqual([{ adresse: '/matchs/brest-nice-2026-10-23/', quand: '20:45', nom: 'Brest – Nice', infos: ['Ligue 1'] }]);
  expect(matchs).toContain('datetime="2026-10-23T20:45:00+02:00"');
  expect(texteVisible(p.contenu).match(/Pas encore de bar/g)).toHaveLength(1);
  expect(p.contenu).not.toContain('<div class="regarder-bars-pro">');
  // La page donne aussi les jours d’après (PSG – Barça le samedi), et toute la semaine.
  expect(pilesDe(p)).toHaveLength(7);
  expect(pilesDe(p)[1]).toEqual(['/matchs/#jour-2026-10-24', 'Samedi 24 octobre, 1 match à 21:00, PSG – Barça']);
  // Les villes, chacune vers sa page, Paris d’abord (Baromatch y commence) ; la phrase entière se lit, le nom seul se voit.
  const villes = sectionDe(p, 'titre-villes');
  const liens = [...villes.matchAll(/<li><a href="([^"]+)">([\s\S]*?)<\/a><\/li>/g)].map(([, adresse, dedans]) => [adresse, lu(dedans)]);
  expect(liens[0]).toEqual(['/regarder-le-match/paris/', 'Où regarder le match à Paris']);
  expect(liens.map(([adresse]) => adresse).sort()).toEqual(['', 'lille/', 'lyon/', 'marseille/', 'paris/'].map((v) => `/regarder-le-match/${v}`));
  // La liste finit par la page de toutes les villes, comme sur l’adresse inconnue.
  expect(liens.at(-1)).toEqual(['/regarder-le-match/', 'Toutes les villes']);
  // Sans un seul bar, la section des villes ne parle pas de leurs bars.
  expect(villes).not.toMatch(/\bbars?\b|regarder-compte/);
  expect(p.contenu.match(/<form\b/g)).toHaveLength(1);
  expect(p.contenu.split('<main')[1].split('</main>')[0]).not.toContain('href="/#attente"');
  // Ce que la page donne chaque soir, sans un mot sur les bars : aucun n’est publié.
  expect(p.description).toBe(insecables('Qui joue ce soir, et à quelle heure ? Les matchs de foot d’aujourd’hui et les prochains, à l’heure de Paris : Ligue 1, coupes d’Europe, Premier League.'));
  // La scène ne promet pas les bars de chaque match : aucun ne les diffuse.
  expect(texteVisible(sceneDe(p))).not.toMatch(/bars? qui l(?:e|es) (?:diffuse|passe)|passen?t un/);
  // Ni bar, ni place, ni réservation : rien que la page ne puisse tenir.
  expect(p.contenu).not.toMatch(/Cave des Gones|Zinc|Comptoir|BarOrPub|regarder-carte__nom/);
  // (Le geste « Maintiens » à l’essai dit « rien n’est réservé » : la page ne réserve rien, elle le dit.)
  expect(texteVisible(p.contenu).replace(/rien n’est réservé/g, '')).not.toMatch(/places|réserv/i);
  // L’ItemList : les matchs du jour, vers leurs pages.
  expect(deType(p, 'ItemList')[0].itemListElement.map((i) => i.url)).toEqual(['https://baromatch.fr/matchs/brest-nice-2026-10-23/']);
});

// La règle de l’index sans bar, dans les deux sens, la même pour « Ce soir » et la semaine (pages.mjs, programmeIndexable).
test('l’index sans aucun bar : trois matchs à montrer dans les quatorze jours l’ouvrent, moins la ferment', () => {
  const maintenant = Date.parse('2026-11-09T11:00:00Z');
  const dans = (jours, statut = null) => ({ debut: maintenant + jours * 86_400_000, statut });
  const ouverte = (matchs, bars = []) => programmeIndexable({ bars, matchs, maintenant });
  expect(ouverte([dans(1), dans(2), dans(3)])).toBe(true);
  // Rien pendant dix jours, puis un week-end de championnat : ouverte, jusqu’au dernier instant du quatorzième jour.
  expect(ouverte([dans(11), dans(12), dans(14)])).toBe(true);
  // Deux ne suffisent pas ; ni un troisième trop loin, reporté, annulé ou joué.
  for (const plus of [[], [dans(14.01)], [dans(3, 'reporte')], [dans(3, 'annule')], [dans(-0.2)]]) expect(ouverte([dans(1), dans(2), ...plus])).toBe(false);
  // Un match qui se joue encore se montre encore.
  expect(ouverte([dans(1), dans(2), dans(-0.05)])).toBe(true);
  // Un vrai bar publié suffit, comme avant ; sans bar ni match, rien.
  expect([ouverte([], [{ id: 'b-zinc' }]), ouverte([])]).toEqual([true, false]);
});

test('d’un soir à l’autre : une trêve de douze jours garde « Ce soir » et la semaine dans l’index, la fin de la saison les en sort ; leur titre ne bouge pas', async () => {
  const COUPS_D_ENVOI = ['2026-11-08T20:00:00.000Z', '2026-11-20T20:00:00.000Z', '2026-11-21T16:00:00.000Z', '2026-11-22T19:45:00.000Z'];
  const source = scenarioModifie((brut) => ({ ...brut, matchNights: [], matches: COUPS_D_ENVOI.map((startAt, i) => ({ ...brut.matches[i], id: `m-treve-${i}`, league: 'Ligue 1', startAt })) }));
  const lues = [];
  for (const soir of ['2026-11-08', '2026-11-09', '2026-11-14', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-23']) {
    const p = await ceSoir({ source, avec: sansBarPublie, maintenant: `${soir}T18:00:00Z` });
    sansErreur(p);
    const semaine = p.site.pages.find((x) => x.chemin === '/matchs/');
    expect(`${semaine.titre} ${semaine.description}`, soir).not.toMatch(PERIME);
    expect([semaine.titre, semaine.description], soir).toEqual([insecables('Matchs de foot ce week-end et cette semaine : les heures'), sansBarPublie.textes.semaine.description]);
    expect([p.indexable, semaine.indexable], soir).toEqual([p, semaine].map((x) => robotsDe(x) === 'max-image-preview:large'));
    lues.push([soir, p.indexable, semaine.indexable]);
  }
  // Le vendredi 20, il en reste trois ; le samedi soir, deux ; ensuite, plus rien.
  expect(lues).toEqual([
    ['2026-11-08', true, true], ['2026-11-09', true, true], ['2026-11-14', true, true], ['2026-11-19', true, true], ['2026-11-20', true, true],
    ['2026-11-21', false, false], ['2026-11-23', false, false],
  ]);
});

test('tous les bars publiés dans une même ville : le titre d’un soir au bar la nomme', async () => {
  const p = await ceSoir({ avec: { ...contenu, publies: ['b-gones', 'b-coin'] } });
  sansErreur(p);
  expect(titreDe(p)).toBe(`${OU_REGARDER} à Lyon — Baromatch`);
});

test('un soir sans bar, avec des vrais bars publiés : indexable, elle le dit, et montre les prochains soirs au bar', async () => {
  // La Cave des Gones, seul bar de Brest – Nice, n’est pas publiée : ce soir, aucun bar ; les autres vrais bars le sont.
  const p = await ceSoir({ avec: { ...contenu, publies: PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-gones') } });
  sansErreur(p);
  expect(p.indexable).toBe(true);
  expect(robotsDe(p)).toBe('max-image-preview:large');
  // Des vrais bars publiés, mais aucun ce soir : pas de « Pas encore de bar sur Baromatch » en tête, et le titre ne promet rien (ni
  // l’onglet, ni la scène ne disent « où regarder »).
  expect(p.contenu).not.toContain('titre-premiers');
  expect(titreDe(p)).toBe(QUEL_MATCH);
  expect(titreDeLaScene(p)).toBe('Le match de ce soir');
  // Ce soir : le match du jour, et « pas encore de bar », en clair ; aucune carte de bar.
  expect(p.contenu).not.toContain('id="titre-bars"');
  expect(p.contenu).not.toContain('regarder-carte__nom');
  expect(phraseDe(p)).toBe('Quel bar ? Cherche « bar sportif » sur la carte de ton téléphone. Pas encore de bar sur Baromatch pour les matchs d’aujourd’hui.');
  expect(affichesDe(p).map((x) => [x.contre, x.bar])).toEqual([[`Appelle un bar, et demande : ${aDire('Brest – Nice', ' à 20:45')}`, null]]);
  expect(boutonDe(p)).toEqual(['Me prévenir', '#attente']);
  const matchs = sectionDe(p, 'titre-matchs');
  expect(rangsDe(matchs)).toEqual([{ adresse: '/matchs/brest-nice-2026-10-23/', quand: '20:45', nom: 'Brest – Nice', infos: ['Ligue 1', 'Pas encore de bar'] }]);
  // Les trois prochains soirs qu’un vrai bar a annoncés : le jour, le match vers sa page, chaque bar vers sa soirée, dans
  // l’ordre annoncé (ville, arrondissement, nom).
  const soirs = sectionDe(p, 'titre-soirs');
  expect(soirs).toMatch(/^id="titre-soirs">Les prochains soirs au bar<\/h2>/);
  expect([...soirs.matchAll(/<h3 class="regarder-jour">([^<]+)<\/h3>/g)].map((m) => m[1])).toEqual(['Samedi 24 octobre', 'Dimanche 25 octobre', 'Vendredi 30 octobre']);
  const lignes = rangsDe(soirs);
  expect(lignes.map((l) => [l.adresse, l.quand, l.nom, l.infos])).toEqual([
    ['/matchs/psg-barca-2026-10-24/', '21:00', 'PSG – Barça', ['Ligue des champions']],
    ['/matchs/le-havre-auxerre-2026-10-25/', '14:00', 'Le Havre – Auxerre', ['Ligue 1']],
    ['/matchs/psg-ol-2026-10-25/', '20:45', 'PSG – OL', ['Ligue 1']],
    ['/matchs/le-havre-psg-2026-10-30/', '19:00', 'Le Havre – PSG', ['Ligue 1']],
  ]);
  const barsDe = [...soirs.matchAll(/<p class="soirs__bars">([\s\S]*?)<\/p>/g)].map(([, x]) => x);
  expect(barsDe).toHaveLength(4);
  expect(barsDe[0]).toBe('<a href="/bar/le-comptoir-du-canal-paris-10/#soiree-psg-barca-2026-10-24">Le Comptoir du Canal</a> (Paris 10e), <a href="/bar/le-zinc-des-amis-paris-11/#soiree-psg-barca-2026-10-24">Le Zinc des Amis</a> (Paris 11e)');
  expect(barsDe[1]).toMatch(/^<a href="\/bar\/le-cafe-des-sports-rennes\/#soiree-le-havre-auxerre-2026-10-25">Le Café des Sports<\/a> \(Rennes\)$/);
  expect(barsDe[2]).toBe('<a href="/bar/le-zinc-des-amis-paris-11/#soiree-psg-ol-2026-10-25">Le Zinc des Amis</a> (Paris 11e)');
  expect(barsDe[3]).toContain('<a href="/bar/le-comptoir-du-canal-paris-10/#soiree-le-havre-psg-2026-10-30">Le Comptoir du Canal</a> (Paris 10e)');
  expect(soirs).not.toContain('Cave des Gones');
  // Ces bars, la page les nomme : l’état le saura (une version refusée ne garde pas un bar retiré).
  expect(p.barsNommes).toEqual(['b-comptoir', 'b-rennes', 'b-zinc']);
  // La description parle de bars : la page montre ceux des prochains soirs.
  expect(p.description).toBe(contenu.textes.ceSoir.descriptionAuBar);
  // Au-delà de cinq bars pour un match, leur nombre, vers la page du match ; les bars nommés seulement dans l’état.
  const source = scenarioModifie((brut) => ({
    ...brut,
    matchNights: [...brut.matchNights.filter((n) => n.id !== 'n-gones-ce-soir'), ...['b-gones', 'b-coin', 'b-rennes', 'b-t1'].map((bar) => ({ id: `n-${bar}-barca`, status: 'OPEN', bar: { id: bar }, match: { id: 'm-psg-barca-fr' }, offer: null }))],
  }));
  const nombreux = await ceSoir({ source, avec: { ...contenu, forcer: ['b-t1'] } });
  sansErreur(nombreux);
  const [, barca] = sectionDe(nombreux, 'titre-soirs').match(/<p class="soirs__bars">([\s\S]*?)<\/p>/);
  expect((barca.match(/<a href="\/bar\//g) ?? []).length).toBe(5);
  expect(barca).toMatch(/\) <a href="\/matchs\/psg-barca-2026-10-24\/">et 1 autre bar<\/a>$/);
  const lies = new Set([...sectionDe(nombreux, 'titre-soirs').matchAll(/<a href="\/bar\/([^/]+)\//g)].map((m) => m[1]));
  expect(nombreux.barsNommes).toHaveLength(lies.size);
});

test('la copie des listes publiques, un samedi soir : le bar de démo n’est jamais un bar, les matchs pas finis, dans l’index', async () => {
  // Samedi 17 octobre, 18 h à Paris : Strasbourg – PSG (17 h 15) se joue encore, Everton – Chelsea (13 h 30) est fini.
  const p = await ceSoir({ source: `capture:${CAPTURE}`, maintenant: '2026-10-17T16:00:00Z' });
  sansErreur(p);
  expect(p.site.donnees.bars).toEqual([]);
  expect(p.indexable).toBe(true);
  // (Le plan dit « Démo » : ses arrondissements allumés ne sont pas des bars ; aucun bar de démo ni d’exemple n’est nommé.)
  expect(p.contenu.replace(/[Dd]émo/g, '')).not.toMatch(/démo|Exemple/i);
  // Les six matchs du soir se touchent, dans l’ordre des coups d’envoi ; celui qui se joue déjà le dit, il n’est jamais ouvert d’avance ; et la
  // feuille les a tous les six, « Commencé à 17:15 » compris.
  const affiches = affichesDe(p);
  const lignes = rangsDe(sectionDe(p, 'titre-matchs'));
  expect(heuresDe(p)).toEqual(['17:15 Commencé', '18:30', '20:45']);
  expect(affiches[0]).toMatchObject({ dit: 'Strasbourg – PSG, 17:15, Ligue 1', colle: 'Commencé', contre: `Commencé. Demande à un bar : ${aDire('Strasbourg – PSG', ' ce soir')}`, ouvert: false });
  expect(affiches.filter((x) => x.ouvert)).toHaveLength(1);
  expect(affiches.find((x) => x.ouvert).colle).toBe(null);
  const aujourdhui = p.site.donnees.matchs.filter((m) => new Date(m.debut).toISOString().startsWith('2026-10-17') && m.debut + 3 * 3_600_000 > Date.parse('2026-10-17T16:00:00Z'));
  const noms = aujourdhui.map((m) => `${m.domicile.court} – ${m.exterieur.court}`).sort();
  expect(noms).toHaveLength(6);
  const dits = lignes.map((x) => x.nom);
  for (const liste of [affiches.map((x) => x.dit.split(', ')[0]), dits]) expect([...liste].sort()).toEqual(noms);
  const parNom = (nom) => lignes.find((x) => x.nom === nom)?.quand;
  expect(parNom('Strasbourg – PSG')).toBe('Commencé à 17:15');
  expect(parNom('Lille – Brest')).toContain('20:45');
  expect(parNom('Lille – Brest')).not.toMatch(/commencé/i);
  expect(dits.join()).not.toMatch(/Everton|Espanyol/);
});

// Le soir du 21 décembre 2026, deux matchs commencés : la page parlait des matchs du jour, puis montrait celui du lendemain,
// sans dire ce qu’il en était du soir. La scène le dit dès le premier coup d’envoi, sur l’heure et sur l’affiche ; après le dernier, une fois
// pour tous, avec le prochain.
test('un soir avance : un match commencé garde ses couleurs, son heure et son autocollant le disent, puis tous ; tous joués, ce sont les prochains qu’on touche', async () => {
  test.setTimeout(120_000);
  const source = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-pleine.json')}`;
  const { ceSoir: t } = sansBarPublie.textes;
  const conseil = 'Quel bar ? Cherche « bar sportif » sur la carte de ton téléphone. Aucun n’annonce encore ses matchs ici.';
  // Vendredi 30 octobre 2026 : 19 h et 21 h 05 à Paris. À 20 h 30, l’un a commencé, l’autre est à venir : c’est lui qui est ouvert.
  const avant = await ceSoir({ source, avec: sansBarPublie, maintenant: '2026-10-30T19:30:00Z' });
  sansErreur(avant);
  expect(heuresDe(avant)).toEqual(['19:00 Commencé', '21:05']);
  expect(affichesDe(avant).map((x) => [x.colle, x.ouvert])).toEqual([['Commencé', false], [null, true]]);
  expect(affichesDe(avant)[0].dit).toMatch(/, 19:00, /);
  expect(affichesDe(avant)[1].dit).toMatch(/, 21:05, /);
  // 2 h 15 après le coup d’envoi d’un match de championnat, sur une page qu’aucun passage n’a refaite : « Joué » (places.js).
  const [parti, dernier] = avant.site.donnees.matchs.filter((m) => new Date(m.debut).toISOString().startsWith('2026-10-30')).sort((a, b) => a.debut - b.debut);
  expect(finDuMatch({ debut: 0, competition: 'Ligue 1' })).toBe(2.25 * 3_600_000);
  expect(finDuMatch({ debut: 0, competition: 'Coupe de France' })).toBe(3 * 3_600_000);
  expect(sceneDe(avant)).toContain(`<span class="affiche__pastille"><span data-jusqua="${new Date(finDuMatch(parti)).toISOString()}" data-sinon="Joué">Commencé</span></span>`);
  // Celui de 21 h 05 porte déjà ce qu’il deviendra : à l’heure dite, son heure, son affiche et la phrase le disent, sans qu’un passage revienne.
  const coup = `data-jusqua="${new Date(dernier.debut).toISOString()}"`;
  expect(sceneDe(avant).split(coup)).toHaveLength(5);
  expect(sceneDe(avant)).toContain(`<small class="choix__etat" ${coup} data-sinon="Commencé"></small>`);
  expect(sceneDe(avant)).toContain(`<span class="affiche__pastille"><span ${coup} data-sinon="Commencé"></span></span>`);
  expect(suivantDe(avant)).toBe(null);
  expect(avant.contenu).toContain('<script src="/places.js" defer></script>');
  expect(quandDe(avant)).toBe('Vendredi 30 octobre : 2 matchs, à 19:00 et à 21:05.');
  expect(phraseDe(avant)).toBe(conseil);
  // Sur la feuille, le même ordre : ce qui vient, puis « Commencé à 19:00 ».
  expect(rangsDe(sectionDe(avant, 'titre-matchs')).map((x) => x.quand)).toEqual(['21:05', 'Commencé à 19:00']);
  // À 21 h 10, les deux ont commencé : la soirée garde ses affiches, chacune son autocollant ; aucun temps ne se compte, à aucune heure ;
  // dessous, une seule fois, que tout a commencé, et la suite : le prochain coup d’envoi, sa petite affiche (muette) et sa page. « Demain »
  // devient « samedi 31 » à minuit.
  const entame = await ceSoir({ source, avec: sansBarPublie, maintenant: '2026-10-30T20:10:00Z' });
  sansErreur(entame);
  expect(heuresDe(entame)).toEqual(['19:00 Commencé', '21:05 Commencé']);
  expect(affichesDe(entame).map((x) => [x.colle, x.contre.split(' : ')[0]])).toEqual([['Commencé', 'Commencé. Demande à un bar'], ['Commencé', 'Commencé. Demande à un bar']]);
  for (const p of [avant, entame]) {
    expect(sceneDe(p)).not.toMatch(/belle--eclipse|class="anneau"/);
    expect(p.contenu).not.toContain('data-decompte');
    expect(p.contenu).not.toContain('/decompte.js');
  }
  expect(sansPhrase(entame)).toBe(true);
  expect(sceneDe(entame)).toContain(`<span data-nosnippet data-jusqua="${new Date(finDuMatch(dernier)).toISOString()}" data-sinon="Tout est joué.">Tout a commencé.</span> `);
  expect(titreDeLaScene(entame)).toBe('Les matchs de ce soir');
  expect(texteVisible(entame.contenu)).not.toContain('Aucun match');
  const [prochain] = entame.site.donnees.matchs.filter((m) => !m.statut && m.debut > Date.parse('2026-10-30T20:10:00Z')).sort((a, b) => a.debut - b.debut);
  const [ditSuivant, versSuivant] = suivantDe(entame);
  expect(ditSuivant).toMatch(/^Tout a commencé\. Prochain coup d’envoi : demain à \d\d:\d\d, .+ – .+$/);
  expect(versSuivant).toMatch(/^\/matchs\/[a-z0-9-]+-2026-10-31\/$/);
  expect(prochain.debut).toBeLessThan(Date.parse('2026-11-06T20:10:00Z'));
  expect(sceneDe(entame)).toContain('<span data-jusqua="2026-10-30T23:00:00.000Z" data-sinon="samedi 31">demain</span>');
  // La feuille s’ouvre sur la suite : « Et après ? », les trois prochains matchs ; puis ceux de ce soir, « Commencé à ».
  expect(lu(sectionDe(entame, 'titre-prochains'))).toMatch(/^id="titre-prochains">Et après \?/);
  expect(rangsDe(sectionDe(entame, 'titre-prochains'))).toHaveLength(ET_APRES);
  expect(rangsDe(sectionDe(entame, 'titre-prochains')).every((x) => !x.quand.includes('Commencé'))).toBe(true);
  expect(entame.contenu.indexOf('id="titre-prochains"')).toBeLessThan(entame.contenu.indexOf('id="titre-matchs"'));
  expect(sectionDe(entame, 'titre-matchs')).toMatch(/^id="titre-matchs">Les matchs de ce soir<\/h2>/);
  expect(rangsDe(sectionDe(entame, 'titre-matchs')).map((x) => x.quand)).toEqual(['Commencé à 19:00', 'Commencé à 21:05']);
  // À 23 h 40, tous joués : la page le dit, et ce sont les prochains qu’on touche, sous leur jour ; ceux du soir restent sur la feuille. Le
  // premier à se jouer est ouvert, celui que la ligne du jour annonce. Rien n’est annoncé après ? Aucun lien.
  const tousJoues = await ceSoir({ source, avec: sansBarPublie, maintenant: '2026-10-30T22:40:00Z' });
  sansErreur(tousJoues);
  expect(titreDeLaScene(tousJoues)).toBe('Les matchs de ce soir');
  expect(phraseDe(tousJoues)).toBe(`Les matchs de ce soir sont joués. ${conseil}`);
  expect(suivantDe(tousJoues)).toBe(null);
  expect(quandDe(tousJoues)).toBe('Vendredi 30 octobre. Prochain match : samedi 31 à 13:30.');
  expect(heuresDe(tousJoues)).toEqual(['Sam. 31 13:30', 'Sam. 31 14:00', 'Sam. 31 15:30']);
  expect(affichesDe(tousJoues).map((x) => [x.adresse === versSuivant, x.colle, x.ouvert])).toEqual([[true, null, true], [false, null, false], [false, null, false]]);
  expect(affichesDe(tousJoues)[0].contre).toBe(`Appelle un bar, et demande : ${aDire(`${prochain.domicile.court} – ${prochain.exterieur.court}`, ' samedi 31 à 13:30')}`);
  expect(rangsDe(sectionDe(tousJoues, 'titre-matchs')).map((x) => x.quand)).toEqual(['Joué à 21:05', 'Joué à 19:00']);
  const sansSuite = scenarioModifie(() => { const { _lisezMoi, ...liste } = JSON.parse(readFileSync(source.slice('scenario:'.length), 'utf8')); return { ...liste, matches: liste.matches.filter((m) => m.startAt.startsWith('2026-10-30')) }; });
  const seulSoir = await ceSoir({ source: sansSuite, avec: sansBarPublie, maintenant: '2026-10-30T20:10:00Z' });
  sansErreur(seulSoir);
  expect(suivantDe(seulSoir)).toBe(null);
  expect(seulSoir.contenu).not.toContain('id="titre-prochains"');
  // Les jours d’après sont là : samedi 31 octobre, sa pile, vers son programme.
  expect(pilesDe(entame)[1][0]).toBe('/matchs/#jour-2026-10-31');
  expect(pilesDe(entame)[1][1]).toMatch(/^Samedi 31 octobre, \d+ matchs, le premier à /);
  // Samedi, 0 h 02 : les matchs du samedi sont à venir : la phrase ne dit plus rien de ceux de la veille.
  const minuit = await ceSoir({ source, avec: sansBarPublie, maintenant: '2026-10-30T23:02:00Z' });
  sansErreur(minuit);
  expect(phraseDe(minuit)).toBe(conseil);
  expect(quandDe(minuit)).toMatch(/^Samedi 31 octobre : 10 matchs, /);
  // Un seul match ce jour-là, à 13 h 30, commencé : au singulier, et « aujourd’hui » ; le titre dit « du jour ».
  const jour = scenarioModifie(() => { const { _lisezMoi, ...liste } = JSON.parse(readFileSync(source.slice('scenario:'.length), 'utf8')); return { ...liste, matches: liste.matches.filter((m) => !m.startAt.startsWith('2026-10-31') || m.startAt === '2026-10-31T12:30:00.000Z') }; });
  const apresMidi = await ceSoir({ source: jour, avec: sansBarPublie, maintenant: '2026-10-31T13:00:00Z' });
  sansErreur(apresMidi);
  const seul = apresMidi.site.donnees.matchs.filter((m) => new Date(m.debut).toISOString().startsWith('2026-10-31')).length === 1;
  expect(seul).toBe(true);
  // Un seul match : la phrase dit où il en est, le lien dit la suite ; ce qu’on demande à un bar reste écrit contre son affiche.
  expect(phraseDe(apresMidi)).toBe(t.jour.commence);
  expect(affichesDe(apresMidi).map((x) => [x.colle, x.contre.split(' : ')[0]])).toEqual([['Commencé', 'Commencé. Demande à un bar']]);
  expect(suivantDe(apresMidi)[0]).toMatch(/^Prochain coup d’envoi : /);
  expect(titreDeLaScene(apresMidi)).toBe('Le match du jour');
});

// Un grand soir : quatre rangées de deux à toucher, les clubs les plus suivis, puis un lien vers tous les autres ; la feuille les a tous. Un fan y
// lit tous les noms, une fois chacun, et chaque heure n’est écrite à l’œil qu’une fois dans la liste (elle est dite à chaque ligne).
test('un grand soir : les plus suivis se touchent, en quatre rangées ; un lien mène à la feuille, où chaque match est nommé une fois', async () => {
  test.setTimeout(120_000);
  const source = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
  const p = await ceSoir({ source, avec: sansBarPublie, maintenant: '2026-12-26T09:00:00Z' });
  sansErreur(p);
  const duJour = p.site.donnees.matchs.filter((m) => new Date(m.debut).toISOString().startsWith('2026-12-26')).sort((a, b) => a.debut - b.debut);
  expect(duJour).toHaveLength(7);
  expect(duJour.length).toBeGreaterThan(LIGNES_LONGUES_AU_PLUS);
  const affiches = affichesDe(p);
  // Quatre heures, quatre rangées : cinq matchs se touchent, les deux autres sont à un geste.
  expect(RANGEES_A_TOUCHER).toBe(4);
  expect(sceneDe(p)).toContain('<div class="choix page rangees-4 choix--court"');
  expect(heuresDe(p)).toEqual(['13:30', '16:00', '18:30', '21:00']);
  expect(affiches).toHaveLength(5);
  expect(sceneDe(p)).toContain('<li class="choix__autres"><a href="#titre-matchs">Et 2 autres</a></li>');
  // Le premier coup d’envoi est en tête de liste, sans aucun club suivi ; le premier match d’un club suivi est ouvert (generateur/ordre.mjs, enTete) ; aucun ne compte le temps qui reste.
  expect(affiches[0]).toEqual({ adresse: '/matchs/aston-villa-leeds-united-2026-12-26/', dit: 'Aston Villa – Leeds, 13:30, Premier League', colle: null, contre: `Appelle un bar, et demande : ${aDire('Aston Villa – Leeds', ' à 13:30')}`, bar: null, ouvert: false });
  expect(affiches[1]).toEqual({ adresse: '/matchs/tottenham-bournemouth-2026-12-26/', dit: 'Tottenham – Bournemouth, 16:00, Premier League', colle: null, contre: `Appelle un bar, et demande : ${aDire('Tottenham – Bournemouth', ' à 16:00')}`, bar: null, ouvert: true });
  expect(affiches.slice(2).every((x) => !x.colle && !x.ouvert)).toBe(true);
  expect(p.contenu).not.toContain('data-decompte');
  const liste = sectionDe(p, 'titre-matchs');
  const lignes = rangsDe(liste);
  expect(lignes.map((x) => x.nom).sort()).toEqual(duJour.map((m) => `${m.domicile.court} – ${m.exterieur.court}`).sort());
  expect(affiches.every((x) => lignes.some((l) => l.adresse === x.adresse))).toBe(true);
  expect([...affiches, ...lignes].every((x) => /^\/matchs\/[a-z0-9-]+-2026-12-26\/$/.test(x.adresse))).toBe(true);
  // Dans l’ordre des coups d’envoi, l’heure dite à chaque ligne ; à l’œil, celle d’un groupe n’est écrite que sur sa première ligne.
  expect(lignes.map((x) => x.quand)).toEqual([...lignes.map((x) => x.quand)].sort());
  expect(lignes.every((x) => /^\d\d:\d\d$/.test(x.quand))).toBe(true);
  expect((liste.match(/<li class="meme-heure">/g) ?? []).length).toBe(lignes.length - new Set(lignes.map((x) => x.quand)).size);
  // La liste suit la scène tout de suite : rien d’autre que la bande de tête de la feuille entre les deux.
  const finDeLaScene = p.contenu.indexOf('</section>', p.contenu.indexOf('scene--soir')) + '</section>'.length;
  const debutDeLaListe = p.contenu.indexOf('<section class="chap regarder-section regarder-programme');
  expect(debutDeLaListe).toBeGreaterThan(finDeLaScene);
  expect(lu(p.contenu.slice(finDeLaScene, debutDeLaListe))).toBe('Accueil Ce soir');
});

test('« Les matchs du jour » dès qu’un match du jour est avant 17 h ; « de ce soir » sinon ; le titre que Google garde, lui, ne change pas', async () => {
  test.setTimeout(120_000);
  const source = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
  const samedi = await ceSoir({ source, avec: sansBarPublie, maintenant: '2026-12-26T09:00:00Z' });
  expect(titreDeLaScene(samedi)).toBe('Les matchs du jour');
  expect(titreDe(samedi)).toBe(QUEL_MATCH);
  expect(quandDe(samedi)).toBe('Samedi 26 décembre : 7 matchs, de 13:30 à 21:00.');
  expect(sectionDe(samedi, 'titre-matchs')).toMatch(/^id="titre-matchs">Au programme<\/h2>/);
  expect(texteVisible(sceneDe(samedi))).not.toMatch(/ce soir/i);
  const lundi = await ceSoir({ source, avec: sansBarPublie, maintenant: '2026-12-21T18:40:00Z' });
  expect(titreDeLaScene(lundi)).toBe('Les matchs de ce soir');
  expect([titreDe(lundi), lundi.description]).toEqual([titreDe(samedi), samedi.description]);
  expect(quandDe(lundi)).toBe('Lundi 21 décembre : 2 matchs, à 21:00.');
  // Deux matchs au même coup d’envoi : leur heure est écrite une fois. Écrite avant le match, la page ne dit « Commencé » nulle part à l’œil : elle
  // porte seulement ce qu’elle dira à l’heure (places.js ; plus bas, dans le navigateur).
  expect(heuresDe(lundi)).toEqual(['21:00']);
  expect(affichesDe(lundi)).toHaveLength(2);
  for (const p of [samedi, lundi]) expect(texteVisible(sceneDe(p))).not.toMatch(/Commencé/i);
  expect(sceneDe(lundi)).not.toMatch(/class="anneau"|scene--soir j0/);
  // Avec un vrai bar : « Où regarder le match aujourd’hui ».
  const apresMidi = scenarioModifie((brut) => ({ ...brut, matches: brut.matches.map((m) => (m.id === 'm-ce-soir' ? { ...m, startAt: '2026-10-23T13:00:00.000Z' } : m)) }));
  const avecBar = await ceSoir({ source: apresMidi });
  sansErreur(avecBar);
  expect(titreDeLaScene(avecBar)).toBe('Où regarder le match aujourd’hui');
  expect(titreDe(avecBar)).toBe(`${OU_REGARDER} — Baromatch`);
  expect(phraseDe(avecBar)).toBe('Aujourd’hui, 1 bar à Lyon passe Brest – Nice.');
});

// Le plan de Paris, en carton : il aide à choisir quand les bars du soir sont dans plusieurs arrondissements ; jamais éteint ici.
test('le plan de Paris : seulement un soir à trois arrondissements ou plus, allumé par les bars de ce soir et eux seuls', async () => {
  const enPlus = [['75011', 'b-p1', 'Le Virage Nord'], ['75018', 'b-p2', 'La Mi-temps'], ['75013', 'b-p3', 'Le Corner'], ['75005', 'b-p4', 'La Tribune']].map(([code, id, name], i) => ({ id, name, address: `${i + 2} Rue de la Roquette, ${code} Paris`, lat: 48.86, lng: 2.35, isActive: true, features: {} }));
  const avecNuits = (ids) => scenarioModifie((brut) => ({ ...brut, bars: [...brut.bars, ...enPlus], matchNights: [...brut.matchNights, ...ids.map((id) => ({ id: `n-${id}`, status: 'OPEN', bar: { id }, match: { id: 'm-ce-soir' }, offer: null }))] }));
  const avec = { ...contenu, publies: [...contenu.publies, ...enPlus.map((b) => b.id)] };
  expect(ARRONDISSEMENTS_POUR_LE_PLAN).toBe(3);
  const beaucoup = await ceSoir({ source: avecNuits(['b-p1', 'b-p2', 'b-p3']), avec });
  sansErreur(beaucoup);
  const bars = sectionDe(beaucoup, 'titre-bars');
  expect(bars.match(/<path class="allume"/g)).toHaveLength(3);
  expect([...bars.matchAll(/<text class="nom--allume"[^>]*>([^<]+)</g)].map(([, x]) => x)).toEqual(['11e', '13e', '18e']);
  expect(lu(bars)).toContain('Allumés : ceux où un bar passe un match aujourd’hui.');
  // Le plan vient avant la liste des bars, qui dit les mêmes arrondissements en toutes lettres.
  expect(bars.indexOf('reperage')).toBeLessThan(bars.indexOf('regarder-soir__match'));
  for (const n of ['11e', '13e', '18e']) expect(bars).toContain(`Paris <b>${n}</b>`);
  // Un bar publié qui ne passe rien ce soir n’allume rien ; deux arrondissements se lisent dans la liste, sans plan.
  const deux = await ceSoir({ source: avecNuits(['b-p1', 'b-p2']), avec });
  sansErreur(deux);
  expect(deux.contenu).not.toMatch(/reperage|class="allume"/);
  // Aucun bar ce soir, ou aucun bar du tout : aucun plan, ni allumé ni éteint.
  for (const reglage of [{ avec: sansBarPublie }, { avec: { ...contenu, publies: PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-gones') } }]) {
    expect((await ceSoir(reglage)).contenu).not.toMatch(/reperage|class="allume"/);
  }
});

test('un match joué n’a plus ses bars, et la page montre la suite ; il est « Commencé » tant qu’il peut se jouer', async () => {
  // 22 h 59 : Brest – Nice (Ligue 1, 20 h 45) se joue peut-être encore : 2 h 15, arrêts de jeu et mi-temps compris.
  const encore = await ceSoir({ maintenant: '2026-10-23T20:59:00Z' });
  sansErreur(encore);
  expect(encore.indexable).toBe(true);
  expect(sectionDe(encore, 'titre-bars')).toMatch(/^id="titre-bars">Ce soir, dans un bar<\/h2>/);
  expect(sectionDe(encore, 'titre-bars')).toContain('<span data-jusqua="2026-10-23T21:00:00.000Z" data-sinon="Joué à">Commencé à</span> <time datetime="2026-10-23T20:45:00+02:00">20:45</time> · Ligue 1');
  expect(affichesDe(encore)).toEqual([{ adresse: '/matchs/brest-nice-2026-10-23/', dit: 'Brest – Nice, 20:45, Ligue 1', colle: 'Commencé', contre: 'Commencé. Un bar le passe : La Cave des Gones 8 Rue Mercière, 69002 Lyon', bar: '/bar/la-cave-des-gones-lyon-2/#soiree-brest-nice-2026-10-23', ouvert: true }]);
  expect(phraseDe(encore)).toBe('Le match de ce soir a commencé. Ce soir, 1 bar à Lyon passe Brest – Nice.');
  // Un match commencé se regarde encore : ses bars d’abord ; la suite est dite sous le jour, puis sur la feuille.
  expect(suivantDe(encore)).toEqual(['Prochain coup d’envoi : demain à 21:00, PSG – Barça', '/matchs/psg-barca-2026-10-24/']);
  expect(encore.contenu.indexOf('id="titre-bars"')).toBeLessThan(encore.contenu.indexOf('id="titre-prochains"'));
  // 23 h 01 : joué. La page le dit ; plus aucun bar pour ce soir ; elle reste indexable (des vrais bars sont publiés) ; ce sont les prochains
  // matchs qu’on touche, chacun avec le vrai bar qui le passe ; dessous, les prochains soirs au bar, puis la suite.
  const fini = await ceSoir({ maintenant: '2026-10-23T21:01:00Z' });
  sansErreur(fini);
  expect(fini.indexable).toBe(true);
  expect(fini.contenu).not.toContain('regarder-carte__nom');
  expect(fini.contenu).not.toContain('id="titre-bars"');
  expect(titreDeLaScene(fini)).toBe('Le match de ce soir');
  expect(quandDe(fini)).toBe('Vendredi 23 octobre. Prochain match : samedi 24 à 21:00.');
  expect(heuresDe(fini)).toEqual(['Sam. 24 21:00', 'Dim. 25 14:00', 'Dim. 25 20:45']);
  expect(affichesDe(fini).map((x) => [x.dit, x.colle, x.contre, x.bar, x.ouvert])).toEqual([
    ['PSG – Barça, samedi 24 octobre, 21:00, Ligue des champions', null, '2 bars le passent, dont : Le Comptoir du Canal 5 Quai de Valmy, 75010 Paris', '/bar/le-comptoir-du-canal-paris-10/#soiree-psg-barca-2026-10-24', true],
    ['Le Havre – Auxerre, dimanche 25 octobre, 14:00, Ligue 1', null, 'Un bar le passe : Le Café des Sports 3 Place Sainte-Anne, 35000 Rennes', '/bar/le-cafe-des-sports-rennes/#soiree-le-havre-auxerre-2026-10-25', false],
    ['PSG – OL, dimanche 25 octobre, 20:45, Ligue 1', null, '2 bars le passent, dont : Le Zinc des Amis 12 Rue Oberkampf, 75011 Paris', '/bar/le-zinc-des-amis-paris-11/#soiree-psg-ol-2026-10-25', false],
  ]);
  expect(phraseDe(fini)).toBe('Le match de ce soir est joué. 2 bars à Paris, 1 bar à Lyon et 1 bar à Rennes annoncent déjà un prochain match.');
  expect([titreDe(fini), fini.description]).toEqual([QUEL_MATCH, contenu.textes.ceSoir.descriptionAuBar]);
  expect(suivantDe(fini)).toBe(null);
  expect(sectionDe(fini, 'titre-soirs')).toContain('<h3 class="regarder-jour">Samedi 24 octobre</h3>');
  expect(rangsDe(sectionDe(fini, 'titre-prochains'))[0]).toEqual({ adresse: '/matchs/psg-barca-2026-10-24/', quand: '21:00', nom: 'PSG – Barça', infos: ['Ligue des champions'] });
  // Aucune liste de prochains matchs ne garde un match commencé ou joué : ni la section, ni les données structurées.
  expect(sectionDe(fini, 'titre-prochains')).not.toContain('Brest – Nice');
  expect(JSON.stringify(deType(fini, 'ItemList'))).not.toContain('Brest – Nice');
  expect(rangsDe(sectionDe(fini, 'titre-matchs')).map((x) => [x.quand, x.nom])).toEqual([['Joué à 20:45', 'Brest – Nice']]);
  // OM – Lens, la veille, n’y est jamais.
  for (const p of [encore, fini]) expect(p.contenu).not.toContain('OM – Lens');
});

test('la nuit : après minuit, la page passe au nouveau jour ; un match commencé la veille reste tant qu’il se joue', async () => {
  // Un match de plus, le vendredi à 23 h 30 à Paris, diffusé par un vrai bar.
  const source = scenarioModifie((brut) => ({
    ...brut,
    matches: [...brut.matches, { id: 'm-tard', startAt: '2026-10-23T21:30:00.000Z', league: 'Ligue 1', homeTeam: 'FC Nantes', awayTeam: 'Stade Rennais FC', homeClub: { slug: 'fc-nantes', canonicalName: 'FC Nantes' }, awayClub: { slug: 'stade-rennais-fc', canonicalName: 'Stade Rennais FC' } }],
    matchNights: [...brut.matchNights, { id: 'n-zinc-tard', status: 'OPEN', bar: { id: 'b-zinc' }, match: { id: 'm-tard' }, offer: null }],
  }));
  // Samedi, 1 h 15 à Paris (le passage d’après minuit) : le samedi, et le match de 23 h 30 qui se joue encore.
  const nuit = await ceSoir({ source, maintenant: '2026-10-23T23:15:00Z' });
  sansErreur(nuit);
  // Le jour en entier ; un match de la veille dans le compte : aucune fourchette d’heures qui mentirait.
  expect(quandDe(nuit)).toBe('Samedi 24 octobre : 2 matchs.');
  expect(heuresDe(nuit)).toEqual(['Hier 23:30 Commencé', '21:00']);
  expect(affichesDe(nuit).map((x) => [x.dit, x.colle, x.ouvert])).toEqual([['Nantes – Rennes, vendredi 23 octobre, 23:30, Ligue 1', 'Commencé', false], ['PSG – Barça, 21:00, Ligue des champions', null, true]]);
  const bars = sectionDe(nuit, 'titre-bars');
  expect(bars).toMatch(/^id="titre-bars">Aujourd’hui, dans un bar<\/h2>/);
  expect(bars).toContain('data-sinon="Joué hier à">Commencé hier à</span> <time datetime="2026-10-23T23:30:00+02:00">23:30</time>');
  expect(bars).toContain('/bar/le-zinc-des-amis-paris-11/');
  // Sur la feuille, ce qui vient d’abord (le match du samedi soir, avec ses deux vrais bars), puis celui qui se joue encore.
  expect(bars.indexOf('PSG – Barça')).toBeLessThan(bars.indexOf('Nantes'));
  expect(bars).toContain('/bar/le-comptoir-du-canal-paris-10/');
  expect(nuit.contenu).not.toContain('Brest – Nice');
  expect(nuit.indexable).toBe(true);
  // Samedi, 0 h 05 à Paris (le passage de l’Action juste après minuit, 22 h 05 UTC en heure d’été) : déjà le samedi, sa
  // date entière sous les affiches, et le match de 23 h 30 qui se joue encore.
  const minuit = await ceSoir({ source, maintenant: '2026-10-23T22:05:00Z' });
  sansErreur(minuit);
  expect(quandDe(minuit)).toMatch(/^Samedi 24 octobre : /);
  expect(sectionDe(minuit, 'titre-bars')).toContain('data-sinon="Joué hier à">Commencé hier à</span> <time datetime="2026-10-23T23:30:00+02:00">23:30</time>');
  // Samedi, 2 h 31 : le match de la veille est fini, il n’est plus listé.
  const tard = await ceSoir({ source, maintenant: '2026-10-24T00:31:00Z' });
  sansErreur(tard);
  expect(tard.contenu).not.toContain('Nantes');
  expect(sectionDe(tard, 'titre-bars')).toContain('PSG – Barça');
});

test('un match de ce soir reporté ou annulé : listé avec son statut, sans ses bars ; la page dit les prochains soirs au bar', async () => {
  const source = scenarioModifie((brut) => ({
    ...brut,
    matches: brut.matches.map((m) => (m.id === 'm-ce-soir' ? { ...m, status: 'POSTPONED' } : m)),
  }));
  const p = await ceSoir({ source });
  sansErreur(p);
  // Indexable : des vrais bars sont publiés, même si aucun ne montre un match ce soir.
  expect(p.indexable).toBe(true);
  // On ne le touche pas : la ligne du jour dit ce qui lui arrive, sans son heure (un match reporté n’en a plus), et les prochains matchs prennent
  // la scène, sous leur jour.
  expect(quandDe(p)).toBe('Vendredi 23 octobre : match reporté. Prochain match : samedi 24 à 21:00.');
  expect(heuresDe(p)).toEqual(['Sam. 24 21:00', 'Dim. 25 14:00', 'Dim. 25 20:45']);
  expect(affichesDe(p).map((x) => x.dit.split(',')[0])).toEqual(['PSG – Barça', 'Le Havre – Auxerre', 'PSG – OL']);
  expect(lu(sceneDe(p))).not.toMatch(/Brest|Nice/);
  expect(p.contenu).not.toContain('data-decompte');
  expect(p.contenu).not.toContain('id="titre-bars"');
  expect(sectionDe(p, 'titre-soirs')).toContain('/bar/le-zinc-des-amis-paris-11/#soiree-psg-barca-2026-10-24');
  const matchs = sectionDe(p, 'titre-matchs');
  expect(rangsDe(matchs)).toEqual([{ adresse: '/matchs/brest-nice-2026-10-23/', quand: '20:45', nom: 'Brest – Nice', infos: ['Ligue 1', 'Match reporté'] }]);
  expect(matchs).toContain('<strong>Match reporté</strong>');
  expect(matchs).not.toContain('Cave des Gones');
  expect(sectionDe(p, 'titre-soirs')).not.toContain('brest-nice');
  // Le bar l’annonçait : la page ne dit pas qu’il n’y a « pas encore de bar ».
  expect(matchs).not.toContain('Pas encore de bar');
  expect(matchs).not.toContain('Tu tiens un bar');
  // Les prochains matchs ont de vrais bars (PSG – Barça, PSG – OL) : la description et la scène le disent.
  expect(p.description).toBe(contenu.textes.ceSoir.descriptionAuBar);
  expect(phraseDe(p)).toBe('2 bars à Paris, 1 bar à Lyon et 1 bar à Rennes annoncent déjà un prochain match.');
});

test('« Rien en … » : chaque championnat nommé joue plus tard dans la liste, aucun ce soir-là ; celui dont elle n’a plus la suite n’y est pas', async () => {
  const source = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
  const NOMS = { Liga: 'LaLiga' };
  let sansLiga = 0;
  // Trois soirs sans match dans les vraies listes, dont un après le dernier match de Liga qu’elles ont.
  const { donnees: { matchs } } = await construireEnMemoire({ source, maintenant: Date.parse('2026-12-28T19:15:00Z'), racine, contenu: chargerLeContenu(racine) });
  const jouent = new Set(matchs.map((m) => jourDeParis(m.debut)));
  const vides = Array.from({ length: 34 }, (_, i) => new Date(Date.parse('2026-12-28T12:00:00Z') + i * 86_400_000).toISOString().slice(0, 10)).filter((jour) => !jouent.has(jour) && matchs.some((m) => jourDeParis(m.debut) > jour));
  expect(vides.length).toBeGreaterThanOrEqual(3);
  for (const jour of [vides[0], vides[1], vides.at(-1)]) {
    const maintenant = Date.parse(`${jour}T19:15:00Z`);
    const site = await construireEnMemoire({ source, maintenant, racine, contenu: chargerLeContenu(racine) });
    const p = site.pages.find((x) => x.type === 'ce-soir');
    const nommes = phraseDe(p).match(/^Rien en (.+)\. D’autres championnats jouent peut-être\.$/)?.[1].split(', ');
    expect(nommes?.length, jour).toBeGreaterThanOrEqual(2);
    for (const nom of nommes) expect(site.donnees.matchs.some((m) => m.competition === (NOMS[nom] ?? nom) && m.debut > maintenant), `${nom}, ${jour}`).toBe(true);
    const suite = site.donnees.matchs.some((m) => m.competition === 'LaLiga' && m.debut > maintenant);
    expect(nommes.includes('Liga'), jour).toBe(suite);
    if (!suite) sansLiga += 1;
    // Vraie ce soir-là seulement : hors de l’extrait d’un moteur.
    expect(p.contenu).toMatch(/<p class="scene__phrase"><span class="rien" data-nosnippet>Rien en /);
  }
  expect(sansLiga).toBeGreaterThanOrEqual(1);
});

test('un jour sans aucun match : une page utile (les prochains matchs, les villes, la liste d’attente), qui reste dans l’index', async () => {
  const p = await ceSoir({ source: `capture:${CAPTURE}`, maintenant: ENREGISTREMENT });
  sansErreur(p);
  // Le lendemain, on joue : un soir sans match ne sort pas la page de l’index, et ni son titre ni sa description ne le disent.
  expect(p.indexable).toBe(true);
  expect(titreDe(p)).toBe(QUEL_MATCH);
  // « Rien au programme ce soir. » est sur la page, jamais dans l’extrait d’un moteur : un autre soir, il serait faux.
  expect(sceneDe(p)).toContain('<div class="titre page" data-nosnippet><h1 ');
  // « Rien au programme ce soir. » est le titre, jamais « Pas de match » : la liste de l’appli peut en manquer un ; dessous, les prochains matchs
  // se touchent, dans l’ordre, chacun sous son jour ; le premier est ouvert, avec la phrase qui va avec son jour.
  expect(titreDeLaScene(p)).toBe('Rien au programme ce soir.');
  expect(texteVisible(p.contenu)).not.toMatch(/pas de match/i);
  expect(heuresDe(p)).toEqual(['Ven. 16 20:45', 'Sam. 17 13:30', 'Sam. 17 14:00']);
  expect(affichesDe(p)[0]).toEqual({ adresse: '/matchs/le-mans-toulouse-2026-10-16/', dit: 'Le Mans – Toulouse, vendredi 16 octobre, 20:45, Ligue 1', colle: null, contre: `Appelle un bar, et demande : ${aDire('Le Mans – Toulouse', ' vendredi 16 à 20:45')}`, bar: null, ouvert: true });
  expect(affichesDe(p).map((x) => x.ouvert)).toEqual([true, false, false]);
  expect(quandDe(p)).toBe('Jeudi 15 octobre. Prochain match : vendredi 16 à 20:45.');
  expect(boutonDe(p)).toEqual(['Me prévenir', '#attente']);
  expect(p.contenu).not.toContain('id="titre-rien"');
  const prochains = sectionDe(p, 'titre-prochains');
  expect(prochains).toContain('<h3 class="regarder-jour">Vendredi 16 octobre</h3>\n<ul class="rangs regarder-matchs">');
  expect(rangsDe(prochains)[0]).toEqual({ adresse: '/matchs/le-mans-toulouse-2026-10-16/', quand: '20:45', nom: 'Le Mans – Toulouse', infos: ['Ligue 1'] });
  expect(rangsDe(prochains)).toHaveLength(8);
  expect(sectionDe(p, 'titre-villes')).toContain('<a href="/regarder-le-match/paris/">');
  expect(p.contenu.match(/<form\b/g)).toHaveLength(1);
  // Aucun vrai bar : ni la description ni la scène ne parlent des bars qui diffusent les prochains matchs.
  expect(p.description).toBe(contenu.textes.ceSoir.description);
  // « Rien au programme » se lisait « pas de football ce soir » : la scène nomme ce qu’elle suit et qui ne joue pas, et ne dit rien des autres.
  expect(phraseDe(p)).toBe('Rien en Ligue 1, Premier League, Liga, Serie A, Bundesliga, Ligue des champions. D’autres championnats jouent peut-être.');
  expect(p.contenu).not.toContain('ont commencé');
  // « Rien au programme ce soir » d’abord, puis « Pas encore de bar sur Baromatch », et l’appel des fans.
  expect(sectionDe(p, 'titre-premiers')).toContain('<form class="attente" id="attente"');
  const corps = p.contenu.split('<main')[1];
  expect(corps.indexOf('Rien au programme ce soir.')).toBeLessThan(corps.indexOf('id="titre-premiers"'));
  // Rien n’annonce ce soir : l’ItemList suit les prochains matchs, vers leurs pages.
  const [liste] = deType(p, 'ItemList');
  expect(liste.name).toBe('Les prochains matchs');
  expect(liste.itemListElement).toHaveLength(8);
});

test('les places : seulement l’appli ouverte, quand les listes les donnent, à l’heure du passage ; jamais un nombre inventé', async () => {
  const nuitsDe = (brut) => brut.matchNights.map((n) => (n.id === 'n-gones-ce-soir'
    ? { ...n, status: 'OPEN', remainingPlatformSeats: 12, isSoldOut: false, reservationsOpen: true } : n));
  const source = scenarioModifie((brut) => ({
    ...brut,
    matchNights: [
      ...nuitsDe(brut),
      { id: 'n-zinc-brest', status: 'OPEN', bar: { id: 'b-zinc' }, match: { id: 'm-ce-soir' }, offer: null, remainingPlatformSeats: 0, isSoldOut: true, reservationsOpen: false },
      { id: 'n-comptoir-brest', status: 'OPEN', bar: { id: 'b-comptoir' }, match: { id: 'm-ce-soir' }, offer: null },
      { id: 'n-coin-brest', status: 'OPEN', bar: { id: 'b-coin' }, match: { id: 'm-ce-soir' }, offer: null, remainingPlatformSeats: 1, isSoldOut: false, reservationsOpen: true },
      { id: 'n-rennes-brest', status: 'CLOSED', bar: { id: 'b-rennes' }, match: { id: 'm-ce-soir' }, offer: null, remainingPlatformSeats: 9, isSoldOut: false, reservationsOpen: false },
    ],
  }));
  const carte = (p, nom) => {
    // Un bar est sous son arrondissement (h5), ou sous le match dans une ville qui n’en a pas (h4).
    const debut = p.contenu.search(new RegExp(`>${nom}</a></h[45]>`));
    expect(debut, nom).toBeGreaterThan(-1);
    return p.contenu.slice(debut, p.contenu.indexOf('</li>', debut));
  };
  const p = await ceSoir({ source, avec: ouverte, maintenant: '2026-10-23T17:17:00Z' });
  sansErreur(p);
  // Chaque phrase porte l’heure où elle cesse d’être dite (le passage et ses trois heures de vie) et ce qui la remplace
  // alors : une page que le passage suivant n’a pas remplacée ne donne plus un nombre d’il y a des heures (places.js).
  const places = (phrase) => `<p class="regarder-carte__places" data-jusqua="2026-10-23T20:17:00.000Z" data-sinon="Les places qui restent sont dans l’appli.">${phrase}</p>`;
  expect(carte(p, 'La Cave des Gones')).toContain(places('À 19:17, 12 places à réserver dans l’appli.'));
  expect(carte(p, 'Au Bon Coin')).toContain(places('À 19:17, 1 place à réserver dans l’appli.'));
  // Une soirée complète garde sa phrase : avec son heure, elle reste vraie ; la phrase sans nombre laisserait croire qu’il
  // reste des places.
  expect(carte(p, 'Le Zinc des Amis')).toContain('<p class="regarder-carte__places">À 19:17, plus de place à réserver dans l’appli.</p>');
  // La page charge places.js pour ce qui change sans elle : les places, et le coup d’envoi. L’appli fermée, le coup d’envoi seul (plus bas).
  expect(p.contenu).toContain('<script src="/places.js" defer></script>');
  // Le contrôle des pages ne permet places.js que sur « Ce soir ».
  expect(controlerLaPage({ ...p, type: 'match' }).join()).toMatch(/un script autre que les données structurées, le partage, les places, le décompte ou la mesure d’audience/);
  // Rien dans les listes, ou une soirée fermée par le bar : la carte ne dit rien des places.
  expect(carte(p, 'Le Comptoir du Canal')).not.toContain('regarder-carte__places');
  expect(carte(p, 'Le Café des Sports')).not.toContain('regarder-carte__places');
  // Aucun nombre dans la tête de la page ni dans ses données structurées : il change d’un passage à l’autre.
  expect(p.contenu.split(/<body[^>]*>/)[0]).not.toMatch(/places? à réserver|\b12 places\b/);
  // L’appli fermée : aucun nombre, même donné par les listes.
  const fermee = await ceSoir({ source, maintenant: '2026-10-23T17:17:00Z' });
  expect(fermee.contenu).not.toContain('regarder-carte__places');
  expect(texteVisible(fermee.contenu).replace(/rien n’est réservé/g, '')).not.toMatch(/places|réserv/i);
  expect(sinonDe(fermee).map(lu)).toEqual(['Commencé', 'Commencé. 5 bars, dont :']);
  // Le match commencé : on ne réserve plus, la carte n’en parle plus.
  const commence = await ceSoir({ source, avec: ouverte, maintenant: '2026-10-23T19:17:00Z' });
  expect(commence.contenu).not.toContain('regarder-carte__places');
  // places.js n’y est que pour ce qui n’est vrai qu’un temps d’une soirée commencée : « Commencé », puis « demain ».
  expect(sinonDe(commence).sort()).toEqual(['Joué', 'Joué à', 'Le match de ce soir est joué.', 'samedi 24']);
  // Seule une soirée complète dit ses places : sa phrase ne change jamais ; tout ce qui change encore sur la page, c’est le coup d’envoi.
  const seulementComplete = scenarioModifie((brut) => ({
    ...brut,
    matchNights: [...brut.matchNights, { id: 'n-zinc-brest', status: 'OPEN', bar: { id: 'b-zinc' }, match: { id: 'm-ce-soir' }, offer: null, remainingPlatformSeats: 0, isSoldOut: true, reservationsOpen: false }],
  }));
  const complete = await ceSoir({ source: seulementComplete, avec: ouverte, maintenant: '2026-10-23T17:17:00Z' });
  sansErreur(complete);
  expect(carte(complete, 'Le Zinc des Amis')).toContain('<p class="regarder-carte__places">À 19:17, plus de place à réserver dans l’appli.</p>');
  expect(sinonDe(complete).map(lu)).toEqual(['Commencé', 'Commencé. 2 bars, dont :']);
});

test('dans le navigateur : au coup d’envoi, l’heure, l’affiche et la phrase le disent d’elles-mêmes ; restée en ligne, « Commencé » devient « Joué », « demain » son jour', async ({ page: onglet }) => {
  test.setTimeout(120_000);
  const source = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
  const ORIGINE_DU_TEST = 'https://baromatch.test';
  const TYPES = { '.css': 'text/css', '.js': 'text/javascript' };
  let servie;
  await onglet.route(`${ORIGINE_DU_TEST}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === CHEMIN) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: servie.contenu });
    const type = TYPES[path.extname(pathname)];
    return type ? route.fulfill({ contentType: type, body: readFileSync(path.join(racine, pathname)) }) : route.fulfill({ status: 404, body: '' });
  });
  await onglet.emulateMedia({ reducedMotion: 'reduce' });
  const lireA = async (heure) => {
    await onglet.clock.setFixedTime(new Date(heure));
    await onglet.goto(`${ORIGINE_DU_TEST}${CHEMIN}`);
    await onglet.waitForFunction(() => document.readyState === 'complete');
    const textes = (selecteur) => onglet.locator(selecteur).evaluateAll((l) => l.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
    return {
      heures: await textes('.choix__quand'), colles: await textes('.affiche__pastille'), contre: await textes('.papier'), phrases: await textes('.scene__phrase'),
      suivant: await textes('.scene__suivant > span:last-child'), lignes: await textes('#titre-matchs ~ ul .rang__quand'),
    };
  };
  // Lundi 21 décembre, écrite à 19 h 40. Lue à 20 h 59, rien n’a commencé ; à 21 h 05, sans qu’un passage soit revenu, l’heure, l’affiche et la
  // phrase le disent ; et les quatre encres des deux affiches restent là.
  const conseil = 'Quel bar ? Cherche « bar sportif » sur la carte de ton téléphone. Aucun n’annonce encore ses matchs ici.';
  const MATCHS = ['Chelsea – Aston Villa', 'Athletic Bilbao – Betis'];
  servie = await ceSoir({ source, avec: sansBarPublie, maintenant: '2026-12-21T18:40:00Z' });
  expect(await lireA('2026-12-21T19:59:00Z')).toEqual({
    heures: ['21:00'], colles: ['', ''], contre: MATCHS.map((m) => `Appelle un bar, et demande :${aDire(m, ' à 21:00')}`), phrases: [conseil], suivant: [], lignes: ['21:00', '21:00'],
  });
  expect(await lireA('2026-12-21T20:05:00Z')).toEqual({
    heures: ['21:00 Commencé'], colles: ['Commencé', 'Commencé'], contre: MATCHS.map((m) => `Commencé. Demande à un bar :${aDire(m, ' ce soir')}`), phrases: [conseil], suivant: [], lignes: ['21:00', '21:00'],
  });
  await expect(onglet.locator('.choix input:checked ~ .vue .affiche__pastille')).toBeVisible();
  expect(await onglet.locator('.affiche .plaque').evaluateAll((l) => l.map((x) => getComputedStyle(x).opacity))).toEqual(['1', '1', '1', '1']);
  // Écrite à 23 h 08, lue tout de suite, puis à minuit vingt, avant le passage suivant.
  servie = await ceSoir({ source, avec: sansBarPublie, maintenant: '2026-12-21T22:08:00Z' });
  const commences = MATCHS.map((m) => `Commencé. Demande à un bar :${aDire(m, ' ce soir')}`);
  expect(await lireA('2026-12-21T22:09:00Z')).toEqual({ heures: ['21:00 Commencé'], colles: ['Commencé', 'Commencé'], contre: commences, phrases: [], suivant: ['Tout a commencé. Prochain coup d’envoi : demain à 21:00, Inter – Lazio'], lignes: ['Commencé à 21:00', 'Commencé à 21:00'] });
  expect(await lireA('2026-12-21T23:20:00Z')).toMatchObject({ colles: ['Joué', 'Joué'], phrases: [], suivant: ['Tout est joué. Prochain coup d’envoi : mardi 22 à 21:00, Inter – Lazio'], lignes: ['Joué à 21:00', 'Joué à 21:00'] });
});

// Trois jurés, le 22 décembre 2026 : à l’ordinateur, 250 px de papier vide sous « Marseille ». Les villes vont là où les deux pages de la
// feuille finissent ensemble (ouVontLesVilles) ; un blanc de deux lignes au plus, quel que soit le soir.
test('dans le navigateur : à l’ordinateur, les deux pages de la feuille finissent ensemble, un soir à un match, à deux, tout commencé, sans match', async ({ browser }) => {
  test.setTimeout(180_000);
  const source = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
  const ORIGINE_DU_TEST = 'https://baromatch.test';
  const TYPES = { '.css': 'text/css', '.woff2': 'font/woff2' };
  for (const [soir, maintenant] of [['un match', '2026-12-22T18:40:00Z'], ['deux matchs', '2026-12-21T18:40:00Z'], ['tout commencé', '2026-12-21T22:08:00Z'], ['sans match', '2026-12-23T18:40:00Z']]) {
    const p = await ceSoir({ source, avec: sansBarPublie, maintenant });
    for (const width of [1280, 1920]) {
      const contexte = await browser.newContext({ viewport: { width, height: 900 }, javaScriptEnabled: true });
      const onglet = await contexte.newPage();
      await onglet.route(`${ORIGINE_DU_TEST}/**`, (route) => {
        const { pathname } = new URL(route.request().url());
        if (pathname === CHEMIN) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: p.contenu });
        const type = TYPES[path.extname(pathname)];
        return type ? route.fulfill({ contentType: type, body: readFileSync(path.join(racine, pathname)) }) : route.fulfill({ status: 404, body: '' });
      });
      await onglet.goto(`${ORIGINE_DU_TEST}${CHEMIN}`);
      await onglet.evaluate(() => document.fonts.ready);
      const ecart = await onglet.evaluate(() => {
        const f = document.querySelector('.feuille--soir').getBoundingClientRect();
        const bas = (l) => Math.max(...l.map((x) => x.lastElementChild.getBoundingClientRect().bottom));
        const pages = [...document.querySelectorAll('.feuille--soir > .feuille__page')];
        const large = pages.filter((x) => x.getBoundingClientRect().width > f.width / 2);
        const gauche = pages.filter((x) => !large.includes(x) && x.getBoundingClientRect().left < f.left + f.width / 2);
        const droite = pages.filter((x) => !large.includes(x) && !gauche.includes(x));
        return Math.round(Math.abs(bas(gauche) - bas(droite)));
      });
      expect(ecart, `${soir}, ${width} px`).toBeLessThanOrEqual(160);
      await contexte.close();
    }
  }
});

test('dans le navigateur : l’heure qui se répète s’écrit de la même encre que les autres ; un trait sépare deux heures, jamais deux matchs à la même', async ({ page: onglet }) => {
  const p = await ceSoir({ source: `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`, avec: sansBarPublie, maintenant: '2026-12-26T08:00:00Z' });
  await onglet.route('https://baromatch.test/**', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === CHEMIN) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: p.contenu });
    return pathname.endsWith('.css') ? route.fulfill({ contentType: 'text/css', body: readFileSync(path.join(racine, pathname)) }) : route.fulfill({ status: 404, body: '' });
  });
  await onglet.goto(`https://baromatch.test${CHEMIN}`);
  const lignes = await onglet.locator('[aria-labelledby="titre-matchs"] .rangs > li').evaluateAll((liste) => liste.map((li) => {
    const heure = li.querySelector('.rang__quand b');
    const { color, fontWeight, opacity } = getComputedStyle(heure);
    return { heure: heure.textContent, encre: `${color} ${fontWeight} ${opacity}`, trait: getComputedStyle(li.querySelector('.rang')).borderTopColor !== 'rgba(0, 0, 0, 0)' };
  }));
  expect(new Set(lignes.map((l) => l.heure)).size, 'des heures qui se répètent').toBeLessThan(lignes.length);
  expect(new Set(lignes.map((l) => l.encre)).size).toBe(1);
  expect(lignes.slice(1).map((l) => l.trait)).toEqual(lignes.slice(1).map((l, i) => l.heure !== lignes[i].heure));
});

test('dans le navigateur : la phrase des places tient ses trois heures, puis laisse sa place à celle sans nombre', async ({ page: onglet }) => {
  const source = scenarioModifie((brut) => ({
    ...brut,
    matchNights: brut.matchNights.map((n) => (n.id === 'n-gones-ce-soir'
      ? { ...n, status: 'OPEN', remainingPlatformSeats: 12, isSoldOut: false, reservationsOpen: true } : n)),
  }));
  const p = await ceSoir({ source, avec: ouverte, maintenant: '2026-10-23T17:17:00Z' });
  // La page servie de son adresse, avec places.js tel qu’il est publié (sa politique de sécurité : les scripts du site).
  const ORIGINE_DU_TEST = 'https://baromatch.test';
  await onglet.route(`${ORIGINE_DU_TEST}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === CHEMIN) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: p.contenu });
    if (pathname === '/places.js') return route.fulfill({ contentType: 'text/javascript', body: readFileSync(path.join(racine, 'places.js'), 'utf8') });
    return route.fulfill({ status: 404, body: '' });
  });
  const phrase = onglet.locator('.regarder-carte__places');
  const lire = async (heure) => {
    await onglet.clock.setFixedTime(new Date(heure));
    await onglet.goto(`${ORIGINE_DU_TEST}${CHEMIN}`);
    await onglet.waitForFunction(() => document.readyState === 'complete');
    return phrase.innerText();
  };
  // Pendant les trois heures de la page, et jusqu’à la dernière seconde : le nombre, avec son heure.
  expect(await lire('2026-10-23T17:17:00Z')).toBe('À 19:17, 12 places à réserver dans l’appli.');
  expect(await lire('2026-10-23T20:16:59Z')).toBe('À 19:17, 12 places à réserver dans l’appli.');
  // Le passage suivant n’est pas venu : plus de nombre, la phrase qui reste vraie.
  expect(await lire('2026-10-23T20:17:00Z')).toBe('Les places qui restent sont dans l’appli.');
  expect(await lire('2026-10-24T09:00:00Z')).toBe('Les places qui restent sont dans l’appli.');
  await expect(phrase).toHaveCount(1);
  // La page restée ouverte : à l’heure dite, la phrase change d’elle-même, sans recharger.
  const ouvert = await onglet.context().browser().newContext();
  const ouvrir = async (heure) => {
    const page = await ouvert.newPage();
    await page.route(`${ORIGINE_DU_TEST}/**`, (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === CHEMIN) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: p.contenu });
      if (pathname === '/places.js') return route.fulfill({ contentType: 'text/javascript', body: readFileSync(path.join(racine, 'places.js'), 'utf8') });
      return route.fulfill({ status: 404, body: '' });
    });
    await page.clock.install({ time: new Date(heure) });
    await page.goto(`${ORIGINE_DU_TEST}${CHEMIN}`);
    await page.waitForFunction(() => document.readyState === 'complete');
    return page;
  };
  const NOMBRE = 'À 19:17, 12 places à réserver dans l’appli.';
  const SANS_NOMBRE = 'Les places qui restent sont dans l’appli.';
  const reste = await ouvrir('2026-10-23T20:15:00Z');
  const laPhrase = reste.locator('.regarder-carte__places');
  expect(await laPhrase.innerText()).toBe(NOMBRE);
  await reste.clock.runFor(60_000);
  expect(await laPhrase.innerText()).toBe(NOMBRE);
  await reste.clock.runFor(61_000);
  expect(await laPhrase.innerText()).toBe(SANS_NOMBRE);
  // Une page dont l’heure a passé sans qu’aucun minuteur ne sonne (téléphone en veille, onglet gelé) :
  // l’horloge avance, le minuteur de 20:17 reste muet.
  const enVeille = async () => {
    const page = await ouvrir('2026-10-23T20:15:00Z');
    await page.clock.pauseAt(new Date('2026-10-23T20:16:00Z'));
    await page.clock.setSystemTime(new Date('2026-10-23T20:30:00Z'));
    return page;
  };
  // Rouverte par « Précédent » depuis le cache du navigateur : relue. Un simple affichage, hors cache : rien ne change.
  const retour = await enVeille();
  const phraseRetour = retour.locator('.regarder-carte__places');
  await retour.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false })));
  expect(await phraseRetour.innerText()).toBe(NOMBRE);
  await retour.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  expect(await phraseRetour.innerText()).toBe(SANS_NOMBRE);
  // Revenue au premier plan (onglet retrouvé, téléphone déverrouillé) : relue ; passée en arrière-plan : rien ne change.
  const cachee = await enVeille();
  const phraseCachee = cachee.locator('.regarder-carte__places');
  const devient = (masquee) => cachee.evaluate((m) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => m });
    document.dispatchEvent(new Event('visibilitychange'));
  }, masquee);
  await devient(true);
  expect(await phraseCachee.innerText()).toBe(NOMBRE);
  await devient(false);
  expect(await phraseCachee.innerText()).toBe(SANS_NOMBRE);
  // Une heure à plus de 24,8 jours (la plus longue attente d’un minuteur) : la phrase attend, sans relire en boucle.
  const tot = await ouvrir('2026-09-01T12:00:00Z');
  await tot.evaluate(() => {
    window.relectures = 0;
    const minuteur = window.setTimeout;
    window.setTimeout = (...args) => { window.relectures += 1; return minuteur(...args); };
  });
  await tot.clock.runFor(1_000);
  expect(await tot.evaluate(() => window.relectures)).toBe(0);
  expect(await tot.locator('.regarder-carte__places').innerText()).toBe(NOMBRE);
  await ouvert.close();
  // Sans JavaScript, la phrase telle qu’écrite, avec son heure.
  const contexte = await onglet.context().browser().newContext({ javaScriptEnabled: false });
  const sansScript = await contexte.newPage();
  await sansScript.route(`${ORIGINE_DU_TEST}/**`, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: p.contenu }));
  await sansScript.goto(`${ORIGINE_DU_TEST}${CHEMIN}`);
  expect(await sansScript.locator('.regarder-carte__places').innerText()).toBe('À 19:17, 12 places à réserver dans l’appli.');
  await contexte.close();
});

test('écrite : dans la liste blanche, au plan du site et à IndexNow seulement indexable, et sortie quand elle ne l’est plus', async () => {
  for (const permis of ['ce-soir/index.html', 'ce-soir/partage.jpg']) expect(estPermis(permis), permis).toBe(true);
  for (const refuse of ['ce-soir/autre.html', 'ce-soir/x/index.html', 'ce-soir/badge.svg', 'ce-soir/../index.html', 'ce-soir/x/partage.jpg', 'ce-soir/partage.png']) expect(estPermis(refuse), refuse).toBe(false);
  const sortie = dossierVide();
  const passer = async (maintenant, avec) => construire({ source: `scenario:${SCENARIO}`, sortie, maintenant: Date.parse(maintenant), racine, contenu: avec, rendu: await renduDesTests() });
  const plan = () => readFileSync(path.join(sortie, 'sitemap.xml'), 'utf8');
  const adresse = 'https://baromatch.fr/ce-soir/';
  const indexable = await passer(VENDREDI, contenu);
  expect(existsSync(path.join(sortie, 'ce-soir', 'index.html'))).toBe(true);
  expect(plan()).toContain(`<url><loc>${adresse}</loc><lastmod>2026-10-23</lastmod></url>`);
  expect(indexable.changees).toContain(adresse);
  expect(indexable.etat.pages[CHEMIN]).toMatchObject({ type: 'ce-soir', indexable: true, change: '2026-10-23' });
  // Le même soir, rien n’a changé : ni nouvelle date, ni IndexNow.
  const pareil = await passer('2026-10-23T08:30:00Z', contenu);
  expect(pareil.changees).not.toContain(adresse);
  // Plus aucun vrai bar, mais des matchs à venir : elle reste au plan, et IndexNow apprend qu’elle a changé (elle ne nomme plus de bar).
  const ecrite = () => readFileSync(path.join(sortie, 'ce-soir', 'index.html'), 'utf8');
  const sansBar = await passer('2026-10-23T09:00:00Z', { ...contenu, publies: [] });
  expect(plan()).toContain(`<loc>${adresse}</loc>`);
  expect(sansBar.changees).toContain(adresse);
  expect(ecrite()).toContain('<meta name="robots" content="max-image-preview:large">');
  // Plus un seul match à montrer (le dernier du scénario est joué) : la page passe en noindex, sort du plan du site, et IndexNow est prévenu.
  const vide = await passer('2026-11-21T09:00:00Z', { ...contenu, publies: [] });
  expect(plan()).not.toContain(adresse);
  expect(plan().match(/<loc>/g).length).toBe(plan().match(/<url>/g).length);
  expect(vide.changees).toContain(adresse);
  expect(ecrite()).toContain('<meta name="robots" content="noindex">');
  // Revenue, elle n’est écrite qu’une fois dans le plan du site.
  await passer('2026-11-21T09:30:00Z', contenu);
  expect(plan().split(adresse).length - 1).toBe(1);
});

test('les liens vers « Ce soir » : depuis l’accueil, la semaine et chaque page de ville', async () => {
  const { site } = await ceSoir();
  const lien = '<a href="/ce-soir/">Où regarder le match ce soir</a>';
  expect(site.pages.find((x) => x.chemin === '/matchs/').contenu).toContain(lien);
  const villes = site.pages.filter((x) => x.type === 'ville');
  expect(villes.length).toBeGreaterThan(3);
  for (const ville of villes) expect(ville.contenu, ville.chemin).toContain(lien);
  // L’accueil : « Ce soir » est dans le menu, et la liste du jour y mène quand elle ne dit pas tout (le fichier existe : tests/liens.spec.mjs le suit).
  const accueil = readFileSync(path.join(racine, 'index.html'), 'utf8');
  expect(accueil).toContain('<a class="menu__lien" href="/ce-soir/">Ce soir</a>');
  const bloc = blocDeLaSemaine({ donnees: site.donnees, textes: site.contenu.textes, maintenant: site.donnees.maintenant });
  const duJour = matchsDeLAccueil(site.donnees, site.donnees.maintenant);
  if (duJour.length > MATCHS_DE_L_ACCUEIL) expect(bloc).toMatch(/<p class="soir__suite"><a class="lien-trait" href="\/(ce-soir|matchs)\/">Tous les matchs (de ce soir|du jour|de la semaine)<\/a><\/p>/);
  else expect(bloc).not.toContain('soir__suite');
});

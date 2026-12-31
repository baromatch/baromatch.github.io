// Le générateur des pages « Où regarder le match », sans navigateur : les données (vrais bars, doublons, heure de
// Paris, villes), les pages qu’il écrit (indexation, plan du site, données structurées, badge) et les seuls chemins
// qu’il a le droit de toucher. Le scénario inventé (tests/donnees/scenario.json) se lit à l’heure du vendredi
// 23 octobre 2026 ; la copie réduite des listes publiques (tests/donnees/capture) à celle de son enregistrement.
import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { sansInsignes } from './outils/insignes.mjs';
import { contenuDuScenario, PUBLIES_DU_SCENARIO, renduDesTests } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { lireLaSource } from '../generateur/sources.mjs';
import { arrondissementDe, clubDe, indexerLesClubs, lireLAdresse, nomInterdit, offreInterdite, preparer, raisonDEcarter, villeDe } from '../generateur/donnees.mjs';
import { motDAlcool } from '../generateur/alcool.mjs';
import { heureDeParis, isoDeParis, jourDeParis, quandEnLettres } from '../generateur/heure.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { cheminDeLaCompetition, TEXTES_SUIVRE, unSuiviJoue } from '../generateur/suivre.mjs';
import { fabriquerLesPages, SEUILS } from '../generateur/pages.mjs';
import { blocsDe, chargerLeVocabulaire, validerLaPage, validerUnBloc } from '../generateur/validateur.mjs';
import { controlerLaPage, texteVisible } from '../generateur/controle.mjs';
import { lireLeCadre, PAGES_DU_CADRE } from '../generateur/cadre.mjs';
import { insecables, offre as offreAffichee } from '../generateur/gabarits.mjs';
import { echapper } from '../generateur/texte.mjs';
import { auBar } from '../generateur/jsonld.mjs';
import { construire, verifierLesListes } from '../generateur/construire.mjs';
import { ecrireUnFichier, estPermis } from '../generateur/etat.mjs';
import { anonymiser, reduire } from '../generateur/outils/reduire-capture.mjs';
import { adressesCitees, raisonDeNePasGarder } from '../generateur/refus.mjs';
import { prevenirIndexNow, publierLesPages, reglagesIndexNow, requeteIndexNow } from '../generateur/publier.mjs';
import { TEXTES_EN } from '../generateur/anglais.mjs';

const SCENARIO = path.join(racine, 'tests', 'donnees', 'scenario.json');
const CAPTURE = path.join(racine, 'tests', 'donnees', 'capture');
const VENDREDI = Date.parse('2026-10-23T08:00:00Z');
const ENREGISTREMENT = Date.parse('2026-10-15T19:44:29Z');
// Le contenu du dépôt, et les bars du scénario dans la liste des bars publiés (vide dans le dépôt aujourd’hui).
const contenu = contenuDuScenario();
// Les pages des clubs et des compétitions suivis (suivre.mjs), toutes avec un match à venir dans la copie enregistrée.
const PAGES_SUIVIES = [
  ...['psg', 'om', 'ol', 'lille', 'lens', 'monaco', 'nice', 'rennes'].map((cle) => `/matchs/club/${cle}/`),
  ...['ligue-1', 'ligue-des-champions', 'ligue-europa', 'ligue-conference', 'premier-league', 'liga', 'serie-a', 'bundesliga'].map((cle) => `/matchs/competition/${cle}/`),
];
// Les pages de compétition en anglais (anglais.mjs) : la même règle que leurs jumelles.
const COMPETITIONS_EN_ANGLAIS = ['/en/champions-league/', '/en/premier-league/', '/en/premier-league/pubs-in-paris/'];

// Le titre (h1) d’une page, lu en entier : une page mise en scène l’écrit ligne par ligne, chacune dans son élément.
const titreDe = (p) => p.contenu.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, '').trim();
// Ce qu’on lit dans un morceau de page, sans dessin ni balise (texteVisible, controle.mjs), et ses liens : [adresse, ce qu’on y lit].
const dit = (html) => texteVisible(html.includes('<body') ? html : `<body>${html}`);
// Ce qu’un arrondissement sans bar dit de Baromatch, sous « Appelle un bar, et demande : … » : ce qui n’y est pas encore, « Bientôt » en tête.
const BIENTOT = /Bientôt, plus besoin d’appeler\s: Baromatch te trouve le bar et garde ta place\./;
const liensDe = (html) => [...html.matchAll(/<a\b[^>]*? href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(([, adresse, dedans]) => [adresse, dit(dedans)]);
// La scène d’une page (la table, le titre, l’objet, la phrase et le bouton) : le premier écran, avant la feuille.
const sceneDe = (p) => p.contenu.match(/<section class="scene scene--[\s\S]*?<\/section>/)[0];
// Un jour de « La semaine » : ce que dit son titre, ses lignes (la page du match, et ce qu’on y lit) et leurs heures (datetime).
const jourDe = (html, id) => {
  const [titre, corps] = html.split(`id="${id}">`)[1].split('</section>')[0].split('</h2>');
  return { titre: dit(titre), lignes: liensDe(corps), heures: [...corps.matchAll(/<time [^>]*datetime="([^"]+)"/g)].map((m) => m[1]), dit: dit(corps) };
};
// La fiche de l’appli sur son magasin : le générateur refuse une autre adresse (appli.mjs).
const MAGASIN = 'https://play.google.com/store/apps/details?id=fr.baromatch.app';

const donneesDu = async (source, maintenant) => preparer(await lireLaSource(source), { maintenant, ...contenu });

test.describe('les données', () => {
  test('les bars de démo, d’essai, inactifs ou exclus ne sont jamais de vrais bars', async () => {
    const donnees = await donneesDu(`scenario:${SCENARIO}`, VENDREDI);
    expect(donnees.bars.map((b) => b.nom).sort()).toEqual(['Au Bon Coin', 'La Cave des Gones', 'Le Café des Sports', 'Le Comptoir du Canal', 'Le Zinc des Amis']);
    const essai = 'démo, test ou essai dans le nom, l’adresse ou l’identifiant';
    expect(Object.fromEntries(donnees.ecartes.map((e) => [e.nom, e.raison]))).toEqual({
      'Bar de démo Baromatch': essai,
      'Bar DÉMO Lille': essai,
      'Chez Lucette': 'bar de démonstration',
      'Le Rideau Baissé': 'bar inactif',
      // Les noms d’essai courants, même collés à un chiffre, à « _ » ou à une majuscule.
      'Bar de démonstration': essai,
      'Bar d’essai Baromatch': essai,
      'Bar Test1': essai,
      bar_test: essai,
      Demo2: essai,
      'QA2 Bar': essai,
      TestBar: essai,
      'Bar recette': essai,
      // Un vrai bar écarté à tort (un bar de rugby) : moins grave qu’un faux bar publié, réintégré par la liste
      // « forcer », et signalé dans le journal parce qu’il est dans la liste des bars publiés.
      'L’Essai': essai,
    });
    // Aucune soirée d’un faux bar : le match de Lille, diffusé seulement par deux bars de démo, n’a pas de bar.
    const faux = new Set(donnees.ecartes.map((e) => e.id));
    expect(donnees.soirees.filter((s) => faux.has(s.bar.id))).toEqual([]);
    expect(donnees.matchs.find((m) => m.slug === 'lille-lens-2026-10-26').soirees).toEqual([]);

    // Un mot d’essai entier, sans accents ni capitales, dans le nom, l’adresse ou l’identifiant ; dans un nom ou une
    // adresse, aussi collé à une majuscule, à un chiffre ou à « _ » ; jamais dans un autre mot (« Le Démon »,
    // « Le Testament », « L’Aquarium ») ; la liste d’exclusion, par identifiant ; isDemo, qui n’existe pas encore dans
    // les données, est déjà lu.
    const vide = new Set();
    const rue = '1 rue de Paris, 75001 Paris';
    expect(raisonDEcarter({ name: 'Le Comptoir', address: '1 rue des Tèsts, 75001 Paris' }, vide)).toBe(essai);
    expect(raisonDEcarter({ name: 'Bar Qa', address: rue }, vide)).toBe(essai);
    for (const name of ['Bar staging', 'Sandbox Pub', 'Le Bar fictif', 'Comptoir factice', 'Démonstration', 'bar_qa', 'DEMOBar', 'QABar', 'Démos du soir', 'Bar2Test3']) {
      expect(raisonDEcarter({ name, address: rue }, vide), name).toBe(essai);
    }
    for (const name of ['Le Démon', 'Le Testament', 'Le Contest', 'La Démocratie', 'Testarossa', 'L’Aquarium', 'Les Essaims']) {
      expect(raisonDEcarter({ id: 'b-9', name, address: rue }, vide), name).toBeNull();
    }
    // Un identifiant est opaque : un mot d’essai n’y compte qu’entre deux séparateurs, suivi ou non de chiffres.
    for (const id of ['bar-arrivee-qa-exemple', 'b-demo', 'test_bar_2', 'seed.demo1', 'QA-7']) {
      expect(raisonDEcarter({ id, name: 'Le Comptoir', address: rue }, vide), id).toBe(essai);
    }
    for (const id of ['cmg4x8qa0000test5demo2k1p', 'clx7testq8a0k3', 'b-qatar', 'bar-testament-2']) {
      expect(raisonDEcarter({ id, name: 'Le Comptoir', address: rue }, vide), id).toBeNull();
    }
    expect(raisonDEcarter({ name: 'Le Quai', address: '1 quai de la Gare, 75013 Paris' }, vide)).toBeNull();
    expect(raisonDEcarter({ id: 'b-t1', name: 'L’Essai', address: rue }, vide, new Set(['b-t1']))).toBeNull();
    expect(raisonDEcarter({ id: 'b-1', name: 'Le Quai', address: '1 quai, 75013 Paris' }, new Set(['b-1']))).toBe('liste d’exclusion');
    const force = preparer(await lireLaSource(`scenario:${SCENARIO}`), { maintenant: VENDREDI, ...contenu, forcer: ['b-t1'] });
    expect(force.bars.map((b) => b.nom)).toContain('L’Essai');
    expect(force.bars.map((b) => b.nom)).not.toContain('TestBar');
    // Un bar de la liste des bars publiés écarté comme bar d’essai : toujours dit dans le journal, avec son seul
    // identifiant, le mot et la façon de le remettre ; plus rien une fois réintégré.
    const avertissementDe = (id, mot, ou) => `Bar ${id} écarté alors qu’il est dans la liste des bars publiés : « ${mot} » dans ${ou} le fait passer pour un bar d’essai. Si c’est un vrai bar, écris son identifiant dans « forcer » (generateur/bars-exclus.json).`;
    expect(donnees.avertissements).toEqual(expect.arrayContaining([avertissementDe('b-t1', 'essai', 'son nom'), avertissementDe('b-demo', 'demo', 'son nom'), avertissementDe('b-x7', 'test', 'son nom')]));
    expect(donnees.avertissements.filter((a) => a.includes('bar d’essai'))).toHaveLength(3);
    expect(donnees.avertissements.join('\n')).not.toContain('L’Essai');
    expect(force.avertissements.filter((a) => a.startsWith('Bar b-t1 '))).toEqual([]);
    // La liste « forcer » existe dans bars-exclus.json, vide, et son mode d’emploi est écrit à côté.
    const fichierExclus = JSON.parse(readFileSync(path.join(racine, 'generateur', 'bars-exclus.json'), 'utf8'));
    expect(fichierExclus.forcer).toEqual([]);
    expect(fichierExclus._lisezMoi).toContain('L’Essai');
    expect(fichierExclus._lisezMoi).toContain('mot entier');
    expect(fichierExclus._lisezMoi).toContain('journal');
    expect(fichierExclus._lisezMoi).toContain('forcer');
    const exclu = preparer(await lireLaSource(`scenario:${SCENARIO}`), { maintenant: VENDREDI, ...contenu, exclus: ['b-zinc'] });
    expect(exclu.bars.map((b) => b.nom)).not.toContain('Le Zinc des Amis');
    // La liste d’exclusion ne lit qu’un identifiant : jamais un nom ni une adresse de page dans un fichier public.
    const parAdresse = preparer(await lireLaSource(`scenario:${SCENARIO}`), { maintenant: VENDREDI, ...contenu, exclus: ['le-zinc-des-amis-paris-11'] });
    expect(parAdresse.bars.map((b) => b.nom)).toContain('Le Zinc des Amis');
    expect(fichierExclus._lisezMoi).toContain('identifiant');
  });

  test('un bar n’est publié qu’avec son accord écrit (bars-publies.json), et son nom passe le filtre', async () => {
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    // La liste du dépôt, vide aujourd’hui : aucun vrai bar n’apparaît, chacun attend son accord, le journal ne dit que
    // son identifiant.
    const fichier = JSON.parse(readFileSync(path.join(racine, 'generateur', 'bars-publies.json'), 'utf8'));
    expect(fichier.bars).toEqual([]);
    expect(fichier._lisezMoi).toMatch(/accord écrit/);
    expect(fichier._lisezMoi).toContain('Claude');
    const sansAccord = preparer(brut, { maintenant: VENDREDI, ...chargerLeContenu(racine) });
    expect(sansAccord.bars).toEqual([]);
    expect(sansAccord.soirees).toEqual([]);
    expect(sansAccord.avertissements).toContain('Bar b-zinc écarté : pas dans la liste des bars publiés (generateur/bars-publies.json) : il attend son accord écrit');
    expect(sansAccord.avertissements.join('\n')).not.toContain('Zinc des Amis');
    const site = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: chargerLeContenu(racine) });
    expect(site.pages.filter((p) => p.type === 'bar')).toEqual([]);
    for (const p of site.pages) expect(p.contenu, p.chemin).not.toMatch(/Zinc|Comptoir du Canal|Cave des Gones|Bon Coin|Café des Sports|BarOrPub|regarder-compte"><a/);
    // Un bar de démo ou d’essai reste écarté, même dans la liste.
    expect(PUBLIES_DU_SCENARIO).toEqual(expect.arrayContaining(['b-demo', 'b-x7']));
    const donnees = preparer(brut, { maintenant: VENDREDI, ...contenu });
    expect(donnees.bars.map((b) => b.id)).not.toContain('b-demo');
    expect(donnees.bars.map((b) => b.id)).not.toContain('b-x7');

    // Le nom passe le même filtre que les offres (loi Evin), sans accents ni capitales ; les caractères de contrôle et
    // invisibles sont retirés du nom, de l’adresse et de l’offre avant tout usage ; une ville sans clé écarte le bar.
    const ajout = (id, name, address = '40 Rue de Lappe, 75011 Paris') => ({ id, name, address, isActive: true });
    brut.bars.push(ajout('b-hh', 'Le HAPPY Hour Café'), ajout('b-ob', 'L’Open-Bar du Canal'), ajout('b-tour', 'La Tournée des Grands Ducs'),
      ajout('b-vol', 'Bières à Volonté'), ajout('b-off', 'La Pinte offerte'), ajout('b-cache', 'Le Ha\u200Bppy Hour'),
      ajout('b-ctl', 'Le\u0007 Petit\u202E Zinc\u200D', '41 Rue\nde Lappe,\u0000 75011 Paris'), ajout('b-vide', 'Le Bar du Bout', '1 Rue X, 97411 ***'),
      ajout('b-ok', 'Le Score Bar'));
    brut.matchNights.push({ id: 'n-ctl', status: 'OPEN', bar: { id: 'b-ctl' }, match: { id: 'm-psg-ol' }, offer: { title: 'Planche\u0008 à partager\u200B', priceCents: null, until: null, hasAlcohol: false } });
    const publies = [...PUBLIES_DU_SCENARIO, 'b-hh', 'b-ob', 'b-tour', 'b-vol', 'b-off', 'b-cache', 'b-ctl', 'b-vide', 'b-ok'];
    const filtre = preparer(brut, { maintenant: VENDREDI, ...contenu, publies });
    const raisonDe = (id) => filtre.ecartes.find((x) => x.id === id)?.raison;
    for (const id of ['b-hh', 'b-ob', 'b-tour', 'b-vol', 'b-off', 'b-cache']) expect(raisonDe(id), id).toMatch(/^un mot que le site ne publie pas dans le nom/);
    expect(filtre.avertissements).toContain('Bar b-hh écarté : un mot que le site ne publie pas dans le nom (« happy hour »)');
    expect(raisonDe('b-vide')).toBe('ville illisible dans l’adresse');
    expect(filtre.avertissements).toContain('Bar b-vide écarté : ville illisible dans l’adresse');
    expect(filtre.bars.find((b) => b.id === 'b-ok')).toBeTruthy();
    const propre = filtre.bars.find((b) => b.id === 'b-ctl');
    expect(propre).toMatchObject({ nom: 'Le Petit Zinc', adresse: '41 Rue de Lappe, 75011 Paris', slug: 'le-petit-zinc-paris-11' });
    expect(propre.soirees[0].offre.titre).toBe('Planche à partager');
  });

  test('la copie enregistrée de ce soir : zéro vrai bar (le seul bar est celui de démo)', async () => {
    const donnees = await donneesDu(`capture:${CAPTURE}`, ENREGISTREMENT);
    expect(donnees.bars).toEqual([]);
    expect(donnees.soirees).toEqual([]);
    expect(donnees.ecartes.map((e) => e.nom)).toEqual(['Bar de démo']);
    // 79 matchs reçus, dont un en double (Ligue des champions et UEFA Champions League) : 78.
    expect(donnees.matchs).toHaveLength(78);
  });
  test('la copie publique des listes : aucun identifiant de l’appli, le bar de démo factice, aucun vrai bar', async () => {
    const brut = await lireLaSource(`capture:${CAPTURE}`);
    const ids = [...brut.matches.map((m) => m.id), ...brut.bars.map((b) => b.id), ...brut.matchNights.flatMap((n) => [n.id, n.bar.id, n.match.id])];
    expect(ids.filter((id) => !/^(?:match|soiree|bar)-\d{3}$/.test(id))).toEqual([]);
    expect(brut.bars).toEqual([{ id: 'bar-001', name: 'Bar de démo', address: 'Site de démo - 1 rue de l’Exemple, 75001 Paris', isActive: true, features: null }]);
    // Rendue factice une seconde fois, elle ne change pas ; un vrai bar n’y entre jamais.
    expect(anonymiser(reduire(brut))).toEqual(brut);
    expect(() => anonymiser({ ...brut, bars: [{ id: 'b-1', name: 'Le Zinc des Amis', address: '12 Rue Oberkampf, 75011 Paris' }] })).toThrow(/vrais bars/);
  });


  test('les doublons : un seul match, le nom français de la compétition, toutes les soirées', async () => {
    const donnees = await donneesDu(`scenario:${SCENARIO}`, VENDREDI);
    const barca = donnees.matchs.filter((m) => m.domicile.cle === 'psg' && m.exterieur.cle === 'barca');
    expect(barca).toHaveLength(1);
    expect(barca[0].competition).toBe('Ligue des champions');
    expect(barca[0].ids).toEqual(['m-psg-barca-en', 'm-psg-barca-fr']);
    expect(barca[0].slug).toBe('psg-barca-2026-10-24');
    // Le Zinc annonce la soirée sous les deux identifiants : une seule soirée ; le Comptoir, sous l’autre, la rejoint.
    expect(barca[0].soirees.map((s) => s.bar.nom)).toEqual(['Le Comptoir du Canal', 'Le Zinc des Amis']);

    // Dans la copie de ce soir : PSG – Barça, une seule fois, en Ligue des champions.
    const capture = await donneesDu(`capture:${CAPTURE}`, ENREGISTREMENT);
    const psgBarca = capture.matchs.filter((m) => m.domicile.cle === 'psg' && m.exterieur.cle === 'barca');
    expect(psgBarca.map((m) => [m.slug, m.competition])).toEqual([['psg-barca-2026-10-20', 'Ligue des champions']]);
    // Des séparateurs « - » et « – », et deux matchs à la même heure qui ne sont pas des doublons : chacun garde le sien.
    expect(capture.matchs.filter((m) => m.debut === Date.parse('2026-10-25T16:15:00Z'))).toHaveLength(4);
  });

  test('les noms courts des clubs, Havre AC et Le Havre AC ne font qu’un, et le repli sans sigles', async () => {
    const donnees = await donneesDu(`scenario:${SCENARIO}`, VENDREDI);
    const slugs = donnees.matchs.map((m) => m.slug);
    expect(slugs).toEqual(expect.arrayContaining(['psg-ol-2026-10-25', 'le-havre-auxerre-2026-10-25', 'le-havre-psg-2026-10-30', 'om-lens-2026-10-22']));
    const havre = donnees.matchs.filter((m) => [m.domicile.cle, m.exterieur.cle].includes('le-havre'));
    expect(havre.map((m) => [m.domicile.court, m.domicile.nom])).toEqual([['Le Havre', 'Le Havre AC'], ['Le Havre', 'Le Havre AC']]);

    // Le nom du club dans l’appli, celui de son insigne : pour un club de clubs.json, le premier de ses noms (Havre AC
    // a l’insigne du Havre) ; sinon celui des données ; aucun sans données.
    const index = indexerLesClubs(contenu.clubs);
    expect(clubDe(index, { slug: 'paris-saint-germain', canonicalName: 'Paris Saint-Germain' })).toEqual({ cle: 'psg', court: 'PSG', nom: 'Paris Saint-Germain', slug: 'paris-saint-germain' });
    expect(clubDe(index, { slug: 'havre-ac', canonicalName: 'Havre AC' })).toEqual({ cle: 'le-havre', court: 'Le Havre', nom: 'Le Havre AC', slug: 'le-havre-ac' });
    expect(clubDe(index, { slug: 'fk-bod-glimt', canonicalName: 'FK Bodø/Glimt' })).toEqual({ cle: 'bodo-glimt', court: 'Bodø/Glimt', nom: 'FK Bodø/Glimt', slug: 'fk-bod-glimt' });
    // Un club étranger que la France appelle autrement : son nom d’ici, la même clé (donc la même adresse) qu’avant.
    expect(clubDe(index, null, 'Como 1907')).toEqual({ cle: 'como-1907', court: 'Côme', nom: 'Como 1907', slug: 'como-1907' });
    // Un club que clubs.json ne connaît pas : le nom des données, tel quel.
    expect(clubDe(index, null, 'Exemple 1907')).toEqual({ cle: 'exemple-1907', court: 'Exemple 1907', nom: 'Exemple 1907' });
    expect(clubDe(index, { slug: 'sk-sturm-graz', canonicalName: 'SK Sturm Graz' }).court).toBe('Sturm Graz');
    expect(clubDe(index, null, 'Exemple 1907').court).toBe('Exemple 1907');
    // Chaque club de la copie de ce soir a un nom court sans sigle (sauf le Paris FC, dont c’est le nom).
    const capture = await donneesDu(`capture:${CAPTURE}`, ENREGISTREMENT);
    const courts = new Set(capture.matchs.flatMap((m) => [m.domicile.court, m.exterieur.court]));
    expect([...courts].filter((nom) => nom !== 'Paris FC' && /\b(?:FC|AC|CF|SC|AS|SSC|UD|KV|BC|SK|FK|RC|OGC|AJ)\b/.test(nom))).toEqual([]);
  });

  test('un club sans lettre latine : l’adresse du match prend son identifiant, jamais « --2026-10-26 », et aucun faux doublon', async () => {
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    const PSG = { slug: 'paris-saint-germain', canonicalName: 'Paris Saint-Germain' };
    brut.matches.push(
      { id: 'cmshakhtar01', startAt: '2026-10-26T17:45:00.000Z', league: 'Ligue des champions', homeTeam: 'Шахтар Донецьк', awayTeam: 'Динамо Київ', homeClub: null, awayClub: null },
      { id: 'cmzenit02', startAt: '2026-10-26T17:45:00.000Z', league: 'Premier League russe', homeTeam: 'Зенит', awayTeam: 'Спартак', homeClub: null, awayClub: null },
      { id: 'cmpsg03', startAt: '2026-10-29T20:00:00.000Z', league: 'Ligue des champions', homeTeam: 'Шахтар Донецьк', awayTeam: 'Paris Saint-Germain', homeClub: null, awayClub: PSG },
    );
    const donnees = preparer(brut, { maintenant: VENDREDI, ...contenu });
    const parId = (id) => donnees.matchs.find((m) => m.ids.includes(id));
    // Deux matchs à la même heure entre clubs sans lettre latine : deux matchs, pas un doublon.
    expect(parId('cmshakhtar01')).not.toBe(parId('cmzenit02'));
    expect(['cmshakhtar01', 'cmzenit02', 'cmpsg03'].map((id) => parId(id).slug)).toEqual(['match-cmshakhtar01-2026-10-26', 'match-cmzenit02-2026-10-26', 'match-cmpsg03-2026-10-29']);
    for (const m of donnees.matchs) expect(m.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    // Le nom s’affiche tel quel, et le club se reconnaît d’un match à l’autre.
    expect(parId('cmshakhtar01').domicile.court).toBe('Шахтар Донецьк');
    expect(parId('cmshakhtar01').domicile.cle).toBe(parId('cmpsg03').domicile.cle);
    expect(parId('cmshakhtar01').domicile.cle).not.toBe(parId('cmzenit02').domicile.cle);
    // Un club que l’appli nomme en lettres latines garde l’adresse faite de ce nom.
    expect(clubDe(indexerLesClubs(contenu.clubs), { slug: 'shakhtar-donetsk', canonicalName: 'Шахтар Донецьк' }).cle).toBe('shakhtar-donetsk');
    // Les pages : à leur adresse, contrôlées, et le prochain match du club mène à la sienne.
    const site = await construireEnMemoire({ brut, maintenant: VENDREDI, racine, contenu });
    expect(site.refusees.map((p) => p.chemin)).toEqual([]);
    const page = site.pages.find((p) => p.chemin === '/matchs/match-cmshakhtar01-2026-10-26/');
    // Le titre dit déjà les deux noms entiers : la ligne du nom entier ne les redit pas (liste B2, défaut 17).
    expect(titreDe(page)).toBe('Шахтар Донецьк – Динамо Київ');
    expect(page.contenu).not.toContain('class="regarder-affiche"');
    const suite = liensDe(page.contenu.split('id="titre-prochains"')[1].split('</section>')[0]);
    expect(suite.find(([adresse]) => adresse === '/matchs/match-cmpsg03-2026-10-29/')?.[1]).toMatch(/^Шахтар Донецьк – PSG /);
  });

  test('l’heure de Paris, des deux côtés du changement d’heure du 25 octobre', async () => {
    // Samedi 24 : Paris est à +02:00 ; dimanche 25 après 3 h : +01:00.
    expect(quandEnLettres(Date.parse('2026-10-24T19:00:00Z'))).toBe('samedi 24 octobre · 21:00');
    expect(isoDeParis(Date.parse('2026-10-24T19:00:00Z'))).toBe('2026-10-24T21:00:00+02:00');
    expect(quandEnLettres(Date.parse('2026-10-25T19:45:00Z'))).toBe('dimanche 25 octobre · 20:45');
    expect(isoDeParis(Date.parse('2026-10-25T19:45:00Z'))).toBe('2026-10-25T20:45:00+01:00');
    expect(isoDeParis(Date.parse('2026-10-25T13:00:00Z'))).toBe('2026-10-25T14:00:00+01:00');
    // La nuit du changement : 00:30 UTC est 02:30 en heure d’été, 01:30 UTC est 02:30 en heure d’hiver.
    expect(isoDeParis(Date.parse('2026-10-25T00:30:00Z'))).toBe('2026-10-25T02:30:00+02:00');
    expect(isoDeParis(Date.parse('2026-10-25T01:30:00Z'))).toBe('2026-10-25T02:30:00+01:00');
    // Le jour d’un match tard le soir est celui de Paris, pas celui d’UTC.
    expect(jourDeParis(Date.parse('2026-10-31T23:30:00Z'))).toBe('2026-11-01');
    expect(quandEnLettres(Date.parse('2026-10-31T23:30:00Z'))).toBe('dimanche 1er novembre · 00:30');
    // Une heure provisoire ne s’affiche pas.
    const donnees = await donneesDu(`scenario:${SCENARIO}`, VENDREDI);
    const provisoire = donnees.matchs.find((m) => m.slug === 'ol-angers-2026-10-31');
    expect(provisoire.heureConfirmee).toBe(false);
    expect(quandEnLettres(provisoire.debut, provisoire.heureConfirmee)).toBe('samedi 31 octobre · heure à confirmer');
  });

  test('la ville et l’arrondissement d’un bar, lus dans son adresse', async () => {
    expect(lireLAdresse('Site QA - 1 rue de l’Exemple, 75001 Paris')).toEqual({ rue: 'Site QA - 1 rue de l’Exemple', codePostal: '75001', ville: 'Paris' });
    expect(lireLAdresse('3 Place Sainte-Anne 35000 Rennes, France')).toEqual({ rue: '3 Place Sainte-Anne', codePostal: '35000', ville: 'Rennes' });
    expect(lireLAdresse('Quelque part à Paris')).toBeNull();
    // Un vrai bar dont l’adresse est écrite autrement ne disparaît pas ; « Paris 11e » reste juste.
    const oberkampf = { rue: '12 Rue Oberkampf', codePostal: '75011', ville: 'Paris' };
    for (const ecrite of ['12 Rue Oberkampf, 75011, Paris', '12 Rue Oberkampf, Paris 75011', '12 Rue Oberkampf, 75011 Paris, FR', '12 Rue Oberkampf, 75011 Paris 11e']) {
      expect(lireLAdresse(ecrite), ecrite).toEqual(oberkampf);
    }
    expect(lireLAdresse('12 rue Oberkampf 75011 PARIS')).toEqual({ ...oberkampf, rue: '12 rue Oberkampf' });
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    brut.bars.find((b) => b.id === 'b-zinc').address = '12 rue Oberkampf 75011 PARIS';
    const zinc = preparer(brut, { maintenant: VENDREDI, ...contenu }).bars.find((b) => b.id === 'b-zinc');
    expect([zinc.slug, zinc.quartier, zinc.adresse]).toEqual(['le-zinc-des-amis-paris-11', 'Paris 11e', '12 rue Oberkampf, 75011 Paris']);
    const villes = contenu.villes;
    expect(villeDe(villes, '75011', 'Paris')).toEqual({ cle: 'paris', nom: 'Paris' });
    expect(villeDe(villes, '59800', 'Lille')).toEqual({ cle: 'lille', nom: 'Lille' });
    expect(villeDe(villes, '35000', 'Rennes')).toEqual({ cle: 'rennes', nom: 'Rennes' });
    expect(arrondissementDe('paris', 'Paris', '75001')).toEqual({ numero: 1, libelle: 'Paris 1er', ancre: 'paris-1' });
    expect(arrondissementDe('paris', 'Paris', '75116').libelle).toBe('Paris 16e');
    expect(arrondissementDe('lyon', 'Lyon', '69003')).toEqual({ numero: 3, libelle: 'Lyon 3e', ancre: 'lyon-3' });
    expect(arrondissementDe('marseille', 'Marseille', '13001').libelle).toBe('Marseille 1er');
    expect(arrondissementDe('lille', 'Lille', '59000')).toBeNull();

    const donnees = await donneesDu(`scenario:${SCENARIO}`, VENDREDI);
    const parNom = Object.fromEntries(donnees.bars.map((b) => [b.nom, [b.ville.cle, b.quartier, b.slug]]));
    expect(parNom).toEqual({
      'Le Zinc des Amis': ['paris', 'Paris 11e', 'le-zinc-des-amis-paris-11'],
      'Le Comptoir du Canal': ['paris', 'Paris 10e', 'le-comptoir-du-canal-paris-10'],
      'La Cave des Gones': ['lyon', 'Lyon 2e', 'la-cave-des-gones-lyon-2'],
      'Au Bon Coin': ['lyon', 'Lyon 2e', 'au-bon-coin-lyon-2'],
      'Le Café des Sports': ['rennes', 'Rennes', 'le-cafe-des-sports-rennes'],
    });
  });

  test('les offres : telles que le bar les a écrites, la mention santé sauf sans alcool, jamais un mot interdit', async () => {
    const donnees = await donneesDu(`scenario:${SCENARIO}`, VENDREDI);
    const offre = (bar, slug) => donnees.soirees.find((s) => s.bar.nom === bar && s.match.slug === slug).offre;
    // Loi Evin : une offre avec alcool (ou sans hasAlcohol à false) ne se publie pas ; à sa place, « Une offre du bar
    // dans l’appli », sans titre ni prix. Seule une offre que le bar dit sans alcool se montre, avec son heure limite.
    expect(offre('Le Zinc des Amis', 'psg-ol-2026-10-25')).toEqual({ dansLAppli: true });
    expect(offre('Le Comptoir du Canal', 'psg-barca-2026-10-24')).toEqual({ titre: 'Menu burger et frites maison', prixCentimes: 1500, jusqua: Date.parse('2026-10-24T18:00:00.000Z') });
    expect(offre('Le Comptoir du Canal', 'le-havre-psg-2026-10-30')).toEqual({ dansLAppli: true });
    const sansMot = await lireLaSource(`scenario:${SCENARIO}`);
    const burger = sansMot.matchNights.find((n) => n.id === 'n-comptoir-barca');
    for (const hasAlcohol of [undefined, null, 'false', 0, true]) {
      burger.offer = { ...burger.offer, hasAlcohol };
      expect(preparer(sansMot, { maintenant: VENDREDI, ...contenu }).soirees.find((s) => s.id === 'n-comptoir-barca').offre, String(hasAlcohol)).toEqual({ dansLAppli: true });
    }
    // Une offre dite sans alcool qui en nomme un ne se montre pas non plus : rien d’alcoolisé n’est jamais écrit, donc
    // jamais de mention santé à mettre dessous.
    burger.offer = { ...burger.offer, title: 'Planche et verre de vin', hasAlcohol: false, until: null };
    expect(preparer(sansMot, { maintenant: VENDREDI, ...contenu }).soirees.find((s) => s.id === 'n-comptoir-barca').offre).toEqual({ dansLAppli: true });
    expect(offreAffichee({ titre: 'Menu burger', prixCentimes: 1200, jusqua: null }, contenu.textes)).not.toContain('regarder-offre__sante');
    expect(donnees.avertissements.filter((a) => a.startsWith('Offre'))).toEqual(['Offre de « Le Comptoir du Canal » non affichée : elle pousse à boire (« happy hour »), ce que le site ne publie pas']);
    // Loi Evin, sans accents ni capitales : la gratuité près d’une boisson, une quantité, une récompense ne
    // s’affichent pas ; le passage continue, avec un avertissement par offre écartée.
    const poussentABoire = ['Pinte offerte à chaque but du PSG', 'Tournee generale a la mi-temps', 'Shot offert', 'Deux bières pour le prix d’une',
      'Open bar pendant le match', 'Bières à volonté', '2 pour 1 sur les cocktails', 'HAPPY-HOUR', 'Une pinte achetée, une offerte', 'Boisson gratuite'];
    for (const titre of poussentABoire) expect(offreInterdite(titre), titre).not.toBeNull();
    for (const titre of ['Pinte et planche à partager', 'Menu burger et boisson fraîche']) expect(offreInterdite(titre), titre).toBeNull();
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    const zinc = brut.matchNights.find((n) => n.id === 'n-zinc-psg-ol');
    zinc.offer = { ...zinc.offer, title: 'Shot offert' };
    const sansShot = preparer(brut, { maintenant: VENDREDI, ...contenu });
    expect(sansShot.soirees.find((s) => s.id === 'n-zinc-psg-ol').offre).toEqual({ dansLAppli: true });
    expect(sansShot.avertissements).toContain('Offre de « Le Zinc des Amis » non affichée : elle pousse à boire (« offert … shot »), ce que le site ne publie pas');
    // Une soirée annulée ne compte pas ; une soirée complète (CLOSED) reste annoncée.
    expect(donnees.soirees.filter((s) => s.bar.nom === 'Le Comptoir du Canal' && s.match.slug === 'psg-ol-2026-10-25')).toEqual([]);
    expect(donnees.bars.find((b) => b.nom === 'La Cave des Gones').soirees.map((s) => s.match.slug)).toEqual(['brest-nice-2026-10-23', 'psg-ol-2026-10-25']);
  });

  test('loi Evin : une offre qui nomme un alcool, ou qui parle d’une remise ou d’une gratuité, ne montre ni son titre ni son prix', async () => {
    // Les mots de l’appli, lus comme elle (les cas de ses propres tests) : seul « sans alcool » y échappe.
    const casDeLAppli = [
      ['Pinte 5 €', 'Pinte'], ['La pinte à 5 €', 'pinte'], ['2 DEMIS achetés, le 3e offert', 'DEMIS'], ['Bière pression 4 €', 'Bière'],
      ['biere a 4 euros', 'biere'], ['Verre de vin rouge', 'vin'], ['Rosé bien frais', 'Rosé'], ['Coupe de champagne si Paris gagne', 'champagne'],
      ['Cocktails à 8 €', 'Cocktails'], ['Shot offert à chaque but', 'Shot'], ['Whisky coca', 'Whisky'], ['Gin tonic 9 €', 'Gin'],
      ['Apéro jusqu’au coup d’envoi', 'Apéro'], ['Planche apéritive et 2 apéritifs', 'apéritive'], ['Bière sans alcool 4 €', null],
      ['Pinte de bière sans alcool', null], ['Cocktails sans alcool', null], ['Softs et boissons sans alcool', null],
      ['Pinte 5 € ou cocktail sans alcool', 'Pinte'], ['Nachos offerts', null], ['Menu burger 12 €', null], ['Gingembre frais', null],
      ['Ti-punch maison', 'punch'], ['Pinte ou soft sans alcool', 'Pinte'], ['Pinte (ou version sans alcool) 5 €', 'Pinte'],
      ['Bière blonde sans alcool', null], ['Demi-tarif sur les frites', null], ['Une demi-heure offerte', null], ['Demi à 3 €', 'Demi'],
      ['Pichet de rouge', 'Pichet'], ['Heineken 5 €', 'Heineken'], ['1664 à 6 €', '1664'], ['Jägermeister offert', 'Jägermeister'],
      ['Happy hour 18 h – 20 h', 'Happy hour'], ['Vin, bière sans alcool', 'Vin'], ['Pinte + bière sans alcool', 'Pinte'],
      ['Bière-pression sans alcool', null], ['Vin - bière sans alcool', 'Vin'], ['Pinte\nBière sans alcool', 'Pinte'],
      ['Bière sans alcool', null], ['Happyhour 18 h', 'Happyhour'], ['Verre de rouge 4 €', 'rouge'], ['Kro 3 €', 'Kro'],
      ['Panaché', 'Panaché'], ['Carton rouge : nachos offerts', null], ['Screenshot du score = café offert', null],
    ];
    for (const [titre, mot] of casDeLAppli) expect(motDAlcool(titre), titre).toBe(mot);
    // L’argot que le site ajoute à la liste de l’appli.
    expect(['Une binouze et des frites', 'Girafe à partager', 'Bibine du match'].map(motDAlcool)).toEqual(['binouze', 'Girafe', 'Bibine']);

    // Cochée « sans alcool » par le bar, une offre qui nomme un alcool reste « Une offre du bar dans l’appli » : ni titre,
    // ni prix (les exemples de la revue, et un mot coupé par un caractère invisible ou un retour à la ligne).
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    const soiree = brut.matchNights.find((n) => n.id === 'n-comptoir-barca');
    const offreDu = (title) => {
      soiree.offer = { title, priceCents: 500, until: null, hasAlcohol: false };
      const donnees = preparer(brut, { maintenant: VENDREDI, ...contenu });
      return { offre: donnees.soirees.find((s) => s.id === 'n-comptoir-barca').offre, avertissements: donnees.avertissements };
    };
    for (const titre of ['Pinte à 5 €', 'Bière -50% pendant le match', 'Planche et verre de vin', 'Pinte\nBière sans alcool', 'Une bi​nouze', 'APÉRO GÉANT']) {
      expect(offreDu(titre).offre, titre).toEqual({ dansLAppli: true });
    }
    expect(offreDu('Bière sans alcool et burger').offre).toEqual({ titre: 'Bière sans alcool et burger', prixCentimes: 500, jusqua: null });

    // Une remise ou une gratuité, même sans boisson nommée : le site ne sait pas sur quoi elle porte, il ne l’écrit pas.
    const remises = ['Burger -20 %', '-50% sur la carte', '50 % sur les planches', '30 % de réduction', 'Tout à 50 % pendant le match', 'Frites à moitié prix', 'Tarif réduit pendant le match',
      'Réduction sur le menu', 'Remise de 2 € sur les planches', '-3 € sur le menu', 'Nachos offerts', 'Planche offerte avec le menu', 'Café gratuit',
      '3 pour 2 sur les softs', 'Softs à volonté', 'Planches illimitées', 'Promo sur les burgers', 'Menu à 10 € au lieu de 15 €', 'Happyhour',
      'Un soft par but du PSG'];
    for (const titre of remises) expect(offreInterdite(titre), titre).not.toBeNull();
    for (const titre of ['Menu burger et boisson fraîche', 'Planche à partager', 'Burger du match · frites maison', 'Demi-finale : planche du soir', 'Menu pour 2 à 25 €', 'Burger 100 % maison']) {
      expect(offreInterdite(titre), titre).toBeNull();
    }
    const remise = offreDu('Burger -20 %');
    expect(remise.offre).toEqual({ dansLAppli: true });
    expect(remise.avertissements).toContain('Offre de « Le Comptoir du Canal » non affichée : elle parle d’une remise ou d’une gratuité (« -20 % »), ce que le site ne publie pas');
    expect(offreDu('Burger, et le score en direct').avertissements).toContain('Offre de « Le Comptoir du Canal » non affichée : elle parle du score (« score »), ce que le site ne publie pas');
    // Le nom d’un bar n’est écarté que si la remise ou la gratuité touche une boisson : « Le Réduit » reste un bar.
    for (const nom of ['Le Réduit', 'Le Cadeau', 'La Cave à Bières', 'Le 1664', 'Les Promos', 'Le 100 % Bière']) expect(nomInterdit(nom), nom).toBeNull();
    for (const nom of ['Les Bières à moitié prix', 'Le Shot Gratuit', 'La Pinte -50%']) expect(nomInterdit(nom), nom).not.toBeNull();

    // Sur les pages : ni le titre, ni le prix ; à sa place, « Une offre du bar dans l’appli ».
    soiree.offer = { title: 'Pinte à 5 €', priceCents: 500, until: null, hasAlcohol: false };
    const site = await construireEnMemoire({ brut, maintenant: VENDREDI, racine, contenu });
    for (const p of site.pages) expect(p.contenu, p.chemin).not.toMatch(/Pinte|5 €/);
    const carte = site.pages.find((p) => p.chemin === '/bar/le-comptoir-du-canal-paris-10/').contenu.split('id="soiree-psg-barca-2026-10-24"')[1].split('</li>')[0];
    expect(carte).toContain('<p class="regarder-offre__texte">Une offre du bar dans l’appli</p>');
  });

  test('une source illisible, en erreur ou sans match arrête tout', async () => {
    await expect(lireLaSource('ailleurs')).rejects.toThrow(/Source inconnue/);
    await expect(lireLaSource(`capture:${path.join(racine, 'tests', 'donnees', 'absent')}`)).rejects.toThrow();
    const dossier = mkdtempSync(path.join(tmpdir(), 'scenario-'));
    try {
      const sansMatch = path.join(dossier, 'vide.json');
      writeFileSync(sansMatch, JSON.stringify({ ...JSON.parse(readFileSync(SCENARIO, 'utf8')), matches: [] }));
      await expect(lireLaSource(`scenario:${sansMatch}`)).rejects.toThrow(/Aucun match/);
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
    // Une adresse qui répond une erreur, puis une qui renvoie autre chose qu’une liste.
    for (const reponse of [(_, r) => { r.statusCode = 500; r.end('panne'); }, (_, r) => r.end('{"erreur": true}')]) {
      const serveur = createServer(reponse);
      await new Promise((resoudre) => serveur.listen(0, '127.0.0.1', resoudre));
      try {
        await expect(lireLaSource('api', { adresse: `http://127.0.0.1:${serveur.address().port}` })).rejects.toThrow();
      } finally {
        serveur.close();
      }
    }
  });
});

// ---------- Les pages ----------

const NOEUDS = (valeur) => (Array.isArray(valeur) ? valeur.flatMap(NOEUDS)
  : valeur && typeof valeur === 'object' ? [valeur, ...Object.values(valeur).flatMap(NOEUDS)] : []);
const donneesStructurees = (p) => blocsDe(p.contenu).flatMap((bloc) => bloc['@graph']);
const deType = (p, type) => NOEUDS(donneesStructurees(p)).filter((n) => [].concat(n['@type'] ?? []).includes(type));
const robotsDe = (p) => p.contenu.match(/<meta name="robots" content="([^"]*)">/)[1];

test.describe('les pages', () => {
  let site;
  test.beforeAll(async () => {
    site = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu });
  });
  const pageDe = (chemin) => {
    const trouvee = site.pages.find((p) => p.chemin === chemin);
    expect(trouvee, chemin).toBeTruthy();
    return trouvee;
  };

  test('chaque page passe le contrôle et la validation de ses données structurées', () => {
    // construireEnMemoire refuse tout le passage à la première erreur : arriver ici, c’est zéro erreur.
    expect(site.pages.map((p) => p.chemin)).toEqual(expect.arrayContaining([
      '/matchs/', '/matchs/psg-ol-2026-10-25/', '/regarder-le-match/', '/regarder-le-match/paris/', '/bar/le-zinc-des-amis-paris-11/',
    ]));
    const vocabulaire = chargerLeVocabulaire();
    for (const p of site.pages) expect(validerLaPage(vocabulaire, p.contenu), p.chemin).toEqual([]);
    expect(site.avertissements).toContain('Ville sans guide : Rennes (1 bar). Son guide s’écrit dans generateur/contenu/villes.json.');
  });

  test('une espace insécable avant « ? », « : » et « ; », dans les textes fixes et sur chaque page', () => {
    // Dans textes.json et villes.json (relus ici sans mise en forme, donc sans espace avant les « : » du JSON).
    expect(JSON.stringify([contenu.textes, contenu.villes]).match(/.{20} [?:;]/g)).toBeNull();
    for (const p of site.pages) expect(p.contenu.match(/.{30} [?:;]/g), p.chemin).toBeNull();
    expect(pageDe('/matchs/lille-lens-2026-10-26/').contenu).toContain(`<h3>Tu tiens un bar${String.fromCharCode(160)}?</h3>`);
    const auPatron = site.pages.filter((p) => p.contenu.includes('Tu tiens un bar'));
    expect(auPatron.length).toBeGreaterThan(10);
    for (const p of auPatron) expect(p.contenu.split('Tu tiens un bar').slice(1).map((suite) => suite.slice(0, 2)), p.chemin).not.toContain(' ?');
  });

  test('l’ordre annoncé (« Comment on choisit les bars ») : la ville, l’arrondissement, puis le nom, quel que soit l’ordre reçu', async () => {
    // Au Bon Coin et La Cave des Gones, tous deux à Lyon 2e, diffusent PSG – OL ; les soirées arrivent à l’envers.
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    brut.matchNights.push({ id: 'n-coin-psg-ol', status: 'OPEN', bar: { id: 'b-coin' }, match: { id: 'm-psg-ol' }, offer: null });
    const donnees = preparer(brut, { maintenant: VENDREDI, ...contenu });
    for (const m of donnees.matchs) m.soirees.reverse();
    for (const b of donnees.bars) b.soirees.reverse();
    donnees.bars.reverse();
    const { pages } = fabriquerLesPages({ donnees, contenu, cadre: lireLeCadre() });
    const nomsDe = (chemin) => [...pages.find((p) => p.chemin === chemin).contenu.matchAll(/<h[345] class="regarder-carte__nom"><a href="\/bar\/[^"]+">([^<]+)<\/a>/g)].map((m) => m[1]);
    // Lyon avant Paris ; à Paris, le 10e avant le 11e (la page de la ville) ; à Lyon 2e, « Au Bon Coin » avant « La Cave des Gones ».
    expect(nomsDe('/matchs/psg-ol-2026-10-25/')).toEqual(['Au Bon Coin', 'La Cave des Gones', 'Le Zinc des Amis']);
    expect(nomsDe('/regarder-le-match/lyon/')).toEqual(['Au Bon Coin', 'La Cave des Gones']);
    expect(nomsDe('/regarder-le-match/paris/')).toEqual(['Le Comptoir du Canal', 'Le Zinc des Amis']);
  });

  test('l’ordre annoncé, aussi dans « Les prochaines soirées » d’une ville : l’heure, puis la ville, l’arrondissement et le nom', async () => {
    // À la Lucarne (Paris 11e) diffuse PSG – Barça, comme le Comptoir (10e) et le Zinc (11e) : son nom passe devant le
    // leur dans l’alphabet, son arrondissement après le 10e.
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    brut.bars.push({ id: 'b-lucarne', name: 'À la Lucarne', address: '3 Rue de Lappe, 75011 Paris', isActive: true });
    brut.matchNights.push({ id: 'n-lucarne-barca', status: 'OPEN', bar: { id: 'b-lucarne' }, match: { id: 'm-psg-barca-fr' }, offer: null });
    const donnees = preparer(brut, { maintenant: VENDREDI, ...contenu, publies: [...PUBLIES_DU_SCENARIO, 'b-lucarne'] });
    for (const b of donnees.bars) b.soirees.reverse();
    donnees.bars.reverse();
    const { pages } = fabriquerLesPages({ donnees, contenu, cadre: lireLeCadre() });
    const paris = pages.find((p) => p.chemin === '/regarder-le-match/paris/').contenu;
    const soirees = paris.split('id="titre-soirees"')[1].split('</section>')[0];
    // Un match par ligne, puis ses bars, chacun vers sa soirée.
    const lignes = soirees.split('<div class="rang rang--soir">').slice(1).flatMap((ligne) => {
      const nom = ligne.match(/<(?:a|span) class="regarder-matchs__match"(?: href="[^"]+")?><span class="regarder-matchs__nom">([^<]+)<\/span>/)[1].replace(/\u00a0/g, ' ');
      return [...ligne.matchAll(/<li><a href="\/bar\/[^"]+#soiree-[^"]+">([^<]+) <span>([^<]+)<\/span><\/a><\/li>/g)].map((m) => `${nom} · ${m[1]}, ${m[2]}`);
    });
    expect(lignes).toEqual([
      'PSG – Barça · Le Comptoir du Canal, Paris 10e',
      'PSG – Barça · À la Lucarne, Paris 11e',
      'PSG – Barça · Le Zinc des Amis, Paris 11e',
      'PSG – OL · Le Zinc des Amis, Paris 11e',
      'Le Havre – PSG · Le Comptoir du Canal, Paris 10e',
    ]);
  });

  test('une ville avec des bars : indexable, ses bars par arrondissement, ses soirées, sa FAQ balisée', () => {
    const paris = pageDe('/regarder-le-match/paris/');
    expect(paris.indexable).toBe(true);
    expect(robotsDe(paris)).toBe('max-image-preview:large');
    expect(titreDe(paris)).toBe('Où regarder le match à Paris');
    for (const ancre of ['paris-10', 'paris-11']) expect(paris.contenu).toContain(`id="${ancre}"`);
    expect(paris.contenu).toContain('<a href="/bar/le-zinc-des-amis-paris-11/">Le Zinc des Amis</a>');
    expect(paris.contenu).toContain('<a href="/bar/le-zinc-des-amis-paris-11/#soiree-psg-ol-2026-10-25">Le Zinc des Amis <span>Paris 11e</span></a>');
    const [liste] = deType(paris, 'ItemList');
    expect(liste.itemListElement.map((i) => i.url)).toEqual(['https://baromatch.fr/bar/le-comptoir-du-canal-paris-10/', 'https://baromatch.fr/bar/le-zinc-des-amis-paris-11/']);
    // La FAQ balisée répète mot pour mot les questions et réponses lisibles (villes.json), dans l’ordre.
    // La FAQ commence par une question vraie, faite des données (les bars, l’appli), puis celle de villes.json.
    const [faq] = deType(paris, 'FAQPage');
    const questionsDeParis = [
      { question: 'Baromatch est-il à Paris ?', reponse: `Oui. 2 bars de Paris diffusent le match sur Baromatch. ${contenu.textes.ville.appliFermee}` },
      ...contenu.villes.paris.faq,
    ];
    // L’appli fermée : la réponse renvoie au formulaire de la liste d’attente, sur la page même, plus à l’accueil.
    expect(contenu.marque.appli.ouverte).toBe(false);
    expect(contenu.textes.ville.appliFermee).not.toMatch(/accueil/);
    expect(contenu.textes.ville.appliFermee).toContain('laisse ton adresse dans le formulaire de cette page');
    expect(paris.contenu).toContain('<form class="attente" id="attente"');
    expect(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text])).toEqual(questionsDeParis.map((q) => [insecables(q.question), insecables(q.reponse)]));
    for (const { question, reponse } of questionsDeParis) {
      expect(paris.contenu).toContain(`<summary>${insecables(echapper(question))}</summary>`);
      expect(paris.contenu).toContain(`<p>${insecables(echapper(reponse))}</p>`);
    }
    // Le guide écrit est là, tel quel ; il ne dit rien qui dépende du moment, et le contrôle refuse une page de ville
    // indexable dont le guide le ferait.
    // Sa première phrase est en grand, dans le même paragraphe : les mots, eux, ne changent pas.
    const guide = paris.contenu.split('id="titre-guide"')[1].split('</section>')[0].replace(/<(?!\/?p\b)[^>]+>/g, '');
    for (const paragraphe of contenu.villes.paris.guide) expect(guide).toContain(`<p>${insecables(echapper(paragraphe))}</p>`);
    for (const ville of Object.keys(contenu.villes).filter((c) => !c.startsWith('_'))) {
      const { guide, faq: questions } = contenu.villes[ville];
      expect([...guide, ...questions.flatMap((q) => [q.question, q.reponse])].join(' '), ville).not.toMatch(/pas encore|premiers bars|pas ouverte|places|réserv|garde ta place/i);
    }
    const perime = { ...paris, contenu: paris.contenu.replace('<h2 id="titre-guide">', '<p>L’appli cherche ses premiers bars.</p><h2 id="titre-guide">') };
    expect(controlerLaPage(perime).join()).toContain('un guide de ville qui dépend du moment : « premiers bars »');
    expect(paris.titre).toBe('Bars foot à Paris : où regarder le match — Baromatch');
    // Une ville sans guide (Rennes) a sa page, faite de ses vraies données ; indexable à partir de 3 vrais bars.
    expect(SEUILS).toEqual({ barsParMatch: 1, barsParMatchEnAnglais: 2, barsParVilleAvecGuide: 1, barsParVilleSansGuide: 3, joursSansSoireePourUnBar: 60, barsPourLaSemaine: 1, matchsPourLaSemaine: 3 });
    const rennes = pageDe('/regarder-le-match/rennes/');
    expect(rennes.indexable).toBe(false);
    expect(rennes.contenu).toContain('1 bar de Rennes diffuse le match sur Baromatch.');
  });

  test('les seuils d’indexation : 3 bars pour une ville sans guide, 60 jours sans soirée pour un bar', async () => {
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    brut.bars.push({ id: 'b-r2', name: 'Le Penalty', address: '4 Place Sainte-Anne, 35000 Rennes', isActive: true },
      { id: 'b-r3', name: 'La Lucarne', address: '5 Place Sainte-Anne, 35000 Rennes', isActive: true });
    const trois = await construireEnMemoire({ brut, maintenant: VENDREDI, racine, contenu: { ...contenu, publies: [...PUBLIES_DU_SCENARIO, 'b-r2', 'b-r3'] } });
    expect(trois.pages.find((p) => p.chemin === '/regarder-le-match/rennes/').indexable).toBe(true);
    // Au Bon Coin n’annonce aucune soirée : sa page reste indexable 60 jours, comptés depuis sa dernière soirée (ou son
    // arrivée), gardés dans l’état.
    const coin = (jours) => construireEnMemoire({
      source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu,
      anciens: { matchs: [], bars: [{ slug: 'au-bon-coin-lyon-2', id: 'b-coin', ville: { cle: 'lyon', nom: 'Lyon' }, derniereSoiree: new Date(VENDREDI - jours * 86_400_000).toISOString() }], adresses: {} },
    }).then((site) => site.pages.find((p) => p.chemin === '/bar/au-bon-coin-lyon-2/'));
    expect((await coin(59)).indexable).toBe(true);
    const oublie = await coin(61);
    expect(oublie.indexable).toBe(false);
    expect(oublie.memoire.derniereSoiree).toBe(new Date(VENDREDI - 61 * 86_400_000).toISOString());
    // Brest – Nice n’a qu’un bar : il suffit (le propriétaire, le 30 décembre 2026 ; tests/un-seul-bar.spec.mjs). Sans lui, noindex.
    const brestNice = (site) => site.pages.find((p) => p.chemin === '/matchs/brest-nice-2026-10-23/');
    expect(brestNice(trois).indexable).toBe(true);
    const sansLui = await construireEnMemoire({ brut, maintenant: VENDREDI, racine, contenu: { ...contenu, publies: PUBLIES_DU_SCENARIO.filter((id) => !brestNice(trois).barsNommes.includes(id)) } });
    expect(brestNice(sansLui).indexable).toBe(false);
  });

  test('une ville sans bar : noindex, et la page le dit', () => {
    for (const chemin of ['/regarder-le-match/marseille/', '/regarder-le-match/lille/']) {
      const p = pageDe(chemin);
      expect(p.indexable).toBe(false);
      // Son titre ne promet pas de bars : la question de la page, son h1.
      expect(p.titre).toMatch(/^Où regarder le match à (Marseille|Lille) — Baromatch$/);
      expect(robotsDe(p)).toBe('noindex');
      expect(p.contenu).toMatch(/Aucun bar de (Marseille|Lille) n’est encore sur Baromatch\./);
      expect(deType(p, 'FAQPage')[0].mainEntity[0].acceptedAnswer.text).toMatch(/^Pas encore de bar à (Marseille|Lille) sur Baromatch\. L’appli, elle, tourne déjà en test sur iPhone et Android/);
      expect(deType(p, 'ItemList')).toEqual([]);
    }
  });

  test('un match sans vrai bar : noindex, le dit dès le premier écran, et demande au patron si son bar le diffuse', () => {
    const p = pageDe('/matchs/lille-lens-2026-10-26/');
    expect(p.indexable).toBe(false);
    // Son titre, son h1 et son aperçu ne disent pas « où » : le match et son jour. Le message à envoyer, lui, pose la question que le
    // fan pose à ses amis (le match, le jour, l’heure du coup d’envoi, l’adresse de la page) : il n’annonce aucun bar.
    expect(p.titre).toBe('Lille – Lens, lundi 26 octobre — Baromatch');
    expect(titreDe(p)).toBe('Lille – Lens');
    expect(p.contenu).toContain(`<meta property="og:title" content="${insecables(p.titre)}">`);
    expect(p.contenu).toContain(`https://wa.me/?text=${encodeURIComponent(`On le regarde où\u00a0? Lille – Lens, lundi 26 octobre à 20:00. https://baromatch.fr${p.chemin}`)}`);
    expect(`${p.titre} ${titreDe(p)}`).not.toMatch(/bars? qui|diffus/);
    expect(robotsDe(p)).toBe('noindex');
    // Dès le premier écran, sous l’affiche du match ; puis en tête de la place des bars, avec ce qui est vrai (d’autres bars sont
    // publiés dans le scénario ; aucun ne l’est aujourd’hui : la page le dit autrement, deux tests plus bas).
    expect(dit(sceneDe(p))).toContain('Pas encore de bar pour ce match. Comment en trouver un ?');
    expect(p.contenu).toContain('<h2 id="titre-premiers">Pas encore de bar pour ce match</h2>');
    expect(p.contenu).toContain(`<p class="chap__intro">${contenu.textes.premiersBars.ailleurs}</p>`);
    // Pour le fan, le guide, au premier écran, et nulle part ailleurs dans la page ; pour le patron, sa place, sous sa question : « Proposer
    // mon bar », les mots et le chemin de tout le site (« Ajoute-le gratuitement » disait un geste immédiat, gratuit pour toujours : le
    // jury, 22 décembre 2026), et l’affiche du match ; jamais que des fans trouvent le bar ou qu’il s’annonce tout seul.
    const main = p.contenu.split('<main')[1].split('</main>')[0];
    expect(liensDe(main).filter(([adresse]) => adresse === '/trouver-un-bar-qui-diffuse-le-match.html')).toEqual([['/trouver-un-bar-qui-diffuse-le-match.html', 'Comment en trouver un ?']]);
    expect(liensDe(sceneDe(p)).map(([adresse]) => adresse)).toContain('/trouver-un-bar-qui-diffuse-le-match.html');
    const patron = p.contenu.split('<div class="patron">')[1].split('</div>')[0];
    expect(liensDe(patron)).toEqual([['/pour-les-bars.html#proposer', 'Proposer mon bar']]);
    expect(dit(patron.split('<h3>')[1])).toBe('Tu tiens un bar ? Proposer mon bar Imprimer l’affiche de ce match');
    expect(p.contenu).not.toMatch(/te trouvent|Annonce tes matchs/);
    expect(p.contenu).not.toMatch(/démo|Lucette/i);
    expect(p.contenu).not.toContain('class="regarder-carte');
    expect(deType(p, 'Event')).toEqual([]);
  });

  test('un match avec des bars : ses soirées en Event, la même adresse que sur la page du bar', () => {
    const match = pageDe('/matchs/psg-ol-2026-10-25/');
    expect(match.indexable).toBe(true);
    expect(titreDe(match)).toBe(insecables('PSG – OL : où regarder le match'));
    expect(match.titre).toBe('PSG – OL, 25 octobre : où regarder le match — Baromatch');
    expect(match.contenu).toContain(`https://wa.me/?text=${encodeURIComponent(`On le regarde où\u00a0? PSG – OL, dimanche 25 octobre à 20:45. https://baromatch.fr${match.chemin}`)}`);
    // Un seul bar suffit pour ouvrir la page d’un match à Google (tests/un-seul-bar.spec.mjs).
    expect(pageDe('/matchs/brest-nice-2026-10-23/').indexable).toBe(true);
    // Le maillage : les villes et les décomptes mènent à la page de la ville.
    expect(match.contenu).toContain('<h3 class="regarder-ville"><a href="/regarder-le-match/lyon/">Lyon</a></h3>');
    expect(match.contenu).toContain('<p class="regarder-compte"><a href="/regarder-le-match/lyon/">1 bar à Lyon</a>, <a href="/regarder-le-match/paris/">1 bar à Paris</a></p>');
    expect(match.contenu).toContain('<p class="regarder-affiche">Paris Saint-Germain – Olympique Lyonnais</p>');
    // Le jour et l’heure du coup d’envoi sous l’affiche, avec les bars, par leur nom (tests/bar-chez-ses-voisines.spec.mjs) ; puis l’heure de Paris sur la feuille.
    expect(match.contenu).toContain('<p class="scene__quand"><time datetime="2026-10-25T20:45:00+01:00">Coup d’envoi dimanche 25 octobre à 20:45</time></p>');
    expect([...sceneDe(match).matchAll(/class="chez__nom"><a href="([^"]+)">/g)].map(([, lien]) => lien)).toEqual(['/bar/la-cave-des-gones-lyon-2/', '/bar/le-zinc-des-amis-paris-11/']);
    expect(match.contenu).toContain('<h2 id="titre-bars">');
    expect(match.contenu).toContain('<p class="le-match__quand">Ligue 1, 20:45, heure de Paris.</p>');
    expect(match.contenu).not.toContain('Les places qui restent sont dans l’appli.');
    const evenements = deType(match, 'Event');
    expect(evenements.map((ev) => ev.name)).toEqual(['PSG – OL à La Cave des Gones', 'PSG – OL au Zinc des Amis']);
    // L’article du nom du bar : « Les » avant « Le », une espace après ; « La » et « L’ » gardent leur majuscule.
    const noms = ['Les Trois Frères', 'Le Zinc', 'La Lucarne', 'L’Annexe', "L'Annexe", 'Legends Pub', 'Lavomatic', 'Lesbos Café', 'Au Bon Coin'];
    expect(noms.map(auBar)).toEqual([' aux Trois Frères', ' au Zinc', ' à La Lucarne', ' à L’Annexe', " à L'Annexe", ' à Legends Pub', ' à Lavomatic', ' à Lesbos Café', ', Au Bon Coin']);
    const zinc = evenements[1];
    expect(zinc).toMatchObject({
      startDate: '2026-10-25T20:45:00+01:00',
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      url: 'https://baromatch.fr/bar/le-zinc-des-amis-paris-11/#soiree-psg-ol-2026-10-25',
      location: { '@type': 'BarOrPub', name: 'Le Zinc des Amis', address: { streetAddress: '12 Rue Oberkampf', postalCode: '75011', addressLocality: 'Paris', addressCountry: 'FR' } },
      organizer: { '@type': 'BarOrPub', name: 'Le Zinc des Amis' },
      // Les données n’ont pas le stade : le match n’est pas un SportsEvent de la page (Google en veut un lieu), la soirée le
      // porte dans « about », avec ses deux équipes.
      about: { '@type': 'SportsEvent', '@id': 'https://baromatch.fr/matchs/psg-ol-2026-10-25/#match', homeTeam: { '@type': 'SportsTeam', name: 'Paris Saint-Germain' }, awayTeam: { '@type': 'SportsTeam', name: 'Olympique Lyonnais' } },
    });
    // Aucun SportsEvent à la racine de la page d’un match tant que son stade est inconnu (et jamais le bar pour lieu).
    expect(blocsDe(match.contenu).flatMap((b) => b['@graph']).filter((n) => n['@type'] === 'SportsEvent')).toEqual([]);
    expect(deType(match, 'WebPage')[0].mainEntity).toBeUndefined();
    // Le bar est le lieu de la diffusion, jamais celui du match ; pas d’offre tant que l’appli n’est pas ouverte.
    expect(zinc.about.location).toBeUndefined();
    expect(zinc.offers).toBeUndefined();
    // Aucune image générique dans un Event : Google en veut une qui représente l’évènement.
    expect(zinc.image).toBeUndefined();
    // La même soirée, sur la page du bar : la même adresse, et l’ancre existe.
    const bar = pageDe('/bar/le-zinc-des-amis-paris-11/');
    expect(deType(bar, 'Event').map((ev) => ev.url)).toContain(zinc.url);
    expect(bar.contenu).toContain('id="soiree-psg-ol-2026-10-25"');
    // Avant le changement d’heure, le décalage d’été.
    expect(deType(pageDe('/matchs/psg-barca-2026-10-24/'), 'Event')[0].startDate).toBe('2026-10-24T21:00:00+02:00');
  });

  test('les offres : dans le corps seulement ; une offre avec alcool, ni titre ni prix ni mention', () => {
    const MENTION = 'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.';
    // L’offre avec alcool du Zinc : « Une offre du bar dans l’appli », sans titre, sans prix.
    for (const chemin of ['/matchs/psg-ol-2026-10-25/', '/bar/le-zinc-des-amis-paris-11/']) {
      const p = pageDe(chemin);
      expect(p.contenu).toContain('<p class="regarder-offre__texte">Une offre du bar dans l’appli</p>');
      expect(p.contenu).not.toMatch(/Pinte|12\u00A0€/);
      expect(p.contenu).not.toContain(MENTION);
    }
    const comptoir = pageDe('/bar/le-comptoir-du-canal-paris-10/');
    const soiree = comptoir.contenu.split('id="soiree-psg-barca-2026-10-24"')[1].split('</li>')[0];
    expect(soiree).toContain('Menu burger et frites maison · 15\u00A0€ · jusqu’à 20:00');
    expect(soiree).not.toContain(MENTION);
    // Aucune offre dans une page de ville, un aperçu, un badge ou une donnée structurée ; l’offre au mot interdit, nulle part.
    for (const p of site.pages) {
      if (p.type === 'ville' || p.type === 'villes' || p.type === 'semaine') expect(p.contenu, p.chemin).not.toContain('regarder-offre');
      expect(JSON.stringify(donneesStructurees(p)), p.chemin).not.toMatch(/Pinte|burger/);
      expect(p.contenu, p.chemin).not.toMatch(/happy hour/i);
    }
  });

  test('aucun score, aucun nombre de places, aucune réservation promise tant que l’appli est fermée', () => {
    for (const p of site.pages) {
      expect(p.contenu, p.chemin).not.toMatch(/\bscores?\b|\b3 – 1\b|places? restantes?|Réserve ta place/i);
      expect(p.contenu, p.chemin).not.toContain('Les places qui restent sont dans l’appli.');
      // Ni place gardée, ni places, ni réservation dans ce que lit le visiteur : « Avec l’appli, tu pourras… ».
      // (« Maintiens pour garder ta place », à l’essai, et « rien n’est réservé » : le geste de l’appli en démo, qui le dit. BIENTOT, mot pour mot, et
      // seulement là où l’arrondissement n’a aucun bar.)
      const vu = p.type === 'arrondissement' && !p.contenu.includes('<div class="chez">') ? texteVisible(p.contenu).replace(BIENTOT, '') : texteVisible(p.contenu);
      expect(vu.replace(/Maintiens pour garder ta place/g, '').replace(/Place gardée\./g, '').replace(/rien n’est réservé/g, ''), p.chemin).not.toMatch(/garde ta place|places|réserv/i);
    }
    expect(pageDe('/matchs/').contenu).toContain(insecables('<p>Avec l’appli, tu pourras :</p>'));
  });

  // La troisième relecture (22 décembre 2026) : « l’appli te trouve un bar » à côté de « Pas encore de bar pour ce match » se contredit.
  test('la promesse de l’appli : au futur tant qu’aucun bar n’est publié, au présent dès le premier bar ou le jour des stores ; la même sur toutes les pages, en français et en anglais ; « Bientôt » sur un arrondissement sans bar, et là seulement', async () => {
    const aujourdhui = chargerLeContenu(racine);
    const promesses = async (contenuDuPassage) => {
      const { pages } = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: contenuDuPassage });
      const qui = (motif) => pages.filter((p) => motif.test(dit(p.contenu))).map((p) => p.chemin);
      const texteDe = pages.map((p) => dit(p.contenu)).join('\n');
      return { nommes: pages.filter((p) => p.contenu.includes('<div class="chez">')).map((p) => p.chemin), present: qui(/Baromatch te trouve un bar|Baromatch app finds you a bar/), futur: qui(/Baromatch t’aidera à trouver un bar|Baromatch will help you find a bar/), bientot: qui(BIENTOT), dites: aujourdhui.auFutur.map((paire) => paire.map((phrase) => texteDe.includes(phrase))) };
    };
    const ARRONDISSEMENTS = Array.from({ length: 20 }, (_, i) => `/regarder-le-match/paris/${i === 0 ? '1er' : `${i + 1}e`}/`);
    const sansBar = await promesses(aujourdhui);
    expect(sansBar.present, 'aucun bar : jamais au présent').toEqual([]);
    // Les guides des villes, des clubs et des compétitions (au-futur.json) : chaque phrase y est au futur, jamais au présent.
    expect(aujourdhui.auFutur.length).toBeGreaterThan(4);
    expect(sansBar.dites, 'aucun bar : les guides au futur').toEqual(aujourdhui.auFutur.map(() => [false, true]));
    for (const chemin of ['/matchs/', '/matchs/psg-ol-2026-10-25/', '/matchs/club/psg/', '/matchs/competition/ligue-1/', '/regarder-le-match/paris/', '/en/']) expect(sansBar.futur, chemin).toContain(chemin);
    expect(sansBar.bientot.toSorted(), 'aucun bar : les vingt arrondissements, et eux seuls').toEqual(ARRONDISSEMENTS.toSorted());
    for (const [quand, contenuDuPassage] of [['un premier bar', { ...aujourdhui, publies: ['b-zinc'] }], ['le jour des stores', { ...aujourdhui, marque: { ...aujourdhui.marque, appli: { ouverte: true, android: MAGASIN, iphone: '' } } }]]) {
      const lues = await promesses(contenuDuPassage);
      expect(lues.futur, `${quand} : plus rien au futur`).toEqual([]);
      expect(lues.dites, `${quand} : les guides au présent`).toEqual(aujourdhui.auFutur.map(() => [true, false]));
      expect(sansBar.futur.filter((chemin) => !lues.present.includes(chemin)), `${quand} : chaque page la dit au présent, sauf un match dont elle nomme les bars`).toEqual(lues.nommes.filter((chemin) => !ARRONDISSEMENTS.includes(chemin)));
      // Un arrondissement dit « Bientôt » tant qu’il n’a pas de bar, et plus du tout dès qu’il en nomme un.
      expect(lues.bientot.toSorted(), `${quand} : « Bientôt »`).toEqual(ARRONDISSEMENTS.filter((chemin) => !lues.nommes.includes(chemin)).toSorted());
    }
  });

  test('l’appli ouverte : « Réserve ta place dans l’appli » vers le magasin, et la place gratuite dans chaque Event', async () => {
    const ouverte = { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: MAGASIN, iphone: '' } } };
    const autre = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: ouverte });
    const p = autre.pages.find((x) => x.chemin === '/matchs/psg-ol-2026-10-25/');
    // Le bouton de la scène, la ligne dessous et l’appel sous les bars : tous vers la fiche de l’appli.
    expect(p.contenu).toContain(`<a class="scene__bouton" href="${MAGASIN}">Télécharger l’appli</a>`);
    expect(dit(sceneDe(p))).toMatch(/ Gratuite, d’abord à Paris\. Sur Google Play ?\.$/);
    expect(p.contenu).toContain(`<a class="capsule" href="${MAGASIN}">Réserve ta place dans l’appli · Android</a>`);
    expect(p.contenu).not.toMatch(/préviens-moi|en test sur iPhone|#attente/i);
    // La phrase sur les places qui restent : seulement l’appli ouverte.
    expect(contenu.textes.places).toBe('Les places qui restent sont dans l’appli.');
    expect(p.contenu).toContain('<p class="regarder-note">Les places qui restent sont dans l’appli.</p>');
    expect(autre.pages.find((x) => x.chemin === '/bar/le-zinc-des-amis-paris-11/').contenu).toContain('Les places qui restent sont dans l’appli.');
    // Au présent quand l’appli est ouverte : « Ta soirée, heure par heure » a pris la place des quatre étapes de « Comment ça
    // marche » sur la page d’un match qu’aucun bar n’annonce (verdict B4), au présent dans les deux états ; l’arrivée est un scan à l’entrée.
    const seul = autre.pages.find((x) => x.chemin === '/matchs/om-nice-2026-10-28/');
    expect(seul.contenu).toContain('<p class="chap__intro">Avec l’appli, un soir de match se passe comme ça.</p>');
    expect(dit(seul.contenu)).toContain('Coup d’envoi. Tu y es. Un scan à l’entrée, et le bar sait que tu es là.');
    for (const { contenu: texte } of [p, seul]) {
      expect(texte).not.toMatch(/le bar scanne/i);
      expect(texte).not.toContain('tu pourras');
    }
    // La place est gratuite, mais Google ne lit jamais qu’elle est « disponible » : les places changent d’heure en
    // heure, une page restée en ligne dirait encore « disponible » pour une soirée devenue complète.
    expect(deType(p, 'Event')[0].offers).toEqual({ '@type': 'Offer', price: 0, priceCurrency: 'EUR', url: MAGASIN });
    for (const page of autre.pages) expect(page.contenu, page.chemin).not.toMatch(/InStock|availability/);
  });

  test('la semaine : le bloc du soir, les jours, le nombre de vrais bars de chaque match', () => {
    const p = pageDe('/matchs/');
    expect(p.indexable).toBe(true);
    const ceSoir = jourDe(p.contenu, 'titre-ce-soir');
    expect(ceSoir.titre).toBe('Aujourd’hui vendredi 23 octobre');
    expect(ceSoir.lignes).toEqual([['/matchs/brest-nice-2026-10-23/', '20:45 Brest – Nice Ligue 1 1 bar à Lyon'], ['/ce-soir/', 'Où regarder le match ce soir']]);
    // Sous le titre du jour, la ligne ne répète pas la date : l’heure seule, la date complète dans datetime. La ligne entière mène à
    // la page du match, où chaque ville a son lien (le test « un match avec des bars »).
    const dimanche = jourDe(p.contenu, 'jour-2026-10-25');
    expect(dimanche.titre).toBe('Dimanche 25 octobre');
    expect(dimanche.lignes).toEqual([
      ['/matchs/le-havre-auxerre-2026-10-25/', '14:00 Le Havre – Auxerre Ligue 1 1 bar à Rennes'],
      ['/matchs/psg-ol-2026-10-25/', '20:45 PSG – OL Ligue 1 1 bar à Lyon, 1 bar à Paris'],
    ]);
    expect(dimanche.heures).toEqual(['2026-10-25T14:00:00+01:00', '2026-10-25T20:45:00+01:00']);
    expect(jourDe(p.contenu, 'jour-2026-10-26').lignes).toEqual([['/matchs/lille-lens-2026-10-26/', '20:00 Lille – Lens Ligue 1 · Pas encore de bar']]);
    // Un jour sans match le dit, en une ligne et sur sa pile ; la pile d’un jour mène à ce jour, sur la feuille.
    expect(p.contenu).toContain(`<p class="date__sans">Mardi 27${String.fromCharCode(160)}: rien au programme.</p>`);
    const piles = p.contenu.split('<ol class="piles')[1].split('</ol>')[0].split('\n').filter((l) => l.startsWith('<li>'));
    expect(piles).toHaveLength(7);
    expect(liensDe(piles[2])[0][0]).toBe('#jour-2026-10-25');
    expect(piles[2]).toContain('<span class="visuellement-cache">Dimanche 25 octobre, 2 matchs, le premier à 14:00, Le Havre – Auxerre</span>');
    expect(liensDe(piles[4])).toEqual([]);
    expect(piles[4]).toContain('<span class="visuellement-cache">Mardi 27 octobre, rien au programme</span>');
    // Sept jours : le jeudi 29 en est le dernier, le vendredi 30 n’y est pas.
    expect(p.contenu).not.toContain('jour-2026-10-30');
    // Le titre de la page dit ce que dit son h1 (la semaine, pas « ce soir », qui a sa page), entre 15 et 60 caractères ; « foot » en
    // plus, le mot qu’on cherche.
    expect(p.titre).toBe('Les matchs de foot de la semaine et où les voir — Baromatch');
    expect(titreDe(p)).toBe(contenu.textes.semaine.titre);
    expect(p.titre.replace(' de foot', '')).toBe(`${titreDe(p)} — Baromatch`);
    expect(p.titre.length).toBeGreaterThanOrEqual(15);
    expect(p.titre.length).toBeLessThanOrEqual(60);
    expect(p.contenu).toContain('<p class="regarder-retour"><a href="/regarder-le-match/">Toutes les villes</a></p>');
  });

  test('tant qu’aucun bar n’est publié : les pages des matchs le disent en tête, sans rien promettre ; le premier bar publié, tout revient', async () => {
    // Le dépôt tel quel : bars-publies.json est vide. Le scénario a ses soirées, mais aucun de ses bars n’est publié.
    const vide = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: chargerLeContenu(racine) });
    const de = (chemin) => vide.pages.find((p) => p.chemin === chemin);
    const t = contenu.textes.premiersBars;
    const blocDe = (p) => p.contenu.match(/<section class="[^"]*\bregarder-premiers\b[^"]*" aria-labelledby="titre-premiers">[\s\S]*?<\/section>/)?.[0];
    // La semaine, ce soir, chaque match à venir (ceux qui se partagent), chaque club et chaque compétition : la vérité dès le premier
    // écran (la semaine, elle, n’y promet aucun bar), puis le bloc, une fois, sur la feuille : le fait, ce que la page attend, la
    // liste d’attente sur place (le formulaire des pages de ville, tests/attente-sur-place.spec.mjs ; plus aucun lien vers celle de
    // l’accueil), et la ligne du patron. Aucune ligne de match ne répète « Pas encore de bar », aucune carte des bars.
    const famille = vide.pages.filter((p) => ['semaine', 'ce-soir', 'club', 'competition'].includes(p.type) || (p.type === 'match' && p.partage));
    expect(famille.map((p) => p.type)).toEqual(expect.arrayContaining(['semaine', 'ce-soir', 'match', 'club', 'competition']));
    expect(famille.length).toBeGreaterThan(20);
    const RIEN_AU_PROGRAMME = 'Pas de match au programme de Baromatch pour l’instant.';
    for (const p of famille) {
      const bloc = blocDe(p);
      expect(bloc, p.chemin).toBeTruthy();
      expect(p.contenu.match(/id="titre-premiers"/g), p.chemin).toHaveLength(1);
      // Le fait, puis ce que la page attend : un bar pour ce match, pour un match, ou pour un match de ce club ou de cette compétition.
      const [titre, suite] = p.type === 'match' ? [t.titreMatch, t.match] : ['club', 'competition'].includes(p.type) ? [t.titre, `${t.seul} Dès qu’un bar annonce un match d`] : [t.titre, t.matchs];
      expect(dit(bloc).startsWith(`${titre} ${suite}`), `${p.chemin} : ${dit(bloc)}`).toBe(true);
      if (['club', 'competition'].includes(p.type)) expect(dit(bloc), p.chemin).toMatch(/Dès qu’un bar annonce un match (?:du |de l’|de la |des |de |d’)\p{Lu}[^.]*, il s’affiche ici\./u);
      // Le premier écran : le fait, sauf sur la semaine, qui ne parle d’aucun bar ; son bouton, le seul bouton plein de la page,
      // mène à la liste d’attente de la page.
      const premierEcran = dit(sceneDe(p));
      if (p.type === 'match') expect(premierEcran, p.chemin).toContain(`${t.titreMatch}.`);
      else if (p.type === 'ce-soir') expect(premierEcran, p.chemin).toContain(contenu.textes.ceSoir.scene.aucunIci);
      else if (p.type === 'semaine') expect(premierEcran, p.chemin).not.toMatch(/diffus|annonc|où les voir/);
      // Un club et une compétition mènent à l’aide de leur page (au-comptoir.mjs), au lieu de redire qu’il n’y a pas de bar.
      else if (['club', 'competition'].includes(p.type) && !premierEcran.includes(RIEN_AU_PROGRAMME)) expect(sceneDe(p), p.chemin).toMatch(/<p class="scene__fait"><a href="#titre-ou">Comment trouver un bar pour (?:ces matchs|ce match)<\/a><\/p>/);
      else expect(premierEcran, p.chemin).toContain(premierEcran.includes(RIEN_AU_PROGRAMME) ? RIEN_AU_PROGRAMME : `${t.titreMatch}.`);
      const main = p.contenu.split('<main')[1].split('</main>')[0];
      expect([...main.matchAll(/<a class="scene__bouton" href="([^"]+)">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]), p.chemin).toEqual([['#attente', 'Me prévenir']]);
      expect(main, p.chemin).not.toMatch(/<a class="capsule"|class="regarder-quoi__bouton"|href="\/#attente"/);
      expect(bloc.split('<form class="attente" id="attente"'), p.chemin).toHaveLength(2);
      expect(main.split('<form'), p.chemin).toHaveLength(2);
      // La phrase de l’appli : une fois, celle du formulaire.
      expect(texteVisible(p.contenu).match(/arrive bientôt sur l’App Store et Google Play/g), p.chemin).toHaveLength(1);
      expect(bloc, p.chemin).toContain(insecables(contenu.textes.attente.plateformes));
      // La place du patron, dans le bloc, sous la même question et avec les mêmes mots partout : droit au formulaire de sa page.
      const duPatron = liensDe(bloc).filter(([adresse]) => adresse.startsWith('/pour-les-bars.html'));
      // Sur un match, une seconde porte, sous Paris éteint : « Paris s’allume quand un bar annonce ce match. Tu tiens un bar ? Allume le tien. »
      if (p.type === 'match') expect(duPatron, p.chemin).toEqual([['/pour-les-bars.html#proposer', 'Proposer mon bar'], ['/pour-les-bars.html', 'Tu tiens un bar ? Allume le tien.']]);
      else expect(duPatron.map(([adresse]) => adresse), p.chemin).toEqual(['/pour-les-bars.html#proposer']);
      expect(dit(bloc), p.chemin).toContain('Tu tiens un bar ? Proposer mon bar');
      // Le bloc est sur la feuille. « Pas encore de bar » : une fois dans la scène au plus, une fois dans le bloc, jamais sur une ligne.
      expect(main.indexOf(bloc), p.chemin).toBeGreaterThan(main.indexOf('<div class="feuille'));
      const dansLaScene = (premierEcran.match(/Pas encore de bar/g) ?? []).length;
      expect(dansLaScene, p.chemin).toBeLessThanOrEqual(1);
      expect(texteVisible(p.contenu).match(/Pas encore de bar/g), p.chemin).toHaveLength(dansLaScene + 1);
      expect(p.contenu, p.chemin).not.toMatch(/<div class="regarder-bars-pro">|id="titre-bars"|class="regarder-compte"|class="rang__bars"/);
    }
    // Sur un match, le bloc suit le jour du match, avant « Ta soirée, heure par heure » : la réponse d’abord.
    for (const p of famille.filter((x) => x.type === 'match')) {
      const ordre = ['id="titre-match"', 'id="titre-premiers"', 'id="titre-fil"'].map((ancre) => p.contenu.indexOf(ancre));
      expect(ordre, p.chemin).toEqual([...ordre].sort((a, b) => a - b));
      expect(Math.min(...ordre), p.chemin).toBeGreaterThan(0);
    }
    // Les titres de la semaine, de ce soir et des matchs : ni bar, ni « où regarder » (leur h1 non plus).
    for (const p of famille.filter((x) => ['semaine', 'ce-soir', 'match'].includes(x.type))) {
      expect(titreDe(p).length, p.chemin).toBeGreaterThan(5);
      expect(`${p.titre} · ${titreDe(p)}`, p.chemin).not.toMatch(/(?<!\p{L})bars?(?!\p{L})|diffus|(?<!\p{L})où(?!\p{L})/iu);
    }
    expect(de('/matchs/').titre).toBe(insecables('Matchs de foot ce week-end et cette semaine : les heures'));
    expect(titreDe(de('/matchs/'))).toBe(t.semaine);
    expect(de('/matchs/').contenu).toContain('<p class="semaine__compte">6 matchs en sept jours, à l’heure de Paris.</p>');
    expect(de('/matchs/').description).toBe(insecables('Qui joue ce week-end, et à quelle heure ? Les matchs de foot des sept prochains jours, à l’heure de Paris : Ligue 1, coupes d’Europe, Premier League.'));
    // Un seul match ce vendredi soir (Brest – Nice) : au singulier.
    expect(de('/matchs/').contenu).toContain(`<a href="/ce-soir/">${t.ceSoirUn}</a>`);
    expect(de('/regarder-le-match/paris/').contenu).toContain(`<a href="/ce-soir/">${t.ceSoirUn}</a>`);
    const lilleLens = de('/matchs/lille-lens-2026-10-26/');
    expect(lilleLens.titre).toBe('Lille – Lens, lundi 26 octobre — Baromatch');
    expect(titreDe(lilleLens)).toBe('Lille – Lens');
    expect(lilleLens.contenu).toContain(`https://wa.me/?text=${encodeURIComponent(`On le regarde où\u00a0? Lille – Lens, lundi 26 octobre à 20:00. https://baromatch.fr${lilleLens.chemin}`)}`);
    // Les pages des clubs et des compétitions, sans bar : le prochain match et son heure pour un club de la liste,
    // « quand les regarder » pour les autres ; les liens vers elles depuis les pages
    // des matchs, « Les matchs du PSG », sans « et où les voir » (et le test d’après, avec des bars).
    expect(de('/matchs/club/psg/').titre).toBe('Prochain match du PSG : horaire, date et calendrier');
    expect(lilleLens.contenu).toContain('<a href="/matchs/club/lille/">Les matchs de Lille</a>');
    // Un soir sans match : le bloc du soir de la semaine ne mène pas à « Les matchs de ce soir ».
    const jeudi = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: ENREGISTREMENT, racine, contenu: chargerLeContenu(racine) });
    const blocDuSoir = jourDe(jeudi.pages.find((p) => p.chemin === '/matchs/').contenu, 'titre-ce-soir');
    expect(blocDuSoir.dit).toBe('Rien au programme ce soir.');
    expect(blocDuSoir.lignes).toEqual([]);
    // Un match passé n’a pas le bloc : sa page renvoie vers la suite. OM – Lens (jeudi 22) a sa page au passage du
    // mercredi ; le vendredi, elle est passée, et sa description ne parle pas des bars du prochain match.
    const mercredi = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: Date.parse('2026-10-21T08:00:00Z'), racine, contenu: chargerLeContenu(racine) });
    const apres = await construireEnMemoire({
      source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: chargerLeContenu(racine),
      anciens: { matchs: mercredi.pages.filter((p) => p.type === 'match').map((p) => ({ ...p.memoire, debut: Date.parse(p.memoire.debut) })), bars: [], adresses: {} },
    });
    const passes = apres.pages.filter((x) => x.type === 'match' && !x.partage);
    expect(passes.map((p) => p.chemin)).toContain('/matchs/om-lens-2026-10-22/');
    for (const p of passes) {
      expect(p.contenu, p.chemin).not.toContain('titre-premiers');
      expect(p.description, p.chemin).not.toMatch(/bars/);
    }
    // Un match annulé (ou reporté), qu’aucun bar n’annoncera : le fait seul, sans « Dès qu’un bar annonce ce match ».
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    brut.matches.find((m) => m.id === 'm-ce-soir').status = 'CANCELLED';
    const annule = await construireEnMemoire({ brut, maintenant: VENDREDI, racine, contenu: chargerLeContenu(racine) });
    const brestNice = annule.pages.find((p) => p.chemin === '/matchs/brest-nice-2026-10-23/');
    // Ni « Vérifie auprès du bar » (aucun bar ne l’annonçait), ni « encore » dans sa description : le statut.
    expect(dit(sceneDe(brestNice))).toContain('Match annulé Il était prévu le vendredi 23 octobre à 20:45.');
    expect(brestNice.contenu).toContain(`<h2 id="titre-premiers">${t.titre}</h2>\n<p class="chap__intro">${insecables(t.seul)}</p>`);
    expect(brestNice.contenu).not.toMatch(/Dès qu’un bar|Vérifie auprès du bar|Ton bar diffuse ce match|Imprimer l’affiche/);
    expect(liensDe(blocDe(brestNice))).toContainEqual(['/pour-les-bars.html#proposer', 'Tu tiens un bar ? Proposer mon bar']);
    expect(brestNice.description).toBe('Brest – Nice (Ligue 1), vendredi 23 octobre à 20:45 : match annulé. Les prochains matchs des deux clubs, à l’heure de Paris.');
    // L’appli ouverte, sans bar : sous « Pas encore de bar », la boutique d’applis sans promettre de place.
    const ouverteSansBar = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: { ...chargerLeContenu(racine), marque: { ...contenu.marque, appli: { ouverte: true, android: MAGASIN, iphone: '' } } } });
    const ouvertes = ouverteSansBar.pages.filter((x) => ['semaine', 'ce-soir', 'match', 'club', 'competition'].includes(x.type) && x.contenu.includes('titre-premiers'));
    expect(ouvertes).toHaveLength(famille.length);
    for (const p of ouvertes) {
      const bloc = blocDe(p);
      expect(bloc, p.chemin).toContain(`<a class="capsule" href="${MAGASIN}">${insecables(contenu.textes.appel.ouverte.texteSansBar)} · Android</a>`);
      expect(dit(bloc), p.chemin).not.toMatch(/place|Réserve/);
    }
    // … et la semaine et « Ce soir », qui ont un second appel en bas de page, ne promettent de place nulle part.
    for (const chemin of ['/matchs/', '/ce-soir/']) {
      expect(texteVisible(ouverteSansBar.pages.find((p) => p.chemin === chemin).contenu), chemin).not.toMatch(/Réserve ta place|Ta place ne coûte rien/);
    }

    // Dès le premier bar publié, plus aucune page n’a le bloc (la page d’un match sans bar dit que d’autres bars sont là) ; la semaine
    // et « Ce soir » reprennent leurs titres, et le lien vers « Ce soir », même un soir sans match ; la page d’un match qui a ce bar
    // dit « où regarder ».
    const unBar = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: { ...chargerLeContenu(racine), publies: ['b-zinc'] } });
    const PREMIERS = /class="[^"]*\bregarder-premiers\b/;
    expect(unBar.pages.filter((p) => PREMIERS.test(p.contenu)).map((p) => p.chemin)).toEqual([]);
    const sansCeBar = unBar.pages.filter((p) => p.contenu.includes('id="titre-premiers"'));
    expect(sansCeBar.length).toBeGreaterThan(2);
    for (const p of sansCeBar) {
      // La page d’un match, en français ou en anglais, chacune avec ses mots (contenu/textes.json, contenu/en.json).
      const mots = p.type === 'match-en' ? TEXTES_EN.premiersBars : t;
      expect([p.type.replace(/-en$/, ''), p.barsNommes], p.chemin).toEqual(['match', []]);
      expect(p.contenu, p.chemin).toContain(`<h2 id="titre-premiers">${mots.titreMatch}</h2>\n<p class="chap__intro">${mots.ailleurs}</p>`);
    }
    expect(unBar.pages.find((p) => p.chemin === '/matchs/').titre).toBe(contenu.textes.semaine.titrePage);
    // Ce bar ne montre aucun match ce soir : « Ce soir » ne dit pas « où ». Avec un bar ce soir (le scénario entier), oui.
    const ceSoirSansBar = unBar.pages.find((p) => p.chemin === '/ce-soir/');
    expect(ceSoirSansBar.titre).toBe(insecables('Quel match de foot ce soir ? Le programme et les heures'));
    expect(titreDe(ceSoirSansBar)).toBe('Le match de ce soir');
    expect(pageDe('/ce-soir/').titre).toBe('Où regarder le match ce soir — Baromatch');
    expect(titreDe(pageDe('/ce-soir/'))).toBe('Où regarder le match ce soir');
    expect(unBar.pages.find((p) => p.chemin === '/ce-soir/').contenu).not.toMatch(/<\/section>\n\n<section/);
    // Un seul bar publié, à Paris : le titre dit ce que les fans tapent, « regarder PSG – OL dans un bar à Paris ».
    expect(unBar.pages.find((p) => p.chemin === '/matchs/psg-ol-2026-10-25/').titre).toBe('Regarder PSG – OL dans un bar à Paris — Baromatch');
    const mardi = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: Date.parse('2026-10-27T08:00:00Z'), racine, contenu: { ...chargerLeContenu(racine), publies: ['b-zinc'] } });
    const mardiSoir = jourDe(mardi.pages.find((p) => p.chemin === '/matchs/').contenu, 'titre-ce-soir');
    expect(mardiSoir.dit).toMatch(/^Rien au programme aujourd’hui\./);
    expect(mardiSoir.lignes).toEqual([['/ce-soir/', 'Où regarder le match ce soir']]);
    for (const p of site.pages) expect(PREMIERS.test(p.contenu), p.chemin).toBe(false);
  });

  test('le titre d’une page de match, de club ou de compétition dit « où regarder » si elle montre un vrai bar, « quand » sinon', async () => {
    // Le scénario, ses bars publiés : dans le même passage, des pages qui montrent un bar et des pages qui n’en ont pas.
    // Rien à changer à la main : le passage qui publie un bar pour un match rend son « où » à la page.
    const h1De = titreDe;
    // Avec un vrai bar : « où regarder », ce que cherchent les fans.
    expect(pageDe('/matchs/psg-ol-2026-10-25/').titre).toBe('PSG – OL, 25 octobre : où regarder le match — Baromatch');
    expect(h1De(pageDe('/matchs/psg-ol-2026-10-25/'))).toBe(insecables('PSG – OL : où regarder le match'));
    expect(pageDe('/matchs/club/psg/').titre).toBe('Où regarder les matchs du PSG dans un bar à Paris');
    expect(pageDe('/matchs/competition/ligue-1/').titre).toBe('Où regarder la Ligue 1 dans un bar à Paris — Baromatch');
    // Sans bar : « quand » ; pour un match, le match et son jour.
    expect(pageDe('/matchs/lille-lens-2026-10-26/').titre).toBe('Lille – Lens, lundi 26 octobre — Baromatch');
    expect(h1De(pageDe('/matchs/lille-lens-2026-10-26/'))).toBe('Lille – Lens');
    expect(pageDe('/matchs/club/lille/').titre).toBe('Prochain match de Lille : horaire, date et calendrier');
    expect(pageDe('/matchs/competition/ligue-europa/').titre).toBe('Ligue Europa : quand regarder les matchs — Baromatch');
    // Les liens vers les pages des clubs et des compétitions suivent la même règle, page par page.
    expect(pageDe('/matchs/psg-ol-2026-10-25/').contenu).toContain('<a href="/matchs/club/psg/">Les matchs du PSG et où les voir</a>');
    expect(pageDe('/matchs/lille-lens-2026-10-26/').contenu).toContain('<a href="/matchs/club/lille/">Les matchs de Lille</a>');
    expect(pageDe('/matchs/lille-lens-2026-10-26/').contenu).toContain('<a href="/matchs/competition/ligue-1/">Les matchs de la Ligue 1 et où les voir</a>');
    // Un match reporté ou annulé ne se regarde pas, même si un bar l’avait annoncé : ni sur sa page, ni sur celle de sa
    // compétition, ni dans les liens vers elle. PSG – Barça annulé : la Ligue des champions n’a plus de match avec un bar.
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    for (const m of brut.matches.filter((x) => x.id.startsWith('m-psg-barca'))) m.status = 'CANCELLED';
    const annule = await construireEnMemoire({ brut, maintenant: VENDREDI, racine, contenu });
    const deLAnnule = (chemin) => annule.pages.find((p) => p.chemin === chemin);
    expect(deLAnnule('/matchs/psg-barca-2026-10-24/').barsNommes.length).toBeGreaterThan(0);
    expect(deLAnnule('/matchs/psg-barca-2026-10-24/').titre).toBe('PSG – Barça, samedi 24 octobre — Baromatch');
    expect(deLAnnule('/matchs/competition/ligue-des-champions/').titre).toBe('Ligue des champions : quand regarder les matchs — Baromatch');
    expect(deLAnnule('/matchs/club/psg/').titre).toBe('Où regarder les matchs du PSG dans un bar à Paris');
    expect(deLAnnule('/matchs/club/psg/').contenu).toContain('<a href="/matchs/competition/ligue-des-champions/">Les matchs de la Ligue des champions</a>');
    expect(deLAnnule('/matchs/club/psg/').contenu).toContain('<a href="/matchs/competition/ligue-1/">Les matchs de la Ligue 1 et où les voir</a>');
    // Chaque page de match à venir, de club et de compétition, du scénario (avec et sans match annulé) comme de l’état
    // réel (aucun bar publié) : « où » dans le titre et dans le h1 si, et seulement si, la page nomme au moins un vrai
    // bar pour un match qui se joue (une page de match reporté ou annulé est hors du plan du site : horsPlan).
    const reel = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: ENREGISTREMENT, racine, contenu: chargerLeContenu(racine) });
    const OU = /(?<!\p{L})où(?!\p{L})/iu;
    // Le titre d’une page de match à Paris dit « dans un bar à Paris » : la même promesse, la même condition (un vrai bar).
    const PROMET = /(?<!\p{L})où(?!\p{L})|^Regarder .+ dans un bar à /iu;
    const compte = { avec: 0, sans: 0 };
    for (const p of [...site.pages, ...annule.pages, ...reel.pages].filter((x) => ['club', 'competition'].includes(x.type) || (x.type === 'match' && x.partage))) {
      const montre = p.barsNommes.length > 0 && !p.horsPlan;
      compte[montre ? 'avec' : 'sans'] += 1;
      expect(PROMET.test(p.titre), `${p.chemin} : ${p.titre}`).toBe(montre);
      expect(OU.test(h1De(p)), `${p.chemin} : ${h1De(p)}`).toBe(montre);
    }
    expect(compte.avec).toBeGreaterThanOrEqual(5);
    expect(compte.sans).toBeGreaterThanOrEqual(40);
  });

  test('la semaine : « Aujourd’hui » avant 17 h, « Ce soir » ensuite, un match commencé puis joué sur sa ligne, « Fini pour ce soir » trois heures après', async () => {
    const jourA = async (instant) => jourDe((await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: Date.parse(instant), racine, contenu }))
      .pages.find((x) => x.chemin === '/matchs/').contenu, 'titre-ce-soir');
    expect((await jourA('2026-10-23T14:59:00Z')).titre).toBe('Aujourd’hui vendredi 23 octobre');
    const soir = await jourA('2026-10-23T15:00:00Z');
    expect(soir.titre).toBe('Ce soir vendredi 23 octobre');
    expect(soir.lignes[0]).toEqual(['/matchs/brest-nice-2026-10-23/', '20:45 Brest – Nice Ligue 1 1 bar à Lyon']);
    // Pendant le match, sa ligne dit qu’il a commencé, jamais une heure à venir ; deux heures et quart après, qu’il est joué.
    expect((await jourA('2026-10-23T19:30:00Z')).lignes[0]).toEqual(['/matchs/brest-nice-2026-10-23/', 'Commencé à 20:45 Brest – Nice Ligue 1 1 bar à Lyon']);
    expect((await jourA('2026-10-23T21:30:00Z')).lignes[0]).toEqual(['/matchs/brest-nice-2026-10-23/', 'Joué à 20:45 Brest – Nice Ligue 1 1 bar à Lyon']);
    // Brest – Nice, à 20:45, est joué depuis plus de trois heures à 23:46 : fini pour ce soir, la suite au lendemain.
    const fini = await jourA('2026-10-23T21:46:00Z');
    expect(fini.titre).toBe('Fini pour ce soir');
    expect(fini.dit).toContain('Les matchs de ce soir sont terminés.');
    expect(fini.dit).not.toContain('Brest');
  });

  test('un match reporté ou annulé le dit partout où il est listé : la semaine, la ville, le bar, les prochains matchs, en anglais aussi', async () => {
    // PSG – OL (dimanche 25, le Zinc) reporté ; Le Havre – PSG (vendredi 30, le Comptoir) annulé.
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    brut.matches = brut.matches.map((m) => (m.id === 'm-psg-ol' ? { ...m, status: 'POSTPONED' } : m.id === 'm-lehavre-psg' ? { ...m, status: 'CANCELLED' } : m));
    const enMemoire = (instant, anciens) => construireEnMemoire({ brut: structuredClone(brut), maintenant: Date.parse(instant), racine, contenu, anciens });
    const autre = await enMemoire('2026-10-23T08:00:00Z');
    const page = (chemin) => autre.pages.find((p) => p.chemin === chemin).contenu;
    // Une ligne de match (un <li>), trouvée par le nom du match ; ses dessins sont décoratifs.
    const lignesDe = (html) => html.split('<li').slice(1).map((l) => `<li${l.split('</li>')[0]}`);
    const ligneDe = (html, nom) => lignesDe(html.slice(html.indexOf('<div class="feuille'))).find((l) => dit(l).includes(nom));
    const reporte = '<strong>Match reporté</strong>';
    const annule = '<strong>Match annulé</strong>';
    // La semaine : le statut à la place des bars, ce jour-là comme la semaine d’après ; et le match n’est plus sur la pile de son jour.
    expect(dit(ligneDe(page('/matchs/'), 'PSG – OL'))).toBe('20:45 PSG – OL Ligue 1 · Match reporté');
    expect(ligneDe(page('/matchs/'), 'PSG – OL')).toContain(` · ${reporte}`);
    expect(dit(ligneDe(page('/matchs/'), 'Le Havre – PSG'))).toBe('19:00 Le Havre – PSG Ligue 1 · Match annulé');
    expect(ligneDe(page('/matchs/'), 'Le Havre – PSG')).toContain(` · ${annule}`);
    expect(dit(ligneDe(page('/matchs/'), 'PSG – Barça'))).toBe('21:00 PSG – Barça Ligue des champions 2 bars à Paris');
    expect(page('/matchs/')).toContain('<span class="visuellement-cache">Dimanche 25 octobre, 1 match à 14:00, Le Havre – Auxerre</span>');
    // « Les prochaines soirées à Paris » : le match, son statut, puis les bars qui l’avaient annoncé.
    const soirees = sansInsignes(page('/regarder-le-match/paris/')).replace(/\u00a0/g, ' ').split('id="titre-soirees"')[1].split('</section>')[0].split('<div class="rang rang--soir">');
    const soireeDe = (nom) => soirees.find((l) => l.includes(`>${nom}</a>`));
    expect(soireeDe('PSG – OL')).toMatch(new RegExp(`20:45 · Ligue 1 · ${reporte}</small>[\\s\\S]*<a href="/bar/le-zinc-des-amis-paris-11/#soiree-psg-ol-2026-10-25">`));
    expect(soireeDe('Le Havre – PSG')).toMatch(new RegExp(` · ${annule}</small>[\\s\\S]*<a href="/bar/le-comptoir-du-canal-paris-10/`));
    expect(soireeDe('PSG – Barça')).not.toMatch(/Match reporté|Match annulé/);
    // La page du bar : la soirée, sous son jour et sa compétition.
    const soireeDuBar = (chemin, id) => page(chemin).split(`id="${id}"`)[1].split('</li>')[0];
    const duZinc = soireeDuBar('/bar/le-zinc-des-amis-paris-11/', 'soiree-psg-ol-2026-10-25');
    expect(duZinc).toContain('<p class="soiree__quand"><time datetime="2026-10-25T20:45:00+01:00"><span class="soiree__jour">Dimanche 25 octobre</span> <span class="soiree__heure">20:45</span></time></p>');
    expect(duZinc).toContain(`<p class="regarder-carte__lieu">Ligue 1 · ${reporte}</p>`);
    expect(soireeDuBar('/bar/le-comptoir-du-canal-paris-10/', 'soiree-le-havre-psg-2026-10-30')).toContain(`<p class="regarder-carte__lieu">Ligue 1 · ${annule}</p>`);
    // « PSG et Barça : leurs prochains matchs », et en anglais « What’s next ».
    const laSuite = (html, id) => `<div class="feuille">${html.split(`id="${id}"`)[1].split('</section>')[0]}`;
    const prochains = laSuite(page('/matchs/psg-barca-2026-10-24/'), 'titre-prochains');
    expect(dit(ligneDe(prochains, 'PSG – OL'))).toMatch(/20:45 · Ligue 1 · Match reporté$/);
    expect(dit(ligneDe(prochains, 'Le Havre – PSG'))).toMatch(/19:00 · Ligue 1 · Match annulé$/);
    expect(dit(ligneDe(prochains, 'PSG – OM'))).toMatch(/21:00 · Ligue 1$/);
    const enAnglais = laSuite(page('/en/matches/psg-barca-2026-10-24/'), 'titre-prochains');
    expect(dit(ligneDe(enAnglais, 'PSG v Lyon'))).toMatch(/8:45 pm · Ligue 1 · Match postponed$/);
    expect(dit(ligneDe(enAnglais, 'Le Havre v PSG'))).toMatch(/7:00 pm · Ligue 1 · Match cancelled$/);
    // Le lundi, PSG – Barça est passé : « le prochain match » de sa page le dit aussi, en français et en anglais ; et sa table ne
    // montre pas l’affiche d’un match qui ne se joue pas.
    const lundi = await enMemoire('2026-10-26T08:00:00Z', {
      matchs: autre.pages.filter((p) => p.type === 'match').map((p) => ({ ...p.memoire, debut: Date.parse(p.memoire.debut) })), bars: [], adresses: {},
    });
    const passe = lundi.pages.find((p) => p.chemin === '/matchs/psg-barca-2026-10-24/');
    const leProchain = ligneDe(laSuite(passe.contenu, 'titre-passe'), 'Le Havre – PSG');
    expect(leProchain).toContain('href="/matchs/le-havre-psg-2026-10-30/"');
    expect(leProchain).toContain('<time class="rang__quand" datetime="2026-10-30T19:00:00+01:00">');
    expect(dit(leProchain)).toMatch(/19:00 · Ligue 1 · Match annulé$/);
    expect(dit(sceneDe(passe))).not.toMatch(/Le Havre|vendredi 30 octobre/);
    const passeEnAnglais = lundi.pages.find((p) => p.chemin === '/en/matches/psg-barca-2026-10-24/');
    const leSuivant = ligneDe(laSuite(passeEnAnglais.contenu, 'titre-passe'), 'Le Havre v PSG');
    expect(leSuivant).toContain('href="/en/matches/le-havre-psg-2026-10-30/"');
    expect(leSuivant).toContain('<time class="rang__quand" datetime="2026-10-30T19:00:00+01:00">');
    expect(dit(leSuivant)).toMatch(/Friday 30 October.*7:00 pm · Ligue 1 · Match cancelled$/);
    expect(dit(sceneDe(passeEnAnglais))).not.toMatch(/Le Havre|30 October/);
    // Un visiteur d’un autre pays lit de quelle heure il s’agit.
    expect(dit(passeEnAnglais.contenu)).toContain('in Paris time');
    // Chaque page passe toujours le contrôle.
    expect([...autre.refusees, ...lundi.refusees]).toEqual([]);
  });

  test('un bar sans soirée annoncée reste indexable et le dit', () => {
    const p = pageDe('/bar/au-bon-coin-lyon-2/');
    expect(p.indexable).toBe(true);
    expect(p.contenu).toContain('Pas de soirée annoncée pour l’instant.');
    expect(deType(p, 'Event')).toEqual([]);
    expect(deType(p, 'BarOrPub')[0]).toMatchObject({ name: 'Au Bon Coin', address: { postalCode: '69002' } });
  });

  test('chaque page : un fil d’Ariane balisé, rattaché à l’organisation de l’accueil par son @id', () => {
    for (const p of site.pages) {
      const [fil] = deType(p, 'BreadcrumbList');
      // Une page en anglais (anglais.mjs) part de « Baromatch » : l’accueil est en français.
      expect(fil.itemListElement[0], p.chemin).toMatchObject({ position: 1, name: p.langue === 'en' ? 'Baromatch' : 'Accueil', item: 'https://baromatch.fr/' });
      if (p.type === 'bar' || p.type === 'ville') expect(fil.itemListElement[1], p.chemin).toMatchObject({ position: 2, name: 'Les villes', item: 'https://baromatch.fr/regarder-le-match/' });
      expect(fil.itemListElement.at(-1).item, p.chemin).toBe(`https://baromatch.fr${p.chemin}`);
      const principal = donneesStructurees(p)[0];
      expect(principal.publisher, p.chemin).toEqual({ '@id': 'https://baromatch.fr/#organisation' });
      expect(principal.url, p.chemin).toBe(`https://baromatch.fr${p.chemin}`);
    }
  });

  test('la copie enregistrée de ce soir : zéro vrai bar, donc chaque page en noindex, sauf celles que les vrais matchs suffisent à remplir', async () => {
    const capture = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: ENREGISTREMENT, racine, contenu });
    // Sans aucun bar, seuls restent dans l’index ce qui ne nomme aucun bar et répond avec les vrais matchs : agenda/, les pages des
    // clubs et des compétitions qui ont un match à venir (suivre.mjs), « Ce soir » et la semaine (23 décembre 2026 : leur règle, dans
    // les deux sens, est dans tests/ce-soir.spec.mjs), et la Premier League et la Ligue des champions en anglais (28 décembre 2026 : les
    // jumelles de leurs pages en français, à la même règle, tests/anglais.spec.mjs), et « in a Paris pub » (tests/coin-en-page.spec.mjs ; en
    // français, elle attend un vrai bar). Paris, ses arrondissements, les pages des matchs et le reste des pages en anglais aussi.
    expect(capture.pages.filter((p) => p.indexable).map((p) => p.chemin).sort()).toEqual([...PAGES_SUIVIES, ...COMPETITIONS_EN_ANGLAIS, '/agenda/', '/ce-soir/', '/matchs/', '/matchs/pour-ton-site/'].sort());
    // Aucun titre de match ni de ville ne promet de bars, en français comme en anglais, même coupé (des noms longs).
    const sansBar = capture.pages.filter((p) => ['match', 'match-en', 'ville', 'club', 'competition'].includes(p.type));
    expect(sansBar.length).toBeGreaterThan(40);
    for (const p of sansBar) {
      expect(titreDe(p).length, p.chemin).toBeGreaterThan(5);
      expect(`${p.titre} · ${titreDe(p)}`, p.chemin).not.toMatch(/(?<!\p{L})bars?(?!\p{L})|diffus/iu);
      expect(p.titre.length, p.chemin).toBeLessThanOrEqual(60);
    }
    expect(capture.pages.filter((p) => p.type === 'bar')).toEqual([]);
    expect(capture.pages.filter((p) => !p.indexable).every((p) => robotsDe(p) === 'noindex')).toBe(true);
    for (const p of capture.pages) expect(p.contenu.replace(/[Dd]émo/g, ''), p.chemin).not.toMatch(/démo|Rivoli/i);
  });
});

test.describe('le validateur et le contrôle refusent ce qui est faux', () => {
  const vocabulaire = chargerLeVocabulaire();
  const bloc = (...graphe) => ({ '@context': 'https://schema.org', '@graph': graphe });
  const evenement = {
    '@type': 'Event', name: 'PSG – OL au Zinc', startDate: '2026-10-25T20:45:00+01:00', image: ['https://baromatch.fr/img/og-image-2026-12-30.jpg'],
    location: { '@type': 'BarOrPub', name: 'Le Zinc', address: { '@type': 'PostalAddress', streetAddress: '12 Rue Oberkampf', postalCode: '75011', addressLocality: 'Paris', addressCountry: 'FR' } },
  };

  test('schema.org : type, propriété, place de la propriété, type de valeur, énumération', () => {
    expect(validerUnBloc(vocabulaire, bloc(evenement))).toEqual([]);
    expect(vocabulaire.version).toBe('30.1');
    const erreurs = (noeud) => validerUnBloc(vocabulaire, bloc(noeud)).join('\n');
    expect(erreurs({ ...evenement, '@type': 'Evenement' })).toMatch(/le type « Evenement » n’existe pas/);
    expect(erreurs({ ...evenement, lieu: 'Paris' })).toMatch(/la propriété « lieu » n’existe pas/);
    expect(erreurs({ ...evenement, homeTeam: { '@type': 'SportsTeam', name: 'PSG' } })).toMatch(/« homeTeam » ne va pas sur Event/);
    expect(erreurs({ ...evenement, eventStatus: 'https://schema.org/InStock' })).toMatch(/n’est pas une valeur de EventStatusType/);
    expect(erreurs({ ...evenement, eventStatus: 'Prévu' })).toMatch(/n’est pas une valeur de EventStatusType/);
    expect(erreurs({ ...evenement, location: { ...evenement.location, '@type': 'SportsTeam' } })).toMatch(/un SportsTeam là où schema.org attend/);
    expect(erreurs({ ...evenement, startDate: 'dimanche' })).toMatch(/n’est pas une date ISO 8601/);
    expect(validerUnBloc(vocabulaire, { '@graph': [evenement] }).join()).toMatch(/@context/);
  });

  test('Google : ce qu’exige un Event et un fil d’Ariane ; rien de Google pour une FAQ', () => {
    const erreurs = (...graphe) => validerUnBloc(vocabulaire, bloc(...graphe)).join('\n');
    const { image: _image, ...sansImage } = evenement;
    expect(erreurs(sansImage)).toBe('');
    expect(erreurs({ ...evenement, image: ['/img/og-image-2026-12-30.jpg'] })).toMatch(/image qui n’est pas une adresse absolue/);
    expect(erreurs({ ...evenement, location: { '@type': 'BarOrPub', name: 'Le Zinc' } })).toMatch(/sans address PostalAddress/);
    expect(erreurs({ ...evenement, location: { ...evenement.location, address: { '@type': 'PostalAddress', streetAddress: '12 Rue Oberkampf' } } })).toMatch(/postalCode manque/);
    expect(erreurs({ ...evenement, startDate: undefined })).toMatch(/sans startDate/);
    // La place gratuite : son adresse, son prix, sa monnaie ; jamais « disponible » (une soirée peut se remplir après
    // le passage, et une page en ligne dirait encore InStock).
    const place = { '@type': 'Offer', price: 0, priceCurrency: 'EUR', url: 'https://magasin.exemple/baromatch-android' };
    expect(erreurs({ ...evenement, offers: place })).toBe('');
    expect(erreurs({ ...evenement, offers: { ...place, url: undefined } })).toMatch(/offers : url manque/);
    expect(erreurs({ ...evenement, offers: { ...place, availability: 'https://schema.org/InStock' } })).toMatch(/offers : jamais d’availability/);
    expect(erreurs({ ...evenement, offers: { ...place, availability: 'https://schema.org/SoldOut' } })).toMatch(/offers : jamais d’availability/);
    const fil = (elements) => ({ '@type': 'BreadcrumbList', itemListElement: elements.map((x) => ({ '@type': 'ListItem', ...x })) });
    expect(erreurs(fil([{ position: 1, name: 'Accueil', item: 'https://baromatch.fr/' }, { position: 2, name: 'Paris' }]))).toBe('');
    expect(erreurs(fil([{ position: 1, name: 'Accueil' }, { position: 2, name: 'Paris' }]))).toMatch(/item manque/);
    expect(erreurs(fil([{ position: 2, name: 'Accueil', item: 'https://baromatch.fr/' }, { position: 3, name: 'Paris' }]))).toMatch(/position 2, 1 attendu/);
    // Un match (SportsEvent) suit les règles d’un Event : sans lieu, refusé (le générateur ne l’écrit pas alors) ; avec son
    // stade, juste ; avec un bar pour lieu, ou sans ses deux équipes, refusé.
    const stade = { '@type': 'Place', name: 'Stade d’exemple', address: { '@type': 'PostalAddress', streetAddress: '1 Rue du Stade', postalCode: '75016', addressLocality: 'Paris', addressCountry: 'FR' } };
    const match = {
      '@type': 'SportsEvent', name: 'PSG – OL', startDate: '2026-10-25T20:45:00+01:00', eventStatus: 'https://schema.org/EventScheduled',
      homeTeam: { '@type': 'SportsTeam', name: 'PSG' }, awayTeam: { '@type': 'SportsTeam', name: 'OL' }, location: stade,
    };
    expect(erreurs(match)).toBe('');
    const { location: _stade, ...matchSansLieu } = match;
    expect(erreurs(matchSansLieu)).toMatch(/Event sans location de type Place/);
    expect(erreurs({ ...match, location: evenement.location })).toMatch(/un match ne se joue pas dans un bar/);
    expect(erreurs({ ...match, awayTeam: undefined })).toMatch(/sans awayTeam nommée/);
    expect(erreurs({ ...match, startDate: 'dimanche' })).toMatch(/n’est pas une date ISO 8601/);
    expect(erreurs({ ...match, eventStatus: 'https://schema.org/EventSoldOut' })).toMatch(/eventStatus/);
    const { location: _lieu, ...sansLieu } = evenement;
    expect(erreurs(sansLieu)).toMatch(/Event sans location de type Place/);
    // Une question sans réponse n’est pas une erreur de schema.org, et aucune règle de Google n’est appliquée à une FAQ.
    expect(erreurs({ '@type': 'FAQPage', name: 'FAQ', mainEntity: [{ '@type': 'Question', name: 'Une question ?' }] })).toBe('');
  });

  test('le contrôle des pages : titre, description, h1, noindex, « ! » et mots interdits', async () => {
    const site = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu });
    const p = site.pages.find((x) => x.chemin === '/regarder-le-match/paris/');
    expect(controlerLaPage(p)).toEqual([]);
    const avec = (remplacer) => controlerLaPage({ ...p, contenu: remplacer(p.contenu) }).join('\n');
    expect(avec((h) => h.replace(/<title>[^<]*/, '<title>Paris'))).toMatch(/titre de 5 caractères/);
    expect(avec((h) => h.replace(/<meta name="description" content="[^"]*"/, '<meta name="description" content="Trop court"'))).toMatch(/description de 10 caractères/);
    expect(avec((h) => h.replace('</main>', '<h1>Encore</h1></main>'))).toMatch(/2 h1/);
    expect(avec((h) => h.replace('max-image-preview:large', 'noindex'))).toMatch(/robots « noindex » pour une page indexable/);
    expect(avec((h) => h.replace('</main>', '<p>Venez nombreux !</p></main>'))).toMatch(/point d’exclamation/);
    expect(avec((h) => h.replace('</main>', '<p>Happy hour à 19 h.</p></main>'))).toMatch(/mot que le site ne publie pas/);
    expect(avec((h) => h.replace('</main>', '<p>Le score final.</p></main>'))).toMatch(/mot que le site ne publie pas/);
    expect(avec((h) => h.replace('</body>', '<script src="/x.js"></script></body>'))).toMatch(/un script autre/);
    // Le nom d’un bar est le sien : « Chez Max ! » ne refuse pas la page.
    expect(controlerLaPage({ ...p, contenu: p.contenu.replace('</main>', '<p>Chez Max !</p></main>') }, { motsDesBars: ['Chez Max !'] })).toEqual([]);
  });
});

// ---------- L’état, les pages passées, le plan du site, le badge, la liste blanche ----------

test.describe('d’un passage à l’autre', () => {
  const dossiers = [];
  const dossierVide = () => {
    const dossier = mkdtempSync(path.join(tmpdir(), 'pages-des-matchs-'));
    dossiers.push(dossier);
    return dossier;
  };
  test.afterAll(() => { for (const dossier of dossiers) rmSync(dossier, { recursive: true, force: true }); });
  const lire = (dossier, relatif) => readFileSync(path.join(dossier, relatif), 'utf8');
  const etatDe = (dossier) => JSON.parse(lire(dossier, 'regarder-le-match/etat.json'));
  const plan = (dossier) => lire(dossier, 'sitemap.xml');
  const passer = async (sortie, maintenant, options = {}) => construire({ source: `scenario:${SCENARIO}`, sortie, maintenant: Date.parse(maintenant), racine, contenu, rendu: await renduDesTests(), ...options });
  const scenarioSans = (dossier, retirer) => {
    const brut = JSON.parse(readFileSync(SCENARIO, 'utf8'));
    const fichier = path.join(dossier, 'scenario-modifie.json');
    writeFileSync(fichier, JSON.stringify(retirer(brut)));
    return `scenario:${fichier}`;
  };
  // Les fichiers écrits par le générateur (matchs/ et l’affiche de la semaine, regarder-le-match/, bar/ et les affiches des
  // bars, ce-soir/, en/, agenda/), relatifs au dossier.
  const fichiersGeneres = (sortie, dossier = '') => (dossier ? readdirSync(path.join(sortie, dossier)) : ['matchs', 'regarder-le-match', 'bar', 'ce-soir', 'en', 'agenda'].filter((d) => existsSync(path.join(sortie, d))))
    .flatMap((nom) => {
      const relatif = dossier ? path.posix.join(dossier, nom) : nom;
      return statSync(path.join(sortie, relatif)).isDirectory() ? fichiersGeneres(sortie, relatif) : [relatif];
    });
  // Chaque lien (et chaque adresse des données structurées) d’une page écrite vers une page générée qui n’existe pas.
  // Une page écrite à la main dans un de ces dossiers (la page des bars en anglais, /en/for-bars/, où mène le bloc des
  // bars des pages en anglais) n’est pas écrite par le générateur : elle est dans le dépôt.
  const ECRITES_A_LA_MAIN = new Set(PAGES_DU_CADRE.map((p) => p.chemin).filter((chemin) => chemin.endsWith('/')));
  const liensVersDesPagesAbsentes = (sortie) => fichiersGeneres(sortie).filter((f) => f.endsWith('.html'))
    .flatMap((f) => [...lire(sortie, f).matchAll(/(?:href="|"https:\/\/baromatch\.fr)(\/(?:matchs|regarder-le-match|bar|ce-soir|en|agenda)\/(?:[a-z0-9-]+\/)*)/g)]
      .map((m) => m[1]).filter((chemin) => !existsSync(path.join(sortie, chemin, 'index.html')) && !ECRITES_A_LA_MAIN.has(chemin)).map((chemin) => `${f} → ${chemin}`));

  test('l’adresse de page d’un bar est stable : gardée s’il change de nom, jamais redonnée, « -2 » exclu', async () => {
    const sortie = dossierVide();
    await passer(sortie, '2026-10-21T08:00:00Z');
    expect(etatDe(sortie).adresses['le-zinc-des-amis-paris-11']).toBe('b-zinc');
    // Le Zinc change de nom ; un autre bar prend son ancien nom, à la même adresse.
    const source = scenarioSans(sortie, (brut) => ({
      ...brut,
      bars: [...brut.bars.map((b) => (b.id === 'b-zinc' ? { ...b, name: 'Le Zinc Rénové' } : b)),
        { id: 'b-zzz', name: 'Le Zinc des Amis', address: '12 Rue Oberkampf, 75011 Paris', isActive: true }],
    }));
    const avecZzz = { ...contenu, publies: [...PUBLIES_DU_SCENARIO, 'b-zzz'] };
    const resultat = await passer(sortie, '2026-10-21T09:00:00Z', { source, contenu: avecZzz });
    const nomDe = (chemin) => resultat.fichiers.find((f) => f.chemin === chemin)?.bar?.nom;
    expect(nomDe('/bar/le-zinc-des-amis-paris-11/')).toBe('Le Zinc Rénové');
    expect(nomDe('/bar/le-zinc-des-amis-paris-11-2/')).toBe('Le Zinc des Amis');
    expect(resultat.fichiers.some((f) => f.chemin.startsWith('/bar/le-zinc-renove'))).toBe(false);
    expect(etatDe(sortie).adresses).toMatchObject({ 'le-zinc-des-amis-paris-11': 'b-zinc', 'le-zinc-des-amis-paris-11-2': 'b-zzz' });
    // L’exclusion du bar en « -2 » (par son identifiant) retire ce bar-là, et seulement lui : sa page ne dit plus son nom.
    await passer(sortie, '2026-10-21T10:00:00Z', { source, contenu: { ...avecZzz, exclus: ['b-zzz'] } });
    expect(lire(sortie, 'bar/le-zinc-des-amis-paris-11-2/index.html')).not.toContain('Le Zinc des Amis');
    expect(lire(sortie, 'bar/le-zinc-des-amis-paris-11/index.html')).toContain('Le Zinc Rénové');
    expect(etatDe(sortie).adresses['le-zinc-des-amis-paris-11-2']).toBeUndefined();
    // Sans état, deux bars du même nom : le second prend « -2 », et l’exclure par cette adresse garde le premier.
    const brut = await lireLaSource(`scenario:${SCENARIO}`);
    brut.bars.push({ id: 'b-zzz', name: 'Le Zinc des Amis', address: '14 Rue Oberkampf, 75011 Paris', isActive: true });
    const deux = preparer(brut, { maintenant: VENDREDI, ...contenu, publies: [...PUBLIES_DU_SCENARIO, 'b-zzz'], exclus: ['b-zzz'] });
    expect(deux.bars.filter((b) => b.nom === 'Le Zinc des Amis').map((b) => [b.id, b.slug])).toEqual([['b-zinc', 'le-zinc-des-amis-paris-11']]);
  });

  test('un bar qui n’est plus publié : l’adresse de sa page (qui porte son nom) quitte l’état public au plus tard avec sa page', async () => {
    const sortie = dossierVide();
    await passer(sortie, '2026-10-21T08:00:00Z');
    expect(etatDe(sortie).adresses['le-zinc-des-amis-paris-11']).toBe('b-zinc');
    // Retiré de la liste des bars publiés : son nom quitte les adresses données ; seule sa page « n’est plus sur
    // Baromatch » garde son adresse, le temps qu’elle existe (30 jours).
    const sansZinc = { ...contenu, publies: PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-zinc') };
    await passer(sortie, '2026-10-22T08:00:00Z', { contenu: sansZinc });
    expect(etatDe(sortie).adresses['le-zinc-des-amis-paris-11']).toBeUndefined();
    expect(Object.keys(etatDe(sortie).pages).filter((chemin) => chemin.includes('zinc'))).toEqual(['/bar/le-zinc-des-amis-paris-11/', '/bar/le-zinc-des-amis-paris-11/badge.svg']);
    // 30 jours après sa sortie, sa page disparaît, et avec elle le dernier mot de son nom dans l’état.
    await passer(sortie, '2026-11-22T08:00:00Z', { contenu: sansZinc });
    expect(existsSync(path.join(sortie, 'bar/le-zinc-des-amis-paris-11'))).toBe(false);
    expect(lire(sortie, 'regarder-le-match/etat.json')).not.toMatch(/zinc/i);

    // Pendant ces 30 jours, un autre bar du même nom ne prend pas son adresse : la page du premier l’occupe encore.
    const autre = dossierVide();
    await passer(autre, '2026-10-21T08:00:00Z');
    await passer(autre, '2026-10-22T08:00:00Z', { contenu: sansZinc });
    const homonyme = scenarioSans(autre, (brut) => ({ ...brut, bars: [...brut.bars, { id: 'b-zzz', name: 'Le Zinc des Amis', address: '14 Rue Oberkampf, 75011 Paris', isActive: true }] }));
    await passer(autre, '2026-10-23T08:00:00Z', { source: homonyme, contenu: { ...sansZinc, publies: [...sansZinc.publies, 'b-zzz'] } });
    expect(etatDe(autre).adresses).toMatchObject({ 'le-zinc-des-amis-paris-11-2': 'b-zzz' });
    expect(lire(autre, 'bar/le-zinc-des-amis-paris-11/index.html')).toContain('Ce bar n’est plus sur Baromatch.');

    // Le mode d’emploi le dit, dans les deux listes publiques.
    const publies = JSON.parse(readFileSync(path.join(racine, 'generateur', 'bars-publies.json'), 'utf8'))._lisezMoi;
    const exclus = JSON.parse(readFileSync(path.join(racine, 'generateur', 'bars-exclus.json'), 'utf8'))._lisezMoi;
    for (const texte of [publies, exclus]) {
      expect(texte).toContain('demande à ne plus apparaître');
      expect(texte).toContain('30 jours');
      expect(texte).toContain('etat.json');
    }
  });

  test('reporté, annulé, prolongations, marque.json et état illisible', async () => {
    // Le jour de Paris lu morceau par morceau, jamais par le format d’une langue.
    expect(readFileSync(path.join(racine, 'generateur', 'heure.mjs'), 'utf8')).not.toContain('en-CA');
    expect(jourDeParis(Date.parse('2026-10-24T22:30:00Z'))).toBe('2026-10-25');

    // Reporté ou annulé : l’Event le dit, la page aussi ; lisible si des bars l’annonçaient, mais hors du plan du site.
    const sortie = dossierVide();
    const source = scenarioSans(sortie, (brut) => ({
      ...brut,
      matches: brut.matches.map((m) => (m.id === 'm-psg-ol' ? { ...m, status: 'POSTPONED' } : m.id.startsWith('m-psg-barca') ? { ...m, status: 'CANCELLED' } : m)),
    }));
    const resultat = await passer(sortie, '2026-10-23T08:00:00Z', { source });
    const ol = resultat.fichiers.find((f) => f.chemin === '/matchs/psg-ol-2026-10-25/');
    expect(dit(sceneDe(ol))).toContain('Match reporté Il était prévu le dimanche 25 octobre à 20:45. Vérifie auprès du bar avant de te déplacer.');
    expect(dit(ol.contenu)).toContain('Dès que sa nouvelle date est au programme, cette page te la donne.');
    expect(ol.indexable).toBe(true);
    expect(ol.contenu).not.toContain('content="noindex"');
    expect(ol.jsonld.filter((x) => x['@type'] === 'Event').map((x) => x.eventStatus)).toEqual(['https://schema.org/EventPostponed', 'https://schema.org/EventPostponed']);
    const barca = resultat.fichiers.find((f) => f.chemin.startsWith('/matchs/psg-barca-'));
    expect(dit(sceneDe(barca))).toContain('Match annulé Il était prévu le samedi 24 octobre à 21:00. Vérifie auprès du bar avant de te déplacer.');
    // Ni l’un ni l’autre ne s’annonce comme un match qui se joue : ni temps qui reste, ni « où regarder », ni agenda, ni affiche à imprimer.
    for (const p of [ol, barca]) {
      expect(p.contenu, p.chemin).not.toMatch(/data-decompte=|Coup d’envoi|match\.ics|data-imprimer/);
      expect(`${p.titre} ${titreDe(p)}`, p.chemin).not.toContain('où regarder');
    }
    expect(barca.jsonld.find((x) => x['@type'] === 'Event').eventStatus).toBe('https://schema.org/EventCancelled');
    expect(plan(sortie)).not.toContain('/matchs/psg-ol-2026-10-25/');
    expect(plan(sortie)).not.toContain(barca.chemin);
    expect(plan(sortie)).toContain('/bar/le-zinc-des-amis-paris-11/');

    // Un match est passé trois heures après le coup d’envoi (20 h 45 à Paris), pas deux : prolongations, tirs au but.
    const pageA = async (instant) => (await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: Date.parse(instant), racine, contenu })).pages.find((p) => p.chemin === '/matchs/psg-ol-2026-10-25/');
    expect((await pageA('2026-10-25T22:30:00Z')).indexable).toBe(true);
    expect(await pageA('2026-10-25T22:50:00Z')).toBeUndefined();

    // L’appli dite ouverte sans lien de magasin : une erreur claire, rien n’est fabriqué.
    const sansLien = { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: '', iphone: '' } } };
    await expect(construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: sansLien })).rejects.toThrow(/marque\.json : « appli\.ouverte » est vrai, mais aucun lien de magasin/);

    // Un état illisible arrête tout, sans remise à zéro.
    for (const abime of ['', '{"pages": ', '[]']) {
      writeFileSync(path.join(sortie, 'regarder-le-match/etat.json'), abime);
      await expect(passer(sortie, '2026-10-23T09:00:00Z', { source }), JSON.stringify(abime)).rejects.toThrow(/etat\.json est illisible.*rien n’est écrit/);
      expect(lire(sortie, 'regarder-le-match/etat.json')).toBe(abime);
    }
  });

  test('les bornes : un nom de club ou de bar très long est coupé proprement, et « onair=1 » dans un nom n’est pas un attribut', async () => {
    const sortie = dossierVide();
    const longBar = 'Le Grand Comptoir Lumineux des Supporters du Faubourg Saint-Antoine, et de Bercy';
    expect(longBar).toHaveLength(80);
    const source = scenarioSans(sortie, (brut) => ({
      ...brut,
      matches: [...brut.matches, {
        id: 'm-long', startAt: '2026-10-27T19:00:00.000Z', league: 'Premier League',
        homeTeam: 'Wolverhampton Wanderers FC', awayTeam: 'Brighton & Hove Albion FC',
        homeClub: { slug: 'wolverhampton-x', canonicalName: 'Wolverhampton Wanderers FC' }, awayClub: { slug: 'brighton-x', canonicalName: 'Brighton & Hove Albion FC' },
      }],
      bars: [...brut.bars,
        { id: 'b-long', name: longBar, address: '30 Rue de Lappe, 75011 Paris', isActive: true },
        { id: 'b-spot', name: 'Le Spot onair=1', address: '31 Rue de Lappe, 75011 Paris', isActive: true }],
      matchNights: [...brut.matchNights,
        { id: 'n-long', status: 'OPEN', bar: { id: 'b-long' }, match: { id: 'm-long' }, offer: null },
        { id: 'n-spot', status: 'OPEN', bar: { id: 'b-spot' }, match: { id: 'm-long' }, offer: null }],
    }));
    const resultat = await passer(sortie, '2026-10-23T08:00:00Z', { source, contenu: { ...contenu, publies: [...PUBLIES_DU_SCENARIO, 'b-long', 'b-spot'] } });
    expect(resultat.avertissements.filter((a) => a.startsWith('Page refusée'))).toEqual([]);
    const pageDe = (debut) => resultat.fichiers.find((f) => f.chemin.startsWith(debut) && f.chemin.endsWith('/'));
    for (const p of [pageDe('/matchs/wolverhampton-wanderers-brighton-hove-albion-'), pageDe('/bar/le-grand-comptoir'), pageDe('/bar/le-spot-onair-1')]) {
      expect(p, 'page publiée').toBeTruthy();
      expect(p.titre.length, p.titre).toBeLessThanOrEqual(60);
      expect(p.description.length, p.description).toBeLessThanOrEqual(155);
      expect(controlerLaPage(p)).toEqual([]);
    }
    expect(pageDe('/matchs/wolverhampton').titre).toMatch(/[^\s,:]…$/);
    // Un vrai attribut d’évènement reste refusé, même dans une page par ailleurs juste.
    const spot = pageDe('/bar/le-spot-onair-1');
    expect(controlerLaPage({ ...spot, contenu: spot.contenu.replace('<h1 ', '<h1 onclick="x()" ') }).join()).toMatch(/attribut d’évènement/);
    expect(controlerLaPage({ ...spot, contenu: spot.contenu.replace('<h1 ', '<h1 data-x=\'a onair=1\' ') })).toEqual([]);
  });

  test('une page refusée garde sa version précédente 24 heures au plus sans arrêter le passage ; une erreur du gabarit commun l’arrête', async () => {
    const sortie = dossierVide();
    await passer(sortie, '2026-10-23T08:00:00Z');
    const fichier = 'bar/au-bon-coin-lyon-2/index.html';
    const avant = { page: lire(sortie, fichier), badge: lire(sortie, 'bar/au-bon-coin-lyon-2/badge.svg'), etat: etatDe(sortie).pages['/bar/au-bon-coin-lyon-2/'] };
    // L’état dit quels bars chaque page nomme : ici, le bar lui-même.
    expect(avant.etat.bars).toEqual(['b-coin']);
    // Un texte faux sur les seules pages des bars sans soirée : elles sont refusées, les autres passent.
    const faux = structuredClone(contenu);
    faux.textes.bar.sansSoiree = 'Pas de soirée annoncée pour l’instant !';
    const resultat = await passer(sortie, '2026-10-23T10:00:00Z', { contenu: faux });
    expect(resultat.avertissements.some((a) => a.startsWith('Page refusée, sa version précédente reste en ligne : /bar/au-bon-coin-lyon-2/'))).toBe(true);
    expect(lire(sortie, fichier)).toBe(avant.page);
    expect(lire(sortie, 'bar/au-bon-coin-lyon-2/badge.svg')).toBe(avant.badge);
    expect(etatDe(sortie).pages['/bar/au-bon-coin-lyon-2/']).toEqual({ ...avant.etat, gardeeDepuis: '2026-10-23T10:00:00.000Z' });
    expect(plan(sortie)).toContain('/bar/au-bon-coin-lyon-2/</loc>');
    expect(resultat.supprimees).toEqual([]);
    // Toujours refusée le lendemain matin : gardée, depuis la même heure.
    await passer(sortie, '2026-10-24T09:00:00Z', { contenu: faux });
    expect(lire(sortie, fichier)).toBe(avant.page);
    expect(etatDe(sortie).pages['/bar/au-bon-coin-lyon-2/'].gardeeDepuis).toBe('2026-10-23T10:00:00.000Z');
    // 24 heures après : elle vieillit, une page neutre la remplace (noindex, hors du plan du site, badge générique).
    const lendemain = await passer(sortie, '2026-10-24T10:00:00Z', { contenu: faux });
    expect(lendemain.avertissements).toContainEqual(expect.stringMatching(/^Page refusée, remplacée par une page neutre : \/bar\/au-bon-coin-lyon-2\/ .* sa version précédente ne reste pas : elle est gardée depuis plus de 24 heures$/));
    const neutre = lire(sortie, fichier);
    expect(neutre).toContain('<h1 class="regarder-titre">Cette page se met à jour</h1>');
    expect(neutre).toContain('<meta name="robots" content="noindex">');
    expect(neutre).not.toContain('Bon Coin');
    expect(lire(sortie, 'bar/au-bon-coin-lyon-2/badge.svg')).not.toContain('Bon Coin');
    expect(plan(sortie)).not.toContain('/bar/au-bon-coin-lyon-2/');
    expect(etatDe(sortie).pages['/bar/au-bon-coin-lyon-2/']).toMatchObject({ repli: true, indexable: false, bars: [], memoire: { id: 'b-coin' } });
    expect(lendemain.changees).toContain('https://baromatch.fr/bar/au-bon-coin-lyon-2/');
    // Le texte réparé, la vraie page revient.
    await passer(sortie, '2026-10-24T13:00:00Z');
    expect(titreDe({ contenu: lire(sortie, fichier) })).toBe('Au Bon Coin');
    expect(etatDe(sortie).pages['/bar/au-bon-coin-lyon-2/'].repli).toBeUndefined();
    // Le fil d’Ariane de chaque page faux : toutes refusées, rien n’est écrit. Il part de l’accueil, et celui d’un match de « Matchs ».
    const gabarit = structuredClone(contenu);
    gabarit.textes.fil.accueil = 'Accueil !';
    gabarit.textes.fil.lesMatchs = 'Matchs !';
    const etatAvant = lire(sortie, 'regarder-le-match/etat.json');
    await expect(passer(sortie, '2026-10-24T14:00:00Z', { contenu: gabarit })).rejects.toThrow(/Pages refusées, rien n’est écrit/);
    expect(lire(sortie, 'regarder-le-match/etat.json')).toBe(etatAvant);
  });

  test('une page refusée qui nomme un bar retiré ne reste pas : une page neutre la remplace, et aucun lien ne mène à une page absente', async () => {
    const sortie = dossierVide();
    await passer(sortie, '2026-10-21T08:00:00Z');
    expect(lire(sortie, 'matchs/psg-ol-2026-10-25/index.html')).toContain('Le Zinc des Amis');
    // Le Zinc retire son accord, au passage même où un texte faux fait refuser chaque page de match à venir.
    const faux = structuredClone(contenu);
    faux.publies = PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-zinc');
    faux.textes.match.titreBars = 'Les bars qui le diffusent !';
    const resultat = await passer(sortie, '2026-10-21T09:00:00Z', { contenu: faux });
    // La page qui nommait le Zinc : la page neutre, sans son nom.
    const page = lire(sortie, 'matchs/psg-ol-2026-10-25/index.html');
    expect(page).not.toContain('Zinc');
    expect(page).toContain('<h1 class="regarder-titre">Cette page se met à jour</h1>');
    expect(page).toContain('<a href="/matchs/">Les matchs de la semaine</a>');
    expect(page).toContain('<meta name="robots" content="noindex">');
    expect(resultat.avertissements).toContainEqual(expect.stringMatching(/^Page refusée, remplacée par une page neutre : \/matchs\/psg-ol-2026-10-25\/ .* sa version précédente ne reste pas : elle nomme un bar qui n’est plus publié \(b-zinc\)$/));
    // Celle qui ne nommait que des bars encore publiés garde sa version précédente.
    expect(resultat.avertissements).toContainEqual(expect.stringMatching(/^Page refusée, sa version précédente reste en ligne : \/matchs\/brest-nice-2026-10-23\//));
    // Son nom n’est plus nulle part : ni une page, ni un badge, ni l’état ; et chaque lien mène à une page qui existe.
    expect(fichiersGeneres(sortie).filter((f) => lire(sortie, f).includes('Zinc des Amis'))).toEqual([]);
    expect(liensVersDesPagesAbsentes(sortie)).toEqual([]);
    // La page neutre garde la mémoire du match : le texte réparé, sa vraie page revient.
    await passer(sortie, '2026-10-21T10:00:00Z', { contenu: { ...contenu, publies: faux.publies } });
    const revenue = lire(sortie, 'matchs/psg-ol-2026-10-25/index.html');
    expect(revenue).toContain('La Cave des Gones');
    expect(revenue).not.toContain('Zinc');
  });

  test('« Ce soir », une page en anglais, refusées au passage où un bar qu’elles nomment est retiré : leur version précédente ne reste pas', async () => {
    const sortie = dossierVide();
    await passer(sortie, '2026-10-23T08:00:00Z');
    // « Ce soir » nomme La Cave des Gones (Brest – Nice), /en/ le Zinc et le Comptoir ; l’état le dit.
    expect(lire(sortie, 'ce-soir/index.html')).toContain('La Cave des Gones');
    expect(etatDe(sortie).pages['/ce-soir/'].bars).toEqual(['b-gones']);
    expect(lire(sortie, 'en/index.html')).toContain('Le Zinc des Amis');
    expect(etatDe(sortie).pages['/en/'].bars.sort()).toEqual(['b-comptoir', 'b-zinc']);
    // Les autres pages qui ne nomment aucun bar le disent aussi : la semaine, l’agenda, l’affiche de la semaine.
    for (const chemin of ['/matchs/', '/agenda/', '/matchs/affiche/']) expect(etatDe(sortie).pages[chemin].bars, chemin).toEqual([]);
    expect(etatDe(sortie).pages['/bar/la-cave-des-gones-lyon-2/affiche/'].bars).toEqual(['b-gones']);
    // La Cave des Gones et le Zinc retirent leur accord, au passage même où un texte faux fait refuser « Ce soir » et le
    // guide de Paris en anglais.
    const faux = structuredClone(contenu);
    faux.publies = PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-gones' && id !== 'b-zinc');
    faux.textes.ceSoir.fil = 'Ce soir !';
    faux.anglais = { ...structuredClone(TEXTES_EN), paris: { ...TEXTES_EN.paris, titreMatchs: `${TEXTES_EN.paris.titreMatchs} !` } };
    const resultat = await passer(sortie, '2026-10-23T09:00:00Z', { contenu: faux });
    for (const [chemin, bar] of [['/ce-soir/', 'b-gones'], ['/en/', 'b-zinc']]) {
      expect(resultat.avertissements, chemin).toContainEqual(expect.stringMatching(new RegExp(`^Page refusée, remplacée par une page neutre : ${chemin} .* elle nomme un bar qui n’est plus publié \\([^)]*${bar}[^)]*\\)$`)));
    }
    for (const fichier of ['ce-soir/index.html', 'en/index.html']) {
      expect(lire(sortie, fichier), fichier).toContain('<h1 class="regarder-titre">Cette page se met à jour</h1>');
      expect(lire(sortie, fichier), fichier).toContain('<meta name="robots" content="noindex">');
    }
    // Leurs noms ne sont plus nulle part (pages, affiches, agendas, en anglais) ; chaque lien mène à une page qui existe.
    expect(fichiersGeneres(sortie).filter((f) => /La Cave des Gones|Le Zinc des Amis/.test(lire(sortie, f)))).toEqual([]);
    expect(fichiersGeneres(sortie)).toEqual(expect.arrayContaining(['ce-soir/index.html', 'en/index.html', 'agenda/index.html', 'matchs/affiche/index.html']));
    expect(liensVersDesPagesAbsentes(sortie)).toEqual([]);
  });

  test('une page nouvelle refusée : une page neutre à son adresse, jamais un lien vers une page absente', async () => {
    const sortie = dossierVide();
    const faux = structuredClone(contenu);
    faux.textes.match.titreBars = 'Les bars qui le diffusent !';
    const resultat = await passer(sortie, '2026-10-23T08:00:00Z', { contenu: faux });
    expect(liensVersDesPagesAbsentes(sortie)).toEqual([]);
    expect(lire(sortie, 'matchs/psg-ol-2026-10-25/index.html')).toContain('<h1 class="regarder-titre">Cette page se met à jour</h1>');
    expect(resultat.avertissements).toContainEqual(expect.stringMatching(/^Page refusée, remplacée par une page neutre : \/matchs\/psg-ol-2026-10-25\/ .* sa version précédente ne reste pas : elle n’a pas de version précédente$/));
    // Le passage normal, lui non plus, n’a aucun lien vers une page absente.
    const normal = dossierVide();
    await passer(normal, '2026-10-23T08:00:00Z');
    expect(liensVersDesPagesAbsentes(normal)).toEqual([]);
  });

  test('une version précédente reste seulement si l’état dit quels bars elle nomme, tous publiés, et si chaque page qu’elle cite existe', () => {
    const html = '<a href="/matchs/psg-ol-2026-10-25/">PSG – OL</a> <a href="/bar/le-zinc-des-amis-paris-11/#soiree-x">Zinc</a> "url":"https://baromatch.fr/regarder-le-match/paris/"';
    expect(adressesCitees(html)).toEqual(['/matchs/psg-ol-2026-10-25/', '/bar/le-zinc-des-amis-paris-11/', '/regarder-le-match/paris/']);
    const existantes = new Set(adressesCitees(html));
    const maintenant = Date.parse('2026-10-23T08:00:00Z');
    const sure = { avant: { type: 'match', bars: ['b-zinc'] }, html, publies: new Set(['b-zinc']), existantes, maintenant };
    expect(raisonDeNePasGarder(sure)).toBeNull();
    expect(raisonDeNePasGarder({ ...sure, avant: { type: 'match' } })).toBe('l’état ne dit pas quels bars elle nomme');
    expect(raisonDeNePasGarder({ ...sure, publies: new Set() })).toBe('elle nomme un bar qui n’est plus publié (b-zinc)');
    expect(raisonDeNePasGarder({ ...sure, existantes: new Set(['/matchs/psg-ol-2026-10-25/', '/regarder-le-match/paris/']) })).toBe('elle mène à une page qui n’existe plus (/bar/le-zinc-des-amis-paris-11/)');
    expect(raisonDeNePasGarder({ ...sure, html: null })).toBe('elle n’a pas de version précédente');
    expect(raisonDeNePasGarder({ ...sure, imageManquante: true })).toBe('son image de partage n’est plus là');
    expect(raisonDeNePasGarder({ ...sure, avant: { ...sure.avant, gardeeDepuis: '2026-10-22T08:00:01Z' } })).toBeNull();
    expect(raisonDeNePasGarder({ ...sure, avant: { ...sure.avant, gardeeDepuis: '2026-10-22T08:00:00Z' } })).toBe('elle est gardée depuis plus de 24 heures');
  });

  test('une offre ordinaire ne fait refuser aucune page, et aucune offre n’est jamais dans la tête d’une page', async () => {
    const sortie = dossierVide();
    // Le Burger Club propose « Burger » : son nom est dans les titres de ses pages ; les autres offres deviennent uniques.
    const source = scenarioSans(sortie, (brut) => ({
      ...brut,
      bars: [...brut.bars, { id: 'b-burger', name: 'Le Burger Club', address: '30 Rue de Lappe, 75011 Paris', isActive: true }],
      matchNights: [...brut.matchNights.map((n, i) => (n.offer ? { ...n, offer: { ...n.offer, title: `Planche Zorglub ${i}`, hasAlcohol: false } } : n)),
        { id: 'n-burger', status: 'OPEN', bar: { id: 'b-burger' }, match: { id: 'm-psg-ol' }, offer: { title: 'Burger', priceCents: 1200, until: null, hasAlcohol: false } }],
    }));
    const resultat = await passer(sortie, '2026-10-23T08:00:00Z', { source, contenu: { ...contenu, publies: [...PUBLIES_DU_SCENARIO, 'b-burger'] } });
    expect(resultat.avertissements.filter((a) => a.startsWith('Page refusée'))).toEqual([]);
    for (const fichier of ['bar/le-burger-club-paris-11/index.html', 'matchs/psg-ol-2026-10-25/index.html', 'regarder-le-match/paris/index.html']) {
      expect(lire(sortie, fichier), fichier).toContain('Le Burger Club');
    }
    expect(lire(sortie, 'bar/le-burger-club-paris-11/index.html')).toContain('</span> Burger · 12 €</p>');
    // Par construction, aucune offre dans la tête d’une page (titre, description, aperçus, données structurées).
    expect(lire(sortie, 'bar/le-comptoir-du-canal-paris-10/index.html')).toContain('Planche Zorglub');
    for (const f of resultat.fichiers.filter((x) => x.chemin.endsWith('/'))) expect(f.contenu.split(/<body[^>]*>/)[0], f.chemin).not.toContain('Zorglub');
    expect(liensVersDesPagesAbsentes(sortie)).toEqual([]);
  });

  test('un match passé : la page reste, en noindex, hors du plan du site, vers le prochain match ; puis disparaît', async () => {
    const sortie = dossierVide();
    await passer(sortie, '2026-10-21T08:00:00Z');
    const avant = etatDe(sortie).pages['/matchs/om-lens-2026-10-22/'];
    expect(avant).toMatchObject({ type: 'match', cle: 'om-lens-2026-10-22', date: '2026-10-22T18:45:00.000Z', change: '2026-10-21', indexable: true });
    expect(avant.empreinte).toMatch(/^[\w-]{22}$/);
    expect(plan(sortie)).toContain('<loc>https://baromatch.fr/matchs/om-lens-2026-10-22/</loc><lastmod>2026-10-21</lastmod>');

    const resultat = await passer(sortie, '2026-10-23T08:00:00Z');
    const page = lire(sortie, 'matchs/om-lens-2026-10-22/index.html');
    expect(page).toContain('<meta name="robots" content="noindex">');
    expect(page).toContain('<h2 id="titre-passe">Ce match est passé</h2>');
    const suite = page.split('id="titre-passe"')[1].split('</section>')[0];
    expect(suite).toContain(insecables('<p class="chap__intro">Le prochain match :</p>'));
    expect(liensDe(suite)).toEqual([['/matchs/lille-lens-2026-10-26/', 'Lundi 26 octobre · lundi 26 octobre Lille – Lens 20:00 · Ligue 1']]);
    // Sur la table : son nom, son jour, et la petite affiche du match suivant, qui y mène ; plus d’affiche à lui, aucun score.
    const table = { contenu: page };
    expect(titreDe(table)).toBe('OM – Lens');
    expect(dit(sceneDe(table))).toContain('Ce match est passé Jeudi 22 octobre.');
    expect(liensDe(sceneDe(table))[0]).toEqual(['/matchs/lille-lens-2026-10-26/', 'Lille – Lens Le prochain match lundi 26 octobre à 20:00']);
    expect(page).not.toMatch(/regarder-carte|Zinc|data-decompte=/);
    expect(plan(sortie)).not.toContain('om-lens');
    const apres = etatDe(sortie).pages['/matchs/om-lens-2026-10-22/'];
    expect(apres).toMatchObject({ indexable: false, change: '2026-10-23' });
    // Une page qui n’a pas changé garde sa date ; le plan du site donne celle de son dernier vrai changement.
    expect(etatDe(sortie).pages['/matchs/psg-ol-2026-10-25/'].change).toBe('2026-10-21');
    expect(plan(sortie)).toContain('<loc>https://baromatch.fr/matchs/psg-ol-2026-10-25/</loc><lastmod>2026-10-21</lastmod>');
    expect(resultat.changees).not.toContain('https://baromatch.fr/matchs/psg-ol-2026-10-25/');
    expect(resultat.changees).toContain('https://baromatch.fr/matchs/');
    // IndexNow apprend aussi qu’une adresse indexable ne l’est plus.
    expect(resultat.changees).toContain('https://baromatch.fr/matchs/om-lens-2026-10-22/');

    // Le même passage refait n’écrit rien.
    expect((await passer(sortie, '2026-10-23T08:00:00Z')).ecrits).toEqual([]);

    // 30 jours après son coup d’envoi, la page disparaît, et l’état l’oublie.
    await passer(sortie, '2026-11-22T08:00:00Z');
    expect(existsSync(path.join(sortie, 'matchs/om-lens-2026-10-22'))).toBe(false);
    expect(etatDe(sortie).pages['/matchs/om-lens-2026-10-22/']).toBeUndefined();
    expect(existsSync(path.join(sortie, 'matchs/psg-ol-2026-10-25/index.html'))).toBe(true);
  });

  test('un seul vrai bar publié, une semaine de passages : « Ce soir », agenda/ et les guides en anglais n’entrent ni ne sortent de l’index', async () => {
    // Le Zinc des Amis (Paris 11e), seul publié : il montre PSG – Barça (Ligue des champions, samedi 24) et PSG – OL
    // (dimanche 25), rien d’autre. Aucun match de Premier League dans le scénario.
    const sortie = dossierVide();
    const unBar = { ...contenu, publies: ['b-zinc'] };
    const guides = ['/ce-soir/', '/agenda/', '/en/', '/en/champions-league/', '/en/premier-league/'];
    // La Ligue des champions n’a qu’un match dans ce scénario : sa page en anglais reste hors de l’index, comme sa jumelle en français, avec
    // ou sans bar (28 décembre 2026 : dès 2 matchs à venir, tests/anglais.spec.mjs).
    const attendu = { '/ce-soir/': true, '/agenda/': true, '/en/': true, '/en/champions-league/': false, '/en/premier-league/': false };
    const drapeaux = () => Object.fromEntries(guides.map((chemin) => [chemin, etatDe(sortie).pages[chemin].indexable]));
    const ceSoir = () => lire(sortie, 'ce-soir/index.html');
    const passages = [
      // Vendredi 23, 10 h : ce soir, Brest – Nice, sans bar ; samedi et dimanche, le Zinc.
      ['2026-10-23T08:00:00Z', () => {
        expect(dit(sceneDe({ contenu: ceSoir() }))).toContain('Pas encore de bar sur Baromatch pour les matchs d’aujourd’hui.');
        // Les prochains soirs au bar : le jour, le match, puis le bar, vers sa soirée.
        const soirs = ceSoir().split('<h2 id="titre-soirs">')[1].split('</section>')[0];
        expect(soirs).toMatch(/^Les prochains soirs au bar<\/h2>\s*<h3 class="regarder-jour">Samedi 24 octobre<\/h3>/);
        expect(dit(soirs)).toBe('Les prochains soirs au bar Samedi 24 octobre 21:00 PSG – Barça Ligue des champions Le Zinc des Amis (Paris 11e) Dimanche 25 octobre 20:45 PSG – OL Ligue 1 Le Zinc des Amis (Paris 11e)');
        expect(liensDe(soirs)).toContainEqual(['/bar/le-zinc-des-amis-paris-11/#soiree-psg-barca-2026-10-24', 'Le Zinc des Amis']);
      }],
      // Samedi 24, 20 h : ce soir, le Zinc montre PSG – Barça.
      ['2026-10-24T18:00:00Z', () => {
        expect(ceSoir()).toContain('<h2 id="titre-bars">Ce soir, dans un bar</h2>');
        expect(dit(sceneDe({ contenu: ceSoir() }))).toContain('Ce soir, 1 bar à Paris passe PSG – Barça.');
        expect(ceSoir()).not.toContain('id="titre-soirs"');
      }],
      // Lundi 26, mercredi 28, vendredi 30 : plus aucune soirée annoncée. Rien n’est promis.
      ['2026-10-26T08:00:00Z'], ['2026-10-28T19:00:00Z'], ['2026-10-30T08:00:00Z', () => {
        expect(dit(sceneDe({ contenu: ceSoir() }))).toContain('Pas encore de bar sur Baromatch pour les matchs d’aujourd’hui.');
        expect(ceSoir()).not.toMatch(/Zinc|regarder-carte__nom|id="titre-soirs"/);
        expect(lire(sortie, 'en/champions-league/index.html')).toContain('For now, no Paris bar on Baromatch has listed an upcoming European match.');
      }],
    ];
    for (const [quand, verifier] of passages) {
      await passer(sortie, quand, { contenu: unBar, rendu: null });
      expect(drapeaux(), quand).toEqual(attendu);
      for (const chemin of guides) expect(plan(sortie).includes(`<loc>https://baromatch.fr${chemin}</loc>`), `${chemin} ${quand}`).toBe(attendu[chemin]);
      verifier?.();
    }
    // Un mois après la dernière soirée du Zinc : /en/, « Ce soir » et agenda/ restent (il est toujours publié).
    await passer(sortie, '2026-11-23T20:00:00Z', { contenu: unBar, rendu: null });
    expect(drapeaux()).toEqual(attendu);
    // Sans aucun vrai bar publié, ni un seul match à venir (le dernier du scénario est joué) : tout en noindex.
    await passer(sortie, '2026-11-24T08:00:00Z', { contenu: { ...contenu, publies: [] }, rendu: null, accepterLesSuppressions: true });
    expect(drapeaux()).toEqual(Object.fromEntries(guides.map((chemin) => [chemin, false])));
  });

  test('un bar qui sort (disparu des données, retiré de la liste des bars publiés, exclu) : sans son nom, en noindex, vers sa ville, puis disparaît', async () => {
    const verifierLaSortie = (dossier, quand) => {
      const page = lire(dossier, 'bar/le-zinc-des-amis-paris-11/index.html');
      expect(page).toContain('<meta name="robots" content="noindex">');
      expect(page).toMatch(/<h1 class="regarder-titre titre__h bar__nom"><span class="aj [^"]+">Ce bar n’est plus<\/span> <span class="aj [^"]+">sur Baromatch\.<\/span><\/h1>/);
      expect(page).toContain('<a href="/regarder-le-match/paris/">Où regarder le match à Paris</a>');
      // Ni son nom, ni son adresse, ni sa position.
      expect(page).not.toMatch(/Zinc des Amis|Oberkampf|75011|BarOrPub|GeoCoordinates|latitude/);
      expect(plan(dossier)).not.toContain('le-zinc-des-amis');
      // L’état ne garde que son identifiant, sa ville et la date de sa sortie ; le badge redevient le badge générique.
      expect(etatDe(dossier).pages['/bar/le-zinc-des-amis-paris-11/'].memoire).toEqual({ id: 'b-zinc', ville: { cle: 'paris', nom: 'Paris' }, disparu: quand });
      const etat = lire(dossier, 'regarder-le-match/etat.json');
      expect(etat).not.toContain('Zinc des Amis');
      expect(etat).not.toContain('Oberkampf');
      const badge = lire(dossier, 'bar/le-zinc-des-amis-paris-11/badge.svg');
      expect(badge).not.toMatch(/Zinc|On diffuse|PSG/);
      expect(badge).toContain('<tspan fill="#FFB13D">baromatch.fr</tspan>');
      // Et il n’apparaît plus nulle part ailleurs : ni carte, ni décompte, ni donnée structurée.
      for (const fichier of ['regarder-le-match/paris/index.html', 'matchs/psg-ol-2026-10-25/index.html', 'matchs/index.html']) {
        expect(lire(dossier, fichier), fichier).not.toContain('Zinc');
      }
    };

    // Disparu des données.
    const sortie = dossierVide();
    await passer(sortie, '2026-10-21T08:00:00Z');
    // Même publié, un bar n’a dans l’état ni son nom ni son adresse.
    expect(lire(sortie, 'regarder-le-match/etat.json')).not.toContain('Oberkampf');
    const sansZinc = scenarioSans(sortie, (brut) => ({ ...brut, bars: brut.bars.filter((b) => b.id !== 'b-zinc') }));
    const resultat = await construire({ source: sansZinc, sortie, maintenant: Date.parse('2026-10-23T08:00:00Z'), racine, contenu, rendu: await renduDesTests() });
    verifierLaSortie(sortie, '2026-10-23T08:00:00.000Z');
    // IndexNow apprend que l’adresse n’est plus indexable.
    expect(resultat.changees).toContain('https://baromatch.fr/bar/le-zinc-des-amis-paris-11/');
    await construire({ source: sansZinc, sortie, maintenant: Date.parse('2026-11-23T08:00:00Z'), racine, contenu, rendu: await renduDesTests() });
    expect(existsSync(path.join(sortie, 'bar/le-zinc-des-amis-paris-11'))).toBe(false);

    // Retiré de la liste des bars publiés, ou mis dans la liste d’exclusion : pareil.
    for (const sansLui of [{ publies: PUBLIES_DU_SCENARIO.filter((id) => id !== 'b-zinc') }, { exclus: ['b-zinc'] }]) {
      const dossier = dossierVide();
      await passer(dossier, '2026-10-21T08:00:00Z');
      await passer(dossier, '2026-10-22T08:00:00Z', { contenu: { ...contenu, ...sansLui } });
      verifierLaSortie(dossier, '2026-10-22T08:00:00.000Z');
    }
  });

  test('le plan du site : les pages fixes telles quelles, les pages générées indexables seulement', async () => {
    const sortie = dossierVide();
    const fixe = readFileSync(path.join(racine, 'sitemap.xml'), 'utf8').replace(/\r\n/g, '\n')
      .replace('</urlset>', '  <url><loc>https://baromatch.fr/presse.html</loc><lastmod>2026-10-14</lastmod></url>\n  <url><loc>https://baromatch.fr/matchs/vieux-match-2026-01-01/</loc><lastmod>2026-01-01</lastmod></url>\n</urlset>');
    writeFileSync(path.join(sortie, 'sitemap.xml'), fixe);
    await passer(sortie, '2026-10-23T08:00:00Z');
    const xml = plan(sortie);
    const lignes = (texte) => texte.split('\n').filter((l) => l.includes('<url>'));
    // Les pages fixes : toutes les lignes qui ne sont pas des pages générées (etat.mjs, GENEREE), agenda/ compris.
    const fixes = lignes(fixe).filter((l) => !/<loc>https:\/\/baromatch\.fr\/(?:matchs|regarder-le-match|bar|ce-soir|agenda|en(?!\/for-bars\/))\//.test(l));
    expect(lignes(xml).slice(0, fixes.length)).toEqual(fixes);
    expect(xml).not.toContain('vieux-match');
    const etat = etatDe(sortie);
    const generees = lignes(xml).slice(fixes.length).map((l) => l.match(/<loc>https:\/\/baromatch\.fr([^<]*)<\/loc>/)[1]);
    expect(generees).toEqual(Object.keys(etat.pages).filter((c) => etat.pages[c].indexable && c.endsWith('/')));
    for (const chemin of ['/regarder-le-match/marseille/', '/matchs/lille-lens-2026-10-26/', '/matchs/ol-angers-2026-10-31/']) expect(generees).not.toContain(chemin);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset')).toBe(true);
  });

  test('la liste blanche : rien d’autre que matchs/, regarder-le-match/, bar/, ce-soir/, en/, agenda/ et sitemap.xml n’est touché', async () => {
    const sortie = dossierVide();
    // Un dossier qui ressemble au site : des fichiers que le générateur n’a pas le droit de toucher.
    const temoins = { 'index.html': 'accueil', 'marque.json': '{}', 'robots.txt': 'robots', 'bar.html': 'bar', 'matchs.txt': 'm', 'regarder.css': 'css' };
    for (const [nom, texte] of Object.entries(temoins)) writeFileSync(path.join(sortie, nom), texte);
    const avant = new Set(readdirSync(sortie));
    await passer(sortie, '2026-10-23T08:00:00Z');
    for (const [nom, texte] of Object.entries(temoins)) expect(lire(sortie, nom), nom).toBe(texte);
    const fichiers = (dossier, prefixe = '') => readdirSync(path.join(sortie, dossier)).flatMap((nom) => {
      const relatif = path.posix.join(dossier, nom);
      return statSync(path.join(sortie, relatif)).isDirectory() ? fichiers(relatif) : [relatif];
    });
    const crees = [...readdirSync(sortie)].filter((nom) => !avant.has(nom));
    expect(crees.sort()).toEqual(['agenda', 'bar', 'ce-soir', 'en', 'matchs', 'regarder-le-match', 'sitemap.xml']);
    const tous = ['agenda', 'bar', 'ce-soir', 'en', 'matchs', 'regarder-le-match'].flatMap((d) => fichiers(d));
    expect(tous.filter((relatif) => !estPermis(relatif))).toEqual([]);
    for (const refuse of ['index.html', 'marque.json', 'robots.txt', 'tests/x.html', 'matchs/../index.html', 'bar/x/script.js', 'generateur/construire.mjs']) {
      expect(estPermis(refuse), refuse).toBe(false);
      expect(() => ecrireUnFichier(sortie, refuse, 'x'), refuse).toThrow(/Chemin refusé/);
    }
    for (const permis of ['sitemap.xml', 'regarder-le-match/etat.json', 'matchs/index.html', 'bar/le-zinc-des-amis-paris-11/badge.svg']) expect(estPermis(permis), permis).toBe(true);
    // Le générateur lui-même n’écrit qu’en passant par cette liste.
    const source = readFileSync(path.join(racine, 'generateur', 'construire.mjs'), 'utf8') + readFileSync(path.join(racine, 'generateur', 'etat.mjs'), 'utf8');
    expect(source.match(/writeFileSync\(/g)).toHaveLength(2);
    expect(source).toContain('if (typeof options.changees === \'string\') writeFileSync(options.changees');
  });

  test('un passage du soir (chaque heure, de 18 h à minuit à Paris) ne refait les pages qu’un jour où joue un club ou une compétition suivis, ou un bar diffuse un match', async () => {
    // Le mardi 27 octobre, aucun match dans le scénario : rien n’est refait, rien n’est écrit, pas même l’état ou le
    // plan du site, et le journal le dit.
    const sortie = dossierVide();
    const journal = [];
    const rien = await passer(sortie, '2026-10-27T18:17:00Z', { seulementUnSoirDeMatch: true, journal: (ligne) => journal.push(ligne) });
    expect(rien.ecrits).toEqual([]);
    expect(rien.changees).toEqual([]);
    expect(readdirSync(sortie)).toEqual([]);
    expect(journal).toContain('Aucun match suivi aujourd’hui, aucun dans un bar : rien n’est refait.');
    // Le lundi 26, Lille – Lens, sans aucun bar : la réponse de la page de la Ligue 1 suit la soirée. À 19 h 17 à Paris, « Oui, à 20:00 », et le
    // match dessous ; à 21 h 17, le match commencé, « depuis 20:00 » ; à 23 h 17, « C’est joué ».
    const sansBar = dossierVide();
    const reponse = () => readFileSync(path.join(sansBar, 'matchs', 'competition', 'ligue-1', 'index.html'), 'utf8').match(/<span class="prochain__reponse"[^>]*>([\s\S]*?)<\/span>/)[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    const lues = [];
    for (const heure of ['18:17', '20:17', '22:17']) {
      const passage = await passer(sansBar, `2026-10-26T${heure}:00Z`, { seulementUnSoirDeMatch: true, contenu: { ...contenu, publies: [] }, accepterLesSuppressions: true });
      expect(passage.donnees.soirees).toEqual([]);
      expect(passage.ecrits).toEqual(expect.arrayContaining(['/matchs/club/lille/', '/matchs/club/lens/', '/matchs/competition/ligue-1/']));
      lues.push(reponse());
    }
    expect(lues).toEqual(['Oui : Lille – Lens, à 20:00.', 'Oui : Lille – Lens, à 20:00.', 'C’est joué : Lille – Lens.']);
    // Le vendredi 23 octobre, une soirée à 20 h 45 : le passage du soir refait tout, comme les autres.
    const soir = await passer(sortie, '2026-10-23T18:17:00Z', { seulementUnSoirDeMatch: true });
    expect(soir.ecrits.length).toBeGreaterThan(0);
    expect(existsSync(path.join(sortie, 'regarder-le-match/etat.json'))).toBe(true);
    // Un match que personne ne suit (ni la compétition, ni un club de la liste) ne réveille pas les passages du soir ; un club de la liste,
    // dans une coupe sans page, oui.
    const joue = (competition, ...cles) => unSuiviJoue([{ debut: Date.parse('2026-10-27T20:00:00Z'), competition, domicile: { cle: cles[0] }, exterieur: { cle: cles[1] } }], '2026-10-27');
    expect([joue('Championnat de Norvège', 'brann', 'molde'), joue('Coupe de France', 'thaon', 'om'), joue('Premier League', 'fulham', 'everton')]).toEqual([false, true, true]);
    // Sans l’option (toutes les 3 heures, juste après minuit, à la main, après un envoi sur main), un jour sans match
    // refait les pages aussi.
    const autre = dossierVide();
    expect((await passer(autre, '2026-10-27T18:17:00Z')).ecrits.length).toBeGreaterThan(0);
  });

  test('sur GitHub, un passage du soir sans match le dit à l’étape suivante (« refaites=non ») pour qu’elle n’enregistre rien', () => {
    // La ligne de commande telle que l’Action la lance : rien dans la sortie, une liste d’adresses changées vide, et
    // « refaites=non » dans les sorties de l’étape (GITHUB_OUTPUT), que l’envoi lit pour ne rien enregistrer.
    const sortie = dossierVide();
    const sorties = path.join(sortie, '..', `sorties-${path.basename(sortie)}.txt`);
    const changees = path.join(sortie, '..', `changees-${path.basename(sortie)}.txt`);
    // Le mardi 27 octobre, aucun match dans le scénario.
    const lancer = (...options) => spawnSync(process.execPath, [path.join(racine, 'generateur', 'construire.mjs'), `--source=scenario:${SCENARIO}`,
      `--sortie=${sortie}`, '--maintenant=2026-10-27T18:17:00Z', `--changees=${changees}`, ...options], {
      encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: sorties },
    });
    writeFileSync(sorties, '');
    const rien = lancer('--seulement-un-soir-de-match');
    expect(rien.status, rien.stderr).toBe(0);
    expect(readFileSync(sorties, 'utf8')).toBe('refaites=non\n');
    expect(readFileSync(changees, 'utf8')).toBe('');
    expect(readdirSync(sortie)).toEqual([]);
    expect(rien.stdout).toContain('Aucun match suivi aujourd’hui, aucun dans un bar : rien n’est refait.');
    // Des pages refaites (ici, sans l’option), rien n’est ajouté aux sorties : l’envoi se fait comme d’habitude.
    writeFileSync(sorties, '');
    const soir = lancer();
    expect(soir.status, soir.stderr).toBe(0);
    expect(readFileSync(sorties, 'utf8')).toBe('');
    expect(readdirSync(sortie).length).toBeGreaterThan(0);
    rmSync(sorties, { force: true });
    rmSync(changees, { force: true });
  });

  test('la prudence : un passage qui ferait disparaître plus de la moitié des pages n’écrit rien', async () => {
    // Les données manquantes ne vident pas le site : un match ou un bar absent garde sa page 30 jours (plus haut).
    // Mais un passage qui supprimerait d’un coup plus de la moitié des pages publiées (ici, après une longue pause,
    // soixante pages de matchs de septembre arrivées au bout de leurs 30 jours) s’arrête et le dit.
    const sortie = dossierVide();
    await passer(sortie, '2026-10-23T08:00:00Z');
    const etat = etatDe(sortie);
    for (let i = 1; i <= 60; i += 1) {
      const slug = `vieux-match-${i}-2026-09-01`;
      etat.pages[`/matchs/${slug}/`] = { type: 'match', cle: slug, date: '2026-09-01T18:00:00.000Z', empreinte: 'x', change: '2026-09-01', indexable: false,
        memoire: { slug, ids: [slug], debut: '2026-09-01T18:00:00.000Z', heureConfirmee: true, competition: 'Ligue 1', domicile: { cle: 'a', court: 'A', nom: 'A' }, exterieur: { cle: 'b', court: 'B', nom: 'B' } } };
    }
    writeFileSync(path.join(sortie, 'regarder-le-match/etat.json'), JSON.stringify(etat));
    const etatAvant = lire(sortie, 'regarder-le-match/etat.json');
    // Les pages du scénario : 21 en français (8 matchs, la semaine, 5 villes et leur index, 5 bars, « Ce soir »),
    // la page agenda/, 7 affiches à imprimer (celle de la semaine, une par vrai bar publié, la feuille du patron), 6 pages
    // en anglais (3 guides, 3 matchs) et 9 pages de compétitions, « pour ton site » et le coin de la rue dans ses deux langues : 47, et les 60 vieux matchs, 107 (51 vieux matchs n’en
    // feraient pas plus de la moitié). Les pages des clubs (13) et des arrondissements (20) ne comptent pas dans le
    // total : elles ne partent qu’après des mois, ou jamais, et feraient passer la perte des matchs sous le seuil.
    await expect(passer(sortie, '2026-10-23T09:00:00Z')).rejects.toThrow(/supprimerait 60 des 107 pages publiées : rien n’est écrit/);
    expect(lire(sortie, 'regarder-le-match/etat.json')).toBe(etatAvant);
    // Voulu : relancé en le disant, le passage les supprime.
    await passer(sortie, '2026-10-23T09:00:00Z', { accepterLesSuppressions: true });
    expect(Object.keys(etatDe(sortie).pages).filter((c) => c.includes('vieux-match'))).toEqual([]);
    // Des données illisibles n’écrivent rien non plus.
    const etatJuste = lire(sortie, 'regarder-le-match/etat.json');
    await expect(construire({ source: 'api', adresse: 'http://127.0.0.1:9', sortie, maintenant: Date.parse('2026-10-23T10:00:00Z'), racine })).rejects.toThrow(/Données illisibles/);
    expect(lire(sortie, 'regarder-le-match/etat.json')).toBe(etatJuste);
  });

  test('la prudence : une liste de bars ou de soirées vide, ou la moitié des bars ou des matchs à venir perdus, n’écrit rien', async () => {
    const sortie = dossierVide();
    await passer(sortie, '2026-10-23T08:00:00Z');
    const etatAvant = lire(sortie, 'regarder-le-match/etat.json');
    const garder = ['b-zinc', 'b-comptoir'];
    const cas = [
      [(brut) => ({ ...brut, bars: [] }), /la liste des bars est vide, alors que 5 bars sont publiés/],
      [(brut) => ({ ...brut, matchNights: [] }), /la liste des soirées est vide/],
      [(brut) => ({ ...brut, bars: brut.bars.filter((b) => garder.includes(b.id) || !/^b-(gones|coin|rennes)$/.test(b.id)) }), /3 des 5 bars publiés ne sont plus dans la liste des bars/],
      [(brut) => ({ ...brut, matches: brut.matches.slice(0, 2) }), /des \d+ matchs à venir publiés ne sont plus dans la liste des matchs/],
    ];
    for (const [modifier, message] of cas) {
      const source = scenarioSans(sortie, modifier);
      await expect(passer(sortie, '2026-10-23T09:00:00Z', { source })).rejects.toThrow(message);
      await expect(passer(sortie, '2026-10-23T09:00:00Z', { source })).rejects.toThrow(/rien n’est écrit.*--accepter-les-suppressions/s);
      expect(lire(sortie, 'regarder-le-match/etat.json')).toBe(etatAvant);
    }
    // Deux bars publiés, un qui part : rien ne bloque (sous le seuil). Et la case cochée accepte une liste tronquée.
    const deuxBars = { pages: {
      '/bar/a-paris-11/': { type: 'bar', memoire: { id: 'a' } }, '/bar/b-paris-11/': { type: 'bar', memoire: { id: 'b' } },
    } };
    expect(verifierLesListes({ precedent: deuxBars, donnees: { bars: [{ id: 'a' }], ecartes: [], matchs: [], recus: { bars: 1, soirees: 1 } }, maintenant: VENDREDI })).toEqual([]);
    await passer(sortie, '2026-10-23T09:00:00Z', { source: scenarioSans(sortie, (brut) => ({ ...brut, bars: [] })), accepterLesSuppressions: true });
    expect(lire(sortie, 'regarder-le-match/etat.json')).not.toBe(etatAvant);
  });

  test('le badge vivant : la prochaine soirée, ou « On diffuse le match », jamais « Réserve ta place » tant que l’appli est fermée', async () => {
    const sortie = dossierVide();
    await passer(sortie, '2026-10-23T08:00:00Z');
    const badge = (slug) => lire(sortie, `bar/${slug}/badge.svg`);
    const texte = (svg) => [...svg.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''));
    // Toujours la date, jamais « Ce soir » : une image fixe ne sait pas quel jour on la regarde.
    expect(texte(badge('la-cave-des-gones-lyon-2'))).toEqual(['Ven. 23 oct. · 20:45', 'Brest – Nice · sur Baromatch']);
    expect(texte(badge('le-zinc-des-amis-paris-11'))).toEqual(['Sam. 24 oct. · 21:00', 'PSG – Barça · sur Baromatch']);
    // L’aperçu sur la page du bar dit ce que le badge affiche.
    expect(lire(sortie, 'bar/la-cave-des-gones-lyon-2/index.html')).toContain(insecables('alt="Aperçu du badge : ven. 23 oct. · 20:45, Brest – Nice, sur Baromatch"'));
    expect(texte(badge('au-bon-coin-lyon-2'))).toEqual(['On diffuse le match', 'sur Baromatch']);
    const svg = badge('le-zinc-des-amis-paris-11');
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="360" height="72" viewBox="0 0 360 72" role="img" aria-labelledby="titre-badge">/);
    expect(svg).toContain('<title id="titre-badge">Le Zinc des Amis sur Baromatch : sam. 24 oct. · 21:00, PSG – Barça</title>');
    expect(svg).toContain('<rect x="0.5" y="0.5" width="359" height="71" rx="35.5" fill="#0A0B10" stroke="#FFFFFF" stroke-opacity="0.14"/>');
    expect(svg).toContain('fill="#F7F7F9"');
    expect(svg).toContain('<tspan fill="#FFB13D">sur Baromatch</tspan>');
    expect(svg).toContain('font-family="\'Bricolage Grotesque\', system-ui, -apple-system, \'Segoe UI\', Roboto, Arial, sans-serif"');
    // Le logo dans sa tuile, tel que le cadre du site le donne (contenu/tuile.svg).
    for (const [, d] of readFileSync(path.join(racine, 'generateur', 'contenu', 'tuile.svg'), 'utf8').matchAll(/ d="([^"]+)"/g)) expect(svg).toContain(` d="${d}"`);
    for (const slug of ['la-cave-des-gones-lyon-2', 'le-zinc-des-amis-paris-11', 'au-bon-coin-lyon-2']) {
      expect(badge(slug)).not.toMatch(/Réserve|Pinte|offre|<script|href=|Ce soir|Aujourd/i);
    }
    // L’appli ouverte : la dernière ligne devient « Réserve ta place sur Baromatch ».
    const ouverte = { ...contenu, marque: { ...contenu.marque, appli: { ouverte: true, android: MAGASIN, iphone: '' } } };
    await passer(sortie, '2026-10-23T08:00:00Z', { contenu: ouverte });
    expect(texte(badge('la-cave-des-gones-lyon-2'))).toEqual(['Ven. 23 oct. · 20:45 · Brest – Nice', 'Réserve ta place sur Baromatch']);
    expect(texte(badge('au-bon-coin-lyon-2'))).toEqual(['On diffuse le match', 'Réserve ta place sur Baromatch']);

    // Le code à coller : le badge et un lien vers la page du bar, au nom du bar, sans paramètre de suivi.
    const page = lire(sortie, 'bar/au-bon-coin-lyon-2/index.html');
    const code = page.match(/<textarea[^>]*readonly[^>]*>([^<]*)<\/textarea>/)[1];
    expect(code).toBe(echapper('<a href="https://baromatch.fr/bar/au-bon-coin-lyon-2/" title="Au Bon Coin sur Baromatch"><img src="https://baromatch.fr/bar/au-bon-coin-lyon-2/badge.svg" width="360" height="72" alt="Au Bon Coin sur Baromatch"></a>'));
    expect(page).toContain(insecables('<h2 id="titre-patron">Tu tiens ce bar ?</h2>'));
    expect(page).toContain('<summary>Ton badge, pour ton site</summary>');
  });

  test('la copie enregistrée de ce soir, écrite : tout en noindex sauf les outils faits des vrais matchs, le plan du site inchangé à part eux', async () => {
    const sortie = dossierVide();
    const resultat = await construire({ source: `capture:${CAPTURE}`, sortie, maintenant: ENREGISTREMENT, racine, contenu, rendu: await renduDesTests() });
    // « Ce soir », la semaine, son affiche, agenda/ et les pages des clubs et des compétitions qui ont un match à venir sont faits
    // des vrais matchs et ne nomment aucun bar : indexables même sans vrai bar (tests/ce-soir.spec.mjs, tests/affiche.spec.mjs,
    // tests/agenda.spec.mjs, tests/suivre.spec.mjs). Rien d’autre.
    const outils = ['/agenda/', '/ce-soir/', '/matchs/', '/matchs/affiche/', '/matchs/pour-ton-site/', ...PAGES_SUIVIES, ...COMPETITIONS_EN_ANGLAIS].sort();
    expect([...resultat.changees].sort()).toEqual(outils.map((c) => `https://baromatch.fr${c}`).sort());
    expect(Object.entries(etatDe(sortie).pages).filter(([, p]) => p.indexable).map(([chemin]) => chemin).sort()).toEqual(outils);
    // La mise à jour automatique écrit déjà ces pages dans le sitemap.xml enregistré : on les retire des deux côtés. Elle y met aussi, selon le jour,
    // chaque compétition suivie qui a des matchs : la Coupe de France n’en a aucun dans cette copie.
    const duJour = [...outils, ...Object.values(TEXTES_SUIVRE.competitions).map((c) => cheminDeLaCompetition(c.cle))];
    const sansLesOutils = (xml) => xml.replace(/\r\n/g, '\n').split('\n').filter((l) => !duJour.some((c) => l.includes(`<loc>https://baromatch.fr${c}</loc>`))).join('\n');
    expect(sansLesOutils(plan(sortie))).toBe(sansLesOutils(readFileSync(path.join(racine, 'sitemap.xml'), 'utf8')));
    for (const chemin of outils) expect(plan(sortie)).toContain(`<loc>https://baromatch.fr${chemin}</loc>`);
    expect(existsSync(path.join(sortie, 'bar'))).toBe(false);
  });
});

// ---------- L’Action et IndexNow ----------

test.describe('l’Action « Pages des matchs » et IndexNow', () => {
  const action = readFileSync(path.join(racine, '.github', 'workflows', 'pages-des-matchs.yml'), 'utf8').replace(/\r\n/g, '\n');

  test('l’Action : quand elle tourne, ce qu’elle peut, et qu’elle ne fait qu’un passage à la fois', () => {
    // Toutes les 3 heures, et juste après minuit à Paris, en heure d’été comme d’hiver : « Ce soir » passe au nouveau
    // jour quelques minutes après minuit, pas vers 1 h ou 2 h.
    const planifies = [...action.matchAll(/^ {4}- cron: '([^']+)'$/gm)].map((m) => m[1]);
    const premiers = ['17 */3 * * *', '17 16,17,19,20 * * *', '5 22 * * *', '5 23 * * *'];
    // Chaque passage a sa seconde chance, une demi-heure plus tard, aux mêmes heures : GitHub en saute quand il a trop à faire.
    const secondes = premiers.map((c) => c.replace(/^\d+/, (minute) => String(Number(minute) + 30)));
    expect(planifies).toEqual([...premiers, ...secondes]);
    expect(action.split('\n  workflow_dispatch:')[0].split('\n  schedule:\n')[1].split('\n').filter((l) => !l.trim().startsWith('#'))).toEqual([
      ...[...premiers, ...secondes].map((c) => `    - cron: '${c}'`),
    ]);
    // Les soirs de match, chaque heure de 18 h à minuit à Paris, en heure d’été comme d’hiver (les heures de cron sont
    // celles de UTC) : de 16 h à 21 h, un seul passage à 17 dans l’heure, ceux des 3 heures compris ; à 22 h, rien à 17,
    // celui de 22 h 05 vient de tout refaire ; le reste du jour, toutes les 3 heures.
    const heuresUtc = planifies.filter((c) => c.startsWith('17 ')).flatMap((c) => {
      const champ = c.split(' ')[1];
      return champ === '*/3' ? [0, 3, 6, 9, 12, 15, 18, 21] : champ.split(',').map(Number);
    });
    for (let heure = 0; heure < 24; heure += 1) {
      expect(heuresUtc.filter((h) => h === heure), `${heure} h UTC`).toHaveLength(heure >= 16 && heure <= 21 ? 1 : (heure % 3 === 0 ? 1 : 0));
    }
    const quotidiens = premiers.filter((c) => /^\d+ \d+ \* \* \*$/.test(c)).map((c) => c.split(' ').map(Number));
    // Chaque heure de la soirée à Paris, de 18 h à 23 h, a son passage : à 17, ou celui de 5 qui refait tout, en été,
    // en hiver et les deux jours de changement d’heure (25 octobre 2026, 28 mars 2027).
    for (const jour of ['2026-07-01', '2026-10-24', '2026-10-25', '2026-10-26', '2027-01-15', '2027-03-28']) {
      const [annee, mois, date] = jour.split('-').map(Number);
      const aParis = [...heuresUtc.map((h) => [h, 17]), ...quotidiens.map(([minute, h]) => [h, minute])]
        .map(([h, minute]) => heureDeParis(Date.UTC(annee, mois - 1, date, h, minute)));
      for (const heure of ['18', '19', '20', '21', '22', '23']) expect(aParis.filter((a) => a.startsWith(`${heure}:`)), `${jour} ${heure} h`).toHaveLength(1);
    }
    for (const jour of ['2026-07-01', '2026-10-24', '2026-10-25', '2026-10-26', '2027-01-15', '2027-03-28']) {
      const heures = quotidiens.map(([minute, heure]) => heureDeParis(Date.UTC(...jour.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0)), heure, minute)));
      expect(heures, jour).toContain('00:05');
    }
    expect(action).toMatch(/\n  workflow_dispatch:\n/);
    expect(action).toMatch(/\n  push:\n    branches: \[main\]\n    paths:\n      - 'generateur\/\*\*'\n      - 'marque\.json'\n/);
    // Le droit d’écrire le dépôt et de demander la publication de Pages, rien d’autre.
    expect(action).toMatch(/\npermissions:\n  contents: write\n  pages: write\n\n/);
    expect(action).toMatch(/\nconcurrency:\n  group: pages-des-matchs\n  cancel-in-progress: false\n/);
    // Lancée à la main depuis une autre branche, elle ne fait rien, et elle part toujours de main : jamais une autre
    // branche envoyée sur main. Lu dans son seul travail, et dans son étape de récupération du dépôt.
    const travaux = action.split('\njobs:\n')[1];
    expect([...travaux.matchAll(/^ {2}[a-z-]+:$/gm)]).toHaveLength(1);
    expect(travaux).toMatch(/^ {2}generer:\n(?: {4}#.*\n)* {4}if: github\.ref == 'refs\/heads\/main'\n/);
    expect(travaux).toMatch(/ {6}- uses: actions\/checkout@v7\n {8}with:\n {10}ref: main\n/);
    // Des actions à leur étiquette de version (vérifiées le 16 octobre 2026), Node 22 ; une seule installation, celle de
    // generateur/images : le rendu des images de partage et l’encodeur des QR codes des affiches, à leur version exacte
    // (npm ci, sans script d’installation), avant le générateur.
    expect([...action.matchAll(/uses: ([^\s]+)/g)].map((m) => m[1])).toEqual(['actions/checkout@v7', 'actions/setup-node@v7']);
    expect(action).toContain('node-version: 22');
    expect([...action.matchAll(/npm [^\n]*/g)].map((m) => m[0])).toEqual(['npm ci --ignore-scripts --no-audit --no-fund']);
    expect(action).toMatch(/\n {6}- name: Installer le rendu des images de partage\n {8}working-directory: generateur\/images\n {8}run: npm ci --ignore-scripts --no-audit --no-fund\n\n {6}- name: Construire et contrôler les pages\n/);
    expect(Object.keys(JSON.parse(readFileSync(path.join(racine, 'generateur/images/package.json'), 'utf8')).dependencies)).toEqual(['@resvg/resvg-js', 'qrcode-generator']);
    // Le générateur contre les listes publiques, les images exigées, lancé une seule fois (jamais dans l’étape qui a le
    // jeton : plus bas) ; seuls les chemins de la liste blanche sont enregistrés.
    expect(action.split('node generateur/construire.mjs --source=api --images=exiger --changees="$RUNNER_TEMP/changees.txt" $option')).toHaveLength(2);
    expect(action.match(/node generateur\/construire\.mjs[^\n]*/g)).toHaveLength(1);
    expect(action).toContain('for chemin in matchs regarder-le-match bar ce-soir en agenda sitemap.xml index.html; do');
    expect(action).toContain("grep -vqE '^(matchs|regarder-le-match|bar|ce-soir|en|agenda)/|^sitemap\\.xml$|^index\\.html$'");
    expect(action).toContain('git pull -q --rebase --autostash origin main');
    // Le jeton n’est pas gardé dans la configuration de git (le générateur tourne sans lui) : seule l’étape qui envoie
    // le reçoit pour git, le temps de l’envoi, comme actions/checkout le fait lui-même ; la demande de publication à
    // Pages le reçoit aussi (elle appelle l’API de GitHub, pas git).
    expect(action).toMatch(/ {6}- uses: actions\/checkout@v7\n {8}with:\n {10}ref: main\n {10}fetch-depth: 0\n(?: {10}#.*\n)* {10}persist-credentials: false\n/);
    const etapes = action.split('\n      - ');
    const avecLeJeton = etapes.filter((etape) => etape.includes('github.token')).map((etape) => etape.split('\n')[0]);
    expect(avecLeJeton).toEqual(['name: Enregistrer et envoyer les pages qui ont changé', 'name: Demander la publication à GitHub Pages']);
    // Le générateur, qui lit des données venues de dehors, et la mesure d’audience qui le précède
    // (generateur/mesure.mjs) ne tournent jamais dans une étape qui reçoit le jeton : retiré de leur environnement, il
    // resterait lisible (/proc). Chacun est lancé une fois, dans l’étape sans jeton ; un envoi refusé ne les relance pas
    // (tests/actions.spec.mjs lance l’étape d’envoi elle-même).
    const lancements = etapes.flatMap((etape) => etape.split('\n').map((ligne) => ligne.trim())
      .filter((ligne) => !ligne.startsWith('#') && /generateur\/(?:construire|mesure)\.mjs/.test(ligne)).map((ligne) => ({ ligne, jeton: etape.includes('JETON_GITHUB') })));
    expect(lancements.map((l) => [l.ligne.match(/generateur\/(\w+)\.mjs/)[1], l.jeton])).toEqual([['mesure', false], ['construire', false]]);
    expect(action).not.toContain('env -u');
    expect(action).toContain('git -c "http.https://github.com/.extraheader=$entete" push -q origin HEAD:main');
    expect(action).not.toMatch(/git push|remote set-url/);
    // La publication demandée après l’envoi ; IndexNow n’arrête jamais l’Action.
    expect(action).toMatch(/node generateur\/publier\.mjs pages\n/);
    expect(action).toMatch(/continue-on-error: true\n        run: node generateur\/publier\.mjs indexnow "\$RUNNER_TEMP\/changees\.txt"\n/);
  });

  test('la publication : redemandée si la dernière n’est pas celle de main, suivie à son adresse, puis seulement IndexNow', async () => {
    const DEPOT = 'proprietaire/site';
    const LATEST = `https://api.github.com/repos/${DEPOT}/pages/builds/latest`;
    const SUIVIE = `https://api.github.com/repos/${DEPOT}/pages/builds/4242`;
    // Un faux GitHub : chaque adresse répond la suite de réponses donnée, la dernière ensuite.
    const fauxGitHub = (reponses) => {
      const appels = [];
      const appeler = async (adresse, options = {}) => {
        appels.push(`${options.method ?? 'GET'} ${adresse}`);
        const liste = reponses[`${options.method ?? 'GET'} ${adresse}`] ?? [];
        const corps = liste.length > 1 ? liste.shift() : liste[0];
        return { ok: Boolean(corps), status: corps ? 200 : 404, json: async () => corps, text: async () => '' };
      };
      return { appels, appeler };
    };
    const commun = { depot: DEPOT, jeton: 'x', attendre: async () => {}, journal: () => {} };
    const demande = { [`POST https://api.github.com/repos/${DEPOT}/pages/builds`]: [{ url: SUIVIE, status: 'queued' }] };

    // Rien d’envoyé, la dernière publication est celle de main : rien à faire.
    let gh = fauxGitHub({ [`GET ${LATEST}`]: [{ status: 'built', commit: 'aaa' }] });
    expect(await publierLesPages({ ...commun, ...gh, commit: 'aaa', envoye: false })).toBe('deja');
    expect(gh.appels).toEqual([`GET ${LATEST}`]);
    // Rien d’envoyé, mais la dernière publication est plus ancienne : redemandée, puis suivie à l’adresse renvoyée.
    gh = fauxGitHub({ [`GET ${LATEST}`]: [{ status: 'errored', commit: 'vieux' }], ...demande, [`GET ${SUIVIE}`]: [{ status: 'building', commit: 'aaa' }, { status: 'built', commit: 'aaa' }] });
    expect(await publierLesPages({ ...commun, ...gh, commit: 'aaa', envoye: false })).toBe('publie');
    expect(gh.appels).toEqual([`GET ${LATEST}`, `POST https://api.github.com/repos/${DEPOT}/pages/builds`, `GET ${SUIVIE}`, `GET ${SUIVIE}`]);
    // Envoyé : demandée tout de suite. Si l’adresse suivie est « latest », l’ancienne publication (déjà finie) ne
    // compte pas : seule celle du dernier commit.
    gh = fauxGitHub({ [`POST https://api.github.com/repos/${DEPOT}/pages/builds`]: [{ url: LATEST, status: 'queued' }], [`GET ${LATEST}`]: [{ status: 'built', commit: 'vieux' }, { status: 'built', commit: 'bbb' }] });
    expect(await publierLesPages({ ...commun, ...gh, commit: 'bbb', envoye: true })).toBe('publie');
    expect(gh.appels.filter((a) => a.startsWith('GET'))).toHaveLength(2);
    // En erreur : une erreur. Jamais finie : « en cours », sans IndexNow.
    gh = fauxGitHub({ ...demande, [`GET ${SUIVIE}`]: [{ status: 'errored', commit: 'ccc', error: { message: 'raté' } }] });
    await expect(publierLesPages({ ...commun, ...gh, commit: 'ccc', envoye: true })).rejects.toThrow(/raté/);
    gh = fauxGitHub({ ...demande, [`GET ${SUIVIE}`]: [{ status: 'building', commit: 'ccc' }] });
    expect(await publierLesPages({ ...commun, ...gh, commit: 'ccc', envoye: true, attenteMax: 60_000 })).toBe('en cours');

    // L’Action : la publication est demandée même sans envoi, avec le dernier commit de main ; IndexNow attend une
    // publication réussie.
    const etape = action.split('- name: Demander la publication à GitHub Pages\n')[1].split('\n\n')[0];
    expect(etape).not.toMatch(/^ {8}if:/m);
    expect(etape).toContain('ENVOYE: ${{ steps.envoi.outputs.envoye }}');
    expect(etape).toContain('export COMMIT="$(git ls-remote origin refs/heads/main | cut -f1)"');
    expect(action).toContain("if: steps.envoi.outputs.envoye == 'oui' && steps.publication.outputs.publie == 'oui'\n        continue-on-error: true\n        run: node generateur/publier.mjs indexnow");
  });

  test('la publication : une publication suivie annulée puis remplacée n’est pas un échec si la dernière du commit est en ligne', async () => {
    const DEPOT = 'proprietaire/site';
    const LATEST = `https://api.github.com/repos/${DEPOT}/pages/builds/latest`;
    const SUIVIE = `https://api.github.com/repos/${DEPOT}/pages/builds/4242`;
    const fauxGitHub = (reponses) => {
      const appels = [];
      const appeler = async (adresse, options = {}) => {
        appels.push(`${options.method ?? 'GET'} ${adresse}`);
        const liste = reponses[`${options.method ?? 'GET'} ${adresse}`] ?? [];
        const corps = liste.length > 1 ? liste.shift() : liste[0];
        return { ok: Boolean(corps), status: corps ? 200 : 404, json: async () => corps, text: async () => '' };
      };
      return { appels, appeler };
    };
    const journal = [];
    const commun = { depot: DEPOT, jeton: 'x', attendre: async () => {}, journal: (ligne) => journal.push(ligne), commit: 'ccc', envoye: true };
    const demande = { [`POST https://api.github.com/repos/${DEPOT}/pages/builds`]: [{ url: SUIVIE, status: 'queued' }] };
    const annulee = { status: 'errored', commit: 'ccc', error: { message: 'Build cancelled' } };

    // Le 15 décembre : la publication suivie est annulée (remplacée par la suivante), la dernière du commit est en ligne.
    let gh = fauxGitHub({ ...demande, [`GET ${SUIVIE}`]: [annulee], [`GET ${LATEST}`]: [{ status: 'built', commit: 'ccc' }] });
    expect(await publierLesPages({ ...commun, ...gh })).toBe('publie');
    expect(journal).toContain('Les pages sont en ligne.');

    // Une vraie panne : la dernière publication du commit est en erreur aussi, le message d’aujourd’hui.
    gh = fauxGitHub({ ...demande, [`GET ${SUIVIE}`]: [annulee], [`GET ${LATEST}`]: [{ status: 'errored', commit: 'ccc', error: { message: 'vraie panne' } }] });
    await expect(publierLesPages({ ...commun, ...gh })).rejects.toThrow('La publication a échoué : vraie panne');
    // La dernière publication n’est pas celle du commit : l’erreur de la publication suivie reste une erreur.
    gh = fauxGitHub({ ...demande, [`GET ${SUIVIE}`]: [annulee], [`GET ${LATEST}`]: [{ status: 'built', commit: 'vieux' }] });
    await expect(publierLesPages({ ...commun, ...gh })).rejects.toThrow('La publication a échoué : Build cancelled');

    // La dernière du commit est encore en cours : le robot attend, puis elle est en ligne.
    gh = fauxGitHub({ ...demande, [`GET ${SUIVIE}`]: [annulee], [`GET ${LATEST}`]: [{ status: 'building', commit: 'ccc' }, { status: 'building', commit: 'ccc' }, { status: 'built', commit: 'ccc' }] });
    expect(await publierLesPages({ ...commun, ...gh })).toBe('publie');
    expect(gh.appels.filter((a) => a === `GET ${LATEST}`)).toHaveLength(3);
    // Jamais finie : « en cours », dans la même limite de temps qu’aujourd’hui (40 pauses de 15 s pour 10 minutes).
    gh = fauxGitHub({ ...demande, [`GET ${SUIVIE}`]: [annulee], [`GET ${LATEST}`]: [{ status: 'building', commit: 'ccc' }] });
    expect(await publierLesPages({ ...commun, ...gh })).toBe('en cours');
    expect(gh.appels.length).toBeLessThanOrEqual(2 + 40);
  });

  test('la publication : GitHub répond « latest » à la demande, une publication annulée du commit ne décide pas seule', async () => {
    const DEPOT = 'proprietaire/site';
    const LATEST = `https://api.github.com/repos/${DEPOT}/pages/builds/latest`;
    const LISTE = `https://api.github.com/repos/${DEPOT}/pages/builds?per_page=10`;
    const fauxGitHub = (reponses) => {
      const appels = [];
      const appeler = async (adresse, options = {}) => {
        appels.push(`${options.method ?? 'GET'} ${adresse}`);
        const liste = reponses[`${options.method ?? 'GET'} ${adresse}`] ?? [];
        const corps = liste.length > 1 ? liste.shift() : liste[0];
        return { ok: Boolean(corps), status: corps ? 200 : 404, json: async () => corps, text: async () => '' };
      };
      return { appels, appeler };
    };
    const journal = [];
    const commun = { depot: DEPOT, jeton: 'x', attendre: async () => {}, journal: (ligne) => journal.push(ligne), commit: 'ccc', envoye: true };
    // La réponse de GitHub à la demande (sa documentation) : l’adresse « latest ».
    const demande = { [`POST https://api.github.com/repos/${DEPOT}/pages/builds`]: [{ url: LATEST, status: 'queued' }] };
    const echec = (message = 'Page build failed.') => ({ status: 'errored', commit: 'ccc', error: { message } });

    // Le 16 décembre : « latest » est la publication annulée du commit, l’autre est en cours puis en ligne.
    let gh = fauxGitHub({
      ...demande,
      [`GET ${LATEST}`]: [echec()],
      [`GET ${LISTE}`]: [[echec(), { status: 'building', commit: 'ccc' }], [{ status: 'built', commit: 'ccc' }, echec()]],
    });
    expect(await publierLesPages({ ...commun, ...gh })).toBe('publie');
    expect(journal).toContain('Les pages sont en ligne.');
    expect(gh.appels.filter((a) => a === `GET ${LISTE}`)).toHaveLength(2);

    // Toutes les publications du commit sont en erreur : l’erreur, avec le message de la plus récente.
    gh = fauxGitHub({ ...demande, [`GET ${LATEST}`]: [echec('la plus récente')], [`GET ${LISTE}`]: [[echec('la plus récente'), echec('la plus ancienne'), { status: 'built', commit: 'vieux' }]] });
    await expect(publierLesPages({ ...commun, ...gh })).rejects.toThrow('La publication a échoué : la plus récente');

    // La liste ne tient que des publications d’un autre commit : elle ne compte pas, on suit jusqu’au bout du temps.
    gh = fauxGitHub({ ...demande, [`GET ${LATEST}`]: [echec()], [`GET ${LISTE}`]: [[{ status: 'built', commit: 'vieux' }, { status: 'errored', commit: 'autre', error: { message: 'ailleurs' } }]] });
    expect(await publierLesPages({ ...commun, ...gh })).toBe('en cours');
    expect(gh.appels.length).toBeLessThanOrEqual(2 + 40);
    expect(gh.appels.some((a) => a === `GET ${LISTE}`)).toBe(true);

    // Une publication « queued » du commit n’est pas finie : on la suit, puis elle est en ligne.
    gh = fauxGitHub({ ...demande, [`GET ${LATEST}`]: [echec()], [`GET ${LISTE}`]: [[{ status: 'queued', commit: 'ccc' }, echec()], [{ status: 'built', commit: 'ccc' }, echec()]] });
    expect(await publierLesPages({ ...commun, ...gh })).toBe('publie');
    // La nouvelle publication du commit pas encore listée (la liste ne tient que l’ancienne d’un autre commit) : on
    // attend ; dès qu’elle est en ligne, « publie ».
    gh = fauxGitHub({ ...demande, [`GET ${LATEST}`]: [echec()], [`GET ${LISTE}`]: [[{ status: 'built', commit: 'vieux' }], [{ status: 'built', commit: 'ccc' }, echec()]] });
    expect(await publierLesPages({ ...commun, ...gh })).toBe('publie');

    // L’adresse suivie est celle d’une publication précise, annulée ; « latest » est du commit et en erreur aussi :
    // la liste décide (une publication du commit en cours, puis en ligne).
    const SUIVIE = `https://api.github.com/repos/${DEPOT}/pages/builds/4242`;
    gh = fauxGitHub({
      [`POST https://api.github.com/repos/${DEPOT}/pages/builds`]: [{ url: SUIVIE, status: 'queued' }],
      [`GET ${SUIVIE}`]: [echec('Build cancelled')],
      [`GET ${LATEST}`]: [echec('Build cancelled')],
      [`GET ${LISTE}`]: [[echec('Build cancelled'), { status: 'building', commit: 'ccc' }], [{ status: 'built', commit: 'ccc' }, echec('Build cancelled')]],
    });
    expect(await publierLesPages({ ...commun, ...gh })).toBe('publie');
    expect(gh.appels.filter((a) => a === `GET ${LISTE}`)).toHaveLength(2);
  });

  test('IndexNow : la clé servie à la racine, seulement les adresses du site, une erreur qui n’arrête rien', async () => {
    const reglages = reglagesIndexNow();
    expect(reglages.cle).toMatch(/^[a-zA-Z0-9-]{8,128}$/);
    expect(readFileSync(path.join(racine, `${reglages.cle}.txt`), 'utf8')).toBe(reglages.cle);
    const corps = requeteIndexNow(['https://baromatch.fr/matchs/', 'https://baromatch.fr/matchs/', 'https://ailleurs.fr/x'], reglages);
    expect(corps).toEqual({ host: 'baromatch.fr', key: reglages.cle, keyLocation: `https://baromatch.fr/${reglages.cle}.txt`, urlList: ['https://baromatch.fr/matchs/'] });

    const journal = [];
    const noter = (ligne) => journal.push(ligne);
    expect(await prevenirIndexNow([], { reglages, journal: noter })).toBe('rien');
    const envoyes = [];
    const recu = async (adresse, options) => { envoyes.push([adresse, JSON.parse(options.body)]); return { ok: true, status: 202 }; };
    expect(await prevenirIndexNow(['https://baromatch.fr/matchs/'], { reglages, envoyer: recu, journal: noter })).toBe('envoye');
    expect(envoyes).toEqual([['https://api.indexnow.org/indexnow', corps]]);
    const panne = async () => { throw new Error('réseau coupé'); };
    expect(await prevenirIndexNow(['https://baromatch.fr/matchs/'], { reglages, envoyer: panne, journal: noter })).toBe('erreur');
    expect(await prevenirIndexNow(['https://baromatch.fr/matchs/'], { reglages, envoyer: async () => ({ ok: false, status: 403 }), journal: noter })).toBe('refuse');
    expect(journal.at(-1)).toBe('IndexNow : 1 adresses envoyées, réponse 403.');
  });
});

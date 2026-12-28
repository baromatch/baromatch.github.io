// Les insignes des clubs : chaque club est dessiné exactement comme dans l’appli Baromatch, avec son générateur, copié
// dans generateur/insignes/ par generateur/outils/insignes/exporter.mjs, et posé dans les pages par
// generateur/insigne.mjs. Ce qu’on vérifie : que la copie dessine comme l’appli (des dessins de son paquet compilé,
// tests/donnees/insignes/references.json) ; que les pages posent ces dessins comme l’appli les pose (la
// paire de sa liste « Les matchs », l’insigne seul, le drapeau d’une sélection, l’insigne neutre d’un club inconnu) ;
// et qu’il ne reste nulle part un ancien disque, ni un écusson.
import { test, expect } from '@playwright/test';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { blocDeLaSemaine, REPERES, TAILLE_DES_INSIGNES } from '../generateur/accueil.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { clubDe, indexerLesClubs } from '../generateur/donnees.mjs';
import { chainesNouvelles, chargerTypescript, declarationsInconnues, ecartsDeLaTable, MODULES_REMPLACES, reduireUneSource, refusDesNouveautes, TETE_DE_LA_TABLE, transpiler, USAGE } from '../generateur/outils/insignes/exporter.mjs';
import { bandesDe, CLUBS_DE_DEMO, deplierLesDessins, identifiantsUniques, insigne, insigneDeFiche, paireDInsignes, partagerLesDessins, TAILLES } from '../generateur/insigne.mjs';
import { disposer } from '../generateur/affiche-partagee.mjs';
import { RESERVE } from '../generateur/deux-encres.mjs';
import { dessinDeLaCarte, lignesDeLaCarte } from '../generateur/partage.mjs';
import * as badge from '../generateur/insignes/badge.mjs';
import * as specs from '../generateur/insignes/specs.mjs';
import { chargerLeQr } from '../generateur/qr.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { racine } from './outils/environnement.mjs';
import { formeDesDessins } from './outils/insignes.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple, contenuDuScenario, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';

const DONNEES = path.join(racine, 'tests', 'donnees', 'insignes');
const lire = (fichier) => JSON.parse(readFileSync(path.join(DONNEES, fichier), 'utf8'));
const REFERENCES = lire('references.json');
// La semaine des planches : de vrais noms de clubs, des matchs inventés ; elle s’ouvre le jeudi 29 octobre 2026.
const SEMAINE = path.join(DONNEES, 'semaine-planche.json');
const JEUDI = Date.parse('2026-10-29T09:00:00Z');

// Un insigne de l’appli sans sa racine : ce que sa paire met dans chacun de ses deux groupes.
const sansRacine = (svg) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const ouverture = (classe, largeur, hauteur, boite) => `<svg class="${classe}" width="${largeur}" height="${hauteur}" viewBox="${boite}" aria-hidden="true" focusable="false">`;
const COPIE = path.join(racine, 'generateur', 'insignes');
// Les modules de la copie que les tests lisent : le dessin d’un insigne et la table des clubs.
const insignes = { ...badge, ...specs };
const PROVENANCE = JSON.parse(readFileSync(path.join(COPIE, 'provenance.json'), 'utf8'));

test.describe('la copie du générateur de l’appli', () => {
  test('elle dessine comme le paquet compilé de l’appli, et personne ne l’a retouchée depuis l’exportation', () => {
    const { _lisezMoi, ...references } = REFERENCES;
    expect(Object.keys(references)).toHaveLength(19);
    for (const [cle, svg] of Object.entries(references)) {
      const [, quoi, taille, fond] = /^(.+)@(\d+)\/(night|light)$/.exec(cle);
      const fiche = quoi.startsWith('neutre:') ? insignes.fallbackBadgeSpec(quoi.slice('neutre:'.length)) : insignes.badgeSpecFor(quoi);
      const idPrefix = `ib-f-${fiche.slug}-${insignes.badgeTier(Number(taille))}-s${fond[0]}0`.replace(/[^a-zA-Z0-9_-]/g, '');
      expect(insignes.badgeSvg(fiche, { size: Number(taille), variant: 'standard', surface: fond, season: '26/27', stamps: 0, idPrefix }), cle).toBe(svg);
    }
    // Chaque fichier de la copie, tel que l’exportation l’a écrit (son empreinte dans provenance.json), et rien d’autre.
    const fichiers = readdirSync(COPIE).filter((f) => f !== 'provenance.json').sort();
    expect(fichiers).toEqual(Object.keys(PROVENANCE.fichiers));
    for (const fichier of fichiers) {
      expect(createHash('sha256').update(readFileSync(path.join(COPIE, fichier))).digest('hex'), fichier).toBe(PROVENANCE.fichiers[fichier]);
    }
    // La version de l’appli d’où vient la copie : un numéro de version.
    expect(PROVENANCE.versionDeLAppli).toMatch(/^\d+\.\d+\.\d+$/);
  });

  test('aucun commentaire copié : seulement l’en-tête de l’exportation ; les contours des lettres, sous la licence de leur police', () => {
    // La ligne de copyright de la police, mot pour mot, telle que fonts/LICENSE-OFL.txt l’écrit.
    const licence = readFileSync(path.join(racine, 'fonts', 'LICENSE-OFL.txt'), 'utf8');
    const copyright = licence.split('\n')[0];
    expect(copyright).toBe('Copyright 2022 The Bricolage Grotesque Project Authors (https://github.com/ateliertriay/bricolage)');
    expect(licence).toContain('SIL OPEN FONT LICENSE Version 1.1');
    // Une partie de Bricolage Grotesque, changée de format (les lettres, et leurs accents) : elle reste sous sa licence, la SIL OFL 1.1.
    const deLaPolice = `/* Contours des lettres de Bricolage Grotesque, ${copyright}, sous licence SIL OFL 1.1 (texte : fonts/LICENSE-OFL.txt). Copie produite par generateur/outils/insignes/exporter.mjs : ne pas modifier à la main. */\n`;
    const ENTETES = {
      'glyphs.generated.mjs': deLaPolice,
      'glyphsKnit.generated.mjs': deLaPolice,
      autres: '/* © Baromatch, tous droits réservés. Copie produite par generateur/outils/insignes/exporter.mjs (voir provenance.json) : ne pas modifier à la main. */\n',
    };
    const modules = readdirSync(COPIE).filter((f) => f.endsWith('.mjs'));
    expect(modules).toEqual(expect.arrayContaining(['glyphs.generated.mjs', 'glyphsKnit.generated.mjs']));
    for (const fichier of modules) {
      const texte = readFileSync(path.join(COPIE, fichier), 'utf8');
      const entete = ENTETES[fichier] ?? ENTETES.autres;
      expect(texte.startsWith(entete), fichier).toBe(true);
      // Ni « // » en début de ligne, ni « /* » après l’en-tête (le code copié n’a ni l’un ni l’autre ailleurs).
      expect(texte.slice(entete.length), fichier).not.toMatch(/^\s*\/\/|\/\*/m);
    }
    for (const fichier of ['glyphs.generated.mjs', 'glyphsKnit.generated.mjs']) expect(readFileSync(path.join(COPIE, fichier), 'utf8'), fichier).not.toContain('©');
  });

  test('la provenance met à part les contours des lettres, sous la licence de leur police', () => {
    expect(PROVENANCE._lisezMoi).toMatch(/© Baromatch, tous droits réservés, sauf glyphs\.generated\.mjs et glyphsKnit\.generated\.mjs : contours des lettres de Bricolage Grotesque, sous licence SIL OFL 1\.1 \(fonts\/LICENSE-OFL\.txt\)\.$/);
  });

  test('le module de la table n’a que ses déclarations connues ; une chaîne de texte nouvelle arrête l’export, jusqu’à ce qu’on l’accepte', () => {
    // La table copiée : ses déclarations de tête (en début de ligne dans le code copié), exactement celles de la liste.
    const table = readFileSync(path.join(COPIE, 'specs.mjs'), 'utf8');
    const tete = [...table.matchAll(/^(?:export )?(?:const|let|var|function|class) ([A-Za-z_$][\w$]*)/gm)].map(([, nom]) => nom);
    expect(tete.sort()).toEqual([...TETE_DE_LA_TABLE].sort());
    expect(table).not.toMatch(/^import\b/m);
    // Une déclaration hors de la liste est refusée.
    expect(declarationsInconnues(TETE_DE_LA_TABLE)).toEqual([]);
    expect(declarationsInconnues([...TETE_DE_LA_TABLE, 'NOTE_DE_RELECTURE', '(ExpressionStatement)'])).toEqual(['NOTE_DE_RELECTURE', '(ExpressionStatement)']);
    // Les chaînes nouvelles par rapport à la copie commitée, chacune une fois, dans l’ordre ; aucune quand rien ne change.
    expect(chainesNouvelles(['night', 'light'], ['light', 'à relire', 'night', 'à relire'])).toEqual(['à relire']);
    expect(chainesNouvelles(['night', 'light'], ['light'])).toEqual([]);
    // Les accepter demande une option explicite.
    expect(USAGE).toMatch(/--accepter-chaines\s+\(facultatif\) accepte les chaînes de texte nouvelles des modules copiés, après les avoir relues/);
  });

  // Le refus montre tout ce qu’il faut relire : chaque chaîne nouvelle, en entier, écrite comme en JSON (ses espaces et
  // ses retours à la ligne se voient), au-delà de 40 chaînes et de 120 signes.
  test('l’export refusé montre toutes les chaînes de texte nouvelles, chacune en entier', () => {
    const chaines = Array.from({ length: 45 }, (_, i) => `chaîne ${String(i + 1).padStart(2, '0')} : ${'a'.repeat(140)}\tfin\n`);
    const refus = refusDesNouveautes({ chaines });
    expect(refus).toMatch(/^45 chaîne\(s\) de texte nouvelle\(s\) dans les modules copiés/);
    expect(refus).toContain('--accepter-chaines');
    const montrees = chaines.filter((chaine) => refus.includes(`\n  ${JSON.stringify(chaine)}`));
    expect(montrees.length, 'chaînes montrées en entier').toBe(45);
    // Acceptées après relecture, ou rien de nouveau : aucun refus.
    expect(refusDesNouveautes({ chaines }, { accepterChaines: true })).toBeNull();
    expect(refusDesNouveautes({ chaines: [] })).toBeNull();
  });

  // Les noms aussi (variables, fonctions, paramètres, clés, propriétés) : un nom que la copie commitée n’a pas arrête
  // l’export comme une chaîne nouvelle ; tous se montrent, jusqu’à ce qu’on les accepte (--accepter-noms), chaque option
  // n’acceptant que ce qu’elle nomme.
  test('un nom nouveau dans les modules copiés arrête l’export, jusqu’à ce qu’on l’accepte', () => {
    expect(chainesNouvelles(['badgeSvg', 'size'], ['size', 'nomInconnu', 'badgeSvg', 'nomInconnu'])).toEqual(['nomInconnu']);
    const noms = Array.from({ length: 45 }, (_, i) => `nomInconnu${i + 1}`);
    const refus = refusDesNouveautes({ noms });
    expect(refus).toMatch(/^45 nom\(s\) nouveau\(x\) dans les modules copiés/);
    expect(refus).toContain('--accepter-noms');
    expect(noms.filter((nom) => refus.split('\n').includes(`  ${nom}`))).toEqual(noms);
    expect(refusDesNouveautes({ noms }, { accepterNoms: true })).toBeNull();
    expect(refusDesNouveautes({ chaines: ['à relire'], noms }, { accepterChaines: true })).toMatch(/^45 nom\(s\)/);
    expect(refusDesNouveautes({ chaines: ['à relire'], noms }, { accepterNoms: true })).toMatch(/^1 chaîne\(s\)/);
    expect(refusDesNouveautes({ chaines: ['à relire'], noms }, { accepterChaines: true, accepterNoms: true })).toBeNull();
    expect(USAGE).toMatch(/--accepter-noms\s+\(facultatif\) accepte les noms nouveaux \(variables, fonctions, clés\) des modules copiés, après les avoir relus/);
  });

  // Ce qui ne se voit pas à l’écran s’écrit en \u{…} dans le refus, dans les chaînes comme dans les noms : une espace
  // sans chasse (U+200B : « nig », elle, « ht » se lirait « night »), une espace insécable, un caractère qui inverse le
  // sens de l’écriture, un séparateur de ligne, un antiliant dans un nom. L’espace simple et les lettres accentuées
  // restent tels quels, les retours à la ligne s’écrivent comme en JSON (\n).
  test('l’export refusé écrit en \\u{…} chaque caractère qui ne se voit pas, dans les chaînes comme dans les noms', () => {
    const refus = refusDesNouveautes({ chaines: ['nig\u200Bht', 'mot\u00A0insécable', 'droite\u202Egauche', 'retour à la ligne\n', 'fin\u2028'], noms: ['si\u200Cze', 'taille'] });
    for (const montre of ['  "nig\\u{200B}ht"', '  "mot\\u{00A0}insécable"', '  "droite\\u{202E}gauche"', '  "retour à la ligne\\n"', '  "fin\\u{2028}"', '  si\\u{200C}ze', '  taille']) {
      expect(refus.split('\n'), montre).toContain(montre);
    }
    expect(refus).not.toMatch(/[\u00A0\u200B\u200C\u202E\u2028]/);
  });

  test('un seul renommage, une règle générale écrite dans la provenance : aucun nom en capitales n’y finit par « _FROM »', () => {
    expect(PROVENANCE.renommage).toBe('Dans la copie, un nom écrit en capitales qui finit par « _FROM » finit par « _AT » ; rien d’autre n’est renommé.');
    for (const fichier of readdirSync(COPIE).filter((f) => f.endsWith('.mjs'))) {
      expect(readFileSync(path.join(COPIE, fichier), 'utf8'), fichier).not.toMatch(/\b[A-Z][A-Z0-9_]*_FROM\b/);
    }
  });

  test('les drapeaux : pour chaque pays, seulement le sens des bandes et leurs couleurs, ni tracé, ni image', () => {
    const drapeaux = JSON.parse(readFileSync(path.join(COPIE, 'drapeaux.json'), 'utf8'));
    expect(Object.keys(drapeaux).length).toBeGreaterThan(50);
    for (const [code, entree] of Object.entries(drapeaux)) {
      expect(code).toMatch(/^[a-z]{2}(?:-[a-z]{3})?$/);
      expect(Object.keys(entree), code).toEqual(['direction', 'bands']);
      expect(['vertical', 'horizontal'], code).toContain(entree.direction);
      expect(entree.bands.length, code).toBeGreaterThanOrEqual(2);
      expect(entree.bands.length, code).toBeLessThanOrEqual(4);
      for (const bande of entree.bands) expect(bande, code).toMatch(/^#[0-9A-F]{6}$/);
    }
    // Leur provenance : la version de l’appli, et l’empreinte de la table d’où elles viennent.
    expect(PROVENANCE.empreinteDesDrapeaux).toMatch(/^[0-9a-f]{64}$/);
  });

  // Les champs de la table, à chaque niveau, avec leur sorte : exactement ceux que lisent les modules copiés (badge.mjs,
  // patterns.mjs, type.mjs). De la géographie, seulement les coordonnées du stade (écrites sur le bord) ; ni le nom du
  // club, ni sa ville, ni son maillot extérieur. « kern.# » : le crénage, lettre par lettre. Du short, seulement sa couleur ; des sources, seulement le site d’une page et les
  // coordonnées du stade qu’elle donne (« sources.# » : une chaîne par page ; le bord de l’insigne n’écrit les coordonnées qu’avec une source).
  const CHAMPS_D_UNE_FICHE = {
    slug: 'string', code: 'string', pattern: 'string', 'colours.primary': 'string', 'colours.secondary': 'string', 'colours.tertiary': 'string',
    founded: 'number', 'geography.lat': 'number', 'geography.lon': 'number', density: 'string', 'kern.#': 'number', 'nudge.x': 'number', 'nudge.y': 'number',
    band: 'string', split: 'boolean', letters: 'string', yearOnFace: 'boolean', noTrim: 'boolean', neutral: 'boolean', 'shorts.colour': 'string', 'sources.#': 'string',
  };
  const CHAMPS_DE_L_INSIGNE_NEUTRE = { slug: 'string', code: 'string', 'colours.primary': 'string', 'colours.secondary': 'string', pattern: 'string', neutral: 'boolean' };
  // Chaque valeur au bout d’un chemin (« geography.lat »), avec sa sorte ; un tableau se lit comme un objet (« x.0 »).
  const feuilles = (valeur, ou = '') => (valeur !== null && typeof valeur === 'object'
    ? Object.keys(valeur).flatMap((cle) => feuilles(valeur[cle], ou ? `${ou}.${cle}` : cle))
    : [[ou, typeof valeur]]);

  test('la table des clubs ne garde que les champs que le dessin lit, à chaque niveau, et aucun autre', () => {
    const texte = readFileSync(path.join(COPIE, 'specs.mjs'), 'utf8');
    // Une adresse n’est que dans une source : le site d’une page (jamais son nom), sans chemin, suivie des coordonnées.
    expect(texte.replace(/"https:\/\/[a-z.]+ \(coordonn\\u00E9es du stade : [^"]*"/g, '')).not.toMatch(/https?:/);
    expect(texte).not.toMatch(/https:\/\/[a-z.]+\//);
    expect(texte).not.toMatch(/\b(?:name|city|away|feature|angle|place|reason|season|source)\s*:/);
    expect(insignes.CLUB_BADGE_SLUGS.length).toBeGreaterThan(50);
    for (const slug of insignes.CLUB_BADGE_SLUGS) {
      const fiche = insignes.badgeSpecFor(slug);
      for (const [chemin, sorte] of feuilles(fiche)) expect(CHAMPS_D_UNE_FICHE[chemin.replace(/^kern\.\d+$/, 'kern.#').replace(/^sources\.\d+$/, 'sources.#')], `${slug} : ${chemin}`).toBe(sorte);
      for (const champ of ['slug', 'code', 'pattern', 'colours']) expect(fiche[champ], `${slug} : ${champ}`).toBeTruthy();
    }
    for (const [chemin, sorte] of feuilles(insignes.NEUTRAL_BADGE)) expect(CHAMPS_DE_L_INSIGNE_NEUTRE[chemin], `l’insigne neutre : ${chemin}`).toBe(sorte);
  });

  test('une copie dont la table aurait un autre champ, à n’importe quel niveau, ou une autre sorte, est refusée par l’exportation', async () => {
    // La copie telle qu’elle est : rien à refuser.
    expect(ecartsDeLaTable(insignes)).toEqual([]);
    // Des copies modifiées, dans un dossier temporaire : une note glissée dans un champ imbriqué, ou une chaîne là où un
    // nombre est attendu.
    const MODIFICATIONS = [
      ['geography.note', "geography: { lat: 45.478, lon: 9.124 }", "geography: { lat: 45.478, lon: 9.124, note: 'à relire' }"],
      ['colours.note', "colours: { primary: '#FB090B', secondary: '#111111' }", "colours: { primary: '#FB090B', secondary: '#111111', note: 'à relire' }"],
      ['kern.note', "geography: { lat: 45.478, lon: 9.124 }", "geography: { lat: 45.478, lon: 9.124 }, kern: { 0: 1, note: 'à relire' }"],
      ['kern.0', "geography: { lat: 45.478, lon: 9.124 }", "geography: { lat: 45.478, lon: 9.124 }, kern: { 0: 'à relire' }"],
      ['nudge.note', "geography: { lat: 45.478, lon: 9.124 }", "geography: { lat: 45.478, lon: 9.124 }, nudge: { x: 1, note: 'à relire' }"],
      ['founded', 'founded: 1899', "founded: '1899'"],
      ['geography.lat', 'lat: 45.478', "lat: '45.478'"],
      ['name', "{ slug: 'ac-milan',", "{ slug: 'ac-milan', name: 'AC Milan',"],
      ['away', "geography: { lat: 45.478, lon: 9.124 }", "geography: { lat: 45.478, lon: 9.124 }, away: { pattern: 'solid' }"],
    ];
    const dossier = mkdtempSync(path.join(tmpdir(), 'insignes-copie-'));
    try {
      for (const fichier of readdirSync(COPIE)) copyFileSync(path.join(COPIE, fichier), path.join(dossier, fichier));
      const table = readFileSync(path.join(COPIE, 'specs.mjs'), 'utf8');
      const essayer = async (nom, texte) => {
        writeFileSync(path.join(dossier, `specs-${nom}.mjs`), texte);
        return ecartsDeLaTable(await import(pathToFileURL(path.join(dossier, `specs-${nom}.mjs`)).href));
      };
      for (const [champ, avant, apres] of MODIFICATIONS) {
        expect(table.split(avant).length, champ).toBeGreaterThan(1);
        expect(await essayer(champ.replace('.', '-'), table.replace(avant, apres)), champ).toEqual([`ac-milan.${champ}`]);
      }
      // L’insigne neutre, de même.
      expect(await essayer('neutre', table.replace('neutral: true }', "neutral: true, note: 'à relire' }"))).toEqual(['NEUTRAL_BADGE.note']);
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  // L’export du 17 décembre : les 41 clubs que l’appli connaît et que la copie n’avait pas ont leur disque, et les codes
  // périmés suivent l’appli (le Paris FC « BOU », la Juventus « JUV »). Un short ou un anneau de l’appli se lit dans la fiche.
  test('chaque club de l’appli a sa fiche dans la copie : les 41 qui manquaient, les codes de l’appli, noTrim et le short de Nottingham Forest', () => {
    const MANQUAIENT = ['1-fc-koln', '1-fc-union-berlin', '1-fsv-mainz-05', 'ac-monza', 'ac-omonia-nicosia', 'ac-sparta-praha', 'afc-bournemouth', 'bk-hacken', 'bologna-fc-1909',
      'borussia-monchengladbach', 'brentford-fc', 'cagliari-calcio', 'coventry-city-fc', 'crystal-palace-fc', 'fc-augsburg', 'fc-schalke-04', 'frosinone-calcio', 'fulham-fc', 'genoa-cfc',
      'hamburger-sv', 'hb-koge', 'hull-city-afc', 'ipswich-town-fc', 'jagiellonia-bia-ystok', 'leeds-united-fc', 'malaga-cf', 'nottingham-forest-fc', 'parma-calcio-1913', 'rayo-vallecano',
      'rc-deportivo-de-a-coruna', 'real-racing-club-de-santander', 'sc-paderborn-07', 'servette-fc', 'sunderland-afc', 'sv-07-elversberg', 'sv-werder-bremen', 'torino-fc', 'udinese-calcio',
      'us-lecce', 'us-sassuolo-calcio', 'venezia-fc'];
    expect(MANQUAIENT).toHaveLength(41);
    for (const slug of MANQUAIENT) {
      expect(insignes.CLUB_BADGE_SLUGS, slug).toContain(slug);
      expect(insigne({ slug, nom: slug }, { taille: 30, fond: 'light', maintenant: JEUDI }), slug).toMatch(/^<svg class="insigne"/);
    }
    expect(insignes.badgeSpecFor('paris-fc').code).toBe('BOU');
    expect(insignes.badgeSpecFor('paris-fc-feminines').code).toBe('BOU');
    expect(insignes.badgeSpecFor('juventus-fc').code).toBe('JUV');
    expect(insignes.badgeSpecFor('borussia-dortmund').noTrim).toBe(true);
    expect(insignes.badgeSpecFor('nottingham-forest-fc').shorts).toEqual({ colour: '#FFFFFF' });
    // Jamais deux clubs sur le même code dans la table ; les sigles déposés ne sont jamais le code d’un club : sa ville (PSG→PAR, OM→MAR, OL→LYO).
    const codes = insignes.CLUB_BADGE_SLUGS.map((slug) => insignes.badgeSpecFor(slug).code);
    expect(codes.every((code) => /^[A-Z]{3}$/.test(code))).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
    expect(insignes.badgeSpecFor('paris-saint-germain').code).toBe('PAR');
    expect(insignes.badgeSpecFor('olympique-de-marseille').code).toBe('MAR');
    expect(insignes.badgeSpecFor('olympique-lyonnais').code).toBe('LYO');
    expect(codes).not.toContain('PSG');
  });

  test('la provenance dit quels modules l’exporteur a écrits lui-même : les détails de l’appli ne sont pas copiés', () => {
    expect(PROVENANCE.modulesRemplaces).toEqual(['details.mjs : un module écrit par l’exporteur, qui ne dessine rien (les détails de l’appli ne sont pas copiés)']);
    expect(readFileSync(path.join(COPIE, 'details.mjs'), 'utf8')).toBe(`${'/* © Baromatch, tous droits réservés. Copie produite par generateur/outils/insignes/exporter.mjs (voir provenance.json) : ne pas modifier à la main. */'}\n${MODULES_REMPLACES.details}`);
    expect(readdirSync(COPIE)).not.toContain('detailsLigue1.mjs');
  });

  // Les deux réglages que la table de l’appli ajoute à une fiche : « noTrim » (un maillot uni sans son anneau : le dessin
  // le lit) et « shorts » (le short habituel : seule sa couleur est gardée, la raison et la source restent dans l’appli).
  // Mêmes champs pour « neutral » (un club sans couleur confirmée : le sous-bock d’encre à ses lettres).
  test('l’exportation accepte noTrim, shorts et neutral dans une fiche, et refuse ce qui s’y ajouterait', () => {
    const fiche = { slug: 'ssc-napoli', code: 'NAP', pattern: 'solid', colours: { primary: '#12A0D7', secondary: '#FFFFFF' }, noTrim: true, shorts: { colour: '#FFFFFF' } };
    expect(ecartsDeLaTable({ NEUTRAL_BADGE: insignes.NEUTRAL_BADGE, CLUB_BADGE_SPECS: { 'ssc-napoli': fiche } })).toEqual([]);
    const ecarts = (changement) => ecartsDeLaTable({ NEUTRAL_BADGE: insignes.NEUTRAL_BADGE, CLUB_BADGE_SPECS: { 'ssc-napoli': { ...fiche, ...changement } } });
    expect(ecarts({ neutral: true })).toEqual([]);
    expect(ecarts({ noTrim: 'oui' })).toEqual(['ssc-napoli.noTrim']);
    expect(ecarts({ neutral: 1 })).toEqual(['ssc-napoli.neutral']);
    expect(ecarts({ shorts: { colour: 'blanc' } })).toEqual(['ssc-napoli.shorts.colour']);
    expect(ecarts({ shorts: { colour: '#FFFFFF', reason: 'à relire' } })).toEqual(['ssc-napoli.shorts.reason']);
    expect(ecarts({ shorts: { colour: '#FFFFFF', source: 'https://example.org' } })).toEqual(['ssc-napoli.shorts.source']);
    expect(ecarts({ sources: ['https://fr.wikipedia.org (coordonnées du stade : « 40° 49′ 41″ N, 14° 11′ 35″ E »)'] })).toEqual([]);
    expect(ecarts({ sources: ['https://fr.wikipedia.org/wiki/Stade_Exemple (ville : « Naples »)'] })).toEqual(['ssc-napoli.sources']);
    expect(ecarts({ sources: [] })).toEqual(['ssc-napoli.sources']);
    expect(ecarts({ sources: ['https://fr.wikipedia.org (coordonnées du stade : « Stade Exemple »)'] })).toEqual(['ssc-napoli.sources']);
  });

  // La table des sources de l’appli, lue comme l’exportation la lit : une copie de ses sources écrites comme dans
  // l’appli (la fonction « spec », ses paramètres, des « undefined » là où aucune source ne donne l’année ou le stade, les
  // couleurs de l’insigne neutre reprises par leur nom) passe, et la fiche copiée a ces champs, et seulement eux.
  // Le nom du fichier des sources de la table, tel que TypeScript le lit (écrit en deux morceaux : le contrôle des documents publics refuse une extension de code).
  const FICHIER_DES_SOURCES = ['specs', 'ts'].join('.');
  const TABLE_DES_SOURCES = (fiches) => `import type { BadgeSpec } from './badge';
export const NEUTRAL_BADGE: BadgeSpec = { slug: 'neutral', code: '', colours: { primary: '#1B1D27', secondary: '#E9DFC8' }, pattern: 'solid', neutral: true };
const spec = (slug: string, name: string, city: string, code: string, codeFrom: string, pattern: string, colours: BadgeSpec['colours'], patternReason: string, founded: number | undefined, geography: object | undefined, sources: readonly string[], extras: object = {}) => ({ slug, name, city, code, codeFrom, pattern, colours, patternReason, ...(founded === undefined ? {} : { founded }), ...(geography === undefined ? {} : { geography }), sources, ...extras });
export const CLUB_BADGE_SPECS = Object.fromEntries([${fiches}].map((entry) => [entry.slug, entry]));
`;
  const NAPOLI = `spec('ssc-napoli', 'SSC Napoli', 'Naples', 'NAP', 'Naples', 'solid', { primary: '#12A0D7', secondary: '#FFFFFF' }, 'maillot azur', 1926, { lat: 40.828, lon: 14.193, feature: 'coast' }, ['https://fr.wikipedia.org/wiki/SSC_Naples (ville : « Naples » ; lu le 8 décembre 2026)', 'https://fr.wikipedia.org/wiki/Stade_Exemple (coordonnées du stade : « 40° 49′ 41″ N, 14° 11′ 35″ E » ; lu le 8 décembre 2026)', 'https://www.sscnapoli.it'], { noTrim: true, shorts: { colour: '#FFFFFF', reason: 'maillot azur, short blanc', source: 'https://en.wikipedia.org/wiki/SSC_Napoli' } })`;
  const PONTARLIER = `spec('ca-pontarlier', 'CA Pontarlier', 'Pontarlier', 'PON', 'Pontarlier', 'solid', NEUTRAL_BADGE.colours, 'couleurs pas confirmées', undefined, undefined, ['https://fr.wikipedia.org/wiki/Club_athl%C3%A9tique_de_Pontarlier'], { neutral: true })`;
  const copier = async (fiches) => {
    const ts = chargerTypescript();
    const code = transpiler(ts, FICHIER_DES_SOURCES, TABLE_DES_SOURCES(fiches));
    return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  };

  test('la table des sources de l’appli est copiée avec noTrim, shorts (sa couleur seule), neutral, les sources réduites aux coordonnées du stade, et sans champ « undefined »', async () => {
    const copie = await copier(`${NAPOLI}, ${PONTARLIER}`);
    expect(copie.CLUB_BADGE_SPECS['ssc-napoli']).toEqual({
      slug: 'ssc-napoli', code: 'NAP', pattern: 'solid', colours: { primary: '#12A0D7', secondary: '#FFFFFF' }, founded: 1926, geography: { lat: 40.828, lon: 14.193 },
      sources: ['https://fr.wikipedia.org (coordonnées du stade : « 40° 49′ 41″ N, 14° 11′ 35″ E »)'], noTrim: true, shorts: { colour: '#FFFFFF' },
    });
    // Un club dont l’année et le stade ne sont donnés par aucune source : ni année, ni géographie, ni source ; ses couleurs sont celles de l’insigne neutre.
    expect(copie.CLUB_BADGE_SPECS['ca-pontarlier']).toEqual({ slug: 'ca-pontarlier', code: 'PON', pattern: 'solid', colours: { primary: '#1B1D27', secondary: '#E9DFC8' }, neutral: true });
    expect(ecartsDeLaTable(copie)).toEqual([]);
  });

  test('l’exportation refuse une fiche des sources qui a un autre champ de short ou de réglage, ou une autre forme', async () => {
    const ts = chargerTypescript();
    const refuse = (fiche, message) => expect(() => transpiler(ts, FICHIER_DES_SOURCES, TABLE_DES_SOURCES(fiche))).toThrow(message);
    refuse(NAPOLI.replace("reason: 'maillot azur, short blanc'", "reason: 'maillot azur', note: 'à relire'"), /shorts : le champ « note » n’est pas permis/);
    refuse(NAPOLI.replace("colour: '#FFFFFF', reason", "colour: 'blanc', reason"), /shorts\.colour : une chaîne de la forme/);
    refuse(NAPOLI.replace('noTrim: true', "noTrim: 'oui'"), /noTrim : true ou false est attendu/);
    refuse(PONTARLIER.replace('NEUTRAL_BADGE.colours', 'AUTRES_COULEURS.colours'), /colours : un objet écrit tel quel est attendu/);
    refuse(PONTARLIER.replace('{ neutral: true }', '{ neutral: true, secret: 1 }'), /le champ « secret » n’est pas permis/);
  });

  // Le 28 décembre 2026 : les deux tests ci-dessus, lancés ensemble, installaient TypeScript dans le même dossier ; l’un lisait des fichiers à
  // moitié écrits par l’autre, et la suite échouait une fois sur quelques-unes.
  test('quatre installations de TypeScript en même temps, dans un dossier vide : chacune trouve la bonne version', async () => {
    const dossier = mkdtempSync(path.join(tmpdir(), 'insignes-typescript-'));
    const exportateur = pathToFileURL(path.join(racine, 'generateur', 'outils', 'insignes', 'exporter.mjs')).href;
    const installer = () => new Promise((fini) => {
      execFile(process.execPath, ['--input-type=module', '-e', `import { chargerTypescript } from '${exportateur}'; console.log(\`version \${chargerTypescript().version}\`);`],
        { env: { ...process.env, TMPDIR: dossier, TEMP: dossier, TMP: dossier } }, (erreur, sortie, erreurs) => fini(erreur ? `${erreur.message}\n${erreurs}` : sortie.match(/^version .*$/m)[0]));
    });
    try {
      expect(await Promise.all([installer(), installer(), installer(), installer()])).toEqual(Array(4).fill(`version ${chargerTypescript().version}`));
      expect(readdirSync(dossier).filter((nom) => nom.startsWith('baromatch-')), 'un seul dossier reste').toEqual([`baromatch-typescript-${chargerTypescript().version}`]);
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  // Ce que le dessin lit des sources : s’il en existe une qui donne les coordonnées du stade. L’adresse d’une page (son
  // nom : un stade, parfois une personne) et ce que le lecteur en a noté en plus ne vont pas dans la copie.
  test('une source est réduite à son site et aux coordonnées du stade qu’elle donne ; sans coordonnées, elle n’est pas copiée', () => {
    expect(reduireUneSource('https://fr.wikipedia.org/wiki/Stade_San_Siro (coordonnées du stade : « 45° 28′ 41″ N, 9° 07′ 26″ E » ; lu le 27 novembre 2026)'))
      .toBe('https://fr.wikipedia.org (coordonnées du stade : « 45° 28′ 41″ N, 9° 07′ 26″ E »)');
    expect(reduireUneSource('https://en.wikipedia.org/w/index.php?title=GSP_Stadium&oldid=1381744873 (ville : « Nicosia » ; coordonnées du stade : « 35°6′52″N 33°21′46″E »)'))
      .toBe('https://en.wikipedia.org (coordonnées du stade : « 35°6′52″N 33°21′46″E »)');
    expect(reduireUneSource('https://fr.wikipedia.org/wiki/AC_Milan (ville : « Siège : Via Aldo Rossi, 8 20149 Milan » ; fondation : « Fondation : 16 décembre 1899 »)')).toBeNull();
    expect(reduireUneSource('https://www.acmilan.com/en')).toBeNull();
    // Une citation qui n’est pas des coordonnées écrites comme une page les écrit n’est pas copiée (un nom, une note, une adresse), même dans la forme d’une source.
    expect(reduireUneSource('https://fr.wikipedia.org/wiki/Page (coordonnées du stade : « Stade Exemple, rue de la Gare » ; lu le 8 décembre 2026)')).toBeNull();
    expect(reduireUneSource('https://fr.wikipedia.org/wiki/Page (ville : « x ; coordonnées du stade : « 45° 28′ 41″ N, 9° 07′ 26″ E » » ; coordonnées du stade : « note à relire »)')).toBe('https://fr.wikipedia.org (coordonnées du stade : « 45° 28′ 41″ N, 9° 07′ 26″ E »)');
    expect(reduireUneSource('une note sans adresse (coordonnées du stade : « 45° 28′ 41″ N, 9° 07′ 26″ E »)')).toBeNull();
  });

  test('les modules que la copie ne reprend pas sont remplacés par un module qui ne dessine rien : les détails de l’appli (noms de stades, de tribunes, de personnes) ne sont pas copiés', () => {
    expect(Object.keys(MODULES_REMPLACES)).toEqual(['details']);
    expect(MODULES_REMPLACES.details).toBe('export function detailLine() {\n  return null;\n}\n');
  });
});

test.describe('l’accueil', () => {
  test('les matchs du jour et la semaine : chaque club est dessiné une fois, comme l’appli le dessine (generateur/insigne.mjs), sur fond clair', async () => {
    const site = await construireEnMemoire({ source: `scenario:${SEMAINE}`, maintenant: JEUDI, racine });
    const bloc = blocDeLaSemaine({ donnees: site.donnees, textes: site.contenu.textes, maintenant: JEUDI });
    const clubs = new Map(site.donnees.matchs.flatMap((m) => [m.domicile, m.exterieur]).map((c) => [c.cle, c]));
    const symboles = [...bloc.matchAll(/<symbol id="p-([^"]+)" viewBox="([^"]+)">([\s\S]*?)<\/symbol>/g)];
    // Au moins les deux clubs du prochain coup d’envoi, que le sous-bock du premier écran imprime.
    expect(symboles.length).toBeGreaterThanOrEqual(2);
    expect(new Set(symboles.map(([, cle]) => cle)).size, 'un club n’est dessiné qu’une fois').toBe(symboles.length);
    for (const [, cle, boite, contenu] of symboles) {
      const dessin = insigne(clubs.get(cle), { taille: TAILLE_DES_INSIGNES, fond: 'light', maintenant: JEUDI });
      expect(`<symbol viewBox="${boite}">${contenu}</symbol>`, cle).toBe(`<symbol viewBox="${/viewBox="([^"]+)"/.exec(dessin)[1]}">${sansRacine(dessin)}</symbol>`);
    }
    // La ligne du soir (et des piles, s’il y en a) reprend ces dessins (<use>, ou le sous-bock du premier écran que accueil-nuit.js
    // imprime : data-disques), et rien d’autre ; aucun dessin n’est là pour rien. La ligne nomme les clubs en toutes lettres.
    const renvois = [...[...bloc.matchAll(/<use href="#p-([^"]+)"/g)].map(([, cle]) => cle), ...[...bloc.matchAll(/data-disques="([^"]*)"/g)].flatMap(([, l]) => l.split(' ').filter(Boolean).map((id) => id.replace(/^p-/, '')))];
    expect(new Set(renvois)).toEqual(new Set(symboles.map(([, cle]) => cle)));
    expect(bloc).toMatch(/<span class="match__nom">[^<]+ – [^<]+<\/span>/);
  });

  test('le téléphone de démo a disparu : l’accueil n’a plus d’insigne écrit à la main, et jamais un écusson', () => {
    const accueil = readFileSync(path.join(racine, 'index.html'), 'utf8');
    expect(accueil).not.toContain('id="d-alvene"');
    expect(accueil).not.toMatch(/<img[^>]*(ecusson|blason|logo-club)/i);
    // L’accueil (21 décembre 2026) n’a ni écusson ni insigne en image : les écrans de démonstration de l’appli (img/appli/,
    // chacun avec sa copie sans script), l’image fixe du film de l’album (img/film-3d/), la porte du Mode bar (img/bars/), et deux photos de
    // carton (img/carton/ : le bar à 21:00, le sous-bock du pied) ; les disques des clubs y sont dessinés par le générateur, jamais des fichiers.
    const images = accueil.match(/<img\b[^>]*>/g);
    expect(images.length).toBeGreaterThan(5);
    for (const img of images) expect(img).toMatch(/ (?:data-)?src="\/img\/(?:appli\/(?:ce-soir|ta-soiree|tu-y-es)-300|film-3d\/album-1x1-affiche|bars\/porte-c-est-bon-300|carton\/(?:supporters-tel|carton))\.webp"/);
  });
});

test.describe('le bloc de la semaine de l’accueil', () => {
  test('un club et une sélection qui jouent deux fois (Monaco, la France) : chacun n’est dessiné qu’une fois dans la planche, chaque identifiant n’y sert qu’une fois, chaque renvoi vise le sien', () => {
    const club = (cle, court, slug) => ({ cle, court, nom: court, slug });
    const match = (slug, debut, domicile, exterieur) => ({ slug, ids: [slug], debut: Date.parse(debut), heureConfirmee: true, statut: null, competition: 'Ligue 1', domicile, exterieur, soirees: [] });
    const monaco = club('monaco', 'Monaco', 'as-monaco');
    const france = club('france', 'France', 'nt-fr');
    const matchs = [
      match('monaco-lens-2026-10-29', '2026-10-29T19:00:00Z', monaco, club('lens', 'Lens', 'rc-lens')),
      match('nice-monaco-2026-10-30', '2026-10-30T19:00:00Z', club('nice', 'Nice', 'ogc-nice'), monaco),
      match('france-italie-2026-10-31', '2026-10-31T19:45:00Z', france, club('italie', 'Italie', 'nt-it')),
      match('espagne-france-2026-11-01', '2026-11-01T19:45:00Z', club('espagne', 'Espagne', 'nt-es'), france),
    ];
    // Le prochain coup d’envoi est celui d’un club, puis celui d’une sélection : chacun joue deux fois, et n’est dessiné qu’une.
    for (const [suite, cle, dessin] of [[matchs, 'monaco', 'ib-f-as-monaco-'], [matchs.slice(2), 'france', 'drapeau-fr-']]) {
      const bloc = blocDeLaSemaine({ donnees: { matchs: suite, bars: [] }, textes: chargerLeContenu(racine).textes, maintenant: JEUDI });
      const ids = [...bloc.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
      expect(bloc.match(new RegExp(`<symbol id="p-${cle}"`, 'g')), cle).toHaveLength(1);
      expect(ids.filter((id) => id.startsWith(dessin)), `${cle} est dessiné une seule fois, malgré ses deux matchs`).toHaveLength(1);
      expect(ids.length - new Set(ids).size, cle).toBe(0);
      for (const [, cible] of bloc.matchAll(/url\(#([^)]+)\)/g)) expect(ids, cle).toContain(cible);
    }
  });
});

test.describe('les insignes, posés comme l’appli les pose', () => {
  test('un insigne seul : le dessin de l’appli à sa taille, dans un carré de 200 unités, décoratif', () => {
    for (const [slug, fond] of [['paris-saint-germain', 'night'], ['rc-lens', 'night'], ['paris-saint-germain', 'light']]) {
      expect(insigne({ slug, nom: 'peu importe' }, { taille: TAILLES.entete, fond, maintenant: JEUDI }))
        .toBe(`${ouverture('insigne', 58, 58, '0 0 200 200')}${sansRacine(REFERENCES[`${slug}@58/${fond}`])}</svg>`);
    }
    // À 160 px, la saison de l’instant du passage s’écrit sur le bord (« 26/27 » de juillet 2026 à juin 2027).
    expect(insigne({ slug: 'paris-saint-germain' }, { taille: TAILLES.partage, fond: 'night', maintenant: JEUDI }))
      .toBe(`${ouverture('insigne', 160, 160, '0 0 200 200')}${sansRacine(REFERENCES['paris-saint-germain@160/night'])}</svg>`);
  });

  test('un club que l’appli ne connaît pas : aucun disque, son nom seul (jamais le carton d’encre ni ses initiales)', () => {
    const pafos = { slug: 'pafos-fc', nom: 'Pafos FC' };
    expect(insignes.badgeSpecFor(pafos.slug)).toBeUndefined();
    expect(insigne(pafos, { taille: 30, fond: 'light', maintenant: JEUDI })).toBe('');
    expect(insigne(pafos, { taille: 30, fond: 'night', maintenant: JEUDI })).toBe('');
    expect(paireDInsignes(pafos, { slug: 'paris-saint-germain', nom: 'PSG' }, { fond: 'light', maintenant: JEUDI })).toBe('');
  });

  test('une sélection garde son drapeau : des bandes égales dans un disque, l’anneau blanc à 18 %, aucune lettre ; à côté d’un club, deux dessins à 4 px', () => {
    expect(bandesDe('nt-fr')).toEqual({ direction: 'vertical', bands: ['#0055A4', '#FFFFFF', '#EF4135'] });
    expect(bandesDe('nt-zz')).toBeUndefined();
    expect(bandesDe('paris-saint-germain')).toBeUndefined();
    const france = `${ouverture('insigne', 30, 30, '0 0 30 30')}`
      + '<defs><clipPath id="drapeau-fr-30"><circle cx="15" cy="15" r="15"/></clipPath></defs><g clip-path="url(#drapeau-fr-30)">'
      + '<rect x="0" y="0" width="10.5" height="30" fill="#0055A4"/><rect x="10" y="0" width="10.5" height="30" fill="#FFFFFF"/><rect x="20" y="0" width="10" height="30" fill="#EF4135"/>'
      + '</g><circle cx="15" cy="15" r="14.5" stroke="rgba(255,255,255,0.18)" stroke-width="1" fill="none"/></svg>';
    expect(insigne({ slug: 'nt-fr', nom: 'France' }, { taille: 30, fond: 'night', maintenant: JEUDI })).toBe(france);
    // Sur un fond clair (que l’appli ne connaît pas pour un drapeau), l’anneau est le filet d’encre des insignes clairs :
    // la bande blanche ne se perd pas dans le papier.
    expect(insigne({ slug: 'nt-fr', nom: 'France' }, { taille: 30, fond: 'light', maintenant: JEUDI })).toBe(france.replace('rgba(255,255,255,0.18)', 'rgba(20,21,31,0.6)'));
    // Une sélection que la table ne connaît pas : aucun disque, son nom seul.
    expect(insigne({ slug: 'nt-zz', nom: 'Zedland' }, { taille: 30, fond: 'light', maintenant: JEUDI })).toBe('');
    const paire = paireDInsignes({ slug: 'nt-fr', nom: 'France' }, { slug: 'paris-saint-germain', nom: 'PSG' }, { fond: 'light', maintenant: JEUDI });
    expect(paire).toMatch(/^<span class="insignes insignes--drapeau" aria-hidden="true"><svg class="insigne" width="30" height="30" viewBox="0 0 30 30"[^>]*>.*<\/svg><svg class="insigne" width="30" height="30" viewBox="0 0 200 200"[^>]*>.*<\/svg><\/span>$/);
    expect(paire).toContain(sansRacine(REFERENCES['paris-saint-germain@30/light']));
  });

  test('sur une page, un identifiant ne sert qu’une fois : le même insigne dessiné deux fois prend « -2 », avec ses renvois', () => {
    const lens = insigne({ slug: 'rc-lens' }, { taille: 58, fond: 'night', maintenant: JEUDI });
    const nice = insigne({ slug: 'ogc-nice' }, { taille: 30, fond: 'night', maintenant: JEUDI });
    const page = identifiantsUniques(`<p>Avant</p>${lens}<p id="ib-garde">Entre</p>${nice}${lens}${nice}${lens}`);
    const [premier, deuxieme, troisieme] = page.match(/<svg class="insigne"[\s\S]*?<\/svg>/g).filter((d) => d.includes('rc-lens'));
    expect(premier).toBe(lens);
    const fois = (dessin, n) => dessin.replace(/ id="([^"]+)"/g, ` id="$1-${n}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-${n})`);
    expect(deuxieme).toBe(fois(lens, 2));
    expect(deuxieme).toContain('id="ib-f-rc-lens-large-sn0-field-2"');
    expect(troisieme).toBe(fois(lens, 3));
    const ids = [...page.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
    expect(ids.length).toBeGreaterThan(6);
    expect(new Set(ids).size).toBe(ids.length);
    // Chaque renvoi vise un identifiant de la page ; rien hors des dessins ne change.
    for (const [, cible] of page.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(cible);
    expect(page.startsWith('<p>Avant</p>')).toBe(true);
    expect(page).toContain('<p id="ib-garde">Entre</p>');
  });

  test('chaque club que le site connaît, et chaque club des matchs enregistrés, a son insigne dans l’appli', () => {
    const contenu = chargerLeContenu(racine);
    const index = indexerLesClubs(contenu.clubs);
    // clubs.json : le premier nom de chaque club est celui de son insigne (insigne.mjs le prend).
    const sansFiche = Object.entries(contenu.clubs).filter(([cle]) => !cle.startsWith('_'))
      .filter(([, club]) => !insignes.badgeSpecFor(club.slugs[0]) && !bandesDe(club.slugs[0])).map(([cle]) => cle);
    expect(sansFiche).toEqual([]);
    // Les matchs enregistrés (tests/donnees/capture) : aucun insigne neutre ; un club ajouté à l’appli plus tard, mais pas
    // encore à sa table, en aurait un, et ce test le dirait.
    const matchs = JSON.parse(readFileSync(path.join(racine, 'tests', 'donnees', 'capture', 'matches.json'), 'utf8'));
    const neutres = matchs.flatMap((m) => [clubDe(index, m.homeClub, m.homeTeam), clubDe(index, m.awayClub, m.awayTeam)])
      .filter((club) => !insignes.badgeSpecFor(club.slug) && !bandesDe(club.slug)).map((club) => club.nom);
    expect([...new Set(neutres)]).toEqual([]);
  });
});

test.describe('les pages générées : les insignes là où l’appli les montre', () => {
  // La semaine des planches, construite en mémoire : ses pages (matchs, clubs, compétitions, villes, « Ce soir », la
  // semaine, l’agenda, les pages en anglais).
  let site;
  test.beforeAll(async () => {
    site = await construireEnMemoire({ source: `scenario:${SEMAINE}`, maintenant: JEUDI, racine });
  });
  // Une page telle qu’elle est dessinée : chaque dessin repris de sa planche (<use>) remis à sa place.
  const pageDe = (chemin) => deplierLesDessins(site.pages.find((p) => p.chemin === chemin)?.contenu);

  // 22 décembre 2026 : la page d’un match s’ouvre sur son affiche à deux encres, sans insigne ; ses deux insignes sont imprimés sur
  // son sous-bock : au bout de « Ta soirée, heure par heure » quand il est à venir, sur la scène une fois joué.
  test('la page d’un match : l’affiche sans insigne ; sur son sous-bock, ses deux insignes de l’appli, sur le clair, domicile puis extérieur, ou aucun si l’un est inconnu', () => {
    const matchs = site.pages.filter((p) => p.type === 'match' && p.partage);
    let avecDisques = 0;
    for (const p of matchs) {
      const { match } = p.partage;
      const contenu = deplierLesDessins(p.contenu);
      const scene = contenu.match(/<section class="scene scene--match[\s\S]*?<\/section>/)[0];
      expect(scene, p.chemin).toContain('class="plaque plaque--a"');
      expect(scene, p.chemin).not.toContain('class="insigne');
      if (match.statut) continue;
      const carton = contenu.match(/<span class="galet phase phase--carton">([\s\S]*?)<\/p><\/li>/)[1];
      const dessins = [...carton.matchAll(/<svg class="insigne" width="74" height="74" viewBox="[^"]+" aria-hidden="true" focusable="false">([\s\S]*?)<\/svg>/g)].map((m) => m[1]);
      const attendus = [match.domicile, match.exterieur].map((c) => insigne(c, { taille: 30, fond: 'light' }).replace(/^<svg[^>]*>|<\/svg>$/g, ''));
      const sansNumero = (d) => formeDesDessins(d).replace(/(id="|url\(#)([^")]*?)-\d+(?=["\)])/g, '$1$2');
      if (attendus.some((d) => !d)) { expect(dessins, p.chemin).toEqual([]); continue; }
      avecDisques += 1;
      expect(dessins.map(sansNumero), p.chemin).toEqual(attendus.map(sansNumero));
    }
    expect(avecDisques).toBeGreaterThanOrEqual(3);
    // Un club inconnu de l’appli (Pafos) : aucun disque, son nom entier sur l’affiche.
    const monaco = matchs.find((p) => p.chemin === '/matchs/monaco-pafos-2026-11-04/');
    if (monaco) expect(monaco.contenu).toMatch(/<h1[^>]*>[\s\S]*Pafos[\s\S]*<\/h1>/);
  });

  // Une ligne de match du programme (scene.mjs, rangDuMatch) : l’heure ou le jour, le nom, la compétition, puis la paire au bout de
  // la ligne ; sur la page d’un club, le seul insigne de l’adversaire, ou la petite affiche du prochain match. Une page qui n’est pas
  // encore mise en scène garde l’ancienne ligne : la paire, puis le nom.
  const PAIRE = String.raw`(?:<svg class="insignes" width="64" height="30" viewBox="0 0 426\.6666666666667 200" aria-hidden="true" focusable="false">[\s\S]*?<\/svg>|<span class="insignes insignes--drapeau" aria-hidden="true">(?:<svg class="insigne" width="30" height="30"[\s\S]*?<\/svg>){2}<\/span>)`;
  const SEUL = String.raw`<svg class="insigne" width="30" height="30" viewBox="[^"]+" aria-hidden="true" focusable="false">[\s\S]*?<\/svg>`;
  test('chaque ligne de match, sur chaque page, porte la paire de l’appli (30 px, sur le clair), ou l’insigne de l’adversaire sur la page d’un club', () => {
    const lignesDe = (html) => [...html.matchAll(/<a class="(?:[^"]* )?regarder-matchs__match" href="(\/(?:en\/)?match(?:s|es)\/[^"]+-20\d\d-\d\d-\d\d\/)">([\s\S]*?)<\/a>/g)];
    const pages = site.pages.filter((p) => p.chemin.endsWith('/') && lignesDe(p.contenu).length);
    const chemins = pages.map((p) => p.chemin);
    for (const attendu of ['/matchs/', '/matchs/club/psg/', '/matchs/competition/ligue-1/']) expect(chemins).toContain(attendu);
    for (const p of pages) {
      const clubSeul = p.type === 'club';
      for (const [, adresse, dedans] of lignesDe(deplierLesDessins(p.contenu))) {
        const ou = `${p.chemin} → ${adresse}`;
        // Une ligne dont un club n’a pas de disque (Pafos) : les deux noms seuls, aucune paire.
        if (/Pafos/.test(dedans) && !dedans.includes('class="insigne')) continue;
        // La petite affiche à deux encres (le prochain match d’un club, le mur d’une compétition) tient lieu d’insignes : elle porte les deux
        // noms, et aucun insigne ; dans une ligne à plusieurs liens, la paire suit le lien.
        if (dedans.includes('class="belle')) {
          expect(dedans, ou).not.toContain('class="insigne');
          expect(dedans, ou).toMatch(/<span class="nom nom--a [\s\S]*<span class="nom nom--b /);
          continue;
        }
        if (!dedans.includes('class="insigne')) { expect(p.contenu, ou).toMatch(new RegExp(`href="${adresse}"[\\s\\S]{0,900}?class="insigne`)); continue; }
        expect(dedans, ou).toMatch(clubSeul ? new RegExp(`^<time[\\s\\S]*<\\/span>${SEUL}$`) : new RegExp(`^(?:<time[\\s\\S]*<\\/span>${PAIRE}|${PAIRE}<span class="regarder-matchs__nom">[^<]+<\\/span>)$`));
      }
    }
    // Le Havre – PSG, dans la semaine : exactement la paire de l’appli, sur le clair.
    // (22 décembre 2026 : la page écrit ses tracés plus court, le dessin est le même : formeDesDessins, tests/traces.spec.mjs.)
    const [, , havre] = lignesDe(pageDe('/matchs/')).find(([, adresse]) => adresse === '/matchs/le-havre-psg-2026-10-30/');
    expect(havre.replace(/\u00A0/g, ' ')).toContain('<span class="regarder-matchs__nom">Le Havre – PSG</span>');
    expect(formeDesDessins(havre)).toContain(formeDesDessins('<svg class="insignes" width="64" height="30" viewBox="0 0 426.6666666666667 200" aria-hidden="true" focusable="false">'
      + `<g>${sansRacine(REFERENCES['le-havre-ac@30/light'])}</g><g transform="translate(226.66666666666666 0)">${sansRacine(REFERENCES['paris-saint-germain@30/light'])}</g></svg>`));
  });

  test('l’agenda : l’insigne de chaque club, à côté de son nom ; la page d’une compétition aussi', () => {
    const psg = `${ouverture('insigne', 30, 30, '0 0 200 200')}${sansRacine(REFERENCES['paris-saint-germain@30/light'])}</svg><b>PSG</b>`;
    expect(formeDesDessins(pageDe('/agenda/'))).toContain(formeDesDessins(`<a href="#club-psg">${psg}`));
    expect(formeDesDessins(pageDe('/matchs/competition/ligue-1/'))).toContain(formeDesDessins(`<a href="/matchs/club/psg/">${psg}`));
  });

  test('l’agenda : un club que l’appli connaît, absent de clubs.json, y a son insigne, le même que dans les lignes de match', async () => {
    const dossier = mkdtempSync(path.join(tmpdir(), 'insignes-'));
    try {
      const fichier = path.join(dossier, 'scenario.json');
      const club = (slug, canonicalName) => ({ slug, canonicalName });
      writeFileSync(fichier, JSON.stringify({
        matches: [{ id: 'p-farum-psg', startAt: '2026-10-31T16:00:00.000Z', league: 'Ligue 1', homeTeam: 'FC Nordsjælland', awayTeam: 'Paris Saint-Germain', homeClub: club('fc-nordsj-lland', 'FC Nordsjælland'), awayClub: club('paris-saint-germain', 'Paris Saint-Germain') }],
        bars: [],
        matchNights: [],
      }));
      const avec = await construireEnMemoire({ source: `scenario:${fichier}`, maintenant: JEUDI, racine });
      expect(Object.values(chargerLeContenu(racine).clubs).some((c) => c.slugs?.includes('fc-nordsj-lland'))).toBe(false);
      const farum = insigne({ slug: 'fc-nordsj-lland', nom: 'FC Nordsjælland' }, { taille: 30, fond: 'light' });
      expect(farum).not.toContain('fill="#1B1D27"');
      const agenda = deplierLesDessins(avec.pages.find((p) => p.chemin === '/agenda/').contenu);
      expect(formeDesDessins(agenda)).toContain(formeDesDessins(`${farum}<b>Nordsjælland</b>`));
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  test('la page d’un bar : chaque soirée annoncée porte la paire de l’appli (30 px, sur le clair) devant le nom du match', async () => {
    const scenario = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
    const pages = scenario.pages.filter((p) => p.type === 'bar' && p.contenu.includes('id="titre-soirees"'));
    expect(pages.length).toBeGreaterThan(0);
    let soirees = 0;
    for (const p of pages) {
      const section = deplierLesDessins(p.contenu).split('id="titre-soirees"')[1].split('</section>')[0];
      for (const [, dedans] of section.matchAll(/<h3 class="regarder-carte__nom">([\s\S]*?)<\/h3>/g)) {
        soirees += 1;
        expect(dedans, p.chemin).toMatch(/^(?:<svg class="insignes" width="64" height="30" viewBox="0 0 426\.6666666666667 200" aria-hidden="true" focusable="false">(?:(?!<svg)[\s\S])*?<\/svg>|<span class="insignes insignes--drapeau" aria-hidden="true">(?:<svg class="insigne"[^>]*>(?:(?!<svg)[\s\S])*?<\/svg>){2}<\/span>)(?:<a href="\/matchs\/[^"]+">[^<]+<\/a>|[^<]+)$/);
      }
    }
    expect(soirees).toBeGreaterThan(0);
    // Le PSG – OL du Zinc : exactement la paire que la semaine en donne.
    const zinc = deplierLesDessins(scenario.pages.find((p) => p.chemin === '/bar/le-zinc-des-amis-paris-11/').contenu);
    const psgOl = scenario.donnees.matchs.find((m) => m.slug === 'psg-ol-2026-10-25');
    expect(formeDesDessins(zinc)).toContain(formeDesDessins(`<h3 class="regarder-carte__nom">${paireDInsignes(psgOl.domicile, psgOl.exterieur, { fond: 'light' })}<a href="/matchs/psg-ol-2026-10-25/">PSG – OL</a></h3>`));
  });

  test('chaque page : des identifiants uniques, chaque renvoi vers l’un d’eux, aucun dessin qui ne soit un insigne décoratif', async () => {
    // Avec la semaine des planches, une semaine où un même club et une même sélection jouent deux fois : Monaco (dont
    // l’insigne de 30 px a ses identifiants) et la France (son drapeau), sur la semaine, leurs pages, l’agenda.
    const dossier = mkdtempSync(path.join(tmpdir(), 'insignes-doublons-'));
    let doublons;
    try {
      const fichier = path.join(dossier, 'scenario.json');
      const club = (slug, canonicalName) => ({ slug, canonicalName });
      const match = (id, startAt, league, [domicile, nomDomicile], [exterieur, nomExterieur]) => ({
        id, startAt, league, homeTeam: nomDomicile, awayTeam: nomExterieur, homeClub: club(domicile, nomDomicile), awayClub: club(exterieur, nomExterieur),
      });
      writeFileSync(fichier, JSON.stringify({
        matches: [
          match('d-monaco-lens', '2026-10-30T19:00:00.000Z', 'Ligue 1', ['as-monaco', 'AS Monaco'], ['rc-lens', 'RC Lens']),
          match('d-nice-monaco', '2026-11-01T16:00:00.000Z', 'Ligue 1', ['ogc-nice', 'OGC Nice'], ['as-monaco', 'AS Monaco']),
          match('d-france-italie', '2026-10-31T19:45:00.000Z', 'Match amical', ['nt-fr', 'France'], ['nt-it', 'Italie']),
          match('d-espagne-france', '2026-11-03T19:45:00.000Z', 'Match amical', ['nt-es', 'Espagne'], ['nt-fr', 'France']),
        ],
        bars: [],
        matchNights: [],
      }));
      doublons = await construireEnMemoire({ source: `scenario:${fichier}`, maintenant: JEUDI, racine });
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
    for (const p of [...site.pages, ...doublons.pages].filter((q) => q.chemin.endsWith('/'))) {
      const ids = [...p.contenu.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
      expect(ids.length - new Set(ids).size, p.chemin).toBe(0);
      for (const [, cible] of p.contenu.matchAll(/url\(#([^)]+)\)/g)) expect(ids, p.chemin).toContain(cible);
      for (const dessin of p.contenu.match(/<svg class="insignes?"[^>]*>/g) ?? []) expect(dessin, p.chemin).toMatch(/ aria-hidden="true" focusable="false">$/);
    }
    // Ces pages montrent deux fois le même insigne (Monaco, la France) : il n’y est dessiné qu’une fois, dans la planche
    // (partagerLesDessins), et chaque place le reprend ; sans la planche, ses identifiants seraient doublés.
    for (const chemin of ['/matchs/', '/matchs/club/monaco/']) {
      expect(doublons.pages.find((p) => p.chemin === chemin).contenu, chemin).toMatch(/\n<svg class="planche" width="0" height="0" aria-hidden="true" focusable="false"><symbol id="dessin-1" [^\n]*<\/svg>\n*<\/main>/);
    }
    // Chaque <use> vise un <symbol> de la planche, chaque <symbol> sert au moins deux fois, et plus aucun insigne n’est
    // écrit deux fois dans le contenu d’une page (un club d’une paire compris ; les identifiants comparés sans leur « -2 »).
    const sansSuffixe = (dessin) => dessin.replace(/ id="([^"]+?)-\d+"/g, ' id="$1"').replace(/url\(#([^)]+?)-\d+\)/g, 'url(#$1)');
    for (const p of [...site.pages, ...doublons.pages].filter((q) => q.chemin.endsWith('/'))) {
      const contenu = p.contenu.match(/<main[\s\S]*?<\/main>/)?.[0] ?? '';
      const symboles = [...contenu.matchAll(/<symbol id="(dessin-\d+)"/g)].map(([, id]) => id);
      const renvois = [...contenu.matchAll(/<use href="#(dessin-\d+)"/g)].map(([, id]) => id);
      for (const id of renvois) expect(symboles, p.chemin).toContain(id);
      for (const id of symboles) expect(renvois.filter((r) => r === id).length, `${p.chemin} : ${id}`).toBeGreaterThan(1);
      const dessins = [
        ...[...contenu.matchAll(/<symbol id="[^"]+" viewBox="[^"]+" overflow="visible">([\s\S]*?)<\/symbol>/g)].map(([, d]) => d),
        ...[...contenu.matchAll(/<svg class="insigne" [^>]*>((?:(?!<use )[\s\S])*?)<\/svg>/g)].map(([, d]) => d),
        ...[...contenu.matchAll(/<svg class="insignes" [^>]*>([\s\S]*?)<\/svg>/g)].flatMap(([, d]) => d.split(/<use [^>]*\/>/)).filter((d) => d.startsWith('<g')),
      ].map(sansSuffixe);
      const deuxFois = dessins.filter((d, i) => dessins.indexOf(d) !== i);
      expect(deuxFois.length, p.chemin).toBe(0);
    }
  });

  test('un insigne répété est dessiné une fois, dans la planche, et repris par <use> ; déplié, la page est celle d’avant, octet pour octet', () => {
    const lens58 = insigne({ slug: 'rc-lens' }, { taille: 58, fond: 'light' });
    const nice = insigne({ slug: 'ogc-nice' }, { taille: 30, fond: 'light' });
    const lensNice = paireDInsignes({ slug: 'rc-lens' }, { slug: 'ogc-nice' }, { fond: 'light' });
    const niceMonaco = paireDInsignes({ slug: 'ogc-nice' }, { slug: 'as-monaco' }, { fond: 'light' });
    const france = insigne({ slug: 'nt-fr', nom: 'France' }, { taille: 30, fond: 'light' });
    const html = `<p>Avant</p>${lens58}${lensNice}<p>Entre</p>${niceMonaco}${lens58}${nice}${france}${france}<p>Après</p>`;
    const partage = partagerLesDessins(html);
    expect(deplierLesDessins(partage)).toBe(html);
    // Lens à 58 px (deux fois), Nice à 30 px (dans deux paires et seul), la France (deux fois) : trois symboles, dans
    // l’ordre de la page ; Lens à 30 px et Monaco, une seule fois chacun, restent écrits à leur place.
    const symboles = [...partage.matchAll(/<symbol id="([^"]+)" viewBox="([^"]+)" overflow="visible">/g)].map(([, id, boite]) => `${id} ${boite}`);
    expect(symboles).toEqual(['dessin-1 0 0 200 200', 'dessin-2 0 0 200 200', 'dessin-3 0 0 30 30']);
    // La planche, à la fin : une règle qui lit le voisin d’un élément ne la voit pas.
    expect(partage.slice(partage.lastIndexOf('\n<svg class="planche"'))).toMatch(/^\n<svg class="planche" width="0" height="0" aria-hidden="true" focusable="false"><symbol id="dessin-1" viewBox="0 0 200 200" overflow="visible">[\s\S]*<\/symbol><\/svg>$/);
    const corps = partage.slice(0, partage.lastIndexOf('\n<svg class="planche"'));
    expect(corps).toBe(`<p>Avant</p>${ouverture('insigne', 58, 58, '0 0 200 200')}<use href="#dessin-1" width="200" height="200"/></svg>`
      + `${ouverture('insignes', 64, 30, '0 0 426.6666666666667 200')}<g>${sansRacine(insigne({ slug: 'rc-lens' }, { taille: 30, fond: 'light' }))}</g><use href="#dessin-2" x="226.66666666666666" width="200" height="200"/></svg>`
      + `<p>Entre</p>${ouverture('insignes', 64, 30, '0 0 426.6666666666667 200')}<use href="#dessin-2" width="200" height="200"/><g transform="translate(226.66666666666666 0)">${sansRacine(insigne({ slug: 'as-monaco' }, { taille: 30, fond: 'light' }))}</g></svg>`
      + `${ouverture('insigne', 58, 58, '0 0 200 200')}<use href="#dessin-1" width="200" height="200"/></svg>`
      + `${ouverture('insigne', 30, 30, '0 0 200 200')}<use href="#dessin-2" width="200" height="200"/></svg>`
      + `${ouverture('insigne', 30, 30, '0 0 30 30')}<use href="#dessin-3" width="30" height="30"/></svg>`.repeat(2)
      + '<p>Après</p>');
    // Rien ne revient : la page reste telle quelle, sans planche.
    expect(partagerLesDessins(`<p>Un</p>${lens58}${nice}`)).toBe(`<p>Un</p>${lens58}${nice}`);
    // Une page qui s’imprime (une affiche) garde ses dessins entiers : sa feuille d’impression masque tout sauf l’affiche.
    expect(site.pages.some((p) => p.chemin.startsWith('/matchs/affiche/'))).toBe(false);
  });

  test('le même dessin au pixel près : une page qui reprend ses insignes de la planche, et cette page dépliée', async ({ browser }) => {
    test.setTimeout(90_000);
    const contexte = await browser.newContext({ viewport: { width: 800, height: 900 }, deviceScaleFactor: 2 });
    try {
      for (const chemin of ['/matchs/', '/ce-soir/', '/matchs/club/psg/', '/en/', '/regarder-le-match/paris/11e/']) {
        const contenu = site.pages.find((p) => p.chemin === chemin).contenu;
        const main = contenu.match(/<main[\s\S]*?<\/main>/)[0];
        // La page d’un arrondissement ne répète plus aucun insigne.
        if (chemin !== '/regarder-le-match/paris/11e/') expect(main, chemin).toContain('<use href="#dessin-');
        // Chaque insigne de la page, dans l’ordre, posé sur un fond uni : le reste de la page (ses photos, ses affiches) n’est pas jugé ici.
        const planche = main.match(/<svg class="planche"[^>]*><symbol[\s\S]*?<\/svg>/)?.[0] ?? '';
        const insignes = (html) => (html.match(/<svg class="insignes?"[\s\S]*?<\/svg>/g) ?? []).join('\n');
        const versions = [planche + insignes(main), insignes(deplierLesDessins(main))];
        expect(versions[1].match(/<svg class="insigne/g)?.length ?? 0, chemin).toBe(versions[0].match(/<svg class="insigne/g)?.length ?? 0);
        const images = [];
        for (const version of versions) {
          const page = await contexte.newPage();
          await page.setContent(`<!doctype html><html lang="fr"><head><style>body { margin: 8px; background: #FAF7F1; } .insigne, .insignes { display: inline-block; margin: 4px; vertical-align: top; } .planche { position: absolute; }</style></head><body>${version}</body></html>`);
          images.push(await page.screenshot({ animations: 'disabled', fullPage: true }));
          await page.close();
        }
        expect(images[0].equals(images[1]), chemin).toBe(true);
      }
    } finally {
      await contexte.close();
    }
  });

  test('chaque affiche partagée, du scénario et de la semaine des planches : les mots de sa carte dessinés en entier, dans l’ordre, et rien d’autre ; celle d’un match dit ce que dit son texte alternatif', async () => {
    const scenario = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
    const decoder = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    // Une ligne coupée à son point du milieu le perd (« Samedi 31 octobre », puis « Heure à confirmer »).
    const plat = (t) => t.replace(/\u00A0/g, ' ').replace(/ ·/g, '').toLocaleLowerCase('fr-FR');
    let matchs = 0;
    for (const s of [site, scenario]) {
      const cartes = s.pages.filter((p) => p.carte);
      expect(cartes.length).toBeGreaterThan(25);
      for (const p of cartes) {
        const { carte } = p;
        const dessin = dessinDeLaCarte(carte);
        // Un match est un dessin entier : ses mots, en réserve (l’heure y est aussi deux fois dessous, un cheveu de chaque encre).
        const lettres = p.type === 'match' ? [...dessin.encre.matchAll(new RegExp(`<g fill="${RESERVE}">([\\s\\S]*?)</g>`, 'g'))].map((m) => m[1]).join('') : dessin.lettres;
        const dessine = [...lettres.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map(([, t]) => decoder(t));
        if (p.type !== 'match') {
          const mots = [carte.surtitre, ...carte.titre, carte.annonce, carte.affiche, ...(carte.programme ?? []).flatMap((m) => [m.heure, m.nom]), carte.reste, carte.ligne, carte.fort].filter(Boolean);
          expect(plat(dessine.join(' ')), p.chemin).toBe(plat(mots.join(' ')));
          continue;
        }
        matchs += 1;
        // L’heure en deux lignes et son « h » (« 20 », « 45 », « h »), les deux noms, le jour, puis les bars : la plus longue phrase qui se lit.
        const { milieu, titre, jour, bars } = carte;
        const signe = milieu.every((t) => /^\d+$/.test(t)) ? ['h'] : [];
        const attendus = (bars?.suites ?? ['']).map((suite) => plat([...milieu, ...signe, ...titre, ...jour, ...(bars ? [bars.nombre, suite] : [])].join(' ')));
        expect(attendus, p.chemin).toContain(plat(dessine.join(' ')));
        // Son texte alternatif dit la même chose : les noms, le jour, l’heure (ou qu’elle est à confirmer), les bars.
        const heure = /^\d+$/.test(milieu[1]) ? milieu.join(':') : jour.at(-1);
        for (const mot of [...titre, heure, ...jour, ...(bars ? [`${bars.nombre} ${bars.suites[0]}`] : [])]) expect(plat(carte.alt), `${p.chemin} : « ${mot} »`).toContain(plat(mot));
      }
    }
    expect(matchs).toBeGreaterThan(8);
    // « Samedi 31 octobre · heure à confirmer » ne tient pas sur une ligne, à côté d’un sous-bock (le bar qui annonce ce match) :
    // deux lignes, coupées au point.
    const olAngers = scenario.pages.find((p) => p.chemin === '/matchs/ol-angers-2026-10-31/').partage.match;
    const duBar = lignesDeLaCarte({ sorte: 'bar', bar: { nom: 'Le Zinc', quartier: 'Paris 11e' }, prochaine: { match: olAngers }, maintenant: MAINTENANT_DU_SCENARIO });
    expect(duBar.ligne).toBe('Samedi 31 octobre · heure à confirmer');
    expect(disposer(duBar).filter((l) => l.cle === 'ligne').map((l) => l.texte)).toEqual(['Samedi 31 octobre', 'Heure à confirmer']);
  });

  // Le fond d’un insigne, lu dans son dessin : sur un fond clair, chaque insigne a son filet d’encre à 60 % (un club, un
  // drapeau) ou son bord d’encre (l’insigne neutre) ; sur la nuit, ni l’un ni l’autre. Une paire en compte deux.
  const FILET_CLAIR = /stroke="rgba\(20,21,31,0\.6\)"|stroke="#14151F" stroke-width="[\d.]+" stroke-opacity="0\.85"/g;
  const fondDuDessin = (dessin) => {
    const filets = (dessin.match(FILET_CLAIR) ?? []).length;
    const insignes = dessin.startsWith('<svg class="insignes"') ? 2 : 1;
    return filets === 0 ? 'night' : filets === insignes ? 'light' : `mêlé (${filets} sur ${insignes})`;
  };
  // Les insignes d’une page qui ne suivent pas son thème : <html class="jour"> donne le clair, sinon la nuit ; sur le
  // papier d’une affiche, toujours le clair. Le pied de page est de nuit sur chaque page (au jour, sur une affiche) :
  // les insignes de ses clubs, toujours sur la nuit.
  const horsDuTheme = (p) => {
    const contenu = deplierLesDessins(p.contenu);
    const jour = /<html[^>]*\sclass="[^"]*\bjour\b/.test(contenu);
    const attendu = p.type?.startsWith('affiche') || jour ? 'light' : 'night';
    const pied = contenu.match(/<footer class="pied page"[\s\S]*?<\/footer>/)?.[0] ?? '';
    const ecarts = (html, fond, ou) => (html.match(/<svg class="insignes?"[\s\S]*?<\/svg>/g) ?? []).map(fondDuDessin).filter((f) => f !== fond).map((f) => `${p.chemin}${ou} : ${f} au lieu de ${fond}`);
    return [...ecarts(contenu.replace(pied, ''), attendu, ''), ...ecarts(pied, 'night', ' (le pied)')];
  };

  test('le fond des insignes suit le thème de chaque page : <html class="jour"> donne le clair, sinon la nuit ; sur une affiche, le clair', async () => {
    // Le fond, lu sur des dessins connus : un club, l’insigne neutre, un drapeau, une paire.
    for (const club of [{ slug: 'paris-saint-germain' }, { slug: 'ogc-nice', nom: 'OGC Nice' }, { slug: 'nt-fr', nom: 'France' }]) {
      for (const taille of [30, 58]) for (const fond of ['light', 'night']) expect(fondDuDessin(insigne(club, { taille, fond })), `${club.slug}, ${taille}, ${fond}`).toBe(fond);
    }
    for (const fond of ['light', 'night']) expect(fondDuDessin(paireDInsignes({ slug: 'le-havre-ac' }, { slug: 'rc-lens' }, { fond }))).toBe(fond);
    // Chaque page générée, de la semaine des planches et du scénario (affiches comprises).
    const scenario = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario(), qr: chargerLeQr().qr });
    const pages = [...site.pages, ...scenario.pages].filter((p) => /<svg class="insignes?"/.test(p.contenu ?? ''));
    expect(pages.length).toBeGreaterThan(30);
    expect(pages.some((p) => p.type === 'affiche')).toBe(true);
    expect(pages.flatMap(horsDuTheme)).toEqual([]);
    // Le pied de chaque page a ses insignes, sur la nuit, affiches comprises ; un pied dessiné sur le clair, ce test le voit.
    expect(pages.filter((p) => !/<footer class="pied page"[\s\S]*?<svg class="insigne"[\s\S]*?<\/footer>/.test(p.contenu)).map((p) => p.chemin)).toEqual([]);
    const affiche = pages.find((p) => p.type === 'affiche');
    expect(horsDuTheme({ ...affiche, contenu: affiche.contenu.replace(/<footer class="pied page"[\s\S]*?<\/footer>/, (pied) => pied.replace(/<svg class="insigne"[\s\S]*?<\/svg>/, insigne({ slug: 'paris-saint-germain' }, { taille: 24, fond: 'light' }))) })).toHaveLength(1);
    // Une page générée qui change de thème sans que ses insignes suivent (le jour retiré, ou posé) : ce test le voit.
    // La semaine : sa liste dessine des dizaines de paires (la page d’un match n’en a plus que deux, le sous-bock étant à lui).
    const match = site.pages.find((p) => p.chemin === '/matchs/');
    const autreTheme = match.contenu.includes('<html lang="fr" class="jour">')
      ? match.contenu.replace('<html lang="fr" class="jour">', '<html lang="fr">')
      : match.contenu.replace('<html lang="fr">', '<html lang="fr" class="jour">');
    expect(autreTheme).not.toBe(match.contenu);
    expect(horsDuTheme({ ...match, contenu: autreTheme }).length).toBeGreaterThan(2);
  });

  // Le sous-bock d’un match (« Ce soir », la semaine, une compétition), et celui d’un club : les insignes de l’appli, imprimés sur le
  // carton. Chaque forme de l’insigne
  // (son motif, ses couleurs, ses trois lettres) y est, telle que l’appli la dessine ; son papier, son grain et ses ombres
  // n’y sont pas : le carton est une photo, il a les siens.
  test('les insignes d’une affiche : le motif, les couleurs et les lettres de l’appli, en encre, la saison écrite ; aucun papier', () => {
    const formesDe = (svg, couleurs) => [...svg.matchAll(/<(?:path|circle|rect) [^>]*\/>/g)].map(([forme]) => forme).filter((forme) => couleurs.some((c) => forme.includes(`fill="${c}"`)));
    const { match } = site.pages.find((p) => p.chemin === '/matchs/le-havre-psg-2026-10-30/').partage;
    const carte = lignesDeLaCarte({ sorte: 'competition', nom: 'Ligue 1', matchs: [match], maintenant: MAINTENANT_DU_SCENARIO });
    const [carton] = carte.cartons;
    expect(carton).toMatchObject({ domicile: { slug: 'le-havre-ac', cle: 'le-havre', nom: 'Le Havre AC' }, exterieur: { slug: 'paris-saint-germain', cle: 'psg', nom: 'Paris Saint-Germain' }, saison: '26/27' });
    const { encre } = dessinDeLaCarte(carte);
    // Le bleu et le rouge du PSG, ses bandes et ses lettres : les formes mêmes de la référence de l’appli.
    const psg = formesDe(REFERENCES['paris-saint-germain@160/night'], ['#004170', '#DA291C']);
    expect(psg.length).toBeGreaterThanOrEqual(3);
    for (const forme of psg) expect(encre).toContain(forme);
    // Celui qui reçoit à gauche, l’autre à droite, à la même hauteur et de la même taille.
    const insignes = [...encre.matchAll(/<svg x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" viewBox="0 0 200 200">([\s\S]*?)<\/svg>/g)];
    expect(insignes).toHaveLength(2);
    const [havre, paris] = insignes;
    expect(Number(havre[1]) + Number(havre[3])).toBeLessThan(Number(paris[1]));
    expect([havre[2], havre[3], havre[4]]).toEqual([paris[2], paris[3], paris[4]]);
    for (const forme of formesDe(insigne({ slug: 'le-havre-ac' }, { taille: 160, fond: 'light' }), ['#8BC4E5', '#003259'])) expect(havre[5]).toContain(forme);
    for (const forme of psg) expect(paris[5]).toContain(forme);
    expect(havre[5]).not.toContain('#DA291C');
    // Le club : le même insigne, plus grand que chacun des deux.
    const club = site.pages.find((p) => p.chemin === '/matchs/club/psg/');
    const duClub = dessinDeLaCarte(club.carte).encre;
    for (const forme of psg) expect(duClub).toContain(forme);
    expect(duClub.match(/viewBox="2\.5 2\.5 195 195"/g)).toHaveLength(1);
    // Aucun papier, aucun grain, aucune ombre : ils seraient imprimés par-dessus le vrai carton.
    for (const dessin of [encre, duClub]) {
      expect(dessin).not.toMatch(/#(?:E9DFC8|E2D6B8|F3EBD9|D2C5A8|FEFDFC)/i);
      expect(dessin).not.toMatch(/<pattern|<radialGradient|rgba\(0,0,0/);
      expect(dessin).not.toMatch(/<image|aria-hidden/);
    }
  });

  test('un club que l’appli ne connaît pas : sur le sous-bock de son match, les deux noms à la place des insignes, jamais un seul disque ; sur l’affiche du match, une encre de nuit, jamais une couleur devinée', () => {
    const lens = { slug: 'rc-lens', cle: 'lens', nom: 'RC Lens', court: 'Lens' };
    const inconnu = { cle: 'us-du-coin', nom: 'US du Coin', court: 'US du Coin' };
    const match = { slug: 'us-du-coin-lens', debut: JEUDI, heureConfirmee: true, statut: null, competition: 'Coupe de France', domicile: inconnu, exterieur: lens, soirees: [] };
    const { encre } = dessinDeLaCarte(lignesDeLaCarte({ sorte: 'competition', nom: 'Coupe de France', matchs: [match], maintenant: JEUDI }));
    expect(encre).not.toMatch(/<svg x="[\d.]+" y="[\d.]+" width="[\d.]+" height="[\d.]+" viewBox="0 0 200 200">/);
    expect([...encre.matchAll(/<text x="100"[^>]*>([^<]*)<\/text>/g)].map(([, t]) => t)).toEqual(['US du Coin', 'Lens', '10:00']);
    const affiche = dessinDeLaCarte(lignesDeLaCarte({ sorte: 'match', soirees: [], maintenant: JEUDI, match })).encre;
    const [recoit, visite] = [...affiche.matchAll(/^<circle [^>]*fill="(#[0-9A-F]{6})"\/>/gm)].map((m) => [1, 3, 5].map((i) => parseInt(m[1].slice(i, i + 2), 16)));
    expect(Math.max(...recoit)).toBeLessThan(40);
    expect(Math.max(...visite)).toBeGreaterThan(180);
  });
});

test.describe('les lignes de match, dans le navigateur (le scénario)', () => {
  let dossier;
  let serveur;
  const portLibre = () => new Promise((resoudre) => {
    const sonde = createServer();
    sonde.listen(0, '127.0.0.1', () => { const { port } = sonde.address(); sonde.close(() => resoudre(port)); });
  });
  test.beforeAll(async () => {
    dossier = mkdtempSync(path.join(tmpdir(), 'insignes-lignes-'));
    await construireLeSiteDExemple(dossier, { rendu: null });
    serveur = await demarrerServeur(await portLibre(), -1, { dossier });
  });
  test.afterAll(async () => {
    await serveur?.arreter();
    if (dossier) rmSync(dossier, { recursive: true, force: true });
  });

  // Les pages où un long nom suit sa paire (« Paris Saint-Germain v FC Barcelona », en anglais), et celles en français.
  const PAGES_DES_LIGNES = ['/en/', '/en/champions-league/', '/en/matches/psg-barca-2026-10-24/', '/matchs/', '/ce-soir/', '/matchs/club/psg/', '/regarder-le-match/paris/'];
  // Chaque ligne de match visible qui a sa paire : chaque dessin (sa largeur, celle de son attribut), la paire, le nom
  // (le texte seul) et ses mots coupés sur deux lignes (« Saint- / Germain »).
  const lireLesLignes = (page) => page.evaluate(() => [...document.querySelectorAll('.regarder-matchs__match')].filter((l) => l.checkVisibility() && l.querySelector('.insignes')).map((ligne) => {
    const paire = ligne.querySelector('.insignes').getBoundingClientRect();
    // Le nom : son élément (le texte de la ligne, s’il n’en a pas).
    const nom = ligne.querySelector('.regarder-matchs__nom') ?? ligne;
    const rects = [];
    const coupes = [];
    const marcheur = document.createTreeWalker(nom, NodeFilter.SHOW_TEXT);
    for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
      for (const mot of n.data.matchAll(/\S+/g)) {
        const plage = document.createRange();
        plage.setStart(n, mot.index);
        plage.setEnd(n, mot.index + mot[0].length);
        const lignes = [...plage.getClientRects()].filter((r) => r.width > 0);
        rects.push(...lignes);
        if (new Set(lignes.map((r) => Math.round(r.top))).size > 1) coupes.push(mot[0]);
      }
    }
    return {
      nom: nom.textContent.trim(),
      dessins: [...ligne.querySelectorAll('.insigne, svg.insignes')].map((d) => [d.getBoundingClientRect().width, Number(d.getAttribute('width')), d.getBoundingClientRect().height, Number(d.getAttribute('height'))]),
      paire: { gauche: paire.left, droite: paire.right, haut: paire.top, bas: paire.bottom },
      texte: { droite: Math.max(...rects.map((r) => r.right)), bas: Math.max(...rects.map((r) => r.bottom)), gauche: Math.min(...rects.map((r) => r.left)), haut: Math.min(...rects.map((r) => r.top)), basPremiere: Math.min(...rects.map((r) => r.bottom)) },
      coupes,
    };
  }));

  for (const largeur of [320, 360, 393, 412]) {
    test(`à ${largeur} px, texte à 100 et 200 % : chaque nom à côté de sa paire, dessous ou dessus, sans la toucher, la paire à sa taille, aucun mot coupé (à 200 %, dès 393 px)`, async ({ page }) => {
      await page.clock.setFixedTime(new Date(MAINTENANT_DU_SCENARIO));
      await page.setViewportSize({ width: largeur, height: 900 });
      let lignes = 0;
      let auBout = 0;
      for (const chemin of PAGES_DES_LIGNES) {
        await page.goto(`${serveur.adresse}${chemin}`);
        await page.evaluate(() => document.fonts.ready);
        for (const pourcent of [100, 200]) {
          await page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);
          const cas = `${chemin}, ${pourcent} %`;
          const lus = await lireLesLignes(page);
          lignes += lus.length;
          const ecarts = [];
          for (const l of lus) {
            // Une paire garde ses proportions, à sa taille ou un peu plus petite (56 px au lieu de 64, au bout d’une ligne du programme).
            for (const [vue, attendue, haute, attendueHaute] of l.dessins) if (vue > attendue + 0.5 || vue < attendue * 0.85 || Math.abs(vue / attendue - haute / attendueHaute) > 0.02) ecarts.push(`${l.nom} : un insigne de ${vue} × ${haute} px au lieu de ${attendue} × ${attendueHaute}`);
            // Le nom à gauche de la paire (le programme) ou à sa droite, sans la toucher ; ou dessous ; ou dessus, dans la même
            // ligne (le programme, texte agrandi : une colonne, l’heure, le nom, ce qu’on sait du match, sa paire).
            const aCote = (l.texte.gauche >= l.paire.droite - 0.5 || l.texte.droite <= l.paire.gauche + 0.5) && l.texte.haut < l.paire.bas + 40 && l.texte.bas > l.paire.haut - 40;
            const auDessous = l.texte.haut >= l.paire.bas - 0.5;
            const auDessus = l.texte.bas <= l.paire.haut + 0.5;
            if (l.texte.droite <= l.paire.gauche + 0.5) auBout += 1;
            if (!aCote && !auDessous && !auDessus) ecarts.push(`${l.nom} : ni à côté de sa paire, ni dessous, ni dessus`);
            // À 320 et 360 px, texte à 200 %, « Saint-Germain » se coupe à son trait d’union, comme sans les insignes :
            // la ligne n’a pas la place d’un mot de plus.
            if (pourcent === 100 || largeur >= 393) for (const mot of l.coupes) ecarts.push(`${l.nom} : « ${mot} » coupé`);
          }
          expect(ecarts, cas).toEqual([]);
        }
      }
      expect(lignes).toBeGreaterThan(20);
      // Les lignes du programme : la paire au bout de la ligne, le nom à sa gauche.
      expect(auBout).toBeGreaterThan(10);
    });
  }
});

test.describe('plus aucun ancien disque, et jamais un écusson', () => {
  // Les fichiers que git suit (ou suivrait) : les pages, le générateur, les feuilles de style.
  const FICHIERS = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: racine, encoding: 'utf8' })
    .split('\0').filter(Boolean);
  const lireDuDepot = (fichier) => readFileSync(path.join(racine, fichier), 'utf8');

  test('ni dans les pages, ni dans le générateur, ni dans les styles', () => {
    const lus = FICHIERS.filter((f) => /\.html$/.test(f) || /^generateur\/.*\.(?:mjs|json)$/.test(f) || /^(?:styles|affiche)\.css$/.test(f));
    expect(lus.length).toBeGreaterThan(100);
    // (22 décembre 2026 : « .disque » est aussi le sous-bock d’un club, generateur/disque.mjs et club.css ; l’ancien disque se reconnaît à
    // sa balise, à sa boîte de 2 × 2, à son fichier de couleurs, et dans les feuilles communes à sa règle.)
    const restes = lus.filter((f) => (/\.css$/.test(f) ? /\.disque\b/ : /class="disque"|viewBox="0 0 2 2"|export const disque\b|couleurs\.json/).test(lireDuDepot(f)));
    expect(restes).toEqual([]);
    expect(FICHIERS).not.toContain('generateur/contenu/couleurs.json');
  });

  test('le générateur ne lit d’un club que son slug et son nom (canonicalName), rien d’autre', () => {
    // Le club d’un match n’entre que par clubDe (generateur/donnees.mjs), et la copie réduite des matchs enregistrés ne
    // garde que ces deux champs (generateur/outils/reduire-capture.mjs).
    const generateur = FICHIERS.filter((f) => /^generateur\/.*\.mjs$/.test(f) && !f.startsWith('generateur/insignes/'));
    expect(generateur.filter((f) => /\b(?:home|away)Club\b/.test(lireDuDepot(f)))).toEqual(['generateur/donnees.mjs', 'generateur/outils/reduire-capture.mjs']);
    expect(lireDuDepot('generateur/outils/reduire-capture.mjs')).toContain("const CLUB = ['slug', 'canonicalName'];");
    // clubDe ne lit que ces deux champs : chaque usage du club est la lecture de l’un d’eux.
    const source = clubDe.toString();
    const usages = [...source.matchAll(/\bclubBrut\b(\??\.\w+)?/g)].slice(1);
    expect(usages.length).toBeGreaterThan(0);
    expect([...new Set(usages.map(([, lecture]) => lecture?.replace(/^\?/, '')))].sort()).toEqual(['.canonicalName', '.slug']);
    // Et un club qui porterait d’autres champs donne exactement le même résultat.
    const index = indexerLesClubs(chargerLeContenu(racine).clubs);
    for (const [club, equipe] of [
      [{ slug: 'paris-saint-germain', canonicalName: 'Paris Saint-Germain' }, 'Paris Saint-Germain'],
      [{ slug: 'fc-nordsj-lland', canonicalName: 'FC Nordsjælland' }, 'FC Nordsjælland'],
      [{ slug: 'club-inconnu', canonicalName: 'Club Inconnu' }, 'Club Inconnu'],
    ]) {
      expect(clubDe(index, { ...club, autre: 'x', image: 'x' }, equipe), club.slug).toEqual(clubDe(index, club, equipe));
    }
  });

  test('sur l’accueil, chaque insigne est décoratif, fait de formes, et le nom écrit du club est à côté', async () => {
    const accueil = readFileSync(path.join(racine, 'index.html'), 'utf8');
    const site = await construireEnMemoire({ source: `scenario:${SEMAINE}`, maintenant: JEUDI, racine });
    const planches = blocDeLaSemaine({ donnees: site.donnees, textes: site.contenu.textes, maintenant: JEUDI });
    for (const dessin of planches.match(/<symbol[\s\S]*?<\/symbol>/g)) expect(dessin).not.toMatch(/<image|href=|<text|<title|style=/);
    // Ce qui les reprend n’ajoute ni image, ni mot ; la semaine dit ses comptes en toutes lettres.
    for (const rappel of planches.match(/<svg[^>]*>(?:<use [^>]*\/>)+<\/svg>/g) ?? []) expect(rappel).toMatch(/^<svg class="[^"]*"[^>]*>(?:<use href="#p-[^"]+"[^>]*\/>)+<\/svg>$/);
    expect(planches).toMatch(/<span class="visuellement-cache">[^<]*\d+ match/);
    // La liste : chaque match a ses deux disques, puis le nom écrit.
    for (const ligne of planches.match(/<a class="match"[\s\S]*?<\/a>/g) ?? []) expect(ligne.replace(/<span class="insecable">([^<]*)<\/span>/g, '$1')).toMatch(/<span class="match__nom">[^<]+ – [^<]+<\/span>/);
    // Hors du bloc, aucun insigne écrit à la main, sauf les clubs du pied de page, le cadre de toutes les pages
    // (generateur/cadre.mjs, tests/cadre.spec.mjs), un insigne par club.
    const horsDuBloc = accueil.split(REPERES.debut)[0] + accueil.split(REPERES.fin)[1];
    const piedDeLAccueil = horsDuBloc.match(/<footer class="pied page"[\s\S]*?<\/footer>/)[0];
    const sansPied = horsDuBloc.replace(piedDeLAccueil, '');
    expect(sansPied.match(/<svg class="insignes?[ "]/g) ?? []).toHaveLength(0);
    expect(piedDeLAccueil.match(/<svg class="insignes?"/g)).toHaveLength(piedDeLAccueil.match(/<a class="pied__club"/g).length);
    // Un identifiant n’y sert qu’une fois.
    const ids = [...accueil.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
    expect(ids.length - new Set(ids).size).toBe(0);
  });
});

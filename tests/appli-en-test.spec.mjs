// Où en est l’appli, dit vrai partout. Décision du propriétaire (27 novembre 2026) : l’appli n’est pas encore sur les
// stores, elle tourne en test. « L’appli tourne déjà en test sur iPhone et Android » remplace « L’appli Baromatch existe »
// (sur iPhone et Android) (en anglais : « The app is already in testing on iPhone and Android »). Ce test vérifie :
//  - la nouvelle phrase, sur chaque page écrite à la main qui dit où en est l’appli, et dans les textes du générateur ;
//  - que l’ancienne n’existe plus nulle part : ni dans un fichier publié écrit à la main (pages, llms.txt, textes du
//    générateur, tests), ni dans une page que le générateur fabrique, sur le scénario inventé comme sur la copie
//    enregistrée des listes publiques.
// Le jour des stores, les pages écrites à la main, llms.txt et la description de marque.json changent d’un seul geste :
// « npm run cadre » écrit les textes de generateur/contenu/appli.json (tests/jour-des-stores.spec.mjs). Ce test garde
// aussi ce lien : chaque phrase qu’il garde y est, et, l’appli ouverte, il vérifie que plus aucune ne reste.
// Les pages déjà écrites par le générateur (matchs/, regarder-le-match/, ce-soir/, agenda/, en/ sauf en/for-bars/) ne
// sont jamais retouchées à la main : l’Action des pages des matchs les réécrit toutes depuis ses textes à son passage
// suivant ; c’est le passage en mémoire, ci-dessous, qui prouve ce qu’elle écrira. Les documents (docs/) gardent
// l’histoire des décisions, où l’ancienne phrase est citée comme refusée : ils ne sont pas lus.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, SCENARIO, contenuDuScenario } from './outils/site-genere.mjs';
import { appliquerLEtatDeLAppli, CAS, lireLEtatDeLAppli, texteFerme, texteOuvert, texteSelonLEtat, TEXTES_DE_L_APPLI } from '../generateur/appli.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { estPermis } from '../generateur/etat.mjs';
import { PAGES_A_LA_MAIN_DANS_LE_GENERATEUR } from '../generateur/mesure.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';

const lire = (fichier) => readFileSync(path.join(racine, fichier), 'utf8');
const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();
const MARQUE = JSON.parse(lire('marque.json'));
const ETAT = lireLEtatDeLAppli(MARQUE);

const FR = 'L’appli tourne déjà en test sur iPhone et Android.';
const FR_COMPLETE = `${FR} Elle arrive bientôt sur l’App Store et Google Play, d’abord à Paris.`;
const EN = 'The app is already in testing on iPhone and Android';
// L’ancienne phrase et ses variantes : « existe » puis « sur iPhone » ou « sur Android » (avec ou sans « déjà »,
// « l’iPhone »), et en anglais « the app is on / is ready on / is available on » iPhone ou Android. Écrites avec des \s,
// pour que ce fichier ne se trouve pas lui-même. Les espaces insécables écrites « \u00a0 » dans les données
// structurées sont lues comme des espaces.
const ANCIENNES = [
  /existe\s+(?:d[ée]j[àa]\s+)?sur\s+(?:l[’']\s*)?(?:iPhone|Android)/iu,
  /\bapp\s+is\s+(?:already\s+)?(?:on|ready\s+on|available\s+on)\s+(?:the\s+)?(?:iPhone|Android)/iu,
];
const ancienne = (texte) => {
  const lu = normaliser(texte.replace(/\\u00a0|\\u202f/gi, ' '));
  return ANCIENNES.map((forme) => lu.match(forme)?.[0]).find(Boolean) ?? null;
};

// Les fichiers texte que git suit, ou suivrait : tout ce que GitHub Pages servirait.
const BINAIRE = /\.(?:png|jpe?g|webp|gif|ico|mp4|webm|woff2?|pdf|ttf|otf)$/i;
const ECRITES_PAR_LE_GENERATEUR = (fichier) => estPermis(fichier) && !PAGES_A_LA_MAIN_DANS_LE_GENERATEUR.includes(fichier);
const A_LA_MAIN = [...new Set(execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  { cwd: racine, encoding: 'utf8' }).split('\0'))]
  .filter((fichier) => fichier && !BINAIRE.test(fichier) && !fichier.endsWith('package-lock.json')
    && !fichier.startsWith('docs/') && !ECRITES_PAR_LE_GENERATEUR(fichier) && existsSync(path.join(racine, fichier)))
  .sort();

// Le jour où l’appli ouvre au public (marque.json), chacune de ces phrases change : celles des pages écrites à la main
// par « npm run cadre » (generateur/contenu/appli.json, relues d’avance) ; celles du générateur, à relire dans la même
// PR : leurs tests tombent pour ça (l’ancienne phrase, elle, reste refusée).
const OUVERTE = 'marque.json dit l’appli ouverte : relire chaque phrase « tourne déjà en test » des textes du générateur';
// Les phrases que ce test garde, telles que les pages les disent (sans « &nbsp; »), et celles d’appli.json par fichier.
const PAGES_DE_LA_PHRASE = ['index.html', '404.html', 'a-propos.html', 'presse.html', 'llms.txt'];
const POUR_LES_BARS = `${FR} Elle arrive bientôt sur les stores, d’abord à Paris.`;
const FOR_BARS = `${EN} and will be on the App Store and Google Play soon, starting in Paris.`;
const fermeesDe = (fichier) => TEXTES_DE_L_APPLI.phrases.filter((p) => p.pages.includes(fichier)).map((p) => normaliser(texteFerme(p).replace(/&nbsp;/g, ' ')));

test.describe('où en est l’appli', () => {
  test('la nouvelle phrase, sur chaque page écrite à la main qui dit où en est l’appli', () => {
    if (ETAT.ouverte) {
      // Le jour des stores : « npm run cadre » les a toutes remplacées, et plus aucune ne reste.
      expect(appliquerLEtatDeLAppli({ verifier: true }).changes, 'lance « npm run cadre »').toEqual([]);
      for (const fichier of [...PAGES_DE_LA_PHRASE, 'pour-les-bars.html', 'en/for-bars/index.html']) {
        expect(normaliser(lire(fichier)), fichier).not.toMatch(/tourne déjà en test|already in testing|arrive bientôt sur|coming soon/);
      }
      return;
    }
    for (const fichier of PAGES_DE_LA_PHRASE) {
      expect(normaliser(lire(fichier)), fichier).toContain(FR_COMPLETE.replace(/\.$/, ''));
    }
    expect(normaliser(lire('pour-les-bars.html'))).toContain(POUR_LES_BARS);
    expect(normaliser(lire('en/for-bars/index.html'))).toContain(FOR_BARS);
  });

  test('chaque phrase gardée ici est dans generateur/contenu/appli.json : le jour des stores, « npm run cadre » la change', () => {
    for (const fichier of PAGES_DE_LA_PHRASE) {
      expect(fermeesDe(fichier).some((t) => t.includes(FR_COMPLETE.replace(/\.$/, ''))), fichier).toBe(true);
    }
    expect(fermeesDe('pour-les-bars.html').some((t) => t.includes(POUR_LES_BARS))).toBe(true);
    expect(fermeesDe('en/for-bars/index.html').some((t) => t.includes(FOR_BARS))).toBe(true);
    for (const fichier of [...Object.keys(COPIES_DE_LA_DESCRIPTION), 'marque.json']) {
      expect(fermeesDe(fichier), fichier).toContain(DESCRIPTION_FIN);
    }
    // Aucun texte ouvert ne redit l’ancienne phrase (ANCIENNES, plus haut), ni ne dit encore « en test ».
    for (const p of TEXTES_DE_L_APPLI.phrases) {
      for (const cas of CAS) {
        const texte = texteOuvert(p, cas);
        if (texte === null) continue;
        expect(ancienne(texte), `${p.nom} (${cas})`).toBeNull();
        expect(texte, `${p.nom} (${cas})`).not.toMatch(/en test|in testing|bientôt|soon/i);
      }
    }
  });

  test('la nouvelle phrase, dans les textes du générateur', () => {
    expect(MARQUE.appli.ouverte, OUVERTE).toBe(false);
    const textes = JSON.parse(lire('generateur/contenu/textes.json'));
    expect(textes.attente.plateformes).toBe(FR_COMPLETE);
    expect(textes.appel.fermee.note).toMatch(/^L’appli tourne déjà en test sur iPhone et Android, et arrive bientôt sur l’App Store et Google Play\./);
    expect(textes.ville.appliFermee).toMatch(/^L’appli, elle, tourne déjà en test sur iPhone et Android, et arrive bientôt/);
    expect(JSON.parse(lire('generateur/contenu/feuille-du-patron.json')).feuille.ouEnEst.fermee).toContain('L’appli tourne déjà en test sur iPhone et Android, bientôt sur les stores');
    expect(JSON.parse(lire('generateur/contenu/en.json')).appli.fermee).toMatch(new RegExp(`^Good to know: the Baromatch app is already in testing on iPhone and Android, and is coming soon to the App Store and Google Play`));
  });

  test('l’ancienne phrase n’est dans aucun fichier publié écrit à la main', () => {
    expect(A_LA_MAIN.length).toBeGreaterThan(100);
    expect(A_LA_MAIN).toContain('index.html');
    expect(A_LA_MAIN).toContain('en/for-bars/index.html');
    expect(A_LA_MAIN).toContain('generateur/contenu/textes.json');
    expect(A_LA_MAIN.some((f) => f.startsWith('regarder-le-match/') || f.startsWith('matchs/'))).toBe(false);
    const trouvees = A_LA_MAIN.map((fichier) => [fichier, ancienne(lire(fichier))]).filter(([, phrase]) => phrase);
    expect(trouvees).toEqual([]);
  });

  for (const [nom, options] of [
    ['le scénario inventé', () => ({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, contenu: contenuDuScenario() })],
    ['la copie des listes publiques', () => ({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, contenu: chargerLeContenu(racine) })],
  ]) {
    test(`le générateur n’écrit plus l’ancienne phrase, et écrit la nouvelle (${nom})`, async () => {
      const site = await construireEnMemoire({ racine, ...options() });
      expect(site.pages.length).toBeGreaterThan(20);
      const trouvees = site.pages.map((p) => [p.chemin, ancienne(p.contenu)]).filter(([, phrase]) => phrase);
      expect(trouvees).toEqual([]);
      expect(MARQUE.appli.ouverte, OUVERTE).toBe(false);
      // Les pages des villes : la liste d’attente et leur question « Baromatch est-il à … ? ».
      const villes = site.pages.filter((p) => /^\/regarder-le-match\/[a-z-]+\/$/.test(p.chemin));
      expect(villes.length).toBeGreaterThanOrEqual(4);
      for (const p of villes) {
        const texte = normaliser(texteVisible(p.contenu));
        expect(texte, p.chemin).toContain(FR_COMPLETE);
        expect(texte, p.chemin).toContain('L’appli, elle, tourne déjà en test sur iPhone et Android');
      }
      // Les pages en anglais qui parlent de l’appli.
      const anglaises = site.pages.filter((p) => p.chemin.startsWith('/en/') && p.contenu.includes('Good to know: the Baromatch app'));
      expect(anglaises.length).toBeGreaterThan(0);
      for (const p of anglaises) expect(normaliser(p.contenu), p.chemin).toContain('Good to know: the Baromatch app is already in testing on iPhone and Android');
    });
  }
});

// La description de marque.json, la carte d’identité, recopiée à la main dans les données de l’organisation et les
// chapôs (décision du propriétaire, 27 novembre 2026) : « En test sur iPhone et Android, bientôt sur les stores. »
// L’ancienne fin, « Sur iPhone et Android, bientôt sur les stores. », se lisait « disponible ».
// À propos la dit, depuis le 22 décembre 2026, en deux endroits de la page (tests/confiance.spec.mjs les recolle) : entière, il n’en
// reste que la copie de ses données structurées ; la fin, elle, est toujours sous son titre.
const DESCRIPTION_FIN = 'En test sur iPhone et Android, bientôt sur les stores.';
const COPIES_DE_LA_DESCRIPTION = {
  'index.html': 1, 'a-propos.html': 1, 'presse.html': 3, 'comment-on-choisit-les-bars.html': 1,
  'trouver-un-bar-qui-diffuse-le-match.html': 2, 'testeurs-android.html': 1, 'llms.txt': 1,
};
const sansBalises = (texte) => normaliser(texte.replace(/&nbsp;/g, ' ').replace(/\\u00a0/gi, ' '));

test('la description de marque.json dit où en est l’appli, et chaque copie écrite à la main la reprend mot pour mot', () => {
  // La fin de la description, celle d’appli.json : aujourd’hui la phrase validée par le propriétaire ; le jour des stores,
  // les stores ouverts (« npm run cadre » la réécrit dans marque.json et dans chaque copie).
  const phrase = TEXTES_DE_L_APPLI.phrases.find((p) => p.nom === 'la fin de la description');
  expect(texteFerme(phrase)).toBe(DESCRIPTION_FIN);
  const fin = texteSelonLEtat(phrase, ETAT);
  if (!ETAT.ouverte) expect(fin).toBe(DESCRIPTION_FIN);
  expect(MARQUE.description.endsWith(` ${fin}`)).toBe(true);
  const description = normaliser(MARQUE.description);
  for (const [fichier, fois] of Object.entries(COPIES_DE_LA_DESCRIPTION)) {
    expect(sansBalises(lire(fichier)).split(description).length - 1, fichier).toBe(fois);
  }
  expect(sansBalises(lire('a-propos.html')).split(fin).length - 1, 'À propos : la fin, dans ses données et sous son titre').toBe(2);
  // L’ancienne fin n’est plus dans aucun fichier publié écrit à la main (les documents gardent l’histoire).
  const anciennes = A_LA_MAIN.filter((fichier) => /(?:^|[.:>"]\s*)Sur\s+iPhone\s+et\s+Android,\s+bientôt\s+sur\s+les\s+stores/u.test(sansBalises(lire(fichier))));
  expect(anciennes).toEqual([]);
});

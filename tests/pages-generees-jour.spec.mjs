// Les pages du générateur, telles qu’elles sont peintes (generateur/gabarits.mjs) : la semaine, un match (avec un bar inventé, et
// sans bar), « Ce soir », l’agenda, un club, une compétition, une ville et la liste des villes, la page d’un bar et son code, les
// affiches, la feuille du patron, la page neutre, les pages en anglais, et les pages telles qu’elles sont sans aucun bar publié (la
// copie enregistrée des listes publiques).
// Une page mise en scène (<body class="carton">, carton.css) a deux moments : la nuit (la table sous la lampe, le premier écran, et
// ses rappels plus bas), puis le jour (la feuille de papier : le crème, le bleu nuit pour le texte). La page neutre est de jour
// d’un bout à l’autre. Partout l’ambre seulement pour l’action, et le pied de page de nuit.
// Mesuré tel qu’il est peint, la nuit comme le jour : chaque texte à 4,5:1 (tests/outils/textes-peints.mjs ; au pixel près, sur le
// bois, le carton et l’encre des affiches, avec tests/outils/pixels-peints.mjs), chaque contour de focus et chaque bord de champ à
// 3:1, chaque survol lisible et visible ; le premier affichage déjà le bon ; le texte à 200 % à 320 px qui reste dans l’écran ; de
// 320 à 1280 px, texte à 100 et 200 %, des cibles de 44 × 44 px et aucun mot coupé en plein mot ; les boutons qui gardent leur
// forme en couleurs forcées ; et CLS 0 sans la police.
import { test, expect } from '@playwright/test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { lireCouleur, luminance, poser, rapport } from './outils/contraste.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { racine } from './outils/environnement.mjs';
import { decrireLesPlusFaibles, lignesTropFaibles, mesurerAuPixel } from './outils/pixels-peints.mjs';
import { CAS_DU_PARTAGE, SANS_LE_SCRIPT, montresAttendus, partageArriveTard } from './outils/partage-tard.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE, construireLeSiteDExemple } from './outils/site-genere.mjs';
import { decrireLesCouples, mesurerLesTextes, textesTropFaibles } from './outils/textes-peints.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { lireLeCadre } from '../generateur/cadre.mjs';
import { pageDeRepli } from '../generateur/refus.mjs';
import { lumiere } from '../generateur/scene.mjs';

// Chaque type de page. site : le scénario inventé (des bars publiés), ou la copie enregistrée (aucun bar publié).
// partage : la page a le bloc « Partager » (et partage.js).
// etat : ce qui amène un second état à mesurer (une case cochée, une autre ville choisie). textes : le moins de textes
// que la mesure doit lire (une mesure qui ne lit presque rien ne prouve rien) ; la page neutre n’en a que quelques-uns.
// jour : la page n’est pas mise en scène (une page refusée) ; toutes les autres le sont.
const cocherLaPremiereCase = (onglet) => onglet.locator('.affiche-case').first().check();
const choisirLA5 = (onglet) => onglet.locator('#patron-a5').check();
const TYPES = [
  { nom: 'la semaine', chemin: '/matchs/' },
  { nom: 'un match avec un bar inventé', chemin: '/matchs/psg-ol-2026-10-25/', partage: true },
  { nom: 'un match sans bar', chemin: '/matchs/lille-lens-2026-10-26/', partage: true },
  { nom: 'ce soir', chemin: '/ce-soir/', partage: true },
  { nom: 'l’agenda', chemin: '/agenda/' },
  { nom: 'un club', chemin: '/matchs/club/psg/' },
  { nom: 'un club hors de la liste', chemin: '/matchs/club/le-havre/' },
  { nom: 'un arrondissement', chemin: '/regarder-le-match/paris/11e/' },
  { nom: 'une compétition', chemin: '/matchs/competition/ligue-1/' },
  { nom: 'une ville', chemin: '/regarder-le-match/paris/', partage: true },
  { nom: 'la liste des villes', chemin: '/regarder-le-match/' },
  { nom: 'la page d’un bar et son code', chemin: '/bar/le-zinc-des-amis-paris-11/', partage: true },
  { nom: 'l’affiche de la semaine', chemin: '/matchs/affiche/', etat: cocherLaPremiereCase },
  { nom: 'l’affiche d’un bar', chemin: '/bar/le-zinc-des-amis-paris-11/affiche/' },
  { nom: 'la feuille du patron', chemin: '/matchs/affiche/pour-le-patron/', etat: choisirLA5 },
  { nom: 'la page neutre', chemin: '/matchs/page-neutre/', textes: 6, jour: true },
  { nom: 'Paris en anglais', chemin: '/en/', partage: true },
  { nom: 'un match en anglais', chemin: '/en/matches/psg-barca-2026-10-24/', partage: true },
  { nom: 'une ligue en anglais', chemin: '/en/premier-league/' },
  { nom: 'sans bar publié, la semaine', chemin: '/matchs/', site: 'sansBar' },
  { nom: 'sans bar publié, un arrondissement', chemin: '/regarder-le-match/paris/11e/', site: 'sansBar' },
  { nom: 'sans bar publié, un match', chemin: '/matchs/psg-barca-2026-10-20/', site: 'sansBar', partage: true },
  { nom: 'sans bar publié, une ville et sa liste d’attente', chemin: '/regarder-le-match/paris/', site: 'sansBar', partage: true, etat: (onglet) => onglet.locator('.attente__ville', { hasText: 'Lyon' }).click() },
];
const LARGEURS = [390, 1280];
// Ce que les mesures laissent de côté : le pied de page (de nuit, le même partout : tests/cadre.spec.mjs) et ce qui n’est pas à
// voir, le piège à robots de la liste.
const NUIT = '.pied, .attente__piege';
// Ce que la mesure des couleurs de fond empilées ne sait pas lire, parce que son fond est une image (le bois de la table, une photo
// de carton, l’encre d’une affiche) : c’est la mesure au pixel qui le juge, sur ce que le navigateur peint.
const SUR_UNE_IMAGE = '.entete, .scene, .nappe, .galet, .belle, .affiche-zone > :not(:has(.affiche), .affiche), svg';
// Chaque ligne de texte à 4,5:1 au moins. Une exception, écrite dans la norme (WCAG 1.4.3) : un grand texte tient 3:1. La norme appelle
// grand un texte de 24 px, ou de 18,66 px en gras (la même règle dans tests/outils/textes-peints.mjs). Elle ne vaut ici que pour les
// deux noms imprimés sur l’affiche d’un match, à l’encre des deux clubs (en 800 ; 23 px sur le mur d’une compétition, au téléphone) ;
// pour tous les clubs, tests/deux-encres.spec.mjs garantit ces 3:1. Partout ailleurs, un grand texte tient 4,5:1 comme les petits.
const SEUIL = (ligne) => (ligne.affiche && (ligne.taille >= 24 || (ligne.taille >= 18.66 && ligne.graisse >= 700)) ? 3 : 4.5);

const NUIT_RGB = 'rgb(10, 11, 16)';
const CREME = 'rgb(250, 247, 241)';
const BLANC_NUIT = 'rgb(247, 247, 249)';
// Un grand titre sur la nuit ou sur le bois : la crème de la lampe (carton.css, depuis le 22 décembre 2026).
const CREME_DE_LA_LAMPE = 'rgb(235, 225, 205)';
// Les deux noms d’un match, sur son affiche : le papier laissé par l’encre.
const PAPIER_DE_L_AFFICHE = 'rgb(246, 238, 221)';
const UN_MATCH = /^\/(?:matchs|en\/matches)\/[a-z0-9-]+-20\d\d-\d\d-\d\d\/$/;
// L’ambre (#FFB13D), plein ou translucide, tel que getComputedStyle l’écrit.
const AMBRE = '^rgba?\\(255, 177, 61(?:, (?!0\\))[\\d.]+)?\\)$';

const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => {
    const { port } = sonde.address();
    sonde.close(() => resoudre(port));
  });
});

const sites = {};
test.beforeAll(async () => {
  // Deux sites à construire : plus que les 30 s d’un crochet ordinaire, sur une machine chargée.
  test.setTimeout(180_000);
  const avecBars = mkdtempSync(path.join(tmpdir(), 'site-jour-'));
  await construireLeSiteDExemple(avecBars);
  // La page neutre (celle qui remplace une page refusée, refus.mjs), écrite à une adresse à elle.
  const neutre = pageDeRepli({ chemin: '/matchs/page-neutre/', type: 'match', cle: 'page-neutre' }, {
    cadre: lireLeCadre(), marque: JSON.parse(readFileSync(path.join(avecBars, 'marque.json'), 'utf8')), avecPresse: existsSync(path.join(avecBars, 'presse.html')),
  });
  mkdirSync(path.join(avecBars, 'matchs', 'page-neutre'), { recursive: true });
  writeFileSync(path.join(avecBars, 'matchs', 'page-neutre', 'index.html'), neutre.contenu);
  const sansBar = mkdtempSync(path.join(tmpdir(), 'site-jour-sans-bar-'));
  await construireLeSiteDExemple(sansBar, { source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, contenu: chargerLeContenu(racine) });
  for (const [cle, dossier] of [['bars', avecBars], ['sansBar', sansBar]]) {
    sites[cle] = { dossier, serveur: await demarrerServeur(await portLibre(), -1, { dossier }) };
  }
});
test.afterAll(async () => {
  for (const { dossier, serveur } of Object.values(sites)) {
    await serveur?.arreter();
    rmSync(dossier, { recursive: true, force: true });
  }
});

const adresseDe = (type) => `${sites[type.site ?? 'bars'].serveur.adresse}${type.chemin}`;
const leType = (chemin, site = 'bars') => TYPES.find((t) => t.chemin === chemin && (t.site ?? 'bars') === site);

// La page ouverte comme un visiteur la voit, au mouvement réduit (une couleur lue est celle de l’état posé), la police
// arrivée ; ses <details> ouverts (le code du badge, les réponses des questions) pour que tout passe à la mesure.
const ouvrir = async (onglet, type, largeur) => {
  await onglet.setViewportSize({ width: largeur, height: 900 });
  await onglet.emulateMedia({ reducedMotion: 'reduce' });
  await onglet.goto(adresseDe(type));
  await onglet.evaluate(() => document.fonts.ready);
  await onglet.evaluate(() => { for (const details of document.querySelectorAll('details')) details.open = true; });
};

// Le fond plein derrière un élément (les fonds translucides empilés jusqu’au premier fond plein), son propre fond compris
// ou non : posé dans chaque page avant ses scripts (addInitScript, que la politique de sécurité de la page n’arrête pas),
// pour les mesures du focus, des bords et des survols.
test.beforeEach(async ({ page: onglet }) => {
  await onglet.addInitScript(() => {
    window.fondPeint = (element, avecLeSien) => {
      const lire = (css) => { const [r, v, b, a = 1] = css.match(/[\d.]+/g).map(Number); return { r, v, b, a }; };
      const couches = [];
      for (let e = avecLeSien ? element : element.parentElement; e; e = e.parentElement) {
        const f = lire(getComputedStyle(e).backgroundColor);
        if (f.a > 0) couches.push(f);
        if (f.a === 1) break;
      }
      const f = couches.reverse().reduce((d, h) => ({ r: h.r * h.a + d.r * (1 - h.a), v: h.v * h.a + d.v * (1 - h.a), b: h.b * h.a + d.b * (1 - h.a) }), { r: 255, v: 255, b: 255 });
      return `rgb(${Math.round(f.r)}, ${Math.round(f.v)}, ${Math.round(f.b)})`;
    };
  });
});
const contraste = (dessus, dessous) => Math.round(rapport(poser(lireCouleur(dessus), lireCouleur(dessous)), lireCouleur(dessous)) * 100) / 100;

// La nuit d’abord, le jour ensuite : la barre du navigateur et le fond suivent le premier écran, le papier est crème, son encre bleu
// nuit, et la page garde les champs et les ascenseurs clairs du jour (color-scheme) ; le pied est de nuit partout.
test.describe('la page posée', () => {
  for (const type of TYPES) {
    test(`${type.nom} : ${type.jour ? 'le jour partout, la barre crème, le titre bleu nuit' : 'la scène de nuit et sa barre, le titre clair, le papier crème et son encre'}, le pied de nuit`, async ({ page: onglet }) => {
      await ouvrir(onglet, type, 390);
      const lu = await onglet.evaluate(() => {
        const papiers = [...document.querySelectorAll('.feuille')].map((f) => `${getComputedStyle(f).backgroundColor}, ${getComputedStyle(f).color}`);
        return {
          classe: document.documentElement.className,
          enScene: document.body.classList.contains('carton'),
          barre: document.querySelector('meta[name="theme-color"]').content,
          fond: getComputedStyle(document.body).backgroundColor,
          titre: getComputedStyle(document.querySelector('h1')).color,
          papier: [...new Set(papiers)],
          pied: getComputedStyle(document.querySelector('.pied')).backgroundColor,
          schema: getComputedStyle(document.documentElement).colorScheme,
        };
      });
      expect(lu).toEqual(type.jour
        ? { classe: 'jour', enScene: false, barre: '#FAF7F1', fond: CREME, titre: NUIT_RGB, papier: [], pied: NUIT_RGB, schema: 'light' }
        : { classe: 'jour', enScene: true, barre: '#0A0B10', fond: NUIT_RGB, titre: UN_MATCH.test(type.chemin) ? PAPIER_DE_L_AFFICHE : CREME_DE_LA_LAMPE, papier: [`${CREME}, ${NUIT_RGB}`], pied: NUIT_RGB, schema: 'light' });
    });
  }
});

// Deux mesures. Les couleurs empilées, sur le papier (elle lit aussi le texte de remplacement des champs) ; et, sur une page mise en
// scène, ce que le navigateur peint derrière chaque ligne, pixel par pixel, d’un bout à l’autre : l’en-tête et le titre sur le bois,
// les mots imprimés sur le carton, les noms sur l’affiche, la nuit entre deux feuilles.
test.describe('le contraste de chaque texte, la nuit comme le jour, mesuré', () => {
  for (const type of TYPES) {
    for (const largeur of LARGEURS) {
      test(`${type.nom}, à ${largeur} px : chaque texte à 4,5:1 au moins${type.etat ? ', au repos et après un choix' : ''}`, async ({ page: onglet }, infos) => {
        test.setTimeout(120_000);
        await ouvrir(onglet, type, largeur);
        const empiles = type.jour ? NUIT : `${NUIT}, ${SUR_UNE_IMAGE}`;
        const mesures = await mesurerLesTextes(onglet, empiles);
        const peintes = type.jour ? [] : await mesurerAuPixel(onglet, NUIT, { grandTexte: 'à l’encre' });
        if (type.etat) {
          await type.etat(onglet);
          mesures.push(...await mesurerLesTextes(onglet, empiles));
        }
        expect(mesures.length).toBeGreaterThan(type.textes ?? 15);
        // Au pixel, plus de lignes encore : le premier écran en plus du papier.
        if (!type.jour) expect(peintes.length).toBeGreaterThan(25);
        infos.annotations.push({ type: 'contraste', description: decrireLesCouples(mesures) });
        infos.annotations.push({ type: 'contraste peint', description: decrireLesPlusFaibles(peintes) });
        expect(textesTropFaibles(mesures)).toEqual([]);
        expect(lignesTropFaibles(peintes, SEUIL)).toEqual([]);
      });
    }
  }

  // « Ce soir » est la page la plus claire du site : une lampe au-dessus du titre, et la lumière du club qui reçoit juste à côté. Le
  // scénario n’y met que Brest, en rouge ; ici, les clubs les plus clairs du registre (un jaune pâle, un jaune d’or, un blanc). Sans la
  // pénombre sous le titre (soir.css), un jaune le laissait à 2,9:1 (22 décembre 2026).
  for (const largeur of [320, 390, 768, 1280]) {
    test(`ce soir, le club le plus clair à côté du titre, à ${largeur} px : le titre et le menu à 4,5:1 au moins`, async ({ page: onglet }) => {
      test.setTimeout(120_000);
      await ouvrir(onglet, leType('/ce-soir/'), largeur);
      await onglet.evaluate(() => { const f = new CSSStyleSheet(); f.replaceSync('main > .feuille, .nappe, .pied { display: none !important; }'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, f]; });
      for (const slug of ['villarreal-cf', 'borussia-dortmund', 'angers-sco']) {
        // Elle prend la place de celle du match ouvert, avec sa classe : soir.css n’allume que celle-là.
        await onglet.evaluate((svg) => { const avant = document.querySelector('.scene__ecrans'); const classe = avant.getAttribute('class'); avant.outerHTML = svg; document.querySelector('.scene__ecrans').setAttribute('class', classe); }, lumiere({ slug }));
        await expect(onglet.locator('.scene__ecrans').first(), 'la lumière du club est allumée').toHaveCSS('opacity', '1');
        const peintes = await mesurerAuPixel(onglet, NUIT, { grandTexte: 'à l’encre' });
        expect(peintes.filter((l) => /regarder|le match ce soir|La semaine/.test(l.quoi)).length, 'le titre et le menu sont mesurés').toBeGreaterThanOrEqual(3);
        expect(lignesTropFaibles(peintes, SEUIL), slug).toEqual([]);
      }
    });
  }
});

// L’ambre marque l’action, rien d’autre : ni un texte, ni un bord, ni un soulignement, ni une case (le contour du focus a son test
// plus bas). Sur le crème, il ne ferait que 1,7:1. Une page mise en scène n’en a qu’un, le bouton de son premier écran
// (.scene__bouton) : sur le papier, l’envoi de la liste d’attente et la ville cochée sont à l’encre. La page neutre n’en a pas.
test.describe('l’ambre seulement pour l’action', () => {
  const ACTIONS = '.scene__bouton';
  for (const type of TYPES) {
    test(`${type.nom} : aucun texte, bord, soulignement ni case en ambre ; un fond ambre seulement sous une action`, async ({ page: onglet }) => {
      await ouvrir(onglet, type, 1280);
      if (type.etat) await type.etat(onglet);
      const ambres = await onglet.evaluate(({ nuit, actions, motif }) => {
        const ambre = (css) => new RegExp(motif).test(css);
        const trouves = [];
        for (const element of document.querySelectorAll('main, main *')) {
          if (element.closest(nuit) || !element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
          const s = getComputedStyle(element);
          const nom = `${element.tagName.toLowerCase()}${typeof element.className === 'string' && element.className ? `.${element.className.split(' ')[0]}` : ''}`;
          const traits = [
            ['texte', s.color],
            ['soulignement', s.textDecorationLine !== 'none' ? s.textDecorationColor : ''],
            ...['Top', 'Right', 'Bottom', 'Left'].map((c) => [`bord ${c}`, s[`border${c}Style`] !== 'none' && parseFloat(s[`border${c}Width`]) > 0 ? s[`border${c}Color`] : '']),
            ['case', element.matches('input[type="checkbox"], input[type="radio"]') ? s.accentColor : ''],
          ];
          for (const [quoi, couleur] of traits) if (ambre(couleur)) trouves.push(`${nom} : ${quoi} ${couleur}`);
          if (ambre(s.backgroundColor) && !element.matches(actions)) trouves.push(`${nom} : fond ${s.backgroundColor}`);
        }
        return [...new Set(trouves)];
      }, { nuit: NUIT, actions: ACTIONS, motif: AMBRE });
      expect(ambres).toEqual([]);
      // Un seul bouton plein ambre par page, celui de la scène ; l’envoi de la liste d’attente est un pavé d’encre.
      const pleins = await onglet.evaluate(() => [...document.querySelectorAll('main a, main button')]
        .filter((e) => e.checkVisibility() && /^rgb\(255, 177, 61\)$/.test(getComputedStyle(e).backgroundColor)).map((e) => e.className));
      expect(pleins).toEqual(type.jour ? [] : ['scene__bouton']);
      for (const b of await onglet.locator('.attente__bouton').all()) {
        expect(await b.evaluate((n) => [getComputedStyle(n).backgroundColor, getComputedStyle(n).color])).toEqual([NUIT_RGB, BLANC_NUIT]);
      }
    });
  }
});

// Ce que peint le focus de l’élément actif : son contour, ou celui de ce qui le montre (la puce d’un bouton radio
// invisible, la pilule du champ d’e-mail), et le fond plein derrière ce contour.
const lireLeFocus = (onglet) => onglet.evaluate(() => {
  const actif = document.activeElement;
  if (!actif || actif === document.body) return null;
  const visible = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const contoure = (e) => { const s = getComputedStyle(e); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0; };
  const candidats = [actif, actif.nextElementSibling, ...(actif.labels ?? []), ...(function* parents() { for (let e = actif.parentElement; e; e = e.parentElement) yield e; }())]
    .filter((e) => e && visible(e) && contoure(e) && (e === actif || e === actif.nextElementSibling || [...(actif.labels ?? [])].includes(e) || e.matches(':has(:focus-visible)')));
  const peint = candidats[0];
  const quoi = `${actif.tagName.toLowerCase()}${actif.className && typeof actif.className === 'string' ? `.${actif.className.split(' ')[0]}` : ''} « ${(actif.textContent || actif.getAttribute('aria-label') || actif.value || '').trim().slice(0, 30)} »`;
  // Une pièce de la ville en carton est un dessin : son contour est un trait clair autour de la place qu’elle laisse, sur la table.
  const place = !peint && actif.closest('svg') && actif.querySelector('.trou');
  if (place && getComputedStyle(place).stroke !== 'none' && parseFloat(getComputedStyle(place).strokeWidth) >= 2 && Number(getComputedStyle(place).opacity) > 0.9) {
    return { quoi, contour: getComputedStyle(place).stroke, fond: window.fondPeint(actif.closest('svg'), false) };
  }
  if (!peint) return { quoi, contour: null };
  return { quoi, contour: getComputedStyle(peint).outlineColor, fond: window.fondPeint(peint, false) };
});

test.describe('le focus au clavier, la nuit comme le jour', () => {
  for (const type of TYPES) {
    for (const largeur of LARGEURS) {
      test(`${type.nom}, à ${largeur} px : chaque arrêt a son contour, qui se détache de ce qui l’entoure à 3:1 au moins`, async ({ page: onglet }) => {
        await ouvrir(onglet, type, largeur);
        const arrets = [];
        for (let i = 0; i < 600; i += 1) {
          await onglet.keyboard.press('Tab');
          const arret = await lireLeFocus(onglet);
          if (!arret || (arrets.length && arret.quoi === arrets[0].quoi)) break;
          arrets.push(arret);
        }
        expect(arrets.length).toBeGreaterThan(10);
        expect(arrets.filter((a) => !a.contour).map((a) => a.quoi), 'un arrêt sans contour').toEqual([]);
        const clairs = arrets.filter((a) => luminance(lireCouleur(a.fond)) > 0.5);
        // Plus de cinq arrêts sur le papier ; chacun de ses liens quand il en a moins (l’affiche d’un bar : quatre).
        const liensDuPapier = type.jour ? Infinity : await onglet.locator('.feuille a[href]:visible:not([tabindex="-1"])').count();
        expect(clairs.length).toBeGreaterThan(Math.min(5, liensDuPapier - 1));
        // La nuit compte aussi : l’en-tête, le premier écran et le pied (avant, seuls les arrêts sur le clair étaient mesurés).
        if (!type.jour) expect(arrets.length - clairs.length).toBeGreaterThan(5);
        const faibles = arrets.filter((a) => contraste(a.contour, a.fond) < 3).map((a) => `${a.quoi} : ${a.contour} sur ${a.fond}, ${contraste(a.contour, a.fond)}:1`);
        expect([...new Set(faibles)]).toEqual([]);
      });
    }
  }
});

// Le bord d’un champ, d’un choix ou d’une case, peint sur ce qui l’entoure et sur son propre fond : 3:1 au moins
// (WCAG 1.4.11), au repos et choisi. Le champ de l’e-mail est une ligne pour écrire : c’est son bord du bas (`cote`).
const lireLesBords = (onglet, selecteur, cote = 'Top') => onglet.locator(selecteur).evaluateAll((elements, c) => elements.filter((e) => e.checkVisibility()).map((e) => {
  const s = getComputedStyle(e);
  return { quoi: `${e.tagName.toLowerCase()}.${e.className.split(' ')[0]} « ${e.textContent.trim().slice(0, 20)} »`, largeur: s[`border${c}Style`] === 'none' ? '0px' : s[`border${c}Width`], bord: s[`border${c}Color`], dehors: window.fondPeint(e, false), dedans: window.fondPeint(e, true) };
}), cote);
// Le bord, posé sur le propre fond de l’élément (il est peint dessus), contre ce fond et contre ce qui l’entoure.
const bordsTropFaibles = (bords) => bords.map((b) => {
  const peint = poser(lireCouleur(b.bord), lireCouleur(b.dedans));
  const avec = (fond) => Math.round(rapport(peint, lireCouleur(fond)) * 100) / 100;
  return { ...b, rapport: Math.min(avec(b.dehors), avec(b.dedans)) };
})
  .filter((b) => b.largeur === '0px' || b.rapport < 3).map((b) => `${b.quoi} : bord ${b.bord} (${b.largeur}) entre ${b.dehors} et ${b.dedans}, ${b.rapport}:1`);
// Une case ou un bouton radio, au repos et coché, sur la feuille blanche ou le fond qui l’entoure : la couleur que le système lui donne
// (accent-color), ou, quand la page le dessine elle-même (appearance: none), son bord tel qu’il est peint, de 2 px au moins.
const casesTropFaibles = (onglet, selecteur) => onglet.locator(selecteur).evaluateAll((cases) => cases.map((c) => {
  const s = getComputedStyle(c);
  const dessinee = s.appearance === 'none';
  return { quoi: c.id || c.className, couleur: dessinee ? s.borderTopColor : s.accentColor, trait: dessinee && s.borderTopStyle !== 'solid' ? 0 : dessinee ? parseFloat(s.borderTopWidth) : 2, fond: window.fondPeint(c, false) };
})).then((cases) => cases.filter((c) => c.couleur === 'auto' || c.trait < 2 || contraste(c.couleur, c.fond) < 3).map((c) => `${c.quoi} : ${c.couleur}, ${c.trait} px, sur ${c.fond}`));

test.describe('les bords des champs et des choix', () => {
  for (const largeur of LARGEURS) {
    test(`la liste d’attente d’une ville, à ${largeur} px : la ligne où l’on écrit (au repos et quand on y est), les villes (au repos et choisie)`, async ({ page: onglet }) => {
      await ouvrir(onglet, leType('/regarder-le-match/paris/', 'sansBar'), largeur);
      const bords = [...await lireLesBords(onglet, '.attente__champ', 'Bottom'), ...await lireLesBords(onglet, '.attente__ville span')];
      expect(bords.length).toBe(6);
      await onglet.locator('#attente-mail').focus();
      bords.push(...await lireLesBords(onglet, '.attente__champ', 'Bottom'));
      expect(bordsTropFaibles(bords)).toEqual([]);
      // La ville choisie se distingue des autres autrement que par une couleur : son bord est deux fois plus épais.
      const epaisseurs = await onglet.locator('.attente__ville').evaluateAll((villes) => villes.map((v) => {
        const s = getComputedStyle(v.querySelector('span'));
        return { choisie: v.querySelector('input').checked, trait: parseFloat(s.borderTopWidth) + (/inset/.test(s.boxShadow) ? parseFloat(s.boxShadow.match(/([\d.]+)px inset/)[1]) : 0) };
      }));
      const [choisie, ...reste] = [...epaisseurs].sort((x, y) => Number(y.choisie) - Number(x.choisie));
      expect(choisie.choisie).toBe(true);
      expect(Math.min(choisie.trait / reste[0].trait, choisie.trait)).toBeGreaterThanOrEqual(1.9);
    });
  }

  for (const chemin of ['/matchs/affiche/', '/bar/le-zinc-des-amis-paris-11/affiche/', '/matchs/affiche/pour-le-patron/']) {
    test(`${chemin} : le choix du papier (au repos et choisi) et chaque case cochée à 3:1 au moins`, async ({ page: onglet }) => {
      await ouvrir(onglet, { chemin }, 1280);
      expect(bordsTropFaibles(await lireLesBords(onglet, '.affiche-format__choix'))).toEqual([]);
      expect(await casesTropFaibles(onglet, '.affiche-format input, .affiche-case')).toEqual([]);
    });
  }

  // Sur le papier, un geste n’est plus une boîte : c’est une ligne réglée, avec son chevron au bout, ou un mot souligné. Ce qui le
  // fait reconnaître (le trait souligné, le chevron et le filet au-dessus de lui) se voit à 3:1 au moins, comme le bord d’un champ.
  test('un match : chaque geste du papier (partager, agenda, patron) se reconnaît à un trait de 3:1 au moins', async ({ page: onglet }) => {
    await ouvrir(onglet, { chemin: '/matchs/lille-lens-2026-10-26/' }, 1280);
    const traits = await onglet.locator('.partage__bouton, .regarder-agenda__bouton, .patron a, .patron button').evaluateAll((elements) => elements.filter((e) => e.checkVisibility()).map((e) => {
      const s = getComputedStyle(e);
      const chevron = getComputedStyle(e, '::after');
      const fond = window.fondPeint(e, true);
      const vus = [];
      if (s.textDecorationLine === 'underline') vus.push(['souligné', s.textDecorationColor]);
      if (chevron.content !== 'none' && parseFloat(chevron.borderTopWidth) >= 1.5) vus.push(['chevron', chevron.borderTopColor]);
      return { quoi: e.textContent.trim().slice(0, 40), vus, fond };
    }));
    expect(traits.length).toBeGreaterThan(5);
    expect(traits.filter((t) => !t.vus.length).map((t) => t.quoi), 'un geste sans trait').toEqual([]);
    expect(traits.flatMap((t) => t.vus.filter(([, couleur]) => contraste(couleur, t.fond) < 3).map(([quoi, couleur]) => `${t.quoi} : ${quoi} ${couleur} sur ${t.fond}`))).toEqual([]);
    // Et le filet au-dessus de chaque groupe de gestes.
    const filets = [...await lireLesBords(onglet, '.partage'), ...await lireLesBords(onglet, '.regarder-agenda'), ...await lireLesBords(onglet, '.patron a, .patron button')];
    expect(filets.length).toBeGreaterThan(3);
    expect(bordsTropFaibles(filets)).toEqual([]);
  });

  test('la page d’un bar : la boîte du code du badge, son bord et son texte', async ({ page: onglet }) => {
    await ouvrir(onglet, { chemin: '/bar/le-zinc-des-amis-paris-11/' }, 390);
    expect(bordsTropFaibles(await lireLesBords(onglet, '.regarder-badge__code'))).toEqual([]);
  });
});

// Chaque bouton et chaque lien survolé : son texte reste à 4,5:1 sur le fond survolé ; un bouton (une capsule) montre
// le survol par son fond ou sa couleur, sans devenir blanc sur blanc.
const SURVOLS = [
  { chemin: '/matchs/lille-lens-2026-10-26/', boutons: ['.scene__bouton', '.patron a', '.patron button', '.partage__bouton:visible', '.regarder-agenda__bouton', '.regarder-agenda__clubs a', '.attente__bouton'], liens: ['.attente__note a', '.regarder-fil a', '.sommaire a'] },
  { chemin: '/matchs/psg-ol-2026-10-25/', liens: ['.regarder-carte__nom a', '.regarder-ville a', '.regarder-langue a', '.regarder-compte a', '.sommaire a'] },
  { chemin: '/ce-soir/', boutons: ['.scene__bouton', '.attente__bouton'], liens: ['.regarder-carte__nom a', '.villes a', 'a.pile'] },
  { chemin: '/matchs/', boutons: ['.scene__bouton'], liens: ['a.pile', 'a.rang', '.nappe a'] },
  { chemin: '/agenda/', boutons: ['.scene__bouton', '.regarder-agenda__bouton'], liens: ['.geste', '.sommaire a'], resumes: ['.regarder-agenda__adresse summary'] },
  { chemin: '/regarder-le-match/paris/', boutons: ['.scene__bouton', '.attente__bouton'], liens: ['.regarder-langue a', '.attente__note a', '.sommaire a'], resumes: ['.regarder-faq summary'] },
  { chemin: '/bar/le-zinc-des-amis-paris-11/', boutons: ['.scene__bouton'], liens: ['.sommaire a', '.regarder-carte__nom a'], resumes: ['.regarder-badge summary'] },
  { chemin: '/matchs/club/psg/', boutons: ['.scene__bouton', '.geste'], liens: ['.regarder-carte__suite a', 'a.rang'] },
  { chemin: '/matchs/affiche/', boutons: ['.scene__bouton', '.affiche-format__choix'] },
  { chemin: '/matchs/affiche/pour-le-patron/', boutons: ['.scene__bouton', '.affiche-format__choix'], liens: ['.sommaire a'] },
  { chemin: '/en/', boutons: ['.scene__bouton'], liens: ['.regarder-carte__suite a', '.regarder-langue a', 'a.rang'] },
];
const lireLeSurvol = (locator) => locator.evaluate((e) => {
  const s = getComputedStyle(e);
  return { couleur: s.color, fond: window.fondPeint(e, true), ombre: s.boxShadow, bord: s.borderTopColor, soulignement: `${s.textDecorationLine} ${s.textDecorationColor} ${s.textDecorationThickness}` };
});

test.describe('les survols', () => {
  for (const { chemin, boutons = [], liens = [], resumes = [] } of SURVOLS) {
    test(`${chemin} : chaque survol se lit à 4,5:1${boutons.length ? ', et chaque bouton le montre' : ''}`, async ({ page: onglet }) => {
      await ouvrir(onglet, { chemin }, 1280);
      const problemes = [];
      for (const selecteur of [...boutons, ...liens, ...resumes]) {
        const element = onglet.locator(selecteur).first();
        await expect(element, selecteur).toBeVisible();
        await onglet.mouse.move(0, 0);
        const repos = await lireLeSurvol(element);
        await element.hover();
        const survol = await lireLeSurvol(element);
        const r = contraste(survol.couleur, survol.fond);
        if (r < 4.5) problemes.push(`${selecteur} survolé : ${survol.couleur} sur ${survol.fond}, ${r}:1`);
        if (boutons.includes(selecteur) && JSON.stringify(repos) === JSON.stringify(survol)) problemes.push(`${selecteur} : rien ne change au survol (${repos.fond})`);
      }
      expect(problemes).toEqual([]);
    });
  }
});

// Le premier affichage est déjà le bon : les classes sont dans le HTML (jamais posées par un script) et chaque feuille de style
// bloque l’affichage. Toutes les feuilles de la page, sauf la première (styles.css), arrivent ici en retard (400 ms) : la première
// image que le navigateur peint (le premier requestAnimationFrame où le titre existe) a déjà son fond (la nuit de la scène, ou le
// crème d’une page de jour), son titre et son papier.
test.describe('le premier affichage', () => {
  // Ce qui porte le papier d’une page : sa feuille ; sur une page de jour, la première carte blanche.
  const PAPIER = '.feuille, body:not(.carton) :is(.affiche, .regarder-badge)';
  const noterLaPremiereImage = (onglet) => onglet.addInitScript((selecteur) => {
    const lire = () => {
      const titre = document.querySelector('h1');
      if (!titre) { requestAnimationFrame(lire); return; }
      const papier = document.querySelector(selecteur);
      window.premiereImage = {
        fond: getComputedStyle(document.body).backgroundColor,
        titre: getComputedStyle(titre).color,
        papier: papier ? getComputedStyle(papier).backgroundColor : null,
      };
    };
    requestAnimationFrame(lire);
  }, PAPIER);

  // Le témoin : une feuille qui ne bloque pas l’affichage et arrive en retard ; la première image n’a pas encore son fond.
  test('témoin : la première image peinte est lue avant une feuille de style qui arrive en retard sans bloquer', async ({ page: onglet }) => {
    await noterLaPremiereImage(onglet);
    await onglet.route('http://temoin.test/', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="stylesheet" href="/lente.css" media="print" onload="this.media=\'all\'"><h1>Un titre</h1>' }));
    await onglet.route('http://temoin.test/lente.css', async (route) => {
      await new Promise((r) => { setTimeout(r, 400); });
      await route.fulfill({ contentType: 'text/css', body: 'body { background: #FAF7F1; }' });
    });
    await onglet.goto('http://temoin.test/');
    await onglet.waitForFunction(() => window.premiereImage);
    await expect.poll(() => onglet.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(CREME);
    expect(await onglet.evaluate(() => window.premiereImage.fond)).not.toBe(CREME);
  });

  for (const type of TYPES) {
    test(`${type.nom} : la première image peinte est déjà la bonne`, async ({ page: onglet }) => {
      let retenues = 0;
      await onglet.route(/\/(?!styles\.css)[a-z-]+\.css$/, async (route) => {
        retenues += 1;
        await new Promise((r) => { setTimeout(r, 400); });
        await route.continue();
      });
      await noterLaPremiereImage(onglet);
      await onglet.setViewportSize({ width: 390, height: 900 });
      await onglet.goto(adresseDe(type));
      await onglet.waitForFunction(() => window.premiereImage);
      const premiere = await onglet.evaluate(() => window.premiereImage);
      const papier = await onglet.evaluate((selecteur) => { const p = document.querySelector(selecteur); return p ? getComputedStyle(p).backgroundColor : null; }, PAPIER);
      expect(retenues, 'les feuilles de la page arrivées en retard').toBeGreaterThan(0);
      if (type.jour && papier) expect(papier).toBe('rgb(255, 255, 255)');
      expect(premiere).toEqual(type.jour
        ? { fond: CREME, titre: NUIT_RGB, papier }
        : { fond: NUIT_RGB, titre: UN_MATCH.test(type.chemin) ? PAPIER_DE_L_AFFICHE : CREME_DE_LA_LAMPE, papier: CREME });
    });
  }
});

// Le texte agrandi à 200 % (la méthode de texte-agrandi.spec.mjs) sur un écran de 320 px : rien ne sort de l’écran, à gauche comme à
// droite, la page ne défile pas de côté, et aucun texte n’est coupé par son cadre. Se mesurent : chaque mot, chaque cible, chaque bloc
// qui se voit (un fond, un bord), chaque image qui dit quelque chose. Un dessin peut être plus grand que le cadre qui le coupe (l’encre
// d’une affiche, la Seine d’un plan) ou que l’écran (Paris en carton, la devanture d’un bar) : ses mots et ses liens, eux, y restent.
test.describe('le texte à 200 % sur 320 px', () => {
  for (const type of TYPES) {
    test(`${type.nom} : rien ne sort de l’écran, aucun texte n’est coupé`, async ({ page: onglet }) => {
      await ouvrir(onglet, type, 320);
      await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      const lu = await onglet.evaluate(() => {
        const ecran = document.documentElement.clientWidth;
        const main = document.querySelector('main');
        // Le cadre le plus serré qui coupe un élément (overflow), dans la page ; `main` lui-même n’en est pas un : ce qu’il couperait
        // au bord de l’écran est justement ce qu’on cherche.
        const cadreDe = (element) => {
          const cadre = { gauche: -Infinity, droite: Infinity };
          for (let e = element.parentElement; e && e !== main; e = e.parentElement) {
            if (getComputedStyle(e).overflowX === 'visible') continue;
            const r = e.getBoundingClientRect();
            cadre.gauche = Math.max(cadre.gauche, r.left);
            cadre.droite = Math.min(cadre.droite, r.right);
          }
          return cadre;
        };
        const nommer = (n) => `${n.tagName.toLowerCase()}.${String(n.className.baseVal ?? n.className).split(' ')[0]}`;
        const seVoit = (n) => {
          if (n.matches('a, button, summary, input, select, textarea, label, img[alt]:not([alt=""]), [role="img"]')) return true;
          const s = getComputedStyle(n);
          return !/^rgba\(.*, 0\)$/.test(s.backgroundColor) || ['Top', 'Right', 'Bottom', 'Left'].some((c) => s[`border${c}Style`] !== 'none' && parseFloat(s[`border${c}Width`]) > 0);
        };
        const dehors = new Set();
        const coupes = new Set();
        for (const n of document.querySelectorAll('main *')) {
          if (!n.checkVisibility() || n.closest('.visuellement-cache, .attente__piege')) continue;
          const r = n.getBoundingClientRect();
          if (!r.width) continue;
          const cadre = cadreDe(n);
          const [gauche, droite] = [Math.max(r.left, cadre.gauche), Math.min(r.right, cadre.droite)];
          if (seVoit(n) && gauche < droite && (droite > ecran + 0.5 || gauche < -0.5)) dehors.add(`${nommer(n)} (de ${Math.round(gauche)} à ${Math.round(droite)} px)`);
          // Un texte que son cadre coupe (« … », le dernier mot du fil d’une page, est dit en entier par le titre).
          if (getComputedStyle(n).textOverflow === 'ellipsis') continue;
          for (const texte of n.childNodes) {
            if (texte.nodeType !== 3 || !texte.data.trim()) continue;
            const plage = document.createRange();
            plage.selectNodeContents(texte);
            for (const ligne of plage.getClientRects()) {
              if (ligne.width && (ligne.right > Math.min(cadre.droite, ecran) + 1 || ligne.left < Math.max(cadre.gauche, 0) - 1)) coupes.add(`${nommer(n)} « ${texte.data.trim().slice(0, 30)} »`);
            }
          }
        }
        return { defile: document.documentElement.scrollWidth - ecran, dehors: [...dehors], coupes: [...coupes] };
      });
      expect(lu).toEqual({ defile: 0, dehors: [], coupes: [] });
    });
  }
});

// Rien ne bouge au chargement (CLS 0), au téléphone comme sur ordinateur : la vraie page, partage.js compris. Sans la
// police : son remplacement (font-display: swap) a sa propre correction et son propre test, comme sur l’accueil.
test.describe('CLS 0 sans la police', () => {
  const compterLesDecalages = (onglet) => onglet.addInitScript(() => {
    window.decalages = 0;
    new PerformanceObserver((liste) => { for (const e of liste.getEntries()) if (!e.hadRecentInput) window.decalages += e.value; })
      .observe({ type: 'layout-shift', buffered: true });
  });

  // Le témoin : la mesure voit un décalage, une image sans dimensions arrivée en retard qui pousse le texte du dessous.
  test('témoin : la mesure voit un décalage', async ({ page: onglet }) => {
    await compterLesDecalages(onglet);
    await onglet.route('http://temoin.test/', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><p>Au-dessus</p><img src="/lente.png" alt=""><p>Le texte du dessous</p>' }));
    await onglet.route('http://temoin.test/lente.png', async (route) => {
      await new Promise((r) => { setTimeout(r, 500); });
      await route.fulfill({ path: path.join(racine, 'apple-touch-icon.png') });
    });
    await onglet.goto('http://temoin.test/');
    await onglet.waitForLoadState('networkidle');
    expect(await onglet.evaluate(() => window.decalages)).toBeGreaterThan(0);
  });

  for (const type of TYPES) {
    test(`${type.nom} : rien ne bouge au chargement, à 390 et 1280 px`, async ({ page: onglet }) => {
      await onglet.route('**/fonts/bricolage-grotesque.woff2', (route) => route.abort());
      await compterLesDecalages(onglet);
      for (const largeur of LARGEURS) {
        await onglet.setViewportSize({ width: largeur, height: 900 });
        await onglet.goto(adresseDe(type));
        await onglet.waitForLoadState('networkidle');
        expect(await onglet.evaluate(() => window.decalages), `${largeur} px`).toBe(0);
      }
    });
  }

  // partage.js arrivé tard (un réseau lent) : retenu jusqu’à ce que la page ait peint son bloc (tests/outils/partage-tard.mjs),
  // il choisit ensuite ses boutons dans chacun des quatre cas (le bouton « Partager » du téléphone ou non, la copie
  // possible ou non), à 320, 390 et 1280 px, le texte à 100 et à 200 %. Rien ne bouge : ni décalage, ni la hauteur du
  // bloc, ni ce qui le suit ; et ce qui se montre est bien ce que partage.js devait montrer.
  for (const type of TYPES.filter((t) => t.partage)) {
    for (const cas of CAS_DU_PARTAGE) {
      test(`${type.nom}, partage.js en retard, ${cas.nom} : rien ne bouge, à 100 et 200 %`, async ({ browser }) => {
        for (const [largeur, texte] of [[320, 200], [390, 100], [390, 200], [1280, 100]]) {
          expect(await partageArriveTard(browser, adresseDe(type), { largeur, texte, cas }), `${largeur} px, texte à ${texte} %`)
            .toEqual({ decalages: 0, auChargement: 0, bouge: { hauteur: 0, dessous: 0 }, avant: SANS_LE_SCRIPT, apres: montresAttendus(cas) });
        }
      });
    }
  }
});

// ---------- Le rendu mesuré à toutes les tailles : téléphones (320 à 430 px) et ordinateur, texte à 100 et 200 % ----------

const LARGEURS_DU_RENDU = [320, 375, 390, 430, 1280];
const agrandir = (onglet, pourcent) => onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);

// Chaque cible : un lien, un bouton, un résumé dépliable, un champ, ou l’étiquette d’un choix (sa case, son rond, s’ils
// en ont une, ne sont pas la cible). Hors jeu : un lien pris dans une phrase (son parent dit plus que lui, il reste en
// ligne), le lien d’évitement, le piège à robots et le pied de page de nuit (le même partout, tests/cibles-tactiles). Une cible plus
// petite à l’œil compte pour ce que le doigt touche : de son centre, jusqu’où un point mène encore à elle, à gauche, à droite, en haut
// et en bas (un lien étendu à tout son bloc).
// Et l’exception écrite dans la norme (WCAG 2.5.5, « équivalent »), pour trois dessins seulement, une pièce de la ville en carton, un
// jour du calendrier d’un club et un jeton de club : la même adresse est ailleurs sur la page, sur 44 × 44 px (la liste) ; ou le lien
// ne mène qu’à une ligne de la même page (un match du calendrier, dans la liste dessous). Ils font 36 px au moins.
const lireLesCibles = (onglet) => onglet.evaluate(() => [...document.querySelectorAll('a[href], button, summary, input:not([type="hidden"]), select, textarea, label:has(> input)')]
  .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.lien-evitement, .attente__piege, .pied'))
  .filter((e) => !(e.matches('input[type="checkbox"], input[type="radio"]') && e.labels?.length))
  .filter((e) => !(e.tagName === 'A' && getComputedStyle(e).display === 'inline'
    && e.parentElement.textContent.replace(/\s+/g, ' ').trim() !== e.textContent.replace(/\s+/g, ' ').trim()))
  .map((e) => {
    const nom = `${e.tagName.toLowerCase()}.${String(e.className.baseVal ?? e.className).split(' ')[0]} « ${(e.textContent || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 30)} »`;
    const grande = (n) => { const b = n.getBoundingClientRect(); return b.width >= 43.5 && b.height >= 43.5; };
    const r = e.getBoundingClientRect();
    if (grande(e)) return { quoi: nom, largeur: r.width, hauteur: r.height };
    // Le même lien, en grand, ailleurs sur la page.
    const adresse = e.getAttribute('href') ?? '';
    const ailleurs = () => (adresse.startsWith('#') ? Boolean(document.getElementById(adresse.slice(1)))
      : [...document.querySelectorAll('main a[href]')].some((a) => a !== e && !a.closest('svg, .mois, .jeton') && a.getAttribute('href') === adresse && a.checkVisibility() && grande(a)));
    if (e.closest('svg, .mois, .jeton') && (e.closest('svg') || Math.min(r.width, r.height) >= 36) && ailleurs()) return { quoi: nom, largeur: 44, hauteur: 44 };
    // Ce que le doigt touche, de son centre vers les quatre côtés.
    e.scrollIntoView({ block: 'center', behavior: 'instant' });
    const c = e.getBoundingClientRect();
    const [x, y] = [c.left + c.width / 2, c.top + c.height / 2];
    const jusquA = (dx, dy) => { let n = 0; while (n < 44 && e.contains(document.elementFromPoint(x + dx * (n + 1), y + dy * (n + 1)))) n += 1; return n; };
    return { quoi: nom, largeur: Math.max(r.width, jusquA(-1, 0) + jusquA(1, 0)), hauteur: Math.max(r.height, jusquA(0, -1) + jusquA(0, 1)) };
  }));

// Chaque cible se touche du doigt sur 44 × 44 px au moins : un club de deux lettres (« OL ») ou une ville courte
// (« Lille ») comme les autres. Avant, le lien d’un club faisait la largeur de son nom (21 px pour « OL »).
test.describe('les cibles de 44 × 44 px', () => {
  for (const type of TYPES) {
    test(`${type.nom}, à 320 et 1280 px, texte à 100 et 200 % : chaque cible fait 44 × 44 px au moins`, async ({ page: onglet }) => {
      const petites = [];
      for (const largeur of [320, 1280]) {
        await ouvrir(onglet, type, largeur);
        for (const pourcent of [100, 200]) {
          await agrandir(onglet, pourcent);
          const cibles = await lireLesCibles(onglet);
          expect(cibles.length).toBeGreaterThan(5);
          petites.push(...cibles.filter((c) => c.largeur < 43.5 || c.hauteur < 43.5).map((c) => `${largeur} px, ${pourcent} % : ${c.quoi} ${Math.round(c.largeur * 10) / 10} × ${Math.round(c.hauteur * 10) / 10} px`));
        }
      }
      expect([...new Set(petites)]).toEqual([]);
    });
  }
});

// Aucun mot coupé en plein mot : un mot passé à la ligne ne l’est qu’après son trait d’union (« Saint- / Germain »), ou
// dans une adresse (un lien d’agenda, une adresse e-mail, qui n’ont pas d’autre place). Avant, à 320 px et 200 %,
// « Aujourd’hui, » (la semaine), « Baromatch. » (la feuille du patron, l’affiche d’un bar) passaient à la ligne en plein mot ;
// et les noms des lignes de l’affiche de la semaine (« Bres / t », « PS / G »), avant la suite des insignes.
const motsCoupesEnPleinMot = (onglet) => onglet.evaluate(() => {
  const coupes = [];
  const marcheur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
    const parent = n.parentElement;
    if (!parent || !n.data.trim() || parent.closest('script, style, [hidden], .lien-evitement, .attente__piege, .visuellement-cache')) continue;
    if (!parent.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    // Un texte rangé dans une boîte de 1 px (l’heure d’un match, déjà dite par la ligne d’avant) est pour les lecteurs d’écran.
    if (parent.getBoundingClientRect().width <= 1.5) continue;
    for (const mot of n.data.matchAll(/\S+/g)) {
      if (/[@/]|\.[a-z]{2,}/.test(mot[0])) continue;
      let haut = null;
      for (let i = 0; i < mot[0].length; i += 1) {
        const plage = document.createRange();
        plage.setStart(n, mot.index + i);
        plage.setEnd(n, mot.index + i + 1);
        const r = [...plage.getClientRects()].find((x) => x.width > 0);
        if (!r) continue;
        // Une nouvelle ligne descend d’au moins une demi-lettre. Un mot imprimé en arc sur un sous-bock ou penché avec lui
        // (le pied, la carte du coup d’envoi) ne descend que de quelques pixels d’une lettre à l’autre : il n’est pas coupé.
        if (haut !== null && Math.abs(r.top - haut) > Math.max(2, r.height / 2)) {
          if (!/[-‐]$/.test(mot[0].slice(0, i))) coupes.push(`« ${mot[0].slice(0, i)} / ${mot[0].slice(i)} » (${parent.tagName.toLowerCase()}.${String(parent.className).split(' ')[0]})`);
          break;
        }
        haut = r.top;
      }
    }
  }
  return coupes;
});

test.describe('aucun mot coupé en plein mot', () => {
  for (const type of TYPES) {
    test(`${type.nom}, de 320 à 1280 px, texte à 100 et 200 %`, async ({ page: onglet }) => {
      const coupes = [];
      for (const largeur of LARGEURS_DU_RENDU) {
        await ouvrir(onglet, type, largeur);
        for (const pourcent of [100, 200]) {
          await agrandir(onglet, pourcent);
          coupes.push(...(await motsCoupesEnPleinMot(onglet)).map((c) => `${largeur} px, ${pourcent} % : ${c}`));
        }
      }
      expect(coupes).toEqual([]);
    });
  }
});

// Le texte à 200 %, mesuré tel qu’il est peint (tests/outils/pixels-peints.mjs : derrière chaque ligne de texte, chaque
// pixel) : 4,5:1 au moins. La mesure des fonds empilés (plus haut) ne voit pas un bord arrondi qui passe sous un texte :
// avant, les villes de la liste d’attente (« Marseille » à 3,1:1, « Paris » choisie à 1,5:1) et le choix du papier de la
// feuille du patron (1,02:1), passés sur deux lignes, touchaient le bord de leur pilule.
test.describe('le contraste peint, texte à 200 %', () => {
  // Le témoin de la mesure « à l’encre ». L’anneau change ici de 8 niveaux entre la photo du texte et celle où il est caché ; sur
  // la page du 11e, le 22 décembre 2026, son bord en changeait de 7 : la mesure y voyait une lettre, sur un fond gris (4,34:1).
  test('témoin : un anneau tout près d’un grand chiffre n’est pas derrière lui ; un gris qui passe sous ses pieds, si', async ({ page: onglet }) => {
    const mesurer = async (dessous) => {
      await onglet.setContent(`<style>
        body { margin: 40px; background: #FAF7F1; }
        p { position: relative; width: 220px; margin: 0; padding: 42px 0; color: #0A0B10; font: 800 94px/0.8 sans-serif; text-align: center; background: ${dessous}; }
        p::before { content: ""; position: absolute; inset: 20px 30px; box-shadow: 0 0 0 4px color-mix(in srgb, currentColor 3%, #0A0B10); border-radius: 50%; }
      </style><p>11</p>`);
      const [chiffre] = await mesurerAuPixel(onglet, NUIT, { grandTexte: 'à l’encre' });
      return chiffre;
    };
    const seul = await mesurer('none');
    expect(seul.rapport, `${seul.texte} sur ${seul.fond}, au pixel ${seul.ou}`).toBeGreaterThan(17);
    const sousSesPieds = await mesurer('linear-gradient(transparent 60%, #757574 60%)');
    expect(sousSesPieds.rapport, `${sousSesPieds.texte} sur ${sousSesPieds.fond}`).toBeLessThan(4.5);
  });

  for (const type of TYPES) {
    for (const largeur of [375, 390]) {
      test(`${type.nom}, à ${largeur} px : derrière chaque ligne de texte, chaque pixel tient 4,5:1`, async ({ page: onglet }, infos) => {
        test.setTimeout(120_000);
        await ouvrir(onglet, type, largeur);
        await agrandir(onglet, 200);
        const mesures = await mesurerAuPixel(onglet, NUIT, { grandTexte: type.jour ? undefined : 'à l’encre' });
        expect(mesures.length).toBeGreaterThan(type.textes ?? 15);
        infos.annotations.push({ type: 'contraste peint', description: decrireLesPlusFaibles(mesures) });
        expect(lignesTropFaibles(mesures, SEUIL)).toEqual([]);
      });
    }
  }
});

// Ce qui a un bord ou un fond à lui, texte à 200 % : passé sur deux lignes, chaque ligne de texte reste dans la forme de son bord,
// coins arrondis compris. Avant, « Ajouter à mon agenda », « Envoyer sur WhatsApp » et les atouts d’un bar gardaient un arrondi de
// pilule (999 px) : sur deux lignes, le bord coupait le haut et le bas du texte. Ces trois-là sont devenus des lignes réglées, sans
// boîte ; restent le bouton de la scène (la seule pilule), l’envoi de la liste, les villes, l’offre d’un bar et le choix du papier.
const PILULES = '.scene__bouton, .attente__bouton, .attente__ville span, .regarder-offre:not(.regarder-offre--appli), .affiche-format__choix';
const textesQuiTouchentLeBord = (onglet) => onglet.evaluate((selecteur) => {
  const fautes = [];
  let vues = 0;
  for (const pilule of document.querySelectorAll(selecteur)) {
    if (!pilule.getClientRects().length) continue;
    vues += 1;
    const s = getComputedStyle(pilule);
    const b = pilule.getBoundingClientRect();
    const bord = Math.max(parseFloat(s.borderTopWidth), 1);
    const r = Math.min(parseFloat(s.borderTopLeftRadius), b.height / 2, b.width / 2);
    const plage = document.createRange();
    plage.selectNodeContents(pilule);
    for (const ligne of plage.getClientRects()) {
      if (!ligne.width) continue;
      for (const [x, y] of [[ligne.left, ligne.top], [ligne.right, ligne.top], [ligne.left, ligne.bottom], [ligne.right, ligne.bottom]]) {
        // Le centre de l’arrondi le plus proche ; hors des coins, la distance au bord droit.
        const cx = Math.min(Math.max(x, b.left + r), b.right - r);
        const cy = Math.min(Math.max(y, b.top + r), b.bottom - r);
        const dehors = Math.hypot(x - cx, y - cy) - (r - bord);
        if (dehors > 0.5) { fautes.push(`« ${pilule.textContent.trim().slice(0, 28)} » : ${Math.round(dehors)} px sur le bord`); break; }
      }
    }
  }
  return { vues, fautes: [...new Set(fautes)] };
}, PILULES);

test.describe('les boutons, les choix et l’offre d’un bar, texte à 200 %', () => {
  for (const type of TYPES.filter((t) => t.chemin !== '/matchs/page-neutre/')) {
    test(`${type.nom}, à 320 et 390 px : chaque ligne de texte reste dans le bord`, async ({ page: onglet }) => {
      const fautes = [];
      let vues = 0;
      for (const largeur of [320, 390]) {
        await ouvrir(onglet, type, largeur);
        await agrandir(onglet, 200);
        const mesure = await textesQuiTouchentLeBord(onglet);
        vues += mesure.vues;
        fautes.push(...mesure.fautes.map((f) => `${largeur} px, ${f}`));
      }
      expect(vues).toBeGreaterThan(0);
      expect(fautes).toEqual([]);
    });
  }
});

// Le choix du papier, texte à 200 % : passé sur deux lignes, son rond garde 20 × 20 px (avant, serré à 14 px de large).
test('la feuille du patron, à 390 px, texte à 200 % : le rond de chaque choix du papier garde 20 × 20 px', async ({ page: onglet }) => {
  await ouvrir(onglet, TYPES.find((t) => t.chemin === '/matchs/affiche/pour-le-patron/'), 390);
  await agrandir(onglet, 200);
  const ronds = await onglet.locator('.affiche-format input').evaluateAll((liste) => liste.map((r) => [r.getBoundingClientRect().width, r.getBoundingClientRect().height]));
  expect(ronds.length).toBe(2);
  expect(ronds).toEqual([[20, 20], [20, 20]]);
});

// Le choix du papier, texte à 100 % : la pilule d’avant, 44 px de haut, au téléphone comme sur ordinateur (avec 8 px de
// haut et de bas, elle en faisait 45,9 sur ordinateur, où le texte est plus grand).
test('la feuille du patron, texte à 100 % : chaque choix du papier garde 44 px de haut, à 390 et 1280 px', async ({ page: onglet }) => {
  const hauteurs = [];
  for (const largeur of [390, 1280]) {
    await ouvrir(onglet, TYPES.find((t) => t.chemin === '/matchs/affiche/pour-le-patron/'), largeur);
    hauteurs.push(...await onglet.locator('.affiche-format__choix').evaluateAll((liste) => liste.map((c) => Math.round(c.getBoundingClientRect().height * 10) / 10)));
  }
  expect(hauteurs).toEqual([44, 44, 44, 44]);
});

// En couleurs forcées (Windows, contraste élevé), le fond d’un bouton disparaît : le bouton de la scène et l’envoi de la liste
// d’attente gardent un bord, donc leur forme de bouton, sur chaque page qui les a.
test.describe('en couleurs forcées', () => {
  for (const largeur of [390, 1280]) {
    test(`à ${largeur} px : le bouton de la scène et « Me prévenir » gardent un bord`, async ({ page: onglet }) => {
      await onglet.emulateMedia({ forcedColors: 'active' });
      const bords = [];
      for (const type of [leType('/matchs/'), leType('/matchs/psg-ol-2026-10-25/'), leType('/ce-soir/'), leType('/regarder-le-match/paris/', 'sansBar')]) {
        await onglet.setViewportSize({ width: largeur, height: 900 });
        await onglet.goto(adresseDe(type));
        for (const selecteur of ['main .scene__bouton', 'main .attente__bouton']) {
          await expect(onglet.locator(selecteur)).toHaveCount(1);
          bords.push(await onglet.locator(selecteur).evaluate((b, chemin) => {
            const s = getComputedStyle(b);
            return `${chemin} ${b.textContent.trim().slice(0, 24)} : ${s.borderTopStyle} ${parseFloat(s.borderTopWidth) >= 1 ? 'visible' : s.borderTopWidth}`;
          }, type.chemin));
        }
      }
      expect(bords).toHaveLength(8);
      expect(bords.filter((b) => !/ : solid visible$/.test(b))).toEqual([]);
    });
  }

  // Les trois feuilles à imprimer : le bouton « Imprimer » (affiche-table.css), sur ces pages le seul, garde aussi le sien ; et la page
  // de la feuille du patron, blanche sur le bois, garde son contour quand son fond et son ombre disparaissent (avant le 22 décembre
  // 2026, le bouton n’y était plus qu’un mot).
  for (const chemin of ['/matchs/affiche/', '/bar/le-zinc-des-amis-paris-11/affiche/', '/matchs/affiche/pour-le-patron/']) {
    test(`${chemin} : « Imprimer » garde un bord, à 390 et 1280 px`, async ({ page: onglet }) => {
      await onglet.emulateMedia({ forcedColors: 'active' });
      for (const largeur of [390, 1280]) {
        await onglet.setViewportSize({ width: largeur, height: 900 });
        await onglet.goto(adresseDe({ chemin }));
        const traits = (selecteur) => onglet.locator(selecteur).evaluateAll((l) => l.map((e) => { const s = getComputedStyle(e); return [s.borderTopStyle, parseFloat(s.borderTopWidth), s.outlineStyle, parseFloat(s.outlineWidth)]; }));
        expect((await traits('main .scene__bouton')).map((t) => t.slice(0, 2)), `${largeur} px`).toEqual([['solid', 2]]);
        if (chemin.endsWith('/pour-le-patron/')) expect((await traits('.affiche-page')).map((t) => t.slice(2)), `${largeur} px`).toEqual([['solid', 1]]);
      }
    });
  }
});

// Les villes de la liste d’attente, sur le papier (programme.css) : 13 px de côté, un angle de 4 px. Le nom ne touche jamais le bord, à
// 200 % non plus (les lignes de texte elles-mêmes se mesurent plus haut, avec les boutons).
test('les villes de la liste d’attente : 13 px de côté au moins, bien plus que leur angle, à 100 et 200 %', async ({ page: onglet }) => {
  await ouvrir(onglet, leType('/regarder-le-match/paris/', 'sansBar'), 390);
  const cotes = () => onglet.locator('.attente__ville span').evaluateAll((villes) => villes.map((v) => {
    const s = getComputedStyle(v);
    return { cote: Math.min(parseFloat(s.paddingLeft), parseFloat(s.paddingRight)), angle: parseFloat(s.borderTopLeftRadius) };
  }));
  for (const pourcent of [100, 200]) {
    await agrandir(onglet, pourcent);
    const lus = await cotes();
    expect(lus).toHaveLength(5);
    expect(lus.filter((l) => l.cote < 13 || l.cote < l.angle * 2), `texte à ${pourcent} %`).toEqual([]);
  }
});

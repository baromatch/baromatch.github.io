// Les pages du générateur au jour (<html class="jour">, generateur/gabarits.mjs ; leurs règles du jour dans regarder.css et
// affiche.css) : la semaine, un match (avec un bar inventé, et sans bar), « Ce soir », l’agenda, un club, une
// compétition, une ville et la liste des villes, la page d’un bar et son code, les affiches, la feuille du patron, la
// page neutre, les pages en anglais, et les pages telles qu’elles sont sans aucun bar publié (la copie enregistrée des
// listes publiques). Le crème, le bleu nuit pour le texte, l’ambre seulement pour l’action ; le pied de page de nuit.
// Mesuré tel qu’il est peint : chaque texte à 4,5:1 (tests/outils/textes-peints.mjs ; au pixel près, texte à 200 %, avec
// tests/outils/pixels-peints.mjs), chaque contour de focus et chaque bord de champ à 3:1, chaque survol lisible et
// visible ; le premier affichage déjà au jour ; le texte à 200 % à 320 px qui reste dans l’écran ; de 320 à 1280 px,
// texte à 100 et 200 %, des cibles de 44 × 44 px et aucun mot coupé en plein mot ; les boutons qui gardent leur forme
// en couleurs forcées ; et CLS 0 sans la police.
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

// Chaque type de page. site : le scénario inventé (des bars publiés), ou la copie enregistrée (aucun bar publié).
// partage : la page a le bloc « Partager » (et partage.js).
// etat : ce qui amène un second état à mesurer (une case cochée, une autre ville choisie). textes : le moins de textes
// que la mesure doit lire (une mesure qui ne lit presque rien ne prouve rien) ; la page neutre n’en a que quelques-uns.
const cocherLaPremiereCase = (onglet) => onglet.locator('.affiche-case').first().check();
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
  { nom: 'la feuille du patron', chemin: '/matchs/affiche/pour-le-patron/' },
  { nom: 'la page neutre', chemin: '/matchs/page-neutre/', textes: 6 },
  { nom: 'Paris en anglais', chemin: '/en/', partage: true },
  { nom: 'un match en anglais', chemin: '/en/matches/psg-barca-2026-10-24/', partage: true },
  { nom: 'une ligue en anglais', chemin: '/en/premier-league/', partage: true },
  { nom: 'sans bar publié, la semaine', chemin: '/matchs/', site: 'sansBar' },
  { nom: 'sans bar publié, un arrondissement', chemin: '/regarder-le-match/paris/11e/', site: 'sansBar' },
  { nom: 'sans bar publié, un match', chemin: '/matchs/psg-barca-2026-10-20/', site: 'sansBar', partage: true },
  { nom: 'sans bar publié, une ville et sa liste d’attente', chemin: '/regarder-le-match/paris/', site: 'sansBar', partage: true, etat: (onglet) => onglet.locator('.attente__ville', { hasText: 'Lyon' }).click() },
];
const LARGEURS = [390, 1280];
// Les moments de nuit d’une page générée : le pied de page. Et ce qui n’est pas à voir : le piège à robots de la liste.
// Le tableau (tableau.mjs) est de nuit comme le pied : le bandeau du bas, quand il passe devant une de ses lignes, la voisine
// d’un dégradé de papier que la mesure au pixel lirait sous du texte clair. Son texte est mesuré à part, sur le pire halo de chaque
// club (tests/tableau-pages.spec.mjs).
const NUIT = '.nuit, .pied, .attente__piege, .tableau';

const NUIT_RGB = 'rgb(10, 11, 16)';
const CREME = 'rgb(250, 247, 241)';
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

test.describe('le jour posé', () => {
  for (const type of TYPES) {
    test(`${type.nom} : la classe jour, la barre du navigateur crème, le fond crème, le titre bleu nuit, le pied de page de nuit`, async ({ page: onglet }) => {
      await ouvrir(onglet, type, 390);
      const lu = await onglet.evaluate(() => ({
        classe: document.documentElement.className,
        barre: document.querySelector('meta[name="theme-color"]').content,
        fond: getComputedStyle(document.body).backgroundColor,
        titre: getComputedStyle(document.querySelector('h1')).color,
        pied: getComputedStyle(document.querySelector('.pied')).backgroundColor,
        schema: getComputedStyle(document.documentElement).colorScheme,
      }));
      expect(lu).toEqual({ classe: 'jour', barre: '#FAF7F1', fond: CREME, titre: NUIT_RGB, pied: NUIT_RGB, schema: 'light' });
    });
  }
});

test.describe('le contraste de chaque texte sur le clair, mesuré', () => {
  for (const type of TYPES) {
    for (const largeur of LARGEURS) {
      test(`${type.nom}, à ${largeur} px : chaque texte à 4,5:1 au moins${type.etat ? ', au repos et après un choix' : ''}`, async ({ page: onglet }, infos) => {
        await ouvrir(onglet, type, largeur);
        const mesures = await mesurerLesTextes(onglet, NUIT);
        if (type.etat) {
          await type.etat(onglet);
          mesures.push(...await mesurerLesTextes(onglet, NUIT));
        }
        expect(mesures.length).toBeGreaterThan(type.textes ?? 15);
        infos.annotations.push({ type: 'contraste', description: decrireLesCouples(mesures) });
        expect(textesTropFaibles(mesures)).toEqual([]);
      });
    }
  }
});

// L’ambre marque l’action (l’appel des fans, l’envoi de la liste d’attente) et le choix du visiteur (la ville cochée),
// rien d’autre : ni un texte, ni un bord, ni un soulignement, ni une case (le contour du focus a son test plus bas). Sur le
// crème, il ne ferait que 1,7:1.
test.describe('l’ambre seulement pour l’action', () => {
  // « Me prévenir » de la tête (.regarder-quoi__bouton) est l’action du premier écran des pages d’un match, de « Ce soir »,
  // d’un club et d’un arrondissement ; le bouton d’envoi de la liste d’attente y prend le second style (nuit, étiquette
  // blanche). Une page sans ce bouton (une ville, Paris en anglais) n’a que sa liste d’attente : l’ambre est à son envoi.
  const ACTIONS = '.capsule, .regarder-quoi__bouton, .regarder:not(:has(.regarder-quoi__bouton)) .attente__bouton, .attente__ville input:checked + span';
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
      // Un seul bouton plein ambre par page.
      const pleins = await onglet.evaluate(() => [...document.querySelectorAll('main a, main button')]
        .filter((e) => e.checkVisibility() && /^rgb\(255, 177, 61\)$/.test(getComputedStyle(e).backgroundColor)).map((e) => e.className));
      // Les quatre pages à tête commune (match, « Ce soir », club, arrondissement) et le match en anglais ; la semaine, une
      // compétition et une ville gardent leur appel (leur tête n’a pas « Me prévenir »).
      if (/^\/(?:en\/matches\/|matchs\/(?:20|[a-z0-9-]+-20\d\d-\d\d-\d\d\/)|ce-soir\/|matchs\/club\/|regarder-le-match\/paris\/\d)/.test(type.chemin)) expect(pleins.length, pleins.join(' · ')).toBeLessThanOrEqual(1);
      const tete = await onglet.locator('.regarder-quoi__bouton').count();
      for (const b of await onglet.locator('.attente__bouton').all()) {
        const [fond, texte] = await b.evaluate((n) => [getComputedStyle(n).backgroundColor, getComputedStyle(n).color]);
        expect([fond, texte]).toEqual(tete ? ['rgb(10, 11, 16)', 'rgb(247, 247, 249)'] : ['rgb(255, 177, 61)', 'rgb(10, 11, 16)']);
        // L’envoi en ambre : le seul bouton plein de la page.
        if (!tete) expect(pleins, 'un seul bouton plein ambre').toHaveLength(1);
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
  if (!peint) return { quoi, contour: null };
  return { quoi, contour: getComputedStyle(peint).outlineColor, fond: window.fondPeint(peint, false) };
});

test.describe('le focus au clavier sur le clair', () => {
  for (const type of TYPES) {
    for (const largeur of LARGEURS) {
      test(`${type.nom}, à ${largeur} px : chaque arrêt a son contour, et sur le clair il s’en détache à 3:1 au moins`, async ({ page: onglet }) => {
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
        expect(clairs.length).toBeGreaterThan(5);
        const faibles = clairs.filter((a) => contraste(a.contour, a.fond) < 3).map((a) => `${a.quoi} : ${a.contour} sur ${a.fond}, ${contraste(a.contour, a.fond)}:1`);
        expect([...new Set(faibles)]).toEqual([]);
      });
    }
  }
});

// Le bord d’un champ, d’un choix ou d’une case, peint sur ce qui l’entoure et sur son propre fond : 3:1 au moins
// (WCAG 1.4.11), au repos, choisi et, pour la pilule de la liste d’attente, quand on y écrit.
const lireLesBords = (onglet, selecteur) => onglet.locator(selecteur).evaluateAll((elements) => elements.filter((e) => e.checkVisibility()).map((e) => {
  const s = getComputedStyle(e);
  return { quoi: `${e.tagName.toLowerCase()}.${e.className.split(' ')[0]} « ${e.textContent.trim().slice(0, 20)} »`, largeur: s.borderTopWidth, bord: s.borderTopColor, dehors: window.fondPeint(e, false), dedans: window.fondPeint(e, true) };
}));
// Le bord, posé sur le propre fond de l’élément (il est peint dessus), contre ce fond et contre ce qui l’entoure.
const bordsTropFaibles = (bords) => bords.map((b) => {
  const peint = poser(lireCouleur(b.bord), lireCouleur(b.dedans));
  const avec = (fond) => Math.round(rapport(peint, lireCouleur(fond)) * 100) / 100;
  return { ...b, rapport: Math.min(avec(b.dehors), avec(b.dedans)) };
})
  .filter((b) => b.largeur === '0px' || b.rapport < 3).map((b) => `${b.quoi} : bord ${b.bord} (${b.largeur}) entre ${b.dehors} et ${b.dedans}, ${b.rapport}:1`);
// La couleur d’une case ou d’un bouton radio coché (accent-color) sur la feuille blanche ou le fond qui l’entoure.
const casesTropFaibles = (onglet, selecteur) => onglet.locator(selecteur).evaluateAll((cases) => cases
  .map((c) => ({ quoi: c.id || c.className, accent: getComputedStyle(c).accentColor, fond: window.fondPeint(c, false) }))).then((cases) => cases.filter((c) => c.accent === 'auto' || contraste(c.accent, c.fond) < 3).map((c) => `${c.quoi} : ${c.accent} sur ${c.fond}`));

test.describe('les bords des champs et des choix sur le clair', () => {
  for (const largeur of LARGEURS) {
    test(`la liste d’attente d’une ville, à ${largeur} px : le champ, les villes (au repos et choisie), et la pilule quand on y écrit`, async ({ page: onglet }) => {
      await ouvrir(onglet, TYPES.find((t) => t.site === 'sansBar' && t.chemin === '/regarder-le-match/paris/'), largeur);
      const champ = largeur >= 560 ? '.attente__ligne' : '.attente__champ';
      const bords = [...await lireLesBords(onglet, champ), ...await lireLesBords(onglet, '.attente__ville span')];
      expect(bords.length).toBe(6);
      await onglet.locator('#attente-mail').focus();
      bords.push(...await lireLesBords(onglet, champ));
      expect(bordsTropFaibles(bords)).toEqual([]);
    });
  }

  for (const chemin of ['/matchs/affiche/', '/bar/le-zinc-des-amis-paris-11/affiche/', '/matchs/affiche/pour-le-patron/']) {
    test(`${chemin} : le choix du papier (au repos et choisi) et chaque case cochée à 3:1 au moins`, async ({ page: onglet }) => {
      await ouvrir(onglet, { chemin }, 1280);
      expect(bordsTropFaibles(await lireLesBords(onglet, '.affiche-format__choix'))).toEqual([]);
      expect(await casesTropFaibles(onglet, '.affiche-format input, .affiche-case')).toEqual([]);
    });
  }

  // Un bouton en verre n’a que son bord pour se détacher du crème : à 3:1 au moins, comme un champ. Le bouton des bars
  // pro dessine le sien d’une ombre intérieure (box-shadow inset), lue ici comme un bord.
  test('un match : les boutons en verre seuls (partager, agenda, bars pro), leur bord à 3:1 au moins', async ({ page: onglet }) => {
    await ouvrir(onglet, { chemin: '/matchs/lille-lens-2026-10-26/' }, 1280);
    const bords = await lireLesBords(onglet, '.partage__bouton, .regarder-agenda__bouton');
    const pro = await onglet.locator('.regarder-bars-pro__bouton').evaluateAll((elements) => elements.map((e) => {
      const ombre = getComputedStyle(e).boxShadow.match(/(rgba?\([^)]*\))[^,]*\binset\b/);
      return { quoi: 'a.regarder-bars-pro__bouton', largeur: ombre ? '1px' : '0px', bord: ombre?.[1] ?? 'transparent', dehors: window.fondPeint(e, false), dedans: window.fondPeint(e, true) };
    }));
    expect(bords.length).toBeGreaterThan(2);
    expect(pro.length).toBeGreaterThan(0);
    expect(bordsTropFaibles([...bords, ...pro])).toEqual([]);
  });

  test('la page d’un bar : la boîte du code du badge, son bord et son texte', async ({ page: onglet }) => {
    await ouvrir(onglet, { chemin: '/bar/le-zinc-des-amis-paris-11/' }, 390);
    expect(bordsTropFaibles(await lireLesBords(onglet, '.regarder-badge__code'))).toEqual([]);
  });
});

// Chaque bouton et chaque lien survolé : son texte reste à 4,5:1 sur le fond survolé ; un bouton (une capsule) montre
// le survol par son fond ou sa couleur, sans devenir blanc sur blanc.
const SURVOLS = [
  { chemin: '/matchs/lille-lens-2026-10-26/', boutons: ['.regarder-bars-pro__bouton', '.partage__bouton:visible', '.regarder-agenda__bouton', '.regarder-agenda__clubs a', '.attente__bouton'], liens: ['.attente__note a', '.regarder-fil a', '.regarder-suite a'] },
  { chemin: '/matchs/psg-ol-2026-10-25/', liens: ['.regarder-carte__nom a', '.regarder-ville a', '.regarder-langue a', '.regarder-compte a'] },
  { chemin: '/ce-soir/', liens: ['.regarder-soir__match a', '.regarder-carte__nom a', '.regarder-suite a'] },
  { chemin: '/agenda/', boutons: ['.regarder-agenda__bouton'], liens: ['.regarder-retour a'], resumes: ['.regarder-agenda__adresse summary'] },
  { chemin: '/regarder-le-match/paris/', boutons: ['.attente__bouton'], liens: ['.regarder-langue a', '.attente__note a'], resumes: ['.regarder-faq summary'] },
  { chemin: '/bar/le-zinc-des-amis-paris-11/', liens: ['.regarder-suite a'], resumes: ['.regarder-badge summary'] },
  { chemin: '/matchs/club/psg/', liens: ['.regarder-carte__suite a', '.regarder-matchs a'] },
  { chemin: '/matchs/affiche/', boutons: ['.affiche-format__choix'] },
  { chemin: '/en/', liens: ['.regarder-carte__suite a', '.regarder-langue a'] },
];
const lireLeSurvol = (locator) => locator.evaluate((e) => {
  const s = getComputedStyle(e);
  return { couleur: s.color, fond: window.fondPeint(e, true), ombre: s.boxShadow, bord: s.borderTopColor, soulignement: `${s.textDecorationLine} ${s.textDecorationColor}` };
});

test.describe('les survols sur le clair', () => {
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

// Le premier affichage est déjà le jour : la classe est dans le HTML (jamais posée par un script) et chaque feuille de
// style bloque l’affichage. Les feuilles des pages générées arrivent ici en retard (400 ms) : la première image que le
// navigateur peint (le premier requestAnimationFrame où le titre existe) a déjà le crème, le bleu nuit et les cartes
// blanches.
test.describe('le premier affichage', () => {
  const noterLaPremiereImage = (onglet) => onglet.addInitScript(() => {
    const lire = () => {
      const titre = document.querySelector('h1');
      if (!titre) { requestAnimationFrame(lire); return; }
      const carte = document.querySelector('.regarder-carte, .regarder-bars-pro, .regarder-ce-soir, .affiche, .regarder-badge');
      window.premiereImage = {
        fond: getComputedStyle(document.body).backgroundColor,
        titre: getComputedStyle(titre).color,
        carte: carte ? getComputedStyle(carte).backgroundColor : null,
      };
    };
    requestAnimationFrame(lire);
  });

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
    test(`${type.nom} : la première image peinte est déjà au jour`, async ({ page: onglet }) => {
      await onglet.route(/\/(regarder|affiche)\.css$/, async (route) => {
        await new Promise((r) => { setTimeout(r, 400); });
        await route.continue();
      });
      await noterLaPremiereImage(onglet);
      await onglet.setViewportSize({ width: 390, height: 900 });
      await onglet.goto(adresseDe(type));
      await onglet.waitForFunction(() => window.premiereImage);
      const premiere = await onglet.evaluate(() => window.premiereImage);
      const finale = await onglet.evaluate(() => {
        const carte = document.querySelector('.regarder-carte, .regarder-bars-pro, .regarder-ce-soir, .affiche, .regarder-badge');
        return carte ? getComputedStyle(carte).backgroundColor : null;
      });
      expect(premiere).toEqual({ fond: CREME, titre: NUIT_RGB, carte: finale });
      if (finale) expect(finale).toBe('rgb(255, 255, 255)');
    });
  }
});

// Le texte agrandi à 200 % (la méthode de texte-agrandi.spec.mjs) sur un écran de 320 px : rien ne sort de l’écran, la
// page ne défile pas de côté.
test.describe('le texte à 200 % sur 320 px', () => {
  for (const type of TYPES) {
    test(`${type.nom} : rien ne sort de l’écran`, async ({ page: onglet }) => {
      await ouvrir(onglet, type, 320);
      await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      const lu = await onglet.evaluate(() => {
        const ecran = document.documentElement.clientWidth;
        const dehors = [...document.querySelectorAll('main *')]
          .filter((n) => n.checkVisibility() && n.getBoundingClientRect().width > 0 && n.getBoundingClientRect().right > ecran + 0.5 && !n.closest('.visuellement-cache, .attente__piege') && !(n.closest('.plan__svg, .reperage svg, .lueur') && !n.matches('.plan__svg, .reperage svg, .lueur')))
          // (Le dessin du plan est coupé par son cadre : la Seine sort exprès de son viewBox ; le <svg> du repérage lui-même, lui, reste compté.)
          .map((n) => `${n.tagName.toLowerCase()}.${typeof n.className === 'string' ? n.className.split(' ')[0] : ''} (${Math.round(n.getBoundingClientRect().right)} px)`);
        return { defile: document.documentElement.scrollWidth - ecran, dehors: [...new Set(dehors)] };
      });
      expect(lu).toEqual({ defile: 0, dehors: [] });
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
            .toEqual({ decalages: 0, bouge: { hauteur: 0, dessous: 0 }, avant: SANS_LE_SCRIPT, apres: montresAttendus(cas) });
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
// ligne), le lien d’évitement, le piège à robots et le pied de page de nuit (le même partout, tests/cibles-tactiles).
const lireLesCibles = (onglet) => onglet.evaluate(() => [...document.querySelectorAll('a[href], button, summary, input:not([type="hidden"]), select, textarea, label:has(> input)')]
  .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.lien-evitement, .attente__piege, .pied'))
  .filter((e) => !(e.matches('input[type="checkbox"], input[type="radio"]') && e.labels?.length))
  .filter((e) => !(e.tagName === 'A' && getComputedStyle(e).display === 'inline'
    && e.parentElement.textContent.replace(/\s+/g, ' ').trim() !== e.textContent.replace(/\s+/g, ' ').trim()))
  .map((e) => { const r = e.getBoundingClientRect(); return { quoi: `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} « ${(e.textContent || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 30)} »`, largeur: r.width, hauteur: r.height }; }));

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
  for (const type of TYPES) {
    for (const largeur of [375, 390]) {
      test(`${type.nom}, à ${largeur} px : derrière chaque ligne de texte, chaque pixel tient 4,5:1`, async ({ page: onglet }, infos) => {
        test.setTimeout(120_000);
        await ouvrir(onglet, type, largeur);
        await agrandir(onglet, 200);
        const mesures = await mesurerAuPixel(onglet, NUIT);
        expect(mesures.length).toBeGreaterThan(type.textes ?? 15);
        infos.annotations.push({ type: 'contraste peint', description: decrireLesPlusFaibles(mesures) });
        expect(lignesTropFaibles(mesures)).toEqual([]);
      });
    }
  }
});

// Les pilules en verre, texte à 200 % : passé sur deux lignes, chaque ligne de texte reste dans la forme de son bord, coins
// arrondis compris. Avant, « Ajouter à mon agenda », « Envoyer sur WhatsApp » et les atouts d’un bar (« Les deux camps
// bienvenus ») gardaient un arrondi de pilule (999 px) : sur deux lignes, le bord coupait le haut et le bas du texte.
const PILULES = '.partage__bouton, .regarder-agenda__bouton, .regarder-atouts li, .regarder-bars-pro__bouton, .affiche-format__choix';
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

test.describe('les pilules en verre, texte à 200 %', () => {
  for (const type of TYPES.filter((t) => t.partage || /affiche|bar/.test(t.chemin))) {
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

// En couleurs forcées (Windows, contraste élevé), le fond d’un bouton disparaît : l’appel ambre et « Me prévenir » gardent
// un bord, donc leur forme de bouton, comme « Proposer mon bar » (tests/pages-generees.spec.mjs).
test.describe('en couleurs forcées', () => {
  for (const largeur of [390, 1280]) {
    test(`à ${largeur} px : l’appel des fans et « Me prévenir » gardent un bord`, async ({ page: onglet }) => {
      await onglet.emulateMedia({ forcedColors: 'active' });
      const bords = [];
      // L’appel ambre de la semaine (le lien vers la liste de l’accueil) ; « Me prévenir », la liste d’attente sur la page
      // d’un match (tests/attente-sur-place.spec.mjs) et sur celle d’une ville sans bar.
      for (const [type, selecteur] of [[TYPES.find((t) => t.nom === 'la semaine'), 'main .regarder-appel .capsule'], [TYPES.find((t) => t.nom === 'un match avec un bar inventé'), 'main .attente__bouton'], [TYPES.find((t) => t.site === 'sansBar' && t.chemin === '/regarder-le-match/paris/'), 'main .attente__bouton']]) {
        await onglet.setViewportSize({ width: largeur, height: 900 });
        await onglet.goto(adresseDe(type));
        await expect(onglet.locator(selecteur)).toHaveCount(1);
        bords.push(await onglet.locator(selecteur).evaluate((b) => {
          const s = getComputedStyle(b);
          return `${b.textContent.trim().slice(0, 24)} : ${s.borderTopStyle} ${parseFloat(s.borderTopWidth) >= 1 ? 'visible' : s.borderTopWidth}`;
        }));
      }
      expect(bords.filter((b) => !/ : solid visible$/.test(b))).toEqual([]);
    });
  }
});

// Les villes de la liste d’attente (styles.css, comme sur l’accueil) : 8 px de côté à 100 %, comme avant ; plus quand le
// texte grandit, pour que le bord arrondi ne touche pas le nom (16 px à 200 %).
test('les villes de la liste d’attente : 8 px de côté à 100 %, 16 px à 200 %', async ({ page: onglet }) => {
  await ouvrir(onglet, TYPES.find((t) => t.site === 'sansBar' && t.chemin === '/regarder-le-match/paris/'), 390);
  const cotes = () => onglet.locator('.attente__ville span').evaluateAll((villes) => [...new Set(villes.map((v) => getComputedStyle(v).paddingLeft))]);
  expect(await cotes()).toEqual(['8px']);
  await agrandir(onglet, 200);
  expect((await cotes()).map((c) => Math.round(parseFloat(c)))).toEqual([16]);
});

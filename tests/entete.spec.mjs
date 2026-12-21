// L’en-tête de chaque page, la navigation « les matchs d’abord » : le logo (120 px au moins, le minimum de la marque),
// « Préviens-moi » sur les pages qui le portent (tests/cadre.spec.mjs dit lesquelles), puis les quatre entrées dans cet
// ordre (« Ce soir » et « La semaine » en paire, « Pour les bars », « À propos »), sans chiffre : c’est aussi l’ordre du
// clavier. De 320 à 1280 px, chaque lien se voit en entier dans l’écran et se touche du doigt (WCAG 2.2, 2.5.8 : 24 ×
// 24 px au moins ; on vise 44 px, notre minimum, dans les deux sens), aucun n’en recouvre un autre, et la page ne
// défile pas de côté. À l’arrivée, les entrées sont un rang sous le logo, dans la page : deux rangs de deux sous 22,5 em
// (360 px), un seul au téléphone (360 à 719 px), et une seule ligne avec le logo dès 60 em (960 px), qui ne suit pas la
// page. Au téléphone debout, le rang devient le bandeau du bas une fois sorti de l’écran par le haut, sans rien déplacer
// (tests/bandeau-du-bas.spec.mjs vérifie qu’il ne cache rien). Avec un texte agrandi (125, 150, 200 %), tout passe à la
// ligne au lieu de déborder. La police est attendue avant chaque mesure ; avec la police de secours (Bricolage pas
// encore arrivée), le rang du téléphone tient aussi sur une ligne, dans sa place.
import { test, expect } from '@playwright/test';
import { couperLAPI } from './outils/invitation.mjs';
import { PAGES } from './outils/pages.mjs';

const LARGEURS = [320, 340, 352, 359, 360, 375, 390, 412, 600, 719, 720, 768, 1024, 1280];
const TEXTES_AGRANDIS = [125, 150, 200];
const CIBLE = 44;
const LOGO_MINIMUM = 120;
const MENU = [['/ce-soir/', 'Ce soir'], ['/matchs/', 'La semaine'], ['/pour-les-bars.html', 'Pour les bars'], ['/a-propos.html', 'À propos']];
// Les pages en anglais ont leur menu en anglais, quatre pages en anglais (22 décembre 2026).
const MENU_EN = [['/en/', 'Matches'], ['/en/premier-league/', 'Premier League'], ['/en/champions-league/', 'Champions League'], ['/en/for-bars/', 'For bars']];
const ACTION = ['/#attente', 'Me prévenir quand Baromatch arrive'];
// Les pages sans « Préviens-moi » dans l’en-tête : « Pour les bars » (son action est
// « Proposer mon bar »), les pages légales, la page introuvable et le lien de tablée qu’elle sert.
const SANS_ACTION = new Set(['/pour-les-bars.html', '/en/for-bars/', '/mentions-legales.html', '/cgu.html', '/confidentialite.html', '/supprimer-mon-compte.html', '/404.html', '/t/abcdefghjkmn']);

const ouvrir = async (onglet, chemin, largeur, hauteur = 800) => {
  await couperLAPI(onglet);
  await onglet.setViewportSize({ width: largeur, height: hauteur });
  await onglet.goto(chemin);
  await onglet.evaluate(() => document.fonts.ready);
};

// Ce que l’en-tête montre : une boîte par lien (le logo, « Préviens-moi », les entrées du menu), la place du menu, et
// le défilement de côté (de l’en-tête, puis de la page).
const lireLEntete = (onglet) => onglet.evaluate(() => {
  const entete = document.querySelector('.entete');
  const boite = (a) => {
    const r = a.getBoundingClientRect();
    return {
      nom: a.getAttribute('href'),
      texte: a.textContent.replace(/\s+/g, ' ').trim(),
      affiche: a.getClientRects().length > 0 && getComputedStyle(a).visibility !== 'hidden',
      gauche: r.left, droite: r.right, haut: r.top, bas: r.bottom, largeur: r.width, hauteur: r.height,
    };
  };
  const liste = document.querySelector('.menu__liste');
  return {
    enteteDefile: entete.scrollWidth > entete.clientWidth,
    pageDefile: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    logo: entete.querySelector('.entete__logo svg').getBoundingClientRect().width,
    liens: [...entete.querySelectorAll('a')].map(boite),
    position: getComputedStyle(liste).position,
    menu: (({ top, bottom, height }) => ({ haut: top, bas: bottom, hauteur: height }))(liste.getBoundingClientRect()),
    hauteurEcran: innerHeight,
  };
});

const serecouvrent = (a, b) => a.gauche < b.droite - 0.5 && b.gauche < a.droite - 0.5 && a.haut < b.bas - 0.5 && b.haut < a.bas - 0.5;

const verifierLesLiens = (lu, largeur, chemin) => {
  const attendus = chemin.startsWith('/en/') ? [['/en/', ''], ...MENU_EN] : [['/', ''], ...(SANS_ACTION.has(chemin) ? [] : [chemin === '/' ? ['#attente', ACTION[1]] : ACTION]), ...MENU];
  expect(lu.liens.map((l) => [l.nom, l.texte])).toEqual(attendus);
  expect(lu.enteteDefile, 'l’en-tête défile de côté').toBe(false);
  expect(lu.logo, 'largeur du logo').toBeGreaterThanOrEqual(LOGO_MINIMUM);
  for (const lien of lu.liens) {
    expect(lien.affiche, `${lien.nom} : caché`).toBe(true);
    expect(lien.gauche, `${lien.nom} : sort à gauche`).toBeGreaterThanOrEqual(0);
    expect(lien.droite, `${lien.nom} : sort à droite`).toBeLessThanOrEqual(largeur);
    expect(lien.haut, `${lien.nom} : sort en haut`).toBeGreaterThanOrEqual(0);
    expect(lien.largeur, `${lien.nom} : largeur`).toBeGreaterThanOrEqual(CIBLE);
    expect(lien.hauteur, `${lien.nom} : hauteur`).toBeGreaterThanOrEqual(CIBLE);
  }
  for (const [i, a] of lu.liens.entries()) {
    for (const b of lu.liens.slice(i + 1)) expect(serecouvrent(a, b), `${a.nom} et ${b.nom} se recouvrent`).toBe(false);
  }
};

for (const page of PAGES) {
  for (const largeur of LARGEURS) {
    test(`${page.nom} à ${largeur} px : à l’arrivée, le logo, l’action et les quatre entrées se voient en entier et se touchent du doigt`, async ({ page: onglet }) => {
      await ouvrir(onglet, page.chemin, largeur);
      const lu = await lireLEntete(onglet);
      verifierLesLiens(lu, largeur, page.chemin);
      expect(lu.pageDefile, 'la page défile de côté').toBe(false);
      // À l’arrivée, rien de fixe : les entrées sont dans la page.
      expect(lu.position).toBe('static');
      const [logo] = lu.liens;
      const menu = lu.liens.slice(-4);
      if (largeur < 960) {
        // Le rang sous le logo : « Ce soir » et « La semaine » sur un rang ; au téléphone, les quatre sur le même.
        for (const lien of menu) expect(lien.haut, `${lien.nom} sous le logo`).toBeGreaterThanOrEqual(logo.bas);
        expect(Math.abs(menu[0].haut - menu[1].haut), 'la paire des matchs sur un rang').toBeLessThan(1);
        if (largeur >= 360 && largeur < 720) {
          for (const lien of menu) expect(Math.abs(lien.haut - menu[0].haut), `${lien.nom} sur le rang`).toBeLessThan(1);
          expect(lu.menu.hauteur, 'un seul rang').toBeLessThan(70);
        }
      } else {
        // Une seule ligne : chaque lien au milieu de la ligne du logo.
        for (const lien of lu.liens.slice(1)) {
          expect(Math.abs((logo.haut + logo.bas) - (lien.haut + lien.bas)) / 2, `${lien.nom} au milieu de la ligne`).toBeLessThan(2);
          expect(lien.hauteur, `${lien.nom} sur une ligne`).toBeLessThan(CIBLE + 12);
        }
      }
    });
  }

  for (const pourcent of TEXTES_AGRANDIS) {
    for (const largeur of [320, 360, 412]) {
      test(`${page.nom} à ${largeur} px, texte à ${pourcent} % : l’en-tête passe à la ligne au lieu de déborder`, async ({ page: onglet }) => {
        await ouvrir(onglet, page.chemin, largeur);
        // Le réglage du navigateur « taille du texte » : par le style de l’élément, que la politique de la page admet.
        // Les media queries ne le voient pas : au téléphone, le rang reste un rang et grandit.
        await onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);
        verifierLesLiens(await lireLEntete(onglet), largeur, page.chemin);
      });
    }
  }
}

// Le zoom de la page (« aA » de Safari, le zoom de Chrome sur Android) rend la fenêtre plus étroite que 22,5 em, en
// pixels CSS : un iPhone 14 zoomé à 150 % (260 × 443) ou à 200 % (195 × 332), un iPhone SE à 200 % (188 × 274). La
// taille du texte réglée dans le navigateur aussi (32 px sur 390 px : 12 em). Les quatre entrées restent deux rangs de
// deux (la paire des matchs, puis « Pour les bars » et « À propos »), au lieu d’une colonne qui remplit l’écran : chaque
// entrée se voit, se touche sur 44 px, sans mot coupé ; la page ne défile pas de côté ; la page où l’on est garde son
// trait sous le mot, pas sur une ligne à lui.
const ZOOMS = [
  { nom: 'iPhone 14 zoomé à 150 %', largeur: 260, hauteur: 443 },
  { nom: 'iPhone 14 zoomé à 200 %', largeur: 195, hauteur: 332 },
  { nom: 'iPhone SE zoomé à 200 %', largeur: 188, hauteur: 274 },
  { nom: 'le texte réglé à 32 px dans le navigateur', largeur: 390, hauteur: 844, reglage: 32 },
];
for (const { nom, largeur, hauteur, reglage } of ZOOMS) {
  for (const chemin of ['/', '/a-propos.html', '/cgu.html']) {
    test(`${nom} (${largeur} × ${hauteur}), ${chemin} : les quatre entrées ${reglage ? 'sur un seul rang' : 'en deux rangs de deux'}`, async ({ page: onglet }) => {
      if (reglage) await (await onglet.context().newCDPSession(onglet)).send('Page.setFontSizes', { fontSizes: { standard: reglage, fixed: 26 } });
      await ouvrir(onglet, chemin, largeur, hauteur);
      const lu = await lireLEntete(onglet);
      verifierLesLiens(lu, largeur, chemin);
      expect(lu.pageDefile, 'la page défile de côté').toBe(false);
      const menu = lu.liens.slice(-4);
      const rang = (a, b) => Math.abs(a.haut - b.haut) < 1;
      if (reglage) {
        // Le texte à 200 % (MUST 9 du jury) : les quatre entrées sur un seul rang, en quatre cases (tests/cadre-texte-agrandi.spec.mjs).
        expect(menu.every((l) => rang(l, menu[0])), `un seul rang : ${menu.map((l) => `${l.texte} ${Math.round(l.haut)}`).join(', ')}`).toBe(true);
      } else {
        expect(rang(menu[0], menu[1]) && rang(menu[2], menu[3]) && !rang(menu[0], menu[2]), `les rangs : ${menu.map((l) => `${l.texte} ${Math.round(l.haut)}`).join(', ')}`).toBe(true);
      }
      const vu = await onglet.evaluate(() => {
        const coupes = [];
        for (const a of document.querySelectorAll('.menu__lien')) {
          const marcheur = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
          for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
            for (const mot of n.data.matchAll(/\S+/g)) {
              const plage = document.createRange();
              plage.setStart(n, mot.index);
              plage.setEnd(n, mot.index + mot[0].length);
              if (new Set([...plage.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size > 1) coupes.push(mot[0]);
            }
          }
          if (a.scrollWidth > a.clientWidth + 1) coupes.push(`${a.textContent} déborde`);
        }
        // Le trait de la page où l’on est : sous le mot, au bas de l’entrée (comme au téléphone).
        const courant = document.querySelector('.menu__lien[aria-current="page"]');
        if (!courant) return { coupes, point: null };
        const s = getComputedStyle(courant, '::before');
        const r = courant.getBoundingClientRect();
        const plage = document.createRange();
        plage.selectNodeContents(courant);
        const basDuTexte = Math.max(...[...plage.getClientRects()].filter((x) => x.width > 0).map((x) => x.bottom));
        const bas = r.bottom - parseFloat(s.bottom);
        return { coupes, point: { absolu: s.position === 'absolute', haut: bas - parseFloat(s.height), bas, basDuTexte, basDeLaPilule: r.bottom } };
      });
      expect(vu.coupes, 'mots coupés ou qui débordent').toEqual([]);
      if (chemin === '/a-propos.html') {
        expect(vu.point.absolu, 'le trait de « À propos » sous le mot, pas sur une ligne à lui').toBe(true);
        expect(vu.point.haut, 'le trait sous le mot').toBeGreaterThanOrEqual(vu.point.basDuTexte - 0.5);
        expect(vu.point.bas, 'le trait dans l’entrée').toBeLessThanOrEqual(vu.point.basDeLaPilule);
      }
    });
  }
}

// Au téléphone debout (400 px de haut au moins), une fois le rang sorti de l’écran par le haut, il devient le bandeau du
// bas (posé au bord de l’écran) ; revenu en haut, il redevient le rang. La page ne bouge pas : la place du rang reste
// gardée sous le logo. Ailleurs (une tablette, l’ordinateur, le téléphone couché), rien ne devient fixe.
for (const [largeur, hauteur] of [[360, 740], [375, 548], [390, 844], [412, 915], [600, 900], [719, 800], [720, 900], [768, 1024], [1280, 800], [844, 390], [667, 375]]) {
  const bandeau = largeur >= 360 && largeur < 720 && hauteur >= 400;
  test(`à ${largeur} × ${hauteur} px, en faisant défiler : ${bandeau ? 'le rang devient le bandeau du bas, sans rien déplacer' : 'rien ne devient fixe'}`, async ({ page: onglet }) => {
    await ouvrir(onglet, '/a-propos.html', largeur, hauteur);
    const lire = () => onglet.evaluate(async () => {
      await new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); });
      const liste = document.querySelector('.menu__liste');
      const r = liste.getBoundingClientRect();
      return { position: getComputedStyle(liste).position, bas: r.bottom, ecran: innerHeight, main: document.querySelector('main').getBoundingClientRect().top + scrollY };
    });
    const arrivee = await lire();
    expect(arrivee.position).toBe('static');
    // Pendant que le rang sort de l’écran (l’animation liée au défilement court), il garde ses valeurs de rang : la page
    // ne bouge pas, rien ne grandit sous lui.
    const rang = await onglet.evaluate(() => { const r = document.querySelector('.menu').getBoundingClientRect(); return { haut: r.top + scrollY, epaisseur: r.height }; });
    for (const part of [0.1, 0.3, 0.5, 0.7, 0.9, 0.98]) {
      await onglet.evaluate((y) => window.scrollTo(0, y), Math.round(rang.haut + part * rang.epaisseur));
      const pendant = await lire();
      expect(pendant.position, `${part * 100} % du rang sorti`).toBe('static');
      expect(pendant.main, `${part * 100} % du rang sorti : la page ne bouge pas`).toBeCloseTo(arrivee.main, 0);
    }
    await onglet.evaluate(() => window.scrollTo(0, document.querySelector('.menu').getBoundingClientRect().bottom + scrollY + 40));
    const loin = await lire();
    expect(loin.position).toBe(bandeau ? 'fixed' : 'static');
    if (bandeau) expect(loin.ecran - loin.bas, 'posé au bas de l’écran').toBeCloseTo(0, 0);
    expect(loin.main, 'la page ne bouge pas').toBeCloseTo(arrivee.main, 0);
    await onglet.evaluate(() => window.scrollTo(0, 0));
    expect((await lire()).position).toBe('static');
  });
}

// En cours de lecture, les barres du navigateur qui reviennent (la hauteur passe de 659 à 548 px, puis à 480) : le
// bandeau reste posé en bas de l’écran.
test('les barres du navigateur qui reviennent en cours de lecture : le bandeau reste en bas', async ({ page: onglet }) => {
  await ouvrir(onglet, '/a-propos.html', 393, 659);
  await onglet.evaluate(() => window.scrollTo(0, document.querySelector('.menu').getBoundingClientRect().bottom + scrollY + 40));
  for (const hauteur of [659, 548, 480]) {
    await onglet.setViewportSize({ width: 393, height: hauteur });
    const lu = await onglet.evaluate(async () => {
      await new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); });
      const liste = document.querySelector('.menu__liste');
      return { position: getComputedStyle(liste).position, bas: innerHeight - liste.getBoundingClientRect().bottom };
    });
    expect(lu.position, `${hauteur} px`).toBe('fixed');
    expect(lu.bas, `${hauteur} px`).toBeCloseTo(0, 0);
  }
});

// La police de secours de la page (avant que Bricolage Grotesque arrive, ou si elle n’arrive pas) : au téléphone, les
// quatre entrées tiennent sur un rang, dans la place gardée ; la page ne bouge donc pas quand la police arrive.
for (const largeur of [360, 375, 390, 412, 600, 719]) {
  test(`à ${largeur} px, avec la police de secours : les quatre entrées sur un rang, dans la place gardée`, async ({ page: onglet }) => {
    await onglet.route('**/fonts/*.woff2', (route) => route.abort());
    await ouvrir(onglet, '/a-propos.html', largeur);
    const lu = await onglet.evaluate(() => ({
      bricolage: [...document.fonts].filter((f) => f.family.includes('Bricolage Grotesque') && f.status === 'loaded').length,
      menu: document.querySelector('.menu').getBoundingClientRect().height,
      reserve: parseFloat(getComputedStyle(document.querySelector('.menu')).minHeight),
      hauts: [...document.querySelectorAll('.menu__lien')].map((a) => a.getBoundingClientRect().top),
      larges: [...document.querySelectorAll('.menu__lien')].map((a) => a.scrollWidth <= a.clientWidth),
    }));
    expect(lu.bricolage, 'Bricolage Grotesque ne s’est pas chargée').toBe(0);
    for (const haut of lu.hauts) expect(Math.abs(haut - lu.hauts[0]), 'un seul rang').toBeLessThan(1);
    expect(lu.larges, 'aucun mot ne déborde de son entrée').toEqual([true, true, true, true]);
    expect(lu.menu, 'dans la place gardée').toBe(lu.reserve);
  });
}

// La place gardée sous le logo, au téléphone, quelle que soit la taille du texte (un font-size sur <html>, que les media
// queries ne voient pas, comme le réglage du texte d’Android), pour cent en cent de 100 à 300 %, avec Bricolage et avec
// la police de secours : le rang y tient toujours (la page ne bouge pas quand il devient le bandeau du bas). Avec
// Bricolage (la police de secours ne dure que le temps du chargement), tant que le rang tient sur une ligne, la place
// gardée est celle d’une ligne, à 12 px près (pas une bande vide de 72 px sous lui), sauf dans les 4 % de texte qui
// précèdent son passage à deux lignes ; et elle ne dépasse pas le rang de plus de 20 px au texte normal et à 200 %.
for (const largeur of [360, 375, 390, 412, 430, 576, 719]) {
  for (const secours of [false, true]) {
    test(`à ${largeur} px, de 100 à 300 % de texte${secours ? ', avec la police de secours' : ''} : le rang tient dans la place gardée, sans place perdue`, async ({ page: onglet }) => {
      if (secours) await onglet.route('**/fonts/*.woff2', (route) => route.abort());
      await ouvrir(onglet, '/a-propos.html', largeur);
      const lus = await onglet.evaluate(() => {
        const mesures = [];
        for (let p = 100; p <= 300; p += 1) {
          document.documentElement.style.fontSize = `${p}%`;
          mesures.push({
            p,
            liste: document.querySelector('.menu__liste').getBoundingClientRect().height,
            menu: document.querySelector('.menu').getBoundingClientRect().height,
            reserve: parseFloat(getComputedStyle(document.querySelector('.menu')).minHeight),
            rangs: new Set([...document.querySelectorAll('.menu__lien')].map((a) => Math.round(a.getBoundingClientRect().top))).size,
          });
        }
        return mesures;
      });
      expect(lus.filter((l) => l.menu > l.reserve + 0.5).map((l) => `${l.p} % : le rang (${l.liste.toFixed(1)} px) dépasse la place gardée (${l.reserve.toFixed(1)} px)`)).toEqual([]);
      if (secours) return;
      // Dès 144 % (--gros, styles.css), les entrées sont quatre cases sur un rang à deux lignes : la place gardée y suit (plus
      // bas, sans plus de 32 px perdus : à 576 px et plus, les mots tiennent sur une ligne mais la place en compte deux) ; l’analyse « une ligne » ne vaut que sous 144 %.
      const derniereLigne = Math.max(...lus.filter((l) => l.rangs === 1 && l.p < 144).map((l) => l.p));
      expect(derniereLigne, 'le rang tient sur une ligne au texte normal').toBeGreaterThanOrEqual(110);
      expect(lus.filter((l) => l.p >= 150 && l.p <= 220 && l.reserve - l.liste > 32).map((l) => `${l.p} % : ${(l.reserve - l.liste).toFixed(1)} px perdus sous les cases`)).toEqual([]);
      expect(lus.filter((l) => l.rangs === 1 && l.p < 144 && l.p <= derniereLigne - 4 && l.reserve - l.liste > 12)
        .map((l) => `${l.p} % : ${(l.reserve - l.liste).toFixed(1)} px vides sous le rang d’une ligne`)).toEqual([]);
      // À 200 %, la place compte deux lignes de mot (jusqu’à 26 px de trop à 719 px, où les mots tiennent sur une ligne).
      for (const l of lus.filter((m) => m.p === 100 || m.p === 200)) expect(l.reserve - l.liste, `${l.p} % : place perdue`).toBeLessThanOrEqual(l.p === 200 ? 28 : 20);
    });
  }
}

// À l’ordinateur, l’en-tête reste en haut de la page : il ne la suit pas (rien de collant), et le menu non plus.
test('à 1280 px, l’en-tête ne suit pas la page', async ({ page: onglet }) => {
  await ouvrir(onglet, '/a-propos.html', 1280);
  await onglet.evaluate(() => window.scrollTo(0, 600));
  const { entete, positions } = await onglet.evaluate(() => ({
    entete: document.querySelector('.entete').getBoundingClientRect().bottom,
    positions: ['.menu', '.menu__liste', '.entete'].map((s) => getComputedStyle(document.querySelector(s)).position),
  }));
  expect(entete).toBeLessThan(0);
  expect(positions).toEqual(['static', 'static', 'static']);
});

// Le téléphone couché (844 × 390) : les entrées restent un rang sous le logo, dans la page.
test('le téléphone couché garde le rang sous le logo', async ({ page: onglet }) => {
  await ouvrir(onglet, '/a-propos.html', 844, 390);
  const lu = await lireLEntete(onglet);
  verifierLesLiens(lu, 844, '/a-propos.html');
  expect(lu.position).toBe('static');
});

// L’ordre du clavier suit l’écran, rang par rang, de gauche à droite. Au téléphone : le logo, « Préviens-moi » (en
// haut, à côté du logo), puis les quatre entrées. À l’ordinateur (une seule ligne) : le logo, les quatre entrées, puis
// « Préviens-moi », au bout de la ligne (reading-flow, dans Chromium ; Safari et Firefox gardent l’ordre du HTML, celui
// du téléphone).
const ordreDeLEcran = (liens) => {
  const rangs = [];
  for (const lien of [...liens].sort((a, b) => a.haut - b.haut)) {
    const rang = rangs.find((r) => lien.haut < r.bas - 0.5 && r.haut < lien.bas - 0.5);
    if (rang) { rang.liens.push(lien); rang.bas = Math.max(rang.bas, lien.bas); } else rangs.push({ haut: lien.haut, bas: lien.bas, liens: [lien] });
  }
  return rangs.flatMap((r) => r.liens.sort((a, b) => a.gauche - b.gauche)).map((l) => l.nom);
};
for (const [largeur, attendu] of [
  [390, ['/', '/#attente', ...MENU.map(([href]) => href)]],
  [1024, ['/', ...MENU.map(([href]) => href), '/#attente']],
  [1280, ['/', ...MENU.map(([href]) => href), '/#attente']],
]) {
  test(`l’ordre du clavier à ${largeur} px suit l’écran : ${attendu.join(', ')}`, async ({ page: onglet }) => {
    await ouvrir(onglet, '/a-propos.html', largeur, 844);
    expect(ordreDeLEcran((await lireLEntete(onglet)).liens), 'l’ordre de l’écran').toEqual(attendu);
    await onglet.locator('.lien-evitement').focus();
    const ordre = [];
    for (let i = 0; i < 6; i += 1) {
      await onglet.keyboard.press('Tab');
      ordre.push(await onglet.evaluate(() => document.activeElement.getAttribute('href')));
    }
    expect(ordre, 'l’ordre du clavier').toEqual(attendu);
  });
}

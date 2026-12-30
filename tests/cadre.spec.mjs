// Le cadre de chaque page (l’en-tête et le pied de page) vient d’une seule source, generateur/cadre.mjs :
// - chaque page écrite à la main a, entre ses repères, exactement ce que la source écrit (« npm run cadre ») ; une
//   retouche à la main de l’en-tête ou du pied est refusée ; les pages du générateur ont le même cadre, et, à la page où
//   l’on est et à l’action près, l’en-tête et le pied sont les mêmes partout ;
// - la page où l’on est le dit (aria-current), dans le menu et le pied, et se voit : un trait sous le mot et le mot plus
//   gras, de la couleur de son texte (l’ambre est pour l’action) ; dans le pied, elle est soulignée (pas seulement une
//   couleur) ; « Ce soir » et « La semaine » n’ont pas de surlignage commun ;
// - « Préviens-moi » est dans l’en-tête des pages décidées : un lien souligné marqué d’un point ambre, jamais une surface
//   ambre (lu tel qu’il est peint) ; il mène à la liste d’attente de la page quand elle en a une (une ville) ;
// - le pied : ses deux actions, « Presse et partenariats » vers la page Presse, l’adresse e-mail soulignée ;
// - la ligne d’état du pied suit marque.json (comme la pilule de l’accueil) ;
// - plus aucune page publiée ne porte l’ancien cadre, et la feuille de style ne le met plus en forme ;
// - le pied (21 décembre, B2) : la phrase de la marque en vrai texte sur le sous-bock, dans la coupe que dit marque.json
//   (« sousBock » : trois lignes en grand, la dernière le long du bord) ; les clubs sur plusieurs lignes, aucune pastille coupée ; trois plis fermés au téléphone et ouverts d’office à l’ordinateur, au clavier
//   aussi ; le pied sur un écran de 844 px ; la dernière ligne dégagée du bandeau du bas ; aucun lien ambre ;
// - les contrastes, mesurés tels qu’ils sont peints, la nuit et au jour : 4,5:1 pour le texte, 3:1 pour le focus et les
//   bords.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  cibleDeLAction, ecrireLeCadre, entete, lireLeCadre, pageAvecLeCadre, PAGES_DU_CADRE, pageDuGenerateurAvecLAction, pied,
} from '../generateur/cadre.mjs';
import { insigne } from '../generateur/insigne.mjs';
import { IMPRESSION } from '../generateur/sous-bock.mjs';
import { pagesEcritesALaMain } from '../generateur/mesure.mjs';
import { chargerLeQr } from '../generateur/qr.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { echapper } from '../generateur/texte.mjs';
import { attendreLaPageFinie } from './outils/attente.mjs';
import { bordsTropFaibles, mesurerLesBords } from './outils/bords-peints.mjs';
import { lireCouleur, poser, rapport } from './outils/contraste.mjs';
import { racine } from './outils/environnement.mjs';
import { mesurerLEncre } from './outils/encre-du-carton.mjs';
import { couperLAPI } from './outils/invitation.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple, contenuDuScenario, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';

const lire = (fichier) => readFileSync(path.join(racine, fichier), 'utf8');
const MARQUE = JSON.parse(lire('marque.json'));
const TEXTES = JSON.parse(lire('generateur/contenu/cadre.json'));
const ENTETE = /<header class="entete page"[^>]*>[\s\S]*?<\/header>/;
const PIED = /<footer class="pied page"[^>]*>[\s\S]*?<\/footer>/;
// La phrase de la marque sur le sous-bock : ses lignes viennent de marque.json (en anglais, de cadre.json) ; la dernière suit le bord.
const COUPE = MARQUE.sousBock;
const COUPE_EN = TEXTES.en.sousBock;
const phraseDuPied = (html) => html.match(PIED)[0].match(/<p class="pied__slogan">[\s\S]*?<\/p>/)[0];
const lue = (html) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const MENU = ['/ce-soir/', '/matchs/', '/pour-les-bars.html', '/a-propos.html'];
const MENU_EN = ['/en/', '/en/premier-league/', '/en/champions-league/', '/en/for-bars/'];
const AMBRE = 'rgb(255, 177, 61)';
// Les pages écrites à la main qui portent « Préviens-moi » (décidé le 29 octobre, et l’accueil depuis le plan « Paris, ce
// soir » : son formulaire est plus bas) ; les autres n’en ont pas : « Pour les bars », les pages légales, la page introuvable.
const AVEC_L_ACTION = ['/', '/a-propos.html', '/presse.html', '/comment-on-choisit-les-bars.html', '/trouver-un-bar-qui-diffuse-le-match.html', '/testeurs-android.html', '/boutique.html', '/capitaines.html'];

// Le scénario inventé, en mémoire, avec l’encodeur des QR codes (les affiches à imprimer et la feuille du patron).
const { qr } = chargerLeQr();
const scenario = () => construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario(), qr });
// « Préviens-moi » dans l’en-tête : un seul dessin (plus d’ambre plein ni de contour selon la page).
// Sa présence se lit à sa classe, quelle que soit la suite de l’attribut ; son dessin unique, à part (« sur les pages
// décidées »).
const actionDe = (html) => (/<a class="entete__attente[\s"]/.test(html.match(ENTETE)[0]) ? 'action' : null);
// Des couches de fond (de l’élément vers la page) posées l’une sur l’autre : la couleur que l’œil voit derrière.
const composer = (couches) => couches.map(lireCouleur).filter((c) => c.a > 0).reverse().reduce((dessous, couche) => poser(couche, dessous));
const pagesHtml = (pages) => pages.filter((p) => typeof p.contenu === 'string' && p.contenu.includes('<header class="entete page"'));
const courantsDe = (bloc) => [...bloc.matchAll(/href="([^"]+)" aria-current="page"/g)].map((m) => m[1]);
// L’en-tête et le pied, sans ce qui dépend de la page : la page où l’on est, l’action.
const commun = (bloc) => bloc.replace(/ aria-current="page"/g, '').replace(/\n *<a class="entete__attente[^\n]*/, '');

// ---------- Une seule source ----------

test.describe('une seule source pour l’en-tête et le pied', () => {
  test('chaque page écrite à la main a, entre ses repères, le cadre de generateur/cadre.mjs', () => {
    expect(PAGES_DU_CADRE.map((p) => p.fichier).sort()).toEqual(pagesEcritesALaMain(racine));
    expect(ecrireLeCadre({ verifier: true }), 'lance « npm run cadre »').toEqual([]);
    for (const p of PAGES_DU_CADRE) {
      const html = lire(p.fichier);
      for (const repere of ['<!-- entete:debut -->', '<!-- entete:fin -->', '<!-- pied:debut -->', '<!-- pied:fin -->']) {
        expect(html.split(repere).length - 1, `${p.fichier} : ${repere}`).toBe(1);
      }
      expect(html.match(/<header class="entete page"/g), p.fichier).toHaveLength(1);
      expect(html.match(/<footer class="pied page"/g), p.fichier).toHaveLength(1);
    }
  });

  test('un en-tête ou un pied retouché à la main est refusé, et rendu tel que la source l’écrit', () => {
    const page = PAGES_DU_CADRE.find((p) => p.fichier === 'a-propos.html');
    const juste = lire(page.fichier);
    const retouches = [
      juste.replace('aria-current="page">À propos</a>', 'aria-current="page">Le projet</a>'),
      juste.replace(/(<a class="entete__attente[^"]*" href="\/#attente")>/, '$1 style="color:red">'),
      juste.replace('<li><a href="/boutique.html">Boutique</a></li>\n', ''),
      juste.replace('<p class="pied__etat">', '<p class="pied__etat">Ouvert · '),
    ];
    for (const retouche of retouches) {
      expect(retouche).not.toBe(juste);
      expect(pageAvecLeCadre(retouche, page, { marque: MARQUE })).toBe(juste);
    }
    expect(() => pageAvecLeCadre(juste.replace('<!-- pied:fin -->', ''), page, { marque: MARQUE })).toThrow(/pied:debut/);
  });

  test('les pages du générateur ont le même cadre : à la page où l’on est et à l’action près, le même partout dans chaque langue', async () => {
    const cadre = lireLeCadre();
    const { pages } = await scenario();
    expect(pages.length).toBeGreaterThan(20);
    const ecrites = PAGES_DU_CADRE.map((p) => ({ chemin: p.chemin, langue: p.langue ?? 'fr', html: lire(p.fichier) }));
    const generees = pagesHtml(pages);
    for (const p of generees) {
      const langue = p.langue ?? 'fr';
      const corps = p.contenu.slice(p.contenu.indexOf('<main'), p.contenu.indexOf('</main>'));
      const action = pageDuGenerateurAvecLAction(p.chemin);
      expect(p.contenu.match(ENTETE)[0], p.chemin).toBe(entete(cadre, { chemin: p.chemin, action, cible: cibleDeLAction(corps), langue }));
      expect(p.contenu.match(PIED)[0], p.chemin).toBe(pied(cadre, { marque: MARQUE, chemin: p.chemin, langue }));
    }
    const toutes = [...ecrites, ...generees.map((p) => ({ chemin: p.chemin, langue: p.langue ?? 'fr', html: p.contenu }))];
    for (const langue of ['fr', 'en']) {
      const [premiere, ...autres] = toutes.filter((p) => p.langue === langue);
      expect(autres.length, langue).toBeGreaterThan(3);
      for (const p of autres) {
        expect(commun(p.html.match(ENTETE)[0]), `${p.chemin} : l’en-tête`).toBe(commun(premiere.html.match(ENTETE)[0]));
        expect(commun(p.html.match(PIED)[0]), `${p.chemin} : le pied`).toBe(commun(premiere.html.match(PIED)[0]));
      }
    }
  });

  // Une page en anglais a ses quatre portes en anglais ; un lien vers une page en français le dit (hreflang="fr"), et aucun mot
  // français ne reste dans son cadre, hors du nom d’une compétition ou d’une ville.
  test('les pages en anglais : le menu et le pied en anglais, vers des pages en anglais d’abord, le français annoncé', async () => {
    const { pages } = await scenario();
    const anglaises = [...pagesHtml(pages).filter((p) => p.langue === 'en').map((p) => ({ chemin: p.chemin, html: p.contenu })),
      { chemin: '/en/for-bars/', html: lire('en/for-bars/index.html') }];
    const existent = new Set([...pages.map((p) => p.chemin), ...PAGES_DU_CADRE.map((p) => p.chemin)]);
    for (const { chemin, html } of anglaises) {
      const haut = html.match(ENTETE)[0];
      const bas = html.match(PIED)[0];
      expect([...haut.matchAll(/<a class="menu__lien" href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]), chemin).toEqual([
        ['/en/', 'Matches'], ['/en/premier-league/', 'Premier League'], ['/en/champions-league/', 'Champions League'], ['/en/for-bars/', 'For bars'],
      ]);
      for (const porte of ['/en/', '/en/premier-league/', '/en/champions-league/', '/en/for-bars/']) expect(existent.has(porte), porte).toBe(true);
      expect(haut, chemin).toContain('<a class="entete__logo" href="/en/" aria-label="Baromatch, home">');
      expect(bas, chemin).toContain('<p class="pied__langue">The rest of baromatch.fr is in French.</p>');
      expect(lue(phraseDuPied(html)), chemin).toBe(TEXTES.en.slogan);
      expect(bas, chemin).toContain('href="/en/#attente"');
      expect(bas, chemin).toContain('href="/en/for-bars/#proposer"');
      for (const [balise, vers] of `${haut}${bas}`.matchAll(/<a\b[^>]*href="(\/[^"]*)"[^>]*>/g)) {
        expect(/ hreflang="fr"/.test(balise), `${chemin} : ${vers}`).toBe(!vers.startsWith('/en/'));
      }
      expect(`${haut}${bas}`.replace(/<[^>]+>/g, ' '), chemin).not.toMatch(/\b(?:ce soir|la semaine|pour les bars|à propos|préviens|proposer|boutique|villes|compétitions|mentions|arrive bientôt)\b/i);
      expect(`${haut}${bas}`, chemin).not.toMatch(/ lang="fr"|\u00A0:/);
    }
  });
});

// ---------- La page où l’on est ----------

test.describe('la page où l’on est', () => {
  test('aria-current sur son entrée du menu et sur son lien du pied, et seulement eux', async () => {
    const { pages } = await scenario();
    const toutes = [
      ...PAGES_DU_CADRE.map((p) => ({ chemin: p.chemin, html: lire(p.fichier) })),
      ...pagesHtml(pages).map((p) => ({ chemin: p.chemin, html: p.contenu })),
    ];
    const vus = new Set();
    for (const { chemin, html } of toutes) {
      const menu = courantsDe(html.match(ENTETE)[0]);
      expect(menu, chemin).toEqual([...MENU, ...MENU_EN].includes(chemin) ? [chemin] : []);
      if (menu.length) vus.add(chemin);
      const liensDuPied = [...html.match(PIED)[0].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      expect(courantsDe(html.match(PIED)[0]), chemin).toEqual(liensDuPied.filter((href) => href === chemin));
    }
    // Les quatre entrées ont chacune leur page, marquée, en français comme en anglais.
    expect([...vus].sort()).toEqual([...MENU, ...MENU_EN].sort());
  });

  for (const largeur of [390, 1280]) {
    test(`à ${largeur} px, un trait sous le mot, de la couleur du texte (pas l’ambre de l’action), la nuit comme au jour`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto('/a-propos.html');
      const lireLaPage = () => page.evaluate(() => {
        const a = document.querySelector('.menu__lien[aria-current="page"]');
        const s = getComputedStyle(a);
        const t = getComputedStyle(a, '::before');
        const fonds = [];
        for (let n = a; n; n = n.parentElement) {
          fonds.push(getComputedStyle(n).backgroundColor);
          if (/^rgb\(/.test(fonds.at(-1))) break;
        }
        const autres = [...document.querySelectorAll('.menu__lien:not([aria-current])')];
        return {
          texte: a.textContent, couleur: s.color, graisse: s.fontWeight, fonds,
          trait: { couleur: t.backgroundColor, hauteur: parseFloat(t.height), largeur: parseFloat(t.width), contenu: t.content },
          autres: autres.map((l) => ({ graisse: getComputedStyle(l).fontWeight, trait: getComputedStyle(l, '::before').content })),
        };
      });
      for (const jour of [false, true]) {
        // À propos est au jour (<html class="jour">) : la nuit se lit en retirant la classe, le jour en la remettant.
        await page.evaluate((j) => document.documentElement.classList.toggle('jour', j), jour);
        const lu = await lireLaPage();
        const fond = composer(lu.fonds);
        expect(lu.texte).toBe('À propos');
        expect(lu.trait.contenu, 'le trait sous le mot').not.toBe('none');
        expect(lu.trait.couleur).toBe(lu.couleur);
        expect(lu.trait.couleur).not.toBe(AMBRE);
        expect(lu.trait.hauteur).toBeGreaterThanOrEqual(3);
        expect(lu.trait.largeur).toBeGreaterThanOrEqual(24);
        expect(rapport(poser(lireCouleur(lu.trait.couleur), fond), fond), 'le trait, à 3:1').toBeGreaterThanOrEqual(3);
        expect(rapport(poser(lireCouleur(lu.couleur), fond), fond), 'le mot, à 4,5:1').toBeGreaterThanOrEqual(4.5);
        // Les autres entrées : sans trait (la page où l’on est se lit sans la couleur) ; la même graisse (le mot ne
        // change pas de largeur d’une page à l’autre, ni la place gardée pour le rang).
        for (const autre of lu.autres) {
          expect(autre.trait).toBe('none');
          expect(autre.graisse).toBe(lu.graisse);
        }
      }
    });
  }
});

// Le contraste élevé de Windows (couleurs forcées, thème sombre et clair), la nuit (À propos) et le jour (l’accueil, qui
// n’a pas de page courante dans le menu ; « La semaine » y est essayée) : la page où l’on est se distingue sans couleur
// (soulignée), son focus se voit (l’image du menu change quand elle le prend), et le mot du logo prend la couleur du
// texte (pas noir sur noir).
for (const schema of ['dark', 'light']) {
  for (const largeur of [390, 1280]) {
    test(`couleurs forcées (${schema === 'dark' ? 'sombre' : 'clair'}) à ${largeur} px : la page où l’on est soulignée, son focus visible, le logo lisible`, async ({ browser }) => {
      const contexte = await browser.newContext({ viewport: { width: largeur, height: 800 }, forcedColors: 'active', colorScheme: schema });
      try {
        const onglet = await contexte.newPage();
        for (const chemin of ['/a-propos.html', '/']) {
          await couperLAPI(onglet);
          await onglet.goto(chemin);
          await onglet.evaluate(() => document.fonts.ready);
          const lu = await onglet.evaluate(() => {
            const mot = document.querySelector('.entete__logo path');
            const courant = document.querySelector('.menu__lien[aria-current="page"]');
            return { fond: getComputedStyle(document.body).backgroundColor, mot: getComputedStyle(mot).fill, trait: courant ? getComputedStyle(courant).textDecorationLine : null };
          });
          expect(rapport(lireCouleur(lu.mot), lireCouleur(lu.fond)), `${chemin} : le mot du logo sur le fond`).toBeGreaterThanOrEqual(4.5);
          if (chemin === '/a-propos.html') expect(lu.trait, 'la page où l’on est, soulignée').toBe('underline');
          const lien = onglet.locator(chemin === '/' ? '.menu__lien[href="/matchs/"]' : '.menu__lien[aria-current="page"]');
          const menu = onglet.locator('.menu__liste');
          const sans = await menu.screenshot({ animations: 'disabled' });
          await onglet.keyboard.press('Shift');
          await lien.focus();
          expect(await lien.evaluate((a) => a.matches(':focus-visible'))).toBe(true);
          const avec = await menu.screenshot({ animations: 'disabled' });
          expect(avec.equals(sans), `${chemin} : le focus ne se voit pas`).toBe(false);
          await lien.blur();
        }
      } finally {
        await contexte.close();
      }
    });
  }
}

// ---------- L’action de l’en-tête ----------

const portLibre = () => new Promise((resoudre) => {
  const sonde = createServer();
  sonde.listen(0, '127.0.0.1', () => {
    const { port } = sonde.address();
    sonde.close(() => resoudre(port));
  });
});

test.describe('« Préviens-moi » dans l’en-tête', () => {
  let site = null;
  test.beforeAll(async () => {
    const dossier = mkdtempSync(path.join(tmpdir(), 'cadre-'));
    site = { dossier };
    await construireLeSiteDExemple(dossier, { rendu: null });
    site.serveur = await demarrerServeur(await portLibre(), -1, { dossier });
  });
  test.afterAll(async () => {
    await site?.serveur?.arreter();
    if (site) rmSync(site.dossier, { recursive: true, force: true });
  });

  test('sur les pages décidées, et seulement elles ; sur toutes les pages des matchs, sauf les affiches et les pages en anglais', async () => {
    for (const p of PAGES_DU_CADRE) {
      expect(actionDe(lire(p.fichier)) !== null, p.chemin).toBe(AVEC_L_ACTION.includes(p.chemin));
    }
    const { pages } = await scenario();
    const avecUnEntete = pagesHtml(pages);
    expect(avecUnEntete.some((p) => p.chemin.includes('/affiche/'))).toBe(true);
    for (const p of avecUnEntete) expect(actionDe(p.contenu) !== null, p.chemin).toBe(!p.chemin.includes('/affiche/') && !p.chemin.startsWith('/en/'));
    // Un seul dessin : plus de variante (l’ancienne « en contour ») sur aucune page.
    for (const html of [...PAGES_DU_CADRE.map((p) => lire(p.fichier)), ...avecUnEntete.map((p) => p.contenu)]) {
      for (const [, classe] of html.match(ENTETE)[0].matchAll(/<a class="(entete__attente[^"]*)"/g)) expect(classe).toBe('entete__attente');
    }
  });

  // Une page en anglais a sa liste d’attente (« Notify me »), son bouton ambre y mène : l’en-tête ne le répète pas.
  test('aucune page en anglais n’a « Préviens-moi » dans son en-tête', async () => {
    const { pages } = await scenario();
    const enAnglais = pagesHtml(pages).filter((p) => p.chemin.startsWith('/en/'));
    expect(enAnglais.length, 'des pages en anglais').toBeGreaterThan(3);
    expect(enAnglais.filter((p) => actionDe(p.contenu) !== null).map((p) => p.chemin)).toEqual([]);
    for (const p of enAnglais) expect(p.contenu, p.chemin).toContain('id="attente"');
  });

  // Une page qui a sa propre liste d’attente (une ville) : « Préviens-moi » mène à elle, sur la page ; ailleurs, à celle
  // de l’accueil. Son nom dit de quoi on est prévenu.
  test('vers la liste d’attente de la page quand elle en a une, sinon vers celle de l’accueil', async () => {
    const lien = (html) => html.match(ENTETE)[0].match(/<a class="entete__attente[^"]*" href="([^"]+)">([\s\S]*?)<\/a>/);
    const { pages } = await scenario();
    const toutes = [
      ...PAGES_DU_CADRE.map((p) => ({ chemin: p.chemin, html: lire(p.fichier) })),
      ...pagesHtml(pages).map((p) => ({ chemin: p.chemin, html: p.contenu })),
    ].filter((p) => lien(p.html));
    const avecSaListe = toutes.filter((p) => /<form\b[^>]*\bid="attente"/.test(p.html)).map((p) => p.chemin);
    expect(avecSaListe).toContain('/regarder-le-match/paris/');
    for (const p of toutes) {
      const [, cible, nom] = lien(p.html);
      expect(cible, p.chemin).toBe(avecSaListe.includes(p.chemin) ? '#attente' : '/#attente');
      expect(nom.replace(/<[^>]+>/g, ''), p.chemin).toBe(`${TEXTES.action}${TEXTES.actionSuite}`);
    }
    // Le même mot que le bouton ambre des pages (21 décembre 2026) ; le pied garde sa phrase.
    expect(`${TEXTES.action}${TEXTES.actionSuite}`).toBe('Me prévenir quand Baromatch arrive');
    expect(TEXTES.pied.attente).toBe('Préviens-moi quand Baromatch arrive');
  });

  // Tel qu’il est peint : jamais une surface ambre dans l’en-tête (le seul bouton ambre plein d’une page est le sien, et
  // l’en-tête ne vole pas le héros) ; « Préviens-moi » est un lien souligné, marqué d’un point ambre, son texte à 4,5:1
  // et son trait à 3:1 sur la page, au jour comme sur les pages des matchs.
  const CHEMINS_GENERES = ['/matchs/', '/ce-soir/', '/matchs/psg-ol-2026-10-25/', '/regarder-le-match/paris/', '/matchs/club/psg/', '/agenda/'];
  for (const largeur of [390, 1280]) {
    for (const chemin of [...AVEC_L_ACTION, ...CHEMINS_GENERES]) {
      test(`${chemin} à ${largeur} px : un lien marqué d’un point ambre, jamais une surface ambre`, async ({ page }) => {
        await couperLAPI(page);
        await page.setViewportSize({ width: largeur, height: 800 });
        await page.goto(CHEMINS_GENERES.includes(chemin) ? `${site.serveur.adresse}${chemin}` : chemin);
        await attendreLaPageFinie(page);
        const lu = await page.evaluate((ambre) => {
          const surfaces = [...document.querySelectorAll('.entete, .entete *')].filter((e) => getComputedStyle(e).backgroundColor === ambre);
          const a = document.querySelector('.entete__attente');
          const s = getComputedStyle(a);
          const point = getComputedStyle(a, '::before');
          const fonds = [];
          for (let n = a.parentElement; n; n = n.parentElement) {
            fonds.push(getComputedStyle(n).backgroundColor);
            if (/^rgb\(/.test(fonds.at(-1))) break;
          }
          return {
            surfaces: surfaces.map((e) => e.className || e.tagName), fond: s.backgroundColor, couleur: s.color, largeurDuBord: s.borderTopWidth,
            souligne: s.textDecorationLine, trait: s.textDecorationColor, epaisseur: parseFloat(s.textDecorationThickness), point: point.backgroundColor, taillePoint: parseFloat(point.width), fonds,
          };
        }, AMBRE);
        const page_ = composer(lu.fonds);
        expect(lu.surfaces, 'une surface ambre dans l’en-tête').toEqual([]);
        expect(lu.fond).toBe('rgba(0, 0, 0, 0)');
        expect(lu.largeurDuBord).toBe('0px');
        expect(lu.point, 'le point ambre de l’action').toBe(AMBRE);
        expect(lu.taillePoint).toBeGreaterThanOrEqual(8);
        expect(lu.souligne).toBe('underline');
        expect(lu.epaisseur).toBeGreaterThanOrEqual(1.5);
        expect(rapport(poser(lireCouleur(lu.trait), page_), page_), 'le trait, à 3:1').toBeGreaterThanOrEqual(3);
        expect(rapport(poser(lireCouleur(lu.couleur), page_), page_), 'le texte, à 4,5:1').toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

// ---------- Les clubs du pied ----------

// Chaque club du pied : l’insigne de l’appli (generateur/insigne.mjs) à 24 px, sur la nuit du pied (il est de nuit sur
// chaque page, même au jour), décoratif, fait de formes, devant le nom écrit ; plus aucun disque. Ses identifiants
// prennent « pied- » devant : une page qui dessine aussi le club (Monaco, dont l’insigne a une découpe à 24 px comme à
// 30 px) garde un pied identique à celui des autres pages, et chaque identifiant n’y sert qu’une fois.
test.describe('les clubs du pied de page', () => {
  test('l’insigne de l’appli à 24 px, sur la nuit, devant le nom ; ses identifiants à part', () => {
    const cadre = lireLeCadre();
    expect(cadre.clubs.length).toBeGreaterThan(5);
    const html = pied(cadre, { marque: MARQUE });
    const liens = [...html.matchAll(/<a class="pied__club" href="\/matchs\/club\/([^/]+)\/">([\s\S]*?)<\/a>/g)];
    expect(liens.map(([, cle]) => cle)).toEqual(cadre.clubs.map((c) => c.cle));
    for (const [i, [, cle, dedans]] of liens.entries()) {
      const { nom } = cadre.clubs[i];
      // Le dessin de l’appli, à l’identifiant près.
      expect(dedans.replace(/( id="|url\(#)pied-/g, '$1'), cle).toBe(`${insigne({ cle, nom }, { taille: 24, fond: 'night' })}${echapper(nom)}`);
      expect(dedans, cle).toMatch(/^<svg class="insigne" width="24" height="24" viewBox="0 0 200 200" aria-hidden="true" focusable="false">(?:(?!<svg)[\s\S])*<\/svg>[^<]+$/);
      expect(dedans, cle).not.toMatch(/<image|href=|<text|<title|style=/);
      for (const [, id] of dedans.matchAll(/ id="([^"]+)"/g)) expect(id, cle).toMatch(/^pied-ib-f-/);
      for (const [, cible] of dedans.matchAll(/url\(#([^)]+)\)/g)) expect(cible, cle).toMatch(/^pied-ib-f-/);
    }
    // Au moins un club du pied a une découpe (Monaco), donc des identifiants à renommer.
    expect(html).toMatch(/ id="pied-ib-f-/);
    // Sur la nuit : ni le filet d’encre à 60 %, ni le bord d’encre que l’insigne prend sur un fond clair.
    expect(html).not.toMatch(/stroke="rgba\(20,21,31,0\.6\)"|stroke-opacity="0\.85"/);
    expect(html).not.toMatch(/class="disque|viewBox="0 0 2 2"/);
    // Chaque page écrite à la main porte ces insignes, un par club.
    for (const p of PAGES_DU_CADRE) expect(lire(p.fichier).match(PIED)[0].match(/<svg class="insigne" width="24"/g), p.fichier).toHaveLength(cadre.clubs.length);
  });

  test('une page qui dessine aussi Monaco : son pied est celui des autres pages, chaque identifiant n’y sert qu’une fois', async () => {
    const dossier = mkdtempSync(path.join(tmpdir(), 'cadre-monaco-'));
    let site;
    try {
      const fichier = path.join(dossier, 'scenario.json');
      const club = (slug, canonicalName) => ({ slug, canonicalName });
      writeFileSync(fichier, JSON.stringify({
        matches: [
          { id: 'c-monaco-lens', startAt: '2026-10-30T19:00:00.000Z', league: 'Ligue 1', homeTeam: 'AS Monaco', awayTeam: 'RC Lens', homeClub: club('as-monaco', 'AS Monaco'), awayClub: club('rc-lens', 'RC Lens') },
          { id: 'c-nice-monaco', startAt: '2026-11-01T16:00:00.000Z', league: 'Ligue 1', homeTeam: 'OGC Nice', awayTeam: 'AS Monaco', homeClub: club('ogc-nice', 'OGC Nice'), awayClub: club('as-monaco', 'AS Monaco') },
        ],
        bars: [],
        matchNights: [],
      }));
      site = await construireEnMemoire({ source: `scenario:${fichier}`, maintenant: Date.parse('2026-10-29T09:00:00Z'), racine });
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
    const cadre = lireLeCadre();
    // L’insigne que la page dessine elle-même suit son fond, le jour (« sl0 ») ; celui du pied reste de nuit (« sn0 »).
    // Depuis le 21 décembre 2026, la page d’un club dessine le sien en grand, à l’encre sur le carton : sans identifiant.
    const pages = pagesHtml(site.pages);
    const dessinent = pages.filter((p) => / id="ib-f-as-monaco-small-sl0-field"/.test(p.contenu));
    expect(dessinent.map((p) => p.chemin)).toEqual(expect.arrayContaining(['/matchs/', '/matchs/monaco-lens-2026-10-30/', '/matchs/nice-monaco-2026-11-01/']));
    // Le même pied et des identifiants uniques, sur chaque page de ce site, celles-là comme les autres.
    for (const p of pages) {
      expect(p.contenu.match(PIED)[0], p.chemin).toBe(pied(cadre, { marque: MARQUE, chemin: p.chemin, langue: p.langue ?? 'fr' }));
      const ids = [...p.contenu.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
      expect(ids.length - new Set(ids).size, p.chemin).toBe(0);
      for (const [, cible] of p.contenu.matchAll(/url\(#([^)]+)\)/g)) expect(ids, p.chemin).toContain(cible);
      expect(ids, p.chemin).toContain('pied-ib-f-as-monaco-small-sn0-field');
    }
  });
});

// ---------- Le contact du pied ----------

// « Presse et partenariats » mène à la page Presse (et, à côté, l’adresse e-mail) ; sans page Presse, le titre seul. Les
// deux actions ambre du pied, et seulement elles. Tel qu’il est peint : les deux liens de la ligne sont soulignés (ils
// se distinguent du texte), et la page où l’on est aussi (pas seulement par sa couleur).
test.describe('le contact du pied de page', () => {
  test('« Presse et partenariats » vers la page Presse, l’adresse e-mail à côté, et les deux actions', () => {
    const cadre = lireLeCadre();
    const ligne = (html) => html.match(PIED)[0].match(/<div class="pied__contact">[\s\S]*?<\/div>/)[0];
    for (const p of PAGES_DU_CADRE) {
      const contact = ligne(lire(p.fichier));
      const enAnglais = p.langue === 'en';
      expect(contact, p.fichier).toMatch(enAnglais
        ? new RegExp(`<p><a href="/presse\\.html" hreflang="fr">${TEXTES.en.pied.contact}</a>: <a href="mailto:${MARQUE.contact}">`)
        : new RegExp(`<p><a href="/presse\\.html"( aria-current="page")?>${TEXTES.pied.contact}</a>\u00A0: <a href="mailto:${MARQUE.contact}">`));
      expect([...contact.matchAll(/class="pied__action" href="([^"]+)"/g)].map((m) => m[1]), p.fichier).toEqual(enAnglais ? ['/en/#attente', '/en/for-bars/#proposer'] : ['/#attente', '/pour-les-bars.html#proposer']);
      expect(lire(p.fichier).match(PIED)[0].match(/pied__action/g), p.fichier).toHaveLength(2);
    }
    expect(ligne(pied(cadre, { marque: MARQUE, avecPresse: false }))).toContain(`<p>${TEXTES.pied.contact}\u00A0: <a href="mailto:`);
  });

  for (const largeur of [390, 1280]) {
    test(`à ${largeur} px : l’adresse e-mail et « Presse et partenariats » soulignés, la page où l’on est aussi`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto('/presse.html');
      const lu = await page.evaluate(() => [...document.querySelectorAll('.pied__contact p a, .pied a[aria-current="page"]')]
        .map((a) => ({ texte: a.textContent.replace(/\s+/g, ' '), trait: getComputedStyle(a).textDecorationLine, courant: a.getAttribute('aria-current') })));
      expect(lu.map((l) => l.texte)).toEqual(['Presse et partenariats', 'contact@baromatch.fr', 'X : @baromatchapp', 'Baromatch in English', 'Presse et partenariats']);
      for (const l of lu) expect(l.trait, l.texte).toBe('underline');
      expect(lu.filter((l) => l.courant).map((l) => l.texte)).toEqual(['Presse et partenariats', 'Presse et partenariats']);
    });
  }
});

// Le pied, texte à 100 et 200 %, au téléphone et à l’ordinateur : aucun titre, lien ni phrase coupé en plein mot
// (« Compétitions » à 200 % sur ordinateur), et chaque lien se touche sur 44 × 44 px au moins (« Lyon », « Lille »
// prennent toute leur case).
for (const largeur of [360, 390, 1280]) {
  test(`le pied à ${largeur} px, texte à 100 et 200 % : aucun mot coupé, chaque lien de 44 × 44 px au moins`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 });
    await page.goto('/cgu.html');
    await page.evaluate(() => document.fonts.ready);
    for (const pourcent of [100, 200]) {
      const lu = await page.evaluate((p) => {
        document.documentElement.style.fontSize = `${p}%`;
        const coupes = [];
        for (const e of document.querySelectorAll('.pied h2, .pied a, .pied p')) {
          const marcheur = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
          for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
            // La ligne qui suit le bord du sous-bock (un texte de SVG) ne passe jamais à la ligne ; ses lettres montent et
            // descendent avec l’arc. Elle a sa propre mesure, plus bas (« la phrase, imprimée sur le carton »).
            if (n.parentElement.closest('svg')) continue;
            for (const mot of n.data.matchAll(/\S+/g)) {
              const plage = document.createRange();
              plage.setStart(n, mot.index);
              plage.setEnd(n, mot.index + mot[0].length);
              if (new Set([...plage.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size > 1) coupes.push(`« ${mot[0]} » dans « ${e.textContent.trim()} »`);
            }
          }
        }
        const petits = [...document.querySelectorAll('.pied a')].map((a) => ({ texte: a.textContent.trim(), r: a.getBoundingClientRect() }))
          .filter(({ r }) => r.width < 44 || r.height < 44).map(({ texte, r }) => `${texte} : ${Math.round(r.width)} × ${Math.round(r.height)}`);
        return { coupes: [...new Set(coupes)], petits };
      }, pourcent);
      expect(lu.coupes, `${pourcent} % : mots coupés`).toEqual([]);
      expect(lu.petits, `${pourcent} % : liens sous 44 px`).toEqual([]);
    }
  });
}

// Deux liens voisins d’une liste du pied se lisent comme deux : quand un lien passe à la ligne (« Comment on choisit
// les bars », puis « Comment trouver un bar qui diffuse le match », dans une colonne étroite), l’écart jusqu’au lien
// suivant reste plus grand que l’interligne, de 4 px au moins. À l’ordinateur et au téléphone, texte à 100 et 200 %.
for (const largeur of [320, 393, 1280]) {
  test(`le pied à ${largeur} px, texte à 100 et 200 % : deux liens voisins ne se lisent pas comme un seul`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 });
    await page.goto('/cgu.html');
    await page.evaluate(() => document.fonts.ready);
    let paires = 0;
    for (const pourcent of [100, 200]) {
      const lu = await page.evaluate((p) => {
        document.documentElement.style.fontSize = `${p}%`;
        const collees = [];
        let vues = 0;
        for (const liste of document.querySelectorAll('.pied__contact ul, .pied__plan ul:not(.pied__clubs), .pied__legal ul')) {
          const liens = [...liste.querySelectorAll('a')].map((a) => {
            const plage = document.createRange();
            plage.selectNodeContents(a);
            const lignes = [...plage.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
            return { texte: a.textContent.trim(), haut: lignes[0], bas: lignes.at(-1), interligne: parseFloat(getComputedStyle(a).lineHeight) - lignes[0].height };
          });
          for (const a of liens) {
            // Le lien juste en dessous, dans la même colonne.
            const dessous = liens.filter((b) => b !== a && b.haut.top >= a.bas.bottom - 0.5 && b.haut.left < a.bas.right && a.bas.left < b.haut.right)
              .sort((x, y) => x.haut.top - y.haut.top)[0];
            if (!dessous) continue;
            vues += 1;
            const ecart = dessous.haut.top - a.bas.bottom;
            if (ecart < a.interligne + 4) collees.push(`« ${a.texte} » puis « ${dessous.texte} » : ${ecart.toFixed(1)} px, l’interligne ${a.interligne.toFixed(1)} px`);
          }
        }
        return { collees, vues };
      }, pourcent);
      paires += lu.vues;
      expect(lu.collees, `${pourcent} % : liens voisins collés`).toEqual([]);
    }
    expect(paires, 'des liens voisins, l’un sous l’autre').toBeGreaterThan(5);
  });
}

// ---------- Plus d’ancien cadre ----------

// L’ancien en-tête (.entete__nav, .entete__lien) et l’ancien pied (.pied__liens) ont quitté toutes les pages publiées :
// le premier passage de l’Action « Pages des matchs » après les pages au jour les a réécrites avec le cadre neuf. Leurs
// règles de transition sont donc retirées de styles.css. Si une page les remettait, elle serait sans forme : ce test le dit.
const ANCIEN_CADRE = /class="(?:[^"]* )?(?:entete__nav|entete__lien|pied__liens)(?:[ "])/;
const pagesPubliees = () => {
  const trouvees = [];
  const parcourir = (dossier) => {
    for (const entree of readdirSync(path.join(racine, dossier), { withFileTypes: true })) {
      if (entree.name.startsWith('.') || ['node_modules', 'tests', 'test-results', 'playwright-report', 'lighthouse', 'apercu'].includes(entree.name)) continue;
      const relatif = path.join(dossier, entree.name);
      if (entree.isDirectory()) parcourir(relatif);
      else if (entree.name.endsWith('.html')) trouvees.push(relatif);
    }
  };
  parcourir('.');
  return trouvees.sort();
};

test('plus d’ancien cadre : aucune page publiée ne le porte, styles.css ne le met plus en forme', () => {
  const pages = pagesPubliees();
  expect(pages.length, 'les pages du site').toBeGreaterThan(100);
  expect(pages.filter((fichier) => ANCIEN_CADRE.test(lire(fichier))), 'des pages avec l’ancien cadre').toEqual([]);
  expect(lire('styles.css').match(/\.(?:entete__nav|entete__lien|pied__liens)\b/g) ?? [], 'des règles de l’ancien cadre').toEqual([]);
});

// ---------- La ligne d’état du pied ----------

test.describe('la ligne d’état du pied de page suit marque.json', () => {
  test('sur chaque page écrite à la main : celle de l’état de l’appli ; l’accueil n’a plus de pastille « Arrive bientôt » en haut', () => {
    const etat = (mots) => mots.pied.etat[MARQUE.appli.ouverte ? 'ouverte' : 'fermee'];
    expect(etat(TEXTES)).toBeTruthy();
    expect(etat(TEXTES.en)).toBeTruthy();
    for (const p of PAGES_DU_CADRE) expect(lire(p.fichier).match(PIED)[0], p.fichier).toContain(`<p class="pied__etat">${etat(p.langue === 'en' ? TEXTES.en : TEXTES)}</p>`);
    // Décision du propriétaire : la promesse, puis une ligne honnête dans la phrase d’ouverture, jamais une pastille d’état.
    expect(lire('index.html')).not.toContain('ouverture__statut');
  });

  test('l’appli ouverte : la phrase de l’appli ouverte, et aucune ligne tant qu’elle n’est pas écrite', async () => {
    const cadre = lireLeCadre();
    const ouverte = { ...MARQUE, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.exemple', iphone: '' } };
    expect(pied(cadre, { marque: ouverte })).not.toContain('pied__etat');
    expect(pied(cadre, { marque: MARQUE })).toContain(`<p class="pied__etat">${TEXTES.pied.etat.fermee}</p>`);
    const avecPhrase = { ...cadre, textes: { ...cadre.textes, pied: { ...cadre.textes.pied, etat: { ...cadre.textes.pied.etat, ouverte: 'Ouvert à Paris' } } } };
    expect(pied(avecPhrase, { marque: ouverte })).toContain('<p class="pied__etat">Ouvert à Paris</p>');
    // Les pages du générateur, construites avec l’appli ouverte : plus la ligne « Pas encore ouvert ».
    const { pages } = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: { ...contenuDuScenario(), marque: ouverte } });
    for (const p of pagesHtml(pages)) expect(p.contenu.match(PIED)[0], p.chemin).not.toContain('pied__etat');
  });

  // Le jour où l’appli ouvre, une page dit « Réserve ta place dans l’appli » : son cadre ne dit plus « Préviens-moi quand
  // Baromatch arrive », ni dans l’en-tête, ni dans le pied (« Proposer mon bar » reste). Les mots qui le remplaceront
  // reviennent au propriétaire ; d’ici là, rien plutôt qu’une phrase devenue fausse.
  test('l’appli ouverte : plus de « Préviens-moi » dans l’en-tête ni dans le pied, sur les pages du générateur comme sur celles écrites à la main', async () => {
    const ouverte = { ...MARQUE, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.exemple', iphone: '' } };
    const attente = TEXTES.pied.attente;
    const { pages } = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: { ...contenuDuScenario(), marque: ouverte } });
    const generees = pagesHtml(pages);
    expect(generees.some((p) => p.contenu.includes('play.google.com/store/apps/details?id=fr.baromatch.exemple')), 'les pages disent « Réserve ta place dans l’appli »').toBe(true);
    const ecrites = PAGES_DU_CADRE.map((p) => ({ chemin: p.chemin, contenu: pageAvecLeCadre(lire(p.fichier), p, { marque: ouverte }) }));
    for (const p of [...generees, ...ecrites]) {
      expect(actionDe(p.contenu), `${p.chemin} : l’action de l’en-tête`).toBeNull();
      const lePied = p.contenu.match(PIED)[0];
      const enAnglais = p.chemin.startsWith('/en/');
      expect(lePied, p.chemin).not.toContain(enAnglais ? TEXTES.en.pied.attente : attente);
      expect(lePied, p.chemin).toContain(`<a class="pied__action" href="${enAnglais ? '/en/for-bars/' : '/pour-les-bars.html'}#proposer">`);
    }
    // L’appli pas encore ouverte : les deux, comme aujourd’hui.
    expect(pied(lireLeCadre(), { marque: MARQUE })).toContain(`<a class="pied__action" href="/#attente">${attente}</a>`);
  });
});

// ---------- Les contrastes ----------

// Chaque couleur de l’en-tête et du pied, telle qu’elle est peinte, contre ce qui l’entoure : le texte à 4,5:1, le focus
// et les bords à 3:1. La nuit (une page fixe) et le jour (l’accueil), au téléphone (le bandeau) et à l’ordinateur.
const lireLesCouleurs = (page) => page.evaluate(() => {
  const fonds = (e) => {
    const couches = [];
    for (let n = e; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      couches.push(c);
      if (/^rgb\(/.test(c)) break;
    }
    return couches;
  };
  const elements = [
    ...document.querySelectorAll('.menu__lien, .entete__attente, .pied a, .pied h2, .pied__slogan, .pied__etat, .pied__legal p, .pied__marque span, .pied__contact p'),
  ].filter((e) => e.getClientRects().length > 0);
  return elements.map((e) => {
    const s = getComputedStyle(e);
    // Le focus : son contour, posé sur ce qui entoure l’élément (le contour est dehors, à 2 ou 3 px).
    e.focus({ preventScroll: true });
    const f = getComputedStyle(e);
    const focus = document.activeElement === e ? { couleur: f.outlineColor, largeur: f.outlineWidth, style: f.outlineStyle, fonds: fonds(e.parentElement) } : null;
    e.blur();
    // La phrase de la marque est écrite sur le papier du sous-bock, un cercle du dessin : son fond est celui du cercle (le fond du pied, dessous, n'est pas ce que l'œil voit).
    const papier = e.matches('.pied__slogan') ? getComputedStyle(e.parentElement.querySelector('circle[r="93"]')).fill : null;
    return { quoi: `${e.className || e.tagName} « ${e.textContent.replace(/\s+/g, ' ').trim().slice(0, 30)} »`, couleur: s.color, fonds: papier ? [papier] : fonds(e), focus };
  });
});

for (const [nom, chemin] of [['la nuit (CGU)', '/cgu.html'], ['le jour (accueil)', '/'], ['la nuit, la page où l’on est (À propos)', '/a-propos.html']]) {
  for (const largeur of [390, 1280]) {
    test(`${nom} à ${largeur} px : le texte à 4,5:1, le focus et les bords à 3:1`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto(chemin);
      // Le clavier d’abord : le contour du focus est celui du clavier (:focus-visible).
      await page.keyboard.press('Shift');
      const couleurs = await lireLesCouleurs(page);
      expect(couleurs.length).toBeGreaterThan(40);
      const faibles = [];
      for (const c of couleurs) {
        const fond = composer(c.fonds);
        const texte = rapport(poser(lireCouleur(c.couleur), fond), fond);
        if (texte < 4.5) faibles.push(`${c.quoi} : texte à ${texte.toFixed(2)}:1`);
        if (c.focus) {
          if (c.focus.style === 'none' || parseFloat(c.focus.largeur) < 2) faibles.push(`${c.quoi} : pas de contour de focus`);
          const autour = composer(c.focus.fonds);
          const anneau = rapport(poser(lireCouleur(c.focus.couleur), autour), autour);
          if (anneau < 3) faibles.push(`${c.quoi} : focus à ${anneau.toFixed(2)}:1`);
        }
      }
      expect(faibles).toEqual([]);
      // Les bords : le seul trait qui dessine un composant est celui du bandeau du bas, au téléphone, une fois le rang
      // sorti de l’écran (son haut, contre la page) ; à l’ordinateur, le menu n’a aucun bord.
      if (largeur === 390) {
        await page.evaluate(() => window.scrollTo({ top: document.querySelector('.menu').getBoundingClientRect().bottom + scrollY + 40, behavior: 'instant' }));
        await page.evaluate(() => new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); }));
        expect(await page.evaluate(() => getComputedStyle(document.querySelector('.menu__liste')).position)).toBe('fixed');
      }
      const bords = await page.evaluate(() => [...document.querySelectorAll('.menu__liste, .menu__matchs')]
        .map((e) => ({ s: getComputedStyle(e), e }))
        .filter(({ s }) => parseFloat(s.borderTopWidth) >= 1)
        .map(({ s, e }) => {
          const couches = [];
          for (let n = e.parentElement; n; n = n.parentElement) {
            const c = getComputedStyle(n).backgroundColor;
            couches.push(c);
            if (/^rgb\(/.test(c)) break;
          }
          return { quoi: e.className, bord: s.borderTopColor, dedans: s.backgroundColor, couches };
        }));
      expect(bords.length).toBe(largeur === 390 ? 1 : 0);
      for (const b of bords) {
        const page_ = composer(b.couches);
        expect(rapport(poser(lireCouleur(b.bord), poser(lireCouleur(b.dedans), page_)), page_), `${b.quoi} : son bord`).toBeGreaterThanOrEqual(3);
      }
    });
  }
}

// ---------- Les bords de l’en-tête, tels qu’ils sont peints ----------

// Le seul bord du menu, celui du bandeau du bas (son haut, contre la page), lu au pixel (tests/outils/bords-peints.mjs),
// à 3:1 au moins contre ce qui le touche, dehors et dedans, au jour (l’accueil, « Pour les bars ») comme la nuit (les
// CGU) ; le rang sous le logo et la paire des matchs n’en ont aucun. Le bandeau se lit à chaque demi-écran, du rang sorti
// jusqu’au bas de la page : sous lui passent le crème, les halos, les cartes, les bandes de nuit et les images ; la bande
// de papier de 3 px au-dessus de son trait le garde lisible sur eux.
test.describe('les bords de l’en-tête, tels qu’ils sont peints', () => {
  test.use({ deviceScaleFactor: 3 });
  const ouvrir = async (page, chemin, largeur, hauteur) => {
    await couperLAPI(page);
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto(chemin);
    await attendreLaPageFinie(page);
    await page.evaluate(() => document.fonts.ready);
  };
  for (const [nom, chemin] of [['le jour (accueil)', '/'], ['le jour (« Pour les bars »)', '/pour-les-bars.html'], ['la nuit (CGU)', '/cgu.html']]) {
    test(`${nom}, au téléphone : le rang à l’arrivée, puis le bandeau du bas tout le long de la page`, async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      const faibles = bordsTropFaibles(await mesurerLesBords(page, '.menu__liste'), 3, 'le rang, à l’arrivée : ');
      const { debut, total, ecran } = await page.evaluate(() => ({
        debut: Math.ceil(document.querySelector('.menu').getBoundingClientRect().bottom + scrollY + 40), total: document.documentElement.scrollHeight, ecran: innerHeight,
      }));
      let lus = 0;
      for (let y = debut; y < total - ecran / 2; y += Math.round(ecran / 2)) {
        await page.evaluate((haut) => window.scrollTo({ top: haut, behavior: 'instant' }), y);
        const lire = () => page.evaluate(async () => {
          await new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); });
          // « Proposer mon bar » collé en bas (« Pour les bars ») : jamais avec une autre barre fixe, le bandeau lui laisse la place.
          // Depuis le 21 décembre 2026, c’est le bandeau de la page (« Proposer mon bar », C8) : une fois paru, posé au bas de
          // l’écran, il est la seule bande fixe ; son bord se lit à son tour.
          const collant = document.getElementById('collant');
          const barre = document.querySelector('.bandeau.est-la .bandeau__barre');
          const bandeauDeLaPage = Boolean(barre) && barre.checkVisibility() && getComputedStyle(barre.parentElement).position === 'fixed' && getComputedStyle(barre.parentElement).bottom === '0px';
          return {
            fixe: getComputedStyle(document.querySelector('.menu__liste')).position === 'fixed',
            avecCollant: (Boolean(collant) && !collant.hidden && getComputedStyle(collant).display !== 'none') || bandeauDeLaPage,
            bandeauDeLaPage,
            // Sa position, pour attendre qu’il ait fini d’arriver (240 ms, feuille.css).
            haut: bandeauDeLaPage ? Math.round(barre.getBoundingClientRect().top) : null,
          };
        });
        // Le bandeau de la page paraît ou s’efface une image après le défilement : la lecture attend un état posé.
        let lu = await lire();
        for (let essai = 0; essai < 8; essai += 1) {
          await page.waitForTimeout(80);
          const encore = await lire();
          if (JSON.stringify(encore) === JSON.stringify(lu)) break;
          lu = encore;
        }
        const { fixe, avecCollant, bandeauDeLaPage } = lu;
        expect(fixe, `la page à ${y} px : le bandeau du bas${avecCollant ? ' (laisse la place à « Proposer mon bar »)' : ''}`).toBe(!avecCollant);
        lus += 1;
        if (bandeauDeLaPage) faibles.push(...bordsTropFaibles(await mesurerLesBords(page, '.bandeau.est-la .bandeau__barre'), 3, `le bandeau de la page, la page à ${y} px : `));
        else if (!avecCollant) faibles.push(...bordsTropFaibles(await mesurerLesBords(page, '.menu__liste'), 3, `le bandeau, la page à ${y} px : `));
        else lus -= 1;
      }
      expect(lus, 'le bandeau lu tout le long de la page').toBeGreaterThan(4);
      expect(faibles).toEqual([]);
    });

    // « Ce soir » et « La semaine » restent voisins, sans surlignage commun : ni fond, ni bord autour des deux (le lecteur
    // ne les prend pas pour un seul bouton, ni pour deux pages où l’on serait à la fois).
    for (const largeur of [390, 1280]) {
      test(`${nom} à ${largeur} px : la paire des matchs, sans surlignage commun`, async ({ page }) => {
        await ouvrir(page, chemin, largeur, 800);
        const mesures = await mesurerLesBords(page, '.menu__matchs');
        expect(mesures.flatMap((m) => m.cotes)).toEqual([]);
        expect(await page.evaluate(() => getComputedStyle(document.querySelector('.menu__matchs')).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
      });
    }
  }
});

// ---------- Le pied : le sous-bock, ses plis, son bas (verdict du 21 décembre : C1, C5, B-14) ----------

// Les pages que le pied doit tenir sur chaque sorte : celles écrites à la main (dans le dépôt), celles du générateur
// (construites ici, à part : les pages générées du dépôt prennent le pied neuf au prochain passage du générateur).
const A_LA_MAIN = ['/', '/pour-les-bars.html', '/a-propos.html', '/presse.html', '/cgu.html', '/confidentialite.html', '/mentions-legales.html', '/supprimer-mon-compte.html', '/404.html', '/en/for-bars/'];
const GENEREES = ['/matchs/brest-nice-2026-10-23/', '/ce-soir/', '/matchs/', '/matchs/club/psg/', '/matchs/competition/ligue-1/', '/regarder-le-match/paris/1er/', '/agenda/', '/en/matches/psg-barca-2026-10-24/'];

test.describe('le pied de page : le sous-bock, ses plis, son bas', () => {
  let site = null;
  test.beforeAll(async () => {
    const dossier = mkdtempSync(path.join(tmpdir(), 'cadre-pied-'));
    site = { dossier };
    await construireLeSiteDExemple(dossier, { rendu: null });
    site.serveur = await demarrerServeur(await portLibre(), -1, { dossier });
    site.url = (chemin) => `${site.serveur.adresse}${chemin}`;
  });
  test.afterAll(async () => {
    await site?.serveur?.arreter();
    if (site) rmSync(site.dossier, { recursive: true, force: true });
  });
  const ouvrir = async (page, chemin, largeur, hauteur = 844) => {
    await couperLAPI(page);
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto(GENEREES.includes(chemin) ? site.url(chemin) : chemin);
    await attendreLaPageFinie(page);
    await page.evaluate(() => document.fonts.ready);
  };
  // La coupe ne change pas un mot : ses lignes, mises bout à bout, sont la phrase de la marque, celle que le reste du site écrit d’un trait.
  test('la coupe du sous-bock : trois lignes en grand et une au bord, qui font ensemble la phrase entière, dans les deux langues', () => {
    for (const [coupe, slogan] of [[COUPE, MARQUE.slogan], [COUPE_EN, TEXTES.en.slogan]]) {
      expect(coupe, slogan).toHaveLength(IMPRESSION.lignes.length + 1);
      expect(coupe.join(' ')).toBe(slogan);
      // La ligne du bord est une phrase entière : le carton se lit en deux temps, jamais au milieu d’une phrase.
      expect(slogan.split(/(?<=\.) /).at(-1)).toBe(coupe.at(-1));
    }
  });

  // C5 : la phrase de la marque est du vrai texte du HTML, posé sur le sous-bock, une seule fois dans le pied ; le dessin n’en porte plus.
  test('la phrase de la marque : une fois dans le pied, en vrai texte, dans l’ordre ; le dessin du sous-bock ne l’écrit pas', async () => {
    const { pages } = await scenario();
    const blocs = [...PAGES_DU_CADRE.map((p) => [p.fichier, lire(p.fichier)]), ...pagesHtml(pages).map((p) => [p.chemin, p.contenu])];
    for (const [nom, html] of blocs) {
      const lePied = html.match(PIED)[0];
      // En anglais, la phrase de cadre.json ; ailleurs, celle de marque.json.
      const enAnglais = nom.replace(/^\//, '').startsWith('en/');
      const [coupe, slogan] = enAnglais ? [COUPE_EN, TEXTES.en.slogan] : [COUPE, MARQUE.slogan];
      expect(lePied.match(/<p class="pied__slogan">/g), `${nom} : un seul paragraphe de phrase`).toHaveLength(1);
      const paragraphe = phraseDuPied(html);
      expect(lue(paragraphe), `${nom} : lue d’un trait, la phrase entière`).toBe(slogan);
      expect([...paragraphe.matchAll(/<span>([^<]*)<\/span>/g)].map((m) => m[1]), `${nom} : les lignes du milieu`).toEqual(coupe.slice(0, -1).map(echapper));
      expect([...paragraphe.matchAll(/<textPath [^>]*>([^<]*)<\/textPath>/g)].map((m) => m[1]), `${nom} : la ligne du bord`).toEqual([echapper(coupe.at(-1))]);
      // Elle n’est cachée à personne : ni aux lecteurs d’écran, ni par un attribut.
      expect(paragraphe, nom).not.toMatch(/aria-hidden|aria-label|\bhidden\b/);
      const dessin = lePied.match(/<svg class="sb__dessin"[\s\S]*?<\/svg>/)[0];
      for (const mots of coupe) {
        expect(lePied.split(`>${echapper(mots)}<`).length - 1, `${nom} : « ${mots} » une seule fois`).toBe(1);
        expect(dessin, `${nom} : le dessin n’écrit pas « ${mots} »`).not.toContain(mots);
      }
      expect(dessin, `${nom} : aucune ligne de texte au milieu du carton`).not.toContain('sb__mot');
      // Le carton porte le nom de la marque, et lui seul.
      expect(lue(dessin), nom).toBe('Baromatch');
    }
    // La phrase suit marque.json : une autre coupe, d’autres lignes (aucune n’est écrite en dur dans le pied).
    const autre = pied(lireLeCadre(), { marque: { ...MARQUE, sousBock: ['Un', 'deux,', 'trois.', 'Quatre !'] } });
    expect(lue(phraseDuPied(autre))).toBe('Un deux, trois. Quatre !');
    expect(autre).not.toContain(COUPE[0]);
  });

  // Mesuré sur l’encre, telle qu’elle est peinte : le rang des lignes, leur taille, et l’air entre elles (tests/outils/encre-du-carton.mjs).
  test.describe('la phrase, imprimée sur le carton', () => {
    test.use({ deviceScaleFactor: 3 });
    for (const [chemin, langue] of [['/cgu.html', 'en français'], ['/en/for-bars/', 'en anglais']]) {
      for (const largeur of [320, 360, 390, 430, 1280]) {
        test(`${langue}, à ${largeur} px, texte à 100 et 200 % : chaque ligne entière et lisible, aucune lettre n’en touche une autre ni le liseré`, async ({ page }) => {
          await ouvrir(page, chemin, largeur, 800);
          // Un lecteur d’écran la lit d’une traite, la ligne du bord comprise : ni image annoncée, ni ligne sautée.
          expect(await page.locator('.pied__sb').ariaSnapshot()).toBe(`- paragraph: ${langue === 'en anglais' ? TEXTES.en.slogan : MARQUE.slogan}`);
          for (const pourcent of [100, 200]) {
            const lu = await page.evaluate((p) => {
              document.documentElement.style.fontSize = `${p}%`;
              const lignes = [...document.querySelectorAll('.pied__slogan span')].map((e) => {
                const plage = document.createRange();
                plage.selectNodeContents(e);
                return { rangs: new Set([...plage.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size, police: parseFloat(getComputedStyle(e).fontSize) };
              });
              // La ligne du bord : ses lettres suivent un arc, dans un dessin de 200 unités posé sur le carton.
              const svg = document.querySelector('.pied__slogan svg');
              const mots = svg.querySelector('textPath');
              return {
                lignes,
                bord: { police: parseFloat(getComputedStyle(mots).fontSize) * (svg.clientWidth / 200), lettres: mots.getNumberOfChars(), longueur: mots.getComputedTextLength(), arc: svg.querySelector('path').getTotalLength() },
              };
            }, pourcent);
            const lisible = pourcent === 200 ? 28 : 14;
            expect(lu.lignes.map((x) => x.rangs), `${pourcent} % : aucune ligne coupée`).toEqual([1, 1, 1]);
            // La première phrase se lit d’abord : ses lettres sont plus grandes que celles du bord, d’une moitié au moins.
            for (const { police } of lu.lignes) expect(police / lu.bord.police, `${pourcent} % : les grandes lignes d’abord`).toBeGreaterThan(1.5);
            expect(lu.bord.police, `${pourcent} % : la plus petite ligne se lit (elle suit la taille du texte)`).toBeGreaterThanOrEqual(lisible);
            // Un texte plus long que son arc perd ses premières et ses dernières lettres : il lui reste de la place.
            expect(lu.bord.lettres).toBe((langue === 'en anglais' ? COUPE_EN : COUPE).at(-1).length);
            expect(lu.bord.longueur, `${pourcent} % : la ligne du bord tient sur son arc`).toBeLessThan(lu.bord.arc * 0.9);
            const { rayons, ecarts } = await mesurerLEncre(page, {
              carton: '.pied__sb .sb__carton',
              lignes: { nom: '.pied__sb .sb__bord', un: '.pied__slogan span:nth-of-type(1)', deux: '.pied__slogan span:nth-of-type(2)', trois: '.pied__slogan span:nth-of-type(3)', bord: '.pied__slogan svg' },
            });
            for (const [ligne, rayon] of Object.entries(rayons)) expect(rayon, `${pourcent} % : « ${ligne} » en deçà du liseré`).toBeLessThan(90.5);
            for (const [paire, ecart] of Object.entries(ecarts)) expect(ecart, `${pourcent} % : l’air entre ${paire}`).toBeGreaterThan(2.5);
          }
        });
      }
    }

    // Une page des matchs que le robot n’a pas encore refaite a le pied d’avant, en trois lignes, sous la feuille d’aujourd’hui.
    for (const largeur of [390, 1280]) {
      test(`une page pas encore refaite, à ${largeur} px : l’ancienne phrase garde ses mesures, en deçà du liseré et loin du nom`, async ({ page }) => {
        await ouvrir(page, '/cgu.html', largeur, 800);
        await page.locator('.pied__slogan').evaluate((e) => { e.innerHTML = '<span>Ton match.</span> <span>Ton bar.</span> <span>Ce soir.</span>'; });
        const { rayons, ecarts } = await mesurerLEncre(page, {
          carton: '.pied__sb .sb__carton',
          lignes: { nom: '.pied__sb .sb__bord', un: '.pied__slogan span:nth-of-type(1)', deux: '.pied__slogan span:nth-of-type(2)', trois: '.pied__slogan span:nth-of-type(3)' },
        });
        for (const [ligne, rayon] of Object.entries(rayons)) expect(rayon, `« ${ligne} » en deçà du liseré`).toBeLessThan(90.5);
        for (const [paire, ecart] of Object.entries(ecarts)) expect(ecart, `l’air entre ${paire}`).toBeGreaterThan(2.5);
      });
    }
  });

  // C5 : la rangée des clubs passe à la ligne : aucune pastille coupée ni glissée hors de l’écran, aucun défilement de côté.
  for (const largeur of [320, 360, 375, 390, 412, 430]) {
    test(`les clubs du pied à ${largeur} px, texte à 100 et 200 % : la rangée passe à la ligne, aucune pastille coupée`, async ({ page }) => {
      await ouvrir(page, '/cgu.html', largeur, 800);
      for (const pourcent of [100, 200]) {
        const lu = await page.evaluate((p) => {
          document.documentElement.style.fontSize = `${p}%`;
          const liste = document.querySelector('.pied__clubs');
          const pastilles = [...liste.querySelectorAll('.pied__club')].map((a) => a.getBoundingClientRect());
          return {
            defile: liste.scrollWidth > liste.clientWidth + 1 || document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
            hors: pastilles.filter((r) => r.left < -0.5 || r.right > document.documentElement.clientWidth + 0.5).length,
            rangs: new Set(pastilles.map((r) => Math.round(r.top))).size,
            n: pastilles.length,
          };
        }, pourcent);
        expect(lu.n, 'les clubs du pied').toBeGreaterThanOrEqual(8);
        expect(lu.defile, `${pourcent} % : la rangée ne défile pas de côté`).toBe(false);
        expect(lu.hors, `${pourcent} % : pastilles hors de l’écran`).toBe(0);
        expect(lu.rangs, `${pourcent} % : la rangée passe à la ligne, sur trois rangs au plus`).toBeGreaterThanOrEqual(2);
        expect(lu.rangs).toBeLessThanOrEqual(pourcent === 200 ? 5 : 3);
      }
    });
  }

  // B-14 : au téléphone, trois plis fermés (« Compétitions », « Villes », « Baromatch ») ; sur un grand écran, leurs listes se lisent d’office.
  test('au téléphone, trois plis fermés ; leurs listes sont cachées, puis lues quand on les ouvre', async ({ page }) => {
    await ouvrir(page, '/cgu.html', 390);
    const plis = page.locator('.pied__pli');
    await expect(plis).toHaveCount(3);
    expect(await plis.evaluateAll((l) => l.map((d) => d.querySelector('summary').textContent.trim()))).toEqual([TEXTES.pied.competitions, TEXTES.pied.villes, TEXTES.pied.baromatch]);
    for (let i = 0; i < 3; i += 1) {
      expect(await plis.nth(i).evaluate((d) => d.open), `le pli ${i} est fermé`).toBe(false);
      await expect(plis.nth(i).locator('a').first(), `le pli ${i} : ses liens sont cachés`).toBeHidden();
    }
  });

  test('au téléphone, un pli s’ouvre et se ferme au clavier (Tab, Entrée, espace), son contour de focus se voit', async ({ page }) => {
    await ouvrir(page, '/cgu.html', 390);
    const pli = page.locator('.pied__pli').first();
    const resume = pli.locator('summary');
    await resume.focus();
    await page.keyboard.press('Shift');
    expect(await page.evaluate(() => document.activeElement.tagName), 'le résumé prend le focus').toBe('SUMMARY');
    const contour = await resume.evaluate((e) => { const s = getComputedStyle(e); return { style: s.outlineStyle, largeur: parseFloat(s.outlineWidth) }; });
    expect(contour.style).not.toBe('none');
    expect(contour.largeur).toBeGreaterThanOrEqual(2);
    await page.keyboard.press('Enter');
    expect(await pli.evaluate((d) => d.open), 'Entrée ouvre').toBe(true);
    await expect(pli.locator('a').first(), 'ses liens se voient').toBeVisible();
    await page.keyboard.press('Space');
    expect(await pli.evaluate((d) => d.open), 'l’espace referme').toBe(false);
    // Tab : du premier résumé au suivant, puis (ouvert) aux liens du pli.
    await resume.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement.closest('details')?.isSameNode(document.querySelector('.pied__pli'))), 'Tab entre dans le pli ouvert').toBe(true);
  });

  test('sur un grand écran, les trois listes se lisent sans rien ouvrir, et leurs titres ne sont plus des contrôles', async ({ page }) => {
    await ouvrir(page, '/cgu.html', 1280, 900);
    const plis = page.locator('.pied__pli');
    for (let i = 0; i < 3; i += 1) await expect(plis.nth(i).locator('a').first(), `le pli ${i} : sa liste se lit`).toBeVisible();
    // Le titre n’est plus un contrôle : sans boîte, il ne prend pas le focus (le clavier ne s’arrête sur rien qui ne fasse rien).
    expect(await plis.first().evaluate((d) => { const t = d.querySelector('summary'); t.focus(); return { affichage: getComputedStyle(t).display, focus: document.activeElement === t }; })).toEqual({ affichage: 'contents', focus: false });
    expect(await page.evaluate(() => [...document.querySelectorAll('.pied summary')].filter((t) => t.getClientRects().length > 0).length), 'aucun résumé peint comme un contrôle').toBe(0);
  });

  // B-14 : le pied tient sur un écran de téléphone (844 px), bas dégagé du bandeau compris ; aussi avec la zone basse d’un iPhone.
  for (const chemin of [...A_LA_MAIN, ...GENEREES]) {
    test(`${chemin} : au téléphone (390 × 844) le pied tient sur un écran, dernière ligne dégagée du bandeau du bas`, async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      for (const zone of ['0px', '34px']) {
        const lu = await page.evaluate(async (z) => {
          document.documentElement.style.setProperty('--zone-basse', z);
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
          await new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); });
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
          const droits = [...document.querySelectorAll('.pied__legal p')].pop();
          const liste = document.querySelector('.menu__liste');
          return {
            hauteur: document.querySelector('.pied').getBoundingClientRect().height,
            droits: droits.textContent.trim(),
            bas: droits.getBoundingClientRect().bottom,
            haut: getComputedStyle(liste).position === 'fixed' ? liste.getBoundingClientRect().top : null,
            ecran: innerHeight,
          };
        }, zone);
        expect(lu.droits).toBe('© 2026 Baromatch');
        expect(lu.hauteur, `zone basse ${zone} : le pied tient en ${lu.ecran} px`).toBeLessThanOrEqual(lu.ecran);
        expect(lu.haut, `zone basse ${zone} : le bandeau du bas est fixé au bord de l’écran`).not.toBeNull();
        expect(lu.bas, `zone basse ${zone} : « © 2026 Baromatch » finit au-dessus du bandeau`).toBeLessThanOrEqual(lu.haut - 8);
      }
    });
  }

  // C1 : à 200 %, le bas de page reste dégagé du bandeau (qui grandit avec le texte).
  for (const chemin of ['/', '/cgu.html', '/pour-les-bars.html', '/matchs/brest-nice-2026-10-23/', '/matchs/club/psg/']) {
    test(`${chemin} : texte à 200 %, la dernière ligne est entière au-dessus du bandeau du bas`, async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
      // Sur « Pour les bars », un observateur laisse la place au bandeau une image ou deux après le défilement : on lit
      // une fois le bandeau posé.
      await expect(page.locator('.menu__liste'), 'le bandeau est fixé').toHaveCSS('position', 'fixed');
      const lu = await page.evaluate(async () => {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
        await new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); });
        const droits = [...document.querySelectorAll('.pied__legal p')].pop().getBoundingClientRect();
        const liste = document.querySelector('.menu__liste');
        return { bas: droits.bottom, haut: getComputedStyle(liste).position === 'fixed' ? liste.getBoundingClientRect().top : null };
      });
      expect(lu.haut, 'le bandeau est fixé').not.toBeNull();
      expect(lu.bas).toBeLessThanOrEqual(lu.haut - 8);
    });
  }

  // Aucun lien ambre dans le pied (l’ambre est pour l’action du visiteur) : ni au repos, ni la page où l’on est, ni les actions.
  for (const chemin of ['/', '/cgu.html', '/a-propos.html', '/matchs/brest-nice-2026-10-23/']) {
    for (const largeur of [390, 1280]) {
      test(`${chemin} à ${largeur} px : aucun lien ambre dans le pied`, async ({ page }) => {
        await ouvrir(page, chemin, largeur, 900);
        const ambres = await page.evaluate((ambre) => [...document.querySelectorAll('.pied a')].filter((a) => a.getClientRects().length || a.closest('details')).map((a) => {
          const s = getComputedStyle(a);
          return [s.color, s.textDecorationColor, s.borderTopColor, s.backgroundColor].some((c) => c === ambre) ? a.textContent.trim() : null;
        }).filter(Boolean), AMBRE);
        expect(ambres).toEqual([]);
      });
    }
  }
});

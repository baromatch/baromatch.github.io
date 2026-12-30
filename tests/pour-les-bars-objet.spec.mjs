// « Pour les bars » et sa jumelle anglaise : les objets de la page (« L'objet » du 21 décembre 2026, puis « Carton, sous la lampe » du
// 22). Chaque règle a son essai, qui échouait avant et passe après.
//   C6  les écrans de la porte et de la Console ne sont pas demandés au premier chargement (la page tient son budget), et
//       arrivent à l'approche, à leur place, à deux fois leur largeur ;
//   C8  le titre grandit avec le texte et reste le plus grand à 200 % ; chaque heure de la soirée est écrite au repos ; les
//       contours des champs et des commandes tiennent 3:1 ;
//   C3  un seul bouton plein ambre à la fois dans l'écran : « Proposer mon bar », celui du premier écran puis celui du bandeau ;
//       l'envoi est de nuit sur le papier ; tous du rayon de la capsule, d'au moins 44 px ;
//   B-9 dans la salle, l'ambre n'est qu'aux places de Baromatch ;
//   D4  « Pour démarrer » est une liste numérotée, pas trois cartes.
// Le serveur est simulé (page.route) : aucun essai n'écrit à l'API de production.
import { test, expect } from '@playwright/test';
import { laPoliceEstLa } from './outils/attente.mjs';
import { lireCouleur, poser, rapport } from './outils/contraste.mjs';
import { lirePng } from './outils/pixels-peints.mjs';

const FR = '/pour-les-bars.html';
const EN = '/en/for-bars/';
const API = 'https://api-production-8ce4.up.railway.app/**';
const AMBRE = 'rgb(255, 177, 61)';
const NUIT = 'rgb(10, 11, 16)';
const BLANC = 'rgb(247, 247, 249)';

// La page finie : la police, la feuille de la suite (pour-les-bars.css) et le formulaire affiché.
const ouvrir = async (page, chemin, largeur = 390, hauteur = 844) => {
  await page.route(API, (route) => route.abort());
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.goto(chemin);
  await page.waitForFunction(laPoliceEstLa);
  await page.waitForFunction(() => [...document.styleSheets].some((s) => (s.href ?? '').endsWith('/pour-les-bars.css') && s.cssRules.length > 0)
    && getComputedStyle(document.getElementById('demande')).visibility !== 'hidden');
};

test.describe('C6 : les écrans de la porte et de la Console', () => {
  test('ne sont pas demandés au premier chargement : le HTML les garde dans un <noscript>, avec leur largeur et leur hauteur', async ({ page }) => {
    const demandees = [];
    page.on('request', (r) => { if (r.url().includes('/img/bars/')) demandees.push(r.url()); });
    await ouvrir(page, FR);
    await page.waitForLoadState('networkidle');
    expect(demandees, 'aucun écran de la porte ni de la Console avant l’approche du bloc').toEqual([]);
    await expect(page.locator('.outil__ecran img')).toHaveCount(0);
    // L’affiche du kit attend de la même façon (22 décembre 2026) : 35 Ko qu’un navigateur, selon sa version, demandait dès l’arrivée.
    await expect(page.locator('.affiche-demo noscript[data-ecrans]')).toHaveCount(1);
    await expect(page.locator('.affiche-demo img')).toHaveCount(0);
    const notes = await page.locator('.outil__ecran noscript[data-ecrans]').evaluateAll((l) => l.map((n) => n.textContent));
    expect(notes).toHaveLength(2);
    // La porte : l’écran du scanner et « C’est bon » ; la Console : « Ce soir » et l’Historique. Chacun avec width et height (la place
    // est gardée).
    expect(notes[0].match(/<img /g)).toHaveLength(2);
    expect(notes[1].match(/<img /g)).toHaveLength(2);
    for (const img of notes.join('').match(/<img [^>]*>/g)) {
      expect(img, img).toMatch(/ width="\d+" height="\d+"/);
      expect(img, img).toMatch(/ srcset="[^"]+ \d+w, [^"]+ \d+w"/);
      expect(img, img).toMatch(/ alt="[^"]{20,}"/);
    }
    // Au téléphone, la Console a ses propres captures, prises à la largeur d’un téléphone : leur place est gardée aussi.
    expect(notes[1].match(/<source [^>]*>/g)).toEqual(['ce-soir', 'historique'].map((nom) => `<source media="(max-width: 39.99em)" srcset="/img/bars/console-${nom}-telephone-760.webp" width="760" height="1158">`));
  });

  // 22 décembre 2026 : au téléphone, la capture large était coupée à droite (« personnes par tranche de 5 min · en… »), deux compteurs sur
  // cinq avec. Une image prise par « cover » s’affiche plus large que son cadre dès que ses proportions diffèrent : ici, jamais.
  for (const largeur of [320, 360, 390, 412, 600, 640, 768, 1024, 1440]) {
    test(`à ${largeur} px, aucun mot de la Console n’est coupé par le bord de son cadre : ni ce soir, ni l’Historique`, async ({ page }) => {
      for (const chemin of largeur === 390 ? [FR, EN] : [FR]) {
        await ouvrir(page, chemin, largeur, 900);
        await page.locator('#outils').scrollIntoViewIfNeeded();
        await expect(page.locator('.outil__cadre--console img')).toHaveCount(2);
        await page.waitForFunction(() => [...document.querySelectorAll('.outil__cadre--console img')].every((i) => i.complete && i.naturalWidth > 0));
        const lus = await page.locator('.outil__cadre--console img').evaluateAll((l) => Promise.all(l.map(async (i) => {
          const cadre = i.closest('.outil__ecran').getBoundingClientRect();
          const image = i.getBoundingClientRect();
          // Les vraies dimensions du fichier : avec « srcset », naturalWidth et naturalHeight sont ramenés à l’affichage, et arrondis.
          const fichier = new Image();
          fichier.src = i.currentSrc;
          await fichier.decode();
          const large = Math.max(image.width, image.height * fichier.naturalWidth / fichier.naturalHeight);
          return { src: i.currentSrc.split('/').pop(), coupe: Math.round(large - cadre.width), rempli: image.width >= cadre.width - 1 && image.height >= cadre.height - 1 };
        })));
        expect(lus.map((l) => [l.coupe, l.rempli]), JSON.stringify(lus)).toEqual([[0, true], [0, true]]);
        // Celle du patron, sur son téléphone, sous 640 px ; celle de l’ordinateur au-delà.
        for (const lu of lus) expect(/-telephone-/.test(lu.src), lu.src).toBe(largeur < 640);
      }
    });
  }

  test('arrivent à l’approche du bloc, à leur place (rien ne bouge), à deux fois leur largeur d’affichage', async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await contexte.newPage();
    await ouvrir(page, FR);
    const cadres = () => page.locator('.outil__cadre').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)]; }));
    const avant = await cadres();
    await page.locator('#outils').scrollIntoViewIfNeeded();
    await expect(page.locator('.outil__ecran img')).toHaveCount(4);
    await page.waitForFunction(() => [...document.querySelectorAll('.outil__ecran img')].every((i) => i.complete && i.naturalWidth > 0));
    expect(await cadres(), 'les cadres ne bougent pas quand les images arrivent').toEqual(avant);
    // Le fichier choisi (sa largeur est dans son nom : -600, -760, -1280) fait deux fois la largeur d’affichage au moins (écran à deux
    // pixels par point).
    const lus = await page.locator('.outil__ecran img').evaluateAll((l) => l.map((i) => ({ src: i.currentSrc.split('/').pop(), fichier: Number(i.currentSrc.match(/-(\d+)\.webp$/)[1]), affichee: Math.round(Math.max(i.offsetWidth, i.offsetHeight * i.naturalWidth / i.naturalHeight)) })));
    for (const lu of lus) expect(lu.fichier, JSON.stringify(lu)).toBeGreaterThanOrEqual(2 * lu.affichee);
    expect(lus.map((l) => l.src)).toEqual(['porte-scanner-600.webp', 'porte-c-est-bon-600.webp', 'console-ce-soir-telephone-760.webp', 'console-historique-telephone-760.webp']);
    await contexte.close();
  });

  test('sans JavaScript, les quatre écrans sont dans la page, avec leur taille', async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await contexte.newPage();
    await page.goto(FR);
    const images = await page.locator('.outil__ecran img').evaluateAll((l) => l.map((i) => [i.getAttribute('width'), i.getAttribute('height'), i.getAttribute('loading')]));
    expect(images).toEqual([['300', '649', 'lazy'], ['300', '649', 'lazy'], ['640', '326', 'lazy'], ['640', '326', 'lazy']]);
    await contexte.close();
  });
});

for (const [nom, chemin] of [['en français', FR], ['en anglais', EN]]) {
  test.describe(`le titre, ${nom}`, () => {
    for (const largeur of [320, 360, 390, 768, 1440]) {
      test(`à ${largeur} px, il grandit avec le texte et reste le plus grand à 150 % et à 200 %, sans mot coupé`, async ({ page }) => {
        await ouvrir(page, chemin, largeur, 800);
        const lire = () => page.evaluate(() => {
          const h1 = document.querySelector('h1');
          let max = 0;
          let qui = '';
          for (const e of document.querySelectorAll('main *, .pied *')) {
            if (e.closest('h1, svg') || !e.checkVisibility({ checkVisibilityCSS: true })) continue;
            if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
            const f = parseFloat(getComputedStyle(e).fontSize);
            if (f > max) { max = f; qui = `${e.tagName.toLowerCase()}.${e.className}`; }
          }
          return { titre: parseFloat(getComputedStyle(h1).fontSize), max, qui, coupe: [...h1.querySelectorAll('span')].filter((s) => s.scrollWidth > s.clientWidth + 1).length, deborde: h1.scrollWidth > h1.clientWidth + 1 };
        });
        const tailles = [];
        for (const pourcent of [100, 150, 200]) {
          await page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pourcent);
          const lu = await lire();
          tailles.push(lu.titre);
          expect(lu.titre, `à ${pourcent} % : le titre (${lu.titre} px) est le plus grand texte, devant ${lu.qui} (${lu.max} px)`).toBeGreaterThanOrEqual(lu.max);
          expect(lu.coupe, `à ${pourcent} % : une ligne du titre dépasse sa boîte (un mot coupé)`).toBe(0);
          expect(lu.deborde, `à ${pourcent} % : le titre déborde`).toBe(false);
        }
        expect(tailles[1], 'le titre grandit à 150 %').toBeGreaterThan(tailles[0]);
        expect(tailles[2], 'et à 200 %').toBeGreaterThan(tailles[1]);
      });
    }
  });

  test.describe(`les boutons pleins, ${nom}`, () => {
    test('l’ambre plein n’est qu’à « Proposer mon bar », un seul à la fois dans l’écran : celui du premier écran, puis celui du bandeau ; l’envoi est de nuit sur le papier, du rayon de la capsule', async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      const pleins = () => page.evaluate((ambre) => {
        const tous = [...document.querySelectorAll('a, button, input, [role=button]')].filter((e) => !e.closest('.pied, .lien-evitement') && getComputedStyle(e).backgroundColor === ambre && e.checkVisibility({ visibilityProperty: true }));
        const nom = (e) => `${e.tagName.toLowerCase()}.${e.className}`;
        return { page: tous.map(nom), ecran: tous.filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }).map(nom) };
      }, AMBRE);
      expect(await pleins()).toEqual({ page: ['a.capsule'], ecran: ['a.capsule'] });
      // Le bandeau n’est dans la page qu’une fois la salle et le bouton partis : on y descend, puis on lit tout. Il monte du bas de
      // l’écran en un quart de seconde : on lui laisse le temps d’y entrer.
      await page.evaluate(() => document.querySelector('.conditions').scrollIntoView());
      await expect(page.locator('.bandeau')).toHaveClass(/est-la/);
      await expect.poll(pleins).toEqual({ page: ['a.bandeau__action', 'a.capsule'], ecran: ['a.bandeau__action'] });
      const lu = await page.evaluate(() => {
        const s = (selecteur) => { const e = document.querySelector(selecteur); const c = getComputedStyle(e); const r = e.getBoundingClientRect(); return { fond: c.backgroundColor, texte: c.color, rayon: c.borderTopLeftRadius, hauteur: Math.round(r.height) }; };
        return { capsule: s('.ouverture-bars .actions .capsule'), envoi: s('#demande-envoyer'), bandeau: s('.bandeau__action') };
      });
      expect(lu.capsule.fond).toBe(AMBRE);
      for (const [bouton, fond, texte, contraste] of [[lu.envoi, NUIT, BLANC, 15], [lu.bandeau, AMBRE, NUIT, 10]]) {
        expect(bouton.fond).toBe(fond);
        expect(bouton.texte).toBe(texte);
        expect(rapport(lireCouleur(texte), lireCouleur(fond))).toBeGreaterThan(contraste);
        expect(bouton.rayon).toBe(lu.capsule.rayon);
        expect(bouton.hauteur, 'au moins 44 px').toBeGreaterThanOrEqual(44);
      }
      expect(lu.envoi.hauteur, 'l’envoi a la hauteur de la capsule').toBe(lu.capsule.hauteur);
    });

    test('survolés, l’envoi reste de nuit (#23252F, le texte blanc), le bandeau ambre (#FFC163, comme « Proposer mon bar » du premier écran, le texte de nuit), à 4,5:1 au moins', async ({ page }) => {
      await ouvrir(page, chemin, 1280, 900);
      const lire = (selecteur) => page.locator(selecteur).evaluate((e) => ({ survole: e.matches(':hover'), fond: getComputedStyle(e).backgroundColor, texte: getComputedStyle(e).color }));
      // Le bandeau (en haut à l’ordinateur) : il paraît quand la salle et le bouton de la page sont partis.
      await page.locator('.conditions').first().scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollBy(0, 500));
      await expect(page.locator('.bandeau')).toHaveClass(/est-la/);
      await page.locator('.bandeau__action').hover();
      await expect.poll(async () => (await lire('.bandeau__action')).fond).toBe('rgb(255, 193, 99)');
      const bandeau = await lire('.bandeau__action');
      await page.locator('#demande-envoyer').scrollIntoViewIfNeeded();
      await page.locator('#demande-envoyer').hover();
      await expect.poll(async () => (await lire('#demande-envoyer')).fond).toBe('rgb(35, 37, 47)');
      const envoi = await lire('#demande-envoyer');
      for (const [lu, fond, texte] of [[bandeau, 'rgb(255, 193, 99)', NUIT], [envoi, 'rgb(35, 37, 47)', BLANC]]) {
        expect(lu.survole).toBe(true);
        expect(lu.fond).toBe(fond);
        expect(lu.texte).toBe(texte);
        expect(rapport(lireCouleur(lu.texte), lireCouleur(lu.fond))).toBeGreaterThanOrEqual(4.5);
      }
    });
  });
}

test.describe('le bandeau, au téléphone', () => {
  test('ce qu’on amène en bas de l’écran s’arrête au-dessus de la bande, et rien d’autre n’est fixe en bas', async ({ page }) => {
    await ouvrir(page, FR, 390, 844);
    await page.locator('.conditions').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 400));
    const bandeau = page.locator('.bandeau');
    await expect(bandeau).toHaveClass(/est-la/);
    const haut = await page.locator('.bandeau__barre').evaluate((b) => b.getBoundingClientRect().top);
    // La bande fait plus de 44 px, sa couleur est celle de la page (la nuit, comme le bandeau du bas qu’elle remplace), un trait clair
    // la détache du papier.
    expect(await page.locator('.bandeau__barre').evaluate((b) => b.getBoundingClientRect().height)).toBeGreaterThanOrEqual(52);
    expect(await page.locator('.bandeau__barre').evaluate((b) => getComputedStyle(b).backgroundColor)).toBe(NUIT);
    expect(await page.locator('.bandeau__barre').evaluate((b) => getComputedStyle(b).boxShadow)).toMatch(/^rgba\(255, 255, 255, 0\.\d+\) 0px -1px 0px 0px/);
    // (Plus bas que la deuxième question, le formulaire arrive à l’écran, et la bande s’efface devant lui.)
    for (const selecteur of ['.conditions__liste a', '.marche .chapo', '.question:nth-child(2)']) {
      const bas = await page.locator(selecteur).first().evaluate((e) => { e.scrollIntoView({ block: 'end' }); return e.getBoundingClientRect().bottom; });
      await expect(bandeau).toHaveClass(/est-la/);
      expect(bas, `${selecteur} : son bord bas, amené en bas de l’écran, est au-dessus de la bande (${haut})`).toBeLessThanOrEqual(haut + 1);
    }
  });
});

for (const [nom, chemin] of [['en français', FR], ['en anglais', EN]]) {
  test(`le bandeau attend le premier défilement, ${nom} : au texte à 200 % le bouton de la page est sous l’écran, et rien n’est fixe à l’arrivée`, async ({ page }) => {
    await ouvrir(page, chemin, 390, 844);
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    // Le bouton de la page, et la salle, sont sous le premier écran : sans cette règle le bandeau paraîtrait d’emblée.
    expect(await page.locator('.ouverture-bars .actions .capsule, .ouverture-bars__promesse .capsule').first().evaluate((b) => b.getBoundingClientRect().top)).toBeGreaterThan(844);
    await page.waitForTimeout(600);
    await expect(page.locator('.bandeau')).not.toHaveClass(/est-la/);
    expect(await page.locator('.menu__liste').evaluate((m) => getComputedStyle(m).position)).toBe('static');
    // La salle et le bouton de la page sont partis : le bandeau paraît.
    await page.locator('.conditions').first().scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 400));
    await expect(page.locator('.bandeau')).toHaveClass(/est-la/);
  });
}

test.describe('les contours : 3:1 au moins', () => {
  test('les champs, les boutons des places, la lecture, les boutons des écrans ; l’ambre ne cerne aucun d’eux', async ({ page }) => {
    await ouvrir(page, FR, 1280, 900);
    await page.locator('.pas').scrollIntoViewIfNeeded();
    const lu = await page.evaluate(() => {
      // Le fond tel qu’il est peint : les fonds translucides des parents posés les uns sur les autres, du plus proche à la nuit de la page.
      const fondDe = (e) => {
        const couches = [];
        for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)') couches.push(c); if (/^rgb\(/.test(c)) break; }
        const nombres = (c) => c.match(/[\d.]+/g).map(Number);
        let dessous = [10, 11, 16];
        for (const c of couches.reverse()) { const [r, v, b, a = 1] = nombres(c); dessous = [r * a + dessous[0] * (1 - a), v * a + dessous[1] * (1 - a), b * a + dessous[2] * (1 - a)]; }
        return `rgb(${dessous.join(', ')})`;
      };
      // Le contour d’une commande : la bordure, le trait intérieur de son ombre (« inset 0 0 0 1.5px … »), ou son fond plein.
      const contour = (selecteur) => {
        const e = document.querySelector(selecteur); const c = getComputedStyle(e);
        const ombre = c.boxShadow.match(/(rgba?\([^)]+\)) 0px 0px 0px 1\.?\d*px inset/);
        const plein = /^rgb\(/.test(c.backgroundColor) ? c.backgroundColor : null;
        return { quoi: selecteur, contour: parseFloat(c.borderTopWidth) > 0 && c.borderTopColor !== 'rgba(0, 0, 0, 0)' ? c.borderTopColor : ombre?.[1] ?? plein, fond: fondDe(e.parentElement) };
      };
      return ['#demande-bar', '.pas__bouton', '.lecture__bouton', '.outil__bouton'].map(contour);
    });
    for (const { quoi, contour, fond } of lu) {
      expect(contour, `${quoi} : un contour`).toBeTruthy();
      const c = lireCouleur(contour);
      const f = lireCouleur(fond);
      const vu = poser(c, f);
      expect(rapport(vu, f), `${quoi} : ${contour} sur ${fond}`).toBeGreaterThanOrEqual(3);
      expect(`${c.r},${c.v},${c.b}`).not.toBe('255,177,61');
    }
  });
});

test.describe('la salle : l’ambre n’est qu’aux places de Baromatch', () => {
  test('en ligne, gardée, arrivé : de l’ambre ; sans réservation, le reste de la salle, la salle elle-même : aucun', async ({ page }) => {
    await ouvrir(page, FR, 1280, 900);
    await page.waitForFunction(() => document.querySelector('.salle-soir')?.hasAttribute('data-vivant'));
    await page.waitForTimeout(600);
    const lu = await page.evaluate(() => {
      const s = (selecteur) => { const c = getComputedStyle(document.querySelector(selecteur)); return `${c.backgroundColor} ${c.backgroundImage} ${c.boxShadow}`; };
      return Object.fromEntries(['.salle i[data-e=e]', '.salle i[data-e=g]', '.salle i[data-e=a]', '.salle i[data-e=s]', '.salle i[data-e=l]', '.salle', '.salle__tables', '.salle__tables b', '.veillee'].map((q) => [q, s(q).includes('255, 177, 61')]));
    });
    expect(lu).toEqual({
      '.salle i[data-e=e]': true, '.salle i[data-e=g]': true, '.salle i[data-e=a]': true,
      '.salle i[data-e=s]': false, '.salle i[data-e=l]': false, '.salle': false, '.salle__tables': false, '.salle__tables b': false, '.veillee': false,
    });
  });
});

// 22 décembre 2026 : la légende dessinait « reste de ta salle » en rond vide, et la salle montrait un disque plein. Le même signe aux
// deux endroits : là où il n’y a encore personne, un petit point plein sur le sol, de la couleur telle qu’elle est peinte.
for (const [nom, chemin] of [['en français', FR], ['en anglais', EN]]) {
  test(`« reste de ta salle », ${nom} : le même petit point plein sur le plan et dans la légende`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrir(page, chemin, 1280, 1000);
    await page.locator('.salle').scrollIntoViewIfNeeded();
    await expect.poll(() => page.locator('.salle img').first().evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
    const lu = await page.evaluate(() => {
      const pastille = getComputedStyle(document.querySelector('.salle-soir__legende i[data-e=l]'));
      return {
        fond: pastille.backgroundColor, cerne: pastille.boxShadow, rond: pastille.borderTopLeftRadius, echelle: pastille.transform,
        points: [...document.querySelectorAll('.salle i[data-e=l]')].map((i) => { const r = i.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, nu: getComputedStyle(i).boxShadow === 'none', echelle: getComputedStyle(i).transform, plein: getComputedStyle(i).opacity }; }),
      };
    });
    expect(lu.cerne, 'pas un rond vide : aucun cerne').toBe('none');
    expect(lu.rond).toBe('50%');
    expect(lu.points).toHaveLength(27);
    expect(lu.points.every((t) => t.nu && t.plein === '1'), 'des points pleins, sans cerne ni halo : il n’y a personne').toBe(true);
    // Bien plus petits que quelqu’un, sur le plan comme dans la légende : une salle à moitié pleine ne se lit pas comme une salle pleine.
    expect([...new Set(lu.points.map((t) => t.echelle))], 'la même échelle aux deux endroits').toEqual([lu.echelle]);
    expect(Number(lu.echelle.match(/^matrix\(([\d.]+)/)?.[1])).toBeLessThanOrEqual(0.5);
    const image = lirePng(await page.screenshot());
    const peints = lu.points.map(({ x, y }) => { const o = (Math.round(y) * image.largeur + Math.round(x)) * 4; return [...image.pixels.slice(o, o + 3)]; });
    const milieu = (liste) => [...liste].sort((a, b) => a - b)[Math.floor(liste.length / 2)];
    const { r, v, b, a } = lireCouleur(lu.fond);
    expect(a, 'un disque plein').toBe(1);
    // La couleur du milieu des 27 points, telle qu’elle est peinte.
    for (const [k, canal] of [r, v, b].entries()) expect(Math.abs(canal - milieu(peints.map((p) => p[k]))), `canal ${k} : ${lu.fond}`).toBeLessThanOrEqual(3);
  });
}

// 22 décembre 2026 : sur un ordinateur, le zinc puis le bois s’arrêtaient d’un trait, sur toute la largeur, derrière la feuille « Et si un
// fan ne vient pas ? ». Chaque table sort de la nuit et y rentre : d’une ligne de l’écran à la suivante, la couleur ne saute pas.
for (const [nom, chemin] of [['en français', FR], ['en anglais', EN]]) {
  test(`le comptoir et la table du kit, ${nom} : aucun bord coupé net, ni en haut ni en bas`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrir(page, chemin, 1440, 900);
    for (const table of ['.outils', '.kit']) {
      for (const bord of ['top', 'bottom']) {
        const y = await page.evaluate(([s, b]) => {
          const ou = () => document.querySelector(s).getBoundingClientRect()[b];
          window.scrollTo({ top: window.scrollY + ou() - window.innerHeight / 2, behavior: 'instant' });
          return Math.round(ou());
        }, [table, bord]);
        const image = lirePng(await page.screenshot({ clip: { x: 20, y: y - 20, width: 4, height: 40 } }));
        const lignes = Array.from({ length: image.hauteur }, (_, l) => [...image.pixels.slice(l * image.largeur * 4, l * image.largeur * 4 + 3)]);
        const saut = Math.max(...lignes.slice(1).map((ligne, i) => Math.max(...ligne.map((canal, k) => Math.abs(canal - lignes[i][k])))));
        expect(saut, `${table}, ${bord} : le plus grand saut d’une ligne à la suivante (0 à 255)`).toBeLessThanOrEqual(6);
      }
    }
  });
}

// Un patron imprime la page pour son associé ; un autre lit avec les couleurs forcées de Windows. 22 décembre 2026 : avec les fonds, le
// texte de nuit s’imprimait sur la nuit, et la feuille du formulaire couvrait son titre ; en couleurs forcées, le bouton n’avait plus de forme.
test.describe('la page imprimée, et en couleurs forcées', () => {
  for (const [nom, chemin] of [['en français', FR], ['en anglais', EN]]) {
    test(`${nom}, imprimée : du texte de nuit sur du blanc, rien qui se touche, et le titre du formulaire se lit`, async ({ page }) => {
      await ouvrir(page, chemin, 794, 1100);
      await page.emulateMedia({ media: 'print' });
      const lu = await page.evaluate(() => {
        const fonds = (s) => [...document.querySelectorAll(s)].map((e) => { const c = getComputedStyle(e); return `${c.backgroundColor} ${c.backgroundImage}`; });
        const visible = (s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility()).length;
        const boite = (s) => document.querySelector(s).getBoundingClientRect();
        return {
          page: getComputedStyle(document.body).backgroundColor,
          fonds: [...new Set(fonds('.scene__fixe, .nappe, .contact'))],
          textes: [...new Set([...document.querySelectorAll('main :is(h1, h2, h3)')].map((e) => getComputedStyle(e).color))],
          restes: visible('.bandeau, .devanture, .nom-du-bar, .salle-soir__reglages, .outil__cadre, .outil__bouton'),
          titre: boite('#titre-contact').bottom, feuille: boite('.carte-formulaire').top,
        };
      });
      expect(lu.page).toBe('rgb(255, 255, 255)');
      expect(lu.fonds).toEqual(['rgba(0, 0, 0, 0) none']);
      expect(lu.textes).toEqual([NUIT]);
      expect(lu.restes).toBe(0);
      expect(lu.feuille).toBeGreaterThan(lu.titre);
    });

    test(`${nom}, en couleurs forcées : la plaque et « Proposer mon bar » gardent un contour`, async ({ page }) => {
      await page.emulateMedia({ forcedColors: 'active' });
      await ouvrir(page, chemin, 390, 844);
      for (const selecteur of ['#nom-du-bar', '.ouverture-bars .actions .capsule']) {
        const bord = await page.locator(selecteur).evaluate((e) => { const c = getComputedStyle(e); return { large: parseFloat(c.borderTopWidth), couleur: c.borderTopColor, autour: getComputedStyle(document.body).backgroundColor }; });
        expect(bord.large, selecteur).toBeGreaterThanOrEqual(1);
        expect(rapport(lireCouleur(bord.couleur), lireCouleur(bord.autour)), `${selecteur} : ${JSON.stringify(bord)}`).toBeGreaterThanOrEqual(3);
      }
    });
  }
});

test.describe('D4 : « Pour démarrer », une liste numérotée', () => {
  for (const [nom, chemin, selecteur] of [['en français', FR, '#comment'], ['en anglais', EN, '#how']]) {
    test(`${nom} : trois étapes numérotées 1, 2, 3, chacune sous un trait, sans carte`, async ({ page }) => {
      await ouvrir(page, chemin, 1280, 900);
      // Le chiffre est celui du compteur de la liste (carton.css) : lu dans une liste numérotée, il est dit une fois.
      const lu = await page.locator(`${selecteur} .marche__etapes`).evaluate((ol) => ({
        balise: ol.tagName,
        numeros: [...ol.children].map((li) => { const c = getComputedStyle(li, '::before'); return [/^counter\(/.test(c.content), parseFloat(c.fontSize) >= 96]; }),
        increment: getComputedStyle(ol.children[0]).counterIncrement,
        etapes: [...ol.children].map((li) => { const c = getComputedStyle(li); return { fond: c.backgroundColor, ombre: c.boxShadow, rayon: c.borderTopLeftRadius, trait: parseFloat(c.borderTopWidth) >= 1 }; }),
        rangee: new Set([...ol.children].map((li) => Math.round(li.getBoundingClientRect().top))).size,
      }));
      expect(lu.balise).toBe('OL');
      expect(lu.numeros, 'trois grands chiffres').toEqual(Array(3).fill([true, true]));
      expect(lu.increment).toMatch(/\w+ 1$/);
      expect(lu.etapes).toEqual(Array(3).fill({ fond: 'rgba(0, 0, 0, 0)', ombre: 'none', rayon: '0px', trait: true }));
      expect(lu.rangee, 'côte à côte à l’ordinateur').toBe(1);
    });
  }
});

test.describe('la soirée, anglais compris : chaque heure est écrite au repos', () => {
  // En anglais, l’heure à l’anglaise, comme sur les autres pages en anglais (le jury, 22 décembre 2026).
  for (const [nom, chemin, dites] of [['en français', FR, ['17:00', '19:00', '21:00']], ['en anglais', EN, ['5 pm', '7 pm', '9 pm']]]) {
    test(`${nom} : les trois heures et ce qui s’y passe sont sur la page au repos, pleines, sous le premier écran du téléphone`, async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      const heures = await page.locator('.heure').evaluateAll((l) => l.map((li) => [li.querySelector('b').textContent, li.querySelector('p').textContent.length > 20, [li, li.querySelector('b'), li.querySelector('p')].every((e) => getComputedStyle(e).opacity === '1')]));
      expect(heures).toEqual(dites.map((heure) => [heure, true, true]));
    });
  }
});

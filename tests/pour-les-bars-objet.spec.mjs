// « Pour les bars » et sa jumelle anglaise, la direction « L'objet » (21 décembre 2026) : ce qui a changé et qui n'a pas
// d'autre test. Chaque règle a son essai, qui échouait avant et passe après.
//   C6  les écrans de la porte et de la Console ne sont pas demandés au premier chargement (la page tient son budget), et
//       arrivent à l'approche, à leur place, à deux fois leur largeur ;
//   C8  le titre grandit avec le texte et reste le plus grand à 200 % ; une heure du tableau reste écrite au repos ; les
//       contours des champs et des commandes tiennent 3:1 ;
//   C3  un seul bouton plein ambre (« Proposer mon bar » du premier écran) ; l'envoi et le bandeau sont de nuit, le texte
//       blanc, du rayon de la capsule, d'au moins 44 px ;
//   B-9 le comptoir de la salle n'est pas ambre (l'ambre n'est qu'aux places) ;
//   D4  « Pour démarrer » est une liste numérotée, pas trois cartes.
// Le serveur est simulé (page.route) : aucun essai n'écrit à l'API de production.
import { test, expect } from '@playwright/test';
import { laPoliceEstLa } from './outils/attente.mjs';
import { lireCouleur, poser, rapport } from './outils/contraste.mjs';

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
    const notes = await page.locator('noscript[data-ecrans]').evaluateAll((l) => l.map((n) => n.textContent));
    expect(notes).toHaveLength(2);
    // La porte : l’écran du scanner et « C’est bon » ; la Console : « Ce soir ». Chacun avec width et height (la place est gardée).
    expect(notes[0].match(/<img /g)).toHaveLength(2);
    expect(notes[1].match(/<img /g)).toHaveLength(1);
    for (const img of notes.join('').match(/<img [^>]*>/g)) {
      expect(img, img).toMatch(/ width="\d+" height="\d+"/);
      expect(img, img).toMatch(/ srcset="[^"]+ \d+w, [^"]+ \d+w"/);
      expect(img, img).toMatch(/ alt="[^"]{20,}"/);
    }
  });

  test('arrivent à l’approche du bloc, à leur place (rien ne bouge), à deux fois leur largeur d’affichage', async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await contexte.newPage();
    await ouvrir(page, FR);
    const cadres = () => page.locator('.outil__cadre').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)]; }));
    const avant = await cadres();
    await page.locator('#outils').scrollIntoViewIfNeeded();
    await expect(page.locator('.outil__ecran img')).toHaveCount(3);
    await page.waitForFunction(() => [...document.querySelectorAll('.outil__ecran img')].every((i) => i.complete && i.naturalWidth > 0));
    expect(await cadres(), 'les cadres ne bougent pas quand les images arrivent').toEqual(avant);
    // Le fichier choisi (sa largeur est dans son nom : -600, -1280) fait deux fois la largeur d’affichage au moins (écran à deux pixels par point).
    const lus = await page.locator('.outil__ecran img').evaluateAll((l) => l.map((i) => ({ src: i.currentSrc.split('/').pop(), fichier: Number(i.currentSrc.match(/-(\d+)\.webp$/)[1]), affichee: i.offsetWidth })));
    for (const lu of lus) expect(lu.fichier, JSON.stringify(lu)).toBeGreaterThanOrEqual(2 * lu.affichee);
    expect(lus.map((l) => l.src)).toEqual(['porte-scanner-600.webp', 'porte-c-est-bon-600.webp', 'console-ce-soir-1280.webp']);
    await contexte.close();
  });

  test('sans JavaScript, les trois écrans sont dans la page, avec leur taille', async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await contexte.newPage();
    await page.goto(FR);
    const images = await page.locator('.outil__ecran img').evaluateAll((l) => l.map((i) => [i.getAttribute('width'), i.getAttribute('height'), i.getAttribute('loading')]));
    expect(images).toEqual([['300', '649', 'lazy'], ['300', '649', 'lazy'], ['640', '326', 'lazy']]);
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
    test('un seul bouton plein ambre sur la page, « Proposer mon bar » du premier écran ; l’envoi et le bandeau sont de nuit, le texte blanc, du rayon de la capsule', async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      const lu = await page.evaluate((ambre) => {
        const dedans = (e) => e.closest('.pied, .lien-evitement');
        const pleins = [...document.querySelectorAll('a, button, input, [role=button]')].filter((e) => !dedans(e) && getComputedStyle(e).backgroundColor === ambre)
          .map((e) => `${e.tagName.toLowerCase()}.${e.className}`);
        const s = (selecteur) => { const e = document.querySelector(selecteur); const c = getComputedStyle(e); const r = e.getBoundingClientRect(); return { fond: c.backgroundColor, texte: c.color, rayon: c.borderTopLeftRadius, hauteur: Math.round(r.height) }; };
        return { pleins, capsule: s('.ouverture-bars .actions .capsule'), envoi: s('#demande-envoyer'), bandeau: s('.bandeau__action') };
      }, AMBRE);
      expect(lu.pleins).toEqual(['a.capsule']);
      expect(lu.capsule.fond).toBe(AMBRE);
      for (const bouton of [lu.envoi, lu.bandeau]) {
        expect(bouton.fond).toBe(NUIT);
        expect(bouton.texte).toBe(BLANC);
        expect(bouton.rayon).toBe(lu.capsule.rayon);
        expect(bouton.hauteur, 'au moins 44 px').toBeGreaterThanOrEqual(44);
      }
      expect(lu.envoi.hauteur, 'l’envoi a la hauteur de la capsule').toBe(lu.capsule.hauteur);
      expect(rapport(lireCouleur(BLANC), lireCouleur(NUIT))).toBeGreaterThan(15);
    });

    test('survolés, l’envoi et le bandeau restent de nuit (#23252F, le texte blanc à 4,5:1 au moins) ; l’ambre ne revient pas', async ({ page }) => {
      await ouvrir(page, chemin, 1280, 900);
      const lire = (selecteur) => page.locator(selecteur).evaluate((e) => ({ survole: e.matches(':hover'), fond: getComputedStyle(e).backgroundColor, texte: getComputedStyle(e).color }));
      // Le bandeau (en haut à l’ordinateur) : il paraît quand le tableau et le bouton de la page sont partis.
      await page.locator('.conditions').first().scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollBy(0, 500));
      await expect(page.locator('.bandeau')).toHaveClass(/est-la/);
      await page.locator('.bandeau__action').hover();
      await expect.poll(async () => (await lire('.bandeau__action')).fond).toBe('rgb(35, 37, 47)');
      const bandeau = await lire('.bandeau__action');
      await page.locator('#demande-envoyer').scrollIntoViewIfNeeded();
      await page.locator('#demande-envoyer').hover();
      await expect.poll(async () => (await lire('#demande-envoyer')).fond).toBe('rgb(35, 37, 47)');
      const envoi = await lire('#demande-envoyer');
      for (const lu of [bandeau, envoi]) {
        expect(lu.survole).toBe(true);
        expect(lu.fond).toBe('rgb(35, 37, 47)');
        expect(lu.texte).toBe(BLANC);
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
    // La bande fait plus de 44 px, sa couleur est celle de la page (du papier, comme le bandeau du bas qu’elle remplace).
    expect(await page.locator('.bandeau__barre').evaluate((b) => b.getBoundingClientRect().height)).toBeGreaterThanOrEqual(52);
    expect(await page.locator('.bandeau__barre').evaluate((b) => getComputedStyle(b).backgroundColor)).toBe('rgb(250, 247, 241)');
    for (const selecteur of ['.conditions__suite a', '.marche .chapo', '.kit']) {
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
    // Le bouton de la page, et le tableau, sont sous le premier écran : sans cette règle le bandeau paraîtrait d’emblée.
    expect(await page.locator('.ouverture-bars .actions .capsule, .ouverture-bars__promesse .capsule').first().evaluate((b) => b.getBoundingClientRect().top)).toBeGreaterThan(844);
    await page.waitForTimeout(600);
    await expect(page.locator('.bandeau')).not.toHaveClass(/est-la/);
    expect(await page.locator('.menu__liste').evaluate((m) => getComputedStyle(m).position)).toBe('static');
    // Le tableau et le bouton de la page sont partis : le bandeau paraît.
    await page.locator('.conditions').first().scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 400));
    await expect(page.locator('.bandeau')).toHaveClass(/est-la/);
  });
}

test.describe('les contours : 3:1 au moins', () => {
  test('les champs, le compteur de places, ses boutons et la lecture ; l’ambre ne cerne aucun d’eux', async ({ page }) => {
    await ouvrir(page, FR, 1280, 900);
    await page.locator('.pas').scrollIntoViewIfNeeded();
    const lu = await page.evaluate(() => {
      // Le fond tel qu’il est peint : les fonds translucides des parents posés les uns sur les autres, du plus proche au crème de la page.
      const fondDe = (e) => {
        const couches = [];
        for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)') couches.push(c); if (/^rgb\(/.test(c)) break; }
        const nombres = (c) => c.match(/[\d.]+/g).map(Number);
        let dessous = [250, 247, 241];
        for (const c of couches.reverse()) { const [r, v, b, a = 1] = nombres(c); dessous = [r * a + dessous[0] * (1 - a), v * a + dessous[1] * (1 - a), b * a + dessous[2] * (1 - a)]; }
        return `rgb(${dessous.join(', ')})`;
      };
      // Le contour d’une commande : la bordure, ou le trait intérieur de son ombre (« inset 0 0 0 1px … »).
      const contour = (selecteur) => {
        const e = document.querySelector(selecteur); const c = getComputedStyle(e);
        const ombre = c.boxShadow.match(/(rgba?\([^)]+\)) 0px 0px 0px 1\.?\d*px inset/);
        return { quoi: selecteur, contour: parseFloat(c.borderTopWidth) > 0 && c.borderTopColor !== 'rgba(0, 0, 0, 0)' ? c.borderTopColor : ombre?.[1], fond: fondDe(e.parentElement) };
      };
      return ['#demande-bar', '.pas', '.pas__bouton', '.lecture__bouton'].map(contour);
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

test.describe('la salle : le comptoir n’est pas ambre', () => {
  test('le comptoir et le sol sont neutres ; l’ambre reste aux places (en ligne, gardée, arrivé)', async ({ page }) => {
    await ouvrir(page, FR, 1280, 900);
    await page.waitForFunction(() => document.querySelector('.salle-soir')?.hasAttribute('data-vivant'));
    await page.waitForTimeout(600);
    const lu = await page.evaluate(() => {
      const s = (selecteur) => { const c = getComputedStyle(document.querySelector(selecteur)); return `${c.backgroundImage} ${c.boxShadow}`; };
      return { comptoir: s('.salle__comptoir'), sol: s('.salle__sol'), en_ligne: s('.salle i[data-e=e]'), gardee: s('.salle i[data-e=g]'), arrivee: s('.salle i[data-e=a]') };
    });
    expect(lu.comptoir).not.toContain('255, 177, 61');
    expect(lu.sol).not.toContain('255, 177, 61');
    expect(lu.comptoir, 'un contour neutre, clair').toMatch(/rgba\(247, 247, 249, 0\.6\) 0px 0px 0px 1\.5px inset/);
    for (const place of ['en_ligne', 'gardee', 'arrivee']) expect(lu[place], place).toContain('255, 177, 61');
  });
});

test.describe('D4 : « Pour démarrer », une liste numérotée', () => {
  for (const [nom, chemin, selecteur] of [['en français', FR, '#comment'], ['en anglais', EN, '#how']]) {
    test(`${nom} : trois étapes numérotées 1, 2, 3, chacune sous un trait, sans carte`, async ({ page }) => {
      await ouvrir(page, chemin, 1280, 900);
      const lu = await page.locator(`${selecteur} .marche__etapes`).evaluate((ol) => ({
        balise: ol.tagName,
        numeros: [...ol.querySelectorAll('.marche__numero')].map((n) => n.textContent.trim()),
        etapes: [...ol.children].map((li) => { const c = getComputedStyle(li); return { fond: c.backgroundColor, ombre: c.boxShadow, rayon: c.borderTopLeftRadius, trait: c.borderTopWidth }; }),
      }));
      expect(lu.balise).toBe('OL');
      expect(lu.numeros).toEqual(['1', '2', '3']);
      expect(lu.etapes).toHaveLength(3);
      for (const e of lu.etapes) expect(e).toEqual({ fond: 'rgba(0, 0, 0, 0)', ombre: 'none', rayon: '0px', trait: '1px' });
    });
  }
});

test.describe('le tableau de la soirée, anglais compris : chaque heure est écrite au repos', () => {
  for (const [nom, chemin] of [['en français', FR], ['en anglais', EN]]) {
    test(`${nom} : les trois heures ont leur chiffre sur la page au repos, sous le premier écran du téléphone`, async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      const chiffres = await page.locator('.etape .mini b').evaluateAll((l) => l.map((b) => getComputedStyle(b).opacity));
      expect(chiffres).toHaveLength(12);
      expect(new Set(chiffres)).toEqual(new Set(['1']));
    });
  }
});

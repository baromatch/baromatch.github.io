// « Pour les bars » et sa jumelle anglaise, B2 (21 et 22 décembre 2026) : la salle vue d’en haut et ses 80 personnes debout, le premier écran qui
// dit ce que le bar gagne, « Scanner un pass » qui ne jette plus la page, la dernière question, le vrai QR de l’affiche.
// Chaque règle a son essai, qui échouait avant et passe après. Le serveur est simulé (page.route) : aucun essai n’écrit à
// l’API de production.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import jsQR from 'jsqr';
import { laPoliceEstLa } from './outils/attente.mjs';

const FR = '/pour-les-bars.html';
const EN = '/en/for-bars/';
const API = 'https://api-production-8ce4.up.railway.app/**';

const ouvrir = async (page, chemin, largeur, hauteur) => {
  await page.route(API, (route) => route.abort());
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.goto(chemin);
  await page.waitForFunction(laPoliceEstLa);
  await page.waitForFunction(() => [...document.styleSheets].some((s) => (s.href ?? '').endsWith('/pour-les-bars.css') && s.cssRules.length > 0)
    && getComputedStyle(document.getElementById('demande')).visibility !== 'hidden');
};

// Les écrans de la porte arrivent à l’approche du bloc : on les attend avant de mesurer, pour que la page ait sa hauteur finie.
const approcherLesOutils = async (page) => {
  await page.locator('#outils').scrollIntoViewIfNeeded();
  await expect(page.locator('.outil__ecran img')).toHaveCount(4);
  await page.waitForFunction(() => [...document.querySelectorAll('.outil__ecran img')].every((i) => i.complete && i.naturalWidth > 0));
};

const centreDuBouton = (page) => page.locator('.outil__cadre--porte').locator('xpath=..').locator('.outil__bouton')
  .evaluate((b) => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });

const chemin = FR;
test.describe('« Scanner un pass » ne jette pas la page', () => {
  // Le haut du bouton à 80 px du haut de l’écran (le début du bloc est alors loin au-dessus), au milieu, ou près du bas.
  for (const [place, cible] of [['près du haut', 80], ['au milieu', 420], ['près du bas', 780]]) {
    test(`à l’ordinateur, le bouton ${place} de l’écran : cliquer ne fait pas bouger la page`, async ({ page }) => {
      await ouvrir(page, chemin, 1440, 900);
      await approcherLesOutils(page);
      await page.evaluate((y) => scrollBy(0, document.querySelector('.outil__bouton').getBoundingClientRect().top - y), cible);
      const avant = await page.evaluate(() => Math.round(scrollY));
      const c = await centreDuBouton(page);
      await page.mouse.click(c.x, c.y);
      await expect(page.locator('#scan')).toBeChecked();
      await page.waitForTimeout(300);
      const apres = await page.evaluate(() => Math.round(scrollY));
      expect(Math.abs(apres - avant), `la page a bougé de ${apres - avant} px au clic`).toBeLessThanOrEqual(2);
    });
  }

  // Au téléphone, l’écran de la porte a presque la largeur de la page (il faisait 162 px, ses mots 5 px : 22 décembre 2026) et son
  // bouton est juste dessous : les deux sont ensemble sous les yeux.
  for (const [largeur, hauteur] of [[390, 844], [390, 664], [360, 640]]) {
    test(`au téléphone, à ${largeur} × ${hauteur} : l’image de la porte et son bouton tiennent ensemble dans l’écran ; cliquer change l’image sans bouger la page`, async ({ page }) => {
      await ouvrir(page, chemin, largeur, hauteur);
      await approcherLesOutils(page);
      await page.evaluate(() => scrollTo(0, scrollY + document.querySelector('.outil__cadre--porte').getBoundingClientRect().top - 16));
      const cadre = await page.locator('.outil__cadre--porte').boundingBox();
      const bouton = await page.locator('.outil__bouton').first().boundingBox();
      expect(cadre.y, 'l’image de la porte est à l’écran').toBeGreaterThanOrEqual(0);
      expect(bouton.y + bouton.height, 'le bouton est à l’écran').toBeLessThanOrEqual(hauteur);
      expect(cadre.width, 'l’écran de la porte se lit').toBeGreaterThanOrEqual(284);
      const dessous = bouton.y - (cadre.y + cadre.height);
      expect(dessous, 'le bouton est sous l’image, sans la toucher').toBeGreaterThanOrEqual(8);
      expect(dessous, 'le bouton est juste sous l’image').toBeLessThanOrEqual(28);
      expect(Math.abs(bouton.x + bouton.width / 2 - cadre.x - cadre.width / 2), 'le bouton est au milieu de l’image').toBeLessThanOrEqual(1);
      const avant = await page.evaluate(() => Math.round(scrollY));
      const c = await centreDuBouton(page);
      await page.mouse.click(c.x, c.y);
      await expect(page.locator('#scan')).toBeChecked();
      await expect.poll(() => page.locator('.outil__cadre--porte .outil__apres').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
      const apres = await page.evaluate(() => Math.round(scrollY));
      expect(Math.abs(apres - avant), `la page a bougé de ${apres - avant} px au clic`).toBeLessThanOrEqual(2);
      const vue = await page.locator('.outil__cadre--porte .outil__apres').boundingBox();
      expect(Math.min(vue.y + vue.height, hauteur) - Math.max(vue.y, 0), '« C’est bon » est dans l’écran, sur au moins 400 px').toBeGreaterThanOrEqual(400);
    });
  }

  // Sous 600 px, un bloc après l’autre : le nom, l’écran, son bouton, puis les mots sur toute la largeur ; au-delà, l’écran à côté de ses mots.
  for (const [langue, page_] of [['en français', FR], ['en anglais', EN]]) {
    test(`la porte, ${langue} : empilée sous 600 px, l’écran d’environ 300 px et les mots sur toute la largeur ; à côté de ses mots au-delà`, async ({ page }) => {
      for (const largeur of [320, 360, 390, 412, 599, 600, 768]) {
        await ouvrir(page, page_, largeur, 844);
        const lu = await page.evaluate(() => {
          const r = (s) => { const b = document.querySelector(`.outil--porte ${s}`).getBoundingClientRect(); return { gauche: b.left, droite: b.right, haut: b.top, bas: b.bottom, large: b.width }; };
          return { colonne: document.querySelector('.outils__grille').getBoundingClientRect().width, titre: r('.outil__titre'), cadre: r('.outil__cadre'), bouton: r('.outil__bouton'), mots: r('.outil__titre + p'), suite: r('.outil__titre + p + p') };
        });
        const ou = `${largeur} px : ${JSON.stringify(lu)}`;
        if (largeur < 600) {
          expect(lu.titre.bas, ou).toBeLessThan(lu.cadre.haut);
          expect(lu.cadre.bas, ou).toBeLessThan(lu.bouton.haut);
          expect(lu.bouton.bas, ou).toBeLessThan(lu.mots.haut);
          expect(lu.mots.bas, ou).toBeLessThan(lu.suite.haut);
          expect(lu.cadre.large, ou).toBeGreaterThanOrEqual(Math.min(300, lu.colonne) - 1);
          expect(lu.cadre.large, ou).toBeLessThanOrEqual(301);
          // Toute la largeur, jusqu’à la mesure d’une ligne confortable (30 em).
          expect(lu.mots.large, ou).toBeGreaterThanOrEqual(Math.min(lu.colonne, 500) - 1);
        } else {
          expect(lu.cadre.droite, ou).toBeLessThan(lu.mots.gauche);
          expect(lu.cadre.large, ou).toBeGreaterThanOrEqual(200);
        }
      }
    });
  }

  // La case, transparente, est à la place de son bouton et de sa hauteur : le clavier s’y arrête, le contour se voit autour du bouton, et la
  // bande du bas ne la couvre pas (tests/bandeau-du-bas.spec.mjs). Un clic au même endroit touche l’étiquette, pas elle.
  test('chaque case est à la place de son bouton, de 44 à 56 px de haut, et le contour du clavier se voit autour du bouton', async ({ page }) => {
    for (const [largeur, hauteur] of [[390, 844], [768, 1024], [1440, 900]]) {
      await ouvrir(page, chemin, largeur, hauteur);
      await approcherLesOutils(page);
      for (const id of ['scan', 'apres']) {
        const [case_, bouton] = await page.evaluate((i) => [document.getElementById(i), document.querySelector(`label[for=${i}]`)].map((e) => { const r = e.getBoundingClientRect(); return { gauche: r.left, haut: r.top, bas: r.bottom, hauteur: r.height, largeur: r.width }; }), id);
        const ou = `${id}, ${largeur} px : ${JSON.stringify([case_, bouton])}`;
        expect(case_.hauteur, ou).toBeGreaterThanOrEqual(44);
        expect(case_.hauteur, ou).toBeLessThanOrEqual(56);
        // Au téléphone, l’une et l’autre sont au milieu ; ailleurs, elles partent du même bord.
        const milieu = (e) => e.gauche + e.largeur / 2;
        expect(largeur < 600 ? Math.abs(milieu(case_) - milieu(bouton)) : Math.abs(case_.gauche - bouton.gauche), ou).toBeLessThanOrEqual(1);
        expect(Math.abs(case_.bas - bouton.bas), ou).toBeLessThanOrEqual(1);
        expect(Math.abs(case_.largeur - bouton.largeur), ou).toBeLessThanOrEqual(40);
        await page.evaluate((i) => {
          const arrets = [...document.querySelectorAll('a[href], button:not([disabled]), input, summary')].filter((e) => e.checkVisibility({ visibilityProperty: true }));
          arrets[arrets.findIndex((e) => e.id === i) - 1].focus();
        }, id);
        await page.keyboard.press('Tab');
        await expect(page.locator(`#${id}`)).toBeFocused();
        const contour = await page.locator(`label[for=${id}]`).evaluate((l) => { const s = getComputedStyle(l); return [s.outlineStyle, parseFloat(s.outlineWidth)]; });
        expect(contour, `${id} : le contour du clavier`).toEqual(['solid', 3]);
        await page.keyboard.press('Space');
        await expect(page.locator(`#${id}`)).toBeChecked();
        await page.keyboard.press('Space');
        await expect(page.locator(`#${id}`)).not.toBeChecked();
      }
    }
  });

  // L’image de la Console est au-dessus de son bouton : partie vers le haut, on toucherait sans rien voir changer ; la page la ramène, et
  // le bouton reste au-dessus du bandeau du bas. Encore à l’écran, elle ne bouge pas.
  for (const [largeur, hauteur] of [[360, 640], [390, 664], [390, 844], [1440, 900]]) {
    test(`« Voir après le match », à ${largeur} × ${hauteur} : l’image partie vers le haut revient sous les yeux, le bouton avec elle ; à l’écran, rien ne bouge`, async ({ page }) => {
      await ouvrir(page, chemin, largeur, hauteur);
      await approcherLesOutils(page);
      const bouton = page.locator('label[for=apres]');
      const poser = (haut) => page.evaluate((y) => scrollBy(0, document.querySelector('label[for=apres]').getBoundingClientRect().top - y), haut);
      // Au toucher, un navigateur donne le focus à la case, et la montre avec sa marge (Chrome récent) ou sans (Chrome 141, celui de GitHub) ; un
      // iPhone ne le lui donne pas du tout. La page ne compte sur aucun des trois : elle lit la marge elle-même. Le second passage touche
      // l’étiquette sans focus, comme un iPhone.
      for (const sansFocus of [false, true]) {
        const comment = sansFocus ? 'sans focus' : 'au toucher';
        const toucher = async () => {
          const avant = await page.evaluate(() => Math.round(scrollY));
          const b = await bouton.boundingBox();
          if (sansFocus) await page.evaluate(() => { document.activeElement.blur(); const c = document.getElementById('apres'); c.checked = !c.checked; c.dispatchEvent(new Event('change', { bubbles: true })); });
          else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
          await page.waitForTimeout(500);
          return Math.round(await page.evaluate(() => scrollY)) - avant;
        };
        await poser(hauteur - 160);
        expect(Math.abs(await toucher()), `${comment}, l’image à l’écran : la page ne bouge pas`).toBeLessThanOrEqual(2);
        await expect(page.locator('#apres')).toBeChecked();
        await poser(60);
        await toucher();
        await expect(page.locator('#apres')).not.toBeChecked();
        const image = await page.locator('.outil__cadre--console').boundingBox();
        expect(Math.min(image.y + image.height, hauteur) - Math.max(image.y, 0), `${comment}, l’image se voit, sur au moins 200 px`).toBeGreaterThanOrEqual(200);
        const b = await bouton.boundingBox();
        expect(b.y >= 0 && b.y + b.height <= hauteur - (largeur < 720 ? 78 : 0), `${comment}, le bouton se voit encore (${b.y})`).toBe(true);
      }
    });
  }
});

// Une photo de maquette, le toit ôté : la caméra regarde droit d’en haut (à peine penchée), un rond y reste un rond. Le sol est nu, et
// les gens sont posés dessus en pourcentages : dans beaucoup de bars, on regarde le match debout. Ces nombres sont ceux de la photo, en %
// de sa largeur et de sa hauteur : le sol, des murs au comptoir, et le passage, de la porte (en bas à gauche) au bout du comptoir.
const SOL = { gauche: 7.9, droite: 79.8, haut: 21.8, bas: 87 };
const PASSAGE = { gauche: 11.9, droite: 79.8, haut: 76, bas: 87 };

// Où se tient chacun, sans l’échelle de son état (0,82 ou 0,42) : sa boîte posée.
const lireLesGens = (page) => page.evaluate(() => {
  const boite = document.querySelector('.salle').getBoundingClientRect();
  const image = document.querySelector('.salle img');
  const gens = [...document.querySelectorAll('.salle i')].map((i) => {
    i.style.transform = 'none'; const r = i.getBoundingClientRect(); i.style.transform = '';
    return { x: r.left + r.width / 2 - boite.left, y: r.top + r.height / 2 - boite.top, l: r.width, h: r.height };
  });
  return { largeur: boite.width, hauteur: boite.height, proportion: (boite.width / boite.height) / (image.naturalWidth / image.naturalHeight), gens };
});

// Combien se tiennent entre deux voisins, sur la même ligne droite (en travers ou en long) : dans une grille, presque tout le monde.
const enRang = (gens) => gens.filter((p) => [['x', 'y'], ['y', 'x']].some(([long, travers]) => {
  const cotes = gens.filter((q) => q !== p && Math.abs(q[travers] - p[travers]) < 0.1 * p.l && Math.abs(q[long] - p[long]) < 3 * p.l).map((q) => Math.sign(q[long] - p[long]));
  return cotes.includes(1) && cotes.includes(-1);
})).length;

const verifierLesGens = ({ largeur, hauteur, proportion, gens }, combien) => {
  expect(proportion, 'la photo n’est pas étirée').toBeGreaterThan(0.99);
  expect(proportion).toBeLessThan(1.01);
  expect(gens).toHaveLength(combien);
  for (const [i, p] of gens.entries()) {
    expect(Math.abs(p.l - p.h), `${combien}, la personne ${i} : ronde`).toBeLessThan(0.6);
    const [gauche, droite] = [100 * (p.x - p.l / 2) / largeur, 100 * (p.x + p.l / 2) / largeur];
    const [haut, bas] = [100 * (p.y - p.h / 2) / hauteur, 100 * (p.y + p.h / 2) / hauteur];
    const ou = `${combien}, la personne ${i} : ${[gauche, haut, droite, bas].map((n) => n.toFixed(1))}`;
    expect(gauche >= SOL.gauche && droite <= SOL.droite && haut >= SOL.haut && bas <= SOL.bas, `${ou}, sur le sol, ni sur un mur, ni sur l’écran, ni sur le comptoir`).toBe(true);
    expect(droite <= PASSAGE.gauche || gauche >= PASSAGE.droite || bas <= PASSAGE.haut || haut >= PASSAGE.bas, `${ou}, hors du passage de la porte au comptoir`).toBe(true);
    for (const [j, q] of gens.entries()) if (j > i) expect(Math.hypot(p.x - q.x, p.y - q.y), `${combien}, les personnes ${i} et ${j} ne se touchent pas`).toBeGreaterThan(p.l * 1.25);
  }
  expect(enRang(gens), `${combien} : une foule, jamais des rangs`).toBeLessThanOrEqual(combien / 10);
};

test.describe('la salle, vue d’en haut', () => {
  for (const [nom, page_, tailles] of [['en français', FR, [[320, 700], [390, 844], [768, 1024], [1440, 900], [1920, 1080]]], ['en anglais', EN, [[390, 844], [1440, 900]]]]) {
    for (const [largeur, hauteur] of tailles) {
      test(`${nom}, à ${largeur} × ${hauteur} : 80 personnes debout, chacune sur le sol, personne ne se touche ni ne se range, et un passage libre de la porte au comptoir`, async ({ page }) => {
        await ouvrir(page, page_, largeur, hauteur);
        await page.locator('.salle').scrollIntoViewIfNeeded();
        await expect.poll(() => page.locator('.salle img').first().evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
        await page.waitForTimeout(600);
        verifierLesGens(await lireLesGens(page), 80);
        // La page française a trois tailles : la même règle pour les trois.
        for (const taille of page_ === FR ? [40, 120] : []) {
          await page.locator(`[data-taille="${taille}"]`).click();
          await expect(page.locator('.salle i')).toHaveCount(taille);
          await page.waitForTimeout(600);
          verifierLesGens(await lireLesGens(page), taille);
        }
      });
    }
  }

  test('à 80 personnes, la foule s’éclaircit au lieu de s’arrêter : serrée devant l’écran, encore du monde vers la porte, et tout le long du comptoir', async ({ page }) => {
    for (const chemin of [FR, EN]) {
      await ouvrir(page, chemin, 390, 844);
      await page.locator('.salle').scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      // Le « reste de ta salle » (l) n’est que des places vides : on ne compte que les autres.
      const gens = await page.evaluate(() => {
        const boite = document.querySelector('.salle').getBoundingClientRect();
        return [...document.querySelectorAll('.salle i:not([data-e=l])')].map((i) => {
          const r = i.getBoundingClientRect();
          return { x: 100 * (r.left + r.width / 2 - boite.left) / boite.width, y: 100 * (r.top + r.height / 2 - boite.top) / boite.height };
        });
      });
      const combien = (haut, bas, gauche = 0) => gens.filter((p) => p.y >= haut && p.y < bas && p.x >= gauche).length;
      const [devant, milieu, fond] = [combien(20, 42), combien(42, 58.5), combien(58.5, 76)];
      expect(devant, `${chemin} : ${devant} devant l’écran, ${milieu} au milieu, ${fond} au fond`).toBeGreaterThan(milieu);
      expect(milieu, `${chemin} : ${devant} devant l’écran, ${milieu} au milieu, ${fond} au fond`).toBeGreaterThan(fond);
      expect(fond, `${chemin} : le fond de la salle n’est pas vide`).toBeGreaterThanOrEqual(8);
      expect(combien(20, 50, 67.5), `${chemin} : du monde au comptoir, côté écran`).toBeGreaterThanOrEqual(2);
      expect(combien(50, 76, 67.5), `${chemin} : du monde au comptoir, côté porte`).toBeGreaterThanOrEqual(2);
    }
  });

  test('le sol de la photo est nu : ni table, ni tabouret, dans les deux formats et les deux langues', async ({ page }) => {
    for (const chemin of [FR, EN]) {
      await ouvrir(page, chemin, 390, 844);
      const sauts = await page.evaluate(async () => {
        const sources = [document.querySelector('.salle source').srcset, document.querySelector('.salle img').getAttribute('src')];
        return Promise.all(sources.map(async (src) => {
          const image = new Image(); image.src = src; await image.decode();
          // Le sol, des murs au comptoir, sous le reflet de l’écran : sa clarté, carreau par carreau (1 % de la largeur).
          const [l, h] = [image.naturalWidth, image.naturalHeight]; const pas = Math.floor(l / 100);
          const [colonnes, rangs] = [Math.floor(0.69 * l / pas), Math.floor(0.46 * h / pas)];
          const toile = document.createElement('canvas'); toile.width = colonnes; toile.height = rangs;
          const c = toile.getContext('2d'); c.imageSmoothingQuality = 'high';
          c.drawImage(image, 0.09 * l, 0.4 * h, colonnes * pas, rangs * pas, 0, 0, colonnes, rangs);
          const p = c.getImageData(0, 0, colonnes, rangs).data; const clarte = (x, y) => { const o = 4 * (y * colonnes + x); return 0.2126 * p[o] + 0.7152 * p[o + 1] + 0.0722 * p[o + 2]; };
          let saut = 0;
          for (let y = 1; y < rangs; y += 1) for (let x = 1; x < colonnes; x += 1) saut = Math.max(saut, Math.abs(clarte(x, y) - clarte(x - 1, y)), Math.abs(clarte(x, y) - clarte(x, y - 1)));
          return { src, saut: Math.round(saut) };
        }));
      });
      expect(sauts).toHaveLength(2);
      for (const { src, saut } of sauts) expect(saut, `${src} : le plus grand saut de clarté d’un carreau du sol au suivant (0 à 255)`).toBeLessThanOrEqual(24);
    }
  });

  test('au téléphone la salle prend toute la largeur ; à l’ordinateur la moitié droite, au moins 600 px, avec le chiffre, les boutons et les heures à côté, dans un écran', async ({ page }) => {
    await ouvrir(page, FR, 390, 844);
    expect((await page.locator('.salle').boundingBox()).width).toBeGreaterThanOrEqual(386);
    await ouvrir(page, FR, 1440, 900);
    await page.evaluate(() => scrollTo(0, scrollY + document.querySelector('.veillee__grille').getBoundingClientRect().top - 40));
    const boite = (selecteur) => page.locator(selecteur).boundingBox();
    const salle = await boite('.salle');
    expect(salle.width).toBeGreaterThanOrEqual(600);
    for (const selecteur of ['.veillee__chiffre', '.salle-soir__commandes', '.heures', '.salle']) {
      const b = await boite(selecteur);
      expect(b.y, selecteur).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height, `${selecteur} dans l’écran`).toBeLessThanOrEqual(900);
      if (selecteur !== '.salle') expect(b.x + b.width, `${selecteur} à gauche de la salle`).toBeLessThanOrEqual(salle.x);
    }
  });
});

test.describe('le premier écran dit ce que le bar gagne', () => {
  test('« Pour les bars » : les fans qui cherchent où voir le match trouveront ton bar, et le bar choisit ses places', async ({ page }) => {
    await ouvrir(page, FR, 390, 844);
    await expect(page.locator('.ouverture-bars__texte')).toHaveText('Ceux qui cherchent où voir le match garderont leur place dans l’appli. Toi, tu choisis combien tu en ouvres.');
    await expect(page.locator('.ouverture-bars__texte')).toBeInViewport({ ratio: 1 });
    // « Pour démarrer » ne répète pas la phrase du premier écran : il dit où en est l’appli.
    const resume = await page.locator('.marche__resume').textContent();
    expect(resume).toBe('L’appli tourne déjà en test sur iPhone et Android. Elle arrive bientôt sur les stores, d’abord à Paris. Baromatch cherche ses premiers bars à Paris.');
  });
});

test.describe('la dernière question', () => {
  test('en français : pas de champ « question » dans la demande, donc on écrit à l’adresse de contact', async ({ page }) => {
    await ouvrir(page, FR, 390, 844);
    await expect(page.locator('.questions__entete .chapo')).toHaveText('Une autre question ? Écris à contact@baromatch.fr.');
    await expect(page.locator('.questions__entete .chapo a')).toHaveAttribute('href', 'mailto:contact@baromatch.fr');
    await expect(page.locator('main')).not.toContainText('Pose-la dans ta demande');
  });

  test('en anglais : la même chose', async ({ page }) => {
    await ouvrir(page, EN, 390, 844);
    await expect(page.locator('.questions__entete .chapo')).toHaveText('Another question? Write to contact@baromatch.fr.');
    await expect(page.locator('main')).not.toContainText('Ask it in your request');
  });
});

test.describe('l’affiche d’exemple porte le vrai QR code', () => {
  test('le fichier est celui de l’affiche à imprimer, et jsQR le lit : https://baromatch.fr/', async ({ page }) => {
    const affiche = readFileSync('matchs/affiche/index.html', 'utf8').match(/<svg class="affiche-qr__code"[\s\S]*?<\/svg>/)[0];
    const fichier = readFileSync('img/bars/affiche-qr.svg', 'utf8');
    expect(fichier.match(/ d="([^"]+)"/)[1], 'le même dessin que l’affiche à imprimer').toBe(affiche.match(/ d="([^"]+)"/)[1]);
    await page.setContent('<body></body>');
    const { largeur, pixels } = await page.evaluate(async (svg) => {
      const img = new Image();
      img.src = `data:image/svg+xml;base64,${btoa(svg)}`;
      await img.decode();
      const toile = document.createElement('canvas');
      toile.width = toile.height = 330;
      const c = toile.getContext('2d');
      c.imageSmoothingEnabled = false;
      c.drawImage(img, 0, 0, 330, 330);
      return { largeur: 330, pixels: [...c.getImageData(0, 0, 330, 330).data] };
    }, fichier);
    expect(jsQR(Uint8ClampedArray.from(pixels), largeur, largeur)?.data).toBe('https://baromatch.fr/');
  });

  test('la photo de l’affiche est demandée à l’approche, pas au premier chargement ; et son QR code s’y lit : https://baromatch.fr/', async ({ page }) => {
    const demandes = [];
    page.on('request', (r) => { if (/\/img\/carton\/affiche\./.test(r.url())) demandes.push(r.url()); });
    await ouvrir(page, FR, 390, 844);
    await page.waitForLoadState('networkidle');
    expect(demandes, 'aucune demande avant l’approche de l’affiche').toEqual([]);
    await page.locator('.affiche-demo').scrollIntoViewIfNeeded();
    await expect.poll(() => demandes.length).toBe(1);
    // Le coin bas droit de la photo, agrandi : un téléphone pointé sur l’écran lit la même chose.
    const lu = await page.evaluate(async () => {
      const image = document.querySelector('.affiche-demo img');
      await image.decode();
      const [l, h] = [image.naturalWidth, image.naturalHeight];
      const toile = document.createElement('canvas');
      toile.width = toile.height = 720;
      const c = toile.getContext('2d');
      c.drawImage(image, l * 0.68, h * 0.72, l * 0.2, l * 0.2, 0, 0, 720, 720);
      return [...c.getImageData(0, 0, 720, 720).data];
    });
    expect(jsQR(Uint8ClampedArray.from(lu), 720, 720)?.data).toBe('https://baromatch.fr/');
  });
});

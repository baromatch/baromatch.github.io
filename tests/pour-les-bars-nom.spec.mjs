// Le nom du bar, écrit sur l’enseigne dès le premier écran (22 décembre 2026) : une plaque de carton sous la devanture ; chaque lettre
// tapée s’imprime sur l’enseigne, et « Proposer mon bar » ouvre le formulaire avec ce nom, sous la même enseigne allumée. Le champ du
// haut est hors du formulaire : rien n’est gardé dans l’onglet ni envoyé (confidentialite.html#bars). Le serveur est simulé
// (page.route) : aucun essai n’écrit à l’API de production.
import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { laPoliceEstLa } from './outils/attente.mjs';
import { lireCouleur, rapport } from './outils/contraste.mjs';

const API = 'https://api-production-8ce4.up.railway.app/**';
// L’enseigne, dans les mesures du dessin (viewBox 1200 × 1020) : sa largeur utile, et le haut et le bas de la planche où l’on écrit.
const BANDE = 920;
const PLANCHE = { haut: 104, bas: 236 };
// 80 caractères, la limite du formulaire.
const LONG = 'Le Grand Café des Supporters de la Place du Marché et du Quai des Trois Rivières';

const pret = (page) => page.waitForFunction(() => {
  const f = document.getElementById('demande');
  return !f.hasAttribute('data-attente') && getComputedStyle(f).visibility !== 'hidden';
});
const ouvrir = async (page, chemin, largeur, hauteur) => {
  await page.route(API, (route) => route.abort());
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.goto(chemin);
  await page.waitForFunction(laPoliceEstLa);
  await pret(page);
};
// Ce que montre l’enseigne du haut : ses lignes, leur taille, et pour chacune son milieu et son encre (dans les mesures du dessin).
const lire = (page) => page.evaluate(() => {
  const facade = document.getElementById('facade');
  const lignes = facade.children.length ? [...facade.children] : [facade];
  // Le haut et le bas d’une ligne : de la capitale accentuée (0,95 cadratin au-dessus de la ligne de base) à la jambe d’un « p » (0,21).
  const taille = Number(facade.getAttribute('font-size'));
  const base = (i) => (facade.children.length ? 169.5 + taille * (i ? 0.795 : -0.155) : 169.5 + taille * 0.32);
  return {
    facade: lignes.map((l) => l.textContent).join(' '), lignes: lignes.map((l) => l.textContent), taille,
    larges: lignes.map((l) => l.getComputedTextLength()),
    milieux: lignes.map((l) => { const [a, b] = [l.getStartPositionOfChar(0), l.getEndPositionOfChar(l.getNumberOfChars() - 1)]; return (a.x + b.x) / 2; }),
    haut: Math.min(...lignes.map((_, i) => base(i) - taille * 0.95)), bas: Math.max(...lignes.map((_, i) => base(i) + taille * 0.21)),
    champs: [document.getElementById('nom-du-bar').value, document.getElementById('demande-bar').value],
    enseigne: (() => { const e = document.getElementById('enseigne'); return (e.children.length ? [...e.children] : [e]).map((l) => l.textContent).join(' '); })(),
    elements: facade.querySelectorAll(':not(tspan)').length, onglet: sessionStorage.length + localStorage.length,
  };
});
const poseeAuMilieu = (lu, quoi) => {
  for (const [i, milieu] of lu.milieux.entries()) expect(Math.abs(milieu), `${quoi}, ligne ${i + 1} : au milieu de l’enseigne`).toBeLessThanOrEqual(3);
  for (const large of lu.larges) expect(large, `${quoi} : tient dans la largeur de l’enseigne`).toBeLessThanOrEqual(BANDE + 1);
};

for (const [langue, chemin, vide, question] of [['en français', '/pour-les-bars.html', 'Ton bar', 'Le nom de ton bar'], ['en anglais', '/en/for-bars/', 'Your bar', 'The name of your bar']]) {
  test.describe(`le nom du bar sur l’enseigne, ${langue}`, () => {
    for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
      test(`à ${largeur} × ${hauteur} : chaque lettre tapée s’écrit sur l’enseigne, au milieu ; vidé, l’enseigne dit « ${vide} » ; rien n’est gardé ni envoyé`, async ({ page }) => {
        const demandes = [];
        await ouvrir(page, chemin, largeur, hauteur);
        await page.waitForLoadState('networkidle');
        page.on('request', (r) => demandes.push(`${r.method()} ${r.url()}`));
        const champ = page.getByLabel(question, { exact: true });
        const depart = await lire(page);
        expect(depart).toMatchObject({ facade: vide, taille: 112, champs: ['', ''] });
        poseeAuMilieu(depart, vide);
        await champ.click();
        let tape = '';
        for (const lettre of 'Chez Zoé') {
          await page.keyboard.type(lettre);
          tape += lettre;
          const lu = await lire(page);
          expect(lu, `après « ${tape} »`).toMatchObject({ facade: tape.trim(), enseigne: tape.trim(), champs: [tape, tape], taille: 112 });
          poseeAuMilieu(lu, tape);
        }
        await champ.fill('');
        expect(await lire(page)).toMatchObject({ facade: vide, taille: 112, champs: ['', ''] });
        expect((await lire(page)).onglet, 'rien dans l’onglet ni sur l’appareil').toBe(depart.onglet);
        expect(demandes, 'taper ne demande rien au réseau').toEqual([]);
      });
    }

    test('un long nom rétrécit ; un très long se pose en entier sur deux lignes, coupé entre deux mots ; du texte, jamais du HTML', async ({ page }) => {
      await ouvrir(page, chemin, 1280, 800);
      const champ = page.locator('#nom-du-bar');
      const tailles = {};
      for (const [nom, lignes] of [
        ['O', 1], ['Échappée', 1], ['Le Comptoir des Lilas', 1], ['Le Grand Café des Sports du Faubourg', 1], [LONG, 2], ['Café '.repeat(16).trim(), 2],
        ['W'.repeat(80), 1], ['Chez Zoé ⚽', 1], ['<b>Chez</b> Zoé', 1], ['<img src=x onerror=alert(1)> <script>alert(2)</script> <b>Chez nous</b>', 2],
      ]) {
        await champ.fill(nom);
        const lu = await lire(page);
        const quoi = `« ${nom.slice(0, 40)} »`;
        expect(lu.facade, `${quoi} : le nom entier`).toBe(nom);
        expect(lu.enseigne, `${quoi} : le même au-dessus du formulaire`).toBe(nom);
        expect(lu.lignes, quoi).toHaveLength(lignes);
        expect(lu.elements, `${quoi} : aucun élément créé`).toBe(0);
        poseeAuMilieu(lu, quoi);
        // Dans la hauteur de la planche, sous les lampes, capitale accentuée comprise.
        if (nom !== 'O') expect(lu.haut, `${quoi} : sous le haut de la planche`).toBeGreaterThanOrEqual(PLANCHE.haut - 6);
        expect(lu.bas, `${quoi} : au-dessus du bas de la planche`).toBeLessThanOrEqual(PLANCHE.bas);
        tailles[nom] = lu.taille;
        // Coupé à l’espace qui donne les deux lignes les plus égales.
        const ecarts = [...nom.matchAll(/ /g)].map((m) => Math.abs(m.index - (nom.length - m.index - 1)));
        if (lignes === 2) expect(Math.abs(lu.lignes[0].length - lu.lignes[1].length), `${quoi} : deux lignes qui se valent`).toBe(Math.min(...ecarts));
      }
      expect([tailles.O, tailles['Échappée'], tailles['Le Comptoir des Lilas']]).toEqual([112, 112, 112]);
      expect(tailles['Le Grand Café des Sports du Faubourg']).toBeLessThan(112);
      // Jamais plus petit que la moitié d’un nom court, tant qu’il y a des mots : il se lit encore au téléphone.
      for (const nom of ['Le Grand Café des Sports du Faubourg', LONG]) expect(tailles[nom], nom).toBeGreaterThanOrEqual(56);
    });

    for (const [geste, faire] of [['« Proposer mon bar »', (page) => page.locator('.ouverture-bars .actions .capsule').click()], ['Entrée', (page) => page.keyboard.press('Enter')]]) {
      test(`${geste} ouvre le formulaire, le nom déjà dans son champ et sur l’enseigne allumée ; le clavier du téléphone se range ; corrigé là, il l’est aussi en haut`, async ({ page }) => {
        await ouvrir(page, chemin, 390, 664);
        await page.locator('#nom-du-bar').click();
        await page.keyboard.type('Chez Zoé');
        await faire(page);
        await expect(page).toHaveURL(/#proposer$/);
        const champ = page.locator('#demande-bar');
        await expect(champ).toBeInViewport({ ratio: 1 });
        await expect(champ).toHaveValue('Chez Zoé');
        await expect(page.locator('#enseigne')).toHaveText('Chez Zoé');
        await expect(page.locator('#enseigne')).toBeInViewport({ ratio: 0.99 });
        await expect(page.locator('.devanture--nuit')).toHaveClass(/est-allumee/);
        await expect(page.locator('#nom-du-bar')).not.toBeFocused();
        await champ.fill('Chez Zoé et Paul');
        expect(await lire(page)).toMatchObject({ facade: 'Chez Zoé et Paul', enseigne: 'Chez Zoé et Paul', champs: ['Chez Zoé et Paul', 'Chez Zoé et Paul'] });
      });
    }

    test('toucher l’enseigne mène à la plaque, au téléphone comme à l’ordinateur', async ({ page }) => {
      for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
        await ouvrir(page, chemin, largeur, hauteur);
        const mot = await page.locator('#facade').boundingBox();
        await page.mouse.click(mot.x + mot.width / 2, mot.y + mot.height / 2);
        await expect(page.locator('#nom-du-bar'), `${largeur} px`).toBeFocused();
      }
    });

    // Le lien entre la plaque et l’enseigne se voit avant la première lettre.
    test(`la plaque prise, encore vide : « ${vide} » pâlit sur l’enseigne ; la première lettre s’y écrit à l’encre pleine ; laissée vide, « ${vide} » revient`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await ouvrir(page, chemin, 390, 844);
      await page.waitForFunction(() => [...document.styleSheets].some((s) => (s.href ?? '').endsWith('/pour-les-bars.css')));
      const encre = () => page.locator('#facade').evaluate((t) => [t.textContent, Number(getComputedStyle(t).opacity)]);
      expect(await encre()).toEqual([vide, 1]);
      await page.locator('#nom-du-bar').focus();
      const [mot, opacite] = await encre();
      expect(mot).toBe(vide);
      expect(opacite).toBeGreaterThan(0.2);
      expect(opacite).toBeLessThan(0.5);
      await page.keyboard.type('L');
      expect(await encre()).toEqual(['L', 1]);
      await page.keyboard.press('Backspace');
      await page.locator('#nom-du-bar').blur();
      expect(await encre()).toEqual([vide, 1]);
    });

    test('un nom tapé avant l’arrivée du script n’est pas perdu : il s’écrit sur l’enseigne et dans le formulaire', async ({ page }) => {
      let lacher;
      const retenue = new Promise((resoudre) => { lacher = resoudre; });
      await page.route(API, (route) => route.abort());
      await page.route('**/pour-les-bars.js', async (route) => { await retenue; await route.continue(); });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(chemin);
      await page.locator('#nom-du-bar').fill('Le Zinc');
      lacher();
      await pret(page);
      await expect.poll(() => lire(page)).toMatchObject({ facade: 'Le Zinc', champs: ['Le Zinc', 'Le Zinc'] });
    });

    test('au téléphone, la plaque a 52 px au moins, sous la façade et au-dessus du bouton, tous les trois dans le premier écran', async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      for (const [largeur, hauteur] of [[320, 568], [360, 640], [375, 553], [375, 667], [390, 664], [390, 844], [412, 839]]) {
        await page.setViewportSize({ width: largeur, height: hauteur });
        const lu = await page.evaluate(() => {
          const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { haut: b.top, bas: b.bottom, gauche: b.left, droite: b.right, hauteur: b.height }; };
          const champ = document.getElementById('nom-du-bar');
          return {
            devanture: r('.ouverture-bars .devanture'), champ: r('#nom-du-bar'), bouton: r('.ouverture-bars .actions .capsule'), corps: parseFloat(getComputedStyle(champ).fontSize),
            limite: champ.maxLength, formulaire: document.getElementById('demande-bar').maxLength, dedans: Boolean(champ.form), nom: champ.name,
          };
        });
        const ou = `${largeur} × ${hauteur} : ${JSON.stringify(lu)}`;
        expect(lu.devanture.haut, ou).toBeGreaterThanOrEqual(0);
        expect(lu.devanture.hauteur, ou).toBeGreaterThanOrEqual(150);
        // Elle est posée sur le trottoir (les derniers 20 % de la photo), dans la lumière de la porte : jamais sur la façade.
        expect(lu.champ.haut, ou).toBeGreaterThanOrEqual(lu.devanture.haut + 0.82 * lu.devanture.hauteur);
        expect(lu.champ.hauteur, ou).toBeGreaterThanOrEqual(52);
        expect(lu.bouton.haut, ou).toBeGreaterThanOrEqual(lu.champ.bas + 8);
        expect(lu.bouton.bas, ou).toBeLessThanOrEqual(hauteur);
        expect(lu.champ.gauche, ou).toBeGreaterThanOrEqual(16);
        expect(lu.champ.droite, ou).toBeLessThanOrEqual(largeur - 16);
        // En dessous de 16 px, l’iPhone agrandit toute la page quand on touche le champ.
        expect(lu.corps, ou).toBeGreaterThanOrEqual(16);
        // La même limite que le champ du formulaire ; hors du formulaire et sans nom : il ne part jamais tout seul.
        expect([lu.limite, lu.formulaire, lu.dedans, lu.nom], ou).toEqual([80, 80, false, '']);
      }
    });

    test('à l’ordinateur, la plaque et le bouton sont sur une ligne, de la même hauteur, à côté de la devanture', async ({ page }) => {
      for (const [largeur, hauteur] of [[1280, 720], [1440, 900], [1920, 1080]]) {
        await ouvrir(page, chemin, largeur, hauteur);
        const [plaque, bouton, devanture] = await Promise.all(['.nom-du-bar', '.ouverture-bars .actions .capsule', '.ouverture-bars .devanture'].map((s) => page.locator(s).boundingBox()));
        const ou = `${largeur} px : ${JSON.stringify({ plaque, bouton, devanture })}`;
        expect(Math.abs(plaque.y - bouton.y), ou).toBeLessThanOrEqual(1);
        expect(Math.abs(plaque.height - bouton.height), ou).toBeLessThanOrEqual(1);
        expect(plaque.width, ou).toBeGreaterThanOrEqual(224);
        expect(bouton.x - plaque.x - plaque.width, ou).toBeGreaterThanOrEqual(8);
        expect(bouton.x + bouton.width, ou).toBeLessThanOrEqual(devanture.x);
        expect(bouton.y + bouton.height, ou).toBeLessThanOrEqual(hauteur);
      }
    });

    // Vide, la plaque dit ce qu’elle attend, en grand, sur sa ligne ; prise ou remplie, la question se range au-dessus du nom.
    test('la question se lit toujours : sur la ligne quand la plaque est vide, au-dessus du nom quand on écrit ; contrastes tenus, texte à 200 % compris', async ({ page }) => {
      for (const [largeur, texte] of [[390, 100], [1440, 100], [320, 200], [390, 200]]) {
        await ouvrir(page, chemin, largeur, 844);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, texte);
        const voir = () => page.evaluate(() => {
          const r = (e) => { const b = e.getBoundingClientRect(); return { haut: b.top, bas: b.bottom, gauche: b.left, droite: b.right }; };
          const champ = document.getElementById('nom-du-bar');
          const mots = document.createRange();
          mots.selectNodeContents(champ.nextElementSibling);
          const s = getComputedStyle(champ);
          const dedans = champ.getBoundingClientRect();
          // La ligne de texte du champ : au milieu de ce que ses marges lui laissent, haute comme sa police.
          const milieu = dedans.top + parseFloat(s.borderTopWidth) + parseFloat(s.paddingTop) + (dedans.height - parseFloat(s.borderTopWidth) - parseFloat(s.borderBottomWidth) - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / 2;
          return { plaque: r(champ.closest('label')), question: r(mots), corps: parseFloat(getComputedStyle(champ.nextElementSibling).fontSize), capitales: milieu - parseFloat(s.fontSize) * 0.36, base: milieu + parseFloat(s.fontSize) * 0.36, defile: document.documentElement.scrollWidth > innerWidth };
        });
        const tient = (lu, quoi) => {
          const ou = `${largeur} px, texte à ${texte} %, ${quoi} : ${JSON.stringify(lu)}`;
          expect(lu.question.haut, ou).toBeGreaterThanOrEqual(lu.plaque.haut);
          expect(lu.question.bas, ou).toBeLessThanOrEqual(lu.plaque.bas);
          expect(lu.question.gauche, ou).toBeGreaterThanOrEqual(lu.plaque.gauche + 8);
          expect(lu.question.droite, ou).toBeLessThanOrEqual(lu.plaque.droite - 8);
          expect(lu.base, `${ou} : le nom tient dans la plaque`).toBeLessThanOrEqual(lu.plaque.bas - 4);
          expect(lu.defile, ou).toBe(false);
        };
        const repos = await voir();
        tient(repos, 'vide');
        expect(repos.corps, 'vide, elle se lit de loin').toBeGreaterThanOrEqual(18);
        await page.locator('#nom-du-bar').focus();
        // Le contour du clavier est blanc, dehors, sur la nuit : la plaque reste nue.
        const contour = await page.locator('#nom-du-bar').evaluate((c) => { const s = getComputedStyle(c); return [s.outlineStyle, s.outlineWidth, parseFloat(s.outlineOffset) >= 2, s.outlineColor]; });
        expect(contour).toEqual(['solid', '3px', true, 'rgb(247, 247, 249)']);
        const prise = await voir();
        tient(prise, 'prise');
        expect(prise.corps).toBeGreaterThanOrEqual(12);
        expect(prise.question.bas, 'la question laisse la ligne au nom').toBeLessThanOrEqual(prise.capitales + 1);
        await page.keyboard.type('Le Zinc');
        await page.locator('#nom-du-bar').blur();
        expect(await voir(), 'remplie, elle ne bouge plus').toEqual(prise);
        const couleurs = await page.locator('.nom-du-bar').evaluate((l) => ({ encre: [getComputedStyle(l.querySelector('input')).color, getComputedStyle(l.querySelector('span')).color], fond: getComputedStyle(l).backgroundImage, page: getComputedStyle(document.body).backgroundColor }));
        // Le carton de la plaque est un dégradé : sa couleur la plus sombre et la plus claire portent le texte à 4,5:1, et se voient sur la nuit.
        const cartons = couleurs.fond.match(/radial-gradient\([\s\S]*$/)[0].match(/rgb\([^)]+\)/g);
        expect(cartons).toHaveLength(2);
        for (const carton of cartons) {
          for (const encre of couleurs.encre) expect(rapport(lireCouleur(encre), lireCouleur(carton)), `${encre} sur ${carton}`).toBeGreaterThanOrEqual(4.5);
          expect(rapport(lireCouleur(carton), lireCouleur(couleurs.page)), `${carton} sur la nuit`).toBeGreaterThanOrEqual(3);
        }
      }
    });

    test('le clavier du téléphone ouvert (peu de hauteur) : l’enseigne reste sous les yeux, le champ aussi ; quand ils n’y tiennent pas ensemble, le champ d’abord', async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      // L’écran que laisse le clavier : le navigateur amène le champ au milieu, l’enseigne partirait au-dessus.
      await page.setViewportSize({ width: 390, height: 430 });
      const amener = (y) => page.evaluate((v) => scrollTo(0, scrollY + document.getElementById('nom-du-bar').getBoundingClientRect().top - v), y);
      const enVue = () => page.evaluate(() => ['facade', 'nom-du-bar'].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
      await amener(100);
      expect(await enVue(), 'avant : l’enseigne est au-dessus de l’écran').toEqual([false, true]);
      await page.locator('#nom-du-bar').focus();
      await expect.poll(enVue).toEqual([true, true]);
      await page.locator('#nom-du-bar').blur();
      // Trop bas pour les deux (un téléphone couché) : la page ne pousse pas le champ hors de l’écran.
      await page.setViewportSize({ width: 390, height: 160 });
      await amener(40);
      const avant = await page.evaluate(() => scrollY);
      await page.locator('#nom-du-bar').focus();
      await page.waitForTimeout(700);
      expect(await page.evaluate(() => scrollY)).toBe(avant);
      expect((await enVue())[1]).toBe(true);
    });

    // Un iPhone garde la page à sa hauteur et fait glisser dessus ce que le clavier laisse voir : l’enseigne se cale sous le haut de cette
    // fenêtre-là (visualViewport), même quand sa place n’est connue qu’après l’ouverture du clavier.
    test('un iPhone (la fenêtre visible glisse sur la page) : l’enseigne est ramenée sous le haut de ce qu’on voit', async ({ page }) => {
      await page.addInitScript(() => {
        const vue = new EventTarget();
        Object.assign(vue, { offsetTop: 0, height: innerHeight });
        Object.defineProperty(window, 'visualViewport', { value: vue, configurable: true });
      });
      await ouvrir(page, chemin, 390, 844);
      const haut = () => page.evaluate(() => Math.round(document.querySelector('.ouverture-bars .devanture').getBoundingClientRect().top));
      // Le clavier s’ouvre : la page a défilé, et 420 px se voient, 120 px sous son haut ; l’enseigne est juste au-dessus.
      const clavier = () => page.evaluate(() => {
        scrollTo(0, scrollY + document.querySelector('.ouverture-bars .devanture').getBoundingClientRect().top - 20);
        Object.assign(window.visualViewport, { offsetTop: 120, height: 420 });
        window.visualViewport.dispatchEvent(new Event('resize'));
      });
      await page.locator('#nom-du-bar').focus();
      await page.waitForTimeout(500);
      await clavier();
      await expect.poll(haut).toBe(120);
      expect(await page.evaluate(() => document.getElementById('nom-du-bar').getBoundingClientRect().bottom), 'le champ se voit aussi').toBeLessThanOrEqual(540);
      // Le champ laissé, la page ne bouge plus d’elle-même.
      await page.locator('#nom-du-bar').blur();
      await clavier();
      await page.waitForTimeout(200);
      expect(await haut()).toBe(20);
    });

    test('au clavier : après le menu, la plaque puis le bouton ; axe ne trouve rien à redire, la plaque vide, prise ou remplie', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await ouvrir(page, chemin, 390, 844);
      const relire = async (etat) => {
        const { violations } = await new AxeBuilder({ page }).include('.ouverture-bars').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
        expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`), etat).toEqual([]);
      };
      await relire('vide');
      await page.locator('.menu__lien').last().focus();
      await page.keyboard.press('Tab');
      await expect(page.locator('#nom-du-bar')).toBeFocused();
      await relire('prise');
      await page.keyboard.type('Le Zinc');
      await relire('remplie');
      await page.keyboard.press('Tab');
      await expect(page.locator('.ouverture-bars .actions .capsule')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('#demande-bar')).toHaveValue('Le Zinc');
      await page.keyboard.press('Tab');
      await expect(page.locator('#demande-bar'), 'puis le formulaire').toBeFocused();
    });

    test('sans script, le champ n’est pas montré : le bouton mène au chemin e-mail', async ({ browser, baseURL }) => {
      const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
      const page = await contexte.newPage();
      await page.goto(chemin);
      await expect(page.locator('#nom-du-bar')).toBeHidden();
      await expect(page.locator('.ouverture-bars .actions .capsule')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#facade')).toHaveText(vide);
      await page.locator('.ouverture-bars .actions .capsule').click();
      await expect(page.locator('#demande-secours')).toBeInViewport();
      await contexte.close();
    });
  });
}

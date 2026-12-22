// Le nom du bar, écrit sur l’enseigne dès le premier écran (22 décembre 2026) : un champ sous la devanture, chaque lettre tapée
// s’imprime sur l’enseigne, et « Proposer mon bar » ouvre le formulaire avec ce nom. Le champ du haut est hors du formulaire : rien
// n’est gardé dans l’onglet ni envoyé. Le serveur est simulé (page.route) : aucun essai n’écrit à l’API de production.
import { test, expect } from '@playwright/test';
import { laPoliceEstLa } from './outils/attente.mjs';

const API = 'https://api-production-8ce4.up.railway.app/**';
// La largeur utile de l’enseigne, dans les mesures du dessin (viewBox 1200) : pour-les-bars.js y tient les plus longs noms.
const BANDE = 920;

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
const lire = (page) => page.evaluate(() => {
  const facade = document.getElementById('facade');
  const boite = facade.getBoundingClientRect();
  const photo = facade.closest('div').getBoundingClientRect();
  return {
    facade: facade.textContent, taille: Number(facade.getAttribute('font-size')), longueur: facade.getComputedTextLength(),
    milieu: (boite.left + boite.width / 2 - photo.left) / photo.width,
    haut: document.getElementById('nom-du-bar').value, champ: document.getElementById('demande-bar').value,
    enseigne: document.getElementById('enseigne').textContent, onglet: sessionStorage.length + localStorage.length,
  };
});

for (const [langue, chemin, vide, question] of [['en français', '/pour-les-bars.html', 'Ton bar', 'Le nom de ton bar'], ['en anglais', '/en/for-bars/', 'Your bar', 'The name of your bar']]) {
  test.describe(`le nom du bar sur l’enseigne, ${langue}`, () => {
    for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
      test(`à ${largeur} × ${hauteur} : chaque lettre tapée s’écrit sur l’enseigne, au milieu ; un long nom rétrécit ; vidé, l’enseigne dit « ${vide} » ; rien n’est gardé ni envoyé`, async ({ page }) => {
        const envois = [];
        page.on('request', (r) => { if (r.method() !== 'GET') envois.push(`${r.method()} ${r.url()}`); });
        await ouvrir(page, chemin, largeur, hauteur);
        const champ = page.getByLabel(question, { exact: true });
        const depart = await lire(page);
        expect(depart).toMatchObject({ facade: vide, taille: 112, haut: '', champ: '' });
        await champ.click();
        let tape = '';
        for (const lettre of 'Le Zinc') {
          await page.keyboard.type(lettre);
          tape += lettre;
          await expect.poll(async () => (await lire(page)).facade, { message: `après « ${tape} »` }).toBe(tape.trim());
        }
        const court = await lire(page);
        expect(court).toMatchObject({ facade: 'Le Zinc', enseigne: 'Le Zinc', haut: 'Le Zinc', champ: 'Le Zinc', taille: 112 });
        expect(Math.abs(court.milieu - depart.milieu), 'le nom est au milieu de l’enseigne').toBeLessThan(0.01);
        // Un nom de 80 caractères, la limite du formulaire : il tient dans l’enseigne, plus petit, toujours au milieu.
        await champ.fill('Le Grand Café des Supporters de la Place du Marché et du Quai des Trois Rivières');
        const long = await lire(page);
        expect(long.longueur, 'un long nom tient dans l’enseigne').toBeLessThanOrEqual(BANDE + 1);
        expect(long.taille, 'il a rétréci').toBeLessThan(112);
        expect(Math.abs(long.milieu - depart.milieu)).toBeLessThan(0.01);
        await champ.fill('');
        expect(await lire(page)).toMatchObject({ facade: vide, taille: 112, champ: '' });
        await champ.fill('<b>Chez</b> Zoé');
        expect(await lire(page), 'du texte, jamais du HTML').toMatchObject({ facade: '<b>Chez</b> Zoé' });
        expect((await lire(page)).onglet, 'rien dans l’onglet ni sur l’appareil').toBe(depart.onglet);
        expect(envois).toEqual([]);
      });
    }

    for (const [geste, faire] of [['« Proposer mon bar »', (page) => page.locator('.ouverture-bars .actions .capsule').click()], ['Entrée', (page) => page.keyboard.press('Enter')]]) {
      test(`${geste} ouvre le formulaire, le nom déjà dans son champ et sur l’enseigne allumée ; corrigé là, il l’est aussi en haut`, async ({ page }) => {
        await ouvrir(page, chemin, 390, 844);
        await page.locator('#nom-du-bar').click();
        await page.keyboard.type('Chez Zoé');
        await faire(page);
        const champ = page.locator('#demande-bar');
        await expect(champ).toBeInViewport({ ratio: 1 });
        await expect(champ).toHaveValue('Chez Zoé');
        await expect(page.locator('#enseigne')).toHaveText('Chez Zoé');
        await expect(page.locator('.devanture--nuit')).toHaveClass(/est-allumee/);
        await champ.fill('Chez Zoé et Paul');
        expect(await lire(page)).toMatchObject({ facade: 'Chez Zoé et Paul', enseigne: 'Chez Zoé et Paul', haut: 'Chez Zoé et Paul' });
      });
    }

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
      await expect.poll(() => lire(page)).toMatchObject({ facade: 'Le Zinc', haut: 'Le Zinc', champ: 'Le Zinc' });
    });

    test('au téléphone, le champ a 52 px, sa question se lit, et il est entre la devanture et le bouton, tous les trois dans le premier écran', async ({ page }) => {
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
        expect(lu.champ.haut, ou).toBeGreaterThanOrEqual(lu.devanture.bas);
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

    test('le clavier du téléphone ouvert (peu de hauteur) : l’enseigne reste sous les yeux, le champ aussi', async ({ page }) => {
      await ouvrir(page, chemin, 390, 844);
      // L’écran que laisse le clavier : le navigateur amène le champ au milieu, l’enseigne partirait au-dessus.
      await page.setViewportSize({ width: 390, height: 430 });
      await page.evaluate(() => scrollTo(0, scrollY + document.getElementById('nom-du-bar').getBoundingClientRect().top - 120));
      const enVue = () => page.evaluate(() => ['facade', 'nom-du-bar'].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
      expect(await page.evaluate(() => document.getElementById('nom-du-bar').getBoundingClientRect().top)).toBeGreaterThan(0);
      await page.locator('#nom-du-bar').focus();
      await expect.poll(enVue).toEqual([true, true]);
    });

    test('sans script, le champ n’est pas montré : le bouton mène au chemin e-mail', async ({ browser, baseURL }) => {
      const contexte = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
      const page = await contexte.newPage();
      await page.goto(chemin);
      await expect(page.locator('#nom-du-bar')).toBeHidden();
      await expect(page.locator('.ouverture-bars .actions .capsule')).toBeVisible();
      await contexte.close();
    });
  });
}

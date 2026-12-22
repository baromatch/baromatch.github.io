// « Pour les bars », ses couleurs (« Carton, sous la lampe », 22 décembre 2026 : styles.css, carton.css, pour-les-bars.css) : la
// nuit, le papier du programme et du formulaire, l’ambre au seul « Proposer mon bar », du premier écran puis du bandeau (et aux places
// de la salle). Ce qu’on vérifie ici, peint tel qu’il est : le contraste de chaque petit texte sur la nuit, sur le papier et sur une
// photo (4,5:1, tests/outils/textes-peints.mjs et pixels-peints.mjs), la page au repos et chacun de ses états ; le bord des champs
// (3:1) ; le focus, bleu nuit sur le papier, ambre ou blanc sur la nuit ; la carte du formulaire de papier dès le premier
// affichage, avant l’arrivée de pour-les-bars.css ; et le décalage au chargement, la police arrivée après le premier affichage.
// Le texte agrandi, axe et la politique de sécurité ont leurs tests (texte-agrandi, accessibilite et pour-les-bars.spec.mjs, qui
// donne l’empreinte du style de la tête : le style en ligne n’a pas d’attribut style).
// Le serveur est simulé (page.route) : aucun test n’écrit à l’API de production.
import { test, expect } from '@playwright/test';
import { attendreLaPageFinie, laPoliceEstLa } from './outils/attente.mjs';
import { lireCouleur, poser, rapport } from './outils/contraste.mjs';
import { arreterLHorloge } from './outils/horloge.mjs';
import { decrireLesCouples, mesurerLesTextes, textesTropFaibles } from './outils/textes-peints.mjs';
import { decrireLesPlusFaibles, lignesTropFaibles, lirePng, mesurerAuPixel } from './outils/pixels-peints.mjs';

const PAGE = '/pour-les-bars.html';
const ADRESSE = 'https://api-production-8ce4.up.railway.app/api/public/bar-contact';
const LARGEURS = [390, 1280];
const DEBUT = new Date('2026-10-29T16:00:00Z').getTime();

const NUIT = 'rgb(10, 11, 16)';
const PAPIER = 'rgb(250, 247, 241)';
const AMBRE = 'rgb(255, 177, 61)';
const BLANC = 'rgb(247, 247, 249)';
// Un grand titre sur la nuit ou sur le bois : la crème de la lampe (carton.css).
const CREME_DE_LA_LAMPE = 'rgb(235, 225, 205)';

// Ce que la mesure des textes laisse de côté : le pied, commun à tout le site (le cadre a ses tests), l’enseigne de la devanture (un dessin muet), le
// champ piège. Les pastilles « Écran de démonstration » comptent, comme tout ce qui se lit.
const HORS_DE_LA_MESURE = '.pied, .devanture, .formulaire__piege';

const SAISIE = { '#demande-bar': 'Le Zinc des Amis', '#demande-ville': 'Paris', '#demande-nom': 'Camille Martin', '#demande-email': 'camille@lezinc.fr' };

const reponse = (status, json = {}) => ({ status, json });

// Ouvre la page comme les tests du formulaire : horloge arrêtée (les 3 s avant l’envoi se font passer d’un coup),
// serveur simulé (`reponses` : une réponse, 'silence' pour ne jamais répondre, ou 'coupure'), sans animation (une
// couleur lue est celle de l’état posé, jamais celle d’une transition). Rend la page quand le formulaire et sa feuille sont là.
async function ouvrir(page, largeur, reponses = reponse(201, { ok: true })) {
  await page.setViewportSize({ width: largeur, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route(ADRESSE, (route) => {
    if (reponses === 'silence') return undefined;
    if (reponses === 'coupure') return route.abort('failed');
    return route.fulfill({ status: reponses.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(reponses.json) });
  });
  await arreterLHorloge(page, DEBUT);
  await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await attendreLaPageFinie(page);
}

const remplir = async (page) => {
  for (const [champ, valeur] of Object.entries(SAISIE)) await page.fill(champ, valeur);
  await page.check('#demande-accord');
};
const envoyer = async (page) => {
  await page.clock.fastForward(3000);
  await page.click('#demande-envoyer');
};

// Tout le texte de la page est lu, réponses des questions comprises (les <details> fermés ne se mesurent pas).
const toutOuvrir = (page) => page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));

// Les états du formulaire, chacun avec ce qui l’amène : de quoi mesurer chaque texte et chaque fond qu’il peint.
const ETATS = [
  { nom: 'au repos', amener: async () => {} },
  {
    nom: 'des informations à corriger (résumé, erreurs sous les champs)',
    amener: async (page) => { await page.fill('#demande-email', 'camille@'); await envoyer(page); await expect(page.locator('#demande-resume')).toBeVisible(); },
    reponses: reponse(201, { ok: true }),
  },
  {
    nom: 'envoi en cours (le petit verre dans le bouton)',
    amener: async (page) => { await remplir(page); await envoyer(page); await expect(page.locator('#demande-envoyer')).toHaveAttribute('aria-disabled', 'true'); },
    reponses: 'silence',
  },
  {
    nom: 'trop d’envois (le message, l’e-mail en geste principal)',
    amener: async (page) => { await remplir(page); await envoyer(page); await expect(page.locator('#demande-alerte .message')).toBeVisible(); },
    reponses: reponse(429),
  },
  {
    nom: 'l’étape e-mail (le texte à copier, la capsule de verre)',
    amener: async (page) => { await remplir(page); await envoyer(page); await expect(page.locator('#demande-courriel')).toBeVisible(); },
    reponses: reponse(404),
  },
  {
    nom: 'hors ligne (l’e-mail en second choix)',
    amener: async (page) => { await page.context().setOffline(true); await remplir(page); await envoyer(page); await expect(page.locator('#demande-courriel.courriel--second')).toBeVisible(); },
    reponses: 'coupure',
  },
  {
    nom: 'envoyé (« C’est envoyé. », le verre plein)',
    amener: async (page) => { await remplir(page); await envoyer(page); await expect(page.locator('#demande-envoyee')).toBeVisible(); },
    reponses: reponse(201, { ok: true }),
  },
];

test.describe('le contraste de chaque texte, sur la nuit et sur le papier, mesuré', () => {
  // Une couleur faite par color-mix() (le survol de l’envoi en verre, par exemple) : le navigateur l’écrit « color(srgb r v b) »,
  // de 0 à 1, pas « rgb(…) ». Lue comme rgb, elle devenait presque noire (#010101), et un texte bleu nuit dessus tombait à
  // 1,06:1 : selon que la souris restait ou non sur le bouton après l’envoi, le test échouait au hasard.
  test('témoin : une couleur de color-mix(), que le navigateur écrit « color(srgb …) », se lit juste', async ({ page }) => {
    await page.setContent('<p style="margin: 0; background: color-mix(in srgb, #F3EEE5 82%, #0A0B10); color: #0A0B10">Envoyer ma demande</p>');
    const fond = await page.locator('p').evaluate((p) => getComputedStyle(p).backgroundColor);
    expect(fond).toMatch(/^color\(srgb /);
    const lu = lireCouleur(fond);
    for (const [canal, attendu] of [['r', 201.06], ['v', 197.14], ['b', 190.66]]) expect(lu[canal], canal).toBeCloseTo(attendu, 0);
    expect(lu.a).toBe(1);
    const mesures = await mesurerLesTextes(page, '.rien');
    expect(mesures.map((m) => [m.fond, m.texte])).toEqual([['#C9C5BF', '#0A0B10']]);
    expect(textesTropFaibles(mesures)).toEqual([]);
  });

  for (const largeur of LARGEURS) {
    for (const etat of ETATS) {
      test(`à ${largeur} px, ${etat.nom} : chaque texte à 4,5:1 au moins`, async ({ page }, infos) => {
        await ouvrir(page, largeur, etat.reponses);
        await etat.amener(page);
        await toutOuvrir(page);
        const mesures = await mesurerLesTextes(page, HORS_DE_LA_MESURE);
        expect(mesures.length).toBeGreaterThan(etat.nom === 'au repos' ? 60 : 30);
        // Le rapport de la PR : chaque couple de couleurs des petits textes, et son contraste le plus faible.
        infos.annotations.push({ type: 'contraste', description: decrireLesCouples(mesures) });
        expect(textesTropFaibles(mesures)).toEqual([]);
      });
    }
  }
});

// Le contraste tel qu’il est PEINT : le texte est caché, la page photographiée, et derrière chaque ligne chaque pixel est
// comparé à la couleur du texte (tests/outils/pixels-peints.mjs). La mesure du dessus n’empile que des couleurs de fond :
// elle ne voit ni l’ombre d’un cadre d’écran sous sa légende, ni un halo de lumière, ni un dégradé.
test.describe('le contraste, mesuré sur ce que le navigateur peint', () => {
  // Les témoins de la mesure : sans eux, une mesure qui ne verrait rien passerait pour un site sans défaut.
  test('témoin : la lecture des pixels est exacte (une couleur de fond, une couleur translucide posée sur du blanc)', async ({ page }) => {
    await page.setContent('<body style="margin:0;background:#FAF7F1"><div style="width:40px;height:40px;background:#FFB13D"></div><div style="width:40px;height:40px;background:#FFFFFF"><div style="height:40px;background:rgba(10,11,16,0.5)"></div></div>');
    const image = lirePng(await page.screenshot());
    const pixel = (x, y) => [...image.pixels.slice((y * image.largeur + x) * 4, (y * image.largeur + x) * 4 + 4)];
    expect(pixel(100, 100)).toEqual([250, 247, 241, 255]);
    expect(pixel(10, 10)).toEqual([255, 177, 61, 255]);
    // Le bleu nuit à 50 % sur du blanc : 132,5 / 133 / 135,5, à un niveau près selon l’arrondi du navigateur.
    const [r, v, b] = pixel(10, 60);
    expect([Math.abs(r - 132.5), Math.abs(v - 133), Math.abs(b - 135.5)].every((ecart) => ecart <= 1), `${r}, ${v}, ${b}`).toBe(true);
  });

  test('témoin : la mesure voit l’ombre d’un cadre sous sa légende, que la mesure des fonds ne voit pas', async ({ page }) => {
    // Le cadre d’un écran de démonstration, sa légende en gris #5C5F6B (5,94:1 sur le crème) tout près, dans son ombre.
    await page.setContent(`<body style="margin:0;background:#FAF7F1;font:14px/1.45 sans-serif">
      <div style="width:300px;height:80px;margin:40px 40px 0;border-radius:24px;background:#0A0B10;box-shadow:0 18px 44px rgba(10,11,16,0.26)"></div>
      <p style="margin:6px 40px;color:#5C5F6B">Une légende sous le cadre</p>`);
    const [fonds] = await mesurerLesTextes(page, '.nuit');
    expect(fonds.rapport).toBe(5.94);
    const [peint] = await mesurerAuPixel(page, '.nuit');
    // Un point et demi de moins, au pixel le plus assombri par l’ombre : la mesure des fonds disait 5,94:1.
    expect(peint.rapport, `peint : ${peint.texte} sur ${peint.fond}`).toBeLessThan(fonds.rapport - 1.5);
    expect(peint.rapport).toBeGreaterThan(2);
    expect(peint.fond).not.toBe('#FAF7F1');
  });

  for (const largeur of LARGEURS) {
    test(`à ${largeur} px : derrière chaque ligne de texte, chaque pixel tient 4,5:1 au moins (ombres et lumière comprises)`, async ({ page }, infos) => {
      // Une vingtaine de photos de la page, du haut en bas : plus longtemps que les 30 s d’un test ordinaire, surtout sur une machine chargée.
      test.setTimeout(150_000);
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto(PAGE);
      await attendreLaPageFinie(page);
      await page.waitForLoadState('networkidle');
      await toutOuvrir(page);
      // Le bandeau de l’action flotte sur la page : il est mesuré à part (plus bas), pas par-dessus les lignes de texte.
      await page.evaluate(() => document.querySelector('.bandeau').remove());
      const mesures = await mesurerAuPixel(page, HORS_DE_LA_MESURE);
      // Des centaines de lignes (les réponses des questions comprises) : une mesure qui n’en lit presque aucune ne prouve rien.
      expect(mesures.length).toBeGreaterThan(80);
      infos.annotations.push({ type: 'contraste peint', description: `${mesures.length} lignes ; les plus faibles : ${decrireLesPlusFaibles(mesures)}` });
      expect(lignesTropFaibles(mesures)).toEqual([]);
    });
  }
});

test.describe('la nuit et le papier', () => {
  test('la nuit dehors et sur la table ; le papier pour ce qui se lit et ce qui s’écrit ; aucune carte dans la feuille', async ({ page }) => {
    await ouvrir(page, 1280);
    const lu = await page.evaluate(() => {
      const style = (selecteur) => getComputedStyle(document.querySelector(selecteur));
      const deTous = (selecteur, prop) => [...document.querySelectorAll(selecteur)].map((e) => getComputedStyle(e)[prop]);
      return {
        classes: [document.documentElement.className, document.body.className],
        couleurDeLaBarre: document.querySelector('meta[name="theme-color"]').content,
        page: style('body').backgroundColor,
        nuits: deTous('.scene__fixe, .nappe, .contact, .pied', 'backgroundColor'),
        titres: deTous('h1, .nappe__titre', 'color'),
        blancs: deTous('.nappe h3, .heure b', 'color'),
        feuilles: deTous('main .feuille', 'backgroundColor'),
        encre: deTous('.manchette, .chap h2, .conditions__liste h3, .questions summary, .panier__etiquette', 'color'),
        // Rien ne fait carte dans la feuille : ni les conditions, ni les étapes, ni les questions n’ont de fond ou d’ombre.
        cartes: [...document.querySelectorAll('main > .feuille *')].filter((e) => { const c = getComputedStyle(e); return c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.boxShadow !== 'none'; }).map((e) => `${e.tagName.toLowerCase()}.${e.className}`),
      };
    });
    expect(lu.classes).toEqual(['jour', 'carton']);
    expect(lu.couleurDeLaBarre).toBe('#0A0B10');
    expect(lu.page).toBe(NUIT);
    // La devanture, la soirée, les outils, le kit, le formulaire, le pied : la même nuit.
    expect(lu.nuits).toEqual(Array(6).fill(NUIT));
    expect(new Set(lu.titres)).toEqual(new Set([CREME_DE_LA_LAMPE]));
    expect(new Set(lu.blancs)).toEqual(new Set([BLANC]));
    // La question de l’absent, le programme, le formulaire : le même papier.
    expect(lu.feuilles).toEqual(Array(3).fill(PAPIER));
    expect(new Set(lu.encre)).toEqual(new Set([NUIT]));
    expect(lu.cartes).toEqual([]);
  });

  test('l’ambre n’est qu’au bouton du premier écran et aux places de la salle : aucun autre fond ambre, aucun texte ambre', async ({ page }) => {
    await ouvrir(page, 1280);
    const lu = await page.evaluate((ambre) => {
      // Le lien d’évitement est ambre (l’action du clavier), et caché hors de l’écran tant qu’il n’a pas le focus.
      const hors = '.pied, .salle, .salle-soir__legende, .lien-evitement';
      const fonds = [];
      const textes = [];
      for (const e of document.querySelectorAll('body *')) {
        if (e.closest(hors) || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        const style = getComputedStyle(e);
        if (style.backgroundColor === ambre) fonds.push(`${e.tagName.toLowerCase()}.${e.className}`);
        if (style.color === ambre && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) textes.push(`${e.tagName.toLowerCase()}.${e.className}`);
      }
      return { fonds, textes };
    }, AMBRE);
    // « Proposer mon bar » (en haut), seul : « Envoyer ma demande » est de nuit, et le bouton du bandeau, ambre aussi, n’est dans la
    // page qu’une fois celui-ci parti de l’écran (tests/pour-les-bars-objet.spec.mjs).
    expect(lu.fonds).toEqual(['a.capsule']);
    expect(lu.textes).toEqual([]);
  });

  // « Proposer mon bar », survolé, dans la page et dans le bandeau (ambre, #FFC163 au survol, le texte de nuit). Le texte contre le fond
  // du bouton survolé, lu dans le style et vérifié peint : le pixel du bord intérieur du bouton est bien ce fond.
  test('« Proposer mon bar » survolé reste lisible : 4,5:1 au moins sur le fond du bouton survolé, dans la page et dans le bandeau', async ({ page }) => {
    await ouvrir(page, 1280);
    const boutons = page.locator('main .capsule, .bandeau__action', { hasText: 'Proposer mon bar' });
    await expect(boutons).toHaveCount(2);
    const survoler = async (bouton) => {
      await bouton.hover();
      await page.waitForTimeout(250);
      const lu = await bouton.evaluate((e) => ({ quoi: e.className, survole: e.matches(':hover'), texte: getComputedStyle(e).color, fond: getComputedStyle(e).backgroundColor }));
      expect(lu.survole, lu.quoi).toBe(true);
      const fond = lireCouleur(lu.fond);
      expect(fond.a, `${lu.quoi} : un fond plein`).toBe(1);
      expect(rapport(poser(lireCouleur(lu.texte), fond), fond), `${lu.quoi} survolé : ${lu.texte} sur ${lu.fond}`).toBeGreaterThanOrEqual(4.5);
      const image = lirePng(await bouton.screenshot());
      const o = (Math.floor(image.hauteur / 2) * image.largeur + 4) * 4;
      const peint = { r: image.pixels[o], v: image.pixels[o + 1], b: image.pixels[o + 2] };
      expect(peint, `${lu.quoi} : le fond peint au bord du bouton`).toEqual({ r: fond.r, v: fond.v, b: fond.b });
    };
    await survoler(page.locator('main .capsule', { hasText: 'Proposer mon bar' }));
    await page.evaluate(() => document.querySelector('.conditions').scrollIntoView());
    await expect(page.locator('.bandeau')).toHaveClass(/est-la/);
    await survoler(page.locator('.bandeau__action'));
  });

  // La carte du formulaire et le bord des champs se peignent dans le style de la tête : le formulaire s’affiche dès que son script a
  // tourné, sans attendre pour-les-bars.css. Sans eux, il paraîtrait le temps de cette feuille en bleu nuit sur du bleu nuit.
  test('avant l’arrivée de pour-les-bars.css : le premier écran est fini, la carte du formulaire de papier, ses champs bordés, son bouton de nuit', async ({ page }) => {
    let lacher;
    const retenue = new Promise((resoudre) => { lacher = resoudre; });
    await page.route('**/pour-les-bars.css', async (route) => { await retenue; await route.continue(); });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#demande')).toBeVisible();
    expect(await page.evaluate(() => [...document.styleSheets].some((f) => f.href?.endsWith('/pour-les-bars.css')))).toBe(false);
    const lire = () => page.evaluate(() => {
      const style = (selecteur) => getComputedStyle(document.querySelector(selecteur));
      return {
        premierEcran: { fond: style('.scene__fixe').backgroundColor, titre: style('h1').color, taille: style('h1').fontSize, bouton: style('.ouverture-bars .capsule').backgroundColor, enseigne: [style('.devanture text').fill, style('.devanture svg').mixBlendMode] },
        carte: style('.carte-formulaire').backgroundColor,
        champ: { fond: style('#demande-bar').backgroundColor, bord: style('#demande-bar').borderTopColor, texte: style('#demande-bar').color, haut: style('#demande-bar').height },
        envoi: { fond: style('#demande-envoyer').backgroundColor, texte: style('#demande-envoyer').color },
      };
    });
    const avant = await lire();
    expect(avant).toEqual({
      premierEcran: { fond: NUIT, titre: CREME_DE_LA_LAMPE, taille: avant.premierEcran.taille, bouton: AMBRE, enseigne: ['rgb(20, 21, 31)', 'multiply'] },
      carte: PAPIER,
      champ: { fond: 'rgb(255, 255, 255)', bord: 'rgba(10, 11, 16, 0.5)', texte: NUIT, haut: '58px' },
      envoi: { fond: NUIT, texte: BLANC },
    });
    lacher();
    await attendreLaPageFinie(page);
    // Et la feuille n’y change rien.
    expect(await lire()).toEqual(avant);
  });
});

// Des éléments qui prennent le focus : un de chaque sorte, sur le papier (le contour y est de nuit), puis sur la nuit (blanc sur la
// scène, comme toutes les scènes de carton.css ; ambre ailleurs).
const FOCUS_DU_PAPIER = ['#demande-bar', '#demande-ville', '#demande-accord', '.questions summary', '.conditions__liste a', '.formulaire__ailleurs a'];
const FOCUS_DE_LA_SCENE = ['.ouverture-bars .capsule', '.ouverture-bars__langue a'];
const FOCUS_DE_LA_NUIT = ['.menu__lien', '#salle-jouer', '#salle-places .pas__bouton--plus', '.kit__lien', '.pied__plan a'];

test.describe('le bord des champs, le focus', () => {
  // WCAG 1.4.11 : le bord d’un champ se voit à 3:1 au moins contre ce qui l’entoure (la carte) et contre son fond.
  test('le bord de chaque champ, et du texte à copier, se voit à 3:1 au moins contre la carte et contre son propre fond', async ({ page }) => {
    await ouvrir(page, 1280, reponse(404));
    await remplir(page);
    await envoyer(page);
    await expect(page.locator('#demande-courriel')).toBeVisible();
    const champs = await page.evaluate(() => [...document.querySelectorAll('#demande .panier__champ, #demande-courriel-texte')]
      .filter((c) => c.checkVisibility()).map((c) => ({
        nom: c.id,
        bord: getComputedStyle(c).borderTopColor,
        largeur: getComputedStyle(c).borderTopWidth,
        fond: getComputedStyle(c).backgroundColor,
        carte: getComputedStyle(c.closest('.carte-formulaire')).backgroundColor,
      })));
    expect(champs.map((c) => c.nom)).toEqual(['demande-bar', 'demande-nom', 'demande-email', 'demande-ville', 'demande-courriel-texte']);
    for (const c of champs) {
      expect(parseFloat(c.largeur), c.nom).toBeGreaterThanOrEqual(1);
      const carte = lireCouleur(c.carte);
      const bord = poser(lireCouleur(c.bord), carte);
      expect(rapport(bord, carte), `${c.nom} : ${c.bord} sur la carte ${c.carte}`).toBeGreaterThanOrEqual(3);
      expect(rapport(bord, lireCouleur(c.fond)), `${c.nom} : ${c.bord} sur son fond ${c.fond}`).toBeGreaterThanOrEqual(3);
    }
  });

  // Le contour du focus (2 px au moins) se voit à 3:1 au moins contre le fond qui l’entoure : bleu nuit sur le papier, blanc sur la
  // scène, ambre sur la nuit.
  test('le focus au clavier se voit : du bleu nuit sur le papier, du blanc sur la scène, de l’ambre sur la nuit, à 3:1 au moins', async ({ page }) => {
    await ouvrir(page, 1280, reponse(201, { ok: true }));
    await expect(page.locator('#salle-jouer')).toBeEnabled();
    const lire = async (selecteur) => {
      const lu = await page.locator(selecteur).first().evaluate((e) => {
        e.focus();
        const style = getComputedStyle(e);
        // Ce qui est peint autour de l’élément : les fonds de ses parents, jusqu’au premier fond plein.
        const fonds = [];
        for (let x = e.parentElement; x; x = x.parentElement) {
          const f = getComputedStyle(x).backgroundColor;
          if (!/, 0\)$/.test(f)) fonds.push(f);
          if (!/^rgba\(.*, 0\.\d+\)$/.test(f) && !/, 0\)$/.test(f)) break;
        }
        return { visible: e.matches(':focus-visible'), couleur: style.outlineColor, style: style.outlineStyle, largeur: parseFloat(style.outlineWidth), fonds };
      });
      const fond = lu.fonds.reverse().reduce((dessous, dessus) => poser(lireCouleur(dessus), dessous), { r: 255, v: 255, b: 255, a: 1 });
      return { ...lu, fond: `rgb(${Math.round(fond.r)}, ${Math.round(fond.v)}, ${Math.round(fond.b)})` };
    };
    for (const [liste, largeur, couleur] of [[FOCUS_DU_PAPIER, 2, NUIT], [FOCUS_DE_LA_SCENE, 3, BLANC], [FOCUS_DE_LA_NUIT, 2, AMBRE]]) {
      for (const selecteur of liste) {
        const lu = await lire(selecteur);
        expect(lu.visible, `${selecteur} : :focus-visible`).toBe(true);
        expect([lu.style, lu.largeur, lu.couleur], selecteur).toEqual(['solid', largeur, couleur]);
        expect(rapport(lireCouleur(lu.couleur), lireCouleur(lu.fond)), `${selecteur} sur ${lu.fond}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  test('le résumé des erreurs, qui prend le focus à l’envoi, a un contour bleu nuit sur le papier', async ({ page }) => {
    await ouvrir(page, 1280);
    await page.fill('#demande-email', 'camille@');
    await page.clock.fastForward(3000);
    // Entrée dans un champ : l’envoi au clavier, donc un focus qui se voit.
    await page.press('#demande-email', 'Enter');
    await expect(page.locator('#demande-resume')).toBeFocused();
    const contour = await page.locator('#demande-resume').evaluate((e) => ({ visible: e.matches(':focus-visible'), couleur: getComputedStyle(e).outlineColor, style: getComputedStyle(e).outlineStyle }));
    expect(contour).toEqual({ visible: true, couleur: NUIT, style: 'solid' });
  });

  // Chaque contour de focus suit --focus, la variable de styles.css (comme l’accueil). Une couleur témoin posée sur --focus, sur
  // l’élément même, doit se retrouver sur son contour : un contour peint en dur (l’ambre, ou --texte) ne la prend pas. Le résumé des
  // erreurs se lit après un envoi refusé. La scène, elle, a son blanc (carton.css).
  test('chaque contour de focus, sur le papier et sur la nuit, suit la variable --focus ; le résumé des erreurs compris', async ({ page }) => {
    await ouvrir(page, 1280);
    await expect(page.locator('#salle-jouer')).toBeEnabled();
    const TEMOIN = 'rgb(1, 2, 3)';
    const lireLesContours = (selecteurs) => page.evaluate(({ liste, temoin }) => liste.map((selecteur) => {
      const e = document.querySelector(selecteur);
      e.style.setProperty('--focus', temoin);
      e.focus();
      return `${selecteur} : ${e.matches(':focus-visible') ? getComputedStyle(e).outlineColor : 'sans :focus-visible'}`;
    }), { liste: selecteurs, temoin: TEMOIN });
    const tous = [...FOCUS_DU_PAPIER, ...FOCUS_DE_LA_NUIT];
    expect(await lireLesContours(tous)).toEqual(tous.map((selecteur) => `${selecteur} : ${TEMOIN}`));
    await page.fill('#demande-email', 'camille@');
    await page.clock.fastForward(3000);
    // Entrée dans un champ : l’envoi au clavier, donc un focus qui se voit.
    await page.press('#demande-email', 'Enter');
    await expect(page.locator('#demande-resume')).toBeFocused();
    expect(await lireLesContours(['#demande-resume'])).toEqual([`#demande-resume : ${TEMOIN}`]);
  });
});

// Ce qui bouge au chargement, la police comprise, mesuré comme tests/police.spec.mjs : les polices sont retenues derrière
// une porte, que le test n’ouvre qu’après avoir vu le premier affichage (dans la police de secours, aux mesures de
// Bricolage Grotesque), sans minuteur ; puis la page finit (sa feuille, son script, le formulaire) et la police arrive.
// Les décalages relevés (layout-shift, comme Chrome) : le remplacement de la police et tout ce que la page fait d’elle-même,
// animations comprises. Avant la police de secours, ce remplacement décalait la page de 0,04 à 0,05 ; avec elle, mesuré
// cinq fois de suite : 0,0011 à 390 px, 0,0002 à 1280 px. Le seuil, SEUIL_CLS, est serré au-dessus.
const SEUIL_CLS = 0.003;

test.describe('rien ne bouge au chargement, la police arrivée après le premier affichage', () => {
  for (const largeur of LARGEURS) {
    test(`à ${largeur} px, avec les animations, la police retenue jusqu’au premier affichage : décalage sous ${SEUIL_CLS}`, async ({ page }, infos) => {
      await page.addInitScript(() => {
        window.decalages = [];
        const garder = (entrees) => { for (const e of entrees) if (!e.hadRecentInput) window.decalages.push(e.value); };
        window.observateurDesDecalages = new PerformanceObserver((liste) => garder(liste.getEntries()));
        window.observateurDesDecalages.observe({ type: 'layout-shift', buffered: true });
        window.relever = () => garder(window.observateurDesDecalages.takeRecords());
      });
      let lacher;
      const porte = new Promise((resoudre) => { lacher = resoudre; });
      const retenues = [];
      await page.route('**/fonts/*.woff2', (route) => {
        const envoi = porte.then(() => route.continue());
        retenues.push(envoi);
        return envoi;
      });
      try {
        await page.setViewportSize({ width: largeur, height: 900 });
        await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
        // Le premier affichage, sans Bricolage Grotesque, dans la police de secours.
        await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0);
        expect(retenues.length, 'la police demandée par la page').toBeGreaterThan(0);
        expect(await page.evaluate(() => [...document.fonts].some((f) => f.family === 'Bricolage Grotesque' && f.status === 'loaded'))).toBe(false);
        expect(await page.evaluate(() => [...document.fonts].some((f) => f.family.startsWith('Bricolage repli') && f.status === 'loaded'))).toBe(true);
        lacher();
        await page.waitForFunction(laPoliceEstLa);
        await attendreLaPageFinie(page);
        await page.waitForLoadState('networkidle');
        await page.evaluate(() => new Promise((suite) => { requestAnimationFrame(() => requestAnimationFrame(suite)); }));
        const total = await page.evaluate(() => { window.relever(); return window.decalages.reduce((somme, v) => somme + v, 0); });
        infos.annotations.push({ type: 'décalage', description: `${largeur} px : ${total.toFixed(4)}` });
        expect(total, `${largeur} px`).toBeLessThanOrEqual(SEUIL_CLS);
      } finally {
        lacher();
        await Promise.all(retenues);
      }
    });
  }
});

// L’accueil (« Ici. », index.html, accueil-nuit.css, accueil-nuit.js, et le récit : accueil-soiree.css, accueil-soiree.js, la ville en
// carton placée par generateur/accueil-objets.mjs) : ce qui doit tenir chaque jour :
// - le bloc du robot (generateur/accueil.mjs) dans la page, neuf jours : un match ce soir, demain, plus tard dans la semaine,
//   commencé, fini, aucun ; la question du haut et la ligne disent le même jour ;
// - « Ta soirée, heure par heure » : sa feuille et son script après le chargement et le premier affichage ; fixe sans
//   script et avec « Réduire les animations » (la ville allumée, les heures l’une sous l’autre) ; vivant sinon (la ville
//   épinglée, éteinte à 18:42, allumée à 20:37, d’une lumière crème ; puis la nuit, puis l’intérieur du bar, à 21:00, sur tout l’écran,
//   jamais les deux ensemble) ; les trois écrans de l’appli à leur approche ; une seule étiquette « Exemple », seule dans sa bande de
//   nuit de 64 px ;
// - « Maintiens » : tenu 1,4 s, ou un appui, à la souris, au doigt et au clavier ; sous la main la feuille s’efface, ton bar monte en
//   ambre, visible où que soit le bouton ; gardée, le bouton ambre « Me prévenir » ; rien ne saute ; un bouton en mouvement réduit ;
// - le film « L’album » : jamais au premier chargement, à un écran de lui, une fois, muet, sans boucle ; son bouton (44 px, sous son
//   coin, au clavier) ; l’image fixe seule et un toucher en mouvement réduit et en économie de données ;
// - rien d’un autre site ; le premier chargement à 180 Ko au plus, ses scripts à 16 Ko au plus, aucun décalage (CLS 0) ;
// - une seule ambre pleine par vue, et un seul bouton ambre dans la page tant que la place n’est pas gardée.
// (Réécrit le 21 décembre 2026 avec la direction gagnante, puis le 22 avec le comptoir, le papier et la ville en carton : chaque
// vérification qui a encore un objet le garde, au moins aussi stricte.)
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { accueilAvecLaSemaine, blocDeLaSemaine } from '../generateur/accueil.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { attendreLeRecit, retenir } from './outils/attente.mjs';
import { racine } from './outils/environnement.mjs';

const KO = 1024;
const AMBRE = 'rgb(255, 177, 61)';
const INDEX = readFileSync(path.join(racine, 'index.html'), 'utf8');
const SEMAINE_PLEINE = JSON.parse(readFileSync(path.join(racine, 'tests', 'donnees', 'semaine-pleine.json'), 'utf8'));
const normaliser = (t) => t.replace(/\s+/g, ' ').trim();

// L’accueil que le robot écrirait à l’instant « maintenant », avec les matchs gardés de la semaine pleine (25 matchs du
// vendredi 30 octobre au jeudi 5 novembre 2026).
const accueilDu = async (maintenant, garder = () => true) => {
  const { _lisezMoi, ...liste } = SEMAINE_PLEINE;
  const site = await construireEnMemoire({ brut: { ...liste, matches: SEMAINE_PLEINE.matches.filter(garder) }, maintenant, racine });
  return accueilAvecLaSemaine(INDEX, blocDeLaSemaine({ donnees: site.donnees, textes: site.contenu.textes, maintenant }));
};
const servir = (page, html) => page.route((u) => u.pathname === '/', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
const jourUTC = (m) => m.startAt.slice(0, 10);

test.describe('le bloc du robot dans l’accueil de nuit', () => {
  test('le soir sans aucun match : la phrase dit ce que les données savent, et ne promet rien', async () => {
    const html = await accueilDu(Date.parse('2026-10-31T07:00:00Z'), () => false);
    const bloc = html.split('<!-- semaine:debut -->')[1].split('<!-- semaine:fin -->')[0];
    expect(normaliser(bloc.match(/<p class="ligne__match">([^<]*)</)[1])).toBe('Aucun match annoncé pour l’instant.');
    expect(bloc).not.toMatch(/arrivent|bientôt|prochains/);
  });

  // Les jours possibles : ce que disent la question et la ligne, lues au téléphone et à l’ordinateur, sans débordement. Un soir sans
  // match, commencé ou fini, elles parlent du prochain, avec son jour : jamais « ce soir » pour le match de demain.
  const JOURS = [
    { nom: 'des matchs ce soir', maintenant: Date.parse('2026-10-31T17:30:00Z'), garder: (m) => jourUTC(m) !== '2026-10-31' || m.startAt === '2026-10-31T19:45:00.000Z', quand: 'ce soir', ou: 'ce soir' },
    { nom: 'aucun match ce soir, le prochain demain', maintenant: Date.parse('2026-10-30T21:30:00Z'), garder: (m) => jourUTC(m) !== '2026-10-30', quand: 'demain', ou: 'demain' },
    { nom: 'les matchs de ce soir ont commencé, le prochain demain', maintenant: Date.parse('2026-10-30T21:30:00Z'), garder: () => true, quand: 'demain', ou: 'demain' },
    { nom: 'le seul match de ce soir a commencé', maintenant: Date.parse('2026-10-30T21:30:00Z'), garder: (m) => jourUTC(m) !== '2026-10-30' || m.startAt === '2026-10-30T20:05:00.000Z', quand: 'demain', ou: 'demain' },
    { nom: 'le match de ce soir est fini', maintenant: Date.parse('2026-10-30T21:30:00Z'), garder: (m) => jourUTC(m) !== '2026-10-30' || m.startAt === '2026-10-30T18:00:00.000Z', quand: 'demain', ou: 'demain' },
    { nom: 'des matchs l’après-midi, aucun le soir', maintenant: Date.parse('2026-10-31T19:00:00Z'), garder: (m) => jourUTC(m) !== '2026-10-31' || m.startAt < '2026-10-31T15:00', quand: 'demain', ou: 'demain' },
    // Le bloc d’hier soir, lu le lendemain (le robot est en retard) : le jour se compte de l’heure du visiteur.
    { nom: 'le bloc d’hier, lu un soir sans match', maintenant: Date.parse('2026-10-30T21:30:00Z'), lu: Date.parse('2026-10-31T19:00:00Z'), garder: (m) => !['2026-10-31', '2026-11-01'].includes(jourUTC(m)), quand: 'lundi', ou: 'lundi' },
    { nom: 'le prochain plus tard dans la semaine', maintenant: Date.parse('2026-10-31T07:00:00Z'), garder: (m) => !['2026-10-31', '2026-11-01'].includes(jourUTC(m)), quand: 'lundi', ou: 'lundi' },
    { nom: 'aucun match', maintenant: Date.parse('2026-10-31T07:00:00Z'), garder: () => false, quand: null, ou: 'ce soir' },
  ];
  for (const jour of JOURS) {
    for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
      test(`${jour.nom}, à ${largeur} px : la question et la ligne le disent, sans débordement`, async ({ page }) => {
        const html = await accueilDu(jour.maintenant, jour.garder);
        await page.setViewportSize({ width: largeur, height: hauteur });
        await page.clock.setFixedTime(jour.lu ?? jour.maintenant);
        await servir(page, html);
        await page.goto('/');
        await expect(page.locator('.ici__question')).toHaveText(`Ton match passe où ${jour.ou} ?`);
        const ligne = page.locator('[data-ligne]');
        await expect(ligne).toBeVisible();
        await expect(page.locator('.ici__action a[href="/pour-les-bars.html#proposer"]')).toHaveText('Proposer mon bar');
        if (jour.quand) {
          await expect(ligne.locator('[data-quand]')).toHaveText(jour.quand);
          await expect(ligne.locator('a.match')).toBeVisible();
          // La phrase vraie des bars, que le robot écrit entre ses repères, se voit.
          await expect(ligne.locator('[data-soir-phrase]')).toHaveText('Pas encore de bar : le premier s’affiche ici.');
          await expect(page.locator('[data-sb-soir]')).toBeVisible();
        } else {
          await expect(ligne.locator('.ligne__match')).toHaveText('Aucun match annoncé pour l’instant.');
          await expect(page.locator('a.match')).toHaveCount(0);
          await expect(page.locator('[data-sb-soir]')).toBeHidden();
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        const boite = await page.locator('[data-tableau]').boundingBox();
        expect(boite.x).toBeGreaterThanOrEqual(0);
        expect(boite.x + boite.width).toBeLessThanOrEqual(largeur);
      });
    }
  }
});

// ---------- Le récit : « Ta soirée, heure par heure » ----------

const CHAPITRES = ['18:42', '19:30', '20:15', '20:37', '21:00'];
const ouvrirVivant = async (page, largeur = 390, hauteur = 844) => {
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.goto('/');
  await attendreLeRecit(page);
  await expect(page.locator('[data-soiree]')).toHaveClass(/est-vivante/);
};
// Les sommets des cinq heures, dans la page.
const sommets = (page) => page.evaluate(() => [...document.querySelectorAll('[data-soiree] .chapitre')].map((c) => Math.round(c.getBoundingClientRect().top + scrollY)));
const allerA = async (page, y) => {
  await page.evaluate((y) => scrollTo(0, y), y);
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  await page.waitForTimeout(250);
};
// L’opacité de chaque lumière de la ville (une pièce de carton par arrondissement qui s’allume), telle qu’elle est peinte.
const lumieres = (page) => page.evaluate(() => [...document.querySelectorAll('.ciel .rai')].map((e) => Number(getComputedStyle(e).opacity)));

test.describe('le récit de la soirée : sa feuille et son script après le premier affichage, fixe sans eux', () => {
  test('cinq heures, dans l’ordre, avec les mots du verdict ; la feuille et le script du récit partent après le chargement et le premier affichage', async ({ page }) => {
    await ouvrirVivant(page);
    expect(await page.locator('[data-soiree] .recit__etape time').allTextContents()).toEqual(CHAPITRES);
    expect(await page.locator('[data-soiree] .recit__titre').allTextContents()).toEqual(['Tu choisis ton match.', 'La ville s’allume.', 'Tu gardes ta place.', 'Tu arrives, tu scannes.', '21:00. Tu y es.']);
    await expect(page.locator('[data-soiree] .recit__texte').nth(3)).toHaveText('À l’entrée, tu scannes le QR du bar. Ton arrivée est validée, et la soirée se colle dans ton album, en sous-bock.');
    await expect(page.locator('[data-soiree] .recit__texte').nth(1)).toHaveText('L’appli te montre les bars qui annoncent ton match, près de toi.');
    await expect(page.locator('[data-soiree] .recit__texte').nth(4)).toHaveText('Le match sur l’écran, ta place gardée, ta bande autour.');
    // 19:30 : la porte des bars, vers leur page.
    await expect(page.locator('[data-soiree] a[href="/pour-les-bars.html"]')).toHaveText('Tu tiens un bar ? Allume le tien.');
    const t = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const de = (fin) => performance.getEntriesByType('resource').find((r) => r.name.endsWith(fin))?.startTime ?? null;
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      return { feuille: de('/accueil-soiree.css'), script: de('/accueil-soiree.js'), charge: nav.loadEventEnd, fcp: fcp?.startTime ?? null };
    });
    for (const cle of ['feuille', 'script']) {
      expect(t[cle], `${cle} demandé`).not.toBeNull();
      expect(t[cle], `${cle} : ${JSON.stringify(t)}`).toBeGreaterThanOrEqual(t.charge);
      expect(t[cle], `${cle} : ${JSON.stringify(t)}`).toBeGreaterThanOrEqual(t.fcp);
    }
  });

  test('« Réduire les animations » : le récit fixe, le plan allumé, rien d’épinglé, les heures l’une sous l’autre, l’intérieur du bar en grand sous 21:00', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const page = await contexte.newPage();
    await page.goto('/');
    await attendreLeRecit(page);
    expect(await page.locator('[data-soiree]').evaluate((s) => s.classList.contains('est-vivante'))).toBe(false);
    expect(await page.locator('.ciel').evaluate((c) => getComputedStyle(c).position)).not.toBe('sticky');
    const salle = page.locator('.salle img');
    await salle.scrollIntoViewIfNeeded();
    await expect.poll(() => salle.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
    expect(await salle.evaluate((i) => { const [a, b] = [i.getBoundingClientRect(), i.closest('.chapitre').querySelector('.recit').getBoundingClientRect()]; return [getComputedStyle(i).position, getComputedStyle(i).opacity, Math.round(a.left - b.left), a.top >= b.bottom]; })).toEqual(['static', '1', 0, true]);
    const vues = await lumieres(page);
    expect(vues.length).toBe(15);
    expect(Math.min(...vues)).toBe(1);
    const y = await sommets(page);
    expect([...y].sort((a, b) => a - b)).toEqual(y);
    // Chaque heure tient en une carte, sous la précédente, sans la couvrir.
    const cartes = await page.locator('[data-soiree] .recit').evaluateAll((l) => l.map((c) => { const r = c.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; }));
    for (let i = 1; i < cartes.length; i++) expect(cartes[i][0]).toBeGreaterThanOrEqual(cartes[i - 1][1]);
    await contexte.close();
  });

  test('sans script : la feuille du récit par <noscript>, le plan allumé, le pass de 20:15, l’intérieur du bar à 21:00, sans bouton à tenir', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const page = await contexte.newPage();
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // La feuille du récit s’applique : la ville se montre, sur sa photo.
    expect(await page.locator('.cite').evaluate((c) => [getComputedStyle(c.closest('.ciel')).visibility, getComputedStyle(c, '::before').backgroundImage])).toEqual(['visible', expect.stringMatching(/\/img\/carton\/ville\.webp/)]);
    // Ni bouton à tenir, ni phrase qui en parle.
    for (const s of ['[data-tenir]', '.recit__essai', '[data-place] .recit__note', '.ecran__attend']) await expect(page.locator(s)).toBeHidden();
    await expect(page.locator('.salle img')).toBeVisible();
    const pass = page.locator('[data-place] noscript').last();
    expect(await pass.count()).toBe(1);
    // Le pass (sa copie sans script) se voit ; la page du bar, l’état d’avant le geste, non.
    const vus = await page.locator('[data-place] img.ecran').evaluateAll((l) => l.filter((i) => i.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((i) => i.getAttribute('src')));
    expect(vus).toEqual(['/img/appli/ta-soiree-300.webp']);
    expect(Math.min(...await lumieres(page))).toBe(1);
    await contexte.close();
  });

  test('vivant, au téléphone : le plan épinglé derrière les cartes, éteint à 18:42, allumé avant 21:00 ; l’heure est sur sa carte, plus d’horloge à côté (le jury, 22 décembre 2026)', async ({ page }) => {
    await ouvrirVivant(page);
    const y = await sommets(page);
    for (const [i, haut] of y.entries()) {
      await allerA(page, haut);
      // Le plan reste à l’écran, en haut, derrière la carte.
      expect(await page.locator('.ciel').evaluate((c) => Math.round(c.getBoundingClientRect().top))).toBe(0);
      if (i === 0) expect(Math.max(...await lumieres(page)), '18:42, la ville est éteinte').toBeLessThan(0.05);
    }
    expect(await page.locator('[data-soiree] .recit time').allTextContents()).toEqual(CHAPITRES);
    expect(INDEX).not.toMatch(/horloge/);
    await allerA(page, await page.locator('.chapitre--envoi').evaluate((c) => c.getBoundingClientRect().top + scrollY));
    expect(Math.min(...await lumieres(page)), 'juste avant 21:00, la ville est allumée').toBeGreaterThan(0.95);
  });

  test('la lumière de la ville est crème : aucun ambre dans le plan ni dans ses colonnes, et une seule étiquette « Exemple » pour la scène', async ({ page }) => {
    await ouvrirVivant(page);
    const plan = INDEX.slice(INDEX.indexOf('<!-- objets:plan:debut -->'), INDEX.indexOf('<!-- objets:plan:fin -->'));
    // Quinze arrondissements, chacun son numéro imprimé, à sa place (generateur/contenu/paris-carton.json).
    expect([...plan.matchAll(/<i class="rai r(\d+) k\d+"><b>(\d+)<sup>(?:e|er)<\/sup><\/b><\/i>/g)].map((m) => [m[1], m[2]]).filter(([a, b]) => a === b)).toHaveLength(15);
    expect(plan).not.toMatch(/#FFB13D|#FFC266|255, ?177, ?61/i);
    const fonds = await page.locator('.ciel .rai').evaluateAll((l) => l.map((e) => `${getComputedStyle(e, '::before').backgroundImage} ${getComputedStyle(e, '::after').backgroundImage}`));
    expect(fonds.length).toBe(15);
    for (const f of fonds) { expect(f).toMatch(/gradient/); expect(f).not.toMatch(/255, 177, 61|255, 194, 102/); }
    await expect(page.locator('.soiree__exemple')).toHaveText('Exemple · bar inventé');
    expect(INDEX.match(/Exemple · bar inventé/g)).toHaveLength(1);
  });

  // Le verdict du jury (22 décembre 2026) : la pastille seule, dans une bande de nuit de 64 px où la ville n’entre jamais.
  for (const [largeur, hauteur] of [[390, 844], [360, 740], [844, 390], [1440, 900], [1280, 720], [1920, 1080]]) {
    test(`${largeur} × ${hauteur} : l’étiquette « Exemple », seule au milieu d’une bande de nuit de 64 px, à chaque pas du défilement ; ni la ville, ni le bar, ni une feuille n’y passe devant elle`, async ({ page }) => {
      test.slow();
      await ouvrirVivant(page, largeur, hauteur);
      const { haut, course } = await page.evaluate(() => { const r = document.querySelector('[data-soiree]').getBoundingClientRect(); return { haut: r.top + scrollY, course: r.height - innerHeight }; });
      for (let k = 0; k <= 20; k += 1) {
        await allerA(page, Math.ceil(haut + (course * k) / 20));
        const lu = await page.evaluate(() => {
          const bande = document.querySelector('.soiree__exemple'), pastille = bande.querySelector('span');
          const [b, p] = [bande, pastille].map((e) => e.getBoundingClientRect());
          const dessus = [0.02, 0.35, 0.65, 0.98].flatMap((x) => [6, 32, 60].map((y) => document.elementFromPoint(innerWidth * x, y))).filter((e) => !bande.contains(e)).map((e) => e?.className ?? 'rien');
          return { bande: [b.left, b.top, b.width, b.height].map(Math.round), milieu: Math.abs((p.top + p.bottom - b.top - b.bottom) / 2), marge: Math.round(p.left - document.querySelector('.chapitre .recit').getBoundingClientRect().left), nuit: getComputedStyle(bande).backgroundColor, opacite: getComputedStyle(bande).opacity, dessus };
        });
        expect(lu, `à ${k * 5} %`).toEqual({ bande: [0, 0, largeur, 64], milieu: expect.any(Number), marge: 0, nuit: 'rgb(10, 11, 16)', opacite: '1', dessus: [] });
        expect(lu.milieu, `à ${k * 5} % : au milieu de sa bande`).toBeLessThanOrEqual(1);
      }
    });
  }

  // La troisième relecture (22 décembre 2026) : au téléphone, la feuille de 19:30 passait sur la ville allumée, trois cents pixels de bois nu
  // sous elle. Elle se pose maintenant en bas de l’écran, au-dessus du menu, et y reste pendant que la ville s’allume, entière et libre.
  for (const [largeur, hauteur] of [[390, 844], [390, 664], [360, 740], [320, 640]]) {
    test(`${largeur} × ${hauteur}, à 19:30 : la feuille se pose au-dessus du menu et y reste ; au-dessus d’elle, la ville entière s’allume, rien ne la couvre`, async ({ page }) => {
      await ouvrirVivant(page, largeur, hauteur);
      const feuille = page.locator('.chapitre:nth-of-type(2) .recit');
      const { debut, fin } = await page.locator('.chapitre:nth-of-type(2)').evaluate((c) => { const r = c.getBoundingClientRect(); return { debut: r.top + scrollY - innerHeight / 2, fin: r.bottom + scrollY - innerHeight }; });
      const pas = [];
      for (let y = debut; y <= fin; y += 30) {
        await allerA(page, Math.round(y));
        pas.push(await feuille.evaluate((f) => {
          const [carte, ville, bande] = [f, document.querySelector('.cite'), document.querySelector('.soiree__exemple')].map((e) => e.getBoundingClientRect());
          const menu = document.querySelector('.menu__liste');
          const bas = getComputedStyle(menu).position === 'fixed' ? menu.getBoundingClientRect().top : innerHeight;
          return { y: scrollY, carte: [Math.round(carte.top), Math.round(bas - carte.bottom)], ville: [ville.left, ville.top - bande.bottom, innerWidth - ville.right, carte.top - ville.bottom].map(Math.round), allumees: [...document.querySelectorAll('.ciel .rai')].filter((r) => Number(getComputedStyle(r).opacity) > 0.95).length };
        }));
      }
      // Posée : d’un pas à l’autre, elle ne bouge plus.
      const posee = pas.filter((p, i) => i && Math.abs(p.carte[0] - pas[i - 1].carte[0]) <= 1);
      const dit = JSON.stringify(posee);
      expect(posee.length * 30, `elle reste, le temps de voir : ${JSON.stringify(pas)}`).toBeGreaterThanOrEqual(240);
      for (const p of posee) {
        expect(p.carte[1], `au-dessus du menu, tout près : ${dit}`).toBeGreaterThanOrEqual(8);
        expect(p.carte[1], dit).toBeLessThanOrEqual(24);
        for (const marge of p.ville) expect(marge, `la ville entière, libre de tous côtés : ${dit}`).toBeGreaterThanOrEqual(0);
      }
      // Elle s’allume pendant ce temps : ses douze premiers arrondissements, l’un après l’autre.
      expect(posee[0].allumees, dit).toBeLessThanOrEqual(6);
      expect(posee.at(-1).allumees, dit).toBeGreaterThanOrEqual(12);
      expect(posee.map((p) => p.allumees)).toEqual(posee.map((p) => p.allumees).toSorted((a, b) => a - b));
    });
  }

  // 21:00, le sommet de la page : on entre dans le bar. L’image prend tout l’écran sous la bande ; elle ne se télécharge qu’à son approche,
  // et une seule des deux.
  // Ta bande (22 décembre 2026) : au téléphone, ta chaise finit à 52,5 % de l’image ; à l’ordinateur, ta bande commence à 41,5 % de sa largeur.
  for (const [largeur, hauteur, fichier, bande] of [[390, 844, 'supporters-tel', { bas: 0.525 }], [1440, 900, 'supporters-large', { gauche: 0.415 }]]) {
    test(`${largeur} × ${hauteur} : à 21:00 la ville laisse la place au bar et à ta bande, sur tout l’écran ; la feuille se pose sans couvrir ni ta chaise ni personne`, async ({ page }) => {
      const demandes = [];
      page.on('request', (r) => { const c = new URL(r.url()).pathname; if (/\/(bar-table|supporters)-/.test(c)) demandes.push(c); });
      await ouvrirVivant(page, largeur, hauteur);
      await page.waitForTimeout(500);
      expect(demandes, 'rien avant de défiler').toEqual([]);
      // Dès 20:15, elle part : elle est là quand la ville s’efface.
      await page.locator('[data-place]').evaluate((c) => c.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await expect.poll(() => demandes.length, 'dès 20:15').toBeGreaterThan(0);
      const debut = await page.locator('.chapitre--envoi').evaluate((c) => c.getBoundingClientRect().top + scrollY);
      const lire = async (part) => {
        await allerA(page, Math.round(debut + hauteur * part));
        return page.evaluate(() => { const i = document.querySelector('.salle img'), r = i.getBoundingClientRect(), c = document.querySelector('.chapitre--envoi .recit').getBoundingClientRect(); return { opacite: Number(getComputedStyle(i).opacity), image: [r.left, r.top, r.right, r.bottom].map(Math.round), carte: [c.left, c.top, c.right, c.bottom].map(Math.round), taille: [i.naturalWidth, i.naturalHeight] }; });
      };
      expect((await lire(-0.1)).opacite, 'avant, la ville seule').toBe(0);
      await expect.poll(() => page.locator('.salle img').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
      // Jamais les deux images ensemble (la troisième relecture du 22 décembre 2026) : la ville descend dans la nuit, la nuit tient, le bar monte.
      const pas = [];
      for (let part = -0.05; part < 0.44; part += 0.035) {
        const { opacite } = await lire(part);
        const nuit = await page.locator('.ciel__cam').evaluate((c) => ['::before', '::after'].map((q) => Number(getComputedStyle(c, q).opacity)));
        pas.push({ part: Number(part.toFixed(3)), ville: (1 - nuit[0]) * (1 - nuit[1]), bar: opacite });
      }
      const dit = JSON.stringify(pas);
      expect(pas.filter((p) => p.ville > 0 && p.bar > 0), `les deux ensemble : ${dit}`).toEqual([]);
      expect(pas.filter((p) => p.ville === 0 && p.bar === 0).length, `un moment de nuit entre les deux : ${dit}`).toBeGreaterThan(0);
      expect(pas.filter((p) => p.ville > 0.05 && p.ville < 0.95).length, `la ville descend peu à peu : ${dit}`).toBeGreaterThan(0);
      expect(pas.filter((p) => p.bar > 0.05 && p.bar < 0.95).length, `le bar monte peu à peu : ${dit}`).toBeGreaterThan(0);
      const entre = await lire(0.42);
      expect(entre.opacite).toBe(1);
      expect(entre.image, 'tout l’écran, sous la bande').toEqual([0, 64, largeur, hauteur]);
      const pose = await lire(largeur < 900 ? 0.75 : 0.7);
      expect(pose.image).toEqual([0, 64, largeur, hauteur]);
      expect(pose.carte[3]).toBeLessThanOrEqual(hauteur);
      if (bande.bas) {
        // La photo couvre l’écran (cover, 50 % 18 %) : où finit ta chaise, et la feuille en dessous.
        const h = largeur * (pose.taille[1] / pose.taille[0]);
        expect(pose.carte[1], 'la feuille sous ta chaise').toBeGreaterThanOrEqual(Math.floor(64 - (h - (hauteur - 64)) * 0.18 + h * bande.bas));
      } else expect(pose.carte[2], 'la feuille à gauche de ta bande').toBeLessThanOrEqual(largeur * bande.gauche);
      expect(new Set(demandes.map((c) => c.replace(/\.\w+$/, '')))).toEqual(new Set([`/img/carton/${fichier}`]));
    });
  }

  test('les écrans de l’appli : aucun au premier chargement, chacun à l’approche de son heure, dans son cadre « Écran de démonstration »', async ({ page }) => {
    const demandes = [];
    let charge = false;
    page.once('load', () => { charge = true; });
    page.on('request', (r) => { if (new URL(r.url()).pathname.startsWith('/img/appli/')) demandes.push({ chemin: new URL(r.url()).pathname, avant: !charge }); });
    await ouvrirVivant(page);
    expect(demandes.filter((d) => d.avant)).toEqual([]);
    // Trois écrans (CORRECTIONS du verdict, point 1) : 18:42 « Ce soir », 20:15 « Ta soirée », 20:37 « Tu y es » ; ni 19:30 ni 21:00.
    const cadres = page.locator('[data-soiree] .appli');
    expect(await cadres.count()).toBe(3);
    for (const e of await cadres.locator('> .exemple').allTextContents()) expect(e).toBe('Écran de démonstration');
    const attendus = [['18:42', 'ce-soir'], ['20:15', 'ta-soiree'], ['20:37', 'tu-y-es']];
    expect(await cadres.evaluateAll((l) => l.map((f) => [f.closest('.chapitre').querySelector('time').textContent, f.querySelector('img.ecran').dataset.src.match(/([a-z-]+)-300\.webp$/)[1]]))).toEqual(attendus);
    for (const [rang, [heure]] of attendus.entries()) {
      await cadres.nth(rang).scrollIntoViewIfNeeded();
      await expect.poll(() => cadres.nth(rang).locator('img.ecran').first().evaluate((i) => i.complete && i.naturalWidth > 0), { message: heure }).toBe(true);
    }
    // Chaque écran entier dans son cadre : aucune ligne coupée par la carte.
    for (const c of await cadres.evaluateAll((l) => l.map((f) => { const [a, b] = [f.getBoundingClientRect(), f.closest('.recit').getBoundingClientRect()]; return a.left >= b.left && a.right <= b.right && a.bottom <= b.bottom; }))) expect(c).toBe(true);
  });

  test('à l’ordinateur : chaque carte tient dans l’écran sous la bande de l’étiquette, les mots à gauche, l’écran de l’appli à droite', async ({ page }) => {
    for (const hauteur of [900, 768]) {
      await ouvrirVivant(page, 1440, hauteur);
      const cartes = page.locator('[data-soiree] .recit');
      for (let i = 0; i < 5; i += 1) {
        const haut = await cartes.nth(i).evaluate((c) => { const r = c.getBoundingClientRect(); return r.top + scrollY - (innerHeight - r.height) / 2; });
        await allerA(page, haut);
        const lu = await cartes.nth(i).evaluate((c) => {
          const boite = (e) => { const r = e.getBoundingClientRect(); return { g: r.left, d: r.right, h: r.top, b: r.bottom }; };
          const image = c.querySelector(':scope > figure');
          return { ecran: innerHeight, carte: boite(c), titre: boite(c.querySelector('h2')), image: image && boite(image) };
        });
        expect(lu.carte.b - lu.carte.h, `carte ${i + 1}, ${hauteur} px`).toBeLessThanOrEqual(lu.ecran - 64);
        if (lu.image) expect(lu.image.g, `carte ${i + 1} : l’image à droite des mots`).toBeGreaterThanOrEqual(lu.titre.d);
      }
    }
  });

  // Relevé deux fois : à 200 %, « La ville s’allume. » allait jusqu’au bord droit de l’écran, sur la ville.
  test('à l’ordinateur, texte à 200 % : aucune feuille ne passe les deux tiers de l’écran ; la ville et le bar restent à droite', async ({ page }) => {
    for (const [largeur, hauteur] of [[1440, 900], [1280, 720]]) {
      await ouvrirVivant(page, largeur, hauteur);
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await page.waitForFunction(() => document.documentElement.classList.contains('grand'));
      const droites = await page.locator('[data-soiree] .recit').evaluateAll((l) => l.map((c) => c.getBoundingClientRect().right / innerWidth));
      expect(droites).toHaveLength(5);
      for (const [i, d] of droites.entries()) expect(d, `${largeur} px, feuille ${i + 1}`).toBeLessThanOrEqual(0.7);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
      await page.goto('about:blank');
    }
  });

  test('« Réduire les animations », à l’ordinateur : les heures en deux colonnes sous le plan, aucune moitié vide', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await contexte.newPage();
    await page.goto('/');
    await attendreLeRecit(page);
    const cartes = await page.locator('[data-soiree] .recit').evaluateAll((l) => l.map((c) => { const r = c.getBoundingClientRect(); return { g: r.left, d: r.right, h: r.top + scrollY, b: r.bottom + scrollY }; }));
    const [gauche, droite] = [cartes.filter((c) => c.d <= 720), cartes.filter((c) => c.g >= 720)];
    expect(gauche.length + droite.length).toBe(5);
    // L’ordre se lit : la première colonne, puis la seconde.
    expect(cartes.slice(0, gauche.length)).toEqual(gauche);
    // L’intérieur du bar finit la seconde colonne.
    const salle = await page.locator('.salle img').evaluate((i) => { const r = i.getBoundingClientRect(); return { g: r.left, b: r.bottom + scrollY }; });
    expect(salle.g).toBeGreaterThanOrEqual(720);
    const fin = (l) => Math.max(...l.map((c) => c.b));
    expect(Math.abs(fin(gauche) - fin([...droite, salle])), 'les deux colonnes finissent presque ensemble').toBeLessThanOrEqual(400);
    await contexte.close();
  });
});

// La loi Évin : le plan dessiné, le récit dit en mots, le film et le sous-bock de l’album ne montrent ni ne disent rien à
// boire ; aucun écusson ni logo. Les écrans de l’appli montrent une vraie affiche ; le film et l’album, les deux clubs inventés.
test('le plan, les mots du récit, le film et l’album : rien à boire, rien qui pousse à boire, et une vraie affiche sur les écrans', () => {
  const OBJETS = readFileSync(path.join(racine, 'generateur', 'accueil-objets.mjs'), 'utf8');
  expect(OBJETS).not.toMatch(/verre|tireuse|bouteille|pinte|bi[eè]re|chope|cocktail|\bvin\b|boire/i);
  const recit = INDEX.slice(INDEX.indexOf('<div class="soiree"'), INDEX.indexOf('<!-- Pour les bars'));
  const mots = recit.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ');
  expect(mots).not.toMatch(/verre|tireuse|bouteille|pinte|bi[eè]re|chope|cocktail|\bvin\b|boire|apéro|happy hour|tournée|!/i);
  expect(recit).toContain('PSG – Galatasaray à 21:00');
  expect(recit).not.toContain('Alvène – Orvèle');
  // L’image de 21:00 dit ce qu’elle montre.
  expect(recit).toMatch(/alt="Un bar en carton, à 21:00&nbsp;: ta bande, de dos, devant le match&nbsp;; les écharpes de deux clubs inventés, deux maillots, 21 et 00, et entre eux ta chaise ambre\."/);
  expect(recit).toMatch(/Exemple · un album&nbsp;: le dernier sous-bock, Orvèle – Alvène, 8&nbsp;déc\. Matchs inventés\./);
  // « Exemple » une fois par scène inventée : la bande du récit, puis la légende du film (CORRECTIONS, point 2).
  expect(mots.match(/exemple/gi)).toHaveLength(2);
  expect(mots).not.toMatch(/c’est un exemple/i);
});

test.describe('« Maintiens » pour garder ta place (un exemple)', () => {
  const garde = (page) => page.locator('[data-tenir]');
  const GARDEE = 'Place gardée, pour l’exemple';
  const DIT = 'La vraie se garde dans l’appli.';
  // Ta place dans la ville : la pièce de ton bar, ambre, et sa colonne de lumière.
  const taPlace = (page) => page.locator('.ciel .toi').evaluateAll((l) => l.map((e) => Number(getComputedStyle(e).opacity)));
  // Le pass de 20:15, dans la pénombre tant que la place n’est pas gardée.
  const pass = (page) => page.locator('[data-place] img.ecran--apres').first();
  const lueur = (page) => pass(page).evaluate((i) => Number(getComputedStyle(i).opacity));
  test('avec « Réduire les animations », c’est un bouton : un appui garde la place tout de suite', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.waitForFunction(() => document.querySelector('[data-tenir-mot]')?.textContent === 'Garder ma place', null, { timeout: 15_000 });
    await garde(page).scrollIntoViewIfNeeded();
    await expect(page.locator('[data-tenir-dit]')).toHaveText('Un appui suffit.');
    // L’image fixe est entière : le pass s’y lit d’emblée.
    expect(await lueur(page)).toBe(1);
    const b = await garde(page).boundingBox();
    expect(b.height).toBeGreaterThanOrEqual(44);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    await expect(garde(page)).toHaveText(GARDEE);
    await expect(page.locator('[data-tenir-dit]')).toHaveText(DIT);
    await expect.poll(() => taPlace(page)).toEqual([1, 1]);
  });

  test('au pointeur : tenu, l’ambre monte et la place est gardée au bout de 1,4 s, le doigt encore posé ; le pass s’allume', async ({ page }) => {
    await ouvrirVivant(page);
    await garde(page).scrollIntoViewIfNeeded();
    const b = await garde(page).boundingBox();
    expect(b.height).toBeGreaterThanOrEqual(44);
    await expect(page.locator('[data-tenir-dit]')).toHaveText('Tiens le bouton, ou appuie une fois.');
    await expect.poll(() => lueur(page)).toBeLessThan(0.5);
    expect(await taPlace(page), 'avant le geste, rien d’ambre dans la ville').toEqual([0, 0]);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(400);
    expect(await garde(page).evaluate((g) => g.classList.contains('se-remplit'))).toBe(true);
    await expect(garde(page)).toHaveText('Maintiens pour garder ta place');
    await page.waitForTimeout(1300);
    await expect(garde(page)).toHaveText(GARDEE);
    await page.mouse.up();
    await expect(garde(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('[data-tenir-dit]')).toHaveText(DIT);
    // La demande, au sommet : le bouton ambre, à la largeur de la feuille, sous le doigt qui vient de garder la place.
    const demande = page.locator('[data-place] a[data-suite][href="#attente"]');
    await expect(demande).toBeVisible();
    await expect(demande).toHaveText('Me prévenir');
    const forme = await demande.evaluate((a) => { const r = a.getBoundingClientRect(), t = a.closest('.recit').querySelector('.recit__texte').getBoundingClientRect(); return { fond: getComputedStyle(a).backgroundColor, haut: r.height, colonne: r.width - t.width }; });
    expect(forme.fond).toBe(AMBRE);
    expect(forme.haut).toBeGreaterThanOrEqual(56);
    expect(forme.colonne).toBeGreaterThanOrEqual(-1);
    await expect.poll(() => lueur(page)).toBe(1);
    // Une seule phrase le dit : « Rien n’est réservé. » laisse la place au message ; ta place s’allume dans la ville, en
    // ambre, et le reste jusqu’à 21:00, où elle s’éteint la dernière.
    await expect(page.locator('[data-place] .recit__note')).toBeHidden();
    await expect.poll(() => taPlace(page)).toEqual([1, 1]);
    expect(await page.locator('.ciel .toi--rai').evaluate((e) => getComputedStyle(e).backgroundImage)).toMatch(/rgb\(255, 177, 61\)/);
    await page.evaluate(() => document.querySelector('.chapitre--envoi').scrollIntoView({ block: 'end', behavior: 'instant' }));
    await expect.poll(() => taPlace(page)).toEqual([1, 1]);
  });

  test('le bouton pressé à la souris, relâché dehors : rien n’est gardé, le geste s’annule', async ({ page }) => {
    await ouvrirVivant(page, 1440, 900);
    await page.evaluate(() => document.querySelector('[data-tenir]').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(300);
    // L’horloge de la page à la main : sur une machine chargée, une attente de 400 ms en durait plus de 1 400.
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    const b = await garde(page).boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.clock.runFor(1300);
    expect(await garde(page).evaluate((g) => g.classList.contains('se-remplit'))).toBe(true);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height + 120);
    expect(await garde(page).evaluate((g) => g.classList.contains('se-remplit'))).toBe(false);
    await page.clock.runFor(3000);
    await page.mouse.up();
    await page.clock.runFor(200);
    await expect(garde(page)).toHaveText('Maintiens pour garder ta place');
    expect(await page.locator('[data-place]').evaluate((p) => p.classList.contains('est-gardee'))).toBe(false);
    await expect.poll(() => taPlace(page)).toEqual([0, 0]);
  });

  test('un appui bref suffit aussi (le verdict : « un appui, Entrée ou la barre d’espace la gardent aussi »)', async ({ page }) => {
    await ouvrirVivant(page);
    await garde(page).click();
    await expect(garde(page)).toHaveText(GARDEE);
    await expect(page.locator('[data-tenir-dit]')).toHaveText(DIT);
  });

  for (const touche of ['Space', 'Enter']) {
    test(`au clavier (${touche}) : un appui suffit`, async ({ page }) => {
      await ouvrirVivant(page);
      await garde(page).focus();
      await page.keyboard.press(touche);
      await expect(garde(page)).toHaveText(GARDEE);
      await expect(page.locator('[data-tenir-dit]')).toHaveText(DIT);
    });

    // Relevé par quatre relectures : la touche tenue ne montrait rien.
    test(`au clavier (${touche}), tenue : le même geste qu’au doigt ; le bouton se remplit, ton bar monte, la place est gardée la touche encore enfoncée ; la page ne défile pas`, async ({ page }) => {
      await ouvrirVivant(page);
      await garde(page).evaluate((b) => { b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.focus({ preventScroll: true }); });
      await page.waitForTimeout(300);
      const y = await page.evaluate(() => scrollY);
      await page.keyboard.down(touche);
      await expect(garde(page)).toHaveClass(/se-remplit/);
      await expect.poll(() => taPlace(page)).toEqual([1, 1]);
      // Une touche tenue se répète : cela ne garde rien plus tôt, ni ne recommence le geste.
      await page.keyboard.down(touche);
      expect(await garde(page).evaluate((g) => g.classList.contains('se-remplit'))).toBe(true);
      await expect(garde(page)).toHaveText(GARDEE);
      await page.keyboard.up(touche);
      expect(await page.evaluate(() => scrollY)).toBe(y);
      await expect(garde(page)).toBeFocused();
    });
  }

  // Le doigt levé : la feuille monte sous la bande, son heure et son titre encore là, puis la place gardée, « Me prévenir » et le pass allumé
  // (le jury, 22 décembre 2026 : la page défilait de 175 à 512 px, le titre sortait par le haut et la table vide se voyait dessous). Texte
  // agrandi, tout n’y tient pas : l’action, elle, se voit toujours.
  for (const [largeur, hauteur, texte] of [[390, 844, ''], [390, 664, ''], [360, 640, ''], [320, 568, ''], [390, 844, '200%']]) {
    test(`au doigt, ${largeur} × ${hauteur}, texte à ${texte || '100%'} : posé et tenu, la place est gardée le doigt encore posé, la page ne défile pas ; relâché, la place gardée et l’action se voient, sous le titre`, async ({ browser }) => {
      const contexte = await browser.newContext({ viewport: { width: largeur, height: hauteur }, hasTouch: true, isMobile: true });
      const page = await contexte.newPage();
      await page.goto('/');
      await attendreLeRecit(page);
      await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, texte);
      await garde(page).evaluate((b) => b.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(300);
      const b = await garde(page).boundingBox();
      const y = await page.evaluate(() => scrollY);
      const doigt = await contexte.newCDPSession(page);
      await doigt.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
      await expect(garde(page)).toHaveClass(/se-remplit/);
      await expect(garde(page)).toHaveText(GARDEE);
      expect(await page.evaluate(() => scrollY), 'le doigt posé').toBe(y);
      await doigt.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(() => taPlace(page)).toEqual([1, 1]);
      const vue = () => page.evaluate(() => {
        const [bande, feuille, titre, pastille, action, tel] = ['.soiree__exemple', '[data-place] .recit', '#t-place', '[data-tenir]', '[data-suite]', '[data-place] .telephone'].map((s) => document.querySelector(s).getBoundingClientRect());
        const [haut, bas] = [bande.bottom, innerHeight - 53];
        return { y: Math.round(scrollY), feuille: Math.round(feuille.top - haut), titre: titre.top >= haut && titre.bottom <= bas, pastille: Math.round(pastille.top - haut), action: action.top >= haut && action.bottom <= bas, pass: Math.round(Math.min(tel.bottom, bas) - tel.top) };
      });
      // Le défilement doux est fini quand deux lectures se suivent et se ressemblent.
      let lu = await vue();
      await expect.poll(async () => { const avant = lu.y; await page.waitForTimeout(120); lu = await vue(); return lu.y === avant; }).toBe(true);
      expect(lu.action, JSON.stringify(lu)).toBe(true);
      expect(lu.pastille, 'hors du voile de la bande (26 px)').toBeGreaterThanOrEqual(26);
      if (!texte) {
        expect(lu.titre, JSON.stringify(lu)).toBe(true);
        expect(lu.feuille, 'le haut de la feuille, sous la bande').toBeGreaterThanOrEqual(0);
        expect(lu.pass, 'le pass allumé, à l’écran').toBeGreaterThanOrEqual({ 844: 280, 664: 100, 640: 80, 568: 0 }[hauteur]);
      }
      await contexte.close();
    });
  }

  // Le geste de la page : sous la main, la feuille s’efface, et la ville, où ton bar monte, est derrière. Où que soit le bouton
  // dans l’écran, texte agrandi compris, la pièce ambre s’y voit ; seuls transform, opacity et visibility bougent.
  for (const [largeur, hauteur, texte] of [[390, 844, ''], [390, 664, ''], [390, 844, '200%'], [844, 390, ''], [1440, 900, '']]) {
    test(`${largeur} × ${hauteur}, texte à ${texte || '100%'} : tenu, la feuille s’efface sauf le bouton, et ton bar se voit, le bouton en haut, au milieu ou en bas de l’écran`, async ({ page }) => {
      test.slow(); // trois places du bouton, le geste entier à chacune
      await ouvrirVivant(page, largeur, hauteur);
      await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, texte);
      await page.waitForTimeout(300);
      for (const part of [0.22, 0.5, 0.72]) {
        await garde(page).evaluate((b, k) => { const r = b.getBoundingClientRect(); scrollTo({ top: r.top + scrollY - innerHeight * k, behavior: 'instant' }); b.classList.add('se-remplit'); }, part);
        // Le geste au bout de sa course (les transitions de temps ; la caméra, elle, suit le défilement).
        const lu = await page.evaluate(async () => {
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          // Celles du récit : tout en haut, sur une machine rapide, le sous-bock tombe encore.
          const temps = document.getAnimations().filter((a) => a.timeline === document.timeline && a.effect.target.closest('[data-soiree]'));
          const proprietes = [...new Set(temps.map((a) => a.transitionProperty ?? a.animationName))];
          for (const a of temps) a.finish();
          await new Promise((r) => requestAnimationFrame(r));
          const piece = document.querySelector('.toi--halo').getBoundingClientRect();
          const vue = Math.max(0, Math.min(piece.right, innerWidth) - Math.max(piece.left, 0)) * Math.max(0, Math.min(piece.bottom, innerHeight) - Math.max(piece.top, 0)) / (piece.width * piece.height);
          const recit = document.querySelector('[data-place] .recit');
          return { proprietes, vue, feuille: Number(getComputedStyle(recit, '::before').opacity), reste: [...recit.children].filter((e) => !e.matches('.tenir')).map((e) => Number(getComputedStyle(e).opacity)), bouton: Number(getComputedStyle(document.querySelector('.tenir')).opacity) };
        });
        await garde(page).evaluate((b) => b.classList.remove('se-remplit'));
        expect(lu.proprietes.filter((p) => !['transform', 'opacity', 'visibility'].includes(p)), `bouton à ${part}`).toEqual([]);
        expect(Math.max(lu.feuille, ...lu.reste), `bouton à ${part} : la feuille s’efface`).toBe(0);
        expect(lu.bouton).toBe(1);
        expect(lu.vue, `bouton à ${part} : la pièce de ton bar, dans l’écran`).toBeGreaterThanOrEqual(0.5);
      }
    });
  }

  // Au téléphone, la ville descend sous la main : la pièce ambre se tient entière dans la place libre, au-dessus du bouton (ou dessous),
  // jamais sous la bande de l’étiquette (la troisième relecture du 22 décembre 2026).
  for (const [largeur, hauteur, part] of [[390, 844, 0.55], [360, 740, 0.6], [390, 844, 0.3]]) {
    test(`${largeur} × ${hauteur}, le bouton à ${part} de l’écran : tenu, ton bar est entier, hors du bouton et de la bande`, async ({ page }) => {
      await ouvrirVivant(page, largeur, hauteur);
      await garde(page).evaluate((b, k) => { const r = b.getBoundingClientRect(); scrollTo({ top: r.top + scrollY - innerHeight * k, behavior: 'instant' }); }, part);
      await page.waitForTimeout(300);
      const b = await garde(page).boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await expect(garde(page)).toHaveClass(/se-remplit/);
      const lu = await page.evaluate(async () => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const a of document.getAnimations().filter((x) => x.timeline === document.timeline && x.effect.target.closest('[data-soiree]'))) a.finish();
        await new Promise((r) => requestAnimationFrame(r));
        const [piece, bouton, bande] = ['.toi--halo', '[data-tenir]', '.soiree__exemple'].map((s) => document.querySelector(s).getBoundingClientRect());
        return { haut: piece.top, bas: piece.bottom, gauche: piece.left, droite: piece.right, bouton: [bouton.top, bouton.bottom], bande: bande.bottom, large: innerWidth, fin: innerHeight };
      });
      await page.mouse.up();
      const dit = JSON.stringify(lu);
      expect(lu.haut, dit).toBeGreaterThanOrEqual(lu.bande);
      expect(lu.bas, dit).toBeLessThanOrEqual(lu.fin - 53);
      expect(lu.bas <= lu.bouton[0] + 1 || lu.haut >= lu.bouton[1] - 1, `hors du bouton : ${dit}`).toBe(true);
      expect(lu.gauche, dit).toBeGreaterThanOrEqual(0);
      expect(lu.droite, dit).toBeLessThanOrEqual(lu.large);
    });
  }

  test('la place gardée, rien ne saute : la pastille prend la place du bouton, et le pass reste où il était, à 390 px et à l’ordinateur', async ({ page }) => {
    test.slow(); // la page entière, à trois tailles
    for (const [largeur, hauteur] of [[390, 844], [360, 740], [1440, 900]]) {
      await ouvrirVivant(page, largeur, hauteur);
      await garde(page).evaluate((b) => b.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(300);
      const places = () => page.evaluate(() => ['[data-tenir]', '[data-place] .telephone'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top + scrollY)));
      const avant = await places();
      await garde(page).click();
      await expect(garde(page)).toHaveText(GARDEE);
      await expect(page.locator('[data-suite]')).toBeVisible();
      for (const [i, y] of (await places()).entries()) expect(Math.abs(y - avant[i]), `${largeur} px : ${avant} → ${await places()}`).toBeLessThanOrEqual(1);
      await page.goto('about:blank');
    }
  });

  test('« Réduire les animations » : l’image fixe dit la même chose ; un appui, et la pièce ambre est levée dans la ville allumée, sans mouvement', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await attendreLeRecit(page);
    await garde(page).click();
    await expect.poll(() => taPlace(page)).toEqual([1, 1]);
    const piece = await page.locator('.toi--halo').evaluate((e) => ({ mot: e.textContent, leve: getComputedStyle(e).transform, bouge: getComputedStyle(e).transitionProperty, dans: (() => { const [a, b] = [e.getBoundingClientRect(), e.closest('.ciel').getBoundingClientRect()]; return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom; })() }));
    expect(piece).toEqual({ mot: 'Ton bar', leve: expect.stringMatching(/^matrix\(/), bouge: 'opacity', dans: true });
    // Et la feuille, elle, n’a pas bougé sous la main.
    expect(await page.locator('[data-place] .recit__titre').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  });
});

// Le film 3D « L’album » (« oui » du propriétaire, question 2 du verdict), avant la liste d’attente. « Le sous-bock du soir » a laissé
// 21:00 à l’intérieur du bar (le jury, 22 décembre 2026) : il est sur la page Presse.
const FILMS = [
  { nom: '« L’album », avant la liste d’attente', cle: 'album-1x1', taille: 'width="720" height="720"', lieu: '.souvenir__mots', legende: 'Exemple · un album : le dernier sous-bock, Orvèle – Alvène, 8 déc. Matchs inventés.' },
];
for (const { nom, cle, taille, lieu, legende } of FILMS) {
  test.describe(`le film ${nom}`, () => {
    const film = (page) => page.locator(`[data-film="${cle}"]`);
    const video = (page) => film(page).locator('video');
    const bouton = (page) => film(page).locator('[data-film-bouton]');
    const yAller = (page) => film(page).evaluate((f) => f.scrollIntoView({ block: 'center', behavior: 'instant' }));

    test('jamais au premier chargement ; il vient à un écran de lui, joue une fois, muet, sans boucle ; son bouton dit « Pause », puis « Rejouer »', async ({ page }) => {
      const demandes = [];
      let charge = false;
      page.once('load', () => { charge = true; });
      page.on('request', (r) => { const c = new URL(r.url()).pathname; if (c.startsWith('/img/film-3d/')) demandes.push({ c, avant: !charge }); });
      await ouvrirVivant(page);
      await page.waitForTimeout(500);
      expect(demandes.filter((d) => /\.(webm|mp4)$/.test(d.c) || d.avant)).toEqual([]);
      await expect(film(page).locator('figcaption span')).toHaveText(legende);
      expect(await page.locator(lieu).locator(`[data-film="${cle}"]`).count()).toBe(1);
      // Son image à moitié à l’écran, son bouton encore dessous : il attend.
      await film(page).locator('.film3d__cadre').evaluate((c) => { const r = c.getBoundingClientRect(); scrollTo({ top: r.top + scrollY + r.height * 0.6 - innerHeight, behavior: 'instant' }); });
      await page.waitForTimeout(1200);
      expect(await film(page).evaluate((f) => f.classList.contains('joue')), 'le sous-bock et la pause ne se voient pas encore').toBe(false);
      await yAller(page);
      await expect.poll(() => video(page).evaluate((v) => !v.paused && v.currentTime > 0), { timeout: 15_000 }).toBe(true);
      // Quand il part, son image et son bouton sont entiers à l’écran, au-dessus du bandeau du bas.
      const vus = await film(page).evaluate((f) => {
        const liste = document.querySelector('.menu__liste');
        const bas = getComputedStyle(liste).position === 'fixed' ? liste.getBoundingClientRect().top : innerHeight;
        return { image: f.querySelector('.film3d__cadre').getBoundingClientRect().top >= 0, bouton: f.querySelector('[data-film-bouton]').getBoundingClientRect().bottom <= bas };
      });
      expect(vus).toEqual({ image: true, bouton: true });
      // Le fichier du téléphone (360 px), servi par le site.
      expect(demandes.some((d) => d.c.startsWith(`/img/film-3d/${cle}-360.`))).toBe(true);
      expect(demandes.filter((d) => d.avant)).toEqual([]);
      expect(await video(page).evaluate((v) => ({ muet: v.muted, boucle: v.loop }))).toEqual({ muet: true, boucle: false });
      await expect(bouton(page)).toHaveText('Pause');
      await video(page).evaluate((v) => { v.currentTime = Math.max(0, v.duration - 0.25); });
      await expect(bouton(page)).toHaveText('Rejouer', { timeout: 10_000 });
      expect(await video(page).evaluate((v) => v.ended && v.paused)).toBe(true);
      await bouton(page).click();
      await expect(bouton(page)).toHaveText('Pause');
    });

    test('son bouton : 44 px au moins, sous son coin, hors de l’image, au clavier', async ({ page }) => {
      await ouvrirVivant(page);
      await yAller(page);
      await expect(bouton(page)).toBeVisible();
      const [b, image] = await Promise.all([bouton(page).boundingBox(), film(page).locator('.film3d__cadre').boundingBox()]);
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.y).toBeGreaterThanOrEqual(image.y + image.height);
      expect(b.x + b.width).toBeLessThanOrEqual(image.x + image.width + 1);
      await expect.poll(() => bouton(page).textContent(), { timeout: 15_000 }).toBe('Pause');
      await bouton(page).focus();
      await page.keyboard.press('Enter');
      await expect(bouton(page)).toHaveText('Lecture');
      expect(await video(page).evaluate((v) => v.paused)).toBe(true);
    });

    for (const [mode, options, avant] of [
      ['« Réduire les animations »', { reducedMotion: 'reduce' }, null],
      ['l’économie de données', {}, () => { Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }); }],
    ]) {
      test(`${mode} : l’image fixe entière, le film ne part que sur un toucher`, async ({ browser }) => {
        const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options });
        if (avant) await contexte.addInitScript(avant);
        const page = await contexte.newPage();
        const demandes = [];
        page.on('request', (r) => { if (/\/img\/film-3d\/.*\.(webm|mp4)$/.test(r.url())) demandes.push(new URL(r.url()).pathname); });
        await page.goto('/');
        await page.waitForFunction((c) => !document.querySelector(`[data-film="${c}"] [data-film-bouton]`).hidden, cle, { timeout: 15_000 });
        await yAller(page);
        await page.waitForTimeout(1500);
        expect(demandes).toEqual([]);
        const affiche = film(page).locator('img');
        await expect(affiche).toBeVisible();
        await expect.poll(() => affiche.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
        await expect(bouton(page)).toHaveText('Lire le film');
        await bouton(page).click();
        await expect.poll(() => demandes.length).toBeGreaterThan(0);
        for (const d of demandes) expect(d).toContain(`/${cle}`);
        await expect(bouton(page)).toHaveText('Pause');
        await contexte.close();
      });
    }

    test('son image fixe : moins de 30 Ko, ses dimensions écrites, servie par le site', () => {
      const img = INDEX.match(new RegExp(`<figure class="film3d[^"]*" data-film="${cle}"[\\s\\S]*?<img ([^>]+)>`))[1];
      expect(img).toContain(taille);
      expect(img).toMatch(/loading="lazy"/);
      for (const fichier of [`${cle}-affiche.webp`, `${cle}-affiche.avif`]) {
        expect(readFileSync(path.join(racine, 'img', 'film-3d', fichier)).length, fichier).toBeLessThan(30 * KO);
      }
      expect(INDEX).not.toMatch(/<video[^>]*\b(autoplay|loop|poster|src)=/);
    });
  });
}

test('un seul film sur l’accueil ; sorti de l’écran, il s’arrête', async ({ page }) => {
  await ouvrirVivant(page);
  expect(await page.locator('[data-film]').evaluateAll((l) => l.map((f) => f.dataset.film))).toEqual(['album-1x1']);
  const lire = () => page.locator('[data-film]').evaluate((f) => ({ joue: !f.querySelector('video').paused, mot: f.querySelector('[data-film-bouton]').textContent }));
  await page.locator('[data-film]').evaluate((f) => f.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect.poll(async () => (await lire()).joue, { timeout: 15_000 }).toBe(true);
  expect(await lire()).toEqual({ joue: true, mot: 'Pause' });
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(lire).toEqual({ joue: false, mot: 'Lecture' });
});

test.describe('le poids, les hôtes, la stabilité', () => {
  // Le premier écran réserve d’emblée (accueil-nuit.css, 109 px) la hauteur de l’en-tête du téléphone : le script qui la
  // mesure ne déplace rien quand la police arrive (Lighthouse au téléphone voyait le titre glisser de 11 px, CLS 0,004).
  for (const largeur of [360, 390, 412]) {
    test(`à ${largeur} px : la place de l’en-tête, réservée d’emblée, est sa vraie hauteur`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 823 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      const lu = await page.evaluate(() => {
        document.documentElement.style.removeProperty('--tete');
        return { tete: document.querySelector('body > .entete').offsetHeight, haut: getComputedStyle(document.querySelector('.ici')).paddingTop };
      });
      // La place réservée : max(10px, env(safe-area-inset-top)) + 109 px + 10 px, la même avec ou sans le script.
      expect(lu).toEqual({ tete: 109, haut: '129px' });
    });
  }

  test('au téléphone : rien d’un autre site, le premier chargement à 180 Ko au plus (texte en gzip), ses scripts à 16 Ko au plus, le récit et le film après, CLS 0', async ({ browser, baseURL }) => {
    const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await contexte.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    const page = await contexte.newPage();
    const origine = new URL(baseURL).origin;
    const ailleurs = [];
    const reponses = [];
    let charge = false;
    page.once('load', () => { charge = true; });
    page.on('request', (r) => { if (new URL(r.url()).origin !== origine) ailleurs.push(r.url()); });
    page.on('response', (r) => {
      const avant = !charge;
      reponses.push(r.body().then((corps) => {
        const type = r.headers()['content-type'] ?? '';
        return { adresse: r.url(), avant, type, brut: corps.length, transfert: /text|javascript|json|svg|css|html/.test(type) ? gzipSync(corps).length : corps.length };
      }, () => null));
    });
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const lues = (await Promise.all(reponses)).filter(Boolean);
    const avant = lues.filter((r) => r.avant);
    const total = avant.reduce((s, r) => s + r.transfert, 0);
    const scripts = avant.filter((r) => /javascript/.test(r.type)).reduce((s, r) => s + r.brut, 0);
    expect(ailleurs).toEqual([]);
    expect(total / KO, `transférés : ${avant.map((r) => `${new URL(r.adresse).pathname} ${(r.transfert / KO).toFixed(1)}`).join(', ')}`).toBeLessThanOrEqual(180);
    expect(scripts / KO).toBeLessThanOrEqual(16);
    const chemins = avant.map((r) => new URL(r.adresse).pathname);
    for (const plusTard of ['/accueil-scene.js', '/main.js', '/accueil-soiree.css', '/accueil-soiree.js']) expect(chemins).not.toContain(plusTard);
    expect(chemins.filter((c) => c.startsWith('/img/film-3d/') || c.startsWith('/img/appli/'))).toEqual([]);
    expect(await page.evaluate(() => window.__cls)).toBe(0);
    // La politique de sécurité : les fichiers du site, et Formspree pour la liste d’attente, rien d’autre.
    const csp = INDEX.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    expect(csp.match(/https?:\/\/[^\s;]+/g)).toEqual(['https://formspree.io', 'https://formspree.io']);
    expect(csp).toMatch(/script-src 'self';/);
    expect(csp).toMatch(/style-src 'self';/);
    await contexte.close();
  });

  test('les scripts de l’accueil : ni eval, ni WebAssembly, ni adresse d’un autre site', () => {
    for (const fichier of ['accueil-nuit.js', 'accueil-soiree.js', 'accueil.js']) {
      const code = readFileSync(path.join(racine, fichier), 'utf8');
      expect(code, fichier).not.toMatch(/\beval\s*\(|new Function|WebAssembly|https?:\/\/|hardwareConcurrency/);
    }
  });

  test('une seule ambre pleine par demi-écran, du haut au bas de la page (téléphone et ordinateur, fixe et vivant)', async ({ browser }) => {
    for (const reduit of ['reduce', 'no-preference']) {
      for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
        const contexte = await browser.newContext({ viewport: { width: largeur, height: hauteur }, reducedMotion: reduit });
        const page = await contexte.newPage();
        await page.goto('/');
        await attendreLeRecit(page);
        const vues = await page.evaluate(async (ambre) => {
          const sorties = [];
          const H = innerHeight;
          const total = document.documentElement.scrollHeight;
          for (let y = 0; y < total; y += H * 0.5) {
            scrollTo(0, y);
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            sorties.push([...document.querySelectorAll('body *')].filter((el) => {
              const r = el.getBoundingClientRect();
              if (r.bottom <= 0 || r.top >= H || r.width === 0) return false;
              const s = getComputedStyle(el);
              // Le trait qui monte dans le bouton tenu n’est pas un bouton plein : 7 px, le temps du geste.
              return s.backgroundColor === ambre && s.visibility !== 'hidden' && s.opacity !== '0' && r.height > 8;
            }).length);
          }
          return sorties;
        }, AMBRE);
        expect(Math.max(...vues), `à ${largeur} px (${reduit}), par demi-écran : ${vues.join(' ')}`).toBeLessThanOrEqual(1);
        // Avant le geste de 20:15, le seul bouton ambre de la page est « Me prévenir », au premier écran ; l’envoi de la liste d’attente est
        // un pavé d’encre.
        expect(await page.locator('.attente__bouton').evaluate((b) => getComputedStyle(b).backgroundColor)).toBe('rgb(10, 11, 16)');
        await contexte.close();
      }
    }
  });
});

test.describe('l’inscription, les étiquettes « Exemple », le texte agrandi, le pied et la fin du parcours', () => {
  // 1. « Me prévenir » (le premier écran) mène au formulaire de la liste d’attente de la page, juste après le récit ;
  // le même formulaire qu’hier : la même adresse Formspree, les mêmes champs, la même ligne de confidentialité.
  test('« Me prévenir » mène au formulaire de la page, qui part à l’adresse d’hier avec les mêmes champs, rien de plus', async ({ page }) => {
    await page.goto('/');
    const cibles = await page.$$eval('a', (a) => a.filter((l) => l.textContent.trim() === 'Me prévenir').map((l) => l.getAttribute('href')));
    expect(cibles, 'le premier écran, et la suite du geste de 20:15').toEqual(['#attente', '#attente']);
    await expect(page.locator('a[data-suite]'), 'elle attend le geste').toBeHidden();
    const formulaire = page.locator('#attente');
    expect(await formulaire.evaluate((f) => f.tagName)).toBe('FORM');
    await expect(formulaire).toHaveAttribute('action', 'https://formspree.io/f/mqpeedoj');
    await expect(formulaire).toHaveAttribute('method', 'POST');
    expect(await formulaire.evaluate((f) => [...new Set([...f.elements].filter((e) => e.name).map((e) => e.name))])).toEqual(['ville', 'email', '_gotcha', '_subject']);
    await expect(formulaire.locator('.attente__etiquette')).toHaveText('Préviens-moi quand l’appli arrive dans ta ville');
    await expect(formulaire.locator('a[href="/confidentialite.html#liste-attente"]')).toHaveCount(1);
    // Juste après le récit, sous « Garde la soirée. » : la demande suit le moment fort.
    expect(await formulaire.evaluate((f) => f.closest('.souvenir')?.querySelector('h2')?.textContent)).toBe('Garde la soirée.');
    // La demande a son titre, juste au-dessus d’elle, à l’écran quand on arrive du premier écran.
    await expect(page.locator('.souvenir__demande')).toHaveText('Me prévenir');
    await expect(formulaire.locator('button[type="submit"]')).toHaveText('Me prévenir');
    await page.getByRole('link', { name: 'Me prévenir', exact: true }).click();
    await expect(formulaire.locator('#attente-mail')).toBeInViewport();
    await expect(page.locator('.souvenir__demande')).toBeInViewport();
  });

  // Le jury, 22 décembre 2026 : la marge de la feuille suivait la fenêtre, pas la feuille. À 1920 px, le champ de l’adresse faisait 12 px et
  // le titre tombait syllabe par syllabe ; à 2560, lettre par lettre. Aucun contrôle ne regardait la feuille aussi large.
  test('de 1024 à 2560 px : la feuille « Garde la soirée. » s’ouvre au bord du logo, son titre et celui des bars restent entiers, et une adresse se lit dans son champ', async ({ page }) => {
    for (const [largeur, hauteur] of [[1024, 768], [1250, 800], [1280, 800], [1440, 900], [1680, 1050], [1920, 1080], [2560, 1440]]) {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const lu = await page.evaluate(() => {
        const lignes = (e) => { const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].map((r) => Math.round(r.bottom))).size; };
        const [titre, bars] = ['.souvenir h2', '.patron h2'].map((s) => document.querySelector(s));
        return { champ: Math.round(document.querySelector('.souvenir .attente__champ').getBoundingClientRect().width), titre: lignes(titre), bars: lignes(bars), bord: Math.round(titre.getBoundingClientRect().left), logo: Math.round(document.querySelector('.entete a, header a').getBoundingClientRect().left) };
      });
      expect(lu.champ, `${largeur} px : le champ de l’adresse`).toBeGreaterThanOrEqual(260);
      expect([lu.titre, lu.bars], `${largeur} px : les titres`).toEqual(largeur < 1250 ? [2, 2] : [1, 1]);
      expect(Math.abs(lu.bord - lu.logo), `${largeur} px : le bord de la feuille et le logo`).toBeLessThanOrEqual(1);
    }
  });

  test('une inscription, l’envoi intercepté : il part à l’adresse d’hier, et la page dit merci', async ({ page }) => {
    const envois = [];
    await page.route('https://formspree.io/**', (route) => { envois.push({ url: route.request().url(), corps: route.request().postData() }); route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
    await page.goto('/');
    await page.getByRole('link', { name: 'Me prévenir', exact: true }).click();
    await page.locator('#attente-mail').fill('fan.invente@example.com');
    await page.locator('#attente button[type="submit"]').click();
    await expect(page.locator('#attente-retour')).toContainText('fan.invente@example.com');
    expect(envois.map((e) => e.url)).toEqual(['https://formspree.io/f/mqpeedoj']);
  });

  // 2. Le premier écran montre le vrai prochain coup d’envoi (le bloc du robot) et aucun match inventé : ni Alvène ni
  // Orvèle, aucune lumière d’exemple ; l’étiquette du récit peut fermer l’écran, sous le vrai tableau, jamais à côté.
  for (const [largeur, hauteur] of [[390, 844], [360, 740], [1440, 900]]) {
    test(`à ${largeur} px, à 100 et 200 % : le premier écran montre le vrai coup d’envoi, aucun match inventé`, async ({ page }) => {
      await ouvrirVivant(page, largeur, hauteur);
      for (const taille of ['', '200%']) {
        await page.evaluate((t) => { document.documentElement.style.fontSize = t; scrollTo(0, 0); }, taille);
        await page.waitForTimeout(200);
        const vus = await page.evaluate(() => {
          const textes = [];
          const marche = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let n = marche.nextNode(); n; n = marche.nextNode()) {
            const e = n.parentElement;
            if (!e || e.closest('.visuellement-cache, [aria-hidden="true"]') || !e.checkVisibility()) continue;
            const r = e.getBoundingClientRect();
            if (r.bottom > 0 && r.top < innerHeight && n.textContent.trim()) textes.push(n.textContent.trim());
          }
          return textes.join(' ');
        });
        expect(vus.replace(/\s+/g, ' '), taille || '100%').toMatch(/Ton match passe où (ce soir |demain |lundi |mardi |mercredi |jeudi |vendredi |samedi |dimanche )?\?/);
        expect(vus, taille || '100%').not.toMatch(/Alvène|Orvèle|scène imaginée/);
        const lu = await page.evaluate(() => {
          const dedans = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
          const etiquette = document.querySelector('.soiree__exemple').getBoundingClientRect();
          const tableau = document.querySelector('[data-tableau]').getBoundingClientRect();
          return {
            allumees: [...document.querySelectorAll('.ciel .rai')].filter((e) => dedans(e) && Number(getComputedStyle(e).opacity) > 0.05).length,
            etiquetteVue: etiquette.top < innerHeight,
            sousLeTableau: etiquette.top >= tableau.bottom,
          };
        });
        if (lu.etiquetteVue) expect(lu.sousLeTableau, taille || '100%').toBe(true);
        expect(lu.allumees, taille || '100%').toBe(0);
      }
    });
  }

  // 5 et 7. À 360 px et 200 % : « Me prévenir » entier au premier écran ; les phrases ne se coupent pas en leur milieu.
  test('à 360 px et 200 % : « Me prévenir » au premier écran ; « 21:00. Tu y es. » se coupe au point', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.waitForTimeout(200);
    const prevenir = await page.locator('.ici__action .bouton').boundingBox();
    expect(prevenir.y + prevenir.height).toBeLessThanOrEqual(740);
    const lignes = await page.locator('#t-envoi').evaluate((el, ph) => {
      const noeuds = [];
      const marche = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = marche.nextNode(); n; n = marche.nextNode()) noeuds.push(n);
      return ph.map((phrase) => {
        for (const n of noeuds) {
          const i = n.textContent.replace(/\u00a0/g, ' ').indexOf(phrase);
          if (i < 0) continue;
          const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + phrase.length);
          return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size;
        }
        return -1;
      });
    }, ['21:00.', 'Tu y es.']);
    expect(lignes).toEqual([1, 1]);
  });

  // 9. Le pied, et l’état sous l’action du premier écran : aucune ligne ne finit par « · », au téléphone, à 100 et 200 %.
  for (const largeur of [390, 360]) {
    test(`le pied à ${largeur} px, 100 et 200 % : aucun « · » en bout de ligne`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto('/');
      for (const taille of ['', '200%']) {
        await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, taille);
        const pendants = await page.evaluate(() => {
          const fautes = [];
          for (const pied of document.querySelectorAll('.pied, .ici__pied')) {
          const marche = document.createTreeWalker(pied, NodeFilter.SHOW_TEXT);
          for (let n = marche.nextNode(); n; n = marche.nextNode()) {
            for (const m of n.textContent.matchAll(/·\s*(\S)/g)) {
              const a = document.createRange(); a.setStart(n, m.index); a.setEnd(n, m.index + 1);
              const j = m.index + m[0].length - 1;
              const b = document.createRange(); b.setStart(n, j); b.setEnd(n, j + 1);
              const [ra, rb] = [a.getClientRects()[0], b.getClientRects()[0]];
              if (ra && rb && rb.top > ra.bottom - 2) fautes.push(n.textContent.trim());
            }
          }
          }
          return fautes;
        });
        expect(pendants, taille || '100%').toEqual([]);
      }
    });
  }

  // 12. À l’ordinateur, le récit finit à 21:00 : la carte à gauche, le bar à droite ; aucune moitié vide.
  test('à 1440 px, 21:00 : la carte à gauche, le bar à droite, son écran allumé ; aucune moitié vide', async ({ page }) => {
    await ouvrirVivant(page, 1440, 900);
    await allerA(page, await page.locator('.chapitre--envoi').evaluate((c) => c.getBoundingClientRect().top + scrollY + innerHeight * 0.7));
    await expect.poll(() => page.locator('.salle img').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
    await page.waitForTimeout(500);
    const carte = await page.locator('.chapitre--envoi .recit').boundingBox();
    expect(carte.x + carte.width).toBeLessThanOrEqual(1440 * 0.5);
    expect(carte.y).toBeGreaterThanOrEqual(64); expect(carte.y + carte.height).toBeLessThanOrEqual(900);
    const image = await page.screenshot();
    const droite = await page.evaluate(async (octets) => {
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(octets)], { type: 'image/png' }));
      const toile = new OffscreenCanvas(bitmap.width, bitmap.height);
      const x = toile.getContext('2d');
      x.drawImage(bitmap, 0, 0);
      const part = (g, h, l, b, garder) => { const d = x.getImageData(g, h, l, b).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (garder(d[i], d[i + 1], d[i + 2])) n += 1; return n / (d.length / 4); };
      return {
        // Le terrain, vert et lumineux, sur l’écran du bar ; devant lui, les maillots 21 et 00, et ta chaise ambre entre eux ; rien de noir sur
        // toute la moitié droite.
        ecran: part(900, 165, 220, 100, (r, v, b) => v > 110 && v > r + 15), ambre: part(975, 430, 70, 80, (r, v, b) => r > 170 && r > b + 60 && v > 90 && v < r - 20),
        vingtEtUn: part(850, 370, 60, 110, (r, v, b) => v > r + 20 && v > b), zeroZero: part(1085, 370, 70, 110, (r, v, b) => b > r + 20 && b > v + 10),
        noir: part(740, 100, 690, 780, (r, v, b) => r + v + b < 24),
      };
    }, [...image]);
    expect(droite.ecran, JSON.stringify(droite)).toBeGreaterThan(0.6);
    expect(droite.ambre, JSON.stringify(droite)).toBeGreaterThan(0.3);
    expect(droite.vingtEtUn, JSON.stringify(droite)).toBeGreaterThan(0.4);
    expect(droite.zeroZero, JSON.stringify(droite)).toBeGreaterThan(0.35);
    expect(droite.noir, JSON.stringify(droite)).toBeLessThan(0.25);
  });

  // 11. Le premier affichage est de nuit : les feuilles bloquent l’affichage, la page dit sa nuit au navigateur ; la
  // feuille du récit vient après (ou par <noscript>).
  test('le premier affichage est de nuit : color-scheme sombre, les feuilles dans la tête, la racine de nuit', async ({ page }) => {
    expect(INDEX).toContain('<meta name="color-scheme" content="dark">');
    expect(INDEX.split('</head>')[0]).toMatch(/<link rel="stylesheet" href="\/styles\.css">\n<link rel="stylesheet" href="\/accueil-nuit\.css">\n<link rel="stylesheet" href="\/deux-encres\.css">\n<noscript><link rel="stylesheet" href="\/accueil-soiree\.css"><\/noscript>/);
    await page.goto('/');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(10, 11, 16)');
  });
});

// La liste d’attente au téléphone, touchée sans focus (comme sur un iPhone), avec /main.js lent à venir : une adresse vide
// puis incomplète, depuis « Me prévenir » du premier écran ou depuis le formulaire, à la fin du récit. Le message se voit
// au-dessus du bandeau du bas, tout de suite, puis encore quand la page a bougé et que le champ se quitte (le clavier se
// ferme) ; role="status" le fait lire.
const messageALEcran = () => {
  const r = document.getElementById('attente-retour').getBoundingClientRect();
  const liste = document.querySelector('.menu__liste');
  const bas = liste && getComputedStyle(liste).position === 'fixed' ? liste.getBoundingClientRect().top - 3 : innerHeight;
  return r.height > 0 && r.top >= 0 && r.bottom <= bas;
};
// Au téléphone, la feuille du récit arrive après le chargement et épingle le plan (le récit grandit) : si elle arrive
// pendant qu’on lit le message de la liste d’attente, plus bas, rien ne bouge à l’écran.
test('390 px : la feuille du récit arrive pendant que le message de la liste d’attente s’affiche, le message ne bouge pas', async ({ page }) => {
  const { demandee, laisser } = await retenir(page, '**/accueil-soiree.css');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await demandee;
  await page.evaluate(() => scrollTo(0, document.querySelector('.souvenir').getBoundingClientRect().top + scrollY));
  await page.locator('#attente-mail').fill('fan.inventee@exemple');
  await page.evaluate(() => document.querySelector('.attente__bouton').scrollIntoView({ block: 'end' }));
  await page.locator('.attente__bouton').click();
  await expect(page.locator('#attente-retour')).toHaveText(/Il manque la fin/);
  await expect.poll(() => page.evaluate(messageALEcran)).toBe(true);
  const avant = await page.locator('#attente-retour').evaluate((e) => e.getBoundingClientRect().top);
  await laisser();
  await attendreLeRecit(page);
  await expect(page.locator('[data-soiree]')).toHaveClass(/est-vivante/);
  const apres = await page.locator('#attente-retour').evaluate((e) => e.getBoundingClientRect().top);
  expect(Math.abs(apres - avant), `le message est passé de ${Math.round(avant)} à ${Math.round(apres)} px`).toBeLessThan(2);
  expect(await page.evaluate(messageALEcran)).toBe(true);
});

// Tout en bas de la page, la même promesse ; et chez un navigateur qui n’applique la feuille qu’un instant après l’avoir
// reçue (Chromium 141, celui des vérifications sur GitHub, la redemande quand son « media » change : le pied descendait de
// 1 700 px sous le lecteur). Ce navigateur est joué ici : à media="all", la feuille repart, et ne s’applique qu’à son
// retour, 400 ms plus tard.
const redemanderLaFeuille = () => {
  const media = Object.getOwnPropertyDescriptor(HTMLLinkElement.prototype, 'media');
  Object.defineProperty(HTMLLinkElement.prototype, 'media', {
    ...media,
    set(valeur) {
      if (valeur !== 'all') { media.set.call(this, valeur); return; }
      this.addEventListener('load', () => media.set.call(this, valeur), { once: true });
      this.href = `${this.href}#encore`;
    },
  });
};
for (const [nom, retard] of [['appliquée dès qu’elle arrive', 0], ['redemandée et appliquée 400 ms après', 400]]) {
  for (const [largeur, hauteur] of [[390, 844], [1440, 900]]) {
    for (const avantElle of [true, false]) {
      test(`${largeur} px, tout en bas ${avantElle ? 'avant' : 'juste après'} l’arrivée de la feuille du récit, ${nom} : le pied ne bouge pas`, async ({ page }) => {
        const { demandee, laisser } = await retenir(page, '**/accueil-soiree.css', { ensuite: retard });
        if (retard) await page.addInitScript(redemanderLaFeuille);
        await page.setViewportSize({ width: largeur, height: hauteur });
        await page.goto('/');
        await demandee;
        const enBas = () => page.evaluate(() => {
          scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
          return document.querySelector('.pied').getBoundingClientRect().bottom;
        });
        // Chaque image peinte, du geste jusqu’à la page finie : le pied reste où le lecteur l’a laissé. L’observateur lit
        // la place du pied dans l’image, juste avant sa peinture, et parle dès qu’elle change de 1 % de sa hauteur.
        const suivre = () => page.evaluate(() => {
          window.bas = [];
          new IntersectionObserver((vus) => vus.forEach((v) => window.bas.push(Math.round(v.boundingClientRect.bottom))), { threshold: Array.from({ length: 101 }, (_, i) => i / 100) }).observe(document.querySelector('.pied'));
        });
        if (avantElle) { await enBas(); await suivre(); }
        await laisser();
        await page.waitForFunction(() => document.querySelector('[data-soiree]').classList.contains('est-vivante'), null, { timeout: 15_000 });
        if (!avantElle) { await enBas(); await suivre(); }
        await attendreLeRecit(page);
        await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
        const { peintes, enfin } = await page.evaluate(() => ({ peintes: window.bas, enfin: Math.round(document.querySelector('.pied').getBoundingClientRect().bottom) }));
        expect(peintes.length, 'le pied est lu').toBeGreaterThan(0);
        expect(peintes.filter((b) => Math.abs(b - hauteur) > 1), 'le bas du pied dans les images peintes, au bord de l’écran').toEqual([]);
        expect(Math.abs(enfin - hauteur), 'le bas du pied, la page finie').toBeLessThanOrEqual(1);
      });
    }
  }
}

// Rechargée (ou rouverte par le téléphone), la page revient où l’on était : le récit, plus court avant sa feuille, la rendait
// jusqu’à 1 300 px plus haut. À trois endroits : dans le récit, au formulaire, tout en bas.
for (const [ou, viser] of [['dans le récit, à 20:15', '[data-place]'], ['au formulaire', '#attente'], ['tout en bas', '.pied']]) {
  test(`390 px : rechargée ${ou}, la page revient où l’on était`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await attendreLeRecit(page);
    await page.locator(viser).evaluate((e) => e.scrollIntoView({ block: 'end', behavior: 'instant' }));
    const y = await page.evaluate(() => scrollY);
    expect(y).toBeGreaterThan(1000);
    // La place se note 200 ms après le dernier défilement.
    await expect.poll(() => page.evaluate(() => history.state?.y)).toBe(y);
    await page.reload();
    await attendreLeRecit(page);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y - 3);
    expect(await page.evaluate(() => scrollY)).toBeLessThan(y + 3);
  });
}

// Un lecteur qui remonte pendant que le script du récit arrive garde sa place : seule la hauteur gagnée se corrige.
test('390 px : le lecteur remonte en haut de la page entre la feuille et le script du récit, il y reste', async ({ page }) => {
  const { demandee, laisser } = await retenir(page, '**/accueil-soiree.js');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await demandee;
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await laisser();
  await attendreLeRecit(page);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

// Au premier écran d’un téléphone, on voit déjà le haut du récit (son trait, son étiquette) : la feuille arrive, rien n’y
// bouge (Lighthouse, à 412 × 823, y lisait un décalage de 0,00125).
for (const [largeur, hauteur] of [[412, 823], [390, 844], [360, 800], [1440, 900], [820, 1180]]) {
  test(`${largeur} × ${hauteur} : la feuille et le script du récit arrivent, rien ne bouge au premier écran (CLS 0)`, async ({ page }) => {
    const { demandee, laisser } = await retenir(page, '**/accueil-soiree.css');
    await page.addInitScript(() => {
      window.decalages = [];
      new PerformanceObserver((l) => { for (const d of l.getEntries()) window.decalages.push({ valeur: d.value, quoi: d.sources?.map((s) => s.node?.className || s.node?.nodeName) }); }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto('/');
    await demandee;
    const etiquette = () => page.locator('.soiree__exemple').evaluate((e) => { const r = e.getBoundingClientRect(); return [r.top, r.width, r.height].map(Math.round); });
    const avant = await etiquette();
    await laisser();
    await attendreLeRecit(page);
    await page.waitForTimeout(200);
    expect(await etiquette(), 'l’étiquette du récit').toEqual(avant);
    expect(await page.evaluate(() => window.decalages)).toEqual([]);
  });
}

// Le robot écrit le jour comme accueil.js le dira : le script qui arrive après la première image ne change pas la hauteur de la ligne,
// même sous un match aux noms longs. (Le 23 décembre 2026, « samedi 26 décembre » y prenait deux lignes à 360 et 390 px, « samedi » une
// seule : tout le premier écran remontait de 21 px.)
for (const largeur of [360, 375, 390]) {
  test(`${largeur} px : accueil.js arrive après la première image, la ligne du match garde sa hauteur`, async ({ page }) => {
    const maintenant = Date.parse('2026-12-23T17:00:00Z');
    const site = await construireEnMemoire({ source: `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`, maintenant, racine });
    await page.clock.setFixedTime(maintenant);
    await page.setViewportSize({ width: largeur, height: 844 });
    await servir(page, accueilAvecLaSemaine(INDEX, blocDeLaSemaine({ donnees: site.donnees, textes: site.contenu.textes, maintenant })));
    const { demandee, laisser } = await retenir(page, '**/accueil.js');
    await page.goto('/', { waitUntil: 'commit' });
    await demandee;
    // La police est là : lu après une vraie mise en page, à chaque essai. « document.fonts.ready », demandé si tôt, attend une mise en
    // page de plus, qui ne venait pas toujours tant que le script est retenu (trente secondes pour rien sur GitHub, le 24 décembre 2026).
    await expect.poll(() => page.evaluate(() => {
      document.body?.getBoundingClientRect();
      return document.fonts.status === 'loaded' && [...document.fonts].some((police) => police.status === 'loaded');
    })).toBe(true);
    const ligne = () => page.locator('.ligne__match').evaluate((el) => [el.querySelector('.match__nom').textContent, el.querySelector('[data-quand]').textContent, el.getBoundingClientRect().height]);
    const avant = await ligne();
    expect(avant.slice(0, 2)).toEqual(['Aston Villa – Leeds United', 'samedi']);
    await laisser();
    await expect(page.locator('[data-sb-soir] [data-reste]')).toHaveText('dans 3 jours');
    expect(await ligne()).toEqual(avant);
  });
}

test.describe('la liste d’attente au téléphone : son message à l’écran, depuis les deux entrées', () => {
  for (const [largeur, hauteur] of [[390, 844], [360, 640]]) {
    for (const texte of ['', '200%']) {
      for (const entree of ['le premier écran', 'la fin du récit']) {
        test(`${largeur} px, texte à ${texte || '100%'}, depuis ${entree} : vide puis incomplète, le message se voit, puis encore le champ quitté`, async ({ page }) => {
          await page.route('**/main.js', async (r) => { await new Promise((ok) => setTimeout(ok, 1200)); await r.continue(); });
          await page.route('https://formspree.io/**', (r) => r.abort());
          await page.setViewportSize({ width: largeur, height: hauteur });
          await page.goto('/');
          await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, texte);
          if (entree === 'le premier écran') await page.locator('.ici__action .bouton').click();
          else await page.evaluate(() => scrollTo(0, document.querySelector('.souvenir').getBoundingClientRect().top + scrollY));
          await expect(page.locator('#attente-retour')).toHaveAttribute('role', 'status');
          for (const [adresse, message] of [['', /Vérifie ton adresse/], ['fan.inventee@exemple', /Il manque la fin/]]) {
            await page.locator('#attente-mail').fill(adresse);
            await page.evaluate(() => document.activeElement?.blur());
            await page.evaluate(() => document.querySelector('.attente__bouton').scrollIntoView({ block: 'end' }));
            await page.locator('.attente__bouton').click();
            await page.evaluate(() => document.activeElement?.blur());
            await expect(page.locator('#attente-retour')).toHaveText(message);
            await expect.poll(() => page.evaluate(messageALEcran)).toBe(true);
            await page.locator('#attente-mail').focus();
            await page.evaluate(() => scrollBy(0, -700));
            await page.evaluate(() => document.activeElement?.blur());
            await expect.poll(() => page.evaluate(messageALEcran)).toBe(true);
          }
        });
      }
    }
  }
});

// « Exemple · bar inventé » ne cache jamais le texte des cartes d’un récit fixe. Vivant, les cartes passent sous sa bande de
// nuit, comme sous un en-tête : au clavier, rien de ce qui se touche n’arrive dessous.
const sousLEtiquette = () => {
  const etiquette = document.querySelector('.soiree__exemple');
  const boite = etiquette.getBoundingClientRect();
  if (!etiquette.checkVisibility({ opacityProperty: true }) || boite.bottom < 0 || boite.top > innerHeight) return [];
  const croise = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const trouves = [];
  for (const carte of document.querySelectorAll('[data-soiree] .recit')) {
    const textes = document.createTreeWalker(carte, NodeFilter.SHOW_TEXT);
    for (let n = textes.nextNode(); n; n = textes.nextNode()) {
      if (!n.textContent.trim()) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const ligne of r.getClientRects()) {
        if (!croise(boite, ligne)) continue;
        const x = Math.max(boite.left, ligne.left) + 1, y = Math.max(boite.top, ligne.top) + 1;
        const dessus = document.elementFromPoint(x, y);
        if (dessus && etiquette.contains(dessus)) trouves.push(`« ${n.textContent.trim().slice(0, 30)} »`);
      }
    }
  }
  return trouves;
};
test.describe('l’étiquette « Exemple » ne cache pas le texte des cartes', () => {
  for (const [largeur, hauteur, texte] of [[390, 844, ''], [390, 844, '200%'], [360, 740, '200%'], [1440, 900, '']]) {
    test(`vivant, ${largeur}×${hauteur}, texte à ${texte || '100%'}, au clavier : chaque lien et chaque bouton du récit arrive entier, sous la bande de l’étiquette et au-dessus du menu du bas`, async ({ page }) => {
      await ouvrirVivant(page, largeur, hauteur);
      await page.evaluate((x) => { document.documentElement.style.fontSize = x; }, texte);
      for (const sens of [1, -1]) {
        const n = await page.locator('[data-soiree] .recit :is(a, button)').count();
        for (let k = 0; k < n; k += 1) {
          const lu = await page.evaluate(async (rang) => {
            const e = [...document.querySelectorAll('[data-soiree] .recit :is(a, button)')].filter((x) => x.checkVisibility())[rang];
            if (!e) return null;
            e.focus();
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            const r = e.getBoundingClientRect(), b = document.querySelector('.soiree__exemple').getBoundingClientRect();
            return { mot: e.textContent.trim().slice(0, 30), dessous: r.top < b.bottom - 0.5 && b.bottom > 0, dehors: r.bottom > innerHeight + 0.5 };
          }, sens > 0 ? k : n - 1 - k);
          if (lu) expect(lu).toEqual({ mot: lu.mot, dessous: false, dehors: false });
        }
      }
    });
  }
  for (const reduit of ['reduce']) {
    for (const [largeur, hauteur, texte] of [[390, 844, ''], [390, 844, '200%'], [360, 740, '200%'], [1440, 900, '']]) {
      test(`fixe, ${largeur}×${hauteur}, texte à ${texte || '100%'}, à chaque pas du défilement : aucune ligne de carte sous l’étiquette`, async ({ browser }) => {
        test.slow();
        const contexte = await browser.newContext({ viewport: { width: largeur, height: hauteur }, reducedMotion: reduit });
        const page = await contexte.newPage();
        await page.goto('/');
        await attendreLeRecit(page);
        await page.evaluate((t) => { document.documentElement.style.fontSize = t; }, texte);
        const fin = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        const trouves = [];
        for (let y = 0; y <= fin; y += Math.round(hauteur / 4)) {
          await allerA(page, y);
          for (const t of await page.evaluate(sousLEtiquette)) trouves.push(`${y} px — ${t}`);
        }
        expect(trouves).toEqual([]);
        await contexte.close();
      });
    }
  }
});

test.describe('un grand soir : ses matchs, après celui de deux clubs suivis', () => {
  // La ligne montre le premier ; les affiches, le prochain match du PSG et de l’OM (le jury, 22 décembre 2026), puis les autres du même jour.
  for (const [largeur, hauteur, combien] of [[1440, 900, 7], [1024, 1200, 7], [390, 900, 5]]) {
    test(`${largeur} × ${hauteur} : un samedi de sept matchs, ${combien} affiches et ligne, le PSG et l’OM devant`, async ({ page }) => {
      const samedi = SEMAINE_PLEINE.matches.filter((m) => jourUTC(m) === '2026-10-31').slice(0, 7).map((m) => m.id);
      const maintenant = Date.parse('2026-10-31T07:00:00Z');
      await servir(page, await accueilDu(maintenant, (m) => jourUTC(m) !== '2026-10-31' || samedi.includes(m.id)));
      await page.clock.setFixedTime(maintenant);
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto('/');
      const liens = await page.locator('a.match, .affiche').evaluateAll((l) => l.filter((e) => e.checkVisibility()).map((e) => e.getAttribute('href')));
      expect(liens).toHaveLength(combien);
      expect(new Set(liens).size).toBe(combien);
      expect(liens[0], 'le premier match du soir, dans la ligne').toMatch(/-2026-10-31\/$/);
      const autres = liens.slice(1).filter((l) => !/-2026-10-31\/$/.test(l));
      expect(autres.length, 'deux au plus sont d’un autre jour').toBeLessThanOrEqual(2);
      for (const lien of autres) { expect(liens.indexOf(lien), 'et devant').toBeLessThanOrEqual(2); expect(lien).toMatch(/\/(om|psg)-|-(om|psg)-\d{4}/); }
      // Et le lien vers tous ceux du soir se voit aussi.
      await expect(page.locator('.soir__suite a')).toBeVisible();
    });
  }
});

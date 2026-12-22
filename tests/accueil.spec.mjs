// L’accueil, « Ici. » : une table de bois sous une lampe, la question et sa réponse, le sous-bock du prochain coup d’envoi, la ligne
// vraie que le robot écrit (le match, ce qu’il en est des bars, la porte du bar), les affiches de la semaine ; puis « Ta soirée, heure
// par heure » sur le papier du programme et sur Paris en carton (18:42, 19:30 et les bars, 20:15 « Maintiens », 20:37, 21:00 et son
// film), l’album et la liste d’attente, les bars, la porte des partenaires. Ce fichier vérifie la page : sa structure, sa vérité à
// toute heure (avec et sans script), et ses mots.
// Le bloc du robot lui-même : tests/accueil-semaine.spec.mjs et tests/accueil-bloc.spec.mjs ; le récit, le geste, le
// film, le poids : tests/accueil-nuit.spec.mjs ; l’affiche du premier écran : tests/accueil-affiche.spec.mjs.
// Les heures : l’accueil que le générateur écrit pour une semaine inventée (tests/donnees/semaine-pleine.json, le
// samedi 31 octobre 2026 à 8 h), servi à la place de index.html ; ses coups d’envoi se lisent dans son bloc
// (data-coup-d-envoi, data-fin). La structure de la page, elle, se lit dans index.html.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { REPERES } from '../generateur/accueil.mjs';
import { racine } from './outils/environnement.mjs';
import { construireLeSiteDExemple } from './outils/site-genere.mjs';

const ACCUEIL = readFileSync(path.join(racine, 'index.html'), 'utf8');
const normaliser = (texte) => texte.replace(/\s+/g, ' ').trim();
const MINUTE = 60_000;
let EXEMPLE = '';
let ENVOI = 0;
let FIN = 0;
let HEURE = '';
test.beforeAll(async () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'accueil-'));
  try {
    await construireLeSiteDExemple(dossier, { source: `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-pleine.json')}`, maintenant: Date.parse('2026-10-31T07:00:00Z'), rendu: null });
    EXEMPLE = readFileSync(path.join(dossier, 'index.html'), 'utf8');
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
  ENVOI = Date.parse(/data-coup-d-envoi="([^"]+)"/.exec(EXEMPLE)[1]);
  FIN = Date.parse(/data-fin="([^"]+)"/.exec(EXEMPLE)[1]);
  HEURE = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(ENVOI);
});
const servirLExemple = (cible) => cible.route((adresse) => adresse.pathname === '/', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: EXEMPLE }));
const ouvrir = async (page, { largeur = 390, hauteur = 844, quand, reduit = false } = {}) => {
  if (reduit) await page.emulateMedia({ reducedMotion: 'reduce' });
  if (quand !== undefined) await page.clock.install({ time: new Date(quand) });
  await servirLExemple(page);
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.goto('/?fixe');
  await page.evaluate(() => document.fonts.ready);
};
const lire = (page, selecteur) => page.locator(selecteur).first().textContent().then(normaliser);

test.describe('la page', () => {
  test('un seul h1, puis la ligne du match et la semaine (le bloc du robot entre ses repères), le récit en cinq heures, l’album et la liste d’attente juste après, puis les bars et la porte des partenaires', () => {
    expect(ACCUEIL.match(/<h1\b/g)).toHaveLength(1);
    const ordre = ['id="titre"', 'data-tableau', REPERES.debut, REPERES.fin, 'data-soiree', 'id="t-match"', 'id="t-ville"', 'href="/pour-les-bars.html">Tu tiens un bar&nbsp;? Allume le tien.', 'id="t-place"', 'data-tenir', 'id="t-porte"', 'id="t-envoi"', 'class="salle"', 'id="t-souvenir"', 'data-film="album-1x1"', 'id="attente"', 'id="bars"', 'class="portes"'];
    const positions = ordre.map((m) => ACCUEIL.indexOf(m));
    for (const [i, p] of positions.entries()) expect(p, ordre[i]).toBeGreaterThan(0);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // Le titre, la question et sa réponse, et l’objet de la marque (la pile, aria-hidden) ; le slogan reste au pied.
    expect(ACCUEIL).toMatch(/<h1 id="titre"><span class="ici__question">Ton match passe où ce&nbsp;soir&nbsp;\?<\/span> <span class="ici__reponse">Ici\.<\/span><\/h1>/);
    expect(ACCUEIL).toMatch(/<span class="ici__objet" aria-hidden="true"><!-- objets:pile:debut -->/);
    // Les actions : « Me prévenir » mène à la liste d’attente de la page. Le bar a sa porte juste à côté, vers son formulaire (relevé par
    // le jury : elle était la troisième petite ligne, liée à un match), puis une fois encore dans sa section.
    expect(ACCUEIL).toMatch(/<a class="bouton" href="#attente">Me prévenir<\/a> <a class="trait" href="\/pour-les-bars\.html#proposer">Proposer mon bar<\/a> <p class="ici__etat">/);
    // (le premier écran, sa section, le pied)
    expect(ACCUEIL.match(/href="\/pour-les-bars\.html#proposer">Proposer mon bar<\/a>/g)).toHaveLength(3);
    // Les feuilles et scripts de la page : la feuille du site (le cadre, la liste d’attente), celle de la nuit, celle des
    // affiches de la semaine (22 décembre 2026 : leur haut se voit au premier écran), et celle du récit seulement sans script (avec, elle vient après le chargement) ; l’amorce (module) et accueil.js. main.js et
    // le script du récit ne viennent qu’après ; plus rien de l’accueil d’hier (la scène, la bande, le film en tête).
    expect(ACCUEIL).toContain('<link rel="stylesheet" href="/styles.css">\n<link rel="stylesheet" href="/accueil-nuit.css">\n<link rel="stylesheet" href="/deux-encres.css">\n<noscript><link rel="stylesheet" href="/accueil-soiree.css"></noscript>');
    expect(ACCUEIL).toContain('<script src="/accueil-nuit.js" type="module"></script>\n<script src="/accueil.js" defer></script>');
    expect(ACCUEIL).not.toMatch(/src="\/(main|feuille|film|accueil-scene|accueil-soiree)\.js"|href="\/(feuille|accueil|films-3d)\.css"|data-bandeau|class="promesse"|salle\.js|data-scene|class="bande"/);
  });

  test('le titre a la taille d’un héros : « Ici. » de 96 px au moins à 390 px, d’une seule couleur, la crème du carton, sans dégradé', async ({ page }) => {
    await ouvrir(page);
    const titre = await page.locator('.ici__reponse').evaluate((h) => { const s = getComputedStyle(h); return { taille: parseFloat(s.fontSize), fond: s.backgroundImage, couleur: s.color, opacite: Number(s.opacity) }; });
    expect(titre.taille).toBeGreaterThanOrEqual(96);
    expect(titre.fond).toBe('none');
    expect(titre.couleur).toBe('rgb(241, 231, 211)');
    expect(titre.opacite, 'peint : le fil du bois au travers, à peine').toBeGreaterThanOrEqual(0.9);
  });

  test('la vérité : « Exemple » sur la scène inventée, « Écran de démonstration » sur le bord de chaque cadre, « Rien n’est réservé. » sous le geste ; aucun mot qui pousse à boire', async ({ page }) => {
    await ouvrir(page);
    // Une étiquette par scène inventée : une pour le récit. Au premier écran, tout est vrai (le sous-bock, la ligne, les affiches), et
    // le décor n’est qu’une table et de la lumière : aucun lieu, aucun bar dessiné, rien à étiqueter.
    expect(await page.locator('.soiree__exemple').allTextContents()).toEqual(['Exemple · bar et match inventés']);
    expect(await page.locator('.ici .exemple, .ici__exemple').count()).toBe(0);
    expect(await page.locator('.ici img, .ici picture').count(), 'aucune image d’un lieu au premier écran').toBe(0);
    for (const e of await page.locator('.appli > .exemple').allTextContents()) expect(normaliser(e)).toBe('Écran de démonstration');
    // « Exemple » une seule fois par scène (CORRECTIONS du verdict, point 2) : l’étiquette du coin le dit pour le récit.
    expect(await page.locator('[data-soiree] .recit').evaluateAll((l) => l.map((c) => [...c.querySelectorAll('p, h2')].map((e) => e.textContent).join(' ')).join(' '))).not.toMatch(/exemple/i);
    expect(await lire(page, '[data-place] .recit__note')).toBe('Rien n’est réservé.');
    // Les images : l’intérieur du bar (21:00), l’image fixe du film (ses mots dessous), les trois écrans de démonstration du récit (« Ce soir »
    // à 18:42, le pass à 20:15, « Tu y es » à 20:37, chacun avec sa copie sans script) et la porte du Mode bar.
    // (Dans la page même : le pied commun a son propre carton.)
    const images = ACCUEIL.slice(0, ACCUEIL.indexOf('<!-- pied:debut -->')).match(/<img\b[^>]*>/g);
    expect(images.filter((i) => /\/img\/film-3d\//.test(i))).toHaveLength(1);
    expect(images.filter((i) => /\/img\/carton\/supporters-tel\.webp/.test(i))).toHaveLength(1);
    expect(images.filter((i) => /\/img\/appli\//.test(i))).toHaveLength(6);
    expect(images.filter((i) => /\/img\/bars\//.test(i))).toHaveLength(1);
    expect(images).toHaveLength(9);
    for (const i of images) expect(i).toMatch(/\balt="[^"]+"/);
    const texte = normaliser(await page.locator('main').innerText());
    expect(texte).not.toMatch(/bière|pinte|verre offert|happy hour|tournée|apéro|!/i);
    expect(ACCUEIL).not.toMatch(/Soir de Match/i);
  });
});

// La ligne du match, la question et le bord du sous-bock : ce qu’ils disent se lit ensemble.
const dits = (page) => page.evaluate(() => {
  const t = (s) => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() ?? null;
  return { question: t('.ici__question'), quand: t('[data-quand]'), bord: t('[data-sb-soir] [data-reste]'), dit: t('[data-dit]') };
});
test.describe('le premier écran dit vrai à toute heure', () => {
  test('sans script : le jour en toutes lettres, l’heure, le match et sa page, la phrase des bars, à 390 et 1440 px', async ({ browser }) => {
    for (const largeur of [390, 1440]) {
      const contexte = await browser.newContext({ javaScriptEnabled: false, viewport: { width: largeur, height: 900 } });
      await servirLExemple(contexte);
      const page = await contexte.newPage();
      await page.goto('/');
      expect(await lire(page, '.match__heure')).toBe(HEURE);
      expect(await lire(page, '[data-quand]')).toMatch(/^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d{1,2} \w+/);
      await expect(page.locator('a.match')).toBeVisible();
      await expect(page.locator('[data-soir-phrase]')).toBeVisible();
      expect((await dits(page)).question).toBe('Ton match passe où ce soir ?');
      await contexte.close();
    }
  });

  test('accueil.js qui ne répond pas (404) : la ligne se lit quand même, son jour en toutes lettres', async ({ page }) => {
    await page.route('**/accueil.js', (r) => r.fulfill({ status: 404, body: '' }));
    await ouvrir(page, { quand: ENVOI - 138 * MINUTE });
    expect(await lire(page, '.match__heure')).toBe(HEURE);
    expect(await lire(page, '[data-quand]')).toMatch(/^samedi 31 octobre$/);
    await expect(page.locator('a.match')).toBeVisible();
    await expect(page.locator('[data-soir-phrase]')).toBeVisible();
  });

  test('le jour même : « Ce soir » (« Aujourd’hui » avant 17 h), la question du même jour, « dans 2 h 18 » au bord du sous-bock, réécrit à la minute', async ({ page }) => {
    await ouvrir(page, { quand: ENVOI - 138 * MINUTE });
    const soir = Number(HEURE.slice(0, 2)) >= 17;
    const lu = await dits(page);
    expect(lu.question).toBe(soir ? 'Ton match passe où ce soir ?' : 'Ton match passe où ?');
    expect(lu.quand).toBe(soir ? 'ce soir' : 'aujourd’hui');
    expect(lu.bord).toBe('dans 2 h 18');
    expect(lu.dit).toBe(`Coup d’envoi ${soir ? 'ce soir' : 'aujourd’hui'} à ${HEURE}, heure de Paris, dans 2 h 18.`);
    await page.clock.runFor(30 * MINUTE + 1000);
    expect((await dits(page)).bord).toBe('dans 1 h 48');
  });

  test('la veille : « Demain », et « où demain ? » ; avant, le jour de la semaine ; à plus de six jours, la date, et la question sans jour', async ({ page }) => {
    await ouvrir(page, { quand: ENVOI - 24 * 60 * MINUTE });
    const revenir = async (instant) => { await page.clock.setSystemTime(instant); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); return dits(page); };
    expect(await dits(page)).toMatchObject({ question: 'Ton match passe où demain ?', quand: 'demain', bord: 'dans 24 h' });
    expect(await revenir(ENVOI - 4 * 24 * 60 * MINUTE)).toMatchObject({ question: 'Ton match passe où samedi ?', quand: 'samedi', bord: 'dans 4 jours' });
    expect(await revenir(ENVOI - 9 * 24 * 60 * MINUTE)).toMatchObject({ question: 'Ton match passe où ?', quand: 'samedi 31 octobre', bord: 'dans 9 jours' });
  });

  test('après le coup d’envoi : « 21:00, c’est commencé », jamais un temps qui reste ; le soir passé (bloc pas encore réécrit) : plus de match passé, les suivants sont dessous', async ({ page }) => {
    await ouvrir(page, { quand: ENVOI + 100 * MINUTE });
    const lu = await dits(page);
    expect(lu.quand).toBe('c’est commencé');
    expect(lu.bord).toBe('c’est commencé');
    expect(lu.dit).toBe(`Le match de ${HEURE} a commencé, heure de Paris.`);
    await page.clock.setSystemTime(FIN + 90 * MINUTE);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('a.match')).toBeHidden();
    await expect(page.locator('.ligne__bars')).toBeHidden();
    await expect(page.locator('[data-dit]')).toBeVisible();
    expect((await dits(page)).dit).toBe('Les prochains matchs sont juste dessous.');
    await expect(page.locator('.sept')).toBeVisible();
    await expect(page.locator('.affiche').first()).toBeVisible();
  });

  // Le jour change la question (« ce soir » dans la page, « mercredi » une fois lue) : le mot le plus long ne touche jamais le
  // sous-bock, et rien d’autre ne bouge.
  test('la question, avec chaque jour de la semaine et à onze tailles : sur trois lignes au plus, hors du sous-bock, sans rien déplacer', async ({ page }) => {
    await ouvrir(page, { reduit: true });
    const fautes = [];
    for (const [largeur, hauteur] of [[320, 568], [360, 740], [375, 667], [390, 664], [390, 844], [430, 932], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080]]) {
      await page.setViewportSize({ width: largeur, height: hauteur });
      fautes.push(...await page.evaluate((taille) => {
        const question = document.querySelector('.ici__question');
        const places = () => JSON.stringify(['.ici__reponse', '.ici__objet', '.ici__phrase', '.ici__action', '.ligne', '.affiches'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top]; }));
        question.textContent = 'Ton match passe où ce\u00a0soir\u00a0?';
        const avant = places();
        const o = document.querySelector('.ici__objet').getBoundingClientRect();
        const rond = { x: o.left + o.width * 0.5, y: o.top + o.height * 0.44, r: o.width * 0.417 };
        return ['ce\u00a0soir', 'demain', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche', ''].flatMap((jour) => {
          question.textContent = `Ton match passe où${jour && ` ${jour}`}\u00a0?`;
          const r = document.createRange(); r.selectNodeContents(question);
          const lignes = [...r.getClientRects()].filter((l) => l.width > 2);
          const pres = Math.min(...lignes.flatMap((l) => [0.2, 0.5, 0.8].map((k) => Math.hypot(l.right - rond.x, l.top + l.height * k - rond.y) - rond.r)));
          return [lignes.length > 3 && `${taille} ${jour} : ${lignes.length} lignes`, pres < 6 && `${taille} ${jour} : à ${Math.round(pres)} px du sous-bock`, places() !== avant && `${taille} ${jour} : la page bouge`].filter(Boolean);
        });
      }, `${largeur} × ${hauteur}`));
    }
    expect(fautes).toEqual([]);
  });
});

test.describe('les mots et les couleurs', () => {
  test('la ville choisie est une case blanche au texte de nuit, cochée, jamais ambre', async ({ page }) => {
    await ouvrir(page);
    const puce = await page.locator('.attente__ville input:checked + span').evaluate((s) => { const c = getComputedStyle(s); return [c.backgroundColor, c.color, c.borderTopColor]; });
    // Le bulletin imprimé sur le papier de la page, comme sur les autres (22 décembre 2026).
    expect(puce).toEqual(['rgb(255, 255, 255)', 'rgb(10, 11, 16)', 'rgb(10, 11, 16)']);
  });

  test('texte à 200 % : aucun mot coupé dans les noms de clubs et les titres, aucune page qui défile de côté', async ({ page }) => {
    await ouvrir(page, { quand: ENVOI - 138 * MINUTE });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const coupes = await page.evaluate(() => {
      const mots = [];
      for (const el of document.querySelectorAll('.match__nom, h1, h2, .ligne p')) {
        if (!el.getClientRects().length) continue;
        const marche = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (marche.nextNode()) {
          const n = marche.currentNode;
          // Les mots imprimés en arc sur un sous-bock (le dessin de la pile, décoratif) ne passent pas à la ligne : ils
          // suivent le bord du carton. Tous les autres mots du titre sont lus.
          if (n.parentElement.closest('svg')) continue;
          for (const m of n.textContent.matchAll(/[^\s\u00A0]+/g)) {
            const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
            const lignes = new Set([...r.getClientRects()].map((x) => Math.round(x.top)));
            if (lignes.size > 1) mots.push(m[0]);
          }
        }
      }
      return mots;
    });
    expect(coupes).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

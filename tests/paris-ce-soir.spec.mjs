// Le plan de Paris des pages générées, en carton depuis le 21 décembre 2026 (generateur/plan-de-carton.mjs) : ce qui doit rester vrai,
// vérifié sur les pages que le générateur écrit (sans navigateur) et sur l’accueil au téléphone (avec).
// - la vérité : un arrondissement n’est allumé que par un vrai bar qui passe ce match (verdict, 21 décembre 2026, T-4). La page d’un
//   match sans bar garde son plan, éteint ; un match dont les bars sont dans une autre ville n’en a pas. « Ce soir » n’a de plan qu’avec
//   des bars dans trois arrondissements ou plus (tests/ce-soir.spec.mjs) ;
// - le geste « Maintiens » à l’essai n’est plus sur ces pages (T-3) : aucun faux bouton « Essayer le geste » ;
// - aucune page générée ne charge plan.js ni plan.css : le plan se lit sans script, sans heure qui avance ni état d’horloge ;
// - un match commencé dit « Commencé », puis « Joué » (l’appli connaît l’heure, pas l’état du match), jamais « en cours » ;
// - le premier écran de l’accueil au téléphone (390 × 844) : la vérité, « Préviens-moi » en ambre, la bande des matchs ;
// - le pied de chaque page : Supprimer mon compte, Confidentialité, CGU, Mentions légales, Deviens testeur Android, contact ;
// - chaque étiquette « Démo » fait au moins 12 px ; aucun style en ligne, aucun « % », aucun « ! ».
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { attendreLeRecit } from './outils/attente.mjs';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple, contenuDuScenario } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { controlerLaPage, texteVisible } from '../generateur/controle.mjs';
import { PLAN_DEMO, planDeParis } from '../generateur/plan.mjs';

const SCENARIO = path.join(racine, 'tests', 'donnees', 'scenario.json');
// Le vendredi 23 octobre 2026, 10 h à Paris : des matchs ce soir-là.
const VENDREDI = Date.parse('2026-10-23T08:00:00Z');
const sansBarPublie = chargerLeContenu(racine);
const avecBarsPublies = contenuDuScenario();
const lire = (fichier) => readFileSync(path.join(racine, fichier), 'utf8');

const fabriquer = async (contenu) => construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu });
const pageDe = (site, chemin) => site.pages.find((p) => p.chemin === chemin);
const MENTION = /réserv/i;
// Le bloc du plan, sa légende comprise ; ses arrondissements allumés, tels qu’ils sont écrits dessus (« 11e ») : une pièce de la ville
// d’un match (plan-de-carton.mjs, villeDuMatch).
const LE_PLAN = /<figure class="reperage[\s\S]*?<\/figure>/;
const allumesDe = (html) => [...html.matchAll(/<g class="allume"><use[^>]*\/><g><path[^>]*\/><text[^>]*>(\d+)<tspan[^>]*>(er|e)<\/tspan>/g)].map(([, n, rang]) => n + rang);

test('un seul interrupteur de la démo : « aucune » (le choix du verdict, 21 décembre 2026 : aucun arrondissement allumé sous un vrai match)', () => {
  expect(PLAN_DEMO).toBe('aucune');
});

test.describe('sans aucun bar publié : jamais un bar inventé sur le plan', () => {
  test('Ce soir et la page d’un match : aucun arrondissement allumé, aucune démo, aucun nom de bar inventé ; « Ce soir » n’a aucun plan', async () => {
    const site = await fabriquer(sansBarPublie);
    const matchs = site.pages.filter((x) => x.type === 'match');
    expect(pageDe(site, '/ce-soir/').contenu).not.toMatch(LE_PLAN);
    for (const p of [pageDe(site, '/ce-soir/'), ...matchs]) {
      expect(p.contenu, `${p.chemin} : un arrondissement allumé`).not.toMatch(/class="allume"|class="nom--allume"/);
      expect(texteVisible(p.contenu), `${p.chemin} : une démo`).not.toMatch(/Démo|Exemple/);
    }
    // « Pas encore de bar pour ce match » : une fois dans la scène, une fois en tête du bloc qui propose la suite (la liste d’attente),
    // jamais plus.
    for (const p of matchs.filter((x) => x.partage)) {
      const [scene, feuille] = p.contenu.split('<main')[1].split(/(?<=<\/section>)([\s\S]*)/);
      for (const [nom, morceau] of [['la scène', scene], ['la feuille', feuille]]) expect(texteVisible(`<body>${morceau}`).match(/Aucun bar ne l’annonce|Pas encore de bar/g), `${p.chemin} : ${nom}`).toHaveLength(1);
    }
    // Les exemples d’avant (des noms de bars inventés) ne reviennent nulle part.
    for (const p of site.pages) expect(p.contenu, p.chemin).not.toMatch(/Lucarne Lunaire|Poteau Rentrant|Reprise de Volée|Petit Pont|Grand Filet/);
  });

  test('l’accueil : le bloc des matchs dit qu’aucun bar ne les annonce encore sur Baromatch (un seul match ce jour-là : au singulier), sans bar posé ni inventé', async () => {
    const site = await fabriquer(sansBarPublie);
    const { blocDeLaSemaine } = await import('../generateur/accueil.mjs');
    const bloc = blocDeLaSemaine({ donnees: site.donnees, textes: sansBarPublie.textes, marque: sansBarPublie.marque, maintenant: VENDREDI });
    expect(bloc.replace(/\u00a0/g, ' ')).toContain('Pas encore de bar : le premier s’affiche ici.');
    expect(bloc).not.toContain('class="pin');
    expect(bloc).not.toMatch(/match__bars|Voir les bars|data-voir-bars/);
  });
});

test.describe('avec des bars publiés : seuls les vrais bars, leur arrondissement allumé', () => {
  test('le plan d’un match allume les arrondissements de ses vrais bars, et eux seuls ; des bars dans une autre ville : aucun plan', async () => {
    const site = await fabriquer(avecBarsPublies);
    let allumes = 0;
    let ailleurs = 0;
    for (const m of site.donnees.matchs) {
      const p = pageDe(site, `/matchs/${m.slug}/`);
      if (!p) continue;
      const aParis = [...new Set(m.soirees.filter((x) => x.bar.ville.cle === 'paris').map((x) => x.bar.arrondissement.numero))].sort((a, b) => a - b).map((n) => (n === 1 ? '1er' : `${n}e`));
      expect(allumesDe(p.contenu).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)), p.chemin).toEqual(aParis);
      expect(p.contenu.match(/class="allume"/g) ?? [], p.chemin).toHaveLength(aParis.length);
      if (aParis.length) allumes += 1;
      if (m.soirees.length && !aParis.length) { ailleurs += 1; expect(p.contenu, p.chemin).not.toMatch(LE_PLAN); }
      expect(texteVisible(p.contenu), `${p.chemin} : une démo`).not.toMatch(/Démo|Exemple/);
    }
    expect(allumes).toBeGreaterThan(1);
    expect(ailleurs).toBeGreaterThan(1);
    // Ce soir-là, un seul bar, à Lyon : la liste le dit, sans plan.
    expect(pageDe(site, '/ce-soir/').contenu).not.toMatch(LE_PLAN);
  });
});

test.describe('ce que le plan ne dit jamais', () => {
  test('aucun style en ligne, aucun « % », aucun « ! », aucun « réserv… » hors de « rien n’est réservé », aucun « en cours »', async () => {
    let vus = 0;
    for (const contenu of [sansBarPublie, avecBarsPublies]) {
      const site = await fabriquer(contenu);
      for (const p of [pageDe(site, '/ce-soir/'), ...site.pages.filter((x) => x.type === 'match')]) {
        const plan = p.contenu.match(LE_PLAN)?.[0];
        if (!plan) continue;
        vus += 1;
        expect(plan, `${p.chemin} : un style en ligne`).not.toMatch(/\sstyle\s*=/i);
        const texte = texteVisible(`<body>${plan}`);
        expect(texte, `${p.chemin} : « % »`).not.toContain('%');
        expect(texte, `${p.chemin} : « ! »`).not.toContain('!');
        expect(texte.replace(/rien n’est réservé/g, ''), `${p.chemin} : « réserv… »`).not.toMatch(MENTION);
        expect(texte, `${p.chemin} : « en cours »`).not.toMatch(/en cours/i);
        expect(controlerLaPage(p), p.chemin).toEqual([]);
      }
    }
    expect(vus, 'des pages avec le plan').toBeGreaterThan(8);
  });

  test('le geste « Maintiens » à l’essai n’est plus sur « Ce soir » ni sur la page d’un match : aucun faux bouton, aucune « démo »', async () => {
    for (const contenu of [sansBarPublie, avecBarsPublies]) {
      const site = await fabriquer(contenu);
      for (const p of [pageDe(site, '/ce-soir/'), ...site.pages.filter((x) => x.type === 'match')]) {
        expect(p.contenu, `${p.chemin} : le geste`).not.toMatch(/data-hold|tenir__btn|essai-place/);
        const texte = texteVisible(p.contenu).replace(/\u00a0/g, ' ');
        expect(texte, p.chemin).not.toMatch(/Garder ta place dans l’appli|Essayer le geste|Démo : rien n’est réservé/);
        expect(texte.replace(/rien n’est réservé/g, ''), `${p.chemin} : « réserv… »`).not.toMatch(MENTION);
      }
    }
  });

  test('la page d’un match : l’arrondissement le plus proche, jamais une adresse', async () => {
    const site = await fabriquer(avecBarsPublies);
    const avecPlan = site.pages.filter((x) => x.type === 'match' && allumesDe(x.contenu).length);
    expect(avecPlan.length).toBeGreaterThan(1);
    for (const p of avecPlan) {
      const [plan] = p.contenu.match(LE_PLAN);
      for (const bar of site.donnees.bars) expect(plan, `${p.chemin} : l’adresse de ${bar.nom}`).not.toContain(bar.rue);
    }
  });
});

test.describe('« Ce soir » et la page d’un match : le plan sans plan.js', () => {
  test('aucune page générée ne charge plan.js ni plan.css ; le plan est écrit dans la page, sans heure ni état d’horloge', async () => {
    for (const contenu of [sansBarPublie, avecBarsPublies]) {
      const site = await fabriquer(contenu);
      for (const p of site.pages) {
        expect(p.contenu, p.chemin).not.toMatch(/\/plan\.(?:js|css)/);
        expect(p.contenu, `${p.chemin} : un état d’horloge, une heure qui avance, un geste`).not.toMatch(/prog__etat|plan__heure|data-hold/);
      }
    }
  });

  test('le contrôle des pages refuse plan.js sur une page générée : l’Action ne peut pas le remettre', async () => {
    const site = await fabriquer(sansBarPublie);
    const p = pageDe(site, '/ce-soir/');
    expect(controlerLaPage(p), 'la page telle qu’elle est').toEqual([]);
    const avecLeScript = { ...p, contenu: p.contenu.replace('</head>', '<script src="/plan.js" defer></script>\n</head>') };
    expect(controlerLaPage(avecLeScript).join(' ')).toMatch(/un script autre que/);
  });

});

test.describe('« Ce soir » et un match, servis : la lumière et le bouton, sans plan.js', () => {
  let dossier;
  let serveur;
  const portLibre = () => new Promise((resoudre) => {
    const sonde = createServer();
    sonde.listen(0, '127.0.0.1', () => {
      const { port } = sonde.address();
      sonde.close(() => resoudre(port));
    });
  });
  test.beforeAll(async () => {
    dossier = mkdtempSync(path.join(tmpdir(), 'plan-ce-soir-'));
    await construireLeSiteDExemple(dossier, { rendu: null });
    serveur = await demarrerServeur(await portLibre(), -1, { dossier });
  });
  test.afterAll(async () => {
    await serveur?.arreter();
    if (dossier) rmSync(dossier, { recursive: true, force: true });
  });

  for (const chemin of ['/ce-soir/', '/matchs/psg-ol-2026-10-25/']) {
    test(`${chemin} à 390 × 844 : pas de plan.js, la lumière des clubs allumée, « Préviens-moi » au point ambre dans l’en-tête`, async ({ browser }) => {
      const contexte = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const onglet = await contexte.newPage();
      const scripts = [];
      onglet.on('request', (r) => { if (r.resourceType() === 'script') scripts.push(new URL(r.url()).pathname); });
      await onglet.goto(`${serveur.adresse}${chemin}`);
      await onglet.waitForLoadState('networkidle');
      expect(scripts.filter((s) => s === '/plan.js')).toEqual([]);
      // Les deux clubs éclairent la table, sans script.
      const lumiere = onglet.locator('.scene .scene__ecrans');
      await expect(lumiere).toHaveCount(1);
      expect(await lumiere.evaluate((n) => Number(getComputedStyle(n).opacity))).toBeGreaterThan(0.9);
      await expect(onglet.locator('.scene .belle').first()).toBeVisible();
      // L’en-tête ne peint plus de surface ambre (il ne vole pas le héros de la page) : « Préviens-moi » y est un lien
      // souligné, marqué d’un point ambre ; l’appel de la page vers la liste d’attente est le sien, juste dessous.
      const action = onglet.locator('.entete__attente');
      await expect(action).toBeVisible();
      const vu = await action.evaluate((a) => ({ fond: getComputedStyle(a).backgroundColor, point: getComputedStyle(a, '::before').backgroundColor, souligne: getComputedStyle(a).textDecorationLine }));
      expect(vu).toEqual({ fond: 'rgba(0, 0, 0, 0)', point: 'rgb(255, 177, 61)', souligne: 'underline' });
      // Plus de geste à l’essai, et un seul bouton plein ambre : celui de la scène, vers les bars de la page ou sa liste d’attente ; le
      // bouton d’envoi de la liste a le second style (nuit, étiquette blanche).
      await expect(onglet.locator('.essai-place, .tenir__btn')).toHaveCount(0);
      const ambres = await onglet.evaluate(() => [...document.querySelectorAll('main a, main button')].filter((e) => getComputedStyle(e).backgroundColor === 'rgb(255, 177, 61)').map((e) => e.className));
      expect(ambres).toEqual(['scene__bouton']);
      const cible = await onglet.locator('.scene__bouton').getAttribute('href');
      expect(cible).toMatch(/^#/);
      await expect(onglet.locator(cible)).toHaveCount(1);
      expect(await onglet.locator('.attente__bouton').evaluate((b) => [getComputedStyle(b).backgroundColor, getComputedStyle(b).color])).toEqual(['rgb(10, 11, 16)', 'rgb(247, 247, 249)']);
      await contexte.close();
    });
  }
});

// ---------- Le bandeau du bas : rien de fixe à l’arrivée, jamais deux barres fixes ----------

test.describe('pour les bars au téléphone : rien de fixe au premier écran, jamais plus d’une barre fixe en bas', () => {
  for (const texte of [100, 200]) {
    test(`390 × 844, texte à ${texte} % : au plus une barre fixe à chaque pas du défilement, aucune à l’arrivée`, async ({ browser }) => {
      const contexte = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const onglet = await contexte.newPage();
      await onglet.goto('/pour-les-bars.html');
      await onglet.waitForLoadState('networkidle');
      await onglet.evaluate((pc) => { document.documentElement.style.fontSize = `${pc}%`; }, texte);
      const fixes = () => onglet.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => {
        const s = getComputedStyle(e);
        if (s.position !== 'fixed' || s.display === 'none' || s.visibility === 'hidden') return false;
        // Le décor (la lumière du fond : aria-hidden, sans pointeur) n’est pas une barre.
        if (e.closest('[aria-hidden="true"]') && s.pointerEvents === 'none') return false;
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
      }).map((e) => e.className || e.tagName));
      expect(await fixes(), 'à l’arrivée, rien n’est fixe').toEqual([]);
      const pas = await onglet.evaluate(() => Math.ceil(document.documentElement.scrollHeight / 250));
      for (let i = 0; i <= pas; i += 1) {
        await onglet.evaluate((y) => window.scrollTo(0, y), i * 250);
        await onglet.waitForTimeout(60);
        // Le bandeau de la feuille de match se pose sur le menu du bas : les deux font une seule bande fixe (feuille.css).
        const toutes = await fixes();
        const lues = toutes.some((c) => String(c).startsWith('bandeau')) ? toutes.filter((c) => !String(c).startsWith('menu__liste')) : toutes;
        const y = await onglet.evaluate(() => window.pageYOffset);
        expect(lues.length, `à ${y} px : ${lues.join(', ')}`).toBeLessThanOrEqual(1);
      }
      await contexte.close();
    });
  }
});

// ---------- L'accueil à l'ordinateur : pas de moitié vide au premier écran ----------


test('planDeParis : sans match, rien', async () => {
  const site = await fabriquer(sansBarPublie);
  expect(planDeParis({ matchs: [], donnees: site.donnees, marque: sansBarPublie.marque, chemin: '/ce-soir/', maintenant: VENDREDI })).toBe('');
});

// ---------- L’accueil, au téléphone ----------

test.describe('l’accueil à 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('chaque mention « Exemple » (le récit, son film, les écrans de démonstration) fait au moins 12 px, et son contraste est d’au moins 4,5:1', async ({ page }) => {
    await page.goto('/');
    await attendreLeRecit(page);
    const etiquettes = await page.$$eval('.soiree__exemple, .appli > .exemple, .film3d figcaption > span', (liste) => liste.filter((e) => e.offsetParent !== null).map((e) => {
      const s = getComputedStyle(e);
      // Ce qu’il y a vraiment derrière : le premier ancêtre peint, par lui-même ou par son ::before (la nuit de la page, le papier).
      const peint = (n, quoi) => { const c = getComputedStyle(n, quoi); return (!quoi || c.content !== 'none') && !/(?:, 0\)|transparent)$/.test(c.backgroundColor) ? c.backgroundColor : null; };
      let fond = null;
      for (let n = e; n && !fond; n = n.parentElement) fond = peint(n) ?? peint(n, '::before');
      return { taille: parseFloat(s.fontSize), couleur: s.color, fond: fond ?? 'rgb(255, 255, 255)' };
    }));
    // L’étiquette du récit, les quatre cadres de l’appli (18:42, 20:15, 20:37, la porte du Mode bar), la légende du film.
    expect(etiquettes).toHaveLength(6);
    // Une couleur transparente se mélange à ce qu’elle couvre.
    const lire = (c) => { const [r, g, b, a = 1] = c.match(/\d+(\.\d+)?/g).map(Number); return { rvb: [r, g, b], a }; };
    const lum = (c, sur = c) => {
      const { rvb, a } = lire(c);
      const [r, g, b] = rvb.map((v, i) => { const x = (v * a + lire(sur).rvb[i] * (1 - a)) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const e of etiquettes) {
      expect(e.taille).toBeGreaterThanOrEqual(12);
      const [a, b] = [lum(e.couleur, e.fond), lum(e.fond)].sort((x, y) => y - x);
      expect((a + 0.05) / (b + 0.05), JSON.stringify(e)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

// ---------- Le pied de chaque page ----------

const PAGES_A_LA_MAIN = ['index.html', 'pour-les-bars.html', 'a-propos.html', 'presse.html', 'boutique.html', 'testeurs-android.html', 'comment-on-choisit-les-bars.html',
  'trouver-un-bar-qui-diffuse-le-match.html', 'confidentialite.html', 'cgu.html', 'mentions-legales.html', 'supprimer-mon-compte.html', '404.html'];
const LIENS_DU_PIED = ['/supprimer-mon-compte.html', '/confidentialite.html', '/cgu.html', '/mentions-legales.html', '/testeurs-android.html', 'mailto:contact@baromatch.fr'];

test('le pied de chaque page écrite à la main porte les six liens obligatoires, et aucune pastille de magasin', () => {
  for (const fichier of PAGES_A_LA_MAIN) {
    const pied = lire(fichier).match(/<!-- pied:debut -->([\s\S]*?)<!-- pied:fin -->/)?.[1];
    expect(pied, fichier).toBeTruthy();
    for (const lien of LIENS_DU_PIED) expect(pied, `${fichier} : ${lien}`).toContain(`href="${lien}"`);
    expect(pied, `${fichier} : une pastille de magasin`).not.toMatch(/apps\.apple\.com|play\.google\.com/);
  }
});

test('le pied de chaque page générée porte les six liens obligatoires', async () => {
  const site = await fabriquer(sansBarPublie);
  for (const p of site.pages.filter((x) => ['ce-soir', 'match', 'semaine', 'ville', 'club'].includes(x.type)).slice(0, 12)) {
    const pied = p.contenu.match(/<footer[\s\S]*?<\/footer>/)?.[0];
    expect(pied, p.chemin).toBeTruthy();
    for (const lien of LIENS_DU_PIED) expect(pied, `${p.chemin} : ${lien}`).toContain(`href="${lien}"`);
  }
});

test('l’accueil : les formulaires partent là où le site les envoie aujourd’hui (Formspree pour la liste d’attente)', () => {
  const accueil = lire('index.html');
  expect(accueil).toContain('action="https://formspree.io/f/mqpeedoj"');
  expect(accueil).toContain('name="ville" value="Paris" checked');
  expect(accueil).toContain('name="_gotcha"');
});

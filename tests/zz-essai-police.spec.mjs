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


// Essai court, chez GitHub seulement : ce que la page attend quand la police ne se dit jamais chargée. Cette branche n'est jamais fusionnée.
const maintenant = Date.parse('2026-12-23T17:00:00Z');
let html;
test.beforeAll(async () => {
  const site = await construireEnMemoire({ source: `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`, maintenant, racine });
  html = accueilAvecLaSemaine(INDEX, blocDeLaSemaine({ donnees: site.donnees, textes: site.contenu.textes, maintenant }));
});
const etatDe = (page) => page.evaluate(() => { document.body?.getBoundingClientRect(); return { lu: document.readyState, feuilles: [...document.styleSheets].length, police: document.fonts.status, faces: [...document.fonts].slice(0, 3).map((f) => f.status), fini: performance.getEntriesByType('resource').map((r) => `${r.name.split('/').pop()}@${Math.round(r.startTime)}-${Math.round(r.responseEnd)}`) }; });
const VARIANTES = {
  'comme le test': { horloge: true, servie: true, retenue: true },
  'sans horloge': { horloge: false, servie: true, retenue: true },
  'page du disque': { horloge: true, servie: false, retenue: true },
  'rien de retenu': { horloge: true, servie: true, retenue: false },
  'police demandée': { horloge: true, servie: true, retenue: true, demander: true },
};
for (const [nom, v] of Object.entries(VARIANTES)) {
  test(`police : ${nom}`, async ({ page }) => {
    const enRoute = new Map(); const t0 = Date.now();
    page.on('request', (q) => enRoute.set(q, Date.now() - t0));
    for (const e of ['requestfinished', 'requestfailed']) page.on(e, (q) => enRoute.delete(q));
    if (v.horloge) await page.clock.setFixedTime(maintenant);
    await page.setViewportSize({ width: 390, height: 844 });
    if (v.servie) await servir(page, html);
    const tenue = v.retenue ? await retenir(page, '**/accueil.js') : null;
    await page.goto('/', { waitUntil: 'commit' });
    if (tenue) await tenue.demandee;
    if (v.demander) await page.evaluate(() => document.fonts.load('600 20px "Bricolage Grotesque"').then(() => 0));
    let etat; const debut = Date.now();
    for (;;) {
      etat = await etatDe(page);
      if (etat.police === 'loaded' && etat.faces.includes('loaded')) break;
      if (Date.now() - debut > 7000) {
        console.log(`BLOQUÉ [${nom}] ${JSON.stringify(etat)} EN ROUTE ${[...enRoute].map(([q, ms]) => `${q.url().split('/').pop() || '/'}+${ms}`).join(' ')}`);
        throw new Error('bloqué');
      }
      await new Promise((ok) => { setTimeout(ok, 100); });
    }
    console.log(`OK [${nom}] ${Date.now() - debut} ms`);
  });
}

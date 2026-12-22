// Lighthouse au téléphone sur une vraie page de chaque famille, telle que le dépôt la porte (les pages du robot comprises),
// servie comme GitHub Pages : la médiane de 3 essais, à écrire avant et après chaque chantier visible.
// Usage : npm run lighthouse:familles [-- [--essais=3] nom=/chemin …]   (sans liste : les seize familles)
// Rien n’est refusé ici : la barre des tests est dans lighthouse-budget.mjs.
import { execFile } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { CHROMIUM, racine } from './environnement.mjs';
import { demarrerServeur } from './serveur.mjs';

const executer = promisify(execFile);
const mots = process.argv.slice(2);
const essais = Number(mots.find((m) => m.startsWith('--essais='))?.slice(9) ?? 3);
// Le prochain match qui a sa page dans les deux langues.
const jour = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const enAnglais = new Set(readdirSync(path.join(racine, 'en', 'matches')));
const match = readdirSync(path.join(racine, 'matchs')).filter((d) => enAnglais.has(d) && d.slice(-10) >= jour).sort((a, b) => a.slice(-10).localeCompare(b.slice(-10)))[0];
const FAMILLES = [
  ['accueil', '/'], ['pour-les-bars', '/pour-les-bars.html'], ['ce-soir', '/ce-soir/'], ['la-semaine', '/matchs/'], ['match', `/matchs/${match}/`], ['club', '/matchs/club/psg/'],
  ['competition', '/matchs/competition/ligue-1/'], ['paris', '/regarder-le-match/paris/'], ['arrondissement', '/regarder-le-match/paris/11e/'], ['agenda', '/agenda/'], ['anglais', '/en/'],
  ['match-en-anglais', `/en/matches/${match}/`], ['a-propos', '/a-propos.html'], ['presse', '/presse.html'], ['boutique', '/boutique.html'], ['testeurs', '/testeurs-android.html'],
];
const choisies = mots.filter((m) => !m.startsWith('--')).map((m) => (m.includes('=') ? m.split(/=(.*)/s).slice(0, 2) : FAMILLES.find(([nom]) => nom === m))).filter(Boolean);
const milieu = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];

// Compressé comme GitHub Pages (gzip), comme lighthouse.mjs : sans compression, on mesurerait un transfert qu’aucun visiteur ne reçoit.
const { adresse, arreter } = await demarrerServeur(4279, 600, { commande: [process.execPath, path.join(racine, 'tests', 'outils', 'serveur-compresse.mjs'), racine, '4279', '600'] });
const dossier = mkdtempSync(path.join(tmpdir(), 'lighthouse-familles-'));
console.log('page | vitesse (essais) | accessibilité | bonnes pratiques | SEO | plus grand élément | saut | blocage | poids | à voir');
for (const [nom, chemin] of choisies.length ? choisies : FAMILLES) {
  const faits = [];
  for (let i = 0; i < essais; i += 1) {
    const fichier = path.join(dossier, `${nom}.${i}.json`);
    try {
      await executer(process.execPath, [path.join(racine, 'node_modules', 'lighthouse', 'cli', 'index.js'), `${adresse}${chemin}`, '--quiet', '--output=json', `--output-path=${fichier}`,
        '--only-categories=performance,accessibility,best-practices,seo', '--chrome-flags=--headless=new --no-sandbox --disable-gpu'], { env: { ...process.env, CHROME_PATH: CHROMIUM }, maxBuffer: 1e8, timeout: 180000 });
      const { categories: c, audits: a } = JSON.parse(readFileSync(fichier, 'utf8'));
      faits.push({
        vitesse: Math.round(c.performance.score * 100), acces: Math.round(c.accessibility.score * 100), pratiques: Math.round(c['best-practices'].score * 100), seo: Math.round(c.seo.score * 100),
        grand: a['largest-contentful-paint'].numericValue, saut: a['cumulative-layout-shift'].numericValue, blocage: a['total-blocking-time'].numericValue, poids: a['total-byte-weight'].numericValue / 1024,
        aVoir: Object.values(a).filter((x) => x.score !== null && x.score < 0.9 && !['informative', 'notApplicable', 'manual'].includes(x.scoreDisplayMode) && !/insight/.test(x.id)).map((x) => x.id),
      });
    } catch (e) { console.log(`${nom} : ${String(e.message).slice(0, 160)}`); }
  }
  if (!faits.length) continue;
  const m = (cle) => milieu(faits.map((f) => f[cle]));
  console.log([nom, `${m('vitesse')} (${faits.map((f) => f.vitesse).join(', ')})`, Math.min(...faits.map((f) => f.acces)), Math.min(...faits.map((f) => f.pratiques)), Math.min(...faits.map((f) => f.seo)),
    `${(m('grand') / 1000).toFixed(2)} s`, Math.max(...faits.map((f) => f.saut)).toFixed(3), `${Math.round(m('blocage'))} ms`, `${m('poids').toFixed(0)} Ko`, [...new Set(faits.flatMap((f) => f.aVoir))].join(' ')].join(' | '));
}
rmSync(dossier, { recursive: true, force: true });
await arreter();

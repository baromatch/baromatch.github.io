// Lighthouse téléphone, plusieurs passages par page, médianes. Les réglages de tests/outils/lighthouse.mjs : préréglage
// mobile par défaut (ralentissement simulé), Chromium sans GPU, mêmes catégories ; serveur local avec cache de 600 s.
// Les rapports restent dans le dossier temporaire du système, jamais dans le dépôt.
// Lancer depuis la racine : node .labo/exception/outils/phare.mjs [passages=3] [nom:chemin,nom:chemin…]
// « ?preuve » sur les pages du labo : la 3D y tourne (le rendu sans GPU de Lighthouse est logiciel, qu'elle refuse sinon).
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const racine = process.cwd();
const outil = (nom) => import(pathToFileURL(path.join(racine, 'tests', 'outils', nom)).href);
const { CHROMIUM } = await outil('environnement.mjs');
const { demarrerServeur } = await outil('serveur.mjs');
const executer = promisify(execFile);
const passages = Number(process.argv[2] ?? 3);
const PAGES = (process.argv[3] ?? 'aujourdhui:/,A:/.labo/exception/A/?preuve,B:/.labo/exception/B/?preuve')
  .split(',').map((s) => { const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)]; });
const binaire = path.join(racine, 'node_modules', 'lighthouse', 'cli', 'index.js');
const dossier = mkdtempSync(path.join(tmpdir(), 'phare-'));
const mediane = (v) => { const s = v.filter((x) => Number.isFinite(x)).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const { adresse, arreter } = await demarrerServeur(4245, 600);

const lire = (fichier) => {
  const r = JSON.parse(readFileSync(fichier, 'utf8'));
  const a = r.audits;
  const n = (id) => a[id]?.numericValue ?? NaN;
  const scripts = (a['resource-summary']?.details?.items ?? []).find((i) => i.resourceType === 'script')?.transferSize ?? NaN;
  const scene = (a['network-requests']?.details?.items ?? []).find((i) => /scene/.test(i.url));
  const rates = (cat) => (r.categories[cat]?.auditRefs ?? [])
    .map((ref) => a[ref.id]).filter((x) => x && x.score !== null && x.score < 0.9 && !['informative', 'notApplicable', 'manual'].includes(x.scoreDisplayMode))
    .map((x) => `${x.id} (${Math.round(x.score * 100)})`);
  return {
    perf: Math.round(r.categories.performance.score * 100),
    a11y: Math.round(r.categories.accessibility.score * 100),
    lcp: n('largest-contentful-paint'), cls: n('cumulative-layout-shift'), tbt: n('total-blocking-time'),
    total: n('total-byte-weight') / 1024, scripts: scripts / 1024,
    scene: scene ? scene.networkRequestTime : NaN,
    rates: [...rates('performance'), ...rates('accessibility')],
  };
};

try {
  for (const [nom, chemin] of PAGES) {
    const mesures = [];
    for (let i = 0; i < passages; i++) {
      const fichier = path.join(dossier, `${nom}-${i}.json`);
      await executer(process.execPath, [binaire, `${adresse}${chemin}`, '--quiet', '--output=json', `--output-path=${fichier}`,
        '--only-categories=performance,accessibility,best-practices,seo', '--chrome-flags=--headless=new --no-sandbox --disable-gpu'],
      { env: { ...process.env, CHROME_PATH: CHROMIUM }, maxBuffer: 64 * 1024 * 1024 });
      mesures.push(lire(fichier));
    }
    const m = (k) => mediane(mesures.map((x) => x[k]));
    const rates = [...new Set(mesures.flatMap((x) => x.rates))];
    console.log(`${nom} : performance ${m('perf')} (${mesures.map((x) => x.perf).join('/')}), accessibilité ${m('a11y')}, plus gros affichage ${m('lcp').toFixed(0)} ms, CLS ${m('cls').toFixed(3)}, blocage ${m('tbt').toFixed(0)} ms, total ${m('total').toFixed(1)} Ko, scripts ${m('scripts').toFixed(1)} Ko, 3D demandée à ${Number.isFinite(m('scene')) ? `${m('scene').toFixed(0)} ms (observé)` : '—'}${rates.length ? ` ; audits sous 90 : ${rates.join(', ')}` : ''}`);
  }
} finally {
  await arreter();
}

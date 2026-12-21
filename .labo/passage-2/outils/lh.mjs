// Lighthouse on a phone, page after page, served like GitHub Pages. node lh.mjs <site folder> <out.json> <port> [--essais=3] name=/path …
import { execFile } from 'node:child_process'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { promisify } from 'node:util'; import { pathToFileURL } from 'node:url';
const [dossier, sortie, port, ...reste] = process.argv.slice(2); const essais = +(reste.find((x) => x.startsWith('--essais='))?.slice(9) ?? 3);
const pages = reste.filter((x) => !x.startsWith('--')).map((x) => x.split(/=(.*)/s));
const racine = '/home/user/baromatch.github.io'; const { demarrerServeur } = await import(pathToFileURL(`${racine}/tests/outils/serveur.mjs`)); const { CHROMIUM } = await import(pathToFileURL(`${racine}/tests/outils/environnement.mjs`));
const { adresse, arreter } = await demarrerServeur(+port, 600, { dossier }); const go = promisify(execFile); const tmp = `${sortie}.d`; mkdirSync(tmp, { recursive: true }); const res = {};
const med = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
for (const [nom, chemin] of pages) {
  const runs = [];
  for (let i = 0; i < essais; i += 1) {
    const f = path.join(tmp, `${nom}.${i}.json`);
    try {
      await go(process.execPath, [`${racine}/node_modules/lighthouse/cli/index.js`, `${adresse}${chemin}`, '--quiet', '--output=json', `--output-path=${f}`, '--only-categories=performance,accessibility,best-practices,seo', '--chrome-flags=--headless=new --no-sandbox --disable-gpu'], { env: { ...process.env, CHROME_PATH: CHROMIUM ?? '/opt/pw-browsers/chromium' }, maxBuffer: 1e8, timeout: 120000 });
      const r = JSON.parse(readFileSync(f, 'utf8')); const c = r.categories; const a = r.audits;
      runs.push({ perf: Math.round(c.performance.score * 100), a11y: Math.round(c.accessibility.score * 100), bp: Math.round(c['best-practices'].score * 100), seo: Math.round(c.seo.score * 100), lcp: Math.round(a['largest-contentful-paint'].numericValue), cls: +a['cumulative-layout-shift'].numericValue.toFixed(4), tbt: Math.round(a['total-blocking-time'].numericValue), ko: +(a['total-byte-weight'].numericValue / 1024).toFixed(1), rates: Object.values(a).filter((x) => x.score !== null && x.score < 0.9 && x.scoreDisplayMode !== 'informative' && !/insight/.test(x.id)).map((x) => x.id) });
    } catch (e) { runs.push({ erreur: String(e.message).slice(0, 200) }); }
  }
  const ok = runs.filter((r) => !r.erreur); if (!ok.length) { res[nom] = { erreur: runs[0].erreur }; console.log(nom, 'ERREUR', runs[0].erreur); continue; }
  res[nom] = { chemin, perf: Math.max(...ok.map((r) => r.perf)), perfMediane: med(ok.map((r) => r.perf)), a11y: Math.min(...ok.map((r) => r.a11y)), bp: Math.min(...ok.map((r) => r.bp)), seo: Math.min(...ok.map((r) => r.seo)), lcp: med(ok.map((r) => r.lcp)), cls: Math.max(...ok.map((r) => r.cls)), tbt: med(ok.map((r) => r.tbt)), ko: med(ok.map((r) => r.ko)), rates: [...new Set(ok.flatMap((r) => r.rates))], essais: ok.map((r) => r.perf) };
  const v = res[nom]; console.log(`${nom.padEnd(14)} perf ${v.perf} (méd. ${v.perfMediane}; ${v.essais}) a11y ${v.a11y} bp ${v.bp} seo ${v.seo} lcp ${v.lcp} cls ${v.cls} tbt ${v.tbt} ${v.ko} Ko ${v.rates.join(',')}`); writeFileSync(sortie, JSON.stringify(res, null, 1));
}
await arreter?.(); process.exit(0);

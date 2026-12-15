// Lighthouse sur des exemples de pages générées, mobile et ordinateur : le scénario inventé construit dans
// lighthouse/exemples-site/ (une copie du site autour, tests/outils/site-genere.mjs), servi comme GitHub Pages
// (max-age=600), puis une page de ville avec des bars, une page de match avec des bars, « Ce soir » avec un vrai bar,
// l’affiche de la semaine, la page d’un club et celle d’une compétition (suivre.mjs), celle d’un club hors de la liste
// (clubs.mjs) et d’un arrondissement (quartiers.mjs), la version anglaise d’une page de match (anglais.mjs), et
// l’accueil pour comparer.
// Usage : npm run lighthouse:exemples [-- <port>]   (4275 par défaut)
// Écrit un JSON par mesure et resume.md dans lighthouse/exemples/, que git ignore. La commande échoue (code 1) si une
// note est sous 95 ; pour une page en noindex exprès, si un audit de référencement échoue, hors du noindex lui-même.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { CHROMIUM, racine } from './environnement.mjs';
import { demarrerServeur } from './serveur.mjs';
import { construireLeSiteDExemple } from './site-genere.mjs';

const executer = promisify(execFile);
const site = path.join(racine, 'lighthouse', 'exemples-site');
const sortie = path.join(racine, 'lighthouse', 'exemples');
const port = Number(process.argv.find((a, i) => i > 1 && /^\d+$/.test(a)) ?? 4275);
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];
const SEUIL = 95;
const APPAREILS = [{ nom: 'mobile', options: [] }, { nom: 'ordinateur', options: ['--preset=desktop'] }];
const PAGES = [
  { chemin: '/regarder-le-match/paris/', nom: 'ville-paris' },
  { chemin: '/matchs/psg-ol-2026-10-25/', nom: 'match-psg-ol' },
  { chemin: '/ce-soir/', nom: 'ce-soir' },
  { chemin: '/matchs/affiche/', nom: 'affiche' },
  { chemin: '/matchs/club/psg/', nom: 'club-psg' },
  { chemin: '/matchs/competition/ligue-1/', nom: 'competition-ligue-1' },
  // Deux pages en noindex exprès (noindex) : un club hors de la liste, un arrondissement d’un seul bar.
  { chemin: '/matchs/club/le-havre/', nom: 'club-hors-liste-le-havre', noindex: true },
  { chemin: '/regarder-le-match/paris/11e/', nom: 'arrondissement-11e', noindex: true },
  { chemin: '/en/matches/psg-barca-2026-10-24/', nom: 'match-en-anglais' },
  { chemin: '/', nom: 'accueil' },
];
const binaire = path.join(racine, 'node_modules', 'lighthouse', 'cli', 'index.js');
const jsonDe = (page, appareil) => path.join(sortie, `${page.nom}.${appareil.nom}.json`);
// Les audits de référencement qui échouent, hors du noindex (is-crawlable).
const fautesDeReferencement = (rapport) => (rapport.categories.seo?.auditRefs ?? [])
  .filter((a) => a.weight > 0 && a.id !== 'is-crawlable' && Number.isFinite(rapport.audits[a.id]?.score) && rapport.audits[a.id].score < 1).map((a) => a.id);

const principal = async () => {
  mkdirSync(sortie, { recursive: true });
  await construireLeSiteDExemple(site);
  const { adresse, arreter } = await demarrerServeur(port, 600, { dossier: site });
  try {
    for (const page of PAGES) {
      for (const appareil of APPAREILS) {
        await executer(process.execPath, [
          binaire, `${adresse}${page.chemin}`, '--quiet', '--output=json', `--output-path=${jsonDe(page, appareil)}`,
          `--only-categories=${CATEGORIES.join(',')}`, '--chrome-flags=--headless=new --no-sandbox --disable-gpu', ...appareil.options,
        ], { env: { ...process.env, CHROME_PATH: CHROMIUM }, maxBuffer: 64 * 1024 * 1024 });
      }
    }
  } finally {
    await arreter();
  }
  const resultats = PAGES.flatMap((page) => APPAREILS.map((appareil) => {
    const rapport = JSON.parse(readFileSync(jsonDe(page, appareil), 'utf8'));
    return {
      page: page.nom, appareil: appareil.nom, noindex: Boolean(page.noindex), fautes: fautesDeReferencement(rapport),
      notes: Object.fromEntries(CATEGORIES.map((c) => [c, Math.round((rapport.categories[c]?.score ?? 0) * 100)])),
    };
  }));
  const lignes = ['| Page | Appareil | Performance | Accessibilité | Bonnes pratiques | SEO |', '|---|---|---|---|---|---|',
    ...resultats.map((r) => `| ${r.page} | ${r.appareil} | ${CATEGORIES.map((c) => r.notes[c]).join(' | ')} |`)];
  writeFileSync(path.join(sortie, 'resume.md'), `${lignes.join('\n')}\n`);
  for (const r of resultats) console.log(`${r.page} · ${r.appareil} · P ${r.notes.performance} · A ${r.notes.accessibility} · BP ${r.notes['best-practices']} · SEO ${r.notes.seo}`);
  // Une page en noindex exprès : Lighthouse compte le noindex comme une faute de référencement ; il ne doit y en avoir
  // aucune autre.
  const echecs = resultats.flatMap((r) => CATEGORIES.filter((c) => (c === 'seo' && r.noindex ? r.fautes.length > 0 : r.notes[c] < SEUIL))
    .map((c) => `${r.page} · ${r.appareil} · ${c} ${r.notes[c]}${c === 'seo' && r.noindex ? ` (${r.fautes.join(', ')})` : ''}`));
  if (echecs.length) {
    console.error(`Sous ${SEUIL} :\n${echecs.join('\n')}`);
    process.exitCode = 1;
  }
};

await principal();

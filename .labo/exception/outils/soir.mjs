// Le tableau du soir de B, prouvé à part de la page du laboratoire : la page B construite en mémoire pour un instant
// donné, avec le bloc que le générateur écrirait à cet instant (la capture enregistrée des tests, jamais l'API en ligne),
// servie à l'adresse de B (le reste du site vient du serveur du dépôt), et capturée l'horloge de la page arrêtée sur cet
// instant. Rien n'est écrit dans la page de B : les pages construites restent en mémoire, les captures vont dans
// preuves/ (avec --captures), les fichiers de travail dans le dossier temporaire de la machine.
//
// node .labo/exception/outils/soir.mjs             le contrôle des dates sur les quatre cas, et le poids au chargement
//                                                  avec le bloc le plus lourd de la capture
// node .labo/exception/outils/soir.mjs --captures  la même chose, et les captures des quatre cas
//
// Les cas sont lus dans la capture elle-même, jamais écrits en dates : ses deux premiers jours de matchs (à midi, heure
// de Paris), le premier soir sans match qui précède un jour de matchs (à 20 h), et le lendemain de son dernier match.
// Le contrôle des dates prend pour référence l'instant de chaque cas, jamais l'horloge de la machine : il donne la même
// réponse demain. Il échoue si une date de la page construite (son texte, data-coup-d-envoi, data-fin, datetime,
// data-jour) tombe un jour avant cet instant (à l'heure de Paris), ou si une date paraît hors des repères du bloc.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { accueilAvecLaSemaine, blocDeLaSemaine, controlerLaSemaine, REPERES } from '../../../generateur/accueil.mjs';
import { construireEnMemoire } from '../../../generateur/site.mjs';
import { CHROMIUM, racine } from '../../../tests/outils/environnement.mjs';
import { arreterLHorloge } from '../../../tests/outils/horloge.mjs';
import { demarrerServeur } from '../../../tests/outils/serveur.mjs';
import { CAPTURE } from '../../../tests/outils/site-genere.mjs';

const avecCaptures = process.argv.includes('--captures');
const PAGE_B = readFileSync(path.join(racine, '.labo', 'exception', 'B', 'index.html'), 'utf8');
const ADRESSE_B = '/.labo/exception/B/';
const POIDS_MAX = 180 * 1024;
const jourDeParis = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t));
// Midi ou 20 h, heure de Paris, un jour donné (« AAAA-MM-JJ ») : l'heure d'hiver ou d'été lue pour ce jour-là.
const aParis = (jour, heure) => {
  const essai = Date.parse(`${jour}T${String(heure).padStart(2, '0')}:00:00Z`);
  const decalage = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(new Date(essai))) - heure;
  return essai - decalage * 3_600_000;
};
const lendemain = (jour) => new Date(Date.parse(`${jour}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

// ---------- Les cas, lus dans la capture ----------
const matchs = JSON.parse(readFileSync(path.join(CAPTURE, 'matches.json'), 'utf8'));
const liste = Array.isArray(matchs) ? matchs : matchs.matches ?? matchs.data;
const joursAvecMatch = [...new Set(liste.map((m) => jourDeParis(Date.parse(m.startAt))))].sort();
const soirSansMatch = joursAvecMatch.map((j) => lendemain(j)).find((j) => !joursAvecMatch.includes(j) && joursAvecMatch.includes(lendemain(j)));
const dernier = joursAvecMatch[joursAvecMatch.length - 1];
const CAS = [
  { nom: 'jour-1', dit: `un jour de matchs (${joursAvecMatch[0]}, midi)`, maintenant: aParis(joursAvecMatch[0], 12) },
  { nom: 'jour-2', dit: `un autre jour de matchs (${joursAvecMatch[1]}, midi)`, maintenant: aParis(joursAvecMatch[1], 12) },
  { nom: 'sans-match', dit: `un soir sans match, la veille d'un jour de matchs (${soirSansMatch}, 20 h)`, maintenant: aParis(soirSansMatch, 20) },
  { nom: 'apres', dit: `le lendemain du dernier match de la capture (${lendemain(dernier)}, midi)`, maintenant: aParis(lendemain(dernier), 12) },
];

// ---------- La page B pour un instant ----------
const blocPour = async (maintenant) => {
  const site = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant, racine });
  const bloc = blocDeLaSemaine({ donnees: site.donnees, textes: site.contenu.textes, maintenant });
  const erreurs = controlerLaSemaine(bloc);
  if (erreurs.length) throw new Error(`le bloc du ${jourDeParis(maintenant)} : ${erreurs.join(', ')}`);
  return bloc;
};
const pageB = (bloc) => accueilAvecLaSemaine(PAGE_B, bloc);

// ---------- Le contrôle des dates ----------
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DATE_EN_LETTRES = new RegExp(String.raw`\b(1er|\d{1,2})\s+(${MOIS.join('|')})(?:\s+(\d{4}))?`, 'giu');
const DATE_EN_CHIFFRES = /\b(?:datetime|data-coup-d-envoi|data-fin|data-jour)="(\d{4}-\d{2}-\d{2})(T[^"]*)?"/g;
const texteDe = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');
// Le jour d'une date en lettres : l'année dite, sinon celle de l'instant (ou la suivante pour un mois de début d'année lu
// en fin d'année).
const jourEnLettres = (n, mois, annee, maintenant) => {
  const m = MOIS.indexOf(mois.toLowerCase());
  const ref = new Date(maintenant);
  let a = annee ? Number(annee) : ref.getUTCFullYear();
  if (!annee && m < ref.getUTCMonth() - 6) a += 1;
  return `${a}-${String(m + 1).padStart(2, '0')}-${String(n === '1er' ? 1 : Number(n)).padStart(2, '0')}`;
};
export const datesDansLePasse = (html, maintenant) => {
  const ref = jourDeParis(maintenant);
  const fautes = [];
  for (const [, n, mois, annee] of texteDe(html).matchAll(DATE_EN_LETTRES)) {
    const j = jourEnLettres(n, mois, annee, maintenant);
    if (j < ref) fautes.push(`texte « ${n} ${mois} » (${j})`);
  }
  for (const m of html.matchAll(DATE_EN_CHIFFRES)) {
    const j = m[2] ? jourDeParis(Date.parse(m[1] + m[2])) : m[1];
    if (j < ref) fautes.push(`${m[0].split('=')[0]} ${j}`);
  }
  return fautes;
};
const horsDuBloc = (html) => html.slice(0, html.indexOf(REPERES.debut)) + html.slice(html.indexOf(REPERES.fin));
const datesHorsDuBloc = (html) => [...texteDe(horsDuBloc(html)).matchAll(DATE_EN_LETTRES)].map((m) => m[0])
  .concat([...horsDuBloc(html).matchAll(DATE_EN_CHIFFRES)].map((m) => m[0]));

// ---------- Le navigateur ----------
const { adresse, arreter } = await demarrerServeur(4243, -1);
const navigateur = await chromium.launch({ executablePath: CHROMIUM });
const dossier = mkdtempSync(path.join(tmpdir(), 'soir-b-'));
const ouvrir = async (html, maintenant, { largeur = 390, hauteur = 844, fixe = true } = {}) => {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.route((u) => u.pathname === ADRESSE_B, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  if (maintenant) await arreterLHorloge(page, maintenant);
  const reponses = [];
  let charge = false;
  page.once('load', () => { charge = true; });
  page.on('response', async (r) => {
    const avant = !charge;
    try {
      const corps = await r.body();
      const type = r.headers()['content-type'] || '';
      reponses.push({ url: r.url(), avant, transfert: /text|javascript|json|svg|css|html/.test(type) ? gzipSync(corps).length : corps.length });
    } catch { /* une redirection n'a pas de corps */ }
  });
  await page.goto(`${adresse}${ADRESSE_B}${fixe ? '?fixe' : ''}`, { waitUntil: 'load' });
  return { ctx, page, reponses };
};

let fautes = 0;
try {
  console.log(`Capture enregistrée des tests : ${joursAvecMatch.length} jours de matchs, du ${joursAvecMatch[0]} au ${dernier}.`);
  const hors = datesHorsDuBloc(PAGE_B);
  console.log(`${hors.length ? '✗' : '✓'} la page B, hors du bloc : aucune date écrite à la main${hors.length ? ` — ${hors.join(' ; ')}` : ''}`);
  fautes += hors.length ? 1 : 0;
  const images = [];
  for (const cas of CAS) {
    const html = pageB(await blocPour(cas.maintenant));
    const passe = datesDansLePasse(html, cas.maintenant);
    const { ctx, page } = await ouvrir(html, cas.maintenant);
    await page.waitForTimeout(200);
    const vu = await page.evaluate(() => ({
      quand: document.querySelector('[data-quand]')?.textContent.trim(),
      reste: document.querySelector('[data-reste]')?.textContent.trim() ?? '',
      premier: document.querySelector('.soir .match')?.textContent.trim().replace(/\s+/g, ' ') ?? '',
      lien: document.querySelector('.soir .match')?.getAttribute('href') ?? '',
      note: document.querySelector('.tableau__note')?.textContent.trim() ?? '',
      aucun: document.querySelector('[data-aucun]')?.hidden === false,
      semaine: document.querySelector('.sept__texte b')?.textContent.trim() ?? '',
      dom: document.documentElement.outerHTML,
      // Ce que la carte montre (innerText suit display: none) et ce qu'elle dit au lecteur d'écran (le texte caché à l'œil
      // compte, celui qui est en display: none non).
      montre: (() => {
        const caches = [...document.querySelectorAll('[data-tableau] .visuellement-cache')].filter((e) => !e.hidden);
        caches.forEach((e) => { e.hidden = true; });
        const t = document.querySelector('[data-tableau]').innerText.replace(/\s+/g, ' ');
        caches.forEach((e) => { e.hidden = false; });
        return t;
      })(),
      dite: [...document.querySelectorAll('[data-tableau] .visuellement-cache, [data-tableau] [data-soir-phrase], [data-tableau] .tableau__aucun')].filter((e) => getComputedStyle(e).display !== 'none' && !e.hidden).map((e) => e.textContent.replace(/\s+/g, ' ')).join(' '),
    }));
    // Jamais deux fois « Demain » ni deux fois la même heure ; jamais la promesse « Les prochains arrivent… », vue ou dite.
    const fois = (mot) => (vu.montre.match(new RegExp(mot, 'g')) || []).length;
    const heures = [...new Set(vu.montre.match(/\b\d{2}:\d{2}\b/g) || [])].filter((h) => fois(h) > 1);
    const promesse = /Les prochains arrivent/.test(vu.montre + vu.dite);
    const lu = fois('Demain') <= 1 && !heures.length && !promesse;
    fautes += lu ? 0 : 1;
    console.log(`${lu ? '✓' : '✗'} ${cas.nom}, la carte vue : « ${vu.montre.trim().slice(0, 150)} » — ${fois('Demain')} « Demain », ${heures.length ? `heures doublées ${heures.join(', ')}` : 'aucune heure doublée'}, ${promesse ? 'la promesse « Les prochains arrivent » vue ou dite' : 'aucune promesse'}`);
    const passeVu = datesDansLePasse(vu.dom, cas.maintenant);
    const ok = !passe.length && !passeVu.length;
    fautes += ok ? 0 : 1;
    console.log(`${ok ? '✓' : '✗'} ${cas.nom}, ${cas.dit} : « ${vu.quand} » · ${vu.reste || '—'} · ${vu.premier || vu.note} ${vu.lien ? `(${vu.lien})` : ''} · ${vu.semaine || 'pas de semaine'} · ligne « pas de match ce soir » ${vu.aucun ? 'affichée' : 'cachée'}${ok ? ' — aucune date avant l’instant' : ` — dates passées : ${[...passe, ...passeVu].join(' ; ')}`}`);
    if (avecCaptures) {
      const png = path.join(dossier, `${cas.nom}.png`);
      await page.screenshot({ path: png });
      images.push(png);
    }
    await ctx.close();
  }
  if (avecCaptures) {
    const bande = path.join(dossier, 'bande.png');
    execFileSync('montage', [...images, '-tile', '4x1', '-geometry', '390x844+4+4', '-background', '#0A0B10', bande]);
    const sortie = path.join(racine, '.labo', 'exception', 'preuves', 'b-accueil-soir-quatre-cas-r4.webp');
    execFileSync('convert', [bande, '-strip', '-quality', '80', '-define', 'webp:method=6', sortie]);
    console.log(`${path.relative(racine, sortie)} : ${(statSync(sortie).size / 1024).toFixed(1)} Ko (${CAS.map((c) => c.nom).join(', ')}, 390 × 844, image fixe, horloge arrêtée sur l'instant de chaque cas)`);
  }

  // ---------- Le poids au chargement, avec le bloc le plus lourd de la capture ----------
  let lourd = { jour: '', octets: 0, bloc: '' };
  for (const jour of joursAvecMatch) {
    const bloc = await blocPour(aParis(jour, 12));
    const octets = gzipSync(bloc).length;
    if (octets > lourd.octets) lourd = { jour, octets, bloc, maintenant: aParis(jour, 12) };
  }
  const mesurer = async (html, maintenant) => {
    const { ctx, page, reponses } = await ouvrir(html, maintenant, { fixe: false });
    await page.waitForTimeout(250);
    await ctx.close();
    const avant = reponses.filter((r) => r.avant);
    return { total: avant.reduce((s, r) => s + r.transfert, 0), n: avant.length };
  };
  const aujourdhui = gzipSync(PAGE_B.slice(PAGE_B.indexOf(REPERES.debut), PAGE_B.indexOf(REPERES.fin))).length;
  const p = await mesurer(pageB(lourd.bloc), lourd.maintenant);
  const ok = p.total <= POIDS_MAX;
  fautes += ok ? 0 : 1;
  console.log(`${ok ? '✓' : '✗'} poids au chargement avec le bloc le plus lourd de la capture (${lourd.jour} : ${(lourd.octets / 1024).toFixed(1)} Ko compressés, contre ${(aujourdhui / 1024).toFixed(1)} Ko pour le bloc de la page) — ${(p.total / 1024).toFixed(1)} Ko, ${p.n} requêtes (≤ 180 Ko ; texte en gzip comme GitHub Pages)`);
} finally {
  await navigateur.close();
  await arreter();
  rmSync(dossier, { recursive: true, force: true });
}
console.log(fautes ? `\n${fautes} contrôle(s) non tenu(s).` : '\nTout est tenu.');
process.exit(fautes ? 1 : 0);

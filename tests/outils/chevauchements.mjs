// Le repli, image par image (le verdict du jury, MUST 2, la preuve du tour 2) : l’accueil défile de 0 à 1600 px par pas de
// 20 px, à 390 et 1440 px, texte à 100 et 200 % ; à chaque pas, on pose la page, on attend la fin du repli (240 ms) et on
// lit : les boîtes fixes visibles (le bandeau du tableau, le bandeau du bas), les boîtes de texte et de cibles visibles, ce
// qui passe dessous ou se recouvre, les boutons ambre à l’écran, l’opacité du bandeau au repos. Une image par pas (JPEG, hors du dépôt).
// Usage : node tests/outils/chevauchements.mjs [dossier de sortie] [port]
// Écrit chevauchements.json (un résumé par réglage et la liste des pas en défaut) et les images, dans le dossier de sortie
// (par défaut lighthouse/chevauchements/, que git ignore). Code 1 si un pas est en défaut. L’horloge est celle du jury :
// mercredi 16 décembre 2026, 18:42 à Paris.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CHROMIUM, racine } from './environnement.mjs';
import { demarrerServeur } from './serveur.mjs';

const sortie = path.resolve(process.argv[2] ?? path.join(racine, 'lighthouse', 'chevauchements'));
const port = Number(process.argv[3] ?? 4391);
const REGLAGES = [
  { largeur: 390, hauteur: 844, texte: 100 },
  { largeur: 390, hauteur: 844, texte: 200 },
  { largeur: 1440, hauteur: 900, texte: 100 },
  { largeur: 1440, hauteur: 900, texte: 200 },
];
const PAS = 20;
const HAUT = 1600;

// Ce que la page montre à un pas de défilement. Les boîtes fixes : tout élément visible en position fixe qui porte du texte ou
// une cible (le fondu du bandeau du bas, sans texte, n’en est pas une). Les boîtes lues : chaque mot (un rectangle par ligne)
// et chaque cible (a, button, input, select, textarea, summary) vus dans l’écran, hors des boîtes fixes elles-mêmes.
const lire = () => {
  const vue = { l: innerWidth, h: innerHeight };
  const visible = (e) => {
    const s = getComputedStyle(e);
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false;
    for (let n = e.parentElement; n; n = n.parentElement) {
      const t = getComputedStyle(n);
      if (t.display === 'none' || t.visibility === 'hidden' || Number(t.opacity) === 0) return false;
    }
    return true;
  };
  const boite = (r) => ({ g: Math.round(r.left), h: Math.round(r.top), d: Math.round(r.right), b: Math.round(r.bottom) });
  const dansEcran = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vue.h && r.right > 0 && r.left < vue.l;
  const fixes = [];
  for (const e of document.querySelectorAll('body *')) {
    if (getComputedStyle(e).position !== 'fixed' || !visible(e)) continue;
    const r = e.getBoundingClientRect();
    if (!dansEcran(r)) continue;
    if (!e.textContent.trim() && !e.querySelector('a, button')) continue;
    // Un fixe dans un fixe n’est compté qu’une fois.
    if (fixes.some((f) => f.el.contains(e))) continue;
    fixes.push({ el: e, nom: e.className ? `${e.tagName.toLowerCase()}.${String(e.className).trim().split(/\s+/).join('.')}` : e.tagName.toLowerCase(), r });
  }
  const dansUnFixe = (e) => fixes.some((f) => f.el.contains(e));
  const lus = [];
  const marcheur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
    const e = n.parentElement;
    if (!e || !n.data.trim() || dansUnFixe(e) || !visible(e) || e.closest('script, style, noscript, [aria-hidden="true"], .visuellement-cache')) continue;
    for (const mot of n.data.matchAll(/\S+/g)) {
      const plage = document.createRange();
      plage.setStart(n, mot.index);
      plage.setEnd(n, mot.index + mot[0].length);
      for (const r of plage.getClientRects()) if (dansEcran(r)) lus.push({ quoi: `texte « ${mot[0]} »`, r });
    }
  }
  for (const e of document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, summary')) {
    if (dansUnFixe(e) || !visible(e) || e.closest('.visuellement-cache')) continue;
    const r = e.getBoundingClientRect();
    if (dansEcran(r)) lus.push({ quoi: `cible ${e.tagName.toLowerCase()} « ${(e.textContent || e.getAttribute('aria-label') || e.name || '').trim().slice(0, 30)} »`, r, de_la_page: e.matches('[data-action], form *') });
  }
  const touche = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const recouvrements = [];
  for (const f of fixes) {
    for (const l of lus) if (touche(f.r, l.r)) recouvrements.push({ fixe: f.nom, quoi: l.quoi, de_la_page: Boolean(l.de_la_page), fixe_boite: boite(f.r), boite: boite(l.r) });
  }
  // Deux fixes qui se recouvrent entre eux.
  // Le bandeau du tableau, au téléphone, a pour boîte tout le bas de l’écran (son rembourrage garde la place du bandeau du bas) :
  // on compare ce qu’il peint (l’heure, le texte, l’action) et non sa boîte.
  const peint = (f) => (f.el.matches('.bandeau') ? [...f.el.querySelectorAll('.bandeau__heure, .bandeau__texte, .bandeau__action')].filter(visible).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0) : [f.r]);
  for (const [i, a] of fixes.entries()) for (const b of fixes.slice(i + 1)) if (peint(a).some((ra) => peint(b).some((rb) => touche(ra, rb)))) recouvrements.push({ fixe: a.nom, quoi: `le fixe ${b.nom}`, entre_fixes: true, fixe_boite: boite(a.r), boite: boite(b.r) });
  // Les boutons ambre à l’écran : un fond #FFB13D visible (la pilule du bandeau, le bouton de la page).
  const ambres = [...document.querySelectorAll('a, button')].filter((e) => {
    if (!visible(e)) return false;
    const c = getComputedStyle(e).backgroundColor;
    return c === 'rgb(255, 177, 61)' && dansEcran(e.getBoundingClientRect());
  }).map((e) => (e.textContent || '').trim().slice(0, 30));
  const bandeau = document.querySelector('.bandeau__barre');
  return {
    fixes: fixes.map((f) => ({ nom: f.nom, ...boite(f.r) })),
    recouvrements,
    ambres,
    bandeauOpacite: bandeau ? Number(getComputedStyle(bandeau).opacity) : null,
  };
};

const principal = async () => {
  mkdirSync(sortie, { recursive: true });
  const { adresse, arreter } = await demarrerServeur(port, -1);
  const navigateur = await chromium.launch({ executablePath: CHROMIUM });
  const resume = [];
  let enDefaut = 0;
  try {
    for (const reglage of REGLAGES) {
      const nom = `${reglage.largeur}-t${reglage.texte}`;
      const contexte = await navigateur.newContext({ viewport: { width: reglage.largeur, height: reglage.hauteur }, locale: 'fr-FR', timezoneId: 'Europe/Paris', deviceScaleFactor: 1 });
      const onglet = await contexte.newPage();
      await onglet.clock.setFixedTime('2026-12-16T17:42:00Z');
      await onglet.route('**/api/**', (route) => route.abort());
      await onglet.goto(`${adresse}/`);
      await onglet.evaluate(() => document.fonts.ready);
      if (reglage.texte !== 100) await onglet.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, reglage.texte);
      const pas = [];
      for (let y = 0; y <= HAUT; y += PAS) {
        await onglet.evaluate((v) => window.scrollTo(0, v), y);
        await onglet.waitForTimeout(330);
        const lu = await onglet.evaluate(lire);
        // Le contenu qui passe sous un bandeau opaque est le principe d’un bandeau (le fondu l’efface au bord) : on le compte
        // (passages). Un défaut : un bandeau à moitié, deux boutons ambre, deux blocs fixes qui se recouvrent, plus de deux blocs fixes (le bandeau du tableau posé sur celui du bas : deux boîtes,
        // une seule bande).
        const defauts = [];
        const passages = lu.recouvrements.filter((r) => !r.entre_fixes).length;
        if (lu.recouvrements.some((r) => r.entre_fixes)) defauts.push('deux blocs fixes se recouvrent');
        if (lu.ambres.length > 1) defauts.push(`${lu.ambres.length} boutons ambre : ${lu.ambres.join(' | ')}`);
        if (lu.bandeauOpacite !== null && lu.bandeauOpacite !== 0 && lu.bandeauOpacite !== 1) defauts.push(`bandeau à moitié : opacité ${lu.bandeauOpacite}`);
        if (lu.fixes.length > 2) defauts.push(`${lu.fixes.length} blocs fixes`);
        pas.push({ y, fixes: lu.fixes.map((f) => f.nom), ambres: lu.ambres, bandeauOpacite: lu.bandeauOpacite, passages, defauts, recouvrements: lu.recouvrements.filter((r) => r.entre_fixes).slice(0, 4) });
        await onglet.screenshot({ path: path.join(sortie, `${nom}-${String(y).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 45 });
      }
      const mauvais = pas.filter((p) => p.defauts.length);
      enDefaut += mauvais.length;
      resume.push({
        reglage: nom, pas: pas.length, pasEnDefaut: mauvais.length,
        maxAmbres: Math.max(...pas.map((p) => p.ambres.length)),
        maxFixes: Math.max(...pas.map((p) => p.fixes.length)),
        pasAvecContenuSousUnFixe: pas.filter((p) => p.passages).length,
        opacitesVues: [...new Set(pas.map((p) => p.bandeauOpacite))],
        enDefaut: mauvais,
      });
      await contexte.close();
    }
  } finally {
    await navigateur.close();
    await arreter();
  }
  writeFileSync(path.join(sortie, 'chevauchements.json'), `${JSON.stringify(resume, null, 1)}\n`);
  for (const r of resume) console.log(`${r.reglage} : ${r.pas} pas, ${r.pasEnDefaut} en défaut, au plus ${r.maxAmbres} ambre et ${r.maxFixes} fixe(s), opacités ${r.opacitesVues.join('/')}, contenu qui passe sous un bandeau à ${r.pasAvecContenuSousUnFixe} pas`);
  if (enDefaut) process.exitCode = 1;
};

await principal();

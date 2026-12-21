// Les écrans de l'appli pour baromatch.fr, une seule soirée (« site=soir » : apps/mobile/src/preview/lab-site.ts).
//
// L'appli tourne en vrai dans son labo ; ce script l'ouvre à l'heure dite, fait les gestes d'un fan, attend que tout soit
// posé, VÉRIFIE les mots que l'écran affiche, puis prend la photo. Aucun nombre n'est écrit ici : ils viennent du
// registre de la soirée, et c'est l'appli qui compte. Un mot attendu qui manque arrête la photo.
//
// Depuis apps/mobile, dans une copie de l'appli où outils/soiree-du-site.patch est posé :
//   node <ce fichier> --out <dossier> [--port 5461] [--only porte-scanner,bar] [--base http://127.0.0.1:5461]
// Sort <dossier>/<nom>.png (412 × 891, à 3 points par pixel) et <dossier>/mots.json (ce que chaque écran dit).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const { collectErrors, launchBrowser, parseArgs, settleFrames, startVite, waitForLab, PAUSE_CSS } =
  await import(pathToFileURL(path.resolve('scripts/verify/lib.mjs')).href);

const args = parseArgs(process.argv.slice(2));
const sortie = path.resolve(args.out ?? '.captures-du-site');
const seuls = args.only?.split(',');
fs.mkdirSync(sortie, { recursive: true });

/** Un téléphone de 412 × 891 : la même proportion que les fichiers du site (300 × 649). */
const TELEPHONE = { width: 412, height: 891 };
const heure = (h) => `2026-12-15T${h.length === 5 ? `${h}:00` : h}%2B01:00`;
const SOIREE = '/lab.html?lead=alvene-orvele&team=other&phase=tonight&site=soir&bars=14';
/** Le fan : position donnée, « Ton camp » allumé, un téléphone Android bord à bord. */
const fan = (reste, h) => `${SOIREE}&inset=android&pos=1&camp=1&${reste}&now=${heure(h)}`;
/** Sa place à La Lucarne Lunaire (7e bar du labo), « juste le match », sept soirées déjà dans l'album. */
const place = 'side=NEUTRAL&seat=7&nights=7';
const porte = (reste, h) => `${SOIREE}&inset=se&role=staff&phones=2&${reste}&now=${heure(h)}`;

export const ECRANS = [
  // ── Le bar ────────────────────────────────────────────────────────────────────────────────────────────────────────
  { nom: 'porte-scanner', adresse: porte('doorcam=1', '20:55'), attente: 1500, trait: true,
    dit: ['La Lucarne Lunaire', 'Alvène – Orvèle · 21:00', '23 arrivés', '7 encore attendus', '32 places libres', '18', '2 téléphones à la porte', 'plume.r · 3 pers. 20:54', 'lune.m · 4 pers. 20:51', 'Zephyr 20:37'] },
  { nom: 'porte-c-est-bon', adresse: porte('scan=valide&go=BarScanResult', '20:54:04'), attente: 700,
    dit: ['LA PORTE · LA LUCARNE LUNAIRE 20:54', 'C’est bon 3 personnes plume.r', '23 arrivés ce soir · encore 7 attendus', 'Scanner le suivant'] },
  // ── Le fan ────────────────────────────────────────────────────────────────────────────────────────────────────────
  { nom: 'ce-soir', adresse: fan('auth=1', '18:42'), attente: 2500,
    dit: ['CE SOIR · MARDI 15 DÉCEMBRE', 'Alvène – Orvèle à 21:00.', 'Coup d’envoi dans 2 h 18', 'La Lucarne Lunaire 7 places à garder sur l’appli · 6 min à pied · Son du match · Presque complet', 'Choisis le nombre'] },
  { nom: 'bar', adresse: fan('auth=1&go=BarDetail&bar=7', '18:42'), attente: 3000,
    dit: ['11e · 14 rue des Crampons · 349 m · 6 min à pied', 'Alvène – Orvèle · 21:00', '7 places à garder sur l’appli Presque complet', 'gardée jusqu’à 21:30', 'Ici, c’est Alvène ce soir.', 'La planche à partager à 9 € · jusqu’à 21:00', 'Garder ma place'], tait: ['À ce rythme', 'Au calme'] },
  { nom: 'carte-recherche', adresse: fan('auth=1&tab=Carte', '18:42').replace('&camp=1', ''), attente: 800, gestes: [{ ecris: 'map-search-input', texte: '11e' }], pause: 2000,
    dit: ['11e arrondissement 9 bars', 'La Lucarne Lunaire Rue des Crampons · 349 m · 6 min à pied Alvène – Orvèle · 21:00 7 places', 'Le Onze Étoilé Rue des Crampons · 523 m · 9 min à pied Alvène – Orvèle · 21:00 12 places', 'Le Kop des Brumes Rue du Contre-Pied · 599 m · 10 min à pied Alvène – Orvèle · 21:00 10 places', 'Voir les 9 bars', 'Rue des Crampons, Paris 11e'], tait: ['Oberkampf'] },
  { nom: 'ta-soiree', adresse: fan(`${place}&tab=TaSoiree`, '20:15'), attente: 2500, gestes: [{ touche: 'ta-soiree-live-pass-face' }, { presse: 'ta-soiree-boarding-fold' }], pauseGeste: 2600, pause: 1500,
    dit: ['Ce soir · coup d’envoi 21:00 Ta soirée Place gardée', 'Pass n° 0412', 'La Lucarne Lunaire', 'Tu arrives vers 20:30', '1 personne', 'Juste le match', '686 453'] },
  { nom: 'tu-y-es', adresse: fan(`${place}&arrived=1&arrivedat=${heure('20:37')}&go=Arrival&bar=7`, '20:37'), attente: 4500,
    dit: ['ARRIVÉE 20:37', 'Tu y es Arrivée validée à 20:37 à La Lucarne Lunaire · 1 place. Coup d’envoi dans 23 min.', 'Sous-bock n°08 collé'] },
  // ── En plus : deux instants de la même soirée ─────────────────────────────────────────────────────────────────────
  { nom: 'ta-place', adresse: fan(place, '20:15'), attente: 2500,
    dit: ['TA SOIRÉE EST PRÊTE Ta place t’attend.', 'Coup d’envoi dans 45 min', 'TA PLACE La Lucarne Lunaire PASS N° 0412 Pour toi · Pars vers 20:19 · Gardée jusqu’à 21:30', 'Mon pass'] },
  { nom: 'ce-soir-maintiens', adresse: fan('auth=1', '18:42'), attente: 2500, gestes: [{ presse: 'reponse-party-1' }], pause: 1800,
    dit: ['CE SOIR · MARDI 15 DÉCEMBRE', 'Coup d’envoi dans 2 h 18', 'La Lucarne Lunaire 7 places', 'Maintiens · pour 1', 'Lâche avant la fin, rien n’est gardé.'] },
];

/** Les mots de l'écran, une seule ligne : les espaces fines et insécables ramenées à l'espace simple, sans le liant. */
const ligne = (texte) => texte.replace(/\u2060/g, '').replace(/[\s\u00A0\u202F]+/g, ' ').trim();

/** Ce qu'un œil lit : les textes dessinés dans la fenêtre, de haut en bas ; ce qui passe sous le pli n'y est pas. */
const motsVisibles = (page) => page.evaluate(() => {
  const vus = [];
  const marche = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (marche.nextNode()) {
    const noeud = marche.currentNode;
    if (!noeud.data.trim()) continue;
    const zone = document.createRange();
    zone.selectNodeContents(noeud);
    const boite = zone.getBoundingClientRect();
    if (boite.width < 1 || boite.height < 1 || boite.bottom <= 0 || boite.top >= innerHeight || boite.right <= 0 || boite.left >= innerWidth) continue;
    if (!noeud.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    vus.push(noeud.data);
  }
  return vus.join(' ');
});

/** Tout s'arrête sur l'image choisie : plus une image de l'animation n'est demandée, le CSS est en pause. */
const geler = async (page) => {
  await page.addStyleTag({ content: PAUSE_CSS });
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
};

/** Le trait ambre du viseur, bien allumé, entre les mots et le bas de l'anneau : jamais à travers la phrase. */
const traitPose = (page) => page.waitForFunction(() => {
  const trait = document.querySelector('[data-testid="viewfinder-scan"]');
  const mots = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && /du client/.test(e.textContent ?? ''));
  if (!trait || !mots) return false;
  const y = trait.getBoundingClientRect().top - mots.getBoundingClientRect().bottom;
  // Au plus fort, l'appli l'allume à 0,45 ; il s'éteint de lui-même en passant sur les mots.
  return Number(getComputedStyle(trait).opacity) > 0.42 && y > 18 && y < 38;
}, null, { polling: 'raf', timeout: 20_000 });

export async function photographier(ecran, { navigateur, base }) {
  const contexte = await navigateur.newContext({ viewport: TELEPHONE, deviceScaleFactor: 3, timezoneId: 'Europe/Paris', locale: 'fr-FR', colorScheme: 'dark', reducedMotion: 'no-preference' });
  try {
    const page = await contexte.newPage();
    const erreurs = collectErrors(page);
    await page.goto(new URL(ecran.adresse, base).href, { waitUntil: 'load', timeout: 120_000 });
    const manquantes = await waitForLab(page, { timeoutMs: 90_000 });
    if (manquantes.length) throw new Error(`${ecran.nom} : polices absentes, ${manquantes.join(' | ')}`);
    await page.waitForTimeout(ecran.attente ?? 1500);
    const element = (id) => page.locator(`[data-testid="${id}"]`).first();
    for (const geste of ecran.gestes ?? []) {
      if (geste.ecris) await element(geste.ecris).fill(geste.texte);
      else if (geste.presse) await element(geste.presse).evaluate((e) => e.click());
      else {
        const boite = await element(geste.touche).boundingBox();
        await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2);
      }
      await page.waitForTimeout(ecran.pauseGeste ?? 400);
    }
    if (ecran.pause) await page.waitForTimeout(ecran.pause);
    if (ecran.trait) await traitPose(page);
    else await settleFrames(page);
    await geler(page);
    const tout = ligne(await page.evaluate(() => document.body.innerText));
    const absents = (ecran.dit ?? []).filter((mot) => !tout.includes(ligne(mot)));
    const enTrop = (ecran.tait ?? []).filter((mot) => tout.includes(ligne(mot)));
    if (absents.length || enTrop.length) throw new Error(`${ecran.nom} : ${absents.length ? `il manque « ${absents.join(' », « ')} »` : ''} ${enTrop.length ? `il y a « ${enTrop.join(' », « ')} »` : ''}\n${tout.slice(0, 900)}`);
    await page.screenshot({ path: path.join(sortie, `${ecran.nom}.png`), animations: 'allow', caret: 'hide' });
    return { nom: ecran.nom, adresse: ecran.adresse, visible: ligne(await motsVisibles(page)), erreurs };
  } finally {
    await contexte.close();
  }
}

const serveur = args.base ? { base: args.base, stop: () => undefined } : await startVite(Number(args.port ?? 5461), { timeoutMs: 90_000 });
const navigateur = await launchBrowser();
const fichierDesMots = path.join(sortie, 'mots.json');
const mots = fs.existsSync(fichierDesMots) ? JSON.parse(fs.readFileSync(fichierDesMots, 'utf8')) : {};
let rates = 0;
try {
  for (const ecran of ECRANS) {
    if (seuls && !seuls.includes(ecran.nom)) continue;
    const debut = Date.now();
    try {
      const { nom, adresse, visible, erreurs } = await photographier(ecran, { navigateur, base: serveur.base });
      mots[nom] = { adresse, visible };
      console.log(`${erreurs.length ? 'avec erreurs' : 'ok'}  ${nom}  ${Date.now() - debut} ms${erreurs.length ? `  ${erreurs.slice(0, 3).join(' || ')}` : ''}`);
    } catch (erreur) {
      rates += 1;
      console.log(`RATÉ  ${erreur.message}`);
    }
  }
} finally {
  await navigateur.close();
  serveur.stop();
}
fs.writeFileSync(fichierDesMots, `${JSON.stringify(mots, null, 2)}\n`);
process.exit(rates ? 1 : 0);

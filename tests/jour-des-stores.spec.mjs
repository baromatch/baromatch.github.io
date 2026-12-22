// Le jour des stores, d’un seul geste (generateur/appli.mjs, generateur/contenu/appli.json). Le jour où l’appli est sur
// les stores, on remplit marque.json (« appli » : « ouverte » à true et l’adresse de chaque store ouvert), on lance une
// seule commande, « npm run cadre », et, la même heure, chaque page écrite à la main, llms.txt et marque.json le disent,
// avec un lien en texte vers chaque store ouvert ; plus rien ne dit « bientôt » ni « en test ». Vérifié ici :
//  1. avec marque.json tel qu’il est (aujourd’hui : l’appli pas encore sur les stores), la commande ne change aucun
//     octet, et chaque texte d’appli.json est trouvé à sa place ;
//  2. sur une copie du site (jamais ce dépôt), l’appli ouverte avec deux adresses inventées : plus aucune phrase
//     d’avant, un lien en texte vers chaque store, des données structurées qui se lisent et reprennent la description
//     de marque.json ;
//  3. ouverte puis refermée, chaque fichier redevient ce qu’il était, à l’octet près ;
//  4. Google Play seul ouvert : seul Google Play est nommé (rien sur l’App Store, rien de daté) ; l’App Store seul : le
//     test Android continue ;
//  5. la page des testeurs Android, Google Play ouvert : plus de formulaire, un lien vers Google Play ;
//  et la commande refuse, sans rien écrire, une adresse de store mal collée ou une phrase retouchée dans une page sans
//  l’être dans appli.json.
// La commande est lancée comme le ferait une personne (node generateur/cadre.mjs), sur la copie (--racine).
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { fuites } from './outils/fuites.mjs';
import { pagesEcritesALaMain } from '../generateur/mesure.mjs';

const IPHONE = 'https://apps.apple.com/fr/app/id0000000000';
const ANDROID = 'https://play.google.com/store/apps/details?id=fr.exemple.baromatch';
const OUVERTE = { ouverte: true, android: ANDROID, iphone: IPHONE };
const SEULEMENT_ANDROID = { ouverte: true, android: ANDROID, iphone: '' };
const SEULEMENT_IPHONE = { ouverte: true, android: '', iphone: IPHONE };
const FERMEE = { ouverte: false, android: '', iphone: '' };
// Ce que dit marque.json dans ce dépôt (aujourd’hui : l’appli pas encore sur les stores ; le jour des stores, ouverte).
const OUVERTE_ICI = JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8')).appli.ouverte === true;
const COMMANDE = path.join(racine, 'generateur', 'cadre.mjs');
const ORGANISATION = 'https://baromatch.fr/#organisation';

// Ce que la commande réécrit : chaque page écrite à la main, llms.txt, marque.json, et le script de la tablée.
const FICHIERS = [...pagesEcritesALaMain(racine), 'llms.txt', 'marque.json', 'tablee.js'];
// Les pages qui disent où en est l’appli : l’appli ouverte, chacune a un lien en texte vers chaque store ouvert.
const AVEC_LES_LIENS = ['index.html', 'a-propos.html', 'presse.html', 'pour-les-bars.html', 'en/for-bars/index.html', '404.html', 'testeurs-android.html', 'trouver-un-bar-qui-diffuse-le-match.html'];
// Ce que disait l’appli pas encore ouverte. Le film, lui, finit sur « Bientôt sur Android, à Paris » : ce qu’il montre en
// texte (Presse) le cite tel quel, une fois, et la page dit que ses deux films datent d’avant l’ouverture.
const D_AVANT = [/bientôt/i, /\ben test\b/i, /arrive bientôt/i, /coming soon/i, /Préviens-moi quand Baromatch arrive/i];
// Et, hors des pages légales (qui disent encore, à raison, combien de temps la liste d’attente est gardée) : la liste
// d’attente, le lancement attendu, l’anglais d’avant.
const D_AVANT_HORS_DES_PAGES_LEGALES = [/\bsoon\b/i, /in testing/i, /au lancement\b/i, /liste d’attente/i];
const PAGES_LEGALES = ['cgu.html', 'confidentialite.html', 'mentions-legales.html', 'supprimer-mon-compte.html'];
const LE_FILM = '« Bientôt sur Android, à Paris »';

const lire = (dossier, fichier) => readFileSync(path.join(dossier, fichier), 'utf8');
const decoder = (texte) => texte.replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'');
const normaliser = (texte) => texte.replace(/[\s\u00a0\u202f]+/g, ' ').trim();
// Le texte que lit le visiteur : le corps, sans commentaires, scripts, styles ni dessins, puis les balises.
const visible = (html) => normaliser(decoder((html.split(/<body[^>]*>/)[1] ?? '')
  .replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')));
// La tête : le titre, les textes des aperçus et de la description, et les données structurées.
const tete = (html) => normaliser(decoder([
  ...[...html.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => m[1]),
  ...[...html.matchAll(/<meta (?:name|property)="(?:description|og:[a-z:]+|twitter:[a-z:]+)" content="([^"]*)"/g)].map((m) => m[1]),
  ...[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1].replace(/\\u00a0/gi, ' ')),
].join(' ')));
const donnees = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const noeuds = (valeur) => {
  if (Array.isArray(valeur)) return valeur.flatMap(noeuds);
  if (!valeur || typeof valeur !== 'object') return [];
  return [valeur, ...Object.values(valeur).flatMap(noeuds)];
};
// Les liens d’une page vers une adresse : leur texte (vide pour un lien sans texte, une image ou un dessin).
const liensVers = (html, adresse) => [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)]
  .filter(([, attributs]) => attributs.includes(`href="${adresse.replace(/&/g, '&amp;')}"`))
  .map(([, , contenu]) => (/<(?:img|svg|picture)\b/.test(contenu) ? '' : normaliser(decoder(contenu.replace(/<[^>]+>/g, '')))));

// Une copie du site (ce que la commande lit et écrit) dans un dossier à part ; jamais ce dépôt.
const dossiers = [];
test.afterAll(() => { for (const d of dossiers) rmSync(d, { recursive: true, force: true }); });
const copierLeSite = () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'jour-des-stores-'));
  dossiers.push(dossier);
  for (const fichier of FICHIERS) {
    mkdirSync(path.dirname(path.join(dossier, fichier)), { recursive: true });
    copyFileSync(path.join(racine, fichier), path.join(dossier, fichier));
  }
  return dossier;
};
const tout = (dossier) => Object.fromEntries(FICHIERS.map((f) => [f, lire(dossier, f)]));
// L’état de l’appli dans marque.json, réécrit à l’endroit seulement (le reste du fichier ne bouge pas).
const BLOC_APPLI = /"appli": \{[^{}]*\}/;
const poserLAppli = (dossier, appli) => {
  const texte = lire(dossier, 'marque.json');
  expect(texte.match(BLOC_APPLI), 'marque.json : le bloc « appli »').toHaveLength(1);
  const bloc = typeof appli === 'string' ? appli : `"appli": ${JSON.stringify(appli, null, 2).replace(/\n/g, '\n  ')}`;
  writeFileSync(path.join(dossier, 'marque.json'), texte.replace(BLOC_APPLI, bloc));
};
// « npm run cadre », sur la copie. Rend ce que la commande a écrit ; échoue avec son message d’erreur.
const lancer = (dossier, ...options) => {
  try {
    return execFileSync(process.execPath, [COMMANDE, `--racine=${dossier}`, ...options], { encoding: 'utf8', stdio: 'pipe' });
  } catch (erreur) {
    throw new Error(`${erreur.message}\n${erreur.stdout ?? ''}${erreur.stderr ?? ''}`);
  }
};
const ouvrir = (appli) => {
  const dossier = copierLeSite();
  const avant = tout(dossier);
  poserLAppli(dossier, appli);
  lancer(dossier);
  return { dossier, avant, apres: tout(dossier) };
};

// Ce qui reste d’avant dans un fichier ouvert : chaque motif trouvé, avec un peu de texte autour.
const restesDAvant = (fichier, contenu) => {
  let textes = [contenu];
  const restes = [];
  if (fichier.endsWith('.html')) {
    let corps = visible(contenu);
    if (fichier === 'presse.html') {
      if (corps.split(LE_FILM).length !== 2) restes.push(`${fichier} : le film n’est plus cité une fois, tel quel`);
      if (!corps.includes('Ils datent d’avant l’ouverture de l’appli.')) restes.push(`${fichier} : rien ne dit que les deux films datent d’avant l’ouverture`);
      corps = corps.replace(LE_FILM, '');
    }
    textes = [corps, tete(contenu)];
  } else if (fichier === 'marque.json') {
    textes = [JSON.parse(contenu).description];
  } else if (fichier.endsWith('.js')) {
    textes = [];
  }
  const motifs = PAGES_LEGALES.includes(fichier) ? D_AVANT : [...D_AVANT, ...D_AVANT_HORS_DES_PAGES_LEGALES];
  return [...restes, ...textes.flatMap((t) => motifs.map((motif) => t.match(new RegExp(`.{0,40}${motif.source}.{0,20}`, motif.flags))?.[0]).filter(Boolean))
    .map((reste) => `${fichier} : « ${reste} »`)];
};

// ---------- 1. Aujourd’hui ----------

test('1. avec marque.json tel qu’il est, la commande ne change aucun octet, et chaque texte d’appli.json est à sa place', () => {
  const marque = JSON.parse(lire(racine, 'marque.json'));
  const sortie = execFileSync(process.execPath, [COMMANDE, '--verifier'], { encoding: 'utf8' });
  expect(sortie).toContain(marque.appli.ouverte ? 'Les phrases de l’appli sont à jour (l’appli sur' : 'Les phrases de l’appli sont à jour (l’appli pas encore sur les stores).');
  expect(sortie).toContain('Le cadre de chaque page est à jour.');
  // Et sur une copie, la commande lancée pour de bon : aucun fichier ne change.
  const dossier = copierLeSite();
  const avant = tout(dossier);
  lancer(dossier);
  expect(FICHIERS.filter((f) => lire(dossier, f) !== avant[f]), 'des fichiers ont changé').toEqual([]);
  // Chaque texte nomme des fichiers qui existent, et chaque texte d’aujourd’hui (« fermee ») y est.
  const { phrases } = JSON.parse(lire(racine, 'generateur/contenu/appli.json'));
  expect(phrases.length).toBeGreaterThan(30);
  for (const p of phrases) for (const f of p.pages) expect(FICHIERS, `${p.nom} : ${f}`).toContain(f);
  if (!marque.appli.ouverte) {
    for (const p of phrases.filter((x) => !x.bloc)) {
      const ferme = [].concat(p.fermee).join('\n');
      const formes = [ferme, ferme.replace(/&nbsp;/g, '\\u00a0'), ferme.replace(/&nbsp;/g, ' ')];
      for (const f of p.pages) expect(formes.some((forme) => lire(racine, f).includes(forme)), `${f} : « ${p.nom} »`).toBe(true);
    }
  }
});

// ---------- 2. Ouverte, avec deux adresses inventées ----------

test('2. ouverte : plus rien d’avant, un lien en texte vers chaque store, des données structurées justes', () => {
  const { avant, apres } = ouvrir(OUVERTE);
  // Plus rien ne dit « bientôt », « en test », « coming soon », ni « Préviens-moi quand Baromatch arrive ».
  expect(FICHIERS.flatMap((f) => restesDAvant(f, apres[f]))).toEqual([]);
  // Ni la promesse au futur : l’appli ouverte, les fans trouvent un bar et y gardent leur place (22 décembre 2026).
  const auFutur = /\btrouver(?:a|ont)\b|\bgarder(?:a|ont)\b|réserve(?:nt)? pas encore|\bwill (?:find|hold)\b/i;
  for (const f of ['index.html', 'pour-les-bars.html', 'en/for-bars/index.html', 'presse.html']) {
    expect(visible(avant[f]).match(auFutur), `${f}, avant : la promesse est au futur`).not.toBeNull();
    expect(visible(apres[f]).match(auFutur)?.[0] ?? null, f).toBeNull();
  }
  // marque.json : la description dit les stores, et seulement elle a changé (l’état de l’appli mis à part).
  const marque = JSON.parse(apres['marque.json']);
  expect(marque.description).toMatch(/ À télécharger sur l’App Store et sur Google Play, d’abord à Paris\.$/);
  // Un lien en texte vers chaque store, sur chaque page qui dit où en est l’appli ; jamais un badge ni un logo.
  for (const f of AVEC_LES_LIENS) {
    // « Me prévenir » : la liste d’attente de l’appli (la boutique garde le sien, pour son ouverture à elle).
    expect(visible(apres[f]), f).not.toMatch(/Me prévenir/);
    for (const adresse of [IPHONE, ANDROID]) {
      const textes = liensVers(apres[f], adresse);
      expect(textes.length, `${f} : un lien vers ${adresse}`).toBeGreaterThan(0);
      for (const texte of textes) expect(texte, `${f} : le texte du lien vers ${adresse}`).toMatch(/^(?:sur|on) (?:l’App Store|the App Store|Google Play)$/i);
    }
  }
  expect(apres['llms.txt']).toContain(`[sur l’App Store](${IPHONE}) et [sur Google Play](${ANDROID})`);
  for (const f of FICHIERS.filter((x) => x.endsWith('.html'))) {
    expect(apres[f], f).not.toMatch(/(?:app-?store|google-?play)[\w-]*\.(?:svg|png|webp|jpe?g)/i);
    // Les données structurées se lisent, et la description de Baromatch est celle de marque.json.
    for (const noeud of noeuds(donnees(apres[f])).filter((n) => n['@id'] === ORGANISATION && 'description' in n)) {
      expect(noeud.description, f).toBe(marque.description);
    }
  }
  expect(noeuds(donnees(apres['index.html'])).filter((n) => n['@id'] === ORGANISATION && n.description)).toHaveLength(1);
  // L’accueil : la liste d’attente laisse la place aux liens des stores, l’action de la page, sans JavaScript ; les
  // anciens liens vers /#attente y mènent encore.
  const accueil = apres['index.html'];
  expect(accueil).not.toMatch(/<form\b/);
  expect(accueil).toContain('<div class="attente" id="attente">');
  // Un bouton par store, côte à côte, et non plus celui de la liste d’attente ; un seul en ambre à l’écran, celui du
  // store du visiteur (.magasins--ambre, styles.css : le test « un seul bouton ambre » plus bas).
  expect(accueil.match(/<div class="magasins magasins--ambre"><a class="capsule" href="[^"]+">Sur l’App Store<\/a><a class="capsule" href="[^"]+">Sur Google Play<\/a><\/div>/g)).toHaveLength(1);
  for (const f of ['404.html', 'testeurs-android.html']) expect(apres[f].match(/<div class="magasins magasins--ambre">/g), f).toHaveLength(1);
  expect(accueil.match(/class="[^"]*(?:capsule|attente__bouton)/g)).toHaveLength(2);
  const description = accueil.match(/<meta name="description" content="([^"]*)"/)[1];
  expect(description.length).toBeLessThanOrEqual(155);
  // Les adresses des stores ne ressemblent à rien d’interne à l’appli (tests/documents-publics.spec.mjs lit chaque
  // fichier publié) : ouverte, aucun fichier n’y trouve plus que fermée.
  const trouve = (fichier, contenu) => fuites(fichier, contenu).map((f) => f.replace(/ \(lignes [^)]*\)$/, ''));
  for (const f of FICHIERS) expect(trouve(f, apres[f]), f).toEqual(trouve(f, avant[f]));
  expect(fuites('marque.json', '"android": "https://play.google.com/store/apps/details?id=fr.baromatch.app"')).toEqual([]);
  // La tablée : sans l’appli sur Android, la fiche de Google Play.
  expect(apres['tablee.js']).toContain(`var SANS_L_APPLI = "${ANDROID}";`);
  expect(liensVers(apres['404.html'], '/#attente')).toEqual([]);
});

// ---------- 3. Dans un sens puis dans l’autre ----------

test('3. ouverte puis refermée : chaque fichier redevient ce qu’il était, à l’octet près', () => {
  // L’autre état que celui du dépôt : ouverte aujourd’hui ; refermée, le jour des stores.
  const { dossier, avant, apres } = ouvrir(OUVERTE_ICI ? FERMEE : OUVERTE);
  const changes = FICHIERS.filter((f) => apres[f] !== avant[f]);
  expect(changes, 'dans l’autre état, ces fichiers changent').toEqual(expect.arrayContaining([...AVEC_LES_LIENS, 'llms.txt', 'marque.json', 'tablee.js', 'boutique.html', 'comment-on-choisit-les-bars.html']));
  // Relancée, la commande ne change plus rien.
  lancer(dossier);
  expect(FICHIERS.filter((f) => lire(dossier, f) !== apres[f])).toEqual([]);
  // Puis Google Play seul, puis l’état du dépôt : chaque fichier comme avant, octet pour octet.
  poserLAppli(dossier, SEULEMENT_ANDROID);
  lancer(dossier);
  poserLAppli(dossier, avant['marque.json'].match(BLOC_APPLI)[0]);
  lancer(dossier);
  expect(FICHIERS.filter((f) => lire(dossier, f) !== avant[f])).toEqual([]);
});

// ---------- 4. Un seul store ----------

test('4. Google Play seul : seul Google Play est nommé, et rien de daté sur l’autre', () => {
  const { apres } = ouvrir(SEULEMENT_ANDROID);
  expect(FICHIERS.flatMap((f) => restesDAvant(f, apres[f]))).toEqual([]);
  const nommes = FICHIERS.filter((f) => /App Store|apps\.apple\.com/.test(f.endsWith('.json') ? JSON.parse(apres[f]).description : apres[f]));
  expect(nommes, 'l’App Store nommé').toEqual([]);
  for (const f of AVEC_LES_LIENS) expect(liensVers(apres[f], ANDROID).length, f).toBeGreaterThan(0);
  expect(JSON.parse(apres['marque.json']).description).toMatch(/ À télécharger sur Google Play, pour commencer à Paris\.$/);
});

test('4. l’App Store seul : seul l’App Store est nommé, et le test Android continue', () => {
  const { apres } = ouvrir(SEULEMENT_IPHONE);
  expect(FICHIERS.flatMap((f) => restesDAvant(f, apres[f]))).toEqual([]);
  expect(FICHIERS.filter((f) => (f.endsWith('.json') ? JSON.parse(apres[f]).description : apres[f]).includes('play.google.com'))).toEqual([]);
  for (const f of AVEC_LES_LIENS.filter((x) => x !== 'testeurs-android.html')) expect(liensVers(apres[f], IPHONE).length, f).toBeGreaterThan(0);
  // La page des testeurs garde son formulaire ; seule sa dernière ligne mène l’iPhone à l’App Store.
  expect(apres['testeurs-android.html']).toContain('<form class="inscription" id="inscription-testeur"');
  expect(liensVers(apres['testeurs-android.html'], IPHONE)).toEqual(['sur l’App Store']);
  expect(apres['tablee.js']).toContain('var SANS_L_APPLI = "https://baromatch.fr/testeurs-android.html";');
  expect(visible(apres['404.html'])).toContain('Tu as un téléphone Android ? Deviens testeur pour installer l’appli avant tout le monde.');
  expect(JSON.parse(apres['marque.json']).description).toMatch(/ À télécharger sur l’App Store, pour commencer à Paris\.$/);
  // L’accueil n’oublie pas les fans sur Android : le test continue, la page y mène, comme le pied de chaque page.
  expect(liensVers(apres['index.html'], '/testeurs-android.html')).toContain('Deviens testeur');
  expect(visible(apres['index.html'])).toContain('Elle commence à Paris. Tu as un téléphone Android ? Deviens testeur');
  for (const f of FICHIERS.filter((x) => x.endsWith('.html') && apres[x].includes('<footer'))) {
    expect(apres[f].split('<footer')[1], `${f} : le pied`).toContain('href="/testeurs-android.html"');
  }
  expect(visible(apres['a-propos.html'])).toContain('L’appli est ouverte au public sur iPhone. Télécharge-la, elle est gratuite.');
  expect(visible(apres['a-propos.html'])).toContain('Tu as un téléphone Android ? Deviens testeur');
});

// ---------- 5. La page des testeurs Android ----------

test('5. les testeurs Android, Google Play ouvert : plus de formulaire, un lien vers Google Play', () => {
  for (const appli of [OUVERTE, SEULEMENT_ANDROID]) {
    const { apres } = ouvrir(appli);
    const page = apres['testeurs-android.html'];
    // Le test est fini : aucun pied ne propose plus d’y entrer (celui des pages du générateur vient de la même fonction,
    // generateur/cadre.mjs). À propos ne le propose plus non plus, et ne redit pas « gratuite » ni « 18 ans ».
    for (const f of FICHIERS.filter((x) => x.endsWith('.html'))) {
      expect(apres[f].split('<footer')[1] ?? '', `${f} : le pied`).not.toContain('/testeurs-android.html');
    }
    const apropos = visible(apres['a-propos.html']);
    expect(apropos).not.toContain('Deviens testeur');
    expect(apropos.split('18 ans').length - 1, 'À propos : « 18 ans », une fois').toBe(1);
    expect(page).not.toMatch(/<form\b|<input\b|<button\b/);
    // Un seul grand titre, sur la scène, une ligne d’affiche par mot ; la maquette dit l’appli ouverte, et ne dit plus « version de test ».
    expect([...page.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())).toEqual(['Le test Android est fini']);
    expect(page.match(/<p class="maquette__version">([^<]*)<\/p>/g)).toEqual(['<p class="maquette__version">Ouverte au public</p>']);
    expect(visible(page)).not.toMatch(/version de test/i);
    expect(page).toContain('<title>Le test Android de Baromatch est fini</title>');
    expect(visible(page)).toContain('Le test fermé de Baromatch sur Google Play est fini : merci à chaque testeur.');
    expect(liensVers(page, ANDROID)).toEqual(['Sur Google Play']);
    // Ce que deviennent ses données reste dit, et aucune page ne renvoie plus à la liste d’attente.
    expect(page).toContain('<h2 id="tes-donnees">Tes données</h2>');
    expect(liensVers(page, '/#attente')).toEqual([]);
    const meta = page.match(/<meta name="description" content="([^"]*)"/)[1];
    expect(decoder(meta).length).toBeGreaterThanOrEqual(70);
    expect(decoder(meta).length).toBeLessThanOrEqual(155);
  }
});

// ---------- Un seul bouton ambre ----------

test('un seul bouton ambre : Google Play, l’App Store sur iPhone et iPad ; un store seul reste ambre', async ({ page }) => {
  // Les deux rangées que les textes ouverts écrivent (accueil, testeurs, tablée), avec la feuille du site.
  await page.setContent(`<!doctype html><html class="jour" lang="fr"><body>
<div class="magasins magasins--ambre"><a class="capsule" href="#iphone">Sur l’App Store</a><a class="capsule" href="#android">Sur Google Play</a></div>
<div class="magasins magasins--ambre"><a class="tablee__bouton" href="#iphone">Sur l’App Store</a></div>
</body></html>`);
  await page.addStyleTag({ path: path.join(racine, 'styles.css') });
  const ambre = await page.evaluate(() => {
    const essai = document.createElement('i');
    essai.style.color = getComputedStyle(document.documentElement).getPropertyValue('--ambre');
    document.body.append(essai);
    return getComputedStyle(essai).color;
  });
  const fonds = await page.locator('.magasins a').evaluateAll((liens) => liens.map((a) => getComputedStyle(a).backgroundColor));
  // Chromium n’est ni un iPhone ni un iPad : Google Play en ambre, l’App Store en verre ; seul, l’App Store en ambre.
  expect(fonds[0], 'l’App Store, à côté de Google Play').not.toBe(ambre);
  expect(fonds.slice(1), 'Google Play à côté de l’App Store, puis un store seul').toEqual([ambre, ambre]);
  // Sur iPhone et iPad, l’inverse : la règle que seuls leurs navigateurs lisent.
  const feuille = readFileSync(path.join(racine, 'styles.css'), 'utf8');
  expect(feuille).toContain('@supports (-webkit-touch-callout: none){\n.magasins--ambre > a:not(:last-child){ background: var(--ambre);');
  expect(feuille).toContain('.magasins--ambre > a:not(:first-child){ background: var(--verre-fort);');
});

// ---------- Ce que la commande refuse ----------

test('la commande refuse, sans rien écrire, une adresse mal collée, une appli ouverte sans store, une phrase retouchée', () => {
  for (const [appli, message] of [
    [{ ouverte: true, android: 'https://exemple.fr/baromatch', iphone: '' }, /« android » vaut « https:\/\/exemple\.fr\/baromatch »/],
    [{ ouverte: true, android: '', iphone: ANDROID }, /« iphone » vaut/],
    [{ ouverte: true, android: '', iphone: '' }, /aucune adresse de store n’est remplie/],
    [{ ouverte: 'true', android: ANDROID, iphone: '' }, /écris true ou false/],
  ]) {
    const dossier = copierLeSite();
    poserLAppli(dossier, appli);
    const avant = tout(dossier);
    expect(() => lancer(dossier), JSON.stringify(appli)).toThrow(message);
    expect(FICHIERS.filter((f) => lire(dossier, f) !== avant[f])).toEqual([]);
  }
  // Une phrase retouchée dans une page sans l’être dans appli.json : la commande dit laquelle, et n’écrit rien (la copie
  // part de l’appli pas encore ouverte).
  const dossier = copierLeSite();
  poserLAppli(dossier, FERMEE);
  lancer(dossier);
  writeFileSync(path.join(dossier, 'index.html'), lire(dossier, 'index.html').replace('Gratuite, en test sur iPhone et Android.</span></p>', 'Gratuite, bientôt sur iPhone et Android.</span></p>'));
  poserLAppli(dossier, OUVERTE);
  const avant = tout(dossier);
  expect(() => lancer(dossier)).toThrow(/index\.html : « l’accueil : l’état, sous l’action » est introuvable/);
  expect(FICHIERS.filter((f) => lire(dossier, f) !== avant[f])).toEqual([]);
});

// ---------- Les textes ouverts ----------

test('les textes ouverts : en « tu », sans « ! », l’espace insécable avant « : ? ; », ni date ni chiffre', () => {
  const { phrases } = JSON.parse(lire(racine, 'generateur/contenu/appli.json'));
  for (const p of phrases) {
    const ouverts = typeof p.ouverte === 'string' || Array.isArray(p.ouverte) ? [p.ouverte] : Object.values(p.ouverte);
    for (const texte of ouverts.map((t) => [].concat(t).join('\n'))) {
      const lu = texte.replace(/<[^>]+>/g, ' ').replace(/\{[^}]*\}/g, 'x');
      expect(lu, p.nom).not.toMatch(/!|\b(?:vous|votre|vos)\b|disponible|bientôt|soon|\b20\d\d\b/i);
      if (!/^(?:For bars|llms\.txt)/.test(p.nom) && !p.brut) expect(lu.match(/.{0,20} [:;?].{0,10}/g) ?? [], `${p.nom} : une espace ordinaire avant « : ? ; »`).toEqual([]);
    }
  }
});

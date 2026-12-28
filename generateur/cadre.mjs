// Le cadre de chaque page du site, d’une seule source : l’en-tête (la navigation « les matchs d’abord ») et le pied de
// page. Les pages du générateur le reçoivent de page() (gabarits.mjs) ; les pages écrites à la main, entre leurs repères
// (<!-- entete:debut --> … <!-- entete:fin -->, <!-- pied:debut --> … <!-- pied:fin -->), que « npm run cadre » (ce
// fichier, lancé seul) réécrit. tests/cadre.spec.mjs refuse une page dont l’en-tête ou le pied diffère de cette source.
// Les mots : contenu/cadre.json ; le logo : contenu/logo.svg (le nom, où le « m » est quelqu’un), contenu/tuile.svg (le dessin dans sa
// tuile, qui signe un badge et une story) et contenu/tampon.svg (le même, à une encre, sur le papier) ; les clubs, les
// compétitions et les villes du pied : les listes du générateur (suivre.json, clubs.json, villes.json), celles dont les
// pages existent toujours, chaque club avec son insigne de l’appli (insigne.mjs) ; l’état de l’appli : marque.json.
// L’en-tête : le logo, quatre entrées (« Ce soir » et « La semaine » en paire, « Pour les bars », « À propos »), sans
// chiffre ni script, la page où l’on est marquée (aria-current), puis « Préviens-moi » sur les pages qui le portent :
// un lien calme, marqué d’un point ambre, jamais une surface ambre (l’en-tête ne vole pas le héros de la page ; le seul
// bouton ambre plein d’une page est le sien).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ecrireLesObjets } from './accueil-objets.mjs';
import { appliquerLEtatDeLAppli, MAGASINS } from './appli.mjs';
import { DOSSIER_GENERATEUR, RACINE } from './contenu.mjs';
import { insigne } from './insigne.mjs';
import { pagesEcritesALaMain } from './mesure.mjs';
import { echapper as e } from './texte.mjs';
import { sousBockDeMarque } from './sous-bock.mjs';

const lire = (fichier) => readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', fichier), 'utf8');
const lireJson = (fichier) => JSON.parse(lire(fichier));
const sansNotes = (objet) => Object.entries(objet).filter(([cle]) => !cle.startsWith('_'));

// Un club du pied : son insigne de l’appli (insigne.mjs), à 24 px, sur la nuit du pied (le pied est de nuit sur
// chaque page, même au jour), décoratif : son nom est écrit à côté. Les identifiants de son dessin (la découpe de
// quelques clubs) prennent « pied- » devant : une page qui dessine le même club à une taille voisine (une liste, à
// 30 px) a les siens, et le pied reste le même sur chaque page (identifiantsUniques n’a rien à y renommer).
export const TAILLE_DES_INSIGNES_DU_PIED = 24;
export const insigneDuPied = (club) => insigne(club, { taille: TAILLE_DES_INSIGNES_DU_PIED, fond: 'night' })
  .replace(/ id="([^"]+)"/g, ' id="pied-$1"')
  .replace(/url\(#([^)]+)\)/g, 'url(#pied-$1)');

// Ce que le cadre lit, une fois : ses mots, les dessins du logo, et les listes du pied. Le cadre est celui du générateur
// (ses fichiers de contenu), quel que soit le site qu’il écrit.
export const lireLeCadre = () => {
  const suivre = lireJson('suivre.json');
  const noms = lireJson('clubs.json');
  return {
    textes: lireJson('cadre.json'),
    logo: lire('logo.svg').trim(),
    tuile: lire('tuile.svg').trim(),
    clubs: sansNotes(suivre.clubs).map(([cle]) => ({ cle, nom: noms[cle]?.court ?? cle })),
    // Une coupe qui ne joue que quelques semaines par an n’est pas au pied de chaque page (« horsDuPied ») : « La semaine » et le guide y mènent.
    competitions: sansNotes(suivre.competitions).filter(([, c]) => !c.horsDuPied).map(([nom, c]) => ({ cle: c.cle, nom })),
    villes: sansNotes(lireJson('villes.json')).map(([cle, v]) => ({ cle, nom: v.nom })),
    enAnglais: lireJson('en.json').competitions,
  };
};

// Un lien du cadre ; celui de la page où l’on est le dit (aria-current), et celui qui mène d’une page en anglais à une page
// en français aussi (hreflang="fr"). contenu : du HTML déjà échappé.
const lien = (href, contenu, chemin, classe = '', langue = 'fr') => `<a${classe ? ` class="${classe}"` : ''} href="${href}"${href === chemin ? ' aria-current="page"' : ''}${langue === 'en' && !href.startsWith('/en/') ? ' hreflang="fr"' : ''}>${contenu}</a>`;

// Les quatre portes du menu, la première paire puis les deux autres. Une page en anglais a les siennes : quatre pages en
// anglais (le jury, 22 décembre 2026 : un menu en français y fermait les portes à qui ne le lit pas).
const PORTES = {
  fr: (m) => [['/ce-soir/', m.ceSoir], ['/matchs/', m.semaine], ['/pour-les-bars.html', m.bars], ['/a-propos.html', m.aPropos]],
  en: (m) => [['/en/', m.matchs], ['/en/premier-league/', m.premierLeague], ['/en/champions-league/', m.championsLeague], ['/en/for-bars/', m.bars]],
};
const motsDuCadre = (cadre, langue) => (langue === 'en' ? cadre.textes.en : cadre.textes);

// L’en-tête. action : faux (« Pour les bars », les pages légales, la page introuvable, les affiches, les pages en
// anglais) ou vrai. cible : où mène « Préviens-moi » (la liste d’attente de l’accueil, ou celle de
// la page quand elle a la sienne). Dans le HTML, « Préviens-moi » vient avant le menu : au téléphone, il est en haut, à
// côté du logo, et le menu en dessous ; à l’ordinateur, styles.css le met au bout de la ligne. Une page en anglais a son
// en-tête en anglais : son logo mène à /en/, ses quatre portes à des pages en anglais.
export const entete = (cadre, { chemin = '', action = false, cible = '/#attente', langue = 'fr' } = {}) => {
  const mots = motsDuCadre(cadre, langue);
  const m = mots.menu;
  const [un, deux, trois, quatre] = PORTES[langue](m).map(([href, texte]) => `<li>${lien(href, e(texte), chemin, 'menu__lien', langue)}</li>`);
  return `<header class="entete page">
<a class="entete__logo" href="${langue === 'en' ? '/en/' : '/'}" aria-label="${e(mots.accueil)}">${cadre.logo}</a>${action ? `
<a class="entete__attente" href="${cible}">${e(cadre.textes.action)}<span class="visuellement-cache">${e(cadre.textes.actionSuite)}</span></a>` : ''}
<nav class="menu" aria-label="${e(m.nom)}">
<ul class="menu__liste">
<li class="menu__groupe">
<ul class="menu__matchs">
${un}
${deux}
</ul>
</li>
${trois}
${quatre}
</ul>
</nav>
</header>`;
};

// L’appli ouverte au public (marque.json) : chaque page dit « Réserve ta place dans l’appli » ; le cadre ne dit alors
// plus « Préviens-moi quand Baromatch arrive » (ni l’en-tête, ni le pied), en attendant les mots du propriétaire.
const appliOuverte = (marque) => Boolean(marque?.appli?.ouverte);
// Le jour où l’appli est sur Google Play, le test Android est fini : le pied ne propose plus d’y entrer (la page reste,
// elle dit que le test est fini).
const androidOuvert = (marque) => appliOuverte(marque) && typeof marque.appli.android === 'string' && marque.appli.android.trim() !== '';
// Les pages du générateur portent « Préviens-moi », sauf les affiches à imprimer et la feuille du patron (/affiche/),
// qui servent au patron d’un bar, et les pages en anglais (/en/), qui ont leur liste d’attente en anglais ; et aucune,
// l’appli ouverte.
export const pageDuGenerateurAvecLAction = (chemin, marque) => !chemin.includes('/affiche/') && !chemin.startsWith('/en/') && !appliOuverte(marque);
// Une page qui a sa propre liste d’attente (une ville) : « Préviens-moi » mène à elle, sur la page.
export const cibleDeLAction = (contenu) => (/<form\b[^>]*\bid="attente"/.test(contenu) ? '#attente' : '/#attente');

// La phrase de la marque, une phrase par ligne : « Ton match. Ton bar. Ce soir. » → trois lignes, dont aucune ne se coupe.
const phrases = (texte) => String(texte).match(/[^.!?]+[.!?]*/g)?.map((p) => p.trim()).filter(Boolean) ?? [];

// Les pages qui existent en anglais : le pied d’une page en anglais y mène, au lieu de leur jumelle en français.
const PAGES_EN_ANGLAIS = { 'premier-league': '/en/premier-league/', 'ligue-des-champions': '/en/champions-league/', paris: '/en/' };
// Le pied de page, de nuit. marque : marque.json (le contact, X, le slogan, l’état de l’appli). avecPresse : la page
// Presse existe. Sur une page en anglais, le même pied, ses mots en anglais, ses pages en anglais d’abord, sous la phrase
// qui dit que le reste du site est en français ; sur une page en français, à côté de X, le lien vers les pages en anglais (le jury,
// 22 décembre 2026 : un visiteur qui tape baromatch.fr n’apprenait jamais qu’elles existent).
// Écrit serré (une balise par ligne, sans retrait, sans classe que styles.css ne lit pas) : il est sur chaque page, et
// une page de plus de 43 800 octets compressés perd un aller-retour sur un téléphone lent (tests/pour-les-bars.spec.mjs).
// L’adresse passe à la ligne après « @ » (<wbr>), quand le texte est agrandi. La phrase de la marque est écrite une fois,
// en vrai texte (un <p> de trois <span>, une phrase par ligne), sur le sous-bock : le dessin du carton n’en porte aucune
// lettre, et il n’y a plus de ligne de phrase à côté. Les listes « Compétitions », « Villes » et « Baromatch » sont des
// plis (<details>) : fermés au téléphone, ouverts d’office à l’ordinateur (styles.css), au clavier comme à la main.
export const pied = (cadre, { marque, chemin = '', avecPresse = true, langue = 'fr' } = {}) => {
  const anglais = langue === 'en';
  const mots = motsDuCadre(cadre, langue);
  const t = mots.pied;
  const m = mots.menu;
  const a = (href, contenu, classe = '') => lien(href, contenu, chemin, classe, langue);
  const deuxPoints = anglais ? ':' : '\u00A0:';
  const liste = (liens) => `<ul>\n${liens.map(([href, texte]) => `<li>${a(href, e(texte))}</li>`).join('\n')}\n</ul>`;
  const colonne = (titre, contenu) => `<div>\n<h2>${e(titre)}</h2>\n${contenu}\n</div>`;
  const etat = t.etat[marque.appli?.ouverte ? 'ouverte' : 'fermee'];
  const x = marque.profils?.x;
  const clubs = `<ul class="pied__clubs">\n${cadre.clubs.map((c) => `<li>${a(`/matchs/club/${c.cle}/`, `${insigneDuPied(c)}${e(c.nom)}`, 'pied__club')}</li>`).join('\n')}\n</ul>`;
  // Un pli : fermé au téléphone (le pied tient sur un écran), ouvert d’office sur un grand écran (styles.css).
  const pli = (titre, contenu) => `<details class="pied__pli">\n<summary><h2>${e(titre)}</h2></summary>\n${contenu}\n</details>`;
  // Au bout de la ligne de X, où il reste de la place : le pied tient toujours sur un écran de téléphone.
  const enAnglais = anglais ? '' : `<a href="/en/" hreflang="en" lang="en">${e(t.langue)}</a>`;
  return `<footer class="pied page">${anglais ? `
<p class="pied__langue">${e(t.langue)}</p>` : ''}
<div class="pied__tete">
<div class="pied__signe">
<div class="pied__sb">
${sousBockDeMarque('sb-pied', { photo: true })}
<p class="pied__slogan">${phrases(mots.slogan ?? marque.slogan).map((phrase) => `<span>${e(phrase)}</span>`).join('')}</p>
</div>${etat ? `
<p class="pied__etat">${e(etat)}</p>` : ''}
</div>
<div class="pied__contact">
<ul>
${appliOuverte(marque) ? '' : `<li>${a(anglais ? '/en/#attente' : '/#attente', e(t.attente), 'pied__action')}</li>\n`}<li>${a(anglais ? '/en/for-bars/#proposer' : '/pour-les-bars.html#proposer', e(t.proposer), 'pied__action')}</li>
${androidOuvert(marque) ? '' : `<li>${a('/testeurs-android.html', e(t.testeur))}</li>\n`}</ul>
<p>${avecPresse ? a('/presse.html', e(t.contact)) : e(t.contact)}${deuxPoints} <a href="mailto:${e(marque.contact)}">${e(marque.contact).replace('@', '@<wbr>')}</a></p>${x || enAnglais ? `
<p>${x ? `<a href="${e(x)}" rel="me noopener">X${deuxPoints} @${e(x.replace(/\/+$/, '').split('/').pop())}</a>` : ''}${x && enAnglais ? ' ' : ''}${enAnglais}</p>` : ''}
</div>
</div>
<nav class="pied__plan" aria-label="${e(t.plan)}">
${colonne(t.matchs, liste(anglais ? [['/en/', t.paris], ['/en/premier-league/', m.premierLeague], ['/en/champions-league/', m.championsLeague]] : [['/ce-soir/', m.ceSoir], ['/matchs/', m.semaine], ['/agenda/', t.agenda]]))}
${colonne(t.clubs, clubs)}
${pli(t.competitions, liste(cadre.competitions.map((c) => [(anglais && PAGES_EN_ANGLAIS[c.cle]) || `/matchs/competition/${c.cle}/`, (anglais && cadre.enAnglais[c.nom]) || c.nom])))}
${pli(t.villes, liste([...cadre.villes.map((v) => [(anglais && PAGES_EN_ANGLAIS[v.cle]) || `/regarder-le-match/${v.cle}/`, v.nom]), ['/regarder-le-match/', t.toutesLesVilles]]))}
${pli(t.baromatch, liste([
    [anglais ? '/en/for-bars/' : '/pour-les-bars.html', m.bars],
    ['/a-propos.html', anglais ? t.aPropos : m.aPropos],
    ...(avecPresse ? [['/presse.html', t.presse]] : []),
    ['/comment-on-choisit-les-bars.html', t.choisir],
    ['/trouver-un-bar-qui-diffuse-le-match.html', t.guide],
    ['/boutique.html', t.boutique],
  ]))}
</nav>
<div class="pied__legal">
<nav aria-label="${e(t.legal)}">
${liste([['/mentions-legales.html', t.mentions], ['/cgu.html', t.cgu], ['/confidentialite.html', t.confidentialite], ['/supprimer-mon-compte.html', t.supprimer]])}
</nav>
<p>${e(t.droits)}</p>
</div>
</footer>`;
};

// ---------- Les pages écrites à la main ----------

// Chaque page écrite à la main, à son adresse, et si son en-tête porte « Préviens-moi » (décidé le 29 octobre : pas
// sur l’accueil, qui a le formulaire, ni sur « Pour les bars », dont l’action est « Proposer mon bar », ni sur les pages
// légales et la page introuvable). Une page écrite à la main qui n’est pas ici fait échouer « npm run cadre ».
export const PAGES_DU_CADRE = [
  { fichier: 'index.html', chemin: '/', action: true },
  { fichier: 'pour-les-bars.html', chemin: '/pour-les-bars.html', action: false },
  { fichier: 'mentions-legales.html', chemin: '/mentions-legales.html', action: false },
  { fichier: 'cgu.html', chemin: '/cgu.html', action: false },
  { fichier: 'confidentialite.html', chemin: '/confidentialite.html', action: false },
  { fichier: 'supprimer-mon-compte.html', chemin: '/supprimer-mon-compte.html', action: false },
  { fichier: '404.html', chemin: '/404.html', action: false },
  { fichier: 'a-propos.html', chemin: '/a-propos.html', action: true },
  { fichier: 'presse.html', chemin: '/presse.html', action: true },
  { fichier: 'comment-on-choisit-les-bars.html', chemin: '/comment-on-choisit-les-bars.html', action: true },
  { fichier: 'trouver-un-bar-qui-diffuse-le-match.html', chemin: '/trouver-un-bar-qui-diffuse-le-match.html', action: true },
  { fichier: 'testeurs-android.html', chemin: '/testeurs-android.html', action: true },
  { fichier: 'capitaines.html', chemin: '/capitaines.html', action: true },
  { fichier: 'boutique.html', chemin: '/boutique.html', action: true },
  // La page des bars en anglais, écrite à la main dans en/ (que le générateur écrit pour le reste) : l’en-tête et le pied en
  // anglais (langue: 'en', comme les pages en anglais du générateur).
  { fichier: 'en/for-bars/index.html', chemin: '/en/for-bars/', action: false, langue: 'en' },
];

export const REPERES_DU_CADRE = {
  entete: { debut: '<!-- entete:debut -->', fin: '<!-- entete:fin -->' },
  pied: { debut: '<!-- pied:debut -->', fin: '<!-- pied:fin -->' },
};

// Ce qui est entre les deux repères d’une page (une fois chacun), ou une erreur qui dit lequel manque.
const entre = (html, { debut, fin }) => {
  const i = html.indexOf(debut);
  const j = html.indexOf(fin);
  if (i < 0 || j < i || html.indexOf(debut, i + 1) >= 0 || html.indexOf(fin, j + 1) >= 0) throw new Error(`les repères ${debut} et ${fin}, une fois chacun et dans cet ordre, sont introuvables`);
  return { avant: html.slice(0, i + debut.length), dedans: html.slice(i + debut.length, j), apres: html.slice(j) };
};

// La page avec son cadre : l’en-tête et le pied écrits entre leurs repères, rien d’autre de changé. La cible de
// « Préviens-moi » se lit dans le reste de la page (hors de l’en-tête et du pied).
export const pageAvecLeCadre = (html, { chemin, action, langue = 'fr' }, { cadre = lireLeCadre(), marque, avecPresse = true } = {}) => {
  const haut = entre(html, REPERES_DU_CADRE.entete);
  const bas = entre(haut.apres, REPERES_DU_CADRE.pied);
  const reste = `${haut.avant}${bas.avant}${bas.apres}`;
  return `${haut.avant}\n${entete(cadre, { chemin, action: Boolean(action) && !appliOuverte(marque), cible: cibleDeLAction(reste), langue })}\n${bas.avant}\n${pied(cadre, { marque, chemin, avecPresse, langue })}\n${bas.apres}`;
};

// Réécrit le cadre de chaque page écrite à la main (toutes contrôlées avant d’en écrire une seule) ; verifier : n’écrit
// rien, et rend seulement les pages qui changeraient. Rend les fichiers changés (ou à changer).
export const ecrireLeCadre = ({ racine = RACINE, verifier = false } = {}) => {
  const marque = JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8'));
  const cadre = lireLeCadre();
  const connues = new Set(PAGES_DU_CADRE.map((p) => p.fichier));
  const oubliees = pagesEcritesALaMain(racine).filter((f) => !connues.has(f));
  if (oubliees.length) throw new Error(`Pages écrites à la main sans cadre (à ajouter à PAGES_DU_CADRE) : ${oubliees.join(', ')} ; rien n’est écrit`);
  const changees = [];
  const erreurs = [];
  for (const p of PAGES_DU_CADRE) {
    const fichier = path.join(racine, p.fichier);
    // Une copie du site sans la page des bars en anglais (les pages de en/ n’y sont pas) : rien à réécrire.
    if (!existsSync(fichier)) continue;
    const avant = readFileSync(fichier, 'utf8');
    try {
      const apres = pageAvecLeCadre(avant, p, { cadre, marque });
      if (apres !== avant) changees.push({ fichier: p.fichier, chemin: fichier, apres });
    } catch (erreur) {
      erreurs.push(`${p.fichier} : ${erreur.message}`);
    }
  }
  if (erreurs.length) throw new Error(`${erreurs.join('\n')}\nRien n’est écrit.`);
  if (!verifier) for (const c of changees) writeFileSync(c.chemin, c.apres);
  return changees.map((c) => c.fichier);
};

// « npm run cadre » : d’abord ce que les pages disent de l’appli (generateur/appli.mjs : leurs phrases, llms.txt, la
// description de marque.json), puis le cadre de chaque page ; les deux suivent marque.json, d’un seul geste.
// --verifier : n’écrit rien, et échoue si une page n’est plus à jour. --racine=‹dossier› : une copie du site plutôt que
// ce dépôt (tests/jour-des-stores.spec.mjs).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const options = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split(/=(.*)/s).slice(0, 2)));
  const verifier = 'verifier' in options;
  const racine = path.resolve(options.racine ?? RACINE);
  try {
    const { etat, changes } = appliquerLEtatDeLAppli({ racine, verifier });
    const changees = ecrireLeCadre({ racine, verifier });
    // Les objets de l’accueil (generateur/accueil-objets.mjs), entre leurs repères : comptés avec le cadre.
    changees.push(...ecrireLesObjets({ racine, verifier }).map((f) => `${f} (ses objets)`));
    const appli = etat.ouverte ? `l’appli ${MAGASINS.filter((m) => etat.liens[m.cle]).map((m) => `sur ${m.nom}`).join(' et ')}` : 'l’appli pas encore sur les stores';
    if (verifier && (changes.length || changees.length)) {
      if (changes.length) console.error(`Ces fichiers ne disent pas ce que dit marque.json (${appli}) : ${changes.join(', ')}. Lance « npm run cadre ».`);
      if (changees.length) console.error(`Le cadre de ces pages n’est plus celui de generateur/cadre.mjs : ${changees.join(', ')}. Lance « npm run cadre ».`);
      process.exitCode = 1;
    } else {
      console.log(changes.length ? `Phrases de l’appli réécrites (${appli}) : ${changes.join(', ')}` : `Les phrases de l’appli sont à jour (${appli}).`);
      console.log(changees.length ? `Cadre réécrit : ${changees.join(', ')}` : 'Le cadre de chaque page est à jour.');
    }
  } catch (erreur) {
    console.error(erreur.message);
    process.exitCode = 1;
  }
}

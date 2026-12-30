// Ce que le générateur garde d’un passage à l’autre, et ce qu’il a le droit d’écrire.
// L’état (regarder-le-match/etat.json) : pour chaque fichier écrit, son adresse, sa sorte, son match ou son bar, sa
// date, l’empreinte de son contenu, la date de son dernier vrai changement, et s’il est indexable ; pour un match ou
// un bar, ce qu’il faut pour refaire sa page quand il n’est plus dans les données (30 jours encore).
// Le plan du site (sitemap.xml) : chaque entrée qui n’est pas une page générée est gardée telle quelle ; les pages
// générées indexables y sont, avec la date de leur dernier vrai changement.
// La liste blanche : le générateur n’écrit et n’efface que dans matchs/, regarder-le-match/ et bar/ (des pages, des
// badges, les affiches qu’on partage : partage.jpg, la story de l’affiche de la semaine : matchs/affiche/story.png et story-apercu.png), et ne touche en dehors qu’à ce-soir/ (sa page et son affiche), à en/ (les pages en
// anglais, rien d’autre) et à sitemap.xml. Tout autre chemin est refusé, avant toute écriture. Les agendas
// (agenda.mjs) : agenda/ (sa page et l’agenda de chaque club) et le fichier d’agenda de chaque match, à côté de sa page
// (matchs/<match>/match.ics).
// L’état garde aussi la mémoire des évènements des agendas (evenements) : leur version et l’instant de leur dernier
// changement.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ORIGINE } from './jsonld.mjs';

export const FICHIER_ETAT = 'regarder-le-match/etat.json';
export const PLAN = 'sitemap.xml';
const DOSSIERS = ['matchs', 'regarder-le-match', 'bar', 'en'];
const PERMIS = /^(?:(?:matchs|regarder-le-match|bar)\/(?:[a-z0-9-]+\/)*(?:index\.html|badge\.svg|partage\.jpg)|ce-soir\/(?:index\.html|partage\.jpg)|matchs\/affiche\/story(?:-apercu)?\.png|matchs\/[a-z0-9-]+\/match\.ics|agenda\/(?:index\.html|partage\.jpg|[a-z0-9-]+\.ics)|en\/(?:[a-z0-9-]+\/)*index\.html)$/;

// L’image qu’on partage était partage.png jusqu’au 21 décembre 2026 : le générateur n’en écrit plus. Une ancienne reste tant que
// sa page est là (construire.mjs), puis il l’efface avec elle.
const ANCIEN = /^(?:(?:matchs|regarder-le-match|bar)\/(?:[a-z0-9-]+\/)+|ce-soir\/)partage\.png$/;

const sansRetour = (relatif) => !relatif.split('/').includes('..');
export const estPermis = (relatif) => relatif === PLAN || relatif === FICHIER_ETAT || (PERMIS.test(relatif) && sansRetour(relatif));
export const estEffacable = (relatif) => estPermis(relatif) || (ANCIEN.test(relatif) && sansRetour(relatif));

const exiger = (permis, relatif) => {
  if (!permis(relatif)) throw new Error(`Chemin refusé (hors de la liste blanche du générateur) : ${relatif}`);
};

// « /matchs/psg-ol-2026-10-25/ » → « matchs/psg-ol-2026-10-25/index.html ».
export const fichierDuChemin = (chemin) => `${chemin.replace(/^\//, '')}${chemin.endsWith('/') ? 'index.html' : ''}`;

export const empreinte = (texte) => createHash('sha256').update(texte).digest().subarray(0, 16).toString('base64url');
// La date d’une page, dans le plan du site, ne bouge que si ce qu’elle dit change : son titre, sa description et les mots de son contenu (un
// match, une heure, un report, un bar). Ni ses liens (un match prend sa page quinze jours avant), ni ses dessins, ni ses styles, ni ce qui ne vaut
// qu’un jour (« Rien au programme. », « Horaires relevés le lundi 28 décembre 2026. », la question à poser au comptoir : scene.mjs, SANS_EXTRAIT ;
// un tel bloc n’en contient jamais un autre de la même balise, tests/programme-en-mots.spec.mjs). Google ne se sert de cette date que si elle est
// toujours juste, et les autres moteurs ne sont prévenus que d’un vrai changement.
const DU_JOUR = /<(section|span|div)[^>]* data-nosnippet>[\s\S]*?<\/\1>/g;
const ceQuElleDit = (html) => `${html.match(/<title>[^<]*/)?.[0]} ${html.match(/<meta name="description" content="[^"]*/)?.[0]} ${html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(DU_JOUR, ' ')
  .replace(/<(script|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')}`.replace(/\s+/g, ' ');
export const empreinteDeLaPage = (html) => empreinte(ceQuElleDit(html));

// ---------- Lire et écrire, dans la liste blanche seulement ----------

const lireSiPresent = (fichier) => (existsSync(fichier) ? readFileSync(fichier, 'utf8') : null);
// Une copie de travail sous Windows peut avoir des fins de ligne CRLF : le même contenu n’est pas réécrit. Un agenda
// (.ics) s’écrit en CRLF : le même, octet pour octet, n’est pas réécrit non plus.
const memeContenu = (a, b) => a !== null && (a === b || a.replace(/\r\n/g, '\n') === b);
// Une image (des octets) : la même, octet pour octet.
const memesOctets = (fichier, octets) => existsSync(fichier) && readFileSync(fichier).equals(octets);

export const ecrireUnFichier = (sortie, relatif, contenu) => {
  exiger(estPermis, relatif);
  const fichier = path.join(sortie, relatif);
  if (Buffer.isBuffer(contenu) ? memesOctets(fichier, contenu) : memeContenu(lireSiPresent(fichier), contenu)) return false;
  mkdirSync(path.dirname(fichier), { recursive: true });
  writeFileSync(fichier, contenu);
  return true;
};

export const effacerUnFichier = (sortie, relatif) => {
  exiger(estEffacable, relatif);
  const fichier = path.join(sortie, relatif);
  if (!existsSync(fichier)) return;
  rmSync(fichier);
  // Les dossiers vidés (celui de la page, pas ceux de la liste blanche) disparaissent avec elle.
  let dossier = path.dirname(fichier);
  while (!DOSSIERS.some((d) => path.join(sortie, d) === dossier) && dossier.startsWith(sortie) && readdirSync(dossier).length === 0) {
    rmdirSync(dossier);
    dossier = path.dirname(dossier);
  }
};

// ---------- L’état ----------

// Pas d’état : le tout premier passage. Un état illisible (vide, abîmé, retouché à la main) arrête tout : jamais une
// remise à zéro silencieuse, qui oublierait les pages publiées et les adresses données aux bars.
export const lireLEtat = (sortie) => {
  const texte = lireSiPresent(path.join(sortie, FICHIER_ETAT));
  if (texte === null) return { pages: {} };
  let etat = null;
  try {
    etat = JSON.parse(texte);
  } catch {
    etat = null;
  }
  if (!etat || typeof etat !== 'object' || !etat.pages || typeof etat.pages !== 'object') {
    throw new Error(`${FICHIER_ETAT} est illisible (vide, abîmé ou retouché à la main) : rien n’est écrit, les pages en ligne restent comme elles sont. Remets la version précédente de ce fichier (l’historique du dépôt la garde), puis relance.`);
  }
  return etat;
};

// Ce que l’état garde des pages de matchs et de bars, pour les refaire quand ils ne sont plus dans les données.
export const anciensDe = (etat) => {
  const entrees = Object.values(etat.pages ?? {});
  return {
    matchs: entrees.filter((p) => p.type === 'match' && p.memoire).map((p) => ({ ...p.memoire, debut: Date.parse(p.memoire.debut) })),
    bars: entrees.filter((p) => p.type === 'bar' && p.memoire).map((p) => ({ ...p.memoire, slug: p.cle })),
    // Les clubs qui ont déjà leur page (clubs.mjs) : elle reste, même quand le club n’est plus dans les données.
    clubs: entrees.filter((p) => p.type === 'club' && p.memoire).map((p) => ({ ...p.memoire, cle: p.cle })),
    // La date du dernier match connu de chaque compétition, et les pages ouvertes à Google au passage précédent : un creux dans le programme ne
    // les ferme pas (suivre.mjs, dansLIndex).
    competitions: Object.fromEntries(entrees.filter((p) => p.type === 'competition' && p.memoire).map((p) => [p.cle, Date.parse(p.memoire.dernierMatch)])),
    ouvertes: new Set(Object.entries(etat.pages ?? {}).filter(([, p]) => p.indexable).map(([chemin]) => chemin)),
    // Les adresses de page déjà données à un bar (les anciens états ne les avaient que par leurs pages).
    adresses: {
      ...Object.fromEntries(entrees.filter((p) => p.type === 'bar' && p.memoire?.id).map((p) => [p.cle, p.memoire.id])),
      ...(etat.adresses ?? {}),
    },
  };
};

// gardees : les chemins dont la version précédente reste (une page refusée par le contrôle, refus.mjs), repris tels
// quels, ou { chemin, entree } avec l’entrée à écrire (la date depuis laquelle elle est gardée).
// adresses : les adresses de page données aux bars ({ adresse: identifiant }), gardées d’un passage à l’autre.
// Chaque page dit quels bars elle nomme (bars : leurs identifiants), et si elle est la page neutre (repli).
// evenements : la mémoire des évènements des agendas (agenda.mjs), gardée telle quelle.
// accueil : l’empreinte du bloc des matchs de la semaine de l’accueil et la date de son dernier vrai changement.
export const nouvelEtat = (precedent, fichiers, aujourdhui, gardees = [], adresses = {}, evenements = null, accueil = null) => {
  const pages = {};
  const tous = [...fichiers, ...gardees.map((g) => (typeof g === 'string' ? { chemin: g, garde: true } : { ...g, garde: true }))];
  for (const f of tous.sort((a, b) => a.chemin.localeCompare(b.chemin))) {
    const avant = precedent.pages?.[f.chemin];
    if (f.garde) {
      pages[f.chemin] = f.entree ?? avant;
      continue;
    }
    // Une affiche partagée porte l’empreinte de ce qui la dessine (ses calques et le rendu) : elle n’est refaite que si
    // son dessin change.
    const marque = f.empreinte ?? (f.chemin.endsWith('/') ? empreinteDeLaPage(f.contenu) : empreinte(f.contenu));
    pages[f.chemin] = {
      type: f.type,
      cle: f.cle,
      ...(f.date ? { date: f.date } : {}),
      empreinte: marque,
      change: avant?.empreinte === marque ? avant.change : aujourdhui,
      indexable: f.indexable,
      ...(f.chemin.endsWith('/') ? { bars: f.barsNommes ?? [] } : {}),
      ...(f.repli ? { repli: true } : {}),
      ...(f.horsPlan ? { horsPlan: true } : {}),
      ...(f.memoire ? { memoire: f.memoire } : {}),
    };
  }
  return {
    _lisezMoi: 'L’état du générateur des pages des matchs : il l’écrit à chaque passage, ne le modifie pas à la main. Pour chaque fichier, sa sorte, son match ou son bar, les bars qu’il nomme (leurs identifiants), l’empreinte de son contenu, la date de son dernier vrai changement (celle du plan du site) et s’il est indexable ; et l’adresse de page de chaque bar publié, qu’aucun autre ne reprend. Un bar qui n’est plus publié sort de ces adresses au passage suivant ; l’adresse de sa page reste seulement le temps de sa page « n’est plus sur Baromatch » (30 jours).',
    pages,
    adresses,
    ...(evenements ? { evenements } : {}),
    ...(accueil ? { accueil } : {}),
  };
};

export const texteDeLEtat = (etat) => `${JSON.stringify(etat, null, 1)}\n`;

// ---------- Le plan du site ----------

// La page des bars en anglais (/en/for-bars/) est écrite à la main : sa ligne n’est pas celle d’une page générée, le plan la garde.
const GENEREE = new RegExp(`<loc>${ORIGINE.replace(/\./g, '\\.')}/(?:matchs|regarder-le-match|bar|ce-soir|agenda|en(?!/for-bars/))/`);

export const nouveauPlan = (ancien, etat) => {
  const lignes = ancien.replace(/\r\n/g, '\n').split('\n');
  const fin = lignes.findIndex((l) => l.trim() === '</urlset>');
  if (fin === -1) throw new Error('sitemap.xml illisible : </urlset> introuvable, rien n’est écrit');
  // L’accueil est écrit à la main, mais son bloc des matchs de la semaine ne l’est pas : son « lastmod » ne reste pas en
  // arrière de la date du dernier vrai changement de ce bloc (etat.accueil), sans jamais reculer.
  const dateDeLAccueil = etat.accueil?.change;
  const pourLAccueil = (ligne) => (dateDeLAccueil && ligne.includes(`<loc>${ORIGINE}/</loc>`)
    ? ligne.replace(/<lastmod>([^<]*)<\/lastmod>/, (tout, date) => (date < dateDeLAccueil ? `<lastmod>${dateDeLAccueil}</lastmod>` : tout))
    : ligne);
  const gardees = lignes.slice(0, fin).filter((l) => !GENEREE.test(l)).map(pourLAccueil);
  const generees = Object.entries(etat.pages)
    .filter(([chemin, p]) => p.indexable && !p.horsPlan && chemin.endsWith('/'))
    .map(([chemin, p]) => `  <url><loc>${ORIGINE}${chemin}</loc><lastmod>${p.change}</lastmod></url>`);
  return `${[...gardees, ...generees, ...lignes.slice(fin)].join('\n').replace(/\n*$/, '')}\n`;
};

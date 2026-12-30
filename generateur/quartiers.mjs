// Les pages des arrondissements (/regarder-le-match/paris/11e/) : une par arrondissement des villes de
// contenu/quartiers.json (Paris, ses vingt arrondissements), faites des vraies données du passage :
// - les bars publiés de l’arrondissement (bars-publies.json : chacun avec son accord écrit), chacun avec sa carte ;
// - la semaine (les sept jours de Paris, comme /matchs/) : les soirées de ces bars, chacune avec son bar ; sans bar, le match de
//   ce soir, puis les prochains des clubs de la ville, comme sur sa page ; et toujours le lien vers la semaine entière ;
// - sans bar, la page le dit, sans rien inventer : aucun bar posé, aucun chiffre ; à la place où un bar aura son nom, ce qu’on demande au
//   téléphone pour voir le match du soir, ou le prochain (au-telephone.mjs, les mots de « Ce soir »), et que Baromatch s’en chargera ; la
//   liste d’attente de l’appli et la ligne des patrons ;
// - la scène : la pièce de l’arrondissement soulevée du plan, son numéro découpé dedans (ville-en-carton.mjs), le prochain
//   coup d’envoi avec le temps qui reste, et ses bars par leur nom, avec leur métro, comme sur la page d’un match (chezEux) ;
// - le papier de la scène (ses bars, ou ce qu’on demande au téléphone) : la pièce prend la place qu’il lui laisse, une station au nom long sur
//   deux lignes comprise. Le bouton tient dans l’écran, la ligne d’en dessous peut le quitter (arrondissement.css ; --plein : la hauteur où
//   la pièce est assez grande) ;
// - les vingt numéros, comme une page de calendrier : celui de la page entouré, ses vrais voisins à l’encre pleine, chacun vers
//   sa page, avec son nombre de bars quand il en a ; puis une ligne vers chaque voisin qui a des bars.
// L’index : à partir de BARS_POUR_L_INDEX bars publiés dans l’arrondissement (un seul bar, c’est sa fiche, pas un
// choix ; la page d’un match, elle, s’ouvre dès le premier : SEUILS, pages.mjs). En dessous, la page existe, utile au visiteur, en noindex, hors du plan
// du site : vingt pages qui ne diraient que « pas encore de bar » et la même semaine seraient presque identiques. Son
// titre ne dit « Bars foot » qu’avec un vrai bar. Le passage qui publie le deuxième bar d’un arrondissement l’ouvre à
// Google, sans rien changer à la main.
// Ce fichier n’écrit pas la page (pages.mjs la pose dans le cadre du site, comme celles des villes) : il dit son
// adresse, son titre, sa description, ses données structurées et son corps.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DESCRIPTION_MAX, DESCRIPTION_MIN, TITRE_MAX } from './bornes.mjs';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { DUREE_MATCH_MS, JOUR_MS } from './donnees.mjs';
import { listeDAttente } from './attente.mjs';
import { auTelephone } from './au-telephone.mjs';
import { carteDuBar, chezEux, commentCaMarche, fil, quand, SCRIPT_DES_PLACES, taPlace } from './gabarits.mjs';
import { heureDuJour, jourDeParis } from './heure.mjs';
import { cheminDeLaVille, cheminDuMatch, filDAriane, listeDesBars, pageWeb } from './jsonld.mjs';
import { dansLOrdre, enTete } from './ordre.mjs';
import { feuille, lieux, rangDuMatch, rangs, resteSurCarton, scene, sommaire, titreEnLignes } from './scene.mjs';
import { tableauPossible } from './tableau.mjs';
import { accorder, capitale, echapper as e, enumerer } from './texte.mjs';
import { pieceEnMain, voisinsDe } from './ville-en-carton.mjs';
import { enChapitre, FEUILLES_D_UN_ARRONDISSEMENT, lesProchains, lignesSansBar, motsDeLaVille, ouvrir, parMatch, pasJoue, prochainsDesClubs, rangDesSoirees, sansCouper, suiteDuMatch } from './villes.mjs';

export const TEXTES_QUARTIERS = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'quartiers.json'), 'utf8'));
// En dessous, la page d’un arrondissement est en noindex.
export const BARS_POUR_L_INDEX = 2;
// Quand aucun club de la ville ne joue : les premiers matchs à venir, tous sur la semaine (/matchs/).
export const MATCHS_MAX = 6;
// La semaine : sept jours de Paris à partir d’aujourd’hui, comme /matchs/.
const JOURS = 7;

// Le plan de Paris (contenu/plan-paris.json), pour le plan éteint d’une page de match.
const GEO_PARIS = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'plan-paris.json'), 'utf8'));
// Le plan, éteint, sous la ligne « pas encore de bar » d’une page de match : les vingt arrondissements, aucun cerné, chacun
// avec son nom (sans la Seine : son tracé sort du cadre du dessin) (blanc sur le gris du plan, 16 contre 1). Il s’allumera le jour où un bar annonce le match (plan.mjs). Le texte
// dit tout ce que le dessin montre : le dessin lui-même est caché aux lecteurs d’écran.
export const planEteint = (legende) => {
  const cellules = Object.values(GEO_PARIS.cells).map((d) => `<path d="${d}"/>`).join('');
  const noms = Object.entries(GEO_PARIS.labels).map(([k, [x, y]]) => `<text x="${x}" y="${y}">${k === '1' ? '1er' : `${k}e`}</text>`).join('');
  return `<figure class="reperage reperage--eteint"><svg viewBox="22 30 970 772" aria-hidden="true" focusable="false"><g class="reperage__paris">${cellules}</g><g class="reperage__noms">${noms}</g></svg><figcaption>${e(legende)}</figcaption></figure>`;
};

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
// « du PSG » (clubs.json), sans son « de » : « le PSG » ; « de l’OM », « l’OM ».
const sansDe = (de) => de.replace(/^du /, 'le ').replace(/^des /, 'les ').replace(/^(?:de |d’)/, '');

// « 1er », « 11e ».
export const nomDeLArrondissement = (numero) => (numero === 1 ? '1er' : `${numero}e`);
const reglageDe = (villeCle, t) => (Object.hasOwn(t.villes, villeCle) ? t.villes[villeCle] : null);
// L’adresse de la page d’un arrondissement, ou null (une ville sans pages d’arrondissement, un numéro hors de la ville).
export const cheminDeLArrondissement = (villeCle, numero, t = TEXTES_QUARTIERS) => {
  const reglage = reglageDe(villeCle, t);
  return reglage && Number.isInteger(numero) && numero >= 1 && numero <= reglage.nombre
    ? `/regarder-le-match/${villeCle}/${nomDeLArrondissement(numero)}/` : null;
};

// Le titre de la scène en deux lignes : la question, puis le lieu (« dans le 11e »), en très grand.
const lignesDuTitre = (titre) => { const [, haut, bas] = /^(.+) (dans le \S+)$/.exec(titre) ?? [null, titre]; return [haut, bas].filter(Boolean); };
// Le titre d’une page, avec « — Baromatch » quand il tient dans la longueur permise.
const avecLaMarque = (texte) => (`${texte} — Baromatch`.length <= TITRE_MAX ? `${texte} — Baromatch` : texte);
// La première description de 70 à 155 caractères ; sinon la dernière (le contrôle des pages vérifie ces bornes).
const premiere = (...candidats) => candidats.find((d) => d.length >= DESCRIPTION_MIN && d.length <= DESCRIPTION_MAX) ?? candidats.at(-1);

// Les bars publiés de chaque arrondissement d’une ville, par numéro, dans l’ordre de leur nom.
const barsParArrondissement = (donnees, villeCle) => {
  const parNumero = new Map();
  for (const bar of donnees.bars.filter((b) => b.ville.cle === villeCle && b.arrondissement)) {
    if (!parNumero.has(bar.arrondissement.numero)) parNumero.set(bar.arrondissement.numero, []);
    parNumero.get(bar.arrondissement.numero).push(bar);
  }
  for (const bars of parNumero.values()) bars.sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.id.localeCompare(b.id));
  return parNumero;
};

// Les bars d’une ville par arrondissement, et l’adresse de chaque arrondissement (la scène de Paris, villes.mjs) ; rien pour une
// ville sans pages d’arrondissement.
export const arrondissementsDe = ({ donnees, ville, t = TEXTES_QUARTIERS }) => (reglageDe(ville.cle, t)
  ? { parNumero: barsParArrondissement(donnees, ville.cle), adresseDuQuartier: (n) => cheminDeLArrondissement(ville.cle, n, t) } : {});

// Les arrondissements d’une ville, en grands numéros, comme une page de calendrier : chacun vers sa page, avec son nombre de bars
// quand il en a. Sur la page de la ville (courant null), le plan de la scène mène déjà aux mêmes pages, au clavier aussi : les
// numéros n’y ajoutent pas vingt arrêts de tabulation. Sur celle d’un arrondissement (courant), son numéro est entouré
// (aria-current ; en texte agrandi, l’anneau s’écarte du petit « e ») et ses vrais voisins sont à l’encre pleine ; une phrase les nomme, et une
// ligne mène à chacun de ceux qui ont des bars. null pour une ville sans pages d’arrondissement.
export const sectionDesArrondissements = ({ donnees, ville, courant = null, t = TEXTES_QUARTIERS }) => {
  const reglage = reglageDe(ville.cle, t);
  if (!reglage) return null;
  const parNumero = barsParArrondissement(donnees, ville.cle);
  const voisins = courant ? voisinsDe(courant) : [];
  const numeros = Array.from({ length: reglage.nombre }, (_, i) => i + 1).map((n) => {
    const nombre = parNumero.get(n)?.length ?? 0;
    const compteDesBars = nombre ? `<span class="regarder-arrondissements__compte"><span class="visuellement-cache"> · </span>${e(accorder(nombre, 'bar'))}</span>` : '';
    const classe = [nombre && 'est-allume', voisins.includes(n) && 'est-voisin'].filter(Boolean).join(' ');
    return `<li><a href="${cheminDeLArrondissement(ville.cle, n, t)}"${classe ? ` class="${classe}"` : ''}${n === courant ? ' aria-current="page"' : ''}${courant ? '' : ' tabindex="-1"'}>${n}<sup>${n === 1 ? 'er' : 'e'}</sup>${compteDesBars}</a></li>`;
  });
  const v = { ville: ville.nom, nombre: reglage.nombre, arr: nomDeLArrondissement(courant), voisins: enumerer(voisins.map((n) => `le ${nomDeLArrondissement(n)}`)), quartiers: enumerer(reglage.quartiers?.[courant] ?? []) };
  const aCote = voisins.filter((n) => parNumero.has(n)).map((n) => [cheminDeLArrondissement(ville.cle, n, t), remplir(t.barsDuVoisin, { bars: accorder(parNumero.get(n).length, 'bar'), arr: nomDeLArrondissement(n) }), t.aCote]);
  return `<section class="chap regarder-section" aria-labelledby="arrondissements">
<h2 id="arrondissements">${e(remplir(courant ? t.titreVoisins : t.titreArrondissements, v))}</h2>
${courant ? `<p class="chap__intro">${sansCouper(remplir(t.voisins, v))}</p>\n` : ''}<ol class="numeros regarder-arrondissements${courant ? ' numeros--voisins' : ''}">
${numeros.join('\n')}
</ol>${aCote.length ? `\n${sommaire(aCote)}` : ''}
</section>`;
};

// Le lien d’une page de bar vers la page de son arrondissement (« Les bars du 11e sur Baromatch »), ou rien.
export const lienVersLArrondissement = (bar, t = TEXTES_QUARTIERS) => {
  const chemin = bar.arrondissement ? cheminDeLArrondissement(bar.ville.cle, bar.arrondissement.numero, t) : null;
  return chemin ? `<p class="regarder-suite"><a href="${chemin}">${e(remplir(t.barsDuQuartier, { arr: nomDeLArrondissement(bar.arrondissement.numero) }))}</a></p>` : '';
};

// Les pages des arrondissements d’une ville (aucune pour une ville hors de quartiers.json). ville : { cle, nom } ;
// debut : les premières étapes du fil d’Ariane (l’accueil, les villes) ; aUnePage(match) : le match a sa page ; clubsAvecPage : les clubs
// (clubs.mjs) ; lienCeSoir : le nom du lien vers « Ce soir ».
export const pagesDesArrondissements = ({ donnees, contenu, ville, debut = [], aUnePage = () => false, clubsAvecPage = new Map(), lienCeSoir = contenu.textes.premiersBars.ceSoir, t = TEXTES_QUARTIERS }) => {
  const reglage = reglageDe(ville.cle, t);
  if (!reglage) return [];
  const { textes, marque } = contenu;
  const { maintenant } = donnees;
  const ouverte = Boolean(marque.appli?.ouverte);
  const clesAvecBars = new Set(donnees.bars.map((b) => b.ville.cle));
  const parNumero = barsParArrondissement(donnees, ville.cle);
  const enCoursOuAVenir = (m) => m.debut + DUREE_MATCH_MS > maintenant;
  const midi = Date.parse(`${jourDeParis(maintenant)}T12:00:00Z`);
  const jours = new Set(Array.from({ length: JOURS }, (_, i) => new Date(midi + i * JOUR_MS).toISOString().slice(0, 10)));
  const dansLaSemaine = (m) => enCoursOuAVenir(m) && jours.has(jourDeParis(m.debut));
  // Sans bar : le match de ce soir (dès 17 h, le plus attendu ; aucun si un club de la ville joue aujourd’hui, il est déjà en tête), puis ses clubs.
  const [aVenir] = lesProchains(donnees.matchs, maintenant);
  const desClubs = prochainsDesClubs(aVenir, { ville, clubs: contenu.clubs, clubsAvecPage });
  const duJour = (m) => m.heureConfirmee && !m.statut && jourDeParis(m.debut) === jourDeParis(maintenant);
  const ceSoir = desClubs.matchs.some(duJour) ? null : aVenir.filter((m) => duJour(m) && heureDuJour(m.debut) >= 17).toSorted(enTete)[0] ?? null;
  const aSuivre = desClubs.matchs.length ? [ceSoir, ...desClubs.matchs].filter(Boolean) : aVenir.slice(0, MATCHS_MAX);
  const titreASuivre = !desClubs.de.length ? t.titreSemaine : ceSoir ? remplir(t.titreCeSoirPuis, { clubs: desClubs.de.map((de) => sansDe(de).replace(/ /g, '\u00A0')).join(' et ') })
    : remplir(textes.ville.titreMatchsClubs, { de: desClubs.de.join(' et ') });
  const parHeure = (a, b) => dansLOrdre(a.match, b.match) || a.bar.nom.localeCompare(b.bar.nom, 'fr');

  return Array.from({ length: reglage.nombre }, (_, i) => i + 1).map((n) => {
    const arr = nomDeLArrondissement(n);
    const chemin = cheminDeLArrondissement(ville.cle, n, t);
    const bars = parNumero.get(n) ?? [];
    const plusieurs = bars.length > 1;
    const v = {
      arr, ville: ville.nom, bars: accorder(bars.length, 'bar'), diffuse: plusieurs ? 'diffusent' : 'diffuse',
      adresses: plusieurs ? 'leurs adresses' : 'son adresse', soirees: plusieurs ? 'leurs soirées' : 'ses soirées',
      qui: plusieurs ? 'qu’ils annoncent' : 'qu’il annonce',
    };
    const h1 = remplir(t.titre, v);
    const titrePage = avecLaMarque(bars.length ? remplir(t.titreAvecBars, v) : h1);
    const desc = bars.length ? premiere(remplir(t.description, v), remplir(t.descriptionCourte, v)) : remplir(t.descriptionSansBar, v);
    // La semaine : les soirées des bars de l’arrondissement ; sans bar, les premiers matchs à venir.
    const soirees = bars.flatMap((b) => b.soirees).filter((s) => dansLaSemaine(s.match)).filter(pasJoue(maintenant)).sort(parHeure);
    const etapes = [...debut, { nom: ville.nom, chemin: cheminDeLaVille(ville) }, { nom: arr, chemin }];
    const adresse = (m) => cheminDeLArrondissement(ville.cle, m, t);

    // Le prochain coup d’envoi, sur la scène : son match, son jour, et le temps qui reste (/decompte.js) ; la première ligne de la page. Sans bar,
    // c’est la phrase à dire qui le nomme ; son lien est la première ligne de la feuille.
    // Avec des bars, le prochain qu’ils annoncent, et aucun autre : la page ne laisse pas croire qu’ils en passent un qu’ils n’ont pas annoncé.
    const prochains = bars.length ? lesProchains(new Set(soirees.map((s) => s.match)), maintenant)[0] : aSuivre;
    const premier = prochains.find((m) => tableauPossible(m, { maintenant })) ?? null;
    // Ses bars, par leur nom : d’abord ceux qui passent les prochains matchs, puis les autres.
    const parLeurNom = [...new Set([...soirees.map((s) => s.bar), ...bars])].map((bar) => ({ bar }));
    // Leur nombre, et, quand c’est vrai de tous, qu’ils passent le match écrit au-dessus.
    const tousLePassent = premier && bars.every((b) => soirees.some((s) => s.bar === b && s.match === premier));
    const lesBars = bars.length ? chezEux(parLeurNom, textes, { titre: remplir(tousLePassent ? t.ilsLeDiffusent : plusieurs ? t.barsIciPluriel : t.barsIci, v), tous: remplir(t.tous, { arr, bars: '{bars}' }) }) : '';
    // Le temps qui reste, sur le sous-bock appuyé à la pièce. j7 : pour /decompte.js, une scène de match ; il l’imprime aussitôt, et dit
    // « Commencé » pendant le match.
    const lignePremier = premier ? `<p class="prochain">${aUnePage(premier) ? `<a href="${cheminDuMatch(premier)}">${e(nomCourt(premier))}</a>` : `<strong>${e(nomCourt(premier))}</strong>`} <span>${e(capitale(quand(premier).replace(/<\/?time[^>]*>/g, '').replace(' · ', ', ')))}, ${e(premier.competition)}</span></p>` : '';
    const aDire = !bars.length && premier ? auTelephone(premier, { textes, maintenant, surPlace: true }) : '';
    const pasEncore = bars.length ? '' : `${aDire && `${textes.ceSoir.scene.quelBar} `}${remplir(t.sansBar, v)}`;
    const enScene = scene({
      classe: `arrondissement${premier ? ' j7' : ''}`,
      dedans: `${titreEnLignes(lignesDuTitre(h1))}
<div class="objet">${pieceEnMain(n, { adresse, bars: (m) => parNumero.get(m)?.length ?? 0, appuye: premier ? resteSurCarton(premier) : '' })}</div>
${motsDeLaVille({ avant: aDire ? '' : lignePremier, phrase: textes.match.quoi, lesBars: lesBars || aDire, verite: pasEncore, promesse: aDire && t.bientot, etat: bars.length && !ouverte ? taPlace(textes, bars) : '', marque, textes, sansBar: !bars.length })}`,
    });

    // Ses bars, chacun son entrée ; sans bar, la page parle à qui en tient un (la scène a déjà dit qu’il n’y en a pas encore).
    const chapeau = capitale(remplir(soirees.length ? t.chapeauAvecBars : t.chapeauAvecBarsSansSoiree, v));
    const sectionBars = bars.length ? `<section class="chap regarder-section" aria-labelledby="titre-bars">
<h2 id="titre-bars">${e(remplir(t.titreBars, v))}</h2>
<p class="chap__intro">${e(chapeau)}</p>
${lieux([{ arrondissement: null, elements: bars }], (b, niveau) => carteDuBar(b, textes, { niveau, rue: true }), { niveau: 3 })}
</section>` : `<section class="chap regarder-section" aria-labelledby="titre-bars">
<h2 id="titre-bars">${e(remplir(t.titrePatron, v))}</h2>
<p class="regarder-vide">${e(textes.ville.soisLePremier)}</p>
${lignesSansBar(textes)}
</section>`;

    // Avec des bars, leurs soirées seulement (la semaine entière est sur /matchs/ : deux arrondissements indexables ne partagent pas la
    // même liste), celles qui ont commencé en dernier. Un match commencé n’est plus un prochain match : il est sur « Ce soir ».
    const lignes = bars.length
      ? parMatch(soirees, maintenant).map(([m, s]) => rangDesSoirees(m, s, { avecPage: aUnePage(m), textes, maintenant, lieu: () => '' }))
      : aSuivre.map((m) => rangDuMatch(m, { avecPage: aUnePage(m), suite: suiteDuMatch(m, textes, maintenant) }));
    const sectionSemaine = `<section class="chap regarder-section" aria-labelledby="titre-semaine">
<h2 id="titre-semaine">${e(bars.length ? remplir(t.titreSemaineAvecBars, v) : titreASuivre)}</h2>
${lignes.length ? rangs(lignes) : `<p class="chap__intro">${e(remplir(bars.length ? t.sansSoiree : t.sansMatch, v))}</p>`}
${sommaire([['/ce-soir/', lienCeSoir], ['/matchs/', t.tousLesMatchs], [cheminDeLaVille(ville), remplir(t.retour, v)]])}
</section>`;
    const attente = ouverte ? '' : enChapitre(listeDAttente({ cle: ville.cle, nom: ville.nom, textes, clesAvecBars, ouverte }));
    // Au téléphone : ce qui se joue, puis les bars (ou le patron, tant qu’il n’y en a pas), où l’on est, la liste d’attente. À
    // l’ordinateur, deux pages côte à côte : la liste d’attente va sous la plus courte (la hauteur de chacune, estimée en pixels).
    const autour = sectionDesArrondissements({ donnees, ville, courant: n, t });
    const hauteurDesSoirees = 330 + parMatch(soirees, maintenant).reduce((h, [, s]) => h + 80 + 47 * s.length, 0);
    const longue = hauteurDesSoirees > 860 + 75 * bars.length;
    const pages = !bars.length ? [[sectionSemaine], [autour, sectionBars], ...(attente ? [[attente]] : []), [enChapitre(commentCaMarche(textes, marque))]]
      : longue ? [[sectionSemaine], [sectionBars, autour, attente]] : [[sectionSemaine], [sectionBars, autour], [attente]];
    return {
      type: 'arrondissement', cle: `${ville.cle}-${n}`, date: null, chemin, indexable: bars.length >= BARS_POUR_L_INDEX, titre: titrePage, description: desc,
      barsNommes: bars.map((b) => b.id),
      // Son affiche : son morceau de Paris sous la lampe (partage.mjs) ; Paris seulement, la ville découpée dans le carton.
      ...(ville.cle === 'paris' ? { apercu: { sorte: 'arrondissement', numero: n, nom: arr, ville: { cle: ville.cle, nom: ville.nom }, bars } } : {}),
      jsonld: [
        pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc }),
        // Le fil lu seul (dans un résultat de recherche) : « Paris 11e », pas « 11e ».
        filDAriane([...etapes.slice(0, -1), { nom: `${ville.nom} ${arr}`, chemin }]),
        ...(bars.length ? [listeDesBars(remplir(t.titreBars, v), bars)] : []),
      ],
      piece: 'arrondissement', feuilles: FEUILLES_D_UN_ARRONDISSEMENT,
      // places.js : après le coup d’envoi, la phrase à dire au téléphone ne demande plus « à 20:30 ».
      scripts: enScene.includes(' data-jusqua="') ? [SCRIPT_DES_PLACES] : [],
      corps: `${enScene}
${feuille({
    pages: ouvrir(pages.map((p) => p.filter(Boolean).join('\n'))),
    fil: fil(etapes),
  })}`,
    };
  });
};

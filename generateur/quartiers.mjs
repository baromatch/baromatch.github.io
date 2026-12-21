// Les pages des arrondissements (/regarder-le-match/paris/11e/) : une par arrondissement des villes de
// contenu/quartiers.json (Paris, ses vingt arrondissements), faites des vraies données du passage :
// - les bars publiés de l’arrondissement (bars-publies.json : chacun avec son accord écrit), chacun avec sa carte ;
// - la semaine (les sept jours de Paris, comme /matchs/) : les soirées de ces bars, chacune avec son bar ; sans bar,
//   les premiers matchs à venir (MATCHS_MAX), chacun vers sa page ; et toujours le lien vers la semaine entière ;
// - sans bar, la page le dit, sans rien inventer : aucun bar posé, aucun chiffre, et l’invitation de toutes les pages
//   des matchs (la liste d’attente de l’appli, « Tu tiens un bar ? ») ; quand d’autres arrondissements ont des bars,
//   leurs pastilles le disent, juste en dessous ;
// - les vingt arrondissements en pastilles, chacun vers sa page, avec son nombre de bars quand il en a.
// L’index : à partir de BARS_POUR_L_INDEX bars publiés dans l’arrondissement (un seul bar, c’est sa fiche, pas un
// choix : la même règle que la page d’un match). En dessous, la page existe, utile au visiteur, en noindex, hors du plan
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
import { appel, carteDuBar, corpsEnDeuxColonnes, enAttenteDesBars, fil, insignesDuMatch, ligneDeListe, ligneDeMatch, quand, quoi, statutDuMatch, tuTiensUnBar } from './gabarits.mjs';
import { jourDeParis } from './heure.mjs';
import { ancreDeLaSoiree, cheminDeLaVille, cheminDuBar, cheminDuMatch, filDAriane, listeDesBars, pageWeb } from './jsonld.mjs';
import { tableau, tableauPossible } from './tableau.mjs';
import { accorder, capitale, echapper as e } from './texte.mjs';

export const TEXTES_QUARTIERS = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'quartiers.json'), 'utf8'));
// En dessous, la page d’un arrondissement est en noindex.
export const BARS_POUR_L_INDEX = 2;
// Les autres matchs de la semaine montrés sur la page, les premiers à venir : tous sont sur la semaine (/matchs/).
export const MATCHS_MAX = 6;
// La semaine : sept jours de Paris à partir d’aujourd’hui, comme /matchs/.
const JOURS = 7;

// Le repère de la page d’un arrondissement de Paris : sa place sur le plan de la ville (contenu/plan-paris.json), cernée de
// blanc, dans le panneau de nuit du coup d’envoi. Aucune lumière : sur ce site, une lumière est un bar qui annonce un match.
const GEO_PARIS = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'plan-paris.json'), 'utf8'));
const reperage = (n, arr, legende) => {
  const ici = GEO_PARIS.cells[n];
  const [x, y] = GEO_PARIS.labels[n] ?? [];
  if (!ici || x === undefined) return '';
  const autres = Object.entries(GEO_PARIS.cells).filter(([k]) => Number(k) !== n).map(([, d]) => `<path d="${d}"/>`).join('');
  return `<figure class="reperage"><svg viewBox="22 30 970 772" role="img" aria-label="${e(legende)}" focusable="false"><g class="reperage__paris">${autres}</g><path class="reperage__seine" d="${GEO_PARIS.seineExt}"/><path class="reperage__ici" d="${ici}"/><text class="reperage__nom" x="${x}" y="${y}">${e(arr)}</text></svg></figure>`;
};

// Le même plan, éteint, sous la ligne « pas encore de bar » d’une page de match : les vingt arrondissements, aucun cerné, chacun
// avec son nom (sans la Seine : son tracé sort du cadre du dessin) (blanc sur le gris du plan, 16 contre 1). Il s’allumera le jour où un bar annonce le match (plan.mjs). Le texte
// dit tout ce que le dessin montre : le dessin lui-même est caché aux lecteurs d’écran.
export const planEteint = (legende) => {
  const cellules = Object.values(GEO_PARIS.cells).map((d) => `<path d="${d}"/>`).join('');
  const noms = Object.entries(GEO_PARIS.labels).map(([k, [x, y]]) => `<text x="${x}" y="${y}">${k === '1' ? '1er' : `${k}e`}</text>`).join('');
  return `<figure class="reperage reperage--eteint"><svg viewBox="22 30 970 772" aria-hidden="true" focusable="false"><g class="reperage__paris">${cellules}</g><g class="reperage__noms">${noms}</g></svg><figcaption>${e(legende)}</figcaption></figure>`;
};

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;

// « 1er », « 11e ».
export const nomDeLArrondissement = (numero) => (numero === 1 ? '1er' : `${numero}e`);
const reglageDe = (villeCle, t) => (Object.hasOwn(t.villes, villeCle) ? t.villes[villeCle] : null);
// L’adresse de la page d’un arrondissement, ou null (une ville sans pages d’arrondissement, un numéro hors de la ville).
export const cheminDeLArrondissement = (villeCle, numero, t = TEXTES_QUARTIERS) => {
  const reglage = reglageDe(villeCle, t);
  return reglage && Number.isInteger(numero) && numero >= 1 && numero <= reglage.nombre
    ? `/regarder-le-match/${villeCle}/${nomDeLArrondissement(numero)}/` : null;
};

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

// Les arrondissements d’une ville en pastilles, chacun vers sa page, avec son nombre de bars quand il en a ; courant :
// le numéro de la page qui les montre (aria-current). Sur la page de la ville (courant null) et sur celle de chaque
// arrondissement. null pour une ville sans pages d’arrondissement.
export const sectionDesArrondissements = ({ donnees, ville, courant = null, t = TEXTES_QUARTIERS }) => {
  const reglage = reglageDe(ville.cle, t);
  if (!reglage) return null;
  const parNumero = barsParArrondissement(donnees, ville.cle);
  const pastilles = Array.from({ length: reglage.nombre }, (_, i) => i + 1).map((n) => {
    const nombre = parNumero.get(n)?.length ?? 0;
    const compte = nombre ? `<span class="regarder-arrondissements__compte"> · ${e(accorder(nombre, 'bar'))}</span>` : '';
    return `    <li><a href="${cheminDeLArrondissement(ville.cle, n, t)}"${n === courant ? ' aria-current="page"' : ''}>${e(nomDeLArrondissement(n))}${compte}</a></li>`;
  });
  return `<section class="regarder-section" aria-labelledby="arrondissements">
  <h2 id="arrondissements">${e(remplir(t.titreArrondissements, { ville: ville.nom }))}</h2>
  <ul class="regarder-arrondissements">
${pastilles.join('\n')}
  </ul>
</section>`;
};

// Le lien d’une page de bar vers la page de son arrondissement (« Les bars du 11e sur Baromatch »), ou rien.
export const lienVersLArrondissement = (bar, t = TEXTES_QUARTIERS) => {
  const chemin = bar.arrondissement ? cheminDeLArrondissement(bar.ville.cle, bar.arrondissement.numero, t) : null;
  return chemin ? `<p class="regarder-suite"><a href="${chemin}">${e(remplir(t.barsDuQuartier, { arr: nomDeLArrondissement(bar.arrondissement.numero) }))}</a></p>` : '';
};

// Les pages des arrondissements d’une ville (aucune pour une ville hors de quartiers.json). ville : { cle, nom } ;
// debut : les premières étapes du fil d’Ariane (l’accueil, les villes) ; aUnePage(match) : le match a sa page.
export const pagesDesArrondissements = ({ donnees, contenu, ville, debut = [], aUnePage = () => false, t = TEXTES_QUARTIERS }) => {
  const reglage = reglageDe(ville.cle, t);
  if (!reglage) return [];
  const { textes, marque } = contenu;
  const { maintenant } = donnees;
  const sansAucunBar = donnees.bars.length === 0;
  const parNumero = barsParArrondissement(donnees, ville.cle);
  const enCoursOuAVenir = (m) => m.debut + DUREE_MATCH_MS > maintenant;
  const midi = Date.parse(`${jourDeParis(maintenant)}T12:00:00Z`);
  const jours = new Set(Array.from({ length: JOURS }, (_, i) => new Date(midi + i * JOUR_MS).toISOString().slice(0, 10)));
  const dansLaSemaine = (m) => enCoursOuAVenir(m) && jours.has(jourDeParis(m.debut));
  const laSemaine = donnees.matchs.filter(dansLaSemaine).sort((a, b) => a.debut - b.debut || a.slug.localeCompare(b.slug));
  const parHeure = (a, b) => a.match.debut - b.match.debut || a.match.slug.localeCompare(b.match.slug) || a.bar.nom.localeCompare(b.bar.nom, 'fr');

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
    const soirees = bars.flatMap((b) => b.soirees).filter((s) => dansLaSemaine(s.match)).sort(parHeure);
    // Ce que la tête dit, toujours vrai : « Les arrondissements qui ont les leurs » seulement s’il y en a.
    const chapeau = bars.length
      ? capitale(remplir(soirees.length ? t.chapeauAvecBars : t.chapeauAvecBarsSansSoiree, v))
      : remplir(!sansAucunBar && parNumero.size ? t.chapeauSansBar : t.chapeauSansAucunBar, v);
    const etapes = [...debut, { nom: ville.nom, chemin: cheminDeLaVille(ville) }, { nom: arr, chemin }];

    // Les bars de l’arrondissement (sans aucun bar publié sur Baromatch, le bloc « Pas encore de bar » le dit à sa place).
    const sectionBars = sansAucunBar ? '' : `<section class="regarder-section" aria-labelledby="titre-bars">
  <h2 id="titre-bars">${e(remplir(t.titreBars, v))}</h2>
${bars.length ? `  <ul class="regarder-cartes">
    ${bars.map((b) => carteDuBar(b, textes, { niveau: 3 })).join('\n    ')}
  </ul>` : `  <p class="regarder-vide">${e(remplir(t.sansBar, v))}</p>
  ${tuTiensUnBar(textes)}`}
  ${appel(marque, textes, { sansBar: !bars.length, fermee: false })}
</section>\n`;

    // Avec des bars, leurs soirées seulement (la semaine entière est sur /matchs/ : deux arrondissements indexables ne
    // partagent pas la même liste) ; sans bar, les premiers matchs à venir.
    const autres = bars.length ? [] : laSemaine.slice(0, MATCHS_MAX);
    const ligneDeSoiree = (s) => `    ${ligneDeListe(e(nomCourt(s.match)), aUnePage(s.match) ? cheminDuMatch(s.match) : null,
      `${quand(s.match, { majuscule: true })} · ${e(s.match.competition)}${statutDuMatch(s.match, textes)} · <a href="${cheminDuBar(s.bar)}#${ancreDeLaSoiree(s.match)}">${e(s.bar.nom)}</a>`,
      insignesDuMatch(s.match))}`;
    const ligneDAutre = (m) => `    ${ligneDeMatch(m, { avecPage: aUnePage(m), suite: statutDuMatch(m, textes) })}`;
    // Le prochain coup d’envoi de la semaine est la carte de la tête (avec le plan de Paris, l’arrondissement cerné de blanc) ;
    // sans bar, la liste donne la suite. Le jour est écrit sans balise <time> : une virgule ne doit pas pouvoir passer seule
    // à la ligne après lui.
    const premier = laSemaine.find((m) => tableauPossible(m, { maintenant })) ?? null;
    const suivants = premier && !bars.length ? autres.filter((m) => m !== premier) : autres;
    const nomDuPremier = premier ? (aUnePage(premier) ? `<a href="${cheminDuMatch(premier)}">${e(nomCourt(premier))}</a>` : e(nomCourt(premier))) : '';
    const plan = ville.cle === 'paris' ? reperage(n, arr, remplir(t.reperage, v)) : '';
    const carte = premier
      ? tableau({ phrase: remplir(e(t.prochain), { match: nomDuPremier, quand: quand(premier).replace(/<\/?time[^>]*>/g, ''), competition: e(premier.competition) }), match: premier, objet: true, avant: plan, decompte: true })
      : (plan ? `  <div class="tableau panneau panneau--plan panneau--sans-heure">\n    ${plan}\n  </div>\n` : '');
    const listeDesAutres = suivants.length ? `  <ul class="regarder-matchs">\n${suivants.map(ligneDAutre).join('\n')}\n  </ul>` : '';
    const sectionSemaine = `<section class="regarder-section" aria-labelledby="titre-semaine">
  <h2 id="titre-semaine">${e(remplir(bars.length ? t.titreSemaineAvecBars : t.titreSemaine, v))}</h2>
${bars.length
    ? (soirees.length ? `  <ul class="regarder-matchs">\n${soirees.map(ligneDeSoiree).join('\n')}\n  </ul>` : `  <p>${e(remplir(t.sansSoiree, v))}</p>`)
    : listeDesAutres || `  <p>${e(t.sansMatch)}</p>`}
  <p class="regarder-suite"><a href="/matchs/">${e(t.tousLesMatchs)}</a></p>
</section>`;

    return {
      type: 'arrondissement', cle: `${ville.cle}-${n}`, date: null, chemin, indexable: bars.length >= BARS_POUR_L_INDEX, titre: titrePage, description: desc,
      barsNommes: bars.map((b) => b.id),
      // Son affiche : son morceau de Paris sous la lampe (partage.mjs) ; Paris seulement, la ville découpée dans le carton.
      ...(ville.cle === 'paris' ? { apercu: { sorte: 'arrondissement', numero: n, nom: arr, ville: { cle: ville.cle, nom: ville.nom }, bars } } : {}),
      jsonld: [
        pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc }),
        filDAriane(etapes),
        ...(bars.length ? [listeDesBars(remplir(t.titreBars, v), bars)] : []),
      ],
      corps: `${fil(etapes, { court: true })}
<header class="regarder-tete">
  <p class="regarder-surtitre">${e(ville.nom)}</p>
  <h1 class="regarder-titre">${e(h1)}</h1>
${quoi(textes.match, { ouverte: marque.appli?.ouverte, cible: '/#attente' })}  <p class="regarder-chapeau">${e(chapeau)}</p>
${carte}</header>
${corpsEnDeuxColonnes({ histoire: `${sansAucunBar ? `${enAttenteDesBars(marque, textes, { note: true, tete: true })}\n` : ''}${sectionBars}${sectionDesArrondissements({ donnees, ville, courant: n, t })}`.trimEnd(), liste: sectionSemaine })}
<p class="regarder-retour"><a href="${cheminDeLaVille(ville)}">${e(remplir(t.retour, v))}</a></p>`,
    };
  });
};

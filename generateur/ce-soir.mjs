// La page « Ce soir » (/ce-soir/), refaite à chaque passage : les matchs de ce soir à l’heure de Paris et, pour chacun,
// les vrais bars publiés qui le diffusent (les mêmes soirées que sur la page du match), avec leurs places seulement
// quand l’appli est ouverte et que les listes publiques les donnent.
// « Ce soir », c’est le jour de Paris du passage : ses matchs pas encore finis (un match se joue trois heures au plus,
// prolongations comprises, comme partout ailleurs sur le site), et un match de la veille qui se joue encore. Après
// minuit, la page passe au nouveau jour : l’Action passe juste après minuit à Paris (0 h 05, en heure d’été comme
// d’hiver), et qui la lit alors pense à la soirée qui vient ; un match de la veille qui se joue encore y reste
// (« Commencé le … »). Le jour est écrit en entier dans son titre et sous lui. Un match fini n’est plus listé.
// Indexable dès qu’un vrai bar publié est sur le site, même un soir où aucun ne diffuse de match : elle n’entre ni ne
// sort de l’index d’un soir à l’autre. Un soir sans bar, elle le dit, et montre les prochains soirs qu’un vrai bar a
// annoncés (le jour, le match, le nom du bar vers sa soirée). Sans aucun vrai bar sur le site, noindex. Elle montre
// toujours les matchs du jour et les suivants (vers leurs pages), les villes et la liste d’attente : jamais vide,
// jamais un faux bar, jamais un bar qu’elle n’a pas. Ses données structurées : la page, son fil d’Ariane et la liste
// des matchs qu’elle montre, chacun vers sa page ; les soirées (Event) restent sur les pages des matchs et des bars, où
// elles sont décrites. Comme une page de match, elle a le bloc « Partager » et son image d’aperçu (partage.mjs) : le jour
// écrit en entier, ses matchs, le vrai nombre de vrais bars.
import { DUREE_MATCH_MS, HEURE_MS, JOUR_MS } from './donnees.mjs';
import { heureDeParis, heureDuJour, jourDeParis, jourEnLettres } from './heure.mjs';
import { accorder, capitale, echapper as e, enumerer } from './texte.mjs';
import { adresseDe, ancreDeLaSoiree, cheminDuBar, cheminDuMatch, filDAriane, pageWeb } from './jsonld.mjs';
import { appel, appelSurPlace, carteDuBar, commentCaMarche, corpsEnDeuxColonnes, enAttenteDesBars, fil, insignesDuMatch, ligneDeListe, ligneDeMatch, page, quand, quoi, REPERE_DU_PARTAGE, SCRIPT_DES_PLACES, tuTiensUnBar } from './gabarits.mjs';
import { barsParVille, description, titre } from './pages.mjs';
import { carteDessinable, imageDeLaCarte, lignesDeLaCarte } from './partage.mjs';
import { FEUILLE_DU_PLAN, planDeParis } from './plan.mjs';
import { insigne, TAILLES } from './insigne.mjs';
import { COUP_D_ENVOI_DE_PARIS, quandOuTableau, tableauPossible } from './tableau.mjs';

// La vie d’une page « Ce soir » : l’écart le plus long entre deux passages qui refont les pages (celui des 3 heures,
// pages-des-matchs.yml).
export const DUREE_DE_VIE_MS = 3 * HEURE_MS;

export const CHEMIN_CE_SOIR = '/ce-soir/';
// Au moins un vrai bar publié sur le site : la page est indexable, ce soir comme les soirs sans bar.
export const BARS_POUR_CE_SOIR = 1;
// Les prochains matchs montrés sous ceux de ce soir.
export const PROCHAINS = 8;
// Un soir sans bar : les prochains soirs qu’un vrai bar a annoncés, et les bars nommés pour chaque match (au-delà, leur
// nombre, vers la page du match).
export const SOIRS_AU_BAR = 3;
export const BARS_PAR_SOIR = 5;
// La semaine en piles de disques : au plus ce nombre de disques par jour, puis « +n » vers la semaine.
export const DISQUES_PAR_JOUR = 3;

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
// « 2 bars à Paris, 1 bar à Lyon », en texte : chaque carte, dessous, dit déjà sa ville.
const compteParVille = (soirees) => {
  const villes = new Map();
  for (const s of soirees) villes.set(s.bar.ville.nom, (villes.get(s.bar.ville.nom) ?? 0) + 1);
  return [...villes].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).map(([ville, n]) => `${accorder(n, 'bar')} à ${ville}`).join(', ');
};

// Les places de chaque soirée, telles que les listes publiques les donnent (GET /bars/match-nights) : les places que
// l’appli peut encore donner, « complet », et si l’on peut réserver. Une valeur absente ou illisible reste absente :
// aucun nombre n’est deviné.
export const lireLesPlaces = (nuits = []) => new Map(nuits.filter((n) => n && n.id !== undefined && n.id !== null).map((n) => [String(n.id), {
  restantes: Number.isInteger(n.remainingPlatformSeats) && n.remainingPlatformSeats >= 0 ? n.remainingPlatformSeats : null,
  complet: n.isSoldOut === true,
  ouvertes: typeof n.reservationsOpen === 'boolean' ? n.reservationsOpen : null,
}]));

// La phrase des places d’une soirée, à l’heure du passage (la page vit trois heures), ou rien : l’appli fermée, le
// match commencé, une soirée que le bar a fermée, ou rien dans les listes.
const estComplete = (places) => Boolean(places && (places.complet || places.restantes === 0));
const phraseDesPlaces = (places, { heure, t }) => {
  if (!places) return '';
  if (estComplete(places)) return remplir(t.complet, { heure });
  if (places.restantes === null || places.ouvertes === false) return '';
  return remplir(places.restantes > 1 ? t.places : t.placesUne, { heure, n: places.restantes });
};

// Les places d’une soirée telles qu’une page les dit à l’heure de ce passage (« Ce soir » et la page d’un bar) : la phrase,
// et, tant qu’elle porte un nombre, l’heure où elle cesse d’être dite et ce qui la remplace (places.js). Rien : null.
export const placesEnMots = ({ nuits = [], maintenant, marque, textes }) => {
  const places = lireLesPlaces(nuits);
  const heure = heureDeParis(maintenant);
  // La phrase porte l’heure où la page cesse d’être vraie (le passage et ses trois heures de vie, DUREE_DE_VIE_MS) : une
  // page que le passage suivant n’a pas remplacée dit alors seulement que les places sont dans l’appli (places.js).
  const jusqua = new Date(maintenant + DUREE_DE_VIE_MS).toISOString();
  // Une soirée complète garde sa phrase : avec son heure, « plus de place » reste vrai, et la phrase sans nombre laisserait
  // croire qu’il en reste.
  return (s) => {
    const lues = places.get(s.id);
    const phrase = marque.appli?.ouverte && s.match.debut > maintenant ? phraseDesPlaces(lues, { heure, t: textes.ceSoir }) : '';
    if (!phrase) return null;
    return estComplete(lues) ? { phrase } : { phrase, jusqua, sinon: textes.places };
  };
};

const listeDesMatchs = (nom, matchs) => ({
  '@type': 'ItemList',
  name: nom,
  numberOfItems: matchs.length,
  itemListElement: matchs.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: nomCourt(m), url: adresseDe(cheminDuMatch(m)) })),
});

// pages : celles du passage (pour savoir quel match a sa page, et quelles villes en ont une) ; nuits : la liste brute
// des soirées, pour leurs places ; images : le rendu des images de partage est là (sinon, l’image générale du site).
export const fabriquerCeSoir = ({ donnees, contenu, cadre, avecPresse = false, pages = [], nuits = [], images = false }) => {
  const { maintenant } = donnees;
  const { textes, marque } = contenu;
  const t = textes.ceSoir;
  const chemin = CHEMIN_CE_SOIR;
  const aujourdhui = jourDeParis(maintenant);
  const moment = heureDuJour(maintenant) >= 17 ? t.soir : t.jour;
  const avecPage = new Set(pages.filter((p) => p.type === 'match').map((p) => p.chemin));
  const aUnePage = (m) => avecPage.has(cheminDuMatch(m));
  const commence = (m) => m.debut <= maintenant;
  const parDebut = (a, b) => a.debut - b.debut || a.slug.localeCompare(b.slug);

  // ---------- Ce soir, et la suite ----------
  const ceSoir = donnees.matchs
    .filter((m) => m.debut + DUREE_MATCH_MS > maintenant && (jourDeParis(m.debut) === aujourdhui || commence(m)))
    .sort(parDebut);
  // Un match reporté ou annulé reste listé, avec son statut, mais sans ses bars.
  const avecBars = ceSoir.filter((m) => !m.statut && m.soirees.length > 0);
  const autres = ceSoir.filter((m) => !avecBars.includes(m));
  const soirees = avecBars.flatMap((m) => m.soirees);
  const nombreDeBars = new Set(soirees.map((s) => s.bar.id)).size;
  const indexable = donnees.bars.length >= BARS_POUR_CE_SOIR;
  // Aucun bar publié sur Baromatch : la page le dit (enAttenteDesBars) juste sous les matchs de ce soir, qu’elle montre
  // d’abord ; son titre ne promet aucun bar (« Les matchs de ce soir »), et aucune ligne ne répète « Pas encore de bar ».
  const sansAucunBar = donnees.bars.length === 0;
  const titreDuSoir = sansAucunBar ? textes.premiersBars.ceSoir : t.titre;
  const fini = ceSoir.length === 0 && donnees.matchs.some((m) => jourDeParis(m.debut) === aujourdhui && !m.statut);
  const prochains = donnees.matchs.filter((m) => !ceSoir.includes(m) && m.debut > maintenant && !m.statut && aUnePage(m)).sort(parDebut).slice(0, PROCHAINS);
  // Les matchs à venir (après ce soir) qu’un vrai bar diffuse : la page ne parle de « bars qui les diffusent » qu’avec eux.
  const aVenirAvecBars = donnees.matchs.filter((m) => !ceSoir.includes(m) && m.debut > maintenant && !m.statut && m.soirees.length > 0).sort(parDebut);

  // ---------- Les morceaux ----------
  const lien = (m) => (aUnePage(m) ? `<a href="${cheminDuMatch(m)}">${e(nomCourt(m))}</a>` : e(nomCourt(m)));
  // L’heure du coup d’envoi ; « Commencé à 20:45 » une fois le match commencé (vrai à toute heure de lecture), avec le
  // jour s’il a commencé la veille.
  const coupDEnvoi = (m) => {
    const memeJour = jourDeParis(m.debut) === aujourdhui;
    const heure = quand(m, { heureSeule: memeJour, majuscule: !commence(m) });
    if (!commence(m)) return heure;
    return `${e(memeJour ? t.commenceA : t.commenceLe)} ${heure}`;
  };
  const placesDe = placesEnMots({ nuits, maintenant, marque, textes });

  const parLieu = (a, b) => a.bar.ville.nom.localeCompare(b.bar.ville.nom, 'fr')
    || (a.bar.arrondissement?.numero ?? 0) - (b.bar.arrondissement?.numero ?? 0) || a.bar.nom.localeCompare(b.bar.nom, 'fr');
  const blocDuMatch = (m) => `  <div class="regarder-soir">
    <h3 class="regarder-soir__match">${lien(m)}</h3>
    <p class="regarder-soir__quand">${coupDEnvoi(m)} · ${e(m.competition)} · ${e(compteParVille(m.soirees))}</p>
    <ul class="regarder-cartes">
      ${[...m.soirees].sort(parLieu).map((s) => carteDuBar(s.bar, textes, { soiree: s, niveau: 4, places: placesDe(s) })).join('\n      ')}
    </ul>
  </div>`;
  const ligneDuSoir = (m) => `    ${ligneDeListe(e(nomCourt(m)), aUnePage(m) ? cheminDuMatch(m) : null, `${coupDEnvoi(m)} · ${e(m.competition)}${m.statut
    ? ` · <strong>${e(textes.match[m.statut])}</strong>`
    : sansAucunBar ? '' : ` · <span class="regarder-compte">${e(textes.semaine.pasDeBar)}</span>`}`, insignesDuMatch(m))}`;

  // ---------- Les sections ----------
  const sectionDuSoir = avecBars.length
    ? `<section class="regarder-section" aria-labelledby="titre-bars">
  <h2 id="titre-bars">${e(moment.avecBars)}</h2>
${avecBars.map(blocDuMatch).join('\n')}
</section>${autres.length ? `
<section class="regarder-section" aria-labelledby="titre-autres">
  <h2 id="titre-autres">${e(moment.autres)}</h2>
  <ul class="regarder-matchs">
${autres.map(ligneDuSoir).join('\n')}
  </ul>
</section>` : ''}`
    : ceSoir.length
      ? `<section class="regarder-section" aria-labelledby="titre-matchs">
  <h2 id="titre-matchs">${e(sansAucunBar ? textes.premiersBars.auProgramme : moment.matchs)}</h2>
${ceSoir.some((m) => !m.statut) && !sansAucunBar ? `  <p class="regarder-vide">${e(moment.sansBar)}</p>
  ${tuTiensUnBar(textes)}
` : ''}  <ul class="regarder-matchs">
${ceSoir.map(ligneDuSoir).join('\n')}
  </ul>
</section>`
      : '';
  // Les prochains matchs, sous le titre de leur jour : la ligne ne donne que l’heure, comme sur la semaine.
  const joursProchains = [...new Set(prochains.map((m) => jourDeParis(m.debut)))];
  const sectionProchains = `<section class="regarder-section" aria-labelledby="titre-prochains">
  <h2 id="titre-prochains">${e(t.prochains)}</h2>
${prochains.length ? joursProchains.map((j) => `  <h3 class="regarder-jour">${e(capitale(jourEnLettres(Date.parse(`${j}T12:00:00Z`))))}</h3>
  <ul class="regarder-matchs">
${prochains.filter((m) => jourDeParis(m.debut) === j).map((m) => `    ${ligneDeMatch(m, { avecPage: true, heureSeule: true, suite: sansAucunBar ? '' : ` · <span class="regarder-compte">${m.soirees.length ? barsParVille(m.soirees) : e(textes.semaine.pasDeBar)}</span>` })}`).join('\n')}
  </ul>`).join('\n') : `  <p>${e(t.aucunProchain)}</p>`}
  <p class="regarder-suite"><a href="/matchs/">${e(textes.villes.voirLaSemaine)}</a></p>
</section>`;
  // Un soir sans bar : les prochains soirs qu’un vrai bar a annoncés, sous le titre de leur jour ; pour chaque match, les
  // bars qui le diffusent (vers leur soirée, sur leur page), dans l’ordre annoncé (ville, arrondissement, nom).
  const joursAuBar = avecBars.length ? [] : [...new Set(aVenirAvecBars.map((m) => jourDeParis(m.debut)))].slice(0, SOIRS_AU_BAR);
  const soirsAuBar = joursAuBar.flatMap((j) => aVenirAvecBars.filter((m) => jourDeParis(m.debut) === j));
  const nommeesDu = (m) => [...m.soirees].sort(parLieu).slice(0, BARS_PAR_SOIR);
  const lesBarsDu = (m) => {
    const nommees = nommeesDu(m);
    const reste = m.soirees.length - nommees.length;
    const autres = `et ${accorder(reste, 'autre bar', 'autres bars')}`;
    return `${nommees.map((s) => `<a href="${cheminDuBar(s.bar)}#${ancreDeLaSoiree(m)}">${e(s.bar.nom)}</a> (${e(s.bar.quartier)})`).join(', ')}${reste
      ? ` ${aUnePage(m) ? `<a href="${cheminDuMatch(m)}">${e(autres)}</a>` : e(autres)}` : ''}`;
  };
  const sectionSoirsAuBar = joursAuBar.length ? `<section class="regarder-section" aria-labelledby="titre-soirs">
  <h2 id="titre-soirs">${e(t.soirsAuBar)}</h2>
${joursAuBar.map((j) => `  <h3 class="regarder-jour">${e(capitale(jourEnLettres(Date.parse(`${j}T12:00:00Z`))))}</h3>
  <ul class="regarder-matchs">
${soirsAuBar.filter((m) => jourDeParis(m.debut) === j).map((m) => `    ${ligneDeMatch(m, { avecPage: aUnePage(m), heureSeule: true, suite: ` · ${lesBarsDu(m)}` })}`).join('\n')}
  </ul>`).join('\n')}
</section>\n` : '';
  // Les villes qui ont leur page : celles qui ont des vrais bars d’abord.
  const villes = pages.filter((p) => p.type === 'ville').map((p) => ({ chemin: p.chemin, nom: p.memoire?.nom ?? p.cle, bars: donnees.bars.filter((b) => b.ville.cle === p.cle).length }))
    .sort((a, b) => b.bars - a.bars || a.nom.localeCompare(b.nom, 'fr'));
  const sectionVilles = villes.length ? `<section class="regarder-section" aria-labelledby="titre-villes">
  <h2 id="titre-villes">${e(t.villes)}</h2>
  <p>${e(sansAucunBar ? textes.premiersBars.villesSuite : t.villesSuite)}</p>
  <ul class="regarder-matchs">
${villes.map((v) => `    ${ligneDeListe(e(remplir(textes.ville.titre, { ville: v.nom })), v.chemin, sansAucunBar ? '' : `<span class="regarder-compte">${e(v.bars ? accorder(v.bars, 'bar') : textes.villes.sansBar)}</span>`)}`).join('\n')}
  </ul>
</section>` : '';

  // La semaine en un coup d’œil : sept jours de Paris, une pile de disques par jour (le club qui reçoit, sinon l’autre), chaque
  // disque un lien vers la page de son match (44 px). Sans script. Un jour sans match qui a sa page : un point.
  const joursDeLaSemaine = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${aujourdhui}T12:00:00Z`) + i * JOUR_MS));
  const piles = joursDeLaSemaine.map((d) => {
    const jourIso = d.toISOString().slice(0, 10);
    const matchs = donnees.matchs.filter((m) => m.debut + DUREE_MATCH_MS > maintenant && jourDeParis(m.debut) === jourIso && !m.statut && aUnePage(m)).sort(parDebut);
    const disques = matchs.map((m) => ({ m, dessin: insigne(m.domicile, { taille: 30, fond: 'light' }) || insigne(m.exterieur, { taille: 30, fond: 'light' }) })).filter((x) => x.dessin);
    return { d, matchs, disques };
  });
  // Le jour sur deux lignes (« lun » puis « 21 »), sans le point de l’abréviation ; quand la colonne est trop étroite pour trois
  // lettres (le texte agrandi sur un petit écran : regarder-tete.css), la première seulement : sept noms ne se touchent jamais.
  const jourCourt = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'short' }).format(d).replace('.', '');
  const semaineEnDisques = piles.some((x) => x.disques.length) ? `<section class="regarder-section regarder-semaine" aria-labelledby="titre-semaine-disques">
  <h2 id="titre-semaine-disques">${e(t.semaine.titre)}</h2>
  <p class="regarder-semaine__aide">${e(t.semaine.aide)}</p>
  <ol class="regarder-semaine__jours">
${piles.map(({ d, matchs, disques }) => {
    const reste = matchs.length - Math.min(disques.length, DISQUES_PAR_JOUR);
    return `    <li class="regarder-semaine__jour"><ul class="regarder-semaine__pile">${disques.slice(0, DISQUES_PAR_JOUR).map(({ m, dessin }) => `<li><a href="${cheminDuMatch(m)}" aria-label="${e(`${nomCourt(m)}, ${jourEnLettres(m.debut)}, ${heureDeParis(m.debut)}`)}">${dessin}</a></li>`).join('')}${reste > 0 ? `<li><a class="regarder-semaine__plus" href="/matchs/" aria-label="${e(`${accorder(reste, 'match de plus', 'matchs de plus')}, ${jourEnLettres(d.getTime())}`)}">+${reste}</a></li>` : ''}</ul><span class="regarder-semaine__nom"><span class="visuellement-cache">${e(jourEnLettres(d.getTime()))}</span><span aria-hidden="true" class="regarder-semaine__court">${e(jourCourt(d))}</span><span aria-hidden="true" class="regarder-semaine__initiale">${e(jourCourt(d).charAt(0).toUpperCase())}</span><span aria-hidden="true" class="regarder-semaine__date">${d.getUTCDate()}</span></span></li>`;
  }).join('\n')}
  </ol>
</section>` : '';

  // ---------- La tête : le jour entier, dans le titre et la description ----------
  const jour = jourEnLettres(maintenant);
  const villesDesBars = [...new Set([...soirees].sort(parLieu).map((s) => s.bar.ville.nom))];
  // Des bars dans une seule ville : le titre la nomme, comme les fans cherchent (« où regarder le match ce soir à Paris »),
  // avec le jour quand il tient dans les 60 caractères.
  const dansLaVille = avecBars.length && villesDesBars.length === 1 ? ` à ${villesDesBars[0]}` : '';
  const titrePage = titre(
    ...(dansLaVille ? [`${titreDuSoir}${dansLaVille}, ${jour} — Baromatch`, `${titreDuSoir}${dansLaVille}, ${jour}`, `${titreDuSoir}${dansLaVille} — Baromatch`] : []),
    `${titreDuSoir}, ${jour} — Baromatch`, `${titreDuSoir}, ${jour}`,
  );
  // La description : le jour, puis ce que la page montre ce soir.
  const decrire = () => {
    const debut = `${capitale(jour)} : `;
    if (avecBars.length) {
      const diffusent = `${accorder(nombreDeBars, 'bar')} ${nombreDeBars > 1 ? 'diffusent' : 'diffuse'} un match ${moment.moment} sur Baromatch`;
      return description(
        `${debut}${diffusent}, ${enumerer(villesDesBars.map((v) => `à ${v}`))}. Les adresses et l’heure du coup d’envoi, à l’heure de Paris.`,
        `${debut}${diffusent}. Les adresses et l’heure du coup d’envoi.`,
      );
    }
    const matchs = `${debut}${accorder(ceSoir.length, 'match', 'matchs')} ${moment.moment}, à l’heure de Paris.`;
    // Pas encore de bar ce soir : d’abord ce que la page donne (les matchs, puis les prochains soirs au bar s’il y en a,
    // et les villes), ensuite le manque (21 décembre 2026 : l’aperçu d’un lien partagé commençait par lui).
    if (ceSoir.some((m) => !m.statut)) {
      return description(
        `${matchs.replace(/\.$/, '')}, puis ${joursAuBar.length ? 'les prochains soirs au bar' : 'les prochains matchs'} et les villes. Pas encore de bar pour ${ceSoir.length > 1 ? 'les' : 'le'} voir sur Baromatch.`,
        `${matchs} Pas encore de bar pour ${ceSoir.length > 1 ? 'les' : 'le'} voir sur Baromatch.`,
      );
    }
    // Tous les matchs de ce soir sont reportés ou annulés : la page ne dit pas « pas encore de bar ».
    // Les bars des prochains matchs, seulement s’il y en a.
    if (ceSoir.length) return description(`${matchs} ${aVenirAvecBars.length ? 'Les prochains matchs et les bars qui les diffusent sur Baromatch.' : 'Les prochains matchs et les villes, sur Baromatch.'}`);
    return description(`${debut}${fini ? 'les matchs de ce soir sont finis' : 'pas de match annoncé ce soir'}. ${aVenirAvecBars.length ? 'Les prochains, à l’heure de Paris, et les bars qui les diffusent sur Baromatch.' : 'Les prochains, à l’heure de Paris, et les villes, sur Baromatch.'}`);
  };
  const desc = decrire();
  const etapes = [{ nom: textes.fil.accueil, chemin: '/' }, { nom: t.fil, chemin }];
  // La liste des matchs que la page montre d’abord : ceux de ce soir, ou, sans eux, les prochains.
  const listes = ceSoir.length
    ? [listeDesMatchs(moment.matchs, ceSoir.filter(aUnePage))]
    : [listeDesMatchs(t.prochains, prochains)];

  // L’image de partage : tous les matchs de ce jour-là, finis ou pas (pas celui de la veille qui se joue encore après
  // minuit) : elle reste la même toute la journée, tant que les matchs et les bars du jour ne changent pas.
  const partage = { sorte: 'ce-soir', jour: maintenant, matchs: donnees.matchs.filter((m) => jourDeParis(m.debut) === aujourdhui).sort(parDebut) };
  // Une carte que les polices de l’image ne dessinent pas en entier (un match en cyrillique) : l’image générale du site.
  const lignes = lignesDeLaCarte(partage, undefined, textes);
  const carte = carteDessinable(lignes) ? lignes : null;
  const image = images && carte ? imageDeLaCarte(chemin, carte, { verre: cadre.verre, signature: images.signature }) : null;

  // Les bars que la page nomme (leurs cartes, et ceux des prochains soirs au bar), gardés dans l’état comme pour toute
  // page qui nomme des bars : refusée au passage où l’un d’eux est retiré, sa version précédente ne reste pas (refus.mjs).
  const barsNommes = [...new Set([...soirees, ...soirsAuBar.flatMap(nommeesDu)].map((s) => s.bar.id))].sort();
  const programme = ceSoir.filter((m) => !m.statut);
  const planDuSoir = programme.length && !sansAucunBar ? `${planDeParis({ matchs: programme, donnees, marque, chemin, maintenant, jour: moment.moment, guide: true, script: false, aUnePage, attente: '#attente' })}\n` : '';
  // L’appel des fans, une fois : tant que l’appli n’est pas ouverte, la liste d’attente sur place (appelSurPlace), dans
  // le bloc « Pas encore de bar » quand aucun bar n’est publié, sinon en bas de la page, à la place de l’appel.
  const fermee = !marque.appli?.ouverte;
  const appelDuBas = fermee
    ? (sansAucunBar ? '' : `${appelSurPlace(marque, textes, { bars: donnees.bars, niveau: 2 })}\n`)
    : `${appel(marque, textes, { sansBar: sansAucunBar })}\n`;
  // Le tableau : le premier match encore à venir à l'écriture de la page. Sa phrase le nomme (ses deux clubs, comme dans la liste)
  // et porte son heure sous la forme que le tableau cache à l'œil (« · 21:00 ») : les volets sont cachés aux lecteurs d'écran.
  // Aucun match à annoncer (tous commencés, reportés, à l'heure provisoire) : la ligne du jour, sur le papier.
  const premierAVenir = programme.find((m) => m.debut > maintenant && m.heureConfirmee);
  // Un soir sans match à annoncer : la carte du coup d’envoi est celle du prochain match qui a sa page, avec son jour
  // (« Demain · vendredi 16 octobre » le lendemain, le jour et la date sinon), vers sa page.
  const demain = new Date(Date.parse(`${aujourdhui}T12:00:00Z`) + JOUR_MS).toISOString().slice(0, 10);
  const prochainDeLaCarte = premierAVenir ? null : prochains.find((m) => tableauPossible(m, { maintenant })) ?? null;
  const jourDuProchain = prochainDeLaCarte
    ? (jourDeParis(prochainDeLaCarte.debut) === demain ? `${t.demain} · ${jourEnLettres(prochainDeLaCarte.debut)}` : capitale(jourEnLettres(prochainDeLaCarte.debut)))
    : '';
  // Le jour sur une ligne, le match et son heure sur la suivante : aucun « · » ne reste en bout de ligne (« Lundi 21 décembre · »).
  const phraseDeLaCarte = premierAVenir
    ? `${e(capitale(jourEnLettres(premierAVenir.debut)))}<br>${e(nomCourt(premierAVenir))} · ${heureDeParis(premierAVenir.debut)}`
    : prochainDeLaCarte ? `${jourDuProchain}<br><a href="${cheminDuMatch(prochainDeLaCarte)}">${e(nomCourt(prochainDeLaCarte))}</a> · ${heureDeParis(prochainDeLaCarte.debut)}` : '';
  const carteDuCoupDEnvoi = premierAVenir || prochainDeLaCarte
    ? quandOuTableau(phraseDeLaCarte, premierAVenir ?? prochainDeLaCarte, { maintenant, legende: COUP_D_ENVOI_DE_PARIS, objet: true, decompte: true })
    : '';
  // Sans match de ce soir à annoncer : le jour, sur le papier. Sans match ce soir, une ligne le dit, juste sous le titre.
  const jourSurLePapier = premierAVenir ? '' : `  <p class="regarder-quand">${e(capitale(jour))}</p>\n`;
  const ligneDuChapeau = ceSoir.length
    ? (sansAucunBar ? textes.premiersBars.ceSoirChapeau : avecBars.length ? t.chapeau : aVenirAvecBars.length ? t.chapeauProchainsSoirs : t.chapeauSansBar)
    : `${fini ? t.fini : t.rien}.`;
  const p = {
    type: 'ce-soir', cle: 'ce-soir', date: null, chemin, indexable, titre: titrePage, description: desc, partage, barsNommes,
    scripts: [...(soirees.some((s) => placesDe(s)?.jusqua) ? [SCRIPT_DES_PLACES] : [])],
    feuilles: planDuSoir ? [FEUILLE_DU_PLAN] : [],
    jsonld: [pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description: desc }), filDAriane(etapes), ...listes.filter((l) => l.numberOfItems > 0)],
    // %attente% : la liste d’attente de la page quand elle y est, sinon celle de l’accueil.
    corps: ((c) => c.replace('%attente%', c.includes('id="attente"') ? '#attente' : '/#attente'))(`${fil(etapes)}
<header class="regarder-tete">
  <h1 class="regarder-titre">${e(titreDuSoir)}</h1>
${jourSurLePapier}  <p class="regarder-chapeau">${e(ligneDuChapeau)}</p>
${quoi(textes.match, { ouverte: marque.appli?.ouverte })}${carteDuCoupDEnvoi}  ${REPERE_DU_PARTAGE}
</header>
${semaineEnDisques ? `${semaineEnDisques}\n` : ''}${corpsEnDeuxColonnes({
    histoire: `${planDuSoir}${sectionDuSoir}${sectionDuSoir ? '\n' : ''}${sectionSoirsAuBar}${sectionProchains}`.trimEnd(),
    liste: `${sansAucunBar ? enAttenteDesBars(marque, textes, { guide: true, bars: donnees.bars }) : appelDuBas.trimEnd()}\n${sectionVilles}`.trimEnd(),
  })}
${commentCaMarche(textes, marque)}`),
  };
  return { ...p, carte, ...(image ? { imageDePartage: image } : {}), contenu: page({ cadre, marque, avecPresse, ...p, image }) };
};

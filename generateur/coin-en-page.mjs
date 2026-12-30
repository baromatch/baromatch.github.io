// La page du coin de la rue, écrite : « La Premier League dans un bar à Paris », en français (fabriquerLeCoin, appelée par site.mjs) et en anglais
// (anglais.mjs, avec ses morceaux à elle). Ce qu’elle dit, et de quels matchs : coin.mjs.
// - Chaque match des jours proposés a son écran entier, à son adresse (« …/pubs-in-paris/#fulham-arsenal-2026-12-30 ») : son jour, son heure, son
//   affiche, où aller, quoi dire. Le premier est ouvert ; un autre s’ouvre quand on touche son affiche, plus bas (coin.css, :target). Rien à
//   charger, « Retour » revient, et un match s’envoie à un ami.
// - Sans bar, la plaque ouvre la carte du téléphone, et le papier donne la phrase à dire. Dès qu’un vrai bar publié passe le match, la plaque mène
//   à lui, et le papier dit son nom, son métro et la marche (gabarits.mjs, chezEux), sans autre réglage.
// - L’index : en anglais, comme la page des horaires, avec ou sans bar (suivre.mjs, dansLIndex) ; en français, avec un vrai bar de Paris : sans
//   lui, la phrase n’apprend rien à qui parle français. Aucun titre ne dit « où » sans un vrai bar.
import { classesDeLaLigne } from './ajuster.mjs';
import { lireLEtatDeLAppli, texteSelonLEtat, TEXTES_DE_L_APPLI } from './appli.mjs';
import { conseilsAuComptoir } from './au-comptoir.mjs';
import { CHEMINS_DU_COIN, leCoin, SCRIPT_DU_COIN, TEXTES_DU_COIN } from './coin.mjs';
import { morceauxDUneCompetition } from './competition.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { lumiereDuMatch } from './disque.mjs';
import { appelSurPlace, carteDuBar, chezEux, fil, leursSupporters, page, REPERE_DU_PARTAGE } from './gabarits.mjs';
import { enHaut } from './journee.mjs';
import { adresseDe, cheminDeLaVille, debutDe, filDAriane, listeDesBars, pageWeb } from './jsonld.mjs';
import { VOIX } from './langue.mjs';
import { grouperParLieu } from './pages.mjs';
import { afficheDeLaPage } from './partage.mjs';
import { chapitre, FEUILLE_COMMUNE, feuille, lieux, pageDeLaFeuille, SANS_EXTRAIT, scene, sommaire, surLesDeuxPages } from './scene.mjs';
import { CHEMIN_DU_GUIDE, cheminDeLaCompetition, dansLIndex, TEXTES_SUIVRE } from './suivre.mjs';
import { couleurVive } from './tableau.mjs';
import { capitale, echapper as e } from './texte.mjs';
import { titreJustifie } from './titre.mjs';

const NOM = 'Premier League';
const CLE = 'premier-league';
const FEUILLES_DU_COIN = [FEUILLE_COMMUNE, '/competition.css', '/coin.css'];
// Un simple lien, ouvert au toucher : rien n’en est chargé avant (comme tablee.js).
const LA_CARTE = 'https://www.google.com/maps/search/?api=1&query=';
// Les prochains matchs qu’un bar annonce, sur sa carte.
const SES_MATCHS = 3;

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const barsDe = (matchs) => [...new Map(matchs.flatMap((m) => m.soirees).map((s) => [s.bar.id, s.bar])).values()];
// Une ligne à la largeur de sa boîte (ajuster.mjs) ; mesure : le texte tel qu’il se dessine, s’il s’écrit autrement (la plaque, en capitales).
const aLaLargeur = (html, mesure) => `<span class="${classesDeLaLigne(mesure)}">${html}</span>`;

// L’encre du club le plus suivi, dans la phrase : le rouge ou le bleu de son maillot, assombris pour le papier (coin.css) ; un autre reste noir.
const encreDe = (club) => {
  const vive = club && couleurVive(club);
  if (!vive) return '';
  const [rouge, vert, bleu] = [1, 3, 5].map((i) => parseInt(vive.slice(i, i + 2), 16));
  return rouge > 1.5 * Math.max(vert, bleu) ? 'rouge' : bleu > 1.5 * rouge && bleu > vert ? 'bleu' : '';
};

// ---------- L’écran d’un match ----------

const laPlaque = (mots, adresse, reste = '') => `<a class="coin__plaque" href="${e(adresse)}"${reste}>${mots.map((mot) => aLaLargeur(e(mot), mot.toUpperCase())).join(' ')}</a>`;
const laPhrase = ({ dire, lignes, seLit, sens }, suivi, t) => {
  const encre = encreDe(suivi);
  const enCouleur = (ligne) => (encre ? e(ligne).replace(e(suivi.court), (nom) => `<em class="coin__${encre}">${nom}</em>`) : e(ligne));
  return `<div class="coin__bulle">
<p class="coin__puis">${e(t.puis)}${seLit ? ` <button class="coin__ecouter" type="button" data-dire="${e(dire)}" hidden>${e(t.ecouter)}</button>` : ''}</p>
<p class="coin__dire" lang="fr">${lignes.map((ligne) => aLaLargeur(enCouleur(ligne), ligne)).join(' ')}</p>${seLit ? `
<p class="coin__lu">${e(seLit).replace(/[^…]+$/, (jour) => ` <span>${jour.trim()}</span>`)}</p>
<p class="coin__sens">${e(sens)}</p>` : ''}
</div>`;
};
// La lumière de ses deux clubs (disque.mjs) : ses dégradés se nomment, à chaque écran les siens.
const saLumiere = (match, rang) => lumiereDuMatch(match).replace(/lum-/g, `lum-${rang}-`);
const unEcran = (ecran, { rang, jours, langue, t, textes, prevenir }) => {
  const { match, bars, phrase, autres } = ecran;
  const dAbord = rang === 0;
  const titre = titreJustifie([[t.nom, 'nom'], [ecran.titre, 'lieu']]);
  const plaque = bars.length ? laPlaque(ecran.plaque, '#titre-bars') : phrase ? laPlaque(ecran.plaque, `${LA_CARTE}${encodeURIComponent(t.surLaCarte)}`, ' rel="noopener noreferrer"') : '';
  const lesBars = bars.length ? chezEux(match.soirees, textes, { tous: remplir(t.tousLesBars, { n: bars.length }) }) : '';
  // La page d’un bar est en français : en anglais, son lien le dit.
  const papier = bars.length ? (langue === 'en' ? lesBars.replace(/<a (?=href="\/)/g, '<a hreflang="fr" ') : lesBars) : phrase ? laPhrase(phrase, ecran.suivi, t) : '';
  return `<article class="coin__vue${dAbord ? ' coin__vue--dAbord' : ''}"${match ? ` id="${match.slug}"` : ''}>
${match ? `${saLumiere(match, rang)}\n` : ''}${dAbord ? titre : titre.replace('<h1 ', '<p role="heading" aria-level="1" ').replace('</h1>', '</p>')}
<div class="coin__mots page">
${jours.length ? `<ul class="coin__jours">\n${jours.map((jour) => ({ ...jour, ici: jour.jour === ecran.jour })).map(({ id, nom, sous, ici }) => `<li><a href="#${id}"${ici ? ' aria-current="true"' : ''}>${enHaut(nom)} <small>${e(ici ? ecran.sous : sous)}</small></a></li>`).join('\n')}\n</ul>\n` : ''}<p class="coin__fait"><b>${e(ecran.heure)}</b> ${e(ecran.verite)}</p>
</div>
<div class="coin__rue">
<div class="coin__colonne">${match ? `<span class="coin__affiche j7">${afficheDuMatch(match, { jours: null, classe: 'belle--petite', langue })}</span><span class="coin__bandeau" lang="fr" aria-hidden="true">${e(ecran.colonne)}</span>` : ''}</div>
<div class="coin__mur">${[plaque, prevenir && `<a class="scene__bouton" href="#attente">${e(prevenir)}</a>`].filter(Boolean).join('\n')}</div>
</div>
${papier || autres ? `<div class="coin__mots page">\n${[papier, autres && `<p class="coin__suite"><a href="#${autres.id}"><span><b>${e(autres.combien)}</b> ${e(autres.clubs)}</span></a></p>`].filter(Boolean).join('\n')}\n</div>\n` : ''}</article>`;
};

// ---------- La page ----------

// matchs : ceux de la compétition, à venir ou en cours, chacun avec ses vraies soirées de Paris. suivis : les clubs, du plus suivi au moins suivi.
// textes : ceux du papier des bars. Les morceaux d’une langue : mots (sa compétition), etapes et leFil (le fil d’Ariane), carte(bar, niveau, suite),
// sousLesBars, attente, patron, liens ; prevenir : le bouton, vide quand l’appli est ouverte ; etat : ses magasins, une fois ouverte. Fermée, c’est
// le formulaire qui le dit, là où mène le bouton : au premier écran, « en test » fait douter du bar qu’on y nomme.
export const laPageDuCoin = ({ langue, matchs, maintenant, suivis, textes, mots, etapes, leFil, carte, sousLesBars = '', attente, patron, liens, prevenir, etat }) => {
  const t = TEXTES_DU_COIN[langue];
  const voix = VOIX[langue];
  const chemin = CHEMINS_DU_COIN[langue];
  const joues = matchs.filter((m) => !m.statut);
  // Un match commencé compte encore : son bar le passe, et la liste des horaires l’annonce tant qu’il se joue.
  const bars = barsDe(joues);
  const coin = leCoin(matchs, { maintenant, langue, suivis, auMoinsUnBar: bars.length > 0 });
  const { jours, ecrans } = coin;
  const aVoir = jours.flatMap((jour) => jour.matchs);
  const nomDe = (m) => `${m.domicile.court}${voix.entre}${m.exterieur.court}`;
  const quandDe = (m) => `${voix.jour(m.debut)}, ${m.heureConfirmee ? voix.heure(m.debut) : mots.journee.aConfirmer}`;

  const options = { jours, langue, t, textes, prevenir };
  // Ce qu’elle dit n’est vrai qu’aujourd’hui : toute la scène est hors de l’extrait d’un moteur. Sur la section même : un bloc du jour n’en
  // contient jamais un autre de la même balise (etat.mjs, DU_JOUR).
  const laScene = scene({
    classe: 'coin',
    dedans: `<div class="coin__vues">\n${(ecrans.length ? ecrans : [coin]).map((ecran, rang) => unEcran(ecran, { ...options, rang })).join('\n')}\n</div>${etat ? `
<div class="coin__mots page">\n<p class="scene__etat">${etat}</p>\n</div>` : ''}`,
  }).replace('>', `${SANS_EXTRAIT}>`);

  // Tous les matchs de ces jours, en affiches (competition.mjs) : chacune ouvre son écran, chaque jour a son adresse.
  const { enAffiches } = morceauxDUneCompetition({
    langue, t: mots, maintenant, suivis, avecPage: () => true, leClub: ({ court }) => court, statutDe: () => '', depuis: () => '', combienDeBars: (m) => barsDe([m]).length,
    barsDuMatch: (m) => `<span class="regarder-compte">${e(remplir(barsDe([m]).length > 1 ? t.bars : t.bar, { n: barsDe([m]).length }))}</span>`,
  });
  let i = 0;
  const lesAffiches = aVoir.length ? enAffiches(aVoir).replace(/ href="[^"]*\/([^/"]+)\/"/g, ' href="#$1"').replace(/<div class="journee">/g, () => `<div class="journee" id="${jours[i++].id}">`) : '';
  const lesMatchs = aVoir.length ? surLesDeuxPages(chapitre({ id: 'titre-matchs', titre: t.titreMatchs, intro: barsDe(aVoir).length ? t.introMatchsAvecBars : t.introMatchs, classe: bars.length ? '' : 'chap--ouvre', corps: lesAffiches })) : '';

  // Tous les vrais bars de Paris qui en passent un : leur métro, leurs matchs.
  const sesMatchs = (bar) => joues.filter((m) => m.soirees.some((s) => s.bar.id === bar.id)).slice(0, SES_MATCHS);
  const saCarte = (bar, niveau) => {
    const supporters = sesMatchs(bar).flatMap((m) => m.soirees).find((s) => s.bar.id === bar.id && s.supporters)?.supporters;
    return carte(bar, niveau, [
      supporters && `<p class="regarder-carte__qui">${e(leursSupporters(supporters, textes))}</p>`,
      ...sesMatchs(bar).map((m) => `<p class="regarder-carte__suite">${aVoir.includes(m) ? `<a href="#${m.slug}">${e(nomDe(m))}</a>` : e(nomDe(m))}, <time datetime="${debutDe(m)}">${e(quandDe(m))}</time></p>`),
    ].filter(Boolean).map((ligne) => `\n      ${ligne}`).join(''));
  };
  const lesBars = bars.length ? surLesDeuxPages(chapitre({
    id: 'titre-bars', titre: t.titreBars, classe: 'chap--ouvre',
    corps: `${grouperParLieu(bars, (bar) => bar).map(({ quartiers }) => lieux(quartiers, saCarte, { niveau: 3, langue })).join('\n')}\n${[sousLesBars, patron].filter(Boolean).join('\n')}`,
  })) : '';

  // Sur les deux pages du carnet : les conseils et l’inscription, dessous, se font face et finissent ensemble.
  const lesReponses = t.reponses ? surLesDeuxPages(chapitre({
    id: 'titre-reponses', titre: t.titreReponses, intro: t.introReponses,
    corps: `<dl class="coin__reponses">\n${[...t.reponses, t.aDemander].map(([dit, seLit, sens]) => `<div><dt lang="fr">${e(dit)}</dt>\n<dd><i>${e(seLit)}</i> ${e(sens)}</dd></div>`).join('\n')}\n</dl>`,
  })) : '';
  // Les conseils du comptoir (au-comptoir.mjs), sans la question : elle est au premier écran.
  const conseils = conseilsAuComptoir({ langue, t: mots.journee, maintenant, lesPlusSuivis: () => [] })({ matchs: aVoir, titre: t.titreConseils, sansBar: false, liens });

  const titre = bars.length ? t.titrePageAvecBars : t.titrePage;
  const titrePage = `${titre} — Baromatch`.length <= 60 ? `${titre} — Baromatch` : titre;
  const description = bars.length ? t.descriptionAvecBars : t.description;
  return {
    type: 'coin', cle: CLE, chemin, titre: titrePage, description, bars, joues, barsNommes: bars.map((bar) => bar.id), piece: 'coin', partage: true, feuilles: FEUILLES_DU_COIN, scripts: langue === 'en' ? [SCRIPT_DU_COIN] : [],
    jsonld: [
      pageWeb({ type: 'CollectionPage', chemin, titre: titrePage, description, ...(langue === 'en' ? { inLanguage: 'en' } : {}) }),
      filDAriane(etapes),
      ...(aVoir.length ? [{
        '@type': 'ItemList', name: capitale(`${t.nom} ${t.sansMatch}`), numberOfItems: aVoir.length,
        itemListElement: aVoir.map((m, n) => ({ '@type': 'ListItem', position: n + 1, name: nomDe(m), url: `${adresseDe(chemin)}#${m.slug}` })),
      }] : []),
      ...(bars.length ? [listeDesBars(t.titreBars, bars)] : []),
    ],
    corps: `${laScene}\n${feuille({
      fil: leFil,
      corps: [lesBars, lesMatchs, lesReponses, pageDeLaFeuille(conseils), pageDeLaFeuille([attente, bars.length ? '' : patron, REPERE_DU_PARTAGE].filter(Boolean).join('\n'))].filter(Boolean).join('\n'),
    })}`,
  };
};

// ---------- En français ----------

const ETAT_DE_L_APPLI = TEXTES_DE_L_APPLI.phrases.find((p) => p.nom === 'l’accueil : l’état, sous l’action');

// pages : celles du passage ; la liste des horaires (suivre.mjs) sait jusqu’à quand on connaît les matchs.
export const fabriquerLeCoin = ({ donnees, contenu, cadre, avecPresse = false, pages = [], anciens = {}, images = false }) => {
  const { marque, textes, villes = {} } = contenu;
  const mots = contenu.suivre ?? TEXTES_SUIVRE;
  const { maintenant } = donnees;
  const chemin = CHEMINS_DU_COIN.fr;
  const ouverte = Boolean(marque.appli?.ouverte);
  const matchs = donnees.matchs.filter((m) => m.competition === NOM).map((m) => ({ ...m, soirees: m.soirees.filter((s) => s.bar.ville.cle === 'paris') }));
  const etapes = [{ nom: textes.fil.accueil, chemin: '/' }, { nom: textes.fil.semaine, chemin: '/matchs/' }, { nom: NOM, chemin: cheminDeLaCompetition(CLE) }, { nom: TEXTES_DU_COIN.fr.fil, chemin }];
  const { bars, joues, ...laPage } = laPageDuCoin({
    langue: 'fr', matchs, maintenant, suivis: mots.journee.dAbord, textes, mots, etapes, leFil: fil(etapes), prevenir: ouverte ? '' : textes.match.prevenir,
    etat: ouverte ? texteSelonLEtat(ETAT_DE_L_APPLI, lireLEtatDeLAppli(marque), 'page').replace(/<\/p>$/, '') : '',
    carte: (bar, niveau, suite) => carteDuBar(bar, textes, { niveau, rue: true }).replace(/\n {4}<\/li>$/, `${suite}\n    </li>`),
    attente: appelSurPlace(marque, textes, { bars: donnees.bars, niveau: 2 }).replace('class="regarder-section regarder-attente"', 'class="chap regarder-section regarder-attente"'),
    patron: sommaire([['/pour-les-bars.html#proposer', textes.match.proposerMonBar, textes.match.tuTiensUnBar]]),
    liens: [[cheminDeLaCompetition(CLE), TEXTES_DU_COIN.fr.liste], [CHEMIN_DU_GUIDE, mots.guide], [cheminDeLaVille({ cle: 'paris' }), remplir(textes.ville.titre, { ville: villes.paris?.nom ?? 'Paris' })]],
  });
  const { dernierMatch } = pages.find((p) => p.chemin === cheminDeLaCompetition(CLE))?.memoire ?? {};
  const indexable = bars.length > 0 && dansLIndex({ joues: joues.filter((m) => m.debut > maintenant), dejaOuverte: anciens.ouvertes?.has(chemin), dernierMatch: Date.parse(dernierMatch), maintenant });
  const { carte = null, image = null } = indexable ? afficheDeLaPage(chemin, { sorte: 'competition', nom: NOM, matchs: joues, maintenant }, { images, textes }) : {};
  return { ...laPage, date: null, indexable, carte, ...(image ? { imageDePartage: image } : {}), contenu: page({ cadre, marque, avecPresse, ...laPage, indexable, image }) };
};

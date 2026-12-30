// Le HTML des pages générées : la tête (titre, description, adresse canonique, aperçus, données structurées, politique
// de sécurité), l’en-tête et le pied de page du site, et le corps de chaque sorte de page. Tout est dans le HTML,
// lisible par un robot qui n’exécute rien ; seul le bloc « Partager » (partage.mjs) charge un fichier du site,
// partage.js, qui l’enrichit sans rien changer au reste ; la page « Ce soir », quand elle dit des places, charge
// places.js, qui remplace leur nombre par une phrase sans nombre une fois la page périmée ; et la mesure d’audience,
// quand marque.json l’active, charge /mesure.js (mesure.mjs). Chaque texte venu des données est échappé.
import { readFileSync } from 'node:fs';
import { listeDAttenteDeParis } from './attente.mjs';
import { cibleDeLAction, entete, pageDuGenerateurAvecLAction, pied } from './cadre.mjs';
import { deDuNom } from './clubs.mjs';
import { accorder, capitale, echapper as e, insecables } from './texte.mjs';
import { jourEnLettres, quandEnLettres, heureDeParis, heureDuJour } from './heure.mjs';
import { adresseDe, ancreDeLaSoiree, blocJsonLd, cheminDuBar, cheminDuMatch, cheminDeLaVille, debutDe, IMAGE } from './jsonld.mjs';
import { FEUILLE_DES_ENCRES, plancheDesTrames } from './deux-encres.mjs';
import { COULEUR_DU_CARTON, FEUILLES_DU_CARTON } from './scene.mjs';
import { allegerLesTraces } from './traces.mjs';
import { baliseDeLaMesure, lireLaMesure, politiqueAvecLaMesure } from './mesure.mjs';
import { blocPartager, lienPourEnvoyer, SCRIPT_DU_PARTAGE } from './partage.mjs';
import { identifiantsUniques, insigne, paireDInsignes, partagerLesDessins, TAILLES } from './insigne.mjs';

// form-action : la liste d’attente des pages de ville part vers Formspree, sans JavaScript (attente.mjs).
export const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; object-src 'none'; form-action https://formspree.io";
// La politique d’une page générée selon la mesure d’audience de marque.json (mesure.mjs) : CSP, et l’adresse du compte
// GoatCounter dans connect-src quand elle est active.
export const politiqueDesPages = (mesure) => politiqueAvecLaMesure(CSP, mesure);
// L’image générale du site (img/og-image-2026-12-30.jpg, dessinée dans generateur/images/affiches/accueil.html) : ce qu’elle montre.
export const IMAGE_ALT = 'Une table de bois sous une lampe : « Ton match passe où ce soir ? Ici. », et un grand sous-bock de carton imprimé « Le foot au bar, ce soir. Ta place gardée. »';

// ---------- Tête, en-tête, pied ----------

// Ce que la page dit à Google : ouverte, avec ses images en grand, ou fermée (jumelles.mjs la ferme après coup).
export const ligneDesRobots = (indexable) => `<meta name="robots" content="${indexable ? 'max-image-preview:large' : 'noindex'}">`;

// image : l’image de partage de la page ({ adresse, alt }), sinon l’image générale du site.
// feuilles : les feuilles de style propres à la page, après celles de toutes les pages (affiche.css pour les affiches).
// langue : « fr », ou « en » pour une page en anglais (anglais.mjs).
// mesure : la mesure d’audience (mesure.mjs) ; active, la page charge /mesure.js.
// scripts : les autres fichiers du site que la page charge (SCRIPT_DES_PLACES), tous permis par controle.mjs.
// carton : les classes d’une page mise en scène (« carton p-match » : scene.mjs, carton.css) ; son haut est la nuit.
const tete = ({ titre, description, chemin, indexable, jsonld, image, partage, scripts = [], feuilles = [], langue = 'fr', mesure, carton = '' }) => `<!doctype html>
<html lang="${langue}" class="jour">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Page écrite par generateur/ : une retouche à la main serait effacée au passage suivant. -->
<meta http-equiv="Content-Security-Policy" content="${politiqueDesPages(mesure)}">
<title>${e(titre)}</title>
<meta name="description" content="${e(description)}">
${ligneDesRobots(indexable)}
<link rel="canonical" href="${adresseDe(chemin)}">
<meta name="theme-color" content="${carton ? COULEUR_DU_CARTON : '#FAF7F1'}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/bricolage-grotesque.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css">
${feuilles.map((f) => `<link rel="stylesheet" href="${f}">\n`).join('')}<meta property="og:type" content="website">
<meta property="og:locale" content="${langue === 'en' ? 'en_GB' : 'fr_FR'}">
<meta property="og:site_name" content="Baromatch">
<meta property="og:title" content="${e(titre)}">
<meta property="og:description" content="${e(description)}">
<meta property="og:url" content="${adresseDe(chemin)}">
<meta property="og:image" content="${image?.adresse ?? IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${e(image?.alt ?? IMAGE_ALT)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@baromatchapp">
<meta name="twitter:image" content="${image?.adresse ?? IMAGE}">
${partage ? `${SCRIPT_DU_PARTAGE}\n` : ''}${scripts.map((script) => `${script}\n`).join('')}${mesure.active ? `${baliseDeLaMesure(mesure)}\n` : ''}<script type="application/ld+json">${blocJsonLd(jsonld)}</script>
</head>
<body${carton ? ` class="${carton}"` : ''}>
<a class="lien-evitement" href="#contenu">${langue === 'en' ? 'Skip to content' : 'Aller au contenu'}</a>
`;

// La typographie française, sur toute la page (titre, description, texte, données structurées) : texte.mjs.
export { insecables };

// Une page qui se partage (partage) : le bloc « Partager » juste sous sa tête (la première <header> du corps), avec ses
// textes (textesDuPartage : ceux d’une page en anglais ; sinon ceux de partage.json) et son message (partage.message), s’il y en a un.
// REPERE_DU_PARTAGE : les quatre pages à deux colonnes (match, « Ce soir », club, arrondissement) posent le bloc sous leur
// agenda, dans la colonne de gauche de la tête, à l’endroit de ce repère ; les autres, juste sous leur tête.
export const REPERE_DU_PARTAGE = '<!--partage-->';
// REPERE_DE_L_ENVOI : « Envoyer sur WhatsApp », le même message, à côté du bouton d’une scène (la page d’un match).
export const REPERE_DE_L_ENVOI = '<!--envoi-->';
const avecLePartage = (page, { partage, titre, chemin, textesDuPartage }) => {
  const corps = page.replace(REPERE_DE_L_ENVOI, () => (partage ? lienPourEnvoyer({ titre, chemin, message: partage.message }, textesDuPartage) : ''));
  if (!partage) return corps.split(REPERE_DU_PARTAGE).join('');
  if (corps.includes(REPERE_DU_PARTAGE)) return corps.replace(REPERE_DU_PARTAGE, () => blocPartager({ titre, chemin, message: partage.message }, textesDuPartage));
  if (!corps.includes('<header class="regarder-tete">')) throw new Error(`${chemin} : une page mise en scène pose son bloc « Partager » elle-même (REPERE_DU_PARTAGE), sinon il se perdrait.`);
  return corps.replace(/<header class="regarder-tete">[\s\S]*?<\/header>/, (enTete) => `${enTete}\n${blocPartager({ titre, chemin, message: partage.message }, textesDuPartage)}`);
};

// L’en-tête et le pied de page : ceux de cadre.mjs, avec « Préviens-moi » (vers la liste d’attente de la page quand elle
// en a une), sauf sur les affiches, les pages en anglais et
// une fois l’appli ouverte (pageDuGenerateurAvecLAction). Une page en anglais a son en-tête et son pied en anglais.
// Un insigne répété dans le contenu n’y est dessiné qu’une fois (partagerLesDessins),
// sauf sur une page qui s’imprime (affiche.css) : sa feuille d’impression masque tout sauf l’affiche, et un <use> ne
// dessine rien quand sa planche est masquée. Les identifiants des insignes de la page (le corps et le pied) sont uniques
// (identifiantsUniques).
// La tête commune (la phrase de Baromatch et « Me prévenir ») et ses deux colonnes à l’ordinateur ont leur feuille,
// regarder-tete.css, que seules les pages qui portent cette tête chargent (match, « Ce soir », club, arrondissement) :
// « La semaine » et les compétitions gardent leur poids (21 décembre 2026).
export const FEUILLE_DE_LA_TETE = '/regarder-tete.css';
// La pièce d’un arrondissement (ville-en-carton.mjs), quand la page d’un bar la montre.
const FEUILLE_DE_LA_PIERRE = '/arrondissement.css';
// Le métro d’un bar (leMetro, plus bas), sur les pages qui en montrent un ; le papier des bars au premier écran (chezEux), là où il y en a.
const FEUILLE_DU_METRO = '/metro.css';
const FEUILLE_DU_PAPIER = '/chez.css';
// piece : le nom de la page mise en scène (« match », « club »… : <body class="carton p-match">) ; elle charge carton.css et
// programme.css (les mêmes éléments, sur le papier) à la place de regarder.css : aucune règle n’est écrite deux fois. Son
// contenu tient toute la largeur (la scène et la feuille portent leurs marges). Une page qui porte une affiche de match
// (deux-encres.mjs) charge sa feuille, et reçoit la planche de ses trames, une fois, en tête de son contenu. Les tracés des
// insignes sont allégés (traces.mjs), puis un dessin répété n’est écrit qu’une fois.
const FEUILLE_SANS_SCENE = '/regarder.css';
// La ligne des insignes (22 décembre 2026), en petit en bas des pages qui montrent l’insigne d’un club en grand : un club, une
// compétition (en français et en anglais), l’affiche de la semaine. Un visiteur n’y voit pas de lien avec le club ni avec la compétition.
const PAGE_AVEC_INSIGNES = /^(\/matchs\/(club|competition)\/[^/]+\/|\/matchs\/affiche\/|\/en\/(premier-league|champions-league)\/)$/;
const LIGNE_DES_INSIGNES = {
  fr: 'Les insignes des clubs sont des créations Baromatch. Baromatch n’est lié à aucun club ni à aucune compétition.',
  en: 'Club badges are Baromatch creations. Baromatch is not affiliated with any club or competition.',
};
export const page = ({ cadre, marque, avecPresse, titre, description, chemin, indexable, jsonld, corps: corpsDeLaPage, image, partage, scripts: ceuxDeLaPage, feuilles: propres, langue = 'fr', textesDuPartage, piece = '' }) => {
  const avecSaSource = `${corpsDeLaPage.replace(SOURCE_DU_METRO, '')}${sourceDuMetro(corpsDeLaPage)}`;
  const corps = PAGE_AVEC_INSIGNES.test(chemin) ? `${avecSaSource}\n<p class="regarder-note regarder-note--insignes">${e(LIGNE_DES_INSIGNES[langue] ?? LIGNE_DES_INSIGNES.fr)}</p>` : avecSaSource;
  const carton = piece ? `carton p-${piece}` : '';
  const scripts = [...(ceuxDeLaPage ?? []), ...(corps.includes(LIGNE_DU_DECOMPTE_ECRITE) ? [SCRIPT_DU_DECOMPTE] : [])];
  const affiches = / class="belle[" ]/.test(corps);
  const feuilles = [...(carton ? FEUILLES_DU_CARTON : [FEUILLE_SANS_SCENE]), ...(affiches ? [FEUILLE_DES_ENCRES] : []), ...(/ class="regarder-quoi[" ]/.test(corps) ? [FEUILLE_DE_LA_TETE] : []), ...(/ class="(?:metros|au-metro)"/.test(corps) ? [FEUILLE_DU_METRO] : []), ...(corps.includes(' class="chez"') ? [FEUILLE_DU_PAPIER] : []), ...(piece === 'bar' && corps.includes('class="tenue ') ? [FEUILLE_DE_LA_PIERRE] : []), ...(propres ?? [])];
  const avecSonPartage = allegerLesTraces(avecLePartage(`${affiches ? `${plancheDesTrames(corps)}\n` : ''}${corps}`, { partage, titre, chemin, textesDuPartage }));
  const contenu = feuilles.includes('/affiche.css') ? avecSonPartage : partagerLesDessins(avecSonPartage);
  const action = pageDuGenerateurAvecLAction(chemin, marque);
  return identifiantsUniques(insecables(`${tete({ titre, description, chemin, indexable, jsonld, image, partage, scripts, feuilles, langue, mesure: lireLaMesure(marque), carton })}${entete(cadre, { chemin, action, cible: cibleDeLAction(contenu), langue })}

<main id="contenu" class="regarder${carton ? '' : ' page'}">
${contenu}
</main>
${pied(cadre, { marque, chemin, avecPresse, langue })}
</body>
</html>
`));
};

// ---------- Morceaux communs ----------

// Les insignes des clubs (insigne.mjs), sur le fond clair des pages générées (le jour, class="jour") : dessinés pour le
// clair, avec le filet d’encre des insignes clairs, comme sur l’accueil et les affiches. La paire d’un match dans une
// liste (30 px, comme la liste « Les matchs » de l’appli) ; les deux insignes de l’en-tête d’un match, ou celui d’un
// club (58 px, comme son écran « Ce soir »).
export const FOND_DES_PAGES = 'light';
export const insignesDuMatch = (match, { fond = FOND_DES_PAGES } = {}) => paireDInsignes(match.domicile, match.exterieur, { fond });
// Un club sans disque connu (insigne.mjs) : son nom seul. Avec deux clubs, un seul disque ne dirait pas de quel club il
// est : l’en-tête n’en dessine alors aucun.
export const insignesDeLEnTete = (...clubs) => {
  const disques = clubs.map((club) => insigne(club, { taille: TAILLES.entete, fond: FOND_DES_PAGES }));
  return disques.every(Boolean) ? `  <div class="regarder-insignes">${disques.join('')}</div>\n` : '';
};

// court : la page d’un match. Au téléphone, son fil s’arrête au parent (« Accueil › La semaine ») : le nom du match est
// le titre, juste dessous (regarder.css, .regarder-fil--court) ; un lecteur d’écran lit toujours le fil entier.
export const fil = (etapes, { court = false } = {}) => `<nav class="regarder-fil${court ? ' regarder-fil--court' : ''}" aria-label="Fil d’Ariane">
  <ol>
${etapes.map((etape, i) => (i === etapes.length - 1
    ? `    <li aria-current="page">${e(etape.nom)}</li>`
    : `    <li><a href="${etape.chemin}">${e(etape.nom)}</a></li>`)).join('\n')}
  </ol>
</nav>`;

// Le jour et l’heure (« dimanche 25 octobre · 20:45 ») ; heureSeule : l’heure seulement (« 20:45 »), quand le jour
// est déjà le titre de la liste, comme sur la page de la semaine. La date complète reste dans l’attribut datetime.
// majuscule : en tête de ligne, une capitale (« Dimanche 25 octobre · 20:45 ») ; dans une phrase, aucune.
export const quand = (match, { heureSeule = false, majuscule = false } = {}) => {
  const texte = heureSeule
    ? (match.heureConfirmee ? heureDeParis(match.debut) : 'heure à confirmer')
    : quandEnLettres(match.debut, match.heureConfirmee);
  return `<time datetime="${debutDe(match)}">${e(majuscule ? capitale(texte) : texte)}</time>`;
};

const prix = (centimes) => {
  const euros = Math.floor(centimes / 100);
  const reste = centimes % 100;
  return `${euros}${reste ? `,${String(reste).padStart(2, '0')}` : ''} €`;
};

// L’offre d’une soirée (loi Evin) : telle que le bar l’a écrite, avec son heure limite, si elle est sans alcool et n’en
// nomme aucun ; sinon « Une offre du bar dans l’appli », sans titre ni prix (donnees.mjs). Rien d’alcoolisé n’est
// écrit : aucune mention santé à mettre dessous.
export const offre = (o, textes) => {
  if (!o) return '';
  if (o.dansLAppli) {
    return `<div class="regarder-offre regarder-offre--appli">
        <p class="regarder-offre__texte">${e(textes.offre.dansLAppli)}</p>
      </div>`;
  }
  const suite = [o.prixCentimes !== null ? prix(o.prixCentimes) : null, o.jusqua ? textes.offre.jusqua.replace('{heure}', heureDeParis(o.jusqua)) : null].filter(Boolean);
  return `<div class="regarder-offre">
        <p class="regarder-offre__texte"><span class="regarder-offre__etiquette">${e(textes.offre.etiquette)}</span> ${e(o.titre)}${suite.map((s) => ` · ${e(s)}`).join('')}</p>
      </div>`;
};

// Ce que le bar dit de lui, et rien de plus.
export const atouts = (bar, textes) => {
  const t = textes.atouts;
  const liste = [];
  if (Number.isInteger(bar.atouts.screens) && bar.atouts.screens > 0) {
    liste.push((bar.atouts.screens > 1 ? t.screensPluriel : t.screens).replace('{n}', bar.atouts.screens));
  }
  for (const cle of ['sound', 'bothCamps', 'outdoor', 'food', 'standing']) if (bar.atouts[cle] === true) liste.push(t[cle]);
  return liste.length ? `<ul class="regarder-atouts">${liste.map((a) => `<li>${e(a)}</li>`).join('')}</ul>` : '';
};

// L’appel à l’action : tant que l’appli n’est pas ouverte, la liste d’attente de l’accueil. note : la phrase dessous
// (sans elle, l’appel seul, quand la page la dit déjà plus bas). sansBar : sous « Pas encore de bar », ou sur une page
// qui le dit, l’appli ouverte ne promet aucune place (« Télécharge l’appli », sans la phrase des places).
// fermee : faux, une page dont la tête porte déjà « Me prévenir » (club, arrondissement) n’a pas de second bouton plein tant
// que l’appli est fermée ; ouverte, les magasins restent.
export const appel = (marque, textes, { note = true, sansBar = false, fermee = true, id = '' } = {}) => {
  if (marque.appli.ouverte) {
    const magasins = [['Android', marque.appli.android], ['iPhone', marque.appli.iphone]].filter(([, lien]) => lien);
    return `<div class="regarder-appel"${id ? ` id="${id}"` : ''}>
  ${magasins.map(([nom, lien]) => `<a class="capsule" href="${e(lien)}">${e(sansBar ? textes.appel.ouverte.texteSansBar : textes.appel.ouverte.texte)} · ${nom}</a>`).join('\n  ')}${note && !sansBar ? `
  <p>${e(textes.appel.ouverte.note)}</p>` : ''}
</div>`;
  }
  if (!fermee) return '';
  return `<div class="regarder-appel">
  <a class="capsule" href="${e(textes.appel.fermee.adresse)}">${e(textes.appel.fermee.texte)}</a>${note ? `
  <p>${e(textes.appel.fermee.note)}</p>` : ''}
</div>`;
};

// L’appel des fans sur la page d’un match et sur « Ce soir », là où ils arrivent : tant que l’appli n’est pas ouverte,
// la liste d’attente sur place (le formulaire des pages de ville, Paris choisi d’avance : attente.mjs), au lieu d’un
// lien vers celle de l’accueil ; une fois l’appli ouverte, les magasins (appel, avec ses options). bars : les bars
// publiés (une ville qui n’en a aucun a sa phrase « pas de date »). niveau : 3 dans la section qui l’appelle (sous un
// h3), 2 en section à lui (sous un h2). courte : sans les lignes que la page a déjà dites (attente.mjs). Une seule fois par page.
export const appelSurPlace = (marque, textes, { bars, niveau = 3, courte = false, ...options }) => (marque.appli?.ouverte
  ? appel(marque, textes, options)
  : listeDAttenteDeParis({ textes, clesAvecBars: new Set(bars.map((b) => b.ville.cle)), ouverte: false, niveau, courte }));

// Tant que l’appli n’est pas ouverte, au futur (« Quand l’appli ouvre, tu pourras… ») : rien n’est promis aujourd’hui.
export const commentCaMarche = (textes, marque) => {
  const { intro, etapes } = textes.commentCaMarche[marque.appli?.ouverte ? 'ouverte' : 'fermee'];
  return `<section class="regarder-section" aria-labelledby="titre-comment">
  <h2 id="titre-comment">${e(textes.commentCaMarche.titre)}</h2>
${intro ? `  <p>${e(intro)}</p>\n` : ''}  <ol class="regarder-etapes">
${etapes.map((etape) => `    <li><strong>${e(etape.titre)}</strong> ${e(etape.texte)}</li>`).join('\n')}
  </ol>
</section>`;
};

// Tant qu’aucun bar n’est publié (donnees.bars vide) : en tête des pages des matchs, le fait (« Pas encore de bar sur
// Baromatch »), ce que la page attend, l’appel des fans, puis une ligne pour les bars ; court, pour que les matchs
// restent près du haut de l’écran. Sur la page d’un match (match), le titre et la phrase parlent de ce match ; un match
// reporté ou annulé, qu’aucun bar n’annoncera, garde le fait seul. note : la phrase sous l’appel, sur les pages qui
// n’ont pas d’autre appel (un match, un club, une compétition) ; sur la semaine et « Ce soir », l’appel seul, sa note
// est en bas de page. Le jour du premier bar publié, les pages reprennent seules leurs bars : rien à changer à la main.
// guide : sur la page d’un match qui se joue, sur « Ce soir » (ce-soir.mjs) et sur la semaine, une ligne mène au guide
// « Comment trouver un bar qui diffuse le match », sous l’appel (le bouton reste la première action du bloc). Pas sur
// les pages des clubs et des compétitions, indexables : le guide est dans leur pied, et le test des 60 % garde leurs
// textes distincts. Pas sur les pages en anglais : le guide n’existe qu’en français.
// bars : les bars publiés, sur la page d’un match et sur « Ce soir » : l’appel des fans y est la liste d’attente sur
// place (appelSurPlace), et la ligne des bars passe avant elle, juste sous « Baromatch cherche ses premiers bars »
// (après le formulaire, elle tomberait à un écran plus bas) ; sans eux (la semaine, un club, une compétition), le lien
// vers celle de l’accueil, et la ligne des bars en dernier.
// plan : le plan de Paris éteint (quartiers.mjs, planEteint), sous la ligne « pas encore de bar » d’une page de match qui se joue.
// tete : la tête de la page porte déjà « Me prévenir » (les quatre pages à deux colonnes) : sans bouton ici, tant que l’appli est fermée.
export const enAttenteDesBars = (marque, textes, { match = null, note = Boolean(match), guide = Boolean(match) && !match.statut, bars = null, tete = false, plan = '' } = {}) => {
  const t = textes.premiersBars;
  const [titre, texte] = !match ? [t.titre, t.matchs] : match.statut ? [t.titre, t.seul] : [t.titreMatch, t.match];
  const ligneDesBars = `  <p class="regarder-premiers__bars"><strong>${e(textes.match.tuTiensUnBar)}</strong> <a href="/pour-les-bars.html#proposer">${e(textes.match.proposerMonBar)}</a></p>\n`;
  const surPlace = Boolean(bars) && !marque.appli?.ouverte;
  return `<section class="regarder-section regarder-premiers" aria-labelledby="titre-premiers">
  <h2 id="titre-premiers">${e(titre)}</h2>
  <p>${e(texte)}</p>
${plan ? `  ${plan}\n` : ''}${surPlace ? ligneDesBars : ''}  ${bars ? appelSurPlace(marque, textes, { bars, note, sansBar: true }) : tete ? (marque.appli?.ouverte ? appel(marque, textes, { note, sansBar: true }) : (note ? `<p class="regarder-premiers__note">${e(textes.appel.fermee.note)}</p>` : '')) : appel(marque, textes, { note, sansBar: true })}
${guide ? `  <p class="regarder-premiers__guide">${e(t.enAttendant)} <a href="/trouver-un-bar-qui-diffuse-le-match.html">${e(t.guide)}</a>.</p>
` : ''}${surPlace ? '' : ligneDesBars}</section>`;
};

// places.js et decompte.js sont servis sur des pages au bord de leur budget de poids : ce qu’ils font est expliqué ici, pas dans le fichier.
// places.js : ce qui n’est vrai qu’un temps, sur « Ce soir », la page d’un bar et celle d’un arrondissement sans bar. Ces mots portent l’heure
// où ils cessent d’être vrais (data-jusqua) et ce qui les remplace alors (data-sinon). Un nombre de places : le passage qui l’a écrit, plus les
// trois heures de vie de la page, puis la phrase sans nombre. Un match « Commencé » : trois heures après son coup d’envoi, « Joué ». Ce qu’on
// demande à un bar au téléphone (au-telephone.mjs) : au coup d’envoi, « à 20:30 » devient « ce soir ». Une page restée en ligne plus
// longtemps, parce qu’un passage n’a pas eu lieu, ne dit donc plus une chose d’il y a des heures. Des mots remplacent des mots, rien ne bouge
// autour. Rien n’est lu ailleurs que dans la page, rien n’est envoyé, rien n’est gardé ; sans ce fichier, la page dit sa phrase telle
// qu’écrite, avec son heure. Une page restée ouverte change à l’heure dite ; une page rouverte par « Précédent » ou revenue au premier plan
// (onglet retrouvé, téléphone déverrouillé : un minuteur peut s’y être tu) est relue. Son minuteur n’attend pas plus de 2^31 - 1 ms
// (24,8 jours) : au-delà, il sonnerait tout de suite, en boucle.
export const SCRIPT_DES_PLACES = '<script src="/places.js" defer></script>';
// decompte.js : le temps qui reste avant le coup d’envoi, sur toute page qui porte sa ligne vide, et sur elles seules. Une phrase, ou des chiffres
// (b, i) et leur phrase, dite une fois ; en anglais sur une page en anglais. Commencé, illisible, à plus de cent jours : pas de phrase, et les
// chiffres redisent ce que la page disait. La scène d’un match (j7) prend le vrai jour (j0 à j14), et « eclipse » les deux heures du match, où
// son sous-bock dit « Commencé à 20:45 ». Dans le mois d’un club, aujourd’hui (à Paris) est cerclé.
export const SCRIPT_DU_DECOMPTE = '<script src="/decompte.js" defer></script>';
export const LIGNE_DU_DECOMPTE_ECRITE = 'data-decompte="';

// Où est un bar, la même main sur chaque page (metro.css) : la station de métro qu’il a confirmée, ses lignes dans leur couleur, la
// marche. Rien sans station. La licence de ces données demande leur source : data-source la porte jusqu’à la page, qui l’écrit une fois
// (page, plus bas ; la page du bar l’écrit elle-même). Les couleurs sont celles d’Île-de-France Mobilités (référentiel des lignes, lu le
// 30 décembre 2026) ; une ligne que le site ne sait pas colorer s’écrit sans couleur. Rien de tout cela n’est écrit dans metro.css : la
// page d’un club est près de son budget de feuilles (tests/bar-chez-ses-voisines.spec.mjs).
const LIGNES = new Set(['1', '2', '3', '3bis', '4', '5', '6', '7', '7bis', '8', '9', '10', '11', '12', '13', '14']);
const ligneDeMetro = (l) => `<li${LIGNES.has(l) ? ` class="metro metro--${l}"` : ' class="metro"'}>${/^\d+bis$/.test(l) ? `${l.slice(0, -3)}<small>bis</small>` : e(l)}</li>`;
export const lesLignes = ({ lignes }, t) => (lignes.length ? `<ul class="metros" aria-label="${e(lignes.length > 1 ? t.lignes : t.ligne)}">${lignes.map(ligneDeMetro).join('')}</ul>` : '');
// Là où des bars sont nommés, l’appli encore fermée : où se gardera la place, et ce que fait le bouton. Rien de plus n’est promis, et rien
// hors de Paris : l’appli y commence, aucune autre ville n’a de date.
export const taPlace = ({ bar: t }, bars) => bars.every((b) => b.ville.cle === 'paris') && `<span>${e(t.taPlace)}</span> <span>${e(t.onTEcrit)}</span>`;
const laMarche = ({ minutes }, t) => t.marche.replace('{minutes}', minutes);
export const leMetro = ({ metro }, { bar: t }) => (metro ? `<div class="au-metro" data-source="${e(metro.source)}"><span class="visuellement-cache">${e(t.metro)} </span>${lesLignes(metro, t)}<span>${e(`${metro.station}, ${laMarche(metro, t)}`)}</span></div>` : '');
const SOURCE_DU_METRO = / data-source="([^"]*)"/g;
const sourceDuMetro = (corps) => [...new Set([...corps.matchAll(SOURCE_DU_METRO)].map(([, source]) => source).filter(Boolean))].map((source) => `\n<p class="regarder-note regarder-note--insignes">${source}</p>`).join('');
// « Avec les supporters du Barça » : la forme de clubs.json, sinon la règle du français ; une sélection garde son nom seul.
const CLUBS = JSON.parse(readFileSync(new URL('./contenu/clubs.json', import.meta.url), 'utf8'));
export const leursSupporters = ({ cle, court, slug }, { bar: t }) => (/^nt-/.test(slug ?? '')
  ? t.coteSupporters.replace('{nom}', court)
  : t.avecSupporters.replace('{de}', CLUBS[cle]?.de ?? deDuNom(court)));

// Les bars au premier écran, sur un papier, la même main sur la page d’un match et sur celle d’un arrondissement (chez.css) : leur nom, vers leur
// page, où ils sont, qui ils reçoivent. Un seul : sa rue aussi, pour que l’ami à qui on envoie la page sache où aller. Deux au plus ; au-delà, un
// lien vers tous (et les supporters restent plus bas, avec tous les bars : le bouton doit tenir dans l’écran). titre : la ligne du haut, qui dit
// que ces bars passent le match ; tous : les mots du lien, {bars} pour leur nombre.
const AU_PREMIER_ECRAN = 2;
const sesReperes = (bar, textes, seul) => {
  const metro = leMetro(bar, textes);
  return metro ? `${metro}${seul ? `<span class="chez__rue">${e(bar.rue)}</span>` : ''}` : `<span class="chez__rue">${e(`${bar.quartier}, ${bar.rue}`)}</span>`;
};
export const chezEux = (soirees, textes, { titre = textes.bar[soirees.length > 1 ? 'ilsLeDiffusent' : 'ilLeDiffuse'], tous = textes.bar.tous } = {}) => {
  const suite = soirees.length > AU_PREMIER_ECRAN ? `\n<p class="chez__tous"><a href="#titre-bars">${e(tous.replace('{bars}', accorder(soirees.length, 'bar')))}</a></p>` : '';
  return `<div class="chez">
<p class="chez__titre">${e(titre)}</p>
<ul>
${soirees.slice(0, AU_PREMIER_ECRAN).map(({ bar, supporters }) => `<li class="chez__bar"><b class="chez__nom"><a href="${cheminDuBar(bar)}">${e(bar.nom)}</a></b>${sesReperes(bar, textes, soirees.length === 1)}${supporters && !suite ? `<span class="chez__qui">${e(leursSupporters(supporters, textes))}</span>` : ''}</li>`).join('\n')}
</ul>${suite}
</div>`;
};

// La carte d’un bar : son nom (vers sa page), son quartier et son adresse, ce qu’il dit de lui ; sur la page d’un
// match, l’offre de la soirée ; sur « Ce soir », ses places : une phrase déjà écrite, l’heure où elle cesse d’être
// vraie (jusqua, en ISO) et la phrase sans nombre qui la remplace alors (sinon), sauf « plus de place », vraie avec son
// heure ; ou rien. rue : sous le grand numéro de son arrondissement (scene.mjs, lieux), l’adresse seule : il est déjà dit.
export const carteDuBar = (bar, textes, { soiree = null, niveau = 4, places = null, rue = false } = {}) => [
  '<li class="regarder-carte">',
  `      <h${niveau} class="regarder-carte__nom"><a href="${cheminDuBar(bar)}">${e(bar.nom)}</a></h${niveau}>`,
  bar.metro && `      ${leMetro(bar, textes)}`,
  `      <p class="regarder-carte__lieu">${rue ? '' : `${e(bar.quartier)} · `}${e(bar.adresse)}</p>`,
  places && `      <p class="regarder-carte__places"${places.jusqua ? ` data-jusqua="${e(places.jusqua)}" data-sinon="${e(places.sinon)}"` : ''}>${e(places.phrase)}</p>`,
  atouts(bar, textes) && `      ${atouts(bar, textes)}`,
  soiree?.supporters && `      <p class="regarder-carte__qui">${e(leursSupporters(soiree.supporters, textes))}</p>`,
  soiree?.offre && `      ${offre(soiree.offre, textes)}`,
  '    </li>',
].filter(Boolean).join('\n');

// La phrase de la tête des quatre pages (match, « Ce soir », club, arrondissement) et son bouton : ce qu’est Baromatch, et
// l’action de la page, les mêmes mots partout (verdict D, 21 décembre 2026). Le bouton est le seul bouton plein ambre de la
// page (la liste d’attente, plus bas, prend le second style). Une fois l’appli ouverte : la phrase seule. t : les textes
// de la langue (textes.match en français, en.json match en anglais) ; cible : « %attente% », remplacé par la page.
export const quoi = (t, { ouverte = false, cible = '%attente%' } = {}) => `  <p class="regarder-quoi"><span class="regarder-quoi__texte">${e(t.quoi)}</span>${ouverte ? '' : ` <a class="regarder-quoi__bouton" href="${cible}">${e(t.prevenir)}</a>`}</p>\n`;

// Le corps sous la tête : à l’ordinateur (dès 1024 px) l’histoire de la page à gauche et la liste des matchs à droite,
// en haut de sa colonne sous son titre ; au téléphone, l’une après l’autre. Sans liste, l’histoire seule.
export const corpsEnDeuxColonnes = ({ histoire, liste = '' }) => `<div class="regarder-corps${liste ? '' : ' regarder-corps--seul'}">
<div class="regarder-corps__histoire">
${histoire}
</div>${liste ? `
<div class="regarder-corps__liste">
${liste}
</div>` : ''}
</div>`;

// La soirée d’un match, heure par heure (verdict B4) : ce que l’appli fait avant, une heure avant, au coup d’envoi, après.
// Écrite à la fabrication, sans script : les heures sont celles du coup d’envoi vrai (l’heure de Paris) ; une heure encore à
// confirmer ne s’écrit pas (les mots « une heure avant », « coup d’envoi »). Vrai quelle que soit la personne qui scanne :
// à la porte, le fan scanne le QR du bar (l’appli) et le bar sait qu’il est là.
const HEURE_MS = 3_600_000;
const heureEnVolets = (heure) => `<span class="mini-volets" aria-hidden="true">${heure.split('').map((c) => (c === ':' ? '<i></i>' : `<b>${c}</b>`)).join('')}</span><span class="visuellement-cache">${heure}</span>`;
export const filDuSoir = (match, t) => {
  const f = t.filDuSoir;
  const confirmee = match.heureConfirmee;
  // Un match avant 17:00 à Paris n’est pas un soir : « Ton match », « un jour de match » (une heure à confirmer reste un soir).
  const dansLaJournee = confirmee && heureDuJour(match.debut) < 17;
  const quandHeure = (heure, mot) => (confirmee ? heureEnVolets(heure) : `<span class="fil-soir__mot">${e(mot)}</span>`);
  const pas = (quand, pasTexte, classe = '') => `    <li${classe ? ` class="${classe}"` : ''}><span class="fil-soir__quand">${quand}</span><p><strong>${e(pasTexte.titre)}</strong> ${e(pasTexte.texte)}</p></li>`;
  return `<section class="regarder-section fil-soir" aria-labelledby="titre-fil">
  <h2 id="titre-fil">${e(dansLaJournee ? f.titreJour : f.titre)}</h2>
  <p class="fil-soir__chapeau">${e(dansLaJournee ? f.chapeauJour : f.chapeau)}</p>
  <ol class="fil-soir__liste">
${pas(`<span class="fil-soir__mot">${e(f.avant.mot)}</span>`, f.avant)}
${pas(quandHeure(heureDeParis(match.debut - HEURE_MS), f.rappel.mot), f.rappel)}
${pas(quandHeure(heureDeParis(match.debut), f.envoi.mot), f.envoi, 'fil-soir__envoi')}
${pas(`<span class="fil-soir__mot">${e(f.apres.mot)}</span>`, f.apres)}
  </ol>
</section>`;
};

// Un match reporté ou annulé le dit partout où il est listé : « · Match reporté » après son jour et son heure (rien pour
// un match qui se joue comme prévu).
export const statutDuMatch = (match, textes) => (match.statut ? ` · <strong>${e(textes.match[match.statut])}</strong>` : '');

// Une ligne d’une liste de matchs (ou de villes) : sa tête, seule sur sa ligne (un lien de 44 px vers sa page, ou son
// nom), et dessous ses détails, en tête de ligne (une capitale, aucun « · » devant). tete : du HTML déjà échappé ;
// insignes : ceux du match, devant son nom (insignesDuMatch), qui a alors son propre élément (il passe sous la paire
// quand il ne tient pas à côté, sans couper de mot).
export const ligneDeListe = (tete, adresse, infos, insignes = '') => {
  const dedans = insignes ? `${insignes}<span class="regarder-matchs__nom">${tete}</span>` : tete;
  return `<li>${adresse ? `<a class="regarder-matchs__match" href="${adresse}">${dedans}</a>` : `<span class="regarder-matchs__match">${dedans}</span>`}${infos ? ` <span class="regarder-matchs__infos">${infos}</span>` : ''}</li>`;
};

// Une ligne de match : son nom court (vers sa page s’il en a une) ; dessous, le jour et l’heure (ou l’heure seule, sous
// un titre qui donne déjà le jour), la compétition (sauf sur la page de cette compétition : sansCompetition), et la
// suite (« · » puis les bars, ou le statut du match).
export const ligneDeMatch = (match, { avecPage, suite = '', heureSeule = false, sansCompetition = false }) => ligneDeListe(
  `${e(match.domicile.court)} – ${e(match.exterieur.court)}`,
  avecPage ? cheminDuMatch(match) : null,
  `${quand(match, { heureSeule, majuscule: true })}${sansCompetition ? '' : ` · ${e(match.competition)}`}${suite}`,
  insignesDuMatch(match),
);

export { accorder, capitale, e, jourEnLettres, heureDeParis, ancreDeLaSoiree, cheminDeLaVille, cheminDuBar, cheminDuMatch };

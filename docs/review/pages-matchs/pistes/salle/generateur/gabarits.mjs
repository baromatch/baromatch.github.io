// Le HTML des pages générées : la tête (titre, description, adresse canonique, aperçus, données structurées, politique
// de sécurité), l’en-tête et le pied de page du site, et le corps de chaque sorte de page. Tout est dans le HTML,
// lisible par un robot qui n’exécute rien ; seul le bloc « Partager » (partage.mjs) charge un fichier du site,
// partage.js, qui l’enrichit sans rien changer au reste ; la page « Ce soir », quand elle dit des places, charge
// places.js, qui remplace leur nombre par une phrase sans nombre une fois la page périmée ; et la mesure d’audience,
// quand marque.json l’active, charge /mesure.js (mesure.mjs). Chaque texte venu des données est échappé.
import { cibleDeLAction, entete, pageDuGenerateurAvecLAction, pied } from './cadre.mjs';
import { accorder, capitale, echapper as e, insecables } from './texte.mjs';
import { jourEnLettres, quandEnLettres, heureDeParis } from './heure.mjs';
import { adresseDe, ancreDeLaSoiree, blocJsonLd, cheminDuBar, cheminDuMatch, cheminDeLaVille, debutDe, IMAGE } from './jsonld.mjs';
import { baliseDeLaMesure, lireLaMesure, politiqueAvecLaMesure } from './mesure.mjs';
import { blocPartager, SCRIPT_DU_PARTAGE } from './partage.mjs';
import { dessinDe, identifiantsUniques, insigne, paireDInsignes, TAILLES } from './insigne.mjs';

// form-action : la liste d’attente des pages de ville part vers Formspree, sans JavaScript (attente.mjs).
export const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; object-src 'none'; form-action https://formspree.io";
// La politique d’une page générée selon la mesure d’audience de marque.json (mesure.mjs) : CSP, et l’adresse du compte
// GoatCounter dans connect-src quand elle est active.
export const politiqueDesPages = (mesure) => politiqueAvecLaMesure(CSP, mesure);
const IMAGE_ALT = 'Le verre de lumière de Baromatch et la phrase : Ton match. Ton bar. Ce soir.';

// ---------- Tête, en-tête, pied ----------

// image : l’image de partage de la page ({ adresse, alt }), sinon l’image générale du site.
// feuilles : les feuilles de style propres à la page, après celles de toutes les pages (affiche.css pour les affiches).
// langue : « fr », ou « en » pour une page en anglais (anglais.mjs).
// mesure : la mesure d’audience (mesure.mjs) ; active, la page charge /mesure.js.
// scripts : les autres fichiers du site que la page charge (SCRIPT_DES_PLACES), tous permis par controle.mjs.
const tete = ({ titre, description, chemin, indexable, jsonld, image, partage, scripts = [], feuilles = [], langue = 'fr', mesure }) => `<!doctype html>
<html lang="${langue}" class="jour">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Page écrite par le générateur des pages des matchs (dossier generateur du dépôt), à chaque passage : une retouche
     à la main serait effacée au suivant. Aucun script écrit dans la page : seulement les fichiers du site. -->
<meta http-equiv="Content-Security-Policy" content="${politiqueDesPages(mesure)}">
<title>${e(titre)}</title>
<meta name="description" content="${e(description)}">
<meta name="robots" content="${indexable ? 'max-image-preview:large' : 'noindex'}">
<link rel="canonical" href="${adresseDe(chemin)}">
<meta name="theme-color" content="#FAF7F1">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/bricolage-grotesque.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/regarder.css">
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
<body>
<a class="lien-evitement" href="#contenu">${langue === 'en' ? 'Skip to content' : 'Aller au contenu'}</a>
`;

// La typographie française, sur toute la page (titre, description, texte, données structurées) : texte.mjs.
export { insecables };

// Une page qui se partage (partage) : le bloc « Partager » juste sous sa tête (la première <header> du corps), avec ses
// textes (textesDuPartage : ceux d’une page en anglais ; sinon ceux de partage.json). La page d’un match le range avec
// ses autres actions, à sa place (PLACE_DU_PARTAGE).
export const PLACE_DU_PARTAGE = '<!-- partage -->';
const avecLePartage = (corps, { partage, titre, chemin, textesDuPartage }) => {
  if (!partage) return corps.replace(PLACE_DU_PARTAGE, '');
  const bloc = blocPartager({ titre, chemin }, textesDuPartage);
  return corps.includes(PLACE_DU_PARTAGE)
    ? corps.replace(PLACE_DU_PARTAGE, () => bloc)
    : corps.replace(/<header class="regarder-tete">[\s\S]*?<\/header>/, (enTete) => `${enTete}\n${bloc}`);
};

// L’en-tête et le pied de page : ceux de cadre.mjs, avec « Préviens-moi » (vers la liste d’attente de la page quand elle
// en a une), sauf sur les affiches, les pages en anglais et
// une fois l’appli ouverte (pageDuGenerateurAvecLAction). Une page en anglais garde l’en-tête et le pied du site, en
// français : ils le disent (lang="fr"). Les identifiants des insignes de la page (le corps et le pied) sont uniques
// (identifiantsUniques).
export const page = ({ cadre, marque, avecPresse, titre, description, chemin, indexable, jsonld, corps, image, partage, scripts, feuilles, langue = 'fr', textesDuPartage }) => {
  const contenu = avecLePartage(corps, { partage, titre, chemin, textesDuPartage });
  const action = pageDuGenerateurAvecLAction(chemin, marque);
  return identifiantsUniques(insecables(`${tete({ titre, description, chemin, indexable, jsonld, image, partage, scripts, feuilles, langue, mesure: lireLaMesure(marque) })}${entete(cadre, { chemin, action, cible: cibleDeLAction(contenu), langue })}

<main id="contenu" class="regarder page">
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
export const insignesDeLEnTete = (...clubs) => `  <div class="regarder-insignes">${clubs.map((club) => insigne(club, { taille: TAILLES.entete, fond: FOND_DES_PAGES })).join('')}</div>
`;

export const fil = (etapes) => `<nav class="regarder-fil" aria-label="Fil d’Ariane">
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

// Le jour et l’heure d’un match en tête de sa page : le même texte (« Dimanche 25 octobre · 20:45 »), en trois morceaux
// que la page pose en tableau d’affichage (le jour au-dessus, l’heure en grand, entre les deux insignes).
// L’heure en très grands chiffres, ses deux points aux couleurs des deux clubs (en haut celui qui reçoit) : le « : » reste
// écrit, caché à l’œil. Une couleur trop pâle sur le papier prend un filet d’encre. Le jour en gras juste dessous.
const luminance = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((l, c, i) => l + c * [0.2126, 0.7152, 0.0722][i], 0);
const pale = (hex) => !/^#[0-9a-f]{6}$/i.test(hex) || 0.98 / (luminance(hex) + 0.05) < 1.6;
const couleurVive = (club) => {
  const d = dessinDe(club);
  const [a, b] = d.bandes ? [d.bandes.bands[0], d.bandes.bands.at(-1)] : [d.fiche.colours.primary, d.fiche.colours.secondary];
  return pale(a) && !pale(b) ? b : a;
};
const deuxPoints = (match) => `<svg class="regarder-quand__points" viewBox="0 0 20 64" aria-hidden="true" focusable="false">${[[22, couleurVive(match.domicile)], [55, couleurVive(match.exterieur)]]
  .map(([cy, c]) => `<circle cx="10" cy="${cy}" r="8" fill="${c}"${pale(c) ? ' stroke="#0A0B10" stroke-opacity=".5" stroke-width="1.5"' : ''}/>`).join('')}</svg>`;
// La bande d’un match, aux couleurs des deux clubs (celles de leurs insignes) : celui qui reçoit à gauche, l’autre à droite.
export const bandeDuMatch = (match) => {
  const couleurs = (club) => {
    const d = dessinDe(club);
    return d.bandes ? [d.bandes.bands[0], d.bandes.bands.at(-1)] : [d.fiche.colours.primary, d.fiche.colours.secondary];
  };
  const [a, b] = couleurs(match.domicile);
  const [c, d] = couleurs(match.exterieur);
  return `<svg class="bande-match" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true" focusable="false">${[[0, 38, a], [38, 12, b], [50, 12, d], [62, 38, c]].map(([x, l, f]) => `<rect x="${x}" width="${l}" height="6" fill="${f}"/>`).join('')}</svg>`;
};

export const quandEnGrand = (match) => {
  const [heures, minutes] = heureDeParis(match.debut).split(':');
  const heure = match.heureConfirmee
    ? `<span class="regarder-quand__heure">${heures}<span class="regarder-quand__deux-points"><span class="visuellement-cache">:</span>${deuxPoints(match)}</span>${minutes}</span>`
    : '<span class="regarder-quand__heure regarder-quand__heure--a-confirmer">heure à confirmer</span>';
  return `<time datetime="${debutDe(match)}">${heure}<span class="regarder-quand__sep"> · </span><span class="regarder-quand__jour">${e(capitale(jourEnLettres(match.debut)))}</span></time>`;
};

// La salle dessinée d’une page (salle.mjs) et sa légende, qui dit toujours que c’est un dessin.
export const figureDeLaSalle = (dessin, legende) => `<figure class="salle">
${dessin}
<figcaption class="salle__legende">${e(legende)}</figcaption>
</figure>`;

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

// Ce que le bar dit de lui, et rien de plus : en mots (cles : ceux qu’on garde, après le nombre d’écrans), puis en liste.
export const atoutsEnMots = (bar, textes, cles = ['sound', 'bothCamps', 'outdoor', 'food', 'standing']) => {
  const t = textes.atouts;
  const liste = [];
  if (Number.isInteger(bar.atouts.screens) && bar.atouts.screens > 0) {
    liste.push((bar.atouts.screens > 1 ? t.screensPluriel : t.screens).replace('{n}', bar.atouts.screens));
  }
  for (const cle of ['sound', 'bothCamps', 'outdoor', 'food', 'standing']) if (cles.includes(cle) && bar.atouts[cle] === true) liste.push(t[cle]);
  return liste;
};
export const atouts = (bar, textes) => {
  const liste = atoutsEnMots(bar, textes);
  return liste.length ? `<ul class="regarder-atouts">${liste.map((a) => `<li>${e(a)}</li>`).join('')}</ul>` : '';
};

// L’appel à l’action : tant que l’appli n’est pas ouverte, la liste d’attente de l’accueil. note : la phrase dessous
// (sans elle, l’appel seul, quand la page la dit déjà plus bas). sansBar : sous « Pas encore de bar », ou sur une page
// qui le dit, l’appli ouverte ne promet aucune place (« Télécharge l’appli », sans la phrase des places).
export const appel = (marque, textes, { note = true, sansBar = false } = {}) => {
  if (marque.appli.ouverte) {
    const magasins = [['Android', marque.appli.android], ['iPhone', marque.appli.iphone]].filter(([, lien]) => lien);
    return `<div class="regarder-appel">
  ${magasins.map(([nom, lien]) => `<a class="capsule" href="${e(lien)}">${e(sansBar ? textes.appel.ouverte.texteSansBar : textes.appel.ouverte.texte)} · ${nom}</a>`).join('\n  ')}${note && !sansBar ? `
  <p>${e(textes.appel.ouverte.note)}</p>` : ''}
</div>`;
  }
  return `<div class="regarder-appel">
  <a class="capsule" href="${e(textes.appel.fermee.adresse)}">${e(textes.appel.fermee.texte)}</a>${note ? `
  <p>${e(textes.appel.fermee.note)}</p>` : ''}
</div>`;
};

// Tant que l’appli n’est pas ouverte, au futur (« Quand l’appli ouvre, tu pourras… ») : rien n’est promis aujourd’hui.
// En quatre cases, pareil sur toutes les pages.
export const commentCaMarche = (textes, marque, { court = true } = {}) => {
  const { intro, etapes } = textes.commentCaMarche[marque.appli?.ouverte ? 'ouverte' : 'fermee'];
  return `<section class="regarder-section${court ? ' regarder-comment' : ''}" aria-labelledby="titre-comment">
  <h2 id="titre-comment">${e(textes.commentCaMarche.titre)}</h2>
${intro ? `  <p>${e(intro)}</p>\n` : ''}  <ol class="regarder-etapes">
${etapes.map((etape) => `    <li><strong>${e(etape.titre)}</strong> ${e(etape.texte)}</li>`).join('\n')}
  </ol>
</section>`;
};

// « Tu tiens un bar ? » : une carte de verre, et un bouton de verre droit vers le formulaire de la page des bars
// (l’ambre reste à l’appel des fans). Une phrase vraie avant l’ouverture : Baromatch cherche ses premiers bars.
export const tuTiensUnBar = (textes) => `<div class="regarder-bars-pro">
    <p><strong>${e(textes.match.tuTiensUnBar)}</strong> ${e(textes.match.tuTiensUnBarSuite)}</p>
    <a class="regarder-bars-pro__bouton" href="/pour-les-bars.html#proposer">${e(textes.match.proposerMonBar)}</a>
  </div>`;

// Tant qu’aucun bar n’est publié (donnees.bars vide) : en tête des pages des matchs, le fait (« Pas encore de bar sur
// Baromatch »), ce que la page attend, l’appel des fans, puis une ligne pour les bars ; court, pour que les matchs
// restent près du haut de l’écran. Sur la page d’un match (match), le titre et la phrase parlent de ce match ; un match
// reporté ou annulé, qu’aucun bar n’annoncera, garde le fait seul. note : la phrase sous l’appel, sur les pages qui
// n’ont pas d’autre appel (un match, un club, une compétition) ; sur la semaine et « Ce soir », l’appel seul, sa note
// est en bas de page. Le jour du premier bar publié, les pages reprennent seules leurs bars : rien à changer à la main.
export const enAttenteDesBars = (marque, textes, { match = null, note = Boolean(match) } = {}) => {
  const t = textes.premiersBars;
  const [titre, texte] = !match ? [t.titre, t.matchs] : match.statut ? [t.titre, t.seul] : [t.titreMatch, t.match];
  return `<section class="regarder-section regarder-premiers" aria-labelledby="titre-premiers">
  <h2 id="titre-premiers">${e(titre)}</h2>
  <p>${e(texte)}</p>
  ${appel(marque, textes, { note, sansBar: true })}
  <p class="regarder-premiers__bars"><strong>${e(textes.match.tuTiensUnBar)}</strong> <a href="/pour-les-bars.html#proposer">${e(textes.match.proposerMonBar)}</a></p>
</section>`;
};

// Le fichier qui, sur « Ce soir », remplace la phrase des places une fois passée l’heure qu’elle porte (places.js).
export const SCRIPT_DES_PLACES = '<script src="/places.js" defer></script>';

// La carte d’un bar : son nom (vers sa page), son quartier et son adresse, ce qu’il dit de lui ; sur la page d’un
// match, l’offre de la soirée ; sur « Ce soir », ses places : une phrase déjà écrite, l’heure où elle cesse d’être
// vraie (jusqua, en ISO) et la phrase sans nombre qui la remplace alors (sinon), sauf « plus de place », vraie avec son
// heure ; ou rien.
export const carteDuBar = (bar, textes, { soiree = null, niveau = 4, places = null } = {}) => [
  '<li class="regarder-carte">',
  `      <h${niveau} class="regarder-carte__nom"><a href="${cheminDuBar(bar)}">${e(bar.nom)}</a></h${niveau}>`,
  `      <p class="regarder-carte__lieu">${e(bar.quartier)} · ${e(bar.adresse)}</p>`,
  places && `      <p class="regarder-carte__places"${places.jusqua ? ` data-jusqua="${e(places.jusqua)}" data-sinon="${e(places.sinon)}"` : ''}>${e(places.phrase)}</p>`,
  atouts(bar, textes) && `      ${atouts(bar, textes)}`,
  soiree?.offre && `      ${offre(soiree.offre, textes)}`,
  '    </li>',
].filter(Boolean).join('\n');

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
// un titre qui donne déjà le jour), la compétition, et la suite (« · » puis les bars, ou le statut du match).
export const ligneDeMatch = (match, { avecPage, suite = '', heureSeule = false }) => ligneDeListe(
  `${e(match.domicile.court)} – ${e(match.exterieur.court)}`,
  avecPage ? cheminDuMatch(match) : null,
  `${quand(match, { heureSeule, majuscule: true })} · ${e(match.competition)}${suite}`,
  insignesDuMatch(match),
);

export { accorder, capitale, e, jourEnLettres, heureDeParis, ancreDeLaSoiree, cheminDeLaVille, cheminDuBar, cheminDuMatch };

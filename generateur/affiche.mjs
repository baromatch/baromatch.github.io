// Les affiches à imprimer : un seul moteur (la feuille, ses lignes de matchs, son pied et son QR code, affiche.css),
// trois entrées.
// - L’affiche de la semaine (/matchs/affiche/), ouverte à tous les bars, même ceux qui ne sont pas sur Baromatch : les
//   matchs des sept jours de /matchs/ (mêmes jours, heure de Paris), sans les matchs reportés ou annulés. Le patron
//   coche ceux qu’il diffuse et imprime : seules les lignes cochées s’impriment, ou toutes si rien n’est coché. Tout
//   se fait en HTML et en CSS (:has() et @media print), sans script ni formulaire, sans aucun champ de texte : rien
//   n’est envoyé, rien n’est gardé, et rien ne peut y parler d’alcool. En pied : « Programme préparé sur
//   baromatch.fr » et un QR code vers l’accueil, sans paramètre de suivi. Indexable dès 3 matchs à montrer.
// - L’affiche d’un bar publié (/bar/<bar>/affiche/) : « on diffuse le match », sa prochaine soirée annoncée, ses autres
//   soirées des sept jours, et un QR code vers sa page. Jamais pour un bar qui n’est pas publié : sa page disparaît
//   avec lui (aucune affiche n’est écrite, l’état l’efface). Aucune offre : rien sur l’alcool.
// - La feuille à laisser au patron d’un bar (/matchs/affiche/pour-le-patron/), fabriquée par feuille-du-patron.mjs :
//   quatre lignes de la page des bars, où on en est, et un QR code vers son formulaire ; noindex. Ici, seulement son
//   adresse, ses textes, quand elle est écrite, le lien de l’affiche de la semaine qui y mène, et les pièces que les
//   trois pages partagent : le haut de la table, le choix du papier, le mode d’emploi, la page elle-même.
// - La story de l’affiche de la semaine (story.mjs) : la même programmation en image verticale de 1080 × 1920, pour
//   Instagram, faite des mêmes matchs et téléchargeable sur la page de l’affiche (#story). Elle n’est écrite, et sa section
//   n’est sur la page, qu’avec le rendu des images (comme l’image de partage) : sans lui, rien.
// À l’impression : papier blanc, encre noire, et rien d’autre (le logo est un tampon, à la même encre) ; A4 ou A3 au choix (la
// feuille du patron : A4 ou A5), sans fixer la taille du papier (@page size bloquerait le choix dans la fenêtre
// d’impression).
// Les QR codes sont dessinés au passage du générateur (qr.mjs) : sans l’encodeur, aucune affiche n’est écrite.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { DUREE_MATCH_MS, JOUR_MS } from './donnees.mjs';
import { fil, page, REPERE_DU_PARTAGE } from './gabarits.mjs';
import { paireDInsignes, TAILLES } from './insigne.mjs';
import { dansLOrdre } from './ordre.mjs';
import { feuille } from './scene.mjs';
import { heureDeParis, heureDuJour, jourDeParis, jourEnLettres } from './heure.mjs';
import { adresseDe, cheminDeLaVille, cheminDuBar, debutDe, filDAriane, pageWeb } from './jsonld.mjs';
import { description as decrire, SEMAINE_JOURS, titre as intituler } from './pages.mjs';
import { afficheDeLaPage, datesEnLettres, LONGUEUR_DE_LA_VERSION } from './partage.mjs';
import { svgDuQr } from './qr.mjs';
import { CHEMIN_DE_L_APERCU, CHEMIN_DE_LA_STORY, donneesDeLaStory, empreinteDeLaStory, HAUTEUR_DE_L_APERCU, LARGEUR_DE_L_APERCU } from './story.mjs';
import { capitale, echapper as e } from './texte.mjs';
import { CHEMIN_POUR_TON_SITE, TEXTES_DU_WEEK_END } from './week-end.mjs';

export const CHEMIN_DE_L_AFFICHE = '/matchs/affiche/';
export const cheminDeLAfficheDuBar = (bar) => `${cheminDuBar(bar)}affiche/`;
// Ce que tient une feuille (A4 comme A3, l’A3 en plus grand) ; au-delà, l’affiche passe sur deux pages.
export const LIGNES_PAR_FEUILLE = 14;
// L’affiche de la semaine est indexable à partir de 3 matchs à montrer ; en dessous, noindex (une page mince).
export const MATCHS_POUR_L_INDEX = 3;
export const TEXTES_DES_AFFICHES = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'affiche.json'), 'utf8'));
// L’adresse du QR code de l’affiche ouverte : l’accueil, telle quelle (aucun paramètre de suivi).
export const ADRESSE_DU_QR = adresseDe('/');
export const FEUILLE_DE_STYLE = '/affiche.css';
// À l’écran, les trois feuilles à imprimer sont posées sur la table, sous la lampe : le papier est l’objet de la page.
export const FEUILLE_DE_LA_TABLE = '/affiche-table.css';
// Le bouton « Imprimer » ouvre la fenêtre d’impression (imprimer.js) ; sans script, il ne paraît pas et le mode d’emploi
// dit comment imprimer. Rien n’est envoyé, rien n’est gardé ; sur l’affiche de la semaine, il regarde quelles cases sont cochées, le temps
// de mesurer : elle tient sur une feuille jusqu’à 14 matchs. Des noms longs (« Fulham – Brighton & Hove Albion ») prennent deux lignes : à
// 20 points, onze matchs anglais envoyaient le QR code, seul, sur une seconde feuille (le jury, 22 décembre 2026). Les noms à imprimer (ceux
// des cases cochées, sinon tous) sont donc mesurés à la largeur du papier, et prennent la plus grande taille, de 20 à 12 points, qui tient
// (affiche.css, --nom) ; mesurés encore quand la police arrive, et juste avant l’impression. Au-delà de 14, deux feuilles, à 20 points ; sans
// ce script, 20 points. Ses nombres, en millimètres sur l’A4 (l’A3 agrandit tout) : 94, la largeur d’un nom et de sa compétition, à côté de
// l’heure et de la paire (2,1 par lettre de la compétition, 32 au plus) ; 184, la place des jours entre la tête et le pied ; 10,3, une ligne
// d’une heure seule ; 2,4, ce qui entoure un nom ou un jour.
export const SCRIPT_DE_L_IMPRESSION = '<script src="/imprimer.js" defer></script>';
// La feuille du patron : son adresse et ses textes (feuille-du-patron.json). Sa ligne « Où on en est » suit l’état de
// l’appli (marque.json) : sans la phrase de cet état, ni la feuille, ni le lien qui y mène ; sans l’encodeur des QR
// codes non plus, comme les affiches.
export const CHEMIN_DE_LA_FEUILLE_DU_PATRON = `${CHEMIN_DE_L_AFFICHE}pour-le-patron/`;
export const TEXTES_DE_LA_FEUILLE_DU_PATRON = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'feuille-du-patron.json'), 'utf8'));
export const ouEnEstDuPatron = (marque) => TEXTES_DE_LA_FEUILLE_DU_PATRON.feuille.ouEnEst[marque.appli?.ouverte ? 'ouverte' : 'fermee'];
export const feuilleDuPatronEcrite = ({ qr, marque }) => Boolean(qr && ouEnEstDuPatron(marque));
const lienVersLaFeuilleDuPatron = (ecrite) => (ecrite ? `\n  <p class="regarder-suite"><a href="${CHEMIN_DE_LA_FEUILLE_DU_PATRON}">${e(TEXTES_DE_LA_FEUILLE_DU_PATRON.lien)}</a></p>` : '');

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
const midiDe = (jour) => Date.parse(`${jour}T12:00:00Z`);

// Les sept jours de Paris à partir de celui du passage, comptés sur les dates (comme /matchs/, pages.mjs).
export const joursDeLaSemaine = (maintenant) => {
  const midi = midiDe(jourDeParis(maintenant));
  return Array.from({ length: SEMAINE_JOURS }, (_, i) => new Date(midi + i * JOUR_MS).toISOString().slice(0, 10));
};

// Les matchs de l’affiche : ceux de /matchs/ (en cours ou à venir, dans les sept jours), sans les reportés ni les
// annulés, dans l’ordre des coups d’envoi (le même que /matchs/ : ordre.mjs).
export const matchsDeLAffiche = (donnees) => {
  const jours = joursDeLaSemaine(donnees.maintenant);
  return donnees.matchs
    .filter((m) => m.debut + DUREE_MATCH_MS > donnees.maintenant && jours.includes(jourDeParis(m.debut)) && !m.statut)
    .sort(dansLOrdre);
};

// « Du vendredi 23 au jeudi 29 octobre », « Du vendredi 30 octobre au jeudi 5 novembre ».
const lesDates = (jours) => datesEnLettres(jours[0], jours.at(-1), TEXTES_DES_AFFICHES.feuille.dates);

// ---------- Le moteur : la feuille ----------

// Le logo sur le papier : un tampon rond, à une encre, où le dessin est la réserve : il prend la couleur du papier (contenu/tampon.svg).
export const TAMPON = readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'tampon.svg'), 'utf8').trim()
  .replace('<svg ', '<svg class="affiche-tampon" ').replace('<path ', '<path fill="#0A0B10" ');

// L’heure d’une ligne : « 20:45 » ; une heure provisoire n’est pas écrite (« Heure à confirmer »).
const heureDeLaLigne = (m) => `<time class="affiche-heure${m.heureConfirmee ? '' : ' affiche-heure--a-confirmer'}" datetime="${debutDe(m)}">${e(m.heureConfirmee ? heureDeParis(m.debut) : TEXTES_DES_AFFICHES.feuille.heureAConfirmer)}</time>`;

// Une ligne : l’heure, le match (ses deux insignes, sur le papier de l’affiche : fond clair, puis son nom), la
// compétition. cochable : une case la précède, et l’étiquette est la ligne entière.
const ligne = (m, { cochable }) => {
  const texte = `${heureDeLaLigne(m)} <span class="affiche-match">${paireDInsignes(m.domicile, m.exterieur, { fond: 'light' })}<span class="affiche-match__nom">${e(nomCourt(m))}</span></span> <span class="affiche-competition">${e(m.competition)}</span>`;
  if (!cochable) return `      <li class="affiche-ligne"><span class="affiche-ligne__texte">${texte}</span></li>`;
  const id = `affiche-${m.slug}`;
  return `      <li class="affiche-ligne"><input class="affiche-case" type="checkbox" id="${id}" aria-describedby="jour-${jourDeParis(m.debut)}"><label class="affiche-ligne__texte" for="${id}">${texte}</label></li>`;
};

// Les matchs groupés par jour : le jour à gauche (« Vendredi 23 »), ses matchs à droite. niveau : celui du titre du jour.
const lesJours = (matchs, { cochable, niveau = 4 }) => {
  const jours = [...new Set(matchs.map((m) => jourDeParis(m.debut)))];
  return jours.map((jour) => {
    const [nom, numero] = jourEnLettres(midiDe(jour)).split(' ');
    return `  <section class="affiche-jour" aria-labelledby="jour-${jour}">
    <h${niveau} class="affiche-jour__nom" id="jour-${jour}"><time datetime="${jour}">${e(`${capitale(nom)} ${numero}`)}</time></h${niveau}>
    <ul class="affiche-lignes">
${matchs.filter((m) => jourDeParis(m.debut) === jour).map((m) => ligne(m, { cochable })).join('\n')}
    </ul>
  </section>`;
  }).join('\n');
};

// Le pied : à gauche, les deux lignes à remplir au stylo (blanc : l’indice écrit au-dessus, à l’écran seulement),
// l’appel (l’affiche d’un bar) et la phrase de préparation avec le tampon ; à droite, le QR code et l’adresse qu’il
// ouvre, écrite en clair. Les lignes vides et leur indice sont un dessin : un lecteur d’écran ne les lit pas.
const piedDeLaFeuille = ({ phrase, svg, adresse, appel = '', blanc = '' }) => `  <div class="affiche-pied">
    <div class="affiche-pied__texte">
${blanc ? `      <p class="affiche-stylo" aria-hidden="true">${e(blanc)}</p>
      <ul class="affiche-blanc" aria-hidden="true"><li></li><li></li></ul>\n` : ''}${appel}      <p class="affiche-prepare">${TAMPON}<span>${e(phrase)}</span></p>
    </div>
    <figure class="affiche-qr">
      ${svg}
      <figcaption class="affiche-qr__adresse">${e(adresse)}</figcaption>
    </figure>
  </div>`;

// Le choix du papier : deux boutons radio, sans formulaire, le premier coché. nom : celui des deux boutons ; papiers :
// { a4: 'A4', a3: 'A3, textes plus grands' }, le papier et ses mots ; prefixe : devant l’identifiant de chacun
// (« affiche-a4 »), que lit la feuille de style. L’A3 agrandit tout (affiche.css) ; le papier lui-même se choisit dans la
// fenêtre d’impression.
export const choixDuPapier = ({ nom, prefixe, legende, papiers }) => `<fieldset class="affiche-format">
    <legend>${e(legende)}</legend>
${Object.entries(papiers).map(([papier, mots], i) => `    <label class="affiche-format__choix"><input type="radio" name="${nom}" id="${prefixe}-${papier}" value="${papier}"${i ? '' : ' checked'}> ${e(mots)}</label>`).join('\n')}
  </fieldset>`;
const choixDuFormat = () => {
  const { legende, a4, a3 } = TEXTES_DES_AFFICHES.format;
  return choixDuPapier({ nom: 'affiche-format', prefixe: 'affiche', legende, papiers: { a4, a3 } });
};

export const modeDEmploi = (chapeau, etapes, notes) => `<section class="chap chap--ouvre regarder-section affiche-mode" aria-labelledby="titre-mode">
  <h2 id="titre-mode">${e(TEXTES_DES_AFFICHES.ouverte.modeTitre)}</h2>
  <p class="chap__intro">${e(chapeau)}</p>
  <ol class="regarder-etapes">
${etapes.map((etape) => `    <li>${e(etape)}</li>`).join('\n')}
  </ol>
${notes.map((note) => `  <p class="regarder-note">${e(note)}</p>`).join('\n')}
</section>`;

// Le haut de la table : le titre, une ligne, le seul bouton ambre (« Imprimer ») et le choix du papier. Rien de tout cela
// ne s’imprime (affiche.css masque tout sauf la feuille). partage : le repère du bloc « Partager », sur l’affiche de la semaine seulement.
export const hautDeLaTable = ({ surtitre = '', titre, mot, imprimer = TEXTES_DES_AFFICHES.imprimer, papier = choixDuFormat(), partage = '' }) => `<header class="regarder-tete atelier__tete">
${surtitre ? `  <p class="regarder-surtitre">${e(surtitre)}</p>\n` : ''}  <h1 class="regarder-titre">${e(titre)}</h1>
  <p class="atelier__mot">${e(mot)}</p>
  <div class="atelier__gestes">
  <button type="button" class="scene__bouton" data-imprimer>${e(imprimer)}</button>
  ${papier}
  </div>${partage}
</header>`;

// La page : la même pièce (« p-affiche »), les mêmes feuilles de style, le même script pour les trois. sorte : une classe de
// plus, pour ce qu’une seule a à elle (« p-patron », affiche-table.css).
export const avecLaFeuille = (pageDeBase, { cadre, marque, avecPresse, sorte = '' }) => ({
  ...pageDeBase,
  contenu: page({ cadre, marque, avecPresse, ...pageDeBase, piece: `affiche${sorte ? ` p-${sorte}` : ''}`, feuilles: [FEUILLE_DE_STYLE, FEUILLE_DE_LA_TABLE], scripts: [SCRIPT_DE_L_IMPRESSION] }),
});

// ---------- L’affiche de la semaine, pour tous les bars ----------

// La story de l’affiche, sur la page de l’affiche : son aperçu (celui que montre la page, 360 × 640) et le lien qui donne
// l’image entière. La version dans l’adresse (« ?v=… ») est le début de l’empreinte du dessin : une autre semaine, une
// autre adresse (le navigateur et les apps de messagerie gardent les images).
const NOM_DU_FICHIER_DE_LA_STORY = 'baromatch-affiche-de-la-semaine-story.png';
const sectionDeLaStory = (story, { tuile, signature }) => {
  const t = TEXTES_DES_AFFICHES.story;
  const version = (largeur) => empreinteDeLaStory(story, { tuile, signature, largeur }).slice(0, LONGUEUR_DE_LA_VERSION);
  return `<section class="regarder-section affiche-story" aria-labelledby="titre-story" id="story">
  <h2 id="titre-story">${e(t.titreSection)}</h2>
  <p>${e(t.chapeau)}</p>
  <div class="affiche-story__corps">
    <img class="affiche-story__image" src="${CHEMIN_DE_L_APERCU}?v=${version(LARGEUR_DE_L_APERCU)}" width="${LARGEUR_DE_L_APERCU}" height="${HAUTEUR_DE_L_APERCU}" loading="lazy" decoding="async" alt="${e(story.alt)}">
    <div class="affiche-story__texte">
      <p><a class="affiche-story__telecharger" href="${CHEMIN_DE_LA_STORY}?v=${version(1080)}" download="${NOM_DU_FICHIER_DE_LA_STORY}">${e(t.telecharger)}</a></p>
      <p class="regarder-note">${e(t.note)}</p>
      <p class="regarder-note">${e(t.enregistrer)}</p>
    </div>
  </div>
</section>`;
};


export const fabriquerLAfficheOuverte = ({ donnees, contenu, cadre, avecPresse = false, qr, images = false }) => {
  const { maintenant } = donnees;
  const t = TEXTES_DES_AFFICHES.ouverte;
  const f = TEXTES_DES_AFFICHES.feuille;
  const chemin = CHEMIN_DE_L_AFFICHE;
  const matchs = matchsDeLAffiche(donnees);
  const etapes = [{ nom: contenu.textes.fil.accueil, chemin: '/' }, { nom: contenu.textes.fil.semaine, chemin: '/matchs/' }, { nom: t.fil, chemin }];
  // La story de la même semaine : seulement avec le rendu des images (images) et au moins un match à montrer.
  const nomDuJour = (jour) => {
    const [nom, numero] = jourEnLettres(midiDe(jour)).split(' ');
    return `${capitale(nom)} ${numero}`;
  };
  const story = images && matchs.length ? donneesDeLaStory({
    matchs, jourDe: jourDeParis, nomDuJour, heure: heureDeParis, datesDeLaSemaine: lesDates(joursDeLaSemaine(maintenant)),
    dates: (premier, dernier) => (premier === dernier ? capitale(jourEnLettres(midiDe(premier))) : lesDates([premier, dernier])),
    textes: TEXTES_DES_AFFICHES.story,
  }) : null;
  const titrePage = t.titrePage;
  const desc = t.description;
  // La phrase pour les bars inscrits : seulement quand il en existe au moins un vrai, publié. Puis le lien vers la
  // feuille à laisser au patron, quand elle est écrite.
  const inscrits = `${donnees.bars.length > 0 ? `\n  <p>${e(t.barInscrit)}</p>` : ''}${lienVersLaFeuilleDuPatron(feuilleDuPatronEcrite({ qr, marque: contenu.marque }))}`;
  const apres = `<section class="chap regarder-section" aria-labelledby="titre-apres">
  <h2 id="titre-apres">${e(t.titreApres)}</h2>
  <p class="chap__intro">${e(t.droits)}</p>
  <p class="regarder-suite"><a href="/pour-les-bars.html#proposer">${e(t.proposer)}</a></p>${inscrits}
</section>
<section class="chap regarder-section" aria-labelledby="titre-garder">
  <h2 id="titre-garder">${e(t.titreGarder)}</h2>
  <p class="chap__intro">${e(t.garder)}</p>
  <p class="regarder-suite"><a href="${CHEMIN_POUR_TON_SITE}">${e(TEXTES_DU_WEEK_END.page.lien)}</a></p>
</section>`;
  const corps = `<section class="regarder-section affiche-zone" aria-labelledby="titre-feuille">
${hautDeLaTable({ titre: t.titre, mot: t.mot, partage: `\n${REPERE_DU_PARTAGE}` })}
  <h2 id="titre-feuille" class="visuellement-cache">${e(t.titreFeuille)}</h2>
  <div class="affiche${matchs.length ? '' : ' affiche--vide'}">
  <div class="affiche-tete">
    <h3 class="affiche-titre">${e(f.titre)}</h3>
    <p class="affiche-dates">${e(lesDates(joursDeLaSemaine(maintenant)))}</p>
  </div>
${matchs.length ? lesJours(matchs, { cochable: true }) : `  <p class="affiche-vide">${e(t.sansMatch)}</p>`}
${piedDeLaFeuille({ phrase: remplir(f.prepare, { jour: jourEnLettres(maintenant) }), svg: svgDuQr(qr.matrice(ADRESSE_DU_QR), { etiquette: f.qr }), adresse: f.adresse, blanc: f.stylo })}
  </div>
</section>
${story ? `${sectionDeLaStory(story, { tuile: cadre.tuile, signature: images.signature })}\n` : ''}${feuille({ fil: fil(etapes), pages: [modeDEmploi(t.chapeau, t.etapes, [t.deuxPages]), apres] })}`;
  // Celle que voit un bar à qui on envoie le lien : ce qu’elle est, ses dates et trois de ses matchs (refaite quand ils
  // changent, partage.jpg?v=…). Sans le rendu des images (images false), l’image générale du site.
  const partage = { sorte: 'affiche', dates: lesDates(joursDeLaSemaine(maintenant)), matchs, maintenant };
  const { carte, image } = afficheDeLaPage(chemin, partage, { images, textes: contenu.textes });
  // Indexable même sans aucun vrai bar publié : c’est un outil, fait des vrais matchs de la semaine (leurs vraies
  // heures), qui ne dit d’aucun bar qu’il est sur Baromatch. Exception à la règle « pas de vrai bar, pas d’index »,
  // voulue (tests/affiche.spec.mjs la vérifie). Mais avec moins de 3 matchs à montrer, la page est mince :
  // lisible, en noindex et hors du plan du site.
  return {
    ...avecLaFeuille({
      type: 'affiche', cle: 'affiche', date: null, chemin, indexable: matchs.length >= MATCHS_POUR_L_INDEX, titre: titrePage, description: desc, barsNommes: [],
      jsonld: [pageWeb({ chemin, titre: titrePage, description: desc }), filDAriane(etapes)],
      corps, image, partage: { message: t.messageDuPartage },
    }, { cadre, marque: contenu.marque, avecPresse }),
    carte, ...(image ? { imageDePartage: image } : {}), ...(story ? { story } : {}),
  };
};

// ---------- L’affiche d’un bar publié ----------

// « Ce soir, on diffuse le match. » le jour même (« Aujourd’hui » pour un coup d’envoi avant 17 h ou une heure à
// confirmer), sinon « Ici, on diffuse le match. », vrai tant que l’affiche reste au mur. Le jour et l’heure du match
// sont toujours écrits dessous, en entier : une affiche du jour même, encore au mur le lendemain, ne trompe personne.
const annonce = (soiree, maintenant) => {
  const t = TEXTES_DES_AFFICHES.bar;
  if (!soiree || jourDeParis(soiree.match.debut) !== jourDeParis(maintenant)) return t.ici;
  return soiree.match.heureConfirmee && heureDuJour(soiree.match.debut) >= 17 ? t.ceSoir : t.aujourdhui;
};

export const fabriquerLAfficheDuBar = ({ bar, donnees, contenu, cadre, avecPresse = false, qr }) => {
  const { maintenant } = donnees;
  const { marque, textes } = contenu;
  const t = TEXTES_DES_AFFICHES.bar;
  const chemin = cheminDeLAfficheDuBar(bar);
  const jours = joursDeLaSemaine(maintenant);
  // Ses soirées à venir (ou en cours), sans les matchs reportés ou annulés.
  const soirees = bar.soirees.filter((s) => s.match.debut + DUREE_MATCH_MS > maintenant && !s.match.statut).sort((a, b) => dansLOrdre(a.match, b.match));
  const prochaine = soirees[0] ?? null;
  const suivantes = soirees.slice(1).filter((s) => jours.includes(jourDeParis(s.match.debut))).slice(0, LIGNES_PAR_FEUILLE / 2).map((s) => s.match);
  const etapes = [
    { nom: textes.fil.accueil, chemin: '/' }, { nom: textes.fil.villes, chemin: '/regarder-le-match/' },
    { nom: bar.ville.nom, chemin: cheminDeLaVille(bar.ville) }, { nom: bar.nom, chemin: cheminDuBar(bar) }, { nom: t.fil, chemin },
  ];
  const nom = remplir(t.titrePage, { bar: bar.nom });
  const titrePage = intituler(`${nom} — Baromatch`, nom, `${bar.nom.slice(0, 40)} : son affiche`);
  const desc = decrire(
    `${bar.nom}, ${bar.quartier} : son affiche à imprimer, avec ${prochaine ? `sa prochaine soirée de match (${nomCourt(prochaine.match)}, ${jourEnLettres(prochaine.match.debut)})` : 'ses soirées de match'} et un QR code vers sa page Baromatch, en A4 ou en A3.`,
    `${bar.nom.slice(0, 60)} : son affiche à imprimer, ses soirées de match et un QR code vers sa page Baromatch, en A4 ou en A3.`,
  );
  const ouverte = Boolean(marque.appli?.ouverte);
  const appel = `      <p class="affiche-appel">${e(ouverte ? t.ouverte : t.fermee)}</p>
      <p class="affiche-appel__suite">${e(ouverte ? t.ouverteSuite : t.fermeeSuite)}</p>
`;
  const adresse = adresseDe(cheminDuBar(bar));
  const corps = `<section class="regarder-section affiche-zone" aria-labelledby="titre-feuille">
${hautDeLaTable({ surtitre: bar.quartier, titre: remplir(t.titre, { bar: bar.nom }), mot: t.mot })}
  <h2 id="titre-feuille" class="visuellement-cache">${e(t.titreFeuille)}</h2>
  <div class="affiche affiche--bar">
  <div class="affiche-tete">
    <p class="affiche-bar">${e(bar.nom)}</p>
    <h3 class="affiche-titre">${e(annonce(prochaine, maintenant))}</h3>
${prochaine ? `    <p class="affiche-prochain"><span class="affiche-prochain__match">${paireDInsignes(prochaine.match.domicile, prochaine.match.exterieur, { taille: TAILLES.entete, fond: 'light' })}${e(nomCourt(prochaine.match))}</span> <span class="affiche-prochain__quand">${e(capitale(jourEnLettres(prochaine.match.debut)))} · ${heureDeLaLigne(prochaine.match)}</span> <span class="affiche-competition">${e(prochaine.match.competition)}</span></p>\n` : ''}  </div>
${suivantes.length ? `  <h4 class="affiche-sous-titre">${e(t.suivantes)}</h4>\n${lesJours(suivantes, { cochable: false, niveau: 5 })}\n` : ''}${piedDeLaFeuille({ phrase: remplir(t.prepare, { jour: jourEnLettres(maintenant) }), svg: svgDuQr(qr.matrice(adresse), { etiquette: remplir(t.qr, { bar: bar.nom }) }), adresse: adresse.replace(/^https:\/\//, ''), appel })}
  </div>
</section>
${feuille({ fil: fil(etapes), pages: [modeDEmploi(t.chapeau, t.etapes, [t.miseAJour])] })}`;
  // Une page utilitaire, à imprimer : jamais dans l’index ni dans le plan du site (la page du bar, elle, y est).
  return avecLaFeuille({
    type: 'affiche-bar', cle: bar.slug, date: null, chemin, indexable: false, titre: titrePage, description: desc, barsNommes: [bar.id],
    jsonld: [pageWeb({ chemin, titre: titrePage, description: desc }), filDAriane(etapes)],
    corps,
  }, { cadre, marque, avecPresse });
};

// Le lien de la page d’un bar vers son affiche (pages.mjs le reçoit seulement quand les affiches sont écrites).
export const lienVersLAffiche = (bar) => `<p class="regarder-suite"><a href="${cheminDeLAfficheDuBar(bar)}">${e(TEXTES_DES_AFFICHES.bar.lien)}</a></p>`;
// Le lien de la semaine (/matchs/) vers l’affiche de ses matchs, un lien seul (pages.mjs, de même).
export const lienVersLAfficheDeLaSemaine = () => `<p class="regarder-suite"><a href="${CHEMIN_DE_L_AFFICHE}">${e(TEXTES_DES_AFFICHES.ouverte.lienSemaine)}</a></p>`;

// Toutes les affiches d’un passage : l’affiche ouverte et celle de chaque vrai bar publié. Sans encodeur de QR code
// (qr null), aucune.
export const fabriquerLesAffiches = ({ donnees, contenu, cadre, avecPresse = false, qr, images = false }) => {
  if (!qr) return [];
  return [
    fabriquerLAfficheOuverte({ donnees, contenu, cadre, avecPresse, qr, images }),
    ...donnees.bars.map((bar) => fabriquerLAfficheDuBar({ bar, donnees, contenu, cadre, avecPresse, qr })),
  ];
};

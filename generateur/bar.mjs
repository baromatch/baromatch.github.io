// La page d’un bar publié (/bar/<slug>/), mise en scène (scene.mjs) : la devanture d’un bar en carton, la nuit, SON nom
// imprimé sur l’enseigne, son prochain match en affiche dans la vitrine ; puis, sur le papier, ses soirées (le jour d’abord,
// l’heure en grand), son adresse, ce qu’il dit de lui, « Partager », et le bloc du patron. La devanture n’est jamais un dessin
// du vrai bar : c’est la même pour tous. La page ne dit rien que le bar n’ait dit. Un bar parti : la même devanture éteinte,
// l’enseigne nue. Ce fichier écrit le corps ; pages.mjs dit quand et avec quelles données (titres, index, robots).
import { couperEnDeux, largeurDAffiche } from './ajuster.mjs';
import { APPLI_FERMEE, MAGASINS, texteSelonLEtat, TEXTES_DE_L_APPLI } from './appli.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { appel, atouts, offre, REPERE_DU_PARTAGE } from './gabarits.mjs';
import { heureDeParis, jourEnLettres } from './heure.mjs';
import { paireDInsignes } from './insigne.mjs';
import { ancreDeLaSoiree, cheminDeLaVille, cheminDuMatch, debutDe } from './jsonld.mjs';
import { chapitre, feuille, scene, titreEnLignes } from './scene.mjs';
import { capitale, echapper as e } from './texte.mjs';

export const FEUILLE_DU_BAR = '/bar.css';

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');

// ---------- L’enseigne ----------

// Le bandeau de la devanture, dans les unités de la photo (1200 × 1020) : son milieu, la largeur où les lettres tiennent, et le
// corps le plus grand, sur une ligne puis sur deux (les deux lignes à un demi-interligne du milieu).
const ENSEIGNE = { x: 587.2, y: 169.5, large: 900, une: 104, deux: 62, interligne: 60 };
const arrondi = (n) => Math.round(n * 10) / 10;
// Le nom tient toujours : sur une ligne tant qu’il y reste gros, sinon sur deux. Sa largeur se calcule avec les avances de la
// police (ajuster.mjs) ; quand c’est elle qui décide du corps, textLength la tient même avec la police de repli.
export const lignesDeLEnseigne = (nom) => {
  const corps = (lignes, max) => Math.min(max, ENSEIGNE.large / Math.max(...lignes.map(largeurDAffiche)));
  let lignes = [nom];
  let taille = corps(lignes, ENSEIGNE.une);
  const deux = couperEnDeux(nom);
  if (taille < 72 && deux.length === 2 && corps(deux, ENSEIGNE.deux) > taille) {
    lignes = deux;
    taille = corps(deux, ENSEIGNE.deux);
  }
  return { lignes, taille: arrondi(taille) };
};
const enseigne = (nom) => {
  const { lignes, taille } = lignesDeLEnseigne(nom);
  const texte = lignes.map((l, i) => {
    const serre = largeurDAffiche(l) * taille > ENSEIGNE.large - 2 ? ` textLength="${ENSEIGNE.large}" lengthAdjust="spacingAndGlyphs"` : '';
    const y = (i - (lignes.length - 1) / 2) * ENSEIGNE.interligne;
    return `<text y="${arrondi(y)}" dy=".35em" font-size="${taille}"${serre}>${e(l)}</text>`;
  }).join('');
  return `<svg class="devanture__enseigne" viewBox="0 0 1200 1020" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false"><g transform="matrix(1 -.0081 0 1 ${ENSEIGNE.x} ${ENSEIGNE.y})">${texte}</g></svg>`;
};

// La photo de la devanture, allumée ou éteinte. Décorative : son nom est le titre de la page.
// Au téléphone, la devanture allumée se charge en 800 px (7 Ko au lieu de 15) : la page reste sous 160 Kio.
const tailles = (ext) => `srcset="/img/carton/devanture-800.${ext} 800w, /img/carton/devanture.${ext} 1200w" sizes="(min-width: 900px) 58vw, 108vw"`;
const photo = (fichier) => {
  const allumee = fichier === 'devanture';
  return `<picture aria-hidden="true"><source type="image/avif" ${allumee ? tailles('avif') : `srcset="/img/carton/${fichier}.avif"`}><img src="/img/carton/${fichier}.webp"${allumee ? ` ${tailles('webp')}` : ''} width="1200" height="1020" fetchpriority="high" alt=""></picture>`;
};

// ---------- La scène ----------

// Le nom en titre d’affiche : une ligne, ou deux quand le nom est long. Sa plus grande taille est dans bar.css.
const titre = (nom) => titreEnLignes(largeurDAffiche(nom) > 6.4 ? couperEnDeux(nom) : [nom], { classe: 'bar__nom' });

// L’affiche du prochain match, scotchée dans la vitrine : un lien vers sa page quand il en a une.
const affiche = (match, avecPage) => {
  const dessin = afficheDuMatch(match, { niveau: 'span', jours: null, classe: 'belle--petite' });
  return avecPage ? `\n<a class="devanture__affiche j7" href="${cheminDuMatch(match)}">${dessin}</a>` : `\n<div class="devanture__affiche j7">${dessin}</div>`;
};

// « On t’écrit quand l’appli ouvre dans ta ville. Gratuite, en test sur iPhone et Android. » : la ligne de l’accueil (appli.json), selon marque.json.
const ETAT_DE_L_APPLI = TEXTES_DE_L_APPLI.phrases.find((p) => p.nom === 'l’accueil : l’état, sous l’action');
// Les liens des magasins tels que la page les emploie (appel, gabarits.mjs) : sans les revérifier, pour qu’une adresse
// inattendue n’arrête pas la fabrication des pages (la commande du cadre, elle, la refuse).
const magasinsDe = (marque) => MAGASINS.filter((m) => marque.appli?.[m.cle]);
const etatDeLAppli = (marque) => {
  const ouverts = marque.appli?.ouverte ? magasinsDe(marque) : [];
  const etat = ouverts.length
    ? { ouverte: true, cas: ouverts.length === 2 ? 'les deux' : ouverts[0].cle, liens: Object.fromEntries(ouverts.map((m) => [m.cle, marque.appli[m.cle]])) }
    : APPLI_FERMEE;
  return texteSelonLEtat(ETAT_DE_L_APPLI, etat, 'page').replace(/<\/p>$/, '');
};

// Le seul bouton ambre. L’appli fermée : « Me prévenir ». Ouverte : garder sa place (le store, quand il n’y en a qu’un ;
// sinon le bas des soirées, où sont les deux).
const bouton = (marque, textes, { avecSoiree }) => {
  if (!marque.appli?.ouverte) return `<a class="scene__bouton" href="/#attente">${e(textes.match.prevenir)}</a>`;
  const magasins = magasinsDe(marque).map((m) => marque.appli[m.cle]);
  return `<a class="scene__bouton" href="${e(magasins.length === 1 ? magasins[0] : '#garder')}">${e(avecSoiree ? textes.appel.ouverte.texte : textes.appel.ouverte.texteSansBar)}</a>`;
};

// Le match qu’on annonce en tête : la première soirée qui se joue (ni reportée ni annulée).
const laProchaine = (soirees) => soirees.find((s) => !s.match.statut) ?? null;

const quandDeLaScene = (soirees, textes) => {
  const prochaine = laProchaine(soirees);
  if (!prochaine) {
    // Toutes reportées ou annulées : la page dit quel match, et ce qui lui arrive.
    const premiere = soirees[0]?.match;
    const dit = premiere ? `${premiere.domicile.court} – ${premiere.exterieur.court} : ${textes.match[premiere.statut].toLowerCase()}.` : textes.bar.sansSoiree;
    return `<p class="scene__quand">${e(dit)}</p>`;
  }
  const { match } = prochaine;
  const quand = `${capitale(jourEnLettres(match.debut))} · ${match.heureConfirmee ? heureDeParis(match.debut) : textes.match.aConfirmer}`;
  return `<p class="scene__quand"><small>${e(textes.bar.prochaine)}</small> <time datetime="${debutDe(match)}">${e(quand)}</time></p>`;
};

const laScene = (bar, soirees, { textes, marque, aUnePage }) => {
  const prochaine = laProchaine(soirees);
  return scene({
    classe: 'bar',
    dedans: `<div class="bar__tete">
<p class="bar__ou page">${e(bar.quartier)}</p>
${titre(bar.nom)}
</div>
<div class="devanture">${photo('devanture')}${enseigne(bar.nom)}${prochaine ? affiche(prochaine.match, aUnePage(prochaine.match)) : ''}
</div>
<div class="scene__mots page">
${quandDeLaScene(soirees, textes)}
${bouton(marque, textes, { avecSoiree: Boolean(prochaine) })}
<p class="scene__etat">${etatDeLAppli(marque)}</p>
<p class="scene__phrase">${e(textes.match.quoi)}</p>
</div>`,
  });
};

// ---------- La feuille ----------

// Une soirée : le jour, puis l’heure en grand, le match, sa compétition, ses places (l’appli ouverte), son offre.
const laSoiree = (s, { textes, aUnePage, placesDe }) => {
  const { match } = s;
  const nom = `${match.domicile.court} – ${match.exterieur.court}`;
  const heure = match.heureConfirmee ? heureDeParis(match.debut) : textes.match.aConfirmer;
  const places = placesDe(s);
  const statut = match.statut ? ` · <strong>${e(textes.match[match.statut])}</strong>` : '';
  return [
    `<li class="regarder-carte soiree" id="${ancreDeLaSoiree(match)}">`,
    `<p class="soiree__quand"><time datetime="${debutDe(match)}"><span class="soiree__jour">${e(capitale(jourEnLettres(match.debut)))}</span> <span class="soiree__heure${match.heureConfirmee ? '' : ' soiree__heure--mots'}">${e(heure)}</span></time></p>`,
    `<h3 class="regarder-carte__nom">${paireDInsignes(match.domicile, match.exterieur, { fond: 'light' })}${aUnePage(match) ? `<a href="${cheminDuMatch(match)}">${e(nom)}</a>` : e(nom)}</h3>`,
    `<p class="regarder-carte__lieu">${e(match.competition)}${statut}</p>`,
    places && `<p class="regarder-carte__places"${places.jusqua ? ` data-jusqua="${e(places.jusqua)}" data-sinon="${e(places.sinon)}"` : ''}>${e(places.phrase)}</p>`,
    offre(s.offre, textes),
    '</li>',
  ].filter(Boolean).join('\n');
};

// L’adresse telle que le bar l’a donnée : la rue en grand, le reste dessous.
const adresseDuBar = (bar) => {
  const suite = bar.adresse.startsWith(bar.rue) ? bar.adresse.slice(bar.rue.length).replace(/^[,\s]+/, '') : '';
  return `<address class="adresse">${suite ? `<b>${e(bar.rue)}</b><span class="visuellement-cache">, </span><span>${e(suite)}</span>` : `<b>${e(bar.adresse)}</b>`}</address>`;
};

// places : la phrase des places d’une soirée (pages.mjs ; rien, l’appli fermée) ; lienArrondissement, patron : du HTML.
export const corpsDuBar = (bar, {
  soirees, textes, marque, fil, aUnePage, placesDe, lienArrondissement = '', patron = '',
}) => {
  const ouverte = Boolean(marque.appli?.ouverte);
  const lesSoirees = soirees.length
    ? `<ul class="regarder-cartes soirees">\n${soirees.map((s) => laSoiree(s, { textes, aUnePage, placesDe })).join('\n')}\n</ul>${ouverte ? `\n<p class="regarder-note">${e(textes.places)}</p>` : ''}`
    : `<p class="chap__intro">${e(textes.bar.sansSoiree)}</p>`;
  // L’appli ouverte : les deux magasins, là où le bouton du haut mène.
  const garder = ouverte ? `\n<div id="garder">\n${appel(marque, textes, { sansBar: !soirees.length })}\n</div>` : '';
  const ce = atouts(bar, textes);
  return `${laScene(bar, soirees, { textes, marque, aUnePage })}
${feuille({
    fil,
    pages: [
      chapitre({ id: 'titre-soirees', classe: 'chap--ouvre', titre: textes.bar.titreSoirees, corps: `${lesSoirees}${garder}${lienArrondissement ? `\n<ul class="sommaire">\n<li>${lienArrondissement}</li>\n</ul>` : ''}` }),
      `${chapitre({ id: 'titre-adresse', classe: 'chap--ouvre', titre: textes.bar.titreAdresse, corps: adresseDuBar(bar) })}
${ce ? `${chapitre({ id: 'titre-atouts', titre: textes.bar.titreAtouts, corps: ce })}\n` : ''}${REPERE_DU_PARTAGE}
${patron}`,
    ],
  })}`;
};

// Un bar qui n’est plus publié : rien de lui. La devanture éteinte, la phrase, et sa ville.
export const corpsDuBarParti = (ville, { textes, fil }) => {
  const titreVille = remplir(textes.ville.titre, { ville: ville.nom });
  const suite = remplir(textes.bar.partiSuite, { ville: ville.nom });
  return `${scene({
    classe: 'bar scene--parti',
    dedans: `<div class="bar__tete">
${titreEnLignes(couperEnDeux(textes.bar.parti), { classe: 'bar__nom' })}
</div>
<div class="devanture">${photo('devanture-nuit')}</div>`,
  })}
${feuille({
    fil,
    pages: [`<section class="chap chap--ouvre regarder-section regarder-passe" aria-labelledby="titre-parti">
<h2 id="titre-parti">${e(titreVille)}</h2>
<p class="chap__intro">${e(suite)}</p>
<ul class="sommaire">
<li class="regarder-suite"><a href="${cheminDeLaVille(ville)}">${e(titreVille)}</a></li>
</ul>
</section>`],
  })}`;
};

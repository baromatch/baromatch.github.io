// La page d’un bar publié (/bar/<slug>/), mise en scène (scene.mjs) : comment y aller, puis ce qu’il passe. Son nom ; la pièce de
// son arrondissement, découpée dans le carton (ville-en-carton.mjs) ; à côté, la station qu’il a confirmée, ses lignes, la marche et
// la rue ; puis, sur un papier, ses trois prochains matchs (le jour, le match, l’heure en grand) et un seul bouton ambre. Sans
// station confirmée, le nom du quartier prend sa place. La feuille dit le reste : les soirées suivantes, les offres, les places,
// l’adresse et la source du métro, ce que le bar dit de lui, « Partager », et le bloc du patron. La page ne dit rien que le bar n’ait
// dit. Un bar parti : une devanture éteinte, sans son nom. Ce fichier écrit le corps ; pages.mjs dit quand et avec quelles données.
import { readFileSync } from 'node:fs';
import { classesDeLaLigne, couperEnDeux, largeurDAffiche } from './ajuster.mjs';
import { APPLI_FERMEE, MAGASINS, texteSelonLEtat, TEXTES_DE_L_APPLI } from './appli.mjs';
import { deDuNom } from './clubs.mjs';
import { appel, atouts, offre, REPERE_DU_PARTAGE } from './gabarits.mjs';
import { heureDeParis, jourEnLettres } from './heure.mjs';
import { paireDInsignes } from './insigne.mjs';
import { ancreDeLaSoiree, cheminDeLaVille, cheminDuMatch, debutDe } from './jsonld.mjs';
import { chapitre, feuille, scene, titreEnLignes } from './scene.mjs';
import { capitale, echapper as e } from './texte.mjs';
import { NOMBRE, pieceEnMain } from './ville-en-carton.mjs';

export const FEUILLE_DU_BAR = '/bar.css';

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');

// ---------- La scène ----------

// Le nom en titre d’affiche : une ligne, ou deux quand le nom est long. Sa plus grande taille est dans bar.css.
const titre = (nom) => titreEnLignes(largeurDAffiche(nom) > 6.4 ? couperEnDeux(nom) : [nom], { classe: 'bar__nom' });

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

// Combien de matchs au premier écran ; les suivants sont sur la feuille.
const EN_TETE = 3;
const enListe = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0] ?? '');
const nomDuMatch = (match) => `${match.domicile.court} – ${match.exterieur.court}`;
const lien = (match, aUnePage, texte) => (aUnePage(match) ? `<a href="${cheminDuMatch(match)}">${e(texte)}</a>` : e(texte));

// La pièce de l’arrondissement, sur une page de bar : un dessin, sans les liens de ses voisins (ils sont sur la page du quartier).
const pierre = ({ ville, arrondissement }) => {
  const n = ville.cle === 'paris' ? arrondissement?.numero : null;
  if (!Number.isInteger(n) || n < 1 || n > NOMBRE) return '';
  return `<div class="bar__pierre">${pieceEnMain(n, { adresse: () => '' }).replace(/<a href=""[^>]*>/g, '<g>').replaceAll('</a>', '</g>')}</div>\n`;
};
// Les lignes que le site sait colorer (bar.css) ; une autre s’écrit sans couleur.
const LIGNES = new Set(['1', '2', '3', '3bis', '4', '5', '6', '7', '7bis', '8', '9', '10', '11', '12', '13', '14']);
const ligneDeMetro = (l) => `<li${LIGNES.has(l) ? ` class="metro metro--${l}"` : ' class="metro"'}>${/^\d+bis$/.test(l) ? `${l.slice(0, -3)}<small>bis</small>` : e(l)}</li>`;
// Un nom d’endroit en grand, à la largeur de sa colonne : une ligne, ou deux quand il est long. Le trait d’union d’une station
// (« Barbès - Rochechouart ») reste au bout de la première.
const enGrand = (nom) => (largeurDAffiche(nom) > 5 ? couperEnDeux(nom.replace(/ - /g, '\u00a0- ')) : [nom]).map((l) => `<span class="${classesDeLaLigne(l)}">${e(l)}</span>`).join(' ');
// Comment y aller : la station que le bar a confirmée, ses lignes, la marche, la rue. Sans elle, son quartier et la rue.
const leChemin = (bar, textes) => {
  const { metro } = bar;
  const t = textes.bar;
  const station = metro && `<b class="bar__ou"><span class="visuellement-cache">${e(t.metro)} </span>${enGrand(metro.station)}</b>
${metro.lignes.length ? `<ul class="metros" aria-label="${e(metro.lignes.length > 1 ? t.lignes : t.ligne)}">${metro.lignes.map(ligneDeMetro).join('')}</ul>\n` : ''}<span>${e(remplir(t.marche, { minutes: metro.minutes }))}</span>`;
  const dessin = pierre(bar);
  return `<div class="bar__chemin page${dessin ? '' : ' bar__chemin--nu'}">
${dessin}<div class="bar__mots">${station || `<b class="bar__ou">${enGrand(bar.quartier)}</b>`}
<span class="bar__rue">${e(bar.rue)}</span></div>
</div>`;
};

// « Avec les supporters du Barça » : la forme de clubs.json, sinon la règle du français ; une sélection garde son nom seul.
const CLUBS = JSON.parse(readFileSync(new URL('./contenu/clubs.json', import.meta.url), 'utf8'));
const leursSupporters = ({ cle, court, slug }, t) => (/^nt-/.test(slug ?? '')
  ? remplir(t.coteSupporters, { nom: court })
  : remplir(t.avecSupporters, { de: CLUBS[cle]?.de ?? deDuNom(court) }));

// Un match du programme : le jour et la compétition, le match, son heure en grand. avecQui : ses supporters, quand ils ne sont pas les
// mêmes tous les soirs (sinon, le bas du papier le dit une fois).
const laLigne = (s, { textes, aUnePage, ancre, avecQui }) => {
  const { match } = s;
  const heure = match.statut ? textes.match[`${match.statut}Court`] : match.heureConfirmee ? heureDeParis(match.debut) : textes.match.aConfirmer;
  return `<li${ancre ? ` id="${ancreDeLaSoiree(match)}"` : ''}><time datetime="${debutDe(match)}"><span class="prog__jour">${e(capitale(jourEnLettres(match.debut)))} <span class="prog__comp">${e(match.competition)}</span></span> <span class="prog__heure${match.heureConfirmee && !match.statut ? '' : ' prog__heure--mots'}">${e(heure)}</span></time>
${paireDInsignes(match.domicile, match.exterieur, { fond: 'light' })}<b class="prog__match">${lien(match, aUnePage, nomDuMatch(match))}</b>${avecQui && s.supporters ? `
<span class="prog__qui">${e(leursSupporters(s.supporters, textes.bar))}</span>` : ''}</li>`;
};

// enBas : la feuille redit ces soirées (elles ont une offre ou des places) ; elle porte alors leurs ancres.
const laScene = (bar, soirees, { textes, marque, aUnePage, enBas }) => {
  const enTete = soirees.slice(0, EN_TETE);
  const recus = new Set(enTete.map((s) => s.supporters?.court));
  const toujours = recus.size === 1 && enTete[0].supporters ? `<span>${e(leursSupporters(enTete[0].supporters, textes.bar))}.</span>` : '';
  const prevues = enTete.filter((s) => !s.match.statut).length;
  const confirme = prevues === enTete.length ? e(prevues > 1 ? textes.bar.confirmes : textes.bar.confirme) : '';
  const suite = soirees.length > EN_TETE ? `<a href="#titre-soirees">${e(textes.bar.laSuite)}</a>` : '';
  const programme = enTete.length
    ? `<div class="prog">
<ul>
${enTete.map((s) => laLigne(s, { textes, aUnePage, ancre: !enBas, avecQui: !toujours })).join('\n')}
</ul>${toujours || confirme || suite ? `\n<p class="prog__dit">${[toujours, confirme, suite].filter(Boolean).join(' ')}</p>` : ''}
</div>`
    : `<p class="scene__quand">${e(textes.bar.sansSoiree)}</p>`;
  return scene({
    classe: 'bar',
    dedans: `<div class="bar__tete">
${titre(bar.nom)}
</div>
${leChemin(bar, textes)}
<div class="scene__mots page">
${programme}
${bouton(marque, textes, { avecSoiree: Boolean(soirees.some((s) => !s.match.statut)) })}
<p class="scene__etat">${etatDeLAppli(marque)}</p>
</div>`,
  });
};

// ---------- La feuille ----------

// Une soirée : le jour, puis l’heure en grand, le match, sa compétition, ses places (l’appli ouverte), son offre.
const laSoiree = (s, { textes, aUnePage, placesDe }) => {
  const { match } = s;
  const heure = match.heureConfirmee ? heureDeParis(match.debut) : textes.match.aConfirmer;
  const places = placesDe(s);
  const statut = match.statut ? ` · <strong>${e(textes.match[match.statut])}</strong>` : '';
  return [
    `<li class="regarder-carte soiree" id="${ancreDeLaSoiree(match)}">`,
    `<p class="soiree__quand"><time datetime="${debutDe(match)}"><span class="soiree__jour">${e(capitale(jourEnLettres(match.debut)))}</span> <span class="soiree__heure${match.heureConfirmee ? '' : ' soiree__heure--mots'}">${e(heure)}</span></time></p>`,
    `<h3 class="regarder-carte__nom">${paireDInsignes(match.domicile, match.exterieur, { fond: 'light' })}${lien(match, aUnePage, nomDuMatch(match))}</h3>`,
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

// Le métro en une phrase, et sous elle la source que la licence de ces données demande.
const metroDuBar = ({ metro }, t) => (metro ? `
<p class="adresse__metro">${e(remplir(metro.lignes.length > 1 ? t.yAllerLignes : metro.lignes.length ? t.yAllerLigne : t.yAller, { station: metro.station, minutes: metro.minutes, lignes: enListe(metro.lignes) }))}</p>${metro.source ? `
<p class="regarder-note adresse__source">${e(metro.source)}</p>` : ''}` : '');

// places : la phrase des places d’une soirée (pages.mjs ; rien, l’appli fermée) ; lienArrondissement, patron : du HTML.
export const corpsDuBar = (bar, {
  soirees, textes, marque, fil, aUnePage, placesDe, lienArrondissement = '', patron = '',
}) => {
  const ouverte = Boolean(marque.appli?.ouverte);
  // La feuille ne redit les matchs du premier écran que s’ils ont plus à dire (une offre, des places) ; sinon, elle dit les suivants.
  const enBas = soirees.some((s) => s.offre || placesDe(s));
  const aDire = enBas ? soirees : soirees.slice(EN_TETE);
  const lesSoirees = aDire.length
    ? `<ul class="regarder-cartes soirees">\n${aDire.map((s) => laSoiree(s, { textes, aUnePage, placesDe })).join('\n')}\n</ul>${ouverte ? `\n<p class="regarder-note">${e(textes.places)}</p>` : ''}`
    : '';
  // L’appli ouverte : les deux magasins, là où le bouton du haut mène.
  const garder = ouverte ? `\n<div id="garder">\n${appel(marque, textes, { sansBar: !soirees.length })}\n</div>` : '';
  const suite = `${garder}${lienArrondissement ? `\n<ul class="sommaire">\n<li>${lienArrondissement}</li>\n</ul>` : ''}`;
  const ce = atouts(bar, textes);
  const adresse = (apres = '') => chapitre({ id: 'titre-adresse', classe: 'chap--ouvre', titre: textes.bar.titreAdresse, corps: `${adresseDuBar(bar)}${metroDuBar(bar, textes.bar)}${apres}` });
  const surPlace = ce ? chapitre({ id: 'titre-atouts', titre: textes.bar.titreAtouts, corps: ce }) : '';
  const fin = `${REPERE_DU_PARTAGE}\n${patron}`;
  return `${laScene(bar, soirees, { textes, marque, aUnePage, enBas })}
${feuille({
    fil,
    pages: lesSoirees
      ? [
        chapitre({ id: 'titre-soirees', classe: 'chap--ouvre', titre: enBas ? textes.bar.titreSoirees : textes.bar.titreSuite, corps: `${lesSoirees}${suite}` }),
        [adresse(), surPlace, fin].filter(Boolean).join('\n'),
      ]
      : [[adresse(suite), surPlace].filter(Boolean).join('\n'), fin],
  })}`;
};

// La devanture éteinte d’un bar parti. Décorative : le titre dit tout.
const DEVANTURE_ETEINTE = '<picture aria-hidden="true"><source type="image/avif" srcset="/img/carton/devanture-nuit.avif"><img src="/img/carton/devanture-nuit.webp" width="1200" height="1020" fetchpriority="high" alt=""></picture>';

// Un bar qui n’est plus publié : rien de lui. La devanture éteinte, la phrase, et sa ville.
export const corpsDuBarParti = (ville, { textes, fil }) => {
  const titreVille = remplir(textes.ville.titre, { ville: ville.nom });
  const suite = remplir(textes.bar.partiSuite, { ville: ville.nom });
  return `${scene({
    classe: 'bar scene--parti',
    dedans: `<div class="bar__tete">
${titreEnLignes(couperEnDeux(textes.bar.parti), { classe: 'bar__nom' })}
</div>
<div class="devanture">${DEVANTURE_ETEINTE}</div>`,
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

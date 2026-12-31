// Les pages des villes (/regarder-le-match/paris/, /lyon/…) et leur liste (/regarder-le-match/), mises en scène (scene.mjs) :
// - Paris : la ville découpée dans le carton (ville-en-carton.mjs). Vingt pièces, vingt liens : sous le doigt, la tienne se
//   soulève. Une pièce s’allume de l’intérieur quand un bar publié est dans l’arrondissement, et pour aucune autre raison ;
// - une autre ville : un sous-bock imprimé à son nom, avec le disque de son club, dans la lumière de ses couleurs. La page dit
//   simplement que Baromatch commence à Paris, et n’a pas de date pour elle ;
// - la liste : les sous-bocks des villes sur la table, Paris le plus grand, chacun un lien.
// Puis la feuille : les vingt numéros (quartiers.mjs), les soirées à venir ou les prochains matchs des clubs de la ville, ses bars
// (ou le fait qu’il n’y en a pas encore), la liste d’attente, le guide écrit, les questions.
// Ce fichier écrit le corps des pages ; pages.mjs dit leurs titres, leur index et leurs données structurées.
// Le mouvement (paris.css, arrondissement.css, autres-villes.css ; rien sous « réduire les animations » ; l’opacité et le transform seuls) : à l’arrivée sur Paris, une vague court
// dans la ville, une fois, en moins de deux secondes, du 1er au 20e, en escargot : elle dit que les pièces se touchent, et les numéros
// montent avec elles, jamais plus pâles. La pièce touchée reste levée tant que sa page arrive (elle a le focus), sauf si la souris est sur une autre. Du plan à un arrondissement, la caméra plonge vers la pièce touchée (son centre, un par page) et
// la page suivante la tient dans la main ; au retour, elle recule. À l’ordinateur, quand la feuille passe devant la scène, son objet
// s’éteint avant de dépasser derrière elle (ville.css). Un sous-bock tombe sur la table, comme sur l’accueil.
import { largeurDAffiche } from './ajuster.mjs';
import { ancreDuClub, CHEMIN_AGENDA, clubsDeLigue1, TEXTES as TEXTES_AGENDA } from './agenda.mjs';
import { APPLI_FERMEE, MAGASINS, TEXTES_DE_L_APPLI, texteSelonLEtat } from './appli.mjs';
import { listeDAttente } from './attente.mjs';
import { appel, carteDuBar, commentCaMarche, REPERE_DU_PARTAGE, statutDuMatch } from './gabarits.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { heureDeParis, jourDeParis, jourEnLettres } from './heure.mjs';
import { clubDuDisque, dessinDe, insigne, paireDInsignes, TAILLES } from './insigne.mjs';
import { ancreDeLaSoiree, cheminDeLaVille, cheminDuBar, cheminDuMatch, debutDe } from './jsonld.mjs';
import { dansLOrdre } from './ordre.mjs';
import { encre, etatDuMatch, feuille, galet, jourEnBloc, lieux, rangDuMatch, rangs, scene, sommaire, titreEnLignes } from './scene.mjs';
import { accorder, auBoutDeLaLigne, avecSonChiffre, capitale, echapper as e } from './texte.mjs';
import { villeATOucher } from './ville-en-carton.mjs';

// Leurs styles : la feuille commune, puis celle de l’objet de la page : le plan de Paris, la pièce d’un arrondissement, les sous-bocks des autres villes.
const FEUILLE_DE_LA_VILLE = '/ville.css';
export const FEUILLES_DE_PARIS = [FEUILLE_DE_LA_VILLE, '/paris.css'];
export const FEUILLES_D_UN_ARRONDISSEMENT = [FEUILLE_DE_LA_VILLE, '/arrondissement.css'];
export const FEUILLES_D_UNE_AUTRE_VILLE = [FEUILLE_DE_LA_VILLE, '/autres-villes.css'];
// La page d’une ville liste ses vingt prochaines soirées ; sans soirée, les cinq prochains matchs de ses clubs.
export const SOIREES_PAR_VILLE = 20;
const MATCHS_DES_CLUBS = 5;

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
// Un morceau écrit pour toutes les pages (la liste d’attente, « Comment ça marche ») devient un chapitre de la feuille.
export const enChapitre = (section) => section.replace('<section class="regarder-section', '<section class="chap regarder-section');
const chapitre = ({ id, titre, corps, classe = '' }) => `<section class="chap regarder-section${classe ? ` ${classe}` : ''}" aria-labelledby="${id}">
<h2 id="${id}">${e(titre)}</h2>
${corps}
</section>`;

// ---------- Le sous-bock d’une ville ----------

// Les clubs d’une ville : ceux de son guide (villes.json) ; sans guide, le club qui porte son nom (Rennes, Nice…), s’il existe.
const clubsDe = (ville, clubs) => (ville.guide?.clubs ?? (Object.hasOwn(clubs, ville.cle) ? [ville.cle] : [])).map((cle) => ({ cle, ...clubs[cle] }));

// L’encre d’un club sur le bord du carton : ses couleurs, sans son blanc (l’encre n’en a pas : c’est le carton).
const blanche = (hex) => [1, 3, 5].every((i) => parseInt(hex.slice(i, i + 2), 16) > 225);
const encresDe = (club) => Object.values(dessinDe(clubDuDisque(club) ?? {}).fiche?.colours ?? {}).filter((c) => !blanche(c));
const DEMI = ['M100 3.8A96.2 96.2 0 0 0 100 196.2', 'M100 3.8A96.2 96.2 0 0 1 100 196.2'];
const bordDe = (gauche, droite) => `<g fill="none" stroke-width="7.6">${[gauche, droite].map((club, i) => {
  const [dessus, dessous] = encresDe(club);
  if (!dessus) return '';
  return `${dessous ? `<path d="${DEMI[i]}" stroke="${dessous}"/>` : ''}<path d="${DEMI[i]}" stroke="${dessus}"${dessous ? ' pathLength="100" stroke-dasharray="30 9 11 9 41"' : ''}/>`;
}).join('')}</g>`;
// La lumière d’une ville sur la table : deux couleurs vives de son club, une de chaque côté (la même deux fois s’il n’en a qu’une).
const vive = (hex) => { const [r, v, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); const [h, l] = [Math.max(r, v, b), Math.min(r, v, b)]; return h - l > 0.3 && h > 0.34; };
const lumiereDe = (club) => {
  const [a, b = a] = encresDe(club).filter(vive);
  if (!a) return '';
  const degrade = (n, c, force) => `<radialGradient id="lum-${n}"><stop offset="0" stop-color="${c}" stop-opacity="${force}"/><stop offset="0.5" stop-color="${c}" stop-opacity="${(force * 0.42).toFixed(2)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  return `<svg class="scene__ecrans" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs>${degrade('a', a, 0.62)}${degrade('b', b, 0.72)}</defs><circle cx="-6" cy="16" r="62" fill="url(#lum-a)"/><circle cx="106" cy="70" r="62" fill="url(#lum-b)"/></svg>`;
};

// Le nom de la ville, aussi grand que le carton le permet, sous le disque de son club (Paris : ses deux clubs) ; le bord porte
// leurs couleurs. Une ville sans club connu : son nom seul.
const NOM_DE_LA_VILLE = { large: 150, max: 76 };
export const sousBockDeVille = (ville, clubs, { id }) => {
  const siens = clubsDe(ville, clubs).filter((c) => clubDuDisque(c)).slice(0, 2);
  const cote = siens.length > 1 ? 50 : 60;
  const disques = siens.map((c, i) => `<g transform="translate(${siens.length > 1 ? 46 + i * 58 : 70} ${siens.length > 1 ? 34 : 27})">${insigne(c, { taille: TAILLES.liste, fond: 'light' }).replace(/^(<svg class="insigne") width="\d+" height="\d+"/, `$1 width="${cote}" height="${cote}"`)}</g>`).join('');
  const corps = Math.min(NOM_DE_LA_VILLE.max, NOM_DE_LA_VILLE.large / largeurDAffiche(ville.nom));
  const y = Math.round(siens.length ? 120 + corps * 0.33 : 100 + corps * 0.33);
  return galet(encre(`${siens.length ? bordDe(siens[0], siens.at(-1)) : ''}<circle cx="100" cy="100" r="89" fill="none" stroke="#BBA77E" stroke-width=".8"/>${disques}<text class="sb__ville" x="100" y="${y}" font-size="${corps.toFixed(1)}" text-anchor="middle">${e(ville.nom)}</text><defs><path id="${id}" d="M17 100A83 83 0 0 0 183 100"/></defs><text class="sb__bord"><textPath href="#${id}" startOffset="50%" text-anchor="middle">Baromatch</textPath></text>`));
};

// ---------- Les scènes ----------

// Où en est l’appli, en une ligne, la même que sur l’accueil (contenu/appli.json, selon marque.json).
const ETAT_DE_L_APPLI = TEXTES_DE_L_APPLI.phrases.find((p) => p.nom === 'l’accueil : l’état, sous l’action');
export const etatDeLAppli = ({ appli }) => {
  const ouverts = appli?.ouverte ? MAGASINS.filter((m) => appli[m.cle]) : [];
  const etat = ouverts.length ? { ouverte: true, cas: ouverts.length === 2 ? 'les deux' : ouverts[0].cle, liens: Object.fromEntries(ouverts.map((m) => [m.cle, appli[m.cle]])) } : APPLI_FERMEE;
  return texteSelonLEtat(ETAT_DE_L_APPLI, etat).replace(/<[^>]*>/g, '');
};
// Les mots de la scène : ce qu’est Baromatch, ce qui est vrai aujourd’hui (aucun bar encore, ou combien), l’action de la page,
// puis où en est l’appli. L’appli fermée, le seul bouton ambre mène à la liste d’attente de la page ; ouverte, les magasins.
// lesBars : les bars par leur nom (chezEux, gabarits.mjs), ou ce qu’on demande à un bar au téléphone, à la place de la phrase ; promesse : juste
// au-dessus du bouton, ce que Baromatch fera à la place de cet appel ; etat : sous le bouton, ce qu’on dit alors de la place.
export const motsDeLaVille = ({ avant = '', phrase, verite = '', promesse = '', lesBars = '', etat = '', marque, textes, sansBar }) => `<div class="scene__mots page">
${avant ? `${avant}\n` : ''}${lesBars || `<p class="scene__phrase">${e(phrase)}</p>`}
${verite ? `<p class="scene__verite">${e(verite)}</p>\n` : ''}${promesse ? `<p class="scene__phrase">${e(promesse).replace(/ : (.+)$/, '\u00a0: <span class="paire">$1</span>')}</p>\n` : ''}<div class="scene__geste">
${marque.appli?.ouverte ? appel(marque, textes, { note: false, sansBar }) : `<a class="scene__bouton" href="#attente">${e(textes.match.prevenir)}</a>`}
<p class="scene__etat">${etat || e(etatDeLAppli(marque))}</p>
</div>
</div>`;
const lignesDuTitre = (titre) => { const [, haut, bas] = /^(Où regarder) (.+)$/.exec(titre) ?? [null, titre]; return [haut, bas].filter(Boolean); };

const sceneDeLaVille = ({ ville, titre, textes, marque, clubs, parNumero, adresseDuQuartier }) => {
  const t = textes.ville;
  const mots = { marque, textes, sansBar: !ville.bars.length };
  if (adresseDuQuartier) {
    return scene({
      classe: 'paris',
      dedans: `${titreEnLignes(lignesDuTitre(titre))}
<div class="objet">${villeATOucher({ adresse: adresseDuQuartier, bars: (n) => parNumero.get(n)?.length ?? 0, legende: t.plan, phrase: t.dansLe, invite: t.choisis })}</div>
${motsDeLaVille({ ...mots, phrase: textes.match.quoi, verite: ville.bars.length ? remplir(ville.bars.length > 1 ? t.barsIciPluriel : t.barsIci, { bars: accorder(ville.bars.length, 'bar'), ville: ville.nom }) : remplir(t.sansBar, { ville: ville.nom }) })}`,
    });
  }
  const [club] = clubsDe(ville, clubs);
  return scene({
    classe: 'ville',
    lum: club ? lumiereDe(club) : '',
    dedans: `${titreEnLignes(lignesDuTitre(titre))}
<div class="objet" aria-hidden="true">${sousBockDeVille(ville, clubs, { id: 'sbv' })}</div>
${motsDeLaVille({ ...mots, phrase: ville.bars.length ? ville.resume : remplir(t.pasEncore, { ville: ville.nom }) })}`,
  });
};

// ---------- Les soirées ----------

// Ce qui suit l’heure d’un match : « Commencé », tant qu’il se joue (etatDuMatch, la même règle sur tout le site) ; ou qu’il est reporté,
// annulé.
export const suiteDuMatch = (match, textes, maintenant) => statutDuMatch(match, textes) || (etatDuMatch(match, maintenant) === 'commence' ? ` · ${e(textes.match.commence)}` : '');
// Les prochains matchs, jour après jour, puis ceux qui se jouent déjà : [à venir, commencés] ; un match joué n’est plus d’aucune liste. La
// première ligne est le match que compte la scène d’un arrondissement : un match reporté, annulé ou sans heure sûre passe après les autres
// de son jour.
export const pasJoue = (maintenant) => ({ match }) => etatDuMatch(match, maintenant) !== 'joue';
export const lesProchains = (matchs, maintenant) => {
  const apres = (m) => Number(Boolean(m.statut) || !m.heureConfirmee);
  const rangees = [...matchs].sort((a, b) => jourDeParis(a.debut).localeCompare(jourDeParis(b.debut)) || apres(a) - apres(b) || dansLOrdre(a, b));
  return ['', 'commence'].map((etat) => rangees.filter((m) => etatDuMatch(m, maintenant) === etat));
};

// Une soirée par match, dans l’ordre du coup d’envoi : le jour en grand, le match (vers sa page), son heure, puis les bars de la
// ville qui le passent, chacun vers sa soirée. textes, maintenant : pour un match reporté, annulé ou commencé.
export const rangDesSoirees = (match, soirees, { avecPage, textes, maintenant, lieu = (bar) => bar.quartier }) => {
  const nom = `<span class="regarder-matchs__nom">${e(match.domicile.court)}${auBoutDeLaLigne(' – ')}${e(match.exterieur.court)}</span>`;
  return `<li><div class="rang rang--soir"><time class="rang__quand" datetime="${debutDe(match)}"><span class="visuellement-cache">${e(capitale(jourEnLettres(match.debut)))} · </span>${jourEnBloc(match.debut)}</time> <div class="rang__match">${avecPage ? `<a class="regarder-matchs__match" href="${cheminDuMatch(match)}">${nom}</a>` : `<span class="regarder-matchs__match">${nom}</span>`} <small class="regarder-matchs__infos">${match.heureConfirmee ? heureDeParis(match.debut) : e(textes.ville.aConfirmer)} · ${e(avecSonChiffre(match.competition))}${suiteDuMatch(match, textes, maintenant)}</small></div>${paireDInsignes(match.domicile, match.exterieur, { fond: 'light' })}
<ul class="rang__bars">
${soirees.map((s) => `<li><a href="${cheminDuBar(s.bar)}#${ancreDeLaSoiree(match)}">${e(s.bar.nom)}${lieu(s.bar) ? ` <span>${e(lieu(s.bar))}</span>` : ''}</a></li>`).join('\n')}
</ul></div></li>`;
};
// Des soirées rangées par match : [[match, ses soirées], …], les prochains d’abord, puis celles qui ont commencé.
export const parMatch = (soirees, maintenant) => {
  const rangees = new Map();
  for (const s of soirees) rangees.set(s.match, [...(rangees.get(s.match) ?? []), s]);
  return lesProchains(rangees.keys(), maintenant).flat().map((m) => [m, rangees.get(m)]);
};

// Les prochains matchs des clubs d’une ville (clubs.json, ou ceux de son guide), et ces clubs, comme sur leur page (« du PSG ») : ce que
// montrent la page de Paris, et chacun de ses arrondissements (quartiers.mjs).
export const prochainsDesClubs = (prochains, { ville, clubs, clubsAvecPage }) => {
  const siens = clubsDe(ville, clubs);
  const joue = (m) => (c) => [m.domicile.cle, m.exterieur.cle].includes(c.cle);
  const matchs = prochains.filter((m) => siens.some(joue(m))).slice(0, MATCHS_DES_CLUBS);
  return { matchs, de: siens.filter((c) => matchs.some((m) => joue(m)(c))).map((c) => clubsAvecPage.get(c.cle)?.de).filter(Boolean) };
};

const lesSoirees = ({ ville, textes, clubs, aVenir, maintenant, aUnePage, clubsAvecPage, lienCeSoir, pagesDesClubs = [] }) => {
  const t = textes.ville;
  const liens = sommaire([['/ce-soir/', lienCeSoir], ...pagesDesClubs, [CHEMIN_AGENDA, TEXTES_AGENDA.lien], ['/regarder-le-match/', t.toutesLesVilles]]);
  const soirees = ville.soirees.filter(pasJoue(maintenant));
  if (soirees.length) {
    const montrees = parMatch(soirees.slice(0, SOIREES_PAR_VILLE), maintenant);
    const vus = new Set(montrees.map(([m]) => m.slug));
    const autres = [...new Map(soirees.filter((s) => !vus.has(s.match.slug) && aUnePage(s.match)).map((s) => [s.match.slug, s.match])).values()];
    return chapitre({
      id: 'titre-soirees', titre: remplir(t.titreSoirees, { ville: ville.nom }),
      corps: `<ul class="rangs regarder-matchs">
${montrees.map(([m, s]) => rangDesSoirees(m, s, { avecPage: aUnePage(m), textes, maintenant })).join('\n')}
</ul>
${autres.length ? `<h3 class="regarder-jour">${e(remplir(t.aussi, { ville: ville.nom }))}</h3>
${rangs(autres.map((m) => rangDuMatch(m, { avecPage: true, suite: suiteDuMatch(m, textes, maintenant) })))}\n` : ''}${liens}`,
    });
  }
  // Aucune soirée annoncée : les prochains matchs des clubs de la ville (à défaut, les prochains tout court) ; quand la ville a déjà
  // des bars, la page dit qu’aucun n’en annonce. Le premier de ces matchs a son affiche, imprimée. Un match commencé n’est plus un
  // prochain match : il est sur « Ce soir », une ligne plus bas.
  const [prochains] = lesProchains(aVenir, maintenant);
  const desClubs = prochainsDesClubs(prochains, { ville, clubs, clubsAvecPage });
  const matchs = desClubs.matchs.length ? desClubs.matchs : prochains.slice(0, MATCHS_DES_CLUBS);
  const de = desClubs.de.join(' et ');
  // La petite affiche du prochain match (son style, son grain : 5 Ko) : pas sur Paris, dont la scène porte déjà la photo du plan (160 Ko au plus).
  const [premier, ...suite] = ville.cle === 'paris' ? [null, ...matchs] : matchs;
  return chapitre({
    id: 'titre-soirees', titre: !matchs.length ? remplir(t.titreSoirees, { ville: ville.nom }) : de ? remplir(t.titreMatchsClubs, { de }) : t.titreMatchs,
    corps: `${ville.bars.length || !matchs.length ? `<p class="chap__intro">${e(t.sansSoiree)}</p>\n` : ''}${premier ? `${enAffiche(premier, { avecPage: aUnePage(premier), textes, maintenant })}\n` : ''}${suite.length ? `${rangs(suite.map((m) => rangDuMatch(m, { avecPage: aUnePage(m), suite: suiteDuMatch(m, textes, maintenant) })))}\n` : ''}${liens}`,
  });
};

// Le prochain match, avec sa petite affiche à deux encres (deux-encres.mjs ; une seule par page) : la ligne entière mène à sa page.
const enAffiche = (match, { avecPage, textes, maintenant }) => {
  const affiche = afficheDuMatch(match, { niveau: 'span', jours: null, classe: 'belle--petite' });
  const dedans = `<span class="prochaine__affiche" aria-hidden="true">${affiche}</span> <span class="prochaine__mots"><span class="prochaine__nom">${e(match.domicile.court)} – ${e(match.exterieur.court)}</span> <time datetime="${debutDe(match)}">${e(capitale(jourEnLettres(match.debut)))}, ${match.heureConfirmee ? heureDeParis(match.debut) : e(textes.ville.aConfirmer)}</time> <span>${e(match.competition)}${suiteDuMatch(match, textes, maintenant)}</span></span>`;
  return avecPage ? `<a class="prochaine j7" href="${cheminDuMatch(match)}">${dedans}</a>` : `<div class="prochaine j7">${dedans}</div>`;
};

// ---------- Les bars, la liste d’attente ----------

// Sans bar, le chapitre parle à qui en tient un : la scène de Paris a déjà dit qu’il n’y en a pas encore (une autre ville le dit ici).
const lesBars = ({ ville, groupes, textes, clubs, clubsAvecPage, aVenir, feuilleDuPatron }) => {
  const t = textes.ville;
  const paris = ville.cle === 'paris';
  if (ville.bars.length) {
    return chapitre({
      id: 'titre-bars', titre: remplir(t.titreBars, { ville: ville.nom }),
      corps: lieux(groupes.flatMap((g) => g.quartiers), (b, niveau) => carteDuBar(b, textes, { niveau, rue: true }), { niveau: 3, ancres: true }),
    });
  }
  // Une autre ville : le fait, puis ce que son fan peut déjà faire aujourd’hui, et le patron. La feuille à lui laisser n’a sa ligne que
  // quand elle est écrite.
  if (!paris) {
    const club = clubsDe(ville, clubs).map((c) => clubsAvecPage.get(c.cle)).find((c) => c?.de);
    const g = t.gestes;
    const geste = (adresse, [petit, texte], valeurs = { ville: ville.nom }) => [adresse, remplir(texte, valeurs), remplir(petit, valeurs)];
    return chapitre({
      id: 'titre-bars', titre: remplir(t.desAujourdhui, { ville: ville.nom }),
      corps: `<p class="regarder-vide">${e(remplir(t.sansBar, { ville: ville.nom }))}</p>
${sommaire([geste('#attente', g.prevenir), club && geste(`${CHEMIN_AGENDA}${aSonAgenda(club, aVenir) ? `#${ancreDuClub(club.cle)}` : ''}`, g.agenda, { de: club.de }), feuilleDuPatron && geste(feuilleDuPatron, g.patron), geste('/pour-les-bars.html#proposer', g.monBar)])}`,
    });
  }
  return chapitre({
    id: 'titre-bars', titre: remplir(t.titrePatron, { ville: ville.nom }),
    corps: `<p class="regarder-vide">${e(t.soisLePremier)}</p>
${lignesSansBar(textes)}`,
  });
};
// Un club a son agenda (agenda.mjs) s’il joue en Ligue 1 : le lien va droit à sa ligne.
const aSonAgenda = (club, aVenir) => clubsDeLigue1(aVenir).some((c) => c.cle === club.cle);
// Les deux lignes utiles tant qu’il n’y a pas de bar : au patron, puis au fan.
export const lignesSansBar = (textes) => sommaire([
  ['/pour-les-bars.html#proposer', textes.match.proposerMonBar, textes.match.tuTiensUnBarSuite.replace(/\.$/, '')],
  ['/trouver-un-bar-qui-diffuse-le-match.html', capitale(textes.premiersBars.guide), textes.premiersBars.enAttendant.replace(/\s*:$/, '')]]);

// ---------- Le guide, les questions ----------

// Un paragraphe du guide : sa première phrase en grand, comme un titre ; le reste dessous. Le texte ne change pas d’une lettre ;
// un mot composé d’un titre (« rendez-vous », « lui-même ») ne se coupe pas au trait d’union.
export const sansCouper = (texte) => e(texte).replace(/[\p{L}’]+(?:-[\p{L}’]+)+/gu, (mot) => `<span class="d-un-bloc">${mot}</span>`);
const enGrand = (paragraphe) => {
  const [, phrase, reste] = /^(.+?[.?])\s(.+)$/s.exec(paragraphe) ?? [null, paragraphe, ''];
  return `<p><strong>${sansCouper(phrase)}</strong> ${e(reste)}</p>`;
};
const leGuide = ({ ville, textes, quandCourt, maintenant }) => {
  if (ville.guide) {
    return `<div class="chap recit"><section class="regarder-section regarder-guide" aria-labelledby="titre-guide">
<h2 id="titre-guide">${e(ville.guide.titreGuide)}</h2>
<p class="recit__accroche">${e(ville.guide.accroche)}</p>
${ville.guide.guide.map(enGrand).join('\n')}
</section></div>`;
  }
  // Une ville sans guide écrit : un paragraphe fait de ses vraies données (bars, quartiers, prochaine soirée).
  const soirees = ville.soirees.filter((s) => s.match.debut > maintenant);
  const [prochaine] = soirees;
  return `<div class="chap recit"><section class="regarder-section regarder-guide" aria-labelledby="titre-guide">
<h2 id="titre-guide">${e(remplir(textes.ville.titreSansGuide, { ville: ville.nom }))}</h2>
<p>${e(ville.resume)} ${prochaine ? e(`${accorder(soirees.length, 'soirée annoncée', 'soirées annoncées')}, la prochaine ${quandCourt(prochaine.match)} : ${prochaine.match.domicile.court} – ${prochaine.match.exterieur.court}, ${prochaine.bar.nom}.`) : e(textes.ville.sansSoiree)}</p>
</section></div>`;
};
// « Partager » les suit.
const lesQuestions = (faq, textes) => `<section class="chap regarder-section regarder-faq" aria-labelledby="titre-faq">
<h2 id="titre-faq">${e(textes.ville.titreFaq)}</h2>
<div class="questions">
${faq.map(({ question, reponse }) => `<details class="question">
<summary>${e(question)}</summary>
<p>${e(reponse)}</p>
</details>`).join('\n')}
</div>
${REPERE_DU_PARTAGE}
</section>`;

// Le premier chapitre de la feuille s’ouvre sous le filet de sa tête : il n’en ajoute pas un second.
export const ouvrir = ([premiere, ...autres]) => [premiere.replace('<section class="chap ', '<section class="chap chap--ouvre '), ...autres];

// ---------- La page d’une ville ----------

// contexte : ce que pages.mjs sait déjà : les bars groupés par lieu, la section des arrondissements et leurs bars (Paris), les
// matchs à venir, les clubs qui ont leur page, la FAQ, le fil d’Ariane.
export const corpsDeLaVille = (ville, contexte) => {
  const { textes, marque, clesAvecBars, arrondissements, fil } = contexte;
  const attente = !marque.appli?.ouverte || !ville.bars.length;
  const soirees = lesSoirees({ ville, ...contexte });
  const bars = lesBars({ ville, ...contexte });
  const liste = attente ? enChapitre(listeDAttente({ cle: ville.cle, nom: ville.nom, textes, clesAvecBars, ouverte: marque.appli?.ouverte })) : '';
  const guide = leGuide({ ville, ...contexte });
  // Les matchs d’abord, à portée du premier geste ; à côté (après, au téléphone) les arrondissements, puis les bars, ou ce qu’on
  // peut faire tant qu’il n’y en a pas ; le guide et le reste ensuite, sur une seconde paire de pages. Une autre ville que Paris n’a pas
  // d’arrondissements : sa liste d’attente prend leur place, aucune des deux pages n’est à moitié vide. Paris, la plus lourde, laisse
  // « Comment ça marche » à ses arrondissements : sa scène dit déjà ce que fait l’appli.
  const questions = lesQuestions(contexte.faq, textes);
  const comment = enChapitre(commentCaMarche(textes, marque));
  const pages = ville.cle === 'paris' ? [[soirees], [arrondissements, bars], [guide], [liste, questions]]
    : ville.guide ? [[soirees], [bars, liste], [guide], [comment, questions]]
      // Une ville sans guide écrit : son seul paragraphe suit ses soirées.
      : [[soirees, guide], [bars, liste], [comment], [questions]];
  return `${sceneDeLaVille({ ville, ...contexte })}
${feuille({ pages: ouvrir(pages.map((p) => p.filter(Boolean).join('\n'))), fil })}`;
};

// ---------- La liste des villes ----------

export const corpsDesVilles = (villes, { textes, marque, clubs, titre, fil, clesAvecBars, aVenir, maintenant, lienCeSoir }) => {
  const t = textes.villes;
  const avecBars = villes.some((v) => v.bars.length);
  // Sous le nom d’une ville : ses bars, puis le prochain match d’un de ses clubs.
  const prochainDe = (ville) => {
    const cles = clubsDe(ville, clubs).map((c) => c.cle);
    const m = lesProchains(aVenir, maintenant)[0].find((x) => !x.statut && (cles.includes(x.domicile.cle) || cles.includes(x.exterieur.cle)));
    return m ? `${t.prochain} : ${m.domicile.court} – ${m.exterieur.court}, ${jourEnLettres(m.debut)}${m.heureConfirmee ? `, ${heureDeParis(m.debut)}` : ''}` : '';
  };
  const [haut, bas] = [/^(Les villes) (.+)$/.exec(titre)?.[1] ?? titre, /^(Les villes) (.+)$/.exec(titre)?.[2]];
  const cartons = villes.map((v, i) => `<li><a href="${cheminDeLaVille(v)}"><span class="visuellement-cache">${e(v.nom)}</span>${sousBockDeVille(v, clubs, { id: `sbv${i + 1}` }).replace('<span class="galet"', '<span class="galet" aria-hidden="true"')}</a></li>`);
  return `${scene({
    classe: 'villes',
    dedans: `${titreEnLignes([haut, bas].filter(Boolean))}
<ul class="cartons" aria-label="${e(t.sousBocks)}">
${cartons.join('\n')}
</ul>
${motsDeLaVille({ phrase: avecBars ? t.chapeau : t.chapeauSansBar, verite: avecBars ? '' : t.aucunBar, marque, textes, sansBar: !avecBars })}`,
  })}
${feuille({
    tete: e(textes.fil.villes),
    pages: ouvrir([chapitre({
      id: 'titre-villes', titre: t.villeParVille,
      corps: `<ul class="regarder-cartes villes-liste">
${villes.map((v) => `<li class="regarder-carte">
<h3 class="regarder-carte__nom"><a href="${cheminDeLaVille(v)}">${e(v.nom)}</a></h3>
${v.guide ? `<p>${e(v.guide.accroche)}</p>\n` : ''}<p class="regarder-carte__lieu">${[v.bars.length ? accorder(v.bars.length, 'bar') : t.sansBar, prochainDe(v)].filter(Boolean).map((x) => `<span>${e(x)}</span>`).join(' ')}</p>
</li>`).join('\n')}
</ul>
${sommaire([['/ce-soir/', lienCeSoir], ['/matchs/', t.voirLaSemaine]])}`,
    }), `${marque.appli?.ouverte ? '' : `${enChapitre(listeDAttente({ cle: 'paris', nom: 'Paris', textes, clesAvecBars, ouverte: false, titre: textes.attente.titreSansVille }))}\n`}${enChapitre(commentCaMarche(textes, marque))}`]),
    fil,
  })}`;
};

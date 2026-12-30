// La page d’un match (/matchs/<slug>/), mise en scène (scene.mjs) : son affiche à deux encres (deux-encres.mjs) posée sur la table,
// le sous-bock du temps qui reste sur son coin, et la vérité dessous (le jour, l’heure, ce qu’est Baromatch, aucun bar encore) ;
// puis, sur le papier, le jour en grand, « Partager », l’agenda, les bars qui l’annoncent (ou aucun, dit simplement, avec la liste
// d’attente et le plan éteint), la soirée heure par heure, les prochains matchs des deux clubs. « Une affiche, c’est un match ; un
// sous-bock, c’est ta soirée » : une fois le match joué, l’affiche s’en va, il reste le sous-bock daté, sans score, et la petite
// affiche du match suivant. Ce fichier écrit le corps ; pages.mjs dit quand et avec quelles données (titres, index, robots).
// La page en anglais (anglais.mjs) est la même : ses textes, ses morceaux à elle, et « langue » (langue.mjs) pour les jours et les heures.
import { ancreDuClub, CHEMIN_AGENDA, cheminDuFichierDuMatch, TEXTES as TEXTES_AGENDA } from './agenda.mjs';
import { largeurDAffiche } from './ajuster.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { DUREE_MATCH_MS } from './donnees.mjs';
import { appelSurPlace, carteDuBar, commentCaMarche, leMetro, leursSupporters, REPERE_DE_L_ENVOI, REPERE_DU_PARTAGE, taPlace } from './gabarits.mjs';
import { heureDuJour } from './heure.mjs';
import { clubDuDisque, dessinDe, insigne, TAILLES } from './insigne.mjs';
import { cheminDuBar, debutDe } from './jsonld.mjs';
import { grandeHeure, VOIX } from './langue.mjs';
import { villeDuMatch } from './plan-de-carton.mjs';
import { lienVersLArrondissement } from './quartiers.mjs';
import { commentEnTrouver, encreDuMatch, feuille, galet, jourEnBloc, lieux, ligneAjustee, lueurDe, lumiere, pageDeLaFeuille, rangDuMatch, rangs, resteSurCarton, scene, sommaire, sousBockPhoto, surLesDeuxPages, titreDeLaVille, VOYAGE } from './scene.mjs';
import { couleurVive } from './tableau.mjs';
import { accorder, capitale, echapper as e } from './texte.mjs';

export const FEUILLE_DU_MATCH = '/match.css';
const HEURE_MS = 3_600_000;
const nomCourt = (m, voix) => `${m.domicile.court}${voix.entre}${m.exterieur.court}`;
const jourEtHeure = (m, t, voix) => `${voix.jour(m.debut)}${m.heureConfirmee ? ` ${t.a} ${voix.heure(m.debut)}` : `, ${t.aConfirmer}`}`;

// ---------- La scène ----------

// L’action de la page, une fois, en ambre : la liste d’attente (%attente%, remplacé par la page) ; l’appli ouverte, son magasin, ou les
// deux, dans la feuille.
const actionDuJour = ({ appli }) => {
  if (!appli?.ouverte) return '%attente%';
  const magasins = [appli.android, appli.iphone].filter(Boolean);
  return magasins.length === 1 ? magasins[0] : '#appli';
};
// Sous l’affiche : le jour et l’heure, une fois ; ce qu’est Baromatch ; la vérité sur les bars de ce match ; puis le bouton, et où en
// est l’appli. etat : « avenir », « commence », « reporte », « annule », « passe » ou « disparu ». envoi : la page part au groupe d’ici.
// lesBars : les bars qui l’annoncent (chezEux), à la place de la phrase.
const mots = ({ quand, note = '', lesBars = '', verite = '', envoi = false }, { t, action, etatDeLAppli, textes, soirees }) => `<div class="scene__mots page">
<p class="scene__quand">${quand}</p>${note ? `\n<p class="regarder-note">${note}</p>` : ''}
${lesBars || `<p class="scene__phrase">${e(t.quoi)}</p>`}${verite ? `\n<p class="scene__verite">${verite}</p>` : ''}
<a class="scene__bouton" href="${e(action)}">${e(action === '%attente%' ? t.prevenir : t.telecharger)}</a>${envoi ? `\n${REPERE_DE_L_ENVOI}` : ''}
<p class="scene__etat">${(lesBars && action === '%attente%' && taPlace(textes, soirees.map((s) => s.bar))) || etatDeLAppli}</p>
</div>`;

// Les bars qui l’annoncent, sur un papier : leur nom, vers leur page, où ils sont, qui ils reçoivent. Deux au plus ; au-delà, un lien vers tous (et
// les supporters restent plus bas, avec tous les bars : le bouton doit tenir dans l’écran).
const AU_PREMIER_ECRAN = 2;
const chezEux = (soirees, textes) => {
  const suite = soirees.length > AU_PREMIER_ECRAN ? `\n<p class="chez__tous"><a href="#titre-bars">${e(textes.bar.tous.replace('{bars}', accorder(soirees.length, 'bar')))}</a></p>` : '';
  return `<div class="chez">
<p class="chez__titre">${e(textes.match.titreBars)}</p>
<ul>
${soirees.slice(0, AU_PREMIER_ECRAN).map(({ bar, supporters }) => `<li class="chez__bar"><b class="chez__nom"><a href="${cheminDuBar(bar)}">${e(bar.nom)}</a></b>${leMetro(bar, textes) || `<span class="chez__rue">${e(`${bar.quartier}, ${bar.rue}`)}</span>`}${supporters && !suite ? `<span class="chez__qui">${e(leursSupporters(supporters, textes))}</span>` : ''}</li>`).join('\n')}
</ul>${suite}
</div>`;
};

const sceneDeLAffiche = (match, contexte) => {
  const { etat, promesse, textes, soirees, voix } = contexte;
  const t = textes.match;
  const joue = etat === 'avenir' || etat === 'commence';
  const date = (texte) => `<time datetime="${debutDe(match)}">${e(texte)}</time>`;
  // Pendant le match : « Commencé à 21:00 », dessous et sur le sous-bock, à la place du coup d’envoi à venir.
  const commence = etat === 'commence' ? [t.commence, `${t.a} ${voix.heure(match.debut)}`] : null;
  const dit = joue
    ? {
      quand: date(commence ? commence.join(' ') : match.heureConfirmee ? `${t.coupDEnvoi} ${jourEtHeure(match, t, voix)}` : capitale(jourEtHeure(match, t, voix))),
      // La page en anglais (contexte.lesBars) garde son compte des bars.
      lesBars: soirees.length && !contexte.lesBars ? chezEux(contexte.groupes.flatMap((g) => g.quartiers).flatMap((q) => q.elements), textes) : '',
      verite: soirees.length ? contexte.lesBars && `<a href="#titre-bars">${e(contexte.lesBars)}</a>` : `${e(`${textes.premiersBars.titreMatch}.`)}${commentEnTrouver(textes)}`,
    }
    // Reporté ou annulé : ce qui lui arrive d’abord, puis le jour prévu.
    : { quand: e(t[etat]), note: `${date(`${t.prevuLe} ${jourEtHeure(match, t, voix)}.`)}${soirees.length ? ` ${e(t.statutSuite)}` : ''}` };
  // La page d’un match ne change pas chaque jour : la scène prend j7, et decompte.js met le vrai jour. Un match déjà commencé quand
  // la page s’écrit : l’éclipse, tout de suite.
  const jour = etat === 'commence' ? 'j0 eclipse' : 'j7';
  const affiche = afficheDuMatch(match, { niveau: 'h1', jours: null, classe: `belle--couchee belle--imprime${joue ? '' : ' belle--barree'}`, suite: promesse, eclipse: joue, langue: voix.langue });
  const bande = joue ? '' : `\n<span class="barre" aria-hidden="true">${e(t[`${etat}Court`])}</span>`;
  const sousBock = !joue ? '' : `\n${resteSurCarton(match, { classe: 'plateau__sb', langue: voix.langue, ...(commence ? { mots: commence, compter: true } : { mots: match.heureConfirmee ? null : t.aConfirmerCourt }) })}`;
  return scene({
    classe: `match ${jour}`,
    lum: joue ? lumiere(match.domicile, match.exterieur) : '',
    dedans: `<div class="plateau page">\n${affiche}${bande}${sousBock}\n</div>\n${mots({ ...dit, envoi: true }, contexte)}`,
  });
};

// Une fois le match joué (ou sorti du programme) : son nom, son sous-bock daté, et la petite affiche du match suivant, qui y mène.
const sceneDuSouvenir = (match, contexte) => {
  const { etat, textes, suivant, aUnePage, deplace, voix } = contexte;
  const { langue } = voix;
  const t = textes.match;
  const passe = etat === 'passe';
  const nom = nomCourt(match, voix);
  const lignes = largeurDAffiche(nom) <= 4.4 ? [nom] : [`${match.domicile.court}${voix.entre.trimEnd()}`, match.exterieur.court];
  const jour = voix.jour(match.debut);
  const date = `<time datetime="${debutDe(match)}">${e(passe ? `${capitale(jour)}.` : `${t.prevuLe} ${jour}.`)}</time>`;
  const lien = suivant && aUnePage(suivant);
  // Joué : son sous-bock, daté. Sorti du programme : le jour prévu, et « Déplacé » quand sa nouvelle date est connue.
  const sousBock = passe ? sousBockPhoto(match, { classe: VOYAGE, souvenir: true, langue }) : sousBockPhoto({ ...match, heureConfirmee: false }, { classe: VOYAGE, langue, ...(deplace && { sansHeure: true, bande: t.deplaceCourt }) });
  // Reporté ou annulé, le suivant n’a pas d’affiche : la feuille dit ce qui lui arrive.
  const petite = suivant && !suivant.statut ? `\n${lien ? `<a class="plateau__suivant" href="${voix.adresse(suivant)}">` : '<div class="plateau__suivant">'}${afficheDuMatch(suivant, { classe: 'belle--petite', langue })}<span class="plateau__dit">${e(deplace ? t.nouvelleDateCourte : t.leSuivant)} <time datetime="${debutDe(suivant)}">${e(jourEtHeure(suivant, t, voix))}</time></span>${lien ? '</a>' : '</div>'}` : '';
  return scene({
    classe: 'match scene--souvenir',
    dedans: `<div class="titre page"><h1 class="regarder-titre titre__h">${lignes.map((l) => ligneAjustee(l)).join(' ')}</h1></div>
<div class="plateau page">
<div class="objet plateau__souvenir" aria-hidden="true">${sousBock}</div>${petite}
</div>
${mots({ quand: e(passe ? t.passe : t.plusAnnonce.replace(/\.$/, '')), note: date }, contexte)}`,
  });
};

// ---------- La feuille : le match ----------

// Le nom entier des deux clubs, sauf s’il ne dit rien de plus que l’affiche (« Leeds United », « Leeds United FC »).
const sansSigle = (texte) => texte.replace(/\b(?:A?FC|CF)\b/g, '').replace(/\s+/g, ' ').trim();
const nomEntier = (match, voix) => {
  const clubs = [match.domicile, match.exterieur];
  return clubs.every((c) => sansSigle(c.nom) === sansSigle(c.court)) ? '' : `<p class="regarder-affiche">${clubs.map((c) => e(c.nom)).join(voix.entre)}</p>\n`;
};
// Le jour, comme un feuillet de calendrier : l’affiche dit déjà l’heure en grand. Un match reporté ou annulé : ce qui lui arrive.
// enPlus : une ligne sous l’heure (la page en anglais : l’heure du Royaume-Uni).
const leMatch = (match, { fichier, textes, voix, enPlus = '' }) => {
  const t = textes.match;
  const titre = match.statut
    ? `<h2 class="jour-du-match" id="titre-match"><span class="visuellement-cache">${e(t.ceMatchEst)} </span>${ligneAjustee(t[`${match.statut}Court`])}</h2>`
    : `<h2 class="jour-du-match" id="titre-match"><span class="visuellement-cache">${e(capitale(voix.jour(match.debut)))}</span>${jourEnBloc(match.debut, voix.langue)}</h2>`;
  const phrase = match.statut
    ? `${t.prevuLe} ${jourEtHeure(match, t, voix)}.${match.statut === 'reporte' ? ` ${t.nouvelleDate}` : ''}`
    : `${match.competition}, ${match.heureConfirmee ? `${voix.heure(match.debut)}, ${t.heureDeParis}` : `${t.aConfirmer}. ${t.heureAConfirmer}`}`;
  return `<section class="le-match" aria-labelledby="titre-match">
${titre}
${nomEntier(match, voix)}<p class="le-match__quand">${e(phrase)}</p>${enPlus ? `\n<p class="le-match__quand">${e(enPlus)}</p>` : ''}
${REPERE_DU_PARTAGE}${fichier ? `
<div class="regarder-agenda"><a class="regarder-agenda__bouton" href="${cheminDuFichierDuMatch(match)}" type="text/calendar">${e(t.agenda ?? TEXTES_AGENDA.match.ajouter)}</a></div>` : ''}
</section>`;
};

// ---------- La soirée, heure par heure : les deux clubs se rapprochent ----------

// Quatre dessins, les mêmes deux disques, dans l’encre de chaque club : loin l’un de l’autre avant, l’un sur l’autre une heure avant,
// confondus au coup d’envoi (il fait nuit : une éclipse, et la lumière des deux clubs autour) ; après, le sous-bock. Aucun mot : ce
// sont ceux d’à côté.
const SANS_COULEUR = '#B5A886';
const encreDuClub = (club) => {
  const connu = clubDuDisque(club);
  if (!connu) return SANS_COULEUR;
  const { bandes, fiche } = dessinDe(connu);
  const sombre = (bandes ? bandes.bands : [fiche.colours.primary, fiche.colours.secondary]).find((c) => c && [1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0) < 540);
  return couleurVive(club) ?? sombre ?? SANS_COULEUR;
};
const phase = (dedans, classe = '') => `<svg class="phase${classe}" viewBox="-60 -44 120 88" aria-hidden="true" focusable="false">${dedans}</svg>`;
const deuxDisques = (a, b, dx, dy) => phase(`<circle cx="${-dx}" cy="${-dy}" r="29" fill="${a}"/><circle class="phase__encre" cx="${dx}" cy="${dy}" r="29" fill="${b}"/>`);
const eclipse = (a, b) => {
  const halo = (id, c, x) => `<radialGradient id="ec-${id}" cx="${x}" cy="0" r="43" gradientUnits="userSpaceOnUse"><stop offset=".56" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  return phase(`<defs>${halo('a', a, -5)}${halo('b', b, 5)}</defs><circle cx="-5" r="43" fill="url(#ec-a)"/><circle class="phase__lueur" cx="5" r="43" fill="url(#ec-b)"/><circle r="29" fill="#050609"/>`, ' phase--nuit');
};
export const soireeEnQuatre = (match, textes, voix = VOIX.fr) => {
  const f = textes.filDuSoir;
  const dansLaJournee = match.heureConfirmee && heureDuJour(match.debut) < 17;
  const [a, b] = [match.domicile, match.exterieur].map(encreDuClub);
  const dessins = [
    deuxDisques(a, b, 27, 14),
    deuxDisques(a, b, 11, 6),
    eclipse(lueurDe(match.domicile) ?? SANS_COULEUR, lueurDe(match.exterieur) ?? SANS_COULEUR),
    galet(encreDuMatch(match, { petit: true, langue: voix.langue }), { classe: 'phase phase--carton' }),
  ];
  // Un match de l’après-midi n’est pas une soirée : « Le match reste. »
  const apres = dansLaJournee && f.apres.titreJour ? { ...f.apres, titre: f.apres.titreJour } : f.apres;
  // Une heure : en grand, et « pm » plus petit.
  const enGrand = (quand) => { const [chiffres, moment] = grandeHeure(quand); return moment ? `${e(chiffres)}<small> ${e(moment)}</small>` : e(chiffres); };
  const pas = (quand, heure, { titre, texte }, dessin, classe = '') => `<li${classe ? ` class="${classe}"` : ''}><span class="soir__h${heure ? '' : ' soir__h--mot'}">${heure ? enGrand(quand) : e(quand)}</span>${dessin}<p><strong>${e(titre)}</strong> ${e(texte)}</p></li>`;
  const heureOuMot = (instant, mot) => (match.heureConfirmee ? [voix.heure(instant), true] : [mot, false]);
  return `<section class="chap regarder-section fil-soir" aria-labelledby="titre-fil">
<h2 id="titre-fil">${e(dansLaJournee ? f.titreJour : f.titre)}</h2>
<p class="chap__intro">${e(dansLaJournee ? f.chapeauJour : f.chapeau)}</p>
<ol class="soir">
${pas(f.avant.mot, false, f.avant, dessins[0])}
${pas(...heureOuMot(match.debut - HEURE_MS, f.rappel.mot), f.rappel, dessins[1])}
${pas(...heureOuMot(match.debut, f.envoi.mot), f.envoi, dessins[2], 'soir__envoi')}
${pas(apres.mot, false, apres, dessins[3])}
</ol>
</section>`;
};

// ---------- Les bars, ou leur absence dite simplement ----------

// Le patron, à part des lignes du fan, sous son titre (« Tu tiens un bar ? ») : une ligne réglée par geste. « Imprimer l’affiche de ce match » est un bouton (partage.js, match.css) : sans script, il n’est pas là.
const POUR_LES_BARS = { fr: '/pour-les-bars.html', en: '/en/for-bars/' };
const lignesDuPatron = (textes, { ceMatch, langue }) => {
  const t = textes.match;
  return `<div class="patron">
${ceMatch ? `<h3>${e(t.tuTiensUnBar)}</h3>
${sommaire([[`${POUR_LES_BARS[langue]}#proposer`, t.proposerMonBar], `<button class="geste" type="button" data-imprimer>${e(t.imprimer)}</button>`])}` : sommaire([[`${POUR_LES_BARS[langue]}#proposer`, t.proposerMonBar, t.tuTiensUnBar]])}
</div>`;
};
// Paris, en carton, sur la table : la ville entière mène à la page de Paris.
const PAGE_DE_PARIS = { fr: '/regarder-le-match/paris/', en: '/en/' };
const laVille = (langue, options) => villeDuMatch({ langue, adresse: PAGE_DE_PARIS[langue], ...options });
// Aucun bar pour ce match : la phrase et la liste d’attente ; les lignes du patron (à l’ordinateur, au pied de la page de gauche, sous
// le match et son affiche) ; puis Paris, éteint, sur les deux pages.
// liste : la liste d’attente de la page (sinon, celle des pages en français) ; aucun : aucun bar publié du tout.
const sansBar = (match, { donnees, marque, textes, voix: { langue }, liste, aucun = donnees.bars.length === 0 }) => {
  const p = textes.premiersBars;
  const ceMatch = !match.statut;
  // Reporté ou annulé : jamais « pas encore », ni « dès qu’un bar l’annonce ».
  const intro = aucun ? p.match : ceMatch ? p.ailleurs : '';
  return `<section class="regarder-section sur-deux-pages${aucun ? ' regarder-premiers' : ''}" aria-labelledby="titre-premiers">
${pageDeLaFeuille(`<div class="chap">
<h2 id="titre-premiers">${e(ceMatch ? p.titreMatch : aucun ? p.titre : p.titreSansMatch)}</h2>${intro ? `
<p class="chap__intro">${e(intro)}</p>` : ''}
${liste ?? appelSurPlace(marque, textes, { bars: donnees.bars, sansBar: true, id: 'appli' })}
</div>`)}
${lignesDuPatron(textes, { ceMatch, langue })}${ceMatch ? `\n${surLesDeuxPages(laVille(langue, { legende: p.plan, porte: [POUR_LES_BARS[langue], textes.match.allumeLeTien] }))}` : ''}
</section>`;
};
// Des bars l’annoncent : leur nombre et Paris, leurs arrondissements allumés ; puis chacun, sa rue, ce qu’il dit de lui, son offre ;
// et les lignes du patron. La ville qui en a le plus d’abord, comme dans leur nombre.
const combien = ({ quartiers }) => quartiers.reduce((n, q) => n + q.elements.length, 0);
// Sous les bars de Paris : la page de chaque arrondissement où ils sont (« Les bars du 11e sur Baromatch »).
const versLeursArrondissements = (soirees) => [...new Set(soirees.map((s) => s.bar).sort((a, b) => (a.arrondissement?.numero ?? 0) - (b.arrondissement?.numero ?? 0)).map((b) => lienVersLArrondissement(b)).filter(Boolean))].map((lien) => `\n${lien}`).join('');
// carte(soirée, niveau) : l’entrée d’un bar, quand la page a la sienne ; apresLesBars : ce qui suit les bars, à la place de ces liens.
const avecLesBars = (match, { marque, textes, soirees, groupes, compteDesBars, voix: { langue }, apresLesBars = versLeursArrondissements(soirees), carte = (s, niveau) => carteDuBar(s.bar, textes, { soiree: s, niveau, rue: true }) }) => {
  const allumes = match.statut ? [] : soirees.filter((s) => s.bar.ville.cle === 'paris' && s.bar.arrondissement).map((s) => s.bar.arrondissement.numero);
  // La page en anglais ne montre que Paris : son nom est déjà dans le compte des bars.
  const villes = groupes.map(({ ville, quartiers }) => `${langue === 'fr' ? `${titreDeLaVille(ville)}\n` : ''}<div class="lieux">\n${lieux(quartiers, carte, { langue, ...(langue === 'fr' ? {} : { niveau: 3 }) })}\n</div>`).join('\n');
  return `<section class="regarder-section sur-deux-pages" aria-labelledby="titre-bars">
${pageDeLaFeuille(`<div class="chap">
<h2 id="titre-bars">${e(textes.match.titreBars)}</h2>
<p class="regarder-compte">${compteDesBars}</p>${allumes.length ? `\n${laVille(langue, { allumes, legende: (new Set(allumes).size === 1 && textes.premiersBars.planAllumeUn) || textes.premiersBars.planAllume })}` : ''}
</div>`)}
${surLesDeuxPages(`<div class="chap les-bars">\n${villes}${apresLesBars}${marque.appli?.ouverte ? `\n<p class="regarder-note">${e(textes.places)}</p>` : ''}\n</div>`)}
${lignesDuPatron(textes, { ceMatch: !match.statut, langue })}
</section>`;
};

// ---------- La suite ----------

// Les matchs qui ont leur page : leur petite affiche, qui y mène. Les suivants, plus loin : une ligne du programme, sans lien.
const AFFICHES_MAX = 4;
const LIGNES_MAX = 6;
// Quand un bar l’annonce, les deux prochains de chaque club, pas six : la même liste sur toutes les pages d’un club en faisait des
// jumelles (jumelles.mjs), et celui qui a trouvé son bar n’a pas besoin du mois entier. Le reste est dans l’agenda du club.
// Deux qui se jouent : un match reporté ou annulé d’ici là se dit aussi, sans prendre leur place.
const PROCHAINS_PAR_CLUB = 2;
const lesProchainsDeChacun = (match, prochains) => {
  const gardes = [match.domicile, match.exterieur].flatMap((club) => {
    const siens = prochains.filter((m) => [m.domicile.cle, m.exterieur.cle].includes(club.cle));
    const dernier = siens.filter((m) => !m.statut)[PROCHAINS_PAR_CLUB - 1];
    return dernier ? siens.slice(0, siens.indexOf(dernier) + 1) : siens;
  });
  return prochains.filter((m) => gardes.includes(m)).slice(0, LIGNES_MAX);
};
// clubsSuivis : les clubs qui ont leur agenda ; sans eux (la page en anglais : l’agenda est en français), pas de ligne d’agenda.
const prochainsMatchs = (match, { prochains, aUnePage, statutDuMatch, clubsSuivis, textes, voix, soirees }) => {
  const t = textes.match;
  const { langue } = voix;
  const suivis = [match.domicile, match.exterieur].filter((c) => clubsSuivis?.has(c.cle));
  const clubs = !clubsSuivis ? '' : suivis.length
    ? `<span>${e(TEXTES_AGENDA.match.suis)}</span> ${suivis.map((c) => `<a href="${CHEMIN_AGENDA}#${ancreDuClub(c.cle)}">${insigne(c, { taille: TAILLES.liste, fond: 'light' })}${e(c.court)}</a>`).join(' ')}`
    : `<a href="${CHEMIN_AGENDA}">${e(TEXTES_AGENDA.lien)}</a>`;
  const montres = soirees.length && langue === 'fr' ? lesProchainsDeChacun(match, prochains) : prochains.slice(0, LIGNES_MAX);
  const affiches = montres.filter((m) => aUnePage(m) && !m.statut).slice(0, AFFICHES_MAX);
  const reste = montres.filter((m) => !affiches.includes(m));
  const mur = affiches.length ? `<ul class="mur">
${affiches.map((m) => `<li><a href="${voix.adresse(m)}">${afficheDuMatch(m, { classe: 'belle--petite', langue })}<span class="mur__quand"><time datetime="${debutDe(m)}">${e(capitale(jourEtHeure(m, t, voix)))}</time> <span>${e(m.competition)}</span></span></a></li>`).join('\n')}
</ul>\n` : '';
  return `<section class="chap regarder-section prochains${affiches.length && reste.length ? ' prochains--deux' : ''}" aria-labelledby="titre-prochains">
<h2 id="titre-prochains">${e(t.prochains.replace('{clubs}', `${voix.soude(match.domicile.court)}${voix.et}${voix.soude(match.exterieur.court)}`))}</h2>
${mur}${reste.length ? `${rangs(reste.map((m) => rangDuMatch(m, { avecPage: aUnePage(m), suite: statutDuMatch(m), langue })))}\n` : ''}${montres.length ? '' : `<p class="chap__intro">${e(t.aucunProchain)}</p>\n`}${clubs ? `<p class="regarder-agenda__clubs">${clubs}</p>\n` : ''}</section>`;
};

// ---------- La page ----------

// contexte : ce que pages.mjs sait déjà (les soirées, les prochains matchs, les renvois, le fil…) ; semaine : le renvoi vers la liste
// des matchs, sous une page passée (null : aucun).
export const corpsDuMatch = (match, recu) => {
  const { textes, marque, fil, liens, vivant, passe, deplace, maintenant, soirees, groupes, langue = 'fr' } = recu;
  const voix = VOIX[langue];
  const t = textes.match;
  const semaine = recu.semaine === undefined ? ['/matchs/', textes.fil.matchs] : recu.semaine;
  const etat = passe ? 'passe' : !vivant ? 'disparu' : match.statut ?? (match.heureConfirmee && match.debut <= maintenant && match.debut + DUREE_MATCH_MS > maintenant ? 'commence' : 'avenir');
  const suivant = deplace ?? recu.prochains[0];
  const parVille = [...groupes].sort((a, b) => combien(b) - combien(a));
  const contexte = { ...recu, t, voix, etat, suivant, groupes: parVille, action: actionDuJour(marque) };
  if (passe || !vivant) {
    const suite = suivant
      ? `<p class="chap__intro">${e(deplace ? t.deplace : t.passeSuite)}</p>\n${rangs([rangDuMatch(suivant, { avecPage: contexte.aUnePage(suivant), suite: contexte.statutDuMatch(suivant), langue })])}`
      : `<p class="chap__intro">${e(t.passeSansSuite)}</p>`;
    return `${sceneDuSouvenir(match, contexte)}\n${feuille({
      fil,
      pages: [`<section class="chap regarder-section regarder-passe" aria-labelledby="titre-passe">
<h2 id="titre-passe">${e(passe ? t.passe : t.plusAnnonce)}</h2>
${suite}
</section>
${sommaire([...liens, semaine])}`, recu.liste ? `<div class="chap">\n${recu.liste}\n</div>` : ''],
    })}`;
  }
  const soiree = surLesDeuxPages(match.statut ? commentCaMarche(textes, marque) : soireeEnQuatre(match, textes, voix));
  const premiere = pageDeLaFeuille(leMatch(match, contexte));
  const renvois = surLesDeuxPages(sommaire(liens));
  const prochains = prochainsMatchs(match, contexte);
  // Des bars l’annoncent : la page parle d’eux ; ce que fait l’appli un soir de match reste sur les pages qui n’en ont pas encore.
  const corps = soirees.length
    ? [premiere, avecLesBars(match, contexte), ...(match.statut || langue !== 'fr' ? [soiree] : []), pageDeLaFeuille(`<div class="chap">\n${recu.liste ?? appelSurPlace(marque, textes, { bars: contexte.donnees.bars, id: 'appli', courte: true })}\n</div>`), pageDeLaFeuille(prochains), renvois]
    : [premiere, sansBar(match, contexte), soiree, surLesDeuxPages(prochains), renvois];
  return `${sceneDeLAffiche(match, contexte)}\n${feuille({ fil, corps: corps.join('\n') })}`;
};

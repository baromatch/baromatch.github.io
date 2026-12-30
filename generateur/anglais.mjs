// Les pages en anglais, pour qui vient voir un match à Paris (touristes, expatriés) : faites au même passage, des mêmes
// données, avec les mêmes scènes que les pages en français (scene.mjs, match.mjs, ville-en-carton.mjs, disque.mjs), dans leurs
// mots à elles (contenu/en.json).
//   /en/                    Where to watch football in Paris : la jumelle de /regarder-le-match/paris/. Paris en carton, qu’on
//                           touche : chaque numéro mène, dans la page, à ses bars, ou à ce qu’on trouve autour.
//   /en/premier-league/     la Premier League à l’heure de Paris : la jumelle de /matchs/competition/premier-league/, avec les mêmes morceaux
//                           (competition.mjs) ; ses clubs mènent à leur prochain match. Elle dit les horaires ; où les voir, sa voisine :
//   /en/premier-league/pubs-in-paris/  dans un pub de Paris (coin-en-page.mjs) : la jumelle de …/premier-league/bars-a-paris/.
//   /en/champions-league/   la Ligue des champions (la jumelle de /matchs/competition/ligue-des-champions/), puis la Ligue Europa et la Ligue
//                           Conférence.
//   /en/matches/<slug>/     la version anglaise d’une page de match (la jumelle de /matchs/<slug>/), seulement pour la
//                           Premier League, les coupes d’Europe et les matchs du PSG (en.json : selection, clubsSuivis).
// Paris seulement : une page en anglais ne montre que les vrais bars publiés de Paris. Une page de match en anglais est
// faite de sa jumelle française et vit comme elle : les 14 prochains jours, puis « This match has been played » 30 jours
// en noindex, puis plus rien (construire.mjs efface ce que l’état connaît et que le passage n’écrit plus).
// L’index : une page de match, avec au moins 2 vrais bars de Paris (SEUILS.barsParMatchEnAnglais ; sa jumelle française a son propre nombre, SEUILS.barsParMatch) ;
// /en/, dès que Paris a un vrai bar publié (la règle de sa jumelle, la page de Paris : pages.mjs), qu’il montre un match
// choisi ou pas ; la page d’une compétition, dès 2 matchs à venir, avec ou sans bar, comme sa jumelle française (suivre.mjs,
// dansLIndex). Jusqu’au 28 décembre 2026, elle attendait un bar de Paris : elle ne disait que des heures, une partie des matchs, et
// presque rien d’autre. Elle répond maintenant à elle seule (« premier league matches this weekend », à l’heure de Paris, toute la journée,
// et comment trouver un bar) ; sans bar, elle le dit, et son titre ne promet rien. hreflang (fr ↔ en, x-default vers le français) seulement
// entre deux jumelles indexables qui passent le contrôle, et le lien visible « English » / « Français » dès qu’elles le passent
// (lierLesLangues, appelé par site.mjs après le contrôle).
// Un titre ne dit « where to watch » (match, compétition) que si la page montre un vrai bar de Paris, comme en français.
// Ni offre de bar, ni mot de boisson (loi Evin), ni score ; l’heure de Paris écrite à l’anglaise ; les clubs sous le nom
// qu’un Anglais leur donne (nomAnglais) ; l’état de l’appli dit dès la scène de chaque page.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ENVOI_DE_LA_LISTE } from './attente.mjs';
import { DESCRIPTION_MAX, DESCRIPTION_MIN, TITRE_MAX, TITRE_MIN } from './bornes.mjs';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { CHEMINS_DU_COIN, TEXTES_DU_COIN } from './coin.mjs';
import { laPageDuCoin } from './coin-en-page.mjs';
import { morceauxDUneCompetition, nAQueLesFrancais } from './competition.mjs';
import { cartonDeLaCompetition, etalDeLaCompetition, lumiereDuMatch } from './disque.mjs';
import { DUREE_MATCH_MS } from './donnees.mjs';
import { commentCaMarche, leMetro, page, REPERE_DU_PARTAGE } from './gabarits.mjs';
import { heureDuJour, jourDeParis } from './heure.mjs';
import { adresseDe, cheminDuBar, cheminDuMatch, debutDe, filDAriane, IMAGE, listeDesBars, pageWeb } from './jsonld.mjs';
import { cheminEnAnglais, heureALAnglaise, jourALAnglaise, jourEntierALAnglaise, VOIX } from './langue.mjs';
import { corpsDuMatch, FEUILLE_DU_MATCH } from './match.mjs';
import { dansLOrdreDe } from './ordre.mjs';
import { couper, grouperParLieu, SEUILS } from './pages.mjs';
import { chapitre, etatDuMatch as ouEnEst, feuille, lieux, motsDeLaScene, pageDeLaFeuille, rangDuMatch, rangs, resteSurCarton, SANS_EXTRAIT, scene, sommaire, surLesDeuxPages, titreEnLignes } from './scene.mjs';
import { cheminDeLaCompetition, dansLIndex, feuillesDUneCompetition, TEXTES_SUIVRE } from './suivre.mjs';
import { tableauPossible } from './tableau.mjs';
import { echapper as e, sansAccents, slug as motsDuNom } from './texte.mjs';
import { titreJustifie } from './titre.mjs';
import { villeATOucher } from './ville-en-carton.mjs';
import { enChapitre, FEUILLES_DE_PARIS, ouvrir } from './villes.mjs';

export { cheminEnAnglais, heureALAnglaise, jourALAnglaise, jourEntierALAnglaise };
export const TEXTES_EN = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'en.json'), 'utf8'));
export const CHEMINS_EN = { paris: '/en/', premierLeague: '/en/premier-league/', championsLeague: '/en/champions-league/' };
const POUR_LES_BARS = '/en/for-bars/#proposer';
// La ville des pages en anglais, et sa page en français.
const VILLE = 'paris';
const PARIS_EN_FRANCAIS = '/regarder-le-match/paris/';
// Le championnat dont les clubs sont « les clubs français » (pour dire que le calendrier européen les suit).
const CHAMPIONNAT_FRANCAIS = 'Ligue 1';
// Dans une liste de matchs, le premier jour est ouvert, et les suivants tant qu’ensemble ils ne dépassent pas ce nombre de matchs ; les
// autres sont des plis. Une compétition en ouvre un peu moins que Paris : elle liste plusieurs semaines, à côté d’une page plus courte.
const JOURNEE_OUVERTE = { paris: 10, competition: 9 };

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');

// « Sat 24 Oct, 9:00 pm (Paris time) » ; sans heure fixée : « Sat 31 Oct, kick-off time to be confirmed ».
export const quandALAnglaise = (match, t = TEXTES_EN) => (match.heureConfirmee
  ? `${jourALAnglaise(match.debut)}, ${heureALAnglaise(match.debut)} ${t.quand.heureDeParis}`
  : `${jourALAnglaise(match.debut)}, ${t.quand.aConfirmer}`);

// ---------- Les matchs choisis ----------

// La sorte d’un match qui a sa page en anglais (« premier-league », « champions-league », « europe », « club » pour un
// match du PSG dans une autre compétition), ou null.
export const sorteDuMatch = (match, { competitions = {}, t = TEXTES_EN } = {}) => {
  const nom = competitions[match.competition] ?? match.competition;
  if (t.selection[nom]) return t.selection[nom];
  return t.clubsSuivis.some((cle) => cle === match.domicile.cle || cle === match.exterieur.cle) ? 'club' : null;
};

// Le nom court d’un club tel qu’un Anglais le dit : celui d’en.json (« noms ») ; sinon le nom court du site (« Man City »), quand il
// vient des données ; un nom que clubs.json dit en français (« Mayence ») cède au nom que donnent les données, sans son sigle.
// Comme les journaux anglais, sans les signes que la police de la page n’a pas (« Slovan Bratislava », « Bialystok ») : un seul « Š »
// ferait charger sa seconde moitié, 26 Ko.
const enLettresCourantes = (texte) => String(texte ?? '').replace(/[^\u0000-\u00FF’–]/g, (lettre) => sansAccents(lettre));
export const nomAnglais = (club, t = TEXTES_EN) => {
  if (Object.hasOwn(t.noms, club.cle)) return t.noms[club.cle];
  const duNom = motsDuNom(club.nom ?? '').split('-');
  const vientDesDonnees = motsDuNom(club.court ?? '').split('-').every((mot) => duNom.some((m) => m.startsWith(mot)));
  return enLettresCourantes(vientDesDonnees || !club.nom ? club.court : club.nom.replace(/\b(?:A?FC|CF)\b/g, '').replace(/\s+/g, ' ').trim());
};
// « PSG v Barcelona ».
const nomDuMatch = (m) => `${m.domicile.court}${VOIX.en.entre}${m.exterieur.court}`;
const parLieu = (a, b) => (a.arrondissement?.numero ?? 0) - (b.arrondissement?.numero ?? 0) || a.nom.localeCompare(b.nom, 'fr');
// Les clubs que le visiteur anglais vient voir (en.json) : ceux que la page de la Premier League met en avant.
const parDebut = dansLOrdreDe(TEXTES_EN.competition.journee.dAbord);

// Le premier texte dont la longueur va (un titre de 15 à 60 caractères, une description de 70 à 155) ; sinon le dernier,
// coupé proprement : les bornes que le contrôle vérifie.
const choisir = (candidats, min, max, suite) => {
  const juste = candidats.find((texte) => texte.length >= min && texte.length <= max);
  if (juste) return juste;
  const dernier = candidats.at(-1);
  return couper(dernier.length < min ? `${dernier}${suite}` : dernier, max);
};
const titre = (...candidats) => choisir(candidats, TITRE_MIN, TITRE_MAX, ' — Baromatch');
const description = (...candidats) => choisir(candidats, DESCRIPTION_MIN, DESCRIPTION_MAX, ' Kick-off times in Paris, on Baromatch.');

// ---------- Les pages ----------

// pages : celles du passage en français (les pages de matchs, dont celles des matchs passés) ; images : le rendu des
// images de partage est là (une page de match reprend alors l’image de sa jumelle).
export const fabriquerLesPagesAnglaises = ({ donnees, contenu, cadre, avecPresse = false, pages = [], anciens = {}, images = false }) => {
  const t = contenu.anglais ?? TEXTES_EN;
  const { marque, textes, competitions = {} } = contenu;
  const { maintenant } = donnees;
  const ouverte = Boolean(marque.appli?.ouverte);
  const enCoursOuAVenir = (m) => m.debut + DUREE_MATCH_MS > maintenant;
  const deParis = (s) => s.bar.ville.cle === VILLE;
  const sortie = [];

  // Un match dit en anglais : ses deux clubs et sa compétition, et sa sorte (lue sur ses noms d’origine).
  const leClub = (club) => ({ ...club, nom: enLettresCourantes(club.nom), court: nomAnglais(club, t) });
  const enAnglais = (m) => ({ ...m, sorte: sorteDuMatch(m, { competitions, t }), competition: t.competitions[m.competition] ?? m.competition, domicile: leClub(m.domicile), exterieur: leClub(m.exterieur) });
  const tous = donnees.matchs.map(enAnglais);
  const deSorte = (sorte) => tous.filter((m) => m.sorte === sorte && enCoursOuAVenir(m)).sort(parDebut);

  // Les matchs choisis qui ont leur page en français : leur page en anglais. Un match encore au programme garde son objet
  // (ses soirées) ; un match passé ou retiré, ce que l’état en garde.
  const jumelles = pages.filter((p) => p.type === 'match')
    .map((fr) => ({ fr, match: enAnglais(fr.partage?.match ?? { ...fr.memoire, debut: Date.parse(fr.memoire.debut), soirees: [] }) }))
    .filter(({ match }) => match.sorte);
  const avecPage = new Set(jumelles.map(({ match }) => match.slug));
  const aUnePage = (m) => avecPage.has(m.slug);
  // Les matchs à venir qui ont leur page, dans l’ordre du coup d’envoi.
  const aVenir = jumelles.filter(({ fr }) => fr.partage).map(({ match }) => match).sort(parDebut);
  // Le programme du soir, le même que « Ce soir » en français (pages.mjs) : tous les matchs du jour qui ne sont pas finis. Un match sans
  // page en anglais mène à sa page en français, et le dit.
  const aujourdhui = jourDeParis(maintenant);
  const duJour = tous.filter((m) => jourDeParis(m.debut) === aujourdhui);
  const ceSoir = duJour.filter(enCoursOuAVenir).sort(parDebut);
  const enFrancaisSeulement = new Set(pages.filter((p) => p.type === 'match' && p.partage).map((p) => p.partage.match.slug).filter((slug) => !avecPage.has(slug)));
  // Les vrais bars de Paris qui montrent un de ces matchs (un match reporté ou annulé ne compte pas).
  const barsDe = (matchs) => [...new Map(matchs.filter((m) => !m.statut).flatMap((m) => m.soirees.filter(deParis)).map((s) => [s.bar.id, s.bar])).values()].sort(parLieu);
  const barsDeParis = donnees.bars.filter((b) => b.ville.cle === VILLE).sort(parLieu);

  // ---------- Les morceaux ----------
  const accueil = { nom: t.fil.accueil, chemin: '/' };
  const paris = { nom: t.fil.paris, chemin: CHEMINS_EN.paris };
  const parisCourt = { nom: t.fil.parisCourt, chemin: CHEMINS_EN.paris };
  // Le fil, en tête de la feuille, depuis Paris ; les données structurées le disent depuis l’accueil (filDAriane), où mène le logo.
  const fil = (etapes) => `<nav class="regarder-fil" aria-label="${e(t.fil.ariane)}">
  <ol>
${etapes.map((etape, i) => (i === etapes.length - 1
    ? `    <li aria-current="page">${e(etape.nom)}</li>`
    : `    <li><a href="${etape.chemin}">${e(etape.nom)}</a></li>`)).join('\n')}
  </ol>
</nav>`;
  const nombre = (n, un, plusieurs) => remplir(n === 1 ? un : plusieurs, { n });
  const compte = (n) => nombre(n, t.bars.compte, t.bars.comptePluriel);
  // « Tuesday 22 December at 9:00 pm » ; sans heure fixée : « …, kick-off time to be confirmed ».
  const enEntier = (m) => `${VOIX.en.jour(m.debut)}${m.heureConfirmee ? ` ${t.match.a} ${VOIX.en.heure(m.debut)}` : `, ${t.match.aConfirmer}`}`;
  // Ce qu’on envoie à un ami avec l’adresse d’un match à venir : une question, comme en français.
  const messageDuPartage = (m) => remplir(t.guide.message, { match: nomDuMatch(m), quand: enEntier(m) });
  // Un match reporté ou annulé le dit partout où il est listé ; sinon ses bars de Paris, quand Paris en a.
  const statut = (m) => (m.statut ? ` · <strong>${e(t.match[m.statut])}</strong>` : '');
  const etatDuMatch = (m) => statut(m) || (barsDeParis.length
    ? ` · <span class="regarder-compte">${e(barsDe([m]).length ? compte(barsDe([m]).length) : t.bars.pasDeBar)}</span>` : '');
  const atouts = (bar) => {
    const liste = [];
    if (Number.isInteger(bar.atouts.screens) && bar.atouts.screens > 0) liste.push(nombre(bar.atouts.screens, t.atouts.screens, t.atouts.screensPluriel));
    for (const cle of ['sound', 'bothCamps', 'outdoor', 'food', 'standing']) if (bar.atouts[cle] === true) liste.push(t.atouts[cle]);
    return liste.length ? `\n      <ul class="regarder-atouts">${liste.map((a) => `<li>${e(a)}</li>`).join('')}</ul>` : '';
  };
  // Un bar, sous le grand numéro de son arrondissement (scene.mjs, lieux) : son nom (vers sa page, en français), sa rue, ce qu’il dit
  // de lui, et sur un guide sa prochaine soirée ; jamais son offre.
  const carteDuBar = (bar, { niveau, suite = '' }) => `<li class="regarder-carte">
      <h${niveau} class="regarder-carte__nom"><a href="${cheminDuBar(bar)}" hreflang="fr">${e(bar.nom)}</a></h${niveau}>
      <p class="regarder-carte__lieu">${e(bar.adresse)}</p>${atouts(bar)}${suite}
    </li>`;
  const enFrancais = `<p class="regarder-note">${e(t.bars.enFrancais)}</p>`;
  const lienDuMatch = (m) => (aUnePage(m) ? `<a href="${cheminEnAnglais(m.slug)}">${e(nomDuMatch(m))}</a>` : e(nomDuMatch(m)));
  const prochaineSoiree = (m) => `\n      <p class="regarder-carte__suite">${m
    ? `${e(t.bars.prochaine)} ${lienDuMatch(m)}, <time datetime="${debutDe(m)}">${e(quandALAnglaise(m, t))}</time>${statut(m)}.` : e(t.bars.sansSoiree)}</p>`;
  // Les bars d’un guide, chacun avec le prochain de ces matchs qu’il montre.
  const lesBars = (bars, matchs) => {
    const carte = (bar, niveau) => carteDuBar(bar, { niveau, suite: prochaineSoiree(matchs.find((m) => m.soirees.some((s) => s.bar.id === bar.id))) });
    return `${grouperParLieu(bars, (b) => b).map(({ quartiers }) => lieux(quartiers, carte, { niveau: 3, ancres: true, langue: 'en' })).join('\n')}\n${enFrancais}`;
  };
  const tuTiensUnBar = sommaire([[POUR_LES_BARS, t.bars.proposerMonBar, t.bars.tuTiensUnBar]]);
  const listeDesMatchs = (nom, matchs) => ({
    '@type': 'ItemList',
    name: nom,
    numberOfItems: matchs.length,
    itemListElement: matchs.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: nomDuMatch(m), ...(aUnePage(m) ? { url: adresseDe(cheminEnAnglais(m.slug)) } : {}) })),
  });

  // Où en est l’appli (marque.json) : une ligne sous l’action de la scène ; la phrase entière sur la feuille.
  const plateformes = [marque.appli?.android && 'Android', marque.appli?.iphone && 'iPhone'].filter(Boolean).join(' and ');
  const etatDeLAppli = e(ouverte ? remplir(t.appli.etatOuverte, { plateformes }) : t.appli.etat);
  // Ce que fait l’appli : au futur tant qu’aucun bar de Paris n’est publié et qu’elle n’est pas ouverte.
  const promesseDeLAppli = ouverte || barsDeParis.length ? t.match.quoi : t.match.quoiBientot;
  const noteDeLAppli = `<p class="regarder-note">${e(ouverte ? remplir(t.appli.ouverte, { plateformes }) : t.appli.fermee)}</p>`;
  const magasins = [['Android', marque.appli?.android], ['iPhone', marque.appli?.iphone]].filter(([, lien]) => ouverte && lien)
    .map(([nom, lien]) => `<a class="capsule" href="${e(lien)}">${e(t.appel.ouverte)} · ${nom}</a>`).join('\n  ');

  // Être prévenu : tant que l’appli n’est pas ouverte, la liste d’attente de Paris (l’adresse et la ville, comme sur l’accueil, rien
  // d’autre) ; ensuite, les magasins. Sous le bouton, quand on écrit et chez qui l’inscription part, comme en français ; puis, dans un
  // pli, l’essentiel de la confidentialité en anglais (la page Confidentialité est en français) : qui, pourquoi, quoi, le prestataire,
  // combien de temps, les droits et l’adresse à qui écrire.
  // niveau : 2, un chapitre ; 3, un bloc dans le chapitre qui le porte (la page d’un match).
  const contact = `<a href="mailto:${e(t.attente.viePriveeContact)}">${e(t.attente.viePriveeContact)}</a>`;
  const viePrivee = `<details class="question attente__vie-privee">
<summary>${e(t.attente.viePriveeTitre)}</summary>
<ul>
${t.attente.viePrivee.map(([nom, texte]) => `<li><strong>${e(nom)}</strong> ${texte.split('{contact}').map(e).join(contact)}</li>`).join('\n')}
</ul>
</details>`;
  const appel = (niveau) => {
    if (ouverte) {
      const lesMagasins = `<div class="regarder-appel" id="appli">
  ${magasins}
  <p>${e(t.appel.ouverteNote)}</p>
</div>
${noteDeLAppli}`;
      return niveau === 3 ? lesMagasins : `<div class="chap">\n${lesMagasins}\n</div>`;
    }
    const [avant, apres] = niveau === 3 ? ['<div class="regarder-attente regarder-attente--bloc">\n  <h3 id="titre-attente">', '</div>']
      : ['<section class="chap regarder-section regarder-attente" aria-labelledby="titre-attente">\n  <h2 id="titre-attente">', '</section>'];
    return `${avant}${e(t.attente.titre)}</h${niveau}>
  <form class="attente" id="attente" action="${ENVOI_DE_LA_LISTE}" method="POST">
    <label class="attente__etiquette" for="attente-mail">${e(t.attente.etiquette)}</label>
    <div class="attente__ligne">
      <input class="attente__champ" id="attente-mail" name="email" type="email" inputmode="email" autocomplete="email" placeholder="${e(t.attente.exemple)}" pattern="[^@\\s]+@[^@\\s]+\\.[^@\\s]+" title="${e(`A full address, like ${t.attente.exemple}`)}" aria-describedby="attente-usage" required>
      <button class="attente__bouton" type="submit" aria-describedby="attente-envoi">${e(t.attente.bouton)}</button>
    </div>
    <div class="attente__piege" aria-hidden="true"><label for="attente-piege">Leave this field empty</label><input id="attente-piege" type="text" name="_gotcha" tabindex="-1" autocomplete="off"></div>
    <input type="hidden" name="_subject" value="${e(textes.attente.sujet)}">
    <input type="hidden" name="ville" value="Paris">
    <p class="attente__note" id="attente-usage">${e(t.attente.note)} <a href="/confidentialite.html#liste-attente" hreflang="fr">${e(t.attente.lienNote)}</a>.</p>
    <p class="attente__envoi" id="attente-envoi">${e(t.attente.envoi)}</p>
  </form>
  ${noteDeLAppli}
  ${viePrivee}
${apres}`;
  };
  const imageGenerale = { adresse: IMAGE, alt: t.imageAlt };
  const ajouter = (p) => {
    const rendue = { ...p, langue: 'en', partage: p.partage ?? false };
    // « 8:45 pm » ne se coupe pas : dans le contenu, une espace insécable entre l’heure et « pm ».
    const ecrire = (image) => page({ cadre, marque, avecPresse, textesDuPartage: { bouton: t.partage }, ...rendue, image })
      .replace(/<main [\s\S]*<\/main>/, (main) => main.replace(/(\d) (?=[ap]m\b)/g, '$1\u00a0'));
    sortie.push({ ...rendue, contenu: ecrire(p.image ?? imageGenerale) });
    // L’image de la jumelle française n’existe que si sa page passe le contrôle : la version avec l’image générale est
    // prête (lierLesLangues la prend sinon).
    if (p.image) sortie.at(-1).sansImageDeLaJumelle = ecrire(imageGenerale);
  };
  // Les deux guides d’une compétition : leurs textes, leur nom dans le fil, leur adresse. Leur titre ne parle de bars que s’ils en ont, et jamais
  // quand une autre page les dit (coin) : la page garde alors ses horaires en tête, avec un bar comme sans.
  const GUIDES = {
    'premier-league': { textes: t.premierLeague, nom: t.fil.premierLeague, chemin: CHEMINS_EN.premierLeague, jumelle: cheminDeLaCompetition('premier-league'), coin: CHEMINS_DU_COIN.en },
    'champions-league': { textes: t.championsLeague, nom: t.fil.championsLeague, chemin: CHEMINS_EN.championsLeague, jumelle: cheminDeLaCompetition('ligue-des-champions') },
  };
  const versLeGuide = (sorte) => { const g = GUIDES[sorte]; return [g.chemin, !g.coin && barsDe(deSorte(sorte)).length ? g.textes.titre : g.textes.titreSansBar]; };
  const versLeCoin = [CHEMINS_DU_COIN.en, `${TEXTES_DU_COIN.en.nom} ${TEXTES_DU_COIN.en.sansMatch}`];

  // ---------- Les pages des matchs : la scène et la feuille de la page en français (match.mjs) ----------
  const textesDuMatch = { match: { ...t.match, quoi: promesseDeLAppli }, premiersBars: t.premiersBars, filDuSoir: t.filDuSoir, commentCaMarche: t.commentCaMarche, places: t.appel.lesPlaces };
  for (const { fr, match } of jumelles) {
    const chemin = cheminEnAnglais(match.slug);
    const nom = nomDuMatch(match);
    const vivant = Boolean(fr.partage);
    const passe = !enCoursOuAVenir(match);
    const guide = GUIDES[match.sorte];
    const etapes = [accueil, paris, ...(guide ? [guide] : []), { nom, chemin }];
    const quand = quandALAnglaise(match, t);
    const clubs = [match.domicile.cle, match.exterieur.cle];
    const prochains = tous.filter((m) => m.slug !== match.slug && m.debut > Math.max(match.debut, maintenant - DUREE_MATCH_MS) && enCoursOuAVenir(m)
      && [m.domicile.cle, m.exterieur.cle].some((cle) => clubs.includes(cle))).sort((a, b) => a.debut - b.debut);
    const soirees = vivant && !passe ? match.soirees.filter(deParis) : [];
    const bars = soirees.map((s) => s.bar).sort(parLieu);
    const ailleurs = vivant && match.soirees.length > soirees.length
      ? `<p class="regarder-note">${e(t.match.ailleurs)} <a href="${fr.chemin}" hreflang="fr">${e(t.match.ailleursLien)}</a>.</p>\n` : '';
    // « where to watch it » : seulement avec un vrai bar de Paris, pour un match qui se joue.
    const ou = bars.length > 0 && !match.statut;
    const corps = () => corpsDuMatch(match, {
      langue: 'en', donnees, textes: textesDuMatch, marque, maintenant, vivant, passe, soirees, groupes: grouperParLieu(soirees, (s) => s.bar),
      prochains, aUnePage, clubsSuivis: null, semaine: null, etatDeLAppli, statutDuMatch: statut, fichier: Boolean(fr.evenement), promesse: ou ? t.match.ou : '',
      deplace: !passe && !vivant ? tous.find((m) => m.ids.some((id) => match.ids?.includes(id)) && aUnePage(m)) : null,
      compteDesBars: e(compte(bars.length)), lesBars: remplir(bars.length === 1 ? t.bars.leMontre : t.bars.leMontrent, { bars: compte(bars.length) }),
      carte: (s, niveau) => carteDuBar(s.bar, { niveau }), apresLesBars: `\n${ailleurs}${enFrancais}`,
      liste: `${bars.length ? '' : ailleurs}${appel(3)}`, aucun: barsDeParis.length === 0,
      enPlus: match.heureConfirmee && !match.statut ? remplir(t.quand.royaumeUni, { heure: heureALAnglaise(match.debut, 'Europe/London') }) : '',
      liens: [...(guide ? [versLeGuide(match.sorte)] : []), [CHEMINS_EN.paris, t.retour]], fil: fil([parisCourt, ...(guide ? [guide] : []), { nom, chemin }]),
    }).replace('%attente%', '#attente');
    const commun = { type: 'match-en', cle: match.slug, jumelle: fr.chemin, date: new Date(match.debut).toISOString(), chemin, piece: 'match', feuilles: [FEUILLE_DU_MATCH], corps: corps() };

    if (!vivant || passe) {
      // Passé, ou plus au programme : la page le dit, sans score, et mène au prochain match d’un des deux clubs.
      const etat = passe ? t.match.passe : t.match.plusAnnonce;
      const titrePage = passe ? titre(`${nom}, ${jourALAnglaise(match.debut)}: match played — Baromatch`, `${nom}: match played`, nom) : titre(`${nom}: no longer in the calendar — Baromatch`, `${nom}: no longer in the calendar`, nom);
      const desc = description(
        remplir(t.match.descriptionPasse, { match: `${nom} (${match.competition})`, quand, etat }),
        remplir(t.match.descriptionPasse, { match: nom, quand, etat }),
        remplir(t.match.descriptionPasse, { match: nom, quand: jourALAnglaise(match.debut), etat }),
      );
      ajouter({ ...commun, indexable: false, titre: titrePage, description: desc, jsonld: [pageWeb({ chemin, titre: titrePage, description: desc, inLanguage: 'en' }), filDAriane(etapes)] });
      continue;
    }

    const promesse = remplir(ou ? t.match.titrePage : t.match.titrePageSansBar, { match: nom });
    const titrePage = titre(`${promesse} — Baromatch`, promesse, `${nom}: Paris time`, nom);
    const valeurs = { bars: compte(bars.length), verbe: bars.length > 1 ? 'are' : 'is' };
    const modele = bars.length ? t.match.descriptionAvecBars : t.match.descriptionSansBar;
    const desc = description(
      remplir(modele, { ...valeurs, match: `${nom} (${match.competition})`, quand }),
      remplir(modele, { ...valeurs, match: nom, quand }),
      remplir(modele, { ...valeurs, match: nom, quand: jourALAnglaise(match.debut) }),
    );
    // L’image de la jumelle (sa carte), quand le rendu des images est là : celle que montre WhatsApp à côté du lien.
    const image = images && fr.imageDePartage ? { adresse: fr.imageDePartage.adresse, alt: remplir(t.match.alt, { match: nom, quand }) } : null;
    ajouter({
      ...commun, indexable: bars.length >= SEUILS.barsParMatchEnAnglais, horsPlan: Boolean(match.statut), titre: titrePage, description: desc, barsNommes: bars.map((b) => b.id), image,
      partage: { message: match.statut || match.debut <= maintenant ? '' : messageDuPartage(match) },
      jsonld: [pageWeb({ chemin, titre: titrePage, description: desc, inLanguage: 'en' }), filDAriane(etapes), ...(bars.length ? [listeDesBars(t.match.titreBars, bars)] : [])],
    });
  }

  // ---------- Les guides : Paris, la Premier League, la Ligue des champions ----------
  // Une liste par jour : le jour, puis ses heures. Les premiers jours sont ouverts, jusqu’à JOURNEE_OUVERTE matchs ; les suivants sont
  // des plis, chacun avec son nombre de matchs. grand : le chiffre du jour en très grand (competition.css, .date) ; sinon, une ligne, et
  // « Tonight, Tuesday 22 December » pour le jour même.
  const duSoir = (matchs) => matchs.every((m) => heureDuJour(m.debut) >= 17);
  const joursDe = (matchs, { grand = false, sansCompetition = false } = {}) => {
    // Sans sa compétition, ou quand ses bars ont leur ligne (suivre.css, .regarder-compte), une ligne se passe de « · ».
    const suite = (m) => (sansCompetition || (grand && !m.statut) ? etatDuMatch(m).replace(/^ · /, sansCompetition ? '' : ' ') : etatDuMatch(m));
    const ligne = (m) => (enFrancaisSeulement.has(m.slug)
      ? rangDuMatch(m, { avecPage: true, sousUnJour: true, sansCompetition, langue: 'en', suite: `${suite(m)}, ${e(t.guide.pageEnFrancais)}` }).replace(`href="${cheminEnAnglais(m.slug)}"`, `href="${cheminDuMatch(m)}" hreflang="fr"`)
      : rangDuMatch(m, { avecPage: aUnePage(m), sousUnJour: true, sansCompetition, langue: 'en', suite: suite(m) }));
    const [ouverts, plis] = [[], []];
    let avant = 0;
    for (const jour of new Set(matchs.map((m) => jourDeParis(m.debut)))) {
      const lesSiens = matchs.filter((m) => jourDeParis(m.debut) === jour);
      const ouvert = !plis.length && (!avant || avant + lesSiens.length <= JOURNEE_OUVERTE[grand ? 'competition' : 'paris']);
      avant += lesSiens.length;
      const leJour = jourEntierALAnglaise(Date.parse(`${jour}T12:00:00Z`));
      const [semaine, numero, mois] = leJour.split(' ');
      const enLettres = jour === aujourdhui ? `${duSoir(lesSiens) ? t.guide.ceSoir : t.guide.aujourdhui} ${leJour}` : leJour;
      const date = grand ? `<h3 class="regarder-jour date"><span>${semaine}</span> <b>${numero}</b> <span>${mois}</span></h3>` : `<h3 class="regarder-jour">${enLettres}</h3>`;
      const lignes = rangs(lesSiens.map(ligne));
      if (ouvert) ouverts.push(`${date}\n${lignes}`);
      else plis.push(`<details class="${grand ? 'pli' : 'question'}"><summary>${grand ? date : `<span>${enLettres}</span>`} <small>${e(nombre(lesSiens.length, t.guide.matchs, t.guide.matchsPluriel))}</small></summary>\n${lignes}\n</details>`);
    }
    return { ouverts, plis };
  };
  const parJour = (matchs, options = {}) => {
    const { ouverts, plis } = joursDe(matchs, options);
    const ensuite = plis.join('\n');
    return [...ouverts, ensuite && !options.grand ? `<div class="questions">\n${ensuite}\n</div>` : ensuite].filter(Boolean).join('\n');
  };
  // avecBars : les vrais bars de Paris qui montrent un match du guide (sa description) ; montres : ceux que la page montre.
  // descriptions : ce que la description peut dire de la journée qui vient, de la plus riche à la plus courte.
  const ajouterUnGuide = ({ textes: tg, titrePage: nomDeLaPage, descriptions = [], titreDesMatchs = tg.titreMatchs, matchs, bars, montres, nom, ...p }) => {
    const titrePage = titre(`${nomDeLaPage} — Baromatch`, nomDeLaPage);
    const desc = description(...descriptions, bars.length ? remplir(tg.descriptionAvecBars, { bars: compte(bars.length), verbe: bars.length > 1 ? 'are' : 'is' }) : tg.descriptionSansBar);
    ajouter({
      type: 'guide-en', partage: true, ...p, titre: titrePage, description: desc, barsNommes: montres.map((b) => b.id),
      jsonld: [
        pageWeb({ type: 'CollectionPage', chemin: p.chemin, titre: titrePage, description: desc, inLanguage: 'en' }),
        filDAriane([accueil, paris, ...(nom ? [{ nom, chemin: p.chemin }] : [])]),
        ...(matchs.length ? [listeDesMatchs(titreDesMatchs, matchs)] : []),
        ...(montres.length ? [listeDesBars(tg.titreBars, montres)] : []),
      ],
    });
  };

  // Paris : la ville en carton, qu’on touche ; les matchs choisis à venir ; tous ses vrais bars, chacun avec sa prochaine soirée ; ce
  // qu’on trouve autour de chaque numéro ; ce qu’il faut savoir. Indexable comme sa jumelle, la page de Paris (pages.mjs) : avec son
  // guide écrit, dès son premier vrai bar.
  {
    const tp = t.paris;
    const barsDu = (n) => barsDeParis.filter((b) => b.arrondissement?.numero === n).length;
    const nBars = (n) => nombre(n, t.bars.bar, t.bars.barPluriel);
    // Chaque numéro mène dans la page : à ses bars s’il en a, sinon à ce qu’on trouve autour.
    const ancre = (n) => `${VILLE}-${n}`;
    const ville = villeATOucher({
      langue: 'en', adresse: (n) => `#${ancre(n)}`, bars: barsDu, legende: tp.plan, invite: tp.choisis,
      phraseDe: (n, combien) => `${n}${VOIX.en.rang(n)}: ${t.numeros[n - 1]}${combien ? ` · ${nBars(combien)}` : ''}`,
    });
    const laScene = scene({
      classe: 'paris',
      dedans: `${titreEnLignes(tp.lignes)}
<div class="objet">${ville}</div>
<div class="scene__mots page">
<p class="scene__phrase">${e(promesseDeLAppli)}</p>
<p class="scene__verite">${e(barsDeParis.length ? remplir(barsDeParis.length === 1 ? t.bars.estIci : t.bars.sontIci, { bars: compte(barsDeParis.length) }) : tp.sansBarCourt)}</p>
<div class="scene__geste">
${ouverte ? `<div class="regarder-appel">\n  ${magasins}\n</div>` : `<a class="scene__bouton" href="#attente">${e(t.match.prevenir)}</a>`}
<p class="scene__etat">${etatDeLAppli}</p>
</div>
</div>`,
    });
    // Ce soir d’abord, puis les matchs choisis des deux semaines ; sans match ce soir, la page le dit.
    const listes = [...ceSoir, ...aVenir.filter((m) => jourDeParis(m.debut) !== aujourdhui)];
    const chapeau = ceSoir.length ? (duSoir(ceSoir) ? tp.chapeauCeSoir : tp.chapeauAujourdhui) : duJour.some((m) => !m.statut) ? tp.chapeauFini : tp.chapeau;
    const matchs = chapitre({
      id: 'titre-matchs', titre: tp.titreMatchs, intro: listes.length ? chapeau : tp.sansMatch,
      corps: `${listes.length ? `${parJour(listes)}\n` : ''}${sommaire([versLeGuide('premier-league'), versLeCoin, versLeGuide('champions-league')])}`,
    });
    const sesBars = chapitre(barsDeParis.length ? { id: 'titre-bars', titre: tp.titreBars, corps: `${lesBars(barsDeParis, tous.filter(enCoursOuAVenir).sort(parDebut))}\n${tuTiensUnBar}` }
      : { id: 'titre-bars', titre: tp.titreBars, intro: tp.sansBar, corps: tuTiensUnBar });
    const numeros = chapitre({
      id: 'titre-numeros', titre: tp.titreNumeros, intro: tp.chapeauNumeros,
      corps: `<ol class="par-numero">
${t.numeros.map((autour, i) => { const n = i + 1; return `<li${barsDu(n) ? '' : ` id="${ancre(n)}"`}><b>${n}<sup>${VOIX.en.rang(n)}</sup></b> <span>${e(autour).replace(', ', ',<br>')}${barsDu(n) ? ` <a href="#${ancre(n)}">${nBars(barsDu(n))}</a>` : ouverte ? '' : ` <a class="suite" href="#attente">${e(tp.pasEncore)}</a>`}</span></li>`; }).join('\n')}
</ol>`,
    });
    const conseils = `<div class="chap recit"><section class="regarder-section regarder-guide" aria-labelledby="titre-conseils">
<h2 id="titre-conseils">${e(tp.titreConseils)}</h2>
${tp.conseils.map((conseil) => { const [, phrase, reste] = /^(.+?\.) (.+)$/.exec(conseil); return `<p><strong>${e(phrase)}</strong> ${e(reste)}</p>`; }).join('\n')}
</section></div>`;
    const comment = `${enChapitre(commentCaMarche(t, marque))}\n${REPERE_DU_PARTAGE}`;
    // Avec des bars, ils passent devant ; sans bar, ce qui se joue d’abord, puis la liste d’attente et le patron. À l’ordinateur, deux
    // pages côte à côte de même longueur, à peu de chose près (tests/anglais-scenes.spec.mjs).
    const colonnes = barsDeParis.length ? [[sesBars], [matchs], [appel(2)], [conseils], [numeros], [comment]] : [[matchs], [appel(2), sesBars, conseils], [numeros], [comment]];
    ajouterUnGuide({
      textes: tp, cle: VILLE, chemin: CHEMINS_EN.paris, jumelle: PARIS_EN_FRANCAIS, titrePage: tp.titre, matchs: listes, bars: barsDe(aVenir), montres: barsDeParis,
      indexable: barsDeParis.length >= (contenu.villes?.[VILLE] ? SEUILS.barsParVilleAvecGuide : SEUILS.barsParVilleSansGuide), piece: 'paris', feuilles: [...FEUILLES_DE_PARIS, '/paris-anglais.css'],
      corps: `${laScene}\n${feuille({ fil: fil([paris]), pages: ouvrir(colonnes.map((p) => p.join('\n'))) })}`,
    });
  }

  // La page d’une compétition : la jumelle de sa page en français (suivre.mjs), avec les mêmes morceaux dans le même ordre (competition.mjs),
  // dans les mots d’ici ; ses bars sont ceux de Paris. Elle répond à ce qu’on tape (« premier league matches this weekend », « … paris time »)
  // avec ou sans bar : indexable comme sa jumelle (suivre.mjs, dansLIndex). Chaque disque mène au prochain match de son club, en anglais.
  // autres : une seconde liste (la Ligue Europa et la Ligue Conférence) ; intro : ce que la page dit de la compétition ; partielle : l’appli n’en
  // a que les matchs des clubs français.
  const tc = t.competition;
  const commence = (m) => ouEnEst(m, maintenant) === 'commence';
  const combienDeBars = (m) => barsDe([m]).length;
  const morceaux = morceauxDUneCompetition({
    langue: 'en', t: tc, leClub: ({ court }) => court, maintenant, avecPage: aUnePage, combienDeBars, suivis: tc.journee.dAbord,
    statutDe: (m) => statut(m).replace(/^ · /, ''),
    barsDuMatch: (m) => (!barsDeParis.length || m.statut || commence(m) ? '' : ` <span class="regarder-compte">${e(combienDeBars(m) ? compte(combienDeBars(m)) : t.bars.pasDeBar)}</span>`),
    depuis: (m) => `${t.match.commence}${jourDeParis(m.debut) === aujourdhui ? '' : ` ${VOIX.en.jour(m.debut)}`} ${t.match.a} ${VOIX.en.heure(m.debut)}`,
  });
  const ajouterUneCompetition = (cle, { autres = [], titreAutres = '', introAutres = '', intro, partielle = false }) => {
    const { textes: tg, nom, chemin, jumelle, coin } = GUIDES[cle];
    const matchs = morceaux.dansLOrdre(deSorte(cle).filter((m) => ouEnEst(m, maintenant) !== 'joue'));
    const [commences, suivants] = [matchs.filter(commence), matchs.filter((m) => !commence(m))];
    const joues = matchs.filter((m) => !m.statut);
    // Les tours sont ceux de sa jumelle (suivre.json), quand ils ont leur nom en anglais.
    const tours = Object.values(TEXTES_SUIVRE.competitions).find((c) => cheminDeLaCompetition(c.cle) === jumelle)?.tours?.filter((tour) => tour.en);
    const la = morceaux.laCompetition({ nom, tous: tous.filter((m) => m.sorte === cle), toutes: tous, suivants, commences, partielle, tours });
    const { enMots, enScene, journee, avant, question } = la;
    const { dernierMatch } = pages.find((p) => p.chemin === jumelle)?.memoire ?? {};
    const indexable = dansLIndex({ joues, dejaOuverte: anciens.ouvertes?.has(chemin), dernierMatch: Date.parse(dernierMatch), maintenant });
    const bars = barsDe(matchs);
    const enTete = bars.length > 0 && !coin;
    const tousLesMatchs = [...matchs, ...autres].sort(parDebut);
    const montres = barsDe(tousLesMatchs);
    // Le match d’un club : le prochain ; plus aucun à venir, celui qui se joue. Son disque mène à celui dont la page donne la date, jamais à un autre.
    const sien = (club, parmi) => parmi.find((m) => !m.statut && [m.domicile.cle, m.exterieur.cle].includes(club.cle));
    const saPage = (club, m = sien(club, suivants) ?? sien(club, commences)) => (m && aUnePage(m) ? cheminEnAnglais(m.slug) : null);
    const surWhatsApp = (message) => `<a class="scene__envoyer partage__whatsapp" href="${e(`https://wa.me/?text=${encodeURIComponent(message)}`)}" rel="noopener">${e(tc.journee.envoyer)}</a>`;
    // Sous le programme : le bouton, l’envoi à la bande, combien de bars de Paris montrent un de ces matchs (ceux de l’écran, et eux seuls), ce que
    // fait l’appli, où elle en est.
    const barsDeLEcran = barsDe(la.aLEcran);
    const versLesBars = barsDeLEcran.length ? `<a href="#titre-bars">${e(remplir(barsDeLEcran.length > 1 ? tc.journee.annoncent : tc.journee.annonce, { bars: compte(barsDeLEcran.length) }))}</a>` : la.versLAide;
    const sousLeProgramme = (message) => `${ouverte ? '' : `<a class="scene__bouton" href="#attente">${e(t.match.prevenir)}</a>\n`}${surWhatsApp(message(adresseDe(chemin)))}
<p class="scene__fait">${coin ? versLesBars.replace(/ href="#[^"]*"/, ` href="${coin}"`) : versLesBars}</p>
<p class="scene__phrase">${e(promesseDeLAppli)}</p>
<p class="scene__etat">${etatDeLAppli}</p>`;
    // Aucun match qui vient : la question du soir et celui qui se joue, comme en français ; ou la phrase qui le dit.
    const sansJournee = () => motsDeLaScene({
      avant: enScene ? `<div class="prochain">
<p class="regarder-quand"><span class="prochain__question">${e(question.question)} <span class="prochain__dessous"><span class="prochain__reponse"${SANS_EXTRAIT}>${e(question.reponse)}</span></span></span> <a class="prochain__nom" href="${cheminEnAnglais(enScene.slug)}">${e(nomDuMatch(enScene))}</a> <time class="prochain__jour" datetime="${debutDe(enScene)}">${e(enEntier(enScene))}</time></p>
</div>` : `<p class="scene__fait">${e(la.enAttente?.phrase ?? tg.sansMatch)}</p>`,
      phrase: promesseDeLAppli, bouton: ouverte ? '' : t.match.prevenir, cible: '#attente', apres: `<p class="scene__etat">${etatDeLAppli}</p>`,
    });
    const lObjet = enScene ? etalDeLaCompetition(joues, enScene, {
      titre: tg.titreClubs, langue: 'en', adresse: (club) => saPage(club), dit: (club) => (saPage(club) ? remplir(t.guide.sonProchain, { club: club.court }) : club.court),
      reste: tableauPossible(enScene, { maintenant }) ? resteSurCarton(enScene, { classe: 'etal__reste', langue: 'en' }) : '',
    }) : cartonDeLaCompetition(nom, { maintenant, langue: 'en' });
    const laScene = scene({
      classe: `competition${enMots ? ' scene--en-mots' : ''}`, lum: enScene ? lumiereDuMatch(enScene) : '',
      dedans: `${titreJustifie(enTete ? tg.affiche : enMots ? la.lignesDuTitre : tg.afficheSansBar)}
${enMots ? morceaux.enSceneAvecLesMots(la.leProgramme(sousLeProgramme), lObjet) : `${lObjet}\n${sansJournee()}`}`,
    });

    const lesCommences = commences.length ? chapitre({ id: 'titre-commence', titre: tc.dejaCommence, classe: 'chap--ouvre', intro: suivants.length ? '' : la.intro(''), corps: morceaux.enAffiches(commences) }) : '';
    const titreDesMatchs = journee.length ? la.titreDesMatchs : tg.titreMatchs;
    const laSienne = !suivants.length && commences.length ? '' : chapitre({
      id: 'titre-matchs', titre: titreDesMatchs, classe: commences.length || avant.length ? '' : 'chap--ouvre',
      intro: joues.length ? la.intro(intro) : la.enAttente?.tours.join(' ') ?? tg.sansMatch, duJour: la.enAttente ? '' : morceaux.releves, corps: suivants.length ? morceaux.leMur(journee.length ? journee : suivants) : '',
    });
    const ou = la.ouLesRegarder({ sansBar: !barsDeParis.length, liens: [[CHEMINS_EN.paris, t.retour]] });
    const sesBars = `${chapitre(montres.length ? { id: 'titre-bars', titre: tg.titreBars, corps: `${lesBars(montres, tousLesMatchs)}\n${tuTiensUnBar}` }
      : { id: 'titre-bars', titre: barsDeParis.length ? tg.titreBars : t.premiersBars.titre, intro: tg.sansBar, corps: tuTiensUnBar })}\n${appel(2)}`;
    const lesAutres = autres.length ? chapitre({ id: 'titre-autres', titre: titreAutres, intro: introAutres, corps: parJour(autres, { grand: true }) }) : '';
    const liens = sommaire([versLeGuide(cle === 'premier-league' ? 'champions-league' : 'premier-league'), [CHEMINS_EN.paris, t.retour]]);
    // Ce qui s’envoie est au premier écran, le programme entier, comme sur sa jumelle : aucun autre bloc « Partager », ni son script. Les
    // données structurées disent les matchs que la page montre en grand (suivre.mjs).
    ajouterUnGuide({
      textes: tg, cle, nom, chemin, jumelle, partage: false, titreDesMatchs: remplir(tc.journee.titre.prochains, { competition: nom }), matchs: la.aLister, bars, montres, indexable, piece: 'competition', feuilles: feuillesDUneCompetition(enMots),
      titrePage: enTete ? tg.titrePage : la.titre || tg.titrePageSansBar,
      descriptions: enTete ? [] : la.descriptions,
      // Dans l’ordre du téléphone, comme en français : ce qui se joue d’ici la journée, puis elle, sur les deux pages ; où les regarder, en
      // face de la liste d’attente (avec de vrais bars, eux d’abord) ; le calendrier, les autres coupes, les clubs.
      corps: `${laScene}\n${feuille({
        fil: fil([parisCourt, { nom, chemin }]),
        corps: [
          surLesDeuxPages([lesCommences, la.dIciLaJournee(commences.length ? '' : 'chap--ouvre'), la.laCoupeDuWeekEnd(true), laSienne, la.laCoupeDuWeekEnd(false)].filter(Boolean).join('\n')),
          ...(montres.length ? [sesBars, ou] : [ou, sesBars]).map(pageDeLaFeuille),
          ...[la.leCalendrier(), lesAutres, la.lesClubs(saPage), liens].filter(Boolean).map(surLesDeuxPages),
        ].join('\n'),
      })}`,
    });
  };
  // La Premier League : une heure de plus qu’au Royaume-Uni.
  ajouterUneCompetition('premier-league', { intro: t.premierLeague.heure });
  // Dans un pub de Paris : la page du coin de la rue, la jumelle de la sienne en français, indexable comme la liste des horaires. Les supporters d’un
  // bar : le nom du club seul (la forme « nt- » de gabarits.mjs, leursSupporters), la règle des articles est celle du français.
  const lesSiens = ({ supporters, ...s }) => ({ ...s, supporters: supporters && { ...leClub(supporters), slug: 'nt-' } });
  const papier = { bar: TEXTES_DU_COIN.en.papier };
  const etapesDuCoin = [accueil, paris, { nom: t.fil.premierLeague, chemin: CHEMINS_EN.premierLeague }, { nom: TEXTES_DU_COIN.en.fil, chemin: CHEMINS_DU_COIN.en }];
  const { bars: barsDuCoin, joues: joueesAuCoin, ...pageDuCoin } = laPageDuCoin({
    langue: 'en', maintenant, suivis: tc.journee.dAbord, textes: papier, mots: tc, etapes: etapesDuCoin, leFil: fil([parisCourt, ...etapesDuCoin.slice(2)]), prevenir: ouverte ? '' : t.match.prevenir, etat: ouverte ? etatDeLAppli : '',
    matchs: deSorte('premier-league').map((m) => ({ ...m, soirees: m.soirees.filter(deParis).map(lesSiens) })),
    carte: (bar, niveau, suite) => carteDuBar(bar, { niveau, suite: `${bar.metro ? `\n      ${leMetro(bar, papier)}` : ''}${suite}` }),
    sousLesBars: enFrancais, attente: appel(2), patron: tuTiensUnBar, liens: [[CHEMINS_EN.premierLeague, TEXTES_DU_COIN.en.liste], [CHEMINS_EN.paris, t.retour]],
  });
  ajouter({
    ...pageDuCoin, jumelle: CHEMINS_DU_COIN.fr,
    indexable: dansLIndex({
      joues: joueesAuCoin.filter((m) => m.debut > maintenant), dejaOuverte: anciens.ouvertes?.has(CHEMINS_DU_COIN.en), maintenant,
      dernierMatch: Date.parse(pages.find((p) => p.chemin === GUIDES['premier-league'].jumelle)?.memoire?.dernierMatch),
    }),
  });
  // La Ligue des champions, puis la Ligue Europa et la Ligue Conférence. Quand l’appli n’a d’une coupe que les matchs des clubs français, la page le
  // dit, et ne se donne pas pour toute la soirée.
  const francais = new Set(donnees.matchs.filter((m) => m.competition === CHAMPIONNAT_FRANCAIS).flatMap((m) => [m.domicile.cle, m.exterieur.cle]));
  const quDesFrancais = (sorte) => nAQueLesFrancais(tous.filter((m) => m.sorte === sorte), francais);
  const tl = t.championsLeague;
  const autres = deSorte('europe');
  ajouterUneCompetition('champions-league', {
    partielle: quDesFrancais('champions-league'), intro: tl.heure,
    autres, titreAutres: remplir(quDesFrancais('europe') ? tl.titreAutresFrancais : tl.titreAutres, { coupes: [...new Set(autres.map((m) => m.competition))].join(VOIX.en.et) }), introAutres: quDesFrancais('europe') ? tc.journee.partielle : '',
  });
  return sortie;
};

// ---------- Les liens entre les deux langues ----------

const MAIN = '<main id="contenu" class="regarder page">\n';
// Une page mise en scène (scene.mjs) : le lien de langue est en tête de sa feuille, à droite du fil.
const TETE_DE_LA_FEUILLE = /<div class="feuille__tete">\n(?:<nav[\s\S]*?<\/nav>|<p>[\s\S]*?<\/p>)\n(?=<\/div>)/;

// Les liens de langue d’une page déjà écrite (et contrôlée) : hreflang après son adresse canonique (alternatives, vide
// tant qu’une des deux jumelles est en noindex), et le lien visible vers sa jumelle en haut de son contenu.
export const avecLesLangues = (html, { autre, alternatives = [] }) => {
  const canonique = html.match(/<link rel="canonical" href="[^"]*">\n/)?.[0];
  const place = html.includes(MAIN) ? MAIN : html.match(TETE_DE_LA_FEUILLE)?.[0];
  if (!canonique || !place) throw new Error('Une page sans adresse canonique, sans <main> ou sans tête de feuille : le gabarit a changé, les liens de langue ne trouvent pas leur place.');
  const liens = alternatives.map((a) => `<link rel="alternate" hreflang="${a.hreflang}" href="${adresseDe(a.chemin)}">\n`).join('');
  const lien = `<p class="regarder-langue"><a href="${autre.chemin}" hreflang="${autre.langue}" lang="${autre.langue}">${e(autre.texte)}</a></p>\n`;
  return html.replace(canonique, () => `${canonique}${liens}`).replace(place, () => `${place}${lien}`);
};

// Après le contrôle (site.mjs) : chaque page en anglais et sa jumelle française, si les deux le passent, reçoivent le
// lien « English » / « Version française », et hreflang dans les deux sens (fr, en, x-default vers le français) si les
// deux sont indexables. Une page en anglais dont la jumelle est refusée (une page neutre la remplace, sans image de
// partage) ne garde ni lien ni son image. Les deux pages liées repassent le contrôle ; refusées, elles restent sans lien.
// pages : les pages du passage qui ont passé le contrôle. Rend ce que le journal doit dire.
export const lierLesLangues = (pages, controler, t = TEXTES_EN) => {
  const parChemin = new Map(pages.map((p) => [p.chemin, p]));
  const messages = [];
  for (const en of pages.filter((p) => p.langue === 'en' && p.jumelle)) {
    const fr = parChemin.get(en.jumelle);
    if (!fr) {
      if (en.sansImageDeLaJumelle) en.contenu = en.sansImageDeLaJumelle;
      continue;
    }
    const alternatives = en.indexable && fr.indexable
      ? [{ hreflang: 'fr', chemin: fr.chemin }, { hreflang: 'en', chemin: en.chemin }, { hreflang: 'x-default', chemin: fr.chemin }]
      : [];
    const versionFr = avecLesLangues(fr.contenu, { autre: { chemin: en.chemin, langue: 'en', texte: t.langue.anglais }, alternatives });
    const versionEn = avecLesLangues(en.contenu, { autre: { chemin: fr.chemin, langue: 'fr', texte: t.langue.francais }, alternatives });
    const erreurs = [...controler({ ...fr, contenu: versionFr }), ...controler({ ...en, contenu: versionEn })];
    if (erreurs.length) {
      messages.push(`Pages jumelles laissées sans lien de langue : ${fr.chemin} et ${en.chemin} (${erreurs.join(' ; ')})`);
      continue;
    }
    fr.contenu = versionFr;
    en.contenu = versionEn;
  }
  return messages;
};

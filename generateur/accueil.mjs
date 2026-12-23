// L’accueil : ce que le robot y écrit, toutes les trois heures. Le prochain coup d’envoi en une ligne vraie (son jour en toutes
// lettres, son heure, son match, sa page ; ce qu’il en est des bars), avec ce que le sous-bock du premier écran
// imprime (ses deux disques, une encre par club, les halos de lumière à leurs couleurs), les affiches des matchs suivants, puis la
// semaine, qui mène à « Tous les matchs ». accueil.js ne fait que dire tout cela à l’heure du visiteur.
// L’accueil est écrit à la main (index.html) ; le générateur n’y écrit que ce bloc, entre ses deux
// repères, et rien d’autre : ecrireLAccueil vérifie, avant d’écrire, que tout ce qui est hors des repères est resté
// identique, octet pour octet. (Les repères gardent leur ancien nom, « semaine » : l’Action pages-des-matchs.yml les lit.)
// Le jour s’écrit en toutes lettres (« Mercredi 16 décembre ») : vrai à toute heure, même lu sans script après minuit ;
// accueil.js le dit ensuite comme on le dit (« Ce soir », « Demain »), et la question du haut suit. Un soir sans match, c’est le
// premier match du prochain jour qui en a. La phrase sur les bars est celle des données : aujourd’hui, aucun bar publié ; dès qu’un
// match en a un, elle le dit.
// Les insignes sont ceux de l’appli (insigne.mjs), jamais un écusson : les deux clubs du sous-bock, dans une planche (<symbol>). Un
// club dont on ne connaît pas les couleurs n’a pas de disque : son nom seul (jamais les initiales grises de l’insigne neutre). Une
// équipe féminine porte le maillot de son club : son disque est celui du club (« olympique-lyonnais-feminines » →
// « olympique-lyonnais »), quand on le connaît.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { texteVisible } from './controle.mjs';
import { afficheDuMatch, encresDuMatch, plancheDesTrames } from './deux-encres.mjs';
import { DUREE_MATCH_MS, MOTS_INTERDITS } from './donnees.mjs';
import { heureDeParis, isoDeParis, jourDeParis, jourEnLettres, joursEntre } from './heure.mjs';
import { dessinDe, insigne, slugDe } from './insigne.mjs';
import { cheminDuMatch } from './jsonld.mjs';
import { accorder, capitale, echapper as e, insecables } from './texte.mjs';

export const ACCUEIL = 'index.html';
export const REPERES = { debut: '<!-- semaine:debut -->', fin: '<!-- semaine:fin -->' };

// Un soir de plus de matchs que cela a sa ligne « Tous les matchs de ce soir ».
export const MATCHS_DE_L_ACCUEIL = 3;
export const SEMAINE_EN_JOURS = 7;
// Les affiches de la semaine, sous la ligne : les matchs qui suivent celui du sous-bock. Six à l’ordinateur, quatre au
// téléphone (accueil-nuit.css).
export const AFFICHES_DE_L_ACCUEIL = 6;
export const AFFICHES_AU_TELEPHONE = 4;
// Les clubs les plus suivis en France, le PSG d’abord (l’ordre de contenu/suivre.json) : un fan cherche le sien avant tout. Le prochain
// match de deux d’entre eux ouvre les affiches : ceux qui jouent dans la semaine d’abord ; sinon, quelle que soit sa date.
const lire = (nom) => JSON.parse(readFileSync(new URL(`./contenu/${nom}`, import.meta.url), 'utf8'));
const LEURS_PAGES = lire('suivre.json').clubs;
const SUIVIS = Object.keys(LEURS_PAGES).filter((cle) => !cle.startsWith('_'));
const NOMS = lire('clubs.json');
const joue = (m, cle) => m.domicile.cle === cle || m.exterieur.cle === cle;
export const AFFICHES_DES_CLUBS_SUIVIS = 2;
// La taille du dessin des insignes (px) : celle de la liste de l’appli ; le sous-bock les imprime à sa taille.
export const TAILLE_DES_INSIGNES = 30;

const nomDe = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
// Un nom composé (« Saint-Germain ») ne se coupe pas à son trait d’union : le mot entier passe à la ligne.
const nomEntier = (nom) => e(nom).replace(/[^\s]*[^\s–]-[^\s]+/g, (mot) => `<span class="insecable">${mot}</span>`);
const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
// « 2 bars à Paris », ou le nombre seul quand ses bars sont dans plusieurs villes.
const lesBars = (m) => {
  const villes = [...new Set(m.soirees.map((s) => s.bar.ville.nom))];
  return `${accorder(m.soirees.length, 'bar')}${villes.length === 1 ? ` à ${villes[0]}` : ''}`;
};

// Le jour d’un match, dit comme on le dit : « ce soir » (à partir de 17 h, « aujourd’hui » avant), « demain », ou la date
// en toutes lettres.
export const jourDit = (debut, maintenant, t) => {
  const ecart = joursEntre(maintenant, debut);
  if (ecart <= 0) return Number(heureDeParis(debut).slice(0, 2)) >= 17 ? t.ceSoir : t.aujourdhui;
  return ecart === 1 ? t.demain : jourEnLettres(debut);
};

// Un match que l’accueil compte : ni reporté ni annulé, pas fini, à l’heure confirmée (sans elle, on ne peut dire ni
// « 21:00 » ni « ce soir »).
const aVenir = (m, maintenant) => m.debut + DUREE_MATCH_MS > maintenant && !m.statut && m.heureConfirmee !== false;
// À l’heure égale, un club de Paris d’abord (le site est celui de Paris), puis l’ordre des adresses.
const CLUBS_DE_PARIS = ['psg', 'paris-fc'];
const rangDeParis = (m) => (CLUBS_DE_PARIS.some((c) => m.domicile.cle === c || m.exterieur.cle === c) ? 0 : 1);
const dansLOrdre = (a, b) => a.debut - b.debut || rangDeParis(a) - rangDeParis(b) || a.slug.localeCompare(b.slug);

// Les matchs du jour que la page montre : ceux du premier jour qui n’a pas fini d’en jouer, du premier au dernier.
export const matchsDeLAccueil = (donnees, maintenant) => {
  const venir = donnees.matchs.filter((m) => m.debut > maintenant && aVenir(m, maintenant)).sort(dansLOrdre);
  if (!venir.length) return [];
  const jour = jourDeParis(venir[0].debut);
  return donnees.matchs.filter((m) => aVenir(m, maintenant) && jourDeParis(m.debut) === jour).sort(dansLOrdre);
};

// Le club qu’on dessine : le sien, quand l’appli connaît ses couleurs (un club de sa table, une sélection de ses
// drapeaux) ; une équipe féminine, celui de son club ; sinon rien (son nom seul).
const SUFFIXE_FEMININ = /-feminines$/;
const connu = (club) => {
  const d = dessinDe(club);
  return Boolean(d.bandes || (d.fiche && !d.fiche.neutral));
};
export const clubDessine = (club) => {
  if (!club) return null;
  if (connu(club)) return club;
  const slug = slugDe(club);
  if (slug && SUFFIXE_FEMININ.test(slug)) {
    const duClub = { ...club, slug: slug.replace(SUFFIXE_FEMININ, '') };
    if (connu(duClub)) return duClub;
  }
  return null;
};
// Le nom du dessin d’un club (deux équipes du même club, l’une féminine, partagent leur dessin et leur <symbol>).
const nomDuDessin = (club) => slugDe(club) ?? club.cle;

// La planche : chaque dessin n’y est posé qu’une fois, sur fond clair (le disque garde son anneau de papier sur la nuit).
const planche = (clubs) => {
  const symboles = new Map();
  for (const club of clubs) {
    const dessine = clubDessine(club);
    if (!dessine || symboles.has(nomDuDessin(dessine))) continue;
    const svg = insigne(dessine, { taille: TAILLE_DES_INSIGNES, fond: 'light' });
    const boite = /viewBox="([^"]+)"/.exec(svg)[1];
    symboles.set(nomDuDessin(dessine), { id: `p-${club.cle}`, html: `<symbol id="p-${e(club.cle)}" viewBox="${boite}">${svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</symbol>` });
  }
  return {
    html: symboles.size ? `<svg class="planche" width="0" height="0" aria-hidden="true" focusable="false"><defs>${[...symboles.values()].map((s) => s.html).join('')}</defs></svg>` : '',
    id: (club) => { const d = clubDessine(club); return d ? symboles.get(nomDuDessin(d))?.id : undefined; },
  };
};

// Les halos du tableau : une couleur vive de chaque club du premier match (ni presque blanche, ni presque noire), en
// dégradé ; un club sans couleur connue n’allume rien de son côté.
const teinte = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const l = (max + min) / 2;
  const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return { s, l };
};
const couleurVive = (club) => {
  const d = club && clubDessine(club);
  if (!d) return null;
  const dessin = dessinDe(d);
  const couleurs = dessin.bandes ? dessin.bandes.bands : Object.values(dessin.fiche.colours);
  return couleurs.find((c) => /^#[0-9a-f]{6}$/i.test(c) && teinte(c).s > 0.35 && teinte(c).l > 0.18 && teinte(c).l < 0.82) ?? null;
};
const halos = (match) => {
  const [a, b] = [couleurVive(match.domicile), couleurVive(match.exterieur)];
  if (!a && !b) return '';
  const degrade = (id, c) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="0.9"/><stop offset="0.55" stop-color="${c}" stop-opacity="0.28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  return `<svg class="tableau__halos" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs>${a ? degrade('halo-a', a) : ''}${b ? degrade('halo-b', b) : ''}</defs>${a ? '<ellipse class="tableau__halo tableau__halo--a" cx="2" cy="4" rx="44" ry="46" fill="url(#halo-a)"/>' : ''}${b ? '<ellipse class="tableau__halo tableau__halo--b" cx="98" cy="98" rx="46" ry="50" fill="url(#halo-b)"/>' : ''}</svg>`;
};

// Le tour du sous-bock du soir (accueil-nuit.js l’imprime sur le carton) : une moitié par club, dans son encre, celle de
// l’affiche du match (deux-encres.mjs) : une couleur franche, jamais pâle au point de se fondre dans le carton, et les deux
// moitiés se distinguent. Rien si l’un des deux clubs n’a pas de couleur connue.
const tourDuSousBock = (match) => {
  const clubs = [match.domicile, match.exterieur].map(clubDessine);
  if (!clubs.every(Boolean)) return '';
  const { a, b } = encresDuMatch(...clubs);
  return ` data-tour="${e(`${a.encre} ${b.encre}`)}"`;
};

// La semaine : une ligne, le nombre de matchs des sept jours de Paris à partir d’aujourd’hui, et un seul lien, vers tous les matchs.
// Les affiches, juste au-dessus, la dessinent ; pour un lecteur d’écran, chaque jour et son nombre de matchs, en toutes lettres.
const semaine = ({ donnees, t, maintenant }) => {
  const midi = Date.parse(`${jourDeParis(maintenant)}T12:00:00Z`);
  const jours = Array.from({ length: SEMAINE_EN_JOURS }, (_, i) => new Date(midi + i * 86_400_000).toISOString().slice(0, 10));
  const matchs = donnees.matchs.filter((m) => aVenir(m, maintenant) && jours.includes(jourDeParis(m.debut)));
  if (!matchs.length) return '';
  const enLettres = (jour) => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${jour}T12:00:00Z`));
  const parJour = jours.map((jour) => [jour, matchs.filter((m) => jourDeParis(m.debut) === jour).length]).filter(([, nombre]) => nombre);
  return `<a class="sept" href="/matchs/">
<span class="sept__texte"><b>${e(remplir(t.semaineTitre, { matchs: accorder(matchs.length, 'match') }))}</b><span class="sept__lien">${e(t.semaineLien)}</span></span>
<span class="visuellement-cache">${e(parJour.map(([jour, nombre]) => `${capitale(enLettres(jour))} : ${accorder(nombre, 'match')}`).join(' ; '))}.</span>
</a>`;
};

// Les affiches de la semaine (deux-encres.mjs) : de vrais matchs, chacun son affiche imprimée aux couleurs de ses deux clubs ; tout
// entière, elle mène à la page du match. Deux étagères, chacune son titre d’une ligne (la troisième relecture du 22 décembre 2026 :
// « 2 janvier, 3 janvier, puis 26 décembre » se lisait de travers) :
// - les matchs de deux clubs suivis, chaque affiche au-dessus de son jour. Son titre : les deux clubs, ou « La Ligue 1 revient les 2 et
//   3 janvier » pendant la trêve ;
// - les autres : ceux du jour de la ligne d’abord (un grand samedi se voit entier), puis ceux de la semaine ; le premier match de
//   chaque coup d’envoi avant le second (quatre matchs à 16:00 ne prennent pas toute la place). Son titre : leur jour, s’ils n’en ont
//   qu’un ; sinon « Cette semaine », et chaque affiche au-dessus du sien.
// Chacune est rangée dans l’ordre des jours. Les disques gardent la distance d’une semaine (j7) : la page n’a pas à être réécrite chaque
// jour pour eux. Un nom dit le match ; le jour et l’heure se lisent en toutes lettres à côté.
const laSuite = ({ donnees, montres, maintenant }) => {
  const fin = Date.parse(`${jourDeParis(maintenant + (SEMAINE_EN_JOURS - 1) * 86_400_000)}T23:59:59Z`);
  const tous = donnees.matchs.filter((m) => m.debut > maintenant && aVenir(m, maintenant) && !montres.includes(m)).sort(dansLOrdre);
  const deLaSemaine = tous.filter((m) => m.debut <= fin);
  // Un club suivi joue-t-il d’ici là ? Le match de la ligne compte aussi, s’il est de la semaine.
  const cetteSemaine = [...montres.filter((m) => m.debut <= fin), ...deLaSemaine].some((m) => SUIVIS.some((cle) => joue(m, cle)));
  const leurs = new Map();
  for (const liste of [deLaSemaine, tous]) {
    for (const cle of SUIVIS) {
      const m = liste.find((x) => joue(x, cle));
      if (m && leurs.size < AFFICHES_DES_CLUBS_SUIVIS && !leurs.has(m)) leurs.set(m, cle);
    }
  }
  const devant = [...leurs.keys()].sort(dansLOrdre);
  return { cetteSemaine, devant, clubs: devant.map((m) => LEURS_PAGES[leurs.get(m)].de), deLaSemaine: deLaSemaine.filter((m) => !leurs.has(m)) };
};

// Les jours de quelques matchs, dits une fois : « samedi 2 janvier », « les 2 et 3 janvier », « les 31 janvier et 1er février ».
const lesJours = (matchs) => {
  const jours = [...new Set(matchs.map((m) => jourEnLettres(m.debut)))];
  if (jours.length === 1) return jours[0];
  const dits = jours.map((jour) => jour.split(' ').slice(1));
  const unMois = new Set(dits.map(([, mois]) => mois)).size === 1;
  return `les ${dits.map(([numero, mois], i) => (unMois && i < dits.length - 1 ? numero : `${numero} ${mois}`)).join(' et ')}`;
};
// « La Ligue 1 revient les 2 et 3 janvier », quand aucun club suivi ne joue de la semaine : les jours de ses affiches, tous (« revient
// samedi 2 janvier » au-dessus d’un match du dimanche 3 faisait noter le mauvais soir : le jury, 22 décembre 2026). Et seulement si les
// données le prouvent : son premier match à venir (l’heure confirmée ou non) est à plus de sept jours, il est du jour de la première
// affiche, et les matchs qu’elle annonce sont les siens.
const retourDeLaLigue1 = ({ donnees, maintenant, t }, { cetteSemaine, devant }) => {
  if (cetteSemaine || !devant.length || devant.some((m) => m.competition !== 'Ligue 1')) return '';
  const premier = donnees.matchs.filter((m) => m.competition === 'Ligue 1' && !m.statut && m.debut + DUREE_MATCH_MS > maintenant).sort(dansLOrdre)[0];
  return joursEntre(maintenant, premier.debut) > SEMAINE_EN_JOURS && jourDeParis(premier.debut) === jourDeParis(devant[0].debut) ? remplir(t.ligue1, { jour: lesJours(devant) }) : '';
};

// Une étagère : son titre, ses affiches ; « dates » : chacune au-dessus de son jour. Au téléphone, quatre affiches en tout (« plus » :
// celles que l’ordinateur ajoute).
const etagere = ({ nom, titre, matchs, dates, auTelephone }) => {
  const court = (m) => capitale(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' }).format(m.debut));
  const affiche = (m) => `<a class="affiche" href="${cheminDuMatch(m)}">${afficheDuMatch(m, { jours: null, classe: 'belle--petite' })}<span class="visuellement-cache">, ${jourEnLettres(m.debut)} à ${heureDeParis(m.debut)}</span>${dates ? `<span class="affiche__jour" aria-hidden="true">${e(court(m))}</span>` : ''}</a>`;
  return `<div class="etagere etagere--${nom}">
<p id="etagere-${nom}">${e(titre)}</p>
<ul class="affiches" aria-labelledby="etagere-${nom}">
${matchs.map((m, i) => `<li${i < auTelephone ? '' : ' class="plus"'}>${affiche(m)}</li>`).join('\n')}
</ul>
</div>`;
};
const affiches = ({ donnees, montres, maintenant, t }) => {
  const suite = laSuite({ donnees, montres, maintenant });
  const { devant, clubs, deLaSemaine } = suite;
  const plusTard = (m) => Number(jourDeParis(m.debut) !== jourDeParis(montres[0].debut));
  const autres = deLaSemaine.map((m, i, tous) => ({ m, rang: tous.slice(0, i).filter((x) => x.debut === m.debut).length }))
    .sort((a, b) => plusTard(a.m) - plusTard(b.m) || a.rang - b.rang).slice(0, AFFICHES_DE_L_ACCUEIL - devant.length).map(({ m }) => m).sort(dansLOrdre);
  // Le retour des clubs suivis est sur la première étagère, même plus tard que la semaine : la seconde dit alors « D’ici là, samedi 26
  // décembre ». Sans ces mots, « 2 janvier » avant « 26 décembre » se relisait (le troisième jury).
  const memeJour = new Set(autres.map((m) => jourDeParis(m.debut))).size === 1;
  const quand = autres.length && (memeJour ? jourEnLettres(autres[0].debut) : t.cetteSemaine);
  const dIciLa = Boolean(memeJour && devant.length && jourDeParis(autres[0].debut) < jourDeParis(devant[0].debut));
  const etageres = [
    devant.length && etagere({ nom: 'clubs', titre: retourDeLaLigue1({ donnees, maintenant, t }, suite) || remplir(clubs.length > 1 ? t.leursMatchs : t.leurMatch, { clubs: clubs.join(' et ') }), matchs: devant, dates: true, auTelephone: AFFICHES_AU_TELEPHONE }),
    autres.length && etagere({ nom: 'semaine', titre: dIciLa ? remplir(t.dIciLa, { quand: quand.charAt(0).toLowerCase() + quand.slice(1) }) : capitale(quand), matchs: autres, dates: !memeJour, auTelephone: AFFICHES_AU_TELEPHONE - devant.length }),
  ].filter(Boolean);
  if (!etageres.length) return '';
  const html = etageres.join('\n');
  return `${plancheDesTrames(html)}
<div class="etageres j7">
${html}
</div>
`;
};

// « Ton club » : les clubs suivis en grand, chacun vers sa page ; au téléphone, la rangée défile de côté. Le dessin est celui du pied (24 px,
// sur fond de nuit), à une autre taille : mot pour mot le même, il ne pèse presque rien ; ses identifiants ont leur préfixe.
const tonClub = (t) => {
  const disque = (cle) => insigne({ cle }, { taille: 24, fond: 'night' }).replace(/ id="([^"]+)"/g, ' id="club-$1"').replace(/url\(#([^)]+)\)/g, 'url(#club-$1)');
  return `<nav class="clubs" aria-labelledby="t-club">
<p id="t-club">${e(t.tonClub)}</p>
<ul>
${SUIVIS.map((cle) => `<li><a class="clubs__un" href="/matchs/club/${cle}/">${disque(cle)}${e(NOMS[cle]?.court ?? cle)}</a></li>`).join('\n')}
</ul>
</nav>`;
};

// Le bloc entier, pour l’instant « maintenant » : une ligne vraie sur le prochain coup d’envoi (il est imprimé en grand sur le
// sous-bock, juste au-dessus : la ligne porte son lien, et ce qu’il en est des bars), les affiches des matchs
// suivants, puis la semaine. Sans script, tout y est vrai à toute heure : le jour, l’heure ; accueil.js lit
// data-coup-d-envoi et data-fin pour dire « Ce soir », « Demain », « Commencé à », et la question du haut suit le même jour.
// Le jour est écrit comme accueil.js le dira : « samedi » dans les sept jours, sa date entière au-delà. Une date entière que le script
// raccourcissait faisait remonter le premier écran d’une ligne, à 360 et 390 px, sous un match aux noms longs (« Aston Villa – Leeds
// United », le 23 décembre 2026). Ni « ce soir » ni « demain » : ils deviendraient faux entre deux passages du robot.
export const blocDeLaSemaine = ({ donnees, textes, maintenant }) => {
  const t = textes.accueil;
  const duJour = matchsDeLAccueil(donnees, maintenant);
  const sem = semaine({ donnees, t, maintenant });
  if (!duJour.length) {
    return insecables(`<div class="ligne" data-ligne data-jour="${jourDeParis(maintenant)}">
<p class="ligne__match">${e(t.rien)}</p>
</div>
${sem}${sem ? '\n' : ''}${tonClub(t)}`);
  }
  const premier = duJour[0];
  const dernier = duJour[duJour.length - 1];
  const avecBars = duJour.filter((m) => m.soirees.length > 0).length;
  const heure = heureDeParis(premier.debut);
  const date = jourEnLettres(premier.debut);
  const jour = joursEntre(maintenant, premier.debut) < 7 ? date.split(' ')[0] : date;
  // Un seul match ce jour-là : la phrase parle de lui, au singulier. Sans bar, elle répond à « Ici. » : le premier s’affiche ici.
  const unBar = duJour.length > 1 ? t.barsUn : premier.soirees.length > 1 ? t.barsSeulPlusieurs : t.barsSeul;
  const bars = avecBars ? remplir(avecBars > 1 ? t.barsPlusieurs : unBar, { n: avecBars, bars: lesBars(premier) }) : t.aucunBar;
  const nombre = accorder(duJour.length, 'match');
  const dit = `Prochain coup d’envoi : ${date} à ${heure}, heure de Paris. ${capitale(nombre)} ce jour-là.`;
  const p = planche([premier.domicile, premier.exterieur]);
  const disques = [premier.domicile, premier.exterieur].map((club) => p.id(club));
  // Un grand soir (plus de matchs que MATCHS_DE_L_ACCUEIL) : la ligne mène aussi à tous ceux du soir (« du jour » quand ils commencent
  // l’après-midi, comme le titre de « Ce soir »), ou de la semaine.
  const aujourdhui = jourDeParis(maintenant) === jourDeParis(premier.debut);
  const suite = duJour.length > MATCHS_DE_L_ACCUEIL ? `\n<p class="soir__suite"><a class="lien-trait" href="${aujourdhui ? '/ce-soir/' : '/matchs/'}">${e(!aujourdhui ? t.tousSemaine : Number(heure.slice(0, 2)) < 17 ? t.tousDuJour : t.tous)}</a></p>` : '';
  return insecables(`${p.html}
${halos(premier)}
<div class="ligne" data-ligne data-jour="${jourDeParis(maintenant)}" data-coup-d-envoi="${isoDeParis(premier.debut)}" data-fin="${isoDeParis(dernier.debut + DUREE_MATCH_MS)}"${tourDuSousBock(premier)}${disques.every(Boolean) ? ` data-disques="${e(disques.join(' '))}"` : ''}>
<p class="visuellement-cache" data-dit>${e(dit)}</p>
<p class="ligne__match"><a class="match" href="${cheminDuMatch(premier)}"><span class="match__nom">${nomEntier(nomDe(premier))}</span> · <span class="match__quand"><time class="match__heure" datetime="${isoDeParis(premier.debut)}">${heure}</time>, <span data-quand>${e(jour)}</span></span></a></p>
<p class="ligne__bars" data-soir-phrase>${e(bars)}</p>${suite}
</div>
${affiches({ donnees, montres: [premier], maintenant, t })}${sem}${sem ? '\n' : ''}${tonClub(t)}`);
};

// Ce que le bloc ne fait jamais : un style en ligne ou un script qui s’exécute (la politique de sécurité de l’accueil les
// refuse ; le JSON des données n’est pas un script), un attribut d’évènement, un « ! », un mot que le site ne publie pas,
// l’ancien nom. Une liste d’erreurs, vide si tout va.
export const controlerLaSemaine = (bloc) => {
  const erreurs = [];
  if (/\sstyle\s*=/i.test(bloc)) erreurs.push('un style en ligne');
  const sansDonnees = bloc;
  if (/<script\b/i.test(sansDonnees)) erreurs.push('un script');
  if ([...bloc.matchAll(/<[a-zA-Z][^>]*>/g)].some((m) => /\son[a-z]+\s*=/i.test(m[0].replace(/"[^"]*"/g, '""')))) erreurs.push('un attribut d’évènement');
  const texte = texteVisible(`<body>${sansDonnees}`);
  if (texte.includes('!')) erreurs.push('un point d’exclamation');
  const interdit = texte.match(MOTS_INTERDITS);
  if (interdit) erreurs.push(`un mot que le site ne publie pas : « ${interdit[0]} »`);
  if (/soir\s+de\s+match/i.test(texte)) erreurs.push('l’ancien nom');
  if (/<h[1-6][\s>]/.test(sansDonnees)) erreurs.push('aucun titre : le titre « Choisis ton match » est écrit à la main');
  return erreurs;
};

// L’accueil avec ce bloc entre ses repères : chaque repère une seule fois, dans l’ordre, sinon une erreur (et rien
// n’est écrit).
export const accueilAvecLaSemaine = (html, bloc) => {
  const debut = html.indexOf(REPERES.debut);
  const fin = html.indexOf(REPERES.fin);
  if (debut < 0 || fin < debut || html.indexOf(REPERES.debut, debut + 1) >= 0 || html.indexOf(REPERES.fin, fin + 1) >= 0) {
    throw new Error(`${ACCUEIL} : les repères ${REPERES.debut} et ${REPERES.fin} doivent y être une fois chacun, dans cet ordre`);
  }
  return `${html.slice(0, debut + REPERES.debut.length)}\n${bloc}\n${html.slice(fin)}`;
};

// Ce qui est hors du bloc : deux accueils qui ne diffèrent que par leur bloc donnent la même chose.
const horsDuBloc = (html) => html.slice(0, html.indexOf(REPERES.debut)) + html.slice(html.indexOf(REPERES.fin));

// L’accueil à écrire dans « sortie » : celui qui y est déjà (la mesure d’audience a pu le réécrire juste avant), sinon
// celui de la racine, avec le nouveau bloc. null si rien ne change.
export const preparerLAccueil = ({ racine, sortie, bloc }) => {
  const source = existsSync(path.join(sortie, ACCUEIL)) ? path.join(sortie, ACCUEIL) : path.join(racine, ACCUEIL);
  const avant = readFileSync(source, 'utf8');
  const apres = accueilAvecLaSemaine(avant, bloc);
  return apres === avant && source === path.join(sortie, ACCUEIL) ? null : { avant, apres };
};

// L’écriture, la seule que le générateur fasse hors de sa liste blanche (etat.mjs) : index.html, et seulement si tout
// ce qui est hors du bloc est identique à ce qui était là.
export const ecrireLAccueil = (sortie, { avant, apres }) => {
  if (horsDuBloc(apres) !== horsDuBloc(avant)) throw new Error(`${ACCUEIL} : le générateur ne change que le bloc du prochain match`);
  writeFileSync(path.join(sortie, ACCUEIL), apres);
};

// L’accueil, « La feuille de match » : un tableau de nuit, posé sur le papier du jour, dit la vérité sur ce soir. Le
// générateur l’écrit en entier : l’heure du prochain coup d’envoi en volets (en texte : le tableau se lit sans script),
// le jour en toutes lettres, les trois premiers matchs de ce jour-là (leurs deux disques, leur nom, le lien de leur page),
// la phrase vraie sur les bars, la phrase dite aux lecteurs d’écran, les halos aux couleurs du premier match, puis la
// semaine dessinée (sept jours, de petites piles d’insignes) qui mène à « Tous les matchs ». Le script de l’accueil
// (accueil.js) ne fait que dire le temps qui reste et les états qui dépendent de l’heure du visiteur.
// L’accueil est écrit à la main (index.html) ; le générateur n’y écrit que ce bloc, entre ses deux
// repères, et rien d’autre : ecrireLAccueil vérifie, avant d’écrire, que tout ce qui est hors des repères est resté
// identique, octet pour octet. (Les repères gardent leur ancien nom, « semaine » : l’Action pages-des-matchs.yml les lit.)
// Le jour s’écrit en toutes lettres (« Mercredi 16 décembre ») : vrai à toute heure, même lu sans script après minuit ;
// accueil.js le dit ensuite comme on le dit (« Ce soir », « Demain »). Un soir sans match, ce sont les matchs du prochain
// jour qui en a. La phrase sur les bars est celle des données : aujourd’hui, aucun bar publié ; dès qu’un match en a un,
// elle le dit et la ligne du match porte son compte.
// Les insignes sont ceux de l’appli (insigne.mjs), jamais un écusson : chaque club est dessiné une fois, dans une
// planche (<symbol>), et la liste et la semaine le reprennent (<use>). Un club dont on ne connaît pas les couleurs n’a
// pas de disque : son nom seul (jamais les initiales grises de l’insigne neutre). Une équipe féminine porte le maillot de
// son club : son disque est celui du club (« olympique-lyonnais-feminines » → « olympique-lyonnais »), quand on le connaît.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { texteVisible } from './controle.mjs';
import { afficheDuMatch, plancheDesTrames } from './deux-encres.mjs';
import { DUREE_MATCH_MS, MOTS_INTERDITS, soirEntame } from './donnees.mjs';
import { heureDeParis, isoDeParis, jourDeParis, jourEnLettres, joursEntre } from './heure.mjs';
import { dessinDe, insigne, slugDe } from './insigne.mjs';
import { cheminDuMatch } from './jsonld.mjs';
import { accorder, capitale, echapper as e, insecables } from './texte.mjs';

export const ACCUEIL = 'index.html';
export const REPERES = { debut: '<!-- semaine:debut -->', fin: '<!-- semaine:fin -->' };

// Les matchs que le tableau montre au plus (le reste est une ligne « Tous les matchs de ce soir »), et les insignes d’une
// pile de la semaine au plus.
export const MATCHS_DE_L_ACCUEIL = 3;
export const INSIGNES_PAR_PILE = 4;
export const SEMAINE_EN_JOURS = 7;
// Les affiches de la semaine, sous le tableau : les prochains matchs qu’il ne montre pas déjà. Six à l’ordinateur, quatre au
// téléphone (accueil-nuit.css).
export const AFFICHES_DE_L_ACCUEIL = 6;
// La taille du dessin des insignes (px) : celle de la liste de l’appli ; l’accueil les montre à 28 px (la liste) et 20 px (la semaine).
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
const disque = (id) => (id ? `<svg class="insigne" aria-hidden="true" focusable="false"><use href="#${e(id)}"/></svg>` : '');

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

// Le tour du sous-bock du soir (accueil-nuit.js l’imprime sur le carton) : pour chaque club, sa seconde couleur puis sa
// première ; pour une sélection, deux de ses bandes. Rien si l’un des deux n’a pas de couleur connue.
const tourDuSousBock = (match) => {
  const cotes = [match.domicile, match.exterieur].map((club) => {
    const dessine = clubDessine(club);
    if (!dessine) return null;
    const { bandes, fiche } = dessinDe(dessine);
    const [premiere, seconde] = bandes ? bandes.bands : [fiche.colours.primary, fiche.colours.secondary];
    return [seconde ?? premiere, premiere];
  });
  return cotes.every(Boolean) ? ` data-tour="${e(cotes.flat().join(' '))}"` : '';
};

// L’heure en volets : chaque chiffre écrit en texte (le tableau se lit sans script) et dans data-n, que la feuille
// de style (feuille.css) fait tomber une fois, de « – » au chiffre.
const volets = (heure) => {
  const [h1, h2, m1, m2] = heure.replace(':', '').split('');
  const volet = (n) => `<span class="volet"><b data-n="${n}">${n}</b></span>`;
  return `<p class="volets" aria-hidden="true">${volet(h1)}${volet(h2)}<span class="volets__points"><i></i><i></i></span>${volet(m1)}${volet(m2)}</p>`;
};

// La semaine : les sept jours de Paris à partir d’aujourd’hui, chacun en pile de ses matchs (leur club qui reçoit), au plus
// INSIGNES_PAR_PILE ; le jour de la semaine et le nombre de matchs dessous. Un seul lien, vers tous les matchs. Après le
// dernier jour que les données connaissent (leur horizon), un jour ne dit pas « 0 », qu’on lirait « aucun match » : il
// dit « — », on ne sait pas encore.
const PAS = 13;
const semaine = ({ donnees, t, maintenant }) => {
  // (les piles ne prennent que des clubs dessinés : le club qui reçoit, sinon celui qui se déplace)
  const midi = Date.parse(`${jourDeParis(maintenant)}T12:00:00Z`);
  const jours = Array.from({ length: SEMAINE_EN_JOURS }, (_, i) => new Date(midi + i * 86_400_000).toISOString().slice(0, 10));
  const matchs = donnees.matchs.filter((m) => aVenir(m, maintenant) && jours.includes(jourDeParis(m.debut))).sort(dansLOrdre);
  if (!matchs.length) return { html: () => '', clubs: [] };
  const horizon = donnees.matchs.reduce((dernier, m) => (jourDeParis(m.debut) > dernier ? jourDeParis(m.debut) : dernier), '');
  const colonnes = jours.map((jour) => {
    const duJour = matchs.filter((m) => jourDeParis(m.debut) === jour);
    const inconnu = jour > horizon;
    const date = new Date(`${jour}T12:00:00Z`);
    const nom = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'UTC' }).format(date).replace('.', '');
    const lettres = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date);
    return { jour, duJour, nom, lettres, inconnu };
  });
  const pile = (c) => c.duJour.map((m) => (clubDessine(m.domicile) ? m.domicile : clubDessine(m.exterieur) ? m.exterieur : null)).filter(Boolean).slice(0, INSIGNES_PAR_PILE);
  const clubs = colonnes.flatMap(pile);
  const hauteur = 20 + (INSIGNES_PAR_PILE - 1) * PAS + 2;
  const html = (id) => `<a class="sept" href="/matchs/">
<span class="sept__jours" aria-hidden="true">${colonnes.map((c) => `<span class="sept__jour${c.duJour.length ? '' : c.inconnu ? ' sept__jour--vide sept__jour--inconnu' : ' sept__jour--vide'}" data-jour="${c.jour}"><svg class="sept__pile" viewBox="0 0 24 ${hauteur}" width="24" height="${hauteur}" focusable="false">${pile(c).map((club, k) => `<use href="#${e(id(club))}" x="2" y="${hauteur - 22 - k * PAS}" width="20" height="20"/>`).join('')}<rect class="sept__sol" x="0" y="${hauteur - 1.4}" width="24" height="1.4"/></svg><span class="sept__nom">${e(c.nom)}</span><span class="sept__n">${c.inconnu ? '—' : c.duJour.length}</span></span>`).join('')}</span>
<span class="sept__texte"><b>${e(remplir(t.semaineTitre, { matchs: accorder(matchs.length, 'match') }))}</b><span class="sept__lien">${e(t.semaineLien)}</span></span>
<span class="visuellement-cache">${e(colonnes.filter((c) => c.duJour.length).map((c) => `${capitale(c.lettres)} : ${accorder(c.duJour.length, 'match')}`).join(' ; '))}.</span>
</a>`;
  return { html, clubs };
};

// Les affiches de la semaine (deux-encres.mjs) : de vrais matchs, chacun son affiche imprimée aux couleurs de ses deux clubs, et
// son jour dessous ; tout entière, elle mène à la page du match. Le premier match de chaque coup d’envoi d’abord, puis le
// second (quatre matchs à 16:00 ne prennent pas toute la place), rangés dans l’ordre de la semaine. Les disques gardent la distance d’une semaine (j7) : la page
// n’a pas à être réécrite chaque jour pour eux. Un nom dit le match ; le jour et l’heure se lisent en toutes lettres à côté.
const affiches = ({ donnees, montres, maintenant }) => {
  const fin = Date.parse(`${jourDeParis(maintenant + (SEMAINE_EN_JOURS - 1) * 86_400_000)}T23:59:59Z`);
  const matchs = donnees.matchs.filter((m) => m.debut > maintenant && m.debut <= fin && aVenir(m, maintenant) && !montres.includes(m))
    .sort(dansLOrdre).map((m, i, tous) => ({ m, rang: tous.slice(0, i).filter((x) => x.debut === m.debut).length }))
    .sort((a, b) => a.rang - b.rang).slice(0, AFFICHES_DE_L_ACCUEIL).map(({ m }) => m).sort(dansLOrdre);
  if (!matchs.length) return '';
  const court = (m) => capitale(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' }).format(m.debut));
  const html = matchs.map((m) => `<li><a class="affiche" href="${cheminDuMatch(m)}">${afficheDuMatch(m, { jours: null, classe: 'belle--petite' })}<span class="visuellement-cache">, ${jourEnLettres(m.debut)} à ${heureDeParis(m.debut)}</span><span class="affiche__jour" aria-hidden="true">${e(court(m))}</span></a></li>`).join('\n');
  return `${plancheDesTrames(html)}
<ul class="affiches j7" aria-label="Les prochains matchs de la semaine">
${html}
</ul>
`;
};

// Le bloc entier, pour l’instant « maintenant » : le tableau du prochain soir de matchs, puis la semaine. Sans script,
// tout y est vrai à toute heure : le jour en toutes lettres, l’heure, les matchs ; accueil.js lit data-coup-d-envoi et
// data-fin pour dire « Ce soir », « dans 2 h 18 », « ont commencé », ou « Choisis ton match » quand le soir est passé
// et que le robot n’a pas encore écrit le suivant.
export const blocDeLaSemaine = ({ donnees, textes, maintenant }) => {
  const t = textes.accueil;
  const duJour = matchsDeLAccueil(donnees, maintenant);
  const sem = semaine({ donnees, t, maintenant });
  if (!duJour.length) {
    const p = planche(sem.clubs);
    return insecables(`${p.html}
<div class="tableau__soir">
<div class="tableau__tete"><p class="tableau__quand" data-quand>${e(t.rienQuand)}</p><p class="tableau__lieu">Heure de Paris</p></div>
<div class="tableau__corps">
<div class="tableau__heure">
<p class="visuellement-cache" data-dit>${e(t.rien)}</p>
<p class="volets volets--vide" aria-hidden="true"><span class="volet"><b data-n="–">–</b></span><span class="volet"><b data-n="–">–</b></span><span class="volets__points"><i></i><i></i></span><span class="volet"><b data-n="–">–</b></span><span class="volet"><b data-n="–">–</b></span></p>
</div>
<div class="tableau__matchs">
<p class="tableau__note" data-soir-phrase>${e(t.rien)}</p>
<p class="soir__suite"><a class="lien-trait" href="/matchs/">${e(t.rienLien)}</a></p>
</div>
</div>
</div>
${sem.html(p.id)}`);
  }
  const premier = duJour[0];
  const dernier = duJour[duJour.length - 1];
  const aujourdhui = jourDeParis(maintenant) === jourDeParis(premier.debut);
  const visibles = duJour.slice(0, MATCHS_DE_L_ACCUEIL);
  const avecBars = duJour.filter((m) => m.soirees.length > 0).length;
  const jour = capitale(jourEnLettres(premier.debut));
  const heure = heureDeParis(premier.debut);
  const memeHeure = duJour.every((m) => heureDeParis(m.debut) === heure);
  const nombre = accorder(duJour.length, 'match');
  const reste = memeHeure ? `${nombre} à ${heure}` : `${nombre}, le premier à ${heure}`;
  // Un seul match ce jour-là : la phrase parle de lui, au singulier.
  const [unBar, sansBar] = duJour.length > 1 ? [t.barsUn, t.aucunBar] : [t.barsSeul, t.aucunBarUn];
  const bars = avecBars ? remplir(avecBars > 1 ? t.barsPlusieurs : unBar, { n: avecBars }) : sansBar;
  const dit = `Prochain coup d’envoi : ${jourEnLettres(premier.debut)} à ${heure}, heure de Paris. ${capitale(reste)}.`;
  // Le tableau est au jour suivant : sa première ligne dit « Le prochain coup d’envoi », vrai à toute heure et sans script ;
  // accueil-nuit.js la change, sans rien déplacer, en ce qu’il en est ce soir (« Aucun match annoncé ce soir. »). Un soir
  // qui a eu ses matchs, la phrase vient d’ici, avec le jour où elle vaut (« Les matchs de ce soir ont commencé. »).
  const entame = aujourdhui ? null : soirEntame(donnees.matchs, maintenant, { des: 17 });
  const duSoir = textes.ceSoir;
  const soirDit = entame && (entame.fini ? `${duSoir.fini}.` : entame.nombre > 1 ? duSoir.soir.commences : duSoir.soir.commence);
  const soir = soirDit ? ` data-soir="${jourDeParis(maintenant)}" data-soir-dit="${e(soirDit)}"` : '';
  const p = planche([...visibles.flatMap((m) => [m.domicile, m.exterieur]), ...sem.clubs]);
  const ligne = (m) => `<li><a class="match" href="${cheminDuMatch(m)}"><time class="match__heure" datetime="${isoDeParis(m.debut)}">${heureDeParis(m.debut)}</time><span class="match__paire">${disque(p.id(m.domicile))}${disque(p.id(m.exterieur))}</span><span class="match__nom">${nomEntier(nomDe(m))}</span>${m.soirees.length ? `<span class="match__bars">${e(lesBars(m))}</span>` : ''}</a></li>`;
  const suite = duJour.length > visibles.length
    ? `\n<p class="soir__suite"><a class="lien-trait" href="${aujourdhui ? '/ce-soir/' : '/matchs/'}">${e(aujourdhui ? t.tous : t.tousSemaine)}</a></p>` : '';
  // Au téléphone, le tableau garde le premier match (le bouton de la page doit tenir dans le premier écran) : la ligne qui
  // mène au programme entier de ce soir remplace les autres (feuille masquée à l’ordinateur par accueil-nuit.css).
  const programme = visibles.length > 1 && !suite
    ? `\n<p class="soir__suite soir__suite--telephone"><a class="lien-trait" href="${aujourdhui ? '/ce-soir/' : '/matchs/'}">${e(aujourdhui ? t.tous : t.tousSemaine)}</a></p>` : '';
  return insecables(`${p.html}
${halos(premier)}
<div class="tableau__soir">
${aujourdhui ? '' : `<p class="tableau__aucun" data-aucun>${e(t.suivant)}</p>\n`}<div class="tableau__tete"><p class="tableau__quand" data-quand>${e(jour)}</p><p class="tableau__lieu">Heure de Paris</p></div>
<div class="tableau__corps">
<div class="tableau__heure">
<p class="visuellement-cache" data-dit>${e(dit)}</p>
${volets(heure)}
<p class="tableau__reste" data-reste data-coup-d-envoi="${isoDeParis(premier.debut)}" data-fin="${isoDeParis(dernier.debut + DUREE_MATCH_MS)}"${tourDuSousBock(premier)} data-n="${duJour.length}"${soir}${aujourdhui ? '' : ' hidden'}>${e(reste)}</p>
</div>
<div class="tableau__matchs">
<ul class="soir rangees${memeHeure ? ' rangees--meme-heure' : ''}">
${visibles.map(ligne).join('\n')}
</ul>${suite}${programme}
<p class="tableau__note" data-soir-phrase>${e(bars)}</p>
</div>
</div>
</div>
${affiches({ donnees, montres: visibles, maintenant })}${sem.html(p.id)}`);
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

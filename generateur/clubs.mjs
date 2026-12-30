// Les clubs qui ont leur page (/matchs/club/<club>/, faite par suivre.mjs) : chaque club des compétitions que le site
// suit (contenu/suivre.json, « competitions »), et pas seulement ceux de sa liste. Ce fichier dit lesquels, comment on
// les nomme et combien de temps leur page reste ; suivre.mjs fait leurs pages, pages.mjs les liens des pages des
// matchs vers elles.
// - Un club a sa page dès qu’il a un match à venir (ni fini, ni joué depuis plus de trois heures) dans une compétition
//   suivie. Les clubs de la liste (« clubs » de suivre.json) l’ont toujours, même sans match.
// - Un autre club garde sa page CONSERVATION_MS après son dernier match connu (l’état garde son nom, le nom de son
//   insigne et la date de ce match : memoire), sans match, en noindex : la trêve d’été (moins de trois mois) ne la fait
//   pas disparaître, un lien partagé reste bon. Au-delà (une coupe d’Europe finie, un club descendu), elle disparaît,
//   comme la page d’un match passé.
// - Jamais une sélection nationale (un nom « nt-<pays> ») ni un club sans adresse (un nom sans lettre latine) : leurs
//   matchs gardent leur page, eux n’en ont pas.
// - Le nom : celui que le site donne au club (clubs.json, « court » : « PSG », « Barça ») ; un club que clubs.json ne
//   connaît pas garde son nom complet, celui de l’appli (« Brentford FC », « AEK Athens FC ») : jamais un nom deviné.
// - « de » : la forme qui suit « les matchs » : celle de suivre.json pour un club de sa liste (« du PSG »), sinon celle
//   de clubs.json (« du Barça », « de l’Inter »), sinon la règle du français (deDuNom).
// - L’index : les clubs de la liste (suivre.mjs), et un club dont un vrai bar reçoit les supporters un soir à venir (« recu ») :
//   le propriétaire, le 30 décembre 2026, « Oui un seul bar suffit ». Le jour où aucun bar ne les reçoit plus, sa page se referme.
//   Les autres restent hors de Google, même quand un bar passe un de leurs matchs (le club d’en face) : leur page ne dirait souvent
//   que deux dates, et cent pages presque pareilles feraient des pages minces à grande échelle.
import { DUREE_MATCH_MS, JOUR_MS } from './donnees.mjs';
import { codeDuPays } from './insigne.mjs';

// La page d’un club hors de la liste, après son dernier match connu.
export const CONSERVATION_MS = 120 * JOUR_MS;

const VOYELLE = /^[aeiouyàâäéèêëîïôöùûüœæ]/i;
// Un sigle de club en tête du nom (« FC Porto », « US Lecce », « PSV Eindhoven », « ŠK Slovan », « VfB ») : le club
// est « le FC Porto », « l’US Lecce ».
const SIGLE = /^(?:\p{Lu}{2,6}|\p{Lu}\p{Ll}\p{Lu}|\p{Lu}(?:\.\p{Lu})+\.?)$/u;
// Les mots qui, en tête du nom, prennent l’article en français : « le Real », « le Sporting », « l’Athletic ».
const MOTS_DU = new Set(['real', 'sporting', 'racing', 'rayo', 'deportivo', 'celta', 'borussia', 'hamburger', 'bayer', 'werder', 'hertha', 'stade', 'club', 'celtic', 'shakhtar', 'dinamo', 'dynamo', 'standard']);
const MOTS_DE_L = new Set(['athletic', 'atlético', 'atletico', 'olympique', 'olympiacos', 'eintracht', 'union', 'inter', 'espanyol']);

// « de » d’un nom, selon la règle du français : « Le Havre » → « du Havre », « La … » → « de la … », « Les … » →
// « des … », « L’… » → « de l’… » ; un sigle ou un mot qui prend l’article : « du FC Porto », « de l’US Lecce »,
// « du Rayo Vallecano », « de l’Athletic Club » ; un numéro en tête ne se dit pas (« 1. FC Köln » → « du FC Köln ») ;
// sinon une voyelle → « d’… » (« d’Arsenal »), et « de … » (« de Hoffenheim » : pas d’élision devant un h, toujours
// aspiré dans un nom étranger).
export const deDuNom = (nom) => {
  const texte = String(nom).trim().replace(/^\d+\.?\s+(?=\S)/u, '');
  // L’article est un mot à lui seul (« Le Havre », pas « Leipzig »), ou « L’ » collé au nom.
  const article = /^(?:(le|la|les)\s+|l['’]\s*)(.+)$/i.exec(texte);
  if (article) {
    const [, mot = '', reste] = article;
    const petit = mot.toLowerCase();
    if (petit === 'le') return `du ${reste}`;
    if (petit === 'la') return `de la ${reste}`;
    if (petit === 'les') return `des ${reste}`;
    return `de l’${reste}`;
  }
  const premier = texte.split(/\s+/)[0];
  if (SIGLE.test(premier)) return VOYELLE.test(premier) ? `de l’${texte}` : `du ${texte}`;
  if (MOTS_DE_L.has(premier.toLowerCase())) return `de l’${texte}`;
  if (MOTS_DU.has(premier.toLowerCase())) return `du ${texte}`;
  return VOYELLE.test(texte) ? `d’${texte}` : `de ${texte}`;
};

// Une sélection nationale, ou un club sans adresse : pas de page.
const sansPage = (club) => !club?.cle || club.sansAdresse === true || Boolean(codeDuPays(club.slug)) || club.cle.startsWith('_');

// Les clubs qui ont leur page, par clé : { cle, nom, nomComplet, slug, de, suivi, recu, ville, dernierMatch }.
// suivre : le contenu de suivre.json (la liste des clubs suivis et des compétitions) ; clubs : clubs.json ;
// anciens : les clubs que l’état garde (etat.mjs, anciensDe : { cle, nom, nomComplet, slug, dernierMatch }).
export const clubsDesPages = ({ matchs, maintenant, suivre, clubs = {}, anciens = [] }) => {
  // Une coupe où jouent des clubs amateurs (« clubsSansPage ») ne donne pas de page à ses clubs : deux dates, et ils sont dehors.
  const competitions = new Set(Object.entries(suivre.competitions).filter(([nom, { clubsSansPage }]) => !nom.startsWith('_') && !clubsSansPage).map(([nom]) => nom));
  const suivis = Object.entries(suivre.clubs).filter(([cle]) => !cle.startsWith('_'));
  // Le dernier match connu de chaque club (passé ou à venir), toutes compétitions confondues.
  const dernier = new Map();
  for (const m of matchs) for (const c of [m.domicile, m.exterieur]) if (!(dernier.get(c.cle) >= m.debut)) dernier.set(c.cle, m.debut);
  // Ceux dont un vrai bar reçoit les supporters un soir à venir, ni reporté ni annulé.
  const recus = new Set(matchs.filter((m) => !m.statut && m.debut + DUREE_MATCH_MS > maintenant).flatMap((m) => (m.soirees ?? []).map((s) => s.supporters?.cle)));
  const pages = new Map();
  const ajouter = (club, { suivi = false, dernierMatch = null } = {}) => {
    if (pages.has(club.cle)) return;
    const connu = clubs[club.cle] ?? {};
    const nom = connu.court ?? club.nom ?? club.court ?? club.cle;
    const reglage = suivre.clubs[club.cle];
    const date = dernier.get(club.cle) ?? dernierMatch;
    pages.set(club.cle, {
      cle: club.cle,
      nom,
      nomComplet: club.nomComplet ?? club.nom ?? nom,
      ...(club.slug ? { slug: club.slug } : {}),
      de: reglage?.de ?? connu.de ?? deDuNom(nom),
      suivi: suivi || Boolean(reglage),
      recu: recus.has(club.cle),
      ville: reglage ? (reglage.ville ?? null) : 'paris',
      ...(Number.isFinite(date) ? { dernierMatch: date } : {}),
    });
  };
  // Les noms que les données donnent aux clubs (le nom complet : « Paris Saint-Germain »).
  const vus = new Map();
  for (const m of matchs) for (const c of [m.domicile, m.exterieur]) if (!vus.has(c.cle)) vus.set(c.cle, c);
  for (const [cle] of suivis) {
    const vu = vus.get(cle);
    const dernierMatch = Date.parse(anciens.find((ancien) => ancien.cle === cle)?.dernierMatch ?? '');
    ajouter({ cle, nom: vu?.nom, court: vu?.court ?? clubs[cle]?.court, slug: vu?.slug ?? clubs[cle]?.slugs?.[0] }, { suivi: true, dernierMatch });
  }
  // Chaque club d’un match à venir d’une compétition suivie.
  const aVenir = matchs.filter((m) => m.debut + DUREE_MATCH_MS > maintenant && competitions.has(m.competition))
    .sort((a, b) => a.debut - b.debut || a.slug.localeCompare(b.slug));
  for (const m of aVenir) for (const c of [m.domicile, m.exterieur]) if (!sansPage(c)) ajouter(c);
  // Les clubs que l’état garde, tant que leur dernier match connu a moins de CONSERVATION_MS.
  for (const ancien of anciens) {
    if (sansPage(ancien)) continue;
    const date = dernier.get(ancien.cle) ?? Date.parse(ancien.dernierMatch ?? '');
    if (!(date + CONSERVATION_MS > maintenant)) continue;
    ajouter({ ...ancien, nom: vus.get(ancien.cle)?.nom ?? ancien.nomComplet ?? ancien.nom, slug: vus.get(ancien.cle)?.slug ?? ancien.slug }, { dernierMatch: date });
  }
  return pages;
};

// Ce que l’état garde d’un club (memoire de sa page) : de quoi refaire sa page quand il n’est plus dans les données, et
// la date de son dernier match connu (sa page disparaît CONSERVATION_MS après).
export const memoireDuClub = (club) => ({
  nom: club.nom, nomComplet: club.nomComplet, ...(club.slug ? { slug: club.slug } : {}),
  ...(Number.isFinite(club.dernierMatch) ? { dernierMatch: new Date(club.dernierMatch).toISOString() } : {}),
});

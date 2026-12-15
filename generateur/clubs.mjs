// Les clubs qui ont leur page (/matchs/club/<club>/, faite par suivre.mjs) : chaque club des compétitions que le site
// suit (contenu/suivre.json, « competitions »), et pas seulement ceux de sa liste. Ce fichier dit lesquels, comment on
// les nomme et qui entre dans l’index ; suivre.mjs fait leurs pages, pages.mjs les liens des pages des matchs vers elles.
// - Un club a sa page dès qu’il a un match à venir (ni fini, ni joué depuis plus de trois heures) dans une compétition
//   suivie. Les clubs de la liste (« clubs » de suivre.json) l’ont toujours, même sans match.
// - Une page de club ne disparaît jamais : l’état (etat.mjs) garde de chaque club son nom et le nom de son insigne
//   (memoire), et sa page reste à son adresse, sans match, en noindex, quand le club n’a plus de match au programme
//   (une coupe d’Europe finie, la trêve d’été). Aucun lien partagé ne meurt, et le passage ne supprime jamais d’un coup
//   les pages de tout un championnat.
// - Jamais une sélection nationale (un nom « nt-<pays> ») ni un club sans adresse (un nom sans lettre latine) : leurs
//   matchs gardent leur page, eux n’en ont pas.
// - Le nom : celui que le site donne au club (clubs.json, « court » : « PSG », « Barça ») ; un club que clubs.json ne
//   connaît pas garde son nom complet, celui de l’appli (« Brentford FC », « AEK Athens FC ») : jamais un nom deviné.
// - « de » : la forme qui suit « les matchs » : celle de suivre.json pour un club de sa liste (« du PSG »), sinon celle
//   de clubs.json (« de » : « du Barça », « de l’Inter »), sinon la règle du français (« du Havre », « d’Arsenal »,
//   « de Hoffenheim » : pas d’élision devant un h, toujours aspiré dans un nom étranger).
// - L’index (MATCHS_POUR_L_INDEX matchs à venir au moins, dans tous les cas) : un club de la liste y entre même sans
//   bar, comme aujourd’hui ; un autre club seulement quand sa page montre un vrai bar publié qui diffuse un de ses
//   matchs. Avant, sa page ne dirait que ses dates : une page mince, que le garde-fou du référencement (8 clubs dans
//   l’index sans bar, pas un de plus) garde hors de Google. Le passage qui publie un bar pour un de ses matchs l’y fait
//   entrer, sans rien changer à la main.
import { DUREE_MATCH_MS } from './donnees.mjs';
import { codeDuPays } from './insigne.mjs';

const VOYELLE = /^[aeiouyàâäéèêëîïôöùûüœæ]/i;

// « de » d’un nom, selon la règle du français : « Le Havre » → « du Havre », « La … » → « de la … », « Les … » →
// « des … », « L’… » → « de l’… », une voyelle → « d’… », sinon « de … ».
export const deDuNom = (nom) => {
  const texte = String(nom).trim();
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
  return VOYELLE.test(texte) ? `d’${texte}` : `de ${texte}`;
};

// Une sélection nationale, ou un club sans adresse : pas de page.
const sansPage = (club) => !club?.cle || club.sansAdresse === true || Boolean(codeDuPays(club.slug)) || club.cle.startsWith('_');

// Le nom d’un club sur sa page : celui du site (clubs.json), sinon son nom complet (celui de l’appli).
export const nomDuClub = (club, clubs = {}) => (clubs[club.cle]?.court ?? (club.nom || club.court || club.cle));

// Les clubs qui ont leur page, par clé : { cle, nom, nomComplet, slug, de, suivi, ville }.
// suivre : le contenu de suivre.json (la liste des clubs suivis et des compétitions) ; clubs : clubs.json ;
// anciens : les clubs que l’état garde (etat.mjs, anciensDe : { cle, nom, nomComplet, slug }).
export const clubsDesPages = ({ matchs, maintenant, suivre, clubs = {}, anciens = [] }) => {
  const competitions = new Set(Object.keys(suivre.competitions).filter((nom) => !nom.startsWith('_')));
  const suivis = Object.entries(suivre.clubs).filter(([cle]) => !cle.startsWith('_'));
  const pages = new Map();
  const ajouter = (club, { suivi = false } = {}) => {
    if (pages.has(club.cle)) return;
    const connu = clubs[club.cle] ?? {};
    const nom = connu.court ?? club.nom ?? club.court ?? club.cle;
    const reglage = suivre.clubs[club.cle];
    pages.set(club.cle, {
      cle: club.cle,
      nom,
      nomComplet: club.nomComplet ?? club.nom ?? nom,
      ...(club.slug ? { slug: club.slug } : {}),
      de: reglage?.de ?? connu.de ?? deDuNom(nom),
      suivi: suivi || Boolean(reglage),
      ville: reglage ? (reglage.ville ?? null) : 'paris',
    });
  };
  // Les noms que les données donnent aux clubs de la liste (le nom complet : « Paris Saint-Germain »).
  const vus = new Map();
  for (const m of matchs) for (const c of [m.domicile, m.exterieur]) if (!vus.has(c.cle)) vus.set(c.cle, c);
  for (const [cle] of suivis) {
    const vu = vus.get(cle);
    ajouter({ cle, nom: vu?.nom, court: vu?.court ?? clubs[cle]?.court, slug: vu?.slug ?? clubs[cle]?.slugs?.[0] }, { suivi: true });
  }
  // Chaque club d’un match à venir d’une compétition suivie.
  const aVenir = matchs.filter((m) => m.debut + DUREE_MATCH_MS > maintenant && competitions.has(m.competition))
    .sort((a, b) => a.debut - b.debut || a.slug.localeCompare(b.slug));
  for (const m of aVenir) for (const c of [m.domicile, m.exterieur]) if (!sansPage(c)) ajouter(c);
  // Les clubs que l’état garde : leur page reste.
  for (const ancien of anciens) if (!sansPage(ancien)) ajouter({ ...ancien, nom: vus.get(ancien.cle)?.nom ?? ancien.nomComplet ?? ancien.nom, slug: vus.get(ancien.cle)?.slug ?? ancien.slug });
  return pages;
};

// Ce que l’état garde d’un club (memoire de sa page) : de quoi refaire sa page quand il n’est plus dans les données.
export const memoireDuClub = (club) => ({ nom: club.nom, nomComplet: club.nomComplet, ...(club.slug ? { slug: club.slug } : {}) });

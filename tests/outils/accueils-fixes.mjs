// Des accueils fixes pour les tests du premier écran : l’index.html du dépôt (écrit à la main, sauf son bloc), avec le bloc
// « Les matchs de la semaine » d’une semaine enregistrée, à une heure donnée. Jamais la dernière semaine du robot, qui change
// à chaque passage (un soir de trois matchs, puis un seul, puis un autre jour) : le test vérifiait alors le hasard du jour.
// Chaque cas porte son accueil, l’instant où on l’ouvre (l’horloge de la page) et ce qu’il montre au téléphone.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { accueilAvecLaSemaine, blocDeLaSemaine } from '../../generateur/accueil.mjs';
import { construireEnMemoire } from '../../generateur/site.mjs';
import { racine } from './environnement.mjs';

const lire = (...chemin) => readFileSync(path.join(racine, ...chemin), 'utf8');
const SEMAINE_PLEINE = JSON.parse(lire('tests', 'donnees', 'semaine-pleine.json'));
const INDEX = lire('index.html');
const jourUTC = (m) => m.startAt.slice(0, 10);
const AVANT = Date.parse('2026-10-31T07:00:00Z');

// L’accueil que le générateur écrirait, à l’instant « maintenant », pour les matchs gardés de la semaine pleine.
const depuisLaSemainePleine = async (garder, maintenant) => {
  const matches = SEMAINE_PLEINE.matches.filter(garder);
  const { _lisezMoi, ...liste } = SEMAINE_PLEINE;
  const site = await construireEnMemoire({ brut: { ...liste, matches }, maintenant, racine });
  return accueilAvecLaSemaine(INDEX, blocDeLaSemaine({ donnees: site.donnees, textes: site.contenu.textes, maintenant }));
};

// Les quatre matchs de 20 h 45 du samedi 31 octobre : on n’en garde que trois (le soir pour lequel les tests ont été écrits).
const TROIS_DU_SOIR = new Set(SEMAINE_PLEINE.matches.filter((m) => m.startAt === '2026-10-31T19:45:00.000Z').slice(0, 3).map((m) => m.id));

export const CAS = [
  {
    nom: 'trois matchs au prochain coup d’envoi, ce soir',
    maintenant: AVANT,
    html: () => depuisLaSemainePleine((m) => jourUTC(m) !== '2026-10-31' || TROIS_DU_SOIR.has(m.id), AVANT),
    // Ce que le tableau montre : trois rangées (la première seule au téléphone) et le lien vers ce soir.
    matchs: 3,
    rangeesAuTelephone: [true, false, false],
    lien: { texte: 'Tous les matchs de ce soir', href: '/ce-soir/', affiche: true },
    lignesSansScript: 2,
  },
  {
    nom: 'un seul match au prochain coup d’envoi, un autre jour',
    maintenant: AVANT,
    // Ni le samedi ni le dimanche : le prochain coup d’envoi est le lundi 2 novembre à 21 h, un match (la forme du jeudi 17 décembre).
    html: () => depuisLaSemainePleine((m) => !['2026-10-31', '2026-11-01'].includes(jourUTC(m)), AVANT),
    matchs: 1,
    rangeesAuTelephone: [true],
    // Un match : rien à ajouter, le générateur n’écrit aucun lien (generateur/accueil.mjs, « suite » et « programme »).
    lien: null,
    lignesSansScript: 1,
  },
  {
    nom: 'la semaine du 16 décembre à 18 h 09 (trois matchs à 21 h, lu à 20 h 40)',
    maintenant: Date.parse('2026-12-16T19:40:00Z'),
    html: async () => accueilAvecLaSemaine(INDEX, lire('tests', 'donnees', 'semaine-du-16-decembre.html').trimEnd()),
    matchs: 3,
    rangeesAuTelephone: [true, false, false],
    lien: { texte: 'Tous les matchs de ce soir', href: '/ce-soir/', affiche: true },
    lignesSansScript: 2,
  },
  {
    // La même semaine, une fois les matchs commencés (jusqu’à trois heures après le coup d’envoi) : la ligne sous les volets
    // dit « Les matchs de 21:00 ont commencé », plus longue, et passe sur deux lignes au téléphone.
    nom: 'la même semaine, lue à 21 h 30 (les matchs de 21 h ont commencé)',
    maintenant: Date.parse('2026-12-16T20:30:00Z'),
    html: async () => accueilAvecLaSemaine(INDEX, lire('tests', 'donnees', 'semaine-du-16-decembre.html').trimEnd()),
    matchs: 3,
    rangeesAuTelephone: [true, false, false],
    lien: { texte: 'Tous les matchs de ce soir', href: '/ce-soir/', affiche: true },
    lignesSansScript: 2,
  },
];

// Sert l’accueil du cas à la place de « / » (le reste du site comme d’habitude), dans une page ou un contexte.
export const servirLAccueil = async (cible, html) => {
  await cible.route((adresse) => adresse.pathname === '/', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
};

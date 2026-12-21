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
    // Ce que la ligne montre : le premier match du soir, son jour dit au visiteur, et la phrase vraie des bars.
    quand: 'ce soir', question: 'Ton match passe où ce soir ?', bars: 'Pas encore de bar pour ces matchs. Tu tiens un bar ? Sois le premier à les annoncer.',
  },
  {
    nom: 'un seul match au prochain coup d’envoi, un autre jour',
    maintenant: AVANT,
    // Ni le samedi ni le dimanche : le prochain coup d’envoi est le lundi 2 novembre à 21 h, un match (la forme du jeudi 17 décembre).
    html: () => depuisLaSemainePleine((m) => !['2026-10-31', '2026-11-01'].includes(jourUTC(m)), AVANT),
    quand: 'lundi', question: 'Ton match passe où lundi ?', bars: 'Pas encore de bar pour ce match. Tu tiens un bar ? Sois le premier à l’annoncer.',
  },
  {
    nom: 'le même soir de trois matchs, lu dix minutes avant le coup d’envoi',
    maintenant: Date.parse('2026-10-31T19:35:00Z'),
    html: () => depuisLaSemainePleine((m) => jourUTC(m) !== '2026-10-31' || TROIS_DU_SOIR.has(m.id), AVANT),
    quand: 'ce soir', question: 'Ton match passe où ce soir ?', bars: 'Pas encore de bar pour ces matchs. Tu tiens un bar ? Sois le premier à les annoncer.',
  },
  {
    // Le robot n’est pas repassé : les matchs ont commencé, la ligne le dit.
    nom: 'le même soir, lu à 21 h 30 (les matchs de 20 h 45 ont commencé)',
    maintenant: Date.parse('2026-10-31T20:30:00Z'),
    html: () => depuisLaSemainePleine((m) => jourUTC(m) !== '2026-10-31' || TROIS_DU_SOIR.has(m.id), AVANT),
    quand: 'c’est commencé', question: 'Ton match passe où ce soir ?', bars: 'Pas encore de bar pour ces matchs. Tu tiens un bar ? Sois le premier à les annoncer.',
  },
];

// Sert l’accueil du cas à la place de « / » (le reste du site comme d’habitude), dans une page ou un contexte.
export const servirLAccueil = async (cible, html) => {
  await cible.route((adresse) => adresse.pathname === '/', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
};

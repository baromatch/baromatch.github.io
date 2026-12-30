// La page du coin de la rue (generateur/coin-en-page.mjs) fabriquée en mémoire, pour ses deux fichiers de tests : les vrais matchs du 30 décembre 2026,
// et des bars inventés, qui disent « Exemple ».
import { expect } from '@playwright/test';
import path from 'node:path';
import { chargerLeContenu } from '../../generateur/contenu.mjs';
import { construireEnMemoire } from '../../generateur/site.mjs';
import { lireLaSource } from '../../generateur/sources.mjs';
import { racine } from './environnement.mjs';

const VRAIS_MATCHS = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
export const paris = (quand) => Date.parse(`${quand.replace(' ', 'T')}:00+01:00`);
export const APRES_MIDI = '2026-12-30 14:10';
// Un match commencé se joue encore : son bar le passe toujours.
const TROIS_HEURES = 3 * 3600_000;
export const FR = '/matchs/competition/premier-league/bars-a-paris/';
export const EN = '/en/premier-league/pubs-in-paris/';
export const LISTE_FR = '/matchs/competition/premier-league/';
export const LISTE_EN = '/en/premier-league/';
export const LANGUES = [['fr', FR, LISTE_FR], ['en', EN, LISTE_EN]];

const metro = (station, lines, walkMinutes) => ({ station, lines, walkMinutes, attribution: '© les contributeurs d’OpenStreetMap' });
const BARS = {
  bastille: { name: 'Pub Exemple Bastille', address: '12 Rue Exemple, 75011 Paris', lat: 48.8542, lng: 2.3722, transit: metro('Bastille', ['1', '5', '8'], 4), features: { screens: 6, sound: true } },
  chatelet: { name: 'Pub Exemple Châtelet', address: '3 Rue Exemple, 75001 Paris', lat: 48.8592, lng: 2.3462, transit: metro('Châtelet', ['1', '4', '7', '11', '14'], 3), features: { screens: 4, sound: true } },
  nord: { name: 'Bar Exemple du Nord', address: '40 Rue Exemple, 75010 Paris', lat: 48.8799, lng: 2.3547, transit: metro('Gare du Nord', ['4', '5'], 5), features: { screens: 3, sound: true } },
  lyon: { name: 'Bar Exemple de Lyon', address: '5 Rue Exemple, 69001 Lyon', lat: 45.767, lng: 4.834, transit: null, features: { screens: 2 } },
};
// soirees : [bar, club à domicile, club à l’extérieur]. Rien d’autre ne change : ni un mot, ni un réglage.
export const siteAvec = async (soirees = [], { quand = APRES_MIDI, change = () => {}, anciens, ouverte = false } = {}) => {
  const brut = structuredClone(await lireLaSource(VRAIS_MATCHS));
  const cles = [...new Set(soirees.map(([bar]) => bar))];
  brut.bars = cles.map((cle) => { const { transit, ...bar } = BARS[cle]; return { id: `x-${cle}`, isActive: true, ...bar }; });
  brut.matchNights = soirees.map(([bar, domicile, exterieur], i) => {
    const { id } = brut.matches.find((m) => m.league === 'Premier League' && m.homeTeam.includes(domicile) && m.awayTeam.includes(exterieur) && Date.parse(m.startAt) > paris(quand) - TROIS_HEURES);
    return { id: `n-${i}`, status: 'OPEN', bar: { id: `x-${bar}`, transit: BARS[bar].transit }, match: { id }, offer: null };
  });
  change(brut);
  const contenu = chargerLeContenu(racine);
  const marque = ouverte ? { ...contenu.marque, appli: { ouverte: true, android: 'https://play.google.com/store/apps/details?id=fr.baromatch.app', iphone: '' } } : contenu.marque;
  return construireEnMemoire({ brut, maintenant: paris(quand), racine, contenu: { ...contenu, marque, publies: cles.map((cle) => `x-${cle}`) }, ...(anciens ? { anciens } : {}) });
};
const sites = new Map();
export const siteDu = (nom, ...reste) => { if (!sites.has(nom)) sites.set(nom, siteAvec(...reste)); return sites.get(nom); };
export const sansBar = () => siteDu('sans bar');
export const unBar = () => siteDu('un bar', [['bastille', 'Fulham', 'Arsenal']]);
export const troisBars = () => siteDu('trois bars', [['bastille', 'Fulham', 'Arsenal'], ['chatelet', 'Fulham', 'Arsenal'], ['nord', 'Fulham', 'Arsenal'], ['chatelet', 'Aston Villa', 'Liverpool']]);
export const page = (site, chemin) => {
  const refusee = site.refusees.find((p) => p.chemin === chemin);
  expect(refusee?.erreurs, chemin).toBeUndefined();
  const trouvee = site.pages.find((p) => p.chemin === chemin);
  expect(trouvee, chemin).toBeTruthy();
  return trouvee;
};

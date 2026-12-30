// Une compétition dont la liste n’a plus un match à venir (la Liga le 12 janvier 2027, toutes le 1er février) : sa page dit le prochain tour et ses
// jours, relevés chez l’organisateur (generateur/contenu/suivre.json, « tours »), au lieu de « Pas de match au programme ». Elle n’invente ni un
// match ni une heure, et ne dit jamais « rien au programme » un jour où ce tour se joue. En français et en anglais.
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { texteVisible } from '../generateur/controle.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { TEXTES_SUIVRE } from '../generateur/suivre.mjs';
import { racine } from './outils/environnement.mjs';

const SOURCE = `scenario:${path.join(racine, 'tests', 'donnees', 'decembre.json')}`;
// La liste de la fin décembre : la Ligue 1 jusqu’au 31 janvier, les clubs français en Europe, et pas un match de Liga.
const le = async (quand) => {
  const { pages } = await construireEnMemoire({ source: SOURCE, maintenant: Date.parse(quand), racine });
  return (chemin) => pages.find((p) => p.chemin === chemin);
};
const lue = (p) => texteVisible(p.contenu).replace(/[   ]/g, ' ');

test('la Liga sans un match à venir : la 20e journée et ses jours, au premier écran, dans le titre et la description', async () => {
  const liga = (await le('2027-01-12T09:00:00Z'))('/matchs/competition/liga/');
  const texte = lue(liga);
  expect(texte).toContain('20e journée : du vendredi 15 au lundi 18 janvier.');
  expect(texte).toContain('21e journée : le week-end des 23 et 24 janvier.');
  expect(texte).not.toContain('Pas de match au programme');
  expect(liga.titre).toMatch(/^Liga : les dates de la 20e journée/);
  expect(liga.description).toContain('20e journée de la Liga : du vendredi 15 au lundi 18 janvier.');
  expect(texte, 'la question d’un jour sans match, sa réponse, puis la date').toContain('Un match de Liga ce soir ? Rien au programme. 20e journée');
  expect(liga.contenu, 'vraie ce jour-là seulement : hors de l’extrait d’un moteur').toContain('<span data-nosnippet>Rien au programme.</span>');
  expect(texte, 'aucun horaire à relever').not.toContain('Horaires relevés');
});

test('un soir de ce tour, la page ne dit pas « Rien au programme »', async () => {
  const texte = lue((await le('2027-01-16T17:00:00Z'))('/matchs/competition/liga/'));
  expect(texte).toContain('20e journée : du vendredi 15 au lundi 18 janvier.');
  expect(texte).not.toMatch(/Rien au programme|Un match de Liga/);
});

test('le 1er février, liste épuisée : chaque compétition dit son prochain tour, les deux pages en anglais aussi', async () => {
  const page = await le('2027-02-01T09:00:00Z');
  for (const [nom, { cle, tours }] of Object.entries(TEXTES_SUIVRE.competitions).filter(([n]) => !n.startsWith('_'))) {
    const texte = lue(page(`/matchs/competition/${cle}/`));
    expect(texte, nom).not.toContain('Pas de match au programme');
    // Ce lundi-là, la 22e journée de la Liga et de la Serie A se joue encore : leurs pages ne posent pas la question.
    const { du, fr } = tours.find(({ au }) => au >= '2027-02-01');
    const enCours = du <= '2027-02-01';
    expect(texte, nom).toContain(`${enCours ? '' : ' ce soir ? Rien au programme. '}${fr.replace(/^(?:la|les) /, '').replace(/^./, (l) => l.toUpperCase())} : `);
    expect(texte.includes('Rien au programme'), nom).toBe(!enCours);
  }
  expect(lue(page('/en/premier-league/'))).toContain('Matchweek 24: the weekend of 6 and 7 February.');
  expect(lue(page('/en/champions-league/'))).toContain('The play-offs, first legs: Tuesday 16 and Wednesday 17 February.');
});

test('des matchs à venir dans la liste : rien ne change, la page ne parle pas des tours d’après', async () => {
  const texte = lue((await le('2026-12-30T09:00:00Z'))('/matchs/competition/ligue-1/'));
  expect(texte).not.toMatch(/19e journée|dès qu’on les a vérifiés/);
});

test('les tours de suivre.json : dans l’ordre, sans se chevaucher, un nom en toutes lettres', () => {
  for (const [nom, { tours = [] }] of Object.entries(TEXTES_SUIVRE.competitions).filter(([n]) => !n.startsWith('_'))) {
    expect(tours.length, nom).toBeGreaterThan(0);
    tours.forEach(({ du, au, fr, matchs }, i) => {
      expect([du <= au, i === 0 || tours[i - 1].au < du, matchs > 0], `${nom}, ${fr}`).toEqual([true, true, true]);
      expect(fr).toMatch(/^(?:la|les) /);
    });
  }
});

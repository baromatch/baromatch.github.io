// Quatre défauts simples de la liste du chantier B2 (21 décembre 2026), un test chacun, qui échouait avant :
// la carte de « Ce soir » sans « · » en bout de ligne, la note de l’appel d’un club qui dit où laisser son adresse, le fil d’un
// match avant 17:00 qui dit « Ton match » (pas « Ta soirée »), et le nom entier d’un match qui ne redit pas le titre.
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { contenuDuScenario } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { filDuSoir } from '../generateur/gabarits.mjs';
import { texteVisible } from '../generateur/controle.mjs';

const SCENARIO = path.join(racine, 'tests', 'donnees', 'scenario.json');
const VENDREDI = Date.parse('2026-10-23T08:00:00Z');
const contenu = contenuDuScenario();
const fabriquer = (c = contenu) => construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: c });
const matchA = (heureUtc, extra = {}) => ({ debut: Date.parse(heureUtc), heureConfirmee: true, ...extra });

test('« Ce soir » : le jour sur une ligne, le match et l’heure sur la suivante, aucun « · » en bout de ligne', async () => {
  const site = await fabriquer();
  const p = site.pages.find((x) => x.chemin === '/ce-soir/');
  const phrase = /<p class="regarder-quand">([\s\S]*?)<\/p>/.exec(p.contenu)[1];
  expect(phrase).toMatch(/^Vendredi 23 octobre<br>/);
  expect(phrase.split('<br>')[0]).not.toMatch(/·/);
  expect(texteVisible(p.contenu)).not.toMatch(/octobre ·\s*$|octobre · [A-Z]/);
});

test('un club sans formulaire : la note dit où laisser son adresse', async () => {
  const site = await fabriquer(chargerLeContenu(racine));
  const club = site.pages.find((x) => x.type === 'club');
  expect(texteVisible(club.contenu)).toMatch(/Laisse ton adresse sur l’accueil\s: on te prévient/);
  expect(club.contenu).not.toContain('<form class="attente"');
});

test('le fil d’un match : « Ton match » avant 17:00 (13:30), « Ta soirée » le soir (21:00), en français et en anglais', async () => {
  const fr = contenu.textes;
  const en = JSON.parse((await import('node:fs')).readFileSync(path.join(racine, 'generateur', 'contenu', 'en.json'), 'utf8'));
  const midi = filDuSoir(matchA('2026-12-21T12:30:00Z'), fr);
  expect(midi).toContain('<h2 id="titre-fil">Ton match, heure par heure</h2>');
  expect(midi).toContain('Avec l’appli, un jour de match se passe comme ça.');
  const soir = filDuSoir(matchA('2026-12-21T20:00:00Z'), fr);
  expect(soir).toContain('<h2 id="titre-fil">Ta soirée, heure par heure</h2>');
  expect(soir).toContain('un soir de match');
  expect(filDuSoir(matchA('2026-12-21T12:30:00Z'), en)).toContain('Your match, hour by hour');
  expect(filDuSoir(matchA('2026-12-21T20:00:00Z'), en)).toContain('Your evening, hour by hour');
  // 17:00 pile à Paris : déjà un soir ; une heure à confirmer : un soir.
  expect(filDuSoir(matchA('2026-12-21T16:00:00Z'), fr)).toContain('Ta soirée');
  expect(filDuSoir(matchA('2026-12-21T12:30:00Z', { heureConfirmee: false }), fr)).toContain('Ta soirée');
});

test('la page d’un match n’écrit pas le nom entier quand il redit le titre, FC, AFC et CF mis à part', async () => {
  const site = await construireEnMemoire({ source: `capture:${path.join(racine, 'tests', 'donnees', 'capture')}`, maintenant: Date.parse('2026-10-15T19:44:29Z'), racine, contenu: chargerLeContenu(racine) });
  const de = (chemin) => site.pages.find((x) => x.chemin === chemin).contenu;
  // « Arsenal FC – Everton FC » sous « Arsenal – Everton » : la même ligne deux fois, une seule reste.
  expect(de('/matchs/arsenal-everton-2026-10-24/')).not.toContain('class="regarder-affiche"');
  // « Angers SCO – FC Lorient » dit plus que « Angers – Lorient » (SCO) : il reste.
  expect(de('/matchs/angers-lorient-2026-10-25/')).toContain('<p class="regarder-affiche">Angers SCO – FC Lorient</p>');
});

// Quatre défauts simples de la liste du chantier B2 (21 décembre 2026), un test chacun, qui échouait avant :
// la date de « Ce soir » sans « · » en bout de ligne, la page d’un club où laisser son adresse, le fil d’un match avant 17:00 qui
// dit « Ton match » (pas « Ta soirée »), et le nom entier d’un match qui ne redit pas le titre.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { contenuDuScenario } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { filDuSoir } from '../generateur/gabarits.mjs';
import { soireeEnQuatre } from '../generateur/match.mjs';
import { texteVisible } from '../generateur/controle.mjs';

const SCENARIO = path.join(racine, 'tests', 'donnees', 'scenario.json');
const VENDREDI = Date.parse('2026-10-23T08:00:00Z');
const contenu = contenuDuScenario();
const fabriquer = (c = contenu) => construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu: c });
const matchA = (heureUtc, extra = {}) => ({ debut: Date.parse(heureUtc), heureConfirmee: true, ...extra });

test('« Ce soir » : le jour, puis combien de matchs et leur heure d’un seul tenant, aucun « · » en bout de ligne', async ({ page }) => {
  const site = await fabriquer();
  const p = site.pages.find((x) => x.chemin === '/ce-soir/');
  const phrase = /<p class="scene__quand page">([\s\S]*?)<\/p>/.exec(p.contenu)[1];
  expect(phrase).toBe('Vendredi 23 octobre\u00a0: <span>1 match, à 20:45.</span>');
  expect(texteVisible(p.contenu)).not.toMatch(/octobre ·\s*$|octobre · [A-Z]/);
  // Ce qui suit le jour passe à la ligne d’un bloc : jamais « 2 matchs / à 21:00 ».
  await page.route('**/essai-ce-soir/', (route) => route.fulfill({ contentType: 'text/html', body: p.contenu }));
  await page.goto('/essai-ce-soir/');
  await expect(page.locator('.scene__quand span')).toHaveCSS('display', 'inline-block');
});

test('un club, une compétition : son adresse se laisse sur la page même, plus sur l’accueil, et le bouton y mène', async () => {
  const site = await fabriquer(chargerLeContenu(racine));
  const pages = site.pages.filter((x) => ['club', 'competition'].includes(x.type));
  expect(pages.length).toBeGreaterThan(15);
  for (const p of pages) {
    expect(p.contenu.split('<form class="attente" id="attente"'), p.chemin).toHaveLength(2);
    expect(p.contenu, p.chemin).toContain('<a class="scene__bouton" href="#attente">Me prévenir</a>');
    expect(texteVisible(p.contenu), p.chemin).not.toMatch(/Laisse ton adresse sur l’accueil/);
  }
});

test('le fil d’un match : « Ton match » avant 17:00 (13:30), « Ta soirée » le soir (21:00), en français et en anglais', async () => {
  const fr = contenu.textes;
  const en = JSON.parse(readFileSync(path.join(racine, 'generateur', 'contenu', 'en.json'), 'utf8'));
  // En français, la page d’un match (match.mjs) dessine ces quatre moments ; leurs mots suivent la même règle.
  const [domicile, exterieur] = [['PSG', 'paris-saint-germain'], ['Lens', 'rc-lens']].map(([court, slug]) => ({ court, nom: court, cle: slug, slug }));
  const enQuatre = (heureUtc, extra = {}) => soireeEnQuatre(matchA(heureUtc, { domicile, exterieur, competition: 'Ligue 1', ...extra }), fr);
  const midi = enQuatre('2026-12-21T12:30:00Z');
  expect(midi).toContain('<h2 id="titre-fil">Ton match, heure par heure</h2>');
  expect(midi).toContain('Avec l’appli, un jour de match se passe comme ça.');
  expect(midi).toContain('<span class="soir__h">12:30</span>');
  const soir = enQuatre('2026-12-21T20:00:00Z');
  expect(soir).toContain('<h2 id="titre-fil">Ta soirée, heure par heure</h2>');
  expect(soir).toContain('un soir de match');
  expect(filDuSoir(matchA('2026-12-21T12:30:00Z'), en)).toContain('Your match, hour by hour');
  expect(filDuSoir(matchA('2026-12-21T20:00:00Z'), en)).toContain('Your evening, hour by hour');
  // 17:00 pile à Paris : déjà un soir ; une heure à confirmer : un soir.
  expect(enQuatre('2026-12-21T16:00:00Z')).toContain('Ta soirée');
  const aConfirmer = enQuatre('2026-12-21T12:30:00Z', { heureConfirmee: false });
  expect(aConfirmer).toContain('Ta soirée');
  // Une heure à confirmer ne s’écrit pas : ni celle du coup d’envoi, ni celle d’une heure avant.
  expect(aConfirmer).not.toMatch(/>\d\d:\d\d</);
});

test('la page d’un match n’écrit pas le nom entier quand il redit le titre, FC, AFC et CF mis à part', async () => {
  const site = await construireEnMemoire({ source: `capture:${path.join(racine, 'tests', 'donnees', 'capture')}`, maintenant: Date.parse('2026-10-15T19:44:29Z'), racine, contenu: chargerLeContenu(racine) });
  const de = (chemin) => site.pages.find((x) => x.chemin === chemin).contenu;
  // « Arsenal FC – Everton FC » sous « Arsenal – Everton » : la même ligne deux fois, une seule reste.
  expect(de('/matchs/arsenal-everton-2026-10-24/')).not.toContain('class="regarder-affiche"');
  // « Angers SCO – FC Lorient » dit plus que « Angers – Lorient » (SCO) : il reste.
  expect(de('/matchs/angers-lorient-2026-10-25/')).toContain('<p class="regarder-affiche">Angers SCO – FC Lorient</p>');
});

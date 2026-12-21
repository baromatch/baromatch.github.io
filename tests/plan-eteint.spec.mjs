// Le plan de Paris éteint, sur la page d’un match que personne n’annonce encore (generateur/quartiers.mjs, planEteint) : les vingt
// arrondissements, aucun cerné ni allumé, sous la seule ligne « pas encore de bar » du bloc, avec sa phrase. Il s’allume le jour où un
// bar annonce le match (la page montre alors ses bars, plan.mjs). Rien d’une démo, rien d’ambre, aucun nom de bar : un dessin.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { contenuDuScenario } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { texteVisible } from '../generateur/controle.mjs';

const SCENARIO = path.join(racine, 'tests', 'donnees', 'scenario.json');
const VENDREDI = Date.parse('2026-10-23T08:00:00Z');
const fabriquer = (contenu) => construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: VENDREDI, racine, contenu });
const css = readFileSync(path.join(racine, 'regarder-tete.css'), 'utf8');
const PHRASE = 'Plan de Paris, par arrondissement. Il s’allume quand un bar annonce ce match.';

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('sans bar publié : chaque match qui se joue porte le plan éteint, sous la seule ligne « pas encore de bar »', async () => {
  const site = await fabriquer(chargerLeContenu(racine));
  const matchs = site.pages.filter((p) => p.type === 'match' && !p.horsPlan);
  expect(matchs.length).toBeGreaterThan(5);
  for (const p of matchs) {
    const bloc = /<section class="regarder-section regarder-premiers"[\s\S]*?<\/section>/.exec(p.contenu)?.[0];
    expect(bloc, p.chemin).toBeTruthy();
    expect(bloc.match(/class="reperage reperage--eteint"/g), p.chemin).toHaveLength(1);
    // Sous la ligne, avant le reste du bloc ; la phrase vraie en légende.
    expect(bloc, p.chemin).toMatch(/<h2 id="titre-premiers">[^<]+<\/h2>\n  <p>Baromatch cherche ses premiers bars à Paris\.<\/p>\n  <figure class="reperage reperage--eteint">/);
    expect(bloc, p.chemin).toContain(`<figcaption>${PHRASE}</figcaption>`);
    // Éteint : aucun arrondissement cerné ou allumé, les vingt noms écrits, aucun style en ligne.
    expect(bloc, p.chemin).not.toMatch(/reperage__ici|class="allume"|plan__demo|\sstyle=/);
    expect(bloc.match(/<text x="\d+" y="\d+">[^<]+<\/text>/g), p.chemin).toHaveLength(20);
    expect([...bloc.matchAll(/<text x="\d+" y="\d+">([^<]+)<\/text>/g)].map((m) => m[1]), p.chemin).toEqual(['1er', ...Array.from({ length: 19 }, (_, i) => `${i + 2}e`)]);
    // Le dessin se tait pour les lecteurs d’écran : la légende dit tout ; la ligne « pas encore » n’est dite qu’une fois.
    expect(bloc, p.chemin).toMatch(/<svg viewBox="22 30 970 772" aria-hidden="true" focusable="false">/);
    expect(texteVisible(p.contenu).match(/Aucun bar ne l’annonce|Pas encore de bar/g), p.chemin).toHaveLength(1);
    expect(texteVisible(bloc), p.chemin).not.toMatch(/Dès qu’un bar annonce ce match, il s’affiche ici/);
    // Aucun ambre dans le dessin : l’ambre est pour l’action du visiteur, et le plan n’en est pas une.
    expect(/<figure class="reperage reperage--eteint">[\s\S]*?<\/figure>/.exec(bloc)[0], p.chemin).not.toMatch(/FFB13D|amber|ambre/i);
  }
});

test('un match que personne ne joue plus (reporté, annulé), une page en anglais, la semaine, un club : aucun plan éteint', async () => {
  const site = await fabriquer(chargerLeContenu(racine));
  for (const p of site.pages) {
    if (p.type === 'match' && !p.horsPlan) continue;
    expect(p.contenu, p.chemin).not.toContain('reperage--eteint');
  }
});

test('avec de vrais bars publiés : le plan éteint disparaît des matchs qu’ils annoncent', async () => {
  const site = await fabriquer(contenuDuScenario());
  const avecBars = site.pages.filter((p) => p.type === 'match' && p.barsNommes?.length);
  expect(avecBars.length).toBeGreaterThan(0);
  for (const p of avecBars) expect(p.contenu, p.chemin).not.toContain('reperage--eteint');
});

test('les noms des arrondissements se lisent : 4,5 contre 1 au moins sur le gris du plan', () => {
  const nom = /\.reperage__noms text\{[^}]*fill: (#[0-9A-Fa-f]{6})/.exec(css)?.[1];
  const fond = /\.reperage__paris path\{[^}]*fill: (#[0-9A-Fa-f]{6})/.exec(css)?.[1];
  expect(nom).toBeTruthy();
  expect(fond).toBeTruthy();
  expect(contraste(nom, fond)).toBeGreaterThanOrEqual(4.5);
  // Aucune couleur de marque : l’ambre est pour l’action.
  expect(css.match(/\.reperage--eteint[^{]*\{[^}]*\}|\.reperage__noms[^{]*\{[^}]*\}/g).join(' ')).not.toMatch(/FFB13D/i);
});

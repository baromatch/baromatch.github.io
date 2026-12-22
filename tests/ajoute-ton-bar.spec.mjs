// « Tu tiens un bar ? Proposer mon bar » : sur la page de chaque match qui se joue, le patron a son petit titre, à part des lignes du fan,
// et sa ligne, vers le formulaire de « Pour les bars », avec les mots de tout le site (le jury, 22 décembre 2026 : « Ajoute-le
// gratuitement » disait un geste immédiat, et gratuit pour toujours). Une ligne réglée du papier, une seule fois, après la liste d’attente
// du fan (à l’ordinateur, au pied de la page de gauche, sous le match) ; dessous, « Imprimer l’affiche de ce match », pour sa porte. Un match reporté ou annulé, qu’aucun
// bar ne diffusera à cette date, garde « Tu tiens un bar ? Proposer mon bar », et rien à imprimer ; « Ce soir », la semaine, les clubs
// et les compétitions ne parlent pas de « ce match ». Avec des bars publiés, les mêmes lignes, sous les bars.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { CAPTURE, contenuDuScenario, MAINTENANT_DE_LA_CAPTURE, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { insecables } from '../generateur/gabarits.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';

const LIGNE = insecables('<h3>Tu tiens un bar ?</h3>\n<ul class="sommaire">\n<li class="regarder-suite"><a href="/pour-les-bars.html#proposer">Proposer mon bar</a></li>');
const ANCIENNE = insecables('<li class="regarder-suite"><a href="/pour-les-bars.html#proposer"><small>Tu tiens un bar ?</small> Proposer mon bar</a></li>');
const IMPRIMER = insecables('<li class="regarder-suite"><button class="geste" type="button" data-imprimer>Imprimer l’affiche de ce match</button></li>');
const principal = (p) => p.contenu.split('<main')[1].split('</main>')[0];

let site;
test.beforeAll(async () => {
  test.setTimeout(120_000);
  // La capture enregistrée des listes publiques : aucun bar publié, les pages en ligne aujourd’hui.
  site = await construireEnMemoire({ source: `capture:${CAPTURE}`, maintenant: MAINTENANT_DE_LA_CAPTURE, racine, contenu: chargerLeContenu(racine) });
});

// Les matchs qui se jouent encore, ni reportés ni annulés, lus dans ce que le générateur sait de chaque page (une page de
// match qui se partage : à venir ou en cours ; horsPlan : reporté ou annulé), pas dans le bloc que le gabarit écrit.
const seJoue = (p) => p.type === 'match' && Boolean(p.partage) && !p.horsPlan;

test('chaque match qui se joue : la ligne et « Imprimer l’affiche », une fois, après « Baromatch cherche ses premiers bars » et la liste d’attente du fan', () => {
  const matchs = site.pages.filter(seJoue);
  expect(matchs.length).toBeGreaterThan(5);
  for (const p of matchs) {
    const corps = principal(p);
    expect(corps.split(LIGNE), p.chemin).toHaveLength(2);
    expect(corps.split(IMPRIMER), p.chemin).toHaveLength(2);
    expect(corps.indexOf('Baromatch cherche ses premiers bars'), p.chemin).toBeGreaterThan(-1);
    expect(corps.indexOf('Baromatch cherche ses premiers bars'), p.chemin).toBeLessThan(corps.indexOf('id="titre-attente"'));
    expect(corps.indexOf('id="titre-attente"'), p.chemin).toBeLessThan(corps.indexOf(LIGNE));
    expect(corps.indexOf(LIGNE), p.chemin).toBeLessThan(corps.indexOf(IMPRIMER));
    // Une fois : ni un second titre, ni « Proposer mon bar » en plus. Sous Paris éteint, juste après, l’invitation le dit autrement, en une
    // seule phrase.
    expect(corps.match(/Tu tiens un bar|Proposer mon bar/g), p.chemin).toEqual(['Tu tiens un bar', 'Proposer mon bar', 'Tu tiens un bar']);
    expect(corps.match(/Allume le tien\./g), p.chemin).toHaveLength(1);
    expect(corps.indexOf(IMPRIMER), p.chemin).toBeLessThan(corps.indexOf('Allume le tien.'));
  }
});

test('chaque page de match du site a la ligne, sauf un match reporté, annulé ou passé', () => {
  const pages = site.pages.filter((page) => page.type === 'match');
  expect(pages.filter(seJoue).length).toBeGreaterThan(0);
  for (const p of pages) {
    const corps = principal(p);
    const vivant = seJoue(p);
    expect(corps.includes(LIGNE), p.chemin).toBe(vivant);
    expect(corps.includes('data-imprimer'), p.chemin).toBe(vivant);
    // Reporté ou annulé : la ligne d’avant. Passé : la page renvoie vers le match suivant, sans rien pour les bars.
    if (!vivant && p.partage) expect(corps, p.chemin).toContain(ANCIENNE);
  }
});

test('un match reporté ou annulé garde « Tu tiens un bar ? Proposer mon bar », sans affiche à imprimer ; un match sans statut a la ligne', async () => {
  // Le scénario des tests, sans aucun bar publié : tel quel, puis deux de ses matchs reporté et annulé.
  const donnees = JSON.parse(readFileSync(SCENARIO, 'utf8'));
  const dossier = mkdtempSync(path.join(tmpdir(), 'ajoute-ton-bar-'));
  const fichier = path.join(dossier, 'listes.json');
  const fabriquer = (listes) => { writeFileSync(fichier, JSON.stringify(listes)); return construireEnMemoire({ source: `scenario:${fichier}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: chargerLeContenu(racine) }); };
  try {
    const avant = (await fabriquer(donnees)).pages.filter(seJoue);
    const [un, deux] = avant.map((p) => p.partage.match.ids[0]);
    const apres = await fabriquer({ ...donnees, matches: donnees.matches.map((m) => (m.id === un ? { ...m, status: 'POSTPONED' } : m.id === deux ? { ...m, status: 'CANCELLED' } : m)) });
    for (const [id, statut] of [[un, 'reporte'], [deux, 'annule']]) {
      const page = apres.pages.find((p) => p.type === 'match' && p.partage?.match.ids.includes(id));
      expect(page.partage.match.statut).toBe(statut);
      expect(principal(page), statut).toContain(ANCIENNE);
      expect(principal(page), statut).not.toMatch(/data-imprimer/);
      expect(principal(page), statut).not.toContain(LIGNE);
    }
    expect(avant.every((p) => principal(p).includes(LIGNE))).toBe(true);
    expect(apres.pages.filter(seJoue)).toHaveLength(avant.length - 2);
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
});

test('« Ce soir », la semaine, les clubs et les compétitions ne disent pas « ce match »', () => {
  const autres = site.pages.filter((p) => ['ce-soir', 'semaine', 'club', 'competition'].includes(p.type));
  expect(autres.map((p) => p.type)).toEqual(expect.arrayContaining(['ce-soir', 'semaine', 'club', 'competition']));
  for (const p of autres) expect(p.contenu, p.chemin).not.toMatch(/Ton bar diffuse ce match|Imprimer l’affiche de ce match/);
  // Partout, les mêmes mots pour le même geste.
  for (const p of site.pages) expect(p.contenu, p.chemin).not.toMatch(/Ajoute-le gratuitement/);
});

test('avec des bars publiés : la ligne et l’affiche à imprimer, une fois, après les bars', async () => {
  const avecBars = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
  const pages = avecBars.pages.filter((p) => seJoue(p) && p.barsNommes?.length);
  expect(pages.length).toBeGreaterThan(0);
  for (const p of pages) {
    const corps = principal(p);
    expect(corps.split(LIGNE), p.chemin).toHaveLength(2);
    expect(corps.split(IMPRIMER), p.chemin).toHaveLength(2);
    expect(corps.lastIndexOf('regarder-carte__nom'), p.chemin).toBeLessThan(corps.indexOf(LIGNE));
  }
});

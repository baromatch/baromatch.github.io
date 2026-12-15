// « Ton bar diffuse ce match ? Ajoute-le gratuitement » : sur la page de chaque match qui se joue, la question au patron
// qui cherche son match, vers le haut de « Pour les bars » (ce que Baromatch fait pour lui, gratuit, sans engagement,
// puis « Proposer mon bar »). Aucun bar n’est publié aujourd’hui : chaque page de match passe par le bloc « Pas encore de
// bar » (enAttenteDesBars), où elle est une ligne, une seule fois, juste sous « Baromatch cherche ses premiers bars ». Un
// match reporté ou annulé, qu’aucun bar ne diffusera à cette date, garde « Tu tiens un bar ? Proposer mon bar » ; « Ce
// soir », la semaine, les clubs et les compétitions ne parlent pas de « ce match ». Avec des bars publiés, la carte de
// verre (tuTiensUnBar, ceMatch) dit la même chose ; la page d’un match l’appellera (generateur/pages.mjs).
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { CAPTURE, MAINTENANT_DE_LA_CAPTURE } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { AJOUTE_TON_BAR, ajouteTonBar, enAttenteDesBars, insecables, tuTiensUnBar } from '../generateur/gabarits.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';

const LIGNE = insecables('<p class="regarder-premiers__bars"><strong>Ton bar diffuse ce match ?</strong> <a href="/pour-les-bars.html">Ajoute-le gratuitement</a></p>');
const ANCIENNE = insecables('<p class="regarder-premiers__bars"><strong>Tu tiens un bar ?</strong> <a href="/pour-les-bars.html#proposer">Proposer mon bar</a></p>');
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

test('chaque match qui se joue : la ligne, une fois, sous « Baromatch cherche ses premiers bars », avant la liste d’attente', () => {
  const matchs = site.pages.filter(seJoue);
  expect(matchs.length).toBeGreaterThan(5);
  for (const p of matchs) {
    const corps = principal(p);
    expect(corps.split(LIGNE), p.chemin).toHaveLength(2);
    expect(corps.indexOf('<p>Baromatch cherche ses premiers bars'), p.chemin).toBeLessThan(corps.indexOf(LIGNE));
    expect(corps.indexOf(LIGNE), p.chemin).toBeLessThan(corps.indexOf('id="titre-attente"'));
    expect(corps, p.chemin).not.toContain('Tu tiens un bar');
  }
});

test('chaque page de match du site a la ligne, sauf un match reporté, annulé ou passé', () => {
  const pages = site.pages.filter((page) => page.type === 'match');
  expect(pages.filter(seJoue).length).toBeGreaterThan(0);
  for (const p of pages) {
    const corps = principal(p);
    const vivant = seJoue(p);
    expect(corps.includes(LIGNE), p.chemin).toBe(vivant);
    // Reporté ou annulé : la ligne d’avant. Passé : la page renvoie vers le match suivant, sans bloc des bars.
    if (!vivant && corps.includes('regarder-premiers')) expect(corps, p.chemin).toContain(ANCIENNE);
  }
});

// La capture n’a ni match reporté ni match annulé : le bloc se lit ici avec un match de la capture, tel quel puis avec
// chaque statut.
test('un match reporté ou annulé garde « Tu tiens un bar ? Proposer mon bar » ; un match sans statut a la ligne', () => {
  const contenu = chargerLeContenu(racine);
  const marque = JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8'));
  const page = site.pages.find(seJoue);
  const match = page.partage.match;
  const bloc = (m) => insecables(enAttenteDesBars(marque, contenu.textes, { match: m, bars: [] }));
  expect(bloc(match)).toContain(LIGNE);
  for (const statut of ['reporte', 'annule']) {
    expect(contenu.textes.match[statut], statut).toBeTruthy();
    expect(bloc({ ...match, statut }), statut).toContain(ANCIENNE);
    expect(bloc({ ...match, statut }), statut).not.toContain('Ton bar diffuse ce match');
  }
});

test('« Ce soir », la semaine, les clubs et les compétitions ne disent pas « ce match »', () => {
  const autres = site.pages.filter((p) => ['ce-soir', 'semaine', 'club', 'competition'].includes(p.type));
  expect(autres.map((p) => p.type)).toEqual(expect.arrayContaining(['ce-soir', 'semaine', 'club', 'competition']));
  for (const p of autres) expect(p.contenu, p.chemin).not.toContain('Ton bar diffuse ce match');
});

test('la ligne et la carte de verre mènent au haut de « Pour les bars » ; sans ceMatch, la carte d’avant ne change pas', () => {
  const { textes } = chargerLeContenu(racine);
  expect(AJOUTE_TON_BAR).toBe('/pour-les-bars.html');
  expect(insecables(ajouteTonBar(textes))).toBe(insecables('<strong>Ton bar diffuse ce match ?</strong> <a href="/pour-les-bars.html">Ajoute-le gratuitement</a>'));
  expect(insecables(tuTiensUnBar(textes, { ceMatch: true }))).toBe(insecables(`<div class="regarder-bars-pro">
    <p><strong>Ton bar diffuse ce match ?</strong> Baromatch cherche ses premiers bars à Paris.</p>
    <a class="regarder-bars-pro__bouton" href="/pour-les-bars.html">Ajoute-le gratuitement</a>
  </div>`));
  expect(insecables(tuTiensUnBar(textes))).toBe(insecables(`<div class="regarder-bars-pro">
    <p><strong>Tu tiens un bar ?</strong> Baromatch cherche ses premiers bars à Paris.</p>
    <a class="regarder-bars-pro__bouton" href="/pour-les-bars.html#proposer">Proposer mon bar</a>
  </div>`));
});

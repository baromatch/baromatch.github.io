// L’ordre des matchs, écrit une seule fois (generateur/ordre.mjs) : le premier coup d’envoi d’abord ; à la même heure, le match du club le plus
// suivi ; l’alphabet en dernier, pour que deux passages écrivent la même page. Le soir du 30 décembre 2026, à 20:30, l’alphabet mettait
// Coventry – Brentford devant Fulham – Arsenal, et la page d’un quartier ne parlait que du premier.
// - la règle, sur des matchs inventés : une liste, et le match qu’une page met en avant ;
// - aucun autre fichier du générateur n’a la sienne ;
// - une vraie semaine : sur chaque page qui nomme les deux, le match d’un club suivi passe devant l’autre.
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { blocDeLaSemaine } from '../generateur/accueil.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { dansLOrdre, dansLOrdreDe, enTete, rangDeSuivi } from '../generateur/ordre.mjs';
import { chargerLeQr } from '../generateur/qr.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';

const match = (domicile, exterieur, heure = '20:00') => ({ domicile: { cle: domicile }, exterieur: { cle: exterieur }, debut: Date.parse(`2026-11-04T${heure}:00Z`), slug: `${domicile}-${exterieur}-2026-11-04` });
const INCONNU = rangDeSuivi(match('aaa', 'zzz'));
const adresses = (matchs, ordre) => matchs.toSorted(ordre).map((m) => m.slug.replace('-2026-11-04', ''));
// La même liste, donnée dans plusieurs sens : l’ordre ne dépend jamais de celui des données.
const dansTousLesSens = (matchs, ordre) => {
  const [premier, ...autres] = [matchs, matchs.toReversed(), [...matchs.slice(2), ...matchs.slice(0, 2)]].map((liste) => adresses(liste, ordre));
  for (const autre of autres) expect(autre).toEqual(premier);
  return premier;
};

test('une liste : l’heure d’abord, puis le club le plus suivi, puis l’alphabet', () => {
  const soir = [match('aaa', 'bbb'), match('bbb', 'aaa'), match('yyy', 'arsenal'), match('aston-villa', 'real-madrid'), match('zzz', 'om'), match('www', 'paris-fc'), match('zzz', 'psg'), match('zzz', 'aaa', '18:00')];
  // Un club de Paris, puis la France, puis l’étranger, puis tous les autres.
  expect(dansTousLesSens(soir, dansLOrdre)).toEqual(['zzz-aaa', 'zzz-psg', 'www-paris-fc', 'zzz-om', 'aston-villa-real-madrid', 'yyy-arsenal', 'aaa-bbb', 'bbb-aaa']);
  // Une page faite pour un autre lecteur met les siens devant, à la même heure ; après eux, la liste du site, jamais l’alphabet.
  expect(dansTousLesSens(soir, dansLOrdreDe(['arsenal', 'paris-fc']))).toEqual(['zzz-aaa', 'yyy-arsenal', 'www-paris-fc', 'zzz-psg', 'zzz-om', 'aston-villa-real-madrid', 'aaa-bbb', 'bbb-aaa']);
});

test('le match mis en avant : un club suivi en France, sinon un club suivi d’ailleurs, sinon le premier coup d’envoi', () => {
  const [petit, tard, loin, om, psg] = [match('aaa', 'bbb', '17:00'), match('bbb', 'ccc', '21:00'), match('yyy', 'arsenal', '20:30'), match('om', 'zzz', '20:00'), match('zzz', 'psg', '21:00')];
  expect(dansTousLesSens([petit, tard], enTete)[0]).toBe('aaa-bbb');
  expect(dansTousLesSens([petit, tard, loin], enTete)[0], 'une petite affiche de 18 h ne passe pas devant').toBe('yyy-arsenal');
  expect(dansTousLesSens([petit, tard, loin, om], enTete)[0]).toBe('om-zzz');
  expect(dansTousLesSens([petit, tard, loin, om, psg], enTete)[0]).toBe('zzz-psg');
  // Deux clubs suivis d’ailleurs : le premier coup d’envoi, pas le plus suivi des deux.
  expect(dansTousLesSens([match('aaa', 'real-madrid', '21:00'), match('zzz', 'rome', '18:30')], enTete)[0]).toBe('zzz-rome');
});

test('aucun autre fichier du générateur ne range des matchs par leur adresse', () => {
  const dossier = path.join(racine, 'generateur');
  const parLAdresse = readdirSync(dossier).filter((f) => f.endsWith('.mjs') && /slug\.localeCompare|slug [<>] /.test(readFileSync(path.join(dossier, f), 'utf8'))).sort();
  // partage.mjs : l’image d’un lien partagé choisit trois matchs, d’abord ceux où jouent deux clubs suivis.
  expect(parLAdresse).toEqual(['ordre.mjs', 'partage.mjs']);
});

test('une vraie semaine : à la même heure, le match d’un club suivi passe devant l’autre, sur chaque page qui les nomme', async () => {
  test.setTimeout(120_000);
  const maintenant = Date.parse('2026-12-30T08:00:00Z');
  const { qr, raison } = chargerLeQr();
  expect(raison, 'les affiches à imprimer ont besoin de l’encodeur').toBeFalsy();
  const contenu = chargerLeContenu(racine);
  const site = await construireEnMemoire({ source: `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`, maintenant, racine, contenu, qr });
  const aVenir = site.donnees.matchs.filter((m) => m.debut > maintenant);
  // Les paires où l’alphabet dirait le contraire : même heure, le club suivi dans le match dont l’adresse vient après.
  const paires = aVenir.flatMap((a) => aVenir.filter((b) => a.debut === b.debut && a.slug < b.slug && rangDeSuivi(a) === INCONNU && rangDeSuivi(b) < INCONNU).map((b) => [a, b]));
  expect(paires.map(([a, b]) => `${a.slug} ${b.slug}`)).toContain('coventry-city-brentford-2026-12-30 fulham-arsenal-2026-12-30');
  const accueil = { type: 'accueil', chemin: '/', contenu: `<main>${blocDeLaSemaine({ donnees: site.donnees, textes: contenu.textes, maintenant })}</main>` };
  const vues = {};
  for (const p of [accueil, ...site.pages]) {
    // Ce que la page dit, dans l’ordre où elle le dit ; un lien vers un match compte à sa place, même quand il ne porte qu’une image.
    const corps = (p.contenu.split('<main')[1]?.split('</main>')[0] ?? p.contenu).replaceAll('\u00a0', ' ').replace(/<[^>]*href="\/matchs\/([^"/]+)\/"[^>]*>/g, ' vers:$1 ').replace(/<[^>]+>/g, ' ');
    const place = (m) => Math.min(...[`vers:${m.slug} `, `${m.domicile.court} – ${m.exterieur.court}`].map((mots) => corps.indexOf(mots)).filter((i) => i >= 0));
    // Une page sur l’un des deux matchs, ou sur l’un de ses clubs, parle d’abord du sien.
    const leSien = (m) => p.chemin.includes(m.slug) || [m.domicile, m.exterieur].some((club) => p.chemin.includes(`/club/${club.cle}/`));
    for (const [a, b] of paires.filter((deux) => !deux.some(leSien))) {
      const [avant, apres] = [place(b), place(a)];
      if (!Number.isFinite(avant) || !Number.isFinite(apres)) continue;
      expect(avant, `${p.chemin} : ${b.slug} passe devant ${a.slug}`).toBeLessThan(apres);
      (vues[p.type] ??= new Set()).add(p.chemin);
    }
  }
  // Les sortes de pages vraiment lues : la semaine, « Ce soir », un match, un club, une compétition, l’affiche à imprimer.
  expect(Object.keys(vues)).toEqual(expect.arrayContaining(['semaine', 'ce-soir', 'match', 'club', 'competition', 'affiche']));
});

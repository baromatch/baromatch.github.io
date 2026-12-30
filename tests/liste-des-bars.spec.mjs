// La liste des bars publiés (generateur/bars-publies.json), prouvée sur les fichiers qu’un passage écrit : pages, images de partage, badges,
// agendas, plan du site et etat.json. Vide, comme aujourd’hui, aucun fichier ne compte un bar, n’allume rien ni ne porte une page de bar. Et
// un bar qui n’y est pas n’apparaît nulle part, même quand tous les autres y sont : l’essai est rejoué pour chacun des bars du scénario.
// Chaque recherche est aussi faite là où elle doit trouver : une recherche qui ne trouve jamais rien ne prouverait rien.
import { test, expect } from '@playwright/test';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { contenuDuScenario, MAINTENANT_DU_SCENARIO, PUBLIES_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { construire } from '../generateur/construire.mjs';

// Les cinq bars du scénario qu’une liste peut publier (les autres sont des bars de démo ou d’essai : jamais écrits, même dans la liste).
const BARS = JSON.parse(readFileSync(SCENARIO, 'utf8')).bars.filter((b) => ['b-zinc', 'b-comptoir', 'b-gones', 'b-coin', 'b-rennes'].includes(b.id));

// Une image n’a pas de mots à chercher, son dessin en a : ce rendu écrit le dessin lui-même à la place de l’image.
const enMots = (dessin) => Buffer.from(typeof dessin === 'string' ? dessin : JSON.stringify(dessin));
const RENDU = { signature: 'le dessin lui-même', rendre: enMots, imprimer: enMots };

// Un passage dans un dossier vide, puis tout ce qu’il a écrit : { chemin : texte }.
const ecrire = async (publies) => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'liste-des-bars-'));
  try {
    await construire({ source: `scenario:${SCENARIO}`, sortie: dossier, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: { ...contenuDuScenario(), publies }, rendu: RENDU });
    const fichiers = readdirSync(dossier, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name));
    return Object.fromEntries(fichiers.map((f) => [path.relative(dossier, f), readFileSync(f, 'utf8')]));
  } finally { rmSync(dossier, { recursive: true, force: true }); }
};

// Le même mot, quelle que soit la façon de l’écrire : balises au milieu, entités, adresse encodée, accents, capitales, espaces insécables.
const sansDetour = (texte) => texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']|&#39;|&#x27;|&rsquo;/g, '’').replace(/&nbsp;|\s+/g, ' ');
const decode = (texte) => texte.replace(/(?:%[0-9A-F]{2})+/gi, (code) => { try { return decodeURIComponent(code); } catch { return code; } });
const lisible = (texte) => [texte, decode(texte), texte.replace(/<[^>]*>/g, ' ')].map(sansDetour).join('\n');
const ouParait = (site, mot) => Object.entries(site).filter(([, texte]) => lisible(texte).includes(sansDetour(mot))).map(([chemin]) => chemin);

// Ce qui désigne un bar sans son nom : un compte (« 1 bar du 11e diffuse… », « 2 bars in Paris »), un doigt pointé (« Ce bar le diffuse »).
const COMPTE = /(?:\d|\b(?:un seul|deux|trois|one|two|three)) bars?\b|\b(?:ces? bars?|this bar|these bars)\b/;
const LUMIERE = /class="[^"]*(?:allumee?|lueurs)[^"]*"/;
const quiDit = (site, motif) => Object.entries(site).filter(([, texte]) => motif.test(lisible(texte))).map(([chemin]) => chemin);
const pagesDeBar = (site) => {
  const etat = Object.entries(JSON.parse(site['regarder-le-match/etat.json']).pages);
  return [
    ...Object.keys(site).filter((chemin) => chemin.startsWith('bar/')),
    ...etat.filter(([chemin, p]) => chemin.startsWith('/bar/') || ['bar', 'badge'].includes(p.type) || p.bars?.length).map(([chemin]) => `etat.json : ${chemin}`),
    ...Object.entries(site).filter(([, texte]) => /baromatch\.fr\/bar\/|["(]\/bar\//.test(texte)).map(([chemin]) => `${chemin} mène à une page de bar`),
  ];
};
const SORTES = ['sitemap.xml', 'index.html', 'matchs/psg-barca-2026-10-24/index.html', 'matchs/psg-barca-2026-10-24/partage.jpg', 'matchs/affiche/story.png', 'agenda/psg.ics',
  'regarder-le-match/paris/11e/index.html', 'en/matches/psg-barca-2026-10-24/index.html'];

test('la liste vide : aucun fichier écrit ne compte un bar, n’allume rien ni ne porte une page de bar ; avec les cinq bars, chacun de ces signes se voit', async () => {
  const [vide, pleine] = [await ecrire([]), await ecrire(PUBLIES_DU_SCENARIO)];
  for (const site of [vide, pleine]) expect(Object.keys(site)).toEqual(expect.arrayContaining(SORTES));
  expect({ compte: quiDit(vide, COMPTE), allume: quiDit(vide, LUMIERE), pagesDeBar: pagesDeBar(vide) }).toEqual({ compte: [], allume: [], pagesDeBar: [] });
  for (const b of BARS) for (const mot of [b.name, b.address.split(',')[0], b.id]) expect(ouParait(vide, mot), mot).toEqual([]);

  // Les mêmes recherches, là où elles doivent trouver : la page du match, son image, son agenda, l’accueil, l’arrondissement et l’anglais.
  expect(quiDit(pleine, COMPTE)).toEqual(expect.arrayContaining(SORTES.filter((f) => !/sitemap|story/.test(f))));
  expect(quiDit(pleine, LUMIERE)).toEqual(expect.arrayContaining(['matchs/psg-barca-2026-10-24/index.html', 'regarder-le-match/paris/index.html', 'regarder-le-match/paris/11e/index.html']));
  expect(pagesDeBar(pleine).length).toBeGreaterThan(20);
});

for (const bar of BARS) {
  test(`tous les bars dans la liste, sauf « ${bar.name} » : ni son nom, ni sa rue, ni son identifiant, ni sa page, dans aucun fichier écrit`, async () => {
    const [sansLui, avecLui] = [await ecrire(PUBLIES_DU_SCENARIO.filter((id) => id !== bar.id)), await ecrire(PUBLIES_DU_SCENARIO)];
    const rue = bar.address.split(',')[0];
    // Son adresse de page part de son nom : « /bar/le-zinc-des-amis- ». Les identifiants de ses soirées : « n-zinc- ».
    const page = `/bar/${sansDetour(bar.name).replace(/[^a-z0-9]+/g, '-')}-`;
    for (const mot of [bar.name, rue, rue.replace(/^\d+ /, ''), `"${bar.id}"`, page]) {
      expect(ouParait(avecLui, mot).length, `${mot}, quand il est dans la liste`).toBeGreaterThan(0);
      expect(ouParait(sansLui, mot), `${mot}, quand il n’y est pas`).toEqual([]);
    }
    expect(ouParait(sansLui, bar.id)).toEqual([]);
    for (const autre of BARS.filter((b) => b !== bar)) expect(ouParait(sansLui, autre.name).length, autre.name).toBeGreaterThan(0);
  });
}

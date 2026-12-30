// Deux pages de match trop pareilles. Un même bar passe plusieurs matchs : son nom, son métro, sa rue, ce qu’il propose et le formulaire
// reviennent d’une page à l’autre, et deux pages qui disent la même chose n’en valent qu’une pour Google. La limite est celle de tout le
// site : 60 % de suites de cinq mots en commun (tests/referencement.spec.mjs). De deux pages de match qui la passent, celle du match le plus
// proche s’ouvre ; l’autre se lit, se partage, et reste en noindex, hors du plan du site : elle s’ouvre quand la première est jouée, ou dès
// que les deux se distinguent (d’autres matchs connus pour ces clubs, un autre bar).
// Avec un mois de matchs connus, aucune paire n’y arrive (57 % au plus, mesuré le 30 décembre 2026 sur les vrais matchs, un seul bar qui dit
// tout de lui). C’est un garde-fou : pour les jours où la liste des matchs se vide, et les soirs où un bar en passe plusieurs à la même heure.
import { texteVisible } from './controle.mjs';
import { ligneDesRobots } from './gabarits.mjs';

export const RESSEMBLANCE_MAX = 0.6;

// Le corps d’une page (<main>), sans l’en-tête ni le pied, les mêmes partout.
export const suitesDeCinqMots = (contenu) => {
  const mots = texteVisible(`<body>${contenu.split('<main')[1].split('</main>')[0]}`).toLowerCase().split(/\s+/);
  return new Set(mots.slice(0, -4).map((_, i) => mots.slice(i, i + 5).join(' ')));
};
// La part de ce que deux pages ont en commun, sur tout ce qu’elles disent à elles deux.
export const ressemblance = (a, b) => {
  const communes = [...a].filter((suite) => b.has(suite)).length;
  return communes / (a.size + b.size - communes);
};

// pages : toutes celles du passage, avant leur contrôle ; une page fermée ici l’est aussi pour l’état et le plan du site, qui lisent
// « indexable ». Rend ce que le journal doit dire.
export const fermerLesJumelles = (pages) => {
  const ouvertes = [];
  const messages = [];
  const deMatch = pages.filter((p) => p.type === 'match' && p.indexable).sort((a, b) => a.date.localeCompare(b.date) || a.chemin.localeCompare(b.chemin));
  for (const p of deMatch) {
    const suites = suitesDeCinqMots(p.contenu);
    const jumelle = ouvertes.find((autre) => ressemblance(autre.suites, suites) >= RESSEMBLANCE_MAX);
    if (jumelle) {
      p.indexable = false;
      p.contenu = p.contenu.replace(ligneDesRobots(true), ligneDesRobots(false));
      messages.push(`Page gardée hors de Google : ${p.chemin} dit presque la même chose que ${jumelle.chemin}`);
    } else ouvertes.push({ chemin: p.chemin, suites });
  }
  return messages;
};

// L’horloge simulée de la page, arrêtée à un instant donné, avant la navigation : seuls runFor et fastForward la font
// avancer ensuite. Elle s’installe une minute avant cet instant, puis s’arrête dessus. Installée une seconde avant
// seulement, elle avançait en temps réel sur la page vide d’avant la navigation : sur une machine chargée, plus d’une
// seconde passait entre install et pauseAt, et pauseAt échouait (« Cannot fast-forward to the past »). La page vide
// n’a aucun minuteur : cette minute d’avance ne déclenche rien, et la page ouverte ensuite part bien de l’instant donné.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './environnement.mjs';

const MARGE_MS = 60_000;

export const arreterLHorloge = async (page, instant) => {
  await page.clock.install({ time: instant - MARGE_MS });
  await page.clock.pauseAt(instant);
};

// Le jour de l’accueil : celui de la première colonne de la semaine dessinée (.sept__jour, data-jour), que le générateur
// écrit dans le bloc « Les matchs de la semaine » à chaque passage, même quand aucun match n’est annoncé. Un test qui lit
// l’accueil tel qu’il est se place ce jour-là (11 h UTC), avant d’ouvrir la page : lue plus tard, main.js efface les jours
// passés, puis, une semaine après, la barre et ses cartes ; le test ne lirait plus ce qu’il vise, et tomberait seul un jour,
// sans que rien n’ait changé. Les minuteurs tournent comme d’habitude (setFixedTime). Sans ce jour, une erreur : jamais
// une horloge qui reste à l’heure réelle sans le dire (c’est ce qui est arrivé quand l’ancien repère data-aujourdhui a
// disparu de l’accueil).
const JOUR = /class="sept__jour[^"]*" data-jour="(\d{4}-\d{2}-\d{2})"/;
export const jourDeLAccueil = (html) => {
  const jour = JOUR.exec(html)?.[1];
  if (!jour) throw new Error('l’accueil ne porte aucun jour (.sept__jour[data-jour]) : l’horloge des tests ne sait pas où se placer');
  return jour;
};
// Par défaut, l’index.html du dépôt ; une autre page (un accueil fixe, tests/outils/accueils-fixes.mjs) s’il est donné.
export const auJourDeLAccueil = async (page, html = readFileSync(path.join(racine, 'index.html'), 'utf8')) => {
  await page.clock.setFixedTime(new Date(`${jourDeLAccueil(html)}T11:00:00Z`));
};

// La page d’un match en anglais : « Add to calendar » (le même fichier match.ics que sa jumelle en français), le
// nombre de bars dit à l’anglaise (« 1 bar in Paris », jamais « 1 Paris bar ») ; sous la liste d’attente, l’essentiel
// de la confidentialité en anglais (qui, pourquoi, quoi, Formspree aux États-Unis, combien de temps, tes droits et
// l’adresse de la page Confidentialité), en HTML seul.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { contenuDuScenario, MAINTENANT_DU_SCENARIO, SCENARIO } from './outils/site-genere.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';

let site;
const pageDe = (chemin) => site.pages.find((p) => p.chemin === chemin);
test.beforeAll(async () => {
  site = await construireEnMemoire({ source: `scenario:${SCENARIO}`, maintenant: MAINTENANT_DU_SCENARIO, racine, contenu: contenuDuScenario() });
});

test('« Add to calendar (in French) » : le même fichier que la page en français, et le lien le dit, pour un match à venir', () => {
  const bouton = '<a class="regarder-agenda__bouton" href="/matchs/psg-barca-2026-10-24/match.ics" type="text/calendar">Add to calendar (in French)</a>';
  expect(pageDe('/en/matches/psg-barca-2026-10-24/').contenu).toContain(bouton);
  expect(pageDe('/matchs/psg-barca-2026-10-24/').contenu).toContain('href="/matchs/psg-barca-2026-10-24/match.ics"');
  expect(pageDe('/en/matches/le-havre-psg-2026-10-30/').contenu).toContain('href="/matchs/le-havre-psg-2026-10-30/match.ics" type="text/calendar">Add to calendar (in French)</a>');
});

test('le nombre de bars à l’anglaise : « 2 bars in Paris », « 1 bar in Paris »', () => {
  const avecDeux = pageDe('/en/matches/psg-barca-2026-10-24/').contenu;
  expect(avecDeux).toContain('<p class="regarder-compte">2 bars in Paris</p>');
  expect(pageDe('/en/matches/le-havre-psg-2026-10-30/').contenu).toContain('<p class="regarder-compte">1 bar in Paris</p>');
  for (const p of site.pages.filter((x) => x.langue === 'en')) expect(p.contenu, p.chemin).not.toMatch(/\d Paris bars?\b/);
});

test('sous la liste d’attente en anglais : chez qui part l’inscription, puis, dans un pli, qui, pourquoi, quoi, combien de temps, tes droits, le contact', () => {
  const confidentialite = readFileSync(path.join(racine, 'confidentialite.html'), 'utf8');
  const contact = confidentialite.split('id="liste-attente"')[1].match(/mailto:([^"]+)"/)[1];
  const lire = (html) => html.replace(/<[^>]+>/g, '').replace(/[\s ]+/g, ' ');
  for (const chemin of ['/en/', '/en/premier-league/', '/en/matches/psg-barca-2026-10-24/']) {
    const html = pageDe(chemin).contenu;
    // Sans rien ouvrir : quand on écrit, où lire ce qu’on garde, et Formspree, aux États-Unis, dit au lecteur d’écran sur le bouton.
    const formulaire = html.match(/<form class="attente"[\s\S]*?<\/form>/)[0];
    expect(lire(formulaire), chemin).toContain('We’ll only email you when Baromatch opens in Paris, and about early tests.');
    expect(formulaire, chemin).toContain('href="/confidentialite.html#liste-attente" hreflang="fr"');
    expect(formulaire, chemin).toContain('<button class="attente__bouton" type="submit" aria-describedby="attente-envoi">Notify me</button>');
    expect(formulaire, chemin).toContain('<p class="attente__envoi" id="attente-envoi">Sign-ups go through Formspree, our provider in the USA, which then shows its own confirmation page.</p>');
    // Le pli, juste après : un titre qui dit ce qu’il contient, et l’essentiel, en anglais.
    const plis = [...html.split('</form>')[1].matchAll(/<details class="question attente__vie-privee">\n<summary>([^<]+)<\/summary>\n(<ul>[\s\S]*?<\/ul>)\n<\/details>/g)];
    expect(plis, chemin).toHaveLength(1);
    const [, titre, bloc] = plis[0];
    expect(titre, chemin).toBe('Your data and your rights');
    for (const attendu of ['Who: Baromatch', 'Why: to email you when the app opens in Paris', 'What: your email address', 'On what basis: your consent', 'Formspree', 'USA', 'until the app launches in Paris, then 12 months at most', 'Your rights: to see, correct or delete your data', 'CNIL', contact]) {
      expect(lire(bloc), `${chemin} : ${attendu}`).toContain(attendu);
    }
    expect(bloc).toContain(`href="mailto:${contact}"`);
  }
});

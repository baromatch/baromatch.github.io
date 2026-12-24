// Les phrases du site corrigées le 22 décembre 2026 : ce que disent les pages légales de l’appli d’aujourd’hui, la ligne
// des insignes (« Baromatch n’est lié à aucun club »), et une promesse qui ne dit plus « te trouvera ».
import { test, expect } from '@playwright/test';

const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();
const texteDe = async (page, chemin) => {
  await page.goto(chemin);
  return normaliser(await page.locator('main').innerText());
};

test('la page Confidentialité : l’âge, la mi-temps partie, les places annulées, l’ordre des bars, les signalements', async ({ page }) => {
  const texte = await texteDe(page, '/confidentialite.html');
  expect(texte).toContain('tu coches la case quand elle sert, pour recevoir ton code de connexion ou pour voir l’offre d’un bar.');
  expect(texte).not.toContain('tu coches la case au premier écran');
  expect(texte).not.toMatch(/mi-temps/);
  expect(texte).toContain('te prévenir si le bar en annule une, la rouvre, ou quitte Baromatch : le contrat.');
  expect(texte).toContain('Ta place : si le bar annule sa soirée ou quitte Baromatch, une notification te dit que ta place est annulée. S’il rouvre la soirée, une autre te dit que ta place est de nouveau gardée, sauf si tu en as pris une autre entre-temps');
  expect(texte).toContain('Sur iPhone, une notification te le dit aussi, sauf si tu as coupé « Ce que j’ai demandé » dans Réglages.');
  expect(texte).toContain('Te proposer un bar pour ce soir : d’après les bars que tu suis, ceux où tu es déjà venu, la distance et le son du match. Ce calcul se fait sur ton téléphone. Le contrat.');
  expect(texte).toContain('tes signalements restent, avec la raison choisie, rattachés à ton compte');
  expect(texte).not.toContain('sans leur raison');
  expect(texte).toContain('sont effacés de tes traces de sécurité. Elles peuvent garder le jour où tu as dit avoir 18 ans ou plus.');
  await expect(page.locator('.document__date')).toHaveText('Mise à jour le 23 décembre 2026');
});

test('les conditions d’utilisation : accepter à la connexion, garder une place, l’ordre des bars', async ({ page }) => {
  const texte = await texteDe(page, '/cgu.html');
  expect(texte).toContain('En te connectant, tu les acceptes.');
  expect(texte).not.toContain('En entrant dans l’appli');
  expect(texte).toContain('dis combien vous êtes, de 1 à 8, puis garde le doigt appuyé jusqu’au bout, ou touche « Garder sans maintenir » et confirme. Si tu lâches avant la fin, rien n’est gardé.');
  expect(texte).not.toContain('Réserver sans maintenir');
  expect(texte).toContain('L’ordre des bars. L’écran « Ce soir » te propose d’abord un bar où tu peux garder une place.');
  expect(texte).toContain('Aucun bar ne paie pour passer devant un autre.');
  // Les quatre heures que le bar peut choisir (24 décembre 2026) : 30 minutes avant le match, c'est la plus tôt.
  expect(texte).toContain('Le bar choisit jusqu’à quand ta place est gardée : 30 minutes avant le coup d’envoi, au coup d’envoi, 15 ou 30 minutes après. S’il ne choisit rien, c’est 30 minutes après.');
  expect(texte).not.toContain('sauf si le bar a choisi moins');
  await expect(page.locator('.document__date')).toHaveText('Mise à jour le 24 décembre 2026');
});

// La relecture du 22 décembre au soir : chaque phrase comparée au code en ligne. Ce que les pages disaient de travers, et qui
// ne doit pas revenir.
test('ce que le bar, la tablée et le lien voient : la même chose dans les règles et dans la page Confidentialité', async ({ page }) => {
  const regles = await texteDe(page, '/cgu.html');
  const donnees = await texteDe(page, '/confidentialite.html');
  expect(regles).toContain('le bar la voit, et toute personne qui a le lien de ta tablée aussi.');
  expect(donnees).toContain('Chaque pote qui la rejoint a sa propre place : le bar voit aussi son pseudo, parmi les places du soir.');
  // Le camp peut partir sans un mot du fan : les deux pages le disent.
  expect(regles).toContain('Si tu ne dis rien, l’appli peut en enregistrer un pour toi : celui de ton club préféré s’il joue, sinon « Juste le match »');
  expect(donnees).toContain('Si tu ne dis rien et que ton club préféré joue, l’appli enregistre son camp avec ta place.');
  expect(donnees).not.toMatch(/n’est enregistré que si tu le dis|ton camp si tu l’as dit/);
  // La personne qui gère Baromatch peut lire les réservations : dit dans « Qui voit quoi ».
  await expect(page.locator('#qui-voit-quoi + ul')).toContainText('La personne qui gère Baromatch peut lire les réservations des bars (chaque lecture laisse une trace)');
});

test('la position : jamais envoyée à Baromatch, et le fond de carte qui voit la zone, dit dès « En bref »', async ({ page }) => {
  const texte = await texteDe(page, '/confidentialite.html');
  expect(texte).toContain('Ta position n’est pas envoyée à Baromatch. Si tu l’autorises, CARTO, qui fournit le fond de carte, peut voir la zone où tu es.');
  expect(texte).not.toContain('Ta position reste sur ton téléphone.');
});

test('ce qui reste après une déconnexion et après un compte supprimé : les mêmes faits sur les deux pages', async ({ page }) => {
  const donnees = await texteDe(page, '/confidentialite.html');
  const supprimer = await texteDe(page, '/supprimer-mon-compte.html');
  expect(donnees).toContain('Les arrivées validées avec ce téléphone aussi (le bar, le match, l’heure et l’identifiant de ton compte)');
  expect(donnees).toContain('Tes places, ta tablée, ton numéro de pass et tes arrivées : tant que ton compte existe, puis gardés sans ton nom pour les totaux des bars, sans durée fixée pour l’instant');
  for (const texte of [donnees, supprimer]) {
    expect(texte).toContain('Effacer mes données sur ce téléphone');
    expect(texte).toMatch(/images et des morceaux du plan déjà vus/);
    expect(texte).toMatch(/Firebase/);
    expect(texte).toContain('65 jours au plus');
  }
  expect(supprimer).toContain('Tes signalements : ceux que tu as envoyés restent, avec la raison choisie, rattachés à ton compte vidé, et ceux qui visaient ton pseudo aussi');
  expect(supprimer).toContain('Si ton compte est celui d’un bar');
});

test('les mentions légales : la ligne des insignes et le point de contact', async ({ page }) => {
  const texte = await texteDe(page, '/mentions-legales.html');
  expect(texte).toContain('Les insignes des clubs sont des créations Baromatch. Baromatch n’est lié à aucun club ni à aucune compétition.');
  expect(texte).toContain('C’est aussi le point de contact pour les autorités et pour les utilisateurs (règlement européen sur les services numériques), en français ou en anglais.');
  await expect(page.locator('.document__date')).toHaveText('Mises à jour le 23 décembre 2026');
});

test('la ligne des insignes, en bas des pages d’un club, d’une compétition et de l’affiche, en français et en anglais', async ({ page }) => {
  const FR = 'Les insignes des clubs sont des créations Baromatch. Baromatch n’est lié à aucun club ni à aucune compétition.';
  const EN = 'Club badges are Baromatch creations. Baromatch is not affiliated with any club or competition.';
  for (const [chemin, ligne] of [['/matchs/club/psg/', FR], ['/matchs/competition/ligue-1/', FR], ['/matchs/affiche/', FR], ['/en/premier-league/', EN], ['/en/champions-league/', EN]]) {
    await page.goto(chemin);
    const notes = page.locator('main > p.regarder-note', { hasText: ligne });
    await expect(notes, chemin).toHaveCount(1);
    expect(await notes.evaluate((n) => n.nextElementSibling === null || n.nextElementSibling.tagName === 'svg'), `${chemin} : en bas de la page`).toBe(true);
  }
});

test('la promesse de l’accueil ne dit plus « te trouvera » tant que l’appli n’est pas sur les stores', async ({ page }) => {
  for (const chemin of ['/', '/matchs/club/psg/']) {
    const texte = await texteDe(page, chemin);
    expect(texte, chemin).not.toContain('te trouvera un bar');
  }
  expect(await texteDe(page, '/')).toContain('Baromatch t’aidera à trouver un bar qui passe ton match, et à y garder ta place.');
});

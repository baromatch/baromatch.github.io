// La partie « Les bars fondateurs et le parrainage entre bars » de confidentialite.html : les deux tableaux que Baromatch
// tient à la main (les bars fondateurs, les parrainages), mis en ligne avant le premier bar fondateur. La durée est celle
// décidée par le propriétaire le 16 décembre 2026 : 3 ans au plus après le dernier contact venu du bar, tant qu’aucun
// contrat propre à ce statut ou à cet avantage n’est signé (sa durée sera dite avant). Chaque point est comparé en
// entier, pour qu’une promesse en trop ou en moins fasse échouer le test.
import { test, expect } from '@playwright/test';

const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();
const CONFIDENTIALITE = '/confidentialite.html';
const ANCRE = 'bars-fondateurs';

const INTRODUCTION = 'Si ton bar devient l’un des bars fondateurs de Baromatch, ou s’il recommande Baromatch à un autre bar, ou l’inverse (le parrainage), on le note dans deux tableaux tenus à la main. Cette partie concerne les personnes qui tiennent ces bars.';

const POINTS = [
  'Ce qu’on garde : pour un bar fondateur, le nom du bar, son arrondissement, la date de sa première soirée et son accord écrit (le mail de la personne qui le tient). Pour un parrainage, le nom du bar qui recommande, celui du bar recommandé, la date de sa première soirée publiée et l’avantage remis. Jamais l’adresse mail ni le téléphone du bar recommandé : c’est le bar qui recommande qui lui parle de Baromatch.',
  'D’où ça vient : de toi (ton mail, ce que tu nous dis), de l’autre bar pour un parrainage, et des soirées publiées sur Baromatch.',
  'Pourquoi : tenir ce qu’on t’a promis, ton statut de bar fondateur ou l’avantage du parrainage. Rien d’autre.',
  'Sur quelle base : pour un bar fondateur, des démarches faites à ta demande avant de conclure un contrat, puis ce contrat. Pour un parrainage, notre intérêt légitime à tenir notre promesse au bar qui recommande.',
  'Combien de temps : 3 ans au plus après le dernier contact venu de ton bar, puis on efface. Si ton bar signe un jour un contrat pour ce statut ou cet avantage, par exemple le tarif fondateur d’un abonnement, cette page dira avant combien de temps on garde ces données ensuite.',
  'Qui y a accès : uniquement Baromatch, et l’hébergeur de notre boîte mail, où arrivent les mails. Ces tableaux restent privés : ton bar n’est nommé en public comme bar fondateur qu’avec ton accord écrit pour ça. Rien n’est vendu ni loué.',
  'Tes droits : voir, corriger, effacer ou récupérer ces données, en limiter l’usage, ou t’opposer au suivi d’un parrainage, en écrivant à contact@baromatch.fr. Si tu estimes que tes droits ne sont pas respectés, tu peux saisir la CNIL sur cnil.fr.',
];

test.describe('Confidentialité : les bars fondateurs et le parrainage entre bars', () => {
  test('la partie a son ancre stable, une fois, juste après les capitaines et les associations, et avant « Tes droits »', async ({ page }) => {
    await page.goto(CONFIDENTIALITE);
    await expect(page.locator(`#${ANCRE}`)).toHaveCount(1);
    await expect(page.locator(`h2#${ANCRE}`)).toHaveText('Les bars fondateurs et le parrainage entre bars');
    const titres = await page.locator('main > h2').evaluateAll((hs) => hs.map((h) => h.id));
    const i = titres.indexOf(ANCRE);
    expect(titres[i - 1]).toBe('capitaines-et-associations');
    expect(titres[i + 1]).toBe('droits');
  });

  test('son texte, mot pour mot : une introduction et sept points, rien d’autre', async ({ page }) => {
    await page.goto(CONFIDENTIALITE);
    // Entre ce titre et le suivant : un paragraphe, puis une liste.
    const suite = await page.locator(`h2#${ANCRE}`).evaluate((h) => {
      const elements = [];
      for (let e = h.nextElementSibling; e && e.tagName !== 'H2'; e = e.nextElementSibling) elements.push(e.tagName);
      return elements;
    });
    expect(suite).toEqual(['P', 'UL']);
    expect(normaliser(await page.locator(`#${ANCRE} + p`).innerText())).toBe(INTRODUCTION);
    const points = (await page.locator(`#${ANCRE} + p + ul > li`).allTextContents()).map(normaliser);
    expect(points).toEqual(POINTS);
    // Une seule adresse pour exercer ses droits, et la CNIL en lien.
    const liens = await page.locator(`#${ANCRE} + p + ul a`).evaluateAll((a) => a.map((l) => l.getAttribute('href')));
    expect(liens).toEqual(['mailto:contact@baromatch.fr', 'https://www.cnil.fr']);
  });

  test('le haut de la page renvoie à cette partie', async ({ page }) => {
    await page.goto(CONFIDENTIALITE);
    const intro = page.locator('main > h1 ~ p:not(.document__date)').first();
    expect(normaliser(await intro.innerText())).toContain('Elle parle aussi des bars fondateurs et du parrainage entre bars.');
    await expect(intro.locator(`a[href="#${ANCRE}"]`)).toHaveText('bars fondateurs');
  });
});

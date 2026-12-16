// « Comment on choisit les bars », « Ce qui pousse à boire » : la page dit pourquoi la mention santé est sous l’offre d’un bar,
// dans l’appli : dès que l’offre peut contenir de l’alcool (c’est le cas par défaut), et toujours quand son texte nomme un
// alcool, quoi que le bar ait coché. La mention est écrite exactement comme dans l’appli.
import { test, expect } from '@playwright/test';

test.use({ javaScriptEnabled: false });

const MENTION = 'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.';
const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();

test('la ligne sous l’offre : « dès que l’offre peut contenir de l’alcool », par défaut, et toujours si son texte en nomme un', async ({ page }) => {
  await page.goto('/comment-on-choisit-les-bars.html');
  const boire = normaliser(await page.locator('#refus + ul > li', { hasText: 'Ce qui pousse à boire.' }).textContent());
  expect(boire).toContain(
    `Dans l’appli, sous une offre, la mention « ${MENTION} » s’affiche dès que l’offre peut contenir de l’alcool : c’est le cas par défaut. Elle s’affiche toujours quand son texte nomme un alcool, quoi que le bar ait coché.`,
  );
  // Ce que la phrase disait en moins ne revient pas : la mention ne dépend pas que d’une case cochée.
  expect(boire).not.toContain('une offre que le bar marque « contient de l’alcool »');
  // La mention, exactement une fois sur la page, avec ses apostrophes et sa virgule.
  const page_ = normaliser(await page.locator('main').textContent());
  expect(page_.split(MENTION)).toHaveLength(2);
});

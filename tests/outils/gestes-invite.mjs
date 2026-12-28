// Les gestes de qui garde sa place sans compte, dans un navigateur dont on tient l’horloge : écrire son prénom, tenir le doigt.
import { CLE_DES_ESSAIS, LIEN_SUIVI } from './serveur-invite.mjs';

export const titre = (page) => page.locator('#invite .invite__titre');
export const memoire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('baromatch:invite')));
export const aLHeure = (page, quand) => page.clock.install({ time: new Date(quand) });
/** Ce que retient un navigateur qui a déjà lu `page` : sa clé, sa place, et le lien d’où elle vient. */
export const suivi = (page, plus = {}) => ({ cle: CLE_DES_ESSAIS, pseudo: page.user.username, page, lueA: 0, liens: LIEN_SUIVI, ...plus });

export async function ecrire(page, prenom = 'Lou') {
  await page.fill('#invite-prenom', prenom);
  await page.locator('.invite__age').click();
}

/** Le doigt posé sur le rond, `ms` millisecondes. */
export async function tenirLeDoigt(page, ms) {
  const doigt = await page.locator('#invite-doigt').boundingBox();
  const [x, y] = [doigt.x + doigt.width / 2, doigt.y + doigt.height / 2];
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let fait = 0; fait < ms; fait += 100) await page.clock.runFor(100);
  return { lacher: () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }), bouger: (dx) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y }] }) };
}

// A 20-second visit on a phone, for the owner. BASE: the integrated site.
const BASE = process.env.BASE || 'http://127.0.0.1:4453';
export default async (f) => {
  const { images, defiler, aller, filmer, appuyer, boite, evaluer, ecrire, attendreLaPage } = f;
  const pause = async (chemin, avant, s) => { filmer(false); await aller(BASE + chemin, { avant }); filmer(true); await images(s); };
  // 1. The home: « Ici. », the coaster lands (2 s), then a tap on the coaster: it flies to the match's poster (2.4 s).
  filmer(false); await aller(`${BASE}/`, { avant: 0.05 }); filmer(true); await images(1.9);
  const sb = await boite('.ici__objet a, .ici__objet');
  if (sb) { await appuyer(sb.x, sb.y); await attendreLaPage(3); }
  await images(2.0); await defiler(620, 1.0); await images(0.5);
  // 2. Tonight's posters, the week, a club, Paris: one second and a half each.
  await pause('/ce-soir/', 0.05, 1.4);
  await pause('/matchs/', 0.05, 1.3);
  await pause('/matchs/club/psg/', 0.05, 1.3);
  await pause('/regarder-le-match/paris/', 0.05, 0.7);
  const p11 = await boite('a[href="/regarder-le-match/paris/11e/"]'); if (p11) await appuyer(p11.x, p11.y, 0.35);
  await images(0.4);
  // 3. The bar: its name on the sign, letter by letter.
  filmer(false); await aller(`${BASE}/pour-les-bars.html`, { avant: 0.4 });
  await evaluer(`document.querySelector('#proposer, form')?.scrollIntoView({ block: 'start', behavior: 'instant' })`); await images(0.8);
  filmer(true); await images(0.4);
  const champ = await boite('input[name="nom"], input[name="bar"], input[name*="nom" i]'); if (champ) { await appuyer(champ.x, champ.y); await ecrire('Le Penalty', 0.1); }
  await images(1.2);
};

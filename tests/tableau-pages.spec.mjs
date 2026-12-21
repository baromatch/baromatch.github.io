// L’objet qui porte l’heure, sur chaque page générée qui annonce un match. Depuis le 21 décembre 2026, une page française mise en scène
// (un match, un club, une compétition, « Ce soir ») a l’affiche du match (generateur/deux-encres.mjs), son heure imprimée, et le
// sous-bock du temps qui reste (generateur/scene.mjs, resteSurCarton) ; la page anglaise d’un match garde le tableau à volets
// (generateur/tableau.mjs, regarder.css). La même vérité pour les deux : ils n’existent que pour une heure confirmée et à venir ; les
// lumières que pour deux clubs dont on connaît les couleurs ; le texte tient 4,5:1 sur la pire lumière de chaque club ; ce qui se voit
// est aussi dit en mots ; aucune feuille de plus.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CLUB_BADGE_SLUGS, badgeSpecFor } from '../generateur/insignes/specs.mjs';
import { forceDe, lueurDe } from '../generateur/scene.mjs';
import { couleurVive, quandOuTableau, tableau, tableauPossible } from '../generateur/tableau.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { racine } from './outils/environnement.mjs';

const MAINTENANT = Date.parse('2026-10-23T08:00:00Z');
const scenario = () => JSON.parse(readFileSync(path.join(racine, 'tests', 'donnees', 'scenario.json'), 'utf8'));
const club = (slug, nom) => ({ slug, nom });
const unMatch = (id, jour, domicile, exterieur, extra = {}) => ({
  id, startAt: `2026-10-${jour}T18:30:00.000Z`, league: 'Ligue 1', homeTeam: domicile.nom, awayTeam: exterieur.nom,
  homeClub: { slug: domicile.slug, canonicalName: domicile.nom }, awayClub: { slug: exterieur.slug, canonicalName: exterieur.nom }, ...extra,
});
const PSG = club('paris-saint-germain', 'Paris Saint-Germain');
const OL = club('olympique-lyonnais', 'Olympique Lyonnais');
const INCONNU = club('union-sportive-d-essai', 'Union Sportive d’Essai');

let site;
test.beforeAll(async () => {
  const brut = scenario();
  brut.matches = [
    ...brut.matches,
    unMatch('t-provisoire', '27', PSG, OL, { heureProvisoire: true }),
    unMatch('t-reporte', '28', OL, PSG, { status: 'POSTPONED' }),
    unMatch('t-inconnu', '29', INCONNU, OL),
    // Commencé il y a une heure (la page est écrite pendant qu’il se joue).
    { ...unMatch('t-en-cours', '23', club('arsenal-fc', 'Arsenal FC'), club('everton-fc', 'Everton FC')), startAt: '2026-10-23T07:00:00.000Z', league: 'Premier League' },
  ];
  site = await construireEnMemoire({ brut, maintenant: MAINTENANT, racine });
});
const pageDuMatch = (id) => {
  const m = site.donnees.matchs.find((x) => x.id === id);
  return site.pages.find((p) => p.chemin === `/matchs/${m.slug}/`);
};
// Le panneau garde « tableau panneau » en tête de sa classe ; la page d’un match y ajoute « panneau--objet » (son sous-bock) et un
// arrondissement « panneau--plan » (son plan), sans quoi cette lecture ne trouvait plus aucun tableau.
const tableauDe = (html) => html.match(/<div class="tableau panneau[^"]*">[\s\S]*?\n  <\/div>\n/)?.[0] ?? '';
// Le sous-bock du temps qui reste, et l’affiche du match qu’il compte (l’heure imprimée dessus : deux textes du dessin).
const compteDe = (html) => html.match(/<div class="decompte reste [^"]*" data-decompte="([^"]+)">[\s\S]*?<\/div>/) ?? [];
const comptes = (html) => [...html.matchAll(/ data-decompte="([^"]*)"/g)].map(([, quand]) => quand);
const sceneDe = (html) => html.match(/<section class="scene [\s\S]*?<\/section>/)?.[0] ?? '';
const chiffresDe = (html) => [...(html.match(/<svg class="heure[\s\S]*?<\/svg>/)?.[0] ?? '').matchAll(/<text[^>]*>([^<]*)/g)].map(([, x]) => x);
const lu = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
const heureDe = (iso) => iso.slice(11, 16);
const ANGLAISE = '/en/matches/psg-ol-2026-10-25/';

test.describe('quand il paraît', () => {
  test('un match à venir à l’heure confirmée : l’affiche porte son heure, le sous-bock son jour, et la phrase dit les deux', () => {
    const html = pageDuMatch('m-psg-ol').contenu;
    expect(comptes(html)).toEqual(['2026-10-25T20:45:00+01:00']);
    const chiffres = chiffresDe(html);
    expect(chiffres.join(' ')).toContain('20');
    expect(chiffres.join(' ')).toContain('45');
    // Le jour et l’heure en mots, une fois, dans une balise de date.
    expect(html.match(/<p class="scene__quand"/g)).toHaveLength(1);
    expect(lu(html.match(/<p class="scene__quand">[\s\S]*?<\/p>/)[0])).toMatch(/dimanche 25 octobre à 20:45/i);
    expect(html).toMatch(/<p class="scene__quand"><time datetime="2026-10-25T20:45:00\+01:00">/);
    // Sans script, le sous-bock dit le jour du match : le temps qui reste, seul decompte.js l’imprime.
    expect(lu(compteDe(html)[0])).toBe('dansdim. 25oct.');
    // Ses règles sont dans les feuilles des pages mises en scène : ni tableau.css, ni regarder.css.
    expect(html).not.toContain('/tableau.css');
    expect(html).not.toContain('/regarder.css');
    expect(html).toContain('<link rel="stylesheet" href="/carton.css">');
  });

  test('la page anglaise d’un match : le tableau remplace la ligne du jour, qui garde sa classe et son texte', () => {
    const html = site.pages.find((p) => p.chemin === ANGLAISE).contenu;
    const t = tableauDe(html);
    expect(t).toContain('<p class="regarder-quand"><time datetime="');
    expect(t).toContain('<p class="volets" aria-hidden="true">');
    expect(t).toContain('Kick-off · Paris time');
    expect(html.match(/class="regarder-quand"/g)).toHaveLength(1);
    // Les chiffres se lisent sans script : écrits dans la page, et dans data-n.
    expect(t.match(/<b data-n="(\d)">\1<\/b>/g)).toHaveLength(4);
    expect(t).toMatch(/<svg class="tableau__halos"[^>]*aria-hidden="true"/);
    // Les halos seulement : le sous-bock posé sur le panneau a ses propres dégradés (l’ombre de ses deux insignes).
    expect(t.match(/<radialGradient id="halo-/g)).toHaveLength(2);
    expect(t).not.toMatch(/pub|pint|beer|drink|bar\b/i);
    // Ses règles sont dans regarder.css, que la page charge déjà : pas de feuille de plus (un aller-retour de plus au chargement).
    expect(html).not.toContain('/tableau.css');
    expect(html).toContain('<link rel="stylesheet" href="/regarder.css">');
  });

  test('l’heure provisoire, le match reporté, le match qui se joue : aucun temps ne reste à compter, le jour reste écrit', () => {
    for (const [id, jour] of [['t-provisoire', 'mardi 27 octobre'], ['t-reporte', 'mercredi 28 octobre'], ['t-en-cours', '']]) {
      const page = pageDuMatch(id);
      expect(page, id).toBeTruthy();
      expect(page.contenu, id).not.toContain('class="tableau panneau');
      // Un match qui se joue garde son sous-bock : son instant est passé, decompte.js n’y imprime aucun temps (il met l’affiche dans la nuit).
      if (id === 't-en-cours') expect(comptes(page.contenu).every((quand) => Date.parse(quand) <= MAINTENANT), id).toBe(true);
      else {
        expect(comptes(page.contenu), id).toEqual([]);
        expect(page.contenu, id).not.toContain('/decompte.js');
      }
      const scene = sceneDe(page.contenu);
      expect(scene.match(/<p class="scene__quand"/g), id).toHaveLength(1);
      if (jour) expect(lu(scene).toLowerCase(), id).toContain(jour);
    }
    // Jamais une heure devinée : l’affiche d’un match à l’heure provisoire porte sa date ; un match commencé garde son heure, vraie.
    expect(chiffresDe(pageDuMatch('t-provisoire').contenu).join(' ')).toMatch(/27.*oct/);
    expect(lu(sceneDe(pageDuMatch('t-provisoire').contenu))).not.toMatch(/\b19:30\b/);
    expect(lu(sceneDe(pageDuMatch('t-en-cours').contenu))).toContain('9:00');
    expect(tableauPossible({ heureConfirmee: true, statut: null }, { passe: true })).toBe(false);
    expect(tableauPossible({ heureConfirmee: true, statut: null, debut: MAINTENANT - 1 }, { maintenant: MAINTENANT })).toBe(false);
    expect(tableauPossible({ heureConfirmee: true, statut: null, debut: MAINTENANT + 1 }, { maintenant: MAINTENANT })).toBe(true);
    expect(tableauPossible(undefined)).toBe(false);
  });

  test('un club sans couleurs connues : l’affiche et le temps qui reste (l’heure est vraie), sans lumière ; deux clubs connus : les deux', () => {
    const inconnu = sceneDe(pageDuMatch('t-inconnu').contenu);
    expect(comptes(inconnu)).toHaveLength(1);
    expect(inconnu).toMatch(/class="belle[ "]/);
    expect(inconnu).not.toContain('scene__ecrans');
    const connus = sceneDe(pageDuMatch('m-psg-ol').contenu);
    expect(connus).toMatch(/<svg class="scene__ecrans"[^>]*aria-hidden="true"/);
    expect(connus.match(/<svg class="scene__ecrans"[\s\S]*?<\/svg>/)[0].match(/<radialGradient /g)).toHaveLength(2);
  });

  test('le club, la compétition et « Ce soir » comptent leur prochain match, celui que l’affiche annonce', () => {
    const prochain = (garde) => site.donnees.matchs.filter((m) => !m.statut && m.heureConfirmee && m.debut > MAINTENANT && garde(m)).sort((a, b) => a.debut - b.debut)[0];
    for (const [chemin, garde] of [
      ['/matchs/club/psg/', (m) => [m.domicile.cle, m.exterieur.cle].includes('psg')],
      ['/matchs/competition/ligue-1/', (m) => m.competition === 'Ligue 1'],
      ['/ce-soir/', () => true],
    ]) {
      const html = site.pages.find((p) => p.chemin === chemin).contenu;
      const m = prochain(garde);
      expect(comptes(html).map(Date.parse), chemin).toEqual([m.debut]);
      const scene = lu(sceneDe(html));
      expect(scene, chemin).toContain(m.domicile.court);
      expect(scene, chemin).toContain(m.exterieur.court);
      expect(scene, chemin).toContain(heureDe(comptes(html)[0]));
    }
  });

  test('ce que l’objet montre à l’œil est dit en mots : le dessin se tait, l’heure est dans le texte de chaque page qui la compte', () => {
    let vues = 0;
    for (const page of site.pages) {
      // Chaque affiche : son tirage (les encres, l’heure) est caché aux lecteurs d’écran, ses deux noms ne le sont pas.
      for (const [tirage] of page.contenu.matchAll(/<span class="tirage"[^>]*>/g)) expect(tirage, page.chemin).toContain('aria-hidden="true"');
      const [quand] = comptes(page.contenu);
      if (!quand || !page.contenu.includes('class="decompte reste')) continue;
      const [compte] = compteDe(page.contenu);
      // Le premier <span>, vide, attend la phrase entière (« Coup d’envoi dans … ») ; tout le reste du sous-bock se tait.
      expect(compte, page.chemin).toMatch(/^<div class="decompte reste [^"]*" data-decompte="[^"]+"><span class="visuellement-cache"><\/span><span class="galet[^"]*" aria-hidden="true">/);
      expect(lu(page.contenu.replace(compte, '')), page.chemin).toContain(heureDe(quand));
      vues += 1;
    }
    expect(vues).toBeGreaterThan(5);
    const en = tableauDe(site.pages.find((p) => p.chemin === ANGLAISE).contenu);
    const phrase = en.match(/<p class="regarder-quand">([\s\S]*?)<\/p>/)[1];
    expect(phrase.replace(/<span class="visuellement-cache">[\s\S]*?<\/span>/g, '').replace(/<[^>]+>/g, '')).not.toMatch(/\d{1,2}:\d{2}/);
    expect(phrase).toMatch(/<span class="visuellement-cache">, \d{1,2}:\d{2} [ap]m \(Paris time\)<\/span>/);
  });

  test('une page a un objet au plus : un tableau, ou un temps qui se compte (decompte.js n’en lit qu’un) ; aucune feuille de plus pour lui', () => {
    for (const page of site.pages) {
      const tableaux = (page.contenu.match(/class="tableau panneau[^"]*"/g) ?? []).length;
      expect(tableaux + comptes(page.contenu).length, page.chemin).toBeLessThanOrEqual(1);
      expect(page.contenu.includes('<script src="/decompte.js" defer></script>'), page.chemin).toBe(comptes(page.contenu).length === 1);
      expect(page.contenu, page.chemin).not.toContain('tableau.css');
    }
  });

  test('écrit une fois pour des heures, l’objet ne dit jamais « dans … », « ce soir » ni « demain » : le sous-bock cache « dans » tant que rien n’est compté', () => {
    for (const page of site.pages) {
      const t = tableauDe(page.contenu).replace(/<[^>]+>/g, ' ');
      expect(t, page.chemin).not.toMatch(/\bdans \d|\bdemain\b|\bce soir\b|\btonight\b|\btomorrow\b/i);
      const mots = compteDe(page.contenu)[0]?.replace(/<small>dans<\/small>/, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ') ?? '';
      expect(mots, page.chemin).not.toMatch(/\bdans\b|\bdemain\b|\bce soir\b|\d+ ?(?:h|min)\b/i);
    }
    const carton = readFileSync(path.join(racine, 'carton.css'), 'utf8');
    expect(carton).toMatch(/\.reste:not\(\.compte--reste\) small[^{]*\{ display: none; \}/);
  });
});

test.describe('lisible sur ses halos', () => {
  const luminance = ([r, g, b]) => [r, g, b].map((c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; })
    .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
  const rapport = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const sur = (couleur, alpha, fond) => couleur.map((c, i) => c * alpha + fond[i] * (1 - alpha));

  test('chaque club du registre : sa couleur vive, au plus fort du halo (0,9 × 0,36), laisse au texte clair 4,5:1 (le texte de l’heure, à 80 %, aussi)', () => {
    const clair = [247, 247, 249];
    const discret = sur(clair, 0.8, [10, 11, 16]);
    const fond = [22, 24, 33];
    let essayes = 0;
    for (const slug of CLUB_BADGE_SLUGS) {
      const vive = couleurVive({ slug });
      if (!vive) continue;
      essayes += 1;
      const pire = sur(hex(vive), 0.9 * 0.36, fond);
      expect(rapport(clair, pire), `${slug} ${vive}`).toBeGreaterThanOrEqual(4.5);
      expect(rapport(sur(clair, 0.8, pire), pire), `${slug} ${vive} (texte de l’heure)`).toBeGreaterThanOrEqual(4.5);
    }
    expect(essayes).toBeGreaterThan(40);
    expect(rapport(discret, fond)).toBeGreaterThan(4.5);
    expect(badgeSpecFor('paris-saint-germain')).toBeTruthy();
  });

  test('chaque club du registre : sa lumière sur la table, au plus fort (0,72), laisse au texte clair de la scène 4,5:1', () => {
    const clair = [247, 247, 249];
    const nuit = [10, 11, 16];
    let essayes = 0;
    for (const slug of CLUB_BADGE_SLUGS) {
      const lueur = lueurDe({ slug });
      if (!lueur) continue;
      essayes += 1;
      for (const voulue of [0.62, 0.72]) {
        const force = forceDe(lueur, voulue);
        expect(force, slug).toBeLessThanOrEqual(voulue);
        expect(rapport(clair, sur(hex(lueur), force, nuit)), `${slug} ${lueur} à ${force}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(essayes).toBeGreaterThan(40);
  });
});

test.describe('ses règles, dans regarder.css', () => {
  const regarder = readFileSync(path.join(racine, 'regarder.css'), 'utf8');
  const css = regarder.match(/\/\* ===== Le tableau des pages générées[\s\S]*?===== Fin du tableau ===== \*\//)?.[0] ?? '';
  test('légères (7 Ko au plus de CSS), sans « !important », sans couleur ambre, sans image ni @import', () => {
    expect(css.length).toBeGreaterThan(3000);
    expect(Buffer.byteLength(css)).toBeLessThan(7000);
    expect(css).not.toMatch(/!\s*important|@import|url\(|#FFB13D/i);
  });
  test('quandOuTableau : le paragraphe d’avant quand le tableau n’est pas possible', () => {
    expect(quandOuTableau('Samedi', { heureConfirmee: false })).toBe('  <p class="regarder-quand">Samedi</p>\n');
    expect(tableau({ phrase: 'x', match: { debut: Date.parse('2026-10-24T18:30:00Z'), domicile: {}, exterieur: {} } })).toContain('2</b></span><span class="volet"><b data-n="0">0');
  });
});

// Le tableau des pages générées (generateur/tableau.mjs, regarder.css) : la feuille de match de l’accueil sur la page d’un
// match, d’un club, d’une compétition et de « Ce soir », en français et en anglais. Il n’existe que pour une heure confirmée
// et à venir ; ses halos que pour deux clubs dont on connaît les couleurs ; son texte tient 4,5:1 sur le pire halo de chaque
// club ; ses règles sont dans regarder.css, sans feuille de plus.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CLUB_BADGE_SLUGS, badgeSpecFor } from '../generateur/insignes/specs.mjs';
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

test.describe('quand il paraît', () => {
  test('un match à venir à l’heure confirmée : le tableau remplace la ligne du jour, qui garde sa classe et son texte', () => {
    const html = pageDuMatch('m-psg-ol').contenu;
    const t = tableauDe(html);
    expect(t).toContain('<p class="regarder-quand"><time datetime="');
    expect(t).toContain('<p class="volets" aria-hidden="true">');
    expect(t).toContain('Heure de Paris');
    expect(html.match(/class="regarder-quand"/g)).toHaveLength(1);
    // Les chiffres se lisent sans script : écrits dans la page, et dans data-n.
    expect(t.match(/<b data-n="(\d)">\1<\/b>/g)).toHaveLength(4);
    // Ses règles sont dans regarder.css, que la page charge déjà : pas de feuille de plus (un aller-retour de plus au chargement).
    expect(html).not.toContain('/tableau.css');
    expect(html).toContain('<link rel="stylesheet" href="/regarder.css">');
  });

  test('l’heure provisoire, le match reporté : l’en-tête reste sur le papier, sans tableau', () => {
    for (const id of ['t-provisoire', 't-reporte']) {
      const page = pageDuMatch(id);
      expect(page, id).toBeTruthy();
      expect(page.contenu, id).not.toContain('class="tableau panneau');
      expect(page.contenu, id).toContain('<p class="regarder-quand">');
    }
    expect(tableauPossible({ heureConfirmee: true, statut: null }, { passe: true })).toBe(false);
    // Un match en cours : le coup d’envoi est passé, la page n’a plus de tableau pour lui.
    const enCours = pageDuMatch('t-en-cours');
    expect(enCours, 'sa page existe').toBeTruthy();
    expect(enCours.contenu).not.toContain('class="tableau panneau');
    expect(enCours.contenu).toContain('<p class="regarder-quand">');
    expect(tableauPossible({ heureConfirmee: true, statut: null, debut: MAINTENANT - 1 }, { maintenant: MAINTENANT })).toBe(false);
    expect(tableauPossible({ heureConfirmee: true, statut: null, debut: MAINTENANT + 1 }, { maintenant: MAINTENANT })).toBe(true);
    expect(tableauPossible(undefined)).toBe(false);
  });

  test('un club sans disque : le tableau (l’heure est vraie) sans halos ; deux clubs connus : les deux halos', () => {
    const inconnu = tableauDe(pageDuMatch('t-inconnu').contenu);
    expect(inconnu).toContain('class="volets"');
    expect(inconnu).not.toContain('tableau__halos');
    const connus = tableauDe(pageDuMatch('m-psg-ol').contenu);
    expect(connus).toMatch(/<svg class="tableau__halos"[^>]*aria-hidden="true"/);
    // Les halos seulement : le sous-bock posé sur le panneau a ses propres dégradés (l’ombre de ses deux insignes).
    expect(connus.match(/<radialGradient id="halo-/g)).toHaveLength(2);
  });

  test('le club, la compétition, « Ce soir » et la page anglaise du match : le tableau, la phrase de la page gardée', () => {
    const club = site.pages.find((p) => p.chemin === '/matchs/club/psg/').contenu;
    expect(tableauDe(club)).toMatch(/Le prochain[\s\u00a0\u202f]:/);
    const comp = site.pages.find((p) => p.chemin === '/matchs/competition/ligue-1/').contenu;
    expect(tableauDe(comp)).toMatch(/Le prochain match : |prochain/i);
    const ceSoir = site.pages.find((p) => p.chemin === '/ce-soir/').contenu;
    expect(tableauDe(ceSoir)).toContain('Coup d’envoi · heure de Paris');
    const en = site.pages.find((p) => p.chemin === '/en/matches/psg-ol-2026-10-25/').contenu;
    expect(tableauDe(en)).toContain('Kick-off · Paris time');
    expect(tableauDe(en)).not.toMatch(/pub|pint|beer|drink|bar\b/i);
  });

  test('l’heure n’est écrite qu’une fois à l’œil (les volets) : dans la phrase, elle reste pour les lecteurs d’écran, invisible', () => {
    let vues = 0;
    for (const page of site.pages) {
      const t = tableauDe(page.contenu);
      if (!t) continue;
      const phrase = t.match(/<p class="regarder-quand">([\s\S]*?)<\/p>/)[1];
      const visible = phrase.replace(/<span class="visuellement-cache">[\s\S]*?<\/span>/g, '').replace(/<[^>]+>/g, '');
      expect(visible, page.chemin).not.toMatch(/\d{1,2}:\d{2}/);
      // Aucune exemption : les volets sont cachés aux lecteurs d’écran, la phrase de chaque tableau doit leur dire l’heure.
      expect(phrase, page.chemin).toContain('visuellement-cache');
      vues += 1;
    }
    expect(vues).toBeGreaterThan(5);
    const match = tableauDe(pageDuMatch('m-psg-ol').contenu);
    expect(match).toMatch(/<time datetime="[^"]+">Dimanche[\s\u00a0\u202f]25 octobre<span class="visuellement-cache">[\s\u00a0\u202f]·[\s\u00a0\u202f]20:45<\/span><\/time>/);
    const en = tableauDe(site.pages.find((p) => p.chemin === '/en/matches/psg-ol-2026-10-25/').contenu);
    expect(en).toMatch(/<span class="visuellement-cache">, \d{1,2}:\d{2} [ap]m \(Paris time\)<\/span>/);
  });

  test('« Ce soir » : un lecteur d’écran entend l’heure que montrent les volets, et la légende reste vraie à toute heure de lecture', () => {
    const t = tableauDe(site.pages.find((p) => p.chemin === '/ce-soir/').contenu);
    expect(t).toBeTruthy();
    const volets = [...t.matchAll(/<b data-n="(\d)">/g)].map((x) => x[1]);
    expect(volets).toHaveLength(4);
    const heure = `${volets[0]}${volets[1]}:${volets[2]}${volets[3]}`;
    const phrase = t.match(/<p class="regarder-quand">([\s\S]*?)<\/p>/)[1];
    // Le texte accessible (le texte caché compris) porte l’heure des volets ; le texte vu, jamais.
    expect(phrase.replace(/<[^>]+>/g, ''), 'texte accessible').toContain(heure);
    expect(phrase.replace(/<span class="visuellement-cache">[\s\S]*?<\/span>/g, '').replace(/<[^>]+>/g, '')).not.toContain(heure);
    // La phrase nomme le match que chronomètrent les volets (ses deux clubs, le même tiret qu’ailleurs).
    const nommes = phrase.replace(/<[^>]+>/g, '').replace(/[\s\u00a0\u202f]/g, ' ');
    const premier = site.donnees.matchs.filter((m) => !m.statut && m.heureConfirmee && m.debut > MAINTENANT).sort((a, b) => a.debut - b.debut)[0];
    expect(nommes).toContain(`${premier.domicile.court} – ${premier.exterieur.court}`);
    // Lue après ce coup d’envoi, la page ne parle pas d’un « prochain » match : la légende dit seulement l’heure.
    expect(t).not.toMatch(/prochain/i);
  });

  test('aucune page n’a deux tableaux, et aucune ne charge une feuille de plus pour lui', () => {
    for (const page of site.pages) {
      const n = (page.contenu.match(/class="tableau panneau"/g) ?? []).length;
      expect(n, page.chemin).toBeLessThanOrEqual(1);
      expect(page.contenu, page.chemin).not.toContain('tableau.css');
    }
  });

  test('le tableau ne dit jamais « dans … », « ce soir » ni « demain » (aucun script ne le réécrit)', () => {
    for (const page of site.pages) {
      const t = tableauDe(page.contenu).replace(/<[^>]+>/g, ' ');
      expect(t, page.chemin).not.toMatch(/\bdans \d|\bdemain\b|\bce soir\b|\btonight\b|\btomorrow\b/i);
    }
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

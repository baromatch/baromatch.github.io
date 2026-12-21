// Les défauts qu’une critique à froid a trouvés sur les pages générées et « Pour les bars » (21 décembre 2026), vus par
// des mesures de boîtes dans le vrai navigateur : la semaine en disques de « Ce soir » (noms de jours qui se touchent,
// défilement de côté, cibles de 30 px), la carte du coup d’envoi à 200 % sur ordinateur (le sous-bock sur l’heure), la
// page d’un arrondissement (une moitié vide), « La semaine » (deux boutons pleins ambre), « Pour les bars » à 200 %
// (une étiquette coupée, deux textes l’un sur l’autre).
import { test, expect } from '@playwright/test';

const AMBRE = 'rgb(255, 177, 61)';
const croise = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

const ouvrir = async (onglet, chemin, largeur, hauteur, texte) => {
  await onglet.setViewportSize({ width: largeur, height: hauteur });
  await onglet.goto(chemin);
  // Les feuilles de style de « Pour les bars » arrivent sans bloquer la peinture : on mesure quand tout est là.
  await onglet.waitForLoadState('networkidle');
  await onglet.evaluate(() => document.fonts.ready);
  await onglet.evaluate((pct) => { document.documentElement.style.fontSize = `${pct}%`; }, texte);
};

test.describe('« Ce soir » : la semaine en disques', () => {
  for (const largeur of [320, 360, 390, 412]) {
    for (const texte of [100, 200]) {
      test(`${largeur} px, texte à ${texte} % : noms de jours séparés, rien ne défile, disques de 44 px`, async ({ page: onglet }) => {
        await ouvrir(onglet, '/ce-soir/', largeur, 800, texte);
        const mesure = await onglet.evaluate(() => {
          const rect = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
          const ecran = document.documentElement.clientWidth;
          const jours = [...document.querySelectorAll('.regarder-semaine__jour')];
          const noms = jours.map((j) => {
            // Les lignes du nom qui se voient (trois lettres ou l’initiale, puis le quantième), et seulement elles.
            const lignes = [...j.querySelectorAll('.regarder-semaine__nom > span[aria-hidden]')].filter((s) => s.checkVisibility());
            return { colonne: rect(j), lignes: lignes.map((s) => ({ ...rect(s), plein: s.scrollWidth <= s.clientWidth + 1 })) };
          });
          return {
            ecran, defile: document.documentElement.scrollWidth - ecran, jours: jours.length,
            liste: rect(document.querySelector('.regarder-semaine__jours')),
            noms,
            liens: [...document.querySelectorAll('.regarder-semaine__pile a')].map((a) => ({ ...rect(a), nom: a.getAttribute('aria-label') })),
          };
        });
        expect(mesure.jours).toBe(7);
        expect(mesure.defile, 'défilement de côté').toBeLessThanOrEqual(0);
        // Le dessin tient dans la colonne de la page (16 px de marge de chaque côté).
        expect(mesure.liste.left).toBeGreaterThanOrEqual(0);
        expect(mesure.liste.right).toBeLessThanOrEqual(mesure.ecran + 0.5);
        const lignes = mesure.noms.flatMap((n, i) => n.lignes.map((l) => ({ ...l, i })));
        expect(lignes.length).toBeGreaterThanOrEqual(14);
        for (const l of lignes) {
          expect(l.left, 'un nom de jour dans son écran').toBeGreaterThanOrEqual(0);
          expect(l.right).toBeLessThanOrEqual(mesure.ecran + 0.5);
          expect(l.plein, 'un nom de jour dans sa colonne, sans mot coupé').toBe(true);
        }
        for (let a = 0; a < lignes.length; a++) {
          for (let b = a + 1; b < lignes.length; b++) {
            expect(croise(lignes[a], lignes[b]), `les noms de jours ${a} et ${b} se touchent`).toBe(false);
          }
        }
        // Chaque nom reste sous son propre jour : la colonne le contient.
        for (const n of mesure.noms) for (const l of n.lignes) expect(l.left).toBeGreaterThanOrEqual(n.colonne.left - 0.5), expect(l.right).toBeLessThanOrEqual(n.colonne.right + 0.5);
        // Le disque dessine 30 px ; le lien, lui, fait 44 × 44 px au moins.
        expect(mesure.liens.length).toBeGreaterThan(0);
        for (const lien of mesure.liens) {
          expect(lien.width, lien.nom).toBeGreaterThanOrEqual(43.5);
          expect(lien.height, lien.nom).toBeGreaterThanOrEqual(43.5);
          expect(lien.left, `${lien.nom} reste dans l’écran`).toBeGreaterThanOrEqual(-0.5);
          expect(lien.right).toBeLessThanOrEqual(mesure.ecran + 0.5);
        }
      });
    }
  }

  test('le focus au clavier se voit sur un disque', async ({ page: onglet }) => {
    await ouvrir(onglet, '/ce-soir/', 390, 800, 100);
    const lien = onglet.locator('.regarder-semaine__pile a').first();
    await lien.focus();
    await onglet.keyboard.press('Shift+Tab');
    await onglet.keyboard.press('Tab');
    await expect(lien).toBeFocused();
    const contour = await lien.evaluate((a) => { const s = getComputedStyle(a); return { style: s.outlineStyle, largeur: parseFloat(s.outlineWidth) }; });
    expect(contour.style).not.toBe('none');
    expect(contour.largeur).toBeGreaterThanOrEqual(2);
  });
});

test.describe('la carte du coup d’envoi à 200 % sur ordinateur', () => {
  for (const chemin of ['/ce-soir/', '/matchs/aston-villa-leeds-united-2026-12-26/']) {
    test(`${chemin} : le sous-bock ne couvre rien, l’horloge reste dans sa carte`, async ({ page: onglet }) => {
      await ouvrir(onglet, chemin, 1440, 900, 200);
      await onglet.waitForTimeout(300);
      const m = await onglet.evaluate(() => {
        const r = (s) => { const n = document.querySelector(s); if (!n) return null; const b = n.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
        return { carte: r('.regarder-tete .tableau'), horloge: r('.tableau__heure'), volets: r('.tableau__heure .volets'), lieu: r('.tableau__lieu'), sousBock: r('.tableau .sb'), quand: r('.tableau .regarder-quand') };
      });
      expect(m.carte && m.horloge && m.sousBock, 'la carte, l’horloge et le sous-bock sont là').toBeTruthy();
      for (const dedans of [m.horloge, m.volets, m.lieu]) {
        if (!dedans) continue;
        expect(dedans.left).toBeGreaterThanOrEqual(m.carte.left - 0.5);
        expect(dedans.right).toBeLessThanOrEqual(m.carte.right + 0.5);
        expect(dedans.bottom).toBeLessThanOrEqual(m.carte.bottom + 0.5);
      }
      for (const dessous of [m.horloge, m.volets, m.lieu, m.quand]) if (dessous) expect(croise(m.sousBock, dessous), 'le sous-bock couvre du texte ou l’horloge').toBe(false);
    });
  }
});

test('une page d’arrondissement sur ordinateur : aucune des deux moitiés n’est vide', async ({ page: onglet }) => {
  await ouvrir(onglet, '/regarder-le-match/paris/11e/', 1440, 900, 100);
  const m = await onglet.evaluate(() => {
    const bas = (s) => { const n = document.querySelector(s); const fin = [...n.children].filter((c) => c.checkVisibility()).pop(); return { haut: n.getBoundingClientRect().top, bas: fin.getBoundingClientRect().bottom }; };
    return { gauche: bas('.regarder-corps__histoire'), droite: bas('.regarder-corps__liste') };
  });
  const g = m.gauche.bas - m.gauche.haut;
  const d = m.droite.bas - m.droite.haut;
  // Le plus court des deux remplit au moins les deux tiers du plus long (avant : la moitié gauche n’en remplissait que le tiers).
  expect(Math.min(g, d) / Math.max(g, d), `gauche ${Math.round(g)} px, droite ${Math.round(d)} px`).toBeGreaterThan(0.66);
});

test.describe('« La semaine » : un seul bouton plein ambre', () => {
  for (const largeur of [390, 1440]) {
    test(`${largeur} px : un bouton ambre, l’appel du bas au second style`, async ({ page: onglet }) => {
      await ouvrir(onglet, '/matchs/', largeur, 900, 100);
      const m = await onglet.evaluate((ambre) => {
        const visibles = [...document.querySelectorAll('main a, main button')].filter((n) => n.checkVisibility());
        const capsules = [...document.querySelectorAll('main .regarder-appel .capsule')].filter((n) => n.checkVisibility()).map((n) => { const s = getComputedStyle(n); const b = n.getBoundingClientRect(); return { fond: s.backgroundColor, texte: s.color, rayon: s.borderTopLeftRadius, haut: b.height }; });
        return { ambres: visibles.filter((n) => getComputedStyle(n).backgroundColor === ambre).length, capsules };
      }, AMBRE);
      expect(m.ambres, 'boutons pleins ambre sur la page').toBe(1);
      expect(m.capsules.length).toBe(2);
      const second = m.capsules[1];
      expect(second.fond).toBe('rgb(10, 11, 16)');
      expect(second.texte).toBe('rgb(247, 247, 249)');
      expect(second.haut).toBeGreaterThanOrEqual(43.5);
      expect(second.rayon).toBe(m.capsules[0].rayon);
    });
  }
});

test.describe('« Pour les bars » à 390 px, texte à 200 %', () => {
  for (const largeur of [320, 360, 390]) test(`${largeur} px : l’étiquette « Écran de démonstration » reste entière, dans l’écran`, async ({ page: onglet }) => {
    await ouvrir(onglet, '/pour-les-bars.html', largeur, 900, 200);
    const m = await onglet.evaluate(() => [...document.querySelectorAll('.outil__demo')].map((n) => {
      const b = n.getBoundingClientRect(); const cadre = n.parentElement.getBoundingClientRect();
      return { texte: n.textContent.trim(), left: b.left, right: b.right, plein: n.scrollWidth <= n.clientWidth + 1, ecran: document.documentElement.clientWidth, cadreMilieu: (cadre.left + cadre.right) / 2, milieu: (b.left + b.right) / 2 };
    }));
    expect(m.length).toBeGreaterThanOrEqual(2);
    for (const e of m) {
      expect(e.texte).toBe('Écran de démonstration');
      expect(e.left, 'l’étiquette sort à gauche').toBeGreaterThanOrEqual(0);
      expect(e.right, 'l’étiquette sort à droite').toBeLessThanOrEqual(e.ecran + 0.5);
      expect(e.plein).toBe(true);
    }
  });

  test('« Les matchs ici » et « Exemple » ne se recouvrent pas', async ({ page: onglet }) => {
    await ouvrir(onglet, '/pour-les-bars.html', 390, 900, 200);
    const m = await onglet.evaluate(() => {
      const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
      return { titre: r('.affiche-demo__titre'), exemple: r('.affiche-demo__exemple') };
    });
    expect(croise(m.titre, m.exemple), `« Exemple » est sur le titre de l’affiche : ${JSON.stringify(m)}`).toBe(false);
  });
});

// Le cadre commun avec le texte à 200 % au téléphone (le verdict du jury, MUST 9) : l’en-tête tient sur un rang (le logo et
// son action) et les quatre entrées sur un seul rang dessous, en quatre cases dont aucun mot n’est coupé ; au lieu de deux
// rangs de deux, qui mangeaient un quart de l’écran. Une fois ce rang sorti de l’écran, le bandeau du bas garde ce rang
// unique. À l’arrivée rien n’est fixe (tests/bandeau-du-bas.spec.mjs : la règle du propriétaire). Le réglage est un
// font-size posé sur <html> (celui de tests/entete.spec.mjs) ; la page le lit par --gros (styles.css). La semaine de l’accueil, en
// affiches : chacune a son jour, entier, sous elle ou dans le titre de son étagère, et aucune n’en recouvre une autre.
import { test, expect } from '@playwright/test';
import { attendreLaPageFinie } from './outils/attente.mjs';
import { couperLAPI } from './outils/invitation.mjs';
import { PAGES } from './outils/pages.mjs';

// Les pages qui portent le cadre en entier ; la boutique laisse sa barre de sélection seule en bas, la tablée a le sien.
const SANS_BANDEAU_DU_BAS = new Set(['/boutique.html', '/t/abcdefghjkmn']);
const ECRANS = [
  { largeur: 390, hauteur: 844 },
  { largeur: 375, hauteur: 667 },
  { largeur: 412, hauteur: 780 },
  { largeur: 360, hauteur: 640 },
];

// Chaque mot d’un texte tient sur une ligne : le rectangle d’un mot coupé a deux lignes.
const lireLeCadre = (onglet) => onglet.evaluate(() => {
  const boite = (e) => { const r = e.getBoundingClientRect(); return { gauche: r.left, haut: r.top, droite: r.right, bas: r.bottom }; };
  const motsCoupes = (racine) => {
    const coupes = [];
    const parcours = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    for (let noeud = parcours.nextNode(); noeud; noeud = parcours.nextNode()) {
      for (const mot of noeud.textContent.matchAll(/\S+/g)) {
        const plage = document.createRange();
        plage.setStart(noeud, mot.index);
        plage.setEnd(noeud, mot.index + mot[0].length);
        const lignes = new Set([...plage.getClientRects()].map((r) => Math.round(r.top)));
        if (lignes.size > 1) coupes.push(mot[0]);
      }
    }
    return coupes;
  };
  const entete = document.querySelector('.entete');
  const liste = document.querySelector('.menu__liste');
  const liens = [...document.querySelectorAll('.menu__lien')];
  const boiteDuTexte = (e) => { const plage = document.createRange(); plage.selectNodeContents(e); return boite(plage); };
  return {
    hauteurEcran: innerHeight,
    largeurEcran: document.documentElement.clientWidth,
    pageDefile: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    entete: boite(entete),
    logo: boite(entete.querySelector('.entete__logo')),
    action: entete.querySelector('.entete__attente') ? boite(entete.querySelector('.entete__attente')) : null,
    // Les entrées du menu sont dans le balisage de l’en-tête : on cherche celles dont la boîte tombe dans la sienne.
    enteteLiens: liens.map((a) => boite(a)).filter((l) => l.haut < entete.getBoundingClientRect().bottom && l.bas > entete.getBoundingClientRect().top),
    position: getComputedStyle(liste).position,
    liste: boite(liste),
    liens: liens.map((a) => {
      const plage = document.createRange();
      plage.selectNodeContents(a);
      return { texte: a.textContent.trim(), ...boite(a), lignes: new Set([...plage.getClientRects()].map((r) => Math.round(r.top))).size };
    }),
    motsCoupes: motsCoupes(liste),
    affiches: [...document.querySelectorAll('a.affiche')].filter((a) => a.checkVisibility()).map((a) => ({ ...boite(a), dessin: boite(a.querySelector('.belle')), ...(() => {
      const [jour, titre] = [a.querySelector('.affiche__jour'), a.closest('.etagere').querySelector('p')];
      return { jour: jour && boiteDuTexte(jour), titre: { texte: titre.textContent, ...boiteDuTexte(titre) }, motsCoupes: [...motsCoupes(titre), ...(jour ? motsCoupes(jour) : [])] };
    })() })),
  };
});

const serecouvrent = (a, b) => a.gauche < b.droite - 0.5 && b.gauche < a.droite - 0.5 && a.haut < b.bas - 0.5 && b.haut < a.bas - 0.5;

for (const page of PAGES) {
  if (SANS_BANDEAU_DU_BAS.has(page.chemin)) continue;
  for (const { largeur, hauteur } of ECRANS) {
    test(`${page.nom} à ${largeur}×${hauteur}, texte à 200 % : l’en-tête tient sur un rang, les entrées sur un seul rang, au bas de la page comme à l’arrivée`, async ({ page: onglet }) => {
      await couperLAPI(onglet);
      await onglet.emulateMedia({ reducedMotion: 'reduce' });
      await onglet.setViewportSize({ width: largeur, height: hauteur });
      await onglet.goto(page.chemin);
      await attendreLaPageFinie(onglet);
      await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await onglet.evaluate(() => document.fonts.ready);
      const verifierLeRang = (lu, ou) => {
        expect(lu.liens.map((l) => l.texte)).toEqual(page.chemin.startsWith('/en/') ? ['Matches', 'Premier League', 'Champions League', 'For bars'] : ['Ce soir', 'La semaine', 'Pour les bars', 'À propos']);
        for (const lien of lu.liens) {
          expect(Math.abs(lien.haut - lu.liens[0].haut), `${ou} : ${lien.texte} sur le rang`).toBeLessThan(1);
          expect(lien.droite - lien.gauche, `${ou} : ${lien.texte}, largeur`).toBeGreaterThanOrEqual(44);
          expect(lien.bas - lien.haut, `${ou} : ${lien.texte}, hauteur`).toBeGreaterThanOrEqual(44);
          expect(lien.gauche, `${ou} : ${lien.texte} sort à gauche`).toBeGreaterThanOrEqual(0);
          expect(lien.droite, `${ou} : ${lien.texte} sort à droite`).toBeLessThanOrEqual(lu.largeurEcran);
          expect(lien.lignes, `${ou} : ${lien.texte}, deux lignes au plus`).toBeLessThanOrEqual(2);
        }
        for (const [i, a] of lu.liens.entries()) {
          for (const b of lu.liens.slice(i + 1)) expect(serecouvrent(a, b), `${ou} : ${a.texte} et ${b.texte} se recouvrent`).toBe(false);
        }
        expect(lu.motsCoupes, `${ou} : mots coupés dans le bandeau`).toEqual([]);
        expect(lu.pageDefile, `${ou} : la page défile de côté`).toBe(false);
      };

      // À l’arrivée : rien de fixe ; le logo et l’action sur un rang, les entrées sur un seul rang dessous.
      const arrivee = await lireLeCadre(onglet);
      expect(arrivee.position, 'à l’arrivée, les entrées sont dans la page').toBe('static');
      verifierLeRang(arrivee, 'à l’arrivée');
      expect(arrivee.liens[0].haut, 'les entrées sous le logo').toBeGreaterThanOrEqual(arrivee.logo.bas - 1);
      if (arrivee.action && largeur >= 375) {
        expect(arrivee.action.haut, 'l’action sur le rang du logo').toBeLessThan(arrivee.logo.bas);
        expect(arrivee.liens[0].haut, 'les entrées sous l’action').toBeGreaterThanOrEqual(arrivee.action.bas - 1);
      }
      expect(arrivee.liens[0].bas, 'l’en-tête et ses entrées : un cinquième de l’écran, un peu plus sur un petit écran').toBeLessThanOrEqual(arrivee.hauteurEcran * 0.21);

      // Une fois le rang sorti de l’écran : le bandeau du bas, un seul rang, posé au bord de l’écran.
      await onglet.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await onglet.waitForTimeout(150);
      const bas = await lireLeCadre(onglet);
      expect(bas.position, 'le bandeau du bas est posé').toBe('fixed');
      verifierLeRang(bas, 'en bas');
      expect(bas.liste.bas, 'le bandeau touche le bas de l’écran').toBeGreaterThanOrEqual(bas.hauteurEcran - 1);
      expect(bas.liste.bas - bas.liste.haut, 'hauteur du bandeau : un rang').toBeLessThanOrEqual(76);
      for (const lien of bas.liens) expect(lien.bas, `${lien.texte} sort en bas`).toBeLessThanOrEqual(bas.hauteurEcran);
    });
  }
}

// La semaine de l’accueil (22 décembre 2026 : des affiches de match, à la place des sept jours du tableau, rangées sur deux étagères) :
// chaque affiche a son jour dessous, entier dans sa largeur et dans l’écran, ou le titre de son étagère le dit, au-dessus d’elle, entier
// dans l’écran ; aucun mot coupé ; aucune n’en recouvre une autre.
for (const { largeur, hauteur } of ECRANS) {
  test(`accueil à ${largeur}×${hauteur}, texte à 200 % : chaque affiche de la semaine a son jour entier, sous elle ou dans le titre de son étagère, aucune n’en recouvre une autre`, async ({ page: onglet }) => {
    await couperLAPI(onglet);
    await onglet.emulateMedia({ reducedMotion: 'reduce' });
    await onglet.setViewportSize({ width: largeur, height: hauteur });
    await onglet.goto('/');
    await attendreLaPageFinie(onglet);
    await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await onglet.evaluate(() => document.fonts.ready);
    const { affiches, largeurEcran, pageDefile } = await lireLeCadre(onglet);
    expect(affiches.length, 'les affiches de la semaine').toBeGreaterThan(0);
    expect(pageDefile, 'la page défile de côté').toBe(false);
    for (const [i, a] of affiches.entries()) {
      for (const b of affiches.slice(i + 1)) expect(serecouvrent(a, b), 'deux affiches se recouvrent').toBe(false);
      if (a.jour) {
        expect(a.jour.gauche, 'le jour sort à gauche de son affiche').toBeGreaterThanOrEqual(a.gauche - 0.5);
        expect(a.jour.droite, 'le jour sort à droite de son affiche').toBeLessThanOrEqual(a.droite + 0.5);
        expect(serecouvrent(a.jour, a.dessin), 'le jour passe sur l’affiche').toBe(false);
      } else expect(a.titre.texte, 'le titre de l’étagère dit le jour').toMatch(/^(?:D’ici là, )?(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s\d{1,2}(?:er)?\s\S+$/i);
      expect(a.titre.gauche, 'le titre sort de l’écran').toBeGreaterThanOrEqual(0);
      expect(a.titre.droite, 'le titre sort de l’écran').toBeLessThanOrEqual(largeurEcran + 0.5);
      expect(serecouvrent(a.titre, a.dessin), 'le titre passe sur l’affiche').toBe(false);
      expect(a.droite, 'l’affiche sort de l’écran').toBeLessThanOrEqual(largeurEcran + 0.5);
      expect(a.motsCoupes, 'mot coupé dans un jour').toEqual([]);
    }
  });
}

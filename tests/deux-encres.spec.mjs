// L’affiche d’un match, à deux encres (generateur/deux-encres.mjs, deux-encres.css). Ce qu’on tient : un nom se lit toujours sur
// l’encre de son club et sur la nuit du milieu, pour tous les clubs que l’appli connaît ; deux clubs qui se ressemblent ne
// s’impriment jamais pareil ; aucune couleur devinée ; aucune heure devinée ; aucun style écrit dans la page ; le dessin se tait
// pour les lecteurs d’écran, et les deux noms se disent.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afficheDuMatch, CARTON, classeDuJour, contraste, CORPS, encresDuMatch, lignesDuNom, plancheDesTrames, RESERVE, surimpression } from '../generateur/deux-encres.mjs';
import { CLUB_BADGE_SLUGS } from '../generateur/insignes/specs.mjs';
import { racine } from './outils/environnement.mjs';

const club = (court, slug = court) => ({ nom: court, court, slug, cle: slug });
const match = (domicile, exterieur, plus = {}) => ({ domicile, exterieur, debut: Date.parse('2027-01-03T19:45:00Z'), heureConfirmee: true, competition: 'Ligue 1', ...plus });
const css = readFileSync(path.join(racine, 'deux-encres.css'), 'utf8');
const encres = (html) => [...html.matchAll(/<svg class="plaque plaque--([ab])"[^>]*><circle r="100" fill="(#[0-9A-F]{6})"/g)].map((m) => m[2]);
const CLUBS = CLUB_BADGE_SLUGS.map((slug) => club(slug));

test('pour tous les clubs de l’appli, chaque nom se lit (3:1) sur l’encre de son club ; et deux clubs ne s’impriment jamais pareil', () => {
  expect(CLUBS.length).toBeGreaterThan(100);
  const fautes = [];
  for (const a of CLUBS) {
    for (const b of CLUBS) {
      if (a === b) continue;
      const p = encresDuMatch(a, b);
      for (const { encre } of [p.a, p.b]) if (contraste(surimpression(encre, CARTON), RESERVE) < 3) fautes.push(`${a.slug} – ${b.slug} : ${encre} trop clair`);
      const [x, y] = [p.a.encre, p.b.encre].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
      if (Math.hypot(...x.map((v, i) => v - y[i])) < 60) fautes.push(`${a.slug} – ${b.slug} : ${p.a.encre} et ${p.b.encre} se confondent`);
    }
  }
  expect(fautes.slice(0, 12)).toEqual([]);
});

test('la nuit du milieu est toujours la nuit, l’heure s’y lit (10:1), et rien n’est mal écrit', () => {
  for (const [i, a] of CLUBS.entries()) {
    const html = afficheDuMatch(match(a, CLUBS[(i * 7 + 3) % CLUBS.length]), { eclipse: true });
    const milieu = /class="croisee"><svg[^>]*><circle r="1" fill="(#[0-9A-F]{6})"/.exec(html)[1];
    expect(contraste(milieu, RESERVE), `${a.slug} ${milieu}`).toBeGreaterThanOrEqual(10);
    expect(html, a.slug).not.toMatch(/\sstyle=|NaN|undefined|<img/);
  }
});

test('le visiteur change de couleur quand les deux clubs se ressemblent, le club qui reçoit jamais', () => {
  const [lens, brest, psg] = [club('Lens', 'rc-lens'), club('Brest', 'stade-brestois-29'), club('PSG', 'paris-saint-germain')];
  expect(encresDuMatch(lens, psg).a.encre).toBe('#ED1C24');
  expect(encresDuMatch(lens, psg).b.encre).toBe('#004170');
  expect(encresDuMatch(lens, brest).a.encre).toBe('#ED1C24');
  expect(encresDuMatch(lens, brest).b.encre).not.toBe('#ED1C24');
});

test('un club sans couleur connue s’imprime en nuit ou en gris, jamais dans une couleur devinée ; un jaune revient en trame', () => {
  const p = encresDuMatch(club('Zorglub'), club('Autre'));
  expect([p.a.encre, p.b.encre].sort()).toEqual(['#14151F', '#5B5E6A']);
  expect([p.a.seconde, p.b.seconde]).toEqual([null, null]);
  const html = afficheDuMatch(match(club('Dortmund', 'borussia-dortmund'), club('PSG', 'paris-saint-germain')));
  expect(encres(html)[0]).toBe('#14151F');
  expect(html).toMatch(/fill="#FDE100" mask="url\(#trame-a[012]\)"/);
});

test('sans heure confirmée : le jour, qu’on connaît, et aucune heure', () => {
  const html = afficheDuMatch(match(club('Lens', 'rc-lens'), club('PSG', 'paris-saint-germain'), { heureConfirmee: false }));
  expect(html).toContain('>3</text>');
  expect(html).toContain('>janv.</text>');
  expect(html).not.toMatch(/>(?:20|45|00)<\/text>/);
});

test('les deux noms entiers se disent ; le dessin, l’heure comprise, se tait', () => {
  const html = afficheDuMatch(match(club('Nottingham Forest', 'nottingham-forest-fc'), club('Brighton & Hove Albion', 'brighton-hove-albion')), { niveau: 'h1', suite: ', où le voir' });
  const dit = html.replace(/<span class="tirage" aria-hidden="true">[\s\S]*?<\/span><h1/, '<h1');
  expect(dit).not.toContain('<svg');
  expect(dit.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')).toBe('Nottingham Forest – Brighton &amp; Hove Albion, où le voir');
  expect(html.match(/<h1/g)).toHaveLength(1);
});

test('une planche par page, avec les seules trames employées ; rien si aucune', () => {
  const html = afficheDuMatch(match(club('Lens', 'rc-lens'), club('Monaco', 'as-monaco')));
  const servies = [...html.matchAll(/url\(#trame-([ab][012])\)/g)].map((m) => m[1]);
  expect(servies.length).toBeGreaterThan(0);
  const planche = plancheDesTrames(html);
  for (const t of servies) expect(planche.split(`id="trame-${t}"`)).toHaveLength(2);
  expect(planche.match(/<mask /g)).toHaveLength(new Set(servies).size);
  expect(plancheDesTrames('<p>rien</p>')).toBe('');
});

test('les classes de taille et de jour existent toutes dans la feuille ; un nom tient dans sa place', () => {
  CORPS.forEach((c, i) => expect(css).toContain(`.n${i} { --n: ${c}cqi; }`));
  for (let j = 0; j <= 14; j += 1) expect(css).toContain(`.j${j} { --j: ${j}; }`);
  expect([classeDuJour(-3), classeDuJour(0), classeDuJour(6.4), classeDuJour(80)]).toEqual(['j0', 'j0', 'j6', 'j14']);
  for (const nom of ['PSG', 'OM', 'Lens', 'Saint-Étienne', 'Brighton & Hove Albion', 'La Saint-Pierre de Milizac', 'Wolverhampton Wanderers']) {
    const l = lignesDuNom(nom);
    expect(l.large, nom).toBeLessThanOrEqual(62.01);
    expect(l.lignes.join(' ')).toBe(nom);
  }
});

test('au coup d’envoi, l’anneau : une moitié par club ; sans l’option, il n’est pas dans la page', () => {
  const m = match(club('Lens', 'rc-lens'), club('PSG', 'paris-saint-germain'));
  expect(afficheDuMatch(m)).not.toContain('class="anneau"');
  const html = afficheDuMatch(m, { jours: null, eclipse: true });
  expect(html).toContain('stroke="#ED1C24"');
  expect(html).toContain('stroke="#004170"');
  expect(html).toMatch(/^<span class="belle">/);
});

// « Imprimer l’affiche de ce match » : le bouton (posé par la page d’un match) appelle l’impression avec l’affiche seule ; une seule
// feuille en A4 et en A3, les deux noms, l’heure, « Ici. », le jour, et rien d’autre de la page ; après, la page redevient elle-même.
test('l’affiche seule s’imprime sur une feuille, en A4 et en A3, puis la page redevient elle-même', async ({ page }) => {
  const lens = club('Lens', 'rc-lens'); const psg = club('PSG', 'paris-saint-germain');
  const affiche = afficheDuMatch(match(lens, psg), { niveau: 'h1', jours: null, eclipse: true, classe: 'belle--couchee belle--imprime' });
  await page.goto('/404.html');
  await page.setContent(`<!doctype html><html lang="fr" class="jour"><head><base href="${new URL(page.url()).origin}/"><meta charset="utf-8"><title>Essai</title><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/carton.css"><link rel="stylesheet" href="/deux-encres.css"></head><body class="carton p-match"><header class="entete"><a href="/">Accueil</a></header><main>${plancheDesTrames(affiche)}<section class="scene j7">${affiche}<p class="scene__quand">Dimanche 3 janvier à 20:45</p><p>La phrase de la page</p></section><div class="feuille"><h2>Un chapitre</h2><button type="button" data-imprimer>Imprimer l’affiche de ce match</button></div></main><script src="/partage.js"></script></body></html>`);
  await page.evaluate(() => { window.imprime = 0; window.print = () => { window.imprime += 1; }; });
  const imprimer = async () => { await page.getByRole('button', { name: 'Imprimer l’affiche de ce match' }).click(); await expect(page.locator('html')).toHaveClass(/imprime-l-affiche/); };
  for (const [i, format] of ['A4', 'A3'].entries()) {
    await imprimer();
    expect(await page.evaluate(() => window.imprime)).toBe(i + 1);
    const pdf = (await page.pdf({ format })).toString('latin1');
    expect(pdf.match(/\/Type\s*\/Page(?!s)/g), format).toHaveLength(1);
    // Imprimée (« afterprint »), la page redevient elle-même.
    await expect(page.locator('html')).not.toHaveClass(/imprime-l-affiche/);
  }
  await imprimer();
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 718, height: 1047 }); // une feuille A4, marges de 10 mm déduites
  const vus = await page.evaluate(() => [...document.querySelectorAll('header a, .scene > p, h2, button, .nom, .belle')].filter((x) => getComputedStyle(x).visibility === 'visible').map((x) => x.className || x.tagName));
  expect(vus).toEqual(['belle belle--couchee belle--imprime', expect.stringMatching(/^nom nom--a/), expect.stringMatching(/^nom nom--b/), 'scene__quand']);
  const boite = await page.locator('.belle').boundingBox();
  expect([Math.round(boite.x), Math.round(boite.y), Math.round(boite.width)]).toEqual([0, 0, 718]);
  const quand = await page.locator('.scene__quand').evaluate((x) => ({ haut: x.getBoundingClientRect().top, bas: x.getBoundingClientRect().bottom, ici: getComputedStyle(x, '::before').content }));
  expect(quand.haut).toBeGreaterThanOrEqual(boite.y + boite.height);
  expect(quand.bas).toBeLessThanOrEqual(1047);
  expect(quand.ici).toBe('"Ici."');
  // Le match commencé (l’éclipse) : l’affiche imprimée garde ses deux encres.
  await page.locator('.scene').evaluate((x) => x.classList.add('eclipse'));
  expect(await page.locator('.plaque--a').evaluate((x) => getComputedStyle(x).opacity)).toBe('1');
});

// « 20 » sur « 45 » s’est lu comme un score : l’heure porte son signe, partout où elle s’imprime.
test('l’heure se lit comme une heure : « 20 h 45 » en français, « 8:45 pm » en anglais, midi et minuit compris ; sans heure, aucun signe', () => {
  const [lens, psg] = [club('Lens', 'rc-lens'), club('PSG', 'paris-saint-germain')];
  const mots = (iso, options, plus) => {
    const html = afficheDuMatch({ ...match(lens, psg, plus), debut: Date.parse(iso) }, options);
    return [...html.match(/<svg class="heure[\s\S]*?<\/svg>/)[0].matchAll(/<g fill="#F6EEDD"[^>]*>([\s\S]*?)<\/g>/g)].flatMap((g) => [...g[1].matchAll(/>([^<]+)<\/text>/g)].map((x) => x[1]));
  };
  expect(mots('2027-01-03T19:45:00Z')).toEqual(['20', '45', 'h']);
  expect(mots('2026-12-26T12:30:00Z')).toEqual(['13', '30', 'h']);
  expect(mots('2027-01-03T19:45:00Z', { langue: 'en' })).toEqual(['8:45', 'pm']);
  expect(mots('2027-01-03T11:00:00Z', { langue: 'en' })).toEqual(['12:00', 'pm']);
  expect(mots('2027-01-02T23:15:00Z', { langue: 'en' })).toEqual(['12:15', 'am']);
  expect(mots('2027-01-03T10:00:00Z', { langue: 'en' })).toEqual(['11:00', 'am']);
  expect(mots('2027-01-03T19:45:00Z', {}, { heureConfirmee: false })).toEqual(['3', 'janv.']);
  expect(mots('2027-01-03T19:45:00Z', { langue: 'en' }, { heureConfirmee: false })).toEqual(['3', 'Jan']);
});

// L’encre des noms et celle de l’heure, mesurées sur l’image : les noms en rouge, épaissis de l’air qu’on leur veut, l’heure (et
// l’anneau du coup d’envoi) en bleu ; un pixel des deux couleurs serait un nom qui touche.
// Des affiches, seules sur une page, avec une feuille d’essai (posée par le script : la politique de sécurité refuse un <style>).
const poser = async (page, affiches, feuille) => {
  await page.goto('/404.html');
  await page.setContent(`<!doctype html><html lang="fr"><head><base href="${new URL(page.url()).origin}/"><meta charset="utf-8"><title>Essai</title><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/deux-encres.css"></head><body>${affiches.map((h) => `<div class="essai">${h}</div>`).join('')}</body></html>`, { waitUntil: 'load' });
  await page.evaluate((texte) => { const f = new CSSStyleSheet(); f.replaceSync(texte); document.adoptedStyleSheets = [f]; return document.fonts.ready.then(() => {}); }, feuille);
};
const NOMS_LONGS = [['Brighton & Hove Albion', 'Nottingham Forest'], ['Nottingham Forest', 'Brighton & Hove Albion'], ['Coventry City', 'Leeds United'], ['Borussia Mönchengladbach', 'Wolverhampton Wanderers'], ['La Saint-Pierre de Milizac', 'Voltigeurs de Châteaubriant'], ['Lens', 'PSG'], ['OL', 'Olympique Lyonnais Féminin']];
const HEURES = ['2026-12-26T12:30:00Z', '2026-12-26T19:00:00Z', '2026-12-26T10:00:00Z'];
for (const [forme, largeur, ecran] of [['debout', 220, 1000], ['couchée', 640, 1400]]) {
  test(`un nom, même long, ne touche jamais l’heure ni l’anneau du coup d’envoi : affiche ${forme}, en français et en anglais`, async ({ page }) => {
    const affiches = ['fr', 'en'].flatMap((langue) => ['', 'belle--eclipse'].flatMap((etat) => NOMS_LONGS.map(([a, b], i) => afficheDuMatch({ ...match(club(a), club(b)), debut: Date.parse(HEURES[i % HEURES.length]) }, { langue, eclipse: true, classe: `${forme === 'debout' ? 'belle--petite' : 'belle--couchee'} ${etat}` }))));
    await page.setViewportSize({ width: ecran, height: 900 });
    await poser(page, affiches, `body { background: #000; } .essai { width: ${largeur}px; float: left; margin: 0 6px 6px 0; }
      .plaque, .croisee, .belle::after, .tirage::after { display: none !important; } .belle, .tirage { background: #000 !important; box-shadow: none !important; } .anneau circle { display: none; } .anneau { filter: none !important; }
      .belle__noms { mix-blend-mode: lighten; } .nom { color: #F00 !important; -webkit-text-stroke: 1.2cqi #F00; } .heure g { fill: #00F; } .anneau path { stroke: #00F; }`);
    const image = (await page.screenshot({ fullPage: true })).toString('base64');
    const cadres = await page.evaluate(() => [...document.querySelectorAll('.belle')].map((x) => { const r = x.getBoundingClientRect(); return { x: Math.round(r.x + scrollX), y: Math.round(r.y + scrollY), l: Math.round(r.width), h: Math.round(r.height), nom: x.querySelector('.belle__noms').textContent.replace(/\s+/g, ' '), classe: x.className }; }));
    const vus = await page.evaluate(async ([png, liste]) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: 'image/png' }));
      const toile = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height }).getContext('2d');
      toile.drawImage(bitmap, 0, 0);
      return liste.map(({ x, y, l, h }) => {
        const { data } = toile.getImageData(x, y, l, h);
        const compte = { noms: 0, heure: 0, deux: 0 };
        for (let i = 0; i < data.length; i += 4) { const [r, b] = [data[i] > 110, data[i + 2] > 110]; if (r && b) compte.deux += 1; else if (r) compte.noms += 1; else if (b) compte.heure += 1; }
        return compte;
      });
    }, [image, cadres]);
    expect(cadres).toHaveLength(affiches.length);
    cadres.forEach((cadre, i) => {
      expect(vus[i].noms, `${cadre.nom} : les noms sont là`).toBeGreaterThan(200);
      expect(vus[i].heure, `${cadre.nom} : l’heure est là`).toBeGreaterThan(200);
      expect(vus[i].deux, `${cadre.nom}, ${cadre.classe} : un nom touche l’heure`).toBeLessThanOrEqual(3);
    });
  });
}

test('couchée, chaque nom reste sur l’encre de son club, quel que soit le jour', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const jours = [0, 1, 3, 7, 14];
  await poser(page, jours.flatMap((j) => NOMS_LONGS.map(([a, b]) => afficheDuMatch(match(club(a), club(b)), { jours: j, classe: 'belle--couchee' }))), '.essai { width: 640px; }');
  const fautes = await page.evaluate(() => [...document.querySelectorAll('.belle')].flatMap((affiche) => ['a', 'b'].flatMap((cote) => {
    const disque = affiche.querySelector(`.plaque--${cote}`).getBoundingClientRect();
    const [cx, cy, r] = [disque.x + disque.width / 2, disque.y + disque.height / 2, disque.width / 2];
    // Ce que couvrent les lettres : du haut d’une capitale (0,07 du corps sous le haut de la ligne) à la ligne de base (0,73).
    return [...affiche.querySelectorAll(`.nom--${cote} > span`)].flatMap((ligne) => {
      const corps = parseFloat(getComputedStyle(ligne).fontSize); const boite = ligne.getBoundingClientRect(); const plage = document.createRange(); plage.selectNodeContents(ligne); const texte = plage.getBoundingClientRect();
      const x = cote === 'a' ? texte.left : texte.right;
      return [boite.top + 0.07 * corps, boite.top + 0.73 * corps].filter((y) => Math.hypot(x - cx, y - cy) > r - 1).map(() => `${affiche.className} ${ligne.textContent}`);
    });
  })));
  expect(fautes).toEqual([]);
});

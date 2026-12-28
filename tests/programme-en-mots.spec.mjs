// La page d’une compétition répond à ce qu’on tape, le jour où on le tape, dans les deux langues (generateur/competition.mjs) : « matchs
// premier league ce week-end » un lundi, « premier league matches this weekend », un soir de match, un dimanche soir. Sur les vrais matchs du
// 19 décembre 2026 au 31 janvier 2027 (tests/donnees/semaine-reelle.json), aucun bar publié, comme aujourd’hui :
// - tout le week-end se lit au premier écran d’un téléphone, en mots, sans défiler : le jour, l’heure de Paris et les deux clubs ;
// - le titre, le h1 et la description ont les mots qu’on tape, les dates et le premier coup d’envoi, et ne promettent aucun bar ;
// - la page en français et la page en anglais sont jumelles (hreflang), et disent les mêmes matchs aux mêmes heures ;
// - « Où les regarder ? » aide sans inventer un bar : la question à poser avec un vrai match, cinq matchs à la même minute, le jour férié ;
// - texte à 200 % : rien ne sort de l’écran.
import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { empreinteDeLaPage } from '../generateur/etat.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple } from './outils/site-genere.mjs';

const VRAIS_MATCHS = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
const paris = (quand) => Date.parse(`${quand.replace(' ', 'T')}:00+01:00`);
const LUNDI = '2026-12-28 14:10';
const FR = '/matchs/competition/premier-league/';
const EN = '/en/premier-league/';
// Un morceau de page, tel qu’il se lit : sans ses balises, ni l’espace qu’elles laissent devant une virgule ou un point.
const lu = (html) => texteVisible(`<body>${html}`).replace(/\u00A0/g, ' ').replace(/ (?=[,.])/g, '');
const sites = new Map();
const siteDu = (quand) => {
  if (!sites.has(quand)) sites.set(quand, construireEnMemoire({ source: VRAIS_MATCHS, maintenant: paris(quand), racine, contenu: chargerLeContenu(racine) }));
  return sites.get(quand);
};
const pageDu = async (quand, chemin) => {
  const page = (await siteDu(quand)).pages.find((p) => p.chemin === chemin);
  expect(page, `${chemin}, ${quand}`).toBeTruthy();
  return page;
};
const h1De = (p) => lu(p.contenu.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]);
const chapitre = (p, id) => p.contenu.match(new RegExp(`<section class="chap[^"]*" aria-labelledby="${id}">[\\s\\S]*?</section>`))?.[0] ?? '';
const programme = (p) => p.contenu.match(/<div class="programme">[\s\S]*?<\/div>/)[0];
// Chaque ligne du programme, à l’heure de Paris : « 2027-01-01T21:00 Leeds Everton ».
const lignes = (p) => [...programme(p).matchAll(/<time datetime="(\d{4}-\d\d-\d\dT\d\d:\d\d)[^"]*">[\s\S]*?<\/time><\/td><td>([^<]*)<\/td>/g)].map(([, quand, match]) => `${quand} ${match.replace(/ (?:–|v) /, ' ')}`);

// À la même minute, les clubs les plus suivis d’abord.
const LE_WEEK_END = [
  '2027-01-01T21:00 Leeds Everton', '2027-01-02T13:30 Brighton Man United', '2027-01-02T16:00 Liverpool Coventry', '2027-01-02T16:00 Arsenal Ipswich',
  '2027-01-02T16:00 Brentford Crystal Palace', '2027-01-02T16:00 Nottingham Forest Fulham', '2027-01-02T16:00 Sunderland Hull City', '2027-01-02T18:30 Bournemouth Aston Villa',
  '2027-01-03T15:00 Chelsea Newcastle', '2027-01-03T17:30 Man City Tottenham',
];

test.describe('un lundi, « ce week-end »', () => {
  test('en français : les mots qu’on tape, les dates, les dix matchs du week-end qui vient, et le prochain, demain', async () => {
    const p = await pageDu(LUNDI, FR);
    expect([p.titre, h1De(p), p.indexable]).toEqual(['Matchs de Premier League ce week-end : programme et horaires', 'Premier League ce week-end', true]);
    expect(p.description).toBe('Du vendredi 1er au dimanche 3 janvier : les 10 matchs de Premier League, à l’heure de Paris. Premier coup d’envoi : Leeds – Everton, vendredi à 21:00.');
    expect(lignes(p)).toEqual(LE_WEEK_END);
    expect(lu(programme(p))).toMatch(/^Du vendredi 1 er au dimanche 3 janvier 10 matchs, à l’heure de Paris .* Un match de Premier League ce soir \? Rien au programme\. Le prochain : mardi à 20:30, Tottenham – Brighton\.$/);
    // Ce qui n’est vrai que ces jours-ci reste hors de l’extrait d’un moteur ; les dates et les heures y sont.
    const extrait = lu(programme(p).replace(/<span data-nosnippet>[\s\S]*?<\/span>|<span[^>]* data-nosnippet>[^<]*<\/span>/g, ''));
    expect(extrait).toContain('Du vendredi 1 er au dimanche 3 janvier 10 matchs');
    expect(extrait).not.toMatch(/Rien au programme|Le prochain|mardi/);
    // À la bande : tout le week-end, et la page.
    const message = decodeURIComponent(p.contenu.match(/https:\/\/wa\.me\/\?text=([^"]+)"/)[1]).replace(/\u00A0/g, ' ');
    expect(message).toMatch(/^Premier League, du vendredi 1er au dimanche 3 janvier, heure de Paris :\nven\. 1er, 21:00 Leeds – Everton\nsam\. 2, 13:30 Brighton – Man United\n/);
    expect(message.split('\n')).toHaveLength(12);
    expect(message).toMatch(/\nOn regarde lequel \? https:\/\/baromatch\.fr\/matchs\/competition\/premier-league\/$/);
  });

  test('en anglais : la jumelle, les mêmes matchs aux mêmes heures, dans les mots qu’on tape là-bas', async () => {
    const [fr, en] = [await pageDu(LUNDI, FR), await pageDu(LUNDI, EN)];
    expect([en.titre, h1De(en), en.indexable]).toEqual(['Premier League matches this weekend: kick-off times in Paris', 'Premier League this weekend', true]);
    expect(en.description).toBe('From Friday 1 to Sunday 3 January: all 10 Premier League fixtures, in Paris time (UK + 1 hour). First kick-off: Leeds v Everton, Friday at 9:00 pm.');
    expect(lignes(en)).toEqual(lignes(fr));
    expect(lu(programme(en))).toMatch(/^From Friday 1 to Sunday 3 January 10 matches, in Paris time .* Any Premier League match tonight\? Nothing on\. Next up: Tuesday at 8:30 pm, Tottenham v Brighton\.$/);
    // Chacune annonce l’autre aux moteurs, et mène à elle.
    for (const p of [fr, en]) {
      expect([...p.contenu.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="https:\/\/baromatch\.fr([^"]+)">/g)].map((m) => [m[1], m[2]]), p.chemin).toEqual([['fr', FR], ['en', EN], ['x-default', FR]]);
    }
    expect(fr.contenu).toContain(`<p class="regarder-langue"><a href="${EN}" hreflang="en" lang="en">English</a></p>`);
    expect(en.contenu).toContain(`<p class="regarder-langue"><a href="${FR}" hreflang="fr" lang="fr">Français</a></p>`);
    // L’ancien nom, que beaucoup tapent encore, dit une fois, et vrai ; l’heure du Royaume-Uni.
    expect(lu(chapitre(en, 'titre-jours'))).toContain('Looking for the Barclays Premier League? It is this one: the sponsor’s name left the title in 2016.');
    expect(lu(chapitre(en, 'titre-matchs'))).toContain('Paris is one hour ahead of the UK, all year: a 3 pm kick-off in England is 4 pm here.');
  });

  test('sans aucun bar, ni le titre, ni le h1, ni la description n’en promettent un, et la page le dit au premier écran', async () => {
    for (const [chemin, dit] of [[FR, 'Pas encore de bar pour ces matchs.'], [EN, 'No Paris bar for these matches yet.']]) {
      const p = await pageDu(LUNDI, chemin);
      expect(`${p.titre} ${h1De(p)} ${p.description}`, chemin).not.toMatch(/(?<!\p{L})(?:bars?|pubs?|où|where)(?!\p{L})/iu);
      expect(lu(p.contenu.match(/<section class="scene [\s\S]*?<\/section>/)[0]), chemin).toContain(dit);
    }
  });

  test('la feuille : le week-end en affiches, puis ce qui se joue avant lui, où les regarder, le calendrier et les clubs', async () => {
    const p = await pageDu(LUNDI, FR);
    const titres = [...p.contenu.matchAll(/<h2 id="([^"]+)">([^<]*)<\/h2>/g)].map((m) => [m[1], m[2].replace(/\u00A0/g, ' ')]);
    expect(titres).toEqual([
      ['titre-matchs', 'Le week-end de Premier League, jour par jour'], ['titre-avant', 'Mardi 29 et mercredi 30 décembre'], ['titre-ou', 'Où les regarder à Paris ?'],
      ['titre-premiers', 'Pas encore de bar sur Baromatch'], ['titre-jours', 'Le calendrier jusqu’au 31 janvier 2027'], ['titre-clubs', 'Les clubs de la Premier League'],
    ]);
    expect(chapitre(p, 'titre-matchs').match(/<li>/g)).toHaveLength(10);
    expect(chapitre(p, 'titre-avant').match(/<li>/g)).toHaveLength(10);
    // Vingt clubs, chacun avec le jour et l’heure de son prochain match.
    expect(chapitre(p, 'titre-clubs').match(/<small><time datetime="2026-12-(?:29|30)T(?:20:30|21:15):00\+01:00">m(?:ar|er)\.\u00A0(?:29|30)\u00A0déc\. (?:20:30|21:15)<\/time><\/small>/g)).toHaveLength(20);
  });
});

test.describe('« Où les regarder à Paris ? »', () => {
  const conseils = (p) => [...chapitre(p, 'titre-ou').matchAll(/<li><strong>([\s\S]*?)<\/strong> <span>([\s\S]*?)<\/span><\/li>/g)].map((m) => [lu(m[1]), lu(m[2])]);

  test('la question à poser, avec un vrai match ; cinq matchs à la même minute ; le jour férié ; le match de la journée', async () => {
    expect(conseils(await pageDu(LUNDI, FR))).toEqual([
      ['Demande ton match, pas « le foot ».', '« Vous passez Man City – Tottenham, dimanche à 17:30, avec le son ? » Un écran ne suffit pas : il montre peut-être un autre match.'],
      ['Samedi à 16:00, 5 matchs en même temps.', 'Un écran n’en montre qu’un : le bar choisit, alors appelle avant de partir.'],
      ['Vendredi 1 er janvier est férié.', 'Beaucoup de bars changent leurs heures ce jour-là : demande les siennes.'],
      ['Brighton – Man United, samedi à 13:30.', 'En plein jour, vérifie aussi que le bar est ouvert.'],
    ]);
  });

  test('en anglais, la phrase à dire au comptoir reste en français, et la règle du samedi 15 h n’y est qu’un week-end qui a ces matchs', async () => {
    const en = await pageDu(LUNDI, EN);
    expect(chapitre(en, 'titre-ou')).toContain('In French: <q lang="fr">Vous passez Man City – Tottenham, dimanche à 17:30, avec le son\u00A0?</q>');
    expect(conseils(en).map(([titre]) => titre)).toEqual(['Ask for your match, not “the football”.', 'Saturday at 4:00 pm: 5 matches at once.', 'Friday 1 January is a public holiday in France.', 'Brighton v Man United, Saturday at 1:30 pm.', 'Here for the 3 pm kick-offs?']);
    const semaine = await pageDu('2027-01-04 09:00', EN);
    expect(conseils(semaine).map(([titre]) => titre)).not.toContain('Here for the 3 pm kick-offs?');
  });

  test('une soirée d’Europe : l’heure où elle finit ; aucune chaîne, et la page le dit', async () => {
    const p = await pageDu(LUNDI, '/matchs/competition/ligue-des-champions/');
    expect(conseils(p).at(-1)).toEqual(['Coup d’envoi à 21:00 : le match finit vers 23:00.', 'Demande jusqu’à quelle heure on y mange, et si le bar reste ouvert jusqu’au bout.']);
    expect(lu(chapitre(p, 'titre-ou'))).toContain('Baromatch ne dit pas sur quelle chaîne passe un match');
    expect(lu(chapitre(await pageDu(LUNDI, EN), 'titre-ou'))).toContain('Baromatch does not say which TV channel a match is on.');
  });
});

test.describe('d’autres jours', () => {
  test('un soir de match : la réponse et les matchs du soir devant, puis le week-end', async () => {
    const mardi = await pageDu('2026-12-29 18:00', FR);
    expect(lignes(mardi).slice(0, 4)).toEqual(['2026-12-29T20:30 Tottenham Brighton', '2026-12-29T20:30 Hull City Leeds', '2026-12-29T21:15 Everton Man City', LE_WEEK_END[0]]);
    expect(lu(programme(mardi))).toMatch(/^Un match de Premier League ce soir \? Oui, plusieurs\. /);
    expect(mardi.contenu.indexOf('id="titre-avant"')).toBeLessThan(mardi.contenu.indexOf('id="titre-matchs"'));
  });

  test('la trêve : le championnat dit quand il reprend, et qu’il ne joue pas ce week-end', async () => {
    const p = await pageDu(LUNDI, '/matchs/competition/bundesliga/');
    expect([p.titre, h1De(p)]).toEqual(['Reprise de la Bundesliga : dates, programme et horaires', 'La reprise de la Bundesliga']);
    expect(lu(programme(p))).toMatch(/^Rien ce week-end : c’est la trêve\. Du vendredi 8 au dimanche 10 janvier 9 matchs, à l’heure de Paris .* Un match de Bundesliga ce soir \? Pas avant la reprise\.$/);
  });

  test('une soirée d’Europe : les clubs français d’abord, à la même minute', async () => {
    const soir = lignes(await pageDu(LUNDI, '/matchs/competition/ligue-des-champions/')).filter((l) => l.startsWith('2027-01-19T21:00'));
    expect(soir[0]).toBe('2027-01-19T21:00 Lille Slovan Bratislava');
    expect(soir).toHaveLength(7);
  });

  test('le jour où la page a été refaite est dit, mais ne fait pas croire à un moteur qu’elle a changé', async () => {
    // Deux jours de suite sans match, les mêmes matchs à venir : la même empreinte, donc la même date dans le plan du site.
    const [lundi, mardi] = [await pageDu('2027-01-11 10:00', '/matchs/competition/ligue-des-champions/'), await pageDu('2027-01-12 10:00', '/matchs/competition/ligue-des-champions/')];
    expect([lundi, mardi].map((p) => lu(chapitre(p, 'titre-matchs')).match(/Page mise à jour le [^.]*\./)[0])).toEqual(['Page mise à jour le lundi 11 janvier.', 'Page mise à jour le mardi 12 janvier.']);
    expect(empreinteDeLaPage(mardi.contenu)).toBe(empreinteDeLaPage(lundi.contenu));
    expect(mardi.contenu).not.toBe(lundi.contenu);
    // Un match qui change d’heure, lui, la change.
    expect(empreinteDeLaPage(lundi.contenu.replace('18:45', '19:00'))).not.toBe(empreinteDeLaPage(lundi.contenu));
  });

  test('le dimanche soir, le week-end joué : la suite, et jamais « rien ce week-end » ; le lundi, la semaine, et le week-end sans match', async () => {
    const dimanche = await pageDu('2027-01-03 20:30', FR);
    expect(h1De(dimanche)).toBe('Les prochains matchs de Premier League');
    expect(lu(programme(dimanche))).toMatch(/^Un match de Premier League ce soir \? C’est joué\. Du mardi 5 au jeudi 7 janvier 10 matchs/);
    const lundi = await pageDu('2027-01-04 09:00', FR);
    expect([h1De(lundi), lu(programme(lundi)).split(' 10 matchs')[0]]).toEqual(['Premier League cette semaine', 'Rien ce week-end. Du mardi 5 au jeudi 7 janvier']);
  });

  test('ce que la page compte s’arrête au dernier jour connu de cette compétition, jamais plus loin', async () => {
    // LaLiga n’a pas annoncé la suite : ses matchs s’arrêtent le 4 janvier dans ces données, ceux de Premier League le 31.
    const laliga = await pageDu(LUNDI, '/matchs/competition/liga/');
    expect(lu(chapitre(laliga, 'titre-matchs'))).toMatch(/10 matchs d’ici le 4 janvier 2027, à l’heure de Paris\. .*Page mise à jour le lundi 28 décembre\./);
    expect(chapitre(laliga, 'titre-jours')).toBe('');
    // Un club dont un match d’Europe se joue plus loin que ce dernier jour : la page dit ce qu’elle a, pas « d’ici le ».
    expect(lu(chapitre(await pageDu(LUNDI, '/matchs/club/real-madrid/'), 'titre-matchs'))).toMatch(/\d+ matchs au programme, à l’heure de Paris\./);
  });
});

test.describe('au premier écran', () => {
  let dossier;
  let serveur;
  const portLibre = () => new Promise((resoudre) => {
    const sonde = createServer();
    sonde.listen(0, '127.0.0.1', () => { const { port } = sonde.address(); sonde.close(() => resoudre(port)); });
  });
  test.beforeAll(async () => {
    test.setTimeout(90_000);
    dossier = mkdtempSync(path.join(tmpdir(), 'programme-en-mots-'));
    await construireLeSiteDExemple(dossier, { source: VRAIS_MATCHS, maintenant: paris(LUNDI), contenu: chargerLeContenu(racine), rendu: null });
    serveur = await demarrerServeur(await portLibre(), -1, { dossier });
  });
  test.afterAll(async () => {
    await serveur?.arreter();
    if (dossier) rmSync(dossier, { recursive: true, force: true });
  });
  const PAGES = [FR, EN, '/en/champions-league/', ...['ligue-1', 'ligue-des-champions', 'liga', 'serie-a', 'bundesliga'].map((cle) => `/matchs/competition/${cle}/`)];
  const ouvrir = async (browser, largeur, hauteur) => {
    const contexte = await browser.newContext({ viewport: { width: largeur, height: hauteur }, isMobile: largeur < 900, hasTouch: largeur < 900, reducedMotion: 'reduce', timezoneId: 'Europe/Paris' });
    const onglet = await contexte.newPage();
    await onglet.clock.setFixedTime(paris(LUNDI));
    return { contexte, onglet };
  };

  for (const [largeur, hauteur] of [[320, 640], [360, 640], [375, 667], [390, 664], [412, 732], [1280, 720]]) {
    test(`${largeur} × ${hauteur} : chaque match de la journée et le bouton se voient sans défiler, une ligne chacun`, async ({ browser }) => {
      const { contexte, onglet } = await ouvrir(browser, largeur, hauteur);
      for (const chemin of PAGES) {
        await onglet.goto(`${serveur.adresse}${chemin}`);
        await onglet.evaluate(() => document.fonts.ready);
        const vu = await onglet.evaluate(() => {
          const visible = (el) => { const b = el.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth + 1 && el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)); };
          const lignes = [...document.querySelectorAll('.horaires tbody tr')];
          const tailleDuTexte = (el) => parseFloat(getComputedStyle(el).lineHeight);
          return {
            lignes: lignes.length, cachees: lignes.filter((l) => !visible(l.lastElementChild)).map((l) => l.textContent),
            doubles: lignes.filter((l) => l.lastElementChild.getBoundingClientRect().height > tailleDuTexte(l.lastElementChild) * 1.9).map((l) => l.lastElementChild.textContent),
            petit: Math.min(...[...document.querySelectorAll('.programme :is(td, th, .rangee)')].map((el) => parseFloat(getComputedStyle(el).fontSize))),
            bouton: visible(document.querySelector('.scene__bouton')), deborde: document.documentElement.scrollWidth - innerWidth,
          };
        });
        expect(vu.lignes, chemin).toBeGreaterThanOrEqual(8);
        expect({ cachees: vu.cachees, doubles: vu.doubles, bouton: vu.bouton, deborde: vu.deborde }, chemin).toEqual({ cachees: [], doubles: [], bouton: true, deborde: 0 });
        expect(vu.petit, `${chemin} : jamais plus petit que 13 px`).toBeGreaterThanOrEqual(13);
      }
      await contexte.close();
    });
  }

  test('texte à 200 % : rien ne sort de l’écran, aucun mot n’est coupé, et le programme reste avant l’objet', async ({ browser }) => {
    for (const largeur of [320, 390]) {
      const { contexte, onglet } = await ouvrir(browser, largeur, 844);
      for (const chemin of [FR, EN, '/matchs/competition/ligue-des-champions/']) {
        await onglet.goto(`${serveur.adresse}${chemin}`);
        await onglet.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        await onglet.evaluate(() => document.fonts.ready);
        const vu = await onglet.evaluate(() => {
          const table = document.querySelector('.horaires').getBoundingClientRect();
          // Le bord droit de chaque ligne de texte du premier écran : la scène cache ce qui dépasse, un mot coupé ne se verrait pas autrement.
          const coupes = [...document.querySelectorAll('.programme :is(td, th, .rangee, .horaires__dates > *)')].filter((el) => {
            const texte = document.createRange();
            texte.selectNodeContents(el);
            return !el.closest('thead') && [...texte.getClientRects()].some((r) => r.width > 2 && r.right > innerWidth);
          }).map((el) => el.textContent);
          return { deborde: document.documentElement.scrollWidth - innerWidth, coupes, avant: table.bottom <= document.querySelector('.etal').getBoundingClientRect().top + 1 };
        });
        expect(vu, `${chemin}, ${largeur} px`).toEqual({ deborde: 0, coupes: [], avant: true });
      }
      await contexte.close();
    }
  });
});

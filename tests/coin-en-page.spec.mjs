// « La Premier League dans un bar à Paris », la page du coin de la rue, en français et en anglais (generateur/coin-en-page.mjs), sans navigateur.
// Sur les vrais matchs du 30 décembre 2026 ; les bars, inventés, disent « Exemple ».
// - le premier vrai bar prend la place de la phrase à dire au téléphone, sans autre réglage : son nom, son métro, la marche ;
// - Google : en anglais, ouverte dès aujourd’hui ; en français, avec le premier vrai bar de Paris ; un titre ne dit « où » qu’avec un bar ;
// - chaque match de la liste a son écran, à son adresse : son heure, ses bars ou sa phrase, et son jour allumé ;
// - la liste des horaires reste à sa page, qui mène à celle-ci ; les deux ne se répètent pas.
import { test, expect } from '@playwright/test';
import { texteVisible } from '../generateur/controle.mjs';
import { empreinteDeLaPage } from '../generateur/etat.mjs';
import { ressemblance, RESSEMBLANCE_MAX, suitesDeCinqMots } from '../generateur/jumelles.mjs';
import { EN, FR, LANGUES, LISTE_EN, LISTE_FR, page, paris, sansBar, siteAvec, siteDu, troisBars, unBar } from './outils/coin.mjs';

// Un nom en couleur (<em>) se lit collé à ce qui le touche : « Fulham–Arsenal ».
const lu = (html) => texteVisible((html.includes('<body') ? html : `<body>${html}`).replace(/<\/?em\b[^>]*>/g, '')).replace(/[\u00A0\u202F]/g, ' ').replace(/ (?=[,.])/g, '');
const vues = (p) => [...p.contenu.matchAll(/<article class="coin__vue[^"]*" id="([^"]+)"[\s\S]*?<\/article>/g)].map(([html, id]) => ({ id, html }));
// L’adresse d’un match porte sa date : « fulham-arsenal-2026-12-30 ».
const vue = (p, clubs) => vues(p).find((v) => v.id.startsWith(`${clubs}-20`))?.html;
const h1 = (p) => lu(p.contenu.match(/<h1[\s\S]*?<\/h1>/)[0]);
const liens = (html) => [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href.replaceAll('&amp;', '&'));
// Ce que le bouton fait dire au téléphone : en anglais seulement.
const aDire = (html) => [...html.matchAll(/ data-dire="([^"]*)"/g)].map(([, phrase]) => phrase.replaceAll('\u00A0', ' '));
const CARTE = /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/;

test.describe('le premier vrai bar prend la place de la phrase, sans autre réglage', () => {
  for (const [langue, chemin] of LANGUES) {
    test(`${langue} : sans bar, la plaque mène à la carte et la page donne la phrase ; avec un bar, son nom, son métro et la marche`, async () => {
      const [avant, apres] = [page(await sansBar(), chemin), page(await unBar(), chemin)].map((p) => vue(p, 'fulham-arsenal'));
      expect(lu(avant)).toContain('Bonjour, vous passez Fulham–Arsenal ce soir ?');
      expect(aDire(avant)).toEqual(langue === 'fr' ? [] : ['Bonjour, vous passez Fulham–Arsenal ce soir ?']);
      expect(liens(avant).filter((href) => CARTE.test(href))).toHaveLength(1);
      expect(lu(avant)).not.toContain('Exemple');

      expect(apres, 'plus de phrase à dire : la page dit où aller').not.toContain('data-dire');
      expect(lu(apres)).not.toContain('Bonjour');
      expect(liens(apres).filter((href) => CARTE.test(href)), 'plus de carte à fouiller').toEqual([]);
      expect(lu(apres)).toContain('Pub Exemple Bastille');
      expect(lu(apres)).toMatch(langue === 'fr' ? /Bastille, 4 min à pied/ : /Bastille, 4 min walk/);
      expect(lu(apres)).toContain(langue === 'fr' ? 'Un bar le diffuse, avec le son.' : 'One pub is showing it, with the sound on.');
      expect(liens(apres)).toContain('#titre-bars');
      expect(page(await unBar(), chemin).contenu).toContain('id="titre-bars"');
    });

    test(`${langue} : un seul nombre de bars à l’écran, celui du match : pastille allumée, phrase et plaque`, async () => {
      const p = page(await siteDu('deux matchs', [['bastille', 'Fulham', 'Arsenal'], ['chatelet', 'Aston Villa', 'Liverpool'], ['nord', 'Aston Villa', 'Liverpool']]), chemin);
      const allumee = (clubs) => lu(vue(p, clubs).match(/<a [^>]*aria-current="true"[^>]*>[\s\S]*?<\/a>/)[0]);
      const mots = langue === 'fr' ? ['Ce soir', 'bar'] : ['Tonight', 'pub'];
      expect(allumee('fulham-arsenal')).toBe(`${mots[0]} 1 ${mots[1]}`);
      expect(allumee('aston-villa-liverpool')).toBe(`${mots[0]} 2 ${mots[1]}s`);
      expect(allumee('man-united-sunderland'), 'aucun ne le passe : la soirée en a trois').toBe(`${mots[0]} 3 ${mots[1]}s`);
    });

    test(`${langue} : les matchs qu’aucun bar ne passe gardent leur phrase, et le disent autrement que le premier jour`, async () => {
      const leur = lu(vue(page(await unBar(), chemin), 'man-united-sunderland'));
      expect(leur).toContain('Bonjour, vous passez');
      expect(leur).toContain(langue === 'fr' ? 'Aucun bar inscrit ici ne le diffuse' : 'No pub listed here shows it');
    });

    test(`${langue} : trois bars, deux sur le papier et un lien vers tous`, async () => {
      const leur = vue(page(await troisBars(), chemin), 'fulham-arsenal');
      expect([...leur.matchAll(/class="chez__bar"/g)]).toHaveLength(2);
      expect(lu(leur)).toContain(langue === 'fr' ? 'Les 3 bars qui l’annoncent' : 'All 3 pubs');
      expect(lu(leur)).toContain(langue === 'fr' ? '3 bars le diffusent, avec le son.' : '3 pubs are showing it, with the sound on.');
    });
  }
});

test.describe('où en est l’appli', () => {
  const scene = (p) => p.contenu.match(/<section class="scene [\s\S]*?<\/section>/)[0];
  for (const [langue, chemin] of LANGUES) {
    // Au premier écran, « en test » fait douter du bar qu’on y nomme. Le bouton mène au formulaire, qui dit tout avant qu’on y laisse son adresse.
    test(`${langue} : fermée, dite là où on laisse son adresse, pas au premier écran ; ouverte, son magasin y est`, async () => {
      for (const site of [await sansBar(), await unBar()]) {
        const p = page(site, chemin);
        expect(lu(scene(p))).not.toMatch(/en test|in testing|scene__etat/);
        expect(scene(p)).toContain('href="#attente"');
        expect(lu(`<body>${p.contenu.split('id="attente"')[1]}`)).toMatch(langue === 'fr' ? /L’appli tourne déjà en test sur iPhone et Android/ : /the Baromatch app is already in testing on iPhone and Android/);
      }
      const ouverte = page(await siteDu('ouverte', [['bastille', 'Fulham', 'Arsenal']], { ouverte: true }), chemin);
      expect(lu(scene(ouverte))).toMatch(langue === 'fr' ? /Gratuite, d’abord à Paris\. Sur Google Play\./ : /Free, on Android/);
      expect(scene(ouverte)).not.toContain('href="#attente"');
    });
  }
});

test.describe('un bar, et ce que la page en dit', () => {
  test('pendant le match de ce bar, elle le nomme encore, et ne dit pas qu’aucun bar n’est là', async () => {
    const site = await siteDu('pendant', [['bastille', 'Fulham', 'Arsenal']], { quand: '2026-12-30 21:40' });
    for (const [langue, chemin] of LANGUES) {
      const p = page(site, chemin);
      expect(lu(p.contenu), langue).toContain('Pub Exemple Bastille');
      expect(lu(p.contenu), langue).not.toMatch(/No pub listed yet|Aucun bar n’a encore donné/);
      expect([p.titre, p.indexable], langue).toEqual([page(await unBar(), chemin).titre, true]);
    }
  });

  test('un bar ne passe pas tous les matchs : rien n’en promet un derrière chaque affiche', async () => {
    const intro = (p) => lu(p.contenu.match(/id="titre-matchs"[\s\S]*?<\/p>/)[0]);
    // Son seul match est le dernier du calendrier, loin des jours que la page montre.
    const loin = await siteDu('loin', [['bastille', 'Fulham', 'Arsenal']], {
      change: (brut) => { brut.matchNights[0].match.id = brut.matches.filter((m) => m.league === 'Premier League').toSorted((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt)).at(-1).id; },
    });
    for (const [langue, chemin] of LANGUES) {
      expect(intro(page(await unBar(), chemin)), langue).toContain(langue === 'fr' ? 'le bar qui le diffuse, s’il y en a un.' : 'the pub showing it, if one is listed.');
      expect(lu(page(loin, chemin).contenu), langue).toContain('Pub Exemple Bastille');
      expect(intro(page(loin, chemin)), langue).toBe(intro(page(await sansBar(), chemin)));
    }
  });
});

test.describe('Google', () => {
  test('« ce soir » ne vaut qu’un jour : une nuit sans match, un moteur ne croit pas que la page a changé ; un premier bar, si', async () => {
    const [avant, apres] = await Promise.all(['2026-12-31 14:10', '2027-01-01 00:10'].map((quand) => siteDu(quand, [], { quand })));
    for (const [langue, chemin] of LANGUES) {
      expect(page(apres, chemin).contenu, langue).not.toBe(page(avant, chemin).contenu);
      expect(empreinteDeLaPage(page(apres, chemin).contenu), langue).toBe(empreinteDeLaPage(page(avant, chemin).contenu));
      expect(empreinteDeLaPage(page(await unBar(), chemin).contenu), langue).not.toBe(empreinteDeLaPage(page(await sansBar(), chemin).contenu));
    }
  });

  test('en anglais, ouverte sans bar ; en français, avec le premier vrai bar de Paris, et lui seul', async () => {
    const ouvertes = async (site) => LANGUES.map(([, chemin]) => page(site, chemin).indexable);
    expect(await ouvertes(await sansBar())).toEqual([false, true]);
    expect(await ouvertes(await unBar())).toEqual([true, true]);
    expect(await ouvertes(await siteDu('lyon', [['lyon', 'Fulham', 'Arsenal']])), 'un bar de Lyon n’ouvre pas « à Paris »').toEqual([false, true]);
    for (const [, chemin] of LANGUES) expect(lu(page(await siteDu('lyon'), chemin).contenu)).not.toContain('Exemple');
  });

  test('un titre ne dit « où », ni « qui diffusent », qu’avec un vrai bar', async () => {
    const titres = async (site) => LANGUES.map(([, chemin]) => page(site, chemin).titre.replace(' — Baromatch', ''));
    expect(await titres(await sansBar())).toEqual(['Premier League dans un bar à Paris : quoi demander', 'Premier League in a Paris pub: kick-off times, what to say']);
    expect(await titres(await unBar())).toEqual(['Bars qui diffusent la Premier League à Paris', 'Where to watch the Premier League in Paris']);
  });

  test('jumelles : le lien visible dès qu’elles existent, hreflang quand les deux sont ouvertes', async () => {
    for (const [nom, hreflang] of [['sans bar', false], ['un bar', true]]) {
      const site = await siteDu(nom);
      const [fr, en] = [page(site, FR), page(site, EN)];
      expect(liens(fr.contenu), nom).toContain(EN);
      expect(liens(en.contenu), nom).toContain(FR);
      for (const p of [fr, en]) expect(/rel="alternate" hreflang="en"/.test(p.contenu), `${nom} ${p.chemin}`).toBe(hreflang);
    }
  });

  test('un creux du calendrier ne ferme pas la page anglaise ; sans match ni passé, elle attend', async () => {
    const vide = (listes) => { listes.matches = listes.matches.filter((m) => m.league !== 'Premier League'); };
    const anciens = (ouvertes) => ({ matchs: [], bars: [], clubs: [], adresses: {}, competitions: { 'premier-league': paris('2026-12-28 21:00') }, ouvertes: new Set(ouvertes) });
    const [jamais, dejaOuverte] = [await siteAvec([], { change: vide }), await siteAvec([], { change: vide, anciens: anciens([EN]) })];
    expect(page(jamais, EN).indexable).toBe(false);
    expect(page(dejaOuverte, EN).indexable).toBe(true);
    expect(h1(page(jamais, EN))).toBe('Premier League in a Paris pub');
    expect(lu(page(jamais, EN).contenu)).toContain('No match announced yet');
    expect(h1(page(jamais, FR))).toBe('La Premier League dans un bar à Paris');
  });
});

test.describe('chaque match a son écran', () => {
  for (const [langue, chemin] of LANGUES) {
    test(`${langue} : le premier est celui de ce soir ; la liste mène aux autres, chacun une fois, avec son jour`, async () => {
      const p = page(await sansBar(), chemin);
      const ecrans = vues(p);
      expect(ecrans[0].id, 'le club le plus suivi au prochain coup d’envoi').toBe('fulham-arsenal-2026-12-30');
      expect(ecrans, 'sept ce soir, un vendredi, sept samedi, deux dimanche').toHaveLength(17);
      const ids = [...p.contenu.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
      expect(ids.filter((id, i) => ids.indexOf(id) !== i), 'un identifiant écrit deux fois').toEqual([]);

      const liste = p.contenu.match(/<section class="[^"]*" aria-labelledby="titre-matchs">[\s\S]*?<\/section>/)[0];
      const menes = liens(liste).filter((href) => href.startsWith('#'));
      expect(menes.toSorted()).toEqual(ecrans.map((v) => `#${v.id}`).toSorted());
      for (const href of new Set(liens(p.contenu).filter((h) => h.startsWith('#')))) expect(ids, href).toContain(href.slice(1));

      // Le grand titre dit le jour du match de l’écran, et sa pastille est allumée.
      const samedi = vue(p, 'arsenal-ipswich-town');
      expect(lu(samedi)).toMatch(langue === 'fr' ? /La Premier League samedi à Paris/ : /Premier League Saturday in Paris/);
      expect(lu(samedi.match(/<a [^>]*aria-current="true"[^>]*>[\s\S]*?<\/a>/)[0])).toMatch(langue === 'fr' ? /^Sam\. 2 7 matchs$/ : /^Sat 2 7 matches$/);
      expect(lu(samedi)).toContain('Bonjour, vous passez Arsenal–Ipswich samedi ?');
      expect(lu(samedi)).toContain(langue === 'fr' ? 'À 16:00.' : '4:00 pm here, 3:00 pm in the UK.');
      expect(lu(samedi), 'le jour, déjà dans le titre, n’est pas redit').not.toMatch(/Samedi à \d|Saturday,/);
      expect([...p.contenu.matchAll(/<h1/g)], 'un seul h1').toHaveLength(1);
    });
  }

  test('ce qui n’est vrai qu’aujourd’hui ne part pas dans l’extrait d’un moteur', async () => {
    for (const [, chemin] of LANGUES) expect(page(await sansBar(), chemin).contenu).toContain('<section class="scene scene--coin" data-nosnippet>');
  });

  test('dans la phrase, le club le plus suivi des deux porte le rouge ou le bleu de son maillot ; un maillot blanc ou noir reste à l’encre', async () => {
    const p = page(await sansBar(), EN);
    const encre = (clubs) => vue(p, clubs).match(/<p class="coin__dire"[\s\S]*?<\/p>/)[0].match(/<em class="coin__(\w+)">([^<]+)<\/em>/)?.slice(1);
    expect(encre('fulham-arsenal')).toEqual(['rouge', 'Arsenal']);
    expect(encre('ipswich-town-chelsea')).toEqual(['bleu', 'Chelsea']);
    expect(encre('newcastle-nottingham-forest'), 'Newcastle est noir et blanc').toBeUndefined();
  });

  test('en anglais, un lien vers une page en français le dit, bar compris', async () => {
    const { contenu } = page(await troisBars(), EN);
    const muets = [...contenu.matchAll(/<a [^>]*href="(\/[^"]*)"[^>]*>/g)].filter(([balise, href]) => !href.startsWith('/en/') && !balise.includes('hreflang="fr"')).map(([, href]) => href);
    expect(muets.filter((href) => !/\.(ics|jpg|png|webp)$/.test(href))).toEqual([]);
  });

  test('un match reporté n’a ni ligne ni écran : on n’appelle pas un bar pour lui (la page des horaires le dit)', async () => {
    const site = await siteAvec([], { change: ({ matches }) => { matches.find((m) => m.league === 'Premier League' && m.homeTeam.includes('Leeds') && m.awayTeam.includes('Everton')).status = 'POSTPONED'; } });
    const p = page(site, EN);
    expect(vue(p, 'leeds-united-everton')).toBeUndefined();
    expect(lu(p.contenu)).not.toContain('Leeds');
    expect(lu(page(site, LISTE_EN).contenu)).toMatch(/Leeds.{0,60}[Pp]ostponed/);
  });
});

test.describe('la liste des horaires reste à sa page', () => {
  test('en anglais, un vrai bar ne change pas son titre, et sa ligne d’aide mène à celle-ci', async () => {
    const [avant, apres] = [page(await sansBar(), LISTE_EN), page(await unBar(), LISTE_EN)];
    expect(apres.titre).toBe(avant.titre);
    expect(h1(apres)).toBe(h1(avant));
    for (const p of [avant, apres]) expect(liens(p.contenu.match(/<p class="scene__fait">[\s\S]*?<\/p>/)[0])).toEqual([EN]);
    expect(liens(page(await sansBar(), EN).contenu)).toContain(LISTE_EN);
    expect(liens(page(await sansBar(), FR).contenu)).toContain(LISTE_FR);
  });

  test('en français, dès le premier vrai bar, sa ligne mène à celle-ci : c’est là que le bar a son nom au premier écran', async () => {
    const saLigne = (p) => liens(p.contenu.match(/<a [^>]*>[^<]*(?:bar annonce|bars annoncent) au moins un[^<]*<\/a>/)?.[0] ?? '');
    expect(saLigne(page(await unBar(), LISTE_FR))).toEqual([FR]);
    expect(liens(page(await sansBar(), LISTE_FR).contenu), 'fermée à Google, elle attend son premier bar').not.toContain(FR);
    // Un bar d’une autre ville n’est pas sur la page de Paris : la ligne descend jusqu’à lui.
    expect(saLigne(page(await siteDu('lyon', [['lyon', 'Fulham', 'Arsenal']]), LISTE_FR))).toEqual(['#titre-bars']);
  });

  test('les deux pages d’une langue ne se répètent pas : moins de soixante pour cent en commun, sans bar comme avec', async () => {
    for (const site of [await sansBar(), await troisBars()]) {
      for (const [langue, chemin, liste] of LANGUES) expect(ressemblance(...[chemin, liste].map((c) => suitesDeCinqMots(page(site, c).contenu))), langue).toBeLessThan(RESSEMBLANCE_MAX);
    }
  });
});

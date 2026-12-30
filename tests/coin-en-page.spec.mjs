// « La Premier League dans un bar à Paris », la page du coin de la rue, en français et en anglais (generateur/coin-en-page.mjs), sans navigateur.
// Sur les vrais matchs du 30 décembre 2026 ; les bars, inventés, disent « Exemple ».
// - le premier vrai bar prend la place de la phrase à dire au téléphone, sans autre réglage : son nom, son métro, la marche ;
// - Google : en anglais, ouverte dès aujourd’hui ; en français, avec le premier vrai bar de Paris ; un titre ne dit « où » qu’avec un bar ;
// - chaque match de la liste a son écran, à son adresse : son heure, ses bars ou sa phrase, et son jour allumé ;
// - la liste des horaires reste à sa page, qui mène à celle-ci ; les deux ne se répètent pas.
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { ressemblance, RESSEMBLANCE_MAX, suitesDeCinqMots } from '../generateur/jumelles.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { lireLaSource } from '../generateur/sources.mjs';
import { racine } from './outils/environnement.mjs';

const VRAIS_MATCHS = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
const paris = (quand) => Date.parse(`${quand.replace(' ', 'T')}:00+01:00`);
const APRES_MIDI = '2026-12-30 14:10';
const FR = '/matchs/competition/premier-league/bars-a-paris/';
const EN = '/en/premier-league/pubs-in-paris/';
const LISTE_FR = '/matchs/competition/premier-league/';
const LISTE_EN = '/en/premier-league/';
const LANGUES = [['fr', FR, LISTE_FR], ['en', EN, LISTE_EN]];

const metro = (station, lines, walkMinutes) => ({ station, lines, walkMinutes, attribution: '© les contributeurs d’OpenStreetMap' });
const BARS = {
  bastille: { name: 'Pub Exemple Bastille', address: '12 Rue Exemple, 75011 Paris', lat: 48.8542, lng: 2.3722, transit: metro('Bastille', ['1', '5', '8'], 4), features: { screens: 6, sound: true } },
  chatelet: { name: 'Pub Exemple Châtelet', address: '3 Rue Exemple, 75001 Paris', lat: 48.8592, lng: 2.3462, transit: metro('Châtelet', ['1', '4', '7', '11', '14'], 3), features: { screens: 4, sound: true } },
  nord: { name: 'Bar Exemple du Nord', address: '40 Rue Exemple, 75010 Paris', lat: 48.8799, lng: 2.3547, transit: metro('Gare du Nord', ['4', '5'], 5), features: { screens: 3, sound: true } },
  lyon: { name: 'Bar Exemple de Lyon', address: '5 Rue Exemple, 69001 Lyon', lat: 45.767, lng: 4.834, transit: null, features: { screens: 2 } },
};
// soirees : [bar, club à domicile, club à l’extérieur]. Rien d’autre ne change : ni un mot, ni un réglage.
const siteAvec = async (soirees = [], { quand = APRES_MIDI, change = () => {}, anciens } = {}) => {
  const brut = structuredClone(await lireLaSource(VRAIS_MATCHS));
  const cles = [...new Set(soirees.map(([bar]) => bar))];
  brut.bars = cles.map((cle) => { const { transit, ...bar } = BARS[cle]; return { id: `x-${cle}`, isActive: true, ...bar }; });
  brut.matchNights = soirees.map(([bar, domicile, exterieur], i) => {
    const { id } = brut.matches.find((m) => m.league === 'Premier League' && m.homeTeam.includes(domicile) && m.awayTeam.includes(exterieur) && Date.parse(m.startAt) > paris(quand));
    return { id: `n-${i}`, status: 'OPEN', bar: { id: `x-${bar}`, transit: BARS[bar].transit }, match: { id }, offer: null };
  });
  change(brut);
  return construireEnMemoire({ brut, maintenant: paris(quand), racine, contenu: { ...chargerLeContenu(racine), publies: cles.map((cle) => `x-${cle}`) }, ...(anciens ? { anciens } : {}) });
};
const sites = new Map();
const siteDu = (nom, ...reste) => { if (!sites.has(nom)) sites.set(nom, siteAvec(...reste)); return sites.get(nom); };
const sansBar = () => siteDu('sans bar');
const unBar = () => siteDu('un bar', [['bastille', 'Fulham', 'Arsenal']]);
const troisBars = () => siteDu('trois bars', [['bastille', 'Fulham', 'Arsenal'], ['chatelet', 'Fulham', 'Arsenal'], ['nord', 'Fulham', 'Arsenal'], ['chatelet', 'Aston Villa', 'Liverpool']]);
const page = (site, chemin) => {
  const refusee = site.refusees.find((p) => p.chemin === chemin);
  expect(refusee?.erreurs, chemin).toBeUndefined();
  const trouvee = site.pages.find((p) => p.chemin === chemin);
  expect(trouvee, chemin).toBeTruthy();
  return trouvee;
};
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

test.describe('Google', () => {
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
      expect(lu(samedi)).toContain(langue === 'fr' ? 'Samedi à 16:00.' : 'Saturday, 4:00 pm here, 3:00 pm in the UK.');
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

  test('les deux pages d’une langue ne se répètent pas : moins de soixante pour cent en commun, sans bar comme avec', async () => {
    for (const site of [await sansBar(), await troisBars()]) {
      for (const [langue, chemin, liste] of LANGUES) expect(ressemblance(...[chemin, liste].map((c) => suitesDeCinqMots(page(site, c).contenu))), langue).toBeLessThan(RESSEMBLANCE_MAX);
    }
  });
});

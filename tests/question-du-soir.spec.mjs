// « Le PSG joue ce soir ? Rien au programme. Le prochain : » (generateur/question-du-soir.mjs) : la question que se pose un fan, et sa
// réponse, au premier écran de la page d’un club de la liste ou d’une compétition, au-dessus du match qui finit la phrase. Heure par heure,
// à Paris : la veille, à minuit pile, le jour du match, pendant, après ; une heure à confirmer, un match reporté, une trêve, aucun match au
// programme. Jamais « Non » pour un soir vide : un amical, ou un match que la liste de l’appli n’a pas, se joue peut-être. Puis sur les
// pages, avec les vrais matchs de décembre et de janvier : une seule phrase, rien de répété, la réponse hors de l’extrait d’un moteur ; et
// dans un navigateur : jamais sous le sous-bock qui compte, et le bouton reste entier au premier écran d’un téléphone.
import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';
import { demarrerServeur } from './outils/serveur.mjs';
import { construireLeSiteDExemple } from './outils/site-genere.mjs';
import { chargerLeContenu } from '../generateur/contenu.mjs';
import { texteVisible } from '../generateur/controle.mjs';
import { DUREE_MATCH_MS } from '../generateur/donnees.mjs';
import { questionDuSoir, sujetDe } from '../generateur/question-du-soir.mjs';
import { etatDuMatch } from '../generateur/scene.mjs';
import { construireEnMemoire } from '../generateur/site.mjs';
import { TEXTES_SUIVRE } from '../generateur/suivre.mjs';

// Un instant à l’heure de Paris, l’hiver (+01:00).
const a = (instant) => Date.parse(`${instant}${/:\d\d:\d\d$/.test(instant) ? '' : ':00'}+01:00`);
const match = (quand, domicile, exterieur, plus = {}) => ({
  debut: a(quand), competition: 'Ligue 1', heureConfirmee: true, statut: null, domicile: { court: domicile }, exterieur: { court: exterieur }, ...plus,
});
// La phrase entière, telle que la page l’écrit avant le match : la question, la réponse, la suite. Le prochain match est celui de la page
// (suivre.mjs) : le premier qui n’a ni commencé, ni été reporté.
const phrase = (sujet, matchs, instant) => {
  const maintenant = a(instant);
  const prochain = matchs.filter((m) => !m.statut && etatDuMatch(m, maintenant) === '' && m.debut + DUREE_MATCH_MS > maintenant).sort((x, y) => x.debut - y.debut)[0] ?? null;
  const { question, reponse, suite } = questionDuSoir({ matchs, prochain, maintenant, sujet, t: TEXTES_SUIVRE });
  return [question, reponse, suite].filter(Boolean).join(' ').replace(/\u00A0/g, ' ');
};
const verifier = (sujet, cas) => {
  for (const [quoi, matchs, instant, attendu] of cas) expect(phrase(sujet, matchs, instant), `${quoi} (${instant})`).toBe(attendu);
};

const LENS_PSG = match('2027-01-03T20:45', 'Lens', 'PSG');
const COUPE = match('2027-01-09T21:00', 'Concarneau', 'PSG', { competition: 'Coupe de France' });
const PSG = { club: 'Le PSG' };
const LIGUE_1 = { competition: 'Ligue 1' };

test.describe('la réponse, d’après les données et l’heure de Paris', () => {
  test('un club : la veille, à minuit pile, le jour, pendant, après, et le lendemain', () => {
    const matchs = [COUPE, LENS_PSG];
    verifier(PSG, [
      ['la veille, à la dernière seconde', matchs, '2027-01-02T23:59:59', 'Le PSG joue ce soir ? Rien au programme. Le prochain :'],
      ['à minuit pile, le jour du match', matchs, '2027-01-03T00:00:00', 'Le PSG joue ce soir ? Oui :'],
      ['l’après-midi', matchs, '2027-01-03T14:00', 'Le PSG joue ce soir ? Oui :'],
      ['la dernière minute avant le coup d’envoi', matchs, '2027-01-03T20:44', 'Le PSG joue ce soir ? Oui :'],
      ['le coup d’envoi', matchs, '2027-01-03T20:45', 'Le PSG joue ce soir ? Oui : Lens – PSG, depuis 20:45. Le prochain :'],
      ['la dernière minute du match', matchs, '2027-01-03T22:59', 'Le PSG joue ce soir ? Oui : Lens – PSG, depuis 20:45. Le prochain :'],
      ['le match fini', matchs, '2027-01-03T23:00', 'Le PSG joue ce soir ? C’est joué : Lens – PSG. Le prochain :'],
      ['à minuit, le lendemain', matchs, '2027-01-04T00:00:00', 'Le PSG joue ce soir ? Rien au programme. Le prochain :'],
    ]);
  });

  test('« ce soir » dès 17 h, « aujourd’hui » plus tôt ou à une heure à confirmer', () => {
    verifier({ club: 'L’OL' }, [
      ['à 15 h', [match('2027-01-03T15:00', 'Le Mans', 'OL')], '2027-01-03T10:00', 'L’OL joue aujourd’hui ? Oui :'],
      ['joué l’après-midi, lu le soir', [match('2027-01-03T15:00', 'Le Mans', 'OL'), match('2027-01-17T20:45', 'OL', 'Lorient')], '2027-01-03T20:00', 'L’OL joue aujourd’hui ? C’est joué : Le Mans – OL. Le prochain :'],
      ['à 17 h', [match('2027-01-02T17:00', 'Brest', 'OL')], '2027-01-02T10:00', 'L’OL joue ce soir ? Oui :'],
      ['une minute plus tôt', [match('2027-01-02T16:59', 'Brest', 'OL')], '2027-01-02T10:00', 'L’OL joue aujourd’hui ? Oui :'],
      ['l’heure à confirmer', [match('2027-01-03T20:45', 'Lens', 'OL', { heureConfirmee: false })], '2027-01-03T10:00', 'L’OL joue aujourd’hui ? Oui :'],
      // Son heure provisoire est passée : la page ne montre plus ce match, elle ne dit pas pour autant « Rien au programme ».
      ['l’heure jamais confirmée', [match('2027-01-03T12:00', 'Lens', 'OL', { heureConfirmee: false }), match('2027-01-17T20:45', 'OL', 'Lorient')], '2027-01-03T18:00',
        'L’OL joue aujourd’hui ? Oui : Lens – OL, heure à confirmer. Le prochain :'],
    ]);
  });

  test('un match reporté ou annulé ce jour-là : « Non », et lequel', () => {
    for (const [statut, dit] of [['reporte', 'reporté'], ['annule', 'annulé']]) {
      const matchs = [{ ...LENS_PSG, statut }, COUPE];
      verifier(PSG, [
        ['le jour prévu', matchs, '2027-01-03T18:00', `Le PSG joue ce soir ? Non : Lens – PSG est ${dit}. Le prochain :`],
        ['à l’heure prévue', matchs, '2027-01-03T21:30', `Le PSG joue ce soir ? Non : Lens – PSG est ${dit}. Le prochain :`],
        ['la veille', matchs, '2027-01-02T18:00', 'Le PSG joue ce soir ? Rien au programme. Le prochain :'],
        ['le lendemain', matchs, '2027-01-04T18:00', 'Le PSG joue ce soir ? Rien au programme. Le prochain :'],
      ]);
    }
  });

  test('après minuit, un match de coupe commencé la veille se joue encore', () => {
    const matchs = [match('2027-01-10T21:10', 'Thaon', 'OM', { competition: 'Coupe de France' }), match('2027-01-15T20:45', 'OM', 'Lille')];
    verifier({ club: 'L’OM' }, [
      ['à 0 h 05', matchs, '2027-01-11T00:05', 'L’OM joue ce soir ? Oui : Thaon – OM, depuis hier, 21:10. Le prochain :'],
      ['à 0 h 10, trois heures après son coup d’envoi', matchs, '2027-01-11T00:10', 'L’OM joue ce soir ? Rien au programme. Le prochain :'],
    ]);
  });

  test('plus aucun match au programme : la question, sans réponse ni « Le prochain » ; la page le dit elle-même', () => {
    verifier(PSG, [
      ['aucun match connu', [], '2027-01-05T18:00', 'Le PSG joue ce soir ?'],
      ['le dernier, passé', [LENS_PSG], '2027-01-05T18:00', 'Le PSG joue ce soir ?'],
      ['le dernier, le soir même', [LENS_PSG], '2027-01-03T18:00', 'Le PSG joue ce soir ? Oui :'],
      // La page montre alors ce match-là, avec « Commencé à 20:45 » : il finit la phrase.
      ['le dernier, qui se joue', [LENS_PSG], '2027-01-03T21:00', 'Le PSG joue ce soir ? Oui :'],
      ['le dernier, joué', [LENS_PSG], '2027-01-03T23:30', 'Le PSG joue ce soir ? C’est joué : Lens – PSG.'],
      ['le dernier, reporté', [{ ...LENS_PSG, statut: 'reporte' }], '2027-01-03T18:00', 'Le PSG joue ce soir ? Non : Lens – PSG est reporté.'],
    ]);
  });

  test('une compétition : un match, plusieurs, tous commencés, tous joués ; jamais leur nombre', () => {
    const samedi = [match('2027-01-02T17:00', 'Brest', 'OM'), match('2027-01-02T21:00', 'Monaco', 'Nice'), match('2027-01-02T21:00', 'Troyes', 'Rennes')];
    const vendredi = match('2027-01-15T20:45', 'OM', 'Lille');
    const matchs = [...samedi, match('2027-01-03T15:00', 'Le Mans', 'OL'), vendredi, match('2027-01-16T19:00', 'Rennes', 'Lens')];
    verifier(LIGUE_1, [
      ['un samedi à plusieurs matchs', matchs, '2027-01-02T10:00', 'Un match de Ligue 1 ce soir ? Oui, plusieurs. Le prochain :'],
      ['le premier se joue, deux restent', matchs, '2027-01-02T18:00', 'Un match de Ligue 1 ce soir ? Oui, plusieurs. Le prochain :'],
      ['tous ont commencé', matchs, '2027-01-02T21:30', 'Un match de Ligue 1 ce soir ? Oui, depuis 21:00. Le prochain :'],
      ['tous sont joués', matchs, '2027-01-02T23:30', 'Un match de Ligue 1 ce soir ? C’est joué. Le prochain :'],
      ['un seul match le vendredi', matchs, '2027-01-15T10:00', 'Un match de Ligue 1 ce soir ? Oui :'],
      ['il se joue', matchs, '2027-01-15T21:00', 'Un match de Ligue 1 ce soir ? Oui : OM – Lille, depuis 20:45. Le prochain :'],
      ['il est joué', matchs, '2027-01-15T23:30', 'Un match de Ligue 1 ce soir ? C’est joué : OM – Lille. Le prochain :'],
      ['un seul reste, l’autre est reporté', [{ ...samedi[0], statut: 'reporte' }, samedi[1]], '2027-01-02T18:00', 'Un match de Ligue 1 ce soir ? Oui :'],
      ['le seul est reporté', [{ ...vendredi, statut: 'reporte' }, matchs.at(-1)], '2027-01-15T18:00', 'Un match de Ligue 1 ce soir ? Non : OM – Lille est reporté. Le prochain :'],
      ['tous sont reportés ou annulés', [{ ...samedi[1], statut: 'reporte' }, { ...samedi[2], statut: 'annule' }, matchs[3]], '2027-01-02T18:00',
        'Un match de Ligue 1 ce soir ? Non : les matchs du jour sont reportés ou annulés. Le prochain :'],
      ['la dernière journée, tous commencés, aucun après', samedi.slice(1), '2027-01-02T21:30', 'Un match de Ligue 1 ce soir ? Oui, depuis 21:00.'],
    ]);
    // Le nombre de matchs du soir ne se dit jamais : d’une coupe d’Europe, le programme ne connaît parfois que ceux des clubs français.
    expect(Object.values(TEXTES_SUIVRE.ceSoir).join(' ')).not.toMatch(/\{n\}|\{matchs\}/);
  });

  test('un championnat en pause, jusqu’à son premier match : « Pas avant la reprise : » ; une coupe d’Europe attend son prochain tour, un club son prochain match', () => {
    const treve = [match('2026-12-13T20:45', 'OL', 'OM'), match('2027-01-02T17:00', 'Brest', 'OM'), LENS_PSG];
    verifier(LIGUE_1, [
      ['le dernier soir avant la trêve', treve, '2026-12-13T23:30', 'Un match de Ligue 1 ce soir ? C’est joué : OL – OM. Le prochain :'],
      ['pendant la trêve', treve, '2026-12-23T18:00', 'Un match de Ligue 1 ce soir ? Pas avant la reprise :'],
      ['la semaine de la reprise, celle où on la cherche', treve, '2026-12-30T12:00', 'Un match de Ligue 1 ce soir ? Pas avant la reprise :'],
      ['le jour de la reprise', treve, '2027-01-02T12:00', 'Un match de Ligue 1 ce soir ? Oui :'],
      ['le lendemain matin', treve, '2027-01-03T09:00', 'Un match de Ligue 1 ce soir ? Oui :'],
      ['un seul week-end sans match n’est pas une trêve', [match('2026-12-13T20:45', 'OL', 'OM'), match('2026-12-26T17:00', 'Brest', 'OM')], '2026-12-20T12:00', 'Un match de Ligue 1 ce soir ? Rien au programme. Le prochain :'],
    ]);
    const europe = [match('2027-01-19T18:45', 'Bodø/Glimt', 'Atlético', { competition: 'Ligue des champions' })];
    expect(phrase({ competition: 'Ligue des champions' }, europe, '2026-12-23T18:00')).toBe('Un match de Ligue des champions ce soir ? Rien au programme. Le prochain :');
    expect(phrase(PSG, treve, '2026-12-23T18:00')).toBe('Le PSG joue ce soir ? Rien au programme. Le prochain :');
  });

  test('le club, sujet de la phrase, avec son article', () => {
    expect(['du PSG', 'de l’OM', 'de Lens', 'd’Arsenal', 'de la Juventus'].map(sujetDe)).toEqual(['Le PSG', 'L’OM', 'Lens', 'Arsenal', 'La Juventus']);
    // Chaque club de la liste : le sien, tel qu’on le dit.
    expect(Object.values(TEXTES_SUIVRE.clubs).map((c) => sujetDe(c.de))).toEqual(['Le PSG', 'L’OM', 'L’OL', 'Lille', 'Lens', 'Monaco', 'Nice', 'Rennes']);
  });
});

// ---------- Sur les pages, avec les vrais matchs du 19 décembre 2026 au 31 janvier 2027 ----------
const VRAIS_MATCHS = `scenario:${path.join(racine, 'tests', 'donnees', 'semaine-reelle.json')}`;
const lire = (instant) => construireEnMemoire({ source: VRAIS_MATCHS, maintenant: a(instant), racine, contenu: chargerLeContenu(racine) });
const lu = (html) => texteVisible(`<body>${html}`).replace(/\u00A0/g, ' ');
const sceneDe = (site, chemin) => site.pages.find((p) => p.chemin === chemin).contenu.match(/<section class="scene [\s\S]*?<\/section>/)[0];
const phraseDe = (site, chemin) => lu(sceneDe(site, chemin).match(/<p class="regarder-quand">[\s\S]*?<\/p>/)[0]);
// Le programme d’une compétition, au premier écran (competition.mjs) : la question, les dates de la journée et ses matchs, un par ligne.
const programmeDe = (site, chemin) => sceneDe(site, chemin).match(/<div class="programme">\n[\s\S]*?\n<\/div>/)[0];

test.describe('sur les pages', () => {
  test('la question, la réponse et le match font une seule phrase, dite une fois', async () => {
    const [treve, soir, pendant] = [await lire('2026-12-23T18:00'), await lire('2027-01-03T18:00'), await lire('2027-01-03T21:30')];
    expect(phraseDe(treve, '/matchs/club/psg/')).toBe('Le PSG joue ce soir ? Rien au programme. Le prochain : Lens – PSG Dimanche 3 janvier à 20:45 Heure de Paris, à l’extérieur, en Ligue 1');
    expect(phraseDe(soir, '/matchs/club/psg/')).toBe('Le PSG joue ce soir ? Oui : Lens – PSG Dimanche 3 janvier à 20:45 Heure de Paris, à l’extérieur, en Ligue 1');
    expect(phraseDe(pendant, '/matchs/club/psg/')).toMatch(/^Le PSG joue ce soir \? Oui : Lens – PSG, depuis 20:45\. Le prochain : (?!Lens – PSG).+ janvier à \d\d:\d\d /);
    // Une compétition : la journée qui vient (un championnat à l’arrêt le dit d’abord), puis la question. Un soir de match, la question passe devant, et la journée d’après la suit.
    const ligue1 = (site) => lu(programmeDe(site, '/matchs/competition/ligue-1/'));
    expect(ligue1(treve)).toMatch(/^Pas de match ce week-end : c’est la trêve\. Reprise : samedi 2 et dimanche 3 janvier, 9 matchs .*17:00 Brest – OM .*20:45 Lens – PSG Un match de Ligue 1 ce soir \? Pas avant la reprise\.$/);
    expect(ligue1(soir)).toMatch(/^Un match de Ligue 1 ce soir \? Oui : Lens – PSG, à 20:45\. .*20:45 Lens – PSG (?:(?!Lens – PSG).)*$/);
    expect(ligue1(pendant)).toMatch(/^Un match de Ligue 1 ce soir \? Oui : Lens – PSG ?, à 20:45\. (?:(?!Lens – PSG).)* 9 matchs (?:(?!Lens – PSG).)*$/);
    for (const site of [treve, soir, pendant]) {
      for (const p of site.pages.filter((x) => ['club', 'competition'].includes(x.type))) {
        expect(lu(sceneDe(site, p.chemin)).match(/Le prochain :|la reprise :/g)?.length ?? 0, p.chemin).toBeLessThanOrEqual(1);
      }
    }
  });

  test('chaque club de la liste et chaque compétition répond ; aucun autre club : il peut jouer une coupe que Baromatch ne suit pas', async () => {
    const site = await lire('2026-12-23T18:00');
    const avec = site.pages.filter((p) => p.contenu.includes('class="prochain__question"')).map((p) => p.chemin);
    expect(avec.sort()).toEqual([
      ...Object.keys(TEXTES_SUIVRE.clubs).map((cle) => `/matchs/club/${cle}/`), ...Object.values(TEXTES_SUIVRE.competitions).map((c) => `/matchs/competition/${c.cle}/`),
      // Les deux compétitions qui ont leur page en anglais posent la même question, dans leurs mots.
      '/en/premier-league/', '/en/champions-league/',
    ].sort());
    // Les autres clubs gardent leur première ligne d’avant.
    expect(phraseDe(site, '/matchs/club/arsenal/')).toMatch(/^Le prochain : /);
  });

  test('sans match au programme : la question, puis ce que la page sait', async () => {
    const site = await lire('2026-12-23T18:00');
    const fait = lu(sceneDe(site, '/matchs/competition/ligue-conference/').match(/<p class="scene__fait">[\s\S]*?<\/p>/)[0]);
    expect(fait).toBe('Un match de Ligue Conférence ce soir ? Rien au programme. Barrages aller : jeudi 18 février. Les matchs et leurs heures arrivent ici dès qu’on les a vérifiés.');
  });

  // Un moteur montre l’extrait d’une page des jours après l’avoir lue : il n’y trouve que ce qui sera encore vrai. Sur la page d’une compétition,
  // la question reste dehors avec sa réponse : seule, elle ne dit rien.
  test('la réponse, vraie ce jour-là seulement, reste hors de l’extrait d’un moteur ; les matchs, avec leur jour, y sont', async () => {
    for (const instant of ['2026-12-23T18:00', '2027-01-02T21:30', '2027-01-03T21:30', '2027-01-03T23:30']) {
      const site = await lire(instant);
      for (const chemin of ['/matchs/club/psg/', '/matchs/club/monaco/', '/matchs/competition/ligue-1/']) {
        const competition = chemin.includes('/competition/');
        const bloc = competition ? programmeDe(site, chemin) : sceneDe(site, chemin).match(/<p class="regarder-quand">[\s\S]*?<\/p>/)[0];
        const reponse = lu(bloc.match(competition ? /<span class="prochain__reponse">([\s\S]+?)<\/span>/ : /<span class="prochain__reponse" data-nosnippet>([^<]+)<\/span>/)[1]);
        expect(reponse, `${chemin} (${instant})`).toMatch(/^(?:Rien au programme|Pas avant|Oui|C’est joué)/);
        const extrait = lu(bloc.replace(/<(span|div)[^>]* data-nosnippet>[\s\S]*?<\/\1>/g, ''));
        if (competition) {
          // Les dates de la journée, le compte et chaque match, à son jour et à son heure ; ni « oui », ni « rien », ni « le prochain ».
          expect(extrait, `${chemin} (${instant})`).toMatch(/\d+(?:er)? janvier ?[:,] \d+ matchs? .*(?:Samedi|Dimanche) \d+ janvier .*\d\d:\d\d .+ – /);
          expect(extrait, `${chemin} (${instant})`).not.toMatch(/ce soir|Rien|Oui|joué|commencé|depuis|Le prochain|Demain|Puis|À suivre|Chaque club|à jour/);
        } else expect(extrait, `${chemin} (${instant})`).toMatch(/^(?:Le PSG joue|Monaco joue) (?:ce soir|aujourd’hui) \? (?:Le prochain : )?.+ \d{1,2} janvier à \d\d:\d\d/);
      }
    }
  });
});

// ---------- Dans un navigateur ----------
test.describe('au premier écran', () => {
  let dossiers;
  let serveurs;
  const portLibre = () => new Promise((resoudre) => {
    const sonde = createServer();
    sonde.listen(0, '127.0.0.1', () => { const { port } = sonde.address(); sonde.close(() => resoudre(port)); });
  });
  // La trêve, et un soir où Monaco et Rennes jouent.
  const INSTANTS = ['2026-12-23T18:00', '2027-01-02T21:30'];
  const PAGES = ['club/psg', 'club/monaco', 'club/rennes', 'competition/ligue-1', 'competition/ligue-des-champions', 'competition/liga', 'competition/serie-a'];
  test.beforeAll(async () => {
    test.setTimeout(120_000);
    dossiers = INSTANTS.map(() => mkdtempSync(path.join(tmpdir(), 'question-du-soir-')));
    serveurs = [];
    for (const [i, dossier] of dossiers.entries()) {
      await construireLeSiteDExemple(dossier, { source: VRAIS_MATCHS, maintenant: a(INSTANTS[i]), contenu: chargerLeContenu(racine), rendu: null });
      serveurs.push(await demarrerServeur(await portLibre(), -1, { dossier }));
    }
  });
  test.afterAll(async () => {
    for (const serveur of serveurs ?? []) await serveur.arreter();
    for (const dossier of dossiers ?? []) rmSync(dossier, { recursive: true, force: true });
  });
  const mesurer = (onglet) => onglet.evaluate(() => {
    const boite = (el) => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom }; };
    // Les lignes de la question, telles qu’elles se voient (« Le prochain : », dit sans se dessiner, n’en est pas une) ; d’une compétition,
    // celles de tout son programme (la question, les dates, un match par ligne).
    const lignes = [];
    const programme = document.querySelector('.scene--en-mots .programme');
    const mots = document.createTreeWalker(programme ?? document.querySelector('.prochain__question'), NodeFilter.SHOW_TEXT);
    while (mots.nextNode()) {
      if (mots.currentNode.parentElement.closest('.visuellement-cache')) continue;
      const morceau = document.createRange();
      morceau.selectNodeContents(mots.currentNode);
      for (const { width, left, right, top, bottom } of morceau.getClientRects()) if (width > 2) lignes.push({ left, right, top, bottom });
    }
    const reste = document.querySelector('.prochain__reste .galet');
    const nom = document.querySelector('.prochain__nom');
    // Le nombre de lignes : pour un programme, la hauteur de chaque rangée, en lignes de texte (deux textes d’une ligne n’ont pas le même haut).
    const rangs = programme ? [...programme.querySelectorAll('.rangee, .horaires__dates > *, tr')].reduce((n, x) => n + Math.round(x.getBoundingClientRect().height / parseFloat(getComputedStyle(x).lineHeight)), 0)
      : new Set(lignes.map((r) => Math.round(r.top))).size;
    return {
      lignes, rangs, nom: nom && boite(nom), bouton: boite(document.querySelector('.scene__bouton')),
      reste: reste && boite(reste), hauteur: innerHeight, deborde: document.documentElement.scrollWidth - innerWidth,
    };
  });
  const seTouchent = (x, y) => x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1;

  for (const [largeur, hauteur, texte] of [[320, 640], [360, 640], [360, 740], [375, 667], [390, 664], [393, 659], [390, 844], [430, 932], [768, 1024], [1280, 720], [1440, 900], [390, 844, '200%']]) {
    test(`${largeur} × ${hauteur}${texte ? `, texte à ${texte}` : ''} : la question au-dessus du match, jamais sous le sous-bock qui compte${texte ? '' : ' ; le bouton entier'}`, async ({ browser }) => {
      const contexte = await browser.newContext({ viewport: { width: largeur, height: hauteur }, isMobile: largeur < 900, hasTouch: largeur < 900, reducedMotion: 'reduce', timezoneId: 'Europe/Paris' });
      const onglet = await contexte.newPage();
      for (const [i, serveur] of serveurs.entries()) {
        await onglet.clock.setFixedTime(a(INSTANTS[i]));
        for (const chemin of PAGES) {
          await onglet.goto(`${serveur.adresse}/matchs/${chemin}/`);
          if (texte) await onglet.evaluate((t) => { document.documentElement.style.fontSize = t; }, texte);
          await onglet.evaluate(() => document.fonts.ready);
          const m = await mesurer(onglet);
          const ou = `${chemin}, ${INSTANTS[i]}`;
          expect(m.deborde, ou).toBeLessThanOrEqual(0);
          if (m.nom) expect(m.lignes.at(-1).bottom, `${ou} : au-dessus du match`).toBeLessThanOrEqual(m.nom.top + 1);
          if (m.reste) expect(m.lignes.filter((ligne) => seTouchent(ligne, m.reste)), `${ou} : pas sous le sous-bock`).toEqual([]);
          if (texte) continue;
          expect(m.bouton.bottom, `${ou} : le bouton`).toBeLessThanOrEqual(m.hauteur);
          // Un club sans match ce soir-là : une ligne ; un match nommé : la réponse va dessous. Une compétition : tout son programme, au-dessus
          // du bouton, sans défiler.
          if (chemin.startsWith('club/')) expect(m.rangs, `${ou} : ses lignes`).toBe(i === 0 || chemin === 'club/psg' ? 1 : 2);
          else expect(Math.max(...m.lignes.map((l) => l.bottom)), `${ou} : tout le programme`).toBeLessThanOrEqual(m.bouton.top + 1);
        }
      }
      await contexte.close();
    });
  }

  // Sur une connexion lente, la page s’affiche dans la police de secours, un peu plus large : une ligne de plus, puis de moins quand la
  // police arrive, et tout le premier écran bouge (0,13 sur la page de la Ligue 1, le 23 décembre 2026 ; tests/police.spec.mjs).
  test('la question a le même nombre de lignes avant et après l’arrivée de la police, de 320 à 430 px', async ({ browser }) => {
    const lire = async (sansLaPolice) => {
      const contexte = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
      const onglet = await contexte.newPage();
      if (sansLaPolice) await onglet.route('**/fonts/*.woff2', (route) => route.abort());
      const lues = [];
      for (const [i, serveur] of serveurs.entries()) {
        for (const chemin of PAGES) {
          await onglet.goto(`${serveur.adresse}/matchs/${chemin}/`);
          await onglet.evaluate(() => document.fonts.ready);
          for (const largeur of [320, 344, 360, 375, 390, 393, 412, 430]) {
            await onglet.setViewportSize({ width: largeur, height: 844 });
            lues.push([`${chemin}, ${INSTANTS[i]}, ${largeur} px`, (await mesurer(onglet)).rangs]);
          }
        }
      }
      expect(await onglet.evaluate(() => [...document.fonts].some((f) => f.family === 'Bricolage Grotesque' && f.status === 'loaded'))).toBe(!sansLaPolice);
      await contexte.close();
      return lues;
    };
    expect(await lire(true)).toEqual(await lire(false));
  });
});

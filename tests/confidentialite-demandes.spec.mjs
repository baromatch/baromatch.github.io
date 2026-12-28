// La demande d’une bande à un bar qui n’est pas encore sur Baromatch (la page baromatch.fr/d/‹code›), et l’inscription
// d’un bar par lui-même : ce que la page Confidentialité en dit, mot pour mot, et chaque phrase à sa place. Les mots sont
// ceux décidés le 15 décembre 2026, par délégation du propriétaire ; les deux lignes de l’effacement automatique (la
// demande et l’inscription) sont celles que le propriétaire a validées, mot pour mot. Chaque phrase dit ce que fait le
// serveur, ni plus, ni moins : une promesse en trop ou en moins fait échouer le test. Les textes attendus sont écrits avec
// des espaces ordinaires ; les espaces insécables ont leur propre test.
import { test, expect } from '@playwright/test';

const PAGE = '/confidentialite.html';
const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();

// « Ce qu’on collecte » (l’appli) : la demande, juste après les bars que tu proposes, avec son renvoi plus bas.
const COLLECTE = 'Tes demandes aux bars qui ne sont pas encore sur Baromatch, si tu en envoies (voir plus bas).';
// « Pourquoi, et sur quelle base » : le contrat, juste après « Propose ton bar » et « Mes bars ».
const BASE = 'Envoyer ta demande à un bar qui n’est pas encore sur Baromatch, et la montrer à qui a son lien : le contrat. '
  + 'C’est le service que tu demandes en l’envoyant.';
// « Qui voit quoi » : juste après le lien d’invitation de la tablée.
const QUI_VOIT = 'Toute personne qui a le lien d’une de tes demandes à un bar (voir « Tes demandes aux bars »).';
// « Tes demandes aux bars » : la section, entre « Propose ton bar » et « Mes bars ».
const SECTION = [
  'Si tu es connecté, tu peux envoyer une demande à un bar qui n’est pas encore sur Baromatch, pour y voir un match avec ta bande. '
    + 'On garde le match, combien vous êtes, et le bar tel que tu le nommes : son nom et, si tu les donnes, sa rue ou son quartier, '
    + 'tels que tu les tapes, et son arrondissement si le code postal, la rue ou le quartier que tu donnes en nomme un. '
    + 'On garde aussi où en est ta demande, le bar qui la prend, les dates et ton compte. '
    + 'Ta demande compte aussi comme un « Je veux le voir » pour ce match : on y note combien vous êtes et l’arrondissement du bar, si on l’a, '
    + 'à la place de ce que tu avais déjà donné. Si tu retires ta demande, ce « Je veux le voir » reste.',
  'Baromatch n’écrit jamais au bar : c’est toi qui lui envoies le lien de ta demande.',
  'Qui la voit : toute personne qui a son lien (ou son code) voit le match, son heure, combien vous êtes, le bar tel que tu l’as nommé '
    + '(son nom, et sa rue, son quartier ou son arrondissement si on les a) et où en est la demande '
    + '(ouverte, prise par un bar sans dire lequel, retirée, ou close au coup d’envoi) ; jamais ton pseudo ni ton nom. '
    + 'Le bar qui la prend la voit dans sa liste jusqu’à 3 heures après le coup d’envoi, sauf si tu la retires, sans ton pseudo.',
  'Combien de temps : effacée 30 jours après le match, ou tout de suite si tu supprimes ton compte ; '
    + 'jusque-là, son lien peut encore la montrer, même retirée ou après le coup d’envoi. Elle est dans le fichier de tes données.',
];
// « Combien de temps » : la ligne validée de l’effacement automatique (la demande), juste après le vote « On va où ? ».
// « ou son quartier » ajouté le 15 décembre 2026 (décidé par le maestro adjoint, par délégation du propriétaire), comme
// le disent la section « Tes demandes aux bars » et le serveur.
const DUREE = 'Les demandes que tu envoies à un bar qui n’est pas encore sur Baromatch (le match, combien vous êtes, le nom du bar '
  + 'et sa rue ou son quartier tels que tu les tapes) : le bar les lit avec le lien que tu lui envoies, sans ton nom ni ton pseudo. '
  + 'Effacées 30 jours après le match, ou avec ton compte.';
// « Quand tu supprimes ton compte », « Tout de suite » : les demandes partent avec le reste.
const SUPPRESSION = 'Tes sessions, tes jetons de notifications, les matchs que tu voulais voir, tes demandes aux bars, ta liste d’attente, '
  + 'tes notifications et ta photo, si tu en avais une, sont supprimés.';
// Le site : la page d’une demande, juste après le vote « On va où ? ».
const PAGE_DEMANDE = 'Quand tu ouvres le lien d’une demande (baromatch.fr/d/…), la page lit la demande sur notre serveur, sans cookie, '
  + 'et ne garde rien sur ton appareil. Elle montre ce que dit « Tes demandes aux bars », sans aucun pseudo.';
// L’inscription d’un bar par lui-même : la ligne validée de l’effacement automatique, sous son propre titre, juste après
// « Les demandes des bars » (le formulaire, dont le texte validé reste tel quel : confidentialite-bars.spec.mjs). Une
// correction : l’inscription jamais confirmée n’est pas effacée « dans l’heure » (voir le délai ci-dessous).
const INSCRIPTION_TITRE = 'Si ton bar s’inscrit tout seul';
// Le délai, lu dans le code du serveur le 15 décembre 2026 : l’effacement passe une fois par heure (à son premier
// passage de l’heure, un passage toutes les 10 minutes) et efface ce qui a fini depuis plus d’une heure, soit entre une
// heure et deux heures dix après les 15 minutes ; la phrase est celle de l’effacement automatique, mot pour mot.
// « Pas encore ouverte. » en tête (relecture à froid du 15 décembre 2026) : l’inscription en ligne d’un bar est fermée
// aujourd’hui, aucun formulaire, et « Pour les bars » dit « pas d’inscription en ligne ».
const INSCRIPTION = 'Pas encore ouverte. Quand ton bar s’inscrit tout seul, ce que tu tapes (le nom et l’adresse du bar, son SIRET, ton prénom, ton e-mail '
  + 'et ton téléphone) attend 15 minutes le code envoyé à ton e-mail, puis est effacé entre une heure et deux heures dix plus tard si tu ne l’as pas donné. '
  + 'Une fois ton bar inscrit, son SIRET, ton prénom et ton téléphone restent avec sa demande d’inscription, '
  + 'pour que Baromatch vérifie le bar : effacés avec ton compte, ou au bout de 12 mois.';

// Les points d’une liste, chacun en entier (le texte qu’on lit, gras compris).
const points = async (liste) => (await liste.locator('> li').allTextContents()).map(normaliser);
// Les éléments d’une section, de son titre (exclu) au titre suivant de même rang ou plus haut (exclu) : balise#id.
const suite = (page, titre) => page.locator(titre).evaluate((h) => {
  const rang = Number(h.tagName.slice(1));
  const vus = [];
  for (let e = h.nextElementSibling; e && !(/^H[1-6]$/.test(e.tagName) && Number(e.tagName.slice(1)) <= rang); e = e.nextElementSibling) {
    vus.push(e.tagName + (e.id ? `#${e.id}` : ''));
  }
  return vus;
});

test('« Ce qu’on collecte » : les demandes aux bars, une fois, après les bars que tu proposes, avec un renvoi à leur section', async ({ page }) => {
  await page.goto(PAGE);
  const collecte = await points(page.locator('#collecte + ul'));
  expect(collecte.filter((p) => p === COLLECTE)).toHaveLength(1);
  expect(collecte[collecte.indexOf(COLLECTE) - 1]).toBe('Les bars que tu proposes, si tu le fais (voir plus bas).');
  await expect(page.locator('#collecte + ul > li', { hasText: 'Tes demandes aux bars' }).locator('a')).toHaveAttribute('href', '#demandes-aux-bars');
  await expect(page.locator('#collecte + ul > li > strong', { hasText: 'Tes demandes aux bars' })).toHaveText('Tes demandes aux bars');
});

test('« Pourquoi, et sur quelle base » : le contrat, une fois, après « Propose ton bar » et « Mes bars »', async ({ page }) => {
  await page.goto(PAGE);
  const bases = await points(page.locator('#pourquoi + p + ul'));
  expect(bases.filter((p) => p === BASE)).toHaveLength(1);
  expect(bases[bases.indexOf(BASE) - 1]).toMatch(/^Nous proposer un bar \(« Propose ton bar »\), suivre des bars/);
});

test('« Qui voit quoi » : qui a le lien d’une demande, juste après le lien de la tablée, avec un renvoi à la section', async ({ page }) => {
  await page.goto(PAGE);
  const qui = await points(page.locator('#qui-voit-quoi + ul'));
  expect(qui.filter((p) => p === QUI_VOIT)).toHaveLength(1);
  expect(qui[qui.indexOf(QUI_VOIT) - 1]).toBe('Toute personne qui a le lien d’invitation de ta tablée (voir « La tablée »).');
  await expect(page.locator('#qui-voit-quoi + ul > li', { hasText: 'une de tes demandes' }).locator('a')).toHaveAttribute('href', '#demandes-aux-bars');
});

test('« Tes demandes aux bars » : la section, mot pour mot, entre « Propose ton bar » et « Mes bars »', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator('h3#demandes-aux-bars')).toHaveText('Tes demandes aux bars');
  const titres = await page.locator('#application ~ h3').evaluateAll((h) => h.map((e) => e.id));
  expect(titres.indexOf('demandes-aux-bars')).toBe(titres.indexOf('propose-ton-bar') + 1);
  expect(titres.indexOf('mes-bars')).toBe(titres.indexOf('demandes-aux-bars') + 1);
  // Une liste, et rien d’autre : chaque point en entier, dans l’ordre.
  expect(await suite(page, 'h3#demandes-aux-bars')).toEqual(['UL']);
  expect(await points(page.locator('#demandes-aux-bars + ul'))).toEqual(SECTION);
});

test('« Combien de temps » : la ligne validée de l’effacement automatique, une fois, après le vote « On va où ? »', async ({ page }) => {
  await page.goto(PAGE);
  const durees = await points(page.locator('#combien-de-temps ~ ul').first());
  expect(durees.filter((p) => p === DUREE)).toHaveLength(1);
  expect(durees[durees.indexOf(DUREE) - 1]).toMatch(/^Les votes « On va où \? »/);
});

test('« Quand tu supprimes ton compte » : les demandes aux bars partent tout de suite', async ({ page }) => {
  await page.goto(PAGE);
  const toutDeSuite = normaliser(await page.locator('#suppression + p + ul > li', { has: page.locator('strong', { hasText: 'Tout de suite' }) }).textContent());
  expect(toutDeSuite).toContain(SUPPRESSION);
});

test('le site : la page d’une demande, après le vote « On va où ? » et « Sans compte », puis la page d’un bar, avant la liste d’attente', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator('h3#page-demande')).toHaveText('La page d’une demande');
  const titres = await page.locator('#site ~ h3').evaluateAll((h) => h.map((e) => e.id || e.textContent.trim()));
  expect(titres.indexOf('sans-compte')).toBe(titres.indexOf('on-va-ou') + 1);
  expect(titres.indexOf('page-demande')).toBe(titres.indexOf('sans-compte') + 1);
  expect(titres.indexOf('page-bar')).toBe(titres.indexOf('page-demande') + 1);
  expect(titres.indexOf('liste-attente')).toBe(titres.indexOf('page-bar') + 1);
  expect(normaliser(await page.locator('#page-bar + p').textContent())).toBe('Quand tu ouvres le lien d’un bar (baromatch.fr/b/…), la page lit le bar et ses prochaines soirées sur notre serveur, sans cookie, et ne garde rien sur ton appareil.');
  expect(await suite(page, 'h3#page-demande')).toEqual(['P']);
  expect(normaliser(await page.locator('#page-demande + p').textContent())).toBe(PAGE_DEMANDE);
  await expect(page.locator('#page-demande + p a')).toHaveAttribute('href', '#demandes-aux-bars');
});

test('l’inscription d’un bar par lui-même : sous son propre titre, juste après « Les demandes des bars », sans lien', async ({ page }) => {
  await page.goto(PAGE);
  // « Les demandes des bars » garde son introduction et sa liste, et rien d’autre ; puis l’inscription, un paragraphe ;
  // puis « Les bars que nous contactons ».
  expect(await suite(page, 'h2#bars')).toEqual(['P', 'UL']);
  await expect(page.locator('h2#inscription-du-bar')).toHaveText(INSCRIPTION_TITRE);
  const titres = await page.locator('main h2').evaluateAll((h) => h.map((e) => e.id));
  expect(titres.indexOf('inscription-du-bar')).toBe(titres.indexOf('bars') + 1);
  expect(titres.indexOf('bars-contactes')).toBe(titres.indexOf('inscription-du-bar') + 1);
  expect(await suite(page, 'h2#inscription-du-bar')).toEqual(['P']);
  expect(normaliser(await page.locator('#inscription-du-bar + p').textContent())).toBe(INSCRIPTION);
  await expect(page.locator('#inscription-du-bar + p a')).toHaveCount(0);
});

test('les espaces insécables : avant « : » et « ; », dans les guillemets, entre un nombre et son unité', async ({ page }) => {
  await page.goto(PAGE);
  const nouveaux = await page.evaluate(() => {
    const textes = [];
    const ajouter = (e) => { if (e) textes.push(e.textContent); };
    ajouter([...document.querySelectorAll('#collecte + ul > li')].find((li) => li.textContent.includes('Tes demandes aux bars')));
    ajouter([...document.querySelectorAll('#pourquoi + p + ul > li')].find((li) => li.textContent.includes('Envoyer ta demande')));
    ajouter([...document.querySelectorAll('#qui-voit-quoi + ul > li')].find((li) => li.textContent.includes('une de tes demandes')));
    ajouter(document.querySelector('#demandes-aux-bars'));
    ajouter(document.querySelector('#demandes-aux-bars + ul'));
    ajouter([...document.querySelector('#combien-de-temps ~ ul').children].find((li) => li.textContent.includes('Les demandes que tu envoies')));
    ajouter(document.querySelector('#page-demande'));
    ajouter(document.querySelector('#page-demande + p'));
    ajouter(document.querySelector('#inscription-du-bar'));
    ajouter(document.querySelector('#inscription-du-bar + p'));
    return textes;
  });
  expect(nouveaux).toHaveLength(10);
  const lignes = nouveaux.join('\n').replace(/[ \t\r\n]+/g, ' ');
  expect(lignes.match(/\S [:;?!»]/g) ?? []).toEqual([]);
  expect(lignes.match(/« \S/g) ?? []).toEqual([]);
  expect(lignes.match(/\d (?:mois|jours?|heures?|minutes?)\b/g) ?? []).toEqual([]);
});

test('le lien d’une demande ne s’arrête pas au coup d’envoi, et Baromatch n’écrit jamais au bar', async ({ page }) => {
  await page.goto(PAGE);
  const demandes = normaliser([
    await page.locator('#demandes-aux-bars + ul').textContent(),
    await page.locator('#page-demande + p').textContent(),
  ].join(' '));
  // Jusqu’à l’effacement, 30 jours après le match, le lien montre la demande, close ou retirée : rien ne dit le contraire.
  expect(demandes).not.toMatch(/ne (?:marche|fonctionne|s’ouvre) plus|s’arrête au coup d’envoi|expire au coup d’envoi/);
  expect(demandes).toContain('jusque-là, son lien peut encore la montrer, même retirée ou après le coup d’envoi');
  // Ni pseudo ni nom de l’organisateur pour qui a le lien, ni pour le bar ; le bar n’est jamais prévenu par Baromatch.
  expect(demandes).not.toMatch(/(?:nous|Baromatch) (?:envoie|prévient|écrit) (?:au|le) bar|on (?:envoie|écrit) au bar/);
  expect(demandes).toContain('jamais ton pseudo ni ton nom');
});

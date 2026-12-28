// Garder sa place sans compte, depuis la page d’un lien : ce que la page Confidentialité, « Supprimer ton compte » et les
// règles de l’appli en disent, mot pour mot. La page d’un lien ne le propose pas toujours : chaque phrase est vraie dans les
// deux cas, parce qu’elle dit sa condition (« Quand la page d’un lien te le propose », « Si tu gardes ta place sans
// compte »). Une promesse en trop ou en moins fait échouer le test. Les textes attendus sont écrits avec des espaces
// ordinaires ; les espaces insécables ont leur propre test.
import { test, expect } from '@playwright/test';
import { perimee } from '../invite-etats.mjs';
import { creerLaMemoire } from '../invite-memoire.mjs';
import { motsEn } from '../invite-mots.mjs';

const DONNEES = '/confidentialite.html';
const SUPPRIMER = '/supprimer-mon-compte.html';
const REGLES = '/cgu.html';
// Les pages qui en parlent, et combien de leurs phrases le font, hors de la liste « Sans compte ».
const PAGES = [
  [DONNEES, 16],
  [SUPPRIMER, 1],
  [REGLES, 4],
];
const normaliser = (texte) => texte.replace(/[\s\u00a0\u202f]+/g, ' ').trim();

// ---------- La page Confidentialité ----------

const INTRO = 'Quand la page d’un lien te le propose, tu peux garder ta place sans l’appli et sans compte, avec un prénom ou un pseudo '
  + 'et la case « J’ai 18 ans ou plus ». Ni adresse mail, ni téléphone.';
// Les trois premiers points sont ceux qu’on vient chercher : ce qui est gardé, combien de temps, comment l’effacer.
const POINTS = [
  'Ce qu’on garde : ton prénom ou ton pseudo, ta case cochée et sa date, la langue de la page, et une empreinte de la clé gardée par ton navigateur. '
    + 'Puis, comme avec un compte : ta place (le bar, le match, combien vous êtes, ton numéro de pass), ton code d’arrivée, ta tablée, '
    + 'ton retard si tu préviens, ton arrivée, et des traces de sécurité avec ton adresse IP et ton navigateur.',
  'Combien de temps : 30 jours après le coup d’envoi de ton dernier match, même si tu as rendu ta place. '
    + '24 heures si tu n’as eu ni place ni arrivée. Ensuite, ça s’efface seul, comme avec « Effacer mes données ».',
  '« Effacer mes données » : le bouton est sur la page de ta place. Ton pseudo, ta case, ta langue, ton code et ta clé sont effacés '
    + 'tout de suite de notre serveur, et ta place à venir est rendue. '
    + 'Si ta place est ouverte sur deux appareils, l’effacer sur l’un l’efface aussi sur l’autre, quand tu y rouvres la page. '
    + 'Restent, comme pour un compte : tes places et tes arrivées, comptées pour le bar, sans ton pseudo mais pas anonymes, '
    + 'des traces de sécurité et, pendant 65 jours au plus, nos sauvegardes faites avant, qui ont encore ton pseudo (voir « Quand tu supprimes ton compte »). '
    + 'À côté, « Télécharger mes données » te donne une copie.',
  'Qui le voit : le bar voit ton pseudo, combien vous êtes, ton retard si tu préviens, ton arrivée, et que tu es sans compte. '
    + 'Ta tablée voit ton pseudo et ton arrivée (voir « Qui voit quoi »).',
  'Ce que ton navigateur garde : une clé tirée au hasard, qui ouvre la page de ta place ; les dernières informations reçues '
    + '(ton pseudo, ton code, ta place et son numéro de pass, les pseudos et les camps de ta tablée, ton sous-bock) ; les liens par lesquels tu as gardé une place ; '
    + 'et la langue de la page, si tu en as changé. '
    + 'La page retire tout ça quand tu touches « Effacer mes données », quand tu la rouvres après la date d’effacement, '
    + 'ou quand elle apprend que c’est déjà effacé. Sinon, efface les données du site dans ton navigateur ; '
    + 'Safari peut le faire de lui-même, après quelques jours sans visite. '
    + 'Ton navigateur peut aussi garder une copie de la page elle-même, pour l’ouvrir à la porte sans réseau, sans garantie.',
  '« Le garder » : une fois ton arrivée validée, la page peut te proposer de garder ton sous-bock avec ton adresse mail. '
    + 'Tu reçois un code, valable 10 minutes. Avec le bon code, tu as un compte : les 30 jours ne comptent plus, ce sont les durées d’un compte. '
    + 'Si l’adresse en avait déjà un, tes soirées le rejoignent, sous son pseudo. '
    + 'Ton navigateur ne garde plus que la liste de ces soirées, les liens par lesquels tu as gardé une place et la langue de la page, si tu en as changé : '
    + 'la page les retire si tu la rouvres plus de 30 jours après. Sinon, efface les données du site. '
    + 'Sans le bon code, on ne garde de ton adresse qu’une empreinte, dans une trace de sécurité avec ton adresse IP et ton navigateur. '
    + 'Cette trace n’est pas reliée à ta place : « Effacer mes données » ne l’enlève pas, '
    + 'et le fichier de « Télécharger mes données » ne la contient pas (voir « Combien de temps »).',
  'Une place restée vide : si tu gardes une place toi-même, que tu ne viens pas et que tu ne la rends pas, '
    + 'on peut te demander un compte pour la suivante. On le lit dans tes places et dans les arrivées validées au bar. '
    + 'À la table d’un pote, jamais.',
];
// Hors du bloc, là où la page parlait seulement d’un compte : [la liste, le début du point, la phrase entière qui s’y ajoute].
const EN_BREF = 'Si tu gardes ta place sans compte : ton pseudo s’efface 30 jours après ton dernier match, ou tout de suite avec « Effacer mes données ».';
const AILLEURS = [
  ['#pourquoi + p + ul', /^Si tu gardes ta place sans compte, te la garder/,
    'Si tu gardes ta place sans compte, te la garder, prévenir le bar de ton retard, valider ton arrivée, te donner ton sous-bock, '
    + 'et t’ouvrir un compte avec « Le garder » : le contrat. C’est le service que tu demandes sur la page du lien.'],
  // « Toi-même » : à la table d’un pote, rien de tout ça ne compte.
  ['#pourquoi + p + ul', /^Si tu gardes toi-même une place sans compte, limiter/,
    'Si tu gardes toi-même une place sans compte, limiter à une à la fois et à 4 personnes, demander un compte après une place restée vide, '
    + 'et limiter, pour une même soirée, les places gardées depuis un même réseau : '
    + 'pour ça, on compare les adresses IP de ceux qui gardent ces places, et celles de l’équipe du bar, pour reconnaître son Wi-Fi. '
    + 'Notre intérêt légitime, et celui des bars : pas de places bloquées pour rien.'],
  ['#equipe-des-bars + p + ul', /^Pourquoi/, 'et reconnaître le Wi-Fi du bar, à l’adresse IP de tes connexions, quand des places s’y gardent sans compte.'],
  ['#pourquoi + p + ul', /^Vérifier que tu as 18 ans ou plus/, 'Les règles de l’appli réservent Baromatch aux 18 ans et plus.'],
  ['#qui-voit-quoi + ul', /^Le bar où tu réserves/, 'Si tu gardes ta place sans compte, il voit la même chose, et aussi que tu es sans compte.'],
  // Signaler et bloquer demandent un compte.
  ['#signalements + ul', /^Dans l’appli/, 'Dans l’appli, avec un compte, tu peux signaler un pseudo d’une tablée où tu as une place, dans la tablée ou dans son invitation'],
  ['#blocages + ul', /^Dans l’appli/, 'Dans l’appli, avec un compte, tu peux bloquer quelqu’un de ta tablée : touche son siège, puis « Bloquer ».'],
  // Un blocage tient à un compte : qui se passe de compte entre par le même lien. La page le dit, et comment l’éviter.
  ['#pourquoi + p + ul', /^Bloquer quelqu’un à ta demande/, 'Bloquer quelqu’un à ta demande, et l’empêcher de rejoindre, avec son compte, une tablée où tu es : le contrat pour toi'],
  ['#tablee ~ ul', /^Quand tu envoies le lien de ta table/,
    'Une personne bloquée par quelqu’un de la tablée ne peut pas la rejoindre avec son compte et, une fois connectée, n’en voit rien (voir « Les personnes que tu bloques »). '
    + 'Sans compte, elle peut encore y entrer sous un autre prénom, si elle a le lien et que sa page le propose.'],
  ['#blocages + ul', /^Ce que ça fait/, 'Avec son compte, elle ne peut plus rejoindre une tablée où tu es. Si elle est connectée, l’appli lui dit « Tu ne peux pas rejoindre cette table. »'],
  ['#blocages + ul', /^Ce que ça fait/,
    'Mais si elle a le lien, et que sa page propose de garder une place sans compte, elle peut encore rejoindre la tablée sous un autre prénom, et voir les pseudos et les camps : '
    + 'pour l’éviter, l’hôte change le lien (« Changer le lien »), et l’ancien ne mène plus à rien.'],
  // Sans compte, aucune adresse : personne ne reçoit le mail d’une décision, et la page ne le promet pas.
  ['#signalements + ul', /^Ce qui se passe ensuite/, 'Sans compte, on n’a pas d’adresse où la prévenir.'],
  ['#moderation + ul', /^Quand on remplace ton pseudo/, 'Si tu as gardé ta place sans compte, on n’a pas d’adresse où t’écrire.'],
  ['#prestataires + ul', /^Resend/, 'Il envoie aussi le code de « Le garder », si tu le demandes.'],
  ['#combien-de-temps + p + ul', /^Si tu gardes ta place sans compte/,
    'Si tu gardes ta place sans compte (ton pseudo, ta confirmation d’âge, ta langue, ton code d’arrivée, ton sous-bock) : '
    + '30 jours après le coup d’envoi de ton dernier match, ou 24 heures si, finalement, tu n’as eu ni place ni arrivée. '
    + 'Tes places et tes arrivées restent ensuite comptées, sans ton pseudo et sans durée fixée pour l’instant (voir « Sans compte »).'],
  ['#droits ~ ul', /^Accéder/, 'Si tu as gardé ta place sans compte : le même bouton, sur la page de ta place.'],
  ['#droits ~ ul', /^Les corriger/, 'Si tu as gardé ta place sans compte, ton prénom ne se change pas : touche « Effacer mes données », puis garde ta place avec le bon, s’il en reste.'],
  ['h2:text-is("Ce qui est obligatoire, ce qui ne l’est pas") + ul', /^Pour garder ta place sans compte/,
    'Pour garder ta place sans compte, quand la page d’un lien te le propose : un prénom ou un pseudo, et la confirmation que tu as 18 ans ou plus. '
    + 'Ton adresse mail, seulement si tu touches « Le garder ».'],
  // Un pseudo n’est facultatif que dans l’appli : sans compte, c’est la seule chose qu’on demande.
  ['h2:text-is("Ce qui est obligatoire, ce qui ne l’est pas") + ul', /^Facultatif/,
    'Facultatif, dans l’appli : ton pseudo (on t’en donne un), ton club, ta langue, ton heure d’arrivée, ton camp, ta position, les notifications.'],
];
// Par mail, quatre choses ensemble retrouvent quelqu’un. Le bar peut les connaître aussi (le numéro se montre à la porte) : elles n’ouvrent donc que cette soirée.
const DROITS = 'Si tu as gardé ta place sans compte : « Télécharger mes données » et « Effacer mes données » sont sur la page de ta place. '
  + 'Tu ne l’as plus, ou ta demande est autre ? Écris-nous avec ton prénom ou ton pseudo, ton numéro de pass, le bar et la soirée : '
  + 'il nous faut les quatre pour te retrouver. Le bar peut savoir tout ça aussi : ça ne prouve que cette soirée, pas les autres. '
  + 'On t’envoie donc ta place et ton arrivée de ce soir-là. Et on efface tes données, comme avec le bouton, une fois la soirée finie, '
  + 'si tu n’as pas gardé d’autre place sans compte. '
  + 'Dans tous les cas, ton pseudo s’efface tout seul 30 jours après ton dernier match. Ensuite, on ne peut plus te retrouver.';
const COMPTE_FERME = 'Si ton compte est fermé (banni), tu ne peux plus te connecter, mais tu gardes tous tes droits. '
  + 'Écris-nous depuis l’adresse de ton compte, et on fait l’export ou la suppression pour toi. '
  + 'Un compte fermé est effacé au bout de 37 jours (voir « Les décisions de modération »). '
  + 'Si tu avais gardé ta place sans compte et que l’équipe a fermé ton accès, les boutons de ta page ne marchent plus : '
  + 'écris-nous avec ton prénom, ton numéro de pass, le bar et la soirée. '
  + 'Ce qu’on garde de toi s’efface aussi tout seul, comme avec « Effacer mes données », 37 jours après la fermeture au plus tard.';
const PREVENIR = 'On te prévient avant tout changement important, par mail si on a ton adresse, ou dans l’appli.';

// ---------- « Supprimer ton compte » ----------

const SUPPRIMER_DE_QUOI = 'Cette page concerne l’application Baromatch, éditée par Skander Kamoun, et ta place, si tu l’as gardée sans compte sur baromatch.fr. '
  + 'Tu peux supprimer ton compte et tes données à tout moment, gratuitement.';
const SUPPRIMER_INTRO = 'Si tu as gardé ta place depuis un lien, avec un prénom ou un pseudo :';
const SUPPRIMER_POINTS = [
  'Tu as encore la page de ta place : ouvre-la dans le même navigateur, et touche « Effacer mes données ». '
    + 'C’est immédiat, sur notre serveur et dans ce navigateur. Avant, tu peux y toucher « Télécharger mes données ». '
    + 'Si ta place est ouverte sur deux appareils, l’effacer sur l’un l’efface aussi sur l’autre, quand tu y rouvres la page.',
  'Tu ne l’as plus : ton pseudo s’efface tout seul, 30 jours après le coup d’envoi de ton dernier match, '
    + 'ou après 24 heures si, finalement, tu n’as eu ni place ni arrivée. '
    + 'Pour l’effacer avant, écris à contact@baromatch.fr avec ton prénom ou ton pseudo, ton numéro de pass, le bar et la soirée : '
    + 'on n’a pas ton adresse, il nous faut les quatre pour te retrouver. Le bar peut savoir tout ça aussi : ça ne prouve que cette soirée, pas les autres. '
    + 'On efface donc ton pseudo une fois la soirée finie, sous un mois au plus, et seulement si tu n’as pas gardé d’autre place sans compte. '
    + 'C’est aussi le chemin si l’équipe a fermé ton accès.',
  'Tu as ouvert un compte avec « Le garder » : c’est un compte comme les autres. Supprime-le dans l’appli, ou écris-nous depuis son adresse mail.',
  'Ce qui est effacé, ce qui reste : la même chose que pour un compte (voir plus bas). '
    + 'Un code demandé avec « Le garder » laisse en plus une trace, que « Effacer mes données » n’enlève pas (voir la page Confidentialité).',
];

// ---------- Les règles de l’appli ----------

const REGLES_DITES = [
  'En te connectant, tu les acceptes. Si tu gardes ta place sans compte, tu les acceptes aussi.',
  '18 ans et plus : les soirées se passent dans des bars. Tu le confirmes avant de garder ta place.',
  'Pour garder une place, il faut un compte, sauf quand la page d’un lien te propose de t’en passer.',
  'Sans compte, quand la page d’un lien te propose de garder une place toi-même, c’est pour 4 personnes au plus, et une à la fois.',
  'Pour la rejoindre, il faut avoir 18 ans ou plus. Il faut aussi un compte Baromatch, sauf quand la page du lien propose de s’en passer.',
  // Bloquer et signaler demandent un compte, et un blocage ne tient qu’à un compte.
  'Une personne bloquée par quelqu’un de la tablée ne peut pas la rejoindre avec son compte et, une fois connectée, n’en voit rien. '
    + 'Sans compte, elle peut encore y entrer sous un autre prénom, si elle a le lien et que sa page le propose.',
  'Dans l’appli, avec un compte, tu peux signaler un pseudo d’une tablée où tu as une place, dans la tablée ou dans son invitation '
    + '(une photo aussi, quand les photos de profil seront ouvertes). Sans compte, écris à contact@baromatch.fr.',
  'Dans l’appli, avec un compte, tu peux bloquer quelqu’un : touche son siège dans une tablée, puis « Bloquer ». '
    + 'Tu ne vois plus son pseudo ni sa photo, et cette personne ne peut plus rejoindre, avec son compte, une tablée où tu es. '
    + 'On ne lui dit pas pourquoi. Si elle y est déjà, elle garde sa place. '
    + 'Si elle a le lien, et que sa page propose de se passer de compte, elle peut encore y entrer sous un autre prénom : pour l’éviter, l’hôte change le lien.',
  // Sans compte, aucune adresse où écrire : ni pour une décision, ni pour une soirée annulée, ni pour des règles qui changent.
  'on retire le pseudo ou la photo, on peut fermer le compte, et on te prévient par mail en te disant pourquoi, si on a ton adresse.',
  'Pour contester, réponds à ce mail ; pour une fermeture, tu as 30 jours. '
    + 'Si tu as gardé ta place sans compte, on n’a pas d’adresse où t’écrire : pour contester, écris à contact@baromatch.fr.',
  'ta place est annulée : l’appli te le dit et, si tu acceptes les notifications, ton iPhone te prévient. '
    + 'Si tu as gardé ta place sans compte, on n’a pas d’adresse où te prévenir : c’est la page de ta place qui te le dit, quand tu la rouvres. '
    + 'Si le bar rouvre sa soirée, ta place est de nouveau gardée',
  'Avant un changement important, on te prévient, par mail si on a ton adresse, ou dans l’appli.',
];
// Ce que les règles disaient, et qui devient faux pour qui garde sa place sans compte.
const REGLES_D_AVANT = ['Le compte sert à garder une place.', 'il faut un compte Baromatch, donc avoir 18 ans ou plus', 'Tu le confirmes en créant ton compte.', 'on te prévient, par mail ou dans l’appli.'];
// Un geste de l’appli dit sans dire qu’il demande un compte.
const SANS_DIRE_LE_COMPTE = /(?:^|[.:] )Tu peux (?:signaler un pseudo|bloquer quelqu’un)/;

// ---------- Lire les pages ----------

// Les boutons de la page d’un lien, comme elle les nomme (invite-mots.mjs).
const { effacer, garder, formulaire, invitation } = motsEn('fr');
const BOUTONS = [effacer.bouton, effacer.copie, garder.bouton].map((mot) => `« ${normaliser(mot)} »`);
const points = async (liste) => (await liste.locator('> li').allTextContents()).map(normaliser);
const texteDe = async (page, chemin) => {
  await page.goto(chemin);
  return normaliser(await page.locator('main').textContent());
};
// Les phrases d’une page, paragraphe par paragraphe et point par point, sans les renvois (« (voir « Sans compte ») » nomme un
// titre, il n’affirme rien) ni celles du bloc « Sans compte » : son premier paragraphe porte la condition de toute sa liste.
const phrasesHorsDuBloc = (page) => page.evaluate(() => {
  const bloc = document.querySelector('#sans-compte + p + ul');
  return [...document.querySelectorAll('main p, main li')].filter((e) => !bloc?.contains(e)).map((e) => e.textContent.replace(/[\s\u00a0\u202f]+/g, ' ').trim())
    .flatMap((texte) => texte.replace(/ \(voir « [^»]* »\)/g, '').split(/(?<=[.?!])\s+(?=[«A-ZÀÂÇÉÈÊÎÔÛ0-9])/));
});
// Une phrase qui parle d’une place gardée sans compte, et qui ne dit pas quand.
const parleDUnePlaceSansCompte = (phrase) => /sans compte/i.test(phrase) && /\bplaces?\b|gard/i.test(phrase);
const ditSaCondition = (phrase) => /(?:^|[\s(])(?:si|quand)\s/i.test(phrase);
const sansCondition = (phrases) => phrases.filter((phrase) => parleDUnePlaceSansCompte(phrase) && !ditSaCondition(phrase));

// ---------- Les tests ----------

test('« Sans compte » : un titre, une phrase et une liste, juste après le vote « On va où ? », mot pour mot', async ({ page }) => {
  await page.goto(DONNEES);
  await expect(page.locator('h3#sans-compte')).toHaveText('Sans compte : ta place depuis un lien');
  const titres = await page.locator('#site ~ h3').evaluateAll((h) => h.map((e) => e.id || e.textContent.trim()));
  expect(titres.indexOf('sans-compte')).toBe(titres.indexOf('on-va-ou') + 1);
  expect(normaliser(await page.locator('#sans-compte + p').textContent())).toBe(INTRO);
  expect(await points(page.locator('#sans-compte + p + ul'))).toEqual(POINTS);
  expect(await page.locator('#sans-compte + p + ul').evaluate((ul) => ul.nextElementSibling.tagName), 'rien d’autre avant le titre suivant').toBe('H3');
  // Chaque renvoi mène quelque part sur la page.
  const renvois = await page.locator('#sans-compte + p + ul a').evaluateAll((a) => a.map((l) => l.getAttribute('href')));
  expect(renvois).toEqual(['#suppression', '#qui-voit-quoi', '#combien-de-temps']);
  for (const renvoi of renvois) await expect(page.locator(renvoi)).toHaveCount(1);
});

test('en dix secondes : « En bref » mène au bloc, qui s’ouvre sur ce qu’on garde, combien de temps et « Effacer mes données »', async ({ page }) => {
  await page.goto(DONNEES);
  expect(await points(page.locator('#en-bref + ul'))).toContain(EN_BREF);
  await page.locator('#en-bref + ul a[href="#sans-compte"]').click();
  await expect(page.locator('#sans-compte')).toBeInViewport();
  const enGras = await page.locator('#sans-compte + p + ul > li > strong').evaluateAll((s) => s.map((e) => e.textContent.replace(/[\s\u00a0]+/g, ' ').replace(/ :$/, '').trim()));
  expect(enGras.slice(0, 3)).toEqual(['Ce qu’on garde', 'Combien de temps', '« Effacer mes données »']);
  const [, duree, comment] = await points(page.locator('#sans-compte + p + ul'));
  expect(duree).toContain('30 jours');
  expect(duree).toContain('24 heures');
  expect(comment).toContain('sur la page de ta place');
  // Au téléphone, les trois réponses tiennent dans le premier écran, et la barre du bas ne les couvre pas.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#sans-compte').evaluate((h) => h.scrollIntoView({ behavior: 'instant' }));
  const vus = await page.locator('#sans-compte + p + ul > li > strong').evaluateAll((s) => s.slice(0, 3).map((e) => {
    const { left, top, height } = e.getBoundingClientRect();
    return document.elementFromPoint(left + 4, top + height / 2) === e;
  }));
  expect(vus).toEqual([true, true, true]);
});

test('le bloc dit tout ce que la page retient dans le navigateur, et nomme ses boutons comme elle', async ({ page }) => {
  // La mémoire de la page (invite-memoire.mjs), champ par champ : un champ de plus, et cette liste est à relire avec le bloc.
  const boite = new Map();
  const memoire = creerLaMemoire(() => ({ getItem: (nom) => boite.get(nom) ?? null, setItem: (nom, v) => boite.set(nom, v), removeItem: (nom) => boite.delete(nom) }));
  const DIT_DANS_LE_BLOC = {
    cle: 'une clé tirée au hasard, qui ouvre la page de ta place',
    pseudo: 'ton pseudo, ton code, ta place et son numéro de pass, les pseudos et les camps de ta tablée, ton sous-bock',
    page: 'les dernières informations reçues',
    liens: 'les liens par lesquels tu as gardé une place',
    langue: 'la langue de la page, si tu en as changé',
    partie: 'la liste de ces soirées, les liens par lesquels tu as gardé une place et la langue de la page',
  };
  // La version, l’heure de la dernière lecture, l’écart entre deux horloges, le départ en cours : rien sur la personne.
  const TECHNIQUE = ['v', 'lueA', 'ecart', 'depart'];
  expect(Object.keys(memoire.lire()).sort()).toEqual([...Object.keys(DIT_DANS_LE_BLOC), ...TECHNIQUE].sort());
  memoire.cle();
  expect([...boite.keys()], 'une seule entrée dans le stockage local').toEqual(['baromatch:invite']);
  // « Le garder » : il ne reste que les soirées, les liens et la langue, et la page les retire à la première visite, plus de 30 jours après.
  memoire.noter({ pseudo: 'nico', liens: { abc: {} }, langue: 'en' });
  const { partie, liens, langue, ...reste } = memoire.partir({ vers: 'compte', le: 0, soirees: [{}] });
  expect([partie.soirees, Object.keys(liens), langue]).toEqual([[{}], ['abc'], 'en']);
  expect(Object.entries(reste).filter(([, valeur]) => valeur), 'plus rien d’autre que la version').toEqual([['v', 1]]);
  expect([29, 31].map((jours) => perimee(memoire.lire(), jours * 24 * 3_600_000))).toEqual([false, true]);
  // « Effacer mes données » et « La page retire tout ça » : la mémoire part d’un coup, les liens avec.
  memoire.oublier();
  expect([...boite.keys()]).toEqual([]);

  await page.goto(DONNEES);
  const bloc = (await points(page.locator('#sans-compte + p + ul'))).join('\n');
  for (const [champ, phrase] of Object.entries(DIT_DANS_LE_BLOC)) expect(bloc, champ).toContain(phrase);
  expect(normaliser(await page.locator('#sans-compte + p').textContent())).toContain(`« ${normaliser(formulaire.age)} »`);
  for (const bouton of BOUTONS) expect(bloc).toContain(bouton);
});

test('ailleurs dans la page Confidentialité : les bases, qui voit quoi, les durées, Resend, tes droits, ce qui est obligatoire', async ({ page }) => {
  await page.goto(DONNEES);
  for (const [liste, debut, phrase] of AILLEURS) {
    const trouves = (await points(page.locator(liste).first())).filter((point) => debut.test(point));
    expect(trouves, `${liste} : ${debut}`).toHaveLength(1);
    expect(trouves[0]).toContain(phrase);
  }
  // Tes droits : la règle de tout le monde, puis le chemin de qui n’a pas de compte ; et, après la liste, un accès fermé.
  expect(normaliser(await page.locator('#droits + p').textContent())).not.toContain('sans compte');
  expect(normaliser(await page.locator('#droits + p + p').textContent())).toBe(DROITS);
  expect(await page.locator('#droits + p + p').evaluate((p) => p.nextElementSibling.tagName)).toBe('UL');
  expect(normaliser(await page.locator('main > p', { hasText: /^Si ton compte est fermé/ }).textContent())).toBe(COMPTE_FERME);
  // La page d’une tablée : le pseudo de qui invite pour qui a le lien ; les autres pour qui y a sa place.
  const tablee = normaliser(await page.locator('h3:text-is("La page d’une tablée") + p').textContent());
  expect(tablee).toContain('les places qui restent. Si elle te propose de garder ta place, elle te dit aussi le pseudo de la personne qui t’invite, et aucun autre.');
  expect(tablee).toMatch(/Si tu y gardes ta place sans compte, la page te les montre aussi \(voir « Sans compte »\)\.$/);
  const texte = normaliser(await page.locator('main').textContent());
  expect(texte).toContain(PREVENIR);
  // Ce que la page disait avant, faux pour qui garde sa place sans compte.
  expect(texte).not.toContain('Sans elles, tu peux regarder le programme, mais pas garder une place.');
  expect(texte).not.toMatch(SANS_DIRE_LE_COMPTE);
});

test('« Supprimer ton compte » : le chemin de qui n’a pas de compte, avant ce qui est effacé', async ({ page }) => {
  await page.goto(SUPPRIMER);
  expect(normaliser(await page.locator('.document__date + p').textContent())).toBe(SUPPRIMER_DE_QUOI);
  await expect(page.locator('h2#sans-compte')).toHaveText('Sans compte');
  const titres = (await page.locator('main h2').allTextContents()).map(normaliser);
  expect(titres.slice(0, 4)).toEqual(['Depuis l’application (le plus rapide)', 'Sans l’application', 'Sans compte', 'Ce qui est supprimé tout de suite']);
  expect(normaliser(await page.locator('#sans-compte + p').textContent())).toBe(SUPPRIMER_INTRO);
  expect(await points(page.locator('#sans-compte + p + ul'))).toEqual(SUPPRIMER_POINTS);
  // Deux liens : l’adresse où écrire quand on n’a plus sa page, et le détail.
  expect(await page.locator('#sans-compte + p + ul a').evaluateAll((a) => a.map((l) => l.getAttribute('href')))).toEqual(['mailto:contact@baromatch.fr', '/confidentialite.html#sans-compte']);
  for (const bouton of BOUTONS) expect(SUPPRIMER_POINTS.join(' ')).toContain(bouton);
});

test('les règles de l’appli : garder une place, rejoindre une tablée, combien vous êtes, 18 ans dans tous les cas', async ({ page }) => {
  const texte = await texteDe(page, REGLES);
  for (const phrase of REGLES_DITES) expect(texte).toContain(phrase);
  for (const phrase of REGLES_D_AVANT) expect(texte).not.toContain(phrase);
  expect(texte).not.toMatch(SANS_DIRE_LE_COMPTE);
});

test('un blocage n’est jamais promis sans dire « avec son compte »', async ({ page }) => {
  // Ce qu’une personne bloquée ne peut plus faire, phrase par phrase, et celles qui oublient de le dire.
  const interdits = (texte) => texte.match(/[^.]*(?:elle|personne|quelqu’un)[^.]*ne peut (?:plus|pas)[^.]*rejoindre[^.]*/gi) ?? [];
  const sansLeDire = (phrases) => phrases.filter((phrase) => !/avec son compte/i.test(phrase));
  expect(sansLeDire(interdits('Elle ne peut plus rejoindre une tablée où tu es. Avec son compte, elle ne peut pas la rejoindre.'))).toHaveLength(1);
  for (const [chemin, combien] of [[DONNEES, 2], [REGLES, 2]]) {
    const phrases = interdits(await texteDe(page, chemin));
    expect(phrases, chemin).toHaveLength(combien);
    expect(sansLeDire(phrases), chemin).toEqual([]);
  }
});

test('écrire sans avoir de compte : les quatre choses qui retrouvent quelqu’un, jamais une de moins, et ce que ça ne fait pas', async ({ page }) => {
  // Ce qu’une page dit d’écrire pour être retrouvé, et ce qui y manque. La recherche elle-même voit une demande incomplète.
  const LES_QUATRE = ['prénom', 'numéro', 'le bar', 'la soirée'];
  const demandes = (texte) => (texte.match(/(?<!\p{L})écris(?!\p{L})(?:[^.:?]|\.fr)*? avec (?:[^.:?]|\.fr)*/giu) ?? []).filter((d) => /prénom|pseudo|numéro/.test(d));
  const manque = (demande) => LES_QUATRE.filter((chose) => !demande.includes(chose));
  expect(demandes('Écris-nous depuis ton adresse. Écris à contact@baromatch.fr avec ton pseudo, ton numéro de pass et la soirée.').map(manque)).toEqual([['prénom', 'le bar']]);

  const dites = { [DONNEES]: await texteDe(page, DONNEES), [SUPPRIMER]: await texteDe(page, SUPPRIMER), 'la page de sa place': normaliser(invitation.ecrire.join('contact@baromatch.fr')) };
  for (const [ou, texte] of Object.entries(dites)) {
    expect(demandes(texte).length, ou).toBeGreaterThanOrEqual(1);
    expect(demandes(texte).flatMap(manque), ou).toEqual([]);
  }
  // Le bar peut connaître ces quatre choses : elles n’ouvrent que cette soirée, et n’effacent personne qui en a une autre.
  for (const ou of [DONNEES, SUPPRIMER]) {
    expect(dites[ou], ou).toContain('Le bar peut savoir tout ça aussi : ça ne prouve que cette soirée, pas les autres.');
    expect(dites[ou], ou).toMatch(/une fois la soirée finie, .{0,40}si tu n’as pas gardé d’autre place sans compte/);
  }
});

test('aucune promesse en trop : ni « tout est effacé », ni « anonyme », ni « Ouvrir dans l’appli »', async ({ page }) => {
  for (const [chemin] of PAGES) {
    // Le geste de l’appli, dans les règles, garde sa phrase : lâché avant la fin, il ne garde aucune place.
    const texte = (await texteDe(page, chemin)).replace('Si tu lâches avant la fin, rien n’est gardé.', '');
    expect(texte, chemin).not.toMatch(/tout (?:est|sera|a été) effacé|rien n(?:’|e )(?:est|reste|sera) (?:gardé|plus)|on ne garde rien|effacée?s? (?:partout|pour toujours|définitivement)/i);
    // Une personne n’est jamais dite anonyme : « pas anonyme ». Un bar, lui, le devient (sa fiche, au bout de 12 mois).
    for (const [autour] of texte.matchAll(/.{0,14}anonym\S*/gi)) expect(autour, chemin).toMatch(/pas anonymes?\b|(?:bar|il) devient anonyme/);
    // On dit « sans compte », jamais « invité » : pour un fan, c’est l’ami assis à sa table.
    expect(texte, chemin).not.toMatch(/Ouvrir dans l’appli|(?<!\p{L})invitée?s?(?!\p{L})/iu);
  }
});

test('chaque phrase sur une place gardée sans compte dit sa condition', async ({ page }) => {
  // La recherche elle-même : une promesse sans condition est trouvée ; une phrase qui dit la sienne, ou qui parle d’autre chose, non.
  expect(sansCondition(['Tu gardes ta place sans compte.', 'Une place sans compte se garde 30 jours.', 'Si tu gardes ta place sans compte, tu les acceptes.', 'Tu votes d’un appui, sans compte et sans nom.']))
    .toEqual(['Tu gardes ta place sans compte.', 'Une place sans compte se garde 30 jours.']);
  for (const [chemin, combien] of PAGES) {
    await page.goto(chemin);
    const phrases = await phrasesHorsDuBloc(page);
    expect(sansCondition(phrases), chemin).toEqual([]);
    expect(phrases.filter(parleDUnePlaceSansCompte).length, `${chemin} : la recherche lit bien ces phrases`).toBeGreaterThanOrEqual(combien);
  }
});

test('les espaces insécables : avant « : », « ; » et « » », après « « », entre un nombre et ce qu’il compte', async ({ page }) => {
  for (const [chemin] of PAGES) {
    await page.goto(chemin);
    // Les paragraphes et les points de ces pages qui parlent de qui n’a pas de compte, tels qu’ils sont écrits.
    const ecrits = await page.evaluate(() => [...document.querySelectorAll('main p, main li')].map((e) => e.textContent.replace(/[ \t\r\n]+/g, ' '))
      .filter((t) => /sans compte|page d’un lien|page du lien|Effacer mes données|Le garder|page de ta place|réservent Baromatch/i.test(t)));
    expect(ecrits.length, chemin).toBeGreaterThanOrEqual(4);
    const fautes = ecrits.flatMap((t) => t.match(/.{0,20}(?:\S [:;?!»]|« \S|\d (?:ans|jours?|heures?|minutes?|mois|personnes?)\b).{0,10}/g) ?? []);
    expect(fautes, chemin).toEqual([]);
  }
});

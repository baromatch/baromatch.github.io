// La page Confidentialité et la page « Supprimer ton compte » disent ce qui est vrai aujourd’hui : une seule adresse
// pour les demandes sur les données, aucun service qui ne reçoit rien décrit comme destinataire, aucune garantie ni
// durée automatique annoncée comme déjà en place, et rien qui ressemble à une case à remplir.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { racine } from './outils/environnement.mjs';

const normaliser = (texte) => texte.replace(/[\s  ]+/g, ' ').trim();
const texteDe = async (page, chemin) => {
  await page.goto(chemin);
  return normaliser(await page.locator('main').innerText());
};

// Les fichiers servis aux visiteurs (les tests, qui vérifient justement son absence, ne sont pas lus).
test('une seule adresse pour les données : contact@baromatch.fr, nulle part l’ancienne adresse dédiée', async () => {
  const fichiers = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: racine, encoding: 'utf8' })
    .split('\0')
    .filter((f) => /\.(?:html|js|mjs|json|txt|xml)$/.test(f) && !f.startsWith('tests/') && existsSync(path.join(racine, f)));
  const avecLAncienne = fichiers.filter((f) => readFileSync(path.join(racine, f), 'utf8').includes('confidentialite' + '@'));
  expect(avecLAncienne).toEqual([]);
});

test('la page Confidentialité : contact@ partout, aucune case à remplir', async ({ page }) => {
  const texte = await texteDe(page, '/confidentialite.html');
  const mails = await page.locator('main a[href^="mailto:"]').evaluateAll((a) => [...new Set(a.map((l) => l.getAttribute('href').split('?')[0]))]);
  expect(mails).toEqual(['mailto:contact@baromatch.fr']);
  expect(texte).not.toMatch(/\[|\]|à compléter|à préciser|TODO|⚠/i);
});

test('la page Confidentialité ne décrit comme destinataire ni Mapbox ni Anthropic, et nomme Google là où il reçoit quelque chose', async ({ page }) => {
  const texte = await texteDe(page, '/confidentialite.html');
  // Le pseudo est vérifié par le serveur seul, avec une liste de mots ; les photos, seules envoyées à Anthropic, sont
  // fermées : la page ne le nomme pas tant qu’elle ne les décrit pas.
  expect(texte).not.toMatch(/Mapbox|Anthropic/);
  // Google reçoit trois choses : l’adresse Gmail des testeurs Android ; sur Android, à partir de la version 0.2.1 de
  // l’appli, les notifications de notre serveur (Firebase Cloud Messaging) ; et ce que ML Kit, qui lit les QR sur
  // Android, peut lui envoyer. Il n’est nommé que là : ces parties, la ligne des notifications du serveur, ses lignes
  // dans les prestataires et dans les durées, la déconnexion et la suppression du compte.
  const horsDeGoogle = await page.locator('main').evaluate((main) => {
    const copie = main.cloneNode(true);
    for (const partie of ['#testeurs-android + ul', '#google', '#camera', '#notifications + ul > li:nth-child(2)', '#deconnexion + p + ul + p']) {
      copie.querySelector(partie).remove();
    }
    for (const liste of ['#prestataires + ul', '#combien-de-temps ~ ul', '#suppression ~ ul']) {
      for (const li of copie.querySelector(liste).querySelectorAll(':scope > li')) if (/Google|Firebase|ML Kit/.test(li.textContent)) li.remove();
    }
    return copie.textContent;
  });
  expect(horsDeGoogle).not.toMatch(/Google|Firebase|ML Kit/);
  // Les rapports d’erreurs : Sentry, une fois allumé, en Europe, 30 jours, sans rien qui désigne quelqu’un.
  const plantages = normaliser(await page.locator('#plantages ~ ul').first().innerText());
  await expect(page.locator('#plantages + p')).toContainText('Tant qu’on ne l’a pas allumé, aucun rapport ne part chez lui.');
  expect(plantages).toContain('dans la région Europe de Sentry (Francfort, en Allemagne). Sentry garde les rapports 30 jours avec son offre gratuite (90 jours avec une offre payante), puis les efface.');
  expect(plantages).toContain('le code enlève ton adresse mail, ton pseudo, un prénom, l’identifiant de ton compte');
  expect(plantages).toContain('Avant de l’allumer, on règle notre compte Sentry pour qu’il ne la garde pas.');
  // Ce que le kit de Sentry de l’appli peut envoyer de lui-même : la page le dit.
  expect(plantages).toContain('un signal sans compte qui compte les ouvertures sans plantage');
  expect(plantages).toContain('Un rapport n’est rattaché à aucun compte');
  await expect(page.locator('#prestataires + ul > li', { hasText: /^Sentry/ })).toContainText('une fois qu’on l’a allumé');
  // Les mails d’alerte, par Resend : des chiffres, jamais un fan.
  await expect(page.locator('#prestataires + ul > li', { hasText: /^Resend/ })).toContainText('ils ne disent que la sorte d’alerte et des chiffres, jamais un fan, un pseudo, une adresse mail, un code ni le nom d’un bar');
  // Les notifications : celles du serveur sont allumées sur iPhone depuis le 1er novembre 2026 ; sur Android, elles
  // passent par Google à partir de la version 0.2.1 de l’appli, celle de Google Play (aucune date d’allumage n’est dite).
  await expect(page.locator('#notifications + ul')).toContainText('sur iPhone, elles sont allumées depuis le 1er novembre 2026');
  await expect(page.locator('#notifications + ul')).toContainText('Sur Android, à partir de la version 0.2.1 de l’appli, celle de Google Play, elles passent par le service de notifications de Google, Firebase Cloud Messaging');
  // Les photos : fermées, et la page sera mise à jour avant.
  expect(texte).toContain('Les photos de profil ne sont pas ouvertes pour l’instant.');
  expect(texte).toContain('Avant de les ouvrir, on mettra cette page à jour');
});

test('la page Confidentialité : l’hébergement aux Pays-Bas, et aucune garantie de transfert annoncée comme établie', async ({ page }) => {
  const texte = await texteDe(page, '/confidentialite.html');
  await expect(page.locator('#prestataires + ul')).toContainText('en Europe (Pays-Bas)');
  expect(texte).not.toMatch(/clauses contractuelles types|Data Privacy Framework|mécanisme équivalent|pour notre compte/);
  expect(texte).toContain('Pour toute question sur ces transferts, écris-nous');
  // Les transferts, prestataire par prestataire : chaque ligne des prestataires dit son pays ; le paragraphe qui suit dit
  // qu’une société américaine peut transférer même ce qu’elle garde en Europe, et que l’IGN, en France, ne transfère rien.
  // Aucune garantie n’y est nommée : aucune n’est encore établie.
  const transferts = normaliser(await page.locator('#prestataires + ul + p').innerText());
  expect(transferts).toContain('Avec ces sociétés américaines, tes données peuvent être transférées hors de l’Union européenne, notamment aux États-Unis, même quand elles sont gardées en Europe.');
  expect(transferts).toContain('La Géoplateforme de l’IGN, elle, est en France : pas de transfert.');
  expect(transferts).not.toMatch(/garanti|encadr|cadre|contrat|certifi/);
});

test('la page Confidentialité : les durées que l’effacement automatique applique depuis le 2 novembre 2026', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const duree = normaliser(await page.locator('#combien-de-temps ~ ul').first().innerText());
  expect(duree).toContain('Tes sessions de connexion : effacées 30 jours après leur fin.');
  expect(duree).toContain('Les matchs que tu veux voir : effacés 30 jours après le match.');
  expect(duree).toContain('L’adresse IP et l’appareil, dans les sessions et les traces de sécurité : effacés au bout de 6 mois.');
  const texte = await texteDe(page, '/confidentialite.html');
  expect(texte).not.toMatch(/effacée? automatiquement|Les journaux techniques : 30 jours|rien n’est gardé|anonymisé/);
  // La recherche d’adresse : les adresses trouvées sont gardées 5 minutes.
  expect(texte).toContain('Notre serveur garde les adresses trouvées 5 minutes');
});

// La recherche de la carte (le besoin n° 40 de l’appli, 27 octobre 2026) : tout ce que le fan tape, dès 3 caractères,
// part vers l’IGN, même un nom de bar ou de club ; la réponse reste 5 minutes, sans le compte. Et les messages de Baromatch
// sur un match (le besoin n° 41) : à qui, combien, et comment les couper ; un accord, coupé au départ, sur iPhone comme
// sur Android (les notifications du serveur y passent par Google à partir de la version 0.2.1 de l’appli).
test('la page Confidentialité : tout texte de la recherche part vers l’IGN, et les messages de Baromatch sur un match', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const ligneRecherche = page.locator('#position + ul > li', { hasText: 'La recherche de la carte' });
  await expect(ligneRecherche).toHaveCount(1);
  await expect(page.locator('#messages-match')).toHaveCount(1);
  const recherche = normaliser(await ligneRecherche.innerText());
  expect(recherche).toContain('tout ce que tu tapes dans la recherche, dès 3 caractères, part de notre serveur vers la Géoplateforme de l’IGN');
  expect(recherche).toContain('Pas seulement une adresse : un nom de bar, de club ou de quartier part aussi.');
  expect(recherche).toContain('L’IGN ne reçoit que ce texte : ni ton compte, ni ton adresse IP.');
  expect(recherche).toContain('Notre serveur garde les adresses trouvées 5 minutes, sans ton compte');
  const texte = await texteDe(page, '/confidentialite.html');
  expect(texte).not.toContain('recherche d’adresse');
  const messages = normaliser(await page.locator('#messages-match').innerText());
  expect(messages).toContain('sur iPhone comme sur Android, Baromatch peut t’envoyer de temps en temps un message sur un match : un match qui approche, ou la mi-temps.');
  expect(messages).toContain('Seulement si tu as allumé « Messages de Baromatch » dans Réglages (il est coupé au départ) : c’est ton accord, et notre serveur garde la date où tu l’as donné.');
  expect(messages).toContain('Et seulement si une de tes arrivées a été validée dans un bar ces 7 derniers jours');
  expect(messages).toContain('Par match, au plus une de ces notifications : ton club qui joue, une soirée qui ouvre, ou ce message. Aucune pour un match où tu as déjà ta place.');
  expect(messages).not.toContain('Offres des bars');
  expect(messages).toContain('Pour ne plus les recevoir, coupe « Messages de Baromatch » dans Réglages : ton accord est retiré.');
  // Couper les notifications du téléphone les cache, sans retirer l’accord gardé avec le compte.
  expect(messages).toContain('Couper les notifications de Baromatch dans les réglages de ton téléphone les cache aussi, sans retirer ton accord.');
  // Sur Android, avec une version de l’appli plus ancienne que la 0.2.1, aucune n’arrive : la page le dit, juste avant.
  await expect(page.locator('#notifications + ul > li').nth(1)).toContainText('Avec une version plus ancienne, aucune n’arrive sur Android : seules tes soirées sonnent, depuis ton téléphone.');
  expect(texte).not.toMatch(/y arriveront|Sur Android, pas encore/);
  // Sa base est écrite, et le résumé « en clair » des intérêts légitimes, auquel renvoie le droit de s’opposer, la compte.
  const base = page.locator('#pourquoi + p + ul > li', { hasText: 'T’envoyer de temps en temps un message sur un match' });
  await expect(base).toHaveCount(1);
  // Un accord, coupé au départ, plus notre intérêt légitime.
  await expect(base).toContainText('ton accord, donné en allumant « Messages de Baromatch » dans Réglages (il est coupé au départ), sur iPhone comme sur Android : te dire qu’un match approche');
  await expect(base).not.toContainText('intérêt légitime');
  await expect(base).toContainText('ou qu’il arrive à la mi-temps');
  await expect(page.locator('#pourquoi ~ p', { hasText: 'Nos intérêts légitimes, en clair' })).not.toContainText('mi-temps');
  expect(await texteDe(page, '/confidentialite.html')).toContain('« Messages de Baromatch », coupé tant que tu ne l’allumes pas ;');
  expect(await texteDe(page, '/confidentialite.html')).not.toContain('Offres des bars');
  await expect(page.locator('#pourquoi + p + ul a[href="#messages-match"]')).toHaveCount(1);
});

// Les notifications des iPhone, allumées le 1er novembre 2026 : celles de notre serveur passent par Apple. La page le dit :
// ce qu’Apple reçoit (jamais qui tu es), combien de temps, Apple dans les prestataires et dans les durées ; rien chez
// Apple pour un téléphone Android, et la page ne nomme Apple nulle part ailleurs. Sur Android, à partir de la version
// 0.2.1 de l’appli (celle de Google Play), elles passent par Google, Firebase Cloud Messaging : ce que Google reçoit,
// l’identifiant d’installation de Firebase, ce qui est effacé à la déconnexion et ce qui reste ; aucune durée chiffrée
// chez Google, que la page ne connaît pas.
test('la page Confidentialité : les notifications de notre serveur passent par Apple sur iPhone, par Google sur Android à partir de la version 0.2.1', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const serveur = normaliser(await page.locator('#notifications + ul > li').nth(1).innerText());
  expect(serveur).toContain('Les notifications de notre serveur : sur iPhone, elles sont allumées depuis le 1er novembre 2026. Elles passent par le service de notifications d’Apple (voir ci-dessous).');
  expect(serveur).toContain('Sur Android, à partir de la version 0.2.1 de l’appli, celle de Google Play, elles passent par le service de notifications de Google, Firebase Cloud Messaging (voir ci-dessous). Avec une version plus ancienne, aucune n’arrive sur Android : seules tes soirées sonnent, depuis ton téléphone.');
  // Plus aucune phrase ne dit qu’elles attendent d’être allumées : sur iPhone, elles le sont ; sur Android, elles passent
  // par Google avec la version de Google Play.
  const toute = await texteDe(page, '/confidentialite.html');
  expect(toute).not.toMatch(/tant qu’on ne les a pas allumées|tant qu’on n’a pas allumé celles de notre serveur|une fois qu’on les a allumées|quand les notifications de notre serveur arriveront sur ton téléphone|n’arrivent pas encore|pas encore allumées|Avant qu’elles arrivent sur Android/);
  await expect(page.locator('#notifications + ul > li').nth(2)).toHaveAttribute('id', 'apple');
  await expect(page.locator('#notifications + ul > li').nth(3)).toHaveAttribute('id', 'google');
  await expect(page.locator('#notifications + ul > li').nth(1).locator('a[href="#apple"]')).toHaveCount(1);
  await expect(page.locator('#notifications + ul > li').nth(1).locator('a[href="#google"]')).toHaveCount(1);
  const google = normaliser(await page.locator('#google').innerText());
  expect(google).toContain('Ce que Google reçoit, sur Android : pour chaque notification de notre serveur, le jeton de notifications de ton téléphone, le titre et le texte de la notification (celles des matchs de ton club et de « Ta semaine » nomment ton club), et de quoi ouvrir le bon écran de l’appli (le bar, le match ou la semaine concernés).');
  expect(google).toContain('quand un bar valide ton arrivée, un signal qui ne s’affiche pas, pour mettre ton écran à jour : le bar, le match et le numéro de cette arrivée.');
  expect(google).toContain('Jamais ton adresse mail, ton pseudo ni l’identifiant de ton compte.');
  expect(google).toContain('Google garde une notification le temps qu’elle arrive sur ton téléphone, selon ses propres règles.');
  // Sur Android 12 ou plus ancien, les notifications sont autorisées d’office, sans question : le jeton part dès que
  // le fan est connecté.
  expect(google).toContain('Rien ne part chez Google pour les notifications tant que tu n’es pas connecté, ni tant que les notifications de Baromatch ne sont pas autorisées sur ton téléphone : sur Android 13 et plus, il te pose la question ; sur Android 12 ou plus ancien, elles le sont d’office.');
  expect(google).toContain('Google peut alors recevoir aussi un identifiant d’installation de Firebase, tiré au hasard, et l’adresse IP de ton téléphone.');
  expect(google).toContain('Quand tu te déconnectes ou que tu supprimes ton compte, l’appli demande à Google d’effacer ce jeton, si ton téléphone est en ligne ; l’identifiant d’installation peut rester jusqu’à ce que tu désinstalles l’appli.');
  expect(google).toContain('Pour un iPhone, rien de cela ne part chez Google.');
  expect(google).not.toMatch(/\d+\s*(?:heures?|jours?|semaines?|mois)/);
  const chezGoogle = page.locator('#prestataires + ul > li', { hasText: /^Google transmet/ });
  await expect(chezGoogle).toHaveCount(1);
  await expect(chezGoogle).toContainText('Google transmet à ton téléphone Android les notifications de notre serveur, par Firebase Cloud Messaging, à partir de la version 0.2.1 de l’appli');
  await expect(chezGoogle).toContainText('Sur Android, son outil ML Kit lit aussi les QR dans l’appli');
  await expect(chezGoogle).toContainText('Google est une société américaine.');
  await expect(chezGoogle.locator('a')).toHaveCount(2);
  expect(await chezGoogle.locator('a').evaluateAll((a) => a.map((l) => l.getAttribute('href')))).toEqual(['#google', '#camera']);
  const apple = normaliser(await page.locator('#apple').innerText());
  expect(apple).toContain('pour chaque notification de notre serveur, le jeton de notifications de ton iPhone, le titre et le texte de la notification (celles des matchs de ton club et de « Ta semaine » nomment ton club)');
  expect(apple).toContain('Jamais ton adresse mail, ton pseudo ni l’identifiant de ton compte.');
  expect(apple).toContain('Apple garde une notification le temps qu’elle arrive sur ton iPhone, 12 heures au plus.');
  expect(apple).toContain('Pour un téléphone Android, rien ne part chez Apple.');
  const prestataire = page.locator('#prestataires + ul > li', { hasText: /^Apple/ });
  await expect(prestataire).toHaveCount(1);
  await expect(prestataire).toContainText('transmet à ton iPhone les notifications de notre serveur, allumées depuis le 1er novembre 2026');
  await expect(prestataire).toContainText('Apple est une société américaine.');
  const durees = (await page.locator('#combien-de-temps ~ ul').first().locator('> li').allInnerTexts()).map(normaliser);
  expect(durees).toContain('Les notifications de notre serveur chez Apple, pour un iPhone : le temps qu’elles arrivent, 12 heures au plus.');
  // Chez Google : le temps qu’elles arrivent, sans chiffre ; le jeton effacé à la déconnexion, si le téléphone est en
  // ligne ; l’identifiant d’installation de Firebase, jusqu’à la désinstallation ; ce que ML Kit envoie, selon Google.
  expect(durees).toContain('Les notifications de notre serveur chez Google, pour un téléphone Android : le temps qu’elles arrivent, selon les règles de Google.');
  // L’appli demande à Google d’effacer le jeton ; ce que Google en fait suit ses propres règles.
  expect(durees).toContain('Le jeton de notifications chez Google : selon les règles de Google. Quand tu te déconnectes ou que tu supprimes ton compte, l’appli lui demande de l’effacer, si ton téléphone est en ligne.');
  expect(durees).toContain('L’identifiant d’installation de Firebase : il peut rester jusqu’à ce que tu désinstalles l’appli.');
  expect(durees).toContain('Ce que ML Kit peut envoyer à Google, sur Android : selon les règles de Google.');
  const choix = normaliser(await page.locator('#notifications + ul > li', { hasText: 'Tes choix, dans Réglages' }).innerText());
  expect(choix).toContain('Ces cinq choix valent aussi sur Android, à partir de la version 0.2.1 de l’appli.');
  expect(choix).not.toContain('pour l’instant');
  expect(choix).not.toContain('pas encore');
  // La déconnexion et la suppression du compte : sur Android, l’appli demande à Google d’effacer le jeton.
  await expect(page.locator('#deconnexion + p + ul + p')).toContainText('Sur Android, l’appli demande aussi à Google d’effacer ce jeton.');
  await expect(page.locator('#suppression ~ ul').first().locator('> li', { hasText: /^Chez nos prestataires/ })).toContainText('Sur Android, l’appli demande à Google d’effacer le jeton de notifications, si ton téléphone est en ligne ; l’identifiant d’installation de Firebase peut rester jusqu’à ce que tu désinstalles l’appli.');
  // Apple n’est nommé que là : la ligne des notifications du serveur, ce qu’Apple reçoit, ses prestataires, sa durée.
  const ailleurs = await page.locator('main').evaluate((main) => {
    const copie = main.cloneNode(true);
    copie.querySelector('#apple').remove();
    copie.querySelector('#notifications + ul > li:nth-child(2)').remove();
    for (const li of copie.querySelectorAll('#prestataires + ul > li, #combien-de-temps ~ ul > li')) if (li.textContent.includes('Apple')) li.remove();
    return copie.textContent;
  });
  expect(ailleurs).not.toMatch(/Apple/);
});

// La caméra (version des stores) : elle lit un QR ; l’image reste sur le téléphone, seul le code lu part chez Baromatch.
// Sur iPhone, la lecture passe par le téléphone lui-même ; sur Android, par ML Kit, un outil de Google dans l’appli, qui
// peut envoyer à Google des informations sur son fonctionnement et un identifiant d’installation, jamais l’image.
test('la page Confidentialité : la caméra lit le QR sur le téléphone, et ML Kit sur Android n’envoie jamais l’image', async ({ page }) => {
  await page.goto('/confidentialite.html');
  await expect(page.locator('#camera')).toHaveCount(1);
  // Juste après ce qu’on ne collecte pas, dans « Ce qu’on collecte ».
  await expect(page.locator('#camera')).toHaveJSProperty('tagName', 'P');
  expect(await page.locator('#camera').evaluate((p) => p.previousElementSibling.textContent.startsWith('Ce qu’on ne collecte pas'))).toBe(true);
  const camera = normaliser(await page.locator('#camera').innerText());
  expect(camera).toBe('La caméra : elle sert à lire un QR (celui du bar quand tu arrives ; pour l’équipe d’un bar, le pass d’un fan ou le QR du patron). L’image reste sur ton téléphone : seul le code lu part chez Baromatch. Sur iPhone, la lecture passe par le téléphone lui-même ; sur Android, par ML Kit, un outil de Google dans l’appli, qui peut envoyer à Google des informations sur son fonctionnement et son propre identifiant d’installation, jamais l’image.');
});

// Les sauvegardes : faites par nous, chiffrées, effacées une fois leurs 28 jours passés, à la sauvegarde suivante
// (5 semaines avec une sauvegarde par semaine, puis 30 jours dans la corbeille du stockage en ligne : 65 jours au plus), jamais chez Railway ; un compte supprimé y reste autant. Et chaque durée de conservation de l’appli a sa ligne dans « Combien de temps ».
test('la page Confidentialité : les sauvegardes chiffrées, 65 jours au plus, et une ligne par durée', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const sauvegardes = normaliser(await page.locator('#sauvegardes + ul').innerText());
  expect(sauvegardes).toContain('Qui les fait : nous, pas Railway.');
  expect(sauvegardes).toContain('chaque copie est chiffrée avec une phrase de passe que seul le responsable de Baromatch connaît');
  expect(sauvegardes).toContain('Jamais chez Railway.');
  expect(sauvegardes).toContain('une sauvegarde est effacée une fois ses 28 jours passés, au moment de la sauvegarde suivante, avec sa deuxième copie');
  expect(sauvegardes).toContain('une copie vit donc 5 semaines au plus');
  expect(sauvegardes).toContain('la copie effacée peut encore rester 30 jours dans sa corbeille, toujours chiffrée : 65 jours au plus en tout.');
  expect(sauvegardes).not.toContain('à la main, chaque semaine');
  expect(sauvegardes).toContain('par exemple OneDrive, de Microsoft, une société américaine');
  expect(sauvegardes).not.toContain('effacée au bout de 28 jours');
  expect(sauvegardes).toContain('il reste dans les sauvegardes faites avant, jusqu’à ce qu’elles soient effacées : 65 jours au plus.');
  await expect(page.locator('#suppression + p + ul')).toContainText('ton compte reste dans les sauvegardes faites avant ta suppression, jusqu’à ce qu’elles soient effacées : 65 jours au plus');
  await expect(page.locator('#prestataires + ul > li', { hasText: /^Railway/ })).toContainText('Railway ne fait pas de sauvegarde de notre base : c’est nous qui les faisons');
  const texte = await texteDe(page, '/confidentialite.html');
  expect(texte).not.toMatch(/sauvegarde de notre base, chez Railway|copies de sauvegarde de notre base, chez Railway/);
  await page.goto('/confidentialite.html');
  const durees = (await page.locator('#combien-de-temps ~ ul').first().locator('> li').allInnerTexts()).map(normaliser);
  for (const ligne of [
    'L’heure à laquelle tu dis arriver avec « Je suis en retard », et l’heure jusqu’à laquelle ta place est alors gardée : effacées un jour après le coup d’envoi.',
    'L’attente après des mauvais mots de passe, pour l’équipe des bars : 24 heures après le dernier mauvais mot de passe.',
    'La case « mot de passe à changer » d’un compte de bar : jusqu’à ce que la personne choisisse son propre mot de passe.',
    'Les sauvegardes chiffrées de notre base : effacées une fois leurs 28 jours passés, à la sauvegarde suivante (65 jours au plus, corbeille du stockage en ligne comprise).',
    'Les rapports d’erreurs chez Sentry, une fois allumé : 30 jours avec son offre gratuite, 90 avec une offre payante.',
    'Nos mails d’alerte, sans donnée personnelle : dans notre boîte mail tant qu’on les garde, et chez Resend selon ses conditions.',
    'Les compteurs du service (des nombres par tranche de 5 minutes, sans personne) : 2 heures.',
    'La demande d’un bar envoyée par le formulaire du site : 12 mois, puis elle est effacée (voir « Les demandes des bars »).',
  ]) expect(durees).toContain(ligne);
});

// Ce qui a changé pour les fans en octobre 2026 : « Je suis en retard », les places en direct (des chiffres), « Je veux
// le voir » pour tout Paris, la confirmation des 18 ans redemandée après une déconnexion, et ce que la déconnexion et la
// suppression effacent du téléphone. Ce qui vient avec l’appli le dit (« Avec la mise à jour d’octobre 2026 de l’appli »).
test('la page Confidentialité : le retard annoncé, les places en direct, tout Paris, la déconnexion', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const retard = normaliser(await page.locator('#retard + ul').innerText());
  expect(retard).toContain('tu peux prévenir le bar que tu arrives dans 10, 20 ou 30 minutes, une fois par place');
  expect(retard).toContain('Ni ta position, ni un message.');
  expect(retard).toContain('toi, et le bar de cette soirée, pendant la soirée');
  expect(retard).toContain('Combien de temps : effacées un jour après le coup d’envoi. Si tu supprimes ton compte, elles sont effacées tout de suite.');
  expect(retard).toContain('La trace de sécurité (que tu as prévenu, et de combien de minutes) suit la durée des traces de sécurité');
  await expect(page.locator('#qui-voit-quoi + ul')).toContainText('se mettent à jour en direct sur les téléphones : ce sont des chiffres seulement, jamais qui a pris ou rendu une place');
  const notifications = normaliser(await page.locator('#notifications + ul').innerText());
  expect(notifications).toContain('« Je veux le voir », dit sans choisir de quartier, compte pour tout Paris : il entre dans les chiffres des bars de Paris, des nombres sans ton pseudo');
  expect(notifications).toContain('quand un bar ouvre une soirée pour ce match en réponse à ces envies');
  expect(notifications).toContain('ils quittent l’écran verrouillé dès que tu te déconnectes, que tu supprimes ton compte ou que tu coupes « Mes soirées »');
  await expect(page.locator('#collecte + ul')).toContainText('elle est effacée du téléphone quand tu te déconnectes : la personne qui se connecte ensuite sur ce téléphone confirme pour elle-même');
  await expect(page.locator('#collecte + ul')).toContainText('notre serveur le vérifie seul, avec cette liste, sans l’envoyer à aucun autre service');
  const deconnexion = normaliser(await page.locator('#deconnexion + p + ul').innerText());
  expect(deconnexion).toContain('ta confirmation d’avoir 18 ans : la personne qui se connecte ensuite confirme pour elle-même');
  expect(deconnexion).toContain('les rappels de tes places sur l’écran verrouillé');
  expect(deconnexion).toContain('le fichier de tes données et les images de story ou de badge');
  await expect(page.locator('#deconnexion + p')).toContainText('Avec la mise à jour d’octobre 2026 de l’appli');
  // Le jeton n’est retiré que par « Me déconnecter » : pas quand le serveur ferme la session.
  await expect(page.locator('#deconnexion + p + ul + p')).toContainText('Si c’est notre serveur qui a fermé la session, le jeton reste enregistré avec ton compte.');
  const suppression = normaliser(await page.locator('#suppression + p + ul').innerText());
  expect(suppression).toContain('elle retire aussi de l’écran verrouillé les rappels de tes places, et efface le fichier de tes données et les images de story ou de badge');
  expect(suppression).toContain('l’heure à laquelle tu avais dit arriver avec « Je suis en retard »');
});

// L’équipe des bars : l’attente après des mauvais mots de passe (par réseau, ce qui est gardé, 24 heures), le
// changement de mot de passe qui ferme les autres sessions, le premier mot de passe à changer, le code de porte, et la
// copie hors ligne de la console qui ne garde plus les réservations. Plus la phrase d’avant (« tu ne peux pas encore le
// changer toi-même »), devenue fausse.
test('la page Confidentialité : l’équipe des bars, ses mots de passe et le code de porte', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const equipe = normaliser(await page.locator('#equipe-des-bars + p + ul').innerText());
  expect(equipe).toContain('le prochain essai pour cette adresse, depuis le même réseau, doit attendre');
  expect(equipe).toContain('C’est compté par réseau, pas pour tout le compte');
  expect(equipe).toContain('une empreinte de l’adresse mail tapée (pas l’adresse elle-même), le réseau d’où l’essai est parti (son adresse IP), le nombre de mauvais mots de passe d’affilée, l’heure du dernier et la fin de l’attente');
  expect(equipe).toContain('Chaque réseau est oublié 24 heures après son dernier mauvais mot de passe');
  expect(equipe).toContain('Aujourd’hui, pour une connexion par la console, ce réseau est celui de notre serveur de console');
  expect(equipe).toContain('Changer ton mot de passe ferme tout de suite tes autres sessions');
  expect(equipe).toContain('si c’est le patron qui a choisi ton mot de passe en t’ajoutant, tu en choisis un à toi à ta première connexion');
  expect(equipe).toContain('un QR à usage unique, valable 10 minutes');
  expect(equipe).toContain('On ne garde pas ce code lui-même, seulement une empreinte');
  expect(equipe).toContain('jamais les réservations, l’équipe ni les arrivées. Cette copie est vidée quand la session se termine sur ce navigateur.');
  expect(equipe).not.toMatch(/tu ne peux pas encore le changer|cette copie reste après la déconnexion/);
});

// Ce que voit le bar, et l’indice anti-triche : les pseudos pendant la soirée seulement, plus l’identifiant du compte,
// un indice tiré des seules arrivées dans ce bar ; l’indice complet reste dans notre journal. Le code d’arrivée ne
// retrouve à la porte que les fans que ce bar connaît ce jour-là. Plus aucune des phrases d’avant, devenues fausses.
test('la page Confidentialité : ce que voit le bar, l’indice anti-triche et la portée du code d’arrivée', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const bar = normaliser(await page.locator('#qui-voit-quoi + ul > li', { hasText: /^Le bar où tu réserves/ }).innerText());
  expect(bar).toContain('voit dans ses listes, le soir du match (de 3 heures avant le coup d’envoi à 3 heures après), ton pseudo');
  expect(bar).toContain('Pour ses autres soirées, avant comme après, il ne voit que des chiffres. Il ne reçoit pas l’identifiant de ton compte.');
  expect(bar).toContain('cet indice ne tient compte que des arrivées dans ce bar, jamais de tes arrivées dans d’autres bars');
  expect(bar).toContain('combien de fans sont revenus chez lui (au moins deux arrivées sur la période qu’il choisit)');
  await expect(page.locator('#qui-voit-quoi + ul > li', { hasText: /^Notre journal de sécurité/ })).toContainText('tient compte aussi de ta dernière arrivée dans un autre bar. Il sert à repérer la triche, et aucun bar ne le reçoit.');
  await expect(page.locator('#pass + ul')).toContainText('il ne retrouve que les fans que ce bar connaît ce jour-là');
  const texte = await texteDe(page, '/confidentialite.html');
  expect(texte).not.toMatch(/jusqu’à 3 jours avant, dans sa console|Il reçoit aussi un identifiant technique de ton compte|Aujourd’hui, cet indice tient compte de ta dernière arrivée|l’équipe de n’importe quel bar Baromatch peut s’en servir|dans un bar Baromatch dans les 7 jours/);
});

// La modération des pseudos : ce qui est gardé d’un signalement, ce que voit la plateforme (des nombres, jamais qui),
// aucun bar, et le renommage décidé par une personne, jamais par les signalements seuls.
test('la page Confidentialité : les pseudos signalés, ce que voit la plateforme, et le renommage', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const signalements = normaliser(await page.locator('#signalements + ul').innerText());
  expect(signalements).toContain('qui signale (ton compte), le compte signalé, la raison choisie et la date');
  expect(signalements).toContain('La personne signalée ne sait jamais qui l’a signalée, et aucun bar ne voit les signalements de pseudos.');
  expect(signalements).toContain('le pseudo d’aujourd’hui, le nombre de personnes qui l’ont signalé, les raisons, et les dates du premier et du dernier signalement. Jamais qui a signalé, jamais une adresse mail.');
  expect(signalements).toContain('un signalement n’agit jamais tout seul');
  expect(signalements).toContain('qui reçoit alors un pseudo tiré au hasard');
  expect(signalements).toContain('L’ancien pseudo n’est pas gardé.');
  expect(signalements).toContain('n’est pas enregistré avant 30 jours après le sien');
  await expect(page.locator('#pourquoi + p + ul')).toContainText('Refuser un pseudo insultant, traiter les signalements et bannir un compte qui triche');
});

test('la page « Supprimer ton compte » : contact@, ce qui part tout de suite, et ce qui reste pseudonymisé', async ({ page }) => {
  const texte = await texteDe(page, '/supprimer-mon-compte.html');
  const mails = await page.locator('main a[href^="mailto:"]').evaluateAll((a) => a.map((l) => l.getAttribute('href').split('?')[0]));
  expect([...new Set(mails)]).toEqual(['mailto:contact@baromatch.fr']);
  expect(texte).toContain('L’adresse IP et le type d’appareil de tes traces de sécurité.');
  expect(texte).toContain('ta place en liste d’attente, tes notifications, et ta photo si tu en avais une');
  expect(texte).toContain('ta langue');
  expect(texte).toContain('Ces données sont pseudonymisées');
  expect(texte).not.toMatch(/Personne ne peut plus les relier à toi|au bout de 6 mois|sans ton historique/);
  expect(texte).toContain('sans adresse IP ni appareil, avec une empreinte de ton adresse mail');
  await expect(page.locator('.document__date')).toHaveText('Mise à jour le 2 novembre 2026');
});

// « Bloquer » est dans l’appli depuis le 1er novembre 2026 : la page Confidentialité dit ce qu’on garde d’un blocage,
// qui le voit, ce qu’il fait, combien de temps ; l’invitation ne montre les pseudos qu’à une personne connectée.
test('la page Confidentialité : les personnes que tu bloques, et l’invitation sans pseudo hors connexion', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const blocages = normaliser(await page.locator('#blocages + ul').innerText());
  expect(blocages).toContain('touche son siège, puis « Bloquer »');
  expect(blocages).toContain('son pseudo au moment où tu l’as bloqué (effacé si l’équipe l’a remplacé), et la date');
  expect(blocages).toContain('toi seulement, dans Réglages, « Personnes bloquées ». La personne n’est pas prévenue, et aucun bar ne le voit.');
  expect(blocages).toContain('Tu ne peux pas rejoindre cette table.');
  expect(blocages).toContain('connectée, elle ne voit pas qui y est. Si elle y est déjà, elle garde sa place et voit la tablée comme avant.');
  expect(blocages).toContain('le bar, le match, l’heure, les places et l’ambiance de la salle, sans aucun pseudo');
  expect(blocages).toContain('les dates de tes blocages, sans le pseudo de la personne. Qui t’a bloqué n’y est pas.');
  await expect(page.locator('#collecte + ul > li', { hasText: 'Les personnes que tu bloques' })).toHaveCount(1);
  await expect(page.locator('#pourquoi + p + ul > li', { hasText: 'Bloquer quelqu’un à ta demande' })).toHaveCount(1);
  const durees = (await page.locator('#combien-de-temps ~ ul').first().locator('> li').allInnerTexts()).map(normaliser);
  expect(durees).toContain('Les personnes que tu bloques : jusqu’à ce que tu les débloques, ou que l’un des deux comptes soit supprimé.');
  const tablee = normaliser(await page.locator('#tablee ~ ul').first().innerText());
  expect(tablee).toContain('les places, et l’ambiance de la salle (en parts, à partir de 5 réponses), sans aucun pseudo. Une fois connectée dans l’appli, elle peut voir aussi le pseudo de l’hôte et les pseudos de la tablée.');
  expect(tablee).toContain('dont l’arrivée a été validée, sauf ceux que tu as bloqués.');
  expect(normaliser(await page.locator('#suppression ~ ul').first().innerText())).toContain('Les blocages que tu as faits, et ceux qui visaient ton compte, sont supprimés.');
  expect(normaliser(await page.locator('main').innerText())).toContain('Dans l’appli, la même invitation montre aussi les pseudos, seulement à une personne connectée');
  expect(tablee).toContain('Une personne bloquée par quelqu’un de la tablée ne peut pas la rejoindre, et, connectée, ne voit pas qui y est');
  await expect(page.locator('.document__date')).toHaveText('Mise à jour le 17 décembre 2026');
});

test('la page « Supprimer ton compte » : les blocages partent tout de suite, dans les deux sens', async ({ page }) => {
  await page.goto('/supprimer-mon-compte.html');
  await expect(page.locator('main li', { hasText: 'Les blocages que tu as faits, et ceux qui visaient ton compte.' })).toHaveCount(1);
  expect(normaliser(await page.locator('main').innerText())).toContain('ce sera un compte neuf, sans tes places ni ton album. Sauf si l’équipe a fermé ton compte : pas avant 12 mois après la fermeture.');
});

test('les conditions d’utilisation : le lien d’une tablée sans pseudo hors connexion, et la bande sans ceux que tu as bloqués', async ({ page }) => {
  await page.goto('/cgu.html');
  const tablee = normaliser(await page.locator('#tablee ~ ul').first().innerText());
  expect(tablee).toContain('voit le bar, le match, l’heure et les places, sans aucun pseudo. Une fois connectée dans l’appli, elle peut voir aussi le pseudo de l’hôte et les pseudos de la tablée, jamais leur camp.');
  expect(tablee).toContain('Une personne bloquée par quelqu’un de la tablée ne peut pas la rejoindre, et, connectée, ne voit pas qui y est.');
  expect(normaliser(await page.locator('#sous-bock + p').innerText())).toContain('les pseudos de ceux dont l’arrivée a été validée, sauf ceux que tu as bloqués.');
});

// La modération (le règlement européen sur les services numériques, article 17) : un mail à chaque décision, avec la
// raison et le moyen de contester ; ce qu’on garde, combien de temps ; la fermeture d’un compte et ses 37 jours.
test('la page Confidentialité : les décisions de modération, leurs durées, et ce qui reste d’un compte fermé', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const moderation = normaliser(await page.locator('#moderation + ul').innerText());
  expect(moderation).toContain('Ce mail ne dit jamais qui t’a signalé et ne contient rien d’autre sur toi.');
  expect(moderation).toContain('Une personne de l’équipe relit la décision et te répond sous 7 jours.');
  expect(moderation).toContain('tu as 30 jours pour contester');
  expect(moderation).toContain('Au bout de 37 jours, il est effacé comme si tu le supprimais');
  expect(moderation).toContain('la décision et l’empreinte de ton adresse, 12 mois après la décision.');
  expect(moderation).toContain('article 17');
  expect(moderation).toContain('Jamais le pseudo remplacé ni la photo retirée.');
  const durees = (await page.locator('#combien-de-temps ~ ul').first().locator('> li').allInnerTexts()).map(normaliser);
  expect(durees).toContain('Une décision de modération qui te concerne (et une empreinte de ton adresse) : 12 mois après la décision.');
  expect(durees).toContain('Un compte fermé par l’équipe : 37 jours après la fermeture (30 pour contester, 7 pour qu’on te réponde), puis effacé comme si tu le supprimais (voir « Les décisions de modération »).');
  await expect(page.locator('#collecte + ul > li', { hasText: 'Les décisions de modération qui te concernent' })).toHaveCount(1);
  await expect(page.locator('#pourquoi + p + ul > li', { hasText: 'Te prévenir d’une décision de modération' })).toHaveCount(1);
  expect(normaliser(await page.locator('#signalements + ul').innerText())).toContain('Si on renomme le compte, on prévient la personne par mail, avec la raison et le moyen de contester, sans dire qui l’a signalée');
  await expect(page.locator('#prestataires + ul > li', { hasText: /^Resend/ })).toContainText('le mail qui te prévient d’une décision de modération sur ton compte');
  const suppression = normaliser(await page.locator('#suppression ~ ul').first().innerText());
  expect(suppression).toContain('Les décisions de modération qui te concernent restent 12 mois après la décision');
  expect(suppression).toContain('Sauf si l’équipe a fermé ton compte : pas avant 12 mois après la fermeture.');
  expect(normaliser(await page.locator('main').innerText())).toContain('Si ton compte est fermé (banni), tu ne peux plus te connecter, mais tu gardes tous tes droits. Écris-nous depuis l’adresse de ton compte, et on fait l’export ou la suppression pour toi. Un compte fermé est effacé au bout de 37 jours');
  await expect(page.locator('.document__date')).toHaveText('Mise à jour le 17 décembre 2026');
});

// « Tolérance zéro » : les mails de décision de modération y renvoient (cgu.html#respect), avec le blocage.
test('les conditions d’utilisation : « Tolérance zéro », à l’ancre que citent les mails de modération', async ({ page }) => {
  await page.goto('/cgu.html');
  await expect(page.locator('h2#respect')).toHaveText('Tolérance zéro');
  const respect = normaliser(await page.locator('#respect + ul').innerText());
  expect(respect).toContain('Pas de pseudo ni de photo injurieux, haineux, sexuels ou violents');
  expect(respect).toContain('On regarde chaque signalement sous 24 heures.');
  expect(respect).toContain('il est effacé au bout de 37 jours');
  expect(respect).toContain('pour une fermeture, tu as 30 jours. Une personne de l’équipe relit la décision et te répond sous 7 jours.');
  expect(respect).toContain('Tu peux bloquer quelqu’un : touche son siège dans une tablée, puis « Bloquer ».');
  expect(respect).toContain('Tu la débloques quand tu veux, dans Réglages, « Personnes bloquées ».');
  await expect(page.locator('#respect + ul a[href="/confidentialite.html#moderation"]')).toHaveCount(1);
  await expect(page.locator('#essentiel + ul > li', { hasText: /^Tolérance zéro/ })).toHaveCount(1);
  await expect(page.locator('.document__date')).toHaveText('Mise à jour le 2 novembre 2026');
  // La section suit « Au bar ».
  expect(await page.locator('#au-bar ~ h2').first().getAttribute('id')).toBe('respect');
});

// L’effacement automatique est en route depuis le 2 novembre 2026 : plus de durée « Prévu », plus de « pas encore en
// route », et ce qui attendait l’effacement le dit au passé. « Supprimer ton compte » dit aussi ce que deviennent les
// décisions de modération (12 mois, comme la page Confidentialité).
test('la page Confidentialité : l’effacement automatique en route depuis le 2 novembre 2026', async ({ page }) => {
  const texte = await texteDe(page, '/confidentialite.html');
  expect(texte).toContain('Certaines de ces durées sont appliquées par un effacement automatique, en route depuis le 2 novembre 2026 : il passe une fois par heure.');
  expect(texte).not.toMatch(/Prévu :|pas encore en route|soit en route\.|aujourd’hui, tant que ton compte existe\. /);
  expect(texte).toContain('restaient jusqu’à ce que notre effacement automatique soit en route : il les efface depuis le 2 novembre 2026.');
  expect(texte).toContain('gardaient l’adresse tapée en clair : depuis le 2 novembre 2026, notre effacement automatique la remplace par une empreinte.');
  expect(texte).toContain('Un compte de porte retiré avant octobre 2026 gardait son prénom : notre effacement automatique l’efface depuis le 2 novembre 2026.');
  expect(texte).toContain('Au bout de ce délai, notre effacement automatique efface ta demande de notre serveur, et on efface nous-mêmes de notre boîte le mail qui nous a prévenus');
});

test('la page « Supprimer ton compte » : les décisions de modération restent 12 mois, rattachées au compte vidé', async ({ page }) => {
  await page.goto('/supprimer-mon-compte.html');
  const decisions = normaliser(await page.locator('main li', { hasText: 'Les décisions de modération qui te concernent' }).innerText());
  expect(decisions).toContain('s’il y en a : elles restent 12 mois après la décision, avec une empreinte de ton adresse mail, rattachées à ton compte vidé, puis elles sont effacées');
  await expect(page.locator('main li', { hasText: /^Pour l’instant/ })).toHaveText('Pour l’instant, les totaux des bars et les traces de sécurité sont gardés sans durée fixée.');
});

// « Ta semaine » : le push du lundi soir est un accord, coupé au départ, et la page dit ce qu’on garde (la semaine, le
// nombre de matchs annoncés, l’heure de l’envoi), pourquoi et jusqu’à quand (30 jours après l’envoi, ou avec le compte).
test('la page Confidentialité : « Ta semaine » (ce qu’on garde, pourquoi, quand c’est effacé)', async ({ page }) => {
  await page.goto('/confidentialite.html');
  const durees = (await page.locator('#combien-de-temps ~ ul').first().locator('> li').allInnerTexts()).map(normaliser);
  // Une ligne est gardée même quand le programme n’est arrivé sur aucun téléphone (aucun match compté).
  expect(durees).toContain('« Ta semaine » : pour chaque lundi où il t’envoie le programme de ton club (même s’il n’arrive sur aucun téléphone), Baromatch garde la semaine, le nombre de matchs annoncés et l’heure de l’envoi, pour ne l’envoyer qu’une fois par semaine ; effacés 30 jours après l’envoi, ou avec ton compte.');
  const base = normaliser(await page.locator('#pourquoi + p + ul').innerText());
  expect(base).toContain('le programme de la semaine de ton club (« Ta semaine ») : ton accord. Ce choix est coupé tant que tu ne l’allumes pas.');
  const notifs = normaliser(await page.locator('#notifications + ul').innerText());
  expect(notifs).toContain('« Ta semaine » : le lundi soir, Baromatch peut t’envoyer le programme de la semaine de ton club.');
  expect(notifs).toContain('« Ma semaine de foot » (« Ta semaine »), coupé tant que tu ne l’allumes pas');
  expect(notifs).toContain('dans Les matchs (« Oui, chaque lundi »), sur Ce soir (« Recevoir ma semaine le lundi ») ou en allumant « Ma semaine de foot » dans Réglages. C’est coupé au départ, et c’est ton accord. Pour ne plus la recevoir, coupe « Ma semaine de foot » dans Réglages : ton accord est retiré.');
  expect(notifs).not.toContain('coupe « Ta semaine » dans Réglages');
  expect(notifs).not.toContain('allumé « Ta semaine » dans Réglages');
  expect(normaliser(await page.locator('#apple').innerText())).toContain('(le bar, le match ou la semaine concernés)');
  expect(normaliser(await page.locator('#droits ~ ul').first().innerText())).toContain('(le match de ton club, ta semaine, les messages de Baromatch,');
  expect(notifs).toContain('La notification nomme toujours ton club et ses jours de match ; pour un seul match, elle peut aussi donner le match, l’heure et la chaîne, quand on les connaît. Quand des bars ont publié, elle dit combien les montrent à Paris.');
  expect(normaliser(await page.locator('#apple').innerText())).toContain('celles des matchs de ton club et de « Ta semaine » nomment ton club');
  expect(normaliser(await page.locator('#suppression ~ ul').first().innerText())).toContain('« Ta semaine » : la semaine, le nombre de matchs annoncés et l’heure de l’envoi de chacun de tes programmes du lundi sont effacés tout de suite.');
  // Ces trois choses sont dans le fichier de tes données (la semaine, le nombre de matchs, l’heure de l’envoi).
  expect(notifs).toContain('Ce que Baromatch garde pour ne te l’envoyer qu’une fois par semaine est dit dans « Combien de temps », et se trouve dans le fichier de tes données.');
});

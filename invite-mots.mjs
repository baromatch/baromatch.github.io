/* Baromatch — les mots de la page de qui garde sa place sans compte, en français et en anglais, à un seul endroit.
   Une chose, un nom, les mêmes que dans l’appli : ta place, ta table, tes amis, ton QR, ton code, le sous-bock ; « garder » et
   « rendre » ; « arrive vers » est un conseil, « jusqu’à » est la limite. On dit « sans compte », jamais « invité » : pour un fan,
   l’invité, c’est l’ami à table. Chaque refus du serveur a sa phrase et ce qu’on peut faire ensuite ; un refus qu’on ne connaît pas
   aussi. Rien n’est promis qui ne soit vrai : ni prévenu quand personne ne l’est, ni gardé avant la réponse du bar.
   Les heures s’écrivent « 21:00 », à l’heure de Paris, comme dans l’appli. */

const PARIS = "Europe/Paris";
const NB = "\u00a0";
/** Dès cette heure, un match du jour se dit « ce soir » (la règle du reste de la page, tablee.js). */
const HEURE_DU_SOIR = 18;

/** La langue de la page : la première des deux que ce navigateur demande ; aucune des deux, l’anglais. */
export function langueDe(langues) {
  const voulues = (langues ?? []).map((langue) => String(langue).slice(0, 2).toLowerCase());
  return voulues.find((langue) => langue === "fr" || langue === "en") ?? "en";
}

// ---------- Les heures et les jours, à Paris ----------

const REGION = { fr: "fr-FR", en: "en-GB" };
const parties = (region, options, ms) => new Intl.DateTimeFormat(region, { timeZone: PARIS, ...options }).format(ms);
const dateAParis = (ms) => parties("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }, ms); // « 2026-10-13 »
const lendemainDe = (date) => new Date(Date.parse(`${date}T12:00:00Z`) + 24 * 3_600_000).toISOString().slice(0, 10);
const enMs = (quand) => (typeof quand === "number" ? quand : Date.parse(quand));

export const heureDe = (quand) => parties("fr-FR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, enMs(quand));

/** « mardi 13 octobre », « Tuesday 13 October » ; sans le jour de la semaine : « 12 novembre ». */
export function dateDe(langue, quand, { semaine = true } = {}) {
  const ecrite = parties(REGION[langue], { weekday: semaine ? "long" : undefined, day: "numeric", month: "long" }, enMs(quand)).replace(",", "");
  return langue === "fr" ? ecrite.replace(/(^|\s)1\s/, `$11er${NB}`) : ecrite;
}

/** « ce soir », « aujourd’hui », « demain », sinon la date : le mot qu’on dirait. */
export function jourDe(langue, quand, maintenant) {
  const [jour, ici] = [dateAParis(enMs(quand)), dateAParis(maintenant)];
  const mots = langue === "fr" ? ["ce soir", "aujourd’hui", "demain"] : ["tonight", "today", "tomorrow"];
  if (jour === ici) return Number(heureDe(quand).slice(0, 2)) >= HEURE_DU_SOIR ? mots[0] : mots[1];
  return jour === lendemainDe(ici) ? mots[2] : dateDe(langue, quand);
}

export const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1);

/** « au Onze », « chez Momo », « à La Lucarne » : le nom du bar avec la préposition qui lui va ; en anglais, « at Le Onze ». */
export function auBar(langue, nom) {
  const bar = nom.trim().replace(/\s+/g, " ");
  if (langue === "en") return `at ${bar}`;
  const regles = [[/^le\s+(.+)$/i, "au $1"], [/^les\s+(.+)$/i, "aux $1"], [/^(la\s+.+)$/i, "à $1"], [/^l['’]\s*(.+)$/i, "à l’$1"], [/^chez\s+(.+)$/i, "chez $1"], [/^(au|aux|à)\s+(.+)$/i, "$1 $2"]];
  const regle = regles.find(([forme]) => forme.test(bar));
  if (!regle) return `chez ${bar}`;
  return bar.replace(...regle).replace(/^(au|aux|à)\s/i, (debut) => debut.toLowerCase());
}

/** Un prénom déjà pris reçoit un numéro (« lou-58 ») ; un nom tiré au sort en a toujours un (« ballon-49 »). */
const numeroDe = (nom) => /-(\d{2,3})$/.exec(nom)?.[1] ?? null;
/** « de lou », « d’élise » : un prénom après « de ». */
const deQui = (nom) => (/^[aeiouhàâäéèêëîïôöùûüœæ]/i.test(nom) ? `d’${nom}` : `de ${nom}`);

/** Les six chiffres, en deux groupes de trois ; et dits un par un, pour qui écoute la page. */
export const codeEnDeux = (code) => `${code.slice(0, 3)}\u2009${code.slice(3)}`;
export const chiffreParChiffre = (code) => [...code].join(" ");

/** « 40 min », « 1 h 05 ». */
const duree = (minutes) => (minutes < 60 ? `${minutes}${NB}min` : `${Math.floor(minutes / 60)}${NB}h${minutes % 60 ? `${NB}${String(minutes % 60).padStart(2, "0")}` : ""}`);

// ---------- Les mots ----------

/** L’espace insécable que le français met devant « : ; ? » et dans les guillemets : écrite ici une fois, jamais oubliée plus bas. */
const insecables = (texte) => texte.replace(/ ([:;?»])/g, `${NB}$1`).replace(/« /g, `«${NB}`);
const composer = (mot) => {
  if (typeof mot === "string") return insecables(mot);
  if (typeof mot === "function") return (...avec) => insecables(mot(...avec));
  if (Array.isArray(mot)) return mot.map(composer);
  return Object.fromEntries(Object.entries(mot).map(([cle, valeur]) => [cle, composer(valeur)]));
};

const fr = composer({
  langue: "Français",
  carte: "Voir sur la carte",
  reessayer: "Réessayer",
  annuler: "Annuler",
  confidentialite: "Ce qu’on garde de toi",
  regles: "Les règles",
  mentions: "Mentions légales",
  contenu: "Aller au contenu",

  invitation: {
    titre: (hote) => `${hote || "Un ami"} t’a gardé une place`,
    chez: "à sa table.",
    quand: (jour, heure) => (heure ? `${jour} à ${heure}` : `${jour}, horaire à confirmer`),
    sansHeure: "Horaire à confirmer",
    rendezVous: (heure) => `Rendez-vous vers ${heure}`,
    gratuit: "Gratuit. Tu annules quand tu veux.",
    sansRien: "Gratuit, sans compte, sans appli.",
    attend: (heure) => `Même en retard, le bar t’attend jusqu’à ${heure}.`,
    cest: "Des places dans les bars, les soirs de match.",
    ailleurs: (quand, bar) => `Tu as aussi une place ${quand}, ${bar}.`,
    perdue: "Tu as déjà gardé ta place ?",
    retrouver: "Elle est restée là où tu l’as gardée : rouvre ce lien de la même façon. Sinon, dis ton prénom et ton numéro au comptoir, ça suffit.",
    ecrire: ["Perdue pour de bon, ou à effacer ? Écris à ", ` avec ton numéro, le bar, la soirée et ton prénom. Sans numéro, ton prénom s’efface tout seul 30${NB}jours après le match.`],
  },
  formulaire: {
    prenom: "Ton prénom",
    age: `J’ai 18${NB}ans ou plus`,
    manquePrenom: "Écris d’abord ton prénom.",
    manqueAge: `Coche d’abord la case des 18${NB}ans.`,
    vu: `Ta table et le bar voient ton prénom. Il s’efface 30${NB}jours après le match.`,
  },
  geste: {
    touche: "Garde le doigt dessus deux secondes.",
    lache: "Lâché trop tôt ? Recommence.",
    simple: "Pas grave : touche simplement « Garder ma place ».",
    bouton: "Garder ma place",
    attente: "Une seconde, on s’occupe de ta place.",
  },
  gardee: {
    titre: "Ta place est gardée",
    vers: "Arrive vers",
    avant: "Arrive avant le match, vers",
    retard: "Tu arrives vers",
    jourDit: "Le bar t’attend",
    etiquette: (n) => (n < 2 ? "Ta place" : `Tes ${n} places`),
    etiquetteJusqua: (heure, n) => `${n < 2 ? "gardée" : "gardées"} jusqu’à ${heure}`,
    etiquetteSansHeure: (n) => (n < 2 ? "gardée" : "gardées"),
    pourLeBar: (pseudo) => `Au bar, ta place est au nom ${deQui(pseudo)}.${numeroDe(pseudo) ? ` Le ${numeroDe(pseudo)} te distingue des autres.` : ""}`,
    numero: (numero) => `Si on te demande ton numéro : ${numero}.`,
    languette: "ton code pour la porte",
    table: (hote, noms, autres) => `Tu es à la table ${numeroDe(hote) ? "de la personne qui t’invite, et qui" : `${deQui(hote)}, qui t’invite et`} voit que tu viens.${noms.length ? ` Il y a aussi ${liste("fr", noms, autres)}.` : ""}`,
    avec: (noms, autres) => `À table avec ${liste("fr", noms, autres)}.`,
    voirLeCode: "Voir mon QR",
    capture: "C’est tout. Fais une capture d’écran : à la porte, elle suffit.",
    sansCode: (numero) => `Ton code arrive dès que le réseau revient. Sans lui, ton prénom${numero ? ` et ton numéro, ${numero}, suffisent` : " suffit"} au comptoir.`,
    revenir: (nom, numero) => `Tu peux fermer cette page, ta place reste gardée. Pour la revoir, rouvre le même lien ${nom ? `dans ${nom}` : "sur ce téléphone"}.${numero ? ` Sans elle, ton prénom et ton numéro, ${numero}, suffisent au comptoir.` : ""}`,
    oublie: (numero) => `Ta place reste gardée, mais ce navigateur oubliera cette page${numero ? ` : retiens ton prénom et ton numéro, ${numero}` : ""}.`,
    inviter: "Inviter mes amis",
  },
  porte: {
    titre: "Montre ce QR à la porte",
    languette: "Ça ne marche pas ? Dis ce code au comptoir.",
    dans: (minutes) => `Coup d’envoi dans ${duree(minutes)}`,
    coup: (jour, heure) => `${majuscule(jour)}, coup d’envoi à ${heure}`,
    commence: "Le match a commencé",
    gardee: (heure) => `Le bar t’attend jusqu’à ${heure}.`,
    qr: "Code QR de ta place",
    chiffres: (code) => `Ton code : ${chiffreParChiffre(code)}`,
    horsLigne: "Pas de réseau : ton QR et ton code marchent quand même.",
    depassee: (heure) => `Ta place était gardée jusqu’à ${heure}. Montre quand même ton code à la porte.`,
  },
  entree: {
    titre: "Tu y es.",
    ligne: (heure, bar) => `Arrivée validée à ${heure}, ${bar}.`,
    tampon: "ARRIVÉE",
    tamponDit: (heure) => `Tampon du bar : arrivée à ${heure}.`,
    aToi: "Ce sous-bock est à toi.",
  },
  souvenir: {
    titre: "Tu y étais.",
    efface: (date) => `Sans compte, il s’efface le ${date}.`,
  },
  garder: {
    bouton: "Le garder",
    titre: "Garder ton sous-bock",
    pourquoi: "Avec ton e-mail, il ne s’efface plus. Gratuit.",
    email: "Ton e-mail",
    envoyer: "Recevoir un code",
    parti: (email) => `Un code est parti à ${email}. Regarde aussi dans les indésirables.`,
    code: "Les 6 chiffres reçus",
    valider: "Garder",
    renvoyer: "Renvoyer un code",
    changer: "Changer d’adresse",
    manqueEmail: "Écris une adresse e-mail complète.",
    manqueCode: "Il y a 6 chiffres dans le code.",
  },
  partie: {
    compte: ["C’est gardé.", "Ton sous-bock est dans ton compte, avec ton e-mail."],
    appli: ["Ta place est dans l’appli.", "Ouvre l’appli pour la retrouver."],
    ferme: ["L’équipe a fermé cet accès.", "Une question, ou tes données ? Écris à contact@baromatch.fr."],
  },
  fin: {
    fermee: ["Cette soirée est finie.", "Pour un autre match, regarde les bars de ce soir."],
    pleine: ["La table est complète", "Demande à la personne qui t’a envoyé ce lien."],
  },
  retard: {
    bouton: "Je suis en retard",
    titre: "Tu arrives dans combien de temps ?",
    minutes: (n) => `${n}${NB}min`,
    dit: (vers, gardee) => `Le bar est prévenu : tu arrives vers ${vers}. Il t’attend jusqu’à ${gardee}.`,
    ditSansHeure: (vers) => `Le bar est prévenu : tu arrives vers ${vers}.`,
  },
  rendre: {
    bouton: "Je ne viens plus",
    titre: "Tu rends ta place ?",
    corps: "Elle repart à quelqu’un d’autre.",
    corpsTable: "Elle revient à la table de la personne qui t’invite.",
    corpsHote: "Tes amis gardent leur place.",
    oui: "Rendre ma place",
    non: "Garder ma place",
    fait: "Ta place est rendue.",
    troptard: (heure) => `Ta place était gardée jusqu’à ${heure} : le bar l’avait déjà reprise.`,
  },
  effacer: {
    bouton: "Effacer mes données",
    titre: "Effacer tes données ?",
    corpsPlace: "Ta place est rendue. Ton prénom et ton sous-bock s’effacent, et plus rien ne mène à toi.",
    corps: "Ton prénom et ton sous-bock s’effacent, et plus rien ne mène à toi.",
    oui: "Effacer mes données",
    non: "Ne rien effacer",
    fait: ["C’est effacé.", "Plus rien ne mène à toi."],
    copie: "Télécharger mes données",
    quand: (date) => `Ton prénom s’efface tout seul le ${date}.`,
  },
  rendue: {
    titre: "Ta place n’est plus gardée",
    milieu: "Le bar t’attendait jusqu’à",
    corps: "Viens quand même : demande à la porte s’il reste une place.",
  },
  annulee: {
    titre: (bar) => `${bar} a annulé la soirée`,
    milieu: "Soirée annulée",
    corps: "Ta place n’existe plus. Préviens la personne qui t’invite, et regarde les autres bars.",
  },
  complet: {
    titre: "La table est complète",
    seul: (bar) => `Il reste des places ${bar} : même bar, autre table.`,
    combien: "Combien, toi compris ?",
    sansPlace: "La table vient d’être complète. Demande à la personne qui t’a envoyé ce lien.",
  },
  ailleurs: {
    gratuite: "L’appli, gratuite",
    appli: "Ouvrir dans l’appli",
    conseil: (nom) => `${nom ? `Tu es dans ${nom}. ` : ""}Dans ton navigateur habituel, ta place se retrouve mieux.`,
    ouvrir: "Ouvrir dans mon navigateur",
    menu: "Touche le menu, puis « Ouvrir dans le navigateur ».",
  },
  suites: {
    reessayer: "Réessayer",
    carte: "Voir sur la carte",
    cesoir: "Voir les autres bars",
    seul: "Garder une place dans ce bar",
    voir: "Voir ma place",
    remplacer: "Venir à cette table",
    prenom: "Changer de prénom",
    renvoyer: "Renvoyer un code",
    adresse: "Changer d’adresse",
    ecrire: "Écrire à Baromatch",
  },
});

const en = {
  langue: "English",
  carte: "See on the map",
  reessayer: "Try again",
  annuler: "Cancel",
  confidentialite: "What we keep about you",
  regles: "The rules",
  mentions: "Legal notice",
  contenu: "Skip to content",

  invitation: {
    titre: (hote) => `${hote || "A friend"} saved you a seat`,
    chez: "at their table.",
    quand: (jour, heure) => (heure ? `${jour} at ${heure}` : `${jour}, kick-off time to be confirmed`),
    sansHeure: "Kick-off time to be confirmed",
    rendezVous: (heure) => `Meet around ${heure}`,
    gratuit: "Free. Cancel anytime.",
    sansRien: "Free, no account, no app.",
    attend: (heure) => `Even if you’re late, the bar expects you until ${heure}.`,
    cest: "Places in bars, on match nights.",
    ailleurs: (quand, bar) => `You also have a place ${quand}, ${bar}.`,
    perdue: "Already kept your place?",
    retrouver: "It stayed where you kept it: open this link the same way again. Otherwise, your first name and your number are enough at the counter.",
    ecrire: ["Lost for good, or want it erased? Write to ", " with your number, the bar, the night and your first name. Without the number, your first name is erased by itself 30 days after the match."],
  },
  formulaire: {
    prenom: "Your first name",
    age: "I’m 18 or over",
    manquePrenom: "Write your first name first.",
    manqueAge: "Tick the 18 or over box first.",
    vu: "Your table and the bar see your first name. It is erased 30 days after the match.",
  },
  geste: {
    touche: "Keep your finger on it for two seconds.",
    lache: "Let go too soon? Try again.",
    simple: "Never mind: just tap “Keep my place”.",
    bouton: "Keep my place",
    attente: "One second, we’re taking care of your place.",
  },
  gardee: {
    titre: "Your place is kept",
    vers: "Arrive around",
    avant: "Arrive before the match, around",
    retard: "You arrive around",
    jourDit: "The bar expects you",
    etiquette: (n) => (n === 1 ? "Your place" : `Your ${n} places`),
    etiquetteJusqua: (heure) => `kept until ${heure}`,
    etiquetteSansHeure: () => "kept",
    pourLeBar: (pseudo) => `At the bar, your place is under ${pseudo}.${numeroDe(pseudo) ? ` The ${numeroDe(pseudo)} sets you apart from others.` : ""}`,
    numero: (numero) => `If they ask for your number: ${numero}.`,
    languette: "your code for the door",
    table: (hote, noms, autres) => `You’re at the table of ${numeroDe(hote) ? "the person who invited you, who" : `${hote}, who invited you and`} can see you’re coming.${noms.length ? ` Also there: ${liste("en", noms, autres)}.` : ""}`,
    avec: (noms, autres) => `At the table with ${liste("en", noms, autres)}.`,
    voirLeCode: "See my QR",
    capture: "That’s all. Take a screenshot: it is enough at the door.",
    sansCode: (numero) => `Your code comes as soon as the network is back. Without it, your first name${numero ? ` and your number, ${numero}, are` : " is"} enough at the counter.`,
    revenir: (nom, numero) => `You can close this page, your place stays kept. To see it again, open the same link ${nom ? `in ${nom}` : "on this phone"}.${numero ? ` Without it, your first name and your number, ${numero}, are enough at the counter.` : ""}`,
    oublie: (numero) => `Your place stays kept, but this browser will forget this page${numero ? `: remember your first name and your number, ${numero}` : ""}.`,
    inviter: "Invite my friends",
  },
  porte: {
    titre: "Show this QR at the door",
    languette: "Not working? Say this code at the counter.",
    dans: (minutes) => `Kick-off in ${duree(minutes)}`,
    coup: (jour, heure) => `${majuscule(jour)}, kick-off at ${heure}`,
    commence: "The match has started",
    gardee: (heure) => `The bar expects you until ${heure}.`,
    qr: "QR code of your place",
    chiffres: (code) => `Your code: ${chiffreParChiffre(code)}`,
    horsLigne: "No network: your QR and your code still work.",
    depassee: (heure) => `Your place was kept until ${heure}. Show your code at the door all the same.`,
  },
  entree: {
    titre: "You’re here.",
    ligne: (heure, bar) => `Checked in at ${heure}, ${bar}.`,
    tampon: "CHECKED IN",
    tamponDit: (heure) => `The bar’s stamp: checked in at ${heure}.`,
    aToi: "This coaster is yours.",
  },
  souvenir: {
    titre: "You were there.",
    efface: (date) => `Without an account, it is erased on ${date}.`,
  },
  garder: {
    bouton: "Keep it",
    titre: "Keep your coaster",
    pourquoi: "With your e-mail, it is never erased. Free.",
    email: "Your e-mail",
    envoyer: "Get a code",
    parti: (email) => `A code is on its way to ${email}. Check your spam folder too.`,
    code: "The 6 digits you got",
    valider: "Keep it",
    renvoyer: "Send a new code",
    changer: "Use another address",
    manqueEmail: "Write a complete e-mail address.",
    manqueCode: "The code has 6 digits.",
  },
  partie: {
    compte: ["It’s kept.", "Your coaster is in your account, under your e-mail."],
    appli: ["Your place is in the app.", "Open the app to find it."],
    ferme: ["The team has closed this access.", "A question, or your data? Write to contact@baromatch.fr."],
  },
  fin: {
    fermee: ["This night is over.", "For another match, see tonight’s bars."],
    pleine: ["The table is full", "Ask the person who sent you this link."],
  },
  retard: {
    bouton: "I’m running late",
    titre: "How long until you get there?",
    minutes: (n) => `${n}${NB}min`,
    dit: (vers, gardee) => `The bar knows: you arrive around ${vers}. It expects you until ${gardee}.`,
    ditSansHeure: (vers) => `The bar knows: you arrive around ${vers}.`,
  },
  rendre: {
    bouton: "I’m not coming",
    titre: "Give your place back?",
    corps: "It goes to someone else.",
    corpsTable: "It goes back to the table of the person who invited you.",
    corpsHote: "Your friends keep their places.",
    oui: "Give my place back",
    non: "Keep my place",
    fait: "Your place is given back.",
    troptard: (heure) => `Your place was kept until ${heure}: the bar had already taken it back.`,
  },
  effacer: {
    bouton: "Erase my data",
    titre: "Erase your data?",
    corpsPlace: "Your place is given back. Your first name and your coaster are erased, and nothing leads to you any more.",
    corps: "Your first name and your coaster are erased, and nothing leads to you any more.",
    oui: "Erase my data",
    non: "Erase nothing",
    fait: ["It’s erased.", "Nothing leads to you any more."],
    copie: "Download my data",
    quand: (date) => `Your first name is erased by itself on ${date}.`,
  },
  rendue: {
    titre: "Your place is no longer kept",
    milieu: "The bar expected you until",
    corps: "Come all the same: ask at the door if there is room.",
  },
  annulee: {
    titre: (bar) => `${bar} cancelled the night`,
    milieu: "Night cancelled",
    corps: "Your place no longer exists. Tell the person who invited you, and see the other bars.",
  },
  complet: {
    titre: "The table is full",
    seul: (bar) => `There are places left ${bar}: same bar, another table.`,
    combien: "How many, you included?",
    sansPlace: "The table has just filled up. Ask the person who sent you this link.",
  },
  ailleurs: {
    gratuite: "The app, free",
    appli: "Open in the app",
    conseil: (nom) => `${nom ? `You are inside ${nom}. ` : ""}In your usual browser, your place is easier to find again.`,
    ouvrir: "Open in my browser",
    menu: "Tap the menu, then “Open in browser”.",
  },
  suites: {
    reessayer: "Try again",
    carte: "See on the map",
    cesoir: "See the other bars",
    seul: "Keep a place in this bar",
    voir: "See my place",
    remplacer: "Come to this table",
    prenom: "Change my name",
    renvoyer: "Send a new code",
    adresse: "Use another address",
    ecrire: "Write to Baromatch",
  },
};

const MOTS = { fr, en };
export const motsEn = (langue) => MOTS[langue];

/** « nico », « nico et zoe », « nico, zoe et 2 autres ». */
function liste(langue, noms, autres = 0) {
  const [et, dAutres] = langue === "fr" ? ["et", (n) => (n < 2 ? `${n} autre` : `${n} autres`)] : ["and", (n) => (n === 1 ? "1 other" : `${n} others`)];
  const tous = autres > 0 ? [...noms, dAutres(autres)] : noms;
  return tous.length < 2 ? (tous[0] ?? "") : `${tous.slice(0, -1).join(", ")} ${et} ${tous[tous.length - 1]}`;
}

// ---------- Les refus ----------

const deux = (francais, anglais, suite = null) => ({ dit: { fr: insecables(francais), en: anglais }, suite });
const heure = (corps, champ) => (corps?.[champ] ? heureDe(corps[champ]) : null);

const DIRECT = ["Viens directement.", "Just come."];
const ESSAYER = deux("Ça n’a pas marché. Réessaie.", "That didn’t work. Try again.", "reessayer");

/**
 * Ce que chaque raison veut dire, et ce qu’on peut faire : une phrase et une suite (la clé d’un bouton, « suites »).
 * Une raison qui change de sens selon la demande est sous le nom de la demande, avant la liste commune.
 */
const REFUS = {
  devenir: {
    PSEUDO_REFUSE: () => deux("Choisis un autre prénom.", "Pick another first name.", "prenom"),
    REQUETE_INVALIDE: () => deux("Choisis un autre prénom, de 20 lettres au plus.", "Pick another first name, 20 letters at most.", "prenom"),
    PLUS_D_INVITES: () => deux(
      "Plus de place à garder sans compte pour l’instant. Viens avec la personne qui t’invite : à la porte, sa place compte aussi pour toi.",
      "No more places to keep without an account for now. Come with the person who invited you: at the door, their place counts for you too.", "carte"),
  },
  rejoindre: {
    // Venir à cette table rend l’autre place : le bouton le dit avant qu’on y touche.
    DEJA_UNE_PLACE_CE_SOIR: ({ place, langueDuBar }) => deux(
      `Tu as déjà une place à cette heure-là${place?.bar?.name ? `, ${langueDuBar("fr", place.bar.name)}` : ""}. Si tu viens à cette table, tu la rends.`,
      `You already have a place at that hour${place?.bar?.name ? `, ${langueDuBar("en", place.bar.name)}` : ""}. If you come to this table, you give it back.`, "remplacer"),
    LIEN_EXPIRE: ({ cause }) => (cause === "KICKOFF_PASSED"
      ? deux(`Le match a commencé. ${DIRECT[0]}`, `The match has started. ${DIRECT[1]}`, "carte")
      : deux("Cette table n’existe plus. Demande un nouveau lien à la personne qui t’invite.", "This table is gone. Ask the person who invited you for a new link.", "cesoir")),
  },
  email: {
    TROP_DE_MONDE: () => deux("Trop de codes demandés pour l’instant. Réessaie dans une heure.", "Too many codes asked for right now. Try again in an hour."),
  },
  verifier: {
    INCONNUE: () => deux("Ça n’a pas marché. Le même code marche encore : réessaie.", "That didn’t work. The same code still works: try again.", "reessayer"),
    // Rien n’a bougé, et le même code reste bon : c’est à lui de rendre l’une des deux.
    DEJA_UNE_PLACE_CE_SOIR: ({ place, langueDuBar }) => deux(
      `Avec cette adresse, tu as déjà une place à cette heure-là${place?.bar?.name ? `, ${langueDuBar("fr", place.bar.name)}` : ""}. Rends l’une des deux, puis réessaie.`,
      `With this address, you already have a place at that hour${place?.bar?.name ? `, ${langueDuBar("en", place.bar.name)}` : ""}. Give one of the two back, then try again.`, "reessayer"),
  },
};

const COMMUNS = {
  RESEAU: ({ peutEtreFait }) => (peutEtreFait
    ? deux("Pas de réponse. On ne sait pas encore si c’est fait.", "No answer. We don’t know yet if it went through.", "reessayer")
    : deux("Pas de réseau. Réessaie.", "No network. Try again.", "reessayer")),
  NAVIGATEUR: () => deux("Ce navigateur est trop ancien pour garder ta place. Ouvre le lien dans Safari ou Chrome.", "This browser is too old to keep your place. Open the link in Safari or Chrome."),
  TROP_DE_MONDE: () => deux("Beaucoup de monde en même temps. Réessaie dans dix secondes.", "Lots of people at once. Try again in ten seconds.", "reessayer"),
  RESERVATION_CONCURRENT_WRITE_FAILED: () => deux("Beaucoup de monde en même temps. Réessaie.", "Lots of people at once. Try again.", "reessayer"),
  COMPTE_BLOQUE: () => deux("L’équipe a fermé cet accès.", "The team has closed this access.", "ecrire"),
  INVITE_INCONNU: () => deux("Cette page ne suit plus ta place. Recharge-la.", "This page no longer follows your place. Reload it.", "reessayer"),
  LIEN_INCONNU: () => deux("Ce lien ne mène à aucune table. Demande le nouveau à la personne qui t’invite.", "This link leads to no table. Ask the person who invited you for the new one.", "cesoir"),
  TABLEE_INDISPONIBLE: () => deux("Cette table n’est pas disponible.", "This table isn’t available.", "cesoir"),
  TABLEE_COMPLETE: () => deux("La table est complète.", "The table is full.", "seul"),
  VOTE_EN_COURS: () => deux("La table vote encore pour le bar. Recharge la page pour voter.", "The table is still voting for the bar. Reload the page to vote.", "reessayer"),
  DEJA_UNE_PLACE_CE_SOIR: ({ place, langueDuBar }) => deux(
    `Tu as déjà une place à cette heure-là${place?.bar?.name ? `, ${langueDuBar("fr", place.bar.name)}` : ""}.`,
    `You already have a place at that hour${place?.bar?.name ? `, ${langueDuBar("en", place.bar.name)}` : ""}.`, "voir"),
  RESERVATIONS_PAS_OUVERTES: (corps) => (heure(corps, "opensAt")
    ? deux(`Les places ouvrent à ${heure(corps, "opensAt")}. Reviens sur ce lien.`, `Places open at ${heure(corps, "opensAt")}. Come back to this link.`)
    : deux("Les places ne sont pas encore ouvertes. Reviens plus tard.", "Places are not open yet. Come back later.")),
  MATCH_NIGHT_NOT_OPEN: (corps) => (heure(corps, "keptUntil")
    ? deux(`Depuis ${heure(corps, "keptUntil")}, le bar ne garde plus de place. ${DIRECT[0]}`, `Since ${heure(corps, "keptUntil")}, the bar keeps no more places. ${DIRECT[1]}`, "carte")
    : deux("Cette soirée n’est plus ouverte ici.", "This night is no longer open here.", "cesoir")),
  // Le bar garde aussi des places hors de l’appli : ce n’est pas lui qui est plein.
  MATCH_NIGHT_FULL: () => deux("Complet sur l’appli pour ce soir. Le bar a peut-être encore de la place : demande à la porte.",
    "No place left on the app for tonight. The bar may still have room: ask at the door.", "cesoir"),
  PLATFORM_QUOTA_EXHAUSTED: () => deux("Il ne reste plus assez de places pour vous tous.", "Not enough places left for all of you."),
  MATCH_NIGHT_STARTED: () => deux(`Le match a commencé. ${DIRECT[0]}`, `The match has started. ${DIRECT[1]}`, "carte"),
  ANNULATION_DEJA_ARRIVE: () => deux("Tu es déjà au bar : ta place reste la tienne.", "You’re already in: your place stays yours."),
  RETARD_TROP_TOT: (corps) => (heure(corps, "opensAt")
    ? deux(`Tu pourras le dire dès ${heure(corps, "opensAt")}.`, `You can say it from ${heure(corps, "opensAt")}.`)
    : deux("Tu pourras le dire une heure avant le match.", "You can say it one hour before the match.")),
  RETARD_TROP_TARD: (corps) => (heure(corps, "keptUntil")
    ? deux(`Ta place était gardée jusqu’à ${heure(corps, "keptUntil")}.`, `Your place was kept until ${heure(corps, "keptUntil")}.`)
    : deux("L’heure de ta place est passée.", "The hour of your place has passed.")),
  RETARD_DEJA_ARRIVE: () => deux("Tu es déjà au bar.", "You’re already in."),
  RETARD_PLACE_NON_CONFIRMEE: () => deux("Cette place n’est plus à toi.", "This place is no longer yours."),
  EMAIL_RESERVE: () => deux("Cette adresse ne marche pas. Prends-en une autre.", "This address doesn’t work. Use another one.", "adresse"),
  COMPTE_STAFF_MOT_DE_PASSE: () => deux("Cette adresse est celle d’un bar. Prends la tienne.", "This is a bar’s address. Use your own.", "adresse"),
  OTP_EMAIL_BUDGET_EXHAUSTED: () => deux("L’e-mail ne part pas pour l’instant. Réessaie dans une heure.", "The e-mail can’t go out now. Try again in an hour."),
  CODE_INVALIDE: () => deux("Ce n’est pas ce code. Regarde bien l’e-mail.", "That’s not the code. Check the e-mail."),
  TROP_DE_TENTATIVES: () => deux("Trop d’essais. Demande un nouveau code.", "Too many tries. Ask for a new code.", "renvoyer"),
};

/** Une place gardée seul que seul un compte aurait : ce qu’on peut faire sans compte d’abord, jamais une porte fermée. */
const CAUSES = {
  QUATRE_AU_PLUS: ({ max = 4 }) => deux(`Sans compte, c’est ${max} personnes au plus.`, `Without an account, it’s ${max} people at most.`),
  UNE_PLACE_A_LA_FOIS: ({ place, langueDuBar }) => deux(
    `Ta place${place?.bar?.name ? ` ${langueDuBar("fr", place.bar.name)}` : ""} t’attend déjà. Sans compte, c’est une à la fois.`,
    `Your place${place?.bar?.name ? ` ${langueDuBar("en", place.bar.name)}` : ""} is already waiting. Without an account, it’s one at a time.`, "voir"),
  SOIREE_MANQUEE: ({ evening, langueDuBar }) => deux(
    `Ta dernière place${evening?.bar?.name ? ` ${langueDuBar("fr", evening.bar.name)}` : ""} est restée vide. Viens sans place, ou demande une chaise à la table d’un ami.`,
    `Your last place${evening?.bar?.name ? ` ${langueDuBar("en", evening.bar.name)}` : ""} stayed empty. Come without a place, or ask for a seat at a friend’s table.`, "carte"),
  PLACES_SANS_COMPTE_PRISES: ({ left = 0 }) => (left > 0
    ? deux(left < 2 ? "Il reste 1 place sans compte ici." : `Il reste ${left} places sans compte ici.`, left === 1 ? "1 place left without an account here." : `${left} places left without an account here.`)
    : deux("Les places sans compte sont prises ici.", "The places without an account are taken here.", "cesoir")),
  BAR_DEMANDE_UN_COMPTE: ({ thisNight }) => (thisNight
    ? deux("Pour ce match, ce bar demande un compte.", "For this match, this bar asks for an account.", "cesoir")
    : deux("Ici, il faut un compte pour garder une place.", "Here, you need an account to keep a place.", "cesoir")),
  TROP_DEPUIS_CE_RESEAU: () => deux("Beaucoup de places ont été gardées depuis ce réseau. Réessaie sur un autre, en 4G ou en 5G.", "Many places were kept from this network. Try again on another one, on 4G or 5G.", "reessayer"),
};
const AUTRE_CAUSE = () => deux("Pour cette place, il faut un compte.", "For this place, you need an account.", "cesoir");

/** Ce que la page dit d’un refus de `invite-serveur.mjs` : { dit, suite }. Jamais un code, jamais un blanc. */
export function ditDuRefus(langue, demande, { raison, corps, peutEtreFait = false }) {
  const avec = { ...corps, peutEtreFait, langueDuBar: auBar };
  const quoi = raison === "COMPTE_REQUIS" ? CAUSES[corps?.cause] ?? AUTRE_CAUSE : REFUS[demande]?.[raison] ?? COMMUNS[raison];
  const { dit, suite } = (quoi ?? REFUS[demande]?.INCONNUE)?.(avec) ?? ESSAYER;
  return { dit: dit[langue], suite };
}
/** Les raisons que la page sait dire, pour les essais. */
export const RAISONS = { demandes: REFUS, communes: COMMUNS, causes: CAUSES };

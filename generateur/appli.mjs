// Le jour des stores, d’un seul geste. Ce que les pages écrites à la main disent de l’appli suit marque.json
// (« appli ») : tant que « ouverte » vaut false, le texte d’aujourd’hui (« fermee ») ; le jour où l’appli est sur les
// stores (« ouverte » : true, avec l’adresse de la fiche de chaque store ouvert), le texte « ouverte », qui ne nomme que
// les stores dont l’adresse est remplie. Les textes sont dans contenu/appli.json, avec les fichiers où chacun se trouve :
// les pages écrites à la main, llms.txt, la description de marque.json et le lien de secours de tablee.js.
// « npm run cadre » (cadre.mjs, lancé seul) l’écrit, dans un sens comme dans l’autre : ouverte puis fermée, chaque
// fichier redevient exactement ce qu’il était, et rien d’autre ne change.
// Un texte se trouve mot pour mot : dans le texte d’une page (ses liens vers les stores s’y écrivent), dans une balise
// (le <title>, un attribut du <head> : le texte seul), dans une chaîne des données structurées (le texte seul, en JSON),
// dans llms.txt (les liens en Markdown) ou dans marque.json ; un bloc, entre ses deux repères
// (<!-- appli:‹nom›:debut --> et <!-- appli:‹nom›:fin -->). Jamais dans un style ou un script écrit dans la page (leur
// empreinte, dans la politique de sécurité, ne vaudrait plus) ; un commentaire est laissé tel quel.
// Rien n’est écrit, et le message dit quoi faire, quand : un texte est introuvable (retouché dans une page sans l’être
// dans appli.json), une page en dit un sans être dans sa liste, deux textes se chevauchent, l’adresse d’un store est mal
// collée, ou des données structurées ne se lisent plus.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER_GENERATEUR, RACINE } from './contenu.mjs';
import { pagesEcritesALaMain } from './mesure.mjs';
import { capitale, echapper } from './texte.mjs';

export const TEXTES_DE_L_APPLI = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'appli.json'), 'utf8'));

// Les stores, dans l’ordre où les phrases les nomment, et le début de l’adresse d’une fiche de chacun.
export const MAGASINS = [
  { cle: 'iphone', nom: 'l’App Store', anglais: 'the App Store', debut: 'https://apps.apple.com/' },
  { cle: 'android', nom: 'Google Play', anglais: 'Google Play', debut: 'https://play.google.com/' },
];
// Les trois façons d’être ouverte, telles que les nomme appli.json.
export const CAS = ['iphone', 'android', 'les deux'];

const refuser = (raison) => {
  throw new Error(`marque.json : ${raison} Rien n’est écrit, les pages restent comme elles sont.`);
};

// ---------- L’état de l’appli ----------

export const APPLI_FERMEE = Object.freeze({ ouverte: false, cas: null, liens: Object.freeze({}) });

// L’état que dit marque.json : fermée, ou ouverte avec l’adresse de chaque store ouvert (cas : « iphone », « android » ou
// « les deux »). Une adresse se colle telle que le store la donne, celle de la fiche de l’appli.
export const lireLEtatDeLAppli = (marque) => {
  const appli = marque?.appli ?? {};
  if (appli.ouverte !== undefined && typeof appli.ouverte !== 'boolean') {
    refuser(`« appli » → « ouverte » vaut ${JSON.stringify(appli.ouverte)} : écris true ou false, sans guillemets.`);
  }
  if (!appli.ouverte) return APPLI_FERMEE;
  const liens = {};
  for (const m of MAGASINS) {
    const lien = typeof appli[m.cle] === 'string' ? appli[m.cle].trim() : '';
    if (!lien) continue;
    if (!lien.startsWith(m.debut) || lien.length <= m.debut.length || /[\s"'<>()\\]/.test(lien)) {
      refuser(`« appli » → « ${m.cle} » vaut « ${appli[m.cle]} », qui n’est pas l’adresse d’une fiche sur ${m.nom} : elle commence par ${m.debut}.`);
    }
    liens[m.cle] = lien;
  }
  const ouverts = MAGASINS.filter((m) => liens[m.cle]);
  if (!ouverts.length) {
    refuser('« appli » → « ouverte » vaut true, mais aucune adresse de store n’est remplie : colle celle de la fiche de l’appli dans « iphone » (App Store) ou « android » (Google Play), ou remets « ouverte » à false.');
  }
  return Object.freeze({ ouverte: true, cas: ouverts.length === 2 ? 'les deux' : ouverts[0].cle, liens: Object.freeze(liens) });
};

// ---------- Les textes ----------

const enTexte = (valeur) => (Array.isArray(valeur) ? valeur.join('\n') : valeur);
export const texteFerme = (phrase) => enTexte(phrase.fermee);
// Le texte ouvert d’une phrase pour ce cas, ou null : sans texte pour ce cas, la phrase reste fermée.
export const texteOuvert = (phrase, cas) => {
  const o = phrase.ouverte;
  if (typeof o === 'string' || Array.isArray(o)) return enTexte(o);
  return o && Object.hasOwn(o, cas) ? enTexte(o[cas]) : null;
};

// Le lien d’un store selon l’endroit : dans le texte d’une page, un lien ; dans llms.txt, un lien en Markdown ; ailleurs
// (une balise, les données structurées, marque.json), le texte seul.
const enLien = (lieu, adresse, texte) => {
  if (lieu === 'page') return `<a href="${echapper(adresse)}">${texte}</a>`;
  if (lieu === 'llms') return `[${texte}](${adresse})`;
  return texte;
};

// Les mots à remplacer d’un texte d’appli.json : {magasins} (« sur l’App Store et sur Google Play », un lien sur chacun là
// où il peut s’écrire), {Magasins} (avec une majuscule), :ou (« ou » au lieu de « et »), :texte (jamais de lien) ;
// {stores}, {Stores}, :or, :text (les mêmes en anglais : « on the App Store and on Google Play ») ; {boutons} ou
// {boutons:classe} (un lien par store, « Sur l’App Store », avec la classe d’un bouton du site) ; {lien:iphone},
// {lien:android} (l’adresse seule).
const remplir = (gabarit, liens, lieu) => gabarit.replace(/\{(\w+)((?::[^{}:]*)*)\}/g, (tout, nom, suite) => {
  const options = suite.split(':').filter(Boolean);
  const ouverts = MAGASINS.filter((m) => liens[m.cle]);
  if (/^(?:magasins|stores)$/i.test(nom)) {
    const anglais = /^stores$/i.test(nom);
    const avecLiens = !options.includes(anglais ? 'text' : 'texte');
    const noms = ouverts.map((m) => (anglais ? `on ${m.anglais}` : `sur ${m.nom}`));
    if (/^[MS]/.test(nom)) noms[0] = capitale(noms[0]);
    const mot = anglais ? (options.includes('or') ? ' or ' : ' and ') : (options.includes('ou') ? ' ou ' : ' et ');
    return ouverts.map((m, i) => (avecLiens ? enLien(lieu, liens[m.cle], noms[i]) : noms[i])).join(mot);
  }
  if (nom === 'boutons') {
    const classe = options[0] ? ` class="${options[0]}"` : '';
    return ouverts.map((m) => `<a${classe} href="${echapper(liens[m.cle])}">${capitale(`sur ${m.nom}`)}</a>`).join('');
  }
  if (nom === 'lien' && options.length === 1 && liens[options[0]]) return liens[options[0]];
  throw new Error(`generateur/contenu/appli.json : « ${tout} » n’est pas un mot à remplacer connu, ou son store n’est pas ouvert ici.`);
});

// Un texte tel qu’il s’écrit à cet endroit. Les textes d’appli.json sont écrits comme dans le texte d’une page
// (« &nbsp; » pour l’espace insécable) ; dans les données structurées, l’espace insécable s’écrit \u00a0 (ou une espace
// simple : on garde celle du texte trouvé), et un guillemet \" ; dans llms.txt et marque.json, une espace simple.
const ecrire = (texte, forme) => {
  if (forme.lieu === 'donnees') return texte.replace(/&nbsp;/g, forme.espace).replace(/"/g, '\\"');
  if (forme.lieu === 'marque') return texte.replace(/&nbsp;/g, ' ').replace(/"/g, '\\"');
  if (forme.lieu === 'llms') return texte.replace(/&nbsp;/g, ' ');
  return texte;
};
const rendre = (gabarit, liens, forme) => (forme.brut ? remplir(gabarit, liens, 'brut') : ecrire(remplir(gabarit, liens, forme.lieu), forme));
// Le texte fermé, tel qu’il s’écrit : il n’a aucun mot à remplacer (une accolade y reste une accolade).
const rendreFerme = (phrase, forme) => (forme.brut ? texteFerme(phrase) : ecrire(texteFerme(phrase), forme));
// Ce qu’une phrase dit dans cet état, à cet endroit (par défaut, dans marque.json : le texte seul).
export const texteSelonLEtat = (phrase, etat, lieu = 'marque') => {
  const forme = phrase.brut ? { lieu: 'brut', brut: true } : { lieu, espace: '\\u00a0' };
  const gabarit = etat.ouverte ? texteOuvert(phrase, etat.cas) : null;
  return gabarit === null ? rendreFerme(phrase, forme) : rendre(gabarit, etat.liens, forme);
};

// ---------- Où l’on est dans un fichier ----------

// Le lieu d’un fichier qui n’est pas une page.
const LIEU_DU_FICHIER = { '.txt': 'llms', '.json': 'marque', '.js': 'script' };
// Les zones d’une page qui ne sont pas son texte : les données structurées, les styles et scripts écrits dans la page
// (interdits), les commentaires, le <title>.
const zonesDe = (html) => {
  const zones = [];
  const dedans = (m, interieur, lieu) => {
    const debut = m.index + m[0].indexOf('>') + 1;
    zones.push({ debut, fin: debut + interieur.length, lieu });
  };
  for (const m of html.matchAll(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/g)) dedans(m, m[3], /application\/ld\+json/.test(m[2]) ? 'donnees' : 'interdit');
  for (const m of html.matchAll(/<title>([\s\S]*?)<\/title>/g)) dedans(m, m[1], 'balise');
  for (const m of html.matchAll(/<!--[\s\S]*?-->/g)) zones.push({ debut: m.index, fin: m.index + m[0].length, lieu: 'commentaire' });
  return zones;
};
const lieuDansLaPage = (html, zones, i) => {
  const zone = zones.find((z) => i >= z.debut && i < z.fin);
  if (zone) return zone.lieu;
  return html.lastIndexOf('<', i - 1) > html.lastIndexOf('>', i - 1) ? 'balise' : 'page';
};

// Les formes qu’un texte peut prendre dans un fichier.
const formesDe = (fichier, phrase) => {
  if (phrase.brut) return [{ lieu: 'brut', brut: true }];
  if (phrase.bloc) return [{ lieu: 'page' }];
  const lieu = LIEU_DU_FICHIER[path.extname(fichier)];
  if (lieu) return [{ lieu }];
  return [{ lieu: 'page' }, { lieu: 'balise' }, { lieu: 'donnees', espace: '\\u00a0' }, { lieu: 'donnees', espace: ' ' }];
};
const convient = (forme, lieu, phrase) => {
  if (phrase.bloc) return true;
  if (forme.brut) return lieu !== 'interdit' && lieu !== 'commentaire';
  return !lieu || forme.lieu === lieu;
};

// Un bloc : son texte entre ses deux repères.
export const reperesDuBloc = (nom) => ({ debut: `<!-- appli:${nom}:debut -->`, fin: `<!-- appli:${nom}:fin -->` });
const avecReperes = (phrase, texte) => {
  if (!phrase.bloc) return texte;
  const { debut, fin } = reperesDuBloc(phrase.bloc);
  return `${debut}\n${texte}\n${fin}`;
};

// Une adresse inventée, que l’expression d’un texte ouvert remplace par « n’importe quelle adresse » : un texte écrit avec
// d’autres adresses (celles d’avant, si elles ont changé dans marque.json) se reconnaît aussi.
const TEMOINS = { iphone: '\u0001iphone\u0001', android: '\u0001android\u0001' };
const N_IMPORTE_QUELLE_ADRESSE = '[^"\'<>()\\s]+';
const pourExpression = (texte) => texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const liensTemoins = (cas) => Object.fromEntries(MAGASINS.filter((m) => cas === 'les deux' || cas === m.cle).map((m) => [m.cle, TEMOINS[m.cle]]));

// Ce qu’on cherche d’une phrase dans un fichier : son texte fermé, et son texte ouvert de chaque cas, dans chaque forme.
const recherchesDe = (phrase, fichier) => formesDe(fichier, phrase).flatMap((forme) => {
  const fermee = avecReperes(phrase, rendreFerme(phrase, forme));
  const recherches = [{ etat: 'fermee', forme, expression: new RegExp(pourExpression(fermee), 'g') }];
  for (const cas of CAS) {
    const gabarit = texteOuvert(phrase, cas);
    if (gabarit === null) continue;
    let source = pourExpression(avecReperes(phrase, rendre(gabarit, liensTemoins(cas), forme)));
    for (const temoin of Object.values(TEMOINS)) source = source.split(pourExpression(temoin)).join(N_IMPORTE_QUELLE_ADRESSE);
    recherches.push({ etat: cas, forme, expression: new RegExp(source, 'g') });
  }
  return recherches;
});

// Les endroits d’un fichier où se trouve une phrase (fermée ou ouverte), sans chevauchement : à un même endroit, le plus
// long l’emporte (un texte ouvert peut commencer comme le texte fermé). Une phrase écrite dans un style ou un script de
// la page arrête tout ; dans un commentaire, elle est laissée.
const trouver = (contenu, fichier, phrase, zones) => {
  const trouves = [];
  for (const r of recherchesDe(phrase, fichier)) {
    for (const m of contenu.matchAll(r.expression)) {
      if (!m[0]) continue;
      const lieu = zones ? lieuDansLaPage(contenu, zones, m.index) : null;
      if (lieu === 'interdit' && !phrase.bloc) {
        throw new Error(`${fichier} : « ${phrase.nom} » est dans un style ou un script écrit dans la page ; on ne le réécrit pas (l’empreinte de la politique de sécurité changerait).`);
      }
      if (lieu === 'commentaire' && !phrase.bloc) continue;
      if (!convient(r.forme, lieu, phrase)) continue;
      trouves.push({ debut: m.index, fin: m.index + m[0].length, etat: r.etat, forme: r.forme, phrase });
    }
  }
  trouves.sort((a, b) => a.debut - b.debut || b.fin - a.fin);
  const gardes = [];
  for (const t of trouves) if (!gardes.length || t.debut >= gardes[gardes.length - 1].fin) gardes.push(t);
  return gardes;
};

// ---------- Réécrire ----------

// Un fichier dans l’état voulu. phrases : celles d’appli.json qui le nomment ; autres : les autres, dont le texte fermé
// ne doit pas s’y trouver (une copie que la liste ne connaît pas resterait fermée le jour des stores).
export const fichierDansLEtat = (contenu, fichier, etat, { phrases, autres = [] }) => {
  const zones = path.extname(fichier) === '.html' ? zonesDe(contenu) : null;
  const trouves = [];
  for (const phrase of phrases) {
    const ici = trouver(contenu, fichier, phrase, zones);
    if (!ici.length) {
      throw new Error(`${fichier} : « ${phrase.nom} » est introuvable, ni fermé ni ouvert${phrase.bloc ? ` (entre ${reperesDuBloc(phrase.bloc).debut} et ${reperesDuBloc(phrase.bloc).fin})` : ''}. Si la page a changé, recopie son texte dans « fermee » (generateur/contenu/appli.json), mot pour mot ; si elle dit déjà le texte du jour des stores, dans « ouverte ».`);
    }
    trouves.push(...ici);
  }
  trouves.sort((a, b) => a.debut - b.debut);
  for (let i = 1; i < trouves.length; i += 1) {
    if (trouves[i].debut < trouves[i - 1].fin) throw new Error(`${fichier} : « ${trouves[i - 1].phrase.nom} » et « ${trouves[i].phrase.nom} » se chevauchent (generateur/contenu/appli.json).`);
  }
  for (const autre of autres) {
    const copie = trouver(contenu, fichier, { ...autre, ouverte: {} }, zones)
      .find((t) => !trouves.some((x) => t.debut < x.fin && x.debut < t.fin));
    if (copie) throw new Error(`${fichier} dit le texte fermé de « ${autre.nom} », sans être dans ses « pages » (generateur/contenu/appli.json) : ajoute-le, ou le jour des stores il resterait fermé.`);
  }
  let apres = contenu;
  for (const t of [...trouves].reverse()) {
    const gabarit = etat.ouverte ? texteOuvert(t.phrase, etat.cas) : null;
    const texte = avecReperes(t.phrase, gabarit === null ? rendreFerme(t.phrase, t.forme) : rendre(gabarit, etat.liens, t.forme));
    apres = apres.slice(0, t.debut) + texte + apres.slice(t.fin);
  }
  if (zones) {
    for (const m of apres.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try {
        JSON.parse(m[1]);
      } catch (erreur) {
        throw new Error(`${fichier} : ses données structurées ne se liraient plus (${erreur.message}).`);
      }
    }
  } else if (path.extname(fichier) === '.json') {
    JSON.parse(apres);
  }
  return apres;
};

// Les fichiers que les phrases nomment, et les autres où l’on vérifie qu’aucune ne se cache : chaque page écrite à la
// main, llms.txt et marque.json.
export const fichiersDeLAppli = (racine = RACINE, textes = TEXTES_DE_L_APPLI) => [...new Set([
  ...pagesEcritesALaMain(racine), 'llms.txt', 'marque.json', ...textes.phrases.flatMap((p) => p.pages),
])].sort();

// Chaque fichier dans l’état que dit marque.json : tous calculés avant d’en écrire un seul. verifier : n’écrit rien.
// Rend l’état et les fichiers changés (ou à changer).
export const appliquerLEtatDeLAppli = ({ racine = RACINE, verifier = false, textes = TEXTES_DE_L_APPLI } = {}) => {
  const etat = lireLEtatDeLAppli(JSON.parse(readFileSync(path.join(racine, 'marque.json'), 'utf8')));
  const changes = [];
  const erreurs = [];
  for (const fichier of fichiersDeLAppli(racine, textes)) {
    const chemin = path.join(racine, fichier);
    const phrases = textes.phrases.filter((p) => p.pages.includes(fichier));
    if (!existsSync(chemin)) {
      if (phrases.length) erreurs.push(`${fichier} : introuvable, alors que generateur/contenu/appli.json le nomme.`);
      continue;
    }
    const avant = readFileSync(chemin, 'utf8');
    try {
      const apres = fichierDansLEtat(avant, fichier, etat, { phrases, autres: textes.phrases.filter((p) => !p.pages.includes(fichier) && !p.bloc) });
      if (apres !== avant) changes.push({ fichier, chemin, apres });
    } catch (erreur) {
      erreurs.push(erreur.message);
    }
  }
  if (erreurs.length) throw new Error(`Les phrases de l’appli : rien n’est écrit.\n${erreurs.join('\n')}`);
  if (!verifier) for (const c of changes) writeFileSync(c.chemin, c.apres);
  return { etat, changes: changes.map((c) => c.fichier) };
};

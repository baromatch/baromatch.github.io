// Le contrôle de chaque page avant qu’elle soit écrite : ce qu’un robot y lit (un titre de 15 à 60 caractères, une
// description de 70 à 155, l’adresse canonique, un seul h1, l’index permis ou non, les aperçus de partage), la
// politique de sécurité, aucun script hors du bloc « Partager », des places (places.js, sur « Ce soir », la page d’un bar et celle d’un
// arrondissement seulement), du temps qui reste avant le coup d’envoi (decompte.js, sur les pages qui portent sa ligne), de la copie (presse.js, sur « pour ton site ») et de la mesure d’audience (exactement la balise de /mesure.js quand marque.json l’active, aucune sinon), et ce que la page ne dit jamais (« ! », happy hour, tournée,
// verre offert, score ; en anglais, aucun mot de boisson). Une page en noindex n’a pas de hreflang. Les mots d’un bar
// (son nom, son adresse, son offre) sont les siens : ils sont retirés avant de chercher.
// Une page en erreur est refusée (refus.mjs dit ce qu’elle devient). Les offres ne vont jamais dans la tête d’une page,
// par construction (pages.mjs) : une offre ordinaire (« Burger » au Burger Club) ne fait refuser aucune page.
import { MOTS_INTERDITS } from './donnees.mjs';
import { LIGNE_DU_DECOMPTE_ECRITE, politiqueDesPages, SCRIPT_DES_PLACES, SCRIPT_DU_DECOMPTE } from './gabarits.mjs';
import { adresseDe } from './jsonld.mjs';
import { DESCRIPTION_MAX, DESCRIPTION_MIN, TITRE_MAX, TITRE_MIN } from './bornes.mjs';
import { baliseDeLaMesure, mesureDuSite } from './mesure.mjs';
import { SCRIPT_DU_PARTAGE } from './partage.mjs';
import { SCRIPT_DE_L_IMPRESSION } from './affiche.mjs';
import { SCRIPT_DE_LA_COPIE } from './pour-ton-site.mjs';
import { controlerLePlan } from './plan.mjs';
import { SCRIPT_DU_COIN } from './coin.mjs';

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': '\'' };
const decoder = (texte) => texte.replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (_, nom) => ENTITES[nom]);
const tous = (html, motif) => [...html.matchAll(motif)].map((m) => decoder(m[1]));
// Les mots de boisson qu’une page en anglais n’écrit jamais (loi Evin) : la pinte, la bière, la tournée…
export const BOISSONS_EN_ANGLAIS = /\b(?:pints?|beers?|lagers?|ciders?|wines?|cocktails?|booze|boozy|drinks?|drinking|alcohol(?:ic)?|happy[\s-]*hours?|pub[\s-]*crawls?|on tap)\b/i;

// Le texte que lit le visiteur : le corps sans ses balises, sans les données structurées ni le code du badge.
export const texteVisible = (html) => decoder((html.split(/<body(?: class="[\w -]+")?>/)[1] ?? '')
  .replace(/<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<textarea[\s\S]*?<\/textarea>/g, ' ')
  .replace(/<svg[\s\S]*?<\/svg>/g, ' ')
  .replace(/<[^>]+>/g, ' '))
  .replace(/\s+/g, ' ')
  .trim();

// mesure : la mesure d’audience (mesure.mjs) ; par défaut, celle de marque.json.
export const controlerLaPage = (p, { motsDesBars = [], mesure = mesureDuSite() } = {}) => {
  const html = p.contenu;
  const erreurs = [];
  const exiger = (condition, message) => { if (!condition) erreurs.push(`${p.chemin} : ${message}`); };

  // Une page en anglais (anglais.mjs) le dit : <html lang="en">. Chaque page est du jour (class="jour", styles.css).
  const langue = p.langue ?? 'fr';
  exiger(html.startsWith(`<!doctype html>\n<html lang="${langue}" class="jour">\n`), `<html lang="${langue}" class="jour"> attendu en tête`);
  // hreflang relie deux pages indexables, jamais une page en noindex (anglais.mjs, lierLesLangues).
  exiger(p.indexable || !html.includes('<link rel="alternate" hreflang='), 'hreflang sur une page en noindex');
  const titres = tous(html, /<title>([^<]*)<\/title>/g);
  exiger(titres.length === 1, `${titres.length} titres`);
  exiger(titres[0]?.length >= TITRE_MIN && titres[0]?.length <= TITRE_MAX, `titre de ${titres[0]?.length} caractères (${TITRE_MIN} à ${TITRE_MAX}) : « ${titres[0]} »`);
  const descriptions = tous(html, /<meta name="description" content="([^"]*)">/g);
  exiger(descriptions.length === 1, `${descriptions.length} descriptions`);
  exiger(descriptions[0]?.length >= DESCRIPTION_MIN && descriptions[0]?.length <= DESCRIPTION_MAX, `description de ${descriptions[0]?.length} caractères (${DESCRIPTION_MIN} à ${DESCRIPTION_MAX}) : « ${descriptions[0]} »`);
  exiger(tous(html, /<link rel="canonical" href="([^"]*)">/g).join() === adresseDe(p.chemin), 'adresse canonique');
  exiger(tous(html, /<meta property="og:url" content="([^"]*)">/g).join() === adresseDe(p.chemin), 'og:url');
  exiger(tous(html, /<meta property="og:title" content="([^"]*)">/g).join() === titres[0], 'og:title différent du titre');
  exiger(tous(html, /<meta property="og:description" content="([^"]*)">/g).join() === descriptions[0], 'og:description différente de la description');
  exiger((html.match(/<h1[\s>]/g) ?? []).length === 1, `${(html.match(/<h1[\s>]/g) ?? []).length} h1`);
  const robots = tous(html, /<meta name="robots" content="([^"]*)">/g);
  exiger(robots.length === 1 && (p.indexable ? !/noindex/.test(robots[0]) : robots[0] === 'noindex'), `robots « ${robots.join()} » pour une page ${p.indexable ? 'indexable' : 'non indexable'}`);
  exiger(tous(html, /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g).join() === politiqueDesPages(mesure), 'politique de sécurité');
  const permis = [SCRIPT_DU_PARTAGE, ['ce-soir', 'bar', 'arrondissement'].includes(p.type) && SCRIPT_DES_PLACES, ['affiche', 'affiche-bar', 'affiche-patron'].includes(p.type) && SCRIPT_DE_L_IMPRESSION, p.type === 'pour-ton-site' && SCRIPT_DE_LA_COPIE, html.includes(LIGNE_DU_DECOMPTE_ECRITE) && SCRIPT_DU_DECOMPTE, baliseDeLaMesure(mesure)].filter(Boolean);
  if (p.type === 'coin') permis.push(SCRIPT_DU_COIN); // la phrase dite par le téléphone, sur la seule page du coin de la rue
  exiger(html.includes(LIGNE_DU_DECOMPTE_ECRITE) === html.includes(SCRIPT_DU_DECOMPTE), 'la ligne du décompte et son script vont ensemble');
  exiger([...html.matchAll(/<script\b([^>]*)>/g)].every((m) => m[1] === ' type="application/ld+json"' || permis.includes(`<script${m[1]}></script>`)), 'un script autre que les données structurées, le partage, les places, le décompte ou la mesure d’audience');
  const balises = html.split('<script src="/mesure.js"').length - 1;
  exiger(balises === (mesure.active ? 1 : 0), `${balises} balises de la mesure d’audience pour une mesure ${mesure.active ? 'active' : 'arrêtée'}`);
  // Les vrais attributs des balises, sans leurs valeurs entre guillemets : un texte (« Le Spot onair=1 »), dans la
  // page ou dans la valeur d’un attribut, n’en est pas un.
  const attributs = [...html.replace(/<textarea[\s\S]*?<\/textarea>/g, '').matchAll(/<[a-zA-Z][^>]*>/g)].map((m) => m[0].replace(/"[^"]*"|'[^']*'/g, '""'));
  exiger(!attributs.some((balise) => /\son[a-z]+\s*=/i.test(balise)), 'un attribut d’évènement (onclick…)');

  // Ce que la page dit elle-même : sans les mots des bars, ni « ! », ni mot interdit, ni dans la tête ni dans le corps.
  let texte = `${titres.join(' ')} ${descriptions.join(' ')} ${texteVisible(html)}`;
  for (const mot of [...motsDesBars].sort((a, b) => b.length - a.length)) if (mot) texte = texte.split(mot).join(' ');
  exiger(!texte.includes('!'), `un point d’exclamation : « ${texte.slice(Math.max(0, texte.indexOf('!') - 40), texte.indexOf('!') + 1)} »`);
  const interdit = texte.match(MOTS_INTERDITS);
  exiger(!interdit, `un mot que le site ne publie pas : « ${interdit?.[0]} »`);
  // Une page en anglais ne parle jamais de boire (loi Evin) : aucun mot de boisson, hors des noms et adresses des bars.
  const boisson = langue === 'en' ? texte.match(BOISSONS_EN_ANGLAIS) : null;
  exiger(!boisson, `un mot de boisson sur une page en anglais : « ${boisson?.[0]} »`);
  // Le guide d’une ville indexable ne dit rien qui dépende du moment : c’est la FAQ, faite des données, qui le dit.
  if (p.type === 'ville' && p.indexable) {
    const guide = texteVisible(`<body>${html.match(/<section class="regarder-section regarder-guide"[\s\S]*?<\/section>/)?.[0] ?? ''}`);
    const perime = guide.match(/pas encore|premiers bars/i);
    exiger(!perime, `un guide de ville qui dépend du moment : « ${perime?.[0]} »`);
  }
  return erreurs;
};

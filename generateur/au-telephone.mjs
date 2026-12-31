// Ce qu’on demande à un bar au téléphone, tant qu’aucun bar publié ne passe le match : « Vous passez Fulham – Arsenal à 20:30, avec le son ? ».
// « Ce soir » l’écrit contre l’affiche de chaque match (ce-soir.mjs), la page d’un arrondissement sans bar à la place où un bar aura son nom
// (quartiers.mjs) : le même papier, les mêmes mots (textes.json, ceSoir.scene), écrits ici une seule fois ; chaque page l’habille dans sa feuille
// (soir.css, arrondissement.css).
// Une page reste en ligne après le coup d’envoi : elle porte alors l’heure où ses mots cessent d’être vrais et ceux qui les remplacent
// (places.js) ; la page qui en porte charge SCRIPT_DES_PLACES.
import { heureDeParis, heureDuJour, jourDeParis, jourEnLettres } from './heure.mjs';
import { etatDuMatch } from './scene.mjs';
import { echapper as e } from './texte.mjs';

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;

// Ce qui n’est vrai qu’un temps, et ce qui le remplace sur une page restée en ligne (places.js).
export const jusquA = (fin, sinon) => ` data-jusqua="${new Date(fin).toISOString()}" data-sinon="${e(sinon)}"`;

export const auCoupDEnvoi = (maintenant) => {
  // Avant son coup d’envoi, puis après, même sur une page qu’aucun passage n’a refaite (places.js).
  const puis = (m, avant, apres) => (etatDuMatch(m, maintenant) ? ['', apres] : m.heureConfirmee ? [jusquA(m.debut, apres), avant] : ['', avant]);
  // Les mots qu’il remplacera, et la place des plus longs des deux (.place) : rien ne bouge autour.
  const change = (m, avant, apres, { place = true } = {}) => {
    const [quand, dit] = puis(m, avant, apres);
    if (!quand) return e(dit);
    const mots = `<span${quand}>${e(dit)}</span>`;
    return place ? `<span class="place" data-avant="${e(avant)}" data-apres="${e(apres)}">${mots}</span>` : mots;
  };
  return { puis, change };
};

// Deux noms courts ne se séparent pas ; plus longs, ils passent à la ligne après le tiret, jamais avant.
const bienCoupe = (texte, m) => e(texte).replace(e(nomCourt(m)), (deux) => (deux.length < 22 ? `<span class="paire">${deux}</span>` : deux.split(' – ').map((nom) => nom.replaceAll(' ', '\u00a0')).join('\u00a0– '))).replace(' son\u00a0?', '\u00a0son\u00a0?');

// moment : « ce soir » ou « aujourd’hui », pour un match du jour sans heure fixée.
// surPlace : sous la pièce de Paris, rien ne bouge, même au chargement. Un jour, ou une heure de l’après-midi, reste donc écrit au coup d’envoi
// (« dimanche 3 à 17:15 » reste vrai) ; le passage suivant l’ôte.
export const auTelephone = (m, { textes, maintenant, moment = textes.ceSoir.soir.moment, surPlace = false }) => {
  const { scene: s, soir } = textes.ceSoir;
  const { change } = auCoupDEnvoi(maintenant);
  const duJour = jourDeParis(m.debut) === jourDeParis(maintenant);
  const jour = duJour ? (m.heureConfirmee ? '' : moment) : jourEnLettres(m.debut).split(' ').slice(0, 2).join(' ');
  const avant = [jour.replaceAll(' ', '\u00a0'), m.heureConfirmee ? `à\u00a0${heureDeParis(m.debut)}` : ''].filter(Boolean).join(' ');
  // « à 21:00 », puis « ce soir », aussi long : la phrase ne se recoupe pas. L’après-midi, l’heure s’en va, sans rien à sa place.
  const quand = duJour && heureDuJour(m.debut) >= 17 ? ` ${change(m, `${avant},`, `${soir.moment.replaceAll(' ', '\u00a0')},`)}`
    : surPlace && !etatDuMatch(m, maintenant) ? ` ${e(avant)},` : change(m, ` ${avant},`, ',', { place: false });
  const phrase = (q) => remplir(s.demande, { match: nomCourt(m), quand: q });
  // Une longue phrase s’écrit plus petit : elle tient contre l’affiche, ou sous la pièce de Paris.
  const longueur = phrase(` ${avant}`).length;
  const taille = longueur > 72 ? ' class="tres-long"' : longueur > 57 ? ' class="long"' : '';
  return `<div class="papier"><small>${change(m, s.appelle, s.appelleEnCours)}</small><p${taille}>${bienCoupe(phrase('{quand}'), m).replace('{quand},', () => quand)}</p></div>`;
};

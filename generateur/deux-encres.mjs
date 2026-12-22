// L’affiche d’un match, imprimée à deux encres sur le même carton que le reste (deux-encres.css) : un disque par club, dans sa
// couleur, avec le motif de son maillot en trame ; là où les deux encres se croisent, il fait nuit, et c’est l’heure du coup
// d’envoi. Plus le match approche, plus la nuit gagne ; au coup d’envoi, c’est l’éclipse : il ne reste qu’un anneau aux deux
// couleurs, celui du sous-bock. Les deux noms sont en réserve (le carton nu), toujours lisibles : 3:1 au moins sur leur encre.
// - Deux clubs qui se ressemblent : le visiteur s’imprime dans son autre couleur, comme sur le terrain.
// - Une couleur trop claire pour porter un nom (le jaune, le blanc) passe dans la trame ; l’encre est la suivante, ou la même,
//   un peu plus chargée.
// - Un club sans couleur connue : une encre de nuit, ou grise si l’autre est déjà la nuit. Jamais une couleur devinée.
// Aucun style dans la page (la politique de sécurité n’en laisse passer aucun) : les tailles sont des classes, les couleurs des
// attributs. Tout le dessin est caché aux lecteurs d’écran, sauf les deux noms : la page dit le jour et l’heure à côté.
import { readFileSync } from 'node:fs';
import { clubDuDisque, dessinDe } from './insigne.mjs';
import { heureDeParis } from './heure.mjs';
import { echapper as e } from './texte.mjs';

export const FEUILLE_DES_ENCRES = '/deux-encres.css';
export const CARTON = '#E9DFC8';
export const RESERVE = '#F6EEDD';
const NOIR = '#14151F';
const GRIS = '#5B5E6A';
const CONTRASTE_D_UN_NOM = 3;

// ---------- Les couleurs ----------

const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
const luminance = (h) => {
  const c = rvb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const contraste = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// Une encre sur le carton, ou sur une autre encre : les couleurs se multiplient, comme à l’impression.
export const surimpression = (a, b) => hex(rvb(a).map((v, i) => (v * rvb(b)[i]) / 255));
const distance = (a, b) => { const [x, y] = [rvb(a), rvb(b)]; return Math.hypot(...x.map((v, i) => (v - y[i]) * [0.55, 0.75, 0.4][i])); };
const porteUnNom = (c) => contraste(surimpression(c, CARTON), RESERVE) >= CONTRASTE_D_UN_NOM;
const charger = (c, k) => hex(rvb(c).map((v) => v * k));
// La lampe éclaircit le coin du haut de l’affiche, là où est le premier nom (deux-encres.css, .belle::after : 26 % d’un blanc chaud).
// Sous elle, une encre déjà pâle (le bleu ciel du Havre) ne porte plus ce nom à 3:1 : son affiche s’en passe (.belle--pale).
const LAMPE = [255, 248, 230];
const palitSousLaLampe = (encre) => contraste(hex(rvb(surimpression(encre, CARTON)).map((v, i) => v * 0.74 + LAMPE[i] * 0.26)), RESERVE) < CONTRASTE_D_UN_NOM;

// Les couleurs d’un club, telles que l’appli les connaît (son insigne) ; une sélection, ses bandes ; sinon rien.
const couleursDe = (club) => {
  const connu = clubDuDisque(club);
  if (!connu) return { couleurs: [], motif: null };
  const { bandes, fiche } = dessinDe(connu);
  const liste = (bandes ? bandes.bands : Object.values(fiche.colours)).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map((c) => c.toUpperCase())
    .map((c) => (luminance(c) < 0.012 ? NOIR : c));
  return { couleurs: [...new Set(liste)], motif: bandes ? { pattern: bandes.direction === 'vertical' ? 'tiers' : 'tiers-couches' } : fiche };
};
// Les encres qu’un club peut prendre, dans l’ordre : ses couleurs qui portent un nom, telles quelles ; puis, plus chargées (au
// plus un quart), celles qui n’y arrivent pas tout à fait (un bleu ciel) ; jamais un jaune devenu moutarde.
const encresDe = ({ couleurs }) => {
  const franches = couleurs.filter(porteUnNom);
  const chargees = couleurs.filter((c) => !porteUnNom(c)).flatMap((c) => { const k = [0.92, 0.84, 0.76].find((x) => porteUnNom(charger(c, x))); return k ? [charger(c, k)] : []; });
  // La première couleur du club d’abord, même chargée ; les autres ensuite.
  return [...new Set([...couleurs.map((c) => (franches.includes(c) ? c : chargees.find((x) => distance(x, c) < 60))).filter(Boolean), ...franches, ...chargees])];
};
const ECART = 58;
export const encresDuMatch = (domicile, exterieur) => {
  const [a, b] = [couleursDe(domicile), couleursDe(exterieur)];
  const [ea, eb] = [encresDe(a), encresDe(b)];
  let x = ea[0]; let y = eb[0];
  if (x && y && distance(x, y) < ECART) {
    const autreB = eb.find((c) => distance(c, x) >= ECART); const autreA = ea.find((c) => distance(c, y) >= ECART);
    if (autreB) y = autreB; else if (autreA) x = autreA;
  }
  const secours = (autre) => [NOIR, GRIS].find((c) => !autre || distance(c, autre) >= ECART) ?? GRIS;
  x ??= secours(y); y ??= secours(x);
  if (distance(x, y) < ECART) y = secours(x);
  // La seconde couleur d’un club, en trame : la première de ses couleurs qui n’est pas son encre.
  const seconde = ({ couleurs }, encre) => couleurs.find((c) => distance(c, encre) >= 40) ?? null;
  // Un maillot uni dont la couleur ne porte pas de nom (Dortmund, Nantes) : sa couleur revient en trame, sur tout le disque.
  const cote = (c, encre) => ({ encre, seconde: seconde(c, encre), motif: c.motif?.pattern === 'solid' && distance(c.couleurs[0], encre) >= 40 ? { pattern: 'plein' } : c.motif });
  return { a: cote(a, x), b: cote(b, y) };
};

// La nuit du milieu : les deux encres l’une sur l’autre ; deux encres claires n’y suffiraient pas : jamais plus clair que la nuit.
export const nuitDuMilieu = ({ a, b }) => {
  const nuit = surimpression(surimpression(a.encre, b.encre), CARTON);
  return luminance(nuit) > 0.02 ? charger(nuit, 0.35) : nuit;
};

// ---------- Les plaques ----------

const n1 = (v) => String(Number(v.toFixed(1))).replace(/^(-?)0\./, '$1.');
const R = (x, y, w, h) => `M${n1(x)} ${n1(y)}h${n1(w)}v${n1(h)}h${n1(-w)}z`;
// Le motif du maillot, dans une boîte de 200 (le disque a un rayon de 100) : rayures, cerceaux, moitiés, écharpe, bande, manches.
export const motifDuMaillot = (f) => {
  const r = 100; const d = 200;
  switch (f?.pattern) {
    case 'stripes': { const k = { fine: 7, normal: 5, broad: 5 }[f.density ?? 'normal']; const w = d / k; let o = ''; for (let i = 1; i < k; i += 2) o += R(-r + i * w, -r, w, d); return o; }
    case 'hoops': { const w = d / 5; return R(-r, -r + w, d, w) + R(-r, -r + 3 * w, d, w); }
    case 'halves': return R(0, -r, r, d);
    case 'quarters': return R(0, -r, r, r) + R(-r, 0, r, r);
    case 'diagonal': return `M${r}-${r}v${d}h-${d}z`;
    case 'sleeves': return R(-r, -r, 44, d) + R(56, -r, 44, d);
    case 'sash': return 'M-142-58L-58-142L142 58L58 142z';
    case 'pinstripes': { let o = ''; for (let i = 1; i <= 5; i += 1) o += R(-r + (i * d) / 6 - 4, -r, 8, d); return o; }
    case 'chevron': return 'M-100-52L0-5L100-52V0L0 47L-100 0z';
    case 'band': return R(-30, -r, 60, d);
    case 'bar': return R(-r, -36, d, 72);
    case 'plein': return R(-r, -r, d, d);
    case 'tiers': return R(-34, -r, 68, d);
    case 'tiers-couches': return R(-r, -34, d, 68);
    default: return '';
  }
};
// La trame : des points qui grossissent en s’éloignant du nom. Trois départs suffisent : le plus proche après la fin du nom.
const DEPARTS = [0.42, 0.58, 0.74];
const PAS = 5;
const points = (depart) => {
  let c = ''; const k = 200 / PAS;
  const rayon = (t) => 2.6 * Math.min(1, Math.max(0, t - depart) / 0.26) ** 0.8;
  const point = (x, y, t) => (rayon(t) > 0.2 ? `<circle cx="${n1(x)}"${y ? ` cy="${y}"` : ''} r="${String(Number(rayon(t).toFixed(2))).replace(/^0\./, '.')}"/>` : '');
  for (let i = 0; i < k; i += 1) c += point(i * PAS, 0, i / k) + point(i * PAS, PAS, i / k) + point((i + 0.5) * PAS, PAS / 2, (i + 0.5) / k);
  return c;
};
// La planche des trames, une fois par page, en tête des affiches : seulement celles que la page emploie (dans l’ordre).
export const plancheDesTrames = (html) => {
  const servies = [...new Set([...html.matchAll(/url\(#trame-([ab])([012])\)/g)].map((m) => m[1] + m[2]))].sort();
  if (!servies.length) return '';
  const motifs = [...new Set(servies.map((x) => x[1]))].sort().map((i) => `<pattern id="points-${i}" width="200" height="${PAS}" patternUnits="userSpaceOnUse" x="-100" fill="#FFFFFF">${points(DEPARTS[i])}</pattern>`).join('');
  const masques = servies.map((x) => `<mask id="trame-${x}" maskUnits="userSpaceOnUse" x="-100" y="-100" width="200" height="200"><circle r="100" fill="url(#points-${x[1]})"${x[0] === 'b' ? ' transform="scale(-1 1)"' : ''}/></mask>`).join('');
  return `<svg class="planche" width="0" height="0" aria-hidden="true" focusable="false"><defs>${motifs}${masques}</defs></svg>`;
};
const plaque = (cote, { encre, seconde, motif: f }, depart) => {
  const d = seconde ? motifDuMaillot(f) : '';
  return `<svg class="plaque plaque--${cote}" viewBox="-100 -100 200 200" focusable="false"><circle r="100" fill="${encre}"/>${d ? `<path d="${d}" fill="${seconde}" mask="url(#trame-${cote}${depart})"/>` : ''}</svg>`;
};

// ---------- Les noms ----------

// La largeur de chaque lettre de la police à son extrême (800, étroite à 75 %, 96 points), en part du corps.
const LARGEURS = JSON.parse(readFileSync(new URL('./contenu/largeurs-etroites.json', import.meta.url), 'utf8'));
const SERRE = -0.005; // deux-encres.css, .nom : un fil d’air entre deux lettres
const largeur = (t) => [...t].reduce((s, c) => s + (LARGEURS[c] ?? 0.46) + SERRE, 0);
// Les corps permis (classes n0 à n10, en centièmes de la largeur de l’affiche).
export const CORPS = [36, 32, 29, 26, 23.5, 21, 19, 17, 15, 13, 11.5];
const INTERLIGNE = 0.8;
// Le premier nom est au-dessus de l’heure (ses chiffres commencent à 31,5 du haut, entre 33 et 73 de large) : une lettre qui descend sous
// la ligne (la cédille de « Barça ») n’y touche pas. Il se compose alors un peu plus petit, juste assez.
const DESCEND = /[çgjpqyğşţQ,]/;
const HEURE = { haut: 31.5, gauche: 33, droite: 73 };
const toucheLHeure = (lignes, corps) => {
  if (6 + corps * (lignes.length * INTERLIGNE + 0.2) < HEURE.haut) return false;
  const ligne = [...lignes.at(-1)];
  return ligne.some((c, i) => DESCEND.test(c) && 4.6 + corps * largeur(ligne.slice(0, i + 1)) > HEURE.gauche && 4.6 + corps * largeur(ligne.slice(0, i)) < HEURE.droite);
};
// Un nom, coupé en lignes entières là où il s’imprime le plus gros : au plus PLACE de large, et pas plus haut que HAUT.
export const lignesDuNom = (nom, { place = 62, haut = 25, surLHeure = false } = {}) => {
  const mots = nom.split(' '); let mieux = null;
  const essayer = (lignes) => {
    const corps = Math.min(place / Math.max(...lignes.map(largeur)), haut / (lignes.length * INTERLIGNE));
    if (!mieux || corps > mieux.corps * (lignes.length > mieux.lignes.length ? 1.16 : 0.87)) mieux = { corps, lignes };
  };
  const couper = (i, lignes) => {
    if (i === mots.length) { essayer(lignes); return; }
    couper(i + 1, [...lignes, mots[i]]);
    if (lignes.length) couper(i + 1, [...lignes.slice(0, -1), `${lignes.at(-1)} ${mots[i]}`]);
  };
  couper(0, []);
  const rang = Math.max(0, CORPS.findIndex((c) => c <= mieux.corps)); let k = CORPS[rang] <= mieux.corps ? rang : CORPS.length - 1;
  while (surLHeure && k < CORPS.length - 1 && toucheLHeure(mieux.lignes, CORPS[k])) k += 1;
  return { rang: k, lignes: mieux.lignes, large: CORPS[k] * Math.max(...mieux.lignes.map(largeur)) };
};

// ---------- L’affiche ----------

// Un nom si long que, couchée, l’affiche doit le serrer pour qu’il ne touche ni l’heure ni l’anneau (« Borussia Mönchengladbach »).
const LONG = 54;
const ELOIGNEMENT = 20;
const departDeLaTrame = (large) => { const t = (100 + (4.6 + large - 50 + ELOIGNEMENT) / 0.65) / 200; const i = DEPARTS.findIndex((d) => d >= t - 0.05); return i < 0 ? DEPARTS.length - 1 : i; };
// Les jours qui restent sont une classe, j0 (ce soir) à j14, sur l’affiche ou sur ce qui la porte : les deux disques se rapprochent.
// La page d’un match ne peut pas l’écrire (elle changerait chaque jour) : sa scène prend j7, et decompte.js met le vrai jour, puis
// « eclipse » au coup d’envoi. jours : null si c’est la scène qui le porte. niveau : la balise des deux noms (h1 sur la page du
// match ; span dans un lien). suite : la fin cachée du titre. eclipse : l’anneau est dessiné, prêt pour le coup d’envoi.
export const classeDuJour = (jours) => `j${Math.max(0, Math.min(14, Math.round(jours)))}`;
const MOIS = {
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const jourEtMois = (debut, langue) => { const [j, m] = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'numeric' }).format(debut).split('/'); return [String(Number(j)), MOIS[langue][Number(m) - 1]]; };
// Ce que dit le milieu, sur deux lignes : l’heure (« 20 », « 45 ») ; pas encore confirmée, le jour (« 3 », « janv. »).
export const heureOuJour = (match, langue = 'fr') => (match.heureConfirmee ? heureDeParis(match.debut).split(':') : jourEtMois(match.debut, langue));
// L’heure se lit comme une heure, du premier coup d’œil : deux nombres l’un sur l’autre sont un score. En français, un « h » en haut à
// droite du premier (« 20ʰ », « 45 ») ; en anglais, une ligne et ce qui la suit (« 8:45 », « pm »). Dans la boîte du dessin : les
// chiffres font 67 de haut ; bord, la droite d’un nombre écrit au milieu.
const bord = (t) => [...t].reduce((s, c) => s + LARGEURS[c] * 50, 0);
const CORPS_DU_H = 60;
const heureEnFrancais = ([haut, bas]) => ({
  boite: '-44 -1 88 145', gros: [[haut, 67], [bas, 141]],
  signe: `<text x="${n1(bord(haut) + 17)}" y="42.5" font-size="${CORPS_DU_H}">h</text>`,
});
const heureEnAnglais = ([haut, bas]) => {
  const texte = `${((Number(haut) + 11) % 12) + 1}:${bas}`;
  // La même boîte pour toutes les heures (« 8:45 ») : « 1:30 » ne grossit pas ; plus large seulement pour « 12:30 ».
  const large = Math.max(166, Math.round([...texte].reduce((s, c) => s + LARGEURS[c] * 100, 0)));
  return { boite: `-${n1(large / 2)} -1 ${large} 112`, gros: [[texte, 67]], signe: `<text x="0" y="108" font-size="48">${Number(haut) < 12 ? 'am' : 'pm'}</text>`, classe: ' heure--en' };
};
const jourSansHeure = ([jour, mois]) => ({ boite: '-44 -1 88 145', gros: [[jour, 67], [mois, 112, ' font-size="42"']], signe: '' });
export const afficheDuMatch = (match, { niveau = 'span', jours = 7, classe = '', suite = '', eclipse = false, langue = 'fr' } = {}) => {
  const p = encresDuMatch(match.domicile, match.exterieur);
  const noms = [['a', match.domicile.court], ['b', match.exterieur.court]].map(([c, nom]) => ({ c, ...lignesDuNom(nom, { surLHeure: c === 'a' }) }));
  const [da, db] = noms.map((v) => departDeLaTrame(v.large));
  const nom = (v) => `<span class="nom nom--${v.c} n${v.rang}">${v.lignes.map((l) => `<span>${e(l)}</span>`).join(' ')}</span>`;
  const milieu = nuitDuMilieu(p);
  // Sans heure confirmée : le jour, qu’on connaît ; jamais une heure devinée.
  const dit = (!match.heureConfirmee ? jourSansHeure : langue === 'en' ? heureEnAnglais : heureEnFrancais)(heureOuJour(match, langue));
  // L’heure : un cheveu de chaque encre à ses bords, comme deux passages qui ne tombent jamais pile ; son « h », une fois, en réserve.
  const passage = ([x, y, c]) => `<g fill="${c}" text-anchor="middle">${dit.gros.map(([texte, base, plus = '']) => `<text x="${n1(x)}" y="${n1(base + y)}"${plus}>${e(texte)}</text>`).join('')}${x ? '' : dit.signe}</g>`;
  const chiffres = `<svg class="heure${dit.classe ?? ''}" viewBox="${dit.boite}" focusable="false">${[[-0.9, 0.7, p.a.encre], [0.9, -0.7, p.b.encre], [0, 0, RESERVE]].map(passage).join('')}</svg>`;
  // L’anneau du coup d’envoi : une moitié par club, dans l’encre du poster (une encre de nuit : sa seconde couleur, ou le carton).
  const vive = ({ encre, seconde }) => (luminance(encre) >= 0.02 ? encre : seconde && luminance(seconde) >= 0.02 ? seconde : CARTON);
  const anneau = eclipse ? `<svg class="anneau" viewBox="-100 -100 200 200" focusable="false"><circle r="96" fill="#0A0B10"/><g fill="none" stroke-width="7"><path d="M0-96A96 96 0 0 0 0 96" stroke="${vive(p.a)}"/><path d="M0-96A96 96 0 0 1 0 96" stroke="${vive(p.b)}"/></g></svg>` : '';
  return `<${niveau === 'span' ? 'span' : 'div'} class="${['belle', jours !== null && classeDuJour(jours), noms.some((v) => v.lignes.length > 1) && 'belle--serree', noms.some((v) => v.large > LONG) && 'belle--longue', palitSousLaLampe(p.a.encre) && 'belle--pale', classe].filter(Boolean).join(' ')}">`
    + `<span class="tirage" aria-hidden="true">${plaque('a', p.a, da)}${plaque('b', p.b, db)}<span class="croisee"><svg viewBox="-1 -1 2 2" focusable="false"><circle r="1" fill="${milieu}"/></svg></span>${anneau}${chiffres}</span>`
    + `<${niveau} class="belle__noms${niveau === 'h1' ? ' regarder-titre' : ''}">${nom(noms[0])}<span class="visuellement-cache">${langue === 'en' ? ' v ' : ' – '}</span>${nom(noms[1])}${suite ? `<span class="visuellement-cache">${e(suite)}</span>` : ''}</${niveau}>`
    + `</${niveau === 'span' ? 'span' : 'div'}>`;
};

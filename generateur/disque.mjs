// Le grand disque d’un club, l’objet de sa page (« Carton, sous la lampe », scene.mjs) : trois cartons épais, l’un sur
// l’autre, celui du dessus imprimé à ses couleurs, au motif de son maillot, et son code sur une bande de carton collée
// dessus. Le dessin vient des insignes de l’appli (generateur/insignes/), jamais d’un écusson ; le bord ne dit que
// « Saison 26/27 » et « Baromatch » : le nom du club écrit en rond autour de ses couleurs ferait un écusson.
// - L’encre se pose sur un blanc d’apprêt (club.css, .disque__face::before), comme sur un vrai carton : un club blanc est
//   blanc, pas crème, et les couleurs restent celles du club.
// - La bande ne coupe jamais ce qui fait reconnaître le club. Un maillot uni la porte au milieu, dans sa seconde couleur
//   (elle est son dessin) ; un maillot à motif (rayures, bande, cerceaux, moitiés…) la porte dans le tiers du bas, en
//   carton nu, et son motif reste entier au-dessus.
// - Une sélection : ses bandes, sans code. Un club dont l’appli ne connaît pas les couleurs : un carton nu, son nom
//   imprimé en grand à l’encre, jamais une couleur devinée.
// Toujours décoratif (aria-hidden) : le nom du club est dans le titre, à côté. Des attributs SVG, aucun style en ligne.
import { couperEnDeux, largeurDAffiche } from './ajuster.mjs';
import { badgePalette } from './insignes/badge.mjs';
import { kitShapes, needsClipPath, rectInDisc } from './insignes/patterns.mjs';
import { svgString } from './insignes/svg.mjs';
import { layoutText } from './insignes/type.mjs';
import { clubDuDisque, dessinDe, insigne, saisonDe, TAILLES } from './insigne.mjs';
import { afficheDuMatch } from './deux-encres.mjs';
import { forceDe } from './scene.mjs';
import { echapper as e } from './texte.mjs';

// ---------- La lumière du club ----------

const composantes = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const tsl = (hex) => {
  const [r, g, b] = composantes(hex);
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { t: 0, s: 0, l };
  const t = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { t: t * 60, s: d / (1 - Math.abs(2 * l - 1)), l };
};
const hexa = ({ t, s, l }) => {
  const a = s * Math.min(l, 1 - l);
  const canal = (n) => {
    const k = (n + t / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${canal(0)}${canal(8)}${canal(4)}`.toUpperCase();
};
const BLANC_DE_LA_LAMPE = '#EAF0F8';
const borner = (v, bas, haut) => Math.max(bas, Math.min(haut, v));
// Une encre en lumière : la même teinte, assez claire pour éclairer le bois (un bleu nuit imprimé n’éclaire rien), assez
// vive pour se nommer. Le blanc éclaire en blanc ; le noir et le gris, jamais.
const enLumiere = (hex) => {
  const c = tsl(hex);
  if (c.l > 0.88) return BLANC_DE_LA_LAMPE;
  if (c.s < 0.2 || c.l < 0.07) return null;
  return hexa({ t: c.t, s: Math.max(c.s, 0.5), l: borner(c.l, 0.4, 0.56) });
};
// Les deux lumières d’un club, à gauche puis à droite : ses deux premières couleurs qui éclairent (« bleu et rouge », « sang
// et or ») ; une seule, des deux côtés. Le blanc ne compte que pour un club en blanc (l’OM, le Real) ou en noir et blanc
// (la Juventus, Angers) : un maillot rouge à liseré blanc est rouge des deux côtés. Rien pour un club inconnu : la lampe.
export const lumieresDuClub = (club) => {
  const connu = clubDuDisque(club);
  if (!connu) return null;
  const { bandes, fiche } = dessinDe(connu);
  const encres = bandes ? bandes.bands : Object.values(fiche.colours);
  const vives = [...new Set(encres.map(enLumiere).filter((c) => c && c !== BLANC_DE_LA_LAMPE))];
  const blanc = encres.map(enLumiere).includes(BLANC_DE_LA_LAMPE);
  const enBlanc = enLumiere(encres[0]) === BLANC_DE_LA_LAMPE;
  const deux = vives.length > 1 ? vives.slice(0, 2) : vives.length ? [vives[0], enBlanc ? BLANC_DE_LA_LAMPE : vives[0]] : blanc ? [BLANC_DE_LA_LAMPE, BLANC_DE_LA_LAMPE] : null;
  return deux;
};
// Les deux lumières sur la table : un SVG sous l’objet (carton.css, .scene__ecrans). Le blanc éclaire deux fois plus fort
// qu’une couleur : sa force est moindre, et le grand titre crème reste lisible dessus. Un jaune s’éteint en or : assombri tel
// quel sur le bois, il virerait à l’olive. Et aucune lumière n’est plus forte que ce que supporte le menu, posé dessus
// (scene.mjs, forceDe) : pour un club en jaune (Villarreal, Fenerbahçe), « Ce soir » descendait à 3,6 contre 1.
const enSEteignant = (hex) => {
  const c = tsl(hex);
  return c.t > 40 && c.t < 70 ? hexa({ t: c.t - 16, s: c.s, l: c.l * 0.86 }) : hex;
};
const surLaTable = (deux) => {
  const degrade = (n, c, force) => {
    const f = Math.min(c === BLANC_DE_LA_LAMPE ? force * 0.36 : force, forceDe(c, force));
    return `<radialGradient id="lum-${n}"><stop offset="0" stop-color="${c}" stop-opacity="${f.toFixed(2)}"/><stop offset="0.5" stop-color="${enSEteignant(c)}" stop-opacity="${(f * 0.42).toFixed(2)}"/><stop offset="1" stop-color="${enSEteignant(c)}" stop-opacity="0"/></radialGradient>`;
  };
  return `<svg class="scene__ecrans" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs>${degrade('a', deux[0], 0.74)}${degrade('b', deux[1], 0.7)}</defs><circle cx="-8" cy="22" r="62" fill="url(#lum-a)"/><circle cx="108" cy="64" r="62" fill="url(#lum-b)"/></svg>`;
};
export const lumiereDuClub = (club) => {
  const deux = lumieresDuClub(club);
  return deux ? surLaTable(deux) : '';
};
// Un match : la première lumière de chacun de ses deux clubs, chacun de son côté ; rien si l’un des deux est inconnu.
export const lumiereDuMatch = (match) => {
  const deux = [match.domicile, match.exterieur].map((club) => lumieresDuClub(club)?.[0]);
  return deux.every(Boolean) ? surLaTable(deux) : '';
};

// ---------- Le disque ----------

// La face du carton sur la photo : un cercle de 186 unités (« 7 7 186 186 »), centré en 100, 100. L’encre s’arrête à R.
const BOITE = '7 7 186 186';
const R = 80;
const arrondi = (v) => Number(v.toFixed(2));
const svg = (classe, dedans) => `<svg class="${classe}" viewBox="${BOITE}" aria-hidden="true" focusable="false">${dedans}</svg>`;
const decoupe = (id) => `<defs><clipPath id="${id}-face"><circle cx="100" cy="100" r="80"/></clipPath></defs>`;
// Le bord du carton, imprimé en petit : la saison en haut (celle de l’instant du passage), Baromatch en bas.
const bord = (id, maintenant, langue = 'fr') => {
  const saison = saisonDe(maintenant);
  const arc = (cote, d, texte) => `<path id="${id}-${cote}" d="${d}" fill="none"/><text class="disque__bord"><textPath href="#${id}-${cote}" startOffset="50%" text-anchor="middle">${e(texte)}</textPath></text>`;
  return `${saison ? arc('haut', 'M16 100A84 84 0 0 1 184 100', `${langue === 'en' ? 'Season' : 'Saison'} ${saison}`) : ''}${arc('bas', 'M11 100A89 89 0 0 0 189 100', 'Baromatch')}`;
};
const FILET = '<circle cx="100" cy="100" r="80" fill="none" stroke="#14151F" stroke-opacity=".3" stroke-width=".6"/>';

// Le motif du maillot d’une fiche, dessiné comme l’insigne en grand (insignes/patterns.mjs).
const motif = (id, fiche, palette) => {
  const formes = kitShapes({
    cx: 100, cy: 100, r: R, tier: 'large', colours: fiche.colours, pattern: fiche.pattern, density: fiche.density, split: fiche.split,
    keyline: palette.keyline ? { colour: palette.keyline, width: 1.2 } : undefined, inDisc: true, trim: !fiche.noTrim,
  }).map(svgString).join('');
  return needsClipPath(fiche.pattern, true) ? `${decoupe(id)}<g clip-path="url(#${id}-face)">${formes}</g>` : formes;
};

// La bande de carton collée, plus longue que le disque : ses deux bouts dépassent, sa tranche se voit. Un maillot uni la
// porte au milieu ; un maillot à motif, au bas (cy), et elle reste en carton nu.
const POSES = { milieu: { cy: 100, h: 52, cap: 36, l: 199 }, bas: { cy: 139, h: 45, cap: 32, l: 181 } };
export const poseDeLaBande = (fiche) => (fiche.pattern === 'solid' ? 'milieu' : 'bas');
const bande = (id, fiche, palette) => {
  const { cy, h, cap, l } = POSES[poseDeLaBande(fiche)];
  const [g, d, haut, bas] = [100 - l / 2, 100 + l / 2, cy - h / 2, cy + h / 2];
  // Coupée au cutter, à la main : aucun bord n’est tout à fait droit.
  const contour = `M${arrondi(g)} ${arrondi(haut + 0.7)}L${arrondi(d)} ${arrondi(haut - 0.4)}L${arrondi(d + 0.9)} ${arrondi(bas)}L${arrondi(g - 0.6)} ${arrondi(bas + 0.4)}Z`;
  const code = layoutText(fiche.code, { cut: 'display', capHeight: cap, cx: 100, cy, tracking: 16, kern: fiche.kern, nudge: fiche.nudge });
  // Les deux filets de la troisième couleur d’un maillot uni (Lille, le Paris FC), le long de la bande.
  const filet = (y) => `<path d="M${arrondi(g)} ${arrondi(y)}H${arrondi(d)}" stroke="${palette.edges}" stroke-width="2.6"/>`;
  return svg('disque__bande', `<defs><linearGradient id="${id}-jour" x1="0" y1="0" x2="1" y2="0.5"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".3"/><stop offset=".45" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="1" stop-color="#20140A" stop-opacity=".22"/></linearGradient></defs>`
    + `<path d="${contour}" fill="#92784C" transform="translate(0 3)"/><path d="${contour}" fill="${palette.band}"/>`
    + `${palette.edges ? filet(haut + 4.4) + filet(bas - 4.4) : ''}<path d="${code.d}" fill="${palette.letters}"/><path d="${contour}" fill="url(#${id}-jour)"/>`);
};

// Les bandes d’une sélection, égales, sur toute la face.
const drapeau = ({ direction, bands }) => {
  const pas = (2 * R) / bands.length;
  return bands.map((couleur, i) => {
    const debut = 100 - R + i * pas;
    const d = direction === 'vertical' ? rectInDisc(100, 100, R, debut, 0, pas + (i < bands.length - 1 ? 0.4 : 1), 200) : rectInDisc(100, 100, R, 0, debut, 200, pas + (i < bands.length - 1 ? 0.4 : 1));
    return `<path d="${d}" fill="${couleur}"/>`;
  }).join('');
};

// Un carton nu, le nom en une ou deux lignes (trois quand un mot est encore long), chacune à la largeur que le rond lui
// laisse à sa hauteur.
const nomImprime = (nom) => {
  const lignes = largeurDAffiche(nom) > 2.8 ? couperEnDeux(nom).flatMap((l) => (largeurDAffiche(l) > 4.6 ? couperEnDeux(l) : [l])) : [nom];
  const hauteur = Math.min(lignes.length > 1 ? 104 / lignes.length : 60, ...lignes.map((l) => 144 / largeurDAffiche(l)));
  const haut = 100 - ((lignes.length - 1) * hauteur * 0.86) / 2;
  return `<circle cx="100" cy="100" r="80" fill="none" stroke="#14151F" stroke-width="2.4"/>${lignes.map((l, i) => {
    const y = haut + i * hauteur * 0.86;
    const demi = Math.sqrt(Math.max(1, 73 ** 2 - (Math.abs(y - 100) + hauteur * 0.36) ** 2));
    return `<text class="disque__nom" x="100" y="${arrondi(y + hauteur * 0.35)}" font-size="${arrondi(Math.min(hauteur, (2 * demi) / largeurDAffiche(l)))}" text-anchor="middle">${e(l)}</text>`;
  }).join('')}`;
};

// La face du carton du dessus : ce qui s’imprime, et la bande collée. colore : l’encre a son blanc d’apprêt dessous.
export const faceDuClub = (club, { maintenant, langue } = {}) => {
  const id = 'disque';
  const connu = clubDuDisque(club);
  if (!connu) return { encre: svg('encre', `${bord(id, maintenant, langue)}${nomImprime(club.nom)}`), bande: '', colore: false };
  const { bandes, fiche } = dessinDe(connu);
  if (bandes) return { encre: svg('encre', `${bord(id, maintenant, langue)}${drapeau(bandes)}${FILET}`), bande: '', colore: true };
  const palette = badgePalette(fiche);
  return { encre: svg('encre', `${bord(id, maintenant, langue)}${motif(id, fiche, palette)}${FILET}`), bande: bande(id, fiche, palette), colore: true };
};

// L’objet de la page d’un club : deux cartons nus, et le sien posé dessus (carton.css, .galet ; club.css, .disque).
export const pileDuClub = (club, options) => {
  const { encre, bande: collee, colore } = faceDuClub(club, options);
  return `<div class="objet disque" aria-hidden="true"><div class="disque__pile"><span class="galet"></span><span class="galet"></span><span class="galet se-pose${colore ? ' disque__face' : ''}">${encre}</span>${collee}</div></div>`;
};

// ---------- La table d’une compétition ----------

// Sans match au programme, une compétition n’a pas de club à poser : un carton nu, son nom imprimé dessus.
export const cartonDeLaCompetition = (nom, options) => pileDuClub({ nom }, options);

// L’objet d’une compétition, dont aucun logo ne se montre : l’affiche de son prochain match, et ses clubs tout autour. Chaque club qui
// joue bientôt a son disque, entier, à côté de son prochain adversaire ; les deux clubs de l’affiche sont à ses côtés. Chaque disque
// mène à la page de son club ; l’affiche est un dessin (ses mots sont dessous). reste : le sous-bock du temps qui reste (scene.mjs,
// resteSurCarton), sur le coin de l’affiche. Il prend la place de deux disques, pour n’en cacher aucun : ceux des deux clubs que
// l’affiche nomme déjà (à quatre clubs ou moins, il y a de la place pour tous).
//
// Les disques se rangent sur une grille (competition.css, .etal) : c colonnes, l’affiche en occupe l au milieu des h derniers rangs, les
// disques prennent les places de chaque côté, puis les rangs au-dessus ; le rang du fond, s’il n’est pas plein, est centré (depart :
// sa première demi-colonne). Le tout tient dans la place que la scène lui laisse. Dix-huit clubs, ceux de la Ligue 1 : la couronne est
// pleine.
//
// Avec le temps qui reste : son sous-bock occupe k colonnes, à droite de l’affiche, à cheval sur son premier rang et celui d’au-dessus.
export const rangerLesClubs = (n, { reste = false } = {}) => {
  const [c, l, h] = n > 24 ? [9, 3, 4] : n > 18 ? [7, 3, 4] : n > 10 ? [6, 2, 3] : n > 4 || reste ? [4, 2, 3] : [4, 2, 2];
  const k = !reste ? 0 : c > 7 ? 2 : 1;
  const disques = reste && n > 4 ? n - 2 : n;
  const auDessus = Math.max(0, disques - (c - l) * h + k);
  // Le rang juste au-dessus de l’affiche a k places de moins ; les suivants sont entiers.
  const plus = Math.max(0, Math.ceil((auDessus - (c - k)) / c));
  const premier = plus ? auDessus - (c - k) - (plus - 1) * c : auDessus;
  const centre = c - premier + 1;
  return { c, l, h, k, disques, rangs: h + plus + (auDessus ? 1 : 0), premier, depart: !auDessus ? 1 : k && !plus ? Math.max(1, Math.min(centre, c + l + 1 - 2 * premier)) : centre };
};
// adresse(club) : la page du club, ou rien ; titre : le nom de la liste, pour un lecteur d’écran ; dit(club) : ce que dit son disque.
export const etalDeLaCompetition = (matchs, prochain, { titre, adresse, dit = (club) => club.court, langue = 'fr', reste = '' }) => {
  const devant = [prochain.domicile, prochain.exterieur];
  const vus = new Set(devant.map((club) => club.cle));
  const autour = matchs.flatMap((m) => [m.domicile, m.exterieur]).filter((club) => !vus.has(club.cle) && vus.add(club.cle));
  const n = devant.length + autour.length;
  const { c, h, rangs, premier, depart } = rangerLesClubs(n, { reste: Boolean(reste) });
  const vers = (club, classe, dedans) => {
    const page = adresse(club);
    const contenu = `${dedans}<span class="visuellement-cache">${e(dit(club))}</span>`;
    return page ? `<a class="${classe}" href="${page}">${contenu}</a>` : `<span class="${classe}">${contenu}</span>`;
  };
  const jeton = (club, classe) => {
    // Un club dont l’appli ne connaît pas les couleurs : un carton nu, son nom imprimé, comme sur sa page.
    const dessin = insigne(club, { taille: TAILLES.liste, fond: 'light' }) || svg('jeton__nu', nomImprime(club.court));
    return `<li${classe ? ` class="${classe}"` : ''}>${vers(club, 'jeton', dessin)}</li>`;
  };
  const jetons = [
    ...(reste && n > 4 ? [] : devant.map((club, i) => jeton(club, `etal__${i ? 'b' : 'a'}`))),
    ...autour.map((club, i) => jeton(club, i === 0 && depart > 1 ? `d${depart}` : i === premier && premier > 0 ? 'd1' : '')),
  ];
  return `<div class="objet etal etal--c${c}${c === 4 ? ` etal--h${h}` : ''} etal--r${rangs}${reste ? ` etal--reste${rangs === h ? ' etal--ras' : ''}` : ''}"><div class="etal__table">
<ul class="etal__clubs" aria-label="${e(titre)}">
${jetons.join('\n')}
</ul>
<div class="etal__envoi j7 se-pose" aria-hidden="true">${afficheDuMatch(prochain, { niveau: 'span', jours: null, classe: 'belle--petite', langue })}</div>${reste ? `\n${reste}` : ''}
</div></div>`;
};

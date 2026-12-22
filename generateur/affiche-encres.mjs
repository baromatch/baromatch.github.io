// L’affiche d’un match, celle qu’on envoie : l’affiche de sa page (deux-encres.mjs, couchée comme sur un grand écran), bord à
// bord, en 1200 × 630. Dans une conversation, à 280 px de large, il en reste ce qui compte : deux couleurs, deux noms, une heure.
// Un disque par club, dans son encre ; la nuit où ils se croisent, avec l’heure et le jour ; les noms en réserve, aussi grands que
// leur place ; la seconde couleur de chaque club en trame. Tout tourne autour du centre : la trame monte chez celui qui reçoit et
// descend chez l’autre ; le logo est en bas du premier disque, les bars en haut du second. Un mot reste sur une seule encre ; seul
// un long nom déborde, dans la nuit. Les coins sont le carton nu.
// Les couleurs et leurs règles viennent toutes du module de la page. L’écart des deux disques ne suit pas les jours qui restent
// (il les suit sur la page) : cette image se referait chaque jour.
// Un seul SVG, à plat : le rendu (generateur/images/rendu.mjs) l’imprime sur la photo d’une feuille de carton, qui lui donne ses
// fibres ; il se pose aussi tel quel dans un autre dessin, une story par exemple (id : un nom à lui, s’ils sont plusieurs).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { CARTON, encresDuMatch, heureOuJour, motifDuMaillot, nuitDuMilieu, RESERVE, surimpression } from './deux-encres.mjs';
import { quandEnLettres } from './heure.mjs';
import { coupesPropres, lesPolices } from './polices.mjs';
import { capitale, echapper as e } from './texte.mjs';

const L = 1200;
const H = 630;
// En centièmes de la largeur, comme dans deux-encres.css (.belle--couchee) ; k : la nuit du milieu, à sept jours du match.
const U = L / 100;
const K = 0.23;
const RAYON = 34 * U;
const MILIEU = H / 2;
const [DX, DY] = [19 * U * (1 - K), 3 * U * (1 - K)];
const DISQUES = { a: [L / 2 - DX, MILIEU - DY], b: [L / 2 + DX, MILIEU + DY] };
// Les bords d’un disque à cette hauteur : [gauche, droite].
const bords = (cote, y) => { const [cx, cy] = DISQUES[cote]; const demi = Math.sqrt(Math.max(0, RAYON ** 2 - (y - cy) ** 2)); return [cx - demi, cx + demi]; };

const SERRE = -0.005; // l’espacement des lettres de l’affiche, comme sur la page
const SERRE_PETIT = -0.008;
const CAPITALE = 0.66;
const MARGE = 44;
const AIR = 34; // entre un nom et l’heure
const RETRAIT = 17; // entre un mot et le bord de son encre
const HEURE = 282;
const INTERLIGNE_HEURE = 0.741;
const H_DE_L_HEURE = { taille: 0.48, ecart: 0.026, hampe: 0.69 }; // en part de l’heure ; hampe : la hauteur du « h », pour une taille de 1
const JOUR = { max: 46, ecart: 30, pas: 1.02 };
const AU_DESSUS = 12; // l’heure et son jour, un peu plus haut que le milieu : la nuit se resserre en bas
const NOM_MAX = 232;
const NOM_LISIBLE = 112; // 28 px dans une conversation, à 300 px de large
const ENSEMBLE = 1.75; // le plus grand des deux noms, au plus, pour un petit de 1
const LOGO = { base: 576, capitale: 25 };
const BARS = { haut: 62, bas: 176, nombre: 96, suite: 42, ecart: 22, lisible: 32 };

const n = (v, chiffres = 1) => String(Number(v.toFixed(chiffres)));
const titre = () => lesPolices().titre;
// La largeur de l’encre d’une ligne : sans le blanc de sa première lettre.
const largeur = (texte, taille, serre = SERRE) => titre().largeur(texte, taille, serre * taille) - titre().blanc(texte, taille);
// Une ligne posée par la gauche de son encre.
const ecrire = (texte, x, base, taille, serre = SERRE) => `<text x="${n(x - titre().blanc(texte, taille))}" y="${n(base)}" font-size="${n(taille)}" letter-spacing="${n(serre * taille, 2)}">${e(texte)}</text>`;

// ---------- Les noms ----------

// Le nom d’un club se coupe entre deux mots, ou après un trait d’union (« Saint- / Étienne »), si ses lettres y gagnent
// vraiment ; jamais plus de deux lignes. Il tient sur son encre ; un nom qui y serait trop petit déborde dans la nuit, sans
// toucher l’heure.
const enDeux = (nom) => {
  const traits = nom.includes(' ') ? [] : [...nom.matchAll(/(?<=\p{L}{3})-(?=\p{L}{3})/gu)].map(({ index }) => [nom.slice(0, index + 1), nom.slice(index + 1)]);
  return [...coupesPropres(nom, 2), ...traits];
};
const disposerLeNom = (nom, { surSonEncre, jusquALHeure }) => enDeux(nom).reduce((mieux, lignes) => {
  const large = Math.max(...lignes.map((l) => largeur(l, 1)));
  const chezLui = surSonEncre / large;
  const taille = Math.min(NOM_MAX, chezLui >= 0.88 * NOM_LISIBLE ? chezLui : Math.min(NOM_LISIBLE, jusquALHeure / large));
  return !mieux || taille > mieux.taille * (lignes.length > mieux.lignes.length ? 1.2 : 1 / 1.2) ? { lignes, taille } : mieux;
}, null);
const DESCEND = /[gjpqyçQ,;&@()]/;
const ACCENT = /\p{Lu}\p{M}/u;

// ---------- Le milieu : l’heure, le jour ----------

// Le jour d’un match, sous son heure : « Dimanche 3 janvier » ; l’heure pas confirmée, le jour est déjà en grand : « Samedi »,
// « heure à confirmer ».
export const lignesDuJour = (match) => {
  const [jour, reste] = capitale(quandEnLettres(match.debut, match.heureConfirmee)).split(' · ');
  return match.heureConfirmee ? [jour] : [jour.split(' ')[0], reste];
};
// Les lignes du milieu, empilées dans la nuit. gros : l’heure (« 20 », « 45 »), le jour quand elle n’est pas confirmée (« 3 »,
// « janv. »), ou des mots (« Match », « reporté ») ; petit : ce qui se lit dessous, sur le même axe, aussi grand que la nuit le
// laisse à cette hauteur.
const disposerLeMilieu = (gros, petit) => {
  const nombre = (t) => /^\d+$/.test(t);
  const corps = gros.some(nombre) ? HEURE : Math.min(132, 330 / Math.max(...gros.map((t) => largeur(t, 1))));
  const lignes = [];
  let y = 0;
  gros.forEach((texte, i) => {
    const mois = corps === HEURE && !nombre(texte);
    const taille = mois ? 120 : corps;
    y += !i ? CAPITALE * taille : mois ? 22 + (CAPITALE + 0.08) * taille : (corps === HEURE ? INTERLIGNE_HEURE : 0.9) * taille;
    lignes.push({ texte, taille, base: y, gros: true });
  });
  petit.forEach((texte, i) => {
    y += i ? JOUR.pas * JOUR.max : JOUR.ecart + (gros.some((t) => DESCEND.test(t)) ? 14 : 0) + CAPITALE * JOUR.max;
    lignes.push({ texte, taille: JOUR.max, base: y });
  });
  return lignes.map((ligne) => {
    const base = ligne.base + MILIEU - AU_DESSUS - y / 2;
    if (ligne.gros) return { ...ligne, base };
    const demi = Math.min(L / 2 - bords('b', base + 6)[0], bords('a', base + 6)[1] - L / 2) - RETRAIT;
    return { ...ligne, base, taille: Math.min(ligne.taille, (2 * demi) / largeur(ligne.texte, 1, SERRE_PETIT)) };
  });
};

// ---------- La matière ----------

// Un nombre au hasard, toujours le même : les mêmes éclats à chaque passage.
const hasard = (graine) => () => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine / 2147483648; };
// Là où l’encre n’a pas pris : le carton nu, en petits éclats.
const eclats = () => {
  const h = hasard(630);
  const paquets = [['', 0.9], ['', 0.55], ['', 0.3]];
  for (let i = 0; i < 420; i += 1) {
    const [x, y, r, t, p] = [h() * L, h() * H, 0.5 + h() ** 3 * 2.3, h() * 2 * Math.PI, Math.floor(h() * 3)];
    const point = (angle, k) => `${n(x + Math.cos(t + angle) * r * k)} ${n(y + Math.sin(t + angle) * r * k * 0.8)}`;
    paquets[p][0] += `M${point(0, 1)}L${point(1.4, 0.7 + h() * 0.5)}L${point(2.9, 1)}L${point(4.4, 0.6 + h() * 0.6)}z`;
  }
  return paquets.map(([d, opacite]) => `<path d="${d}" fill="${CARTON}" fill-opacity="${opacite}"/>`).join('');
};

// La trame de la seconde couleur : des points sur une grille de travers, jamais un aplat. Elle grossit en s’éloignant du nom, et
// s’efface au bord du disque.
const PAS = 30;
const POINT = 9.1;
const BORD = 84;
const RAMPE = 190;
const trame = ([cx, cy], loinDuNom) => {
  let d = '';
  for (let j = 0; j * (PAS / 2) <= H + PAS; j += 1) {
    const y = j * (PAS / 2);
    for (let x = (j % 2) * (PAS / 2); x <= L; x += PAS) {
      const force = Math.min(1, loinDuNom(y) / RAMPE, (RAYON - Math.hypot(x - cx, y - cy)) / BORD);
      const r = force > 0 ? POINT * force ** 0.7 : 0;
      if (r > 1.4) d += `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`;
    }
  }
  return d;
};

// ---------- Le logo ----------

const DESSIN_DU_LOGO = readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'logo.svg'), 'utf8').trim();
// À une encre, sans ses dégradés ni ses reflets. Ses capitales font 132 unités, sa ligne de base est à 150, ses lettres
// commencent à 24.
const logo = (x, couleur, id) => {
  const echelle = LOGO.capitale / 132;
  return DESSIN_DU_LOGO.replace(/<svg viewBox="0 0 1122 220"[^>]*>/, `<svg x="${n(x - 24 * echelle)}" y="${n(LOGO.base - 150 * echelle)}" width="${n(1122 * echelle)}" height="${n(220 * echelle)}" viewBox="0 0 1122 220">`)
    .replace(/<linearGradient[\s\S]*?<\/linearGradient>/g, '').replace(/<path d="M22\.9[\s\S]*?\/>/, '').replace(/<circle cx="77"[^>]*\/>/, '')
    .replaceAll('url(#en-ambre)', couleur).replaceAll('url(#en-verre)', couleur).replaceAll('#F7F7F9', couleur).replaceAll('en-bol', `${id}-bol`);
};

// ---------- L’affiche ----------

// L’affiche d’un match, en un SVG : ses deux clubs, son heure, son jour. Ce qui peut s’y dire d’autre (partage.mjs) : milieu, deux
// mots à la place de l’heure (« Match », « reporté ») ; bars, leur nombre (« 2 bars ») et ce qui le suit, du plus long au plus
// court (« le diffusent à Lyon et Paris », « à Lyon et Paris ») : le premier qui reste lisible.
export const afficheAEncres = (match, { milieu = heureOuJour(match), jour = lignesDuJour(match), bars = null, id = 'aff' } = {}) => {
  const p = encresDuMatch(match.domicile, match.exterieur);
  const nuit = nuitDuMilieu(p);
  const surCarton = (c) => surimpression(c, CARTON);
  const T = titre();

  const lignes = disposerLeMilieu(milieu, jour);
  const poser = (l, serre) => ecrire(l.texte, (L - largeur(l.texte, l.taille, serre)) / 2, l.base, l.taille, serre);
  // L’heure : un cheveu de chaque encre à ses bords, comme deux passages qui ne tombent jamais pile.
  const grosses = lignes.filter((l) => l.gros).map((l) => poser(l, SERRE)).join('');
  // Et son « h », en haut à droite du premier nombre, comme sur la page (deux-encres.mjs) : deux nombres seuls se lisent comme un
  // score. Le haut de sa hampe est celui du nombre ; un peu plus petit que sur la page, il reste à 10 px au moins du bord de la nuit.
  const [premier, second] = lignes.filter((l) => l.gros);
  const signe = second && [premier, second].every((l) => /^\d+$/.test(l.texte)) ? ecrire('h', (L + largeur(premier.texte, premier.taille)) / 2 + H_DE_L_HEURE.ecart * premier.taille, premier.base - (CAPITALE - H_DE_L_HEURE.hampe * H_DE_L_HEURE.taille) * premier.taille, H_DE_L_HEURE.taille * premier.taille) : '';
  const heure = [[-2.6, 2, surCarton(p.a.encre)], [2.6, -2, surCarton(p.b.encre)], [0, 0, RESERVE]].map(([x, y, c]) => `<g fill="${c}"${x ? ` transform="translate(${x} ${y})"` : ''}>${grosses}${x ? '' : signe}</g>`).join('');
  const petites = lignes.filter((l) => !l.gros).map((l) => poser(l, SERRE_PETIT)).join('');

  // Les noms, de part et d’autre, à mi-hauteur.
  const demi = Math.max(...lignes.filter((l) => l.gros).map((l) => largeur(l.texte, l.taille))) / 2;
  const place = { surSonEncre: bords('b', DISQUES.b[1])[0] - RETRAIT - MARGE, jusquALHeure: L / 2 - demi - AIR - MARGE };
  const poses = [match.domicile, match.exterieur].map((club) => disposerLeNom(T.couvrir(club.court), place));
  const petit = Math.min(...poses.map((v) => v.taille));
  const [nomA, nomB] = poses.map(({ lignes: morceaux, taille: voulue }, i) => {
    const [premier, second] = morceaux;
    const interligne = !second ? 0 : ACCENT.test(second.normalize('NFD')) ? 0.95 : DESCEND.test(premier) ? 0.86 : 0.8;
    const large = Math.max(...morceaux.map((t) => largeur(t, 1)));
    // Sous les bars, un nom sur deux lignes leur laisse de l’air.
    const sousLesBars = i && bars ? (2 * (MILIEU - BARS.bas - 30)) / (CAPITALE + interligne) : Infinity;
    const ensemble = Math.min(voulue, petit * ENSEMBLE, sousLesBars);
    // Sur deux lignes, il est assez haut pour que le rond du disque le gagne : il rentre d’autant, sans bouger du côté de l’heure.
    const marge = Math.max(MARGE, bords('a', MILIEU + ((CAPITALE + interligne) * ensemble) / 2)[0] + 14);
    const taille = ensemble - (marge - MARGE) / large;
    const haut = MILIEU - ((CAPITALE + interligne) * taille) / 2;
    const bas = MILIEU + ((CAPITALE + interligne) * taille) / 2;
    const ecrit = morceaux.map((texte, j) => ecrire(texte, i ? L - marge - largeur(texte, taille) : marge, haut + (CAPITALE + j * interligne) * taille, taille)).join('');
    // Ce qu’il couvre, un accent et une lettre qui descend compris.
    return { ecrit, haut: haut - (ACCENT.test(premier.normalize('NFD')) ? 0.16 * taille : 0), bas: bas + (DESCEND.test(morceaux.at(-1)) ? 0.14 * taille : 0) };
  });

  // Les bars, en haut du disque des visiteurs : leur nombre, puis où, l’un sous l’autre au milieu de ce que la nuit en laisse.
  const [gauche, droite] = [bords('a', BARS.bas)[1] + RETRAIT, bords('b', BARS.haut)[1] - RETRAIT];
  const quiTient = (texte) => (droite - gauche) / largeur(texte, 1, SERRE_PETIT);
  const suite = bars && (bars.suites.find((t) => quiTient(t) >= BARS.lisible) ?? bars.suites.at(-1));
  let base = BARS.haut;
  const barsEcrits = (bars ? [[bars.nombre, BARS.nombre, 0], [suite, BARS.suite, BARS.ecart]] : []).map(([texte, max, ecart]) => {
    const taille = Math.min(max, quiTient(texte));
    base += ecart + CAPITALE * taille;
    return ecrire(texte, (gauche + droite - largeur(texte, taille, SERRE_PETIT)) / 2, base, taille, SERRE_PETIT);
  }).join('');

  const trames = { a: trame(DISQUES.a, (y) => nomA.haut - 24 - y), b: trame(DISQUES.b, (y) => y - nomB.bas - 24) };
  const disque = (cote) => `<circle cx="${n(DISQUES[cote][0])}" cy="${n(DISQUES[cote][1])}" r="${RAYON}"`;
  const motif = (cote) => (p[cote].seconde ? motifDuMaillot(p[cote].motif) : '');
  const encre = (cote) => `${disque(cote)} fill="${surCarton(p[cote].encre)}"/>${motif(cote) ? `<path d="${trames[cote]}" fill="${surCarton(p[cote].seconde)}" clip-path="url(#${id}-motif-${cote})"/>` : ''}`;
  const motifs = ['a', 'b'].filter(motif).map((cote) => `<clipPath id="${id}-motif-${cote}"><path transform="translate(${DISQUES[cote].map((v) => n(v)).join(' ')}) scale(${n(RAYON / 100, 2)})" d="${motif(cote)}"/></clipPath>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}" viewBox="0 0 ${L} ${H}">
<defs>${motifs}<clipPath id="${id}-a">${disque('a')}/></clipPath>
<radialGradient id="${id}-lampe" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(288 25) scale(1080 441)"><stop offset="0" stop-color="${RESERVE}" stop-opacity="0.24"/><stop offset="0.7" stop-color="${RESERVE}" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}-ombre" gradientUnits="userSpaceOnUse" x1="396" y1="-70" x2="804" y2="700"><stop offset="0.46" stop-color="${nuit}" stop-opacity="0"/><stop offset="1" stop-color="${nuit}" stop-opacity="0.26"/></linearGradient></defs>
<rect width="${L}" height="${H}" fill="${CARTON}"/>
${encre('a')}
${encre('b')}
${disque('b')} fill="${nuit}" clip-path="url(#${id}-a)"/>
${eclats()}
<rect width="${L}" height="${H}" fill="url(#${id}-lampe)"/>
<g font-family="${T.famille}">
${heure}
<rect width="${L}" height="${H}" fill="url(#${id}-ombre)"/>
<g fill="${RESERVE}">${nomA.ecrit}${nomB.ecrit}${petites}${barsEcrits}</g>
</g>
${logo(bords('a', LOGO.base)[0] + RETRAIT + 3, RESERVE, id)}
</svg>
`;
};

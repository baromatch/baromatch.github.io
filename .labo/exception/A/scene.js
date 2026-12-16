// Direction A « Entre. » : la scène 3D, écrite à la main en WebGL, sans bibliothèque ni fichier extérieur.
// Exemple : une rue de Paris à l'heure bleue, la vitrine d'un bar anonyme, puis sa salle ; deux clubs inventés, Alvène
// et Orvèle. Aucune boisson nulle part : des tables, des chaises, des lampes, un écran, des fans de dos.
// La caméra suit le défilement (la rue, la vitrine, la porte, la salle, ta table, le coup d'envoi). Le reste vit
// doucement (l'écran, les fans qui respirent) et s'arrête avec le bouton pause, hors de l'écran ou onglet caché.

const NL = 10; // lumières ponctuelles
const RAD = Math.PI / 180;
const C = (h, f = 1) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.pow(v / 255, 2.2) * f);
};
const melange = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Un hasard fixe : la scène est la même à chaque visite, et l'image fixe lui ressemble trait pour trait.
let graine = 7;
const hasard = () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; };

// ---------- Les couleurs ----------
const ALV = '#0F8B7E', ALV2 = '#FF7F66', ORV = '#3A3FA8', ORV2 = '#C6E45A';
const K = {
  pierre: C('#2A303C'), pierre2: C('#252A35'), corniche: C('#343C4A'), vitreNoire: C('#0A0E18'), fer: C('#08090C'),
  zinc: C('#262D3B'), devanture: C('#142320'), cadre: C('#0B1513'), bandeau: C('#182A26'), trottoir: C('#2A2E36'),
  trottoir2: C('#282C34'), chaussee: C('#111318'), bordure: C('#4A4F59'), store: C('#1A2847'), store2: C('#22335A'),
  plancher: C('#33251B'), plancher2: C('#2E2118'), lambris: C('#311B16'), mur: C('#211B1B'), plafond: C('#0F0E11'),
  table: C('#36261B'), metal: C('#1B1B20'), chaise: C('#33291F'), banquette: C('#3A1E1C'), tete: C('#1E1816'),
  ecranCadre: C('#0A0A0D'), abat: C('#24242A'), voisin: C('#1E222B'), rideau: C('#22262E'), rideau2: C('#1B1E25'),
  porte: C('#101A18'), habits: ['#1C2029', '#241F26', '#1B2128', '#261F1D', '#1F2421', '#26262C', '#1D1D24'].map((h) => C(h)),
};

// ---------- La géométrie, construite une fois ----------
const G = []; // éclairée : position, normale, couleur, matière (10 nombres par sommet)
const pv = (p, n, k, m) => G.push(p[0], p[1], p[2], n[0], n[1], n[2], k[0], k[1], k[2], m);
const face = (a, b, c, d, n, k, m = 0) => { pv(a, n, k, m); pv(b, n, k, m); pv(c, n, k, m); pv(a, n, k, m); pv(c, n, k, m); pv(d, n, k, m); };
// Une boîte : centre, demi-tailles, couleur, matière, rotation autour de la verticale ; « sauf » retire des faces.
function boite(x, y, z, a, b, d, k, m = 0, ry = 0, sauf = '') {
  const co = Math.cos(ry), si = Math.sin(ry);
  const P = (u, v, w) => [x + u * co + w * si, y + v, z - u * si + w * co];
  const N = (u, v, w) => [u * co + w * si, v, -u * si + w * co];
  if (!sauf.includes('d')) face(P(a, -b, d), P(a, -b, -d), P(a, b, -d), P(a, b, d), N(1, 0, 0), k, m);
  if (!sauf.includes('g')) face(P(-a, -b, -d), P(-a, -b, d), P(-a, b, d), P(-a, b, -d), N(-1, 0, 0), k, m);
  if (!sauf.includes('h')) face(P(-a, b, d), P(a, b, d), P(a, b, -d), P(-a, b, -d), N(0, 1, 0), k, m);
  if (!sauf.includes('b')) face(P(-a, -b, -d), P(a, -b, -d), P(a, -b, d), P(-a, -b, d), N(0, -1, 0), k, m);
  if (!sauf.includes('v')) face(P(-a, -b, d), P(a, -b, d), P(a, b, d), P(-a, b, d), N(0, 0, 1), k, m);
  if (!sauf.includes('a')) face(P(a, -b, -d), P(-a, -b, -d), P(-a, b, -d), P(a, b, -d), N(0, 0, -1), k, m);
}
// Une nappe découpée finement : la lumière y dessine ses flaques (elle se calcule à chaque sommet).
function nappe(o, u, v, nu, nv, n, kf, m = 0) {
  const P = (s, t) => [o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    face(P(i / nu, j / nv), P((i + 1) / nu, j / nv), P((i + 1) / nu, (j + 1) / nv), P(i / nu, (j + 1) / nv), n, kf(i, j), m);
  }
}
// Un tour (surface de révolution) : profil [rayon, hauteur] du bas vers le haut ; « large » élargit les épaules.
function tour(pr, seg, x, y, z, k, m = 0, large = () => 1, ry = 0) {
  const nr = pr.map((q, i) => {
    const a = pr[Math.max(0, i - 1)], b = pr[Math.min(pr.length - 1, i + 1)];
    const dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1;
    return [dh / l, -dr / l];
  });
  const co = Math.cos(ry), si = Math.sin(ry);
  const S = (j, s) => {
    const t = (s / seg) * Math.PI * 2, [r, h] = pr[j], e = large(h);
    const lx = r * Math.cos(t) * e, lz = r * Math.sin(t);
    let nx = (nr[j][0] * Math.cos(t)) / e, ny = nr[j][1], nz = nr[j][0] * Math.sin(t);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    return [[x + lx * co + lz * si, y + h, z - lx * si + lz * co], [nx * co + nz * si, ny, -nx * si + nz * co]];
  };
  const kk = typeof k === 'function' ? k : () => k;
  for (let j = 0; j < pr.length - 1; j++) for (let s = 0; s < seg; s++) {
    const a = S(j, s), b = S(j, s + 1), c = S(j + 1, s + 1), d = S(j + 1, s), col = kk(j, s);
    pv(a[0], a[1], col, m); pv(b[0], b[1], col, m); pv(c[0], c[1], col, m);
    pv(a[0], a[1], col, m); pv(c[0], c[1], col, m); pv(d[0], d[1], col, m);
  }
}

// Les halos (lumière vue) et leurs reflets sur le trottoir mouillé : centre, coin, couleur, taille, groupe.
const H = [], R = [];
const halo = (liste, p, k, sx, sy, g = 0) => {
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) liste.push(p[0], p[1], p[2], u, v, k[0], k[1], k[2], sx, sy, g);
};
const lueur = (p, k, s, g = 0, reflet = 0) => {
  halo(H, p, k, s, s, g);
  if (reflet) halo(R, [p[0], -p[1], p[2]], k.map((v) => v * reflet), s * 0.7, s * 2.6, g);
};
// Les cônes de lumière sous les lampes : position, normale, force, couleur, groupe.
const V = [];
const O = []; // ombres douces sous les tables et les fans : position et coordonnées de texture
const ombre = (x, z, r) => O.push(...quadTex([x - r, 0.004, z + r], [x + r, 0.004, z + r], [x + r, 0.004, z - r], [x - r, 0.004, z - r]));
function cone(x, y, z, r0, r1, h, k, f, g = 0) {
  const seg = 18;
  for (let s = 0; s < seg; s++) {
    const t0 = (s / seg) * Math.PI * 2, t1 = ((s + 1) / seg) * Math.PI * 2;
    const pt = (t, r, yy) => [x + Math.cos(t) * r, yy, z + Math.sin(t) * r];
    const nm = (t) => [Math.cos(t), (r1 - r0) / h, Math.sin(t)];
    const a = [pt(t0, r0, y), nm(t0), f], b = [pt(t1, r0, y), nm(t1), f], c = [pt(t1, r1, y - h), nm(t1), 0], d = [pt(t0, r1, y - h), nm(t0), 0];
    for (const q of [a, b, c, a, c, d]) V.push(...q[0], ...q[1], q[2], k[0], k[1], k[2], g);
  }
}

// ---------- Le décor ----------
function rue() {
  // Le trottoir (dalles mouillées), la bordure, la chaussée.
  nappe([-16, 0, 3.4], [32, 0, 0], [0, 0, -3.4], 64, 8, [0, 1, 0], (i, j) => ((i + j) % 2 ? K.trottoir : K.trottoir2));
  boite(0, 0.07, 3.48, 16, 0.07, 0.09, K.bordure);
  nappe([-16, 0, 16], [32, 0, 0], [0, 0, -12.4], 28, 12, [0, 1, 0], () => K.chaussee);
  // La façade de pierre au-dessus du bar, ses fenêtres, son balcon filant, ses corniches.
  nappe([-8, 3.6, 0], [15, 0, 0], [0, 11.4, 0], 30, 22, [0, 0, 1], (i, j) => (j % 6 === 0 ? K.pierre2 : K.pierre));
  const allumees = new Set(['1,0', '4,1', '2,2', '5,0']);
  for (let e = 0; e < 3; e++) {
    const y0 = 4.45 + e * 3.05;
    boite(-0.5, y0 - 0.48, 0.1, 7.6, 0.08, 0.12, K.corniche);
    for (let f = 0; f < 6; f++) {
      const x = -6.2 + f * 2.35;
      const lit = allumees.has(`${f},${e}`);
      boite(x, y0 + 0.95, 0.02, 0.56, 1.02, 0.03, lit ? C('#7A5532') : K.vitreNoire, lit ? 1 : 0);
      boite(x, y0 + 0.95, 0.06, 0.03, 1.02, 0.02, K.fer);
      boite(x, y0 - 0.08, 0.14, 0.62, 0.05, 0.1, K.corniche);
    }
  }
  // Le balcon filant du premier étage : la dalle, la main courante, les barreaux.
  boite(-0.5, 4.38, 0.32, 7.6, 0.06, 0.32, K.corniche);
  boite(-0.5, 5.32, 0.6, 7.6, 0.025, 0.025, K.fer);
  boite(-0.5, 4.55, 0.6, 7.6, 0.02, 0.02, K.fer);
  for (let b = 0; b < 38; b++) boite(-8 + b * 0.405, 4.92, 0.6, 0.012, 0.4, 0.012, K.fer, 0, 0, 'hb');
  // Le toit de zinc et ses cheminées, découpés sur le ciel.
  face([-8, 15, 0], [7, 15, 0], [7, 17.2, -2.6], [-8, 17.2, -2.6], [0, 0.76, 0.65], K.zinc);
  for (const x of [-6.4, -1.8, 3.6]) boite(x, 17.6, -2.4, 0.5, 0.7, 0.3, K.pierre2);
  // Les voisins : à gauche un rideau de fer baissé, à droite une porte cochère.
  nappe([-16, 0, 0.25], [8, 0, 0], [0, 17, 0], 8, 17, [0, 0, 1], (i, j) => (j < 3 ? (j % 2 ? K.rideau : K.rideau2) : K.voisin));
  nappe([7, 0, 0.18], [9, 0, 0], [0, 16, 0], 9, 16, [0, 0, 1], (i, j) => (i > 1 && i < 4 && j < 4 ? K.porte : K.voisin));
  nappe([-8, 0, 0.04], [3.6, 0, 0], [0, 3.6, 0], 8, 8, [0, 0, 1], () => K.pierre2);
  nappe([3.1, 0, 0.04], [3.9, 0, 0], [0, 3.6, 0], 8, 8, [0, 0, 1], () => K.pierre2);
  boite(-6.2, 1.35, 0.08, 0.72, 1.35, 0.05, K.porte);
  boite(-6.2, 2.78, 0.1, 0.8, 0.07, 0.07, K.corniche);
  boite(5.0, 1.6, 0.06, 0.7, 1.0, 0.03, K.vitreNoire);
  // Le ciel de l'heure bleue, derrière les toits.
  face([-40, 12, -20], [40, 12, -20], [40, 40, -20], [-40, 40, -20], [0, 0, 1], C('#1D3263'), 1);
  // Le réverbère.
  tour([[0.09, 0], [0.06, 0.3], [0.05, 4.0], [0.0, 4.05]], 8, -8.4, 0, 3.0, K.fer);
  boite(-8.4, 4.32, 3.0, 0.17, 0.26, 0.17, C('#FFE3B8', 0.9), 1);
  boite(-8.4, 4.62, 3.0, 0.24, 0.05, 0.24, K.fer);
  lueur([-8.4, 4.32, 3.0], C('#FFD9A6', 1.1), 1.4, 0, 0.55);
  lueur([-8.4, 4.32, 3.0], C('#FFC98A', 0.35), 4.2, 0, 0.4);
}

function devanture() {
  // Le bar occupe la façade de x −4,4 à 3,1 ; vitrine à gauche, porte ouverte à droite.
  boite(-4.18, 1.43, 0.08, 0.22, 1.43, 0.14, K.devanture);
  boite(2.93, 1.43, 0.08, 0.17, 1.43, 0.14, K.devanture);
  boite(0.98, 1.43, 0.08, 0.22, 1.43, 0.14, K.devanture);
  boite(-1.6, 0.33, 0.09, 2.36, 0.33, 0.13, K.devanture);
  boite(-1.6, 0.68, 0.17, 2.4, 0.03, 0.08, K.cadre);
  boite(-1.65, 3.22, 0.2, 2.8, 0.38, 0.22, K.bandeau);
  boite(-1.65, 2.86, 0.2, 2.8, 0.03, 0.24, K.cadre);
  for (const x of [-2.4, -0.85]) boite(x, 1.76, 0.03, 0.025, 1.08, 0.025, K.cadre);
  boite(-1.6, 2.33, 0.03, 2.36, 0.025, 0.025, K.cadre);
  // Trois lampes col-de-cygne éclairent le bandeau (sans nom : le bar reste anonyme).
  for (const x of [-3.4, -1.65, 0.1]) {
    boite(x, 3.72, 0.55, 0.06, 0.03, 0.1, K.fer);
    boite(x, 3.66, 0.62, 0.07, 0.035, 0.07, C('#FFE6C4', 0.8), 1);
    lueur([x, 3.62, 0.64], C('#FFD9A6', 0.55), 0.35, 0);
  }
  // Le store replié en biais au-dessus de la vitrine, à rayures de nuit.
  nappe([-4.0, 2.84, 0.42], [4.8, 0, 0], [0, -0.32, 0.72], 16, 2, [0, 0.91, 0.41], (i) => (i % 2 ? K.store : K.store2));
  boite(-1.6, 2.47, 1.14, 2.4, 0.07, 0.012, K.store);
  // La porte, ouverte vers l'intérieur, et le seuil.
  boite(2.49, 1.4, -0.705, 0.75, 1.38, 0.03, K.porte, 0, -1.22);
  boite(1.97, 0.03, 0.1, 0.78, 0.03, 0.16, K.bordure);
  boite(1.97, 2.84, 0.06, 0.78, 0.04, 0.08, K.cadre);
}

function salle() {
  const x0 = -4.4, x1 = 3.1, z0 = -10, h = 3.2;
  nappe([x0, 0, 0], [x1 - x0, 0, 0], [0, 0, z0], 26, 36, [0, 1, 0], (i, j) => (j % 2 ? K.plancher : K.plancher2));
  const paroi = (j, n) => (j < n ? K.lambris : K.mur);
  nappe([x0, 0, z0], [x1 - x0, 0, 0], [0, h, 0], 26, 12, [0, 0, 1], (i, j) => paroi(j, 4));
  nappe([x0, 0, 0], [0, 0, z0], [0, h, 0], 36, 12, [1, 0, 0], (i, j) => paroi(j, 4));
  nappe([x1, 0, z0], [0, 0, -z0], [0, h, 0], 36, 12, [-1, 0, 0], (i, j) => paroi(j, 4));
  nappe([x0, h, 0], [x1 - x0, 0, 0], [0, 0, z0], 12, 16, [0, -1, 0], () => K.plafond);
  // Le mur de façade vu du dedans, au-dessus de la vitrine.
  face([x0, 2.88, -0.06], [x1, 2.88, -0.06], [x1, h, -0.06], [x0, h, -0.06], [0, 0, -1], K.mur);
  // L'écran du fond et son cadre.
  boite(-0.6, 1.95, -9.93, 1.72, 1.0, 0.05, K.ecranCadre);
  // La banquette le long du mur gauche.
  boite(-4.12, 0.24, -5.6, 0.28, 0.24, 3.6, K.banquette);
  boite(-4.34, 0.75, -5.6, 0.07, 0.3, 3.6, K.banquette);
  // Les appliques des murs.
  for (const z of [-2.2, -5.2, -8.2]) {
    for (const [x, n] of [[x0 + 0.05, 1], [x1 - 0.05, -1]]) {
      boite(x + n * 0.06, 2.15, z, 0.06, 0.11, 0.09, C('#FFE2B8', 0.75), 1);
      lueur([x + n * 0.14, 2.15, z], C('#FFCF94', 0.5), 0.55, 0);
    }
  }
}

// Une table de bistrot ronde, ses chaises, ses fans (de dos, face à l'écran) ; la tienne est vide.
function table(x, z, fans, tienne = false) {
  tour([[0.2, 0], [0.2, 0.025], [0.035, 0.04], [0.03, 0.72], [0.36, 0.72], [0.36, 0.75], [0, 0.755]], 28, x, 0, z, (j) => (j >= 4 ? K.table : K.metal));
  ombre(x, z, 0.62);
  // La lampe suspendue au-dessus de la table.
  const m = tienne ? 3 : 1;
  boite(x, 2.95, z, 0.006, 0.25, 0.006, K.fer);
  tour([[0.24, 0], [0.2, 0.06], [0.07, 0.2], [0.02, 0.24]], 14, x, 2.46, z, K.abat);
  tour([[0.22, 0.012], [0.0, 0.11]], 12, x, 2.46, z, C('#FFE7C4', tienne ? 1 : 0.95), m);
  lueur([x, 2.47, z], C('#FFD8A0', 0.8), 0.42, tienne ? 2 : 0);
  lueur([x, 2.4, z], C('#FFC98A', 0.22), 1.25, tienne ? 2 : 0);
  cone(x, 2.45, z, 0.22, 0.62, 1.68, C('#FFD9A6'), tienne ? 0.06 : 0.045, tienne ? 2 : 0);
  if (tienne) {
    // Ta chaise, tirée vers toi : la place qui t'attend.
    chaise(x - 0.12, z + 0.62, 0.42);
    return;
  }
  fans.forEach((d) => fan(x + d, z + 0.58, hasard()));
}
function chaise(x, z, ry = 0) {
  ombre(x, z, 0.34);
  boite(x, 0.45, z, 0.21, 0.025, 0.21, K.chaise, 0, ry);
  boite(x, 0.22, z, 0.02, 0.22, 0.02, K.metal, 0, ry);
  const co = Math.cos(ry), si = Math.sin(ry);
  boite(x + 0.2 * si, 0.72, z + 0.2 * co, 0.2, 0.17, 0.02, K.chaise, 0, ry);
}
// Un fan assis, de dos : un buste tourné (épaules élargies), parfois une écharpe aux couleurs de son club, une casquette.
function fan(x, z, a) {
  tour([[0.17, 0.43], [0.17, 0.465], [0.03, 0.47], [0.025, 0.02], [0.13, 0.01], [0.13, 0]].reverse(), 12, x, 0, z + 0.04, K.metal);
  ombre(x, z + 0.04, 0.34);
  const habit = K.habits[Math.floor(a * K.habits.length)];
  const ph = 2 + Math.min(0.9, a);
  const pr = [[0.15, 0], [0.19, 0.16], [0.2, 0.34], [0.17, 0.43], [0.1, 0.48], [0.055, 0.52], [0.065, 0.56], [0.095, 0.62], [0.105, 0.7], [0.09, 0.77], [0.05, 0.81], [0, 0.825]];
  const ry = (hasard() - 0.5) * 0.5;
  tour(pr, 14, x, 0.47, z, (j) => (j >= 6 ? K.tete : habit), ph, (h) => (h < 0.5 ? 1.55 : 1), ry);
  const club = a < 0.5;
  if (a < 0.22 || a > 0.72) {
    // L'écharpe : un anneau aux rayures de son club (Alvène sarcelle et corail, Orvèle indigo et anis).
    const k1 = C(club ? ALV : ORV), k2 = C(club ? ALV2 : ORV2);
    tour([[0.075, 0], [0.11, 0.015], [0.115, 0.045], [0.08, 0.06]], 16, x, 0.47 + 0.47, z, (j, s) => (s % 4 < 2 ? k1 : k2), ph, () => 1.35, ry);
  }
  if (a > 0.36 && a < 0.5) tour([[0.11, 0], [0.105, 0.04], [0.06, 0.09], [0, 0.1]], 12, x, 0.47 + 0.74, z, C(club ? ALV : ORV), ph);
}
// Un fan debout, au fond, contre le mur.
function debout(x, z, a) {
  const habit = K.habits[Math.floor(a * K.habits.length)];
  tour([[0.09, 0], [0.1, 0.8], [0.17, 0.95], [0.2, 1.25], [0.19, 1.4], [0.11, 1.47], [0.055, 1.5], [0.065, 1.54], [0.095, 1.6], [0.105, 1.68], [0.09, 1.75], [0.05, 1.79], [0, 1.8]], 12, x, 0, z, (j) => (j >= 7 ? K.tete : habit), 2 + Math.min(0.9, a), (h) => (h > 0.85 && h < 1.48 ? 1.5 : 1.3));
}

function construire() {
  rue();
  devanture();
  salle();
  table(-2.9, -3.6, [], true);
  table(-0.4, -3.7, [-0.33, 0.33]);
  table(2.0, -3.5, [-0.3, 0.34]);
  table(-3.0, -5.8, [-0.3, 0.32]);
  table(-0.7, -5.7, [-0.34, 0.3]);
  table(1.7, -5.9, [-0.33, 0.33]);
  table(-2.5, -7.8, [-0.3, 0.33]);
  table(0.1, -7.7, [-0.33, 0.3]);
  table(2.3, -7.9, [-0.3, 0.32]);
  debout(2.75, -8.9, hasard());
  debout(2.5, -9.3, hasard());
  debout(-3.95, -9.2, hasard());
  // Le halo de l'écran, et la lumière de la vitrine qui déborde sur le trottoir.
  lueur([-0.6, 1.95, -9.6], C('#9FB4E8', 0.32), 2.6, 1);
  lueur([-1.6, 1.7, 0.4], C('#FFC98A', 0.18), 3.0, 0, 0.95);
  lueur([-1.6, 1.2, 0.3], C('#FFD3A0', 0.1), 1.6, 0, 1.2);
  lueur([1.95, 1.4, 0.2], C('#FFC98A', 0.12), 1.8, 0, 0.45);
}

// ---------- Les images de l'écran et du sous-bock (dessinées dans la page, avec sa police) ----------
const POLICE = '"Bricolage Grotesque", "Bricolage repli", sans-serif';
function disque(x, c, cx, cy, r, k1, k2, motif) {
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip();
  x.fillStyle = k1; x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  x.fillStyle = k2;
  for (let i = -3; i <= 3; i += 2) {
    if (motif === 'rayures') x.fillRect(cx + i * r * 0.28 - r * 0.07, cy - r, r * 0.14 * 2, 2 * r);
    else x.fillRect(cx - r, cy + i * r * 0.28 - r * 0.07, 2 * r, r * 0.14 * 2);
  }
  x.restore();
  x.lineWidth = r * 0.12; x.strokeStyle = '#E9DFC8'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
}
function ecranAvant() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288;
  const x = c.getContext('2d');
  let g = x.createLinearGradient(0, 0, 256, 288); g.addColorStop(0, '#13A493'); g.addColorStop(1, '#0A564F');
  x.fillStyle = g; x.fillRect(0, 0, 256, 288);
  g = x.createLinearGradient(256, 0, 512, 288); g.addColorStop(0, '#4A50C4'); g.addColorStop(1, '#23276A');
  x.fillStyle = g; x.fillRect(256, 0, 256, 288);
  disque(x, c, 116, 118, 52, ALV, ALV2, 'rayures');
  disque(x, c, 396, 118, 52, ORV, ORV2, 'cerceaux');
  x.fillStyle = '#F7F7F9'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = `800 30px ${POLICE}`; x.fillText('ALV', 116, 206); x.fillText('ORV', 396, 206);
  x.font = `800 58px ${POLICE}`; x.fillText('21:00', 256, 138);
  x.font = `700 15px ${POLICE}`; x.fillText('COUPE DES FAUBOURGS', 256, 40);
  x.font = `800 26px ${POLICE}`; x.fillText('Alvène – Orvèle', 256, 258);
  return c;
}
function ecranMatch() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288;
  const x = c.getContext('2d');
  x.fillStyle = '#0E2A18'; x.fillRect(0, 0, 512, 288);
  // La pelouse en légère perspective, ses bandes de tonte, ses lignes.
  const T = (u, v) => [256 + (u - 0.5) * (380 + 140 * v), 34 + v * 236];
  for (let b = 0; b < 10; b++) {
    const [a0x, a0y] = T(0, b / 10), [a1x] = T(1, b / 10), [b0x, b0y] = T(0, (b + 1) / 10), [b1x] = T(1, (b + 1) / 10);
    x.fillStyle = b % 2 ? '#2F7D45' : '#28703D';
    x.beginPath(); x.moveTo(a0x, a0y); x.lineTo(a1x, a0y); x.lineTo(b1x, b0y); x.lineTo(b0x, b0y); x.fill();
  }
  x.strokeStyle = 'rgba(247,247,249,0.85)'; x.lineWidth = 2.4;
  const L = (p) => { x.beginPath(); p.forEach(([u, v], i) => { const [px, py] = T(u, v); i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke(); };
  L([[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]); L([[0.5, 0], [0.5, 1]]);
  L([[0, 0.25], [0.14, 0.25], [0.14, 0.75], [0, 0.75]]); L([[1, 0.25], [0.86, 0.25], [0.86, 0.75], [1, 0.75]]);
  const [cx, cy] = T(0.5, 0.5); x.beginPath(); x.ellipse(cx, cy, 44, 30, 0, 0, Math.PI * 2); x.stroke();
  // Vingt-deux joueurs, points aux couleurs des deux clubs ; le ballon au rond central.
  const places = [[0.06, 0.5], [0.2, 0.2], [0.2, 0.4], [0.2, 0.6], [0.2, 0.8], [0.34, 0.3], [0.34, 0.5], [0.34, 0.7], [0.46, 0.22], [0.47, 0.5], [0.46, 0.78]];
  for (const [u, v] of places) {
    let [px, py] = T(u, v); x.fillStyle = ALV2; x.beginPath(); x.arc(px, py, 5.5, 0, 7); x.fill();
    [px, py] = T(1 - u, 1 - v); x.fillStyle = ORV2; x.beginPath(); x.arc(px, py, 5.5, 0, 7); x.fill();
  }
  x.fillStyle = '#F7F7F9'; x.beginPath(); x.arc(cx + 6, cy, 3.5, 0, 7); x.fill();
  return c;
}
function sousBock(garde) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  if (garde) {
    x.fillStyle = ALV; x.beginPath(); x.arc(128, 128, 124, Math.PI / 2, Math.PI * 1.5); x.fill();
    x.fillStyle = ORV; x.beginPath(); x.arc(128, 128, 124, -Math.PI / 2, Math.PI / 2); x.fill();
  } else { x.fillStyle = '#D2C5A8'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill(); }
  x.fillStyle = '#E9DFC8'; x.beginPath(); x.arc(128, 128, 110, 0, 7); x.fill();
  x.strokeStyle = '#D2C5A8'; x.lineWidth = 3; x.beginPath(); x.arc(128, 128, 102, 0, 7); x.stroke();
  x.textAlign = 'center';
  x.fillStyle = '#9C5300'; x.font = `700 17px ${POLICE}`; x.fillText('N°01', 128, 92);
  x.fillStyle = '#14151F'; x.font = `800 ${garde ? 25 : 22}px ${POLICE}`;
  x.fillText(garde ? 'Alvène – Orvèle' : 'Ce soir', 128, 134);
  x.font = `600 16px ${POLICE}`; x.fillStyle = 'rgba(20,21,31,0.72)';
  x.fillText(garde ? 'ce soir · 21:00' : 'ta place', 128, 162);
  if (!garde) { x.setLineDash([10, 9]); x.strokeStyle = 'rgba(20,21,31,0.4)'; x.lineWidth = 3; x.beginPath(); x.arc(128, 128, 90, 0, 7); x.stroke(); }
  return c;
}

// ---------- WebGL ----------
const VS_ECLAIRE = `attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute float aM;
uniform mat4 uVP;uniform vec3 uE;uniform vec3 uLP[${NL}];uniform vec3 uLC[${NL}];uniform float uLK[${NL}];
uniform vec3 uCiel;uniform vec3 uSol;uniform vec3 uRim;uniform vec3 uPlace;uniform float uBrume;uniform float uT;
varying vec3 vC;varying float vB;
void main(){float m=floor(aM+0.01);vec3 p=aP;
if(m>1.5&&m<2.5)p.y+=sin(uT*1.15+fract(aM)*19.0)*0.007*max(p.y-0.45,0.0);
vec3 n=normalize(aN);vec3 c=aC;vec3 col;
if(m>0.5&&m<1.5)col=c;else if(m>2.5)col=c*uPlace;else{
col=c*mix(uSol,uCiel,n.y*0.5+0.5);
for(int i=0;i<${NL};i++){vec3 d=uLP[i]-p;float r2=dot(d,d);col+=c*uLC[i]*(max(dot(n,d),0.0)*inversesqrt(r2)/(1.0+uLK[i]*r2));}
if(n.y<0.7)col*=mix(0.45,1.0,smoothstep(0.0,0.8,p.y));
if(m>1.5){float f=1.0-max(dot(n,normalize(uE-p)),0.0);col+=uRim*f*f*f;}}
vC=col;vB=1.0-exp(-uBrume*distance(uE,p));gl_Position=uVP*vec4(p,1.0);}`;
const FS_ECLAIRE = `precision mediump float;varying vec3 vC;varying float vB;uniform vec3 uBrumeC;uniform float uExpo;uniform float uGrain;
void main(){vec3 c=mix(vC,uBrumeC,vB)*uExpo;c=clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14),0.0,1.0);c=sqrt(c);
c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))-0.5)*uGrain;gl_FragColor=vec4(c,1.0);}`;
const VS_HALO = `attribute vec3 aP;attribute vec2 aO;attribute vec3 aC;attribute vec2 aS;attribute float aG;
uniform mat4 uVP;uniform vec3 uR;uniform vec3 uU;uniform float uGain[4];uniform vec3 uPlace;varying vec2 vO;varying vec3 vC;
void main(){vO=aO;int g=int(aG+0.5);vC=aC*uGain[g];if(g==2)vC=uPlace*aC.g*uGain[2];
gl_Position=uVP*vec4(aP+uR*(aO.x*aS.x)+uU*(aO.y*aS.y),1.0);}`;
const FS_HALO = `precision mediump float;varying vec2 vO;varying vec3 vC;
void main(){float d=dot(vO,vO);float a=max(1.0-d,0.0);a=a*a*(0.3+0.7*exp(-d*7.0));gl_FragColor=vec4(vC*a,1.0);}`;
const VS_CONE = `attribute vec3 aP;attribute vec3 aN;attribute float aA;attribute vec3 aC;attribute float aG;
uniform mat4 uVP;uniform vec3 uE;uniform float uGain[4];uniform vec3 uPlace;varying vec3 vC;
void main(){float e=abs(dot(normalize(aN),normalize(uE-aP)));int g=int(aG+0.5);vec3 c=g==2?uPlace:aC;
vC=c*aA*e*e*uGain[g];gl_Position=uVP*vec4(aP,1.0);}`;
const FS_CONE = `precision mediump float;varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.0);}`;
const VS_TEX = `attribute vec3 aP;attribute vec2 aU;uniform mat4 uVP;varying vec2 vU;void main(){vU=aU;gl_Position=uVP*vec4(aP,1.0);}`;
const FS_TEX = `precision mediump float;varying vec2 vU;uniform sampler2D uTex;uniform vec3 uK;uniform float uA;
void main(){vec4 t=texture2D(uTex,vU);gl_FragColor=vec4(t.rgb*uK,t.a*uA);}`;

function programme(gl, vs, fs, attributs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  attributs.forEach(([nom], i) => gl.bindAttribLocation(p, i, nom));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const nom = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[nom] = gl.getUniformLocation(p, nom); }
  return { p, u, attributs };
}
// Un tampon et la façon de le lire : [nom, nombre de valeurs] ; chaque valeur occupe 4 octets.
function tampon(gl, donnees) {
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(donnees), gl.STATIC_DRAW);
  return b;
}
function lier(gl, prog, b) {
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  const pas = prog.attributs.reduce((s, [, n]) => s + n, 0) * 4;
  let decalage = 0;
  for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i);
  prog.attributs.forEach(([, n], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, pas, decalage); decalage += n * 4; });
  return pas;
}
function texture(gl, source) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
const quadTex = (a, b, c, d) => [...a, 0, 1, ...b, 1, 1, ...c, 1, 0, ...a, 0, 1, ...c, 1, 0, ...d, 0, 0];

// ---------- La caméra ----------
const sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unite = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function vue(e, c) {
  const z = unite(sous(e, c)), x = unite(croix([0, 1, 0], z)), y = croix(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -scal(x, e), -scal(y, e), -scal(z, e), 1];
}
function perspective(fy, a, n, f) {
  const t = 1 / Math.tan(fy / 2), nf = 1 / (n - f);
  return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0];
}
function produit(a, b) {
  const o = new Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; }
  return o;
}
// Le chemin : [avancée, œil, visée, ouverture verticale en degrés], pour un écran en hauteur et un écran en largeur.
// a0 : la proportion de l'image fixe ; l'ouverture suit « object-fit: cover » pour que la scène tombe sur l'image.
const CHEMINS = {
  hauteur: { a0: 780 / 1688, k: [
    [0, [-0.25, 1.5, 7.3], [-0.95, 1.5, 0], 66, 0, -0.34],
    [0.2, [-0.4, 1.55, 5.4], [-1.0, 1.6, -5], 60, 0, -0.12],
    [0.38, [1.95, 1.58, 1.9], [1.2, 1.6, -6], 62, 0, 0],
    [0.55, [1.5, 1.6, -1.3], [-0.4, 1.55, -9.5], 62, 0, 0],
    [0.72, [-1.4, 1.45, -1.9], [-1.6, 1.25, -8], 60, 0, 0],
    [0.86, [-2.62, 1.36, -2.45], [-2.6, 0.62, -4.4], 56, 0, 0],
    [1, [-2.7, 1.25, -2.5], [-1.0, 1.7, -9.9], 56, 0, 0]] },
  largeur: { a0: 1.6, k: [
    // Le départ un peu à gauche : le montant de la vitrine tombe à droite du texte de l'écran, jamais sur « 21:00 ».
    [0, [-1.5, 1.55, 9.8], [-1.5, 1.55, 0], 44, 0.46, -0.16],
    [0.2, [-1.2, 1.6, 6.0], [-1.0, 1.65, -5], 46, 0.2, -0.05],
    [0.38, [1.95, 1.6, 2.2], [1.1, 1.6, -6], 50, 0, 0],
    [0.55, [1.6, 1.62, -1.2], [-0.5, 1.55, -9.5], 52, 0, 0],
    [0.72, [-1.2, 1.5, -1.9], [-1.4, 1.3, -8], 50, 0, 0],
    [0.86, [-2.6, 1.38, -2.35], [-2.55, 0.66, -4.5], 48, 0, 0],
    [1, [-2.65, 1.28, -2.35], [-0.9, 1.72, -9.9], 46, 0, 0]] },
};
function surLeChemin(ch, p) {
  const k = ch.k;
  let i = 0;
  while (i < k.length - 2 && p > k[i + 1][0]) i++;
  let u = Math.min(1, Math.max(0, (p - k[i][0]) / (k[i + 1][0] - k[i][0])));
  u = 0.4 * u + 0.6 * u * u * (3 - 2 * u);
  const q = (j) => k[Math.min(k.length - 1, Math.max(0, j))];
  const cr = (a, b, c, d) => a.map((_, n) => 0.5 * (2 * b[n] + (-a[n] + c[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u * u + (-a[n] + 3 * b[n] - 3 * c[n] + d[n]) * u * u * u));
  return { oeil: cr(q(i - 1)[1], q(i)[1], q(i + 1)[1], q(i + 2)[1]), vise: cr(q(i - 1)[2], q(i)[2], q(i + 1)[2], q(i + 2)[2]), fy: q(i)[3] + (q(i + 1)[3] - q(i)[3]) * u, dx: q(i)[4] + (q(i + 1)[4] - q(i)[4]) * u, dy: q(i)[5] + (q(i + 1)[5] - q(i)[5]) * u };
}

// ---------- Le lancement ----------
export async function demarrer({ scene, avancee, pause, rester, affiche, preuve, film }) {
  const racine = document.documentElement;
  racine.dataset.scene = 'chargement';
  const toile = document.createElement('canvas');
  toile.setAttribute('aria-hidden', 'true');
  // Sans multi-échantillonnage : un téléphone dessine déjà à l'échelle 2, et c'est le plus coûteux en rendu logiciel.
  const gl = toile.getContext('webgl', { antialias: false, alpha: false, depth: true, preserveDrawingBuffer: !!affiche, failIfMajorPerformanceCaveat: !(affiche || preuve) });
  if (!gl) { rester('webgl'); return null; }
  // Un navigateur peut donner un contexte sans carte graphique (rendu logiciel, malgré failIfMajorPerformanceCaveat) :
  // on lit le nom du rendu, et l'image fixe reste (« ?preuve » force la 3D pour mesurer).
  if (!(affiche || preuve || film)) {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const rendu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(rendu)) { gl.getExtension('WEBGL_lose_context')?.loseContext(); toile.remove(); rester('webgl'); return null; }
  }
  await Promise.race([document.fonts.load(`800 40px ${POLICE}`).catch(() => 0), new Promise((r) => setTimeout(r, 1500))]);
  graine = 7;
  construire();
  const pE = programme(gl, VS_ECLAIRE, FS_ECLAIRE, [['aP', 3], ['aN', 3], ['aC', 3], ['aM', 1]]);
  const pH = programme(gl, VS_HALO, FS_HALO, [['aP', 3], ['aO', 2], ['aC', 3], ['aS', 2], ['aG', 1]]);
  const pC = programme(gl, VS_CONE, FS_CONE, [['aP', 3], ['aN', 3], ['aA', 1], ['aC', 3], ['aG', 1]]);
  const pT = programme(gl, VS_TEX, FS_TEX, [['aP', 3], ['aU', 2]]);
  const bE = tampon(gl, G), bH = tampon(gl, H), bR = tampon(gl, R), bC = tampon(gl, V);
  const nE = G.length / 10, nH = H.length / 11, nR = R.length / 11, nC = V.length / 11;
  const bEcran = tampon(gl, quadTex([-2.15, 1.08, -9.87], [0.95, 1.08, -9.87], [0.95, 2.82, -9.87], [-2.15, 2.82, -9.87]));
  const y = 0.757, cx = -2.82, cz = -3.42, r = 0.075;
  const bBock = tampon(gl, quadTex([cx - r, y, cz + r], [cx + r, y, cz + r], [cx + r, y, cz - r], [cx - r, y, cz - r]));
  const bVitre = tampon(gl, quadTex([-3.96, 0.7, 0.02], [0.76, 0.7, 0.02], [0.76, 2.84, 0.02], [-3.96, 2.84, 0.02]));
  const blanc = document.createElement('canvas'); blanc.width = blanc.height = 2;
  const ctx = blanc.getContext('2d'); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 2, 2);
  const rond = document.createElement('canvas'); rond.width = rond.height = 64;
  const cr = rond.getContext('2d'), gr = cr.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgb(90,90,90)'); gr.addColorStop(0.55, 'rgb(170,170,170)'); gr.addColorStop(1, 'rgb(255,255,255)');
  cr.fillStyle = gr; cr.fillRect(0, 0, 64, 64);
  const bO = tampon(gl, O), nO = O.length / 5;
  const tx = { ombre: texture(gl, rond), avant: texture(gl, ecranAvant()), match: texture(gl, ecranMatch()), bock: texture(gl, sousBock(false)), bockGarde: texture(gl, sousBock(true)), blanc: texture(gl, blanc) };
  G.length = H.length = R.length = V.length = O.length = 0;

  scene.querySelector('[data-affiche]').after(toile);
  let L = 1, Ht = 1;
  const taille = () => {
    const rr = scene.getBoundingClientRect();
    L = Math.max(1, rr.width); Ht = Math.max(1, rr.height);
    let s = Math.min(window.devicePixelRatio || 1, 2);
    const max = 2.2e6;
    if (L * Ht * s * s > max) s = Math.sqrt(max / (L * Ht));
    toile.width = Math.round(L * s); toile.height = Math.round(Ht * s);
  };
  taille();

  // L'état vivant : le temps d'ambiance (gelé en pause), l'avancée lissée, ta place gardée.
  let t = 0, p = affiche ? ({ rue: 0, vitrine: 0.2, salle: 0.55, table: 0.86, envoi: 1 }[affiche] ?? 0) : avancee(), garde = 0, gardeVise = 0;
  let enPause = false, visible = true, raf = 0, dernier = 0, fini = false;
  // L'arrivée, une fois : la salle s'allume pour la soirée et la caméra glisse vers la vitrine (3 s), puis se pose.
  let arrivee = 0, arriveeT = 0;
  const LP = new Float32Array(NL * 3), LC = new Float32Array(NL * 3), LK = new Float32Array(NL);
  const lum = (i, pos, col, k) => { LP.set(pos, i * 3); LC.set(col, i * 3); LK[i] = k; };

  function dessiner() {
    if (window.__scene) window.__scene.dessins++;
    const ch = L / Ht < 1 ? CHEMINS.hauteur : CHEMINS.largeur;
    const ar = arrivee * arrivee * (3 - 2 * arrivee);
    const { oeil, vise, fy, dx, dy } = surLeChemin(ch, Math.max(p, 0.07 * ar));
    const a = L / Ht;
    const fov = a > ch.a0 ? 2 * Math.atan(Math.tan((fy * RAD) / 2) * (ch.a0 / a)) : fy * RAD;
    const Pm = perspective(fov, a, 0.05, 90);
    Pm[8] = -dx; Pm[9] = -dy;
    const Vm = vue(oeil, vise), VP = produit(Pm, Vm);
    const dedans = lisse(0.8, -1.2, oeil[2]);
    const envoi = lisse(0.88, 0.96, p);
    const s = (0.66 + 0.34 * envoi) * (1 + 0.03 * Math.sin(t * 5.3) * Math.sin(t * 2.1));
    const chaud = C('#FFD3A0');
    const place = melange(C('#FFE0B8'), C('#FFB13D'), garde);
    lum(0, [-8.4, 4.25, 3.0], chaud.map((v) => v * 7), 0.09);
    lum(1, [-1.65, 3.5, 0.9], chaud.map((v) => v * 3.0), 0.7);
    lum(2, [-1.4, 1.95, -9.1], C(ALV, 6 * s * (1 - 0.45 * envoi)), 0.07);
    lum(3, [0.2, 1.95, -9.1], C(ORV, 7 * s * (1 - 0.45 * envoi)), 0.07);
    lum(4, [-0.6, 1.9, -8.9], C('#B8E6C0', 4.5 * s * envoi), 0.05);
    lum(5, [-2.9, 2.25, -3.6], place.map((v) => v * (2.6 + 1.4 * garde)), 0.85);
    const allume = 0.72 + 0.28 * ar;
    lum(6, [0.8, 2.25, -3.6], chaud.map((v) => v * 4.2 * allume), 0.5);
    lum(7, [-0.6, 2.25, -5.8], chaud.map((v) => v * 4.0 * allume), 0.5);
    lum(8, [-0.1, 2.25, -7.8], chaud.map((v) => v * 3.2 * allume), 0.5);
    lum(9, [-1.4, 1.1, 1.1], chaud.map((v) => v * 2.6 * (1 - dedans)), 0.45);
    gl.viewport(0, 0, toile.width, toile.height);
    const brume = melange(C('#0B1226'), C('#0C0907'), dedans);
    gl.clearColor(...brume.map((v) => Math.sqrt(Math.min(1, (v * 1.4 * (2.51 * v * 1.4 + 0.03)) / (v * 1.4 * (2.43 * v * 1.4 + 0.59) + 0.14)))), 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    // 1. Ce qui est éclairé.
    gl.useProgram(pE.p); lier(gl, pE, bE);
    const u = pE.u;
    gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uE, oeil);
    gl.uniform3fv(u.uLP, LP); gl.uniform3fv(u.uLC, LC); gl.uniform1fv(u.uLK, LK);
    gl.uniform3fv(u.uCiel, melange(C('#2A3F7A', 0.3), C('#4A3A30', 0.07), dedans));
    gl.uniform3fv(u.uSol, melange(C('#141820', 0.18), C('#2A1C14', 0.08), dedans));
    gl.uniform3fv(u.uRim, melange(C(ALV, 1.8), C(ORV, 2.2), 0.5).map((v, i) => v * s * (1 - envoi) + C('#CFEFD2', 0.4)[i] * envoi * s));
    gl.uniform3fv(u.uPlace, place.map((v) => v * (1.15 + 0.5 * garde)));
    gl.uniform1f(u.uBrume, 0.035 + 0.02 * dedans); gl.uniform1f(u.uT, t);
    gl.uniform3fv(u.uBrumeC, brume); gl.uniform1f(u.uExpo, 1.4); gl.uniform1f(u.uGrain, affiche ? 0 : 2 / 255);
    gl.drawArrays(gl.TRIANGLES, 0, nE);
    // 1 bis. Les ombres douces, multipliées sur le sol.
    gl.useProgram(pT.p); lier(gl, pT, bO);
    gl.uniformMatrix4fv(pT.u.uVP, false, VP); gl.uniform1i(pT.u.uTex, 0); gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tx.ombre); gl.uniform3f(pT.u.uK, 1, 1, 1); gl.uniform1f(pT.u.uA, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, nO);
    gl.disable(gl.BLEND); gl.depthMask(true);
    // 2. L'écran (le match qui commence passe sous l'avant-match en fondu), le sous-bock, la vitre.
    gl.useProgram(pT.p); lier(gl, pT, bEcran);
    gl.uniformMatrix4fv(pT.u.uVP, false, VP); gl.uniform1i(pT.u.uTex, 0); gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tx.match); gl.uniform3f(pT.u.uK, s, s, s); gl.uniform1f(pT.u.uA, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1);
    if (envoi < 1) { gl.bindTexture(gl.TEXTURE_2D, tx.avant); gl.uniform3f(pT.u.uK, s * 0.92, s * 0.92, s * 0.92); gl.uniform1f(pT.u.uA, 1 - envoi); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    lier(gl, pT, bBock);
    const bk = melange([0.9, 0.82, 0.7], [1.0, 0.8, 0.52], garde);
    gl.bindTexture(gl.TEXTURE_2D, garde > 0.5 ? tx.bockGarde : tx.bock); gl.uniform3fv(pT.u.uK, bk); gl.uniform1f(pT.u.uA, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    lier(gl, pT, bVitre);
    gl.bindTexture(gl.TEXTURE_2D, tx.blanc); gl.uniform3f(pT.u.uK, 0.03, 0.05, 0.09); gl.uniform1f(pT.u.uA, 0.32 * (1 - dedans));
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    // 3. La lumière vue : cônes sous les lampes, halos, et leurs reflets sur le trottoir (depuis la rue seulement).
    gl.blendFunc(gl.ONE, gl.ONE);
    const gains = [allume, s, 1 + 0.6 * garde, 1];
    gl.useProgram(pC.p); lier(gl, pC, bC);
    gl.uniformMatrix4fv(pC.u.uVP, false, VP); gl.uniform3fv(pC.u.uE, oeil); gl.uniform1fv(pC.u.uGain, gains); gl.uniform3fv(pC.u.uPlace, place);
    gl.drawArrays(gl.TRIANGLES, 0, nC);
    gl.useProgram(pH.p); lier(gl, pH, bH);
    gl.uniformMatrix4fv(pH.u.uVP, false, VP); gl.uniform3f(pH.u.uR, Vm[0], Vm[4], Vm[8]); gl.uniform3f(pH.u.uU, Vm[1], Vm[5], Vm[9]);
    gl.uniform1fv(pH.u.uGain, gains); gl.uniform3fv(pH.u.uPlace, place);
    gl.drawArrays(gl.TRIANGLES, 0, nH);
    if (dedans < 0.98) {
      gl.disable(gl.DEPTH_TEST); lier(gl, pH, bR);
      gl.uniform1fv(pH.u.uGain, gains.map((g) => g * (1 - dedans)));
      gl.drawArrays(gl.TRIANGLES, 0, nR);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }

  if (affiche) { dessiner(); racine.dataset.affichePrete = '1'; return null; }

  // L'essai : la première seconde se dessine sous l'image fixe ; sous 30 images par seconde, l'image reste.
  const essai = { debut: 0, images: 0, fps: 0, dessins: 0 };
  window.__scene = essai;
  // En film, seul l'outil fait avancer la scène : aucune boucle du navigateur ne s'y mêle.
  const relancer = () => { if (!film && !raf && !fini && visible && !document.hidden) { dernier = 0; raf = requestAnimationFrame(image); } };
  function image(now) {
    raf = 0;
    if (fini) return;
    const dt = dernier ? Math.min(0.1, (now - dernier) / 1000) : 0;
    dernier = now;
    const bouge = pas(dt);
    if (racine.dataset.scene === 'essai') {
      if (!essai.debut) essai.debut = now;
      else essai.images++;
      if (now - essai.debut >= 1000) {
        essai.fps = (essai.images * 1000) / (now - essai.debut);
        if (essai.fps < 30) { arreter(); rester('lent'); return; }
        racine.dataset.scene = 'vivante'; scene.classList.add('vivante'); pause.hidden = false;
      }
    }
    if (visible && !document.hidden && (!enPause || bouge || racine.dataset.scene === 'essai')) raf = requestAnimationFrame(image);
  }
  // Un pas de la scène : l'avancée lissée, ta place, l'arrivée, le temps d'ambiance (gelé en pause), puis le dessin.
  function pas(dt) {
    const pv0 = p, gv0 = garde, av0 = arrivee;
    p += (avancee() - p) * (1 - Math.exp(-dt * 5));
    garde += (gardeVise - garde) * (1 - Math.exp(-dt * 3.2));
    if (racine.dataset.scene === 'vivante' && !enPause) { arriveeT += dt; arrivee = Math.min(1, Math.max(0, (arriveeT - 0.5) / 3)); }
    if (!enPause) t += dt;
    dessiner();
    return Math.abs(p - pv0) > 1e-5 || Math.abs(garde - gv0) > 1e-4 || arrivee !== av0;
  }
  function arreter() {
    fini = true; cancelAnimationFrame(raf); raf = 0; io.disconnect(); toile.remove(); pause.hidden = true;
    const perte = gl.getExtension('WEBGL_lose_context'); if (perte) perte.loseContext();
  }
  const io = new IntersectionObserver((vus) => { visible = vus[vus.length - 1].isIntersecting; relancer(); });
  io.observe(scene);
  document.addEventListener('visibilitychange', relancer);
  addEventListener('scroll', relancer, { passive: true });
  addEventListener('resize', () => { taille(); relancer(); });
  toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (fini) return; arreter(); rester('perdue'); });
  pause.addEventListener('click', () => {
    enPause = !enPause;
    pause.setAttribute('aria-pressed', String(enPause));
    pause.textContent = enPause ? 'Reprendre' : 'Pause';
    relancer();
  });
  // Le film des preuves : chaque image est demandée par l'outil (pas de 1/30 s), sans horloge ni essai.
  if (film) {
    racine.dataset.scene = 'vivante'; scene.classList.add('vivante'); pause.hidden = false;
    window.__filmer = (dt) => { pas(dt); return true; };
    dessiner();
    return null;
  }
  // Un premier dessin (les programmes se compilent), puis l'essai d'une seconde.
  dessiner();
  racine.dataset.scene = 'essai';
  relancer();
  return {
    garder(v) { gardeVise = v ? 1 : 0; relancer(); },
    etat: () => ({ p, t, garde, fps: essai.fps, pixels: toile.width * toile.height }),
  };
}

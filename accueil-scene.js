// L’accueil, la nuit (« Ici. ») : la scène 3D, écrite à la main en WebGL, sans bibliothèque ni fichier extérieur.
// Exemple : Paris la nuit, vu d'en haut comme une maquette éclairée. Des toits de zinc, des cheminées, des fenêtres
// allumées ; au coin d'une rue, une seule vitrine aux couleurs d'un match (Alvène et Orvèle, deux clubs inventés) :
// le bar, anonyme, jamais nommé. Aucune boisson nulle part. On peut tourner un peu le quartier en glissant de côté ;
// le reste vit doucement (la lumière du match, des passants, quelques fenêtres) et s'arrête avec le bouton pause,
// hors de l'écran ou onglet caché.

const NL = 10; // lumières ponctuelles : trois pour le bar, sept lampes de la rue
const RAD = Math.PI / 180;
const C = (h, f = 1) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.pow(v / 255, 2.2) * f);
};
const melange = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Un hasard fixe : la ville est la même à chaque visite, et l'image fixe lui ressemble trait pour trait.
let graine = 11;
const hasard = () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; };
const hache = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- Les couleurs ----------
const ALV = '#0F8B7E', ALV2 = '#FF7F66', ORV = '#3A3FA8', ORV2 = '#C6E45A';
// Un seul monde d'exemple : la vitrine, l'onde et l'écran prennent les couleurs des écrans de l'appli (Alvène sarcelle,
// Orvèle indigo), plus fortes pour briller la nuit ; les écharpes ont les deux couleurs de chaque club, et leurs motifs.
const SARCELLE = C(ALV, 1.43), INDIGO = C(ORV, 2.4);
const K = {
  pierre: C('#B3A895'), cour: C('#8C8476'), pignon: C('#A39684'), corniche: C('#C4BAA8'), zinc: C('#8C99AE'),
  zinc2: C('#7D8AA0'), souche: C('#A28E7E'), pot: C('#B0705A'), vitre: C('#1C2232'), rideau: C('#5E6066'),
  fer: C('#101114'), balcon: C('#3A3C44'), trottoir: C('#6E6D71'), chaussee: C('#2A2B30'), passage: C('#D6D6D9'), sol: C('#3A3A3E'),
  pave: C('#6A6660'), devanture: C('#2C3446'), tete: C('#2E241F'),
  habits: ['#3A3F4C', '#4E3F3A', '#3C4840', '#4F4E56', '#42384F', '#2F3644'].map((h) => C(h)),
};
// La salle, reprise de celle de A : plancher, lambris, plâtre chaud, plafond sombre, tables de bistrot, comptoir nu.
const S = {
  plancher: C('#6B4A30'), plancher2: C('#5C3E28'), lambris: C('#5A3426'), mur: C('#5E4C40'), plafond: C('#3A302A'),
  table: C('#7A5638'), metal: C('#34343A'), chaise: C('#6A4A34'), abat: C('#46464E'), comptoir: C('#6A4630'), dessus: C('#4A3426'),
  cadre: C('#121216'), voilage: C('#4A3A30'), peau: C('#9A6E58'),
  cheveux: ['#120C09', '#241710', '#38220F', '#4C4844', '#1A110C'].map((h) => C(h)),
  habits: ['#465470', '#6E4C42', '#4A6654', '#6C6A78', '#5A4C72', '#7E6848', '#384660', '#82463E'].map((h) => C(h)),
};
const CHAUDES = ['#FFC98A', '#FFD49C', '#F5B36A', '#FFE1B0', '#FFBE78'];
const chaude = (f0 = 0.2, f1 = 0.44) => C(CHAUDES[Math.floor(hasard() * CHAUDES.length)], f0 + hasard() * (f1 - f0));

// ---------- La géométrie, construite une fois ----------
// Trois listes éclairées (position, normale, couleur, matière : 10 nombres par sommet) : « loin » ne reçoit que la
// lumière d'ambiance, « proche » reçoit aussi les lampes et la lumière du bar, « marche » porte les passants.
const GL_ = [], GP = [], GM = [], GS = [];
let G = GL_;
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
// Une nappe découpée : la lumière s'y dessine (elle se calcule à chaque sommet).
function nappe(o, u, v, nu, nv, n, kf, m = 0) {
  const P = (s, t) => [o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) face(P(i / nu, j / nv), P((i + 1) / nu, j / nv), P((i + 1) / nu, (j + 1) / nv), P(i / nu, (j + 1) / nv), n, kf(i, j), m);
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

// Un rectangle : centre, axe u et sa demi-longueur, axe v et sa demi-longueur, normale.
function rect(c, u, hu, v, hv, n, k, m = 0) {
  const P = (s, t) => [c[0] + u[0] * s * hu + v[0] * t * hv, c[1] + u[1] * s * hu + v[1] * t * hv, c[2] + u[2] * s * hu + v[2] * t * hv];
  face(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), n, k, m);
}

// La lumière vue : halos (centre, coin, couleur, taille, groupe), leurs reflets dans la rue mouillée, et les flaques
// de lumière posées au sol sous les lampes et devant le bar.
const H = [], R = [], F = [];
const COINS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
const halo = (liste, p, k, sx, sy, g = 0) => { for (const [u, v] of COINS) liste.push(p[0], p[1], p[2], u, v, k[0], k[1], k[2], sx, sy, g); };
const lueur = (p, k, s, g = 0, reflet = 0) => {
  halo(H, p, k, s, s, g);
  if (reflet) halo(R, [p[0], -p[1], p[2]], k.map((v) => v * reflet), s * 0.6, s * 2.2, g);
};
const flaque = (x, z, rx, rz, k, g = 0) => { for (const [u, v] of COINS) F.push(x + u * rx, 0.17, z + v * rz, u, v, k[0], k[1], k[2], g); };

// ---------- La ville ----------
const Y = [0, 1, 0];
// Une façade de a à b (au sol, [x, z]), normale n vers la rue : le mur, les fenêtres (un tiers allumées, comme un soir
// de semaine), les balcons filants du deuxième et du cinquième, la corniche, le rez-de-chaussée (rideaux baissés, une
// porte d'immeuble éclairée). « fin » découpe le mur pour que la lumière du bar s'y dessine.
function facade(a, b, n, hc, { niv = 1, cour = false, y0 = 0, fin = 0, rdc = true } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [(b[0] - a[0]) / L, 0, (b[1] - a[1]) / L], N = [n[0], 0, n[1]];
  const P = (s, y, w = 0) => [a[0] + u[0] * s + N[0] * w, y, a[1] + u[2] * s + N[2] * w];
  const haut = hc - y0;
  nappe(P(0, y0), [u[0] * L, 0, u[2] * L], [0, haut, 0], fin ? Math.max(1, Math.round(L / fin)) : 1, fin ? Math.max(2, Math.round(haut / fin)) : 3, N, () => (cour ? K.cour : K.pierre));
  const nb = Math.max(1, Math.round(L / 3.2)), pas = L / nb, nf = Math.floor((hc - 4.4) / 3);
  const ry = Math.atan2(-u[2], u[0]);
  for (let f = 1; f <= nf; f++) {
    const yf = 4.4 + (f - 1) * 3;
    for (let k = 0; k < nb; k++) {
      if (cour && hasard() < 0.45) continue;
      const c = P((k + 0.5) * pas, yf + 1.45, 0.07);
      if (hasard() < (cour ? 0.5 : 0.36)) {
        const vivante = niv === 2 && !cour && hasard() < 0.1;
        const kk = chaude();
        rect(c, u, 0.6, Y, 1.0, N, kk, vivante ? 4 + hasard() * 0.98 : 1);
        if (niv === 2 && !cour && !vivante) lueur(P((k + 0.5) * pas, yf + 1.45, 0.4), kk.map((v) => v * 0.2), 1.5);
      } else if (fin) {
        // L'immeuble du bar : derrière ses fenêtres éteintes, un voilage à peine éclairé, et la croisée (jamais une plaque noire).
        rect(c, u, 0.6, Y, 1.0, N, S.voilage, 1);
        const x = P((k + 0.5) * pas, yf + 1.45, 0.09);
        rect(x, u, 0.035, Y, 1.0, N, K.corniche); rect(x, u, 0.6, Y, 0.035, N, K.corniche);
      } else if (!cour) rect(c, u, 0.6, Y, 1.0, N, K.vitre);
    }
    if (!cour && niv >= 1 && (f === 2 || f === 5)) {
      // Le balcon filant : sa dalle, et un garde-corps plein (une bande de fer, du sol à la main courante) : de loin, il
      // se lit comme un balcon, jamais comme un fil noir qui flotte devant la façade.
      const m = P(L / 2, yf - 0.1, 0.32), r = P(L / 2, yf + 0.36, 0.6);
      boite(m[0], m[1], m[2], L / 2 - 0.25, 0.07, 0.32, K.corniche, 0, ry, 'b');
      boite(r[0], r[1], r[2], L / 2 - 0.25, 0.45, 0.03, K.balcon, 0, ry, 'b');
    }
  }
  if (!cour && niv >= 1) { const c = P(L / 2, hc - 0.12, 0.2); boite(c[0], c[1], c[2], L / 2, 0.14, 0.2, K.corniche, 0, ry, 'b'); }
  if (rdc && !cour && niv >= 1) {
    const porte = hasard() < 0.6 ? Math.floor(nb / 2) : -1;
    for (let k = 0; k < nb; k++) {
      const c = P((k + 0.5) * pas, 1.95, 0.05);
      if (k === porte) rect(c, u, Math.min(0.8, pas * 0.22), Y, 1.5, N, C('#E8A862', 0.07), 1);
      else rect(c, u, pas * 0.4, Y, 1.55, N, K.rideau);
    }
  }
}
// Un immeuble mitoyen : la façade sur rue de a à b, la profondeur D vers la cour, un toit à la Mansart (brisis, terrasson),
// ses pignons, ses lucarnes et sa souche de cheminées.
function immeuble(a, b, n, D, hc, o) {
  facade(a, b, n, hc, o);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = [-n[0], -n[1]];
  const Q = (s, w, y) => [a[0] + u[0] * s + m[0] * w, y, a[1] + u[1] * s + m[1] * w];
  if (o.niv >= 1) facade(Q(0, D, 0).filter((_, i) => i !== 1), Q(L, D, 0).filter((_, i) => i !== 1), m, hc, { niv: o.niv, cour: true });
  else face(Q(0, D, 0), Q(L, D, 0), Q(L, D, hc), Q(0, D, hc), [m[0], 0, m[1]], K.cour);
  const pr = [[0, 0], [0, hc], [1, hc + 3], [3, hc + 3.7], [D - 3, hc + 3.7], [D - 1, hc + 3], [D, hc], [D, 0]];
  for (const [s, sg] of [[0.05, -1], [L - 0.05, 1]]) {
    const nn = [u[0] * sg, 0, u[1] * sg];
    for (let i = 1; i < pr.length - 1; i++) { pv(Q(s, ...pr[0]), nn, K.pignon, 0); pv(Q(s, ...pr[i]), nn, K.pignon, 0); pv(Q(s, ...pr[i + 1]), nn, K.pignon, 0); }
  }
  for (let i = 1; i < 6; i++) {
    const [w0, h0] = pr[i], [w1, h1] = pr[i + 1], l = Math.hypot(w1 - w0, h1 - h0);
    const nw = -(h1 - h0) / l;
    face(Q(0, w0, h0), Q(L, w0, h0), Q(L, w1, h1), Q(0, w1, h1), [m[0] * nw, (w1 - w0) / l, m[1] * nw], i === 3 ? K.zinc2 : K.zinc);
  }
  const ry = Math.atan2(-u[1], u[0]);
  if (o.niv === 2) {
    const nb = Math.max(1, Math.round(L / 3.2)), pas = L / nb;
    for (let k = 0; k < nb; k++) {
      const c = Q((k + 0.5) * pas, 0.95, hc + 1.5);
      boite(c[0], c[1], c[2], 0.5, 0.7, 0.5, K.zinc2, 0, ry, 'b');
      const f = Q((k + 0.5) * pas, 0.42, hc + 1.4);
      rect(f, [u[0], 0, u[1]], 0.3, Y, 0.45, [n[0], 0, n[1]], hasard() < 0.3 ? chaude(0.16, 0.3) : K.vitre, hasard() < 0.3 ? 1 : 0);
    }
  }
  const top = hc + 3.7, s0 = 0.55, c = Q(s0, D / 2, top + 0.8);
  boite(c[0], c[1], c[2], 0.4, 0.8, (D - 7) / 2, K.souche, 0, ry, 'b');
  if (o.niv === 2) for (let w = 3.9; w < D - 3.6; w += 1.1) { const q = Q(s0, w, top + 1.82); boite(q[0], q[1], q[2], 0.13, 0.22, 0.13, K.pot, 0, ry, 'b'); }
}
// Un polygone convexe rentré de d (le toit en pavillon d'un immeuble d'angle).
const normaleDe = (c) => (a, b) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l;
  if (nx * ((a[0] + b[0]) / 2 - c[0]) + nz * ((a[1] + b[1]) / 2 - c[1]) < 0) { nx = -nx; nz = -nz; }
  return [nx, nz];
};
function retrait(poly, d, normale) {
  const n = poly.length;
  const lignes = poly.map((a, i) => { const b = poly[(i + 1) % n], nn = normale(a, b); return { p: [a[0] - nn[0] * d, a[1] - nn[1] * d], e: [b[0] - a[0], b[1] - a[1]] }; });
  return lignes.map((l1, i) => {
    const l0 = lignes[(i + n - 1) % n], den = l0.e[0] * l1.e[1] - l0.e[1] * l1.e[0];
    const t = ((l1.p[0] - l0.p[0]) * l1.e[1] - (l1.p[1] - l0.p[1]) * l1.e[0]) / den;
    return [l0.p[0] + l0.e[0] * t, l0.p[1] + l0.e[1] * t];
  });
}
// Un immeuble d'angle : un polygone convexe (le pan coupé du bar est l'un de ses côtés), ses façades sur rue, un toit
// en pavillon.
function angle(poly, rues, hc, o) {
  const n = poly.length, c = poly.reduce((s, q) => [s[0] + q[0] / n, s[1] + q[1] / n], [0, 0]), normale = normaleDe(c);
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % n], nn = normale(a, b);
    if (rues[i]) facade(a, b, nn, hc, o);
    else face([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], hc, b[1]], [a[0], hc, a[1]], [nn[0], 0, nn[1]], K.pignon);
  });
  const r1 = retrait(poly, 1, normale), r2 = retrait(poly, 3, normale);
  const anneau = (A, B, ya, yb, dw, dh) => A.forEach((_, i) => {
    const j = (i + 1) % n, nn = normale(poly[i], poly[j]), l = Math.hypot(dw, dh);
    face([A[i][0], ya, A[i][1]], [A[j][0], ya, A[j][1]], [B[j][0], yb, B[j][1]], [B[i][0], yb, B[i][1]], [(nn[0] * dh) / l, dw / l, (nn[1] * dh) / l], K.zinc);
  });
  anneau(poly, r1, hc, hc + 3, 1, 3);
  anneau(r1, r2, hc + 3, hc + 3.7, 2, 0.7);
  for (let i = 1; i < n - 1; i++) for (const q of [r2[0], r2[i], r2[i + 1]]) pv([q[0], hc + 3.7, q[1]], Y, K.zinc2, 0);
  const s = [c[0] * 0.7 + r2[0][0] * 0.3, c[1] * 0.7 + r2[0][1] * 0.3];
  boite(s[0], hc + 4.5, s[1], 0.9, 0.8, 0.4, K.souche, 0, 0, 'b');
}
const hauteur = () => 16.6 + 0.8 * Math.floor(hasard() * 5);
// Un îlot : quatre immeubles d'angle, des immeubles mitoyens entre eux, le trottoir et le sol des cours.
function ilot(x0, z0, x1, z1, niv, heros = false) {
  const D = 13;
  G = GL_;
  boite((x0 + x1) / 2, 0.07, (z0 + z1) / 2, (x1 - x0) / 2 + 3, 0.07, (z1 - z0) / 2 + 3, K.trottoir, 0, 0, 'b');
  if (x1 - x0 > 2 * D && z1 - z0 > 2 * D) face([x0 + D, 0.16, z0 + D], [x1 - D, 0.16, z0 + D], [x1 - D, 0.16, z1 - D], [x0 + D, 0.16, z1 - D], Y, K.sol);
  const o = { niv };
  angle([[x0, z0], [x0 + D, z0], [x0 + D, z0 + D], [x0, z0 + D]], [true, false, false, true], hauteur(), o);
  angle([[x1 - D, z0], [x1, z0], [x1, z0 + D], [x1 - D, z0 + D]], [true, true, false, false], hauteur(), o);
  angle([[x0, z1 - D], [x0 + D, z1 - D], [x0 + D, z1], [x0, z1]], [false, false, true, true], hauteur(), o);
  if (heros) {
    // L'angle du bar : un pan coupé face au carrefour ; le rez-de-chaussée est la devanture (plus bas).
    G = GP;
    angle([[x1 - D, z1 - D], [x1, z1 - D], [x1, z1 - 4], [x1 - 4, z1], [x1 - D, z1]], [false, true, true, true, false], 19.0, { niv: 2, y0: 4.4, fin: 1.4, rdc: false });
    G = GL_;
  } else angle([[x1 - D, z1 - D], [x1, z1 - D], [x1, z1], [x1 - D, z1]], [false, true, true, false], hauteur(), o);
  const cote = (a, b, n) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    for (let s = 0; L - s > 0.5;) {
      let w = 11 + hasard() * 7;
      if (L - s - w < 8) w = L - s;
      immeuble([a[0] + u[0] * s, a[1] + u[1] * s], [a[0] + u[0] * (s + w), a[1] + u[1] * (s + w)], n, D, hauteur(), o);
      s += w;
    }
  };
  cote([x0 + D, z0], [x1 - D, z0], [0, -1]);
  cote([x1, z0 + D], [x1, z1 - D], [1, 0]);
  cote([x1 - D, z1], [x0 + D, z1], [0, 1]);
  cote([x0, z1 - D], [x0, z0 + D], [-1, 0]);
}

// La devanture du bar, à l'angle : des baies sur les deux rues, la porte au pan coupé, le bandeau sans nom (le bar
// reste anonyme). Dedans, la salle baigne dans la lumière du match ; des fans, de dos, en silhouette.
function devanture(a, b, ouvertures, dedans) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const P = (s, y) => [a[0] + u[0] * s, y, a[1] + u[1] * s];
  const ry = Math.atan2(-u[1], u[0]);
  const doublure = (d, f, y0, y1, k) => {
    const o = P(d, y0);
    nappe([o[0] + dedans[0] * 0.16, y0, o[2] + dedans[1] * 0.16], [u[0] * (f - d), 0, u[1] * (f - d)], [0, y1 - y0, 0], Math.max(1, Math.round((f - d) / 0.7)), 2, [dedans[0], 0, dedans[1]], () => k, 6);
  };
  let s = 0;
  const plein = (d, f) => { const c = P((d + f) / 2, 1.95); boite(c[0], c[1], c[2], (f - d) / 2, 1.95, 0.14, K.devanture, 0, ry, 'b'); doublure(d, f, 0.18, 3.5, S.lambris); };
  for (const [d, f, porte] of ouvertures) {
    if (d > s) plein(s, d);
    if (!porte) { const c = P((d + f) / 2, 0.36); boite(c[0], c[1], c[2], (f - d) / 2, 0.36, 0.12, K.devanture, 0, ry, 'b'); doublure(d, f, 0.18, 0.72, S.lambris); }
    s = f;
  }
  if (s < L) plein(s, L);
  doublure(0, L, 3.5, 4.3, S.mur);
  const c = P(L / 2, 3.95);
  // Le linteau garde sa face du dessous : vu de la salle, aucune bande noire au-dessus des vitres.
  boite(c[0], c[1], c[2], L / 2 + 0.1, 0.45, 0.2, K.devanture, 0, ry);
}
// La salle du bar, reprise de celle de A : un plancher de bois, des lambris, un plâtre chaud, un plafond sombre ; des
// tables rondes de bistrot sous leurs lampes (un abat-jour conique, un cône de lumière chaude), leurs chaises ; un
// comptoir nu (rien dessus, rien derrière) ; au mur du fond, l'écran et deux écharpes des clubs. Des fans de dos,
// habillés (laine, cheveux, cols), certains à l'écharpe de leur club : Alvène en cerceaux (des bandes en travers, sarcelle
// et corail), Orvèle à rayures (indigo et anis). Ta table est vide, sa chaise tirée. Tout y est éclairé
// par les lampes de la salle (matière 6) ; la sarcelle et l'indigo n'y viennent que de l'écran.
// Les tables : la tienne au premier plan ; trois dans l'axe du regard (au téléphone, il est étroit), devant l'écran ; trois
// sur les côtés, que l'ordinateur voit. Leur lampe (la première est la tienne) ; celle de devant l'écran pend plus haut.
const SALLE = [[-13.86, -11.52], [-16.44, -11.29], [-15.63, -13.77], [-17.9, -12.8], [-17.2, -16.9], [-13.4, -16.4], [-17.3, -8.9]];
const HAUTEURS = [3.0, 3.0, 3.0, 3.45, 3.0, 3.0, 3.0];
// Un bras, de dos : une manche le long du buste (x, z : l'épaule ; ry : le regard du fan).
const bras = (x, y, z, lx, ry, k, h = 0.16) => boite(x + lx * Math.cos(ry) - 0.04, y, z - lx * Math.sin(ry), 0.055, h, 0.06, k, 6, ry);
function sol(y, n, kf, a, b) {
  nappe([-19.8, y, -19.8], [8.7, 0, 0], [0, 0, 12.6], a, b, n, kf, 6);
  nappe([-11.1, y, -19.8], [3.9, 0, 0], [0, 0, 8.7], Math.max(1, Math.round(a * 0.45)), Math.round(b * 0.7), n, kf, 6);
  face([-11.1, y, -11.1], [-7.2, y, -11.1], [-11.1, y, -7.2], [-11.1, y, -7.2], n, kf(0, 0), 6);
}
const grain = (k, n) => k.map((v) => v * (0.86 + 0.28 * hache(n)));
function cone(x, y, z, r0, r1, h, k, f, g = 0) {
  const seg = 16;
  for (let i = 0; i < seg; i++) {
    const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2;
    const pt = (t, r, yy) => [x + Math.cos(t) * r, yy, z + Math.sin(t) * r];
    const nm = (t) => [Math.cos(t), (r1 - r0) / h, Math.sin(t)];
    const a = [pt(t0, r0, y), nm(t0), f], b = [pt(t1, r0, y), nm(t1), f], c = [pt(t1, r1, y - h), nm(t1), 0], d = [pt(t0, r1, y - h), nm(t0), 0];
    for (const q of [a, b, c, a, c, d]) V.push(...q[0], ...q[1], q[2], k[0], k[1], k[2], g);
  }
}
const V = [];
// Une chaise de bistrot entière : l'assise, quatre pieds, deux montants et le dossier qui s'y tient.
function chaise(x, z, ry = 0) {
  const co = Math.cos(ry), si = Math.sin(ry), L = (u, w) => [x + u * co + w * si, z - u * si + w * co];
  boite(x, 0.63, z, 0.21, 0.025, 0.21, S.chaise, 6, ry);
  for (const [u, w] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) { const [a, b] = L(u, w); boite(a, 0.4, b, 0.018, 0.22, 0.018, S.metal, 6, ry); }
  for (const u of [-0.17, 0.17]) { const [a, b] = L(u, 0.19); boite(a, 0.86, b, 0.018, 0.21, 0.018, S.metal, 6, ry); }
  const [a, b] = L(0, 0.19);
  boite(a, 0.95, b, 0.2, 0.12, 0.02, S.chaise, 6, ry);
}
// Un fan assis, de dos, face à l'écran : un buste aux épaules larges, un vêtement de laine (chaque maille a sa teinte),
// un col, la nuque, les cheveux ; parfois l'écharpe de son club, ou un bonnet.
function fan(x, z, a) {
  tour([[0.17, 0.43], [0.17, 0.465], [0.03, 0.47], [0.025, 0.02], [0.13, 0.01], [0.13, 0]].reverse(), 10, x + 0.04, 0.18, z, S.metal, 6);
  const habit = S.habits[Math.floor(a * S.habits.length)], cheveux = S.cheveux[Math.floor(hache(a * 91) * S.cheveux.length)];
  const col = habit.map((v) => v * 0.62), nuque = hache(a * 37) < 0.55 ? S.peau : cheveux;
  const pr = [[0.15, 0], [0.19, 0.16], [0.2, 0.34], [0.17, 0.43], [0.1, 0.48], [0.055, 0.52], [0.065, 0.56], [0.095, 0.62], [0.105, 0.7], [0.09, 0.77], [0.05, 0.81], [0, 0.825]];
  const ry = Math.PI / 2 + (hasard() - 0.5) * 0.5;
  tour(pr, 10, x, 0.65, z, (j, i) => grain(j >= 6 ? cheveux : j >= 4 ? nuque : j === 3 ? col : habit, j * 17 + i * 5 + a * 300), 6, (h) => (h < 0.5 ? 1.55 : 1), ry);
  // Les épaules, puis les bras le long du buste (la manche un ton plus sombre) et les mains.
  for (const lx of [-0.33, 0.33]) {
    bras(x, 1.04, z, lx * 0.92, ry, grain(habit, lx * 50 + a * 70), 0.06);
    bras(x, 0.85, z, lx * 1.12, ry, grain(habit.map((v) => v * 0.8), lx * 50 + a * 70), 0.19);
    bras(x, 0.63, z, lx * 1.12, ry, S.peau, 0.035);
  }
  const club = a < 0.5;
  if (a < 0.24 || a > 0.7) {
    // L'écharpe : Alvène en cerceaux (bandes en travers : sarcelle, corail, sarcelle), Orvèle à rayures (indigo, anis).
    const k1 = C(club ? ALV : ORV), k2 = C(club ? ALV2 : ORV2);
    tour([[0.075, 0], [0.11, 0.02], [0.115, 0.04], [0.08, 0.06]], 16, x, 0.65 + 0.47, z, (j, i) => (club ? (j === 1 ? k2 : k1) : (i % 2 ? k2 : k1)), 6, () => 1.35, ry);
  } else if (a > 0.4 && a < 0.5) tour([[0.11, 0], [0.105, 0.04], [0.06, 0.09], [0, 0.1]], 12, x, 0.65 + 0.74, z, C(hache(a * 13) < 0.5 ? ALV : ORV), 6);
}
// Une table ronde de bistrot, sa lampe, ses fans de dos ; la tienne est vide, sa chaise tirée.
function table(x, z, fans, tienne = false, LAMPE_Y = 3.0) {
  tour([[0.2, 0], [0.2, 0.025], [0.035, 0.04], [0.03, 0.72], [0.38, 0.72], [0.38, 0.76], [0, 0.765]], 16, x, 0.18, z, (j) => (j >= 4 ? S.table : S.metal), 6);
  boite(x, 3.8, z, 0.008, 0.5, 0.008, S.metal, 6);
  tour([[0.26, 0], [0.22, 0.07], [0.08, 0.22], [0.025, 0.27]], 14, x, LAMPE_Y + 0.03, z, S.abat, 6);
  // Sous l'abat-jour conique, son dedans clair et une ampoule allumée (jamais un disque plat).
  tour([[0.2, 0.06], [0.07, 0.2]], 12, x, LAMPE_Y + 0.03, z, C('#FFE7C4', tienne ? 0.8 : 0.7), 1);
  tour([[0, -0.08], [0.055, -0.05], [0.06, 0], [0.03, 0.05], [0, 0.06]], 10, x, LAMPE_Y + 0.08, z, C('#FFF4DC', tienne ? 1.6 : 1.4), 1);
  lueur([x, LAMPE_Y + 0.04, z], C('#FFD8A0', 0.8), 0.45, tienne ? 4 : 0);
  lueur([x, LAMPE_Y - 0.05, z], C('#FFC98A', 0.22), 1.35, tienne ? 4 : 0);
  cone(x, LAMPE_Y + 0.02, z, 0.24, 0.8, 2.05, C('#FFD9A6'), tienne ? 0.06 : 0.045, tienne ? 1 : 0);
  if (tienne) {
    chaise(x + 0.64, z - 0.14, Math.PI / 2 + 0.42);
    return;
  }
  fans.forEach((d) => fan(x + 0.6, z + d, hasard()));
}
function salle() {
  sol(0.18, Y, (i, j) => grain(j % 2 ? S.plancher : S.plancher2, j * 31 + Math.floor(i / 4) * 7), 16, 24);
  // Le plafond, fermé jusqu'aux façades (ses bords entrent dans les murs : aucun jour entre le plafond et la rue).
  nappe([-19.9, 4.3, -19.9], [13.0, 0, 0], [0, 0, 8.8], 6, 4, [0, -1, 0], () => S.plafond, 6);
  nappe([-19.9, 4.3, -11.1], [8.8, 0, 0], [0, 0, 4.2], 4, 2, [0, -1, 0], () => S.plafond, 6);
  face([-11.1, 4.3, -11.1], [-6.9, 4.3, -11.1], [-11.1, 4.3, -6.9], [-11.1, 4.3, -6.9], [0, -1, 0], S.plafond, 6);
  const paroi = (i, j) => (j < 2 ? grain(S.lambris, i * 3 + j) : S.mur);
  nappe([-19.78, 0.18, -19.8], [0, 0, 12.6], [0, 4.12, 0], 14, 7, [1, 0, 0], paroi, 6);
  nappe([-19.8, 0.18, -19.78], [12.6, 0, 0], [0, 4.12, 0], 14, 7, [0, 0, 1], paroi, 6);
  // Le comptoir, nu, contre le mur de droite : un bloc de bois à lattes et son dessus ; rien dessus, rien derrière.
  boite(-15.6, 0.64, -19.27, 3.0, 0.46, 0.52, S.comptoir, 6, 0, 'v');
  nappe([-18.6, 0.18, -18.74], [6.0, 0, 0], [0, 0.92, 0], 24, 2, [0, 0, 1], (i) => grain(S.comptoir, i * 11), 6);
  boite(-15.6, 1.13, -19.24, 3.06, 0.035, 0.56, S.dessus, 6);
  // Au mur du fond, de part et d'autre de l'écran, les écharpes des deux clubs inventés.
  for (let k = 0; k < 10; k++) boite(-19.7, 3.35, -18.28 + k * 0.24, 0.015, 0.13, 0.12, C(k % 2 ? ALV2 : ALV), 6);
  for (const [dy, kk] of [[0.087, ORV], [0, ORV2], [-0.087, ORV]]) boite(-19.7, 3.35 + dy, -9.75, 0.015, 0.0435, 1.2, C(kk), 6);
  const [x0, z0] = SALLE[0];
  table(x0, z0, [], true, 3.55); // ta lampe pend plus haut : vue de la porte, elle brille au-dessus de l'écran du match, jamais dessus
  SALLE.slice(1).forEach(([x, z], i) => table(x, z, i === 2 ? [-0.36, 0, 0.36] : i === 5 ? [0.3] : [-0.32, 0.32], false, HAUTEURS[i + 1]));
  // Une main courante de bois en haut des lambris ; des appliques aux murs du fond et de droite.
  boite(-19.74, 1.5, -13.5, 0.03, 0.03, 6.3, S.table, 6);
  boite(-13.5, 1.5, -19.74, 6.3, 0.03, 0.03, S.table, 6);
  for (const z of [-16.5, -10.5]) { boite(-19.72, 2.35, z, 0.05, 0.11, 0.09, C('#FFE2B8', 0.75), 1); lueur([-19.6, 2.35, z], C('#FFCF94', 0.5), 0.55, 0); }
  for (const x of [-17.2, -10.8]) { boite(x, 2.35, -19.72, 0.09, 0.11, 0.05, C('#FFE2B8', 0.75), 1); lueur([x, 2.35, -19.6], C('#FFCF94', 0.5), 0.55, 0); }
  hasard(); hasard(); hasard(); // les tirages des fans debout d'avant (retirés) : la ville garde ses tirages
}
function bar() {
  G = GP;
  devanture([-7, -20], [-7, -11], [[0.8, 4.3], [4.9, 8.4]], [-1, 0]);
  devanture([-11, -7], [-20, -7], [[0.6, 4.1], [4.7, 8.2]], [0, -1]);
  devanture([-7, -11], [-11, -7], [[1.93, 3.73, true]], [-0.7071, -0.7071]);
  // Vu de loin, un sol simple suffit derrière les vitres ; la salle entière (sa propre liste) n'est dessinée qu'à
  // l'approche du bar.
  const poly = [[-19.8, -19.8], [-7.2, -19.8], [-7.2, -11.1], [-11.1, -7.2], [-19.8, -7.2]];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    pv([-13.5, 0.16, -13.5], Y, S.plancher, 6); pv([p[0], 0.16, p[1]], Y, S.plancher2, 6); pv([q[0], 0.16, q[1]], Y, S.plancher2, 6);
  }
  G = GS;
  salle();
  G = GP;
  boite(-19.74, 2.4, -13.5, 0.03, 0.84, 1.4, S.cadre, 6);
  // L'écran, au mur du fond, vu de biais par les baies : il éclaire la salle.
  boite(-19.7, 2.4, -13.5, 0.05, 0.75, 1.3, [0.9, 0.9, 0.9], 3);
  // Sur l'écran, le match au coup d'envoi : la pelouse, ses lignes, les vingt-deux joueurs en place. Jamais de score.
  const X = -19.645, L = [0.62, 0.68, 0.62];
  boite(X, 2.4, -13.5, 0.004, 0.62, 1.2, [0.03, 0.17, 0.07], 1);
  for (const [y, z, h, l] of [[3.0, -13.5, 0.008, 1.16], [1.8, -13.5, 0.008, 1.16], [2.4, -12.35, 0.6, 0.008], [2.4, -14.65, 0.6, 0.008], [2.4, -13.5, 0.6, 0.006],
    [2.67, -12.53, 0.006, 0.18], [2.13, -12.53, 0.006, 0.18], [2.4, -12.71, 0.27, 0.006], [2.67, -14.47, 0.006, 0.18], [2.13, -14.47, 0.006, 0.18], [2.4, -14.29, 0.27, 0.006]]) boite(X + 0.006, y, z, 0.002, h, l, L, 1);
  for (let k = 0; k < 20; k++) { const t = (k / 20) * Math.PI * 2; boite(X + 0.006, 2.4 + Math.sin(t) * 0.17, -13.5 + Math.cos(t) * 0.17, 0.002, 0.007, 0.007, L, 1); }
  const place = [[0.05, 0], [0.33, -0.42], [0.33, -0.14], [0.33, 0.14], [0.33, 0.42], [0.66, -0.42], [0.66, -0.14], [0.66, 0.14], [0.66, 0.42], [0.93, -0.1], [0.93, 0.12]];
  // Les maillots des deux clubs inventés, comme sur les écrans de l'appli : Alvène en cerceaux (sarcelle sur corail),
  // Orvèle à rayures (indigo et anis, côte à côte).
  const kA = C(ALV, 1.5), kA2 = C(ALV2, 1.1), kO = C(ORV, 1.8), kO2 = C(ORV2, 1.1);
  for (const [u, v] of place) {
    boite(X + 0.01, 2.4 + v + 0.015, -14.65 + u * 1.12, 0.003, 0.015, 0.022, kA, 1);
    boite(X + 0.01, 2.4 + v - 0.015, -14.65 + u * 1.12, 0.003, 0.015, 0.022, kA2, 1);
    boite(X + 0.01, 2.4 - v, -12.35 - u * 1.12 - 0.011, 0.003, 0.03, 0.011, kO, 1);
    boite(X + 0.01, 2.4 - v, -12.35 - u * 1.12 + 0.011, 0.003, 0.03, 0.011, kO2, 1);
  }
  const s = SARCELLE, i = INDIGO;
  lueur([-13.35, 2.1, -6.6], s.map((v) => v * 0.5), 2.4, 1, 0.5);
  lueur([-17.45, 2.1, -6.6], s.map((v) => v * 0.5), 2.4, 1, 0.5);
  lueur([-6.6, 2.1, -17.45], i.map((v) => v * 0.42), 2.4, 2, 0.5);
  lueur([-6.6, 2.1, -13.35], i.map((v) => v * 0.42), 2.4, 2, 0.5);
  lueur([-8.6, 1.5, -8.6], s.map((v) => v * 0.3), 1.9, 1, 0.4);
  lueur([-8.6, 1.5, -8.6], i.map((v) => v * 0.26), 1.9, 2, 0.4);
  lueur([-14.5, 2.2, -5.6], s.map((v) => v * 0.16), 8, 1);
  lueur([-5.6, 2.2, -14.5], i.map((v) => v * 0.15), 8, 2);
  flaque(-15.2, -3.2, 9.5, 6.8, s.map((v) => v * 1.2), 1);
  flaque(-3.2, -15.2, 6.8, 9.5, i.map((v) => v * 0.9), 2);
  flaque(-5.4, -5.4, 6, 6, s.map((v) => v * 0.6), 1);
  flaque(-5.4, -5.4, 6, 6, i.map((v) => v * 0.5), 2);
}

// Les rues : les axes des rues nord-sud (x) et est-ouest (z) ; chaussée de 8 m, trottoirs de 3 m.
const XR = [-192, -128, -64, 0, 58], ZR = [-248, -186, -124, -60, 0, 56];
const LAMPES = []; // les sept plus proches du bar éclairent aussi les façades
function lampadaire(x, z) {
  const d = Math.hypot(x + 9, z + 9), pres = d < 75;
  if (pres) {
    G = GL_;
    tour([[0.1, 0], [0.06, 0.4], [0.05, 4.1], [0, 4.15]], 6, x, 0.14, z, K.fer);
    boite(x, 4.42, z, 0.16, 0.24, 0.16, C('#FFE3B8', 0.9), 1);
  }
  lueur([x, 4.42, z], C('#FFD7A0', 0.55), 1.3, 0, pres ? 0.4 : 0);
  lueur([x, 4.42, z], C('#FFC98A', 0.1), 4, 0);
  flaque(x, z, 7, 7, C('#FFC98A', 0.2));
  LAMPES.push([d, x, z]);
}
function rues() {
  G = GL_;
  nappe([-270, 0, 90], [400, 0, 0], [0, 0, -380], 8, 8, Y, () => K.chaussee);
  // Les passages piétons du carrefour du bar.
  for (let k = -3.5; k <= 3.5; k += 1) {
    for (const zc of [-9, 9]) rect([k, 0.02, zc], [1, 0, 0], 0.25, [0, 0, 1], 1.5, Y, K.passage);
    for (const xc of [-9, 9]) rect([xc, 0.02, k], [1, 0, 0], 1.5, [0, 0, 1], 0.25, Y, K.passage);
  }
  const loin = (x, z) => x > -260 && x < 110 && z > -290 && z < 70;
  const croise = (v, axes) => axes.some((a) => Math.abs(v - a) < 9);
  for (const X of XR) for (let z = -284 + (X % 7); z < 64; z += 26) for (const sx of [-4.7, 4.7]) if (!croise(z, ZR) && loin(X + sx, z)) lampadaire(X + sx, z);
  for (const Z of ZR) for (let x = -250 + (Z % 5); x < 104; x += 26) for (const sz of [-4.7, 4.7]) if (!croise(x, XR) && loin(x, Z + sz)) lampadaire(x, Z + sz);
}
// La place, sous le regard : un dallage et ses lampes.
function place() {
  G = GL_;
  boite(29, 0.07, 28, 25, 0.07, 24, K.pave, 0, 0, 'b');
}

// Les passants : chacun suit son chemin à son pas ; ceux qui vont au bar entrent par la porte du pan coupé et
// disparaissent au seuil. Deux duos ; trois portent l'écharpe de leur club.
const PORTE = [[-7.5, -7.5], [-9, -9], [-9.6, -9.6]];
const PASSANTS = [
  { ch: [[-128, -5.3], [-9.8, -5.3], ...PORTE], v: 1.25, t0: 76, club: [ALV, ALV2], duo: [0.3, -0.25] },
  { ch: [[-5.3, -128], [-5.3, -9.8], ...PORTE], v: 1.3, t0: 80, club: [ORV, ORV2] },
  { ch: [[5.3, -120], [5.3, -9], [-5.3, -9], ...PORTE], v: 1.35, t0: 82, duo: [0.25, 0.3] },
  { ch: [[120, 5.4], [-200, 5.4]], v: 1.2, t0: 98 },
  { ch: [[5.6, 120], [5.6, -210]], v: 1.15, t0: 93 },
  { ch: [[-59.4, -170], [-59.4, 60]], v: 1.2, t0: 120 },
];
const MARCHE = [];
function passants() {
  G = GM;
  let n = 0;
  for (const q of PASSANTS) {
    const lg = q.ch.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - q.ch[i][0], p[1] - q.ch[i][1]), 0);
    for (const dec of q.duo ? [[0, 0], q.duo] : [[0, 0]]) {
      const debut = GM.length / 10, k = K.habits[n++ % K.habits.length];
      tour([[0.12, 0], [0.15, 0.85], [0.2, 1.2], [0.19, 1.42], [0.09, 1.48], [0.1, 1.58], [0.09, 1.7], [0, 1.75]], 8, dec[0], 0.14, dec[1], (j) => (j >= 4 ? K.tete : k));
      if (q.club) tour([[0.1, 0], [0.16, 0.03], [0.15, 0.1], [0.1, 0.12]], 8, dec[0], 1.48, dec[1], (j, s) => C(q.club[q.club[0] === ALV ? (j === 1 ? 1 : 0) : s % 2], 0.9));
      MARCHE.push({ q, lg, debut, n: GM.length / 10 - debut, phase: hasard() * 6 });
    }
  }
}
const surLeChemin = (q, lg, t) => {
  const periode = lg / q.v + (q.ch.length > 2 ? 9 : 0);
  let s = (((t + q.t0) % periode) + periode) % periode * q.v;
  if (s >= lg) s = lg;
  for (let i = 1; i < q.ch.length; i++) {
    const a = q.ch[i - 1], b = q.ch[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s <= l || i === q.ch.length - 1) { const u = Math.min(1, s / l); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
    s -= l;
  }
  return q.ch[0];
};

function construire() {
  rues();
  for (let i = 0; i < XR.length - 1; i++) for (let j = 0; j < ZR.length - 1; j++) {
    if (j === ZR.length - 2 && i !== 2) continue; // derrière le regard : la place, et rien d'autre
    const x0 = XR[i] + 7, x1 = XR[i + 1] - 7, z0 = ZR[j] + 7, z1 = ZR[j + 1] - 7;
    const d = Math.hypot((x0 + x1) / 2 + 7, (z0 + z1) / 2 + 7);
    ilot(x0, z0, x1, z1, d < 60 ? 2 : d < 140 ? 1 : 0, i === 2 && j === 3);
  }
  place();
  bar();
  passants();
  LAMPES.sort((a, b) => a[0] - b[0]);
}

// ---------- WebGL ----------
const VS_ECLAIRE = `attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute float aM;
uniform mat4 uVP;uniform vec3 uE;uniform vec3 uLP[${NL}];uniform vec3 uLC[${NL}];uniform float uLK[${NL}];
uniform vec3 uCiel;uniform vec3 uSol;uniform vec3 uMonte;uniform vec3 uMatch;uniform vec3 uDecal;
uniform float uProche;uniform float uBrume;uniform float uBrumeD;uniform float uT;uniform vec3 uSP[7];uniform vec3 uSC;uniform vec3 uSC0;
varying vec3 vC;varying float vB;
void main(){float m=floor(aM+0.01);vec3 p=aP+uDecal;vec3 n=normalize(aN);vec3 c=aC;vec3 col;
if(m>0.5&&m<1.5)col=c;
else if(m>2.5&&m<3.5)col=c*uMatch;
else if(m>3.5&&m<4.5){float h=fract(uT/53.0+fract(aM)*9.0);col=c*smoothstep(0.0,0.012,h)*(1.0-smoothstep(0.62,0.632,h));}
else if(m>5.5){col=c*vec3(0.03,0.026,0.024);for(int i=0;i<7;i++){vec3 d=uSP[i]-p;float r2=dot(d,d);col+=c*(i==0?uSC0:uSC)*(max(dot(n,d),0.0)*inversesqrt(r2)/(1.0+0.42*r2));}
vec3 e=vec3(-19.5,2.4,-13.5)-p;float q=dot(e,e);col+=c*uMatch*(0.22+2.4*max(dot(n,normalize(e)),0.0)/(1.0+0.03*q));}
else{col=c*mix(uSol,uCiel,n.y*0.5+0.5)+c*uMonte*exp(-p.y*0.17)*(1.0-abs(n.y));
if(uProche>0.5){for(int i=0;i<${NL};i++){vec3 d=uLP[i]-p;float r2=dot(d,d);col+=c*uLC[i]*(max(dot(n,d),0.0)*inversesqrt(r2)/(1.0+uLK[i]*r2));}}
if(m>4.5){float f=1.0-abs(dot(n,normalize(uE-p)));col=col*0.3+uMatch*(0.12+f*f*0.8);}}
vC=col;vB=1.0-exp(-uBrume*max(distance(uE,p)-uBrumeD,0.0));gl_Position=uVP*vec4(p,1.0);}`;
const FS_ECLAIRE = `precision mediump float;varying vec3 vC;varying float vB;uniform vec3 uBrumeC;uniform float uExpo;uniform float uGrain;
void main(){vec3 c=mix(vC,uBrumeC,vB)*uExpo;c=clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14),0.0,1.0);c=sqrt(c);
c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))-0.5)*uGrain;gl_FragColor=vec4(c,1.0);}`;
const VS_HALO = `attribute vec3 aP;attribute vec2 aO;attribute vec3 aC;attribute vec2 aS;attribute float aG;
uniform mat4 uVP;uniform vec3 uR;uniform vec3 uU;uniform vec3 uE;uniform float uGain[5];uniform float uBrume;uniform float uBrumeD;uniform float uDehors;uniform vec3 uTeinte;
varying vec2 vO;varying vec3 vC;
void main(){vO=aO;int g=int(aG+0.5);float hors=min(1.0,step(-7.05,aP.x)+step(-7.05,aP.z)+step(-18.05,aP.x+aP.z));vC=aC*(g==4?uTeinte:vec3(1.0))*uGain[g]*mix(1.0,uDehors,hors)*exp(-uBrume*max(distance(uE,aP)-uBrumeD,0.0));
gl_Position=uVP*vec4(aP+uR*(aO.x*aS.x)+uU*(aO.y*aS.y),1.0);}`;
const FS_HALO = `precision mediump float;varying vec2 vO;varying vec3 vC;
void main(){float d=dot(vO,vO);float a=max(1.0-d,0.0);a=a*a*(0.3+0.7*exp(-d*7.0));gl_FragColor=vec4(vC*a,1.0);}`;
const VS_FLAQUE = `attribute vec3 aP;attribute vec2 aO;attribute vec3 aC;attribute float aG;
uniform mat4 uVP;uniform vec3 uE;uniform float uGain[5];uniform float uBrume;uniform float uBrumeD;varying vec2 vO;varying vec3 vC;
void main(){vO=aO;int g=int(aG+0.5);vC=aC*uGain[g]*exp(-uBrume*max(distance(uE,aP)-uBrumeD,0.0));gl_Position=uVP*vec4(aP,1.0);}`;
// La flaque de lumière, ou l'onde : un anneau aux deux couleurs du match qui part du bar à l'arrivée.
const FS_FLAQUE = `precision mediump float;varying vec2 vO;varying vec3 vC;uniform float uOnde;uniform vec3 uK1;uniform vec3 uK2;
void main(){float d=length(vO);float a;vec3 k=vC;
if(uOnde>0.0){float e=(d-uOnde)/0.035;a=exp(-e*e)*(1.0-smoothstep(0.8,1.0,d))+0.12*(1.0-smoothstep(0.0,uOnde,d))*step(d,uOnde);k=mix(uK1,uK2,smoothstep(-0.6,0.6,vO.x-vO.y))*vC.r;}
else{a=max(1.0-d*d,0.0);a*=a;}
gl_FragColor=vec4(k*a,1.0);}`;

const VS_CONE = `attribute vec3 aP;attribute vec3 aN;attribute float aA;attribute vec3 aC;attribute float aG;
uniform mat4 uVP;uniform vec3 uE;uniform vec3 uPlace;varying vec3 vC;
void main(){float e=abs(dot(normalize(aN),normalize(uE-aP)));vC=(aG>0.5?uPlace:aC)*aA*e*e;gl_Position=uVP*vec4(aP,1.0);}`;
const FS_CONE = `precision mediump float;varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.0);}`;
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
}

// ---------- Le regard ----------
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
// Le regard : [avancée, distance, élévation, azimut, ouverture verticale (degrés), décalage d'objectif x, y, point
// regardé x, y, z], pour un écran en hauteur et un écran en largeur. Au défilement, il plonge des toits vers la vitrine,
// passe la porte du pan coupé et s'arrête dans la salle, face à l'écran du match : son chemin ne passe que par le ciel,
// la place et les rues, puis la porte : de la rue (0,75) au seuil (0,875), il avance tout droit sur la ligne qui va de
// l'œil à l'écran du match, et cette ligne passe au milieu de la porte ; jamais dans un montant ni dans la vitrine. a0 : la proportion de l'image fixe ; l'ouverture et
// le décalage suivent « object-fit: cover », pour que la scène tombe exactement sur l'image.
const CIBLE = [-9.4, 1.8, -9.4], RUE = [-9.6, 1.6, -9.6], SEUIL = [-19.7, 2, -13.5], TABLE = [-14.67, 1.456, -11.86];
const REGARDS = {
  hauteur: { a0: 780 / 1688, k: [[0, 104, 40, 41, 34, -0.3, 0.22, ...CIBLE], [0.25, 62, 38, 47, 36, 0, 0.22, ...CIBLE], [0.5, 24, 15, 60, 40, 0, 0.22, ...RUE], [0.75, 17, 2.5, 67.5, 40, 0, 0.2, ...SEUIL], [0.875, 10, 2.5, 67.5, 40, 0, 0.2, ...SEUIL], [1, 5.5, 12, 67.5, 56, 0, 0.1, ...TABLE]] },
  largeur: { a0: 1.6, k: [[0, 112, 36, 40, 30, 0.3, 0.02, ...CIBLE], [0.25, 66, 36, 46, 32, 0.32, 0.04, ...CIBLE], [0.5, 26, 14, 60, 38, 0.3, 0.04, ...RUE], [0.75, 18, 3, 67.5, 40, 0.3, 0.04, ...SEUIL], [0.875, 10.5, 3, 67.5, 40, 0.3, 0.04, ...SEUIL], [1, 5, 12, 67.5, 52, 0.3, 0.02, ...TABLE]] },
};
function regard(ch, p) {
  const k = ch.k;
  let i = 0;
  while (i < k.length - 2 && p > k[i + 1][0]) i++;
  const u = lisse(k[i][0], k[i + 1][0], p), v = (j) => k[i][j] + (k[i + 1][j] - k[i][j]) * u;
  return { R: v(1), el: v(2), az: v(3), fy: v(4), dx: v(5), dy: v(6), c: [v(7), v(8), v(9)] };
}
// La lumière du match : comme une réalisation, un plan environ toutes les 2,6 s change la part de chaque club et la force.
function lumiereDuMatch(t) {
  const d = 2.6, i = Math.floor(t / d), w = lisse(0.9, 1, t / d - i);
  const part = 0.3 + 0.4 * (hache(i) + (hache(i + 1) - hache(i)) * w);
  const force = (0.86 + 0.24 * (hache(i + 50) + (hache(i + 51) - hache(i + 50)) * w)) * (1 + 0.025 * Math.sin(t * 7.1) * Math.sin(t * 2.3));
  return [2 * part * force, 2 * (1 - part) * force];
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
  graine = 11;
  construire();
  const pE = programme(gl, VS_ECLAIRE, FS_ECLAIRE, [['aP', 3], ['aN', 3], ['aC', 3], ['aM', 1]]);
  const pH = programme(gl, VS_HALO, FS_HALO, [['aP', 3], ['aO', 2], ['aC', 3], ['aS', 2], ['aG', 1]]);
  const pF = programme(gl, VS_FLAQUE, FS_FLAQUE, [['aP', 3], ['aO', 2], ['aC', 3], ['aG', 1]]);
  const bSalle = tampon(gl, GS), nSalle = GS.length / 10;
  const bLoin = tampon(gl, GL_), bProche = tampon(gl, GP), bMarche = tampon(gl, GM), bH = tampon(gl, H), bR = tampon(gl, R), bF = tampon(gl, F);
  const nLoin = GL_.length / 10, nProche = GP.length / 10, nH = H.length / 11, nR = R.length / 11, nF = F.length / 9;
  const oc = [-8.6, -8.6], or = 34, onde = [];
  for (const [u, v] of COINS) onde.push(oc[0] + u * or, 0.2, oc[1] + v * or, u, v, 1, 1, 1, 3);
  const bOnde = tampon(gl, onde);
  const pC = programme(gl, VS_CONE, FS_CONE, [['aP', 3], ['aN', 3], ['aA', 1], ['aC', 3], ['aG', 1]]);
  const bC = tampon(gl, V), nC = V.length / 11;
  const SP = new Float32Array(SALLE.flatMap(([x, z], i) => [x, HAUTEURS[i] - 0.06, z]));
  GL_.length = GP.length = GM.length = GS.length = H.length = R.length = F.length = V.length = 0;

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

  // L'état vivant : le temps d'ambiance (gelé en pause), l'avancée lissée, l'arrivée, le quartier tourné à la main.
  let t = 0, p = affiche ? ({ ici: 0, toits: 0.25, vitrine: 0.5, porte: 0.75, salle: 1 }[affiche] ?? 0) : avancee();
  let enPause = false, visible = true, raf = 0, dernier = 0, fini = false;
  let arriveeT = 0, glisse = 0, repos = 0, tire = null;
  const LP = new Float32Array(NL * 3), LC = new Float32Array(NL * 3), LK = new Float32Array(NL);
  const lum = (i, pos, col, k) => { LP.set(pos, i * 3); LC.set(col, i * 3); LK[i] = k; };
  const chaud = C('#FFD3A0');
  // Les lampes de la salle ; la tienne (la première), un peu plus vive : la place qui t'attend.
  const lampe = C('#FFD3A0', 1.3), place = C('#FFDDB0', 1.7);
  // Ta place gardée (le geste « Maintiens ») : la lampe de ta table, sa lumière, son cône et son halo passent à l'ambre ;
  // ils reprennent leur lumière chaude tant qu'un bouton ambre est à l'écran (jamais deux ambres à la fois).
  const AMBRE = C('#FFB13D', 2.1), TEINTE = C('#FFB13D').map((v, i) => (1.25 * v) / C('#FFDDB0')[i]);
  let garde = 0, gardeVise = 0, ambreLibre = 1;
  const vers = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  // Le coup d'envoi, une fois, à l'arrivée : la vitrine attend sous la lumière chaude de sa salle, comme les fenêtres
  // voisines ; à KO secondes (21:00 dans l'histoire), la lumière du match la remplace et l'onde part du bar.
  const attente = chaud.map((v) => v * 0.28), KO = 0.9;
  const brume = C('#1A1F33'), expo = 1.6;
  const fond = brume.map((v) => { const x = v * expo; return Math.sqrt(Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14))); });

  function dessiner() {
    if (window.__scene) window.__scene.dessins++;
    const a = L / Ht, ch = a < 1 ? REGARDS.hauteur : REGARDS.largeur, r = regard(ch, p);
    // L'arrivée, une fois : le regard se pose (3 s) et une onde aux couleurs du match part du bar : ici.
    const ar = lisse(0.5, 3.5, arriveeT), o = Math.min(1, Math.max(0, (arriveeT - KO) / 2.8));
    // k : la lumière du match, de 0 (l'attente) à 1 (le match), allumée en un quart de seconde. L'image fixe : allumée.
    const k = affiche ? 1 : lisse(KO, KO + 0.25, arriveeT), m0 = 0.14 + 0.86 * k;
    // Vers la porte et dans la salle, le regard suit seul son chemin : ni balancement ni main, il ne frôle aucun mur.
    const f = 1 - lisse(0.4, 0.7, p), c = r.c;
    const az = (r.az + (2.5 * ar + 1.1 * Math.sin((t * Math.PI * 2) / 31) - glisse) * f) * RAD, el = r.el * RAD, R0 = r.R * (1 - 0.045 * ar * f);
    const oeil = [c[0] + R0 * Math.cos(el) * Math.sin(az), c[1] + R0 * Math.sin(el), c[2] + R0 * Math.cos(el) * Math.cos(az)];
    let fov = r.fy * RAD, dx = r.dx, dy = r.dy;
    if (a > ch.a0) { fov = 2 * Math.atan(Math.tan(fov / 2) * (ch.a0 / a)); dy *= a / ch.a0; } else dx *= ch.a0 / a;
    // Le plan proche : au passage de la porte, assez près pour que les montants ne soient jamais coupés.
    const Pm = perspective(fov, a, p > 0.7 ? 0.2 : Math.min(10, Math.max(0.4, R0 * 0.08)), 720);
    Pm[8] = -dx; Pm[9] = -dy;
    const Vm = vue(oeil, c), VP = produit(Pm, Vm);
    const eclat = o > 0 && o < 1 ? 1 + 0.4 * (1 - o) * (1 - o) * lisse(0, 0.06, o) : 1;
    const [gS0, gI0] = lumiereDuMatch(t), gS = gS0 * eclat * m0, gI = gI0 * eclat * m0;
    const match = SARCELLE.map((v, i) => (v * gS + INDIGO[i] * gI) * 0.5 + attente[i] * (1 - k));
    lum(0, [-15.4, 2.0, -5.4], SARCELLE.map((v, i) => v * 9 * gS + chaud[i] * 2 * (1 - k)), 0.09);
    lum(1, [-5.4, 2.0, -15.4], INDIGO.map((v, i) => v * 9 * gI + chaud[i] * 2 * (1 - k)), 0.09);
    lum(2, [-7.8, 1.7, -7.8], match.map((v) => v * 6), 0.12);
    for (let i = 3; i < NL; i++) { const [, x, z] = LAMPES[i - 3]; lum(i, [x, 4.3, z], chaud.map((v) => v * 2.2), 0.2); }
    gl.viewport(0, 0, toile.width, toile.height);
    gl.clearColor(fond[0], fond[1], fond[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    // 1. La ville, puis ce que les lampes et le bar éclairent, puis les passants.
    gl.useProgram(pE.p);
    const u = pE.u;
    gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uE, oeil);
    gl.uniform3fv(u.uLP, LP); gl.uniform3fv(u.uLC, LC); gl.uniform1fv(u.uLK, LK);
    gl.uniform3fv(u.uCiel, C('#B4C2E0', 0.2)); gl.uniform3fv(u.uSol, C('#C89A6A', 0.05)); gl.uniform3fv(u.uMonte, C('#FFB878', 0.3));
    gl.uniform3fv(u.uMatch, match); gl.uniform1f(u.uT, t);
    gl.uniform3fv(u.uSP, SP); gl.uniform3fv(u.uSC, lampe); gl.uniform3fv(u.uSC0, vers(place, AMBRE, garde));
    gl.uniform1f(u.uBrume, 0.009); gl.uniform1f(u.uBrumeD, R0 * 0.9);
    gl.uniform3fv(u.uBrumeC, brume); gl.uniform1f(u.uExpo, expo); gl.uniform1f(u.uGrain, affiche && p < 0.7 ? 0 : 2 / 255);
    gl.uniform3f(u.uDecal, 0, 0, 0);
    gl.uniform1f(u.uProche, 0); lier(gl, pE, bLoin); gl.drawArrays(gl.TRIANGLES, 0, nLoin);
    gl.uniform1f(u.uProche, 1); lier(gl, pE, bProche); gl.drawArrays(gl.TRIANGLES, 0, nProche);
    const dedans = p > 0.34;
    if (dedans) { lier(gl, pE, bSalle); gl.drawArrays(gl.TRIANGLES, 0, nSalle); }
    lier(gl, pE, bMarche);
    for (const w of MARCHE) {
      const [x, z] = surLeChemin(w.q, w.lg, t);
      // Ceux qui vont au bar disparaissent au seuil (jamais debout dans la salle) ; aucun ne passe contre l'objectif.
      if ((w.q.ch.length > 2 && x + z < -18.3) || Math.hypot(x - oeil[0], z - oeil[2]) < 1.6) continue;
      gl.uniform3f(u.uDecal, x, 0.03 * Math.abs(Math.sin(t * 5.6 + w.phase)), z);
      gl.drawArrays(gl.TRIANGLES, w.debut, w.n);
    }
    // 2. La lumière vue : les flaques au sol, l'onde, les halos, leurs reflets dans la rue mouillée.
    const gains = [1, gS, gI, o > 0 && o < 1 ? 0.9 * Math.pow(1 - o, 1.4) * lisse(0, 0.05, o) : 0, 1.15 + 1.2 * garde];
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.useProgram(pF.p); lier(gl, pF, bF);
    gl.uniformMatrix4fv(pF.u.uVP, false, VP); gl.uniform3fv(pF.u.uE, oeil); gl.uniform1fv(pF.u.uGain, gains);
    gl.uniform1f(pF.u.uBrume, 0.009); gl.uniform1f(pF.u.uBrumeD, R0 * 0.9); gl.uniform1f(pF.u.uOnde, 0);
    gl.drawArrays(gl.TRIANGLES, 0, nF);
    if (gains[3] > 0) {
      lier(gl, pF, bOnde);
      gl.uniform1f(pF.u.uOnde, 0.06 + 0.88 * (1 - Math.pow(1 - o, 2.2)));
      gl.uniform3fv(pF.u.uK1, SARCELLE.map((v) => v * 1.3)); gl.uniform3fv(pF.u.uK2, INDIGO.map((v) => v * 1.1));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.useProgram(pH.p); lier(gl, pH, bH);
    gl.uniformMatrix4fv(pH.u.uVP, false, VP); gl.uniform3f(pH.u.uR, Vm[0], Vm[4], Vm[8]); gl.uniform3f(pH.u.uU, Vm[1], Vm[5], Vm[9]);
    gl.uniform3fv(pH.u.uE, oeil); gl.uniform1fv(pH.u.uGain, gains); gl.uniform1f(pH.u.uDehors, 1 - lisse(0.8, 0.9, p)); gl.uniform3fv(pH.u.uTeinte, vers([1, 1, 1], TEINTE, garde)); gl.uniform1f(pH.u.uBrume, 0.009); gl.uniform1f(pH.u.uBrumeD, R0 * 0.9);
    gl.drawArrays(gl.TRIANGLES, 0, nH);
    gl.useProgram(pC.p); lier(gl, pC, bC);
    gl.uniformMatrix4fv(pC.u.uVP, false, VP); gl.uniform3fv(pC.u.uE, oeil); gl.uniform3fv(pC.u.uPlace, vers(C('#FFD9A6'), C('#FFB13D', 1.25), garde));
    if (dedans) gl.drawArrays(gl.TRIANGLES, 0, nC);
    // Les reflets de la rue mouillée se dessinent sans test de profondeur (ils sont sous le pavé) : seulement dehors ; passé
    // le seuil, ils traverseraient les murs de la salle (la bande claire, ou noire, en haut de la salle).
    // Les halos du dehors (lampadaires, vitrine : jusqu'à 8 m) traverseraient les murs de la salle une fois le seuil passé
    // (la bande claire, ou noire, en haut de la salle) : ils s'éteignent à l'entrée (uDehors) ; ceux de la salle restent.
    if (p < 0.8) { gl.useProgram(pH.p); gl.disable(gl.DEPTH_TEST); lier(gl, pH, bR); gl.drawArrays(gl.TRIANGLES, 0, nR); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }

  if (affiche) { dessiner(); racine.dataset.affichePrete = '1'; return null; }

  // L'essai : la première seconde se dessine sous l'image fixe ; sous 30 images par seconde, l'image reste.
  const essai = { debut: 0, images: 0, fps: 0, dessins: 0 };
  window.__scene = essai;
  // En film, seule l'horloge de l'outil fait avancer la scène : jamais la boucle du navigateur.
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
  // Un pas : l'avancée lissée, le quartier qui revient doucement après la main, l'arrivée, le temps d'ambiance.
  function pas(dt) {
    const p0 = p, g0 = glisse, a0 = arriveeT;
    p += (avancee() - p) * (1 - Math.exp(-dt * 5));
    if (!tire) { repos += dt; if (repos > 1.4) glisse *= Math.exp(-dt * 1.2); if (Math.abs(glisse) < 0.01) glisse = 0; }
    if (racine.dataset.scene === 'vivante' && !enPause && arriveeT < 4) arriveeT += dt;
    if (!enPause) t += dt;
    const g1 = garde;
    garde += (gardeVise * ambreLibre - garde) * (1 - Math.exp(-dt * 4));
    dessiner();
    return Math.abs(p - p0) > 1e-5 || glisse !== g0 || !!tire || arriveeT !== a0 || Math.abs(garde - g1) > 1e-4;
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
  // Tourner le quartier : un glissé de côté (le défilement vertical reste natif, « touch-action: pan-y ») ; jamais
  // nécessaire pour comprendre la page. Sur le texte et les liens, rien ne change.
  const zone = scene.parentElement;
  zone.addEventListener('pointerdown', (e) => {
    if (fini || racine.dataset.scene !== 'vivante' || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('a, button, h1, p, figure')) return;
    tire = { id: e.pointerId, x: e.clientX }; repos = 0; racine.classList.add('tourne'); relancer();
  });
  addEventListener('pointermove', (e) => {
    if (!tire || e.pointerId !== tire.id) return;
    glisse = Math.max(-16, Math.min(16, glisse + ((e.clientX - tire.x) / L) * 44));
    tire.x = e.clientX; repos = 0; relancer();
  });
  const lacher = (e) => { if (tire && e.pointerId === tire.id) { tire = null; racine.classList.remove('tourne'); relancer(); } };
  addEventListener('pointerup', lacher);
  addEventListener('pointercancel', lacher);
  // Au clavier, la même chose : les flèches gauche et droite tournent le quartier (sans prendre le focus à personne).
  addEventListener('keydown', (e) => {
    if (fini || !visible || racine.dataset.scene !== 'vivante' || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.target.closest?.('input, textarea, select')) return;
    glisse = Math.max(-16, Math.min(16, glisse + (e.key === 'ArrowRight' ? 3 : -3))); repos = 0; relancer();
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
    etat: () => ({ p, t, glisse, fps: essai.fps, pixels: toile.width * toile.height, garde, gardeVise, ambreLibre }),
    garder(v) { gardeVise = v ? 1 : 0; relancer(); },
    ambre(v) { ambreLibre = v ? 1 : 0; relancer(); },
  };
}

// Direction B « Ici. » : la scène 3D, écrite à la main en WebGL, sans bibliothèque ni fichier extérieur.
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
const SARCELLE = C('#13A493'), INDIGO = C('#4A50C4', 1.7);
const K = {
  pierre: C('#B3A895'), cour: C('#8C8476'), pignon: C('#A39684'), corniche: C('#C4BAA8'), zinc: C('#8C99AE'),
  zinc2: C('#7D8AA0'), souche: C('#A28E7E'), pot: C('#B0705A'), vitre: C('#1C2232'), rideau: C('#5E6066'),
  fer: C('#101114'), trottoir: C('#6E6D71'), chaussee: C('#2A2B30'), passage: C('#D6D6D9'), sol: C('#3A3A3E'),
  pave: C('#6A6660'), devanture: C('#232838'), tete: C('#2E241F'),
  habits: ['#3A3F4C', '#4E3F3A', '#3C4840', '#4F4E56', '#42384F', '#2F3644'].map((h) => C(h)),
};
const CHAUDES = ['#FFC98A', '#FFD49C', '#F5B36A', '#FFE1B0', '#FFBE78'];
const chaude = (f0 = 0.2, f1 = 0.44) => C(CHAUDES[Math.floor(hasard() * CHAUDES.length)], f0 + hasard() * (f1 - f0));

// ---------- La géométrie, construite une fois ----------
// Trois listes éclairées (position, normale, couleur, matière : 10 nombres par sommet) : « loin » ne reçoit que la
// lumière d'ambiance, « proche » reçoit aussi les lampes et la lumière du bar, « marche » porte les passants.
const GL_ = [], GP = [], GM = [];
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
// Un tour (surface de révolution) : profil [rayon, hauteur] du bas vers le haut.
function tour(pr, seg, x, y, z, k, m = 0) {
  const nr = pr.map((q, i) => {
    const a = pr[Math.max(0, i - 1)], b = pr[Math.min(pr.length - 1, i + 1)];
    const dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1;
    return [dh / l, -dr / l];
  });
  const S = (j, s) => { const t = (s / seg) * Math.PI * 2, [r, h] = pr[j]; return [[x + r * Math.cos(t), y + h, z + r * Math.sin(t)], [nr[j][0] * Math.cos(t), nr[j][1], nr[j][0] * Math.sin(t)]]; };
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
      } else if (!cour) rect(c, u, 0.6, Y, 1.0, N, K.vitre);
    }
    if (!cour && niv >= 1 && (f === 2 || f === 5)) {
      const m = P(L / 2, yf - 0.1, 0.32), r = P(L / 2, yf + 0.78, 0.6);
      boite(m[0], m[1], m[2], L / 2 - 0.25, 0.07, 0.32, K.corniche, 0, ry, 'b');
      boite(r[0], r[1], r[2], L / 2 - 0.25, 0.03, 0.025, K.fer, 0, ry, 'b');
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
function devanture(a, b, ouvertures) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const P = (s, y) => [a[0] + u[0] * s, y, a[1] + u[1] * s];
  const ry = Math.atan2(-u[1], u[0]);
  let s = 0;
  const plein = (d, f) => { const c = P((d + f) / 2, 1.95); boite(c[0], c[1], c[2], (f - d) / 2, 1.95, 0.14, K.devanture, 0, ry, 'b'); };
  for (const [d, f, porte] of ouvertures) {
    if (d > s) plein(s, d);
    if (!porte) { const c = P((d + f) / 2, 0.36); boite(c[0], c[1], c[2], (f - d) / 2, 0.36, 0.12, K.devanture, 0, ry, 'b'); }
    s = f;
  }
  if (s < L) plein(s, L);
  const c = P(L / 2, 3.95);
  boite(c[0], c[1], c[2], L / 2 + 0.1, 0.45, 0.2, K.devanture, 0, ry, 'b');
}
function fan(x, z, k) {
  // De dos : les épaules, le cou, puis une tête ronde plus large que le cou (une personne, jamais une bouteille).
  tour([[0.17, 0], [0.23, 0.3], [0.22, 0.46], [0.07, 0.53], [0.075, 0.56], [0.105, 0.62], [0.11, 0.68], [0.09, 0.75], [0, 0.79]], 10, x, 0.45, z, k, 5);
}
function bar() {
  G = GP;
  devanture([-7, -20], [-7, -11], [[0.8, 4.3], [4.9, 8.4]]);
  devanture([-11, -7], [-20, -7], [[0.6, 4.1], [4.7, 8.2]]);
  devanture([-7, -11], [-11, -7], [[1.93, 3.73, true]]);
  // Le sol de la salle, éclairé par l'écran : plus clair au milieu.
  const poly = [[-19.8, -19.8], [-7.2, -19.8], [-7.2, -11.1], [-11.1, -7.2], [-19.8, -7.2]], c = [-13.5, -13.5];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    pv([c[0], 0.18, c[1]], Y, [0.62, 0.62, 0.62], 3); pv([p[0], 0.18, p[1]], Y, [0.3, 0.3, 0.3], 3); pv([q[0], 0.18, q[1]], Y, [0.3, 0.3, 0.3], 3);
  }
  // Les fans, de dos, assis face à l'écran du fond.
  for (const [x, z] of [[-18.6, -8.7], [-17.6, -8.9], [-15.9, -8.6], [-14.6, -8.8], [-12.8, -9.4], [-8.7, -18.4], [-8.9, -17.1], [-8.6, -15.6], [-9.2, -14.2], [-10.4, -12.9]]) fan(x, z, K.fer);
  // Et au milieu de la salle, face à l'écran : le regard les trouve en passant la porte.
  for (const [x, z] of [[-15.1, -11.6], [-14.8, -12.5], [-15.5, -10.8], [-16.8, -12.9], [-17.2, -11.8]]) fan(x, z, K.fer);
  // L'écran, au mur du fond, vu de biais par les baies : il éclaire la salle.
  boite(-19.7, 2.4, -13.5, 0.05, 0.75, 1.3, [0.9, 0.9, 0.9], 3);
  // Sur l'écran, le match au coup d'envoi : la pelouse, ses lignes, les vingt-deux joueurs en place. Jamais de score.
  const X = -19.645, L = [0.62, 0.68, 0.62];
  boite(X, 2.4, -13.5, 0.004, 0.62, 1.2, [0.03, 0.17, 0.07], 1);
  for (const [y, z, h, l] of [[3.0, -13.5, 0.008, 1.16], [1.8, -13.5, 0.008, 1.16], [2.4, -12.35, 0.6, 0.008], [2.4, -14.65, 0.6, 0.008], [2.4, -13.5, 0.6, 0.006],
    [2.67, -12.53, 0.006, 0.18], [2.13, -12.53, 0.006, 0.18], [2.4, -12.71, 0.27, 0.006], [2.67, -14.47, 0.006, 0.18], [2.13, -14.47, 0.006, 0.18], [2.4, -14.29, 0.27, 0.006]]) boite(X + 0.006, y, z, 0.002, h, l, L, 1);
  for (let k = 0; k < 20; k++) { const t = (k / 20) * Math.PI * 2; boite(X + 0.006, 2.4 + Math.sin(t) * 0.17, -13.5 + Math.cos(t) * 0.17, 0.002, 0.007, 0.007, L, 1); }
  const place = [[0.05, 0], [0.33, -0.42], [0.33, -0.14], [0.33, 0.14], [0.33, 0.42], [0.66, -0.42], [0.66, -0.14], [0.66, 0.14], [0.66, 0.42], [0.93, -0.1], [0.93, 0.12]];
  for (const [u, v] of place) {
    boite(X + 0.01, 2.4 + v, -14.65 + u * 1.12, 0.003, 0.03, 0.022, [0.86, 0.84, 0.78], 1);
    boite(X + 0.01, 2.4 - v, -12.35 - u * 1.12, 0.003, 0.03, 0.022, [0.82, 0.1, 0.14], 1);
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
// disparaissent dans la salle. Deux duos ; trois portent l'écharpe de leur club.
const PORTE = [[-7.5, -7.5], [-9, -9], [-13.8, -13.8]];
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
      if (q.club) tour([[0.1, 0], [0.16, 0.03], [0.15, 0.1], [0.1, 0.12]], 8, dec[0], 1.48, dec[1], (j, s) => C(q.club[s % 2], 0.9));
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
uniform float uProche;uniform float uBrume;uniform float uBrumeD;uniform float uT;
varying vec3 vC;varying float vB;
void main(){float m=floor(aM+0.01);vec3 p=aP+uDecal;vec3 n=normalize(aN);vec3 c=aC;vec3 col;
if(m>0.5&&m<1.5)col=c;
else if(m>2.5&&m<3.5)col=c*uMatch;
else if(m>3.5&&m<4.5){float h=fract(uT/53.0+fract(aM)*9.0);col=c*smoothstep(0.0,0.012,h)*(1.0-smoothstep(0.62,0.632,h));}
else{col=c*mix(uSol,uCiel,n.y*0.5+0.5)+c*uMonte*exp(-p.y*0.17)*(1.0-abs(n.y));
if(uProche>0.5){for(int i=0;i<${NL};i++){vec3 d=uLP[i]-p;float r2=dot(d,d);col+=c*uLC[i]*(max(dot(n,d),0.0)*inversesqrt(r2)/(1.0+uLK[i]*r2));}}
if(m>4.5){float f=1.0-abs(dot(n,normalize(uE-p)));col=col*0.3+uMatch*(0.12+f*f*0.8);}}
vC=col;vB=1.0-exp(-uBrume*max(distance(uE,p)-uBrumeD,0.0));gl_Position=uVP*vec4(p,1.0);}`;
const FS_ECLAIRE = `precision mediump float;varying vec3 vC;varying float vB;uniform vec3 uBrumeC;uniform float uExpo;uniform float uGrain;
void main(){vec3 c=mix(vC,uBrumeC,vB)*uExpo;c=clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14),0.0,1.0);c=sqrt(c);
c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))-0.5)*uGrain;gl_FragColor=vec4(c,1.0);}`;
const VS_HALO = `attribute vec3 aP;attribute vec2 aO;attribute vec3 aC;attribute vec2 aS;attribute float aG;
uniform mat4 uVP;uniform vec3 uR;uniform vec3 uU;uniform vec3 uE;uniform float uGain[4];uniform float uBrume;uniform float uBrumeD;
varying vec2 vO;varying vec3 vC;
void main(){vO=aO;int g=int(aG+0.5);vC=aC*uGain[g]*exp(-uBrume*max(distance(uE,aP)-uBrumeD,0.0));
gl_Position=uVP*vec4(aP+uR*(aO.x*aS.x)+uU*(aO.y*aS.y),1.0);}`;
const FS_HALO = `precision mediump float;varying vec2 vO;varying vec3 vC;
void main(){float d=dot(vO,vO);float a=max(1.0-d,0.0);a=a*a*(0.3+0.7*exp(-d*7.0));gl_FragColor=vec4(vC*a,1.0);}`;
const VS_FLAQUE = `attribute vec3 aP;attribute vec2 aO;attribute vec3 aC;attribute float aG;
uniform mat4 uVP;uniform vec3 uE;uniform float uGain[4];uniform float uBrume;uniform float uBrumeD;varying vec2 vO;varying vec3 vC;
void main(){vO=aO;int g=int(aG+0.5);vC=aC*uGain[g]*exp(-uBrume*max(distance(uE,aP)-uBrumeD,0.0));gl_Position=uVP*vec4(aP,1.0);}`;
// La flaque de lumière, ou l'onde : un anneau aux deux couleurs du match qui part du bar à l'arrivée.
const FS_FLAQUE = `precision mediump float;varying vec2 vO;varying vec3 vC;uniform float uOnde;uniform vec3 uK1;uniform vec3 uK2;
void main(){float d=length(vO);float a;vec3 k=vC;
if(uOnde>0.0){float e=(d-uOnde)/0.035;a=exp(-e*e)*(1.0-smoothstep(0.8,1.0,d))+0.12*(1.0-smoothstep(0.0,uOnde,d))*step(d,uOnde);k=mix(uK1,uK2,smoothstep(-0.6,0.6,vO.x-vO.y))*vC.r;}
else{a=max(1.0-d*d,0.0);a*=a;}
gl_FragColor=vec4(k*a,1.0);}`;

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
// la place et les rues, puis la porte. a0 : la proportion de l'image fixe ; l'ouverture et
// le décalage suivent « object-fit: cover », pour que la scène tombe exactement sur l'image.
const CIBLE = [-9.4, 1.8, -9.4], RUE = [-9.6, 1.6, -9.6], SEUIL = [-19.7, 2, -13.5], ECRAN = [-19.7, 2.1, -13.5];
const REGARDS = {
  hauteur: { a0: 780 / 1688, k: [[0, 104, 40, 41, 34, -0.3, 0.13, ...CIBLE], [0.25, 62, 38, 47, 36, 0, 0.22, ...CIBLE], [0.5, 24, 15, 60, 40, 0, 0.22, ...RUE], [0.75, 17, 2.5, 67.5, 40, 0, 0.2, ...SEUIL], [1, 10, -5, 67.5, 44, 0, 0.22, ...ECRAN]] },
  largeur: { a0: 1.6, k: [[0, 112, 36, 40, 30, 0.3, 0.02, ...CIBLE], [0.25, 66, 36, 46, 32, 0.32, 0.04, ...CIBLE], [0.5, 26, 14, 60, 38, 0.3, 0.04, ...RUE], [0.75, 18, 3, 67.5, 40, 0.3, 0.04, ...SEUIL], [1, 10.5, -5, 67.5, 46, 0.3, 0.02, ...ECRAN]] },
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
  const bLoin = tampon(gl, GL_), bProche = tampon(gl, GP), bMarche = tampon(gl, GM), bH = tampon(gl, H), bR = tampon(gl, R), bF = tampon(gl, F);
  const nLoin = GL_.length / 10, nProche = GP.length / 10, nH = H.length / 11, nR = R.length / 11, nF = F.length / 9;
  const oc = [-8.6, -8.6], or = 34, onde = [];
  for (const [u, v] of COINS) onde.push(oc[0] + u * or, 0.2, oc[1] + v * or, u, v, 1, 1, 1, 3);
  const bOnde = tampon(gl, onde);
  GL_.length = GP.length = GM.length = H.length = R.length = F.length = 0;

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
    const Pm = perspective(fov, a, Math.min(10, Math.max(0.4, R0 * 0.08)), 720);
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
    gl.uniform1f(u.uBrume, 0.009); gl.uniform1f(u.uBrumeD, R0 * 0.9);
    gl.uniform3fv(u.uBrumeC, brume); gl.uniform1f(u.uExpo, expo); gl.uniform1f(u.uGrain, affiche ? 0 : 2 / 255);
    gl.uniform3f(u.uDecal, 0, 0, 0);
    gl.uniform1f(u.uProche, 0); lier(gl, pE, bLoin); gl.drawArrays(gl.TRIANGLES, 0, nLoin);
    gl.uniform1f(u.uProche, 1); lier(gl, pE, bProche); gl.drawArrays(gl.TRIANGLES, 0, nProche);
    lier(gl, pE, bMarche);
    for (const w of MARCHE) {
      const [x, z] = surLeChemin(w.q, w.lg, t);
      gl.uniform3f(u.uDecal, x, 0.03 * Math.abs(Math.sin(t * 5.6 + w.phase)), z);
      gl.drawArrays(gl.TRIANGLES, w.debut, w.n);
    }
    // 2. La lumière vue : les flaques au sol, l'onde, les halos, leurs reflets dans la rue mouillée.
    const gains = [1, gS, gI, o > 0 && o < 1 ? 0.9 * Math.pow(1 - o, 1.4) * lisse(0, 0.05, o) : 0];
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
    gl.uniform3fv(pH.u.uE, oeil); gl.uniform1fv(pH.u.uGain, gains); gl.uniform1f(pH.u.uBrume, 0.009); gl.uniform1f(pH.u.uBrumeD, R0 * 0.9);
    gl.drawArrays(gl.TRIANGLES, 0, nH);
    gl.disable(gl.DEPTH_TEST); lier(gl, pH, bR); gl.drawArrays(gl.TRIANGLES, 0, nR);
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
    dessiner();
    return Math.abs(p - p0) > 1e-5 || glisse !== g0 || !!tire || arriveeT !== a0;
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
  return { etat: () => ({ p, t, glisse, fps: essai.fps, pixels: toile.width * toile.height }) };
}

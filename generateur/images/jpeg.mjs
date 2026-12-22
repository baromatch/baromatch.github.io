// Un JPEG de base (SOF0, trois couleurs, 8 bits), écrit avec Node seul, pour les affiches qu’on partage : une photo sous
// 110 Ko, qu’un PNG ne sait pas tenir. Les mêmes pixels donnent toujours les mêmes octets.
// - couleurs « 444 » : chaque pixel garde sa couleur (les bords d’un insigne rouge et bleu restent nets) ; « 420 » : une
//   couleur pour quatre pixels, plus léger.
// - La lumière et les couleurs ont chacune leur qualité : une lettre blanche sur la nuit n’est que de la lumière. Des
//   couleurs en 4:4:4 à la qualité 60 gardent des bords plus nets que des couleurs en 4:2:0 à 85, pour le même poids
//   (mesuré sur une affiche, 21 décembre 2026).
// - Les codes de Huffman sont faits pour chaque image (deux passes) : environ un dixième de moins qu’avec ceux de la
//   norme, sans rien changer à l’image.
// Le calcul est celui de la norme (ITU-T T.81) : blocs de 8 × 8, transformée en cosinus (celle d’Arai, Agui et Nakajima,
// la plus courte), division par les tables de quantification, ordre en zigzag, suites de zéros.

// Le zigzag : la place, dans le bloc, de chaque coefficient dans l’ordre du fichier.
const ZIGZAG = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
];
// Les deux tables de la norme (annexe K.1), à la qualité 50 : la lumière, puis les couleurs.
const LUMIERE = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
];
const COULEURS = [
  17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
];
// L’arrondi d’un détail : un peu avant la moitié, vers zéro (la moyenne d’un bloc, elle, s’arrondit au plus près). Trois
// pour cent de moins, sans rien d’autre à voir que moins de grain dans le bois.
const ARRONDI = 0.4;
const SEUIL = 1 - ARRONDI;
const ECHELLE_DU_COSINUS = [1, 1.387039845, 1.306562965, 1.175875602, 1, 0.785694958, 0.541196100, 0.275899379];

const tableA = (base, qualite) => {
  const q = Math.min(100, Math.max(1, Math.round(qualite)));
  const facteur = q < 50 ? 5000 / q : 200 - 2 * q;
  return base.map((v) => Math.min(255, Math.max(1, Math.floor((v * facteur + 50) / 100))));
};

// Le nombre de bits d’un coefficient (sa catégorie), de -2047 à 2047.
const DECALAGE = 2048;
const BITS = new Uint8Array(2 * DECALAGE);
for (let v = 1; v < DECALAGE; v += 1) BITS[DECALAGE + v] = BITS[DECALAGE - v] = 32 - Math.clz32(v);

// ---------- La transformée d’un bloc, sur place ----------

// Huit valeurs, de « i » en « i », espacées de « saut » : la transformée en cosinus d’une ligne ou d’une colonne.
const enCosinus = (d, i, saut) => {
  const i1 = i + saut; const i2 = i1 + saut; const i3 = i2 + saut; const i4 = i3 + saut; const i5 = i4 + saut; const i6 = i5 + saut; const i7 = i6 + saut;
  const t0 = d[i] + d[i7]; const t7 = d[i] - d[i7];
  const t1 = d[i1] + d[i6]; const t6 = d[i1] - d[i6];
  const t2 = d[i2] + d[i5]; const t5 = d[i2] - d[i5];
  const t3 = d[i3] + d[i4]; const t4 = d[i3] - d[i4];
  const p0 = t0 + t3; const p3 = t0 - t3; const p1 = t1 + t2; const p2 = t1 - t2;
  d[i] = p0 + p1;
  d[i4] = p0 - p1;
  const z1 = (p2 + p3) * 0.707106781;
  d[i2] = p3 + z1;
  d[i6] = p3 - z1;
  const o0 = t4 + t5; const o1 = t5 + t6; const o2 = t6 + t7;
  const z5 = (o0 - o2) * 0.382683433;
  const z2 = 0.541196100 * o0 + z5;
  const z4 = 1.306562965 * o2 + z5;
  const z3 = o1 * 0.707106781;
  const z11 = t7 + z3; const z13 = t7 - z3;
  d[i5] = z13 + z2;
  d[i3] = z13 - z2;
  d[i1] = z11 + z4;
  d[i7] = z11 - z4;
};
const transformer = (d) => {
  for (let i = 0; i < 64; i += 8) enCosinus(d, i, 1);
  for (let i = 0; i < 8; i += 1) enCosinus(d, i, 8);
};

// Un plan (la lumière ou une couleur), coupé en blocs : ses coefficients divisés et arrondis, bloc après bloc, chacun en
// zigzag. Au-delà des bords, le dernier pixel se répète.
const quantifier = (plan, largeur, hauteur, { parLigne, parColonne }, table) => {
  const facteurs = new Float64Array(64);
  for (let k = 0; k < 64; k += 1) facteurs[k] = 1 / (table[ZIGZAG[k]] * ECHELLE_DU_COSINUS[ZIGZAG[k] >> 3] * ECHELLE_DU_COSINUS[ZIGZAG[k] & 7] * 8);
  const sortie = new Int16Array(parLigne * parColonne * 64);
  const bloc = new Float64Array(64);
  let place = 0;
  for (let by = 0; by < parColonne; by += 1) {
    for (let bx = 0; bx < parLigne; bx += 1, place += 64) {
      for (let y = 0; y < 8; y += 1) {
        const ligne = Math.min(by * 8 + y, hauteur - 1) * largeur;
        for (let x = 0; x < 8; x += 1) bloc[y * 8 + x] = plan[ligne + Math.min(bx * 8 + x, largeur - 1)];
      }
      transformer(bloc);
      const moyenne = bloc[0] * facteurs[0];
      sortie[place] = Math.floor(moyenne + 0.5);
      for (let k = 1; k < 64; k += 1) {
        const v = bloc[ZIGZAG[k]] * facteurs[k];
        if (v >= SEUIL) sortie[place + k] = (v + ARRONDI) | 0;
        else if (v <= -SEUIL) sortie[place + k] = -((ARRONDI - v) | 0);
      }
    }
  }
  return sortie;
};

// ---------- Les codes de Huffman ----------

// Les codes les plus courts pour ces fréquences, de 16 bits au plus (annexe K.2 de la norme) : le nombre de codes de
// chaque longueur, les symboles dans l’ordre, et pour chaque symbole son code et sa longueur.
const codesDe = (frequences) => {
  const f = new Float64Array(257);
  f.set(frequences);
  f[256] = 1; // le code fait seulement de 1 n’est à personne
  const longueurs = new Int32Array(257);
  const suivant = new Int32Array(257).fill(-1);
  for (;;) {
    let c1 = -1;
    let c2 = -1;
    for (let i = 0; i < 257; i += 1) if (f[i] && (c1 < 0 || f[i] <= f[c1])) c1 = i;
    for (let i = 0; i < 257; i += 1) if (f[i] && i !== c1 && (c2 < 0 || f[i] <= f[c2])) c2 = i;
    if (c2 < 0) break;
    f[c1] += f[c2];
    f[c2] = 0;
    longueurs[c1] += 1;
    while (suivant[c1] >= 0) {
      c1 = suivant[c1];
      longueurs[c1] += 1;
    }
    suivant[c1] = c2;
    longueurs[c2] += 1;
    while (suivant[c2] >= 0) {
      c2 = suivant[c2];
      longueurs[c2] += 1;
    }
  }
  const nombres = new Int32Array(258);
  for (const l of longueurs) if (l) nombres[l] += 1;
  for (let l = 257; l > 16; l -= 1) {
    while (nombres[l] > 0) {
      let j = l - 2;
      while (nombres[j] === 0) j -= 1;
      nombres[l] -= 2;
      nombres[l - 1] += 1;
      nombres[j + 1] += 2;
      nombres[j] -= 1;
    }
  }
  let derniere = 16;
  while (nombres[derniere] === 0) derniere -= 1;
  nombres[derniere] -= 1;
  const symboles = [...Array(256).keys()].filter((s) => longueurs[s]).sort((a, b) => longueurs[a] - longueurs[b] || a - b);
  const codes = new Uint32Array(256);
  const tailles = new Uint8Array(256);
  let code = 0;
  let rang = 0;
  for (let l = 1; l <= 16; l += 1, code <<= 1) {
    for (let n = 0; n < nombres[l]; n += 1, code += 1, rang += 1) {
      codes[symboles[rang]] = code;
      tailles[symboles[rang]] = l;
    }
  }
  return { nombres: nombres.slice(1, 17), symboles, codes, tailles };
};

// ---------- Le fichier ----------

const segment = (marqueur, contenu) => {
  const tete = Buffer.from([0xff, marqueur, 0, 0]);
  tete.writeUInt16BE(contenu.length + 2, 2);
  return Buffer.concat([tete, Buffer.from(contenu)]);
};

export const FINESSES = ['444', '420'];

// rgba : les pixels (4 octets chacun ; l’opacité est ignorée, l’image est opaque) ; qualite : celle de la lumière, de 1 à
// 100 ; qualiteDesCouleurs : la leur (la même, sans elle). Rend le fichier JPEG.
export const jpeg = (rgba, largeur, hauteur, { qualite = 85, qualiteDesCouleurs = qualite, couleurs = '444' } = {}) => {
  if (!(largeur > 0 && hauteur > 0) || rgba.length !== largeur * hauteur * 4) throw new Error(`${rgba.length} octets de pixels pour une image de ${largeur} × ${hauteur}`);
  if (!FINESSES.includes(couleurs)) throw new Error(`couleurs « ${couleurs} » : ${FINESSES.join(' ou ')} attendu`);
  const surface = largeur * hauteur;
  const [y, cb, cr] = [new Float32Array(surface), new Float32Array(surface), new Float32Array(surface)];
  for (let i = 0, p = 0; i < surface; i += 1, p += 4) {
    const [r, v, b] = [rgba[p], rgba[p + 1], rgba[p + 2]];
    y[i] = 0.299 * r + 0.587 * v + 0.114 * b - 128;
    cb[i] = -0.168735892 * r - 0.331264108 * v + 0.5 * b;
    cr[i] = 0.5 * r - 0.418687589 * v - 0.081312411 * b;
  }
  const fin = couleurs === '444' ? 1 : 2;
  const [demiLargeur, demiHauteur] = [Math.ceil(largeur / fin), Math.ceil(hauteur / fin)];
  const reduire = (plan) => {
    if (fin === 1) return plan;
    const petit = new Float32Array(demiLargeur * demiHauteur);
    for (let j = 0; j < demiHauteur; j += 1) {
      const [haut, bas] = [2 * j * largeur, Math.min(2 * j + 1, hauteur - 1) * largeur];
      for (let i = 0; i < demiLargeur; i += 1) {
        const [gauche, droite] = [2 * i, Math.min(2 * i + 1, largeur - 1)];
        petit[j * demiLargeur + i] = (plan[haut + gauche] + plan[haut + droite] + plan[bas + gauche] + plan[bas + droite]) / 4;
      }
    }
    return petit;
  };
  const [tableY, tableC] = [tableA(LUMIERE, qualite), tableA(COULEURS, qualiteDesCouleurs)];
  // Les groupes de blocs (MCU) : un bloc de chaque en 4:4:4, quatre de lumière pour un de chaque couleur en 4:2:0.
  const [groupesX, groupesY] = [Math.ceil(largeur / (8 * fin)), Math.ceil(hauteur / (8 * fin))];
  const plans = [
    { blocs: quantifier(y, largeur, hauteur, { parLigne: groupesX * fin, parColonne: groupesY * fin }, tableY), parLigne: groupesX * fin, fin, table: 0 },
    ...[cb, cr].map((plan) => ({ blocs: quantifier(reduire(plan), demiLargeur, demiHauteur, { parLigne: groupesX, parColonne: groupesY }, tableC), parLigne: groupesX, fin: 1, table: 1 })),
  ];
  // Les symboles de l’image, dans l’ordre du fichier, comptés au passage. Pour chaque bloc : sa moyenne (l’écart avec celle
  // du bloc d’avant), puis chaque valeur non nulle avec les zéros qui la précèdent (seize au plus : 0xF0), et la fin du bloc
  // (0x00). Un symbole tient dans un entier : son code (8 bits), sa table (2), le nombre de bits de sa valeur (4), sa valeur.
  const symboles = new Int32Array(plans.reduce((n, { blocs }) => n + blocs.length + (blocs.length >> 4), 0));
  const frequences = [0, 1, 2, 3].map(() => new Float64Array(256)); // moyennes puis détails de la lumière, des couleurs
  let nombre = 0;
  const avant = [0, 0, 0];
  const unBloc = (blocs, place, c, table) => {
    const compter = frequences[table + 1];
    const ecart = blocs[place] - avant[c];
    avant[c] = blocs[place];
    const bitsDeLEcart = BITS[DECALAGE + ecart];
    frequences[table][bitsDeLEcart] += 1;
    symboles[nombre] = bitsDeLEcart | (table << 8) | (bitsDeLEcart << 10) | ((ecart < 0 ? ecart + (1 << bitsDeLEcart) - 1 : ecart) << 14);
    nombre += 1;
    let zeros = 0;
    for (let k = place + 1, fin = place + 64; k < fin; k += 1) {
      const v = blocs[k];
      if (v === 0) {
        zeros += 1;
        continue;
      }
      for (; zeros > 15; zeros -= 16) {
        compter[0xf0] += 1;
        symboles[nombre] = 0xf0 | ((table + 1) << 8);
        nombre += 1;
      }
      const bits = BITS[DECALAGE + v];
      const symbole = (zeros << 4) | bits;
      compter[symbole] += 1;
      symboles[nombre] = symbole | ((table + 1) << 8) | (bits << 10) | ((v < 0 ? v + (1 << bits) - 1 : v) << 14);
      nombre += 1;
      zeros = 0;
    }
    if (zeros) {
      compter[0x00] += 1;
      symboles[nombre] = (table + 1) << 8;
      nombre += 1;
    }
  };
  for (let gy = 0; gy < groupesY; gy += 1) {
    for (let gx = 0; gx < groupesX; gx += 1) {
      for (let c = 0; c < 3; c += 1) {
        const { blocs, parLigne, fin: f, table } = plans[c];
        for (let v = 0; v < f; v += 1) for (let h = 0; h < f; h += 1) unBloc(blocs, ((gy * f + v) * parLigne + gx * f + h) * 64, c, table * 2);
      }
    }
  }
  // Leurs codes, puis l’écriture : les bits se suivent ; un octet 0xFF est suivi d’un 0x00 (la norme), la fin est complétée
  // par des 1.
  const codes = frequences.map(codesDe);
  const flux = Buffer.allocUnsafe(nombre * 8 + 16);
  let place = 0;
  let reserve = 0;
  let enReserve = 0;
  const verser = (valeur, combien) => {
    reserve = (reserve << combien) | valeur;
    enReserve += combien;
    while (enReserve >= 8) {
      enReserve -= 8;
      const octet = (reserve >>> enReserve) & 0xff;
      flux[place] = octet;
      place += 1;
      if (octet === 0xff) {
        flux[place] = 0;
        place += 1;
      }
    }
    reserve &= (1 << enReserve) - 1;
  };
  for (let n = 0; n < nombre; n += 1) {
    const s = symboles[n];
    const { codes: code, tailles } = codes[(s >> 8) & 3];
    verser(code[s & 0xff], tailles[s & 0xff]);
    const bits = (s >> 10) & 15;
    if (bits) verser(s >>> 14, bits);
  }
  if (enReserve) verser((1 << (8 - enReserve)) - 1, 8 - enReserve);

  const cadre = Buffer.from([8, 0, 0, 0, 0, 3, 1, fin * 17, 0, 2, 17, 1, 3, 17, 1]);
  cadre.writeUInt16BE(hauteur, 1);
  cadre.writeUInt16BE(largeur, 3);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]), // JFIF 1.01
    segment(0xdb, [0, ...ZIGZAG.map((k) => tableY[k]), 1, ...ZIGZAG.map((k) => tableC[k])]),
    segment(0xc0, cadre),
    segment(0xc4, codes.flatMap((t, i) => [((i & 1) << 4) | (i >> 1), ...t.nombres, ...t.symboles])),
    segment(0xda, [3, 1, 0x00, 2, 0x11, 3, 0x11, 0, 63, 0]),
    flux.subarray(0, place),
    Buffer.from([0xff, 0xd9]),
  ]);
};

// Le même, sous un poids : à la première des qualités (de la plus haute à la plus basse) où il y entre ; à la dernière
// s’il n’entre à aucune. options : celles de jpeg.
export const jpegSousLePoids = (rgba, largeur, hauteur, { poids, qualites, ...options }) => {
  let fichier = null;
  for (const qualite of qualites) {
    fichier = jpeg(rgba, largeur, hauteur, { ...options, qualite });
    if (fichier.length <= poids) break;
  }
  return fichier;
};

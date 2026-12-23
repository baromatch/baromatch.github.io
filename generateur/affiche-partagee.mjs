// L’affiche qu’on envoie (l’image d’aperçu d’un lien, 1200 × 630) : sa composition. partage.mjs dit ses mots (sa carte) ;
// ce fichier les pose ; generateur/images/rendu.mjs les imprime.
// L’affiche d’un match est un dessin entier, bord à bord (affiche-encres.mjs) ; toutes les autres, ici.
// Une seule scène : la table de bois sous la lampe, un objet de carton à droite (un, deux ou trois sous-bocks, ou Paris
// découpé), et à gauche de grandes lettres, alignées à 64 px du bord. Un ami la voit dans une conversation, à 280 ou 330 px
// de large, parfois moins : une seule chose y crie (le match, le jour, le nom), le reste se tait. Rien d’autre ne décore.
// Le dessin a trois calques, posés sur la photo du carton (la plaque) :
// - l’encre (carton.mjs) : multipliée, elle prend les fibres et la lumière du carton ;
// - la lumière : deux lueurs aux couleurs des deux clubs, au bord gauche et en haut à droite, comme deux écrans dans la
//   salle ; sur la page d’un arrondissement, la lampe sur son morceau de Paris ;
// - les lettres, blanches (jamais ambre : l’ambre est l’action du visiteur), et le petit logo en bas à gauche, dont le « m » seul est ambre.
// Une lettre se mesure sur sa police avant d’être posée : la plus grande taille où chaque ligne tient entre la marge et
// l’objet, à la hauteur où elle est (un sous-bock est rond : il laisse plus de place en haut et en bas).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afficheAEncres } from './affiche-encres.mjs';
import { imprimerSur, lampeSur, numerosDeParis, PARIS, unArrondissement } from './carton.mjs';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { coupesPropres, lesPolices, raccourcir } from './polices.mjs';
import { capitale, echapper as e } from './texte.mjs';

export const LARGEUR = 1200;
export const HAUTEUR = 630;
export const BLANC = '#F7F7F9';
// La place exacte de chaque sous-bock sur sa plaque : [centre x, centre y, rayon].
export const PLAQUES = JSON.parse(readFileSync(new URL('./images/plaques/plaques.json', import.meta.url), 'utf8'));
const LOGO = readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'logo.svg'), 'utf8').trim();

const num = (v, chiffres = 1) => Number(v.toFixed(chiffres));
const CAPITALE = 0.66; // la hauteur d’une capitale de la police, pour une taille de 1
const GAUCHE = 64;
const HAUT = 64;
// La ligne de base la plus basse du texte, et celle du logo, dessous.
const BAS = 486;
const MARQUE = { base: 567, capitale: 22 };
// Ce qu’il reste entre une lettre et l’objet.
const MARGE = 30;

// ---------- La place, à gauche de l’objet ----------

const segments = Object.entries(PARIS).filter(([n]) => /^\d+$/.test(n)).flatMap(([, { haut }]) => {
  const points = [...haut.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
  return points.map((p, i) => [p, points[(i + 1) % points.length]]);
});
// Le bord gauche de Paris entre deux hauteurs (l’épaisseur du carton comprise : 14 px sous chaque face).
const bordDeParis = (haut, bas) => segments.reduce((bord, [[x1, y1], [x2, y2]]) => {
  const [h, b] = [haut - 14, bas];
  if (Math.max(y1, y2) < h || Math.min(y1, y2) > b) return bord;
  const a = (y) => (y1 === y2 ? Math.min(x1, x2) : x1 + ((x2 - x1) * (Math.min(Math.max(y, Math.min(y1, y2)), Math.max(y1, y2)) - y1)) / (y2 - y1));
  return Math.min(bord, a(h), a(b));
}, LARGEUR);
const bordDesRonds = (ronds) => (haut, bas) => ronds.reduce((bord, [cx, cy, r]) => {
  const rayon = r + 6; // l’épaisseur du carton et son ombre
  const y = Math.min(Math.max(cy, haut), bas);
  return Math.abs(y - cy) >= rayon ? bord : Math.min(bord, cx - Math.sqrt(rayon ** 2 - (y - cy) ** 2));
}, LARGEUR);
// La largeur libre pour un texte entre ces deux hauteurs, sur cette plaque.
export const placeLibre = (plaque, haut, bas) => (plaque === 'paris' ? bordDeParis : bordDesRonds(PLAQUES[plaque]))(haut, bas) - MARGE - GAUCHE;

// ---------- Couper une ligne ----------

// Les façons de couper une ligne en deux, puis en trois. Coupée au point du milieu, elle perd ce point, et la suivante prend
// une capitale : « Samedi 31 octobre », puis « Heure à confirmer ».
const enLignes = (texte) => {
  const [a, ...b] = texte.split(' · ');
  if (b.length === 1) return [[[a, capitale(b[0])]]];
  const coupes = coupesPropres(texte, 3);
  return [2, 3].map((n) => coupes.filter((c) => c.length === n)).filter((c) => c.length);
};

// ---------- La mise en page ----------

const DESCEND = /[gjpqyçQ,;&@()]/;
const ACCENT = /\p{Lu}\p{M}/u;
const descend = (ligne) => DESCEND.test(ligne);
const accentue = (ligne) => ACCENT.test(ligne.normalize('NFD'));

// Les réglages de chaque morceau, dans l’ordre où ils s’empilent. avant : l’écart avec ce qui précède ; pas : d’une ligne à
// l’autre, pour une taille de 1.
const MORCEAUX = {
  surtitre: { police: 'texte', max: 38, min: 34, opacite: 0.78, avant: 0, pas: 1.2 },
  titre: { police: 'titre', espacement: -0.012, opacite: 1, avant: 34, pas: 0.84 },
  annonce: { police: 'texte', max: 38, min: 34, opacite: 0.78, avant: 40, pas: 1.2 },
  affiche: { police: 'titre', max: 74, min: 46, espacement: -0.006, opacite: 1, avant: 22, pas: 0.92 },
  programme: { police: 'texte', max: 40, min: 30, opacite: 1, avant: 36, pas: 1.34 },
  reste: { police: 'texte', max: 38, min: 34, opacite: 0.78, avant: 26, pas: 1.2 },
  ligne: { police: 'texte', max: 46, min: 34, opacite: 0.92, avant: 34, pas: 1.18 },
  fort: { police: 'titre', max: 56, min: 40, espacement: 0, opacite: 1, avant: 28, pas: 1.02 },
};
const TITRE_MIN = 60;

const largeurDe = (cle, texte, taille) => {
  const { police, espacement = 0 } = MORCEAUX[cle];
  return lesPolices()[police].largeur(texte, taille, espacement * taille) - lesPolices()[police].blanc(texte, taille);
};

// Des lignes à cette taille, empilées sous « haut » (le haut de la première capitale) : leurs bases, leur bas, et si chacune
// tient à sa hauteur. ecarts : ce qui s’ajoute avant une ligne (entre deux équipes).
const empiler = (cle, lignes, taille, haut, plaque, ecarts = []) => {
  const { pas } = MORCEAUX[cle];
  let base = haut + CAPITALE * taille;
  let tient = true;
  const posees = lignes.map((texte, i) => {
    if (i) {
      base += (pas + (ecarts[i] ?? 0)) * taille;
      // Un accent de capitale sous une lettre qui descend : un peu d’air, ils ne se touchent pas.
      if (accentue(texte) && descend(lignes[i - 1])) base += 0.12 * taille;
    }
    if (largeurDe(cle, texte, taille) > placeLibre(plaque, base - CAPITALE * taille, base + (descend(texte) ? 0.14 * taille : 0))) tient = false;
    return { cle, texte, taille, base };
  });
  return { posees, bas: base, descente: descend(lignes.at(-1)) ? 0.14 * taille : 0, tient };
};

// Une ligne de texte à la plus grande taille qui tient ; sinon en deux lignes, puis en trois ; sinon, à la plus petite,
// coupée à la fin d’un mot (et la mise en page cherche mieux : un titre plus petit la descend là où il y a plus de place).
const uneOuPlusieurs = (cle, texte, haut, plaque) => {
  const { max, min, police } = MORCEAUX[cle];
  for (const coupes of [[[texte]], ...enLignes(texte)]) {
    // Plus il y a de lignes, plus elles sont petites : le titre garde sa place.
    for (let taille = [max, 42, 36][coupes[0].length - 1]; taille >= min; taille -= 1) {
      const essais = coupes.map((c) => empiler(cle, c, taille, haut, plaque)).filter((x) => x.tient);
      const inegal = ({ posees }) => {
        const largeurs = posees.map((p) => largeurDe(cle, p.texte, taille));
        return Math.max(...largeurs) - Math.min(...largeurs);
      };
      if (essais.length) return essais.sort((a, b) => inegal(a) - inegal(b))[0];
    }
  }
  return { ...empiler(cle, [raccourcir(lesPolices()[police], texte, min, 0, placeLibre(plaque, haut, haut + min))], min, haut, plaque), tient: false };
};

// Le programme d’un jour : l’heure, puis le match, chacun dans sa colonne, tous à la même taille ; un nom trop long même à la
// plus petite est coupé à la fin d’un mot.
const colonne = (taille) => largeurDe('programme', '00:00', taille) + 0.42 * taille;
const programme = (lignes, haut, plaque) => {
  const { max, min, pas } = MORCEAUX.programme;
  const poser = (taille, couper) => {
    let base = haut + CAPITALE * taille;
    let tient = true;
    const posees = lignes.flatMap(({ heure, nom }, i) => {
      if (i) base += pas * taille;
      const x = heure ? colonne(taille) : 0;
      const place = placeLibre(plaque, base - CAPITALE * taille, base + 0.16 * taille) - x;
      if (largeurDe('programme', nom, taille) > place) tient = false;
      return [...(heure ? [{ cle: 'programme', texte: heure, taille, base }] : []), { cle: 'programme', texte: couper ? raccourcir(lesPolices().texte, nom, taille, 0, place) : nom, taille, base, x }];
    });
    return { posees, bas: base, descente: 0, tient };
  };
  for (let taille = max; taille >= min; taille -= 1) {
    const essai = poser(taille, false);
    if (essai.tient) return essai;
  }
  return poser(min, true);
};

// Tout le texte d’une carte, le titre à cette taille et coupé ainsi, à partir de cette hauteur.
const disposerA = (carte, coupe, taille, haut) => {
  const poses = [];
  let y = haut;
  let premier = true;
  const ajouter = (cle, faire) => {
    const debut = premier ? y : y + MORCEAUX[cle].avant;
    const bloc = faire(debut);
    poses.push(bloc);
    premier = false;
    y = bloc.bas + (cle === 'titre' || cle === 'affiche' ? Math.max(0, bloc.descente - 8) : 0);
  };
  const { plaque } = carte;
  if (carte.surtitre) ajouter('surtitre', (h) => uneOuPlusieurs('surtitre', carte.surtitre, h, plaque));
  const lignes = coupe.flat();
  // Deux équipes, dont une sur plusieurs lignes : un peu plus d’air entre elles qu’à l’intérieur d’un nom.
  const separees = carte.equipes && lignes.length > coupe.length;
  const ecarts = coupe.flatMap((groupe, i) => groupe.map((_, j) => (separees && i && !j ? 0.17 : 0)));
  ajouter('titre', (h) => empiler('titre', lignes, taille, h + (accentue(lignes[0]) && !premier ? 0.13 * taille : 0), plaque, ecarts));
  if (carte.annonce) ajouter('annonce', (h) => uneOuPlusieurs('annonce', carte.annonce, h, plaque));
  if (carte.affiche) ajouter('affiche', (h) => uneOuPlusieurs('affiche', carte.affiche, h, plaque));
  if (carte.programme?.length) ajouter('programme', (h) => programme(carte.programme, h, plaque));
  if (carte.reste) ajouter('reste', (h) => uneOuPlusieurs('reste', carte.reste, h, plaque));
  if (carte.ligne) ajouter('ligne', (h) => uneOuPlusieurs('ligne', carte.ligne, h, plaque));
  if (carte.fort) ajouter('fort', (h) => uneOuPlusieurs('fort', carte.fort, h, plaque));
  return { poses: poses.flatMap((p) => p.posees), bas: poses.at(-1).bas, tient: poses.every((p) => p.tient) };
};

// Un nom (libre) se coupe entre ses mots, de toutes les façons propres (« Brighton & », « Hove Albion ») ; une phrase garde
// les lignes que sa carte lui donne (« Les matchs », « de la semaine »).
const coupesDuTitre = (titre) => titre.reduce((toutes, groupe) => toutes.flatMap((debut) => coupesPropres(groupe).map((c) => [...debut, c])), [[]]);
// La plus grande taille du titre, selon ce qu’il dit.
const TITRE_MAX = { bar: 226, club: 300, ville: 290, competition: 240, arrondissement: 226, 'ce-soir': 150, semaine: 150, agenda: 190, affiche: 132 };

// Les mots d’une carte, tels que leurs polices les dessinent : une lettre qu’elles n’ont pas (« ş ») perd son accent.
const dessinables = (carte) => {
  const couvrir = (cle, texte) => texte && lesPolices()[MORCEAUX[cle].police].couvrir(texte);
  return {
    ...carte,
    ...Object.fromEntries(['surtitre', 'annonce', 'affiche', 'reste', 'ligne', 'fort'].filter((cle) => carte[cle]).map((cle) => [cle, couvrir(cle, carte[cle])])),
    titre: carte.titre.map((ligne) => couvrir('titre', ligne)),
    ...(carte.programme ? { programme: carte.programme.map((p) => ({ heure: p.heure, nom: couvrir('programme', p.nom) })) } : {}),
  };
};

// La mise en page d’une carte : le titre à la plus grande taille où tout tient, le tout au milieu de la hauteur libre.
export const disposer = (brute) => {
  const carte = dessinables(brute);
  const coupes = carte.libre ? coupesDuTitre(carte.titre) : [carte.titre.map((ligne) => [ligne])];
  let mieux = null;
  for (let taille = TITRE_MAX[carte.sorte]; taille >= TITRE_MIN; taille -= 2) {
    for (const coupe of coupes) {
      let haut = HAUT;
      let essai = disposerA(carte, coupe, taille, haut);
      // Le milieu dépend de la hauteur du texte, et la hauteur de la place qu’il a au milieu : deux tours suffisent.
      for (let tour = 0; tour < 2 && essai.bas < BAS; tour += 1) {
        haut = HAUT + (BAS - (essai.bas - haut) - HAUT) / 2;
        essai = disposerA(carte, coupe, taille, haut);
      }
      if (essai.tient && essai.bas <= BAS + 0.5 && (!mieux || coupe.flat().length < mieux.lignes)) mieux = { ...essai, lignes: coupe.flat().length, taille };
    }
    if (mieux) return mieux.poses;
  }
  // Rien ne tient, même au plus petit (un nom d’un seul mot, très long) : ses lignes coupées à la fin d’un mot.
  const coupe = carte.titre.map((g) => coupesPropres(g, 2).at(-1).map((l) => raccourcir(lesPolices().titre, l, TITRE_MIN, 0, placeLibre(carte.plaque, 200, 420))));
  return disposerA(carte, coupe, TITRE_MIN, HAUT).poses;
};

const balise = ({ cle, texte, taille, base, x = 0 }) => {
  const { police, opacite, espacement = 0 } = MORCEAUX[cle];
  const p = lesPolices()[police];
  return `<text x="${num(GAUCHE + x - p.blanc(texte, taille))}" y="${num(base)}" font-family="${p.famille}" font-size="${num(taille)}" fill="${BLANC}"${opacite < 1 ? ` fill-opacity="${opacite}"` : ''}${espacement ? ` letter-spacing="${num(espacement * taille, 2)}"` : ''}>${e(texte)}</text>`;
};

// Le logo du site, petit, en bas à gauche, dans ses couleurs de nuit : ses capitales font 132 unités, sa ligne de base est à 188,8, ses lettres
// commencent à 24 (contenu/logo.svg).
const logo = () => {
  const echelle = MARQUE.capitale / 132;
  return LOGO.replace(/<svg viewBox="0 0 1085 203"[^>]*>/, `<svg x="${num(GAUCHE - 24 * echelle)}" y="${num(MARQUE.base - 188.8 * echelle)}" width="${num(1085 * echelle)}" height="${num(203 * echelle)}" viewBox="0 0 1085 203">`);
};

// ---------- La lumière ----------

// Une couleur de club, en lumière : la même teinte, à pleine force (un bleu nuit n’éclairerait rien) ; le noir et le gris
// n’en ont pas, ils n’éclairent rien.
const enLumiere = (hex) => {
  const rvb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const max = Math.max(...rvb);
  if (max - Math.min(...rvb) < 24) return null;
  return `#${rvb.map((v) => Math.round((v * 255) / max).toString(16).padStart(2, '0')).join('')}`;
};
const lueur = (id, couleur, cx, cy, r) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${couleur}"/><stop offset="0.4" stop-color="${couleur}" stop-opacity="0.42"/><stop offset="0.75" stop-color="${couleur}" stop-opacity="0.1"/><stop offset="1" stop-color="${couleur}" stop-opacity="0"/></radialGradient>`;
const TOUT = `<rect width="${LARGEUR}" height="${HAUTEUR}"`;
const LUEURS = [['lueur-a', -90, 330, 520], ['lueur-b', 1270, -60, 480]];
const lumiereDesClubs = (couleurs) => {
  const vues = LUEURS.map(([id, ...place], i) => ({ id, couleur: enLumiere(couleurs[i]), place })).filter((l) => l.couleur);
  return vues.length ? `<defs>${vues.map(({ id, couleur, place }) => lueur(id, couleur, ...place)).join('')}</defs>${vues.map(({ id }) => `${TOUT} fill="url(#${id})" style="mix-blend-mode:screen"/>`).join('')}` : null;
};

// ---------- Le dessin entier ----------

const calque = (dedans) => `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGEUR}" height="${HAUTEUR}" viewBox="0 0 ${LARGEUR} ${HAUTEUR}">\n${dedans}\n</svg>\n`;
// Un peu tournés, chacun à sa façon, comme on les pose.
const ANGLES = { un: [-7], deux: [-8, 6], trois: [-8, 6, -4] };

// carte : ce que dit l’affiche (partage.mjs, lignesDeLaCarte). Rend le nom de la plaque et les trois calques, chacun un
// SVG de 1200 × 630, ou null.
export const dessinDeLaCarte = (carte) => {
  const { plaque, ici = null } = carte;
  if (plaque === 'feuille') return { plaque, encre: afficheAEncres(carte, carte), lumiere: null, lettres: null };
  const encre = plaque === 'paris' ? (ici ? unArrondissement(ici) : numerosDeParis()) : carte.cartons.map((c, i) => imprimerSur(c, PLAQUES[plaque][i], { angle: ANGLES[plaque][i], id: `sb${i + 1}` })).join('\n');
  const lumiere = ici ? lampeSur(ici) : carte.lumieres ? lumiereDesClubs(carte.lumieres) : null;
  return {
    plaque,
    encre: calque(encre),
    lumiere: lumiere && calque(lumiere),
    lettres: calque([...disposer(carte).map(balise), logo()].join('\n')),
  };
};
